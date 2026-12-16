"""Zone 1 moving pieces (0.48.3): plank door leaf, portcullis, coffin lid, rail; 0.52.0: chest base + lid
-> assets/zone1/mech.glb.

Run:  python3 -I zone1_mech.py   (bpy as a module)
Each piece is an empty named after it with child meshes "<piece>_<kit>" (kit = wood / rust / block): the game
(zone-model.js zoneMech) gives each child the zone's kit material for that name, unlit by the bake (they move).
Pivots: door_leaf at its hinge, bottom (leaf runs +X 1.8 m, up 4 m, 0.12 thick about Y=0);
portcullis bottom-centre (4 x 4 m, in the XZ plane); coffin_lid centred under its bottom face; rail bottom-centre (4 m);
column bottom-centre, 6.6 m up; chest_base bottom-centre (0.9 x 0.56 x 0.44, front -Y); chest_lid at its hinge (back top edge), the lid running toward -Y.
"""
import math, os, random, sys
import bpy, bmesh
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, "../../../assets/zone1/mech.glb"))
TILE = {"wood": 1.6, "rust": 1.2, "block": 1.6}
rnd = random.Random(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
MESHES = {}

def piece(name):
    e = bpy.data.objects.new(name, None)
    scene.collection.objects.link(e)
    return e

def bm_for(parent, kit):
    key = (parent.name, kit)
    if key not in MESHES:
        MESHES[key] = bmesh.new()
    return MESHES[key]

def box(parent, kit, c, size, rot=(0, 0, 0), bevel=0.0, jitter=0.0):
    """Blender coords: X right, Y depth, Z up."""
    bm = bm_for(parent, kit)
    tmp = bmesh.new()
    bmesh.ops.create_cube(tmp, size=1.0)
    for v in tmp.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    if bevel > 0:
        bmesh.ops.bevel(tmp, geom=list(tmp.edges), offset=bevel, segments=1, affect="EDGES", profile=0.5)
    if jitter:
        for v in tmp.verts:
            v.co += Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * jitter
    R = Matrix.Rotation(rot[0], 4, "X") @ Matrix.Rotation(rot[1], 4, "Y") @ Matrix.Rotation(rot[2], 4, "Z")
    bmesh.ops.transform(tmp, matrix=Matrix.Translation(Vector(c)) @ R, verts=list(tmp.verts))
    me = bpy.data.meshes.new("tmp")
    tmp.to_mesh(me)
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)
    tmp.free()

def cyl(parent, kit, a, b, r, n=8):
    bm = bm_for(parent, kit)
    tmp = bmesh.new()
    a, b = Vector(a), Vector(b)
    L = (b - a).length
    bmesh.ops.create_cone(tmp, cap_ends=True, segments=n, radius1=r, radius2=r, depth=L)
    q = Vector((0, 0, 1)).rotation_difference((b - a).normalized())
    bmesh.ops.transform(tmp, matrix=Matrix.Translation((a + b) / 2) @ q.to_matrix().to_4x4(), verts=list(tmp.verts))
    me = bpy.data.meshes.new("tmp")
    tmp.to_mesh(me)
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)
    tmp.free()

def torus(parent, kit, c, R, r, axis="Y"):
    bm = bm_for(parent, kit)
    n, m = 14, 6
    rows = []
    for i in range(n):
        a = 2 * math.pi * i / n
        row = []
        for j in range(m):
            b = 2 * math.pi * j / m
            p = Vector(((R + r * math.cos(b)) * math.cos(a), r * math.sin(b), (R + r * math.cos(b)) * math.sin(a)))
            row.append(bm.verts.new(Vector(c) + p))
        rows.append(row)
    for i in range(n):
        for j in range(m):
            bm.faces.new((rows[i][j], rows[(i + 1) % n][j], rows[(i + 1) % n][(j + 1) % m], rows[i][(j + 1) % m]))

# ---- plank door leaf: hinge at x=0, bottom z=0, 1.8 x 4.0 x 0.12 ----
door = piece("door_leaf")
W, H, D = 1.8, 4.0, 0.12
n_boards = 7
bw = W / n_boards
for i in range(n_boards):
    x = bw * (i + 0.5)
    top = H - rnd.uniform(0.0, 0.05)
    box(door, "wood", (x, rnd.uniform(-0.008, 0.008), top / 2), (bw - 0.012, D, top), bevel=0.012, jitter=0.003)
for z in (0.45, 2.0, 3.5):  # back battens (+Y side) and iron straps (-Y side)
    box(door, "wood", (W / 2, D / 2 + 0.03, z), (W - 0.12, 0.06, 0.22), bevel=0.01)
    box(door, "rust", (W * 0.42, -D / 2 - 0.008, z), (W * 0.84, 0.016, 0.1), bevel=0.003)
    for k in range(7):  # rivets along the strap
        x = 0.1 + k * (W * 0.84 - 0.15) / 6
        box(door, "rust", (x, -D / 2 - 0.02, z), (0.035, 0.02, 0.035), bevel=0.008)
    cyl(door, "rust", (0.0, 0, z - 0.11), (0.0, 0, z + 0.11), 0.045, 8)   # hinge knuckle
box(door, "wood", (W / 2, D / 2 + 0.03, 1.25), (0.16, 0.06, 1.8), rot=(0, math.atan2(1.5, W - 0.2), 0), bevel=0.01)  # brace
torus(door, "rust", (W - 0.32, -D / 2 - 0.05, 1.05), 0.09, 0.012)        # ring pull
box(door, "rust", (W - 0.32, -D / 2 - 0.01, 1.16), (0.1, 0.02, 0.14), bevel=0.005)
box(door, "rust", (W - 0.32, -D / 2 - 0.01, 1.42), (0.12, 0.02, 0.2), bevel=0.005)  # lock plate
box(door, "block", (W - 0.32, -D / 2 - 0.022, 1.40), (0.018, 0.004, 0.05))           # keyhole (dark)

# ---- portcullis: bottom-centre, 4 x 4, bars in XZ ----
pc = piece("portcullis")
for i in range(9):
    x = -2 + 0.25 + i * 3.5 / 8
    cyl(pc, "rust", (x, 0, 0.12), (x, 0, 4.0), 0.035, 6)
    box(pc, "rust", (x, 0, 0.06), (0.05, 0.05, 0.14), bevel=0.01)           # spike foot
for z in (0.55, 1.5, 2.45, 3.4):
    box(pc, "rust", (0, 0, z), (3.9, 0.06, 0.08), bevel=0.01)
    for i in range(9):
        x = -2 + 0.25 + i * 3.5 / 8
        box(pc, "rust", (x, 0, z), (0.1, 0.1, 0.1), bevel=0.02)             # rivet boss
box(pc, "wood", (0, 0.06, 3.85), (3.95, 0.14, 0.3), bevel=0.02)

# ---- coffin lid: 2.3 x 1.05 x 0.14, carved border + cross ----
lid = piece("coffin_lid")
box(lid, "block", (0, 0, 0.06), (2.3, 1.05, 0.12), bevel=0.03, jitter=0.006)
box(lid, "block", (0, 0, 0.14), (2.0, 0.78, 0.06), bevel=0.025, jitter=0.004)
box(lid, "block", (0.1, 0, 0.19), (1.3, 0.1, 0.05), bevel=0.012)
box(lid, "block", (-0.32, 0, 0.19), (0.1, 0.5, 0.05), bevel=0.012)

# ---- rail: bottom-centre, 4 m along X, 1.1 m ----
rail = piece("rail")
for x in (-1.85, 0, 1.85):
    box(rail, "wood", (x, 0, 0.55), (0.14, 0.14, 1.1), bevel=0.015, jitter=0.01)
for z in (0.55, 1.02):
    box(rail, "wood", (0, 0, z), (4.0, 0.1, 0.12), rot=(0, rnd.uniform(-0.02, 0.02), 0), bevel=0.012, jitter=0.01)
box(rail, "rust", (0, -0.06, 0.79), (3.9, 0.012, 0.02))


# ---- chest: an iron-bound strongbox of the watch. Base 0.9 x 0.56 x 0.44, front toward -Y ----
cb = piece("chest_base")
CW, CD, CH = 0.9, 0.56, 0.44
for i in range(4):  # side boards, stacked
    z = 0.055 + i * 0.105
    box(cb, "wood", (0, -CD / 2 + 0.02, z), (CW - 0.02, 0.04, 0.1), bevel=0.008, jitter=0.002)
    box(cb, "wood", (0, CD / 2 - 0.02, z), (CW - 0.02, 0.04, 0.1), bevel=0.008, jitter=0.002)
    box(cb, "wood", (-CW / 2 + 0.02, 0, z), (0.04, CD - 0.06, 0.1), bevel=0.008, jitter=0.002)
    box(cb, "wood", (CW / 2 - 0.02, 0, z), (0.04, CD - 0.06, 0.1), bevel=0.008, jitter=0.002)
box(cb, "wood", (0, 0, 0.03), (CW - 0.06, CD - 0.06, 0.04))                       # floor
box(cb, "block", (0, 0, CH - 0.12), (CW - 0.1, CD - 0.1, 0.02))                   # dark inside
for x in (-CW / 2 + 0.03, CW / 2 - 0.03):                                         # corner irons
    for y in (-CD / 2 + 0.03, CD / 2 - 0.03):
        box(cb, "rust", (x, y, CH / 2), (0.07, 0.07, CH + 0.01), bevel=0.01)
for x in (-0.24, 0.24):                                                           # bands round the body
    box(cb, "rust", (x, -CD / 2 - 0.004, CH / 2), (0.06, 0.012, CH), bevel=0.004)
    box(cb, "rust", (x, CD / 2 + 0.004, CH / 2), (0.06, 0.012, CH), bevel=0.004)
box(cb, "rust", (0, -CD / 2 - 0.01, CH - 0.07), (0.12, 0.02, 0.13), bevel=0.006)   # hasp plate
box(cb, "block", (0, -CD / 2 - 0.022, CH - 0.08), (0.016, 0.004, 0.04))           # keyhole
for x in (-CW / 2 - 0.012, CW / 2 + 0.012):                                       # side handles
    torus(cb, "rust", (x, 0, CH * 0.62), 0.05, 0.009)
cl = piece("chest_lid")  # hinge at y=0, z=0; lid spans y -CD..0, rounded top
for i in range(5):
    a0 = math.pi * i / 5
    a = math.pi * (i + 0.5) / 5
    y = -CD / 2 - math.cos(a) * (CD / 2 - 0.02)
    z = 0.02 + math.sin(a) * 0.1
    box(cl, "wood", (0, y, z), (CW - 0.02, CD / 5 + 0.01, 0.035), rot=(-(a - math.pi / 2), 0, 0), bevel=0.006, jitter=0.002)
for x in (-0.24, 0.24):
    for i in range(5):
        a = math.pi * (i + 0.5) / 5
        y = -CD / 2 - math.cos(a) * (CD / 2 + 0.0)
        z = 0.04 + math.sin(a) * 0.11
        box(cl, "rust", (x, y, z), (0.06, CD / 5 + 0.012, 0.012), rot=(-(a - math.pi / 2), 0, 0), bevel=0.003)
for x in (-CW / 2 + 0.01, CW / 2 - 0.01):
    box(cl, "wood", (x, -CD / 2, 0.05), (0.03, CD - 0.02, 0.08))                  # end caps
box(cl, "rust", (0, -CD + 0.005, 0.0), (0.09, 0.016, 0.12), bevel=0.005)          # hasp tongue


# ---- column (0.52.0, P5 the chipped column; Reid: "a detailed column, pull one from the Iven arena"): the chapel's
# ring column recipe (chapel_build.py) at 6.6 m: plinth slabs, moulded base, drums, eight colonnettes jointed in
# three lengths, capital and impost, cut by the stone kit. Bottom-centre at the origin, standing up (+Z).
sys.path.insert(0, os.path.join(HERE, "..", "kit"))
import stone_kit as SK
co = piece("column")
def take(ob):
    bm = bm_for(co, "block")
    tmp = bmesh.new(); tmp.from_mesh(ob.data)
    for v in tmp.verts: v.co = ob.matrix_world @ v.co
    me = bpy.data.meshes.new("t"); tmp.to_mesh(me); tmp.free()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me); bpy.data.objects.remove(ob)
cr = random.Random(5)
TOPC = 6.6
for za, zb in ((-0.95, 0.02), (0.02, 0.95)):
    take(SK.cut_stone((1.9, 0.5, zb - za - 0.006), SK.rigid((0, 0.2, (za + zb) / 2)), 2001, chip=0.04, decimate=0.25))
take(SK.cut_drum(0.88, 0.23, SK.rigid((0, 0.565, 0)), 2002, 32, 0.76 / 0.88, chip=0.025, hide=("down",)))
cuts = [0.68]
while cuts[-1] < 5.95 - 0.6: cuts.append(min(5.95, cuts[-1] + cr.uniform(0.9, 1.25)))
cuts[-1] = 5.95
for k, (a, b) in enumerate(zip(cuts, cuts[1:])):
    take(SK.cut_drum(0.6 - 0.02 * (a - 0.68) / 5.3, b - a - 0.008, SK.rigid((0, (a + b) / 2, 0)), 2010 + k, 28, chip=0.022, decimate=0.3, hide=("down", "up")))
for k in range(8):
    a = k * math.pi / 4 + math.pi / 8
    cx, cz = 0.6 * math.cos(a), 0.6 * math.sin(a)
    j = [0.68, cr.uniform(2.0, 2.4), cr.uniform(3.9, 4.3), 5.95]
    for m, (y0, y1) in enumerate(zip(j, j[1:])):
        if k == 2 and m == 1: continue                     # the chip: one colonnette length gone
        take(SK.cut_drum(0.14, y1 - y0 - 0.006, SK.rigid((cx, (y0 + y1) / 2, cz)), 2020 + k * 3 + m, 8, chip=0.018, spall=1, decimate=0.35, hide=("down", "up")))
take(SK.cut_drum(0.74, 0.25, SK.rigid((0, 6.075, 0)), 2003, 32, 0.9 / 0.74, chip=0.025, hide=("down", "up")))
take(SK.cut_stone((1.9, TOPC - 6.2, 1.9), SK.rigid((0, (6.2 + TOPC) / 2, 0)), 2004, chip=0.035, decimate=0.25))
SMOOTH = {("column", "block")}

# ---- meshes, box-projected UVs (1 / TILE per metre), export ----
for (pname, kit), bm in MESHES.items():
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    uv = bm.loops.layers.uv.new("UVMap")
    t = 1.0 / TILE[kit]
    for f in bm.faces:
        n = f.normal
        ax = max(range(3), key=lambda k: abs(n[k]))
        for l in f.loops:
            p = l.vert.co
            l[uv].uv = ((p.y, p.z) if ax == 0 else (p.x, p.z) if ax == 1 else (p.x, p.y))
            l[uv].uv = (l[uv].uv[0] * t, l[uv].uv[1] * t)
    me = bpy.data.meshes.new(pname + "_" + kit)
    bm.to_mesh(me)
    for p in me.polygons:
        p.use_smooth = (pname, kit) in SMOOTH
    ob = bpy.data.objects.new(pname + "_" + kit, me)
    scene.collection.objects.link(ob)
    ob.parent = bpy.data.objects[pname]
    mat = bpy.data.materials.get(kit) or bpy.data.materials.new(kit)
    me.materials.append(mat)
    print("%-22s %6d tris" % (ob.name, sum(len(p.vertices) - 2 for p in me.polygons)))
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_apply=True,
                          export_materials="PLACEHOLDER", export_texcoords=True, export_normals=True)
print("wrote", OUT, os.path.getsize(OUT))
