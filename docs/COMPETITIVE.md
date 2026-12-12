# Competitive position — honest, not promotional

Where this evidence layer sits against the impact-attestation
ecosystem, and what we deliberately don't try to be.

| | Karma GAP | Hypercerts | OSO | Verax | **Springforth export** |
|---|---|---|---|---|---|
| Layer | on-chain grantee accountability | impact certificates (ERC-1155) | OSS metrics pipeline | attestation registry | recomputable evidence substrate |
| Whole-cut recomputability | no — per-attestation | no | no | no | **yes — `file_sha256` + manifest** |
| Anchored timestamps | chain-native | chain-native | no | chain-native | **OTS/Bitcoin + ledger-head anchors** |
| Inclusion proofs | no | no | no | no | **`/ledger/proof` (SCITT-style)** |
| Signed export | no | n/a | no | n/a | **Ed25519 manifest + well-known JWKS** |
| One-command verifier | no | no | no | no | **`scripts/verify-export.mjs`** |
| Disclosure control (k≥5) | no | no | no | no | **yes** |
| Denominator/funnel honesty | milestones only | claims only | activity only | attestations only | **declared→quorum→completed→expired** |
| On-chain composability | **yes (EAS)** | **yes (tokenized)** | API | **yes** | records EAS-mintable in shape only |
| Marketplace | no | **yes** | no | no | no |
| Dashboard UX | **yes** | **yes** | **yes** | minimal | plain JSON/NDJSON |

## What we surpass on

- **Verifiability without a chain**: a reviewer takes one file and
  independently recomputes the entire record — hash, ledger prefix,
  signature, anchors. GAP/EAS data is queryable but requires
  indexing an ecosystem to verify; ours is a single NDJSON + a
  5-check script.
- **Denominators**: failures, expiries, disputes, non-responses are
  records. Impact dashboards show the numerator.
- **Disclosure control**: k≥5 cell suppression is the documented
  privacy standard; nobody else in this space enforces it.
- **Epistemic honesty**: `null` metrics with named gaps rather
  than plausible-looking numbers from thin data.

## What we deliberately don't compete on

- **On-chain composability** — EAS/Verax attestations compose into
  contracts and indexers. Our `attestation_edge`/`outcome_report`
  records carry EAS-mintable field shapes so the export *feeds*
  that layer rather than duplicating it.
- **Tokenization/marketplace** — Hypercerts' contribution.
- **Dashboards** — GAP/OSO's contribution; we expose JSON/NDJSON.

Position: the verification and evidence substrate other layers
*consume* — a transparency-service-shaped export, not another
dashboard. CIDS-aligned `outcome_report` field names keep records
portable into the Common Impact Data Standard ecosystem.

## v1.8 scientific-evaluation position

The evaluation layer now targets a second competitive axis: reproducible
allocation and calibration science. Claims below are limited to artifacts that
exist in the repository or API.

| Capability | Deep Funding-style pairwise pipelines | RetroPGF-style tallying | Gitcoin/Allo-style QF | Springforth v1.8 |
|---|---|---|---|---|
| Canonical input freeze | often dataset files, but pipeline linkage/versioning incomplete | usually UI/tally output, not full canonical input package | round data exists, recompute package usually bespoke | **yes — input/params/output hashes + ledger acceptance** |
| Sparse-evidence ranking honesty | complete rankings commonly implied | n/a | n/a | **partial-BT tied tiers; disconnected evidence explicit** |
| Juror-weight misuse resistance | often unclear | n/a | n/a | **no inferred juror reliability weights; diagnostics labeled non-reliability** |
| Magnitude-outlier handling | varies; often opaque | n/a | n/a | **ratio-scale assumption explicit; caps/robust secondary model** |
| Mechanism-neutral vector comparison | mechanism scores itself | mechanism scores itself | mechanism scores itself | **uniform/direct/LR/legacy pairwise/pairwise2/CO-QF/manual vectors against same frozen comparisons** |
| Outcome calibration | juror-agreement resolution is not downstream outcome verification | not native | not native | **attested-completion yes/no/invalid resolution + Brier/log/BSS/thinness diagnostics** |
| One-command numerical verification | no common artifact | no | no | **`scripts/verify-export.mjs` invokes the same Python evaluator CLI** |
| Live market integration | sometimes proposed | no | no | deliberately no — forecasts measured, not obeyed |

### What Springforth can now claim

- **End-to-end recomputability:** frozen funding and retro allocation artifacts
  expose canonical inputs/outputs/sensitivity/counterfactuals and live verify
  endpoints; export rows bind the same hashes at a ledger cut.
- **Scientifically safer comparative evaluation:** sparse evidence produces
  tied tiers rather than false total orderings; magnitude judgments are
  secondary and assumption-labeled; conflicts/sparsity/outliers are first-class
  diagnostics.
- **Mechanism-neutral comparison:** automatic baselines are generated only by
  exact frozen subject/allocation identifier linkage. No fuzzy repo/name
  matching is used.
- **Calibration beyond juror agreement:** forecasts are resolved against the
  ledger's attested-completion policy, with invalid/unresolved rows excluded
  and small-n calibration claims suppressed.
- **Upstream-composed implementation:** heavy numerical work uses pinned,
  licensed scientific dependencies and vendored GPL upstreams rather than a
  hidden second implementation.

### What still cannot be claimed

- No causal claim that funding or a mechanism caused impact.
- No Bayesian-optimal active-learning claim for next-pair suggestions.
- No claim that pairwise2/CO-QF are production money-moving defaults; they are
  counterfactual/comparator lanes until deployment economics and governance
  approve them.
- No live market integration or verifiable external market timestamp claims.
- No superiority claim where a competitor artifact was not directly measured;
  the table is a capability comparison, not a benchmark score.
