// Calibration tests for models/nephron/model.js. Run: node _build/nephron/tests.mjs
// Each check states the physiological target and where it comes from.
import { simulate } from "../../models/nephron/model.js";

let fails = 0; const rows = [];
const check = (name, v, lo, hi, src) => { const ok = v >= lo && v <= hi; if (!ok) fails++; rows.push(`${ok ? "ok  " : "FAIL"} ${name}: ${+v.toFixed(3)} (target ${lo}–${hi}; ${src})`); };
const pct = x => x * 100;

const b = simulate();
check("baseline urine volume, L/day", b.urine.litresPerDay, 1.0, 2.0, "typical adult 1–2 L/day");
check("baseline urine osmolality", b.urine.osm, 400, 800, "typical 500–800 mOsm/kg");
check("baseline FE Na %", pct(b.urine.feNa), 0.3, 1.0, "FE Na < 1%; Layton 2019 ≈ 0.3%");
check("baseline Na excretion mmol/day", b.urine.naPerDay, 100, 220, "matches usual salt intake");
check("baseline FE K %", pct(b.urine.feK), 6, 16, "Layton 2019: 11% of filtered K⁺");
check("baseline FE urea %", pct(b.urine.feUrea), 35, 60, "normal FE urea > 35%");
check("baseline FE glucose %", pct(b.urine.feGlucose), 0, 0.3, "glucose fully reabsorbed at 90 mg/dL");
check("baseline FE HCO3 %", pct(b.urine.feHCO3), 0, 1, "bicarbonate nearly all reclaimed");
check("proximal Na reabsorption %", pct(1 - b.frac.na[2]), 62, 72, "textbook 65–67%; Layton 2019 72%");
check("loop Na reabsorption %", pct(b.frac.na[2] - b.frac.na[5]), 20, 30, "textbook ≈ 25%");
check("distal (DCT) Na reabsorption %", pct(b.frac.na[5] - b.frac.na[6]), 3, 8, "textbook ≈ 5%");
check("collecting duct Na reabsorption %", pct(b.frac.na[6] - b.frac.na[9]), 1, 4, "textbook 2–3%");
check("proximal water reabsorption %", pct(1 - b.flow[2] / b.flow[0]), 62, 72, "iso-osmotic, ≈ 2/3");
check("fluid leaving thick limb, mOsm/kg", b.osm[5], 70, 180, "≈ 100 mOsm/kg (dilute)");
check("glucose split SGLT2 share %", pct(1 - b.frac.glucose[1]), 85, 95, "Layton 2019: ≈ 90% SGLT2, 10% SGLT1");
for (let i = 1; i < 10; i++) if (b.flow[i] > b.flow[i - 1] + 1e-9) { fails++; rows.push(`FAIL water flow rises between points ${i - 1} and ${i}`); }

const w = simulate({ hydration: "water" });
check("water load: urine L/day", w.urine.litresPerDay, 6, 20, "maximal water diuresis up to ~15–20 L/day");
check("water load: urine osmolality", w.urine.osm, 50, 120, "minimum ≈ 50 mOsm/kg");
const d = simulate({ hydration: "dehydrated" });
check("dehydration: urine L/day", d.urine.litresPerDay, 0.4, 1.0, "obligatory minimum ≈ 0.5 L/day");
check("dehydration: urine osmolality", d.urine.osm, 1000, 1250, "maximum ≈ 1200 mOsm/kg");
check("dehydration: FE urea %", pct(d.urine.feUrea), 15, 35, "FE urea < 35% when ADH is high (prerenal)");

const f = simulate({ drugs: ["furosemide"] });
check("furosemide FE Na %", pct(f.urine.feNa), 14, 25, "loop diuretics: up to 20–25% (Brater)");
check("furosemide urine osm", f.urine.osm, 200, 420, "gradient collapses: urine near plasma osmolality");
check("furosemide FE K % rises", pct(f.urine.feK), 18, 60, "more distal Na and flow → K⁺ wasting");
const t = simulate({ drugs: ["thiazide"] });
check("thiazide FE Na %", pct(t.urine.feNa), 3.5, 8, "thiazides: 5–8% (Brater)");
const am = simulate({ drugs: ["amiloride"] });
check("amiloride FE Na %", pct(am.urine.feNa), 1.2, 3.5, "K⁺-sparing: 2–3% (Brater)");
check("amiloride FE K % falls below half of baseline", am.urine.feK / b.urine.feK, 0, 0.5, "ENaC block removes K⁺ secretion");
const az = simulate({ drugs: ["acetazolamide"] });
check("acetazolamide FE Na %", pct(az.urine.feNa), 2, 7, "weak natriuretic: distal segments compensate");
check("acetazolamide FE HCO3 %", pct(az.urine.feHCO3), 15, 40, "bicarbonaturia");
const sg = simulate({ drugs: ["sglt2i"] });
check("SGLT2 inhibitor FE glucose % (euglycaemia)", pct(sg.urine.feGlucose), 40, 60, "Layton 2019: 54%");
check("SGLT2 inhibitor Na excretion change %", pct(sg.urine.naPerDay / b.urine.naPerDay - 1), 20, 80, "Layton 2019: +46%");
check("SGLT2 inhibitor urine volume change %", pct(sg.urine.litresPerDay / b.urine.litresPerDay - 1), 20, 200, "Layton 2019: +144% (osmotic diuresis)");

for (const [g, lo, hi, src] of [[150, 0, 0.5, "below the threshold"], [200, 0.3, 8, "threshold ≈ 180–200 mg/dL: spilling begins"], [400, 20, 60, "well above Tm"]]) {
  const r = simulate({ glucose: g }); check(`FE glucose % at ${g} mg/dL`, pct(r.urine.feGlucose), lo, hi, src); }
const tm = simulate({ glucose: 1000 }); check("maximal glucose reabsorption mg/min (Tm)", tm.glucoseFiltered * (1 - tm.urine.feGlucose), 300, 400, "Tm ≈ 300–375 mg/min");

const inul = simulate({ intake: "inulin" }); check("inulin clearance / GFR", inul.tracer.clearance / inul.gfr, 0.99, 1.01, "inulin clearance = GFR");
check("inulin TF/P at end of PCT", inul.tracer.conc[2] / inul.tracer.plasma, 2.6, 3.6, "≈ 3 when 2/3 of water is reabsorbed");
const cr = simulate({ intake: "creatinine" }); check("creatinine clearance / GFR", cr.tracer.clearance / cr.gfr, 1.1, 1.25, "secretion adds 10–20%");
const pah = simulate({ intake: "pah" }); check("PAH clearance mL/min", pah.tracer.clearance, 550, 650, "effective renal plasma flow ≈ 625 mL/min");
const pen = simulate({ intake: "penicillin" }), penp = simulate({ intake: "penprob" });
check("penicillin clearance > GFR ×3", pen.tracer.clearance / pen.gfr, 3, 6, "secretion dominates");
check("probenecid cuts penicillin clearance to under half", penp.tracer.clearance / pen.tracer.clearance, 0, 0.5, "OAT competition");
const li = simulate({ intake: "lithium" }), lit = simulate({ intake: "lithium", drugs: ["thiazide"] });
check("lithium FE %", pct(li.tracer.fe), 15, 30, "≈ 75% proximal reabsorption");
check("thiazide lowers lithium excretion", lit.tracer.fe / li.tracer.fe, 0, 0.9, "thiazides raise lithium levels");
const et = simulate({ intake: "alcohol" });
check("ethanol excreted unchanged % of filtered", pct(et.tracer.fe), 0, 6, "small fraction leaves in urine");
check("ethanol raises urine volume ×", et.urine.litresPerDay / b.urine.litresPerDay, 1.3, 4, "ADH suppression");

for (const r of [b, w, d, f, t, am, az, sg]) for (const k of ["na", "k", "urea", "glucose", "hco3"]) if (r.amounts[k].some(v => v < -1e-12 || !isFinite(v))) { fails++; rows.push(`FAIL negative or invalid ${k}`); }
console.log(rows.join("\n")); console.log(fails ? `\n${fails} FAILED` : "\nall passed"); process.exit(fails ? 1 : 0);
