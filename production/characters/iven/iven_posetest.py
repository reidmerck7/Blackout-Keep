import bpy, math, sys
from mathutils import Vector, Quaternion, Euler
bpy.ops.wm.open_mainfile(filepath='/home/claude/models/iven_rigged.blend')
rig=bpy.data.objects['IvenRig']; P=rig.pose.bones
for pb in P: pb.rotation_mode='XYZ'
def rot(n, x=0,y=0,z=0): P[n].rotation_euler=(math.radians(x),math.radians(y),math.radians(z))
# bone-local axes; approximate: arms down + stride + torso twist
rot('upper_arm.L', 0,0,-40); rot('upper_arm.R',0,0,40)
rot('forearm.L', -40); rot('forearm.R', -60)
rot('thigh.L', 35); rot('shin.L', -45); rot('thigh.R', -20); rot('shin.R', -10)
rot('spine', 0, 20, 0); rot('chest', 15, 0, 0)
rot('coat1.FL', 25); rot('coat2.FL', 10)
sc=bpy.context.scene; sc.render.engine='BLENDER_WORKBENCH'; sc.display.shading.light='STUDIO'; sc.display.shading.color_type='TEXTURE'
sc.render.resolution_x, sc.render.resolution_y = 420, 560
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam
cam.data.type='ORTHO'; cam.data.ortho_scale=2.3
for name,eye in (('front',(0,-5,1.02)),('left',(5,0,1.02)),('three',(3.6,-3.6,1.6))):
    cam.location=eye; cam.rotation_euler=(Vector((0,0,1.02))-Vector(eye)).to_track_quat('-Z','Y').to_euler()
    sc.render.filepath=f'/tmp/ivp_{name}.png'; bpy.ops.render.render(write_still=True)
