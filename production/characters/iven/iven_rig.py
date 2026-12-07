"""Fit the shared skeleton to Iven, add coat bones, skin, fix weights, export assets/characters/iven.glb.
Blender coords: x = Iven's left, -y = forward, z = up. Run with `python3 -I iven_rig.py` (pip install bpy)."""
import bpy, math
from mathutils import Vector, kdtree
bpy.ops.wm.open_mainfile(filepath='/home/claude/models/iven_textured.blend')
ob = bpy.data.objects['Iven']; me = ob.data
J = {
 'body': ((0, 0, 0), (0, 0, 0.3), None),
 'hips': ((0, 0.0, 0.98), (0, 0, 1.12), 'body'),
 'spine': ((0, 0.0, 1.12), (0, 0, 1.28), 'hips'),
 'chest': ((0, 0.0, 1.28), (0, 0.0, 1.42), 'spine'),
 'upper_chest': ((0, 0.0, 1.42), (0, -0.02, 1.58), 'chest'),
 'neck': ((0, -0.02, 1.58), (0, -0.05, 1.72), 'upper_chest'),
 'head': ((0, -0.05, 1.72), (0, -0.08, 2.0), 'neck'),
}
for s, side in ((1, 'L'), (-1, 'R')):
    J.update({
     f'clavicle.{side}': ((s*0.05, -0.01, 1.52), (s*0.24, 0.0, 1.5), 'upper_chest'),
     f'upper_arm.{side}': ((s*0.24, 0.0, 1.5), (s*0.38, -0.01, 1.29), f'clavicle.{side}'),
     f'forearm.{side}': ((s*0.38, -0.01, 1.29), (s*0.515, -0.05, 1.06), f'upper_arm.{side}'),
     f'hand.{side}': ((s*0.515, -0.05, 1.06), (s*0.525, -0.06, 0.98), f'forearm.{side}'),
     f'fingers.{side}': ((s*0.525, -0.06, 0.98), (s*0.53, -0.07, 0.88), f'hand.{side}'),
     f'thumb.{side}': ((s*0.5, -0.09, 1.03), (s*0.51, -0.15, 0.96), f'hand.{side}'),
     f'thigh.{side}': ((s*0.11, 0, 0.98), (s*0.17, -0.01, 0.54), 'hips'),
     f'shin.{side}': ((s*0.17, -0.01, 0.54), (s*0.19, 0.02, 0.13), f'thigh.{side}'),
     f'foot.{side}': ((s*0.19, 0.02, 0.13), (s*0.2, -0.12, 0.05), f'shin.{side}'),
     f'toe.{side}': ((s*0.2, -0.12, 0.05), (s*0.2, -0.23, 0.03), f'foot.{side}'),
    })
# Coat skirt: four two-bone chains hanging from the hips (front/back, left/right).
COAT = {'FL': (0.13, -0.17), 'FR': (-0.13, -0.17), 'BL': (0.13, 0.17), 'BR': (-0.13, 0.17)}
for k, (x, y) in COAT.items():
    J[f'coat1.{k}'] = ((x, y, 0.95), (x*1.25, y*1.15, 0.62), 'hips')
    J[f'coat2.{k}'] = ((x*1.25, y*1.15, 0.62), (x*1.45, y*1.3, 0.3), f'coat1.{k}')
arm = bpy.data.armatures.new('IvenRig'); rig = bpy.data.objects.new('IvenRig', arm); bpy.context.collection.objects.link(rig)
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = rig; rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
for name in J:
    h, t, p = J[name]; eb = arm.edit_bones.new(name); eb.head = Vector(h); eb.tail = Vector(t)
    if p: eb.parent = arm.edit_bones[p]
bpy.ops.object.mode_set(mode='OBJECT')
arm.bones['body'].use_deform = False
for k in COAT:  # heat weighting would give the coat to the legs; coat weights are set below
    arm.bones[f'coat1.{k}'].use_deform = False; arm.bones[f'coat2.{k}'].use_deform = False
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); rig.select_set(True); bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
for k in COAT:
    arm.bones[f'coat1.{k}'].use_deform = True; arm.bones[f'coat2.{k}'].use_deform = True
G = ob.vertex_groups
for n in J:
    if n != 'body' and n not in G: G.new(name=n)
# Fill vertices heat weighting missed from their nearest weighted neighbour.
weighted = [v for v in me.vertices if v.groups]; kd = kdtree.KDTree(len(weighted))
for i, v in enumerate(weighted): kd.insert(v.co, i)
kd.balance()
for v in me.vertices:
    if v.groups: continue
    co, i, d = kd.find(v.co)
    for g in weighted[i].groups: G[g.group].add([v.index], g.weight, 'REPLACE')
def setw(v, ws):
    for g in list(v.groups): G[g.group].remove([v.index])
    tot = sum(ws.values()) or 1
    for n, w in ws.items():
        if w > 1e-4: G[n].add([v.index], w / tot, 'REPLACE')
def share(v, name):
    for g in v.groups:
        if G[g.group].name == name: return g.weight
    return 0
yoke = coat = 0
for v in me.vertices:
    x, y, z = v.co
    # The yoke and its hoops are rigid on the upper chest.
    if (z > 1.6 and abs(x) > 0.2) or (1.6 < z < 1.74 and y > 0.06):
        setw(v, {'upper_chest': 1}); yoke += 1; continue
    # The coat skirt between the hips and the hem, outside the boots.
    # Close to the body below the shoulders (lantern, strap, coat front) never follows the arms.
    if abs(x) < 0.31 and z < 1.3 and z >= 0.98:
        ws = {G[g.group].name: g.weight for g in v.groups if not any(k in G[g.group].name for k in ('arm', 'hand', 'finger', 'thumb', 'clavicle'))}
        setw(v, ws or {'chest': 1}); continue
    boot = math.hypot(abs(x) - 0.19, y + 0.02) < 0.11
    if (0.24 < z < 0.98 or (0.17 < z <= 0.24 and math.hypot(abs(x) - 0.19, y + 0.02) > 0.13)) and abs(x) < 0.4:
        h = (0.95 - z) / 0.65  # 0 at the waist, 1 at the hem
        z = max(z, 0.24)
        u = min(1, max(0, (z - 0.3) / 0.32))  # upper bone share
        leg = 0.25 * (1 - h) + 0.04 * h  # the coat still follows the thigh a little near the waist
        hip = max(0, 1 - h * 2.2) * 0.8
        coatw = 1 - leg
        ws = {'hips': hip}
        # Left and right halves blend across the centre seams so they never tear apart.
        wl = min(1, max(0, 0.5 + x / 0.16))
        for side, sw in (('L', wl), ('R', 1 - wl)):
            if sw < 1e-3: continue
            a = math.atan2(abs(x), -y)  # 0 = front centre, pi = back centre
            wf = 1 - min(1, max(0, (a - 0.6) / 1.9))
            ws[f'thigh.{side}'] = ws.get(f'thigh.{side}', 0) + leg * sw
            for k, w in ((f'F{side}', wf), (f'B{side}', 1 - wf)):
                ws[f'coat1.{k}'] = coatw * w * u * (1 - hip) * sw
                ws[f'coat2.{k}'] = coatw * w * (1 - u) * (1 - hip) * sw
        # Where the hem meets the boot tops, hand over gradually from the shin.
        side = 'L' if x >= 0 else 'R'
        if z < 0.34 and boot:
            k = max(0, (z - 0.24) / 0.10)
            ws = {n: w * k for n, w in ws.items()}
            ws[f'shin.{side}'] = ws.get(f'shin.{side}', 0) + (1 - k)
        setw(v, ws); coat += 1
# At most 4 influences, normalised.
for v in me.vertices:
    gs = sorted(((g.group, g.weight) for g in v.groups), key=lambda g: -g[1])
    for gi, _ in gs[4:]: G[gi].remove([v.index])
    tot = sum(w for _, w in gs[:4]) or 1
    for gi, w in gs[:4]: G[gi].add([v.index], w / tot, 'REPLACE')
print('yoke', yoke, 'coat', coat, 'unweighted', sum(1 for v in me.vertices if not v.groups))
img = bpy.data.images.load('/home/claude/models/iven_color.png')
mat = bpy.data.materials.new('IvenMat'); mat.use_nodes = True; N = mat.node_tree.nodes; L = mat.node_tree.links
bsdf = N['Principled BSDF']; tex = N.new('ShaderNodeTexImage'); tex.image = img; L.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
bsdf.inputs['Roughness'].default_value = 0.8; bsdf.inputs['Metallic'].default_value = 0.1
ob.data.materials.clear(); ob.data.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/models/iven_rigged.blend')
for pb in rig.pose.bones: pb.rotation_mode = 'QUATERNION'; pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
bpy.ops.export_scene.gltf(filepath='/home/claude/blackout-keep/assets/characters/iven.glb', export_format='GLB',
    export_skins=True, export_animations=False, export_image_format='JPEG', export_jpeg_quality=85,
    export_yup=True, export_apply=False, export_texcoords=True, export_normals=True, export_materials='EXPORT')
