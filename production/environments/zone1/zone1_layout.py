"""Zone 1 ("The Gatehouse Descent") greybox layout, 0.46.0.

Source: Astra's layout package (Claude project files zone1/, BK-Zone1-Complete-Handoff.pdf, pages 10-20).
Plan coordinates in metres: origin at the south edge of the chapel's top landing, +X east, +Y south (away
from the chapel), Z up with 0 at the landing floor. Game space: x = X, z = 19.7 + Y, y = 3.42 + Z.

Run: python3 -I production/environments/zone1/zone1_layout.py [FIXES]  (FIXES e.g. ABCD, see
zone1/layout-review.md). Writes src/world/zone1-layout.js and prints the checks.
"""
import json, math, sys, os

FIX = set(sys.argv[1] if len(sys.argv) > 1 else "ABCD")  # Reid approved all four, Dec 14
H, G, M, L = 6.84, 0.0, -6.84, -13.68
ROOMS = {  # name, branch, clear height, light colour (greybox tint)
    1: ("Gatehouse landing", "start", 4.2, 0xd9a066), 2: ("Guardroom", "hub", 5.6, 0xd9a066),
    3: ("Descent stair", "centre", 5.6, 0x6fb3a8), 4: ("Servants' cellars", "west", 5.6, 0xc98a4a),
    5: ("Cistern hall", "centre", 5.6, 0x6fb3a8), 6: ("Ossuary galleries", "east", 5.6, 0x9a7cc4),
    7: ("Armoury stair", "east", 5.6, 0x9a7cc4), 8: ("Gaoler's gate", "rejoin", 6.0, 0xb8b0a4),
    9: ("Chapel approach", "shared", 5.6, 0xc8d4e0), 10: ("Gatehouse stair", "fixed", 6.5, 0x888888),
}
# Floor plates (R2): room, band Z, [x0, x1, y0, y1]
PLATES = [
    (1, H, [-34, 58, 108, 118]),
    (2, H, [-58, 30, 88, 104]), (2, H, [-58, -48, 104, 118]), (2, H, [-48, -34, 110, 118]), (2, H, [-16, -8, 84, 88]),
    (3, H, [-20, -4, 74, 84]), (3, H, [-14, -10, 72, 74]),
    (5, G, [0, 16, 44, 56]), (5, G, [22, 32, 44, 56]),
    (9, G, [-4, 4, 0, 24]), (9, G, [4, 12, 16, 24]),
    (3, M, [-26, 0, 74, 88]), (3, M, [-14, -10, 72, 74]),
    (4, M, [-50, -26, 34, 88]), (4, M, [-26, -10, 34, 44]), (4, M, [-26, -16, 44, 50]),
    (5, M, [0, 32, 44, 56]), (5, M, [12, 32, 56, 76]), (5, M, [0, 32, 76, 88]), (5, M, [-16, 0, 44, 50]),
    (8, M, [-10, 10, 24, 44]), (8, M, [-4, 4, 16, 24]),
    (9, M, [-48, 48, 2, 10]), (9, M, [-48, -36, 10, 24]), (9, M, [-36, -4, 16, 24]), (9, M, [-58, -48, 8, 20]), (9, M, [36, 48, 10, 24]),
    (5, L, [0, 16, 44, 56]),
    (6, L, [32, 48, 44, 66]), (6, L, [48, 58, 54, 66]), (6, L, [54, 58, 66, 74]), (6, L, [32, 58, 74, 90]), (6, L, [54, 58, 90, 102]),
    (7, L, [36, 48, 30, 44]), (7, L, [48, 58, 20, 44]),
    (10, G, [-5.975, 5.975, -3.06, 0]),  # the existing landing (fixed: collision only, not drawn)
]
DYNAMIC_PLATES = {"P5": (5, G, [16, 22, 48, 52])}  # the toppled column's walkable top, once it seats
# Stairs (R3): id, room, start XY, end XY, Z0, Z1, width, lead, flights, risers per flight, rest, tail
STAIRS = [
    ("W4", 4, (-54, 88), (-54, 34), H, M, 8, 2.84, 4, 18, 3.28, 6.76),
    ("E1", 6, (30, 93), (58, 93), H, G, 6, 4, 2, 18, 2.72, 4),
    ("E2", 6, (58, 99), (30, 99), G, M, 6, 4, 2, 18, 2.72, 4),
    ("E3", 6, (30, 105), (58, 105), M, L, 6, 4, 2, 18, 2.72, 4),
    ("U5", 5, (3, 76), (3, 56), M, G, 6, 0, 2, 18, 2.72, 0),
    ("D5", 5, (9, 76), (9, 56), M, L, 6, 0, 2, 18, 2.72, 0),
    ("D6", 6, (32, 70), (54, 70), M, L, 8, 2, 2, 18, 2.72, 0),
    ("U7", 7, (36, 36), (10, 36), L, M, 8, 3, 2, 18, 2.72, 3),
    ("J7", 7, (53, 44), (53, 54), L, -11.78, 10, 2.8, 1, 10, 0, 2.4),
    ("U9", 9, (36, 20), (12, 20), M, G, 8, 2, 2, 18, 2.72, 2),
    ("GS", 10, (0, -3.06), (0, -11.7), G, -3.42, 11.95, 0, 1, 18, 0, 0),  # existing gatehouse stair (fixed)
]
SPIRAL = {"room": 3, "c": (-12, 64), "r0": 6, "r1": 10, "walk": 8, "top": H, "flights": [
    (1.963, 10.603, 6.84, 3.42), (14.53, 23.17, 3.42, 0), (27.096, 35.736, 0, -3.42), (39.662, 48.302, -3.42, -6.84)],
    "end": 16 * math.pi, "neck": (-14, -10)}
# Interior partitions (R2): band Z, (x0, y0, x1, y1). Plate edges between rooms get walls automatically.
PARTITIONS = [
    (M, (-50, 72, -26, 72)), (M, (-32, 80, -26, 80)), (M, (-40, 48, -40, 64)), (M, (-40, 48, -26, 48)),
    (M, (-40, 52, -26, 52)), (M, (-40, 64, -26, 64)), (M, (-26, 48, -26, 50)),
    (M, (16, 44, 16, 60)), (M, (16, 60, 32, 60)), (M, (20, 60, 20, 76)), (M, (20, 76, 24, 76)), (M, (0, 80, 12, 80)),
    (M, (0, 76, 0, 80)), (M, (6, 76, 6, 80)), (M, (12, 76, 12, 80)),
    (M, (-4, 24, 4, 24)), (M, (-48, 8, -48, 20)),
    (L, (46, 54, 46, 66)), (L, (32, 54, 48, 54)), (L, (44, 74, 44, 90)), (L, (32, 66, 54, 66)), (L, (32, 74, 54, 74)),
    (L, (48, 30, 48, 44)), (L, (48, 30, 58, 30)),
]
# Openings (E1/E2): id, rooms, centre XYZ, width, height, type, control
OPENINGS = [
    ("01", (1, 2), (-34, 114, H), 4, 4, "open", None), ("02", (2, 3), (-12, 84, H), 4, 4, "open", None),
    ("03", (2, 4), (-54, 88, H), 4, 4, "open", None), ("04", (2, 6), (30, 93, H), 4, 4, "open", None),
    ("05", (3, 4), (-26, 84, M), 4, 4, "door", None), ("06", (4, 3), (-26, 76, M), 3, 3.6, "lever", "X1"),
    ("07", (3, 5), (0, 84, M), 4, 4, "open", None), ("08", (4, 4), (-40, 72, M), 4, 4, "door", None),
    ("09", (4, 4), (-40, 58, M), 3, 3.6, "torch", "P1"), ("10", (4, 4), (-33, 52, M), 4, 4, "illusory", "P3"),
    ("11", (4, 5), (-16, 47, M), 4, 4, "open", None), ("12", (4, 8), (-10, 38, M), 4, 4, "door", None),
    ("13", (8, 5), (4, 44, M), 4, 4, "lever", "X2"), ("14", (5, 5), (24, 60, M), 4, 4, "door", None),
    ("15", (5, 5), (3, 80, M), 3.6, 4, "water", "P2"), ("16", (5, 5), (9, 80, M), 3.6, 4, "water", "P2"),
    ("17", (5, 6), (32, 70, M), 4, 4, "open", None), ("18", (6, 6), (46, 58, L), 3.6, 4, "door", None),
    ("19", (6, 6), (42.5, 54, L), 3.6, 4, "door", None), ("20", (6, 6), (44, 82, L), 3.6, 4, "rope", "P4"),
    ("21", (6, 0), (32, 82, L), 4, 4, "sealed", None), ("22", (6, 7), (44, 44, L), 4, 4, "door", None),
    ("23", (7, 7), (48, 36, L), 3, 4, "locked", "K2"), ("24", (7, 7), (53, 30, L), 3.6, 4, "door", None),
    ("25", (7, 6), (53, 54, -11.78), 4, 3.6, "oneway", "X3"), ("26", (7, 8), (10, 36, M), 4, 4, "door", None),
    ("27", (8, 8), (0, 24, M), 6, 4.5, "portcullis", "G8"), ("28", (8, 9), (-4, 20, M), 4, 4, "open", None),
    ("29", (9, 9), (-48, 14, M), 3.6, 4, "door", None), ("30", (9, 10), (0, 0, G), 6, 4.5, "open", None),
    ("31", (4, 4), (-50, 38, M), 4, 4, "open", None),
]
# Markers (M1-M3)
FIRES = [("A", 2, (18, 96, H), "W"), ("B", 5, (14, 70.566, M), "S"), ("C", 8, (0, 22.8, M), "W")]
SPAWN = (50, 114, H, "W")
ENEMIES = [  # id, type, room, XYZ, facing, patrol
    ("W2", "W", 2, (-52, 98, H), "S", None), ("C3", "C", 3, (-16, 78, H), "SE", None), ("T3", "T", 3, (-11, 82, M), "N", None),
    ("W4a", "W", 4, (-36, 82, M), "E", None), ("W4b", "W", 4, (-44, 66, M), "SE", None), ("C4", "C", 4, (-30, 60, M), "W", None),
    ("W5a", "W", 5, (4, 48, M), "E", [(4, 48), (10, 48), (10, 52), (4, 52)]),
    ("W5b", "W", 5, (14, 84, M), "E", [(14, 84), (18, 84), (18, 81), (14, 81)]),
    ("W5c", "W", 5, (28, 72, M), "N", [(28, 72), (28, 65), (24, 65), (24, 72)]),
    ("T5", "T", 5, (9, 50, G), "W", None), ("G5", "G", 5, (24, 51, M), "S", None),
    ("W6a", "W", 6, (52, 61, L), "SE", None), ("C6a", "C", 6, (34, 62, L), "E", None), ("W6b", "W", 6, (39, 48, L), "SE", None),
    ("C6b", "C", 6, (46, 86, L), "N", None), ("C6c", "C", 6, (34, 78, L), "SE", None),
    ("W7a", "W", 7, (40, 33, L), "SE", None), ("W7b", "W", 7, (46, 38, L), "S", None), ("C7", "C", 7, (55, 40, L), "NW", None),
    ("T7", "T", 7, (52, 24, L), "S", None), ("G8", "G", 8, (0, 31, M), "S", None),
    ("W9a", "W", 9, (-42, 16, M), "SE", None), ("T9", "T", 9, (42, 14, M), "N", None), ("W9b", "W", 9, (-54, 14, M), "E", None),
]
PICKUPS = [  # id, kind, room, XYZ, detail
    ("F1", "runes", 1, (10, 114, H), 50), ("N2", "note", 2, (-20, 96, H), "n2"), ("R3", "runes", 3, (-20, 82.4, M), 80),
    ("S4", "shard", 4, (-33, 50, M), None), ("K1", "key", 5, (14, 47, M), "handle"), ("S5", "shard", 5, (28, 50, G), None),
    ("R5", "runes", 5, (24, 45, M), 150), ("N5", "note", 5, (9, 48, L), "n5"), ("K2", "key", 6, (40, 82, L), "gate"),
    ("S6", "shard", 6, (36, 82, L), None), ("R7", "runes", 7, (53, 22, L), 120), ("R9", "runes", 9, (-56, 14, M), 100),
]
CONTROLS = [  # id, kind, XYZ, what it does
    ("X1", "lever", (-27, 76, M), "06"), ("X2", "lever", (9.6, 41.5, M), "13"), ("X3", "kick", (53, 53, -11.78), "25"),
    ("P1", "bracket", (-41, 58, M), "09"), ("P2a", "valve", (3, 81, M), "P2"), ("P2b", "valve", (9, 81, M), "P2"),
    ("P3", "panel", (-33, 52, M), "10"), ("P4", "rope", (49, 82, L), "20"), ("P5", "column", (15, 50, G), "P5"),
    ("G8x", "gaoler", (0, 31, M), "27"),
]
BELL_VIEWS = [("V1", (44, 108, 8.54)), ("V2", (24, 88, 8.54)), ("V3", (-7, 74, 8.54)), ("V4", (-46, 34, -5.14)), ("V5", (12, 44, 1.7)),
              ("V5m", (-2, 44, -5.14)), ("V6", (41, 44, -11.98)), ("V7", (46, 42, -11.98)), ("V8", (-8, 24, -5.14)), ("V9", (0, 18, 1.7))]
# The timed first pass (T3), plan XY; the bot opens what it meets.
ROUTE = [(50, 114), (10, 114), (-34, 114), (-51.5, 114), (-51.5, 96), (18, 96), (-12, 96), (-12, 84), (-12, 74), "spiral",
         (-12, 74), (-12, 76), (-22, 84), (-26, 84), (-33.464, 84), (-33.464, 76), (-27, 76), (-40, 76), (-40, 72), (-45, 64),
         (-45, 47), (-16, 47), (14, 47), (14, 70.566), (14, 82.283), (28, 82.283), (28, 70), (32, 70), (55, 70), (55, 58),
         (42.5, 58), (42.5, 49), (44, 49), (44, 44), (44, 36), (10, 36), (0, 24.5), (0, 22.8), (0, 20), (-4, 20), (-42, 20),
         (-42, 6), (42, 6), (42, 20), (0, 20), (0, 0), (0, -3.06)]
FIGHTS = 285  # seconds of fights on the timed route (T1)

BREAKABLES = []  # 0.54.0: the zone's breakables are placed by zone1_break_place.py (src/world/zone1-breakables-layout.js)
# ---------------- review fixes (zone1/layout-review.md), applied only when Reid approves ----------------

def swap(lst, key, new):
    return [new if x[0] == key else x for x in lst]
if "A" in FIX:  # A: room 1 is 48 m with a dog-leg, room 2's east arm narrows, campfire A in the middle of the hub
    PLATES = [p for p in PLATES if p[0] not in (1, 2)] + [
        (1, H, [-34, 14, 108, 118]),
        (2, H, [-58, -4, 88, 104]), (2, H, [-4, 30, 88, 98]), (2, H, [-58, -48, 104, 118]), (2, H, [-48, -34, 110, 118]), (2, H, [-16, -8, 84, 88])]
    PARTITIONS += [(H, (-10, 108, -10, 113)), (H, (2, 113, 2, 118))]
    SPAWN = (10, 115.5, H, "W")
    PICKUPS = swap(PICKUPS, "F1", ("F1", "runes", 1, (-4, 110, H), 50))
    PICKUPS = swap(PICKUPS, "N2", ("N2", "note", 2, (-30, 100, H), "n2"))
    FIRES = swap(FIRES, "A", ("A", 2, (-20, 95, H), "E"))
    BELL_VIEWS = swap(BELL_VIEWS, "V1", ("V1", (-20, 108, 8.54)))
    BELL_VIEWS = swap(BELL_VIEWS, "V2", ("V2", (12, 88, 8.54)))
if "B" in FIX:  # B: room 9 is one climb: annex east door, a short lane under the stair top, Astra's U9, then north
    PLATES = [p for p in PLATES if p[0] != 9] + [
        (9, G, [-4, 4, 0, 24]), (9, G, [4, 12, 16, 24]),
        (9, M, [4, 12, 16, 24]), (9, M, [4, 36, 8, 16]), (9, M, [36, 48, 8, 24]), (9, M, [20, 28, 2, 8])]
    PARTITIONS = [p for p in PARTITIONS if p[1] != (-48, 8, -48, 20)]
    OPENINGS = swap(OPENINGS, "28", ("28", (8, 9), (4, 20, M), 4, 4, "open", None))
    OPENINGS = swap(OPENINGS, "29", ("29", (9, 9), (24, 8, M), 3.6, 4, "door", None))
    ENEMIES = swap(ENEMIES, "W9a", ("W9a", "W", 9, (20, 12, M), "W", None))
    ENEMIES = swap(ENEMIES, "W9b", ("W9b", "W", 9, (24, 4, M), "N", None))
    PICKUPS = swap(PICKUPS, "R9", ("R9", "runes", 9, (26, 3, M), 100))
if "D" in FIX:  # D: campfire B2 in an alcove at the top of U7, just before the Gaoler's door 26
    PLATES.append((7, M, [10, 14, 40, 44]))
    FIRES.append(("B2", 7, (12, 42.3, M), "N"))
    CONTROLS.append(("B5", "brazier", (-13, 47, M), "beacon"))  # West: a lit brazier at door 11 points to B
if "C" in FIX:  # C: door 05 is the cellars' one-way back to the spiral foot (opened from 4a); gate 06 goes
    OPENINGS = [o for o in OPENINGS if o[0] != "06"]
    OPENINGS = swap(OPENINGS, "05", ("05", (4, 3), (-26, 84, M), 4, 4, "lever", "X1"))
    CONTROLS = swap(CONTROLS, "X1", ("X1", "lever", (-29.5, 87.6, M), "05"))  # 0.52.0: on the side wall, off the gate
if FIX >= set("ABCD"):  # the cross-branch timed route on the fixed layout
    ROUTE = [(10, 115.5), (6, 110.5), (-4, 110.5), (-7, 115.5), (-34, 115.5), (-34, 114), (-51.5, 114), (-51.5, 96), (-21.5, 96),
             (-54, 94), (-54, 88), (-54, 36), (-50, 38), (-45, 40), (-45, 66), (-40, 70), (-40, 76), (-34, 82), (-28.5, 84),
             (-22, 84), (0, 84), (14, 82.283), (14, 71.8), (14, 82.283), (28, 82.283), (28, 70), (32, 70), (55, 70), (55, 58),
             (42.5, 58), (42.5, 49), (44, 49), (44, 36), (12, 36), (10, 36), (0, 25.5), (-1.4, 24.1), (-2, 21.5), (2, 20), (6, 20), (8, 12), (42, 12),
             (42, 20), (36, 20), (12, 20), (0, 20), (0, 0), (0, -3.06)]
    FIGHTS = 13 * 15 + 60

# ---------------- surfaces ----------------
def stair_profile(s):
    """Floor Z along a straight stair as a function of distance d from its start (stepped and smooth)."""
    sid, room, a, b, z0, z1, w, lead, fl, ris, rest, tail = s
    total_rise = z1 - z0
    n = fl * ris
    dz = total_rise / n
    segs, d = [], lead
    for f in range(fl):
        segs.append((d, d + ris * 0.48, f * ris))
        d += ris * 0.48 + rest
    return segs, dz

def stair_z(s, d, smooth=False):
    segs, dz = stair_profile(s)
    z0 = s[4]
    k = 0
    for (d0, d1, before) in segs:
        if d <= d0:
            return z0 + before * dz
        if d <= d1:
            t = (d - d0) / 0.48
            k = before + (t if smooth else math.floor(t) + 1)
            return z0 + min(k, before + s[9]) * dz
        k = before + s[9]
    return z0 + k * dz

def stair_rect(s):
    (ax, ay), (bx, by), w = s[2], s[3], s[6]
    if ax == bx:
        return [ax - w / 2, ax + w / 2, min(ay, by), max(ay, by)]
    return [min(ax, bx), max(ax, bx), ay - w / 2, ay + w / 2]

def stair_d(s, x, y):
    (ax, ay), (bx, by) = s[2], s[3]
    L_ = math.hypot(bx - ax, by - ay)
    return ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / L_

def spiral_z(s, smooth=False):
    S = SPIRAL
    if s <= S["flights"][0][0]:
        return S["top"]
    for (a, b, top, bot) in S["flights"]:
        if s < a:
            return top
        if s <= b:
            t = (s - a) / 0.48
            k = t if smooth else min(18, math.floor(t) + 1)
            return top - 0.19 * k
    return S["flights"][-1][3]

def inside(r, x, y, e=1e-6):
    return r[0] - e <= x <= r[1] + e and r[2] - e <= y <= r[3] + e

def heights(x, y, dyn=()):
    """Every walk surface at (x, y): list of (Z, room, piece id)."""
    out = []
    for i, (room, z, r) in enumerate(PLATES):
        if inside(r, x, y):
            out.append((z, room, "p%d" % i))
    for k in dyn:
        room, z, r = DYNAMIC_PLATES[k]
        if inside(r, x, y):
            out.append((z, room, k))
    for s in STAIRS:
        if inside(stair_rect(s), x, y):
            out.append((stair_z(s, stair_d(s, x, y)), s[1], s[0]))
    cx, cy = SPIRAL["c"]
    r = math.hypot(x - cx, y - cy)
    if SPIRAL["r0"] <= r <= SPIRAL["r1"]:
        th = math.atan2(x - cx, y - cy) % (2 * math.pi)
        for tt in (th, th + 2 * math.pi, th - 2 * math.pi):
            s = tt * SPIRAL["walk"]
            if -2 <= s <= SPIRAL["end"] + 2:
                out.append((spiral_z(min(max(s, 0), SPIRAL["end"])), SPIRAL["room"], "spiral"))
    return out

def opening_at(x, y, z, tol_z=0.6):
    for o in OPENINGS:
        ox, oy, oz = o[2]
        if abs(z - oz) > (2.0 if o[5] == "oneway" else tol_z):  # a one-way drop: its lower side counts too
            continue
        # on a vertical edge (x = ox) or a horizontal edge (y = oy)
        if abs(x - ox) < 0.35 and abs(y - oy) <= o[3] / 2 + 1e-6:
            return o
        if abs(y - oy) < 0.35 and abs(x - ox) <= o[3] / 2 + 1e-6:
            return o
    return None

def same_group(a, b):
    return a == b

# ---------------- walls ----------------
STEP = 0.25
walls = []  # (x0, y0, x1, y1, zlo, zhi, room)

def piece_edges():
    """Rect pieces (plates and stairs) with their room and a function for floor Z at a point."""
    for i, (room, z, r) in enumerate(PLATES):
        yield room, r, (lambda x, y, z=z: z), room == 10
    for s in STAIRS:
        yield s[1], stair_rect(s), (lambda x, y, s=s: stair_z(s, stair_d(s, x, y))), s[1] == 10

def edge_samples(r):
    x0, x1, y0, y1 = r
    for (ax, ay, bx, by, nx, ny) in ((x0, y0, x1, y0, 0, -1), (x0, y1, x1, y1, 0, 1), (x0, y0, x0, y1, -1, 0), (x1, y0, x1, y1, 1, 0)):
        L_ = math.hypot(bx - ax, by - ay)
        n = max(1, round(L_ / STEP))
        for k in range(n):
            t0, t1 = k / n, (k + 1) / n
            mx, my = ax + (bx - ax) * (t0 + t1) / 2, ay + (by - ay) * (t0 + t1) / 2
            yield (ax + (bx - ax) * t0, ay + (by - ay) * t0, ax + (bx - ax) * t1, ay + (by - ay) * t1, mx, my, nx, ny)

raw = []
gaps = {}  # openings that need a blocker: id -> sample count
for room, r, zf, fixed in piece_edges():
    for (ax, ay, bx, by, mx, my, nx, ny) in edge_samples(r):
        z = zf(mx - nx * 0.05, my - ny * 0.05)
        out = heights(mx + nx * 0.12, my + ny * 0.12, dyn=("P5",))
        match = [h for h in out if abs(h[0] - z) < 0.3]
        o = opening_at(mx, my, z)
        if o and o[5] == "oneway":
            match = [1]
        if any(h == 1 or h[1] == room for h in match) and not (o and o[5] == "sealed"):
            continue  # same room, same height: open floor
        if o:
            gaps.setdefault(o[0], 0)
            continue  # an opening (doors get their own blocker)
        raw.append((ax, ay, bx, by, z, room, fixed))

# Interior partitions: split by openings, at the band height.
for z, (ax, ay, bx, by) in PARTITIONS:
    L_ = math.hypot(bx - ax, by - ay)
    n = max(1, round(L_ / STEP))
    room = next((h[1] for dx, dy in ((0.2, 0.2), (-0.2, -0.2), (0.2, -0.2), (-0.2, 0.2))  # either side (0.48.3: two
                 for h in heights((ax + bx) / 2 + dx, (ay + by) / 2 + dy) if abs(h[0] - z) < 0.3), 0)  # room-0 walls in room 6)
    for k in range(n):
        t0, t1 = k / n, (k + 1) / n
        mx, my = ax + (bx - ax) * (t0 + t1) / 2, ay + (by - ay) * (t0 + t1) / 2
        if opening_at(mx, my, z):
            continue
        raw.append((ax + (bx - ax) * t0, ay + (by - ay) * t0, ax + (bx - ax) * t1, ay + (by - ay) * t1, z, room, False))

# Merge collinear, touching samples into runs; a run follows a stair's changing floor (|dz| < 0.5 per sample).
def line_key(w):
    if abs(w[1] - w[3]) < 1e-6:
        return ("h", round(w[1], 3)), min(w[0], w[2]), max(w[0], w[2])
    return ("v", round(w[0], 3)), min(w[1], w[3]), max(w[1], w[3])
chains = {}
for w in sorted(raw, key=lambda w: (line_key(w)[0], line_key(w)[1])):
    k, a0, a1 = line_key(w)
    runs = chains.setdefault((k, w[6]), [])
    for r in runs:
        if abs(r["a1"] - a0) < 1e-6 and abs(r["zl"] - w[4]) < 0.5 and max(r["hi"], w[4]) - min(r["lo"], w[4]) <= 1.0:
            r["a1"], r["zl"] = a1, w[4]
            r["lo"], r["hi"] = min(r["lo"], w[4]), max(r["hi"], w[4])
            break
    else:
        runs.append({"a0": a0, "a1": a1, "zl": w[4], "lo": w[4], "hi": w[4], "room": w[5]})
seen, WALLS = set(), []
for (k, fixed), runs in chains.items():
    for r in runs:
        if k[0] == "h":
            seg = (r["a0"], k[1], r["a1"], k[1])
        else:
            seg = (k[1], r["a0"], k[1], r["a1"])
        key = tuple(round(v, 2) for v in seg + (r["lo"],))
        if key in seen:
            continue
        seen.add(key)
        clear = ROOMS.get(r["room"], ("", "", 5.6))[2]
        WALLS.append([round(v, 3) for v in seg] + [round(r["lo"], 3), round(r["hi"] - r["lo"] + clear, 2), r["room"], 1 if fixed else 0])
# ---------------- checks ----------------
fails = []
for s in STAIRS:
    sid, room, a, b, z0, z1, w, lead, fl, ris, rest, tail = s
    length = math.hypot(b[0] - a[0], b[1] - a[1])
    built = lead + fl * ris * 0.48 + (fl - 1) * rest + tail
    if abs(built - length) > 0.01 and sid != "GS":
        fails.append("stair %s: %.2f m built on a %.2f m strip" % (sid, built, length))
    if abs(abs(z1 - z0) - fl * ris * 0.19) > 0.011:
        fails.append("stair %s: rise %.2f vs %d risers" % (sid, z1 - z0, fl * ris))
    zs, ze = stair_z(s, 0), stair_z(s, length)
    if abs(zs - z0) > 0.01 or abs(ze - z1) > 0.01:
        fails.append("stair %s: ends at %.2f / %.2f" % (sid, zs, ze))
for o in OPENINGS:
    x, y, z = o[2]
    if o[5] == "oneway":
        continue
    sides = [h for h in heights(x + 0.3, y + 0.3) + heights(x - 0.3, y - 0.3) if abs(h[0] - z) < 0.6]
    if not sides and o[5] != "sealed":
        fails.append("opening %s has no floor at its sill" % o[0])
def floor_at(x, y, z):
    hs = [h for h in heights(x, y, dyn=("P5",)) if abs(h[0] - z) < 0.6]
    return hs[0] if hs else None
# Enemies thread (0.47.0, plan: project files zone1-enemies/plan.md). Reid's density rule: something every 15-20 m of
# path. Every enemy gets a role and an optional group (a group wakes together):
#   sentry (stands its post), patrol (walks its loop), ambush (hidden until ~4 m), drop (falls from the beams when
#   you pass under), ranged (a Thrower holding a perch), sleeper (slumped, wakes when you come close or loot).
def stair_floor(x, y, near):
    hs = [h[0] for h in heights(x, y)]
    return round(min(hs, key=lambda z: abs(z - near)), 2)
ENEMIES += [
    ("W1", "W", 1, (-14, 116.5, H), "N", None, "sleeper", None),
    ("W2b", "W", 2, (-53, 109, H), "E", None, "sentry", None),
    ("T4s", "T", 4, (-54, 35.5, M), "S", None, "ranged", None),
    ("C4s", "C", 4, (-54, 60, stair_floor(-54, 60, 0)), "N", None, "drop", None),
    ("W3m", "W", 3, (-12, 56, G), "E", None, "sentry", None),
    ("C3d", "C", 3, (-20, 64, -3.42), "S", None, "drop", None),
    ("W4c", "W", 4, (-38.5, 74.5, M), "N", None, "sentry", "door08"),
    ("W4d", "W", 4, (-41.5, 74.5, M), "N", None, "sentry", "door08"),
    ("C5", "C", 5, (20, 79, M), "W", None, "ambush", None),
    ("W5d", "W", 5, (24, 62.5, M), "N", None, "sentry", None),
    ("W6e1", "W", 6, (57, 96, G), "W", None, "sentry", None),
    ("W6e2", "W", 6, (31, 102, M), "E", None, "sentry", None),
    ("C6e", "C", 6, (44, 105, stair_floor(44, 105, -10)), "E", None, "drop", None),
    ("T6", "T", 6, (56, 70, L), "W", None, "ranged", None),
    ("W6c", "W", 6, (44, 58, L), "E", None, "sentry", None),
    ("W9c", "W", 9, (10, 18.5, G), "E", None, "sentry", "u9"),
    ("W9d", "W", 9, (10, 21.5, G), "E", None, "sentry", "u9"),
    ("C9", "C", 9, (2, 8, G), "N", None, "ambush", None),
    # gap fillers from zone_route.py's density check
    ("W4e", "W", 4, (-45, 50, M), "N", None, "sentry", None),
    ("C6d", "C", 6, (42, 70, stair_floor(42, 70, -10)), "W", None, "drop", None),
    ("C9d", "C", 9, (26, 20, stair_floor(26, 20, -3)), "E", None, "drop", None),
]
PICKUPS += [  # small rune caches on corpses, where the route had nothing for >25 m
    ("R1b", "runes", 1, (-30, 110.5, H), 30), ("R2c", "runes", 2, (-54, 86.5, H), 30), ("R7b", "runes", 7, (24, 37.5, stair_floor(24, 37.5, -10)), 60),
    ("R9b", "runes", 9, (8, 10, M), 40), ("R4s", "runes", 4, (-54, 73, stair_floor(-54, 73, 2)), 30)]
ROLES = {"W5a": ("patrol", None), "W5b": ("patrol", None), "W5c": ("patrol", None), "T3": ("ranged", None), "T5": ("ranged", None),
         "T7": ("ranged", "armoury"), "T9": ("ranged", None), "C3": ("ambush", None), "C4": ("ambush", None), "C6a": ("ambush", None),
         "C6b": ("ambush", None), "C6c": ("ambush", None), "C7": ("drop", "armoury"), "W7a": ("sentry", "armoury"),
         "W7b": ("sentry", "armoury"), "W6a": ("sentry", "oss"), "W6b": ("sentry", "oss"), "G5": ("elite", None), "G8": ("elite", None)}
ENEMIES = [e if len(e) > 6 else e + ROLES.get(e[0], ("sentry", None)) for e in ENEMIES]
for kind, items in (("enemy", [(e[0], e[3]) for e in ENEMIES]), ("pickup", [(p[0], p[3]) for p in PICKUPS]),
                    ("control", [(c[0], c[2]) for c in CONTROLS]), ("fire", [(f[0], f[2]) for f in FIRES])):
    for i, (x, y, z) in items:
        if i in ("C7",):
            continue  # starts on a ledge 1.9 m up (Astra)
        if not floor_at(x, y, z):
            fails.append("%s %s at (%g, %g, %g) has no floor" % (kind, i, x, y, z))
# Route length, first pass at 1.4 m/s plus fights.
dist, last = 0.0, None
for p in ROUTE:
    if p == "spiral":
        dist += SPIRAL["end"]
        continue
    if last:
        dist += math.hypot(p[0] - last[0], p[1] - last[1])
    last = p
print("zone1: %d plates, %d stairs, %d walls, %d openings, %d enemies, %d pickups, fixes=%s"
      % (len(PLATES), len(STAIRS), len(WALLS), len(OPENINGS), len(ENEMIES), len(PICKUPS), "".join(sorted(FIX)) or "none"))
print("route %.1f m -> %.0f s walk + %d s fights = %s" % (dist, dist / 1.4, FIGHTS, "%d:%02d" % divmod(round(dist / 1.4 + FIGHTS), 60)))
print("checks: %d failed" % len(fails))
for f in fails:
    print("  FAIL", f)

data = {
    "fix": "".join(sorted(FIX)), "rooms": {k: {"name": v[0], "branch": v[1], "clear": v[2], "tint": v[3]} for k, v in ROOMS.items()},
    "plates": [[room, z] + r for room, z, r in PLATES],
    "dyn": {k: [v[0], v[1]] + v[2] for k, v in DYNAMIC_PLATES.items()},
    "stairs": [list(s[:2]) + list(s[2]) + list(s[3]) + list(s[4:]) for s in STAIRS],
    "spiral": SPIRAL, "walls": WALLS,
    "openings": [[o[0], o[1][0], o[1][1]] + list(o[2]) + [o[3], o[4], o[5], o[6]] for o in OPENINGS],
    "fires": [[f[0], f[1]] + list(f[2]) + [f[3]] for f in FIRES], "spawn": list(SPAWN),
    "enemies": [[e[0], e[1], e[2]] + list(e[3]) + list(e[4:8]) for e in ENEMIES],
    "pickups": [[p[0], p[1], p[2]] + list(p[3]) + [p[4]] for p in PICKUPS],
    "controls": [[c[0], c[1]] + list(c[2]) + [c[3]] for c in CONTROLS],
    "views": [[v[0]] + list(v[1]) for v in BELL_VIEWS],
    "breakables": [[b[0], b[1]] + list(b[2]) for b in BREAKABLES],
    "route": ROUTE,
}
out = os.path.join(os.path.dirname(__file__), "..", "..", "..", "src", "world", "zone1-layout.js")
with open(out, "w") as f:
    f.write("/* Generated by production/environments/zone1/zone1_layout.py (Astra's zone 1 tables). Do not edit. */\n")
    f.write("const ZONE1 = " + json.dumps(data, separators=(",", ":")) + ";\n")
print("wrote", os.path.normpath(out), os.path.getsize(out), "bytes")

# ---------------- art export (0.48.0): ceilings, wall faces with sides, ceiling caps, openings ----------------
# zone1_build.py (Blender) builds the closed room shells from this; zone.js reads the vaults for the camera.
# Ceilings: every plate gets a segmental barrel vault across its short span, springing at `spring` above its floor,
# its rise capped under anything walkable overhead (flat, beamed, when there's no room). Stairs get a raking vault
# that follows the smoothed flight; the spiral keeps its 4.2 m soffit. Wall faces run from under the floor up to the
# ceiling of the piece they face, so the end walls close the vaults themselves; where two pieces of a room meet
# with no wall and their ceilings differ, a cap face closes the step.
ART_SPRING = 4.4          # m above the floor where vaults spring (clear heights are 5.6; room 1's 4.2 -> 3.4)
STAIR_SPRING = 3.7        # m above a stair's smoothed floor
def plate_vault(i):
    room, Z, r = PLATES[i]
    x0, x1, y0, y1 = r
    clear = ROOMS[room][2]
    spring = Z + min(ART_SPRING, clear - 0.8)
    axis = "x" if x1 - x0 >= y1 - y0 else "y"      # the barrel runs along the long side
    span = (y1 - y0) if axis == "x" else (x1 - x0)
    cap = Z + 9.0
    for j, (room2, Z2, r2) in enumerate(PLATES):
        if j == i or Z2 <= Z + 1.0: continue
        if min(x1, r2[1]) - max(x0, r2[0]) > 0.3 and min(y1, r2[3]) - max(y0, r2[2]) > 0.3:
            cap = min(cap, Z2 - 0.5)
    for s in STAIRS:
        rs = stair_rect(s)
        if min(x1, rs[1]) - max(x0, rs[0]) > 0.3 and min(y1, rs[3]) - max(y0, rs[2]) > 0.3 and min(s[4], s[5]) > Z + 1.0:
            cap = min(cap, min(s[4], s[5]) - 0.5)
    rise = min(0.3 * span, 3.2, cap - spring)
    if rise < 0.35:  # no room overhead: a flat, beamed ceiling
        return {"axis": axis, "spring": round(min(spring, cap), 3), "rise": 0.0, "span": span, "c": ((y0 + y1) / 2 if axis == "x" else (x0 + x1) / 2)}
    return {"axis": axis, "spring": round(spring, 3), "rise": round(rise, 3), "span": span, "c": (y0 + y1) / 2 if axis == "x" else (x0 + x1) / 2}
VAULTS = [plate_vault(i) for i in range(len(PLATES))]
def vault_h(v, x, y):
    if v["rise"] <= 0: return v["spring"]
    u = (y if v["axis"] == "x" else x) - v["c"]; hs = v["span"] / 2; r = v["rise"]
    R = (hs * hs + r * r) / (2 * r)
    return v["spring"] + math.sqrt(max(R * R - u * u, 0)) - (R - r)
def stair_vault(s, x, y):
    (ax, ay), (bx, by), w = s[2], s[3], s[6]
    u = (x - ax) if ax == bx else (y - ay)
    hs = w / 2; r = min(0.22 * w, 1.4); R = (hs * hs + r * r) / (2 * r)
    return stair_z(s, stair_d(s, x, y), smooth=True) + STAIR_SPRING + math.sqrt(max(R * R - u * u, 0)) - (R - r)
STAIR_BY_ID = {s[0]: s for s in STAIRS}
def ceil_at(piece, x, y):
    if piece.startswith("p") and piece[1:].isdigit(): return vault_h(VAULTS[int(piece[1:])], x, y)
    if piece in STAIR_BY_ID: return stair_vault(STAIR_BY_ID[piece], x, y)
    if piece == "spiral":
        cx, cy = SPIRAL["c"]
        s = (math.atan2(x - cx, y - cy) % (2 * math.pi)) * SPIRAL["walk"]
        return spiral_z(min(max(s, 0), SPIRAL["end"]), smooth=True) + 4.2
    if piece in DYNAMIC_PLATES: return DYNAMIC_PLATES[piece][1] + ART_SPRING  # the gap's own vault springs here (zone1_build.build_p5)
    return None
def piece_list():
    for i, (room, z, r) in enumerate(PLATES):
        if room != 10: yield "p%d" % i, room, r, (lambda x, y, z=z: z), False
    for s in STAIRS:
        if s[1] != 10: yield s[0], s[1], stair_rect(s), (lambda x, y, s=s: stair_z(s, stair_d(s, x, y), smooth=True)), True
art_raw, cap_raw = [], []
for pid, room, r, zf, is_stair in piece_list():
    for (ax, ay, bx, by, mx, my, nx, ny) in edge_samples(r):
        ix, iy = mx - nx * 0.05, my - ny * 0.05
        z = zf(ix, iy)
        c = ceil_at(pid, ix, iy)
        out = heights(mx + nx * 0.12, my + ny * 0.12, dyn=("P5",))
        match = [h for h in out if abs(h[0] - (stair_z(STAIR_BY_ID[pid], stair_d(STAIR_BY_ID[pid], ix, iy)) if is_stair else z)) < 0.3]
        o = opening_at(mx, my, z)
        same = [h for h in match if h[1] == room]
        if same and not (o and o[5] == "sealed"):
            cn = ceil_at(same[0][2], mx + nx * 0.05, my + ny * 0.05)
            if cn is not None and c - cn > 0.03:
                cap_raw.append((ax, ay, bx, by, -nx, -ny, room, cn - 0.05, c + 0.05))
            continue
        if o and o[5] != "sealed":
            continue  # openings get their own surround
        art_raw.append((ax, ay, bx, by, -nx, -ny, room, z - (0.7 if is_stair else 0.12), c + 0.05))
for z, (ax, ay, bx, by) in PARTITIONS:  # both faces of an interior partition
    L_ = math.hypot(bx - ax, by - ay); n = max(1, round(L_ / STEP))
    ux, uy = (bx - ax) / L_, (by - ay) / L_
    for k in range(n):
        t0, t1 = k / n, (k + 1) / n
        mx, my = ax + (bx - ax) * (t0 + t1) / 2, ay + (by - ay) * (t0 + t1) / 2
        if opening_at(mx, my, z): continue
        for sgn in (1, -1):
            nx, ny = -uy * sgn, ux * sgn  # face normal into the side we sample
            hs = [h for h in heights(mx + nx * 0.4, my + ny * 0.4, dyn=("P5",)) if abs(h[0] - z) < 0.3]
            if not hs: continue
            c = ceil_at(hs[0][2], mx + nx * 0.3, my + ny * 0.3)
            art_raw.append((ax + (bx - ax) * t0, ay + (by - ay) * t0, ax + (bx - ax) * t1, ay + (by - ay) * t1, nx, ny, hs[0][1], z - 0.12, c + 0.05))
def runs_of(samples):
    """Merge collinear touching samples with the same facing and room into runs with per-sample bottom/top."""
    groups = {}
    for w in samples:
        ax, ay, bx, by, nx, ny, room, lo, hi = w
        if abs(ay - by) < 1e-6: key, a0, a1 = ("h", round(ay, 3), nx, ny, room), min(ax, bx), max(ax, bx)
        else: key, a0, a1 = ("v", round(ax, 3), nx, ny, room), min(ay, by), max(ay, by)
        groups.setdefault(key, []).append((a0, a1, lo, hi))
    out = []
    for key, ss in groups.items():
        ss.sort()
        open_ = []
        for a0, a1, lo, hi in ss:
            cur = next((c_ for c_ in open_ if abs(c_["a1"] - a0) < 1e-6 and abs(c_["lo"][-1] - lo) < 1.2 and abs(c_["hi"][-1] - hi) < 1.2), None)
            if cur:
                cur["a1"] = a1; cur["lo"].append(round(lo, 3)); cur["hi"].append(round(hi, 3))
            else:
                cur = {"a0": a0, "a1": a1, "lo": [round(lo, 3)], "hi": [round(hi, 3)], "k": key}
                out.append(cur); open_.append(cur)
    res = []
    for r in out:
        kind, line, nx, ny, room = r["k"]
        seg = (r["a0"], line, r["a1"], line) if kind == "h" else (line, r["a0"], line, r["a1"])
        res.append({"room": room, "seg": [round(v, 3) for v in seg], "n": [nx, ny], "lo": r["lo"], "hi": r["hi"]})
    return res
ART_FACES, ART_CAPS = runs_of(art_raw), runs_of(cap_raw)
def opening_sides(o):
    oid, rooms, (x, y, z), w, h, typ, ctl = o
    best = None
    for ax_ in ("x", "y"):  # the wall runs along x when the floors either side differ along y
        nx, ny = (0, 1) if ax_ == "x" else (1, 0)
        sides = []
        for sg in (-1, 1):
            px, py = x + nx * sg * 0.6, y + ny * sg * 0.6
            hs = [hh for hh in heights(px, py, dyn=("P5",)) if abs(hh[0] - z) < (2.0 if typ == "oneway" else 0.7)]
            sides.append(hs[0] if hs else None)
        score = sum(1 for s_ in sides if s_) + (2 if sides[0] and sides[1] and sides[0][2] != sides[1][2] else 0)
        if best is None or score > best[0]: best = (score, ax_, sides, nx, ny)
    def on_wall(px, py):  # the runtime's test (zone.js zoneOpeningAxis): static walls stop either side of an opening
        return sum(1 for w_ in WALLS if w_[4] <= z + 0.5 <= w_[4] + w_[5] and math.hypot(px - min(max(px, min(w_[0], w_[2])), max(w_[0], w_[2])), py - min(max(py, min(w_[1], w_[3])), max(w_[1], w_[3]))) < 0.08)
    e_ = w / 2 + 0.15
    xs, ys = (on_wall(x - e_, y) > 0) + (on_wall(x + e_, y) > 0), (on_wall(x, y - e_) > 0) + (on_wall(x, y + e_) > 0)
    if xs != ys:
        want = "y" if ys > xs else "x"
        if want != best[1]:
            nx, ny = (0, 1) if want == "x" else (1, 0)
            sides = []
            for sg in (-1, 1):
                hs = [hh for hh in heights(x + nx * sg * 0.6, y + ny * sg * 0.6, dyn=("P5",)) if abs(hh[0] - z) < (2.0 if typ == "oneway" else 0.7)]
                sides.append(hs[0] if hs else None)
            best = (0, want, sides, nx, ny)
    _, ax_, sides, nx, ny = best
    cs = []
    for sg, s_ in zip((-1, 1), sides):
        cs.append(round(ceil_at(s_[2], x + nx * sg * 0.35, y + ny * sg * 0.35), 3) if s_ else None)
    return {"id": oid, "rooms": list(rooms), "c": [x, y, z], "w": w, "h": h, "type": typ, "along": ax_,
            "ceil": cs, "side_rooms": [s_[1] if s_ else None for s_ in sides], "floor": [round(s_[0], 3) if s_ else None for s_ in sides]}
ART_OPENINGS = [opening_sides(o) for o in OPENINGS]
# Light fixtures (baked by zone1_bake.py, drawn and flickered by zone-model.js): wall sconces in pools with dark
# stretches between (the torch matters), never over a doorway; a brazier beside each campfire.
FIXTURES = []
for f_ in ART_FACES:
    x0, y0, x1, y1 = f_["seg"]; nx, ny = f_["n"]; room = f_["room"]
    horiz = abs(y0 - y1) < 1e-6
    a0, a1 = (x0, x1) if horiz else (y0, y1)
    L_ = a1 - a0
    if L_ < 3.5 or max(f_["hi"]) - min(f_["lo"]) > 14: continue
    n_ = max(1, int(L_ / 11.0))
    for k in range(n_):
        a = a0 + L_ * (k + 0.5) / n_
        x, y = (a, y0) if horiz else (x0, a)
        i = min(len(f_["lo"]) - 1, int((a - a0) / L_ * len(f_["lo"])))
        zf = f_["lo"][i] + (0.12 if max(f_["lo"]) - min(f_["lo"]) < 0.1 else 0.7)
        if opening_at(x, y, zf, 1.0) or any(abs(x - q[1]) + abs(y - q[2]) < 6 for q in FIXTURES): continue
        FIXTURES.append(["sconce", round(x + nx * 0.42, 3), round(y + ny * 0.42, 3), round(zf + 2.45, 3), nx, ny, room])
for fid, room, (x, y, z), facing in FIRES:
    FIXTURES.append(["fire", x, y, z + 0.35, 0, 0, room])
FIXTURES_N = len(FIXTURES)
# ---------------- props and enemy entrance staging (0.48.0) ----------------
# PROPS: [kind, room, X, Y, Z, yaw_deg, foe] built by zone1_build.py into the shells (baked); the big ones also block
# (ART_BLOCKS rects, zone.js adds them to collision). STAGING: the enemies thread's entrance table, one row per foe:
#   [id, foe, kind, X, Y, Z, yaw_deg, extra] (plan space; see zone1-art/plan.md and the enemies thread's request).
FACING = {"N": (0, -1), "S": (0, 1), "E": (1, 0), "W": (-1, 0), "NE": (0.707, -0.707), "NW": (-0.707, -0.707), "SE": (0.707, 0.707), "SW": (-0.707, 0.707)}
def yaw_of(dx, dy): return round(math.degrees(math.atan2(dy, dx)), 1)
def nearest_wall(x, y, z, room):
    best = None
    for f_ in ART_FACES:
        if f_["room"] != room: continue
        x0, y0, x1, y1 = f_["seg"]
        if abs(f_["lo"][0] + 0.12 - z) > 1.0 and max(f_["lo"]) - min(f_["lo"]) < 0.1: continue
        px, py = min(max(x, x0), x1), min(max(y, y0), y1)
        d = math.hypot(x - px, y - py)
        if (px - x) * f_["n"][0] + (py - y) * f_["n"][1] > 0.01: continue   # behind that face
        if best is None or d < best[0]: best = (d, px, py, f_["n"])
    return best
E_ = {e[0]: (e[0], e[1], e[2], *e[3], *e[4:]) for e in ENEMIES}
PROPS, STAGING = [], []
def floor_here(x, y, z):
    hs = [h[0] for h in heights(x, y, dyn=("P5",)) if abs(h[0] - z) < 1.0]
    return round(min(hs, key=lambda q: abs(q - z)), 3) if hs else z
def stage(fid, kind, extra=None, prop=None, d=1.0, move=None):
    e = E_[fid]; x, y, z = (move or (e[3], e[4], e[5]))
    fx, fy = FACING[e[6]]
    if prop:
        d += 0.1 + (0.45 if len(e[6]) == 2 else 0.0)   # 0.6 m clear of the footprint (diagonals: its bounding box is bigger)
        px, py = x + fx * d, y + fy * d
        PROPS.append([prop, e[2], round(px, 3), round(py, 3), floor_here(px, py, z), round(round((yaw_of(fx, fy) + (90 if prop in ("table", "shrine", "grindstone") else 0)) / 90) * 90.0, 1), fid])
    STAGING.append([fid + ":" + kind, fid, kind, round(x, 3), round(y, 3), round(z, 3), yaw_of(fx, fy), extra])
    return x, y, z, fx, fy
for fid in ("W2", "W4b", "W7b"):
    x, y, z, fx, fy = stage(fid, "table", prop="table", d=1.05)
    STAGING[-1][7] = [round(x + fx * 0.7, 3), round(y + fy * 0.7, 3), round(z + 0.82, 3)]
for fid in ("W9c", "W9d"):  # one table between them at the top of U9
    e = E_[fid]
    STAGING.append([fid + ":table", fid, "table", e[3], e[4], e[5], yaw_of(1, 0), [e[3] + 0.75, e[4] + (1.5 if fid == "W9c" else -1.5) * 0.5, e[5] + 0.82]])
PROPS.append(["table", 9, 11.1, 20.0, 0.0, 90.0, "W9c"])
for fid in ("W2b", "W4e", "W9a", "T3", "T4s"):
    x, y, z, fx, fy = stage(fid, "brazier", prop="brazier", d=0.95)
    STAGING[-1][7] = [round(x + fx * 0.95, 3), round(y + fy * 0.95, 3), round(z + 1.0, 3)]
for fid in ("W4a", "W7a"):
    x, y, z, fx, fy = stage(fid, "grindstone", prop="grindstone", d=1.1)
    STAGING[-1][7] = [round(x + fx * 0.95, 3), round(y + fy * 0.95, 3), round(z + 0.9, 3)]
E_["W3m"] = E_["W3m"][:6] + ("N",) + E_["W3m"][7:]   # kneels facing the tower wall, the shrine against it
for fid in ("W3m", "W6a", "W9b"):
    x, y, z, fx, fy = stage(fid, "altar_kneel", prop="shrine", d=1.15)
    STAGING[-1][7] = [round(x + fx * 0.85, 3), round(y + fy * 0.85, 3), round(z + 0.95, 3)]
for fid in ("W6e1", "W6e2"):
    x, y, z, fx, fy = stage(fid, "seat", 0.46, prop="stool", d=0.0)
# the sleeper: slumped against the wall by the flask corpse
e = E_["W1"]; nw = nearest_wall(e[3], e[4], e[5], 1)
if nw:
    d, px, py, n_ = nw
    sx, sy = px + n_[0] * 0.75, py + n_[1] * 0.75
    STAGING.append(["W1:seat", "W1", "seat", round(sx, 3), round(sy, 3), e[5], yaw_of(*n_), 0.08])
    PROPS.append(["slump", 1, round(px + n_[0] * 0.35, 3), round(py + n_[1] * 0.35, 3), e[5], yaw_of(*n_), "W1"])
# the bone-picker
e = E_["W6b"]; nw = nearest_wall(e[3], e[4], e[5], 6)
if nw:
    d, px, py, n_ = nw
    STAGING.append(["W6b:niche", "W6b", "niche", round(px + n_[0] * 1.15, 3), round(py + n_[1] * 1.15, 3), e[5], yaw_of(-n_[0], -n_[1]), [round(px + n_[0] * 0.35, 3), round(py + n_[1] * 0.35, 3), e[5] + 1.2]])
    PROPS.append(["bonewall", 6, round(px, 3), round(py, 3), e[5], yaw_of(*n_), "W6b"])
# crawlers in the walls: a breach in the nearest wall, the mouth at the face, hiding depth into the wall
for fid, kind in (("C3", "crawlspace"), ("C9", "crawlspace"), ("C4", "hole_wall")):
    e = E_[fid]; nw = nearest_wall(e[3], e[4], e[5], e[2])
    if not nw: continue
    d, px, py, n_ = nw
    mx, my = px + n_[0] * 0.3, py + n_[1] * 0.3
    STAGING.append([fid + ":" + kind, fid, kind, round(mx + n_[0] * 0.5, 3), round(my + n_[1] * 0.5, 3), e[5], yaw_of(*n_), [round(mx, 3), round(my, 3), -n_[0], -n_[1], None]])
    PROPS.append(["breach", e[2], round(mx, 3), round(my, 3), e[5], yaw_of(*n_), fid])
e = E_["C5"]
STAGING.append(["C5:water", "C5", "water", e[3], e[4], e[5], yaw_of(*FACING[e[6]]), 0.9])
PROPS.append(["pool", 5, e[3], e[4], e[5], 0.0, "C5"])
for fid in ("C6a", "C6b", "C6c"):
    e = E_[fid]; fx, fy = FACING[e[6]]
    STAGING.append([fid + ":coffin", fid, "coffin", e[3], e[4], round(e[5] + 0.35, 3), yaw_of(fx, fy), [e[3], e[4], 0, 0, "lid_" + fid]])
    PROPS.append(["coffin", 6, e[3], e[4], e[5], yaw_of(fx, fy), fid])
# drop-ins: a timber beam across the hall or flight above the landing spot
def span_across(x, y, z, room):
    for s_ in STAIRS:
        if s_[1] == room and inside(stair_rect(s_), x, y):
            (ax, ay), (bx, by), w = s_[2], s_[3], s_[6]
            along_x = ay == by
            return ("x" if not along_x else "y"), w, stair_z(s_, stair_d(s_, x, y), smooth=True) + STAIR_SPRING - 0.35
    for i, (r_, Z, rc) in enumerate(PLATES):
        if r_ == room and inside(rc, x, y) and abs(Z - z) < 0.3:
            v = VAULTS[i]
            return ("y" if v["axis"] == "x" else "x"), v["span"], v["spring"] - 0.4
    return None
for fid in ("C4s", "C6e", "C6d", "C9d", "C7"):
    e = E_[fid]; sp = span_across(e[3], e[4], e[5], e[2])
    if not sp: continue
    ax_, w, top = sp
    STAGING.append([fid + ":beam", fid, "beam", e[3], e[4], e[5], yaw_of(*FACING[e[6]]), round(top, 3)])
    PROPS.append(["beam", e[2], e[3], e[4], round(top, 3), 0.0 if ax_ == "x" else 90.0, fid, w])
e = E_["C3d"]   # the spiral: a radial beam from the tower wall to a post on the parapet
th = math.atan2(e[3] - SPIRAL["c"][0], e[4] - SPIRAL["c"][1])
STAGING.append(["C3d:beam", "C3d", "beam", e[3], e[4], e[5], yaw_of(*FACING[e[6]]), round(e[5] + 3.3, 3)])
PROPS.append(["spokebeam", 3, e[3], e[4], round(e[5] + 3.3, 3), round(math.degrees(th), 1), "C3d"])
# doors they come through (existing doors, driven by zoneOpen)
for fid, oid in (("W4c", "08"), ("W4d", "08"), ("W5d", "14"), ("W6c", "18")):
    e = E_[fid]; o = next(o_ for o_ in ART_OPENINGS if o_["id"] == oid)
    nx_, ny_ = (0, 1) if o["along"] == "x" else (1, 0)
    side = 1 if (e[3] - o["c"][0]) * nx_ + (e[4] - o["c"][1]) * ny_ > 0 else -1
    STAGING.append([fid + ":door", fid, "door", e[3], e[4], e[5], yaw_of(-nx_ * side, -ny_ * side), [oid, side]])
# throwers: a waist-high barricade in front, the way round it as the climb foot
for fid in ("T5", "T6", "T7", "T9"):
    e = E_[fid]; fx, fy = FACING[e[6]]
    bx_, by_ = e[3] + fx * 1.3, e[4] + fy * 1.3
    foot = [round(bx_ + fy * 2.0, 3), round(by_ - fx * 2.0, 3)]
    STAGING.append([fid + ":perch", fid, "perch", e[3], e[4], e[5], yaw_of(fx, fy), foot])
    PROPS.append(["barricade", e[2], round(bx_, 3), round(by_, 3), floor_here(bx_, by_, e[5]), round(yaw_of(fx, fy) + 90, 1), fid])
# hub dressing (rooms 1-3): the guardroom becomes a nave with two colonnades (cover from throwers, not a tube),
# barracks clutter, the gatehouse landing's wreckage, the well chain
for k in range(2, 13, 2):
    x = -58 + 54 * k / 13
    for y in (92.0, 100.0):
        PROPS.append(["column", 2, round(x, 3), y, H, 0.0, None])
for (kd, room, x, y, yaw) in [
        ("crates", 1, -2.0, 116.6, 0), ("barrels", 1, -24.0, 109.4, 0), ("cart", 1, -16.0, 110.6, 20), ("rack", 1, 12.6, 110.0, 90),
        ("crates", 1, -31.0, 116.5, 0), ("rubble", 1, 4.0, 108.8, 0), ("rubble", 1, -33.0, 109.0, 0),
        ("cots", 2, -56.6, 94.0, 0), ("cots", 2, -56.6, 101.0, 0), ("rack", 2, -36.0, 103.6, 0), ("rack", 2, -8.0, 88.4, 180),
        ("barrels", 2, 26.0, 89.0, 0), ("crates", 2, 28.0, 96.6, 0), ("table", 2, -2.0, 101.5, 0), ("barrels", 2, -46.0, 116.5, 0),
        ("rubble", 2, -56.5, 116.5, 0), ("crates", 3, -1.0, 87.0, 0), ("barrels", 3, -25.0, 75.0, 0), ("rubble", 3, -19.0, 74.8, 0)]:
    PROPS.append([kd, room, x, y, floor_here(x, y, H if room in (1, 2) or y < 84 and room == 3 and x > -20 else M), float(yaw), None])
PROPS.append(["wellchain", 3, SPIRAL["c"][0], SPIRAL["c"][1], SPIRAL["top"] + 6.4, 0.0, None])
# Keep the route clear: a blocking prop within 0.9 m of the timed route is pushed off it (perpendicular, up to 3 m,
# staying on its floor); a staged foe moves with its prop (the new spot is in STAGING; told to the enemies thread).
def _route_segs():
    pts = [p_ for p_ in ROUTE if p_ != "spiral"]
    return list(zip(pts, pts[1:]))
def _seg_dist(px, py, a, b):
    (ax, ay), (bx, by) = a, b; dx, dy = bx - ax, by - ay; L2 = dx * dx + dy * dy or 1e-9
    t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / L2)); qx, qy = ax + t * dx, ay + t * dy
    return math.hypot(px - qx, py - qy), (px - qx, py - qy)
def _rect_route_dist(cx, cy, ex, ey):
    best = (1e9, (0, 1))
    for a, b in _route_segs():
        for sx in (-1, 0, 1):
            for sy in (-1, 0, 1):
                d, v = _seg_dist(cx + sx * ex, cy + sy * ey, a, b)
                if d < best[0]: best = (d, v)
    return best
MOVED = {}
FOOT0 = {"table": (2.2, 0.95), "brazier": (0.8, 0.8), "grindstone": (1.0, 0.7), "shrine": (1.4, 0.8), "coffin": (2.2, 0.95), "barricade": (2.6, 0.7),
         "crates": (1.8, 1.2), "barrels": (1.6, 1.6), "cart": (2.6, 1.5), "cots": (2.1, 0.9), "rack": (2.2, 0.5)}
for pr in PROPS:
    if pr[0] not in FOOT0: continue
    a_, b_ = FOOT0[pr[0]]; c_, s_ = abs(math.cos(math.radians(pr[5]))), abs(math.sin(math.radians(pr[5])))
    ex, ey = c_ * a_ / 2 + s_ * b_ / 2, s_ * a_ / 2 + c_ * b_ / 2
    d, v = _rect_route_dist(pr[2], pr[3], ex, ey)
    if d >= 0.9: continue
    n_ = math.hypot(*v) or 1.0; ux, uy = (v[0] / n_, v[1] / n_) if n_ > 1e-6 else (0, 1)
    for step in [k * 0.25 for k in range(1, 13)]:
        nx_, ny_ = pr[2] + ux * step, pr[3] + uy * step
        ok = all(abs(floor_here(nx_ + sx * ex, ny_ + sy * ey, pr[4]) - pr[4]) < 0.05 and heights(nx_ + sx * ex, ny_ + sy * ey) for sx in (-1, 1) for sy in (-1, 1))
        if ok and _rect_route_dist(nx_, ny_, ex, ey)[0] >= 0.9:
            dx_, dy_ = nx_ - pr[2], ny_ - pr[3]; pr[2], pr[3] = round(nx_, 3), round(ny_, 3)
            if pr[6]:
                MOVED[pr[6]] = (dx_, dy_)
            break
    else:
        pr.append("noblock")   # can't leave the route here: drawn, but walked through (listed in STATUS)
        print("  NOTE prop", pr[0], pr[6], "stays within 0.9 m of the route: not blocking")
for st in STAGING:
    if st[1] in MOVED and st[2] != "door":
        dx_, dy_ = MOVED[st[1]]; st[3] = round(st[3] + dx_, 3); st[4] = round(st[4] + dy_, 3)
        if isinstance(st[7], list) and len(st[7]) == 3: st[7] = [round(st[7][0] + dx_, 3), round(st[7][1] + dy_, 3), st[7][2]]
print("moved for the route:", {k: (round(v[0], 2), round(v[1], 2)) for k, v in MOVED.items()})
# 0.54.0 (zone1-loot plan): the wooden crates and barrels are breakable now, so they leave the bake; their spots
# seed breakable clusters (zone1_break_place.py reads "breakseeds").
BREAK_SEEDS = [pr[:6] for pr in PROPS if pr[0] in ("crates", "barrels")]
PROPS[:] = [pr for pr in PROPS if pr[0] not in ("crates", "barrels")]
# what blocks: footprint (along, across, height) per kind
FOOT = {"bonewall": (0.45, 2.4, 2.6), "table": (2.2, 0.95, 0.85), "brazier": (0.8, 0.8, 1.1), "grindstone": (1.0, 0.7, 1.0), "shrine": (1.4, 0.8, 1.1),
        "coffin": (2.2, 0.95, 0.95), "barricade": (2.6, 0.7, 1.15), "column": (1.1, 1.1, 6.0), "crates": (1.8, 1.2, 1.4),
        "barrels": (1.6, 1.6, 1.2), "cart": (2.6, 1.5, 1.2), "cots": (2.1, 0.9, 0.6), "rack": (2.2, 0.5, 2.0)}
ART_BLOCKS = []
for pr in PROPS:
    if pr[0] not in FOOT or pr[-1] == "noblock": continue
    a_, b_, h_ = FOOT[pr[0]]
    c_, s_ = math.cos(math.radians(pr[5])), math.sin(math.radians(pr[5]))
    # footprint as an axis-aligned rect when the prop is square to the grid, else its bounding box
    ex = abs(c_) * a_ / 2 + abs(s_) * b_ / 2; ey = abs(s_) * a_ / 2 + abs(c_) * b_ / 2
    ART_BLOCKS.append([round(pr[2] - ex, 3), round(pr[2] + ex, 3), round(pr[3] - ey, 3), round(pr[3] + ey, 3), pr[4], h_, pr[1]])
for st in STAGING:   # nothing a foe stands at may block it (0.6 m clear)
    for b in ART_BLOCKS:
        if b[0] - 0.6 < st[3] < b[1] + 0.6 and b[2] - 0.6 < st[4] < b[3] + 0.6 and abs(b[4] - st[5]) < 1.0 and st[2] not in ("coffin", "perch"):
            print("  NOTE staging", st[0], "within 0.6 m of a", "prop footprint", b[:4])
print("props %d, blocking %d, staging rows %d" % (len(PROPS), len(ART_BLOCKS), len(STAGING)))
art = {"plates": [[room, Z] + r for room, Z, r in PLATES], "vaults": VAULTS, "stairs": data["stairs"], "spiral": SPIRAL,
       "faces": ART_FACES, "caps": ART_CAPS, "openings": ART_OPENINGS, "rooms": data["rooms"], "fires": data["fires"],
       "spring": ART_SPRING, "stair_spring": STAIR_SPRING, "views": data["views"], "controls": data["controls"],
       "pickups": data["pickups"], "enemies": data["enemies"], "fixtures": FIXTURES, "props": PROPS, "blocks": ART_BLOCKS, "staging": STAGING, "breakseeds": BREAK_SEEDS}
art_out = os.path.join(os.path.dirname(__file__), "zone1-art.json")
json.dump(art, open(art_out, "w"), separators=(",", ":"))
print("art: %d wall runs, %d cap runs, %d openings, %d fixtures -> %s" % (len(ART_FACES), len(ART_CAPS), len(ART_OPENINGS), len(FIXTURES), os.path.normpath(art_out)))

for pr in PROPS:   # standing braziers burn: baked like the sconces, a flame on top
    if pr[0] == "brazier": FIXTURES.append(["brazier", pr[2], pr[3], pr[4] + 1.15, 0, 0, pr[1]])
art["fixtures"] = FIXTURES
json.dump(art, open(art_out, "w"), separators=(",", ":"))
# the runtime gets the vaults (camera under the real ceiling), blocking props, staging and fixtures
data.update({"vaults": VAULTS, "blocks": ART_BLOCKS, "staging": STAGING, "fixtures": FIXTURES, "spring": ART_SPRING, "breakseeds": BREAK_SEEDS})
JS_OUT = os.path.join(os.path.dirname(__file__), "..", "..", "..", "src", "world", "zone1-layout.js")
with open(JS_OUT, "w") as f:
    f.write("/* Generated by production/environments/zone1/zone1_layout.py (Astra's zone 1 tables). Do not edit. */\n")
    f.write("const ZONE1 = " + json.dumps(data, separators=(",", ":")) + ";\n")
print("rewrote", os.path.normpath(JS_OUT), os.path.getsize(JS_OUT), "bytes (with art data)")
