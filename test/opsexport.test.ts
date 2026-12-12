import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { buildOpsExport, pseudonym, OPS_EXPORT_SPEC } from '../src/opsexport.ts';
import type { OpsExportInput } from '../src/opsexport.ts';

const sha = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex');
const T = '2026-10-20T00:00:00.000Z';

function fixture(): OpsExportInput {
  return {
    possibilities: [
      { id: 'poss-a', title: 'Plant mangroves', declarerId: 'aisha',
        minParticipants: 2, status: 'quorum', quorumAt: '2026-10-22T00:00:00.000Z',
        deadline: '2026-10-25T00:00:00.000Z', place: 'Mida Creek', createdAt: T,
        report: { summary: 'done', evidence: 'ipfs://film1', learnings: '', at: '2026-10-24T00:00:00.000Z' } },
      { id: 'poss-b', title: 'Beach cleanup', declarerId: 'biko',
        minParticipants: 3, status: 'active', createdAt: '2026-10-21T00:00:00.000Z' },
    ] as OpsExportInput['possibilities'],
    participations: [
      { id: 'part-1', possibilityId: 'poss-a', actor: 'biko', at: '2026-10-21T00:00:00.000Z', bringingNodeId: 'node-offer-1' },
      { id: 'part-2', possibilityId: 'poss-a', actor: 'chi', at: '2026-10-21T12:00:00.000Z' },
      { id: 'part-3', possibilityId: 'poss-a', actor: 'duma', at: '2026-10-23T00:00:00.000Z' }, // after quorum — excluded from committed
      { id: 'part-4', possibilityId: 'poss-b', actor: 'aisha', at: '2026-10-22T00:00:00.000Z' },
    ] as OpsExportInput['participations'],
    linkedNodes: [
      { id: 'node-need-1', kind: 'need', label: 'boats', canonical: 'boats', source: 'manual', possibilityId: 'poss-a', required: true, category: 'equipment' },
      { id: 'node-offer-1', kind: 'offer', label: 'transport', canonical: 'transport', source: 'manual', possibilityId: 'poss-a' },
      { id: 'node-free', kind: 'need', label: 'unlinked', canonical: 'unlinked', source: 'manual' },
    ] as OpsExportInput['linkedNodes'],
    appreciations: [
      { id: 'ap-1', fromActor: 'aisha', toActor: 'biko', possibilityId: 'poss-a', at: '2026-10-24T00:00:00.000Z' },
      { id: 'ap-2', fromActor: 'aisha', toActor: 'biko', possibilityId: 'poss-a', at: '2026-10-24T01:00:00.000Z' }, // dup pair — deduped
      { id: 'ap-3', fromActor: 'biko', toActor: 'aisha', possibilityId: 'poss-a', at: '2026-10-24T02:00:00.000Z' },
    ] as OpsExportInput['appreciations'],
    attestations: [
      { id: 'att-1', nodeId: 'node-need-1', attester: 'chi', schemaRef: 'springforth.outcome.v1', payload: '{}', at: '2026-10-24T03:00:00.000Z' },
    ] as OpsExportInput['attestations'],
    checks: [
      { id: 'chk-1', nodeId: 'node-need-1', source: 'field-evidence', domain: 'environmental',
        result: 'match', score: 0.9, detail: 'filmed planting', at: '2026-10-24T04:00:00.000Z' },
    ] as OpsExportInput['checks'],
    forumEvidence: [
      { id: 'fp-1', possibilityId: 'poss-a', actor: 'chi', kind: 'evidence', text: 'photo set', at: '2026-10-24T05:00:00.000Z' },
    ] as OpsExportInput['forumEvidence'],
    claims: [
      { id: 'clm-1', possibilityId: 'poss-a', nodeIds: [], workScope: 'mangrove planting',
        timeframe: {}, contributors: [], oracleCheckIds: [], appreciationIds: [],
        artifactRefs: ['ipfs://artifact-9'], state: 'attested', createdAt: '2026-10-24T06:00:00.000Z' },
    ] as OpsExportInput['claims'],
    pledges: [
      { id: 'plg-1', possibilityId: 'poss-a', pledger: 'duma', amount: 50, currency: 'USD', state: 'bound', stateAt: '2026-10-22T00:00:00.000Z' },
    ] as OpsExportInput['pledges'],
    donations: [
      { id: 'don-1', roundId: 'r-1', needNodeId: 'node-need-1', donor: 'biko', amount: 10, currency: 'USD', settlement: 'settled', settlementRef: 'tx:1', at: '2026-10-23T00:00:00.000Z' },
    ] as OpsExportInput['donations'],
    streams: [
      { id: 'str-1', roundId: 'r-1', supporter: 'aisha', token: '0xabc',
        receiver: '0x' + '0'.repeat(40), flowRate: '100', accruedUnits: '500',
        state: 'active', createdAt: '2026-10-20T00:00:00.000Z' },
    ] as OpsExportInput['streams'],
    yields: [
      { id: 'yld-1', roundId: 'r-1', sponsor: 'duma', holderAddress: '0x' + '1'.repeat(40),
        tokenAddress: '0x' + '2'.repeat(40), yieldAccrued: 12.5, state: 'active',
        createdAt: T, updatedAt: '2026-10-24T00:00:00.000Z' },
    ] as OpsExportInput['yields'],
    rounds: [
      { id: 'r-1', title: 'Kilifi match', description: '', sponsorIds: [],
        matchingFund: { amount: 100, currency: 'USD' }, eligibleNeedIds: [],
        opensAt: T, closesAt: '2026-10-30T00:00:00.000Z', state: 'open',
        matchingMode: 'lr', conviction: false, acceptedTokens: {}, endowment: false },
    ] as OpsExportInput['rounds'],
    head: { seq: 42, hash: 'f'.repeat(64) },
    generatedAt: '2026-10-24T12:00:00.000Z',
  };
}

const linesOf = (body: string) => body.split('\n').filter(Boolean)
  .map((l) => JSON.parse(l) as Record<string, unknown>);

describe('ops export', () => {
  it('emits parseable NDJSON with the manifest last', () => {
    const { body } = buildOpsExport(fixture());
    expect(body.endsWith('\n')).toBe(true);
    expect(body).not.toContain('\r');
    const lines = linesOf(body);
    const manifest = lines.at(-1)!;
    expect(manifest.type).toBe('manifest');
    expect(manifest.spec).toBe(OPS_EXPORT_SPEC);
    expect(lines.every((l) => typeof l.type === 'string')).toBe(true);
  });

  it('file_sha256 recomputes over every line before the manifest (sed $d)', () => {
    const { body, manifest } = buildOpsExport(fixture());
    const parts = body.split('\n');           // […records, manifest, '']
    expect(parts.at(-1)).toBe('');            // file ends with a newline
    const payload = parts.slice(0, -2).join('\n') + '\n';  // = sed '$d' body
    expect(sha(payload)).toBe(manifest.file_sha256);
    expect(JSON.parse(parts.at(-2)!)).toEqual(manifest);   // manifest is last line
  });

  it('carries the ledger head at the cut', () => {
    const { manifest } = buildOpsExport(fixture());
    expect(manifest.cut).toEqual({ seq: 42, ledger_head: 'f'.repeat(64) });
  });

  it('pseudonymizes actors — stable, distinct, raw ids absent', () => {
    const { body } = buildOpsExport(fixture());
    for (const raw of ['aisha', 'biko', 'chi', 'duma'])
      expect(body).not.toContain(`"${raw}"`);   // quoted token — 'chi' legitimately sits inside 'matching_fund'
    expect(pseudonym('aisha')).toBe(pseudonym('aisha'));
    expect(pseudonym('aisha')).not.toBe(pseudonym('biko'));
    expect(pseudonym('aisha')).toMatch(/^a_[0-9a-f]{16}$/);
    expect(pseudonym('aisha', 'other-salt')).not.toBe(pseudonym('aisha'));
  });

  it('quorum committed set excludes post-activation joins', () => {
    const lines = linesOf(buildOpsExport(fixture()).body);
    const q = lines.find((l) => l.type === 'quorum')!;
    expect(q.activated_at).toBe('2026-10-22T00:00:00.000Z');
    // declarer + biko + chi joined before quorumAt; duma joined after.
    expect(q.committed).toHaveLength(3);
  });

  it('dedupes attestation edges to one per pair', () => {
    const lines = linesOf(buildOpsExport(fixture()).body);
    const app = lines.filter((l) => l.type === 'attestation_edge' && l.via === 'appreciation');
    expect(app).toHaveLength(2); // aisha→biko (earliest kept) + biko→aisha
    // ids ship pseudonymized (v1.1): x_ + sha256(spec:id:raw)[:16]
    const oid = (x: string) =>
      `x_${sha(`${OPS_EXPORT_SPEC}:id:${x}`).slice(0, 16)}`;
    expect(app[0]!.id).toBe(oid('ap-1'));
  });

  it('counts in the manifest match emitted lines', () => {
    const { body, manifest } = buildOpsExport(fixture());
    const lines = linesOf(buildOpsExport(fixture()).body);
    expect(manifest.records).toBe(lines.length - 1);
    for (const [type, n] of Object.entries(manifest.counts as Record<string, number>))
      expect(lines.filter((l) => l.type === type)).toHaveLength(n);
    expect(body).toContain('"type":"declaration"');
  });

  it('emits a revshare lane only when settled donations accrue skim', () => {
    const i = fixture();
    const zero = buildOpsExport(i).body;
    expect(zero).not.toContain('"lane":"revshare"');
    i.rounds = [{ ...i.rounds[0], skimBps: 1000 }];
    const lines = buildOpsExport(i).body.split('\n').filter(Boolean).map((l) => JSON.parse(l));
    const rs = lines.find((l) => l.lane === 'revshare');
    expect(rs).toBeDefined();
    expect(rs.amount).toBe(1); // $10 settled × 1000bps
    const mf = lines.find((l) => l.lane === 'matching_fund');
    expect(mf.skimBps).toBe(1000);
    expect(mf.upstreamSplitBps).toBe(0);
  });

  it('manifest carries revision and build stamp', () => {
    const { manifest } = buildOpsExport({ ...fixture(), build: 'd0f6bf3' });
    expect(manifest.revision).toBe('v1.8');
    expect(manifest.build).toBe('d0f6bf3');
    expect(buildOpsExport(fixture()).manifest.build).toBeNull();
  });

  it('emits cpp-lane records — vouchers, holdings, pools, exchanges, redemptions', () => {
    const i = fixture();
    i.vouchers = [{ id: 'vch-1', issuer: 'aisha', title: 'meals', unit: 'USD',
      description: '', terms: 'redeem at counter', supply: 100,
      state: 'issued', createdAt: T, source: 'local' }];
    i.holdings = [{ id: 'hold-aisha-vch-1', holder: 'aisha', voucherId: 'vch-1',
      amount: 60, updatedAt: T, source: 'local' }];
    i.pools = [{ id: 'pool-1', name: 'local', description: '', operator: 'biko',
      indexUnit: 'USD',
      accepted: [{ voucherId: 'vch-1', rate: 4, limit: 1000, state: 'accepted' }],
      poolFeeBps: 250, protocolFeeBps: 50, protocolFeeSink: 'protocol',
      state: 'open', createdAt: T, source: 'local' }];
    i.exchanges = [{ id: 'ex-1', poolId: 'pool-1', actor: 'chi',
      give: { voucherId: 'vch-1', amount: 10 },
      receive: { voucherId: 'vch-1', amount: 0 } as never,
      fees: { voucherId: 'vch-1', pool: 0.25, protocol: 0.05 },
      rates: { give: 4, receive: 4 }, at: T, source: 'local' }];
    i.redemptions = [{ id: 'red-1', voucherId: 'vch-1', holder: 'chi',
      amount: 5, note: '', state: 'outstanding', at: T }];
    const lines = linesOf(buildOpsExport(i).body);
    for (const t of ['voucher', 'holding', 'pool', 'pool_exchange', 'redemption'])
      expect(lines.some((l) => l.type === t), `record type ${t}`).toBe(true);
    const pool = lines.find((l) => l.type === 'pool')!;
    expect((pool.accepted as { voucherId: string }[])[0]!.voucherId).toMatch(/^x_/);
    const ex = lines.find((l) => l.type === 'pool_exchange')!;
    expect(ex.rates).toEqual({ give: 4, receive: 4 });
  });

  it('v1.5: emits denominator records — tests, disputes, effort, baselines, readouts, anchors, funnel', () => {
    const i = fixture();
    i.tests = [{ id: 'tst-1', possibilityId: 'poss-a', actor: 'chi',
      belief: 'boats suffice', action: 'trial run', measure: 'completion',
      failState: 'tide too high', state: 'failed',
      result: { actor: 'chi', text: 'tide won', at: '2026-10-23T00:00:00.000Z' },
      at: T, resolvedAt: '2026-10-23T01:00:00.000Z' }] as OpsExportInput['tests'];
    i.opsReports = [{ id: 'opsrep-1', possibilityId: 'poss-a', actor: 'ops-leg',
      channel: 'whatsapp', text: 'coordinated planting rota offline', at: T }] as OpsExportInput['opsReports'];
    i.efforts = [{ id: 'eff-1', week: '2026-W43', actor: 'ops-leg',
      possibilityId: 'poss-a', hours: 6, activity: 'rota coordination',
      selfReported: true, at: T }] as OpsExportInput['efforts'];
    i.baselines = [{ id: 'base-1', cohort: 'mars-2026', actor: 'ops-leg',
      period: '8 weeks', summary: 'met weekly, no platform', at: T }] as OpsExportInput['baselines'];
    i.readouts = [{ id: 'ro-1', possibilityId: 'poss-a', title: 'Pilot readout',
      result: 'null', body: 'quorum formed, zero match', actor: 'ops-leg',
      at: T, publishedAt: T }] as OpsExportInput['readouts'];
    i.disputes = [{ id: 'dsp-1', targetKind: 'claim', targetId: 'clm-1',
      by: 'duma', reason: 'film shows different site', state: 'open', at: T }] as OpsExportInput['disputes'];
    i.anchors = [{ id: 'anchor-42-alice.btc.calendar.opentimestamps.org',
      seq: 42, hash: 'f'.repeat(64),
      calendar: 'https://alice.btc.calendar.opentimestamps.org',
      receipt: 'AAAA', status: 'pending', submittedAt: T }] as OpsExportInput['anchors'];
    const { body, manifest } = buildOpsExport(i);
    const lines = linesOf(body);
    for (const t of ['test_resolution', 'coordination_effort', 'baseline_report',
      'readout', 'dispute', 'anchor'])
      expect(lines.some((l) => l.type === t), `record type ${t}`).toBe(true);
    const ev = lines.find((l) => l.via === 'ops-report')!;
    expect(ev.verification).toBe('self-reported');
    expect(ev.textHash).toBe(sha('coordinated planting rota offline'));
    const ce = lines.find((l) => l.type === 'coordination_effort')!;
    expect(ce.selfReported).toBe(true);
    const an = lines.find((l) => l.type === 'anchor')!;
    expect(an.seq).toBe(42);
    expect(an.calendar).toBe('alice.btc.calendar.opentimestamps.org');
    const f = manifest.funnel as Record<string, number>;
    expect(f.declared).toBe(2);
    expect(f.quorum).toBe(1);
    expect(f.testFailed).toBe(1);
    expect(f.disputed).toBe(1);
  });

  it('v1.5: attestation_edge carries attesterCount per subject', () => {
    const i = fixture();
    i.attestations = [
      { id: 'att-1', claimId: 'clm-1', attester: 'chi', schemaRef: 's', payload: '{}', at: T },
      { id: 'att-2', claimId: 'clm-1', attester: 'duma', schemaRef: 's', payload: '{}', at: T },
      { id: 'att-3', claimId: 'clm-1', attester: 'aisha', schemaRef: 's', payload: '{}', at: T },
    ] as OpsExportInput['attestations'];
    const lines = linesOf(buildOpsExport(i).body);
    const edges = lines.filter((l) => l.type === 'attestation_edge' && l.via === 'attestation');
    expect(edges).toHaveLength(3);
    for (const e of edges) expect(e.attesterCount).toBe(3);
  });

  it('is deterministic — same cut, same file_sha256', () => {
    const a = buildOpsExport(fixture());
    const b = buildOpsExport(fixture());
    expect(a.manifest.file_sha256).toBe(b.manifest.file_sha256);
    expect(a.body).toBe(b.body);
  });

  it('v1.6: emits the Beacon-review record types + field additions', () => {
    const i = fixture();
    i.outcomes = [{ id: 'oc-1', possibilityId: 'poss-a', actor: 'chi',
      outcome: 'positive', energyDelta: 1, wouldRepeat: true,
      incremental: 'true', costReport: 'half a day',
      collector: 'enumerator', lang: 'sw', selfReported: true, at: T }];
    i.exposures = [{ id: 'exposure-poss-a-chi', possibilityId: 'poss-a',
      actor: 'chi', at: T }];
    i.referrals = [{ id: 'ref-1', possibilityId: 'poss-a', fromActor: 'aisha',
      toActor: 'duma', note: 'you would love this', at: T }];
    i.interests = [{ id: 'int-1', possibilityId: 'poss-a', actor: 'duma',
      level: 2, source: 'referral', relation: 'known', at: T }];
    i.questions = [{ id: 'q-1', possibilityId: 'poss-a', actor: 'duma',
      text: 'when is the planting?', state: 'answered',
      answer: { actor: 'aisha', text: 'tuesday', at: T }, at: T }];
    i.decisions = [{ id: 'cd-1', possibilityId: 'poss-a', title: 'move date',
      mode: 'consent', proposer: 'chi', state: 'decided',
      outcome: 'approved', rationale: 'tide window',
      responses: [{ actor: 'biko', kind: 'support', text: '', at: T }],
      createdAt: T }] as unknown as OpsExportInput['decisions'];
    i.passes = [{ id: 'pass-1', possibilityId: 'poss-a', actor: 'duma', at: T },
      { id: 'pass-2', possibilityId: 'poss-a', actor: 'biko', at: T }];
    i.interventions = [{ id: 'iv-1', type: 'nudge', targetKind: 'possibility',
      targetId: 'poss-a', channel: 'whatsapp', actor: 'ops-leg', at: T }];
    i.exits = [{ id: 'ex-1', actor: 'duma', reason: 'time cost', at: T }];
    i.accessExclusions = [{ id: 'ax-1', channel: 'telegram',
      reason: 'no-device', count: 2, actor: 'ops-leg', at: T }];
    i.amendments = [{ id: 'am-1', subject: 'metric', field: 'viableRate',
      oldValue: '', newValue: 'defined', reason: 'review integration',
      approver: 'ops-leg', independent: true, effectiveSeq: 42, at: T }];
    const { body, manifest } = buildOpsExport(i);
    const lines = linesOf(body);
    for (const t of ['outcome_report', 'exposure', 'referral', 'interest',
      'question', 'council_decision', 'pass_summary', 'intervention',
      'exit', 'access_exclusion', 'amendment'])
      expect(lines.some((l) => l.type === t), `record type ${t}`).toBe(true);
    // outcome_report: selfReported is load-bearing, never dropped.
    const oc = lines.find((l) => l.type === 'outcome_report')!;
    expect(oc.selfReported).toBe(true);
    expect(oc.collector).toBe('enumerator');
    expect(oc.incremental).toBe('true');
    // exposure is honestly labeled self-asserted, not verified.
    const ex = lines.find((l) => l.type === 'exposure')!;
    expect(ex.attribution).toBe('self-asserted');
    // pass_summary carries NO actor field — aggregate only.
    const ps = lines.find((l) => l.type === 'pass_summary')!;
    expect(ps.count).toBe(2);
    expect('actor' in ps).toBe(false);
    expect('fromActor' in ps).toBe(false);
    // amendment keeps values raw (governance visibility), hashes reason.
    const am = lines.find((l) => l.type === 'amendment')!;
    expect(am.newValue).toBe('defined');
    expect(am.independent).toBe(true);
    expect(String(am.reasonHash)).toMatch(/^[0-9a-f]{64}$/);
    // funnel gains the new denominators.
    const f = manifest.funnel as Record<string, number>;
    expect(f.surveyed).toBe(1);
    expect(f.interventions).toBe(1);
    expect(f.exits).toBe(1);
    expect(f.amendments).toBe(1);
  });

  it('v1.6: declaration/commitment carry the new dimension fields', () => {
    const i = fixture();
    i.possibilities[0]!.occasion = 'weekly rota';
    i.possibilities[0]!.beneficiary = 'community';
    i.participations[0]!.source = 'referral';
    i.participations[0]!.relation = 'vouched';
    const lines = linesOf(buildOpsExport(i).body);
    const d = lines.find((l) => l.type === 'declaration')!;
    expect(d.occasion).toBe('weekly rota');
    expect(d.beneficiary).toBe('community');
    const c = lines.find((l) => l.type === 'commitment')!;
    expect(c.source).toBe('referral');
    expect(c.relation).toBe('vouched');
  });

  it('v1.7: attesterCount is namespaced per lane — no actor/claim collision', () => {
    // The 2026-11 synthetic case: an appreciation target that collides
    // with a claim id must not count toward the claim's attesters.
    const i = fixture();
    i.appreciations = [
      { id: 'ap-1', fromActor: 'x1', toActor: 'clm-1', at: T },
      { id: 'ap-2', fromActor: 'x2', toActor: 'clm-1', at: T },
    ] as OpsExportInput['appreciations'];
    i.attestations = [
      { id: 'att-1', claimId: 'clm-1', attester: 'eve', schemaRef: 's', payload: '{}', at: T },
    ] as OpsExportInput['attestations'];
    const lines = linesOf(buildOpsExport(i).body);
    const att = lines.find((l) => l.type === 'attestation_edge' && l.via === 'attestation')!;
    expect(att.attesterCount).toBe(1);           // was 3 under the shared map
    const app = lines.find((l) => l.type === 'attestation_edge' && l.via === 'appreciation')!;
    expect(app.attesterCount).toBe(2);
  });

  it('v1.7: eligibleAttesterCount excludes the card’s committed participants', () => {
    const i = fixture();
    i.attestations = [
      { id: 'att-1', claimId: 'clm-1', attester: 'biko', schemaRef: 's', payload: '{}', at: T },   // participant — excluded
      { id: 'att-2', claimId: 'clm-1', attester: 'eve', schemaRef: 's', payload: '{}', at: T },    // outsider — counts
      { id: 'att-3', claimId: 'clm-1', attester: 'eve', schemaRef: 's', payload: '{}', at: T },
    ] as OpsExportInput['attestations'];
    const lines = linesOf(buildOpsExport(i).body);
    const edges = lines.filter((l) => l.type === 'attestation_edge' && l.via === 'attestation');
    // clm-1 belongs to poss-a; committed = aisha + biko/chi/duma.
    for (const e of edges) {
      expect(e.attesterCount).toBe(2);
      expect(e.eligibleAttesterCount).toBe(1);   // only 'eve'
      expect(e.possibilityId).toBe('poss-a');
    }
    const m = buildOpsExport(i).manifest;
    expect(String(m.attesterModel)).toMatch(/independence not established/);
  });

  it('v1.7: join keys are raw where the target row publishes raw', () => {
    const i = fixture();
    i.efforts = [{ id: 'eff-1', week: '2026-W43', actor: 'ops',
      possibilityId: 'poss-a', hours: 3, activity: '', selfReported: true, at: T }] as OpsExportInput['efforts'];
    i.readouts = [{ id: 'ro-1', possibilityId: 'poss-a', roundId: 'r-1',
      title: 'r', result: 'null', body: '', actor: 'ops', at: T }] as OpsExportInput['readouts'];
    i.baselines = [{ id: 'b-1', cohort: 'mars-2026', actor: 'ops',
      period: '8w', summary: 'met offline', at: T }] as OpsExportInput['baselines'];
    i.clcTracks = [{ id: 'ct-1', possibilityId: 'poss-a', actor: 'ops',
      status: 'submitted', at: T }] as OpsExportInput['clcTracks'];
    const lines = linesOf(buildOpsExport(i).body);
    expect(lines.find((l) => l.type === 'coordination_effort')!.possibilityId).toBe('poss-a');
    const ro = lines.find((l) => l.type === 'readout')!;
    expect(ro.possibilityId).toBe('poss-a');
    expect(ro.roundId).toBe('r-1');
    expect(lines.find((l) => l.type === 'baseline_report')!.cohort).toBe('mars-2026');
    expect(lines.find((l) => l.type === 'clc_track')!.possibilityId).toBe('poss-a');
    // interventions join possibility targets raw, actors pseudonymized
    i.interventions = [{ id: 'iv-1', type: 'nudge', targetKind: 'possibility',
      targetId: 'poss-a', channel: '', actor: 'ops', at: T },
      { id: 'iv-2', type: 'nudge', targetKind: 'actor', targetId: 'biko',
        channel: '', actor: 'ops', at: T }] as OpsExportInput['interventions'];
    const ivs = linesOf(buildOpsExport(i).body).filter((l) => l.type === 'intervention');
    expect(ivs.find((x) => x.targetKind === 'possibility')!.targetId).toBe('poss-a');
    expect(String(ivs.find((x) => x.targetKind === 'actor')!.targetId)).toMatch(/^a_[0-9a-f]{16}$/);
  });

  it('v1.7: pledge/donation lanes carry custody labels, not implied money', () => {
    const i = fixture();
    const lines = linesOf(buildOpsExport(i).body);
    const pl = lines.find((l) => l.type === 'match_flow' && l.lane === 'pledge')!;
    expect(pl.custody).toBe('none');
    expect(String(pl.stateMeaning)).toMatch(/not money held/);
    expect(pl.depositRef).toBeNull();
    const dn = lines.find((l) => l.type === 'match_flow' && l.lane === 'donation')!;
    expect(dn.custody).toBe('external-referenced');
    i.pledges[0]!.depositRef = 'oc-order-9';
    i.pledges[0]!.rail = 'open-collective';
    const pl2 = linesOf(buildOpsExport(i).body)
      .find((l) => l.type === 'match_flow' && l.lane === 'pledge')!;
    expect(pl2.custody).toBe('external-referenced');
    expect(pl2.depositRef).toBe('oc-order-9');
  });

  it('v1.7: applications emit with rejections visible; pass_summary has an id', () => {
    const i = fixture();
    i.applications = [{ id: 'app-1', roundId: 'r-1', needNodeId: 'node-need-1',
      applicant: 'duma', statement: 'please include us', state: 'rejected',
      at: T, reviewedAt: T }] as OpsExportInput['applications'];
    const lines = linesOf(buildOpsExport(i).body);
    const app = lines.find((l) => l.type === 'application')!;
    expect(app.state).toBe('rejected');
    expect(app.roundId).toBe('r-1');
    expect(String(app.applicant)).toMatch(/^a_[0-9a-f]{16}$/);
    const ps = lines.find((l) => l.type === 'pass_summary');
    expect(ps).toBeUndefined();                       // no passes in fixture
    i.passes = [{ id: 'p-1', possibilityId: 'poss-a', actor: 'duma', at: T }] as OpsExportInput['passes'];
    const ps2 = linesOf(buildOpsExport(i).body).find((l) => l.type === 'pass_summary')!;
    expect(ps2.id).toBe('pass-summary-poss-a');
    expect(ps2.count).toBe(1);
  });

  it('v1.7: rulesVersion epochs — every record states the rules it ran under', () => {
    const i = fixture();
    i.amendments = [
      { id: 'am-1', subject: 'threshold', field: 'minParticipants',
        oldValue: '2', newValue: '3', reason: 'tighten', approver: 'ops',
        independent: true, effectiveSeq: 40, at: '2026-10-23T00:00:00.000Z' },
      { id: 'am-2', subject: 'metric', field: 'viableRate',
        oldValue: '', newValue: 'defined', reason: 'review', approver: 'ops',
        independent: false, at: '2026-10-25T00:00:00.000Z' },
    ] as OpsExportInput['amendments'];
    const { body, manifest } = buildOpsExport(i);
    const lines = linesOf(body);
    const before = lines.find((l) => l.type === 'declaration' && l.possibilityId === 'poss-b')!;
    expect(before.rulesVersion).toBe(1);              // created 10-21, before am-1
    const during = lines.find((l) => l.type === 'declaration' && l.possibilityId === 'poss-a')!;
    expect(during.rulesVersion).toBe(1);              // created 10-20, before am-1
    const quorum = lines.find((l) => l.type === 'quorum')!;
    expect(quorum.rulesVersion).toBe(1);              // activated 10-22
    const epochs = manifest.rulesEpochs as { version: number; since: string | null }[];
    expect(epochs).toHaveLength(3);
    expect(epochs[0]).toMatchObject({ version: 1, since: null });
    expect(epochs[1].version).toBe(2);
    expect(epochs[2].version).toBe(3);
  });

  it('v1.7: manifest states round status and cancelled denominator', () => {
    const i = fixture();
    const m1 = buildOpsExport(i).manifest;
    const r1 = m1.round as { state: string; open: string[] };
    expect(r1.state).toBe('open');                    // fixture round r-1 is open
    expect(r1.open).toEqual(['r-1']);
    i.rounds[0]!.state = 'closed';
    const m2 = buildOpsExport(i).manifest;
    const r2 = m2.round as { state: string; note: string };
    expect(r2.state).toBe('not-open');
    expect(r2.note).toMatch(/pre-pilot records/);
    i.possibilities[1]!.status = 'cancelled';
    const f = buildOpsExport(i).manifest.funnel as Record<string, number>;
    expect(f.cancelled).toBe(1);
  });


  it('v1.8: emits allocation/forecast/comparison records with pseudonymized evaluator projections', () => {
    const i = fixture();
    i.allocationSnapshots = [{
      id: 'alloc-funding-round-r-1', subjectKind: 'funding-round', subjectId: 'r-1',
      spec: 'springforth.allocation-snapshot/v1',
      cut: { seq: 42, ledgerHead: 'f'.repeat(64), at: T },
      mechanism: 'lr', inputHash: 'a'.repeat(64), paramsHash: 'b'.repeat(64),
      outputHash: 'c'.repeat(64), sensitivityHash: 'd'.repeat(64),
      counterfactualsHash: 'e'.repeat(64), createdAt: T,
    }];
    i.forecastQuestions = [{
      id: 'fq-1', possibilityId: 'poss-a', resolutionStatement: 'completed by cutoff',
      policyId: 'springforth.attested-completion/v1', cutoff: '2026-10-25T00:00:00.000Z',
      minAttesters: 3, disputeGraceHours: 72,
      predictorPolicy: { mode: 'allowlist', members: ['alice', 'carol'], minValue: 1 }, state: 'resolved',
      resolution: { outcome: 'yes', resolvedAt: '2026-10-28T00:00:00.000Z', positiveAttesters: [], negativeAttesters: [], openDisputeIds: [], basisHash: 'a'.repeat(64) },
      createdAt: T,
    }];
    i.forecasts = [{
      id: 'fc-fq-1-alice-x', questionId: 'fq-1', possibilityId: 'poss-a', surface: 'manual',
      source: '', predictor: 'alice', probability: 0.7, filedAt: '2026-10-22T00:00:00.000Z',
      evidenceRef: 'https://example.test/evidence', liquidity: 10,
    }];
    i.forecastFreezes = [{
      id: 'ff-1', questionId: 'fq-1', forecastId: 'fc-fq-1-alice-x', possibilityId: 'poss-a',
      surface: 'manual', source: '', predictor: 'alice', probability: 0.7,
      filedAt: '2026-10-22T00:00:00.000Z', frozenAt: '2026-10-22T01:00:00.000Z', quorumAt: '2026-10-22T00:00:00.000Z',
    }];
    i.forecastScores = [{
      id: 'latest', spec: 'springforth.forecast-score/v1', inputHash: 'a'.repeat(64), outputHash: 'b'.repeat(64),
      result: { algorithm: 'forecast-score/v1', scores: [{ questionId: 'fq-1', forecastId: 'fc-fq-1-alice-x', predictor: 'alice', brier: 0.09 }], questions: [{ questionId: 'fq-1', scoredForecasts: 1 }] },
      computedAt: T,
    }];
    i.comparisonSets = [{
      id: 'cmpset-1', title: 'repos', purpose: 'test', context: '', state: 'computed',
      subjects: [{ key: 'a', kind: 'repo', label: 'A', aliases: [] }, { key: 'b', kind: 'repo', label: 'B', aliases: [] }],
      algorithm: 'partial-bt/v1', jurorPolicy: { mode: 'allowlist', members: ['juror-one'], minValue: 1 },
      resultInputHash: 'a'.repeat(64), resultOutputHash: 'b'.repeat(64), createdAt: T,
    }];
    i.comparisons = [{
      id: 'cmp-1', setId: 'cmpset-1', juror: 'juror-one', a: 'a', b: 'b', winner: 'a', magnitude: 2,
      rationale: 'clearly better', note: '', at: T,
    }];
    i.comparisonResults = [{
      id: 'cmpres-cmpset-1', setId: 'cmpset-1', spec: 'springforth.comparison-result/v1',
      inputHash: 'a'.repeat(64), outputHash: 'b'.repeat(64), input: {},
      result: { primary: { tiers: [{ tier: 0, subjects: ['a'] }], diagnostics: { comparisonCount: 1 }, objective: { dl: 1 } } },
      computedAt: T,
    }];
    i.vectorScores = [{
      id: 'vs-1', setId: 'cmpset-1', label: 'manual', mechanism: 'manual', submitter: 'alice',
      vector: { a: 1, b: 0 }, vectorHash: 'a'.repeat(64), inputHash: 'b'.repeat(64), outputHash: 'c'.repeat(64),
      result: { directionalAgreement: 1, inversions: { count: 0, rate: 0, examples: [] } }, at: T,
    }];
    const { body } = buildOpsExport(i);
    const lines = linesOf(body);
    for (const type of ['allocation_snapshot', 'forecast_question', 'forecast', 'forecast_freeze',
      'forecast_score', 'comparison_set', 'comparison', 'comparison_result', 'vector_score'])
      expect(lines.some((l) => l.type === type), `record type ${type}`).toBe(true);
    const score = lines.find((l) => l.type === 'forecast_score')!;
    expect(JSON.stringify(score.result)).not.toContain('alice');
    expect(JSON.stringify(score.result)).not.toContain('fc-fq-1-alice-x');
    expect(JSON.stringify(score.result)).not.toContain('fq-1');
    expect((score.result as { questions: { questionId: string }[] }).questions[0]!.questionId).toMatch(/^x_/);
    const question = lines.find((l) => l.type === 'forecast_question')!;
    expect((question.predictorPolicy as { members: string[] }).members[0]).toMatch(/^a_/);
    const comparisonSet = lines.find((l) => l.type === 'comparison_set')!;
    expect((comparisonSet.jurorPolicy as { members: string[] }).members[0]).toMatch(/^a_/);
    expect(body).not.toContain('juror-one');
    expect(lines.find((l) => l.type === 'comparison')!.rationaleHash).toBe(sha('clearly better'));
  });

});
