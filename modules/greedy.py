"""Greedy baselines for 0/1 knapsack and fractional relaxation."""

from __future__ import annotations

import time
import math
from typing import Any, Dict, List, Optional, Tuple

from modules.parser import Item, budget_to_paise, items_to_paise_weights, parse_detail


def _sorted_indices(items: List[Item], taste_weight: float = 0.0) -> List[int]:
    """Deterministic sort by objective density — ties broken by ``index`` ascending."""
    indexed = []
    for i in range(len(items)):
        prx = float(items[i].price)
        if not math.isfinite(prx) or prx <= 0:
            raise ValueError(
                f"Greedy ordering needs finite price > 0 ₹ per item; «{items[i].name}» has {prx!r}."
            )
        indexed.append(
            (
                items[i].effective_protein(taste_weight) / prx,
                items[i].index,
                i,
            )
        )
    indexed.sort(key=lambda x: (-x[0], x[1]))
    return [x[2] for x in indexed]


def solve_greedy_01(
    limit: str | float | int,
    detail: str,
    *,
    taste_weight: float = 0.0,
    max_calories: Optional[float] = None,
) -> Tuple[float, List[str], float, Dict[str, Any]]:
    """Greedy 0/1 in density order — heuristic — deterministic tie-breaking."""
    t0 = time.time()
    meta: Dict[str, Any] = {"algo": "greedy_01"}
    items = parse_detail(detail)
    if max_calories is not None:
        meta["ok"] = False
        meta["error"] = "Greedy with calorie cap is not wired (use BnB)."
        elapsed = time.time() - t0
        meta["time_sec"] = elapsed
        return 0.0, [], elapsed, meta

    weights_pa = items_to_paise_weights(items)
    order = _sorted_indices(items, taste_weight)
    cap_paise = budget_to_paise(limit)
    total_w = 0
    score_acc = 0.0
    protein_tot = 0.0
    chosen_names: List[str] = []
    for idx in order:
        wi = weights_pa[idx]
        if total_w + wi <= cap_paise:
            total_w += wi
            score_acc += items[idx].effective_protein(taste_weight)
            protein_tot += items[idx].protein
            chosen_names.append(items[idx].name)
    elapsed = time.time() - t0
    meta["ok"] = True
    meta["time_sec"] = elapsed
    meta["weight_paise_used"] = total_w
    meta["taste_weight"] = taste_weight
    meta["objective_score"] = score_acc
    return protein_tot, chosen_names, elapsed, meta


def solve_fractional(
    limit: str | float | int,
    detail: str,
    *,
    taste_weight: float = 0.0,
) -> Tuple[float, Dict[str, Any]]:
    """Fully-relaxed greedy optimum (fractional Knapsack upper bound). Profit scaled smoothly."""
    t0 = time.time()
    meta: Dict[str, Any] = {"algo": "fractional"}
    items = parse_detail(detail)
    weights_pa = items_to_paise_weights(items)
    order = _sorted_indices(items, taste_weight)
    cap_remaining = float(budget_to_paise(limit))
    profit_total = 0.0

    for idx in order:
        wi_f = float(weights_pa[idx])
        if wi_f <= 1e-12:
            continue
        if cap_remaining <= 0:
            break
        take_ratio = min(1.0, cap_remaining / wi_f)
        profit_total += items[idx].effective_protein(taste_weight) * take_ratio
        cap_remaining -= wi_f * take_ratio

    elapsed = time.time() - t0
    meta["ok"] = True
    meta["time_sec"] = elapsed
    meta["taste_weight"] = taste_weight
    meta["note"] = "Upper bound on same scalarized objective as DP/BnB when items are divisible."
    return profit_total, meta
