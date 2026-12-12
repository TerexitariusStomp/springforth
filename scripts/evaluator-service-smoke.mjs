#!/usr/bin/env node
// Smoke-verify a deployed evaluator service without exposing secrets in the
// command output. Checks the public health shape, optional bearer rejection,
// /evaluate authentication, canonical input/output hashes, and one small
// numerical scoring job end to end.
// Usage:
//   node scripts/evaluator-service-smoke.mjs --base http://127.0.0.1:8789 \
//     --token "$EVALUATOR_TOKEN" --require-auth
import { createHash } from 'node:crypto';
import canonicalize from 'canonicalize';

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
};
const base = (flag('--base') ?? process.env.EVALUATOR_URL ?? 'http://127.0.0.1:8789').replace(/\/$/, '');
const token = flag('--token') ?? process.env.EVALUATOR_TOKEN ?? null;
const requireAuth = args.includes('--require-auth');
const sha256Canonical = (value) => createHash('sha256').update(canonicalize(value), 'utf8').digest('hex');

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok === null ? 'SKIP' : ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const failFast = (msg) => {
  console.error(`FAIL  ${msg}`);
  process.exit(1);
};

async function postEvaluate(body, authToken = token) {
  return fetch(`${base}/evaluate`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(authToken ? { authorization: `Bearer ${authToken}` } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
}

let health;
let healthError = null;
for (let attempt = 0; attempt < 20 && !health; attempt++) {
  try {
    const r = await fetch(`${base}/health`, { signal: AbortSignal.timeout(10_000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    health = await r.json();
  } catch (e) {
    healthError = e;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}
if (!health) failFast(`health unreachable at ${base}: ${healthError?.message ?? 'unknown error'}`);
check('health_shape', health.ok === true && typeof health.evaluator === 'string' && !!health.dependencies,
  `${health.evaluator ?? 'unknown evaluator'}`);

if (requireAuth) {
  const unauth = await postEvaluate({ job: 'health', input: {} }, null);
  check('unauthorized_rejected', unauth.status === 401, `HTTP ${unauth.status}`);
  if (!token) {
    check('token_supplied', false, '--require-auth needs --token or EVALUATOR_TOKEN');
  }
} else if (!token) {
  check('token_supplied', null, 'no token supplied; running unauthenticated local-development smoke');
}

if (token) {
  const wrong = await postEvaluate({ job: 'health', input: {} }, 'definitely-wrong-token');
  check('wrong_token_rejected', wrong.status === 401, `HTTP ${wrong.status}`);
}

const input = {
  questions: [{
    id: 'smoke-q', cutoff: '2026-01-02T00:00:00.000Z',
    resolution: { outcome: 'yes', resolvedAt: '2026-01-05T00:00:00.000Z' },
  }],
  forecasts: [{
    id: 'smoke-f', questionId: 'smoke-q', surface: 'manual', source: '',
    predictor: 'smoke-predictor', probability: 0.75, filedAt: '2026-01-01T00:00:00.000Z',
  }],
};
let response;
try {
  const r = await postEvaluate({ job: 'forecast-score', input });
  if (!r.ok) failFast(`forecast-score HTTP ${r.status}`);
  response = await r.json();
} catch (e) {
  failFast(`forecast-score failed: ${e.message}`);
}
check('evaluate_shape', response.job === 'forecast-score' && !!response.result && !!response.dependencies,
  `${response.evaluator ?? 'unknown evaluator'}`);
check('input_hash', response.inputHash === sha256Canonical({ job: 'forecast-score', input }),
  `${String(response.inputHash).slice(0, 16)}…`);
check('output_hash', response.outputHash === sha256Canonical(response.result),
  `${String(response.outputHash).slice(0, 16)}…`);
const row = response.result?.scores?.[0];
check('numerical_smoke', row?.predictor === 'smoke-predictor' && Math.abs(row.brier - 0.0625) < 1e-12,
  row ? `brier ${row.brier}` : 'no score row');

const failed = results.filter((r) => r.ok === false);
console.log(failed.length ? `FAILED — ${failed.length} evaluator smoke check(s)` : `VERIFIED — evaluator service at ${base}`);
process.exit(failed.length ? 1 : 0);
