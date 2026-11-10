// First-person hand holding the phone. Drawn in its own small scene after the world,
// so it works in the city and in Nephron Park, and never collides with buildings.
// The phone's HTML screen (#phone) is placed every frame exactly over the 3D glass, so all its buttons keep working.
import * as THREE from "three";

const PW = 0.08, PH = 0.165, PD = 0.009, SW = 0.0735, SH = 0.152;   // phone body and screen, in metres
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

function roundedBox(w, h, d, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 0.002, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -(d - 0.002) / 2); return g;
}

export function makeHandRig(renderer) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, 0.01, 5);
  scene.add(new THREE.HemisphereLight("#dfe8ff", "#2a2420", 1.2));
  const key = new THREE.DirectionalLight("#fff4e6", 1.8); key.position.set(-0.5, 0.7, 0.6); scene.add(key);
  const rim = new THREE.DirectionalLight("#b9e3e6", 0.6); rim.position.set(0.6, 0.2, -0.4); scene.add(rim);

  const skin = new THREE.MeshStandardMaterial({ color: "#b5835f", roughness: 0.62 });
  const nail = new THREE.MeshStandardMaterial({ color: "#c49879", roughness: 0.3 });
  const sleeve = new THREE.MeshStandardMaterial({ color: "#272d38", roughness: 0.9 });
  const rig = new THREE.Group(); scene.add(rig);

  const body = new THREE.Mesh(roundedBox(PW, PH, PD, 0.01), new THREE.MeshStandardMaterial({ color: "#1b1c21", roughness: 0.3, metalness: 0.7 })); rig.add(body);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshStandardMaterial({ color: "#050507", roughness: 0.1, metalness: 0.3 }));
  glass.position.z = PD / 2 + 0.0004; rig.add(glass);
  for (const [y, h] of [[0.03, 0.012], [0.008, 0.02], [-0.016, 0.02]]) {   // side buttons
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.0015, h, 0.004), body.material); b.position.set(-PW / 2 - 0.0006, y, 0); rig.add(b);
  }
  const cap = (r, len, mat = skin) => new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 12), mat);

  // a rounded segment between two joints, so fingers and thumb are connected chains rather than loose pieces
  const UP = new THREE.Vector3(0, 1, 0);
  function limb(h, a, b, r, mat = skin) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), m = cap(r, Math.max(0.0005, d.length()), mat);
    m.position.copy(A).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.normalize()); h.add(m); return m;
  }
  // one right hand: the phone rests in the palm, thumb across the near (right) edge, four fingers curled round the far (left) edge
  function hand() {
    const h = new THREE.Group(), fz = PD / 2;
    const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), skin); palm.scale.set(0.045, 0.055, 0.017);
    palm.position.set(0.012, -0.05, -fz - 0.016); palm.rotation.z = 0.2; h.add(palm);
    const thenar = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), skin); thenar.scale.set(0.021, 0.036, 0.02);
    thenar.position.set(PW / 2 + 0.006, -0.074, -0.006); thenar.rotation.z = -0.35; h.add(thenar);
    [[0.0, 0.0078], [-0.0148, 0.0078], [-0.0294, 0.0074], [-0.0432, 0.0066]].forEach(([y, r]) => {
      const p0 = [-0.004, y - 0.006, -fz - 0.009], p1 = [-(PW / 2 + 0.0062), y, -0.0015], p2 = [-(PW / 2 - 0.0045), y + 0.001, fz + 0.0035];
      limb(h, p0, p1, r); limb(h, p1, p2, r * 0.93);
      const n = new THREE.Mesh(new THREE.SphereGeometry(r * 0.55, 12, 8), nail); n.scale.set(1, 0.8, 0.3); n.position.set(p2[0] + 0.0012, p2[1], p2[2] + r * 0.72); h.add(n);
    });
    const t0 = [PW / 2 + 0.012, -0.078, -0.003], t1 = [PW / 2 + 0.003, -0.05, fz + 0.004], t2 = [PW / 2 - 0.011, -0.029, fz + 0.008];
    limb(h, t0, t1, 0.0108); limb(h, t1, t2, 0.0092);
    const tn = new THREE.Mesh(new THREE.SphereGeometry(0.0056, 12, 8), nail); tn.scale.set(0.85, 1.05, 0.32); tn.position.set(t2[0] - 0.0015, t2[1] + 0.002, t2[2] + 0.0072); tn.rotation.z = 0.6; h.add(tn);
    limb(h, [0.03, -0.09, -0.02], [0.055, -0.135, -0.034], 0.023);   // wrist
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.005, 8, 24), sleeve); cuff.position.set(0.056, -0.137, -0.035); cuff.rotation.set(Math.PI / 2 - 0.3, 0.45, 0); h.add(cuff);
    limb(h, [0.056, -0.137, -0.035], [0.15, -0.4, -0.12], 0.034, sleeve);   // forearm in a sleeve
    return h;
  }
  rig.add(hand());

  let t = 0; const v = new THREE.Vector3();
  return {
    update(dt, open, el, time) {
      t = still ? (open ? 1 : 0) : Math.max(0, Math.min(1, t + (open ? 1 : -1) * dt * 4.5));
      rig.visible = t > 0.001; if (!rig.visible) return;
      const w = innerWidth, h = innerHeight; cam.aspect = w / h; cam.updateProjectionMatrix();
      const tanv = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), Hs = Math.min(h * 0.8, 700);
      const d = SH * h / (2 * tanv * Hs), cx = w < 700 ? 0.5 : 0.68, e = 1 - (1 - t) ** 3;
      rig.position.set((cx * 2 - 1) * d * tanv * cam.aspect, -0.006 - (1 - e) * d * 0.95 + (still ? 0 : Math.sin(time * 1.4) * 0.0005), -d);
      rig.rotation.set(0, 0, still ? 0 : Math.sin(time * 0.9) * 0.002);
      rig.updateMatrixWorld();
      if (!open) return;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;   // project the glass corners to page pixels
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        v.set(a * SW / 2, b * SH / 2, PD / 2).applyMatrix4(rig.matrixWorld).project(cam);
        const px = (v.x + 1) / 2 * w, py = (1 - v.y) / 2 * h; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
      }
      Object.assign(el.style, { left: x0 + "px", top: y0 + "px", width: (x1 - x0) + "px", height: (y1 - y0) + "px", right: "auto", bottom: "auto",
        border: "0", borderRadius: (0.008 / SW * (x1 - x0)) + "px", opacity: e.toFixed(3) });
    },
    render() { if (!rig.visible) return; renderer.autoClear = false; renderer.clearDepth(); renderer.render(scene, cam); renderer.autoClear = true; },
  };
}
