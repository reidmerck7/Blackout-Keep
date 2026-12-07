"""Officer's arming sword: 0.92 m overall, 0.78 m blade. Grip centre at the origin, blade along -Y.
Run with Blender's Python: python3 -I officer_sword.py OUT.glb"""
import bpy, bmesh, math, sys
from mathutils import Vector
out = sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
def material(name, color, metal, rough):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    return m
steel = material('Steel', (0.62, 0.63, 0.64), 1.0, 0.32)
iron = material('Iron', (0.24, 0.23, 0.22), 0.9, 0.5)
leather = material('Leather', (0.16, 0.09, 0.05), 0.0, 0.75)
def obj(name, bm, mat):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(mat)
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
def loft(sections, closed_ends=True):
    """sections: list of rings (lists of Vector) with equal counts."""
    bm = bmesh.new(); rings = [[bm.verts.new(p) for p in ring] for ring in sections]; n = len(sections[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    if closed_ends:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm
# Blade: hexagonal section with a shallow fuller, tapering to a point.
GUARD_Y, BLADE = -0.058, 0.78
secs = []
for k in range(25):
    t = k / 24
    y = GUARD_Y - 0.004 - t * BLADE
    w = 0.025 * (1 - 0.42 * t) * (1 if t < 0.86 else max(0.0, (1 - t) / 0.14))
    th = 0.0042 * (1 - 0.5 * t) + 0.0006
    fuller = 0.0016 if t < 0.62 else 0.0
    w = max(w, 0.0006)
    secs.append([Vector((-w, y, 0)), Vector((-w * 0.45, y, th)), Vector((0, y, th - fuller)), Vector((w * 0.45, y, th)),
                 Vector((w, y, 0)), Vector((w * 0.45, y, -th)), Vector((0, y, -th + fuller)), Vector((-w * 0.45, y, -th))])
blade = obj('Blade', loft(secs), steel)
# Cross-guard: a bar curving gently toward the blade, square in section.
secs = []
for k in range(17):
    x = -0.1 + 0.2 * k / 16
    y = GUARD_Y - 0.012 * (x / 0.1) ** 2
    h = 0.0095 * (1 - 0.25 * abs(x) / 0.1)
    secs.append([Vector((x, y + h, h)), Vector((x, y + h, -h)), Vector((x, y - h, -h)), Vector((x, y - h, h))])
guard = obj('Guard', loft(secs), iron)
# Grip: leather over wood, slight swell in the middle.
secs = []
for k in range(9):
    y = -0.048 + 0.1 * k / 8
    r = 0.0145 + 0.002 * math.sin(math.pi * k / 8)
    secs.append([Vector((r * math.cos(a), y, r * math.sin(a))) for a in (2 * math.pi * i / 12 for i in range(12))])
grip = obj('Grip', loft(secs), leather)
# Wheel pommel.
secs = []
for k, (y, r) in enumerate([(0.052, 0.008), (0.056, 0.022), (0.07, 0.026), (0.084, 0.022), (0.088, 0.008)]):
    secs.append([Vector((r * math.cos(a), y, r * math.sin(a))) for a in (2 * math.pi * i / 16 for i in range(16))])
pommel = obj('Pommel', loft(secs), iron)
for o in (blade, guard, grip, pommel):
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.shade_smooth()
bpy.ops.object.select_all(action='SELECT'); bpy.context.view_layer.objects.active = blade
bpy.ops.object.join()
blade.name = 'OfficerSword'
# Blender is Z-up; the glTF exporter converts. Author in glTF axes by rotating: game Y = Blender Z.
blade.rotation_euler = (math.pi / 2, 0, 0); bpy.ops.object.transform_apply(rotation=True)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True)
zs = [v.co.z for v in blade.data.vertices]; print('length', round(max(zs) - min(zs), 3), 'faces', len(blade.data.polygons))
