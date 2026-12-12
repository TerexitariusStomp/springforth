# Evaluator upstreams, licenses, and reuse boundary

This file is the scientific-upstream matrix for the evaluator and allocation/
comparison/forecast work. `docs/OSS-STACK.md` remains the repo-wide stack and
audit-methodology document.

## License posture

Springforth is AGPL-3.0-only. The evaluator package is AGPL-3.0-only and
vendors GPL-3.0 upstream implementations where required. Commercial use is
permitted under AGPL/GPL/MIT/BSD/Apache/ISC terms when the relevant copyleft
and source-availability obligations are honored. No code is copied from
unlicensed repositories.

## Runtime and vendored upstreams

| Need | Upstream | License | Status/use |
|---|---|---|---|
| TypeScript RFC 8785 canonical JSON | `erdtman/canonicalize` | Apache-2.0 | pinned npm dependency |
| Python RFC 8785 canonical JSON | `trailofbits/rfc8785.py` | Apache-2.0 | pinned evaluator dependency |
| Partial rankings | `seb310/partial-rankings` | GPL-3.0 | vendored at pinned commit `ebbce35d974d2a51ce177fa595bce47dab5abc7f` + Springforth deterministic serial patch `sf1` |
| Plural QF variants | `Jmiller4/qf-variants` | GPL-3.0 | vendored at pinned commit `0f66ea9dbf95bcbaf7176c3c20f00841f303405e` + Springforth packaging/CO-QF/pandas patch `sf2` |
| Arrays/linalg/optimization | NumPy / SciPy / pandas | BSD-3-Clause | pinned evaluator dependencies |
| Robust regression | statsmodels | BSD-3-Clause | magnitude-conditioned secondary vector |
| Proper scoring rules | `frazane/scoringrules` | Apache-2.0 | Brier/log-score reference implementation |
| HTTP service/schema | FastAPI / Pydantic / Uvicorn | MIT / MIT / BSD-3-Clause | thin optional service lane |

Exact versions are pinned in `evaluator/pyproject.toml`, `upstream.json`, and
the evaluator response `dependencies` object.

## Vendored patch boundary

The vendored upstream copies are not broad rewrites:

- `vendor/partial_rankings`: deterministic serial/reproducibility patches,
  including avoiding Ray in the serial lane and deterministic ordering where
  set iteration could affect output accumulation or merge choice.
- `vendor/qf_variants`: runtime/packaging compatibility plus the clearly marked
  CO-QF Algorithm 2 implementation. The CO-QF patch exists because no exact
  generic upstream implementation was found; it is intended to be upstreamable.

Each vendored directory carries `UPSTREAM.md`/license metadata. Patch intent is
reproducibility and packaging, not secretly changing the published algorithms.

## Reference-only or conditional upstreams

| Repository/package | License | Use boundary |
|---|---|---|
| `HKU-Complex-Networks-Lab/PANINIpy` | MIT | optional cross-check only; hard Ray dependency and packaging issues prevent primary use |
| `Jmiller4/COQF` | MIT | fixture/reference inspection only; event-specific tooling, not generic Algorithm 2 |
| `gitcoinco/quadratic-funding` | MIT | historical reference/test-vector lineage, not production runtime |
| `dustalov/evalica` | Apache-2.0 | optional offline cross-check only; not a required runtime dependency |
| `nci/scores` | Apache-2.0 | conditional forecast diagnostics only if xarray complexity is justified |
| `cloudflare/workers-py`/`pywrangler` | MIT | deployment tooling spike only; production lane is not promised before benchmarks |

## Explicitly blocked/unvendored

No code is copied from these repositories because license evidence was absent
or unclear:

- `deepfunding/scoring`
- `Jmiller4/plural-qf`
- `gitcoinco/qf-calculator`
- `zaneh12/Kairosis`
- `gitcoinco/pluralistic.js` (package says ISC but no root LICENSE was found)

Ideas and published algorithms may be discussed or independently implemented
with citation; copyrighted code/text may not be copied.


## Python dependency license inventory

Runtime closure inspected from the pinned `uv.lock` environment on 2026-12-11.
Direct and transitive packages are commercially usable permissive licenses:
MIT, BSD-2/3-Clause, Apache-2.0, PSF-2.0, Zlib, CC0-1.0, or Apache/BSD dual
licensing. The SciPy wheel is BSD-licensed and documents bundled OpenBLAS/
LAPACK BSD-family components plus libquadmath under LGPL-2.1-or-later; copyleft
is acceptable under the project posture and wheel notices must be preserved.
Development-only pytest/ruff are MIT; development-only httpx2/httpcore2 are
BSD-3-Clause with truststore MIT. They are test-client tools and are not required
in the production runtime lane.

The exact runtime closure is reproducible with `cd evaluator && uv tree --locked --no-dev`;
the package metadata inventory is reproducible inside the pinned venv with
`importlib.metadata`. No restrictive or unlicensed runtime Python dependency
was found.

## Custom-code audit

`node scripts/oss-audit.mjs` counts custom evaluator Python, TypeScript
integration, tests, and scripts in the numerator. It counts only upstream
systems actually used in the denominator. Installed dependency trees are not
scanned as environment artifacts; direct pinned Python packages are counted
at measured package-system source size, while vendored research code is
counted at real in-repo LOC. It also emits a per-feature reuse
table so integration glue remains visible.

The current audit result is documented in `docs/OSS-STACK.md`. The audit must
stay below the approved 5% repo-wide custom-code ceiling without vendoring
irrelevant code merely to dilute the ratio.

## Lanes

The same evaluator package is shared by:

1. optional production FastAPI sidecar (`EVALUATOR_URL` + bearer `EVALUATOR_TOKEN`);
2. offline/batch CLI (`.venv/bin/springforth-eval`);
3. export verification (`scripts/evaluator-cli.mjs`).

If the service lane is absent, advanced results are explicitly unavailable.
The TypeScript Worker does not silently substitute an ad-hoc approximation.

## Offline evaluator proof

`pnpm verify:v18-fixture` is the no-network conformance lane. It constructs a
signed v1.8 ops export fixture, recomputes forecast scores, partial-ranking
comparison diagnostics, and vector scores with this pinned Python evaluator,
and then invokes `scripts/verify-export.mjs` with local ledger/JWKS files. The
fixture intentionally includes exported-but-ineligible predictor/juror rows so
the verifier proves frozen allowlist exclusion instead of merely checking that
numeric JSON parses. Artifacts are written under `out/v18-export-fixture/`.
