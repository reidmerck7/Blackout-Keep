import bpy
bpy.ops.wm.open_mainfile(filepath='/home/claude/models/officer_rigged.blend')
for pb in bpy.data.objects['OfficerRig'].pose.bones: pb.rotation_mode='QUATERNION'; pb.rotation_quaternion=(1,0,0,0); pb.location=(0,0,0)
bpy.ops.export_scene.gltf(filepath='/home/claude/blackout-keep/assets/characters/officer.glb', export_format='GLB',
    export_skins=True, export_animations=False, export_image_format='JPEG', export_jpeg_quality=85,
    export_yup=True, export_apply=False, export_texcoords=True, export_normals=True, export_materials='EXPORT')
