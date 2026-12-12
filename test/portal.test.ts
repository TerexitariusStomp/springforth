import { describe, expect, it } from 'vitest';
import { renderLandingPage, tickerLines } from '../src/portal/landing.ts';
import { renderPossibilitiesPage, type CardConnections } from '../src/portal/possibilities.ts';
import { renderCollaboratePage } from '../src/portal/collaborate.ts';
import { renderFundPage } from '../src/portal/fund.ts';
import { renderImpactPage } from '../src/portal/impact.ts';
import { renderCommunityPage } from '../src/portal/community.ts';
import { renderHowItWorksPage } from '../src/portal/howitworks.ts';
import { renderRoundsPage, renderRoundPage } from '../src/portal/rounds.ts';
import { renderComparisonIndex, renderComparisonPage } from '../src/portal/comparisons.ts';
import { renderLedgerPage, renderLedgerVerifyPage } from '../src/portal/ledger.ts';
import { renderWhitepaper } from '../src/portal/whitepaper.ts';
import { pageShell } from '../src/portal/theme.ts';
import { renderSearchPage } from '../src/portal/search.ts';
import { renderNetworkSvg } from '../src/portal/network.ts';
import { displayName } from '../src/portal/ui.ts';
import type { OverlapRecord, PlanNode } from '../src/coordination';

const possibility = {
  id: 'p1', title: 'Plant mangroves at Mida Creek', description: 'Community planting day',
  declarerId: 'aisha', place: 'Mida Creek', deadline: '2099-11-01T00:00:00Z',
  minParticipants: 3, status: 'active' as const, createdAt: '2026-10-20T00:00:00Z',
};

const node = (o: Partial<PlanNode> & { id: string; label: string }): PlanNode => ({
  kind: 'action', canonical: o.label.toLowerCase(), source: 'test',
  orgIds: [], tags: [], timeframe: {}, description: '', ...o,
});

const rec = (o: Partial<OverlapRecord> & { id: string }): OverlapRecord => ({
  kind: 'overlap', nodeIds: ['n1', 'n2'], confidence: 0.8,
  evidence: [{ field: 'label', a: 'x', b: 'y', score: 0.8 }],
  reasoning: 'test reasoning', status: 'proposed', validations: [],
  createdAt: '2026-10-20T00:00:00Z', ...o,
});

const emptyCollab = {
  lang: 'en' as const, commitments: [], byCapital: {}, resources: [],
  overlaps: [], nodes: [], plans: [], signals: [],
};

describe('portal renderers', () => {
  it('landing renders how-it-works + cards', () => {
    const html = renderLandingPage({
      cards: [{ possibility, participants: 2 }],
      proposedOverlaps: 1, unmetNeeds: 2, actionNodes: [], planCount: 3,
      ticker: [], participantsTotal: 4, participantInitials: ["D", "A"], placesCount: 2, hoursTotal: 12,
      completedCount: 1, quorumRate: 50,
    });
    expect(html).toContain('Plant mangroves');
    expect(html).toContain('/possibilities');
    expect(html).toContain('/how-it-works');      // walkthrough link, not /docs
    expect(html).toContain('What you can do here'); // door row
  });
  it('possibilities page renders a card', () => {
    const html = renderPossibilitiesPage([
      {
        ...possibility, score: 0.5,
        scoring: { score: 0.5, trust: 0, urgency: 0.5, cover: 0.5 },
        participantCount: 2, needs: [], bringing: [],
        quorum: { met: false, required: 3, requiredMet: 0 },
      },
    ] as never);
    expect(html).toContain('Plant mangroves');
  });
  it('collaborate hub renders H1 + every section id on empty input', () => {
    const html = renderCollaboratePage(emptyCollab);
    expect(html).toContain('together, not twice.');
    for (const id of ['id="needs"', 'id="overlaps"', 'id="outcomes"',
      'id="plans"', 'id="commons"', 'id="ask"'])
      expect(html).toContain(id);
  });
  it('fund hub renders H1 + every section id on empty input', () => {
    const html = renderFundPage({
      lang: 'en', rounds: [], donations: [], gates: new Map(),
      pledges: [], retroRounds: [], badgeholders: [],
      streams: [], yieldStreams: [], possibilities: [],
    });
    expect(html).toContain('what works.');
    for (const id of ['id="rounds"', 'id="pledges"', 'id="retro"',
      'id="streams"', 'id="endowment"'])
      expect(html).toContain(id);
  });
  it('impact hub renders H1 + every section id on empty input', () => {
    const html = renderImpactPage({
      lang: 'en', metrics: {}, checks: [], nodes: [], sources: [],
      claims: [], attestations: [], releases: [], slices: {},
      verify: { ok: true, events: 0 }, events: [], possibilities: [],
    });
    expect(html).toContain('actually happened.');
    for (const id of ['id="results"', 'id="value"', 'id="claims"',
      'id="evidence"', 'id="proof"', 'id="data"'])
      expect(html).toContain(id);
  });
  it('impact #data renders the source registry with live/key-gated status', () => {
    const html = renderImpactPage({
      lang: 'en', metrics: {}, checks: [], nodes: [],
      sources: [
        { key: 'ea-flood', source: 'iot', name: 'EA Flood Monitoring',
          license: 'Open Government Licence', methodology: 'active warnings',
          needs: null, configured: true, lastFetch: '2026-10-22T00:00:00Z' },
        { key: 'eo-data-hub', source: 'remote-sensing', name: 'EO Data Hub',
          license: 'Copernicus/EOCIS open', methodology: 'Sentinel-2 L2A',
          needs: 'EODATAHUB_KEY', configured: false, lastFetch: null },
      ],
      claims: [], attestations: [], releases: [], slices: {},
      verify: { ok: true, events: 0 }, events: [], possibilities: [],
    });
    expect(html).toContain('EA Flood Monitoring');
    expect(html).toContain('EO Data Hub');
    expect(html).toContain('EODATAHUB_KEY');
    expect(html).toContain('Signed releases');
  });
  it('community hub renders H1 + every section id on empty input', () => {
    const html = renderCommunityPage({
      lang: 'en', people: [], mutual: [], proposals: [], ballots: [],
      params: [], governable: {}, voters: 0,
    });
    expect(html).toContain('people behind it.');
    for (const id of ['id="people"', 'id="trust"', 'id="decisions"'])
      expect(html).toContain(id);
  });
  it('how-it-works renders the seven stops', () => {
    const html = renderHowItWorksPage('en');
    expect(html).toContain('works, end to end.');
    for (const m of ['/possibilities', '/collaborate#overlaps',
      '/fund', '/impact', '/community#trust'])
      expect(html).toContain(m);
  });
  it('ledger pages render translated chrome', () => {
    const ledger = renderLedgerPage(
      [{ seq: 1, at: '2026-10-20T00:00:00Z', actor: 'demo-a',
        kind: 'possibility.declared', payload: {}, prev_hash: '', hash: 'ab'.repeat(32) }],
      { ok: true, events: 1 });
    expect(ledger).toContain('ledger.');
    expect(ledger).toContain('chain verified');
    const verify = renderLedgerVerifyPage({ ok: false, brokenAt: 7 });
    expect(verify).toContain('broken.');
  });
});

// Overlap queue — the reviewer contract: human-only merging, default
// confidence floor, 12-per-page pagination, node-focus shows everything.
describe('overlap queue', () => {
  const collab = (overlaps: OverlapRecord[], q: Record<string, unknown> = {}) =>
    renderCollaboratePage({
      ...emptyCollab,
      nodes: [node({ id: 'n1', label: 'Plan A' }), node({ id: 'n2', label: 'Plan B' })],
      overlaps,
      ...q,
    });
  it('default hides <0.5 machine flags; ?overlaps=all shows them', () => {
    const low = rec({ id: 'r-low', confidence: 0.2 });
    const high = rec({ id: 'r-high', confidence: 0.9 });
    const def = collab([low, high]);
    // record ids surface in the validate-form action — presence = rendered
    expect(def).toContain('/overlaps/r-high/');
    expect(def).not.toContain('/overlaps/r-low/');
    expect(def).toContain('Show lower-confidence matches (1)');
    const all = collab([low, high], { overlapsAll: true });
    expect(all).toContain('/overlaps/r-low/');
    expect(all).toContain('Hide lower-confidence matches');
  });
  it('confirmed/coordinated records survive the confidence floor', () => {
    const confirmed = rec({ id: 'r-c', confidence: 0.1, status: 'confirmed' });
    const coordinated = rec({ id: 'r-k', confidence: 0.1, status: 'coordinated' });
    const html = collab([confirmed, coordinated]);
    // both are rendered as review cards — the confirm form is absent on
    // coordinated records but the card itself must be present
    expect(html).toContain('confirmed');
    expect(html).toContain('coordinated');
    expect(html).not.toContain('Show lower-confidence');
  });
  it('pages the queue 12 records per page', () => {
    const many = Array.from({ length: 15 }, (_, i) =>
      rec({ id: `r-${i}`, confidence: 0.9 }));
    const p1 = collab(many);
    const p2 = collab(many, { page: 2 });
    // ids are not in card output — count cards instead
    const countCards = (h: string) =>
      (h.match(/class="card"/g) ?? []).length;
    expect(countCards(p2)).toBeLessThan(countCards(p1));
    expect(p2).toContain('Page 2');
  });
  it('?node=<id> focuses that node and shows the correction form', () => {
    const low = rec({ id: 'r-low', confidence: 0.1, nodeIds: ['n1', 'n9'] });
    const html = collab([low], { nodeFocus: 'n1' });
    expect(html).toContain('/nodes/n1/correct');
    expect(html).toContain('Showing every record for');
  });
  it('collaborate renders a fixture overlap card', () => {
    const html = collab([rec({ id: 'r1' })]);
    expect(html).toContain('Plan A');
    expect(html).toContain('Plan B');
    expect(html).toContain('/overlaps/r1/validate');
  });
});

// Card → hub connections
describe('card connections', () => {
  const card = () => ({
    ...possibility, score: 0.5,
    scoring: { score: 0.5, trust: 0, urgency: 0.5, cover: 0.5 },
    participantCount: 2, needs: [], bringing: [],
    quorum: { met: false, required: 3, requiredMet: 0 },
  });
  const conn: CardConnections = {
    overlapCount: 2, focusNodeId: 'n1',
    rounds: [{ id: 'r1', title: 'Spring round' }],
    committed: { GBP: 45 }, pledges: 3,
    claimId: 'claim-9', hasReport: true,
  };
  it('renders overlap, round, funding, claim and report links', () => {
    const html = renderPossibilitiesPage([card()] as never, [], undefined,
      { connections: { p1: conn } });
    for (const m of [
      'Connected',
      '/collaborate?node=n1#overlaps',
      '/rounds/r1', 'Spring round',
      '/fund#pledges', '45',
      '/claims/claim-9',
      '/possibilities/p1/report',
    ]) expect(html).toContain(m);
  });
  it('renders no Connected block when empty', () => {
    const html = renderPossibilitiesPage([card()] as never, [], undefined,
      { connections: { p1: { overlapCount: 0, rounds: [], committed: {}, pledges: 0, hasReport: false } } });
    expect(html).not.toContain('>Connected<');
  });
  it('renders trail, council, forum, reviews and geo on a quorum card', () => {
    const quorumCard = { ...card(), status: 'quorum' as const,
      participants: [{ actor: 'priya' }],
      value: { byCurrency: { GBP: {
        asked: 850, riskAvoided: 3600000, total: 1200, riskPerUnit: 5340,
        capitals: { financial: 800, human: 400, social: 0, natural: 3600000 } } },
        method: ['volunteer time — 19h declared × GBP 14.43/h (ONS)'],
        hoursTotal: 19 } };
    const html = renderPossibilitiesPage([quorumCard] as never, [], undefined,
      { connections: { p1: {
        ...conn,
        trail: [
          { seq: 0, at: '2026-10-22T00:00:00Z', actor: 'aisha', kind: 'possibility.declared' },
          { seq: 1, at: '2026-10-22T01:00:00Z', actor: 'priya', kind: 'possibility.joined' },
        ],
        seats: [
          { actor: 'aisha', role: 'declarer' },
          { actor: 'priya', role: 'participant' },
          { actor: 'vera', role: 'verifier' },
        ],
        posts: [
          { id: 'fp1', actor: 'aisha', kind: 'note', text: 'debrief thread', at: '2026-10-22T02:00:00Z' },
          { id: 'fp2', parentId: 'fp1', actor: 'vera', kind: 'evidence', text: 'checked in person', at: '2026-10-22T03:00:00Z' },
        ],
        notes: [{ from: 'priya', to: 'aisha', note: 'organized the tools' }],
        geo: { lat: -3.35, lon: 40.02 },
      } } });
    for (const m of [
      'class="trail"', 'Audit trail', 'declared', 'joined', '/ledger',
      'class="council"', 'The council', 'self-declared',
      'class="forum"', 'debrief thread', 'checked in person',
      '/possibilities/p1/forum', '/possibilities/p1/council',
      'class="reviews"', 'organized the tools',
      'map-mini', 'class="scen"', 'Two pathways',
      '/possibilities/p1/pledge',
    ]) expect(html).toContain(m);
  });
  it('hides the pledge form on expired cards and shows reason lines', () => {
    const dead = { ...card(), status: 'expired' as const };
    const conns = { p1: { ...conn,
      personal: { joined: false, interested: false, recognized: 2, near: 'Mida Creek', newSince: 0 } } };
    // Compost: expired cards leave the default deck but stay reachable
    // through the Expired filter for audit.
    const def = renderPossibilitiesPage([dead] as never, [], 'priya', { connections: conns });
    expect(def).toContain('1 composted cards');
    expect(def).not.toContain('class="reason"');
    const html = renderPossibilitiesPage([dead] as never, [], 'priya',
      { status: 'expired', connections: conns });
    expect(html).not.toContain('/possibilities/p1/pledge');
    expect(html).toContain('class="reason"');
    expect(html).toContain('2 people you recognize');
    expect(html).toContain('near a place you joined');
  });
  // Feed actions are real signals: with a known viewer they POST pass /
  // interest (with sanitized next redirects); anonymous viewers get plain
  // anchors so the page still works without form submission.
  it('renders feed actions as POST forms when a viewer is known', () => {
    const html = renderPossibilitiesPage([card(), { ...card(), id: 'p2', title: 'Second card' }] as never,
      [], 'priya');
    for (const m of [
      'action="/possibilities/p1/pass"',
      'action="/possibilities/p1/interest"',
      'name="actor" value="priya"',
      'name="next" value="/possibilities?actor=priya#card-p2"',
      'name="next" value="/possibilities?actor=priya#p1"',
      'Not now', 'interested',
    ]) expect(html).toContain(m);
  });
  it('keeps feed actions as plain anchors for anonymous viewers', () => {
    const html = renderPossibilitiesPage([card()] as never, [], undefined);
    const feed = html.slice(html.indexOf('class="feed-actions"'), html.indexOf('class="feed-actions"') + 600);
    expect(feed).toContain('<a class="feed-skip"');
    expect(feed).not.toContain('<form');
  });
  it('shows watching + since-engagement markers and the interested count', () => {
    const html = renderPossibilitiesPage([card()] as never, [], 'priya',
      { connections: { p1: {
        ...conn, interestCount: 4,
        personal: { joined: false, interested: true, recognized: 0, newSince: 2,
          lastEvent: 'possibility.quorum' },
      } } });
    expect(html).toContain('watching this');
    expect(html).toContain('2 new since you engaged');
    expect(html).toContain('reached quorum');
    expect(html).toContain('4 watching');
  });
});

// World map — zero-JS SVG surface: markers are <a>-wrapped pins with
// titles, legend covers every status, unlocated cards are listed.
describe('world map', () => {
  it('renders markers with accessible links + legend + unlocated list', async () => {
    const { renderMapPage } = await import('../src/portal/map.ts');
    const html = renderMapPage({
      lang: 'en',
      markers: [
        { id: 'p1', lat: -3.35, lon: 40.02, status: 'quorum', title: 'Creek card', href: '/possibilities#p1' },
        { id: 'p2', lat: 53.74, lon: -2.01, status: 'completed', title: 'Flood card', href: '/possibilities#p2' },
      ],
      unlocated: [{ id: 'p3', title: 'No geo card', place: '?' }],
    });
    for (const m of [
      'class="sf-map"', 'map-pin', 'aria-label="Creek card"',
      'map-quorum', 'map-completed', 'map-legend',
      'No geo card', '/possibilities#p1',
    ]) expect(html).toContain(m);
  });
});

// Render smoke tests — markers a regression can't silently drop: the
// shared chrome, the judge-critical blocks, and the live-data surfaces.
describe('shell + markers', () => {
  const landing = () => renderLandingPage({
    cards: [{ possibility, participants: 2 }],
    proposedOverlaps: 0, unmetNeeds: 0, actionNodes: [], planCount: 0,
    ticker: ['demo joined “x”'], participantsTotal: 4, participantInitials: ['D'], placesCount: 2,
    hoursTotal: 12, completedCount: 1, quorumRate: 50,
  });
  it('pageShell emits topbar, footer, meta + vendored assets', () => {
    const html = pageShell({ title: 't', htmx: false }, '<p>x</p>');
    for (const m of ['class="topbar"', '<footer', 'og:title', '/vendor/pico.css',
      'skip-link', 'nav-toggle'])
      expect(html).toContain(m);
  });
  it('landing emits hero, orbit card, ticker, deck, steps, impact, cta', () => {
    const html = landing();
    for (const m of ['class="hero"', 'orbit-card', 'ticker-track',
      'card-grid', 'class="step"', 'impact-panel', 'class="cta',
      'hx-get="/partials/ticker"', 'id="doors"'])
      expect(html).toContain(m);
  });
  it('landing invents no stats — real numbers only', () => {
    const html = landing();
    expect(html).not.toContain('2,847');
    expect(html).not.toContain('12,408');
    expect(html).toContain('>4<'); // participantsTotal
  });
  it('deck emits grid, overlays, declare modal, filters, search', () => {
    const html = renderPossibilitiesPage([
      {
        ...possibility, score: 0.5,
        scoring: { score: 0.5, trust: 0, urgency: 0.5, cover: 0.5 },
        participantCount: 2, needs: [], bringing: [],
        quorum: { met: false, required: 3, requiredMet: 0 },
      },
    ] as never);
    for (const m of ['card-grid', 'card-overlay', 'detail-panel',
      'id="declare"', 'modal-submit', 'deck-search', 'class="filters"',
      'data-search'])
      expect(html).toContain(m);
  });
  it('deck keeps judge-critical detail in overlays', () => {
    const html = renderPossibilitiesPage([
      {
        ...possibility, score: 0.5,
        scoring: { score: 0.5, trust: 0, urgency: 0.5, cover: 0.5 },
        participantCount: 2,
        needs: [{ id: 'n1', label: 'a venue', met: false }],
        bringing: [], quorum: { met: false, required: 1, requiredMet: 0 },
      },
    ] as never);
    for (const m of ['/join', '/need', '/pass', 'Declared by'])
      expect(html).toContain(m);
  });
  it('rounds page keeps gate badges + endowment card', () => {
    const html = renderRoundsPage(
      [{ id: 'r1', title: 'Test round', description: '', sponsorIds: ['s'],
        matchingFund: { amount: 500, currency: 'GBP' }, eligibleNeedIds: ['n1'],
        opensAt: '2026-10-15T00:00:00Z', closesAt: '2026-11-15T00:00:00Z',
        state: 'open', matchingMode: 'lr', conviction: false,
        acceptedTokens: {}, endowment: false, pledgeGoal: 100, minBackers: 2 }],
      [],
      new Map([['r1', { gated: true, active: false, goal: 100,
        pledged: 40, backers: ['a'], minBackers: 2 }]]),
      { accrued: { GBP: 0.68 }, principal: { GBP: 250 } },
    );
    for (const m of ['matching locked', 'Permanent endowment',
      'Locked principal'])
      expect(html).toContain(m);
  });
  it('fund hub renders pledge plain-state labels', () => {
    const html = renderFundPage({
      lang: 'en', rounds: [], donations: [], gates: new Map(),
      pledges: [
        { id: 'pl1', possibilityId: 'p1', pledger: 'demo-ada', amount: 10,
          currency: 'GBP', state: 'pending', stateAt: '2026-10-20T00:00:00Z' },
      ] as never,
      retroRounds: [], badgeholders: [], streams: [], yieldStreams: [],
      possibilities: [{ id: 'p1', title: 'Plant mangroves at Mida Creek' }],
    });
    expect(html).toContain('waiting for enough backers');
    expect(html).toContain('Ada'); // displayName
    expect(html).toContain('Plant mangroves');
  });
  it('round pages label frozen, live, and legacy allocation proof states', () => {
    const round = {
      id: 'r1', title: 'Proof round', description: '', sponsorIds: [],
      matchingFund: { amount: 100, currency: 'USD' }, eligibleNeedIds: [],
      opensAt: '2026-01-01T00:00:00Z', closesAt: '2026-01-31T00:00:00Z',
      state: 'allocated', matchingMode: 'lr', conviction: false,
      acceptedTokens: {}, endowment: false,
    } as never;
    const frozen = renderRoundPage(round, [], [], [], { status: 'frozen-recomputable' }, 'en');
    expect(frozen).toContain('frozen + recomputable');
    expect(frozen).toContain('/rounds/r1/allocation/verify');
    const legacy = renderRoundPage(round, [], [], [], { status: 'legacy-unfrozen' }, 'en');
    expect(legacy).toContain('legacy unfrozen');
    expect(legacy).not.toContain('/rounds/r1/allocation/verify');
  });

  it('fund hub surfaces allocation proof badges for rounds and retro tallies', () => {
    const html = renderFundPage({
      lang: 'en',
      rounds: [{
        id: 'r1', title: 'Proof round', description: '', sponsorIds: [],
        matchingFund: { amount: 100, currency: 'USD' }, eligibleNeedIds: [],
        opensAt: '2026-01-01T00:00:00Z', closesAt: '2026-01-31T00:00:00Z',
        state: 'allocated', matchingMode: 'lr', conviction: false,
        acceptedTokens: {}, endowment: false,
      }] as never,
      donations: [], gates: new Map(), pledges: [],
      retroRounds: [{
        id: 'rr1', title: 'Retro proof', fund: { amount: 50, currency: 'USD' },
        claimIds: [], badgeholderCount: 1, pointsPerBallot: 10,
        ballotClose: '2026-02-01T00:00:00Z', state: 'tallied',
      }] as never,
      badgeholders: [], allocationSnapshots: [
        { id: 'alloc-funding-round-r1' },
        { id: 'alloc-retro-round-rr1' },
      ] as never,
      streams: [], yieldStreams: [], possibilities: [],
    });
    expect(html.match(/frozen \+ recomputable/g)?.length).toBeGreaterThanOrEqual(2);
    expect(html).toContain('/retro/rr1/allocation/verify');
  });

  it('impact calibration renders small-n uncertainty instead of overclaiming', () => {
    const html = renderImpactPage({
      lang: 'en', metrics: {}, checks: [], nodes: [], sources: [],
      claims: [], attestations: [], releases: [], slices: {},
      verify: { ok: true, events: 0 }, events: [], possibilities: [],
      evaluation: {
        questions: 2, resolvedQuestions: 1, invalidQuestions: 0,
        comparisonSets: 1, computedComparisons: 1, capacityGaps: 0, vectorScores: 2,
        score: {
          id: 'latest', spec: 'springforth.forecast-score/v1',
          inputHash: 'i', outputHash: 'o', computedAt: '2026-01-01T00:00:00Z',
          result: { surfaces: [{ surface: 'manual', n: 1, meanBrier: 0.04, meanLogScore: 0.2, calibrationClaim: 'suppressed-small-n' }] },
        } as never,
      },
    });
    expect(html).toContain('id="calibration"');
    expect(html).toContain('small n — suppressed');
    expect(html).toContain('not welfare impact');
  });

  it('comparison pages render partial tiers and never imply within-tier order', () => {
    const set = {
      id: 'cs1', title: 'Evidence fixture', purpose: 'test', context: '',
      state: 'computed', subjects: [
        { key: 'a', kind: 'possibility', aliases: ['org/a'], label: 'Alpha' },
        { key: 'b', kind: 'possibility', aliases: [], label: 'Beta' },
      ], algorithm: 'partial-bt/v1', createdAt: '2026-01-01T00:00:00Z',
    } as never;
    const result = {
      id: 'cmpres-cs1', setId: 'cs1', spec: 'springforth.comparison-result/v1',
      inputHash: 'i', outputHash: 'o', input: {}, sensitivity: {},
      computedAt: '2026-01-02T00:00:00Z',
      result: { primary: { tiers: [{ tier: 0, subjects: ['a', 'b'], strength: 1 }], warnings: ['sparse evidence'] } },
    } as never;
    const html = renderComparisonPage(set, [], result, [], 'en');
    expect(html).toContain('tier 1');
    expect(html).toContain('order within a tier is not');
    expect(html).toContain('sparse evidence');
    expect(html).toContain('org/a');
    expect(renderComparisonIndex([set], 'en')).toContain('Evidence fixture');
  });

  it('ticker humanizes ledger events', () => {
    const lines = tickerLines([
      { seq: 1, at: '', actor: 'demo-a', kind: 'possibility.quorum',
        payload: { id: 'p1' } },
      { seq: 2, at: '', actor: 'demo-b', kind: 'donation.recorded',
        payload: { amount: 20, currency: 'GBP' } },
      { seq: 3, at: '', actor: 'cron', kind: 'oracle.check', payload: {} },
    ], new Map([['p1', possibility as never]]));
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain('20 GBP committed');
    expect(lines[1]).toContain('reached quorum');
  });
});

describe('Phase A chrome + ui kit', () => {
  it('topbar nav is exactly five hubs + Learn + CTA', () => {
    const html = pageShell({ title: 't', htmx: false }, '<p>x</p>');
    const nav = html.match(/<nav class="nav-links"[\s\S]*?<\/nav>/)![0];
    // hub links are direct anchors; the Learn dropdown hangs off .nav-more
    const top = nav.slice(0, nav.indexOf('class="nav-more"'));
    const links = [...top.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)]
      .map((m) => m[1]);
    expect(links).toEqual(
      ['/possibilities', '/collaborate', '/fund', '/impact', '/community']);
    expect(nav).toContain('aria-haspopup="true"');
    expect(nav).toContain('Learn');
    expect(html).toContain('Start a possibility');
    // and nothing else — no leftover backend-surface links in primary nav
    for (const gone of ['/rounds', '/outcomes', '/coordination', '/docs'])
      expect(top).not.toContain(`href="${gone}"`);
  });
  it('language switcher renders EN/SW/FR with aria-current', () => {
    const html = pageShell({ title: 't', htmx: false }, '<p>x</p>');
    expect(html).toContain('href="?lang=sw"');
    expect(html).toContain('href="?lang=fr"');
    expect(html).toContain('aria-current="true"');
    expect(html).toContain('aria-label="Language"');
  });
  it('swahili locale renders swahili chrome', () => {
    const html = pageShell({ title: 't', htmx: false, lang: 'sw' }, '<p>x</p>');
    expect(html).toContain('lang="sw"');
    expect(html).toContain('Shirikiana');       // nav.collaborate
    expect(html).toContain('Ruka hadi maudhui'); // skip link
  });
  it('every english key exists non-empty in sw + fr', async () => {
    const en = (await import('../src/portal/strings/en.json')).default as Record<string, string>;
    const sw = (await import('../src/portal/strings/sw.json')).default as Record<string, string>;
    const fr = (await import('../src/portal/strings/fr.json')).default as Record<string, string>;
    for (const k of Object.keys(en)) {
      expect(sw[k], `sw.${k}`).toBeTruthy();
      expect(fr[k], `fr.${k}`).toBeTruthy();
    }
  });
});

// Step 6/7 — neutral wording (mechanism jargon lives inside how-note
// disclosures only) + the accessibility markers every page must emit.
describe('wording + a11y markers', () => {
  const deckCardFixture = [{
    ...possibility, score: 0.5,
    scoring: { score: 0.5, trust: 0, urgency: 0.5, cover: 0.5 },
    participantCount: 2, needs: [], bringing: [],
    quorum: { met: false, required: 3, requiredMet: 0 },
  }];
  const pages: Array<[string, () => string]> = [
    ['landing', () => renderLandingPage({
      cards: [{ possibility, participants: 2 }],
      proposedOverlaps: 0, unmetNeeds: 0, actionNodes: [], planCount: 0,
      ticker: [], participantsTotal: 4, participantInitials: ['D'],
      placesCount: 2, hoursTotal: 12, completedCount: 1, quorumRate: 50,
    })],
    ['possibilities', () => renderPossibilitiesPage(deckCardFixture as never)],
    ['collaborate', () => renderCollaboratePage(emptyCollab)],
    ['fund', () => renderFundPage({
      lang: 'en', rounds: [], donations: [], gates: new Map(),
      pledges: [], retroRounds: [], badgeholders: [],
      streams: [], yieldStreams: [], possibilities: [],
    })],
    ['impact', () => renderImpactPage({
      lang: 'en', metrics: {}, checks: [], nodes: [], sources: [],
      claims: [], attestations: [], releases: [], slices: {},
      verify: { ok: true, events: 0 }, events: [], possibilities: [],
    })],
    ['community', () => renderCommunityPage({
      lang: 'en', people: [], mutual: [], proposals: [], ballots: [],
      params: [], governable: {}, voters: 0,
    })],
    ['how-it-works', () => renderHowItWorksPage('en')],
    ['whitepaper', () => renderWhitepaper('en')],
  ];
  // how-note disclosures legitimately hold mechanism names + JSON links;
  // strip them before scanning for banned surface copy.
  const stripDisclosures = (html: string) =>
    html.replace(/<details class="how-note"[\s\S]*?<\/details>/g, '');
  it.each(pages)('%s: no Judge/PS1/Team Two/jargon outside disclosures', (_, render) => {
    const html = stripDisclosures(render());
    for (const banned of ['Judge', 'PS1', 'Team Two',
      'EigenTrust', 'Liberal Radicalism', '?format=json'])
      expect(html).not.toContain(banned);
  });
  it.each(pages)('%s: exactly one <h1>, html lang, skip-link', (_, render) => {
    const html = render();
    expect(html.match(/<h1[\s>]/g) ?? []).toHaveLength(1);
    expect(html).toContain('<html lang="en">');
    expect(html).toContain('class="skip-link"');
  });
  it.each(pages)('%s: every nav landmark carries an aria-label', (_, render) => {
    const html = render();
    const navs = html.match(/<nav[^>]*>/g) ?? [];
    expect(navs.length).toBeGreaterThan(0);
    for (const n of navs) expect(n).toContain('aria-label');
  });
  it.each(pages)('%s: every form input is labelled', (_, render) => {
    const html = render();
    // positions wrapped by <label>…</label> are implicitly associated
    const labelRanges: Array<[number, number]> = [];
    for (const lm of html.matchAll(/<label\b[\s\S]*?<\/label>/g))
      labelRanges.push([lm.index, lm.index + lm[0].length]);
    for (const m of html.matchAll(/<input\b[^>]*>/g)) {
      const tag = m[0];
      if (tag.includes('type="hidden"') || tag.includes('aria-hidden')) continue;
      const wrapped = labelRanges.some(([a, b]) => m.index > a && m.index < b);
      const id = tag.match(/\bid="([^"]+)"/)?.[1];
      const labelled = wrapped || tag.includes('aria-label')
        || tag.includes('aria-labelledby')
        || tag.includes('title=')
        || (id ? html.includes(`for="${id}"`) : false);
      expect(!!labelled, tag).toBe(true);
    }
  });
  it('hub pages emit collapsible sections: details open + 1-based index + script', () => {
    const html = renderCommunityPage({
      lang: 'en', people: [], mutual: [], proposals: [], ballots: [],
      params: [], governable: {}, voters: 0,
    });
    expect(html).toMatch(/<details class="hub-sec" id="people" open data-hub-index="1">/);
    expect(html).toContain('data-hub-index="3"');
    expect(html).toContain('matchMedia'); // hubScript mobile collapse
  });
});

describe('displayName', () => {
  it.each([
    ['tg:jane', /@jane/, 'telegram handle becomes @user'],
    ['0x1234567890abcdef1234567890abcdef12345678', /0x1234…5678/, 'wallet shortens'],
    ['demo-amina', />Amina</, 'demo- prefix dropped + title-cased'],
    ['coast-collective', />Coast Collective</, 'hyphens become spaces, title-cased'],
    ['green_earth_org', />Green Earth Org</, 'underscores become spaces'],
  ])('%s → %s', (id, re) => {
    expect(displayName(id)).toMatch(re);
  });
  it('keeps the raw id in title=""', () => {
    expect(displayName('demo-amina')).toContain('title="demo-amina"');
  });
});
describe('search page', () => {
  it('renders form, hits with via badges, and empty state', () => {
    const html = renderSearchPage({
      lang: 'en', q: 'mangrove',
      hits: [{
        id: 'sarafu:r1', label: 'Restored mangrove forest cover',
        source: 'sarafu:field-reports', kind: 'action', score: 0.82,
        via: 'semantic',
      }],
    });
    for (const m of ['action="/search"', 'name="q"', 'search-hits',
      'collaborate?node=sarafu%3Ar1', 'semantic', '82%'])
      expect(html).toContain(m);
    const empty = renderSearchPage({ lang: 'en', q: 'zzz', hits: [] });
    expect(empty).toContain('Nothing matched');
  });
});
describe('network svg', () => {
  it('renders vertices and weighted edges', () => {
    const svg = renderNetworkSvg({
      vertices: [
        { id: 'a', label: 'Flood plan', x: 100, y: 100, count: 37, kind: 'plan' },
        { id: 'b', label: 'Sarafu reports', x: 400, y: 300, count: 42, kind: 'plan' },
      ],
      edges: [{ a: 'a', b: 'b', count: 4, confidence: 0.6 }],
    }, 'en');
    for (const m of ['net-svg', '<line', '<circle', 'Flood plan', 'shared nodes'])
      expect(svg).toContain(m);
    expect(renderNetworkSvg({ vertices: [], edges: [] }, 'en')).toBe('');
  });
});
