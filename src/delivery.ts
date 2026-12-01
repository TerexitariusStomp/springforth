// Delivery ops — the MKT-03 megaplan as pure functions (same discipline
// as possibility.ts: derived, never drifted). Covers the four reviewed
// gaps: pre-start funding (mobilization advances), post-quorum readiness
// (disruptions + recheck), the organizer's fallback deadline (at-risk
// early warning), and demo/real data separation in public counts.

import type { Advance, AdvanceState, Attestation, Disruption, OracleCheck, Participation, Pledge, Possibility } from './core';
import type { OverlapRecord, PlanNode } from './graph.ts';
import { effectiveStatus, quorumMet } from './possibility.ts';

const DAY = 86_400_000;

// ── Demo separation ───────────────────────────────────────────────────
// Seeded fixtures mark `demo` explicitly; the demo-* id/actor convention
// catches rows seeded before the flag existed. Public counts exclude
// them; the export marks them rather than silently dropping rows.
export function isDemo(p: { demo?: boolean; sample?: boolean; id: string; declarerId?: string; actor?: string }): boolean {
  // `sample` counts too — a fixture card stamped sample:true is not a real
  // outcome no matter how ordinary its id looks (2026-11-30 DizAstraDex:
  // sample rows entered the non-demo delivery counts).
  return p.demo === true || p.sample === true || p.id.startsWith('demo-')
    || (p.declarerId ?? '').startsWith('demo-') || (p.actor ?? '').startsWith('demo-');
}

// Withdrawn participants never count toward quorum — before or after.
export const activeParts = (parts: Participation[]) => parts.filter((x) => !x.withdrewAt);

// ── Readiness detail ──────────────────────────────────────────────────
// quorumMet answers "met/not met"; readinessDetail names what's missing
// so a recheck can say *which* required need lost its complement or how
// many participants short the card is.
export function readinessDetail(
  p: Possibility,
  nodes: PlanNode[],
  overlaps: OverlapRecord[],
  participants: number,
): { met: boolean; required: number; requiredMet: number; missingNeeds: string[]; participantGap: number } {
  const q = quorumMet(p, nodes, overlaps, participants);
  const required = nodes.filter((n) => n.possibilityId === p.id && n.required);
  const coordinated = new Set(overlaps
    .filter((o) => o.kind === 'complement'
      && (o.status === 'confirmed' || o.status === 'coordinated'))
    .map((o) => o.nodeIds[0]));
  return {
    ...q,
    missingNeeds: required.filter((n) => !coordinated.has(n.id)).map((n) => n.label),
    participantGap: Math.max(0, p.minParticipants - participants),
  };
}

// Post-quorum readiness: a quorum/completed-track card that no longer
// meets its own thresholds. Never reverts status — readinessLostAt on
// the card records the episode; cleared when thresholds hold again.
export function readinessLost(
  p: Possibility,
  nodes: PlanNode[],
  overlaps: OverlapRecord[],
  participants: number,
  now = Date.now(),
): boolean {
  const eff = effectiveStatus(p, now);
  if (eff !== 'quorum') return false;   // only live post-quorum cards can lose readiness
  return !readinessDetail(p, nodes, overlaps, participants).met;
}

// ── At-risk early warning ─────────────────────────────────────────────
// The MKT-03 "cost of waiting": an organizer needs to know quorum is
// unlikely while there's still time to switch plans — not just a notice
// when the card expires. Reference date = explicit fallbackDeadline when
// the declarer set one, else deadline − 72h as the implied fallback.
export function shortfallRisk(
  p: Possibility,
  nodes: PlanNode[],
  overlaps: OverlapRecord[],
  participants: number,
  now = Date.now(),
): { atRisk: boolean; reference?: number; missingNeeds: string[]; participantGap: number } {
  const eff = effectiveStatus(p, now);
  const d = readinessDetail(p, nodes, overlaps, participants);
  const empty = { atRisk: false, missingNeeds: d.missingNeeds, participantGap: d.participantGap };
  if (eff !== 'active' && eff !== 'draft') return empty;
  const ref = p.fallbackDeadline ? Date.parse(p.fallbackDeadline)
    : p.deadline ? Date.parse(p.deadline) - 3 * DAY : undefined;
  if (ref === undefined || now < ref || d.met) return { ...empty, reference: ref };
  return { atRisk: true, reference: ref, missingNeeds: d.missingNeeds, participantGap: d.participantGap };
}

// ── Mobilization advance state machine ────────────────────────────────
// offered → held → disbursed → spent|returned; held → returned is legal
// (funds came back unused), disbursed → returned too (unused balance).
const ADVANCE_NEXT: Record<AdvanceState, AdvanceState[]> = {
  offered: ['held', 'returned'],
  held: ['disbursed', 'returned'],
  disbursed: ['spent', 'returned'],
  spent: [],
  returned: [],
};
export const advanceCan = (from: AdvanceState, to: AdvanceState) =>
  ADVANCE_NEXT[from].includes(to);

// ── Delivery funnel + retention metrics ───────────────────────────────
// declared → quorum → delivered (report filed) → verified (non-demo
// oracle check on a card node, or an attestation). Demo cards excluded
// from every count — the MKT-03 "is the one completion real?" question.
export interface DeliveryCtx {
  poss: Possibility[]; parts: Participation[]; pledges: Pledge[];
  advances: Advance[]; disruptions: Disruption[];
  nodes: PlanNode[]; checks: OracleCheck[]; attestations: Attestation[];
}

export function deliveryFunnel(ctx: DeliveryCtx, now = Date.now()) {
  const real = ctx.poss.filter((p) => !isDemo(p));
  const statuses = real.map((p) => ({ p, s: effectiveStatus(p, now) }));
  // Quorum attained = status quorum/completed, OR a cancelled card that had
  // actually crossed quorum before the cancel (quorumAt). A pre-quorum
  // cancellation never earned the quorum stage — and two of them used to
  // mint a "repeat organizer" (2026-11-30 DizAstraDex).
  const quorumUp = statuses.filter((x) =>
    x.s === 'quorum' || x.s === 'completed' || (x.s === 'cancelled' && !!x.p.quorumAt));
  const delivered = statuses.filter((x) => !!x.p.report);
  const nodeToPoss = new Map(ctx.nodes.map((n) => [n.id, n.possibilityId]));
  // Only positive oracle results count — a 'pending' or 'mismatch' check
  // is not verification (2026-11-30 review).
  const checkedPoss = new Set(
    ctx.checks.filter((c) => !c.demo && c.result === 'match')
      .map((c) => nodeToPoss.get(c.nodeId ?? '')).filter(Boolean) as string[]);
  const attestedPoss = new Set(
    ctx.attestations.map((a) => nodeToPoss.get(a.nodeId ?? '')).filter(Boolean) as string[]);
  // 'verified' keeps the delivery doc's weak definition — delivered with at
  // least one positive check OR an attestation. 'verifiedAttested' is the
  // stricter charter sense: an attestation on the card's nodes. Both are
  // emitted so the weaker count can't pass for the stronger one.
  const verified = delivered.filter((x) => checkedPoss.has(x.p.id) || attestedPoss.has(x.p.id));
  const verifiedAttested = delivered.filter((x) => attestedPoss.has(x.p.id));
  // On-time: report filed at/before the card's quorum deadline. No
  // deadline → excluded from the rate entirely (not silently "late").
  const deadlineDelivered = delivered.filter((x) => x.p.deadline);
  const onTime = deadlineDelivered.filter((x) =>
    Date.parse(x.p.report!.at) <= Date.parse(x.p.deadline!));
  // Disrupted & rescued: had a disruption record and still got there —
  // reached quorum afterwards, delivered, or restored readiness.
  const disruptedIds = new Set(ctx.disruptions.map((d) => d.possibilityId));
  const disrupted = statuses.filter((x) => disruptedIds.has(x.p.id));
  const rescued = disrupted.filter((x) =>
    !x.p.readinessLostAt && (x.s === 'quorum' || x.s === 'completed' || !!x.p.report));
  // Repeat organizers: declarers with ≥2 distinct real cards at quorum+.
  const byDecl = new Map<string, number>();
  for (const x of quorumUp) byDecl.set(x.p.declarerId, (byDecl.get(x.p.declarerId) ?? 0) + 1);
  const organizers = byDecl.size;
  const repeatOrganizers = [...byDecl.values()].filter((n) => n >= 2).length;
  // Sponsor retention: pledgers with bound/released pledges on ≥2
  // distinct real cards ÷ pledgers with ≥1 such pledge.
  const realIds = new Set(real.map((p) => p.id));
  const bySponsor = new Map<string, Set<string>>();
  for (const pl of ctx.pledges) {
    if (!realIds.has(pl.possibilityId) || pl.demo) continue;
    if (pl.state !== 'bound' && pl.state !== 'released') continue;
    if (!bySponsor.has(pl.pledger)) bySponsor.set(pl.pledger, new Set());
    bySponsor.get(pl.pledger)!.add(pl.possibilityId);
  }
  const sponsors = bySponsor.size;
  const retainedSponsors = [...bySponsor.values()].filter((s) => s.size >= 2).length;
  return {
    declared: real.length,
    quorum: quorumUp.length,
    delivered: delivered.length,
    verified: verified.length,
    verifiedAttested: verifiedAttested.length,
    deadlineDelivered: deadlineDelivered.length,
    onTimeDelivered: onTime.length,
    onTimeRate: deadlineDelivered.length ? +(onTime.length / deadlineDelivered.length).toFixed(3) : null,
    disrupted: disrupted.length,
    rescued: rescued.length,
    rescuedShare: disrupted.length ? +(rescued.length / disrupted.length).toFixed(3) : null,
    organizers,
    repeatOrganizers,
    repeatOrganizerRate: organizers ? +(repeatOrganizers / organizers).toFixed(3) : null,
    sponsors,
    retainedSponsors,
    sponsorRetention: sponsors ? +(retainedSponsors / sponsors).toFixed(3) : null,
    demoExcluded: ctx.poss.length - real.length,
    advances: ctx.advances.filter((a) => realIds.has(a.possibilityId) && !a.demo).length,
  };
}
