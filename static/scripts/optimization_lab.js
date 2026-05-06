/**
 * Optimization lab: comparison table, Pareto frontier, timeline, heatmap, waterfall, BnB trace.
 */
(function () {
    var raw = document.getElementById("comparison-data");
    if (!raw || !raw.textContent.trim() || typeof d3 === "undefined") {
        return;
    }
    var DATA;
    try {
        DATA = JSON.parse(raw.textContent);
    } catch (e) {
        return;
    }

    var tw = (DATA.options && DATA.options.taste_weight) || 0;

    function fmt(n, d) {
        if (n === null || n === undefined || n === "") return "—";
        if (typeof n === "number" && Number.isFinite(n)) {
            return Number(n).toFixed(d != null ? d : 4);
        }
        return String(n);
    }

    var tbody = document.querySelector("#algo-compare-table tbody");
    if (tbody) {
        var fracLabel = tw > 0 ? "Objective UB (frac)" : "Greedy fractional (UB)";
        var rows = [
            ["Branch & bound", DATA.bnb && DATA.bnb.protein, DATA.bnb && DATA.bnb.time_sec, "Exact; trace + prune reasons."],
            ["DP (0/1, paise)", DATA.dp && DATA.dp.protein, DATA.dp && DATA.dp.time_sec, DATA.dp && DATA.dp.meta && DATA.dp.meta.ok ? "Exact (scalarized)" : (DATA.dp && DATA.dp.meta && DATA.dp.meta.error) || "n/a"],
            ["Greedy 0/1", DATA.greedy_01 && DATA.greedy_01.protein, DATA.greedy_01 && DATA.greedy_01.time_sec, "Heuristic"],
            [fracLabel, DATA.fractional && DATA.fractional.protein_upper_bound, DATA.fractional && DATA.fractional.time_sec, tw > 0 ? "UB on protein+β·taste" : "Upper bound, not 0/1"],
            ["Meet-in-the-middle", DATA.meet_in_middle && DATA.meet_in_middle.protein, DATA.meet_in_middle && DATA.meet_in_middle.time_sec, "Exact small n; disabled if β>0 or kcal cap"],
        ];
        rows.forEach(function (r) {
            var tr = document.createElement("tr");
            tr.innerHTML =
                "<td>" +
                r[0] +
                "</td><td>" +
                fmt(r[1], 4) +
                "</td><td>" +
                fmt(r[2], 6) +
                "</td><td class='small'>" +
                (r[3] || "") +
                "</td>";
            tbody.appendChild(tr);
        });
        if (DATA.bnb && DATA.bnb.metrics) {
            var m = DATA.bnb.metrics;
            var trM = document.createElement("tr");
            trM.innerHTML =
                "<td colspan=\"4\" class=\"small text-muted\">BnB: dequeued " +
                (m.nodes_dequeued || 0) +
                ", gen " +
                (m.nodes_generated || 0) +
                ", prune dequeue " +
                (m.nodes_pruned_skip_expand || 0) +
                ", skip enqueue " +
                (m.enqueue_skipped || 0) +
                ", over-budget " +
                (m.prune_over_budget || 0) +
                ", over-kcal " +
                (m.prune_over_calories || 0) +
                ", peak Q " +
                (m.peak_queue || 0) +
                ", approx prune ratio " +
                fmt(m.approx_prune_ratio, 3) +
                "</td>";
            tbody.appendChild(trM);
        }
    }

    var trace = (DATA.bnb && DATA.bnb.trace) || [];
    var deq = trace.filter(function (x) {
        return x.event === "dequeue";
    });

    var bw = 440;
    var bh = 200;
    var margin = { top: 14, right: 12, bottom: 28, left: 46 };

    function prepareChartHost(host) {
        if (!host) return null;
        host.innerHTML = "";
        host.classList.add("chart-3d-live");
        var scene = document.createElement("div");
        scene.className = "chart-3d-scene";
        var tilt = document.createElement("div");
        tilt.className = "chart-3d-tilt liquid-glass-stage";
        scene.appendChild(tilt);
        host.appendChild(scene);
        return tilt;
    }

    function addParticleAlongPath(g, pathNode, color) {
        if (!pathNode || typeof pathNode.getTotalLength !== "function") return;
        var len = pathNode.getTotalLength();
        if (!len || !Number.isFinite(len)) return;
        var dot = g
            .append("circle")
            .attr("class", "chart-flow-dot")
            .attr("r", 3.5)
            .attr("fill", color)
            .attr("stroke", "#fff")
            .attr("stroke-width", 1);
        var dur = Math.max(2800, Math.min(11000, len * 42));
        var start = typeof performance !== "undefined" ? performance.now() : Date.now();
        function tick(now) {
            if (!pathNode.ownerSVGElement || !document.body.contains(pathNode.ownerSVGElement)) return;
            now = now || Date.now();
            var t = ((now - start) % dur) / dur;
            var pt = pathNode.getPointAtLength(t * len);
            dot.attr("cx", pt.x).attr("cy", pt.y);
            requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
    }

    function lineChart() {
        var host = document.getElementById("chart-bound");
        if (!host || !deq.length) {
            if (host && !deq.length) host.textContent = "No trace.";
            return;
        }
        var tilt = prepareChartHost(host);
        if (!tilt) return;
        var svg = d3
            .select(tilt)
            .append("svg")
            .attr("width", "100%")
            .attr("viewBox", "0 0 " + (bw + margin.left + margin.right) + " " + (bh + margin.top + margin.bottom));

        var gx = d3
            .scaleLinear()
            .domain([0, Math.max(1, deq.length - 1)])
            .range([0, bw]);
        var profs = deq.map(function (d) {
            return +(d.profit != null ? d.profit : d.score);
        });
        var bds = deq.map(function (d) {
            return +d.bound;
        });
        var yMax = Math.max(d3.max(profs) || 1, d3.max(bds) || 1);
        if (!Number.isFinite(yMax) || yMax <= 0) yMax = 1;
        var gy = d3
            .scaleLinear()
            .domain([0, yMax * 1.05])
            .range([bh, 0]);

        var g = svg.append("g").attr("transform", "translate(" + margin.left + "," + margin.top + ")");

        var lineP = d3
            .line()
            .curve(d3.curveMonotoneX)
            .x(function (_d, i) {
                return gx(i);
            })
            .y(function (d) {
                return gy(d.profit != null ? d.profit : d.score);
            });
        var lineB = d3
            .line()
            .curve(d3.curveMonotoneX)
            .x(function (_d, i) {
                return gx(i);
            })
            .y(function (d) {
                return gy(d.bound);
            });

        var pathProfit = g
            .append("path")
            .datum(deq)
            .attr("fill", "none")
            .attr("stroke", "#db8faa")
            .attr("stroke-width", 2.5)
            .attr("class", "chart-flow-path-protein")
            .attr("opacity", 0)
            .attr("d", lineP);
        pathProfit.each(function () {
            addParticleAlongPath(g, this, "#db8faa");
        });
        pathProfit.transition().duration(220).attr("opacity", 1);

        var pathBound = g
            .append("path")
            .datum(deq)
            .attr("fill", "none")
            .attr("stroke", "#5ab0e8")
            .attr("stroke-width", 2.25)
            .attr("class", "chart-flow-path-bound")
            .attr("opacity", 0)
            .attr("d", lineB);
        pathBound.each(function () {
            addParticleAlongPath(g, this, "#5ab0e8");
        });
        pathBound.transition().duration(220).attr("opacity", 0.92);

        g.append("g")
            .attr("transform", "translate(0," + bh + ")")
            .call(d3.axisBottom(gx).ticks(6));
        g.append("g").call(d3.axisLeft(gy).ticks(5));

        var leg = g.append("g").attr("transform", "translate(" + (bw - 128) + ",0)");
        leg.append("circle").attr("cx", 0).attr("cy", 6).attr("r", 4).attr("fill", "#db8faa");
        leg.append("text").attr("x", 10).attr("y", 9).style("font-size", "11px").text("protein/score");
        leg.append("circle").attr("cx", 0).attr("cy", 22).attr("r", 4).attr("fill", "#5ab0e8");
        leg.append("text").attr("x", 10).attr("y", 25).style("font-size", "11px").text("bound");
    }

    function timelineChart() {
        var host = document.getElementById("chart-timeline");
        if (!host || !deq.length) return;
        var tilt = prepareChartHost(host);
        if (!tilt) return;
        var best = deq.map(function (d) {
            return d.best_protein_yet != null ? +d.best_protein_yet : 0;
        });
        var svg = d3
            .select(tilt)
            .append("svg")
            .attr("width", "100%")
            .attr("viewBox", "0 0 " + (bw + margin.left + margin.right) + " " + (bh + margin.top + margin.bottom));
        var gx = d3
            .scaleLinear()
            .domain([0, Math.max(1, deq.length - 1)])
            .range([0, bw]);
        /* Upper domain must stay finite and > 0 — D3 linear scales divide by (domain₁ − domain₀). */
        var mxTimeline = d3.max(best);
        if (!(Number.isFinite(mxTimeline) && mxTimeline > 0)) {
            mxTimeline = 1;
        }
        var gy = d3.scaleLinear().domain([0, mxTimeline * 1.05]).range([bh, 0]);
        var g = svg.append("g").attr("transform", "translate(" + margin.left + "," + margin.top + ")");
        var line = d3
            .line()
            .curve(d3.curveStepAfter)
            .x(function (_d, i) {
                return gx(i);
            })
            .y(function (d) {
                return gy(d);
            });
        g
            .append("path")
            .datum(best)
            .attr("fill", "rgba(90,176,232,0.14)")
            .attr("stroke", "none")
            .attr(
                "d",
                d3
                    .area()
                    .curve(d3.curveStepAfter)
                    .x(function (_d, i) {
                        return gx(i);
                    })
                    .y0(bh)
                    .y1(function (d) {
                        return gy(d);
                    })(best)
            );
        var lineStroke = g
            .append("path")
            .datum(best)
            .attr("fill", "none")
            .attr("stroke", "#2a7daf")
            .attr("stroke-width", 2.25)
            .attr("class", "chart-flow-path-protein")
            .attr("d", line(best));
        lineStroke.each(function () {
            addParticleAlongPath(g, this, "#5ab0e8");
        });
        g.append("g")
            .attr("transform", "translate(0," + bh + ")")
            .call(d3.axisBottom(gx).ticks(6));
        g.append("g").call(d3.axisLeft(gy).ticks(5));
        g.append("text")
            .attr("x", bw / 2)
            .attr("y", bh + 42)
            .attr("text-anchor", "middle")
            .style("font-size", "11px")
            .text("dequeue index →");
    }

    function paretoChart() {
        var host = document.getElementById("chart-pareto");
        if (!host || !DATA.pareto) return;
        var pts = DATA.pareto.pareto || [];
        var samples = DATA.pareto.scalar_samples || [];
        if (!pts.length && !samples.length) {
            host.textContent = "No Pareto samples.";
            return;
        }
        var tilt = prepareChartHost(host);
        if (!tilt) return;
        var svg = d3
            .select(tilt)
            .append("svg")
            .attr("width", "100%")
            .attr("viewBox", "0 0 " + (bw + margin.left + margin.right) + " " + (bh + margin.top + margin.bottom));
        var all = pts.length ? pts : samples;
        var gx = d3
            .scaleLinear()
            .domain([0, (d3.max(all, function (d) { return d.protein; }) || 1) * 1.08])
            .range([0, bw]);
        var gy = d3
            .scaleLinear()
            .domain([0, (d3.max(all, function (d) { return d.taste; }) || 1) * 1.15])
            .range([bh, 0]);
        var g = svg.append("g").attr("transform", "translate(" + margin.left + "," + margin.top + ")");
        g.selectAll("circle.bg")
            .data(samples)
            .join("circle")
            .attr("class", "bg")
            .attr("cx", function (d) { return gx(d.protein); })
            .attr("cy", function (d) { return gy(d.taste); })
            .attr("r", 4)
            .attr("fill", "rgba(200,200,200,0.35)")
            .attr("stroke", "none");
        var line = d3
            .line()
            .curve(d3.curveLinear)
            .x(function (d) { return gx(d.protein); })
            .y(function (d) { return gy(d.taste); });
        var ordered = pts.slice().sort(function (a, b) { return a.protein - b.protein; });
        if (ordered.length >= 2) {
            var pp = g
                .append("path")
                .datum(ordered)
                .attr("fill", "none")
                .attr("stroke", "#db8faa")
                .attr("stroke-width", 2.5)
                .attr("class", "chart-flow-path-protein")
                .attr("opacity", 0)
                .attr("d", line);
            pp.each(function () {
                addParticleAlongPath(g, this, "#c45b8c");
            });
            pp.transition().duration(260).attr("opacity", 0.95);
        }
        g.selectAll("circle.pf")
            .data(pts)
            .join("circle")
            .attr("class", "pf")
            .attr("cx", function (d) { return gx(d.protein); })
            .attr("cy", function (d) { return gy(d.taste); })
            .attr("r", 0)
            .attr("fill", "#db8faa")
            .attr("stroke", "#333")
            .transition()
            .duration(200)
            .attr("r", 6);
        g.append("g")
            .attr("transform", "translate(0," + bh + ")")
            .call(d3.axisBottom(gx));
        g.append("g").call(d3.axisLeft(gy));
        g.append("text")
            .attr("x", bw / 2)
            .attr("y", bh + 40)
            .attr("text-anchor", "middle")
            .style("font-size", "11px")
            .text("protein (g)");
        g.append("text")
            .attr("transform", "rotate(-90)")
            .attr("x", -bh / 2)
            .attr("y", -34)
            .attr("text-anchor", "middle")
            .style("font-size", "11px")
            .text("taste");
    }

    function heatmapChart() {
        var host = document.getElementById("chart-heat");
        if (!host || !deq.length) return;
        var tilt = prepareChartHost(host);
        if (!tilt) return;
        var svg = d3
            .select(tilt)
            .append("svg")
            .attr("width", "100%")
            .attr("viewBox", "0 0 " + (bw + margin.left + margin.right) + " " + (bh + margin.top + margin.bottom + 28));
        var wts = deq.map(function (d) {
            return +d.weight;
        });
        var vals = deq.map(function (d) {
            return +(d.profit != null ? d.profit : d.score);
        });
        var binsX = 12;
        var binsY = 10;
        var wx0 = d3.min(wts) || 0;
        var wx1 = d3.max(wts) || 1;
        var vy0 = 0;
        var vy1 = d3.max(vals) || 1;
        var grid = [];
        var xi;
        var yi;
        for (xi = 0; xi < binsX; xi++) {
            for (yi = 0; yi < binsY; yi++) {
                grid.push({ i: xi, j: yi, c: 0, p: 0 });
            }
        }
        deq.forEach(function (d) {
            var x = (+d.weight - wx0) / ((wx1 - wx0) || 1);
            var vv = +(d.profit != null ? d.profit : d.score);
            var y = (vv - vy0) / ((vy1 - vy0) || 1);
            if (!Number.isFinite(x)) x = 0;
            if (!Number.isFinite(y)) y = 0;
            var bx = Math.min(binsX - 1, Math.floor(x * binsX));
            var by = Math.min(binsY - 1, Math.floor((1 - y) * binsY));
            var cell = grid[by * binsX + bx];
            if (cell) {
                cell.c += 1;
                cell.p += d.pruned ? 0.5 : 1;
            }
        });
        var maxC = d3.max(grid, function (g_) {
            return g_.c;
        }) || 1;
        var cellW = bw / binsX;
        var cellH = bh / binsY;
        var color = d3
            .scaleLinear()
            .domain([0, maxC])
            .range(["#e8f4fc", "#0b6fad"]);
        var isoDx = 7.5;
        var isoDy = -5.5;
        var g0 = svg.append("g").attr("transform", "translate(" + margin.left + "," + margin.top + ")");
        var g = g0.append("g").attr("class", "heatmap-3d-skew");
        g.selectAll("g.heat3d-cell")
            .data(grid.filter(function (d) { return d.c > 0; }))
            .join("g")
            .attr("class", "heat3d-cell")
            .attr("transform", function (d) {
                return "translate(" + d.i * cellW + "," + d.j * cellH + ")";
            })
            .each(function (d) {
                var floorY = cellH - 5;
                var h = ((d.c / maxC) * (cellH - 12) * 0.92) || 2;
                h = Math.min(h, cellH - 14);
                var topY = floorY - h;
                var x0 = 3;
                var frontW = cellW - 10 - isoDx;
                var sel = d3.select(this);
                var col = color(d.c);
                var rgb = d3.rgb(col);
                sel
                    .append("polygon")
                    .attr(
                        "points",
                        [
                            [x0 + frontW, topY],
                            [x0 + frontW + isoDx, topY + isoDy],
                            [x0 + frontW + isoDx, floorY + isoDy],
                            [x0 + frontW, floorY],
                        ]
                            .map(function (p) {
                                return p.join(",");
                            })
                            .join(" ")
                    )
                    .attr("fill", rgb.darker(0.85).toString())
                    .attr("opacity", 0)
                    .transition()
                    .duration(200)
                    .attr("opacity", 0.95);
                sel
                    .append("rect")
                    .attr("x", x0)
                    .attr("y", topY)
                    .attr("width", frontW)
                    .attr("height", Math.max(0, h))
                    .attr("fill", col)
                    .attr("stroke", "rgba(255,255,255,0.35)")
                    .attr("stroke-width", 0.5)
                    .attr("opacity", 0)
                    .transition()
                    .duration(220)
                    .delay((d.i + d.j * 0.35) * 8)
                    .attr("opacity", 1);
                sel
                    .append("polygon")
                    .attr(
                        "points",
                        [
                            [x0, topY],
                            [x0 + frontW, topY],
                            [x0 + frontW + isoDx, topY + isoDy],
                            [x0 + isoDx, topY + isoDy],
                        ]
                            .map(function (p) {
                                return p.join(",");
                            })
                            .join(" ")
                    )
                    .attr("fill", rgb.brighter(0.35).toString())
                    .attr("opacity", 0)
                    .transition()
                    .duration(200)
                    .attr("opacity", 0.88);
            });
        g0
            .append("text")
            .attr("x", 0)
            .attr("y", -4)
            .style("font-size", "11px")
            .text("3D footprint — visit density (weight × objective)");
    }

    function waterfall() {
        var host = document.getElementById("chart-waterfall");
        if (!host) return;
        var rows = (DATA.bnb && DATA.bnb.explanation && DATA.bnb.explanation.waterfall) || [];
        if (!rows.length) {
            host.textContent = "No selection breakdown.";
            return;
        }
        var tilt = prepareChartHost(host);
        if (!tilt) return;
        var svg = d3
            .select(tilt)
            .append("svg")
            .attr("width", "100%")
            .attr("viewBox", "0 0 " + (bw + margin.left + margin.right) + " " + (bh + margin.top + margin.bottom + 36));
        var grad = svg.append("defs").append("linearGradient").attr("id", "wf-waterfall");
        grad.append("stop").attr("offset", "0%").attr("stop-color", "#db8faa");
        grad.append("stop").attr("offset", "100%").attr("stop-color", "#5ab0e8");
        var deepGrad = svg.append("defs").append("linearGradient").attr("id", "wf-waterfall-deep");
        deepGrad.append("stop").attr("offset", "0%").attr("stop-color", "#a85878");
        deepGrad.append("stop").attr("offset", "100%").attr("stop-color", "#3d7aa8");
        var gx = d3
            .scaleBand()
            .domain(rows.map(function (_, i) { return String(i); }))
            .range([0, bw])
            .padding(0.22);
        var maxP = d3.max(rows, function (d) { return d.cumulative_protein; }) || 1;
        var gy = d3.scaleLinear().domain([0, maxP * 1.05]).range([bh, 0]);
        var g = svg.append("g").attr("transform", "translate(" + margin.left + "," + margin.top + ")");
        var n = rows.length;
        var barW = Math.min(48, (bw / n) * 0.65);
        rows.forEach(function (d, i) {
            var prev = i > 0 ? rows[i - 1].cumulative_protein : 0;
            var h = gy(prev) - gy(d.cumulative_protein);
            var y = gy(d.cumulative_protein);
            var xBar = gx(String(i)) + gx.bandwidth() / 2 - barW / 2;
            var depth = 6;
            g.append("polygon")
                .attr(
                    "points",
                    [
                        [xBar + barW, y],
                        [xBar + barW + depth, y + depth * 0.55],
                        [xBar + barW + depth, y + Math.max(0, h) + depth * 0.55],
                        [xBar + barW, y + Math.max(0, h)],
                    ]
                        .map(function (p) {
                            return p.join(",");
                        })
                        .join(" ")
                )
                .attr("fill", "url(#wf-waterfall-deep)")
                .attr("opacity", 0)
                .transition()
                .duration(220)
                .delay(i * 40)
                .attr("opacity", 0.85);
            g.append("rect")
                .attr("x", xBar)
                .attr("y", y)
                .attr("width", barW)
                .attr("height", Math.max(0, h))
                .attr("fill", "url(#wf-waterfall)")
                .attr("opacity", 0)
                .transition()
                .duration(200)
                .delay(i * 40)
                .attr("opacity", 0.92);
        });
        g.append("g")
            .attr("transform", "translate(0," + bh + ")")
            .call(d3.axisBottom(gx).tickFormat(function (_d, i) { return i + 1; }));
        g.append("g").call(d3.axisLeft(gy).ticks(4));
    }

    function scatter() {
        var host = document.getElementById("chart-scatter");
        if (!host || !DATA.parsed_items || !DATA.parsed_items.length) return;
        var tilt = prepareChartHost(host);
        if (!tilt) return;
        var items = DATA.parsed_items;
        var svg = d3
            .select(tilt)
            .append("svg")
            .attr("width", "100%")
            .attr("viewBox", "0 0 " + (bw + margin.left + margin.right) + " " + (bh + margin.top + margin.bottom));
        var gx = d3
            .scaleLinear()
            .domain([0, d3.max(items, function (d) { return d.price; }) * 1.1 || 1])
            .range([0, bw]);
        var gy = d3
            .scaleLinear()
            .domain([0, d3.max(items, function (d) { return d.protein; }) * 1.1 || 1])
            .range([bh, 0]);
        var g = svg.append("g").attr("transform", "translate(" + margin.left + "," + margin.top + ")");
        g.selectAll("circle")
            .data(items)
            .join("circle")
            .attr("cx", function (d) { return gx(d.price); })
            .attr("cy", function (d) { return gy(d.protein); })
            .attr("r", 0)
            .attr("class", "chart-live-scatter-dot")
            .attr("stroke", "#333")
            .transition()
            .duration(220)
            .attr("r", 5);
        g.append("g")
            .attr("transform", "translate(0," + bh + ")")
            .call(d3.axisBottom(gx));
        g.append("g").call(d3.axisLeft(gy));
        g.append("text")
            .attr("x", bw / 2)
            .attr("y", bh + 40)
            .attr("text-anchor", "middle")
            .style("font-size", "11px")
            .text("₹ price");
    }

    function budgetBar() {
        var host = document.getElementById("budget-bar-wrap");
        if (!host || !DATA.parsed_items || !DATA.bnb || !DATA.bnb.selected) return;
        var budget = +((DATA && DATA.limit_rupees) || 0) || 0;
        var nameToPrice = {};
        DATA.parsed_items.forEach(function (p) {
            nameToPrice[p.name] = +p.price;
        });
        var used = (DATA.bnb.totals && DATA.bnb.totals.cost) || 0;
        if (!used && used !== 0) {
            used = 0;
            (DATA.bnb.selected || []).forEach(function (nm) {
                if (nameToPrice[nm] !== undefined) used += nameToPrice[nm];
            });
        }
        if (!budget) budget = used || 1;
        host.innerHTML =
            "<div class=\"d-flex align-items-center gap-3 lab-fade\">" +
            "<div class=\"flex-grow-1 bg-light rounded-pill overflow-hidden\" style=\"height:18px;\">" +
            "<div class=\"bb-fill\" style=\"width:0%;height:100%;background:linear-gradient(90deg,#db8faa,#5ab0e8);transition:width 0.28s ease-out;\"></div></div>" +
            "<span class=\"small mono-nums\">Used ₹" +
            (+used).toFixed(2) +
            " / ₹" +
            budget +
            "</span></div>";
        var fill = host.querySelector(".bb-fill");
        if (fill) {
            requestAnimationFrame(function () {
                fill.style.width = Math.min(100, (used / budget) * 100) + "%";
            });
        }
    }

    heatmapChart();
    waterfall();
    paretoChart();
    timelineChart();
    lineChart();
    scatter();
    budgetBar();
})();
