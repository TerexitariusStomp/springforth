import { describe, expect, it } from 'vitest';
import {
  isDemo, activeParts, readinessDetail, readinessLost, shortfallRisk,
  advanceCan, deliveryFunnel,
} from '../src/delivery.ts';
import {
  effectiveStatus, quorumMet, countsForQuorum, canonicalize, PlanNode, OverlapRecord,
} from '../src/coordination.ts';
import {
  Advance, Disruption, Participation, Pledge, Possibility,
} from '../src/core';

const poss = (over: Partial<Possibility>): Possibility => Possibility.parse({
  id: 'p1', title: 'Plant 500 mangrove seedlings', declarerId: 'coast',
  createdAt: '2026-10-01T00:00:00Z', status: 'active', ...over,
});
const node = (over: Partial<PlanNode>): PlanNode => PlanNode.parse({
  id: 'n1', kind: 'need', label: 'Boat hire',
  canonical: canonicalize('Boat hire'), source: 'possibility:p1',
  possibilityId: 'p1', required: true, ...over,
});
const rec = (over: Partial<OverlapRecord>): OverlapRecord => OverlapRecord.parse({
  id: 'c1', kind: 'complement', nodeIds: ['n1', 'o1'],
  evidence: [{ field: 'label', a: 'x', b: 'y', score: 0.8 }],
  confidence: 0.8, reasoning: 'need↔offer', status: 'confirmed',
  createdAt: '2026-10-01T00:00:00Z', ...over,
});
const part = (over: Partial<Participation>): Participation => Participation.parse({
  id: 'pt1', possibilityId: 'p1', actor: 'kalimbo', at: '2026-10-05T00:00:00Z', ...over,
});
const pledge = (over: Partial<Pledge>): Pledge => Pledge.parse({
  id: 'pl1', possibilityId: 'p1', pledger: 'sandra', amount: 100,
  currency: 'USD', state: 'bound', stateAt: '2026-10-20T00:00:00Z', ...over,
});
const advance = (over: Partial<Advance>): Advance => Advance.parse({
  id: 'adv1', possibilityId: 'p1', sponsor: 'sandra', amount: 250,
  currency: 'USD', purpose: 'boat hire', state: 'offered',
  stateAt: '2026-10-15T00:00:00Z', at: '2026-10-15T00:00:00Z', ...over,
});

describe('cancelled — a decision, not a lapsed deadline', () => {
  const now = Date.parse('2026-11-01T00:00:00Z');
  it('status cancelled is terminal and effective', () => {
    expect(effectiveStatus(poss({ status: 'cancelled' }), now)).toBe('cancelled');
  });
  it('cancelledAt flips any live status to cancelled', () => {
    expect(effectiveStatus(
      poss({ status: 'quorum', cancelledAt: '2026-10-30T00:00:00Z' }), now))
      .toBe('cancelled');
    expect(effectiveStatus(
      poss({ status: 'active', cancelledAt: '2026-10-30T00:00:00Z' }), now))
      .toBe('cancelled');
  });
  it('does not revert a filed completion', () => {
    expect(effectiveStatus(
      poss({ status: 'completed', cancelledAt: '2026-10-30T00:00:00Z' }), now))
      .toBe('completed');
  });
});

describe('withdrawn participants never count toward quorum', () => {
  it('activeParts drops withdrewAt rows', () => {
    const parts = [part({}), part({ id: 'pt2', actor: 'omar', withdrewAt: '2026-10-25T00:00:00Z' })];
    expect(activeParts(parts).map((x) => x.actor)).toEqual(['kalimbo']);
  });
  it('quorum threshold counts active members only', () => {
    const p = poss({ minParticipants: 2 });
    const q = quorumMet(p, [], [], 1);
    expect(q.met).toBe(false);
    expect(quorumMet(p, [], [], 2).met).toBe(true);
  });
  it('demo rows never tip a real card’s quorum', () => {
    const parts = [
      part({ actor: 'kalimbo' }),
      part({ id: 'pt2', actor: 'omar', demo: true }),
      part({ id: 'pt3', actor: 'demo-sandra' }),
    ];
    expect(parts.filter(countsForQuorum).map((x) => x.actor)).toEqual(['kalimbo']);
  });
});

describe('readinessDetail + readinessLost — the MKT-03 post-quorum gap', () => {
  const now = Date.parse('2026-11-01T00:00:00Z');
  it('names the missing required need and the participant gap', () => {
    const p = poss({ status: 'quorum', minParticipants: 3 });
    const d = readinessDetail(p, [node({})], [], 2);
    expect(d.met).toBe(false);
    expect(d.missingNeeds).toEqual(['Boat hire']);
    expect(d.participantGap).toBe(1);
  });
  it('readinessLost fires only on live quorum cards below threshold', () => {
    const p = poss({ status: 'quorum', minParticipants: 3 });
    expect(readinessLost(p, [], [], 2, now)).toBe(true);
    expect(readinessLost(p, [], [], 3, now)).toBe(false);
    // pre-quorum and terminal cards can't "lose" readiness
    expect(readinessLost(poss({ status: 'active', minParticipants: 3 }), [], [], 0, now)).toBe(false);
    expect(readinessLost(poss({ status: 'completed', minParticipants: 3 }), [], [], 0, now)).toBe(false);
    expect(readinessLost(poss({ status: 'cancelled', minParticipants: 3 }), [], [], 0, now)).toBe(false);
  });
});

describe('shortfallRisk — early warning before the fallback deadline', () => {
  const now = Date.parse('2026-11-01T00:00:00Z');
  it('flags an active card past its fallback deadline below quorum', () => {
    const p = poss({ minParticipants: 5, fallbackDeadline: '2026-10-28T00:00:00Z' });
    const r = shortfallRisk(p, [], [], 1, now);
    expect(r.atRisk).toBe(true);
    expect(r.participantGap).toBe(4);
  });
  it('stays quiet before the fallback deadline', () => {
    const p = poss({ minParticipants: 5, fallbackDeadline: '2026-11-10T00:00:00Z' });
    expect(shortfallRisk(p, [], [], 1, now).atRisk).toBe(false);
  });
  it('uses deadline − 72h as the implied fallback', () => {
    const p = poss({ minParticipants: 5, deadline: '2026-11-02T00:00:00Z' });
    expect(shortfallRisk(p, [], [], 1, now).atRisk).toBe(true);
  });
  it('never fires on quorum, completed, cancelled, or met cards', () => {
    expect(shortfallRisk(poss({ status: 'quorum', fallbackDeadline: '2026-10-28T00:00:00Z' }), [], [], 0, now).atRisk).toBe(false);
    expect(shortfallRisk(poss({ status: 'cancelled', fallbackDeadline: '2026-10-28T00:00:00Z' }), [], [], 0, now).atRisk).toBe(false);
    const met = poss({ minParticipants: 1, fallbackDeadline: '2026-10-28T00:00:00Z' });
    expect(shortfallRisk(met, [], [], 1, now).atRisk).toBe(false);
  });
});

describe('mobilization advances — offered → held → disbursed → spent|returned', () => {
  it('walks the legal path', () => {
    expect(advanceCan('offered', 'held')).toBe(true);
    expect(advanceCan('held', 'disbursed')).toBe(true);
    expect(advanceCan('disbursed', 'spent')).toBe(true);
    expect(advanceCan('disbursed', 'returned')).toBe(true);
  });
  it('blocks skips and reversals', () => {
    expect(advanceCan('offered', 'disbursed')).toBe(false);
    expect(advanceCan('offered', 'spent')).toBe(false);
    expect(advanceCan('disbursed', 'held')).toBe(false);
    expect(advanceCan('spent', 'returned')).toBe(false);
    expect(advanceCan('returned', 'held')).toBe(false);
  });
});

describe('isDemo — seeded fixtures never pass as real', () => {
  it('flags the demo flag and the demo- id/actor conventions', () => {
    expect(isDemo(poss({ demo: true }))).toBe(true);
    expect(isDemo(poss({ id: 'demo-kwale' }))).toBe(true);
    expect(isDemo(poss({ declarerId: 'demo-seeder' }))).toBe(true);
    expect(isDemo(poss({}))).toBe(false);
  });
});

describe('deliveryFunnel — declared → quorum → delivered → verified', () => {
  const now = Date.parse('2026-11-15T00:00:00Z');
  const delivered = poss({
    id: 'p-done', status: 'completed',
    deadline: '2026-11-10T00:00:00Z',
    report: { summary: 'planted', evidence: '', learnings: '', at: '2026-11-08T00:00:00Z' },
  });
  const ctx = {
    poss: [
      poss({ id: 'p-decl' }),
      poss({ id: 'p-quor', status: 'quorum' }),
      delivered,
      poss({ id: 'demo-kwale', status: 'completed' }),
    ],
    parts: [part({})],
    pledges: [
      pledge({ id: 'pl1', possibilityId: 'p-quor' }),
      pledge({ id: 'pl2', possibilityId: 'p-done' }),
    ],
    advances: [advance({})],
    disruptions: [Disruption.parse({
      id: 'd1', possibilityId: 'p-quor', kind: 'dropout', actor: 'coast',
      note: 'crew member left', at: '2026-10-25T00:00:00Z',
    })],
    nodes: [node({ id: 'n-done', possibilityId: 'p-done' })],
    checks: [],
    attestations: [],
  };
  it('excludes demo cards from every count and reports them', () => {
    const f = deliveryFunnel(ctx, now);
    expect(f.declared).toBe(3);
    expect(f.demoExcluded).toBe(1);
    expect(f.quorum).toBe(2);          // p-quor + p-done, not demo-kwale
    expect(f.delivered).toBe(1);       // only p-done carries a report
  });
  it('computes on-time delivery and rescued share', () => {
    const f = deliveryFunnel(ctx, now);
    expect(f.onTimeDelivered).toBe(1); // report at ≤ deadline
    expect(f.onTimeRate).toBe(1);
    expect(f.disrupted).toBe(1);       // p-quor has a disruption record
    expect(f.rescued).toBe(1);         // and it's still at quorum
    expect(f.rescuedShare).toBe(1);
  });
  it('computes sponsor retention across distinct real cards', () => {
    const f = deliveryFunnel(ctx, now);
    expect(f.sponsors).toBe(1);
    expect(f.retainedSponsors).toBe(1);
    expect(f.sponsorRetention).toBe(1);
  });
});

// 2026-11-30 DizAstraDex pass — delivery-layer boundary cases.
describe('deliveryFunnel — audit boundary cases (2026-11-30)', () => {
  const now = Date.parse('2026-11-15T00:00:00Z');
  const base = {
    parts: [], pledges: [], advances: [], disruptions: [], nodes: [],
    checks: [], attestations: [],
  };
  it('sample:true cards are excluded like demo rows', () => {
    const f = deliveryFunnel({ ...base,
      poss: [poss({ id: 'p-real' }), poss({ id: 'p-fixture', sample: true, status: 'completed' })] }, now);
    expect(f.declared).toBe(1);
    expect(f.demoExcluded).toBe(1);
    expect(isDemo(poss({ id: 'x', sample: true }))).toBe(true);
  });
  it('a pre-quorum cancellation never reaches the quorum stage', () => {
    const f = deliveryFunnel({ ...base,
      poss: [
        poss({ id: 'p-c1', status: 'cancelled', cancelledAt: '2026-10-20T00:00:00Z' }),
        poss({ id: 'p-c2', status: 'cancelled', cancelledAt: '2026-10-21T00:00:00Z' }),
      ] }, now);
    expect(f.quorum).toBe(0);              // was 2 — and minted a repeat organizer
    expect(f.repeatOrganizers).toBe(0);
    // A card that DID cross quorum before cancelling still counts.
    const f2 = deliveryFunnel({ ...base,
      poss: [poss({ id: 'p-c3', status: 'cancelled',
        quorumAt: '2026-10-10T00:00:00Z', cancelledAt: '2026-10-20T00:00:00Z' })] }, now);
    expect(f2.quorum).toBe(1);
  });
  it('pending/mismatch oracle checks are not verification', () => {
    const withReport = poss({ id: 'p-done', status: 'completed',
      report: { summary: 'done', evidence: '', learnings: '', at: '2026-11-01T00:00:00Z' } });
    const mk = (result: 'match' | 'mismatch' | 'pending') => ({
      ...base, poss: [withReport],
      nodes: [node({ id: 'n1', possibilityId: 'p-done' })],
      checks: [{ id: 'c1', nodeId: 'n1', source: 's', result, at: 'x' } as never],
      attestations: [],
    });
    expect(deliveryFunnel(mk('pending'), now).verified).toBe(0);
    expect(deliveryFunnel(mk('mismatch'), now).verified).toBe(0);
    expect(deliveryFunnel(mk('match'), now).verified).toBe(1);
  });
  it('verifiedAttested separates charter attestation from the weak count', () => {
    const withReport = poss({ id: 'p-done', status: 'completed',
      report: { summary: 'done', evidence: '', learnings: '', at: '2026-11-01T00:00:00Z' } });
    const f = deliveryFunnel({ ...base, poss: [withReport],
      nodes: [node({ id: 'n1', possibilityId: 'p-done' })],
      checks: [{ id: 'c1', nodeId: 'n1', source: 's', result: 'match', at: 'x' } as never],
      attestations: [] }, now);
    expect(f.verified).toBe(1);            // weak: positive check
    expect(f.verifiedAttested).toBe(0);    // no attestation — distinct
    const f2 = deliveryFunnel({ ...base, poss: [withReport],
      nodes: [node({ id: 'n1', possibilityId: 'p-done' })],
      checks: [],
      attestations: [{ id: 'a1', nodeId: 'n1', attester: 'x', schemaRef: 's', payload: '{}', at: 'x' } as never] }, now);
    expect(f2.verifiedAttested).toBe(1);
  });
});
