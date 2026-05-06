// scripts.js — graph only exists after a successful calculate
(function () {
    var graphEl = document.getElementById("graph");
    var resultEl = document.getElementById("resultGraph");
    var cmp = document.getElementById("comparison-data");
    if (cmp && graphEl) {
        try {
            var payload = JSON.parse(cmp.textContent || "{}");
            var et = payload.bnb && payload.bnb.execution_tree;
            if (et && et.nodes && et.nodes.length && et.replay_steps && et.replay_steps.length) {
                return;
            }
        } catch (e) {}
    }
    if (!graphEl || !resultEl) {
        return;
    }
    var dot = (resultEl.textContent || "").replace(/^\s+|\s+$/g, "").replace(/\u00a0/g, "");
    var dotTrim = dot.trim();
    if (!dotTrim) {
        return;
    }
    /* d3-graphviz / WASM can fault on an empty digraph (e.g. budget 0 → prune at root, no edges). */
    if (!dotTrim.includes("->")) {
        return;
    }
    var dots = [[dot]];
    var gv = d3.select("#graph").graphviz().on("initEnd", render);
    function render() {
        var el = document.getElementById("graph");
        /* BnB replay UI clears #graph and sets this class — skip late Graphviz render so the SVG is not appended on top of the toolbar / 3D copy. */
        if (!el || el.classList.contains("bnb-exec-graph")) {
            return;
        }
        const width = Math.max(380, Math.min(window.innerWidth - 48, window.innerWidth / 1.35));
        const height = Math.min(window.innerHeight * 0.55, Math.max(320, window.innerHeight / 1.45));
        try {
            gv.width(width).height(height).fit(true).renderDot(dots[0].join(""));
        } catch (err) {
            console.warn("Graphviz WASM render skipped:", err);
        }
    }
})();
