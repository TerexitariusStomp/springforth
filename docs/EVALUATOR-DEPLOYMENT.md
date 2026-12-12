# Evaluator service deployment runbook

This runbook makes the optional FastAPI evaluator lane repeatable without
committing infrastructure credentials or secrets. It covers two lanes:

1. a local container rehearsal that proves the exact image, auth behavior,
   canonical hashes, and numerical output;
2. a hosted Modal deployment used when a small always-on VM is unavailable;
3. a production sidecar pattern suitable for a small VM, container host, or
   Cloudflare Tunnel-fronted private service.

The evaluator is **not** public anonymous infrastructure. Inputs can contain
juror labels and rationale text, and heavy inference jobs are a compute-abuse
surface. Production must use TLS plus a high-entropy bearer token. The Worker
must fail closed to `evaluator unavailable` when the lane is absent; it must
never substitute an ad-hoc TypeScript numerical implementation.

## Reproducible artifacts

| Artifact | Purpose |
|---|---|
| `evaluator/Dockerfile` | runtime image; base images pinned by digest, Python packages pinned by `uv.lock` |
| `evaluator/compose.yaml` | loopback-only local/private rehearsal; refuses to start without `EVALUATOR_TOKEN` |
| `evaluator/systemd/springforth-evaluator.service` | non-container VM service template |
| `evaluator/modal_app.py` | hosted Modal deployment definition; locked uv environment plus bearer secret |
| `scripts/evaluator-service-smoke.mjs` | auth/hash/numerical smoke verifier |
| `evaluator/pyproject.toml` + `evaluator/uv.lock` | exact Python dependency closure |

The Dockerfile currently pins:

- `python:3.12-slim-bookworm` digest
  `sha256:44cf1793efa7c7a476bb0f2cff81443f4a072c90c1cb127e2924933daa3e8c64`
  (Python 3.12.16 image metadata at pin time)
- `ghcr.io/astral-sh/uv:0.13.10` digest
  `sha256:a3ea1357342c1a4bf9a0c53a3deb1b55379aefa037338d8113d5771efa01774f`

When updating either pin, record the new digest here and in the commit. Do not
float `latest` in the runtime image.

## Local rehearsal — no production infrastructure

From a checkout with Docker available:

```bash
cd evaluator
export EVALUATOR_TOKEN="$(openssl rand -hex 32)"
docker compose up --build -d
cd ..
node scripts/evaluator-service-smoke.mjs \
  --base http://127.0.0.1:8789 \
  --token "$EVALUATOR_TOKEN" \
  --require-auth
```

Expected smoke result:

- `/health` returns the evaluator version and pinned dependency inventory;
- missing and wrong bearer tokens return `401`;
- `forecast-score` returns the expected Brier value `0.0625` for the fixture;
- `inputHash` and `outputHash` recompute under RFC 8785 canonical JSON.

After rehearsal:

```bash
cd evaluator
docker compose down
unset EVALUATOR_TOKEN
```

The token above exists only in the shell/session. Do not write it into the
repository, shell history files, tickets, or deployment docs.

The application fails closed when `EVALUATOR_TOKEN` is absent. For direct
local development only, `EVALUATOR_ALLOW_INSECURE=1` explicitly restores the
unauthenticated development posture; never set that variable in Modal,
container, systemd, or any network-reachable deployment.

## Hosted Modal deployment

Use this lane when the evaluator should be production-reachable without
maintaining an always-on VM. The current deployment definition is
`evaluator/modal_app.py`: Python 3.12 on Debian slim, exact dependencies from
`uv.lock`, evaluator source/vendor packages, scale-to-zero, at most three
containers, and the named Modal secret `springforth-evaluator`.

From an authenticated Modal workspace:

```bash
cd evaluator
TOKEN="$(openssl rand -hex 32)"
modal secret create springforth-evaluator EVALUATOR_TOKEN="$TOKEN" --force
modal deploy modal_app.py --strategy recreate
cd ..
node scripts/evaluator-service-smoke.mjs \
  --base https://<workspace>--api.<region>.modal.run \
  --token "$TOKEN" \
  --require-auth
unset TOKEN
```

The exact web endpoint printed by `modal deploy` is not itself a secret, but
store it in the Worker as `EVALUATOR_URL` rather than committing it. The
endpoint is public at the network edge; the application-layer bearer token is
therefore mandatory. `/health` exposes only version/dependency and boolean
auth-configuration metadata, never token material.

Modal rolling deployments can leave an already warm prior container serving
for a short drain window. For this low-traffic scale-to-zero service, deploy
with `--strategy recreate` or run
`modal app rollover springforth-evaluator --strategy recreate` before smoke
verification whenever a code or secret change must be proven immediately.
That causes a brief cold-start window; do not use recreate while a close or
tally is actively waiting on the service.

Cold starts are expected because the service scales to zero. The Worker uses
a 30 second default evaluator timeout and 45 seconds for comparison analysis;
if real comparison jobs exceed that budget, first reduce batch size or move
the heavy batch to the offline lane. Raising `min_containers` above zero is a
cost/availability decision and must be deliberate.

## Production architecture

Recommended shape:

```text
Springforth Worker  --HTTPS + Bearer-->  evaluator hostname  -->  uvicorn on 127.0.0.1:8789
```

The evaluator process should bind loopback or a private interface. Put TLS,
network admission, and rate limiting at the edge. The application-layer bearer
token is still required even if the network path is private.

A Cloudflare Tunnel is the default low-exposure pattern because it avoids
opening a host port to the internet:

```yaml
# /etc/cloudflared/config.yml — template only; do not commit real ids/secrets
tunnel: <tunnel-uuid>
credentials-file: /etc/cloudflared/<tunnel-uuid>.json
ingress:
  - hostname: evaluator.<your-domain>
    service: http://127.0.0.1:8789
  - service: http_status:404
```

Equivalent nginx/Caddy/cloud-load-balancer fronts are acceptable if they
provide TLS, restrict methods to `GET /health` and `POST /evaluate`, preserve
the `Authorization` header, and apply rate limits. Do not terminate TLS and
then forward the token over plaintext across a trust boundary.

## Container production install

On the target host, using a pinned source checkout or release artifact:

```bash
cd /opt/springforth/evaluator
docker build -t springforth-evaluator:production .
```

Create the runtime secret outside the repository, for example in the host's
secret manager. If a shell is unavoidable:

```bash
read -rs EVALUATOR_TOKEN    # paste a high-entropy secret; it is not echoed
export EVALUATOR_TOKEN
```

Run the image according to the container platform's secret mechanism. A plain
Docker example for a single host is:

```bash
docker run -d --name springforth-evaluator \
  --restart unless-stopped \
  --read-only --cap-drop ALL --security-opt no-new-privileges:true \
  --tmpfs /tmp \
  -p 127.0.0.1:8789:8789 \
  -e EVALUATOR_TOKEN \
  springforth-evaluator:production
```

`-e EVALUATOR_TOKEN` passes the existing environment value through without
putting it in the command line. Prefer platform secrets where available.

## VM/systemd install without containers

Use this only when containers are unavailable. Install Python 3.12 and uv
0.13.10, copy the evaluator directory to `/opt/springforth/evaluator`, then:

```bash
cd /opt/springforth/evaluator
uv sync --frozen --no-dev
sudo useradd --system --home /opt/springforth/evaluator springforth-eval || true
sudo install -m 0644 systemd/springforth-evaluator.service \
  /etc/systemd/system/springforth-evaluator.service
sudo install -d -m 0700 /etc/springforth-evaluator
printf 'EVALUATOR_TOKEN=%s\n' '<runtime-secret-from-secret-manager>' | \
  sudo tee /etc/springforth-evaluator/env >/dev/null
sudo chmod 0600 /etc/springforth-evaluator/env
sudo systemctl daemon-reload
sudo systemctl enable --now springforth-evaluator
```

Replace `<runtime-secret-from-secret-manager>` through a secrets-aware
mechanism; do not paste a production token into shared shell history. The unit
binds `127.0.0.1:8789`. The tunnel/reverse-proxy service is responsible for
external TLS exposure.

## Configure the Springforth Worker

Set both values in the Worker's secret store. `EVALUATOR_URL` is not itself a
credential, but storing it as a secret keeps deployment details out of the
repo and allows rotation without a code change:

```bash
printf '%s' "$EVALUATOR_TOKEN" | npx wrangler secret put EVALUATOR_TOKEN
printf '%s' 'https://evaluator.<your-domain>' | npx wrangler secret put EVALUATOR_URL
```

Do not include a trailing slash in `EVALUATOR_URL` (the client tolerates one,
but the smoke/runbook convention keeps logs consistent). Redeploy or restart
the Worker only if the deployment framework requires it for secret pickup;
Cloudflare Workers normally picks up new secrets on the next invocation.

## Production verification

1. Verify the sidecar directly from a host that can reach it:

   ```bash
   node scripts/evaluator-service-smoke.mjs \
     --base https://evaluator.<your-domain> \
     --token "$EVALUATOR_TOKEN" \
     --require-auth
   ```

2. Verify the Worker lane without exposing either secret. With admin access,
   trigger a small evaluator-backed operation appropriate to current data, for
   example forecast scoring:

   ```bash
   curl -X POST \
     -H "authorization: Bearer $ADMIN_TOKEN" \
     https://springforth.<workers-host>/admin/forecast/score
   ```

   A successful response contains evaluator provenance and hashes. A `503`
   with `EVALUATOR_URL not configured`, a `401` from the sidecar, or a timeout
   means the Worker lane is not live; do not treat locally computed/offline
   imports as proof of service deployment.

3. Verify auditability after real v1.8 artifacts exist:

   ```bash
   node scripts/verify-export.mjs --require-evaluator --verify-live
   ```

   The export verifier is independent of this deployment smoke: the former
   proves exported artifacts; this runbook proves the service path that can
   create new artifacts.

## Rollback and rotation

- Roll back by redeploying the previous image digest/source revision and
  running the smoke script. Because results are content-addressed by input and
  output hashes, mixed versions are detectable rather than silent.
- Rotate `EVALUATOR_TOKEN` by deploying the new token to the evaluator first,
  then to the Worker, then revoking the old token at the edge/proxy if it was
  independently enforced. On Modal, update the named secret, redeploy or roll
  over the app so containers pick it up, smoke-test it, and only then update
  the Worker secret. Expect failed evaluator calls during a careless rotation;
  schedule it outside a close/tally window.
- Rotate container base pins deliberately. Rebuild with no cache, run pytest
  in the source checkout, run the container smoke, then update this runbook's
  digest table in the same commit.

## Operational limits

- Keep request bodies bounded at the proxy. Comparison imports can be large,
  but unbounded uploads are a denial-of-service surface.
- `comparison-analysis` is heavier than forecast scoring. Put a sane proxy
  timeout above the Worker-side timeout and monitor p95 job duration before
  increasing batch sizes.
- The service is stateless. Horizontal replication is safe when every replica
  runs the same locked source/dependency revision; do not mix revisions behind
  one hostname during a scoring window.
- `/health` is intentionally unauthenticated but reveals only version and
  dependency metadata. `/evaluate` is the sensitive endpoint.
