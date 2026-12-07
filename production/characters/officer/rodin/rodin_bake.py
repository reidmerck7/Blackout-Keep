"""Rodin officer: weld, decimate, new UVs, bake colour / metal-rough / normal / AO from the high-poly PBR model."""
import os
WORK = os.environ.get('RODIN_WORK', '/home/claude/models/rodin/')  # working folder (bakes, .blend files)
SRC = os.environ.get('RODIN_SRC', WORK + 'base_basic_pbr.glb')  # Rodin's PBR export (not in the repo)
import bpy, sys, time, bmesh
RES=int(sys.argv[1]) if len(sys.argv)>1 else 2048
TRIS=int(sys.argv[2]) if len(sys.argv)>2 else 45000
OUT=WORK
t0=time.time()
def log(*a): print('[bake]',round(time.time()-t0),'s',*a,flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
hi=bpy.data.objects['model']; hi.name='High'
lo=hi.copy(); lo.data=hi.data.copy(); lo.name='Officer'; bpy.context.collection.objects.link(lo)
lo.data.materials.clear()
bm=bmesh.new(); bm.from_mesh(lo.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(lo.data); bm.free()
log('welded verts',len(lo.data.vertices))
bpy.context.view_layer.objects.active=lo
for o in bpy.context.selected_objects: o.select_set(False)
lo.select_set(True)
m=lo.modifiers.new('d','DECIMATE'); m.ratio=TRIS/len(lo.data.polygons); m.use_collapse_triangulate=True
bpy.ops.object.modifier_apply(modifier='d')
log('decimated',len(lo.data.polygons))
import numpy as np, xatlas
me=lo.data
vs=np.array([v.co[:] for v in me.vertices],dtype=np.float32)
fs=np.array([p.vertices[:] for p in me.polygons],dtype=np.uint32)
atlas=xatlas.Atlas(); atlas.add_mesh(vs,fs)
co=xatlas.ChartOptions(); co.max_iterations=4
po=xatlas.PackOptions(); po.resolution=RES; po.padding=6; po.bilinear=True; po.bruteForce=False
atlas.generate(co,po)
vmap,idx,uvs=atlas[0]
log('xatlas charts',atlas.chart_count,'verts',len(vmap))
while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
uvl=me.uv_layers.new(name='UVMap')
flat=uvs[idx.reshape(-1)]
uvl.data.foreach_set('uv',flat.astype(np.float32).ravel())
for p in lo.data.polygons: p.use_smooth=True
log('unwrapped')
# Low-poly bake material with one image node per pass.
mat=bpy.data.materials.new('OfficerMat'); mat.use_nodes=True; lo.data.materials.append(mat)
N=mat.node_tree.nodes
def target(name, noncolor):
    img=bpy.data.images.new(name,RES,RES,alpha=False,float_buffer=False)
    if noncolor: img.colorspace_settings.name='Non-Color'
    return img
tex=N.new('ShaderNodeTexImage'); N.active=tex; tex.select=True
# High-poly material: find its image nodes so we can emit them raw.
hm=hi.data.materials[0]; HN=hm.node_tree.nodes; HL=hm.node_tree.links
imgs={n.image.name:n for n in HN if n.type=='TEX_IMAGE'}
log('high images',list(imgs))
out=[n for n in HN if n.type=='OUTPUT_MATERIAL'][0]
bsdf_link=out.inputs['Surface'].links[0]
bsdf=bsdf_link.from_node
emit=HN.new('ShaderNodeEmission')
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'
bk=sc.render.bake; bk.use_selected_to_active=True; bk.cage_extrusion=0.02; bk.max_ray_distance=0.06; bk.margin=8
def select_pair():
    for o in bpy.context.view_layer.objects: o.select_set(False)
    hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active=lo
def save(img, fn):
    img.filepath_raw=OUT+fn; img.file_format='PNG'; img.save(); log('saved',fn)
def bake_emit(src_name, out_name, noncolor):
    for l in list(emit.inputs['Color'].links): HL.remove(l)
    for l in list(out.inputs['Surface'].links): HL.remove(l)
    src=imgs[src_name]; HL.new(src.outputs['Color'], emit.inputs['Color']); HL.new(emit.outputs[0], out.inputs['Surface'])
    img=target(out_name, noncolor); tex.image=img
    sc.cycles.samples=4; select_pair()
    bpy.ops.object.bake(type='EMIT'); save(img, out_name+'.png')
# Images in the high material: make the metal-rough one pass through raw.
for n in imgs.values():
    if 'metal' in n.image.name or 'normal' in n.image.name: n.image.colorspace_settings.name='Non-Color'
bake_emit([k for k in imgs if 'diffuse' in k][0], 'officer_color', False)
bake_emit([k for k in imgs if 'metal' in k][0], 'officer_mr', True)
# Normal: restore the real BSDF (with Rodin's normal map) and bake tangent-space normals.
for l in list(out.inputs['Surface'].links): HL.remove(l)
HL.new(bsdf.outputs[0], out.inputs['Surface'])
img=target('officer_normal', True); tex.image=img; sc.cycles.samples=4; select_pair()
bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT'); save(img,'officer_normal.png')
# AO on the low-poly itself.
bk.use_selected_to_active=False
img=target('officer_ao', True); tex.image=img; sc.cycles.samples=int(sys.argv[3]) if len(sys.argv)>3 else 48
sc.world=bpy.data.worlds.new('w'); bpy.context.scene.world.light_settings.distance=0.25
for o in bpy.context.view_layer.objects: o.select_set(False)
lo.select_set(True); bpy.context.view_layer.objects.active=lo
hi.hide_render=True
bpy.ops.object.bake(type='AO'); save(img,'officer_ao.png')
bpy.data.objects.remove(hi)
bpy.ops.wm.save_as_mainfile(filepath=OUT+'officer_baked.blend')
log('done')
