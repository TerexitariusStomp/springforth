from __future__ import annotations

import contextlib
import io
import math
from collections import defaultdict
from typing import Any

import numpy as np
import statsmodels.api as sm

from vendor.partial_rankings.model import partial_rankings
from vendor.partial_rankings.preprocessing import get_edges


def _pair_key(a: str, b: str) -> tuple[str, str]:
    return tuple(sorted((str(a), str(b))))  # type: ignore[return-value]


def comparison_diagnostics(subjects: list[str], comparisons: list[dict[str, Any]]) -> dict[str, Any]:
    subjects = sorted(map(str, subjects))
    degree = {s: 0 for s in subjects}
    pair_counts: dict[tuple[str, str], int] = defaultdict(int)
    directional: dict[tuple[str, str], dict[str, int]] = defaultdict(lambda: {"ab": 0, "ba": 0, "tie": 0})
    missing_rationale = capped = explicit_ties = 0
    magnitudes = []
    parent = {s: s for s in subjects}

    def find(x: str) -> str:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    def union(a: str, b: str) -> None:
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[rb] = ra

    for c in comparisons:
        a, b = str(c["a"]), str(c["b"])
        if a not in degree or b not in degree:
            continue
        degree[a] += 1
        degree[b] += 1
        union(a, b)
        pk = _pair_key(a, b)
        pair_counts[pk] += 1
        mag = float(c.get("magnitude", 1.0))
        magnitudes.append(mag)
        if mag > 100:
            capped += 1
        if mag > 10 and not str(c.get("rationale") or c.get("note") or "").strip():
            missing_rationale += 1
        winner = c.get("winner")
        if not winner:
            explicit_ties += 1
            directional[pk]["tie"] += 1
        else:
            orient = "ab" if (str(winner) == a) == (pk[0] == a) else "ba"
            directional[pk][orient] += 1

    repeated = sum(1 for n in pair_counts.values() if n > 1)
    conflicts = sum(1 for v in directional.values() if v["ab"] and v["ba"])
    agreements = sum(1 for v in directional.values() if (v["ab"] or v["ba"]) and not (v["ab"] and v["ba"]))
    components: dict[str, list[str]] = defaultdict(list)
    for s in subjects:
        components[find(s)].append(s)
    comp_sizes = sorted((len(v) for v in components.values()), reverse=True)
    vals = sorted(degree.values())
    return {
        "subjectCount": len(subjects),
        "comparisonCount": len(comparisons),
        "degree": {
            "min": vals[0] if vals else 0,
            "median": float(np.median(vals)) if vals else 0.0,
            "max": vals[-1] if vals else 0,
            "zeroDegreeSubjects": sum(1 for v in vals if v == 0),
        },
        "components": {"count": len(comp_sizes), "sizes": comp_sizes},
        "repeatedPairCount": repeated,
        "directionalConflictCount": conflicts,
        "agreeingPairCount": agreements,
        "explicitTieCount": explicit_ties,
        "missingRationaleCount": missing_rationale,
        "cappedMagnitudeCount": capped,
        "magnitude": {
            "max": max(magnitudes) if magnitudes else 0.0,
            "p90": float(np.percentile(magnitudes, 90)) if magnitudes else 0.0,
        },
    }


def infer_partial_ranking(subjects: list[str], comparisons: list[dict[str, Any]], target: float = 1e-6) -> dict[str, Any]:
    subjects = sorted(map(str, subjects))
    diagnostics = comparison_diagnostics(subjects, comparisons)
    edges_input: list[list[float | int]] = []
    index = {s: i + 1 for i, s in enumerate(subjects)}
    reverse = {v: k for k, v in index.items()}
    for c in comparisons:
        a, b = str(c.get("a")), str(c.get("b"))
        if a not in index or b not in index or a == b:
            continue
        winner = str(c.get("winner") or "")
        # Direction-only evidence is primary: a named winner is a win even
        # when magnitude is absent/defaulted to 1. Magnitude never changes the
        # partial-ranking input; it is analyzed separately as secondary
        # ratio-scale evidence.
        if winner in {a, b}:
            loser = b if winner == a else a
            edges_input.append([index[winner], index[loser], 1.0])
        else:
            edges_input.append([index[a], index[b], 0.5])
            edges_input.append([index[b], index[a], 0.5])
    if not edges_input:
        return {
            "algorithm": "partial-bt/v1",
            "tiers": [{"tier": 0, "subjects": subjects, "strength": 1.0}],
            "strengths": {s: 1.0 for s in subjects},
            "warnings": ["no usable comparisons; all subjects tied/no evidence"],
            "diagnostics": diagnostics,
            "objective": {"dl": None, "btDl": None, "lpor": None, "compressionRatio": None},
            "boundaryMargins": [],
        }
    arr = np.array(edges_input, dtype=float)
    e_out, e_in = get_edges(arr)
    compared_ids = sorted({int(x) for x in arr[:, :2].flatten()})
    N = len(compared_ids)
    M = float(sum(float(x[2]) for x in edges_input))
    with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
        result = partial_rankings(N, M, e_out, e_in, TARGET=target, force_merge=True, exact=True, sync=False, full_trace=False, verbose=False)
    clusters = result.get("Clusters", {})
    strengths_raw = result.get("Strengths", {})
    tiers_tmp = []
    for key, members in clusters.items():
        member_subjects = sorted(reverse[int(m)] for m in members if int(m) in reverse)
        if not member_subjects:
            continue
        strength = float(strengths_raw.get(key, 1.0))
        tiers_tmp.append({"subjects": member_subjects, "strength": strength})
    tiers_tmp.sort(key=lambda t: (-t["strength"], t["subjects"]))
    strengths: dict[str, float] = {}
    tiers = []
    for rank, row in enumerate(tiers_tmp):
        for s in row["subjects"]:
            strengths[s] = round(row["strength"], 12)
        tiers.append({"tier": rank, "subjects": row["subjects"], "strength": round(row["strength"], 12)})
    compared = {s for row in tiers for s in row["subjects"]}
    no_evidence = sorted(set(subjects) - compared)
    warnings = []
    if no_evidence:
        warnings.append(f"{len(no_evidence)} subjects have no usable comparisons")
    if diagnostics["components"]["count"] > 1:
        warnings.append("comparison graph is disconnected; cross-component ordering is weakly identified")
    boundary_margins = []
    for i in range(len(tiers) - 1):
        hi, lo = tiers[i]["strength"], tiers[i + 1]["strength"]
        boundary_margins.append({
            "afterTier": i,
            "logStrengthRatio": round(math.log(max(hi, 1e-300) / max(lo, 1e-300)), 12),
            "strengthRatio": round(max(hi, 1e-300) / max(lo, 1e-300), 12),
        })
    return {
        "algorithm": "partial-bt/v1",
        "tiers": tiers,
        "strengths": strengths,
        "warnings": warnings,
        "diagnostics": diagnostics,
        "objective": {
            "dl": float(result.get("DL", 0.0)),
            "btDl": float(result.get("BT_DL", 0.0)),
            "lpor": float(result.get("LPOR", 0.0)),
            "compressionRatio": float(result.get("CR", 0.0)),
            "rankCount": int(result.get("R", len(tiers))),
            "btRankCount": int(result.get("BT_R", 0)),
        },
        "boundaryMargins": boundary_margins,
        "noEvidenceSubjects": no_evidence,
    }


def robust_logratio_vector(subjects: list[str], comparisons: list[dict[str, Any]], cap: float = 100.0) -> dict[str, Any]:
    subjects = sorted(map(str, subjects))
    idx = {s: i for i, s in enumerate(subjects)}
    x_rows, y_rows, used = [], [], []
    free_subjects = subjects[:-1]
    free_idx = {s: i for i, s in enumerate(free_subjects)}

    def add(row: list[float], subject: str, value: float) -> None:
        if subject in free_idx:
            row[free_idx[subject]] += value

    for c in comparisons:
        a, b = str(c.get("a")), str(c.get("b"))
        if a not in idx or b not in idx or a == b:
            continue
        winner = str(c.get("winner") or "")
        mag = min(max(float(c.get("magnitude", 1.0)), 1.0), cap)
        # A direction with default magnitude 1 carries no ratio-scale strength
        # measurement. It still informs partial-BT, but it must not become a
        # fake exact equality constraint in the secondary magnitude fit.
        if winner in {a, b} and mag <= 1.0:
            continue
        if winner not in {a, b}:
            # Defensive normalization for offline callers: winnerless rows are
            # ties, so a stray magnitude cannot invent a direction.
            mag = 1.0
        row = [0.0] * len(free_subjects)
        if winner == a:
            add(row, a, 1.0); add(row, b, -1.0)
        elif winner == b:
            add(row, a, -1.0); add(row, b, 1.0)
        else:
            add(row, a, 1.0); add(row, b, -1.0)
        x_rows.append(row)
        y_rows.append(math.log(mag))
        used.append(c)
    if not x_rows:
        raise ValueError("no usable magnitude comparisons")
    if len(x_rows) < len(subjects):
        raise ValueError("insufficient comparisons for identified robust log-ratio vector")
    x = np.asarray(x_rows)
    y = np.asarray(y_rows)
    if np.linalg.matrix_rank(x) < len(free_subjects):
        raise ValueError("comparison graph does not identify a connected log-ratio vector")
    model = sm.RLM(y, x, M=sm.robust.norms.HuberT())
    fit = model.fit()
    beta_free = np.asarray(fit.params, dtype=float)
    beta = np.zeros(len(subjects))
    beta[:len(free_subjects)] = beta_free
    # reference subject remains zero; translation is arbitrary and removed below
    residuals = np.asarray(fit.resid, dtype=float)
    weights = np.asarray(getattr(fit, "weights", np.ones_like(residuals)), dtype=float)
    shifted = beta - float(np.max(beta))
    expv = np.exp(np.clip(shifted, -700, 0))
    total = float(expv.sum()) or 1.0
    vector = {s: float(expv[idx[s]] / total) for s in subjects}
    abs_residuals = np.abs(residuals)
    threshold = np.percentile(abs_residuals, 90) if len(residuals) else 0.0
    # "High" must mean materially nonzero, not merely in the top decile of
    # floating-point noise. Exact/consistent comparison sets otherwise report
    # most rows as high-residual even when the robust fit is perfect.
    material_residual = 1e-8
    return {
        "algorithm": "graded-logratio/v1",
        "ratioScaleAssumption": "juror-reported magnitudes interpreted as log ratios",
        "cap": cap,
        "vector": vector,
        "diagnostics": {
            "usedComparisons": len(used),
            "residualMean": float(np.mean(np.abs(residuals))),
            "residualP90": float(np.percentile(np.abs(residuals), 90)),
            "residualMax": float(np.max(np.abs(residuals))),
            "highResidualCount": int(np.sum((abs_residuals >= threshold) & (abs_residuals > material_residual))) if len(residuals) else 0,
            "highResidualMaterialThreshold": material_residual,
            "downweightedCount": int(np.sum(weights < 0.999999)) if len(weights) else 0,
        },
    }


def vector_score(subjects: list[str], comparisons: list[dict[str, Any]], vector: dict[str, float], tiers: list[dict[str, Any]] | None = None) -> dict[str, Any]:
    total = sum(max(0.0, float(vector.get(s, 0.0))) for s in subjects) or 1.0
    normalized = {s: max(0.0, float(vector.get(s, 0.0))) / total for s in sorted(subjects)}
    agree = disagree = unknown = ties = covered = 0
    inversions = []
    eps = 1e-12
    for c in comparisons:
        a, b = str(c.get("a")), str(c.get("b"))
        if a not in normalized or b not in normalized:
            unknown += 1
            continue
        covered += 1
        winner = str(c.get("winner") or "")
        va, vb = normalized[a], normalized[b]
        if not winner:
            ties += 1
            if abs(va - vb) <= eps:
                agree += 0.5
            else:
                disagree += 0.5
                inversions.append({"a": a, "b": b, "type": "tie-violation"})
            continue
        loser = b if winner == a else a
        if winner not in normalized or loser not in normalized:
            unknown += 1
            continue
        if normalized[winner] > normalized[loser] + eps:
            agree += 1
        elif abs(normalized[winner] - normalized[loser]) <= eps:
            agree += 0.5
        else:
            disagree += 1
            inversions.append({"winner": winner, "loser": loser, "type": "inversion"})
    tier_violations = 0
    if tiers:
        tier_of = {}
        for t in tiers:
            for s in t.get("subjects", []):
                tier_of[str(s)] = int(t.get("tier", 0))
        for inv in inversions:
            w, l = inv.get("winner"), inv.get("loser")
            if w and l and tier_of.get(str(w), 0) > tier_of.get(str(l), 0):
                tier_violations += 1
    denominator = max(1, covered)
    return {
        "vector": normalized,
        "coverage": {"comparisons": covered, "unknown": unknown, "rate": covered / max(1, len(comparisons))},
        "directionalAgreement": agree / denominator,
        "inversions": {"count": len(inversions), "rate": len(inversions) / denominator, "examples": inversions[:20]},
        "ties": ties,
        "tierViolationCount": tier_violations,
    }


def comparison_analysis(
    subjects: list[str],
    comparisons: list[dict[str, Any]],
    caps: list[float] | None = None,
    target: float = 1e-6,
    max_leave_one_out: int = 10,
) -> dict[str, Any]:
    caps = caps or [10.0, 100.0, 1000.0]
    primary = infer_partial_ranking(subjects, comparisons, target=target)
    magnitude_vectors = {}
    for cap in caps:
        try:
            magnitude_vectors[str(int(cap) if float(cap).is_integer() else cap)] = robust_logratio_vector(subjects, comparisons, cap=cap)
        except Exception as exc:
            magnitude_vectors[str(int(cap) if float(cap).is_integer() else cap)] = {"unavailable": str(exc)}
    jurors: dict[str, dict[str, Any]] = {}
    pair_directions: dict[tuple[str, str], dict[str, int]] = defaultdict(lambda: {"ab": 0, "ba": 0})
    for c in comparisons:
        pk = _pair_key(str(c.get("a")), str(c.get("b")))
        winner = str(c.get("winner") or "")
        if winner:
            orient = "ab" if (winner == pk[0]) else "ba"
            pair_directions[pk][orient] += 1
    for c in sorted(comparisons, key=lambda x: (str(x.get("at") or ""), str(x.get("id") or ""))):
        juror = str(c.get("juror") or c.get("actor") or "")
        row = jurors.setdefault(juror, {
            "comparisons": 0, "extremeMagnitudeCount": 0, "missingRationaleCount": 0,
            "againstPairMajorityCount": 0, "explicitTieCount": 0,
            "interpretation": "diagnostic only — not a reliability or exclusion score",
        })
        row["comparisons"] += 1
        mag = float(c.get("magnitude", 1.0))
        winner = str(c.get("winner") or "")
        if mag > 10:
            row["extremeMagnitudeCount"] += 1
            if not str(c.get("rationale") or c.get("note") or "").strip():
                row["missingRationaleCount"] += 1
        if not winner:
            row["explicitTieCount"] += 1
        else:
            pk = _pair_key(str(c.get("a")), str(c.get("b")))
            orient = "ab" if (winner == pk[0]) else "ba"
            directions = pair_directions[pk]
            majority = "ab" if directions["ab"] >= directions["ba"] else "ba"
            if directions[majority] > directions[orient]:
                row["againstPairMajorityCount"] += 1
    ordered = sorted(enumerate(comparisons), key=lambda x: (
        -float(x[1].get("magnitude", 1.0)), str(x[1].get("id") or ""), x[0]
    ))[:max_leave_one_out]
    base_tiers = primary.get("tiers", [])
    loco = []
    for original_index, comp in ordered:
        reduced = [c for i, c in enumerate(comparisons) if i != original_index]
        try:
            variant = infer_partial_ranking(subjects, reduced, target=target)
            loco.append({
                "comparisonId": str(comp.get("id") or original_index),
                "tierCount": len(variant.get("tiers", [])),
                "tierStructureChanged": variant.get("tiers", []) != base_tiers,
            })
        except Exception as exc:
            loco.append({"comparisonId": str(comp.get("id") or original_index), "unavailable": str(exc)})
    return {
        "algorithm": "comparison-analysis/v1",
        "primary": primary,
        "magnitude": {
            "ratioScaleAssumption": "juror-reported magnitudes interpreted as log ratios",
            "caps": magnitude_vectors,
        },
        "jurorDiagnostics": jurors,
        "leaveOneComparisonOut": loco,
        "interpretation": "partial tiers are the primary output; magnitude vectors are secondary assumption-labeled evidence, not welfare or impact measurements",
    }
