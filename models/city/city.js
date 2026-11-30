// Biochem City: a walkable city of the Study atlas. Districts are fields, buildings are concepts,
// streets form one aligned grid, and every connection is a route along those streets.
import * as THREE from "three";
import { buildConcept, label, textCanvas } from "./kinds.js";
import { buildPark } from "../nephron/park.js";
import { makeHandRig } from "./hands.js";
import { buildCellWorld } from "./cell-world.js";
import { bindDragLook } from "./camera-controls.js";
import { mountConsole, CONSOLE_CSS } from "../nephron/console.js";
import { NEPHRON_BOOK, SEGMENT_PAGES } from "../nephron/book.js";

const $ = id => document.getElementById(id);
const DATA = await (await fetch("data/city.json")).json();
const CELL = 26, ROAD = 8, BLV = 16, N = 5, DW = N * CELL + BLV;   // lot pitch, street width, boulevard width, lots per side, district pitch
const SLOT = { math: [0, 0], phys: [1, 0], chem: [2, 0], bioc: [3, 0], comp: [0, 1], plaza: [1, 1], cell: [2, 1], immu: [3, 1], mind: [0, 2], neur: [1, 2], orgs: [2, 2], renl: [3, 2] };
const COLS = 4, ROWS = 3, W = COLS * DW, H = ROWS * DW;
const dist = Object.fromEntries(DATA.districts.map(d => [d.id, d]));
const byId = Object.fromEntries(DATA.concepts.map(c => [c.id, c]));

// ---------- layout: every concept gets a lot (cell) in its district ----------
const xs = [], zs = [];   // street centre lines (global grid)
for (let c = 0; c < COLS; c++) for (let i = 0; i <= N; i++) xs.push(c * DW + BLV / 2 + i * CELL);
for (let r = 0; r < ROWS; r++) for (let j = 0; j <= N; j++) zs.push(r * DW + BLV / 2 + j * CELL);
const lotOrder = (() => { const o = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) o.push([i, j]); const m = (N - 1) / 2; return o.sort((a, b) => Math.hypot(a[0] - m, a[1] - m) - Math.hypot(b[0] - m, b[1] - m)); })();
const lots = new Map();   // "col,row,i,j" -> concept
for (const d of DATA.districts) {
  const [col, row] = SLOT[d.id], list = DATA.concepts.filter(c => c.d === d.id);
  if (list.length > N * N) throw new Error(`${d.id} has more concepts than lots`);
  list.forEach((c, k) => { const [i, j] = lotOrder[k]; c.lot = { col, row, i, j }; c.x = col * DW + BLV / 2 + (i + 0.5) * CELL; c.z = row * DW + BLV / 2 + (j + 0.5) * CELL; lots.set(`${col},${row},${i},${j}`, c); });
}

// ---------- roads: user edits are layered over the published data ----------
const EDIT_KEY = "biochem-city-edits-v1";
let edits = JSON.parse(localStorage.getItem(EDIT_KEY) || '{"add":[],"del":[]}');
const pairKey = (a, b) => [a, b].sort().join("|");
let EDGES = [], ADJ = {};
function rebuildEdges() {
  const del = new Set(edits.del); EDGES = DATA.edges.filter(e => !del.has(pairKey(e.a, e.b))).concat(edits.add.filter(e => byId[e.a] && byId[e.b]).map(e => ({ ...e, user: true })));
  ADJ = {}; for (const c of DATA.concepts) ADJ[c.id] = [];
  for (const e of EDGES) { ADJ[e.a].push({ to: e.b, rel: e.rel, why: e.why, e }); ADJ[e.b].push({ to: e.a, rel: e.rel, why: e.why, e, rev: true }); }
}
rebuildEdges();
const saveEdits = () => { localStorage.setItem(EDIT_KEY, JSON.stringify(edits)); rebuildEdges(); if (focus) setFocus(focus, true); drawMini(true); };

// ---------- street graph and A* routing ----------
const nodeKey = (xi, zi) => xi * 1000 + zi;
function corners(c) { const { col, row, i, j } = c.lot; const xi = col * (N + 1) + i, zi = row * (N + 1) + j; return [[xi, zi], [xi + 1, zi], [xi, zi + 1], [xi + 1, zi + 1]]; }
function nearestNode(x, z) { let bx = 0, bz = 0; xs.forEach((v, i) => { if (Math.abs(v - x) < Math.abs(xs[bx] - x)) bx = i; }); zs.forEach((v, i) => { if (Math.abs(v - z) < Math.abs(zs[bz] - z)) bz = i; }); return [bx, bz]; }
function astar(s, t) {
  const h = (a) => Math.abs(xs[a[0]] - xs[t[0]]) + Math.abs(zs[a[1]] - zs[t[1]]);
  const open = [[h(s), 0, s]], g = new Map([[nodeKey(...s), 0]]), from = new Map();
  while (open.length) {
    open.sort((a, b) => a[0] - b[0]); const [, gc, cur] = open.shift(), k = nodeKey(...cur);
    if (cur[0] === t[0] && cur[1] === t[1]) { const path = [cur]; let kk = k; while (from.has(kk)) { const p = from.get(kk); path.unshift(p); kk = nodeKey(...p); } return path; }
    if (gc > g.get(k)) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = [cur[0] + dx, cur[1] + dz]; if (n[0] < 0 || n[1] < 0 || n[0] >= xs.length || n[1] >= zs.length) continue;
      const ng = gc + Math.abs(xs[n[0]] - xs[cur[0]]) + Math.abs(zs[n[1]] - zs[cur[1]]), nk = nodeKey(...n);
      if (ng < (g.get(nk) ?? Infinity)) { g.set(nk, ng); from.set(nk, cur); open.push([ng + h(n), ng, n]); } }
  }
  return [s];
}
function route(fromC, toC) {   // shortest street route between the closest pair of lot corners
  let best = null; for (const a of corners(fromC)) for (const b of corners(toC)) { const d = Math.abs(xs[a[0]] - xs[b[0]]) + Math.abs(zs[a[1]] - zs[b[1]]); if (!best || d < best.d) best = { a, b, d }; }
  return astar(best.a, best.b).map(([xi, zi]) => new THREE.Vector3(xs[xi], 0, zs[zi]));
}
const routeFromPoint = (x, z, toC) => { const s = nearestNode(x, z); let best = null; for (const b of corners(toC)) { const p = astar(s, b), L = pathLen(p); if (!best || L < best.L) best = { p, L }; } return best.p.map(([xi, zi]) => new THREE.Vector3(xs[xi], 0, zs[zi])); };
const pathLen = p => p.reduce((s, q, i) => i ? s + (Array.isArray(q) ? Math.abs(xs[q[0]] - xs[p[i - 1][0]]) + Math.abs(zs[q[1]] - zs[p[i - 1][1]]) : q.distanceTo(p[i - 1])) : 0, 0);

// ---------- scene ----------
const canvas = $("city"), mobile = matchMedia("(pointer: coarse)").matches;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile });
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.25 : 1.75)); renderer.shadowMap.enabled = !mobile; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene(); scene.background = new THREE.Color("#06070a"); scene.fog = new THREE.Fog("#06070a", 120, 420);
const camera = new THREE.PerspectiveCamera(68, 1, 0.1, 1200);
const hands = makeHandRig(renderer);   // first-person hands holding the phone
scene.add(new THREE.HemisphereLight("#9fb4d0", "#141418", 0.9));
const sun = new THREE.DirectionalLight("#fff3e0", 1.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 10, far: 400 }); scene.add(sun, sun.target);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(W + 400, H + 400), new THREE.MeshStandardMaterial({ color: "#0c0d10", roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.position.set(W / 2, -0.02, H / 2); ground.receiveShadow = true; scene.add(ground);

// streets: one asphalt texture with a dashed centre line, repeated along each street
const roadTex = (() => { const c = document.createElement("canvas"); c.width = 64; c.height = 256; const g = c.getContext("2d"); g.fillStyle = "#1b1c21"; g.fillRect(0, 0, 64, 256); g.fillStyle = "#c9b45a"; g.fillRect(30, 20, 4, 110);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
const roadMat = len => { const t = roadTex.clone(); t.needsUpdate = true; t.repeat.set(1, len / 16); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }); };
const minX = xs[0] - ROAD / 2, maxX = xs[xs.length - 1] + ROAD / 2, minZ = zs[0] - ROAD / 2, maxZ = zs[zs.length - 1] + ROAD / 2;
for (const x of xs) { const L = maxZ - minZ, m = new THREE.Mesh(new THREE.PlaneGeometry(ROAD, L), roadMat(L)); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.01, (minZ + maxZ) / 2); m.receiveShadow = true; scene.add(m); }
for (const z of zs) { const L = maxX - minX, m = new THREE.Mesh(new THREE.PlaneGeometry(ROAD, L), roadMat(L)); m.rotation.x = -Math.PI / 2; m.rotation.z = Math.PI / 2; m.position.set((minX + maxX) / 2, 0.012, z); m.receiveShadow = true; scene.add(m); }
// boulevards between districts: wide asphalt with a planted median
const blvMat = new THREE.MeshStandardMaterial({ color: "#16171b", roughness: 0.95 }), treeGeo = new THREE.ConeGeometry(1.6, 5, 8), treeMat = new THREE.MeshStandardMaterial({ color: "#2f5a3c" });
const trees = []; const addTree = (x, z) => trees.push([x, z]);
for (let c = 1; c < COLS; c++) { const x = c * DW; const m = new THREE.Mesh(new THREE.PlaneGeometry(BLV, maxZ - minZ), blvMat); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.008, (minZ + maxZ) / 2); scene.add(m); for (let z = minZ + 8; z < maxZ; z += 14) if (!zs.some(v => Math.abs(v - z) < 6)) addTree(x, z); }
for (let r = 1; r < ROWS; r++) { const z = r * DW; const m = new THREE.Mesh(new THREE.PlaneGeometry(maxX - minX, BLV), blvMat); m.rotation.x = -Math.PI / 2; m.position.set((minX + maxX) / 2, 0.009, z); scene.add(m); for (let x = minX + 8; x < maxX; x += 14) if (!xs.some(v => Math.abs(v - x) < 6)) addTree(x, z); }
// lots: raised kerbs tinted by district; empty lots become parks
const kerbGeo = new THREE.BoxGeometry(CELL - ROAD, 0.25, CELL - ROAD);
for (const d of [...DATA.districts, { id: "plaza", color: "#b9e3e6" }]) {
  const [col, row] = SLOT[d.id], tint = new THREE.Color(d.color).lerp(new THREE.Color("#0c0d10"), 0.82), lm = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.9 });
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = col * DW + BLV / 2 + (i + 0.5) * CELL, z = row * DW + BLV / 2 + (j + 0.5) * CELL;
    const k = new THREE.Mesh(kerbGeo, d.id === "plaza" ? new THREE.MeshStandardMaterial({ color: "#2a2b30", roughness: 0.8 }) : lm); k.position.set(x, 0.12, z); k.receiveShadow = true; scene.add(k);
    if (d.id !== "plaza" && !lots.has(`${col},${row},${i},${j}`)) { for (let t = 0; t < 5; t++) addTree(x + (t % 3 - 1) * 5, z + (Math.floor(t / 3) - 0.5) * 7); } }
  if (d.id !== "plaza") { const s = label([d.name], 46, { size: 90 }); s.position.set(col * DW + DW / 2, 34, row * DW + DW / 2); s.material.opacity = 0.75; scene.add(s); d.sign = s; }
}
const treeMesh = new THREE.InstancedMesh(treeGeo, treeMat, trees.length); const M4 = new THREE.Matrix4();
trees.forEach(([x, z], i) => treeMesh.setMatrixAt(i, M4.makeTranslation(x, 2.5, z))); treeMesh.castShadow = true; scene.add(treeMesh);
// street lamps at every intersection (instanced)
const lampPos = []; xs.forEach(x => zs.forEach(z => lampPos.push([x + ROAD / 2 + 0.6, z + ROAD / 2 + 0.6])));
const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.12, 6, 6), new THREE.MeshStandardMaterial({ color: "#3a3b40" }), lampPos.length);
const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ color: "#ffe2a8" }), lampPos.length);
lampPos.forEach(([x, z], i) => { poles.setMatrixAt(i, M4.makeTranslation(x, 3, z)); bulbs.setMatrixAt(i, M4.makeTranslation(x, 6.1, z)); }); scene.add(poles, bulbs);

// plaza: fountain, title and the field guide stand
const [pc, pr] = SLOT.plaza, PX = pc * DW + DW / 2, PZ = pr * DW + DW / 2;
const basin = new THREE.Mesh(new THREE.CylinderGeometry(9, 10, 1.2, 40), new THREE.MeshStandardMaterial({ color: "#2c2d33" })); basin.position.set(PX, 0.6, PZ); scene.add(basin);
const water = new THREE.Mesh(new THREE.CylinderGeometry(8.4, 8.4, 0.2, 40), new THREE.MeshStandardMaterial({ color: "#3d6f8a", emissive: "#12303f", roughness: 0.2, metalness: 0.3 })); water.position.set(PX, 1.15, PZ); scene.add(water);
const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.6, 7, 12), new THREE.MeshStandardMaterial({ color: "#b9e3e6", transparent: true, opacity: 0.55, emissive: "#3a6f7a" })); jet.position.set(PX, 4.6, PZ); scene.add(jet);
const title = label(["Biochem City", "from quarks to communities"], 56, { size: 110 }); title.position.set(PX, 26, PZ); scene.add(title);

// ---------- boulevards are named after the discovery that links the two districts beside them ----------
const SLOT_AT = Object.fromEntries(Object.entries(SLOT).map(([k, v]) => [v.join(","), k]));
const surname = who => (who.split(/[;,]/)[0].replace(/\b(and|et al\.)\b.*/, "").trim().split(/\s+/).pop() || who).replace(/[^\p{L}'-]/gu, "");
function linkBetween(a, b) {
  const e = DATA.edges.find(e => (byId[e.a].d === a && byId[e.b].d === b) || (byId[e.a].d === b && byId[e.b].d === a)); if (!e) return null;
  const [from, to] = byId[e.a].d === a ? [byId[e.a], byId[e.b]] : [byId[e.b], byId[e.a]]; return { e, name: surname(from.who) || surname(to.who), from, to };
}
// each boulevard is named for the discovery that best joins the two fields beside it
const BLVD = {
  "math|phys": { name: "Hamilton", edge: ["quaternion", "hamilton"] }, "chem|phys": { name: "Joule", edge: ["energycons", "enthalpy"] },
  "bioc|chem": { name: "Gibbs", edge: ["gibbs", "atp"] }, "comp|math": { name: "Cauchy", edge: ["gradient", "graddescent"] },
  "cell|chem": { name: "van 't Hoff", edge: ["colligative", "osmosis"] }, "bioc|immu": { name: "Till", edge: ["hematopoiesis", "hemoglobin"] },
  "comp|mind": { name: "Bayes", edge: ["perceptualset", "bayes"] }, "cell|orgs": { name: "Fick", edge: ["fick", "gasexchange"] },
  "immu|renl": { name: "Bright", note: "Richard Bright, 1827, described kidney disease that is often immune-mediated (glomerulonephritis)" },
  "cell|immu": { name: "Mullis", edge: ["pcr", "vaccine"] },
  "mind|neur": { name: "Hebb", edge: ["classical", "hebb"] },
  "neur|orgs": { name: "Cannon", note: "Walter Cannon, 1932: the nervous and endocrine systems hold the body steady (homeostasis)" },
  "orgs|renl": { name: "Starling", edge: ["starlingforces", "gfr"] },
};
const BOULEVARDS = [];
for (const [k, d] of Object.entries(SLOT_AT)) { const [c, r] = k.split(",").map(Number);
  for (const [dc, dr] of [[1, 0], [0, 1]]) { const o = SLOT_AT[`${c + dc},${r + dr}`]; if (!o) continue;
    const a = d === "plaza" ? o : d, b = d === "plaza" ? "plaza" : o; let name, sub;
    if (a === "plaza" || b === "plaza") { name = "Atlas Way"; sub = `Plaza ⇄ ${dist[a === "plaza" ? b : a].name}`; }
    else { const pick = BLVD[[a, b].sort().join("|")], e = pick && pick.edge && DATA.edges.find(x => pairKey(x.a, x.b) === pairKey(...pick.edge)), L = e ? null : linkBetween(a, b);
      name = `${pick ? pick.name : L ? L.name : dist[a].name} Boulevard`;
      sub = `${dist[a].name} ⇄ ${dist[b].name}: ` + (e ? `${byId[e.a].name} ${e.rel} ${byId[e.b].name}` : pick ? pick.note : L ? `${L.from.name} ${L.e.rel} ${L.to.name}` : ""); }
    const x = dc ? (c + 1) * DW : c * DW + DW / 2, z = dr ? (r + 1) * DW : r * DW + DW / 2;
    const sign = label([name, sub], 26, { size: 70 }); sign.position.set(x, 9, z); scene.add(sign);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 7, 6), new THREE.MeshStandardMaterial({ color: "#444" })); pole.position.set(x, 3.5, z); scene.add(pole);
    BOULEVARDS.push({ name, sub, x, z }); } }

// ---------- buildings ----------
const built = [];
for (const c of DATA.concepts) {
  const b = buildConcept(c, dist[c.d].color); b.group.position.set(c.x, 0.25, c.z);
  const nm = label([c.name, c.who], 15, { size: 64 }); nm.position.set(c.x, 14, c.z); nm.material.opacity = 0; scene.add(nm);
  scene.add(b.group); built.push({ c, b, nm });
}

// ---------- the way down into Nephron Park ----------
const PORTAL = (() => { const [col, row] = SLOT.renl, used = DATA.concepts.filter(c => c.d === "renl").length, [i, j] = lotOrder[used];
  return { x: col * DW + BLV / 2 + (i + 0.5) * CELL, z: row * DW + BLV / 2 + (j + 0.5) * CELL }; })();
{ const g = new THREE.Group(); g.position.set(PORTAL.x, 0.25, PORTAL.z); scene.add(g);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(5, 0.6, 12, 40, Math.PI), new THREE.MeshStandardMaterial({ color: "#8fd3c7", emissive: "#1f3b37" })); arch.position.y = 0.2; g.add(arch);
  const pit = new THREE.Mesh(new THREE.CircleGeometry(4.3, 32), new THREE.MeshBasicMaterial({ color: "#000" })); pit.rotation.x = -Math.PI / 2; pit.position.y = 0.05; g.add(pit);
  const loop = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-1.5, 9, 0], [-1.5, 3, 0], [0, 1.5, 0], [1.5, 3, 0], [1.5, 9, 0]].map(p => new THREE.Vector3(...p))), 60, 0.45, 10), new THREE.MeshStandardMaterial({ color: "#8fd3c7", emissive: "#24504a" })); g.add(loop);
  const l = label(["The Nephron", "Nephron Park below · press E"], 16, { size: 70 }); l.position.y = 13; g.add(l); }

// A permanent in-world gate in the Cells and Genes district.
const CELL_GATE = (() => {const [col,row]=SLOT.cell,used=DATA.concepts.filter(c=>c.d==='cell').length,[i,j]=lotOrder[used];return {x:col*DW+BLV/2+(i+.5)*CELL,z:row*DW+BLV/2+(j+.5)*CELL};})();
{const g=new THREE.Group();g.position.set(CELL_GATE.x,.3,CELL_GATE.z);scene.add(g);const arch=new THREE.Mesh(new THREE.TorusGeometry(5,.55,12,40,Math.PI),new THREE.MeshStandardMaterial({color:'#b6eb9e',emissive:'#2c6a49',emissiveIntensity:.6}));g.add(arch);const core=new THREE.Mesh(new THREE.IcosahedronGeometry(2.2,1),new THREE.MeshStandardMaterial({color:'#6acdd2',wireframe:true}));core.position.y=3;g.add(core);const name=label(['Cell District','Live cells · instruments · enter E'],19,{size:65});name.position.y=11;g.add(name);}

// ---------- player: walk, look, aerial view ----------
const P = { x: PX, z: PZ + 22, yaw: Math.PI, pitch: -0.05, aerial: false, speed: 7 };
const keys = new Set();
addEventListener("keydown", e => { if (e.target.closest?.("input,textarea,select")) return; if(e.repeat && ["KeyE","KeyC","KeyB","KeyP","KeyV","KeyR","KeyH"].includes(e.code))return; if (mode === "cell") {
    if (e.code === "Escape") { cellWorld.closePanel(); closeOverlays(); document.exitPointerLock?.(); keys.clear(); return; }
    if (e.code === "KeyC") { keys.clear(); cellWorld.togglePanel(); return; }
    if (e.code === "KeyE") { keys.clear(); cellWorld.interact(P); return; }
    if (e.code === "KeyB") { if(cellWorld.panelOpen)return; openBook(cellWorld.selectedConcept || "membrane"); keys.clear(); return; }
    if (cellWorld.panelOpen || !book.hidden) return;
    if (e.code === "KeyV") { P.aerial=!P.aerial; return; }
    keys.add(e.code); return;
  } keys.add(e.code);
  if (e.code === "KeyB") toggleBook(); if (e.code === "KeyP") togglePhone(); if (e.code === "KeyV") P.aerial = !P.aerial; if (e.code === "Escape") closeOverlays(); if (e.code === "KeyH") $("help").hidden = !$("help").hidden; if (e.code === "KeyE") useE(); if (e.code === "KeyC" && mode === "park") toggleConsole(); if (e.code === "KeyR" && mode === "park") toggleRide(); });
addEventListener("keyup", e => keys.delete(e.code));
// Permission-free camera input, with independent keyboard and touch fallbacks.
const dragLook=bindDragLook(canvas,P,overlayOpen);
addEventListener("blur",()=>{keys.clear();dragLook.stop();touch.vx=touch.vz=0;});
document.addEventListener("visibilitychange",()=>{if(document.hidden){keys.clear();dragLook.stop();}});
// touch: left half = joystick, right half = look
const touch = { move: null, look: null, vx: 0, vz: 0 };
canvas.addEventListener("touchstart", e => { for (const t of e.changedTouches) { if (t.clientX < innerWidth / 2 && !touch.move) { touch.move = { id: t.identifier, x: t.clientX, y: t.clientY }; $("joy").style.cssText = `display:block;left:${t.clientX - 50}px;top:${t.clientY - 50}px`; } else if (!touch.look) touch.look = { id: t.identifier, x: t.clientX, y: t.clientY }; } }, { passive: true });
canvas.addEventListener("touchmove", e => { for (const t of e.changedTouches) {
  if (touch.move && t.identifier === touch.move.id) { const dx = (t.clientX - touch.move.x) / 50, dy = (t.clientY - touch.move.y) / 50, m = Math.min(1, Math.hypot(dx, dy)); const a = Math.atan2(dy, dx); touch.vx = Math.cos(a) * m; touch.vz = Math.sin(a) * m; $("knob").style.transform = `translate(${touch.vx * 30}px,${touch.vz * 30}px)`; }
  if (touch.look && t.identifier === touch.look.id) { P.yaw -= (t.clientX - touch.look.x) * 0.005; P.pitch = Math.max(-1.3, Math.min(1.2, P.pitch - (t.clientY - touch.look.y) * 0.005)); touch.look.x = t.clientX; touch.look.y = t.clientY; } } }, { passive: true });
canvas.addEventListener("touchcancel",()=>{touch.move=null;touch.look=null;touch.vx=touch.vz=0;$("joy").style.display="none";});
canvas.addEventListener("touchend", e => { for (const t of e.changedTouches) { if (touch.move && t.identifier === touch.move.id) { touch.move = null; touch.vx = touch.vz = 0; $("joy").style.display = "none"; } if (touch.look && t.identifier === touch.look.id) touch.look = null; } });

function blocked(x, z) {   // buildings stand on 13 m plinths; the player cannot walk through them
  if (mode === "cell") return cellWorld.blocked(x,z);
  if (mode === "park") { const b = park.bounds; return x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ; }
  const c = Math.floor(x / DW), r = Math.floor(z / DW), i = Math.floor((x - c * DW - BLV / 2) / CELL), j = Math.floor((z - r * DW - BLV / 2) / CELL);
  const lot = lots.get(`${c},${r},${i},${j}`); if (lot && Math.abs(x - lot.x) < 7 && Math.abs(z - lot.z) < 7) return true;
  if (Math.hypot(x - PX, z - PZ) < 10.5) return true;
  return x < minX - 30 || z < minZ - 30 || x > maxX + 30 || z > maxZ + 30;
}
function move(dt) {
  const yawInput=(keys.has("KeyL")?1:0)-(keys.has("KeyJ")?1:0),pitchInput=(keys.has("KeyI")?1:0)-(keys.has("KeyK")?1:0);
  P.yaw-=yawInput*1.8*dt;P.pitch=Math.max(-1.3,Math.min(1.2,P.pitch+pitchInput*1.4*dt));
  let f = 0, s = 0; if (keys.has("KeyW") || keys.has("ArrowUp")) f += 1; if (keys.has("KeyS") || keys.has("ArrowDown")) f -= 1; if (keys.has("KeyA") || keys.has("ArrowLeft")) s -= 1; if (keys.has("KeyD") || keys.has("ArrowRight")) s += 1;
  f -= touch.vz; s += touch.vx; const sp = P.speed * (keys.has("ShiftLeft") || keys.has("ShiftRight") ? 2.4 : 1) * (P.aerial ? 4 : 1);
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), dx = (fx * f + -fz * s) * sp * dt, dz = (fz * f + fx * s) * sp * dt;
  if (!blocked(P.x + dx, P.z)) P.x += dx; if (!blocked(P.x, P.z + dz)) P.z += dz;
}

// ---------- focus: walk up to a building to light its routes ----------
let focus = null; const fx = new THREE.Group(); scene.add(fx);
function clearFx() { fx.children.slice().forEach(o => { fx.remove(o); o.geometry?.dispose(); if (o.material?.map) o.material.map.dispose(); o.material?.dispose?.(); }); }
function ribbon(points, color, width, y, offset = 0) {   // flat strip along a street route
  const pos = [], idx = []; const n = points.length;
  for (let i = 0; i < n; i++) { const p = points[i], q = points[Math.min(n - 1, i + 1)], o = points[Math.max(0, i - 1)];
    const dir = new THREE.Vector3().subVectors(i < n - 1 ? q : p, i < n - 1 ? p : o).normalize(), nrm = new THREE.Vector3(-dir.z, 0, dir.x);
    const c = p.clone().addScaledVector(nrm, offset); pos.push(c.x + nrm.x * width / 2, y, c.z + nrm.z * width / 2, c.x - nrm.x * width / 2, y, c.z - nrm.z * width / 2);
    if (i < n - 1) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
}
function setFocus(c, force) {
  if (focus === c && !force) return; focus = c; clearFx(); renderCard();
  if (!c) return;
  ADJ[c.id].forEach((l, k) => { const o = byId[l.to], col = dist[o.d].color;
    const r = ribbon(route(c, o), col, 1.1, 0.05 + k * 0.002, (k % 5 - 2) * 0.9); fx.add(r);
    const A = new THREE.Vector3(c.x, 13, c.z), B = new THREE.Vector3(o.x, 13, o.z), mid = A.clone().lerp(B, 0.5); mid.y += 14 + A.distanceTo(B) * 0.12;
    const curve = new THREE.QuadraticBezierCurve3(A, mid, B); const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(48)), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.9 })); fx.add(line);
    const tag = label([l.rev ? `← ${l.rel}` : `${l.rel} →`, o.name], 15, { size: 58 }); tag.position.copy(curve.getPoint(0.5)); fx.add(tag); });
}

// ---------- the card under the view ----------
function renderCard() {
  const el = $("card"); if (!focus) { el.hidden = true; return; } el.hidden = false; const c = focus, d = dist[c.d];
  el.innerHTML = ""; const chip = document.createElement("span"); chip.className = "chip"; chip.style.background = d.color; chip.textContent = d.name;
  const h = document.createElement("h2"); h.textContent = c.name; const who = document.createElement("p"); who.className = "who"; who.textContent = c.who;
  const eq = document.createElement("p"); eq.className = "eq"; eq.textContent = c.eq || ""; const t = document.createElement("p"); t.textContent = c.text;
  const links = document.createElement("p"); links.className = "links"; links.textContent = `${ADJ[c.id].length} road${ADJ[c.id].length === 1 ? "" : "s"}: ` + ADJ[c.id].map(l => `${l.rev ? "←" : "→"} ${byId[l.to].name}`).join(" · ");
  const row = document.createElement("div"); row.className = "row";
  const b1 = button("Open in book (B)", () => openBook(c.id)), b2 = button("Connections (P)", () => openPhone("conn"));
  row.append(b1, b2); if (["fick","membrane","arrhenius","antibody","atp","inhibition"].includes(c.id)) row.append(button("Enter Cell District", () => openCellLab(c.id))); if (c.q) { const a = document.createElement("a"); a.href = `../study.html?q=${encodeURIComponent(c.q)}`; a.textContent = "Study atlas ↗"; a.target = "_blank"; a.rel = "noopener"; row.append(a); }
  el.append(chip, h, who, eq, t, links, row);
}
const button = (txt, fn) => { const b = document.createElement("button"); b.type = "button"; b.textContent = txt; b.onclick = fn; return b; };

// ---------- directions ----------
let nav = null; const navFx = new THREE.Group(); scene.add(navFx);
function navigate(id) { const c = byId[id]; nav = { c, path: routeFromPoint(P.x, P.z, c) }; drawNav(); closeOverlays(); toast(`Route to ${c.name}: follow the white line`); }
function drawNav() { navFx.children.slice().forEach(o => { navFx.remove(o); o.geometry.dispose(); o.material.dispose(); }); if (!nav) { $("navhud").hidden = true; return; } navFx.add(ribbon([new THREE.Vector3(P.x, 0, P.z), ...nav.path], "#ffffff", 1.6, 0.08)); }
function updateNav() {
  if (!nav) return; const d = Math.hypot(P.x - nav.c.x, P.z - nav.c.z);
  if (d < 16) { toast(`You've arrived: ${nav.c.name}`); nav = null; drawNav(); return; }
  let i = 0; while (i < nav.path.length - 1 && Math.hypot(nav.path[i].x - P.x, nav.path[i].z - P.z) < 5) i++;
  if (i > 0) { nav.path = nav.path.slice(i); drawNav(); }
  const next = nav.path[0], ang = Math.atan2(next.x - P.x, next.z - P.z) - Math.atan2(-Math.sin(P.yaw), -Math.cos(P.yaw));
  const rem = Math.round(pathLen([new THREE.Vector3(P.x, 0, P.z), ...nav.path]));
  $("navhud").hidden = false; $("navarrow").style.transform = `rotate(${-ang}rad)`; $("navtext").textContent = `${rem} m to ${nav.c.name}`;
}

// ---------- minimap ----------
const mini = $("mini"), mg = mini.getContext("2d"); let miniBase = null;
function drawMini(rebuild) {
  const w = mini.width, h = mini.height, s = Math.min(w / (W + 20), h / (H + 20)), ox = (w - W * s) / 2, oy = (h - H * s) / 2, X = x => ox + x * s, Y = z => oy + z * s;
  if (!miniBase || rebuild) { const off = document.createElement("canvas"); off.width = w; off.height = h; const g = off.getContext("2d"); g.fillStyle = "#08090b"; g.fillRect(0, 0, w, h);
    for (const [id, [c, r]] of Object.entries(SLOT)) { g.fillStyle = id === "plaza" ? "#1d1f24" : new THREE.Color(dist[id].color).lerp(new THREE.Color("#08090b"), 0.65).getStyle(); g.fillRect(X(c * DW + BLV / 2), Y(r * DW + BLV / 2), N * CELL * s, N * CELL * s); }
    g.strokeStyle = "#33353c"; g.lineWidth = 1; xs.forEach(x => { g.beginPath(); g.moveTo(X(x), Y(minZ)); g.lineTo(X(x), Y(maxZ)); g.stroke(); }); zs.forEach(z => { g.beginPath(); g.moveTo(X(minX), Y(z)); g.lineTo(X(maxX), Y(z)); g.stroke(); });
    for (const c of DATA.concepts) { g.fillStyle = dist[c.d].color; g.fillRect(X(c.x) - 2, Y(c.z) - 2, 4, 4); }
    miniBase = off; mini._map = { X, Y, s, ox, oy }; }
  mg.drawImage(miniBase, 0, 0);
  if (focus) { mg.strokeStyle = "#ffffff88"; mg.lineWidth = 1; for (const l of ADJ[focus.id]) { const o = byId[l.to]; mg.beginPath(); mg.moveTo(X(focus.x), Y(focus.z)); mg.lineTo(X(o.x), Y(o.z)); mg.stroke(); } }
  if (nav) { mg.strokeStyle = "#fff"; mg.lineWidth = 2; mg.beginPath(); mg.moveTo(X(P.x), Y(P.z)); nav.path.forEach(p => mg.lineTo(X(p.x), Y(p.z))); mg.stroke(); }
  mg.save(); mg.translate(X(P.x), Y(P.z)); mg.rotate(-P.yaw); mg.fillStyle = "#b9e3e6"; mg.beginPath(); mg.moveTo(0, -7); mg.lineTo(5, 5); mg.lineTo(-5, 5); mg.closePath(); mg.fill(); mg.restore();
}
mini.addEventListener("click", e => { const r = mini.getBoundingClientRect(), { ox, oy, s } = mini._map; const x = (e.clientX - r.left) * (mini.width / r.width), z = (e.clientY - r.top) * (mini.height / r.height);
  const wx = (x - ox) / s, wz = (z - oy) / s; let best = null; for (const c of DATA.concepts) { const d = Math.hypot(c.x - wx, c.z - wz); if (!best || d < best.d) best = { c, d }; } if (best && best.d < 30) navigate(best.c.id); });

// ---------- book: every concept as a readable page ----------
const book = $("book"), list = $("bookList"), page = $("bookPage"), bq = $("bookSearch");
function renderList() {
  const t = bq.value.trim().toLowerCase(); list.innerHTML = "";
  for (const d of DATA.districts) { const items = DATA.concepts.filter(c => c.d === d.id && (!t || (c.name + " " + c.who + " " + c.text + " " + (c.eq || "")).toLowerCase().includes(t))); if (!items.length) continue;
    const h = document.createElement("h3"); h.textContent = d.name; h.style.borderColor = d.color; list.append(h);
    for (const c of items) { const b = button(c.name, () => openBook(c.id)); b.className = "entry"; b.dataset.id = c.id; list.append(b); } }
}
bq.oninput = renderList;
function openBook(id) {
  const c = byId[id] || focus || DATA.concepts[0]; book.hidden = false; $("phone").hidden = true; renderList();
  page.innerHTML = ""; const d = dist[c.d];
  const chip = document.createElement("span"); chip.className = "chip"; chip.style.background = d.color; chip.textContent = d.name;
  const h = document.createElement("h2"); h.textContent = c.name; const who = document.createElement("p"); who.className = "who"; who.textContent = "Discovered or formalised by " + c.who;
  const eq = document.createElement("p"); eq.className = "eq"; eq.textContent = c.eq || ""; const t = document.createElement("p"); t.textContent = c.text;
  const kind = document.createElement("p"); kind.className = "who"; kind.textContent = { law: "Built as a monument carrying its law.", structure: "Built as a scale model of the structure.", process: "Built as a moving loop: it is a process.", molecule: "Built as a molecule you can walk around.", disorder: "Built as a figure surrounded by its signs.", tool: "Built as the instrument itself.", idea: "Built as a pavilion: it is an idea." }[c.kind];
  const h3 = document.createElement("h3"); h3.textContent = `Roads from here (${ADJ[c.id].length})`; const ul = document.createElement("ul");
  for (const l of ADJ[c.id]) { const o = byId[l.to], li = document.createElement("li"); const go = button("Go", () => navigate(o.id)), read = button(o.name, () => openBook(o.id)); read.className = "link";
    const rel = document.createElement("b"); rel.textContent = (l.rev ? "← " : "→ ") + l.rel + " "; const why = document.createElement("span"); why.textContent = " " + l.why + (l.e.user ? " (your road)" : "");
    li.append(rel, read, why, go); ul.append(li); }
  page.append(chip, h, who, eq, t, kind, h3, ul);
  if (c.q) { const a = document.createElement("a"); a.href = `../study.html?q=${encodeURIComponent(c.q)}`; a.target = "_blank"; a.rel = "noopener"; a.textContent = "Read the related notes in the Study atlas ↗"; page.append(a); }
  if (["fick","membrane","arrhenius","antibody","atp","inhibition"].includes(c.id)) page.append(button("Enter Cell District", () => openCellLab(c.id)));
  page.append(button("Walk me there", () => navigate(c.id)));
  list.querySelectorAll(".entry").forEach(b => b.classList.toggle("on", b.dataset.id === c.id)); page.scrollTop = 0; page.focus();
}
function toggleBook() { if (book.hidden) openBook(focus?.id); else book.hidden = true; }

// ---------- phone: connections, directions, quiz, edit ----------
const phone = $("phone"), pbody = $("phoneBody");
document.querySelectorAll("#phone [data-tab]").forEach(b => b.onclick = () => openPhone(b.dataset.tab));
function togglePhone() { if (phone.hidden) openPhone("ask"); else phone.hidden = true; }
function openPhone(tab) {
  phone.hidden = false; book.hidden = true; document.exitPointerLock?.(); pbody.innerHTML = "";
  document.querySelectorAll("#phone [data-tab]").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === tab));
  ({ ask: phoneAsk, conn: phoneConn, dir: phoneDir, quiz: phoneQuiz, edit: phoneEdit })[tab]();
}
// Ask: the live AI guide (web search) when the site's /api/ask is set up; otherwise answers from the field guide.
const askLog = [];   // this visit's questions, newest first
const STOP = new Set("what which where when does have with that this from about into your their there they them what's how why who is are the and for".split(" "));
function offlineAnswer(q) {
  const words = q.toLowerCase().match(/[a-z0-9]+/g)?.filter(w => w.length > 2 && !STOP.has(w)) || [];
  const scored = DATA.concepts.map(c => { const hay = `${c.name} ${c.name} ${c.who} ${c.text} ${c.q || ""}`.toLowerCase(); return [words.reduce((s, w) => s + (hay.includes(w) ? 1 : 0), 0), c]; })
    .filter(([n]) => n > 0).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([, c]) => c);
  return scored.length ? { a: `${scored[0].name}: ${scored[0].text}`, related: scored, meta: "Live guide offline · answered from the field guide" }
                       : { a: "No building in the city matches that yet. Try the Directions tab, or ask about a concept by name.", related: [], meta: "Live guide offline" };
}
function phoneAsk() {
  pbody.append(heading("Ask the guide"));
  const f = document.createElement("form"), inp = document.createElement("input"), go = button("Ask", null), out = document.createElement("div");
  inp.type = "search"; inp.maxLength = 1000; inp.setAttribute("aria-label", "Your question"); inp.placeholder = focus ? `Ask about ${focus.name}…` : "Ask any science or brain question…";
  go.type = "submit"; f.className = "row"; inp.style.flex = "1"; f.append(inp, go); pbody.append(f, out);
  const show = () => { out.innerHTML = ""; for (const x of askLog) { const d = document.createElement("div"); d.className = "ask";
    const qq = document.createElement("b"); qq.textContent = x.q; const a = document.createElement("p"); a.textContent = x.a; d.append(qq, a);
    if (window.askSources && x.r) askSources(d, x.r);
    for (const c of x.related || []) { const b = button(`${c.name} · walk there`, () => navigate(c.id)); b.className = "entry"; d.append(b); }
    if (x.meta) { const m = document.createElement("small"); m.textContent = x.meta; d.append(m); } out.append(d); } };
  f.onsubmit = async e => { e.preventDefault(); const q = inp.value.trim(); if (!q) return; inp.value = ""; const x = { q, a: "Searching papers and the web…" }; askLog.unshift(x); show();
    const where = mode === "park" ? "in Nephron Park, a walkable nephron with a control desk for hydration, glucose, ADH, aldosterone and drugs"
      : focus ? `standing at the building "${focus.name}" in the ${dist[focus.d].name} district (${focus.who}${focus.eq ? "; " + focus.eq : ""}): ${focus.text}` : "walking the streets of Biochem City";
    const r = window.askAI ? await window.askAI({ question: q, context: `The viewer is ${where}.`, page: "Biochem City" }) : null;
    if (r && r.text) Object.assign(x, { a: r.text, r, meta: r.model ? `Answered by ${r.model} from Wikipedia and research papers · educational, not medical advice` : "" }); else Object.assign(x, offlineAnswer(q));
    if (out.isConnected) show(); };
  show(); inp.focus();
}
function phoneConn() {
  if (!focus) { pbody.append(para("Walk up to a building to see its roads.")); return; }
  pbody.append(heading(focus.name));
  for (const l of ADJ[focus.id]) { const o = byId[l.to], d = document.createElement("div"); d.className = "conn";
    const s = document.createElement("span"); s.className = "dot"; s.style.background = dist[o.d].color;
    const tx = document.createElement("div"); const b = document.createElement("b"); b.textContent = `${l.rev ? "←" : "→"} ${l.rel} · ${o.name}`; const w = document.createElement("p"); w.textContent = l.why; tx.append(b, w);
    d.append(s, tx, button("Walk me there", () => navigate(o.id))); pbody.append(d); }
}
function phoneDir() {
  pbody.append(heading("Where to?")); const inp = document.createElement("input"); inp.type = "search"; inp.placeholder = "Search concepts or discoverers"; inp.id = "dirSearch"; inp.setAttribute("aria-label", "Search destinations");
  const res = document.createElement("div"); pbody.append(inp, res);
  const show = () => { res.innerHTML = ""; const t = inp.value.trim().toLowerCase(); DATA.concepts.filter(c => !t || (c.name + " " + c.who).toLowerCase().includes(t)).slice(0, 30).forEach(c => { const b = button(`${c.name} · ${dist[c.d].name}`, () => navigate(c.id)); b.className = "entry"; res.append(b); }); };
  inp.oninput = show; show(); inp.focus(); if (nav) pbody.prepend(button(`Stop route to ${nav.c.name}`, () => { nav = null; drawNav(); openPhone("dir"); }));
}
let quizScore = JSON.parse(localStorage.getItem("biochem-city-quiz") || '{"right":0,"asked":0}');
function phoneQuiz() {
  const pick = a => a[Math.floor(Math.random() * a.length)], shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1]);
  const base = focus && Math.random() < 0.6 ? focus : pick(DATA.concepts); let q, right, wrong;
  const type = pick(["who", "road", ...(base.eq ? ["eq"] : [])]);
  if (type === "who") { q = `Who is credited with “${base.name}”?`; right = base.who; wrong = shuffle(DATA.concepts.filter(c => c.who !== base.who)).slice(0, 3).map(c => c.who); }
  else if (type === "eq") { q = `Which concept is this: ${base.eq}`; right = base.name; wrong = shuffle(DATA.concepts.filter(c => c !== base && c.eq)).slice(0, 3).map(c => c.name); }
  else { const l = pick(ADJ[base.id]); q = `${base.name} ${l.rev ? "is linked from" : l.rel} … which concept?`; right = byId[l.to].name; const linked = new Set(ADJ[base.id].map(x => x.to)); wrong = shuffle(DATA.concepts.filter(c => !linked.has(c.id) && c !== base)).slice(0, 3).map(c => c.name); }
  pbody.append(heading("Quiz"), para(q)); const opts = shuffle([right, ...wrong]);
  for (const o of opts) { const b = button(o, () => { const ok = o === right; quizScore.asked++; if (ok) quizScore.right++; localStorage.setItem("biochem-city-quiz", JSON.stringify(quizScore));
    pbody.querySelectorAll(".opt").forEach(x => { x.disabled = true; if (x.textContent === right) x.classList.add("right"); }); if (!ok) b.classList.add("wrong");
    pbody.append(para(ok ? "Right." : `Not quite: ${right}.`), para(`Score ${quizScore.right} / ${quizScore.asked}`), button("Next question", () => openPhone("quiz")), button(`Read about ${base.name}`, () => openBook(base.id))); }); b.className = "opt"; pbody.append(b); }
}
function phoneEdit() {
  pbody.append(heading("Edit the roads"), para("Add or remove a road from the building you are standing at. Edits stay in this browser; export them to keep or share."));
  if (focus) {
    const dl = document.createElement("datalist"); dl.id = "conceptNames"; DATA.concepts.forEach(c => { const o = document.createElement("option"); o.value = c.name; dl.append(o); });
    const to = document.createElement("input"); to.setAttribute("list", "conceptNames"); to.placeholder = "Connect to…"; to.setAttribute("aria-label", "Concept to connect to");
    const rel = document.createElement("input"); rel.placeholder = "Relation, e.g. explains"; rel.setAttribute("aria-label", "Relation");
    const why = document.createElement("input"); why.placeholder = "Mechanism in one line"; why.setAttribute("aria-label", "Mechanism");
    pbody.append(heading(`From ${focus.name}`), dl, to, rel, why, button("Add road", () => { const o = DATA.concepts.find(c => c.name === to.value); if (!o || o === focus) return toast("Pick a concept from the list");
      if (ADJ[focus.id].some(l => l.to === o.id)) return toast("Those two are already connected"); edits.add.push({ a: focus.id, b: o.id, rel: rel.value.trim() || "relates to", why: why.value.trim() || "Added by you." }); saveEdits(); toast("Road added"); openPhone("edit"); }));
    for (const l of ADJ[focus.id]) { const d = document.createElement("div"); d.className = "conn"; d.append(para(`${l.rev ? "←" : "→"} ${l.rel} · ${byId[l.to].name}`), button("Remove", () => { const k = pairKey(focus.id, l.to);
      if (l.e.user) edits.add = edits.add.filter(e => pairKey(e.a, e.b) !== k); else edits.del.push(k); saveEdits(); openPhone("edit"); })); pbody.append(d); }
  } else pbody.append(para("Walk up to a building first."));
  const io = document.createElement("div"); io.className = "row";
  io.append(button("Export edits", () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(edits, null, 1)], { type: "application/json" })); a.download = "biochem-city-edits.json"; a.click(); }),
    button("Import edits", () => { const f = document.createElement("input"); f.type = "file"; f.accept = ".json,application/json"; f.onchange = async () => { try { const j = JSON.parse(await f.files[0].text()); if (!Array.isArray(j.add) || !Array.isArray(j.del)) throw 0; edits = j; saveEdits(); toast("Edits imported"); openPhone("edit"); } catch { toast("That file is not a Biochem City edits file"); } }; f.click(); }),
    button("Reset to original", () => { if (confirm("Remove all your road edits?")) { edits = { add: [], del: [] }; saveEdits(); openPhone("edit"); } }));
  pbody.append(io, para(`${edits.add.length} roads added, ${edits.del.length} removed.`));
}
const para = t => { const p = document.createElement("p"); p.textContent = t; return p; }, heading = t => { const h = document.createElement("h3"); h.textContent = t; return h; };
const overlayOpen = () => (mode === "cell" && cellWorld.panelOpen) || !book.hidden || !phone.hidden || !$("ncPanel").hidden || !$("help").hidden;
function closeOverlays() { book.hidden = true; phone.hidden = true; $("help").hidden = true; $("ncPanel").hidden = true; }
document.querySelectorAll("[data-close]").forEach(b => b.onclick = closeOverlays);
$("btnBook").onclick = () => mode === "park" ? openNephronBook(parkFocus?.id || "model") : toggleBook(); $("btnPhone").onclick = () => togglePhone(); $("btnAerial").onclick = () => { P.aerial = !P.aerial; };
const toast = t => { const el = $("toast"); el.textContent = t; el.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => el.hidden = true, 3200); };

// ---------- Nephron Park ----------
let mode = "city", parkFocus = null, ride = null, cityPos = null;
document.head.append(Object.assign(document.createElement("style"), { textContent: CONSOLE_CSS }));
const park = buildPark({ label, textCanvas, mobile });
let cellCityPos=null;
const cellWorld = buildCellWorld({label,onExit:leaveCellWorld,onBook:id=>openBook(id)});
function leaveCellWorld() { cellWorld.leave(); mode="city"; Object.assign(P,cellCityPos||{x:CELL_GATE.x,z:CELL_GATE.z+14,yaw:0,speed:7}); $("hud").hidden=false; $("tools").hidden=false; keys.clear(); touch.vx=touch.vz=0; document.exitPointerLock?.(); }

const nc = mountConsole($("ncBody"), { onChange: r => park.update(r), onBook: id => openNephronBook(id) });
function toggleConsole() { const p = $("ncPanel"); p.hidden = !p.hidden; if (!p.hidden) { book.hidden = true; phone.hidden = true; document.exitPointerLock?.(); } }
$("btnConsole").onclick = toggleConsole; $("btnRide").onclick = () => toggleRide(); $("btnEnter").onclick = () => useE();
function useE() {
  if (mode === "city" && Math.hypot(P.x-CELL_GATE.x,P.z-CELL_GATE.z)<14) { openCellLab(); return; }

  if (mode === "city" && Math.hypot(P.x - PORTAL.x, P.z - PORTAL.z) < 14) { cityPos = { x: P.x, z: P.z, yaw: P.yaw }; mode = "park"; Object.assign(P, park.spawn, { pitch: 0.12, aerial: false }); setFocus(null); nav = null; drawNav(); scene.fog && 0;
    toast("Nephron Park: walk down from cortex to papilla. C opens the control desk, R rides along with the filtrate, E at the arch leaves."); }
  else if (mode === "park" && Math.hypot(P.x - park.exitAt.x, P.z - park.exitAt.z) < 10) { mode = "city"; ride = null; Object.assign(P, cityPos || { x: PORTAL.x, z: PORTAL.z + 14, yaw: 0 }); $("card").hidden = true; parkFocus = null; }
}
function toggleRide() { ride = ride ? null : { u: 0 }; toast(ride ? "Riding with the filtrate from Bowman's space to the urine. R again to stop." : "Ride stopped"); }
function openNephronBook(id) {
  const b = NEPHRON_BOOK[id] || NEPHRON_BOOK.model; book.hidden = false; phone.hidden = true; $("ncPanel").hidden = true; list.innerHTML = "";
  const h = document.createElement("h3"); h.textContent = "Nephron Park"; h.style.borderColor = "#8fd3c7"; list.append(h);
  for (const [k, v] of Object.entries(NEPHRON_BOOK)) { const e = button(v.title, () => openNephronBook(k)); e.className = "entry" + (k === id ? " on" : ""); list.append(e); }
  const R = nc.result, si = SEGMENT_PAGES.indexOf(id); page.innerHTML = "";
  const chip = document.createElement("span"); chip.className = "chip"; chip.style.background = "#8fd3c7"; chip.textContent = "Nephron Park";
  const t = document.createElement("h2"); t.textContent = b.title; page.append(chip, t);
  if (si > 0) { const r = R.reab[si - 1]; page.append(para(`Right now: ${Math.round(R.flow[si - 1])} → ${R.flow[si] < 10 ? R.flow[si].toFixed(1) : Math.round(R.flow[si])} mL/min; ${Math.round(R.osm[si - 1])} → ${Math.round(R.osm[si])} mOsm/kg; reabsorbs ${(r.na * 100).toFixed(1)}% of filtered Na⁺ and ${(r.water * 100).toFixed(1)}% of filtered water.`)); }
  b.body.forEach(x => page.append(para(x))); page.append(button("Open the control desk", () => { book.hidden = true; toggleConsole(); })); page.scrollTop = 0;
}
function parkCard() {
  const el = $("card"); const n = park.nearest(P.x, P.z);
  if (!n) { if (parkFocus) { el.hidden = true; parkFocus = null; } return; }
  if (parkFocus && parkFocus.id === n.segment.id) return; parkFocus = n.segment; const R = nc.result, b = NEPHRON_BOOK[n.segment.id], si = SEGMENT_PAGES.indexOf(n.segment.id);
  el.hidden = false; el.innerHTML = ""; const chip = document.createElement("span"); chip.className = "chip"; chip.style.background = "#8fd3c7"; chip.textContent = "Nephron Park";
  const h = document.createElement("h2"); h.textContent = b?.title || n.segment.name; const eq = document.createElement("p"); eq.className = "eq"; eq.textContent = n.segment.carriers.join(" · ");
  const v = si > 0 ? para(`${Math.round(R.osm[si - 1])} → ${Math.round(R.osm[si])} mOsm/kg · ${(R.reab[si - 1].na * 100).toFixed(1)}% of filtered Na⁺ and ${(R.reab[si - 1].water * 100).toFixed(1)}% of water reabsorbed here`) : para(`Filters ${Math.round(R.gfr)} mL/min of plasma`);
  const row = document.createElement("div"); row.className = "row"; row.append(button("Read more (B)", () => openNephronBook(n.segment.id)), button("Control desk (C)", toggleConsole));
  el.append(chip, h, eq, v, para(b ? b.body[0] : n.segment.does), row);
}

// ---------- loop ----------
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener("resize", resize); resize();
const clock = new THREE.Clock(); let miniT = 0;
let lastRenderAt=0;
renderer.setAnimationLoop((now) => {
  if(now-lastRenderAt<1000/(mobile?24:30))return;lastRenderAt=now;
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  if (mode === "cell") {
    if (!overlayOpen()) move(dt);
    cellWorld.update(overlayOpen()?0:dt,P,camera);
    $("parkTools").hidden=true; $("mini").hidden=true; $("btnEnter").hidden=true;
    renderer.render(cellWorld.currentScene,camera);return;
  }
  hands.update(dt, !phone.hidden, phone, t);
  if (mode === "park") {
    if (!overlayOpen() && !ride) move(dt);
    if (ride) { const i = park.segOfU(ride.u), fl = nc.result.flow[i] / nc.result.flow[0]; ride.u = Math.min(1, ride.u + dt * (0.004 + 0.016 * Math.sqrt(fl)));
      const p = park.curve.getPointAt(ride.u), q = park.curve.getPointAt(Math.min(1, ride.u + 0.01)); camera.position.set(p.x, p.y + 0.3, p.z); camera.lookAt(q.x, q.y + 0.2, q.z); P.x = p.x; P.z = p.z; if (ride.u >= 1) { ride = null; toast("You reached the urine. Walk back up with WASD."); } }
    else { camera.position.set(P.x, 1.7, P.z); camera.rotation.set(P.pitch, P.yaw, 0, "YXZ"); }
    park.tick(dt, t); parkCard(); $("btnEnter").hidden = Math.hypot(P.x - park.exitAt.x, P.z - park.exitAt.z) > 10; $("btnEnter").textContent = "Exit (E)";
    $("parkTools").hidden = false; $("mini").hidden = true; renderer.render(park.scene, camera); hands.render(); return;
  }
  $("parkTools").hidden = true; $("mini").hidden = false; $("btnEnter").hidden = Math.hypot(P.x - PORTAL.x, P.z - PORTAL.z) > 14; $("btnEnter").textContent = "Enter Nephron Park (E)";
  if (Math.hypot(P.x-CELL_GATE.x,P.z-CELL_GATE.z)<14) { $("btnEnter").hidden=false; $("btnEnter").textContent="Enter Cell District (E)"; }
  if (!overlayOpen()) move(dt);
  if (P.aerial) { camera.position.set(P.x, 150, P.z + 110); camera.lookAt(P.x, 0, P.z - 10); }
  else { camera.position.set(P.x, 1.7, P.z); camera.rotation.set(P.pitch, P.yaw, 0, "YXZ"); }
  sun.position.set(P.x + 60, 120, P.z + 40); sun.target.position.set(P.x, 0, P.z);
  let near = null, nd = Infinity; const vx = -Math.sin(P.yaw), vz = -Math.cos(P.yaw);
  for (const B of built) { const dx = B.c.x - P.x, dz = B.c.z - P.z, d = Math.hypot(dx, dz); if (d < 140) B.b.tick(t); const vis = P.aerial ? 0 : Math.max(0, Math.min(1, (90 - d) / 30)); B.nm.material.opacity = vis; B.nm.visible = vis > 0.01;
    if (d < 20) { const facing = (dx * vx + dz * vz) / (d || 1), score = d * (1.6 - 0.6 * facing); if (score < nd) { nd = score; near = B.c; } } }   // prefer the building you face
  if (!P.aerial) setFocus(near); jet.scale.y = 1 + 0.08 * Math.sin(t * 6);
  updateNav(); if ((miniT += dt) > 0.1) { miniT = 0; drawMini(); }
  renderer.render(scene, camera); hands.render();
});
$("loading").remove();
if (!localStorage.getItem("biochem-city-seen")) { $("help").hidden = false; localStorage.setItem("biochem-city-seen", "1"); }
window.__city = { snap: () => { hands.update(1, !phone.hidden, phone, 0); renderer.render(mode === "cell" ? cellWorld.currentScene : mode === "park" ? park.scene : scene, camera); hands.render(); return canvas.toDataURL("image/png"); }, DATA, byId, ADJ: () => ADJ, P, route, navigate, openBook, openPhone, setFocus, BOULEVARDS, lots, focus: () => focus, edits: () => edits, nav: () => nav, PORTAL, park, nc, useE, mode: () => mode, cellWorld, openCellLab, toggleRide, openNephronBook };   // test handle

// Enter the live district in the same renderer while preserving the city position.
function openCellLab(concept = focus?.id || 'membrane') {
  if (mode !== "cell") cellCityPos={x:P.x,z:P.z,yaw:P.yaw,pitch:P.pitch,speed:P.speed};
  closeOverlays(); keys.clear();touch.vx=touch.vz=0;setFocus(null);nav=null;drawNav();
  mode="cell";Object.assign(P,cellWorld.spawn);cellWorld.enter(concept);$("hud").hidden=true;$("tools").hidden=true;document.exitPointerLock?.();
}
$('btnCellLab').onclick=()=>openCellLab();

const requestedConcept=new URLSearchParams(location.search).get('concept');
if(requestedConcept && byId[requestedConcept]) { $('help').hidden=true; openBook(requestedConcept); }
