"""Stone kit (0.21.0): reusable pieces for the dungeon, built in Blender from the same CC0 texture sets the
game draws with, so geometry and texture agree stone for stone.

displaced_panel(): a wall or floor face as a dense grid, pushed out by the texture set's own height map
(production/environments/kit/disp/<name>-disp.png) in the same world-space UVs the texture uses, then
decimated. Stones stand proud of the mortar, edges and corners stop being ruler-straight, and torchlight
rakes across real relief. Each panel carries its own planar lightmap island (face attribute "planar_lm").

Coordinates are game space (x, y up, z); G() converts to Blender's (x, -z, y) like chapel_build.py."""
import bpy, bmesh, numpy as np, os
from mathutils import Vector
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
G = lambda x, y, z: Vector((x, -z, y))
_DISP = {}
def disp_map(name):
    if name not in _DISP:
        _DISP[name] = np.asarray(Image.open(f"{HERE}/disp/{name}-disp.png").convert("L"), np.float32) / 255
    return _DISP[name]
def sample(img, u, v):
    """Bilinear, wrapping, Blender UV convention (v up, image row 0 at the top)."""
    H, W = img.shape
    x = (u % 1.0) * W - 0.5; y = (1.0 - (v % 1.0)) * H - 0.5
    x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int); fx = x - x0; fy = y - y0
    x0 %= W; y0 %= H; x1 = (x0 + 1) % W; y1 = (y0 + 1) % H
    return (img[y0, x0] * (1 - fx) * (1 - fy) + img[y0, x1] * fx * (1 - fy) + img[y1, x0] * (1 - fx) * fy + img[y1, x1] * fx * fy)

def displaced_panel(name, origin, du, dv, normal, tile, depth, step=0.04, base=0.0, decimate=0.3, edge_fade=0.0,
                    local_uv=None):
    """origin: game-space corner; du, dv: game-space edge vectors; normal: game-space outward unit normal.
    local_uv (0.23.0, curved walls): (u0, v0) in metres. The texture runs along the panel's own edges, starting
    at u0/v0, instead of being projected along a world axis, so a ring of panels wraps one continuous pattern.
    Height h in [0,1] from the map; offset = (base + h) * depth along the normal (base=-1 keeps tops on the plane).
    edge_fade (m): blend the offset to `base*depth` near the panel border so neighbours meet cleanly."""
    o, U, V, N = (np.array(a, float) for a in (origin, du, dv, normal))
    lu, lv = np.linalg.norm(U), np.linalg.norm(V)
    nu, nv = max(2, int(round(lu / step))), max(2, int(round(lv / step)))
    s, t = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1), indexing="ij")
    P = o + s[..., None] * U + t[..., None] * V
    # The same projection chapel_build.py uses for UV0: Blender coords, dominant normal axis dropped.
    B = np.stack([P[..., 0], -P[..., 2], P[..., 1]], -1)
    bn = np.array([N[0], -N[2], N[1]]); ax = int(np.argmax(np.abs(bn)))
    keep = [k for k in range(3) if k != ax]
    if local_uv is not None:
        UU, VV = (local_uv[0] + s * lu) / tile, (local_uv[1] + t * lv) / tile
        h = sample(disp_map(name), UU, VV)
    else:
        h = sample(disp_map(name), B[..., keep[0]] / tile, B[..., keep[1]] / tile)
    off = (base + h) * depth
    if edge_fade > 0:
        d = np.minimum.reduce([s * lu, (1 - s) * lu, t * lv, (1 - t) * lv])
        w = np.clip(d / edge_fade, 0, 1)
        off = off * w + base * depth * (1 - w)
    P = P + off[..., None] * N
    bm = bmesh.new()
    vs = [[bm.verts.new(G(*P[i, j])) for j in range(nv + 1)] for i in range(nu + 1)]
    flip = np.dot(np.cross(U, V), N) < 0
    for i in range(nu):
        for j in range(nv):
            q = (vs[i][j], vs[i + 1][j], vs[i + 1][j + 1], vs[i][j + 1])
            bm.faces.new(q[::-1] if flip else q)
    me = bpy.data.meshes.new("panel"); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new("panel", me); bpy.context.collection.objects.link(ob)
    if decimate < 1:
        m = ob.modifiers.new("dec", "DECIMATE"); m.ratio = decimate; m.use_collapse_triangulate = True
        bpy.context.view_layer.objects.active = ob; ob.select_set(True)
        bpy.ops.object.modifier_apply(modifier="dec"); ob.select_set(False)
    # Tags that survive joining (generic attributes join by name):
    #   kit_axis (face): 1 + the Blender axis UV0 is projected along (0 = not a panel; 4 = local UVs in kit_u/kit_v);
    #   kit_panel (face): panel id; lm_u / lm_v (corner): planar lightmap coords in metres.
    me = ob.data
    me.shade_smooth()  # one shared vertex per corner: a third of the vertices, and soft relief under the torch
    global _PANELS
    _PANELS += 1
    me = ob.data
    Ub, Vb = np.array([U[0], -U[2], U[1]]) / lu, np.array([V[0], -V[2], V[1]]) / lv
    ob_ = np.array([o[0], -o[2], o[1]])
    co = np.array([v.co[:] for v in me.vertices])
    lu_v, lv_v = (co - ob_) @ Ub, (co - ob_) @ Vb
    loops = np.array([l.vertex_index for l in me.loops])
    for nm, vals in (("lm_u", lu_v[loops]), ("lm_v", lv_v[loops])):
        me.attributes.new(nm, "FLOAT", "CORNER").data.foreach_set("value", vals.astype(np.float32))
    if local_uv is not None:  # texture coords in tiles, along the panel's own edges
        for nm, vals in (("kit_u", (local_uv[0] + lu_v[loops]) / tile), ("kit_v", (local_uv[1] + lv_v[loops]) / tile)):
            me.attributes.new(nm, "FLOAT", "CORNER").data.foreach_set("value", vals.astype(np.float32))
    nf = len(me.polygons)
    me.attributes.new("kit_axis", "INT", "FACE").data.foreach_set("value", [4 if local_uv is not None else ax + 1] * nf)
    me.attributes.new("kit_panel", "INT", "FACE").data.foreach_set("value", [_PANELS] * nf)
    return ob
_PANELS = 0
