# Black Box classic: the full Black Box feature set as a Scratch 3 project (pen-rendered, data in lists).
# Usage: python3 -I classic.py bb.json out.sb3
import json, sys
from sb import *

data = json.load(open(sys.argv[1])); OUT = sys.argv[2]
NX, NY, NZ = data["grid"]; N = NX * NY * NZ; VOXMM = data["vox_mm"]
P = Project(); S = P.stage
V = lambda name, init=0: S.var(name, init)
L = lambda name, vals=(): S.list(name, vals)

# ---------------- state ----------------
view, sliceMode, atlasI, layer = V("view", "3D"), V("slice", "multi"), V("atlasI", 1), V("layer", "tau")
stage, opacity, person, year = V("Braak stage", 2), V("opacity", 0.6), V("person", 0), V("year", 0)
cx, cy, cz = V("cx", NX // 2), V("cy", NY // 2 - 6), V("cz", NZ // 2)
yaw, pitch = V("yaw", -90), V("pitch", 10)
tracts, drawing, filled = V("tracts", 0), V("drawing", 0), V("filled pen", 0)
roiCount, roiVer, scanVer, scanOn = V("roiCount", 0), V("roiVer", 0), V("scanVer", 0), V("scanOn", 0)
CARD, TOAST, CMD, openMenu, ui = V("card", ""), V("toast", ""), V("cmd", ""), V("openMenu", ""), V("ui", "")
sig, lastSig, sel, t4 = V("sig", ""), V("lastSig", ""), V("sel", 0), V("t4", 0)
AOP, K, COL, R, G, B, VV = V("aop", 0.6), V("k", 1), V("col", 0), V("r", 0), V("g", 0), V("b", 0), V("vv", 0)
scanLo, scanHi = V("scanLo", 0), V("scanHi", 1)
tmp = {n: V("_" + n, 0) for n in "i j n m x y z u v w d nd lab s c a f row col rows cols x0 y0 sz q p best bd mx my yaw0 pitch0 moved hx hy hz cyaw syaw cp sp shade sum sxx sxy sx sy mu sd lo hi t hit plane zi ex ey ez".split()}
T = type("T", (), tmp)
tw = {n: V("tw_" + n, 0) for n in "start cnt fast wait last next planOK watch tv lastVal planWait".split()}
W = type("W", (), tw)

# ---------------- data lists ----------------
T1 = L("T1", data["t1"])
A = data["atlases"]
AL = [L(f"labels {a['key']}", a["labels"]) for a in A]
pretty = lambda n: n.replace("_", " ")
ANM = [L(f"names {a['key']}", [pretty(n) for n in a["names"][1:]]) for a in A]  # item k = label k (label 0 = background, never looked up)
ACL = [L(f"colors {a['key']}", a["color"][1:]) for a in A]
AST = [L(f"stages {a['key']}", a["stage"][1:]) for a in A]
AIN = [L(f"info {a['key']}", a["info"][1:]) for a in A]
ATL_NAME, ATL_USE = L("atlas names", [a["name"] for a in A]), L("atlas uses", [a["use"] for a in A])
ATL_STAGED, ATL_KEY = L("atlas staged", [int(a["staged"]) for a in A]), L("atlas keys", [a["key"] for a in A])
LAB, NAMES, COLR, STG, INFO = L("LAB"), L("NAMES"), L("COLR"), L("STG"), L("INFO")
def tau_rgb(s):  # same ramp as blackbox.html cmapFor()
    t = max(0, s - 1) / 5
    return (round(255 - 62 * t) << 16) + (round(224 - 206 * t) << 8) + round(138 - 107 * t)
STAGECOL = L("stage colors", [tau_rgb(s) for s in range(1, 7)])
STAGES = ["0 · Locus coeruleus (brainstem; not in these atlases)", "I · Transentorhinal", "II · Entorhinal / hippocampus",
          "III · Limbic: parahippocampal, fusiform, lingual, amygdala", "IV · Temporal neocortex, insula, cingulate",
          "V · Association neocortex", "VI · Primary sensory, motor and visual cortex"]
STAGENAME, ROMAN = L("stage names", STAGES), L("roman", ["", "I", "II", "III", "IV", "V", "VI"])
ROI, STROKE, FV, Q = L("ROI"), L("stroke"), L("fill"), L("queue")
SCAN, SCAN0, SCANP, TMP, VERS = L("your scan"), L("scan original"), L("scan previous"), L("tmp"), L("scan versions")
sf = data["surf"]; M = len(sf["x"])
SX, SY, SZ = L("sx", sf["x"]), L("sy", sf["y"]), L("sz", sf["z"])
SNX, SNY, SNZ = L("snx", sf["nx"]), L("sny", sf["ny"]), L("snz", sf["nz"])
SPROBE, SSELF, SPROBES = L("sprobe", sf["probe"]), L("sself", sf["self"]), L("sprobes", sf["probes"])
SU, SV, SD, SF, ZB = L("su"), L("sv"), L("sd"), L("sfront"), L("zbuf")
tr = data["tracts"]
TX, TY, TZ, TC = L("tx", tr["x"]), L("ty", tr["y"]), L("tz", tr["z"]), L("tcol", tr["color"])
NPER, NTR = tr["n_per"], len(tr["start"])
PN_T, PN_X, PN_Y, PN_S, PN_C, PN_R = L("pn type"), L("pn x"), L("pn y"), L("pn s"), L("pn cols"), L("pn rows")
# twin (adaptive digital brain; made-up data)
twd = data["twin"]
subj = twd["subject"]; starts, counts = [], []
for i, sid in enumerate(subj):
    if i == 0 or subj[i - 1] != sid: starts.append(i + 1); counts.append(0)
    counts[-1] += 1
TW_START, TW_COUNT, TW_YEARS = L("tw start", starts), L("tw count", counts), L("tw years", twd["years"])
TW_VAL = L("tw values", [twd["values"][k][r] for r in range(len(subj)) for k in range(10)])  # row-major, 10 per scan
TW_G, TW_PLAN, TW_REG = L("tw group slope", twd["group_slope"]), L("tw plan wait", twd["plan_wait"]), L("tw region", twd["aal_regions"])
aal_names = A[0]["names"]
TWREG = L("tw label map", [next((k + 1 for k, r in enumerate(twd["aal_regions"]) if n.startswith(r + "_")), 0) for n in aal_names[1:]])
assert sum(1 for x in S.lists[TWREG.id][1] if x) >= 10
HW = twd["half_width"]
_nm = S.lists[ANM[0].id][1]; _st = S.lists[AST[0].id][1]; _lab = data["atlases"][0]["names"]
assert _nm[_lab.index("Hippocampus_L") - 1] == "Hippocampus L" and _st[_lab.index("Hippocampus_L") - 1] == 2  # item(L, label) is 1-based
assert S.lists[TWREG.id][1][_lab.index("Hippocampus_R") - 1] == 1
SLOPE, ICPT, FIRST, TWCOL, TWA = L("slope"), L("icpt"), L("first"), L("tw colors"), L("tw alpha")

P.slider(stage, 0, 6, 302, 22); P.slider(opacity, 0, 1, 302, 64, discrete=False)
P.slider(person, 0, len(starts) - 1, 302, 272, visible=False); P.slider(year, 0, 12, 302, 314, discrete=False, visible=False)
P.list_monitor(ROI, 300, 40, 170, 250); P.list_monitor(SCAN, 300, 40, 170, 250)

# ---------------- backdrop ----------------
S.costume("backdrop", '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360"><rect width="480" height="360" fill="#000"/>'
          '</svg>', 240, 180)
with S.on_stage_clicked(): S.broadcast("press")

# ================= Brain sprite: rendering + logic =================
b = P.sprite("Brain"); b.props.update(visible=False)
b.costume("dot", '<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"></svg>', 1, 1)

def clamp(var, lo, hi):
    with b.if_(var < lo): b.set(var, lo)
    with b.if_(var > hi): b.set(var, hi)
def toast(*msg): b.set(TOAST, J(*msg) if len(msg) > 1 else msg[0]); b.broadcast("toast")
def copy(dst, src, n=None):
    b.clear(dst); b.set(T.i, 1)
    with b.repeat(length(src) if n is None else n):
        b.add(dst, item(src, T.i)); b.change(T.i, 1)
r3 = lambda x: rnd(x * 1000) / 1000
r2 = lambda x: rnd(x * 100) / 100

with b.define("blend", ["c", "a"]) as (c, a):
    b.set(R, R + (floor(c / 65536) - R) * a)
    b.set(G, G + (floor(c / 256) % 256 - G) * a)
    b.set(B, B + (c % 256 - B) * a)

with b.define("vcolor", ["v", "base"]) as (v, base):  # sets COL (-1 = background)
    with b.if_(base < 0):
        b.set(R, item(T1, v))
        with b.if_(eq(R, 0)): b.set(COL, -1); b.stop_this()
    with b.else_(): b.set(R, base)
    b.set(G, R); b.set(B, R)
    b.set(T.lab, item(LAB, v))
    with b.if_(T.lab > 0):
        with b.if_(eq(layer, "tau")):
            with b.if_(eq(item(ATL_STAGED, atlasI), 1)):
                b.set(T.s, item(STG, T.lab))
                with b.if_((T.s > 0) & ~(T.s > stage)): b.call("blend", item(STAGECOL, T.s), AOP)
            with b.else_(): b.call("blend", item(COLR, T.lab), AOP)
        with b.if_(eq(layer, "atlas")): b.call("blend", item(COLR, T.lab), AOP)
        with b.if_(eq(layer, "twin")):
            b.set(T.c, item(TWREG, T.lab))
            with b.if_(T.c > 0): b.call("blend", item(TWCOL, T.c), AOP * item(TWA, T.c))
    with b.if_(eq(scanOn, 1)):
        b.set(T.f, item(SCAN, v))
        with b.if_(~(T.f < scanLo)):
            b.set(T.f, (T.f - scanLo) / (scanHi - scanLo + 0.000001))
            with b.if_(T.f > 1): b.set(T.f, 1)
            b.call("blend", 255 * 65536 + floor(40 + 215 * T.f) * 256, 0.7)   # "warm" colormap
    with b.if_(eq(item(ROI, v), 1)): b.call("blend", 0xFF0000, 0.6)
    b.set(COL, floor(R * K) * 65536 + floor(G * K) * 256 + floor(B * K))

with b.define("vox", ["plane", "col", "row"]) as (pl, col, row):  # voxel index (1-based) of a slice cell -> VV
    with b.if_(eq(pl, "A")): b.set(VV, col + NX * (row + NY * cz) + 1)
    with b.if_(eq(pl, "C")): b.set(VV, col + NX * (cy + NY * row) + 1)
    with b.if_(eq(pl, "S")): b.set(VV, cx + NX * (col + NY * row) + 1)

def dims(pl):  # sets T.cols, T.rows for a plane
    with b.if_(eq(pl, "A")): b.set(T.cols, NX); b.set(T.rows, NY)
    with b.if_(eq(pl, "C")): b.set(T.cols, NX); b.set(T.rows, NZ)
    with b.if_(eq(pl, "S")): b.set(T.cols, NY); b.set(T.rows, NZ)

with b.define("panel", ["type", "x0", "y0", "s", "cols", "rows"]) as (ty, x0, y0, s, cols, rows):
    b.add(PN_T, ty); b.add(PN_X, x0); b.add(PN_Y, y0); b.add(PN_S, s); b.add(PN_C, cols); b.add(PN_R, rows)

with b.define("slice", ["plane", "qx", "qy", "qw", "qh"]) as (pl, qx, qy, qw, qh):  # draw a plane centred in a box
    dims(pl)
    b.set(T.sz, qw / T.cols)
    with b.if_(qh / T.rows < T.sz): b.set(T.sz, qh / T.rows)
    b.set(T.x0, qx + (qw - T.cols * T.sz) / 2); b.set(T.y0, qy + (qh - T.rows * T.sz) / 2)
    b.call("panel", pl, T.x0, T.y0, T.sz, T.cols, T.rows)
    b.set(K, 1); b.pen_size(T.sz * 1.5); b.set(T.row, 0)
    with b.repeat(T.rows):
        b.set(T.col, 0)
        with b.repeat(T.cols):
            b.call("vox", pl, T.col, T.row); b.call("vcolor", VV, -1)
            with b.if_(COL > -1):
                b.pen_color(COL); b.goto(T.x0 + (T.col + 0.5) * T.sz, T.y0 + (T.row + 0.5) * T.sz); b.pen_down(); b.pen_up()
            b.change(T.col, 1)
        b.change(T.row, 1)
    # crosshair
    with b.if_(eq(pl, "A")): b.set(T.u, cx); b.set(T.v, cy)
    with b.if_(eq(pl, "C")): b.set(T.u, cx); b.set(T.v, cz)
    with b.if_(eq(pl, "S")): b.set(T.u, cy); b.set(T.v, cz)
    b.pen_color(0xFF3030); b.pen_size(1)
    b.goto(T.x0 + (T.u + 0.5) * T.sz, T.y0); b.pen_down(); b.goto(T.x0 + (T.u + 0.5) * T.sz, T.y0 + T.rows * T.sz); b.pen_up()
    b.goto(T.x0, T.y0 + (T.v + 0.5) * T.sz); b.pen_down(); b.goto(T.x0 + T.cols * T.sz, T.y0 + (T.v + 0.5) * T.sz); b.pen_up()

def project(x, y, z):  # rotate grid point -> T.u (screen x), T.v (screen y), T.d (closer = larger)
    b.set(T.x, x - T.hx); b.set(T.y, y - T.hy); b.set(T.z, z - T.hz)
    b.set(T.u, T.x * T.cyaw + T.y * T.syaw)
    b.set(T.w, T.y * T.cyaw - T.x * T.syaw)
    b.set(T.v, T.z * T.cp + T.w * T.sp)
    b.set(T.d, T.z * T.sp - T.w * T.cp)

with b.define("render3d", ["qx", "qy", "qw", "qh"]) as (qx, qy, qw, qh):
    b.set(T.sz, qw / 90)
    with b.if_(qh / 90 < T.sz): b.set(T.sz, qh / 90)
    b.set(T.ex, qx + qw / 2); b.set(T.ey, qy + qh / 2)
    b.call("panel", "R", T.ex - 45 * T.sz, T.ey - 45 * T.sz, T.sz, 90, 90)
    b.set(T.hx, NX / 2); b.set(T.hy, NY / 2); b.set(T.hz, NZ / 2)
    b.set(T.cyaw, cos(yaw)); b.set(T.syaw, sin(yaw)); b.set(T.cp, cos(pitch)); b.set(T.sp, sin(pitch))
    b.clear(ZB)
    with b.repeat(100 * 100): b.add(ZB, -999)
    b.set(T.i, 1)  # pass 1: project, cull back faces, fill the depth buffer
    with b.repeat(M):
        project(item(SX, T.i), item(SY, T.i), item(SZ, T.i))
        b.replace(SU, T.i, T.u); b.replace(SV, T.i, T.v); b.replace(SD, T.i, T.d)
        b.set(T.nd, item(SNZ, T.i) * T.sp - (item(SNY, T.i) * T.cyaw - item(SNX, T.i) * T.syaw) * T.cp)
        b.replace(SF, T.i, T.nd)
        with b.if_(T.nd > 0):
            b.set(T.zi, floor(T.u + 50) + 100 * floor(T.v + 50) + 1)
            with b.if_(T.d > item(ZB, T.zi)): b.replace(ZB, T.zi, T.d)
        b.change(T.i, 1)
    b.pen_size(T.sz * 1.7); b.set(T.i, 1)  # pass 2: draw visible points, shaded
    with b.repeat(M):
        b.set(T.nd, item(SF, T.i))
        with b.if_(T.nd > 0):
            b.set(T.u, item(SU, T.i)); b.set(T.v, item(SV, T.i))
            with b.if_(~(item(SD, T.i) < item(ZB, floor(T.u + 50) + 100 * floor(T.v + 50) + 1) - 1.5)):
                b.set(K, (0.35 + 0.65 * T.nd) * (0.3 + 0.7 * (1 - tracts)))
                b.set(T.q, item(SPROBE, T.i))
                with b.if_(eq(item(LAB, T.q), 0)): b.set(T.q, item(SSELF, T.i))
                b.set(T.a, AOP)
                with b.if_(eq(layer, "tau") | eq(layer, "twin")):  # x-ray: show involved regions up to 36 mm under the surface
                    b.set(T.j, 1)
                    with b.until(T.j > 12):
                        b.set(T.p, item(SPROBES, (T.i - 1) * 12 + T.j)); b.set(T.lab, item(LAB, T.p)); b.set(T.f, 0)
                        with b.if_(eq(layer, "twin")): b.set(T.f, item(TWREG, T.lab) > 0)
                        with b.else_():
                            with b.if_(eq(item(ATL_STAGED, atlasI), 1)):
                                b.set(T.s, item(STG, T.lab)); b.set(T.f, (T.s > 0) & ~(T.s > stage))
                            with b.else_(): b.set(T.f, T.lab > 0)
                        with b.if_(eq(T.f, "true")): b.set(T.q, T.p); b.set(AOP, T.a * (1.05 - 0.03 * T.j)); b.set(T.j, 13)
                        b.change(T.j, 1)
                b.call("vcolor", T.q, 215); b.set(AOP, T.a)
                b.pen_color(COL); b.goto(T.ex + T.u * T.sz, T.ey + T.v * T.sz); b.pen_down(); b.pen_up()
            with b.else_(): b.replace(SF, T.i, 0)
        b.change(T.i, 1)
    with b.if_(eq(tracts, 1)):  # DTI: Yeh 2022 population tracts, direction-coloured, drawn over an x-ray brain
        b.pen_size(1.2); b.set(T.i, 1)
        with b.repeat(NTR):
            b.pen_up()
            with b.repeat(NPER):
                project(item(TX, T.i), item(TY, T.i), item(TZ, T.i))
                b.pen_color(item(TC, T.i)); b.goto(T.ex + T.u * T.sz, T.ey + T.v * T.sz); b.pen_down()
                b.change(T.i, 1)
        b.pen_up()

with b.define("frame", ["x0", "y0", "w", "h"]) as (x0, y0, w, h):
    b.pen_color(0x333333); b.pen_size(1); b.goto(x0, y0); b.pen_down()
    b.goto(x0 + w, y0); b.goto(x0 + w, y0 + h); b.goto(x0, y0 + h); b.goto(x0, y0); b.pen_up()

with b.define("profile", []):  # 1D: T1 intensity left->right through the crosshair, ticks at region boundaries
    b.call("frame", -235, -176, 290, 82)
    b.pen_color(0xFFFFFF); b.pen_size(1.5); b.set(T.col, 0)
    with b.repeat(NX):
        b.set(T.v, item(T1, T.col + NX * (cy + NY * cz) + 1))
        b.goto(-228 + T.col * (276 / (NX - 1)), -160 + T.v / 255 * 62); b.pen_down(); b.change(T.col, 1)
    b.pen_up(); b.set(T.col, 0); b.set(T.p, -1); b.pen_size(2)
    with b.repeat(NX):
        b.set(T.lab, item(LAB, T.col + NX * (cy + NY * cz) + 1))
        with b.if_(ne(T.lab, T.p) & (T.lab > 0)):
            b.set(T.s, item(STG, T.lab))
            with b.if_((T.s > 0) & ~(T.s > stage)): b.pen_color(0xFFB347)
            with b.else_(): b.pen_color(0x666666)
            b.goto(-228 + T.col * (276 / (NX - 1)), -174); b.pen_down(); b.goto(-228 + T.col * (276 / (NX - 1)), -166); b.pen_up()
        b.set(T.p, T.lab); b.change(T.col, 1)

with b.define("twval", ["k", "t"]) as (k, t):  # region k at year t: measured (interpolated) up to the last scan, own-slope line after
    with b.if_(t > W.last): b.set(W.tv, item(ICPT, k) + item(SLOPE, k) * t); b.stop_this()
    b.set(T.j, W.start); b.set(W.tv, item(TW_VAL, (W.start - 1) * 10 + k))
    with b.repeat(W.cnt - 1):
        b.set(T.lo, item(TW_YEARS, T.j)); b.set(T.hi, item(TW_YEARS, T.j + 1))
        with b.if_(~(t < T.lo) & ~(t > T.hi)):
            b.set(T.a, item(TW_VAL, (T.j - 1) * 10 + k))
            b.set(W.tv, T.a + (item(TW_VAL, T.j * 10 + k) - T.a) * (t - T.lo) / (T.hi - T.lo + 0.000001))
        b.change(T.j, 1)

with b.define("twinCompute", []):  # same rule as 4_plan_next_scan.py: wait = half_width / fastest |slope|, kept in 0.5..3 years
    b.set(W.start, item(TW_START, person + 1)); b.set(W.cnt, item(TW_COUNT, person + 1))
    b.clear(SLOPE); b.clear(ICPT); b.clear(FIRST); b.set(T.c, 1); b.set(W.fast, 1); b.set(T.best, -1)
    with b.repeat(10):
        b.set(T.sx, 0); b.set(T.sy, 0); b.set(T.sxx, 0); b.set(T.sxy, 0); b.set(T.j, W.start)
        with b.repeat(W.cnt):
            b.set(T.x, item(TW_YEARS, T.j)); b.set(T.y, item(TW_VAL, (T.j - 1) * 10 + T.c))
            b.change(T.sx, T.x); b.change(T.sy, T.y); b.change(T.sxx, T.x * T.x); b.change(T.sxy, T.x * T.y); b.change(T.j, 1)
        b.set(T.s, (W.cnt * T.sxy - T.sx * T.sy) / (W.cnt * T.sxx - T.sx * T.sx))
        b.add(SLOPE, T.s); b.add(ICPT, (T.sy - T.s * T.sx) / W.cnt); b.add(FIRST, item(TW_VAL, (W.start - 1) * 10 + T.c))
        with b.if_(absv(T.s) > T.best): b.set(T.best, absv(T.s)); b.set(W.fast, T.c)
        b.change(T.c, 1)
    with b.if_(T.best < 0.000001): b.set(T.best, 0.000001)
    b.set(W.wait, HW / T.best); clamp(W.wait, 0.5, 3)
    b.set(W.last, item(TW_YEARS, W.start + W.cnt - 1)); b.set(W.next, W.last + W.wait)
    b.set(W.lastVal, 0); b.set(W.planWait, item(TW_PLAN, person + 1))
    b.set(W.planOK, absv(r2(W.wait) - W.planWait) < 0.006)

with b.define("twinColors", []):
    b.clear(TWCOL); b.clear(TWA); b.set(T.c, 1)
    with b.repeat(10):
        b.call("twval", T.c, year)
        b.set(T.f, (item(FIRST, T.c) - W.tv) / 0.8)  # shrinkage since the first scan; 0.8 = full colour
        clamp(T.f, 0, 1)
        b.add(TWCOL, floor(255 - 62 * T.f) * 65536 + floor(224 - 206 * T.f) * 256 + floor(138 - 107 * T.f))
        b.add(TWA, 0.25 + 0.75 * T.f); b.change(T.c, 1)

def chart_xy(t, val):  # map (year, value) into the bottom chart
    b.set(T.u, -228 + t / T.t * 276); b.set(T.v, -170 + (val - T.lo) / (T.hi - T.lo) * 70)

with b.define("watch", []):  # clicked twin region, else the fastest-changing one
    b.set(W.watch, W.fast)
    with b.if_(sel > 0):
        with b.if_(item(TWREG, sel) > 0): b.set(W.watch, item(TWREG, sel))
with b.define("twinChart", []):
    b.call("frame", -235, -176, 290, 82)
    b.call("watch")
    b.set(T.c, W.watch); b.set(T.lo, 999); b.set(T.hi, -999); b.set(T.j, W.start)
    with b.repeat(W.cnt):
        b.set(T.y, item(TW_VAL, (T.j - 1) * 10 + T.c))
        with b.if_(T.y < T.lo): b.set(T.lo, T.y)
        with b.if_(T.y > T.hi): b.set(T.hi, T.y)
        b.change(T.j, 1)
    b.set(T.f, item(ICPT, T.c) + item(SLOPE, T.c) * W.next)
    with b.if_(T.f - HW < T.lo): b.set(T.lo, T.f - HW)
    with b.if_(T.f + HW > T.hi): b.set(T.hi, T.f + HW)
    b.set(T.t, W.next + 0.5)
    with b.if_(year + 0.2 > T.t): b.set(T.t, year + 0.2)
    b.pen_size(2); b.pen_color(0xFFB347)  # own-slope line
    chart_xy(0, item(ICPT, T.c)); b.goto(T.u, T.v); b.pen_down(); chart_xy(W.next, T.f); b.goto(T.u, T.v); b.pen_up()
    b.set(W.lastVal, item(TW_VAL, (W.start + W.cnt - 2) * 10 + T.c))  # group-slope forecast from the last scan
    b.pen_color(0x888888); chart_xy(W.last, W.lastVal); b.goto(T.u, T.v); b.pen_down()
    chart_xy(W.next, W.lastVal + item(TW_G, T.c) * W.wait); b.goto(T.u, T.v); b.pen_up()
    b.pen_color(0xFFB347); b.pen_size(3)  # 80% range at the planned scan
    chart_xy(W.next, T.f - HW); b.goto(T.u, T.v); b.pen_down(); chart_xy(W.next, T.f + HW); b.goto(T.u, T.v); b.pen_up()
    b.pen_color(0x555555); b.pen_size(1); chart_xy(W.last + 1, T.lo); b.goto(T.u, -176); b.pen_down(); b.goto(T.u, -168); b.pen_up()  # fixed yearly schedule
    b.pen_color(0x64A0FF); chart_xy(year, T.lo); b.goto(T.u, -176); b.pen_down(); b.goto(T.u, -94); b.pen_up()
    b.pen_color(0xFFFFFF); b.pen_size(5); b.set(T.j, W.start)
    with b.repeat(W.cnt):
        chart_xy(item(TW_YEARS, T.j), item(TW_VAL, (T.j - 1) * 10 + T.c)); b.goto(T.u, T.v); b.pen_down(); b.pen_up(); b.change(T.j, 1)

with b.define("render", []):
    b.pen_clear()
    for Lx in (PN_T, PN_X, PN_Y, PN_S, PN_C, PN_R): b.clear(Lx)
    b.set(AOP, opacity)
    with b.if_(eq(tracts, 1)): b.set(AOP, 0.1)
    with b.if_(eq(layer, "twin")): b.call("twinColors")
    b.set(T.lo, -176)
    with b.if_(eq(view, "1D") | eq(layer, "twin")): b.set(T.lo, -88)
    b.set(T.hi, 160 - T.lo)  # box height
    with b.if_(eq(view, "3D") | eq(view, "4D")): b.call("render3d", -235, T.lo, 290, T.hi)
    with b.else_():
        with b.if_(eq(sliceMode, "multi")):
            b.call("slice", "A", -235, T.lo + T.hi / 2, 145, T.hi / 2)
            b.call("slice", "C", -90, T.lo + T.hi / 2, 145, T.hi / 2)
            b.call("slice", "S", -235, T.lo, 145, T.hi / 2)
            b.call("render3d", -90, T.lo, 145, T.hi / 2)
        with b.else_():
            b.call("slice", letter(1, sliceMode), -235, T.lo, 290, T.hi)  # "axial"->A, "coronal"->C, "sagittal"->S
    with b.if_(eq(view, "1D")): b.call("profile")
    with b.else_():
        with b.if_(eq(layer, "twin")): b.call("twinChart")

pin = V("pin", 0)  # 1 = the card shows a guide answer / about text; kept until the next click or command
with b.define("card", []):
    with b.if_(eq(pin, 1)): b.stop_this()
    with b.if_(eq(layer, "twin")):
        b.call("watch"); b.set(T.c, W.watch)
        b.set(CARD, J("Person ", person, " (made-up data)\nregion_", T.c, " · ", item(TW_REG, T.c), "\n", r3(item(SLOPE, T.c)),
                      "/y (group ", r3(item(TW_G, T.c)), ")\nNext scan: year ", r2(W.next)))
        with b.if_(eq(W.planOK, "true")): b.set(CARD, J(CARD, " ✓"))
        b.set(CARD, J(CARD, "\nwait ", r2(W.wait), " y vs 1 y fixed\nForecast ", r3(item(ICPT, T.c) + item(SLOPE, T.c) * W.next), " ± ", r3(HW), "\nYear ", r2(year)))
        with b.if_(year > W.last): b.set(CARD, J(CARD, " · forecast"))
        with b.else_(): b.set(CARD, J(CARD, " · measured"))
        b.stop_this()
    with b.if_(eq(sel, 0)): b.set(CARD, J("Braak stage ", item(STAGENAME, stage + 1), "\nClick a region · drag the 3D brain · menus above\nTeaching model, not medical advice")); b.stop_this()
    b.set(T.s, item(STG, sel))
    b.set(CARD, J(item(NAMES, sel), "\n", item(ATL_NAME, atlasI)))
    with b.if_(T.s > 0):
        b.set(CARD, J(CARD, " · Braak onset ", item(ROMAN, T.s + 1)))
        with b.if_(~(T.s > stage)): b.set(CARD, J(CARD, " · involved now"))
    b.set(CARD, J(CARD, "\n", item(INFO, sel)))

with b.define("select", ["v"]) as (v,):
    b.set(sel, item(LAB, v))
    with b.if_(eq(item(NAMES, sel), "") | eq(item(NAMES, sel), "Air") | eq(item(NAMES, sel), "Unknown")): b.set(sel, 0)

with b.define("loadAtlas", ["i", "why"]) as (i, why):
    b.set(atlasI, i)
    for n in range(5):
        with b.if_(eq(i, n + 1)):
            copy(LAB, AL[n]); copy(NAMES, ANM[n]); copy(COLR, ACL[n]); copy(STG, AST[n]); copy(INFO, AIN[n])
    b.call("select", cx + NX * (cy + NY * cz) + 1)
    with b.if_(eq(why, "")): toast(item(ATL_NAME, i))
    with b.else_(): toast(item(ATL_NAME, i), " · ", why)

# -- scans: overlay with non-destructive edits (original + previous kept) --
with b.define("scanRange", []):
    b.set(T.hi, -999999); b.set(T.lo, 999999); b.set(T.i, 1)
    with b.repeat(N):
        b.set(T.x, item(SCAN, T.i))
        with b.if_(T.x > T.hi): b.set(T.hi, T.x)
        with b.if_(T.x < T.lo): b.set(T.lo, T.x)
        b.change(T.i, 1)
    b.set(scanHi, T.hi); b.set(scanLo, T.lo)
    with b.if_(scanLo < 0.2 * scanHi): b.set(scanLo, 0.2 * scanHi)  # hide background so the brain shows through
    b.change(scanVer, 1)
with b.define("beginEdit", []):
    copy(SCANP, SCAN); b.clear(TMP); b.set(T.i, 1); b.set(T.m, 0)
    with b.repeat(N):
        with b.if_(item(SCAN, T.i) > T.m): b.set(T.m, item(SCAN, T.i))
        b.change(T.i, 1)
    b.set(T.i, 1)
with b.define("endEdit", ["label"]) as (label,):
    copy(SCAN, TMP); b.add(VERS, J("v", length(VERS), " · ", label)); b.call("scanRange")
    toast(J("your scan: ", label))

# ---------------- commands (menus, keys, guide) ----------------
def on(cmd): return b.if_(eq(CMD, cmd))
with b.define("twinOn", []):
    b.set(layer, "twin")
    with b.if_(ne(atlasI, 1)): b.call("loadAtlas", 1, "the twin regions are AAL regions")
with b.define("doCmd", []):
    b.set(pin, 0)
    for v_ in ("1D", "3D", "4D"):
        with on("view " + v_): b.set(view, v_); b.set(t4, timer); toast({"1D": "1D · intensity and region profile through the crosshair", "3D": "3D", "4D": "4D · tau stages over time"}[v_])
    for s_ in ("multi", "axial", "coronal", "sagittal"):
        with on("view 2D " + s_): b.set(view, "2D"); b.set(sliceMode, s_); toast("2D · " + ("4-up" if s_ == "multi" else s_))
    for n in range(5):
        with on(f"atlas {n + 1}"): b.call("loadAtlas", n + 1, "chosen by you")
    for l_ in ("tau", "atlas", "none"):
        with on("layer " + l_): b.set(layer, l_)
    with on("layer twin"): b.call("twinOn")
    with on("draw"):
        b.set(drawing, 1 - drawing); b.set(filled, 0)
        with b.if_(eq(drawing, 1)):
            toast("Drawing: drag on a slice to paint")
            with b.if_(eq(view, "3D") | eq(view, "4D")): b.set(view, "2D")
        with b.else_(): toast("ROI ", roiCount * VOXMM ** 3, " mm³")
    with on("filled"):
        b.set(drawing, 1); b.set(filled, 1); toast("Filled pen on: draw a closed outline")
        with b.if_(eq(view, "3D") | eq(view, "4D")): b.set(view, "2D")
    with on("undo"):
        b.set(T.i, 1)
        with b.repeat(length(STROKE)): b.replace(ROI, item(STROKE, T.i), 0); b.change(T.i, 1)
        b.change(roiCount, -length(STROKE)); b.clear(STROKE); b.change(roiVer, 1)
    with on("clear roi"):
        b.clear(ROI)
        with b.repeat(N): b.add(ROI, 0)
        b.set(roiCount, 0); b.clear(STROKE); b.change(roiVer, 1)
    with on("volume"): toast("ROI volume: ", roiCount * VOXMM ** 3, " mm³ (", roiCount, " voxels of ", VOXMM, " mm)")
    with on("save roi"): b.show_list(ROI); toast("Right-click the ROI list → export (one value per voxel)")
    with on("tracts"):
        b.set(tracts, 1 - tracts)
        with b.if_(eq(tracts, 1)): b.set(view, "3D"); toast("DTI tracts: Yeh 2022 HCP atlas (1,200 sampled streamlines)")
    with on("scan open"):
        b.show_list(SCAN)
        toast("Right-click 'your scan' → import a .txt: one value per voxel, ", NX, "×", NY, "×", NZ, " MNI grid at 3 mm, x fastest. Stays in your browser.")
    with on("scan demo"):
        copy(SCAN, T1); copy(SCAN0, T1); b.clear(VERS); b.add(VERS, "v0 · original (template copy)")
        b.set(scanOn, 1); b.call("scanRange"); toast("Loaded the template as a scan (original kept)")
    with b.if_(eq(scanOn, 1)):
        with on("scan smooth"):
            b.call("beginEdit"); b.set(T.i, 1)
            with b.repeat(N):
                b.set(T.x, (T.i - 1) % NX); b.set(T.y, floor((T.i - 1) / NX) % NY); b.set(T.z, floor((T.i - 1) / (NX * NY)))
                b.set(T.sum, 0)
                with b.if_((T.x > 0) & (T.x < NX - 1) & (T.y > 0) & (T.y < NY - 1) & (T.z > 0) & (T.z < NZ - 1)):
                    for dz in (-1, 0, 1):
                        for dy in (-1, 0, 1):
                            for dx in (-1, 0, 1):
                                b.change(T.sum, item(SCAN, T.i + dx + NX * dy + NX * NY * dz))
                b.add(TMP, T.sum / 27); b.change(T.i, 1)
            b.call("endEdit", "Smooth (3×3×3 mean)")
        with on("scan threshold"):
            b.call("beginEdit")
            with b.repeat(N):
                with b.if_(item(SCAN, T.i) < 0.5 * T.m): b.add(TMP, 0)
                with b.else_(): b.add(TMP, item(SCAN, T.i))
                b.change(T.i, 1)
            b.call("endEdit", "Threshold at 50% of max")
        with on("scan z"):
            b.call("beginEdit"); b.set(T.n, 0); b.set(T.sum, 0); b.set(T.sxx, 0)
            with b.repeat(N):
                b.set(T.x, item(SCAN, T.i))
                with b.if_(ne(T.x, 0)): b.change(T.n, 1); b.change(T.sum, T.x); b.change(T.sxx, T.x * T.x)
                b.change(T.i, 1)
            b.set(T.mu, T.sum / T.n); b.set(T.sd, sqrt(T.sxx / T.n - T.mu * T.mu))
            with b.if_(eq(T.sd, 0)): b.set(T.sd, 1)
            b.set(T.i, 1)
            with b.repeat(N):
                b.set(T.x, item(SCAN, T.i))
                with b.if_(eq(T.x, 0)): b.add(TMP, 0)
                with b.else_(): b.add(TMP, (T.x - T.mu) / T.sd)
                b.change(T.i, 1)
            b.call("endEdit", "Z-score (non-zero voxels)")
        with on("scan invert"):
            b.call("beginEdit")
            with b.repeat(N):
                b.set(T.x, item(SCAN, T.i))
                with b.if_(eq(T.x, 0)): b.add(TMP, 0)
                with b.else_(): b.add(TMP, T.m - T.x)
                b.change(T.i, 1)
            b.call("endEdit", "Invert")
        with on("scan roi"):
            with b.if_(eq(roiCount, 0)): toast("Draw an ROI first")
            with b.else_():
                b.call("beginEdit")
                with b.repeat(N): b.add(TMP, item(SCAN, T.i) * item(ROI, T.i)); b.change(T.i, 1)
                b.call("endEdit", "Keep only drawn ROI")
        with on("scan undo"):
            with b.if_(length(VERS) > 1): copy(SCAN, SCANP); b.add(VERS, J("v", length(VERS), " · undo")); b.call("scanRange"); toast("Undid the last edit")
        with on("scan revert"): copy(SCAN, SCAN0); b.add(VERS, J("v", length(VERS), " · original")); b.call("scanRange"); toast("Reverted to the original")
        with on("scan versions"): toast(J("Versions: ", X("data_listcontents", {}, {"LIST": [VERS.name, VERS.id]})))
        with on("scan remove"):
            b.clear(SCAN); b.clear(SCAN0); b.clear(SCANP); b.clear(VERS); b.set(scanOn, 0); b.change(scanVer, 1); b.hide_list(SCAN); toast("Scan removed")
    with b.if_(eq(scanOn, 0) & contains(CMD, "scan ") & ne(CMD, "scan open") & ne(CMD, "scan demo")):
        toast("Open a scan first (Scans → Open your scan, or Use template as a scan)")
    with on("twin prev"):
        with b.if_(person > 0): b.change(person, -1)
    with on("twin next"):
        with b.if_(person < len(starts) - 1): b.change(person, 1)
    with on("twin soonest"):
        b.set(T.i, 1); b.set(T.best, 99)
        with b.repeat(length(TW_PLAN)):
            with b.if_(item(TW_PLAN, T.i) < T.best): b.set(T.best, item(TW_PLAN, T.i)); b.set(person, T.i - 1)
            b.change(T.i, 1)
    with b.if_(contains(CMD, "twin ") & ne(layer, "twin")): b.call("twinOn")
    with on("twin about"):
        b.set(CARD, "Adaptive digital brain (made-up data; nothing here is a result about real brains). 1 snapshot: 10 region values per scan. "
                    "2 progression: scan-order network 90.4% vs logistic regression 90.4% (no gain). 3 forecast: own-slope error 0.0806 vs no-change "
                    "0.0780 and group-slope 0.0628; 80% range covered 77%. 4 planner: wait = range / fastest change, 0.5–3 y; mean 1.51 y vs 1 y fixed. "
                    "Regions are drawn on AAL areas for display only. Chart: dots = scans, orange = own slope with 80% bar at the planned scan, grey = group slope, blue = year. Source: adaptive_digital_brain, run 12 Oct 2026.")
        b.set(pin, 1)
    with on("sources"):
        b.set(CARD, "Scratch + TurboWarp · MNI152 · AAL · Julich-Brain 3.1 · CIT168 · SUIT lobules · PD25 · Yeh 2022 tracts · "
                    "Braak & Braak 1991 / Schöll 2016 · adaptive_digital_brain (made-up data). Atlases resampled to 3 mm, so the smallest nuclei may be missing.")
        b.set(pin, 1)
    with on("ask"): b.broadcast("ask")
    b.broadcast("ui")
with b.on_receive("cmd"): b.call("doCmd")

PICK = [("cerebell|reference region|lobule", 4), ("nigra|parkinson|subthalamic|red nucleus", 5),
        ("basal ganglia|putamen|caudate|striat|pallid|off-target|subcortical", 3),
        ("entorhinal|hippocamp|subfield|earliest|first|cytoarch|julich", 2), ("whole brain|lobe|aal", 1)]
def any_of(words):
    e = None
    for w_ in words.split("|"):
        c = contains(answer, w_); e = c if e is None else (e | c)
    return e
with b.on_receive("ask"):  # offline guide: same notes and atlas suggestions as blackbox.html (no network in Scratch)
    b.ask("Ask about the brain, tau, a region, the twin, or say “use the cerebellum atlas”…")
    with b.if_(eq(answer, "")): b.stop_this()
    with b.if_(any_of("start|first|begin|earliest")):
        b.set(CARD, "Tau tangles usually appear first in the locus coeruleus (brainstem), then transentorhinal and entorhinal cortex (Braak I–II), limbic regions (III), temporal neocortex (IV), association cortex (V) and finally primary sensory, motor and visual cortex (VI).")
    with b.else_():
        with b.if_(any_of("reference|cerebell")): b.set(CARD, "Cerebellum: timing and coordination. Largely spared by tau, which is why (inferior) cerebellar gray matter is the tau-PET reference region.")
        with b.else_():
            with b.if_(any_of("twin|forecast|next scan|digital")): b.set(CMD, "twin about"); b.broadcast("cmd")
            with b.else_():
                with b.if_(any_of("stage")): b.set(CARD, J("Current stage: ", item(STAGENAME, stage + 1), "."))
                with b.else_():
                    with b.if_(sel > 0): b.set(CARD, J(item(NAMES, sel), ": ", item(INFO, sel)))
                    with b.else_(): b.set(CARD, "Click a region and ask about it, or use the menus for views, atlases and tools.")
    b.set(CARD, J(CARD, "\n(Built-in notes; the live AI guide is on the full Black Box page.)")); b.set(pin, 1); b.broadcast("ui")
    b.set(T.p, 0)
    for words, n in PICK:
        with b.if_(eq(T.p, 0) & any_of(words)): b.set(T.p, n)
    with b.if_((T.p > 0) & ne(T.p, atlasI)): b.call("loadAtlas", T.p, "best match for your question")

# ---------------- pointer: rotate, set crosshair, draw ROI ----------------
with b.define("hit", []):  # panel under the mouse -> T.hit (0 = none)
    b.set(T.hit, 0); b.set(T.i, 1)
    with b.repeat(length(PN_T)):
        b.set(T.x0, item(PN_X, T.i)); b.set(T.y0, item(PN_Y, T.i)); b.set(T.sz, item(PN_S, T.i))
        with b.if_(~(mouse_x < T.x0) & (mouse_x < T.x0 + item(PN_C, T.i) * T.sz) & ~(mouse_y < T.y0) & (mouse_y < T.y0 + item(PN_R, T.i) * T.sz)):
            b.set(T.hit, T.i)
        b.change(T.i, 1)
with b.define("cell", []):  # mouse -> slice cell in panel T.hit -> VV (0 if outside)
    b.set(T.x0, item(PN_X, T.hit)); b.set(T.y0, item(PN_Y, T.hit)); b.set(T.sz, item(PN_S, T.hit)); b.set(T.plane, item(PN_T, T.hit))
    b.set(T.col, floor((mouse_x - T.x0) / T.sz)); b.set(T.row, floor((mouse_y - T.y0) / T.sz)); b.set(VV, 0)
    with b.if_(~(T.col < 0) & (T.col < item(PN_C, T.hit)) & ~(T.row < 0) & (T.row < item(PN_R, T.hit))): b.call("vox", T.plane, T.col, T.row)
with b.define("pick3d", []):
    b.set(T.best, 999999); b.set(T.p, 0); b.set(T.i, 1)
    b.set(T.ex, item(PN_X, T.hit) + 45 * item(PN_S, T.hit)); b.set(T.ey, item(PN_Y, T.hit) + 45 * item(PN_S, T.hit)); b.set(T.sz, item(PN_S, T.hit))
    with b.repeat(M):
        with b.if_(item(SF, T.i) > 0):
            b.set(T.d, (T.ex + item(SU, T.i) * T.sz - mouse_x) * (T.ex + item(SU, T.i) * T.sz - mouse_x) + (T.ey + item(SV, T.i) * T.sz - mouse_y) * (T.ey + item(SV, T.i) * T.sz - mouse_y))
            with b.if_(T.d < T.best): b.set(T.best, T.d); b.set(T.p, T.i)
        b.change(T.i, 1)
    with b.if_((T.p > 0) & (T.best < 64)):
        b.set(cx, item(SX, T.p)); b.set(cy, item(SY, T.p)); b.set(cz, item(SZ, T.p))
        b.set(T.q, item(SPROBE, T.p))
        with b.if_(eq(item(LAB, T.q), 0)): b.set(T.q, item(SSELF, T.p))
        b.call("select", T.q)
with b.define("fill", ["plane"]) as (pl,):  # filled pen: everything enclosed by the ROI on this slice becomes ROI
    dims(pl); b.clear(FV); b.clear(Q); b.set(T.row, 0)
    with b.repeat(T.rows):
        b.set(T.col, 0)
        with b.repeat(T.cols):
            b.call("vox", pl, T.col, T.row); b.add(FV, item(ROI, VV) * 2)
            with b.if_(eq(item(ROI, VV), 0) & (eq(T.col, 0) | eq(T.row, 0) | eq(T.col, T.cols - 1) | eq(T.row, T.rows - 1))):
                b.add(Q, T.col + T.row * T.cols + 1); b.replace(FV, length(FV), 1)
            b.change(T.col, 1)
        b.change(T.row, 1)
    b.set(T.j, 1)
    with b.until(T.j > length(Q)):
        b.set(T.p, item(Q, T.j) - 1); b.set(T.col, T.p % T.cols); b.set(T.row, floor(T.p / T.cols))
        for dc, dr in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            with b.if_(~(T.col + dc < 0) & (T.col + dc < T.cols) & ~(T.row + dr < 0) & (T.row + dr < T.rows)):
                b.set(T.q, T.p + dc + dr * T.cols + 1)
                with b.if_(eq(item(FV, T.q), 0)): b.replace(FV, T.q, 1); b.add(Q, T.q)
        b.change(T.j, 1)
    b.set(T.p, 1)
    with b.repeat(length(FV)):
        with b.if_(eq(item(FV, T.p), 0)):
            b.call("vox", pl, (T.p - 1) % T.cols, floor((T.p - 1) / T.cols))
            with b.if_(item(T1, VV) > 0): b.replace(ROI, VV, 1); b.add(STROKE, VV); b.change(roiCount, 1)
        b.change(T.p, 1)

PR = type("PR", (), {n: V("pr_" + n, 0) for n in "hit mx my yaw0 pitch0 moved plane".split()})
PL = type("PL", (), {n: V("pl_" + n, 0) for n in "c r first steps k".split()})
with b.define("paintCell", ["col", "row"]) as (col, row):
    b.call("vox", PR.plane, col, row)
    with b.if_(~(col < 0) & (col < item(PN_C, PR.hit)) & ~(row < 0) & (row < item(PN_R, PR.hit))):
        with b.if_((item(T1, VV) > 0) & eq(item(ROI, VV), 0)):
            b.replace(ROI, VV, 1); b.add(STROKE, VV); b.change(roiCount, 1); b.change(roiVer, 1)
with b.define("paintAt", []):  # brush: paint every cell on the line from the previous sample, so fast drags leave no gaps
    b.set(T.hit, PR.hit); b.call("cell")
    with b.if_(eq(PL.first, 1)): b.set(PL.c, T.col); b.set(PL.r, T.row); b.set(PL.first, 0)
    b.set(PL.steps, absv(T.col - PL.c))
    with b.if_(absv(T.row - PL.r) > PL.steps): b.set(PL.steps, absv(T.row - PL.r))
    b.set(PL.k, 0)
    with b.repeat(PL.steps + 1):
        b.call("paintCell", rnd(PL.c + (T.col - PL.c) * PL.k / (PL.steps + 0.000001)), rnd(PL.r + (T.row - PL.r) * PL.k / (PL.steps + 0.000001)))
        b.change(PL.k, 1)
    b.set(PL.c, T.col); b.set(PL.r, T.row)
with b.define("crossAt", []):  # move the crosshair to the voxel under the mouse
    b.set(T.hit, PR.hit); b.call("cell")
    with b.if_(VV > 0):
        b.set(T.p, VV - 1); b.set(cx, T.p % NX); b.set(cy, floor(T.p / NX) % NY); b.set(cz, floor(T.p / (NX * NY))); b.call("select", VV)
with b.on_receive("press"):  # the broadcast can arrive after a quick click is released, so every action runs once before its drag loop
    with b.if_(eq(pin, 1)): b.set(pin, 0); b.broadcast("ui")
    b.call("hit"); b.set(PR.hit, T.hit)
    with b.if_(eq(PR.hit, 0)): b.stop_this()
    with b.if_(eq(item(PN_T, PR.hit), "R")):
        b.set(PR.mx, mouse_x); b.set(PR.my, mouse_y); b.set(PR.yaw0, yaw); b.set(PR.pitch0, pitch); b.set(PR.moved, 0)
        with b.until(~mouse_down):
            with b.if_((absv(mouse_x - PR.mx) + absv(mouse_y - PR.my)) > 3): b.set(PR.moved, 1)
            b.set(yaw, PR.yaw0 - (mouse_x - PR.mx) * 1.5); b.set(pitch, PR.pitch0 + (mouse_y - PR.my) * 1.5); clamp(pitch, -89, 89)
        with b.if_(eq(PR.moved, 0)): b.set(T.hit, PR.hit); b.call("pick3d")
        b.stop_this()
    with b.if_(eq(drawing, 1)):
        b.clear(STROKE); b.set(PR.plane, item(PN_T, PR.hit)); b.set(PL.first, 1); b.call("paintAt")
        with b.until(~mouse_down): b.call("paintAt")
        with b.if_(eq(filled, 1)): b.call("fill", PR.plane)
        b.change(roiVer, 1); toast("ROI ", roiCount * VOXMM ** 3, " mm³")
        b.stop_this()
    b.call("crossAt")
    with b.until(~mouse_down): b.call("crossAt")

for k_, dyaw, dp, ds in (("left arrow", 10, 0, -1), ("right arrow", -10, 0, 1), ("up arrow", 0, 10, 1), ("down arrow", 0, -10, -1)):
    with b.on_key(k_):
        with b.if_(eq(view, "3D") | eq(view, "4D")):
            b.change(yaw, dyaw); b.change(pitch, dp); clamp(pitch, -89, 89)
        with b.else_():
            with b.if_(eq(sliceMode, "sagittal")): b.change(cx, ds); clamp(cx, 0, NX - 1)
            with b.else_():
                with b.if_(eq(sliceMode, "coronal")): b.change(cy, ds); clamp(cy, 0, NY - 1)
                with b.else_(): b.change(cz, ds); clamp(cz, 0, NZ - 1)
            b.call("select", cx + NX * (cy + NY * cz) + 1)

# ---------------- main loop ----------------
with b.define("imported", []):
    copy(SCAN0, SCAN); b.clear(VERS); b.add(VERS, "v0 · original"); b.set(scanOn, 1); b.call("scanRange"); b.hide_list(SCAN); toast("Loaded your scan (original kept)")
with b.on_flag():
    b.hide(); b.pen_clear()
    for v_, init in ((view, "3D"), (sliceMode, "multi"), (layer, "tau"), (stage, 2), (opacity, 0.6), (yaw, -90), (pitch, 10), (tracts, 0),
                     (drawing, 0), (filled, 0), (roiCount, 0), (scanOn, 0), (sel, 0), (openMenu, ""), (person, 0), (year, 0), (lastSig, ""),
                     (cx, NX // 2), (cy, NY // 2 - 6), (cz, NZ // 2)):
        b.set(v_, init)
    b.hide_var(person); b.hide_var(year); b.hide_list(ROI); b.hide_list(SCAN)
    b.clear(ROI)
    with b.repeat(N): b.add(ROI, 0)
    for Lx in (SU, SV, SD, SF):
        b.clear(Lx)
        with b.repeat(M): b.add(Lx, 0)
    for Lx in (SCAN, SCAN0, SCANP, VERS, STROKE): b.clear(Lx)
    b.call("loadAtlas", 1, "")
    lastPerson = V("lastPerson", -1); b.set(lastPerson, -1)
    b.broadcast("ui")
    with b.forever():
        with b.if_(eq(view, "4D")):
            b.set(T.s, floor((timer - t4) / 1.4) % 7)
            with b.if_(ne(T.s, stage)): b.set(stage, T.s); toast("Stage ", item(STAGENAME, stage + 1))
        with b.if_(ne(lastPerson, person)): b.set(lastPerson, person); b.call("twinCompute")
        with b.if_(eq(scanOn, 0) & eq(length(SCAN), N)): b.call("imported")  # a scan was imported into the list
        b.set(sig, J(view, sliceMode, atlasI, layer, stage, opacity, cx, "/", cy, "/", cz, yaw, "/", pitch, tracts, roiVer, scanVer, person, "/", year, sel))
        with b.if_(ne(sig, lastSig)):
            b.call("render"); b.call("card"); b.set(lastSig, sig)

# ================= Card + toast =================
card = P.sprite("Card"); card.props.update(x=44, y=-88)
card.costume("c", '<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"></svg>', 1, 1)
shown = card.var("shown", "")
with card.on_flag():
    card.set(shown, "")
    with card.forever():
        with card.if_(ne(CARD, shown)):
            card.set(shown, CARD)
            with card.if_(eq(CARD, "")): card.say("")
            with card.else_(): card.say(CARD)
toastS = P.sprite("Toast"); toastS.props.update(x=-150, y=135)
toastS.costume("t", '<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"></svg>', 1, 1)
with toastS.on_receive("toast"): toastS.say_for(TOAST, 2.6)

# ================= Menu buttons (clones) =================
MENU = [
    ("View", [("1D profile", "view 1D", "|view=1D|"), ("2D · 4-up", "view 2D multi", "|view=2D|slice=multi|"), ("2D · axial", "view 2D axial", "|view=2D|slice=axial|"),
              ("2D · coronal", "view 2D coronal", "|view=2D|slice=coronal|"), ("2D · sagittal", "view 2D sagittal", "|view=2D|slice=sagittal|"),
              ("3D", "view 3D", "|view=3D|"), ("4D · stages over time", "view 4D", "|view=4D|")]),
    ("Atlas", [(a["name"], f"atlas {i + 1}", f"|atlas={i + 1}|") for i, a in enumerate(A)]),
    ("Layer", [("Tau stage", "layer tau", "|layer=tau|"), ("Atlas colors", "layer atlas", "|layer=atlas|"), ("Anatomy only", "layer none", "|layer=none|"),
               ("Digital twin (made-up data)", "layer twin", "|layer=twin|")]),
    ("Tools", [("Draw ROI (toggle)", "draw", "|draw=1|"), ("Filled pen", "filled", "|filled=1|"), ("Undo stroke", "undo", ""), ("Clear ROI", "clear roi", ""),
               ("ROI volume", "volume", ""), ("Save ROI (export list)", "save roi", ""), ("DTI tracts (toggle)", "tracts", "|tracts=1|")]),
    ("Scans", [("Open your scan…", "scan open", ""), ("Use template as a scan", "scan demo", ""), ("Smooth (3×3×3 mean)", "scan smooth", ""),
               ("Threshold at 50% of max", "scan threshold", ""), ("Z-score (non-zero voxels)", "scan z", ""), ("Invert", "scan invert", ""),
               ("Keep only drawn ROI", "scan roi", ""), ("Undo last edit", "scan undo", ""), ("Revert to original", "scan revert", ""),
               ("List versions", "scan versions", ""), ("Remove scan", "scan remove", "")]),
    ("Twin", [("Show twin layer", "layer twin", "|layer=twin|"), ("Previous person", "twin prev", ""), ("Next person", "twin next", ""),
              ("Soonest next scan", "twin soonest", ""), ("About the model", "twin about", "")]),
    ("Ask", None), ("Sources", None),
]
bt = P.sprite("Buttons")
BX, BY, BCAT, BCMD, BKEY = (bt.list(n) for n in ("btn x", "btn y", "btn cat", "btn cmd", "btn key"))
def btn_svg(text, w, on, top):
    fg = "#ffb347" if on else ("#fff" if top else "#ddd")
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="15" viewBox="0 0 {w} 15"><rect x="0.5" y="0.5" width="{w - 1}" height="14" '
            f'fill="{"#111" if top else "#0b0b0b"}" stroke="#444"/><text x="5" y="11" font-family="sans-serif" font-size="9" fill="{fg}">'
            + text.replace("&", "&amp;") + "</text></svg>")
def add_btn(text, x, y, w, cat, cmd, key, top):
    bt.lists[BX.id][1].append(x); bt.lists[BY.id][1].append(y)
    bt.lists[BCAT.id][1].append(cat); bt.lists[BCMD.id][1].append(cmd); bt.lists[BKEY.id][1].append(key)
    bt.costume(text + " off", btn_svg(text, w, False, top), 0, 0); bt.costume(text + " on", btn_svg(text, w, True, top), 0, 0)
TW_ = 58
for ci, (cat, items) in enumerate(MENU):
    x = -238 + ci * (TW_ + 1)
    add_btn(cat, x, 179, TW_, "", "ask" if cat == "Ask" else ("sources" if cat == "Sources" else "menu " + cat), "", True)
    for ii, (label, cmd, key) in enumerate(items or []):
        add_btn(label, min(x, 240 - 150), 163 - ii * 15, 150, cat, cmd, key, False)
myI = bt.var("myI", 0)
with bt.on_flag():
    bt.hide(); bt.set(myI, 0)
    with bt.repeat(length(BX)): bt.change(myI, 1); bt.clone()
    bt.set(myI, 0)  # the original stays hidden and ignores "ui"
with bt.define("refresh", []):
    bt.set(T.c, item(BCAT, myI))
    with bt.if_(eq(T.c, "") | eq(T.c, openMenu)): bt.show(); bt.front()
    with bt.else_(): bt.hide()
    bt.set(T.f, 0)
    with bt.if_(ne(item(BKEY, myI), "")):
        with bt.if_(contains(ui, item(BKEY, myI))): bt.set(T.f, 1)
    with bt.if_(eq(T.c, "") & eq(openMenu, item(BCMD, myI)) ): bt.set(T.f, 1)
    bt.costume_no(myI * 2 - 1 + T.f)
with bt.on_clone():
    bt.goto(item(BX, myI), item(BY, myI)); bt.call("refresh")
with bt.on_receive("ui"):
    with bt.if_(myI > 0): bt.call("refresh")
with bt.on_clicked():
    bt.set(T.c, item(BCMD, myI))
    with bt.if_(contains(T.c, "menu ")):
        with bt.if_(eq(openMenu, T.c)): bt.set(openMenu, "")
        with bt.else_(): bt.set(openMenu, T.c)
        bt.broadcast("ui"); bt.stop_this()
    bt.set(openMenu, ""); bt.set(CMD, T.c); bt.broadcast("cmd")
# the "menu X" top buttons open category X: store categories as "menu X" so refresh can compare directly
bt.lists[BCAT.id][1] = ["" if c == "" else "menu " + c for c in bt.lists[BCAT.id][1]]
# ui state string for highlights
with b.on_receive("ui"):
    with b.if_(eq(openMenu, "") & eq(pin, 0)):
        b.show_var(stage); b.show_var(opacity)
        with b.if_(eq(layer, "twin")): b.show_var(person); b.show_var(year)
        with b.else_(): b.hide_var(person); b.hide_var(year)
    with b.else_(): b.hide_var(stage); b.hide_var(opacity); b.hide_var(person); b.hide_var(year)
    b.set(ui, J("|view=", view, "|slice=", sliceMode, "|atlas=", atlasI, "|layer=", layer, "|draw=", drawing, "|filled=", filled, "|tracts=", tracts, "|"))
    b.broadcast("ui2")
with bt.on_receive("ui2"):
    with bt.if_(myI > 0): bt.call("refresh")

n = P.save(OUT)
print("blocks", n, "->", OUT)
