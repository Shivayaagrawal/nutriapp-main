"""0/1 knapsack DP (max scalarized objective, discrete weight in paise)."""

from __future__ import annotations

import time
from typing import Any, Dict, List, Optional, Tuple

from modules.parser import (
    MAX_DP_CAPACITY_PAISE,
    Item,
    budget_to_paise,
    items_to_paise_weights,
    parse_detail,
)

# Max table cells (~100MB floats upper bound) before refusing DP.
MAX_DP_TABLE_CELLS = 12_500_000


def solve_dp_01(
    limit: str | float | int,
    detail: str,
    *,
    taste_weight: float = 0.0,
    max_calories: Optional[float] = None,
) -> Tuple[float, List[str], float, Dict[str, Any]]:
    """
    0/1 knapsack: maximize ``protein + taste_weight * taste`` on each line
    subject to budget (paise). Returns **total protein (g)** at an optimum.

    Refuses when a **calorie cap** is set (would need a 2D DP).
    """
    t0 = time.time()
    meta: Dict[str, Any] = {"algo": "dp_01"}
    if max_calories is not None:
        meta["ok"] = False
        meta["error"] = (
            "DP is disabled when max_calories is set (need multi-constraint DP; use BnB)."
        )
        elapsed = time.time() - t0
        meta["time_sec"] = elapsed
        return 0.0, [], elapsed, meta

    items = parse_detail(detail)
    weights = items_to_paise_weights(items)
    profits = [it.effective_protein(taste_weight) for it in items]
    n = len(items)
    capacity = budget_to_paise(limit)
    meta["capacity_paise"] = capacity

    if capacity > MAX_DP_CAPACITY_PAISE:
        meta["error"] = (
            f"DP unavailable: scaled capacity {capacity} > {MAX_DP_CAPACITY_PAISE}"
        )
        meta["ok"] = False
        elapsed = time.time() - t0
        meta["time_sec"] = elapsed
        return 0.0, [], elapsed, meta

    cells = (n + 1) * (capacity + 1)
    if cells > MAX_DP_TABLE_CELLS:
        meta["error"] = (
            f"DP table too large: {cells} cells > {MAX_DP_TABLE_CELLS}"
        )
        meta["ok"] = False
        elapsed = time.time() - t0
        meta["time_sec"] = elapsed
        return 0.0, [], elapsed, meta

    dp_tbl = [[0.0] * (capacity + 1) for _ in range(n + 1)]

    for i in range(1, n + 1):
        wi = weights[i - 1]
        pi = profits[i - 1]
        for w in range(capacity + 1):
            best = dp_tbl[i - 1][w]
            if wi <= w:
                cand = dp_tbl[i - 1][w - wi] + pi
                if cand > best:
                    best = cand
            dp_tbl[i][w] = best

    best_objective = dp_tbl[n][capacity]
    names = _recover_names(dp_tbl, items, weights, capacity)
    idxs = _recover_indices(dp_tbl, weights, capacity)
    best_protein = sum(items[i].protein for i in idxs)
    elapsed = time.time() - t0

    meta["ok"] = True
    meta["cells"] = cells
    meta["time_sec"] = elapsed
    meta["taste_weight"] = taste_weight
    meta["objective_at_optimum"] = best_objective
    return best_protein, names, elapsed, meta


def _recover_indices(
    dp_tbl: List[List[float]],
    weights: List[int],
    capacity: int,
) -> List[int]:
    n = len(weights)
    w = capacity
    out: List[int] = []
    for i in range(n, 0, -1):
        wi = weights[i - 1]
        if abs(dp_tbl[i][w] - dp_tbl[i - 1][w]) < 1e-9:
            continue
        if wi <= w:
            out.append(i - 1)
            w -= wi
    out.reverse()
    return out


def _recover_names(
    dp_tbl: List[List[float]],
    items: List[Item],
    weights: List[int],
    capacity: int,
) -> List[str]:
    """Standard backward walk on optimal substructure."""
    idxs = _recover_indices(dp_tbl, weights, capacity)
    return [items[i].name for i in idxs]
