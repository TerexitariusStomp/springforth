# Forecast calibration — attested completion, not impact attribution

Springforth measures whether forecast surfaces predicted **attested completion
by a cutoff**. This is deliberately narrower than impact: resolving a forecast
does not prove funding caused the outcome, and it does not price or allocate
capital by market confidence.

## Questions

`ForecastQuestion` contains:

- possibility id;
- resolution statement;
- policy id `springforth.attested-completion/v1`;
- cutoff;
- minimum distinct positive attesters (default 3);
- dispute grace hours (default 72);
- state `open`, `resolved`, or `invalid`;
- optional frozen `predictorPolicy`;
- deterministic resolution object once resolved.

Questions concern occurrence under the attestation policy, not welfare or
causal attribution.

## Optional frozen predictor eligibility

A question may pin who may file forecasts:

- omitted or `{mode:"open"}` — any public predictor identifier;
- `{mode:"allowlist",members:[...]}` — exact frozen actor ids only;
- `{mode:"trust-epoch",trustEpoch:N,minValue:M}` — actors in a committed
  trust-epoch score package at or above the integer threshold.

The policy is created with the question and included in scoring inputs. New
forecast writes are rejected outside the rule; quorum freezes skip ineligible
rows; scoring inputs include only eligible rows and commit an
`excludedForecasts` list for any ledger rows outside the rule. This is an
eligibility boundary, not personhood proof.

## Forecasts

`Forecast` rows are venue-neutral and carry:

- surface: `market`, `sim`, `attestor`, `model`, or `manual`;
- source/venue/model metadata;
- predictor id;
- probability in `[0,1]`;
- ledger filing time (`filedAt`) — authoritative for scoring;
- optional externally claimed observation time (`externalAt`), explicitly
  labeled as an external claim;
- evidence reference and model version;
- optional liquidity, volume, unique traders, spread, and depth metadata.

The full time series is retained. Current scoring uses latest eligible rows;
future aggregation methods must not rewrite historical freeze rows.

## Quorum freezes

When a possibility first reaches quorum, the latest ledgered forecast per
`(surface, source, predictor)` at or before quorum is copied into immutable
`ForecastFreeze` rows and ledgered. Post-quorum backfills cannot rewrite the
freeze set. This gives a pre-outcome comparison point even though resolution
scoring is cutoff-based.

## Resolution policy v1

A question resolves only after cutoff plus dispute grace. The evidence
boundary is exactly `cutoff + disputeGraceHours`: resolution is a deterministic
function of ledgered claims, attestations, and open disputes at that boundary,
not of whenever a cron worker happens to run later. Rows first filed after the
boundary do not change v1 resolution; they belong to a separate dispute or
amendment process. Completion time is the report timestamp when present,
otherwise the sweep completion boundary for completed cards. Completion must be
at or before cutoff.

Resolution uses `springforth.evaluation.v1` attestations:

- only positive/negative verdicts count;
- when one attester files multiple evaluation rows, the latest row by ledgered
  attestation time/id is that attester's current verdict (a neutral correction
  supersedes earlier positive/negative rows);
- the resolution basis commits to the counted attestation ids as well as the
  distinct positive/negative attester sets;
- at least `minAttesters` distinct eligible positive attesters are required;
- declarer and committed participants are excluded under the self-attestation
  model;
- positive attestations must exceed negative attestations;
- a mapped dispute first filed at or before the evidence boundary makes the outcome `invalid` unless it was resolved/dismissed at or before that same boundary;
- otherwise the outcome is yes/no according to cutoff evidence.

Unresolved and invalid questions are visible but unscored.

Admin dispute resolution is available at `POST /admin/disputes/:id/resolve`
and is ledgered atomically. The authority to resolve disputes is currently an
admin-governance gap, not a claimed decentralized judiciary.

## Scoring

The evaluator computes `forecast-score/v1` over the latest ledgered forecast
per `(question, surface, source, predictor)` at or before cutoff:

- binary outcome yes=1/no=0; invalid/unresolved rows are excluded;
- Brier score using documented binary semantics;
- clamped log score with disclosed epsilon (`1e-6` by default);
- means by surface/source;
- Brier skill score against the resolved-question base-rate reference where
  defined;
- standard error labeled as an independence approximation;
- paired same-question differences between surfaces;
- liquidity/volume/trader-count stratification and thinness labels;
- missing depth metadata counts.

Lower Brier/log score is better. Scores measure occurrence forecasting only.

## Small-n rule

Pilot data is usually too thin for calibration-bin or reliability-curve claims.
Below the documented minimum sample size (default 20 scored rows for a surface)
the output says `suppressed-small-n`; interfaces should say insufficient
evidence for calibration claims rather than drawing authoritative curves.

Standard errors are diagnostic because repeated forecasts on the same questions
are not independent. Paired same-question comparisons are preferred when
comparing surfaces.

## API

- `GET /forecast/questions`
- `POST /forecast/questions`
- `GET /forecast/questions/:id`
- `POST /forecast/questions/:id/forecasts`
- `GET /forecast/scores`
- `POST /admin/forecast/resolve`
- `POST /admin/forecast/score`

## Export and verification

Ops export v1.8 includes forecast questions, forecasts, freezes, and evaluator
score projections. Predictors are pseudonymized, evidence references hashed,
and external timestamps labeled external claims. `scripts/verify-export.mjs`
checks structural joins, cutoff/resolution timing, scored-population rules,
and recomputes evaluator numerical projections through the Python evaluator
CLI.

## Reward caution

This pass is measurement-only. If future forecaster rewards are introduced,
winner-take-all or discontinuous payout designs can break proper-score
incentives; reward design must be analyzed separately before any payouts are
attached.
