import json
import time

from flask import Response, jsonify, render_template, request, stream_with_context

from modules import branch_and_bound as bnb
from modules.optimization_bundle import build_comparison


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


def configure_routes(app):
    @app.route("/")
    def index():
        return render_template("index.html")

    @app.route("/about")
    def about():
        return render_template("about.html")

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

    @app.route("/app", methods=["GET", "POST"])
    def application():
        if request.method == "POST":
            limit = request.form["limit"]
            detail = request.form["detail"]
            max_cal = request.form.get("max_calories") or None
            mc = None
            if max_cal and str(max_cal).strip():
                try:
                    mc = float(max_cal)
                except ValueError:
                    mc = None
            try:
                bnb_out = bnb.solve_with_trace(
                    limit,
                    detail,
                    max_calories=mc,
                    taste_weight=0.0,
                )
                comparison = build_comparison(
                    str(limit),
                    str(detail),
                    max_calories=mc,
                    taste_weight=0.0,
                    precomputed_bnb=bnb_out,
                )
            except (ValueError, ZeroDivisionError, TypeError, OverflowError) as e:
                return render_template(
                    "app.html",
                    isSubmit=False,
                    error=str(e),
                    form_max_calories=request.form.get("max_calories", ""),
                )
            maxProtein = bnb_out["protein"]
            selectedItems = bnb_out["selected_names"]
            graph = bnb_out["graphviz"]
            time_val = bnb_out["elapsed_sec"]
            templateData = {
                "isSubmit": True,
                "maxProtein": maxProtein,
                "selectedItems": selectedItems,
                "graph": graph,
                "time": time_val,
                "comparison": comparison,
                "form_max_calories": max_cal or "",
            }
            return render_template("app.html", **templateData)
        else:
            return render_template(
                "app.html",
                form_max_calories="",
            )
