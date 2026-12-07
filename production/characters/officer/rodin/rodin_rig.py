"""Rodin officer: fit the shared skeleton, capelet + skirt chains, heat weights + rules, PBR material, export glb.
Blender coords: x = officer's left, -y = forward, z = up."""
import bpy, math, sys
import numpy as np
from mathutils import Vector, kdtree
from PIL import Image
import os
W=os.environ.get('RODIN_WORK','/home/claude/models/rodin/'); OUT=sys.argv[1] if len(sys.argv)>1 else os.path.join(os.path.dirname(__file__),'../../../../assets/characters/officer.glb')
bpy.ops.wm.open_mainfile(filepath=W+'officer_baked.blend')
ob=bpy.data.objects['Officer']; me=ob.data
J={
 'body': ((0,0,0),(0,0,0.3),None),
 'hips': ((0,0.0,0.89),(0,0,1.02),'body'),
 'spine': ((0,0.0,1.02),(0,0,1.18),'hips'),
 'chest': ((0,0.0,1.18),(0,0,1.32),'spine'),
 'upper_chest': ((0,0.0,1.32),(0,-0.01,1.46),'chest'),
 'neck': ((0,-0.01,1.5),(0,-0.02,1.62),'upper_chest'),
 'head': ((0,-0.02,1.62),(0,-0.02,1.8),'neck'),
}
for s,side in ((1,'L'),(-1,'R')):
    J.update({
     f'clavicle.{side}': ((s*0.05,-0.01,1.42),(s*0.22,-0.01,1.42),'upper_chest'),
     f'upper_arm.{side}': ((s*0.22,-0.01,1.42),(s*0.37,-0.03,1.2),f'clavicle.{side}'),
     f'forearm.{side}': ((s*0.37,-0.03,1.2),(s*0.495,-0.06,0.99),f'upper_arm.{side}'),
     f'hand.{side}': ((s*0.495,-0.06,0.99),(s*0.5,-0.065,0.935),f'forearm.{side}'),
     f'fingers.{side}': ((s*0.505,-0.07,0.905),(s*0.522,-0.075,0.84),f'hand.{side}'),
     f'thumb.{side}': ((s*0.478,-0.1,0.955),(s*0.489,-0.13,0.915),f'hand.{side}'),
     f'thigh.{side}': ((s*0.1,0,0.89),(s*0.17,-0.02,0.55),'hips'),
     f'shin.{side}': ((s*0.17,-0.02,0.55),(s*0.205,0.0,0.10),f'thigh.{side}'),
     f'foot.{side}': ((s*0.205,0.0,0.10),(s*0.215,-0.14,0.04),f'shin.{side}'),
     f'toe.{side}': ((s*0.215,-0.14,0.04),(s*0.218,-0.25,0.02),f'foot.{side}'),
    })
# Skirt below the belt: four two-bone chains from the hips. Capelet: two at the back, from the upper chest.
SKIRT={'FL':(0.12,-0.2),'FR':(-0.12,-0.2),'BL':(0.12,0.19),'BR':(-0.12,0.19)}
for k,(x,y) in SKIRT.items():
    J[f'coat1.{k}']=((x,y,1.04),(x*1.15,y*1.08,0.91),'hips')
    J[f'coat2.{k}']=((x*1.15,y*1.08,0.91),(x*1.3,y*1.15,0.78),f'coat1.{k}')
CAPE={'L':0.13,'R':-0.13}
for k,x in CAPE.items():
    J[f'cape1.{k}']=((x,0.18,1.46),(x*1.1,0.25,1.28),'upper_chest')
    J[f'cape2.{k}']=((x*1.1,0.25,1.28),(x*1.2,0.28,1.1),f'cape1.{k}')
CHAINS=[n for n in J if n.startswith(('coat','cape'))]
arm=bpy.data.armatures.new('OfficerRig'); rig=bpy.data.objects.new('OfficerRig',arm); bpy.context.collection.objects.link(rig)
for o in bpy.context.view_layer.objects: o.select_set(False)
bpy.context.view_layer.objects.active=rig; rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
for n in J:
    h,t,p=J[n]; eb=arm.edit_bones.new(n); eb.head=Vector(h); eb.tail=Vector(t)
    if p: eb.parent=arm.edit_bones[p]
bpy.ops.object.mode_set(mode='OBJECT')
arm.bones['body'].use_deform=False
for n in CHAINS: arm.bones[n].use_deform=False
for o in bpy.context.view_layer.objects: o.select_set(False)
ob.select_set(True); rig.select_set(True); bpy.context.view_layer.objects.active=rig
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
for n in CHAINS: arm.bones[n].use_deform=True
G=ob.vertex_groups
for n in J:
    if n!='body' and n not in G: G.new(name=n)
weighted=[v for v in me.vertices if v.groups]; print('heat weighted',len(weighted),'of',len(me.vertices))
kd=kdtree.KDTree(len(weighted))
for i,v in enumerate(weighted): kd.insert(v.co,i)
kd.balance()
for v in me.vertices:
    if v.groups: continue
    co,i,d=kd.find(v.co)
    for g in weighted[i].groups: G[g.group].add([v.index],g.weight,'REPLACE')
def cur(v): return {G[g.group].name:g.weight for g in v.groups}
def setw(v,ws):
    for g in list(v.groups): G[g.group].remove([v.index])
    tot=sum(ws.values()) or 1
    for n,w in ws.items():
        if w>1e-4: G[n].add([v.index],w/tot,'REPLACE')
ARMS=('arm','hand','finger','thumb','clavicle')
def sm(a,b,x): t=min(1,max(0,(x-a)/(b-a))); return t*t*(3-2*t)
cnt={'helm':0,'cape':0,'skirt':0,'torso':0}
for v in me.vertices:
    x,y,z=v.co; ws=cur(v)
    # Helmet and visor: rigid on the head; the gorget blends neck to head.
    if z>1.6 and abs(x)<0.2:
        setw(v,{'head':1}); cnt['helm']+=1; continue
    if z>1.5 and abs(x)<0.17:
        k=sm(1.5,1.6,z); setw(v,{'neck':1-k,'head':k}); continue
    # Capelet back: from the upper chest into the two cape chains, left and right blended across the spine.
    if y>0.1 and 1.08<z<1.5 and abs(x)<0.3 and not (abs(x)>0.24 and z<1.36):
        g=sm(1.42,1.48,z)  # rigid near the collar
        u=sm(1.22,1.34,z)  # upper bone share
        wl=sm(-0.08,0.08,x)
        out={'upper_chest':g}
        for side,sw in (('L',wl),('R',1-wl)):
            out[f'cape1.{side}']=(1-g)*u*sw; out[f'cape2.{side}']=(1-g)*(1-u)*sw
        # only the outer layer: points well behind the back plate
        if y>0.17 or z<1.3:
            setw(v,out); cnt['cape']+=1; continue
    # Breastplate and back: never follows the arms.
    if abs(x)<0.19 and 1.08<z<1.5:
        ws={n:w for n,w in ws.items() if not any(a in n for a in ARMS)}
        setw(v,ws or {'chest':1}); cnt['torso']+=1; continue
    # Skirt between the belt and the hem, outside the legs.
    if 0.74<z<1.06 and abs(x)<0.34:
        h=sm(0.78,1.04,z)          # 1 at the belt, 0 at the hem
        hip=sm(0.96,1.04,z)
        u=sm(0.86,0.95,z)
        leg=0.2*(1-h)+0.05
        out={'hips':hip}
        wl=sm(-0.06,0.06,x)
        a=math.atan2(abs(x),-y)    # 0 front centre, pi back centre
        wf=1-sm(1.2,1.9,a)
        rest=(1-hip)
        for side,sw in (('L',wl),('R',1-wl)):
            out[f'thigh.{side}']=out.get(f'thigh.{side}',0)+rest*leg*sw
            for kk,w in ((f'F{side}',wf),(f'B{side}',1-wf)):
                out[f'coat1.{kk}']=rest*(1-leg)*w*u*sw; out[f'coat2.{kk}']=rest*(1-leg)*w*(1-u)*sw
        setw(v,out); cnt['skirt']+=1; continue
for v in me.vertices:
    gs=sorted(((g.group,g.weight) for g in v.groups),key=lambda g:-g[1])
    for gi,_ in gs[4:]: G[gi].remove([v.index])
    tot=sum(w for _,w in gs[:4]) or 1
    for gi,w in gs[:4]: G[gi].add([v.index],w/tot,'REPLACE')
print(cnt,'unweighted',sum(1 for v in me.vertices if not v.groups))
# Textures: colour with a touch of AO; ORM = (AO, roughness, metal).
col=np.asarray(Image.open(W+'officer_color.png').convert('RGB')).astype(np.float32)
ao=np.asarray(Image.open(W+'officer_ao.png').convert('L')).astype(np.float32)/255
mr=np.asarray(Image.open(W+'officer_mr.png').convert('RGB'))
aoc=0.55+0.45*ao
Image.fromarray(np.clip(col*aoc[...,None],0,255).astype(np.uint8)).save(W+'tex_color.png')
orm=np.stack([(ao*255).astype(np.uint8),mr[...,1],mr[...,2]],-1)
Image.fromarray(orm).save(W+'tex_orm.png')
mat=ob.data.materials[0]; mat.use_nodes=True; N=mat.node_tree.nodes; L=mat.node_tree.links
for n in list(N):
    if n.type=='TEX_IMAGE': N.remove(n)
b=N['Principled BSDF']
def img(fn,nc):
    t=N.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(W+fn)
    if nc: t.image.colorspace_settings.name='Non-Color'
    return t
c=img('tex_color.png',False); o=img('tex_orm.png',True); nm=img('officer_normal.png',True)
L.new(c.outputs[0],b.inputs['Base Color'])
sp=N.new('ShaderNodeSeparateColor'); L.new(o.outputs[0],sp.inputs[0]); L.new(sp.outputs[1],b.inputs['Roughness']); L.new(sp.outputs[2],b.inputs['Metallic'])
nmap=N.new('ShaderNodeNormalMap'); L.new(nm.outputs[0],nmap.inputs['Color']); L.new(nmap.outputs[0],b.inputs['Normal'])
bpy.ops.wm.save_as_mainfile(filepath=W+'officer_rigged.blend')
for pb in rig.pose.bones: pb.rotation_mode='QUATERNION'; pb.rotation_quaternion=(1,0,0,0); pb.location=(0,0,0)
bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',export_skins=True,export_animations=False,
    export_image_format='JPEG',export_jpeg_quality=85,export_yup=True,export_apply=False,export_texcoords=True,
    export_normals=True,export_tangents=False,export_materials='EXPORT')
print('exported',OUT)
