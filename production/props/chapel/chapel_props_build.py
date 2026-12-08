"""Chapel hero props from Rodin (Hyper3D API, tier Gen-2.5-Low, image-to-3D from Astra's four-view sheets).
Sources: project files props-rodin/<name>.glb (not in the repo). Each is decimated to a game budget, scaled
to its size in the room, set on its base (origin at the bottom centre, front toward +z in game space),
textures shrunk, and exported to assets/props/chapel/<name>.glb.
Run: python3 -I chapel_props_build.py SOURCE_DIR [OUT_DIR]"""
import bpy, sys, os
from mathutils import Vector
SRC = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../assets/props/chapel')
# name: (triangles, texture px, target size in metres (width x, height y, depth z); None keeps it uniform)
PROPS = {
    # Squat fit over the baked altar block (1.7 x 1.0 x 0.7) so the baked candles stay on its top.
    'altar': (9000, 1024, (1.9, 1.02, 1.36)),
    # Narrower than Astra's wide bowl so it sits beside the altar steps; rim at about 0.9 m.
    'brazier': (6000, 512, (1.0, 0.92, 1.0)),
    'statue': (16000, 1024, (None, 2.1, None)),
    'double_door': (9000, 1024, (None, 3.5, None)),
}
os.makedirs(OUT, exist_ok=True)
for name, (tris, tex, size) in PROPS.items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, name + '.glb'))
    ob = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    me = ob.data
    lo = Vector([min(v.co[i] for v in me.vertices) for i in range(3)])
    hi = Vector([max(v.co[i] for v in me.vertices) for i in range(3)])
    dim = hi - lo
    # Blender axes: x = game x, z = game y (up), -y = game z (front).
    u = size[1] / dim.z
    sx = size[0] / dim.x if size[0] else u
    sz = size[2] / dim.y if size[2] else u
    c = (lo + hi) / 2
    for v in me.vertices:
        v.co = Vector(((v.co.x - c.x) * sx, (v.co.y - c.y) * sz, (v.co.z - lo.z) * u))
    dec = ob.modifiers.new('dec', 'DECIMATE'); dec.ratio = tris / len(me.polygons)
    bpy.ops.object.modifier_apply(modifier='dec')
    for img in bpy.data.images:
        if img.size[0] > tex: img.scale(tex, tex)
    ob.name = name
    path = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_image_format='JPEG',
                              export_jpeg_quality=85, export_yup=True)
    print(name, 'tris', sum(len(p.vertices) - 2 for p in ob.data.polygons), 'size', round(dim.x * sx, 2), round(dim.z * u, 2), round(dim.y * sz, 2), os.path.getsize(path) // 1024, 'KB')
