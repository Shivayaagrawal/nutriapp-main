"""Invariants for BnB ``execution_tree`` payload (interactive viz + API)."""

from modules import branch_and_bound as bnb
from modules.optimization_bundle import build_comparison


def test_execution_tree_matches_bundle_and_solver():
    detail = "A, 3, 12\nB, 7, 42\nC, 5, 25\nD, 4, 40"
    limit = "10"
    bundle_et = build_comparison(limit, detail)["bnb"]["execution_tree"]
    direct_et = bnb.solve_with_trace(limit, detail)["execution_tree"]

    assert bundle_et["nodes"] == direct_et["nodes"]
    assert bundle_et["replay_steps"] == direct_et["replay_steps"]
    assert bundle_et["timeline_metrics"] == direct_et["timeline_metrics"]


def test_execution_tree_timeline_and_optimal_ids():
    detail = "A, 3, 12\nB, 7, 42\nC, 5, 25\nD, 4, 40"
    et = bnb.solve_with_trace("10", detail)["execution_tree"]
    replay = et["replay_steps"]
    tm = et["timeline_metrics"]
    assert len(tm["best_protein"]) == len(replay)
    assert len(tm["max_bound"]) == len(replay)
    ids = {n["id"] for n in et["nodes"]}
    assert et["root_id"] in ids
    for oid in et["optimal_node_ids"]:
        assert oid in ids
    root = next(n for n in et["nodes"] if n["id"] == et["root_id"])
    assert root["parent_id"] is None
    assert root["visible_after"] == -1


def test_execution_tree_branch_labels_include_exclude():
    detail = "Egg, 2, 10\nPaneer, 5, 8\n"
    et = bnb.solve_with_trace("6", detail)["execution_tree"]
    for n in et["nodes"]:
        if n["parent_id"] is None:
            continue
        d = n.get("decision") or ""
        assert d.startswith("+") or d.startswith("-")

