import bpy
from mathutils import kdtree
bpy.ops.wm.open_mainfile(filepath='/home/claude/models/officer_rigged.blend')
ob=bpy.data.objects['Officer']; me=ob.data
weighted=[v for v in me.vertices if v.groups]; kd=kdtree.KDTree(len(weighted))
for i,v in enumerate(weighted): kd.insert(v.co, i)
kd.balance(); n=0
for v in me.vertices:
    if v.groups: continue
    co,i,d=kd.find(v.co); src=weighted[i]
    for g in src.groups: ob.vertex_groups[g.group].add([v.index], g.weight, 'REPLACE')
    n+=1
# keep at most 4 influences, normalised (glTF / three.js limit)
for v in me.vertices:
    gs=sorted(((g.group, g.weight) for g in v.groups), key=lambda g:-g[1])
    for gi,_ in gs[4:]: ob.vertex_groups[gi].remove([v.index])
    tot=sum(w for _,w in gs[:4]) or 1
    for gi,w in gs[:4]: ob.vertex_groups[gi].add([v.index], w/tot, 'REPLACE')
print('filled', n)
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/models/officer_rigged.blend')
