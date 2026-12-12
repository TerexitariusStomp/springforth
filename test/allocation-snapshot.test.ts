import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { D1Database } from '@cloudflare/workers-types';
import { put, get, ledgerAppend } from '../src/store.ts';
import {
  buildFundingComputation, freezeFundingAllocation, freezeRetroAllocation, frozenFundingRows,
  frozenFundingRowsForRounds,
  hashesMatch, verifyFundingSnapshot, verifyRetroSnapshot,
} from '../src/allocation.ts';
import { canonicalJson, sha256Canonical } from '../src/canon.ts';
import type { Donation, FundingRound, RetroRound } from '../src/entities.ts';

function makeDb() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync('migrations/0001_schema.sql', 'utf8'));
  const prep = (sql: string, args: unknown[] = []) => ({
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

const round: FundingRound = {
  id: 'round-test', title: 'test', description: '', sponsorIds: [],
  matchingFund: { amount: 100, currency: 'USD' },
  eligibleNeedIds: ['need-a', 'need-b'],
  opensAt: '2026-01-01T00:00:00.000Z',
  closesAt: '2026-01-31T00:00:00.000Z',
  state: 'open', matchingMode: 'lr', conviction: false,
  acceptedTokens: {}, endowment: false,
};

const donations: Donation[] = [
  { id: 'd2', roundId: round.id, needNodeId: 'need-a', donor: 'bob', amount: 4, currency: 'USD', settlement: 'settled', at: '2026-01-02T00:00:00.000Z' },
  { id: 'd1', roundId: round.id, needNodeId: 'need-a', donor: 'alice', amount: 4, currency: 'USD', settlement: 'settled', at: '2026-01-01T00:00:00.000Z' },
  { id: 'd3', roundId: round.id, needNodeId: 'need-b', donor: 'carol', amount: 1, currency: 'USD', settlement: 'settled', at: '2026-01-03T00:00:00.000Z' },
];

async function seed() {
  const DB = makeDb();
  await ledgerAppend(DB, 'test', 'seed', {});
  await put(DB, 'round', round.id, round);
  for (const d of donations) await put(DB, 'donation', d.id, d);
  await put(DB, 'gov-param', 'qf.capPct', {
    id: 'qf.capPct', value: '0.6', setBy: 'test', updatedAt: new Date().toISOString(),
  });
  return { DB };
}

describe('canonical allocation snapshots', () => {
  it('canonical JSON is key-order stable', () => {
    const a = { b: 1, a: { z: [true, null], y: 2.5 } };
    const b = { a: { y: 2.5, z: [true, null] }, b: 1 };
    expect(canonicalJson(a)).toBe(canonicalJson(b));
    expect(sha256Canonical(a)).toBe(sha256Canonical(b));
  });

  it('wires qf.capPct through the shared input path', async () => {
    const { DB } = await seed();
    const c = await buildFundingComputation({ DB }, round, donations);
    const rows = Object.fromEntries(c.rows.map((r) => [r.needNodeId, r]));
    expect(c.params.capPct).toBe(0.6);
    expect(rows['need-a']!.match).toBe(60);
    expect(rows['need-b']!.match).toBe(40);
  });

  it('freezes round, journal, data package, and ledger acceptance atomically', async () => {
    const { DB } = await seed();
    const frozen = await freezeFundingAllocation({ DB }, round);
    expect(frozen.created).toBe(true);
    expect(frozen.snapshot.inputHash).toBe(sha256Canonical(frozen.data.input));
    expect(hashesMatch(frozen.snapshot, frozen.data).output).toBe(true);
    const storedRound = await get<FundingRound>(DB, 'round', round.id);
    expect(storedRound?.state).toBe('allocated');
    const verify = await verifyFundingSnapshot({ DB }, round);
    expect(verify.ok).toBe(true);
    expect((verify.checks as Record<string, boolean>).ledgerAcceptance).toBe(true);
  });

  it('concurrent funding freeze callers converge on one snapshot and one ledger acceptance', async () => {
    const { DB } = await seed();
    const [a, b] = await Promise.all([
      freezeFundingAllocation({ DB }, round),
      freezeFundingAllocation({ DB }, round),
    ]);
    expect([a.created, b.created].sort()).toEqual([false, true]);
    expect(a.snapshot.inputHash).toBe(b.snapshot.inputHash);
    expect(a.snapshot.outputHash).toBe(b.snapshot.outputHash);
    const acceptances = await DB.prepare("SELECT COUNT(*) AS n FROM ledger WHERE kind='round.allocated'")
      .first<{ n: number }>();
    expect(Number(acceptances?.n)).toBe(1);
    const repeated = await freezeFundingAllocation({ DB }, { ...round, state: 'allocated' });
    expect(repeated.created).toBe(false);
    const after = await DB.prepare("SELECT COUNT(*) AS n FROM ledger WHERE kind='round.allocated'")
      .first<{ n: number }>();
    expect(Number(after?.n)).toBe(1);
  });

  it('frozen rows do not drift when governance params change later', async () => {
    const { DB } = await seed();
    await freezeFundingAllocation({ DB }, round);
    await put(DB, 'gov-param', 'qf.capPct', {
      id: 'qf.capPct', value: '0.2', setBy: 'test', updatedAt: new Date().toISOString(),
    });
    const rows = await frozenFundingRows({ DB }, { ...round, state: 'allocated' }, donations);
    expect(rows.find((r) => r.needNodeId === 'need-a')?.match).toBe(60);
  });

  it('batched multi-round rows match frozen and live single-round semantics', async () => {
    const { DB } = await seed();
    const openRound: FundingRound = {
      ...round, id: 'round-open', eligibleNeedIds: ['need-open'],
    };
    const openDonation: Donation = {
      id: 'd4', roundId: openRound.id, needNodeId: 'need-open', donor: 'dora',
      amount: 9, currency: 'USD', settlement: 'settled', at: '2026-01-04T00:00:00.000Z',
    };
    await put(DB, 'round', openRound.id, openRound);
    await put(DB, 'donation', openDonation.id, openDonation);
    await freezeFundingAllocation({ DB }, round);
    await put(DB, 'gov-param', 'qf.capPct', {
      id: 'qf.capPct', value: '0.2', setBy: 'test', updatedAt: new Date().toISOString(),
    });
    const closedRound = { ...round, state: 'allocated' as const };
    const allDonations = [...donations, openDonation];
    const multi = await frozenFundingRowsForRounds({ DB }, [closedRound, openRound], allDonations);
    expect(multi.get(closedRound.id)).toEqual(await frozenFundingRows({ DB }, closedRound, allDonations));
    expect(multi.get(openRound.id)).toEqual(await frozenFundingRows({ DB }, openRound, allDonations));
    expect(multi.get(closedRound.id)?.find((r) => r.needNodeId === 'need-a')?.match).toBe(60);
    expect(multi.get(openRound.id)?.find((r) => r.needNodeId === 'need-open')?.match).toBe(20);
  });

  it('detects input tampering through hash verification', async () => {
    const { DB } = await seed();
    const frozen = await freezeFundingAllocation({ DB }, round);
    const tampered = {
      ...frozen.data,
      input: {
        ...frozen.data.input,
        donations: (frozen.data.input.donations as Donation[]).map((d, i) =>
          i === 0 ? { ...d, amount: d.amount + 1 } : d),
      },
    };
    expect(hashesMatch(frozen.snapshot, tampered).input).toBe(false);
  });
});

describe('canonical retro tally snapshots', () => {
  const rr: RetroRound = {
    id: 'retro-test', title: 'retro', fund: { amount: 100, currency: 'USD' },
    claimIds: ['claim-a', 'claim-b'], badgeholderCount: 1, pointsPerBallot: 10,
    ballotClose: '2026-02-01T00:00:00.000Z', state: 'open',
  };

  it('freezes every submitted ballot and verifies tally, cohort filter, and ledger acceptance', async () => {
    const { DB } = await seed();
    await put(DB, 'retroround', rr.id, rr);
    const ballots = [
      { id: 'b1', roundId: rr.id, badgeholder: 'outsider', weights: { 'claim-a': 8 }, at: '2026-01-03T00:00:00.000Z' },
    ];
    for (const b of ballots) await put(DB, 'retroballot', b.id, b);
    const frozen = await freezeRetroAllocation({ DB }, rr);
    expect(frozen.created).toBe(true);
    expect((frozen.data.input.ballots as unknown[]).length).toBe(1);
    expect((frozen.data.input.acceptedBallotIds as unknown[]).length).toBe(0);
    expect((frozen.data.output.diagnostics as { rejectedBallots: unknown[] }).rejectedBallots).toHaveLength(1);
    const verify = await verifyRetroSnapshot({ DB }, { ...rr, state: 'tallied' });
    expect(verify.ok).toBe(true);
    expect((verify.checks as Record<string, boolean>).cohortFilter).toBe(true);
    const scenarios = (frozen.data.sensitivity?.scenarios ?? []) as { scenario: string }[];
    expect(scenarios.map((x) => x.scenario)).toContain('badgeholder-cohort-filter-removed');
    expect(scenarios.map((x) => x.scenario)).toContain('over-budget-ballots-included');
  });

  it('concurrent retro tally callers converge on one snapshot and one ledger acceptance', async () => {
    const { DB } = await seed();
    await put(DB, 'retroround', rr.id, rr);
    await put(DB, 'retroballot', 'b1', {
      id: 'b1', roundId: rr.id, badgeholder: 'outsider', weights: { 'claim-a': 8 }, at: '2026-01-03T00:00:00.000Z',
    });
    const [a, b] = await Promise.all([
      freezeRetroAllocation({ DB }, rr),
      freezeRetroAllocation({ DB }, rr),
    ]);
    expect([a.created, b.created].sort()).toEqual([false, true]);
    expect(a.snapshot.outputHash).toBe(b.snapshot.outputHash);
    const acceptances = await DB.prepare("SELECT COUNT(*) AS n FROM ledger WHERE kind='retro.tallied'")
      .first<{ n: number }>();
    expect(Number(acceptances?.n)).toBe(1);
  });
});
