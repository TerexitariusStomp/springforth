# Delivery Ops — the MKT-03 megaplan

Shipped answers to the six findings in the external MKT-03 Springforth
review (Nov 2026). Every finding maps to a concrete mechanism; every
mechanism is ledger-attributed and export-visible.

| Finding (MKT-03) | Shipped answer | Where |
|---|---|---|
| Pledges bind at quorum → nothing can fund the boat needed to *reach* quorum | **Mobilization advance** — sponsor-funded, need-earmarked money usable pre-quorum, with a distinct state machine (offered→held→disbursed→spent\|returned) | `Advance` entity, `POST /possibilities/:id/advance`, `POST /advances/:id/state` |
| Nobody owns post-quorum readiness; dropouts/resource loss have no workflow | **Disruptions + readiness recheck** — dropout / resource-lost / reschedule / rescope / cancel events; every write re-checks quorum arithmetic; loss flips `readinessLostAt`, recovery restores it | `Disruption` entity, `POST …/disrupt`, `…/leave`, `…/recheck`, sweep recheck |
| No replace/reschedule/reduce-scope/cancel path; contribution disposition undefined | **Rescope + pledge disposition** — declarer/council revises targets post-quorum; sponsors then direct each bound pledge: hold / release-on-delivery / refund | `POST /possibilities/:id/rescope`, `POST /pledges/:id/disposition`, `Pledge.disposition` |
| "1 completed" can't be distinguished from a seeded demo | **`demo` flag** on possibility/participation/plannode/pledge/donation/advance; `demo-` id/actor prefix auto-marks (`isDemo()`); `countsForQuorum()` excludes withdrawn+demo rows from all quorum math; headline `/metrics` + landing counts exclude demo and report the tally (`demoCards`, `delivery.demoExcluded`); exports mark demo rows, never drop them; demo cards never fire subscriber notifications | `demo` fields, `isDemo()`, metrics `delivery.demoExcluded` |
| No early warning before the organizer's fallback deadline | **Fallback deadline + at-risk signal** — `fallbackDeadline` on the card; sweep fires `possibility.at-risk` once when quorum is unmet past the fallback date (or within 72h of `deadline` when unset) | `Possibility.fallbackDeadline`, `shortfallRisk()`, sweep notify |
| No delivery funnel: declarations/quorum/delivered/verified conflated; no retention/on-time/rescue metrics | **Delivery block in `/metrics`** — declared→quorum→delivered→verified funnel, on-time rate, disrupted/rescued share, repeat-organizer and sponsor retention | `delivery` payload in `loadMetrics` |

## Semantics

- **Declared** — card exists (non-demo). **Quorum** — thresholds met.
  **Delivered** — completion report filed. **Verified** — delivered card
  carrying ≥1 non-demo oracle check or an attestation.
- **Rescued** — a card that recorded a disruption and still reached
  quorum, completed, or delivered afterwards.
- **On-time** — report filed at or before `deadline` (cards without a
  deadline are excluded from the rate, not counted as late).
- An advance is *not* a pledge: it is not quorum-conditional, it is
  earmarked to a named prerequisite, and `spent` requires evidence text.
  Who holds the money (`holder`) is a free string — supplier, delivery
  org, or community contact — recorded, never custodied.
- `cancelled` is terminal and composts like `expired` (ecocycle), but is
  a distinct status — an organizer's decision, not demurrage.
- Withdrawn participants (`Participation.withdrewAt`) no longer count
  toward quorum anywhere — including post-quorum rechecks.
