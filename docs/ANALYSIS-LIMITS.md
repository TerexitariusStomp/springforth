# Analysis limits — what the pilot data can and cannot support

The epistemic boundary of the evidence layer, stated as rules for
anyone writing a readout or quoting `/metrics`.

## Small-n causal limits

Modern staggered-rollout estimators (Callaway–Sant'Anna 2021,
Sun–Abraham 2021, de Chaisemartin–d'Haultfœuille 2020) fix the
two-way-fixed-effects bias under staggered treatment timing — but
power analyses (Scannell, 2024) show even the most efficient
variants need **>250 units** for reasonable power at realistic
effect sizes, and at low power significant estimates are often
wrong-signed or massively exaggerated.

**Rule: `cohort`/`arm` data supports descriptive and feasibility
reporting only.** It records the contrast structure — so a later
adequately-powered analysis doesn't reconstruct it — but a pilot
of ~10–50 participants must not report arm-difference effect sizes
as causal estimates. Bayesian small-sample DiD (arXiv:2505.18391,
2025) with shrinkage priors is the method to reach for when the
data is that thin; flag estimates as model-dependent if used.

## Attestation is not outcome truth

`attestation_edge` records that ≥N participants claimed an outcome.
`outcome_report` records a self-report. Neither is ground truth:
fulfillment validity stays a separate layer (see VERIFICATION.md —
three validity model). A `viableRateSurveyed` computed from
surveys is a *reported* viable rate; name it that way.

## Self-reported lanes are labeled, not blended

`ops-report`, `coordination_effort`, `baseline_report`, and
`outcome_report` records are `selfReported: true` permanently. They
sit beside platform-observed records, never inside their
denominators. `exposure` is the only platform-observed behavioral
record — and it is self-*attributed* (`?actor=` is a claim), labeled
`attribution: 'self-asserted'`.

## Suppression is the floor, not a failure

Group cuts below n=5 render `{suppressed:true}` by disclosure-
control rule (k-anonymity, NIST SP 800-188). Quoting a suppressed
cell reconstructed from totals is a privacy breach of the
disclosure rule — not clever analysis.

## Evidence resets

Changing the mechanism mid-pilot (new arm, new facilitation mode,
new instrument) resets the evidence clock for what it changes.
Data does not carry forward to an adjacent hypothesis — file the
change as an `amendment` so the reset is visible, then measure the
new configuration on its own record.

## What the export *can* honestly claim

- Record integrity: the file is self-consistent and the ledger
  prefix replays (recompute + `/ledger/verify`).
- Provenance: who attested/filed, pseudonymized but stable.
- Existence: OTS anchors bound the cut to a timestamp.
- Feasibility: the funnel, response rates, coverage, churn,
  exclusions — the CONSORT-pilot reportable set.

It cannot claim: platform-caused outcomes, offline coordination
completeness, attestation truth, or portability to other cohorts.

## Allocation, comparison, and forecast evaluation limits

These boundaries apply to the v1.8 scientific-evaluation artifacts.

### Counterfactual allocation is not welfare measurement

`uniform`, direct, LR, legacy pairwise, `pairwise2`, and CO-QF counterfactuals
re-run mechanisms on the same frozen input. They answer mechanism sensitivity
questions only. They do not measure donor welfare, recipient impact, counterfactual
world outcomes, or which mechanism is normatively best.

### Partial rankings are bounded by evidence coverage

A partial-BT tier result is statistically honest about sparse/noisy comparisons,
but it cannot create missing evidence. Zero-degree subjects, disconnected
components, low-degree subjects, conflicts, and magnitude outliers limit what
can be concluded. Tied tiers mean insufficient evidence for separation; they do
not mean the subjects are truly equal.

Per-juror residuals are diagnostics only. They are not reliability scores and
must not be used as juror exclusion or downweighting weights.

### Vector scores measure fidelity, not impact

A vector score says how well an allocation vector agrees with frozen comparative
judgments under documented tie/unknown handling. It does not establish welfare,
impact, causal effectiveness, or legitimacy. Automatic baselines are included
only when subjects map exactly to frozen allocation identifiers; absence of a
baseline is evidence of missing linkage, not failure of a mechanism.

### Forecast resolution is occurrence verification, not causal attribution

A yes/no resolution under `springforth.attested-completion/v1` means the
attestation policy supported or did not support completion by cutoff. It does
not prove a donation, mechanism, market, or platform caused completion.
Causal claims require a separate design with adequate identification and power.

### Forecast scores are small-n fragile

Brier/log scores are proper scoring rules for binary occurrence forecasts, but
pilot-scale samples are small and repeated questions are correlated. Standard
errors are independence-caveated approximations. Below the documented minimum
sample size, calibration-bin or reliability-curve claims are suppressed. Thin
market-like rows remain thin even if numerically accurate.

### Sensitivity diagnostics are not accusations

Donor-splitting, concentration, leave-one-out, cap-removal, and identity-
normalization scenarios measure fragility. They do not prove collusion,
sybil behavior, or intent. A large delta is a reason to investigate mechanism
robustness and identity assumptions, not a verdict about an actor.

### Public juror/predictor identifiers are not proof of personhood

Comparative judgments and forecast rows are ledger-attributed to stable actor
identifiers, but neither open submission nor the optional eligibility policy
proves one-person-one-identifier. `allowlist` and `trust-epoch` policies make
the admission boundary explicit, frozen, and replayable; they do not establish
that admitted identifiers are unique humans. Treat counts of jurors/predictors
as counts of eligible ledger identities, not verified unique people, unless a
separate personhood/identity system is explicitly part of the policy.
