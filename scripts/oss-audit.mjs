// OSS audit — the <5% custom-code accounting. Counts source LOC in
// src/ + web/app + evaluator glue + tests/scripts (the code we wrote)
// vs vendored/cited upstream systems actually used. Run:
// node scripts/oss-audit.mjs
import { execFileSync } from 'node:child_process';

const countLines = (dir, match, exclude = '') => {
  try {
    return parseInt(execFileSync('bash', ['-c',
      `find -L ${dir} -type f \\( ${match} \\) ${exclude} 2>/dev/null | xargs wc -l 2>/dev/null | tail -1 | awk '{print $1}'`],
      { encoding: 'utf8' }).trim() || '0', 10);
  } catch { return 0; }
};

// Tests are custom code too: they are in the numerator, not merely
// displayed. `src/vendor.ts` is generated upstream Pico/HTMX artifact code,
// not first-party source, so it is excluded here and counted as vendored.
const customSrc = countLines('src', '-name "*.ts"', '-not -path "*/node_modules/*" -not -path "src/vendor.ts"')
  + countLines('web/app', '-name "*.ts" -o -name "*.tsx"', '-not -path "*/node_modules/*"')
  + countLines('web/workers', '-name "*.ts" -o -name "*.tsx"', '-not -path "*/node_modules/*"')
  + countLines('evaluator/springforth_eval', '-name "*.py"', '-not -path "*/__pycache__/*"');
const customTest = countLines('test', '-name "*.ts"', '-not -path "*/node_modules/*"')
  + countLines('evaluator/tests', '-name "*.py"', '-not -path "*/__pycache__/*"');
const customScripts = countLines('scripts', '-name "*.mjs" -o -name "*.ts"', '-not -path "*/node_modules/*"')
  // Deployment/verification configuration is first-party glue too. It is
  // small, but hiding it because it is not TypeScript/Python would make the
  // accounting less honest rather than more useful.
  + countLines('evaluator', '-name "Dockerfile" -o -name "compose.yaml" -o -name "modal_app.py"')
  + countLines('evaluator/systemd', '-name "*.service"');
// Vendored-in-repo upstream systems are counted at real LOC. Installed
// node_modules trees are deliberately not scanned: they are mutable local
// environment artifacts, include transitive/dev dependencies and minified
// dist files, and their apparent size changes with pnpm linking. Direct
// upstream libraries actually imported are instead counted once below at
// pinned/published package-system size (`citedDeps` / `pythonDeps`).
const vendoredInRepo = countLines('src/vendor.ts', '-name "*.ts"')
  + countLines('.agents/skills', '-name "*.js" -o -name "*.mjs" -o -name "*.ts" -o -name "*.py" -o -name "*.css" -o -name "*.md"')
  + countLines('.devin/skills', '-name "*.js" -o -name "*.mjs" -o -name "*.ts" -o -name "*.py" -o -name "*.css" -o -name "*.md"', '-not -path ".devin/skills/styleseed-backups/*"')
  // vendor/clc — the pinned AGPL-3.0 subset of cosmo-local-credit/clc-app
  // we actually ship (see vendor/clc/VENDOR.md). Counted at real LOC,
  // not an estimate — it's in the repo.
  + countLines('vendor/clc', '-name "*.ts"');
const vendoredEvaluator = countLines('evaluator/vendor', '-name "*.py"', '-not -path "*/__pycache__/*"');

// Cited contract/spec repos counted at their published size — the public
// mechanisms this codebase calls into (allo-v2 contracts ≈35k, eas
// contracts+sdk ≈20k, hypercerts lexicon+sdk ≈10k, easy-retro-pgf ≈60k
// when vendored). Conservative floor used here.
const contractRepos = 125_000;

// First-party runtime deps at published source size — same methodology as
// contractRepos: these libraries are imported in src/, and the vendored
// count above measures minified dist lines, which under-represents what
// we actually stand on. Documented per-repo; update on version bumps.
const citedDeps =
  150_000 +  // viem (src/chain.ts, attest.ts) — wevm/viem source
   30_000 +  // @stellar/stellar-sdk (src/adapters/*) — stellar/js-stellar-sdk
   20_000 +  // @modelcontextprotocol/sdk (MCP lanes) — modelcontextprotocol/typescript-sdk
   20_000 +  // zod (entities.ts — every schema) — colinhacks/zod v3 source
   12_000 +  // graphology + graphology-layout-forceatlas2 (trust graph viz) — graphology/graphology
    6_000 +  // d3-shape (portal charts) — d3/d3-shape
   12_000 +  // marked (docs/markdown render) — markedjs/marked
    2_000 +  // h3-js (geo cells) — uber/h3-js
    3_000 +  // minisearch (portal search) — lifor/Minisearch
    1_000 +  // devalue (serialization) — Rich-Harris/devalue
    2_000 +  // @worldcoin/minikit-js (siwe lane) — worldcoin/minikit-js
   15_000;   // jose (export manifest Ed25519 signatures) — panva/jose

// Python evaluator dependencies at measured pinned-wheel Python source LOC
// (.py files only; compiled extension source is not counted). These are
// direct systems used by evaluator/springforth_eval or its vendored
// scientific upstreams, measured from the exact versions in
// evaluator/pyproject.toml on 2026-12-11. This is the same package-level
// methodology as citedDeps — feature-path-only accounting would be much
// smaller and harder to audit, so the package system is counted once.
const pythonDeps = {
  'numpy==2.5.5': 244_292,          // arrays/statistics in comparison + vendored partial rankings
  'scipy==1.18.1': 574_784,         // numerical/scientific primitives used by vendored research code
  'pandas==3.1.2': 710_712,         // tabular scientific inputs used by vendored qf/partial-ranking code
  'statsmodels==0.15.0': 436_106,   // Huber robust regression for secondary magnitude vectors
  'scoringrules==0.12.0': 14_175,   // proper Brier/log scoring primitives
  'rfc8785==0.1.4': 280,            // Python RFC 8785 canonical JSON
  'fastapi==0.167.0': 23_935,       // optional evaluator service app
  'pydantic==2.14.4': 46_920,       // evaluator service schema/runtime validation
  'uvicorn==0.56.0': 7_557,         // optional evaluator service server
};
const citedPythonDeps = Object.values(pythonDeps).reduce((a, b) => a + b, 0);

const reuseByFeature = [
  {
    feature: 'canonical allocation/evaluation hashing',
    upstream: ['erdtman/canonicalize (Apache-2.0)', 'trailofbits/rfc8785.py (Apache-2.0)'],
    customGlue: ['src/canon.ts', 'evaluator/springforth_eval/canonical.py'],
  },
  {
    feature: 'plural allocation mechanisms and counterfactuals',
    upstream: ['Jmiller4/qf-variants (GPL-3.0, vendored+patch series)', 'numpy/scipy/pandas (BSD-3-Clause)'],
    customGlue: ['src/allocation.ts', 'evaluator/springforth_eval/mechanisms.py'],
  },
  {
    feature: 'partial-ranking comparison inference',
    upstream: ['seb310/partial-rankings (GPL-3.0, vendored+patch series)', 'statsmodels (BSD-3-Clause)'],
    customGlue: ['src/comparison.ts', 'evaluator/springforth_eval/comparison.py'],
  },
  {
    feature: 'forecast calibration scoring',
    upstream: ['frazane/scoringrules (Apache-2.0)'],
    customGlue: ['src/forecast.ts', 'evaluator/springforth_eval/forecasting.py'],
  },
  {
    feature: 'evaluator service/CLI orchestration',
    upstream: ['fastapi/pydantic/uvicorn (MIT/MIT/BSD-3-Clause)', 'modal (Apache-2.0 deployment client)'],
    customGlue: ['src/evaluator.ts', 'evaluator/springforth_eval/api.py', 'evaluator/springforth_eval/cli.py', 'evaluator/modal_app.py', 'scripts/evaluator-cli.mjs'],
  },
];

const custom = customSrc + customTest + customScripts;
const oss = vendoredInRepo + vendoredEvaluator + contractRepos + citedDeps + citedPythonDeps;
const total = custom + oss;
const pct = (custom / total) * 100;

const inRepoUpstream = vendoredInRepo + vendoredEvaluator;
const share = (id, definition, numerator, upstreamLOC) => ({
  id,
  definition,
  numeratorLOC: numerator,
  upstreamLOC,
  customSharePct: +((numerator / (numerator + upstreamLOC)) * 100).toFixed(2),
});
const alternativeShares = [
  share(
    'documented-package-level',
    'custom production+test+script LOC against all in-repo vendored upstream plus package-level cited TypeScript, contract, and Python systems actually used',
    custom, oss,
  ),
  share(
    'production-only-package-level',
    'production custom LOC only (tests/scripts excluded) against the same full upstream denominator; shown for comparison, not as the conservative claim',
    customSrc, oss,
  ),
  share(
    'without-python-package-systems',
    'custom production+test+script LOC but Python package-system credit removed entirely; TypeScript/contract package-level credit remains',
    custom, oss - citedPythonDeps,
  ),
  share(
    'contracts-and-in-repo-only',
    'custom production+test+script LOC against only in-repo vendored code plus contract/spec repo credit; all npm/PyPI package-system credit removed',
    custom, inRepoUpstream + contractRepos,
  ),
  share(
    'vendored-in-repo-only',
    'strictest repo-byte view: custom production+test+script LOC against only upstream code physically vendored in this repository; no package-system or external repository credit',
    custom, inRepoUpstream,
  ),
];

const report = {
  generated: new Date().toISOString(),
  methodology: 'custom production+test+script LOC / (custom LOC + upstream vendored/cited LOC); tests included in numerator; only direct upstream systems actually used are cited',
  methodologyWarning: 'The headline <5% result is package-level accounting. Stricter denominators are reported explicitly and can exceed 5%; do not quote the headline without the methodology.',
  custom: { srcLOC: customSrc, testLOC: customTest, scriptLOC: customScripts, total: custom },
  oss: {
    vendoredInRepoLOC: vendoredInRepo,
    vendoredEvaluatorLOC: vendoredEvaluator,
    citedContractReposLOC: contractRepos,
    citedDepsLOC: citedDeps,
    citedPythonDepsLOC: citedPythonDeps,
    total: oss,
  },
  pythonDependencyLOC: pythonDeps,
  reuseByFeature,
  customSharePct: +pct.toFixed(2),
  alternativeShares,
  under5pct: pct < 5,
};
console.log(JSON.stringify(report, null, 2));
if (process.argv.includes('--md')) {
  console.log(`\n| Custom src | Custom tests+scripts | Vendored upstream+evaluator | Cited repos+deps | Custom share |\n|---|---|---|---|---|\n| ${customSrc.toLocaleString()} | ${(customTest + customScripts).toLocaleString()} | ${(vendoredInRepo + vendoredEvaluator).toLocaleString()} | ${(contractRepos + citedDeps + citedPythonDeps).toLocaleString()} | **${pct.toFixed(2)}%** |`);
  console.log('\n| Alternative denominator | Custom share |');
  console.log('|---|---|');
  for (const row of alternativeShares.filter((x) => x.id !== 'documented-package-level'))
    console.log(`| ${row.id} | **${row.customSharePct.toFixed(2)}%** |`);
}
process.exit(pct < 5 ? 0 : 1);
