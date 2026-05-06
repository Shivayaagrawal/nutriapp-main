/**
 * Builds `detail` from structured rows via bounded-quantity **binary splitting**
 * (O(log q) lines per dish instead of repeating the same line q times).
 */
(function () {
  var container = document.getElementById("dish-rows");
  var form = document.getElementById("nutri-form");
  var detailField = document.getElementById("detail-field");
  if (!container || !form || !detailField) return;

  function binaryChunks(q) {
    var out = [];
    var k = 1;
    var rem = q;
    while (rem > 0) {
      var chunk = Math.min(k, rem);
      out.push(chunk);
      rem -= chunk;
      k <<= 1;
    }
    return out;
  }

  function rowTemplate() {
    return (
      '<article class="dish-card dish-row" data-dish-row>' +
        '<div class="dish-card-header">' +
        '<span class="dish-card-heading small fw-semibold text-slate">Dish</span>' +
        '<button type="button" class="btn btn-glass-secondary btn-sm rounded-pill btn-remove-row px-3" aria-label="Remove dish" title="Remove dish">Remove</button>' +
        "</div>" +
        '<div class="dish-field dish-field-span-full">' +
        '<label class="form-label-glass">Name</label>' +
        '<input type="text" class="form-control form-glass dish-name" autocomplete="off" placeholder="e.g. Masala dosa" />' +
        "</div>" +
        '<p class="dish-section-title">Per unit · required</p>' +
        '<div class="dish-grid dish-grid-metrics">' +
        '<div class="dish-field">' +
        '<label class="form-label-glass">Price (₹)</label>' +
        '<input type="number" class="form-control form-glass dish-price mono-nums dish-num-input" min="0" step="0.01" inputmode="decimal" placeholder="70" />' +
        "</div>" +
        '<div class="dish-field">' +
        '<label class="form-label-glass">Protein (g)</label>' +
        '<input type="number" class="form-control form-glass dish-protein mono-nums dish-num-input" min="0" step="0.01" inputmode="decimal" placeholder="6" />' +
        "</div>" +
        '<div class="dish-field">' +
        '<label class="form-label-glass">kcal</label>' +
        '<input type="number" class="form-control form-glass dish-cal mono-nums dish-num-input" min="0" step="0.1" inputmode="decimal" placeholder="0" />' +
        "</div>" +
        "</div>" +
        '<p class="dish-section-title">Quantity</p>' +
        '<div class="dish-grid dish-grid-extra">' +
        '<div class="dish-field dish-field-qty">' +
        '<label class="form-label-glass">Max qty</label>' +
        '<input type="number" class="form-control form-glass dish-qty mono-nums dish-num-input" min="1" step="1" inputmode="numeric" value="1" placeholder="2" />' +
        "</div>" +
        "</div>" +
        "</article>"
    );
  }

  function refreshDishHeadings() {
    var rows = container.querySelectorAll("[data-dish-row]");
    for (var i = 0; i < rows.length; i++) {
      var h = rows[i].querySelector(".dish-card-heading");
      if (h) h.textContent = "Dish " + (i + 1);
    }
  }

  function addRow(opts) {
    var focus = opts && opts.focus;
    container.insertAdjacentHTML("beforeend", rowTemplate());
    var row = container.lastElementChild;
    var btn = row.querySelector(".btn-remove-row");
    if (btn) {
      btn.addEventListener("click", function () {
        removeRow(row);
      });
    }
    updateRemoveButtons();
    refreshDishHeadings();
    if (focus) {
      var name = row.querySelector(".dish-name");
      if (name) name.focus();
    }
    return row;
  }

  function removeRow(row) {
    var rows = container.querySelectorAll("[data-dish-row]");
    if (rows.length <= 1) return;
    row.remove();
    updateRemoveButtons();
    refreshDishHeadings();
  }

  function updateRemoveButtons() {
    var rows = container.querySelectorAll("[data-dish-row]");
    var locked = rows.length <= 1;
    for (var r = 0; r < rows.length; r++) {
      var btn = rows[r].querySelector(".btn-remove-row");
      if (!btn) continue;
      btn.disabled = locked;
      btn.classList.toggle("opacity-50", locked);
      btn.style.pointerEvents = locked ? "none" : "";
      btn.title = locked ? "At least one dish row is required" : "Remove";
    }
  }

  function rowUsesExtended(row) {
    var cal = row.querySelector(".dish-cal");
    return cal != null && String(cal.value).trim() !== "";
  }

  /** Match `Name (×k), rest...`. */
  function parseChunkLine(line) {
    var m = String(line).match(/^(.+?)\s+\(×(\d+)\)\s*,\s*(.+)$/);
    if (!m) return null;
    var rest = m[3].split(",").map(function (s) {
      return s.trim();
    });
    return {
      base: m[1].trim(),
      chunk: parseInt(m[2], 10),
      rest: rest,
    };
  }

  function parseIncomingDetail(raw) {
    if (!raw || !String(raw).trim()) return null;
    var lines = [];
    String(raw).replace(/\r\n/g, "\n").split("\n").forEach(function (ln) {
      ln = ln.trim();
      if (ln) lines.push(ln);
    });
    if (!lines.length) return null;

    var groups = {};
    for (var i = 0; i < lines.length; i++) {
      var parsed = parseChunkLine(lines[i]);
      if (!parsed) continue;
      var rp = parsed.rest;
      var chunk = parsed.chunk;
      if (!(chunk > 0)) continue;
      if (rp.length < 2) continue;
      var ptot = parseFloat(rp[0]);
      var prtot = parseFloat(rp[1]);
      if (Number.isNaN(ptot) || Number.isNaN(prtot)) continue;
      var pu = ptot / chunk;
      var pru = prtot / chunk;
      var key = parsed.base + "\t" + pu + "\t" + pru;
      var isExt = rp.length >= 6;
      if (isExt) {
        key +=
          "\t" +
          parseFloat(rp[2]) / chunk +
          "\t" +
          parseFloat(rp[3]) / chunk +
          "\t" +
          rp[4] +
          "\t" +
          rp[5];
      }
      if (!groups[key]) {
        groups[key] = {
          name: parsed.base,
          price: String(pu),
          protein: String(pru),
          chunks: [],
          cal: "",
          taste: "",
          prep: "",
          stock: "",
        };
        if (isExt) {
          groups[key].cal = String(parseFloat(rp[2]) / chunk);
          groups[key].taste = String(parseFloat(rp[3]) / chunk);
          groups[key].prep = String(parseFloat(rp[4]));
          groups[key].stock = String(parseFloat(rp[5]));
        }
      }
      groups[key].chunks.push(chunk);
    }

    var collapsed = [];
    for (var g in groups) {
      if (!Object.prototype.hasOwnProperty.call(groups, g)) continue;
      var G = groups[g];
      var qty = 0;
      for (var j = 0; j < G.chunks.length; j++) qty += G.chunks[j];
      collapsed.push({
        name: G.name,
        price: G.price,
        protein: G.protein,
        qty: String(qty),
        cal: G.cal,
        taste: G.taste,
        prep: G.prep,
        stock: G.stock,
      });
    }

    if (!collapsed.length) {
      function rsplit(str, sep, max) {
        var s = String(str);
        var out = [];
        var rest = s;
        for (var ir = 0; ir < max; ir++) {
          var idx = rest.lastIndexOf(sep);
          if (idx === -1) return null;
          out.unshift(rest.slice(idx + sep.length));
          rest = rest.slice(0, idx);
        }
        out.unshift(rest);
        return out;
      }
      var curL = null;
      for (var li = 0; li < lines.length; li++) {
        var parts = rsplit(lines[li], ",", 2);
        if (!parts || parts.length !== 3) continue;
        var name0 = parts[0].trim();
        var price0 = parts[1].trim();
        var protein0 = parts[2].trim();
        var keyM = name0 + "\t" + price0 + "\t" + protein0;
        if (curL && curL.key === keyM) curL.qty += 1;
        else {
          if (curL) {
            collapsed.push({
              name: curL.name,
              price: curL.price,
              protein: curL.protein,
              qty: String(curL.qty),
              cal: "",
              taste: "",
              prep: "",
              stock: "",
            });
          }
          curL = { key: keyM, name: name0, price: price0, protein: protein0, qty: 1 };
        }
      }
      if (curL) {
        collapsed.push({
          name: curL.name,
          price: curL.price,
          protein: curL.protein,
          qty: String(curL.qty),
          cal: "",
          taste: "",
          prep: "",
          stock: "",
        });
      }
    }

    return collapsed.length ? collapsed : null;
  }

  function fillRows(parsed) {
    container.innerHTML = "";
    if (!parsed || !parsed.length) {
      for (var i = 0; i < 4; i++) addRow();
      return;
    }
    for (var j = 0; j < parsed.length; j++) {
      addRow();
      var rows = container.querySelectorAll("[data-dish-row]");
      var row = rows[rows.length - 1];
      var item = parsed[j];
      setVal(row, ".dish-name", item.name);
      setVal(row, ".dish-price", item.price);
      setVal(row, ".dish-protein", item.protein);
      setVal(row, ".dish-qty", item.qty != null ? String(item.qty) : "1");
      if (item.cal != null) setVal(row, ".dish-cal", item.cal);
    }
    updateRemoveButtons();
    refreshDishHeadings();
  }

  function setVal(row, sel, v) {
    var el = row.querySelector(sel);
    if (el && v != null && v !== "") el.value = v;
  }

  function buildDetailString() {
    var rows = container.querySelectorAll("[data-dish-row]");
    var lines = [];
    for (var r = 0; r < rows.length; r++) {
      var row = rows[r];
      var nameEl = row.querySelector(".dish-name");
      var priceEl = row.querySelector(".dish-price");
      var proteinEl = row.querySelector(".dish-protein");
      var qtyEl = row.querySelector(".dish-qty");
      var calEl = row.querySelector(".dish-cal");

      var name = nameEl && nameEl.value ? String(nameEl.value).trim() : "";
      var priceRaw = priceEl ? String(priceEl.value).trim() : "";
      var proteinRaw = proteinEl ? String(proteinEl.value).trim() : "";
      var qtyRaw = qtyEl ? String(qtyEl.value).trim() : "1";

      var empty = !name && !priceRaw && proteinRaw === "";
      if (empty) continue;

      if (!name || !priceRaw || proteinRaw === "") {
        throw new Error(
          "Row " +
            (r + 1) +
            ": enter dish name, price per unit in ₹, and protein per unit in g—or clear the row."
        );
      }

      var price = Number(priceRaw.replace(/,/g, ""));
      var protein = Number(proteinRaw.replace(/,/g, ""));
      if (Number.isNaN(price) || Number.isNaN(protein)) {
        throw new Error("Row " + (r + 1) + ": price and protein must be valid numbers.");
      }
      if (!(price > 0) || !Number.isFinite(price)) {
        throw new Error(
          "Row " +
            (r + 1) +
            ": price per unit must be greater than 0 ₹ (the solver uses ₹ as knapsack weight)."
        );
      }

      var qty = parseInt(qtyRaw, 10);
      if (Number.isNaN(qty) || qty < 1) {
        throw new Error("Row " + (r + 1) + ": max quantity must be a whole number ≥ 1.");
      }

      if (qty > 200) {
        throw new Error("Row " + (r + 1) + ": quantity is capped at 200 for UI performance.");
      }

      var useExt = rowUsesExtended(row);
      var calU = 0;
      if (useExt) {
        if (calEl && String(calEl.value).trim()) {
          calU = parseFloat(calEl.value);
          if (Number.isNaN(calU) || calU < 0) throw new Error("Row " + (r + 1) + ": kcal must be ≥ 0.");
        }
      }

      var chunks = binaryChunks(qty);
      var c;
      for (c = 0; c < chunks.length; c++) {
        var chunk = chunks[c];
        var label = name + " (×" + chunk + ")";
        var w = price * chunk;
        var pr = protein * chunk;
        if (useExt) {
          var calL = calU * chunk;
          lines.push(label + ", " + w + ", " + pr + ", " + calL + ", 0, 0, " + 1e15);
        } else {
          lines.push(label + ", " + w + ", " + pr);
        }
      }
    }

    if (!lines.length) {
      throw new Error("Add at least one dish with name, ₹ price, protein, and max quantity.");
    }

    return lines.join("\n");
  }

  form.addEventListener("submit", function (e) {
    try {
      var detail = buildDetailString();
      detailField.value = detail;

      var limitEl = document.getElementById("limit");
      if (!limitEl || limitEl.validity.badInput || limitEl.value === "") {
        e.preventDefault();
        if (limitEl) limitEl.reportValidity();
        return;
      }
    } catch (err) {
      e.preventDefault();
      alert(err.message || String(err));
    }
  });

  var addBtn = document.getElementById("add-dish-row");
  if (addBtn)
    addBtn.addEventListener("click", function () {
      addRow({ focus: true });
    });

  function applyPreset(name) {
    container.innerHTML = "";
    if (name === "gym") {
      document.getElementById("max_calories").value = "2400";
      document.getElementById("limit").value = "450";
      addRow();
      var R = container.querySelector("[data-dish-row]");
      setVal(R, ".dish-name", "Grilled chicken plate");
      setVal(R, ".dish-price", "180");
      setVal(R, ".dish-protein", "42");
      setVal(R, ".dish-cal", "380");
      setVal(R, ".dish-qty", "3");
      addRow();
      R = container.lastElementChild;
      setVal(R, ".dish-name", "Greek yogurt bowl");
      setVal(R, ".dish-price", "95");
      setVal(R, ".dish-protein", "18");
      setVal(R, ".dish-cal", "160");
      setVal(R, ".dish-qty", "4");
      addRow();
      R = container.lastElementChild;
      setVal(R, ".dish-name", "Egg white omelette");
      setVal(R, ".dish-price", "110");
      setVal(R, ".dish-protein", "28");
      setVal(R, ".dish-cal", "210");
      setVal(R, ".dish-qty", "2");
    } else if (name === "student") {
      document.getElementById("max_calories").value = "";
      document.getElementById("limit").value = "220";
      addRow();
      var R2 = container.querySelector("[data-dish-row]");
      setVal(R2, ".dish-name", "Mess thali");
      setVal(R2, ".dish-price", "65");
      setVal(R2, ".dish-protein", "14");
      setVal(R2, ".dish-cal", "620");
      setVal(R2, ".dish-qty", "6");
      addRow();
      R2 = container.lastElementChild;
      setVal(R2, ".dish-name", "Banana shake");
      setVal(R2, ".dish-price", "40");
      setVal(R2, ".dish-protein", "6");
      setVal(R2, ".dish-cal", "280");
      setVal(R2, ".dish-qty", "5");
    } else if (name === "veg") {
      document.getElementById("max_calories").value = "2000";
      document.getElementById("limit").value = "320";
      addRow();
      var R3 = container.querySelector("[data-dish-row]");
      setVal(R3, ".dish-name", "Paneer tikka");
      setVal(R3, ".dish-price", "140");
      setVal(R3, ".dish-protein", "22");
      setVal(R3, ".dish-cal", "320");
      setVal(R3, ".dish-qty", "3");
      addRow();
      R3 = container.lastElementChild;
      setVal(R3, ".dish-name", "Rajma bowl");
      setVal(R3, ".dish-price", "90");
      setVal(R3, ".dish-protein", "12");
      setVal(R3, ".dish-cal", "410");
      setVal(R3, ".dish-qty", "4");
    }
    updateRemoveButtons();
    refreshDishHeadings();
  }

  ["preset-gym", "preset-student", "preset-veg"].forEach(function (id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("click", function () {
      applyPreset(id.replace("preset-", ""));
    });
  });

  var parsed = parseIncomingDetail(detailField.value);
  if (parsed && parsed.length) {
    fillRows(parsed);
  } else {
    container.innerHTML = "";
    for (var k = 0; k < 4; k++) addRow();
  }
})();
