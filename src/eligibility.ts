import type { D1Database } from '@cloudflare/workers-types';
import { EligibilityPolicy } from './entities.ts';
import { getTrustEpochData } from './trustgraph.ts';

// Frozen participation-eligibility policy. This is not proof of personhood:
// it is an explicit, pinned admission rule for public identifiers. Open is
// the compatibility default; allowlist and pinned trust-epoch modes make the
// boundary reviewable and hash-visible instead of implicit operator judgment.
export type EligibilityDecision =
  | { ok: true; mode: string; detail?: string }
  | { ok: false; reason: string };

export function parseEligibilityPolicy(
  raw: unknown,
): { ok: true; policy?: EligibilityPolicy } | { ok: false; error: string } {
  if (raw == null) return { ok: true };
  const parsed = EligibilityPolicy.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'eligibility policy must use mode open|allowlist|trust-epoch with valid fields' };
  const p = parsed.data;
  const members = [...new Set(p.members.map((x) => x.trim()).filter(Boolean))].sort();
  if (p.mode === 'open') {
    if (members.length || p.trustEpoch != null) return { ok: false, error: 'open eligibility policy cannot carry members or trustEpoch' };
    return { ok: true, policy: { ...p, members: [] } };
  }
  if (p.mode === 'allowlist') {
    if (!members.length) return { ok: false, error: 'allowlist eligibility policy requires at least one member' };
    if (members.length !== p.members.length) return { ok: false, error: 'allowlist members must be unique non-empty identifiers' };
    if (p.trustEpoch != null) return { ok: false, error: 'allowlist eligibility policy cannot carry trustEpoch' };
    return { ok: true, policy: { ...p, members } };
  }
  if (p.trustEpoch == null) return { ok: false, error: 'trust-epoch eligibility policy requires trustEpoch' };
  if (members.length) return { ok: false, error: 'trust-epoch eligibility policy cannot carry members' };
  return { ok: true, policy: { ...p, members: [] } };
}

export function createEligibilityChecker(db: D1Database) {
  const epochCache = new Map<number, Awaited<ReturnType<typeof getTrustEpochData>>>();
  const epochData = async (epoch: number) => {
    if (!epochCache.has(epoch)) epochCache.set(epoch, await getTrustEpochData(db, epoch));
    return epochCache.get(epoch);
  };
  return async function eligible(policy: EligibilityPolicy | null | undefined, actor: string): Promise<EligibilityDecision> {
    if (!policy || policy.mode === 'open') return { ok: true, mode: 'open' };
    if (policy.mode === 'allowlist') {
      return policy.members.includes(actor)
        ? { ok: true, mode: policy.mode }
        : { ok: false, reason: 'actor is not in the frozen eligibility allowlist' };
    }
    const data = await epochData(policy.trustEpoch!);
    if (!data) return { ok: false, reason: `pinned eligibility trust epoch ${policy.trustEpoch} is unavailable` };
    const score = data.scores.find((s) => s.actor === actor);
    return score && score.value >= policy.minValue
      ? { ok: true, mode: policy.mode, detail: `trust-score ${score.value}` }
      : { ok: false, reason: `actor is below the frozen trust-epoch eligibility threshold ${policy.minValue}` };
  };
}

export async function partitionByEligibility<T>(
  db: D1Database,
  policy: EligibilityPolicy | null | undefined,
  rows: T[],
  actorOf: (row: T) => string,
) {
  const checker = createEligibilityChecker(db);
  const eligibleRows: T[] = [];
  const excluded: { row: T; actor: string; reason: string }[] = [];
  for (const row of rows) {
    const actor = actorOf(row);
    const decision = await checker(policy, actor);
    if (decision.ok) eligibleRows.push(row);
    else excluded.push({ row, actor, reason: decision.reason });
  }
  return { eligibleRows, excluded };
}
