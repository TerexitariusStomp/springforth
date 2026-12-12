import { describe, expect, it } from 'vitest';
import { latestForecastsAt, resolveQuestionOutcome } from '../src/forecast.ts';
import type { Attestation, Forecast, ForecastQuestion, ImpactClaim, Participation, Possibility } from '../src/entities.ts';
import { evaluationPayload } from '../src/attest.ts';

const p: Possibility = {
  id: 'poss-1', title: 'x', description: '', declarerId: 'declarer',
  minParticipants: 1, status: 'completed', timeEnd: '2026-01-01T00:00:00.000Z',
  report: { summary: 'done', evidence: 'e', learnings: '', at: '2026-01-01T12:00:00.000Z' },
  createdAt: '2025-12-01T00:00:00.000Z',
};
const q: ForecastQuestion = {
  id: 'fq-1', possibilityId: p.id, resolutionStatement: 'completed',
  policyId: 'springforth.attested-completion/v1', cutoff: '2026-01-02T00:00:00.000Z',
  minAttesters: 3, disputeGraceHours: 72, state: 'open', createdAt: '2025-12-01T00:00:00.000Z',
};
const claim: ImpactClaim = {
  id: 'claim-1', possibilityId: p.id, nodeIds: [], workScope: 'x', timeframe: {},
  contributors: [], oracleCheckIds: [], appreciationIds: [], artifactRefs: [],
  state: 'attested', createdAt: '2026-01-01T13:00:00.000Z',
};
const att = (id: string, attester: string, verdict: 'positive' | 'neutral' | 'negative'): Attestation => ({
  id, claimId: claim.id, attester, schemaRef: 'springforth.evaluation.v1',
  payload: JSON.stringify(evaluationPayload({ claim, verdict })),
  at: '2026-01-01T14:00:00.000Z',
});
const parts: Participation[] = [
  { id: 'part-1', possibilityId: p.id, actor: 'participant', at: '2025-12-02T00:00:00.000Z' },
];
const base = {
  question: q, possibility: p, participations: parts, claims: [claim],
  disputes: [], now: '2026-01-06T00:00:00.000Z',
};

describe('attested-completion forecast resolution', () => {
  it('resolves yes with enough distinct independent positive attestations', () => {
    const r = resolveQuestionOutcome({
      ...base,
      attestations: [att('a1', 'u1', 'positive'), att('a2', 'u2', 'positive'), att('a3', 'u3', 'positive')],
    });
    expect(r.outcome).toBe('yes');
  });

  it('excludes declarer and committed participants', () => {
    const r = resolveQuestionOutcome({
      ...base,
      attestations: [att('a1', 'declarer', 'positive'), att('a2', 'participant', 'positive'), att('a3', 'u3', 'positive')],
    });
    expect(r.outcome).toBe('no');
  });

  it('uses only each attester\'s latest verdict when attestations conflict', () => {
    const changed = { ...att('a2', 'u1', 'negative'), at: '2026-01-01T15:00:00.000Z' };
    const r = resolveQuestionOutcome({
      ...base,
      attestations: [att('a1', 'u1', 'positive'), changed, att('a3', 'u2', 'positive'), att('a4', 'u3', 'positive')],
    });
    expect(r.outcome).toBe('no');
    if (r.outcome === 'unavailable') throw new Error('resolution unexpectedly unavailable');
    expect(r.positive.has('u1')).toBe(false);
    expect(r.negative.has('u1')).toBe(true);
  });

  it('requires positives to exceed negatives', () => {
    const r = resolveQuestionOutcome({
      ...base,
      attestations: [
        att('a1', 'u1', 'positive'), att('a2', 'u2', 'positive'), att('a3', 'u3', 'positive'),
        att('a4', 'u4', 'negative'), att('a5', 'u5', 'negative'), att('a6', 'u6', 'negative'),
      ],
    });
    expect(r.outcome).toBe('no');
  });

  it('does not count attestations first filed after the cutoff+grace evidence boundary', () => {
    const late = (id: string, attester: string) => ({
      ...att(id, attester, 'positive'), at: '2026-01-05T01:00:00.000Z',
    });
    const r = resolveQuestionOutcome({
      ...base,
      attestations: [late('a1', 'u1'), late('a2', 'u2'), late('a3', 'u3')],
    });
    expect(r.outcome).toBe('no');
  });

  it('open mapped disputes invalidate resolution', () => {
    const r = resolveQuestionOutcome({
      ...base,
      attestations: [att('a1', 'u1', 'positive'), att('a2', 'u2', 'positive'), att('a3', 'u3', 'positive')],
      disputes: [{ id: 'disp-1', targetKind: 'claim', targetId: claim.id, by: 'u9', reason: 'contested', state: 'open', at: '2026-01-02T00:00:00.000Z' }],
    });
    expect(r.outcome).toBe('invalid');
  });

  it('treats a dispute resolved only after the evidence boundary as open at the boundary', () => {
    const r = resolveQuestionOutcome({
      ...base,
      attestations: [att('a1', 'u1', 'positive'), att('a2', 'u2', 'positive'), att('a3', 'u3', 'positive')],
      disputes: [{
        id: 'disp-late-resolution', targetKind: 'claim', targetId: claim.id, by: 'u9', reason: 'contested',
        state: 'resolved', at: '2026-01-03T00:00:00.000Z', resolvedAt: '2026-01-05T01:00:00.000Z',
      }],
    });
    expect(r.outcome).toBe('invalid');
  });

  it('resolution is unavailable before cutoff plus grace', () => {
    const r = resolveQuestionOutcome({ ...base, now: '2026-01-03T00:00:00.000Z', attestations: [] });
    expect(r.outcome).toBe('unavailable');
  });
});

describe('quorum freeze selection', () => {
  it('uses the latest ledgered forecast per surface/source/predictor before quorum', () => {
    const rows: Forecast[] = [
      { id: 'f1', questionId: q.id, possibilityId: p.id, surface: 'manual', source: '', predictor: 'u', probability: 0.2, filedAt: '2025-12-01T00:00:00.000Z' },
      { id: 'f2', questionId: q.id, possibilityId: p.id, surface: 'manual', source: '', predictor: 'u', probability: 0.7, filedAt: '2025-12-02T00:00:00.000Z' },
      { id: 'f3', questionId: q.id, possibilityId: p.id, surface: 'manual', source: '', predictor: 'u', probability: 0.9, filedAt: '2025-12-04T00:00:00.000Z' },
    ];
    expect(latestForecastsAt(rows, q.id, '2025-12-03T00:00:00.000Z').map((f) => f.id)).toEqual(['f2']);
  });
});
