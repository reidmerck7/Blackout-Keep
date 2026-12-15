"""Zone 1 leak check (0.48.0): python3 -I tools/review/zone_leak.py [rooms]
For each room shell (/home/claude/models/zone1_r<N>.blend from zone1_build.py, with its neighbours loaded), casts
rays in 42 directions from walk points on a 1 m grid 1.3 m above every floor of the room. A ray that hits nothing
within 90 m has found a gap in the shell (rays out through the doorway to the chapel stair are allowed).
Also counts rays that hit a back face first (seeing the outside of a wall: a hole or a flipped face).
Prints per room: points, rays, leaks, back-face hits, and the worst spots."""
import bpy, sys, os, json, math
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import bmesh
HERE = os.path.dirname(os.path.abspath(__file__))
A = json.load(open(os.path.join(HERE, "..", "..", "production", "environments", "zone1", "zone1-art.json")))
ROOMS = [int(c) for c in (sys.argv[1] if len(sys.argv) > 1 else "123456789")]
OY, OZ = 19.7, 3.42
links = {}
for o in A["openings"]:
    a, b = o["rooms"]
    links.setdefault(a, set()).add(b); links.setdefault(b, set()).add(a)
def load(r):
    path = f"/home/claude/models/zone1_r{r}.blend"
    if not os.path.exists(path): return []
    with bpy.data.libraries.load(path) as (src, dst):
        dst.objects = [n for n in src.objects if n.startswith(f"z{r}_")]
    out = []
    for o in dst.objects:
        if o: bpy.context.scene.collection.objects.link(o); out.append(o)
    return out
def tree(objs):
    bm = bmesh.new()
    for o in objs:
        me = o.data; bm.from_mesh(me)
    bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table()
    return BVHTree.FromBMesh(bm), bm
dirs = []
g = (1 + 5 ** 0.5) / 2
for k in range(42):   # Fibonacci sphere
    z = 1 - 2 * (k + 0.5) / 42; r = math.sqrt(1 - z * z); th = 2 * math.pi * k / g
    dirs.append(Vector((r * math.cos(th), r * math.sin(th), z)))
B = lambda X, Y, Z: Vector((X, -(Y + OY), Z + OZ))
door30 = next(o for o in A["openings"] if o["id"] == "30")
def through_chapel_door(p, d):
    X, Y, Z = door30["c"]   # the opening to the fixed gatehouse stair (room 10): plane y = 0 in plan
    py = -(p.y) - OY; dy = -d.y
    if abs(dy) < 1e-6: return False
    t = (Y - py) / dy
    if t <= 0: return False
    x = p.x + d.x * t; z = p.z - OZ + d.z * t
    return abs(x - X) < door30["w"] / 2 + 0.3 and Z - 0.5 < z < Z + door30["h"] + 3.0
total_bad = 0
for room in ROOMS:
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    objs = load(room)
    for n in links.get(room, ()):
        if 1 <= n <= 9: objs += load(n)
    if not objs: print("room", room, "not built"); continue
    T, bm = tree(objs)
    pts = []
    for r, Z, x0, x1, y0, y1 in A["plates"]:
        if r != room: continue
        for x in np.arange(x0 + 0.7, x1 - 0.69, 1.0):
            for y in np.arange(y0 + 0.7, y1 - 0.69, 1.0): pts.append((x, y, Z + 1.3))
    for s in A["stairs"]:
        if s[1] != room: continue
        sid, _, ax, ay, bx, by, z0, z1, w = s[:9]
        L = math.hypot(bx - ax, by - ay); u = ((bx - ax) / L, (by - ay) / L); n = (-u[1], u[0])
        for d in np.arange(0.5, L, 1.0):
            for c in np.arange(-w / 2 + 0.7, w / 2 - 0.69, 1.0):
                zz = z0 + (z1 - z0) * d / L
                pts.append((ax + u[0] * d + n[0] * c, ay + u[1] * d + n[1] * c, zz + 1.6))
    if room == A["spiral"]["room"]:
        S = A["spiral"]
        for q in np.arange(0.5, S["end"], 1.5):
            th = q / S["walk"]; rr = (S["r0"] + S["r1"]) / 2
            zz = S["top"] - (S["top"] - S["flights"][-1][3]) * q / S["end"]
            pts.append((S["c"][0] + rr * math.sin(th), S["c"][1] + rr * math.cos(th), zz + 1.4))
    leaks, back, spots = 0, 0, {}
    for (X, Y, Z) in pts:
        p = B(X, Y, Z)
        for d in dirs:
            hit, nrm, idx, dist = T.ray_cast(p, d, 90.0)
            if hit is None:
                if through_chapel_door(p, d): continue
                leaks += 1; spots[(round(X), round(Y), round(Z, 1), round(d.x, 2), round(-d.y, 2), round(d.z, 2))] = 1
            elif nrm.dot(d) > 0.2 and dist > 0.05:
                back += 1
    worst = sorted(spots.items(), key=lambda kv: -kv[1])[:6]
    total_bad += leaks
    print(f"room {room}: {len(pts)} points, {len(pts) * len(dirs)} rays, leaks {leaks}, back-face hits {back}", worst if worst else "")
    bm.free()
print("TOTAL leaks", total_bad)
