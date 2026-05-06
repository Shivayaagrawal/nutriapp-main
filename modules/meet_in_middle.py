"""Meet-in-the-middle 0/1 knapsack (scaled paise weights)."""

from __future__ import annotations

import bisect
import time
from typing import Any, Dict, List, Optional, Tuple

from modules.parser import budget_to_paise, items_to_paise_weights, parse_detail

MITM_MAX_ITEMS = 26


def _enumerate(weights: List[int], profits: List[float], lo: int, hi: int) -> List[Tuple[int, float, int]]:
    k = hi - lo
    out: List[Tuple[int, float, int]] = []
    for mask in range(1 << k):
        wi_sum = 0
        pf_sum = 0.0
        for bit in range(k):
            if mask & (1 << bit):
                idx = lo + bit
                wi_sum += weights[idx]
                pf_sum += profits[idx]
        out.append((wi_sum, pf_sum, mask))
    return out


def solve_mitm(
    limit: str | float | int,
    detail: str,
    *,
    taste_weight: float = 0.0,
    max_calories: Optional[float] = None,
) -> Tuple[float, List[str], float, Dict[str, Any]]:
    t0 = time.time()
    meta: Dict[str, Any] = {"algo": "mitm"}
    items = parse_detail(detail)
    n = len(items)
    if not items:
        elapsed = time.time() - t0
        meta["time_sec"] = elapsed
        meta["ok"] = True
        return 0.0, [], elapsed, meta

    if taste_weight != 0.0 or max_calories is not None:
        meta["ok"] = False
        meta["error"] = "Meet-in-the-middle is protein-only here; use BnB for taste_weight / calories."
        elapsed = time.time() - t0
        meta["time_sec"] = elapsed
        return 0.0, [], elapsed, meta

    if n > MITM_MAX_ITEMS:
        meta["error"] = f"n exceeds {MITM_MAX_ITEMS}"
        meta["ok"] = False
        elapsed = time.time() - t0
        meta["time_sec"] = elapsed
        return 0.0, [], elapsed, meta

    weights = items_to_paise_weights(items)
    profits_list = [it.effective_protein(taste_weight) for it in items]
    cap = budget_to_paise(limit)

    mid = n // 2
    left_half = _enumerate(weights, profits_list, 0, mid)
    right_half = _enumerate(weights, profits_list, mid, n)

    right_sorted = sorted(right_half, key=lambda z: z[0])
    weights_r = [t[0] for t in right_sorted]
    prefix_best: List[float] = []
    best_so_far = float("-inf")
    for (_, pf_r, _) in right_sorted:
        best_so_far = max(best_so_far, pf_r)
        prefix_best.append(best_so_far)

    best_answer = float("-inf")
    for lw_left, pf_left, _msk in left_half:
        if lw_left > cap:
            continue
        rem = cap - lw_left
        pos = bisect.bisect_right(weights_r, rem) - 1
        cand = pf_left
        if pos >= 0:
            cand += prefix_best[pos]
        if cand > best_answer:
            best_answer = cand

    if best_answer < 0 or best_answer == float("-inf"):
        best_answer = 0.0

    elapsed = time.time() - t0
    meta["ok"] = True
    meta["time_sec"] = elapsed
    return best_answer, [], elapsed, meta
