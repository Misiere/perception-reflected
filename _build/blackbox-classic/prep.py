# Resamples MNI152 + 5 atlases + Yeh 2022 tracts + adaptive-digital-brain twin data into plain lists for Scratch.
# Usage: python3 -I prep.py <data_dir> <adb_dir> <out.json>
import json, re, sys, zipfile, csv
import numpy as np, nibabel as nib

D, ADB, OUT = sys.argv[1:4]
VOX = 3.0  # mm; shortcut: 3 mm loses nuclei smaller than ~1 voxel (e.g. parts of PD25), upgrade = 2 mm + TurboWarp-only list sizes

def world_to_vox(img, xyz):
    return np.rint(np.linalg.inv(img.affine) @ np.c_[xyz, np.ones(len(xyz))].T)[:3].T.astype(int)

def sample(img, data, xyz, fill=0):
    v = world_to_vox(img, xyz); ok = np.all((v >= 0) & (v < data.shape[:3]), axis=1)
    out = np.full(len(xyz), fill, dtype=data.dtype if not data.dtype.names else object)
    out[ok] = data[v[ok, 0], v[ok, 1], v[ok, 2]]
    return out

# --- template and brain mask, cropped to the brain ---
t1img = nib.load(f"{D}/mni152.nii.gz"); t1 = np.asanyarray(t1img.dataobj).astype(np.float32)
lo, hi = np.array([-75.0, -111.0, -72.0]), np.array([75.0, 78.0, 84.0])
axes = [np.arange(lo[i], hi[i] + 0.1, VOX) for i in range(3)]
NX, NY, NZ = map(len, axes)
gz, gy, gx = np.meshgrid(axes[2], axes[1], axes[0], indexing="ij")
XYZ = np.c_[gx.ravel(), gy.ravel(), gz.ravel()]  # Scratch index = x + NX*(y + NY*z), x fastest

OFF = np.array([[a, b, c] for a in (-1, 0, 1) for b in (-1, 0, 1) for c in (-1, 0, 1)], float)  # 1 mm block
T1 = np.mean([sample(t1img, t1, XYZ + o) for o in OFF], axis=0)
mask = T1 > 0.12 * T1.max()
T1 = np.where(mask, np.round(255 * np.clip(T1 / np.percentile(T1[mask], 99.5), 0, 1)), 0).astype(int)
bb = np.array(np.nonzero(mask.reshape(NZ, NY, NX)))
print("grid", NX, NY, NZ, "=", NX * NY * NZ, "brain bbox z,y,x", bb.min(1), bb.max(1))

def mode_labels(cols):  # majority non-zero label in each 1 mm block, kept if >= 30% of the block is labelled
    out = np.zeros(cols.shape[1], int)
    nz = (cols > 0).sum(0)
    for i in np.nonzero(nz >= 0.3 * len(cols))[0]:
        c = cols[:, i]; out[i] = np.bincount(c[c > 0]).argmax()
    return out

def atlas_labels(files, prob=False):
    cols = []
    for o in OFF:
        lab = np.zeros(len(XYZ), int)
        for f in files:
            img = nib.load(f); d = np.asanyarray(img.dataobj)
            if prob:  # "paqd" RGBA: R = most likely label, B = its probability (0-255)
                d = np.where(d["B"] >= 128, d["R"], 0)
            s = sample(img, d, XYZ + o).astype(int); lab = np.where(lab > 0, lab, s)
        cols.append(lab)
    return mode_labels(np.array(cols))

ATLASES = {  # key: files, prob, lut, staging, use — same as blackbox.html
    "aal": ([f"{D}/aal.nii.gz"], False, "aal.json", "aal", "general cortical and subcortical anatomy; Braak staging approximated on AAL"),
    "julich": ([f"{D}/JulichBrainAtlas31_LH.nii.gz", f"{D}/JulichBrainAtlas31_RH.nii.gz"], False, "Julich.json", "julich", "cytoarchitectonic areas incl. entorhinal and hippocampal subfields; best for early Braak stages"),
    "cit168": ([f"{D}/CIT168.nii.gz"], True, "CIT168.json", None, "basal ganglia, amygdala nuclei, substantia nigra; tau-tracer off-target sites"),
    "cerebellum": ([f"{D}/atl-Anatom.nii.gz"], True, "atl-Anatom.json", None, "cerebellar lobules; inferior cerebellar gray matter is the tau-PET reference region"),
    "pd25": ([f"{D}/PD25-subcortical-1mm.nii.gz"], False, "PD25-subcortical.json", None, "substantia nigra, red nucleus, subthalamic nucleus"),
}
NAMES = {"aal": "AAL (whole brain)", "julich": "Julich-Brain 3.1", "cit168": "CIT168 subcortical", "cerebellum": "Cerebellar lobules", "pd25": "PD25 subcortical nuclei"}
# Braak rules and region notes copied from blackbox.html (JS regex -> Python re; /i -> re.I)
RULES = {
    "aal": [(2, r"^(Hippocampus|ParaHippocampal)", 0), (3, r"^(Amygdala|Fusiform|Lingual)", 0), (4, r"^(Temporal_Inf|Temporal_Mid|Temporal_Pole|Insula|Cingulum)", 0),
            (5, r"^(Frontal|Rectus|Olfactory|Parietal|Angular|SupraMarginal|Precuneus|Temporal_Sup|Occipital_Mid|Occipital_Inf)", 0),
            (6, r"^(Calcarine|Cuneus|Occipital_Sup|Precentral|Postcentral|Paracentral|Heschl|Supp_Motor_Area|Rolandic_Oper)", 0)],
    "julich": [(1, r"Entorhinal|\bEC\b|TransEntorhinal|TE-?35|perirhinal", re.I), (2, r"CA[1-4]|\bDG\b|Subiculum|HATA|Hippocamp", re.I),
               (3, r"Amygdal|\bFG[1-4]\b|Fusiform|Parahippocamp|hOc3v|Lingual", re.I), (4, r"\bTE ?[1-5]|Temporal|Insula|\bId[1-9]|\bIg[1-3]|Cingul|\bp24|\bs24|\bs32|\b25\b|\b33\b", re.I),
               (6, r"hOc1|V1\b|Area 3a|Area 3b|Area 1 |Area 2 |Area 4a|Area 4p|\(PostCG\)|\(PreCG\)|TE 1\.[0-2]|HESCHL", re.I), (5, r".", 0)],
}
INFO = [
    (r"Hippocamp|CA[1-4]|\bDG\b|Subiculum", "Hippocampus: forms new episodic memories; with the entorhinal cortex, one of the first places tau tangles appear."),
    (r"Entorhinal|ParaHippocampal|\bEC\b", "Entorhinal / parahippocampal cortex: gateway between neocortex and hippocampus; tau appears here first (Braak I–II)."),
    (r"Amygdal", "Amygdala: emotion and threat processing; involved early (Braak III)."), (r"Fusiform|\bFG\d", "Fusiform gyrus: faces, objects, word forms."),
    (r"Lingual", "Lingual gyrus: visual processing, scene memory."), (r"Temporal|\bTE ?\d", "Temporal cortex: language comprehension, semantic memory, hearing."),
    (r"Insula|\bI[dg]\d", "Insula: interoception, taste, autonomic control."), (r"Cingul", "Cingulate cortex: attention, emotion, error monitoring."),
    (r"Frontal|Rectus|Olfactory", "Frontal cortex: planning, working memory, behavior control; reached in Braak V."),
    (r"Parietal|Angular|SupraMarginal|Precuneus|\(IPL\)|\(SPL\)", "Parietal cortex: spatial attention, body map, reading and calculation."),
    (r"Occipital|Calcarine|Cuneus|hOc", "Occipital cortex: vision; primary visual cortex is among the last regions affected."),
    (r"Precentral|Postcentral|Paracentral|Supp_Motor|Rolandic|Area [34]|PostCG|PreCG", "Sensorimotor cortex: movement and touch; spared until Braak VI."),
    (r"Cerebel|Vermis|Crus|_I_IV|_V$|_VI|_VII|_VIII|_IX|_X$|Left_|Right_", "Cerebellum: timing and coordination. Largely spared by tau, which is why (inferior) cerebellar gray matter is the tau-PET reference region."),
    (r"Thalam|Pulvinar", "Thalamus: sensory relay and gating."), (r"Caudate|Putamen|Pallid|Accumbens|GP[ei]|Striat", "Basal ganglia: movement and reward loops; a common off-target site for some tau tracers."),
    (r"Nigra|\bSN\b|Red|RN\b|Subthalamic|STN", "Midbrain nuclei (substantia nigra, red nucleus, subthalamic nucleus): movement control; degenerate in Parkinson's disease."),
]
INFO = [(re.compile(p, re.I), t) for p, t in INFO]

def stage_of(key, name):
    for s, p, fl in RULES.get(key, []):
        if name and re.search(p, name, fl): return s
    return 0  # 0 = no Braak onset in this atlas (list default)

out = {"grid": [NX, NY, NZ], "vox_mm": VOX, "origin_mm": lo.tolist(), "t1": T1.tolist(), "atlases": []}
for key, (files, prob, lutf, staging, use) in ATLASES.items():
    lut = json.load(open(f"{D}/{lutf}")); names = lut["labels"]
    lab = atlas_labels(files, prob); lab = np.where(mask, lab, 0)
    present = np.unique(lab[lab > 0])
    assert lab.max() < len(names), key
    color = [(lut["R"][i] << 16) + (lut["G"][i] << 8) + lut["B"][i] if i < len(lut["R"]) else 0x808080 for i in range(len(names))]
    info = [next((t for r, t in INFO if r.search(n or "")), "") for n in names]
    out["atlases"].append({"key": key, "name": NAMES[key], "use": use, "staged": staging is not None, "labels": lab.tolist(),
                           "names": [n or "" for n in names], "color": color, "stage": [stage_of(key, n) for n in names], "info": info})
    print(key, "labels present", len(present), "of", len(names) - 1)

# --- 3D surface points: brain voxels with an outside neighbour; normal from the mask gradient ---
m3 = mask.reshape(NZ, NY, NX).astype(float)
pad = np.pad(m3, 1)
inner = np.ones_like(m3, bool)
for dz, dy, dx in [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]:
    inner &= pad[1 + dz:1 + dz + NZ, 1 + dy:1 + dy + NY, 1 + dx:1 + dx + NX] > 0
surf = (m3 > 0) & ~inner
blur = m3.copy()
for ax in range(3):
    blur = (np.roll(blur, 1, ax) + blur + np.roll(blur, -1, ax)) / 3
gzz, gyy, gxx = np.gradient(blur)
pz, py, px = np.nonzero(surf)
n = -np.c_[gxx[pz, py, px], gyy[pz, py, px], gzz[pz, py, px]]
n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
# probe one voxel inward so cortical labels show on the surface
qx, qy, qz = [np.clip(np.rint(p - nn * 1.5).astype(int), 0, s - 1) for p, nn, s in ((px, n[:, 0], NX), (py, n[:, 1], NY), (pz, n[:, 2], NZ))]
# x-ray probes: 12 voxels inward along the normal (3..36 mm)
probes = []
for i in range(len(px)):
    for dpt in range(1, 13):
        x_, y_, z_ = (int(np.clip(round(c - nn * dpt), 0, sz - 1)) for c, nn, sz in ((px[i], n[i, 0], NX), (py[i], n[i, 1], NY), (pz[i], n[i, 2], NZ)))
        probes.append(x_ + NX * (y_ + NY * z_) + 1)
out["surf"] = {"probes": probes, "x": px.tolist(), "y": py.tolist(), "z": pz.tolist(), "nx": np.round(n[:, 0], 2).tolist(), "ny": np.round(n[:, 1], 2).tolist(),
               "nz": np.round(n[:, 2], 2).tolist(), "probe": (qx + NX * (qy + NY * qz) + 1).tolist(), "self": (px + NX * (py + NY * pz) + 1).tolist()}
print("surface points", len(px))

# --- tracts: Yeh 2022 population atlas, sampled ---
z = zipfile.ZipFile(f"{D}/yeh2022.trx")
pos = np.frombuffer(z.read("positions.3.float32"), np.float32).reshape(-1, 3)
offs = np.r_[np.frombuffer(z.read("offsets.int32"), np.int32), len(pos)]
rng = np.random.default_rng(0)
pick = np.sort(rng.choice(len(offs) - 1, 1200, replace=False))  # shortcut: 1200 of 24k streamlines, 8 points each; upgrade if TurboWarp stays fast
tx, ty, tz, tcol, tstart = [], [], [], [], []
for s in pick:
    p = pos[offs[s]:offs[s + 1]]
    p = p[np.linspace(0, len(p) - 1, 8).round().astype(int)]
    g = (p - lo) / VOX
    tstart.append(len(tx) + 1)
    for i in range(len(g)):
        d = np.abs(p[min(i + 1, len(p) - 1)] - p[max(i - 1, 0)]); d = d / (d.max() + 1e-9)
        tx.append(round(float(g[i, 0]), 1)); ty.append(round(float(g[i, 1]), 1)); tz.append(round(float(g[i, 2]), 1))
        tcol.append((int(255 * d[0]) << 16) + (int(255 * d[1]) << 8) + int(255 * d[2]))  # direction colour: x red, y green, z blue
out["tracts"] = {"x": tx, "y": ty, "z": tz, "color": tcol, "start": tstart, "n_per": 8}
print("tract points", len(tx))

# --- adaptive digital brain (made-up data) ---
rows = list(csv.DictReader(open(f"{ADB}/fake_regions.csv")))
plan = {int(r["subject"]): r for r in csv.DictReader(open(f"{ADB}/scan_plan.csv"))}
hw = float(np.load(f"{ADB}/forecast_half_width.npy"))
slopes = []
by = {}
for r in rows: by.setdefault(int(r["subject"]), []).append(r)
for s, sc in by.items():
    yrs = np.array([float(r["years"]) for r in sc]); vals = np.array([[float(r[f"region_{k}"]) for k in range(1, 11)] for r in sc])
    slopes.append(np.polyfit(yrs, vals, 1)[0])
out["twin"] = {"subject": [int(r["subject"]) for r in rows], "years": [float(r["years"]) for r in rows],
               "values": [[float(r[f"region_{k}"]) for r in rows] for k in range(1, 11)],  # full precision: the planner check compares to 2 decimals
               "half_width": hw, "group_slope": np.mean(slopes, 0).tolist(),
               "plan_wait": [float(plan[s]["wait_years"]) for s in sorted(plan)], "plan_next": [float(plan[s]["next_scan_year"]) for s in sorted(plan)],
               # display-only mapping of the 10 made-up regions onto AAL regions (both hemispheres)
               "aal_regions": ["Hippocampus", "ParaHippocampal", "Amygdala", "Fusiform", "Temporal_Inf", "Temporal_Mid", "Precuneus", "Cingulum_Post", "Frontal_Mid", "Occipital_Mid"]}
print("twin rows", len(rows), "half width", hw)

# self-checks on scientifically consequential mappings
aal = out["atlases"][0]
assert aal["stage"][aal["names"].index("Hippocampus_L")] == 2 and aal["stage"][aal["names"].index("Calcarine_L")] == 6
jul = out["atlases"][1]
assert any(s == 1 for s in jul["stage"]), "Julich must stage something as Braak I"
assert NX * NY * NZ < 200000, "Scratch list limit"
json.dump(out, open(OUT, "w"), separators=(",", ":"))
print("wrote", OUT)
