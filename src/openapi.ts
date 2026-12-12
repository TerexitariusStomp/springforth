// Self-documenting OpenAPI 3.1 spec for the Springforth API.
// Served at GET /docs (JSON) — kept hand-maintained next to the routes
// rather than generated, since the Worker has no framework to reflect on.
export const OPENAPI = {
  openapi: '3.1.0',
  info: {
    title: 'Springforth API',
    version: '0.5.0',
    description:
      'Coordination + funding protocol: possibility graphs, quorum-based ' +
      'commitment, trust-aware quadratic funding, evidence oracles, ' +
      'EigenTrust-gated governance, canonical allocation snapshots, ' +
      'comparative evaluation, forecast calibration, and signed dataset ' +
      'releases. Non-custodial: chain endpoints return unsigned calldata ' +
      'for wallet signing.',
    license: { name: 'AGPL-3.0-only' },
  },
  servers: [{ url: 'https://springforth.widespread.workers.dev' }],
  paths: {
    '/': { get: { summary: 'Triage landing (HTML) or stats (JSON with ?format=json)' } },
    '/possibilities': {
      get: { summary: 'List possibilities' },
      post: { summary: 'Create a possibility ("I want to…" declaration)' },
    },
    '/possibilities/{id}': {
      get: { summary: 'Possibility detail + quorum state', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }] },
    },
    '/possibilities/{id}/join': { post: { summary: 'Join/commit to a possibility' } },
    '/possibilities/{id}/pass': { post: { summary: 'Log a private pass (demand-shape signal)' } },
    '/possibilities/{id}/interest': { post: { summary: 'Log "I\'m interested" + optional intensity level 1–3' } },
    '/possibilities/{id}/need': { post: { summary: 'Flag a new need on a card' } },
    '/possibilities/{id}/question': { post: { summary: 'Ask an indexed question (engaged-curiosity layer)' } },
    '/possibilities/{id}/answer': { post: { summary: 'Answer an open question — any actor' } },
    '/possibilities/{id}/refer': { post: { summary: 'Refer a trusted peer to a card (idempotent per card/from/to)' } },
    '/possibilities/{id}/decide': { post: { summary: 'Propose a council decision (consent|advice|duocracy|empowered) — quorum-gated' } },
    '/possibilities/{id}/brief': { post: { summary: 'Update design-brief fields — any actor, per-field attributed' } },
    '/possibilities/{id}/test': { post: { summary: 'Propose a test card (belief/action/measure/expected-failure)' } },
    '/possibilities/{id}/appreciate': { post: { summary: 'Post-event appreciation → trust edge' } },
    '/possibilities/{id}/report': { get: { summary: 'Composed field report: participants + evidence + appreciations + brief + tests + claim' } },
    '/possibilities/{id}/complete': { post: { summary: 'Mark complete; carries needs forward' } },
    '/questions': { get: { summary: 'Indexed open/answered questions across all cards' } },
    '/decisions': { get: { summary: 'Council decisions across all cards' } },
    '/decisions/{id}/respond': { post: { summary: 'Council-only input/support/objection on an open decision' } },
    '/decisions/{id}/resolve': { post: { summary: 'Council-only resolve with mandatory rationale; consent blocked by open objections' } },
    '/tests': { get: { summary: 'Test cards across all possibilities' } },
    '/tests/{id}/run': { post: { summary: 'Take on a proposed test — any actor' } },
    '/tests/{id}/resolve': { post: { summary: 'Resolve passed|failed + inference — council seat required (pre-quorum: declarer)' } },
    '/plans/import': { post: { summary: 'Admin: pull a plan from OnePlanet MCP (needs ONEPLANET_API_KEY)' } },

    '/plans': {
      get: { summary: 'List external plan graphs (imports: treegens, silvi, …)' },
      post: { summary: "Admin: import a plan — body {format: csv|markdown|clc|holons|artizen|opencollective|vf, data, source}" },
    },
    '/nodes': { get: { summary: 'List plan nodes (actions, needs, offers, outcomes)' } },
    '/overlaps': {
      get: { summary: 'Overlap/complement records across plans' },
      post: { summary: 'Admin: confirm/reject an overlap record' },
    },
    '/signals': {
      get: { summary: 'List signals (interest / support / field-report)' },
      post: { summary: 'Add a signal — field-reports earn measure-to-earn credit' },
    },
    '/commitments': { post: { summary: 'Commit resources to a possibility (quorum input)' } },
    '/actors/{id}': {
      get: { summary: 'Actor profile: activity, recognition, assurance credits, EigenTrust score', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }] },
    },
    '/actors/{id}/bind-wallet': {
      post: { summary: 'Bind an EVM wallet via EIP-191 signature', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }] },
    },
    '/trust': { get: { summary: 'EigenTrust scores over the appreciation graph' } },
    '/rounds': {
      get: { summary: 'List funding rounds' },
      post: { summary: 'Create a round (admin). Supports matchingMode=standard|pairwise, conviction, acceptedTokens' },
    },
    '/rounds/{id}': {
      get: { summary: 'Round detail + live allocation', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }] },
    },
    '/rounds/{id}/apply': { post: { summary: 'Submit a round application' } },
    '/rounds/{id}/review': { post: { summary: 'Admin: approve/reject applications' } },
    '/rounds/{id}/close': { post: { summary: 'Admin: freeze canonical allocation snapshot + close round' } },
    '/rounds/{id}/allocation': {
      get: { summary: 'Frozen allocation status/output, or live preview while unfrozen/open' },
    },
    '/rounds/{id}/allocation/inputs.json': {
      get: { summary: 'Canonical frozen allocation input package (RFC 8785 hash-bound)' },
    },
    '/rounds/{id}/allocation/outputs.json': {
      get: { summary: 'Canonical frozen allocation output package' },
    },
    '/rounds/{id}/allocation/sensitivity.json': {
      get: { summary: 'Deterministic fragility diagnostics — parameter/cap/demo/identity/leave-one-out scenarios' },
    },
    '/rounds/{id}/allocation/counterfactuals.json': {
      get: { summary: 'Fixed-input mechanism counterfactuals: uniform/direct/LR/legacy pairwise plus evaluator pairwise2/CO-QF where available' },
    },
    '/rounds/{id}/allocation/verify': {
      get: { summary: 'Verify snapshot hashes, exact recomputation, pinned trust edges, and ledger acceptance' },
    },
    '/rounds/{id}/donate': { post: { summary: 'Record a donation intent' } },
    '/rounds/{id}/pledge': { post: { summary: 'Dominant-assurance pledge (refund if threshold unmet)' } },
    '/rounds/{id}/tx': { get: { summary: 'Unsigned Allo createPool/allocate calldata' } },
    '/rounds/{id}/yield': { post: { summary: 'Admin: register sponsor Aave yield stream' } },
    '/rounds/{id}/export/360giving': { get: { summary: '360Giving JSON export' } },
    '/rounds/{id}/export/iati': { get: { summary: 'IATI activity XML export' } },
    '/rounds/{id}/export/hypercerts': { get: { summary: 'Hypercerts lexicon export' } },
    '/pledges': { get: { summary: 'List pledges' } },
    '/comparisons': { get: { summary: 'List comparative-evaluation sets (HTML or JSON)' } },
    '/comparisons/{id}': {
      get: { summary: 'Comparison set detail + judgments; sparse evidence renders tied tiers, not false total orders' },
    },
    '/comparisons/{id}/judgments': {
      post: { summary: 'Submit a pairwise judgment; registry freezes on first accepted judgment; optional frozen jurorPolicy enforced; magnitude >10 requires rationale' },
    },
    '/comparisons/{id}/suggest-next': {
      get: { summary: 'Deterministic reason-coded next-pair suggestions for coverage/bridge/boundary gaps' },
    },
    '/comparisons/{id}/result': {
      get: { summary: 'Computed partial-ranking result package (primary partial-BT plus diagnostics)' },
    },
    '/comparisons/{id}/result/inputs.json': { get: { summary: 'Canonical comparison input package' } },
    '/comparisons/{id}/result/outputs.json': { get: { summary: 'Canonical comparison output package' } },
    '/comparisons/{id}/result/sensitivity.json': { get: { summary: 'Comparison sensitivity/cap/leave-one-out diagnostics' } },
    '/comparisons/{id}/result/verify': { get: { summary: 'Verify comparison canonical hashes, evaluator binding, and ledger acceptance pointer' } },
    '/comparisons/{id}/score-vector': {
      post: { summary: 'Score any subject-key allocation vector against frozen comparative evidence (mechanism-neutral; not welfare/impact)' },
    },
    '/admin/comparison-sets': {
      post: { summary: 'Admin: open a canonical-subject comparison set with optional frozen jurorPolicy (open|allowlist|trust-epoch)' },
    },
    '/admin/comparison-sets/{id}/close': {
      post: { summary: 'Admin: close and compute comparison result through evaluator lane; explicit capacity gap if unavailable' },
    },
    '/admin/comparison-sets/{id}/import-result': {
      post: { summary: 'Admin: import offline evaluator CLI output after canonical input/output hash validation' },
    },
    '/forecast/questions': {
      get: { summary: 'List forecast questions' },
      post: { summary: 'Open an attested-completion forecast question for a possibility with optional frozen predictorPolicy' },
    },
    '/forecast/questions/{id}': {
      get: { summary: 'Forecast question detail + forecasts + immutable quorum freezes' },
    },
    '/forecast/questions/{id}/forecasts': {
      post: { summary: 'File a venue-neutral probability forecast (market|sim|attestor|model|manual), ledger-timestamped, subject to frozen predictorPolicy' },
    },
    '/forecast/scores': {
      get: { summary: 'Latest evaluator-computed Brier/log/base-rate-skill/uncertainty calibration summary' },
    },
    '/admin/forecast/resolve': {
      post: { summary: 'Admin: resolve due forecast questions under attested-completion policy v1' },
    },
    '/admin/forecast/score': {
      post: { summary: 'Admin: compute and store forecast scoring summary through evaluator lane' },
    },
    '/admin/disputes/{id}/resolve': {
      post: { summary: 'Admin: resolve or dismiss an open dispute; atomic ledgered governance action' },
    },
    '/claims': {
      get: { summary: 'Impact claims (hypercert-shaped)' },
      post: { summary: 'File an impact claim' },
    },
    '/claims/{id}/tx': { get: { summary: 'Unsigned mintClaim calldata' } },
    '/claims/{id}/metadata': { get: { summary: 'Claim metadata document (mint URI)' } },
    '/claims/{id}/artifacts': { post: { summary: 'Link artifact URIs to a claim (ledger event carries uriHash)' } },
    '/vouchers': {
      get: { summary: 'List vouchers — CLC projections (source:clc) + local records' },
      post: { summary: 'RETIRED 410 — issuance lives on CLC GiftableToken contracts' },
    },
    '/vouchers/{id}': { get: { summary: 'Voucher detail + holdings + redemptions' } },
    '/vouchers/{id}/transfer': { post: { summary: 'RETIRED 410 — transfers settle on-chain via CLC' } },
    '/vouchers/{id}/redeem': { post: { summary: 'Open a redemption/discharge record (CLC vouchers: request only — token return-transfer is on-chain)' } },
    '/vouchers/{id}/state': { post: { summary: 'RETIRED 410 — issuer lifecycle is on-chain via CLC' } },
    '/redemptions': { get: { summary: 'Redemption records (filter ?state=)' } },
    '/redemptions/{id}/resolve': { post: { summary: 'Issuer marks fulfillment (fulfilled|rejected)' } },
    '/pools': {
      get: { summary: 'List commitment pools — CLC SwapPool projections + local records' },
      post: { summary: 'RETIRED 410 — pools deploy via POST /admin/clc/pool' },
    },
    '/pools/{id}': { get: { summary: 'Pool detail — inventory + protocol-fee accruals' } },
    '/pools/{id}/quote': { get: { summary: 'Authoritative on-chain getAmountOut quote for CLC pools' } },
    '/pools/{id}/curate': { post: { summary: 'RETIRED 410 — curation is the SwapPool tokenRegistry' } },
    '/pools/{id}/state': { post: { summary: 'RETIRED 410 — pool state is contract-side' } },
    '/pools/{id}/exchange': { post: { summary: 'RETIRED 410 — exchanges execute via CLC SwapPool.withdraw' } },
    '/clc/track': { post: { summary: 'Attribute a CLC tx {trackingId|txHash, possibilityId?, actor?} to coordinated activity' } },
    '/clc/tracks': { get: { summary: 'List CLC attribution records' } },
    '/admin/clc/sync': { post: { summary: 'Admin: run a CLC sync cycle now' } },
    '/admin/clc/pool': { post: { summary: 'Admin: deploy a CLC SwapPool proxy (CLC_SERVICE_TOKEN) → otx trackingId' } },
    '/attestations': { get: { summary: 'EAS attestation records' } },
    '/attestations/{id}/tx': { get: { summary: 'Unsigned EAS attest() calldata' } },
    '/chain': { get: { summary: 'Chain mode, contract addresses, no-custody flow' } },
    '/chain/record': { post: { summary: 'Record a submitted tx hash — cron confirms + applies side effects' } },
    '/chain/pending': { get: { summary: 'Unconfirmed submitted transactions' } },
    '/chain/stellar/tx': { get: { summary: 'Unsigned Stellar XDR — assurance pledge (claimable balance), payment, scheduled unlock' } },
    '/chain/stellar/record': { post: { summary: 'Record a submitted Stellar tx hash — ledger-attributed' } },
    '/actors/{id}/worldid': {
      get: { summary: 'Issue a one-shot SIWE nonce for World App walletAuth binding' },
      post: { summary: 'Bind a World-verified wallet to an actor (MiniKit SIWE — one human, one actor)' },
    },
    '/retro': {
      get: { summary: 'Retroactive rounds + EigenTrust badgeholder ballots' },
      post: { summary: 'Admin: open a retroactive round (trust epoch pinned at open)' },
    },
    '/retro/{id}/allocation': {
      get: { summary: 'Frozen retro tally status/output, or live preview while open' },
    },
    '/retro/{id}/allocation/inputs.json': { get: { summary: 'Canonical frozen retro input package: config, ballots, cohort, trust edges' } },
    '/retro/{id}/allocation/outputs.json': { get: { summary: 'Canonical frozen retro tally output package' } },
    '/retro/{id}/allocation/sensitivity.json': { get: { summary: 'Retro fragility diagnostics: ballot leave-one-out and cohort/filter scenarios' } },
    '/retro/{id}/allocation/counterfactuals.json': { get: { summary: 'Retro counterfactual package when present' } },
    '/retro/{id}/allocation/verify': { get: { summary: 'Verify retro snapshot hashes, tally recomputation, cohort filtering, trust pinning, ledger acceptance' } },
    '/governance': {
      get: { summary: 'Proposals, ballots, params, eligible voters (HTML or JSON)' },
    },
    '/governance/proposals': { post: { summary: 'Propose a parameter change (EigenTrust standing required)' } },
    '/governance/{id}/vote': { post: { summary: 'Quadratic ballot on a proposal' } },
    '/governance/{id}/tally': { post: { summary: 'Admin: close + apply param if passed' } },
    '/datasets': { get: { summary: 'Signed dataset release registry' } },
    '/datasets/{name}/release': { post: { summary: 'Admin: freeze slice → JSONL + manifest + OTS + IPFS pin' } },
    '/datasets/{name}/grants': {
      get: { summary: 'List access grants' },
      post: { summary: 'Payment-verified premium access grant' },
    },
    '/oracle/run': { post: { summary: 'Admin: run oracle collection cycle' } },
    '/sources': { get: { summary: 'Registered evidence sources' } },
    '/outcomes': { get: { summary: 'Outcome nodes + evidence trajectories' } },
    '/metrics': { get: { summary: 'Network health/funnel metrics' } },
    '/agent': { post: { summary: 'Deterministic cited natural-language query' } },
    '/silvi/sync': { post: { summary: 'Admin: sync a Silvi project (per-project apiKey or SILVI_* env pair)' } },
    '/treegens/sync': { post: { summary: 'Admin: sync Treegens plantings' } },
    '/soulutions/sync': { post: { summary: 'Admin: sync Soulutions projects + funding milestones' } },
    '/giveth/sync': { post: { summary: 'Admin: sync Giveth — {mode: backfill} pages projects (resumable), {mode: sweep} imports donations + QF rounds' } },
    '/gap/sync': { post: { summary: 'Admin: sync Karma GAP projects/grants/milestones (EAS attestations)' } },
    '/restor/sync': { post: { summary: 'Admin: sync Restor — {phase: enumerate} walks site sitemaps, {phase: hydrate} fetches site records (resumable, newest-first)' } },
    '/oc/sync': { post: { summary: 'Admin: sync OpenCollective — {phase: accounts} discovers collectives, {phase: orders} imports paid orders as donations' } },
    '/regen/sync': { post: { summary: 'Admin: sync Regen Network ecocredit classes/projects/batches' } },
    '/bloom/sync': { post: { summary: 'Admin: sync Bloom Network local chapters (public Supabase locations — {key} or BLOOM_ANON_KEY env)' } },
    '/oneplanet/status': { get: { summary: 'Admin: ping + connected workspaces' } },
    '/oneplanet/plans': { get: { summary: 'Admin: list plans in the bound OnePlanet workspace (pick a publish target)' } },
    '/oneplanet/plans/{uuid}': { get: { summary: 'Admin: plan summary — ?report=1 adds the full recorded-material report' } },
    '/oneplanet/oais/{uuid}': { get: { summary: 'Admin: OAI detail + attachments + progress history (?planUuid=)' } },
    '/oneplanet/find': { get: { summary: 'Admin: name→uuid resolution (?q=&kind=plan|oai&planUuid=)' } },
    '/oneplanet/search': { get: { summary: 'Admin: semantic search (?q=&scope=plan|content|knowledge)' } },
    '/oneplanet/publish': { post: { summary: 'Admin: publish plannodes as OAIs into a OnePlanet plan — {planUuid, planId|nodeIds, maxNodes, dryRun}' } },
    '/oneplanet/report': { post: { summary: 'Admin: attach to an OAI — {nodeId|oaiUuid, planUuid?, type=progress|guidance|case_study|story|chart|monitoring, ...fields}' } },
    '/oneplanet/update': { post: { summary: 'Admin: update an OAI — {nodeId|oaiUuid, planUuid?, name?, description?, status?, dueDate?}' } },
    '/oneplanet/pull': { post: { summary: 'Admin: read back a plan — {planUuid, store?} stores oneplanet-oai rows; progress on pushed OAIs → oracle-checks' } },
    '/oneplanet/tool': { post: { summary: 'Admin: raw MCP tool passthrough — {tool, args} over the exposed toolset' } },
    '/streams': { get: { summary: 'Superfluid recurring-support + yield streams' } },
    '/rounds/{id}/stream': { post: { summary: 'Record a stream intent (round-scoped)' } },
    '/rounds/{id}/stream/tx': { get: { summary: 'Unsigned CFA createFlow/deleteFlow calldata ?sender&token&receiver&flowRate&op' } },
    '/subscriptions': {
      get: { summary: 'Notification subscriptions' },
      post: { summary: 'Subscribe actor → lifecycle events (telegram|webhook|email)' },
    },
    '/subscriptions/{id}': { delete: { summary: 'Unsubscribe (soft delete)' } },
    '/overlaps/{id}/agreement': { get: { summary: 'Concerto-shaped agreement export for a confirmed coordination' } },
    '/overlaps/{id}/validate': { post: { summary: 'Human validation of an overlap record' } },
    '/evidence/anchor': { post: { summary: 'Admin: sha256 manifest → ledger' } },
    '/ledger': { get: { summary: 'Hash-chained event ledger' } },
    '/ledger/verify': { get: { summary: 'Verify ledger hash chain integrity' } },
    '/ledger/anchor': { post: { summary: 'Admin: OTS-anchor the ledger head to Bitcoin calendars' } },
    '/export/ops.ndjson': { get: { summary: 'Ops export — daily NDJSON snapshot (manifest last line: ledger_head + file_sha256)' } },
    '/export/ops': { get: { summary: 'Ops export index — spec, latest cut, dated files' } },
    '/export/ops/{day}.ndjson': { get: { summary: 'Ops export for one UTC day (YYYY-MM-DD.ndjson)' } },
    '/export/ops/rebuild': { post: { summary: 'Admin: force-rebuild the ops export snapshot' } },
    '/coordination': { get: { summary: 'Coordination graph summary' } },
    '/resources': { get: { summary: 'Commons resource library' } },
    '/portfolio': { get: { summary: 'Portfolio view across rounds/possibilities' } },
    '/tg': { post: { summary: 'Telegram webhook (secret-token validated)' } },
    '/verify': { get: { summary: 'Deployment self-check' } },
  },
  components: {
    securitySchemes: {
      admin: { type: 'http', scheme: 'bearer', description: 'ADMIN_TOKEN for writes marked admin' },
    },
  },
} as const;
