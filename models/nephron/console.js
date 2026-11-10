// Nephron console: the controls (intake hopper, hydration lever, glucose dial, ADH and aldosterone valves, drug cabinet)
// plus the 1D profile, the 2D diagram and the values table. Used on its own page and inside Nephron Park.
import { simulate, POINTS, SEGMENTS, DRUGS, INTAKES, SPECIES, defaults } from "./model.js";
import { NEPHRON_BOOK } from "./book.js";

const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "class") e.className = v; else if (k.startsWith("on")) e[k] = v; else e.setAttribute(k, v); } e.append(...kids.flat()); return e; };
const SHORT = { glom: "Glomerulus", pct: "Proximal tubule", pst: "S3", dtl: "Descending thin limb", atl: "Ascending thin limb", tal: "Thick ascending limb", dct: "DCT", ccd: "CNT / CCD", omcd: "OMCD", imcd: "IMCD" };
const fmt = (v, d = 1) => !isFinite(v) ? "–" : Math.abs(v) >= 100 ? Math.round(v).toLocaleString() : v.toFixed(d);
const osmColor = (o, lo = 280, hi = 1200) => { const t = Math.max(0, Math.min(1, (o - 50) / (hi - 50))); const h = 205 - 175 * t; return `hsl(${h} 70% ${62 - 18 * t}%)`; };

export function mountConsole(root, { onChange, onBook, compact = false } = {}) {
  let S = defaults(), R = simulate(S), view = "1d", show = "na";
  root.classList.add("nc");
  const ctl = el("div", { class: "nc-ctl" }), views = el("div", { class: "nc-views" }), out = el("div", { class: "nc-out" });
  root.append(ctl, views, out);
  const field = (label, input, id) => { input.id = id; return el("label", { for: id }, label, input); };
  const sel = (opts, val, fn) => { const s = el("select"); for (const [v, t] of opts) s.append(el("option", { value: v }, t)); s.value = val; s.onchange = () => fn(s.value); return s; };
  const range = (min, max, step, val, fn) => { const r = el("input", { type: "range", min, max, step, value: val }); r.oninput = () => fn(+r.value); return r; };
  const hopper = sel(Object.entries(INTAKES).map(([k, v]) => [k, v.name]), S.intake, v => { S.intake = v; const sh = INTAKES[v].show || (INTAKES[v].tracer ? "tracer" : null); if (sh) { show = sh; showSel.value = sh; } run(); });
  const lever = sel([["dehydrated", "Dehydrated"], ["normal", "Normal"], ["water", "Water-loaded"]], S.hydration, v => { S.hydration = v; run(); });
  const saltSel = sel([["low", "Low salt"], ["normal", "Normal salt"], ["high", "High salt"]], S.salt, v => { S.salt = v; run(); });
  const gOut = el("output", {}, "90"), dial = range(50, 600, 5, S.glucose, v => { S.glucose = v; gOut.textContent = v; run(); });
  const adhAuto = el("input", { type: "checkbox", checked: "" }), adhOut = el("output", {}, "auto"), adhR = range(0, 1, 0.01, 0.45, v => { if (!adhAuto.checked) { S.adh = v; run(); } });
  adhAuto.onchange = () => { S.adh = adhAuto.checked ? null : +adhR.value; run(); };
  const alAuto = el("input", { type: "checkbox", checked: "" }), alOut = el("output", {}, "auto"), alR = range(0, 1, 0.01, 0.45, v => { if (!alAuto.checked) { S.aldo = v; run(); } });
  alAuto.onchange = () => { S.aldo = alAuto.checked ? null : +alR.value; run(); };
  const cab = el("fieldset", { class: "nc-drugs" }, el("legend", {}, "Drug cabinet"));
  for (const [k, d] of Object.entries(DRUGS)) { const c = el("input", { type: "checkbox", id: `nc-d-${k}` }); c.onchange = () => { S.drugs = c.checked ? [...S.drugs, k] : S.drugs.filter(x => x !== k); run(); }; cab.append(el("label", { for: `nc-d-${k}`, title: d.target }, c, " " + d.name)); }
  ctl.append(
    field("Intake hopper", hopper, "nc-intake"), field("Hydration lever", lever, "nc-hyd"), field("Salt", saltSel, "nc-salt"),
    el("label", { for: "nc-glu" }, "Glucose dial (mg/dL) ", gOut, dial),
    el("div", { class: "nc-valve" }, el("label", { for: "nc-adh" }, "ADH valve ", adhOut, adhR), el("label", {}, adhAuto, " auto")),
    el("div", { class: "nc-valve" }, el("label", { for: "nc-ald" }, "Aldosterone valve ", alOut, alR), el("label", {}, alAuto, " auto")), cab);
  dial.id = "nc-glu"; adhR.id = "nc-adh"; alR.id = "nc-ald";

  const tabs = el("div", { class: "nc-tabs", role: "tablist" });
  const showSel = sel([...Object.entries(SPECIES), ["tracer", "Intake tracer (drug or marker)"]], show, v => { show = v; draw(); });
  const cv = el("canvas", { width: 1200, height: compact ? 560 : 640, class: "nc-canvas", "aria-label": "Nephron chart" }), table = el("div", { class: "nc-table" });
  for (const [k, t] of [["1d", "1D profile"], ["2d", "2D nephron"], ["table", "Values"]]) tabs.append(el("button", { type: "button", role: "tab", "data-v": k, onclick: () => { view = k; draw(); } }, t));
  views.append(el("div", { class: "nc-bar" }, tabs, field("Show", showSel, "nc-show")), cv, table);
  cv.onclick = e => { if (view !== "2d" || !cv._hits) return; const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * cv.width / r.width, y = (e.clientY - r.top) * cv.height / r.height;
    const h = cv._hits.find(h => Math.hypot(h.x - x, h.y - y) < 60); if (h && onBook) onBook(h.id); };

  function series() {
    if (show === "tracer") { if (!R.tracer) return null; return { label: `${R.tracer.name} (${R.tracer.unit})`, conc: R.tracer.conc, frac: R.tracer.frac.map(f => f * 100), plasma: R.tracer.plasma * (R.tracer.id === "ethanol" ? 1 : 1), unit: R.tracer.unit }; }
    if (show === "osm") return { label: "Osmolality (mOsm/kg)", conc: R.osm, frac: null, plasma: R.posm, unit: "mOsm/kg" };
    if (show === "flow") return { label: "Water flow (mL/min, both kidneys)", conc: R.flow, frac: R.flow.map(f => f / R.flow[0] * 100), plasma: null, unit: "mL/min" };
    const g = show === "glucose", c = R.conc[show].map(v => g ? v * 18 : v), pl = g ? R.plasma.glucose * 18 : R.plasma[show];
    return { label: `${SPECIES[show]} (${g ? "mg/dL" : "mM"})`, conc: c, frac: R.frac[show]?.map(f => f * 100), plasma: pl, unit: g ? "mg/dL" : "mM" };
  }
  function draw1D(g, W, H) {
    const s = series(); if (!s) { g.fillStyle = "#aaa"; g.font = "28px Georgia"; g.fillText("Choose a drug or marker in the intake hopper to trace it.", 40, 80); return; }
    const L = 90, Rm = 90, T = 70, B = 110, X = i => L + i / 9 * (W - L - Rm), max = Math.max(...s.conc, s.plasma || 0) * 1.12 || 1, Y = v => H - B - v / max * (H - T - B);
    g.strokeStyle = "#2a2a2e"; g.lineWidth = 1; g.font = "20px Georgia"; g.fillStyle = "#888";
    for (let k = 0; k <= 4; k++) { const v = max * k / 4, y = Y(v); g.beginPath(); g.moveTo(L, y); g.lineTo(W - Rm, y); g.stroke(); g.fillText(fmt(v, v < 10 ? 1 : 0), 10, y + 6); }
    POINTS.forEach((p, i) => { g.save(); g.translate(X(i), H - B + 20); g.rotate(-0.45); g.fillStyle = "#bbb"; g.fillText(p.short, -30, 20); g.restore(); });
    if (s.plasma) { g.setLineDash([8, 8]); g.strokeStyle = "#777"; g.beginPath(); g.moveTo(L, Y(s.plasma)); g.lineTo(W - Rm, Y(s.plasma)); g.stroke(); g.setLineDash([]); g.fillStyle = "#999"; g.fillText("plasma", W - Rm + 6, Y(s.plasma) + 6); }
    if (s.frac) { const fm = Math.max(100, ...s.frac); g.strokeStyle = "#9ec9ff"; g.lineWidth = 3; g.setLineDash([3, 6]); g.beginPath(); s.frac.forEach((f, i) => { const y = H - B - f / fm * (H - T - B); i ? g.lineTo(X(i), y) : g.moveTo(X(i), y); }); g.stroke(); g.setLineDash([]);
      g.fillStyle = "#9ec9ff"; g.fillText(`dotted: % of filtered amount still in the tube (right axis, max ${Math.round(fm)}%)`, L, H - 18); }
    g.strokeStyle = "#ffb347"; g.lineWidth = 5; g.beginPath(); s.conc.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))); g.stroke();
    g.fillStyle = "#ffb347"; s.conc.forEach((v, i) => { g.beginPath(); g.arc(X(i), Y(v), 7, 0, 7); g.fill(); g.fillText(fmt(v, v < 10 ? 2 : 0), X(i) - 18, Y(v) - 14); });
    g.fillStyle = "#eee"; g.font = "26px Poppins, sans-serif"; g.fillText(s.label + " along the nephron", L, 40);
  }
  function draw2D(g, W, H) {   // cortex / outer medulla / inner medulla with the live gradient; tube width = flow, colour = osmolality
    const top = 60, bot = H - 40, Dy = d => top + d * (bot - top), zones = [[0, 0.32, "Cortex"], [0.32, 0.62, "Outer medulla"], [0.62, 1, "Inner medulla"]];
    for (let y = top; y < bot; y += 4) { const d = (y - top) / (bot - top), o = d < 0.32 ? R.posm : R.posm + (R.G - R.posm) * ((d - 0.32) / 0.68); g.fillStyle = osmColor(o).replace("%)", "% / 0.22)").replace("hsl(", "hsl("); g.fillRect(0, y, W, 4); }
    g.font = "20px Georgia"; zones.forEach(([a, , n]) => { g.fillStyle = "#bbb"; g.fillText(n, 12, Dy(a) + 26); g.strokeStyle = "#ffffff22"; g.beginPath(); g.moveTo(0, Dy(a)); g.lineTo(W, Dy(a)); g.stroke(); });
    g.fillStyle = "#ddd"; g.fillText(`interstitium: ${Math.round(R.posm)} → ${Math.round(R.G)} mOsm/kg at the papilla`, W - 520, bot + 28);
    // centreline control points for the 10 points (x, depth)
    const P = [[240, 0.08], [380, 0.16], [450, 0.33], [470, 0.95], [560, 0.62], [600, 0.2], [700, 0.12], [860, 0.3], [860, 0.62], [860, 0.98]].map(([x, d]) => [x * W / 1200, Dy(d)]);
    const glom = [180 * W / 1200, Dy(0.08)]; g.fillStyle = "#e05a5a"; g.beginPath(); g.arc(...glom, 34, 0, 7); g.fill(); g.strokeStyle = "#ffffffaa"; g.lineWidth = 3; g.beginPath(); g.arc(...glom, 46, -1.2, 4.6); g.stroke();
    g.fillStyle = "#fff"; g.font = "18px Georgia"; g.fillText("glomerulus", glom[0] - 50, glom[1] - 56);
    const segs = [[glom, P[0]], ...P.slice(0, -1).map((p, i) => [p, P[i + 1]])], hits = [];
    segs.forEach(([a, b], i) => { const fl = R.flow[Math.max(0, i - 1)], w = 6 + 22 * Math.sqrt(fl / R.flow[0]); const o = R.osm[Math.max(0, i - 1)];
      g.strokeStyle = osmColor(o); g.lineWidth = w; g.lineCap = "round"; g.beginPath(); g.moveTo(...a); if (i === 1) { g.bezierCurveTo(a[0] + 60, a[1] - 60, b[0] - 80, b[1] + 60, ...b); } else g.lineTo(...b); g.stroke();
      const seg = SEGMENTS[i], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; hits.push({ x: mx, y: my, id: seg.id });
      const re = R.reab[i - 1]; if (re) { const na = Math.max(0, re.na), wa = Math.max(0, re.water);
        if (na > 0.004) arrow(g, mx, my, -1, na, "#ffd34d", `Na⁺ ${Math.round(na * 100)}%`); if (wa > 0.004) arrow(g, mx, my, 1, wa, "#5ab0ff", `H₂O ${Math.round(wa * 100)}%`);
        if (re.k < -0.005) arrow(g, mx + 20, my + 30, 0, -re.k, "#c79bff", `K⁺ secreted`); }
      if (seg.drugs) for (const d of seg.drugs) if (R.drugs.includes(d)) { g.strokeStyle = "#ff5a5a"; g.lineWidth = 5; g.beginPath(); g.moveTo(mx - 16, my - 16); g.lineTo(mx + 16, my + 16); g.moveTo(mx + 16, my - 16); g.lineTo(mx - 16, my + 16); g.stroke(); g.fillStyle = "#ff8a8a"; g.font = "18px Georgia"; g.fillText(d, mx + 20, my - 18); }
      g.fillStyle = "#eee"; g.font = "17px Raleway, sans-serif"; g.fillText(SHORT[seg.id], mx + 26, my + (i === 4 ? -10 : 6)); });
    POINTS.forEach((p, i) => { const [x, y] = P[i]; g.fillStyle = "#000c"; g.fillRect(x + 12, y - 30, 120, 22); g.fillStyle = "#fff"; g.font = "16px Georgia"; g.fillText(`${Math.round(R.osm[i])} mOsm · ${fmt(R.flow[i])}`, x + 14, y - 14); });
    g.fillStyle = "#fff"; g.font = "24px Poppins, sans-serif"; g.fillText("Tap a segment to read about it · tube width = flow, colour = osmolality", 20, 34);
    cv._hits = hits;
  }
  function arrow(g, x, y, dir, frac, col, txt) { const len = 18 + 120 * Math.sqrt(frac), a = dir < 0 ? Math.PI : dir > 0 ? 0 : Math.PI / 2; const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke(); g.beginPath(); g.arc(ex, ey, 5, 0, 7); g.fill(); g.font = "16px Georgia"; g.fillText(txt, ex + (dir < 0 ? -100 : 8), ey - 8); }
  function drawTable() {
    const s = series(); const rows = POINTS.map((p, i) => el("tr", {}, el("th", { scope: "row" }, p.name), el("td", {}, fmt(R.flow[i])), el("td", {}, fmt(R.osm[i], 0)), el("td", {}, fmt(R.conc.na[i])), el("td", {}, fmt(R.conc.k[i], 2)), el("td", {}, fmt(R.conc.glucose[i] * 18, 0)), el("td", {}, fmt(R.conc.urea[i])), el("td", {}, s && show === "tracer" ? fmt(s.conc[i], 2) : "")));
    table.replaceChildren(el("table", {}, el("caption", {}, "Values at the end of each segment (both kidneys; concentrations in the tubular fluid)"),
      el("thead", {}, el("tr", {}, ...["Point", "Flow mL/min", "mOsm/kg", "Na⁺ mM", "K⁺ mM", "Glucose mg/dL", "Urea mM", R.tracer ? R.tracer.name : "Tracer"].map(h => el("th", { scope: "col" }, h)))), el("tbody", {}, rows)));
  }
  function draw() {
    tabs.querySelectorAll("button").forEach(b => b.setAttribute("aria-selected", b.dataset.v === view));
    cv.hidden = view === "table"; table.hidden = view !== "table";
    if (view === "table") drawTable(); else { const g = cv.getContext("2d"); g.clearRect(0, 0, cv.width, cv.height); (view === "1d" ? draw1D : draw2D)(g, cv.width, cv.height); }
    const u = R.urine;
    out.replaceChildren(
      el("div", { class: "nc-gauge" }, el("b", {}, `Urine ${fmt(R.flow[9], 2)} mL/min`), ` (≈ ${fmt(u.litresPerDay, 1)} L/day if sustained)`, el("span", { style: `--v:${Math.min(1, u.litresPerDay / 20)}` })),
      el("p", {}, `${Math.round(u.osm)} mOsm/kg · Na⁺ ${Math.round(u.naPerDay)} mmol/day (FE ${(u.feNa * 100).toFixed(2)}%) · K⁺ ${Math.round(u.kPerDay)} mmol/day (FE ${(u.feK * 100).toFixed(0)}%) · glucose ${fmt(u.glucoseGPerDay, 1)} g/day · urea FE ${(u.feUrea * 100).toFixed(0)}%`),
      el("p", { class: "nc-dim" }, `GFR ${Math.round(R.gfr)} mL/min · ADH ${Math.round(R.adh * 100)}% · aldosterone ${Math.round(R.aldo * 100)}% · papillary gradient ${Math.round(R.G)} mOsm/kg` + (R.tracer ? ` · ${R.tracer.name} clearance ${Math.round(R.tracer.clearance)} mL/min` : "")),
      ...(R.tracer ? [el("p", { class: "nc-note" }, R.tracer.note)] : []), ...R.notes.map(n => el("p", { class: "nc-note" }, n)));
  }
  function run() { R = simulate(S); adhOut.textContent = S.adh == null ? `auto ${Math.round(R.adh * 100)}%` : `${Math.round(S.adh * 100)}%`; alOut.textContent = S.aldo == null ? `auto ${Math.round(R.aldo * 100)}%` : `${Math.round(S.aldo * 100)}%`; draw(); onChange?.(R, S); }
  run();
  return { get result() { return R; }, get state() { return S; }, set(patch) { Object.assign(S, patch); run(); }, focus(id) { root.querySelector(`#${id}`)?.focus(); }, view(v) { view = v; draw(); }, book: NEPHRON_BOOK };
}

export const CONSOLE_CSS = `
.nc{display:grid;grid-template-columns:minmax(220px,280px) 1fr;grid-template-rows:auto auto;gap:12px 18px;font:15px/1.45 "Times New Roman",serif;color:#f2f2f2}
.nc-ctl{grid-row:1/3;display:flex;flex-direction:column;gap:10px}
.nc label{display:flex;flex-direction:column;gap:3px;color:#a8a8a8;font:13px Raleway,sans-serif}
.nc-valve{display:flex;align-items:end;gap:8px}.nc-valve label:first-child{flex:1}.nc-valve label:last-child{flex-direction:row;align-items:center;gap:4px}
.nc select,.nc input[type=range]{width:100%}.nc select{background:#111;color:#fff;border:1px solid #444;padding:5px;font:14px "Times New Roman",serif}
.nc output{color:#fff}.nc fieldset{border:1px solid #333;padding:6px 8px;margin:0}.nc legend{color:#a8a8a8;font:13px Raleway,sans-serif}
.nc-drugs label{flex-direction:row;align-items:center;gap:6px;color:#ddd;font:14px "Times New Roman",serif;margin:3px 0}
.nc-bar{display:flex;justify-content:space-between;align-items:end;gap:10px;flex-wrap:wrap;margin-bottom:6px}.nc-bar label{min-width:200px}
.nc-tabs{display:flex;gap:4px}.nc-tabs button{background:#16171b;color:#bbb;border:1px solid #3a3b40;padding:6px 12px;font:13px Raleway,sans-serif;cursor:pointer}
.nc-tabs button[aria-selected=true]{color:#000;background:#b9e3e6;border-color:#b9e3e6}
.nc-canvas{width:100%;height:auto;background:#07080a;border:1px solid #222;cursor:pointer}
.nc-table{overflow-x:auto}.nc-table table{border-collapse:collapse;font-size:14px;min-width:640px;font-variant-numeric:tabular-nums}.nc-table caption{text-align:left;color:#999;padding:4px 0}
.nc-table th,.nc-table td{border:1px solid #2a2a2a;padding:5px 8px;text-align:right}.nc-table th[scope=row]{text-align:left;font-weight:400}
.nc-out p{margin:4px 0}.nc-dim{color:#999}.nc-note{color:#e6d9a8;border-left:2px solid #b9e3e6;padding-left:8px}
.nc-gauge{display:flex;align-items:center;gap:8px}.nc-gauge span{flex:1;height:8px;background:linear-gradient(90deg,#e8d77a calc(var(--v)*100%),#222 0)}
@media (max-width:760px){.nc{grid-template-columns:1fr}.nc-ctl{grid-row:auto}}`;
