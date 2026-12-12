import type { D1Database } from '@cloudflare/workers-types';
import {
  Attestation, Dispute, Forecast, ForecastFreeze, ForecastQuestion, ForecastScore,
  ImpactClaim, Participation, Possibility,
} from './entities.ts';
import { countsForQuorum } from './coordination.ts';
import { canonicalJson, sha256Canonical } from './canon.ts';
import { evaluatorJob, type EvaluatorEnv } from './evaluator.ts';
import { get, ledgerAppendWith, list, listWhere } from './store.js';
import { createEligibilityChecker } from './eligibility.ts';

type DbEnv = { DB: D1Database } & EvaluatorEnv;

const keyOf = (f: Pick<Forecast, 'surface' | 'source' | 'predictor'>) =>
  `${f.surface}\u0000${f.source}\u0000${f.predictor}`;

function evaluationVerdict(att: Attestation): 'positive' | 'negative' | 'neutral' | null {
  if (att.schemaRef !== 'springforth.evaluation.v1') return null;
  try {
    const payload = JSON.parse(att.payload) as { values?: { verdict?: number } };
    if (payload.values?.verdict === 1) return 'positive';
    if (payload.values?.verdict === 2) return 'negative';
    if (payload.values?.verdict === 0) return 'neutral';
  } catch { /* malformed payload is not evidence */ }
  return null;
}

export function latestForecastsAt(forecasts: Forecast[], questionId: string, at: string) {
  const latest = new Map<string, Forecast>();
  for (const f of forecasts
    .filter((x) => x.questionId === questionId && x.filedAt <= at)
    .sort((a, b) => a.filedAt.localeCompare(b.filedAt) || a.id.localeCompare(b.id)))
    latest.set(keyOf(f), f);
  return [...latest.values()].sort((a, b) => keyOf(a).localeCompare(keyOf(b)));
}

// Immutable quorum-time forecast freeze. Once written, later imported or
// backfilled forecasts cannot rewrite the probability that was visible at
// commitment formation — the anti-retroactive-calibration property.
export async function freezeQuorumForecasts(
  env: DbEnv, possibility: Possibility, quorumAt: string,
): Promise<{ frozen: number; skipped?: string }> {
  const [questions, forecasts] = await Promise.all([
    listWhere<ForecastQuestion>(env.DB, 'forecast-question', "json_extract(json,'$.possibilityId')=?", possibility.id),
    listWhere<Forecast>(env.DB, 'forecast', "json_extract(json,'$.possibilityId')=?", possibility.id),
  ]);
  const writes: { kind: string; id: string; obj: ForecastFreeze }[] = [];
  const eligibility = createEligibilityChecker(env.DB);
  for (const q of questions.filter((q) => q.state === 'open')) {
    for (const f of latestForecastsAt(forecasts, q.id, quorumAt)) {
      const decision = await eligibility(q.predictorPolicy, f.predictor);
      if (!decision.ok) continue;
      const id = `ff-${q.id}-${f.id}`;
      if (await get(env.DB, 'forecast-freeze', id)) continue;
      writes.push({
        kind: 'forecast-freeze', id,
        obj: {
          id, questionId: q.id, forecastId: f.id, possibilityId: possibility.id,
          surface: f.surface, source: f.source, predictor: f.predictor,
          probability: f.probability, filedAt: f.filedAt,
          frozenAt: new Date().toISOString(), quorumAt,
        },
      });
    }
  }
  if (!writes.length) return { frozen: 0, skipped: questions.length ? 'no pre-quorum forecasts' : 'no forecast questions' };
  await ledgerAppendWith(env.DB, writes, {
    actor: 'system', kind: 'forecast.frozen',
    payload: { possibilityId: possibility.id, quorumAt, frozen: writes.length },
  });
  return { frozen: writes.length };
}

export function resolveQuestionOutcome(input: {
  question: ForecastQuestion;
  possibility: Possibility;
  participations: Participation[];
  claims: ImpactClaim[];
  attestations: Attestation[];
  disputes: Dispute[];
  now: string;
}) {
  const { question: q, possibility: p } = input;
  const graceMs = q.disputeGraceHours * 3_600_000;
  const evidenceBoundaryMs = Date.parse(q.cutoff) + graceMs;
  if (Date.parse(input.now) < evidenceBoundaryMs)
    return { outcome: 'unavailable' as const, reason: 'cutoff+dispute grace has not elapsed' };
  // Resolution is a deterministic function of the ledger at the evidence
  // boundary, not of whenever a cron worker happened to run later. Rows first
  // filed after the boundary may exist on the ledger, but they belong to a
  // dispute/amendment process rather than v1 resolution.
  const evidenceBoundary = new Date(evidenceBoundaryMs).toISOString();
  const claimIds = new Set(input.claims.filter((c) => c.possibilityId === p.id).map((c) => c.id));
  const relevantAtts = input.attestations.filter((a) =>
    a.claimId && claimIds.has(a.claimId) && a.at <= evidenceBoundary);
  const openAtBoundary = (d: Dispute) => {
    const closedAtBoundary = d.state !== 'open' && d.resolvedAt != null && d.resolvedAt <= evidenceBoundary;
    return d.at <= evidenceBoundary && !closedAtBoundary;
  };
  const openDisputeIds = input.disputes
    .filter((d) => openAtBoundary(d) && (
      (d.targetKind === 'claim' && claimIds.has(d.targetId))
      || (d.targetKind === 'attestation' && relevantAtts.some((a) => a.id === d.targetId))
    )).map((d) => d.id).sort();
  const participants = new Set([
    p.declarerId,
    ...input.participations.filter((x) => x.possibilityId === p.id && countsForQuorum(x)).map((x) => x.actor),
  ]);
  // One current verdict per independent attester. Attestation rows are
  // append-only, so a correction is another row rather than an edit; counting
  // every historical row would let one person occupy both sides of the vote.
  // Rows are processed in deterministic time/id order and the latest verdict
  // (including neutral) supersedes earlier rows from the same attester.
  const latestVerdicts = new Map<string, { verdict: 'positive' | 'negative' | 'neutral'; id: string; at: string }>();
  for (const a of relevantAtts.sort((x, y) => x.at.localeCompare(y.at) || x.id.localeCompare(y.id))) {
    if (participants.has(a.attester)) continue;
    const verdict = evaluationVerdict(a);
    if (verdict) latestVerdicts.set(a.attester, { verdict, id: a.id, at: a.at });
  }
  const positive = new Set([...latestVerdicts].filter(([, v]) => v.verdict === 'positive').map(([attester]) => attester));
  const negative = new Set([...latestVerdicts].filter(([, v]) => v.verdict === 'negative').map(([attester]) => attester));
  const countedAttestations = [...latestVerdicts]
    .map(([attester, v]) => ({ attester, verdict: v.verdict, attestationId: v.id, at: v.at }))
    .sort((a, b) => a.attester.localeCompare(b.attester));
  const completionAt = p.report?.at ?? (p.status === 'completed' ? p.timeEnd : undefined);
  const completedByCutoff = completionAt != null && Date.parse(completionAt) <= Date.parse(q.cutoff);
  const basis = {
    questionId: q.id,
    possibilityId: p.id,
    cutoff: q.cutoff,
    evidenceBoundary,
    completionAt: completionAt ?? null,
    positiveAttesters: [...positive].sort(),
    negativeAttesters: [...negative].sort(),
    countedAttestations,
    openDisputeIds,
    policyId: q.policyId,
  };
  const basisHash = sha256Canonical(basis);
  if (openDisputeIds.length)
    return { outcome: 'invalid' as const, basis, basisHash, completionAt, positive, negative, openDisputeIds };
  const yes = completedByCutoff && positive.size >= q.minAttesters && positive.size > negative.size;
  return { outcome: yes ? 'yes' as const : 'no' as const, basis, basisHash, completionAt, positive, negative, openDisputeIds };
}

// Bounded resolution pass — suitable for cron/ambient invocation. Each
// question writes resolution + provenance event atomically.
export async function resolveForecastQuestions(
  env: DbEnv, opts: { limit?: number; now?: string } = {},
): Promise<{ scanned: number; resolved: number; invalid: number; pending: number }> {
  const now = opts.now ?? new Date().toISOString();
  const open = await listWhere<ForecastQuestion>(env.DB, 'forecast-question', "json_extract(json,'$.state')='open'");
  const due = open.filter((q) => Date.parse(now) >= Date.parse(q.cutoff) + q.disputeGraceHours * 3_600_000)
    .sort((a, b) => a.cutoff.localeCompare(b.cutoff) || a.id.localeCompare(b.id))
    .slice(0, opts.limit ?? 10);
  let resolved = 0, invalid = 0;
  for (const q of due) {
    const [p, parts, claims, atts, disputes] = await Promise.all([
      get<Possibility>(env.DB, 'possibility', q.possibilityId),
      listWhere<Participation>(env.DB, 'participation', "json_extract(json,'$.possibilityId')=?", q.possibilityId),
      listWhere<ImpactClaim>(env.DB, 'claim', "json_extract(json,'$.possibilityId')=?", q.possibilityId),
      list<Attestation>(env.DB, 'attestation'),
      list<Dispute>(env.DB, 'dispute'),
    ]);
    if (!p) continue;
    const outcome = resolveQuestionOutcome({ question: q, possibility: p, participations: parts, claims, attestations: atts, disputes, now });
    if (outcome.outcome === 'unavailable') continue;
    const resolution = {
      outcome: outcome.outcome,
      resolvedAt: now,
      completionAt: outcome.completionAt,
      positiveAttesters: [...outcome.positive].sort(),
      negativeAttesters: [...outcome.negative].sort(),
      openDisputeIds: outcome.openDisputeIds,
      basisHash: outcome.basisHash,
    };
    const next: ForecastQuestion = {
      ...q,
      state: outcome.outcome === 'invalid' ? 'invalid' : 'resolved',
      resolution,
    };
    await ledgerAppendWith(env.DB, [
      { kind: 'forecast-question', id: q.id, obj: next },
    ], {
      actor: 'system', kind: 'forecast.resolved',
      payload: { questionId: q.id, possibilityId: q.possibilityId, outcome: outcome.outcome, basisHash: outcome.basisHash },
      at: now,
    });
    if (outcome.outcome === 'invalid') invalid++; else resolved++;
  }
  return { scanned: due.length, resolved, invalid, pending: open.length - due.length };
}

// Evaluator-backed scoring. The Worker deliberately does not maintain a
// second numerical implementation; without the evaluator lane the score is
// unavailable rather than approximated differently.
export async function computeAndStoreForecastScores(env: DbEnv) {
  const [questions, forecasts] = await Promise.all([
    list<ForecastQuestion>(env.DB, 'forecast-question'),
    list<Forecast>(env.DB, 'forecast'),
  ]);
  const questionById = new Map(questions.map((q) => [q.id, q]));
  const eligibility = createEligibilityChecker(env.DB);
  const eligibleForecasts: Forecast[] = [];
  const excludedForecasts: Record<string, unknown>[] = [];
  for (const f of [...forecasts].sort((a, b) => a.id.localeCompare(b.id))) {
    const q = questionById.get(f.questionId);
    if (!q) {
      excludedForecasts.push({ id: f.id, questionId: f.questionId, predictor: f.predictor, reason: 'forecast question is unavailable' });
      continue;
    }
    const decision = await eligibility(q.predictorPolicy, f.predictor);
    if (decision.ok) eligibleForecasts.push(f);
    else excludedForecasts.push({ id: f.id, questionId: f.questionId, predictor: f.predictor, reason: decision.reason });
  }
  const input = {
    questions: questions.map((q) => ({
      id: q.id, cutoff: q.cutoff, resolution: q.resolution ?? null,
      predictorPolicy: q.predictorPolicy ?? null,
    })),
    forecasts: eligibleForecasts.map((f) => ({
      id: f.id, questionId: f.questionId, surface: f.surface, source: f.source,
      predictor: f.predictor, probability: f.probability, filedAt: f.filedAt,
      liquidity: f.liquidity ?? null, volume: f.volume ?? null,
      uniqueTraders: f.uniqueTraders ?? null, spread: f.spread ?? null, depth: f.depth ?? null,
    })),
    ...(excludedForecasts.length ? { excludedForecasts } : {}),
  };
  const call = await evaluatorJob(env, 'forecast-score', input);
  if (!call.ok) return { ok: false as const, error: call.error };
  const row: ForecastScore = {
    id: 'latest',
    spec: 'springforth.forecast-score/v1',
    inputHash: sha256Canonical(input),
    outputHash: call.response.outputHash,
    result: call.response.result as Record<string, unknown>,
    computedAt: new Date().toISOString(),
  };
  await ledgerAppendWith(env.DB, [
    { kind: 'forecast-score', id: row.id, obj: row },
  ], {
    actor: 'system', kind: 'forecast.scored',
    payload: { inputHash: row.inputHash, outputHash: row.outputHash, evaluator: call.response.evaluator },
  });
  return { ok: true as const, score: row, evaluator: call.response };
}
