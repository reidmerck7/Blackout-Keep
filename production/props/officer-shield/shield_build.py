"""The officer's shield: Rodin (Hyper3D) generation from Astra's concept (option B, round with a boss),
made game-ready. Source: base_basic_pbr.glb from Reid's Rodin export (project files zip 27f55ce0-...;
not in the repo). Rodin's model is normalised to 1.9 tall: face toward glTF +z, on the back an arm pad
(the forearm strap) at +x and the hand grip at -x, with the slung strap (guige) below.
Steps: scale to DIAMETER metres, put the origin on the back where the forearm lies (on the line from the
pad to the grip, at the pad's surface), decimate, shrink the textures, export glb in the game's shield frame:
+z out of the face, +y up, the forearm along x (elbow at +x, hand at -x). officer-shield.js mounts it.
Run: python3 -I shield_build.py SOURCE.glb [out.glb]"""
import bpy, sys, os
SRC = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../assets/props/officer-shield.glb')
DIAMETER = 0.62   # metres (Astra brief: about 60 cm)
TRIS = 12000
TEX = 1024
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
ob = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
bpy.context.view_layer.objects.active = ob
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
me = ob.data
# Blender (x, y, z) is glTF (x, -z, y): the face is toward Blender -y, the back toward +y.
xs = [v.co.x for v in me.vertices]; zs = [v.co.z for v in me.vertices]
cx, cz = (min(xs) + max(xs)) / 2, (min(zs) + max(zs)) / 2
R = (max(xs) - min(xs)) / 2
# The arm pad and the grip: the parts standing furthest out of the back, left and right of the boss.
def back_of(x0, x1):
    pts = [v.co for v in me.vertices if x0 < v.co.x - cx < x1 and abs(v.co.z - cz) < 0.35 * R]
    return max(p.y for p in pts)
pad, grip = back_of(0.2 * R, 0.5 * R), back_of(-0.5 * R, -0.2 * R)
s = DIAMETER / (2 * R)
origin = (cx, max(pad, grip), cz)
print('radius', R, 'pad back', pad, 'grip back', grip, 'scale', s)
for v in me.vertices:
    v.co = ((v.co.x - origin[0]) * s, (v.co.y - origin[1]) * s, (v.co.z - origin[2]) * s)
dec = ob.modifiers.new('dec', 'DECIMATE'); dec.ratio = TRIS / len(me.polygons)
bpy.ops.object.modifier_apply(modifier='dec')
print('tris', sum(len(p.vertices) - 2 for p in ob.data.polygons))
for img in bpy.data.images:
    if img.size[0] > TEX: img.scale(TEX, TEX)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_image_format='JPEG',
                          export_jpeg_quality=88, export_yup=True)
print('wrote', OUT, os.path.getsize(OUT))
