import { describe, expect, it } from 'vitest';
import { adrWithinWindow, resilientDeclarers, viableCards } from '../src/views.ts';
import {
  Attestation, Dispute, ImpactClaim, Possibility,
} from '../src/core';

// 2026-11-30 DizAstraDex pass — the three documented review formulas
// (ADR window, resilience re-declaration, viable encounter) were leaky.

describe('adrWithinWindow — direction matters', () => {
  const iv = [{ targetId: 'p1', at: '2026-11-01T00:00:00Z' }];
  it('counts an action following the intervention within 72h', () => {
    expect(adrWithinWindow(
      [{ possibilityId: 'p1', at: '2026-11-02T12:00:00Z' }], iv)).toBe(1);
  });
  it('an action BEFORE the intervention is not its response', () => {
    // Math.abs used to count this — 1h before, wrong direction.
    expect(adrWithinWindow(
      [{ possibilityId: 'p1', at: '2026-10-31T23:00:00Z' }], iv)).toBe(0);
  });
  it('a later action outside 72h does not count', () => {
    expect(adrWithinWindow(
      [{ possibilityId: 'p1', at: '2026-11-05T00:00:01Z' }], iv)).toBe(0);
  });
  it('actions on other targets do not count', () => {
    expect(adrWithinWindow(
      [{ possibilityId: 'p2', at: '2026-11-01T01:00:00Z' }], iv)).toBe(0);
  });
});

const poss = (over: Partial<Possibility>): Possibility => Possibility.parse({
  id: 'p1', title: 'x', declarerId: 'a', createdAt: '2026-10-01T00:00:00Z', ...over,
});

describe('resilientDeclarers — expiry must precede the new declaration', () => {
  const expired = { p: poss({ id: 'old', declarerId: 'a',
    deadline: '2026-10-15T00:00:00Z', createdAt: '2026-10-01T00:00:00Z' }), s: 'expired' };
  it('re-declaring after the deadline counts', () => {
    expect(resilientDeclarers([expired,
      { p: poss({ id: 'new', createdAt: '2026-10-20T00:00:00Z' }), s: 'active' },
    ])).toEqual(['a']);
  });
  it('an older surviving card declared BEFORE the expiry does not count', () => {
    // Bug shape: card created Oct 5, still active; the Oct-15-expired card
    // came later. The survivor predates the expiry — not a re-declaration.
    expect(resilientDeclarers([
      { p: poss({ id: 'old2', declarerId: 'a', deadline: '2026-10-15T00:00:00Z',
        createdAt: '2026-10-01T00:00:00Z' }), s: 'expired' },
      { p: poss({ id: 'prior', declarerId: 'a', createdAt: '2026-10-05T00:00:00Z' }), s: 'active' },
    ])).toEqual([]);
  });
  it('no expired card, no resilience', () => {
    expect(resilientDeclarers([
      { p: poss({ id: 'x', createdAt: '2026-10-20T00:00:00Z' }), s: 'active' },
    ])).toEqual([]);
  });
});

describe('viableCards — attested + undisputed, not just positive', () => {
  const outcome = [{ outcome: 'positive', possibilityId: 'p1' }];
  const nodeToPoss = new Map([['n1', 'p1']]);
  const claim = ImpactClaim.parse({
    id: 'cl1', possibilityId: 'p1', workScope: 'mangrove planting',
    state: 'attested', createdAt: '2026-11-01T00:00:00Z',
  });
  const att = Attestation.parse({
    id: 'at1', claimId: 'cl1', nodeId: 'n1', attester: 'x',
    schemaRef: 's', payload: '{}', at: '2026-11-01T00:00:00Z',
  });
  it('positive + attested + undisputed is viable', () => {
    expect([...viableCards(outcome, [att], [claim], [], nodeToPoss)])
      .toEqual(['p1']);
  });
  it('positive + completed alone is NOT viable (needs attestation)', () => {
    expect([...viableCards(outcome, [], [claim], [], nodeToPoss)]).toEqual([]);
  });
  it('an open dispute on the claim disqualifies', () => {
    const d = Dispute.parse({ id: 'd1', targetKind: 'claim', targetId: 'cl1',
      state: 'open', by: 'y', reason: 'x', at: '2026-11-02T00:00:00Z' });
    expect([...viableCards(outcome, [att], [claim], [d], nodeToPoss)]).toEqual([]);
  });
  it('a resolved dispute does not disqualify', () => {
    const d = Dispute.parse({ id: 'd1', targetKind: 'claim', targetId: 'cl1',
      state: 'resolved', by: 'y', reason: 'x', at: '2026-11-02T00:00:00Z' });
    expect([...viableCards(outcome, [att], [claim], [d], nodeToPoss)])
      .toEqual(['p1']);
  });
  it('non-positive outcomes never qualify', () => {
    expect([...viableCards([{ outcome: 'negative', possibilityId: 'p1' }],
      [att], [claim], [], nodeToPoss)]).toEqual([]);
  });
});
