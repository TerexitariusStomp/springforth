import type { D1Database } from '@cloudflare/workers-types';
import { createHash } from 'node:crypto';
import {
  ActorWallet, AllocationSnapshot, AllocationSnapshotData, Appreciation, Donation,
  FundingRound, GovernanceParam, OracleCheck, RetroBallot, RetroRound, TrustEpochData,
} from './entities.ts';
import {
  allocateMatching, badgeholders, pairwiseAllocate, paramValue, tallyRound,
  type NodeMatch,
} from './funding.ts';
import { trustEdges, type TrustEdge } from './coordination.ts';
import { evidenceBoost } from './oracle.ts';
import { epochEdges, epochId } from './trustgraph.ts';
import { canonicalJson, sha256Canonical } from './canon.ts';
import { get, list } from './store.js';
import { evaluatorJob, type EvaluatorEnv } from './evaluator.ts';

export const ALLOCATION_SNAPSHOT_KIND = 'allocation-snapshot';
export const ALLOCATION_SNAPSHOT_DATA_KIND = 'allocation-snapshot-data';

type DbEnv = { DB: D1Database } & EvaluatorEnv;
type FundingComputation = {
  input: Record<string, unknown>;
  params: Record<string, unknown>;
  rows: NodeMatch[];
  mechanism: string;
};

const sortDonations = (donations: Donation[]) => [...donations].sort((a, b) =>
  a.id.localeCompare(b.id) || a.needNodeId.localeCompare(b.needNodeId)
  || a.donor.localeCompare(b.donor) || a.amount - b.amount || a.at.localeCompare(b.at));

const sortEdges = (edges: TrustEdge[]) => [...edges].sort((a, b) =>
  a.from.localeCompare(b.from) || a.to.localeCompare(b.to));

const capParam = (govParams: GovernanceParam[]) => {
  const raw = paramValue(govParams, 'qf.capPct');
  const n = Number(raw);
  return raw !== '' && Number.isFinite(n) && n > 0 ? n : undefined;
};

type FundingInputRows = {
  donations: Donation[];
  checksAll: OracleCheck[];
  govParams: GovernanceParam[];
  walletsAll: ActorWallet[];
  apps: Appreciation[];
};

function buildFundingComputationFromRows(
  round: FundingRound, rows: FundingInputRows, edges: TrustEdge[],
): FundingComputation {
  const { donations, checksAll, govParams, walletsAll } = rows;
  const eligible = new Set(round.eligibleNeedIds);
  const roundDonations = sortDonations(donations.filter((d) => d.roundId === round.id && eligible.has(d.needNodeId)));
  const checks = checksAll.filter((c) => c.nodeId && eligible.has(c.nodeId));
  const donorKeys = new Set(roundDonations.map((d) => d.donor.toLowerCase()));
  const actorWallets = walletsAll.filter((w) =>
    donorKeys.has(w.address.toLowerCase()) || donorKeys.has(w.actor.toLowerCase()));
  const evidenceOn = paramValue(govParams, 'evidence.boost') !== '0';
  const params = {
    mechanism: round.matchingMode,
    alpha: Number(paramValue(govParams, 'pairwise.alpha')) || 4,
    beta: Number(paramValue(govParams, 'pairwise.beta')) || 2,
    M: Number(paramValue(govParams, 'pairwise.M')) || 0.01,
    gamma: round.conviction ? Number(paramValue(govParams, 'conviction.gamma')) || 0.5 : 0,
    capPct: capParam(govParams) ?? null,
    evidenceBoost: evidenceOn,
    conviction: round.conviction === true,
    rounding: 'cent/toFixed(2)',
    identityPolicy: 'actor-wallet-v1',
  };
  const input = {
    spec: 'springforth.allocation-input/v1',
    subjectKind: 'funding-round',
    round: {
      id: round.id,
      matchingFund: round.matchingFund,
      eligibleNeedIds: [...round.eligibleNeedIds].sort(),
      opensAt: round.opensAt,
      closesAt: round.closesAt,
      matchingMode: round.matchingMode,
      conviction: round.conviction === true,
      trustEpoch: round.trustEpoch ?? null,
      endowment: round.endowment === true,
      socialGroups: round.socialGroups ?? null,
    },
    donations: roundDonations,
    trustEpoch: round.trustEpoch ?? null,
    trustEdgeProvenance: round.trustEpoch != null ? 'pinned-trust-epoch' : 'live-appreciation-graph-at-close',
    trustEdges: sortEdges(edges),
    actorWallets,
    oracleChecks: checks,
  };
  return { input, params, rows: computeFundingRows(input, params), mechanism: round.matchingMode };
}

export async function buildFundingComputation(
  env: DbEnv, round: FundingRound, donations: Donation[],
): Promise<FundingComputation> {
  const statements = [
    dbSelect(env.DB, 'oracle-check'),
    dbSelect(env.DB, 'gov-param'),
    dbSelect(env.DB, 'actor-wallet'),
    dbSelect(env.DB, 'appreciation'),
  ];
  if (round.trustEpoch != null)
    statements.push(env.DB.prepare(
      "SELECT json FROM entities WHERE kind='trust-epoch-data' AND id=?",
    ).bind(epochId(round.trustEpoch)));
  const rs = await env.DB.batch(statements);
  const checksAll = entityRows<OracleCheck>(rs[0]);
  const govParams = entityRows<GovernanceParam>(rs[1]);
  const walletsAll = entityRows<ActorWallet>(rs[2]);
  const apps = entityRows<Appreciation>(rs[3]);
  const trustData = round.trustEpoch != null ? entityRow<TrustEpochData>(rs[4]) : null;
  if (round.trustEpoch != null && !trustData)
    throw new Error(`pinned trust epoch ${round.trustEpoch} missing`);
  const edges = round.trustEpoch != null ? trustData!.edges : trustEdges(apps);
  return buildFundingComputationFromRows(round, { donations, checksAll, govParams, walletsAll, apps }, edges);
}

const dbSelect = (db: D1Database, kind: string) =>
  db.prepare('SELECT json FROM entities WHERE kind=? ORDER BY id').bind(kind);

type BatchResult = { results?: Record<string, unknown>[] };
const entityRows = <T,>(r: unknown): T[] =>
  (((r as BatchResult | undefined)?.results ?? []) as { json: string }[])
    .map((row) => JSON.parse(row.json) as T);
const entityRow = <T,>(r: unknown): T | null => entityRows<T>(r)[0] ?? null;

type LedgerCut = { seq: number; hash: string };

// Atomic input-read cut for a freeze. Route-level previews may be assembled
// piecemeal, but a hash-bearing allocation snapshot must describe one database
// instant. The ledger head and every mutable input table are read in the same
// D1 batch; pinned trust-epoch data is immutable but included so the package
// and cut are one coherent artifact.
async function readFundingCut(db: D1Database, round: FundingRound) {
  const statements = [
    db.prepare('SELECT seq, hash FROM ledger ORDER BY seq DESC LIMIT 1'),
    db.prepare("SELECT json FROM entities WHERE kind='donation' AND json_extract(json,'$.roundId')=? ORDER BY id").bind(round.id),
    db.prepare("SELECT json FROM entities WHERE kind='oracle-check' ORDER BY id"),
    db.prepare("SELECT json FROM entities WHERE kind='gov-param' ORDER BY id"),
    db.prepare("SELECT json FROM entities WHERE kind='actor-wallet' ORDER BY id"),
    db.prepare("SELECT json FROM entities WHERE kind='appreciation' ORDER BY id"),
  ];
  if (round.trustEpoch != null)
    statements.push(db.prepare("SELECT json FROM entities WHERE kind='trust-epoch-data' AND id=?").bind(epochId(round.trustEpoch)));
  const rs = await db.batch(statements);
  const head = (rs[0]?.results?.[0] ?? null) as LedgerCut | null;
  const trustData = round.trustEpoch != null ? entityRow<TrustEpochData>(rs[6]) : null;
  if (round.trustEpoch != null && !trustData)
    throw new Error(`pinned trust epoch ${round.trustEpoch} missing`);
  const apps = entityRows<Appreciation>(rs[5]);
  return {
    head: { seq: head?.seq ?? -1, hash: head?.hash ?? '0'.repeat(64) },
    rows: {
      donations: entityRows<Donation>(rs[1]),
      checksAll: entityRows<OracleCheck>(rs[2]),
      govParams: entityRows<GovernanceParam>(rs[3]),
      walletsAll: entityRows<ActorWallet>(rs[4]),
      apps,
    } satisfies FundingInputRows,
    edges: round.trustEpoch != null ? trustData!.edges : trustEdges(apps),
  };
}

async function readRetroCut(db: D1Database, rr: RetroRound) {
  const statements = [
    db.prepare('SELECT seq, hash FROM ledger ORDER BY seq DESC LIMIT 1'),
    db.prepare("SELECT json FROM entities WHERE kind='retroballot' AND json_extract(json,'$.roundId')=? ORDER BY id").bind(rr.id),
    db.prepare("SELECT json FROM entities WHERE kind='appreciation' ORDER BY id"),
  ];
  if (rr.trustEpoch != null)
    statements.push(db.prepare("SELECT json FROM entities WHERE kind='trust-epoch-data' AND id=?").bind(epochId(rr.trustEpoch)));
  const rs = await db.batch(statements);
  const head = (rs[0]?.results?.[0] ?? null) as LedgerCut | null;
  const trustData = rr.trustEpoch != null ? entityRow<TrustEpochData>(rs[3]) : null;
  if (rr.trustEpoch != null && !trustData)
    throw new Error(`pinned trust epoch ${rr.trustEpoch} missing`);
  const apps = entityRows<Appreciation>(rs[2]);
  return {
    head: { seq: head?.seq ?? -1, hash: head?.hash ?? '0'.repeat(64) },
    ballots: entityRows<RetroBallot>(rs[1]),
    edges: rr.trustEpoch != null ? trustData!.edges : trustEdges(apps),
  };
}

export function computeFundingRows(
  input: Record<string, unknown>, params: Record<string, unknown>,
): NodeMatch[] {
  const roundInput = input.round as {
    id: string; matchingFund: { amount: number; currency: string };
    eligibleNeedIds: string[]; opensAt: string; closesAt: string;
    matchingMode: 'lr' | 'pairwise'; conviction: boolean;
  };
  const donations = (input.donations ?? []) as Donation[];
  const checks = (input.oracleChecks ?? []) as OracleCheck[];
  const edges = (input.trustEdges ?? []) as TrustEdge[];
  const wallets = (input.actorWallets ?? []) as ActorWallet[];
  const boost = (needNodeId: string) =>
    params.evidenceBoost !== false ? evidenceBoost(needNodeId, checks) : 1;
  const round = {
    matchingFund: roundInput.matchingFund,
    eligibleNeedIds: roundInput.eligibleNeedIds,
    opensAt: roundInput.opensAt,
    closesAt: roundInput.closesAt,
  };
  const capPct = typeof params.capPct === 'number' ? params.capPct : undefined;
  if (roundInput.matchingMode !== 'pairwise' && roundInput.conviction !== true)
    return allocateMatching(round, donations, { capPct, weightMultiplier: boost });
  const walletToActor = new Map(wallets.map((w) => [w.address.toLowerCase(), w.actor]));
  return pairwiseAllocate(round, donations, edges, {
    alpha: Number(params.alpha) || 4,
    beta: Number(params.beta) || 2,
    gamma: roundInput.conviction ? Number(params.gamma) || 0.5 : 0,
    capPct,
    weightMultiplier: boost,
    walletFor: (donor) => walletToActor.get(donor.toLowerCase()) ?? donor,
  });
}

export function allocationOutput(rows: NodeMatch[], currency: string, donations: Donation[]) {
  const ordered = [...rows].sort((a, b) => a.needNodeId.localeCompare(b.needNodeId));
  return {
    spec: 'springforth.allocation-output/v1',
    rows: ordered.map((r) => ({
      needNodeId: r.needNodeId,
      donations: r.donations,
      donorCount: r.donorCount,
      weight: r.weight,
      match: r.match,
      total: r.total,
    })),
    totals: {
      currency,
      donations: +ordered.reduce((a, r) => a + r.donations, 0).toFixed(2),
      matchingFund: +ordered.reduce((a, r) => a + r.match, 0).toFixed(2),
      weight: +ordered.reduce((a, r) => a + r.weight, 0).toFixed(8),
    },
    diagnostics: {
      zeroWeightNeeds: ordered.filter((r) => r.weight === 0).map((r) => r.needNodeId),
      singleDonorNeeds: ordered.filter((r) => r.donorCount === 1).map((r) => r.needNodeId),
      demoDonations: donations.filter((d) => d.demo === true).length,
    },
  };
}

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

function scenarioDelta(base: NodeMatch[], rows: NodeMatch[]) {
  const b = new Map(base.map((r) => [r.needNodeId, r.match]));
  const deltas = [...rows].sort((x, y) => x.needNodeId.localeCompare(y.needNodeId)).map((r) => ({
    needNodeId: r.needNodeId,
    delta: +(r.match - (b.get(r.needNodeId) ?? 0)).toFixed(6),
  }));
  return {
    maxAbsDelta: Math.max(0, ...deltas.map((d) => Math.abs(d.delta))),
    deltas,
  };
}

export function fundingSensitivity(
  input: Record<string, unknown>, params: Record<string, unknown>, baseRows: NodeMatch[],
) {
  const scenarios: Record<string, unknown>[] = [];
  const run = (name: string, mutate: (x: { input: Record<string, unknown>; params: Record<string, unknown> }) => void) => {
    const variant = { input: clone(input), params: clone(params) };
    mutate(variant);
    try {
      scenarios.push({ scenario: name, ...scenarioDelta(baseRows, computeFundingRows(variant.input, variant.params)) });
    } catch (e) {
      scenarios.push({ scenario: name, unavailable: e instanceof Error ? e.message : String(e) });
    }
  };
  run('evidence-boost-off', (v) => { v.params.evidenceBoost = false; });
  run('alpha-plus-25pct', (v) => { v.params.alpha = Number(v.params.alpha) * 1.25; });
  run('alpha-minus-25pct', (v) => { v.params.alpha = Number(v.params.alpha) * 0.75; });
  run('beta-plus-25pct', (v) => { v.params.beta = Number(v.params.beta) * 1.25; });
  run('beta-minus-25pct', (v) => { v.params.beta = Number(v.params.beta) * 0.75; });
  run('conviction-off', (v) => {
    v.params.gamma = 0;
    (v.input.round as { conviction: boolean }).conviction = false;
  });
  if (params.capPct != null) run('cap-removed', (v) => { v.params.capPct = null; });
  run('demo-excluded', (v) => {
    v.input.donations = (v.input.donations as Donation[]).filter((d) => d.demo !== true);
  });
  run('donor-identity-casefolded', (v) => {
    v.input.donations = (v.input.donations as Donation[]).map((d) => ({ ...d, donor: d.donor.toLowerCase() }));
  });
  const donors = [...new Set((input.donations as Donation[]).map((d) => d.donor))].sort().slice(0, 10);
  for (const donor of donors)
    run(`leave-one-out-donor:${donor}`, (v) => {
      v.input.donations = (v.input.donations as Donation[]).filter((d) => d.donor !== donor);
    });
  return {
    spec: 'springforth.allocation-sensitivity/v1',
    scenarios,
    interpretation: 'deterministic fragility diagnostics, not confidence intervals, welfare estimates, or proof of collusion',
  };
}

function waterfillRows(
  needIds: string[], donations: Donation[], weights: Record<string, number>, fund: number, capPct?: number,
) {
  const totals = new Map(needIds.map((id) => [id, { donations: 0, donors: new Set<string>() }]));
  for (const d of donations) {
    const row = totals.get(d.needNodeId);
    if (!row) continue;
    row.donations += d.amount;
    row.donors.add(d.donor);
  }
  const rows = needIds.map((needNodeId) => ({
    needNodeId,
    donations: totals.get(needNodeId)?.donations ?? 0,
    donorCount: totals.get(needNodeId)?.donors.size ?? 0,
    weight: weights[needNodeId] ?? 0,
    match: 0,
    total: 0,
  }));
  const totalWeight = rows.reduce((a, r) => a + r.weight, 0);
  if (totalWeight > 0 && fund > 0) {
    const cap = capPct != null ? fund * capPct : Infinity;
    let remaining = fund;
    let open = new Set(rows.map((r) => r.needNodeId));
    while (remaining > 1e-9 && open.size) {
      const openWeight = rows.filter((r) => open.has(r.needNodeId)).reduce((a, r) => a + r.weight, 0);
      if (openWeight <= 0) break;
      for (const r of rows) {
        if (!open.has(r.needNodeId)) continue;
        const share = Math.min((r.weight / openWeight) * remaining, cap - r.match);
        r.match += Math.max(0, share);
        if (r.match >= cap - 1e-9) open.delete(r.needNodeId);
      }
      remaining = fund - rows.reduce((a, r) => a + r.match, 0);
      if (rows.every((r) => r.match >= cap - 1e-9)) break;
    }
  }
  for (const r of rows) { r.match = +r.match.toFixed(2); r.total = +(r.donations + r.match).toFixed(2); }
  return rows;
}

export function fundingCounterfactuals(
  input: Record<string, unknown>, params: Record<string, unknown>,
) {
  const roundInput = input.round as { eligibleNeedIds: string[]; matchingFund: { amount: number } };
  const donations = (input.donations ?? []) as Donation[];
  const needIds = [...roundInput.eligibleNeedIds].sort();
  const capPct = typeof params.capPct === 'number' ? params.capPct : undefined;
  const uniform = waterfillRows(needIds, donations, Object.fromEntries(needIds.map((id) => [id, 1])), roundInput.matchingFund.amount, capPct);
  const directWeights = Object.fromEntries(needIds.map((id) => [id,
    donations.filter((d) => d.needNodeId === id).reduce((a, d) => a + d.amount, 0)]));
  const direct = waterfillRows(needIds, donations, directWeights, roundInput.matchingFund.amount, capPct);
  let lr: NodeMatch[] | null = null;
  let pairwise: NodeMatch[] | null = null;
  try {
    lr = computeFundingRows(clone({ ...input, round: { ...(input.round as object), matchingMode: 'lr', conviction: false } }), { ...params });
    pairwise = computeFundingRows(clone({ ...input, round: { ...(input.round as object), matchingMode: 'pairwise' } }), { ...params });
  } catch {
    lr = null; pairwise = null;
  }
  const pack = (rows: NodeMatch[] | null) => rows
    ? { rows: rows.map((r) => ({ needNodeId: r.needNodeId, match: r.match, weight: r.weight })) }
    : { unavailable: 'computation failed' };
  return {
    spec: 'springforth.allocation-counterfactuals/v1',
    fixedInputOnly: true,
    mechanisms: {
      uniform: pack(uniform),
      direct: pack(direct),
      lr: pack(lr),
      'legacy-pairwise': pack(pairwise),
      pairwise2: { unavailable: 'requires evaluator service or offline CLI lane' },
      coqf: { unavailable: 'requires explicit frozen social groups and evaluator lane' },
    },
    interpretation: 'fixed-input mechanism counterfactuals only — not welfare, impact, or causal measurements',
  };
}

function evaluatorAllocationPayload(input: Record<string, unknown>, params: Record<string, unknown>) {
  const roundInput = input.round as {
    eligibleNeedIds: string[]; matchingFund: { amount: number };
    socialGroups?: { id: string; members: Record<string, number> }[] | null;
  };
  const wallets = (input.actorWallets ?? []) as ActorWallet[];
  const walletToActor = new Map(wallets.map((w) => [w.address.toLowerCase(), w.actor]));
  const donations = ((input.donations ?? []) as Donation[]).map((d) => ({
    id: d.id,
    actor: walletToActor.get(d.donor.toLowerCase()) ?? d.donor,
    donor: walletToActor.get(d.donor.toLowerCase()) ?? d.donor,
    needNodeId: d.needNodeId,
    amount: d.amount,
    demo: d.demo === true,
  }));
  return {
    needIds: [...roundInput.eligibleNeedIds].sort(),
    matchingAmount: roundInput.matchingFund.amount,
    capPct: typeof params.capPct === 'number' ? params.capPct : null,
    donations,
    trustEdges: ((input.trustEdges ?? []) as TrustEdge[]).map((e) => ({
      a: e.from, b: e.to, mutual: e.mutual, weight: e.weight,
    })),
    alpha: Number(params.alpha) || 4,
    beta: Number(params.beta) || 2,
    M: Number(params.M) || 0.01,
    socialGroups: roundInput.socialGroups ?? [],
    missingActorPolicy: 'singleton',
  };
}

async function withEvaluatorCounterfactuals(
  env: DbEnv,
  input: Record<string, unknown>,
  params: Record<string, unknown>,
  base: Record<string, unknown>,
) {
  const call = await evaluatorJob(env, 'counterfactuals', evaluatorAllocationPayload(input, params));
  if (!call.ok) {
    return {
      ...base,
      evaluator: {
        lane: 'service', available: false, error: call.error,
        degradedBehavior: 'pairwise2/CO-QF unavailable; no ad-hoc fallback substituted',
      },
    };
  }
  const result = call.response.result as Record<string, unknown>;
  return {
    ...base,
    mechanisms: {
      ...(base.mechanisms as Record<string, unknown>),
      pairwise2: result.pairwise2 ?? { unavailable: 'evaluator omitted pairwise2' },
      coqf: result.coqf ?? { unavailable: 'evaluator omitted coqf' },
      'standard-qf-upstream': result['standard-qf'] ?? { unavailable: 'evaluator omitted standard-qf' },
    },
    evaluator: {
      lane: 'service',
      available: true,
      evaluator: call.response.evaluator,
      inputHash: call.response.inputHash,
      outputHash: call.response.outputHash,
      dependencies: call.response.dependencies,
    },
  };
}

async function withEvaluatorSensitivity(
  env: DbEnv,
  input: Record<string, unknown>,
  params: Record<string, unknown>,
  base: Record<string, unknown>,
) {
  const call = await evaluatorJob(env, 'allocation-sensitivity', {
    mechanism: 'pairwise2', ...evaluatorAllocationPayload(input, params),
  });
  if (!call.ok) return { ...base, evaluator: { lane: 'service', available: false, error: call.error } };
  return {
    ...base,
    evaluator: {
      lane: 'service', available: true,
      evaluator: call.response.evaluator,
      inputHash: call.response.inputHash,
      outputHash: call.response.outputHash,
      dependencies: call.response.dependencies,
      result: call.response.result,
    },
  };
}

export async function getAllocationSnapshot(env: DbEnv, subjectKind: AllocationSnapshot['subjectKind'], subjectId: string) {
  return get<AllocationSnapshot>(env.DB, ALLOCATION_SNAPSHOT_KIND, `alloc-${subjectKind}-${subjectId}`);
}

export async function getAllocationSnapshotData(env: DbEnv, subjectKind: AllocationSnapshot['subjectKind'], subjectId: string) {
  return get<AllocationSnapshotData>(env.DB, ALLOCATION_SNAPSHOT_DATA_KIND, `alloc-${subjectKind}-${subjectId}`);
}

const ledgerDigest = (s: string) => createHash('sha256').update(s).digest('hex');
const freezeEventHash = (e: { seq: number; at: string; actor: string; kind: string; payload: unknown; prev_hash: string }) =>
  ledgerDigest(JSON.stringify([e.seq, e.at, e.actor, e.kind, e.payload, e.prev_hash]));

// Commit an allocation freeze exactly once. The ledger insert is guarded by
// absence of the snapshot row; concurrent losers serialize after the winner,
// insert zero ledger rows, leave the existing snapshot/data rows untouched,
// and re-read the winner's package. Entity writes and chain acceptance still
// share one D1 batch, so retry-after-seq-collision cannot tear the artifact.
async function commitAllocationFreeze(
  db: D1Database,
  args: {
    guardId: string;
    snapshot: AllocationSnapshot;
    data: AllocationSnapshotData;
    subject: { kind: string; id: string; obj: unknown; finalState: string };
    event: { actor: string; kind: string; payload: unknown; at: string };
  },
  attempts = 4,
): Promise<{ seq: number; hash: string } | null> {
  const { at } = args.event;
  for (let i = 0; ; i++) {
    const head = await db.prepare('SELECT seq, hash FROM ledger ORDER BY seq DESC LIMIT 1')
      .first<{ seq: number; hash: string }>();
    const seq = (head?.seq ?? -1) + 1;
    const prev_hash = head?.hash ?? '0'.repeat(64);
    const base = { seq, at, actor: args.event.actor, kind: args.event.kind, payload: args.event.payload, prev_hash };
    const hash = freezeEventHash(base);
    try {
      const results = await db.batch([
        db.prepare(
          `INSERT INTO ledger(seq,at,actor,kind,payload,prev_hash,hash)
           SELECT ?,?,?,?,?,?,?
           WHERE NOT EXISTS (
             SELECT 1 FROM entities WHERE kind=? AND id=?
           )`,
        ).bind(
          seq, at, args.event.actor, args.event.kind, JSON.stringify(args.event.payload), prev_hash, hash,
          ALLOCATION_SNAPSHOT_KIND, args.guardId,
        ),
        db.prepare(
          'INSERT INTO entities(kind,id,json,updated_at) VALUES(?,?,?,?) ON CONFLICT(kind,id) DO NOTHING',
        ).bind(ALLOCATION_SNAPSHOT_KIND, args.guardId, JSON.stringify(args.snapshot), at),
        db.prepare(
          'INSERT INTO entities(kind,id,json,updated_at) VALUES(?,?,?,?) ON CONFLICT(kind,id) DO NOTHING',
        ).bind(ALLOCATION_SNAPSHOT_DATA_KIND, args.guardId, JSON.stringify(args.data), at),
        db.prepare(
          `UPDATE entities SET json=?, updated_at=?
           WHERE kind=? AND id=? AND COALESCE(json_extract(json,'$.state'),'') <> ?`,
        ).bind(JSON.stringify(args.subject.obj), at, args.subject.kind, args.subject.id, args.subject.finalState),
      ]);
      const ledgerRows = Number((results[0] as { meta?: { changes?: number } } | undefined)?.meta?.changes ?? 0);
      if (ledgerRows > 0) return { seq, hash };
      const winner = await get<AllocationSnapshot>(db, ALLOCATION_SNAPSHOT_KIND, args.guardId);
      if (winner) return null;
    } catch (e) {
      if (i >= attempts - 1 || !/unique|constraint|locked|busy/i.test(String(e))) throw e;
      continue;
    }
    if (i >= attempts - 1) throw new Error(`allocation freeze ${args.guardId} could not establish an acceptance owner`);
  }
}

export async function freezeFundingAllocation(
  env: DbEnv, round: FundingRound,
): Promise<{ snapshot: AllocationSnapshot; data: AllocationSnapshotData; created: boolean }> {
  const id = `alloc-funding-round-${round.id}`;
  const existing = await get<AllocationSnapshot>(env.DB, ALLOCATION_SNAPSHOT_KIND, id);
  const existingData = await get<AllocationSnapshotData>(env.DB, ALLOCATION_SNAPSHOT_DATA_KIND, id);
  if (existing && existingData) return { snapshot: existing, data: existingData, created: false };
  const cut = await readFundingCut(env.DB, round);
  const computation = buildFundingComputationFromRows(round, cut.rows, cut.edges);
  const output = allocationOutput(computation.rows, round.matchingFund.currency, computation.input.donations as Donation[]);
  const sensitivity = await withEvaluatorSensitivity(
    env, computation.input, computation.params,
    fundingSensitivity(computation.input, computation.params, computation.rows) as unknown as Record<string, unknown>,
  );
  const counterfactuals = await withEvaluatorCounterfactuals(
    env, computation.input, computation.params,
    fundingCounterfactuals(computation.input, computation.params) as unknown as Record<string, unknown>,
  );
  const head = cut.head;
  const now = new Date().toISOString();
  const snapshot: AllocationSnapshot = {
    id,
    subjectKind: 'funding-round',
    subjectId: round.id,
    spec: 'springforth.allocation-snapshot/v1',
    cut: { seq: head.seq, ledgerHead: head.hash, at: now },
    mechanism: computation.mechanism,
    inputHash: sha256Canonical(computation.input),
    paramsHash: sha256Canonical(computation.params),
    outputHash: sha256Canonical(output),
    sensitivityHash: sha256Canonical(sensitivity),
    counterfactualsHash: sha256Canonical(counterfactuals),
    evaluator: (() => {
      const ev = (counterfactuals.evaluator ?? {}) as { available?: boolean; evaluator?: string; error?: string };
      return ev.available === true
        ? { name: 'springforth-eval', version: String(ev.evaluator ?? 'unknown'), lane: 'service' as const, available: true }
        : { name: 'springforth-eval', version: 'unavailable', lane: 'service' as const, available: false, detail: String(ev.error ?? 'evaluator lane unavailable') };
    })(),
    createdAt: now,
  };
  const data: AllocationSnapshotData = {
    id,
    subjectKind: 'funding-round',
    subjectId: round.id,
    spec: 'springforth.allocation-snapshot-data/v1',
    input: computation.input,
    params: computation.params,
    output,
    sensitivity,
    counterfactuals,
  };
  const closed = { ...round, state: 'allocated' as const };
  const accepted = await commitAllocationFreeze(env.DB, {
    guardId: id,
    snapshot,
    data,
    subject: { kind: 'round', id: round.id, obj: closed, finalState: 'allocated' },
    event: {
      actor: 'api',
      kind: 'round.allocated',
      payload: {
        id: round.id,
        snapshotId: id,
        inputHash: snapshot.inputHash,
        paramsHash: snapshot.paramsHash,
        outputHash: snapshot.outputHash,
        allocation: output.rows,
      },
      at: now,
    },
  });
  if (!accepted) {
    const winner = await get<AllocationSnapshot>(env.DB, ALLOCATION_SNAPSHOT_KIND, id);
    const winnerData = await get<AllocationSnapshotData>(env.DB, ALLOCATION_SNAPSHOT_DATA_KIND, id);
    if (winner && winnerData) return { snapshot: winner, data: winnerData, created: false };
    throw new Error(`allocation freeze ${id} was claimed without a complete snapshot package`);
  }
  return { snapshot, data, created: true };
}

export async function frozenFundingRows(env: DbEnv, round: FundingRound, donations: Donation[]) {
  if (round.state !== 'open') {
    const data = await getAllocationSnapshotData(env, 'funding-round', round.id);
    if (data) {
      const rows = (data.output.rows ?? []) as NodeMatch[];
      return rows.map((r) => ({ ...r }));
    }
  }
  return buildFundingComputation(env, round, donations).then((x) => x.rows);
}

// Multi-round variant for read-heavy hub pages. Frozen snapshots, pinned
// epochs, and the shared mutable input tables are fetched in bounded batches
// instead of one proxied HTTP round-trip per round. Semantics are identical
// to frozenFundingRows: frozen output wins for closed rounds; missing legacy
// snapshots fall back to recomputation; a missing pinned epoch is an error.
export async function frozenFundingRowsForRounds(
  env: DbEnv, rounds: FundingRound[], donations: Donation[],
): Promise<Map<string, NodeMatch[]>> {
  const out = new Map<string, NodeMatch[]>();
  if (!rounds.length) return out;
  const epochs = [...new Set(rounds.map((r) => r.trustEpoch)
    .filter((x): x is number => x != null))];
  const closed = rounds.filter((r) => r.state !== 'open');
  const firstBatch = [];
  if (epochs.length) {
    firstBatch.push(env.DB.prepare(
      `SELECT json FROM entities WHERE kind='trust-epoch-data' AND id IN (${epochs.map(() => '?').join(',')}) ORDER BY id`,
    ).bind(...epochs.map(epochId) as never[]));
  }
  if (closed.length) {
    firstBatch.push(env.DB.prepare(
      `SELECT json FROM entities WHERE kind=? AND id IN (${closed.map(() => '?').join(',')}) ORDER BY id`,
    ).bind(ALLOCATION_SNAPSHOT_DATA_KIND,
      ...closed.map((r) => `alloc-funding-round-${r.id}`) as never[]));
  }
  const first = firstBatch.length ? await env.DB.batch(firstBatch) : [];
  let cursor = 0;
  const epochRows = epochs.length ? entityRows<TrustEpochData>(first[cursor++]) : [];
  const snapshotRows = closed.length ? entityRows<AllocationSnapshotData>(first[cursor++]) : [];
  const epochByNumber = new Map(epochRows.map((x) => [x.epoch, x]));
  const snapshotByRound = new Map(snapshotRows.map((x) => [x.subjectId, x]));

  const needsCompute: FundingRound[] = [];
  for (const round of rounds) {
    const data = round.state !== 'open' ? snapshotByRound.get(round.id) : undefined;
    if (data) out.set(round.id, ((data.output.rows ?? []) as NodeMatch[]).map((r) => ({ ...r })));
    else needsCompute.push(round);
  }
  if (!needsCompute.length) return out;

  const eligibleIds = [...new Set(needsCompute.flatMap((r) => r.eligibleNeedIds))].sort();
  const checkStatement = eligibleIds.length
    ? env.DB.prepare(
      `SELECT json FROM entities WHERE kind='oracle-check'
       AND json_extract(json,'$.nodeId') IN (${eligibleIds.map(() => '?').join(',')}) ORDER BY id`,
    ).bind(...eligibleIds as never[])
    : env.DB.prepare("SELECT json FROM entities WHERE kind='oracle-check' AND 1=0");
  const rs = await env.DB.batch([
    checkStatement,
    dbSelect(env.DB, 'gov-param'),
    dbSelect(env.DB, 'actor-wallet'),
    dbSelect(env.DB, 'appreciation'),
  ]);
  const shared = {
    donations,
    checksAll: entityRows<OracleCheck>(rs[0]),
    govParams: entityRows<GovernanceParam>(rs[1]),
    walletsAll: entityRows<ActorWallet>(rs[2]),
    apps: entityRows<Appreciation>(rs[3]),
  } satisfies FundingInputRows;
  for (const round of needsCompute) {
    const trustData = round.trustEpoch != null ? epochByNumber.get(round.trustEpoch) : null;
    if (round.trustEpoch != null && !trustData)
      throw new Error(`pinned trust epoch ${round.trustEpoch} missing`);
    const edges = round.trustEpoch != null ? trustData!.edges : trustEdges(shared.apps);
    out.set(round.id, buildFundingComputationFromRows(round, shared, edges).rows);
  }
  return out;
}

export function buildRetroComputation(
  rr: RetroRound, ballots: RetroBallot[], edges: TrustEdge[],
): { input: Record<string, unknown>; params: Record<string, unknown>; tally: ReturnType<typeof tallyRound>; badgeholders: string[] } {
  const cohort = badgeholders(edges, rr.badgeholderCount);
  const eligible = new Set(cohort);
  const submitted = ballots.filter((b) => b.roundId === rr.id)
    .sort((a, b) => a.id.localeCompare(b.id) || a.badgeholder.localeCompare(b.badgeholder));
  const filtered = submitted.filter((b) => eligible.has(b.badgeholder));
  const input = {
    spec: 'springforth.allocation-input/v1',
    subjectKind: 'retro-round',
    round: {
      id: rr.id,
      fund: rr.fund,
      claimIds: [...rr.claimIds].sort(),
      badgeholderCount: rr.badgeholderCount,
      pointsPerBallot: rr.pointsPerBallot,
      ballotClose: rr.ballotClose,
      trustEpoch: rr.trustEpoch ?? null,
    },
    // Every submitted ballot is frozen — including rows later rejected by
    // cohort filtering. Excluding them here would make rejection itself
    // unreconstructable from the canonical input package.
    ballots: submitted,
    acceptedBallotIds: filtered.map((b) => b.id).sort(),
    trustEpoch: rr.trustEpoch ?? null,
    trustEdges: sortEdges(edges),
    badgeholderCohort: cohort,
  };
  const params = {
    mechanism: 'retro-quadratic-ballot/v1',
    badgeholderFilter: 'pinned-eigentrust-cohort',
    overBudgetBallots: 'discarded',
    rounding: 'share-6dp/amount-cent',
  };
  return { input, params, tally: tallyRound(rr, filtered), badgeholders: cohort };
}

function retroOutput(rr: RetroRound, input: Record<string, unknown>, submittedCount?: number) {
  const roundInput = input.round as { claimIds: string[] };
  const allBallots = (input.ballots ?? []) as RetroBallot[];
  const acceptedIds = new Set((input.acceptedBallotIds ?? allBallots.map((b) => b.id)) as string[]);
  const accepted = allBallots.filter((b) => acceptedIds.has(b.id));
  const cohort = new Set((input.badgeholderCohort ?? []) as string[]);
  const spent = (b: RetroBallot) => Object.entries(b.weights)
    .filter(([id]) => roundInput.claimIds.includes(id))
    .reduce((a, [, w]) => a + w, 0);
  const tally = tallyRound(rr, accepted);
  return {
    spec: 'springforth.retro-output/v1',
    rows: tally,
    totals: {
      currency: rr.fund.currency,
      amount: +tally.reduce((a, r) => a + r.amount, 0).toFixed(2),
      points: +tally.reduce((a, r) => a + r.points, 0).toFixed(6),
    },
    diagnostics: {
      acceptedBallots: accepted.length,
      submittedBallots: submittedCount ?? allBallots.length,
      badgeholders: [...cohort].sort(),
      rejectedBallots: allBallots.filter((b) => !acceptedIds.has(b.id)).map((b) => ({
        id: b.id,
        badgeholder: b.badgeholder,
        reason: !cohort.has(b.badgeholder) ? 'not-in-pinned-badgeholder-cohort' : 'not-accepted',
      })),
      overBudgetAcceptedBallots: accepted
        .filter((b) => spent(b) > rr.pointsPerBallot)
        .map((b) => b.id),
    },
  };
}

function retroSensitivity(rr: RetroRound, input: Record<string, unknown>) {
  const allBallots = (input.ballots ?? []) as RetroBallot[];
  const acceptedIds = new Set((input.acceptedBallotIds ?? []) as string[]);
  const accepted = allBallots.filter((b) => acceptedIds.has(b.id));
  const baseRows = tallyRound(rr, accepted);
  const base = new Map(baseRows.map((r) => [r.claimId, r.amount]));
  const delta = (rows: ReturnType<typeof tallyRound>) => {
    const deltas = rows.map((r) => ({
      claimId: r.claimId,
      delta: +(r.amount - (base.get(r.claimId) ?? 0)).toFixed(6),
    })).sort((a, b) => a.claimId.localeCompare(b.claimId));
    return {
      maxAbsDelta: Math.max(0, ...deltas.map((d) => Math.abs(d.delta))),
      deltas,
    };
  };
  const scenarios: Record<string, unknown>[] = accepted.slice(0, 10).map((ballot) => ({
    scenario: `leave-one-out-ballot:${ballot.badgeholder}`,
    ...delta(tallyRound(rr, accepted.filter((b) => b.id !== ballot.id))),
  }));
  scenarios.push({
    scenario: 'badgeholder-cohort-filter-removed',
    ...delta(tallyRound(rr, allBallots)),
  });
  scenarios.push({
    scenario: 'over-budget-ballots-included',
    ...delta(tallyRound(rr, accepted, { includeOverBudget: true })),
  });
  return {
    spec: 'springforth.allocation-sensitivity/v1',
    scenarios,
    interpretation: 'deterministic ballot fragility diagnostics, not confidence intervals or proof of collusion',
  };
}

export async function freezeRetroAllocation(
  env: DbEnv, rr: RetroRound,
): Promise<{ snapshot: AllocationSnapshot; data: AllocationSnapshotData; created: boolean; tally: ReturnType<typeof tallyRound> }> {
  const id = `alloc-retro-round-${rr.id}`;
  const existing = await get<AllocationSnapshot>(env.DB, ALLOCATION_SNAPSHOT_KIND, id);
  const existingData = await get<AllocationSnapshotData>(env.DB, ALLOCATION_SNAPSHOT_DATA_KIND, id);
  if (existing && existingData) {
    return { snapshot: existing, data: existingData, created: false, tally: (existingData.output.rows ?? []) as ReturnType<typeof tallyRound> };
  }
  const cut = await readRetroCut(env.DB, rr);
  const computation = buildRetroComputation(rr, cut.ballots, cut.edges);
  const output = retroOutput(rr, computation.input, cut.ballots.length);
  const sensitivity = retroSensitivity(rr, computation.input);
  const head = cut.head;
  const now = new Date().toISOString();
  const snapshot: AllocationSnapshot = {
    id,
    subjectKind: 'retro-round',
    subjectId: rr.id,
    spec: 'springforth.allocation-snapshot/v1',
    cut: { seq: head.seq, ledgerHead: head.hash, at: now },
    mechanism: 'retro-quadratic-ballot/v1',
    inputHash: sha256Canonical(computation.input),
    paramsHash: sha256Canonical(computation.params),
    outputHash: sha256Canonical(output),
    sensitivityHash: sha256Canonical(sensitivity),
    evaluator: { name: 'springforth-worker', version: 'allocation-v1', lane: 'worker-ts' },
    createdAt: now,
  };
  const data: AllocationSnapshotData = {
    id,
    subjectKind: 'retro-round',
    subjectId: rr.id,
    spec: 'springforth.allocation-snapshot-data/v1',
    input: computation.input,
    params: computation.params,
    output: output as unknown as Record<string, unknown>,
    sensitivity,
  };
  const tallied = { ...rr, state: 'tallied' as const };
  const accepted = await commitAllocationFreeze(env.DB, {
    guardId: id,
    snapshot,
    data,
    subject: { kind: 'retroround', id: rr.id, obj: tallied, finalState: 'tallied' },
    event: {
      actor: 'api',
      kind: 'retro.tallied',
      payload: {
        id: rr.id,
        snapshotId: id,
        inputHash: snapshot.inputHash,
        paramsHash: snapshot.paramsHash,
        outputHash: snapshot.outputHash,
        tally: computation.tally,
      },
      at: now,
    },
  });
  if (!accepted) {
    const winner = await get<AllocationSnapshot>(env.DB, ALLOCATION_SNAPSHOT_KIND, id);
    const winnerData = await get<AllocationSnapshotData>(env.DB, ALLOCATION_SNAPSHOT_DATA_KIND, id);
    if (winner && winnerData) {
      return {
        snapshot: winner, data: winnerData, created: false,
        tally: (winnerData.output.rows ?? []) as ReturnType<typeof tallyRound>,
      };
    }
    throw new Error(`allocation freeze ${id} was claimed without a complete snapshot package`);
  }
  return { snapshot, data, created: true, tally: computation.tally };
}

export function hashesMatch(snapshot: AllocationSnapshot, data: AllocationSnapshotData) {
  return {
    input: sha256Canonical(data.input) === snapshot.inputHash,
    params: sha256Canonical(data.params) === snapshot.paramsHash,
    output: sha256Canonical(data.output) === snapshot.outputHash,
    sensitivity: data.sensitivity == null || sha256Canonical(data.sensitivity) === snapshot.sensitivityHash,
    counterfactuals: data.counterfactuals == null || sha256Canonical(data.counterfactuals) === snapshot.counterfactualsHash,
  };
}

export async function verifyFundingSnapshot(env: DbEnv, round: FundingRound) {
  const snapshot = await getAllocationSnapshot(env, 'funding-round', round.id);
  const data = await getAllocationSnapshotData(env, 'funding-round', round.id);
  if (!snapshot || !data) return { ok: false, status: 'legacy-unfrozen', roundId: round.id };
  const hashChecks = hashesMatch(snapshot, data);
  let recomputed = false;
  let recomputeError: string | null = null;
  try {
    const rows = computeFundingRows(data.input, data.params);
    recomputed = canonicalJson(allocationOutput(rows, round.matchingFund.currency, (data.input.donations ?? []) as Donation[])) === canonicalJson(data.output);
  } catch (e) {
    recomputeError = e instanceof Error ? e.message : String(e);
  }
  let pinnedTrustEdges = true;
  if ((data.input.trustEpoch as number | null) != null) {
    const edges = await epochEdges(env.DB, data.input.trustEpoch as number);
    pinnedTrustEdges = edges != null && canonicalJson(sortEdges(edges)) === canonicalJson(data.input.trustEdges);
  }
  const events = await env.DB.prepare("SELECT payload FROM ledger WHERE kind='round.allocated' ORDER BY seq DESC LIMIT 200")
    .all<{ payload: string }>();
  const ledgerAcceptance = (events.results ?? []).some((row) => {
    try {
      const payload = JSON.parse(row.payload) as { id?: string; snapshotId?: string; inputHash?: string; outputHash?: string };
      return payload.id === round.id && payload.snapshotId === snapshot.id
        && payload.inputHash === snapshot.inputHash && payload.outputHash === snapshot.outputHash;
    } catch { return false; }
  });
  const checks = { ...hashChecks, recomputed, pinnedTrustEdges, ledgerAcceptance };
  return {
    ok: Object.values(checks).every(Boolean) && !recomputeError,
    status: 'frozen-recomputable',
    roundId: round.id,
    snapshotId: snapshot.id,
    checks,
    recomputeError,
    hashes: {
      inputHash: snapshot.inputHash,
      paramsHash: snapshot.paramsHash,
      outputHash: snapshot.outputHash,
      sensitivityHash: snapshot.sensitivityHash ?? null,
    },
  };
}

export async function verifyRetroSnapshot(env: DbEnv, rr: RetroRound) {
  const snapshot = await getAllocationSnapshot(env, 'retro-round', rr.id);
  const data = await getAllocationSnapshotData(env, 'retro-round', rr.id);
  if (!snapshot || !data) return { ok: false, status: 'legacy-unfrozen', roundId: rr.id };
  const hashChecks = hashesMatch(snapshot, data);
  let recomputed = false;
  let recomputeError: string | null = null;
  try {
    recomputed = canonicalJson(retroOutput(rr, data.input)) === canonicalJson(data.output);
  } catch (e) {
    recomputeError = e instanceof Error ? e.message : String(e);
  }
  let pinnedTrustEdges = true;
  if ((data.input.trustEpoch as number | null) != null) {
    const edges = await epochEdges(env.DB, data.input.trustEpoch as number);
    pinnedTrustEdges = edges != null && canonicalJson(sortEdges(edges)) === canonicalJson(data.input.trustEdges);
  }
  const events = await env.DB.prepare("SELECT payload FROM ledger WHERE kind='retro.tallied' ORDER BY seq DESC LIMIT 200")
    .all<{ payload: string }>();
  const ledgerAcceptance = (events.results ?? []).some((row) => {
    try {
      const payload = JSON.parse(row.payload) as { id?: string; snapshotId?: string; inputHash?: string; outputHash?: string };
      return payload.id === rr.id && payload.snapshotId === snapshot.id
        && payload.inputHash === snapshot.inputHash && payload.outputHash === snapshot.outputHash;
    } catch { return false; }
  });
  const acceptedIds = new Set((data.input.acceptedBallotIds ?? []) as string[]);
  const cohort = new Set((data.input.badgeholderCohort ?? []) as string[]);
  const cohortFilter = ((data.input.ballots ?? []) as RetroBallot[])
    .every((b) => !acceptedIds.has(b.id) || cohort.has(b.badgeholder));
  const checks = { ...hashChecks, recomputed, pinnedTrustEdges, ledgerAcceptance, cohortFilter };
  return {
    ok: Object.values(checks).every(Boolean) && !recomputeError,
    status: 'frozen-recomputable',
    roundId: rr.id,
    snapshotId: snapshot.id,
    checks,
    recomputeError,
    hashes: {
      inputHash: snapshot.inputHash,
      paramsHash: snapshot.paramsHash,
      outputHash: snapshot.outputHash,
      sensitivityHash: snapshot.sensitivityHash ?? null,
    },
  };
}
