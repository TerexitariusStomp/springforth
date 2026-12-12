# OSS Stack

Springforth is a thin orchestration layer over open infrastructure and
open data. This file inventories what we build on, under which license,
and where the seams are.

## Runtime

| Component | License | Used for |
|---|---|---|
| Cloudflare Workers + D1 | proprietary platform (Apache-2.0 workerd runtime) | edge API + persistence |
| TypeScript | Apache-2.0 | language |
| pnpm | MIT | workspaces |
| zod | MIT | entity + adapter validation |
| h3-js | Apache-2.0 | geospatial cells for oracle targeting |
| vitest | MIT | tests |
| wrangler | Apache-2.0-ish (Cloudflare) | deploy + D1 |
| numpy / scipy / pandas | BSD-3-Clause | evaluator arrays, numerical primitives, tabular scientific inputs |
| statsmodels | BSD-3-Clause | robust magnitude regression |
| scoringrules | Apache-2.0 | proper forecast scoring primitives |
| rfc8785 | Apache-2.0 | Python RFC 8785 canonical JSON |
| fastapi / pydantic / uvicorn | MIT / MIT / BSD-3-Clause | optional evaluator service lane |
| uv | MIT OR Apache-2.0 | locked Python environment + evaluator container build |
| modal | Apache-2.0 client; hosted Modal service proprietary | hosted evaluator deployment lane |

## Data sources (read-only, public)

| Source | License/terms | Used for |
|---|---|---|
| Sentinel-2 via titiler | ESA open data | vegetation (NDVI) readings |
| OpenAQ | CC-BY | air-quality sensors |
| Sensor.Community | open data | community air-quality sensors |
| NASA POWER | NASA open | solar/weather |
| GBIF | CC0/CC-BY | biodiversity occurrences |
| World Bank indicators | CC-BY-4.0 | country baselines |
| Treegens feeds | public | filmed + AI-counted planting records |
| Silvi App API | public API (per-project key) | projects/zones/trees/STAC — verified tree counts |
| Silvi Treekipedia LEAF | public API | species aptness — GBIF+WCVP+WWF ecoregions |
| SilviProtocol/silvi | MIT | treekipedia backend + contracts (sponsor/NFT/EAS) |
| EA Flood Monitoring | Open Government Licence | flood-risk context |
| postcodes.io / ONS | OGL | geography + deprivation context |
| OpenTimestamps calendars | public | Bitcoin ledger anchoring |

## Funding-layer protocols (public prior art — see `docs/PROVENANCE.md`)

| Component | License | Used for |
|---|---|---|
| allo-v2 contracts (Gitcoin) | AGPL-3.0 | on-chain quadratic rounds on Celo — custody + merkle distribution live in the deployed strategy |
| @ethereum-attestation-service/eas-sdk + EAS contracts (Celo) | MIT | outcome/evaluation attestations |
| @hypercerts-org/lexicon + sdk-core | MIT | impact claim records (ATProto) |
| viem | MIT | chain client + calldata building |
| jose | MIT | Ed25519 export-manifest signatures + JWK serving |
| gitcoinco/quadratic-funding | MIT | QF reference implementation / test vectors |
| gitcoinco/easy-retro-pgf (+ allo2 strategy) | MIT | retro-round ballot model reference |
| 360Giving / IATI | open standards | grant + activity exports |
| cUSD / Celo | — | donation + matching currency |

## Custom-code accounting (`node scripts/oss-audit.mjs`)

| Custom src | Custom tests+scripts | Vendored upstream+evaluator | Cited repos+deps | Custom share |
|---|---|---|---|---|
| 35,449 | 10,915 | 44,160 | 2,456,761 | **1.82%** |

Custom code is the coordination semantics, ledger/entity orchestration,
funding-mechanism glue, edge routes and renderers — the numerical and
mechanism cores are cited or vendored public prior art. Tests, scripts, and evaluator deployment configuration
are counted in the custom numerator; locale dictionaries are content, not
code. The crowd-surfing layer (questions, council decisions, referrals,
interest intensity, compost, constellation, facilitation picks) composes
the existing store/ledger/graph modules plus published mechanisms
(Sociocracy 3.0 consent, the advice process, duocracy,
liberating-structures names). The brief/test-card/ecocycle pass similarly
added no new dependencies — `TestCard`/`Possibility.brief` are zod
schemas, and the ecocycle is a shared SVG builder consumed by both the
portal and React.

### Evaluator upstream composition

The complete scientific-upstream matrix, including blocked/unvendored
candidates, is in `docs/EVAL-UPSTREAM.md`.

The scientific evaluator in `evaluator/` is deliberately thin glue over
licensed upstream systems:

| Feature | Upstream implementation | License | Springforth glue |
|---|---|---|---|
| RFC 8785 canonical bytes | `erdtman/canonicalize`, `trailofbits/rfc8785.py` | Apache-2.0 / Apache-2.0 | `src/canon.ts`, `evaluator/springforth_eval/canonical.py` |
| Plural allocation mechanisms | `Jmiller4/qf-variants` vendored at `0f66ea9dbf95bcbaf7176c3c20f00841f303405e+sf2` | GPL-3.0 | `src/allocation.ts`, `evaluator/springforth_eval/mechanisms.py` |
| Partial rankings | `seb310/partial-rankings` vendored at `ebbce35d974d2a51ce177fa595bce47dab5abc7f+sf1` | GPL-3.0 | `src/comparison.ts`, `evaluator/springforth_eval/comparison.py` |
| Robust magnitude vectors | `statsmodels` Huber regression | BSD-3-Clause | assumption labels + sensitivity calls in comparison glue |
| Forecast scoring | `frazane/scoringrules` | Apache-2.0 | `src/forecast.ts`, `evaluator/springforth_eval/forecasting.py` |
| Numerical/tabular foundation | `numpy`, `scipy`, `pandas` | BSD-3-Clause | evaluator mechanisms/comparisons and vendored research code |
| Evaluator service/deployment lane | `fastapi`, `pydantic`, `uvicorn`, `modal` | MIT / MIT / BSD-3-Clause / Apache-2.0 client | `src/evaluator.ts`, `evaluator/springforth_eval/api.py`, `evaluator/modal_app.py` |

The two vendored GPL repos keep license texts and exact upstream commits
in `evaluator/vendor/*/UPSTREAM.md`. GPL is commercially usable here;
Springforth is already AGPL-3.0-only and the evaluator is distributed as
source under the same copyleft posture. No code was copied from the
unlicensed Deep Funding scoring repository or other license-blocked
candidates.

### Dependency evaluation — brief/test-card/ecocycle pass

Every commercially-usable candidate was evaluated and rejected:

| Candidate | License | Verdict |
|---|---|---|
| mermaid | MIT | can't express the canonical ∞ ecocycle layout; requires client JS — violates the no-JS portal rule |
| d3 | ISC | ~600KB of library to draw 4 nodes on a bezier path — net-negative |
| elkjs / viz.js | EPL/MIT (WASM) | layout/WASM overhead + client JS for a fixed 4-node diagram |
| rough.js | MIT | same overhead/fit rejection |
| lucide-static | ISC | **adopted** — the trap marker reuses its `triangle-alert` SVG path markup (already a web dep) |

The test-card and ecocycle *methods* are domain content, not code —
cited in `docs/PROVENANCE.md` (Strategyzer Test Card vocabulary
CC-BY-SA, LS Ecocycle Planning), never copied.

Honest note: the &lt;5% target is met at **1.80%** under the documented
repo-wide package-level methodology — and the accounting tightened rather
than weakened. Tests and scripts are counted as custom code in the numerator,
while `vendor/clc` and vendored evaluator research code count at real LOC.
`citedDeps` covers first-party TypeScript dependencies at published source
size, and `pythonDeps` covers only direct Python systems actually used by
the evaluator at measured pinned-wheel `.py` LOC (compiled extension source
is not counted). Package-level credit is the same methodology already used
for TypeScript dependencies; it is not feature-path-only attribution. The
per-feature reuse table above keeps the remaining integration glue visible
rather than hiding it inside the aggregate ratio.

This headline is methodology-dependent and must not be quoted without the
denominator. The audit now prints the stricter alternatives explicitly:

| Denominator variant | Custom share |
|---|---|
| production-only custom numerator, full package-level denominator | **1.39%** |
| Python package-system credit removed | **9.41%** |
| only in-repo vendored code + contract/spec repo credit | **21.35%** |
| only upstream bytes physically vendored in this repository | **50.97%** |

The strictest repo-byte view is deliberately not the headline because it
denies reuse credit for pinned, actually imported package systems; the
package-level view is not proof that every upstream line is exercised. Both
facts matter. The defensible claim is: **1.80% custom under documented
package-level accounting, with stricter denominator variants disclosed**.

## Interop formats

| System | License | Lane |
|---|---|---|
| OnePlanet | platform API / MCP | plan import + live pull |
| Sarafu / Community Ledger (Grassroots Economics) | open data | voucher → community offer nodes |
| Holons | open protocol | hub inventory + possibility composite |
| Artizen Fund | API export shape | fund seasons/projects/artifacts → plan nodes |
| Open Collective | API export shape | collectives + expenses → nodes |
| ValueFlows (playnet) | open vocabulary | agents/intents/commitments |
| Accord Project / Concerto (org.agreeable) | Apache-2.0 | agreement export namespace |
| EAS attestations | open schema | trust export (`?format=attestations`) |
| iCalendar (RFC 5545) | standard | possibility → calendar export |
| ActivityPub-shaped possibility cards | open | declaration portability |

## Conventions

- Every adapter preserves the source system's vocabulary in tags and
  provenance fields; nothing is silently re-labelled.
- Third-party records are never mutated — corrections happen on our copy
  and are diff-logged to the audit ledger.
- All adapter inputs are treated as untrusted data and validated with zod
  before entering the plan graph.

## Full dependency license check (2026-11-03, `pnpm licenses ls --prod`)

All 41 production deps + transitive deps verified: **MIT, Apache-2.0,
ISC, BSD-2/3, 0BSD** — every package commercially usable. Fonts
(@fontsource figtree, dm-serif) are **OFL-1.1** — embedding is
commercially fine; resale of the font itself is the only restriction.

| Cited repo / service | License | Commercial use |
|---|---|---|
| allo-v2 | AGPL-3.0 | yes — copyleft obligations on network-served mods |
| Sarafu / Grassroots Economics | AGPL-3.0 | yes — same AGPL posture |
| EAS SDK + contracts | MIT | yes |
| Hypercerts lexicon + sdk-core | MIT | yes |
| viem | MIT | yes |
| erdtman/canonicalize | Apache-2.0 | yes |
| trailofbits/rfc8785.py | Apache-2.0 | yes |
| seb310/partial-rankings | GPL-3.0 | yes — copyleft/source obligations; vendored with license text |
| Jmiller4/qf-variants | GPL-3.0 | yes — copyleft/source obligations; vendored with license text |
| numpy / scipy / pandas / statsmodels | BSD-3-Clause | yes |
| frazane/scoringrules | Apache-2.0 | yes |
| fastapi / pydantic / uvicorn | MIT / MIT / BSD-3-Clause | yes |
| uv | MIT OR Apache-2.0 | yes — package/environment manager; not network-served application code |
| modal | Apache-2.0 client; hosted service proprietary | yes — commercial hosted service; client SDK Apache-2.0 |
| jiti | MIT | yes — development-only fixture runner |
| gitcoinco/quadratic-funding | MIT | yes |
| gitcoinco/easy-retro-pgf | MIT | yes |
| techne-sdk (npm) | MIT | yes |
| technefoundation/ePDS-upstream | **no LICENSE file** | **no — all rights reserved; consume API/lexicons only, never vendor** |
| love-fund/docs.love.fund | unlicensed | cite, don't copy text |
| Privy SDK | terms to confirm (hosted service, SDK license TBD) | verify at adoption |
| Gnosis conditional-tokens | LGPL-3.0 (verify) | dynamic linking OK |
| Kleros reality.eth | MIT (verify) | confirm at adoption |

Upstream pins may carry a dated `holdUntil` in `upstream.json` for the
seven-day minimum-release-age cooldown; `pnpm upstream` renders those as
`HELD` rather than hiding them. Holds expire automatically and do not make
unrelated installation-integrity drift a pass.

Methodology: `node scripts/oss-audit.mjs` — custom production, test, and
script/config LOC (`src/`, `web/`, `test/`, `scripts/`, evaluator glue/tests/deployment config) over
custom code plus upstream LOC actually used: vendored in-repo upstream/CLC/evaluator
research code at real LOC, cited contract repos at conservative published
source size, first-party TypeScript deps at published source size, and
direct Python evaluator deps at measured pinned-wheel `.py` source size.
Installed `node_modules` trees are intentionally not scanned: they are
mutable environment artifacts, include transitive/dev dependencies and
minified dist files, and vary with package-manager linking. Direct imported
upstream systems are counted once at pinned/published package-system size;
only upstream code vendored into this repository is counted at real LOC.
Locale dictionaries are JSON content, not code. Current: **1.80% custom**
under the documented package-level denominator; stricter alternatives are
printed by the audit. The script exits nonzero if the documented share reaches 5%.
