# Ops export — charter §5 interface

Read-only, materialized NDJSON snapshot of the round for the ops leg.
Verify the file, don't trust the feed.

## Routes

| Route | What |
|---|---|
| `GET /export/ops.ndjson` | latest snapshot (`application/x-ndjson`) |
| `GET /export/ops` | JSON index: spec, latest cut, dated files |
| `GET /export/ops/<YYYY-MM-DD>.ndjson` | last build of that UTC day |
| `POST /export/ops/rebuild` | admin: force rebuild (pre-D0 sample run) |

Freshness: the snapshot rebuilds when the ledger head moves or when the
deployed export revision/build changes — hourly cron plus a staleness
check on each `ops.ndjson` request, so a polled file is at most one
event old and schema deploys do not leave a stale-revision file behind.
Dated files are the last build of their UTC day.

## File format

UTF-8 NDJSON, LF line endings, one record per line. The **manifest is
always the last line** and carries:

```json
{
  "type": "manifest",
  "spec": "springforth.ops-export/v1",
  "revision": "v1.8",
  "generatedAt": "…",
  "build": "abc1234 | null",
  "cut": { "seq": 4217, "ledger_head": "f83b…" },
  "counts": { "declaration": 12, "commitment": 31, "…": 0 },
  "records": 58,
  "file_sha256": "…",
  "recompute": "sed '$d' ops.ndjson | sha256sum"
}
```

- `spec` is the wire contract (manifest-last, two-hash verification) —
  it stays `v1` while changes remain additive. `revision` is the
  additive schema level; new record types bump it (v1.1, v1.2, v1.3
  below). A v1 consumer can ignore records it doesn't know.
- `build` is the deployed revision (`env.BUILD_ID`, set at deploy) —
  the answer to "which commit produced this file" — or `null` when the
  deploy didn't stamp one.

- `cut.ledger_head` — hash of the last ledger event at export cut.
  Byte-identical to `/ledger/verify`'s `head` at the same tip.
- `file_sha256` — SHA-256 over the bytes of every line *before* the
  manifest line (each LF included). Recompute:
  `sed '$d' ops.ndjson | sha256sum`

Two different checks: `file_sha256` proves the file arrived intact;
`ledger_head` says which public chain tip the file claims to describe.

## Record types

| `type` | Fields | Source |
|---|---|---|
| `declaration` | possibilityId, actor, at, status, threshold{min,max}, needs[{id,required,category}], brings[nodeIds], deadline, place, h3 | `possibility` + linked `plannode`s |
| `commitment` | id, possibilityId, actor, at, bringingNodeId, hours | `participation` |
| `quorum` | possibilityId, activated_at, committed[actor…] | quorumAt + joins ≤ activation |
| `evidence` | id, via (oracle-check / forum-post / report / claim-artifact / ops-report), nodeId/possibilityId/claimId, uriHash/textHash/refHash, verification ('self-reported' on ops-report only), at | checks (demo excluded), forum evidence posts, report.evidence, claim artifactRefs, ops-leg offline reports |
| `attestation_edge` | via (appreciation / attestation), id, from, to, possibilityId, at | `appreciation`, `attestation` — deduped to one edge per pair (earliest) |
| `match_flow` | lane (matching_fund / pledge / donation / stream / yield / revshare), id, roundId/possibilityId/needNodeId, actor, amount, currency, state, at | `round`, `pledge`, `donation`, `recurring-support`, `yieldstream`, derived |
| `trust_epoch` | epoch, program, cut{seq,ledger_head}, inputHash, paramsHash, outputRoot, totalValue, scoresHash, edgeCount, actorCount, at | `trust-epoch` journals — pointers, not score blobs |
| `external_trust` | id, network, root, account, actor, value, totalValue, at | `external-score` — leaves verified against a trustgraphs network's accepted root. `account` stays raw (it's the public leaf key); `actor` pseudonymizes |
| `voucher` | id, issuer, unit, supply, state, termsHash, at, **source, chainAddress, chainId, observedAt** | `voucher` — redeemable commitments; `source:clc` rows are projections of CLC GiftableToken contracts |
| `holding` | id, holder, voucherId, amount, at, **source, chainRef** | `voucher-holding` — circulating inventory incl. `pool:`/`protocol:` holders |
| `pool` | id, operator, indexUnit, accepted[{voucherId,rate,limit,state}], poolFeeBps, protocolFeeBps, state, at, **source, chainAddress, chainId, observedAt, sealState, feeAddress, quoterType** | `commitment-pool` — CLC SwapPool projections: curation + limits mirrored, `sealState` = contract freeze bitmask |
| `pool_exchange` | id, poolId, actor, give{voucherId,amount}, receive{voucherId,amount}, fees{voucherId,pool,protocol}, rates, at, **source, chainRef** | `pool-exchange` — `chainRef` carries the settlement txHash |
| `redemption` | id, voucherId, holder, amount, state, at, resolvedAt, **chainRef** | `redemption` — discharge records; `chainRef` = return-transfer txHash |
| `clc_track` | id, trackingId, txHash, possibilityId, actor, status, chainId, at, confirmedAt, blockNumber, exchanges | `clc-track` — CLC transactions *reported as* coordinated by an actor (`POST /clc/track`); `status` moves `submitted`→`confirmed`/`failed` as receipts resolve; `exchanges` links decoded `pool_exchange` ids. `confirmed` proves the tx mined — NOT that the named actor initiated it (that join needs a wallet binding + signed intent) |
| `test_resolution` | id, possibilityId, questionId, actor, state, runner, beliefHash, failState, result, at, resolvedAt | `test` — every proposed experiment lands somewhere: `passed`/`failed`/`running`/`proposed`. Failed experiments are evidence too |
| `dispute` | id, targetKind, targetId, by, reasonHash, state, at, resolvedAt | `dispute` — flags are events, never edits; contested evidence stays visible in the denominator |
| `outcome_report` | id, possibilityId, actor, outcome, energyDelta, wouldRepeat, incremental, costReportHash, collector, lang, selfReported, at | `outcome-report` — post-encounter survey (IER/NPOR/energy probes); `collector` names who administered it |
| `exposure` | id, possibilityId, actor, via='deck-serve', attribution='self-asserted', at | `exposure` — first-view reach; entity-backed telemetry (not a ledger event), self-asserted actor |
| `referral` | id, possibilityId, fromActor, toActor, noteHash, at | `referral` — organic invites |
| `interest` | id, possibilityId, actor, level, source, relation, at | `interest` — warm intent |
| `question` | id, possibilityId, actor, state, textHash, answer{actor,textHash,at}, at | `question` — intention responses |
| `council_decision` | id, possibilityId, titleHash, mode, proposer, decider, state, outcome, rationaleHash, responses[], closesAt, at | `council-decision` — consent trail |
| `allocation_snapshot` | id, subjectKind, subjectId, mechanism, cut{seq,ledger_head}, inputHash, paramsHash, outputHash, sensitivityHash, counterfactualsHash, evaluator, at | `allocation-snapshot` — hash-bearing recompute journal; canonical packages remain fetchable at allocation endpoints |
| `forecast_question` | id, possibilityId, policyId, cutoff, minAttesters, disputeGraceHours, predictorPolicy, state, resolution{outcome,resolvedAt,basisHash}, statementHash, at | `forecast-question` — attested-completion question; statement text exported only as hash |
| `forecast` | id, questionId, possibilityId, surface, source, venue, predictor, probability, filedAt, externalAt + externalTimestampStatus, evidenceRefHash, modelVersion, liquidity/volume/uniqueTraders/spread/depth, at | `forecast` — predictor pseudonymized; external timestamps labeled external claims |
| `forecast_freeze` | id, questionId, forecastId, possibilityId, surface, source, predictor, probability, filedAt, quorumAt, at | `forecast-freeze` — immutable latest-at-quorum copy |
| `forecast_score` | id, inputHash, outputHash, result, projection='pseudonymized-evaluator-output', at | `forecast-score` — evaluator numerical output projected into export pseudonym/id namespaces |
| `comparison_set` | id, titleHash, purposeHash, state, subjectCount, subjects[{key,kind,canonicalUri,aliases}], registryFrozenAt, roundId, possibilityId, algorithm, jurorPolicy, resultInputHash/resultOutputHash, at | `comparison-set` — canonical registry; aliases provenance only |
| `comparison` | id, setId, juror, a, b, winner, magnitude, rationaleHash, noteHash, at | `comparison` — pairwise judgment; juror pseudonymized and free text hashed |
| `comparison_result` | id, setId, inputHash, outputHash, tierCount, tiers, diagnostics, objective, at | `comparison-result` — evaluator output pointers plus tier/objective diagnostics |
| `vector_score` | id, setId, label, mechanism, submitter, vector, vectorHash, inputHash, outputHash, directionalAgreement, inversions, at | `vector-score` — mechanism-neutral fidelity-to-judgments result |
| `pass_summary` | possibilityId, count | `pass` — per-card AGGREGATE only; no actor field exists (privacy invariant) |
| `intervention` | id, interventionType, targetKind, targetId, channel, actor, at | `intervention` — ops/organizer actions; ADR denominator |
| `exit` | id, actor, reasonHash, at | `exit` — churn records |
| `access_exclusion` | id, channel, reason, count, actor, at | `access-exclusion` — ops-observed exclusions, aggregate |
| `amendment` | id, subject, field, oldValue, newValue, reasonHash, approver, independent, effectiveSeq, at | `amendment` — labeled post-hoc rule changes |
| `coordination_effort` | id, week, actor, possibilityId, hours, activity, selfReported:true, at | `coordination-effort` — self-reported hours; the denominator of coordination leverage. Always labeled |
| `baseline_report` | id, cohort, actor, period, summaryHash, at | `baseline-report` — pre-platform coordination stats, self-reported by definition |
| `readout` | id, possibilityId, roundId, titleHash, result(positive/null/negative/mixed), bodyHash, actor, at, publishedAt | `readout` — published results as ledgered artifacts; negative/null outcomes are first-class |
| `anchor` | id, seq, hash, calendar, status, submittedAt, upgradedAt, receiptBytes | `anchor` — OTS Bitcoin-calendar timestamp proofs over ledger heads; raw seq+hash (public chain data) |

Provenance fields (`source`, `chainAddress`, `chainId`, `chainRef`,
`observedAt`) are emitted **raw** — public on-chain data, deliberately
exempt from pseudonymization so any record is verifiable on
gnosisscan.io, not just recomputable from the file. `null` when absent.

`matching_fund` records carry `skimBps`/`upstreamSplitBps` — the round's
frozen revenue params (love.fund criterion #20 / #6). `revshare` records
are derived, emitted only when accrued skim on *settled* donations is
nonzero (same math as `endowmentAccrual`: amount × bps / 10000).

Actors are pseudonymized: `a_<16-hex>` = sha256(salt, actor) — stable
across daily files so records join over time. Pseudonymous, not
anonymous; salt rotates via `EXPORT_SALT`.

Evidence is pointers, never footage: URIs hash to `uriHash`, free text
to `textHash`/`refHash`. `via:'ops-report'` evidence carries
`verification:'self-reported'` permanently — the ledger records the
ops leg's claim about offline coordination, never an observation of it.

## The funnel (manifest.funnel)

Every declared card lands somewhere — the denominator is computed from
the cut, not asserted:

- `declared` — all `possibility` rows in the cut
- `quorum` — cards with `quorumAt` set
- `completed` / `expired` — terminal states
- `disputed` — open+resolved `dispute` rows
- `testFailed` — `test` rows in state `failed`

Cards still `active`/`draft`/`quorum` are the in-flight remainder:
`declared − quorum − expired` is not a bug, it's the live set.

## Lifecycle states

`possibility.status`: `draft → active → quorum → completed | expired`.
`declaration.status` in the export mirrors it verbatim. `test.state`:
`proposed → running → passed | failed`. `dispute.state`:
`open → resolved | dismissed`. `anchor.status`: `pending → attested`
(once the Bitcoin calendar returns the upgraded OTS receipt).

## Consistency model

- **One cut, not head-at-T/entities-at-T′.** The rebuild reads the
  ledger head *and* every entity table in a single `db.batch` (one D1
  transaction), so the file describes exactly one database instant. A
  write that lands mid-build either joins the whole cut (the head moves
  with it) or waits for the next one.
- **Write side.** New write paths use `ledgerAppendWith` — entity rows
  and their provenance event land in the same atomic batch (a
  concurrent append collides on the seq key and retries). Legacy lanes
  still write entity-then-event; a record there can appear one race
  window ahead of its cause event, which lands in the next cut.
- **Dated files self-heal.** If a dated write *and* its
  `snapshot_failed` event both failed, the fast path re-puts the stored
  snapshot and records `ops-export.snapshot_recovered` — an unchanged
  head no longer leaves the gap unfilled. A `dayfailed-<day>` marker
  keyed on `file_sha256` dedupes retries: identical bytes fail once,
  then the marker (plus the ledger event) is the record — a *new*
  snapshot for the same day always retries.

## Known limits

- Snapshot body is stored as a D1 entity JSON row — fine at pilot scale;
  past ~1MB of export the lane should move to R2.
- A disputed attestation is a flag *event*, not an edit — nothing in
  this export is ever rewritten; corrections append.

## v1.1 (2026-11-08)

- Record `id` and id-shaped join fields (`needs[]`, `brings[]`,
  `bringingNodeId`, `nodeId`, `needNodeId`, `claimId`, attestation `to`)
  ship as opaque `x_<hash>` values: `x_` + `sha256("${salt}:id:${raw}")[:16]`.
  Same input → same output, so joins hold. `a_` and `x_` share the salt.
- New `claim` record type: every claim an edge can target gets a row,
  evidence or none. Fields: `claimId`, `possibilityId`, `state`,
  `contributors[]` (pseudonymized), `nodeIds[]`, `checks`,
  `appreciations`, `artifacts`, `scopeHash`, `at`.
- Salt: `env.EXPORT_SALT` if set, else a random UUID minted once and
  persisted server-side. The spec-string fallback is deprecated —
  `a_`/`x_` values rotated once at this schema's first cut.
- Rebuild gate compares `cut.seq` AND `cut.ledger_head`, not seq alone.
- A failed dated write appends an `ops-export.snapshot_failed` ledger
  event; a failed cron refresh appends `ops-export.refresh_failed`.
- `/ledger/verify?seq=N` returns `{ ok, seq, head }` at exactly that cut
  (404 beyond the head). Same-cut replay: dated file + `?seq=` +
  `sed '$d' file.ndjson | sha256sum`.
- Salt minting is atomic (`putIfAbsent`): concurrent first-time callers
  converge on the single persisted salt rather than racing two minted
  values where only one wins the write.

## v1.2

- New `trust_epoch` record type: one row per accepted trust epoch,
  carrying the journal fields — `epoch`, `program`, `cut{seq,ledger_head}`,
  `inputHash`, `paramsHash`, `outputRoot`, `totalValue`, `scoresHash`,
  `edgeCount`, `actorCount`, `at`. These are *pointers, not score blobs*:
  a reviewer fetches `/trust/epochs/:n/inputs.json` and `/scores.json`
  against the same cut, recomputes, and compares root/hashes — recipe
  in `docs/TRUSTGRAPH.md`. `cut.ledger_head` replays against
  `/ledger/verify?seq=` exactly like the manifest's own head.
- `matching_fund` / retro records pin `trustEpoch` at open; the epoch
  rows let a reviewer reproduce the trust inputs an allocation or
  cohort decision was computed over.
- New `external_trust` record type (emitted only when rows exist):
  per-actor entries verified against an external trustgraphs network's
  accepted Merkle root — `network`, `root`, `account` (raw public leaf
  key), `actor` (pseudonymized), `value`, `totalValue`, `at`.

## v1.3 (2026-11-15)

- `revision` + `build` join the manifest: the additive schema level and
  the deployed revision (`env.BUILD_ID`), so "which commit produced
  this file" is answered inside the file, not in a forum post.
- Consistent cut: head + entity reads now run in one `db.batch`
  transaction (see Consistency model). Dated files self-heal after a
  double-write failure (`ops-export.snapshot_recovered`).
- `claim.artifact` ledger events carry `uriHash`, not the raw URI — the
  event still commits to the exact URL (sha256 of it is recomputable)
  without pinning a possibly-sensitive string into the append-only
  record. Claim write paths are atomic (`ledgerAppendWith`).
- New CPP-lane record types (`voucher`, `holding`, `pool`,
  `pool_exchange`, `redemption`) — commitment pools' exchanges,
  redemptions, fulfillment, and pool inventory become measurable in the
  readout (docs/CPP.md).

## v1.4 (2026-11-17)

- The pooling lane moved onto CLC rails (docs/CLC-INTEGRATION.md):
  the D1-native write implementation was retired, and CLC pools/
  vouchers now sync in as `source:'clc'` projections keyed by chain
  address.
- Provenance fields on the pool-lane records — `source`,
  `chainAddress`, `chainId`, `observedAt`, `chainRef`, plus pool-side
  `sealState`/`feeAddress`/`quoterType` — every projection is
  independently verifiable on-chain (raw emission, by design).
- New `clc_track` record type — CLC transactions (trackingId/txHash)
  attributed to the possibility/actor that coordinated them: the
  "which allocation caused which exchange" join.

## v1.5 (2026-11-21)

Validation-hardening lane, answering the three-validity review
(docs/VERIFICATION.md):

- `manifest.funnel` — the denominator made explicit (see above).
- New record types: `test_resolution`, `dispute`, `coordination_effort`,
  `baseline_report`, `readout`, `anchor`; `evidence` gains
  `via:'ops-report'` with `verification:'self-reported'`.
- `attestation_edge.attesterCount` — distinct attesters per subject
  across both lanes, so the charter's ≥3-attester rule is checkable
  in-file.
- `declaration` gains `cohort`, `arm` (`baseline|platform|delayed`),
  `facilitation` (`full|minimal`) — the staggered-rollout fields a
  causal readout needs; `null` when unclassified, never silently
  'platform'.
- OTS anchoring is now automated: `maybeAnchorLedgerHead` submits the
  head to both Bitcoin calendars at most once per 55 min (anchor-state
  gate), upgrades pending receipts on the same cadence, and runs from
  both the hourly cron and ambient traffic. `POST /ledger/anchor`
  remains the manual path.
- Ops-leg write endpoints (all admin-authed, entity+event atomic):
  `POST /ops/report`, `/ops/effort`, `/ops/baseline`, `/ops/readout`,
  `/ops/dispute`.


## v1.6 (2026-11-24)

New record types (Beacon-review integration):

- `outcome_report` — post-encounter survey (outcome, energyDelta,
  wouldRepeat, incremental, costReportHash, collector, lang);
  `selfReported: true` always. Unlocks IER/NPOR/energy-delta.
- `exposure` — first named-viewer card view; `via:'deck-serve'`,
  `attribution:'self-asserted'` (the `?actor=` claim, not verified
  identity). Entity-backed telemetry — never ledger events, so reach
  records can't thrash the head.
- `referral` — organic invites (fromActor→toActor, pseudonymized).
- `interest` — warm intent (level, source, relation).
- `question` — intention responses (state + answer folded).
- `council_decision` — consent trail (mode, responses, rationaleHash).
- `pass_summary` — per-card aggregate pass counts. No actor field
  exists by design (privacy invariant).
- `intervention` — ops/organizer actions; the ADR denominator.
- `exit` — churn records (reasonHash).
- `access_exclusion` — ops-observed channel exclusion counts.
- `amendment` — labeled post-hoc rule changes (subject, field,
  old/new values raw, reasonHash, independent flag, effectiveSeq).

New fields: `declaration.{occasion,beneficiary}`,
`commitment.{source,relation}`, `interest.{source,relation}`,
`baseline_report.collector`,
`readout.{decision,confidence,nextEvidenceHash,decisionOwner,
reviewDate,sampleRationaleHash}` (decision admits
`insufficient-evidence`), `evidence via:'ops-report'.channel`
(pre-existing).

Funnel additions: `surveyed`, `interventions`, `exits`, `amendments`.

**Signed manifests**: when `EXPORT_SIGNING_JWK` is configured, the
manifest carries `signature` (Ed25519 JWS over
`file_sha256:ledger_head:seq`) + `keyId`. Public key served at
`/.well-known/springforth-keys.json` — verify with
`node scripts/verify-export.mjs`. Unconfigured → `signature:null`
exported honestly, never omitted.


## v1.7 (2026-11-28)

External-audit fixes (DizAstraDex/CoWizardex 2026-11 review):

- **Signature coverage widened (v2 statement).** The JWS payload now
  carries `{ v:2, spec, revision, generatedAt, build, cut, counts,
  records, funnel, round, file_sha256 }` — the old
  `file_sha256:ledger_head:seq` tuple stays as `signingInput` for v1
  consumers, but the signed statement binds every displayed metadata
  field. A manifest claiming `funnel.completed=9999` no longer
  verifies. `keyId` must equal `sf-export-<sha256(pubkey.x)[:12]>` —
  an invented key id fails rather than falling back to the first key.
- **Join keys are raw where the target row publishes raw.**
  `coordination_effort.possibilityId`, `readout.possibilityId`,
  `clc_track.possibilityId`, `baseline_report.cohort`, and
  `intervention.targetId` (possibility targets) join directly to
  `declaration.possibilityId` / `need_node.id` — the hashed-`oid()`
  joins are gone. Actor targets stay pseudonymized.
- **`attesterCount` is namespaced per lane.** Appreciation→actor and
  attestation→claim edges maintain separate maps — a collision
  between an actor id and a claim id can no longer fabricate the
  charter's ≥3-attester floor. `eligibleAttesterCount` (attesters
  outside the card's committed set) is exported alongside, with the
  attester model stated in `manifest.attesterModel` — distinct
  attestations counted, independence not established.
- **`application` records** — round intake including rejections
  (`state` raw: submitted/accepted/rejected). The rejection lane is
  part of the denominator.
- **Custody labels on `match_flow`.** `custody: 'none'` when no
  deposit evidence exists (a `bound` pledge is a commitment record,
  not money held — `stateMeaning` says so explicitly);
  `custody: 'external-referenced'` + `depositRef`/`rail` when a
  settlement reference is attached. `released` is labeled an external
  rail, never custody evidence.
- **Classification fields emitted.** `declaration` gains `round` and
  `sample`; `cohort`/`arm`/`facilitation` remain. Null means
  unclassified — `manifest.round.state` says whether any round is
  open, so a null pair reads as a pre-pilot record, not a Mars
  outcome. `POST /admin/possibilities/:id/flags` (ADMIN_TOKEN)
  retro-labels existing rows.
- **`rulesVersion` epochs.** Every record stamps the rules version it
  ran under (amendment count at record time); `manifest.rulesEpochs`
  lists the boundaries. Per Alena's point, a readout can now state
  which rules apply per result. `pass_summary` gains `id`.
- **`funnel.cancelled`** added to the denominator alongside
  `expired`.

Anchoring (still in-file, `anchor` records):

- **`subject` distinguishes anchor kinds.** `ledger-head` anchors
  timestamp the chain tip; `export-file` anchors timestamp a file
  digest. `/ledger/proof` filters to `ledger-head`, orders by numeric
  seq (not text id), returns `subject` and `hashMatchesHead`, and is
  labeled a lookup — `ots verify` confirms chain inclusion.
- **Receipts are stored and validated.** Submission responses and
  upgrades are parsed as real OTS files; `attested` requires a parsed
  Bitcoin attestation in the receipt tree — an HTTP 200 with an empty
  or unparseable body no longer marks anything attested.
- **No self-anchoring feedback loop.** File anchoring no longer
  appends a ledger event, so anchoring can't move the head and force
  a rebuild→re-anchor cycle.
- **Per-calendar coverage retry.** Each `anchor-file-*` row is its
  own dedupe key; a partial or total initial failure retries on the
  unchanged cut (the marker is written only on full coverage), and
  the fast path re-attempts missing coverage on the next refresh.

## v1.7 follow-up fixes (2026-11-30, second-round review)

A second independent review (42 isolated scenarios, Gitcoin thread
post #70) found boundary issues inside the v1.7 work:

- **OTS receipts.** Calendars return the raw `Timestamp`
  serialization, not the detached-file format — receipts now parse
  either. `OpAppend`/`OpPrepend` argument order matched upstream
  `op.py` (was inverted). Attestation payloads are validated — a
  bitcoin/litecoin attestation needs a nonempty varuint block-height
  payload and a `pending` attestation needs a nonempty valid UTF-8
  URI, otherwise `invalid` instead of `attested`.
- **Delivery funnel.** `sample: true` cards are excluded like
  `demo`. Cancelled cards only reach the `quorum` stage when the
  card actually crossed quorum first (`quorumAt`) — a pre-quorum
  cancellation no longer inflates quorum or mints a repeat
  organizer. `verified` counts only positive checks
  (`result === 'match'`) or attestations — pending/mismatch checks
  are not verification; `verifiedAttested` reports the stricter
  attestation count separately.
- **Completion endpoint.** A report requires a non-blank summary,
  and the card update + ledger event land in one atomic batch
  (`ledgerAppendWith`) — a failed insert can't leave a completed
  card with no ledger event.
- **Review metrics.** ADR counts actions *following* an intervention
  within 72h (was absolute-difference, which counted actions before
  the intervention). Resilience requires a declaration *after* the
  expired card's deadline (an older surviving card no longer
  counts). `viableRateSurveyed` applies the documented formula —
  positive outcome + attested + undisputed — not just positive +
  completed.
- **Signed statement.** The v2 statement now includes `rulesEpochs`
  and `attesterModel` — both were unsigned manifest fields.
- **Verifier.** `--day` date mismatches fail instead of warning;
  offline runs document `--keys` for local JWK Sets.

## v1.8 (2026-12 evaluation layer)

Scientific allocation/comparison/forecast artifacts join the same cut:

- **`allocation_snapshot`** — hash-bearing journals for frozen funding and
  retro allocations. Rows carry input/params/output/sensitivity/counterfactual
  hashes and evaluator availability. They are pointers to canonical packages,
  not duplicated allocation blobs.
- **Forecast calibration records** — `forecast_question`, `forecast`,
  `forecast_freeze`, and `forecast_score`. Predictors pseudonymize, evidence
  references hash, external timestamps are labeled external claims, and score
  rows carry evaluator input/output hashes plus a pseudonymized numerical
  projection.
- **Comparative evaluation records** — `comparison_set`, `comparison`,
  `comparison_result`, and `vector_score`. Registries export canonical keys,
  kinds, canonical URIs, and aliases; jurors pseudonymize; rationale/note text
  hashes. Result rows carry exact hashes, tier counts/structures, diagnostics,
  and objective values. Vector rows carry the vector, vector hash, directional
  agreement, and inversion summaries.
- **Verifier recomputation.** `scripts/verify-export.mjs` validates schema-
  critical fields, registry joins, resolution/cutoff timing, freeze timing,
  and scored-population rules. It invokes the pinned Python evaluator CLI for
  forecast/comparison/vector numerical recomputation instead of maintaining a
  second JavaScript scientific implementation. `--verify-live` additionally
  queries live allocation verification endpoints; `--require-evaluator` makes
  evaluator absence a failure rather than a skip.
- **Eligibility replay.** `predictorPolicy` and `jurorPolicy` export with
  member ids pseudonymized through the same actor namespace as the rows they
  govern. Open and allowlist policies are therefore replayable offline even
  though the ineligible raw rows remain visible for transparency. Trust-epoch
  policies are honestly marked not offline-replayable from the export alone
  because score blobs stay behind the trust-epoch endpoints.
- **Offline verification fixture.** `pnpm verify:v18-fixture` builds a signed
  deterministic v1.8 export in `out/v18-export-fixture/`, including resolved
  forecast questions, latest-at-cutoff scoring, an ineligible predictor, an
  ineligible high-magnitude juror row, comparison/vector results, a local
  ledger cut, and a fresh Ed25519 export key. It then runs
  `scripts/verify-export.mjs --require-evaluator` fully offline. The fixture
  proves evaluator recomputation over the published pseudonymous projection;
  it is not sample production data and does not require network access.
- **Privacy boundary.** Raw rationale, notes, resolution statements, and
  evidence references are hashes in the export. The evaluator verifier compares
  the published projection and exact numerical semantics; it does not claim to
  reconstruct hidden raw text. Forecast-score `scores` and per-question summary
  rows both project raw question/forecast/predictor identifiers.

Interpretation boundary: allocation counterfactuals, comparison vector scores,
and forecast scores are evaluation artifacts. They are not welfare estimates,
impact measurements, causal attribution, or automatic allocation instructions.
