"""The Gaoler's own fitted rig (Gaoler rework, Reid chose it Dec 16; plan: project files enemy-revamp/gaoler-rework-plan.md).
rodin_body_build.py put him on the officer's skeleton with only the limb joints moved and soft inverse-distance
weights, so his shoulders, gut and thighs bent like rubber. This build:
- keeps every officer bone name (all the animation code runs unchanged) but fits the whole skeleton to his body:
  the limb joints from the mesh landmarks as before, and now the spine, neck and head along the middle of his trunk
  (his hunch and thick neck), the clavicles to his chest;
- weights by Blender's bone heat on a watertight voxel copy of the mesh, transferred back to the real mesh (Rodin's
  mesh isn't manifold, so heat can't run on it directly), limited to 4 bones a vertex;
- adds spring bones for what hangs off him (turnarounds: the long leather apron, the key ring at his right hip,
  the shackles at the belt): apron1/2 L and R, keys1/2, cuffs1/2, two-bone chains under the hips that the game
  swings with springChains (officer-model.js).
Run: python3 -I gaoler_rig_build.py RODIN.glb OUT.glb [tris]"""
import bpy, sys, os, numpy as np
from mathutils import Vector
SRC, OUT = sys.argv[1], sys.argv[2]
TRIS = int(sys.argv[3]) if len(sys.argv) > 3 else 22000
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../.."))
H = 1.91
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, "assets/characters/officer.glb"))
arm = [o for o in bpy.data.objects if o.type == "ARMATURE"][0]
for o in [o for o in bpy.data.objects if o.type == "MESH"]: bpy.data.objects.remove(o)
bpy.ops.import_scene.gltf(filepath=SRC)
body = [o for o in bpy.data.objects if o.type == "MESH"][0]
for o in [o for o in bpy.data.objects if o.type == "MESH" and o != body]: bpy.data.objects.remove(o)
bpy.context.view_layer.objects.active = body
bpy.ops.object.select_all(action="DESELECT"); body.select_set(True)
body.parent = None
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
V = np.array([v.co[:] for v in body.data.vertices])
lo, hi = V.min(0), V.max(0)
s = H / (hi[2] - lo[2])
off = Vector((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2]))
for v in body.data.vertices: v.co = (v.co + off) * s
tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
m = body.modifiers.new("dec", "DECIMATE"); m.ratio = min(1.0, TRIS / tris)
bpy.ops.object.modifier_apply(modifier="dec")
V = np.array([v.co[:] for v in body.data.vertices])
print("body", tris, "->", sum(len(p.vertices) - 2 for p in body.data.polygons), "tris; scale", round(s, 3))

def slab(z0, z1, side=None, xmax=None):
    q = V[(V[:, 2] > z0) & (V[:, 2] < z1)]
    if side: q = q[q[:, 0] * side > 0.02]
    if xmax is not None: q = q[np.abs(q[:, 0]) < xmax]
    return q
# ---- limb landmarks (as rodin_body_build.py) ----
L = {}
for side, sx in (("L", 1), ("R", -1)):
    S = V[V[:, 0] * sx > 0]
    tip = S[np.argmax(S[:, 0] * sx)]
    sh_z = 0.745 * H
    torso = slab(sh_z - 0.08, sh_z, sx)
    sh_x = np.percentile(torso[:, 0] * sx, 80) - 0.07
    shoulder = np.array([sh_x * sx, np.median(torso[:, 1]), sh_z - 0.02])
    d = tip - shoulder; Ld = np.linalg.norm(d); u = d / Ld
    hand = shoulder + u * (Ld - 0.19)
    def leg_c(z):
        q = slab(z - 0.04, z + 0.04, sx); q = q[np.abs(q[:, 0]) < 0.35]
        return np.array([np.median(q[:, 0]), np.median(q[:, 1]), z])
    knee = leg_c(0.288 * H); ankle = leg_c(0.052 * H)
    L[side] = dict(shoulder=shoulder, hand=hand, tip=tip, knee=knee, ankle=ankle)
for k in L["L"]:
    a, b = L["L"][k], L["R"][k]
    x, y, z = (abs(a[0]) + abs(b[0])) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2
    if k == "shoulder": x = max(abs(a[0]), abs(b[0]))
    L["L"][k] = np.array([x, y, z]); L["R"][k] = np.array([-x, y, z])
for sd, sx in (("L", 1), ("R", -1)):
    L[sd]["hip"] = np.array([sx * max(0.09, abs(L[sd]["knee"][0])), 0.0, 0.466 * H])
    L[sd]["knee"][1] = min(L[sd]["knee"][1], 0.0) * 0.3   # the apron hangs in front of the knee
    d = L[sd]["hand"] - L[sd]["shoulder"]
    # the elbow: a little behind the straight line (the arm hangs with a soft bend)
    L[sd]["elbow"] = L[sd]["shoulder"] + d * 0.52 + np.array([0, 0.035, 0])

# ---- trunk landmarks: the middle of his body front-to-back at each spine joint's height ----
def mid_y(z, xmax, band=0.03):
    q = slab(z - band, z + band, xmax=xmax)
    if len(q) < 20: return None
    return float((np.percentile(q[:, 1], 3) + np.percentile(q[:, 1], 97)) / 2)
def front_y(z, xmin, xmax, band=0.03):
    q = slab(z - band, z + band); q = q[(q[:, 0] > xmin) & (q[:, 0] < xmax)]
    return float(np.percentile(q[:, 1], 2)) if len(q) > 10 else None  # front is -y

bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
E = arm.data.edit_bones
spine_names = ["hips", "spine", "chest", "upper_chest", "neck", "head"]
BACK_DEPTH = {"hips": 0.12, "spine": 0.1, "chest": 0.11, "upper_chest": 0.11}  # m in front of the back surface (the officer's ratio)
trunk = {}
for n in spine_names:
    b = E[n]; z = b.head.z
    # The apron and gut push his front out, so the spine is measured from his back: a fixed depth inside it.
    if n in ("neck", "head"): y = mid_y(z, 0.12)
    else:
        q = slab(z - 0.03, z + 0.03, xmax=0.15)
        y = float(np.percentile(q[:, 1], 97)) - BACK_DEPTH[n] if len(q) > 20 else None
    trunk[n] = Vector((0.0, y if y is not None else b.head.y, z))
# The pelvis sits over the hip joints, not out at his back: halfway between the back-measured point and the thighs.
trunk["hips"].y = (trunk["hips"].y + 0.0) / 2
for i, n in enumerate(spine_names):
    b = E[n]
    tail_old = b.tail - b.head
    b.head = trunk[n]
    b.tail = trunk[spine_names[i + 1]] if i + 1 < len(spine_names) else trunk[n] + tail_old
print("trunk", {n: [round(x, 3) for x in trunk[n]] for n in spine_names})

def move_chain(names, new_heads, last_tail):
    for i, n in enumerate(names):
        b = E[n]
        b.head = Vector(new_heads[i]); b.tail = Vector(new_heads[i + 1] if i + 1 < len(names) else last_tail)
for side in ("L", "R"):
    P = L[side]
    clav = E["clavicle." + side]
    clav.head = Vector((clav.head.x, trunk["upper_chest"].y, clav.head.z)); clav.tail = Vector(P["shoulder"])
    hand_old = E["hand." + side].head.copy()
    move_chain(["upper_arm." + side, "forearm." + side, "hand." + side], [P["shoulder"], P["elbow"], P["hand"]], P["hand"] + (P["tip"] - P["hand"]) * 0.35)
    dh = E["hand." + side].head - hand_old
    for b in E:
        if b.parent and b.name != "hand." + side and any(b.name.startswith(k) and b.name.endswith("." + side) for k in ("fingers", "index", "middle", "ring", "pinky", "thumb")):
            b.head += dh; b.tail += dh
    foot = E["foot." + side]; toe = E["toe." + side]
    ft = Vector(P["ankle"]) + (foot.tail - foot.head); tt = ft + (toe.tail - toe.head)
    move_chain(["thigh." + side, "shin." + side], [P["hip"], P["knee"]], P["ankle"])
    foot.head = Vector(P["ankle"]); foot.tail = ft; toe.head = ft; toe.tail = tt

# ---- spring bones (two-bone chains under the hips) ----
belt = 0.535 * H
def chain(name, x, z0, z1, z2, inset=0.03):
    ys = [front_y(z, x - 0.07, x + 0.07) for z in (z0, z1, z2)]
    ys = [(y if y is not None else -0.15) + inset for y in ys]
    a = E.new(name + "1"); a.head = Vector((x, ys[0], z0)); a.tail = Vector((x, ys[1], z1)); a.parent = E["hips"]
    b = E.new(name + "2"); b.head = a.tail.copy(); b.tail = Vector((x, ys[2], z2)); b.parent = a; b.use_connect = True
    return a, b
chain("apronL", 0.11, belt - 0.04, 0.38 * H, 0.24 * H)
chain("apronR", -0.11, belt - 0.04, 0.38 * H, 0.24 * H)
chain("keys", -0.21, belt - 0.02, belt - 0.11, belt - 0.2, inset=0.02)
chain("cuffs", 0.05, belt - 0.02, belt - 0.09, belt - 0.17, inset=0.015)
for b in E:
    b.use_deform = not any(b.name.startswith(k) for k in ("index", "middle", "ring", "pinky", "thumb1", "thumb2", "thumb3"))
bpy.ops.object.mode_set(mode="OBJECT")

# ---- weights: bone heat on a watertight voxel copy, transferred back ----
proxy = body.copy(); proxy.data = body.data.copy(); bpy.context.collection.objects.link(proxy)
proxy.name = "proxy"
for mm in list(proxy.modifiers): proxy.modifiers.remove(mm)
rm = proxy.modifiers.new("remesh", "REMESH"); rm.mode = "VOXEL"; rm.voxel_size = 0.018
bpy.context.view_layer.objects.active = proxy
bpy.ops.object.select_all(action="DESELECT"); proxy.select_set(True)
bpy.ops.object.modifier_apply(modifier="remesh")
print("proxy", len(proxy.data.vertices), "verts")
bpy.ops.object.select_all(action="DESELECT"); proxy.select_set(True); arm.select_set(True)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.parent_set(type="ARMATURE_AUTO")
missing = [g.name for g in proxy.vertex_groups]
print("heat groups", len(missing))
# transfer
for g in proxy.vertex_groups: body.vertex_groups.new(name=g.name)
dt = body.modifiers.new("xfer", "DATA_TRANSFER"); dt.object = proxy
dt.use_vert_data = True; dt.data_types_verts = {"VGROUP_WEIGHTS"}; dt.vert_mapping = "POLYINTERP_NEAREST"
dt.layers_vgroup_select_src = "ALL"; dt.layers_vgroup_select_dst = "NAME"
bpy.context.view_layer.objects.active = body
bpy.ops.object.select_all(action="DESELECT"); body.select_set(True)
bpy.ops.object.modifier_apply(modifier="xfer")
bpy.ops.object.vertex_group_limit_total(group_select_mode="ALL", limit=4)
bpy.ops.object.vertex_group_normalize_all(lock_active=False)
# vertices heat left empty (deep folds): nearest bone segment
groups = {g.index: g.name for g in body.vertex_groups}
empty = [v.index for v in body.data.vertices if not any(g.weight > 1e-3 for g in v.groups)]
if empty:
    segs = [(b.name, np.array(b.head_local[:]), np.array(b.tail_local[:])) for b in arm.data.bones if b.use_deform]
    P = V[empty]
    def sd(a, b):
        ab = b - a; t = np.clip(((P - a) @ ab) / max(ab @ ab, 1e-9), 0, 1)
        return np.linalg.norm(P - (a + t[:, None] * ab), axis=1)
    D = np.stack([sd(a, b) for _, a, b in segs], 1); j = D.argmin(1)
    for i, vi in enumerate(empty): body.vertex_groups[segs[j[i]][0]].add([vi], 1.0, "REPLACE")
print("unweighted fixed", len(empty))
bpy.data.objects.remove(proxy)
body.parent = arm
mod = body.modifiers.new("arm", "ARMATURE"); mod.object = arm
body.name = "FoeBody"
for img in bpy.data.images:
    if img.size[0] > 1024: img.scale(1024, 1024)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_skins=True, export_animations=False,
                          export_image_format="JPEG", export_jpeg_quality=85)
print("wrote", OUT, os.path.getsize(OUT))
