# Springforth evaluator

Upstream-composed scientific evaluation package for allocation mechanisms,
partial-ranking comparison inference, robust magnitude fitting, and forecast
scoring. Springforth's TypeScript Worker owns the ledger and orchestration;
this package owns numerical/scientific computation so production and verifier
lanes share one implementation.

License posture: the package is AGPL-3.0-only. It vendors GPL-3.0 upstream
implementations under `vendor/`; see each UPSTREAM.md for exact provenance and
patch series. Commercial use is permitted under those copyleft terms with
source availability obligations.

## Run

```bash
cd evaluator
uv sync --frozen
uv run pytest
uv run springforth-eval health '{}'
uv run uvicorn springforth_eval.api:app --host 127.0.0.1 --port 8789
```

For the Worker service lane, deploy or expose that FastAPI app on a private
service endpoint and set both `EVALUATOR_URL` and `EVALUATOR_TOKEN` on the
Springforth Worker, with the same `EVALUATOR_TOKEN` in the evaluator service
environment. The service fails closed when that token is absent;
`EVALUATOR_ALLOW_INSECURE=1` is an explicit local-development-only escape and
must never be set on a network-reachable deployment. Do not put the evaluator
on a public unauthenticated endpoint: comparison inputs can contain juror
labels and rationale text, and unauthenticated heavy jobs are a compute-abuse
surface. If no service is configured, advanced lanes are explicitly
unavailable; the offline CLI remains the verification path.

The repeatable deployment/runbook lane lives in
`../docs/EVALUATOR-DEPLOYMENT.md`: pinned container image, loopback compose
rehearsal, systemd template, Worker secret configuration, smoke verification,
rollback, and rotation. Never commit real evaluator tokens or tunnel credentials.
