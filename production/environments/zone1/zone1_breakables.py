"""Zone 1 breakable props (0.54.0, zone1-loot plan) -> assets/zone1/breakables.glb.

Run:  python3 -I zone1_breakables.py   (bpy as a module)
Same layout as zone1_mech.py: each prop is an empty named after its type with child meshes "<type>_<kit>"
(kit = planks / wood / rust / clay / bone); the game gives each child the zone's kit material (zone-model.js), and
breakables.js cuts the prop into pieces by its connected parts. So every board, stave, hoop arc and pot shard is
built as its own closed part with a hairline gap to its neighbours (parts that share a corner would weld into one).
Pivots: bottom-centre, front toward -Y (game +z). Sizes are in BREAK_TYPES (zone1_break_place.py) as footprints.
"""
import math, os, random
import bpy, bmesh
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, "../../../assets/zone1/breakables.glb"))
TILE = {"wood": 1.6, "planks": 1.4, "rust": 1.2, "clay": 0.9, "bone": 0.8}
rnd = random.Random(54)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
MESHES = {}
SMOOTH = set()

def piece(name):
    e = bpy.data.objects.new(name, None)
    scene.collection.objects.link(e)
    return e

def bm_for(parent, kit):
    key = (parent.name, kit)
    if key not in MESHES:
        MESHES[key] = bmesh.new()
    return MESHES[key]

def add_tmp(parent, kit, tmp):
    me = bpy.data.meshes.new("tmp")
    tmp.to_mesh(me)
    bm_for(parent, kit).from_mesh(me)
    bpy.data.meshes.remove(me)
    tmp.free()

def box(parent, kit, c, size, rot=(0, 0, 0), bevel=0.0, jitter=0.0):
    tmp = bmesh.new()
    bmesh.ops.create_cube(tmp, size=1.0)
    for v in tmp.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    if bevel > 0:
        bmesh.ops.bevel(tmp, geom=list(tmp.edges), offset=bevel, segments=1, affect="EDGES", profile=0.5)
    if jitter:
        for v in tmp.verts:
            v.co += Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * jitter
    R = Matrix.Rotation(rot[2], 4, "Z") @ Matrix.Rotation(rot[1], 4, "Y") @ Matrix.Rotation(rot[0], 4, "X")
    bmesh.ops.transform(tmp, matrix=Matrix.Translation(Vector(c)) @ R, verts=list(tmp.verts))
    add_tmp(parent, kit, tmp)

def cyl(parent, kit, a, b, r0, r1=None, n=8):
    tmp = bmesh.new()
    a, b = Vector(a), Vector(b)
    L = (b - a).length
    bmesh.ops.create_cone(tmp, cap_ends=True, segments=n, radius1=r0, radius2=r1 if r1 is not None else r0, depth=L)
    q = Vector((0, 0, 1)).rotation_difference((b - a).normalized())
    bmesh.ops.transform(tmp, matrix=Matrix.Translation((a + b) / 2) @ q.to_matrix().to_4x4(), verts=list(tmp.verts))
    add_tmp(parent, kit, tmp)

def blob(parent, kit, c, r, scale=(1, 1, 1), sub=1, rough=0.0):
    tmp = bmesh.new()
    bmesh.ops.create_icosphere(tmp, subdivisions=sub, radius=r)
    for v in tmp.verts:
        v.co = Vector((v.co.x * scale[0], v.co.y * scale[1], v.co.z * scale[2])) * (1 + rnd.uniform(-rough, rough))
        v.co += Vector(c)
    add_tmp(parent, kit, tmp)

def frame_of(axis):
    """Columns of a rotation taking local (u around, v around, w along) to the world, the vessel axis = w."""
    w = Vector(axis).normalized()
    u = w.cross(Vector((0, 0, 1)) if abs(w.z) < 0.9 else Vector((1, 0, 0))).normalized()
    return u, w.cross(u), w

def vessel(parent, kit, prof, sectors, bands, thick=0.014, base=(0, 0, 0), axis=(0, 0, 1), gap_a=0.006, gap_z=0.003,
           seg=3, cap_bottom=True, staves=False):
    """A lathed vessel (pot, urn, barrel staves) as shards: `bands` along the profile x `sectors` around, each a
    closed slab (outer, inner, edges) shrunk by a hairline so no two shards share a vertex."""
    u, v, w = frame_of(axis)
    O = Vector(base)
    zs = [p[0] for p in prof]
    def r_at(z):
        for (z0, r0), (z1, r1) in zip(prof, prof[1:]):
            if z <= z1 + 1e-9:
                t = (z - z0) / ((z1 - z0) or 1)
                return r0 + (r1 - r0) * t
        return prof[-1][1]
    z_lo, z_hi = zs[0], zs[-1]
    cuts = [z_lo + (z_hi - z_lo) * k / bands for k in range(bands + 1)]
    cuts = [cuts[0]] + [c + rnd.uniform(-0.25, 0.25) * (z_hi - z_lo) / bands for c in cuts[1:-1]] + [cuts[-1]]
    offs = rnd.uniform(0, 2 * math.pi)
    for b in range(bands):
        za, zb = cuts[b] + (gap_z if b else 0), cuts[b + 1] - (gap_z if b < bands - 1 else 0)
        for s in range(sectors):
            a0 = offs + 2 * math.pi * s / sectors + gap_a + (0 if staves else rnd.uniform(-0.12, 0.12) / sectors)
            a1 = offs + 2 * math.pi * (s + 1) / sectors - gap_a
            tmp = bmesh.new()
            nz = 2 if staves else 1
            grid_o, grid_i = [], []
            for i in range(seg + 1):
                a = a0 + (a1 - a0) * i / seg
                ro, ri = [], []
                for j in range(nz + 1):
                    z = za + (zb - za) * j / nz
                    r = r_at(z)
                    d = u * math.cos(a) + v * math.sin(a)
                    ro.append(tmp.verts.new(O + w * z + d * r))
                    ri.append(tmp.verts.new(O + w * z + d * max(0.005, r - thick)))
                grid_o.append(ro); grid_i.append(ri)
            for i in range(seg):
                for j in range(nz):
                    tmp.faces.new((grid_o[i][j], grid_o[i + 1][j], grid_o[i + 1][j + 1], grid_o[i][j + 1]))
                    tmp.faces.new((grid_i[i][j + 1], grid_i[i + 1][j + 1], grid_i[i + 1][j], grid_i[i][j]))
            for i in range(seg):  # bottom and top edges
                tmp.faces.new((grid_i[i][0], grid_i[i + 1][0], grid_o[i + 1][0], grid_o[i][0]))
                tmp.faces.new((grid_o[i][nz], grid_o[i + 1][nz], grid_i[i + 1][nz], grid_i[i][nz]))
            for j in range(nz):   # the two side edges
                tmp.faces.new((grid_o[0][j], grid_o[0][j + 1], grid_i[0][j + 1], grid_i[0][j]))
                tmp.faces.new((grid_i[seg][j], grid_i[seg][j + 1], grid_o[seg][j + 1], grid_o[seg][j]))
            bmesh.ops.recalc_face_normals(tmp, faces=list(tmp.faces))
            add_tmp(parent, kit, tmp)
    if cap_bottom:  # the base: a disc in two halves
        r = r_at(z_lo) - thick * 0.5
        for h in range(2):
            tmp = bmesh.new()
            a0, a1 = offs + math.pi * h + gap_a, offs + math.pi * (h + 1) - gap_a
            ring_b, ring_t = [], []
            for i in range(7):
                a = a0 + (a1 - a0) * i / 6
                d = u * math.cos(a) + v * math.sin(a)
                ring_b.append(tmp.verts.new(O + w * (z_lo + 0.002) + d * r))
                ring_t.append(tmp.verts.new(O + w * (z_lo + 0.002 + thick) + d * r))
            cb, ct = tmp.verts.new(O + w * (z_lo + 0.002)), tmp.verts.new(O + w * (z_lo + 0.002 + thick))
            for i in range(6):
                tmp.faces.new((cb, ring_b[i + 1], ring_b[i]))
                tmp.faces.new((ct, ring_t[i], ring_t[i + 1]))
                tmp.faces.new((ring_b[i], ring_b[i + 1], ring_t[i + 1], ring_t[i]))
            tmp.faces.new((cb, ring_b[0], ring_t[0], ct))
            tmp.faces.new((ring_b[6], cb, ct, ring_t[6]))
            bmesh.ops.recalc_face_normals(tmp, faces=list(tmp.faces))
            add_tmp(parent, kit, tmp)

def hoop(parent, kit, base, axis, z, r, arcs=3, w_=0.035, t_=0.008, n=10):
    """An iron hoop round a barrel, in `arcs` separate arcs (they spring apart when it breaks)."""
    u, v, w = frame_of(axis)
    O = Vector(base) + w * z
    for k in range(arcs):
        tmp = bmesh.new()
        a0, a1 = 2 * math.pi * k / arcs + 0.02, 2 * math.pi * (k + 1) / arcs - 0.02
        m = max(3, n // arcs)
        rows = []
        for i in range(m + 1):
            a = a0 + (a1 - a0) * i / m
            d = u * math.cos(a) + v * math.sin(a)
            rows.append([tmp.verts.new(O + d * (r + dr) + w * dz) for dr, dz in ((0, -w_ / 2), (t_, -w_ / 2), (t_, w_ / 2), (0, w_ / 2))])
        for i in range(m):
            for j in range(4):
                tmp.faces.new((rows[i][j], rows[i + 1][j], rows[i + 1][(j + 1) % 4], rows[i][(j + 1) % 4]))
        tmp.faces.new(rows[0][::-1]); tmp.faces.new(rows[m])
        bmesh.ops.recalc_face_normals(tmp, faces=list(tmp.faces))
        add_tmp(parent, kit, tmp)

# ================= the props =================
def crate(name, S):
    p = piece(name)
    nb = 3 if S > 0.6 else 2
    bh = (S - 0.02) / nb
    for side in range(4):
        a = side * math.pi / 2
        c, s = math.cos(a), math.sin(a)
        for k in range(nb):
            z = 0.01 + bh * (k + 0.5)
            off = S / 2 - 0.012
            box(p, "planks", (c * 0 - s * off, s * 0 + c * off, z), (S - 0.07, 0.022, bh - 0.008), rot=(0, 0, a), jitter=0.002)
    for x in (-1, 1):
        for y in (-1, 1):
            box(p, "wood", (x * (S / 2 - 0.03), y * (S / 2 - 0.03), S / 2), (0.05, 0.05, S - 0.004), bevel=0.006, jitter=0.002)
    for k in range(nb):  # lid boards
        y = -S / 2 + (S / nb) * (k + 0.5)
        box(p, "planks", (0, y, S - 0.012), (S - 0.02, S / nb - 0.01, 0.022), jitter=0.002)
    box(p, "planks", (0, 0, 0.012), (S - 0.08, S - 0.08, 0.02))
    for side in range(2):  # diagonal brace on two faces
        a = side * math.pi
        c, s = math.cos(a), math.sin(a)
        off = S / 2 + 0.006
        box(p, "wood", (-s * off, c * off, S / 2), (0.05, 0.02, S * 1.25), rot=(0, 0.79 * (1 if side else -1), a), bevel=0.004)
        # the brace runs along local X after the rot; it's fine as one board
    return p

def barrel(name, h=0.92, r=0.3, belly=0.035):
    p = piece(name)
    prof = [(0.0, r - 0.03), (h * 0.25, r + belly * 0.7), (h * 0.5, r + belly), (h * 0.75, r + belly * 0.7), (h, r - 0.03)]
    vessel(p, "planks", prof, 10, 1, thick=0.028, seg=1, cap_bottom=False, staves=True, gap_a=0.004)
    for z in (0.08, h * 0.33, h * 0.67, h - 0.08):
        rr = r + belly * (0.4 if z in (0.08, h - 0.08) else 0.85)
        hoop(p, "rust", (0, 0, 0), (0, 0, 1), z, rr, arcs=3)
    for k in range(4):  # head boards, top and bottom
        x = -r + 0.05 + (2 * r - 0.1) * (k + 0.5) / 4
        L = 2 * math.sqrt(max(0.01, (r - 0.05) ** 2 - x * x))
        box(p, "planks", (x, 0, h - 0.06), ((2 * r - 0.1) / 4 - 0.006, L, 0.025), bevel=0.003)
        box(p, "planks", (x, 0, 0.05), ((2 * r - 0.1) / 4 - 0.006, L, 0.025), bevel=0.003)
    return p

def cask(name):
    """A wine cask on its side on a cradle (cellars)."""
    p = piece(name)
    L, r = 1.0, 0.36
    prof = [(0.0, r - 0.04), (L * 0.5, r + 0.03), (L, r - 0.04)]
    base = (-L / 2, 0, r + 0.12)
    vessel(p, "planks", prof, 10, 1, thick=0.03, seg=1, base=base, axis=(1, 0, 0), cap_bottom=False, staves=True, gap_a=0.004)
    for z in (0.1, 0.36, 0.64, 0.9):
        hoop(p, "rust", base, (1, 0, 0), z * L, r + (0.0 if z in (0.1, 0.9) else 0.025), arcs=3)
    for x in (-0.32, 0.32):  # cradle
        box(p, "wood", (x, 0, 0.06), (0.1, 0.78, 0.12), bevel=0.01, jitter=0.003)
        for y in (-0.26, 0.26):
            box(p, "wood", (x, y, 0.2), (0.09, 0.12, 0.18), bevel=0.01)
    cyl(p, "planks", (L / 2 - 0.05, 0, r + 0.12), (L / 2 - 0.03, 0, r + 0.12), r - 0.05, n=10)  # head, set in the chime
    cyl(p, "wood", (L / 2 + 0.02, 0, r - 0.05), (L / 2 + 0.12, 0, r - 0.05), 0.025, n=6)  # spigot
    return p

def stool(name):
    p = piece(name)
    cyl(p, "wood", (0, 0, 0.42), (0, 0, 0.47), 0.19, n=10)
    for k in range(3):
        a = k * 2 * math.pi / 3 + 0.3
        top = (0.11 * math.cos(a), 0.11 * math.sin(a), 0.42)
        bot = (0.2 * math.cos(a), 0.2 * math.sin(a), 0.0)
        cyl(p, "wood", bot, top, 0.022, 0.026, n=6)
    return p

def chair(name):
    p = piece(name)
    for k in range(3):
        box(p, "planks", (-0.15 + 0.15 * k, 0, 0.45), (0.14, 0.44, 0.03), bevel=0.004, jitter=0.002)
    for x in (-0.2, 0.2):
        box(p, "wood", (x, -0.19, 0.22), (0.04, 0.04, 0.43), bevel=0.005)
        box(p, "wood", (x, 0.19, 0.48), (0.045, 0.045, 0.96), rot=(-0.06, 0, 0), bevel=0.005)
    for z in (0.72, 0.9):
        box(p, "planks", (0, 0.205 + (z - 0.48) * 0.06, z), (0.36, 0.025, 0.08), rot=(-0.06, 0, 0), bevel=0.004)
    box(p, "wood", (0, -0.19, 0.12), (0.36, 0.03, 0.03))
    return p

def bench(name):
    p = piece(name)
    for y in (-0.08, 0.08):
        box(p, "planks", (0, y, 0.44), (1.5, 0.15, 0.045), bevel=0.005, jitter=0.003)
    for x in (-0.58, 0.58):
        for y in (-0.1, 0.1):
            box(p, "wood", (x, y, 0.21), (0.06, 0.05, 0.42), rot=(0.18 if y > 0 else -0.18, 0, 0), bevel=0.006)
        box(p, "wood", (x, 0, 0.36), (0.06, 0.3, 0.05), bevel=0.005)
    box(p, "wood", (0, 0, 0.2), (1.1, 0.05, 0.05), bevel=0.005)
    return p

def table_s(name):
    p = piece(name)
    for k in range(3):
        box(p, "planks", (0, -0.21 + 0.21 * k, 0.76), (1.1, 0.2, 0.045), bevel=0.005, jitter=0.003)
    for x in (-0.46, 0.46):
        for y in (-0.24, 0.24):
            box(p, "wood", (x, y, 0.37), (0.06, 0.06, 0.73), bevel=0.006)
        box(p, "wood", (x, 0, 0.12), (0.05, 0.42, 0.05))
    box(p, "wood", (0, 0, 0.12), (0.86, 0.05, 0.05))
    cyl(p, "rust", (0.25, 0.05, 0.785), (0.25, 0.05, 0.9), 0.04, 0.036, n=8)          # tankard
    cyl(p, "clay", (-0.25, -0.08, 0.785), (-0.25, -0.08, 0.8), 0.12, 0.11, n=10)       # bowl
    return p

def barricade(name):
    p = piece(name)
    for x in (-0.95, 0.95):
        box(p, "wood", (x, 0, 0.6), (0.12, 0.12, 1.2), rot=(0, 0, rnd.uniform(-0.1, 0.1)), bevel=0.012, jitter=0.006)
    for k, z in enumerate((0.3, 0.62, 0.94)):
        box(p, "planks", (0, -0.075, z), (2.1, 0.035, 0.22), rot=(0, rnd.uniform(-0.05, 0.05), 0), bevel=0.005, jitter=0.004)
    box(p, "planks", (0, -0.12, 0.62), (2.3, 0.035, 0.18), rot=(0, 0.42, 0), bevel=0.005, jitter=0.004)
    box(p, "planks", (0, -0.16, 0.62), (2.3, 0.035, 0.18), rot=(0, -0.42, 0), bevel=0.005, jitter=0.004)
    return p

def rack_w(name):
    p = piece(name)
    for x in (-0.6, 0.6):
        box(p, "wood", (x, 0, 0.75), (0.07, 0.07, 1.5), bevel=0.008)
        box(p, "wood", (x, 0, 0.03), (0.08, 0.5, 0.06), bevel=0.008)
    box(p, "wood", (0, 0, 1.3), (1.3, 0.06, 0.06), bevel=0.006)
    box(p, "wood", (0, 0.12, 0.25), (1.1, 0.24, 0.04), bevel=0.006)
    for k in range(5):
        x = -0.44 + 0.22 * k
        lean = rnd.uniform(-0.05, 0.05)
        cyl(p, "wood", (x, 0.12, 0.28), (x + lean, -0.04, 1.85), 0.018, n=6)
        cyl(p, "rust", (x + lean, -0.04, 1.86), (x + lean * 1.1, -0.05, 2.05), 0.028, 0.004, n=4)
    return p

def shelf(name):
    p = piece(name)
    W, D, H = 1.2, 0.38, 1.7
    for x in (-W / 2 + 0.02, W / 2 - 0.02):
        box(p, "wood", (x, 0, H / 2), (0.035, D, H), bevel=0.005)
    for z in (0.06, 0.55, 1.05, 1.55):
        box(p, "planks", (0, 0, z), (W - 0.08, D - 0.02, 0.028), bevel=0.004, jitter=0.002)
    box(p, "planks", (0, D / 2 - 0.01, H / 2), (W - 0.08, 0.015, H - 0.1))
    for z, n in ((0.075, 3), (0.565, 4), (1.065, 3)):
        for k in range(n):
            x = -W / 2 + 0.16 + (W - 0.32) * k / max(1, n - 1) + rnd.uniform(-0.03, 0.03)
            rr = rnd.uniform(0.06, 0.09); hh = rnd.uniform(0.14, 0.24)
            prof = [(0.0, rr * 0.7), (hh * 0.45, rr), (hh * 0.85, rr * 0.55), (hh, rr * 0.6)]
            vessel(p, "clay", prof, 3, 1, thick=0.01, base=(x, rnd.uniform(-0.05, 0.03), z + 0.016), seg=2, cap_bottom=False)
    return p

def pot(name, r=0.2, h=0.42, sectors=5, bands=3):
    p = piece(name)
    prof = [(0.0, r * 0.55), (h * 0.2, r * 0.88), (h * 0.5, r), (h * 0.8, r * 0.72), (h * 0.92, r * 0.52), (h, r * 0.6)]
    vessel(p, "clay", prof, sectors, bands, thick=0.013, seg=2)
    return p

def urn(name):
    p = piece(name)
    r, h = 0.25, 0.72
    prof = [(0.0, 0.14), (0.04, 0.15), (0.12, 0.2), (0.3, r), (0.5, r * 0.94), (0.62, 0.15), (0.68, 0.12), (h, 0.15)]
    vessel(p, "clay", prof, 5, 3, thick=0.015, seg=2)
    cyl(p, "clay", (0, 0, h + 0.004), (0, 0, h + 0.04), 0.16, 0.12, n=10)   # lid
    blob(p, "clay", (0, 0, h + 0.06), 0.03, sub=1)                          # knob (a crumb: joins the lid)
    return p

def skulls(name):
    p = piece(name)
    spots = [(0.0, 0.0, 0.09), (0.18, 0.06, 0.08), (-0.17, 0.05, 0.085), (0.07, -0.12, 0.08), (0.02, 0.05, 0.25)]
    for (x, y, z) in spots:
        blob(p, "bone", (x, y, z), 0.095, scale=(0.85, 1.05, 0.95), sub=1, rough=0.04)
        blob(p, "bone", (x, y - 0.06, z - 0.05), 0.05, scale=(1.1, 0.8, 0.6), sub=1)   # jaw, its own part
    for k in range(6):
        a = rnd.uniform(0, math.pi)
        x, y = rnd.uniform(-0.25, 0.25), rnd.uniform(-0.2, 0.2)
        L = rnd.uniform(0.3, 0.42)
        cyl(p, "bone", (x - math.cos(a) * L / 2, y - math.sin(a) * L / 2, 0.025 + 0.02 * k % 0.06),
            (x + math.cos(a) * L / 2, y + math.sin(a) * L / 2, 0.025), 0.018, 0.015, n=6)
    return p

crate("crate", 0.72)
crate("crate_s", 0.5)
barrel("barrel")
cask("cask")
stool("stool")
chair("chair")
bench("bench")
table_s("table_s")
barricade("barricade")
rack_w("rack_w")
shelf("shelf")
pot("pot")
pot("jar", r=0.13, h=0.28, sectors=4, bands=2)
urn("urn")
skulls("skulls")

# ---- meshes, box-projected UVs (1 / TILE per metre), export ----
for (pname, kit), bm in MESHES.items():
    uv = bm.loops.layers.uv.new("UVMap")
    t = 1.0 / TILE[kit]
    for f in bm.faces:
        n = f.normal
        ax = max(range(3), key=lambda k: abs(n[k]))
        for l in f.loops:
            p = l.vert.co
            l[uv].uv = ((p.y * t, p.z * t) if ax == 0 else (p.x * t, p.z * t) if ax == 1 else (p.x * t, p.y * t))
    me = bpy.data.meshes.new(pname + "_" + kit)
    bm.to_mesh(me)
    for p in me.polygons:
        p.use_smooth = kit in ("clay", "bone")
    ob = bpy.data.objects.new(pname + "_" + kit, me)
    scene.collection.objects.link(ob)
    ob.parent = bpy.data.objects[pname]
    mat = bpy.data.materials.get(kit) or bpy.data.materials.new(kit)
    me.materials.append(mat)
TOT = {}
for ob in scene.objects:
    if ob.type == "MESH":
        TOT[ob.parent.name] = TOT.get(ob.parent.name, 0) + sum(len(p.vertices) - 2 for p in ob.data.polygons)
print("tris per prop:", TOT)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_apply=True,
                          export_materials="PLACEHOLDER", export_texcoords=True, export_normals=True)
print("wrote", OUT, os.path.getsize(OUT))
