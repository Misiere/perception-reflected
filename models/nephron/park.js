// Nephron Park: a walkable hall under Biochem City. The floor runs from cortex to papilla, coloured by the live medullary
// gradient; a glass nephron overhead is coloured by tubular osmolality; particles of each solute flow through it and leave
// where the model reabsorbs them (or join where it secretes them). Driven entirely by model.js results.
import * as THREE from "three";
import { POINTS, SEGMENTS } from "./model.js";

const COLORS = { water: "#5ab0ff", na: "#ffd34d", k: "#c79bff", glucose: "#6fdc8c", urea: "#f2f2f2", tracer: "#ff5a5a" };
const zOf = d => 10 + d * 160;   // medullary depth → distance down the hall
const osmColor = o => new THREE.Color().setHSL((205 - 175 * Math.max(0, Math.min(1, (o - 50) / 1150))) / 360, 0.7, 0.55);

export function buildPark({ label, textCanvas, mobile }) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color("#120a0a"); scene.fog = new THREE.Fog("#120a0a", 60, 230);
  scene.add(new THREE.HemisphereLight("#ffd9c9", "#2a1010", 0.85)); const key = new THREE.DirectionalLight("#fff0e6", 1.1); key.position.set(30, 60, -20); scene.add(key);

  // floor: vertex colours follow the interstitial osmolality (cortex → papilla)
  const floorGeo = new THREE.PlaneGeometry(84, 200, 1, 100); floorGeo.rotateX(-Math.PI / 2); floorGeo.translate(0, 0, 82);
  floorGeo.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(floorGeo.attributes.position.count * 3), 3));
  const floor = new THREE.Mesh(floorGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })); scene.add(floor);
  const wallMat = new THREE.MeshStandardMaterial({ color: "#2a1414", roughness: 1 });
  for (const x of [-42, 42]) { const w = new THREE.Mesh(new THREE.BoxGeometry(1, 16, 200), wallMat); w.position.set(x, 8, 82); scene.add(w); }
  for (const [d, n] of [[0.0, "Cortex"], [0.32, "Outer medulla"], [0.62, "Inner medulla"], [1.0, "Papilla"]]) { const s = label([n], 22, { size: 90 }); s.position.set(-30, 12, zOf(d) + 4); scene.add(s);
    const line = new THREE.Mesh(new THREE.BoxGeometry(84, 0.05, 0.3), new THREE.MeshBasicMaterial({ color: "#ffffff33", transparent: true })); line.position.set(0, 0.03, zOf(d)); scene.add(line); }

  // the nephron path: glomerulus → PCT coil → S3 → loop → TAL back to the glomerulus (macula densa) → DCT → collecting duct
  const Y = 5, ctrl = [], idxOf = [];
  const push = (x, z, pointIdx) => { if (pointIdx != null) idxOf[pointIdx] = ctrl.length; ctrl.push(new THREE.Vector3(x, Y, z)); };
  push(-22, 6, 0);
  for (let k = 1; k <= 10; k++) { const t = k / 10; push(-22 + 9 * t + 4 * Math.sin(t * 9), 6 + 30 * t + 3 * Math.cos(t * 9)); }   // convoluted part
  idxOf[1] = ctrl.length - 1;
  push(-11, zOf(0.3)); push(-10, zOf(0.38), 2); push(-8, zOf(0.7)); push(-6, zOf(0.92)); push(-3, zOf(0.97), 3); push(0, zOf(0.92)); push(1, zOf(0.75)); push(2, zOf(0.6), 4);
  push(3, zOf(0.4)); push(-6, zOf(0.1)); push(-15, 12, 5);   // thick limb returns to touch its own glomerulus
  for (let k = 1; k <= 6; k++) { const t = k / 6; push(-15 + 13 * t, 12 + 6 * t + 2 * Math.sin(t * 7)); }
  idxOf[6] = ctrl.length - 1;
  push(10, 26); push(14, zOf(0.3), 7); push(14, zOf(0.45)); push(14, zOf(0.6), 8); push(14, zOf(0.8)); push(14, zOf(1.0), 9);
  const curve = new THREE.CatmullRomCurve3(ctrl, false, "centripetal");
  const N = 600, samples = curve.getSpacedPoints(N), lens = curve.getLengths(N), total = lens[N];
  // u (0..1) of each model point along the curve
  const uPts = idxOf.map(ci => { const p = ctrl[ci]; let best = 0, bd = Infinity; samples.forEach((s, i) => { const d = s.distanceToSquared(p); if (d < bd) { bd = d; best = i; } }); return best / N; });
  const segOfU = u => { let i = 0; while (i < 9 && u > uPts[i + 1]) i++; return i; };   // index of the point the fluid has passed

  const tubeGeo = new THREE.TubeGeometry(curve, 900, 1.35, 14, false);
  tubeGeo.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(tubeGeo.attributes.position.count * 3), 3));
  const tube = new THREE.Mesh(tubeGeo, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.38, roughness: 0.15, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide })); scene.add(tube);
  for (let i = 0; i <= N; i += 18) { const p = samples[i], pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, Y - 1.4, 6), new THREE.MeshStandardMaterial({ color: "#5a3a3a" })); pole.position.set(p.x, (Y - 1.4) / 2, p.z); scene.add(pole); }
  // glomerulus inside Bowman's capsule, with afferent and efferent arterioles
  const g0 = samples[0], tuft = new THREE.Group(); tuft.position.set(g0.x - 3, Y, g0.z - 1); scene.add(tuft);
  for (let i = 0; i < 26; i++) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.7 + Math.random() * 0.5, 0.18, 6, 16), new THREE.MeshStandardMaterial({ color: "#d94a4a", emissive: "#4a0f0f" })); b.position.set((Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 2.4); b.rotation.set(Math.random() * 3, Math.random() * 3, 0); tuft.add(b); }
  const capsule = new THREE.Mesh(new THREE.SphereGeometry(3.4, 24, 16), new THREE.MeshStandardMaterial({ color: "#f2d9c9", transparent: true, opacity: 0.18, depthWrite: false })); tuft.add(capsule);
  for (const [dx, col, n] of [[-1, "#e05a5a", "afferent arteriole"], [1, "#b03a5a", "efferent arteriole"]]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 9, 10), new THREE.MeshStandardMaterial({ color: col })); a.rotation.z = Math.PI / 2 * 0.6 * dx; a.position.set(dx * 4, 3.5, -2); tuft.add(a); const l = label([n], 7, { size: 60 }); l.position.set(dx * 6, 0.5, -3); tuft.add(l); }
  const gl = label(["Glomerulus", "filters ≈ 125 mL plasma / min"], 12, { size: 70 }); gl.position.set(g0.x - 3, Y + 6, g0.z - 1); scene.add(gl);
  // vasa recta: hairpin capillaries beside the loop
  const vr = new THREE.CatmullRomCurve3([[-14, 2.2, zOf(0.32)], [-12, 2.2, zOf(0.95)], [-9, 2.2, zOf(0.99)], [-6, 2.2, zOf(0.95)], [-4, 2.2, zOf(0.32)]].map(p => new THREE.Vector3(...p)));
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(vr, 200, 0.35, 8), new THREE.MeshStandardMaterial({ color: "#c0404a", emissive: "#3a0c10" })));
  const vrl = label(["Vasa recta", "countercurrent exchange"], 10, { size: 60 }); vrl.position.set(-12, 4, zOf(0.75)); scene.add(vrl);

  // segment name boards and live point signs
  const segBoards = SEGMENTS.slice(1).map(sg => { const u = (uPts[sg.from] + uPts[sg.to]) / 2, p = curve.getPointAt(u); const s = label([sg.name, sg.carriers.slice(0, 3).join(" · ")], 13, { size: 64 }); s.position.set(p.x + (p.x < 0 ? -7 : 7), Y + 4.2, p.z); scene.add(s); return { id: sg.id, u, p }; });
  const signs = POINTS.map((pt, i) => { const p = curve.getPointAt(uPts[i]); const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })); s.scale.set(9, 2.6, 1); s.position.set(p.x, Y + 2.4, p.z); scene.add(s); return s; });

  // urine gauge at the papilla and the control desk at the entrance
  const end = samples[N]; const pool = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 0.6, 32), new THREE.MeshStandardMaterial({ color: "#e8d77a", emissive: "#3a3410", transparent: true, opacity: 0.85 })); pool.position.set(end.x, 0.3, end.z + 6); scene.add(pool);
  const gaugeBox = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 12, 16, 1, true), new THREE.MeshStandardMaterial({ color: "#ffffff", transparent: true, opacity: 0.12, side: THREE.DoubleSide })); gaugeBox.position.set(end.x + 7, 6, end.z + 6); scene.add(gaugeBox);
  const gaugeFill = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1, 16), new THREE.MeshStandardMaterial({ color: "#e8d77a", emissive: "#4a4010" })); gaugeFill.position.set(end.x + 7, 0.5, end.z + 6); scene.add(gaugeFill);
  const gaugeSign = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })); gaugeSign.scale.set(12, 3.4, 1); gaugeSign.position.set(end.x + 7, 14, end.z + 6); scene.add(gaugeSign);
  const desk = new THREE.Group(); desk.position.set(0, 0, -6); scene.add(desk);
  const deskItems = [["hopper", "Intake hopper", new THREE.ConeGeometry(1.4, 2.2, 16, 1, true), -9], ["lever", "Hydration lever", new THREE.BoxGeometry(0.3, 2.6, 0.3), -5], ["dial", "Glucose dial", new THREE.CylinderGeometry(1, 1, 0.3, 24), -1], ["adh", "ADH valve", new THREE.TorusGeometry(0.8, 0.2, 8, 24), 3], ["aldo", "Aldosterone valve", new THREE.TorusGeometry(0.8, 0.2, 8, 24), 7], ["drugs", "Drug cabinet", new THREE.BoxGeometry(2.2, 2.6, 1.2), 11]];
  for (const [id, name, geo, x] of deskItems) { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: "#b9e3e6", emissive: "#1d3a3d", side: THREE.DoubleSide })); m.position.set(x, 2.2, 0); if (id === "hopper") m.rotation.x = Math.PI; if (id === "dial") m.rotation.x = Math.PI / 2; desk.add(m);
    const st = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.1, 2.6), new THREE.MeshStandardMaterial({ color: "#3a2626" })); st.position.set(x, 0.55, 0); desk.add(st); const l = label([name], 7, { size: 64 }); l.position.set(x, 4.3, 0); desk.add(l); }
  const deskSign = label(["Control desk", "walk up and press C to change what the kidney sees"], 22, { size: 70 }); deskSign.position.set(1, 7.2, -6); scene.add(deskSign);
  const exit = label(["← Exit to Biochem City", "walk here and press E"], 14, { size: 70 }); exit.position.set(-26, 6, -10); scene.add(exit);
  const exitArch = new THREE.Mesh(new THREE.TorusGeometry(4, 0.4, 8, 32, Math.PI), new THREE.MeshStandardMaterial({ color: "#8fd3c7", emissive: "#1f3b37" })); exitArch.position.set(-26, 0, -12); scene.add(exitArch);

  // particles
  const scale = mobile ? 0.5 : 1, COUNTS = { water: 260, na: 170, k: 70, glucose: 90, urea: 90, tracer: 90 };
  const sphere = new THREE.SphereGeometry(0.26, 8, 6), pools = {};
  for (const [sp, n] of Object.entries(COUNTS)) { const m = new THREE.InstancedMesh(sphere, new THREE.MeshBasicMaterial({ color: COLORS[sp] }), Math.round(n * scale)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); pools[sp] = { mesh: m, p: [] }; }
  let R = null, prof = {}; const M = new THREE.Matrix4(), V = new THREE.Vector3(), rnd = () => Math.random();
  function profileOf(sp) {   // fraction of the filtered amount at each point
    if (!R) return null; if (sp === "water") return R.flow.map(f => f / R.flow[0]);
    if (sp === "tracer") return R.tracer ? R.tracer.frac : null; return R.frac[sp];
  }
  function spawn(sp) {   // choose where this particle enters (filtered or secreted) and where it leaves (reabsorbed or excreted)
    const f = prof[sp]; if (!f) return null; const inc = f.map((v, i) => i ? Math.max(0, v - f[i - 1]) : v), tot = inc.reduce((a, b) => a + b, 0);
    let r = rnd() * tot, start = 0; for (let i = 0; i < 10; i++) { r -= inc[i]; if (r <= 0) { start = i; break; } }
    let u0 = start === 0 ? 0 : uPts[start - 1] + (uPts[start] - uPts[start - 1]) * rnd(), exitU = 1.02;
    for (let i = start ? start + 1 : 1; i < 10; i++) { const keep = f[i - 1] > 0 ? Math.min(1, f[i] / f[i - 1]) : 1; if (rnd() > keep) { exitU = uPts[i - 1] + (uPts[i] - uPts[i - 1]) * rnd(); break; } }
    return { u: u0, exitU, out: 0, side: new THREE.Vector3(rnd() - 0.5, rnd() - 0.6, rnd() - 0.5).normalize(), jitter: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5].map(v => v * 1.6) };
  }
  function update(result) {
    R = result; for (const sp of Object.keys(COUNTS)) prof[sp] = profileOf(sp);
    for (const [sp, P] of Object.entries(pools)) { P.mesh.visible = !!prof[sp]; P.p = []; for (let i = 0; i < P.mesh.count; i++) { const q = spawn(sp); if (q) { q.u = Math.max(0, Math.min(q.exitU - 0.001, q.u + rnd() * (q.exitU - q.u))); P.p.push(q); } } }
    // tube colour = tubular osmolality; floor colour = interstitial osmolality
    const col = tubeGeo.attributes.color, pos = tubeGeo.attributes.position, rings = 901, per = pos.count / rings;
    for (let r = 0; r < rings; r++) { const u = r / (rings - 1), i = segOfU(u), j = Math.min(9, i + 1), t = Math.max(0, Math.min(1, (u - uPts[i]) / ((uPts[j] - uPts[i]) || 1))), o = R.osm[i] + (R.osm[j] - R.osm[i]) * t, c = osmColor(o);
      for (let k = 0; k < per; k++) col.setXYZ(r * per + k, c.r, c.g, c.b); }
    col.needsUpdate = true;
    const fc = floorGeo.attributes.color, fp = floorGeo.attributes.position;
    for (let i = 0; i < fp.count; i++) { const d = (fp.getZ(i) - 10) / 160, o = d < 0.32 ? R.posm : R.posm + (R.G - R.posm) * Math.min(1, (d - 0.32) / 0.68), c = osmColor(o).lerp(new THREE.Color("#120a0a"), 0.55); fc.setXYZ(i, c.r, c.g, c.b); }
    fc.needsUpdate = true;
    signs.forEach((s, i) => { s.material.map?.dispose(); s.material.map = textCanvas([`${POINTS[i].short}: ${Math.round(R.osm[i])} mOsm/kg`, `${R.flow[i] < 10 ? R.flow[i].toFixed(1) : Math.round(R.flow[i])} mL/min · Na⁺ ${Math.round(R.conc.na[i])} mM`], { size: 70, bg: "rgba(0,0,0,0.65)" }); s.material.needsUpdate = true; });
    const h = Math.max(0.3, Math.min(12, 3 * Math.log10(1 + R.flow[9] * 10)));
    gaugeFill.scale.y = h; gaugeFill.position.y = h / 2;
    gaugeSign.material.map?.dispose(); gaugeSign.material.map = textCanvas([`Urine ${R.flow[9].toFixed(2)} mL/min`, `${Math.round(R.urine.osm)} mOsm/kg · ≈ ${R.urine.litresPerDay.toFixed(1)} L/day at this rate`], { size: 70, bg: "rgba(0,0,0,0.65)" }); gaugeSign.material.needsUpdate = true;
  }
  function tick(dt, t) {
    if (!R) return; tuft.rotation.y = t * 0.15;
    for (const [sp, P] of Object.entries(pools)) { if (!P.mesh.visible) continue;
      P.p.forEach((q, i) => {
        if (q.out > 0) { q.out += dt; V.copy(curve.getPointAt(Math.max(0, Math.min(1, q.exitU)))).addScaledVector(q.side, q.out * 3.2); if (q.out > 1.6) P.p[i] = spawn(sp) || q; }
        else { const seg = segOfU(q.u), fl = R.flow[seg] / R.flow[0]; q.u += dt * (0.006 + 0.022 * Math.sqrt(fl)); if (q.u >= q.exitU) { if (q.exitU >= 1) { P.p[i] = spawn(sp) || q; } else q.out = 0.001; }
          V.copy(curve.getPointAt(Math.max(0, Math.min(1, q.u)))); V.x += q.jitter[0]; V.y += q.jitter[1]; V.z += q.jitter[2]; }
        M.makeTranslation(V.x, V.y, V.z); P.mesh.setMatrixAt(i, M); });
      P.mesh.instanceMatrix.needsUpdate = true; }
  }
  function nearest(x, z) {   // segment the walker is under, by horizontal distance to the tube
    let best = null, bd = Infinity; for (let i = 0; i <= N; i += 3) { const s = samples[i], d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = i; } }
    if (bd > 12) return null; const u = best / N, i = segOfU(u); return { segment: SEGMENTS[Math.min(9, i + 1)], u, d: bd };
  }
  return { scene, update, tick, nearest, curve, uPts, segOfU, spawn: { x: 0, z: -14, yaw: Math.PI }, exitAt: { x: -26, z: -10 }, deskAt: { x: 1, z: -6 },
    bounds: { minX: -40, maxX: 40, minZ: -16, maxZ: 184 }, colors: COLORS };
}
