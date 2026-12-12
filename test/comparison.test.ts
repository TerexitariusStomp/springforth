import { describe, expect, it } from 'vitest';
import { baselineVectorCandidates, comparisonEvaluatorPayload, comparisonInput, suggestNextComparison, validateComparisonJudgment, validateOfflineComparisonResponse, verifyComparisonResult } from '../src/comparison.ts';
import { sha256Canonical, canonicalJson } from '../src/canon.ts';
import type { Comparison, ComparisonResult, ComparisonSet } from '../src/entities.ts';

const set: ComparisonSet = {
  id: 'set-1', title: 'repos', purpose: '', context: '', state: 'open',
  subjects: [
    { key: 'a', kind: 'repo', label: 'A', aliases: ['org/A'] },
    { key: 'b', kind: 'repo', label: 'B', aliases: [] },
    { key: 'c', kind: 'repo', label: 'C', aliases: [] },
  ],
  algorithm: 'partial-bt/v1', createdAt: '2026-01-01T00:00:00.000Z',
};

describe('comparison judgment validation', () => {
  it('accepts direction and tie judgments on registry keys', () => {
    expect(validateComparisonJudgment(set, { juror: 'j', a: 'a', b: 'b', winner: 'a', magnitude: 2 })).toMatchObject({ ok: true });
    expect(validateComparisonJudgment(set, { juror: 'j', a: 'a', b: 'b', winner: 'a', magnitude: 1 })).toMatchObject({ ok: true });
    expect(validateComparisonJudgment(set, { juror: 'j', a: 'a', b: 'b', magnitude: 1 })).toMatchObject({ ok: true });
    expect(validateComparisonJudgment(set, { juror: 'j', a: 'a', b: 'b', magnitude: 2 })).toMatchObject({ ok: false });
  });
  it('rejects aliases because judgments must use frozen keys', () => {
    const r = validateComparisonJudgment(set, { juror: 'j', a: 'org/A', b: 'b' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('registry keys');
  });
  it('requires rationale for magnitudes above 10', () => {
    const r = validateComparisonJudgment(set, { juror: 'j', a: 'a', b: 'b', winner: 'a', magnitude: 100 });
    expect(r.ok).toBe(false);
  });
});

describe('comparison input and next-pair heuristic', () => {
  it('canonical input freezes sorted registry keys and comparison rows', () => {
    const rows: Comparison[] = [
      { id: 'x', setId: set.id, juror: 'j', a: 'b', b: 'a', winner: 'a', magnitude: 2, rationale: '', note: '', at: '2026-01-01T00:00:00.000Z' },
    ];
    const input = comparisonInput(set, rows);
    expect(input.subjects.map((s) => s.key)).toEqual(['a', 'b', 'c']);
    expect(input.comparisons[0]).toMatchObject({ id: 'x', winner: 'a' });
  });
  it('suggests uncompared low-degree pairs with reason codes', () => {
    const rows: Comparison[] = [
      { id: 'x', setId: set.id, juror: 'j', a: 'a', b: 'b', winner: 'a', magnitude: 2, rationale: '', note: '', at: '2026-01-01T00:00:00.000Z' },
    ];
    const suggestions = suggestNextComparison(set, rows);
    expect(suggestions[0]).toMatchObject({ a: 'a', b: 'c' });
    expect(suggestions[0]!.reasons).toContain('no-direct-comparison');
  });
});

describe('automatic vector baselines', () => {
  it('maps exact frozen subject identifiers without fuzzy matching', () => {
    const linked: ComparisonSet = {
      ...set,
      roundId: 'round-1',
      subjects: set.subjects.map((s) => ({ ...s, internalId: `need-${s.key}` })),
    };
    const rows = [
      { needNodeId: 'need-a', weight: 4, match: 40 },
      { needNodeId: 'need-b', weight: 1, match: 10 },
      { needNodeId: 'need-c', weight: 0, match: 0 },
    ];
    const out = baselineVectorCandidates(linked, {
      input: { round: { eligibleNeedIds: ['need-a', 'need-b', 'need-c'], matchingMode: 'lr' } },
      output: { rows },
      counterfactuals: {
        mechanisms: {
          direct: { rows },
          lr: { rows },
          'legacy-pairwise': { rows },
          pairwise2: { rows },
          coqf: { unavailable: 'no groups' },
        },
      },
    });
    const labels = out.candidates.map((x) => x.label);
    expect(labels).toEqual(expect.arrayContaining(['uniform', 'actual-lr', 'direct-donations', 'standard-lr-qf', 'legacy-pairwise', 'pairwise2']));
    expect(labels).not.toContain('coqf');
    const actual = out.candidates.find((x) => x.label === 'actual-lr');
    expect(actual?.vector).toEqual({ a: 4, b: 1, c: 0 });
    expect(actual?.mappedSubjects).toBe(3);
  });

  it('keeps uniform while skipping allocation vectors when subjects do not map', () => {
    const linked: ComparisonSet = { ...set, roundId: 'round-1' };
    const out = baselineVectorCandidates(linked, {
      input: { round: { eligibleNeedIds: ['need-x'], matchingMode: 'lr' } },
      output: { rows: [{ needNodeId: 'need-x', weight: 4, match: 40 }] },
      counterfactuals: { mechanisms: {} },
    });
    expect(out.candidates).toHaveLength(1);
    expect(out.candidates[0]!.label).toBe('uniform');
    expect(out.skipped.some((x) => x.reason.includes('no registry subjects'))).toBe(true);
  });
});

describe('offline comparison lane', () => {
  it('accepts only evaluator responses bound to the exact canonical input and result hash', async () => {
    const rows: Comparison[] = [
      { id: 'x', setId: set.id, juror: 'j', a: 'a', b: 'b', winner: 'a', magnitude: 2, rationale: '', note: '', at: '2026-01-01T00:00:00.000Z' },
    ];
    const input = comparisonInput(set, rows);
    const payload = comparisonEvaluatorPayload(input);
    const result = { algorithm: 'comparison-analysis/v1', primary: { tiers: [] } };
    const response = {
      evaluator: 'test-eval', job: 'comparison-analysis',
      inputHash: sha256Canonical({ job: 'comparison-analysis', input: payload }),
      outputHash: sha256Canonical(result),
      dependencies: {}, result,
    };
    expect(validateOfflineComparisonResponse(set, rows, response)).toMatchObject({ ok: true });
    expect(validateOfflineComparisonResponse(set, rows, { ...response, inputHash: '0'.repeat(64) })).toMatchObject({ ok: false });
    expect(validateOfflineComparisonResponse(set, rows, { ...response, result: { ...result, extra: 1 } })).toMatchObject({ ok: false });
  });

  it('offline script payload serialization matches the service input exactly', async () => {
    // @ts-expect-error plain-node CLI script has no generated declaration file
    const script = await import('../scripts/comparison-offline.mjs');
    const doc = {
      ...set,
      comparisons: [
        { id: 'x', setId: set.id, juror: 'j', a: 'a', b: 'b', winner: 'a', magnitude: 2, rationale: '', note: '', at: '2026-01-01T00:00:00.000Z' },
      ],
    };
    expect(canonicalJson(script.buildComparisonPayload(doc)))
      .toBe(canonicalJson(comparisonEvaluatorPayload(comparisonInput(set, doc.comparisons as Comparison[]))));
  });
});

describe('comparison result verification', () => {
  it('checks canonical input/output hashes, evaluator binding, and ledger acceptance', () => {
    const rows: Comparison[] = [
      { id: 'x', setId: set.id, juror: 'j', a: 'a', b: 'b', winner: 'a', magnitude: 2, rationale: '', note: '', at: '2026-01-01T00:00:00.000Z' },
    ];
    const input = comparisonInput(set, rows);
    const payload = comparisonEvaluatorPayload(input);
    const evaluatorResult = { algorithm: 'comparison-analysis/v1', primary: { tiers: [] } };
    const result: ComparisonResult = {
      id: `cmpres-${set.id}`, setId: set.id,
      spec: 'springforth.comparison-result/v1',
      inputHash: sha256Canonical(input),
      outputHash: sha256Canonical(evaluatorResult),
      input,
      result: evaluatorResult,
      sensitivity: {
        evaluatorInputHash: sha256Canonical({ job: 'comparison-analysis', input: payload }),
        evaluatorOutputHash: sha256Canonical(evaluatorResult),
      },
      computedAt: '2026-01-01T00:00:00.000Z',
    };
    const accepted: ComparisonSet = {
      ...set, state: 'computed',
      resultInputHash: result.inputHash,
      resultOutputHash: result.outputHash,
    };
    expect(verifyComparisonResult(accepted, result)).toMatchObject({ ok: true });
    expect(verifyComparisonResult(accepted, { ...result, result: { ...evaluatorResult, extra: 1 } })).toMatchObject({ ok: false });
    expect(verifyComparisonResult(set, result)).toMatchObject({ ok: false });
  });
});
