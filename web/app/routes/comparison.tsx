import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import type { Route } from "./+types/comparison";
import type { renderComparisonPage } from '../../../src/portal/index';
import { fetchUI } from "~/lib/api";
import { SiteHeader, SiteFooter } from "~/components/site-header";
import { HubHead, emptyCls, cardCls, tableCls, thCls, tdCls } from "~/components/hub";
import { Badge } from "~/components/ui/badge";
import { ActorName } from "~/components/actor-name";

export async function loader({ request, context }: Route.LoaderArgs) {
	const [set, comparisons, result, suggestions] =
		await fetchUI<Parameters<typeof renderComparisonPage>>(context, request);
	return { set, comparisons, result, suggestions };
}

export function meta({ data }: Route.MetaArgs) {
	return [{ title: `${data?.set?.title ?? "Comparison"} — Springforth` }];
}

type Tier = { tier: number; subjects: string[]; strength: number };
type PrimaryResult = {
	tiers?: Tier[];
	warnings?: string[];
};

export default function ComparisonPage({ loaderData }: Route.ComponentProps) {
	const { set, comparisons, result, suggestions } = loaderData;
	const { t } = useTranslation();
	const labels = new Map(set.subjects.map((s) => [s.key, s.label]));
	const label = (key: string) => labels.get(key) ?? key;
	const raw = (result?.result ?? {}) as Record<string, unknown>;
	const primary = ((raw.primary ?? raw) ?? {}) as PrimaryResult;

	return (
		<div className="min-h-screen bg-cream">
			<SiteHeader />
			<main id="main" className="mx-auto max-w-7xl px-5 pb-16 lg:px-10">
				<HubHead
					kicker={t("cmp.kicker")} title={set.title || set.id}
					lede={set.purpose || undefined}
					back={{ href: "/comparisons", label: t("cmp.index.title") }}
				/>
				<div className="mt-5 flex flex-wrap gap-1.5">
					<Badge variant={set.state === "computed" ? "lime" : set.state === "computational-capacity-gap" ? "gold" : "ok"}>
						{t(`status.${set.state}`)}
					</Badge>
					<Badge>{set.subjects.length} {t("cmp.subjects")}</Badge>
					<Badge>{comparisons.length} {t("cmp.judgments")}</Badge>
					<Badge><code>{set.algorithm}</code></Badge>
				</div>
				{set.context && <p className="mt-3 max-w-3xl text-sm text-muted">{set.context}</p>}
				<p className="mt-3 max-w-3xl text-sm text-muted">{t("cmp.methodNote")}</p>

				{result && primary.tiers?.length ? (
					<section className={`${cardCls} mt-6`} aria-labelledby="tiers">
						<h2 id="tiers" className="font-display text-2xl">{t("cmp.tiedSubjects")}</h2>
						<p className="mt-2 max-w-3xl text-sm text-muted">{t("cmp.tierExplainer")}</p>
						<div tabIndex={0} role="region" aria-label={`${t("cmp.tiedSubjects")} — ${t("a11y.tableScroll")}`} className="mt-4 overflow-x-auto">
							<table className={tableCls}>
								<thead><tr>
									<th className={thCls}>{t("cmp.tier")}</th><th className={thCls}>{t("cmp.tiedSubjects")}</th><th className={thCls}>{t("cmp.strength")}</th>
								</tr></thead>
								<tbody>
									{primary.tiers.map((tier) => (
										<tr key={tier.tier}>
											<td className={tdCls}><strong>{t("cmp.tier")} {tier.tier + 1}</strong></td>
											<td className={tdCls}>
												<div className="flex flex-wrap gap-1.5">
													{tier.subjects.map((key) => <Badge key={key}>{label(key)}</Badge>)}
												</div>
											</td>
											<td className={`${tdCls} text-muted`}><code>{tier.strength}</code></td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
						{!!primary.warnings?.length && (
							<div className="mt-4 rounded-xl border border-line bg-pale/50 p-4">
								<h3 className="font-display text-lg">{t("cmp.warnings")}</h3>
								<ul className="mt-2 list-disc pl-5 text-sm text-muted">
									{primary.warnings.map((w) => <li key={w}>{w}</li>)}
								</ul>
							</div>
						)}
						<p className="mt-4 text-sm text-muted">
							<a href={`/comparisons/${set.id}/result/inputs.json`} className="text-info underline">{t("cmp.inputs")}</a> ·{" "}
							<a href={`/comparisons/${set.id}/result/outputs.json`} className="text-info underline">{t("cmp.outputs")}</a> ·{" "}
							<a href={`/comparisons/${set.id}/result/sensitivity.json`} className="text-info underline">{t("cmp.sensitivity")}</a> ·{" "}
							<a href={`/comparisons/${set.id}/result/verify`} className="text-info underline">{t("cmp.verify")}</a>
						</p>
					</section>
				) : (
					<section className={`${cardCls} mt-6`}>
						<h2 className="font-display text-xl">{t("cmp.noResult")}</h2>
						<p className="mt-2 text-sm text-muted">
							{t(set.state === "computational-capacity-gap" ? "cmp.capacityGap" : "cmp.notComputed")}
						</p>
					</section>
				)}

				{suggestions.length > 0 && (
					<details className="mt-6 rounded-xl border border-line bg-pale/50">
						<summary className="cursor-pointer p-3 text-sm font-semibold text-info">{t("cmp.suggestNext")}</summary>
						<div className="overflow-x-auto border-t border-line p-4">
							<table className={tableCls}>
								<thead><tr><th className={thCls}>A</th><th className={thCls}>B</th><th className={thCls}>{t("cmp.why")}</th></tr></thead>
								<tbody>
									{suggestions.slice(0, 5).map((s) => (
										<tr key={`${s.a}-${s.b}`}>
											<td className={tdCls}>{label(s.a)}</td><td className={tdCls}>{label(s.b)}</td>
											<td className={`${tdCls} text-xs text-muted`}>{s.reasons.map((r) => t(`cmp.reason.${r}`)).join(" · ")}</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					</details>
				)}

				<h2 className="mt-8 font-display text-2xl">{t("cmp.judgments")}</h2>
				{comparisons.length > 0 ? (
					<div tabIndex={0} role="region" aria-label={`${t("cmp.judgments")} — ${t("a11y.tableScroll")}`} className="mt-3 overflow-x-auto">
						<table className={tableCls}>
							<thead><tr>
								<th className={thCls}>{t("cmp.juror")}</th><th className={thCls}>A</th><th className={thCls}>B</th>
								<th className={thCls}>{t("cmp.winner")}</th><th className={thCls}>{t("cmp.magnitude")}</th><th className={thCls}>{t("cmp.rationale")}</th>
							</tr></thead>
							<tbody>
								{comparisons.slice().sort((a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id)).map((c) => (
									<tr key={c.id}>
										<td className={tdCls}><ActorName id={c.juror} /></td>
										<td className={tdCls}>{label(c.a)}</td><td className={tdCls}>{label(c.b)}</td>
										<td className={tdCls}>{c.winner ? label(c.winner) : <em>{t("cmp.tie")}</em>}</td>
										<td className={tdCls}>{c.magnitude}×</td>
										<td className={`${tdCls} text-xs text-muted`}>{c.rationale || c.note || "—"}</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				) : (
					<p className={`${emptyCls} mt-3`}>{t("cmp.noJudgments")}</p>
				)}

				<h2 className="mt-8 font-display text-2xl">{t("cmp.registry")}</h2>
				<div tabIndex={0} role="region" aria-label={`${t("cmp.registry")} — ${t("a11y.tableScroll")}`} className="mt-3 overflow-x-auto">
					<table className={tableCls}>
						<thead><tr>
							<th className={thCls}>{t("cmp.key")}</th><th className={thCls}>{t("cmp.subject")}</th>
							<th className={thCls}>{t("cmp.kind")}</th><th className={thCls}>{t("cmp.aliases")}</th>
						</tr></thead>
						<tbody>
							{set.subjects.map((s) => (
								<tr key={s.key}>
									<td className={tdCls}><code>{s.key}</code></td><td className={tdCls}>{s.label}</td>
									<td className={tdCls}>{s.kind}</td><td className={`${tdCls} text-xs text-muted`}>{s.aliases.join(", ") || "—"}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
				<p className="mt-8 text-sm text-muted">
					<Link to="/impact#calibration" className="text-info underline">{t("nav.impact")}</Link>
				</p>
			</main>
			<SiteFooter />
		</div>
	);
}
