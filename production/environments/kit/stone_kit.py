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


# ==== Cut stones (0.30.0): chipped blocks, drums, voussoir arches, doorways, stair slabs, fragments ====
# Every piece is built in its own local box (x width, y height, z depth, half extents h) on a grid that is dense
# near the arrises (where chips happen) and sparse across the faces, then each vertex is pushed in along the
# rounded-box direction by: a noise-driven chipped chamfer on edges and corners, a few deeper spalls, slight
# tooling noise and a pillowed face. `place` maps local -> game space (a rotation and offset, or a bend round
# an arch). Seeded, so a rebuild gives the same stones.
from mathutils import noise as _noise
import math, random

def _axis_pts(h, fine=(0.0, 0.015, 0.04, 0.08), step=0.2):
    if 2 * h < 2 * fine[-1] + step * 0.5:
        n = max(2, int(math.ceil(2 * h / 0.04)))
        return list(np.linspace(-h, h, n + 1))
    lo = [-h + f for f in fine]
    mid_n = max(1, int(round((2 * h - 2 * fine[-1]) / step)))
    mid = list(np.linspace(-h + fine[-1], h - fine[-1], mid_n + 1))[1:-1]
    return lo + mid + [h - f for f in reversed(fine)]

def _grid_box(h, step=0.2):
    """Closed box mesh (bmesh) in local coords with edge-dense grids on all six faces."""
    bm = bmesh.new()
    ax = [_axis_pts(h[k], step=step) for k in range(3)]
    for a in range(3):
        b, c = [k for k in range(3) if k != a]
        for s in (-1, 1):
            vs = []
            for ub in ax[b]:
                row = []
                for uc in ax[c]:
                    p = [0.0, 0.0, 0.0]; p[a] = s * h[a]; p[b] = ub; p[c] = uc
                    row.append(bm.verts.new(p))
                vs.append(row)
            for i in range(len(ax[b]) - 1):
                for j in range(len(ax[c]) - 1):
                    bm.faces.new((vs[i][j], vs[i + 1][j], vs[i + 1][j + 1], vs[i][j + 1]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    return bm

def _grid_drum(r, hh, segs, taper=1.0):
    """Closed cylinder (axis y) with rings dense near the rims and cap rings dense near the edge.
    Returns bmesh; local 'box' coords are then (radial, y) for the chip maths."""
    bm = bmesh.new()
    ys = _axis_pts(hh, step=0.45)
    rings = []
    for y in ys:
        rr = r * (1 + (taper - 1) * (y + hh) / (2 * hh))
        rings.append([bm.verts.new((rr * math.cos(2 * math.pi * k / segs), y, rr * math.sin(2 * math.pi * k / segs))) for k in range(segs)])
    for a, b in zip(rings, rings[1:]):
        for k in range(segs):
            j = (k + 1) % segs
            bm.faces.new((a[k], a[j], b[j], b[k]))
    for rim, sgn in ((rings[0], -1), (rings[-1], 1)):
        y = rim[0].co.y; rr = math.hypot(rim[0].co.x, rim[0].co.z)
        prev = rim
        for f in (0.95, 0.88, 0.6):
            cur = [bm.verts.new((v.co.x * f, y, v.co.z * f)) for v in rim]
            for k in range(segs):
                j = (k + 1) % segs
                bm.faces.new((prev[k], prev[j], cur[j], cur[k]))
            prev = cur
        c = bm.verts.new((0, y, 0))
        for k in range(segs):
            bm.faces.new((prev[k], prev[(k + 1) % segs], c))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm

def _chip_offsets(P, D, E, C, N, chip, seed, spalls, tool, pillow, wear_fn=None):
    """P local points, D/E/C per-vertex distances (surface, nearest edge, corner), N push directions (outward).
    Returns the inward offset per vertex."""
    so = (seed * 7.31 % 97.0, seed * 3.17 % 89.0, seed * 5.53 % 83.0)
    off = np.zeros(len(P))
    for i, p in enumerate(P):
        q = (p[0] * 6.0 + so[0], p[1] * 6.0 + so[1], p[2] * 6.0 + so[2])
        n1 = _noise.noise(q); n2 = _noise.noise((q[0] * 2.7, q[1] * 2.7, q[2] * 2.7))
        w = chip * (0.25 + 1.1 * max(0.0, n1) + 0.5 * max(0.0, n2))
        o = max(0.0, w - E[i]) * 0.85 + max(0.0, 1.7 * w - math.hypot(E[i], C[i])) * 0.5
        for c, rad in spalls:
            dd = math.dist(p, c)
            if dd < rad: o += (rad - dd) * 0.75 * (0.7 + 0.3 * n2)
        o += tool * _noise.noise((q[0] * 3.1, q[1] * 3.1, q[2] * 3.1))
        o -= pillow * min(1.0, E[i] / 0.18)
        if wear_fn: o += wear_fn(p)
        off[i] = o
    return off

def _finish_stone(bm, place, decimate, name="stone", hide=()):
    """Local bmesh -> game-space object (place) -> Blender coords; decimate; sharp edges by angle.
    hide: 'down' / 'up' drops faces looking straight down / up (bedded on or under another stone), so the
    lightmap doesn't spend texels on faces nobody sees."""
    for v in bm.verts:
        v.co = G(*place(np.array(v.co[:])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    vol = 0.0                                                   # signed volume: bent or mirrored places can turn
    for f in bm.faces:                                          # the closed stone inside out; flip it back
        vs = [v.co for v in f.verts]
        for k in range(1, len(vs) - 1): vol += vs[0].dot(vs[k].cross(vs[k + 1]))
    if vol < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    if hide:
        gone = [f for f in bm.faces if ("down" in hide and f.normal.z < -0.9) or ("up" in hide and f.normal.z > 0.9)]
        bmesh.ops.delete(bm, geom=gone, context="FACES")
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    if decimate < 1:
        m = ob.modifiers.new("dec", "DECIMATE"); m.ratio = decimate; m.use_collapse_triangulate = True
        bpy.context.view_layer.objects.active = ob; ob.select_set(True)
        bpy.ops.object.modifier_apply(modifier="dec"); ob.select_set(False)
    bm = bmesh.new(); bm.from_mesh(ob.data)
    for f in bm.faces: f.smooth = True
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(38): e.smooth = False
    bm.to_mesh(ob.data); bm.free()
    _lm_tag(ob)
    return ob

def _lm_tag(ob):
    """Lightmap islands for a cut stone, like the displaced panels: faces grouped by their dominant normal axis and
    sign (six groups, each its own kit_panel), planar lm_u/lm_v in metres along the other two axes. Smart
    projection would shatter chipped stones into hundreds of slivers that the 1024 lightmap can't hold."""
    global _PANELS
    me = ob.data
    nf = len(me.polygons)
    nrm = np.zeros(nf * 3, np.float32); me.polygons.foreach_get("normal", nrm); nrm = nrm.reshape(-1, 3)
    ax = np.argmax(np.abs(nrm), 1); sg = (nrm[np.arange(nf), ax] > 0).astype(int)
    grp = ax * 2 + sg
    pid = _PANELS + 1 + grp
    _PANELS += 6
    co = np.zeros(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    loops = np.zeros(len(me.loops), np.int32); me.loops.foreach_get("vertex_index", loops)
    lpoly = np.zeros(len(me.loops), np.int32)
    for p in me.polygons: lpoly[p.loop_start:p.loop_start + p.loop_total] = p.index
    la = ax[lpoly]; c = co[loops]
    keep = np.array([[1, 2], [0, 2], [0, 1]])[la]
    lu = c[np.arange(len(c)), keep[:, 0]]; lv = c[np.arange(len(c)), keep[:, 1]]
    lu = np.where(sg[lpoly] == 1, lu, -lu)                       # mirror the back face so islands keep their winding
    for nm, vals in (("lm_u", lu), ("lm_v", lv)):
        me.attributes.new(nm, "FLOAT", "CORNER").data.foreach_set("value", vals.astype(np.float32))
    me.attributes.new("kit_axis", "INT", "FACE").data.foreach_set("value", (ax + 1).astype(np.int32))
    me.attributes.new("kit_panel", "INT", "FACE").data.foreach_set("value", pid.astype(np.int32))

def rigid(center, rot=0.0, tilt=(0.0, 0.0)):
    """place(): turn `rot` about y (game), small tilts about x and z, then move to center."""
    cr, sr = math.cos(rot), math.sin(rot)
    tx, tz = tilt
    def f(p):
        x, y, z = p
        y, z = y * math.cos(tx) - z * math.sin(tx), y * math.sin(tx) + z * math.cos(tx)
        x, y = x * math.cos(tz) - y * math.sin(tz), x * math.sin(tz) + y * math.cos(tz)
        return np.array((center[0] + x * cr + z * sr, center[1] + y, center[2] - x * sr + z * cr))
    return f

def cut_stone(size, place, seed, chip=0.035, spall=2, tool=0.003, pillow=0.006, decimate=0.3, wear=None, step=0.2, hide=()):
    """A chipped block. size: (w, h, d) metres; place(): local -> game (see rigid, arch_place).
    wear: (depth, front) wears the top face down near its front edge (z = -front) and in a broad dip."""
    rng = random.Random(seed)
    h = np.array(size, float) / 2
    bm = _grid_box(h, step)
    P = np.array([v.co[:] for v in bm.verts])
    d = h - np.abs(P); ds = np.sort(d, 1)
    E, C = ds[:, 1], ds[:, 2]
    R = min(chip * 2.5, h.min() * 0.6)
    core = np.clip(P, -(h - R), h - R); N = P - core
    nn = np.linalg.norm(N, axis=1, keepdims=True); N = N / np.maximum(nn, 1e-9)
    spalls = []
    for _ in range(spall):                                       # deeper bites, centred on random arrises
        p = [rng.uniform(-h[k], h[k]) for k in range(3)]
        a, b = rng.sample(range(3), 2)
        p[a] = h[a] * rng.choice((-1, 1)); p[b] = h[b] * rng.choice((-1, 1))
        spalls.append((tuple(p), rng.uniform(0.6, 1.3) * min(0.12, h.min() * 0.9)))
    wear_fn = None
    if wear:
        dep = wear
        def wear_fn(p):
            if p[1] < h[1] - 1e-4: return 0.0
            nose = math.exp(-((p[2] + h[2]) / 0.09) ** 2)
            lanes = 0.5 + 0.5 * math.cos(p[0] * 2.1 + seed)
            return dep * (0.9 * nose * (0.4 + 0.6 * lanes) + 0.25 * math.exp(-(p[2] / (h[2] + 1e-3)) ** 2 * 2))
    off = _chip_offsets(P, d.min(1), E, C, N, chip, seed, spalls, tool, pillow, wear_fn)
    off = np.minimum(off, R + 0.12)
    for v, o, n in zip(bm.verts, off, N):
        v.co = (v.co[0] - n[0] * o, v.co[1] - n[1] * o, v.co[2] - n[2] * o)
    return _finish_stone(bm, place, decimate, hide=hide)

def cut_drum(r, height, place, seed, segs=32, taper=1.0, chip=0.03, spall=1, decimate=0.4, bite=None, hide=()):
    """A chipped column drum (axis y, centred). taper: top radius / bottom radius.
    bite: (angle, y, radius) or a list of them: large losses from the shaft face (damage), cut a full radius deep."""
    rng = random.Random(seed)
    hh = height / 2
    bm = _grid_drum(r, hh, segs, taper)
    P = np.array([v.co[:] for v in bm.verts])
    rad = np.hypot(P[:, 0], P[:, 2]); rr = r * (1 + (taper - 1) * (P[:, 1] + hh) / (2 * hh))
    dr = np.maximum(0, rr - rad); dy = hh - np.abs(P[:, 1])
    D = np.minimum(dr, dy); E = np.maximum(dr, dy); C = E + 1.0
    R = min(chip * 2.5, r * 0.5, hh * 0.6)
    radial = np.stack([P[:, 0], np.zeros(len(P)), P[:, 2]], 1) / np.maximum(rad, 1e-9)[:, None]
    q = np.clip(rr - rad, 0, None)
    N = radial * (np.clip(R - q, 0, None) / R)[:, None] + np.stack([np.zeros(len(P)), np.sign(P[:, 1]) * np.clip(R - dy, 0, None) / R, np.zeros(len(P))], 1)
    side_only = (dr < 1e-6) & (dy > R); N[side_only] = radial[side_only]
    cap_only = (dy < 1e-6) & (dr > R); N[cap_only] = (0, 1, 0) * np.sign(P[cap_only, 1])[:, None]
    nn = np.linalg.norm(N, axis=1, keepdims=True); N = N / np.maximum(nn, 1e-9)
    spalls = []
    for _ in range(spall):
        a = rng.uniform(0, 2 * math.pi); y = hh * rng.choice((-1, 1))
        spalls.append(((r * math.cos(a), y, r * math.sin(a)), rng.uniform(0.6, 1.2) * min(0.11, r * 0.8)))
    bites = [bite] if bite and not isinstance(bite[0], (tuple, list)) else (bite or [])
    off = _chip_offsets(P, D, E, C, N, chip, seed, spalls, 0.002, 0.0)
    for a, y, br in bites:                                      # damage: a deep, rough-floored scoop
        c = np.array((r * math.cos(a), y, r * math.sin(a)))
        dd = np.linalg.norm(P - c, axis=1)
        rough = np.array([1.0 + 0.25 * _noise.noise((p[0] * 9 + seed, p[1] * 9, p[2] * 9)) for p in P])
        off = np.maximum(off, np.clip(br * rough - dd, 0, None) * 1.0)
    off = np.minimum(off, R + max([b[2] for b in bites] + [0.12]))
    for v, o, n in zip(bm.verts, off, N):
        v.co = (v.co[0] - n[0] * o, v.co[1] - n[1] * o, v.co[2] - n[2] * o)
    return _finish_stone(bm, place, decimate, "drum", hide)

def arch_place(origin, along, depth_dir, cy, ang0, ang1, r0, r1, z0, z1):
    """Bend a local box into a voussoir: local x runs round the arch from ang0 to ang1 (radians from vertical,
    positive toward +along), local y from radius r0 to r1 about the centre (0, cy) in the arch plane,
    local z from z0 to z1 along depth_dir. origin: game point at the arch's axis on the floor (y=0)."""
    O, A, Dd = (np.array(v, float) for v in (origin, along, depth_dir))
    def mk(hx, hy, hz):
        def f(p):
            t = (p[0] + hx) / (2 * hx); s = (p[1] + hy) / (2 * hy); u = (p[2] + hz) / (2 * hz)
            ang = ang0 + (ang1 - ang0) * t; rad = r0 + (r1 - r0) * s
            return O + A * (rad * math.sin(ang)) + np.array((0, cy + rad * math.cos(ang), 0)) + Dd * (z0 + (z1 - z0) * u)
        return f
    return mk

def voussoir_arch(origin, along, depth_dir, cy, radius, ring, z0, z1, half_angle, n, seed, key_proud=0.06,
                  chip=0.03, decimate=0.35, skip=()):
    """A ring of n chipped voussoirs of varied width from -half_angle to +half_angle, the middle one a keystone
    standing proud. Returns the objects."""
    rng = random.Random(seed)
    w = np.array([rng.uniform(0.8, 1.2) for _ in range(n)]); w[n // 2] *= 1.15
    edges = np.concatenate([[0], np.cumsum(w)]) / w.sum() * 2 * half_angle - half_angle
    out = []
    for k in range(n):
        if k in skip: continue
        a0, a1 = edges[k] + 0.0025, edges[k + 1] - 0.0025
        key = k == n // 2
        r1 = radius + ring + (key_proud if key else rng.uniform(-0.015, 0.02))
        pz0, pz1 = (z0 - 0.03, z1 + 0.03) if key else (z0, z1)
        arc = (a1 - a0) * (radius + ring / 2)
        size = (arc, r1 - radius, abs(pz1 - pz0))
        place = arch_place(origin, along, depth_dir, cy, a0, a1, radius, r1, pz0, pz1)(*(np.array(size) / 2))
        out.append(cut_stone(size, place, seed * 31 + k, chip=chip, decimate=decimate))
    return out

def coursed_jamb(base, along, inward, x0, x1, y0, y1, d0, d1, seed, course=(0.42, 0.62), alt=0.12, chip=0.03,
                 decimate=0.35):
    """A pier of stacked stones between x0..x1 (along `along`), y0..y1 high, d0..d1 along `inward`, its course
    heights varied and every other stone widened by `alt` toward +x (quoining)."""
    rng = random.Random(seed)
    B, A, I = (np.array(v, float) for v in (base, along, inward))
    rot = math.atan2(A[2], A[0]) * -1                             # local x -> along
    out, y, k = [], y0, 0
    while y < y1 - 0.05:
        hgt = min(rng.uniform(*course), y1 - y)
        if y1 - (y + hgt) < 0.2: hgt = y1 - y
        xa, xb = x0, x1 + (alt if k % 2 else 0)
        c = B + A * ((xa + xb) / 2) + I * ((d0 + d1) / 2) + np.array((0, y + hgt / 2, 0))
        size = (xb - xa - 0.006, hgt - 0.006, d1 - d0)
        out.append(cut_stone(size, _frame_place(c, A, I), seed * 17 + k, chip=chip, decimate=decimate, hide=("down", "up")))
        y += hgt; k += 1
    return out

def _frame_place(c, A, I):
    """local x -> A, y -> up, z -> I (A and I horizontal, perpendicular)."""
    c, A, I = (np.array(v, float) for v in (c, A, I))
    return lambda p: c + A * p[0] + np.array((0, p[1], 0)) + I * p[2]

def fragments(points, seed, size=(0.07, 0.24), sink=0.35, decimate=0.5):
    """Scatter of loose chips and broken stones: one per (x, z) point, part sunk into the floor."""
    rng = random.Random(seed)
    out = []
    for k, (x, z) in enumerate(points):
        s = rng.uniform(*size)
        dims = (s * rng.uniform(0.8, 1.6), s * rng.uniform(0.45, 0.9), s * rng.uniform(0.7, 1.3))
        y = dims[1] / 2 * (1 - 2 * sink * rng.uniform(0.5, 1.0)) + 0.0
        pl = rigid((x, max(y, dims[1] * 0.15), z), rng.uniform(0, math.pi), (rng.uniform(-0.25, 0.25), rng.uniform(-0.25, 0.25)))
        out.append(cut_stone(dims, pl, seed * 101 + k, chip=min(0.03, s * 0.2), spall=1, decimate=decimate, step=0.2, hide=("down",)))
    return out
