// Comparative evaluation surfaces. The central scientific choice is visible
// in the markup: sparse pairwise evidence is rendered as tied tiers, never as
// a false complete ranking.
import type { Comparison, ComparisonResult, ComparisonSet } from '../core';
import { pageShell } from './theme.ts';
import { t, type Lang } from './i18n.ts';
import { displayName, emptyState, pageHeader } from './ui.ts';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

type Tier = { tier: number; subjects: string[]; strength: number };
type PrimaryResult = {
  tiers?: Tier[];
  warnings?: string[];
  diagnostics?: Record<string, unknown>;
  noEvidenceSubjects?: string[];
};

const primaryOf = (result?: ComparisonResult | null): PrimaryResult => {
  const raw = (result?.result ?? {}) as Record<string, unknown>;
  return ((raw.primary ?? raw) ?? {}) as PrimaryResult;
};

export function renderComparisonIndex(sets: ComparisonSet[], lang: Lang = 'en'): string {
  const rows = sets.map((s) => `<tr>
<td><a href="/comparisons/${esc(s.id)}">${esc(s.title || s.id)}</a><br><small class="muted">${esc(s.id)}</small></td>
<td>${s.subjects.length}</td>
<td><span class="badge ${s.state === 'computed' ? 'lime' : s.state === 'computational-capacity-gap' ? 'gold' : ''}">${esc(t(lang, `status.${s.state}`))}</span></td>
<td class="muted">${esc(s.createdAt.slice(0, 10))}</td>
</tr>`).join('\n');
  return pageShell({ title: `${t(lang, 'cmp.index.title')} — Springforth`, htmx: false, lang }, `<div class="page">
${pageHeader({
    kicker: t(lang, 'cmp.index.kicker'),
    title: t(lang, 'cmp.index.title'),
    lede: t(lang, 'cmp.index.lede'),
    back: { href: '/impact#calibration', label: t(lang, 'nav.impact') },
  })}
${rows ? `<table><tr><th scope="col">${esc(t(lang, 'cmp.set'))}</th><th scope="col">${esc(t(lang, 'cmp.subjects'))}</th><th scope="col">${esc(t(lang, 'col.state'))}</th><th scope="col">${esc(t(lang, 'col.date'))}</th></tr>${rows}</table>`
    : emptyState(t(lang, 'cmp.index.none'))}
<p class="muted">${esc(t(lang, 'cmp.methodNote'))}</p>
</div>`);
}

export function renderComparisonPage(
  set: ComparisonSet,
  comparisons: Comparison[],
  result: ComparisonResult | null,
  suggestions: { a: string; b: string; reasons: string[]; score: number }[],
  lang: Lang = 'en',
): string {
  const labels = new Map(set.subjects.map((s) => [s.key, s.label]));
  const label = (key: string) => labels.get(key) ?? key;
  const primary = primaryOf(result);
  const stateCls = set.state === 'computed' ? 'lime' : set.state === 'computational-capacity-gap' ? 'gold' : 'blue';

  const tierRows = (primary.tiers ?? []).map((tier) => `<tr>
<td><strong>${esc(t(lang, 'cmp.tier'))} ${tier.tier + 1}</strong></td>
<td>${tier.subjects.map((key) => `<span class="badge">${esc(label(key))}</span>`).join(' ')}</td>
<td class="muted"><code>${tier.strength}</code></td>
</tr>`).join('\n');
  const resultBody = result && primary.tiers?.length ? `
<p class="muted">${esc(t(lang, 'cmp.tierExplainer'))}</p>
<table><tr><th scope="col">${esc(t(lang, 'cmp.tier'))}</th><th scope="col">${esc(t(lang, 'cmp.tiedSubjects'))}</th><th scope="col">${esc(t(lang, 'cmp.strength'))}</th></tr>${tierRows}</table>
${primary.warnings?.length ? `<div class="card"><h3>${esc(t(lang, 'cmp.warnings'))}</h3><ul>${primary.warnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul></div>` : ''}
<p class="muted"><a href="/comparisons/${esc(set.id)}/result/inputs.json">${esc(t(lang, 'cmp.inputs'))}</a> ·
<a href="/comparisons/${esc(set.id)}/result/outputs.json">${esc(t(lang, 'cmp.outputs'))}</a> ·
<a href="/comparisons/${esc(set.id)}/result/sensitivity.json">${esc(t(lang, 'cmp.sensitivity'))}</a> ·
<a href="/comparisons/${esc(set.id)}/result/verify">${esc(t(lang, 'cmp.verify'))}</a></p>`
    : `<div class="card"><h3>${esc(t(lang, 'cmp.noResult'))}</h3>
<p class="muted">${esc(t(lang, set.state === 'computational-capacity-gap' ? 'cmp.capacityGap' : 'cmp.notComputed'))}</p></div>`;

  const suggestionRows = suggestions.slice(0, 5).map((s) => `<tr>
<td>${esc(label(s.a))}</td><td>${esc(label(s.b))}</td>
<td class="muted"><small>${s.reasons.map((r) => esc(t(lang, `cmp.reason.${r}`))).join(' · ')}</small></td>
</tr>`).join('\n');
  const suggestionsBody = suggestionRows ? `
<details class="how-note"><summary>${esc(t(lang, 'cmp.suggestNext'))}<span class="hn-mark" aria-hidden="true"></span></summary>
<div class="hn-body"><table><tr><th scope="col">A</th><th scope="col">B</th><th scope="col">${esc(t(lang, 'cmp.why'))}</th></tr>${suggestionRows}</table></div></details>` : '';

  const judgmentRows = comparisons
    .slice()
    .sort((a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id))
    .map((c) => `<tr>
<td>${displayName(c.juror)}</td>
<td>${esc(label(c.a))}</td>
<td>${esc(label(c.b))}</td>
<td>${c.winner ? esc(label(c.winner)) : `<em>${esc(t(lang, 'cmp.tie'))}</em>`}</td>
<td>${c.magnitude}×</td>
<td class="muted"><small>${esc(c.rationale || c.note || '—')}</small></td>
</tr>`).join('\n');

  return pageShell({ title: `${set.title || set.id} — Springforth`, htmx: false, lang }, `<div class="page">
${pageHeader({
    kicker: t(lang, 'cmp.kicker'),
    title: set.title || set.id,
    lede: set.purpose || undefined,
    back: { href: '/comparisons', label: t(lang, 'cmp.index.title') },
  })}
<p><span class="badge ${stateCls}">${esc(t(lang, `status.${set.state}`))}</span>
<span class="badge">${set.subjects.length} ${esc(t(lang, 'cmp.subjects'))}</span>
<span class="badge">${comparisons.length} ${esc(t(lang, 'cmp.judgments'))}</span>
<span class="badge"><code>${esc(set.algorithm)}</code></span></p>
${set.context ? `<p class="muted">${esc(set.context)}</p>` : ''}
<p class="muted">${esc(t(lang, 'cmp.methodNote'))}</p>
${resultBody}
${suggestionsBody}
<h2>${esc(t(lang, 'cmp.judgments'))}</h2>
${judgmentRows ? `<table><tr><th scope="col">${esc(t(lang, 'cmp.juror'))}</th><th scope="col">A</th><th scope="col">B</th><th scope="col">${esc(t(lang, 'cmp.winner'))}</th><th scope="col">${esc(t(lang, 'cmp.magnitude'))}</th><th scope="col">${esc(t(lang, 'cmp.rationale'))}</th></tr>${judgmentRows}</table>`
  : emptyState(t(lang, 'cmp.noJudgments'))}
<h2>${esc(t(lang, 'cmp.registry'))}</h2>
<table><tr><th scope="col">${esc(t(lang, 'cmp.key'))}</th><th scope="col">${esc(t(lang, 'cmp.subject'))}</th><th scope="col">${esc(t(lang, 'cmp.kind'))}</th><th scope="col">${esc(t(lang, 'cmp.aliases'))}</th></tr>
${set.subjects.map((s) => `<tr><td><code>${esc(s.key)}</code></td><td>${esc(s.label)}</td><td>${esc(s.kind)}</td><td class="muted"><small>${s.aliases.map(esc).join(', ') || '—'}</small></td></tr>`).join('\n')}</table>
</div>`);
}
