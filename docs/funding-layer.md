# Funding layer — mechanism spec

Springforth's funding layer answers one question: *once coordination has
surfaced real unmet needs, how does money find them?* Every mechanism is
published public prior art (see `docs/PROVENANCE.md`). The platform
**never custodies funds** — donations and pledges are ledger records of
intent; settlement rides public rails.

## The three mechanisms

### 1. Quadratic funding rounds (Liberal Radicalism)

A `FundingRound` has a sponsor matching fund and a set of eligible
financial need nodes (surfaced by the coordination layer — this is the
point: allocation happens on *verified demand*, not applications).

- Donors record `Donation`s against eligible needs during the round.
- Match per need = `(Σ√cᵢ)²` weight, scaled to the fund
  (`funding/qf.ts`). Breadth of support outweighs size of gift —
  ten donors of $10 beat one donor of $100.
- On close, the allocation is published: `/rounds/:id` preview,
  `/rounds/:id/export/360giving` (grants JSON), `/rounds/:id/export/iati`
  (activity XML).
- On-chain (phase 3): the round maps to an Allo pool
  (`chain-celo/allo.ts`); donations settle via the deployed
  DonationVotingMerkleDistribution strategy — custody lives in the
  audited public contract, not here.

### 2. Dominant-assurance pledges (Tabarrok 1998)

A `Pledge` commits funds against a possibility card — it **binds only at
quorum**.

- `pending → bound`: card reaches quorum (the same `quorumMet` that
  governs participation).
- `pending → refunded`: card expires — the pledge never moved; the
  pledger earns `AssuranceCredit` (willingness counted, money untouched).
- `bound → released`: card completes — funds can now move on whatever
  rail the pledger chooses.

Joining is dominant: you lose nothing by pledging on a card that never
activates. That is the whole mechanism — no escrow needed.

### 3. Retroactive allocation (RetroPGF)

A `RetroRound` distributes a sponsor fund across **attested impact
claims** — work already done and evidenced.

- The reviewer cohort is *derived*, not appointed: `badgeholders()`
  selects top-N actors by EigenTrust standing on the appreciation graph
  — the community's own recognition record decides who reviews.
- Ballots are quadratic: each badgeholder allocates points across
  claims; tally aggregates `Σ√points` per claim (`funding/retro.ts`).

## Claims & attestations

An `ImpactClaim` (hypercerts ATProto lexicon shape) records work done:
scope, timeframe, contributors, cited oracle checks + appreciations.
Attestations evaluate claims — EAS schema payloads
(`attest`, `chain-celo/eas.ts`). A claim is a *record*, evaluated by
humans — never a priced or fractional instrument.

## What this layer deliberately is not

- No capital pools, no reserves, no yield engines.
- No gated releases — attestation follows the work, not a schedule.
- No ownership splits or secondary markets.
- Oracle trajectory lines remain least-squares display math. Forecast calibration
  is separate occurrence-scoring infrastructure (`docs/FORECAST-CALIBRATION.md`),
  never an allocation weight.


## Canonical allocation snapshots and scientific comparators

Round close and retro tally now freeze canonical recompute packages rather
than leaving only a mutable live preview. The exact donation/ballot/trust/
parameter inputs, outputs, sensitivity diagnostics, and mechanism
counterfactuals are hash-bound and ledger-accepted atomically. See
`docs/ALLOCATION-SNAPSHOTS.md` for the full protocol.

Mechanism vocabulary:

- `lr` — classic quadratic weight `(Σ√cᵢ)²` with the documented cap and
  evidence/conviction modifiers;
- `pairwise` / `legacy-pairwise` — Springforth's original heuristic, retained
  for historical comparison but not represented as the literature's exact
  magnitude-bounded pairwise subsidy rule;
- `pairwise2` — evaluator-backed magnitude-aware pairwise coordination using
  the pinned GPL `qf-variants` implementation, with trust-discount inputs where
  present;
- `coqf` — evaluator-backed CO-QF Algorithm 2 comparator, available only with
  explicit frozen social groups; groups are never fabricated.

Counterfactuals compare mechanisms on the same frozen input. They do not rank
mechanisms by welfare or impact. Comparative evidence against partial rankings
belongs to `docs/COMPARATIVE-EVALUATION.md`; occurrence forecasting belongs to
`docs/FORECAST-CALIBRATION.md`.

Sensitivity output is deterministic fragility diagnostics — parameter changes,
cap removal, demo exclusion, donor identity normalization, donor/ballot
leave-one-out, donor-splitting and concentration where the evaluator lane is
available. These are not confidence intervals or proof of collusion.

## Routes

| Route | Role |
|---|---|
| `GET/POST /rounds` | list / open a round (admin) |
| `GET /rounds/:id` | detail + live allocation preview (HTML/JSON) |
| `POST /rounds/:id/donate` | record a donation |
| `POST /rounds/:id/close` | allocate + close (admin) |
| `GET /rounds/:id/export/{360giving,iati}` | public-spec exports |
| `GET /rounds/:id/allocation*` | canonical input/output/sensitivity/counterfactual artifacts + verify |
| `GET /retro/:id/allocation*` | canonical retro tally artifacts + verify |
| `GET/POST /claims` | build claim from completed card / list |
| `POST /claims/:id/attest` | attester evaluation |
| `GET/POST /retro`, `POST /retro/:id/vote|tally` | retro rounds |
| `POST /possibilities/:id/pledge` | assurance pledge on a card |
| `GET /pledges` | pledge ledger view |
| `GET /possibilities/:id/report` | composed field report |
