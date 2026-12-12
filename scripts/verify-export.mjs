#!/usr/bin/env node
// One-command export verifier — the artifact no competitor ships.
// Given a dated or live ops export, proves end-to-end:
//   1. file_sha256 — the manifest's hash covers every line before it
//   2. ledger_head — /ledger/verify?seq=N&verify=1 replays the chain
//      through exactly this cut, OR a local --ledger file replayed here
//   3. signature — the manifest's Ed25519 JWS verifies against the
//      service's published key, with strict kid agreement
//      (manifest.keyId === protected-header kid === selected key) —
//      no first-key fallback (2026-11 DizAstraDex)
//   4. signature scope — v2 manifests sign the full statement:
//      counts, records, funnel, generatedAt, build, revision, round —
//      an unsigned-funnel manifest fails this check
//   5. anchors — OTS anchor records carry receipt structure
//   6. counts — exact type-count coverage in both directions, total
//      records, and funnel reconciliation against the record lines
// Usage:
//   node scripts/verify-export.mjs [file.ndjson] [--base <url>]
//   node scripts/verify-export.mjs --day 2026-11-24 [--base <url>]
//   node scripts/verify-export.mjs file.ndjson --keys jwks.json \
//     --ledger ledger-events.json        # fully offline
//   --verify-live also queries live allocation verification endpoints;
//   --require-evaluator turns evaluator-cli absence into a failure.
// Exit 0 = all checks pass; non-zero prints the failing check.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { jwtVerify, importJWK, decodeProtectedHeader } from 'jose';
import canonicalize from 'canonicalize';
import { runEvaluatorJob } from './evaluator-cli.mjs';

const BASE_DEFAULT = 'https://springforth.widespread.workers.dev';
const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const base = flag('--base') ?? BASE_DEFAULT;
const day = flag('--day');
const keysFile = flag('--keys');
const ledgerFile = flag('--ledger');
const fileArg = args.find((a) =>
  !a.startsWith('--')
  && a !== flag('--base') && a !== flag('--day')
  && a !== flag('--keys') && a !== flag('--ledger'));

const net = [];   // endpoints actually contacted — printed at the end
async function get(url) { net.push(url); return fetch(url); }

let body;
if (fileArg) {
  body = readFileSync(fileArg, 'utf8');
} else if (day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) fail(`bad --day ${day} (want YYYY-MM-DD)`);
  // The dated route — /export/ops.ndjson?day= is the LIVE route and
  // would happily return today's cut for a 1999 date (2026-11 review).
  const r = await get(`${base}/export/ops/${day}.ndjson`);
  if (!r.ok) fail(`fetch day ${day}: HTTP ${r.status}`);
  body = await r.text();
} else {
  const r = await get(`${base}/export/ops.ndjson`);
  if (!r.ok) fail(`fetch export: HTTP ${r.status}`);
  body = await r.text();
}

const lines = body.trimEnd().split('\n');
if (lines.length < 2) fail('export has no manifest line');
const manifest = JSON.parse(lines[lines.length - 1]);
if (manifest.type !== 'manifest') fail('last line is not a manifest');
if (day && manifest.generatedAt?.slice(0, 10) !== day)
  fail(`--day ${day} but manifest.generatedAt is ${manifest.generatedAt} — wrong file, not a warning`);

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok === null ? 'SKIP' : ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const recs = lines.slice(0, -1).map((l) => JSON.parse(l));

// 1. file_sha256 covers every pre-manifest line, byte-exact.
const payload = lines.slice(0, -1).join('\n') + '\n';
const recomputed = createHash('sha256').update(payload, 'utf8').digest('hex');
check('file_sha256', recomputed === manifest.file_sha256,
  `recomputed ${recomputed.slice(0, 16)}… vs manifest ${String(manifest.file_sha256).slice(0, 16)}…`);

// 2. ledger head at the manifest cut — prefix-verified (server-side, or
//    locally replayed when --ledger supplies the events).
const seq = manifest.cut?.seq;
if (typeof seq !== 'number') fail('manifest has no cut.seq');
const eventHash = (e) =>
  createHash('sha256').update(JSON.stringify([e.seq, e.at, e.actor, e.kind, e.payload, e.prev_hash])).digest('hex');
if (ledgerFile) {
  const raw = JSON.parse(readFileSync(ledgerFile, 'utf8'));
  const events = Array.isArray(raw) ? raw : raw.events;
  const upto = events.filter((e) => e.seq <= seq).sort((a, b) => a.seq - b.seq);
  let ok = upto.length > 0, brokenAt = null;
  for (let i = 0; i < upto.length && ok; i++) {
    const e = upto[i];
    const prev = i === 0 ? '0'.repeat(64) : upto[i - 1].hash;
    if (e.prev_hash !== prev || e.hash !== eventHash(e)) { ok = false; brokenAt = e.seq; }
  }
  const tip = upto.at(-1);
  check('ledger_head', ok && tip?.hash === manifest.cut.ledger_head && tip?.seq === seq,
    ok ? `local replay through seq ${seq} (${upto.length} events)` : `local replay broken at ${brokenAt}`);
} else {
  const v = await get(`${base}/ledger/verify?seq=${seq}&verify=1`);
  if (!v.ok) check('ledger_head', false, `verify HTTP ${v.status}`);
  else {
    const j = await v.json();
    // verifiedThrough is the COUNT of events replayed (seq+1), not a seq —
    // the real check is that the replayed tip hash equals the cut's head.
    check('ledger_head', j.ok === true && j.head === manifest.cut.ledger_head,
      `cut seq ${seq}, events replayed ${j.verifiedThrough}`);
  }
}

// 3. manifest signature vs the JWK set — strict kid agreement:
//    manifest.keyId === JWS protected-header kid === the key selected by
//    that same kid. Invented keyIds must fail, not fall back to keys[0].
let jwks;
if (keysFile) jwks = JSON.parse(readFileSync(keysFile, 'utf8'));
if (manifest.signature == null) {
  check('signature', false, 'manifest unsigned (signature:null — signing not configured on this build)');
} else {
  if (!jwks) {
    const kr = await get(`${base}/.well-known/springforth-keys.json`);
    jwks = kr.ok ? await kr.json() : { keys: [] };
  }
  let headerKid = null;
  try { headerKid = decodeProtectedHeader(manifest.signature).kid ?? null; } catch { /* malformed */ }
  const jwk = (jwks.keys ?? []).find((k) => k.kid === manifest.keyId);
  const kidAgree = headerKid === manifest.keyId && jwk && (jwk.kid ?? manifest.keyId) === manifest.keyId;
  if (!jwk) check('signature', false, `keyId ${manifest.keyId} not in published set — no fallback applied`);
  else if (!kidAgree) check('signature', false,
    `kid mismatch: manifest ${manifest.keyId} vs protected header ${headerKid ?? 'none'}`);
  else {
    try {
      const key = await importJWK(jwk, 'EdDSA');
      const { payload: claims } = await jwtVerify(manifest.signature, key);
      const expected = `${manifest.file_sha256}:${manifest.cut.ledger_head}:${manifest.cut.seq}`;
      check('signature', claims.signingInput === expected, `kid ${manifest.keyId}`);

      // 3b. v2 scope — the signed statement must cover every manifest
      // field the verifier prints, not just the hash tuple.
      const st = claims.manifest;
      if (!st) {
        check('signature_scope', false,
          'v1 tuple only — generatedAt/build/revision/counts/records/funnel are unsigned');
      } else {
        const want = {
          v: 2, spec: manifest.spec, revision: manifest.revision,
          generatedAt: manifest.generatedAt, build: manifest.build,
          cut: manifest.cut, counts: manifest.counts, records: manifest.records,
          funnel: manifest.funnel, round: manifest.round,
          rulesEpochs: manifest.rulesEpochs, attesterModel: manifest.attesterModel,
          file_sha256: manifest.file_sha256,
        };
        const diff = Object.keys(want).filter((k) =>
          JSON.stringify(want[k]) !== JSON.stringify(st[k]));
        check('signature_scope', diff.length === 0,
          diff.length ? `unsigned/altered: ${diff.join(', ')}` : 'v2 statement covers manifest metadata');
      }
    } catch (e) {
      check('signature', false, `verify failed: ${e.message}`);
    }
  }
}

// 4. anchor records carry OTS receipt structure.
const anchors = recs.filter((r) => r?.type === 'anchor');
const wellFormed = anchors.filter((a) =>
  a.calendar && a.status && typeof a.receiptBytes === 'number' && a.receiptBytes > 0);
check('anchors', anchors.length > 0 && wellFormed.length === anchors.length,
  `${wellFormed.length}/${anchors.length} well-formed — receipt structure only; Bitcoin inclusion needs \`ots verify\` on receiptB64`);

// 5. exact count coverage BOTH ways + total records. Unknown record
//    types still count — forward-compatible, never silently dropped.
const counts = manifest.counts ?? {};
const actual = {};
for (const r of recs) actual[r.type] = (actual[r.type] ?? 0) + 1;
const mismatched = new Set([
  ...Object.keys(counts).filter((k) => counts[k] !== actual[k]),
  ...Object.keys(actual).filter((k) => counts[k] === undefined),
]);
check('counts', mismatched.size === 0 && manifest.records === recs.length,
  mismatched.size
    ? `mismatch: ${[...mismatched].join(', ')}`
    : manifest.records !== recs.length
      ? `records: manifest ${manifest.records} vs ${recs.length} lines`
      : `${recs.length} records reconciled`);

// 6. funnel reconciliation — the denominator is recomputed from the
//    record lines, not trusted from the manifest.
const fun = manifest.funnel;
if (!fun) check('funnel', false, 'manifest has no funnel');
else {
  const want = {
    declared: recs.filter((r) => r.type === 'declaration').length,
    quorum: recs.filter((r) => r.type === 'quorum').length,
    completed: recs.filter((r) => r.type === 'declaration' && r.status === 'completed').length,
    expired: recs.filter((r) => r.type === 'declaration' && r.status === 'expired').length,
    cancelled: recs.filter((r) => r.type === 'declaration' && r.status === 'cancelled').length,
    disputed: recs.filter((r) => r.type === 'dispute').length,
    testFailed: recs.filter((r) => r.type === 'test_resolution' && r.state === 'failed').length,
    surveyed: recs.filter((r) => r.type === 'outcome_report').length,
    interventions: recs.filter((r) => r.type === 'intervention').length,
    exits: recs.filter((r) => r.type === 'exit').length,
    amendments: recs.filter((r) => r.type === 'amendment').length,
  };
  const diff = Object.keys(fun).filter((k) => want[k] !== undefined && fun[k] !== want[k]);
  check('funnel', diff.length === 0,
    diff.length ? `recomputed mismatch: ${diff.map((k) => `${k} ${fun[k]}≠${want[k]}`).join(', ')}` : 'recomputed from records');
}

// 7. v1.8 evaluation records — schema-critical fields, hash shapes,
//    registry joins, resolution timing, and privacy-preserving joins.
const HASH64 = /^[0-9a-f]{64}$/;
const isIso = (x) => typeof x === 'string' && Number.isFinite(Date.parse(x));
const evaluationErrors = [];
const allocRows = recs.filter((r) => r.type === 'allocation_snapshot');
for (const r of allocRows) {
  for (const k of ['inputHash', 'paramsHash', 'outputHash'])
    if (!HASH64.test(String(r[k] ?? ''))) evaluationErrors.push(`allocation_snapshot ${r.id}: bad ${k}`);
  if (typeof r.cut?.seq !== 'number' || !HASH64.test(String(r.cut?.ledger_head ?? '')))
    evaluationErrors.push(`allocation_snapshot ${r.id}: bad cut`);
}
const fqRows = recs.filter((r) => r.type === 'forecast_question');
const forecastRows = recs.filter((r) => r.type === 'forecast');
const freezeRows = recs.filter((r) => r.type === 'forecast_freeze');
const scoreRows = recs.filter((r) => r.type === 'forecast_score');
const qById = new Map(fqRows.map((q) => [q.id, q]));
const fById = new Map(forecastRows.map((f) => [f.id, f]));
for (const q of fqRows) {
  if (!isIso(q.cutoff)) evaluationErrors.push(`forecast_question ${q.id}: bad cutoff`);
  if (!HASH64.test(String(q.statementHash ?? ''))) evaluationErrors.push(`forecast_question ${q.id}: bad statementHash`);
  if (q.resolution) {
    const grace = Number(q.disputeGraceHours ?? 72) * 3_600_000;
    if (!['yes', 'no', 'invalid'].includes(q.resolution.outcome))
      evaluationErrors.push(`forecast_question ${q.id}: bad resolution outcome`);
    if (!isIso(q.resolution.resolvedAt)
      || Date.parse(q.resolution.resolvedAt) < Date.parse(q.cutoff) + grace)
      evaluationErrors.push(`forecast_question ${q.id}: resolved before cutoff+grace`);
    if (!HASH64.test(String(q.resolution.basisHash ?? '')))
      evaluationErrors.push(`forecast_question ${q.id}: bad resolution basisHash`);
  }
}
for (const f of forecastRows) {
  if (!qById.has(f.questionId)) evaluationErrors.push(`forecast ${f.id}: missing question join`);
  if (!(Number(f.probability) >= 0 && Number(f.probability) <= 1))
    evaluationErrors.push(`forecast ${f.id}: probability outside [0,1]`);
  if (!isIso(f.filedAt)) evaluationErrors.push(`forecast ${f.id}: bad filedAt`);
  if (!['market', 'sim', 'attestor', 'model', 'manual'].includes(String(f.surface)))
    evaluationErrors.push(`forecast ${f.id}: bad surface`);
}
for (const f of freezeRows) {
  if (!qById.has(f.questionId) || !fById.has(f.forecastId))
    evaluationErrors.push(`forecast_freeze ${f.id}: missing question/forecast join`);
  if (isIso(f.filedAt) && isIso(f.quorumAt) && f.filedAt > f.quorumAt)
    evaluationErrors.push(`forecast_freeze ${f.id}: post-quorum forecast frozen`);
}
const setRows = recs.filter((r) => r.type === 'comparison_set');
const cmpRows = recs.filter((r) => r.type === 'comparison');
const cmpResRows = recs.filter((r) => r.type === 'comparison_result');
const vectorRows = recs.filter((r) => r.type === 'vector_score');
const setById = new Map(setRows.map((x) => [x.id, x]));
for (const set of setRows) {
  const keys = new Set((set.subjects ?? []).map((x) => x.key));
  if (!keys.size || keys.size !== (set.subjects ?? []).length)
    evaluationErrors.push(`comparison_set ${set.id}: duplicate/empty subject keys`);
  if (set.subjectCount !== (set.subjects ?? []).length)
    evaluationErrors.push(`comparison_set ${set.id}: subjectCount mismatch`);
  if (cmpRows.some((c) => c.setId === set.id) && !set.registryFrozenAt)
    evaluationErrors.push(`comparison_set ${set.id}: judgments exist before registry freeze marker`);
}
for (const c of cmpRows) {
  const set = setById.get(c.setId);
  const keys = new Set((set?.subjects ?? []).map((x) => x.key));
  if (!set) evaluationErrors.push(`comparison ${c.id}: missing set join`);
  else if (!keys.has(c.a) || !keys.has(c.b) || c.a === c.b)
    evaluationErrors.push(`comparison ${c.id}: subject keys outside frozen registry`);
  if (!(Number(c.magnitude) >= 1)) evaluationErrors.push(`comparison ${c.id}: bad magnitude`);
  if (Number(c.magnitude) > 10 && !HASH64.test(String(c.rationaleHash ?? '')))
    evaluationErrors.push(`comparison ${c.id}: magnitude >10 without rationaleHash`);
}
for (const r of [...cmpResRows, ...vectorRows]) {
  for (const k of ['inputHash', 'outputHash'])
    if (!HASH64.test(String(r[k] ?? ''))) evaluationErrors.push(`${r.type} ${r.id}: bad ${k}`);
}
for (const v of vectorRows) {
  if (!HASH64.test(String(v.vectorHash ?? ''))) evaluationErrors.push(`vector_score ${v.id}: bad vectorHash`);
  else if (v.vector && createHash('sha256').update(canonicalize(v.vector), 'utf8').digest('hex') !== v.vectorHash)
    evaluationErrors.push(`vector_score ${v.id}: exported vector does not hash to vectorHash`);
}
check('evaluation_records', evaluationErrors.length === 0,
  evaluationErrors.length ? evaluationErrors.slice(0, 4).join('; ') : 'v1.8 rows structurally consistent');

// 8. Forecast scored-population timing. The export projection is enough
//    to prove invalid/unresolved questions were not scored, post-cutoff
//    forecasts were excluded, and only latest-per-key rows appear.
const populationErrors = [];
for (const score of scoreRows) {
  const rows = Array.isArray(score.result?.scores) ? score.result.scores : [];
  const seen = new Set();
  for (const row of rows) {
    const q = qById.get(row.questionId);
    if (!q) { populationErrors.push(`score ${row.forecastId}: missing question`); continue; }
    if (!q.resolution || !['yes', 'no'].includes(q.resolution.outcome))
      populationErrors.push(`score ${row.forecastId}: unresolved/invalid question scored`);
    if (isIso(row.filedAt) && row.filedAt > q.cutoff)
      populationErrors.push(`score ${row.forecastId}: post-cutoff forecast scored`);
    if (!(Number(row.probability) >= 0 && Number(row.probability) <= 1))
      populationErrors.push(`score ${row.forecastId}: probability outside [0,1]`);
    if (row.forecastId && !fById.has(row.forecastId))
      populationErrors.push(`score ${row.forecastId}: missing exported forecast join`);
    const key = [row.questionId, row.surface, row.source, row.predictor].join('\0');
    if (seen.has(key)) populationErrors.push(`score ${row.forecastId}: duplicate surface/source/predictor row`);
    seen.add(key);
  }
}
check('forecast_scored_population', populationErrors.length === 0,
  populationErrors.length ? populationErrors.slice(0, 4).join('; ') : 'cutoff/resolution/latest-key population validated');

// Numeric comparison helpers — iterative scientific output is checked by
// exact discrete structure and tight numeric tolerance, not naive object
// equality across BLAS/Python/JS serialization boundaries.
function approxDiff(a, b, path = '', tol = 1e-9) {
  if (typeof a === 'number' && typeof b === 'number') {
    if (Object.is(a, b)) return null;
    const scale = Math.max(1, Math.abs(a), Math.abs(b));
    return Math.abs(a - b) <= tol * scale ? null : `${path}: ${a} ≠ ${b}`;
  }
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object')
    return Object.is(a, b) ? null : `${path}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`;
  if (Array.isArray(a) !== Array.isArray(b)) return `${path}: array shape mismatch`;
  if (Array.isArray(a)) {
    if (a.length !== b.length) return `${path}: array length ${a.length} ≠ ${b.length}`;
    for (let i = 0; i < a.length; i++) {
      const d = approxDiff(a[i], b[i], `${path}[${i}]`, tol);
      if (d) return d;
    }
    return null;
  }
  const ak = Object.keys(a).sort(), bk = Object.keys(b).sort();
  if (JSON.stringify(ak) !== JSON.stringify(bk)) return `${path}: keys differ`;
  for (const k of ak) {
    const d = approxDiff(a[k], b[k], path ? `${path}.${k}` : k, tol);
    if (d) return d;
  }
  return null;
}

// Eligibility policies export with member ids already pseudonymized, so
// direct equality is replayable offline for open/allowlist policies. A
// trust-epoch policy requires the epoch score blob, which the public export
// deliberately does not embed; such rows cannot be honestly recomputed
// offline from the export alone.
const policyEligible = (policy, actor) => {
  if (!policy || policy.mode === 'open') return true;
  if (policy.mode === 'allowlist') return (policy.members ?? []).includes(actor);
  return null; // trust-epoch — score data is outside the privacy projection
};
const policyBlocksOffline = (policy) => policy?.mode === 'trust-epoch';
const forecastEligible = (f) => policyEligible(qById.get(f.questionId)?.predictorPolicy, f.predictor) !== false;
const comparisonEligible = (setId, c) =>
  policyEligible(setById.get(setId)?.jurorPolicy, c.juror) !== false;
const trustPolicyRows = [
  ...fqRows.filter((q) => policyBlocksOffline(q.predictorPolicy)).map((q) => `forecast_question ${q.id}`),
  ...setRows.filter((x) => policyBlocksOffline(x.jurorPolicy)).map((x) => `comparison_set ${x.id}`),
];

const evaluatorRequired = args.includes('--require-evaluator');
const evaluatorMaybe = (name, run) => {
  const r = run();
  if (!r.ok) {
    check(name, evaluatorRequired ? false : null,
      `evaluator unavailable — ${r.error.slice(0, 120)}`);
    return null;
  }
  return r.response;
};

// 9. Evaluator recomputation of the privacy projection. Raw input/output
//    hashes bind the canonical private artifacts; the export is deliberately
//    pseudonymized, so numerical recomputation compares the published
//    projection rather than pretending hidden raw text can be reconstructed.
const evaluatorRowsPresent = scoreRows.length + cmpResRows.length + vectorRows.length > 0;
if (!evaluatorRowsPresent) {
  check('evaluator_recomputation', null, 'no v1.8 evaluator records in this export');
} else if (trustPolicyRows.length) {
  check('evaluator_recomputation', evaluatorRequired ? false : null,
    `trust-epoch eligibility is not offline-replayable from this privacy projection: ${trustPolicyRows.slice(0, 3).join(', ')}`);
} else {
  let failures = [];
  if (scoreRows.length) {
    const input = {
      questions: fqRows.map((q) => ({
        id: q.id, cutoff: q.cutoff, resolution: q.resolution ?? null,
        predictorPolicy: q.predictorPolicy ?? null,
      })),
      forecasts: forecastRows.filter(forecastEligible).map((f) => ({
        id: f.id, questionId: f.questionId, surface: f.surface, source: f.source ?? '',
        predictor: f.predictor, probability: f.probability, filedAt: f.filedAt,
        liquidity: f.liquidity ?? null, volume: f.volume ?? null,
        uniqueTraders: f.uniqueTraders ?? null, spread: f.spread ?? null, depth: f.depth ?? null,
      })),
    };
    const out = evaluatorMaybe('evaluator_cli', () => runEvaluatorJob('forecast-score', input));
    if (out) {
      for (const score of scoreRows) {
        const d = approxDiff(out.result, score.result);
        if (d) failures.push(`forecast_score ${score.id}: ${d}`);
      }
    }
  }
  const comparisonsFor = (setId) => cmpRows
    .filter((c) => c.setId === setId && comparisonEligible(setId, c))
    .sort((a, b) => String(a.at).localeCompare(String(b.at)) || String(a.id).localeCompare(String(b.id)))
    .map((c) => ({
      id: c.id, juror: c.juror, a: c.a, b: c.b, winner: c.winner ?? null,
      magnitude: c.magnitude,
      rationale: c.rationaleHash ? 'x' : '',
      note: !c.rationaleHash && c.noteHash ? 'x' : '',
      at: c.at,
    }));
  for (const result of cmpResRows) {
    const set = setById.get(result.setId);
    if (!set) { failures.push(`comparison_result ${result.id}: missing set`); continue; }
    const payload = {
      subjects: (set.subjects ?? []).map((x) => x.key),
      comparisons: comparisonsFor(result.setId),
      caps: [10, 100, 1000],
    };
    const out = evaluatorMaybe('evaluator_cli', () => runEvaluatorJob('comparison-analysis', payload, { timeoutMs: 180_000 }));
    if (!out) break;
    const primary = out.result.primary ?? {};
    if ((primary.tiers ?? []).length !== result.tierCount)
      failures.push(`comparison_result ${result.id}: tier count ${(primary.tiers ?? []).length} ≠ ${result.tierCount}`);
    for (const [label, got, want] of [
      ['diagnostics', primary.diagnostics, result.diagnostics],
      ['objective', primary.objective, result.objective],
    ]) {
      const d = approxDiff(got, want);
      if (d) failures.push(`comparison_result ${result.id}: ${label} ${d}`);
    }
  }
  for (const vector of vectorRows) {
    const set = setById.get(vector.setId);
    const result = cmpResRows.find((x) => x.setId === vector.setId);
    if (!set || !result || !vector.vector) { failures.push(`vector_score ${vector.id}: missing set/result/vector`); continue; }
    const payload = {
      subjects: (set.subjects ?? []).map((x) => x.key),
      comparisons: comparisonsFor(vector.setId),
      vector: vector.vector,
      tiers: result.tiers ?? [],
    };
    const out = evaluatorMaybe('evaluator_cli', () => runEvaluatorJob('vector-score', payload));
    if (!out) break;
    const got = out.result;
    const inversions = vector.inversions ?? {};
    const d1 = approxDiff(got.directionalAgreement, vector.directionalAgreement);
    if (d1) failures.push(`vector_score ${vector.id}: directionalAgreement ${d1}`);
    if ((got.inversions?.count ?? null) !== (inversions.count ?? null))
      failures.push(`vector_score ${vector.id}: inversion count ${got.inversions?.count} ≠ ${inversions.count}`);
    // Vector scoring is independent of pseudonymized juror/text fields, so
    // the recomputed output hash should match the canonical artifact exactly.
    if (out.outputHash !== vector.outputHash)
      failures.push(`vector_score ${vector.id}: outputHash mismatch`);
  }
  if (!results.some((r) => r.name === 'evaluator_cli' && r.ok === null) || evaluatorRequired)
    check('evaluator_recomputation', failures.length === 0,
      failures.length ? failures.slice(0, 4).join('; ') : 'forecast/comparison/vector projections recomputed by evaluator CLI');
  else if (failures.length)
    check('evaluator_recomputation', false, failures.slice(0, 4).join('; '));
}

// 10. Optional live allocation endpoint verification. Offline exports can
//     prove their own projection; this flag additionally asks the service
//     to recompute each frozen allocation against its canonical package.
if (args.includes('--verify-live')) {
  if (!allocRows.length) check('allocation_live_verify', null, 'no allocation_snapshot rows');
  else {
    const bad = [];
    for (const row of allocRows.slice(0, 10)) {
      const prefix = row.subjectKind === 'retro-round' ? 'retro' : 'rounds';
      const r = await get(`${base}/${prefix}/${encodeURIComponent(row.subjectId)}/allocation/verify`);
      if (!r.ok) { bad.push(`${row.subjectId}: HTTP ${r.status}`); continue; }
      const j = await r.json();
      if (j.ok !== true) bad.push(`${row.subjectId}: ${Object.entries(j.checks ?? {}).filter(([, v]) => v !== true).map(([k]) => k).join(',') || 'not ok'}`);
    }
    check('allocation_live_verify', bad.length === 0,
      bad.length ? bad.slice(0, 4).join('; ') : `${Math.min(allocRows.length, 10)} frozen allocation(s) verified live`);
  }
}

const failed = results.filter((r) => r.ok === false);
console.log(failed.length === 0
  ? `\nVERIFIED — ${recs.length} records, cut seq ${seq}, ${manifest.revision ?? '?'}`
  : `\nFAILED — ${failed.length} check(s)`);
if (net.length) console.log(`network used: ${net.join(', ')}`);
else console.log('network used: none (fully offline)');
process.exit(failed.length === 0 ? 0 : 1);

function fail(msg) { console.error(`FAIL  ${msg}`); process.exit(1); }
