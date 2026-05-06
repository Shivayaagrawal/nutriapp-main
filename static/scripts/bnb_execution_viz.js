/**
 * Branch-and-bound replay controls + metrics + inspect panel (NutriApp).
 * Tree visualization is 3D only — see bnb_tree_3d.js.
 */
(function () {
    var raw = document.getElementById("comparison-data");
    var graphEl = document.getElementById("graph");
    if (!raw || !graphEl) return;

    var DATA;
    try {
        DATA = JSON.parse(raw.textContent || "{}");
    } catch (e) {
        return;
    }

    var et = DATA.bnb && DATA.bnb.execution_tree;
    var nodesAll = et && et.nodes ? et.nodes : [];
    var replay = et && et.replay_steps ? et.replay_steps : [];
    var optimalSet = {};
    (et && et.optimal_node_ids ? et.optimal_node_ids : []).forEach(function (id) {
        optimalSet[+id] = true;
    });

    if (!nodesAll.length || !replay.length) return;

    if (graphEl.dataset.nutriBnbToolbar === "1") {
        return;
    }
    graphEl.dataset.nutriBnbToolbar = "1";

    graphEl.innerHTML = "";
    graphEl.className = "bnb-exec-graph text-start w-100";

    var rootWrap = document.createElement("div");
    rootWrap.className = "bnb-exec-root container-fluid px-0";
    rootWrap.innerHTML =
        '<div class="row g-3 align-items-start">' +
        '<div class="col-lg-8">' +
        '<div class="bnb-exec-toolbar liquid-glass-toolbar rounded-4 p-3 mb-2">' +
        '<div class="d-flex flex-wrap align-items-center gap-3 mb-2">' +
        '<label class="small mb-0 fw-semibold">Replay step</label>' +
        '<input type="range" id="bnb-step-slider" class="form-range flex-grow-1" style="max-width:420px" min="0" step="1"/>' +
        '<button type="button" class="btn btn-sm btn-glass-secondary" id="bnb-play-toggle">Play</button>' +
        '<span class="small mono-nums text-muted-glass" id="bnb-step-label"></span>' +
        "</div>" +
        '<div class="d-flex flex-wrap gap-3 align-items-center">' +
        '<span class="small fw-semibold">Focus</span>' +
        '<label class="small mb-0"><input type="radio" name="bnb-focus" value="full" checked/> Full tree</label>' +
        '<label class="small mb-0"><input type="radio" name="bnb-focus" value="frontier"/> Active frontier</label>' +
        '<label class="small mb-0"><input type="radio" name="bnb-focus" value="optimal"/> Optimal path</label>' +
        "</div>" +
        (et.truncated
            ? '<p class="small text-warning mb-0 mt-2">Trace truncated for payload — slide end may clip.</p>'
            : "") +
        "</div>" +
        '<p class="small text-muted-glass mb-0">Use the <strong>3D tree</strong> below: branches are include/exclude decisions; each label names the <strong>dish</strong>. Click an orb for numbers and prune reasons.</p>' +
        "</div>" +
        '<div class="col-lg-4">' +
        '<div class="liquid-glass-highlight bnb-metrics-glass rounded-4 p-3 mb-3" id="bnb-metrics-panel">' +
        '<div class="bnb-panel-heading mb-3"><span class="bnb-panel-badge"></span><h3 class="h6 fw-bold mb-0 text-slate">Search metrics</h3></div>' +
        '<dl class="row small mb-0 mono-nums bnb-metrics-grid">' +
        '<dt class="col-7">Queue size</dt><dd class="col-5 mb-2"><span class="bnb-metric-val" id="bnb-m-q"></span></dd>' +
        '<dt class="col-7">Best protein (g)</dt><dd class="col-5 mb-2"><span class="bnb-metric-val bnb-metric-accent" id="bnb-m-best"></span></dd>' +
        '<dt class="col-7">Max bound seen</dt><dd class="col-5 mb-2"><span class="bnb-metric-val" id="bnb-m-bound"></span></dd>' +
        '<dt class="col-7">Visible nodes</dt><dd class="col-5 mb-2"><span class="bnb-metric-val" id="bnb-m-vis"></span></dd>' +
        '<dt class="col-7">Explored / pruned*</dt><dd class="col-5 mb-2"><span class="bnb-metric-val" id="bnb-m-ep"></span></dd>' +
        "</dl>" +
        '<p class="small text-muted-glass mb-0 mt-2">*Among nodes revealed up to this step.</p>' +
        "</div>" +
        '<div class="liquid-glass-highlight bnb-inspect-glass rounded-4 p-3" id="bnb-inspect-panel">' +
        '<div class="bnb-panel-heading mb-3"><span class="bnb-panel-badge bnb-panel-badge-alt"></span><h3 class="h6 fw-bold mb-0 text-slate">Node inspection</h3></div>' +
        '<p class="small text-muted-glass mb-0 bnb-inspect-placeholder-wrap" id="bnb-inspect-placeholder">Click a node in the 3D tree for path, bounds, and prune reason.</p>' +
        '<div id="bnb-inspect-body" class="small d-none bnb-inspect-inner"></div>' +
        "</div>" +
        "</div>" +
        "</div>";

    graphEl.appendChild(rootWrap);

    var slider = rootWrap.querySelector("#bnb-step-slider");
    var stepLabel = rootWrap.querySelector("#bnb-step-label");
    var playBtn = rootWrap.querySelector("#bnb-play-toggle");

    var maxStep = replay.length - 1;
    slider.max = String(maxStep);
    slider.value = String(maxStep);

    var byId = {};
    nodesAll.forEach(function (n) {
        byId[n.id] = n;
    });

    function visibleIds(stepIdx) {
        var S = +replay[stepIdx].step;
        var out = {};
        nodesAll.forEach(function (n) {
            var va = n.visible_after != null ? +n.visible_after : -1;
            if (va <= S) out[n.id] = true;
        });
        return out;
    }

    function frontierIds(stepIdx) {
        var rs = replay[stepIdx] || {};
        var o = {};
        (rs.branch_path || []).forEach(function (id) {
            o[+id] = true;
        });
        (rs.heap_after || []).forEach(function (id) {
            o[+id] = true;
        });
        return o;
    }

    function optimalAncestorIds() {
        var keep = {};
        Object.keys(optimalSet).forEach(function (oid) {
            var cur = +oid;
            while (cur != null && byId[cur]) {
                keep[cur] = true;
                var pid = byId[cur].parent_id;
                cur = pid == null ? null : +pid;
            }
        });
        return keep;
    }

    function filterNodes(stepIdx, mode) {
        var vis = visibleIds(stepIdx);
        var fr = frontierIds(stepIdx);
        var optA = optimalAncestorIds();
        var out = [];
        nodesAll.forEach(function (n) {
            if (!vis[n.id]) return;
            if (mode === "frontier") {
                if (!fr[n.id]) return;
            }
            if (mode === "optimal") {
                if (!optA[n.id]) return;
            }
            out.push(n);
        });
        return out;
    }

    function decisionPathLabel(nodeId) {
        var parts = ["Root"];
        var chain = [];
        var cur = nodeId;
        while (cur != null && byId[cur]) {
            chain.push(byId[cur]);
            var pid = byId[cur].parent_id;
            cur = pid == null ? null : +pid;
        }
        chain.reverse();
        for (var i = 1; i < chain.length; i++) {
            var d = chain[i].decision || "";
            if (d.indexOf("+") === 0) parts.push("+" + d.slice(1));
            else if (d.indexOf("-") === 0) parts.push("−" + d.slice(1));
            else parts.push(d);
        }
        return parts.join(" → ");
    }

    /** Exposed for the 3D view (click → inspect panel). */
    window.__nutriBnbFillInspect = function (dd) {
        if (!dd) return;
        var body = document.getElementById("bnb-inspect-body");
        var ph = document.getElementById("bnb-inspect-placeholder");
        if (!body || !ph) return;
        ph.classList.add("d-none");
        body.classList.remove("d-none");
        body.innerHTML =
            "<div class='bnb-inspect-detail'>" +
            "<p class='mb-2'><strong>Decision path</strong><br/><span class='mono-nums'>" +
            decisionPathLabel(dd.id) +
            "</span></p>" +
            "<dl class='row mb-0'>" +
            "<dt class='col-5'>Level</dt><dd class='col-7'>" +
            String(dd.level) +
            "</dd>" +
            "<dt class='col-5'>Weight ₹</dt><dd class='col-7'>" +
            (+dd.weight).toFixed(2) +
            "</dd>" +
            "<dt class='col-5'>Protein</dt><dd class='col-7'>" +
            (+dd.profit).toFixed(4) +
            "</dd>" +
            "<dt class='col-5'>Bound</dt><dd class='col-7'>" +
            (+dd.bound).toFixed(4) +
            "</dd>" +
            "<dt class='col-5'>Status</dt><dd class='col-7'>" +
            (dd.viz_status || "") +
            "</dd>" +
            "</dl>" +
            (dd.why_pruned
                ? "<p class='mt-2 mb-0 text-danger small'><strong>Why pruned:</strong> " +
                  String(dd.why_pruned) +
                  "</p>"
                : "") +
            "</div>";
        try {
            body.closest("#bnb-inspect-panel").classList.add("bnb-inspect-active");
        } catch (e) {}
    };

    function emitBnbStep() {
        try {
            window.dispatchEvent(
                new CustomEvent("nutri-bnb-step", {
                    detail: { step: +slider.value },
                    bubbles: true,
                })
            );
        } catch (err) {}
    }

    var prevMetrics = {};

    function flashMetric(el) {
        if (!el || !el.classList) return;
        el.classList.remove("bnb-metric-flash");
        void el.offsetWidth;
        el.classList.add("bnb-metric-flash");
        window.setTimeout(function () {
            el.classList.remove("bnb-metric-flash");
        }, 600);
    }

    function setMetric(id, text, prevStore, key) {
        var el = document.getElementById(id);
        if (!el) return;
        var next = String(text);
        if (prevStore[key] !== undefined && prevStore[key] !== next) {
            flashMetric(el);
        }
        prevStore[key] = next;
        el.textContent = next;
    }

    function renderMetrics() {
        var stepIdx = Math.max(0, Math.min(maxStep, +slider.value));
        var mode = (rootWrap.querySelector('input[name="bnb-focus"]:checked') || {}).value || "full";
        stepLabel.textContent = "Step " + stepIdx + " / " + maxStep;

        var filt = filterNodes(stepIdx, mode);
        var rs = replay[stepIdx] || {};

        var explored = 0;
        var pruned = 0;
        filt.forEach(function (n) {
            var vs = n.viz_status || "";
            if (vs === "pruned") pruned++;
            else explored++;
        });

        setMetric("bnb-m-q", rs.queue_len != null ? String(rs.queue_len) : "—", prevMetrics, "q");
        setMetric(
            "bnb-m-best",
            rs.best_protein_yet != null ? (+rs.best_protein_yet).toFixed(4) : "—",
            prevMetrics,
            "best"
        );
        setMetric(
            "bnb-m-bound",
            rs.max_bound_seen != null ? (+rs.max_bound_seen).toFixed(4) : "—",
            prevMetrics,
            "bound"
        );
        setMetric("bnb-m-vis", String(filt.length), prevMetrics, "vis");
        setMetric("bnb-m-ep", explored + " / " + pruned, prevMetrics, "ep");

        emitBnbStep();
    }

    var playTimer = null;
    var playAnimating = false;
    var STEP_MS = 220;

    slider.addEventListener("input", function () {
        playAnimating = false;
        renderMetrics();
    });
    rootWrap.querySelectorAll('input[name="bnb-focus"]').forEach(function (el) {
        el.addEventListener("change", function () {
            renderMetrics();
        });
    });

    playBtn.addEventListener("click", function () {
        if (playTimer) {
            clearInterval(playTimer);
            playTimer = null;
            playAnimating = false;
            playBtn.textContent = "Play";
            return;
        }
        slider.value = "0";
        playAnimating = true;
        renderMetrics();
        playBtn.textContent = "Pause";
        playTimer = setInterval(function () {
            var v = +slider.value;
            if (v >= maxStep) {
                clearInterval(playTimer);
                playTimer = null;
                playAnimating = false;
                playBtn.textContent = "Play";
                return;
            }
            playAnimating = true;
            slider.value = String(v + 1);
            renderMetrics();
        }, STEP_MS);
    });

    window.addEventListener(
        "resize",
        function () {
            renderMetrics();
        },
        { passive: true }
    );

    renderMetrics();
    try {
        window.dispatchEvent(new CustomEvent("nutri-bnb-exec-ready", { bubbles: true }));
    } catch (err) {}
})();
