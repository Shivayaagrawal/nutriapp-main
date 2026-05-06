# NutriApp: Web-Based Protein Optimisation Under a Rupee Budget

**Technical Project Report — Structured Academic Narrative**

---

## Document formatting note (print submission)

Transfer this file to **Microsoft Word** or **Google Docs** and apply institutional defaults consistently.

| Feature | Requirement |
|--------|-------------|
| Paper size | A4, white |
| Font style | Times New Roman |
| Font size | 12 pt (body), 14 pt (sub-headings), 16 pt (chapter titles) |
| Line spacing | 1.5 |
| Margins | 2 cm on all sides |
| Page numbering | Bottom-centre: Roman numerals for prelims (if any); Arabic from Chapter 1 |

**Figures:** Export [Mermaid](https://mermaid.live) diagrams to PNG for insertion. **Caption below** figures; **title above** tables.

**Figure inventory:** Chapter 2 uses **Figures 1–9** (architecture, components, sequences, class diagram, state-space, API diagrams); §3.2.3 uses **Figures 10–13** for screenshots.

---

## Abstract

NutriApp is a **browser-based decision-support system** that maximises **total dietary protein (grams)** from a user-entered menu under a **strict budget in Indian rupees (₹)**. Each dish row specifies name, price, and approximate protein; the backend formalises a **0/1 knapsack**—capacity equals budget, weights equal prices, values equal protein—and solves it using **best-first branch-and-bound** with comparative algorithms (**dynamic programming**, **greedy**, **meet-in-the-middle**, **fractional bound**) exposed via **`build_comparison`**. The system ships **Flask** routes (**`/app`**, **`POST /api/optimize`**, **`POST /api/optimize/stream`**), **Jinja2** templates, client charts (**D3**), Graphviz-based search trees, and automated **pytest** validation. This report follows an institute-friendly outline: **background**, **problem statement**, **social and environmental relevance** mapped to **UN SDGs**, **scope**, **system design and methodology** (including **API contracts** with diagrams and **backend excerpts**), **implementation and testing**, **conclusion**, **references**, and **appendices**.

---

# Chapter 1: Introduction

## 1.1 Background

### Existing domain

Nutrition decisions on limited incomes are pervasive across India’s food ecosystems: **roadside dhabas**, university **messes**, corporate **canteens**, hospital cafeterias, and aggregator-delivered meals present heterogeneous menus priced in **rupees**. Patrons routinely compare items mentally along crude cues—“cheap plate”, “high protein”—yet **combinatorial coupling** between items breaks naive intuition: the globally greedy rule (**take dishes strictly descending by protein per rupee until budget fills**) is **not guaranteed optimal** for **binary** inclusion decisions—the textbook **0/1 knapsack** pitfall.

At the same time, **digital literacy** and spreadsheet familiarity vary; expecting every diner to implement integer optimisation or solver macros is unrealistic. Public-health messaging stresses adequate protein for growth, recovery, and satiety, but operational guidance rarely attaches an **algorithmically verified** subset selection from **user-authored** menu lines.

### How NutriApp operates today

NutriApp is a **stateless client–server application**:

1. **Presentation.** Pages **`/`** (marketing), **`/about`**, and **`/app`** render via **Jinja2** templates (`templates/`). Static assets (`static/styles/`, `static/scripts/`, `static/dist/` from **Vite**) supply styling, form behaviour, optimisation lab charts, optional **Three.js** previews, and a lightweight **React** loader mini-game on first visit to **`/app`**.
2. **Application layer.** **`app.py`** instantiates **Flask** and **`handlers/routes.py`** registers routes. **`GET /app`** returns the menu form; **`POST /app`** submits **HTML form fields** `limit`, `detail`, and optional `max_calories`. **`POST /api/optimize`** accepts JSON and returns the **comparison bundle**. **`POST /api/optimize/stream`** emits **Server-Sent Events** replaying branch-and-bound trace chunks before the full JSON payload—useful for observability dashboards without Redis workers in the reference build.
3. **Domain layer.** **`modules/parser.py`** converts multiline text into immutable **`Item`** records (comma-safe names). **`modules/branch_and_bound.py`** performs **best-first B&B** with **upper-bound pruning** and exports Graphviz **DOT** plus structured **trace** and **execution_tree** metadata. **`modules/optimization_bundle.build_comparison`** aggregates B&B, DP, greedy, fractional, MITM, Pareto sampling, and stubs into one JSON-serialisable document.

Each successful optimisation yields **maximum protein**, **chosen dish names**, wall-clock **time**, optional **DOT** for rendering a decision tree, and embedded data for **charts**—closing the loop between formulation, computation, and explanation suitable for coursework portfolios.

---

## 1.2 Problem Statement

### Formal optimisation problem

Given budget \(W > 0\) (₹) and \(n\) items with prices \(w_i > 0\) and protein values \(p_i > 0\), solve:

\[
\max_{x \in \{0,1\}^n} \sum_{i=1}^{n} p_i x_i \quad \text{s.t.} \quad \sum_{i=1}^{n} w_i x_i \leq W .
\]

This **0/1 knapsack** formulation matches **single-unit orders** at listed sticker prices. Fractional portions require separate rows or future scope extensions.

### Why the problem matters

Many learners and diners rely on **heuristics** that fail systematically on crafted instances; **auditability** matters for pedagogy and trust—black-box scores hide assumptions.

### Gap addressed

NutriApp supplies:

- **Provably optimal** selections within the stated discrete model (subject to correct floats and parsing).
- **Comparable baselines** (greedy, fractional UB, DP, MITM) via **`build_comparison`**.
- **Explainability artefacts**: execution trees, traces, charts—not merely scalar outputs.

It **does not** certify micronutrient completeness, clinical suitability, or regulatory labelling compliance—explicit non-goals tied to scope.

---

## 1.3 Social and environmental relevance

### Social relevance

The tool **respects user-supplied dish lists**, preserving cultural diversity of naming and sourcing patterns while highlighting **protein efficiency under cash constraints**—relevant to **students**, **shift workers**, and households stretching grocery budgets. Outputs remain **advisory**; clinicians and dietitians handle pathology-specific diets.

### Environmental relevance

Primary solver workloads are **CPU-bound Python** on short-lived HTTP requests—orders of magnitude lighter than training large ML models. Indirect effects—such as reduced impulse over-ordering—are plausible but **not empirically measured** here.

### Sustainable Development Goals (SDGs)

**Primary SDG(s):**

- **SDG 2 — Zero Hunger:** Supports nutrient-aware meal composition within monetary caps—conceptually linking **food affordability** and **adequacy** (protein axis).
- **SDG 3 — Good Health and Well-being:** Protein contributes to diet quality; transparent optimisation promotes informed behaviour without replacing caregivers.

**Secondary SDG(s):**

- **SDG 1 — No Poverty:** Frames optimisation strictly under **limited purchasing power**.
- **SDG 4 — Quality Education:** Embeds classic algorithms (knapsack, B&B) with inspectable traces—aligned with CS/OR curricula.
- **SDG 9 — Industry, Innovation and Infrastructure:** Demonstrates reproducible **open-source** Flask/Python deployment patterns extendable to institutional POS integrations.
- **SDG 12 — Responsible Consumption and Production:** Budget-bound intentional choices may reduce waste—a behavioural hypothesis not evaluated empirically in this repository.

**Extended mapping (all 17 UN SDGs):**

**Table 1.** Reference alignment of NutriApp with each SDG (*emphasis indicates strongest conceptual links*).

| # | Goal | Relation to this project |
|---|------|---------------------------|
| 1 | No Poverty | **Secondary** — optimisation **given** a tight budget. |
| 2 | Zero Hunger | ***Primary*** — nutrient density vs spend within affordability framing. |
| 3 | Good Health and Well-being | ***Primary*** — protein-focused transparency (*not* clinical care). |
| 4 | Quality Education | **Secondary** — algorithms & visualisation for teaching. |
| 5 | Gender Equality | Neutral — tool is **agnostic** to diner identity; no gender-specific logic. |
| 6 | Clean Water and Sanitation | Not emphasised — **no** water footprint modelling. |
| 7 | Affordable and Clean Energy | Not emphasised — **no** supply-chain energy metrics. |
| 8 | Decent Work and Economic Growth | Indirect — rational spending may ease household stress (*not measured*). |
| 9 | Industry, Innovation and Infrastructure | **Secondary** — API-ready Flask deployment pattern. |
| 10 | Reduced Inequalities | Indirect — accessibility of decision aids vs elite consulting (*demo scope only*). |
| 11 | Sustainable Cities and Communities | Indirect — urban canteen contexts mentioned in copy. |
| 12 | Responsible Consumption and Production | **Secondary** — deliberate ordering hypothesis. |
| 13 | Climate Action | Not emphasised — **no** GHG coefficients on dishes. |
| 14 | Life Below Water | Not emphasised. |
| 15 | Life on Land | Not emphasised — **no** land-use or biodiversity metrics. |
| 16 | Peace, Justice and Strong Institutions | Not emphasised — **no** governance modules. |
| 17 | Partnerships for the Goals | Optional future — multi-institution menu APIs could align here. |

---

## 1.4 Scope

### Features covered

| Area | Includes |
|------|----------|
| Web UX | Home, About, App form with structured dish rows; Indian English copy; ₹ denominations |
| Parsing | Comma-safe dish names; optional extended numeric columns (calories, taste, *etc.* per parser contract) |
| Solvers | Branch-and-bound (primary), DP, greedy 0/1, fractional UB, MITM (small **n**), Pareto sweep |
| APIs | `POST /api/optimize` JSON; `POST /api/optimize/stream` SSE |
| Visualisation | Optimisation lab charts (D3), Graphviz tree via WASM, optional 3D replay scripts |
| Quality | pytest suites for routes, algorithms, API JSON |

### Boundaries and limitations

- **Not** a certified nutrition database; users supply proteins/prices.
- **Single-session** runs—no multi-day meal ledger unless extended.
- **Primary objective** narrative focuses on **total protein**; multi-capacity master formulations partially stubbed (`multi_constraint` placeholder message).
- **Allergens**, religious dietary codes, and clinical contraindications **not** encoded.
- **Performance**: synchronous Flask demo suitable for classroom loads; production requires hardened concurrency patterns beyond globals-in-module solver assumptions documented in code commentary.

---

# Chapter 2: System design and methodology

## 2.1 Requirements summary

| ID | Requirement |
|----|-------------|
| R1 | Accept nonnegative budget and nonempty **`detail`** text |
| R2 | Return optimal protein (0/1 model), dish names, elapsed time |
| R3 | Emit trace/DOT for pedagogy |
| R4 | Surface parse/solver errors gracefully (HTTP 400 / inline alerts) |
| R5 | Expose algorithm comparison bundle for analytics |

## 2.2 High-level design (HLD) — layered architecture

NutriApp adopts **presentation / application / domain** layering with **stateless** HTTP—no server-side session database for menu history.

**Figure 1.** Layered system architecture (HLD).

```mermaid
flowchart TB
    subgraph PL["Presentation layer"]
        BR[Web browser]
        TPL[Jinja2 templates<br/>index · about · app]
        STA[Static assets<br/>CSS · JS · WASM · Vite bundles]
    end
    subgraph AL["Application layer"]
        FA[Flask app · configure_routes]
        REST["POST /api/optimize"]
        SSE["POST /api/optimize/stream"]
    end
    subgraph DL["Domain / optimisation layer"]
        PAR[parser · Item records]
        OB["optimization_bundle<br/>build_comparison"]
        BNB[branch_and_bound · Node · trace · DOT]
        ALT[greedy · DP · MITM · stubs]
    end
    BR <-->|HTTP| FA
    FA --> TPL
    FA --> STA
    FA --> REST
    FA --> SSE
    FA --> OB
    OB --> PAR
    OB --> BNB
    OB --> ALT
```

## 2.3 Component diagram

**Figure 2.** Logical components and dependency direction.

```mermaid
flowchart TB
    subgraph client_pkg["Client tier"]
        UI[Browser UI]
    end
    subgraph flask_app["Python application"]
        APP["app.py<br/>Flask()"]
        ROUTES["handlers/routes.py"]
        TMPL["templates/"]
        STATIC["static/<br/>scripts · styles · dist"]
    end
    subgraph modules_pkg["modules/"]
        BUNDLE["optimization_bundle.py"]
        PARSER["parser.py"]
        BNB["branch_and_bound.py"]
        GREEDY["greedy.py"]
        DP["knapsack_dp.py"]
        MITM["meet_in_middle.py"]
        BOUND["bounded_qty.py"]
    end
    APP --> ROUTES
    ROUTES --> TMPL
    ROUTES --> STATIC
    ROUTES --> BUNDLE
    BUNDLE --> PARSER
    BUNDLE --> BNB
    BUNDLE --> GREEDY
    BUNDLE --> DP
    BUNDLE --> MITM
    UI --> ROUTES
```

## 2.4 User interaction sequence diagram

**Figure 3.** End-user journey from landing page to analytics review.

```mermaid
sequenceDiagram
    actor User
    participant Browser as Browser
    participant Flask as Flask server
    participant Stack as Optimisation stack

    User->>Browser: Open /app URL
    Browser->>Flask: GET /app
    Flask->>Browser: HTML + menu form + loader assets
    opt Optional first visit
        User->>Browser: Play catch-dish loader or skip
        Browser->>Browser: sessionStorage marks loader done
    end
    User->>Browser: Enter budget ₹ and dish rows
    User->>Browser: Click Calculate
    Browser->>Flask: POST /app (limit, detail, …)
    Flask->>Stack: Parse detail → run BnB + comparison
    Stack-->>Flask: Protein, names, graph, charts data
    Flask->>Browser: Rendered results + analytics sections
    User->>Browser: Inspect Results, charts, tree, lab tables
```

## 2.5 Technical sequence diagram (implementation view)

**Figure 4.** Server-centred flow for successful **`POST /app`** (mirrors **`build_comparison`** core path).

```mermaid
sequenceDiagram
    participant U as User agent
    participant F as Flask /app
    participant M as optimisation_bundle + BnB
    U->>F: POST limit, detail, optional max_calories
    F->>M: parse_detail → build_comparison / solve_with_trace
    M-->>F: protein, names, graph DOT, comparison JSON
    F-->>U: app.html with Results + Analytics sections
```

## 2.6 Domain class diagram

**Figure 5.** Core immutable **`Item`** vs transient **`Node`** search state.

```mermaid
classDiagram
    class Item {
        <<dataclass>>
        +index int
        +name str
        +price float
        +protein float
        +calories float
        +taste float
        +effective_protein(taste_weight) float
    }

    class Node {
        <<BnB search node>>
        +level int
        +score float
        +protein float
        +weight float
        +calories float
        +bound float
        +number int
        +items int[]
    }

    note for Node "items holds indices into\nthe density-sorted Item list"
    Item "sorted array" <.. Node : index references
```

## 2.7 Optimisation methodology

Items are sorted by **effective score per rupee** before branching to tighten **fractional relaxation bounds**. The priority-driven exploration maintains an **incumbent** feasible protein total and **prunes** subtrees whose optimistic ceilings fall short.

**Figure 6.** Conceptual branch-and-bound expansion pattern.

```mermaid
flowchart TB
    Root[Root: no decisions]
    Root -->|include item 1| N1[Partial assignment]
    Root -->|exclude item 1| N2[Partial assignment]
    N1 -->|include / exclude| N3[...]
    N2 -->|include / exclude| N4[...]
```

## 2.8 Module map

| Module | Responsibility |
|--------|------------------|
| `handlers/routes.py` | HTTP routes, JSON & SSE endpoints |
| `modules/parser.py` | Tokenisation, **`Item`** records |
| `modules/branch_and_bound.py` | B&B solver, trace, DOT export |
| `modules/knapsack_dp.py` | Exact DP when capacity limits permit |
| `modules/greedy.py` | Greedy & fractional relaxations |
| `modules/meet_in_middle.py` | MITM exact solver for bounded **n** |
| `modules/bounded_qty.py` | Binary splitting helpers |
| `modules/optimization_bundle.py` | **`build_comparison`** aggregation |

## 2.9 API contracts — design and backend excerpts

### 2.9.1 Overview

External integrations consume **`POST /api/optimize`** for atomic JSON or **`POST /api/optimize/stream`** for progressive trace replay followed by the identical payload (SSE **`result`** event). Both reuse **`build_comparison`** ensuring **behavioural parity** on successful completion.

**Figure 7.** API logical landscape.

```mermaid
flowchart LR
    subgraph Clients
        WEB[Browser / fetch]
        CURL[curl / scripts]
        AUTO[Automated tests]
    end
    subgraph HTTP["HTTP endpoints"]
        REST["POST /api/optimize<br/>application/json"]
        STREAM["POST /api/optimize/stream<br/>text/event-stream"]
    end
    BC["build_comparison(...)"]
    WEB --> REST
    CURL --> REST
    CURL --> STREAM
    AUTO --> REST
    REST --> BC
    STREAM --> BC
```

### 2.9.2 REST contract snapshot

| Aspect | Detail |
|--------|--------|
| Success | HTTP **200**, JSON body from **`build_comparison`** |
| Client error | HTTP **400**, `{"error": "<message>"}` |
| Required JSON keys | **`limit`**, **`detail`** |
| Optional keys | **`max_calories`**, **`taste_weight`**, **`pareto_steps`** (clamped **3–24**) |

**Figure 8.** REST optimisation sequence.

```mermaid
sequenceDiagram
    participant C as Client
    participant R as /api/optimize
    participant B as build_comparison
    C->>R: POST JSON {limit, detail, opts?}
    R->>B: str(limit), str(detail), optional opts
    B-->>R: comparison bundle dict
    R-->>C: 200 application/json
```

### 2.9.3 SSE contract snapshot

Events emitted in order: **`start`** → chunked **`trace`** → **`result`** carrying full JSON; **`error`** terminates early.

**Figure 9.** Streaming trace replay sequence.

```mermaid
sequenceDiagram
    participant C as Client
    participant S as /api/optimize/stream
    participant B as build_comparison
    C->>S: POST JSON body
    S->>C: event:start (opts + line count)
    S->>B: compute bundle once
    loop Trace chunks (size 45)
        S->>C: event:trace {offset, steps}
    end
    S->>C: event:result (full JSON)
```

### 2.9.4 Backend listing — REST endpoint

```38:49:handlers/routes.py
    @app.route("/api/optimize", methods=["POST"])
    def api_optimize():
        data = request.get_json(silent=True) or {}
        limit = data.get("limit")
        detail = data.get("detail")
        if detail is None or limit is None:
            return jsonify({"error": "JSON body requires 'limit' and 'detail'"}), 400
        opts = _opt_from_body(data)
        try:
            return jsonify(build_comparison(str(limit), str(detail), **opts))
        except (ValueError, ZeroDivisionError, TypeError, OverflowError) as e:
            return jsonify({"error": str(e)}), 400
```

### 2.9.5 Backend listing — optional JSON parameters

```10:26:handlers/routes.py
def _opt_from_body(data: dict) -> dict:
    mc = data.get("max_calories")
    max_cal = None if mc in (None, "", False) else float(mc)
    tw = data.get("taste_weight", 0)
    try:
        taste_weight = float(tw)
    except (TypeError, ValueError):
        taste_weight = 0.0
    try:
        pareto_steps = int(data.get("pareto_steps", 13))
    except (TypeError, ValueError):
        pareto_steps = 13
    return {
        "max_calories": max_cal,
        "taste_weight": taste_weight,
        "pareto_steps": max(3, min(24, pareto_steps)),
    }
```

### 2.9.6 Backend listing — SSE generator core

```61:77:handlers/routes.py
        def events():
            yield "event: start\ndata: {}\n\n".format(
                json.dumps({"opts": opts, "detail_lines": len(str(detail).splitlines())})
            )
            try:
                out = build_comparison(str(limit), str(detail), **opts)
            except (ValueError, ZeroDivisionError, TypeError, OverflowError) as e:
                yield "event: error\ndata: {}\n\n".format(json.dumps({"error": str(e)}))
                return
            trace = (out.get("bnb") or {}).get("trace") or []
            chunk = 45
            for i in range(0, len(trace), chunk):
                time.sleep(0.006)
                yield "event: trace\ndata: {}\n\n".format(
                    json.dumps({"offset": i, "steps": trace[i : i + chunk]})
                )
            yield "event: result\ndata: {}\n\n".format(json.dumps(out))
```

### 2.9.7 Backend listing — response aggregation hook

```251:268:modules/optimization_bundle.py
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
```

---

# Chapter 3: Implementation and testing

## 3.1 Experimental setup

### Hardware

General-purpose **x86_64** or **ARM64** workstation with **≥ 8 GB RAM**; **GPU not required**.

### Software stack

| Category | Tool |
|----------|------|
| Runtime | Python **3.10+** |
| Web | Flask **2.2.x**, Werkzeug, Jinja2 |
| Numerics / graphs | graphviz (PyPI); browser WASM Graphviz via CDN |
| Frontend tooling | Vite + React (loader bundle) |
| Charts | D3 v5 |
| Tests | pytest |

Configuration: **`PORT`** env var (default **8000**).

## 3.2 Results

### 3.2.1 Automated regression tests

pytest modules validate isolated solvers (`tests/test_branch_and_bound.py`), DP alignment (`tests/test_algo_compare.py`), HTTP handlers (`tests/test_routes.py`), JSON API (`tests/test_api_optimize.py`), and auxiliary parsers.

### 3.2.2 Sample curl — HTML form path

```bash
curl -sS -X POST "http://127.0.0.1:8000/app" \
  -F "limit=200" \
  -F "detail=masala dosa, 70, 6.0
idli sambar, 45, 5.0
chole bhature, 110, 16.0"
```

Expect HTTP **200** with **Results** and **Protein (optimised)** markers.

### 3.2.3 Screenshot placeholders

| Figure | Content |
|--------|---------|
| **Figure 10** | `/app` form view |
| **Figure 11** | Successful optimisation results panel |
| **Figure 12** | Optimisation lab charts |
| **Figure 13** | Terminal pytest summary |

---

# Chapter 4: Conclusion and future scope

## 4.1 Summary of achievements

Delivered a reproducible **Flask** optimisation service pairing rigorous **0/1 knapsack** solving with **transparent traces**, **multi-algorithm analytics**, **REST/SSE APIs**, and automated testing—demonstrating integration competence beyond textbook pseudocode.

## 4.2 Societal, environmental, ethical dimensions

**Society:** Supports nutrition-aware budgeting narratives aligned with SDGs **2**, **3**, and auxiliary goals discussed in §1.3.  
**Environment:** Minimal energetic footprint vs cloud-scale ML training (*Section qualitative*).  
**Ethics:** Input accountability rests with users; disclaim clinical reliance.

## 4.3 Limitations and extensions

Future directions include **multi-objective** optimisation, authoritative nutrient feeds, internationalisation, hardened concurrency, and containerised horizontal scaling.

---

# References

[1] H. Kellerer, U. Pferschy, and D. Pisinger, *Knapsack Problems*, Springer-Verlag, Berlin, Germany, 2004.

[2] T. H. Cormen, C. E. Leiserson, R. L. Rivest, and C. Stein, *Introduction to Algorithms*, 3rd ed., MIT Press, Cambridge, MA, USA, 2009.

[3] Pallets Projects, “Flask documentation,” [Online]. Available: https://flask.palletsprojects.com/

[4] United Nations, “The 17 Goals,” Sustainable Development Goals, [Online]. Available: https://sdgs.un.org/goals

[5] E. R. Gansner, E. Koutsofios, S. C. North, and K.-P. Vo, “A technique for drawing directed graphs,” *IEEE Trans. Software Eng.*, vol. 19, no. 3, pp. 214–230, Mar. 1993.

---

# Appendix A: Team roles *(edit before submission)*

| Student | Contribution |
|---------|----------------|
| Student A | *(backend optimisation, tests)* |
| Student B | *(API & Flask integration)* |
| Student C | *(UI / charts / documentation)* |

---

# Appendix B: Submission checklist

- [ ] Proofread grammar and spelling  
- [ ] Insert exported figures & screenshots  
- [ ] Replace team placeholders  
- [ ] Verify citations match institute format  

---

*End of report.*
