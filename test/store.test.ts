import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { D1Database } from '@cloudflare/workers-types';
import { listWhereBatch, put } from '../src/store.ts';
import { loadMetrics } from '../src/views.ts';

function makeDb(counts = { batch: 0, all: 0, first: 0 }) {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync('migrations/0001_schema.sql', 'utf8'));
  const prep = (sql: string, args: unknown[] = []) => ({
    sql, args,
    bind: (...a: unknown[]) => prep(sql, a),
    run: async () => {
      const r = sqlite.prepare(sql).run(...(args as never[]));
      return { success: true, meta: { changes: Number(r.changes) } };
    },
    all: async () => {
      counts.all++;
      return { results: sqlite.prepare(sql).all(...(args as never[])) };
    },
    first: async () => {
      counts.first++;
      return sqlite.prepare(sql).get(...(args as never[])) ?? null;
    },
  });
  return {
    prepare: (sql: string) => prep(sql),
    batch: async (stmts: { sql: string; args: unknown[] }[]) => {
      counts.batch++;
      return stmts.map((s) => {
        const stmt = sqlite.prepare(s.sql);
        if (/^\s*select/i.test(s.sql)) return { results: stmt.all(...(s.args as never[])) };
        const r = stmt.run(...(s.args as never[]));
        return { success: true, meta: { changes: Number(r.changes) }, results: [] };
      });
    },
    exec: async () => undefined,
  } as unknown as D1Database;
}

describe('batched entity reads', () => {
  it('returns independent kinds and filtered reads in order', async () => {
    const DB = makeDb();
    await put(DB, 'possibility', 'p1', { id: 'p1', source: 'x' });
    await put(DB, 'possibility', 'p2', { id: 'p2', source: 'clc' });
    await put(DB, 'claim', 'c1', { id: 'c1' });
    const rows = await listWhereBatch(DB, [
      { kind: 'claim' },
      { kind: 'possibility', where: "json_extract(json,'$.source')='clc'" },
    ]);
    expect(rows).toEqual([[{ id: 'c1' }], [{ id: 'p2', source: 'clc' }]]);
  });

  it('keeps the metrics read fan-in bounded for proxied D1', async () => {
    const counts = { batch: 0, all: 0, first: 0 };
    const DB = makeDb(counts);
    for (let i = 0; i < 10; i++) {
      await put(DB, 'round', `round-${i}`, {
        id: `round-${i}`, title: `round ${i}`, description: '', sponsorIds: [],
        matchingFund: { amount: 100, currency: 'USD' },
        eligibleNeedIds: [`need-${i}`],
        opensAt: '2026-01-01T00:00:00.000Z', closesAt: '2026-01-31T00:00:00.000Z',
        state: 'open', matchingMode: 'lr', conviction: false,
        acceptedTokens: {}, endowment: false,
      });
    }
    const metrics = await loadMetrics({ DB } as never);
    expect(metrics.possibilities).toBe(0);
    // The /impact regression was not row volume; it was one HTTP subrequest
    // per logical read through the D1 proxy. Empty or populated, the three
    // independent read groups must stay batch-bounded even with ten open
    // rounds — never one round-trip per entity kind or per round. The one
    // direct read is SQL counting the voucher mirror instead of parsing it.
    expect(counts.batch).toBeLessThanOrEqual(5);
    expect(counts.all + counts.first).toBeLessThanOrEqual(1);
  });
});
