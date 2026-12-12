# Allocation snapshots — canonical freeze and recompute protocol

Springforth treats an allocation as a scientific artifact, not a page-render
byproduct. When a funding round closes or a retro round is tallied, the exact
inputs, resolved parameters, outputs, sensitivity diagnostics, and mechanism
counterfactuals are frozen behind RFC 8785 canonical hashes and accepted by the
ledger in one atomic write batch. Mutable freeze inputs and the ledger head are
read in one D1 batch, so the canonical package describes one database instant
rather than a torn sequence of table reads. If a relevant write races the close,
the close is linearized at the documented input cut; later rows belong to the
next ledger state rather than being silently merged into the snapshot.

## Freeze ownership under concurrency

The snapshot row is also the idempotence key. The final commit performs the
`round.allocated`/`retro.tallied` ledger insert only while that snapshot row is
absent, then inserts the snapshot and data package with `ON CONFLICT DO NOTHING`
in the same D1 batch. Concurrent admin close/tally requests therefore serialize
to one acceptance owner: losers insert no duplicate ledger event, do not
overwrite the winner's package, and re-read the persisted artifact. Retries are
safe after a crash or a ledger-sequence collision; an existing complete package
wins. A partial legacy package is treated as corrupt operator state rather than
silently repaired.

## Entities

`AllocationSnapshot` (kind `allocation-snapshot`) is the compact journal:

- `subjectKind`: `funding-round` or `retro-round`
- `subjectId`: round id
- `cut`: ledger sequence/head/time before the closing write
- `mechanism`
- `inputHash`, `paramsHash`, `outputHash`, optional `sensitivityHash` and
  `counterfactualsHash`
- `evaluator`: lane and availability metadata for advanced scientific jobs

`AllocationSnapshotData` (kind `allocation-snapshot-data`) is the canonical
package those hashes commit to. It contains:

- `input`
- `params`
- `output`
- optional `sensitivity`
- optional `counterfactuals`

Canonical bytes are produced by RFC 8785. TypeScript uses `canonicalize`;
the Python evaluator uses `rfc8785.py`. Hashes are SHA-256 over canonical UTF-8
bytes (`src/canon.ts`, `evaluator/springforth_eval/canonical.py`).

## Funding-round input package

The funding freeze records:

- round id, matching fund/currency, sorted eligible need ids, open/close times,
  matching mode, conviction flag, endowment flag, explicit social groups when
  present, and pinned trust epoch;
- exact eligible donations, sorted deterministically, including demo markers;
- trust-edge provenance (`pinned-trust-epoch` or the explicit live-graph close
  fallback) and the sorted edge list actually used;
- actor-wallet mappings relevant to donors;
- oracle checks relevant to eligible needs;
- resolved parameters: `alpha`, `beta`, `M`, `gamma`, `capPct`, evidence-boost
  flag, conviction flag, rounding policy, and identity policy.

The existing `pairwise` mechanism is retained as `legacy-pairwise` in
counterfactual packages. It is not represented as the literature's exact
magnitude-bounded pairwise subsidy rule.

## Retro-round input package

The retro freeze records:

- round configuration and fund;
- every submitted ballot, not only accepted ballots;
- the derived badgeholder cohort;
- accepted ballot ids and rejected ballot metadata;
- pinned trust epoch and edges used to derive the cohort;
- points-per-ballot/filtering rules.

Tally execution itself filters to the derived cohort. Route-time enforcement
is defense in depth, not the sole control.

## Output package

Funding rows contain deterministic `needNodeId`, direct donations, donor count,
mechanism weight, match, and total. Totals and diagnostics are explicit:
zero-weight needs, single-donor needs, and demo-donation counts.

Retro rows contain the deterministic tally and allocation amounts, plus
accepted/rejected ballot metadata in diagnostics.

Rounding is documented in `params.rounding`; simple TypeScript mechanisms are
verified byte-for-byte after canonicalization. Iterative Python evaluator jobs
are verified through exact discrete structure plus documented numeric tolerance
in the export verifier.

## Sensitivity diagnostics

Sensitivity packages are deterministic fragility diagnostics. They are not
confidence intervals, welfare measurements, or proof of collusion.

Funding scenarios include, where applicable:

- evidence boost off;
- alpha/beta plus/minus 25%;
- conviction off;
- cap removed;
- demo rows excluded;
- donor identity case-folded;
- donor leave-one-out for up to 10 deterministic donors.

When the evaluator lane is available, the Python package also computes
pairwise2 mechanism sensitivity, donor-splitting simulations for up to five
largest donor/need positions with split factors such as 5 and 25, and
concentration diagnostics. Explicit social-group concentration rows are labeled
diagnostic-only; they do not establish identity, collusion, or causal impact.

Retro scenarios include deterministic ballot leave-one-out and inclusion/
exclusion diagnostics for cohort and budget rules.

## Counterfactual mechanisms

Where the inputs permit, funding snapshots include fixed-input counterfactuals
for:

- uniform allocation;
- direct donations only;
- standard LR quadratic funding;
- legacy Springforth pairwise;
- magnitude-aware `pairwise2` through the evaluator lane;
- CO-QF only when explicit frozen social groups exist.

CO-QF is unavailable rather than fabricated when legitimate groups are absent.
Actors absent from explicit groups are singletons only when the input package
declares that policy.

Counterfactuals answer only: “what would these mechanisms have done on this
same frozen input?” They do not measure welfare, impact, or causation.

## Endpoints

Funding rounds:

- `GET /rounds/:id/allocation`
- `GET /rounds/:id/allocation/inputs.json`
- `GET /rounds/:id/allocation/outputs.json`
- `GET /rounds/:id/allocation/sensitivity.json`
- `GET /rounds/:id/allocation/counterfactuals.json`
- `GET /rounds/:id/allocation/verify`

Retro rounds expose the same shape under `/retro/:id/allocation...`.

`GET .../allocation` returns live preview status while a round is open or
legacy-unfrozen. Once frozen it returns status plus links to the artifact
endpoints. Artifact endpoints return 404 for legacy rounds with no snapshot;
they do not reconstruct a false historical freeze.

## Verification semantics

`GET .../allocation/verify` checks:

1. canonical input/params/output/sensitivity/counterfactual hashes match the
   stored package;
2. simple funding or retro output recomputes exactly in TypeScript;
3. pinned trust edges match the referenced trust epoch package;
4. the ledger contains `round.allocated` or `retro.tallied` naming the same
   snapshot id and input/output hashes;
5. for retro rounds, every accepted ballot belongs to the exported cohort.

The endpoint is a live verification surface. Independent review should use the
ops export plus `scripts/verify-export.mjs`; `--verify-live` also queries these
endpoints, while evaluator-backed numerical records are recomputed through the
Python evaluator CLI rather than a second JavaScript implementation.

## Evaluator availability posture

Heavy scientific work is explicit, never silently approximated:

- `EVALUATOR_URL` + `EVALUATOR_TOKEN` configured: the Worker calls the FastAPI evaluator service with bearer authentication;
- `EVALUATOR_URL` alone: local development only, and the service itself still fails closed unless it explicitly sets `EVALUATOR_ALLOW_INSECURE=1`; production must not expose an unauthenticated evaluator service;
- no service: advanced sections are marked unavailable in the snapshot;
- offline review/batch: the same package runs through
  `scripts/evaluator-cli.mjs` / `.venv/bin/springforth-eval`.

A missing evaluator does not turn pairwise2 or CO-QF into a hidden TypeScript
reimplementation. It produces an explicit capability gap and provenance metadata.

## Manual recompute recipe

For a frozen round:

```bash
curl -s "$BASE/rounds/$ROUND/allocation/inputs.json" > inputs.json
curl -s "$BASE/rounds/$ROUND/allocation/outputs.json" > outputs.json
curl -s "$BASE/rounds/$ROUND/allocation/verify"
```

For evaluator-backed counterfactuals, extract the mechanism payload documented
in the input package and run:

```bash
cd evaluator
.venv/bin/springforth-eval counterfactuals payload.json
```

The expected comparison rule is exact discrete structure plus numeric tolerance
for iterative numerical results; exact byte equality is required for the simple
canonical output packages produced by the TypeScript mechanisms.
