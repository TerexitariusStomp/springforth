from __future__ import annotations

from copy import deepcopy
from math import sqrt
from typing import Any

from .mechanisms import allocate, donor_split_diagnostics, normalize_input


def _match_map(result: dict[str, Any]) -> dict[str, float]:
    return {str(r["needNodeId"]): float(r.get("match", 0.0)) for r in result.get("rows", [])}


def _diff(base: dict[str, float], current: dict[str, float]) -> dict[str, Any]:
    keys = sorted(set(base) | set(current))
    deltas = {k: round(current.get(k, 0.0) - base.get(k, 0.0), 6) for k in keys}
    return {
        "maxAbsDelta": round(max((abs(v) for v in deltas.values()), default=0.0), 6),
        "deltas": deltas,
    }


def cross_group_support(donations: list[dict[str, Any]], need_ids: list[str], social_groups: list[dict[str, Any]] | None) -> dict[str, Any]:
    if not social_groups:
        return {"available": False, "reason": "no explicit frozen social groups"}
    memberships: dict[str, dict[str, float]] = {}
    for group in social_groups:
        gid = str(group.get("id"))
        for actor, weight in (group.get("members") or {}).items():
            w = max(0.0, float(weight))
            if w:
                memberships.setdefault(str(actor), {})[gid] = memberships.setdefault(str(actor), {}).get(gid, 0.0) + w
    rows = []
    for need in sorted(map(str, need_ids)):
        amounts: dict[str, float] = {}
        for d in donations:
            if str(d.get("needNodeId")) == need:
                actor = str(d.get("actor") or d.get("donor"))
                amounts[actor] = amounts.get(actor, 0.0) + float(d.get("amount", 0))
        attributed: dict[str, float] = {}
        for actor, amount in sorted(amounts.items()):
            member = memberships.get(actor) or {f"ungrouped:{actor}": 1.0}
            total_weight = sum(member.values()) or 1.0
            for gid, weight in member.items():
                attributed[gid] = attributed.get(gid, 0.0) + amount * weight / total_weight
        subtotal = sum(attributed.values())
        actors = sorted(amounts)
        shared_mass = cross_mass = 0.0
        for i, a in enumerate(actors):
            for b in actors[i + 1:]:
                mass = sqrt(max(0.0, amounts[a]) * max(0.0, amounts[b]))
                if mass <= 0:
                    continue
                if set(memberships.get(a, {f"ungrouped:{a}": 1.0})) & set(memberships.get(b, {f"ungrouped:{b}": 1.0})):
                    shared_mass += mass
                else:
                    cross_mass += mass
        pair_total = shared_mass + cross_mass
        rows.append({
            "needNodeId": need,
            "groupHhi": sum((v / subtotal) ** 2 for v in attributed.values()) if subtotal else 0.0,
            "crossGroupSupportShare": (cross_mass / pair_total) if pair_total else None,
            "sharedGroupPairMass": round(shared_mass, 6),
            "crossGroupPairMass": round(cross_mass, 6),
        })
    return {
        "available": True,
        "needs": rows,
        "attribution": "direct donation amounts apportioned by normalized explicit group weights; ungrouped actors are isolated diagnostic groups",
        "interpretation": "support concentration diagnostic only; not identity inference, collusion proof, or causal evidence",
    }


def concentration_diagnostics(donations: list[dict[str, Any]], need_ids: list[str], social_groups: list[dict[str, Any]] | None = None) -> dict[str, Any]:
    total = sum(float(d.get("amount", 0)) for d in donations)
    by_donor: dict[str, float] = {}
    by_need: dict[str, dict[str, float]] = {n: {} for n in sorted(need_ids)}
    for d in donations:
        donor = str(d.get("actor") or d.get("donor"))
        amount = float(d.get("amount", 0))
        by_donor[donor] = by_donor.get(donor, 0.0) + amount
        need = str(d.get("needNodeId"))
        if need in by_need:
            by_need[need][donor] = by_need[need].get(donor, 0.0) + amount
    dominant = max(by_donor.values()) / total if total and by_donor else 0.0
    donor_hhi = sum((v / total) ** 2 for v in by_donor.values()) if total else 0.0
    need_rows = []
    for need in sorted(by_need):
        vals = by_need[need]
        subtotal = sum(vals.values())
        need_rows.append({
            "needNodeId": need,
            "dominantDonorShare": (max(vals.values()) / subtotal) if subtotal else 0.0,
            "donorHhi": sum((v / subtotal) ** 2 for v in vals.values()) if subtotal else 0.0,
        })
    return {
        "dominantDonorShare": dominant,
        "donorHhi": donor_hhi,
        "needs": need_rows,
        "crossGroupSupport": cross_group_support(donations, need_ids, social_groups),
        "interpretation": "concentration diagnostic only; not proof of collusion or identity",
    }


def run_sensitivity(base_input: dict[str, Any], max_leave_one_out: int = 10) -> dict[str, Any]:
    raw = deepcopy(base_input)
    mechanism = str(raw.pop("mechanism", "pairwise2"))
    # The service lane normalizes camelCase once, but offline callers may not.
    # Normalize before mutation so a scenario never contains both spellings of
    # a key (which allocate correctly rejects as ambiguous input).
    base = normalize_input(raw)
    base_result = allocate(**{**base, "mechanism": mechanism})
    base_matches = _match_map(base_result)
    scenarios = []

    def run(name: str, mutate) -> None:
        variant = deepcopy(base)
        mutate(variant)
        try:
            result = allocate(**{**variant, "mechanism": mechanism})
            scenarios.append({"scenario": name, **_diff(base_matches, _match_map(result))})
        except Exception as exc:
            scenarios.append({"scenario": name, "unavailable": str(exc)})

    if base.get("cap_pct") is not None:
        run("cap-removed", lambda v: v.__setitem__("cap_pct", None))
    run("alpha-plus-25pct", lambda v: v.__setitem__("alpha", float(v.get("alpha", 4.0)) * 1.25))
    run("alpha-minus-25pct", lambda v: v.__setitem__("alpha", float(v.get("alpha", 4.0)) * 0.75))
    run("beta-plus-25pct", lambda v: v.__setitem__("beta", float(v.get("beta", 1.0)) * 1.25))
    run("beta-minus-25pct", lambda v: v.__setitem__("beta", float(v.get("beta", 1.0)) * 0.75))
    if mechanism == "pairwise2":
        run("M-half", lambda v: v.__setitem__("M", float(v.get("M", 0.01)) * 0.5))
        run("M-double", lambda v: v.__setitem__("M", float(v.get("M", 0.01)) * 2.0))
    run("demo-excluded", lambda v: v.__setitem__("donations", [d for d in v.get("donations", []) if not d.get("demo")]))
    run("donor-identity-casefolded", lambda v: v.__setitem__("donations", [
        {**d, "actor": str(d.get("actor") or d.get("donor")).lower(), "donor": str(d.get("actor") or d.get("donor")).lower()}
        for d in v.get("donations", [])
    ]))
    donors = sorted({str(d.get("actor") or d.get("donor")) for d in base.get("donations", [])})[:max_leave_one_out]
    for donor in donors:
        run(f"leave-one-out-donor:{donor}", lambda v, donor=donor: v.__setitem__(
            "donations", [d for d in v.get("donations", []) if str(d.get("actor") or d.get("donor")) != donor]
        ))
    try:
        splits = donor_split_diagnostics(**{**base, "mechanism": mechanism})
    except Exception as exc:
        splits = []
        split_error = str(exc)
    else:
        split_error = None
    return {
        "algorithm": "allocation-sensitivity/v1",
        "base": {"mechanism": mechanism, "matches": base_matches},
        "scenarios": scenarios,
        "donorSplitting": {"rows": splits, "error": split_error},
        "concentration": concentration_diagnostics(
            base.get("donations", []),
            base.get("need_ids") or [],
            base.get("social_groups") or [],
        ),
        "interpretation": "deterministic fragility diagnostics, not confidence intervals, welfare estimates, or proof of collusion",
    }
