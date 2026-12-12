import type { D1Database } from '@cloudflare/workers-types';
import {
  Comparison, ComparisonResult, ComparisonSet, VectorScore,
} from './entities.ts';
import { sha256Canonical } from './canon.ts';
import { evaluatorJob, type EvaluatorEnv, type EvaluatorResponse } from './evaluator.ts';
import { getAllocationSnapshotData } from './allocation.ts';
import { get, ledgerAppendWith, listWhere } from './store.js';
import { partitionByEligibility } from './eligibility.ts';

type DbEnv = { DB: D1Database } & EvaluatorEnv;

export function comparisonInput(
  set: ComparisonSet,
  rows: Comparison[],
  excludedComparisons: { row: Comparison; actor: string; reason: string }[] = [],
) {
  const subjects = [...set.subjects]
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((s) => ({ ...s, aliases: [...s.aliases].sort() }));
  const comparisons = rows
    .filter((r) => r.setId === set.id)
    .sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id))
    .map((r) => ({
      id: r.id, juror: r.juror, a: r.a, b: r.b, winner: r.winner ?? null,
      magnitude: r.magnitude, rationale: r.rationale, note: r.note, at: r.at,
    }));
  return {
    spec: 'springforth.comparison-input/v1',
    set: {
      id: set.id, title: set.title, purpose: set.purpose, context: set.context,
      roundId: set.roundId ?? null, possibilityId: set.possibilityId ?? null,
      algorithm: set.algorithm,
      jurorPolicy: set.jurorPolicy ?? null,
    },
    subjects,
    comparisons,
    ...(excludedComparisons.length ? {
      excludedComparisons: excludedComparisons
        .map(({ row, actor, reason }) => ({
          row: {
            id: row.id, juror: row.juror, a: row.a, b: row.b, winner: row.winner ?? null,
            magnitude: row.magnitude, rationale: row.rationale, note: row.note, at: row.at,
          },
          actor, reason,
        }))
        .sort((a, b) => a.row.at.localeCompare(b.row.at) || a.row.id.localeCompare(b.row.id)),
    } : {}),
  };
}

export function comparisonEvaluatorPayload(input: ReturnType<typeof comparisonInput>) {
  return {
    subjects: input.subjects.map((s) => s.key),
    comparisons: input.comparisons,
    caps: [10, 100, 1000],
  };
}

// Offline CLI provenance check. The Worker cannot spawn Python, but an
// operator can run the same pinned evaluator offline and present its response.
// Before accepting it we prove the response is bound to exactly the canonical
// input this service would have sent, and that outputHash commits to the
// enclosed result object. Numerical recomputation remains the evaluator CLI's
// job in scripts/verify-export.mjs; this endpoint is an availability lane, not
// a claim that the Worker redid the science.
export function validateOfflineComparisonResponse(
  set: ComparisonSet,
  rows: Comparison[],
  candidate: unknown,
  excludedComparisons: { row: Comparison; actor: string; reason: string }[] = [],
): { ok: true; response: EvaluatorResponse } | { ok: false; error: string } {
  const body = (candidate && typeof candidate === 'object' && 'evaluatorResponse' in (candidate as Record<string, unknown>)
    ? (candidate as Record<string, unknown>).evaluatorResponse
    : candidate) as Partial<EvaluatorResponse> | null;
  if (!body || typeof body !== 'object') return { ok: false, error: 'evaluator response object required' };
  if (body.job !== 'comparison-analysis') return { ok: false, error: 'offline response job must be comparison-analysis' };
  if (!body.result || typeof body.result !== 'object') return { ok: false, error: 'offline response missing result object' };
  if (!body.inputHash || !body.outputHash) return { ok: false, error: 'offline response missing inputHash/outputHash' };
  const input = comparisonInput(set, rows, excludedComparisons);
  const expectedInputHash = sha256Canonical({ job: 'comparison-analysis', input: comparisonEvaluatorPayload(input) });
  if (body.inputHash !== expectedInputHash)
    return { ok: false, error: `offline response inputHash does not bind this canonical input (expected ${expectedInputHash})` };
  const resultHash = sha256Canonical(body.result);
  if (body.outputHash !== resultHash)
    return { ok: false, error: 'offline response outputHash does not commit to its result object' };
  return { ok: true, response: body as EvaluatorResponse };
}

export function verifyComparisonResult(set: ComparisonSet, result: ComparisonResult) {
  const safeHash = (fn: () => string) => {
    try { return fn(); } catch { return 'hash-error'; }
  };
  const inputHash = safeHash(() => sha256Canonical(result.input));
  const outputHash = safeHash(() => sha256Canonical(result.result));
  const evaluatorInputHash = safeHash(() => sha256Canonical({
    job: 'comparison-analysis',
    input: comparisonEvaluatorPayload(result.input as ReturnType<typeof comparisonInput>),
  }));
  const sensitivity = (result.sensitivity ?? {}) as { evaluatorInputHash?: unknown; evaluatorOutputHash?: unknown };
  const checks = {
    inputHash: inputHash === result.inputHash,
    outputHash: outputHash === result.outputHash,
    evaluatorInputHash: sensitivity.evaluatorInputHash === evaluatorInputHash,
    evaluatorOutputHash: sensitivity.evaluatorOutputHash === result.outputHash,
    ledgerAcceptance: set.resultInputHash === result.inputHash && set.resultOutputHash === result.outputHash,
  };
  return {
    ok: Object.values(checks).every(Boolean),
    setId: set.id,
    checks,
    hashes: {
      inputHash: result.inputHash,
      outputHash: result.outputHash,
      evaluatorInputHash: sensitivity.evaluatorInputHash ?? null,
    },
    note: 'numerical recomputation is performed by scripts/verify-export.mjs through the evaluator CLI/service lane',
  };
}

export function validateComparisonJudgment(
  set: ComparisonSet, body: Record<string, unknown>,
): { ok: true; value: Omit<Comparison, 'id' | 'setId' | 'at'> } | { ok: false; error: string } {
  const keys = new Set(set.subjects.map((s) => s.key));
  const aliases = new Map(set.subjects.flatMap((s) => s.aliases.map((a) => [a, s.key])));
  const a = String(body.a ?? '');
  const b = String(body.b ?? '');
  if (!keys.has(a) || !keys.has(b)) {
    if (aliases.has(a) || aliases.has(b)) return { ok: false, error: 'aliases are provenance only; reference frozen registry keys' };
    return { ok: false, error: 'a and b must be frozen registry subject keys' };
  }
  if (a === b) return { ok: false, error: 'a and b must differ' };
  const winner = body.winner == null || body.winner === '' ? undefined : String(body.winner);
  if (winner != null && winner !== a && winner !== b) return { ok: false, error: 'winner must be a, b, or omitted for a tie' };
  const magnitude = body.magnitude == null ? 1 : Number(body.magnitude);
  if (!(magnitude >= 1) || !Number.isFinite(magnitude)) return { ok: false, error: 'magnitude must be >= 1' };
  if (magnitude > 1 && winner == null) return { ok: false, error: 'magnitude > 1 requires a directional winner; omit magnitude for a tie' };
  const rationale = String(body.rationale ?? body.note ?? '');
  if (magnitude > 10 && !rationale.trim()) return { ok: false, error: 'magnitude > 10 requires a rationale' };
  const juror = String(body.juror ?? body.actor ?? '');
  if (!juror) return { ok: false, error: 'juror required' };
  return { ok: true, value: { juror, a, b, winner, magnitude, rationale, note: String(body.note ?? '') } };
}

type AllocationDataLike = {
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  counterfactuals?: Record<string, unknown>;
};

export type VectorCandidate = {
  label: string;
  mechanism: string;
  vector: Record<string, number>;
  mappedSubjects: number;
};

// Mechanism-neutral baseline vectors. Registry subjects join to allocation
// rows only through explicit frozen identifiers: internalId first, then key
// or canonicalUri when either is exactly an eligible need id. No fuzzy
// matching — silent repo/redirect drift was the Deep Funding failure mode.
export function baselineVectorCandidates(
  set: ComparisonSet,
  data?: AllocationDataLike | null,
): { candidates: VectorCandidate[]; skipped: { label: string; reason: string }[] } {
  const candidates: VectorCandidate[] = [{
    label: 'uniform',
    mechanism: 'uniform-baseline',
    vector: Object.fromEntries(set.subjects.map((s) => [s.key, 1])),
    mappedSubjects: set.subjects.length,
  }];
  const skipped: { label: string; reason: string }[] = [];
  if (!set.roundId) {
    skipped.push({ label: 'allocation-mechanisms', reason: 'comparison set is not linked to a funding round' });
    return { candidates, skipped };
  }
  if (!data) {
    skipped.push({ label: 'allocation-mechanisms', reason: 'no frozen allocation snapshot data' });
    return { candidates, skipped };
  }
  const roundInput = (data.input?.round ?? {}) as { eligibleNeedIds?: unknown; matchingMode?: unknown };
  const eligible = Array.isArray(roundInput.eligibleNeedIds) ? roundInput.eligibleNeedIds.map(String) : [];
  if (!eligible.length) {
    skipped.push({ label: 'allocation-mechanisms', reason: 'snapshot input has no eligible need ids' });
    return { candidates, skipped };
  }
  const eligibleSet = new Set(eligible);
  const needFor = (s: ComparisonSet['subjects'][number]) => {
    for (const candidate of [s.internalId, s.key, s.canonicalUri]) {
      const x = candidate ? String(candidate) : '';
      if (x && eligibleSet.has(x)) return x;
    }
    return null;
  };
  const rowsVector = (rows: unknown) => {
    if (!Array.isArray(rows)) return null;
    const weights = new Map<string, number>();
    for (const row of rows as Record<string, unknown>[]) {
      const need = String(row.needNodeId ?? row.claimId ?? '');
      if (!need) continue;
      weights.set(need, Math.max(0, Number(row.weight ?? row.match ?? row.amount ?? 0) || 0));
    }
    const vector: Record<string, number> = {};
    let mapped = 0;
    for (const s of set.subjects) {
      const need = needFor(s);
      if (need) mapped++;
      vector[s.key] = need ? weights.get(need) ?? 0 : 0;
    }
    const totalWeight = Object.values(vector).reduce((a, x) => a + x, 0);
    return { vector, mapped, totalWeight };
  };
  const mechanisms = (data.counterfactuals?.mechanisms ?? {}) as Record<string, { rows?: unknown; unavailable?: unknown; error?: unknown }>;
  const actualMode = String(roundInput.matchingMode ?? 'actual');
  const sources = [
    { label: `actual-${actualMode}`, mechanism: actualMode, rows: (data.output as { rows?: unknown } | undefined)?.rows },
    { label: 'direct-donations', mechanism: 'direct', rows: mechanisms.direct?.rows },
    { label: 'standard-lr-qf', mechanism: 'lr', rows: mechanisms.lr?.rows ?? mechanisms['standard-qf-upstream']?.rows },
    { label: 'legacy-pairwise', mechanism: 'pairwise', rows: mechanisms['legacy-pairwise']?.rows },
    { label: 'pairwise2', mechanism: 'pairwise2', rows: mechanisms.pairwise2?.rows },
    { label: 'coqf', mechanism: 'coqf', rows: mechanisms.coqf?.rows },
  ];
  for (const source of sources) {
    const converted = rowsVector(source.rows);
    if (!converted) {
      skipped.push({ label: source.label, reason: 'mechanism rows unavailable' });
      continue;
    }
    if (!converted.mapped) {
      skipped.push({ label: source.label, reason: 'no registry subjects map exactly to eligible need ids' });
      continue;
    }
    if (converted.totalWeight <= 0) {
      skipped.push({ label: source.label, reason: 'mapped vector has zero total weight' });
      continue;
    }
    candidates.push({
      label: source.label,
      mechanism: source.mechanism,
      vector: converted.vector,
      mappedSubjects: converted.mapped,
    });
  }
  return { candidates, skipped };
}

async function buildVectorScoreRow(
  env: DbEnv,
  set: ComparisonSet,
  result: ComparisonResult,
  comparisons: Comparison[],
  args: {
    id?: string;
    label: string;
    mechanism?: string;
    submitter?: string;
    vector: Record<string, number>;
    at?: string;
  },
): Promise<{ ok: true; row: VectorScore } | { ok: false; error: string }> {
  const input = comparisonInput(set, comparisons);
  const primary = (result.result.primary ?? result.result) as { tiers?: unknown[] };
  const payload = {
    subjects: input.subjects.map((s) => s.key),
    comparisons: input.comparisons,
    vector: args.vector,
    tiers: primary.tiers ?? [],
  };
  const call = await evaluatorJob(env, 'vector-score', payload);
  if (!call.ok) return { ok: false, error: call.error };
  const row: VectorScore = {
    id: args.id ?? `vs-${set.id}-${args.label.toLowerCase().replace(/\W+/g, '-')}-${Date.now().toString(36)}`,
    setId: set.id,
    label: args.label,
    mechanism: args.mechanism ?? '',
    submitter: args.submitter,
    vector: args.vector,
    vectorHash: sha256Canonical(args.vector),
    inputHash: sha256Canonical(payload),
    outputHash: call.response.outputHash,
    result: call.response.result as Record<string, unknown>,
    at: args.at ?? new Date().toISOString(),
  };
  return { ok: true, row };
}

export async function computeAndStoreComparisonResult(
  env: DbEnv, set: ComparisonSet, offlineResponse?: EvaluatorResponse,
): Promise<{ ok: true; result: ComparisonResult; vectorScores?: number } | { ok: false; error: string }> {
  const allRows = await listWhere<Comparison>(env.DB, 'comparison', "json_extract(json,'$.setId')=?", set.id);
  const partition = await partitionByEligibility(env.DB, set.jurorPolicy, allRows, (row) => row.juror);
  const rows = partition.eligibleRows;
  const input = comparisonInput(set, rows, partition.excluded);
  const payload = comparisonEvaluatorPayload(input);
  if (offlineResponse) {
    const expectedInputHash = sha256Canonical({ job: 'comparison-analysis', input: payload });
    if (offlineResponse.inputHash !== expectedInputHash)
      return { ok: false, error: `offline response no longer binds the current eligible input set (expected ${expectedInputHash})` };
  }
  const call = offlineResponse
    ? { ok: true as const, response: offlineResponse }
    : await evaluatorJob(env, 'comparison-analysis', payload, 20_000);
  const now = new Date().toISOString();
  if (!call.ok) {
    const failed: ComparisonSet = { ...set, state: 'computational-capacity-gap', closedAt: now };
    await ledgerAppendWith(env.DB, [
      { kind: 'comparison-set', id: set.id, obj: failed },
    ], {
      actor: 'api', kind: 'comparison.compute_unavailable',
      payload: { id: set.id, error: call.error },
    });
    return { ok: false, error: call.error };
  }
  const id = `cmpres-${set.id}`;
  const result: ComparisonResult = {
    id, setId: set.id,
    spec: 'springforth.comparison-result/v1',
    inputHash: sha256Canonical(input),
    outputHash: call.response.outputHash,
    input,
    result: call.response.result as Record<string, unknown>,
    sensitivity: {
      evaluatorInputHash: call.response.inputHash,
      evaluatorOutputHash: call.response.outputHash,
      dependencies: call.response.dependencies,
      lane: offlineResponse ? 'offline-cli' : 'service',
    },
    computedAt: now,
  };
  const next: ComparisonSet = {
    ...set, state: 'computed', closedAt: set.closedAt ?? now,
    resultInputHash: result.inputHash, resultOutputHash: result.outputHash,
  };
  const vectorWrites: { kind: string; id: string; obj: VectorScore }[] = [];
  const baselineErrors: { label: string; error: string }[] = [];
  let baselineSkipped: { label: string; reason: string }[] = [];
  const allocationData = set.roundId
    ? await getAllocationSnapshotData(env, 'funding-round', set.roundId)
    : null;
  const baselines = baselineVectorCandidates(set, allocationData);
  baselineSkipped = baselines.skipped;
  for (const candidate of baselines.candidates) {
    const scored = await buildVectorScoreRow(env, next, result, rows, {
      id: `vs-${set.id}-auto-${candidate.label.toLowerCase().replace(/\W+/g, '-')}`,
      label: candidate.label,
      mechanism: candidate.mechanism,
      submitter: 'system',
      vector: candidate.vector,
      at: now,
    });
    if (scored.ok) vectorWrites.push({ kind: 'vector-score', id: scored.row.id, obj: scored.row });
    else baselineErrors.push({ label: candidate.label, error: scored.error });
  }
  await ledgerAppendWith(env.DB, [
    { kind: 'comparison-result', id, obj: result },
    { kind: 'comparison-set', id: set.id, obj: next },
    ...vectorWrites,
  ], {
    actor: 'api', kind: 'comparison.closed',
    payload: {
      id: set.id,
      inputHash: result.inputHash,
      outputHash: result.outputHash,
      evaluator: call.response.evaluator,
      evaluatorLane: offlineResponse ? 'offline-cli' : 'service',
      automaticVectorScores: vectorWrites.length,
      automaticVectorScoreSkipped: baselineSkipped,
      automaticVectorScoreErrors: baselineErrors,
    },
  });
  return { ok: true, result, vectorScores: vectorWrites.length };
}

export function suggestNextComparison(set: ComparisonSet, rows: Comparison[]) {
  const keys = set.subjects.map((s) => s.key).sort();
  const degree = new Map(keys.map((k) => [k, 0]));
  const pairCounts = new Map<string, number>();
  const parent = new Map(keys.map((k) => [k, k]));
  const find = (x: string): string => {
    const p = parent.get(x)!;
    return p === x ? x : find(p);
  };
  const union = (a: string, b: string) => {
    const ra = find(a), rb = find(b);
    if (ra !== rb) parent.set(rb, ra);
  };
  for (const c of rows.filter((r) => r.setId === set.id)) {
    degree.set(c.a, (degree.get(c.a) ?? 0) + 1);
    degree.set(c.b, (degree.get(c.b) ?? 0) + 1);
    const pk = [c.a, c.b].sort().join('\u0000');
    pairCounts.set(pk, (pairCounts.get(pk) ?? 0) + 1);
    union(c.a, c.b);
  }
  const suggestions = [];
  for (let i = 0; i < keys.length; i++) {
    for (let j = i + 1; j < keys.length; j++) {
      const a = keys[i]!, b = keys[j]!;
      const pk = `${a}\u0000${b}`;
      const count = pairCounts.get(pk) ?? 0;
      const reasons: string[] = [];
      if (count === 0) reasons.push('no-direct-comparison');
      if ((degree.get(a) ?? 0) < 3 || (degree.get(b) ?? 0) < 3) reasons.push('low-degree');
      if (find(a) !== find(b)) reasons.push('bridge-evidence-regions');
      if (count >= 3 && reasons.length === 0) reasons.push('low-marginal-value-repeated-agreement');
      if (reasons.length)
        suggestions.push({ a, b, reasons, score: (count === 0 ? 100 : 0) + (find(a) !== find(b) ? 50 : 0) + (10 - Math.min(degree.get(a) ?? 0, degree.get(b) ?? 0, 10)) });
    }
  }
  return suggestions.sort((x, y) => y.score - x.score || x.a.localeCompare(y.a) || x.b.localeCompare(y.b)).slice(0, 10);
}

export async function scoreVector(
  env: DbEnv, set: ComparisonSet, body: Record<string, unknown>,
): Promise<{ ok: true; row: VectorScore } | { ok: false; error: string; status?: number }> {
  const result = await get<ComparisonResult>(env.DB, 'comparison-result', `cmpres-${set.id}`);
  if (!result) return { ok: false, error: 'comparison result not computed', status: 409 };
  const label = String(body.label ?? '');
  const vector = (body.vector ?? {}) as Record<string, unknown>;
  if (!label) return { ok: false, error: 'label required', status: 422 };
  const keys = new Set(set.subjects.map((s) => s.key));
  const clean: Record<string, number> = {};
  for (const [k, v] of Object.entries(vector)) {
    if (!keys.has(k)) return { ok: false, error: `unknown subject key ${k}`, status: 422 };
    const n = Number(v);
    if (!(n >= 0) || !Number.isFinite(n)) return { ok: false, error: 'vector weights must be non-negative numbers', status: 422 };
    clean[k] = n;
  }
  const comparisons = await listWhere<Comparison>(env.DB, 'comparison', "json_extract(json,'$.setId')=?", set.id);
  const scored = await buildVectorScoreRow(env, set, result, comparisons, {
    label,
    mechanism: String(body.mechanism ?? ''),
    submitter: body.submitter ? String(body.submitter) : undefined,
    vector: clean,
  });
  if (!scored.ok) return { ok: false, error: scored.error, status: 503 };
  await ledgerAppendWith(env.DB, [
    { kind: 'vector-score', id: scored.row.id, obj: scored.row },
  ], {
    actor: scored.row.submitter ?? 'api', kind: 'comparison.vector_scored',
    payload: { id: scored.row.id, setId: set.id, label, inputHash: scored.row.inputHash, outputHash: scored.row.outputHash },
  });
  return { ok: true, row: scored.row };
}
