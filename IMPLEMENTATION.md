# NutriApp — What Is Implemented

This document summarises the **features** shipped in the project, the **optimisation algorithms**, and the **observability / API** layer added for a portfolio-grade “optimization lab”.

---

## Problem being solved

Given:

- A **budget** in ₹ (`W`).
- A list of **dishes**, each with a **price in ₹** and **protein in grams** (`g`).

The app computes a subset of dishes (each logical line is at most taken **once** after parsing) such that:

- The **total price** does not exceed **`W`**.
- The **total protein** is **as large as possible**.

This is the classic **0/1 knapsack** with **weights = prices**, **profits = protein**, and **capacity = budget**.

---

## Parsing and scaling

**Module:** [`modules/parser.py`](modules/parser.py)

- Each nonempty input line is **`dish name, price_₹, protein_g`**; names may contain commas — only the **last two** commas split numbers (`rsplit(",", 2)`).
- Items are materialised as immutable records with a stable **input order index**.
- For **dynamic programming**, **meet-in-the-middle**, and **greedy** integer caps, weights are **`round(price * 100)` paise**. Budget becomes **`⌊limit × 100⌋` paise** via `budget_to_paise()` (see code for exact rounding).
- **DP refuses** workloads when scaled capacity **`> MAX_DP_CAPACITY_PAISE`** (2_000_000) or **table cells** exceed **`MAX_DP_TABLE_CELLS`** (~12.5 M), returning `meta.ok = False`.

---

## Algorithms (backend)

### 1. Branch & bound (`solve` / `solve_with_trace`)

**Module:** [`modules/branch_and_bound.py`](modules/branch_and_bound.py)

- Items are sorted by **`protein/price`** (descending; tie-break by original index **ascending**) before branching.
- **Best-first exploration** uses a **`heapq` min-heap** on **`(-bound, -level, seq)`** — highest **upper bound** first, then deeper **level**, then stable **FIFO** `seq` for reproducibility.
- **`_compute_bound`** matches the legacy fractional relaxation on remaining sorted density.
- **`solve(limit, detail)`** returns the legacy **4-tuple** `[protein, names, graphviz_digraph, time]` for existing templates/tests.
- **`solve_with_trace(...)`** returns a **dict** including:
  - **`trace`**: step list (dequeue events with `profit`, `bound`, prune flags; enqueue skip events),
  - **`metrics`**: `nodes_generated`, `nodes_dequeued`, `nodes_pruned_skip_expand`, `enqueue_skipped`, `peak_queue`, `max_profit_updates`, timing.

### 2. Dynamic programming (exact 0/1)

**Module:** [`modules/knapsack_dp.py`](modules/knapsack_dp.py) — `solve_dp_01`

- 2D table `dp[i][w]` with paise weight index `w`; **float** protein values; **back-traces** selected dish names.
- Same optimum as BnB on integer-scaled instances when DP runs (`meta.ok`).

### 3. Greedy baselines

**Module:** [`modules/greedy.py`](modules/greedy.py)

- **`solve_greedy_01`**: density order, take each item if it fits — **heuristic**, not necessarily optimal.
- **`solve_fractional`**: continuous relaxation — **upper bound** on any 0/1 solution (teaching / comparison).

### 4. Meet-in-the-middle (exact, small `n`)

**Module:** [`modules/meet_in_middle.py`](modules/meet_in_middle.py) — `solve_mitm`

- Enumerates subset sums for each half, merges with **sorted right** + **prefix max** profit and **binary search** on weight.
- Capped at **`MITM_MAX_ITEMS`** (26). Returns empty **names** list (protein only) to keep the merge simple; names are not recovered in this build.

### 5. Bounded quantity — binary splitting (optional construction)

**Module:** [`modules/bounded_qty.py`](modules/bounded_qty.py)

- **`binary_bundle(unit_weight, unit_profit, q)`** builds **O(log q)** pseudo-items whose 0/1 combinations can represent every count up to **`q`**.
- **`bounded_rows_to_detail`** serialises synthetic lines for the same `detail` format (for tests / future UX without exploding line count).

### 6. Multi-constraint knapsack

Stub in [`modules/optimization_bundle.py`](modules/optimization_bundle.py) — **`multi_constraint`**: `ok: false` with explanatory message (future work).

---

## Aggregated comparison + API

**Module:** [`modules/optimization_bundle.py`](modules/optimization_bundle.py) — **`build_comparison(limit, detail)`**

Produces a JSON-serialisable bundle: `limit_rupees`, `parsed_items`, `bnb` (with **trace** + **graph_dot** string), `dp`, `greedy_01`, `fractional`, `meet_in_middle`, `multi_constraint`.

**Route:** `POST /api/optimize` — JSON body `{"limit": "...", "detail": "..."}` → same structure (see [`handlers/routes.py`](handlers/routes.py)).

---

## Frontend and UX

| Area | Behaviour |
|------|-----------|
| **Pages** | Home, About, App (`handlers/routes.py`). |
| **Form** | Structured rows + hidden `detail`; quantity still expands to repeated lines client-side (optional future: send binary bundles only). |
| **After calculate** | **Algorithm lab** panel: comparison **table**, D3 **bound vs profit** line chart from **BnB trace**, **scatter** of dish price vs protein, **budget bar** for BnB selection vs `limit_rupees`. |
| **Scripts** | [`static/scripts/optimization_lab.js`](static/scripts/optimization_lab.js) (loads when `comparison` present). |
| **3D preview** | Three.js eater (unchanged). |
| **State tree** | d3-graphviz from hidden DOT (`scripts.js`). |

---

## Stack

- Flask, Graphviz Python, WASM Graphviz in browser.
- Bootstrap, AOS, D3 v5, Three.js ES modules.

---

## Configuration

- **`PORT`** in environment (default `8000`).

---

## Tests

| File | Purpose |
|------|---------|
| `tests/test_routes.py` | HTTP smoke. |
| `tests/test_branch_and_bound.py` | Golden optimum values for BnB. |
| `tests/test_algo_compare.py` | DP vs BnB; fractional ≥ DP protein. |
| `tests/test_mitm.py` | MITM vs BnB on tiny instance. |
| `tests/test_api_optimize.py` | `/api/optimize` JSON. |
| `tests/test_bounded_binary.py` | Binary bundle weights sum to `qty × unit`. |

---

For exact interfaces, open the cited modules.
