// Offline v1.8 export verification fixture. This builds a complete signed
// export from deterministic local data, recomputes evaluator-backed forecast,
// comparison, and vector results through the pinned Python evaluator, then
// runs scripts/verify-export.mjs with no network access. It deliberately
// includes ineligible-but-exported juror/predictor rows: export transparency
// keeps them visible while evaluator replay must exclude them under the
// frozen allowlist policies.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { generateKeyPair, exportJWK } from 'jose';
import { buildOpsExport, signManifest } from '../src/opsexport.ts';
import { sha256Canonical, sha256Text } from '../src/canon.ts';
// @ts-expect-error the evaluator bridge is plain ESM JavaScript with no declaration file
import { runEvaluatorJob } from './evaluator-cli.mjs';

const root = new URL('..', import.meta.url).pathname;
const outDir = process.env.SF_V18_FIXTURE_OUT ?? join(root, 'out', 'v18-export-fixture');
const T = '2026-10-20T00:00:00.000Z';
const iso = (s: string) => new Date(s).toISOString();

function evaluator(job: string, input: unknown, timeoutMs = 120_000) {
  const r = runEvaluatorJob(job, input, { timeoutMs });
  if (!r.ok) throw new Error(`${job}: ${r.error}`);
  return r.response as {
    inputHash: string; outputHash: string; result: Record<string, unknown>;
    dependencies: Record<string, unknown>; evaluator: string;
  };
}

function ledgerEvent(seq: number) {
  const event: Record<string, unknown> = {
    seq,
    at: '2026-10-24T11:59:00.000Z',
    actor: 'fixture',
    kind: 'fixture.v18-cut',
    payload: { purpose: 'offline export verification fixture' },
    prev_hash: '0'.repeat(64),
  };
  event.hash = sha256Text(JSON.stringify([
    event.seq, event.at, event.actor, event.kind, event.payload, event.prev_hash,
  ]));
  return event as Record<string, unknown> & { hash: string };
}

function requireEvaluatorArtifacts() {
  const forecastPolicy = { mode: 'allowlist', members: ['alice', 'carol'], minValue: 1 };
  const forecastQuestions = [
    {
      id: 'fq-alpha', possibilityId: 'poss-a', resolutionStatement: 'alpha possibility completed by cutoff',
      policyId: 'springforth.attested-completion/v1', cutoff: '2026-10-25T00:00:00.000Z',
      minAttesters: 3, disputeGraceHours: 72, predictorPolicy: forecastPolicy, state: 'resolved',
      resolution: {
        outcome: 'yes', resolvedAt: '2026-10-28T00:00:00.000Z', positiveAttesters: [],
        negativeAttesters: [], openDisputeIds: [], basisHash: 'a'.repeat(64),
      },
      createdAt: T,
    },
    {
      id: 'fq-beta', possibilityId: 'poss-a', resolutionStatement: 'beta possibility completed by cutoff',
      policyId: 'springforth.attested-completion/v1', cutoff: '2026-10-25T00:00:00.000Z',
      minAttesters: 3, disputeGraceHours: 72, predictorPolicy: forecastPolicy, state: 'resolved',
      resolution: {
        outcome: 'no', resolvedAt: '2026-10-28T00:00:00.000Z', positiveAttesters: [],
        negativeAttesters: [], openDisputeIds: [], basisHash: 'b'.repeat(64),
      },
      createdAt: T,
    },
  ];
  const forecasts = [
    {
      id: 'fc-alpha-alice-early', questionId: 'fq-alpha', possibilityId: 'poss-a', surface: 'manual',
      source: '', predictor: 'alice', probability: 0.7, filedAt: '2026-10-22T00:00:00.000Z',
      liquidity: 1500,
    },
    {
      id: 'fc-alpha-bob-ineligible', questionId: 'fq-alpha', possibilityId: 'poss-a', surface: 'manual',
      source: '', predictor: 'bob', probability: 0.95, filedAt: '2026-10-22T01:00:00.000Z',
      liquidity: 1500,
    },
    {
      id: 'fc-alpha-alice-latest', questionId: 'fq-alpha', possibilityId: 'poss-a', surface: 'manual',
      source: '', predictor: 'alice', probability: 0.8, filedAt: '2026-10-23T00:00:00.000Z',
      liquidity: 1500,
    },
    {
      id: 'fc-alpha-carol-postcutoff', questionId: 'fq-alpha', possibilityId: 'poss-a', surface: 'manual',
      source: '', predictor: 'carol', probability: 0.6, filedAt: '2026-10-26T00:00:00.000Z',
      liquidity: 1500,
    },
    {
      id: 'fc-beta-alice', questionId: 'fq-beta', possibilityId: 'poss-a', surface: 'manual',
      source: '', predictor: 'alice', probability: 0.3, filedAt: '2026-10-23T00:00:00.000Z',
      liquidity: 1500,
    },
  ];
  const eligibleForecasts = forecasts.filter((f) => forecastPolicy.members.includes(f.predictor));
  const excludedForecasts = forecasts
    .filter((f) => !forecastPolicy.members.includes(f.predictor))
    .map((f) => ({
      id: f.id, questionId: f.questionId, predictor: f.predictor,
      reason: 'actor is not in the frozen eligibility allowlist',
    }));
  const forecastInput = {
    questions: forecastQuestions.map((q) => ({
      id: q.id, cutoff: q.cutoff, resolution: q.resolution, predictorPolicy: q.predictorPolicy,
    })),
    forecasts: eligibleForecasts.map((f) => ({
      id: f.id, questionId: f.questionId, surface: f.surface, source: f.source,
      predictor: f.predictor, probability: f.probability, filedAt: f.filedAt,
      liquidity: f.liquidity ?? null, volume: null, uniqueTraders: null, spread: null, depth: null,
    })),
    excludedForecasts,
  };
  const forecastEval = evaluator('forecast-score', forecastInput);
  const forecastScore = {
    id: 'latest', spec: 'springforth.forecast-score/v1',
    inputHash: sha256Canonical(forecastInput), outputHash: forecastEval.outputHash,
    result: forecastEval.result, computedAt: '2026-10-24T11:00:00.000Z',
  };

  const jurorPolicy = { mode: 'allowlist', members: ['juror-one', 'juror-two'], minValue: 1 };
  const comparisonSet = {
    id: 'cmpset-fixture', title: 'Fixture comparative evaluation', purpose: 'offline verification',
    context: 'deterministic evaluator fixture', state: 'computed',
    subjects: [
      { key: 'alpha', kind: 'possibility', label: 'Alpha', aliases: [] },
      { key: 'beta', kind: 'possibility', label: 'Beta', aliases: [] },
      { key: 'gamma', kind: 'possibility', label: 'Gamma', aliases: [] },
    ],
    algorithm: 'partial-bt/v1', jurorPolicy,
    registryFrozenAt: '2026-10-20T12:00:00.000Z', createdAt: T,
  };
  const comparisons = [
    {
      id: 'cmp-alpha-beta', setId: 'cmpset-fixture', juror: 'juror-one', a: 'alpha', b: 'beta',
      winner: 'alpha', magnitude: 4, rationale: 'stronger evidence', note: '', at: '2026-10-21T00:00:00.000Z',
    },
    {
      id: 'cmp-beta-gamma', setId: 'cmpset-fixture', juror: 'juror-two', a: 'beta', b: 'gamma',
      winner: 'beta', magnitude: 2, rationale: 'more complete', note: '', at: '2026-10-21T01:00:00.000Z',
    },
    {
      id: 'cmp-alpha-gamma', setId: 'cmpset-fixture', juror: 'juror-one', a: 'alpha', b: 'gamma',
      winner: 'alpha', magnitude: 8, rationale: 'clearly stronger', note: '', at: '2026-10-21T02:00:00.000Z',
    },
    {
      id: 'cmp-ineligible-spam', setId: 'cmpset-fixture', juror: 'juror-excluded', a: 'beta', b: 'alpha',
      winner: 'beta', magnitude: 999, rationale: 'attempted post-policy manipulation', note: '', at: '2026-10-21T03:00:00.000Z',
    },
  ];
  const eligibleComparisons = comparisons.filter((c) => jurorPolicy.members.includes(c.juror));
  const comparisonRows = (rows: typeof comparisons) => rows.map((r) => ({
    id: r.id, juror: r.juror, a: r.a, b: r.b, winner: r.winner ?? null,
    magnitude: r.magnitude, rationale: r.rationale, note: r.note, at: r.at,
  }));
  const fullComparisonInput = {
    spec: 'springforth.comparison-input/v1',
    set: {
      id: comparisonSet.id, title: comparisonSet.title, purpose: comparisonSet.purpose,
      context: comparisonSet.context, roundId: null, possibilityId: null,
      algorithm: comparisonSet.algorithm, jurorPolicy,
    },
    subjects: comparisonSet.subjects,
    comparisons: comparisonRows(eligibleComparisons),
    excludedComparisons: comparisons
      .filter((c) => !jurorPolicy.members.includes(c.juror))
      .map((row) => ({ row: comparisonRows([row])[0], actor: row.juror, reason: 'actor is not in the frozen eligibility allowlist' })),
  };
  const comparisonPayload = {
    subjects: comparisonSet.subjects.map((s) => s.key),
    comparisons: comparisonRows(eligibleComparisons),
    caps: [10, 100, 1000],
  };
  const comparisonEval = evaluator('comparison-analysis', comparisonPayload, 180_000);
  const comparisonResult = {
    id: 'cmpres-cmpset-fixture', setId: 'cmpset-fixture', spec: 'springforth.comparison-result/v1',
    inputHash: sha256Canonical(fullComparisonInput), outputHash: comparisonEval.outputHash,
    input: fullComparisonInput, result: comparisonEval.result,
    sensitivity: {
      evaluatorInputHash: comparisonEval.inputHash,
      evaluatorOutputHash: comparisonEval.outputHash,
      dependencies: comparisonEval.dependencies,
      lane: 'offline-cli',
    },
    computedAt: '2026-10-24T11:05:00.000Z',
  };
  const vector = { alpha: 0.7, beta: 0.2, gamma: 0.1 };
  const primary = comparisonEval.result.primary as { tiers?: unknown[] };
  const vectorPayload = {
    subjects: comparisonSet.subjects.map((s) => s.key),
    comparisons: comparisonRows(eligibleComparisons),
    vector,
    tiers: primary.tiers ?? [],
  };
  const vectorEval = evaluator('vector-score', vectorPayload);
  const vectorScore = {
    id: 'vs-cmpset-fixture-manual', setId: 'cmpset-fixture', label: 'fixture manual vector',
    mechanism: 'manual', submitter: 'alice', vector,
    vectorHash: sha256Canonical(vector), inputHash: sha256Canonical(vectorPayload),
    outputHash: vectorEval.outputHash, result: vectorEval.result,
    at: '2026-10-24T11:06:00.000Z',
  };

  return {
    forecastQuestions, forecasts, forecastScore,
    comparisonSet: {
      ...comparisonSet,
      resultInputHash: comparisonResult.inputHash,
      resultOutputHash: comparisonResult.outputHash,
    },
    comparisons, comparisonResult, vectorScore,
  };
}

async function main() {
  const event = ledgerEvent(7);
  const artifacts = requireEvaluatorArtifacts();
  const cut = { seq: event.seq as number, ledgerHead: event.hash, at: '2026-10-24T12:00:00.000Z' };
  const allocationInput = {
    round: { id: 'r-1', matchingFund: { amount: 100, currency: 'USD' }, matchingMode: 'lr' },
    donations: [], checks: [], trust: { epoch: null, edges: [] },
  };
  const allocationParams = { mechanism: 'lr', alpha: 0.5, capPct: null };
  const allocationOutput = { mechanism: 'lr', allocations: [], unmatched: 100 };
  const sensitivity = { note: 'deterministic empty fixture sensitivity package' };
  const counterfactuals = { note: 'deterministic empty fixture counterfactual package' };
  const allocationSnapshots = [{
    id: 'alloc-funding-round-r-1', subjectKind: 'funding-round', subjectId: 'r-1',
    spec: 'springforth.allocation-snapshot/v1', cut,
    mechanism: 'lr', inputHash: sha256Canonical(allocationInput),
    paramsHash: sha256Canonical(allocationParams), outputHash: sha256Canonical(allocationOutput),
    sensitivityHash: sha256Canonical(sensitivity), counterfactualsHash: sha256Canonical(counterfactuals),
    evaluator: 'fixture', createdAt: '2026-10-24T11:30:00.000Z',
  }];

  const exportInput = {
    possibilities: [
      {
        id: 'poss-a', title: 'Plant mangroves', declarerId: 'aisha',
        minParticipants: 2, status: 'quorum', quorumAt: '2026-10-22T00:00:00.000Z',
        deadline: '2026-10-25T00:00:00.000Z', place: 'Mida Creek', createdAt: T,
        report: { summary: 'done', evidence: 'ipfs://film1', learnings: '', at: '2026-10-24T00:00:00.000Z' },
      },
      {
        id: 'poss-b', title: 'Beach cleanup', declarerId: 'biko',
        minParticipants: 3, status: 'active', createdAt: '2026-10-21T00:00:00.000Z',
      },
    ],
    participations: [
      { id: 'part-1', possibilityId: 'poss-a', actor: 'biko', at: '2026-10-21T00:00:00.000Z' },
      { id: 'part-2', possibilityId: 'poss-a', actor: 'chi', at: '2026-10-21T12:00:00.000Z' },
    ],
    linkedNodes: [],
    appreciations: [],
    attestations: [],
    checks: [],
    forumEvidence: [],
    claims: [],
    pledges: [],
    donations: [],
    streams: [],
    yields: [],
    rounds: [{
      id: 'r-1', title: 'Kilifi match', description: '', sponsorIds: [],
      matchingFund: { amount: 100, currency: 'USD' }, eligibleNeedIds: [],
      opensAt: T, closesAt: '2026-10-30T00:00:00.000Z', state: 'open',
      matchingMode: 'lr', conviction: false, acceptedTokens: {}, endowment: false,
    }],
    anchors: [{
      id: `anchor-${event.seq}-fixture`, seq: event.seq, hash: event.hash,
      calendar: 'https://alice.btc.calendar.opentimestamps.org', receipt: 'AAAA',
      status: 'pending', submittedAt: '2026-10-24T11:59:30.000Z',
    }],
    allocationSnapshots,
    forecastQuestions: artifacts.forecastQuestions,
    forecasts: artifacts.forecasts,
    forecastFreezes: [{
      id: 'ff-alpha-alice-early', questionId: 'fq-alpha', forecastId: 'fc-alpha-alice-early',
      possibilityId: 'poss-a', surface: 'manual', source: '', predictor: 'alice', probability: 0.7,
      filedAt: '2026-10-22T00:00:00.000Z', quorumAt: '2026-10-22T00:00:00.000Z',
      frozenAt: '2026-10-22T00:00:01.000Z',
    }],
    forecastScores: [artifacts.forecastScore],
    comparisonSets: [artifacts.comparisonSet],
    comparisons: artifacts.comparisons,
    comparisonResults: [artifacts.comparisonResult],
    vectorScores: [artifacts.vectorScore],
    head: { seq: event.seq as number, hash: event.hash },
    generatedAt: '2026-10-24T12:00:00.000Z',
    salt: 'v18-offline-fixture-salt',
    build: 'v18-offline-fixture',
  };
  const built = buildOpsExport(exportInput as never);

  const { publicKey, privateKey } = await generateKeyPair('EdDSA', { extractable: true });
  const pub = await exportJWK(publicKey);
  const privateJwk = await exportJWK(privateKey);
  const manifest = built.manifest;
  const signedManifest = await signManifest({
    EXPORT_SIGNING_JWK: JSON.stringify(privateJwk),
  }, manifest);
  const kid = String(signedManifest.keyId ?? '');
  if (!signedManifest.signature || !kid) throw new Error('fixture export manifest signing failed');
  const signedBody = built.payload + JSON.stringify(signedManifest) + '\n';

  mkdirSync(outDir, { recursive: true });
  const exportPath = join(outDir, 'ops-v18-fixture.ndjson');
  const keysPath = join(outDir, 'jwks.json');
  const ledgerPath = join(outDir, 'ledger-events.json');
  writeFileSync(exportPath, signedBody);
  writeFileSync(keysPath, JSON.stringify({
    keys: [{ kty: pub.kty, crv: pub.crv, x: pub.x, kid, use: 'sig', alg: 'EdDSA' }],
  }, null, 2) + '\n');
  writeFileSync(ledgerPath, JSON.stringify({ events: [event] }, null, 2) + '\n');

  const verify = spawnSync(process.execPath, [
    join(root, 'scripts', 'verify-export.mjs'), exportPath,
    '--keys', keysPath, '--ledger', ledgerPath, '--require-evaluator',
  ], { cwd: root, encoding: 'utf8' });
  process.stdout.write(verify.stdout);
  process.stderr.write(verify.stderr);
  if (verify.status !== 0) {
    throw new Error(`offline export verifier failed with exit ${verify.status}; fixture kept at ${outDir}`);
  }
  console.log(`v1.8 offline fixture verified — artifacts: ${outDir}`);
  console.log(`replay: node scripts/verify-export.mjs ${exportPath} --keys ${keysPath} --ledger ${ledgerPath} --require-evaluator`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
