"""Campfire rest point, its seat log, and the heal flask, built in Blender (0.40.0, rebuilt for detail after
Reid's review: "held to the same standard visually as everything else"). One glb, three nodes:
  campfire  a ring of sculpted fieldstones (displaced, Poly Haven rock_boulder_dry) half sunk in a bed of ash
            and burnt ground (burned_ground_01), five split logs leaned into a cone with bark (bark_brown_02),
            charred, ember-lit tips (material "char": the bark's crevices glow, char_emit.jpg), two burnt ends
            and a heap of coals in the middle. Origin at the floor centre. The flame is drawn in the game.
  log       a felled trunk to sit on (1.35 m, r 0.22): bark, cut end grain (endgrain_diff.jpg), a snapped
            branch stub, resting on two chocks. Length along x, origin at the floor under its middle.
  flask     a flat-bellied glass flask (material "glass"), amber liquid ("liquid"), bronze collar and foot
            ring, leather cord wrapped round the neck, cork under a red wax seal. Origin at the base.
Textures: Poly Haven (CC0) in tex/, plus endgrain_diff.jpg and char_emit.jpg made from them.
Run: python3 -I campfire_build.py [OUT_DIR]"""
import bpy, bmesh, math, random, os, sys
from mathutils import Vector, Matrix, noise
HERE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(HERE, 'tex')
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '../../../assets/props')
G = lambda x, y, z: Vector((x, -z, y))  # game (x, y up, z front) -> Blender
SIZE = 1024

def image(name, data):
    i = bpy.data.images.load(os.path.join(TEX, name))
    if i.size[0] > SIZE: i.scale(SIZE, SIZE)
    if data: i.colorspace_settings.name = 'Non-Color'
    i.file_format = 'JPEG'
    return i

def material(name, prefix=None, color=None, rough=0.8, metal=0.0, emit=None, emit_tex=None, alpha=1.0, normal=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if color: b.inputs['Base Color'].default_value = (*color, 1)
    if prefix:
        def tex(kind, data):
            t = N.new('ShaderNodeTexImage'); t.image = image(f'{prefix}_{kind}.jpg', data); return t
        if not color: L.new(tex('diff', False).outputs[0], b.inputs['Base Color'])
        nm = N.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = normal
        L.new(tex('nor_gl', True).outputs[0], nm.inputs['Color']); L.new(nm.outputs[0], b.inputs['Normal'])
        sep = N.new('ShaderNodeSeparateColor'); L.new(tex('arm', True).outputs[0], sep.inputs[0])
        L.new(sep.outputs[1], b.inputs['Roughness']); L.new(sep.outputs[2], b.inputs['Metallic'])
    if emit_tex:
        t = N.new('ShaderNodeTexImage'); t.image = image(emit_tex, False)
        L.new(t.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.0
    elif emit:
        b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 1.0
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha; m.blend_method = 'BLEND'
    return m

def endgrain():
    m = bpy.data.materials.new('endgrain'); m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']
    t = N.new('ShaderNodeTexImage'); t.image = image('endgrain_diff.jpg', False)
    L.new(t.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 0.85
    return m

parts = []
def new_obj(bm, mats):
    me = bpy.data.meshes.new('p'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(o)
    for m in mats: o.data.materials.append(bpy.data.materials[m])
    for p in me.polygons: p.use_smooth = True
    parts.append(o); return o

def box_uv(bm, tile, layer):
    for f in bm.faces:
        n = f.normal; ax = max(range(3), key=lambda i: abs(n[i]))
        for l in f.loops:
            c = l.vert.co; u, v = [(c.y, c.z), (c.x, c.z), (c.x, c.y)][ax]
            l[layer].uv = (u / tile, v / tile)

def rock(pos, size, seed, turn=0.0, sink=0.25, mat='rock', sub=3):
    """A fieldstone: an icosphere pushed out by layered noise, flattened faces, a flat bed."""
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
    off = Vector((seed * 3.1, seed * 1.7, seed * 2.3))
    for v in bm.verts:
        n = v.co.normalized()
        k = 1 + 0.32 * noise.fractal(n * 0.9 + off, 0.6, 2.0, 3) + 0.06 * noise.noise(n * 4.5 + off)
        # facets: pull toward a few planes so it reads as broken stone, not a blob
        for pl in (Vector((0.6, 0.2, 0.75)), Vector((-0.7, 0.4, 0.5)), Vector((0.1, -0.8, 0.55))):
            d = n.dot(pl.normalized())
            if d > 0.72: k *= 1 - 0.35 * (d - 0.72)
        p = Vector((n.x * size[0], n.y * size[2], n.z * size[1])) * k
        p.z = max(p.z, -size[1] * sink)  # flat bed
        v.co = p
    uv = bm.loops.layers.uv.new('UVMap'); box_uv(bm, 0.45, uv)
    o = new_obj(bm, [mat])
    o.data.transform(Matrix.Rotation(turn, 4, 'Z')); o.data.transform(Matrix.Translation(G(*pos)))
    return o

def log(a, b, r, seed, mats=('bark',), char_from=None, caps=True, split=False, sides=14, rings=None):
    """A log from a to b (game space): an irregular bark tube with cylindrical UVs, end grain caps.
    char_from: fraction along the log past which faces take material 1 (charred, ember cracks)."""
    A, B = G(*a), G(*b); d = B - A; length = d.length
    rings = rings or max(4, int(length / 0.05))
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('UVMap'); off = Vector((seed, seed * 0.7, seed * 1.3))
    grid = []
    for i in range(rings + 1):
        t = i / rings; row = []
        for j in range(sides):
            ang = j / sides * 2 * math.pi
            rr = r * (1 + 0.08 * noise.noise(Vector((math.cos(ang) * 2, math.sin(ang) * 2, t * length * 6)) + off))
            rr *= 1 - 0.06 * t  # taper
            if split and math.cos(ang) > 0.55: rr *= 0.55 / max(0.55, math.cos(ang)) * 0.95  # a split face
            row.append(bm.verts.new((rr * math.cos(ang), rr * math.sin(ang), t * length)))
        grid.append(row)
    for i in range(rings):
        t = (i + 0.5) / rings
        for j in range(sides):
            f = bm.faces.new((grid[i][j], grid[i][(j + 1) % sides], grid[i + 1][(j + 1) % sides], grid[i + 1][j]))
            f.material_index = 1 if (char_from is not None and t > char_from) else 0
            for l, (ii, jj) in zip(f.loops, ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))):
                l[uv].uv = (jj / sides * 2 * math.pi * r / 0.5, ii / rings * length / 0.5)
    if caps:
        for ii, rev in ((0, True), (rings, False)):
            ring = grid[ii][::-1] if rev else grid[ii]
            f = bm.faces.new(ring); f.material_index = len(mats) - 1 if 'endgrain' in mats else 0
            for l in f.loops:
                c = l.vert.co; l[uv].uv = (0.5 + c.x / (2.2 * r), 0.5 + c.y / (2.2 * r))
    o = new_obj(bm, list(mats))
    o.data.transform(Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4())
    o.data.transform(Matrix.Translation(A))
    return o

def disc(pos, R, mat, seed, segs=40, rings=10, dip=0.02, tile=0.6):
    """Ash bed: a low mound, displaced, its rim sunk under the floor."""
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('UVMap'); off = Vector((seed, seed, 0))
    center = bm.verts.new((0, 0, 0.035)); prev = None; rows = []
    for i in range(1, rings + 1):
        t = i / rings; row = []
        for j in range(segs):
            a = j / segs * 2 * math.pi; rr = R * t * (1 + 0.1 * noise.noise(Vector((math.cos(a) * 2, math.sin(a) * 2, 0)) + off))
            h = 0.035 * (1 - t * t) + 0.012 * noise.noise(Vector((rr * math.cos(a) * 8, rr * math.sin(a) * 8, 1)) + off) - dip * max(0, t - 0.8) / 0.2
            row.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), h)))
        rows.append(row)
    for j in range(segs): bm.faces.new((center, rows[0][j], rows[0][(j + 1) % segs]))
    for i in range(rings - 1):
        for j in range(segs): bm.faces.new((rows[i][j], rows[i + 1][j], rows[i + 1][(j + 1) % segs], rows[i][(j + 1) % segs]))
    for f in bm.faces:
        for l in f.loops: l[uv].uv = (l.vert.co.x / tile, l.vert.co.y / tile)
    o = new_obj(bm, [mat]); o.data.transform(Matrix.Translation(G(*pos))); return o

def finish(name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = name; parts.clear()
    print(name, 'tris', sum(len(p.vertices) - 2 for p in o.data.polygons))

def campfire():
    rnd = random.Random(11)
    disc((0, 0, 0), 0.62, 'ash', 2)
    n = 12
    for i in range(n):  # the stone ring
        a = i / n * 2 * math.pi + rnd.uniform(-0.1, 0.1); r = 0.56 + rnd.uniform(-0.04, 0.05); s = rnd.uniform(0.1, 0.15)
        rock((r * math.cos(a), 0.02, r * math.sin(a)), (s * rnd.uniform(1.1, 1.5), s * rnd.uniform(0.65, 0.9), s), i + 1, turn=-a + rnd.uniform(-0.3, 0.3))
    for i in range(5):  # split logs leaned into a cone, charred toward the fire
        a = i / 5 * 2 * math.pi + 0.4 + rnd.uniform(-0.15, 0.15); r0 = 0.36
        foot = (r0 * math.cos(a), 0.035, r0 * math.sin(a))
        top = (0.06 * math.cos(a + 2.4), 0.5 + rnd.uniform(-0.04, 0.05), 0.06 * math.sin(a + 2.4))
        log(foot, top, rnd.uniform(0.04, 0.052), 10 + i, ('bark', 'char', 'endgrain'), char_from=0.45, split=i % 2 == 0)
    for a in (1.0, 3.9):  # burnt ends fallen in the ash
        log((0.3 * math.cos(a), 0.045, 0.3 * math.sin(a)), (0.06 * math.cos(a + 0.5), 0.05, 0.06 * math.sin(a + 0.5)), 0.042, 20 + a, ('bark', 'char', 'endgrain'), char_from=0.25)
    for i in range(22):  # coals, glowing in their cracks
        a = rnd.uniform(0, 2 * math.pi); r = rnd.uniform(0, 0.2); s = rnd.uniform(0.025, 0.045)
        rock((r * math.cos(a), 0.03, r * math.sin(a)), (s * 1.3, s * 0.8, s), 40 + i, turn=rnd.uniform(0, 6), mat='char', sub=2)

def seat_log():
    L, R = 1.35, 0.22
    for x in (-0.42, 0.42):  # chocks under it
        rock((x, 0.02, 0.0), (0.12, 0.1, 0.1), 60 + x * 10, turn=0.4)
    log((-L / 2, R + 0.06, 0.0), (L / 2, R + 0.06, 0.02), R, 70, ('bark', 'endgrain'), sides=24, rings=28)
    log((0.15, R * 1.7 + 0.06, -0.05), (0.27, R * 1.7 + 0.2, -0.16), 0.045, 71, ('bark', 'endgrain'))  # snapped branch stub, on the back side

def flask():
    glass = [(0.0, 0), (0.028, 0), (0.036, 0.004), (0.044, 0.016), (0.048, 0.04), (0.046, 0.066), (0.038, 0.084), (0.024, 0.097),
             (0.014, 0.106), (0.012, 0.135), (0.015, 0.14), (0.0, 0.14)]
    lathe(glass, 'glass', 28)
    lathe([(0.0, 0.006), (0.04, 0.006), (0.044, 0.04), (0.042, 0.064), (0.034, 0.078), (0.0, 0.078)], 'liquid', 20)
    lathe([(0.03, -0.001), (0.039, -0.001), (0.041, 0.008), (0.033, 0.01)], 'bronze', 28)          # foot ring
    lathe([(0.0145, 0.12), (0.019, 0.121), (0.02, 0.133), (0.0165, 0.135)], 'bronze', 20)         # collar
    lathe([(0.0, 0.135), (0.0108, 0.135), (0.0118, 0.162), (0.0, 0.164)], 'cork', 14)              # cork
    lathe([(0.0, 0.158), (0.016, 0.158), (0.019, 0.166), (0.012, 0.174), (0.0, 0.176)], 'wax', 16)  # wax seal
    for k in range(5):  # leather cord wound round the neck
        torus((0, 0.104 + k * 0.0032, 0), 0.0138 + 0.0004 * k, 0.0021, 'leather')
    bar((0.014, 0.11, 0.0), (0.03, 0.06, 0.012), 0.0018, 'leather'); bar((0.03, 0.06, 0.012), (0.036, 0.035, 0.022), 0.0018, 'leather')  # tail of the cord

def lathe(prof, mat, n=24):
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('UVMap'); rings = []
    for r, h in prof:
        rings.append([bm.verts.new((r * math.cos(a), r * math.sin(a), h)) for a in [i / n * 2 * math.pi for i in range(n)]])
    for ri, (a, b) in enumerate(zip(rings, rings[1:])):
        for i in range(n):
            f = bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
            for l, (u, v) in zip(f.loops, ((i, ri), (i + 1, ri), (i + 1, ri + 1), (i, ri + 1))): l[uv].uv = (u / n, v / len(prof))
    bm.faces.new(list(reversed(rings[0])))
    return new_obj(bm, [mat])
def torus(pos, R, r, mat):
    bm = bmesh.new(); n, m = 20, 6; vs = []
    for i in range(n):
        a = i / n * 2 * math.pi
        vs.append([bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b))) for b in [j / m * 2 * math.pi for j in range(m)]])
    for i in range(n):
        for j in range(m): bm.faces.new((vs[i][j], vs[(i + 1) % n][j], vs[(i + 1) % n][(j + 1) % m], vs[i][(j + 1) % m]))
    o = new_obj(bm, [mat]); o.data.transform(Matrix.Translation(G(*pos))); return o
def bar(a, b, r, mat):
    A, B = G(*a), G(*b); d = B - A
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=r, radius2=r, depth=d.length)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, d.length / 2))
    o = new_obj(bm, [mat])
    o.data.transform(Matrix.Translation(A) @ Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4())
    return o

if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    material('rock', 'rock_boulder_dry'); material('bark', 'bark_brown_02', normal=1.4)
    material('char', 'bark_brown_02', color=(0.045, 0.038, 0.032), rough=0.95, emit_tex='char_emit.jpg', normal=1.6)
    material('ash', 'burned_ground_01'); endgrain()
    material('glass', color=(0.78, 0.84, 0.82), rough=0.06, alpha=0.32)
    material('liquid', color=(0.85, 0.42, 0.1), rough=0.25, emit=(0.75, 0.32, 0.06))
    material('bronze', color=(0.36, 0.26, 0.14), rough=0.38, metal=1.0)
    material('cork', color=(0.45, 0.33, 0.21), rough=0.9); material('wax', color=(0.38, 0.05, 0.04), rough=0.45)
    material('leather', color=(0.2, 0.12, 0.07), rough=0.7)
    for name, fn in [('campfire', campfire), ('log', seat_log), ('flask', flask)]:
        fn(); finish(name)
    os.makedirs(OUT, exist_ok=True); path = os.path.join(OUT, 'campfire.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=86)
    print(path, os.path.getsize(path) // 1024, 'KB')
