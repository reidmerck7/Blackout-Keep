"""Layer 5 (light): bake the chapel's bounce light and grime into one lightmap, then export.

Reads /home/claude/models/chapel_kit.blend (from chapel_build.py). Writes:
  assets/chapel/chapel.glb        the shell, one mesh per material, UV0 = world-scale tiling, UV1 = lightmap
  assets/chapel/chapel-light.png  RGB = baked indirect light (sRGB-encoded, / LIGHT_SCALE), A = grime (albedo x)
The game keeps its live torch and sconce lights for direct light and shadows; the bake supplies what the
browser can't compute: light bouncing off the walls and floor, the darkness in corners and under the
arches, and the damp and soot that collect low on the walls and under the window.
Run: python3 -I chapel_bake.py"""
import bpy, math, numpy as np, json
from mathutils import Vector

RES = 2048  # 0.30.0: 1024 -> 2048, the cut stones add thousands of small islands
LIGHT_SCALE = 4.0
OUT = "/home/claude/blackout-keep/assets/chapel"
G = lambda x, y, z: Vector((x, -z, y))
bpy.ops.wm.open_mainfile(filepath="/home/claude/models/chapel_kit.blend")
objs = [o for o in bpy.data.objects if o.type == "MESH"]
bpy.ops.object.select_all(action="DESELECT")
for o in objs: o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.object.join()
ch = bpy.context.active_object; ch.name = "chapel"; me = ch.data
# Lightmap UVs: islands scaled by area, packed with a margin.
lm = me.uv_layers.new(name="lightmap"); me.uv_layers.active = lm
# Stone-kit panels (displaced walls and floor) get planar islands from their lm_u/lm_v tags; smart projection
# would shatter their relief into thousands of islands. Everything else is smart-projected as before.
NF = len(me.polygons)
kax, kpid = np.zeros(NF, np.int32), np.zeros(NF, np.int32)
if me.attributes.get("kit_axis"):
    me.attributes["kit_axis"].data.foreach_get("value", kax); me.attributes["kit_panel"].data.foreach_get("value", kpid)
for p in me.polygons: p.select = bool(kax[p.index] == 0)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.003, area_weight=1.0, scale_to_bounds=True)
bpy.ops.object.mode_set(mode="OBJECT")
if kax.any():
    me = ch.data; lm = me.uv_layers["lightmap"]  # edit mode rebuilt the layer
    NL = len(me.loops)
    lu, lv, uv = np.zeros(NL, np.float32), np.zeros(NL, np.float32), np.zeros(NL * 2, np.float32)
    me.attributes["lm_u"].data.foreach_get("value", lu); me.attributes["lm_v"].data.foreach_get("value", lv)
    lm.data.foreach_get("uv", uv); uv = uv.reshape(-1, 2)
    for p in me.polygons:
        if kax[p.index]:
            k = kpid[p.index]  # islands apart on a grid (0.30.0: thousands of cut-stone faces; keeps float precision)
            for li in p.loop_indices: uv[li] = (lu[li] + 40.0 * (k % 128), lv[li] + 40.0 * (k // 128))
    lm.data.foreach_set("uv", uv.ravel())
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, margin=0.0015, margin_method="FRACTION", shape_method="AABB")  # 0.30.0: 3 px gaps; fills ~43% (was ~10-15%)
    bpy.ops.object.mode_set(mode="OBJECT")
me = ch.data; lm = me.uv_layers["lightmap"]

sc = bpy.context.scene
sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.use_denoising = False
sc.render.bake.margin = 3; sc.render.bake.target = "IMAGE_TEXTURES"
# Lights as in src/world/chapel-lighting.js: six sconces on the ring wall and the moon through the oculus (0.23.0).
RZ = -5.6
SCONCES = [(math.cos(math.radians(d)) * 13.1, RZ - math.sin(math.radians(d)) * 13.1) for d in (30, 65, 115, 150, 210, 330)]
lamps = []
for x, z in SCONCES:
        L = bpy.data.lights.new("sconce", "POINT"); L.energy = 260; L.color = (1.0, 0.58, 0.24); L.shadow_soft_size = 0.12
        o = bpy.data.objects.new("sconce", L); o.location = G(x, 2.75, z); sc.collection.objects.link(o); lamps.append(o)
M = bpy.data.lights.new("moon", "SUN"); M.energy = 2.2; M.color = (0.78, 0.86, 0.95); M.angle = math.radians(3)
mo = bpy.data.objects.new("moon", M); sc.collection.objects.link(mo); lamps.append(mo)
mo.rotation_euler = G(2.5, -10, 4.5).to_track_quat("-Z", "Y").to_euler()
world = bpy.data.worlds.new("w"); sc.world = world; world.use_nodes = True
bg = world.node_tree.nodes["Background"]; bg.inputs[0].default_value = (0.16, 0.2, 0.26, 1); bg.inputs[1].default_value = 1.0

def target(name, float_buffer=True):
    img = bpy.data.images.new(name, RES, RES, float_buffer=float_buffer, alpha=False)
    for m in me.materials:
        n = m.node_tree.nodes.new("ShaderNodeTexImage"); n.image = img
        u = m.node_tree.nodes.new("ShaderNodeUVMap"); u.uv_map = "lightmap"
        m.node_tree.links.new(u.outputs[0], n.inputs[0]); m.node_tree.nodes.active = n
    return img
def pixels(img):
    a = np.array(img.pixels[:], dtype=np.float32).reshape(RES, RES, 4)
    return a[..., :3]
bpy.context.view_layer.objects.active = ch; ch.select_set(True)

# Bounce from the lamps and moon (direct light stays live in the game).
sc.cycles.samples = 32
bg.inputs[1].default_value = 0.0
img = target("bounce")
bpy.ops.object.bake(type="DIFFUSE", pass_filter={"INDIRECT"}, use_clear=True)
bounce = pixels(img)
# Candles: static, so their whole light (direct and bounce) is baked; only a little live light flickers.
props = json.load(open(f"{OUT}/chapel-props.json"))
for o in lamps: o.hide_render = True
candle_lamps = []
for c in props["clusters"]:
    L = bpy.data.lights.new("candles", "POINT"); L.energy = 18; L.color = (1.0, 0.66, 0.32); L.shadow_soft_size = 0.2
    o = bpy.data.objects.new("candles", L); o.location = G(*c); sc.collection.objects.link(o); candle_lamps.append(o)
img = target("candles")
bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, use_clear=True)
candle_light = pixels(img)
for o in candle_lamps: o.hide_render = True
# Night sky entering through the window and the stair opening, with its own bounce.
bg.inputs[1].default_value = 1.0
img = target("sky")
bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, use_clear=True)
sky = pixels(img)
# Occlusion for the grime.
sc.cycles.samples = 24
sc.world.light_settings.distance = 0.9
img = target("ao")
bpy.ops.object.bake(type="AO", use_clear=True)
ao = pixels(img)[..., 0]
# World position per texel (for damp low on the walls and under the window).
for m in me.materials:
    N, Lk = m.node_tree.nodes, m.node_tree.links
    out = [n for n in N if n.type == "OUTPUT_MATERIAL"][0]
    em = N.new("ShaderNodeEmission"); geo = N.new("ShaderNodeNewGeometry")
    Lk.new(geo.outputs["Position"], em.inputs["Color"]); Lk.new(em.outputs[0], out.inputs["Surface"])
sc.cycles.samples = 1
img = target("pos")
bpy.ops.object.bake(type="EMIT", use_clear=True)
pos = pixels(img)

# Denoise the light gently (bake noise at these sample counts), keep the AO crisp.
import cv2
light = bounce + sky + candle_light
light = cv2.bilateralFilter(light.astype(np.float32), 7, 0.08, 4)
covered = (np.abs(pos).sum(-1) > 1e-4)
# Grime: corners and crevices, damp rising from the floor line, runs under the window.
gx, gy, gz = pos[..., 0], pos[..., 2], -pos[..., 1]   # back to game coords
floor_line = np.clip((gz - 8 + 0.24) * (0.19 / 0.48), 0, 3.42)
h = np.clip(gy - floor_line, 0, 10)
rng = np.random.default_rng(3)
noise = cv2.GaussianBlur(rng.random((RES, RES)).astype(np.float32), (0, 0), 2)
noise = (noise - noise.mean()) / (noise.std() + 1e-6)
damp = np.exp(-h / 0.7) * (0.8 + 0.2 * noise)
# Rain through the oculus: a stain on the floor under it and runs down the dome from its broken rim.
rr = np.hypot(gx, gz - RZ)
streak = np.exp(-((rr - 2.4) ** 2) / 4.0) * (gy < 0.05) + np.clip((gy - 10.5) / 4.0, 0, 1) * (rr < 7.1) * (0.6 + 0.4 * noise)
soot = np.exp(-((gy - 3.6) ** 2) / 0.8) * np.exp(-np.minimum.reduce([np.hypot(gx - x, gz - z) for x, z in SCONCES]) ** 2 / 0.3) * (rr > 12.8)
grime = (0.62 + 0.38 * ao ** 1.2) * (1 - 0.3 * damp) * (1 - 0.25 * streak) * (1 - 0.35 * soot)
grime = np.clip(grime, 0.25, 1.0)
grime[~covered] = 1.0
enc = lambda x: np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(np.clip(x, 0, None), 1 / 2.4) - 0.055)
rgb = np.clip(enc(np.clip(light / LIGHT_SCALE, 0, 1)), 0, 1)
rgba = np.dstack([rgb, grime])
rgba = np.flipud(rgba)  # Blender's pixel rows run bottom-up
cv2.imwrite(f"{OUT}/chapel-light.png", cv2.cvtColor((rgba * 255 + 0.5).astype(np.uint8), cv2.COLOR_RGBA2BGRA))
print("light percentiles", np.percentile(light[covered], [5, 50, 95, 99.5]).round(3), "grime", np.percentile(grime[covered], [5, 50, 95]).round(3))

# Export: one mesh per material, no materials (the game builds them from the kit textures).
bpy.ops.object.select_all(action="DESELECT"); ch.select_set(True); bpy.context.view_layer.objects.active = ch
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.separate(type="MATERIAL"); bpy.ops.object.mode_set(mode="OBJECT")
for o in bpy.data.objects:
    if o.type == "MESH": o.name = "chapel_" + o.data.materials[0].name
for o in list(bpy.data.objects):
    if o.type != "MESH": bpy.data.objects.remove(o)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=f"{OUT}/chapel.glb", export_format="GLB", use_selection=True, export_materials="NONE",
                          export_texcoords=True, export_normals=True, export_yup=True, export_apply=True)
json.dump({"lightScale": LIGHT_SCALE}, open(f"{OUT}/chapel-light.json", "w"))
print("exported")
