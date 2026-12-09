"""Chapel set dressing (0.33.0), built in Blender from code: bones and two dead pilgrims, torn banners, hanging
chains, wall shackles, roots, cobwebs, wax, pottery, books, a challenger's helm and sword.

Output: assets/props/chapel/chapel_dressing.glb and src/world/chapel-dressing-layout.js.
- Node `dressing_static`: everything that never moves, already placed in game space (one mesh per material,
  so a handful of draws). Heights, wall faces and corners come from ray casts against chapel.glb and the hero
  props, so rerun this after the shell is rebaked or a prop moves.
- Nodes placed at runtime by src/world/chapel-dressing.js from the generated layout: `banner` and `chain`
  (they sway), and the breakables `skull`, `pot_a`, `pot_b`, `stubs` (cut into shards here, with 2 mm gaps,
  so breakables.js finds each shard as a part).
Plan positions are Astra's rotunda plan: metres from the ring centre, north +Y; angles in degrees from east,
counter-clockwise (as chapel-lighting.js and chapel-decals.js). The fight floor (r < 10 m) and the entrance
lane stay clear of anything taller than a few centimetres.
Run: python3 -I dressing_build.py   (about a minute)"""
import bpy, bmesh, math, random, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import furniture_build as F
from furniture_build import G, box, cyl, lathe, bar
ROOT = os.path.join(HERE, '../../..')
ASSETS = os.path.join(ROOT, 'assets')
TMP = '/tmp/dressing_tex'
RING_Z = -5.6
rng = random.Random(33)
def ring_at(X, Y): return (X, RING_Z - Y)                     # plan -> game (x, z)
def polar(deg, r):
    a = math.radians(deg); return (r * math.cos(a), r * math.sin(a))
def facing_in(x, z): return math.atan2(-x, RING_Z - z)        # turn so +z faces the ring centre
# game (x, y, z) <-> Blender
def B(p): return Vector((p[0], -p[2], p[1]))
def Gm(v): return (v.x, v.z, -v.y)

# ---------------------------------------------------------------- textures (procedural, CC0 by construction)
def noise(s, scale, octaves=5, seed=0):
    r = np.random.RandomState(seed); n = np.zeros((s, s))
    for o in range(octaves):
        k = max(2, int(scale * 2 ** o)); g = r.rand(k, k)
        n += np.asarray(Image.fromarray((g * 255).astype(np.uint8)).resize((s, s), Image.BICUBIC), float) / 255 / 2 ** o
    n -= n.min(); return n / n.max()
def save(arr, name):
    os.makedirs(TMP, exist_ok=True); p = f'{TMP}/{name}.png'
    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).save(p); return p
def tex_bone():
    s = 256; n = noise(s, 3, seed=1); m = noise(s, 12, seed=2)
    base = np.array([146, 128, 96], float)
    img = base * (0.72 + 0.35 * n[..., None]) - 40 * (m[..., None] > 0.72)
    img[0:14, s - 14:s] = [38, 30, 22]                         # the dark socket patch (see SOCKET_UV)
    return save(img, 'bone')
def tex_banner():
    w, h = 256, 768; n = noise(h, 4, seed=3)[:, :w]; weave = (np.indices((h, w)).sum(0) % 2) * 6
    col = np.array([92, 24, 20], float) * (0.55 + 0.6 * n[..., None]) + weave[..., None]
    im = Image.new('L', (w, h), 0); d = ImageDraw.Draw(im)
    d.rectangle([10, 0, w - 11, h], outline=255, width=7); d.rectangle([22, 0, w - 23, h], outline=255, width=2)
    cx, cy = w // 2, 250                                       # the bell emblem: crown loop, waist, flared lip, clapper
    d.ellipse([cx - 12, cy - 96, cx + 12, cy - 72], outline=255, width=5)
    d.polygon([(cx - 34, cy - 70), (cx + 34, cy - 70), (cx + 46, cy + 10), (cx + 74, cy + 56), (cx - 74, cy + 56), (cx - 46, cy + 10)], outline=255, width=6)
    d.ellipse([cx - 13, cy + 60, cx + 13, cy + 86], fill=255)
    d.arc([cx - 110, cy - 150, cx + 110, cy + 120], 200, 340, fill=255, width=4)
    gold = np.asarray(im, float)[..., None] / 255 * (0.5 + 0.5 * noise(h, 9, seed=4)[:, :w, None] > 0.45)
    col = col * (1 - gold) + np.array([150, 118, 58]) * gold * (0.6 + 0.5 * n[..., None])
    streak = noise(h, 2, seed=5)[:, :w]; col *= (0.8 + 0.25 * streak[..., None])
    a = np.full((h, w), 255.0)
    edge = h * (0.8 + 0.09 * np.abs(np.sin(np.arange(w) / 19.0 + 1.3)) + 0.05 * noise(h, 40, seed=7)[5, :w])
    tear = noise(h, 24, seed=8)[7, :w]
    for x in range(w):
        cut = int(edge[x] - (260 * (tear[x] > 0.74)))
        a[cut:, x] = 0
    holes = noise(h, 10, seed=9)[:, :w]; a[holes > 0.8] = 0
    a[(holes > 0.75) & (holes <= 0.8)] = 120                  # frayed rims (alpha-tested at 0.5: thin)
    col *= np.where((holes > 0.7)[..., None], 0.6, 1.0)        # scorched/darkened around the holes
    return save(np.dstack([col, a]), 'banner')
def tex_cloth():
    s = 512; n = noise(s, 5, seed=10); weave = ((np.indices((s, s))[0] // 2 + np.indices((s, s))[1] // 2) % 2) * 7
    col = np.array([66, 56, 44], float) * (0.5 + 0.7 * n[..., None]) + weave[..., None]
    col -= 30 * (noise(s, 3, seed=11)[..., None] > 0.7)
    a = np.full((s, s), 255.0); holes = noise(s, 9, seed=12); a[holes > 0.88] = 0
    fray = noise(s, 30, seed=13)                               # ragged near the texture's edges (the drape's border)
    y, x = np.indices((s, s)) / (s - 1); e = np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y))
    a[e < 0.05 + 0.06 * fray] = 0
    return save(np.dstack([col, a]), 'cloth')
def tex_web():
    s = 512; im = Image.new('L', (s, s), 0); d = ImageDraw.Draw(im); c = s / 2
    angs = sorted(rng.uniform(0, 2 * math.pi) for _ in range(17))
    for a in angs: d.line([(c, c), (c + c * math.cos(a), c + c * math.sin(a))], fill=200, width=2)
    for k in range(1, 15):                                     # sagging spiral rings, broken in places
        r = c * k / 15 * (1 + 0.04 * rng.random())
        pts = [(c + r * math.cos(a) * (0.97 + 0.06 * rng.random()), c + r * math.sin(a) * (0.97 + 0.06 * rng.random())) for a in angs]
        for i in range(len(pts)):
            if rng.random() < 0.82: d.line([pts[i], pts[(i + 1) % len(pts)]], fill=150, width=1)
    for _ in range(60):                                        # loose strands and dusty sheet
        x0, y0 = rng.uniform(0, s), rng.uniform(0, s); a = rng.uniform(0, math.pi)
        d.line([(x0, y0), (x0 + 120 * math.cos(a), y0 + 120 * math.sin(a))], fill=110, width=1)
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(0.7)), float) * 1.25 + 40 * noise(s, 6, seed=14) ** 3
    y, x = (np.indices((s, s)) - c) / c; a *= np.clip(1.15 - np.sqrt(x * x + y * y), 0, 1)
    col = np.full((s, s, 3), 205.0)
    return save(np.dstack([col, a]), 'web')

def tex_blob():
    s = 64; y, x = (np.indices((s, s)) - (s - 1) / 2) / (s / 2); r = np.sqrt(x * x + y * y)
    a = np.clip(1 - r, 0, 1) ** 1.6 * 255
    return save(np.dstack([np.full((s, s, 3), 8.0), a]), 'blob')

# ---------------------------------------------------------------- materials
TEXTURES = {}
KIT_ALIAS = {'root': 'wood', 'clay': 'plaster'}               # kit texture sets under another name (tinted in JS)
def material(name):
    if name in bpy.data.materials: return bpy.data.materials[name]
    if name in KIT_ALIAS:
        m = _kit_material(KIT_ALIAS[name]).copy(); m.name = name; return m
    if name not in ("bone", "banner", "cloth", "web", "blob"): return _kit_material(name)
    m = bpy.data.materials.new(name); m.use_nodes = True; m.use_backface_culling = name == 'bone'
    N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']
    t = N.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(TEXTURES[name])
    L.new(t.outputs['Color'], b.inputs['Base Color'])
    if name != 'bone': L.new(t.outputs['Alpha'], b.inputs['Alpha'])
    b.inputs['Roughness'].default_value = {'bone': 0.62, 'banner': 0.9, 'cloth': 0.95, 'web': 0.8, 'blob': 1.0}[name]
    return m
_kit_material = F.material
F.material = material

# ---------------------------------------------------------------- mesh helpers
parts = F.parts
def bm_obj(bm, mat, smooth=True, uv=None):
    """bmesh -> part object (local game-ish Blender coords). uv: per-loop function (vert co) -> (u, v), or None for box UVs."""
    o = F.obj(bm, mat, smooth=smooth)
    if uv:
        lay = o.data.uv_layers.new(name='UVMap')
        for p in o.data.polygons:
            for li in p.loop_indices: lay.data[li].uv = uv(o.data.loops[li].vertex_index)
    return o
def finish(name, keep=False):
    """Join the parts into one object; box-project UVs onto parts without their own."""
    if not parts: print('finish: nothing for', name); return None
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
        if not o.data.uv_layers:
            mn = o.data.materials[0].name; F.box_uv(o, {'bone': 0.35, 'root': 0.8, 'clay': 0.6, 'wood': 1.4, 'rust': 0.8}.get(mn, 1.0), mn == 'wood')
        o.select_set(True)
    bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = name; parts.clear()
    return o
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
def transform_obj(o, pos, turn=0.0, tilt=(0, 0)):
    """Move a finished object (built at the origin, front +z) to game pos, turn about y, tilt (x, z) first."""
    M = Matrix.Translation(B(pos)) @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Rotation(tilt[1], 4, 'Y') @ Matrix.Rotation(tilt[0], 4, 'X')
    o.data.transform(M); return o
def ellipsoid(c, r, mat='bone', seg=12, rings=8, rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1.0)
    for v in bm.verts: v.co = Vector((v.co.x * r[0], v.co.y * r[2], v.co.z * r[1]))
    return F.place(F.obj(bm, mat, smooth=True), c, rot)
def link(pos, rot, R=0.04, r=0.011, sx=1.6, mat='rust'):
    """A low chain link: 8 x 3 torus stretched along x."""
    bm = bmesh.new(); n, m = 8, 3; vs = []
    for i in range(n):
        a = i / n * 2 * math.pi
        vs.append([bm.verts.new(((R + r * math.cos(b)) * math.cos(a) * sx, (R + r * math.cos(b)) * math.sin(a), r * math.sin(b))) for b in [j / m * 2 * math.pi + 0.5 for j in range(m)]])
    for i in range(n):
        for j in range(m): bm.faces.new((vs[i][j], vs[(i + 1) % n][j], vs[(i + 1) % n][(j + 1) % m], vs[i][(j + 1) % m]))
    return F.place(F.obj(bm, mat, smooth=True), pos, rot)
def bone(a, b, r=0.012, mat='bone'):
    """A long bone between game points a and b: shaft with knobbed ends."""
    A, Bv = Vector(a), Vector(b); L = (Bv - A).length
    prof = [(0.0, 0), (1.6, 0.0), (2.0, 0.03), (1.4, 0.08), (1.0, 0.16), (0.9, 0.5), (1.0, 0.84), (1.5, 0.92), (1.9, 0.97), (1.2, 1.0), (0.0, 1.0)]
    bm = bmesh.new(); n = 7; rings = []
    for k, (rr, t) in enumerate(prof):
        if rr == 0 and k: rings.append([bm.verts.new((0, 0, t * L))]); continue
        if rr == 0: rings.append([bm.verts.new((0, 0, 0))]); continue
        rings.append([bm.verts.new((rr * r * math.cos(q) * (1.25 if t < 0.1 or t > 0.9 else 1), rr * r * math.sin(q), t * L)) for q in [i / n * 2 * math.pi for i in range(n)]])
    for p, q in zip(rings, rings[1:]):
        if len(p) == 1: [bm.faces.new((p[0], q[(i + 1) % n], q[i])) for i in range(n)]
        elif len(q) == 1: [bm.faces.new((p[i], p[(i + 1) % n], q[0])) for i in range(n)]
        else: [bm.faces.new((p[i], p[(i + 1) % n], q[(i + 1) % n], q[i])) for i in range(n)]
    o = F.obj(bm, mat, smooth=True)
    d = B(b) - B(a)
    o.data.transform(Matrix.Translation(B(a)) @ Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4())
    return o
SOCKET_UV = (0.975, 0.975)
def skull_parts(c=(0, 0, 0), shatter=False):
    """Cranium, face and jaw at c (bottom centre), front +z. Eye and nose holes are pushed in and mapped onto the
    texture's dark patch. shatter: cut the cranium into shards for breakables.js."""
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=1.0)
    for v in bm.verts:
        x, y, z = v.co.x * 0.07, v.co.z * 0.075, -v.co.y * 0.095           # game-ish local: x, up, front
        if y < -0.03: y = -0.03 + (y + 0.03) * 0.4                          # flat base
        v.co = Vector((x, y, z))
    holes = [((0.03, 0.0, 0.08), 0.026), ((-0.03, 0.0, 0.08), 0.026), ((0.0, -0.03, 0.09), 0.014)]
    for v in bm.verts:
        for hc, hr in holes:
            d = (Vector((v.co.x, v.co.y, v.co.z)) - Vector(hc)).length
            if d < hr: v.co.z -= 0.022 * (1 - d / hr)
    # face: brow and cheek mass pulled forward below the eyes
    for v in bm.verts:
        if v.co.z > 0.03 and v.co.y < 0.0: v.co.z += 0.012 * (1 - abs(v.co.x) / 0.07)
    for v in bm.verts: v.co = Vector((v.co.x, -v.co.z, v.co.y))               # to Blender axes
    pieces = [bm]
    if shatter: pieces = shatter_bm(bm, [((0.0, 0.0, 0.03), (0.9, 0.1, 0.3)), ((0, 0, 0.0), (0.1, 0.4, 1.0)), ((0, 0, 0.02), (0.2, 1.0, -0.4))])
    out = []
    for p in pieces:
        o = F.obj(p, 'bone', smooth=True); o.data.transform(Matrix.Translation(B((c[0], c[1] + 0.058, c[2]))))
        F.box_uv(o, 0.35)
        lay = o.data.uv_layers[0]
        for l in lay.data: l.uv = (l.uv[0] + 0.4, l.uv[1] + 0.4)          # keep clear of the dark patch
        for poly in o.data.polygons:                                        # holes -> dark patch
            pc = Gm(poly.center - B((c[0], c[1] + 0.058, c[2])))
            if any((Vector(pc) - Vector(hc)).length < hr * 0.8 for hc, hr in holes):
                for li in poly.loop_indices: lay.data[li].uv = SOCKET_UV
        out.append(o)
    # teeth row and jaw
    box((c[0], c[1] + 0.02, c[2] + 0.075), (0.06, 0.014, 0.02), 'bone', 0.003)
    pts = [(c[0] + 0.045 * math.sin(a), c[1] + 0.006, c[2] + 0.02 + 0.055 * math.cos(a)) for a in np.linspace(-1.5, 1.5, 6)]
    for p, q in zip(pts, pts[1:]): bar(p, q, 0.008, 'bone', 5)
    for s in (0, -1): bar(pts[s], (pts[s][0], c[1] + 0.05, pts[s][2] - 0.012), 0.007, 'bone', 5)
    return out
def shatter_bm(bm, planes, gap=0.0025):
    """Cut a closed bmesh with planes (game co, game normal), split it into islands, cap each, push them apart."""
    for co, no in planes:
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        res = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=B(co), plane_no=B(no).normalized(), dist=1e-6)
        cut = [e for e in res['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
        bmesh.ops.split_edges(bm, edges=cut)
    bm.verts.ensure_lookup_table(); seen = set(); out = []
    centre = sum((v.co for v in bm.verts), Vector()) / len(bm.verts)
    for f0 in bm.faces:
        if f0.index in seen: continue
        stack, isl = [f0], []
        seen.add(f0.index)
        while stack:
            f = stack.pop(); isl.append(f)
            for e in f.edges:
                for g in e.link_faces:
                    if g.index not in seen: seen.add(g.index); stack.append(g)
        nb = bmesh.new(); vm = {}
        for f in isl:
            vs = []
            for v in f.verts:
                if v not in vm: vm[v] = nb.verts.new(v.co)
                vs.append(vm[v])
            nb.faces.new(vs)
        bound = [e for e in nb.edges if len(e.link_faces) < 2]
        if bound: bmesh.ops.holes_fill(nb, edges=bound, sides=0)
        ic = sum((v.co for v in nb.verts), Vector()) / len(nb.verts)
        d = (ic - centre); d = d.normalized() if d.length > 1e-6 else Vector((0, 0, 1))
        bmesh.ops.translate(nb, verts=nb.verts, vec=d * gap)
        bmesh.ops.recalc_face_normals(nb, faces=nb.faces)
        out.append(nb)
    bm.free(); return out

# ---------------------------------------------------------------- the world to fit into (ray casts)
def load_world():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    def imp(path, pos=(0, 0, 0), turn=0.0, node=None):
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=path)
        new = [o for o in bpy.data.objects if o not in before]
        if node:
            keep = [o for o in new if o.name.startswith(node)]
            for o in new:
                if o not in keep and o.type == 'MESH': o.hide_set(True); o['skip'] = 1
        M = Matrix.Translation(B(pos)) @ Matrix.Rotation(turn, 4, 'Z')
        for o in new:
            if o.parent is None: o.matrix_world = M @ o.matrix_world
    imp(f'{ASSETS}/chapel/chapel.glb')
    x, z = ring_at(0, 12.0); imp(f'{ASSETS}/props/chapel/altar.glb', (x, 0, z))
    x, z = ring_at(12.95, 0); imp(f'{ASSETS}/props/chapel/statue.glb', (x, 0, z), -math.pi / 2)
    x, z = ring_at(-13.55, 0); imp(f'{ASSETS}/props/chapel/double_door.glb', (x, 0, z), math.pi / 2)
    for s in (-1, 1):
        x, z = ring_at(s * 5.0, 10.2); imp(f'{ASSETS}/props/chapel/brazier.glb', (x, 0, z), s * 0.4)
    imp(f'{ASSETS}/props/chapel/chapel_furniture.glb', (-3, 0, -8.65), 0, 'bench')
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get(); bm = bmesh.new()
    for o in list(bpy.data.objects):
        if o.type != 'MESH' or o.get('skip'): continue
        t = bmesh.new(); t.from_mesh(o.evaluated_get(dg).to_mesh()); t.transform(o.matrix_world)
        me = bpy.data.meshes.new('w'); t.to_mesh(me); bm.from_mesh(me)
    tree = BVHTree.FromBMesh(bm)
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    for m in list(bpy.data.meshes): bpy.data.meshes.remove(m)
    for m in list(bpy.data.materials): bpy.data.materials.remove(m)
    for i in list(bpy.data.images): bpy.data.images.remove(i)
    return tree
W = None
def ray(p, d, far=40.0):
    h = W.ray_cast(B(p), B(d).normalized(), far)
    return (Gm(h[0]), Gm(h[1]), h[3]) if h[0] is not None else None
def floor_y(x, z, top=3.0):
    h = ray((x, top, z), (0, -1, 0)); return h[0][1] if h else 0.0
def ceiling_y(x, z, y=1.0):
    h = ray((x, y, z), (0, 1, 0)); return h[0][1] if h else None
def wall_r(deg, y):
    """Distance from the ring centre to the first surface outward at this angle and height."""
    X, Y = polar(deg, 1.0); x, z = ring_at(0, 0); h = ray((x, y, z), (X, 0, -Y)); return h[2] if h else None

# ---------------------------------------------------------------- pieces
def skeleton(kind):
    """Seated against a wall, origin at the floor under the pelvis, back toward -z. kind: 'pilgrim' | 'knight'."""
    S = rng.uniform(0.95, 1.05)
    def p(x, y, z): return (x * S, y * S, z * S)
    ellipsoid(p(0.06, 0.12, 0.0), (0.06, 0.07, 0.03), rot=(0.4, 0.3, 0.2)); ellipsoid(p(-0.06, 0.12, 0.0), (0.06, 0.07, 0.03), rot=(0.4, -0.3, -0.2))
    box(p(0, 0.1, -0.05), (0.07, 0.08, 0.04), 'bone', 0.008, rot=(0.3, 0, 0))                      # sacrum
    spine = [p(0, 0.14, -0.05), p(0, 0.3, -0.1), p(0, 0.46, -0.14), p(0.01, 0.6, -0.13), p(0.03, 0.68, -0.08)]
    for a, b in zip(spine, spine[1:]):
        for t in np.linspace(0, 1, 4, endpoint=False):
            q = Vector(a).lerp(Vector(b), t); ellipsoid(tuple(q), (0.018, 0.012, 0.016), seg=6, rings=4)
    for i in range(9):                                                                         # ribs
        y = 0.56 - i * 0.032; w = (0.07 + 0.045 * math.sin(min(1, (i + 2) / 7) * math.pi / 2)) * S
        for s in (-1, 1):
            arc = [(s * w * math.sin(t), y * S - 0.04 * t * S, -0.12 * S + 0.11 * S * (1 - math.cos(t)) + 0.05 * S * math.sin(t) ** 2) for t in np.linspace(0, 2.4, 6)]
            arc = [(q[0], q[1], q[2] - (spine[2][2] - spine[1][2]) * 0) for q in arc]
            for a, b in zip(arc, arc[1:]): bar(a, b, 0.006, 'bone', 4)
    box(p(0, 0.48, 0.07), (0.025, 0.14, 0.012), 'bone', 0.003, rot=(-0.2, 0, 0))                  # sternum
    for s in (-1, 1): bone(p(s * 0.03, 0.62, -0.1), p(s * 0.17, 0.6, -0.1), 0.007)              # clavicles
    for s in (-1, 1): ellipsoid(p(s * 0.13, 0.52, -0.15), (0.05, 0.07, 0.012), rot=(0, s * 0.4, 0))   # shoulder blades
    n0 = len(parts); skull_parts()   # the head drops forward and to one side
    for o in parts[n0:]: o.data.transform(Matrix.Translation(B(p(0.04, 0.66, -0.04))) @ Matrix.Rotation(0.35, 4, 'Y') @ Matrix.Rotation(0.7, 4, 'X'))
    # legs: right stretched out, left drawn up
    bone(p(0.09, 0.1, 0.02), p(0.13, 0.07, 0.44), 0.014); bone(p(0.13, 0.07, 0.44), p(0.17, 0.04, 0.82), 0.011)
    bone(p(0.15, 0.05, 0.44), p(0.18, 0.03, 0.8), 0.006)
    bone(p(-0.09, 0.1, 0.02), p(-0.16, 0.34, 0.33), 0.014); bone(p(-0.16, 0.34, 0.33), p(-0.2, 0.04, 0.5), 0.011)
    ellipsoid(p(0.13, 0.08, 0.45), (0.025, 0.012, 0.025)); ellipsoid(p(-0.16, 0.35, 0.35), (0.025, 0.025, 0.012))   # kneecaps
    for s, foot in ((1, p(0.17, 0.03, 0.84)), (-1, p(-0.2, 0.03, 0.52))):
        for k in range(4): bone(foot, (foot[0] + s * 0.01 * k - 0.015, 0.012, foot[2] + 0.11), 0.005)
    # arms: right in the lap, left fallen to the floor
    bone(p(0.17, 0.6, -0.1), p(0.21, 0.33, -0.02), 0.011); bone(p(0.21, 0.33, -0.02), p(0.1, 0.2, 0.2), 0.008); bone(p(0.22, 0.32, -0.01), p(0.12, 0.18, 0.21), 0.006)
    bone(p(-0.17, 0.6, -0.1), p(-0.3, 0.33, -0.06), 0.011); bone(p(-0.3, 0.33, -0.06), p(-0.38, 0.04, 0.08), 0.008); bone(p(-0.31, 0.32, -0.05), p(-0.4, 0.03, 0.1), 0.006)
    for s, hand in ((1, p(0.1, 0.2, 0.21)), (-1, p(-0.39, 0.02, 0.11))):
        for k in range(4): bone(hand, (hand[0] + 0.02 * (k - 1.5), hand[1] - 0.01, hand[2] + 0.07), 0.004)
    skel = finish(f'skel_{kind}')
    # cloak over the lap and legs: a grid dropped onto the bones and the floor, then tented by smoothing
    tree = BVHTree.FromObject(skel, bpy.context.evaluated_depsgraph_get())
    nx, nz = 14, 14; x0, x1, z0, z1 = -0.44 * S, 0.36 * S, 0.1 * S, 0.8 * S
    H = np.zeros((nz, nx)); floor = np.zeros((nz, nx))
    for j in range(nz):
        for i in range(nx):
            x, z = x0 + (x1 - x0) * i / (nx - 1), z0 + (z1 - z0) * j / (nz - 1)
            h = tree.ray_cast(B((x, 1.5, z)), Vector((0, 0, -1)))
            floor[j, i] = (Gm(h[0])[1] + 0.012) if h[0] is not None else 0.006
    H = floor.copy()
    for _ in range(25):
        Hs = H.copy(); Hs[1:-1, 1:-1] = (H[:-2, 1:-1] + H[2:, 1:-1] + H[1:-1, :-2] + H[1:-1, 2:]) / 4
        H = np.maximum(Hs, floor)
    bm = bmesh.new(); vs = [[bm.verts.new(B((x0 + (x1 - x0) * i / (nx - 1) + 0.01 * rng.uniform(-1, 1), H[j, i], z0 + (z1 - z0) * j / (nz - 1)))) for i in range(nx)] for j in range(nz)]
    for j in range(nz - 1):
        for i in range(nx - 1): bm.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]))
    bm.verts.index_update()
    uv = {vs[j][i].index: (i / (nx - 1), j / (nz - 1)) for j in range(nz) for i in range(nx)}
    bm_obj(bm, 'cloth', smooth=True, uv=lambda k: uv[k])
    parts.append(skel)
    return finish(f'skeleton_{kind}')
def bone_pile(n=7):
    """Loose bones on the floor around the origin (r ~0.6), one skull cap."""
    for k in range(n):
        L = rng.uniform(0.18, 0.44); a = rng.uniform(0, 2 * math.pi); c = (rng.uniform(-0.45, 0.45), 0, rng.uniform(-0.45, 0.45))
        r = 0.009 + 0.012 * L
        bone((c[0] - L / 2 * math.cos(a), r * 1.6, c[2] - L / 2 * math.sin(a)), (c[0] + L / 2 * math.cos(a), r * 1.6 + rng.uniform(0, 0.03), c[2] + L / 2 * math.sin(a)), r)
    ellipsoid((rng.uniform(-0.3, 0.3), 0.0, rng.uniform(-0.3, 0.3)), (0.07, 0.05, 0.09), rot=(math.pi, rng.uniform(0, 3), 0.2))   # upturned skull cap
    for k in range(6):
        ellipsoid((rng.uniform(-0.5, 0.5), 0.01, rng.uniform(-0.5, 0.5)), (0.02, 0.012, 0.016), seg=6, rings=4)
    return finish('bone_pile')
def pot(kind):
    if kind == 'a': prof = [(0.0, 0), (0.08, 0), (0.12, 0.03), (0.16, 0.13), (0.15, 0.24), (0.1, 0.32), (0.065, 0.36), (0.075, 0.4)]
    else: prof = [(0.0, 0), (0.06, 0), (0.1, 0.02), (0.13, 0.07), (0.14, 0.12), (0.12, 0.17), (0.125, 0.19)]
    th = 0.012
    inner = [(max(0.0, r - th), h) for r, h in reversed(prof[1:])]
    inner[-1] = (0.0, prof[1][1] + th)
    full = prof + [(prof[-1][0] - th * 0.5, prof[-1][1] + 0.004)] + inner
    bm = bmesh.new(); n = 16; rings = []
    for r, h in full:
        rings.append([bm.verts.new((max(r, 1e-4) * math.cos(a), max(r, 1e-4) * math.sin(a), h)) for a in [i / n * 2 * math.pi for i in range(n)]])
    for a, b in zip(rings, rings[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for v in bm.verts: v.co = Vector((v.co.x, v.co.y, v.co.z))
    planes = [((0, 0.15, 0), (0.1, 1, 0.2)), ((0, 0, 0), (1, 0.1, 0.3)), ((0, 0, 0), (-0.3, 0.2, 1)), ((0, 0.28, 0), (0.2, 1, -0.3))]
    for p in shatter_bm(bm, planes): F.obj(p, 'clay', smooth=True)
    return finish(f'pot_{kind}')
def stubs():
    """A cluster of five candle stubs, melted down, a drip or two each (the wax pool is static)."""
    for k in range(5):
        a = k / 5 * 2 * math.pi + rng.uniform(-0.3, 0.3); d = rng.uniform(0.04, 0.11) if k else 0.0
        x, z = d * math.cos(a), d * math.sin(a); r = rng.uniform(0.018, 0.034); h = rng.uniform(0.035, 0.15)
        lathe((x, 0, z), [(r * 1.25, 0), (r * 1.05, 0.012), (r, 0.03), (r * 0.98, h - 0.01), (r * 1.08, h), (r * 0.7, h + 0.004), (0.004, h - 0.004), (0.0, h - 0.004)], 'wax', 10)
        cyl((x, h - 0.006, z), 0.0018, 0.0015, 0.014, 'rust', 4)                          # burnt wick
        for q in range(rng.randint(1, 2)):
            b = rng.uniform(0, 2 * math.pi); l = rng.uniform(0.3, 0.8) * h
            ellipsoid((x + r * math.cos(b), h - l / 2, z + r * math.sin(b)), (0.006, l / 2, 0.006), 'wax', 6, 4)
    return finish('stubs')
def wax_pool(R):
    bm = bmesh.new(); n = 18; c = bm.verts.new(B((0, 0.006, 0))); ring = []
    for i in range(n):
        a = i / n * 2 * math.pi; r = R * (0.7 + 0.45 * rng.random())
        ring.append(bm.verts.new(B((r * math.cos(a), 0.002, r * math.sin(a)))))
    for i in range(n): bm.faces.new((c, ring[i], ring[(i + 1) % n]))
    F.obj(bm, 'wax', smooth=True)
    for _ in range(rng.randint(2, 4)):                                                           # drops around it
        a = rng.uniform(0, 2 * math.pi); r = R * rng.uniform(1.1, 1.6)
        ellipsoid((r * math.cos(a), 0.0, r * math.sin(a)), (0.012, 0.004, 0.01), 'wax', 6, 4)
def banner():
    """Hung from an iron rod on the wall: origin at the rod's wall bracket line, front +z, cloth below."""
    w, L, nx, ny = 1.15, 3.3, 9, 18
    bar((-0.68, 0, 0.07), (0.68, 0, 0.07), 0.016, 'rust', 8)
    for s in (-1, 1):
        bar((s * 0.5, 0, 0.0), (s * 0.5, 0, 0.07), 0.012, 'rust', 6); ellipsoid((s * 0.7, 0, 0.07), (0.028, 0.028, 0.028), 'rust', 8, 6)
    bm = bmesh.new(); vs = []
    for j in range(ny):
        t = j / (ny - 1); row = []
        for i in range(nx):
            u = i / (nx - 1); x = (u - 0.5) * w * (1 - 0.04 * t)
            z = 0.085 + 0.05 * t + (0.025 + 0.02 * t) * math.sin(u * math.pi * 3.2 + 0.6 + t * 1.3)
            row.append(bm.verts.new(B((x, -0.02 - t * L, z))))
        vs.append(row)
    for j in range(ny - 1):
        for i in range(nx - 1): bm.faces.new((vs[j][i], vs[j + 1][i], vs[j + 1][i + 1], vs[j][i + 1]))
    bm.verts.index_update()
    uv = {vs[j][i].index: (i / (nx - 1), 1 - j / (ny - 1)) for j in range(ny) for i in range(nx)}
    bm_obj(bm, 'banner', smooth=True, uv=lambda k: uv[k])
    return finish('banner')
CHAIN_LEN = 5.0
def chain():
    """Hanging chain, origin at its top, 5 m long, a broken shackle at the end."""
    pitch = 0.112; n = int(CHAIN_LEN / pitch)
    for i in range(n): link((0, -0.06 - i * pitch, 0), (math.pi / 2 * (i % 2) + 0.15 * math.sin(i * 0.7), 0, math.pi / 2))
    y = -0.06 - n * pitch
    link((0, y - 0.04, 0), (0, 0, math.pi / 2), R=0.07, r=0.016, sx=1.0)
    return finish('chain')
def shackles():
    """Two wall shackles: plate, ring, short chain, open cuff on the floor. Origin at the wall foot, front +z."""
    for s in (-1, 1):
        x = s * 0.32
        box((x, 1.55, 0.015), (0.12, 0.16, 0.03), 'rust', 0.004)
        link((x, 1.5, 0.05), (math.pi / 2, 0, 0), R=0.035, r=0.01, sx=1.0)
        y = 1.45
        for i in range(11):
            yy = max(0.03, y - i * 0.1); zz = 0.06 + (0.06 * (i - 9) if yy <= 0.03 else 0)
            link((x + 0.01 * i * s, yy, zz), (0, math.pi / 2 * (i % 2), math.pi / 2 if yy > 0.03 else 0))
        link((x + 0.15 * s, 0.02, 0.24), (math.pi / 2 - 0.2, 0.4 * s, 0), R=0.05, r=0.012, sx=1.0)
    return finish('shackles')
def tube(path, radii, mat='root', sides=6):
    """A tube along game points with per-point radius (roots)."""
    P = [B(p) for p in path]; bm = bmesh.new(); rings = []; up = Vector((0, 0, 1)); prev_n = None
    for k, p in enumerate(P):
        t = (P[min(k + 1, len(P) - 1)] - P[max(k - 1, 0)]).normalized()
        n = prev_n if prev_n is not None else (up.cross(t) if abs(up.dot(t)) < 0.9 else Vector((1, 0, 0)).cross(t))
        n = (n - t * n.dot(t)).normalized(); b = t.cross(n); prev_n = n
        rings.append([bm.verts.new(p + (n * math.cos(a) + b * math.sin(a)) * radii[k]) for a in [i / sides * 2 * math.pi for i in range(sides)]])
    for a, b2 in zip(rings, rings[1:]):
        for i in range(sides): bm.faces.new((a[i], a[(i + 1) % sides], b2[(i + 1) % sides], b2[i]))
    tip = bm.verts.new(P[-1] + (P[-1] - P[-2]).normalized() * radii[-1] * 2)
    for i in range(sides): bm.faces.new((rings[-1][i], rings[-1][(i + 1) % sides], tip))
    bm.verts.index_update()
    acc = [0.0]
    for k in range(1, len(P)): acc.append(acc[-1] + (P[k] - P[k - 1]).length)
    uv = {}
    for k, ring in enumerate(rings):
        for i, v in enumerate(ring): uv[v.index] = (i / sides * 0.3, acc[k] * 0.8)
    uv[tip.index] = (0.0, acc[-1] * 0.8)
    o = bm_obj(bm, mat, smooth=True, uv=lambda k: uv.get(k, (0, 0)))
    return o
def wall_roots(deg, y0, spread=1.6, count=5):
    """Roots forced through a wall joint at deg, height y0, creeping down the wall face to the floor and onto it."""
    for k in range(count):
        a = deg + rng.uniform(-1, 1) * spread * 3; y = y0 + rng.uniform(-0.6, 0.6); r0 = rng.uniform(0.025, 0.06) * (1.3 if k == 0 else 1)
        path, rad = [], []; L = rng.uniform(3.0, y0 + 1.5) if k else y0 + 1.2; s = 0.0; da = rng.uniform(-1, 1) * 0.6
        on_floor = 0
        while s < L:
            wr = wall_r(a, max(y, 0.15))
            if wr is None: break
            sink = 0.55 if on_floor == 0 else 0
            X, Y = polar(a, wr - (0.0 if on_floor else rad_now(r0, s, L) * sink))
            if on_floor:
                X, Y = polar(a, wr - 0.04 - on_floor * 0.11)
            x, z = ring_at(X, Y)
            path.append((x, max(y, 0.0) + (rad_now(r0, s, L) * 0.7 if on_floor else 0), z)); rad.append(rad_now(r0, s, L))
            step = 0.13; s += step
            if y > 0.02: y -= step * rng.uniform(0.7, 1.0); a += da * step * 6 / max(wr, 1) * 57.3 / 57.3 + rng.uniform(-0.5, 0.5)
            else: on_floor += 1; y = 0.0
            da += rng.uniform(-0.25, 0.25); da = max(-0.8, min(0.8, da))
        if len(path) > 3: tube(path, rad)
def rad_now(r0, s, L): return max(0.006, r0 * (1 - 0.85 * s / L))
def hanging_roots(n=8):
    """Thin roots dangling from the broken dome around the oculus."""
    for k in range(n):
        a = rng.uniform(0, 360); rr = rng.uniform(1.95, 3.2); X, Y = polar(a, rr); x, z = ring_at(X, Y)
        top = ceiling_y(x, z, 9.0)
        if top is None: continue
        L = rng.uniform(0.8, 2.6); path, rad = [], []; m = int(L / 0.12)
        cx, cz = x, z; vx, vz = rng.uniform(-0.04, 0.04), rng.uniform(-0.04, 0.04)
        for i in range(m + 1):
            t = i / m; path.append((cx, top + 0.15 - t * L, cz)); rad.append(max(0.004, 0.03 * (1 - 0.85 * t)))
            cx += vx + 0.01 * math.sin(i * 0.9); cz += vz + 0.01 * math.cos(i * 1.1)
        tube(path, rad)
def web(C, dirs, size=0.9, sag=0.06):
    """Cobweb sheet between the surfaces found from C along 3 directions (anchors at the hits, else at size)."""
    A = []; hits = 0
    for d in dirs:
        h = ray(C, d, size); D = Vector(d).normalized(); hits += h is not None
        A.append(Vector(h[0]) - D * 0.01 if h else Vector(C) + D * size * 0.7)
    if hits < 2: return
    uvs = [(0.5 + 0.5 * math.cos(a), 0.5 + 0.5 * math.sin(a)) for a in (math.pi / 2, math.pi / 2 + 2.094, math.pi / 2 + 4.189)]
    bm = bmesh.new(); n = 4; idx = {}; uvd = {}
    for i in range(n + 1):
        for j in range(n + 1 - i):
            k = n - i - j; w = (i / n, j / n, k / n)
            p = A[0] * w[0] + A[1] * w[1] + A[2] * w[2] + Vector((0, -1, 0)) * sag * 27 * w[0] * w[1] * w[2]
            v = bm.verts.new(B(tuple(p))); idx[(i, j)] = v
            uvd[v] = tuple(sum(uvs[q][c] * w[q] for q in range(3)) for c in range(2))
    for i in range(n):
        for j in range(n - i):
            bm.faces.new((idx[(i, j)], idx[(i + 1, j)], idx[(i, j + 1)]))
            if (i + 1, j + 1) in idx: bm.faces.new((idx[(i + 1, j)], idx[(i + 1, j + 1)], idx[(i, j + 1)]))
    bm.verts.index_update(); uv = {v.index: uvd[v] for v in uvd}
    bm_obj(bm, 'web', smooth=True, uv=lambda k: uv[k])
BLOBS = []
def blob(x, z, w, d, turn=0.0):
    """Contact shade: a soft dark quad on the floor under the dead and the bone piles (they cast no shadows)."""
    y = floor_y(x, z) + 0.004; c, s_ = math.cos(turn), math.sin(turn); bm = bmesh.new(); vs = []
    for u, v in ((-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5)):
        vs.append(bm.verts.new(B((x + u * w * c + v * d * s_, y, z - u * w * s_ + v * d * c))))
    f = bm.faces.new(vs); bm.verts.index_update()
    uv = {vs[k].index: ((0, 0), (1, 0), (1, 1), (0, 1))[k] for k in range(4)}
    BLOBS.append(bm_obj(bm, 'blob', smooth=False, uv=lambda k: uv[k]))
def book(pos, turn, open_=False):
    x, y, z = pos
    if open_:
        for s in (-1, 1):
            box((x + s * 0.1 * math.cos(turn), y + 0.006, z - s * 0.1 * math.sin(turn)), (0.19, 0.01, 0.26), 'wood', 0.003, rot=(0, turn, s * 0.06))
            box((x + s * 0.095 * math.cos(turn), y + 0.018, z - s * 0.095 * math.sin(turn)), (0.18, 0.016, 0.25), 'bone', 0.002, rot=(0, turn, s * 0.1))
    else:
        box((x, y + 0.006, z), (0.2, 0.012, 0.27), 'wood', 0.003, rot=(0, turn, 0)); box((x, y + 0.03, z), (0.19, 0.035, 0.26), 'bone', 0.002, rot=(0, turn, 0))
        box((x, y + 0.054, z), (0.2, 0.012, 0.27), 'wood', 0.003, rot=(0, turn, 0.03))
def page(pos, turn):
    bm = bmesh.new(); x, y, z = pos; c, s = math.cos(turn), math.sin(turn); vs = []
    for (u, v) in ((-0.09, -0.13), (0.09, -0.13), (0.09, 0.13), (-0.09, 0.13)):
        vs.append(bm.verts.new(B((x + u * c + v * s, y + 0.003 + 0.01 * rng.random(), z - u * s + v * c))))
    bm.faces.new(vs); F.obj(bm, 'bone', smooth=False)
def helm(pos, turn):
    x, y, z = pos
    rot = (math.pi / 2 - 0.35, turn, 0.25)
    lathe((x, y + 0.12, z), [(0.0, 0.2), (0.03, 0.195), (0.075, 0.17), (0.11, 0.12), (0.125, 0.05), (0.122, -0.03), (0.112, -0.1), (0.118, -0.11)], 'rust', 16, rot=rot)
    box((x, y + 0.235, z + 0.0), (0.03, 0.03, 0.2), 'rust', 0.004, rot=(0.25, turn, 0.25))
def stuck_sword(pos, turn):
    """A rusted sword driven into a floor crack, leaning."""
    x, y, z = pos; tilt = (0.32, turn, 0.1)
    box((x, y + 0.3, z), (0.045, 0.75, 0.008), 'rust', 0.002, rot=tilt)
    def at(h):
        c = Vector(G(0, h, 0)); R = Matrix.Rotation(tilt[2], 4, 'Y') @ Matrix.Rotation(-tilt[1], 4, 'Z') @ Matrix.Rotation(tilt[0], 4, 'X')
        return Gm(R @ c + B((x, y, z)))
    box(at(0.69), (0.22, 0.025, 0.035), 'rust', 0.004, rot=tilt); cyl(at(0.7), 0.014, 0.014, 0.16, 'wood', 8, rot=tilt)
    ellipsoid(at(0.88), (0.025, 0.025, 0.025), 'rust', 8, 6)

# ---------------------------------------------------------------- the layout
SKELETONS = [('pilgrim', 14.0), ('knight', 167.0)]
BONE_PILES = [(40, 11.3), (176, 11.3), (231, 13.0), (302, 12.3)]
SKULLS = [(21, 12.0), (160, 12.3), (238, 12.0), (297, 12.9), (121, 12.7)]
POTS = [(53, 13.0, 'a'), (141, 13.0, 'b'), (197, 12.8, 'a'), (303, 13.05, 'b'), (61, 12.9, 'b')]
STUBS = [(None, (-0.62, 12.55)), (None, (0.66, 12.6)), (None, (11.75, 0.85)), (188, 12.55)]
BANNERS = [45, 135, 225, 315]
CHAINS = [(20, 12.3), (200, 12.2), (120, 12.3), (160, 5.4), (340, 5.6)]       # ambulatory: bottom ~4 m; dome: ~7.6 m
ROOT_SPOTS = [(98, 7.5, 1.4), (146, 7.6, 0.8), (322, 7.8, 1.2)]
BOOKS = [((-11.9, 2.4), 0.6, True), ((10.7, -7.1), 2.2, False), ((-12.0, -5.6), 1.4, False)]

def run():
    global W
    for k, f in (('bone', tex_bone), ('banner', tex_banner), ('cloth', tex_cloth), ('web', tex_web), ('blob', tex_blob)): TEXTURES[k] = f()
    W = load_world()
    layout = {'banner': [], 'chain': [], 'skull': [], 'pot_a': [], 'pot_b': [], 'stubs': [], 'blockers': []}
    static = []
    def place_static(o, x, z, turn, y=None, tilt=(0, 0)):
        transform_obj(o, (x, floor_y(x, z) if y is None else y, z), turn, tilt); static.append(o)
    # dead pilgrims: seated against the ring wall facing in
    for kind, deg in SKELETONS:
        wr = wall_r(deg, 0.6); X, Y = polar(deg, wr - 0.2); x, z = ring_at(X, Y)
        place_static(skeleton(kind), x, z, facing_in(x, z)); layout['blockers'].append((round(x, 3), round(z, 3), 0.45))
        bx, bz = ring_at(*polar(deg, wr - 0.55)); blob(bx, bz, 1.3, 1.4, facing_in(bx, bz)); static.append(finish('blob_' + kind))
        if kind == 'knight':   # helm beside him, his sword driven into the floor in front
            hx, hz = ring_at(*polar(deg + 3.0, wr - 0.45)); helm((hx, floor_y(hx, hz), hz), 0.7)
            sx, sz = ring_at(*polar(deg - 4.0, wr - 1.05)); stuck_sword((sx, floor_y(sx, sz) - 0.12, sz), facing_in(sx, sz) + 0.4)
            static.append(finish('knight_gear'))
        else:                  # the pilgrim's staff lies along the wall
            a, b = ring_at(*polar(deg - 3.5, wr - 0.25)), ring_at(*polar(deg + 3.5, wr - 0.3))
            bar((a[0], floor_y(*a) + 0.018, a[1]), (b[0], floor_y(*b) + 0.018, b[1]), 0.018, 'wood', 8)
            static.append(finish('staff'))
    for deg, r in BONE_PILES:
        x, z = ring_at(*polar(deg, r)); place_static(bone_pile(rng.randint(5, 8)), x, z, rng.uniform(0, 6.28))
        blob(x, z, 1.5, 1.5); static.append(finish('blob_pile'))
    # wall shackles between the door and the broken pew; webs on them
    x, z = ring_at(*polar(194, wall_r(194, 1.5) - 0.01)); place_static(shackles(), x, z, facing_in(x, z))
    # wax pools under the stub clusters and around the candle stands
    def spot(e):
        if e[0] is None: return ring_at(*e[1])
        return ring_at(*polar(e[0], e[1]))
    for e in STUBS:
        x, z = spot(e); y = floor_y(x, z); turn = rng.uniform(0, 6.28)
        wax_pool(0.17); place_static(finish('wax'), x, z, turn, y)
        layout['stubs'].append((round(x, 3), round(y, 3), round(z, 3), round(turn, 3)))
    for s in (-1, 1):
        x, z = ring_at(s * 5.8, 8.3); wax_pool(0.12); place_static(finish('wax'), x + 0.05, z + 0.03, rng.uniform(0, 6.28))
    # breakables: skulls and pots
    for deg, r in SKULLS:
        x, z = ring_at(*polar(deg, r)); layout['skull'].append((round(x, 3), round(floor_y(x, z), 3), round(z, 3), round(facing_in(x, z) + rng.uniform(-1.2, 1.2), 3)))
    for deg, r, k in POTS:
        x, z = ring_at(*polar(deg, r)); layout[f'pot_{k}'].append((round(x, 3), round(floor_y(x, z), 3), round(z, 3), round(rng.uniform(0, 6.28), 3)))
    # banners over the four pews, hung at 7.2 m
    for deg in BANNERS:
        wr = wall_r(deg, 7.0); X, Y = polar(deg, wr - 0.005); x, z = ring_at(X, Y)
        layout['banner'].append((round(x, 3), 7.2, round(z, 3), round(facing_in(x, z), 3)))
    # chains: bottom ~4.1 m in the ambulatory, ~7.6 m under the dome; their tops go up into the vault
    for deg, r in CHAINS:
        x, z = ring_at(*polar(deg, r)); top = ceiling_y(x, z, 3.0)
        layout['chain'].append((round(x, 3), round(top + 0.15, 3), round(z, 3), round(rng.uniform(0, 3), 3), round(top, 3)))
    # roots through the wall and from the dome
    for deg, y0, spread in ROOT_SPOTS: wall_roots(deg, y0, spread)
    hanging_roots(9)
    static.append(finish('roots'))
    # books and loose pages
    for (X, Y), turn, op in BOOKS:
        x, z = ring_at(X, Y); book((x, floor_y(x, z), z), turn, op)
        for _ in range(3):
            px, pz = x + rng.uniform(-0.6, 0.6), z + rng.uniform(-0.6, 0.6); page((px, floor_y(px, pz), pz), rng.uniform(0, 6.28))
    static.append(finish('books'))
    # a torn altar cloth (the banners' red and bell) over the altar top and hanging down its front
    ax, az = ring_at(0, 12.0); front = ray((ax, 0.8, az + 1.5), (0, 0, -1))[0][2]
    top = ray((ax, 2.0, az), (0, -1, 0))[0][1]; nx, rows = 6, []
    for k in range(9): rows.append((az - 0.55 + (front - 0.02 - az + 0.55) * k / 8, top + 0.008))       # over the top
    rows.append((front + 0.015, top - 0.02))
    for k in range(1, 8): rows.append((front + 0.015 + 0.01 * math.sin(k), top - 0.02 - 0.6 * k / 7))     # down the front
    bm = bmesh.new(); vs = []
    for z, y in rows: vs.append([bm.verts.new(B((ax + (i / (nx - 1) - 0.5) * 0.56, y, z))) for i in range(nx)])
    for j in range(len(rows) - 1):
        for i in range(nx - 1): bm.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]))
    bm.verts.index_update(); n = len(rows)
    uv = {vs[j][i].index: (i / (nx - 1), 1 - j / (n - 1)) for j in range(n) for i in range(nx)}
    bm_obj(bm, 'banner', uv=lambda k: uv[k])
    # rag heap in the ambulatory: a cloth dropped over lumps
    hx, hz = ring_at(*polar(340, 12.85)); lumps = [(hx + rng.uniform(-0.25, 0.25), rng.uniform(0.12, 0.25), hz + rng.uniform(-0.2, 0.2), rng.uniform(0.15, 0.3)) for _ in range(5)]
    n = 14; grid = []
    for j in range(n):
        row = []
        for i in range(n):
            x, z = hx - 0.6 + 1.2 * i / (n - 1), hz - 0.6 + 1.2 * j / (n - 1)
            y = max([0.006] + [ly + math.sqrt(max(0, lr * lr - (x - lx) ** 2 - (z - lz) ** 2)) - lr for lx, ly, lz, lr in lumps])
            row.append(y)
        grid.append(row)
    g = np.array(grid); f0 = g.copy()
    for _ in range(6):
        gs = g.copy(); gs[1:-1, 1:-1] = (g[:-2, 1:-1] + g[2:, 1:-1] + g[1:-1, :-2] + g[1:-1, 2:]) / 4; g = np.maximum(gs, f0 * 0.9)
    bm = bmesh.new(); vs = [[bm.verts.new(B((hx - 0.6 + 1.2 * i / (n - 1), g[j, i], hz - 0.6 + 1.2 * j / (n - 1)))) for i in range(n)] for j in range(n)]
    for j in range(n - 1):
        for i in range(n - 1): bm.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]))
    bm.verts.index_update(); uv = {vs[j][i].index: (i / (n - 1), j / (n - 1)) for j in range(n) for i in range(n)}
    bm_obj(bm, 'cloth', uv=lambda k: uv[k]); layout['blockers'].append((round(hx, 3), round(hz, 3), 0.4))
    blob(hx, hz, 1.4, 1.4)
    static.append(finish('cloth_static'))
    # cobwebs: where each column meets the ambulatory vault, the statue and door against the wall, the shackles,
    # the apse corners, behind the pilgrim's head, under Iven's bench
    for X, Y in [(9.62, 4.9), (3.34, 10.27), (-3.34, 10.27), (-9.62, 4.9), (-10.67, -1.69), (-6.35, -8.74), (6.35, -8.74), (10.67, -1.69)]:
        r = math.hypot(X, Y); ox, oy = X / r, Y / r
        x, z = ring_at(X + ox * 1.15, Y + oy * 1.15); top = ceiling_y(x, z, 3.0) or 8.9
        web((x, top - 0.45, z), [(-ox, 0, oy), (0, 1, 0), (oy, 0.2, ox)], 1.2, 0.08)
        web((x, top - 0.45, z), [(-ox, 0, oy), (0, 1, 0), (-oy, 0.2, -ox)], 1.2, 0.08)
    for deg, y, size in [(4, 1.9, 0.8), (356, 1.9, 0.8), (172, 3.2, 0.9), (188, 3.2, 0.9), (194, 1.7, 0.7), (78, 0.35, 0.6), (102, 0.35, 0.6)]:
        wr = wall_r(deg, y); a = math.radians(deg); ox, oy = math.cos(a), math.sin(a)
        x, z = ring_at(*polar(deg, wr - 0.3)); tx, ty = -oy, ox
        web((x, y, z), [(ox, 0, -oy), (tx, 0, -ty), (0, -1 if y < 1 else 1, 0)], size, 0.05)
        web((x, y, z), [(ox, 0, -oy), (-tx, 0, ty), (0, -1 if y < 1 else 1, 0)], size, 0.05)
    for s in (-1, 1): web((-3 + s * 0.75, 0.3, -8.65), [(0, 1, 0), (s * 1, 0, 0), (0, -1, 0.3)], 0.5, 0.03)
    static.append(finish('webs'))
    # one static node: join everything (materials stay separate primitives)
    static = [o for o in static if o]; print('static parts', [o.name for o in static])
    bpy.ops.object.select_all(action='DESELECT')
    for o in static: o.select_set(True)
    bpy.context.view_layer.objects.active = static[0]; bpy.ops.object.join(); st = bpy.context.view_layer.objects.active; st.name = 'dressing_static'
    # runtime nodes at the origin
    nodes = [st, banner(), chain(), skull_node(), pot('a'), pot('b'), stubs()]
    for o in nodes: print(o.name, 'tris', tris(o), 'materials', [m.name for m in o.data.materials])
    out = os.path.join(ASSETS, 'props/chapel/chapel_dressing.glb')
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='AUTO', export_jpeg_quality=85)
    print(out, os.path.getsize(out) // 1024, 'KB')
    write_layout(layout)
def skull_node():
    skull_parts(shatter=True); return finish('skull')
def write_layout(L):
    js = ['/* Generated by production/props/chapel/dressing_build.py: do not edit by hand, rerun the script.',
          '   Game-space placements of the chapel dressing that is placed at runtime (chapel-dressing.js).',
          '   banner, skull, pot_a, pot_b, stubs: [x, y, z, turn]; chain: [x, top y, z, turn, vault y]; blockers: [x, z, r]. */',
          'const DRESSING_LAYOUT = {']
    for k, v in L.items(): js.append(f'  {k}: {[list(e) for e in v]},'.replace("'", '"'))
    js.append('};')
    with open(os.path.join(ROOT, 'src/world/chapel-dressing-layout.js'), 'w') as f: f.write('\n'.join(js) + '\n')
if __name__ == '__main__':
    run()
