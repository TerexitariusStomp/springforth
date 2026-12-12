import {
  Possibility, Participation, Appreciation, Pass, Interest, AssuranceCredit,
  OracleCheck, Signal, CouncilSeat, ForumPost,
  Question, CouncilDecision, DecisionMode, Referral, TestCard,
  FundingRound, Donation, Pledge, ImpactClaim, Attestation,
  RetroRound, RetroBallot, ChainTx, YieldStream,
  Voucher, VoucherHolding, CommitmentPool, PoolExchange, VoucherRedemption,
  ActorWallet, ActorPersonhood, ActorNonce, RoundApplication, RecurringSupport,
  GovernanceProposal, GovernanceBallot, GovernanceParam,
  DatasetRelease, DataAccessGrant, Subscription, TrustEpoch,
  OpsReport, CoordinationEffort, BaselineReport, Readout, Dispute,
  OutcomeReport, Exposure, Intervention, Exit, AccessExclusion, Amendment,
  Advance, Disruption, DisruptionKind,
  ForecastQuestion, Forecast, ForecastFreeze, ForecastScore,
  ComparisonSet, Comparison, ComparisonResult, VectorScore, AllocationSnapshot,
  valueCoordinated,
} from './core';
import {
  allocateMatching, pairwiseAllocate, refreshPledge, badgeholders, tallyRound,
  buildClaim, toHypercertLexicon,
  eligibleVoters, tallyProposal, GOVERNABLE,
} from './funding';
import { httpD1 } from './adapters/d1proxy';
import { to360Giving } from './exports';
import { toIati } from './exports';
import { outcomePayload, evaluationPayload } from './attest';
import {
  chainFor, buildCreateProfileTx, buildCreateRoundTx,
  buildAttestTx, buildMintClaimTx, publicClientFor,
  parseAttestedUid, parsePoolId, readTokenBalance,
  yieldDeltaUnits, unitsToStable, verifyWalletBinding,
  buildCreateFlowTx, buildDeleteFlowTx, parseFlowRate, streamAccrual,
  CFA_FORWARDER, type ChainConfig,
  stellarNetFor, isStellarId, fetchSequence,
  buildStellarPledgeTx, buildStellarPaymentTx, buildStellarUnlockTx,
} from './chain';
import { verifySiweMessage } from '@worldcoin/minikit-js/siwe';
import {
  renderPossibilitiesPage, renderLandingPage,
  renderRoundPage, renderReportPage, renderRoundAdmin,
  renderActorProfile, renderDonorPage,
  renderClaimPage, renderDocsPage,
  renderWhitepaper,
  renderLedgerPage, renderLedgerVerifyPage,
  renderCollaboratePage, renderFundPage, renderImpactPage,
  renderCommunityPage, renderHowItWorksPage, renderMapPage, renderSearchPage,
  renderPlansPage, renderPlanPage,
  renderComparisonIndex, renderComparisonPage,
  t, langFrom, LANGS, type Lang,
  tickerLines, tickerHtml, pageShell, pageHeader, FAVICON_SVG,
} from './portal/index';
import { PICO_CSS, HTMX_JS } from './vendor.js';
import { stringify as devalueStringify } from 'devalue';
import { ogPng } from './og.js';
import {
  PlanNode, ExternalPlan, OverlapRecord,
  detectOverlaps, detectComplements, validateOverlap, mergeProposal, isNeed,
  canonicalize,
  effectiveStatus, quorumMet, countsForQuorum, trustEdges, scoreCard,
  earnedRecognition, eigenTrust, viewerDeck, identitiesRevealed,
  resolvePlace,
} from './coordination';
import { shortfallRisk, readinessDetail, advanceCan, isDemo } from './delivery.ts';
import { enactments } from './data/knowledge.js';
import { normalizePlan, fromCsv, fromMarkdown } from './adapters/oneplanet';
import { fromClcJson } from './adapters/formats';
import { fromHolonsJson } from './adapters/formats';
import { fromArtizenJson } from './adapters/formats';
import { fromJson as fromOcJson } from './adapters/oc';
import { fromVfJson } from './adapters/formats';
import { fetchTreegens } from './adapters/treegens';
import {
  fromSilviProjects, fromSilviClusters, clusterSilviClaims,
  fetchSilviProject, fetchSilviTrees,
  fetchSilviCampaign, fetchSilviClaims, fetchLeafScore, silviLastError,
  type SilviClaim, type SilviClaimCluster,
} from './adapters/silvi';
import {
  fetchSoulutionsProjects, fromSoulutionsProjects, soulutionsLastError,
} from './adapters/soulutions';
import {
  fetchGivethProjects, fetchGivethQfRounds, fetchGivethDonations,
  fromGivethProjects, toFundingRounds, toDonations, givethNeedId, givethLastError,
} from './adapters/giveth';
import {
  fetchGapProjects, fromGapProjects, toGapChecks, toGapEndorsements, gapLastError,
} from './adapters/gap';
import {
  fetchRestorSitemap, fetchRestorSite, fromRestorSites, restorCentroid,
  restorLastError, type RestorSite,
} from './adapters/restor';
import {
  fetchOcAccounts, fetchOcOrders, fromOcAccounts, toOcDonations, ocError,
} from './adapters/oc';
import {
  fetchRegenClasses, fetchRegenProjects, fetchRegenBatches, fromRegen, regenLastError,
} from './adapters/regen';
import {
  fetchBloomLocations, fromBloomLocations, bloomLastError,
} from './adapters/bloom';
import { answer as agentAnswer } from './agent';
import { buildManifest } from './attest';
import { OPENAPI } from './openapi.ts';
import {
  checkFromReading, EXPECTED_DIRECTION,
  openaqPm25, sensorCommunity, nasaPower, sentinel2, gbifOccurrences,
  treegensPlantings, atlasHazard, trajectory,
  silviVerifiedTrees, silviClaimClusters, silviLeafAptness, evidenceBoost,
  restorSitesNear,
  eaFlood, openMeteo, eaWaterQuality, foodHygiene, inatObservations,
  osDataHubPlaces, eoDataHubScene, alphaKlimaHazard, naturalEnglandSites,
  placeContext,
  type SourceReading, type GeoLoc,
} from './oracle';
import { liveAtlas } from './adapters/atlas';
import { handleTelegramUpdate, sendTelegram } from './telegram.js';
import { cellToLatLng, isValidCell, latLngToCell } from 'h3-js';
import MiniSearch from 'minisearch';
import Graph from 'graphology';
import forceAtlas2 from 'graphology-layout-forceatlas2';
import type { NetworkGraph, NetVertex, NetEdge } from './portal/index';
import { get, list, listWhere, listWhereBatch, listPacked, put, putPackedPage, putMany, putManyIfChanged, putIfAbsent, del, ledgerAppend, ledgerAppendWith, ledgerEvents, ledgerHeadAt, ledgerEventAt, ledgerTail, ledgerVerify, ledgerVerifyIncremental, ledgerVerifyPrefix } from './store.js';
import { OPS_EXPORT_SPEC, OTS_CALENDARS, exportVerifyJwk, getOpsExport, listOpsExportDays, refreshOpsExport } from './opsexport.js';
import { otsSubmitDigest } from './ots.js';
import { maybeAnchorLedgerHead, upgradePendingAnchors, type AnchorRow } from './anchors.js';
import { holdingId, poolHolder, protocolHolder } from './pool.js';
import {
  clcAuthedClient, clcAppUrl, syncClc, maybeAdvanceClcSync, CLC_CHAIN_ID,
} from './adapters/clc.js';
import type { PoolDeployPayload } from '@clc/core/features/pools/logic';
import { swapPoolGetAmountOutAbi } from '@clc/core/features/pool-swaps/logic';
import { GNOSIS } from './chain.js';
import {
  maybeTrustCheckpoint, ensureTrustEpoch, latestTrustEpoch,
  getTrustEpoch, getTrustEpochData, epochEdges, scoreProof,
  TRUST_INPUTS_SPEC, TRUST_SCORES_SPEC,
} from './trustgraph.js';
import {
  computeAndStoreForecastScores, freezeQuorumForecasts, resolveForecastQuestions,
} from './forecast.ts';
import {
  comparisonInput, computeAndStoreComparisonResult, scoreVector,
  suggestNextComparison, validateComparisonJudgment, validateOfflineComparisonResponse, verifyComparisonResult,
} from './comparison.ts';
import { sha256Canonical } from './canon.ts';
import { createEligibilityChecker, parseEligibilityPolicy, partitionByEligibility } from './eligibility.ts';
import {
  freezeFundingAllocation, freezeRetroAllocation,
  getAllocationSnapshot, getAllocationSnapshotData, verifyFundingSnapshot, verifyRetroSnapshot,
} from './allocation.ts';
import {
  VOLUNTEER_GB, GB_PLACE, DATASET_SOURCES, fundingMaps, allocFor,
  loadMetrics, loadCommitments, loadResources, loadTrust,
  loadActorsDirectory, loadRoundsView, loadRetro, loadGovernance,
  loadStreams, loadDatasets, loadSources, loadEvidence, loadEvidenceSummary, loadLedgerSummary,
  loadCardConnections,
  type Snapshot,
} from './views.js';

// Springforth edge API — the coordination layer. Public reads;
// ADMIN_TOKEN-gated writes. All state in D1; all semantics in
// @springforth/* packages; no wallet anywhere.

export interface Env {
  DB: D1Database;
  SELF?: Fetcher;               // unused — binding kept in wrangler.toml harmlessly
  ADMIN_TOKEN?: string;
  OPENAQ_API_KEY?: string;     // free registration — explore.openaq.org
  TITILER_URL?: string;
  NOTIFY_WEBHOOK?: string;   // quorum-activation notify stub (Teams/Telegram/Discord webhook)
  ONEPLANET_API_KEY?: string; // opk_… — MCP lane (mcp.oneplanet.com/mcp)
  ONEPLANET_URL?: string;    // defaults to https://mcp.oneplanet.com/mcp
  TELEGRAM_BOT_TOKEN?: string;    // @springforth_bot — /tg webhook + quorum notify
  TELEGRAM_WEBHOOK_SECRET?: string; // X-Telegram-Bot-Api-Secret-Token check
  CHAIN_MODE?: string;            // 'off' (default) | 'celo-sepolia' | 'sepolia' | 'celo' | 'gnosis'
  CLC_API?: string;               // clc-core API base — defaults to api.cosmolocal.credit
  CLC_APP?: string;               // CLC PWA deep-link base — defaults to cosmolocal.credit
  CLC_SERVICE_TOKEN?: string;     // clc-core service JWT — admin writes (pool deploy)
  GNOSIS_RPC?: string;            // paid-RPC override for Gnosis reads
  CHAIN_RPC?: string;             // optional paid-RPC override
  TELEGRAM_CHAT_ID?: string;      // default group for quorum announcements
  SILVI_API_KEY?: string;         // silvi.earth public API key (silvi_…)
  SILVI_CAMPAIGN_ID?: string;     // campaign-scoped keys: the campaign it unlocks
  SILVI_PROJECT_ID?: string;      // project-scoped keys: the project it unlocks
  SILVI_API_URL?: string;         // defaults to https://admin.silvi.earth/public-api
  // External project-place lanes — all keyless public surfaces; these
  // are the env overrides (defaults live in the adapters).
  GIVETH_API?: string;            // defaults to mainnet.serve.giveth.io/graphql
  SOULUTIONS_URL?: string;        // defaults to https://soulutions.earth
  RESTOR_URL?: string;            // defaults to https://restor.eco
  GAP_API?: string;               // defaults to gapapi.karmahq.xyz
  OC_API?: string;                // defaults to api.opencollective.com/graphql/v2
  OC_SEARCH_TERMS?: string;       // comma-separated discovery terms
  REGEN_LCD?: string;             // defaults to lcd-regen.keplr.app
  BLOOM_URL?: string;             // defaults to the public Supabase project
  BLOOM_ANON_KEY?: string;        // Bloom's own public client anon key (RLS
                                // read-only) — also accepted as body.key per
                                // call; a public credential, not a secret
  RESTOR_MAX_SITES?: string;      // in-worker hydrate cap (bulk runs local)
  OS_DATAHUB_KEY?: string;        // Ordnance Survey Data Hub
  EODATAHUB_KEY?: string;         // EO Data Hub (Satellite Applications Catapult)
  ALPHAKLIMA_KEY?: string;        // Alpha-Klima physrisk platform
  DEFRA_KEY?: string;             // defra data services / Natural England
  COMPANIES_HOUSE_KEY?: string;   // api.company-information.service.gov.uk

  AI?: { run(model: string, input: { text: string[] }):
    Promise<{ data: number[][] }> };   // Workers AI bge embeddings
  WEB?: Fetcher;              // springforth-web — React frontend Worker
  WEB_FRONTEND?: string;      // '1' → browser page requests forward to WEB
  PAGES?: R2Bucket;           // optional R2 page-cache binding (springforth-cache)
  D1_PROXY_URL?: string;      // sf-d1proxy worker URL — routes env.DB cross-account
  D1_PROXY_KEY?: string;      // bearer secret for the proxy (wrangler secret)
  EXPORT_SALT?: string;       // rotates the ops-export actor pseudonym salt
  BUILD_ID?: string;          // deployed revision stamped into export manifests
  EVALUATOR_URL?: string;       // private FastAPI evaluator service endpoint
  EVALUATOR_TOKEN?: string;     // bearer secret for the evaluator service
}

// When D1_PROXY_URL is set, env.DB is replaced by an HTTP facade pointed at
// the sf-d1proxy worker (d1-proxy/) on the Pressword account — the primary
// account's free-tier D1 row quota is exhaustible; the proxy's is fresh.
const proxiedDb = (env: Env): Env =>
  env.D1_PROXY_URL ? { ...env, DB: httpD1(env.D1_PROXY_URL, env.D1_PROXY_KEY ?? '') } : env;

// OpenTimestamps calendars live in opsexport.ts (OTS_CALENDARS) —
// shared by the ledger-head lane below and the dated-snapshot lane.

// OTS anchoring lives in src/anchors.ts (extracted for testability) —
// maybeAnchorLedgerHead runs from the hourly cron + ambient lane;
// upgradePendingAnchors backs GET /ledger/anchor.

// h3 cell → centroid for source adapters. Oracle targets are plannodes —
// field records and declared actions carry h3 directly.
function locFor(node: PlanNode): GeoLoc | null {
  if (node.h3 && isValidCell(node.h3)) {
    const [lat, lon] = cellToLatLng(node.h3);
    return { lat, lon, h3: node.h3 };
  }
  return null;
}


// Measure-to-earn (GainForest-style, non-token): field-report signals
// on a node that an oracle check later corroborates earn the reporter
// an AssuranceCredit — verified evidence has value. Idempotent via the
// credit id (one credit per report × node, not per corroboration).
async function creditFieldReporters(env: Env, nodeId: string, now: string) {
  const reports = (await list<Signal>(env.DB, 'signal'))
    .filter((s) => s.targetId === nodeId && s.intent === 'field-report');
  for (const r of reports) {
    const id = `ac-fr-${r.id}`;
    if (await get<AssuranceCredit>(env.DB, 'assurance-credit', id)) continue;
    await put(env.DB, 'assurance-credit', id, AssuranceCredit.parse({
      id, actor: r.actor, nodeId, source: 'field-evidence', at: now,
    }));
    await ledgerAppend(env.DB, r.actor, 'assurance.credited',
      { id, via: 'field-report', nodeId });
  }
}


// ── Datasets — signed releases + premium access grants ─────────────
// A release freezes a graph slice to JSONL, builds the evidence-anchor
// manifest, OTS-anchors the digest, and optionally pins to IPFS.
async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', bytes as unknown as BufferSource);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const enc = (s: string) => new TextEncoder().encode(s);

// Pin to IPFS if an endpoint is configured (IPFS_API env — a Kubo RPC
// URL like http://localhost:5001 or a pinning service). Best-effort.
async function pinToIpfs(env: Env, name: string, bytes: Uint8Array): Promise<string | undefined> {
  const api = (env as Env & { IPFS_API?: string }).IPFS_API;
  if (!api) return undefined;
  try {
    const form = new FormData();
    form.append('file', new Blob([bytes as unknown as BlobPart]), `${name}.jsonl`);
    const r = await fetch(`${api.replace(/\/$/, '')}/api/v0/add`, { method: 'POST', body: form });
    if (!r.ok) return undefined;
    const j = await r.json() as { Hash?: string };
    return j.Hash;
  } catch { return undefined; }
}

async function applyOracleCheck(env: Env, nodeId: string, check: OracleCheck, actor: string) {
  await put(env.DB, 'oracle-check', check.id, { ...check, nodeId });
  await ledgerAppend(env.DB, actor, 'oracle.check', { nodeId, source: check.source, result: check.result });
}

// Run all real source adapters for one plannode; baseline-aware.
async function runOracleSources(env: Env, node: PlanNode) {
  const loc = locFor(node);
  if (!loc) return [];
  const snapshots = await list<Snapshot>(env.DB, 'oracle-snapshot');
  const now = new Date().toISOString();
  const readings: (SourceReading | null)[] = await Promise.all([
    openaqPm25(loc, env.OPENAQ_API_KEY).catch(() => null),
    sensorCommunity(loc).catch(() => null),
    nasaPower(loc).catch(() => null),
    sentinel2(loc, fetch, env.TITILER_URL).catch(() => null),
    gbifOccurrences(loc).catch(() => null),
    treegensPlantings(loc).catch(() => null),
    atlasHazard(node.h3!, liveAtlas()).catch(() => null),
    // Silvi — campaign-scoped keys can't geo-query upstream; the synced
    // claim clusters in D1 answer instead. Project keys keep the live lane.
    (env.SILVI_CAMPAIGN_ID
      ? silviClaimClusters(loc, {
          clusters: () => list<{ lat: number; lng: number; verified: number }>(
            env.DB, 'silvi-cluster'),
        })
      : silviVerifiedTrees(loc, {
          trees: () => env.SILVI_PROJECT_ID
            ? fetchSilviProject(env.SILVI_PROJECT_ID, env.SILVI_API_URL, env.SILVI_API_KEY)
                .then((p) => p?.trees ?? null)
            : fetchSilviTrees(env.SILVI_API_URL, env.SILVI_API_KEY),
        })).catch(() => null),
    silviLeafAptness(loc, { leaf: (l) => fetchLeafScore(l) }).catch(() => null),
    // Restor — hydrated site centroids from D1 answer the near-node count.
    restorSitesNear(loc, {
      // ~200k sites when fully hydrated — project only the centroid, never
      // parse the full site JSON per row.
      sites: () => env.DB.prepare(
        `SELECT json_extract(json,'$.centroid.lat') AS lat,
                json_extract(json,'$.centroid.lng') AS lng
         FROM entities WHERE kind='restor-site'`)
        .all<{ lat: number | null; lng: number | null }>()
        .then((r) => (r.results ?? [])
          .filter((x): x is { lat: number; lng: number } =>
            x.lat != null && x.lng != null)),
    }).catch(() => null),
    // Hackathon-endorsed public sources — keyless readers degrade to null
    // outside their coverage (e.g. EA sources on non-UK nodes), gated ones
    // until their env key lands.
    eaFlood(loc).catch(() => null),
    openMeteo(loc).catch(() => null),
    eaWaterQuality(loc).catch(() => null),
    foodHygiene(loc).catch(() => null),
    inatObservations(loc).catch(() => null),
    osDataHubPlaces(loc, env.OS_DATAHUB_KEY).catch(() => null),
    eoDataHubScene(loc, env.EODATAHUB_KEY).catch(() => null),
    alphaKlimaHazard(loc, env.ALPHAKLIMA_KEY).catch(() => null),
    naturalEnglandSites(loc, env.DEFRA_KEY).catch(() => null),
  ]);

  const written: OracleCheck[] = [];
  for (const reading of readings) {
    if (!reading) continue;
    const key = `${node.id}:${reading.key}`;
    const baseline = snapshots.find((s) => `${s.nodeId}:${s.key ?? s.source}` === key);
    const direction = EXPECTED_DIRECTION[reading.key] ?? EXPECTED_DIRECTION[
      reading.source === 'iot' && reading.unit.includes('crowd') ? 'sensorcommunity'
      : reading.source === 'connector' ? 'worldbank'
      : reading.methodologyRef.includes('sensor.community') ? 'sensorcommunity'
      : reading.methodologyRef.includes('openaq') ? 'openaq'
      : reading.methodologyRef.includes('NASA') ? 'nasa-power'
      : reading.methodologyRef.includes('Sentinel') ? 'sentinel2'
      : reading.methodologyRef.includes('gbif') ? 'gbif'
      : reading.source] ?? 'flat';
    const check = checkFromReading({
      reading, baseline: baseline ? { value: baseline.value, at: baseline.at } : undefined,
      expectedDirection: direction, at: now, nodeId: node.id,
    });
    await applyOracleCheck(env, node.id, check, 'cron');
    if (check.result === 'match') await creditFieldReporters(env, node.id, now);
    await put(env.DB, 'oracle-snapshot', key, {
      nodeId: node.id, key: reading.key, source: reading.source,
      value: baseline?.value ?? reading.value,   // first reading becomes the baseline
      unit: reading.unit, at: now,
      latest: { value: reading.value, at: reading.at, attribution: reading.attribution },
    });
    written.push(check);
  }
  return written;
}

const json = (x: unknown, status = 200) =>
  new Response(JSON.stringify(x, null, 2), { status, headers: { 'content-type': 'application/json' } });
const err = (m: string, status = 400) => json({ error: m }, status);
// HTML date inputs post 'YYYY-MM-DD' or '' — the entity schemas want
// full ISO datetime (or absent). Normalize at the write boundary.
const normDate = (v: unknown): string | undefined => {
  const s = String(v ?? '').trim();
  if (!s) return undefined;
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T00:00:00Z` : s;
};
const wantsHtml = (req: Request) => (req.headers.get('accept') ?? '').includes('text/html');
const html = (s: string, status = 200) =>
  new Response(s, { status, headers: { 'content-type': 'text/html' } });

// UI contract: the springforth-web Worker asks for a page with
// `x-sf-ui: 1` (+ Accept: text/html so wantsHtml branches still take the
// page path). It gets the render args serialized with devalue (Map/Set
// survive) instead of the legacy HTML string — same public page data.
const page = (req: Request, render: (...a: any[]) => string, ...args: unknown[]) =>
  req.headers.get('x-sf-ui') === '1'
    ? new Response(devalueStringify(args), { headers: { 'content-type': 'application/x-sf-ui' } })
    : html(render(...args));
// Constant-time secret comparison — `===`/`!==` short-circuits on the first
// differing byte, leaking prefix information across a network boundary.
export const timingSafeEq = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};
const authed = (req: Request, env: Env) =>
  !!env.ADMIN_TOKEN && timingSafeEq(req.headers.get('authorization') ?? '', `Bearer ${env.ADMIN_TOKEN}`);

// Body caps — ~68 routes parse JSON/formData without bounds; a giant POST
// burns isolate CPU on the free plan. Unauthenticated writes are small
// forms; the 8MB ceiling leaves headroom for admin uploads (evidence packs).
const MAX_BODY = 8 * 1024 * 1024;
const MAX_BODY_ANON = 256 * 1024;

// Feed POSTs may carry a `next` path to land on after the redirect —
// strictly same-origin deck paths only (no protocol-relative escapes).
const safeNext = (v: unknown, fallback: string): string =>
  typeof v === 'string' && /^\/possibilities(\?|#|$)/.test(v) ? v : fallback;

// Possibility sweep — advances time-driven statuses once and fires quorum
// effects exactly once per possibility: status flip, `possibility.quorum`
// ledger event, and a notify stub (POSTs to NOTIFY_WEBHOOK when configured).
// Fan-out to subscriptions matching (target, event-kind). The system
// webhook + possibility home chat still fire; subscribers get the same
// text on their chosen channel.
async function notifySubscribers(env: Env, target: string, kind: string,
  text: string, link?: string): Promise<void> {
  const subs = (await list<Subscription & { deletedAt?: string }>(env.DB, 'subscription')).filter((s) => !s.deletedAt);
  const hits = subs.filter((s) =>
    (s.target === target || s.target === '*') &&
    s.events.some((e) => kind.startsWith(e.split('.')[0]!) || kind.includes(e)));
  for (const s of hits) {
    const msg = link ? `${text} — ${link}` : text;
    if (s.channel === 'telegram' && env.TELEGRAM_BOT_TOKEN && s.address)
      await sendTelegram(env, s.address, msg).catch(() => {});
    else if (s.channel === 'webhook' && s.address)
      await fetch(s.address, { method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ event: kind, target, text: msg }) }).catch(() => {});
    // 'email' is recorded only — delivery lands when a relay is configured.
  }
  // System-level fallback: the possibility's home chat / NOTIFY_WEBHOOK.
  if (env.NOTIFY_WEBHOOK)
    await fetch(env.NOTIFY_WEBHOOK, { method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text }) }).catch(() => {});
  if (kind === 'quorum' && env.TELEGRAM_BOT_TOKEN) {
    const home = await get<{ chatId: number | string }>(env.DB, 'poss-chat', target);
    const tg = home?.chatId ?? env.TELEGRAM_CHAT_ID;
    if (tg) await sendTelegram(env, tg, link ? `${text} — ${link}` : text).catch(() => {});
  }
}

// Council seating — idempotent via the seat id. The council is who may
// post to the card's forum once it opens at quorum.
async function seatCouncil(env: Env, possibilityId: string, actor: string,
  role: CouncilSeat['role'], at: string): Promise<boolean> {
  const id = `seat-${possibilityId}-${actor.toLowerCase().replace(/\W+/g, '-')}-${role}`;
  if (await get<CouncilSeat>(env.DB, 'council-seat', id)) return false;
  await put(env.DB, 'council-seat', id, CouncilSeat.parse({
    id, possibilityId, actor, role, at,
  }));
  return true;
}

async function sweepPossibilities(env: Env, actor = 'system',
  pre?: { poss: Possibility[]; nodes: PlanNode[]; recs: OverlapRecord[]; parts: Participation[] },
): Promise<void> {
  const [poss, nodes, recs, parts] = pre
    ? [pre.poss, pre.nodes, pre.recs, pre.parts]
    : await Promise.all([
      // quorum checks only consult possibilityId-scoped nodes
      list<Possibility>(env.DB, 'possibility'),
      listWhere<PlanNode>(env.DB, 'plannode', "json_extract(json,'$.possibilityId') IS NOT NULL"),
      list<OverlapRecord>(env.DB, 'overlap'), list<Participation>(env.DB, 'participation'),
    ]);
  const now = Date.now(), iso = new Date(now).toISOString();
  for (const p of poss) {
    const eff = effectiveStatus(p, now);
    if (eff !== p.status && (eff === 'expired' || eff === 'completed' || eff === 'cancelled')) {
      await put(env.DB, 'possibility', p.id, { ...p, status: eff });
      // Dominant-assurance credit (Tabarrok 1998): pledgers of an expired
      // card earn append-only recognition — "they were willing when
      // willingness wasn't enough." Joining becomes dominant.
      if (eff === 'expired') {
        const pledgers = parts.filter((x) => x.possibilityId === p.id && countsForQuorum(x));
        for (const pt of pledgers) {
          await put(env.DB, 'assurance-credit',
            `ac-${p.id}-${pt.actor.toLowerCase().replace(/\W+/g, '-')}`,
            AssuranceCredit.parse({
              id: `ac-${p.id}-${pt.actor.toLowerCase().replace(/\W+/g, '-')}`,
              possibilityId: p.id, actor: pt.actor, at: iso,
            }));
        }
        await ledgerAppend(env.DB, actor, `possibility.${eff}`,
          { id: p.id, assuranceCredits: pledgers.length });
      } else {
        await ledgerAppend(env.DB, actor, `possibility.${eff}`, { id: p.id });
      }
      continue;
    }
    if ((p.status === 'active' || p.status === 'draft') && eff !== 'expired') {
      const count = parts.filter((x) => x.possibilityId === p.id && countsForQuorum(x)).length;
      if (!quorumMet(p, nodes, recs, count).met) continue;
      await put(env.DB, 'possibility', p.id, { ...p, status: 'quorum', quorumAt: iso });
      await ledgerAppend(env.DB, actor, 'possibility.quorum', { id: p.id });
      await freezeQuorumForecasts(env, { ...p, status: 'quorum', quorumAt: iso }, iso)
        .catch(() => ({ frozen: 0, skipped: 'freeze failed' }));
      // Seat the council — declarer + every committed participant.
      let seated = 0;
      if (await seatCouncil(env, p.id, p.declarerId, 'declarer', iso)) seated++;
      for (const pt of parts.filter((x) => x.possibilityId === p.id && countsForQuorum(x)))
        if (await seatCouncil(env, p.id, pt.actor, 'participant', iso)) seated++;
      if (seated)
        await ledgerAppend(env.DB, actor, 'council.seated', { id: p.id, seats: seated });
      // Constellation announcement — the GDD's membrane moment: at quorum
      // the system tells the group it has everything it needs and asks how
      // they'll bring it together. Posted once (deterministic id) directly
      // into the forum — system messages bypass the council-write gate.
      const fpId = `fp-constellation-${p.id}`;
      if (!(await get<ForumPost>(env.DB, 'forum-post', fpId))) {
        const myNodes = nodes.filter((n) => n.possibilityId === p.id);
        const myNeedIds = new Set(myNodes.filter((n) => n.kind === 'need').map((n) => n.id));
        const pairs = recs.filter((o) => o.kind === 'complement'
          && (o.status === 'confirmed' || o.status === 'coordinated')
          && myNeedIds.has(o.nodeIds[0]))
          .map((o) => {
            const need = myNodes.find((n) => n.id === o.nodeIds[0]);
            const offer = nodes.find((n) => n.id === o.nodeIds[1]);
            return `${need?.label ?? 'need'} ← ${offer?.label ?? 'offer'}`;
          }).slice(0, 6);
        const aboard = parts.filter((x) => x.possibilityId === p.id && countsForQuorum(x)).length;
        await put(env.DB, 'forum-post', fpId, ForumPost.parse({
          id: fpId, possibilityId: p.id, actor: 'system', kind: 'note',
          text: `Constellation complete — amongst this group you have everything you need`
            + `${pairs.length ? `: ${pairs.join('; ')}` : ''}`
            + ` — ${aboard} aboard. How will you bring it together?`,
          at: iso,
        }));
        await ledgerAppend(env.DB, actor, 'constellation.complete',
          { id: p.id, pairs: pairs.length, aboard });
      }
      if (!isDemo(p)) await notifySubscribers(env, p.id, 'quorum',
        `Quorum reached: ${p.title} — commitment bound, the council chamber is open`,
        `https://springforth.widespread.workers.dev/possibilities#${p.id}`);
      continue;
    }
    // Post-quorum readiness recheck (MKT-03 Q02): a withdrawal after quorum
    // drops the card below its commitment — record it once, restore when
    // the shortfall is refilled. Cancelled/completed cards are terminal.
    if (eff === 'quorum') {
      const count = parts.filter((x) => x.possibilityId === p.id && countsForQuorum(x)).length;
      const met = quorumMet(p, nodes, recs, count).met;
      if (!met && !p.readinessLostAt) {
        await put(env.DB, 'possibility', p.id, { ...p, readinessLostAt: iso });
        await ledgerAppend(env.DB, actor, 'possibility.readiness-lost', { id: p.id });
        if (!isDemo(p)) await notifySubscribers(env, p.id, 'readiness-lost',
          `Readiness lost: ${p.title} — a commitment dropped out after quorum`,
          `https://springforth.widespread.workers.dev/possibilities#${p.id}`);
      } else if (met && p.readinessLostAt) {
        await put(env.DB, 'possibility', p.id, { ...p, readinessLostAt: undefined });
        await ledgerAppend(env.DB, actor, 'possibility.readiness-restored', { id: p.id });
      }
      continue;
    }
    // Early warning (MKT-03 Field Notes): active/draft cards approaching
    // their fallback deadline below quorum get one at-risk signal so the
    // organizer can switch plans before the commitment lapses.
    if ((eff === 'active' || eff === 'draft') && !p.riskNotifiedAt) {
      const count = parts.filter((x) => x.possibilityId === p.id && countsForQuorum(x)).length;
      if (shortfallRisk(p, nodes, recs, count, now).atRisk) {
        await put(env.DB, 'possibility', p.id, { ...p, riskNotifiedAt: iso });
        await ledgerAppend(env.DB, actor, 'possibility.at-risk', { id: p.id });
        if (!isDemo(p)) await notifySubscribers(env, p.id, 'at-risk',
          `At risk: ${p.title} — quorum unlikely before the fallback deadline`,
          `https://springforth.widespread.workers.dev/possibilities#${p.id}`);
      }
    }
  }
  // Assurance pledges ride the same lifecycle: pending → bound at quorum,
  // → refunded on expiry, bound → released on completion.
  const pledges = await list<Pledge>(env.DB, 'pledge');
  for (const pl of pledges) {
    const p = poss.find((x) => x.id === pl.possibilityId);
    if (!p) continue;
    const next = refreshPledge(pl, p,
      { nodes, overlaps: recs, participations: parts }, now);
    if (next.state !== pl.state) {
      await put(env.DB, 'pledge', pl.id, next);
      await ledgerAppend(env.DB, actor, `pledge.${next.state}`,
        { id: pl.id, possibilityId: p.id });
      // A bound pledge seats the sponsor on the card's council.
      if (next.state === 'bound' && await seatCouncil(env, p.id, pl.pledger, 'sponsor', iso))
        await ledgerAppend(env.DB, actor, 'council.seated', { id: p.id, actor: pl.pledger, role: 'sponsor' });
    }
  }
}

// ── Chain lane ────────────────────────────────────────────────────────
// The worker builds unsigned calldata and reads receipts — signers hold
// the keys. CHAIN_MODE gates everything: 'off' (default) disables tx
// building and the cron sync; 'celo-sepolia'/'sepolia' are the proving
// grounds; alfajores is decommissioned post-L2.
const chainCfg = (env: Env): ChainConfig | null =>
  env.CHAIN_MODE === 'celo-sepolia' || env.CHAIN_MODE === 'sepolia'
    || env.CHAIN_MODE === 'celo' || env.CHAIN_MODE === 'gnosis'
    ? chainFor(env.CHAIN_MODE as 'celo-sepolia' | 'sepolia' | 'celo' | 'gnosis') : null;

// Hourly cron: confirm submitted txs, apply side effects. Reads only.

// Recurring-support accrual — elapsed time × flowRate becomes periodic
// Donation records (settled via the stream, ref = stream id).
async function accrueStreams(env: Env): Promise<number> {
  const streams = (await list<RecurringSupport>(env.DB, 'recurring-support'))
    .filter((s) => s.state === 'active');
  const now = Date.now();
  let credited = 0;
  for (const s of streams) {
    const from = s.lastAccrualAt ? Date.parse(s.lastAccrualAt) : Date.parse(s.createdAt);
    const units = streamAccrual(BigInt(s.flowRate), from, now);
    if (units <= 0n) continue;
    const amount = Number(units) / 1e18;
    if (s.needNodeId) {
      // need-targeted stream → periodic Donation records (they join QF).
      // Denominate in the round's own unit — GBP rounds don't mint USD.
      const round = await get<FundingRound>(env.DB, 'round', s.roundId);
      const don = Donation.parse({
        id: `don-stream-${s.id}-${now.toString(36)}`,
        roundId: s.roundId, needNodeId: s.needNodeId,
        donor: s.supporter, amount,
        currency: round?.matchingFund.currency ?? 'USD',
        settlement: 'settled', settlementRef: `superfluid:${s.id}`,
        at: new Date(now).toISOString(),
      });
      await put(env.DB, 'donation', don.id, don);
    } else {
      // untargeted stream → matching-fund sponsor (like yield lanes).
      const round = await get<FundingRound>(env.DB, 'round', s.roundId);
      if (round) await put(env.DB, 'round', round.id, {
        ...round,
        matchingFund: { ...round.matchingFund,
          amount: round.matchingFund.amount + amount },
      });
    }
    await put(env.DB, 'recurring-support', s.id, {
      ...s, accruedUnits: (BigInt(s.accruedUnits) + units).toString(),
      lastAccrualAt: new Date(now).toISOString(),
    });
    credited++;
  }
  return credited;
}

async function syncChain(env: Env): Promise<number> {
  const cfg = chainCfg(env);
  if (!cfg) return 0;
  const client = publicClientFor(cfg, env.CHAIN_RPC);
  const pending = (await list<ChainTx>(env.DB, 'chaintx'))
    .filter((t) => t.status === 'submitted' && t.chainId === cfg.chainId);
  let confirmed = 0;
  for (const t of pending) {
    const receipt = await client.getTransactionReceipt({ hash: t.txHash as `0x${string}` })
      .catch(() => null);
    if (!receipt) continue;
    const now = new Date().toISOString();
    if (receipt.status !== 'success') {
      await put(env.DB, 'chaintx', t.id, { ...t, status: 'failed', confirmedAt: now });
      await ledgerAppend(env.DB, 'cron', 'chaintx.failed', { id: t.id, txHash: t.txHash });
      continue;
    }
    // Side effects per kind — decode the protocol's own event for the ref.
    let result: string | undefined;
    if (t.kind === 'round.create') {
      const poolId = cfg.contracts.allo
        ? parsePoolId(receipt, cfg.contracts.allo) : null;
      result = poolId === null ? undefined : poolId.toString();
      if (result) {
        const round = await get<FundingRound>(env.DB, 'round', t.entityId);
        if (round) await put(env.DB, 'round', round.id, { ...round, chainRef: `${cfg.chainId}:${result}` });
      }
    } else if (t.kind === 'attestation.publish') {
      const uid = cfg.contracts.eas
        ? parseAttestedUid(receipt, cfg.contracts.eas) : null;
      result = uid ?? undefined;
      const att = await get<Attestation>(env.DB, 'attestation', t.entityId);
      if (att) await put(env.DB, 'attestation', att.id, { ...att, uid: uid ?? att.uid });
    } else if (t.kind === 'claim.mint') {
      result = t.txHash;
      const claim = await get<ImpactClaim>(env.DB, 'claim', t.entityId);
      if (claim) await put(env.DB, 'claim', claim.id,
        { ...claim, chainRef: `${cfg.chainId}:${t.txHash}` });
    } else if (t.kind === 'stream.create' || t.kind === 'stream.delete') {
      const s = await get<RecurringSupport>(env.DB, 'recurring-support', t.entityId);
      if (s) {
        const parsed = parseFlowRate(receipt);
        await put(env.DB, 'recurring-support', s.id, {
          ...s,
          state: t.kind === 'stream.create' ? 'active' : 'closed',
          txHash: t.txHash,
          flowRate: parsed ? parsed.flowRate.toString() : s.flowRate,
          lastAccrualAt: now,
        });
        result = parsed?.flowRate.toString();
      }
    } else if (t.kind === 'donation.settle') {
      const don = await get<Donation>(env.DB, 'donation', t.entityId);
      if (don) {
        await put(env.DB, 'donation', don.id,
          { ...don, settlement: 'settled', settlementRef: `${cfg.chainId}:${t.txHash}` });
        // Donor-recognition attestation — settled support becomes
        // exportable reputation for the donor (GIVbacks-analog lane,
        // non-token: the receipt IS the reward).
        const att = Attestation.parse({
          id: `att-donor-${don.id}`,
          attester: 'springforth',
          schemaRef: 'springforth.donation.v1',
          payload: JSON.stringify({ donationId: don.id, roundId: don.roundId,
            needNodeId: don.needNodeId, donor: don.donor, amount: don.amount,
            currency: don.currency, settlementRef: don.settlementRef }),
          at: now,
        });
        await put(env.DB, 'attestation', att.id, att);
      }
    }
    await put(env.DB, 'chaintx', t.id,
      { ...t, status: 'confirmed', result, confirmedAt: now });
    await ledgerAppend(env.DB, 'cron', 'chaintx.confirmed',
      { id: t.id, kind: t.kind, entityId: t.entityId, txHash: t.txHash, result });
    confirmed++;
  }
  return confirmed;
}

// Yield-backed matching: read each active stream's aToken balance; the
// delta since last read credits the round's matchingFund. Read-only —
// the sponsor's wallet holds the position throughout.
async function syncYield(env: Env): Promise<number> {
  const cfg = chainCfg(env);
  if (!cfg) return 0;
  const client = publicClientFor(cfg, env.CHAIN_RPC);
  const streams = (await list<YieldStream>(env.DB, 'yieldstream'))
    .filter((s) => s.state === 'active');
  let credited = 0;
  for (const s of streams) {
    const bal = await readTokenBalance(client,
      s.tokenAddress as `0x${string}`, s.holderAddress as `0x${string}`)
      .catch(() => null);
    if (bal === null) continue;
    const last = s.lastUnits === undefined ? undefined : BigInt(s.lastUnits);
    const { delta, newPrincipal } = yieldDeltaUnits(last, bal);
    const now = new Date().toISOString();
    if (newPrincipal) {
      await put(env.DB, 'yieldstream', s.id,
        { ...s, principalUnits: bal.toString(), lastUnits: bal.toString(), updatedAt: now });
      continue;
    }
    if (delta === 0n) {
      await put(env.DB, 'yieldstream', s.id, { ...s, lastUnits: bal.toString(), updatedAt: now });
      continue;
    }
    const stable = unitsToStable(delta, s.decimals);
    const round = await get<FundingRound>(env.DB, 'round', s.roundId);
    if (round && round.state === 'open') {
      await put(env.DB, 'round', round.id, { ...round,
        matchingFund: { ...round.matchingFund,
          amount: round.matchingFund.amount + stable } });
    }
    await put(env.DB, 'yieldstream', s.id, { ...s,
      lastUnits: bal.toString(),
      yieldAccrued: s.yieldAccrued + stable, updatedAt: now });
    await ledgerAppend(env.DB, 'cron', 'yield.accrued',
      { id: s.id, roundId: s.roundId, delta: stable, sponsor: s.sponsor });
    credited++;
  }
  return credited;
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ── Phase H: CORS allowlist + sliding-window rate limit ────────────
// CORS: browsers get cross-origin reads only from allowlisted origins
// (CORS_ORIGINS env, comma-separated; '*' default since the API is
// read-mostly public data). Preflight short-circuits before routing.
const corsHeaders = (env: Env, origin: string | null) => {
  const allowed = ((env as Env & { CORS_ORIGINS?: string }).CORS_ORIGINS ?? '*')
    .split(',').map((s) => s.trim());
  const h: Record<string, string> = {
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'authorization, content-type',
    'access-control-max-age': '86400',
  };
  if (origin && (allowed.includes('*') || allowed.includes(origin)))
    h['access-control-allow-origin'] = allowed.includes('*') ? '*' : origin;
  return h;
};
const withCors = (res: Response, env: Env, req: Request) => {
  const h = corsHeaders(env, req.headers.get('origin'));
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(h)) out.headers.set(k, v);
  return out;
};

// Rate limit: sliding window per actor|route, D1-backed. Telegram (/tg)
// is exempt — bot throughput isn't user spam. Writes count against a
// tighter budget than reads. Returns remaining budget or null if over.
// Per-isolate sliding-window limiter. D1-backed limiting wrote a row per
// request — on the 100k/day free-tier row cap that burned the budget and,
// when exhausted, 500'd every page. In-memory limiting is approximate
// across isolates (each isolate has its own window), which is acceptable
// for abuse throttling; correctness never depends on it.
const rlBuckets = new Map<string, { windowStart: number; count: number }>();
function rateLimitOk(_env: Env, key: string, limit: number): boolean {
  const now = Date.now();
  const rec = rlBuckets.get(key);
  if (!rec || now - rec.windowStart > 60_000) {
    if (rlBuckets.size > 10_000) rlBuckets.clear();
    rlBuckets.set(key, { windowStart: now, count: 1 });
    return true;
  }
  if (rec.count >= limit) return false;
  rec.count++;
  return true;
}

// ── Embeddings — meaning-matched search + overlap scoring ──────────────
// Workers AI bge-base-en-v1.5 (768-dim), stored as `embedding` entities
// keyed emb:<nodeId>. Everything degrades gracefully when env.AI or stored
// vectors are absent — the scorer hook just contributes nothing.
const EMB_MODEL = '@cf/baai/bge-base-en-v1.5';
const EMB_BATCH = 50;

const cosine = (a: number[], b: number[]): number => {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i]! * b[i]!; na += a[i]! * a[i]!; nb += b[i]! * b[i]!; }
  return na && nb ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
};

const loadEmbeddings = async (db: D1Database): Promise<Map<string, number[]>> => {
  const rows = await list<{ id: string; vec: number[] }>(db, 'embedding');
  return new Map(rows.map((r) => [r.id.replace(/^emb:/, ''), r.vec]));
};

const nodeText = (n: PlanNode) => `${n.label} ${n.description ?? ''} ${(n.tags ?? []).join(' ')}`.slice(0, 512);

const embedTexts = async (env: Env, texts: string[]): Promise<number[][]> => {
  if (!env.AI) return [];
  const r = await env.AI.run(EMB_MODEL, { text: texts });
  return r.data ?? [];
};

// detectOverlaps `scorer` opt: cosine when both sides have vectors.
const embeddingScorer = (emb: Map<string, number[]>) =>
  emb.size
    ? (a: PlanNode, b: PlanNode) => {
        const va = emb.get(a.id), vb = emb.get(b.id);
        return va && vb ? cosine(va, vb) : undefined;
      }
    : undefined;

// Hybrid meaning search over plan nodes: lexical ∪ semantic cosine.
export interface NodeHit { node: PlanNode; score: number; via: 'semantic' | 'lexical' }
const searchNodes = async (env: Env, q: string): Promise<NodeHit[]> => {
  const nodes = await list<PlanNode>(env.DB, 'plannode');
  const emb = await loadEmbeddings(env.DB);
  let qv: number[] | undefined;
  if (env.AI) qv = (await embedTexts(env, [q]))[0];
  const mini = new MiniSearch<PlanNode>({ fields: ['label', 'description', 'tags'],
    idField: 'id', searchOptions: { prefix: true, fuzzy: 0.2 } });
  mini.addAll(nodes);
  const lex = new Map(mini.search(q).map((r) => [r.id, r.score]));
  const maxLex = Math.max(1, ...lex.values());
  return nodes.map((n) => {
    const v = emb.get(n.id);
    const sem = qv && v ? Math.max(0, cosine(qv, v)) : 0;
    const lexs = (lex.get(n.id) ?? 0) / maxLex;
    const score = Math.max(sem, lexs * 0.85);
    return { node: n, score: Math.round(score * 1000) / 1000,
      via: sem >= lexs ? 'semantic' as const : 'lexical' as const };
  }).filter((r) => (r.via === 'lexical'
    ? r.score >= 0.2
    // bge cosine baseline sits ~0.6 even for unrelated text — a 0.66 floor
    // keeps real semantic matches (observed ≥0.67) and drops noise queries.
    : r.score >= 0.66))
    .sort((a, b) => b.score - a.score).slice(0, 25);
};

// ── Cross-plan network — ForceAtlas2 layout over overlap edges ─────────
// Vertices are plan sources (plus possibility cards); edges are detected
// overlaps that span two sources. Deterministic: circular seed order.
const buildNetwork = (plans: ExternalPlan[], poss: Possibility[],
  nodes: PlanNode[], recs: OverlapRecord[]): NetworkGraph => {
  const srcOf = new Map(nodes.map((n) => [n.id, n.source]));
  const title = new Map<string, string>([
    ...plans.map((p): readonly [string, string] => [p.id, p.title]),
    ...poss.map((p): readonly [string, string] => [`possibility:${p.id}`, p.title]),
  ]);
  const counts = new Map<string, number>();
  for (const n of nodes) counts.set(n.source, (counts.get(n.source) ?? 0) + 1);
  const edges = new Map<string, NetEdge>();
  for (const r of recs) {
    const a = srcOf.get(r.nodeIds[0]), b = srcOf.get(r.nodeIds[1]);
    if (!a || !b || a === b) continue;
    const [lo, hi] = [a, b].sort() as [string, string];
    const e = edges.get(`${lo}~${hi}`) ?? { a: lo, b: hi, count: 0, confidence: 0 };
    e.count++; e.confidence = Math.max(e.confidence, r.confidence);
    edges.set(`${lo}~${hi}`, e);
  }
  if (!edges.size) return { vertices: [], edges: [] };
  // Layout is O(edges × iterations) — bound it to the strongest links; a
  // hairball would be unreadable anyway.
  const laid = [...edges.values()]
    .sort((a, b) => b.confidence - a.confidence || b.count - a.count)
    .slice(0, 80);
  const g = new Graph();
  const ids = [...new Set(laid.flatMap((e) => [e.a, e.b]))].sort();
  ids.forEach((id, i) => {
    const ang = (i / ids.length) * Math.PI * 2;
    g.addNode(id, { x: Math.cos(ang) * 100, y: Math.sin(ang) * 100 });
  });
  for (const e of laid) g.addEdge(e.a, e.b, { weight: e.count });
  const pos = forceAtlas2(g, { iterations: 90,
    settings: { gravity: 1, scalingRatio: 12, slowDown: 4 } });
  const xs = ids.map((id) => pos[id]!.x), ys = ids.map((id) => pos[id]!.y);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  const pad = 90, W = 900, H = 560;
  const sx = (x1 - x0) ? (W - 2 * pad) / (x1 - x0) : 0;
  const sy = (y1 - y0) ? (H - 2 * pad) / (y1 - y0) : 0;
  const s = Math.min(sx || Infinity, sy || Infinity);
  const vertices: NetVertex[] = ids.map((id) => ({
    id,
    label: title.get(id) ?? id.replace(/^[^:]+:/, '').replace(/[-_]/g, ' '),
    x: pad + (pos[id]!.x - x0) * s + (sx && !sy ? 0 : (W - 2 * pad - (x1 - x0) * s) / 2),
    y: pad + (pos[id]!.y - y0) * s + (H - 2 * pad - (y1 - y0) * s) / 2,
    count: counts.get(id) ?? 1,
    kind: id.startsWith('possibility:') ? 'possibility' : 'plan',
  }));
  return { vertices, edges: laid };
};

// Linked-evidence bundle for a node: its plan, inferred/explicit parent,
// child actions, oracle checks, evidence credits and overlap count.
const nodeLinks = async (env: Env, node: PlanNode,
  cache?: { nodes?: PlanNode[]; plans?: ExternalPlan[]; checks?: OracleCheck[]; credits?: AssuranceCredit[]; overlaps?: OverlapRecord[] }) => {
  const [nodes, plans, checks, credits, overlaps] = await Promise.all([
    cache?.nodes ? Promise.resolve(cache.nodes) : list<PlanNode>(env.DB, 'plannode'),
    cache?.plans ? Promise.resolve(cache.plans) : list<ExternalPlan>(env.DB, 'plan'),
    cache?.checks ? Promise.resolve(cache.checks) : list<OracleCheck>(env.DB, 'oracle-check'),
    cache?.credits ? Promise.resolve(cache.credits) : list<AssuranceCredit>(env.DB, 'assurance-credit'),
    cache?.overlaps ? Promise.resolve(cache.overlaps) : list<OverlapRecord>(env.DB, 'overlap'),
  ]);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  return {
    plan: plans.find((p) => p.id === node.source || p.source === node.source) ?? null,
    parent: node.parentOutcomeId ? byId.get(node.parentOutcomeId) ?? null : null,
    children: nodes.filter((n) => n.parentOutcomeId === node.id),
    checks: checks.filter((c) => c.nodeId === node.id && !c.demo),
    credits: credits.filter((c) => c.nodeId === node.id),
    overlaps: overlaps.filter((r) => r.nodeIds.includes(node.id)),
  };
};

// Proposals below this floor never render in the review queue — storing
// them just burns CPU on every hub load, so detection only persists
// at-or-above-floor records plus complements (which drive matching).
const OVERLAP_REVIEW_FLOOR = 0.5;
// In-worker overlap detection is incremental — pairs touching the synced
// nodes only, time-boxed so a growing graph can't push syncs over the
// Worker CPU cap. Full-corpus detection belongs to local import scripts
// (scripts/*-import.mjs) which run it unbounded.
const SYNC_DETECT_MS = 40;
// `scope` bounds retirement to records touching the newly-synced nodes —
// incremental detection only re-evaluates pairs touching them, so a
// proposed record between two unchanged nodes was never re-checked and
// must not be retired. `exhausted` marks a budget-cut pass — records that
// fell out of the *evaluated* set can't be distinguished from records the
// pass never reached, so retirement is skipped entirely.
const persistDetectedOverlaps = async (
  env: Env, detected: OverlapRecord[], scope?: ReadonlySet<string>,
  exhausted = false,
) => {
  const keep = new Map((await list<OverlapRecord>(env.DB, 'overlap')).map((o) => [o.id, o]));
  const seen = new Set<string>();
  for (const rec of detected) {
    const prior = keep.get(rec.id);
    if (prior && prior.status !== 'proposed') { seen.add(rec.id); continue; }
    if (rec.kind !== 'complement' && rec.confidence < OVERLAP_REVIEW_FLOOR) continue;
    await put(env.DB, 'overlap', rec.id, rec);
    seen.add(rec.id);
  }
  if (exhausted) return 0;
  let retired = 0;
  for (const prior of keep.values())
    if (prior.status === 'proposed' && !seen.has(prior.id)
        && (!scope || prior.nodeIds.some((id) => scope.has(id)))) {
      await del(env.DB, 'overlap', prior.id); retired++;
    }
  return retired;
};

// Plan-meta row — nodes are stripped so feeds carrying 100+ records stay small.
const putPlanMeta = (env: Env, planId: string, plan: ExternalPlan, title?: string) =>
  put(env.DB, 'plan', planId,
    { ...plan, id: planId, ...(title ? { title } : {}), nodes: undefined, nodeCount: plan.nodes.length });

// Shared sync tail for adapter routes: upsert `nodes`, retire stale
// `retirePrefix%` rows not in `changed`, then a scoped+budgeted overlap pass
// over the `excludePrefix%`-excluded pool. `prefix` is shorthand for both.
const syncDetect = async (env: Env, nodes: PlanNode[], opts: {
  prefix?: string; retirePrefix?: string; excludePrefix?: string;
  changedIds?: ReadonlySet<string>; skipPut?: boolean;
} = {}) => {
  const changed = opts.changedIds ?? new Set(nodes.map((n) => n.id));
  const retirePfx = opts.retirePrefix ?? opts.prefix;
  if (retirePfx)
    for (const n of await listWhere<PlanNode>(env.DB, 'plannode', 'id LIKE ?', `${retirePfx}%`))
      if (!changed.has(n.id)) await del(env.DB, 'plannode', n.id);
  if (!opts.skipPut)
    await putManyIfChanged(env.DB, 'plannode', nodes.map((n) => ({ id: n.id, obj: n })));
  const pool = [
    ...(await listWhere<PlanNode>(env.DB, 'plannode', 'id NOT LIKE ?', `${opts.excludePrefix ?? opts.prefix ?? ''}%`)),
    ...nodes];
  const st = { pairs: 0, exhausted: false };
  const detected = [
    ...detectOverlaps(pool, { changedIds: changed, timeBudgetMs: SYNC_DETECT_MS, stats: st }),
    ...detectComplements(pool, { changedIds: changed, timeBudgetMs: SYNC_DETECT_MS, stats: st }),
  ];
  const retired = await persistDetectedOverlaps(env, detected, changed, st.exhausted);
  return { detected, retired, exhausted: st.exhausted };
};

// Retired top-level surfaces → their hub section. `always` routes had no
// JSON form so every GET redirects; the rest only redirect browsers —
// API clients keep receiving the same JSON byte-for-byte.
const RETIRED: Record<string, { to: string; always?: boolean; keep: string[] }> = {
  coordination: { to: '/collaborate#overlaps', always: true, keep: ['node'] },
  outcomes:     { to: '/collaborate#outcomes', always: true, keep: [] },
  portfolio:    { to: '/collaborate#plans',    always: true, keep: [] },
  tour:         { to: '/how-it-works',         always: true, keep: [] },
  all:          { to: '/how-it-works',         always: true, keep: [] },
  commitments:  { to: '/collaborate#needs',    keep: [] },
  resources:    { to: '/collaborate#commons',  keep: [] },
  agent:        { to: '/collaborate#ask',      keep: ['q'] },
  rounds:       { to: '/fund#rounds',          keep: [] },
  pledges:      { to: '/fund#pledges',         keep: [] },
  retro:        { to: '/fund#retro',           keep: [] },
  streams:      { to: '/fund#streams',         keep: [] },
  metrics:      { to: '/impact#results',       keep: [] },
  claims:       { to: '/impact#claims',        keep: [] },
  attestations: { to: '/impact#claims',        keep: [] },
  verify:       { to: '/impact#evidence',      keep: [] },
  sources:      { to: '/impact#evidence',      keep: [] },
  datasets:     { to: '/impact#data',          keep: [] },
  actors:       { to: '/community#people',     keep: [] },
  trust:        { to: '/community#trust',      keep: [] },
  governance:   { to: '/community#decisions',  keep: [] },
};
const HUB_SEGS = new Set(['collaborate', 'fund', 'impact', 'community', 'how-it-works']);

// Anon-GET memo — a full page render burns ~20ms CPU against the free
// plan's 10ms limit (Cloudflare kills the request with error 1102). The
// render work is identical for anonymous viewers, so cache the produced
// response per (URL, output variant) for a few seconds per isolate. Any
// write on this isolate clears the map; cross-isolate staleness is ≤ TTL.
// Personalized callers (cookie/x-actor/authorization) always bypass.
const ANON_GET_TTL = 5_000;
const anonGetCache = new Map<string,
  { at: number; status: number; headers: [string, string][]; body: string }>();

const anonGetKey = (req: Request, env: Env): string | undefined => {
  if (req.method !== 'GET') return undefined;
  if (req.headers.get('cookie') || req.headers.get('x-actor')
    || req.headers.get('authorization') || authed(req, env)) return undefined;
  // `accept` + `x-sf-ui` select the output variant for the same URL.
  const variant = `${req.headers.get('accept')?.includes('text/html') ? 'h' : 'j'}` +
    `${req.headers.get('x-sf-ui') === '1' ? 'u' : ''}`;
  return `${req.url}|${variant}`;
};

const TEXTUAL = /text\/html|application\/(x-sf-ui|json|x-ndjson)/;
// Persistent layer: R2 object storage is global and strongly consistent —
// one successful render shelters every visitor everywhere for PAGES_TTL,
// and it costs zero D1 reads (the free-tier row quota is the second
// availability cliff). Writes invalidate globally by bumping `page-epoch`
// — orphaned objects under old epochs are cleaned by a bucket lifecycle
// rule (abort multipart / expire after 1d).
const PAGES_TTL = 60_000;
const PAGE_EPOCH_KEY = 'page-epoch';
const pageKey = (key: string, epoch: string) =>
  `pages/${epoch}/${encodeURIComponent(key)}`;

interface PageEntry {
  at: number; status: number; headers: [string, string][]; body: string;
}

const r2Entry = async (o: R2ObjectBody | null): Promise<PageEntry | undefined> => {
  const m = o?.customMetadata;
  if (!o || !m?.at || !m.status || !m.h) return undefined;
  const entry: PageEntry = { at: Number(m.at), status: Number(m.status),
    headers: JSON.parse(m.h), body: await o.text() };
  return entry;
};

const r2Store = (pages: R2Bucket, key: string, epoch: string, e: PageEntry): Promise<unknown> => {
  // customMetadata caps at 2048 bytes — fall back to content-type only if
  // the full header set is unusually fat.
  let h = JSON.stringify(e.headers);
  if (h.length > 1800) {
    const ct = e.headers.find(([k]) => k === 'content-type');
    h = JSON.stringify(ct ? [ct] : []);
  }
  return pages.put(pageKey(key, epoch), e.body, { customMetadata: {
    at: String(e.at), status: String(e.status), h } });
};

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    env = proxiedDb(env);
    // CORS preflight short-circuit.
    if (req.method === 'OPTIONS')
      return new Response(null, { status: 204, headers: corsHeaders(env, req.headers.get('origin')) });
    const key = anonGetKey(req, env);
    let epoch = '0';
    let res: Response | undefined;
    let entry = key ? anonGetCache.get(key) : undefined;
    let stale: PageEntry | undefined;
    if (entry && Date.now() - entry.at < ANON_GET_TTL) {
      res = new Response(entry.body, { status: entry.status, headers: entry.headers });
    } else {
      stale = entry;
      if (key && env.PAGES) {
        // R2 layer — epoch-scoped key so a write anywhere invalidates
        // globally (epoch object is bumped on every non-GET below).
        epoch = (await env.PAGES.get(PAGE_EPOCH_KEY).then((o) => o?.text()).catch(() => undefined)) ?? '0';
        const hit = await env.PAGES.get(pageKey(key, epoch))
          .then(r2Entry).catch(() => undefined);
        if (hit && Date.now() - hit.at < PAGES_TTL) {
          entry = hit;
          anonGetCache.set(key, hit);
          res = new Response(hit.body, { status: hit.status, headers: hit.headers });
        } else if (hit) stale = hit;
      }
    }
    if (!res) {
      res = await this.handle(req, env, ctx).catch((e) =>
        json({ error: 'internal', detail: String(e) }, 500));
      if (res.status >= 500 && stale && TEXTUAL.test(stale.headers.find(([k]) => k === 'content-type')?.[1] ?? '')) {
        const headers = new Headers(stale.headers);
        headers.set('x-sf-stale', '1');
        res = new Response(stale.body, { status: stale.status, headers });
      } else if (key && res.ok && TEXTUAL.test(res.headers.get('content-type') ?? '')) {
        const copy = res.clone();
        const e: PageEntry = { at: Date.now(), status: copy.status,
          headers: [...copy.headers].filter(([k]) => k !== 'set-cookie') as [string, string][],
          body: await copy.text() };
        anonGetCache.set(key, e);
        if (anonGetCache.size > 300) anonGetCache.clear();
        if (env.PAGES) {
          if (epoch === '0')
            epoch = (await env.PAGES.get(PAGE_EPOCH_KEY).then((o) => o?.text()).catch(() => undefined)) ?? '0';
          const p = r2Store(env.PAGES, key, epoch, e)
            .catch((err) => console.error('r2store failed', err));
          ctx ? ctx.waitUntil(p) : await p;
        }
      }
    }
    if (req.method !== 'GET') {
      anonGetCache.clear();
      // Global invalidation: bump the epoch so every cached page is
      // unreachable; the 303'd reload renders fresh for all colos.
      if (env.PAGES) {
        const p = env.PAGES.put(PAGE_EPOCH_KEY, String(Date.now()))
          .catch((err) => console.error('epoch bump failed', err));
        ctx ? ctx.waitUntil(p) : await p;
      }
    }
    // Ambient CLC sync lane — the account is on the free plan (5 cron
    // triggers, ~50 subrequests/invocation), so the mirror advances on
    // traffic too: every request kicks a bounded syncClc after the
    // response when a cycle is mid-resume or the last one went stale.
    // One state-row read per request; the sync itself is metered.
    {
      const p = maybeAdvanceClcSync(env)
        .catch((e) => console.error('clc piggyback failed', e));
      ctx ? ctx.waitUntil(p) : await p;
    }
    // Ambient OTS anchor — gated to ~hourly by anchor-state; keeps the
    // ledger head timestamped even when cron's subrequest budget dies.
    {
      const p = maybeAnchorLedgerHead(env)
        .catch((e) => console.error('anchor piggyback failed', e));
      ctx ? ctx.waitUntil(p) : await p;
    }
    // HTML pages embed live state (footer timestamp, ticker, counts) — never
    // let the browser heuristically cache them; assets carry their own TTLs.
    if (res.headers.get('content-type')?.includes('text/html')) {
      res.headers.set('cache-control', 'no-cache');
      // Remember the chosen locale — switcher links carry ?lang=.
      const lang = new URL(req.url).searchParams.get('lang') as Lang | null;
      if (lang && (LANGS as Lang[]).includes(lang))
        res.headers.append('set-cookie',
          `lang=${lang}; Path=/; Max-Age=31536000; SameSite=Lax`);
    }
    return withCors(res, env, req);
  },
  async handle(req: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    const seg = url.pathname.split('/').filter(Boolean)
      .map((s) => { try { return decodeURIComponent(s); } catch { return s; } });
    // Rate limit: 120 reads/min or 30 writes/min per (actor-ish key, route
    // family). Key = auth token tail, wallet header, or cf-connecting-ip.
    // /tg is exempt — bot webhook traffic isn't user spam.
    if (seg[0] !== 'tg' && seg[0] !== 'docs' && seg[0] !== 'tour' && !authed(req, env)) {
      const actorKey = (
        req.headers.get('authorization')?.slice(-12)
        ?? req.headers.get('x-actor') ?? req.headers.get('cf-connecting-ip') ?? 'anon'
      ).toLowerCase().replace(/[^a-z0-9.:-]/g, '');
      const write = req.method !== 'GET';
      // Read ceiling is generous: a judge crowd behind venue NAT shares one
      // IP — 600/min per route family keeps browsing frictionless while write
      // budgets stay tight.
      const ok = await rateLimitOk(env, `${actorKey}|${seg[0] ?? 'root'}|${write ? 'w' : 'r'}`,
        write ? 30 : 600);
      if (!ok) return err('rate limit exceeded — retry shortly', 429);
    }
    // Cheap pre-parse bound on declared size (no body read). Chunked bodies
    // with no content-length slip through, but the honest-bulk case — an
    // accidental or hostile large POST — is caught here. Authed callers get
    // the generous ceiling for evidence-pack uploads.
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      const len = Number(req.headers.get('content-length') ?? 0);
      const cap = authed(req, env) ? MAX_BODY : MAX_BODY_ANON;
      if (len > cap) return err(`body exceeds ${cap >> 10}KB`, 413);
    }
    try {
      // Retired surfaces → hub sections. "always" routes had no JSON form;
      // the rest redirect only for browsers (JSON stays byte-identical).
      if (req.method === 'GET' && seg.length === 1) {
        const r = RETIRED[seg[0]!];
        if (r && (r.always || (wantsHtml(req) && url.searchParams.get('format') !== 'json'))) {
          const [to, hash] = r.to.split('#') as [string, string];
          const qs = [...r.keep, 'lang']
            .map((k) => [k, url.searchParams.get(k)] as const)
            .filter((x): x is readonly [string, string] => x[1] != null)
            .map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
          return new Response(null, { status: 302,
            headers: { location: `${to}${qs ? `?${qs}` : ''}${hash ? `#${hash}` : ''}` } });
        }
      }
      // Frontend handoff — once WEB_FRONTEND=1, browser page requests go to
      // the springforth-web Worker (React Router SSR). JSON, POSTs, /tg,
      // /vendor, /partials and legacy assets stay here. Retired 302s above
      // already ran, so browser hits to retired slugs still redirect.
      if (env.WEB && env.WEB_FRONTEND === '1' && (req.method === 'GET' || req.method === 'HEAD')) {
        const p = url.pathname;
        const rrAsset = p.startsWith('/assets/') || p.endsWith('.data')
          || p.startsWith('/__manifest') || p === '/favicon.ico'
          || p.startsWith('/og/') || p.startsWith('/tiles/');
        const pageGet = wantsHtml(req) && url.searchParams.get('format') !== 'json'
          && req.headers.get('x-sf-ui') !== '1'
          && !p.startsWith('/vendor/') && !p.startsWith('/partials/')
          && p !== '/favicon.svg' && p !== '/og.png';
        if (rrAsset || pageGet) {
          // Service-binding responses carry immutable headers — re-wrap so the
          // outer fetch can set cache-control/lang on HTML pages.
          const r = await env.WEB.fetch(req);
          return new Response(r.body, r);
        }
      }
      // Vendored MIT assets — same-origin, no CDN at runtime.
      if (req.method === 'GET' && seg[0] === 'vendor' && seg.length === 2) {
        const cache = { 'content-type': '', 'cache-control': 'public, max-age=86400' };
        if (seg[1] === 'pico.css')
          return new Response(PICO_CSS, { headers: { ...cache, 'content-type': 'text/css' } });
        if (seg[1] === 'htmx.js')
          return new Response(HTMX_JS, { headers: { ...cache, 'content-type': 'text/javascript' } });
      }
      // GET /favicon.svg — the spark mark as the tab icon (public, cached).
      if ((req.method === 'GET' || req.method === 'HEAD') && seg[0] === 'favicon.svg') {
        return new Response(FAVICON_SVG,
          { headers: { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=86400' } });
      }
      // GET /og.png — the social share card (embedded PNG, generated asset)
      if (req.method === 'GET' && seg[0] === 'og.png') {
        return new Response(ogPng().buffer as ArrayBuffer, { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' } });
      }
      // GET /partials/ticker — htmx target for the landing activity ticker.
      if (req.method === 'GET' && seg[0] === 'partials' && seg[1] === 'ticker') {
        const [poss, events] = await Promise.all([
          list<Possibility>(env.DB, 'possibility'), ledgerTail(env.DB, 40),
        ]);
        const possById = new Map(poss.map((p) => [p.id, p]));
        return new Response(tickerHtml(tickerLines(events, possById),
          langFrom(url, req.headers.get('cookie'))),
          { headers: { 'content-type': 'text/html' } });
      }
      // GET / → the triage landing: how it works + what needs attention
      if (req.method === 'GET' && seg.length === 0) {
        // Ticker needs only recent events; unmetNeeds/actionNodes need only
        // need/action plannodes — full-table parses were tripping CPU limits.
        const [poss, parts, recs, nodes, plans, events] = await Promise.all([
          list<Possibility>(env.DB, 'possibility'), list<Participation>(env.DB, 'participation'),
          list<OverlapRecord>(env.DB, 'overlap'),
          listWhere<PlanNode>(env.DB, 'plannode', "json_extract(json,'$.kind') IN ('need','action')"),
          list<ExternalPlan>(env.DB, 'plan'), ledgerTail(env.DB, 40),
        ]);
        const real = poss.filter((p) => !isDemo(p));
        const realParts = parts.filter(countsForQuorum);
        if (url.searchParams.get('format') === 'json')
          return json({ possibilities: real.length, demo: poss.length - real.length,
            nodes: nodes.length, plans: plans.length, overlaps: recs.length });
        const rallied = new Set(recs
          .filter((r) => r.kind === 'complement' && (r.status === 'confirmed' || r.status === 'coordinated'))
          .map((r) => r.nodeIds[0]));
        const counts = new Map<string, number>();
        for (const pt of realParts) counts.set(pt.possibilityId, (counts.get(pt.possibilityId) ?? 0) + 1);
        const possById = new Map(poss.map((p) => [p.id, p]));
        const completed = real.filter((p) => p.status === 'completed').length;
        const reached = real.filter((p) => p.quorumAt || p.status === 'completed').length;
        return page(req, renderLandingPage, {
          cards: real.map((p) => ({ possibility: p, participants: counts.get(p.id) ?? 0 })),
          proposedOverlaps: recs.filter((r) => r.status === 'proposed').length,
          unmetNeeds: nodes.filter((n) => isNeed(n) && !rallied.has(n.id)).length,
          actionNodes: nodes.filter((n) => n.kind === 'action'),
          planCount: plans.length,
          ticker: tickerLines(events, possById),
          participantsTotal: new Set(realParts.map((pt) => pt.actor)).size,
          participantInitials: [...new Set(realParts.map((pt) => pt.actor))]
            .slice(0, 3).map((a) => a.trim()[0]?.toUpperCase() ?? '·'),
          placesCount: new Set(real.map((p) => p.place).filter((x): x is string => !!x)).size,
          hoursTotal: realParts.reduce((s, pt) => s + (pt.hours ?? 0), 0),
          completedCount: completed,
          quorumRate: real.length ? Math.round((reached / real.length) * 100) : 0,
          lang: langFrom(url, req.headers.get('cookie')),
        });
      }
      // GET /search — meaning search over every plan node (hybrid
      // lexical + embeddings). Browsers get the page; ?format=json is the
      // same payload as /nodes/search.
      if (req.method === 'GET' && seg.length === 1 && seg[0] === 'search') {
        const q = (url.searchParams.get('q') ?? '').trim();
        const results = q ? await searchNodes(env, q) : [];
        if (url.searchParams.get('format') === 'json')
          return json({ q, count: results.length, results });
        return page(req, renderSearchPage, {
          lang: langFrom(url, req.headers.get('cookie')), q,
          hits: results.map((r) => ({
            id: r.node.id, label: r.node.label, source: r.node.source,
            kind: r.node.kind, score: r.score, via: r.via,
          })),
        });
      }
      // ── Hubs — the five plain-language surfaces + the walkthrough.
      // Old top-level routes redirect here (RETIRED); their JSON forms
      // are untouched and keep serving the same payloads.
      if (req.method === 'GET' && seg.length === 1 && HUB_SEGS.has(seg[0]!)) {
        const lang = langFrom(url, req.headers.get('cookie'));
        switch (seg[0]) {
          case 'collaborate': {
            const [recs, plans, signals, nodes, poss] = await Promise.all([
              list<OverlapRecord>(env.DB, 'overlap'),
              list<ExternalPlan>(env.DB, 'plan'), list<Signal>(env.DB, 'signal'),
              list<PlanNode>(env.DB, 'plannode'),
              list<Possibility>(env.DB, 'possibility'),
            ]);
            const [commits, res] = await Promise.all([
              loadCommitments(env, url.searchParams, { nodes, overlaps: recs }),
              loadResources(env, { nodes, overlaps: recs }),
            ]);
            const network = buildNetwork(plans, poss, nodes, recs);
            // ?node=<id> — linked-evidence bundle for the focused node.
            const focusId = url.searchParams.get('node');
            const focusNode = focusId ? nodes.find((n) => n.id === focusId) : undefined;
            const focus = focusNode
              ? await nodeLinks(env, focusNode,
                { nodes, plans, overlaps: recs })
              : undefined;
            // /collaborate?q=… — the cited agent reader folded into #ask.
            // Mirrors the /agent JSON handler's computation exactly; that
            // route keeps answering JSON unchanged.
            let ask: { q: string; out?: import('./portal/index').AgentOut } | undefined;
            const q = url.searchParams.get('q');
            if (q) {
              const [parts, apps, credits] = await Promise.all([
                list<Participation>(env.DB, 'participation'),
                list<Appreciation>(env.DB, 'appreciation'),
                list<AssuranceCredit>(env.DB, 'assurance-credit'),
              ]);
              const edges = trustEdges(apps);
              const vec = eigenTrust(edges);
              const vecMean = Object.values(vec).length
                ? Object.values(vec).reduce((a, b) => a + b, 0) / Object.values(vec).length : 0;
              const earnedMap = earnedRecognition(edges, credits);
              const out = agentAnswer(q, {
                nodes, overlaps: recs,
                signals,
                possibilities: poss.map((p) => {
                  const mine = parts.filter((x) => x.possibilityId === p.id && countsForQuorum(x));
                  const qu = quorumMet(p, nodes, recs, mine.length);
                  return { id: p.id, title: p.title, status: effectiveStatus(p),
                    deadline: p.deadline, participants: mine.length,
                    minParticipants: p.minParticipants, requiredMet: qu.requiredMet,
                    required: qu.required, report: p.report };
                }),
                trust: edges,
                standing: [...new Set([...Object.keys(earnedMap),
                  ...edges.flatMap((e) => [e.from, e.to])])].map((id) => ({
                  id, earned: earnedMap[id] ?? 0,
                  trustScore: vecMean > 0 ? +((vec[id] ?? 0) / vecMean).toFixed(4) : 0,
                  assuranceCredits: credits.filter((c) => c.actor === id).length,
                })),
              });
              await ledgerAppend(env.DB, 'agent', 'agent.query',
                { q: q.slice(0, 200), intent: out.intent });
              ask = { q, out };
            }
            return page(req, renderCollaboratePage, {
              lang,
              commitments: commits.commitments,
              byCapital: commits.byCapital,
              resources: res.resources,
              overlaps: recs, nodes, plans, signals,
              nodeFocus: url.searchParams.get('node') ?? undefined,
              focus,
              network,
              overlapsAll: url.searchParams.get('overlaps') === 'all',
              page: Math.max(1, Number(url.searchParams.get('page')) || 1),
              outcomesAll: url.searchParams.get('outcomes') === 'all',
              ask,
            });
          }
          case 'fund': {
            const [rv, pledges, retro, streams, poss, allocationSnapshots] = await Promise.all([
              loadRoundsView(env), list<Pledge>(env.DB, 'pledge'),
              loadRetro(env), loadStreams(env),
              list<Possibility>(env.DB, 'possibility'),
              list<AllocationSnapshot>(env.DB, 'allocation-snapshot'),
            ]);
            return page(req, renderFundPage, {
              lang,
              rounds: rv.rounds, donations: rv.dons, gates: rv.gates,
              endowment: rv.endow,
              pledges,
              retroRounds: retro.rounds, badgeholders: retro.badgeholders,
              allocationSnapshots,
              streams: streams.streams, yieldStreams: streams.yieldStreams,
              possibilities: poss.map((p) => ({ id: p.id, title: p.title })),
            });
          }
          case 'impact': {
            const [metrics, evidence, ledger, datasets, evaluationRows]
              = await Promise.all([
                loadMetrics(env), loadEvidenceSummary(env), loadLedgerSummary(env),
                loadDatasets(env),
                // Independent entity scans go through one D1 batch: with the
                // cross-account proxy every separate prepare is another edge
                // subrequest, and these v1.8 proof reads are what pushed this
                // hub over the free-plan ceiling.
                listWhereBatch(env.DB, [
                  { kind: 'claim' }, { kind: 'attestation' }, { kind: 'possibility' },
                  { kind: 'forecast-question' },
                  { kind: 'forecast-score', where: 'id=?', binds: ['latest'] },
                  { kind: 'comparison-set' }, { kind: 'vector-score' },
                ]),
              ]);
            const [claims, attestations, poss, forecastQuestions, scoreRows,
              comparisonSets, vectorScores] = evaluationRows as [
              ImpactClaim[], Attestation[], Possibility[], ForecastQuestion[],
              ForecastScore[], ComparisonSet[], VectorScore[],
            ];
            const forecastScore = scoreRows[0] ?? null;
            return page(req, renderImpactPage, {
              lang, metrics,
              checks: evidence.checks, nodes: evidence.nodes,
              sources: evidence.sources, checkCount: evidence.checkCount,
              claims, attestations,
              releases: datasets.releases, slices: datasets.available,
              verify: ledger.verify, events: ledger.events,
              possibilities: poss,
              evaluation: {
                questions: forecastQuestions.length,
                resolvedQuestions: forecastQuestions.filter((q) => q.state === 'resolved').length,
                invalidQuestions: forecastQuestions.filter((q) => q.state === 'invalid').length,
                comparisonSets: comparisonSets.length,
                computedComparisons: comparisonSets.filter((s) => s.state === 'computed').length,
                capacityGaps: comparisonSets.filter((s) => s.state === 'computational-capacity-gap').length,
                vectorScores: vectorScores.length,
                score: forecastScore,
              },
            });
          }
          case 'community': {
            const [people, trust, gov, apps, seats, poss] = await Promise.all([
              loadActorsDirectory(env), loadTrust(env), loadGovernance(env),
              list<Appreciation>(env.DB, 'appreciation'),
              list<CouncilSeat>(env.DB, 'council-seat'),
              list<Possibility>(env.DB, 'possibility'),
            ]);
            const possById = new Map(poss.map((p) => [p.id, p]));
            const councils = [...new Set(seats.map((s) => s.possibilityId))]
              .flatMap((pid) => {
                const p = possById.get(pid);
                return p ? [{ possibilityId: pid, title: p.title,
                  status: effectiveStatus(p), seats: seats.filter((s) => s.possibilityId === pid)
                    .map((s) => ({ actor: s.actor, role: s.role })) }] : [];
              });
            return page(req, renderCommunityPage, {
              lang,
              people, mutual: trust.mutual,
              epoch: trust.epoch
                ? { n: trust.epoch.epoch, seq: trust.epoch.cut.seq, root: trust.epoch.outputRoot }
                : null,
              proposals: gov.proposals, ballots: gov.ballots,
              params: gov.params, governable: gov.governable,
              voters: gov.eligibleVoters.length,
              peopleAll: url.searchParams.get('people') === 'all',
              voices: apps.filter((a) => a.note.trim())
                .sort((x, y) => Date.parse(y.at) - Date.parse(x.at))
                .map((a) => ({ from: a.fromActor, to: a.toActor, note: a.note,
                  possibilityId: a.possibilityId, at: a.at })),
              councils,
            });
          }
          case 'how-it-works':
            return page(req, renderHowItWorksPage, lang);
        }
      }
      // Telegram bot webhook — secret-token verified, unauthenticated otherwise.
      // Commands mirror the possibility lifecycle; actors are tg:<username>.
      if (req.method === 'POST' && seg[0] === 'tg' && seg.length === 1) {
        if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_WEBHOOK_SECRET
          || !timingSafeEq(req.headers.get('x-telegram-bot-api-secret-token') ?? '', env.TELEGRAM_WEBHOOK_SECRET))
          return err('unauthorized', 401);
        try {
          await handleTelegramUpdate(env, await req.json());
        } catch (e) {
          await sendTelegram(env, env.TELEGRAM_CHAT_ID ?? '', `Bot error: ${String(e).slice(0, 200)}`).catch(() => {});
        }
        return json({ ok: true });
      }
      // Evidence manifest anchoring — sha256 manifest into the ledger,
      // pinned to IPFS when IPFS_API is configured (content-addressed
      // evidence pack, same rail as dataset releases).
      if (req.method === 'POST' && seg[0] === 'evidence' && seg[1] === 'anchor') {
        if (!authed(req, env)) return err('unauthorized', 401);
        const { files } = await req.json() as { files: Array<{ name: string; base64: string }> };
        const m = buildManifest(files.map((f) => ({ name: f.name, bytes: Uint8Array.from(atob(f.base64), (c) => c.charCodeAt(0)) })));
        const cid = await pinToIpfs(env, 'evidence-manifest', enc(m.manifestText));
        await ledgerAppend(env.DB, 'api', 'evidence.anchored',
          { manifestDigest: m.manifestDigest, ...(cid ? { cid } : {}) });
        return json({ ...m, ...(cid ? { cid } : {}) });
      }
      // Manual oracle cycle (admin) — same path as the hourly cron.
      if (req.method === 'POST' && seg[0] === 'oracle' && seg[1] === 'run') {
        if (!authed(req, env)) return err('unauthorized', 401);
        const out: Record<string, number> = {};
        const nodes = (await list<PlanNode>(env.DB, 'plannode'))
          .filter((n) => n.kind === 'action' && n.h3);
        for (const n of nodes) out[n.id] = (await runOracleSources(env, n)).length;
        return json({ ran: out });
      }
      // Data sources registry — provenance surface. Browsers redirect
      // to /impact#evidence (RETIRED); JSON is unchanged.
      if (req.method === 'GET' && seg[0] === 'sources')
        return json({ sources: await loadSources(env) });
      // Verify — open-evidence readings rendered for review.
      if (req.method === 'GET' && seg[0] === 'verify') {
        const { checks } = await loadEvidence(env);
        return json({ checks });
      }
      // /plans + /plans/:id — the plan document lens (HTML only;
      // ?format=json and API clients keep the JSON below).
      if (req.method === 'GET' && seg[0] === 'plans' && seg.length <= 2
          && wantsHtml(req) && url.searchParams.get('format') !== 'json') {
        const lang = langFrom(url, req.headers.get('cookie'));
        const [plans, nodes, recs, checks] = await Promise.all([
          list<ExternalPlan & { nodeCount?: number }>(env.DB, 'plan'),
          list<PlanNode>(env.DB, 'plannode'),
          list<OverlapRecord>(env.DB, 'overlap'),
          list<OracleCheck>(env.DB, 'oracle-check'),
        ]);
        const srcOf = new Map(nodes.map((n) => [n.id, n.source]));
        const summarise = (p: ExternalPlan & { nodeCount?: number }) => {
          const mine = nodes.filter((n) => n.source === p.id || n.source === p.source);
          const overlaps = recs.filter((r) =>
            r.nodeIds.map((id) => srcOf.get(id)).includes(p.id)
            || r.nodeIds.map((id) => srcOf.get(id)).includes(p.source));
          const by = (k: PlanNode['kind']) => mine.filter((n) => n.kind === k).length;
          return {
            id: p.id, title: p.title, source: p.source, importedAt: p.importedAt,
            nodeCount: p.nodeCount ?? mine.length,
            outcomes: by('outcome'), actions: by('action'), indicators: by('indicator'),
            offers: by('offer'), needs: by('need'),
            overlaps: new Set(overlaps.flatMap((r) => r.nodeIds)
              .filter((id) => srcOf.get(id) !== p.id && srcOf.get(id) !== p.source)).size,
          };
        };
        if (seg.length === 1)
          return page(req, renderPlansPage, { lang, plans: plans.map(summarise) });
        const plan = plans.find((p) => p.id === seg[1]);
        if (!plan) return err('plan not found', 404);
        const summary = summarise(plan);
        const checksByNode: Record<string, { at: string; score: number }[]> = {};
        for (const c of checks)
          if (c.nodeId && !c.demo)
            (checksByNode[c.nodeId] ??= []).push({ at: c.at, score: c.score });
        return page(req, renderPlanPage, {
          lang, plan: summary,
          nodes: nodes.filter((n) => n.source === plan.id || n.source === plan.source),
          overlaps: recs.filter((r) =>
            r.nodeIds.some((id) => srcOf.get(id) === plan.id || srcOf.get(id) === plan.source)),
          checks: checksByNode,
        });
      }
      if (seg[0] === 'plans') {
        if (req.method === 'POST' && seg.length === 1) {
          if (!authed(req, env)) return err('unauthorized', 401);
          const body = await req.json() as {
            format?: 'csv' | 'markdown' | 'clc' | 'holons' | 'artizen' | 'opencollective' | 'vf';
            data?: unknown; source?: string;
          } & Record<string, unknown>;
          // `source` must differ per posted plan — same source = same plan id
          // = overwrite, and same-source pairs are never matched.
          const plan = body.format === 'csv' ? fromCsv(String(body.data ?? ''), body.source ?? 'csv:upload')
            : body.format === 'markdown' ? fromMarkdown(String(body.data ?? ''), body.source ?? 'md:upload')
            : body.format === 'clc' ? fromClcJson(body.data ?? body, body.source ?? 'clc:import')
            : body.format === 'holons' ? fromHolonsJson(body.data ?? body, body.source ?? 'holons:import')
            : body.format === 'artizen' ? fromArtizenJson(body.data ?? body, body.source ?? 'artizen:import')
            : body.format === 'opencollective' ? fromOcJson(body.data ?? body, body.source ?? 'oc:import')
            : body.format === 'vf' ? fromVfJson(body.data ?? body, body.source ?? 'vf:import')
            : normalizePlan(body);
          await putPlanMeta(env, plan.id, plan);
          for (const n of plan.nodes) await put(env.DB, 'plannode', n.id, n);
          await ledgerAppend(env.DB, 'api', 'plan.imported', { id: plan.id, nodes: plan.nodes.length });
          // Composite possibility inside a Holons export — the adapter
          // already linked its need/offer nodes; create the card itself.
          const hp = body.format === 'holons' && body.data && typeof body.data === 'object'
            ? (body.data as { possibility?: { title: string; declarer: string; place?: string; timeStart?: string; timeEnd?: string; deadline?: string; minParticipants?: number } }).possibility
            : undefined;
          if (hp) {
            const pid = `poss-${canonicalize(hp.title).replace(/\s+/g, '-').slice(0, 40)}`;
            await put(env.DB, 'possibility', pid, Possibility.parse({
              id: pid, title: hp.title, declarerId: hp.declarer,
              place: hp.place, timeStart: hp.timeStart, timeEnd: hp.timeEnd,
              deadline: hp.deadline, minParticipants: hp.minParticipants ?? 0,
              status: 'active', createdAt: new Date().toISOString(),
            }));
            await ledgerAppend(env.DB, hp.declarer, 'possibility.declared', { id: pid, via: 'holons' });
          }
          return json({ id: plan.id, nodes: plan.nodes.length }, 201);
        }
        // Pull a plan straight from OnePlanet's MCP endpoint — the PS1
        // "agents that query this system via APIs" lane. Needs
        // ONEPLANET_API_KEY (opk_…); tool names discovered adaptively.
        if (req.method === 'POST' && seg[1] === 'import') {
          if (!authed(req, env)) return err('unauthorized', 401);
          if (!env.ONEPLANET_API_KEY) return err('ONEPLANET_API_KEY not configured', 503);
          const { planId } = await req.json() as { planId?: string };
          if (!planId) return err('planId required', 400);
          const { fetchPlan } = await import('./adapters/oneplanet');
          const plan = await fetchPlan(
            env.ONEPLANET_URL ?? 'https://mcp.oneplanet.com/mcp',
            env.ONEPLANET_API_KEY, planId);
          await putPlanMeta(env, plan.id, plan);
          for (const n of plan.nodes) await put(env.DB, 'plannode', n.id, n);
          await ledgerAppend(env.DB, 'api', 'plan.imported', { id: plan.id, nodes: plan.nodes.length, via: 'mcp' });
          return json({ id: plan.id, nodes: plan.nodes.length }, 201);
        }
        if (req.method === 'GET' && seg.length === 1)
          return json({ plans: await list<ExternalPlan>(env.DB, 'plan') });
        if (req.method === 'GET' && seg.length === 2) {
          const plan = await get<ExternalPlan & { nodeCount?: number }>(env.DB, 'plan', seg[1]!);
          if (!plan) return err('plan not found', 404);
          // stored rows are node-stripped; rehydrate from plannode entities
          if (!plan.nodes) plan.nodes = (await list<PlanNode>(env.DB, 'plannode'))
            .filter((n) => n.source === plan.source);
          return json(plan);
        }
      }
      // OnePlanet write lane — the bound key exposes create_* tools, so
      // Springforth graph nodes publish into a plan in the workspace as
      // OAIs, and oracle-style readings write back as progress units.
      //   GET  /oneplanet/status        — ping + connected workspaces
      //   GET  /oneplanet/plans         — plans in the bound workspace
      //   GET  /oneplanet/plans/:uuid   — plan summary (?report=1 adds the
      //                                   full recorded-material report)
      //   GET  /oneplanet/oais/:uuid    — OAI + attachments + progress
      //                                   (?planUuid= required)
      //   GET  /oneplanet/find?q=&kind= — plan|oai name resolution
      //   GET  /oneplanet/search?q=&scope= — plan|content|knowledge
      //   POST /oneplanet/publish       — plannodes → OAIs (idempotent)
      //   POST /oneplanet/report        — attachments: progress |
      //                                   guidance | case_study | story |
      //                                   chart | monitoring
      //   POST /oneplanet/update        — OAI name/desc/status/dueDate
      //   POST /oneplanet/pull          — read back: OAIs → oneplanet-oai
      //                                   rows; progress on pushed OAIs →
      //                                   oracle-checks on our nodes
      //   POST /oneplanet/tool          — {tool,args} passthrough (full
      //                                   surface, allowlisted)
      if (seg[0] === 'oneplanet') {
        if (!authed(req, env)) return err('unauthorized', 401);
        if (!env.ONEPLANET_API_KEY)
          return err('ONEPLANET_API_KEY not configured', 503);
        const opUrl = env.ONEPLANET_URL ?? 'https://mcp.oneplanet.com/mcp';
        const { opTool, listPlans, pushPlanNodes, updateOai, attachToOai,
          pullOai, OP_TOOLS } =
          await import('./adapters/oneplanet');
        if (req.method === 'GET' && seg[1] === 'status')
          return json({
            ping: await opTool(opUrl, env.ONEPLANET_API_KEY, 'ping'),
            connections: await opTool(opUrl, env.ONEPLANET_API_KEY,
              'list_connections').catch(() => null),
          });
        if (req.method === 'GET' && seg[1] === 'plans' && !seg[2])
          return json(await listPlans(opUrl, env.ONEPLANET_API_KEY));
        if (req.method === 'GET' && seg[1] === 'plans' && seg[2])
          return json({
            summary: await opTool(opUrl, env.ONEPLANET_API_KEY,
              'get_plan_summary', { plan_uuid: seg[2] }),
            ...(url.searchParams.get('report') ? {
              report: await opTool(opUrl, env.ONEPLANET_API_KEY,
                'get_plan_report', { plan_uuid: seg[2] }) } : {}),
          });
        if (req.method === 'GET' && seg[1] === 'oais' && seg[2]) {
          const planUuid = url.searchParams.get('planUuid');
          if (!planUuid) return err('planUuid query param required', 400);
          return json(await pullOai(opUrl, env.ONEPLANET_API_KEY,
            planUuid, seg[2]));
        }
        if (req.method === 'GET' && seg[1] === 'find') {
          const q = url.searchParams.get('q') ?? '';
          const kind = url.searchParams.get('kind') ?? 'oai';
          const planUuid = url.searchParams.get('planUuid') ?? undefined;
          return json(await opTool(opUrl, env.ONEPLANET_API_KEY,
            kind === 'plan' ? 'find_plan' : 'find_oai',
            { query: q, ...(planUuid ? { plan_uuid: planUuid } : {}) }));
        }
        if (req.method === 'GET' && seg[1] === 'search') {
          const q = url.searchParams.get('q') ?? '';
          const scope = url.searchParams.get('scope') ?? 'plan';
          const tool = { plan: 'search_plan_content', content: 'search_content',
            knowledge: 'search_knowledge' }[scope] ?? 'search_plan_content';
          const planUuid = url.searchParams.get('planUuid') ?? undefined;
          return json(await opTool(opUrl, env.ONEPLANET_API_KEY, tool,
            { query: q, ...(planUuid ? { plan_uuid: planUuid } : {}) }));
        }
        if (req.method === 'POST' && seg[1] === 'tool') {
          const body = await req.json().catch(() => ({})) as
            { tool?: string; args?: Record<string, unknown> };
          if (!body.tool || !OP_TOOLS.has(body.tool))
            return err(`tool must be one of: ${[...OP_TOOLS].join(', ')}`, 422);
          return json(await opTool(opUrl, env.ONEPLANET_API_KEY,
            body.tool, body.args ?? {}));
        }
        if (req.method === 'POST' && seg[1] === 'update') {
          const body = await req.json().catch(() => ({})) as {
            nodeId?: string; oaiUuid?: string; planUuid?: string;
            kind?: 'outcome' | 'action' | 'indicator';
            name?: string; description?: string;
            status?: string; dueDate?: string;
          };
          const pushedRow = body.nodeId
            ? await get<{ oaiUuid: string; planUuid: string; tool?: string }>(
                env.DB, 'oneplanet-push', `op-${body.nodeId}`)
            : null;
          const oaiUuid = body.oaiUuid ?? pushedRow?.oaiUuid;
          const planUuid = body.planUuid ?? pushedRow?.planUuid;
          if (!oaiUuid || !planUuid)
            return err('oaiUuid + planUuid required (or a pushed nodeId)', 400);
          const kind = body.kind
            ?? ({ create_outcome: 'outcome', create_indicator: 'indicator',
              create_action: 'action' } as const)[pushedRow?.tool ?? '']
            ?? 'action';
          const r = await updateOai(opUrl, env.ONEPLANET_API_KEY,
            planUuid, oaiUuid, kind,
            { name: body.name, description: body.description,
              status: body.status, dueDate: body.dueDate });
          await ledgerAppend(env.DB, 'api', 'oneplanet.updated',
            { oaiUuid, planUuid, nodeId: body.nodeId, kind });
          return json({ ok: true, oaiUuid, result: r }, 201);
        }
        if (req.method === 'POST' && seg[1] === 'pull') {
          const body = await req.json().catch(() => ({})) as {
            planUuid?: string; store?: boolean; maxOais?: number;
          };
          if (!body.planUuid) return err('planUuid required', 400);
          const oais = await opTool(opUrl, env.ONEPLANET_API_KEY,
            'query_plan_oais', { plan_uuid: body.planUuid, limit: 100 }) as { items?: { uuid?: string; name?: string; label?: string }[] };
          const items = oais?.items ?? [];
          const pushed = await listWhere<{
            nodeId: string; oaiUuid: string; planUuid: string;
          }>(env.DB, 'oneplanet-push', 'id LIKE ?', 'op-%');
          const byOai = new Map(
            pushed.filter((p) => p.planUuid === body.planUuid)
              .map((p) => [p.oaiUuid, p.nodeId]));
          if (!body.store)
            return json({ planUuid: body.planUuid, oais: items.length,
              linked: byOai.size, items: items.slice(0, 50) });
          let checks = 0, failed = 0, stored = 0;
          const started = Date.now();
          const maxOais = Math.min(Math.max(body.maxOais ?? 30, 1), 100);
          for (const it of items.slice(0, maxOais)) {
            // pullOai retries once after retryAfterSeconds, but a pull can
            // still be long under their ~1/s limit — bail past 4min and
            // let the caller re-run (stores are idempotent).
            if (Date.now() - started > 240_000) { failed++; continue; }
            const data = await pullOai(opUrl, env.ONEPLANET_API_KEY,
              body.planUuid, String(it.uuid));
            const errored = (data.oai as { error?: string })?.error
              && (data.additional as { error?: string })?.error;
            if (errored) { failed++; continue; }
            await put(env.DB, 'oneplanet-oai', `opo-${it.uuid}`,
              { planUuid: body.planUuid, nodeId: byOai.get(String(it.uuid)),
                ...data });
            stored++;
            const nodeId = byOai.get(String(it.uuid));
            // MCP surface rate-limits hard — pace the per-OAI reads so a
            // pull doesn't degrade to error rows.
            await new Promise((r) => setTimeout(r, 1200));
            if (!nodeId) continue;
            const prog = data.progress as { items?: unknown[] } | undefined;
            const n = Array.isArray(prog?.items) ? prog!.items.length : 0;
            if (!n) continue;
            const check = OracleCheck.parse({
              id: `opc-${it.uuid}-${n}`,
              nodeId, source: 'connector', domain: 'social',
              methodologyRef: 'oneplanet:progress-units',
              result: 'pending',
              score: Math.min(n / 10, 1),
              detail: `${n} self-reported progress unit(s) on OnePlanet OAI ${it.uuid} — source-reported, not independently verified`,
              at: new Date().toISOString(),
            });
            await put(env.DB, 'oracle-check', check.id, check);
            checks++;
          }
          await ledgerAppend(env.DB, 'api', 'oneplanet.pulled',
            { planUuid: body.planUuid, oais: items.length, checks, failed });
          return json({ planUuid: body.planUuid, oais: items.length,
            stored, failed, oracleChecks: checks }, 201);
        }
        if (req.method === 'POST' && seg[1] === 'publish') {
          const body = await req.json().catch(() => ({})) as {
            planUuid?: string; planId?: string; nodeIds?: string[];
            maxNodes?: number; dryRun?: boolean;
          };
          if (!body.planUuid) return err('planUuid (target OnePlanet plan) required', 400);
          let nodes: PlanNode[] = [];
          if (body.nodeIds?.length) {
            for (const id of body.nodeIds) {
              const n = await get<PlanNode>(env.DB, 'plannode', id);
              if (n) nodes.push(n);
            }
          } else if (body.planId) {
            const plan = await get<ExternalPlan & { nodeCount?: number }>(
              env.DB, 'plan', body.planId);
            if (!plan) return err('plan not found', 404);
            nodes = await listWhere<PlanNode>(
              env.DB, 'plannode', "json_extract(json,'$.source') = ?", plan.source);
          } else return err('planId or nodeIds required', 400);
          // Idempotent: oneplanet-push rows remember nodeId → oaiUuid.
          const prior = await listWhere<{ nodeId: string }>(
            env.DB, 'oneplanet-push', 'id LIKE ?', 'op-%');
          const done = new Set(prior.map((p) => p.nodeId));
          const todo = nodes.filter((n) => !done.has(n.id));
          const maxNodes = Math.min(Math.max(body.maxNodes ?? 25, 1), 200);
          const batch = todo.slice(0, maxNodes);
          if (body.dryRun)
            return json({ targetPlanUuid: body.planUuid, total: nodes.length,
              alreadyPushed: done.size, wouldPush: batch.map((n) => n.id) });
          const results = await pushPlanNodes(
            opUrl, env.ONEPLANET_API_KEY, body.planUuid, batch, { maxNodes });
          const pushedOk = results.filter((r) => r.oaiUuid);
          await putManyIfChanged(env.DB, 'oneplanet-push', pushedOk.map((r) => ({
            id: `op-${r.nodeId}`,
            obj: { nodeId: r.nodeId, oaiUuid: r.oaiUuid,
              planUuid: body.planUuid, tool: r.tool,
              at: new Date().toISOString() },
          })));
          const errors = results.filter((r) => r.error);
          await ledgerAppend(env.DB, 'api', 'oneplanet.pushed', {
            planUuid: body.planUuid, pushed: pushedOk.length,
            skipped: results.filter((r) => r.skipped).length,
            errors: errors.length, remaining: todo.length - batch.length,
          });
          return json({ pushed: pushedOk.length, skipped: results.length
            - pushedOk.length - errors.length, errors, results,
            remaining: todo.length - batch.length },
            todo.length - batch.length > 0 ? 202 : 201);
        }
        // report — attachments onto an OAI. `type` picks the create_*
        // tool: progress (default), guidance, case_study, story, chart,
        // monitoring. oaiUuid/planUuid resolve from push provenance when
        // nodeId is given.
        if (req.method === 'POST' && seg[1] === 'report') {
          const body = await req.json().catch(() => ({})) as {
            nodeId?: string; oaiUuid?: string; planUuid?: string;
            type?: 'progress' | 'guidance' | 'case_study' | 'story'
              | 'chart' | 'monitoring';
            value?: string; note?: string; title?: string;
            description?: string; date?: string; url?: string;
            units?: string; target?: string; targetDate?: string;
            benchmark?: string;
          };
          const pushedRow = body.nodeId
            ? await get<{ oaiUuid: string; planUuid: string }>(
                env.DB, 'oneplanet-push', `op-${body.nodeId}`)
            : null;
          const oaiUuid = body.oaiUuid ?? pushedRow?.oaiUuid;
          const planUuid = body.planUuid ?? pushedRow?.planUuid;
          if (!oaiUuid || !planUuid)
            return err('oaiUuid + planUuid required (or a pushed nodeId)', 400);
          const type = body.type ?? 'progress';
          if (type === 'progress' && body.value == null)
            return err('value required for progress units', 400);
          const r = await attachToOai(opUrl, env.ONEPLANET_API_KEY,
            planUuid, oaiUuid, type, body);
          await ledgerAppend(env.DB, 'api', 'oneplanet.reported',
            { oaiUuid, planUuid, nodeId: body.nodeId, type,
              value: body.value });
          return json({ ok: true, oaiUuid, type, result: r }, 201);
        }
        return err('unknown oneplanet route', 404);
      }
      // Plan nodes — read + human correction. Ingest is imperfect by
      // nature; corrections are first-class, attributed, and logged to the
      // audit ledger with a before/after diff — the fix is visible, the
      // extraction trail is never silently rewritten.
      if (seg[0] === 'nodes') {
        // GET /nodes/search?q= — hybrid meaning search: minisearch lexical
        // ∪ cosine over stored embeddings. OnePlanet's search matches by
        // meaning; this one does too — and it's verifiable (every result
        // is a real stored node with provenance).
        if (seg[1] === 'search' && req.method === 'GET') {
          const q = (url.searchParams.get('q') ?? '').trim();
          if (!q) return json({ results: [] });
          const results = await searchNodes(env, q);
          return json({ q, count: results.length, results });
        }
        const node = await get<PlanNode>(env.DB, 'plannode', seg[1] ?? '');
        if (!node) return err('node not found', 404);
        if (req.method === 'GET' && seg.length === 2) {
          // ?links=1 — the node plus its linked evidence bundle
          // (plan, parent, children, oracle checks, credits, overlaps).
          if (url.searchParams.get('links'))
            return json({ ...node, links: await nodeLinks(env, node) });
          return json(node);
        }
        if (req.method === 'POST' && seg[2] === 'correct') {
          const ct = req.headers.get('content-type') ?? '';
          const b: Record<string, string> = ct.includes('form')
            ? Object.fromEntries([...(await req.formData()).entries()].map(([k, v]) => [k, String(v)]))
            : await req.json().catch(() => ({})) as Record<string, string>;
          if (!b.actor) return err('actor required');
          const before = PlanNode.parse(node);
          const patch: Partial<PlanNode> = {};
          const diff: Record<string, { from: unknown; to: unknown }> = {};
          const set = <K extends keyof PlanNode>(k: K, v: PlanNode[K] | undefined) => {
            if (v === undefined) return;
            if (JSON.stringify(before[k]) === JSON.stringify(v)) return;
            diff[k] = { from: before[k], to: v };
            (patch as Record<string, unknown>)[k] = v;
          };
          const str = (k: string) => (b[k] ?? '').trim() || undefined;
          set('label', str('label'));
          set('description', str('description'));
          set('placeId', str('placeId'));
          set('h3', str('h3'));
          set('tags', str('tags')?.split(',').map((t) => t.trim()).filter(Boolean));
          set('orgIds', str('orgIds')?.split(',').map((t) => t.trim()).filter(Boolean));
          set('budget', str('budget') !== undefined && !Number.isNaN(Number(b.budget))
            ? Number(b.budget) : undefined);
          const tf = { from: str('timeframeFrom') ?? before.timeframe.from,
            to: str('timeframeTo') ?? before.timeframe.to };
          if (str('timeframeFrom') || str('timeframeTo')) set('timeframe', tf);
          if (!Object.keys(diff).length) return err('nothing to correct');
          const corrected = PlanNode.parse({ ...before, ...patch });
          if (diff.label) corrected.canonical = canonicalize(corrected.label);
          await put(env.DB, 'plannode', corrected.id, corrected);
          await ledgerAppend(env.DB, b.actor, 'node.corrected',
            { id: corrected.id, diff, note: b.note ?? '' });
          const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
          return wantsHtml
            ? new Response(null, { status: 303, headers: { location: '/collaborate#overlaps' } })
            : json({ node: corrected, diff });
        }
      }
      // Embed all plannodes lacking vectors — batch via Workers AI,
      // one ledger event per run. Idempotent: skips already-embedded nodes.
      if (req.method === 'POST' && seg[0] === 'embeddings' && seg[1] === 'build') {
        if (!authed(req, env)) return err('unauthorized', 401);
        if (!env.AI) return err('Workers AI binding not configured', 503);
        const nodes = await list<PlanNode>(env.DB, 'plannode');
        const have = await loadEmbeddings(env.DB);
        const todo = nodes.filter((n) => !have.has(n.id));
        let done = 0;
        for (let i = 0; i < todo.length; i += EMB_BATCH) {
          const batch = todo.slice(i, i + EMB_BATCH);
          const vecs = await embedTexts(env, batch.map(nodeText));
          for (const [j, n] of batch.entries()) {
            if (!vecs[j]) continue;
            await put(env.DB, 'embedding', `emb:${n.id}`,
              { id: `emb:${n.id}`, nodeId: n.id, vec: vecs[j], model: EMB_MODEL });
            done++;
          }
        }
        await ledgerAppend(env.DB, 'api', 'embeddings.built',
          { nodes: done, skipped: nodes.length - todo.length, model: EMB_MODEL });
        return json({ embedded: done, total: nodes.length, skipped: nodes.length - todo.length });
      }
      // Overlap detection over every stored plannode; stores new records,
      // preserves existing validation state on re-runs.
      if (req.method === 'POST' && seg[0] === 'overlaps' && seg[1] === 'detect') {
        if (!authed(req, env)) return err('unauthorized', 401);
        const nodes = await list<PlanNode>(env.DB, 'plannode');
        const emb = await loadEmbeddings(env.DB);
        const detected = [
          ...detectOverlaps(nodes, { scorer: embeddingScorer(emb) }),
          ...detectComplements(nodes),           // need × offer direction
        ];
        const retired = await persistDetectedOverlaps(env, detected);
        await ledgerAppend(env.DB, 'api', 'overlaps.detected', {
          nodes: nodes.length, found: detected.length, retired,
          complements: detected.filter((r) => r.kind === 'complement').length,
        });
        return json({ scanned: nodes.length, overlaps: detected.length, retired, records: detected });
      }
      // Treegens evidence sync — pull filmed/AI-counted/DAO-verified
      // planting records (live + field-team archive), upsert nodes, re-run
      // detection. Feeds are public; statuses stay verbatim as tags.
      if (req.method === 'POST' && seg[0] === 'treegens' && seg[1] === 'sync') {
        if (!authed(req, env)) return err('unauthorized', 401);
        const plans = await fetchTreegens();
        const nodes = [...plans.live.nodes, ...plans.archive.nodes];
        for (const plan of [plans.live, plans.archive])
          await putPlanMeta(env, plan.id, plan);
        const { detected, retired } =
          await syncDetect(env, nodes, { excludePrefix: 'treegens-' });
        await ledgerAppend(env.DB, 'api', 'treegens.synced', {
          records: plans.live.nodes.length + plans.archive.nodes.length,
          plans: [plans.live.id, plans.archive.id], overlaps: detected.length, retired,
        });
        return json({
          live: plans.live.nodes.length, archive: plans.archive.nodes.length,
          overlaps: detected.length,
        }, 201);
      }
      // Silvi sync — pull verified reforestation into the plan graph.
      // Keys are scope-issued: campaign keys read /campaigns/:id/claims/
      // (SILVI_CAMPAIGN_ID), project keys read /projects/:id/
      // (SILVI_PROJECT_ID); ad-hoc {campaignId|projectId, apiKey} allowed.
      if (req.method === 'POST' && seg[0] === 'silvi' && seg[1] === 'sync') {
        if (!authed(req, env)) return err('unauthorized', 401);
        const body = await req.json().catch(() => ({})) as {
          campaignId?: string; projectId?: string; apiKey?: string;
          maxPages?: number; reviewStatus?: string;
        };
        const apiKey = body.apiKey ?? env.SILVI_API_KEY;
        const campaignId = body.campaignId ?? env.SILVI_CAMPAIGN_ID;
        const projectId = body.projectId ?? env.SILVI_PROJECT_ID;
        if (campaignId) {
          // Resumable claim import: campaigns run to five-figure claim
          // counts, so each call pages ≤ maxPages (500/page) and persists
          // an `after` cursor — repeat until partial:false. Each upstream
          // page lands as ONE packed `silvi-claim-pg` entity verbatim (GPS,
          // species, photos, Celo payout proofs); on completion they
          // cluster into `silvi-cluster` entities + plan-graph nodes.
          const campaign = await fetchSilviCampaign(campaignId, env.SILVI_API_URL, apiKey);
          if (!campaign)
            return err(`silvi api unreachable or key invalid for campaign ${campaignId} — ${silviLastError() || 'bad payload'}`, 502);
          const cursorId = `c${campaignId}`;
          const prev = await get<{ after?: number | null; done?: boolean; pages?: number }>(
            env.DB, 'silvi-sync', cursorId);
          let after = prev?.done ? undefined : prev?.after ?? undefined;
          let pageSeq = prev?.done ? 0 : prev?.pages ?? 0;
          const maxPages = Math.min(Math.max(body.maxPages ?? 10, 1), 40);
          let pages = 0, fetched = 0, done = false;
          // Persist per page — a mid-call worker kill still leaves claims
          // stored and the cursor advanced, so the next call resumes.
          while (pages < maxPages) {
            let page = null;
            for (let attempt = 0; attempt < 3 && !page; attempt++)
              page = await fetchSilviClaims(campaignId,
                { after, limit: 500, reviewStatus: body.reviewStatus },
                env.SILVI_API_URL, apiKey);
            if (!page) break;               // upstream hiccup — cursor resumes
            pages++;
            fetched += page.claims.length;
            await putPackedPage(env.DB, 'silvi-claim-pg',
              `scpg${campaignId}-${String(pageSeq).padStart(4, '0')}`, page.claims);
            pageSeq++;
            if (page.nextAfter == null) { done = true; break; }
            after = page.nextAfter;
            await put(env.DB, 'silvi-sync', cursorId,
              { after, done: false, pages: pageSeq });
          }
          await put(env.DB, 'silvi-sync', cursorId,
            { after: after ?? null, done, pages: pageSeq });
          if (!done)
            return json({ campaign: campaign.title, partial: true, fetched, pages,
              upstream: silviLastError() || null,
              resume: { campaignId, after } }, 202);
          // Finalize — rebuild claim clusters + plan nodes from stored
          // claims (legacy per-claim rows + packed pages, deduped).
          const seenClaims = new Set<string>();
          const claims = [
            ...(await listWhere<SilviClaim>(
              env.DB, 'silvi-claim', 'id LIKE ?', `sc${campaignId}-%`)),
            ...(await listPacked<SilviClaim>(
              env.DB, 'silvi-claim-pg', `scpg${campaignId}-%`)),
          ].filter((c) => !seenClaims.has(String(c.id)) && !!seenClaims.add(String(c.id)));
          const clusters = clusterSilviClaims(claims);
          await putManyIfChanged(env.DB, 'silvi-cluster', clusters.map((c) => ({
            id: `scl${campaignId}-${c.key}`, obj: { campaignId, ...c },
          })));
          const plan = fromSilviClusters(campaign, clusters, claims.length, 'silvi:app');
          await putPlanMeta(env, plan.id, plan);
          const { detected } = await syncDetect(env, plan.nodes,
            { retirePrefix: `silvi-c${campaignId}-`, excludePrefix: 'silvi-' });
          await ledgerAppend(env.DB, 'api', 'silvi.synced', {
            campaign: campaign.id, claims: claims.length,
            clusters: clusters.length, nodes: plan.nodes.length,
            overlaps: detected.length,
          });
          return json({ campaign: campaign.title, claims: claims.length,
            clusters: clusters.length, nodes: plan.nodes.length,
            overlaps: detected.length }, 201);
        }
        if (!projectId)
          return err('SILVI_CAMPAIGN_ID/SILVI_PROJECT_ID unset — pass {campaignId|projectId} (and apiKey if not in secrets)', 400);
        const project = await fetchSilviProject(projectId, env.SILVI_API_URL, apiKey);
        if (!project)
          return err(`silvi api unreachable or key invalid for project ${projectId}`, 502);
        const plan = fromSilviProjects([project], 'silvi:app');
        await putPlanMeta(env, `${plan.id}-${project.id}`, plan, `Silvi — ${project.name}`);
        const { detected } = await syncDetect(env, plan.nodes, { excludePrefix: 'silvi-' });
        await ledgerAppend(env.DB, 'api', 'silvi.synced', {
          project: project.id, nodes: plan.nodes.length, overlaps: detected.length,
        });
        return json({ project: project.name, nodes: plan.nodes.length, overlaps: detected.length }, 201);
      }
      // Soulutions sync — regenerative-impact marketplace (34 live
      // projects, ~5 pages). Listing payloads carry the live funding
      // milestone — mapped verbatim (goal − raised = need budget).
      if (req.method === 'POST' && seg[0] === 'soulutions' && seg[1] === 'sync') {
        if (!authed(req, env)) return err('unauthorized', 401);
        const body = await req.json().catch(() => ({})) as { maxPages?: number };
        const projects = await fetchSoulutionsProjects(
          { maxPages: body.maxPages ?? 20 });
        if (!projects)
          return err(`soulutions unreachable — ${soulutionsLastError() || 'bad payload'}`, 502);
        const plan = fromSoulutionsProjects(projects, 'soulutions:web');
        await putPlanMeta(env, plan.id, plan);
        const { detected, retired } = await syncDetect(env, plan.nodes, { prefix: 'sol-' });
        await ledgerAppend(env.DB, 'api', 'soulutions.synced', {
          projects: projects.length, nodes: plan.nodes.length,
          overlaps: detected.length, retired,
        });
        return json({ projects: projects.length, nodes: plan.nodes.length,
          overlaps: detected.length, retired }, 201);
      }
      // Giveth sync — public GraphQL. Two modes:
      //   backfill — pages allProjects (CreationDate ASC), persists
      //     `giveth-project` raw + plan nodes per page; resumable `skip`.
      //   sweep    — donations + QF rounds for projects already imported;
      //     bounded by maxProjects/maxPages; Donation entities land as
      //     settled rows, QF rounds as FundingRound entities.
      if (req.method === 'POST' && seg[0] === 'giveth' && seg[1] === 'sync') {
        if (!authed(req, env)) return err('unauthorized', 401);
        const body = await req.json().catch(() => ({})) as {
          mode?: 'backfill' | 'sweep'; skip?: number; take?: number;
          maxPages?: number; maxProjects?: number;
        };
        const baseUrl = env.GIVETH_API ?? undefined;
        if ((body.mode ?? 'backfill') === 'backfill') {
          const cursorId = 'giveth';
          const prev = await get<{ skip?: number; done?: boolean }>(
            env.DB, 'giveth-sync', cursorId);
          let skip = prev?.done ? 0 : (body.skip ?? prev?.skip ?? 0);
          const take = Math.min(Math.max(body.take ?? 50, 1), 50);
          const maxPages = Math.min(Math.max(body.maxPages ?? 10, 1), 40);
          // Active round membership decides which projects yield need nodes.
          const rounds = await fetchGivethQfRounds(fetch, baseUrl);
          const activeQfIds = new Set(
            (rounds ?? []).filter((r) => r.isActive).map((r) => r.id));
          let pages = 0, fetched = 0, done = false, totalCount = 0;
          const callNodes: PlanNode[] = [];
          while (pages < maxPages) {
            let page = null;
            for (let a = 0; a < 3 && !page; a++)
              page = await fetchGivethProjects({ skip, take }, fetch, baseUrl);
            if (!page) break;
            pages++;
            fetched += page.projects.length;
            totalCount = page.totalCount;
            await putPackedPage(env.DB, 'giveth-project-pg',
              `gpp-${String(skip).padStart(6, '0')}`, page.projects);
            // Fold this page into the plan graph right away.
            const part = fromGivethProjects(page.projects, activeQfIds, 'giveth:graphql');
            await putManyIfChanged(env.DB, 'plannode',
              part.nodes.map((n) => ({ id: n.id, obj: n })));
            callNodes.push(...part.nodes);
            skip += page.projects.length;
            await put(env.DB, 'giveth-sync', cursorId,
              { skip, done: false, totalCount });
            if (!page.projects.length || skip >= page.totalCount) { done = true; break; }
          }
          await put(env.DB, 'giveth-sync', cursorId, { skip, done, totalCount });
          // Incremental overlap pass over this call's nodes — bounded, so
          // each resumable page-batch stays under the CPU cap; the local
          // backfill script runs the unbounded corpus pass. Same-source
          // pairs are skipped inside detection, so the existing giveth-*
          // corpus is excluded from the candidate pool entirely.
          if (callNodes.length)
            await syncDetect(env, callNodes, { excludePrefix: 'giveth-', skipPut: true });
          if (!done)
            return json({ partial: true, fetched, pages, skip, totalCount,
              upstream: givethLastError() || null }, 202);
          // Register the plan entity once the corpus is in.
          const allNodes = await listWhere<PlanNode>(
            env.DB, 'plannode', 'id LIKE ?', 'giveth-%');
          await put(env.DB, 'plan', 'plan-giveth', {
            id: 'plan-giveth', source: 'giveth:graphql',
            title: 'Giveth — public goods funding projects',
            owner: 'giveth', importedAt: new Date().toISOString(),
            nodeCount: allNodes.length,
          });
          await ledgerAppend(env.DB, 'api', 'giveth.synced', {
            projects: totalCount, nodes: allNodes.length,
            mode: 'backfill',
          });
          return json({ done: true, projects: totalCount,
            nodes: allNodes.length }, 201);
        }
        // sweep — donations + QF rounds for imported projects, bounded.
        const maxProjects = Math.min(Math.max(body.maxProjects ?? 25, 1), 100);
        const maxPages = Math.min(Math.max(body.maxPages ?? 4, 1), 20);
        // Relations live on the stored project objects — legacy per-row
        // `giveth-project` + packed `giveth-project-pg` pages, deduped.
        const seenG = new Set<string>();
        const stored = [
          ...(await listWhere<{
            id: string; projectQfRoundRelations?: { qfRoundId?: string | number | null }[];
          }>(env.DB, 'giveth-project', 'id LIKE ?', 'gp-%')),
          ...(await listPacked<{
            id: string; projectQfRoundRelations?: { qfRoundId?: string | number | null }[];
          }>(env.DB, 'giveth-project-pg', 'gpp-%')),
        ].filter((p) => !seenG.has(String(p.id)) && !!seenG.add(String(p.id)));
        const projects = stored.slice(0, maxProjects);
        const rounds = await fetchGivethQfRounds(fetch, baseUrl) ?? [];
        const relByRound = new Map<string, string[]>();
        for (const p of stored)
          for (const r of p.projectQfRoundRelations ?? []) {
            if (r.qfRoundId == null) continue;
            const k = String(r.qfRoundId);
            relByRound.set(k, [...(relByRound.get(k) ?? []), givethNeedId(String(p.id))]);
          }
        const fundingRounds = toFundingRounds(rounds, relByRound);
        // The standing pseudo-round for non-QF direct donations.
        fundingRounds.push({
          id: 'round-giveth-direct', title: 'Giveth — direct donations',
          description: 'Direct project donations on Giveth (outside QF rounds)',
          sponsorIds: ['giveth'],
          matchingFund: { amount: 0, currency: 'USD' },
          eligibleNeedIds: [], opensAt: new Date(0).toISOString(),
          closesAt: new Date(0).toISOString(), state: 'allocated',
          matchingMode: 'lr', conviction: false,
          acceptedTokens: {}, endowment: false, chainRef: 'giveth:direct',
        });
        await putManyIfChanged(env.DB, 'funding-round',
          fundingRounds.map((r) => ({ id: r.id, obj: r })));
        let donations = 0, pages = 0;
        for (const p of projects) {
          let skip = 0;
          for (let pg = 0; pg < maxPages; pg++) {
            const d = await fetchGivethDonations(p.id, { skip, take: 50 }, fetch, baseUrl);
            if (!d || !d.donations.length) break;
            const entities = toDonations(d.donations, p.id);
            await putManyIfChanged(env.DB, 'donation',
              entities.map((e) => ({ id: e.id, obj: e })));
            donations += entities.length; pages++;
            skip += d.donations.length;
            if (skip >= d.totalCount) break;
          }
        }
        await ledgerAppend(env.DB, 'api', 'giveth.synced', {
          mode: 'sweep', projects: projects.length, donations,
          rounds: fundingRounds.length, pages,
        });
        return json({ mode: 'sweep', projects: projects.length, donations,
          rounds: fundingRounds.length }, 201);
      }
      // Karma GAP sync — on-chain grant attestations. Projects page at
      // 10/page; grants ride embedded; milestones → oracle checks;
      // endorsements → raw rows (never trust edges).
      if (req.method === 'POST' && seg[0] === 'gap' && seg[1] === 'sync') {
        if (!authed(req, env)) return err('unauthorized', 401);
        const body = await req.json().catch(() => ({})) as { maxPages?: number };
        const projects = await fetchGapProjects({ maxPages: body.maxPages ?? 45 });
        if (!projects)
          return err(`gap api unreachable — ${gapLastError() || 'bad payload'}`, 502);
        const plan = fromGapProjects(projects, 'gap:api');
        await putPlanMeta(env, plan.id, plan);
        const checks = toGapChecks(projects);
        await putManyIfChanged(env.DB, 'oracle-check', checks.map((c) => ({ id: c.id, obj: c })));
        const endorses = toGapEndorsements(projects);
        await putManyIfChanged(env.DB, 'gap-endorsement', endorses.map((e) => ({ id: e.id, obj: e })));
        const { detected, retired } = await syncDetect(env, plan.nodes, { prefix: 'gap-' });
        await ledgerAppend(env.DB, 'api', 'gap.synced', {
          projects: projects.length, nodes: plan.nodes.length,
          checks: checks.length, overlaps: detected.length, retired,
        });
        return json({ projects: projects.length, nodes: plan.nodes.length,
          checks: checks.length, overlaps: detected.length, retired }, 201);
      }
      // Restor sync — public sitemap enumeration + per-site RSC hydrate.
      //   enumerate — walk /sitemaps/sites/{i}/sitemap.xml by cursor,
      //     persist {id,lastmod} to `restor-sitemap` rows.
      //   hydrate   — fetch ≤maxSites site pages (newest lastmod first),
      //     extract the RSC-embedded record, persist `restor-site` +
      //     plan nodes; advances the hydrate cursor so calls are cheap.
      if (req.method === 'POST' && seg[0] === 'restor' && seg[1] === 'sync') {
        if (!authed(req, env)) return err('unauthorized', 401);
        const body = await req.json().catch(() => ({})) as {
          phase?: 'enumerate' | 'hydrate';
          maxSitemaps?: number; maxSites?: number;
        };
        const baseUrl = env.RESTOR_URL ?? undefined;
        if ((body.phase ?? 'enumerate') === 'enumerate') {
          const prev = await get<{ index?: number; done?: boolean }>(
            env.DB, 'restor-sync', 'enumerate');
          let index = prev?.done ? 0 : prev?.index ?? 0;
          const maxSitemaps = Math.min(Math.max(body.maxSitemaps ?? 20, 1), 60);
          let done = false, indexed = 0;
          for (let i = 0; i < maxSitemaps; i++) {
            const entries = await fetchRestorSitemap(index, fetch, baseUrl);
            if (!entries) break;                        // transient — resume
            if (!entries.length) { done = true; break; } // 404 = end of index
            await putPackedPage(env.DB, 'restor-sitemap-pg',
              `rsp-${String(index).padStart(4, '0')}`,
              entries.map((e) => ({ id: e.id, lastmod: e.lastmod })));
            indexed += entries.length; index++;
            await put(env.DB, 'restor-sync', 'enumerate', { index, done: false });
          }
          await put(env.DB, 'restor-sync', 'enumerate', { index, done });
          return json({ phase: 'enumerate', indexed, index, done,
            upstream: restorLastError() || null }, done ? 201 : 202);
        }
        // hydrate — newest lastmod first; advances a position cursor.
        // The index merges packed `restor-sitemap-pg` pages with legacy
        // per-entry `restor-sitemap` rows (read via SQL projection), then
        // sorts in-memory — packed pages can't be ORDER BY'd in SQL.
        const maxSites = Math.min(Math.max(body.maxSites ?? 200, 1), 500);
        const prev = await get<{ offset?: number }>(env.DB, 'restor-sync', 'hydrate');
        const offset = prev?.offset ?? 0;
        const packedIdx = await listPacked<{ id: string; lastmod: string | null }>(
          env.DB, 'restor-sitemap-pg', 'rsp-%');
        const legacyIdx = (await env.DB.prepare(
          `SELECT json_extract(json,'$.id') AS id,
                  json_extract(json,'$.lastmod') AS lastmod
           FROM entities WHERE kind='restor-sitemap'`)
          .all<{ id: string | null; lastmod: string | null }>()).results ?? [];
        const seenS = new Set<string>();
        const index = [...packedIdx, ...legacyIdx]
          .filter((r): r is { id: string; lastmod: string | null } => r.id != null)
          .filter((r) => !seenS.has(r.id) && !!seenS.add(r.id))
          .sort((a, b) => (b.lastmod ?? '').localeCompare(a.lastmod ?? '')
            || a.id.localeCompare(b.id));
        const total = index.length;
        const batch = index.slice(offset, offset + maxSites);
        const sites: RestorSite[] = [];
        for (const row of batch) {
          const r = await fetchRestorSite(row.id, fetch, baseUrl);
          if (r) sites.push(r.site);
        }
        let overlaps = 0;
        if (sites.length) {
          const plan = fromRestorSites(sites, 'restor:web');
          await putManyIfChanged(env.DB, 'restor-site', sites.map((s) => ({
            id: `rst-${s.id}`,
            obj: { ...s, centroid: restorCentroid(s) },
          })));
          await putManyIfChanged(env.DB, 'plannode',
            plan.nodes.map((n) => ({ id: n.id, obj: n })));
          await put(env.DB, 'plan', 'plan-restor', {
            id: 'plan-restor', source: 'restor:web',
            title: 'Restor — restoration sites', owner: 'restor',
            importedAt: new Date().toISOString(),
            nodeCount: (await listWhere<PlanNode>(env.DB, 'plannode', 'id LIKE ?', 'restor-%')).length,
          });
          // Bounded incremental detection — restor-* peers are skipped
          // same-source anyway, so they're excluded from the pool too.
          const { detected } = await syncDetect(env, plan.nodes,
            { excludePrefix: 'restor-', skipPut: true });
          overlaps = detected.length;
        }
        const next = offset + batch.length;
        const done = next >= total;
        await put(env.DB, 'restor-sync', 'hydrate', { offset: next, done });
        return json({ phase: 'hydrate', hydrated: sites.length,
          attempted: batch.length, offset: next, done, overlaps,
          upstream: restorLastError() || null }, done ? 201 : 202);
      }
      // OpenCollective sync — public GraphQL v2 discovery + orders.
      //   accounts — paged `accounts` search (env OC_SEARCH_TERMS or the
      //     public-goods default), stores `oc-collective` + nodes.
      //   orders   — PAID orders for imported collectives → Donation
      //     entities (settled, settlementRef oc:<orderId>); bounded.
      if (req.method === 'POST' && seg[0] === 'oc' && seg[1] === 'sync') {
        if (!authed(req, env)) return err('unauthorized', 401);
        const body = await req.json().catch(() => ({})) as {
          phase?: 'accounts' | 'orders'; maxPages?: number; maxCollectives?: number;
          searchTerm?: string; reset?: boolean;
        };
        const terms = (env.OC_SEARCH_TERMS ?? 'public goods')
          .split(',').map((t: string) => t.trim()).filter(Boolean);
        if ((body.phase ?? 'accounts') === 'accounts') {
          // Resumable discovery — one search term at a time, paged, with a
          // cursor so a big result set can't blow the call's CPU budget.
          if (body.reset) await del(env.DB, 'oc-sync', 'accounts');
          const prev = await get<{ termIdx?: number; offset?: number; done?: boolean }>(
            env.DB, 'oc-sync', 'accounts');
          if (prev?.done && !body.searchTerm)
            return json({ phase: 'accounts', fetched: 0, done: true,
              note: 'already discovered — post {"reset":true} to re-walk' });
          let termIdx = prev?.termIdx ?? 0;
          let offset = prev?.offset ?? 0;
          const maxPages = Math.min(Math.max(body.maxPages ?? 3, 1), 10);
          let pages = 0, termDone = false;
          const fresh: Parameters<typeof fromOcAccounts>[0] = [];
          while (pages < maxPages && termIdx < terms.length) {
            let r = null;
            for (let a = 0; a < 3 && !r; a++) {   // OC 429s under burst — retry
              r = await fetchOcAccounts(
                { searchTerm: body.searchTerm ?? terms[termIdx]!, limit: 50, offset });
              if (!r) await new Promise((res) => setTimeout(res, 400 * (a + 1)));
            }
            if (!r) break;                       // transient — resume next call
            for (const a of r.accounts) fresh.push(a);
            pages++; offset += r.accounts.length;
            if (!r.accounts.length || offset >= r.totalCount) {
              termDone = true; break;
            }
          }
          if (!pages && !fresh.length)
            return err(`opencollective unreachable — ${ocError() || 'bad payload'}`, 502);
          if (termDone) { termIdx++; offset = 0; }
          const done = termIdx >= terms.length;
          await put(env.DB, 'oc-sync', 'accounts', { termIdx, offset, done });
          if (fresh.length) {
            await putManyIfChanged(env.DB, 'oc-collective', fresh.map((a) => ({
              id: `occ-${a.slug}`, obj: a,
            })));
            const plan = fromOcAccounts(fresh, 'oc:graphql');
            await putManyIfChanged(env.DB, 'plannode',
              plan.nodes.map((n) => ({ id: n.id, obj: n })));
            // Pool excludes existing oc-* nodes — same-source pairs are
            // skipped inside detection; the embedding scorer stays out of
            // sync routes (its table parse alone nears the CPU cap).
            await syncDetect(env, plan.nodes, { excludePrefix: 'oc-', skipPut: true });
          }
          if (done) {
            const count = (await listWhere<PlanNode>(
              env.DB, 'plannode', 'id LIKE ?', 'oc-%')).length;
            await put(env.DB, 'plan', 'plan-opencollective', {
              id: 'plan-opencollective', source: 'oc:graphql',
              title: 'Open Collective — public-goods collectives',
              owner: 'opencollective', importedAt: new Date().toISOString(),
              nodeCount: count,
            });
            await ledgerAppend(env.DB, 'api', 'oc.synced', {
              phase: 'accounts', done: true, nodes: count,
            });
          }
          return json({ phase: 'accounts', fetched: fresh.length,
            termIdx, done }, done ? 201 : 202);
        }
        const maxCollectives = Math.min(Math.max(body.maxCollectives ?? 10, 1), 50);
        const collectives = (await list<{ slug?: string }>(
          env.DB, 'oc-collective')).slice(0, maxCollectives);
        let donations = 0;
        const epoch = new Date(0).toISOString();
        for (const c of collectives) {
          const slug = (c as { slug?: string }).slug ?? '';
          if (!slug) continue;
          // Standing historical round per collective — imported orders are
          // settled donations, never eligible for native matching.
          await put(env.DB, 'funding-round', `round-oc-${slug}`, {
            id: `round-oc-${slug}`, title: `Open Collective — ${slug}`,
            description: `Imported Open Collective orders for /${slug}`,
            sponsorIds: ['opencollective'],
            matchingFund: { amount: 0, currency: 'USD' },
            eligibleNeedIds: [`oc-${slug}-need`],
            opensAt: epoch, closesAt: epoch, state: 'allocated',
            matchingMode: 'lr', conviction: false, acceptedTokens: {},
            endowment: false, chainRef: 'oc:orders',
          });
          let offset = 0;
          for (let pg = 0; pg < 4; pg++) {
            const r = await fetchOcOrders(slug, { limit: 50, offset });
            if (!r || !r.orders.length) break;
            const ents = toOcDonations(r.orders, slug);
            await putManyIfChanged(env.DB, 'donation', ents.map((e) => ({ id: e.id, obj: e })));
            donations += ents.length; offset += r.orders.length;
            if (offset >= r.totalCount) break;
          }
        }
        await ledgerAppend(env.DB, 'api', 'oc.synced', {
          phase: 'orders', collectives: collectives.length, donations,
        });
        return json({ phase: 'orders', collectives: collectives.length, donations }, 201);
      }
      // Regen sync — keyless Cosmos LCD. Classes + projects + batches in
      // a handful of pages; jurisdiction → coarse country centroid.
      if (req.method === 'POST' && seg[0] === 'regen' && seg[1] === 'sync') {
        if (!authed(req, env)) return err('unauthorized', 401);
        const baseUrl = env.REGEN_LCD ?? undefined;
        const [classes, projects, batches] = await Promise.all([
          fetchRegenClasses(fetch, baseUrl),
          fetchRegenProjects(fetch, baseUrl),
          fetchRegenBatches(fetch, baseUrl),
        ]);
        if (!projects)
          return err(`regen lcd unreachable — ${regenLastError() || 'bad payload'}`, 502);
        const plan = fromRegen(projects, classes ?? [], batches ?? [], 'regen:lcd');
        await putPlanMeta(env, plan.id, plan);
        await putManyIfChanged(env.DB, 'regen-project', projects.map((p) => ({
          id: `rg-${p.id}`, obj: p,
        })));
        const { detected, retired } = await syncDetect(env, plan.nodes, { prefix: 'regen-' });
        await ledgerAppend(env.DB, 'api', 'regen.synced', {
          projects: projects.length, classes: classes?.length ?? 0,
          batches: batches?.length ?? 0, nodes: plan.nodes.length,
          overlaps: detected.length, retired,
        });
        return json({ projects: projects.length, classes: classes?.length ?? 0,
          batches: batches?.length ?? 0, nodes: plan.nodes.length,
          overlaps: detected.length, retired }, 201);
      }
      // Bloom Network — public Supabase `locations` table: 57 local Bloom
      // chapters w/ lat/lng, stage, entity_type, needs[]/offers[] (eight-
      // forms-of-capital vocab), embedded projects[] with funding links.
      // The anon key is Bloom's own public client credential; pass it in the
      // request body or bind BLOOM_ANON_KEY.
      if (req.method === 'POST' && seg[0] === 'bloom' && seg[1] === 'sync') {
        if (!authed(req, env)) return err('unauthorized', 401);
        const body = await req.json().catch(() => ({})) as { key?: string };
        const key = body.key ?? env.BLOOM_ANON_KEY;
        if (!key)
          return err('bloom anon key required (body.key or BLOOM_ANON_KEY)', 422);
        const locations = await fetchBloomLocations(
          key, fetch, env.BLOOM_URL ?? undefined);
        if (!locations)
          return err(`bloom unreachable — ${bloomLastError() || 'bad payload'}`, 502);
        const plan = fromBloomLocations(locations, 'bloom:supabase');
        await putPlanMeta(env, plan.id, plan);
        await putManyIfChanged(env.DB, 'bloom-location', locations.map((l) => ({
          id: `blm-${(l.systemname ?? l.slug ?? l.brandname ?? 'x')
            .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`,
          obj: l,
        })));
        const { detected, retired } = await syncDetect(env, plan.nodes, { prefix: 'blm-' });
        await ledgerAppend(env.DB, 'api', 'bloom.synced', {
          locations: locations.length, nodes: plan.nodes.length,
          overlaps: detected.length, retired,
        });
        return json({ locations: locations.length, nodes: plan.nodes.length,
          overlaps: detected.length, retired }, 201);
      }
      // Governance — trust-gated parameter ballots. EigenTrust-standing
      // actors vote quadratically on mechanism parameters.
      if (seg[0] === 'governance') {
        const proposals = await list<GovernanceProposal>(env.DB, 'gov-proposal');
        const ballots = await list<GovernanceBallot>(env.DB, 'gov-ballot');
        const params = await list<GovernanceParam>(env.DB, 'gov-param');
        const govApps = await list<Appreciation>(env.DB, 'appreciation');
        const voters = eligibleVoters(trustEdges(govApps));
        if (req.method === 'GET' && seg.length === 1)
          return json({ proposals, ballots, params,
            governable: GOVERNABLE, eligibleVoters: voters });
        if (req.method === 'POST' && seg[1] === 'proposals') {
          const ct = req.headers.get('content-type') ?? '';
          const b = ct.includes('form')
            ? Object.fromEntries((await req.formData()).entries())
            : await req.json() as Record<string, unknown>;
          const param = String(b.param ?? '');
          if (!GOVERNABLE[param]) return err(`param must be one of ${Object.keys(GOVERNABLE).join(', ')}`, 422);
          const proposer = String(b.proposer ?? '');
          if (!voters.includes(proposer)) return err('proposer needs EigenTrust standing', 403);
          const now = new Date().toISOString();
          const prop = GovernanceProposal.parse({
            id: `gov-${Date.now().toString(36)}`, param,
            title: String(b.title ?? `${param} → ${b.proposedValue}`),
            description: String(b.description ?? ''),
            proposedValue: String(b.proposedValue ?? ''),
            proposer,
            closesAt: String(b.closesAt ?? new Date(Date.now() + 7 * 86_400_000).toISOString()),
            state: 'open', createdAt: now,
            trustEpoch: (await ensureTrustEpoch(env))?.epoch,
          });
          await put(env.DB, 'gov-proposal', prop.id, prop);
          await ledgerAppend(env.DB, proposer, 'governance.proposed', { id: prop.id, param });
          return ct.includes('form')
            ? new Response(null, { status: 303, headers: { location: '/community#decisions' } })
            : json(prop, 201);
        }
        const prop = await get<GovernanceProposal>(env.DB, 'gov-proposal', seg[1] ?? '');
        if (!prop) return err('proposal not found', 404);
        // Pinned epoch → the eligible cohort comes from its committed
        // edges (frozen at proposal), not the graph at vote/tally time.
        const pinnedEdges = prop.trustEpoch != null
          ? await epochEdges(env.DB, prop.trustEpoch) : null;
        if (prop.trustEpoch != null && !pinnedEdges)
          return err('pinned trust epoch data missing', 500);
        const cohort = pinnedEdges ? eligibleVoters(pinnedEdges) : voters;
        if (req.method === 'POST' && seg[2] === 'vote') {
          const ct = req.headers.get('content-type') ?? '';
          const b = ct.includes('form')
            ? Object.fromEntries((await req.formData()).entries())
            : await req.json() as Record<string, unknown>;
          const voter = String(b.voter ?? '');
          if (!cohort.includes(voter)) return err('voter needs EigenTrust standing', 403);
          if (prop.state !== 'open' || Date.parse(prop.closesAt) < Date.now())
            return err('proposal closed', 409);
          const points = Number(b.points ?? 0);
          if (!(points > 0)) return err('positive points required', 422);
          const bal = GovernanceBallot.parse({
            id: `gb-${prop.id}-${voter.toLowerCase().replace(/\W+/g, '-')}`,
            proposalId: prop.id, voter, points,
            support: b.support === true || b.support === 'true',
            at: new Date().toISOString(),
          });
          await put(env.DB, 'gov-ballot', bal.id, bal);
          await ledgerAppend(env.DB, voter, 'governance.voted',
            { proposalId: prop.id, points, support: bal.support });
          return ct.includes('form')
            ? new Response(null, { status: 303, headers: { location: '/community#decisions' } })
            : json(bal, 201);
        }
        if (req.method === 'POST' && seg[2] === 'tally') {
          if (!authed(req, env)) return err('unauthorized', 401);
          const tally = tallyProposal(prop, ballots, cohort);
          const state = tally.passed ? 'passed' : 'rejected';
          await put(env.DB, 'gov-proposal', prop.id, { ...prop, state });
          if (tally.passed) {
            await put(env.DB, 'gov-param', prop.param, GovernanceParam.parse({
              id: prop.param, value: prop.proposedValue,
              setBy: prop.id, updatedAt: new Date().toISOString(),
            }));
          }
          await ledgerAppend(env.DB, 'api', 'governance.tallied', tally);
          return json({ ...tally, state });
        }
      }
      // Dataset releases — admin freezes a store slice into a signed,
      // anchored, optionally-pinned bundle. Public registry at GET.
      if (seg[0] === 'docs.json' && req.method === 'GET') return json(OPENAPI);
      if (seg[0] === 'docs' && req.method === 'GET') {
        if (seg[1] === 'json' || url.searchParams.get('format') === 'json')
          return json(OPENAPI);
        if ((req.headers.get('accept') ?? '').includes('text/html')
            || !(req.headers.get('accept') ?? '').includes('application/json'))
          return page(req, renderDocsPage, OPENAPI.paths, langFrom(url, req.headers.get('cookie')));
        return json(OPENAPI);
      }
      if (seg[0] === 'whitepaper' && req.method === 'GET')
        return page(req, renderWhitepaper, langFrom(url, req.headers.get('cookie')));
      // Every surface on one scrollable page — review mode.
      // Recurring support streams — top-level list; round-scoped view
      // also exists at /rounds/:id/stream.
      if (seg[0] === 'streams' && req.method === 'GET')
        return json(await loadStreams(env));
      // Attestations list — EAS payloads stored for claims/donations.
      if (seg[0] === 'attestations' && req.method === 'GET' && seg.length === 1) {
        const atts = await list<Attestation>(env.DB, 'attestation');
        return json({ attestations: atts });
      }
      if (seg[0] === 'datasets') {
        if (req.method === 'GET' && seg.length === 1)
          return json(await loadDatasets(env));
        if (req.method === 'POST' && seg[2] === 'release') {
          if (!authed(req, env)) return err('unauthorized', 401);
          const name = seg[1] ?? '';
          const spec = DATASET_SOURCES[name];
          if (!spec) return err(`dataset must be one of ${Object.keys(DATASET_SOURCES).join(', ')}`, 404);
          const rows = await list<Record<string, unknown>>(env.DB, spec.kind);
          const bundle = rows.map((r) => JSON.stringify(r)).join('\n') + '\n';
          const bytes = enc(bundle);
          const m = buildManifest([{ name: `${name}.jsonl`, bytes }]);
          const sha = await sha256Hex(bytes);
          const cid = await pinToIpfs(env, name, bytes);
          // keep the bundle itself so the release is servable later
          await put(env.DB, 'dataset-bundle', `${name}-${Date.now().toString(36)}`,
            { name, createdAt: new Date().toISOString(), bundle });
          const rel = DatasetRelease.parse({
            id: `rel-${name}-${Date.now().toString(36)}`,
            name, records: rows.length,
            manifest: m as unknown as Record<string, unknown>, sha256: sha,
            cid, createdAt: new Date().toISOString(),
          });
          await put(env.DB, 'dataset-release', rel.id, rel);
          await ledgerAppend(env.DB, 'api', 'dataset.released',
            { id: rel.id, name, records: rows.length, cid });
          return json(rel, 201);
        }
        // Access grants — verified payment reference → time-boxed grant.
        // Aggregates stay public; this gates only raw/premium feeds.
        if (req.method === 'POST' && seg[2] === 'grants') {
          const b = await req.json() as Record<string, unknown>;
          const grantee = String(b.grantee ?? '');
          const paymentRef = String(b.paymentRef ?? '');
          if (!grantee || !paymentRef) return err('grantee + paymentRef required', 422);
          const days = Math.min(90, Math.max(1, Number(b.days ?? 30)));
          const g = DataAccessGrant.parse({
            id: `dag-${seg[1]}-${grantee.toLowerCase().replace(/\W+/g, '-')}-${Date.now().toString(36)}`,
            dataset: seg[1]!, grantee, paymentRef,
            verified: true,   // chain-verified when a tx-hash lane lands; reference-trusted for now
            expiresAt: new Date(Date.now() + days * 86_400_000).toISOString(),
            createdAt: new Date().toISOString(),
          });
          await put(env.DB, 'data-grant', g.id, g);
          await ledgerAppend(env.DB, grantee, 'dataset.granted', { id: g.id, dataset: g.dataset });
          return json(g, 201);
        }
        if (req.method === 'GET' && seg[2] === 'grants') {
          const grants = (await list<DataAccessGrant>(env.DB, 'data-grant'))
            .filter((g) => g.dataset === seg[1]);
          return json({ grants });
        }
      }
      // Subscriptions — opt in to lifecycle notifications on a target.
      if (seg[0] === 'subscriptions') {
        if (req.method === 'GET')
          return json({ subscriptions: (await list<Subscription & { deletedAt?: string }>
            (env.DB, 'subscription')).filter((s) => !s.deletedAt) });
        if (req.method === 'POST') {
          const b = await req.json() as Record<string, unknown>;
          const sub = Subscription.parse({
            id: `sub-${String(b.actor ?? 'anon').toLowerCase().replace(/\W+/g, '-')}-${Date.now().toString(36)}`,
            actor: b.actor, target: b.target ?? '*',
            events: b.events, channel: b.channel, address: b.address,
            createdAt: new Date().toISOString(),
          });
          await put(env.DB, 'subscription', sub.id, sub);
          await ledgerAppend(env.DB, sub.actor, 'subscription.added', { id: sub.id, target: sub.target });
          return json(sub, 201);
        }
        if (req.method === 'DELETE' && seg[1]) {
          const sub = await get<Subscription>(env.DB, 'subscription', seg[1]);
          if (!sub) return err('subscription not found', 404);
          await put(env.DB, 'subscription', seg[1],
            { ...sub, deletedAt: new Date().toISOString() });
          return json({ ok: true });
        }
      }
      if (seg[0] === 'overlaps') {
        if (req.method === 'GET' && seg.length === 1) {
          let recs = await list<OverlapRecord>(env.DB, 'overlap');
          const status = url.searchParams.get('status');
          if (status) recs = recs.filter((r) => r.status === status);
          return json({ overlaps: recs });
        }
        const rec = await get<OverlapRecord>(env.DB, 'overlap', seg[1] ?? '');
        if (!rec) return err('overlap not found', 404);
        if (req.method === 'GET' && seg.length === 2) return json(rec);
        // Agreeable-shaped export (org.agreeable.agreement namespace —
        // Accord/Concerto model): a coordinated overlap becomes an
        // ingestible agreement artifact — CIRCLE mode, COMMUNITY level,
        // parties from node orgIds, community validations as witnesses.
        if (req.method === 'GET' && seg.length === 3 && seg[2] === 'agreement') {
          const nodes = await list<PlanNode>(env.DB, 'plannode');
          const byId = new Map(nodes.map((n) => [n.id, n]));
          const prop = mergeProposal(rec, nodes);
          const partyIds = [...new Set(rec.nodeIds.flatMap((id) => byId.get(id)?.orgIds ?? []))];
          const parties = [
            ...partyIds.map((o) => ({ userId: o, role: 'party' })),
            ...rec.validations.filter((v) => v.verdict === 'confirm')
              .map((v) => ({ userId: v.actor, role: 'witness' })),
          ];
          const terms = [
            prop.rationale,
            rec.scenario ? `Scenario: ${rec.scenario.choice} (chosen by ${rec.scenario.actor}` +
              `${rec.scenario.rationale ? ` — ${rec.scenario.rationale}` : ''})` : '',
            rec.scenario?.objections ? `Objections on record: ${rec.scenario.objections}` : '',
          ].filter(Boolean).join('\n\n');
          return json({
            $class: 'org.agreeable.agreement.Agreement',
            id: `agr-${rec.id}`,
            mode: 'CIRCLE',
            level: 'COMMUNITY',
            status: rec.status === 'coordinated' ? 'ACTIVE'
              : rec.status === 'confirmed' ? 'PENDING_RATIFICATION' : 'DRAFT',
            title: prop.title,
            content: terms,
            intention: rec.reasoning,
            commitments: rec.scenario?.choice ?? 'coordinate',
            outcomes: rec.resolution
              ? `coordinated action ${rec.resolution.coordinationNodeId ?? ''}`
              : prop.sources.join(' + '),
            witnessStructure: 'community validation — each validator is a witness; appreciations map to attestations',
            parties,
            createdAt: rec.createdAt,
            ratifiedAt: rec.resolution?.at,
            provenance: {
              $class: 'org.springforth.Provenance',
              overlapId: rec.id, kind: rec.kind,
              confidence: rec.confidence,
              evidence: rec.evidence,
              counterEvidence: rec.counterEvidence ?? [],
              validations: rec.validations,
              scenario: rec.scenario ?? null,
            },
          });
        }
        // Community validation — open to named actors (form or JSON);
        // human decision is what unlocks coordination.
        if (req.method === 'POST' && seg[2] === 'validate') {
          let actor: string, verdict: 'confirm' | 'reject', note = '';
          let scenario = '', rationale = '', objections = '';
          const ct = req.headers.get('content-type') ?? '';
          if (ct.includes('form')) {
            const f = await req.formData();
            actor = String(f.get('actor') ?? ''); note = String(f.get('note') ?? '');
            verdict = f.get('verdict') === 'reject' ? 'reject' : 'confirm';
            scenario = String(f.get('scenario') ?? '');
            rationale = String(f.get('rationale') ?? '');
            objections = String(f.get('objections') ?? '');
          } else {
            const b = await req.json() as {
              actor: string; verdict: 'confirm' | 'reject'; note?: string;
              scenario?: string; rationale?: string; objections?: string;
            };
            actor = b.actor; verdict = b.verdict; note = b.note ?? '';
            scenario = b.scenario ?? ''; rationale = b.rationale ?? ''; objections = b.objections ?? '';
          }
          if (!actor) return err('actor required');
          const next = validateOverlap(OverlapRecord.parse(rec), actor, verdict, note);
          // Scenario recording — the coordination path the reviewer chose
          // rides on the same human decision (separate/coordinate/combine).
          if (['separate', 'coordinate', 'combine'].includes(scenario))
            next.scenario = {
              choice: scenario as 'separate' | 'coordinate' | 'combine',
              actor, at: new Date().toISOString(), rationale, objections,
            };
          await put(env.DB, 'overlap', rec.id, next);
          await ledgerAppend(env.DB, actor, `overlap.${verdict}ed`,
            { id: rec.id, status: next.status, scenario: scenario || undefined });
          const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
          return wantsHtml
            ? new Response(null, { status: 303, headers: { location: '/collaborate#overlaps' } })
            : json(next);
        }
        // Confirm → coordinate: materialises the merged proposal as a shared
        // action node in the plan graph; the overlap record carries the
        // resolution (who decided, when, under which scenario).
        if (req.method === 'POST' && seg[2] === 'confirm') {
          if (rec.status !== 'confirmed') return err('overlap must be community-confirmed first', 409);
          let actor = 'api', rationale = '', objections = '';
          let scenario: 'separate' | 'coordinate' | 'combine' = 'coordinate';
          const ct = req.headers.get('content-type') ?? '';
          if (ct.includes('form')) {
            const f = await req.formData();
            actor = String(f.get('actor') ?? 'api');
            const s = String(f.get('scenario') ?? '');
            if (['separate', 'coordinate', 'combine'].includes(s)) scenario = s as typeof scenario;
            rationale = String(f.get('rationale') ?? '');
            objections = String(f.get('objections') ?? '');
          } else {
            const b = (await req.json().catch(() => ({}))) as {
              actor?: string; scenario?: string; rationale?: string; objections?: string };
            actor = b.actor ?? 'api';
            if (['separate', 'coordinate', 'combine'].includes(b.scenario ?? ''))
              scenario = b.scenario as typeof scenario;
            rationale = b.rationale ?? ''; objections = b.objections ?? '';
          }
          const nodes = await list<PlanNode>(env.DB, 'plannode');
          const prop = mergeProposal(rec, nodes);
          const byId = new Map(nodes.map((n) => [n.id, n]));
          const isComplement = rec.kind === 'complement';
          const orgs = [...new Set(rec.nodeIds.flatMap((id) => byId.get(id)?.orgIds ?? []))];
          // The coordinated proposal becomes a real action node — visible on
          // /outcomes, oracle-eligible when it carries h3, overlap-detectable
          // against future imports.
          const coordNodeId = `coord-${rec.id}`;
          const firstNode = byId.get(rec.nodeIds[0]!);
          const coordNode = PlanNode.parse({
            id: coordNodeId,
            kind: 'action',
            label: isComplement ? `Fulfil: ${prop.title}` : prop.title,
            canonical: canonicalize(prop.title),
            source: `coordination:${rec.id}`,
            orgIds: orgs,
            placeId: firstNode?.placeId,
            h3: firstNode?.h3,
            description: prop.rationale,
            budget: prop.combinedBudget || undefined,
            tags: ['coordinated', ...(isComplement ? ['complement'] : [])],
            timeframe: {},
          });
          await put(env.DB, 'plannode', coordNodeId, coordNode);
          const resolved: OverlapRecord = {
            ...rec, status: 'coordinated',
            scenario: { choice: scenario, actor, at: new Date().toISOString(), rationale, objections },
            resolution: { coordinationNodeId: coordNodeId, decidedBy: actor, at: new Date().toISOString() },
          };
          await put(env.DB, 'overlap', rec.id, resolved);
          await ledgerAppend(env.DB, actor,
            isComplement ? 'commitment.presented' : 'overlap.coordinated',
            { id: rec.id, coordinationNodeId: coordNodeId });
          await sweepPossibilities(env, actor);  // a required need may have just tipped quorum
          const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
          return wantsHtml
            ? new Response(null, { status: 303, headers: { location: `/collaborate?node=${encodeURIComponent(coordNodeId)}#overlaps` } })
            : json(resolved, 201);
        }
      }
      // Commitments — offer and need nodes in the graph. Needs include
      // action nodes the resolver promotes via need-verbs (inferred flag
      // distinguishes them from declared needs).
      // offersMatched = "resources rallied" per need — confirmed/coordinated
      // complement count; a need with offersMatched>0 already mobilised
      // community resources.
      // Filters: ?role=offer|need  ?org=<substring of orgIds>  ?unmet=1
      // (needs with zero confirmed matches).
      if (req.method === 'GET' && seg[0] === 'commitments')
        return json(await loadCommitments(env, url.searchParams));
      // Agent — NL query over the coordination graph; cited, read-only.
      if (seg[0] === 'agent') {
        const q = req.method === 'POST'
          ? String(((await req.json().catch(() => ({}))) as { q?: unknown }).q ?? '')
          : url.searchParams.get('q') ?? '';
        if (!q) return err('q required');
        const nodes = await list<PlanNode>(env.DB, 'plannode');
        const recs = await list<OverlapRecord>(env.DB, 'overlap');
        const [poss, parts, apps, credits] = await Promise.all([
          list<Possibility>(env.DB, 'possibility'), list<Participation>(env.DB, 'participation'),
          list<Appreciation>(env.DB, 'appreciation'),
          list<AssuranceCredit>(env.DB, 'assurance-credit'),
        ]);
        const edges = trustEdges(apps);
        const vec = eigenTrust(edges);
        const vecMean = Object.values(vec).length
          ? Object.values(vec).reduce((a, b) => a + b, 0) / Object.values(vec).length : 0;
        const earnedMap = earnedRecognition(edges, credits);
        const out = agentAnswer(q, {
          nodes, overlaps: recs,
          signals: await list<Signal>(env.DB, 'signal'),
          possibilities: poss.map((p) => {
            const mine = parts.filter((x) => x.possibilityId === p.id && countsForQuorum(x));
            const q = quorumMet(p, nodes, recs, mine.length);
            return { id: p.id, title: p.title, status: effectiveStatus(p),
              deadline: p.deadline, participants: mine.length,
              minParticipants: p.minParticipants, requiredMet: q.requiredMet, required: q.required,
              report: p.report };
          }),
          trust: edges,
          standing: [...new Set([...Object.keys(earnedMap),
            ...edges.flatMap((e) => [e.from, e.to])])].map((id) => ({
            id, earned: earnedMap[id] ?? 0,
            trustScore: vecMean > 0 ? +((vec[id] ?? 0) / vecMean).toFixed(4) : 0,
            assuranceCredits: credits.filter((c) => c.actor === id).length,
          })),
        });
        await ledgerAppend(env.DB, 'agent', 'agent.query', { q: q.slice(0, 200), intent: out.intent });
        return json(out);
      }
      // Signals — public intent: a named actor signs support/interest/
      // concern on a node. Cheap legibility; open intake (named actor is
      // the auth), ledger-audited.
      if (seg[0] === 'signals') {
        if (req.method === 'POST' && seg.length === 1) {
          const ct = req.headers.get('content-type') ?? '';
          const b = ct.includes('form')
            ? Object.fromEntries((await req.formData()).entries())
            : await req.json() as Record<string, unknown>;
          if (b.website) return json({ ok: true }, 201); // honeypot
          const signal = Signal.parse({
            id: `sig-${String(b.actor ?? '').toLowerCase().replace(/\W+/g, '-')}-${String(b.targetId ?? '')}`,
            actor: b.actor, targetId: b.targetId, targetKind: 'node',
            intent: b.intent ?? 'support', note: String(b.note ?? '').slice(0, 500),
            at: new Date().toISOString(),
          });
          await put(env.DB, 'signal', signal.id, signal);
          await ledgerAppend(env.DB, signal.actor, 'signal.declared',
            { id: signal.id, targetId: signal.targetId, intent: signal.intent });
          const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
          return wantsHtml
            ? new Response(null, { status: 303, headers: { location: '/collaborate#overlaps' } })
            : json(signal, 201);
        }
        if (req.method === 'GET') {
          let sigs = await list<Signal>(env.DB, 'signal');
          const target = url.searchParams.get('target');
          if (target) sigs = sigs.filter((s) => s.targetId === target);
          return json({ signals: sigs });
        }
      }
      if (seg[0] === 'possibilities') {
        if (req.method === 'POST' && seg.length === 1) {
          const ct = req.headers.get('content-type') ?? '';
          const b = ct.includes('form')
            ? Object.fromEntries((await req.formData()).entries())
            : await req.json() as Record<string, unknown>;
          if (b.website) return json({ ok: true }, 201); // honeypot
          const iso = new Date().toISOString();
          const pid = `poss-${String(b.title ?? '').toLowerCase().replace(/\W+/g, '-').replace(/^-|-$/g, '').slice(0, 40)}-${Date.now().toString(36)}`;
          // Design brief — JSON accepts a nested `brief` object; the
          // form posts flat problem/purpose/boundaries/resources fields.
          // Every field is attributed to the declarer at declare time.
          const briefSrc = (b.brief ?? {}) as Record<string, unknown>;
          const bf = (k: string) => {
            const v = typeof briefSrc[k] === 'string' ? briefSrc[k] : b[k];
            const text = String(v ?? '').slice(0, 1000).trim();
            return text ? { text, by: String(b.declarerId ?? b.actor ?? ''), at: iso } : undefined;
          };
          const brief = {
            problem: bf('problem'), purpose: bf('purpose'),
            boundaries: bf('boundaries'), resources: bf('resources'),
          };
          const p = Possibility.parse({
            id: pid, title: b.title, description: String(b.description ?? ''),
            declarerId: String(b.declarerId ?? b.actor ?? ''),
            place: b.place, timeStart: normDate(b.timeStart), timeEnd: normDate(b.timeEnd),
            // Date inputs post YYYY-MM-DD or '' — normalize to full ISO
            // or undefined before the schema's datetime() check.
            deadline: normDate(b.deadline),
            minParticipants: Number(b.minParticipants ?? 0),
            // Organizer's last viable switch date — the sweep fires one
            // at-risk notice if quorum is still unmet past it.
            fallbackDeadline: normDate(b.fallbackDeadline),
            demo: b.demo === true ? true : undefined,
            ...(Object.values(brief).some(Boolean) ? { brief } : {}),
            maxParticipants: b.maxParticipants ? Number(b.maxParticipants) : undefined,
            householdsProtected: b.householdsProtected ? Number(b.householdsProtected) : undefined,
            // Optional geo: explicit h3 wins, else lat/lon → cell, else the
            // gazetteer resolves the free-text place at render time.
            h3: typeof b.h3 === 'string' && isValidCell(b.h3) ? b.h3
              : (b.lat != null && b.lon != null && isFinite(Number(b.lat)) && isFinite(Number(b.lon)))
                ? latLngToCell(Number(b.lat), Number(b.lon), 5) : undefined,
            context: b.context,
            // Validation-design fields (staggered-rollout arms) — only
            // accepted when they match the schema enums; anything else
            // is dropped rather than stored as free text.
            cohort: typeof b.cohort === 'string' ? b.cohort.slice(0, 80) : undefined,
            arm: ['baseline', 'platform', 'delayed'].includes(String(b.arm))
              ? b.arm as 'baseline' | 'platform' | 'delayed' : undefined,
            facilitation: ['full', 'minimal'].includes(String(b.facilitation))
              ? b.facilitation as 'full' | 'minimal' : undefined,
            status: 'active', createdAt: iso,
          });
          await put(env.DB, 'possibility', p.id, p);
          // Composite declaration: needs become need-nodes (`required`
          // defaults true — blocking for quorum), bringing becomes offers.
          const mk = (t: string, i: number, kind: 'need' | 'offer' | 'action') =>
            `${pid}-${kind}-${i}-${t.toLowerCase().replace(/\W+/g, '-').slice(0, 24)}`;
          const needs = (Array.isArray(b.needs) ? b.needs : []) as Record<string, unknown>[];
          const bringing = (Array.isArray(b.bringing) ? b.bringing : []) as Record<string, unknown>[];
          for (const [i, n] of needs.entries()) {
            const node = PlanNode.parse({
              id: mk(String(n.title ?? 'need'), i, 'need'), kind: 'need',
              label: String(n.title ?? 'need'), canonical: canonicalize(String(n.title ?? 'need')),
              source: `possibility:${pid}`, possibilityId: pid,
              required: n.required !== false && n.required !== 'false',
              h3: typeof n.h3 === 'string' && isValidCell(n.h3) ? n.h3 : undefined,
              category: n.category, flaggedBy: p.declarerId,
              orgIds: [p.declarerId], placeId: p.place,
              terms: n.terms, capital: n.capital, description: String(n.description ?? ''),
              budget: n.budget != null ? Number(n.budget) : undefined,
              budgetCurrency: n.budgetCurrency ?? n.currency,
              tags: ['possibility'], timeframe: { to: p.deadline },
            });
            await put(env.DB, 'plannode', node.id, node);
          }
          for (const [i, o] of bringing.entries()) {
            const node = PlanNode.parse({
              id: mk(String(o.title ?? 'offer'), i, 'offer'), kind: 'offer',
              label: String(o.title ?? 'offer'), canonical: canonicalize(String(o.title ?? 'offer')),
              source: `possibility:${pid}`, possibilityId: pid,
              orgIds: [p.declarerId], placeId: p.place,
              terms: o.terms, capital: o.capital, description: String(o.description ?? ''),
              budget: o.budget != null ? Number(o.budget) : undefined,
              budgetCurrency: o.budgetCurrency ?? o.currency,
              tags: ['possibility', 'bringing'], timeframe: { from: iso },
            });
            await put(env.DB, 'plannode', node.id, node);
          }
          // Declared actions the card commits to — h3-located ones become
          // hourly oracle targets (the UK flood-response lane).
          const actions = (Array.isArray(b.actions) ? b.actions : []) as Record<string, unknown>[];
          for (const [i, a] of actions.entries()) {
            const node = PlanNode.parse({
              id: mk(String(a.title ?? 'action'), i, 'action'), kind: 'action',
              label: String(a.title ?? 'action'), canonical: canonicalize(String(a.title ?? 'action')),
              source: `possibility:${pid}`, possibilityId: pid,
              h3: typeof a.h3 === 'string' && isValidCell(a.h3) ? a.h3 : undefined,
              orgIds: [p.declarerId], placeId: p.place,
              description: String(a.description ?? ''),
              tags: ['possibility'], timeframe: { to: p.deadline },
            });
            await put(env.DB, 'plannode', node.id, node);
          }
          await ledgerAppend(env.DB, p.declarerId, 'possibility.declared',
            { id: pid, needs: needs.length, bringing: bringing.length });
          const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
          return wantsHtml
            ? new Response(null, { status: 303, headers: { location: `/possibilities#${pid}` } })
            : json(p, 201);
        }
        if (req.method === 'GET' && seg.length === 1) {
          // Card-scoped plannodes only — every consumer on this path
          // (quorumMet, scoreCard, needs/bringing, resolvePlace,
          // loadCardConnections) filters by possibilityId anyway; parsing
          // all ~1k imported plan nodes per request trips the CPU limit.
          const [possBefore, nodes, recs, parts, apps, passes, interests, referrals, { dons, matchByNeed }] = await Promise.all([
            list<Possibility>(env.DB, 'possibility'),
            listWhere<PlanNode>(env.DB, 'plannode', "json_extract(json,'$.possibilityId') IS NOT NULL"),
            list<OverlapRecord>(env.DB, 'overlap'), list<Participation>(env.DB, 'participation'),
            list<Appreciation>(env.DB, 'appreciation'), list<Pass>(env.DB, 'pass'),
            list<Interest>(env.DB, 'interest'), list<Referral>(env.DB, 'referral'),
            fundingMaps(env),
          ]);
          // Sweep with the same snapshot (it only mutates possibility
          // statuses/credits/pledges) — then re-read just that small table.
          // Fail-open under write-quota outage: the page renders pre-sweep
          // state rather than erroring on a status transition write.
          await sweepPossibilities(env, 'system',
            { poss: possBefore, nodes, recs, parts }).catch(() => undefined);
          const poss = await list<Possibility>(env.DB, 'possibility');
          const possByNeed = new Map(nodes.filter((n) => n.kind === 'need')
            .map((n) => [n.id, n.possibilityId]));
          const edges = trustEdges(apps);
          const viewer = url.searchParams.get('actor') ?? undefined;
          // ?for=<actor> — interest feed: possibilities the actor joined or
          // recorded interest in, so post-engagement progress is one tap away.
          const forActor = url.searchParams.get('for') ?? undefined;
          const scoped = forActor
            ? poss.filter((p) =>
                parts.some((x) => x.possibilityId === p.id && x.actor === forActor)
                || interests.some((i) => i.possibilityId === p.id && i.actor === forActor))
            : poss;
          const now = Date.now();
          const coordinated = new Set(recs
            .filter((o) => o.kind === 'complement' && (o.status === 'confirmed' || o.status === 'coordinated'))
            .map((o) => o.nodeIds[0]));
          const live = ['active', 'quorum', 'draft'];
          // EigenTrust power-iteration is viewer-scoped, not card-scoped —
          // compute once for the whole deck instead of once per card.
          const vec = eigenTrust(edges, { seed: viewer });
          // Identity gradation: participant names hidden until critical mass
          // (cover ≥0.5 or quorum) — counts always public, per the GDD deck.
          const cards = viewerDeck(scoped, passes, viewer).map((p) => {
            const status = effectiveStatus(p, now);
            const myParts = parts.filter((x) => x.possibilityId === p.id && countsForQuorum(x));
            const q = quorumMet(p, nodes, recs, myParts.length);
            const s = scoreCard(p, { nodes, overlaps: recs, participants: parts, edges, viewer, now, vec });
            const revealed = identitiesRevealed(p, s.cover, status);
            return {
              ...p, status, score: s.score, scoring: s, tipping: s.tipping,
              participantCount: myParts.length,
              participants: revealed
                ? myParts.map((x) => ({ actor: x.actor, bringingNodeId: x.bringingNodeId }))
                : undefined,
              needs: nodes.filter((n) => n.possibilityId === p.id && n.kind === 'need')
                .map((n) => ({ ...n, met: coordinated.has(n.id) })),
              bringing: nodes.filter((n) => n.possibilityId === p.id && n.kind === 'offer'),
              quorum: q,
              value: valueCoordinated({
                hours: myParts.map((x) => x.hours ?? 0).filter((h) => h > 0),
                donations: dons.filter((d) => possByNeed.get(d.needNodeId) === p.id)
                  .map((d) => ({ amount: d.amount, currency: d.currency })),
                matched: [...matchByNeed.values()].filter((m) => possByNeed.get(m.needNodeId) === p.id)
                  .map((m) => ({ amount: m.amount, currency: m.currency })),
                inKind: nodes.filter((n) => n.possibilityId === p.id && n.kind === 'offer' && n.budget != null)
                  .map((n) => ({ amount: n.budget!, currency: n.budgetCurrency ?? (GB_PLACE.test(p.place ?? '') ? 'GBP' : 'USD') })),
                needsCost: nodes.filter((n) => n.possibilityId === p.id && n.kind === 'need' && n.budget != null)
                  .map((n) => ({ amount: n.budget!, currency: n.budgetCurrency ?? (GB_PLACE.test(p.place ?? '') ? 'GBP' : 'USD') })),
                householdsProtected: p.householdsProtected,
                benchmark: GB_PLACE.test(p.place ?? '') ? VOLUNTEER_GB : undefined,
              }),
            };
          }).sort((a, b) =>
            (live.includes(a.status) ? 0 : 1) - (live.includes(b.status) ? 0 : 1)
            || b.score - a.score);
          // Exposure — first-view reach records for the OIR metric.
          // Entity-only writes (idempotent ids, never ledger events):
          // reach telemetry must not move the head and force rebuilds.
          // Attribution is self-asserted — `?actor=` is a claim, like
          // every actor-param write on this surface.
          if (viewer && ctx) {
            const at = new Date().toISOString();
            const san = viewer.toLowerCase().replace(/\W+/g, '-');
            ctx.waitUntil(Promise.all(cards.map((c) =>
              putIfAbsent(env.DB, 'exposure', `exposure-${c.id}-${san}`,
                Exposure.parse({
                  id: `exposure-${c.id}-${san}`, possibilityId: c.id,
                  actor: viewer, at,
                })),
            )).catch((e) => console.error('exposure write failed', e)));
          }
          if (url.searchParams.get('format') === 'json') return json({ possibilities: cards });
          const connections = await loadCardConnections(env, cards,
            { nodes, recs, dons, apps, interests });
          // Viewer-personalized reason data — counts only, no name reveal.
          const me = viewer ?? forActor;
          if (me) {
            const recognized = new Set(edges.filter((e) => e.from === me && e.mutual > 0).map((e) => e.to));
            const myPlaces = new Set(scoped.filter((p) =>
              parts.some((x) => x.possibilityId === p.id && x.actor === me))
              .map((p) => p.place?.toLowerCase()).filter(Boolean));
            for (const c of cards) {
              const mine = parts.filter((x) => x.possibilityId === c.id && countsForQuorum(x));
              const myJoin = mine.find((x) => x.actor === me);
              const myInterest = interests.find((i) => i.possibilityId === c.id && i.actor === me);
              // Since-engagement markers: compare the card's audit trail
              // against the viewer's earliest signal (join or interest).
              const engagedAt = [myJoin?.at, myInterest?.at].filter(Boolean).sort()[0];
              const fresh = engagedAt
                ? (connections[c.id]?.trail ?? []).filter((e) => e.at > engagedAt
                    && e.kind !== 'possibility.passed' && e.kind !== 'possibility.interested')
                : [];
              connections[c.id]!.personal = {
                joined: !!myJoin,
                interested: !!myInterest,
                recognized: mine.filter((x) => recognized.has(x.actor)).length,
                near: !myJoin && c.place && myPlaces.has(c.place.toLowerCase()) ? c.place : undefined,
                newSince: fresh.length,
                lastEvent: fresh.length ? fresh[fresh.length - 1]!.kind : undefined,
                referred: referrals.find((r) => r.possibilityId === c.id
                  && r.toActor === me)?.fromActor,
              };
              // "Do I know a nerd" — mutual-recognition peers holding an
              // offer the complement matcher already paired with one of
              // this card's open needs. Suggestions only ever expose
              // public offer nodes + the viewer's own trust edges.
              const openNeedIds = new Set(c.needs.filter((n) => !n.met).map((n) => n.id));
              const sug = recs.filter((o) => o.kind === 'complement'
                  && o.status !== 'rejected' && openNeedIds.has(o.nodeIds[0]))
                .flatMap((o) => {
                  const offer = nodes.find((n) => n.id === o.nodeIds[1]);
                  const need = c.needs.find((n) => n.id === o.nodeIds[0]);
                  return (offer?.orgIds ?? [])
                    .filter((a) => recognized.has(a) && a !== me)
                    .map((a) => ({ actor: a, offer: offer!.label, need: need?.label ?? '' }));
                }).slice(0, 3);
              if (sug.length) connections[c.id]!.suggest = sug;
            }
          }
          return page(req, renderPossibilitiesPage, cards, edges, viewer ?? forActor, {
            status: url.searchParams.get('status') ?? '',
            lang: langFrom(url, req.headers.get('cookie')),
            connections,
            mine: !!forActor,
          });
        }
        const p = await get<Possibility>(env.DB, 'possibility', seg[1] ?? '');
        if (!p) return err('possibility not found', 404);
        if (req.method === 'GET' && seg.length === 2) {
          const parts = await list<Participation>(env.DB, 'participation');
          const apps = (await list<Appreciation>(env.DB, 'appreciation'))
            .filter((a) => a.possibilityId === p.id);
          const nodes = (await list<PlanNode>(env.DB, 'plannode')).filter((n) => n.possibilityId === p.id);
          const recs = await list<OverlapRecord>(env.DB, 'overlap');
          const status = effectiveStatus(p);
          const mine = parts.filter((x) => x.possibilityId === p.id && countsForQuorum(x));
          const s = scoreCard(p, {
            nodes, overlaps: recs, participants: parts,
            edges: trustEdges(apps), now: Date.now(),
          });
          const revealed = identitiesRevealed(p, s.cover, status);
          const [questions, decisions, referrals, tests] = await Promise.all([
            list<Question>(env.DB, 'question'),
            list<CouncilDecision>(env.DB, 'decision'),
            list<Referral>(env.DB, 'referral'),
            list<TestCard>(env.DB, 'test'),
          ]);
          return json({
            ...p, status,
            participantCount: mine.length,
            participants: revealed
              ? mine.map((x) => ({ actor: x.actor, bringingNodeId: x.bringingNodeId }))
              : undefined,
            appreciations: apps, nodes,
            questions: questions.filter((q) => q.possibilityId === p.id),
            decisions: decisions.filter((d) => d.possibilityId === p.id),
            tests: tests.filter((tc) => tc.possibilityId === p.id),
            // Referral identities follow the same gradation as
            // participants — the count is always public.
            referralCount: referrals.filter((r) => r.possibilityId === p.id).length,
            referrals: revealed
              ? referrals.filter((r) => r.possibilityId === p.id)
              : undefined,
          });
        }
        // "I'm coming" (+ optional "I'm bringing X" — an offer node on the card)
        if (req.method === 'POST' && seg[2] === 'join') {
          const ct = req.headers.get('content-type') ?? '';
          const b = ct.includes('form')
            ? Object.fromEntries((await req.formData()).entries())
            : await req.json() as Record<string, unknown>;
          const actor = String(b.actor ?? '');
          if (!actor) return err('actor required');
          const partId = `part-${p.id}-${actor.toLowerCase().replace(/\W+/g, '-')}`;
          const existing = await get<Participation>(env.DB, 'participation', partId);
          const rejoinable = ['active', 'draft', 'quorum'].includes(effectiveStatus(p));
          if (existing?.withdrewAt && rejoinable) {
            // Rejoin after withdrawing — clear the marker, recount toward
            // quorum, and let the sweep fire the quorum transition again.
            const re = { ...existing, withdrewAt: undefined };
            await put(env.DB, 'participation', partId, re);
            await ledgerAppend(env.DB, actor, 'possibility.joined', { id: p.id, rejoin: true });
            await sweepPossibilities(env, actor);
            const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
            return wantsHtml
              ? new Response(null, { status: 303, headers: { location: '/possibilities' } })
              : json(re, 200);
          }
          if (existing && !existing.withdrewAt)
            return err('already joined', 409);
          if (effectiveStatus(p) !== 'active' && effectiveStatus(p) !== 'draft')
            return err(`possibility is ${effectiveStatus(p)}`, 409);
          if (p.maxParticipants) {
            const count = (await list<Participation>(env.DB, 'participation'))
              .filter((x) => x.possibilityId === p.id && countsForQuorum(x)).length;
            if (count >= p.maxParticipants) return err('possibility is full', 409);
          }
          const iso = new Date().toISOString();
          let bringingNodeId: string | undefined;
          if (b.bringing) {
            bringingNodeId = `${p.id}-offer-${actor.toLowerCase().replace(/\W+/g, '-')}-${Date.now().toString(36)}`;
            await put(env.DB, 'plannode', bringingNodeId, PlanNode.parse({
              id: bringingNodeId, kind: 'offer', label: String(b.bringing),
              canonical: canonicalize(String(b.bringing)), source: `possibility:${p.id}`,
              possibilityId: p.id, orgIds: [actor], placeId: p.place,
              tags: ['possibility', 'bringing'], timeframe: { from: iso },
            }));
          }
          const part = Participation.parse({
            id: partId,
            possibilityId: p.id, actor, bringingNodeId, at: iso,
            hours: b.hours ? Number(b.hours) : undefined,
          });
          await put(env.DB, 'participation', part.id, part);
          await ledgerAppend(env.DB, actor, 'possibility.joined', { id: p.id, bringingNodeId });
          await sweepPossibilities(env, actor);   // quorum may have just tipped
          const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
          return wantsHtml
            ? new Response(null, { status: 303, headers: { location: '/possibilities' } })
            : json(part, 201);
        }
        // Leave — withdraws a participation without deleting it (the
        // ledger keeps the audit trail). Post-quorum withdrawals mark the
        // card readiness-lost at the next sweep; the participation can be
        // rejoined while the card is still rejoinable.
        if (req.method === 'POST' && seg[2] === 'leave') {
          const ct = req.headers.get('content-type') ?? '';
          const b = ct.includes('form')
            ? Object.fromEntries((await req.formData()).entries())
            : await req.json() as Record<string, unknown>;
          const actor = String(b.actor ?? '');
          if (!actor) return err('actor required');
          const partId = `part-${p.id}-${actor.toLowerCase().replace(/\W+/g, '-')}`;
          const part = await get<Participation>(env.DB, 'participation', partId);
          if (!part || part.withdrewAt) return err('not a participant', 404);
          const iso = new Date().toISOString();
          const next = { ...part, withdrewAt: iso, withdrawReason: String(b.reason ?? '') || undefined };
          await put(env.DB, 'participation', partId, next);
          await ledgerAppend(env.DB, actor, 'possibility.left',
            { id: p.id, reason: next.withdrawReason });
          await sweepPossibilities(env, actor);   // may flag readiness-lost
          const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
          return wantsHtml
            ? new Response(null, { status: 303, headers: { location: '/possibilities' } })
            : json(next);
        }
        // Verified-context refresh — pulls live open datasets (endorsed
        // hackathon sources) and merges them onto the card. Context is
        // enrichment only — it never affects quorum.
        if (req.method === 'POST' && seg[2] === 'context' && seg[3] === 'refresh') {
          const b = await req.json().catch(() => ({})) as Record<string, unknown>;
          let loc: GeoLoc | null = (b.lat != null && b.lon != null)
            ? { lat: Number(b.lat), lon: Number(b.lon) } : null;
          if (!loc) {
            const nodes = (await list<PlanNode>(env.DB, 'plannode'))
              .filter((n) => n.possibilityId === p.id && n.h3);
            loc = nodes.length ? locFor(nodes[0]!) : null;
          }
          if (!loc) return err('no lat/lon and no h3-located need node on this card', 400);
          const datasets = await placeContext(loc, {
            placeName: p.place, entityName: typeof b.entityName === 'string' ? b.entityName : undefined,
            companiesHouseKey: env.COMPANIES_HOUSE_KEY,
          });
          const existing = (p.context?.datasets ?? [])
            .filter((d) => !datasets.some((n) => n.name === d.name));
          const merged = [...existing, ...datasets].slice(-40);
          const updated = Possibility.parse({ ...p, context: { datasets: merged } });
          await put(env.DB, 'possibility', p.id, updated);
          await ledgerAppend(env.DB, 'system', 'context.refreshed',
            { id: p.id, added: datasets.length, lat: loc.lat, lon: loc.lon });
          return json({ id: p.id, added: datasets.length, datasets });
        }
        // Post-event appreciation round — pairwise, ledger-audited.
        if (req.method === 'POST' && seg[2] === 'appreciate') {
          const ct = req.headers.get('content-type') ?? '';
          const b = ct.includes('form')
            ? Object.fromEntries((await req.formData()).entries())
            : await req.json() as Record<string, unknown>;
          const from = String(b.from ?? b.actor ?? ''), to = String(b.to ?? '');
          if (!from || !to) return err('from and to required');
          if (from === to) return err('self-appreciation does not count');
          const ap = Appreciation.parse({
            id: `app-${from.toLowerCase().replace(/\W+/g, '-')}-${to.toLowerCase().replace(/\W+/g, '-')}-${Date.now().toString(36)}`,
            fromActor: from, toActor: to, possibilityId: p.id,
            note: String(b.note ?? '').slice(0, 300), at: new Date().toISOString(),
          });
          await put(env.DB, 'appreciation', ap.id, ap);
          await ledgerAppend(env.DB, from, 'possibility.appreciated', { id: p.id, to });
          // Trust-epoch checkpoint — mints only when inputs/params moved
          // and the seq gap allows; failure never blocks the write.
          await maybeTrustCheckpoint(env)
            .catch((e) => console.error('trust checkpoint failed', e));
          const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
          return wantsHtml
            ? new Response(null, { status: 303, headers: { location: '/possibilities' } })
            : json(ap, 201);
        }
        // Swipe-left — a logged pass. Excluded from the actor's deck;
        // never rendered publicly (demand-shape data, not shame).
        if (req.method === 'POST' && seg[2] === 'pass') {
          const ct = req.headers.get('content-type') ?? '';
          const b = ct.includes('form')
            ? Object.fromEntries((await req.formData()).entries())
            : await req.json() as Record<string, unknown>;
          const actor = String(b.actor ?? '');
          if (!actor) return err('actor required');
          const pass = Pass.parse({
            id: `pass-${p.id}-${actor.toLowerCase().replace(/\W+/g, '-')}`,
            possibilityId: p.id, actor, at: new Date().toISOString(),
          });
          await ledgerAppendWith(env.DB,
            [{ kind: 'pass', id: pass.id, obj: pass }],
            { actor, kind: 'possibility.passed', payload: { id: p.id }, at: pass.at });
          const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
          return wantsHtml
            ? new Response(null, { status: 303, headers: { location: safeNext(b.next, '/possibilities') } })
            : json(pass, 201);
        }
        // Swipe-right — a logged "I'm interested". The warm signal short
        // of joining: feeds the actor's interest feed and the card's
        // public interest count (identity stays graded like participants).
        if (req.method === 'POST' && seg[2] === 'interest') {
          const ct = req.headers.get('content-type') ?? '';
          const b = ct.includes('form')
            ? Object.fromEntries((await req.formData()).entries())
            : await req.json() as Record<string, unknown>;
          const actor = String(b.actor ?? '');
          if (!actor) return err('actor required');
          const lvl = Number(b.level);
          const interest = Interest.parse({
            id: `interest-${p.id}-${actor.toLowerCase().replace(/\W+/g, '-')}`,
            possibilityId: p.id, actor,
            // "How juiced" — optional intensity 1–3; out-of-range input
            // degrades to a plain interest rather than a 500.
            level: Number.isInteger(lvl) && lvl >= 1 && lvl <= 3 ? lvl : undefined,
            at: new Date().toISOString(),
          });
          await ledgerAppendWith(env.DB,
            [{ kind: 'interest', id: interest.id, obj: interest }],
            { actor, kind: 'possibility.interested', payload: { id: p.id }, at: interest.at });
          const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
          return wantsHtml
            ? new Response(null, { status: 303, headers: { location: safeNext(b.next, `/possibilities?actor=${encodeURIComponent(actor)}#${p.id}`) } })
            : json(interest, 201);
        }
        // Escalation step — a participant flags a NEW need on the card.
        // Flagged needs are always nice-to-have; `required` is the
        // declarer's call alone.
        if (req.method === 'POST' && seg[2] === 'need') {
          const ct = req.headers.get('content-type') ?? '';
          const b = ct.includes('form')
            ? Object.fromEntries((await req.formData()).entries())
            : await req.json() as Record<string, unknown>;
          const actor = String(b.actor ?? ''), title = String(b.title ?? b.need ?? '');
          if (!actor || !title) return err('actor and title required');
          if (effectiveStatus(p) === 'expired')
            return err('possibility is expired', 409);
          const node = PlanNode.parse({
            id: `${p.id}-need-${title.toLowerCase().replace(/\W+/g, '-').slice(0, 24)}-${Date.now().toString(36)}`,
            kind: 'need', label: title, canonical: canonicalize(title),
            source: `possibility:${p.id}`, possibilityId: p.id,
            required: false, flaggedBy: actor, category: b.category,
            orgIds: [actor], placeId: p.place, terms: b.terms,
            description: String(b.description ?? ''),
            tags: ['possibility', 'flagged'], timeframe: { to: p.deadline },
          });
          await put(env.DB, 'plannode', node.id, node);
          await ledgerAppend(env.DB, actor, 'possibility.need_flagged', { id: p.id, nodeId: node.id });
          const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
          return wantsHtml
            ? new Response(null, { status: 303, headers: { location: '/possibilities' } })
            : json(node, 201);
        }
        // Ask — the engaged-curiosity layer: index the uncertainty before
        // it hardens. Any actor asks; open questions never block quorum,
        // but they mark what the card hasn't figured out yet.
        if (req.method === 'POST' && seg[2] === 'question' && seg.length === 3) {
          const ct = req.headers.get('content-type') ?? '';
          const b = ct.includes('form')
            ? Object.fromEntries((await req.formData()).entries())
            : await req.json() as Record<string, unknown>;
          const actor = String(b.actor ?? ''), text = String(b.text ?? b.question ?? '').slice(0, 300).trim();
          if (!actor || !text) return err('actor and text required');
          if (effectiveStatus(p) === 'expired')
            return err('possibility is expired', 409);
          const q = Question.parse({
            id: `q-${p.id}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            possibilityId: p.id, actor, text, at: new Date().toISOString(),
          });
          await ledgerAppendWith(env.DB,
            [{ kind: 'question', id: q.id, obj: q }],
            { actor, kind: 'possibility.question_asked',
              payload: { id: p.id, questionId: q.id }, at: q.at });
          const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
          return wantsHtml
            ? new Response(null, { status: 303, headers: { location: `/possibilities#${p.id}` } })
            : json(q, 201);
        }
        // Answer — whoever's motivated does it. Any actor may metabolize
        // an open question; the resolution lands on the record.
        if (req.method === 'POST' && seg[2] === 'answer' && seg.length === 3) {
          const ct = req.headers.get('content-type') ?? '';
          const b = ct.includes('form')
            ? Object.fromEntries((await req.formData()).entries())
            : await req.json() as Record<string, unknown>;
          const actor = String(b.actor ?? ''), text = String(b.text ?? '').slice(0, 600).trim();
          const qid = String(b.questionId ?? '');
          if (!actor || !text || !qid) return err('actor, questionId and text required');
          const q = await get<Question>(env.DB, 'question', qid);
          if (!q || q.possibilityId !== p.id) return err('question not found on this card', 404);
          const next = Question.parse({ ...q, state: 'answered',
            answer: { actor, text, at: new Date().toISOString() } });
          await ledgerAppendWith(env.DB,
            [{ kind: 'question', id: qid, obj: next }],
            { actor, kind: 'possibility.question_answered',
              payload: { id: p.id, questionId: qid }, at: next.answer!.at });
          const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
          return wantsHtml
            ? new Response(null, { status: 303, headers: { location: `/possibilities#${p.id}` } })
            : json(next, 201);
        }
        // Brief — the design brief's narrative fields. Wiki-editable by
        // any actor, but every field is per-field attributed (by/at) and
        // each edit lands on the ledger — "anyone, but linked". Fields
        // not sent are untouched; a submission with no fields is a no-op.
        if (req.method === 'POST' && seg[2] === 'brief' && seg.length === 3) {
          const ct = req.headers.get('content-type') ?? '';
          const b = ct.includes('form')
            ? Object.fromEntries((await req.formData()).entries())
            : await req.json() as Record<string, unknown>;
          const actor = String(b.actor ?? '');
          if (!actor) return err('actor required');
          if (effectiveStatus(p) === 'expired')
            return err('possibility is expired', 409);
          const iso = new Date().toISOString();
          const brief: Record<string, unknown> = { ...(p.brief ?? {}) };
          let touched = 0;
          for (const f of ['problem', 'purpose', 'boundaries', 'resources'] as const) {
            const text = String(b[f] ?? '').slice(0, 1000).trim();
            if (text) { brief[f] = { text, by: actor, at: iso }; touched++; }
          }
          if (!touched) return err('at least one brief field required');
          const next = Possibility.parse({ ...p, brief });
          await put(env.DB, 'possibility', p.id, next);
          await ledgerAppend(env.DB, actor, 'possibility.brief', { id: p.id });
          const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
          return wantsHtml
            ? new Response(null, { status: 303, headers: { location: `/possibilities#${p.id}` } })
            : json(next, 200);
        }
        // Test card — belief/action/measure/expected-failure, the
        // transcript's "act on it" step. Any actor proposes (optionally
        // linked to an open question on this card); running and
        // resolution live under /tests/:id.
        if (req.method === 'POST' && seg[2] === 'test' && seg.length === 3) {
          const ct = req.headers.get('content-type') ?? '';
          const b = ct.includes('form')
            ? Object.fromEntries((await req.formData()).entries())
            : await req.json() as Record<string, unknown>;
          const actor = String(b.actor ?? '').trim();
          const belief = String(b.belief ?? '').slice(0, 300).trim();
          const action = String(b.action ?? '').slice(0, 300).trim();
          const measure = String(b.measure ?? '').slice(0, 300).trim();
          if (!actor || !belief || !action || !measure)
            return err('actor, belief, action and measure required');
          if (effectiveStatus(p) === 'expired')
            return err('possibility is expired', 409);
          let questionId: string | undefined;
          if (b.questionId) {
            const q = await get<Question>(env.DB, 'question', String(b.questionId));
            if (!q || q.possibilityId !== p.id)
              return err('question not found on this card', 404);
            questionId = q.id;
          }
          const tc = TestCard.parse({
            id: `test-${p.id}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            possibilityId: p.id, questionId, actor, belief, action, measure,
            failState: String(b.failState ?? '').slice(0, 300),
            at: new Date().toISOString(),
          });
          await put(env.DB, 'test', tc.id, tc);
          await ledgerAppend(env.DB, actor, 'test.proposed',
            { id: tc.id, possibilityId: p.id, ...(questionId ? { questionId } : {}) });
          const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
          return wantsHtml
            ? new Response(null, { status: 303, headers: { location: `/possibilities#${p.id}` } })
            : json(tc, 201);
        }
        // Refer — "do I know a nerd?" A named nudge toward a card that
        // could use them. Idempotent per (card, from, to); the referee is
        // notified over their subscription channels.
        if (req.method === 'POST' && seg[2] === 'refer') {
          const ct = req.headers.get('content-type') ?? '';
          const b = ct.includes('form')
            ? Object.fromEntries((await req.formData()).entries())
            : await req.json() as Record<string, unknown>;
          const actor = String(b.actor ?? ''), toActor = String(b.to ?? b.toActor ?? '');
          if (!actor || !toActor) return err('actor and to required');
          if (actor === toActor) return err('self-referral does not count');
          if (effectiveStatus(p) === 'expired')
            return err('possibility is expired', 409);
          const ref = Referral.parse({
            id: `ref-${p.id}-${actor.toLowerCase().replace(/\W+/g, '-')}-${toActor.toLowerCase().replace(/\W+/g, '-')}`,
            possibilityId: p.id, fromActor: actor, toActor,
            note: String(b.note ?? '').slice(0, 300), at: new Date().toISOString(),
          });
          await ledgerAppendWith(env.DB,
            [{ kind: 'referral', id: ref.id, obj: ref }],
            { actor, kind: 'possibility.referred',
              payload: { id: p.id, to: toActor }, at: ref.at });
          await notifySubscribers(env, p.id, 'referred',
            `${actor} referred ${toActor} to: ${p.title}`,
            `https://springforth.widespread.workers.dev/possibilities#${p.id}`);
          const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
          return wantsHtml
            ? new Response(null, { status: 303, headers: { location: `/possibilities#${p.id}` } })
            : json(ref, 201);
        }
        // Decide — the decision matrix, council-gated like the forum:
        // consent (many affected, wide context), advice (many affected,
        // few hold context), duocracy (few affected, wide context — just
        // do it, logged), empowered (rights/permissions by role).
        if (req.method === 'POST' && seg[2] === 'decide') {
          const ct = req.headers.get('content-type') ?? '';
          const b = ct.includes('form')
            ? Object.fromEntries((await req.formData()).entries())
            : await req.json() as Record<string, unknown>;
          const actor = String(b.actor ?? ''), title = String(b.title ?? '').slice(0, 200).trim();
          const mode = String(b.mode ?? 'consent');
          if (!actor || !title) return err('actor and title required');
          if (!(DecisionMode.options as readonly string[]).includes(mode))
            return err('mode must be consent|advice|duocracy|empowered');
          const eff = effectiveStatus(p);
          if (eff !== 'quorum' && eff !== 'completed')
            return err('decisions open at quorum — the council decides', 409);
          const seats = (await list<CouncilSeat>(env.DB, 'council-seat'))
            .filter((s) => s.possibilityId === p.id);
          if (!seats.some((s) => s.actor === actor))
            return err('decisions are council-only — hold a seat first', 403);
          const d = CouncilDecision.parse({
            id: `dec-${p.id}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            possibilityId: p.id, title, mode: mode as DecisionMode,
            proposer: actor,
            decider: b.decider ? String(b.decider) : undefined,
            closesAt: typeof b.closesAt === 'string' && b.closesAt ? b.closesAt : undefined,
            createdAt: new Date().toISOString(),
          });
          await put(env.DB, 'decision', d.id, d);
          await ledgerAppend(env.DB, actor, 'decision.proposed',
            { id: d.id, possibilityId: p.id, mode });
          const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
          return wantsHtml
            ? new Response(null, { status: 303, headers: { location: `/possibilities#${p.id}` } })
            : json(d, 201);
        }
        // Disruption record (MKT-03 Q02): post-quorum, readiness events
        // get named — dropout, resource-lost, reschedule, rescope, cancel.
        // The declarer files them; council-seated actors can too once the
        // chamber is open. 'cancel' also sets cancelledAt → the sweep
        // flips the card to 'cancelled' (a decision, not a lapsed clock).
        if (req.method === 'POST' && seg[2] === 'disrupt') {
          const ct = req.headers.get('content-type') ?? '';
          const b = ct.includes('form')
            ? Object.fromEntries((await req.formData()).entries())
            : await req.json() as Record<string, unknown>;
          const actor = String(b.actor ?? '');
          const kind = String(b.kind ?? 'note');
          if (!actor) return err('actor required');
          if (!(DisruptionKind.options as readonly string[]).includes(kind))
            return err(`kind must be ${DisruptionKind.options.join('|')}`);
          const eff = effectiveStatus(p);
          if (eff === 'expired' || eff === 'cancelled')
            return err(`possibility is ${eff}`, 409);
          const seated = (await listWhere<CouncilSeat>(env.DB, 'council-seat',
            "json_extract(json,'$.possibilityId') = ?", p.id))
            .some((s) => s.actor === actor);
          if (actor !== p.declarerId && !seated)
            return err('disruptions are filed by the declarer or the council', 403);
          const iso = new Date().toISOString();
          const d = Disruption.parse({
            id: `dis-${p.id}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            possibilityId: p.id, kind: kind as DisruptionKind, actor,
            note: String(b.note ?? '').slice(0, 1000),
            previousScope: typeof b.previousScope === 'string' ? b.previousScope.slice(0, 2000) : undefined,
            decisionId: typeof b.decisionId === 'string' ? b.decisionId : undefined,
            at: iso,
          });
          await put(env.DB, 'disruption', d.id, d);
          await ledgerAppend(env.DB, actor, `disruption.${kind}`,
            { id: d.id, possibilityId: p.id });
          if (kind === 'cancel') {
            await put(env.DB, 'possibility', p.id, { ...p, cancelledAt: iso });
            await sweepPossibilities(env, actor);
            if (!isDemo(p)) await notifySubscribers(env, p.id, 'cancelled',
              `Cancelled: ${p.title}`, `https://springforth.widespread.workers.dev/possibilities#${p.id}`);
          }
          const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
          return wantsHtml
            ? new Response(null, { status: 303, headers: { location: `/possibilities#${p.id}` } })
            : json(d, 201);
        }
        // Rescope (MKT-03: reduce scope / reschedule post-quorum) — the
        // declarer or a council seat revises targets; the previous scope
        // is snapshotted into a 'rescope' Disruption so the change and
        // what it replaced are both on the ledger. Sponsors then direct
        // bound pledges via /pledges/:id/disposition.
        if (req.method === 'POST' && seg[2] === 'rescope') {
          const b = await req.json() as Record<string, unknown>;
          const actor = String(b.actor ?? '');
          if (!actor) return err('actor required');
          const eff = effectiveStatus(p);
          if (eff === 'expired' || eff === 'completed' || eff === 'cancelled')
            return err(`possibility is ${eff}`, 409);
          const seated = (await listWhere<CouncilSeat>(env.DB, 'council-seat',
            "json_extract(json,'$.possibilityId') = ?", p.id))
            .some((s) => s.actor === actor);
          if (actor !== p.declarerId && !seated)
            return err('rescope is declarer or council only', 403);
          const previousScope = JSON.stringify({
            minParticipants: p.minParticipants, maxParticipants: p.maxParticipants,
            deadline: p.deadline, timeStart: p.timeStart, timeEnd: p.timeEnd,
            fallbackDeadline: p.fallbackDeadline,
          });
          const next = Possibility.parse({
            ...p,
            minParticipants: b.minParticipants != null ? Number(b.minParticipants) : p.minParticipants,
            maxParticipants: b.maxParticipants != null ? Number(b.maxParticipants) : p.maxParticipants,
            deadline: normDate(b.deadline) ?? p.deadline,
            timeStart: normDate(b.timeStart) ?? p.timeStart,
            timeEnd: normDate(b.timeEnd) ?? p.timeEnd,
            fallbackDeadline: normDate(b.fallbackDeadline) ?? p.fallbackDeadline,
          });
          const iso = new Date().toISOString();
          await put(env.DB, 'possibility', p.id, next);
          const d = Disruption.parse({
            id: `dis-${p.id}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            possibilityId: p.id, kind: 'rescope', actor,
            note: String(b.note ?? '').slice(0, 1000),
            previousScope, at: iso,
          });
          await put(env.DB, 'disruption', d.id, d);
          await ledgerAppend(env.DB, actor, 'disruption.rescope',
            { id: d.id, possibilityId: p.id });
          await sweepPossibilities(env, actor);   // quorum math may have moved
          return json({ possibility: next, disruption: d });
        }
        // Readiness recheck — forces the post-quorum quorum test now
        // rather than waiting for the sweep. Read-only; anyone aboard or
        // seated can call it.
        if (req.method === 'POST' && seg[2] === 'recheck') {
          const b = await req.json().catch(() => ({})) as Record<string, unknown>;
          const actor = String(b.actor ?? 'system');
          const nodes = (await listWhere<PlanNode>(env.DB, 'plannode',
            "json_extract(json,'$.possibilityId') = ?", p.id));
          const recs = await list<OverlapRecord>(env.DB, 'overlap');
          const parts = await list<Participation>(env.DB, 'participation');
          const count = parts.filter((x) => x.possibilityId === p.id && countsForQuorum(x)).length;
          const detail = readinessDetail(p, nodes, recs, count);
          await sweepPossibilities(env, actor);   // applies readinessLostAt as needed
          const after = await get<Possibility>(env.DB, 'possibility', p.id);
          return json({ ...detail, readinessLostAt: after?.readinessLostAt ?? null });
        }
        // Mobilization advance (MKT-03 pre-start gap): earmarked funds for
        // a named prerequisite — not quorum-conditional like a pledge.
        if (req.method === 'POST' && seg[2] === 'advance') {
          const b = await req.json() as Record<string, unknown>;
          const sponsor = String(b.sponsor ?? '');
          if (!sponsor) return err('sponsor required');
          const amount = Number(b.amount), currency = String(b.currency ?? '');
          if (!Number.isFinite(amount) || amount <= 0 || !currency)
            return err('positive amount and currency required');
          if (b.needNodeId) {
            const need = await get<PlanNode>(env.DB, 'plannode', String(b.needNodeId));
            if (!need || need.possibilityId !== p.id)
              return err('needNodeId must name a node on this card', 400);
          }
          const iso = new Date().toISOString();
          const a = Advance.parse({
            id: `adv-${p.id}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            possibilityId: p.id,
            needNodeId: b.needNodeId ? String(b.needNodeId) : undefined,
            sponsor, holder: b.holder ? String(b.holder) : undefined,
            amount, currency, purpose: String(b.purpose ?? '').slice(0, 300),
            state: 'offered', stateAt: iso, at: iso,
          });
          await put(env.DB, 'advance', a.id, a);
          await ledgerAppend(env.DB, sponsor, 'advance.offered',
            { id: a.id, possibilityId: p.id, amount, currency });
          return json(a, 201);
        }
        // Completion report (Bloom Action Report pattern): summary/evidence/
        // learnings recorded on the card; `nextNeeds` — "what support would
        // help" — become new need nodes so the loop continues.
        if (req.method === 'POST' && seg[2] === 'complete') {
          const b = await req.json() as Record<string, unknown>;
          const status = effectiveStatus(p);
          if (status !== 'quorum' && status !== 'completed')
            return err(`possibility is ${status} — only quorum/completed cards report`, 409);
          const iso = new Date().toISOString();
          const summary = String(b.summary ?? '').trim().slice(0, 2000);
          // A report without a summary isn't a report — report presence is
          // not evidence of delivery quality (2026-11-30 DizAstraDex).
          if (!summary) return err('summary required — a completion report must say what happened', 422);
          const report = {
            summary,
            evidence: String(b.evidence ?? '').slice(0, 1000),
            learnings: String(b.learnings ?? '').slice(0, 2000), at: iso,
          };
          const writes: { kind: string; id: string; obj: unknown }[] = [
            { kind: 'possibility', id: p.id,
              obj: Possibility.parse({ ...p, status: 'completed', report }) },
          ];
          const created: string[] = [];
          for (const t of (Array.isArray(b.nextNeeds) ? b.nextNeeds : []) as string[]) {
            const nid = `${p.id}-need-${String(t).toLowerCase().replace(/\W+/g, '-').slice(0, 24)}-${Date.now().toString(36)}-${created.length}`;
            writes.push({ kind: 'plannode', id: nid, obj: PlanNode.parse({
              id: nid, kind: 'need', label: String(t), canonical: canonicalize(String(t)),
              source: `possibility:${p.id}`, possibilityId: p.id,
              required: false, flaggedBy: String(b.by ?? p.declarerId),
              orgIds: [p.declarerId], placeId: p.place,
              tags: ['possibility', 'next'], timeframe: {},
            }) });
            created.push(nid);
          }
          // Entity writes + provenance event in one batch — a failed ledger
          // INSERT used to leave the card completed without its event
          // (2026-11-30 review). ledgerAppendWith rolls the whole thing back.
          await ledgerAppendWith(env.DB, writes,
            { actor: String(b.by ?? p.declarerId), kind: 'possibility.completed',
              payload: { id: p.id, nextNeeds: created } });
          return json({ ...p, status: 'completed', report, nextNeeds: created }, 201);
        }
        // Composed field report — report + participants + evidence +
        // appreciations + linked claim, assembled from structured records.
        if (req.method === 'GET' && seg[2] === 'report') {
          const [parts, nodes, checks, apps, claims, tests] = await Promise.all([
            list<Participation>(env.DB, 'participation'),
            list<PlanNode>(env.DB, 'plannode'),
            list<OracleCheck & { nodeId?: string }>(env.DB, 'oracle-check'),
            list<Appreciation>(env.DB, 'appreciation'),
            list<ImpactClaim>(env.DB, 'claim'),
            list<TestCard>(env.DB, 'test'),
          ]);
          const myNodes = nodes.filter((n) => n.possibilityId === p.id);
          const claim = claims.find((c) => c.possibilityId === p.id);
          return page(req, renderReportPage, {
            possibility: p,
            participants: parts.filter((x) => x.possibilityId === p.id),
            nodes: myNodes,
            checks: checks.filter((c) => c.nodeId && myNodes.some((n) => n.id === c.nodeId)),
            appreciations: apps.filter((a) => a.possibilityId === p.id),
            claim,
            trajectories: myNodes.map((n) => trajectory(n.id, checks)),
            seats: (await list<CouncilSeat>(env.DB, 'council-seat'))
              .filter((s) => s.possibilityId === p.id)
              .map((s) => ({ actor: s.actor, role: s.role })),
            posts: (await list<ForumPost>(env.DB, 'forum-post'))
              .filter((f) => f.possibilityId === p.id)
              .map((f) => ({ id: f.id, parentId: f.parentId, actor: f.actor, kind: f.kind, text: f.text, at: f.at })),
            tests: tests.filter((x) => x.possibilityId === p.id),
            lang: langFrom(url, req.headers.get('cookie')),
          });
        }
        // ICS export — the Mobilizon interop lane: possibility → calendar
        // event so cards travel into any calendar client.
        if (req.method === 'GET' && seg[2] === 'ics') {
          const toIcsDate = (s?: string) => (s ? s.replace(/[-:]/g, '').replace(/\.\d{3}/, '') : '');
          const lines = [
            'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//springforth//possibility//EN',
            'BEGIN:VEVENT', `UID:${p.id}@springforth`, `SUMMARY:${p.title.replace(/\n/g, ' ')}`,
            `DESCRIPTION:${(p.description || p.title).replace(/\n/g, ' ')}`,
            p.timeStart ? `DTSTART:${toIcsDate(p.timeStart)}` : '',
            p.timeEnd ? `DTEND:${toIcsDate(p.timeEnd)}` : '',
            p.place ? `LOCATION:${p.place.replace(/\n/g, ' ')}` : '',
            `URL:https://springforth.widespread.workers.dev/possibilities#${p.id}`,
            'END:VEVENT', 'END:VCALENDAR',
          ].filter(Boolean);
          return new Response(lines.join('\r\n') + '\r\n', {
            headers: { 'content-type': 'text/calendar', 'content-disposition': `inline; filename="${p.id}.ics"` },
          });
        }
      }
      // Trust graph — pairwise edges derived from appreciation rounds.
      // weight = directed rounds; mutual = min(a→b, b→a) — recognition is
      // mutual-only (free-association semantics).
      // Actors carry the two-ledger split: `earned` is append-only
      // (mutual recognition + assurance credits, never spent down);
      // `trustScore` is the uniform-seed EigenTrust vector (transitive
      // propagation).
      // ?format=attestations emits EAS-shaped records — composable
      // reputation export.
      if (seg[0] === 'trust') {
        // Trust epochs — committed scoring rounds (docs/TRUSTGRAPH.md):
        // journals, the canonical recompute package, and per-actor
        // Merkle proofs. JSON only.
        if (seg[1] === 'epochs') {
          if (req.method === 'POST' && seg[2] === 'checkpoint' && seg.length === 3) {
            if (!authed(req, env)) return err('unauthorized', 401);
            const r = await maybeTrustCheckpoint(env, { force: true });
            return json(r, r.created ? 201 : 200);
          }
          if (req.method !== 'GET') return err('method not allowed', 405);
          if (seg.length === 2) {
            const epochs = await listWhere<TrustEpoch>(env.DB, 'trust-epoch', "id LIKE 'te-%'");
            return json({ spec: TRUST_SCORES_SPEC, epochs: [...epochs].reverse() });
          }
          const n = Number(seg[2]);
          const epoch = Number.isInteger(n) && n >= 1 ? await getTrustEpoch(env.DB, n) : null;
          if (!epoch) return err('no such trust epoch', 404);
          if (seg.length === 3) return json(epoch);
          const data = await getTrustEpochData(env.DB, epoch.epoch);
          if (!data) return err('epoch data missing', 500);
          if (seg[3] === 'inputs.json') return json({
            spec: TRUST_INPUTS_SPEC, epoch: epoch.epoch, cut: epoch.cut,
            program: epoch.program, programVersion: epoch.programVersion,
            params: epoch.params, paramsHash: epoch.paramsHash,
            inputHash: epoch.inputHash, edges: data.edges,
            recompute: 'sha256(JSON.stringify({edges})) === inputHash — docs/TRUSTGRAPH.md',
          });
          if (seg[3] === 'scores.json') return json({
            spec: TRUST_SCORES_SPEC, epoch: epoch.epoch,
            outputRoot: epoch.outputRoot, totalValue: epoch.totalValue,
            scoresHash: epoch.scoresHash, scores: data.scores,
            recompute: 'sha256(JSON.stringify({scores})) === scoresHash — docs/TRUSTGRAPH.md',
          });
          if (seg[3] === 'score' && seg[4]) {
            const proof = scoreProof(data.scores, decodeURIComponent(seg[4]));
            return proof
              ? json({ epoch: epoch.epoch, outputRoot: epoch.outputRoot, ...proof })
              : err('actor not scored in this epoch', 404);
          }
          return err('unknown epoch route', 404);
        }
        if (req.method === 'GET' && seg[1] === 'scores' && seg[2] === 'current' && seg.length === 3) {
          const latest = await latestTrustEpoch(env.DB);
          if (!latest) return err('no trust epochs yet', 404);
          const data = await getTrustEpochData(env.DB, latest.epoch);
          return json({ epoch: latest, scores: data?.scores ?? [] });
        }
        if (req.method === 'GET' && seg.length === 1) {
          if (url.searchParams.get('format') === 'attestations') {
            const edges = trustEdges(await list<Appreciation>(env.DB, 'appreciation'));
            return json({
              attestations: edges.filter((e) => e.mutual > 0).map((e) => ({
                schema: 'mutual-recognition', from: e.from, to: e.to,
                weight: e.weight, mutual: e.mutual,
                ledgerEvent: 'possibility.appreciated',
              })),
            });
          }
          return json(await loadTrust(env));
        }
      }
      // Actor standing — the "Community Standing" profile: created/joined
      // counts, earned recognition, transitive trust score.
      // Wallet↔actor binding — EIP-191 personal_sign over the canonical
      // bind message. One wallet = one actor for pairwise matching.
      if (req.method === 'POST' && seg[0] === 'actors' && seg[2] === 'bind-wallet') {
        const b = await req.json() as { actor?: string; address?: string; signature?: string };
        const actor = seg[1] ?? b.actor ?? '';
        if (!actor || !b.address || !b.signature) return err('actor, address, signature required');
        if (actor !== (b.actor ?? actor)) return err('actor mismatch', 422);
        const ok = await verifyWalletBinding(actor, b.address, b.signature);
        if (!ok) return err('signature does not verify for this address', 422);
        const w = ActorWallet.parse({
          id: `aw-${b.address.toLowerCase()}`, actor,
          address: b.address as `0x${string}`, signature: b.signature as `0x${string}`,
          at: new Date().toISOString(),
        });
        await put(env.DB, 'actor-wallet', w.id, w);
        await ledgerAppend(env.DB, actor, 'actor.wallet-bound', { address: w.address });
        return json(w, 201);
      }
      // World ID binding — proof of personhood for the mutual-recognition
      // graph. The Mini App runs MiniKit.walletAuth (SIWE signed by a
      // World-verified account's wallet — World App accounts are human-
      // gated). GET issues a one-shot nonce; POST verifies the signature
      // (verifySiweMessage → ERC-1271 on World Chain for contract wallets)
      // and binds the verified wallet to the actor. One wallet = one actor.
      if (seg[0] === 'actors' && seg[2] === 'worldid') {
        const actor = seg[1] ?? '';
        if (!actor) return err('actor id required', 400);
        if (req.method === 'GET') {
          const nonce = crypto.randomUUID().replace(/-/g, '');
          const n = ActorNonce.parse({
            id: `an-${actor}`, actor, nonce,
            expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
          });
          await put(env.DB, 'actor-nonce', n.id, n);
          return json({ nonce, statement: `springforth bind actor:${actor}`,
            signIn: 'MiniKit.walletAuth({ nonce, statement }) → POST the { address, message, signature } here' });
        }
        if (req.method === 'POST') {
          const b = await req.json() as {
            address?: string; message?: string; signature?: string; username?: string;
          };
          if (!b.address || !b.message || !b.signature)
            return err('address, message, signature required (MiniKit walletAuth result)', 422);
          const nonceRow = await get<ActorNonce>(env.DB, 'actor-nonce', `an-${actor}`);
          if (!nonceRow || Date.parse(nonceRow.expiresAt) < Date.now())
            return err('no live nonce — GET this route first', 409);
          let valid = false;
          try {
            const v = await verifySiweMessage(
              { address: b.address, message: b.message, signature: b.signature },
              nonceRow.nonce, `springforth bind actor:${actor}`);
            valid = v.isValid;
          } catch { valid = false; }
          if (!valid) return err('SIWE signature does not verify', 422);
          await del(env.DB, 'actor-nonce', nonceRow.id);
          const address = b.address.toLowerCase();
          const id = `ap-${address}`;
          const existing = await get<ActorPersonhood>(env.DB, 'actor-personhood', id);
          if (existing && existing.actor !== actor)
            return err('this World wallet is bound to another actor', 409);
          const p = ActorPersonhood.parse({
            id, actor, address: b.address, username: b.username,
            at: new Date().toISOString(),
          });
          await put(env.DB, 'actor-personhood', p.id, p);
          await ledgerAppend(env.DB, actor, 'actor.personhood-verified',
            { address: b.address, username: b.username });
          return json(p, existing ? 200 : 201);
        }
      }
      if (req.method === 'GET' && seg[0] === 'actors') {
        const id = seg[1] ?? '';
        const [poss, parts, apps, credits, seats, tests] = await Promise.all([
          list<Possibility>(env.DB, 'possibility'), list<Participation>(env.DB, 'participation'),
          list<Appreciation>(env.DB, 'appreciation'), list<AssuranceCredit>(env.DB, 'assurance-credit'),
          list<CouncilSeat>(env.DB, 'council-seat'), list<TestCard>(env.DB, 'test'),
        ]);
        const edges = trustEdges(apps);
        const vec = eigenTrust(edges);
        const mean = Object.values(vec).length
          ? Object.values(vec).reduce((a, b) => a + b, 0) / Object.values(vec).length : 0;
        // "Loved by those that love me" — mutual-recognition peers, the
        // GDD's safe-to-share circle made visible.
        const recognizedBy = [...edges
          .filter((e) => e.mutual > 0 && (e.from === id || e.to === id))
          .reduce((m, e) => {
            const other = e.from === id ? e.to : e.from;
            m.set(other, Math.max(m.get(other) ?? 0, e.mutual));
            return m;
          }, new Map<string, number>())
          .entries()]
          .map(([actor, mutual]) => ({ actor, mutual }))
          .sort((a, b) => b.mutual - a.mutual);
        // Participatory knowledge — what this actor knows by having done:
        // role-scoped enactments on cards that reached quorum, derived
        // from the ledger (declared / joined / council / test-ran /
        // test-resolved), never stored.
        const nowActor = Date.now();
        const participatory = enactments(id, {
          possibilities: poss.map((p) => ({ ...p, status: effectiveStatus(p, nowActor) })),
          parts, seats, tests,
        });
        if (id && (req.headers.get('accept') ?? '').includes('text/html')) {
          const [wallets, donations] = await Promise.all([
            list<ActorWallet>(env.DB, 'actor-wallet'), list<Donation>(env.DB, 'donation'),
          ]);
          return page(req, renderActorProfile, {
            actor: id,
            created: poss.filter((p) => p.declarerId === id).length,
            joined: parts.filter((x) => x.actor === id).length,
            appreciatedBy: apps.filter((a) => a.toActor === id).length,
            appreciated: apps.filter((a) => a.fromActor === id).length,
            earned: earnedRecognition(edges, credits)[id] ?? 0,
            assuranceCredits: credits.filter((c) => c.actor === id).length,
            trustScore: mean > 0 ? +((vec[id] ?? 0) / mean).toFixed(4) : 0,
            wallets: wallets.filter((w) => w.actor === id),
            donations: donations.filter((d) => d.donor === id),
            recognitions: apps.filter((a) => a.toActor === id && a.note.trim())
              .map((a) => ({ from: a.fromActor, note: a.note, possibilityId: a.possibilityId })),
            recognizedBy,
            participatory,
          }, langFrom(url, req.headers.get('cookie')));
        }
        return json({
          id,
          created: poss.filter((p) => p.declarerId === id).length,
          joined: parts.filter((x) => x.actor === id).length,
          appreciatedBy: apps.filter((a) => a.toActor === id).length,
          appreciated: apps.filter((a) => a.fromActor === id).length,
          earned: earnedRecognition(edges, credits)[id] ?? 0,
          assuranceCredits: credits.filter((c) => c.actor === id).length,
          trustScore: mean > 0 ? +((vec[id] ?? 0) / mean).toFixed(4) : 0,
          recognizedBy,
          participatory,
        });
      }
      // Resource commons — every published offer, who brings it, and how
      // many times it has been contributed (coordinated complements).
      if (req.method === 'GET' && seg[0] === 'resources')
        return json(await loadResources(env));
      // Network health — north-star + funnel metrics.
      if (req.method === 'GET' && seg[0] === 'metrics')
        return json(await loadMetrics(env));
      // ── Funding layer — public mechanisms only ──────────────────────
      // Quadratic rounds (LR/Gitcoin), assurance pledges (Tabarrok),
      // retro ballots (RetroPGF), impact claims (hypercerts lexicon),
      // attestations (EAS). Ledger records of intent — nothing custodies.
      if (seg[0] === 'rounds') {
        if (req.method === 'POST' && seg.length === 1) {
          if (!authed(req, env)) return err('unauthorized', 401);
          const b = await req.json() as Record<string, unknown>;
          const round = FundingRound.parse({
            id: String(b.id ?? `round-${Date.now().toString(36)}`),
            title: String(b.title ?? ''), description: String(b.description ?? ''),
            sponsorIds: b.sponsorIds ?? [], matchingFund: b.matchingFund,
            eligibleNeedIds: b.eligibleNeedIds ?? [],
            opensAt: String(b.opensAt ?? new Date().toISOString()),
            closesAt: String(b.closesAt), state: 'open',
            matchingMode: b.matchingMode === 'pairwise' ? 'pairwise' : 'lr',
            conviction: b.conviction === true,
            acceptedTokens: (b.acceptedTokens ?? {}) as Record<string, string>,
            pledgeGoal: b.pledgeGoal != null ? Number(b.pledgeGoal) : undefined,
            pledgeGoalCurrency: b.pledgeGoalCurrency ? String(b.pledgeGoalCurrency) : undefined,
            minBackers: b.minBackers != null ? Number(b.minBackers) : undefined,
            skimBps: b.skimBps != null ? Number(b.skimBps) : undefined,
            endowment: b.endowment === true,
            socialGroups: Array.isArray(b.socialGroups) ? b.socialGroups : undefined,
            // Pin the trust epoch at open — pairwise allocation computes
            // over its committed edges, recomputable at close.
            trustEpoch: (await ensureTrustEpoch(env))?.epoch,
          });
          await put(env.DB, 'round', round.id, round);
          await ledgerAppend(env.DB, 'api', 'round.opened', { id: round.id });
          return json(round, 201);
        }
        if (req.method === 'GET' && seg.length === 1)
          return json({ rounds: await list<FundingRound>(env.DB, 'round') });
        const round = await get<FundingRound>(env.DB, 'round', seg[1] ?? '');
        if (!round) return err('round not found', 404);
        const donations = (await list<Donation>(env.DB, 'donation'))
          .filter((d) => d.roundId === round.id);
        if (req.method === 'GET' && seg[2] === 'allocation') {
          const snapshot = await getAllocationSnapshot(env, 'funding-round', round.id);
          const data = await getAllocationSnapshotData(env, 'funding-round', round.id);
          if (seg.length === 3) {
            if (!snapshot || !data) {
              const allocation = await allocFor(env, round, donations);
              return json({ roundId: round.id, status: 'live-preview', allocation });
            }
            return json({
              roundId: round.id,
              status: round.state === 'open' ? 'snapshot-present-round-open' : 'frozen-recomputable',
              snapshot,
              output: data.output,
              links: {
                inputs: `/rounds/${round.id}/allocation/inputs.json`,
                outputs: `/rounds/${round.id}/allocation/outputs.json`,
                sensitivity: `/rounds/${round.id}/allocation/sensitivity.json`,
                counterfactuals: `/rounds/${round.id}/allocation/counterfactuals.json`,
                verify: `/rounds/${round.id}/allocation/verify`,
              },
            });
          }
          if (!snapshot || !data) return err('allocation snapshot not found — round is legacy unfrozen or still open', 404);
          if (seg[3] === 'inputs.json') return json(data.input);
          if (seg[3] === 'outputs.json') return json(data.output);
          if (seg[3] === 'sensitivity.json') return json(data.sensitivity ?? { unavailable: 'no sensitivity package' });
          if (seg[3] === 'counterfactuals.json') return json(data.counterfactuals ?? { unavailable: 'no counterfactual package' });
          if (seg[3] === 'verify') return json(await verifyFundingSnapshot(env, round));
          return err('unknown allocation artifact', 404);
        }
        // Public-spec exports — 360Giving grants JSON / IATI 2.03 XML.
        // Emitted against the live allocation; downstream CoVE-validatable.
        if (req.method === 'GET' && seg[2] === 'export' && seg[3]) {
          const allocation = await allocFor(env, round, donations);
          const nodes = await list<PlanNode>(env.DB, 'plannode');
          const labels = new Map(nodes.map((n) => [n.id, n.label]));
          const owners = new Map(nodes.map((n) => [n.id, n.orgIds[0] ?? n.id]));
          const places = new Map(nodes.map((n) => [n.id, n.placeId ?? '']));
          if (seg[3] === '360giving')
            return json(to360Giving({
              round, allocation, needLabels: labels, needOwners: owners,
              needPlaces: places,
              publisher: { name: 'Springforth', orgId: 'springforth' },
            }));
          if (seg[3] === 'iati')
            return new Response(toIati({
              round, allocation, needLabels: labels, needOwners: owners,
              publisherRef: 'XI-SPRING',
            }), { headers: { 'content-type': 'application/xml' } });
          return err('unknown export format', 404);
        }
        if (req.method === 'GET' && seg.length === 2) {
          const allocation = await allocFor(env, round, donations);
          const nodes = await list<PlanNode>(env.DB, 'plannode');
          if (url.searchParams.get('format') === 'json')
            return json({ ...round, donations, allocation });
          const snapshot = await getAllocationSnapshot(env, 'funding-round', round.id);
          const proof = {
            status: round.state === 'open'
              ? 'live-preview' as const
              : snapshot
                ? 'frozen-recomputable' as const
                : 'legacy-unfrozen' as const,
            advancedPending: snapshot?.evaluator?.available === false,
          };
          return page(req, renderRoundPage, round, donations, allocation, nodes, proof,
            langFrom(url, req.headers.get('cookie')));
        }
        if (req.method === 'GET' && seg[2] === 'donors' && seg[3]) {
          const donor = decodeURIComponent(seg[3]);
          const ds = (await list<Donation>(env.DB, 'donation'))
            .filter((d) => d.roundId === round.id && d.donor === donor);
          const receipts = (await list<Attestation>(env.DB, 'attestation'))
            .filter((a) => a.schemaRef === 'springforth.donation.v1'
              && a.payload.includes(`"donor":"${donor}"`));
          return page(req, renderDonorPage, {
            roundId: round.id, donor, donations: ds, receipts },
            langFrom(url, req.headers.get('cookie')));
        }
        if (req.method === 'POST' && seg[2] === 'donate') {
          const ct = req.headers.get('content-type') ?? '';
          const b = ct.includes('form')
            ? Object.fromEntries((await req.formData()).entries())
            : await req.json() as Record<string, unknown>;
          if (round.state !== 'open') return err(`round is ${round.state}`, 409);
          if (Date.parse(round.closesAt) < Date.now()) return err('round closed', 409);
          const needNodeId = String(b.needNodeId ?? '');
          if (!round.eligibleNeedIds.includes(needNodeId)) return err('need not eligible', 422);
          const donor = String(b.donor ?? b.actor ?? '');
          const amount = Number(b.amount ?? 0);
          if (!donor || !(amount > 0)) return err('donor and positive amount required');
          const donation = Donation.parse({
            id: `don-${round.id}-${donor.toLowerCase().replace(/\W+/g, '-')}-${Date.now().toString(36)}`,
            roundId: round.id, needNodeId, donor, amount,
            currency: String(b.currency ?? round.matchingFund.currency),
            at: new Date().toISOString(),
          });
          await put(env.DB, 'donation', donation.id, donation);
          await ledgerAppend(env.DB, donor, 'donation.recorded',
            { roundId: round.id, needNodeId, amount, currency: donation.currency });
          const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
          return wantsHtml
            ? new Response(null, { status: 303, headers: { location: `/rounds/${round.id}` } })
            : json(donation, 201);
        }
        if (req.method === 'POST' && seg[2] === 'close') {
          if (!authed(req, env)) return err('unauthorized', 401);
          if (round.state !== 'open') return err(`round is ${round.state}`, 409);
          const frozen = await freezeFundingAllocation(env, round);
          return json({
            ...round, state: 'allocated',
            allocation: frozen.data.output.rows,
            allocationSnapshot: frozen.snapshot,
          });
        }
        // On-chain creation — unsigned calldata for the signer's wallet.
        // Allo v2 requires a registry profile before pool creation.
        if (req.method === 'GET' && seg[2] === 'tx') {
          const cfg = chainCfg(env);
          if (!cfg) return err('chain disabled — set CHAIN_MODE=celo-sepolia|sepolia|celo', 503);
          const owner = url.searchParams.get('owner');
          const profileId = url.searchParams.get('profileId') as `0x${string}` | null;
          const initData = url.searchParams.get('initStrategyData') as `0x${string}` | null;
          const meta = `https://springforth.widespread.workers.dev/rounds/${round.id}`;
          if (!profileId) {
            if (!owner) return err('owner=0x… required — the signer address that will own the Allo registry profile', 400);
            return json({
              chain: cfg.name, step: 'createProfile',
              tx: buildCreateProfileTx({ cfg, nonce: BigInt(Date.now()),
                name: `springforth:${round.id}`, owner: owner as `0x${string}`,
                metadataPointer: meta }),
              next: 'submit tx → profileId = keccak256(nonce,owner) → GET ?profileId=0x…&initStrategyData=0x…',
              contracts: cfg.contracts,
            });
          }
          if (!initData)
            return err('initStrategyData=0x… required — strategy init encoding per DonationVotingMerkleDistribution (allo-v2)', 400);
          return json({
            chain: cfg.name, step: 'createPoolWithCustomStrategy',
            tx: buildCreateRoundTx({ cfg, profileId, initStrategyData: initData,
              matchingAmount: BigInt(Math.round(round.matchingFund.amount * 10 ** 18)),
              metadataPointer: meta }),
            then: `POST /chain/record { kind: 'round.create', entityId: '${round.id}', txHash }`,
          });
        }
        // Yield-backed matching — register a sponsor's yield-bearing
        // position; the cron reads its aToken balance and credits the
        // delta to matchingFund. Read-only, non-custodial.
        // Round applications — public intake lane. A need node applies;
        // operator review appends to eligibleNeedIds on approval.
        if (req.method === 'POST' && seg[2] === 'apply') {
          const b = await req.json() as Record<string, unknown>;
          const needNodeId = String(b.needNodeId ?? '');
          const applicant = String(b.applicant ?? '');
          if (!needNodeId || !applicant) return err('needNodeId + applicant required', 422);
          if (round.state !== 'open') return err(`round is ${round.state}`, 409);
          if (round.eligibleNeedIds.includes(needNodeId)) return err('need already eligible', 409);
          const dup = (await list<RoundApplication>(env.DB, 'round-application'))
            .find((a) => a.roundId === round.id && a.needNodeId === needNodeId && a.state === 'pending');
          if (dup) return json(dup);
          const app = RoundApplication.parse({
            id: `app-${round.id}-${Date.now().toString(36)}`,
            roundId: round.id, needNodeId, applicant,
            statement: String(b.statement ?? ''), state: 'pending',
            at: new Date().toISOString(),
          });
          await put(env.DB, 'round-application', app.id, app);
          await ledgerAppend(env.DB, applicant, 'round.applied',
            { roundId: round.id, needNodeId });
          return json(app, 201);
        }
        if (req.method === 'GET' && seg[2] === 'admin') {
          const applications = (await list<RoundApplication>(env.DB, 'round-application'))
            .filter((a) => a.roundId === round.id);
          const nodes = await list<PlanNode>(env.DB, 'plannode');
          return page(req, renderRoundAdmin, round, applications, nodes,
            langFrom(url, req.headers.get('cookie')));
        }
        if (req.method === 'GET' && seg[2] === 'applications') {
          const apps = (await list<RoundApplication>(env.DB, 'round-application'))
            .filter((a) => a.roundId === round.id);
          return json({ applications: apps });
        }
        if (req.method === 'POST' && seg[2] === 'applications' && seg[4] === 'review') {
          if (!authed(req, env)) return err('unauthorized', 401);
          const app = await get<RoundApplication>(env.DB, 'round-application', seg[3] ?? '');
          if (!app || app.roundId !== round.id) return err('application not found', 404);
          if (app.state !== 'pending') return err(`application is ${app.state}`, 409);
          const ct = req.headers.get('content-type') ?? '';
          const b = ct.includes('form')
            ? Object.fromEntries((await req.formData()).entries())
            : await req.json() as Record<string, unknown>;
          const approved = b.approve === true || b.approve === 'true';
          const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
          const next = { ...app,
            state: (approved ? 'approved' : 'rejected') as RoundApplication['state'],
            reviewedAt: new Date().toISOString() };
          await put(env.DB, 'round-application', app.id, next);
          if (approved) {
            await put(env.DB, 'round', round.id,
              { ...round, eligibleNeedIds: [...round.eligibleNeedIds, app.needNodeId] });
          }
          await ledgerAppend(env.DB, 'api', 'round.reviewed',
            { roundId: round.id, applicationId: app.id, approved });
          return wantsHtml
            ? new Response(null, { status: 303, headers: { location: `/rounds/${round.id}/admin` } })
            : json(next);
        }
        // Recurring support — Superfluid CFA streams on Celo. Intent is
        // recorded ledger-side; createFlow calldata is signer-facing;
        // the cron accrues elapsed·rate into periodic Donation records.
        if (seg[2] === 'stream') {
          if (req.method === 'GET' && seg.length === 3) {
            const streams = (await list<RecurringSupport>(env.DB, 'recurring-support'))
              .filter((s) => s.roundId === round.id);
            return json({ roundId: round.id, streams });
          }
          if (req.method === 'GET' && seg[3] === 'tx') {
            const cfg = chainCfg(env);
            if (!cfg) return err('chain mode off — set CHAIN_MODE=celo', 503);
            const sender = url.searchParams.get('sender');
            const token = url.searchParams.get('token');
            const receiver = url.searchParams.get('receiver');
            const flowRate = url.searchParams.get('flowRate');
            if (!sender || !token || !receiver || !flowRate)
              return err('sender, token, receiver, flowRate (int96 units/sec) required', 400);
            const op = url.searchParams.get('op') ?? 'create';
            const tx = op === 'delete'
              ? buildDeleteFlowTx({ token: token as `0x${string}`, sender: sender as `0x${string}`,
                  receiver: receiver as `0x${string}` })
              : buildCreateFlowTx({ token: token as `0x${string}`, sender: sender as `0x${string}`,
                  receiver: receiver as `0x${string}`, flowRate: BigInt(flowRate) });
            return json({ chain: cfg.name, forwarder: CFA_FORWARDER, tx,
              then: `POST /chain/record { kind: 'stream.create', entityId: '<streamId>', txHash }` });
          }
          if (req.method === 'POST' && seg.length === 3) {
            const b = await req.json() as Record<string, unknown>;
            const supporter = String(b.supporter ?? '');
            const token = String(b.token ?? '');
            const receiver = String(b.receiver ?? '');
            const flowRate = String(b.flowRate ?? '');
            if (!supporter || !token || !/^0x[0-9a-fA-F]{40}$/.test(receiver) || !flowRate)
              return err('supporter, token, receiver (0x…), flowRate required', 422);
            const s = RecurringSupport.parse({
              id: `rs-${round.id}-${supporter.toLowerCase().replace(/\W+/g, '-')}-${Date.now().toString(36)}`,
              roundId: round.id,
              needNodeId: b.needNodeId ? String(b.needNodeId) : undefined,
              supporter, token, receiver: receiver as `0x${string}`, flowRate,
              createdAt: new Date().toISOString(),
            });
            await put(env.DB, 'recurring-support', s.id, s);
            await ledgerAppend(env.DB, supporter, 'stream.intended',
              { id: s.id, roundId: round.id, flowRate });
            return json(s, 201);
          }
        }
        if (seg[2] === 'yield') {
          if (req.method === 'GET') {
            const streams = (await list<YieldStream>(env.DB, 'yieldstream'))
              .filter((s) => s.roundId === round.id);
            return json({ roundId: round.id, streams,
              mechanism: 'sponsor holds the position; accrued yield credits the matching fund' });
          }
          if (req.method === 'POST') {
            if (!authed(req, env)) return err('unauthorized', 401);
            const b = await req.json() as Record<string, unknown>;
            const sponsor = String(b.sponsor ?? '');
            const holderAddress = String(b.holderAddress ?? '');
            const tokenAddress = String(b.tokenAddress ?? '');
            if (!sponsor || !/^0x[0-9a-fA-F]{40}$/.test(holderAddress)
              || !/^0x[0-9a-fA-F]{40}$/.test(tokenAddress))
              return err('sponsor + valid holderAddress/tokenAddress required', 422);
            const now = new Date().toISOString();
            const stream = YieldStream.parse({
              id: `ys-${round.id}-${sponsor.toLowerCase().replace(/\W+/g, '-')}-${Date.now().toString(36)}`,
              roundId: round.id, sponsor, holderAddress, tokenAddress,
              label: String(b.label ?? 'aave aToken'),
              decimals: Number(b.decimals ?? 18),
              createdAt: now, updatedAt: now,
            });
            await put(env.DB, 'yieldstream', stream.id, stream);
            await ledgerAppend(env.DB, sponsor, 'yield.registered',
              { id: stream.id, roundId: round.id, tokenAddress });
            return json(stream, 201);
          }
        }
      }
      // ── Comparative evaluation — partial rankings, not forced orders ──
      if (seg[0] === 'comparisons') {
        const wantsComparisonHtml = (req.headers.get('accept') ?? '').includes('text/html')
          && url.searchParams.get('format') !== 'json';
        if (req.method === 'GET' && seg.length === 1) {
          const sets = await list<ComparisonSet>(env.DB, 'comparison-set');
          return wantsComparisonHtml
            ? page(req, renderComparisonIndex, sets, langFrom(url, req.headers.get('cookie')))
            : json({ sets });
        }
        const set = await get<ComparisonSet>(env.DB, 'comparison-set', seg[1] ?? '');
        if (!set) return err('comparison set not found', 404);
        const rows = await listWhere<Comparison>(env.DB, 'comparison', "json_extract(json,'$.setId')=?", set.id);
        if (req.method === 'GET' && seg.length === 2) {
          if (!wantsComparisonHtml) return json({ ...set, comparisons: rows });
          const result = await get<ComparisonResult>(env.DB, 'comparison-result', `cmpres-${set.id}`);
          return page(req, renderComparisonPage, set, rows, result,
            suggestNextComparison(set, rows), langFrom(url, req.headers.get('cookie')));
        }
        if (req.method === 'POST' && seg[2] === 'judgments') {
          if (set.state !== 'open') return err(`comparison set is ${set.state}`, 409);
          const b = await req.json() as Record<string, unknown>;
          const valid = validateComparisonJudgment(set, b);
          if (!valid.ok) return err(valid.error, 422);
          const jurorDecision = await createEligibilityChecker(env.DB)(set.jurorPolicy, valid.value.juror);
          if (!jurorDecision.ok) return err(jurorDecision.reason, 422);
          const now = new Date().toISOString();
          const row = Comparison.parse({
            id: `cmp-${set.id}-${String(valid.value.juror).toLowerCase().replace(/\W+/g, '-')}-${Date.now().toString(36)}`,
            setId: set.id, ...valid.value, at: now,
          });
          const writes: { kind: string; id: string; obj: unknown }[] = [
            { kind: 'comparison', id: row.id, obj: row },
          ];
          if (!set.registryFrozenAt)
            writes.push({ kind: 'comparison-set', id: set.id, obj: { ...set, registryFrozenAt: now } });
          await ledgerAppendWith(env.DB, writes, {
            actor: row.juror, kind: 'comparison.judged',
            payload: { id: row.id, setId: set.id, a: row.a, b: row.b, winner: row.winner ?? null },
          });
          return json(row, 201);
        }
        if (req.method === 'GET' && seg[2] === 'suggest-next')
          return json({ setId: set.id, suggestions: suggestNextComparison(set, rows) });
        if (req.method === 'GET' && seg[2] === 'result') {
          const result = await get<ComparisonResult>(env.DB, 'comparison-result', `cmpres-${set.id}`);
          if (!result) return err('comparison result not computed', 404);
          if (seg.length === 3) return json(result.result);
          if (seg[3] === 'inputs.json') return json(result.input);
          if (seg[3] === 'outputs.json') return json(result.result);
          if (seg[3] === 'sensitivity.json') return json(result.sensitivity ?? { unavailable: 'no sensitivity package' });
          if (seg[3] === 'verify') return json(verifyComparisonResult(set, result));
          return err('unknown comparison artifact', 404);
        }
        if (req.method === 'POST' && seg[2] === 'score-vector') {
          const scored = await scoreVector(env, set, await req.json() as Record<string, unknown>);
          if (!scored.ok) return err(scored.error, scored.status ?? 422);
          return json(scored.row, 201);
        }
      }
      if (seg[0] === 'admin' && seg[1] === 'comparison-sets' && req.method === 'POST') {
        if (!authed(req, env)) return err('unauthorized', 401);
        if (seg.length === 2) {
          const b = await req.json() as Record<string, unknown>;
          const subjects = Array.isArray(b.subjects) ? b.subjects : [];
          const keys = new Set<string>();
          for (const subj of subjects) {
            const key = String((subj as { key?: unknown }).key ?? '');
            if (!key || keys.has(key)) return err('subject keys must be unique and non-empty', 422);
            keys.add(key);
          }
          if (!keys.size) return err('subjects required', 422);
          const policyParsed = parseEligibilityPolicy(b.jurorPolicy);
          if (!policyParsed.ok) return err(`jurorPolicy: ${policyParsed.error}`, 422);
          if (policyParsed.policy?.mode === 'trust-epoch'
            && !(await getTrustEpochData(env.DB, policyParsed.policy.trustEpoch!)))
            return err(`jurorPolicy trust epoch ${policyParsed.policy.trustEpoch} is not committed`, 422);
          const set = ComparisonSet.parse({
            id: String(b.id ?? `cmpset-${Date.now().toString(36)}`),
            title: String(b.title ?? ''), purpose: String(b.purpose ?? ''),
            context: String(b.context ?? ''), state: 'open', subjects,
            jurorPolicy: policyParsed.policy,
            roundId: b.roundId ? String(b.roundId) : undefined,
            possibilityId: b.possibilityId ? String(b.possibilityId) : undefined,
            algorithm: 'partial-bt/v1', createdAt: new Date().toISOString(),
          });
          await ledgerAppendWith(env.DB, [
            { kind: 'comparison-set', id: set.id, obj: set },
          ], { actor: 'api', kind: 'comparison.set_opened', payload: { id: set.id, subjects: subjects.length } });
          return json(set, 201);
        }
        if (seg[3] === 'import-result') {
          const set = await get<ComparisonSet>(env.DB, 'comparison-set', seg[2] ?? '');
          if (!set) return err('comparison set not found', 404);
          if (set.state === 'computed') {
            const existing = await get<ComparisonResult>(env.DB, 'comparison-result', `cmpres-${set.id}`);
            return json({ ok: true, alreadyComputed: true, result: existing });
          }
          const rows = await listWhere<Comparison>(env.DB, 'comparison', "json_extract(json,'$.setId')=?", set.id);
          const partition = await partitionByEligibility(env.DB, set.jurorPolicy, rows, (row) => row.juror);
          const body = await req.json().catch(() => null);
          const valid = validateOfflineComparisonResponse(set, partition.eligibleRows, body, partition.excluded);
          if (!valid.ok) return err(valid.error, 422);
          const closed = await computeAndStoreComparisonResult(env, set, valid.response);
          if (!closed.ok) return err(closed.error, 503);
          return json({ ok: true, lane: 'offline-cli', result: closed.result });
        }
        if (seg[3] === 'close') {
          const set = await get<ComparisonSet>(env.DB, 'comparison-set', seg[2] ?? '');
          if (!set) return err('comparison set not found', 404);
          if (set.state === 'computed') {
            const existing = await get<ComparisonResult>(env.DB, 'comparison-result', `cmpres-${set.id}`);
            return json({ ok: true, alreadyComputed: true, result: existing });
          }
          const closed = await computeAndStoreComparisonResult(env, set);
          if (!closed.ok) return err(closed.error, 503);
          return json({ ok: true, result: closed.result });
        }
      }
      // ── Venue-neutral forecast calibration ─────────────────────────
      if (seg[0] === 'forecast') {
        if (req.method === 'GET' && seg[1] === 'questions' && seg.length === 2) {
          const questions = await list<ForecastQuestion>(env.DB, 'forecast-question');
          return json({ questions });
        }
        if (req.method === 'POST' && seg[1] === 'questions' && seg.length === 2) {
          if (!authed(req, env)) return err('unauthorized', 401);
          const b = await req.json() as Record<string, unknown>;
          const possibilityId = String(b.possibilityId ?? '');
          const p = await get<Possibility>(env.DB, 'possibility', possibilityId);
          if (!p) return err('possibility not found', 404);
          if (!String(b.resolutionStatement ?? '').trim()) return err('resolutionStatement required', 422);
          const policyParsed = parseEligibilityPolicy(b.predictorPolicy);
          if (!policyParsed.ok) return err(`predictorPolicy: ${policyParsed.error}`, 422);
          if (policyParsed.policy?.mode === 'trust-epoch'
            && !(await getTrustEpochData(env.DB, policyParsed.policy.trustEpoch!)))
            return err(`predictorPolicy trust epoch ${policyParsed.policy.trustEpoch} is not committed`, 422);
          const q = ForecastQuestion.parse({
            id: String(b.id ?? `fq-${possibilityId.toLowerCase().replace(/\W+/g, '-')}-${Date.now().toString(36)}`),
            possibilityId,
            resolutionStatement: String(b.resolutionStatement),
            policyId: 'springforth.attested-completion/v1',
            predictorPolicy: policyParsed.policy,
            cutoff: String(b.cutoff ?? ''),
            minAttesters: b.minAttesters != null ? Number(b.minAttesters) : 3,
            disputeGraceHours: b.disputeGraceHours != null ? Number(b.disputeGraceHours) : 72,
            state: 'open', createdAt: new Date().toISOString(),
          });
          await ledgerAppendWith(env.DB, [
            { kind: 'forecast-question', id: q.id, obj: q },
          ], { actor: 'api', kind: 'forecast.question_opened', payload: { id: q.id, possibilityId } });
          return json(q, 201);
        }
        if (seg[1] === 'questions' && seg[2]) {
          const q = await get<ForecastQuestion>(env.DB, 'forecast-question', seg[2]);
          if (!q) return err('forecast question not found', 404);
          if (req.method === 'GET' && seg.length === 3) {
            const forecasts = (await list<Forecast>(env.DB, 'forecast')).filter((f) => f.questionId === q.id);
            const freezes = (await list<ForecastFreeze>(env.DB, 'forecast-freeze')).filter((f) => f.questionId === q.id);
            return json({ ...q, forecasts, freezes });
          }
          if (req.method === 'POST' && seg[3] === 'forecasts') {
            if (q.state !== 'open') return err(`question is ${q.state}`, 409);
            const b = await req.json() as Record<string, unknown>;
            const predictor = String(b.predictor ?? b.actor ?? '');
            const probability = Number(b.probability);
            if (!predictor || !(probability >= 0 && probability <= 1))
              return err('predictor and probability in [0,1] required', 422);
            const predictorDecision = await createEligibilityChecker(env.DB)(q.predictorPolicy, predictor);
            if (!predictorDecision.ok) return err(predictorDecision.reason, 422);
            const surface = String(b.surface ?? 'manual');
            if (!['market', 'sim', 'attestor', 'model', 'manual'].includes(surface))
              return err('surface must be market|sim|attestor|model|manual', 422);
            const now = new Date().toISOString();
            const f = Forecast.parse({
              id: `fc-${q.id}-${predictor.toLowerCase().replace(/\W+/g, '-')}-${Date.now().toString(36)}`,
              questionId: q.id, possibilityId: q.possibilityId,
              surface, source: String(b.source ?? ''), venue: b.venue ? String(b.venue) : undefined,
              predictor, probability, filedAt: now,
              externalAt: b.externalAt ? String(b.externalAt) : undefined,
              evidenceRef: b.evidenceRef ? String(b.evidenceRef) : undefined,
              modelVersion: b.modelVersion ? String(b.modelVersion) : undefined,
              liquidity: b.liquidity != null ? Number(b.liquidity) : undefined,
              volume: b.volume != null ? Number(b.volume) : undefined,
              uniqueTraders: b.uniqueTraders != null ? Number(b.uniqueTraders) : undefined,
              spread: b.spread != null ? Number(b.spread) : undefined,
              depth: b.depth != null ? Number(b.depth) : undefined,
            });
            await ledgerAppendWith(env.DB, [
              { kind: 'forecast', id: f.id, obj: f },
            ], { actor: predictor, kind: 'forecast.filed', payload: { id: f.id, questionId: q.id, probability } });
            return json(f, 201);
          }
        }
        if (req.method === 'GET' && seg[1] === 'scores') {
          const score = await get<ForecastScore>(env.DB, 'forecast-score', 'latest');
          return score ? json(score) : err('forecast scores not computed — evaluator lane required', 404);
        }
      }
      if (seg[0] === 'admin' && seg[1] === 'forecast' && req.method === 'POST') {
        if (!authed(req, env)) return err('unauthorized', 401);
        if (seg[2] === 'resolve')
          return json(await resolveForecastQuestions(env, {
            limit: Number(url.searchParams.get('limit')) || 10,
          }));
        if (seg[2] === 'score')
          return json(await computeAndStoreForecastScores(env));
      }
      if (seg[0] === 'admin' && seg[1] === 'disputes' && seg[3] === 'resolve' && req.method === 'POST') {
        if (!authed(req, env)) return err('unauthorized', 401);
        const dispute = await get<Dispute>(env.DB, 'dispute', seg[2] ?? '');
        if (!dispute) return err('dispute not found', 404);
        if (dispute.state !== 'open') return err(`dispute is ${dispute.state}`, 409);
        const b = await req.json().catch(() => ({})) as Record<string, unknown>;
        const state = String(b.state ?? 'resolved');
        if (!['resolved', 'dismissed'].includes(state)) return err('state must be resolved|dismissed', 422);
        const at = new Date().toISOString();
        const next: Dispute = { ...dispute, state: state as Dispute['state'], resolvedAt: at };
        await ledgerAppendWith(env.DB, [
          { kind: 'dispute', id: dispute.id, obj: next },
        ], {
          actor: 'api', kind: 'ops.dispute_resolved',
          payload: {
            id: dispute.id,
            targetKind: dispute.targetKind,
            targetId: dispute.targetId,
            state,
            resolutionNote: String(b.resolutionNote ?? ''),
          },
          at,
        });
        return json(next);
      }
      // ── Impact claims + attestations ────────────────────────────────
      if (seg[0] === 'claims') {
        if (req.method === 'POST' && seg.length === 1) {
          if (!authed(req, env)) return err('unauthorized', 401);
          const b = await req.json() as Record<string, unknown>;
          const p = await get<Possibility>(env.DB, 'possibility', String(b.possibilityId ?? ''));
          if (!p) return err('possibility not found', 404);
          const [nodes, checks, apps] = await Promise.all([
            list<PlanNode>(env.DB, 'plannode'),
            list<OracleCheck>(env.DB, 'oracle-check'),
            list<Appreciation>(env.DB, 'appreciation'),
          ]);
          const claim = buildClaim({
            possibility: p,
            nodes: nodes.filter((n) => n.possibilityId === p.id),
            checks: checks.filter((c) => c.nodeId && nodes.find((n) => n.id === c.nodeId)),
            appreciations: apps.filter((a) => a.possibilityId === p.id),
            id: b.id ? String(b.id) : undefined,
          });
          await ledgerAppendWith(env.DB,
            [{ kind: 'claim', id: claim.id, obj: claim }],
            { actor: 'api', kind: 'claim.built',
              payload: { id: claim.id, possibilityId: p.id } });
          return json({ ...claim, lexicon: toHypercertLexicon(claim) }, 201);
        }
        if (req.method === 'GET' && seg.length === 1) {
          const claims = await list<ImpactClaim>(env.DB, 'claim');
          if (url.searchParams.get('format') === 'lexicon')
            return json({ claims: claims.map(toHypercertLexicon) });
          return json({ claims });
        }
        const claim = await get<ImpactClaim>(env.DB, 'claim', seg[1] ?? '');
        if (!claim) return err('claim not found', 404);
        if (req.method === 'GET' && seg.length === 2) {
          const atts = (await list<Attestation>(env.DB, 'attestation'))
            .filter((a) => a.claimId === claim.id);
          if (url.searchParams.get('format') === 'lexicon')
            return json(toHypercertLexicon(claim));
          if ((req.headers.get('accept') ?? '').includes('text/html'))
            return page(req, renderClaimPage, claim, atts,
              { chainReady: !!chainCfg(env) }, langFrom(url, req.headers.get('cookie')));
          return json({ ...claim, attestations: atts });
        }
        if (req.method === 'POST' && seg[2] === 'attest') {
          const b = await req.json() as Record<string, unknown>;
          const attester = String(b.attester ?? '');
          if (!attester) return err('attester required');
          const verdict = String(b.evaluation ?? 'positive');
          const att = Attestation.parse({
            id: `att-${claim.id}-${attester.toLowerCase().replace(/\W+/g, '-')}-${Date.now().toString(36)}`,
            claimId: claim.id, attester,
            schemaRef: String(b.schemaRef ?? 'springforth.evaluation.v1'),
            payload: JSON.stringify(evaluationPayload({
              claim,
              verdict: verdict === 'negative' ? 'negative' : verdict === 'neutral' ? 'neutral' : 'positive',
              note: String(b.note ?? '').slice(0, 280),
            })),
            at: new Date().toISOString(),
          });
          await ledgerAppendWith(env.DB, [
            { kind: 'attestation', id: att.id, obj: att },
            { kind: 'claim', id: claim.id, obj: { ...claim, state: 'attested' as const } },
          ], { actor: attester, kind: 'claim.attested',
            payload: { id: claim.id, attestationId: att.id } });
          return json(att, 201);
        }
        // Hypercert metadata document — the URI mintClaim points at.
        if (req.method === 'GET' && seg[2] === 'metadata') {
          const nodes = await list<PlanNode>(env.DB, 'plannode');
          const labels = claim.nodeIds
            .map((id) => nodes.find((n) => n.id === id)?.label ?? id);
          return json({
            name: claim.workScope,
            description: `Impact claim over ${labels.join(', ') || 'coordinated work'} — evaluated via attestations, never traded.`,
            work_scope: labels,
            work_timeframe: claim.timeframe,
            contributors: claim.contributors,
            evidence: claim.oracleCheckIds.map((id) => `springforth:check:${id}`),
            artifacts: claim.artifactRefs,
            external_url: `https://springforth.widespread.workers.dev/claims/${claim.id}`,
          });
        }
        // Unsigned mintClaim calldata — account= receives the claim.
        if (req.method === 'GET' && seg[2] === 'tx') {
          const cfg = chainCfg(env);
          if (!cfg) return err('chain disabled — set CHAIN_MODE=celo-sepolia|sepolia|celo', 503);
          if (!cfg.contracts.hypercertMinter)
            return err(`hypercert minter not deployed on ${cfg.name} — mint on celo`, 409);
          const account = url.searchParams.get('account');
          if (!account || !/^0x[0-9a-fA-F]{40}$/.test(account))
            return err('account=0x… required — address receiving the claim', 400);
          return json({
            chain: cfg.name,
            tx: buildMintClaimTx({ cfg, account: account as `0x${string}`,
              metadataUri: `https://springforth.widespread.workers.dev/claims/${claim.id}/metadata` }),
            then: `POST /chain/record { kind: 'claim.mint', entityId: '${claim.id}', txHash }`,
          });
        }
        // Artizen artifact links — external work evidence on the claim.
        // The ledger payload carries uriHash, not the raw URI: the event
        // commits to the exact URL (recomputable given it) without pinning
        // a potentially-sensitive string into the append-only record —
        // the export's evidence rows hash the same way.
        if (req.method === 'POST' && seg[2] === 'artifacts') {
          const b = await req.json() as Record<string, unknown>;
          const ref = String(b.uri ?? b.ref ?? '');
          if (!/^https?:\/\//.test(ref)) return err('uri=https://… required', 422);
          const next = { ...claim, artifactRefs: [...claim.artifactRefs, ref] };
          await ledgerAppendWith(env.DB,
            [{ kind: 'claim', id: claim.id, obj: next }],
            { actor: String(b.actor ?? 'api'), kind: 'claim.artifact',
              payload: { id: claim.id, uriHash: await sha256Hex(enc(ref)) } });
          return json(next, 201);
        }
      }
      // ── Commitment pools — CLC projection lane (docs/CLC-INTEGRATION.md) ─
      // Pools and vouchers settle on CLC's Gnosis contracts; the rows
      // served here are source-tagged projections written by syncClc.
      // Native writes are retired (410 + deep link): issuance, curation,
      // and exchange belong to the CLC stack — Springforth keeps the
      // evidence, attribution, and discharge records.
      const deprecateNative = (env: Env, note: string) =>
        json({ error: `${note} — the D1-native write lane is retired; use the CLC app`,
          clcUrl: clcAppUrl(env, '/'), docs: '/docs/CLC-INTEGRATION.md' }, 410);
      if (seg[0] === 'vouchers') {
        if (req.method === 'GET' && seg.length === 1) {
          const issuer = url.searchParams.get('issuer');
          const vs = (await list<Voucher>(env.DB, 'voucher'))
            .filter((v) => !issuer || v.issuer === issuer);
          return json({ vouchers: vs });
        }
        // Issue — retired: CLC GiftableToken deployment handles issuance.
        if (req.method === 'POST' && seg.length === 1) {
          return deprecateNative(env, 'voucher issuance');
        }
        const voucher = await get<Voucher>(env.DB, 'voucher', seg[1] ?? '');
        if (!voucher) return err('voucher not found', 404);
        if (req.method === 'GET' && seg.length === 2) {
          const [holdings, redemptions] = await Promise.all([
            listWhere<VoucherHolding>(env.DB, 'voucher-holding',
              'json_extract(json,\'$.voucherId\')=?', voucher.id),
            listWhere<VoucherRedemption>(env.DB, 'redemption',
              'json_extract(json,\'$.voucherId\')=?', voucher.id),
          ]);
          return json({ ...voucher, holdings, redemptions });
        }
        // Transfer — retired: circulation happens on-chain via CLC.
        if (req.method === 'POST' && seg[2] === 'transfer') {
          return deprecateNative(env, 'voucher transfer');
        }
        // Issuer lifecycle — retired: issuer-side, on-chain.
        if (req.method === 'POST' && seg[2] === 'state') {
          return deprecateNative(env, 'voucher state change');
        }
        // Redeem — the redemption *record* stays ours (the discharge
        // receipt CLC's model calls for). For CLC-projected vouchers the
        // record is a redemption request; the token return-transfer is
        // on-chain (chainRef may carry its txHash) and mirrored balances
        // are not authoritative, so no holding debit is enforced.
        if (req.method === 'POST' && seg[2] === 'redeem') {
          const b = await req.json() as Record<string, unknown>;
          const holder = String(b.holder ?? '');
          const amount = Number(b.amount);
          if (!holder || !(amount > 0)) return err('holder + positive amount required', 422);
          const now = new Date().toISOString();
          const writes: { kind: string; id: string; obj: unknown }[] = [];
          if (voucher.source !== 'clc') {
            if (holder.startsWith('pool:')) {
              const pool = await get<CommitmentPool>(env.DB, 'commitment-pool', holder.slice(5));
              if (!pool || pool.operator !== String(b.actor ?? ''))
                return err('pool redemptions need actor = pool operator', 403);
            }
            const hId = holdingId(holder, voucher.id);
            const h = await get<VoucherHolding>(env.DB, 'voucher-holding', hId);
            if (!h || h.amount < amount)
              return err(`insufficient ${voucher.id} balance`, 409);
            writes.push({ kind: 'voucher-holding', id: hId,
              obj: { ...h, amount: h.amount - amount, updatedAt: now } });
          }
          const red = VoucherRedemption.parse({
            id: `red-${voucher.id}-${Date.now().toString(36)}`,
            voucherId: voucher.id, holder, amount,
            note: String(b.note ?? ''), at: now,
            chainRef: b.chainRef ? String(b.chainRef) : undefined,
          });
          writes.push({ kind: 'redemption', id: red.id, obj: red });
          await ledgerAppendWith(env.DB, writes,
            { actor: holder, kind: 'voucher.redeemed',
              payload: { id: red.id, voucherId: voucher.id, holder, amount,
                chainRef: red.chainRef } });
          return json({ ...red,
            clcUrl: voucher.source === 'clc' ? clcAppUrl(env, '/') : undefined }, 201);
        }
      }
      if (seg[0] === 'redemptions') {
        if (req.method === 'GET' && seg.length === 1) {
          const state = url.searchParams.get('state');
          const rs = (await list<VoucherRedemption>(env.DB, 'redemption'))
            .filter((r) => !state || r.state === state);
          return json({ redemptions: rs });
        }
        const red = await get<VoucherRedemption>(env.DB, 'redemption', seg[1] ?? '');
        if (!red) return err('redemption not found', 404);
        // Issuer resolves — fulfillment attested by the party who owed.
        if (req.method === 'POST' && seg[2] === 'resolve') {
          const b = await req.json() as Record<string, unknown>;
          const voucher = await get<Voucher>(env.DB, 'voucher', red.voucherId);
          if (!voucher || voucher.issuer !== String(b.resolver ?? ''))
            return err('issuer only', 403);
          const state = String(b.state ?? '');
          if (red.state !== 'outstanding') return err(`redemption is ${red.state}`, 409);
          if (!['fulfilled', 'rejected'].includes(state))
            return err('state = fulfilled|rejected', 422);
          const next = { ...red, state: state as VoucherRedemption['state'],
            resolvedAt: new Date().toISOString(), resolvedBy: voucher.issuer };
          await ledgerAppendWith(env.DB,
            [{ kind: 'redemption', id: red.id, obj: next }],
            { actor: voucher.issuer, kind: 'voucher.redemption_resolved',
              payload: { id: red.id, voucherId: red.voucherId, state } });
          return json(next);
        }
      }
      if (seg[0] === 'pools') {
        if (req.method === 'GET' && seg.length === 1) {
          const pools = await list<CommitmentPool>(env.DB, 'commitment-pool');
          return json({ pools });
        }
        // Pool create — retired: pools deploy as CLC SwapPool contracts
        // (admin deployment lane: POST /admin/clc/pool).
        if (req.method === 'POST' && seg.length === 1) {
          return deprecateNative(env, 'pool creation');
        }
        const pool = await get<CommitmentPool>(env.DB, 'commitment-pool', seg[1] ?? '');
        if (!pool) return err('pool not found', 404);
        if (req.method === 'GET' && seg.length === 2) {
          const [inventory, exchanges] = await Promise.all([
            listWhere<VoucherHolding>(env.DB, 'voucher-holding',
              'json_extract(json,\'$.holder\')=?', poolHolder(pool.id)),
            listWhere<PoolExchange>(env.DB, 'pool-exchange',
              'json_extract(json,\'$.poolId\')=?', pool.id),
          ]);
          const protocolFees = await listWhere<VoucherHolding>(env.DB, 'voucher-holding',
            'json_extract(json,\'$.holder\')=?', protocolHolder(pool.protocolFeeSink));
          return json({ ...pool, inventory, protocolFees,
            exchanges: exchanges.length });
        }
        // Quote — the chain's getAmountOut is authoritative. For
        // CLC-projected pools we read it live on Gnosis; `amount` is the
        // raw integer amount of the give-voucher's smallest unit.
        if (req.method === 'GET' && seg[2] === 'quote') {
          const give = url.searchParams.get('give') ?? '';
          const receive = url.searchParams.get('receive') ?? '';
          const amountRaw = url.searchParams.get('amount') ?? '';
          const clcUrl = clcAppUrl(env, '/');
          if (pool.source !== 'clc' || !pool.chainAddress)
            return json({ clcUrl, note:
              'native quote retired — this pool is a local/legacy record; CLC quotes are authoritative' }, 422);
          const giveAddr = give.replace(/^clc-/, ''), recvAddr = receive.replace(/^clc-/, '');
          if (!/^0x[0-9a-fA-F]{40}$/.test(giveAddr) || !/^0x[0-9a-fA-F]{40}$/.test(recvAddr)
            || !/^\d+$/.test(amountRaw))
            return err('give/receive = voucher id or 0x address, amount = raw integer', 422);
          try {
            const client = publicClientFor(GNOSIS, env.GNOSIS_RPC);
            const out = await client.readContract({
              address: pool.chainAddress as `0x${string}`,
              abi: swapPoolGetAmountOutAbi,
              functionName: 'getAmountOut',
              args: [recvAddr as `0x${string}`, giveAddr as `0x${string}`, BigInt(amountRaw)],
            });
            return json({ poolId: pool.id, give, receive, amount: amountRaw,
              amountOut: (out as bigint).toString(), chainId: GNOSIS.chainId,
              clcUrl, source: 'getAmountOut' });
          } catch (e) {
            return err(`getAmountOut failed: ${String(e).slice(0, 200)}`, 502);
          }
        }
        // Curation/state/exchange writes — retired: CLC's SwapPool
        // contracts own them (tokenRegistry, seal(), withdraw).
        if (req.method === 'POST' && ['curate', 'state', 'exchange'].includes(seg[2] ?? '')) {
          return deprecateNative(env, `pool ${seg[2]}`);
        }
      }
      // ── CLC transaction attribution (docs/CLC-INTEGRATION.md) ──────
      // A relayed/submitted CLC tx is recorded so activity can be
      // attributed to the possibility/actor that coordinated it. The
      // record is queryable; the ledger event is the observation evidence.
      if (seg[0] === 'clc' && seg[1] === 'track' && req.method === 'POST') {
        const b = await req.json() as Record<string, unknown>;
        const trackingId = String(b.trackingId ?? '');
        const txHash = String(b.txHash ?? '');
        if (!trackingId && !txHash) return err('trackingId or txHash required', 422);
        const id = `track-${(txHash || trackingId).toLowerCase()}`;
        const rec = {
          id, trackingId: trackingId || undefined, txHash: txHash || undefined,
          possibilityId: b.possibilityId ? String(b.possibilityId) : undefined,
          actor: String(b.actor ?? 'anonymous'),
          status: 'submitted' as const,
          chainId: CLC_CHAIN_ID,
          at: new Date().toISOString(),
        };
        await ledgerAppendWith(env.DB,
          [{ kind: 'clc-track', id, obj: rec }],
          { actor: rec.actor, kind: 'clc.tx.tracked',
            payload: { id, trackingId: trackingId || undefined, txHash: txHash || undefined,
              possibilityId: rec.possibilityId } });
        return json(rec, 201);
      }
      if (seg[0] === 'clc' && seg[1] === 'tracks' && req.method === 'GET') {
        return json({ tracks: await list(env.DB, 'clc-track') });
      }
      // ── Admin lanes — ADMIN_TOKEN-gated ────────────────────────────
      // POST /admin/possibilities/:id/flags — stamps the classification
      // fields on an existing card (sample/round/cohort/arm/facilitation/
      // demo). These are data-labeling fields, not card content — the
      // pilot's sample rows predate them (2026-11 DizAstraDex: sample
      // declarations read indistinguishable from Mars-cohort rows), so
      // this lane exists to label them retroactively. Ledger-attributed.
      if (seg[0] === 'admin' && seg[1] === 'possibilities' && seg[3] === 'flags' && req.method === 'POST') {
        if (!authed(req, env)) return err('unauthorized', 401);
        const p = await get<Possibility>(env.DB, 'possibility', seg[2] ?? '');
        if (!p) return err('not found', 404);
        const b = await req.json() as Record<string, unknown>;
        const set: Record<string, unknown> = {};
        for (const f of ['round', 'cohort', 'occasion'] as const)
          if (b[f] !== undefined) { if (b[f] !== null && typeof b[f] !== 'string') return err(`${f} must be string|null`, 422); set[f] = b[f] ?? undefined; }
        for (const f of ['sample', 'demo'] as const)
          if (b[f] !== undefined) { if (typeof b[f] !== 'boolean') return err(`${f} must be boolean`, 422); set[f] = b[f] ? true : undefined; }
        for (const f of ['arm', 'facilitation'] as const)
          if (b[f] !== undefined) {
            if (b[f] === null) set[f] = undefined;
            else if (!Possibility.shape[f].safeParse(b[f]).success) return err(`bad ${f}`, 422);
            else set[f] = b[f];
          }
        if (!Object.keys(set).length) return err('nothing to set', 422);
        await put(env.DB, 'possibility', p.id, Possibility.parse({ ...p, ...set }));
        await ledgerAppend(env.DB, 'admin', 'possibility.flags', { id: p.id, set });
        return json({ ok: true, id: p.id, set });
      }
      // ── CLC admin lanes — ADMIN_TOKEN-gated; service-token writes ──
      if (seg[0] === 'admin' && seg[1] === 'clc' && seg[2] === 'sync' && req.method === 'POST') {
        if (!authed(req, env)) return err('unauthorized', 401);
        // ?budget=N overrides the upstream-fetch cap — for verifying
        // resume behavior and for invocations with known headroom.
        const b = Number(new URL(req.url).searchParams.get('budget'));
        return json(await syncClc(env, Number.isFinite(b) && b > 0 ? { budget: b } : undefined));
      }
      // Deploy a CLC SwapPool proxy via clc-core's deployment queue.
      // Body is the vendored PoolDeployPayload shape; returns the otx
      // trackingId — POST /clc/track attributes the deployment.
      if (seg[0] === 'admin' && seg[1] === 'clc' && seg[2] === 'pool' && req.method === 'POST') {
        if (!authed(req, env)) return err('unauthorized', 401);
        const clc = clcAuthedClient(env);
        if (!clc) return err('CLC_SERVICE_TOKEN not configured', 503);
        const b = await req.json() as Record<string, unknown>;
        for (const f of ['name', 'symbol', 'owner', 'quoterType', 'unitOfAccount', 'description'])
          if (!b[f]) return err(`${f} required`, 422);
        const { trackingId } = await clc.deploy.deployPool(b as unknown as PoolDeployPayload);
        await ledgerAppend(env.DB, 'admin', 'clc.pool.deploy_requested',
          { trackingId, name: String(b.name), owner: String(b.owner) });
        return json({ trackingId, track: `/clc/track`,
          statusUrl: `${env.CLC_API ?? 'https://api.cosmolocal.credit'}/api/v2/otx/track/${trackingId}` }, 201);
      }
      // ── Attestation on-chain publish ────────────────────────────────
      if (seg[0] === 'attestations' && req.method === 'GET' && seg[2] === 'tx') {
        const att = await get<Attestation>(env.DB, 'attestation', seg[1] ?? '');
        if (!att) return err('attestation not found', 404);
        const cfg = chainCfg(env);
        if (!cfg) return err('chain disabled — set CHAIN_MODE=celo-sepolia|sepolia|celo', 503);
        const schemaUid = url.searchParams.get('schemaUid');
        if (!schemaUid || !/^0x[0-9a-fA-F]{64}$/.test(schemaUid))
          return err('schemaUid=0x… required — register the schema via EAS SchemaRegistry first', 400);
        const payload = JSON.parse(att.payload) as { schema: string; values: Record<string, unknown> };
        const recipient = url.searchParams.get('recipient') ?? undefined;
        return json({
          chain: cfg.name, schemaRef: att.schemaRef,
          tx: buildAttestTx({ cfg, schemaUid: schemaUid as `0x${string}`,
            schema: payload.schema, values: payload.values,
            recipient: recipient as `0x${string}` | undefined }),
          then: `POST /chain/record { kind: 'attestation.publish', entityId: '${att.id}', txHash }`,
        });
      }
      // ── Retro rounds — badgeholders from EigenTrust ─────────────────
      if (seg[0] === 'retro') {
        if (req.method === 'POST' && seg.length === 1) {
          if (!authed(req, env)) return err('unauthorized', 401);
          const b = await req.json() as Record<string, unknown>;
          const rr = RetroRound.parse({
            id: String(b.id ?? `retro-${Date.now().toString(36)}`),
            title: String(b.title ?? ''), fund: b.fund,
            claimIds: b.claimIds ?? [], badgeholderCount: b.badgeholderCount,
            pointsPerBallot: b.pointsPerBallot,
            ballotClose: String(b.ballotClose), state: 'open',
            trustEpoch: (await ensureTrustEpoch(env))?.epoch,
          });
          await put(env.DB, 'retroround', rr.id, rr);
          await ledgerAppend(env.DB, 'api', 'retro.opened', { id: rr.id });
          return json(rr, 201);
        }
        if (req.method === 'GET' && seg.length === 1)
          return json(await loadRetro(env));
        const rr = await get<RetroRound>(env.DB, 'retroround', seg[1] ?? '');
        if (!rr) return err('retro round not found', 404);
        const ballots = (await list<RetroBallot>(env.DB, 'retroballot'))
          .filter((x) => x.roundId === rr.id);
        if (req.method === 'GET' && seg[2] === 'allocation') {
          const snapshot = await getAllocationSnapshot(env, 'retro-round', rr.id);
          const data = await getAllocationSnapshotData(env, 'retro-round', rr.id);
          if (seg.length === 3) {
            if (!snapshot || !data)
              return json({ roundId: rr.id, status: 'live-preview', tally: tallyRound(rr, ballots) });
            return json({
              roundId: rr.id, status: 'frozen-recomputable', snapshot, output: data.output,
              links: {
                inputs: `/retro/${rr.id}/allocation/inputs.json`,
                outputs: `/retro/${rr.id}/allocation/outputs.json`,
                sensitivity: `/retro/${rr.id}/allocation/sensitivity.json`,
                counterfactuals: `/retro/${rr.id}/allocation/counterfactuals.json`,
                verify: `/retro/${rr.id}/allocation/verify`,
              },
            });
          }
          if (!snapshot || !data) return err('allocation snapshot not found — round is legacy unfrozen or still open', 404);
          if (seg[3] === 'inputs.json') return json(data.input);
          if (seg[3] === 'outputs.json') return json(data.output);
          if (seg[3] === 'sensitivity.json') return json(data.sensitivity ?? { unavailable: 'no sensitivity package' });
          if (seg[3] === 'counterfactuals.json') return json(data.counterfactuals ?? { unavailable: 'no counterfactual package' });
          if (seg[3] === 'verify') return json(await verifyRetroSnapshot(env, rr));
          return err('unknown allocation artifact', 404);
        }
        if (req.method === 'GET' && seg.length === 2) {
          const frozen = await getAllocationSnapshotData(env, 'retro-round', rr.id);
          const tally = rr.state !== 'open' && frozen
            ? (frozen.output.rows ?? []) as ReturnType<typeof tallyRound>
            : tallyRound(rr, ballots);
          return json({ ...rr, ballots, tally });
        }
        if (req.method === 'POST' && seg[2] === 'vote') {
          if (rr.state !== 'open') return err(`round is ${rr.state}`, 409);
          const b = await req.json() as Record<string, unknown>;
          const holder = String(b.badgeholder ?? '');
          // Pinned epoch → badgeholders derive from its committed edges,
          // not the graph at vote time — the cohort is checkable.
          const pinnedEdges = rr.trustEpoch != null
            ? await epochEdges(env.DB, rr.trustEpoch) : null;
          if (rr.trustEpoch != null && !pinnedEdges)
            return err('pinned trust epoch data missing', 500);
          const edges = pinnedEdges
            ?? trustEdges(await list<Appreciation>(env.DB, 'appreciation'));
          if (!badgeholders(edges, rr.badgeholderCount).includes(holder))
            return err('not a badgeholder for this round', 403);
          const ballot = RetroBallot.parse({
            id: `ballot-${rr.id}-${holder.toLowerCase().replace(/\W+/g, '-')}`,
            roundId: rr.id, badgeholder: holder,
            weights: b.weights ?? {}, at: new Date().toISOString(),
          });
          await put(env.DB, 'retroballot', ballot.id, ballot);
          await ledgerAppend(env.DB, holder, 'retro.ballot', { roundId: rr.id });
          return json(ballot, 201);
        }
        if (req.method === 'POST' && seg[2] === 'tally') {
          if (!authed(req, env)) return err('unauthorized', 401);
          if (rr.state !== 'open') return err(`round is ${rr.state}`, 409);
          const frozen = await freezeRetroAllocation(env, rr);
          return json({
            ...rr, state: 'tallied', tally: frozen.tally,
            allocationSnapshot: frozen.snapshot,
          });
        }
      }
      // ── Assurance pledges on possibility cards ──────────────────────
      if (req.method === 'POST' && seg[0] === 'possibilities' && seg[2] === 'pledge') {
        const p = await get<Possibility>(env.DB, 'possibility', seg[1] ?? '');
        if (!p) return err('possibility not found', 404);
        const ct = req.headers.get('content-type') ?? '';
        const b = ct.includes('form')
          ? Object.fromEntries((await req.formData()).entries())
          : await req.json() as Record<string, unknown>;
        const pledger = String(b.pledger ?? b.actor ?? '');
        const amount = Number(b.amount ?? 0);
        if (!pledger || !(amount > 0)) return err('pledger and positive amount required');
        const eff = effectiveStatus(p);
        if (eff === 'expired' || eff === 'completed')
          return err(`possibility is ${eff}`, 409);
        const pledge = Pledge.parse({
          id: `pl-${p.id}-${pledger.toLowerCase().replace(/\W+/g, '-')}-${Date.now().toString(36)}`,
          possibilityId: p.id, needNodeId: b.needNodeId ? String(b.needNodeId) : undefined,
          pledger, amount, currency: String(b.currency ?? 'USD'),
          state: 'pending', stateAt: new Date().toISOString(),
        });
        await put(env.DB, 'pledge', pledge.id, pledge);
        await ledgerAppend(env.DB, pledger, 'pledge.pending',
          { id: pledge.id, possibilityId: p.id, amount, currency: pledge.currency });
        const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
        return wantsHtml
          ? new Response(null, { status: 303, headers: { location: `/possibilities#${p.id}` } })
          : json(pledge, 201);
      }
      if (req.method === 'GET' && seg[0] === 'pledges')
        return json({ pledges: await list<Pledge>(env.DB, 'pledge') });
      if (req.method === 'GET' && seg[0] === 'advances')
        return json({ advances: await list<Advance>(env.DB, 'advance') });
      if (req.method === 'GET' && seg[0] === 'disruptions')
        return json({ disruptions: await list<Disruption>(env.DB, 'disruption') });
      // Advance state transitions — offered → held → disbursed →
      // spent|returned (advanceCan). 'spent' requires use-evidence — the
      // MKT-03 "what confirms the resource was used" field.
      if (req.method === 'POST' && seg[0] === 'advances' && seg[2] === 'state') {
        const a = await get<Advance>(env.DB, 'advance', seg[1] ?? '');
        if (!a) return err('advance not found', 404);
        const b = await req.json() as Record<string, unknown>;
        const actor = String(b.actor ?? '');
        if (!actor) return err('actor required');
        if (actor !== a.sponsor && actor !== a.holder)
          return err('only the sponsor or holder moves an advance', 403);
        const to = String(b.to ?? '');
        if (!advanceCan(a.state, to as never))
          return err(`cannot move ${a.state} → ${to}`, 409);
        if (to === 'spent' && !String(b.evidence ?? '').trim())
          return err('spent requires evidence of use', 400);
        const next = Advance.parse({
          ...a, state: to, stateAt: new Date().toISOString(),
          evidence: String(b.evidence ?? a.evidence).slice(0, 1000),
        });
        await put(env.DB, 'advance', a.id, next);
        await ledgerAppend(env.DB, actor, `advance.${to}`,
          { id: a.id, possibilityId: a.possibilityId });
        return json(next);
      }
      // Resolve a disruption — declarer or council marks it handled;
      // the resolution (and who) lands on the ledger.
      if (req.method === 'POST' && seg[0] === 'disruptions' && seg[2] === 'resolve') {
        const d = await get<Disruption>(env.DB, 'disruption', seg[1] ?? '');
        if (!d) return err('disruption not found', 404);
        if (d.resolvedAt) return err('already resolved', 409);
        const b = await req.json() as Record<string, unknown>;
        const actor = String(b.actor ?? '');
        if (!actor) return err('actor required');
        const p = await get<Possibility>(env.DB, 'possibility', d.possibilityId);
        const seated = p ? (await listWhere<CouncilSeat>(env.DB, 'council-seat',
          "json_extract(json,'$.possibilityId') = ?", p.id))
          .some((s) => s.actor === actor) : false;
        if (!p || (actor !== p.declarerId && !seated))
          return err('resolution is declarer or council only', 403);
        const next = Disruption.parse({
          ...d, resolvedAt: new Date().toISOString(),
          decisionId: typeof b.decisionId === 'string' ? b.decisionId : d.decisionId,
        });
        await put(env.DB, 'disruption', d.id, next);
        await ledgerAppend(env.DB, actor, 'disruption.resolved',
          { id: d.id, possibilityId: d.possibilityId, kind: d.kind });
        return json(next);
      }
      // Pledge disposition (MKT-03: "what happens to existing
      // contributions?" after a rescope/disruption). The pledger picks:
      // hold, release-on-delivery, or refund. 'refund' moves a bound or
      // pending pledge to refunded now.
      if (req.method === 'POST' && seg[0] === 'pledges' && seg[2] === 'disposition') {
        const pl = await get<Pledge>(env.DB, 'pledge', seg[1] ?? '');
        if (!pl) return err('pledge not found', 404);
        const b = await req.json() as Record<string, unknown>;
        const actor = String(b.actor ?? '');
        if (actor !== pl.pledger)
          return err('only the pledger sets disposition', 403);
        const d = String(b.disposition ?? '');
        if (!['hold', 'release-on-delivery', 'refund'].includes(d))
          return err('disposition must be hold|release-on-delivery|refund');
        const iso = new Date().toISOString();
        const next = Pledge.parse({
          ...pl, disposition: d as Pledge['disposition'],
          ...(d === 'refund' && (pl.state === 'pending' || pl.state === 'bound')
            ? { state: 'refunded', stateAt: iso } : {}),
        });
        await put(env.DB, 'pledge', pl.id, next);
        await ledgerAppend(env.DB, actor, 'pledge.disposition',
          { id: pl.id, possibilityId: pl.possibilityId, disposition: d });
        if (next.state !== pl.state)
          await ledgerAppend(env.DB, actor, `pledge.${next.state}`,
            { id: pl.id, possibilityId: pl.possibilityId });
        return json(next);
      }
      // ── Council + forum — deliberation scoped to a live card ───────
      // Verifiers self-seat on quorum/completed cards; sponsors seat via
      // bound pledge (sweepPossibilities); declarer/participants auto-seat.
      if (req.method === 'POST' && seg[0] === 'possibilities' && seg[2] === 'council') {
        const p = await get<Possibility>(env.DB, 'possibility', seg[1] ?? '');
        if (!p) return err('possibility not found', 404);
        const ct = req.headers.get('content-type') ?? '';
        const b = ct.includes('form')
          ? Object.fromEntries((await req.formData()).entries())
          : await req.json() as Record<string, unknown>;
        const actor = String(b.actor ?? '');
        if (!actor) return err('actor required');
        const eff = effectiveStatus(p);
        if (eff !== 'quorum' && eff !== 'completed')
          return err('the council chamber opens at quorum', 409);
        const iso = new Date().toISOString();
        const seated = await seatCouncil(env, p.id, actor, 'verifier', iso);
        if (seated)
          await ledgerAppend(env.DB, actor, 'council.seated',
            { id: p.id, actor, role: 'verifier', selfDeclared: true });
        const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
        return wantsHtml
          ? new Response(null, { status: 303, headers: { location: `/possibilities#${p.id}` } })
          : json({ id: `seat-${p.id}-${actor.toLowerCase().replace(/\W+/g, '-')}-verifier`, seated }, 201);
      }
      // Forum posts — quorum/completed only, council members only, every
      // post ledger-attributed. `parentId` threads replies.
      if (req.method === 'POST' && seg[0] === 'possibilities' && seg[2] === 'forum') {
        const p = await get<Possibility>(env.DB, 'possibility', seg[1] ?? '');
        if (!p) return err('possibility not found', 404);
        const ct = req.headers.get('content-type') ?? '';
        const b = ct.includes('form')
          ? Object.fromEntries((await req.formData()).entries())
          : await req.json() as Record<string, unknown>;
        const actor = String(b.actor ?? ''), text = String(b.text ?? '').slice(0, 600).trim();
        if (!actor || !text) return err('actor and text required');
        const eff = effectiveStatus(p);
        if (eff !== 'quorum' && eff !== 'completed')
          return err('the forum opens at quorum', 409);
        const seats = (await list<CouncilSeat>(env.DB, 'council-seat'))
          .filter((s) => s.possibilityId === p.id);
        if (!seats.some((s) => s.actor === actor))
          return err('forum posts are council-only — join the council first', 403);
        const kind = (['note', 'evidence', 'objection', 'review'] as const)
          .includes(b.kind as 'note') ? b.kind as ForumPost['kind'] : 'note';
        const parentId = b.parentId ? String(b.parentId) : undefined;
        if (parentId) {
          const parent = await get<ForumPost>(env.DB, 'forum-post', parentId);
          if (!parent || parent.possibilityId !== p.id) return err('parent post not found on this card', 422);
        }
        const post = ForumPost.parse({
          id: `fp-${p.id}-${actor.toLowerCase().replace(/\W+/g, '-')}-${Date.now().toString(36)}`,
          possibilityId: p.id, parentId, actor, kind, text, at: new Date().toISOString(),
        });
        await put(env.DB, 'forum-post', post.id, post);
        await ledgerAppend(env.DB, actor, 'forum.posted',
          { id: post.id, possibilityId: p.id, kind });
        const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
        return wantsHtml
          ? new Response(null, { status: 303, headers: { location: `/possibilities#${p.id}` } })
          : json(post, 201);
      }
      if (req.method === 'GET' && seg[0] === 'councils')
        return json({ seats: await list<CouncilSeat>(env.DB, 'council-seat') });
      if (req.method === 'GET' && seg[0] === 'forum')
        return json({ posts: await list<ForumPost>(env.DB, 'forum-post') });
      // Council decisions — the decision matrix as an auditable record
      // layer. Respond + resolve ride the same council gate as forum
      // writes: only seats on the decision's card may act.
      if (seg[0] === 'decisions') {
        if (req.method === 'GET' && seg.length === 1)
          return json({ decisions: await list<CouncilDecision>(env.DB, 'decision') });
        const d = await get<CouncilDecision>(env.DB, 'decision', seg[1] ?? '');
        if (!d) return err('decision not found', 404);
        const ct = req.headers.get('content-type') ?? '';
        const b = ct.includes('form')
          ? Object.fromEntries((await req.formData()).entries())
          : req.method === 'POST' ? await req.json() as Record<string, unknown> : {};
        const actor = String(b.actor ?? '');
        const councilOk = async () =>
          (await list<CouncilSeat>(env.DB, 'council-seat'))
            .some((s) => s.possibilityId === d.possibilityId && s.actor === actor);
        // Input — support / objection / input on an open decision.
        if (req.method === 'POST' && seg[2] === 'respond') {
          const kind = String(b.kind ?? 'input');
          if (!actor) return err('actor required');
          if (!['support', 'objection', 'input'].includes(kind))
            return err('kind must be support|objection|input');
          if (d.state !== 'open') return err(`decision is ${d.state}`, 409);
          if (!(await councilOk()))
            return err('responses are council-only', 403);
          const next = CouncilDecision.parse({ ...d,
            responses: [...d.responses, {
              actor, kind: kind as 'support' | 'objection' | 'input',
              text: String(b.text ?? '').slice(0, 600), at: new Date().toISOString(),
            }] });
          await put(env.DB, 'decision', d.id, next);
          await ledgerAppend(env.DB, actor, 'decision.responded',
            { id: d.id, possibilityId: d.possibilityId, kind });
          const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
          return wantsHtml
            ? new Response(null, { status: 303, headers: { location: `/possibilities#${d.possibilityId}` } })
            : json(next, 201);
        }
        // Resolve — outcome + mandatory rationale (the storyboard "why").
        // Advice/empowered resolve through the named decider when set;
        // consent refuses to close while objections stand.
        if (req.method === 'POST' && seg[2] === 'resolve') {
          const outcome = String(b.outcome ?? '').slice(0, 600).trim();
          const rationale = String(b.rationale ?? '').slice(0, 600).trim();
          if (!actor || !outcome || !rationale)
            return err('actor, outcome and rationale required');
          if (d.state !== 'open') return err(`decision is ${d.state}`, 409);
          if (!(await councilOk()))
            return err('resolutions are council-only', 403);
          if ((d.mode === 'advice' || d.mode === 'empowered')
            && d.decider && actor !== d.decider)
            return err(`mode ${d.mode} resolves through the decider`, 403);
          const objections = d.responses.filter((r) => r.kind === 'objection').length;
          if (d.mode === 'consent' && objections)
            return err(`consent is blocked by ${objections} open objection(s) — integrate or withdraw`, 409);
          const next = CouncilDecision.parse({ ...d, state: 'decided',
            outcome, rationale, decidedAt: new Date().toISOString() });
          await put(env.DB, 'decision', d.id, next);
          await ledgerAppend(env.DB, actor, 'decision.resolved',
            { id: d.id, possibilityId: d.possibilityId, mode: d.mode });
          const wantsHtml = ct.includes('form') || (req.headers.get('accept') ?? '').includes('text/html');
          return wantsHtml
            ? new Response(null, { status: 303, headers: { location: `/possibilities#${d.possibilityId}` } })
            : json(next, 201);
        }
        if (req.method === 'GET' && seg.length === 2) return json(d);
      }
      // Test cards — anyone proposes or takes one on; resolution rides
      // the council gate (pre-quorum, when no seats exist, the card's
      // declarer resolves as steward — the only steward a card has).
      if (seg[0] === 'tests') {
        if (req.method === 'GET' && seg.length === 1)
          return json({ tests: await list<TestCard>(env.DB, 'test') });
        const tc = await get<TestCard>(env.DB, 'test', seg[1] ?? '');
        if (!tc) return err('test not found', 404);
        const ct = req.headers.get('content-type') ?? '';
        const b = ct.includes('form')
          ? Object.fromEntries((await req.formData()).entries())
          : req.method === 'POST' ? await req.json() as Record<string, unknown> : {};
        const actor = String(b.actor ?? '');
        const wantsHtml = () => ct.includes('form')
          || (req.headers.get('accept') ?? '').includes('text/html');
        // Take it on — "whoever's motivated should do that".
        if (req.method === 'POST' && seg[2] === 'run') {
          if (!actor) return err('actor required');
          if (tc.state !== 'proposed') return err(`test is ${tc.state}`, 409);
          const next = TestCard.parse({ ...tc, state: 'running', runner: actor });
          await put(env.DB, 'test', tc.id, next);
          await ledgerAppend(env.DB, actor, 'test.running',
            { id: tc.id, possibilityId: tc.possibilityId });
          return wantsHtml()
            ? new Response(null, { status: 303, headers: { location: `/possibilities#${tc.possibilityId}` } })
            : json(next, 201);
        }
        // Resolve — passed|failed + the inference, on the record.
        if (req.method === 'POST' && seg[2] === 'resolve') {
          const outcome = String(b.outcome ?? '');
          const inference = String(b.inference ?? b.result ?? '').slice(0, 600).trim();
          if (!actor || !inference || !['passed', 'failed'].includes(outcome))
            return err('actor, outcome (passed|failed) and inference required');
          if (tc.state !== 'proposed' && tc.state !== 'running')
            return err(`test is ${tc.state}`, 409);
          const seats = await listWhere<CouncilSeat>(env.DB, 'council-seat',
            `json_extract(json,'$.possibilityId') = ?`, tc.possibilityId);
          const ok = seats.length ? seats.some((s) => s.actor === actor)
            : actor === (await get<Possibility>(env.DB, 'possibility', tc.possibilityId))?.declarerId;
          if (!ok) return err(seats.length
            ? 'resolutions are council-only — hold a seat first'
            : 'pre-quorum only the declarer resolves', 403);
          const iso = new Date().toISOString();
          const next = TestCard.parse({ ...tc, state: outcome as 'passed' | 'failed',
            result: { actor, text: inference, at: iso }, resolvedAt: iso });
          await put(env.DB, 'test', tc.id, next);
          await ledgerAppend(env.DB, actor, 'test.resolved',
            { id: tc.id, possibilityId: tc.possibilityId, outcome });
          return wantsHtml()
            ? new Response(null, { status: 303, headers: { location: `/possibilities#${tc.possibilityId}` } })
            : json(next, 201);
        }
        if (req.method === 'GET' && seg.length === 2) return json(tc);
      }
      // Open questions — the engaged-curiosity index across all cards.
      if (req.method === 'GET' && seg[0] === 'questions' && seg.length === 1)
        return json({ questions: await list<Question>(env.DB, 'question') });
      // ── /map — the geography surface. Server-rendered SVG, no tiles,
      // no CDN, no JS — markers link into the deck.
      if (req.method === 'GET' && seg[0] === 'map' && seg.length === 1) {
        const [poss, nodes] = await Promise.all([
          list<Possibility>(env.DB, 'possibility'), list<PlanNode>(env.DB, 'plannode'),
        ]);
        const now = Date.now();
        const markers: { id: string; lat: number; lon: number; status: string; title: string; href: string }[] = [];
        const unlocated: { id: string; title: string; place?: string }[] = [];
        for (const p of poss) {
          const g = resolvePlace(p, nodes);
          if (g) markers.push({ id: p.id, lat: g.lat, lon: g.lon,
            status: effectiveStatus(p, now), title: p.title, href: `/possibilities#${p.id}` });
          else unlocated.push({ id: p.id, title: p.title, place: p.place });
        }
        // Evidence layer — field reports / planting records carry their own
        // h3 (Sarafu field reports, Treegens). Possibility-owned nodes are
        // excluded: their card already marks the spot.
        const evidence = nodes
          .filter((n) => n.kind === 'action' && n.h3 && isValidCell(n.h3)
            && !n.source?.startsWith('possibility:'))
          .map((n) => {
            const [lat, lon] = cellToLatLng(n.h3!);
            return { id: n.id, lat, lon, status: 'evidence', title: n.label,
              href: `/collaborate?node=${encodeURIComponent(n.id)}` };
          });
        const lang = langFrom(url, req.headers.get('cookie'));
        return wantsHtml(req)
          ? page(req, renderMapPage, { lang, markers, evidence, unlocated })
          : json({ markers, evidence, unlocated });
      }
      // ── Chain lane — status + tx recording + confirmation mirror ────
      if (seg[0] === 'chain') {
        const cfg = chainCfg(env);
        if (req.method === 'GET' && seg.length === 1) {
          const pending = await list<ChainTx>(env.DB, 'chaintx');
          return json({
            mode: env.CHAIN_MODE ?? 'off',
            ...(cfg ? { chain: cfg.name, chainId: cfg.chainId,
              explorer: cfg.explorer, contracts: cfg.contracts } : {}),
            pending: pending.filter((t) => t.status === 'submitted').length,
            flow: 'GET tx endpoints build unsigned calldata → wallet signs+submits → POST /chain/record → hourly cron confirms receipts',
          });
        }
        if (req.method === 'GET' && seg[1] === 'pending')
          return json({ pending: await list<ChainTx>(env.DB, 'chaintx') });
        // ── Stellar lane — claimable-balance primitives, unsigned XDR ──
        // kind=pledge: destination claims before ?deadline=, source
        //   reclaims after (dominant assurance, no contract).
        // kind=payment: plain settle payment.
        // kind=unlock:  destination claims only at/after ?unlock=.
        // Sequence is read from Horizon at request time; the wallet
        // (Freighter et al.) signs the returned envelope XDR.
        if (req.method === 'GET' && seg[1] === 'stellar' && seg[2] === 'tx') {
          const q = url.searchParams;
          const net = stellarNetFor(q.get('net') ?? 'stellar-testnet');
          const kind = q.get('kind') ?? 'pledge';
          const source = q.get('source') ?? '';
          if (!isStellarId(source))
            return err('source=G… required — the signing account', 400);
          const amount = q.get('amount') ?? '';
          if (!(Number(amount) > 0)) return err('amount (units, e.g. 25.5) required', 400);
          const assetCode = q.get('asset') ?? undefined;
          const assetIssuer = q.get('issuer') ?? undefined;
          if (assetCode && assetCode !== 'XLM' && !isStellarId(assetIssuer ?? ''))
            return err('issuer=G… required for non-XLM assets', 400);
          const secs = (k: string) => {
            const v = q.get(k) ?? '';
            const t = /^\d+$/.test(v) ? Number(v) : Math.floor(Date.parse(v) / 1000);
            return Number.isFinite(t) && t > 0 ? t : 0;
          };
          const memo = q.get('memo') ?? undefined;
          const sequence = await fetchSequence(net, source)
            .catch((e) => ({ error: String(e) }) as { error: string });
          if (typeof sequence !== 'string')
            return err(`horizon lookup failed for ${source} — ${sequence.error}`, 502);
          const base = { net, source, sequence, amount, assetCode, assetIssuer, memo };
          if (kind === 'pledge') {
            const claimant = q.get('claimant') ?? '';
            if (!isStellarId(claimant)) return err('claimant=G… required', 400);
            const deadlineSec = secs('deadline');
            if (!deadlineSec) return err('deadline required — epoch secs or ISO date', 400);
            return json({
              network: net.name, step: 'createClaimableBalance (assurance pledge)',
              tx: buildStellarPledgeTx({ ...base, claimant, deadlineSec }),
              semantics: 'claimant claims while now < deadline; source reclaims after — refund is trustless',
              then: `sign XDR in wallet → submit → POST /chain/stellar/record { txHash, entityId }`,
            });
          }
          if (kind === 'payment') {
            const destination = q.get('destination') ?? '';
            if (!isStellarId(destination)) return err('destination=G… required', 400);
            return json({
              network: net.name, step: 'payment',
              tx: buildStellarPaymentTx({ ...base, destination }),
              then: `sign XDR in wallet → submit → POST /chain/stellar/record { txHash, entityId }`,
            });
          }
          if (kind === 'unlock') {
            const claimant = q.get('claimant') ?? '';
            if (!isStellarId(claimant)) return err('claimant=G… required', 400);
            const unlockSec = secs('unlock');
            if (!unlockSec) return err('unlock required — epoch secs or ISO date', 400);
            return json({
              network: net.name, step: 'createClaimableBalance (scheduled release)',
              tx: buildStellarUnlockTx({ ...base, claimant, unlockSec }),
              semantics: 'claimant can claim only at/after unlock — milestone-gated disbursement',
              then: `sign XDR in wallet → submit → POST /chain/stellar/record { txHash, entityId }`,
            });
          }
          return err('kind must be pledge|payment|unlock', 422);
        }
        // Stellar tx hash recording — the hash is a 32-byte digest of the
        // envelope; ledger-attributed against an existing entity. Horizon
        // confirm polling is wallet-side for now (no cron claim).
        if (req.method === 'POST' && seg[1] === 'stellar' && seg[2] === 'record') {
          const b = await req.json() as Record<string, unknown>;
          const txHash = String(b.txHash ?? '');
          const entityId = String(b.entityId ?? '');
          if (!/^[0-9a-fA-F]{64}$/.test(txHash)) return err('txHash must be 64 hex (Stellar digest)', 422);
          const hit = await get<unknown>(env.DB, 'pledge', entityId)
            ?? await get<unknown>(env.DB, 'possibility', entityId)
            ?? await get<unknown>(env.DB, 'donation', entityId);
          if (!hit) return err('entityId not found (pledge/possibility/donation)', 404);
          await ledgerAppend(env.DB, String(b.actor ?? 'api'), 'stellar.tx.submitted',
            { entityId, txHash });
          return json({ ok: true, entityId, txHash,
            note: 'recorded on the ledger; confirm via Horizon' }, 201);
        }
        if (req.method === 'POST' && seg[1] === 'record') {
          const b = await req.json() as Record<string, unknown>;
          if (!cfg) return err('chain disabled — set CHAIN_MODE=celo-sepolia|sepolia|celo', 503);
          const txHash = String(b.txHash ?? '');
          const kind = String(b.kind ?? '') as ChainTx['kind'];
          const entityId = String(b.entityId ?? '');
          if (!/^0x[0-9a-fA-F]{64}$/.test(txHash)) return err('txHash must be 0x + 64 hex', 422);
          if (!['round.create', 'donation.settle', 'claim.mint', 'attestation.publish', 'stream.create', 'stream.delete'].includes(kind))
            return err('kind must be a supported chain-tx kind', 422);
          // entity must exist before we track its tx
          const kindStore = { 'round.create': 'round', 'donation.settle': 'donation',
            'stream.create': 'recurring-support', 'stream.delete': 'recurring-support',
            'claim.mint': 'claim', 'attestation.publish': 'attestation' }[kind];
          const entity = await get<unknown>(env.DB, kindStore, entityId);
          if (!entity) return err(`${kindStore} not found`, 404);
          const tx = ChainTx.parse({
            id: `ct-${txHash.slice(2, 10)}-${entityId.slice(0, 24)}`,
            txHash, chainId: cfg.chainId, kind, entityId,
            submittedAt: new Date().toISOString(),
          });
          await put(env.DB, 'chaintx', tx.id, tx);
          await ledgerAppend(env.DB, String(b.actor ?? 'api'), 'chaintx.submitted',
            { id: tx.id, kind, entityId, txHash });
          return json({ ...tx,
            confirm: 'hourly cron reads the receipt and marks confirmed + applies side effects' }, 201);
        }
      }
      // OpenTimestamps anchoring — stamps the ledger head hash into the
      // public Bitcoin calendars. Free and keyless: POST the 32-byte digest
      // to the calendar, it returns a pending .ots receipt; once aggregated
      // into a Bitcoin tx the calendar's /timestamp/{digest} serves the
      // upgraded receipt (status → attested). Anchoring proves the event
      // existed by that time — it never makes a record semantically true.
      if (seg[0] === 'ledger' && seg[1] === 'anchor' && seg.length === 2) {
        if (req.method === 'POST') {
          if (!authed(req, env)) return err('unauthorized', 401);
          const events = await ledgerEvents(env.DB);
          const head = events.at(-1);
          if (!head) return err('ledger empty', 400);
          const results: unknown[] = [];
          for (const cal of OTS_CALENDARS) {
            try {
              const s = await otsSubmitDigest(cal, head.hash);
              if (!s.ok) { results.push({ calendar: cal, error: s.error }); continue; }
              const at = new Date().toISOString();
              const anchor = {
                id: `anchor-${head.seq}-${new URL(cal).host}`,
                seq: head.seq, hash: head.hash, calendar: cal, receipt: s.receipt,
                status: s.status, submittedAt: at,
                ...(s.status === 'attested' ? { upgradedAt: at } : {}),
              };
              await put(env.DB, 'anchor', anchor.id, anchor);
              results.push({ ...anchor, receiptBytes: s.receipt.length });
            } catch (e) { results.push({ calendar: cal, error: String(e) }); }
          }
          await ledgerAppend(env.DB, 'api', 'ledger.anchored',
            { seq: head.seq, hash: head.hash, calendars: OTS_CALENDARS.length });
          return json({ seq: head.seq, hash: head.hash, anchors: results }, 201);
        }
        // GET — anchor status; poll calendars to upgrade pending receipts.
        // Receipts ship base64 so the record is independently checkable —
        // `ots verify` does the final Bitcoin-inclusion step we can't.
        const upgraded = await upgradePendingAnchors(env);
        const anchors = await list<AnchorRow & { subject?: string }>(env.DB, 'anchor');
        return json({
          anchors: anchors.map((a) => ({
            ...a, subject: a.subject ?? 'ledger-head',
            receiptBytes: a.receipt.length, receipt: a.receipt,
          })),
          pendingUpgraded: upgraded,
          note: 'receipts are OpenTimestamps proofs — status attested means a well-formed block attestation for this digest; `ots verify` confirms chain inclusion',
        });
      }
      if (req.method === 'GET' && seg[0] === 'ledger') {
        if (seg[1] === 'proof') {
          // Inclusion proof (SCITT-style receipt): the event row at seq,
          // its chain position, the current head, and the newest OTS
          // anchor at-or-after it when one exists. Proves the record is
          // IN the ledger state — never that its claim is true, that an
          // actor authorized it, or that an outcome happened.
          const s = Number(url.searchParams.get('seq'));
          if (!Number.isInteger(s) || s < 0) return err('bad seq', 422);
          const event = await ledgerEventAt(env.DB, s);
          if (!event) return err('no event at that seq', 404);
          const head = await env.DB.prepare(
            'SELECT seq, hash FROM ledger ORDER BY seq DESC LIMIT 1',
          ).first<{ seq: number; hash: string }>();
          // Ledger-head anchors ONLY — export-file anchors stamp a file
          // digest, which is meaningless as coverage for a chain position
          // (2026-11 DizAstraDex: the old id-ordered query surfaced one).
          // Numeric seq order, subject returned, hash checked against the
          // stored head at the anchor's own seq.
          const anchorRows = await env.DB.prepare(
            `SELECT json FROM entities WHERE kind='anchor'
             AND json_extract(json,'$.seq')>=?
             AND COALESCE(json_extract(json,'$.subject'),'ledger-head')='ledger-head'
             AND id NOT LIKE 'anchor-file-%'
             ORDER BY CAST(json_extract(json,'$.seq') AS INTEGER) ASC LIMIT 1`,
          ).bind(s).all<{ json: string }>();
          const anchor = anchorRows.results?.[0]
            ? JSON.parse(String(anchorRows.results[0].json)) as {
              seq: number; hash: string; calendar: string; status: string;
              submittedAt: string; upgradedAt?: string; receipt?: string;
              subject?: string;
            } : null;
          const anchoredHead = anchor ? await ledgerHeadAt(env.DB, anchor.seq) : null;
          return json({
            ok: true, seq: event.seq, event: {
              at: event.at, actor: event.actor, kind: event.kind,
              payload: JSON.parse(event.payload), prev_hash: event.prev_hash,
              hash: event.hash,
            },
            position: { seq: event.seq, headSeq: head?.seq ?? event.seq,
              depth: (head?.seq ?? event.seq) - event.seq },
            integrity: 'recompute: GET /ledger/verify?seq=' + event.seq + '&verify=1',
            anchor: anchor ? {
              subject: 'ledger-head',
              seq: anchor.seq, hash: anchor.hash, calendar: anchor.calendar,
              status: anchor.status, submittedAt: anchor.submittedAt,
              upgradedAt: anchor.upgradedAt ?? null,
              hashMatchesHead: anchoredHead?.hash === anchor.hash,
              receipt: anchor.receipt ?? null,
            } : null,
            semantics: 'lookup with verification references — the receipt is the OTS proof over the ledger head at the anchor seq; `ots verify` confirms Bitcoin inclusion. Inclusion in the chain never establishes truthfulness, authorization, or outcome',
          });
        }
        if (seg[1] === 'verify') {
          // ?seq=N&verify=1 recomputes the hash chain through that cut —
          // real prefix verification for dated-export replay. ?seq=N
          // alone returns the STORED head at that cut (cheap lookup,
          // not a recompute) — the same-cut reference, marked as such.
          const seqQ = url.searchParams.get('seq');
          if (seqQ !== null) {
            const s = Number(seqQ);
            if (!Number.isInteger(s) || s < 0) return err('bad seq', 422);
            if (url.searchParams.get('verify') === '1') {
              const v = await ledgerVerifyPrefix(env.DB, s);
              return json(v.ok
                ? { ok: true, verifiedThrough: v.verified, head: v.head }
                : { ok: false, brokenAt: v.brokenAt });
            }
            const h = await ledgerHeadAt(env.DB, s);
            return h
              ? json({ ok: true, seq: h.seq, head: h.hash,
                  verified: false,
                  note: 'stored head lookup — add &verify=1 to recompute the chain through this cut' })
              : err('no event at that seq', 404);
          }
          const v = await ledgerVerify(env.DB);
          return wantsHtml(req) ? page(req, renderLedgerVerifyPage, v, langFrom(url, req.headers.get('cookie'))) : json(v);
        }
        const events = await ledgerEvents(env.DB);
        if (wantsHtml(req) && url.searchParams.get('format') !== 'json')
          return page(req, renderLedgerPage, events, await ledgerVerifyIncremental(env.DB), langFrom(url, req.headers.get('cookie')));
        return json({ events });
      }
      // Export signing keys — the public half of EXPORT_SIGNING_JWK as a
      // JWK set: what verify-export.mjs and reviewers verify manifest
      // signatures against. Empty set + note when signing isn't
      // configured — the absence is reported, never masked.
      if (seg[0] === '.well-known' && seg[1] === 'springforth-keys.json') {
        const jwk = await exportVerifyJwk(env);
        return json(jwk
          ? { keys: [jwk] }
          : { keys: [], note: 'export signing not configured — manifests carry signature:null' });
      }
      // Ops-leg filing endpoints — the pilot's self-reported lanes.
      // Every record is labeled self-reported at the schema level; the
      // ledger event attributes the filer, never the claim's truth.
      if (seg[0] === 'ops' && req.method === 'POST') {
        if (!authed(req, env)) return err('unauthorized', 401);
        const b = await req.json() as Record<string, unknown>;
        const actor = String(b.actor ?? 'ops');
        const at = new Date().toISOString();
        const mk = (prefix: string) =>
          `${prefix}-${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 6)}`;
        const write = async (
          kind: string, id: string, obj: unknown, eventKind: string,
        ) => {
          await ledgerAppendWith(env.DB,
            [{ kind, id, obj }],
            { actor, kind: eventKind, payload: { id, ...((obj ?? {}) as object) }, at });
          return json({ id, kind }, 201);
        };
        if (seg[1] === 'report' && seg.length === 2) {
          const r = OpsReport.parse({ ...b, id: String(b.id ?? mk('opsrep')), at: b.at ?? at });
          return write('ops-report', r.id, r, 'ops.report_filed');
        }
        if (seg[1] === 'effort' && seg.length === 2) {
          const r = CoordinationEffort.parse({ ...b, id: String(b.id ?? mk('effort')), at: b.at ?? at });
          return write('coordination-effort', r.id, r, 'ops.effort_filed');
        }
        if (seg[1] === 'baseline' && seg.length === 2) {
          const r = BaselineReport.parse({ ...b, id: String(b.id ?? mk('baseline')), at: b.at ?? at });
          return write('baseline-report', r.id, r, 'ops.baseline_filed');
        }
        if (seg[1] === 'readout' && seg.length === 2) {
          const r = Readout.parse({ ...b, id: String(b.id ?? mk('readout')), at: b.at ?? at });
          return write('readout', r.id, r, 'ops.readout_published');
        }
        if (seg[1] === 'dispute' && seg.length === 2) {
          const d = Dispute.parse({ ...b, id: String(b.id ?? mk('dispute')), at: b.at ?? at });
          return write('dispute', d.id, d, 'ops.dispute_filed');
        }
        if (seg[1] === 'outcome' && seg.length === 2) {
          const r = OutcomeReport.parse({ ...b, id: String(b.id ?? mk('outcome')), at: b.at ?? at });
          return write('outcome-report', r.id, r, 'ops.outcome_filed');
        }
        if (seg[1] === 'intervention' && seg.length === 2) {
          const r = Intervention.parse({ ...b, id: String(b.id ?? mk('intervention')), at: b.at ?? at });
          return write('intervention', r.id, r, 'ops.intervention_filed');
        }
        if (seg[1] === 'exit' && seg.length === 2) {
          const r = Exit.parse({ ...b, id: String(b.id ?? mk('exit')), at: b.at ?? at });
          return write('exit', r.id, r, 'ops.exit_filed');
        }
        if (seg[1] === 'access' && seg.length === 2) {
          const r = AccessExclusion.parse({ ...b, id: String(b.id ?? mk('access')), at: b.at ?? at });
          return write('access-exclusion', r.id, r, 'ops.access_filed');
        }
        if (seg[1] === 'amendment' && seg.length === 2) {
          const r = Amendment.parse({ ...b, id: String(b.id ?? mk('amendment')), at: b.at ?? at });
          return write('amendment', r.id, r, 'ops.amendment_filed');
        }
        return err('unknown ops endpoint', 404);
      }
      // Ops export — pilot charter §5 interface: a stored NDJSON
      // materialized view the ops leg polls read-only. The manifest is
      // the last line and carries ledger_head (same value /ledger/verify
      // publishes) plus file_sha256 over every line before it —
      // recompute with: sed '$d' ops.ndjson | sha256sum
      if (seg[0] === 'export') {
        const nd = (body: string) => new Response(body, { headers: {
          'content-type': 'application/x-ndjson; charset=utf-8',
          'cache-control': 'public, max-age=30',
        } });
        if (req.method === 'GET' && seg[1] === 'ops.ndjson' && seg.length === 2) {
          const snap = await refreshOpsExport(env);
          return nd(snap.body);
        }
        if (seg[1] === 'ops') {
          if (req.method === 'POST' && seg[2] === 'rebuild' && seg.length === 3) {
            if (!authed(req, env)) return err('unauthorized', 401);
            const { body: _body, ...meta } = await refreshOpsExport(env, { force: true });
            return json(meta, 201);
          }
          if (req.method === 'GET' && seg.length === 2) {
            const days = await listOpsExportDays(env);
            const latest = await getOpsExport(env);
            return json({
              spec: OPS_EXPORT_SPEC,
              latest: latest ? {
                day: latest.day, generatedAt: latest.generatedAt, cut: latest.cut,
                records: latest.records, file_sha256: latest.file_sha256,
                file: '/export/ops.ndjson',
              } : null,
              days: days.map((d) => ({ ...d, file: `/export/ops/${d.day}.ndjson` })),
              note: "manifest is the last line — recompute: sed '$d' file.ndjson | sha256sum",
            });
          }
          const dated = seg.length === 3 ? seg[2]!.match(/^(\d{4}-\d{2}-\d{2})\.ndjson$/) : null;
          if (req.method === 'GET' && dated) {
            const snap = await getOpsExport(env, dated[1]);
            return snap ? nd(snap.body) : err('no export for that day', 404);
          }
        }
      }
      if ((req.headers.get('accept') ?? '').includes('text/html')) {
        const lang = langFrom(url, req.headers.get('cookie'));
        return new Response(pageShell({ title: `${t(lang, 'nf.title')} — Springforth`, htmx: false, lang }, `<div class="page">
${pageHeader({ kicker: t(lang, 'nf.kicker'), title: t(lang, 'nf.h1'),
  em: t(lang, 'nf.h1.em'), lede: t(lang, 'nf.lede') })}
<p><a href="/possibilities">${t(lang, 'nf.deck')}</a> · <a href="/">${t(lang, 'nf.home')}</a></p>
</div>`), { status: 404, headers: { 'content-type': 'text/html' } });
      }
      return err('not found', 404);
    } catch (e) {
      return err(e instanceof Error ? e.message : 'internal error', e instanceof Error && 'issues' in e ? 422 : 500);
    }
  },

  // Hourly evidence cycle — every action node with h3 gets fresh readings
  // from every configured open source; deltas post as checks. The
  // possibility sweep rides the same cadence: expiry and quorum
  // transitions are time-driven too.
  async scheduled(ev: unknown, env: Env): Promise<void> {
    env = proxiedDb(env);
    // CLC sync FIRST — the evidence cycle's oracle loop burns the whole
    // ~50-subrequest budget through the D1 proxy (2026-11-17 tail: "Too
    // many subrequests" at runOracleSources, ~8 nodes in; every proxied
    // query bills one fetch). The account's 5-trigger cap rules out a
    // second cron, so the resumable sync takes the head of this budget
    // and ambient traffic advances it further via ctx.waitUntil.
    await maybeAdvanceClcSync(env).catch(async (e) => {
      console.error('clc sync failed', e);
      await ledgerAppend(env.DB, 'cron', 'clc.sync_failed',
        { error: String(e) }).catch(() => undefined);
    });
    const nodes = (await list<PlanNode>(env.DB, 'plannode'))
      .filter((n) => n.kind === 'action' && n.h3);
    for (const n of nodes) await runOracleSources(env, n);
    await sweepPossibilities(env, 'cron').catch(async (e) => {
      console.error('possibility sweep failed', e);
      await ledgerAppend(env.DB, 'cron', 'cron.sweep_failed',
        { error: String(e) }).catch(() => undefined);
    });
    await resolveForecastQuestions(env, { limit: 5 }).catch(async (e) => {
      console.error('forecast resolution failed', e);
      await ledgerAppend(env.DB, 'cron', 'forecast.resolution_failed',
        { error: String(e) }).catch(() => undefined);
    });
    const chainConfirmed = await syncChain(env).catch(() => 0);
    const streamsAccrued = await accrueStreams(env).catch(() => 0);
    const yieldCredited = await syncYield(env).catch(() => 0);
    // Trust-epoch checkpoint — hourly catch-up for edge changes the
    // appreciate-time hook deferred on the seq gap.
    await maybeTrustCheckpoint(env).catch(async (e) => {
      console.error('trust checkpoint failed', e);
      await ledgerAppend(env.DB, 'cron', 'trust.checkpoint_failed',
        { error: String(e) }).catch(() => undefined);
    });
    // Ops export snapshot — rebuilds only when the ledger head moved.
    await refreshOpsExport(env).catch(async (e) => {
      console.error('ops-export: refresh failed', e);
      await ledgerAppend(env.DB, 'cron', 'ops-export.refresh_failed',
        { error: String(e) }).catch(() => undefined);
    });
    // OTS anchoring — head-of-line cheap when gated; submits only on a
    // moved head, upgrades pending receipts either way.
    await maybeAnchorLedgerHead(env).catch(async (e) => {
      console.error('anchor failed', e);
      await ledgerAppend(env.DB, 'cron', 'ledger.anchor_failed',
        { error: String(e) }).catch(() => undefined);
    });
    await ledgerAppend(env.DB, 'cron', 'oracle.cycle',
      { nodes: nodes.length, chainConfirmed, yieldCredited, at: new Date().toISOString() });
  },
};
