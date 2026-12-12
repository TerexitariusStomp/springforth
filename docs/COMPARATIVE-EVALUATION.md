# Comparative evaluation — partial rankings and mechanism-neutral vectors

Springforth's comparative-evaluation layer is designed around the failure modes
visible in public pairwise-evaluation datasets: unstable subject identifiers,
forced complete rankings from sparse evidence, unexplained magnitude outliers,
conflicting repeat judgments, and no independent recompute package.

## Canonical subject registry

A `ComparisonSet` freezes subjects before evidence collection. Each subject
has:

- stable `key` — the only identifier judgments may use;
- `kind` and optional internal id;
- optional canonical URI;
- aliases/redirects as provenance only;
- display label.

The registry freezes at the first accepted judgment. Corrections require a new
versioned set. Aliases are never accepted as judgment references; this prevents
silent repo redirect or casing drift from becoming two different subjects.

## Judgment rules

`POST /comparisons/:id/judgments` accepts:

- `juror`
- frozen subject keys `a` and `b`
- optional `winner` (`a`, `b`, or omitted for a tie)
- `magnitude >= 1` (default 1)
- rationale/note

A magnitude above 10 requires a non-empty rationale and is rejected otherwise.
A magnitude above 1 without a directional `winner` is malformed and rejected:
omitted winner means a tie. A direction with default magnitude 1 still counts
as direction in the primary estimator; magnitude 1 merely carries no ratio-scale
strength measurement for the secondary vector. Ledger timestamping is
authoritative for ordering; the export pseudonymizes jurors and hashes free text.

## Optional frozen juror eligibility

A set may carry `jurorPolicy` at creation:

- omitted or `{mode:"open"}` — compatibility behavior: any public ledger
  identifier may file;
- `{mode:"allowlist",members:[...]}` — exact frozen actor ids only;
- `{mode:"trust-epoch",trustEpoch:N,minValue:M}` — actors must exist in the
  committed trust-epoch score package with integer score at least `M` (default
  1). The epoch must already exist when the set opens.

The policy is part of the canonical input hash. Write-time rejection is
defense in depth; computation also partitions any ineligible rows and commits
`excludedComparisons` evidence so a replay can see exactly which ledger rows
were outside the rule. This is an eligibility boundary, not proof of
personhood or a claim that each ledger identifier is a unique human.

## Primary estimator: `partial-bt/v1`

The primary output is a partial ranking, not a forced total order:

1. direction-only judgments become win counts, regardless of whether magnitude
   is absent/defaulted to 1 or larger;
2. explicit ties are represented as half-wins in both directions — a documented
   approximation, not an exact Rao–Kupper tie process;
3. the vendored upstream `partial-rankings` implementation runs in deterministic
   serial mode;
4. tier structure, strengths, objective values, warnings, and boundary margins
   are stored in the canonical result package.

Subjects inside a tier are tied. Interfaces must not render a fake ordering
inside the tier. Disconnected or weakly connected evidence regions are marked
in diagnostics; cross-component superiority is not claimed.

Per-juror residual diagnostics may be present, but they are **not reliability
scores** and are never used to exclude or downweight jurors. This follows the
KDD 2024 warning that jointly inferred judge weights in weighted Bradley–Terry
models should not be interpreted as reliability.

## Secondary estimator: `graded-logratio/v1`

Magnitude-conditioned vectors are secondary evidence only:

- magnitudes greater than 1 on directional judgments are interpreted as signed
  log ratios under an explicit ratio-scale assumption; magnitude-1 directions
  are excluded rather than converted into fake exact-equality rows;
- default cap is 100x, with sensitivity across caps such as 10/100/1000;
- robust regression uses statsmodels/Huber-style methods rather than treating
  extreme claims as exact truth;
- disagreement with the partial-BT tier result is surfaced, not hidden.

The vector is not automatically authoritative because a juror typed 999x.

## Diagnostics

The evaluator reports compact diagnostics including:

- degree distribution and zero-degree subjects;
- connected-component count/sizes;
- repeated pairs;
- directional conflicts and agreements;
- explicit ties;
- missing rationale counts;
- capped/outlier magnitude counts;
- residual summaries;
- tier counts and boundary margins;
- top-weight concentration;
- partial-BT/magnitude disagreement;
- leave-one-comparison-out sensitivity for selected high-leverage rows;
- cap/model/aggregation sensitivity where computed.

These are diagnostics about evidence fragility, not accusations about jurors.

## Routes

- `GET /comparisons`
- `POST /admin/comparison-sets`
- `GET /comparisons/:id`
- `POST /comparisons/:id/judgments`
- `GET /comparisons/:id/suggest-next`
- `POST /admin/comparison-sets/:id/close`
- `GET /comparisons/:id/result`
- `GET /comparisons/:id/result/inputs.json`
- `GET /comparisons/:id/result/outputs.json`
- `GET /comparisons/:id/result/sensitivity.json`
- `GET /comparisons/:id/result/verify`
- `POST /comparisons/:id/score-vector`

`result/verify` checks the canonical input hash, evaluator result hash, evaluator
input/output binding metadata, and ledger-acceptance pointer. It does not claim
that the Worker re-ran the scientific estimator; numerical recomputation belongs
to the evaluator CLI/service verification lane.

`suggest-next` is deterministic heuristic coverage sampling with reason codes:
`no-direct-comparison`, `low-degree`, `bridge-evidence-regions`, and low
marginal value for repeated agreement. It is not claimed to be Bayesian-optimal
active learning.

## Evaluator availability and capacity gaps

Closing a set normally uses the configured evaluator service. If that lane is
unavailable or too small for the job, the set becomes
`computational-capacity-gap` with a ledgered error; Springforth does not invent
a degraded TypeScript ranking in place of the scientific implementation.

The recovery path is the offline CLI lane:

```bash
node scripts/comparison-offline.mjs --set <id> --base <api> --out response.json
curl -X POST -H "authorization: Bearer $ADMIN_TOKEN" \
  -H 'content-type: application/json' --data @response.json \
  <api>/admin/comparison-sets/<id>/import-result
```

The script invokes the same pinned Python evaluator package. The import endpoint
is admin-only and rejects responses unless `inputHash` binds exactly the
canonical input the service would have sent and `outputHash` commits to the
enclosed result. Stored provenance marks the lane `offline-cli`; independent
numerical recomputation remains the verifier CLI's job.

## Mechanism-neutral vector scoring

`POST /comparisons/:id/score-vector` accepts any vector keyed by canonical
subject keys. It stores:

- scale-normalized vector and vector hash;
- directional agreement with explicit tie/unknown handling;
- inversion count/rate;
- tier-violation count;
- secondary log-ratio cost under documented assumptions;
- coverage and evaluator input/output hashes;
- ledger timestamp.

Automatic baselines are added when a comparison set is linked to a frozen
funding-round snapshot and subjects map exactly to eligible need ids through
`internalId`, key, or canonical URI. No fuzzy matching is used. Baselines can
include uniform, direct donations, actual LR/pairwise output, standard LR,
legacy pairwise, pairwise2, and CO-QF when those rows exist. These are
scale-normalized priority/weight vectors: where a mechanism row exposes both
`weight` and capped `match`, the baseline uses `weight` because the comparison
is about relative priority, not post-cap payout rounding. Retro/manual vectors
likewise compare relative priority, not absolute dollars.

Vector scores measure fidelity to comparative judgments only. They are not
welfare measurements, impact measurements, causal estimates, or proof that a
mechanism should be preferred in every context.

## Privacy/export projection

The ops export publishes registries, pseudonymized jurors, hashed rationale and
note text, exact input/output hash pointers, tier/objective diagnostics, and
vector-score summaries. The verifier recomputes the numerical projection using
the Python evaluator package. Raw private artifact hashes still bind the
canonical service-side package; the export does not pretend hidden rationale
text can be reconstructed.
