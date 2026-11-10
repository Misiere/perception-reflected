// Nephron Park physiology engine: a calibrated segment model of one representative human nephron population (both kidneys).
// Mass balance for water, Na⁺, K⁺, Cl⁻, HCO₃⁻, glucose, urea and tracer drugs along 10 points, driven by GFR, ADH, aldosterone,
// plasma composition and drugs. Fractions are textbook values (proximal ≈ 67% of Na⁺, loop ≈ 25%, distal ≈ 5%, collecting duct ≈ 2–3%);
// load-dependent distal reabsorption gives diuretic effects near their published maxima, and glucose handling uses SGLT2 then SGLT1
// with splay. Checked by tests.mjs against textbook ranges and the Layton & Layton (2019) human nephron model. Teaching model.

export const POINTS = [
  { id: "bowman", name: "Bowman's space (filtrate)", short: "Bowman", zone: "cortex", depth: 0.05 },
  { id: "s12", name: "End of proximal convoluted tubule (S1–S2)", short: "PCT", zone: "cortex", depth: 0.18 },
  { id: "s3", name: "End of proximal straight tubule (S3)", short: "S3", zone: "outer medulla", depth: 0.38 },
  { id: "tip", name: "Bend of the loop of Henle", short: "Loop bend", zone: "inner medulla", depth: 0.95 },
  { id: "atl", name: "End of ascending thin limb", short: "ATL", zone: "inner/outer medulla", depth: 0.6 },
  { id: "tal", name: "End of thick ascending limb (macula densa)", short: "TAL", zone: "cortex", depth: 0.2 },
  { id: "dct", name: "End of distal convoluted tubule", short: "DCT", zone: "cortex", depth: 0.15 },
  { id: "ccd", name: "End of cortical collecting duct", short: "CCD", zone: "cortex", depth: 0.3 },
  { id: "omcd", name: "End of outer medullary collecting duct", short: "OMCD", zone: "outer medulla", depth: 0.6 },
  { id: "urine", name: "Urine (end of inner medullary collecting duct)", short: "Urine", zone: "papilla", depth: 1 },
];
// segments lie between consecutive points; transporters and drug targets are what the 2D/3D views label
export const SEGMENTS = [
  { id: "glom", from: -1, to: 0, name: "Glomerulus", does: "filters plasma", carriers: ["glomerular filtration barrier"] },
  { id: "pct", from: 0, to: 1, name: "Proximal convoluted tubule", does: "bulk reabsorption, iso-osmotic", carriers: ["NHE3", "SGLT2", "Na⁺/K⁺-ATPase", "AQP1", "carbonic anhydrase"], drugs: ["acetazolamide", "sglt2i"] },
  { id: "pst", from: 1, to: 2, name: "Proximal straight tubule (S3)", does: "remaining glucose; drug secretion", carriers: ["SGLT1", "OAT1/OAT3", "OCT2"], drugs: ["probenecid"] },
  { id: "dtl", from: 2, to: 3, name: "Descending thin limb", does: "water leaves into the salty medulla", carriers: ["AQP1", "UT-A2 (urea in)"] },
  { id: "atl", from: 3, to: 4, name: "Ascending thin limb", does: "NaCl leaves passively; no water", carriers: ["ClC-K1"] },
  { id: "tal", from: 4, to: 5, name: "Thick ascending limb", does: "pumps NaCl without water: the diluting segment", carriers: ["NKCC2", "ROMK", "Na⁺/K⁺-ATPase", "paracellular Ca²⁺/Mg²⁺"], drugs: ["furosemide"] },
  { id: "dct", from: 5, to: 6, name: "Distal convoluted tubule", does: "fine-tunes NaCl and Ca²⁺", carriers: ["NCC", "TRPV5"], drugs: ["thiazide"] },
  { id: "ccd", from: 6, to: 7, name: "Connecting tubule and cortical collecting duct", does: "aldosterone: Na⁺ in, K⁺ out; ADH: water", carriers: ["ENaC", "ROMK", "AQP2", "H⁺-ATPase"], drugs: ["amiloride", "spironolactone"] },
  { id: "omcd", from: 7, to: 8, name: "Outer medullary collecting duct", does: "water follows the gradient (ADH); acid secretion", carriers: ["AQP2", "H⁺-ATPase", "H⁺/K⁺-ATPase"] },
  { id: "imcd", from: 8, to: 9, name: "Inner medullary collecting duct", does: "urea and water reabsorption (ADH)", carriers: ["AQP2", "UT-A1/UT-A3"] },
];
export const DRUGS = {
  furosemide: { name: "Furosemide (loop diuretic)", target: "NKCC2, thick ascending limb" },
  thiazide: { name: "Hydrochlorothiazide (thiazide)", target: "NCC, distal convoluted tubule" },
  amiloride: { name: "Amiloride (K⁺-sparing)", target: "ENaC, collecting duct" },
  spironolactone: { name: "Spironolactone (aldosterone blocker)", target: "mineralocorticoid receptor, collecting duct" },
  acetazolamide: { name: "Acetazolamide", target: "carbonic anhydrase, proximal tubule" },
  sglt2i: { name: "SGLT2 inhibitor (e.g. empagliflozin)", target: "SGLT2, proximal tubule S1–S2" },
  probenecid: { name: "Probenecid", target: "OAT1/OAT3 organic anion secretion" },
};
// tracers: fu = free (filterable) fraction; pct/s3/loop/distal = fraction of the amount arriving that is reabsorbed there; sec = secretion
export const TRACERS = {
  inulin: { name: "Inulin (measures GFR)", unit: "mg/dL", plasma: 20, fu: 1, note: "Filtered and neither reabsorbed nor secreted, so its clearance equals GFR and its tubular concentration shows how much water has been removed." },
  creatinine: { name: "Creatinine", unit: "mg/dL", plasma: 1.0, fu: 1, sec: 0.15, note: "Filtered plus a small proximal secretion, so creatinine clearance slightly overestimates GFR." },
  pah: { name: "PAH (measures renal plasma flow)", unit: "mg/dL", plasma: 2, fu: 0.83, oat: 0.9, note: "Secreted so efficiently by OAT1/OAT3 that about 90% is removed in one pass; its clearance estimates renal plasma flow." },
  penicillin: { name: "Penicillin G", unit: "mg/L", plasma: 10, fu: 0.4, oat: 0.75, note: "About 60% protein-bound, so little is filtered, but proximal OAT secretion clears it fast; probenecid competes for OAT and raises blood levels." },
  lithium: { name: "Lithium", unit: "mM", plasma: 0.8, fu: 1, pct: 0.75, loop: 0.05, note: "Reabsorbed alongside sodium, about 75% in the proximal tubule. Thiazides and dehydration raise proximal reabsorption, so lithium levels climb." },
  ethanol: { name: "Ethanol", unit: "mg/dL", plasma: 80, fu: 1, water: true, note: "Small and freely diffusible, it follows water and stays near the plasma level in tubular fluid; under 2% leaves unchanged in urine. It suppresses ADH, which causes the diuresis." },
};
export const INTAKES = {   // the hopper: what was consumed sets the scenario and the tracer
  none: { name: "Nothing (baseline)" }, water: { name: "1 L of water", hydration: "water" }, salty: { name: "Salty meal", salt: "high", show: "na" },
  sugary: { name: "Sugary drink (glucose ≈ 160 mg/dL)", glucose: 160, show: "glucose" }, protein: { name: "High-protein meal", protein: true, show: "urea" },
  alcohol: { name: "Alcohol (≈ 0.08% blood alcohol)", tracer: "ethanol" }, penicillin: { name: "Penicillin G", tracer: "penicillin" },
  penprob: { name: "Penicillin G with probenecid", tracer: "penicillin", drugs: ["probenecid"] }, lithium: { name: "Lithium", tracer: "lithium" },
  inulin: { name: "Inulin infusion (GFR test)", tracer: "inulin" }, pah: { name: "PAH infusion (plasma-flow test)", tracer: "pah" }, creatinine: { name: "Creatinine (everyday GFR marker)", tracer: "creatinine" },
};
export const SPECIES = { na: "Na⁺", k: "K⁺", cl: "Cl⁻", hco3: "HCO₃⁻", glucose: "Glucose", urea: "Urea", osm: "Osmolality", flow: "Water flow" };

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
// saturable transport with splay: smooth minimum of load F and capacity T (non-rectangular hyperbola, curvature θ)
export const sat = (F, T, th = 0.985) => F <= 0 || T <= 0 ? 0 : ((F + T) - Math.sqrt((F + T) ** 2 - 4 * th * F * T)) / (2 * th);

export function defaults() { return { hydration: "normal", salt: "normal", glucose: 90, adh: null, aldo: null, drugs: [], intake: "none", tracer: null }; }

export function simulate(input = {}) {
  const S = { ...defaults(), ...input }; const intake = INTAKES[S.intake] || INTAKES.none;
  const hyd = intake.hydration || S.hydration, salt = intake.salt || S.salt, drugs = new Set([...(S.drugs || []), ...(intake.drugs || [])]);
  const tracerId = S.tracer || intake.tracer || null, tracer = tracerId ? TRACERS[tracerId] : null;
  const glucose = intake.glucose ?? S.glucose;
  const H = { dehydrated: { posm: 300, na: 145, adh: 0.95, aldo: 0.25, gfr: 110 }, normal: { posm: 288, na: 140, adh: 0.45, aldo: 0, gfr: 125 }, water: { posm: 280, na: 136, adh: 0.03, aldo: -0.05, gfr: 125 } }[hyd];
  let adh = S.adh ?? H.adh; if (tracerId === "ethanol") adh *= 0.35;   // ethanol suppresses vasopressin release
  adh = clamp(adh);
  let aldo = S.aldo ?? clamp({ low: 0.85, normal: 0.45, high: 0.1 }[salt] + H.aldo);
  if (drugs.has("furosemide") || drugs.has("thiazide")) aldo = S.aldo ?? clamp(aldo + 0.15);   // volume loss raises aldosterone
  const aldoEff = drugs.has("spironolactone") ? aldo * 0.15 : aldo;
  const gfr = H.gfr * (intake.protein ? 1.12 : 1) * (drugs.has("sglt2i") ? 0.97 : 1);   // protein raises GFR; SGLT2 inhibition lowers it via TGF (Layton 2019: −3%)
  const P = { na: H.na, k: 4.2, cl: H.na - 36, hco3: 24, urea: (hyd === "dehydrated" ? 7 : 5) * (intake.protein ? 1.5 : 1), glucose: glucose / 18 };   // mM
  const posm = H.posm, gfrL = gfr / 1000;   // L/min
  const F = k => P[k] * gfrL;   // filtered loads, mmol/min

  // ---- glucose: SGLT2 in S1–S2 then SGLT1 in S3 (mg/min); Tm ≈ 375 mg/min in total ----
  const Fg = glucose * gfr / 100;   // mg/min
  const R2 = sat(0.9 * Fg, 330 * (drugs.has("sglt2i") ? 0.03 : 1)), R1 = sat(Fg - R2, 52, 0.97);
  const gExc = Math.max(0, Fg - R2 - R1), gFrac = Fg > 0 ? [1, 1 - R2 / Fg, gExc / Fg, gExc / Fg, gExc / Fg, gExc / Fg, gExc / Fg, gExc / Fg, gExc / Fg, gExc / Fg] : Array(10).fill(0);

  const osmDiur = Math.min(0.5, 1.5 * (gExc / 180) / (0.33 * (H.na * gfrL) * 2));   // unabsorbed glucose keeps water and dilutes luminal Na⁺ (osmotic diuresis)
  // ---- sodium (chloride follows) along the segments, as fractions of the filtered load ----
  const pctNa = 0.67 + (hyd === "dehydrated" ? 0.04 : 0) - (drugs.has("acetazolamide") ? 0.10 : 0) - (drugs.has("sglt2i") ? 0.045 : 0);
  const s12Na = pctNa * 0.9, s3Na = pctNa * 0.1;
  let left = 1 - pctNa; const atlNa = 0.03; left -= atlNa;
  const talCap = 0.26, talNa = (drugs.has("furosemide") ? 0.1 : 1) * Math.min(talCap, 0.75 * left) * (1 - osmDiur); left -= talNa;
  const dctNa = (drugs.has("thiazide") ? 0.1 : 1) * Math.min(0.07, 0.7 * left) * (1 - osmDiur); left -= dctNa;
  const cdCap = (drugs.has("amiloride") ? 0.1 : 1) * (0.008 + 0.035 * aldoEff), cdNa = Math.min(cdCap, 0.75 * left); left -= cdNa;
  const naFrac = [1, 1 - s12Na, 1 - pctNa, 1 - pctNa, 1 - pctNa - atlNa, 1 - pctNa - atlNa - talNa, 1 - pctNa - atlNa - talNa - dctNa];
  naFrac.push(naFrac[6] - cdNa * 0.7, naFrac[6] - cdNa * 0.9, left);
  const loopFn = talNa / 0.2325;   // thick-limb pumping relative to baseline sets the medullary gradient

  // ---- potassium ----
  const kAfterTal = 1 - 0.67 - (drugs.has("furosemide") ? 0.03 : 0.20);
  const distalFlowRel = Math.max(0.3, (naFrac[6]) / 0.024);   // distal Na/flow delivery relative to baseline
  const kSec = 0.065 * (0.3 + 1.4 * aldoEff) * Math.sqrt(distalFlowRel) * (drugs.has("amiloride") ? 0.1 : 1);
  const kUrine = kAfterTal * 0.35 + kSec;
  const kFrac = [1, 1 - 0.6, 1 - 0.67, 1 - 0.67, 1 - 0.67, kAfterTal, kAfterTal, kAfterTal * 0.6 + kSec * 0.8, kAfterTal * 0.45 + kSec, kUrine];

  // ---- bicarbonate ----
  const pctB = drugs.has("acetazolamide") ? 0.45 : 0.8, talB = 0.15; const bLeft = Math.max(0, 1 - pctB - talB); const distB = Math.min(bLeft, 0.1);
  const bFrac = [1, 1 - pctB * 0.85, 1 - pctB, 1 - pctB, 1 - pctB, bLeft, bLeft - distB * 0.4, bLeft - distB * 0.8, bLeft - distB * 0.95, bLeft - distB];

  // ---- urea: half reabsorbed proximally, recycled into the loop, reabsorbed in the inner medullary duct with ADH (UT-A) ----
  const recyc = 0.25 + 0.2 * adh, imcdU = 0.75 * Math.sqrt(adh);
  const uTip = 0.5 + recyc, uFrac = [1, 0.55, 0.5, uTip, uTip, uTip, uTip, uTip, uTip, uTip * (1 - imcdU)];

  // ---- other filtered osmoles (phosphate, sulphate, organic anions) reabsorbed mostly with sodium ----
  const otherP = Math.max(0, posm - 0.93 * 2 * (P.na + P.k) - P.urea - P.glucose), oFrac = naFrac.map((f, i) => i === 9 ? 0.03 : Math.max(0.03, f));

  // ---- osmoles and water ----
  const amt = (frac, k) => frac.map(f => Math.max(0, f) * F(k));
  const A = { na: amt(naFrac, "na"), k: amt(kFrac, "k"), hco3: amt(bFrac, "hco3"), urea: amt(uFrac, "urea"), glucose: amt(gFrac, "glucose") };
  A.cl = naFrac.map((f, i) => Math.max(0, f * F("na") - A.hco3[i] - (i ? 0 : 0)) * (P.cl / (P.na - P.hco3)));
  const osmoles = A.na.map((_, i) => 0.93 * 2 * (A.na[i] + A.k[i]) + A.urea[i] + A.glucose[i] + otherP * gfrL * oFrac[i]);
  const G = posm + 910 * clamp(loopFn, 0, 1.15) * (0.55 + 0.45 * adh);   // papillary interstitial osmolality
  const tipAvg = posm + (G - posm) * 0.35;   // most human loops are short, so the average bend sees ~1/3 of the full gradient
  const uosm = 50 + (G - 50) * Math.pow(adh, 0.8);
  const target = [posm, posm, posm, tipAvg, null, null, null, posm + (Math.min(posm, uosm) - posm) * 0, posm + (G - posm) * 0.5, uosm];
  const flow = [], osm = [];   // mL/min and mOsm/kg
  for (let i = 0; i < 10; i++) {
    const prev = i ? flow[i - 1] : Infinity, o = osmoles[i];
    let t = target[i];
    if (i === 7) { const c = o / prev * 1000; t = Math.max(c, c + (posm - c) * Math.pow(adh, 0.7)); }   // ADH (AQP2) lets cortical duct fluid approach plasma osmolality
    if (i === 8) { const c = o / prev * 1000; t = Math.max(c, c + ((posm + (G - posm) * 0.5) - c) * Math.pow(adh, 0.8)); }
    if (i === 9) t = uosm;
    let fl = t ? o / t * 1000 : prev;   // water flow implied by the osmolality the segment reaches
    if (fl > prev) fl = prev;           // no water secretion: the tube can only lose water
    flow.push(i === 0 ? gfr : fl); osm.push(o / flow[i] * 1000);
  }
  // ---- tracer drug or marker ----
  let tr = null;
  if (tracer) {
    const fu = tracer.fu, Fil = 1;   // fractions of the filtered tracer amount
    let a = [Fil];
    if (tracer.water) { const pts = flow.map(fl => fl / flow[0]); tr = { frac: pts, conc: pts.map(() => tracer.plasma) }; }
    else {
      const oat = (tracer.oat || 0) * (drugs.has("probenecid") ? 0.2 : 1);
      const rpf = 650 * (gfr / 125), deliveredPlasma = rpf - gfr;   // mL/min of plasma reaching peritubular capillaries
      const secreted = oat ? (oat * (rpf * 1) - gfr * fu * 1) / (gfr * fu) : 0;   // extra amount (per filtered) secreted in S3 so total extraction ≈ oat
      const pct = tracer.pct ? tracer.pct + (drugs.has("thiazide") || hyd === "dehydrated" ? 0.05 : 0) - (drugs.has("acetazolamide") ? 0.08 : 0) : 0;
      a = [1, 1 - pct * 0.9, 1 - pct + Math.max(0, secreted) + (tracer.sec || 0)];
      const loopR = tracer.loop || 0; a.push(a[2], a[2] * (1 - loopR / 2), a[2] * (1 - loopR), a[2] * (1 - loopR), a[2] * (1 - loopR), a[2] * (1 - loopR), a[2] * (1 - loopR));
      void deliveredPlasma;
      tr = { frac: a, conc: a.map((f, i) => tracer.plasma * fu * f * flow[0] / flow[i]) };
    }
    const exc = tr.frac[9] * tracer.plasma * fu * gfr;   // (unit × mL/min)
    tr.clearance = exc / tracer.plasma; tr.fe = tr.frac[9] * fu; tr.id = tracerId; tr.name = tracer.name; tr.unit = tracer.unit; tr.note = tracer.note; tr.plasma = tracer.plasma;
  }

  // ---- outputs ----
  const conc = {}; for (const k of ["na", "k", "cl", "hco3", "urea", "glucose"]) conc[k] = A[k].map((m, i) => m / flow[i] * 1000);
  const perDay = x => x * 1440;
  const urine = {
    litresPerDay: flow[9] * 1.44, osm: osm[9], naPerDay: perDay(A.na[9]), kPerDay: perDay(A.k[9]), ureaPerDay: perDay(A.urea[9]), glucoseGPerDay: gExc * 1.44,
    feNa: naFrac[9], feK: kFrac[9], feUrea: uFrac[9], feGlucose: Fg ? gExc / Fg : 0, feHCO3: bFrac[9], osmPerDay: perDay(osmoles[9]),
  };
  const reab = SEGMENTS.slice(1).map(s => ({ id: s.id, na: (naFrac[s.from] - naFrac[s.to]), water: (flow[s.from] - flow[s.to]) / flow[0], k: (kFrac[s.from] - kFrac[s.to]), glucose: (gFrac[s.from] - gFrac[s.to]), urea: (uFrac[s.from] - uFrac[s.to]) }));
  const notes = [];
  if (urine.feGlucose > 0.01) notes.push(`Glucose in the urine: ${Math.round(urine.feGlucose * 100)}% of filtered glucose escapes (${urine.glucoseGPerDay.toFixed(0)} g/day), pulling water with it.`);
  if (urine.feK > 0.2) notes.push("High potassium loss: more sodium and flow reach the collecting duct, where aldosterone swaps Na⁺ for K⁺. Risk of low blood potassium.");
  if (drugs.has("amiloride") || (drugs.has("spironolactone") && aldo > 0.3)) notes.push("Potassium-sparing: blocking ENaC or aldosterone removes the drive for K⁺ secretion. Risk of high blood potassium.");
  if (urine.osm < 150) notes.push("Dilute urine: with little ADH the collecting duct stays watertight and the dilute fluid from the thick limb is excreted.");
  if (urine.osm > 900) notes.push("Concentrated urine: ADH opens aquaporin-2 so the collecting duct equilibrates with the salty, urea-rich medulla.");
  if (drugs.has("furosemide")) notes.push("Loop diuretic: blocking NKCC2 stops the countercurrent multiplier, so the medullary gradient collapses and urine cannot be concentrated or diluted well.");
  if (drugs.has("acetazolamide")) notes.push("Carbonic anhydrase blocked: bicarbonate escapes, the urine turns alkaline and the blood slightly acidic.");
  if (tracerId === "ethanol") notes.push("Alcohol suppresses ADH, so the collecting duct stays more watertight and urine volume rises.");
  if (tracerId === "lithium" && (drugs.has("thiazide") || hyd === "dehydrated")) notes.push("Thiazides and dehydration raise proximal reabsorption of lithium, so less is excreted and blood levels rise.");
  return { input: S, hydration: hyd, salt, drugs: [...drugs], gfr, adh, aldo, aldoEff, plasma: P, posm, G, tipAvg, flow, osm, amounts: A, conc, frac: { na: naFrac, k: kFrac, hco3: bFrac, glucose: gFrac, urea: uFrac }, urine, reab, tracer: tr, notes, glucoseFiltered: Fg };
}
