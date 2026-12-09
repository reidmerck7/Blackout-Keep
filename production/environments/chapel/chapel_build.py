"""Iven's chapel, rebuilt in Blender in layers.

Layer 1 (layout) is the game's own: every dimension here is read from src/world/chapel-architecture.js
and chapel-furnishings.js, so collision, the fight and the cutscenes stay as they are.
Layer 2 (kit): walls, plinth and string courses, floor, stair treads, landing, columns, transverse arches,
vault ribs, the window wall with its surround, mullions and rose, and the ceiling, all with real depth
and bevelled edges.
Layer 3 (materials): eight CC0 Poly Haven texture sets (assets/chapel/kit), mapped in world space.
0.23.0: rebuilt as the bell rotunda from Astra's plan (project files arena/).
This script writes /home/claude/models/chapel_kit.blend; chapel_bake.py lightmaps it and exports.

Coordinates are written in game space (x = right of the nave looking at the window... x, y up, z) and
converted to Blender's (x, -z, y) on creation, matching how glTF export turns them back.
Run: python3 -I chapel_build.py   (Blender as a Python module: pip install bpy)"""
import bpy, bmesh, math, random, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "kit"))
import stone_kit
from mathutils import Vector, Matrix

random.seed(7)
KIT = "/home/claude/blackout-keep/assets/chapel/kit"
TILE = {"brick": 2.2, "block": 1.6, "floor": 2.4, "rubble": 2.6, "plaster": 3.0, "wood": 1.6}
bpy.ops.wm.read_factory_settings(use_empty=True)
G = lambda x, y, z: Vector((x, -z, y))

# Materials: colour, normal and ORM (AO/roughness/metal) from the kit, exportable to glTF.
MATS = {}
for name in TILE:
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    bsdf = N["Principled BSDF"]
    col = N.new("ShaderNodeTexImage"); col.image = bpy.data.images.load(f"{KIT}/{name}-color.jpg")
    nor = N.new("ShaderNodeTexImage"); nor.image = bpy.data.images.load(f"{KIT}/{name}-normal.jpg"); nor.image.colorspace_settings.name = "Non-Color"
    orm = N.new("ShaderNodeTexImage"); orm.image = bpy.data.images.load(f"{KIT}/{name}-orm.jpg"); orm.image.colorspace_settings.name = "Non-Color"
    nm = N.new("ShaderNodeNormalMap")
    sep = N.new("ShaderNodeSeparateColor")
    uv = N.new("ShaderNodeUVMap"); uv.uv_map = "UVMap"
    for t in (col, nor, orm): L.new(uv.outputs[0], t.inputs[0])
    L.new(col.outputs["Color"], bsdf.inputs["Base Color"])
    L.new(nor.outputs["Color"], nm.inputs["Color"]); L.new(nm.outputs[0], bsdf.inputs["Normal"])
    L.new(orm.outputs["Color"], sep.inputs[0])
    L.new(sep.outputs[1], bsdf.inputs["Roughness"]); L.new(sep.outputs[2], bsdf.inputs["Metallic"])
    MATS[name] = m

pieces = []
def finish(o, mat, bevel=0.0, segs=2, angle=40):
    o.data.materials.append(MATS[mat])
    if bevel > 0:
        b = o.modifiers.new("bevel", "BEVEL"); b.width = bevel; b.segments = segs
        b.limit_method = "ANGLE"; b.angle_limit = math.radians(angle)
        b.harden_normals = False
    pieces.append(o)
    return o

def new_obj(name, bm):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    return o

def box(x0, x1, y0, y1, z0, z1, mat, bevel=0.012, jitter=0.0, rot=0.0):
    """Axis-aligned block in game coords (x0..x1, y0..y1, z0..z1)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        gx = x0 + (v.co.x + 0.5) * (x1 - x0)
        gy = y0 + (v.co.y + 0.5) * (y1 - y0)
        gz = z0 + (v.co.z + 0.5) * (z1 - z0)
        if jitter: gy += random.uniform(-jitter, jitter) if v.co.y > 0 else 0
        v.co = G(gx, gy, gz)
    o = new_obj("box", bm)
    if rot:
        c = G((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
        o.data.transform(Matrix.Translation(-c)); o.data.transform(Matrix.Rotation(rot, 4, "Z")); o.data.transform(Matrix.Translation(c))
    return finish(o, mat, bevel)

def cyl(x, y0, y1, z, r0, r1, mat, verts=16, bevel=0.01):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=r0, radius2=r1, depth=1.0)
    for v in bm.verts:
        h = v.co.z + 0.5
        v.co = G(x + v.co.x, y0 + h * (y1 - y0), z - v.co.y)
    o = new_obj("cyl", bm)
    for p in o.data.polygons: p.use_smooth = len(p.vertices) == 4
    return finish(o, mat, bevel, segs=1, angle=60)

def strip(points, inner, outer, h0, h1, mat, side, bevel=0.02):
    """A course running along a side wall: points = [(z, base)], top/bottom = base + h, x from inner to outer."""
    bm = bmesh.new()
    rows = []
    for z, b in points:
        rows.append([bm.verts.new(G(side * xx, b + hh, z)) for xx, hh in ((inner, h0), (inner, h1), (outer, h1), (outer, h0))])
    for a, c in zip(rows, rows[1:]):
        for i in range(4):
            j = (i + 1) % 4
            bm.faces.new((a[i], a[j], c[j], c[i]))
    bm.faces.new(rows[0][::-1]); bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return finish(new_obj("strip", bm), mat, bevel, segs=2)

SEED = [1000]
def stone(size, place, mat, **kw):
    """0.30.0: a chipped cut stone from the kit (stone_kit.cut_stone), seeded in build order."""
    SEED[0] += 1
    return finish(stone_kit.cut_stone(size, place, SEED[0], **kw), mat)
def stones(objs, mat):
    for o in objs: finish(o, mat)
def strips(frame, x0, x1, ybot, ytop, d0, d1, mat, n=40):
    """A slab between two profiles in a wall's plane: frame = (origin, along, inward); ybot/ytop: x -> y.
    Built as n vertical slices (spandrels and tympana under and around arches)."""
    O, A, I = (Vector(v) for v in frame)
    bm = bmesh.new()
    xs = [x0 + (x1 - x0) * k / n for k in range(n + 1)]
    for xa, xb in zip(xs, xs[1:]):
        vs = []
        for d in (d0, d1):
            for (x, y) in ((xa, ybot(xa)), (xb, ybot(xb)), (xb, ytop(xb)), (xa, ytop(xa))):
                p = O + A * x + I * d; vs.append(bm.verts.new(G(p.x, y, p.z)))
        f, bk = vs[:4], vs[4:]
        bm.faces.new(f); bm.faces.new(bk[::-1])
        for q in range(4):
            j = (q + 1) % 4
            bm.faces.new((f[q], bk[q], bk[j], f[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return finish(new_obj("strips", bm), mat)

# ==== The bell rotunda (0.23.0): layout from Astra's plan (project files arena/), centre in game space ====
# Plan metres (X east, Y north) -> game: x = X, z = RZ - Y. Angles below are game angles theta from south (+z):
# a point at radius r is (r sin theta, RZ + r cos theta).
RZ, RW, THICK, NSIDE = -5.6, 13.6, 0.8, 40          # ring centre z, inner wall radius, wall thickness, polygon sides
COLS = [(9.62, 4.9), (3.34, 10.27), (-3.34, 10.27), (-9.62, 4.9), (-10.67, -1.69), (-6.35, -8.74), (6.35, -8.74), (10.67, -1.69)]
COLS = [(X, RZ - Y) for X, Y in COLS]
COL_R, COL_TOP = 0.8, 8.6
PORTAL = 6                                           # panels left open for the entrance (vertices at +-27 deg)
DOME_SPRING, DOME_R, DOME_H, OCULUS_R = 10.0, 7.0, 4.6, 1.6
def polar(th, r): return (r * math.sin(th), RZ + r * math.cos(th))
STEP = 2 * math.pi / NSIDE
def panel_range(skip_portal=True):
    for i in range(NSIDE):
        a0, a1 = i * STEP, (i + 1) * STEP
        mid = (a0 + a1) / 2
        if skip_portal and (mid < PORTAL / 2 * STEP or mid > 2 * math.pi - PORTAL / 2 * STEP): continue
        yield i, a0, a1, mid

def ring_box(a0, a1, r0, r1, y0, y1, mat, bevel=0.0):
    """A block between two radii over one polygon side (a quad prism), its faces on the polygon."""
    bm = bmesh.new()
    pts = []
    for (r, th) in ((r0, a0), (r0, a1), (r1, a1), (r1, a0)):
        pts.append(polar(th, r))
    vs = [bm.verts.new(G(x, y, z)) for y in (y0, y1) for (x, z) in pts]
    b, t = vs[:4], vs[4:]
    bm.faces.new(b[::-1]); bm.faces.new(t)
    for k in range(4):
        j = (k + 1) % 4
        bm.faces.new((b[k], b[j], t[j], t[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return finish(new_obj("ringbox", bm), mat, bevel, segs=2)

def floor_at(z):
    return min(3.42, math.floor((z - 8) / 0.48 + 1) * 0.19) if z > 8 else 0.0

# ---- floor: flagstones over the whole round room and the arch's threshold, clipped to the ring ----
box(-13.8, 13.8, -0.25, -0.03, RZ - 13.8, 8.0, "floor", bevel=0)
fl = stone_kit.displaced_panel("floor", (-13.75, 0, RZ - 13.75), (27.5, 0, 0), (0, 0, 8.0 - (RZ - 13.75)), (0, 1, 0), TILE["floor"],
                               0.035, step=0.07, base=-1.0, decimate=0.22)
bm = bmesh.new(); bm.from_mesh(fl.data)
gone = []
for f in bm.faces:
    c = f.calc_center_median(); gx, gz = c.x, -c.y
    if math.hypot(gx, gz - RZ) > RW + 0.05 and not (abs(gx) < 6.0 and gz < 8.0): gone.append(f)
bmesh.ops.delete(bm, geom=gone, context="FACES"); bm.to_mesh(fl.data); bm.free()
finish(fl, "floor")
# The landing and the stair treads, as before (floorHeight/stairPitch are unchanged).
box(-5.975, 5.975, 3.0, 3.42, 16.64, 19.7, "floor", bevel=0.015)
for i in range(18):
    za, zb, top = 8.0 + 0.48 * i, 8.48 + 0.48 * i, 0.19 * (i + 1)
    cuts = sorted([-5.975, 5.975] + [random.uniform(-3.4, -2.2), random.uniform(-0.6, 0.8), random.uniform(2.4, 3.6)][: 2 + (i % 2)])
    for a, b in zip(cuts, cuts[1:]):
        y0, y1 = 0.19 * i - 0.05, top + random.uniform(-0.006, 0.0)   # 0.30.0: chipped slabs with worn noses
        stone(((b - a) - 0.008, y1 - y0, zb - za + 0.025), stone_kit.rigid(((a + b) / 2, (y0 + y1) / 2, (za - 0.025 + zb) / 2),
              random.uniform(-0.004, 0.004)), "block", chip=0.028, wear=0.022, decimate=0.18, hide=("down",))
# The stair's side walls, from the ring out to the gatehouse landing.
def base_line(z):
    return min(3.42, max(0.0, (z - 8 + 0.24) * (0.19 / 0.48)))
LINE = [(6.8, 0.0), (7.76, 0.0), (16.4, 3.42), (19.7, 3.42)]
for s in (-1, 1):
    box(s * 5.99 if s > 0 else -6.8, 6.8 if s > 0 else -5.99, -0.25, 10.0, 6.6, 19.7, "brick", bevel=0)
    finish(stone_kit.displaced_panel("brick", (s * 5.99, 0.9, 7.0), (0, 0, 12.7), (0, 3.8, 0), (-s, 0, 0), TILE["brick"], 0.06,
                                     step=0.04, decimate=0.3), "brick")
    strip(LINE, 5.9, 5.98, -0.1, 0.95, "rubble", s, bevel=0.015)
    strip(LINE, 5.86, 5.98, 0.95, 1.07, "block", s, bevel=0.02)
    box(s * 5.84 if s > 0 else -5.98, 5.98 if s > 0 else -5.84, 4.62, 4.8, 7.0, 19.7, "block", bevel=0.025)
    box(s * 5.955 if s > 0 else -5.98, 5.98 if s > 0 else -5.955, 4.8, 9.7, 7.0, 19.7, "plaster", bevel=0)
box(-5.975, 5.975, 9.7, 10.0, 7.0, 19.7, "plaster", bevel=0)

# ---- the ring wall: backing, a displaced slate band, rubble plinth and cap, string course, plaster ----
APSE = (19, 20)                                                    # the two north sides open for the altar's recess
for i, a0, a1, mid in panel_range():
    chord = 2 * RW * math.sin(STEP / 2)
    if i in APSE:
        ring_box(a0, a1, RW, RW + THICK, 4.6, 9.0, "brick")
        ring_box(a0, a1, RW - 0.14, RW + 0.01, 4.62, 4.8, "block", 0.025)
        ring_box(a0, a1, RW - 0.02, RW + 0.01, 4.8, 9.0, "plaster")
        continue
    ring_box(a0, a1, RW, RW + THICK, -0.25, 9.0, "brick")
    p0 = polar(a0, RW); p1 = polar(a1, RW)
    nx, nz = -math.sin(mid), -math.cos(mid)                       # inward
    finish(stone_kit.displaced_panel("brick", (p0[0], 0.9, p0[1]), (p1[0] - p0[0], 0, p1[1] - p0[1]), (0, 3.8, 0), (nx, 0, nz),
                                     TILE["brick"], 0.06, step=0.04, decimate=0.3, local_uv=(i * chord, 0.9)), "brick")
    ring_box(a0, a1, RW - 0.08, RW + 0.01, -0.1, 0.95, "rubble", 0.015)
    ring_box(a0, a1, RW - 0.12, RW + 0.01, 0.95, 1.07, "block", 0.02)
    ring_box(a0, a1, RW - 0.14, RW + 0.01, 4.62, 4.8, "block", 0.025)
    ring_box(a0, a1, RW - 0.02, RW + 0.01, 4.8, 9.0, "plaster")

# ---- the entrance: jambs narrowing the opening to 11 m, a segmental arch (spring 4.2, crown 5.5), wall above ----
pa, pb = -PORTAL / 2 * STEP, PORTAL / 2 * STEP
zi, zo = polar(pb, RW)[1], polar(0, RW + THICK)[1]                # inner face at the jambs, outer face at the crown
# 0.30.0: coursed jambs of chipped through-stones, chipped imposts, voussoirs of varied width with a proud keystone.
for s in (-1, 1):
    stones(stone_kit.coursed_jamb((0, 0, 0), (s, 0, 0), (0, 0, 1), 5.5, 6.3, -0.05, 4.05, zi - 0.1, zo + 0.15,
                                  40 + s, course=(0.5, 0.75), alt=0.0), "block")
    stone((1.0, 0.2, zo - zi + 0.38), stone_kit.rigid((s * 5.9, 4.15, (zi + zo) / 2 + 0.01)), "block", chip=0.025)   # impost
rise, half = 1.3, 5.5
Ra = (half ** 2 + rise ** 2) / (2 * rise); cy = 5.5 - Ra
t0 = math.asin(half / Ra)
stones(stone_kit.voussoir_arch((0, 0, 0), (1, 0, 0), (0, 0, 1), cy, Ra, 0.55, zi - 0.12, zo + 0.12, t0, 19, 50,
                               key_proud=0.08), "block")
# Spandrels and the wall over the arch, then the same courses as the ring.
box(-6.3, 6.3, 5.5, 9.0, zi - 0.05, zo, "brick", bevel=0)
for s in (-1, 1):
    box(s * 4.0 if s > 0 else -6.3, 6.3 if s > 0 else -4.0, 4.2, 5.5, zi - 0.05, zo, "brick", bevel=0)
box(-6.3, 6.3, 6.4, 6.58, zi - 0.16, zi, "block", bevel=0.025)
box(-6.3, 6.3, 6.58, 9.0, zi - 0.03, zi, "plaster", bevel=0)

# ---- the north apse: an arched recess in the wall behind the altar, its floor a ring of laid blocks ----
na = math.pi                                                       # north
ZB = RZ - RW - 0.65                                                # the recess's back wall
box(-2.2, 2.2, -0.25, 4.6, ZB - 0.4, ZB, "brick", bevel=0)
finish(stone_kit.displaced_panel("brick", (2.13, 0.9, ZB), (-4.26, 0, 0), (0, 3.7, 0), (0, 0, 1), TILE["brick"], 0.06,
                                 step=0.04, decimate=0.3), "brick")
box(-2.2, 2.2, -0.1, 0.95, ZB, ZB + 0.08, "rubble", bevel=0.015)
box(-2.2, 2.2, 0.95, 1.07, ZB, ZB + 0.12, "block", bevel=0.02)
# 0.30.0: a round arch (span 4.0, spring 2.6, crown 4.6 as before) on coursed jambs, brick spandrels to 5.9.
AZ0, AZ1 = ZB - 0.05, RZ - RW + 0.25
for s in (-1, 1):
    stones(stone_kit.coursed_jamb((0, 0, 0), (s, 0, 0), (0, 0, 1), 2.0, 2.45, -0.05, 2.6, AZ0, AZ1, 60 + s,
                                  course=(0.55, 0.8), alt=0.1), "block")
stones(stone_kit.voussoir_arch((0, 0, 0), (1, 0, 0), (0, 0, 1), 2.6, 2.0, 0.5, AZ0, AZ1, math.pi / 2, 13, 70), "block")
ext = lambda x: 2.6 + math.sqrt(max(0.0, 2.5 ** 2 - x * x))
strips(((0, 0, 0), (1, 0, 0), (0, 0, 1)), -2.6, 2.6, lambda x: min(5.9, ext(x) + 0.005), lambda x: 5.9, AZ0, AZ1 - 0.03, "brick", 48)
for k in range(24):                                                # the kerb of the apse, flush-ish with the floor
    th = math.pi - 0.31 + 0.62 * k / 23
    x, z = polar(th, RW - 1.6 + 0.04 * math.sin(k))
    box(x - 0.17, x + 0.17, -0.02, 0.02, z - 0.13, z + 0.13, "block", bevel=0.01, rot=th)

# ---- the statue niche (east) and the door surround (west): pilasters and a lintel framing each ----
# 0.30.0: kit doorways: coursed chamfered jambs, a lintel, a relieving arch over a stone tympanum, a worn
# threshold at the door. Openings as before (niche 1.5 m, door 2.4 m wide, 3.6 m high).
def doorway(th, w, seed, threshold):
    cx, cz = polar(th, RW)
    A = (math.cos(th), 0, -math.sin(th)); I = (-math.sin(th), 0, -math.cos(th))
    for s in (-1, 1):
        As = tuple(s * a for a in A)
        stones(stone_kit.coursed_jamb((cx, 0, cz), As, I, w / 2, w / 2 + 0.5, -0.05, 3.6, -0.15, 0.3, seed + s,
                                      course=(0.45, 0.7), alt=0.14), "block")
    P = lambda a, y, d: (cx + A[0] * a + I[0] * d, y, cz + A[2] * a + I[2] * d)
    stone((w + 1.2, 0.45, 0.5), stone_kit._frame_place(P(0, 3.825, 0.1), A, I), "block", chip=0.03)
    r = w / 2 + 0.15
    stones(stone_kit.voussoir_arch((cx, 0, cz), A, I, 4.05, r, 0.32, -0.1, 0.22, math.pi / 2, 9 if w > 2 else 7, seed + 5,
                                   key_proud=0.05), "block")
    strips(((cx, 0, cz), A, I), -r, r, lambda x: 4.05, lambda x: 4.05 + math.sqrt(max(0.0, r * r - x * x)) - 0.005,
           -0.1, 0.06, "block", 24)
    if threshold:
        stone((w + 0.3, 0.1, 0.55), stone_kit._frame_place(P(0, -0.02, 0.125), A, I), "block", chip=0.03, wear=0.018)
doorway(math.pi / 2, 1.5, 80, False)
doorway(3 * math.pi / 2, 2.4, 90, True)

# ---- columns (1.6 m, tops at 8.6): plinth, base, a shaft of eight colonnettes, capital, impost ----
# 0.30.0: built from chipped stones: a plinth of two slabs, a moulded base, a shaft of stacked drums with sunk
# joints, colonnettes in three lengths jointed off the drums, capital and impost. The south-west column (by the
# broken pew) is damaged: a bite out of its shaft, two colonnettes snapped, their pieces at its foot.
DAMAGED = 5
def drum(r, y0, y1, x, z, seed, segs, taper=1.0, **kw):
    ob = stone_kit.cut_drum(r, y1 - y0, stone_kit.rigid((x, (y0 + y1) / 2, z), 0.0), seed, segs, taper, **kw)
    if kw.get("bite"):                                            # fresh breaks: paler, smoother stone (plaster set)
        cy = (y0 + y1) / 2
        cs = [(Vector(G(x + r * math.cos(a), cy + yy, z + r * math.sin(a))), br * 0.95) for a, yy, br in kw["bite"]]
        bm = bmesh.new(); bm.from_mesh(ob.data)
        def carved(f):
            fc = f.calc_center_median()
            return math.hypot(fc.x - x, fc.y + z) < r - 0.04 and any((fc - c).length < rr for c, rr in cs)
        inside = [f for f in bm.faces if carved(f)]
        if inside:
            bm2 = bm.copy()
            keep = set(f.index for f in inside)
            bmesh.ops.delete(bm, geom=inside, context="FACES"); bm.to_mesh(ob.data)
            bmesh.ops.delete(bm2, geom=[f for f in bm2.faces if f.index not in keep], context="FACES")
            ob2 = new_obj("break", bm2); finish(ob2, "plaster")
        bm.free()
    return finish(ob, "block")
def lying(r, length, x, y, z, yaw, seed, roll=0.0):
    """A broken colonnette piece lying on the floor: the drum's axis turned horizontal along yaw."""
    cy_, sy_ = math.cos(yaw), math.sin(yaw)
    def place(p):
        lx, ly, lz = p                                         # local y (axis) -> horizontal (cos yaw, sin yaw)
        ax, az = ly * cy_, ly * sy_
        px, pz = -lz * sy_, lz * cy_
        return np.array((x + ax + px + lx * 0, y + lx, z + az + pz))
    return finish(stone_kit.cut_drum(r, length, place, seed, 10, chip=0.025, spall=2, decimate=0.5), "block")
import numpy as np
for ci, (x, z) in enumerate(COLS):
    rs = random.Random(500 + ci)
    sd = 2000 + ci * 100
    for k, (za, zb) in enumerate(((z - 0.95, z + 0.02), (z + 0.02, z + 0.95))):
        stone((1.9, 0.5, zb - za - 0.006), stone_kit.rigid((x, 0.2, (za + zb) / 2)), "block", chip=0.04, decimate=0.2, hide=("down",))
    drum(0.88, 0.45, 0.68, x, z, sd + 1, 32, 0.76 / 0.88, chip=0.025, hide=("down",))
    inward = math.atan2(RZ - z, -x)                               # local drum angle facing the ring centre
    cuts = [0.68]
    while cuts[-1] < 7.9 - 0.6:
        cuts.append(min(7.9, cuts[-1] + rs.uniform(0.9, 1.25)))
    cuts[-1] = 7.9
    for k, (a, b) in enumerate(zip(cuts, cuts[1:])):
        hh = (b - a) / 2                                           # one big break across the joint of drums 2 and 3
        bite = None
        if ci == DAMAGED and k == 1: bite = [(inward + 0.1, hh, 0.62), (inward - 0.45, -0.2, 0.3), (inward + 1.25, hh * 0.4, 0.7)]
        if ci == DAMAGED and k == 2: bite = [(inward + 0.1, -hh, 0.55), (inward + 1.25, -hh, 0.6)]
        drum(0.6 - 0.02 * (a - 0.68) / 7.22, a + 0.004, b - 0.004, x + rs.uniform(-0.006, 0.006), z + rs.uniform(-0.006, 0.006),
             sd + 10 + k, 28, chip=0.022, bite=bite, decimate=0.3, hide=() if bite else ("down", "up"))
    snapped = sorted(range(8), key=lambda k: abs(math.remainder(k * math.pi / 4 + math.pi / 8 - inward, 2 * math.pi)))[:3]
    for k in range(8):
        a = k * math.pi / 4 + math.pi / 8
        cx, cz = x + 0.6 * math.cos(a), z + 0.6 * math.sin(a)
        j = [0.68, rs.uniform(2.6, 3.2), rs.uniform(5.2, 5.8), 7.9]
        for m, (y0, y1) in enumerate(zip(j, j[1:])):
            if ci == DAMAGED and k in snapped and m == 0:            # stubs left on the base
                drum(0.14, y0, y0 + 0.3 + 0.25 * snapped.index(k) % 0.5, cx, cz, sd + 40 + k, 8, chip=0.03, spall=2, decimate=0.5)
                continue
            if ci == DAMAGED and k == snapped[0] and m == 1:         # the nearest one lost its middle length too:
                drum(0.14, y1 - 0.7, y1 - 0.003, cx, cz, sd + 45, 8, chip=0.03, spall=2, decimate=0.5)  # a stub hangs
                continue
            drum(0.14 - 0.01 * (y0 - 0.68) / 7.22, y0 + 0.003, y1 - 0.003, cx, cz, sd + 20 + k * 3 + m, 8, chip=0.018,
                 spall=1 + (ci == DAMAGED and k in snapped), decimate=0.35, hide=("down", "up"))
    drum(0.74, 7.9, 8.15, x, z, sd + 2, 32, 0.9 / 0.74, chip=0.025, hide=("down", "up"))
    stone((1.9, COL_TOP - 8.15, 1.9), stone_kit.rigid((x, (8.15 + COL_TOP) / 2, z)), "block", chip=0.035, decimate=0.2, hide=("down", "up"))
    if ci == DAMAGED:                                             # the fallen pieces, on the ambulatory side
        out = math.atan2(z - RZ, x)
        ux, uz = math.cos(out), math.sin(out); tx, tz = -uz, ux
        lying(0.135, 1.25, x + ux * 1.35 + tx * 0.5, 0.12, z + uz * 1.35 + tz * 0.5, out + 1.9, sd + 60)
        lying(0.135, 0.85, x + ux * 1.6 - tx * 0.6, 0.12, z + uz * 1.6 - tz * 0.6, out - 0.5, sd + 61)
        stone((0.42, 0.3, 0.36), stone_kit.rigid((x + ux * 1.25 - tx * 1.2, 0.1, z + uz * 1.25 - tz * 1.2), 0.7, (0.3, -0.2)),
              "block", chip=0.04, spall=3, decimate=0.4)
        ix, iz = -ux, -uz                                         # the shaft's broken-out blocks, beside the plinth
        stone((0.62, 0.42, 0.5), stone_kit.rigid((x + tx * 1.35 + ix * 0.35, 0.16, z + tz * 1.35 + iz * 0.35), 0.4, (0.25, 0.15)),
              "block", chip=0.05, spall=4, decimate=0.4)
        stone((0.45, 0.32, 0.4), stone_kit.rigid((x - tx * 1.3 + ix * 0.2, 0.12, z - tz * 1.3 + iz * 0.2), 2.1, (-0.2, 0.3)),
              "block", chip=0.05, spall=3, decimate=0.4)
        lying(0.135, 0.7, x + tx * 1.05 + ix * 1.05, 0.12, z + tz * 1.05 + iz * 1.05, out + 0.9, sd + 62)
        pts = [(x + ix * rs.uniform(1.0, 1.35) + tx * rs.uniform(-0.6, 0.6), z + iz * rs.uniform(1.0, 1.35) + tz * rs.uniform(-0.6, 0.6)) for _ in range(9)]
        pts += [(x + ux * rs.uniform(1.0, 2.0) + tx * rs.uniform(-1.3, 1.3), z + uz * rs.uniform(1.0, 2.0) + tz * rs.uniform(-1.3, 1.3)) for _ in range(12)]
        stones(stone_kit.fragments(pts, sd + 70, size=(0.05, 0.16)), "block")

# ---- set dressing (0.30.0): spalled fragments at the foot of the ring wall, clear of the doorways and the fight ----
rs = random.Random(911)
pts = []
for th0 in (0.9, 1.25, 2.2, 2.55, 3.8, 4.05, 5.15, 5.5):
    for _ in range(rs.randint(5, 9)):
        th = th0 + rs.uniform(-0.09, 0.09)
        pts.append(polar(th, RW - 0.12 - abs(rs.gauss(0, 0.22))))
stones(stone_kit.fragments(pts, 912, size=(0.05, 0.2)), "block")
stones(stone_kit.fragments([(-5.25, zi + 0.6), (-5.05, zi + 0.85), (5.2, zi + 1.4)], 913, size=(0.16, 0.3), sink=0.2), "block")

# ---- roof: a ring beam on the columns, a flat ceiling over the ambulatory, a sloped ring vault, the dome ----
for i, a0, a1, mid in panel_range(skip_portal=False):
    ring_box(a0, a1, 10.8 - 0.6, 10.8 + 0.6, COL_TOP, 9.0, "block", 0.02)      # ring beam
    ring_box(a0, a1, 11.4, RW + 0.02, 8.9, 9.2, "plaster")                      # ambulatory ceiling
def lathe(profile, mat, segs=48, drop_top=None):
    """profile: [(r, y)] from the outside in; a surface of revolution about the ring centre, faces looking down."""
    bm = bmesh.new()
    rows = [[bm.verts.new(G(*[(r * math.sin(2 * math.pi * k / segs)), y, RZ + r * math.cos(2 * math.pi * k / segs)])) for k in range(segs)]
            for r, y in profile]
    for a, b in zip(rows, rows[1:]):
        for k in range(segs):
            j = (k + 1) % segs
            bm.faces.new((a[k], a[j], b[j], b[k]))
    if drop_top:                                                  # break the dome's top edge
        gone = [f for f in bm.faces if any(v in rows[-1] for v in f.verts) and random.random() < drop_top]
        bmesh.ops.delete(bm, geom=gone, context="FACES")
    inside = G(0, 4.0, RZ)                                        # every face looks into the room
    for f in bm.faces:
        f.normal_update()
        if f.normal.dot(inside - f.calc_center_median()) < 0: f.normal_flip()
    o = new_obj("lathe", bm)
    for p in o.data.polygons: p.use_smooth = True
    return finish(o, mat)
lathe([(11.4, 9.0), (10.2, 9.0), (DOME_R, DOME_SPRING)], "plaster")                 # sloped ring vault
dome = [(DOME_R * math.cos(t), DOME_SPRING + DOME_H * math.sin(t)) for t in [math.acos(OCULUS_R / DOME_R) * k / 12 for k in range(13)]]
lathe(dome, "plaster", 64, drop_top=0.35)
# A stone rim at the dome's spring.
lathe([(DOME_R + 0.25, DOME_SPRING - 0.15), (DOME_R - 0.15, DOME_SPRING - 0.15), (DOME_R - 0.15, DOME_SPRING + 0.15), (DOME_R + 0.25, DOME_SPRING + 0.15)], "block", 64)
# Ribs: from each column up the ring vault and the dome to the oculus.
for x, z in COLS:
    th = math.atan2(x, z - RZ)
    pts = [(10.8, 8.95), (8.8, 9.3), (DOME_R - 0.1, DOME_SPRING + 0.1)] + [(r - 0.12, y - 0.12) for r, y in dome[3::3]]
    pts = [(r * math.sin(th), y, RZ + r * math.cos(th)) for r, y in pts]
    cu = bpy.data.curves.new("rib", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = 0.16; cu.bevel_resolution = 1
    sp = cu.splines.new("NURBS"); sp.points.add(len(pts) - 1); sp.use_endpoint_u = True; sp.order_u = 3
    for p, q in zip(sp.points, pts): p.co = (*G(*q), 1)
    cu.resolution_u = 8
    ob = bpy.data.objects.new("rib", cu); bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.convert(target="MESH"); ob.select_set(False)
    finish(ob, "block")

# Apply modifiers, then project world-space UVs per material (box projection by face normal).
bpy.ops.object.select_all(action="DESELECT")
for o in pieces:
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    o.select_set(False)
groups = {}
for o in pieces:
    groups.setdefault(o.data.materials[0].name, []).append(o)
joined = []
for name, objs in groups.items():
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.active_object; o.name = "chapel_" + name
    me = o.data
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])  # primitives bring their own; replace them
    uv = me.uv_layers.new(name="UVMap")
    t = 1.0 / TILE[name]
    kit_axis = me.attributes.get("kit_axis")
    kax = [0] * len(me.polygons)
    if kit_axis: kit_axis.data.foreach_get("value", kax)
    kit_u, kit_v = me.attributes.get("kit_u"), me.attributes.get("kit_v")
    for poly in me.polygons:
        n = poly.normal; ax = max(range(3), key=lambda k: abs(n[k]))
        if kax[poly.index] == 4:  # kit panels on curved walls: their own coordinates (stone_kit local_uv)
            for li in poly.loop_indices: uv.data[li].uv = (kit_u.data[li].value, kit_v.data[li].value)
            continue
        if kax[poly.index]: ax = kax[poly.index] - 1  # kit panels: project along the panel's own axis
        for li in poly.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co
            u, v = ((c.y, c.z), (c.x, c.z), (c.x, c.y))[ax]
            uv.data[li].uv = (u * t, v * t)
    joined.append(o)
print("objects", [(o.name, len(o.data.polygons)) for o in joined])
bpy.ops.wm.save_as_mainfile(filepath="/home/claude/models/chapel_kit.blend")
