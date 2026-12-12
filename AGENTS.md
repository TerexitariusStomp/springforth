# Springforth — agent working rules

## Security gates (machine-enforced)

- `wrangler deploy` runs TruffleHog + Trivy + Semgrep before deploying; HIGH/CRITICAL findings block. Do not use `SECURITY_SKIP` unless the user explicitly approves.
- `git push` runs Gitleaks on the pushed range via the global pre-push hook. Never commit secrets.
- Secret comparisons go through `timingSafeEq` (src/index.ts) — never `===`/`!==` on ADMIN_TOKEN or webhook secrets.
- Request bodies are capped in `handle()`: 256KB unauthenticated writes, 8MB hard ceiling (authed callers keep headroom for evidence packs). Don't add an unbounded `req.json()` path around it.
- `fetchOk` (src/adapters/fetch.ts) applies a 15s `AbortSignal.timeout` to every upstream call — keep adapter fetches behind it so a hung source can't stall the hourly cron.
- Deploy via `pnpm run deploy` / `pnpm web:deploy` (or `npx wrangler deploy`) — bare `pnpm deploy` collides with pnpm's builtin.
- Cross-account D1 fallback: `D1_PROXY_URL`/`D1_PROXY_KEY` route every `env.DB` call over HTTPS to `sf-d1proxy` (d1-proxy/, Pressword account — fresh row quota while Widespread's was exhausted). `proxiedDb(env)` wraps `fetch`+`scheduled`; remove the var to return to the local `DB` binding. Only prepare/bind/all/first/run/raw/batch are proxied — new D1 surface needs proxy endpoints added.
- **Free-plan ceilings (confirmed 2026-11-17, wrangler errors): ~50 subrequests per invocation, 5 cron triggers per account.** Every proxied D1 call AND every upstream `fetch()` bills one subrequest — a `scheduled()` doing ~150+ proxied queries dies at "Too many subrequests" (the oracle loop has killed the hourly cycle since 2026-10-23; no `oracle.cycle` events since). Design around it: meter upstream calls, persist resumable state, use `ctx.waitUntil` to advance background work on ambient traffic — never assume cron work fits one invocation. Ambient maintenance is browser-page traffic only and runs at most one budgeted job per invocation; never attach CLC/OTS work to `x-sf-ui`, API, export, or asset requests. OTS pending-receipt polling is capped at 10 calendar fetches per invocation and rotates through a durable cursor. Hot multi-entity pages must use `listWhereBatch`/domain-level batched loaders rather than `Promise.all(list(...))`; `Promise.all` hides latency but does not reduce the subrequest count.

## CPU budget (free Workers plan — ~10ms/request)

- A full page render costs ~20ms CPU → Cloudflare kills ~half of requests with error 1102 (observed via `wrangler tail`: `outcome: exceededCpu`). This is why anonymous GETs are memoized.
- `anonGetCache` (src/index.ts, in `fetch`) caches anonymous GET responses per `(url, accept/sf-ui variant)` for 5s per isolate. Cookie/`x-actor`/authorization always bypass — never cache personalized output. Any non-GET request clears the map (joins/pledges flip card state, so a post-write GET on the same isolate re-renders fresh).
- Outer layer: `env.PAGES` R2 bucket (`springforth-cache`, binding live since 2026-10-26) caches the same entries globally for 60s under `pages/<epoch>/<key>` — the `page-epoch` object is bumped on every write → instant global invalidation (R2 is strongly consistent, unlike KV's ~60s propagation which makes KV useless at these TTLs). Expired same-epoch entries are stale-if-error fallback for 5xx cold renders (`x-sf-stale: 1`), so one failed render does not produce an error page when a write-valid cached page exists. Bucket lifecycle rule `expire-pages` deletes `pages/` objects after 1d (orphaned epoch dirs).
- Cross-isolate staleness is ≤ TTL — don't raise TTLs without considering the live quorum-flip demo.
- i18n instances are cached per lang in `web/app/lib/i18n.ts` (nothing ever calls `changeLanguage`). If mutable i18n state is ever needed, revert to per-request instances.
- Web routes must import portal modules by file (`src/portal/ui.ts`), never the `src/portal/index` barrel — tree-shaking keeps the bundle lean but the barrel pulls every renderer + worldmap data into the graph.
- The durable fix is Workers Paid + `limits: { cpu_ms: 30000 }` in `web/wrangler.jsonc` and `wrangler.toml` (line is already commented there). If upgraded, the memo is still worth keeping for latency.

## D1 free-tier quota (~5M rows read/day, resets 00:00 UTC)

- **Observed 2026-10-26**: quota exhausted → every data-backed route 500s until reset. Each page `list()`s whole entity kinds — a few hundred requests/day of uncached traffic can burn it.
- `list()` parses every row of a kind; hot pages must use `listWhere` with a real `json_extract` filter (precedent: the deck loads only plannodes with `possibilityId`; `loadEvidence` loads only check-referenced nodes).
- The anon-GET cache also shields the quota — cached hits do zero D1 reads.
- `verify-checkpoint` (kind `verify-checkpoint`, id `head`) memoizes ledger chain verification — never clear it unnecessarily; a miss re-scans all ~7k events.
- If quota is out, cached pages still serve; uncached data routes return 500 until 00:00 UTC. Workers Paid removes this class entirely (D1 paid = usage-based).

## Frontend design gate (StyleSeed)

The portal uses the vendored unified StyleSeed skill in `.agents/skills/styleseed/` (upstream: bitjaru/styleseed, MIT — see `.devin/skills/PROVENANCE.md`). The retired split `ss-*` registration layout is archived under `.devin/skills/styleseed-backups/` and is not active. Design lock: `STYLESEED.md`. Artifact registry: `.styleseed/`.

Before shipping frontend changes:

```bash
pnpm check                        # typecheck + vitest + design:check — same as CI
pnpm a11y:check                   # axe vs the LIVE site — run after deploy to catch regressions
```

CI (`.github/workflows/ci.yml`) runs evaluator lock/pytest/ruff, typecheck, vitest, design:check, the offline v1.8 export fixture, web:typecheck, and web:build on every push/PR.

Golden rules (StyleSeed core invariants — apply to all UI work):

1. Semantic tokens only — colors come from `src/portal/theme.ts` `--sf-*` vars, never hardcoded hex in components.
2. One identifiable primary action per screen (coral); one focal point — avoid all-even card grids.
3. No `transition-all`; name transitioned properties. Any animation needs a `prefers-reduced-motion` fallback.
4. Never suppress focus outlines without a visible replacement. Touch targets ≥44px. Desktop body text ≥16px.
5. Status color encodes severity only — don't use accent colors for decoration.
6. Pico CSS (classless, vendored at `/vendor/pico.css`) sets element-level styles — inherited colors on `p`, headings etc. must be set explicitly on the element or Pico wins.
7. No emoji as UI icons. Use inline SVG.
8. After visual changes: screenshot at 1440×900 and 390×844 (Playwright is installed) and actually read the PNGs — do not claim visual verification from code alone.

Slop-detect (`slop <url> --json`, globally installed) is a supplementary anti-genericness diagnostic — treat its score as evidence, not a pass/fail. Documented-intentional flags on this portal: `all_caps_labels` (editorial kickers), `numbered_steps` (how-it-works), `glassmorphism` (modal backdrop), `hero_eyebrow_pill` (nav CTA is chrome, not an eyebrow), `faq_accordion`, `nested_cards`.

## Architecture notes

- Server-rendered portal: `src/portal/*.ts` render functions → `src/index.ts` Worker routes → D1.
- All pages share `pageShell()` + `SF_CSS` from `src/portal/theme.ts` — change tokens/shared classes there, not per-page styles.
- HTMX vendored at `/vendor/htmx.js`; every interactive feature must degrade to plain links/forms without JS.
- Landing/deck data is always live — never hardcode stats.
- Dark mode follows `prefers-color-scheme` via token remap in theme.ts — components must consume `--sf-*` vars so both modes work; `--sf-ink-fixed`/`--sf-pale` are the never-flip tokens for text on always-light (lime/coral/pale) or always-dark accents.
- `POST /possibilities` accepts form-encoded bodies and 303-redirects to the new card's deep link.
- Feed signals are persisted entities: `POST /possibilities/:id/pass` (excluded from the actor's deck via `viewerDeck`, never public) and `POST /possibilities/:id/interest` (the `Interest` entity — warm "I'm interested" short of joining; count is public on the card, identities are not). Both take a `next` param sanitized to local `/possibilities*` paths and 303 back. `?for=<actor>` scopes the deck to joined-or-interested and decorates cards with since-engagement markers (`personal.newSince`/`lastEvent` derived from the audit trail vs the viewer's earliest engagement).
- `CouncilSeat` (`council-seat`) auto-seats at quorum in `sweepPossibilities` (declarer + participants; verifiers self-seat via `POST /possibilities/:id/council`; sponsors seat on bound pledge). `ForumPost` (`forum-post`) opens at quorum; writes are council-gated and ledger-attributed (`council.seated`, `forum.posted`).
- Crowd-surfing layer (see `docs/CROWDSURFING.md` for the transcript→code map): `Question` (indexed uncertainties, `POST /possibilities/:id/question|answer`, `GET /questions`), `CouncilDecision` (consent/advice/duocracy/empowered, council-gated, mandatory `rationale` on resolve, consent blocked by open objections; `POST /possibilities/:id/decide`, `POST /decisions/:id/respond|resolve`), `Referral` (`POST /possibilities/:id/refer`, idempotent per card/from/to, identities gradated like participants), `Interest.level` 1–3 (aggregated as `interestHeat`). Compost: expired cards leave the default deck in `renderPossibilitiesPage` + the React route — still on the ledger, reachable via the `status=expired` filter. Constellation: `sweepPossibilities` posts a system `ForumPost` + `constellation.complete` ledger event once at quorum. Facilitation picks come from `src/data/structures.ts` (liberating-structures *names* are public; summaries are original — LS site text is NC-licensed, never copy its wording).
- Brief / test cards / ecocycle (same map): `Possibility.brief` holds the four narrative fields as `{text, by, at}` records — any actor edits via `POST /possibilities/:id/brief`, every change is attributed + ledger'd (`possibility.brief`); place/participants/deadline stay first-class card fields. `TestCard` (kind `test`, belief/action/measure/failState + optional `questionId`): anyone proposes (`POST /possibilities/:id/test`) or marks running (`POST /tests/:id/run`); `POST /tests/:id/resolve` is council-gated — pre-quorum the declarer resolves as steward — with a mandatory inference. `GET /tests` lists all. `src/data/ecocycle.ts` *derives* stage from `effectiveStatus` (draft→seed, active→sprout, quorum→maturity, completed/expired→compost) and traps from live data (scarcity = deadline closing without quorum; rigidity = completed without report) — never stored, so the diagram can't drift from the ledger. `ecocycleSvg` is the single shared builder: server-rendered in the portal, `dangerouslySetInnerHTML` in React — never port it to JSX.
- Participatory knowledge (fourth knowledge type): `src/data/knowledge.ts` `enactments()` derives role-scoped "knows by doing" entries from the ledger — declared/joined/council/test-ran/test-resolved on quorum+ cards only (draft/active are intentions, expired released them). Derived, never stored — same no-drift rule as the ecocycle. Surfaces: `participatory` on `/actors/:id` (HTML "Knows by doing" block + JSON) and `participatory.{total,actorsEnacted}` in `/metrics`.
- `/map` is server-rendered SVG (`src/portal/map.ts` + hand-simplified `worldmap-data.ts`, Natural Earth 110m provenance in the header) — no tiles, no JS. Geography resolves via `src/geo.ts`: gazetteer → `Possibility.h3` → plannode h3 fallback. `/map` serves HTML only to `Accept: text/html`; JSON clients get `{markers, unlocated}`.
- Card overlays carry the verification surfaces: audit trail (ledger events naming the card), verifier-replay `<details>` per value figure, capital-grouped valuation (`capitals` on each `byCurrency` row), Two-pathways scenario block, council, forum, and appreciation-note reviews.
- Delivery ops (`src/delivery.ts` pure logic, spec `docs/DELIVERY-OPS.md`): `cancelled` is a fifth PossibilityStatus — set via `POST /possibilities/:id/disrupt` kind `cancel` → `cancelledAt` → sweep flips the stored status (an organizer decision, not demurrage; composts like `expired`). `Participation.withdrewAt` (`POST …/leave`, rejoinable via `…/join` while the card is rejoinable) stops counting toward quorum everywhere — including the post-quorum readiness recheck, which stamps `readinessLostAt`/`readiness-restored` on the card. `POST …/rescope` snapshots `previousScope` into a `rescope` Disruption; bound pledgers then direct each pledge via `POST /pledges/:id/disposition` (hold / release-on-delivery / refund). `Advance` (kind `advance`) is the pre-start funding lane — offered→held→disbursed→spent|returned via `POST /advances/:id/state`, `spent` requires evidence text; never quorum-conditional, never custodied. `POST …/recheck` forces the quorum test on demand. `fallbackDeadline` (+ implied `deadline−72h`) drives the one-shot `possibility.at-risk` early warning in the sweep. `demo` fields + `isDemo()` separate seeded fixtures: headline `/metrics` counts and `deliveryFunnel` exclude demo rows and report `demoCards`/`demoExcluded`. `GET /advances` + `GET /disruptions` list both; ops export emits `advance`/`disruption` records.
- Ops export (`src/opsexport.ts`, spec in `docs/OPS-EXPORT.md`): `GET /export/ops.ndjson` serves a stored NDJSON materialized view for the pilot's ops leg; snapshot rebuilds when the ledger head, export revision, or build changes (checked per request + hourly cron), actors pseudonymized (`a_<sha256>` via `EXPORT_SALT`). Manifest is always the last line: `cut.ledger_head` (byte-identical to `/ledger/verify`'s `head`) + `file_sha256` over all prior lines — `sed '$d' file | sha256sum`. Dated snapshots live under `ops-export` ids `day-<YYYY-MM-DD>`.
- Trust epochs (`src/trustgraph.ts`, spec in `docs/TRUSTGRAPH.md`): committed EigenTrust checkpoints over the appreciation graph — `inputHash`/`paramsHash`/`outputRoot`/`scoresHash` at a ledger cut, journals in kind `trust-epoch`, recompute packages (edges+scores) in `trust-epoch-data`. `maybeTrustCheckpoint` runs on appreciate writes + hourly cron (seq-gap deferred); `FundingRound`/`RetroRound`/`GovernanceProposal` pin `trustEpoch` at open and decisions compute over the epoch's committed edges — a missing pinned row is an error, never a silent fallback. Merkle leaves use our own `(actor, value)` domain, NOT the external address domain.
- CPP lane — now a CLC projection lane (docs/CLC-INTEGRATION.md, docs/CPP.md): pooling runs on CLC's Gnosis `SwapPool` contracts + `api.cosmolocal.credit`; `syncClc` (src/adapters/clc.ts — resumable/metered; runs first in the hourly cron, on ambient traffic via `maybeAdvanceClcSync`, and on `POST /admin/clc/sync?budget=N`) mirrors pools/vouchers into `CommitmentPool`/`Voucher` as `source:'clc'` rows keyed `clc-<address>` with `chainAddress`/`chainId`/`observedAt`. Native writes are retired (410 + `clcUrl` deep link); `src/pool.ts` keeps only holder-id conventions. Quote = on-chain `getAmountOut` (`GET /pools/:id/quote`); `accepted[].rate` is a curation marker, never a price. `VoucherRedemption` stays ours — the discharge record CLC's model names but doesn't store. Attribution: `POST /clc/track` → `clc-track` rows + `clc_track` export records. Deploy: `POST /admin/clc/pool` (ADMIN_TOKEN + `CLC_SERVICE_TOKEN` secret). Vendored clients: `vendor/clc/` (pinned commit in docs/CLC-UPSTREAM.md, AGPL-3.0, tsconfig `@clc/*` paths + vitest.config alias; imports `zod4` = npm:zod@4 while repo stays on zod v3). `CHAIN_MODE` gains `gnosis` (chainId 100). All ledgered writes still go through `ledgerAppendWith`.
- Ops export reads are one atomic `db.batch` (head + all entity tables in `ENTITY_READS`) — a consistent ledger cut, never head-at-T/entities-at-T′. Dated files self-heal via `ensureDatedSnapshot` + `dayfailed-` markers deduped on `file_sha256`. Salt minting is atomic (`putIfAbsent`). `env.BUILD_ID` stamps `manifest.build`; the snapshot fast path is valid only for the same ledger cut, export revision, and build, so deploying a new export schema rematerializes even without ledger movement.

## Information architecture

- The site is organized as five plain-language hubs plus a Learn menu: `/possibilities`, `/collaborate`, `/fund`, `/impact`, `/community`, with Learn holding `/how-it-works`, `/whitepaper`, `/docs`, and the Telegram bot.
- Retired top-level surfaces 302-redirect to their hub section (e.g. `/coordination` → `/collaborate#overlaps`, `/rounds` → `/fund#rounds`, `/verify` → `/impact#evidence`, `/governance` → `/community#decisions`). The full map lives in `RETIRED` in `src/index.ts`.
- Redirects apply to browser HTML requests only — JSON API routes answer exactly as before, forever. Never reuse a retired slug for new UI.
- Every visible string goes through `t(lang, key)` with `en`/`sw`/`fr` dictionaries in `src/portal/strings/`; tests enforce key parity across all three locales — add a key to all three or the suite fails.
- People and actors render through `displayName()` — a humanized visible name with the raw id kept only in `title`/link hrefs.
- Hub sections are `hubSection()` wrappers: `<details open>` with a one-based `data-hub-index`; the inline `hubScript` collapses sections at index ≥ 3 on narrow viewports. Indexing is one-based — keep `index: i + 1` when adding sections.
- `pnpm a11y:check` runs axe-core through Playwright at 1440×900 and 390×844 against every hub, landing, Learn pages, and `/docs`; zero serious/critical violations is the gate.

## Testing

- Evaluator Python gate: `cd evaluator && uv lock --check && uv run pytest -q && uv run ruff check springforth_eval tests`
- Offline evaluator/export proof: `pnpm verify:v18-fixture`; deployment smoke/runbook: `docs/EVALUATOR-DEPLOYMENT.md`

- `pnpm test` — vitest across `test/`; `pnpm typecheck` — single tsc pass over `src/`+`test/`.
- Portal render smoke tests assert judge-critical markers (status pills, value blocks, gate badges, endowment) — keep them green.
