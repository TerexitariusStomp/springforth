from __future__ import annotations

import hmac
import importlib.metadata
import os
import platform
from typing import Any

from fastapi import FastAPI, HTTPException, Request

from . import EVALUATOR_VERSION
from .canonical import sha256_obj
from .comparison import (
    comparison_analysis,
    infer_partial_ranking,
    robust_logratio_vector,
    vector_score,
)
from .forecasting import score_forecasts
from .mechanisms import allocate, counterfactuals
from .sensitivity import run_sensitivity

KEY_ALIASES = {
    "needIds": "need_ids",
    "matchingAmount": "matching_amount",
    "capPct": "cap_pct",
    "trustEdges": "trust_edges",
    "socialGroups": "social_groups",
    "missingActorPolicy": "missing_actor_policy",
}


def normalize_keys(payload: dict[str, Any]) -> dict[str, Any]:
    out = dict(payload)
    for camel, snake in KEY_ALIASES.items():
        if camel in out and snake not in out:
            out[snake] = out.pop(camel)
    return out


def evaluator_authorized(authorization: str | None) -> bool:
    expected = os.environ.get("EVALUATOR_TOKEN")
    if not expected:
        return os.environ.get("EVALUATOR_ALLOW_INSECURE") == "1"
    return hmac.compare_digest(authorization or "", f"Bearer {expected}")

DEPENDENCIES = {
    "python": platform.python_version(),
    "numpy": importlib.metadata.version("numpy"),
    "scipy": importlib.metadata.version("scipy"),
    "pandas": importlib.metadata.version("pandas"),
    "statsmodels": importlib.metadata.version("statsmodels"),
    "scoringrules": importlib.metadata.version("scoringrules"),
    "rfc8785": importlib.metadata.version("rfc8785"),
    "partial-rankings": "ebbce35d974d2a51ce177fa595bce47dab5abc7f+sf1",
    "qf-variants": "0f66ea9dbf95bcbaf7176c3c20f00841f303405e+sf2",
}


def evaluate(job: str, payload: dict[str, Any]) -> dict[str, Any]:
    if job == "allocate":
        result = allocate(**normalize_keys(payload))
    elif job == "counterfactuals":
        result = counterfactuals(**normalize_keys(payload))
    elif job == "allocation-sensitivity":
        result = run_sensitivity(normalize_keys(payload))
    elif job == "partial-ranking":
        result = infer_partial_ranking(payload.get("subjects", []), payload.get("comparisons", []), target=float(payload.get("target", 1e-6)))
    elif job == "graded-logratio":
        result = robust_logratio_vector(payload.get("subjects", []), payload.get("comparisons", []), cap=float(payload.get("cap", 100.0)))
    elif job == "vector-score":
        result = vector_score(payload.get("subjects", []), payload.get("comparisons", []), payload.get("vector", {}), payload.get("tiers"))
    elif job == "comparison-analysis":
        result = comparison_analysis(payload.get("subjects", []), payload.get("comparisons", []), caps=payload.get("caps"), target=float(payload.get("target", 1e-6)))
    elif job == "forecast-score":
        result = score_forecasts(payload.get("questions", []), payload.get("forecasts", []), epsilon=float(payload.get("epsilon", 1e-6)), min_calibration_n=int(payload.get("minimumCalibrationN", 20)))
    elif job == "health":
        result = {"ok": True}
    else:
        raise ValueError(f"unknown evaluator job: {job}")
    input_hash = sha256_obj({"job": job, "input": payload})
    output_hash = sha256_obj(result)
    return {
        "evaluator": EVALUATOR_VERSION,
        "job": job,
        "inputHash": input_hash,
        "outputHash": output_hash,
        "dependencies": DEPENDENCIES,
        "result": result,
    }


def create_app():
    app = FastAPI(title="Springforth evaluator", version=EVALUATOR_VERSION)

    @app.get("/health")
    def health() -> dict[str, Any]:
        return {
            "ok": True,
            "evaluator": EVALUATOR_VERSION,
            "dependencies": DEPENDENCIES,
            "authConfigured": bool(os.environ.get("EVALUATOR_TOKEN")),
            "insecureAllowed": os.environ.get("EVALUATOR_ALLOW_INSECURE") == "1",
        }

    @app.post("/evaluate")
    def evaluate_endpoint(body: dict[str, Any], request: Request) -> dict[str, Any]:
        if not evaluator_authorized(request.headers.get("authorization")):
            raise HTTPException(status_code=401, detail="unauthorized")
        try:
            return evaluate(str(body.get("job")), body.get("input") or {})
        except Exception as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    return app


app = create_app()
