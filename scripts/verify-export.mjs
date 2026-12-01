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
// Exit 0 = all checks pass; non-zero prints the failing check.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { jwtVerify, importJWK, decodeProtectedHeader } from 'jose';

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

const failed = results.filter((r) => r.ok === false);
console.log(failed.length === 0
  ? `\nVERIFIED — ${recs.length} records, cut seq ${seq}, ${manifest.revision ?? '?'}`
  : `\nFAILED — ${failed.length} check(s)`);
if (net.length) console.log(`network used: ${net.join(', ')}`);
else console.log('network used: none (fully offline)');
process.exit(failed.length === 0 ? 0 : 1);

function fail(msg) { console.error(`FAIL  ${msg}`); process.exit(1); }
