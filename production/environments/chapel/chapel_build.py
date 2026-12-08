"""Iven's chapel, rebuilt in Blender in layers.

Layer 1 (layout) is the game's own: every dimension here is read from src/world/chapel-architecture.js
and chapel-furnishings.js, so collision, the fight and the cutscenes stay as they are.
Layer 2 (kit): walls, plinth and string courses, floor, stair treads, landing, columns, transverse arches,
vault ribs, the window wall with its surround, mullions and rose, and the ceiling, all with real depth
and bevelled edges.
Layer 3 (materials): eight CC0 Poly Haven texture sets (assets/chapel/kit), mapped in world space.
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

# ---- the nave's floor line: flat, the stairs, the landing (matches floorHeight/stairPitch) ----
def base_line(z):
    return min(3.42, max(0.0, (z - 8 + 0.24) * (0.19 / 0.48)))
LINE = [(-10.2, 0.0), (7.76, 0.0), (16.4, 3.42), (19.7, 3.42)]

# Floor of the nave and the landing.
box(-5.975, 5.975, -0.25, -0.03, -10.2, 8.0, "floor", bevel=0)
# Stone kit (0.21.0): the nave floor as real flagstones (tops on y = 0, joints sunk 3.5 cm).
finish(stone_kit.displaced_panel("floor", (-5.975, 0, -10.2), (11.95, 0, 0), (0, 0, 18.2), (0, 1, 0), TILE["floor"], 0.035,
                                 step=0.05, base=-1.0, decimate=0.25), "floor")
box(-5.975, 5.975, 3.0, 3.42, 16.64, 19.7, "floor", bevel=0.015)
# Stair treads: each riser is a row of three to four slabs, a little uneven, edges worn.
for i in range(18):
    za, zb, top = 8.0 + 0.48 * i, 8.48 + 0.48 * i, 0.19 * (i + 1)
    cuts = sorted([-5.975, 5.975] + [random.uniform(-3.4, -2.2), random.uniform(-0.6, 0.8), random.uniform(2.4, 3.6)][: 2 + (i % 2)])
    for a, b in zip(cuts, cuts[1:]):
        box(a + 0.004, b - 0.004, 0.19 * i - 0.05, top + random.uniform(-0.006, 0.004), za - 0.025, zb, "block",
            bevel=0.018, rot=random.uniform(-0.004, 0.004))

# ---- side walls: rubble plinth with a cap course, brick, a string course, plaster above ----
for s in (-1, 1):
    box(s * 5.99 if s > 0 else -6.8, 6.8 if s > 0 else -5.99, -0.25, 10.0, -11.1, 19.7, "brick", bevel=0)
    # Stone kit: the slate wall between plinth and string course, pushed out by its own height map.
    finish(stone_kit.displaced_panel("brick", (s * 5.99, 0.9, -10.2), (0, 0, 29.9), (0, 3.8, 0), (-s, 0, 0), TILE["brick"], 0.06,
                                     step=0.04, decimate=0.3), "brick")
    strip(LINE, 5.9, 5.98, -0.1, 0.95, "rubble", s, bevel=0.015)
    strip(LINE, 5.86, 5.98, 0.95, 1.07, "block", s, bevel=0.02)
    box(s * 5.84 if s > 0 else -5.98, 5.98 if s > 0 else -5.84, 4.62, 4.8, -10.2, 19.7, "block", bevel=0.025)
    box(s * 5.955 if s > 0 else -5.98, 5.98 if s > 0 else -5.955, 4.8, 9.7, -10.2, 19.7, "plaster", bevel=0)

# ---- the window wall ----
Z0 = -10.2  # inner face
box(-5.975, 5.975, -0.25, 2.84, -11.1, Z0 - 0.015, "brick", bevel=0)
box(-5.975, -2.9, 2.84, 9.0, -11.1, Z0 - 0.015, "brick", bevel=0)
box(2.9, 5.975, 2.84, 9.0, -11.1, Z0 - 0.015, "brick", bevel=0)
for x0, x1, y0, y1 in ((-5.975, 5.975, 0.9, 2.84), (-5.975, -3.0, 2.84, 4.7), (3.0, 5.975, 2.84, 4.7)):
    finish(stone_kit.displaced_panel("brick", (x0, y0, Z0 - 0.015), (x1 - x0, 0, 0), (0, y1 - y0, 0), (0, 0, 1), TILE["brick"], 0.06,
                                     step=0.04, decimate=0.3), "brick")
box(-5.975, 5.975, 9.0, 10.0, -11.1, Z0, "brick", bevel=0)
box(-5.975, 5.975, -0.1, 0.95, Z0, Z0 + 0.08, "rubble", bevel=0.015)
box(-5.975, 5.975, 0.95, 1.07, Z0, Z0 + 0.12, "block", bevel=0.02)
for a, b in ((-5.975, -3.15), (3.15, 5.975)):
    box(a, b, 4.62, 4.8, Z0, Z0 + 0.14, "block", bevel=0.025)
    box(a, b, 4.8, 9.7, Z0, Z0 + 0.02, "plaster", bevel=0)
# Surround: jambs, a projecting sill and a head, chamfered.
for a, b in ((-3.15, -2.9), (2.9, 3.15)):
    box(a, b, 2.84, 9.0, Z0 - 0.05, Z0 + 0.1, "block", bevel=0.035)
box(-3.3, 3.3, 2.66, 2.88, Z0 - 0.05, Z0 + 0.18, "block", bevel=0.03)
box(-3.25, 3.25, 8.95, 9.2, Z0 - 0.05, Z0 + 0.12, "block", bevel=0.03)
# Stone mullions and transoms (the glass itself stays in the game code).
for i in range(-3, 4):
    if abs(i) < 4:
        box(i * 0.89 - 0.075, i * 0.89 + 0.075, 2.86, 8.96, -10.42, -10.12, "block", bevel=0.02)
for j in range(4):
    y = 3.6 + j * 1.3
    box(-2.92, 2.92, y - 0.05, y + 0.05, -10.4, -10.16, "block", bevel=0.015)
# Rose: a ring and eight spokes.
bpy.ops.mesh.primitive_torus_add(major_radius=1.17, minor_radius=0.1, major_segments=48, minor_segments=10,
                                 location=G(0, 7.75, -10.04), rotation=(math.pi / 2, 0, 0))
finish(bpy.context.active_object, "block")
for k in range(8):
    a = k * math.pi / 4
    p0, p1 = G(0, 7.75, -10.04), G(math.cos(a) * 1.1, 7.75 + math.sin(a) * 1.1, -10.04)
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.05, depth=(p1 - p0).length, location=(p0 + p1) / 2)
    c = bpy.context.active_object
    c.rotation_euler = (p1 - p0).to_track_quat("Z", "Y").to_euler()
    finish(c, "block")
bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.16, depth=0.14, location=G(0, 7.75, -10.04), rotation=(math.pi / 2, 0, 0))
finish(bpy.context.active_object, "block", 0.02)

# ---- columns, their impost blocks, the transverse arches ----
COLUMN_Z = [-8.9, -3.7, 1.5, 6.7, 12.3, 17.2]
def floor_at(z):
    return min(3.42, math.floor((z - 8) / 0.48 + 1) * 0.19) if z > 8 else 0.0
for z in COLUMN_Z:
    b = max(0.0, floor_at(z))
    for s in (-1, 1):
        x, cz = s * 5.56, z + 0.25
        box(x - 0.56, x + 0.56, b - 0.05, b + 0.42, cz - 0.54, cz + 0.54, "block", bevel=0.035)
        cyl(x, b + 0.42, b + 0.6, cz, 0.62, 0.52, "block", 20, 0.015)
        cyl(x, b + 0.6, 4.3, cz, 0.45, 0.43, "block", 20, 0.0)
        for k in range(6):
            a = k * math.pi / 3
            cyl(x + 0.4 * math.cos(a), b + 0.6, 4.3, cz + 0.4 * math.sin(a), 0.1, 0.09, "block", 8, 0.0)
        cyl(x, 4.3, 4.47, cz, 0.47, 0.6, "block", 20, 0.01)
        box(x - 0.58, x + 0.58, 4.45, 4.62, cz - 0.5, cz + 0.5, "block", bevel=0.03)
        for j in range(3):
            w, d = (1.15 + j * 0.08) / 2, (1.05 + j * 0.08) / 2
            xx = s * (5.54 - j * 0.06)
            box(xx - w, xx + w, 4.66 + j * 0.18, 4.78 + j * 0.18, z + 0.23 - d, z + 0.23 + d, "block", bevel=0.02)
    # The arch: seventeen voussoirs (odd, so a keystone sits at the crown), then the soffit.
    n, r0, r1, base = 17, 5.55, 5.92, 4.55
    for i in range(n):
        a0, a1 = i * math.pi / n + 0.004, (i + 1) * math.pi / n - 0.004
        bm = bmesh.new()
        ring = []
        for zz in (z, z + 0.56):
            for ang, rad in ((a0, r0), (a1, r0), (a1, r1 + (0.06 if i == n // 2 else 0)), (a0, r1 + (0.06 if i == n // 2 else 0))):
                ring.append(bm.verts.new(G(math.cos(ang) * rad, base + math.sin(ang) * rad * 0.86, zz)))
        f, bk = ring[:4], ring[4:]
        bm.faces.new(f); bm.faces.new(bk[::-1])
        for k in range(4):
            j = (k + 1) % 4
            bm.faces.new((f[k], bk[k], bk[j], f[j]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        finish(new_obj("voussoir", bm), "block", 0.02, segs=2)

# ---- vault ribs (as in chapel-furnishings.js), bosses, and the ceiling ----
for bay in (-6.3, -1.1, 4.1, 9.5):
    for s in (-1, 1):
        for d in (-1, 1):
            x, off = 5.45 * s, 2.55 * d
            pts = [(x, 4.68, bay + off), (x * 0.83, 6.53, bay + off * 0.83), (x * 0.49, 8.24, bay + off * 0.48), (0, 9.22, bay)]
            cu = bpy.data.curves.new("rib", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = 0.11; cu.bevel_resolution = 1
            sp = cu.splines.new("NURBS"); sp.points.add(len(pts) - 1); sp.use_endpoint_u = True; sp.order_u = 3
            for p, q in zip(sp.points, pts): p.co = (*G(*q), 1)
            cu.resolution_u = 10
            ob = bpy.data.objects.new("rib", cu); bpy.context.collection.objects.link(ob)
            bpy.context.view_layer.objects.active = ob; ob.select_set(True)
            bpy.ops.object.convert(target="MESH"); ob.select_set(False)
            finish(ob, "block")
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=0.2, location=G(0, 9.22, bay))
    finish(bpy.context.active_object, "block")
box(-5.975, 5.975, 9.7, 10.0, -10.2, 19.7, "plaster", bevel=0)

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
    for poly in me.polygons:
        n = poly.normal; ax = max(range(3), key=lambda k: abs(n[k]))
        if kax[poly.index]: ax = kax[poly.index] - 1  # kit panels: project along the panel's own axis
        for li in poly.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co
            u, v = ((c.y, c.z), (c.x, c.z), (c.x, c.y))[ax]
            uv.data[li].uv = (u * t, v * t)
    joined.append(o)
print("objects", [(o.name, len(o.data.polygons)) for o in joined])
bpy.ops.wm.save_as_mainfile(filepath="/home/claude/models/chapel_kit.blend")
