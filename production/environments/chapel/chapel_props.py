"""Layer 4 (props) for Iven's chapel. Appends to chapel_kit.blend (run after chapel_build.py, before
chapel_bake.py) so the props share the lightmap: they get the bounce light and grime, and darken the
floor where they stand.
  pews (replacing the procedural benches, same places and seat height), a stone altar under the window
  with candles, candle clusters along the walls, rubble and fallen bricks in the corners, chains hanging
  from the vault bosses, a rope coil by the bell rope, and the bell's timber frame and wheel.
Also writes assets/chapel/chapel-props.json: candle flame positions and the clusters' light positions.
Run: python3 -I chapel_props.py"""
import bpy, bmesh, math, random, json
from mathutils import Vector, Matrix

random.seed(11)
G = lambda x, y, z: Vector((x, -z, y))
TILE = {"wood": 1.6, "block": 1.6, "rubble": 2.6, "brick": 2.2, "rust": 1.2}
bpy.ops.wm.open_mainfile(filepath="/home/claude/models/chapel_kit.blend")
KIT = "/home/claude/blackout-keep/assets/chapel/kit"

def kit_material(name):
    if name in bpy.data.materials: return bpy.data.materials[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links; bsdf = N["Principled BSDF"]
    if name in ("wax", "rope"):
        bsdf.inputs["Base Color"].default_value = (0.78, 0.72, 0.6, 1) if name == "wax" else (0.32, 0.24, 0.16, 1)
        bsdf.inputs["Roughness"].default_value = 0.6 if name == "wax" else 0.95
        return m
    col = N.new("ShaderNodeTexImage"); col.image = bpy.data.images.load(f"{KIT}/{name}-color.jpg")
    uv = N.new("ShaderNodeUVMap"); uv.uv_map = "UVMap"; L.new(uv.outputs[0], col.inputs[0])
    L.new(col.outputs["Color"], bsdf.inputs["Base Color"])
    return m

pieces = []
def finish(o, mat, bevel=0.0, segs=2):
    o.data.materials.clear(); o.data.materials.append(kit_material(mat))
    if bevel > 0:
        b = o.modifiers.new("bevel", "BEVEL"); b.width = bevel; b.segments = segs
        b.limit_method = "ANGLE"; b.angle_limit = math.radians(40)
    pieces.append(o); return o
def new_obj(bm, name="prop"):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
def box(cx, cy, cz, sx, sy, sz, mat,  # sizes: width (x), height (y), depth (z)
         bevel=0.008, yaw=0.0, tilt=(0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    o = new_obj(bm)
    o.data.transform(Matrix.Diagonal((sx, sz, sy, 1)))
    o.data.transform(Matrix.Rotation(tilt[0], 4, "X") @ Matrix.Rotation(tilt[1], 4, "Y"))
    o.data.transform(Matrix.Rotation(yaw, 4, "Z")); o.data.transform(Matrix.Translation(G(cx, cy, cz)))
    return finish(o, mat, bevel)
def cyl(cx, cy0, cy1, cz, r0, r1, mat, verts=12, bevel=0.0):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=r0, radius2=r1, depth=1.0)
    for v in bm.verts:
        h = v.co.z + 0.5; v.co = G(cx + v.co.x, cy0 + h * (cy1 - cy0), cz - v.co.y)
    o = new_obj(bm)
    for p in o.data.polygons: p.use_smooth = True
    return finish(o, mat, bevel)

# ---- pews: same footprint and seat height as the procedural benches ----
def pew(x, z, plain=False):
    w = 2.3
    box(x, 0.5, z + 0.02, w, 0.06, 0.45, "wood", 0.01)                     # seat
    box(x, 0.47, z + 0.23, w - 0.1, 0.05, 0.05, "wood", 0.006)              # seat front rail
    if not plain:
        for k, y in enumerate((0.72, 0.9, 1.06)):                           # back boards
            box(x, y, z - 0.25, w - 0.12, 0.15 if k < 2 else 0.1, 0.035, "wood", 0.006, tilt=(-0.12, 0))
        box(x, 0.2, z + 0.36, w - 0.15, 0.07, 0.22, "wood", 0.008)          # kneeler
    box(x, 0.12, z - 0.05, w - 0.2, 0.06, 0.05, "wood", 0.006)               # stretcher
    for s in (-1, 1):                                                        # carved ends
        ex = x + s * (w / 2 + 0.02)
        h = 0.62 if plain else 1.12
        box(ex, h / 2, z, 0.07, h, 0.56, "wood", 0.015)
        if not plain:
            cyl(ex, h, h + 0.08, z - 0.12, 0.05, 0.035, "wood", 10)         # finial
# 0.23.0: the pews and the bench come from the Blender furniture glb (chapel-hero-props.js); none are baked.

# ---- the rotunda (0.23.0, Astra's plan): ring centre in game space, plan metres -> game x/z ----
RING_Z, RING_WALL = -5.6, 13.6
def ring(X, Y): return X, RING_Z - Y
def at_angle(deg, r): a = math.radians(deg); return ring(math.cos(a) * r, math.sin(a) * r)
AZ = -8.28   # the altar moved from the nave's window wall into the north apse

# ---- the altar under the window, and its candles ----
box(0, 0.06, -9.55 + AZ, 2.1, 0.12, 1.0, "block", 0.02)          # step
box(0, 0.55, -9.65 + AZ, 1.7, 0.9, 0.7, "block", 0.03)          # altar
box(0, 1.04, -9.65 + AZ, 1.9, 0.08, 0.8, "block", 0.02)         # mensa (top slab)
flames, clusters = [], []
def candles(cx, cy, cz, n, spread=0.22, tall=(0.08, 0.34)):
    clusters.append([cx, cy + 0.25, cz])
    for i in range(n):
        a, r = random.uniform(0, 2 * math.pi), spread * math.sqrt(random.random())
        x, z = cx + math.cos(a) * r, cz + math.sin(a) * r
        h = random.uniform(*tall); rad = random.uniform(0.018, 0.035)
        cyl(x, cy, cy + h, z, rad * 1.15, rad, "wax", 10)
        # A puddle of wax at the foot and a drip down the side.
        cyl(x, cy, cy + 0.008, z, rad * random.uniform(1.8, 2.6), rad * 1.6, "wax", 12)
        if random.random() < 0.6: flames.append([round(x, 3), round(cy + h + 0.02, 3), round(z, 3)])
candles(-0.55, 1.08, -9.7 + AZ, 5, 0.18)
candles(0.6, 1.08, -9.62 + AZ, 4, 0.16)
x, z = ring(-3.4, 12.6); candles(x, 0.0, z, 9, 0.32, (0.06, 0.4))   # in the apse corners
x, z = ring(3.4, 12.6); candles(x, 0.0, z, 7, 0.3, (0.06, 0.32))
x, z = at_angle(160, 13.42); candles(x, 1.07, z, 4, 0.1, (0.06, 0.22))   # on the plinth ledge
x, z = at_angle(20, 13.42); candles(x, 1.07, z, 3, 0.1, (0.06, 0.2))

# ---- rubble: broken stone and fallen brick where the walls meet the floor ----
def rock(x, y, z, size, mat="rubble"):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0)
    for v in bm.verts: v.co *= random.uniform(0.7, 1.15)
    o = new_obj(bm)
    o.data.transform(Matrix.Diagonal((size * random.uniform(0.8, 1.3), size * random.uniform(0.8, 1.3), size * random.uniform(0.45, 0.8), 1)))
    o.data.transform(Matrix.Rotation(random.uniform(0, 6.3), 4, "Z")); o.data.transform(Matrix.Translation(G(x, y + size * 0.3, z)))
    for p in o.data.polygons: p.use_smooth = False
    return finish(o, mat)
def pile(cx, cz, n, r, wall_x=None):
    for i in range(n):
        a, d = random.uniform(0, 6.3), r * math.sqrt(random.random())
        x, z = cx + math.cos(a) * d, cz + math.sin(a) * d
        if wall_x is not None:   # keep it inside the ring wall
            dx, dz = x, z - RING_Z; d0 = math.hypot(dx, dz)
            if d0 > RING_WALL - 0.08: x, z = dx * (RING_WALL - 0.08) / d0, RING_Z + dz * (RING_WALL - 0.08) / d0
        s = random.uniform(0.05, 0.2) * (1.4 if d < r * 0.4 else 1)
        if random.random() < 0.45:
            box(x, 0.035 + random.uniform(0, 0.03), z, 0.22, 0.065, 0.11, "brick", 0.006, yaw=random.uniform(0, 6.3),
                tilt=(random.uniform(-0.3, 0.3), random.uniform(-0.3, 0.3)))
        else:
            rock(x, 0.0, z, s, random.choice(["rubble", "block"]))
for deg, n, r in ((106, 22, 0.75), (74, 14, 0.55), (22, 12, 0.5), (165, 10, 0.45), (248, 16, 0.6), (300, 12, 0.5)):
    pile(*at_angle(deg, 13.1), n, r, True)
for i in range(10):                     # loose stones at the stair edges
    zz = random.uniform(8.3, 16.2); fl = min(3.42, math.floor((zz - 8) / 0.48 + 1) * 0.19)
    rock(random.choice((-1, 1)) * random.uniform(5.55, 5.85), fl, zz, random.uniform(0.05, 0.12))

# ---- chains from the vault bosses, each ending in a hook ----
def chain(top, length, link=0.085):
    n = int(length / link)
    for i in range(n):
        y = top[1] - 0.2 - i * link
        bpy.ops.mesh.primitive_torus_add(major_radius=0.032, minor_radius=0.008, major_segments=10, minor_segments=5,
                                         location=G(top[0], y, top[2]), rotation=(math.pi / 2, 0, (i % 2) * math.pi / 2))
        o = bpy.context.active_object; o.scale = (1, 1.45, 1)
        bpy.ops.object.transform_apply(scale=True); finish(o, "rust")
    end = top[1] - 0.2 - n * link
    bm = bmesh.new()
    pts = [G(top[0], end, top[2]), G(top[0], end - 0.16, top[2]), G(top[0] + 0.09, end - 0.22, top[2]), G(top[0] + 0.13, end - 0.12, top[2])]
    cu = bpy.data.curves.new("hook", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = 0.012
    sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts): p.co = (*q, 1)
    ob = bpy.data.objects.new("hook", cu); bpy.context.collection.objects.link(ob)
    bpy.ops.object.select_all(action="DESELECT"); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.convert(target="MESH"); finish(ob, "rust")
for deg, length in ((55, 2.4), (200, 3.0), (318, 2.1)):   # from the ring vault over the column line
    x, z = at_angle(deg, 9.6); chain((x, 9.6, z), length)

# ---- rope coil beside the bell rope ----
for k in range(5):
    bpy.ops.mesh.primitive_torus_add(major_radius=0.2 - k * 0.012, minor_radius=0.03, major_segments=24, minor_segments=6,
                                     location=G(0.5, 0.03 + k * 0.05, -6.65), rotation=(math.pi / 2, 0, 0))
    o = bpy.context.active_object; o.rotation_euler = (0, 0, 0); o.location = G(0.5 + 0.01 * k, 0.03 + k * 0.05, -6.65)
    finish(o, "rope")

# 0.23.0: the bell hangs from a headstock across the dome (chapel-architecture.js); no frame or wheel.

# Apply modifiers and give props world-space UVs like the shell, then join each material into its shell object.
for o in pieces:
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    o.select_set(False)
for o in pieces:
    me = o.data
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    uv = me.uv_layers.new(name="UVMap"); t = 1.0 / TILE.get(me.materials[0].name, 1.0)
    for poly in me.polygons:
        n = poly.normal; ax = max(range(3), key=lambda k: abs(n[k]))
        for li in poly.loop_indices:
            c = o.matrix_world @ me.vertices[me.loops[li].vertex_index].co
            u, v = ((c.y, c.z), (c.x, c.z), (c.x, c.y))[ax]
            uv.data[li].uv = (u * t, v * t)
groups = {}
for o in pieces: groups.setdefault(o.data.materials[0].name, []).append(o)
for name, objs in groups.items():
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.join(); bpy.context.active_object.name = "props_" + name
print("props", {k: len(v) for k, v in groups.items()}, "flames", len(flames))
json.dump({"flames": flames, "clusters": clusters, "altar": [0, -9.6 + AZ, 1.05]},
          open("/home/claude/blackout-keep/assets/chapel/chapel-props.json", "w"), indent=1)
bpy.ops.wm.save_as_mainfile(filepath="/home/claude/models/chapel_kit.blend")
