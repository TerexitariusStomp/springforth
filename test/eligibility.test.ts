import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { D1Database } from '@cloudflare/workers-types';
import { ledgerAppend, put, get } from '../src/store.ts';
import { createEligibilityChecker, parseEligibilityPolicy } from '../src/eligibility.ts';
import { comparisonEvaluatorPayload, comparisonInput, computeAndStoreComparisonResult } from '../src/comparison.ts';
import { computeAndStoreForecastScores, freezeQuorumForecasts } from '../src/forecast.ts';
import { sha256Canonical } from '../src/canon.ts';
import type { Comparison, ComparisonSet, Forecast, ForecastQuestion, Possibility } from '../src/entities.ts';

function makeDb() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync('migrations/0001_schema.sql', 'utf8'));
  const prep = (sql: string, args: unknown[] = []): any => ({
    sql, args,
    bind: (...a: unknown[]) => prep(sql, a),
    run: async () => {
      const r = sqlite.prepare(sql).run(...(args as never[]));
      return { success: true, meta: { changes: Number(r.changes) } };
    },
    all: async () => ({ results: sqlite.prepare(sql).all(...(args as never[])) }),
    first: async () => sqlite.prepare(sql).get(...(args as never[])) ?? null,
  });
  return {
    prepare: (sql: string) => prep(sql),
    batch: async (stmts: { sql: string; args: unknown[] }[]) =>
      stmts.map((s) => {
        const stmt = sqlite.prepare(s.sql);
        if (/^\s*select/i.test(s.sql)) return { results: stmt.all(...(s.args as never[])) };
        const r = stmt.run(...(s.args as never[]));
        return { success: true, meta: { changes: Number(r.changes) }, results: [] };
      }),
    exec: async () => undefined,
  } as unknown as D1Database;
}

async function seedDb() {
  const DB = makeDb();
  await ledgerAppend(DB, 'test', 'seed', {});
  await put(DB, 'trust-epoch-data', 'te-000001', {
    id: 'te-000001', epoch: 1,
    edges: [], scores: [{ actor: 'trusted-juror', value: 10 }, { actor: 'weak-juror', value: 1 }],
  });
  return DB;
}

const subjects = [
  { key: 'a', kind: 'repo', label: 'A', aliases: [] },
  { key: 'b', kind: 'repo', label: 'B', aliases: [] },
];
const baseSet: ComparisonSet = {
  id: 'set-eligible', title: 'set', purpose: '', context: '', state: 'open',
  subjects, algorithm: 'partial-bt/v1', createdAt: '2026-01-01T00:00:00.000Z',
  jurorPolicy: { mode: 'allowlist', members: ['juror-a'], minValue: 1 },
};
const cmp = (id: string, juror: string): Comparison => ({
  id, setId: baseSet.id, juror, a: 'a', b: 'b', winner: 'a', magnitude: 1,
  rationale: '', note: '', at: `2026-01-0${id.endsWith('2') ? '2' : '1'}T00:00:00.000Z`,
});

describe('frozen eligibility policies', () => {
  it('validates policy shape without conflating eligibility with personhood', () => {
    expect(parseEligibilityPolicy({ mode: 'allowlist', members: ['a'] })).toMatchObject({ ok: true });
    expect(parseEligibilityPolicy({ mode: 'allowlist', members: [] })).toMatchObject({ ok: false });
    expect(parseEligibilityPolicy({ mode: 'trust-epoch', trustEpoch: 1, minValue: 5 })).toMatchObject({ ok: true });
    expect(parseEligibilityPolicy({ mode: 'trust-epoch' })).toMatchObject({ ok: false });
    expect(parseEligibilityPolicy({ mode: 'open', members: ['a'] })).toMatchObject({ ok: false });
  });

  it('uses exact allowlist membership and pinned trust-epoch scores', async () => {
    const DB = await seedDb();
    const check = createEligibilityChecker(DB);
    await expect(check({ mode: 'allowlist', members: ['juror-a'], minValue: 1 }, 'juror-a')).resolves.toMatchObject({ ok: true });
    await expect(check({ mode: 'allowlist', members: ['juror-a'], minValue: 1 }, 'Juror-A')).resolves.toMatchObject({ ok: false });
    await expect(check({ mode: 'trust-epoch', trustEpoch: 1, minValue: 5, members: [] }, 'trusted-juror')).resolves.toMatchObject({ ok: true });
    await expect(check({ mode: 'trust-epoch', trustEpoch: 1, minValue: 5, members: [] }, 'weak-juror')).resolves.toMatchObject({ ok: false });
    await expect(check({ mode: 'trust-epoch', trustEpoch: 99, minValue: 1, members: [] }, 'trusted-juror')).resolves.toMatchObject({ ok: false });
  });

  it('comparison computation excludes ineligible jurors and commits the exclusion evidence', async () => {
    const DB = await seedDb();
    const rows = [cmp('c1', 'juror-a'), cmp('c2', 'juror-b')];
    await put(DB, 'comparison-set', baseSet.id, baseSet);
    for (const row of rows) await put(DB, 'comparison', row.id, row);
    const excluded = [{ row: rows[1]!, actor: 'juror-b', reason: 'actor is not in the frozen eligibility allowlist' }];
    const input = comparisonInput(baseSet, [rows[0]!], excluded);
    const evaluatorResult = { algorithm: 'comparison-analysis/v1', primary: { tiers: [] } };
    const response = {
      evaluator: 'test-eval', job: 'comparison-analysis',
      inputHash: sha256Canonical({ job: 'comparison-analysis', input: comparisonEvaluatorPayload(input) }),
      outputHash: sha256Canonical(evaluatorResult),
      dependencies: {}, result: evaluatorResult,
    };
    const out = await computeAndStoreComparisonResult({ DB }, baseSet, response);
    expect(out).toMatchObject({ ok: true });
    if (!out.ok) return;
    expect((out.result.input.comparisons as unknown[]).length).toBe(1);
    expect((out.result.input.excludedComparisons as unknown[]).length).toBe(1);
    expect(((out.result.input.set as { jurorPolicy?: { mode?: string } }).jurorPolicy)?.mode).toBe('allowlist');
  });

  it('forecast scoring and quorum freezes honor predictor policy and expose scoring exclusions', async () => {
    const DB = await seedDb();
    const q: ForecastQuestion = {
      id: 'fq-eligible', possibilityId: 'poss-1', resolutionStatement: 'done',
      policyId: 'springforth.attested-completion/v1', cutoff: '2026-01-02T00:00:00.000Z',
      minAttesters: 1, disputeGraceHours: 0, state: 'open',
      createdAt: '2025-12-01T00:00:00.000Z',
      predictorPolicy: { mode: 'allowlist', members: ['predictor-a'], minValue: 1 },
    };
    const rows: Forecast[] = [
      { id: 'f1', questionId: q.id, possibilityId: q.possibilityId, surface: 'manual', source: '', predictor: 'predictor-a', probability: 0.8, filedAt: '2025-12-01T00:00:00.000Z' },
      { id: 'f2', questionId: q.id, possibilityId: q.possibilityId, surface: 'manual', source: '', predictor: 'predictor-b', probability: 0.2, filedAt: '2025-12-01T00:00:00.000Z' },
    ];
    await put(DB, 'forecast-question', q.id, q);
    for (const row of rows) await put(DB, 'forecast', row.id, row);
    const p: Possibility = {
      id: q.possibilityId, title: 'x', description: '', declarerId: 'declarer', minParticipants: 1,
      status: 'quorum', quorumAt: '2025-12-02T00:00:00.000Z', createdAt: '2025-11-01T00:00:00.000Z',
    };
    const frozen = await freezeQuorumForecasts({ DB }, { ...p, quorumAt: '2025-12-02T00:00:00.000Z' }, '2025-12-02T00:00:00.000Z');
    expect(frozen.frozen).toBe(1);
    expect(await get(DB, 'forecast-freeze', 'ff-fq-eligible-f1')).toBeTruthy();
    expect(await get(DB, 'forecast-freeze', 'ff-fq-eligible-f2')).toBeNull();
    await put(DB, 'forecast-question', q.id, {
      ...q, state: 'resolved',
      resolution: { outcome: 'yes', resolvedAt: '2026-01-03T00:00:00.000Z', positiveAttesters: [], negativeAttesters: [], openDisputeIds: [], basisHash: 'x' },
    });

    let captured: any = null;
    vi.stubGlobal('fetch', async (_url: any, init: any) => {
      captured = JSON.parse(init.body);
      return new Response(JSON.stringify({
        evaluator: 'test-eval', job: 'forecast-score', inputHash: 'in', outputHash: 'out', dependencies: {}, result: { algorithm: 'forecast-score/v1' },
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    });
    const scored = await computeAndStoreForecastScores({ DB, EVALUATOR_URL: 'https://evaluator.test' });
    expect(scored).toMatchObject({ ok: true });
    expect(captured.input.forecasts.map((f: any) => f.id)).toEqual(['f1']);
    expect(captured.input.excludedForecasts).toHaveLength(1);
    expect(captured.input.questions[0].predictorPolicy.mode).toBe('allowlist');
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});
