import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import type { Route } from "./+types/comparisons";
import type { renderComparisonIndex } from '../../../src/portal/index';
import { fetchUI } from "~/lib/api";
import { SiteHeader, SiteFooter } from "~/components/site-header";
import { HubHead, emptyCls, tableCls, thCls, tdCls } from "~/components/hub";
import { Badge } from "~/components/ui/badge";

export async function loader({ request, context }: Route.LoaderArgs) {
	const [sets] = await fetchUI<Parameters<typeof renderComparisonIndex>>(context, request);
	return { sets };
}

export function meta() {
	return [{ title: "Comparative evaluation — Springforth" }];
}

export default function Comparisons({ loaderData }: Route.ComponentProps) {
	const { sets } = loaderData;
	const { t } = useTranslation();

	return (
		<div className="min-h-screen bg-cream">
			<SiteHeader />
			<main id="main" className="mx-auto max-w-7xl px-5 pb-16 lg:px-10">
				<HubHead
					kicker={t("cmp.index.kicker")} title={t("cmp.index.title")}
					lede={t("cmp.index.lede")}
					back={{ href: "/impact#calibration", label: t("nav.impact") }}
				/>
				{sets.length > 0 ? (
					<div tabIndex={0} role="region" aria-label={`${t("cmp.index.title")} — ${t("a11y.tableScroll")}`} className="mt-8 overflow-x-auto">
						<table className={tableCls}>
							<thead><tr>
								<th className={thCls}>{t("cmp.set")}</th><th className={thCls}>{t("cmp.subjects")}</th>
								<th className={thCls}>{t("col.state")}</th><th className={thCls}>{t("col.date")}</th>
							</tr></thead>
							<tbody>
								{sets.map((s) => (
									<tr key={s.id}>
										<td className={tdCls}>
											<Link to={`/comparisons/${s.id}`} className="font-semibold text-info underline">{s.title || s.id}</Link>
											<br /><small className="text-muted">{s.id}</small>
										</td>
										<td className={tdCls}>{s.subjects.length}</td>
										<td className={tdCls}>
											<Badge variant={s.state === "computed" ? "lime" : s.state === "computational-capacity-gap" ? "gold" : "default"}>
												{t(`status.${s.state}`)}
											</Badge>
										</td>
										<td className={`${tdCls} text-muted`}>{s.createdAt.slice(0, 10)}</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				) : (
					<p className={`${emptyCls} mt-8`}>{t("cmp.index.none")}</p>
				)}
				<p className="mt-6 max-w-3xl text-sm text-muted">{t("cmp.methodNote")}</p>
			</main>
			<SiteFooter />
		</div>
	);
}
