"""Fit the shared skeleton to the officer mesh, skin with heat weights, set an exportable material."""
import bpy
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath='/home/claude/models/officer_textured.blend')
ob=bpy.data.objects['Officer']
# Joint positions measured from the mesh, in Blender coords (x = officer's left, -y = forward, z = up).
J = {
 'body': ((0,0,0),(0,0,0.3),None),
 'hips': ((0,0,0.88),(0,0,1.02),'body'),
 'spine': ((0,0,1.02),(0,0,1.18),'hips'),
 'chest': ((0,0,1.18),(0,0,1.34),'spine'),
 'upper_chest': ((0,0,1.34),(0,0,1.48),'chest'),
 'neck': ((0,-0.01,1.48),(0,-0.01,1.58),'upper_chest'),
 'head': ((0,-0.01,1.58),(0,-0.01,1.9),'neck'),
}
for s,side in ((1,'L'),(-1,'R')):
    J.update({
     f'clavicle.{side}': ((s*0.05,-0.01,1.42),(s*0.21,-0.01,1.43),'upper_chest'),
     f'upper_arm.{side}': ((s*0.21,-0.01,1.43),(s*0.346,-0.02,1.222),f'clavicle.{side}'),
     f'forearm.{side}': ((s*0.346,-0.02,1.222),(s*0.495,-0.05,0.985),f'upper_arm.{side}'),
     f'hand.{side}': ((s*0.495,-0.05,0.985),(s*0.50,-0.055,0.905),f'forearm.{side}'),
     f'fingers.{side}': ((s*0.50,-0.055,0.905),(s*0.535,-0.06,0.82),f'hand.{side}'),
     f'thumb.{side}': ((s*0.478,-0.085,0.955),(s*0.50,-0.15,0.885),f'hand.{side}'),
     f'thigh.{side}': ((s*0.11,0,0.88),(s*0.15,-0.01,0.46),'hips'),
     f'shin.{side}': ((s*0.15,-0.01,0.46),(s*0.17,0.01,0.1),f'thigh.{side}'),
     f'foot.{side}': ((s*0.17,0.01,0.1),(s*0.18,-0.11,0.03),f'shin.{side}'),
     f'toe.{side}': ((s*0.18,-0.11,0.03),(s*0.185,-0.2,0.02),f'foot.{side}'),
    })
arm=bpy.data.armatures.new('OfficerRig'); rig=bpy.data.objects.new('OfficerRig', arm); bpy.context.collection.objects.link(rig)
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active=rig; rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
order=['body','hips','spine','chest','upper_chest','neck','head']+[k for k in J if '.' in k]
for name in order:
    h,t,p=J[name]; eb=arm.edit_bones.new(name); eb.head=Vector(h); eb.tail=Vector(t)
    if p: eb.parent=arm.edit_bones[p]
bpy.ops.object.mode_set(mode='OBJECT')
# the root 'body' bone must not take weight; deform only real bones
arm.bones['body'].use_deform=False
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); rig.select_set(True); bpy.context.view_layer.objects.active=rig
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
empty=sum(1 for v in ob.data.vertices if not v.groups)
print('unweighted', empty, 'of', len(ob.data.vertices))
# exportable material from the baked colour
img=bpy.data.images.load('/home/claude/models/officer_color.png')
mat=bpy.data.materials.new('OfficerMat'); mat.use_nodes=True; N=mat.node_tree.nodes; L=mat.node_tree.links
bsdf=N['Principled BSDF']; tex=N.new('ShaderNodeTexImage'); tex.image=img; L.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
bsdf.inputs['Roughness'].default_value=0.62; bsdf.inputs['Metallic'].default_value=0.35
ob.data.materials.clear(); ob.data.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/models/officer_rigged.blend')
