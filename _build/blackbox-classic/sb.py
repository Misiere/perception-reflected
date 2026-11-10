# Minimal Python -> Scratch 3 (.sb3) compiler: expressions are lazy trees, statements build block stacks.
import hashlib, json, zipfile, itertools
from contextlib import contextmanager

_ids = (f"i{n}" for n in itertools.count())
nid = lambda: next(_ids)

class X:
    """Lazy reporter/boolean expression."""
    def __init__(s, op, inputs=None, fields=None, shape="r", mutation=None):
        s.op, s.inputs, s.fields, s.shape, s.mutation = op, inputs or {}, fields or {}, shape, mutation
    def __add__(s, o): return X("operator_add", {"NUM1": s, "NUM2": o})
    def __radd__(s, o): return X("operator_add", {"NUM1": o, "NUM2": s})
    def __sub__(s, o): return X("operator_subtract", {"NUM1": s, "NUM2": o})
    def __rsub__(s, o): return X("operator_subtract", {"NUM1": o, "NUM2": s})
    def __mul__(s, o): return X("operator_multiply", {"NUM1": s, "NUM2": o})
    def __rmul__(s, o): return X("operator_multiply", {"NUM1": o, "NUM2": s})
    def __truediv__(s, o): return X("operator_divide", {"NUM1": s, "NUM2": o})
    def __rtruediv__(s, o): return X("operator_divide", {"NUM1": o, "NUM2": s})
    def __mod__(s, o): return X("operator_mod", {"NUM1": s, "NUM2": o})
    def __neg__(s): return X("operator_subtract", {"NUM1": 0, "NUM2": s})
    def __lt__(s, o): return X("operator_lt", {"OPERAND1": s, "OPERAND2": o}, shape="b")
    def __gt__(s, o): return X("operator_gt", {"OPERAND1": s, "OPERAND2": o}, shape="b")
    def __le__(s, o): return ~(s > o)
    def __ge__(s, o): return ~(s < o)
    def __and__(s, o): return X("operator_and", {"OPERAND1": s, "OPERAND2": o}, shape="b")
    def __or__(s, o): return X("operator_or", {"OPERAND1": s, "OPERAND2": o}, shape="b")
    def __invert__(s): return X("operator_not", {"OPERAND": s}, shape="b")

class Var(X):
    def __init__(s, name, vid): s.name, s.id = name, vid
class Lst:
    def __init__(s, name, lid): s.name, s.id = name, lid
class Menu:
    def __init__(s, op, field, value): s.op, s.field, s.value = op, field, value

def eq(a, b): return X("operator_equals", {"OPERAND1": a, "OPERAND2": b}, shape="b")
def ne(a, b): return ~eq(a, b)
def J(*p):
    p = list(p)
    while len(p) > 1: p[-2:] = [X("operator_join", {"STRING1": p[-2], "STRING2": p[-1]})]
    return p[0]
def mathop(op, x): return X("operator_mathop", {"NUM": x}, {"OPERATOR": [op, None]})
floor = lambda x: mathop("floor", x); absv = lambda x: mathop("abs", x); sqrt = lambda x: mathop("sqrt", x)
sin = lambda x: mathop("sin", x); cos = lambda x: mathop("cos", x); ceil = lambda x: mathop("ceiling", x)
def rnd(x): return X("operator_round", {"NUM": x})
def contains(a, b): return X("operator_contains", {"STRING1": a, "STRING2": b}, shape="b")
def letter(i, s): return X("operator_letter_of", {"LETTER": i, "STRING": s})
def strlen(s): return X("operator_length", {"STRING": s})
def item(L, i): return X("data_itemoflist", {"INDEX": i}, {"LIST": [L.name, L.id]})
def itemnum(L, x): return X("data_itemnumoflist", {"ITEM": x}, {"LIST": [L.name, L.id]})
def length(L): return X("data_lengthoflist", {}, {"LIST": [L.name, L.id]})
def has(L, x): return X("data_listcontainsitem", {"ITEM": x}, {"LIST": [L.name, L.id]}, shape="b")
mouse_x = X("sensing_mousex"); mouse_y = X("sensing_mousey"); timer = X("sensing_timer")
mouse_down = X("sensing_mousedown", shape="b"); answer = X("sensing_answer")
def key_pressed(k): return X("sensing_keypressed", {"KEY_OPTION": Menu("sensing_keyoptions", "KEY_OPTION", k)}, shape="b")
def arg(name): return X("argument_reporter_string_number", fields={"VALUE": [name, None]})

class Target:
    def __init__(s, proj, name, is_stage=False):
        s.proj, s.name, s.is_stage = proj, name, is_stage
        s.blocks, s.vars, s.lists, s.costumes, s.procs = {}, {}, {}, [], {}
        s.stack = None; s.y = 0
        s.props = {"x": 0, "y": 0, "visible": True, "size": 100}
    # -- data --
    def var(s, name, init=0):
        v = Var(name, nid()); s.vars[v.id] = [name, init]; return v
    def list(s, name, values=()):
        L = Lst(name, nid()); s.lists[L.id] = [name, list(values)]; return L
    def costume(s, name, svg, cx, cy):
        h = hashlib.md5(svg.encode()).hexdigest(); s.proj.assets[h + ".svg"] = svg
        s.costumes.append({"assetId": h, "name": name, "md5ext": h + ".svg", "dataFormat": "svg", "bitmapResolution": 1,
                           "rotationCenterX": cx, "rotationCenterY": cy})
    # -- block emission --
    def _block(s, op, parent, fields=None, shadow=False, top=False, mutation=None):
        i = nid()
        b = {"opcode": op, "next": None, "parent": parent, "inputs": {}, "fields": fields or {}, "shadow": shadow, "topLevel": top}
        if top: b["x"], b["y"] = 0, s.y; s.y += 400
        if mutation: b["mutation"] = mutation
        s.blocks[i] = b; return i
    def _mat(s, e, parent):
        """Materialise expression e as an input of block `parent`; returns the input array."""
        if isinstance(e, bool): e = "true" if e else "false"
        if isinstance(e, (int, float)): return [1, [4, repr(e) if isinstance(e, float) else str(e)]]
        if isinstance(e, str): return [1, [10, e]]
        if isinstance(e, Var): return [3, [12, e.name, e.id], [10, ""]]
        if isinstance(e, Menu): return [1, s._block(e.op, parent, {e.field: [e.value, None]}, shadow=True)]
        i = s._block(e.op, parent, dict(e.fields), mutation=e.mutation)
        for k, v in e.inputs.items(): s.blocks[i]["inputs"][k] = s._mat(v, i)
        return [2, i] if e.shape == "b" else [3, i, [10, ""]]
    def st(s, op, inputs=None, fields=None, mutation=None):
        i = s._block(op, None, fields, mutation=mutation)
        for k, v in (inputs or {}).items(): s.blocks[i]["inputs"][k] = s._mat(v, i)
        s.stack.append(i); return i
    def _link(s, ids, parent):
        for n, i in enumerate(ids):
            s.blocks[i]["parent"] = parent if n == 0 else ids[n - 1]
            if n: s.blocks[ids[n - 1]]["next"] = i
        return ids[0] if ids else None
    @contextmanager
    def _body(s, block, key):
        outer, s.stack = s.stack, []
        try: yield
        finally:
            body, s.stack = s.stack, outer
            if body: s.blocks[block]["inputs"][key] = [2, s._link(body, block)]
    @contextmanager
    def hat(s, op, fields=None, inputs=None):
        h = s._block(op, None, fields, top=True)
        for k, v in (inputs or {}).items(): s.blocks[h]["inputs"][k] = s._mat(v, h)
        outer, s.stack = s.stack, []
        try: yield
        finally:
            body, s.stack = s.stack, outer
            if body: s.blocks[h]["next"] = s._link(body, h)
    # -- hats --
    def on_flag(s): return s.hat("event_whenflagclicked")
    def on_key(s, k): return s.hat("event_whenkeypressed", {"KEY_OPTION": [k, None]})
    def on_receive(s, m): return s.hat("event_whenbroadcastreceived", {"BROADCAST_OPTION": [m, s.proj.bc(m)]})
    def on_clicked(s): return s.hat("event_whenthisspriteclicked")
    def on_stage_clicked(s): return s.hat("event_whenstageclicked")
    def on_clone(s): return s.hat("control_start_as_clone")
    @contextmanager
    def define(s, name, params=(), warp=True):
        argids = [nid() for _ in params]
        proccode = name + "".join(" %s" for _ in params)
        s.procs[name] = (proccode, argids, warp)
        d = s._block("procedures_definition", None, top=True)
        p = s._block("procedures_prototype", d, shadow=True, mutation={"tagName": "mutation", "children": [], "proccode": proccode,
                     "argumentids": json.dumps(argids), "argumentnames": json.dumps(list(params)),
                     "argumentdefaults": json.dumps([""] * len(params)), "warp": "true" if warp else "false"})
        for a, pn in zip(argids, params):
            s.blocks[p]["inputs"][a] = [1, s._block("argument_reporter_string_number", p, {"VALUE": [pn, None]}, shadow=True)]
        s.blocks[d]["inputs"]["custom_block"] = [1, p]
        outer, s.stack = s.stack, []
        try: yield [arg(pn) for pn in params]
        finally:
            body, s.stack = s.stack, outer
            if body: s.blocks[d]["next"] = s._link(body, d)
    def call(s, name, *args):
        proccode, argids, warp = s.procs[name]
        s.st("procedures_call", dict(zip(argids, args)), mutation={"tagName": "mutation", "children": [], "proccode": proccode,
             "argumentids": json.dumps(argids), "warp": "true" if warp else "false"})
    # -- control --
    def if_(s, c): return s._body(s.st("control_if", {"CONDITION": c}), "SUBSTACK")
    def else_(s):
        last = s.stack[-1]; assert s.blocks[last]["opcode"] == "control_if"
        s.blocks[last]["opcode"] = "control_if_else"; return s._body(last, "SUBSTACK2")
    def repeat(s, n): return s._body(s.st("control_repeat", {"TIMES": n}), "SUBSTACK")
    def forever(s): return s._body(s.st("control_forever"), "SUBSTACK")
    def until(s, c): return s._body(s.st("control_repeat_until", {"CONDITION": c}), "SUBSTACK")
    def wait(s, t): s.st("control_wait", {"DURATION": t})
    def wait_until(s, c): s.st("control_wait_until", {"CONDITION": c})
    def stop_this(s): s.st("control_stop", fields={"STOP_OPTION": ["this script", None]}, mutation={"tagName": "mutation", "children": [], "hasnext": "false"})
    def clone(s): s.st("control_create_clone_of", {"CLONE_OPTION": Menu("control_create_clone_of_menu", "CLONE_OPTION", "_myself_")})
    # -- data --
    def set(s, v, e): s.st("data_setvariableto", {"VALUE": e}, {"VARIABLE": [v.name, v.id]})
    def change(s, v, e): s.st("data_changevariableby", {"VALUE": e}, {"VARIABLE": [v.name, v.id]})
    def add(s, L, e): s.st("data_addtolist", {"ITEM": e}, {"LIST": [L.name, L.id]})
    def clear(s, L): s.st("data_deletealloflist", {}, {"LIST": [L.name, L.id]})
    def replace(s, L, i, e): s.st("data_replaceitemoflist", {"INDEX": i, "ITEM": e}, {"LIST": [L.name, L.id]})
    def show_var(s, v): s.st("data_showvariable", fields={"VARIABLE": [v.name, v.id]})
    def hide_var(s, v): s.st("data_hidevariable", fields={"VARIABLE": [v.name, v.id]})
    def show_list(s, L): s.st("data_showlist", fields={"LIST": [L.name, L.id]})
    def hide_list(s, L): s.st("data_hidelist", fields={"LIST": [L.name, L.id]})
    # -- events / looks / motion / pen / sensing --
    def broadcast(s, m):
        i = s.st("event_broadcast"); s.blocks[i]["inputs"]["BROADCAST_INPUT"] = [1, [11, m, s.proj.bc(m)]]
    def say(s, e): s.st("looks_say", {"MESSAGE": e})
    def say_for(s, e, t): s.st("looks_sayforsecs", {"MESSAGE": e, "SECS": t})
    def show(s): s.st("looks_show")
    def hide(s): s.st("looks_hide")
    def front(s): s.st("looks_gotofrontback", fields={"FRONT_BACK": ["front", None]})
    def costume_no(s, e):
        i = s.st("looks_switchcostumeto")
        s.blocks[i]["inputs"]["COSTUME"] = s._mat(e, i)
        sh = s._block("looks_costume", i, {"COSTUME": ["c1", None]}, shadow=True)
        s.blocks[i]["inputs"]["COSTUME"] = [3, s.blocks[i]["inputs"]["COSTUME"][1], sh] if s.blocks[i]["inputs"]["COSTUME"][0] == 3 else [1, sh]
    def goto(s, x, y): s.st("motion_gotoxy", {"X": x, "Y": y})
    def pen_clear(s): s.st("pen_clear")
    def pen_down(s): s.st("pen_penDown")
    def pen_up(s): s.st("pen_penUp")
    def pen_size(s, e): s.st("pen_setPenSizeTo", {"SIZE": e})
    def pen_color(s, e):
        i = s.st("pen_setPenColorToColor"); m = s._mat(e, i)
        s.blocks[i]["inputs"]["COLOR"] = [3, m[1], [9, "#000000"]] if m[0] == 3 else [1, [9, e if isinstance(e, str) else f"#{e:06x}"]]
    def ask(s, e): s.st("sensing_askandwait", {"QUESTION": e})
    def effect(s, name, e): s.st("looks_seteffectto", {"VALUE": e}, {"EFFECT": [name, None]})

class Project:
    def __init__(s):
        s.assets, s.bcs, s.monitors = {}, {}, []
        s.stage = Target(s, "Stage", True); s.sprites = []
    def bc(s, m):
        for k, v in s.bcs.items():
            if v == m: return k
        k = nid(); s.bcs[k] = m; return k
    def sprite(s, name):
        t = Target(s, name); s.sprites.append(t); return t
    def slider(s, v, lo, hi, x, y, discrete=True, visible=True):
        s.monitors.append({"id": v.id, "mode": "slider", "opcode": "data_variable", "params": {"VARIABLE": v.name}, "spriteName": None,
                           "value": 0, "width": 0, "height": 0, "x": x, "y": y, "visible": visible, "sliderMin": lo, "sliderMax": hi, "isDiscrete": discrete})
    def list_monitor(s, L, x, y, w, h):
        s.monitors.append({"id": L.id, "mode": "list", "opcode": "data_listcontents", "params": {"LIST": L.name}, "spriteName": None,
                           "value": [], "width": w, "height": h, "x": x, "y": y, "visible": False})
    def save(s, path):
        def tj(t, layer):
            d = {"isStage": t.is_stage, "name": t.name, "variables": t.vars, "lists": t.lists, "broadcasts": s.bcs if t.is_stage else {},
                 "blocks": t.blocks, "comments": {}, "currentCostume": 0, "costumes": t.costumes, "sounds": [], "volume": 100, "layerOrder": layer}
            if t.is_stage: d.update({"tempo": 60, "videoTransparency": 50, "videoState": "off", "textToSpeechLanguage": None})
            else: d.update({**t.props, "direction": 90, "draggable": False, "rotationStyle": "all around"})
            return d
        # self-check: links agree, every input block exists, procedure calls resolve
        for t in [s.stage, *s.sprites]:
            B = t.blocks
            for k, b in B.items():
                assert b["next"] is None or B[b["next"]]["parent"] == k, (t.name, k)
                assert b["topLevel"] or b["parent"] in B, (t.name, k, b["opcode"])
                for v in b["inputs"].values():
                    for x in v[1:]:
                        if isinstance(x, str): assert x in B, (t.name, k, x)
        proj = {"targets": [tj(s.stage, 0)] + [tj(t, i + 1) for i, t in enumerate(s.sprites)], "monitors": s.monitors,
                "extensions": ["pen"], "meta": {"semver": "3.0.0", "vm": "0.2.0", "agent": "sb.py"}}
        with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
            z.writestr("project.json", json.dumps(proj, separators=(",", ":")))
            for n, c in s.assets.items(): z.writestr(n, c)
        return sum(len(t.blocks) for t in [s.stage, *s.sprites])
