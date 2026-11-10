// Buildings for Biochem City: each concept is built as what it is.
// Generic shapes by kind (law, structure, process, molecule, disorder, tool, idea) plus bespoke models for landmark concepts.
// Every builder returns { group, tick(t) } with the model centred on its lot (lot is about 18 m square).
import * as THREE from "three";

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.1, ...o });
const glow = (color, k = 0.35) => mat(color, { emissive: color, emissiveIntensity: k });
const mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; };

export function textCanvas(lines, { w = 1024, h = 256, bg = "rgba(0,0,0,0)", fg = "#f2f2f2", font = "Poppins, sans-serif", size = 64, weight = 300, align = "center" } = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d");
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = align; g.textBaseline = "middle";
  const L = Array.isArray(lines) ? lines : [lines];
  L.forEach((t, i) => { const s = i === 0 ? size : size * 0.62; g.font = `${i === 0 ? weight : 400} ${s}px ${font}`;
    let txt = t; while (g.measureText(txt).width > w - 40 && txt.length > 4) txt = txt.slice(0, -2);
    if (txt !== t) txt = txt.slice(0, -1) + "…";
    g.fillText(txt, align === "center" ? w / 2 : 20, h / 2 + (i - (L.length - 1) / 2) * size * 0.95); });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; return tex;
}
export function label(lines, width = 14, o = {}) {   // camera-facing name label
  const tex = textCanvas(lines, o); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  const asp = (o.h || 256) / (o.w || 1024); s.scale.set(width, width * asp, 1); return s;
}
function plinth(color, w = 12, h = 0.8) { return mesh(new THREE.BoxGeometry(w, h, w), mat("#1e1e22"), 0, h / 2, 0); }

// ---------- generic kinds ----------
function law(c, color) {   // monument: a slab carrying the equation
  const g = new THREE.Group(); g.add(plinth(color));
  const slab = mesh(new THREE.BoxGeometry(9, 9, 1.2), mat(color, { roughness: 0.4 }), 0, 5.3, 0); g.add(slab);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 4.2), new THREE.MeshBasicMaterial({ map: textCanvas([c.eq || c.name], { size: 58, bg: "#0b0b0d", fg: "#f2f2f2", font: "Georgia, serif", weight: 400 }), transparent: false }));
  face.position.set(0, 5.6, 0.61); g.add(face); const back = face.clone(); back.rotation.y = Math.PI; back.position.z = -0.61; g.add(back);
  return { group: g, tick() {} };
}
function structure(c, color) {   // scale model under a glass case
  const g = new THREE.Group(); g.add(plinth(color));
  const core = mesh(new THREE.TorusKnotGeometry(2.4, 0.7, 90, 12, 2, 3), glow(color, 0.25), 0, 5, 0); g.add(core);
  const glass = mesh(new THREE.BoxGeometry(9, 8, 9), new THREE.MeshPhysicalMaterial({ color: "#9fb8c8", transparent: true, opacity: 0.12, roughness: 0.05, transmission: 0.2 }), 0, 4.8, 0); glass.castShadow = false; g.add(glass);
  return { group: g, tick(t) { core.rotation.y = t * 0.3; } };
}
function process(c, color) {   // a loop of moving parts
  const g = new THREE.Group(); g.add(plinth(color));
  const ring = mesh(new THREE.TorusGeometry(4, 0.25, 8, 64), mat("#3a3a40"), 0, 4, 0); ring.rotation.x = Math.PI / 2; g.add(ring);
  const beads = []; for (let i = 0; i < 8; i++) { const b = mesh(new THREE.SphereGeometry(0.75, 16, 12), glow(color, 0.5)); g.add(b); beads.push(b); }
  const hub = mesh(new THREE.CylinderGeometry(0.4, 0.4, 7, 10), mat("#2a2a2e"), 0, 3.5, 0); g.add(hub);
  return { group: g, tick(t) { beads.forEach((b, i) => { const a = t * 0.8 + i * Math.PI / 4; b.position.set(4 * Math.cos(a), 4 + 0.5 * Math.sin(a * 2), 4 * Math.sin(a)); }); } };
}
function molecule(c, color) {   // ball-and-stick cluster
  const g = new THREE.Group(); g.add(plinth(color)); const m = new THREE.Group(); m.position.y = 5; g.add(m);
  const pts = [[0, 0, 0], [2.2, 1, 0], [-2, 1.2, 0.6], [0.4, -1.6, 1.8], [0.3, 1.4, -2.2], [3.6, 2.6, 0.8]];
  const atomCols = [color, "#e8e8e8", "#e05a5a", "#5a7be0", color, "#e8e8e8"];
  pts.forEach((p, i) => m.add(mesh(new THREE.SphereGeometry(i === 0 ? 1.1 : 0.75, 20, 14), glow(atomCols[i], 0.2), ...p)));
  [[0, 1], [0, 2], [0, 3], [0, 4], [1, 5]].forEach(([a, b]) => { const A = new THREE.Vector3(...pts[a]), B = new THREE.Vector3(...pts[b]);
    const s = mesh(new THREE.CylinderGeometry(0.18, 0.18, A.distanceTo(B), 8), mat("#bbbbbb")); s.position.copy(A).lerp(B, 0.5); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); m.add(s); });
  return { group: g, tick(t) { m.rotation.y = t * 0.4; m.position.y = 5 + 0.3 * Math.sin(t); } };
}
function disorder(c, color) {   // a figure with sign boards around it
  const g = new THREE.Group(); g.add(plinth(color));
  const body = mesh(new THREE.CapsuleGeometry(1.1, 3, 6, 12), mat("#9a9aa2"), 0, 3.6, 0); g.add(body);
  const head = mesh(new THREE.SphereGeometry(1, 18, 14), mat("#b4b4bc"), 0, 6.6, 0); g.add(head);
  const signs = new THREE.Group(); g.add(signs);
  for (let i = 0; i < 3; i++) { const p = mesh(new THREE.BoxGeometry(3.2, 1.6, 0.15), glow(color, 0.4)); const a = i * 2 * Math.PI / 3; p.position.set(3.6 * Math.cos(a), 4.5 + i * 0.6, 3.6 * Math.sin(a)); p.lookAt(0, 4.5, 0); signs.add(p); }
  return { group: g, tick(t) { signs.rotation.y = t * 0.25; head.rotation.z = 0.08 * Math.sin(t * 2.3); } };
}
function tool(c, color) {   // an instrument: a scanner ring on a stand
  const g = new THREE.Group(); g.add(plinth(color));
  const ring = mesh(new THREE.TorusGeometry(3.2, 1.1, 16, 48), mat("#d9dde2", { roughness: 0.3 }), 0, 5, 0); g.add(ring);
  const inner = mesh(new THREE.TorusGeometry(2.1, 0.12, 8, 48), glow(color, 0.9), 0, 5, 0); g.add(inner);
  const bed = mesh(new THREE.BoxGeometry(1.6, 0.4, 8), mat("#2c2c30"), 0, 3.4, 0); g.add(bed);
  return { group: g, tick(t) { inner.rotation.z = t * 1.5; } };
}
function idea(c, color) {   // a pavilion: columns and a roof
  const g = new THREE.Group(); g.add(plinth(color));
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.add(mesh(new THREE.CylinderGeometry(0.35, 0.35, 6, 10), mat("#e7e3da"), 4 * Math.cos(a), 3.8, 4 * Math.sin(a))); }
  g.add(mesh(new THREE.ConeGeometry(5.6, 2.6, 6), mat(color), 0, 8.1, 0));
  const orb = mesh(new THREE.IcosahedronGeometry(1.2, 1), glow(color, 0.8), 0, 4, 0); g.add(orb);
  return { group: g, tick(t) { orb.rotation.y = t; orb.position.y = 4 + 0.4 * Math.sin(t * 1.3); } };
}

// ---------- bespoke landmarks ----------
const curveTube = (fn, n, r, m) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: n }, (_, i) => fn(i / (n - 1)))), n * 2, r, 8, false), m);
const SPECIAL = {
  dna(c, color) { const g = new THREE.Group(); g.add(plinth(color)); const h = new THREE.Group(); g.add(h);
    h.add(curveTube(u => new THREE.Vector3(2.2 * Math.cos(u * 12), 1 + u * 11, 2.2 * Math.sin(u * 12)), 80, 0.28, glow("#5ab0ff", 0.4)));
    h.add(curveTube(u => new THREE.Vector3(2.2 * Math.cos(u * 12 + Math.PI), 1 + u * 11, 2.2 * Math.sin(u * 12 + Math.PI)), 80, 0.28, glow("#ff7a59", 0.4)));
    const pc = ["#f2e394", "#a8e6a3", "#e8d1ff", "#f19c9c"];
    for (let i = 0; i < 20; i++) { const u = i / 19, a = u * 12, y = 1 + u * 11; const r = mesh(new THREE.CylinderGeometry(0.12, 0.12, 4.4, 6), glow(pc[i % 4], 0.3), 0, y, 0); r.rotation.z = Math.PI / 2; r.rotation.y = -a; h.add(r); }
    return { group: g, tick(t) { h.rotation.y = t * 0.3; } }; },
  membrane(c, color) { const g = new THREE.Group(); g.add(plinth(color)); const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.32, 10, 8), glow(color, 0.3), 2 * 13 * 13); let k = 0; const M = new THREE.Matrix4();
    for (const y of [3.2, 5.4]) for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++) heads.setMatrixAt(k++, M.makeTranslation(-4.8 + i * 0.8, y, -4.8 + j * 0.8)); g.add(heads);
    const core = mesh(new THREE.BoxGeometry(10.2, 1.6, 10.2), mat("#e9d9a6", { transparent: true, opacity: 0.55 }), 0, 4.3, 0); g.add(core);
    const pore = mesh(new THREE.CylinderGeometry(0.9, 0.9, 3.4, 16, 1, true), glow("#5ab0ff", 0.5), 0, 4.3, 0); g.add(pore);
    const ion = mesh(new THREE.SphereGeometry(0.4, 12, 10), glow("#ffffff", 1)); g.add(ion);
    return { group: g, tick(t) { ion.position.set(0, 1.5 + ((t * 1.2) % 6), 0); } }; },
  atpsynthase(c, color) { const g = new THREE.Group(); g.add(plinth(color)); const mem = mesh(new THREE.BoxGeometry(11, 1.2, 11), mat("#e9d9a6", { transparent: true, opacity: 0.5 }), 0, 2.4, 0); g.add(mem);
    const rotor = new THREE.Group(); rotor.position.y = 2.4; g.add(rotor);
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; rotor.add(mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.6, 10), glow(color, 0.4), 1.8 * Math.cos(a), 0, 1.8 * Math.sin(a))); }
    rotor.add(mesh(new THREE.CylinderGeometry(0.35, 0.35, 5, 10), mat("#cccccc"), 0, 2.6, 0));
    const head = new THREE.Group(); head.position.y = 6.5; g.add(head);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; head.add(mesh(new THREE.SphereGeometry(1.15, 16, 12), glow(i % 2 ? "#f2e394" : "#f5b971", 0.25), 1.4 * Math.cos(a), 0, 1.4 * Math.sin(a))); }
    g.add(mesh(new THREE.BoxGeometry(0.5, 6, 0.5), mat("#888"), 3.4, 4.6, 0));
    return { group: g, tick(t) { rotor.rotation.y = t * 2.2; } }; },
  krebs(c, color) { const r = process(c, color); const g = r.group; const L = label(["citrate → isocitrate → α-KG → succinyl-CoA", "succinate → fumarate → malate → oxaloacetate"], 11, { size: 40 }); L.position.y = 9.5; g.add(L); return r; },
  synapse(c, color) { const g = new THREE.Group(); g.add(plinth(color)); const pre = mesh(new THREE.SphereGeometry(2.6, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.55), mat("#d6c6f5"), 0, 9, 0); pre.rotation.x = Math.PI; g.add(pre);
    const post = mesh(new THREE.BoxGeometry(7, 1.2, 5), mat("#bfa6ec"), 0, 3, 0); g.add(post);
    const ves = []; for (let i = 0; i < 14; i++) { const v = mesh(new THREE.SphereGeometry(0.28, 10, 8), glow("#ffd34d", 0.9)); g.add(v); ves.push(v); }
    return { group: g, tick(t) { ves.forEach((v, i) => { const p = ((t * 0.6 + i / 14) % 1); v.position.set(Math.sin(i * 2.1) * 1.6, 7.4 - p * 3.8, Math.cos(i * 1.7) * 1.4); }); } }; },
  hh(c, color) { const g = new THREE.Group(); g.add(plinth(color)); const pts = []; for (let i = 0; i <= 120; i++) { const x = -5 + i / 12; const s = Math.exp(-((x - 0.6) ** 2) / 0.12) * 6 - Math.exp(-((x - 1.6) ** 2) / 0.5) * 1.4; pts.push(new THREE.Vector3(x, 2.5 + s, 0)); }
    const spike = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 240, 0.22, 8), glow(color, 0.7)); g.add(spike);
    const dot = mesh(new THREE.SphereGeometry(0.45, 12, 10), glow("#ffffff", 1)); g.add(dot);
    return { group: g, tick(t) { const i = Math.floor((t * 30) % pts.length); dot.position.copy(pts[i]); } }; },
  countercurrent(c, color) { const g = new THREE.Group(); g.add(plinth(color)); const down = [], up = [];
    for (let i = 0; i <= 30; i++) { const u = i / 30; down.push(new THREE.Vector3(-1.4, 10 - u * 8, 0)); }
    for (let i = 0; i <= 12; i++) { const a = Math.PI + i / 12 * Math.PI; down.push(new THREE.Vector3(1.4 * Math.cos(a) * -1, 2 + 1.4 * Math.sin(a), 0)); }
    for (let i = 0; i <= 30; i++) { const u = i / 30; down.push(new THREE.Vector3(1.4, 2 + u * 8, 0)); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(down), 200, 0.5, 10), mat("#8fd3c7", { transparent: true, opacity: 0.8 })));
    for (let i = 0; i < 6; i++) { const b = mesh(new THREE.BoxGeometry(6, 1.2, 3), mat(new THREE.Color().setHSL(0.08, 0.7, 0.75 - i * 0.08), { transparent: true, opacity: 0.35 }), 0, 9 - i * 1.3, 0); b.castShadow = false; g.add(b); }
    const p = mesh(new THREE.SphereGeometry(0.35, 10, 8), glow("#ffffff", 1)); g.add(p); const curve = new THREE.CatmullRomCurve3(down);
    return { group: g, tick(t) { p.position.copy(curve.getPoint((t * 0.08) % 1)); } }; },
  mri(c, color) { return tool(c, color); },
  pet(c, color) { const r = tool(c, color); const ann = []; for (let i = 0; i < 2; i++) { const s = mesh(new THREE.SphereGeometry(0.25, 8, 6), glow("#ffffff", 1)); r.group.add(s); ann.push(s); }
    const base = r.tick; return { group: r.group, tick(t) { base(t); const p = (t * 0.9) % 1; ann[0].position.set(3 * p, 5, 0); ann[1].position.set(-3 * p, 5, 0); } }; },
  hemoglobin(c, color) { const g = new THREE.Group(); g.add(plinth(color)); const q = new THREE.Group(); q.position.y = 5; g.add(q);
    [[1, 1, 1], [-1, -1, 1], [1, -1, -1], [-1, 1, -1]].forEach(([x, y, z], i) => q.add(mesh(new THREE.SphereGeometry(1.7, 20, 16), glow(i < 2 ? "#e05a5a" : "#f19c9c", 0.25), x * 1.3, y * 1.3, z * 1.3)));
    return { group: g, tick(t) { q.rotation.y = t * 0.35; q.rotation.x = 0.3 * Math.sin(t * 0.5); } }; },
  fourier(c, color) { const g = new THREE.Group(); g.add(plinth(color)); const ws = [];
    for (let k = 1; k <= 4; k++) { const w = curveTube(u => new THREE.Vector3(-5 + u * 10, 2 + k * 1.8 + Math.sin(u * Math.PI * 2 * k) / k, 0), 80, 0.12, glow(color, 0.3 + k * 0.1)); g.add(w); ws.push(w); }
    return { group: g, tick(t) { ws.forEach((w, i) => w.position.z = 0.4 * Math.sin(t + i)); } }; },
  logistic(c, color) { const g = new THREE.Group(); g.add(plinth(color)); g.add(curveTube(u => new THREE.Vector3(-5 + u * 10, 1.5 + 8 / (1 + Math.exp(-10 * (u - 0.5))), 0), 60, 0.3, glow(color, 0.5)));
    g.add(mesh(new THREE.BoxGeometry(10, 0.08, 0.08), mat("#888"), 0, 9.5, 0)); return { group: g, tick() {} }; },
  expdecay(c, color) { const g = new THREE.Group(); g.add(plinth(color)); g.add(curveTube(u => new THREE.Vector3(-5 + u * 10, 1.5 + 8 * Math.exp(-4 * u), 0), 60, 0.3, glow(color, 0.5))); return { group: g, tick() {} }; },
  normal(c, color) { const g = new THREE.Group(); g.add(plinth(color)); g.add(curveTube(u => new THREE.Vector3(-5 + u * 10, 1.5 + 7 * Math.exp(-((u - 0.5) ** 2) / 0.025), 0), 80, 0.3, glow(color, 0.5))); return { group: g, tick() {} }; },
  bernoulli(c, color) { const g = new THREE.Group(); g.add(plinth(color)); const pipe = new THREE.LatheGeometry(Array.from({ length: 21 }, (_, i) => new THREE.Vector2(1.6 - 0.9 * Math.exp(-(((i - 10) / 4) ** 2)), -5 + i * 0.5)), 24);
    const p = mesh(pipe, mat("#9fb8c8", { transparent: true, opacity: 0.35, side: THREE.DoubleSide }), 0, 4, 0); p.rotation.z = Math.PI / 2; g.add(p);
    const dots = []; for (let i = 0; i < 18; i++) { const d = mesh(new THREE.SphereGeometry(0.22, 8, 6), glow("#5ab0ff", 1)); g.add(d); dots.push(d); }
    return { group: g, tick(t) { dots.forEach((d, i) => { const x = ((t * 1.5 + i * 0.55) % 10) - 5; const r = 1.6 - 0.9 * Math.exp(-((x / 2) ** 2)); d.position.set(x + Math.sin(i) * 0.01, 4 + Math.sin(i * 3) * r * 0.5, Math.cos(i * 3) * r * 0.5); }); } }; },
  pcr(c, color) { const g = new THREE.Group(); g.add(plinth(color)); const bars = [];
    for (let i = 0; i < 6; i++) { const n = 2 ** i; const b = mesh(new THREE.BoxGeometry(0.9, Math.min(n * 0.3, 9), 0.9), glow(color, 0.3 + i * 0.08), -4 + i * 1.6, 0.8 + Math.min(n * 0.3, 9) / 2, 0); g.add(b); bars.push(b); }
    return { group: g, tick() {} }; },
  neurondoctrine(c, color) { const g = new THREE.Group(); g.add(plinth(color)); g.add(mesh(new THREE.SphereGeometry(1.4, 18, 14), glow(color, 0.4), -3, 5, 0));
    g.add(curveTube(u => new THREE.Vector3(-3 + u * 7, 5 + Math.sin(u * 6) * 0.4, 0), 40, 0.25, glow(color, 0.3)));
    for (let i = 0; i < 5; i++) { const a = i * 1.2 + 1.2; g.add(curveTube(u => new THREE.Vector3(-3 - u * 3 * Math.cos(a - 1.6), 5 + u * 3 * Math.sin(a - 1.6), u * Math.sin(i)), 12, 0.15, glow(color, 0.3))); }
    return { group: g, tick() {} }; },
};

export function buildConcept(c, color) {
  const f = SPECIAL[c.id] || { law, structure, process, molecule, disorder, tool, idea }[c.kind] || idea;
  return f(c, color);
}
