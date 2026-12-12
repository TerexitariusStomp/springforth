// OTS anchor lifecycle tests over the sqlite D1 fake — the 2026-11
// DizAstraDex findings as executable checks:
//   - an HTTP 200 with empty/invalid bytes never marks 'attested'
//   - a real upgraded receipt upgrades; a still-pending one doesn't
//   - a missing per-calendar row always retries, even on an unchanged cut
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { maybeAnchorLedgerHead, upgradePendingAnchors, type AnchorRow } from '../src/anchors.ts';
import { ledgerAppend } from '../src/store.ts';
import type { D1Database } from '@cloudflare/workers-types';

function makeDb() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync('migrations/0001_schema.sql', 'utf8'));
  const prep = (sql: string, args: unknown[] = []) => ({
    sql, args,
    bind: (...a: unknown[]) => prep(sql, a),
    run: async () => ({ success: true, meta: { changes: sqlite.prepare(sql).run(...(args as never[])).changes } }),
    all: async () => ({ results: sqlite.prepare(sql).all(...(args as never[])) }),
    first: async () => sqlite.prepare(sql).get(...(args as never[])) ?? null,
  });
  return {
    prepare: (sql: string) => prep(sql),
    batch: async (stmts: { sql: string; args: unknown[] }[]) =>
      stmts.map((s) => (/^\s*select/i.test(s.sql)
        ? { results: sqlite.prepare(s.sql).all(...(s.args as never[])) }
        : { success: true, meta: { changes: sqlite.prepare(s.sql).run(...(s.args as never[])).changes } })),
    exec: async () => undefined,
  } as unknown as D1Database;
}

const env = (db: D1Database) => ({ DB: db });

// ── receipt fixtures ───────────────────────────────────────────────
const OTS_MAGIC = [
  0x00, 0x4f, 0x70, 0x65, 0x6e, 0x54, 0x69, 0x6d, 0x65, 0x73, 0x74, 0x61,
  0x6d, 0x70, 0x73, 0x00, 0x00, 0x50, 0x72, 0x6f, 0x6f, 0x66, 0x00, 0xbf,
  0x89, 0xe2, 0xe8, 0x84, 0xe8, 0x92, 0x94,
];
const PENDING_TAG = [0x83, 0xdf, 0xe3, 0x0d, 0x2e, 0xf9, 0x0c, 0x8e];
const BTC_TAG = [0x05, 0x88, 0x96, 0x0d, 0x73, 0xd7, 0x19, 0x01];
const URI = [...new TextEncoder().encode('https://cal.example')];

const receiptFor = (digestBytes: Uint8Array, tag: number[]) =>
  Uint8Array.from([...OTS_MAGIC, 0x01, 0x08, ...digestBytes, 0x00, ...tag, tag === PENDING_TAG ? URI.length : 1, ...(tag === PENDING_TAG ? URI : [0x0a])]);

const pendingFor = (d: Uint8Array) => receiptFor(d, PENDING_TAG);
const attestedFor = (d: Uint8Array) => receiptFor(d, BTC_TAG);

type FetchImpl = (url: string, init?: { method?: string; body?: Uint8Array }) => Promise<Response>;
const stubFetch = (fn: FetchImpl) => { globalThis.fetch = fn as unknown as typeof fetch; };
afterEach(() => { /* restore real fetch for other suites */ });

async function anchors(db: D1Database): Promise<AnchorRow[]> {
  const r = await db.prepare("SELECT json FROM entities WHERE kind='anchor'").all<{ json: string }>();
  return (r.results ?? []).map((x) => JSON.parse(String(x.json)));
}
async function putAnchor(db: D1Database, a: AnchorRow) {
  await db.prepare(
    'INSERT INTO entities(kind,id,json,updated_at) VALUES(?,?,?,?) ON CONFLICT(kind,id) DO UPDATE SET json=excluded.json',
  ).bind('anchor', a.id, JSON.stringify(a), new Date().toISOString()).run();
}
const CALS = ['alice.btc.calendar.opentimestamps.org', 'finney.calendar.eternitywall.com'];
const DIGEST = 'ab'.repeat(32);
const DIGEST_BYTES = Uint8Array.from(DIGEST.match(/../g)!.map((x) => parseInt(x, 16)));

describe('upgradePendingAnchors', () => {
  it('an empty HTTP 200 never marks attested — prior receipt preserved', async () => {
    const db = makeDb();
    await putAnchor(db, {
      id: 'anchor-5-alice', seq: 5, hash: DIGEST,
      calendar: `https://${CALS[0]}`, receipt: 'QUJD', // keeps prior bytes
      status: 'pending', submittedAt: '2026-11-01T00:00:00.000Z',
    });
    stubFetch(async () => new Response(new Uint8Array(0), { status: 200 }));
    expect(await upgradePendingAnchors(env(db))).toBe(0);
    const [a] = await anchors(db);
    expect(a!.status).toBe('pending');
    expect(a!.receipt).toBe('QUJD');
  });

  it('an invalid-commitment 200 is rejected the same way', async () => {
    const db = makeDb();
    await putAnchor(db, {
      id: 'anchor-5-alice', seq: 5, hash: DIGEST,
      calendar: `https://${CALS[0]}`, receipt: 'QUJD',
      status: 'pending', submittedAt: '2026-11-01T00:00:00.000Z',
    });
    // valid OTS structure but commits a different digest
    stubFetch(async () => new Response(attestedFor(new Uint8Array(32).fill(1)), { status: 200 }));
    expect(await upgradePendingAnchors(env(db))).toBe(0);
    const [a] = await anchors(db);
    expect(a!.status).toBe('pending');
    expect(a!.receipt).toBe('QUJD');
  });

  it('a real bitcoin attestation upgrades', async () => {
    const db = makeDb();
    await putAnchor(db, {
      id: 'anchor-5-alice', seq: 5, hash: DIGEST,
      calendar: `https://${CALS[0]}`, receipt: 'QUJD',
      status: 'pending', submittedAt: '2026-11-01T00:00:00.000Z',
    });
    stubFetch(async () => new Response(attestedFor(DIGEST_BYTES), { status: 200 }));
    expect(await upgradePendingAnchors(env(db))).toBe(1);
    const [a] = await anchors(db);
    expect(a!.status).toBe('attested');
    expect(a!.upgradedAt).toBeTruthy();
    expect(a!.receipt.length).toBeGreaterThan(4);
  });

  it('a still-pending receipt refreshes bytes without upgrading', async () => {
    const db = makeDb();
    await putAnchor(db, {
      id: 'anchor-5-alice', seq: 5, hash: DIGEST,
      calendar: `https://${CALS[0]}`, receipt: 'QUJD',
      status: 'pending', submittedAt: '2026-11-01T00:00:00.000Z',
    });
    stubFetch(async () => new Response(pendingFor(DIGEST_BYTES), { status: 200 }));
    expect(await upgradePendingAnchors(env(db))).toBe(0);
    const [a] = await anchors(db);
    expect(a!.status).toBe('pending');
    expect(a!.receipt).not.toBe('QUJD');
  });

  it('404 stays pending; unreachable stays pending', async () => {
    const db = makeDb();
    await putAnchor(db, {
      id: 'anchor-5-alice', seq: 5, hash: DIGEST,
      calendar: `https://${CALS[0]}`, receipt: 'QUJD',
      status: 'pending', submittedAt: '2026-11-01T00:00:00.000Z',
    });
    stubFetch(async () => new Response('nope', { status: 404 }));
    expect(await upgradePendingAnchors(env(db))).toBe(0);
    stubFetch(async () => { throw new Error('dns fail'); });
    expect(await upgradePendingAnchors(env(db))).toBe(0);
    const [a] = await anchors(db);
    expect(a!.status).toBe('pending');
    expect(a!.receipt).toBe('QUJD');
  });
  it('bounds calendar polling and rotates the pending cursor', async () => {
    const db = makeDb();
    for (let i = 0; i < 12; i++) {
      await putAnchor(db, {
        id: `anchor-${i}-alice`, seq: i, hash: DIGEST,
        calendar: `https://${CALS[0]}`, receipt: 'QUJD',
        status: 'pending', submittedAt: '2026-11-01T00:00:00.000Z',
      });
    }
    let polls = 0;
    stubFetch(async () => { polls++; return new Response('pending', { status: 404 }); });
    expect(await upgradePendingAnchors(env(db))).toBe(0);
    expect(polls).toBe(10);
    const cursor = await db.prepare(
      "SELECT json FROM entities WHERE kind='anchor-state' AND id='upgrade-cursor'",
    ).first<{ json: string }>();
    expect(JSON.parse(String(cursor?.json)).index).toBe(10);
  });
});

describe('maybeAnchorLedgerHead retries', () => {
  it('a healthy follow-up on an unchanged cut creates the missing rows', async () => {
    const db = makeDb();
    const ev = await ledgerAppend(db, 'test', 'seed', { n: 1 });
    // round 1: both calendars down — zero rows, no state written.
    stubFetch(async () => new Response('down', { status: 500 }));
    const r1 = await maybeAnchorLedgerHead(env(db));
    expect(r1.failed).toHaveLength(2);
    expect(await anchors(db)).toHaveLength(0);
    // round 2: healthy — same head, rows now created.
    stubFetch(async (url, init) =>
      init?.method === 'POST' ? new Response(pendingFor(new Uint8Array(init.body!))) : new Response('x', { status: 404 }));
    const r2 = await maybeAnchorLedgerHead(env(db));
    expect(r2.anchored).toHaveLength(2);
    const rows = await anchors(db);
    expect(rows).toHaveLength(2);
    for (const a of rows) { expect(a.seq).toBe(ev.seq); expect(a.status).toBe('pending'); }
    // round 3: no new submissions — rows exist.
    let posts = 0;
    stubFetch(async (url, init) => {
      if (init?.method === 'POST') posts++;
      return new Response(pendingFor(DIGEST_BYTES), { status: init?.method === 'POST' ? 200 : 404 });
    });
    await maybeAnchorLedgerHead(env(db));
    expect(posts).toBe(0);
  });

  it('a submission whose receipt does not parse is a failure, not an anchor', async () => {
    const db = makeDb();
    await ledgerAppend(db, 'test', 'seed', { n: 1 });
    stubFetch(async () => new Response(new TextEncoder().encode('{"receipt":"ok"}'), { status: 200 }));
    const r = await maybeAnchorLedgerHead(env(db));
    expect(r.failed).toHaveLength(2);
    expect(await anchors(db)).toHaveLength(0);
  });
});
