"""Iven: import raw Hunyuan mesh, orient/scale, decimate, unwrap, project concept views, bake a colour texture."""
import bpy, json, math, bmesh
from mathutils import Vector
SRC='/home/claude/models/iven_raw.glb'; HEIGHT=2.05; FACES=30000
BB=json.load(open('/home/claude/blackout-keep/production/characters/iven/iven_bbox.json'))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
ob=[o for o in bpy.context.scene.objects if o.type=='MESH'][0]; ob.name='Iven'
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=ob; ob.select_set(True)
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
for o in list(bpy.context.scene.objects):
    if o is not ob: bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
me=ob.data
zs=[v.co.z for v in me.vertices]; s=HEIGHT/(max(zs)-min(zs)); zmin=min(zs)
for v in me.vertices: v.co=Vector((v.co.x*s, v.co.y*s, (v.co.z-zmin)*s))
cx=(max(v.co.x for v in me.vertices)+min(v.co.x for v in me.vertices))/2
cy=(max(v.co.y for v in me.vertices)+min(v.co.y for v in me.vertices))/2
for v in me.vertices: v.co.x-=cx; v.co.y-=cy
me.update()
# merge duplicates and decimate
bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(me); bm.free()
mod=ob.modifiers.new('dec','DECIMATE'); mod.ratio=FACES/len(me.polygons); bpy.ops.object.modifier_apply(modifier='dec')
bpy.ops.object.shade_smooth()
print('faces after decimate', len(me.polygons), 'verts', len(me.vertices))
# projection UVs per view
xs=[v.co.x for v in me.vertices]; ys=[v.co.y for v in me.vertices]; H=HEIGHT
def setup_uv(name, horiz, sign, bb):
    x0,y0,x1,y1,W,Hh=bb
    hv=[sign*horiz(v.co) for v in me.vertices]; hc=(max(hv)+min(hv))/2
    scale=(y1-y0)/H   # px per metre
    bc=(x0+x1)/2
    uv=me.uv_layers.new(name=name)
    for loop in me.loops:
        co=me.vertices[loop.vertex_index].co
        px=bc+(sign*horiz(co)-hc)*scale; py=y1-co.z*scale
        uv.data[loop.index].uv=(px/W, 1-py/Hh)
setup_uv('front', lambda c:c.x, 1, BB['front'])
setup_uv('back', lambda c:c.x, -1, BB['back'])
setup_uv('left', lambda c:c.y, 1, BB['left'])
setup_uv('right', lambda c:c.y, -1, BB['right'])
# bake UV
uv=me.uv_layers.new(name='bake'); me.uv_layers.active=uv
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.003)
bpy.ops.object.mode_set(mode='OBJECT')
# material: blend four projected images by normal
mat=bpy.data.materials.new('IvenBake'); mat.use_nodes=True; nt=mat.node_tree; N=nt.nodes; L=nt.links
for n in list(N): N.remove(n)
out=N.new('ShaderNodeOutputMaterial'); emit=N.new('ShaderNodeEmission'); L.new(emit.outputs[0], out.inputs[0])
geo=N.new('ShaderNodeNewGeometry'); sep=N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Normal'], sep.inputs[0])
def weight(comp, sign):
    m=N.new('ShaderNodeMath'); m.operation='MULTIPLY'; m.inputs[1].default_value=sign; L.new(sep.outputs[comp], m.inputs[0])
    mx=N.new('ShaderNodeMath'); mx.operation='MAXIMUM'; mx.inputs[1].default_value=0.0; L.new(m.outputs[0], mx.inputs[0])
    pw=N.new('ShaderNodeMath'); pw.operation='POWER'; pw.inputs[1].default_value=10.0; L.new(mx.outputs[0], pw.inputs[0])
    ad=N.new('ShaderNodeMath'); ad.operation='ADD'; ad.inputs[1].default_value=0.02; L.new(pw.outputs[0], ad.inputs[0])
    return ad
views={'front':('Y',-1),'back':('Y',1),'left':('X',1),'right':('X',-1)}
acc=None; wsum=None
for name,(comp,sign) in views.items():
    img=bpy.data.images.load(f'/home/claude/turnarounds/Iven_{"side" if name=="right" else name}.png')
    tex=N.new('ShaderNodeTexImage'); tex.image=img; tex.extension='EXTEND'
    uvn=N.new('ShaderNodeUVMap'); uvn.uv_map=name; L.new(uvn.outputs[0], tex.inputs[0])
    w=weight(comp,sign)
    mul=N.new('ShaderNodeVectorMath'); mul.operation='SCALE'; L.new(tex.outputs['Color'], mul.inputs[0]); L.new(w.outputs[0], mul.inputs['Scale'])
    if acc is None: acc, wsum = mul, w
    else:
        a=N.new('ShaderNodeVectorMath'); a.operation='ADD'; L.new(acc.outputs[0], a.inputs[0]); L.new(mul.outputs[0], a.inputs[1]); acc=a
        ws=N.new('ShaderNodeMath'); ws.operation='ADD'; L.new(wsum.outputs[0], ws.inputs[0]); L.new(w.outputs[0], ws.inputs[1]); wsum=ws
inv=N.new('ShaderNodeMath'); inv.operation='DIVIDE'; inv.inputs[0].default_value=1.0; L.new(wsum.outputs[0], inv.inputs[1])
fin=N.new('ShaderNodeVectorMath'); fin.operation='SCALE'; L.new(acc.outputs[0], fin.inputs[0]); L.new(inv.outputs[0], fin.inputs['Scale'])
L.new(fin.outputs[0], emit.inputs['Color'])
target=bpy.data.images.new('iven_color', 2048, 2048); tn=N.new('ShaderNodeTexImage'); tn.image=target; N.active=tn
ob.data.materials.clear(); ob.data.materials.append(mat)
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=1
sc.render.bake.margin=8
bpy.ops.object.bake(type='EMIT')
target.filepath_raw='/home/claude/models/iven_color.png'; target.file_format='PNG'; target.save()
for n in ('front','back','left','right'): me.uv_layers.remove(me.uv_layers[n])
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/models/iven_textured.blend')
print('baked')
