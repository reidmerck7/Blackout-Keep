"""The great bell's clapper, Iven's weapon. Built and baked in Blender, exported to assets/props/clapper.glb.
Frame: origin at Iven's lead grip, +z (glTF +y) toward the eye where the chain is made fast, -z toward the
bulb. Sizes are for the 2.05 m model; the game scales it with Iven (IVEN_SIZE).
Parts: forged eye and boss, a square (octagonal) hammered shank, a leather-wrapped grip bound with rope,
iron collars, the pear-shaped bulb that strikes the bell, and the short flight below it.
Run: python3 -I clapper_build.py [out.glb]"""
import bpy, bmesh, math, sys, os, random
from mathutils import Vector, Matrix, noise
OUT=sys.argv[1] if len(sys.argv)>1 else os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../assets/props/clapper.glb')
RES=1024
random.seed(3)
bpy.ops.wm.read_factory_settings(use_empty=True)
col=bpy.context.collection
def mesh_obj(name,bm,mat):
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new(name,me); col.objects.link(o)
    o.data.materials.append(mat); return o
def lathe(name,prof,seg,mat,z0=0,facet=0.0):
    """Surface of revolution around z from (r,z) points (top to bottom)."""
    bm=bmesh.new(); rings=[]
    for r,z in prof:
        ring=[]
        for i in range(seg):
            a=2*math.pi*i/seg; rr=r*(1+facet*noise.noise(Vector((math.cos(a)*3,math.sin(a)*3,(z+z0)*9))))
            ring.append(bm.verts.new((rr*math.cos(a),rr*math.sin(a),z+z0)))
        rings.append(ring)
    for a,b in zip(rings,rings[1:]):
        for i in range(seg): bm.faces.new((a[i],a[(i+1)%seg],b[(i+1)%seg],b[i]))
    for ring,flip in ((rings[0],False),(rings[-1],True)):
        f=bm.faces.new(ring if not flip else ring[::-1])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    return mesh_obj(name,bm,mat)
def torus(name,R,r,loc,rot,mat,seg=(20,8),scale=(1,1,1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,major_segments=seg[0],minor_segments=seg[1],location=loc,rotation=rot)
    o=bpy.context.active_object; o.name=name; o.scale=scale; o.data.materials.append(mat); return o
# ---------- materials (procedural, baked below) ----------
def iron_mat():
    m=bpy.data.materials.new('Iron'); m.use_nodes=True; N=m.node_tree.nodes; L=m.node_tree.links
    b=N['Principled BSDF']
    tc=N.new('ShaderNodeTexCoord')
    n1=N.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value=13; n1.inputs['Detail'].default_value=10; n1.inputs['Roughness'].default_value=0.62
    L.new(tc.outputs['Object'],n1.inputs['Vector'])
    n2=N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=60; n2.inputs['Detail'].default_value=6
    L.new(tc.outputs['Object'],n2.inputs['Vector'])
    rust=N.new('ShaderNodeMapRange'); rust.inputs['From Min'].default_value=0.5; rust.inputs['From Max'].default_value=0.66
    L.new(n1.outputs['Fac'],rust.inputs['Value'])
    # worn bright metal on edges (pointiness) and the strike band of the bulb (attribute 'strike')
    geo=N.new('ShaderNodeNewGeometry')
    edge=N.new('ShaderNodeMapRange'); edge.inputs['From Min'].default_value=0.52; edge.inputs['From Max'].default_value=0.6
    L.new(geo.outputs['Pointiness'],edge.inputs['Value'])
    at=N.new('ShaderNodeAttribute'); at.attribute_name='wear'
    wear=N.new('ShaderNodeMath'); wear.operation='MAXIMUM'; L.new(edge.outputs[0],wear.inputs[0]); L.new(at.outputs['Fac'],wear.inputs[1])
    nowear=N.new('ShaderNodeMath'); nowear.operation='SUBTRACT'; nowear.inputs[0].default_value=1; L.new(wear.outputs[0],nowear.inputs[1])
    rustk=N.new('ShaderNodeMath'); rustk.operation='MULTIPLY'; L.new(rust.outputs[0],rustk.inputs[0]); L.new(nowear.outputs[0],rustk.inputs[1])
    c1=N.new('ShaderNodeMix'); c1.data_type='RGBA'
    c1.inputs['A'].default_value=(0.055,0.052,0.05,1); c1.inputs['B'].default_value=(0.2,0.075,0.03,1)
    L.new(rustk.outputs[0],c1.inputs['Factor'])
    dark=N.new('ShaderNodeMix'); dark.data_type='RGBA'; dark.blend_type='MULTIPLY'; dark.inputs['Factor'].default_value=0.5
    L.new(c1.outputs['Result'],dark.inputs['A']); L.new(n2.outputs['Color'],dark.inputs['B'])
    c2=N.new('ShaderNodeMix'); c2.data_type='RGBA'; c2.inputs['B'].default_value=(0.32,0.3,0.28,1)
    L.new(dark.outputs['Result'],c2.inputs['A']); L.new(wear.outputs[0],c2.inputs['Factor'])
    L.new(c2.outputs['Result'],b.inputs['Base Color'])
    met=N.new('ShaderNodeMath'); met.operation='SUBTRACT'; met.inputs[0].default_value=1; L.new(rustk.outputs[0],met.inputs[1])
    L.new(met.outputs[0],b.inputs['Metallic'])
    rg=N.new('ShaderNodeMapRange'); rg.inputs['To Min'].default_value=0.62; rg.inputs['To Max'].default_value=0.93
    L.new(rustk.outputs[0],rg.inputs['Value'])
    rw=N.new('ShaderNodeMix'); rw.data_type='FLOAT'; rw.inputs['B'].default_value=0.32
    L.new(rg.outputs[0],rw.inputs['A']); L.new(wear.outputs[0],rw.inputs['Factor'])
    L.new(rw.outputs['Result'],b.inputs['Roughness'])
    bump=N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value=0.35; bump.inputs['Distance'].default_value=0.004
    L.new(n2.outputs['Fac'],bump.inputs['Height']); L.new(bump.outputs[0],b.inputs['Normal'])
    return m
def cloth_mat(name,base,scale,rough):
    m=bpy.data.materials.new(name); m.use_nodes=True; N=m.node_tree.nodes; L=m.node_tree.links; b=N['Principled BSDF']
    tc=N.new('ShaderNodeTexCoord'); n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=8
    L.new(tc.outputs['Object'],n.inputs['Vector'])
    mx=N.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs['Factor'].default_value=0.7
    mx.inputs['A'].default_value=base; L.new(n.outputs['Color'],mx.inputs['B']); L.new(mx.outputs['Result'],b.inputs['Base Color'])
    b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=0
    bump=N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value=0.5; bump.inputs['Distance'].default_value=0.003
    L.new(n.outputs['Fac'],bump.inputs['Height']); L.new(bump.outputs[0],b.inputs['Normal'])
    return m
IRON=iron_mat(); LEATHER=cloth_mat('Leather',(0.03,0.018,0.011,1),90,0.62); ROPE=cloth_mat('Rope',(0.11,0.085,0.055,1),160,0.95)
parts=[]
# ---------- the shank: octagonal (a square with chamfered corners), hammered, thickening toward the bulb ----------
prof=[]
for i in range(29):
    z=0.11-i*(0.11+0.84)/28
    t=(0.11-z)/0.95
    prof.append((0.03+0.012*t,z))
sh=lathe('Shank',prof,8,IRON,facet=0.07)
for v in sh.data.vertices:  # rotate octagon to put flats front/back/sides
    v.co=Matrix.Rotation(math.pi/8,3,'Z')@v.co
parts.append(sh)
# ---------- the forged boss and eye at the top ----------
parts.append(lathe('Boss',[(0.0,0.2),(0.03,0.2),(0.042,0.17),(0.046,0.13),(0.04,0.105),(0.032,0.09)],10,IRON,facet=0.05))
eye=torus('Eye',0.058,0.019,(0,0,0.262),(math.pi/2,0,0),IRON,(22,10)); parts.append(eye)
# ---------- leather grip, spiral-wrapped, bound with rope at both ends ----------
g0,g1=0.06,-0.44; seg=16; rings=34
bm=bmesh.new(); vs=[]
for j in range(rings+1):
    z=g0+(g1-g0)*j/rings; ring=[]
    for i in range(seg):
        a=2*math.pi*i/seg; ph=a+z*2*math.pi/0.045
        r=0.041+0.0035*max(0,math.sin(ph))**0.5
        ring.append(bm.verts.new((r*math.cos(a),r*math.sin(a),z)))
    vs.append(ring)
for a,b in zip(vs,vs[1:]):
    for i in range(seg): bm.faces.new((a[i],a[(i+1)%seg],b[(i+1)%seg],b[i]))
parts.append(mesh_obj('Grip',bm,LEATHER))
for zc in (g0+0.012,g0-0.006,g1+0.006,g1-0.012):
    parts.append(torus('Rope',0.046,0.0085,(0,0,zc),(0,0,0),ROPE,(18,6)))
# ---------- iron collars with rivets ----------
for zc,r in ((0.085,0.046),(-0.48,0.05),(-0.74,0.054)):
    parts.append(lathe('Collar',[(r*0.9,zc+0.022),(r,zc+0.014),(r,zc-0.014),(r*0.9,zc-0.022)],16,IRON))
    for i in range(4):
        a=math.pi/4+i*math.pi/2
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.008,segments=8,ring_count=5,location=(r*math.cos(a),r*math.sin(a),zc))
        o=bpy.context.active_object; o.data.materials.append(IRON); parts.append(o)
# ---------- the bulb (the ball that strikes the bell) and the flight below it ----------
bulb=[(0.044,-0.8),(0.052,-0.83),(0.07,-0.87),(0.098,-0.92),(0.122,-0.97),(0.136,-1.02),(0.14,-1.06),(0.134,-1.1),
      (0.118,-1.14),(0.09,-1.17),(0.06,-1.19),(0.044,-1.205),(0.04,-1.225),(0.046,-1.245),(0.058,-1.262),(0.054,-1.272),(0.02,-1.278)]
bo=lathe('Bulb',bulb,24,IRON,facet=0.035)
# worn bright where it has struck the bell for centuries: a band around the widest part
wear=bo.data.color_attributes.new('wear','FLOAT','POINT')
for v in bo.data.vertices: wear.data[v.index].value=max(0,1-abs(v.co.z+1.06)/0.05)*0.85
parts.append(bo)
# a wear attribute on every iron part (0) so the join keeps it
for o in parts:
    if o.type=='MESH' and 'wear' not in o.data.color_attributes:
        a=o.data.color_attributes.new('wear','FLOAT','POINT')
for o in bpy.context.view_layer.objects: o.select_set(o in parts)
bpy.context.view_layer.objects.active=sh
bpy.ops.object.convert(target='MESH'); bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
bpy.ops.object.join(); cl=bpy.context.active_object; cl.name='Clapper'
for p in cl.data.polygons: p.use_smooth=True
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=0.01); bpy.ops.object.mode_set(mode='OBJECT')
mod=cl.modifiers.new('ws','WEIGHTED_NORMAL'); 
print('tris',sum(len(p.vertices)-2 for p in cl.data.polygons))
# ---------- bake: colour, roughness, metal, normal ----------
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=8
sc.render.bake.margin=8
imgs={}
for k,nc in (('color',False),('rough',True),('metal',True),('normal',True)):
    im=bpy.data.images.new('clapper_'+k,RES,RES); 
    if nc: im.colorspace_settings.name='Non-Color'
    imgs[k]=im
def set_target(im):
    for m in cl.data.materials:
        N=m.node_tree.nodes; t=N.get('bake') or N.new('ShaderNodeTexImage'); t.name='bake'; t.image=im; N.active=t
W='/tmp/clapper_'
set_target(imgs['color']); sc.render.bake.use_pass_direct=False; sc.render.bake.use_pass_indirect=False; sc.render.bake.use_pass_color=True
bpy.ops.object.bake(type='DIFFUSE'); imgs['color'].filepath_raw=W+'color.png'; imgs['color'].file_format='PNG'; imgs['color'].save()
set_target(imgs['rough']); bpy.ops.object.bake(type='ROUGHNESS'); imgs['rough'].filepath_raw=W+'rough.png'; imgs['rough'].file_format='PNG'; imgs['rough'].save()
# metal: emit the metallic input
for m in cl.data.materials:
    N=m.node_tree.nodes; L=m.node_tree.links; b=N['Principled BSDF']; out=N['Material Output']
    e=N.new('ShaderNodeEmission'); e.name='memit'
    src=b.inputs['Metallic'].links[0].from_socket if b.inputs['Metallic'].links else None
    if src: L.new(src,e.inputs['Color'])
    else: e.inputs['Color'].default_value=(b.inputs['Metallic'].default_value,)*3+(1,)
    m['surf']=1; L.new(e.outputs[0],out.inputs['Surface'])
set_target(imgs['metal']); bpy.ops.object.bake(type='EMIT'); imgs['metal'].filepath_raw=W+'metal.png'; imgs['metal'].file_format='PNG'; imgs['metal'].save()
for m in cl.data.materials:
    N=m.node_tree.nodes; L=m.node_tree.links; L.new(N['Principled BSDF'].outputs[0],N['Material Output'].inputs['Surface'])
set_target(imgs['normal']); bpy.ops.object.bake(type='NORMAL'); imgs['normal'].filepath_raw=W+'normal.png'; imgs['normal'].file_format='PNG'; imgs['normal'].save()
# ---------- one material with the baked maps, export ----------
import numpy as np
from PIL import Image
r=np.asarray(Image.open(W+'rough.png').convert('L')); mt=np.asarray(Image.open(W+'metal.png').convert('L'))
Image.fromarray(np.stack([np.full_like(r,255),r,mt],-1)).save(W+'orm.png')
fm=bpy.data.materials.new('ClapperMat'); fm.use_nodes=True; N=fm.node_tree.nodes; L=fm.node_tree.links; b=N['Principled BSDF']
def tex(fn,nc):
    t=N.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(fn)
    if nc: t.image.colorspace_settings.name='Non-Color'
    return t
c=tex(W+'color.png',False); o=tex(W+'orm.png',True); nm=tex(W+'normal.png',True)
L.new(c.outputs[0],b.inputs['Base Color']); sp=N.new('ShaderNodeSeparateColor'); L.new(o.outputs[0],sp.inputs[0])
L.new(sp.outputs[1],b.inputs['Roughness']); L.new(sp.outputs[2],b.inputs['Metallic'])
nmap=N.new('ShaderNodeNormalMap'); L.new(nm.outputs[0],nmap.inputs['Color']); L.new(nmap.outputs[0],b.inputs['Normal'])
cl.data.materials.clear(); cl.data.materials.append(fm)
for a in list(cl.data.color_attributes): cl.data.color_attributes.remove(a)
bpy.ops.wm.save_as_mainfile(filepath='/tmp/clapper.blend')
os.makedirs(os.path.dirname(OUT),exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',use_selection=False,export_image_format='JPEG',export_jpeg_quality=88,
    export_yup=True,export_apply=True,export_texcoords=True,export_normals=True,export_tangents=False,export_materials='EXPORT')
print('exported',OUT)
