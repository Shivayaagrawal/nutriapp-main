"""Best-first branch-and-bound 0/1 knapsack (weight = ₹ price).

Supports scalarized multi-objective: maximize ``protein + taste_weight * taste``
subject to budget and optional total calorie constraint.
"""

from __future__ import annotations

import heapq
import math
import time
from typing import Any, Callable, Dict, List, Optional, Set, Tuple

import graphviz

from modules.parser import parse_detail


class Node:
    """Search node over items in density-sorted (effective score / price) order."""

    __slots__ = (
        "level",
        "score",
        "protein",
        "weight",
        "calories",
        "taste",
        "bound",
        "number",
        "items",
    )

    def __init__(
        self,
        level: int,
        score: float,
        protein: float,
        weight: float,
        calories: float = 0.0,
        taste: float = 0.0,
        bound: float = 0.0,
        number: int = 0,
        items: Optional[List[int]] = None,
    ):
        self.level = level
        self.score = score
        self.protein = protein
        self.weight = weight
        self.calories = calories
        self.taste = taste
        self.bound = bound
        self.number = number
        self.items = [] if items is None else items


def _compute_bound(
    node: Node,
    n: int,
    cap: float,
    dens_sorted: List[float],
) -> float:
    """Fractional relaxation upper bound on score (sorted densities)."""
    if node.weight >= cap or node.level >= n - 1:
        return node.score
    j = node.level + 1
    weight_left = cap - node.weight
    return node.score + dens_sorted[j] * weight_left


def _maybe_improve(
    node: Node,
    cap: float,
    max_cal: float,
    max_score: float,
    selected: List[int],
    metrics: Dict[str, Any],
) -> Tuple[float, List[int]]:
    if node.weight > cap or node.calories > max_cal:
        return max_score, selected
    if node.score > max_score:
        metrics["max_profit_updates"] += 1
        return node.score, list(node.items)
    return max_score, selected


def solve_with_trace(
    limit,
    detail: str,
    *,
    max_calories: Optional[float] = None,
    taste_weight: float = 0.0,
    step_callback: Optional[Callable[[Dict[str, Any]], None]] = None,
    step_every: int = 0,
) -> Dict[str, Any]:
    """
    Run BnB; return dict with ``protein``, ``totals``, ``selected_names``,
    ``graph_dot`` (str), ``elapsed_sec``, ``metrics``, ``trace``.
    """
    t0 = time.time()
    items_in = parse_detail(detail)
    n = len(items_in)
    cap = float(limit)
    max_cal = float("inf") if max_calories is None else float(max_calories)

    names_orig = [t.name for t in items_in]
    w_orig = [t.price for t in items_in]
    p_orig = [t.protein for t in items_in]
    cal_orig = [t.calories for t in items_in]
    taste_orig = [t.taste for t in items_in]
    eff_orig = [t.effective_protein(taste_weight) for t in items_in]

    # Density = score / ₹; zero or non-finite price would divide by zero in sorting / bounds.
    for i in range(n):
        wi = float(w_orig[i])
        if not math.isfinite(wi) or wi <= 0:
            raise ValueError(
                f"Each item needs finite price > 0 ₹. «{names_orig[i]}» has invalid price {wi!r}."
            )

    def _dens(i: int) -> float:
        return eff_orig[i] / w_orig[i]

    idx_by_density = sorted(range(n), key=lambda i: (-_dens(i), i))

    detail_rows: List[List[Any]] = []
    dens_sorted: List[float] = []
    w: List[float] = []
    p: List[float] = []
    cal: List[float] = []
    taste: List[float] = []
    eff: List[float] = []
    for i in idx_by_density:
        detail_rows.append([names_orig[i], w_orig[i], p_orig[i]])
        w.append(w_orig[i])
        p.append(p_orig[i])
        cal.append(cal_orig[i])
        taste.append(taste_orig[i])
        eff.append(eff_orig[i])
        dens_sorted.append(_dens(i))

    trace: List[Dict[str, Any]] = []
    metrics: Dict[str, Any] = {
        "nodes_generated": 0,
        "nodes_dequeued": 0,
        "nodes_pruned_skip_expand": 0,
        "enqueue_skipped": 0,
        "peak_queue": 0,
        "max_profit_updates": 0,
        "prune_over_budget": 0,
        "prune_over_calories": 0,
    }

    tie = 0

    exec_nodes: Dict[int, Dict[str, Any]] = {}
    children_map: Dict[int, List[int]] = {}

    def exec_register(
        nd: Node,
        parent_id: Optional[int],
        decision: Optional[str],
        branch_level: int,
        visible_after: int,
    ) -> None:
        exec_nodes[nd.number] = {
            "id": nd.number,
            "parent_id": parent_id,
            "level": nd.level,
            "branch_level": branch_level,
            "weight": float(nd.weight),
            "profit": float(nd.protein),
            "score": float(nd.score),
            "bound": float(nd.bound if nd.bound is not None else 0.0),
            "decision": decision,
            "visible_after": visible_after,
            "dequeued_step": None,
            "enqueue_skipped_reason": None,
            "was_expanded": False,
            "dequeue_pruned": False,
            "enqueued": False,
            "is_leaf": False,
        }
        if parent_id is not None:
            children_map.setdefault(parent_id, []).append(nd.number)

    def exec_path_ids(node_id: int) -> List[int]:
        out: List[int] = []
        cur: Optional[int] = node_id
        while cur is not None:
            out.append(cur)
            meta = exec_nodes.get(cur)
            if not meta:
                break
            pid = meta.get("parent_id")
            cur = pid if isinstance(pid, int) else None
        return list(reversed(out))

    def emit(extra: Dict[str, Any]) -> None:
        if step_callback is None:
            return
        if step_every <= 0:
            step_callback(extra)
        elif metrics["nodes_dequeued"] % step_every == 0:
            step_callback(extra)

    def heap_push(nd: Node) -> None:
        nonlocal tie
        tie += 1
        heapq.heappush(
            heap,
            (-(nd.bound if nd.bound is not None else 0.0), -(nd.level), tie, nd),
        )

    heap: List[Tuple[float, float, int, Node]] = []
    node_counter = [0]

    def next_num() -> int:
        node_counter[0] += 1
        return node_counter[0]

    root = Node(-1, 0.0, 0.0, 0.0, 0.0, 0.0)
    root.number = next_num()
    root.bound = _compute_bound(root, n, cap, dens_sorted)
    exec_register(root, None, None, -1, -1)
    heap_push(root)

    max_score = 0.0
    selected_levels: List[int] = []

    replay_steps: List[Dict[str, Any]] = []
    running_max_bound = float(root.bound if root.bound is not None else 0.0)

    g = graphviz.Digraph(name="NutriApp")
    edges_added = False

    while heap:
        metrics["peak_queue"] = max(metrics["peak_queue"], len(heap))
        _key = heapq.heappop(heap)
        v = _key[-1]
        metrics["nodes_dequeued"] += 1

        step_ord = len(replay_steps)
        vb = float(v.bound if v.bound is not None else 0.0)
        running_max_bound = max(running_max_bound, vb)
        vm = exec_nodes.get(v.number)
        if vm is not None:
            vm["dequeued_step"] = step_ord

        step = float(len(trace))
        pruned_by_bound = v.bound <= max_score + 1e-15
        if vm is not None:
            vm["dequeue_pruned"] = bool(pruned_by_bound)
        trace.append(
            {
                "step": step,
                "event": "dequeue",
                "node_number": v.number,
                "level": v.level,
                "score": v.score,
                "profit": v.protein,
                "taste": v.taste,
                "calories": v.calories,
                "weight": v.weight,
                "bound": v.bound if v.bound else 0.0,
                "pruned": pruned_by_bound,
                "prune_reason": ("bound_le_best" if pruned_by_bound else None),
                "best_score_yet": max_score,
                "best_protein_yet": sum(p[i] for i in selected_levels),
            }
        )
        emit({"trace_tail": trace[-1], "metrics": dict(metrics)})

        children_added: List[int] = []

        if pruned_by_bound:
            metrics["nodes_pruned_skip_expand"] += 1
            hb = [nd.number for _, _, _, nd in heap]
            replay_steps.append(
                {
                    "step": step_ord,
                    "active_node_id": v.number,
                    "children_added": [],
                    "dequeue_pruned": True,
                    "heap_after": hb[:120],
                    "heap_after_truncated": len(hb) > 120,
                    "branch_path": exec_path_ids(v.number),
                    "best_protein_yet": float(sum(p[i] for i in selected_levels)),
                    "best_score_yet": float(max_score),
                    "max_bound_seen": float(running_max_bound),
                    "queue_len": len(heap),
                }
            )
            continue

        lev_next = v.level + 1
        if lev_next >= n:
            max_score, selected_levels = _maybe_improve(
                v, cap, max_cal, max_score, selected_levels, metrics
            )
            trace[-1]["best_score_yet"] = max_score
            trace[-1]["best_protein_yet"] = sum(p[i] for i in selected_levels)
            if vm is not None:
                vm["is_leaf"] = True
            hb = [nd.number for _, _, _, nd in heap]
            replay_steps.append(
                {
                    "step": step_ord,
                    "active_node_id": v.number,
                    "children_added": [],
                    "dequeue_pruned": False,
                    "heap_after": hb[:120],
                    "heap_after_truncated": len(hb) > 120,
                    "branch_path": exec_path_ids(v.number),
                    "best_protein_yet": float(sum(p[i] for i in selected_levels)),
                    "best_score_yet": float(max_score),
                    "max_bound_seen": float(running_max_bound),
                    "queue_len": len(heap),
                }
            )
            continue

        # Include item lev_next
        u = Node(
            lev_next,
            v.score + eff[lev_next],
            v.protein + p[lev_next],
            v.weight + w[lev_next],
            v.calories + cal[lev_next],
            v.taste + taste[lev_next],
        )
        metrics["nodes_generated"] += 1
        u.number = next_num()
        u.bound = _compute_bound(u, n, cap, dens_sorted)
        u.items = list(v.items)
        u.items.append(lev_next)

        max_score, selected_levels = _maybe_improve(
            u, cap, max_cal, max_score, selected_levels, metrics
        )

        uo = Node(
            lev_next,
            v.score,
            v.protein,
            v.weight,
            v.calories,
            v.taste,
        )
        metrics["nodes_generated"] += 1
        uo.number = next_num()
        uo.bound = _compute_bound(uo, n, cap, dens_sorted)
        uo.items = list(v.items)

        max_score, selected_levels = _maybe_improve(
            uo, cap, max_cal, max_score, selected_levels, metrics
        )

        dish_name = detail_rows[lev_next][0]
        exec_register(u, v.number, f"+{dish_name}", lev_next, step_ord)
        exec_register(uo, v.number, f"-{dish_name}", lev_next, step_ord)
        if vm is not None:
            vm["was_expanded"] = True

        str_v = (
            "ub="
            + _fmt(v.bound)
            + ",s="
            + str(v.score)
            + ",w="
            + str(v.weight)
            + " ("
            + str(v.number)
            + ")"
        )
        str_u = (
            "ub="
            + _fmt(u.bound)
            + ",s="
            + str(u.score)
            + ",w="
            + str(u.weight)
            + " ("
            + str(u.number)
            + ")"
        )
        str_uo = (
            "ub="
            + _fmt(uo.bound)
            + ",s="
            + str(uo.score)
            + ",w="
            + str(uo.weight)
            + " ("
            + str(uo.number)
            + ")"
        )
        g.edge(str_v, str_u, label=f"with {dish_name}")
        g.edge(str_v, str_uo, label=f"without {dish_name}")
        edges_added = True

        push_u = True
        push_uo = True

        if u.weight > cap:
            push_u = False
            metrics["prune_over_budget"] += 1
            if u.number in exec_nodes:
                exec_nodes[u.number]["enqueue_skipped_reason"] = "over_budget"
            trace.append(
                {
                    "step": step + 0.1,
                    "event": "prune_enqueue",
                    "branch": "with",
                    "node_number": u.number,
                    "reason": "over_budget",
                    "weight": u.weight,
                    "cap": cap,
                }
            )
        elif u.calories > max_cal:
            push_u = False
            metrics["prune_over_calories"] += 1
            if u.number in exec_nodes:
                exec_nodes[u.number]["enqueue_skipped_reason"] = "over_calories"
            trace.append(
                {
                    "step": step + 0.11,
                    "event": "prune_enqueue",
                    "branch": "with",
                    "node_number": u.number,
                    "reason": "over_calories",
                    "calories": u.calories,
                    "max_calories": max_cal,
                }
            )

        if uo.bound > max_score + 1e-15:
            heap_push(uo)
            if uo.number in exec_nodes:
                exec_nodes[uo.number]["enqueued"] = True
        else:
            metrics["enqueue_skipped"] += 1
            if uo.number in exec_nodes:
                exec_nodes[uo.number]["enqueue_skipped_reason"] = "bound_le_best"
            trace.append(
                {
                    "step": step + 0.25,
                    "event": "prune_enqueue",
                    "branch": "without",
                    "node_number": uo.number,
                    "reason": "bound_le_best",
                    "bound": uo.bound,
                }
            )

        if push_u and u.bound > max_score + 1e-15:
            heap_push(u)
            if u.number in exec_nodes:
                exec_nodes[u.number]["enqueued"] = True
        elif push_u:
            metrics["enqueue_skipped"] += 1
            if u.number in exec_nodes:
                exec_nodes[u.number]["enqueue_skipped_reason"] = "bound_le_best"
            trace.append(
                {
                    "step": step + 0.5,
                    "event": "prune_enqueue",
                    "branch": "with",
                    "node_number": u.number,
                    "reason": "bound_le_best",
                    "bound": u.bound,
                }
            )

        hb = [nd.number for _, _, _, nd in heap]
        replay_steps.append(
            {
                "step": step_ord,
                "active_node_id": v.number,
                "children_added": [u.number, uo.number],
                "dequeue_pruned": False,
                "heap_after": hb[:120],
                "heap_after_truncated": len(hb) > 120,
                "branch_path": exec_path_ids(v.number),
                "best_protein_yet": float(sum(p[i] for i in selected_levels)),
                "best_score_yet": float(max_score),
                "max_bound_seen": float(running_max_bound),
                "queue_len": len(heap),
            }
        )

    prot = sum(p[i] for i in selected_levels)
    taste_tot = sum(taste[i] for i in selected_levels)
    cal_tot = sum(cal[i] for i in selected_levels)
    cost = sum(w[i] for i in selected_levels)
    selected_names = [detail_rows[i][0] for i in selected_levels]
    sorted_items = [
        {
            "name": detail_rows[i][0],
            "price": w[i],
            "protein": p[i],
            "calories": cal[i],
            "taste": taste[i],
            "score": eff[i],
        }
        for i in range(n)
    ]

    optimal_ids: Set[int] = set()
    if exec_nodes:
        optimal_ids.add(root.number)
        sel_set = set(selected_levels)
        cur_id = root.number
        for lev in range(n):
            inc = lev in sel_set
            chs = children_map.get(cur_id, [])
            nxt = None
            for cid in chs:
                em = exec_nodes.get(cid)
                if not em:
                    continue
                dec = em.get("decision") or ""
                if inc and dec.startswith("+"):
                    nxt = cid
                    break
                if not inc and dec.startswith("-"):
                    nxt = cid
                    break
            if nxt is None:
                break
            optimal_ids.add(nxt)
            cur_id = nxt

    for meta in exec_nodes.values():
        nid = meta["id"]
        if nid in optimal_ids:
            meta["viz_status"] = "best"
            meta["why_pruned"] = None
            continue
        if meta.get("dequeue_pruned"):
            meta["viz_status"] = "pruned"
            meta["why_pruned"] = "Upper bound ≤ incumbent best — node popped but not expanded."
        elif meta.get("enqueue_skipped_reason"):
            meta["viz_status"] = "pruned"
            rsn = meta.get("enqueue_skipped_reason")
            if rsn == "over_budget":
                meta["why_pruned"] = "Include branch exceeds budget (weight > capacity)."
            elif rsn == "over_calories":
                meta["why_pruned"] = "Include branch exceeds calorie cap."
            elif rsn == "bound_le_best":
                meta["why_pruned"] = "Upper bound ≤ incumbent best — child not enqueued."
            else:
                meta["why_pruned"] = str(rsn)
        elif meta.get("enqueued") and meta.get("dequeued_step") is None:
            meta["viz_status"] = "queued"
            meta["why_pruned"] = None
        elif meta.get("dequeued_step") is not None:
            meta["viz_status"] = "explored"
            meta["why_pruned"] = None
        else:
            meta["viz_status"] = "explored"
            meta["why_pruned"] = None

    MAX_EXEC_NODES = 2000
    MAX_REPLAY_STEPS = 3000
    nodes_sorted = sorted(exec_nodes.values(), key=lambda z: z["id"])
    exec_truncated = len(nodes_sorted) > MAX_EXEC_NODES
    nodes_out = nodes_sorted[:MAX_EXEC_NODES] if exec_truncated else nodes_sorted

    replay_truncated = len(replay_steps) > MAX_REPLAY_STEPS
    replay_out = replay_steps[:MAX_REPLAY_STEPS] if replay_truncated else replay_steps

    timeline_metrics = {
        "best_protein": [float(r["best_protein_yet"]) for r in replay_out],
        "max_bound": [float(r["max_bound_seen"]) for r in replay_out],
    }

    execution_tree: Dict[str, Any] = {
        "root_id": root.number,
        "n_items": n,
        "nodes": nodes_out,
        "replay_steps": replay_out,
        "timeline_metrics": timeline_metrics,
        "optimal_node_ids": sorted(optimal_ids),
        "truncated": exec_truncated or replay_truncated,
        "truncated_nodes": exec_truncated,
        "truncated_replay": replay_truncated,
        "detail_sorted_names": [detail_rows[i][0] for i in range(n)],
    }

    elapsed = time.time() - t0
    metrics["time_sec"] = elapsed
    metrics["elapsed_sec"] = elapsed
    metrics["taste_weight"] = taste_weight
    metrics["max_calories"] = None if max_calories is None else max_cal

    return {
        "protein": prot,
        "objective_score": max_score,
        "taste_weight": taste_weight,
        "totals": {
            "protein": prot,
            "taste": taste_tot,
            "calories": cal_tot,
            "cost": cost,
            "score": max_score,
        },
        "selected_names": selected_names,
        "selected_indices_sorted": selected_levels,
        "sorted_items": sorted_items,
        "graph_dot": None if not edges_added else str(g.source),  # type: ignore[arg-type]
        "graphviz": g,
        "elapsed_sec": elapsed,
        "metrics": metrics,
        "trace": trace[:5000],
        "trace_truncated": len(trace) > 5000,
        "execution_tree": execution_tree,
    }


def _fmt(x):
    try:
        if math.isnan(x) or math.isinf(x):
            return str(x)
        return "%.12g" % x
    except Exception:  # pragma: no cover
        return str(x)


def solve(limit, detail, **kwargs):
    """Legacy tuple: ``[max_protein, selected_names, graphviz_digraph, elapsed_sec]``."""
    out = solve_with_trace(limit, detail, **kwargs)
    return [
        out["protein"],
        out["selected_names"],
        out["graphviz"],
        out["elapsed_sec"],
    ]
