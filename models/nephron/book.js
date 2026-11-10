// Nephron Park field-guide pages: each structure and process, in plain words, with the numbers the model uses.
export const NEPHRON_BOOK = {
  glom: { title: "Glomerulus and Bowman's capsule", body: [
    "A knot of capillaries inside a cup. Blood pressure in the knot (about 55–60 mmHg) is higher than in most capillaries, so plasma is pushed through a three-layer filter: leaky endothelium, the basement membrane and the slit diaphragms between podocyte feet.",
    "Water, salts, glucose, urea and small drugs pass; cells and most proteins do not. Both kidneys together filter about 125 mL of plasma a minute, about 180 L a day, so the whole plasma volume is filtered roughly 60 times daily.",
    "Filtration follows the Starling forces: glomerular pressure out, minus Bowman's pressure and plasma protein (oncotic) pressure back in. Drugs bound to albumin are not filtered; only the free fraction is."] },
  pct: { title: "Proximal convoluted tubule", body: [
    "The workhorse. Brush-border cells reabsorb about two thirds of the filtered sodium and water, almost all glucose and amino acids, and about 80% of bicarbonate. Water follows salt through aquaporin-1, so the fluid stays at plasma osmolality (iso-osmotic).",
    "The basolateral Na⁺/K⁺-ATPase keeps cell sodium low; that gradient powers NHE3 (Na⁺ in, H⁺ out, which reclaims bicarbonate with carbonic anhydrase) and SGLT2, which takes up about 90% of filtered glucose.",
    "Drugs here: acetazolamide blocks carbonic anhydrase (bicarbonate escapes, urine turns alkaline). SGLT2 inhibitors block glucose uptake, so glucose and some sodium reach later segments and pull water with them."] },
  pst: { title: "Proximal straight tubule (S3)", body: [
    "The last stretch of the proximal tubule. SGLT1, a high-affinity transporter, mops up the remaining glucose; when SGLT2 is blocked it more than doubles its share.",
    "Organic anion and cation transporters (OAT1/OAT3, OCT2) secrete drugs from blood into the tubule. That is how penicillin and PAH are cleared far faster than filtration alone allows; probenecid competes for OATs and raises penicillin levels."] },
  dtl: { title: "Descending thin limb", body: [
    "Thin, water-permeable (aquaporin-1) and nearly impermeable to salt. As it dives into the salty medulla, water leaves and the fluid becomes concentrated, reaching the osmolality of the surrounding tissue at the bend.",
    "Urea from the medulla diffuses in here and is carried round the loop: part of urea recycling."] },
  atl: { title: "Ascending thin limb", body: [
    "Turns back towards the cortex. Now the wall lets salt out but not water, so NaCl leaves passively down its gradient and the fluid becomes less concentrated without any pumping. Only long (juxtamedullary) loops have one."] },
  tal: { title: "Thick ascending limb", body: [
    "Pumps salt without water. NKCC2 carries Na⁺, K⁺ and 2 Cl⁻ in together; ROMK recycles K⁺ back to the lumen, which makes the lumen positive and drives Ca²⁺ and Mg²⁺ between the cells. About 25% of filtered sodium is reabsorbed here.",
    "Because water stays behind, fluid leaving it is dilute (around 100 mOsm/kg). Because salt is deposited in the medulla, it builds the gradient: this is the engine of the countercurrent multiplier.",
    "Furosemide and other loop diuretics block NKCC2. Up to 20–25% of filtered sodium can then be lost, and because the gradient collapses the urine can no longer be concentrated. The macula densa at its end senses NaCl and adjusts filtration (tubuloglomerular feedback) and renin release."] },
  dct: { title: "Distal convoluted tubule", body: [
    "Fine-tuning. NCC (the Na⁺–Cl⁻ cotransporter) reabsorbs about 5% of filtered sodium; TRPV5 reabsorbs calcium under parathyroid hormone. It is impermeable to water, so the fluid gets more dilute still.",
    "Thiazide diuretics block NCC. Their peak effect is smaller than loop diuretics (in this model about 4% of filtered sodium; often quoted as 3–8%), and because they increase calcium reabsorption they lower urinary calcium."] },
  ccd: { title: "Connecting tubule and cortical collecting duct", body: [
    "Where hormones decide the final urine. Principal cells take Na⁺ in through ENaC and secrete K⁺ through ROMK; aldosterone adds both channels and pumps. Intercalated cells secrete acid or bicarbonate.",
    "Vasopressin (ADH) inserts aquaporin-2 into the apical membrane. With ADH, water leaves until the fluid matches the cortex (about 290 mOsm/kg); without it, the duct stays watertight and dilute urine passes on.",
    "Amiloride blocks ENaC and spironolactone blocks the aldosterone receptor: both spare potassium. Any diuretic that sends more sodium and flow here (loop, thiazide) increases potassium loss."] },
  omcd: { title: "Outer medullary collecting duct", body: [
    "Runs down through the increasingly salty outer medulla. With ADH, water keeps leaving towards the gradient. H⁺-ATPase and H⁺/K⁺-ATPase secrete acid, trapped in urine as ammonium and phosphate."] },
  imcd: { title: "Inner medullary collecting duct", body: [
    "The last segment before the papilla. ADH also opens urea transporters (UT-A1/UT-A3), so concentrated urea leaves into the inner medulla, where it supplies about half of the osmolality there. This trapped urea is what lets humans make urine up to about 1200 mOsm/kg.",
    "Without ADH, maximal water diuresis reaches about 15–20 L/day at about 50 mOsm/kg."] },
  countercurrent: { title: "The countercurrent multiplier", body: [
    "The two limbs of the loop run side by side in opposite directions. The thick limb pumps salt out without water; the descending limb loses water to that salt. Repeating this small difference along the loop multiplies it into a gradient from about 290 mOsm/kg in the cortex to as much as 1200 at the papilla.",
    "The vasa recta, hairpin capillaries running alongside, exchange solutes passively so blood flow does not wash the gradient away (countercurrent exchange). Urea trapped in the inner medulla adds to the gradient. Kuhn and Ryffel proposed the idea in 1942; Hargitay and Kuhn showed the effect in 1951."] },
  adh: { title: "ADH (vasopressin)", body: [
    "Released from the posterior pituitary when plasma osmolality rises above about 285 mOsm/kg, or when blood volume or pressure falls. It acts on V2 receptors in the collecting duct to insert aquaporin-2 and open urea transporters.",
    "Alcohol suppresses its release, which is why drinking increases urine output. In this model, the ADH valve sets how far the collecting duct can equilibrate with the gradient: urine from about 50 to 1200 mOsm/kg."] },
  aldosterone: { title: "Aldosterone and the renin–angiotensin system", body: [
    "When perfusion pressure or delivered NaCl falls, granular cells release renin. Renin makes angiotensin I; ACE converts it to angiotensin II, which constricts arterioles, increases proximal sodium reabsorption and releases aldosterone from the adrenal cortex.",
    "Aldosterone acts in the connecting tubule and collecting duct: more ENaC, ROMK and Na⁺/K⁺-ATPase. Net effect: about 2–3% more of the filtered sodium can be kept, and potassium is secreted in exchange. High potassium also stimulates aldosterone directly."] },
  glucose: { title: "Glucose handling and the transport maximum", body: [
    "At normal blood glucose (about 90 mg/dL, 5 mM) all filtered glucose is reabsorbed: about 90% by SGLT2 in S1–S2 and 10% by SGLT1 in S3. The carriers saturate at a transport maximum of about 300–375 mg/min.",
    "Because nephrons differ, some saturate earlier, so glucose starts to appear in urine at about 180–200 mg/dL, before the whole kidney reaches its maximum (splay). Unabsorbed glucose holds water in the tubule: osmotic diuresis, the thirst and frequent urination of uncontrolled diabetes.",
    "SGLT2 inhibitors deliberately cause this at normal glucose: Layton and Layton's human nephron model predicts about 54% of filtered glucose excreted, with sodium excretion up 46% and urine flow up by more than double."] },
  clearance: { title: "Clearance: measuring the kidney", body: [
    "Clearance is the volume of plasma completely cleared of a substance per minute: C = (urine concentration × urine flow) / plasma concentration.",
    "Inulin is filtered and neither reabsorbed nor secreted, so its clearance equals GFR. Creatinine adds a little secretion, so it overestimates GFR by about 10–20%. PAH is secreted so efficiently (about 90% extraction) that its clearance estimates renal plasma flow, about 600–650 mL/min. Anything cleared faster than GFR must be secreted; anything slower, reabsorbed."] },
  model: { title: "How this model works", body: [
    "A calibrated segment model of the nephron population of both kidneys. Each segment reabsorbs or secretes a share of what reaches it, using textbook fractions: proximal tubule about 67% of sodium, loop about 25%, distal tubule about 5%, collecting duct 1–3%. Distal segments are load-dependent, so blocking one transporter sends more to the next, as in real diuretic use.",
    "Water follows from the osmolality each segment can reach: iso-osmotic in the proximal tubule, the loop bend set by the medullary gradient, watertight ascending limb and distal tubule, and ADH-dependent collecting duct. Glucose uses saturable SGLT2 then SGLT1 with splay.",
    "It is checked by 45 automatic tests against textbook ranges, published diuretic maxima and the Layton and Layton (2019, PLoS Comput Biol) computational model of the human nephron. It is a teaching model: values are illustrative of typical adults, not a clinical tool."] },
};
export const SEGMENT_PAGES = ["glom", "pct", "pst", "dtl", "atl", "tal", "dct", "ccd", "omcd", "imcd"];
