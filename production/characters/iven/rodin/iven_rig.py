"""Rodin Iven: scale, fit the shared skeleton, coat chains, heat weights + Iven's rules, lift his head
(the model looks up), PBR material, export assets/characters/iven.glb.
Blender coords: x = Iven's left, -y = forward, z = up. Joint and rule numbers are in the Rodin model's
own size (1.895 m with the head tipped back); everything is scaled by S at the start so he is 2.05 m
standing straight (the game scales the rig again, to 2.25 m: IVEN_SIZE in iven-model.js)."""
import bpy, math, sys, os
import numpy as np
from mathutils import Vector, Matrix, kdtree
from PIL import Image
W=os.environ.get('RODIN_WORK','/home/claude/models/rodin_iven/')
OUT=sys.argv[1] if len(sys.argv)>1 else os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../../assets/characters/iven.glb')
S=float(os.environ.get('IVEN_S','1.05'))
NECK_LIFT=math.radians(10); HEAD_LIFT=math.radians(26)   # chin down this much to look ahead
bpy.ops.wm.open_mainfile(filepath=W+'iven_baked.blend')
ob=bpy.data.objects['Iven']; me=ob.data
me.transform(Matrix.Scale(S,4)); me.update()
J={
 'body': ((0,0,0),(0,0,0.3),None),
 'hips': ((0,0.0,0.93),(0,0,1.06),'body'),
 'spine': ((0,0.0,1.06),(0,0,1.2),'hips'),
 'chest': ((0,0.0,1.2),(0,0,1.33),'spine'),
 'upper_chest': ((0,0.0,1.33),(0,-0.02,1.47),'chest'),
 'neck': ((0,-0.03,1.49),(0,-0.06,1.61),'upper_chest'),
 'head': ((0,-0.06,1.61),(0,-0.02,1.86),'neck'),
}
FOOT={'L':0.19,'R':-0.165}
for s,side in ((1,'L'),(-1,'R')):
    fx=FOOT[side]
    J.update({
     f'clavicle.{side}': ((s*0.05,-0.01,1.43),(s*0.24,0.0,1.42),'upper_chest'),
     f'upper_arm.{side}': ((s*0.24,0.0,1.42),(s*0.36,0.0,1.22),f'clavicle.{side}'),
     f'forearm.{side}': ((s*0.36,0.0,1.22),(s*0.45,-0.05,1.01),f'upper_arm.{side}'),
     f'hand.{side}': ((s*0.45,-0.05,1.01),(s*0.465,-0.06,0.94),f'forearm.{side}'),
     f'fingers.{side}': ((s*0.468,-0.065,0.93),(s*0.475,-0.07,0.85),f'hand.{side}'),
     f'thumb.{side}': ((s*0.43,-0.10,0.98),(s*0.44,-0.13,0.93),f'hand.{side}'),
     f'thigh.{side}': ((fx*0.55,0,0.93),(fx*0.92,-0.01,0.52),'hips'),
     f'shin.{side}': ((fx*0.92,-0.01,0.52),(fx,0.02,0.12),f'thigh.{side}'),
     f'foot.{side}': ((fx,0.02,0.12),(fx*1.03,-0.1,0.05),f'shin.{side}'),
     f'toe.{side}': ((fx*1.03,-0.1,0.05),(fx*1.05,-0.2,0.02),f'foot.{side}'),
    })
COAT={'FL':(0.13,-0.17),'FR':(-0.13,-0.17),'BL':(0.13,0.17),'BR':(-0.13,0.17)}
for k,(x,y) in COAT.items():
    J[f'coat1.{k}']=((x,y,0.9),(x*1.25,y*1.15,0.58),'hips')
    J[f'coat2.{k}']=((x*1.25,y*1.15,0.58),(x*1.45,y*1.3,0.26),f'coat1.{k}')
CHAINS=[n for n in J if n.startswith('coat')]
arm=bpy.data.armatures.new('IvenRig'); rig=bpy.data.objects.new('IvenRig',arm); bpy.context.collection.objects.link(rig)
for o in bpy.context.view_layer.objects: o.select_set(False)
bpy.context.view_layer.objects.active=rig; rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
for n in J:
    h,t,p=J[n]; eb=arm.edit_bones.new(n); eb.head=Vector(h)*S; eb.tail=Vector(t)*S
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
cnt={'yoke':0,'head':0,'lantern':0,'torso':0,'coat':0}
for v in me.vertices:
    x,y,z=v.co/S; ws=cur(v)
    # The yoke, its hoops and the collar behind the neck: rigid on the upper chest.
    if (z>1.46 and abs(x)>0.14) or (1.44<z<1.62 and y>0.07):
        setw(v,{'upper_chest':1}); cnt['yoke']+=1; continue
    # Head and hair rigid on the head; the throat blends neck to head.
    if z>1.62 and abs(x)<=0.14:
        setw(v,{'head':1}); cnt['head']+=1; continue
    if 1.5<z<=1.62 and abs(x)<0.13:
        k=sm(1.52,1.62,z); setw(v,{'neck':1-k,'head':k}); continue
    # The lantern on his right hip: rigid on the hips.
    if -0.25<x<-0.04 and y<-0.12 and 0.78<z<1.1:
        setw(v,{'hips':1}); cnt['lantern']+=1; continue
    armw=sum(w for n,w in ws.items() if any(a in n for a in ARMS))
    # Chest, strap and back never follow the arms; the sleeves hand over across the side seam.
    if abs(x)<0.3 and 0.88<z<1.36:
        keep=sm(0.2,0.3,abs(x)) if armw>0.5 else 0
        ws={n:(w*keep if any(a in n for a in ARMS) else w) for n,w in ws.items()}
        # nothing above the waist follows the thighs
        t=1-sm(0.88,1.0,z); th=sum(w for n,w in ws.items() if 'thigh' in n)
        ws={n:(w*t if 'thigh' in n else w) for n,w in ws.items()}; ws['hips']=ws.get('hips',0)+th*(1-t)
        setw(v,ws if sum(ws.values())>1e-3 else {'chest':1}); cnt['torso']+=1; continue
    if armw>0.5: continue   # hands and cuffs hanging beside the coat keep their arm weights
    # The coat skirt between the waist and the hem, outside the boots.
    foot=FOOT['L' if x>=0 else 'R']
    boot=math.hypot(x-foot,y-0.0)<0.12
    if (0.24<z<0.93 or (0.15<z<=0.24 and not boot)) and abs(x)<0.42:
        h=(0.9-z)/0.65            # 0 at the waist, 1 at the hem
        zz=max(z,0.24)
        u=min(1,max(0,(zz-0.28)/0.32))   # upper bone share
        leg=0.25*(1-h)+0.04*h
        hip=max(0,1-h*2.2)*0.8
        coatw=1-leg
        out={'hips':hip}
        wl=min(1,max(0,0.5+x/0.16))
        a=math.atan2(abs(x),-y)
        wf=1-min(1,max(0,(a-0.6)/1.9))
        for side,sw in (('L',wl),('R',1-wl)):
            if sw<1e-3: continue
            out[f'thigh.{side}']=out.get(f'thigh.{side}',0)+leg*sw
            for kk,w in ((f'F{side}',wf),(f'B{side}',1-wf)):
                out[f'coat1.{kk}']=coatw*w*u*(1-hip)*sw; out[f'coat2.{kk}']=coatw*w*(1-u)*(1-hip)*sw
        side='L' if x>=0 else 'R'
        if z<0.34 and boot:
            k=max(0,(z-0.24)/0.10)
            out={n:w*k for n,w in out.items()}
            out[f'shin.{side}']=out.get(f'shin.{side}',0)+(1-k)
        setw(v,out); cnt['coat']+=1; continue
for v in me.vertices:
    gs=sorted(((g.group,g.weight) for g in v.groups),key=lambda g:-g[1])
    for gi,_ in gs[4:]: G[gi].remove([v.index])
    tot=sum(w for _,w in gs[:4]) or 1
    for gi,w in gs[:4]: G[gi].add([v.index],w/tot,'REPLACE')
print(cnt,'unweighted',sum(1 for v in me.vertices if not v.groups))
# Lift his head: the model looks up at the bell; the game's rest pose looks ahead. Pose the neck and
# head forward, apply that to the mesh and make it the rest pose (cutscenes tip it back again).
bpy.context.view_layer.objects.active=rig; bpy.ops.object.mode_set(mode='POSE')
for name,ang in (('neck',NECK_LIFT),('head',HEAD_LIFT)):
    pb=rig.pose.bones[name]; bpy.context.view_layer.update()
    hd=pb.head.copy(); M=pb.matrix.copy()
    pb.matrix=Matrix.Translation(hd)@Matrix.Rotation(ang,4,'X')@Matrix.Translation(-hd)@M
    bpy.context.view_layer.update()
bpy.ops.object.mode_set(mode='OBJECT')
mod=[m for m in ob.modifiers if m.type=='ARMATURE'][0]
bpy.context.view_layer.objects.active=ob
bpy.ops.object.modifier_copy(modifier=mod.name)
bpy.ops.object.modifier_apply(modifier=mod.name)
bpy.context.view_layer.objects.active=rig; bpy.ops.object.mode_set(mode='POSE')
bpy.ops.pose.armature_apply(selected=False)
bpy.ops.object.mode_set(mode='OBJECT')
zs=[v.co.z for v in me.vertices]; print('height after head lift',round(max(zs),3))
# Textures: colour with a touch of AO; ORM = (AO, roughness, metal).
col=np.asarray(Image.open(W+'iven_color.png').convert('RGB')).astype(np.float32)
ao=np.asarray(Image.open(W+'iven_ao.png').convert('L')).astype(np.float32)/255
mr=np.asarray(Image.open(W+'iven_mr.png').convert('RGB'))
Image.fromarray(np.clip(col*(0.55+0.45*ao)[...,None],0,255).astype(np.uint8)).save(W+'tex_color.png')
Image.fromarray(np.stack([(ao*255).astype(np.uint8),mr[...,1],mr[...,2]],-1)).save(W+'tex_orm.png')
mat=ob.data.materials[0]; mat.use_nodes=True; N=mat.node_tree.nodes; L=mat.node_tree.links
for n in list(N):
    if n.type=='TEX_IMAGE': N.remove(n)
b=N['Principled BSDF']
def img(fn,nc):
    t=N.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(W+fn)
    if nc: t.image.colorspace_settings.name='Non-Color'
    return t
c=img('tex_color.png',False); o=img('tex_orm.png',True); nm=img('iven_normal.png',True)
L.new(c.outputs[0],b.inputs['Base Color'])
sp=N.new('ShaderNodeSeparateColor'); L.new(o.outputs[0],sp.inputs[0]); L.new(sp.outputs[1],b.inputs['Roughness']); L.new(sp.outputs[2],b.inputs['Metallic'])
nmap=N.new('ShaderNodeNormalMap'); L.new(nm.outputs[0],nmap.inputs['Color']); L.new(nmap.outputs[0],b.inputs['Normal'])
bpy.ops.wm.save_as_mainfile(filepath=W+'iven_rigged.blend')
for pb in rig.pose.bones: pb.rotation_mode='QUATERNION'; pb.rotation_quaternion=(1,0,0,0); pb.location=(0,0,0)
bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',export_skins=True,export_animations=False,
    export_image_format='JPEG',export_jpeg_quality=85,export_yup=True,export_apply=False,export_texcoords=True,
    export_normals=True,export_tangents=False,export_materials='EXPORT')
print('exported',OUT)
