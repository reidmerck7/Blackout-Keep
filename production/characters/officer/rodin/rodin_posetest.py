import bpy, math, sys, os
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath=os.environ.get('RODIN_WORK','/home/claude/models/rodin/')+'officer_rigged.blend')
rig=bpy.data.objects['OfficerRig']; P=rig.pose.bones
for pb in P: pb.rotation_mode='XYZ'
def rot(n,x=0,y=0,z=0): P[n].rotation_euler=(math.radians(x),math.radians(y),math.radians(z))
mode=sys.argv[1]
if mode=='pose':
    rot('upper_arm.L',0,0,-40); rot('upper_arm.R',-60,0,30)
    rot('forearm.L',-40); rot('forearm.R',-70)
    rot('thigh.L',45); rot('shin.L',-60); rot('thigh.R',-25); rot('shin.R',-15)
    rot('spine',0,20,0); rot('chest',10,0,0); rot('neck',0,25,0)
    rot('coat1.FL',35); rot('cape1.L',-20)
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=8; sc.cycles.use_denoising=False
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[1].default_value=1.5
sun=bpy.data.objects.new('s',bpy.data.lights.new('s','SUN')); sun.data.energy=3; sun.rotation_euler=(0.8,0.3,-0.5); sc.collection.objects.link(sun)
sc.render.resolution_x,sc.render.resolution_y=460,620
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam
cam.data.type='ORTHO'; cam.data.ortho_scale=2.2
for name,eye in (('front',(0,-5,1.0)),('left',(5,0,1.0)),('three',(3.6,-3.6,1.6)),('back',(-2.5,4.3,1.3))):
    cam.location=eye; cam.rotation_euler=(Vector((0,0,0.98))-Vector(eye)).to_track_quat('-Z','Y').to_euler()
    sc.render.filepath=f'/tmp/rodin_pt_{name}.png'; bpy.ops.render.render(write_still=True)
