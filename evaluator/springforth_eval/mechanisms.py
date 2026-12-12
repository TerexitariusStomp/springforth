from __future__ import annotations

from typing import Any

import pandas as pd

from vendor.qf_variants.qf_variants import coqf_algorithm2, standard_qf
from vendor.qf_variants.qf_variants import pairwise as upstream_pairwise


def donation_frame(donations: list[dict[str, Any]], need_ids: list[str]) -> pd.DataFrame:
    actors = sorted({str(d.get("actor") or d.get("donor")) for d in donations})
    df = pd.DataFrame(0.0, index=actors, columns=list(need_ids))
    for d in donations:
        actor = str(d.get("actor") or d.get("donor"))
        need = str(d["needNodeId"])
        if need in df.columns:
            df.loc[actor, need] += float(d["amount"])
    return df


def waterfill(weights: dict[str, float], fund: float, cap: float | None = None, donations: dict[str, float] | None = None) -> list[dict[str, float | str | int]]:
    rows = [
        {
            "needNodeId": need,
            "weight": float(weights.get(need, 0.0)),
            "donations": float((donations or {}).get(need, 0.0)),
            "donorCount": 0,
            "match": 0.0,
            "total": 0.0,
        }
        for need in sorted(weights)
    ]
    total_weight = sum(r["weight"] for r in rows)
    if total_weight <= 0 or fund <= 0:
        return rows
    cap_amount = float("inf") if cap is None else float(cap)
    remaining = float(fund)
    open_needs = {r["needNodeId"] for r in rows}
    while remaining > 1e-9 and open_needs:
        open_weight = sum(r["weight"] for r in rows if r["needNodeId"] in open_needs)
        if open_weight <= 0:
            break
        for r in rows:
            if r["needNodeId"] not in open_needs:
                continue
            share = min((r["weight"] / open_weight) * remaining, cap_amount - r["match"])
            r["match"] += max(0.0, share)
            if r["match"] >= cap_amount - 1e-9:
                open_needs.remove(r["needNodeId"])
        remaining = fund - sum(r["match"] for r in rows)
        if all(r["match"] >= cap_amount - 1e-9 for r in rows):
            break
    for r in rows:
        r["match"] = round(float(r["match"]), 2)
        r["total"] = round(float(r["donations"]) + float(r["match"]), 2)
    return rows


def direct_totals(donations: list[dict[str, Any]], need_ids: list[str]) -> dict[str, float]:
    return {need: sum(float(d["amount"]) for d in donations if d["needNodeId"] == need) for need in sorted(need_ids)}


def standard_qf_weights(donations: list[dict[str, Any]], need_ids: list[str]) -> dict[str, float]:
    df = donation_frame(donations, need_ids)
    funding = standard_qf(df) if len(df.index) else {need: 0.0 for need in need_ids}
    return {need: float(funding.get(need, 0.0)) for need in sorted(need_ids)}


def pairwise2_weights(
    donations: list[dict[str, Any]],
    need_ids: list[str],
    trust_edges: list[dict[str, Any]] | None = None,
    alpha: float = 4.0,
    beta: float = 1.0,
    M: float = 0.01,
) -> dict[str, float]:
    df = donation_frame(donations, need_ids)
    if not len(df.index):
        return {need: 0.0 for need in sorted(need_ids)}
    discounts = pd.DataFrame(1.0, index=df.index, columns=df.index)
    for edge in trust_edges or []:
        a, b = str(edge.get("a")), str(edge.get("b"))
        if a in discounts.index and b in discounts.columns and a != b:
            weight = float(edge.get("mutual", edge.get("weight", 0.0)))
            discount = 1.0 / (1.0 + float(alpha) * max(0.0, weight))
            discounts.loc[a, b] = min(float(discounts.loc[a, b]), discount)
            discounts.loc[b, a] = min(float(discounts.loc[b, a]), discount)
    # upstream computes M/(M+Tij). Passing M/beta yields M/(M+beta*Tij).
    effective_m = float(M) / float(beta) if beta else 1e18
    funding = upstream_pairwise(df, M=effective_m, pair_discounts=discounts)
    return {need: float(funding.get(need, 0.0)) for need in sorted(need_ids)}


def coqf_weights(
    donations: list[dict[str, Any]],
    need_ids: list[str],
    groups: list[dict[str, Any]],
    missing_actor_policy: str = "singleton",
) -> dict[str, float]:
    df = donation_frame(donations, need_ids)
    if not len(df.index):
        return {need: 0.0 for need in sorted(need_ids)}
    if not groups:
        raise ValueError("coqf requires explicit social groups")
    group_ids = sorted(str(g["id"]) for g in groups)
    cluster = pd.DataFrame(0.0, index=df.index, columns=group_ids)
    for g in groups:
        gid = str(g["id"])
        for actor, weight in (g.get("members") or {}).items():
            if str(actor) in cluster.index:
                cluster.loc[str(actor), gid] = float(weight)
    missing = [a for a in cluster.index if float(cluster.loc[a].sum()) == 0.0]
    if missing and missing_actor_policy == "reject":
        raise ValueError(f"actors absent from all explicit groups: {','.join(missing)}")
    if missing and missing_actor_policy == "singleton":
        for actor in missing:
            gid = f"singleton:{actor}"
            cluster[gid] = 0.0
            cluster.loc[actor, gid] = 1.0
    row_sums = cluster.sum(axis=1)
    for actor in cluster.index:
        if row_sums.loc[actor] > 0:
            cluster.loc[actor] = cluster.loc[actor] / row_sums.loc[actor]
    funding = coqf_algorithm2(df.copy(), cluster)
    return {need: float(funding.get(need, 0.0)) for need in sorted(need_ids)}



KEY_ALIASES = {
    "needIds": "need_ids",
    "matchingAmount": "matching_amount",
    "capPct": "cap_pct",
    "trustEdges": "trust_edges",
    "socialGroups": "social_groups",
    "missingActorPolicy": "missing_actor_policy",
}


def normalize_input(kwargs: dict[str, Any]) -> dict[str, Any]:
    out = dict(kwargs)
    for camel, snake in KEY_ALIASES.items():
        if camel in out:
            if snake in out:
                raise ValueError(f"both {camel} and {snake} supplied")
            out[snake] = out.pop(camel)
    return out

def allocate(
    mechanism: str,
    donations: list[dict[str, Any]],
    need_ids: list[str] | None = None,
    matching_amount: float | None = None,
    cap_pct: float | None = None,
    trust_edges: list[dict[str, Any]] | None = None,
    alpha: float = 4.0,
    beta: float = 1.0,
    M: float = 0.01,
    social_groups: list[dict[str, Any]] | None = None,
    missing_actor_policy: str = "singleton",
    **aliases: Any,
) -> dict[str, Any]:
    explicit = {
        key: value
        for key, value in {
            "need_ids": need_ids,
            "matching_amount": matching_amount,
            "cap_pct": cap_pct,
            "trust_edges": trust_edges,
            "social_groups": social_groups,
            "missing_actor_policy": missing_actor_policy,
        }.items()
        if value is not None
    }
    normalized = normalize_input({**explicit, **aliases})
    need_ids = normalized.get("need_ids")
    matching_amount = normalized.get("matching_amount")
    cap_pct = normalized.get("cap_pct")
    trust_edges = normalized.get("trust_edges")
    social_groups = normalized.get("social_groups")
    missing_actor_policy = normalized.get("missing_actor_policy", "singleton")
    if need_ids is None or matching_amount is None:
        raise ValueError("need_ids/needIds and matching_amount/matchingAmount are required")
    donations = sorted(donations, key=lambda d: (str(d.get("needNodeId")), str(d.get("actor") or d.get("donor")), float(d.get("amount", 0)), str(d.get("id", ""))))
    need_ids = sorted(map(str, need_ids))
    totals = direct_totals(donations, need_ids)
    if mechanism == "direct":
        weights = dict(totals)
    elif mechanism == "uniform":
        weights = {need: 1.0 for need in need_ids}
    elif mechanism in {"lr-upstream", "standard-qf"}:
        weights = standard_qf_weights(donations, need_ids)
    elif mechanism == "pairwise2":
        weights = pairwise2_weights(donations, need_ids, trust_edges, alpha=alpha, beta=beta, M=M)
    elif mechanism == "coqf":
        weights = coqf_weights(donations, need_ids, social_groups or [], missing_actor_policy=missing_actor_policy)
    else:
        raise ValueError(f"unsupported mechanism: {mechanism}")
    cap = matching_amount * cap_pct if cap_pct is not None else None
    rows = waterfill(weights, matching_amount, cap=cap, donations=totals)
    donor_counts = {
        need: len({str(d.get("actor") or d.get("donor")) for d in donations if d["needNodeId"] == need})
        for need in need_ids
    }
    for row in rows:
        row["donorCount"] = donor_counts.get(str(row["needNodeId"]), 0)
    return {
        "mechanism": mechanism,
        "rows": rows,
        "totals": {
            "matchingFund": round(sum(float(r["match"]) for r in rows), 2),
            "donations": round(sum(totals.values()), 2),
            "weight": sum(weights.values()),
        },
        "weights": weights,
    }


def counterfactuals(donations: list[dict[str, Any]], need_ids: list[str], matching_amount: float, **kwargs: Any) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for mechanism in ["uniform", "direct", "standard-qf", "pairwise2"]:
        try:
            res = allocate(mechanism, donations, need_ids, matching_amount, **kwargs)
            out[mechanism] = {"rows": res["rows"], "totalWeight": res["totals"]["weight"]}
        except Exception as exc:
            out[mechanism] = {"error": str(exc)}
    try:
        res = allocate("coqf", donations, need_ids, matching_amount, **kwargs)
        out["coqf"] = {"rows": res["rows"], "totalWeight": res["totals"]["weight"]}
    except Exception as exc:
        out["coqf"] = {"unavailable": str(exc)}
    return out


def donor_split_diagnostics(
    donations: list[dict[str, Any]],
    need_ids: list[str],
    matching_amount: float,
    split_factors: list[int] | None = None,
    **kwargs: Any,
) -> list[dict[str, Any]]:
    split_factors = split_factors or [5, 25]
    mechanism = str(kwargs.pop("mechanism", "pairwise2"))
    base = allocate(mechanism, donations, need_ids, matching_amount, **kwargs)
    base_match = {r["needNodeId"]: float(r["match"]) for r in base["rows"]}
    positions: dict[tuple[str, str], float] = {}
    for d in donations:
        key = (str(d.get("actor") or d.get("donor")), str(d["needNodeId"]))
        positions[key] = positions.get(key, 0.0) + float(d["amount"])
    largest = sorted(positions.items(), key=lambda kv: (-kv[1], kv[0]))[:5]
    results = []
    for (actor, need), amount in largest:
        for factor in split_factors:
            mutated = [dict(d) for d in donations if not (str(d.get("actor") or d.get("donor")) == actor and str(d["needNodeId"]) == need)]
            for i in range(factor):
                mutated.append({"actor": f"{actor}#split{i+1}", "donor": f"{actor}#split{i+1}", "needNodeId": need, "amount": amount / factor, "id": f"split-{actor}-{need}-{factor}-{i}"})
            res = allocate(mechanism, mutated, need_ids, matching_amount, **kwargs)
            match = {r["needNodeId"]: float(r["match"]) for r in res["rows"]}
            gain = match.get(need, 0.0) - base_match.get(need, 0.0)
            results.append({
                "actor": actor,
                "needNodeId": need,
                "amount": amount,
                "splitFactor": factor,
                "baseMatch": round(base_match.get(need, 0.0), 6),
                "splitMatch": round(match.get(need, 0.0), 6),
                "matchGain": round(gain, 6),
                "matchGainPct": round((gain / base_match[need] * 100.0) if base_match.get(need, 0.0) else 0.0, 6),
            })
    return results
