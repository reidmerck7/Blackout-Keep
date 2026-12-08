"""Chapel furniture built in Blender from Astra's overview sheet (no Rodin): pew, broken pew, plain bench,
wall sconce, candle stand, and the debris set (fallen bell, chain coil, hymn book, cracked urn).
Boards, bars and rings with bevels, a little warp and wear, box-projected UVs on the chapel kit's PBR
textures (wood, rust, block; 512 px copies embedded). Each prop: origin at the bottom centre (the sconce:
at its wall plate), front toward +z in game space. All in one glb (assets/props/chapel/chapel_furniture.glb), one node per prop, so the textures load once.
Run: python3 -I furniture_build.py [OUT_DIR]"""
import bpy, bmesh, math, random, os, sys
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__))
KIT = os.path.join(HERE, '../../../assets/chapel/kit')
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '../../../assets/props/chapel')
TEX, TILE = 512, {'wood': 1.4, 'rust': 0.8, 'block': 1.2}
G = lambda x, y, z: Vector((x, -z, y))  # game (x, y up, z front) -> Blender

def material(name):
    if name in bpy.data.materials: return bpy.data.materials[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']
    if name in ('wax', 'bronze'):
        b.inputs['Base Color'].default_value = (0.72, 0.66, 0.55, 1) if name == 'wax' else (0.22, 0.2, 0.13, 1)
        b.inputs['Roughness'].default_value = 0.55 if name == 'wax' else 0.5
        b.inputs['Metallic'].default_value = 0.0 if name == 'wax' else 0.85
        return m
    def img(kind, data):
        i = bpy.data.images.load(f'{KIT}/{name}-{kind}.jpg'); i.scale(TEX, TEX)
        if data: i.colorspace_settings.name = 'Non-Color'
        t = N.new('ShaderNodeTexImage'); t.image = i; return t
    col, nor, orm = img('color', False), img('normal', True), img('orm', True)
    L.new(col.outputs[0], b.inputs['Base Color'])
    nm = N.new('ShaderNodeNormalMap'); L.new(nor.outputs[0], nm.inputs['Color']); L.new(nm.outputs[0], b.inputs['Normal'])
    sep = N.new('ShaderNodeSeparateColor'); L.new(orm.outputs[0], sep.inputs[0])
    L.new(sep.outputs[1], b.inputs['Roughness']); L.new(sep.outputs[2], b.inputs['Metallic'])
    return m

parts = []
def obj(bm, mat, bevel=0.0, smooth=False):
    me = bpy.data.meshes.new('p'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(o)
    o.data.materials.append(material(mat))
    if bevel:
        m = o.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = 2; m.limit_method = 'ANGLE'
    for p in me.polygons: p.use_smooth = smooth
    parts.append(o); return o
def place(o, pos, rot=(0, 0, 0)):  # rot: game-space euler (x, y, z) radians, applied x then y then z
    R = Matrix.Rotation(rot[2], 4, 'Y') @ Matrix.Rotation(-rot[1], 4, 'Z') @ Matrix.Rotation(rot[0], 4, 'X')
    o.data.transform(R); o.data.transform(Matrix.Translation(G(*pos))); return o
def box(pos, size, mat='wood', bevel=0.006, rot=(0, 0, 0), warp=0.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co).x) > 0.5], cuts=6 if warp else 0) if warp else None
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.z * size[2] * -1, v.co.y * size[1]))  # x, depth, height
        if warp: v.co.z += warp * math.sin((v.co.x / size[0] + 0.5) * math.pi)
    return place(obj(bm, mat, bevel), pos, rot)
def cyl(pos, r0, r1, h, mat='rust', n=12, rot=(0, 0, 0), smooth=True):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r0, radius2=r1, depth=h)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, h / 2))
    return place(obj(bm, mat, smooth=smooth), pos, rot)
def lathe(pos, prof, mat, n=24, rot=(0, 0, 0)):  # prof: [(radius, height)] bottom to top
    bm = bmesh.new(); rings = []
    for r, h in prof:
        rings.append([bm.verts.new((r * math.cos(a), r * math.sin(a), h)) for a in [i / n * 2 * math.pi for i in range(n)]])
    for a, b in zip(rings, rings[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(list(reversed(rings[0])))
    return place(obj(bm, mat, smooth=True), pos, rot)
def torus(pos, R, r, mat='rust', rot=(0, 0, 0), scale=(1, 1)):
    bm = bmesh.new(); n, m = 12, 6; vs = []
    for i in range(n):
        a = i / n * 2 * math.pi
        vs.append([bm.verts.new(((R + r * math.cos(b)) * math.cos(a) * scale[0], (R + r * math.cos(b)) * math.sin(a) * scale[1], r * math.sin(b))) for b in [j / m * 2 * math.pi for j in range(m)]])
    for i in range(n):
        for j in range(m): bm.faces.new((vs[i][j], vs[(i + 1) % n][j], vs[(i + 1) % n][(j + 1) % m], vs[i][(j + 1) % m]))
    return place(obj(bm, mat, smooth=True), pos, rot)
def bar(a, b, r, mat='rust', n=6):
    A, B = G(*a), G(*b); d = B - A
    o = cyl((0, 0, 0), r, r, d.length, mat, n, smooth=False)
    o.data.transform(Matrix.Translation(A) @ Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4())
    return o

def box_uv(o, tile, swap=False):  # swap: wood grain runs along x (the boards' length)
    me = o.data; uv = me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        n = p.normal; ax = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co
            u, v = [(c.y, c.z), (c.x, c.z), (c.x, c.y)][ax]
            uv.data[li].uv = (v / tile, u / tile) if swap and ax != 0 else (u / tile, v / tile)
def finish(name):  # apply modifiers, UV, join this prop's parts into one named object
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
        m = o.data.materials[0].name; box_uv(o, TILE.get(m, 1.0), m == 'wood'); o.select_set(True)
    bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = name; parts.clear()
    print(name, 'tris', sum(len(p.vertices) - 2 for p in o.data.polygons))

# ---- pew (2.3 m, seat 0.5, back to 1.1): panelled back, carved ends with finials ----
def pew_end(x, broken=False):
    # Side profile, (z, y): a scrolled armrest curving down the front, straight back post.
    prof = [(-0.3, 0), (0.28, 0), (0.28, 0.5), (0.2, 0.56), (0.12, 0.72), (0.0, 0.8), (-0.12, 0.84), (-0.18, 1.12), (-0.3, 1.12)]
    if broken: prof = [(z, min(y, 0.62 + 0.2 * (z + 0.3))) for z, y in prof]
    bm = bmesh.new(); vs = [bm.verts.new(G(-0.035, y, z)) for z, y in prof]; f = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])['geom']
    bmesh.ops.translate(bm, verts=[v for v in ext if isinstance(v, bmesh.types.BMVert)], vec=(0.07, 0, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    place(obj(bm, 'wood', 0.012), (x, 0, 0))
    box((x, 0.32, 0.0), (0.085, 0.24, 0.3), bevel=0.01)                  # raised panel on the end
    if not broken:
        cyl((x, 1.12, -0.24), 0.045, 0.045, 0.05, 'wood', 10); lathe((x, 1.17, -0.24), [(0.045, 0), (0.05, 0.03), (0.03, 0.08), (0.0, 0.1)], 'wood', 10)
def pew(broken=False):
    w = 2.3
    for s in (-1, 1): pew_end(s * w / 2, broken and s > 0)
    if broken:   # seat split and sagging toward the collapsed end, back boards snapped
        box((-0.45, 0.5, 0.02), (1.35, 0.05, 0.46), rot=(0, 0, -0.02), warp=0.01)
        box((0.6, 0.43, 0.04), (0.95, 0.05, 0.46), rot=(0.05, 0.05, -0.16))
        box((-0.2, 0.12, -0.05), (w - 0.1, 0.06, 0.05))
        for k, (y, l, off) in enumerate([(0.68, 1.6, -0.3), (0.84, 1.0, -0.6), (0.98, 0.7, -0.75)]):
            box((off, y, -0.26), (l, 0.13, 0.035), rot=(-0.12, 0, 0.04 * (k - 1)), warp=0.01)
        box((0.7, 0.03, 0.3), (0.8, 0.03, 0.13), rot=(0, 0.5, 0.05))                     # snapped board on the floor
        return
    box((0, 0.5, 0.02), (w, 0.055, 0.46), warp=-0.012)                                  # seat
    box((0, 0.46, 0.24), (w - 0.06, 0.07, 0.04))                                        # seat front rail
    box((0, 0.12, -0.05), (w - 0.1, 0.06, 0.05))                                        # stretcher
    for y, h in ((0.6, 0.06), (1.07, 0.07)): box((0, y, -0.27), (w - 0.06, h, 0.06), rot=(-0.1, 0, 0))  # back rails
    for i in range(5):                                                                  # panels and muntins
        x = -w / 2 + 0.03 + (i + 0.5) * (w - 0.06) / 5
        box((x, 0.835, -0.25), ((w - 0.06) / 5 - 0.07, 0.4, 0.025), rot=(-0.1, 0, 0), bevel=0.012)
    for i in range(6):
        x = -w / 2 + 0.03 + i * (w - 0.06) / 5
        box((x, 0.835, -0.27), (0.06, 0.44, 0.055), rot=(-0.1, 0, 0))
def bench():
    w = 2.3
    box((0, 0.47, 0), (w, 0.06, 0.34), warp=-0.01); box((0, 0.425, 0), (w - 0.5, 0.04, 0.06))
    for s in (-1, 1):
        x = s * (w / 2 - 0.25)
        box((x, 0.22, 0), (0.08, 0.38, 0.26), bevel=0.012)                              # trestle leg
        box((x, 0.03, 0), (0.12, 0.06, 0.36), bevel=0.012)                              # foot
    box((0, 0.14, 0), (w - 0.55, 0.06, 0.05))                                           # stretcher
# ---- iron ----
def candle(pos, h):
    cyl(pos, 0.022, 0.02, h, 'wax', 10); lathe((pos[0], pos[1] - 0.005, pos[2]), [(0.03, 0), (0.033, 0.02), (0.022, 0.04)], 'wax', 10)
def candle_stand(with_candles=True):
    for i in range(3):  # tripod feet curling out
        a = i / 3 * 2 * math.pi
        bar((0, 0.3, 0), (0.28 * math.cos(a), 0.02, 0.28 * math.sin(a)), 0.016)
        cyl((0.3 * math.cos(a), 0, 0.3 * math.sin(a)), 0.035, 0.03, 0.025, n=8)
    torus((0, 0.3, 0), 0.08, 0.012); cyl((0, 0.28, 0), 0.03, 0.03, 0.06, n=8)
    cyl((0, 0.3, 0), 0.016, 0.013, 1.05, n=8)                                           # shaft
    for k in (0.62, 1.0): cyl((0, k, 0), 0.03, 0.03, 0.05, n=8)                          # collars
    for i, a in enumerate((0, math.pi)):
        x = 0.24 * math.cos(a); bar((0, 1.0, 0), (x * 0.6, 1.06, 0), 0.011); bar((x * 0.6, 1.06, 0), (x, 1.12, 0), 0.011)
    for x, y in [(0, 1.35), (0.24, 1.12), (-0.24, 1.12)]:
        lathe((x, y, 0), [(0.0, 0), (0.07, 0.005), (0.085, 0.025), (0.08, 0.03), (0.06, 0.01), (0.0, 0.012)], 'rust', 14)
        lathe((x, y + 0.012, 0), [(0.065, 0), (0.06, 0.012), (0.03, 0.02), (0.0, 0.02)], 'wax', 12)   # wax crust
        if with_candles: candle((x, y + 0.02, 0), 0.12 + random.random() * 0.12)
def sconce():  # origin at the wall plate's centre line on the wall, +z out of the wall
    box((0, 0.12, 0.02), (0.12, 0.6, 0.035), 'rust', 0.004)
    for y in (-0.12, 0.36): cyl((0, y, 0.04), 0.014, 0.012, 0.012, n=8, rot=(math.pi / 2, 0, 0))   # rivets
    bar((0, 0.33, 0.03), (0, 0.38, 0.32), 0.016); bar((0, -0.08, 0.03), (0, 0.32, 0.22), 0.012)  # arm, brace
    for i in range(6):  # the cage
        a = i / 6 * 2 * math.pi; x, z = 0.07 * math.cos(a), 0.32 + 0.07 * math.sin(a)
        bar((x * 0.5, 0.42, 0.32 + (z - 0.32) * 0.5), (x * 1.3, 0.66, 0.32 + (z - 0.32) * 1.3), 0.007)
    for y, r in ((0.42, 0.04), (0.66, 0.09)): torus((0, y, 0.32), r, 0.008)
    cyl((0, 0.38, 0.32), 0.03, 0.035, 0.32, 'wood', 10)                                   # the torch stub
# ---- debris ----
def debris():
    # fallen bell on its side
    lathe((-0.75, 0.28, 0), [(0.0, 0), (0.12, 0.0), (0.15, 0.03), (0.16, 0.12), (0.17, 0.25), (0.2, 0.36), (0.27, 0.46), (0.31, 0.52), (0.3, 0.54), (0.26, 0.5), (0.17, 0.38), (0.14, 0.2), (0.13, 0.05), (0.0, 0.04)], 'bronze', 28, rot=(0, 0, math.pi / 2 - 0.25))
    torus((-0.78, 0.25, 0), 0.05, 0.015, rot=(0, 0, math.pi / 2 - 0.25))
    a = 0.0
    for i in range(34):  # chain coil: a loose spiral of links, alternate links stood on edge
        r = 0.08 + 0.006 * i; a += 0.075 / r
        torus((0.05 + r * math.cos(a), 0.02 + (0.012 if i % 2 else 0), r * math.sin(a)), 0.032, 0.009, rot=(math.pi / 2 * (i % 2), -a + math.pi / 2, 0), scale=(1.6, 1))
    # hymn book: covers and page block, splayed
    box((0.5, 0.01, 0.12), (0.2, 0.012, 0.27), 'wood', 0.003, rot=(0, 0.3, 0)); box((0.5, 0.035, 0.12), (0.19, 0.035, 0.26), 'wax', 0.003, rot=(0, 0.3, 0))
    box((0.5, 0.06, 0.12), (0.2, 0.012, 0.27), 'wood', 0.003, rot=(0, 0.3, 0.06))
    # cracked urn
    lathe((0.95, 0, -0.05), [(0.0, 0), (0.08, 0), (0.1, 0.02), (0.15, 0.12), (0.16, 0.22), (0.12, 0.33), (0.07, 0.38), (0.08, 0.42), (0.07, 0.42), (0.05, 0.38)], 'block', 20)
if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); random.seed(7)
    for name, fn in [('pew', pew), ('pew_broken', lambda: pew(True)), ('bench', bench), ('candle_stand', candle_stand),
                     ('sconce', sconce), ('debris', debris)]:
        fn(); finish(name)
    os.makedirs(OUT, exist_ok=True); path = os.path.join(OUT, 'chapel_furniture.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=85)
    print(path, os.path.getsize(path) // 1024, 'KB')
