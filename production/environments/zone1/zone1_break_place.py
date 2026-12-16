"""Zone 1 breakables placement (0.54.0, zone1-loot plan) -> src/world/zone1-breakables-layout.js.

Run:  python3 -I zone1_break_place.py   (after zone1_layout.py; reads src/world/zone1-layout.js)
Clusters of breakable props (zone1_breakables.py) along the walls of every room, themed per room, never in the
open, never on the route, in a doorway, at an enemy's post or staging, a control, a fire or a pickup, and always
leaving a lane in front. The crates and barrels the art pass baked (ZONE1.breakseeds) become clusters where they stood.
Rows: [id, room, type, X, Y, Z, yawDeg, loot]  (yaw: the prop's front, plan atan2(nx, ny); loot: {runes} / {jar} / null)
"""
import json, math, os, random
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.normpath(os.path.join(HERE, "../../../src/world"))
s = open(os.path.join(SRC, "zone1-layout.js")).read()
Z1 = json.loads(s[s.index("{"):s.rindex("}") + 1])
rng = random.Random(540)

# type: (along the wall, depth, collision circle radius, material kind)
T = {"crate": (0.72, 0.72, 0.42, "wood"), "crate_s": (0.5, 0.5, 0.3, "wood"), "barrel": (0.68, 0.68, 0.34, "wood"),
     "cask": (0.82, 1.05, 0.42, "wood"), "stool": (0.4, 0.4, 0.2, "wood"), "chair": (0.45, 0.45, 0.25, "wood"),
     "bench": (1.5, 0.35, 0.22, "wood"), "table_s": (1.1, 0.65, 0.36, "wood"), "barricade": (2.3, 0.35, 0.25, "wood"),
     "rack_w": (1.3, 0.5, 0.28, "wood"), "shelf": (1.2, 0.4, 0.26, "wood"), "pot": (0.4, 0.4, 0.2, "clay"),
     "jar": (0.27, 0.27, 0.14, "clay"), "urn": (0.5, 0.5, 0.26, "clay"), "skulls": (0.6, 0.5, 0.28, "bone")}
# cluster recipes: [(type, along offset, out offset from the wall face)]; out is to the prop's centre minus depth/2
R = {
    "stack":   [("crate", 0, 0), ("crate_s", 0.68, 0.05), ("pot", -0.6, 0.1)],
    "crates":  [("crate", 0, 0), ("crate", 0.78, 0.02), ("crate_s", 0.4, 0.72)],
    "barrels": [("barrel", 0, 0), ("barrel", 0.72, 0.03), ("barrel", 0.35, 0.66)],
    "barrel2": [("barrel", 0, 0), ("crate_s", 0.64, 0.05)],
    "casks":   [("cask", 0, 0), ("cask", 0.9, 0)],   # end-on to the wall, spigots out
    "cellar":  [("shelf", 0, 0), ("jar", 0.85, 0.05), ("jar", 1.12, 0.2)],
    "mess":    [("table_s", 0, 0.2), ("stool", -0.35, 0.9), ("chair", 0.4, 0.95)],
    "rack":    [("rack_w", 0, 0)],
    "bench":   [("bench", 0, 0)],
    "pots":    [("pot", 0, 0), ("jar", 0.42, 0.04), ("pot", 0.8, 0.0), ("jar", 0.3, 0.42)],
    "urns":    [("urn", 0, 0), ("pot", 0.55, 0.02), ("urn", 1.1, 0.0)],
    "bones":   [("skulls", 0, 0), ("urn", 0.7, 0.0), ("jar", -0.5, 0.05)],
    "barricade": [("barricade", 0, 0)],
    "shelf":   [("shelf", 0, 0)],
}
THEME = {  # room: recipe weights
    1: {"stack": 3, "barrels": 2, "barricade": 1, "rack": 1, "crates": 2},
    2: {"rack": 3, "bench": 2, "mess": 2, "stack": 2, "barrels": 1, "shelf": 2, "crates": 1},
    3: {"pots": 3, "urns": 2, "bones": 1, "stack": 1},
    4: {"casks": 3, "cellar": 3, "barrels": 2, "barrel2": 2, "pots": 2, "crates": 1},
    5: {"barrels": 2, "barrel2": 2, "crates": 2, "pots": 2, "stack": 1},
    6: {"urns": 3, "bones": 3, "pots": 2},
    7: {"rack": 3, "barrels": 2, "crates": 2, "bench": 1, "barrel2": 1, "stack": 1},
    8: {"barricade": 2, "crates": 1, "bones": 1, "barrel2": 1},
    9: {"bench": 2, "urns": 2, "pots": 2, "stack": 1},
}
PER_M = {1: 13, 2: 15, 3: 12, 4: 22, 5: 30, 6: 22, 7: 9, 8: 16, 9: 18}   # metres of usable wall face per cluster (all floors)

plates = Z1["plates"]
def in_room_floor(x, y, Z, room=None, m=0.0):
    for p in plates:
        if (room is None or p[0] == room) and abs(p[1] - Z) < 0.05 and p[2] + m <= x <= p[3] - m and p[4] + m <= y <= p[5] - m:
            return p[0]
    return None
def in_floor(x, y, Z, room):
    return in_room_floor(x, y, Z, room) is not None
segs = [w for w in Z1["walls"]]
def wall_segs_at(Z):
    return [w for w in segs if w[4] <= Z + 0.3 and w[4] + w[5] >= Z + 0.9]
def crosses(x0, y0, x1, y1, ws):
    dx, dy = x1 - x0, y1 - y0
    for w in ws:
        ex, ey = w[2] - w[0], w[3] - w[1]
        den = dx * ey - dy * ex
        if abs(den) < 1e-12: continue
        t = ((w[0] - x0) * ey - (w[1] - y0) * ex) / den
        u = ((w[0] - x0) * dy - (w[1] - y0) * dx) / den
        if 1e-6 < t < 1 - 1e-6 and 0 < u < 1: return True
    return False
def seg_dist(px, py, a, b):
    (ax, ay), (bx, by) = a, b
    dx, dy = bx - ax, by - ay
    L2 = dx * dx + dy * dy or 1e-9
    t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / L2))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)
route = Z1["route"]
RSEG = list(zip(route, route[1:]))
def route_d(x, y):
    return min(seg_dist(x, y, a, b) for a, b in RSEG)
def stair_rect(st):
    _, _, x0, y0, x1, y1, z0, z1, w = st[:9]
    lead = st[9] if len(st) > 9 else 0
    xs, ys = sorted((x0, x1)), sorted((y0, y1))
    if x0 == x1: return (x0 - w / 2, x0 + w / 2, ys[0], ys[1], min(z0, z1), max(z0, z1))
    return (xs[0], xs[1], y0 - w / 2, y0 + w / 2, min(z0, z1), max(z0, z1))
STAIRS = [stair_rect(st) for st in Z1["stairs"]]
SP = Z1["spiral"]

AVOID = []  # (x, y, Z, r)
for o in Z1["openings"]: AVOID.append((o[3], o[4], o[5], o[6] / 2 + 1.4))
for e in Z1["enemies"]: AVOID.append((e[3], e[4], e[5], 1.5))
for st in Z1["staging"]: AVOID.append((st[3], st[4], st[5], 2.0))
for c in Z1["controls"]: AVOID.append((c[2], c[3], c[4], 2.2))
for f in Z1["fires"]: AVOID.append((f[2], f[3], f[4], 3.2))
for p in Z1["pickups"]: AVOID.append((p[3], p[4], p[5], 2.4))
AVOID.append((Z1["spawn"][0], Z1["spawn"][1], Z1["spawn"][2], 2.5))
BLOCKS = Z1["blocks"]

placed = []  # [id, room, type, X, Y, Z, yaw, loot, r]
def ok_item(t, X, Y, Z, room, nx, ny, check_route=True):
    a, d, r, _ = T[t]
    tx, ty = -ny, nx
    corners = [(X + tx * a / 2 * i + nx * d / 2 * j, Y + ty * a / 2 * i + ny * d / 2 * j) for i in (-1, 1) for j in (-1, 1)]
    for (x, y) in corners + [(X, Y)]:
        if not in_floor(x, y, Z, room): return False
        for (x0, x1, y0, y1, z0, z1) in STAIRS:
            if x0 - 0.3 < x < x1 + 0.3 and y0 - 0.3 < y < y1 + 0.3 and z0 - 0.5 <= Z <= z1 + 0.5: return False
        if room == SP["room"]:
            rr = math.hypot(x - SP["c"][0], y - SP["c"][1])
            if rr < SP["r1"] + 0.4: return False
    ws = wall_segs_at(Z)
    for i in range(4):
        (x0, y0), (x1, y1) = corners[[0, 1, 3, 2][i]], corners[[1, 3, 2, 0][i]]
        if crosses(x0, y0, x1, y1, ws): return False
    for (x, y) in corners:
        if crosses(X, Y, x, y, ws): return False
    # a lane in front: 1.7 m of floor past the prop, no wall in between
    fx, fy = X + nx * (d / 2 + 1.7), Y + ny * (d / 2 + 1.7)
    if not in_floor(fx, fy, Z, room) or crosses(X, Y, fx, fy, ws): return False
    for (x, y, z, rr) in AVOID:
        if abs(z - Z) < 1.5 and math.hypot(x - X, y - Y) < rr + r: return False
    for b in BLOCKS:
        if abs(b[4] - Z) < 1.0 and b[0] - 0.35 - r < X < b[1] + 0.35 + r and b[2] - 0.35 - r < Y < b[3] + 0.35 + r: return False
    if check_route and route_d(X, Y) < r + 1.0: return False
    for q in placed:
        if abs(q[5] - Z) < 1.0 and math.hypot(q[3] - X, q[4] - Y) < (q[8] + r) * 0.8 + 0.03: return False  # circles overstate square crates
    return True

def try_cluster(recipe, wx, wy, nx, ny, Z, room, check_route=True):
    tx, ty = -ny, nx
    items = []
    for (t, al, out) in R[recipe]:
        a, d, r, _ = T[t]
        jit = rng.uniform(-0.04, 0.04)
        X = wx + tx * al + nx * (0.06 + d / 2 + out)
        Y = wy + ty * al + ny * (0.06 + d / 2 + out)
        yaw = math.degrees(math.atan2(nx, ny)) + (rng.uniform(-8, 8) if t not in ("shelf", "rack_w", "bench", "barricade", "cask") else rng.uniform(-2, 2))
        if t in ("pot", "jar", "urn", "barrel", "stool", "skulls"): yaw = rng.uniform(-180, 180)
        if t == "cask": yaw = math.degrees(math.atan2(nx, ny)) - 90 + rng.uniform(-3, 3)  # its length (local x) out from the wall
        if t == "chair": yaw = math.degrees(math.atan2(-nx, -ny)) + rng.uniform(-25, 25)  # facing the table
        if not ok_item(t, X + tx * jit, Y + ty * jit, Z, room, nx, ny, check_route): return None
        items.append([t, X + tx * jit, Y + ty * jit, yaw, r])
        placed.append([None, room, t, X, Y, Z, yaw, None, r])  # provisional, so later items avoid it
    return items

def pick(weights):
    k = list(weights)
    return rng.choices(k, [weights[x] for x in k])[0]

n = 0
out_rows = []
def commit(items, room, Z):
    global n
    # replace the provisional rows with final ones
    del placed[len(placed) - len(items):]
    for (t, X, Y, yaw, r) in items:
        n += 1
        placed.append([f"k{n}", room, t, round(X, 3), round(Y, 3), Z, round(yaw, 1), None, r])

# 1) the art pass's crates and barrels (rooms 1-3) become clusters where they stood
for (kind, room, X, Y, Z, yaw) in Z1.get("breakseeds", []):
    best = None
    ws = wall_segs_at(Z)
    for w in ws:
        L = math.hypot(w[2] - w[0], w[3] - w[1])
        if L < 1e-6: continue
        tx, ty = (w[2] - w[0]) / L, (w[3] - w[1]) / L
        t = max(0, min(L, (X - w[0]) * tx + (Y - w[1]) * ty))
        px, py = w[0] + tx * t, w[1] + ty * t
        d = math.hypot(X - px, Y - py)
        if d < 2.2 and (best is None or d < best[0]):
            nx, ny = -ty, tx
            if (X - px) * nx + (Y - py) * ny < 0: nx, ny = -nx, -ny
            best = (d, px, py, nx, ny)
    if not best:
        print("  seed", kind, room, X, Y, "has no wall near: skipped"); continue
    _, px, py, nx, ny = best
    rec = "crates" if kind == "crates" else "barrels"
    for shift in (0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5):
        it = try_cluster(rec, px - ny * shift, py + nx * shift, nx, ny, Z, room)
        if it: commit(it, room, Z); break
        del placed[len(placed) - sum(1 for q in placed if q[0] is None):]
    else:
        print("  seed", kind, room, X, Y, "didn't fit")

# 2) themed clusters along every room's walls
def clean():
    while placed and placed[-1][0] is None: placed.pop()
for room in range(1, 10):
    floors = sorted({p[1] for p in plates if p[0] == room})
    cand = []
    wall_len = 0.0
    for Z in floors:
        for w in wall_segs_at(Z):
            if abs(w[4] - Z) > 0.05: continue   # stair-stepped runs: not a flat floor
            L = math.hypot(w[2] - w[0], w[3] - w[1])
            if L < 1.2: continue
            tx, ty = (w[2] - w[0]) / L, (w[3] - w[1]) / L
            for side in (1, -1):
                nx, ny = -ty * side, tx * side
                mx, my = (w[0] + w[2]) / 2 + nx * 0.6, (w[1] + w[3]) / 2 + ny * 0.6
                if in_room_floor(mx, my, Z) != room:
                    # try a few points along the run (a long wall can border several plates)
                    hits = [k for k in range(1, 6) if in_room_floor(w[0] + tx * L * k / 6 + nx * 0.6, w[1] + ty * L * k / 6 + ny * 0.6, Z) == room]
                    if not hits: continue
                seen = 0
                k = 0.7
                while k < L - 0.7:
                    px, py = w[0] + tx * k, w[1] + ty * k
                    if in_room_floor(px + nx * 0.6, py + ny * 0.6, Z) == room:
                        cand.append((px, py, nx, ny, Z)); seen += 0.5
                    k += 0.5
                wall_len += seen
    rng.shuffle(cand)
    target = max(2, int(wall_len / PER_M[room]))
    got = 0
    for (px, py, nx, ny, Z) in cand:
        if got >= target: break
        rec = pick(THEME[room])
        it = try_cluster(rec, px, py, nx, ny, Z, room)
        if it:
            commit(it, room, Z); got += 1
        else:
            clean()
    print("room %d: %d clusters (target %d), %d props so far" % (room, got, target, len(placed)))

# 3) loot in the pots and urns: about 40% hold a few runes (once only, saved); three hold a consumable
vessels = [q for q in placed if q[2] in ("pot", "jar", "urn")]
rng.shuffle(vessels)
for i, q in enumerate(vessels):
    if i < 3: q[7] = {"jar": 1} if i != 1 else {"ward": 1}
    elif rng.random() < 0.4: q[7] = {"runes": rng.randint(8, 15) if q[2] == "urn" else rng.randint(3, 10)}
rows = [[q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7]] for q in placed]
from collections import Counter
print("total %d props:" % len(rows), dict(Counter(r[2] for r in rows)), "| looted vessels:", sum(1 for r in rows if r[7]),
      "runes:", sum(r[7].get("runes", 0) for r in rows if r[7]))
types = {k: {"r": v[2], "kind": v[3]} for k, v in T.items()}
with open(os.path.join(SRC, "zone1-breakables-layout.js"), "w") as f:
    f.write("// Generated by production/environments/zone1/zone1_break_place.py (0.54.0). Do not edit by hand.\n")
    f.write("const ZONE1_BREAK_TYPES = " + json.dumps(types, separators=(",", ":")) + ";\n")
    f.write("const ZONE1_BREAK = " + json.dumps(rows, separators=(",", ":")) + ";\n")
print("wrote zone1-breakables-layout.js")
