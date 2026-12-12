from __future__ import annotations

import math
from collections import defaultdict
from typing import Any

import numpy as np
import scoringrules as sr

EPSILON = 1e-6
MIN_CALIBRATION_N = 20


def forecast_key(row: dict[str, Any]) -> tuple[str, str, str]:
    return (str(row.get("surface") or "manual"), str(row.get("source") or ""), str(row.get("predictor") or row.get("predictorId") or ""))


def outcome_value(outcome: Any) -> float | None:
    if isinstance(outcome, dict):
        outcome = outcome.get("outcome")
    if outcome in ("yes", True, 1):
        return 1.0
    if outcome in ("no", False, 0):
        return 0.0
    return None


def clamp_probability(p: float, eps: float = EPSILON) -> float:
    return min(1.0 - eps, max(eps, float(p)))


def select_cutoff_forecasts(question: dict[str, Any], forecasts: list[dict[str, Any]]) -> list[dict[str, Any]]:
    cutoff = str(question.get("cutoff") or "")
    rows = []
    for f in forecasts:
        if str(f.get("questionId")) != str(question.get("id")):
            continue
        filed = str(f.get("filedAt") or f.get("at") or "")
        if cutoff and filed and filed > cutoff:
            continue
        if float(f.get("probability", -1)) < 0 or float(f.get("probability", 2)) > 1:
            continue
        rows.append(dict(f))
    latest: dict[tuple[str, str, str], dict[str, Any]] = {}
    for f in sorted(rows, key=lambda x: (str(x.get("filedAt") or x.get("at") or ""), str(x.get("id") or ""))):
        latest[forecast_key(f)] = f
    return [latest[k] for k in sorted(latest)]


def thinness_label(row: dict[str, Any]) -> str:
    liquidity = row.get("liquidity")
    volume = row.get("volume")
    traders = row.get("uniqueTraders", row.get("uniqueTraderCount"))
    if liquidity is None and volume is None and traders is None:
        return "missing-depth-metadata"
    try:
        if traders is not None and float(traders) < 5:
            return "thin"
        if liquidity is not None and float(liquidity) < 1000:
            return "thin"
        if volume is not None and float(volume) < 1000:
            return "thin"
    except (TypeError, ValueError):
        return "missing-depth-metadata"
    return "not-thin"


def score_forecasts(
    questions: list[dict[str, Any]],
    forecasts: list[dict[str, Any]],
    epsilon: float = EPSILON,
    min_calibration_n: int = MIN_CALIBRATION_N,
) -> dict[str, Any]:
    resolved = []
    invalid_count = unresolved_count = 0
    per_question = []
    scored_rows = []
    for q in sorted(questions, key=lambda x: str(x.get("id"))):
        y = outcome_value(q.get("resolution"))
        if y is None:
            if (isinstance(q.get("resolution"), dict) and q["resolution"].get("outcome") == "invalid") or q.get("resolution") == "invalid":
                invalid_count += 1
            else:
                unresolved_count += 1
            continue
        resolved.append((q, y))
    base_rate = float(np.mean([y for _, y in resolved])) if resolved else None
    for q, y in resolved:
        rows = select_cutoff_forecasts(q, forecasts)
        qrows = []
        for f in rows:
            p = clamp_probability(float(f["probability"]), epsilon)
            brier = float(sr.brier_score([y], [p])[0])
            logv = float(sr.log_score([y], [p])[0])
            surface, source, predictor = forecast_key(f)
            row = {
                "questionId": str(q["id"]),
                "forecastId": str(f.get("id") or ""),
                "surface": surface,
                "source": source,
                "predictor": predictor,
                "probability": float(f["probability"]),
                "clampedProbability": p,
                "outcome": y,
                "brier": brier,
                "logScore": logv,
                "filedAt": str(f.get("filedAt") or f.get("at") or ""),
                "thinness": thinness_label(f),
                "liquidity": f.get("liquidity"),
                "volume": f.get("volume"),
                "uniqueTraders": f.get("uniqueTraders", f.get("uniqueTraderCount")),
            }
            qrows.append(row)
            scored_rows.append(row)
        per_question.append({
            "questionId": str(q["id"]),
            "outcome": "yes" if y else "no",
            "scoredForecasts": len(qrows),
            "meanBrier": float(np.mean([r["brier"] for r in qrows])) if qrows else None,
            "meanLogScore": float(np.mean([r["logScore"] for r in qrows])) if qrows else None,
        })
    surfaces: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for row in scored_rows:
        surfaces[row["surface"]].append(row)
    surface_summaries = []
    for surface in sorted(surfaces):
        rows = surfaces[surface]
        briers = np.asarray([r["brier"] for r in rows], dtype=float)
        logs = np.asarray([r["logScore"] for r in rows], dtype=float)
        n = len(rows)
        brier_mean = float(np.mean(briers)) if n else None
        ref_briers = None
        bss = None
        if base_rate is not None:
            ref_briers = np.asarray([(y - base_rate) ** 2 for y, in [(r["outcome"],) for r in rows]], dtype=float)
            denom = float(np.mean(ref_briers)) if len(ref_briers) else 0.0
            bss = None if denom <= 0 else 1.0 - float(np.mean(briers)) / denom
        se = float(np.std(briers, ddof=1) / math.sqrt(n)) if n > 1 else None
        missing_depth = sum(1 for r in rows if r["thinness"] == "missing-depth-metadata")
        thin = sum(1 for r in rows if r["thinness"] == "thin")
        surface_summaries.append({
            "surface": surface,
            "n": n,
            "meanBrier": brier_mean,
            "meanLogScore": float(np.mean(logs)) if n else None,
            "brierSkillScore": bss,
            "standardError": se,
            "standardErrorCaveat": "independence approximation; paired question-level comparison preferred",
            "thinCount": thin,
            "missingDepthMetadataCount": missing_depth,
            "calibrationClaim": "suppressed-small-n" if n < min_calibration_n else "eligible",
        })
    paired = []
    by_q_surface: dict[str, dict[str, list[float]]] = defaultdict(lambda: defaultdict(list))
    for r in scored_rows:
        by_q_surface[r["questionId"]][r["surface"]].append(float(r["brier"]))
    common_surfaces = sorted({r["surface"] for r in scored_rows})
    for i, a in enumerate(common_surfaces):
        for b in common_surfaces[i + 1:]:
            diffs = []
            for surf in by_q_surface.values():
                if a in surf and b in surf:
                    diffs.append(float(np.mean(surf[a])) - float(np.mean(surf[b])))
            if diffs:
                paired.append({
                    "surfaceA": a,
                    "surfaceB": b,
                    "pairedQuestions": len(diffs),
                    "meanBrierDifference": float(np.mean(diffs)),
                    "standardError": float(np.std(diffs, ddof=1) / math.sqrt(len(diffs))) if len(diffs) > 1 else None,
                })
    strata: dict[str, list[float]] = defaultdict(list)
    for r in scored_rows:
        strata[r["thinness"]].append(float(r["brier"]))
    return {
        "algorithm": "forecast-score/v1",
        "epsilon": epsilon,
        "resolvedQuestions": len(resolved),
        "invalidQuestions": invalid_count,
        "unresolvedQuestions": unresolved_count,
        "baseRate": base_rate,
        "minimumCalibrationN": min_calibration_n,
        "questions": per_question,
        "scores": scored_rows,
        "surfaces": surface_summaries,
        "pairedSurfaceComparisons": paired,
        "thinnessStrata": [
            {"label": key, "n": len(vals), "meanBrier": float(np.mean(vals))}
            for key, vals in sorted(strata.items())
        ],
        "interpretation": "lower Brier/log scores are better; scores measure occurrence forecasting, not welfare, impact, or causal attribution",
    }
