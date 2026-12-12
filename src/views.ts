// Shared data loaders — the computation that used to live inline in route
// handlers, extracted so JSON routes and hub pages read the same shape.
// Every loader returns exactly the object its JSON route returns today
// (same key order = byte-identical serialization).
import {
  Possibility, Participation, Appreciation, Pass, Interest, AssuranceCredit,
  OracleCheck, FundingRound, Donation, Pledge, ImpactClaim,
  RetroRound, ActorWallet, RecurringSupport, YieldStream,
  GovernanceProposal, GovernanceBallot, GovernanceParam, DatasetRelease,
  CouncilSeat, ForumPost, Question, CouncilDecision, Referral, TestCard,
  CommitmentPool, PoolExchange, Voucher, CoordinationEffort,
  OutcomeReport, Exposure, Intervention,
  Advance, Disruption, Attestation, Dispute,
  valueCoordinated, roundDemand, endowmentAccrual,
} from './core';
import {
  allocateMatching, pairwiseAllocate, badgeholders, eligibleVoters,
  paramValue, GOVERNABLE,
} from './funding';
import {
  PlanNode, OverlapRecord,
  isNeed, inferCapital, effectiveStatus, trustEdges,
  earnedRecognition, eigenTrust, successfulCoordinationsPerWeek,
  resolvePlace, quorumMet, countsForQuorum,
} from './coordination';
import { ecocycleStage, ecocycleTraps } from './data/ecocycle.ts';
import { enactmentStats } from './data/knowledge.ts';
import { SOURCES, evidenceBoost } from './oracle';
import { latestTrustEpoch } from './trustgraph.js';
import { frozenFundingRows, frozenFundingRowsForRounds } from './allocation.ts';
import { deliveryFunnel, isDemo } from './delivery.ts';
import { list, listWhere, listWhereBatch, ledgerEventsMentioning, ledgerTail, ledgerVerifyIncremental } from './store.js';
import type { Env } from './index.js';

// Volunteer-time benchmark (treasury lane): ONS Household Satellite
// Accounts 2017 rate, as cited by NCVO and the DCMS volunteering-value
// methodology (replacement-cost method). Applied only to GB-placed
// cards — no cited Kenya rate is carried yet, an honest gap.
export const VOLUNTEER_GB = {
  key: 'GB', hourRate: 14.43, currency: 'GBP',
  source: 'ONS Household Satellite Accounts (2017)',
  riskPerHome: 30_000, riskSource: 'Environment Agency / ABI (2025)',
};
export const GB_PLACE = /shrewsbury|severn|london|england|britain|uk\b|manchester|bristol|oxford|cardiff|edinburgh|birmingham|leeds|glasgow|hebden|calder|thorntree|middlesbrough|yorkshire/i;

// Which store slices are exportable as datasets.
export const DATASET_SOURCES: Record<string, { kind: string; describe: string }> = {
  plannodes:    { kind: 'plannode',    describe: 'plan graph nodes — actions, needs, offers, outcomes' },
  signals:      { kind: 'signal',      describe: 'support/interest/field-report signals' },
  donations:    { kind: 'donation',    describe: 'donation records incl. settlement refs' },
  'oracle-checks': { kind: 'oracle-check', describe: 'evidence scores per node per source' },
  overlaps:     { kind: 'overlap',     describe: 'detected overlap/complement records' },
  appreciations:{ kind: 'appreciation',describe: 'pairwise appreciation edges' },
};

export interface Snapshot { nodeId: string; key?: string; source: string; value: number; unit: string; at: string }

// Donations + derived match per need node (match is computed per round,
// mapped back by needNodeId). Shared by the deck and /metrics.
export async function fundingMaps(env: Env) {
  const [dons, rnds, pledges, nodes] = (await listWhereBatch(env.DB, [
    { kind: 'donation' }, { kind: 'round' }, { kind: 'pledge' },
    { kind: 'plannode', where: "json_extract(json,'$.possibilityId') IS NOT NULL" },
  ])) as [Donation[], FundingRound[], Pledge[], PlanNode[]];
  const matchByNeed = new Map<string, { needNodeId: string; amount: number; currency: string }>();
  const needPoss = new Map(nodes.filter((n) => n.possibilityId != null)
    .map((n) => [n.id, n.possibilityId!]));
  // Demand gate + endowment: locked rounds contribute no match — proven
  // demand before treasury flows (Commons mechanic); endowment never
  // allocates its locked principal.
  const allocating = rnds.filter((r) =>
    !r.endowment && roundDemand(r, pledges, needPoss).active);
  const rowsByRound = await frozenFundingRowsForRounds(env, allocating, dons);
  for (const r of allocating) {
    for (const a of rowsByRound.get(r.id) ?? []) {
      // Two rounds can fund the same need — matches accumulate per currency.
      const key = `${a.needNodeId}|${r.matchingFund.currency}`;
      const prev = matchByNeed.get(key);
      matchByNeed.set(key, { needNodeId: a.needNodeId,
        amount: (prev?.amount ?? 0) + a.match, currency: r.matchingFund.currency });
    }
  }
  return { dons, rnds, matchByNeed };
}

// Round allocation dispatcher — 'lr' is classic quadratic; 'pairwise'
// discounts coordinated donor pairs via the appreciation trust graph +
// bound-wallet clusters (Phase A moat). Conviction adds time-weight.
export async function allocFor(env: Env, round: FundingRound, donations: Donation[]) {
  return frozenFundingRows(env, round, donations);
}

/* ── loaders ──────────────────────────────────────────────────────── */

// Pure review-metric helpers — extracted for boundary tests (2026-11-30
// review found all three definitions leaky).
// ADR numerator: actions that FOLLOW an intervention on the same target
// within 72h — an action before the intervention can't be its response.
export function adrWithinWindow(
  actions: { possibilityId: string; at: string }[],
  interventions: { targetId: string; at: string }[],
  windowMs = 72 * 3_600_000,
): number {
  return actions.filter((a) =>
    interventions.some((x) => x.targetId === a.possibilityId
      && Date.parse(a.at) >= Date.parse(x.at)
      && Date.parse(a.at) - Date.parse(x.at) < windowMs)).length;
}

// Resilience: actors re-declaring AFTER their own card expired — the new
// declaration must postdate the expired card's deadline, not coexist.
export function resilientDeclarers(
  statuses: { p: Possibility; s: string }[],
): string[] {
  const expiredDeadline = new Map<string, number>();
  for (const x of statuses.filter((x) => x.s === 'expired')) {
    const d = Date.parse(x.p.deadline ?? x.p.createdAt);
    expiredDeadline.set(x.p.declarerId,
      Math.max(d, expiredDeadline.get(x.p.declarerId) ?? 0));
  }
  return [...expiredDeadline.keys()].filter((a) =>
    statuses.some((x) => x.p.declarerId === a && x.s !== 'expired'
      && Date.parse(x.p.createdAt) > (expiredDeadline.get(a) ?? 0)));
}

// Viable encounters (documented formula): positive outcome on a card
// that is ATTESTED and UNDISPUTED — positive reports and completion
// alone are not the formula.
export function viableCards(
  outcomes: { outcome: string; possibilityId: string }[],
  atts: Attestation[],
  claims: ImpactClaim[],
  disputes: Dispute[],
  nodeToPoss: Map<string, string | undefined>,
): Set<string> {
  const claimToPoss = new Map(claims.map((c) => [c.id, c.possibilityId]));
  const attPoss = (a: Attestation) =>
    (a.nodeId && nodeToPoss.get(a.nodeId))
    || (a.claimId && claimToPoss.get(a.claimId)) || undefined;
  const attestedSet = new Set(atts.map(attPoss).filter(Boolean) as string[]);
  const attIdToPoss = new Map(atts.map((a) => [a.id, attPoss(a)]));
  const disputedSet = new Set(disputes
    .filter((d) => d.state === 'open')
    .map((d) => d.targetKind === 'claim' ? claimToPoss.get(d.targetId)
      : d.targetKind === 'attestation' ? attIdToPoss.get(d.targetId)
      : undefined).filter(Boolean) as string[]);
  return new Set(outcomes
    .filter((o) => o.outcome === 'positive'
      && attestedSet.has(o.possibilityId) && !disputedSet.has(o.possibilityId))
    .map((o) => o.possibilityId));
}

// GET /metrics — north-star + funnel metrics incl. valueByCurrency.
export async function loadMetrics(env: Env) {
  const [baseRows, funding] = await Promise.all([
    listWhereBatch(env.DB, [
      { kind: 'possibility' }, { kind: 'participation' }, { kind: 'appreciation' },
      { kind: 'overlap' },
      { kind: 'plannode', where: "json_extract(json,'$.possibilityId') IS NOT NULL" },
    ]),
    fundingMaps(env),
  ]);
  const [poss, parts, apps, recs, nodes] = baseRows as [
    Possibility[], Participation[], Appreciation[], OverlapRecord[], PlanNode[],
  ];
  const { dons, matchByNeed } = funding;
  const now = Date.now();
  // Demo separation (MKT-03): seeded fixtures never pass as real outcomes —
  // headline counts run on non-demo cards; the demo tally is reported
  // alongside so the exclusion is auditable, not silent.
  const demoCount = poss.filter((p) => isDemo(p)).length;
  const statuses = poss.filter((p) => !isDemo(p))
    .map((p) => ({ p, s: effectiveStatus(p, now) }));
  const activated = statuses.filter((x) => x.s === 'quorum' || x.s === 'completed').length;
  const completedIds = new Set(statuses.filter((x) => x.s === 'completed').map((x) => x.p.id));
  const completedParts = parts.filter((x) => completedIds.has(x.possibilityId)).length;
  const completedApps = apps.filter((a) => a.possibilityId && completedIds.has(a.possibilityId)).length;
  const first = Math.min(...statuses.map((x) => Date.parse(x.p.createdAt)), now);
  const weeks = Math.max(1, (now - first) / (7 * 86_400_000));
  const voucherCountQuery = env.DB.prepare(
    "SELECT COUNT(*) AS n FROM entities WHERE kind='voucher' AND json_extract(json,'$.source')='clc'",
  ).first<{ n: number }>();
  const [metricRows, voucherCountRow] = await Promise.all([
    listWhereBatch(env.DB, [
    { kind: 'pass' }, { kind: 'question' }, { kind: 'decision' }, { kind: 'referral' },
    { kind: 'interest' }, { kind: 'test' }, { kind: 'council-seat' },
    // CLC lane — filtered reads, projections only (source:'clc'). The voucher
    // mirror can be thousands of rows; only its count is displayed, so SQL
    // counts it instead of paying JSON.parse for every row inside the Worker.
    { kind: 'commitment-pool', where: "json_extract(json,'$.source')='clc'" },
    { kind: 'clc-track' },
    { kind: 'pool-exchange', where: "json_extract(json,'$.source')='clc'" },
    // Self-reported coordination hours — the leverage denominator.
    { kind: 'coordination-effort' },
    // Beacon-review lane — outcomes (surveyed outcomes), exposures
    // (OIR denominator), interventions (ADR denominator).
    { kind: 'outcome-report' }, { kind: 'exposure' }, { kind: 'intervention' },
    // viable-encounter inputs — the documented formula is attested AND
    // undisputed AND positive, not positive+completed (2026-11-30 review).
    { kind: 'attestation' }, { kind: 'claim' }, { kind: 'dispute' },
    // Reads reused below for evidence coverage and the delivery funnel;
    // keeping them in this one batch is what lets /impact fit the free-plan
    // subrequest ceiling through the cross-account D1 proxy.
    { kind: 'oracle-check', where: "json_extract(json,'$.nodeId') IN (SELECT id FROM entities WHERE kind='plannode' AND json_extract(json,'$.possibilityId') IS NOT NULL)" },
    { kind: 'pledge' }, { kind: 'advance' }, { kind: 'disruption' },
    ]),
    voucherCountQuery,
  ]);
  const clcVoucherCount = Number(voucherCountRow?.n ?? 0);
  const [passes, questions, decisions, referrals, interests, tests, seats,
    clcPools, clcTracks, clcExchanges, efforts,
    outcomes, exposures, interventions,
    metricAtts, metricClaims, metricDisputes,
    checks, pledges, advances, disruptions] = metricRows as [
    Pass[], Question[], CouncilDecision[], Referral[], Interest[], TestCard[], CouncilSeat[],
    CommitmentPool[], { id: string; status: string }[], PoolExchange[],
    CoordinationEffort[], OutcomeReport[], Exposure[], Intervention[],
    Attestation[], ImpactClaim[], Dispute[], OracleCheck[], Pledge[], Advance[], Disruption[],
  ];
  const expiringSoon = statuses.filter((x) =>
    (x.s === 'active' || x.s === 'draft') && x.p.deadline
    && Date.parse(x.p.deadline) - now < 3 * 86_400_000).length;
  // Surpass-gates (docs/hackathon/COMPETITIVE.md) — all live-computable:
  // questionResolutionRate: share of questions answered on activated
  // cards; decisionRationaleCoverage: decided decisions carrying a
  // recorded rationale (1.0 by construction — rationale is mandatory);
  // referralConversion: referred actors who joined or showed interest;
  // compostedCount: expired cards released back to the commons.
  const activatedIdSet = new Set(statuses
    .filter((x) => x.s === 'quorum' || x.s === 'completed').map((x) => x.p.id));
  const actQs = questions.filter((q) => activatedIdSet.has(q.possibilityId));
  const decided = decisions.filter((d) => d.state === 'decided');
  const converted = referrals.filter((r) =>
    parts.some((x) => x.possibilityId === r.possibilityId && x.actor === r.toActor)
    || interests.some((i) => i.possibilityId === r.possibilityId && i.actor === r.toActor)).length;
  // Evidence coverage: quorum/completed cards carrying at least one
  // oracle check on their nodes or a filed completion report.
  const nodeToPoss = new Map(nodes.map((n) => [n.id, n.possibilityId]));
  const checkedPoss = new Set(checks.map((c) => nodeToPoss.get(c.nodeId ?? '')).filter(Boolean));
  const activatedIds = statuses.filter((x) => x.s === 'quorum' || x.s === 'completed').map((x) => x.p);
  const withEvidence = activatedIds.filter((p) => checkedPoss.has(p.id) || !!p.report).length;
  const completed = statuses.filter((x) => x.s === 'completed').length;
  const payload: Record<string, unknown> = {
    possibilities: statuses.length, demoCards: demoCount,
    activated, expired: statuses.filter((x) => x.s === 'expired').length,
    cancelled: statuses.filter((x) => x.s === 'cancelled').length,
    quorumRate: statuses.length ? +(activated / statuses.length).toFixed(3) : 0,
    completionRate: activated ? +(completed / activated).toFixed(3) : 0,
    evidenceCoverage: activated ? +(withEvidence / activated).toFixed(3) : 0,
    appreciationRatio: completedParts ? +(completedApps / completedParts).toFixed(3) : 0,
    coordinationsPerWeek: +(activated / weeks).toFixed(3),
    successfulCoordinationsPerWeek: successfulCoordinationsPerWeek(statuses.map((x) => x.p), apps, now),
    expiringSoon, passesLogged: passes.length,
    complementsConfirmed: recs.filter((r) => r.kind === 'complement' && (r.status === 'confirmed' || r.status === 'coordinated')).length,
    questionResolutionRate: actQs.length
      ? +(actQs.filter((q) => q.state === 'answered').length / actQs.length).toFixed(3) : null,
    openQuestions: actQs.filter((q) => q.state === 'open').length,
    decisionRationaleCoverage: decided.length
      ? +(decided.filter((d) => (d.rationale ?? '').trim()).length / decided.length).toFixed(3) : null,
    referralConversion: referrals.length ? +(converted / referrals.length).toFixed(3) : null,
    compostedCount: statuses.filter((x) => x.s === 'expired').length,
    testsTotal: tests.length,
    testResolutionRate: tests.length
      ? +(tests.filter((x) => x.state === 'passed' || x.state === 'failed').length
        / tests.length).toFixed(3) : null,
    // The ecocycle itself — stage counts + trap counts, derived from
    // status/quorum/report/deadline, never stored.
    ecocycle: (() => {
      const stages = { seed: 0, sprout: 0, maturity: 0, compost: 0 };
      let scarcityTrapped = 0, rigidityTrapped = 0;
      for (const { p, s } of statuses) {
        stages[ecocycleStage(s)]++;
        const partCount = parts.filter((x) => x.possibilityId === p.id && countsForQuorum(x)).length;
        const t = ecocycleTraps({
          status: s, quorumMet: quorumMet(p, nodes, recs, partCount).met,
          deadline: p.deadline, hasReport: !!p.report, now,
        });
        if (t.scarcity) scarcityTrapped++;
        if (t.rigidity) rigidityTrapped++;
      }
      return { stages, scarcityTrapped, rigidityTrapped };
    })(),
    // Delivery funnel (MKT-03 metrics surface): declared → quorum →
    // delivered → verified, plus on-time rate, sponsor retention and
    // rescued-share. Demo/seeded cards excluded from every count.
    delivery: deliveryFunnel({
      poss, parts, pledges, advances, disruptions,
      nodes, checks, attestations: metricAtts,
    }, now),
    // Participatory knowledge — Vervaeke's fourth kind, derived from the
    // ledger: role-scoped enactments (declared/joined/council/test-ran/
    // test-resolved) on cards that reached quorum. Not a stored claim —
    // a knowledge-type view over what actually happened.
    participatory: (() => {
      const actors = [...new Set([
        ...poss.map((p) => p.declarerId), ...parts.map((x) => x.actor),
        ...seats.map((s) => s.actor),
        ...tests.flatMap((x) => [x.runner, x.result?.actor]
          .filter((a): a is string => !!a)),
      ])];
      return enactmentStats({
        actors,
        possibilities: statuses.map(({ p, s }) => ({ ...p, status: s })),
        parts, seats, tests,
      });
    })(),
    // CLC integration — projected pool/voucher counts, attribution
    // tracks, and possibilities linked to a pool. Observations only;
    // on-chain state is authoritative (docs/CLC-INTEGRATION.md).
    clc: {
      pools: clcPools.length,
      activePools: clcPools.filter((p) => p.state === 'open').length,
      vouchers: clcVoucherCount,
      trackedTx: clcTracks.length,
      confirmedTx: clcTracks.filter((t) => t.status === 'confirmed').length,
      exchanges: clcExchanges.length,
      // Seal bits (SwapPool.sol): registry sealed = curation frozen —
      // the charter's "frozen parameters" made legible.
      sealedPools: clcPools.filter((p) => (p.sealState ?? 0) !== 0).length,
      registrySealed: clcPools.filter((p) => ((p.sealState ?? 0) & 8) !== 0)
        .length,
      // Routing fabric — vouchers accepted by ≥2 pools are the paths a
      // multi-hop route could take; today's swaps are same-pool, but
      // this is the network's latent netting capacity.
      vouchersCurated: new Set(clcPools.flatMap((p) =>
        (p.accepted ?? []).map((a) => a.voucherId))).size,
      vouchersMultiPool: (() => {
        const n = new Map<string, number>();
        for (const p of clcPools) {
          for (const a of p.accepted ?? []) {
            n.set(a.voucherId, (n.get(a.voucherId) ?? 0) + 1);
          }
        }
        return [...n.values()].filter((c) => c > 1).length;
      })(),
      possibilitiesLinked: poss.filter((p) => p.clcPool).length,
    },
    // Coordination leverage — verified outcomes / human coordination
    // effort (the review's missing denominator). Effort is self-reported
    // (coordination-effort rows, always labeled); the ratio is null
    // until real data exists — never fabricated. byArm/byCohort are the
    // per-group funnel cuts a staggered-rollout readout needs.
    coordination: (() => {
      const effortHours = efforts.reduce((s, e) => s + e.hours, 0);
      const byArm: Record<string, { declared: number; quorum: number; completed: number; expired: number }> = {};
      const byCohort: Record<string, number> = {};
      for (const row of statuses) {
        const arm = row.p.arm ?? 'unclassified';
        (byArm[arm] ??= { declared: 0, quorum: 0, completed: 0, expired: 0 });
        const a = byArm[arm]!;
        a.declared++;
        if (row.s === 'quorum' || row.s === 'completed') a.quorum++;
        if (row.s === 'completed') a.completed++;
        if (row.s === 'expired') a.expired++;
        if (row.p.cohort) byCohort[row.p.cohort] = (byCohort[row.p.cohort] ?? 0) + 1;
      }
      // k-anonymity disclosure control (NIST SP 800-188 / StatsCan):
      // group cells below 5 stay blank-on-purpose — a suppressed chip
      // is the floor working, not a bug. Complementary suppression:
      // if exactly one group is hidden and the total is public, that
      // group is arithmetically recoverable — hide the next-smallest.
      const suppress = <T extends Record<string, number>>(groups: [string, T][]) => {
        const sized = groups.map(([k, v]) => {
          const n = Object.values(v).find((x) => x > 0) ?? 0;
          return [k, n, v] as [string, number, T];
        }).sort((a, b) => a[1] - b[1]);
        const hidden = new Set(sized.filter(([, n]) => n < 5).map(([k]) => k));
        if (hidden.size === 1 && sized.length > 1) {
          const nextSmall = sized.find(([k, n]) => !hidden.has(k) && n > 0);
          if (nextSmall) hidden.add(nextSmall[0]);
        }
        return Object.fromEntries(groups.map(([k, v]) =>
          [k, hidden.has(k) ? { suppressed: true } : v]));
      };
      const suppressedArm = suppress(Object.entries(byArm));
      const suppressedCohort = suppress(Object.entries(byCohort)
        .map(([k, n]) => [k, { declared: n }]));

      // Composite layer — every metric null-honest: a missing
      // denominator reports null + the gap stays named, never filled
      // with an inferred value. Formulas follow the review vocabulary
      // (docs/METRIC-MAP.md maps each to its export records).
      const declaredN = poss.length;
      const intentActions = parts.length + interests.length;
      const minimalFac = statuses.filter((x) => x.p.facilitation === 'minimal');
      const classifiedFac = statuses.filter((x) => x.p.facilitation);
      const referredJoins = referrals.filter((r) =>
        parts.some((x) => x.possibilityId === r.possibilityId && x.actor === r.toActor)
        || interests.some((x) => x.possibilityId === r.possibilityId && x.actor === r.toActor));
      // ADR: actions within 72h of an intervention on the same target.
      const intervened = new Set(interventions
        .filter((x) => x.targetKind === 'possibility').map((x) => x.targetId));
      const adrNumerator = adrWithinWindow(
        [...parts, ...interests].filter((a) => intervened.has(a.possibilityId)),
        interventions);
      // concentration: top-decile pseudonymous actor share of joins.
      const joinCounts = new Map<string, number>();
      for (const x of parts) joinCounts.set(x.actor, (joinCounts.get(x.actor) ?? 0) + 1);
      const joinSorted = [...joinCounts.values()].sort((a, b) => b - a);
      const topN = Math.max(1, Math.ceil(joinSorted.length * 0.1));
      // resilience: actors re-declaring AFTER an expiry of their own.
      const expiredDeclarers = new Set(
        statuses.filter((x) => x.s === 'expired').map((x) => x.p.declarerId));
      const resilient = resilientDeclarers(statuses);
      // ORR: actors with repeat joins on facilitation-minimal cards,
      // over actors with any first action — null until an arm exists.
      const minFacIds = new Set(minimalFac.map((x) => x.p.id));
      const minFacActors = new Map<string, number>();
      for (const x of parts.filter((p) => minFacIds.has(p.possibilityId))) {
        minFacActors.set(x.actor, (minFacActors.get(x.actor) ?? 0) + 1);
      }
      const firstActionActors = new Set(parts.map((x) => x.actor));
      const viableSurveyed = viableCards(outcomes, metricAtts, metricClaims, metricDisputes, nodeToPoss);
      return {
        effortReports: efforts.length,
        effortHours: Math.round(effortHours * 100) / 100,
        selfReported: true as const,
        completedCards: completed,
        // Outcomes per self-reported coordination hour — directional,
        // not causal: the platform can't observe offline effort.
        leveragePerHour: effortHours > 0
          ? +(completed / effortHours).toFixed(4) : null,
        funnelByArm: suppressedArm,
        declaredByCohort: suppressedCohort,
        suppressionFloor: 5,
        // The review's metric vocabulary — see docs/METRIC-MAP.md.
        intentToEncounter: declaredN ? +(activated / declaredN).toFixed(4) : null,
        oir: exposures.length ? +(intentActions / exposures.length).toFixed(4) : null,
        siir: classifiedFac.length
          ? +(minimalFac.length / classifiedFac.length).toFixed(4) : null,
        orr: minFacIds.size
          ? +([...minFacActors.values()].filter((n) => n > 1).length
            / Math.max(1, firstActionActors.size)).toFixed(4) : null,
        adr: interventions.length
          ? +(adrNumerator / Math.max(1, intentActions)).toFixed(4) : null,
        organicInviteRate: referrals.length
          ? +(referredJoins.length / referrals.length).toFixed(4) : null,
        viableRateSurveyed: outcomes.length
          ? +([...viableSurveyed].filter((id) => completedIds.has(id)).length
            / Math.max(1, completed)).toFixed(4) : null,
        concentration: {
          top10pctShare: parts.length
            ? +(joinSorted.slice(0, topN).reduce((a, b) => a + b, 0)
              / parts.length).toFixed(4) : null,
          actors: joinCounts.size,
        },
        resilienceRate: expiredDeclarers.size
          ? +(resilient.length / expiredDeclarers.size).toFixed(4) : null,
      };
    })(),
    // Monetary value, per currency (never converted) — committed and
    // matched are ledger-derived; volunteer time is declared hours ×
    // the cited ONS rate where the card places in GB. Aggregated per
    // card so rates stay local.
    ...(() => {
      const possByNeed = new Map(nodes.filter((n) => n.kind === 'need')
        .map((n) => [n.id, n.possibilityId]));
      const acc: Record<string, { committed: number; matched: number; inKind: number; volunteerTime: number; total: number; asked: number; riskAvoided: number; leverage: number; riskPerUnit: number; capitals?: { financial: number; human: number; social: number; natural: number } }> = {};
      let hoursTotal = 0;
      for (const p of poss) {
        const mine = parts.filter((x) => x.possibilityId === p.id && countsForQuorum(x));
        const v = valueCoordinated({
          hours: mine.map((x) => x.hours ?? 0).filter((h) => h > 0),
          donations: dons.filter((d) => possByNeed.get(d.needNodeId) === p.id)
            .map((d) => ({ amount: d.amount, currency: d.currency })),
          matched: [...matchByNeed.values()].filter((m) => possByNeed.get(m.needNodeId) === p.id)
            .map((m) => ({ amount: m.amount, currency: m.currency })),
          inKind: nodes.filter((n) => n.possibilityId === p.id && n.kind === 'offer' && n.budget != null)
            .map((n) => ({ amount: n.budget!,
              currency: n.budgetCurrency ?? (GB_PLACE.test(p.place ?? '') ? 'GBP' : 'USD') })),
          needsCost: nodes.filter((n) => n.possibilityId === p.id && n.kind === 'need' && n.budget != null)
            .map((n) => ({ amount: n.budget!,
              currency: n.budgetCurrency ?? (GB_PLACE.test(p.place ?? '') ? 'GBP' : 'USD') })),
          householdsProtected: p.householdsProtected,
          benchmark: GB_PLACE.test(p.place ?? '') ? VOLUNTEER_GB : undefined,
        });
        hoursTotal += v.hoursTotal;
        for (const [cur, cv] of Object.entries(v.byCurrency)) {
          const a = (acc[cur] ??= { committed: 0, matched: 0, inKind: 0, volunteerTime: 0, total: 0, asked: 0, riskAvoided: 0, leverage: 0, riskPerUnit: 0 });
          a.committed += cv.committed; a.matched += cv.matched;
          a.inKind += cv.inKind; a.volunteerTime += cv.volunteerTime; a.total += cv.total;
          a.asked += cv.asked; a.riskAvoided += cv.riskAvoided;
          if (cv.capitals) {
            const cap = (a.capitals ??= { financial: 0, human: 0, social: 0, natural: 0 });
            cap.financial += cv.capitals.financial; cap.human += cv.capitals.human;
            cap.social += cv.capitals.social; cap.natural += cv.capitals.natural;
          }
        }
      }
      // Ratios are derived post-sum — they must never be summed across cards.
      for (const a of Object.values(acc)) {
        a.leverage = a.committed > 0 ? Math.round(a.total / a.committed * 100) / 100 : 0;
        a.riskPerUnit = a.total > 0 && a.riskAvoided > 0 ? Math.round(a.riskAvoided / a.total * 100) / 100 : 0;
      }
      for (const a of Object.values(acc)) {
        for (const k of Object.keys(a) as (keyof typeof a)[])
          if (k !== 'capitals') (a[k] as number) = Math.round((a[k] as number) * 100) / 100;
        if (a.capitals)
          for (const k of Object.keys(a.capitals) as (keyof typeof a.capitals)[])
            a.capitals[k] = Math.round(a.capitals[k] * 100) / 100;
      }
      return { valueByCurrency: acc, declaredHoursTotal: Math.round(hoursTotal * 100) / 100 };
    })(),
  };
  return payload;
}

// GET /commitments — {commitments, byCapital}; params = URLSearchParams
// (role/org/unmet filters).
export async function loadCommitments(env: Env, params: URLSearchParams,
  cache?: { nodes?: PlanNode[]; overlaps?: OverlapRecord[] }) {
  const nodes = cache?.nodes ?? await list<PlanNode>(env.DB, 'plannode');
  const recs = cache?.overlaps ?? await list<OverlapRecord>(env.DB, 'overlap');
  const matchedBy = new Map<string, number>();
  for (const r of recs) {
    if (r.kind === 'complement' && (r.status === 'confirmed' || r.status === 'coordinated'))
      matchedBy.set(r.nodeIds[0]!, (matchedBy.get(r.nodeIds[0]!) ?? 0) + 1);
  }
  const org = params.get('org');
  const rows = nodes
    .filter((n) => n.kind === 'offer' || n.kind === 'need' || isNeed(n))
    .map((n) => ({
      ...n,
      role: n.kind === 'offer' ? 'offer' : 'need',
      inferred: n.kind === 'action',      // verb-inferred, not declared
      offersMatched: n.kind === 'offer' ? undefined : (matchedBy.get(n.id) ?? 0),
      capital: inferCapital(n),           // explicit field or heuristic
    }))
    .filter((n) => !params.get('role') || n.role === params.get('role'))
    .filter((n) => !org || n.orgIds.some((o) => o.includes(org)))
    .filter((n) => params.get('unmet') !== '1' || (n.role === 'need' && !n.offersMatched));
  const byCapital: Record<string, number> = {};
  for (const n of rows) if (n.capital) byCapital[n.capital] = (byCapital[n.capital] ?? 0) + 1;
  return { commitments: rows, byCapital };
}

// GET /resources — every published offer + contribution count.
export async function loadResources(env: Env,
  cache?: { nodes?: PlanNode[]; overlaps?: OverlapRecord[] }) {
  const nodes = cache?.nodes ?? await list<PlanNode>(env.DB, 'plannode');
  const recs = cache?.overlaps ?? await list<OverlapRecord>(env.DB, 'overlap');
  const times = new Map<string, number>();
  for (const r of recs)
    if (r.kind === 'complement' && (r.status === 'confirmed' || r.status === 'coordinated'))
      times.set(r.nodeIds[1]!, (times.get(r.nodeIds[1]!) ?? 0) + 1);
  const resources = nodes.filter((n) => n.kind === 'offer').map((o) => ({
    id: o.id, label: o.label, owner: o.orgIds[0] ?? 'unknown',
    terms: o.terms, capacity: o.capacity, capital: inferCapital(o),
    timesContributed: times.get(o.id) ?? 0, source: o.source,
  }));
  return { resources };
}

// GET /trust — {rule, edges, mutual, actors, epoch}.
export async function loadTrust(env: Env) {
  const [apps, credits, epoch] = await Promise.all([
    list<Appreciation>(env.DB, 'appreciation'),
    list<AssuranceCredit>(env.DB, 'assurance-credit'),
    latestTrustEpoch(env.DB),
  ]);
  const edges = trustEdges(apps);
  const earned = earnedRecognition(edges, credits);
  const vec = eigenTrust(edges);   // uniform seed — global scores
  const actorIds = new Set<string>([
    ...Object.keys(earned), ...edges.flatMap((e) => [e.from, e.to]),
    ...credits.map((c) => c.actor),
  ]);
  const rule = 'mutual recognition = min(a→b, b→a); recognition ∝ √earned (Bloom √-norm); propagation: EigenTrust';
  return {
    rule,
    // Latest committed epoch — the journal a decision can pin. Scores
    // above are live-derived; the epoch's are frozen and recomputable
    // (docs/TRUSTGRAPH.md).
    epoch: epoch ? {
      epoch: epoch.epoch, cut: epoch.cut,
      inputHash: epoch.inputHash, paramsHash: epoch.paramsHash,
      outputRoot: epoch.outputRoot, totalValue: epoch.totalValue,
      scoresHash: epoch.scoresHash,
      verify: {
        inputs: `/trust/epochs/${epoch.epoch}/inputs.json`,
        scores: `/trust/epochs/${epoch.epoch}/scores.json`,
      },
    } : null,
    edges, mutual: edges.filter((e) => e.mutual > 0),
    actors: [...actorIds].map((id) => ({
      id, earned: earned[id] ?? 0,
      trustScore: +((vec[id] ?? 0) / Math.max(...Object.values(vec), 1e-9)).toFixed(4),
      assuranceCredits: credits.filter((c) => c.actor === id).length,
    })).sort((a, b) => b.trustScore - a.trustScore || b.earned - a.earned),
  };
}

// GET /actors — the directory rows (id, created, joined, earned, trust).
export async function loadActorsDirectory(env: Env) {
  const [poss, parts, apps, credits] = await Promise.all([
    list<Possibility>(env.DB, 'possibility'), list<Participation>(env.DB, 'participation'),
    list<Appreciation>(env.DB, 'appreciation'), list<AssuranceCredit>(env.DB, 'assurance-credit'),
  ]);
  const edges = trustEdges(apps);
  const vec = eigenTrust(edges);
  const mean = Object.values(vec).length
    ? Object.values(vec).reduce((a, b) => a + b, 0) / Object.values(vec).length : 0;
  const earnedMap = earnedRecognition(edges, credits);
  const actorIds = new Set<string>([
    ...poss.map((p) => p.declarerId), ...parts.map((x) => x.actor),
    ...apps.flatMap((a) => [a.fromActor, a.toActor]),
    ...credits.map((c) => c.actor),
  ]);
  return [...actorIds].map((aid) => ({
    id: aid,
    created: poss.filter((p) => p.declarerId === aid).length,
    joined: parts.filter((x) => x.actor === aid).length,
    earned: earnedMap[aid] ?? 0,
    trustScore: mean > 0 ? +((vec[aid] ?? 0) / mean).toFixed(4) : 0,
  }));
}

// GET /rounds — the list view the JSON/HTML handler assembled.
export async function loadRoundsView(env: Env) {
  const rounds = await list<FundingRound>(env.DB, 'round');
  const [dons, pledges, rnodes] = await Promise.all([
    list<Donation>(env.DB, 'donation'), list<Pledge>(env.DB, 'pledge'),
    list<PlanNode>(env.DB, 'plannode'),
  ]);
  const needPoss = new Map(rnodes.filter((n) => n.possibilityId != null)
    .map((n) => [n.id, n.possibilityId!]));
  const gates = new Map(rounds.map((r) => [r.id, roundDemand(r, pledges, needPoss)]));
  const endow = endowmentAccrual(rounds, dons);
  return { rounds, dons, gates, endow };
}

// GET /retro — retro rounds + EigenTrust-derived badgeholders.
export async function loadRetro(env: Env) {
  const rounds = await list<RetroRound>(env.DB, 'retroround');
  const apps = await list<Appreciation>(env.DB, 'appreciation');
  const badgeholderList = badgeholders(trustEdges(apps), 8);
  const rule = 'badgeholders = top EigenTrust on the appreciation graph; quadratic ballot on attested claims';
  return { rounds, badgeholders: badgeholderList, rule };
}

// GET /governance — proposals, ballots, params + the eligible cohort.
export async function loadGovernance(env: Env) {
  const [proposals, ballots, params, govApps] = await Promise.all([
    list<GovernanceProposal>(env.DB, 'gov-proposal'),
    list<GovernanceBallot>(env.DB, 'gov-ballot'),
    list<GovernanceParam>(env.DB, 'gov-param'),
    list<Appreciation>(env.DB, 'appreciation'),
  ]);
  return {
    proposals, ballots, params,
    governable: GOVERNABLE, eligibleVoters: eligibleVoters(trustEdges(govApps)),
  };
}

// GET /streams — recurring support + yield streams.
export async function loadStreams(env: Env) {
  const [streams, yieldStreams] = await Promise.all([
    list<RecurringSupport>(env.DB, 'recurring-support'),
    list<YieldStream>(env.DB, 'yieldstream'),
  ]);
  return { streams, yieldStreams };
}

// GET /datasets — releases + available slices.
export async function loadDatasets(env: Env) {
  const releases = await list<DatasetRelease>(env.DB, 'dataset-release');
  const available = Object.fromEntries(
    Object.entries(DATASET_SOURCES).map(([k, v]) => [k, v.describe]));
  return { releases, available };
}

const sourceRows = (env: Env, snapshots: (Snapshot & { latest?: { at: string } })[]) =>
  SOURCES.map((s) => ({
    ...s,
    configured: s.needs ? !!env[s.needs as 'OPENAQ_API_KEY'] : true,
    lastFetch: snapshots.filter((x) => x.source === s.source).at(-1)?.latest?.at ?? null,
  }));

// Source registry rows — provenance + configured/lastFetch status.
export async function loadSources(env: Env) {
  const snapshots = await list<Snapshot & { latest?: { at: string } }>(env.DB, 'oracle-snapshot');
  return sourceRows(env, snapshots);
}

// Impact-hub evidence summary. The page renders only the latest twenty
// readings, so shipping/parsing all ~800 checks on a cold render needlessly
// blows the free-plan CPU budget. SQL performs the ordering/counting; the
// exact total travels separately as checkCount.
export async function loadEvidenceSummary(env: Env, limit = 20) {
  const rs = await env.DB.batch([
    env.DB.prepare("SELECT COUNT(*) AS n FROM entities WHERE kind='oracle-check'"),
    env.DB.prepare(
      "SELECT json FROM entities WHERE kind='oracle-check' ORDER BY json_extract(json,'$.at') DESC, id DESC LIMIT ?",
    ).bind(limit),
    env.DB.prepare("SELECT json FROM entities WHERE kind='oracle-snapshot' ORDER BY id"),
  ]);
  const countRow = (rs[0]?.results?.[0] ?? null) as { n?: number } | null;
  const checks = (((rs[1] as { results?: { json?: unknown }[] } | undefined)?.results ?? [])
    .map((row) => JSON.parse(String(row.json)) as OracleCheck & { nodeId?: string }));
  const snapshots = (((rs[2] as { results?: { json?: unknown }[] } | undefined)?.results ?? [])
    .map((row) => JSON.parse(String(row.json)) as Snapshot & { latest?: { at: string } }));
  const ids = [...new Set(checks.map((c) => c.nodeId).filter((x): x is string => !!x))];
  const reads = [];
  for (let i = 0; i < ids.length; i += 90) {
    const slice = ids.slice(i, i + 90);
    reads.push({ kind: 'plannode', where: `id IN (${slice.map(() => '?').join(',')})`, binds: slice });
  }
  const chunks = reads.length ? await listWhereBatch<PlanNode>(env.DB, reads) : [];
  return {
    checks, nodes: chunks.flat(), sources: sourceRows(env, snapshots),
    checkCount: Number(countRow?.n ?? checks.length),
  };
}

// GET /verify — open-evidence readings + their target nodes + sources.
// Only nodes the checks actually reference are loaded — shipping all
// ~3.7k plan nodes for a label lookup made /impact the heaviest render
// in the app (~2.6MB page-data, ~400ms CPU on a cold miss).
export async function loadEvidence(env: Env) {
  const [checks, sources] = await Promise.all([
    list<OracleCheck & { nodeId?: string }>(env.DB, 'oracle-check'),
    loadSources(env),
  ]);
  const ids = [...new Set(checks.map((c) => c.nodeId).filter((x): x is string => !!x))];
  const reads = [];
  for (let i = 0; i < ids.length; i += 90) {
    const slice = ids.slice(i, i + 90);
    reads.push({ kind: 'plannode', where: `id IN (${slice.map(() => '?').join(',')})`, binds: slice });
  }
  const chunks = reads.length ? await listWhereBatch<PlanNode>(env.DB, reads) : [];
  return { checks, nodes: chunks.flat(), sources };
}

// GET /ledger — verify result + recent events.
export async function loadLedgerSummary(env: Env) {
  const [verify, events] = await Promise.all([ledgerVerifyIncremental(env.DB), ledgerTail(env.DB)]);
  return { verify, events };
}

// Extra 1 — card ↔ hub links + the megaplan extras. For each
// possibility card: overlaps touching its plan nodes, rounds whose
// eligible needs it owns, committed donations + pledge count, claim
// id, report flag — plus the audit trail (ledger events naming the
// card), council seats, forum posts, appreciation notes, and the
// resolved geo point for the map.
export interface CardConnections {
  overlapCount: number;
  focusNodeId?: string;
  rounds: { id: string; title: string }[];
  committed: Record<string, number>;
  pledges: number;
  claimId?: string;
  hasReport: boolean;
  trail?: { seq: number; at: string; actor: string; kind: string }[];
  seats?: { actor: string; role: string }[];
  posts?: { id: string; parentId?: string; actor: string; kind: string; text: string; at: string }[];
  notes?: { from: string; to: string; note: string }[];
  geo?: { lat: number; lon: number };
  interestCount?: number;
  // Σ interest level ("how juiced") — demand depth, not just counts.
  interestHeat?: number;
  questions?: { id: string; actor: string; text: string; state: string;
    answer?: { actor: string; text: string; at: string } }[];
  decisions?: { id: string; title: string; mode: string; state: string;
    outcome?: string; rationale?: string; proposer: string;
    objections: number; responses: number }[];
  referredCount?: number;
  // Test cards on the card — belief/action/measure/failure experiments.
  tests?: { id: string; actor: string; belief: string; action: string;
    measure: string; failState: string; state: string;
    runner?: string; result?: { actor: string; text: string; at: string };
    questionId?: string }[];
  // Delivery ops — mobilization advances + disruption records on the card.
  advances?: { id: string; sponsor: string; holder?: string; amount: number;
    currency: string; purpose: string; state: string; needNodeId?: string }[];
  disruptions?: { id: string; kind: string; actor: string; note: string;
    resolvedAt?: string; at: string }[];
  // Viewer-scoped "do I know a nerd" suggestions — filled edge-side by
  // the deck handler (needs the viewer's trust edges), never here.
  suggest?: { actor: string; offer: string; need: string }[];
  personal?: { joined: boolean; interested: boolean; recognized: number; near?: string; newSince: number; lastEvent?: string; referred?: string };
}
export async function loadCardConnections(
  env: Env,
  cards: { id: string; report?: unknown; place?: string; h3?: string }[],
  pre?: {
    nodes: PlanNode[]; recs: OverlapRecord[]; dons: Donation[];
    apps: Appreciation[]; interests: Interest[];
  },
): Promise<Record<string, CardConnections>> {
  const [nodes, recs, rounds, dons, pledges, claims, events, seats, posts, apps, interests, questions, decisions, referrals, tests, advances, disruptions] = await Promise.all([
    pre?.nodes ?? list<PlanNode>(env.DB, 'plannode'),
    pre?.recs ?? list<OverlapRecord>(env.DB, 'overlap'),
    list<FundingRound>(env.DB, 'round'),
    pre?.dons ?? list<Donation>(env.DB, 'donation'),
    list<Pledge>(env.DB, 'pledge'), list<ImpactClaim>(env.DB, 'claim'),
    ledgerEventsMentioning(env.DB, 'poss-'), list<CouncilSeat>(env.DB, 'council-seat'),
    list<ForumPost>(env.DB, 'forum-post'),
    pre?.apps ?? list<Appreciation>(env.DB, 'appreciation'),
    pre?.interests ?? list<Interest>(env.DB, 'interest'),
    list<Question>(env.DB, 'question'),
    list<CouncilDecision>(env.DB, 'decision'),
    list<Referral>(env.DB, 'referral'),
    list<TestCard>(env.DB, 'test'),
    list<Advance>(env.DB, 'advance'),
    list<Disruption>(env.DB, 'disruption'),
  ]);
  const out: Record<string, CardConnections> = {};
  for (const card of cards) {
    const myNodes = nodes.filter((n) => n.possibilityId === card.id);
    const myNodeIds = new Set(myNodes.map((n) => n.id));
    const myNeeds = myNodes.filter((n) => n.kind === 'need');
    const myNeedIds = new Set(myNeeds.map((n) => n.id));
    const myOverlaps = recs.filter((r) => r.status !== 'rejected'
      && r.nodeIds.some((id) => myNodeIds.has(id)));
    const committed: Record<string, number> = {};
    for (const d of dons)
      if (myNeedIds.has(d.needNodeId))
        committed[d.currency] = (committed[d.currency] ?? 0) + d.amount;
    // Audit trail: ledger events whose payload names this card
    // (payload.id, payload.possibilityId) or one of its nodes.
    const trail = events.filter((e) => {
      const pl = e.payload as Record<string, unknown>;
      if (pl?.id === card.id || pl?.possibilityId === card.id) return true;
      if (typeof pl?.nodeId === 'string' && myNodeIds.has(pl.nodeId)) return true;
      if (typeof pl?.id === 'string' && myNodeIds.has(pl.id)) return true;
      return false;
    }).map((e) => ({ seq: e.seq, at: e.at, actor: e.actor, kind: e.kind }));
    const geo = resolvePlace(
      { id: card.id, place: card.place, h3: card.h3 }, nodes);
    out[card.id] = {
      overlapCount: myOverlaps.length,
      focusNodeId: myNeeds[0]?.id,
      rounds: rounds
        .filter((r) => r.eligibleNeedIds.some((id) => myNeedIds.has(id)))
        .map((r) => ({ id: r.id, title: r.title })),
      committed,
      pledges: pledges.filter((p) => p.possibilityId === card.id).length,
      claimId: claims.find((c) => c.possibilityId === card.id)?.id,
      hasReport: !!card.report,
      trail,
      seats: seats.filter((s) => s.possibilityId === card.id)
        .map((s) => ({ actor: s.actor, role: s.role })),
      posts: posts.filter((f) => f.possibilityId === card.id)
        .map((f) => ({ id: f.id, parentId: f.parentId, actor: f.actor, kind: f.kind, text: f.text, at: f.at })),
      notes: apps.filter((a) => a.possibilityId === card.id && a.note.trim())
        .map((a) => ({ from: a.fromActor, to: a.toActor, note: a.note })),
      interestCount: interests.filter((i) => i.possibilityId === card.id).length,
      interestHeat: interests.filter((i) => i.possibilityId === card.id)
        .reduce((s, i) => s + (i.level ?? 1), 0) || undefined,
      questions: questions.filter((q) => q.possibilityId === card.id)
        .map((q) => ({ id: q.id, actor: q.actor, text: q.text, state: q.state,
          ...(q.answer ? { answer: q.answer } : {}) })),
      decisions: decisions.filter((d) => d.possibilityId === card.id)
        .map((d) => ({ id: d.id, title: d.title, mode: d.mode, state: d.state,
          outcome: d.outcome, rationale: d.rationale, proposer: d.proposer,
          objections: d.responses.filter((r) => r.kind === 'objection').length,
          responses: d.responses.length })),
      referredCount: referrals.filter((r) => r.possibilityId === card.id).length,
      tests: tests.filter((x) => x.possibilityId === card.id)
        .map((x) => ({ id: x.id, actor: x.actor, belief: x.belief,
          action: x.action, measure: x.measure, failState: x.failState,
          state: x.state, runner: x.runner, result: x.result,
          questionId: x.questionId })),
      advances: advances.filter((a) => a.possibilityId === card.id)
        .map((a) => ({ id: a.id, sponsor: a.sponsor, holder: a.holder,
          amount: a.amount, currency: a.currency, purpose: a.purpose,
          state: a.state, needNodeId: a.needNodeId })),
      disruptions: disruptions.filter((d) => d.possibilityId === card.id)
        .map((d) => ({ id: d.id, kind: d.kind, actor: d.actor, note: d.note,
          resolvedAt: d.resolvedAt, at: d.at })),
      ...(geo ? { geo: { lat: geo.lat, lon: geo.lon } } : {}),
    };
  }
  return out;
}
