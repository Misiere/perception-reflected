export const VERSION = "2.0.0";
export const WINDOWS = Object.freeze([[80,100],[110,130],[160,180]].map(Object.freeze));
export const DT = 0.05;
export const END = 210;
export const DEFAULT_INPUT = Object.freeze({
  kind: "synthetic_feng", parent90: 0.173, floor: 0.10, terminal: 0.005,
  vascular: "total_plasma_proxy", delay_min: 0,
});
export const RATE_KEYS = ["K1", "k2", "k3", "k4", "vb"];

export function checkRates(p) {
  const values = RATE_KEYS.map(key => p[key]);
  if (!values.every(Number.isFinite) || p.K1 <= 0 || p.k2 <= 0 || p.k3 < 0 ||
      p.k4 <= 0 || p.vb < 0 || p.vb >= 1) throw new RangeError("Invalid kinetic rates or blood fraction.");
  if (!(p.k2 + p.k3 + p.k4 <= 10) || p.K1 > 10)
    throw new RangeError("Browser range exceeded. Use K1 ≤ 10 and k2 + k3 + k4 ≤ 10 /min.");
}
export function inputAt(s, p = DEFAULT_INPUT) {
  const t = s - p.delay_min;
  if (t <= 0) return [0, 0];
  const beta = -Math.log((p.parent90 - p.floor) / (1 - p.floor)) / 90;
  const total = 851.1225 * t * Math.exp(-4.1339 * t)
    + 21.8798 * Math.exp(-0.1191 * t) * -Math.expm1(-(4.1339 - 0.1191) * t)
    + 20.8113 * Math.exp(-p.terminal * t) * -Math.expm1(-(4.1339 - p.terminal) * t);
  const parent = total * (p.floor + (1 - p.floor) * Math.exp(-beta * t));
  return [parent, p.vascular === "legacy_parent_proxy" ? parent : total];
}
export function atlasEntry(id, label) {
  return {id, label, parcellation: "Barret2017-Hammers-aggregate", space: "unmapped",
    parcel_ids: [], axis: null, coordinate_mm: null};
}

export function simulate(params, input = DEFAULT_INPUT) {
  checkRates(params);
  if (input.kind !== "synthetic_feng" || !(
    input.floor >= 0 && input.floor < input.parent90 && input.parent90 < 1 &&
    input.terminal > 0 && input.terminal <= 0.1191 && input.delay_min >= 0 &&
    input.delay_min <= 5 && ["legacy_parent_proxy", "total_plasma_proxy"].includes(input.vascular)
  )) throw new RangeError("Invalid synthetic input settings.");
  const {K1, k2, k3, k4, vb} = params;
  const length = Math.round(END / DT) + 1;
  const C = new Float64Array(length), auc = new Float64Array(length);
  const free = new Float64Array(length), bound = new Float64Array(length);
  const [p0, w0] = inputAt(0, input);
  const rhs = (f, b, cp, wb) => [
    K1 * cp - (k2 + k3) * f + k4 * b, k3 * f - k4 * b,
    (1 - vb) * (f + b) + vb * wb,
  ];
  let f = 0, b = 0, cp = p0, wb = w0;
  for (let i = 1; i < length; i++) {
    const start = Math.max((i - 1) * DT, input.delay_min), end = i * DT, h = end - start;
    if (h <= 0) continue;
    const [pm, wm] = inputAt(start + h / 2, input);
    const [pe, we] = inputAt(end, input);
    const a = rhs(f, b, cp, wb);
    const m = rhs(f + h/2*a[0], b + h/2*a[1], pm, wm);
    const n = rhs(f + h/2*m[0], b + h/2*m[1], pm, wm);
    const z = rhs(f + h*n[0], b + h*n[1], pe, we);
    const delta = j => h/6*(a[j] + 2*m[j] + 2*n[j] + z[j]);
    free[i] = f += delta(0);
    bound[i] = b += delta(1);
    auc[i] = auc[i-1] + delta(2);
    C[i] = rhs(f, b, pe, we)[2];
    cp = pe;
    wb = we;
  }
  const VT = K1 / k2 * (1 + k3 / k4);
  if (!Number.isFinite(VT) || VT <= 0 || !Number.isFinite(auc.at(-1)) ||
      C.some(x => x < -1e-9)) throw new RangeError("Numerically unresolved kinetic run.");
  return {C, auc, free, bound, VT};
}

export function windowMean(run, a, b) {
  if (!(0 <= a && a < b && b <= END)) throw new RangeError("Invalid acquisition window.");
  const index = t => {
    const i = Math.round(t / DT);
    if (Math.abs(t - i * DT) > 1e-9) throw new RangeError("Browser window must align to 0.05 min grid.");
    return i;
  };
  return (run.auc[index(b)] - run.auc[index(a)]) / (b - a);
}

export function suvr(target, reference, a, b) {
  const denominator = windowMean(reference, a, b);
  if (!(denominator > 0)) throw new RangeError("Reference window has zero activity.");
  const ratio = windowMean(target, a, b) / denominator;
  if (!Number.isFinite(ratio) || ratio < 0) throw new RangeError("Unresolved SUVR.");
  return ratio;
}
