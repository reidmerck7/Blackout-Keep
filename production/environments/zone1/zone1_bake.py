"""Zone 1 light bake + export (0.48.0), one room at a time: python3 -I zone1_bake.py <room> [samples]

Opens /home/claude/models/zone1_r<N>.blend (zone1_build.py), lays out lightmap islands from the kit tags
(every panel and cut stone carries planar lm_u/lm_v, like the chapel), bakes in Cycles and writes
assets/zone1/r<N>.glb (one mesh per material, UV0 tiling, UV1 lightmap) and assets/zone1/r<N>-light.webp:
RGB = all light from the room's fixed fixtures (sconces, campfire braziers; direct + bounce, sRGB / LIGHT_SCALE),
A = grime (crevice occlusion, damp rising from each floor). The torch and a few flickering lights stay live.
Room 3 also gets moonlight through the tower's oculus."""
import bpy, math, json, os, sys
import numpy as np
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__))
ROOM = int(sys.argv[1]); SAMPLES = int(sys.argv[2]) if len(sys.argv) > 2 else 40
OUT = os.path.normpath(os.path.join(HERE, "..", "..", "..", "assets", "zone1")); os.makedirs(OUT, exist_ok=True)
A = json.load(open(os.path.join(HERE, "zone1-art.json")))
OY, OZ = 19.7, 3.42
LIGHT_SCALE = 4.0
B = lambda X, Y, Z: Vector((X, -(Y + OY), Z + OZ))
bpy.ops.wm.open_mainfile(filepath=f"/home/claude/models/zone1_r{ROOM}.blend")
objs = [o for o in bpy.data.objects if o.type == "MESH" and o.name.startswith(f"z{ROOM}_")]
for o in list(bpy.data.objects):
    if o not in objs: bpy.data.objects.remove(o)
bpy.ops.object.select_all(action="DESELECT")
for o in objs: o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.object.join()
ch = bpy.context.active_object; ch.name = f"z{ROOM}"; me = ch.data
area = sum(p.area for p in me.polygons)
RES = 2048 if area > 2200 else 1024
# Lightmap islands: each kit panel / stone face group is planar in metres; spread on a grid, scale by area, pack.
lm = me.uv_layers.new(name="lightmap")
NF, NL = len(me.polygons), len(me.loops)
kpid = np.zeros(NF, np.int32); me.attributes["kit_panel"].data.foreach_get("value", kpid)
lu, lv = np.zeros(NL, np.float32), np.zeros(NL, np.float32)
me.attributes["lm_u"].data.foreach_get("value", lu); me.attributes["lm_v"].data.foreach_get("value", lv)
ls = np.zeros(NF, np.int32); me.polygons.foreach_get("loop_start", ls)
lt = np.zeros(NF, np.int32); me.polygons.foreach_get("loop_total", lt)
lpoly = np.repeat(np.arange(NF), lt)
ids = kpid[lpoly]; uniq, inv = np.unique(ids, return_inverse=True)
# each island starts at its own minimum so the grid offsets keep them apart
mu = np.full(len(uniq), 1e9); mv = np.full(len(uniq), 1e9)
np.minimum.at(mu, inv, lu); np.minimum.at(mv, inv, lv)
gx, gy = inv % 256, inv // 256
uv = np.stack([lu - mu[inv] + 120.0 * gx, lv - mv[inv] + 120.0 * gy], -1).astype(np.float32)
lm.data.foreach_set("uv", uv.ravel())
me.uv_layers.active = lm
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.select_all(action="SELECT")
bpy.ops.uv.average_islands_scale()
bpy.ops.uv.pack_islands(rotate=True, margin=0.0015, margin_method="FRACTION", shape_method="AABB")
bpy.ops.object.mode_set(mode="OBJECT")
me = ch.data; lm = me.uv_layers["lightmap"]
print("room", ROOM, "faces", NF, "islands", len(uniq), "area %.0f m2" % area, "res", RES)

sc = bpy.context.scene
sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.use_denoising = False
sc.render.bake.margin = 3; sc.render.bake.target = "IMAGE_TEXTURES"
sc.cycles.max_bounces = 3; sc.cycles.diffuse_bounces = 3
lamps = []
for kind, X, Y, Z, nx, ny, room in A["fixtures"]:
    if room != ROOM: continue
    L = bpy.data.lights.new(kind, "POINT")
    L.energy = 90 if kind == "sconce" else 160; L.color = (1.0, 0.56, 0.24) if kind == "sconce" else (1.0, 0.5, 0.2)
    L.shadow_soft_size = 0.1 if kind == "sconce" else 0.3
    o = bpy.data.objects.new(kind, L); o.location = B(X, Y, Z); sc.collection.objects.link(o); lamps.append(o)
# lamps in the neighbouring rooms near shared doorways spill a little light through
for kind, X, Y, Z, nx, ny, room in A["fixtures"]:
    if room == ROOM: continue
    for op in A["openings"]:
        if ROOM in (op["side_rooms"] or []) and room in op["side_rooms"] and math.hypot(X - op["c"][0], Y - op["c"][1]) < 7 and abs(Z - op["c"][2]) < 4:
            L = bpy.data.lights.new("spill", "POINT"); L.energy = 90; L.color = (1.0, 0.56, 0.24)
            o = bpy.data.objects.new("spill", L); o.location = B(X, Y, Z); sc.collection.objects.link(o); lamps.append(o)
            break
world = bpy.data.worlds.new("w"); sc.world = world; world.use_nodes = True
bg = world.node_tree.nodes["Background"]; bg.inputs[0].default_value = (0.16, 0.2, 0.26, 1); bg.inputs[1].default_value = 0.0
if ROOM == A["spiral"]["room"]:
    M = bpy.data.lights.new("moon", "SUN"); M.energy = 2.0; M.color = (0.78, 0.86, 0.95); M.angle = math.radians(3)
    mo = bpy.data.objects.new("moon", M); sc.collection.objects.link(mo)
    mo.rotation_euler = Vector((0.25, 0.2, -1.0)).to_track_quat("-Z", "Y").to_euler()
    bg.inputs[1].default_value = 0.6
print("lamps", len(lamps))

def target(name):
    img = bpy.data.images.new(name, RES, RES, float_buffer=True, alpha=False)
    for m in me.materials:
        n = m.node_tree.nodes.new("ShaderNodeTexImage"); n.image = img
        u = m.node_tree.nodes.new("ShaderNodeUVMap"); u.uv_map = "lightmap"
        m.node_tree.links.new(u.outputs[0], n.inputs[0]); m.node_tree.nodes.active = n
    return img
def pixels(img): return np.array(img.pixels[:], dtype=np.float32).reshape(RES, RES, 4)[..., :3]
bpy.context.view_layer.objects.active = ch; ch.select_set(True)
sc.cycles.samples = SAMPLES
img = target("light"); bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, use_clear=True)
light = pixels(img)
sc.cycles.samples = 16; sc.world.light_settings.distance = 0.9
img = target("ao"); bpy.ops.object.bake(type="AO", use_clear=True); ao = pixels(img)[..., 0]
for m in me.materials:
    N, Lk = m.node_tree.nodes, m.node_tree.links
    out = [n for n in N if n.type == "OUTPUT_MATERIAL"][0]
    em = N.new("ShaderNodeEmission"); geo = N.new("ShaderNodeNewGeometry")
    Lk.new(geo.outputs["Position"], em.inputs["Color"]); Lk.new(em.outputs[0], out.inputs["Surface"])
sc.cycles.samples = 1
img = target("pos"); bpy.ops.object.bake(type="EMIT", use_clear=True); pos = pixels(img)
import cv2
light = cv2.bilateralFilter(light.astype(np.float32), 7, 0.08, 4)
covered = np.abs(pos).sum(-1) > 1e-4
# damp rising from the nearest floor below: height above the floor bands (plates and stairs, approximated by the
# plate under each texel; stairs fall back to a flat 1.2 m band)
Xp, Yp, Zp = pos[..., 0], -pos[..., 1] - OY, pos[..., 2] - OZ
floor = np.full(Xp.shape, -99.0, np.float32)
for room, Z, x0, x1, y0, y1 in A["plates"]:
    m_ = (Xp >= x0 - 0.5) & (Xp <= x1 + 0.5) & (Yp >= y0 - 0.5) & (Yp <= y1 + 0.5) & (Zp >= Z - 0.6) & (Zp > floor - 0.0)
    floor = np.where(m_ & (Z > floor) & (Zp >= Z - 0.6), Z, floor)
h = np.where(floor > -90, Zp - floor, 1.2)
rng = np.random.default_rng(ROOM)
noise = cv2.GaussianBlur(rng.random((RES, RES)).astype(np.float32), (0, 0), 2); noise = (noise - noise.mean()) / (noise.std() + 1e-6)
damp = np.exp(-np.clip(h, 0, 10) / 0.8) * (0.8 + 0.2 * noise)
soot = np.zeros_like(h)
for kind, X, Y, Z, nx, ny, room in A["fixtures"]:
    if room == ROOM and kind == "sconce":
        soot = np.maximum(soot, np.exp(-((Xp - X) ** 2 + (Yp - Y) ** 2) / 0.25 - np.clip(Zp - Z, -1, 3) ** 2 * 0.0 - np.clip(Z - Zp, 0, 9) * 4.0) * (Zp > Z - 0.1))
grime = (0.6 + 0.4 * ao ** 1.2) * (1 - 0.3 * damp) * (1 - 0.4 * soot)
grime = np.clip(grime, 0.25, 1.0); grime[~covered] = 1.0
enc = lambda x: np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(np.clip(x, 0, None), 1 / 2.4) - 0.055)
rgb = np.clip(enc(np.clip(light / LIGHT_SCALE, 0, 1)), 0, 1)
rgba = np.flipud(np.dstack([rgb, grime]))
from PIL import Image
Image.fromarray((rgba * 255 + 0.5).astype(np.uint8), "RGBA").save(f"{OUT}/r{ROOM}-light.webp", quality=88, method=6, alpha_quality=90)
print("light p5/50/95/99.5", np.percentile(light[covered], [5, 50, 95, 99.5]).round(3), "grime", np.percentile(grime[covered], [5, 50, 95]).round(3))
# export: one mesh per material, both UV sets, no materials (zone-model.js builds them from the kit)
for at in [a.name for a in me.attributes if a.name in ("lm_u", "lm_v", "kit_u", "kit_v", "kit_axis", "kit_panel")]:
    me.attributes.remove(me.attributes[at])
bpy.ops.object.select_all(action="DESELECT"); ch.select_set(True); bpy.context.view_layer.objects.active = ch
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.separate(type="MATERIAL"); bpy.ops.object.mode_set(mode="OBJECT")
for o in bpy.data.objects:
    if o.type == "MESH": o.name = f"z{ROOM}_" + o.data.materials[0].name
for o in list(bpy.data.objects):
    if o.type != "MESH": bpy.data.objects.remove(o)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=f"{OUT}/r{ROOM}.glb", export_format="GLB", use_selection=True, export_materials="NONE",
                          export_texcoords=True, export_normals=True, export_yup=True, export_apply=True, export_attributes=False)
# quantize positions/normals (KHR_mesh_quantization, native in three r160), keep UVs as floats: ~25% smaller
import subprocess, shutil
gp = shutil.which("gltfpack") or "/tmp/gp/node_modules/.bin/gltfpack"
if os.path.exists(gp) or shutil.which("gltfpack"):
    subprocess.run([gp, "-i", f"{OUT}/r{ROOM}.glb", "-o", f"{OUT}/r{ROOM}.q.glb", "-kn", "-kv", "-vtf"], check=False)
    if os.path.exists(f"{OUT}/r{ROOM}.q.glb"): os.replace(f"{OUT}/r{ROOM}.q.glb", f"{OUT}/r{ROOM}.glb")
print("exported", f"{OUT}/r{ROOM}.glb", os.path.getsize(f"{OUT}/r{ROOM}.glb") // 1024, "KB")
# list the room's files in the asset catalog (build.py embeds them; zone-model.js finds them by name)
cat_path = os.path.normpath(os.path.join(HERE, "..", "..", "..", "assets", "catalog.json"))
cat = json.load(open(cat_path))
cat[f"zone1-r{ROOM}.glb"] = f"assets/zone1/r{ROOM}.glb"; cat[f"zone1-r{ROOM}-light.webp"] = f"assets/zone1/r{ROOM}-light.webp"
json.dump(cat, open(cat_path, "w"), indent=2); open(cat_path, "a").write("\n")
