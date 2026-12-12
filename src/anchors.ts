// OTS anchor lifecycle — shared by the ledger-head lane and the routes.
// Extracted from index.ts so the retry/upgrade logic is unit-testable
// (the 2026-11 DizAstraDex findings lived here).
import type { D1Database } from '@cloudflare/workers-types';
import { get, ledgerAppend, list, put } from './store.js';
import { otsPollUpgrade, otsSubmitDigest } from './ots.ts';
import { OTS_CALENDARS } from './opsexport.js';

// Ambient anchor cadence — at most one submission round per interval,
// and only when the head actually moved. Pending→attested upgrades ride
// the same gate: receipts take hours-to-days to confirm on Bitcoin, so
// hourly polling is ample. ~2 D1 reads per request when gated off.
export const ANCHOR_INTERVAL_MS = 55 * 60_000;

export interface AnchorRow {
  id: string; seq: number; hash: string; calendar: string;
  receipt: string; status: string; submittedAt: string; upgradedAt?: string;
  subject?: 'ledger-head' | 'export-file';
}

interface AnchorEnv { DB: D1Database }

// Poll calendars for completed attestations on pending rows — ledger-head
// and export-file anchors alike. A 200 is parsed against the committed
// digest (src/ots.ts): a completed attestation upgrades, a still-pending
// receipt refreshes the stored bytes, and malformed/wrong-commitment
// responses leave the prior receipt untouched — an empty body can never
// mark an anchor attested (2026-11 DizAstraDex finding).
export async function upgradePendingAnchors(env: AnchorEnv,
  opts?: { budget?: number }): Promise<number> {
  let upgraded = 0;
  const anchors = await list<AnchorRow>(env.DB, 'anchor');
  const pending = anchors.filter((a) => a.status === 'pending');
  if (!pending.length) return 0;
  const budget = opts?.budget ?? 10;
  const cursor = await get<{ index?: number }>(env.DB, 'anchor-state', 'upgrade-cursor')
    .catch(() => null);
  const start = (cursor?.index ?? 0) % pending.length;
  await put(env.DB, 'anchor-state', 'upgrade-cursor', {
    index: (start + budget) % pending.length, at: new Date().toISOString(),
  }).catch(() => undefined);
  const ordered = [...pending.slice(start), ...pending.slice(0, start)];
  for (const a of ordered.slice(0, budget)) {
    const up = await otsPollUpgrade(a.calendar, a.hash);
    if (up.state === 'attested') {
      a.receipt = up.receipt;
      a.status = 'attested'; a.upgradedAt = new Date().toISOString();
      await put(env.DB, 'anchor', a.id, a); upgraded++;
    } else if (up.state === 'pending' && up.receipt) {
      a.receipt = up.receipt;      // fresher pending bytes — stays pending
      await put(env.DB, 'anchor', a.id, a);
    }
    // invalid/unreachable → keep the prior receipt and the pending status
  }
  return upgraded;
}

// Submit the current ledger head to the OTS calendars + upgrade pending
// receipts. Called from the hourly cron and the ambient lane; the
// anchor-state gate keeps calendar traffic bounded regardless of caller.
export async function maybeAnchorLedgerHead(env: AnchorEnv) {
  const head = await env.DB.prepare('SELECT seq,hash FROM ledger ORDER BY seq DESC LIMIT 1')
    .first<{ seq: number; hash: string }>();
  if (!head) return { skipped: 'empty' };
  const state = await get<{ seq?: number; hash?: string; at?: string }>(
    env.DB, 'anchor-state', 'last');
  const recent = state?.at && Date.now() - Date.parse(state.at) < ANCHOR_INTERVAL_MS;
  if (recent && state?.seq === head.seq) return { skipped: 'recent' };
  // Upgrade pass — bounded: only pending rows fetch, at most one GET each.
  const upgraded = await upgradePendingAnchors(env);
  if (recent) return { skipped: 'recent', pendingUpgraded: upgraded };
  if (state?.seq === head.seq) return { skipped: 'same-head', pendingUpgraded: upgraded };
  // Per-calendar coverage: any (seq, host) pair without a row is
  // (re)submitted — including after a total initial failure left zero
  // rows, which previously needed a head move to retry (2026-11 review).
  const existing = await list<AnchorRow>(env.DB, 'anchor');
  const anchored: string[] = [];
  const failed: string[] = [];
  for (const cal of OTS_CALENDARS) {
    const host = new URL(cal).host;
    const id = `anchor-${head.seq}-${host}`;
    if (existing.some((a) => a.id === id)) { anchored.push(host); continue; }
    try {
      const s = await otsSubmitDigest(cal, head.hash);
      if (!s.ok) { failed.push(`${host}:${s.error}`); continue; }
      const at = new Date().toISOString();
      await put(env.DB, 'anchor', id, {
        id, seq: head.seq, hash: head.hash, calendar: cal, receipt: s.receipt,
        status: s.status, submittedAt: at,
        ...(s.status === 'attested' ? { upgradedAt: at } : {}),
      });
      anchored.push(host);
    } catch (e) { failed.push(`${host}:${String(e).slice(0, 60)}`); }
  }
  if (anchored.length === OTS_CALENDARS.length) {
    const at = new Date().toISOString();
    await put(env.DB, 'anchor-state', 'last', { seq: head.seq, hash: head.hash, at });
    await ledgerAppend(env.DB, 'cron', 'ledger.anchored',
      { seq: head.seq, hash: head.hash, calendars: anchored.length, at });
  }
  return { seq: head.seq, anchored, failed, pendingUpgraded: upgraded };
}
