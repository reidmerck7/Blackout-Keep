"""Zone 1 foe gear (0.48.3; Reid on 0.48.1: "enemy models for shields and weapons are also required").
Built in Blender (boards/bars/blocks policy: no Rodin): the Watchman's plank shield (iron rim, boss, rivets, arm
straps), his nicked arming sword and kettle helm; the Cinder Thrower's clay fire pot (rope sling, burning rag) and
belt knife. One glb, one node per piece, each in the frame foe-bodies.js mounts it in (glTF axes):
  w_shield: +z out of the face, origin on the back (SHIELD_MOUNT), forearm along x.
  w_sword / t_knife: blade along +z from the fist, guard at the fist.   w_helm: head frame, y up.
  t_pot: centred on the palm, y up.
Run: python3 -I foe_gear_build.py [out.glb]"""
import bpy, bmesh, math, random, sys, os
from mathutils import Vector
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../assets/props/foe-gear.glb')
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)

def mat(name, col, rough, metal, emit=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 4.0
    return m
M = dict(iron=mat('foe_iron', (0.075, 0.07, 0.062), 0.62, 0.85), rust=mat('foe_rust', (0.16, 0.075, 0.035), 0.88, 0.35),
         wood=mat('foe_wood', (0.07, 0.045, 0.026), 0.86, 0.0), wood2=mat('foe_wood_dark', (0.05, 0.032, 0.02), 0.9, 0.0),
         leather=mat('foe_leather', (0.07, 0.04, 0.025), 0.78, 0.0), clay=mat('foe_clay', (0.1, 0.05, 0.03), 0.92, 0.0),
         rope=mat('foe_rope', (0.17, 0.13, 0.08), 1.0, 0.0), ember=mat('foe_ember', (0.25, 0.06, 0.01), 0.6, 0.0, emit=(1.0, 0.32, 0.05)),
         steel=mat('foe_steel', (0.2, 0.19, 0.17), 0.45, 0.9))

def obj(name, bm, material):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    o.data.materials.append(M[material])
    for p in o.data.polygons: p.use_smooth = False
    return o
def join(name, parts):
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts: p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join(); o = bpy.context.active_object; o.name = name
    return o
def prism(poly, y0, y1, material, name='p'):
    """Extrude a polygon given in Blender (x, z) between y0 and y1."""
    bm = bmesh.new()
    a = [bm.verts.new((x, y0, z)) for x, z in poly]; b = [bm.verts.new((x, y1, z)) for x, z in poly]
    bm.faces.new(a); bm.faces.new(list(reversed(b)))
    n = len(poly)
    for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj(name, bm, material)
def lathe(profile, seg, material, name='l', cap=False):
    """profile: [(r, z)] revolved about Blender Z."""
    bm = bmesh.new(); rings = []
    for r, z in profile:
        rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z)) for i in range(seg)])
    for A, B in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((A[i], A[(i + 1) % seg], B[(i + 1) % seg], B[i]))
    if cap: bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj(name, bm, material)
def sphere(r, at, material, seg=8, squash=1.0):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(4, seg // 2), radius=r)
    for v in bm.verts: v.co.y *= squash; v.co += Vector(at)
    return obj('s', bm, material)
def box(size, at, material, rot=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]; v.co.y *= size[1]; v.co.z *= size[2]
        if rot: v.co.rotate(rot)
        v.co += Vector(at)
    return obj('b', bm, material)
def torus(R, r, at, material, axis='Y', seg=28, mseg=6, squash=1.0):
    bm = bmesh.new(); rings = []
    for i in range(seg):
        a = 2 * math.pi * i / seg; ring = []
        for j in range(mseg):
            b = 2 * math.pi * j / mseg
            p = Vector(((R + r * math.cos(b)) * math.cos(a), r * math.sin(b) * squash, (R + r * math.cos(b)) * math.sin(a)))
            if axis == 'Z': p = Vector((p.x, p.z, p.y))
            ring.append(bm.verts.new(p + Vector(at)))
        rings.append(ring)
    for i in range(seg):
        A, B = rings[i], rings[(i + 1) % seg]
        for j in range(mseg): bm.faces.new((A[j], A[(j + 1) % mseg], B[(j + 1) % mseg], B[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj('t', bm, material)

# Blender -> glTF: (x, y, z) -> (x, z, -y). So glTF +z (shield face, blade) is Blender -y; glTF y is Blender z.
# ---------- w_shield ----------
R = 0.29; parts = []
planks = 7; w = 2 * R / planks
for k in range(planks):
    x0, x1 = -R + k * w + 0.002, -R + (k + 1) * w - 0.002
    xs = [x0 + (x1 - x0) * i / 6 for i in range(7)]
    top = [(x, math.sqrt(max(R * R - x * x, 1e-4)) - 0.004) for x in xs]
    bot = [(x, -z) for x, z in reversed(top)]
    t = 0.02 + random.uniform(-0.002, 0.002)
    parts.append(prism(top + bot, -0.012, -0.012 - t, 'wood' if k % 2 else 'wood2'))
parts.append(torus(R, 0.012, (0, -0.03, 0), 'rust', squash=1.6))
parts.append(lathe([(0.0, 0.052), (0.035, 0.05), (0.06, 0.038), (0.072, 0.02), (0.075, 0.0), (0.098, 0.0), (0.098, -0.006), (0.0, -0.006)], 16, 'iron'))
parts[-1].rotation_euler = (math.pi / 2, 0, 0); parts[-1].location = (0, -0.034, 0)
for i in range(8):
    a = 2 * math.pi * i / 8 + 0.2
    parts.append(sphere(0.0085, (0.087 * math.cos(a), -0.041, 0.087 * math.sin(a)), 'iron', 6))
for i in range(18):
    a = 2 * math.pi * i / 18
    parts.append(sphere(0.007, (0.268 * math.cos(a), -0.035, 0.268 * math.sin(a)), 'iron', 6))
for z in (-0.16, 0.16):   # iron bands across the planks, front
    hw = math.sqrt(R * R - z * z) - 0.01
    parts.append(box((2 * hw, 0.004, 0.022), (0, -0.034, z), 'rust'))
parts.append(box((0.06, 0.02, 0.14), (0.12, 0.0, 0), 'leather'))      # forearm pad / strap (elbow side)
parts.append(box((0.04, 0.03, 0.12), (-0.12, 0.005, 0), 'leather'))   # hand grip
parts.append(box((0.3, 0.006, 0.03), (0.0, 0.004, 0.11), 'leather'))  # guige strap
sh = join('w_shield', parts)
# ---------- w_sword ----------
parts = []; bm = bmesh.new(); N = 14; L0, L1 = 0.085, 0.86; secs = []
nick = {4: 0.6, 7: -0.55, 10: 0.5}
for i in range(N + 1):
    u = i / N; y = -(L0 + (L1 - L0) * u)
    hw = 0.023 * (1 - 0.3 * u) if u < 0.86 else 0.023 * 0.74 * (1 - (u - 0.86) / 0.14) + 0.0008
    th = 0.0055 * (1 - 0.4 * u)
    l = hw * (1 - (0.45 if nick.get(i, 0) > 0 else 0)); r = hw * (1 - (0.45 if nick.get(i, 0) < 0 else 0))
    secs.append([bm.verts.new((-l, y, 0)), bm.verts.new((0, y, th)), bm.verts.new((r, y, 0)), bm.verts.new((0, y, -th))])
for A, B in zip(secs, secs[1:]):
    for j in range(4): bm.faces.new((A[j], A[(j + 1) % 4], B[(j + 1) % 4], B[j]))
bm.faces.new(list(reversed(secs[0])))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
parts.append(obj('blade', bm, 'steel'))
parts.append(box((0.19, 0.026, 0.024), (0, -0.07, 0), 'iron'))
for s in (-1, 1): parts.append(sphere(0.016, (s * 0.1, -0.07, 0), 'iron', 6))
g = lathe([(0.0, 0.0), (0.017, 0.0), (0.016, 0.14), (0.0, 0.14)], 8, 'leather'); g.rotation_euler = (-math.pi / 2, 0, 0); g.location = (0, -0.06, 0); parts.append(g)
for k in range(5): parts.append(torus(0.0175, 0.0028, (0, 0.0 + k * 0.025, 0), 'leather', axis='Z', seg=10, mseg=4))
parts.append(sphere(0.026, (0, 0.095, 0), 'iron', 8, squash=0.7))
sw = join('w_sword', parts)
# ---------- w_helm ----------
prof = [(0.0, 0.132)] + [(0.128 * math.sin(a), 0.13 * math.cos(a)) for a in [i * (math.pi / 2) / 9 for i in range(1, 10)]]
prof += [(0.134, -0.004), (0.2, -0.034), (0.206, -0.043), (0.198, -0.048), (0.13, -0.022), (0.122, -0.006)]
parts = [lathe(prof, 26, 'iron')]
parts.append(torus(0.129, 0.008, (0, 0, 0.005), 'rust', axis='Z', seg=26, mseg=5))
for i in range(12):
    a = 2 * math.pi * i / 12
    parts.append(sphere(0.0065, (0.136 * math.cos(a), 0.136 * math.sin(a), 0.012), 'iron', 6))
comb = box((0.012, 0.13, 0.018), (0, 0, 0.128), 'iron'); parts.append(comb)
he = join('w_helm', parts)
# ---------- t_pot ----------
prof = [(0.0, -0.07), (0.04, -0.068), (0.07, -0.045), (0.083, -0.01), (0.078, 0.03), (0.055, 0.058), (0.03, 0.07), (0.032, 0.085), (0.026, 0.087), (0.022, 0.07)]
parts = [lathe(prof, 16, 'clay', cap=True)]
parts.append(torus(0.034, 0.005, (0, 0, 0.062), 'rope', axis='Z', seg=14, mseg=4))
parts.append(torus(0.08, 0.0045, (0, 0, 0.005), 'rope', axis='Z', seg=18, mseg=4))
for a in (0.3, 0.3 + math.pi):
    sl = box((0.006, 0.006, 0.07), (0.06 * math.cos(a), 0.06 * math.sin(a), 0.04), 'rope'); parts.append(sl)
rag = lathe([(0.02, 0.08), (0.016, 0.1), (0.008, 0.125), (0.0, 0.135)], 8, 'ember'); parts.append(rag)
po = join('t_pot', parts)
# ---------- t_knife ----------
parts = []; bm = bmesh.new(); secs = []
for i in range(7):
    u = i / 6; y = -(0.05 + 0.17 * u); hw = 0.016 * (1 - u ** 1.6) + 0.0006
    secs.append([bm.verts.new((-hw * 0.4, y, 0)), bm.verts.new((0, y, 0.003)), bm.verts.new((hw, y, 0)), bm.verts.new((0, y, -0.003))])
for A, B in zip(secs, secs[1:]):
    for j in range(4): bm.faces.new((A[j], A[(j + 1) % 4], B[(j + 1) % 4], B[j]))
bm.faces.new(list(reversed(secs[0])))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
parts.append(obj('kb', bm, 'steel'))
parts.append(box((0.05, 0.012, 0.016), (0, -0.045, 0), 'iron'))
g = lathe([(0.0, 0.0), (0.014, 0.0), (0.013, 0.11), (0.0, 0.11)], 8, 'wood2'); g.rotation_euler = (-math.pi / 2, 0, 0); g.location = (0, -0.04, 0); parts.append(g)
kn = join('t_knife', parts)

for o in (sh, sw, he, po, kn):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    o.location = (0, 0, 0)
tris = sum(len(p.vertices) - 2 for o in (sh, sw, he, po, kn) for p in o.data.polygons)
os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=False, export_yup=True, export_apply=True)
print('foe gear:', OUT, tris, 'tris', os.path.getsize(OUT), 'bytes')
