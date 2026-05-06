# NutriApp — API Contracts

Base URL (local dev): `http://127.0.0.1:8000` (override with `PORT`).

All JSON APIs expect **`Content-Type: application/json`** unless noted.

---

## 1. Resource overview

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/api/optimize` | Single JSON response: full optimisation comparison bundle |
| `POST` | `/api/optimize/stream` | Server-Sent Events (SSE): start → trace chunks → full result |
| `GET` / `POST` | `/app` | Human-facing HTML form (not JSON); listed for completeness |

---

## 2. `POST /api/optimize`

### 2.1 Contract summary

| Item | Specification |
|------|----------------|
| **Purpose** | Parse menu text, run branch-and-bound plus baseline solvers, return one JSON document |
| **Auth** | None (default deployment) |
| **Request body** | JSON object |
| **Success** | HTTP **200**, `application/json` |
| **Client errors** | HTTP **400**, JSON `{"error": "<message>"}` |
| **Parsing** | `_opt_from_body()` for optional solver knobs |

### 2.2 Request schema (logical)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `limit` | string or number | **Yes** | Budget **W** in ₹ (coerced via `_parse_limit_rupees` inside bundle) |
| `detail` | string | **Yes** | Multiline menu; each nonempty line: `name, price_₹, protein_g` (name may contain commas; parser uses last-two-fields split) |
| `max_calories` | number \| null | No | Optional hard calorie ceiling for B&B / DP when supported |
| `taste_weight` | number | No | Default **0** — blends taste into scalar objective when > 0 |
| `pareto_steps` | integer | No | Default **13**, clamped to **[3, 24]** — Pareto sweep granularity |

### 2.3 Success response (top-level keys)

The handler returns **`build_comparison(...)`** as JSON (non-finite floats sanitized). Typical top-level structure:

| Key | Meaning |
|-----|---------|
| `limit_rupees` | Parsed nonnegative budget |
| `options` | Echo of `max_calories`, `taste_weight`, `pareto_steps` |
| `parsed_items` | Array of `{index, name, price, protein, calories, taste, prep_min, stock}` |
| `scaling` | e.g. `{ "paise_per_rupee": 100 }` |
| `bnb` | Branch-and-bound result: `protein`, `selected`, `trace`, `metrics`, `graph_dot`, `execution_tree`, … |
| `dp` | Dynamic programming result + `meta.ok` |
| `greedy_01` | Greedy 0/1 baseline |
| `fractional` | Fractional relaxation upper bound |
| `meet_in_middle` | Exact MITM when `meta.ok`; names may be suppressed |
| `pareto` | `{ scalar_samples, pareto }` frontier samples |
| `multi_constraint` | Stub `{ ok: false, message }` |

### 2.4 Minimal request example

```json
{
  "limit": "200",
  "detail": "masala dosa, 70, 6.0\nidli sambar, 45, 5.0\nchole bhature, 110, 16.0"
}
```

### 2.5 Error example

```json
{
  "error": "JSON body requires 'limit' and 'detail'"
}
```

HTTP **400**.

---

## 3. `POST /api/optimize/stream`

### 3.1 Contract summary

| Item | Specification |
|------|----------------|
| **Purpose** | Same optimisation as `/api/optimize`, streamed as **SSE** for progressive trace replay |
| **Response type** | `text/event-stream` |
| **Headers** | `Cache-Control: no-cache`, `X-Accel-Buffering: no` |
| **Events** | `start` → zero or more `trace` → `result` OR single `error` |

### 3.2 Event types

| Event name | Payload (JSON in `data:`) | When |
|------------|---------------------------|------|
| `start` | `{ "opts": {...}, "detail_lines": <n> }` | First frame |
| `trace` | `{ "offset": i, "steps": [...] }` | Chunks of B&B trace (45 steps per chunk, artificial delay ~6 ms between chunks) |
| `result` | Full same object as `/api/optimize` body | After trace replay |
| `error` | `{ "error": "<message>" }` | On optimisation failure |

### 3.3 Client consumption (browser)

Use **`EventSource`** only supports GET in native browsers; for **POST + SSE** use **`fetch`** with **`ReadableStream`** or a small wrapper. Conceptually:

```text
POST /api/optimize/stream
→ read body line-by-line (SSE format)
→ dispatch on event: field
```

---

## 4. Server implementation references (snippets for reports)

### 4.1 Route registration and `/api/optimize` handler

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

### 4.2 Optional JSON knobs (`max_calories`, `taste_weight`, `pareto_steps`)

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

### 4.3 SSE stream handler

```51:83:handlers/routes.py
    @app.route("/api/optimize/stream", methods=["POST"])
    def api_optimize_stream():
        """SSE shim: replays trace chunks then full JSON (no Redis; upgrade path to workers)."""
        data = request.get_json(silent=True) or {}
        limit = data.get("limit")
        detail = data.get("detail")
        if detail is None or limit is None:
            return jsonify({"error": "JSON body requires 'limit' and 'detail'"}), 400
        opts = _opt_from_body(data)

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

        return Response(
            stream_with_context(events()),
            mimetype="text/event-stream",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )
```

### 4.4 Response payload assembly (`build_comparison` contract)

The comparison object shape is defined in code here:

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

## 5. Copy-paste examples for appendices

### 5.1 `curl` — REST

```bash
curl -sS -X POST "http://127.0.0.1:8000/api/optimize" \
  -H "Content-Type: application/json" \
  -d '{"limit":"10","detail":"A, 3, 12\nB, 7, 42\nC, 5, 25\nD, 4, 40"}'
```

### 5.2 `curl` — SSE (first lines)

```bash
curl -sS -N -X POST "http://127.0.0.1:8000/api/optimize/stream" \
  -H "Content-Type: application/json" \
  -d '{"limit":"10","detail":"A, 3, 12\nB, 7, 42"}' | head -20
```

### 5.3 Python test client (pytest-style)

From `tests/test_api_optimize.py`:

```python
def test_api_optimize_json():
    client = app.test_client()
    detail = "A, 3, 12\nB, 7, 42\nC, 5, 25\nD, 4, 40"
    res = client.post(
        "/api/optimize",
        json={"limit": "10", "detail": detail},
        content_type="application/json",
    )
    assert res.status_code == 200
    body = res.get_json()
    assert "bnb" in body and "dp" in body and "parsed_items" in body
```

---

## 6. Design notes (for documentation / viva)

1. **Single source of truth:** Both REST and SSE call **`build_comparison`**; SSE only adds chunked **`bnb.trace`** replay before sending the full **`result`** event.
2. **Errors:** Validation failures use HTTP **400** with a JSON **`error`** string (not Problem Details / RFC 7807).
3. **Versioning:** No `/v1` prefix; breaking changes would require a new path or header negotiation in a future revision.
4. **Security:** No authentication in reference implementation; production deployments should add HTTPS, rate limiting, and auth as needed.

---

## 7. Optional diagram (API landscape)

```mermaid
flowchart LR
    subgraph Clients
        WEB[Browser / app-form]
        SCR[Scripts / curl]
    end
    subgraph HTTP
        REST["POST /api/optimize"]
        SSE["POST /api/optimize/stream"]
    end
    BC[build_comparison]
    WEB --> REST
    SCR --> REST
    SCR --> SSE
    REST --> BC
    SSE --> BC
```

---

*Generated from repository sources; keep in sync when routes or `build_comparison` change.*
