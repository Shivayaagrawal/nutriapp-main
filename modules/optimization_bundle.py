"""Aggregate all solvers for API / HTML embedding."""

from __future__ import annotations

import json
import math
from typing import Any, Dict, List, Optional

from modules import branch_and_bound as bnb
from modules import greedy as gr
from modules import knapsack_dp as kd
from modules import meet_in_middle as mitm
from modules.parser import Item, parse_detail


def _parse_limit_rupees(limit: str) -> float:
    """Finite nonnegative budget; avoids inf/nan breaking paise scaling and solvers."""
    try:
        v = float(str(limit).strip())
    except (TypeError, ValueError, OverflowError) as e:
        raise ValueError("Budget must be a valid number in ₹.") from e
    if not math.isfinite(v) or v < 0:
        raise ValueError("Budget must be a finite nonnegative number (₹).")
    return v


def _sanitize_for_json(obj: Any) -> Any:
    """Replace non-finite floats so `JSON.parse` in the browser gets valid JSON (RFC 8259)."""
    if isinstance(obj, float):
        return obj if math.isfinite(obj) else None
    if isinstance(obj, dict):
        return {k: _sanitize_for_json(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_sanitize_for_json(v) for v in obj]
    return obj


def multi_constraint_stub() -> Dict[str, Any]:
    return {
        "ok": False,
        "message": (
            "General multi-capacity knapsack is future work; "
            "this build supports budget + optional calorie cap in branch-and-bound."
        ),
    }


def _serialize_item(it: Item) -> Dict[str, Any]:
    return {
        "index": it.index,
        "name": it.name,
        "price": it.price,
        "protein": it.protein,
        "calories": it.calories,
        "taste": it.taste,
        "prep_min": it.prep_min,
        "stock": None if math.isinf(it.stock) else it.stock,
    }


def _waterfall_from_bnb(bnb_out: Dict[str, Any]) -> List[Dict[str, Any]]:
    si = bnb_out.get("sorted_items") or []
    sel = bnb_out.get("selected_indices_sorted") or []
    rows: List[Dict[str, Any]] = []
    cum = 0.0
    cost_cum = 0.0
    for idx in sel:
        if idx < 0 or idx >= len(si):
            continue
        row = si[idx]
        pr = float(row["protein"])
        price = float(row["price"])
        cum += pr
        cost_cum += price
        rows.append(
            {
                "name": row["name"],
                "price": price,
                "protein": pr,
                "calories": float(row.get("calories", 0)),
                "taste": float(row.get("taste", 0)),
                "density": pr / price if price > 0 else 0.0,
                "cumulative_protein": cum,
                "cumulative_cost": cost_cum,
            }
        )
    return rows


def _pareto_frontier(
    limit: str,
    detail: str,
    max_calories: Optional[float],
    steps: int,
) -> Dict[str, Any]:
    steps = max(3, min(24, steps))
    wmax = 2.5
    raw: List[Dict[str, Any]] = []
    for i in range(steps):
        tw = (i / max(1, steps - 1)) * wmax
        out = bnb.solve_with_trace(
            limit, detail, max_calories=max_calories, taste_weight=tw
        )
        t = out["totals"]
        raw.append(
            {
                "taste_weight": tw,
                "protein": round(t["protein"], 6),
                "taste": round(t["taste"], 6),
                "calories": round(t["calories"], 4),
                "cost": round(t["cost"], 4),
                "score": round(t["score"], 6),
            }
        )

    def dominated(idx: int) -> bool:
        p0, t0 = raw[idx]["protein"], raw[idx]["taste"]
        for j, q in enumerate(raw):
            if j == idx:
                continue
            if q["protein"] >= p0 and q["taste"] >= t0 and (
                q["protein"] > p0 or q["taste"] > t0
            ):
                return True
        return False

    nd = [raw[i] for i in range(len(raw)) if not dominated(i)]
    nd.sort(key=lambda z: (-z["protein"], -z["taste"]))
    return {"scalar_samples": raw, "pareto": nd}


def build_comparison(
    limit: str,
    detail: str,
    *,
    max_calories: Optional[float] = None,
    taste_weight: float = 0.0,
    pareto_steps: int = 13,
    precomputed_bnb: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """JSON-serialisable comparison payload (no graphviz objects).

    Pass ``precomputed_bnb`` to reuse one ``solve_with_trace`` dict (same run as
    head-line results/graph) instead of resolving B&B twice.
    """
    lim_rupees = _parse_limit_rupees(limit)
    limit_s = str(lim_rupees)
    if not math.isfinite(taste_weight):
        raise ValueError("taste_weight must be a finite number.")
    if max_calories is not None:
        mc_f = float(max_calories)
        if not math.isfinite(mc_f) or mc_f < 0:
            raise ValueError("max_calories must be a finite nonnegative number.")

    items = parse_detail(detail)
    parsed = [_serialize_item(it) for it in items]

    if precomputed_bnb is not None:
        bnb_out = precomputed_bnb
    else:
        bnb_out = bnb.solve_with_trace(
            limit_s,
            detail,
            max_calories=max_calories,
            taste_weight=taste_weight,
        )
    metrics = dict(bnb_out["metrics"])
    metrics["trace_len"] = len(bnb_out["trace"])
    try:
        gen_i = int(float(metrics.get("nodes_generated", 0) or 0))
    except (TypeError, ValueError, OverflowError):
        gen_i = 0
    gen = max(1, gen_i)
    metrics["approx_prune_ratio"] = (
        (metrics.get("nodes_pruned_skip_expand", 0) + metrics.get("enqueue_skipped", 0))
        / gen
    )

    bnb_block = {
        "ok": True,
        "protein": bnb_out["protein"],
        "objective_score": bnb_out["objective_score"],
        "totals": bnb_out["totals"],
        "taste_weight": taste_weight,
        "selected": bnb_out["selected_names"],
        "selected_indices_sorted": bnb_out["selected_indices_sorted"],
        "time_sec": bnb_out["elapsed_sec"],
        "metrics": metrics,
        "graph_dot": bnb_out["graph_dot"] or "",
        "trace": bnb_out["trace"],
        "sorted_items": bnb_out.get("sorted_items", []),
        "explanation": {"waterfall": _waterfall_from_bnb(bnb_out)},
        "execution_tree": bnb_out.get("execution_tree") or {},
    }

    dp_prot, dp_names, dp_time, dp_meta = kd.solve_dp_01(
        limit_s,
        detail,
        taste_weight=taste_weight,
        max_calories=max_calories,
    )
    dp_block = {
        "ok": bool(dp_meta.get("ok")),
        "protein": dp_prot,
        "selected": dp_names,
        "time_sec": dp_time,
        "meta": dp_meta,
    }

    g1_p, g1_n, g1_t, g1_m = gr.solve_greedy_01(
        limit_s,
        detail,
        taste_weight=taste_weight,
        max_calories=max_calories,
    )
    frac_p, frac_m = gr.solve_fractional(
        limit_s,
        detail,
        taste_weight=taste_weight,
    )
    greedy_block = {
        "ok": bool(g1_m.get("ok")),
        "protein": g1_p,
        "selected": g1_n,
        "time_sec": g1_t,
        "meta": g1_m,
    }
    frac_block = {
        "ok": bool(frac_m.get("ok")),
        "protein_upper_bound": frac_p,
        "time_sec": frac_m.get("time_sec"),
        "meta": frac_m,
    }

    mt_p, _mt_names, mt_t, mt_meta = mitm.solve_mitm(
        limit_s,
        detail,
        taste_weight=taste_weight,
        max_calories=max_calories,
    )
    mitm_block = {
        "ok": bool(mt_meta.get("ok")),
        "protein": mt_p,
        "time_sec": mt_t,
        "meta": mt_meta,
        "names_suppressed": True,
    }

    pareto = _pareto_frontier(limit_s, detail, max_calories, pareto_steps)

    out: Dict[str, Any] = {
        "limit_rupees": lim_rupees,
        "options": {
            "max_calories": max_calories,
            "taste_weight": taste_weight,
            "pareto_steps": pareto_steps,
        },
        "parsed_items": parsed,
        "scaling": {"paise_per_rupee": 100},
        "bnb": bnb_block,
        "dp": dp_block,
        "greedy_01": greedy_block,
        "fractional": frac_block,
        "meet_in_middle": mitm_block,
        "pareto": pareto,
        "multi_constraint": multi_constraint_stub(),
    }
    return _sanitize_for_json(out)


def safe_json(limit: str, detail: str) -> str:
    return json.dumps(build_comparison(limit, detail), allow_nan=False)
