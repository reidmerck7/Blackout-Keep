"""The officer's sword: Rodin (Hyper3D) generation from Astra's concept, made game-ready.
Source: base_basic_pbr.glb from Reid's Rodin export (project files zip 920d0a5e-...; not in the repo).
Steps: lengthen the blade (Rodin's came out short and broad, like a big dagger) and the grip (room for
two gauntleted hands), decimate, scale to OVERALL metres, put the origin at the sword hand, shrink the
textures, export glb in the game's sword frame: origin at the sword hand's grip, -y toward the tip,
guard along x, blade flat facing z (officer-model.js turns it edge-down).
Run: python3 -I sword_build.py SOURCE.glb [out.glb]"""
import bpy, bmesh, sys, os
SRC = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../assets/characters/officer-sword.glb')
BLADE_STRETCH, GRIP_STRETCH = 1.3, 1.2
OVERALL = 1.25          # metres, pommel cap to point
TRIS = 14000
TEX = 1024
# Rodin units (its model is normalised to 1.9 tall): blade 0-1.2, guard 1.2-1.4, grip 1.4-1.7, pommel above.
GUARD_BASE, GRIP_LO, GRIP_HI = 1.2, 1.40, 1.70
HAND_ABOVE_GUARD = 0.055  # metres from the top of the guard block to the sword hand's grip centre

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
ob = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
bpy.context.view_layer.objects.active = ob
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
me = ob.data
# Blender z is glTF y (up the sword).
zs = [v.co.z for v in me.vertices]; z0 = min(zs)
def remap(z):
    z -= z0
    if z < GUARD_BASE: return GUARD_BASE - (GUARD_BASE - z) * BLADE_STRETCH
    if z < GRIP_LO: return z
    if z < GRIP_HI: return GRIP_LO + (z - GRIP_LO) * GRIP_STRETCH
    return z + (GRIP_HI - GRIP_LO) * (GRIP_STRETCH - 1)
for v in me.vertices: v.co.z = remap(v.co.z)
# Guard top: where the wide guard block ends and the narrow grip starts.
bm = bmesh.new(); bm.from_mesh(me)
lo, hi = min(v.co.z for v in bm.verts), max(v.co.z for v in bm.verts)
guard_top = max(v.co.z for v in bm.verts if v.co.z < GRIP_LO + 0.02 and abs(v.co.y) > 0.06 or (v.co.z < GRIP_LO and abs(v.co.x) > 0.06))
bm.free()
s = OVERALL / (hi - lo)
hand = guard_top * s + HAND_ABOVE_GUARD
# Rodin has the guard along glTF z; the game wants it along x: quarter turn about the sword's axis.
for v in me.vertices: v.co = (-v.co.y * s, v.co.x * s, v.co.z * s - hand)
print('scale', s, 'guard top', guard_top * s - hand, 'tip', lo * s - hand, 'pommel', hi * s - hand)
dec = ob.modifiers.new('dec', 'DECIMATE'); dec.ratio = TRIS / len(me.polygons)
bpy.ops.object.modifier_apply(modifier='dec')
print('tris', sum(len(p.vertices) - 2 for p in ob.data.polygons))
for img in bpy.data.images:
    if img.size[0] > TEX: img.scale(TEX, TEX)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_image_format='JPEG',
                          export_jpeg_quality=88, export_yup=True)
print('wrote', OUT, os.path.getsize(OUT))
