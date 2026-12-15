"""Zone 1 art shells (0.48.0): every room as a closed Blender shell, built from zone1-art.json.

Same layers as the chapel (production/environments/chapel/README.md): layout (zone1_layout.py, Astra's tables),
kit (this file: displaced stone panels, cut stone, vaults, ribs, pilasters, arches, stairs, the spiral tower),
materials (the chapel's CC0 kit sets), light (zone1_bake.py), props/dressing (zone1_props.py).
Plan space: X east, Y south, Z up (zone1_layout.py); game = (X, Z + 3.42, Y + 19.7); Blender = (x, -z, y).

Rules (Reid, Dec 14): closed shells with no gaps, halls that are never square tubes (pilasters and transverse
ribs every ~4 m, recessed bays, plinths and cornices, arched doorways), roofs everywhere.

Run: python3 -I zone1_build.py [rooms]   e.g. "123" (default all). Writes /home/claude/models/zone1_r<N>.blend.
"""
import bpy, bmesh, math, random, os, sys, json
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "kit"))
import stone_kit as SK

A = json.load(open(os.path.join(HERE, "zone1-art.json")))
ROOMS = [int(c) for c in (sys.argv[1] if len(sys.argv) > 1 else "123456789")]
OY, OZ = 19.7, 3.42
KIT = os.path.normpath(os.path.join(HERE, "..", "..", "..", "assets", "chapel", "kit"))
TILE = {"brick": 2.2, "block": 1.6, "floor": 2.4, "rubble": 2.6, "plaster": 3.0, "wood": 1.6, "planks": 1.6, "rust": 1.2}
DISP = {"brick", "block", "floor"}
OUT = "/home/claude/models"
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)

def gp(X, Y, Z): return (X, Z + OZ, Y + OY)                      # plan -> game
def bl(P): return np.stack([P[..., 0], -(P[..., 1] + OY), P[..., 2] + OZ], -1)   # plan -> Blender

MATS = {}
for name in TILE:
    m = bpy.data.materials.new(name); m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    bsdf = N["Principled BSDF"]
    col = N.new("ShaderNodeTexImage"); col.image = bpy.data.images.load(f"{KIT}/{name}-color.jpg")
    uv = N.new("ShaderNodeUVMap"); uv.uv_map = "UVMap"
    L.new(uv.outputs[0], col.inputs[0]); L.new(col.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.9
    MATS[name] = m

PIECES = {}   # room -> list of objects
def add(ob, mat, room):
    if not ob.data.materials: ob.data.materials.append(MATS[mat])
    PIECES.setdefault(room, []).append(ob)
    return ob

# ---------------- generic displaced surface ----------------
def surf(P, mat, room, depth=0.03, decimate=0.25, base=-1.0, fade=0.06, UV=None, inward=None, name="surf"):
    """P: (nu+1, nv+1, 3) plan points. UV: optional (U, V) metre arrays for the texture (else arc lengths).
    inward: a plan vector the surface should face (flips the grid if needed). Displaced along its normal by the
    kit's height map (stones proud, mortar back), its own planar lightmap island (lm_u/lm_v = U/V)."""
    nu, nv = P.shape[0] - 1, P.shape[1] - 1
    Ps, Pt = np.gradient(P, axis=0), np.gradient(P, axis=1)
    Nn = np.cross(Ps, Pt); Nn /= np.maximum(np.linalg.norm(Nn, axis=-1, keepdims=True), 1e-9)
    flip = False
    if inward is not None and np.dot(Nn[nu // 2, nv // 2], inward) < 0:
        Nn = -Nn; flip = True
    if UV is None:
        du = np.linalg.norm(np.diff(P, axis=0), axis=-1); dv = np.linalg.norm(np.diff(P, axis=1), axis=-1)
        U = np.concatenate([np.zeros((1, nv + 1)), np.cumsum(du, 0)], 0)
        V = np.concatenate([np.zeros((nu + 1, 1)), np.cumsum(dv, 1)], 1)
    else:
        U, V = UV
    t = TILE[mat]
    if mat in DISP and depth > 0:
        h = SK.sample(SK.disp_map(mat), U / t, V / t)
        off = (base + h) * depth
        if fade > 0:
            dU = np.minimum(U - U.min(), U.max() - U); dV = np.minimum(V - V.min(), V.max() - V)
            w = np.clip(np.minimum(dU, dV) / fade, 0, 1)
            off = off * w + base * depth * 0.5 * (1 - w)
        P = P + off[..., None] * Nn
    vb = bl(P).reshape(-1, 3)
    idx = np.arange((nu + 1) * (nv + 1)).reshape(nu + 1, nv + 1)
    q = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4)
    # Blender's y = -plan Y mirrors handedness: winding flips once more
    if not flip: q = q[:, ::-1]
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(vb)); me.vertices.foreach_set("co", vb.astype(np.float32).ravel())
    me.loops.add(q.size); me.loops.foreach_set("vertex_index", q.astype(np.int32).ravel())
    me.polygons.add(len(q)); me.polygons.foreach_set("loop_start", np.arange(0, q.size, 4, dtype=np.int32))
    me.update(calc_edges=True)
    li = q.ravel()
    uv0 = np.stack([U.ravel()[li] / t, V.ravel()[li] / t], -1).astype(np.float32)
    lm = np.stack([U.ravel()[li], V.ravel()[li]], -1).astype(np.float32)
    me.uv_layers.new(name="UVMap").data.foreach_set("uv", uv0.ravel())
    me.uv_layers.new(name="LM").data.foreach_set("uv", lm.ravel())
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    if decimate < 1 and len(q) > 64:
        m = ob.modifiers.new("dec", "DECIMATE"); m.ratio = decimate; m.use_collapse_triangulate = True
        bpy.context.view_layer.objects.active = ob; ob.select_set(True)
        bpy.ops.object.modifier_apply(modifier="dec"); ob.select_set(False)
    me = ob.data
    for p in me.polygons: p.use_smooth = True
    nl = len(me.loops)
    a = np.zeros(nl * 2, np.float32)
    me.uv_layers["LM"].data.foreach_get("uv", a); a = a.reshape(-1, 2)
    b = np.zeros(nl * 2, np.float32); me.uv_layers["UVMap"].data.foreach_get("uv", b); b = b.reshape(-1, 2)
    for nm, vals in (("lm_u", a[:, 0]), ("lm_v", a[:, 1]), ("kit_u", b[:, 0]), ("kit_v", b[:, 1])):
        me.attributes.new(nm, "FLOAT", "CORNER").data.foreach_set("value", vals)
    me.uv_layers.remove(me.uv_layers["LM"]); me.uv_layers.remove(me.uv_layers["UVMap"])
    SK._PANELS += 1
    nf = len(me.polygons)
    me.attributes.new("kit_axis", "INT", "FACE").data.foreach_set("value", [4] * nf)
    me.attributes.new("kit_panel", "INT", "FACE").data.foreach_set("value", [SK._PANELS] * nf)
    return add(ob, mat, room)

def grid(n0, n1): return np.linspace(0, 1, max(2, n0) + 1), np.linspace(0, 1, max(2, n1) + 1)

def solid(verts_plan, faces, mat, room, name="solid", tag=True):
    """A closed polyhedron from plan-space vertices; faces as index lists (any winding: normals recalculated)."""
    bm = bmesh.new()
    vs = [bm.verts.new(bl(np.array(v, float))) for v in verts_plan]
    for f in faces:
        try: bm.faces.new([vs[i] for i in f])
        except ValueError: pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    if tag: SK._lm_tag(ob)
    return add(ob, mat, room)

def box(c, size, yaw, mat, room, bevel=0.0):
    """Plan-space box: centre c, size (along, across, up), yawed about Z (along = (cos, sin))."""
    (cx, cy, cz), (a, b, h) = c, size
    ca, sa = math.cos(yaw), math.sin(yaw)
    vs = []
    for k in (-1, 1):
        for j in (-1, 1):
            for i in (-1, 1):
                x, y = i * a / 2, j * b / 2
                vs.append((cx + x * ca - y * sa, cy + x * sa + y * ca, cz + k * h / 2))
    F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    ob = solid(vs, F, mat, room, "box", tag=False)
    if bevel > 0:
        m = ob.modifiers.new("bev", "BEVEL"); m.width = bevel; m.segments = 2; m.limit_method = "ANGLE"
        bpy.context.view_layer.objects.active = ob; ob.select_set(True); bpy.ops.object.modifier_apply(modifier="bev"); ob.select_set(False)
    SK._lm_tag(ob)
    return ob

def tube(rows, mat, room, name="tube"):
    """rows: list of k-gons (plan points) along a path; joined as a closed tube with end caps."""
    k = len(rows[0]); vs = [p for r in rows for p in r]
    F = [[i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j] for i in range(len(rows) - 1) for j in range(k)]
    F += [list(range(k))[::-1], [(len(rows) - 1) * k + j for j in range(k)]]
    return solid(vs, F, mat, room, name)

def cut(size, c_plan, rot, seed, room, mat="block", **kw):
    """A stone_kit cut stone at a plan-space centre, turned `rot` about Z."""
    ob = SK.cut_stone(size, SK.rigid(gp(*c_plan), rot), seed, **kw)
    return add(ob, mat, room)

# ---------------- ceilings ----------------
def vault_h(v, x, y):
    if v["rise"] <= 0: return v["spring"]
    u = (y if v["axis"] == "x" else x) - v["c"]; hs = v["span"] / 2; r = v["rise"]
    R = (hs * hs + r * r) / (2 * r)
    return v["spring"] + math.sqrt(max(R * R - u * u, 0)) - (R - r)

STAIRS = {s[0]: s for s in A["stairs"]}
def stair_geom(s):
    sid, room, ax, ay, bx, by, z0, z1, w, lead, fl, ris, rest, tail = s
    L = math.hypot(bx - ax, by - ay); u = ((bx - ax) / L, (by - ay) / L)
    return L, u, (-u[1], u[0])
def stair_z(s, d, smooth=False):
    sid, room, ax, ay, bx, by, z0, z1, w, lead, fl, ris, rest, tail = s
    dz = (z1 - z0) / (fl * ris); d0 = lead; k = 0
    for f in range(fl):
        d1 = d0 + ris * 0.48
        if d <= d0: return z0 + k * dz
        if d <= d1:
            t = (d - d0) / 0.48
            return z0 + (k + min(ris, t if smooth else math.floor(t) + 1)) * dz
        k += ris; d0 = d1 + rest
    return z0 + k * dz

def build_plate(i):
    room, Z, x0, x1, y0, y1 = A["plates"][i]
    v = A["vaults"][i]
    # Floor: flagstones, displaced (tops on the walk plane, joints sunk).
    s, t = grid(int((x1 - x0) / 0.1), int((y1 - y0) / 0.1))
    S, T_ = np.meshgrid(x0 + s * (x1 - x0), y0 + t * (y1 - y0), indexing="ij")
    P = np.stack([S, T_, np.full_like(S, Z)], -1)
    surf(P, "floor", room, depth=0.035, decimate=0.12, UV=(S, -T_), inward=(0, 0, 1), name="floor")
    # Ceiling: a segmental barrel of brick across the short span, or a beamed plank ceiling where there's no room.
    if v["rise"] > 0:
        along = (x0, x1) if v["axis"] == "x" else (y0, y1)
        across = (y0, y1) if v["axis"] == "x" else (x0, x1)
        s, t = grid(int((along[1] - along[0]) / 0.15), int((across[1] - across[0]) / 0.12))
        ac0, ac1 = across[0] - 0.15, across[1] + 0.15
        Sa, Ta = np.meshgrid(along[0] + s * (along[1] - along[0]), ac0 + t * (ac1 - ac0), indexing="ij")
        H = np.vectorize(lambda a, b: vault_h(v, *((a, b) if v["axis"] == "x" else (b, a))))(Sa, Ta)
        P = np.stack([Sa, Ta, H], -1) if v["axis"] == "x" else np.stack([Ta, Sa, H], -1)
        surf(P, "brick", room, depth=0.03, decimate=0.14, inward=(0, 0, -1), name="vault")
        # Transverse ribs every ~4 m, on pilasters where both feet land on a wall.
        Lr = along[1] - along[0]; nb = max(1, round(Lr / 4.2))
        for k in range(1, nb):
            a = along[0] + Lr * k / nb
            feet = [wall_at(room, v["axis"], a, across[0], +1, Z), wall_at(room, v["axis"], a, across[1], -1, Z)]
            if not all(feet) or (across[1] - across[0]) < 3.5: continue
            for f in feet: f["pil"].append(a)
            rib(v, a, across[0] + 0.3, across[1] - 0.3, room)
    else:
        top = v["spring"]
        s, t = grid(int((x1 - x0) / 0.25), int((y1 - y0) / 0.25))
        S, T_ = np.meshgrid(x0 + s * (x1 - x0), y0 + t * (y1 - y0), indexing="ij")
        surf(np.stack([S, T_, np.full_like(S, top)], -1), "planks", room, depth=0, decimate=1, inward=(0, 0, -1), name="ceil")
        along = (x0, x1) if (y1 - y0) >= (x1 - x0) else (y0, y1)  # beams across the long way's short span
        nb = max(1, round((along[1] - along[0]) / 1.4))
        for k in range(nb + 1):
            a = along[0] + (along[1] - along[0]) * (k + 0.5) / (nb + 1)
            if (y1 - y0) >= (x1 - x0): box((a, (y0 + y1) / 2, top - 0.16), (0.24, y1 - y0, 0.32), 0, "wood", room, 0.02)
            else: box(((x0 + x1) / 2, a, top - 0.16), (x1 - x0, 0.24, 0.32), 0, "wood", room, 0.02)

def rib(v, a, c0, c1, room, n=24):
    rows = []
    for j in range(n + 1):
        c = c0 + (c1 - c0) * j / n
        hgt = vault_h(v, *((a, c) if v["axis"] == "x" else (c, a)))
        # local frame: along axis +-0.22, down 0.3 below the web (slightly inside it above)
        pts = [(a - 0.22, c, hgt + 0.04), (a + 0.22, c, hgt + 0.04), (a + 0.22, c, hgt - 0.3), (a - 0.22, c, hgt - 0.3)]
        rows.append([(p[0], p[1], p[2]) if v["axis"] == "x" else (p[1], p[0], p[2]) for p in pts])
    tube(rows, "block", room, "rib")

# ---------------- walls ----------------
FACES = [f for f in A["faces"]]
for f in FACES:
    f["pil"] = []
def wall_at(room, axis, a, line, inward_sign, Z):
    """The wall face run of `room` on the plate edge at `line` (across coord), covering `a` along the axis."""
    for f in FACES:
        if f["room"] != room: continue
        x0, y0, x1, y1 = f["seg"]
        if axis == "x":   # the edge runs along x at y = line, inward normal +-y
            if abs(y0 - line) < 1e-3 and abs(y1 - line) < 1e-3 and x0 + 0.6 <= a <= x1 - 0.6 and f["n"][1] == inward_sign and abs(f["lo"][0] - Z) < 0.5:
                return f
        else:
            if abs(x0 - line) < 1e-3 and abs(x1 - line) < 1e-3 and y0 + 0.6 <= a <= y1 - 0.6 and f["n"][0] == inward_sign and abs(f["lo"][0] - Z) < 0.5:
                return f
    return None

def opening_near(x, y, z, tol=0.5):
    for o in A["openings"]:
        ox, oy, oz = o["c"]
        if abs(z - oz) > 2.5: continue
        if o["along"] == "x" and abs(y - oy) < 0.4 and abs(x - ox) <= o["w"] / 2 + tol: return o
        if o["along"] == "y" and abs(x - ox) < 0.4 and abs(y - oy) <= o["w"] / 2 + tol: return o
    return None

RECESS, PIL_W, PIL_D = 0.18, 0.56, 0.32
def build_face(f, mat="block"):
    room = f["room"]; x0, y0, x1, y1 = f["seg"]; nx, ny = f["n"]
    horiz = abs(y0 - y1) < 1e-6
    a0, a1 = (x0, x1) if horiz else (y0, y1)
    lo, hi = np.array(f["lo"]) - 0.2, np.array(f["hi"]) + 0.2
    ns = len(lo)
    def at(arr, a):   # per-sample values (0.25 m), piecewise constant -> linear between sample centres
        x = (a - a0) / (a1 - a0) * ns - 0.5
        return np.interp(x, np.arange(ns), arr)
    def pt(a, d, z):  # along a, distance d into the room from the wall line, height z
        return (a + nx * d, y0 + ny * d, z) if horiz else (x0 + nx * d, a + ny * d, z)
    L = a1 - a0
    # Pilasters: rib feet + regular spacing on long runs + run ends that aren't doorways.
    pil = sorted(set(round(p, 3) for p in f["pil"]))
    if L >= 6 and not pil:
        nb = max(1, round(L / 4.4)); pil = [a0 + L * k / nb for k in range(1, nb)]
    ends = []
    zmid = lo[0] + 1.0
    for a_end, sg in ((a0, 1), (a1, -1)):
        px, py, _ = pt(a_end, 0, 0)
        if not opening_near(px, py, lo[0] + 0.12 if lo[0] == lo[0] else 0) and L >= 1.2:
            ends.append(a_end + sg * PIL_W / 2)
    pil = sorted(ends + [p for p in pil if a0 + 0.8 < p < a1 - 0.8])
    # Bays between pilasters: recessed displaced panels, a rubble plinth, a moulded cornice under the ceiling.
    cuts = [a0] + [c for p in pil for c in (p - PIL_W / 2, p + PIL_W / 2)] + [a1]
    for b0, b1 in zip(cuts[0::2], cuts[1::2]):
        b0, b1 = max(a0, b0), min(a1, b1)
        if b1 - b0 < 0.05: continue
        n_a = max(2, int((b1 - b0) / 0.1))
        sa = np.linspace(b0, b1, n_a + 1)
        bot, top = at(lo, sa), at(hi, sa)
        n_z = max(2, int((top.max() - bot.min()) / 0.1))
        tz = np.linspace(0, 1, n_z + 1)
        Zs = bot[:, None] + (top - bot)[:, None] * tz[None, :]
        Sa = np.repeat(sa[:, None], n_z + 1, 1)
        P = np.stack([*(np.stack([Sa + nx * (0.3 - RECESS) * 0, Sa], 0) if False else (None, None))], 0) if False else None
        if horiz: P = np.stack([Sa, np.full_like(Sa, y0 + ny * (0.3 - RECESS)), Zs], -1)
        else: P = np.stack([np.full_like(Sa, x0 + nx * (0.3 - RECESS)), Sa, Zs], -1)
        surf(P, mat, room, depth=0.04, decimate=0.14, UV=(Sa * (1 if (nx + ny) > 0 else -1), Zs), inward=(nx, ny, 0), name="wall")
        # plinth (rubble, 0.5 m, proud to 0.27 m) and cornice (0.22 m) as swept strips
        strip(b0, b1, at, lo, lambda z: z + 0.2, lambda z: z + 0.2 + 0.55 + 0.12, 0.3 - RECESS - 0.02, 0.27, pt, "rubble", room, base=True)
        strip(b0, b1, at, hi, lambda z: z - 0.52, lambda z: z - 0.25, 0.3 - RECESS - 0.02, 0.3, pt, "block", room)
    for p in pil:
        z0, z1 = float(at(lo, p)) + 0.2, float(at(hi, p)) - 0.2
        c = pt(p, 0.3 - PIL_D / 2 + 0.01, (z0 + z1) / 2)
        yaw = 0 if horiz else math.pi / 2
        box(c, (PIL_W, PIL_D, z1 - z0), yaw, "block", room, 0.015)
        box(pt(p, 0.3 - (PIL_D + 0.08) / 2, z0 + 0.35), (PIL_W + 0.16, PIL_D + 0.08, 0.7 + 0.24), yaw, "block", room, 0.02)  # base
        box(pt(p, 0.3 - (PIL_D + 0.1) / 2, z1 - 0.5), (PIL_W + 0.2, PIL_D + 0.1, 0.26), yaw, "block", room, 0.02)  # impost

def strip(b0, b1, at, arr, zlo, zhi, d0, d1, pt, mat, room, base=False):
    n = max(1, int((b1 - b0) / 0.5))
    rows = []
    for k in range(n + 1):
        a = b0 + (b1 - b0) * k / n
        z = float(at(arr, a))
        if base:  # follow the floor: on stairs the plinth steps with the treads' smoothed line
            z = z + 0.12
        rows.append([pt(a, d0, zlo(z)), pt(a, d1, zlo(z)), pt(a, d1, zhi(z)), pt(a, d0, zhi(z))])
    tube(rows, mat, room, "strip")

def build_cap(f):
    room = f["room"]; x0, y0, x1, y1 = f["seg"]; nx, ny = f["n"]
    horiz = abs(y0 - y1) < 1e-6
    a0, a1 = (x0, x1) if horiz else (y0, y1)
    lo, hi = np.array(f["lo"]), np.array(f["hi"]); ns = len(lo)
    sa = np.linspace(a0, a1, max(2, int((a1 - a0) / 0.15)) + 1)
    x = (sa - a0) / (a1 - a0) * ns - 0.5
    bot, top = np.interp(x, np.arange(ns), lo), np.interp(x, np.arange(ns), hi)
    tz = np.linspace(0, 1, max(2, int((top.max() - bot.min()) / 0.15)) + 1)
    Zs = bot[:, None] + (top - bot)[:, None] * tz[None, :]; Sa = np.repeat(sa[:, None], len(tz), 1)
    P = np.stack([Sa, np.full_like(Sa, y0), Zs], -1) if horiz else np.stack([np.full_like(Sa, x0), Sa, Zs], -1)
    surf(P, "brick", room, depth=0.025, decimate=0.25, UV=(Sa, Zs), inward=(nx, ny, 0), name="cap")
    # a stone arch-beam under the step, so two ceilings never meet on a knife edge
    rows = []
    for k, a in enumerate(sa[::4].tolist() + ([sa[-1]] if (len(sa) - 1) % 4 else [])):
        z = float(np.interp((a - a0) / (a1 - a0) * ns - 0.5, np.arange(ns), lo)) + 0.05
        if horiz: rows.append([(a, y0 - 0.3, z + 0.02), (a, y0 + 0.3, z + 0.02), (a, y0 + 0.3, z - 0.42), (a, y0 - 0.3, z - 0.42)])
        else: rows.append([(x0 - 0.3, a, z + 0.02), (x0 + 0.3, a, z + 0.02), (x0 + 0.3, a, z - 0.42), (x0 - 0.3, a, z - 0.42)])
    tube(rows, "block", room, "beam")

# ---------------- openings ----------------
def build_opening(o, rooms_here):
    X, Y, Z = o["c"]; w, h = o["w"], o["h"]
    sides = [r for r in o["side_rooms"]]
    room = next((r for r in sides if r in rooms_here), None)
    if room is None: return
    ax = (1, 0) if o["along"] == "x" else (0, 1)        # along the wall
    nn = (0, 1) if o["along"] == "x" else (1, 0)        # through the wall
    base = min([f for f in o["floor"] if f is not None] + [Z])
    seed = int(o["id"]) if o["id"].isdigit() else 7
    P = lambda a, d, z: (X + ax[0] * a + nn[0] * d, Y + ax[1] * a + nn[1] * d, z)
    rot = 0.0 if o["along"] == "x" else -math.pi / 2
    jw = 0.62
    # Jambs: coursed stones either side, through the whole wall and a little proud of both faces.
    for sg in (-1, 1):
        y = base - 0.1; k = 0; rng = random.Random(seed * 13 + sg)
        top = Z + h - 0.9
        while y < top - 0.05:
            hgt = min(rng.uniform(0.42, 0.62), top - y)
            if top - (y + hgt) < 0.2: hgt = top - y
            extra = 0.14 if k % 2 else 0.0
            a_c = sg * (w / 2 + (jw + extra) / 2)
            cut((jw + extra - 0.01, hgt - 0.008, 0.72), P(a_c, 0, y + hgt / 2), rot, seed * 101 + k * 7 + (sg > 0), room, chip=0.03, decimate=0.25)
            y += hgt; k += 1
    # Segmental arch: rise 0.9 over the opening, a ring of chipped voussoirs, keystone proud.
    rise = 0.9; R = (w * w / 4 + rise * rise) / (2 * rise); half = math.asin(min(1, (w / 2) / R)); ring = 0.5
    cy = Z + h - R
    origin = gp(*P(0, 0, 0))
    along_g = np.array((ax[0], 0, ax[1]), float); depth_g = np.array((nn[0], 0, nn[1]), float)
    origin = np.array((origin[0], OZ, origin[2]))
    for ob in SK.voussoir_arch(origin, along_g, depth_g, cy, R, ring, -0.36, 0.36, half, 11 if w >= 3.6 else 9, seed, chip=0.03, decimate=0.35):
        add(ob, "block", room)
    # Spandrel and wall above, up to the higher ceiling either side: a prism with the arch's extrados cut out.
    ctop = max([c for c in o["ceil"] if c is not None] + [Z + h + 0.6]) + 0.05
    outer = w / 2 + jw + 0.14
    poly = [(-outer, Z + h - 0.9), (-w / 2 - 0.0, Z + h - 0.9)]
    for j in range(17):
        ang = -half + 2 * half * j / 16
        poly.append(((R + ring - 0.02) * math.sin(ang), cy + (R + ring - 0.02) * math.cos(ang)))
    poly += [(w / 2, Z + h - 0.9), (outer, Z + h - 0.9), (outer, ctop), (-outer, ctop)]
    vs = [P(a, d, z) for d in (-0.31, 0.31) for (a, z) in poly]
    n = len(poly)
    F = [list(range(n)), list(range(2 * n - 1, n - 1, -1))] + [[k, (k + 1) % n, n + (k + 1) % n, n + k] for k in range(n)]
    solid(vs, F, "block", room, "spandrel")
    # Threshold: a worn slab across the opening at floor level (not for drops or water gates).
    if o["type"] not in ("oneway",):
        cut((w + 0.1, 0.22, 0.7), P(0, 0, Z - 0.11), rot, seed * 7 + 3, room, chip=0.02, wear=0.02, decimate=0.4, hide=("down",))
    fl = [f for f in o["floor"] if f is not None]
    if len(fl) == 2 and abs(fl[0] - fl[1]) > 0.3:   # a drop: wall under the sill, from the low floor to the high one
        vs = [P(a, d, z) for d in (-0.31, 0.31) for (a, z) in [(-w / 2 - 0.05, min(fl) - 0.3), (w / 2 + 0.05, min(fl) - 0.3), (w / 2 + 0.05, max(fl) - 0.02), (-w / 2 - 0.05, max(fl) - 0.02)]]
        solid(vs, [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]], "block", room, "sill")
    if o["type"] == "sealed":   # bricked up: a rubble infill on the open side
        vs = [P(a, d, z) for d in (-0.2, 0.2) for (a, z) in [(-w / 2, Z - 0.1), (w / 2, Z - 0.1), (w / 2, Z + h - 0.85), (-w / 2, Z + h - 0.85)]]
        solid(vs, [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]], "rubble", room, "infill")

# ---------------- stairs ----------------
def build_stair(s):
    sid, room, ax, ay, bx, by, z0, z1, w, lead, fl, ris, rest, tail = s
    L, u, n = stair_geom(s)
    rng = random.Random(hash(sid) & 0xffff)
    dz = (z1 - z0) / (fl * ris)
    yaw = math.atan2(u[1], u[0])
    def P(d, c, z): return (ax + u[0] * d + n[0] * c, ay + u[1] * d + n[1] * c, z)
    # flat parts (lead, landings, tail): floor panels
    d0 = lead; flats = [(0, lead, z0)]
    for f in range(fl):
        d1 = d0 + ris * 0.48
        for k in range(ris):
            top = z0 + (f * ris + k + 1) * dz
            dd0, dd1 = d0 + k * 0.48, d0 + (k + 1) * 0.48
            # each tread in 2-3 slabs across the width, tops level, nosings worn
            nsl = rng.choice((2, 3)); edges = sorted([-w / 2] + [rng.uniform(-w / 2 + 1.2, w / 2 - 1.2) for _ in range(nsl - 1)] + [w / 2])
            for e0, e1 in zip(edges, edges[1:]):
                thick = abs(dz) + 0.28
                # the nosing faces down-stair: for a descending flight the tread's front is at its far end
                c = P((dd0 + dd1) / 2, (e0 + e1) / 2, top - thick / 2)
                rot = -yaw + (math.pi / 2 if dz > 0 else -math.pi / 2)
                cut((e1 - e0 - 0.01, thick, 0.5), c, rot, rng.randrange(1 << 20), room, chip=0.025, wear=0.018, decimate=0.2, step=0.3)
        d0 = d1 + rest
        if f < fl - 1: flats.append((d1, d0, z0 + (f + 1) * ris * dz))
    flats.append((L - tail, L, z1))
    for f0, f1, zz in flats:
        if f1 - f0 < 0.05: continue
        s_, t_ = grid(int((f1 - f0) / 0.1), int(w / 0.1))
        D, C = np.meshgrid(f0 + s_ * (f1 - f0), -w / 2 + t_ * w, indexing="ij")
        Pp = np.stack([ax + u[0] * D + n[0] * C, ay + u[1] * D + n[1] * C, np.full_like(D, zz)], -1)
        surf(Pp, "floor", room, depth=0.035, decimate=0.13, UV=(Pp[..., 0], -Pp[..., 1]), inward=(0, 0, 1), name="landing")
    # a hidden soffit under the treads (the stair's body), so nothing is seen through the joints
    s_, t_ = grid(int(L / 0.5), 4)
    D, C = np.meshgrid(s_ * L, -w / 2 - 0.3 + t_ * (w + 0.6), indexing="ij")
    Zb = np.vectorize(lambda d: min(stair_z(s, max(0, d - 0.5)), stair_z(s, min(L, d + 0.5))))(D) - 0.42
    Pp = np.stack([ax + u[0] * D + n[0] * C, ay + u[1] * D + n[1] * C, Zb], -1)
    surf(Pp, "block", room, depth=0, decimate=1, inward=(0, 0, 1), name="stairbody")
    # raking vault over the flight (segmental across the width, following the smoothed floor)
    s_, t_ = grid(int(L / 0.2), int(w / 0.15))
    D, C = np.meshgrid(s_ * L, -w / 2 + t_ * w, indexing="ij")
    hs = w / 2; r = min(0.22 * w, 1.4); R = (hs * hs + r * r) / (2 * r)
    Zs = np.vectorize(lambda d: stair_z(s, d, True))(D) + A["stair_spring"] + np.sqrt(np.maximum(R * R - C * C, 0)) - (R - r)
    Pp = np.stack([ax + u[0] * D + n[0] * C, ay + u[1] * D + n[1] * C, Zs], -1)
    surf(Pp, "brick", room, depth=0.03, decimate=0.14, inward=(0, 0, -1), name="stairvault")
    # transverse ribs every ~3.4 m along the flight
    nb = max(1, round(L / 3.4))
    for k in range(1, nb):
        d = L * k / nb; rows = []
        for j in range(21):
            c = -w / 2 + 0.3 + (w - 0.6) * j / 20
            hz = stair_z(s, d, True) + A["stair_spring"] + math.sqrt(max(R * R - c * c, 0)) - (R - r)
            rows.append([P(d - 0.2, c, hz + 0.04), P(d + 0.2, c, hz + 0.04), P(d + 0.2, c, hz - 0.28), P(d - 0.2, c, hz - 0.28)])
        tube(rows, "block", room, "rib")

# ---------------- the spiral (room 3): an open round tower with a helical stair round its well ----------------
def build_spiral():
    S = A["spiral"]; cx, cy = S["c"]; r0, r1, walk = S["r0"], S["r1"], S["walk"]; room = S["room"]
    def zs(s, smooth=False):
        if s <= S["flights"][0][0]: return S["top"]
        for a, b, top, bot in S["flights"]:
            if s < a: return top
            if s <= b:
                t = (s - a) / 0.48
                return top - 0.19 * (t if smooth else min(18, math.floor(t) + 1))
        return S["flights"][-1][3]
    pol = lambda r, th, z: (cx + r * math.sin(th), cy + r * math.cos(th), z)
    rng = random.Random(33)
    gap = math.asin((S["neck"][1] - S["neck"][0]) / 2 / r1)
    s_end = S["end"]
    # treads and landings: stone slabs as annular sectors (one solid each), joints staggered
    pieces = []; s0 = -1.963
    for a, b, top, bot in S["flights"]:
        x = s0
        while x < a - 1e-6: pieces.append((x, min(a, x + 0.8), zs(max(x, 0) + 1e-3))); x += 0.8
        for k in range(18): pieces.append((a + k * 0.48, a + (k + 1) * 0.48, top - 0.19 * (k + 1)))
        s0 = b
    x = s0
    while x < s_end + 1.963 - 1e-6: pieces.append((x, min(s_end + 1.963, x + 0.8), S["flights"][-1][3])); x += 0.8
    for p0, p1, Z in pieces:
        a0, a1 = p0 / walk, p1 / walk
        split = rng.uniform(r0 + 1.3, r1 - 1.3)
        for ra, rb in ((r0 - 0.25, split), (split, r1 + 0.3)):
            seg = 4
            vs = []
            for zz in (Z - 0.5, Z):
                for rr in (ra, rb):
                    for j in range(seg + 1):
                        vs.append(pol(rr, a0 + (a1 - a0) * j / seg + 0.0008, zz))
            m = seg + 1
            def V(zi, ri, j): return zi * 2 * m + ri * m + j
            F = [[V(1, 0, j) for j in range(m)] + [V(1, 1, j) for j in range(m)][::-1], [V(0, 1, j) for j in range(m)] + [V(0, 0, j) for j in range(m)][::-1]]
            for j in range(seg):
                F += [[V(0, 0, j), V(0, 0, j + 1), V(1, 0, j + 1), V(1, 0, j)], [V(0, 1, j), V(1, 1, j), V(1, 1, j + 1), V(0, 1, j + 1)]]
            F += [[V(0, 0, 0), V(1, 0, 0), V(1, 1, 0), V(0, 1, 0)], [V(0, 0, seg), V(0, 1, seg), V(1, 1, seg), V(1, 0, seg)]]
            solid(vs, F, "floor" if p1 - p0 > 0.6 else "block", room, "tread")
    # helical underside (seen from the well and from below): a smooth band under the treads
    n_s = int((s_end + 3.9) / 0.4)
    sv = np.linspace(-1.963, s_end + 1.963, n_s + 1); rv = np.linspace(r0 - 0.25, r1 + 0.3, 12)
    Ss, Rr = np.meshgrid(sv, rv, indexing="ij")
    Zu = np.vectorize(lambda q: zs(min(max(q, 0), s_end), True))(Ss) - 0.75
    Pp = np.stack([cx + Rr * np.sin(Ss / walk), cy + Rr * np.cos(Ss / walk), Zu], -1)
    surf(Pp, "block", room, depth=0.02, decimate=0.25, inward=(0, 0, -1), name="helix_under")
    # parapet round the well: a helical wall with a coping, following the treads
    rows = []
    for q in np.linspace(-1.963, s_end + 1.963, int((s_end + 3.9) / 0.3) + 1):
        th = q / walk; zf = zs(min(max(q, 0), s_end), True)
        rows.append([pol(r0 - 0.25, th, zf - 0.8), pol(r0 + 0.05, th, zf - 0.8), pol(r0 + 0.05, th, zf + 1.0), pol(r0 - 0.25, th, zf + 1.0)])
    tube(rows, "block", room, "parapet")
    rows = [[pol(r0 - 0.33, q / walk, zs(min(max(q, 0), s_end), True) + 1.0), pol(r0 + 0.13, q / walk, zs(min(max(q, 0), s_end), True) + 1.0),
             pol(r0 + 0.13, q / walk, zs(min(max(q, 0), s_end), True) + 1.16), pol(r0 - 0.33, q / walk, zs(min(max(q, 0), s_end), True) + 1.16)]
            for q in np.linspace(-1.963, s_end + 1.963, int((s_end + 3.9) / 0.3) + 1)]
    tube(rows, "block", room, "coping")
    # the outer tower wall: one displaced cylinder from the well bottom to the dome, doorways at the neck
    zb, zt = S["flights"][-1][3] - 3.0, S["top"] + 6.4
    for (t0, t1) in ((gap, 2 * math.pi - gap),):
        th = np.linspace(t0, t1, int((t1 - t0) * r1 / 0.1) + 1); zz = np.linspace(zb, zt, int((zt - zb) / 0.1) + 1)
        Th, Zz = np.meshgrid(th, zz, indexing="ij")
        Pp = np.stack([cx + (r1 + 0.02) * np.sin(Th), cy + (r1 + 0.02) * np.cos(Th), Zz], -1)
        surf(Pp, "block", room, depth=0.045, decimate=0.13, UV=(Th * r1, Zz), inward=(-math.sin((t0 + t1) / 2), -math.cos((t0 + t1) / 2), 0), name="tower")
    # over the neck: wall between and above the two doorways (each 4 m, the neck's width)
    for zlo, zhi in ((zb, S["flights"][-1][3] - 0.1), (S["flights"][-1][3] + 4.0, S["top"] - 0.1), (S["top"] + 4.0, zt)):
        th = np.linspace(-gap, gap, 30); zz = np.linspace(zlo, zhi, max(2, int((zhi - zlo) / 0.1)) + 1)
        Th, Zz = np.meshgrid(th, zz, indexing="ij")
        Pp = np.stack([cx + (r1 + 0.02) * np.sin(Th), cy + (r1 + 0.02) * np.cos(Th), Zz], -1)
        surf(Pp, "block", room, depth=0.045, decimate=0.2, UV=(Th * r1, Zz), inward=(0, -1, 0), name="tower_neck")
    # pilasters up the tower every 45 deg, and the dome: eight ribs to an oculus over the well
    for k in range(8):
        th = (k + 0.5) * math.pi / 4
        if abs(((th + math.pi) % (2 * math.pi)) - math.pi) < gap + 0.1: continue
        c = pol(r1 - 0.14, th, (zb + zt) / 2)
        box(c, (0.6, 0.3, zt - zb), -th + math.pi / 2, "block", room, 0.015)
    dome_r, spring = r1 + 0.3, zt
    th = np.linspace(0, 2 * math.pi, 97); ph = np.linspace(0, math.acos(1.6 / dome_r), 25)
    Th, Ph = np.meshgrid(th, ph, indexing="ij")
    Pp = np.stack([cx + dome_r * np.cos(Ph) * np.sin(Th), cy + dome_r * np.cos(Ph) * np.cos(Th), spring + 0.55 * dome_r * np.sin(Ph)], -1)
    surf(Pp, "brick", room, depth=0.03, decimate=0.25, inward=(0, 0, -1), name="dome")
    for k in range(8):
        th0 = k * math.pi / 4 + math.pi / 8
        rows = []
        for p in np.linspace(0, math.acos(1.6 / dome_r), 16):
            rr, zz = dome_r * math.cos(p), spring + 0.55 * dome_r * math.sin(p)
            rows.append([pol(rr - 0.05, th0 - 0.2 / rr, zz + 0.05), pol(rr - 0.05, th0 + 0.2 / rr, zz + 0.05),
                         pol(rr - 0.35, th0 + 0.2 / rr, zz - 0.3), pol(rr - 0.35, th0 - 0.2 / rr, zz - 0.3)])
        tube(rows, "block", room, "domerib")
    # well bottom: a sunken floor 2.4 m under the last landing (the stair foot's neck stays on its plate)
    s_, t_ = grid(64, 8)
    Th, Rr = np.meshgrid(s_ * 2 * math.pi, t_ * (r0 - 0.2), indexing="ij")
    Pp = np.stack([cx + Rr * np.sin(Th), cy + Rr * np.cos(Th), np.full_like(Th, zb + 0.6)], -1)
    surf(Pp, "floor", room, depth=0.03, decimate=0.3, UV=(Pp[..., 0], -Pp[..., 1]), inward=(0, 0, 1), name="wellfloor")
    th = np.linspace(0, 2 * math.pi, 97); zz = np.linspace(zb + 0.5, S["flights"][-1][3] - 0.6, 20)
    Th, Zz = np.meshgrid(th, zz, indexing="ij")
    Pp = np.stack([cx + (r0 - 0.2) * np.sin(Th), cy + (r0 - 0.2) * np.cos(Th), Zz], -1)
    surf(Pp, "block", room, depth=0.04, decimate=0.25, UV=(Th * r0, Zz), inward=(0, 1, 0), name="wellwall")

def build_p5():
    room, x0, x1, y0, y1, Z = 5, 16.0, 22.0, 44.0, 56.0, 0.0
    v = {"axis": "y", "spring": Z + 4.4, "rise": 1.6, "span": x1 - x0, "c": (x0 + x1) / 2}
    s, t = grid(int((y1 - y0) / 0.15), int((x1 - x0 + 0.3) / 0.12))
    Sa, Ta = np.meshgrid(y0 + s * (y1 - y0), x0 - 0.15 + t * (x1 - x0 + 0.3), indexing="ij")
    H = np.vectorize(lambda a, b: vault_h(v, b, a))(Sa, Ta)
    surf(np.stack([Ta, Sa, H], -1), "brick", room, depth=0.03, decimate=0.22, inward=(0, 0, -1), name="vault")
    pit = -1.0
    s, t = grid(60, 120)
    S_, T_ = np.meshgrid(x0 + s * (x1 - x0), y0 + t * (y1 - y0), indexing="ij")
    surf(np.stack([S_, T_, np.full_like(S_, pit)], -1), "rubble", room, depth=0, decimate=1, inward=(0, 0, 1), name="pit")
    for (ax_, ay_, bx_, by_, n_) in ((x0, y0, x1, y0, (0, 1)), (x0, y1, x1, y1, (0, -1)), (x0, y0, x0, y1, (1, 0)), (x1, y0, x1, y1, (-1, 0))):
        L_ = math.hypot(bx_ - ax_, by_ - ay_); s, t = grid(int(L_ / 0.1), 12)
        S_, Z_ = np.meshgrid(s, pit - 0.1 + t * (Z + 0.3 - pit), indexing="ij")
        P_ = np.stack([ax_ + (bx_ - ax_) * S_, ay_ + (by_ - ay_) * S_, Z_], -1)
        surf(P_, "block", room, depth=0.04, decimate=0.25, UV=(S_ * L_, Z_), inward=(*n_, 0), name="pitwall")
    # the end walls above the gallery floor where the gap meets the hall's outer walls (y = 44 and 56)
    for yy, n_ in ((y0, (0, 1)), (y1, (0, -1))):
        s, t = grid(60, 60)
        S_, Z_ = np.meshgrid(x0 + s * (x1 - x0), Z - 0.2 + t * 6.4, indexing="ij")
        Hc = np.vectorize(lambda x_: vault_h(v, x_, yy))(S_)
        Z_ = np.minimum(Z_, Hc + 0.2)
        surf(np.stack([S_, np.full_like(S_, yy), Z_], -1), "brick", room, depth=0.04, decimate=0.25, UV=(S_, Z_), inward=(*n_, 0), name="gapwall")

# ---------------- build ----------------
for i, p in enumerate(A["plates"]):
    if p[0] in ROOMS: build_plate(i)
for f in FACES:
    if f["room"] in ROOMS: build_face(f, "brick")
for f in A["caps"]:
    if f["room"] in ROOMS: build_cap(f)
for o in A["openings"]:
    build_opening(o, ROOMS)
for s in A["stairs"]:
    if s[1] in ROOMS: build_stair(s)
if A["spiral"]["room"] in ROOMS: build_spiral()
if 5 in ROOMS: build_p5()
sys.path.insert(0, HERE)
import zone1_props
zone1_props.install(globals())(ROOMS)

# Join per room and material; texture UVs: kit panels use their own (kit_u/kit_v), the rest project by face axis.
for room, objs in PIECES.items():
    bpy.ops.object.select_all(action="DESELECT")
    groups = {}
    for o in objs: groups.setdefault(o.data.materials[0].name, []).append(o)
    for name, os_ in groups.items():
        bpy.ops.object.select_all(action="DESELECT")
        for o in os_:
            o.select_set(True)
            if o.modifiers:
                bpy.context.view_layer.objects.active = o
                for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
        bpy.context.view_layer.objects.active = os_[0]
        if len(os_) > 1: bpy.ops.object.join()
        o = bpy.context.active_object; o.name = f"z{room}_{name}"
        me = o.data
        while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
        uv = me.uv_layers.new(name="UVMap"); t = 1.0 / TILE[name]
        nf = len(me.polygons); kax = np.zeros(nf, np.int32)
        if me.attributes.get("kit_axis"): me.attributes["kit_axis"].data.foreach_get("value", kax)
        nl = len(me.loops)
        ku, kv = np.zeros(nl, np.float32), np.zeros(nl, np.float32)
        if me.attributes.get("kit_u"): me.attributes["kit_u"].data.foreach_get("value", ku); me.attributes["kit_v"].data.foreach_get("value", kv)
        co = np.zeros(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
        vi = np.zeros(nl, np.int32); me.loops.foreach_get("vertex_index", vi)
        out = np.zeros((nl, 2), np.float32)
        for p in me.polygons:
            ls = slice(p.loop_start, p.loop_start + p.loop_total)
            if kax[p.index] == 4: out[ls, 0], out[ls, 1] = ku[ls], kv[ls]; continue
            n = p.normal; ax = kax[p.index] - 1 if kax[p.index] else max(range(3), key=lambda k: abs(n[k]))
            c = co[vi[ls]]
            out[ls] = (c[:, [1, 2]] if ax == 0 else c[:, [0, 2]] if ax == 1 else c[:, [0, 1]]) * t
        uv.data.foreach_set("uv", out.ravel())
    tri = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == "MESH" and o.name.startswith(f"z{room}_"))
    print("room", room, "tris", tri, {o.name: len(o.data.polygons) for o in bpy.data.objects if o.type == "MESH" and o.name.startswith(f"z{room}_")})
# one .blend per room (the bake opens them one by one)
keep = {r: [o for o in bpy.data.objects if o.name.startswith(f"z{r}_")] for r in PIECES}
for r, objs in keep.items():
    for o in bpy.data.objects: o.hide_render = o.hide_viewport = o not in objs
    for o in list(bpy.context.scene.collection.objects): pass
    bpy.ops.wm.save_as_mainfile(filepath=f"{OUT}/zone1_r{r}.blend", copy=True)
print("saved", sorted(keep))
