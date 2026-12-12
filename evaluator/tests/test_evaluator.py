import hashlib
import json
import subprocess
import sys
from pathlib import Path

from springforth_eval.api import evaluate, evaluator_authorized
from springforth_eval.canonical import canonical_text, sha256_obj
from springforth_eval.comparison import (
    infer_partial_ranking,
    robust_logratio_vector,
    vector_score,
)
from springforth_eval.forecasting import score_forecasts
from springforth_eval.mechanisms import allocate

ROOT = Path(__file__).resolve().parents[1]


def test_canonicalization_key_order_stable():
    a = {"b": 1, "a": {"z": [True, None], "y": 2.5}}
    b = {"a": {"y": 2.5, "z": [True, None]}, "b": 1}
    assert canonical_text(a) == canonical_text(b)
    assert sha256_obj(a) == hashlib.sha256(canonical_text(a).encode()).hexdigest()


def test_standard_qf_cap_deterministic():
    payload = {
        "mechanism": "standard-qf",
        "needIds": ["a", "b"],
        "matchingAmount": 100,
        "capPct": 0.6,
        "donations": [
            {"id": "d1", "actor": "alice", "needNodeId": "a", "amount": 4},
            {"id": "d2", "actor": "bob", "needNodeId": "a", "amount": 4},
            {"id": "d3", "actor": "carol", "needNodeId": "b", "amount": 16},
        ],
    }
    r1 = evaluate("allocate", payload)
    r2 = evaluate("allocate", payload)
    assert r1 == r2
    rows = {r["needNodeId"]: r for r in r1["result"]["rows"]}
    assert rows["a"]["match"] == 60
    assert rows["b"]["match"] == 0


def test_pairwise2_and_coqf_smoke():
    base = {
        "needIds": ["a", "b"],
        "matchingAmount": 100,
        "donations": [
            {"id": "d1", "actor": "alice", "needNodeId": "a", "amount": 4},
            {"id": "d2", "actor": "bob", "needNodeId": "a", "amount": 4},
            {"id": "d3", "actor": "carol", "needNodeId": "b", "amount": 16},
        ],
    }
    pairwise = allocate(mechanism="pairwise2", **base)
    assert pairwise["weights"]["a"] > 0
    coqf = allocate(
        mechanism="coqf",
        **base,
        social_groups=[
            {"id": "east", "members": {"alice": 1}},
            {"id": "west", "members": {"bob": 1, "carol": 1}},
        ],
    )
    assert coqf["weights"]["a"] == 8.0


def test_coqf_singleton_groups_recover_qf_cross_term():
    result = allocate(
        mechanism="coqf",
        needIds=["a"],
        matchingAmount=100,
        donations=[
            {"id": "d1", "actor": "alice", "needNodeId": "a", "amount": 4},
            {"id": "d2", "actor": "bob", "needNodeId": "a", "amount": 9},
        ],
        social_groups=[
            {"id": "alice", "members": {"alice": 1}},
            {"id": "bob", "members": {"bob": 1}},
        ],
    )
    # Algorithm 2 iterates ordered group pairs, so singleton groups recover
    # the standard QF cross term 2*sqrt(4*9)=12.
    assert result["weights"]["a"] == 12.0


def test_coqf_shared_members_are_excluded_from_symmetric_difference_mass():
    result = allocate(
        mechanism="coqf",
        needIds=["a"],
        matchingAmount=100,
        donations=[
            {"id": "d1", "actor": "east-only", "needNodeId": "a", "amount": 4},
            {"id": "d2", "actor": "west-only", "needNodeId": "a", "amount": 9},
            {"id": "d3", "actor": "both", "needNodeId": "a", "amount": 100},
        ],
        social_groups=[
            {"id": "east", "members": {"east-only": 1, "both": 1}},
            {"id": "west", "members": {"west-only": 1, "both": 1}},
        ],
    )
    # The large shared-member contribution does not count on either side of
    # the east/west symmetric difference; only 4 and 9 remain -> 12.
    assert result["weights"]["a"] == 12.0


def test_pairwise2_discounts_large_coordinated_contribution_mass():
    def rows(scale):
        return [
            {"id": "t1", "actor": "x", "needNodeId": "n1", "amount": 1},
            {"id": "t2", "actor": "y", "needNodeId": "n1", "amount": 1},
            {"id": "c1", "actor": "x", "needNodeId": "n2", "amount": scale},
            {"id": "c2", "actor": "y", "needNodeId": "n2", "amount": scale},
        ]
    low = allocate(mechanism="pairwise2", needIds=["n1", "n2"], matchingAmount=100, donations=rows(1), M=0.01, beta=1.0)
    high = allocate(mechanism="pairwise2", needIds=["n1", "n2"], matchingAmount=100, donations=rows(10_000), M=0.01, beta=1.0)
    assert high["weights"]["n1"] < low["weights"]["n1"]


def strong_chain(n=6, repeats=8):
    subjects = [chr(ord("a") + i) for i in range(n)]
    comparisons = []
    for i, a in enumerate(subjects):
        for b in subjects[i + 1 :]:
            for _ in range(repeats):
                comparisons.append({"a": a, "b": b, "winner": a, "magnitude": 2, "rationale": "fixture"})
    return subjects, comparisons


def test_partial_ranking_deterministic_and_splits_strong_evidence():
    subjects, comparisons = strong_chain()
    r1 = infer_partial_ranking(subjects, comparisons)
    r2 = infer_partial_ranking(subjects, comparisons)
    assert r1 == r2
    assert len(r1["tiers"]) == len(subjects)
    assert r1["tiers"][0]["subjects"] == ["a"]


def test_sparse_evidence_collapses_to_ties():
    subjects = ["a", "b", "c", "d"]
    comparisons = [
        {"a": "a", "b": "b", "winner": "a", "magnitude": 2},
        {"a": "b", "b": "c", "winner": "b", "magnitude": 2},
    ]
    result = infer_partial_ranking(subjects, comparisons)
    assert len(result["tiers"]) == 1
    assert set(result["tiers"][0]["subjects"]) == {"a", "b", "c"}
    assert result["noEvidenceSubjects"] == ["d"]


def test_direction_with_default_magnitude_still_counts_as_direction():
    subjects, directional = strong_chain(n=4, repeats=2)
    for row in directional:
        row["magnitude"] = 1
    baseline = infer_partial_ranking(subjects, strong_chain(n=4, repeats=2)[1])
    directional_result = infer_partial_ranking(subjects, directional)
    assert directional_result["tiers"] == baseline["tiers"]
    assert directional_result["objective"] == baseline["objective"]
    scored = vector_score(subjects, directional[:1], {"a": 1, "b": 0, "c": 0, "d": 0})
    assert scored["directionalAgreement"] == 1
    assert scored["ties"] == 0


def test_default_magnitude_direction_is_not_fake_ratio_scale_evidence():
    subjects, comparisons = strong_chain(n=4, repeats=2)
    for row in comparisons:
        row["magnitude"] = 1
    try:
        robust_logratio_vector(subjects, comparisons)
    except ValueError as exc:
        assert "no usable magnitude comparisons" in str(exc)
    else:
        raise AssertionError("magnitude-1 directions must not create exact ratio-scale rows")


def test_graded_logratio_perfect_fit_has_no_high_residuals():
    fitted = robust_logratio_vector(
        ["a", "b", "c"],
        [
            {"a": "a", "b": "b", "winner": "a", "magnitude": 2},
            {"a": "b", "b": "c", "winner": "b", "magnitude": 2},
            {"a": "a", "b": "c", "winner": "a", "magnitude": 4},
        ],
    )
    assert fitted["diagnostics"]["residualMean"] < 1e-10
    assert fitted["diagnostics"]["highResidualCount"] == 0


def test_graded_logratio_and_vector_score():
    subjects, comparisons = strong_chain(n=4, repeats=2)
    fitted = robust_logratio_vector(subjects, comparisons)
    assert fitted["vector"]["a"] > fitted["vector"]["d"]
    scored = vector_score(subjects, comparisons, fitted["vector"])
    assert scored["directionalAgreement"] == 1
    assert scored["inversions"]["count"] == 0


def test_forecast_scoring_vectors():
    result = score_forecasts(
        [{"id": "q1", "cutoff": "2026-01-01T00:00:00Z", "resolution": {"outcome": "yes"}}],
        [{"id": "f1", "questionId": "q1", "surface": "manual", "source": "test", "predictor": "p", "probability": 0.8, "filedAt": "2025-12-01T00:00:00Z"}],
    )
    row = result["scores"][0]
    assert abs(row["brier"] - 0.04) < 1e-12
    assert abs(row["logScore"] - 0.2231435513142097) < 1e-12
    assert result["surfaces"][0]["calibrationClaim"] == "suppressed-small-n"


def test_cli_canonical_output_deterministic():
    exe = ROOT / ".venv" / "bin" / "springforth-eval"
    if not exe.exists():
        exe = Path(sys.prefix) / "bin" / "springforth-eval"
    payload = {"mechanism": "uniform", "needIds": ["a"], "matchingAmount": 1, "donations": []}
    outputs = []
    for _ in range(2):
        proc = subprocess.run([str(exe), "allocate", "-"], input=json.dumps(payload), text=True, capture_output=True, check=True)
        outputs.append(proc.stdout)
        json.loads(proc.stdout)
    assert outputs[0] == outputs[1]


def test_comparison_analysis_contract():
    subjects, comparisons = strong_chain(n=4, repeats=2)
    for i, c in enumerate(comparisons):
        c["id"] = f"c{i}"
        c["juror"] = f"j{i % 2}"
        c["at"] = "2026-01-01T00:00:00Z"
    result = evaluate("comparison-analysis", {"subjects": subjects, "comparisons": comparisons})
    out = result["result"]
    assert out["algorithm"] == "comparison-analysis/v1"
    assert "primary" in out and "magnitude" in out and "jurorDiagnostics" in out
    assert out["jurorDiagnostics"]["j0"]["interpretation"].startswith("diagnostic only")
    assert len(out["leaveOneComparisonOut"]) <= 10


def test_allocation_sensitivity_reports_cross_group_support():
    result = evaluate("allocation-sensitivity", {
        "mechanism": "pairwise2",
        "needIds": ["a"],
        "matchingAmount": 100,
        "donations": [
            {"id": "d1", "actor": "alice", "needNodeId": "a", "amount": 4},
            {"id": "d2", "actor": "bob", "needNodeId": "a", "amount": 4},
        ],
        "socialGroups": [
            {"id": "east", "members": {"alice": 1}},
            {"id": "west", "members": {"bob": 1}},
        ],
    })["result"]
    support = result["concentration"]["crossGroupSupport"]
    assert support["available"] is True
    assert support["needs"][0]["crossGroupSupportShare"] == 1.0
    assert result["donorSplitting"]["rows"]


def test_allocation_sensitivity_cap_scenario_recomputes_after_key_normalization():
    result = evaluate("allocation-sensitivity", {
        "mechanism": "uniform",
        "needIds": ["a", "b"],
        "matchingAmount": 100,
        "capPct": 0.6,
        "donations": [{"id": "d1", "actor": "alice", "needNodeId": "a", "amount": 4}],
    })["result"]
    cap_scenario = next(row for row in result["scenarios"] if row["scenario"] == "cap-removed")
    assert "unavailable" not in cap_scenario
    assert cap_scenario["deltas"]["a"] == 0


def test_evaluator_bearer_auth(monkeypatch):
    monkeypatch.delenv("EVALUATOR_TOKEN", raising=False)
    monkeypatch.delenv("EVALUATOR_ALLOW_INSECURE", raising=False)
    assert evaluator_authorized(None) is False
    monkeypatch.setenv("EVALUATOR_ALLOW_INSECURE", "1")
    assert evaluator_authorized(None) is True
    monkeypatch.delenv("EVALUATOR_ALLOW_INSECURE", raising=False)
    monkeypatch.setenv("EVALUATOR_TOKEN", "secret")
    assert evaluator_authorized(None) is False
    assert evaluator_authorized("Bearer wrong") is False
    assert evaluator_authorized("Bearer secret") is True

def test_fastapi_evaluate_endpoint_enforces_bearer_auth(monkeypatch):
    from fastapi.testclient import TestClient

    from springforth_eval.api import app

    monkeypatch.setenv("EVALUATOR_TOKEN", "secret")
    client = TestClient(app)
    unauth = client.post("/evaluate", json={"job": "health", "input": {}})
    assert unauth.status_code == 401
    auth = client.post(
        "/evaluate",
        json={"job": "health", "input": {}},
        headers={"authorization": "Bearer secret"},
    )
    assert auth.status_code == 200
    assert auth.json()["job"] == "health"
    assert auth.json()["result"] == {"ok": True}
