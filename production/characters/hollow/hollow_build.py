"""The hollowed old watch (0.47.0): the Watchman and the Cinder Thrower are the officer's own body, rotted.
Reads assets/characters/officer.glb, decimates the skinned mesh to ~TRIS triangles (weights kept), greys and
rots the colour map (desaturated, sunken, grime), halves the maps to 1K, writes assets/characters/hollow.glb.
Run: python3 -I production/characters/hollow/hollow_build.py   (Blender 5 as the bpy module)"""
import bpy, os, sys, numpy as np
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../.."))
SRC = os.path.join(ROOT, "assets/characters/officer.glb")
OUT = os.path.join(ROOT, "assets/characters/hollow.glb")
TRIS = 16000
TINT = np.array([0.66, 0.66, 0.6])  # grey-green rot
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
meshes = [o for o in bpy.data.objects if o.type == "MESH"]
for o in meshes:
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
    m = o.modifiers.new("dec", "DECIMATE")
    m.ratio = min(1.0, TRIS / max(1, tris))
    bpy.context.view_layer.objects.active = o
    # keep the armature modifier last
    bpy.ops.object.modifier_move_to_index(modifier="dec", index=0)
    bpy.ops.object.modifier_apply(modifier="dec")
    print("mesh %s: %d -> %d tris" % (o.name, tris, sum(len(p.vertices) - 2 for p in o.data.polygons)))
rng = np.random.default_rng(7)
for img in bpy.data.images:
    if not img.size[0]:
        continue
    w, h = img.size
    name = img.name.lower()
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    is_color = not any(k in name for k in ("normal", "metal", "rough", "mr", "orm"))
    if is_color:
        rgb = px[..., :3]
        lum = rgb @ np.array([0.3, 0.59, 0.11])
        grey = lum[..., None] * TINT
        rgb = rgb * 0.3 + grey * 0.7
        # blotchy grime: low-frequency noise darkening
        n = rng.random((h // 64 + 2, w // 64 + 2)).astype(np.float32)
        n = np.kron(n, np.ones((64, 64), dtype=np.float32))[:h, :w]
        rgb *= (0.8 + 0.22 * n)[..., None]
        px[..., :3] = np.clip(rgb, 0, 1)
    img.pixels[:] = px.ravel()
    if w > 1024:
        img.scale(1024, 1024 * h // w)
    img.pack()
    print("image", img.name, "colour" if is_color else "data", img.size[:])
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_skins=True, export_animations=False,
                          export_image_format="JPEG", export_jpeg_quality=85)
print("wrote", OUT, os.path.getsize(OUT) // 1024, "KB")
