#!/usr/bin/env node
// Offline comparison-evaluation lane for deployments where EVALUATOR_URL is
// absent or a large job does not fit the service lane. This script does not
// reimplement the science in JavaScript: it reconstructs the canonical input
// package from the public API, invokes the pinned Python evaluator, and writes
// the evaluator response. An admin then imports that response with:
//   POST /admin/comparison-sets/:id/import-result
// The Worker validates the response's input/output hash binding before storing.
//
// Usage:
//   node scripts/comparison-offline.mjs --set <id> [--base https://...] [--out response.json]
//   node scripts/comparison-offline.mjs --input comparison-set.json [--out response.json]
import { writeFileSync, readFileSync } from 'node:fs';
import { runEvaluatorJob } from './evaluator-cli.mjs';

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
};
const setId = flag('--set');
const inputFile = flag('--input');
const base = flag('--base') ?? 'https://springforth.widespread.workers.dev';
const outFile = flag('--out') ?? `comparison-result-${setId ?? 'input'}.json`;

function fail(msg) {
  console.error(msg);
  process.exit(1);
}

// Mirror src/comparison.ts comparisonInput/payload serialization. This is
// orchestration code only: numerical inference stays in evaluator/.
export function buildComparisonPayload(doc) {
  const comparisons = (doc.comparisons ?? [])
    .filter((r) => r.setId === doc.id)
    .sort((a, b) => String(a.at).localeCompare(String(b.at)) || String(a.id).localeCompare(String(b.id)))
    .map((r) => ({
      id: r.id, juror: r.juror, a: r.a, b: r.b, winner: r.winner ?? null,
      magnitude: r.magnitude, rationale: r.rationale ?? '', note: r.note ?? '', at: r.at,
    }));
  const subjects = [...(doc.subjects ?? [])]
    .sort((a, b) => String(a.key).localeCompare(String(b.key)))
    .map((s) => ({
      key: s.key,
      kind: s.kind,
      ...(s.internalId != null ? { internalId: s.internalId } : {}),
      ...(s.canonicalUri != null ? { canonicalUri: s.canonicalUri } : {}),
      aliases: [...(s.aliases ?? [])].sort(),
      label: s.label,
    }));
  const input = {
    spec: 'springforth.comparison-input/v1',
    set: {
      id: doc.id,
      title: doc.title,
      purpose: doc.purpose ?? '',
      context: doc.context ?? '',
      roundId: doc.roundId ?? null,
      possibilityId: doc.possibilityId ?? null,
      algorithm: doc.algorithm ?? 'partial-bt/v1',
    },
    subjects,
    comparisons,
  };
  return {
    subjects: input.subjects.map((s) => s.key),
    comparisons: input.comparisons,
    caps: [10, 100, 1000],
  };
}

async function main() {
  let doc;
  if (inputFile) {
    doc = JSON.parse(readFileSync(inputFile, 'utf8'));
  } else {
    if (!setId) fail('usage: node scripts/comparison-offline.mjs --set <id> [--base <url>] [--out response.json]');
    const url = `${base.replace(/\/$/, '')}/comparisons/${encodeURIComponent(setId)}?format=json`;
    const res = await fetch(url);
    if (!res.ok) fail(`fetch ${url}: HTTP ${res.status}`);
    doc = await res.json();
  }

  const payload = buildComparisonPayload(doc);
  if (!payload.subjects.length) fail('comparison set has no subjects');
  const r = runEvaluatorJob('comparison-analysis', payload, { timeoutMs: 300_000 });
  if (!r.ok) fail(`evaluator failed: ${r.error}`);
  writeFileSync(outFile, `${JSON.stringify(r.response, null, 2)}\n`);
  console.log(`wrote ${outFile}`);
  console.log(`inputHash  ${r.response.inputHash}`);
  console.log(`outputHash ${r.response.outputHash}`);
  if (setId) {
    console.log('\nimport with:');
    console.log(`curl -X POST -H "authorization: Bearer $ADMIN_TOKEN" -H 'content-type: application/json' --data @${outFile} ${base.replace(/\/$/, '')}/admin/comparison-sets/${encodeURIComponent(setId)}/import-result`);
  }
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  await main();
}
