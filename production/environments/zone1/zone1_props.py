"""Zone 1 props (0.48.0), built into the room shells by zone1_build.py so they share the bake and the draws.
Placements: zone1_layout.py PROPS (and FIXTURES for the sconces). Everything here is Blender-built from boxes,
lathed rings and stone_kit cut stones, in plan space with a yaw (degrees, 0 = along +X)."""
import math, random
import numpy as np
import stone_kit as SK

def install(B):
    """B: the builder's namespace (box, tube, solid, cut, add, A, vault_h, gp ...)."""
    box, tube, solid, cut, add, A = B["box"], B["tube"], B["solid"], B["cut"], B["add"], B["A"]
    vault_h, gp = B["vault_h"], B["gp"]

    def F(X, Y, Z, yaw):
        c, s = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
        return lambda a, b, h: (X + a * c - b * s, Y + a * s + b * c, Z + h)
    def bx(f, yaw, a, b, h, sa, sb, sh, mat, room, bev=0.012, dyaw=0.0):
        return box(f(a, b, h), (sa, sb, sh), math.radians(yaw) + dyaw, mat, room, bev)
    def cyl(p0, p1, r0, r1, n, mat, room, rings=None):
        p0, p1 = np.array(p0, float), np.array(p1, float); ax = p1 - p0; L = np.linalg.norm(ax); ax /= L
        u = np.cross(ax, (0, 0, 1) if abs(ax[2]) < 0.9 else (1, 0, 0)); u /= np.linalg.norm(u); v = np.cross(ax, u)
        prof = rings or [(0, r0), (1, r1)]
        rows = []
        for t, r in prof:
            c = p0 + ax * L * t
            rows.append([tuple(c + r * (math.cos(2 * math.pi * k / n) * u + math.sin(2 * math.pi * k / n) * v)) for k in range(n)])
        return tube(rows, mat, room, "cyl")
    rng = random.Random(48)

    def table(X, Y, Z, yaw, room, benches=True):
        f = F(X, Y, Z, yaw)
        for k, b in enumerate((-0.31, 0.0, 0.31)):
            bx(f, yaw, 0, b, 0.76, 2.2, 0.3, 0.07, "wood", room, 0.01, rng.uniform(-0.01, 0.01))
        for a in (-0.85, 0.85):
            bx(f, yaw, a, 0, 0.37, 0.09, 0.78, 0.7, "wood", room)
            bx(f, yaw, a, 0, 0.06, 0.12, 0.9, 0.1, "wood", room)
        bx(f, yaw, 0, 0, 0.3, 1.7, 0.1, 0.1, "wood", room)
        cyl(f(0.4, -0.1, 0.795), f(0.4, -0.1, 0.92), 0.045, 0.04, 8, "rust", room)            # tankard
        cyl(f(-0.5, 0.15, 0.795), f(-0.5, 0.15, 0.81), 0.13, 0.12, 12, "rust", room)          # pewter plate
        cyl(f(-0.2, -0.2, 0.795), f(-0.2, -0.2, 0.92), 0.03, 0.03, 6, "plaster", room)        # candle stub
        if benches:
            for b in (0.85,):
                bx(f, yaw, 0, b, 0.44, 1.9, 0.3, 0.06, "wood", room)
                for a in (-0.75, 0.75): bx(f, yaw, a, b, 0.21, 0.07, 0.24, 0.42, "wood", room)
    def stool(X, Y, Z, yaw, room):
        f = F(X, Y, Z, yaw)
        bx(f, yaw, 0, 0, 0.43, 0.42, 0.38, 0.06, "wood", room)
        for a in (-0.15, 0.15):
            for b in (-0.13, 0.13): bx(f, yaw, a, b, 0.2, 0.05, 0.05, 0.4, "wood", room, 0.006)
    def brazier(X, Y, Z, yaw, room):
        f = F(X, Y, Z, yaw)
        for k in range(3):
            t = 2 * math.pi * k / 3
            cyl(f(0.42 * math.cos(t), 0.42 * math.sin(t), 0.0), f(0.12 * math.cos(t), 0.12 * math.sin(t), 0.82), 0.025, 0.02, 6, "rust", room)
        cyl(f(0, 0, 0.78), f(0, 0, 1.1), 0, 0, 14, "rust", room, rings=[(0, 0.12), (0.2, 0.3), (0.85, 0.4), (1.0, 0.42), (1.0, 0.36), (0.35, 0.2)])
        for ob in SK.fragments([(gp(*f(rng.uniform(-0.22, 0.22), rng.uniform(-0.22, 0.22), 0))[0], gp(*f(rng.uniform(-0.22, 0.22), rng.uniform(-0.22, 0.22), 0))[2]) for _ in range(9)], 77 + int(X * 10), size=(0.06, 0.12), sink=0.0):
            ob.location.z += Z + 1.0 + 3.42 - 0.02
            add(ob, "rubble", room)
    def grindstone(X, Y, Z, yaw, room):
        f = F(X, Y, Z, yaw)
        bx(f, yaw, 0, 0, 0.06, 1.0, 0.6, 0.12, "wood", room)
        for a in (-0.32, 0.32): bx(f, yaw, a, 0, 0.5, 0.1, 0.12, 0.85, "wood", room)
        cyl(f(-0.07, 0, 0.62), f(0.07, 0, 0.62), 0.4, 0.4, 20, "block", room)
        cyl(f(-0.42, 0, 0.62), f(0.5, 0, 0.62), 0.025, 0.025, 6, "rust", room)
        bx(f, yaw, 0.5, 0, 0.5, 0.04, 0.04, 0.26, "rust", room, 0.004)
        cyl(f(0.25, 0.22, 0.12), f(0.25, 0.22, 0.42), 0.12, 0.14, 10, "wood", room)            # water bucket
    def shrine(X, Y, Z, yaw, room):
        f = F(X, Y, Z, yaw)
        cut((1.25, 0.86, 0.62), f(0, 0, 0.43), math.radians(yaw), 900 + int(X), room, chip=0.03, decimate=0.35)
        cut((1.4, 0.12, 0.74), f(0, 0, 0.92), math.radians(yaw), 901 + int(X), room, chip=0.02, decimate=0.35)
        cyl(f(0, 0.12, 0.98), f(0, 0.12, 1.34), 0, 0, 12, "rust", room, rings=[(0, 0.16), (0.15, 0.15), (0.7, 0.1), (0.9, 0.06), (1.0, 0.03), (1.0, 0.0)])  # the little bell
        for k in range(5):
            cyl(f(rng.uniform(-0.6, 0.6), rng.uniform(-0.3, 0.0), 0.98), f(0, 0, 0)[0:0] or f(rng.uniform(-0.6, 0.6), -0.2, 0.98 + rng.uniform(0.06, 0.2)), 0.025, 0.022, 6, "plaster", room) if False else None
        for a in (-0.5, -0.3, 0.35, 0.55):
            hgt = rng.uniform(0.06, 0.22); b = rng.uniform(-0.28, -0.05)
            cyl(f(a, b, 0.98), f(a, b, 0.98 + hgt), 0.028, 0.026, 6, "plaster", room)
    def coffin(X, Y, Z, yaw, room):
        f = F(X, Y, Z, yaw)
        cut((2.3, 0.18, 1.05), f(0, 0, 0.09), math.radians(yaw), 950 + int(X * 3), room, chip=0.03, decimate=0.35, hide=("down",))
        for b in (-0.42, 0.42): cut((2.1, 0.62, 0.12), f(0, b, 0.49), math.radians(yaw), 951 + int(X * 3) + int(b * 10), room, chip=0.025, decimate=0.35)
        for a in (-1.0, 1.0): cut((0.12, 0.62, 0.72), f(a, 0, 0.49), math.radians(yaw), 953 + int(X * 3) + int(a), room, chip=0.025, decimate=0.35)
    def beam(X, Y, top, yaw, room, w):
        # centre on the hall (or flight) the foe stands in, spanning wall to wall, on stone corbels
        cx, cy = X, Y
        for r_, Z, x0, x1, y0, y1 in A["plates"]:
            if r_ == room and x0 <= X <= x1 and y0 <= Y <= y1:
                cx, cy = ((x0 + x1) / 2, Y) if yaw == 0 else (X, (y0 + y1) / 2)
        for s in A["stairs"]:
            sid, r_, ax, ay, bx_, by_, z0, z1, ww = s[:9]
            if r_ == room and min(ax, bx_) - ww / 2 <= X <= max(ax, bx_) + ww / 2 and min(ay, by_) - ww / 2 <= Y <= max(ay, by_) + ww / 2:
                cx, cy = (ax, Y) if ax == bx_ else (X, ay)
        f = F(cx, cy, top, yaw)
        bx(f, yaw, 0, 0, -0.17, w + 0.4, 0.32, 0.34, "wood", room, 0.02)
        for a in (-w / 2 + 0.2, w / 2 - 0.2):
            cut((0.55, 0.3, 0.5), f(a, 0, -0.5), math.radians(yaw), 960 + int(a * 10 + X), room, chip=0.025, decimate=0.4)
        cyl(f(0.6, 0, -0.34), f(0.6, 0, -1.6), 0.018, 0.018, 5, "rust", room)                   # a hanging chain end
    def spokebeam(X, Y, top, th_deg, room):
        S = A["spiral"]; cx, cy = S["c"]; th = math.radians(th_deg)
        p = lambda r, z: (cx + r * math.sin(th), cy + r * math.cos(th), z)
        rows = [[(p(r, top)[0] + dx, p(r, top)[1] + dy, top + dz) for dx, dy, dz in
                 [(-0.16 * math.cos(th), 0.16 * math.sin(th), 0), (0.16 * math.cos(th), -0.16 * math.sin(th), 0),
                  (0.16 * math.cos(th), -0.16 * math.sin(th), -0.34), (-0.16 * math.cos(th), 0.16 * math.sin(th), -0.34)]]
                for r in (S["r0"] - 0.5, S["r1"] + 0.3)]
        tube(rows, "wood", room, "spoke")
        z_c = top - 3.3 + 1.16
        cyl(p(S["r0"] - 0.1, z_c), p(S["r0"] - 0.1, top - 0.3), 0.11, 0.1, 8, "wood", room)   # post on the coping
    def barricade(X, Y, Z, yaw, room):
        f = F(X, Y, Z, yaw)
        for k, a in enumerate((-0.85, 0.0, 0.85)):
            s_ = (0.85, 0.75, 0.8) if k != 1 else (0.95, 0.7, 1.05)
            crate(f(a, rng.uniform(-0.05, 0.05), 0), yaw + rng.uniform(-6, 6), s_, room)
        for a in (-1.1, -0.4, 0.3, 1.0):   # planks leaning on the crates
            bx(f, yaw, a, -0.42, 0.55, 0.22, 0.04, 1.15, "planks", room, 0.004, math.radians(rng.uniform(-4, 4)))
    def crate(c, yaw, size, room):
        X, Y, Z = c; f = F(X, Y, Z, yaw); a, b, h = size
        bx(f, yaw, 0, 0, h / 2, a, b, h, "planks", room, 0.01)
        for sa in (-1, 1):
            for sb in (-1, 1): bx(f, yaw, sa * (a / 2 - 0.03), sb * (b / 2 - 0.03), h / 2, 0.07, 0.07, h + 0.01, "wood", room, 0.006)
    def crates(X, Y, Z, yaw, room):
        crate((X - 0.45, Y, Z), yaw + 4, (0.95, 0.9, 0.85), room); crate((X + 0.5, Y + 0.1, Z), yaw - 7, (0.8, 0.8, 0.75), room)
        crate((X - 0.35, Y + 0.05, Z + 0.86), yaw + 12, (0.7, 0.7, 0.55), room)
    def barrel(X, Y, Z, room, tip=False):
        prof = [(0, 0.27), (0.12, 0.31), (0.5, 0.34), (0.88, 0.31), (1, 0.27)]
        if tip: cyl((X - 0.45, Y, Z + 0.33), (X + 0.45, Y, Z + 0.33), 0, 0, 14, "wood", room, rings=prof)
        else:
            cyl((X, Y, Z), (X, Y, Z + 0.95), 0, 0, 14, "wood", room, rings=prof + [(1, 0.0)])
            for t in (0.15, 0.85): cyl((X, Y, Z + 0.95 * t - 0.03), (X, Y, Z + 0.95 * t + 0.03), 0.325, 0.325, 14, "rust", room)
    def barrels(X, Y, Z, yaw, room):
        barrel(X - 0.35, Y - 0.3, Z, room); barrel(X + 0.4, Y - 0.25, Z, room); barrel(X, Y + 0.4, Z, room, tip=True)
    def cart(X, Y, Z, yaw, room):
        f = F(X, Y, Z, yaw)
        bx(f, yaw, 0, 0, 0.45, 2.2, 1.2, 0.08, "planks", room, 0.01, 0.0)
        for b in (-0.62, 0.62): bx(f, yaw, 0, b, 0.65, 2.2, 0.06, 0.35, "planks", room, 0.008)
        cyl(f(0.3, -0.72, 0.5), f(0.3, -0.62, 0.5), 0.5, 0.5, 16, "wood", room)                 # wheel, still on
        cyl(f(-0.6, 0.9, 0.06), f(-0.6, 0.98, 0.06), 0.5, 0.5, 16, "wood", room)                # the other, fallen flat
        for b in (-0.4, 0.4): cyl(f(1.1, b, 0.45), f(2.2, b * 0.8, 0.05), 0.04, 0.035, 6, "wood", room)
        barrel(*f(-0.5, 0.0, 0.49), room)
    def rack(X, Y, Z, yaw, room):
        f = F(X, Y, Z, yaw)
        for a in (-1.0, 1.0): bx(f, yaw, a, 0, 0.95, 0.1, 0.1, 1.9, "wood", room)
        for h in (0.35, 1.45): bx(f, yaw, 0, 0, h, 2.1, 0.08, 0.08, "wood", room)
        for k in range(6):
            a = -0.8 + 0.32 * k
            if rng.random() < 0.2: continue
            cyl(f(a, 0.08, 0.05), f(a + 0.05, -0.05, 2.15), 0.02, 0.018, 6, "wood", room)
            cyl(f(a + 0.05, -0.05, 2.15), f(a + 0.055, -0.06, 2.4), 0.03, 0.0, 5, "rust", room)
    def cot(X, Y, Z, yaw, room):
        f = F(X, Y, Z, yaw)
        for b in (-0.38, 0.38): bx(f, yaw, 0, b, 0.36, 2.0, 0.07, 0.07, "wood", room)
        for a in (-0.95, 0.95):
            for b in (-0.38, 0.38): bx(f, yaw, a, b, 0.18, 0.06, 0.06, 0.38, "wood", room, 0.005)
        bx(f, yaw, 0.05, 0, 0.44, 1.85, 0.68, 0.11, "plaster", room, 0.03)
        bx(f, yaw, 0.35, 0.05, 0.52, 0.9, 0.72, 0.06, "rubble", room, 0.02, 0.08)                # the blanket
    def slump(X, Y, Z, yaw, room):
        f = F(X, Y, Z, yaw)
        for k in range(4): bx(f, yaw, rng.uniform(-0.1, 0.25), rng.uniform(-0.7, 0.7), 0.15, 0.5, 0.42, 0.3, "plaster", room, 0.06, rng.uniform(0, 1))
        cyl(f(0.6, -0.5, 0.0), f(0.6, -0.5, 0.2), 0, 0, 12, "rust", room, rings=[(0, 0.13), (0.6, 0.13), (1, 0.08), (1, 0.0)])  # a dropped helm
    def bonewall(X, Y, Z, yaw, room):
        f = F(X, Y, Z, yaw)   # yaw = out of the wall
        for h in (0.05, 0.85, 1.65, 2.45):
            cut((0.42, 0.1, 2.4), f(0.33, 0, h), math.radians(yaw), 970 + int(h * 10 + X), room, chip=0.02, decimate=0.4)
        for a in (-1.2, 1.2): cut((0.42, 2.5, 0.14), f(0.33, a, 1.25), math.radians(yaw), 975 + int(a + X), room, chip=0.02, decimate=0.4)
        import bmesh, bpy
        for h in (0.15, 0.95, 1.75):
            for k in range(7):
                b = -1.0 + k * 0.33 + rng.uniform(-0.04, 0.04)
                bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.1)
                for v in bm.verts: v.co.z *= 0.85; v.co.x *= 1.15
                c = np.array(f(0.35, b, h + 0.1))
                verts = [tuple(c + np.array((v.co.x, v.co.y, v.co.z))) for v in bm.verts]
                faces = [[v.index for v in fc.verts] for fc in bm.faces]; bm.free()
                solid(verts, faces, "plaster", room, "skull")
            for k in range(5):
                b = rng.uniform(-1.0, 1.0)
                cyl(f(0.2, b - 0.2, h + 0.03), f(0.25, b + 0.2, h + 0.05), 0.025, 0.025, 5, "plaster", room)
    def breach(X, Y, Z, yaw, room):
        f = F(X, Y, Z, yaw)   # yaw = out of the wall; X, Y = the mouth at the wall face
        # a hood of broken masonry round a dark hole 1.1 m wide, 0.85 m tall
        for a in (-0.8, 0.8): cut((0.5, 1.0, 0.6), f(0.25, a, 0.5), math.radians(yaw), 980 + int(a * 10 + X), room, chip=0.05, spall=3, decimate=0.4)
        cut((0.6, 0.4, 2.1), f(0.27, 0, 1.15), math.radians(yaw), 983 + int(X), room, chip=0.05, spall=3, decimate=0.4)
        vs = [f(a, b, h) for a in (0.0, 0.58) for b in (-0.55, 0.55) for h in (0.0, 0.95)]
        solid([vs[i] for i in (0, 1, 3, 2, 4, 5, 7, 6)], [[0, 1, 2, 3], [0, 3, 7, 4], [1, 5, 6, 2], [3, 2, 6, 7]], "rubble", room, "cave")   # back, sides, top (open front, no floor)
        pts = [gp(*f(rng.uniform(0.5, 1.6), rng.uniform(-1.3, 1.3), 0)) for _ in range(22)]
        for ob in SK.fragments([(p[0], p[2]) for p in pts], 990 + int(X), size=(0.1, 0.32)):
            ob.location.z += Z + 3.42; add(ob, "rubble", room)
    def column(X, Y, Z, yaw, room):
        top = Z + 4.4
        for i, (r_, Z_, x0, x1, y0, y1) in enumerate(A["plates"]):
            if r_ == room and x0 <= X <= x1 and y0 <= Y <= y1 and abs(Z_ - Z) < 0.3: top = vault_h(A["vaults"][i], X, Y)
        seed = int(abs(X) * 7 + Y)
        cut((1.1, 0.55, 1.1), (X, Y, Z + 0.27), 0.0, seed, room, chip=0.035, decimate=0.35, hide=("down",))
        h, z = top - Z - 1.15, Z + 0.55
        n = max(2, round(h / 1.0))
        for k in range(n):
            hh = h / n
            add(SK.cut_drum(0.42, hh - 0.01, SK.rigid(gp(X, Y, z + hh / 2), rng.uniform(0, 6.28)), seed * 5 + k, segs=18, decimate=0.35), "block", room)
            z += hh
        cut((1.05, 0.6, 1.05), (X, Y, top - 0.3), 0.0, seed + 3, room, chip=0.03, decimate=0.35)
    def rubble(X, Y, Z, yaw, room):
        pts = [gp(X + rng.gauss(0, 0.6), Y + rng.gauss(0, 0.4), 0) for _ in range(26)]
        for ob in SK.fragments([(p[0], p[2]) for p in pts], 995 + int(X * 3), size=(0.08, 0.36)):
            ob.location.z += Z + 3.42; add(ob, "rubble", room)
        cut((0.9, 0.45, 0.6), (X + 0.3, Y, Z + 0.15), 0.4, int(X * 9), room, chip=0.05, spall=3, decimate=0.4)
    def wellchain(X, Y, top, yaw, room):
        S = A["spiral"]; bottom = S["flights"][-1][3] - 1.4
        cyl((X, Y, top + 2.0), (X, Y, bottom + 1.2), 0.035, 0.035, 6, "rust", room)
        cyl((X, Y, bottom + 1.2), (X, Y, bottom + 0.4), 0, 0, 12, "rust", room, rings=[(0, 0.04), (0.15, 0.3), (0.85, 0.34), (1, 0.33), (1, 0.0)])  # an iron bucket, swinging over the well
    def sconce(X, Y, Z, nx, ny, room):
        # X, Y, Z = the flame; the wall plate sits 0.3 m back toward the wall
        wx, wy = X - nx * 0.3, Y - ny * 0.3
        yaw = math.degrees(math.atan2(ny, nx))
        f = F(wx, wy, Z, yaw)
        bx(f, yaw, 0, 0, -0.35, 0.04, 0.13, 0.6, "rust", room, 0.004)
        cyl(f(0.0, 0, -0.1), f(0.3, 0, -0.08), 0.016, 0.016, 6, "rust", room)
        cyl(f(0.0, 0, -0.5), f(0.28, 0, -0.18), 0.012, 0.012, 6, "rust", room)
        cyl(f(0.3, 0, -0.32), f(0.3, 0, -0.02), 0.07, 0.11, 8, "rust", room, rings=[(0, 0.035), (1, 0.1)])  # the cage, as a cone
        cyl(f(0.3, 0, -0.3), f(0.3, 0, 0.02), 0.03, 0.034, 8, "wood", room)                      # torch stub
    KIND = {"table": lambda p: table(p[2], p[3], p[4], p[5], p[1], benches=p[6] not in ("W2",)), "stool": lambda p: stool(*p[2:6], p[1]),
            "brazier": lambda p: brazier(*p[2:6], p[1]), "grindstone": lambda p: grindstone(*p[2:6], p[1]), "shrine": lambda p: shrine(*p[2:6], p[1]),
            "coffin": lambda p: coffin(*p[2:6], p[1]), "beam": lambda p: beam(p[2], p[3], p[4], p[5], p[1], p[7]),
            "spokebeam": lambda p: spokebeam(p[2], p[3], p[4], p[5], p[1]), "barricade": lambda p: barricade(*p[2:6], p[1]),
            "crates": lambda p: crates(*p[2:6], p[1]), "barrels": lambda p: barrels(*p[2:6], p[1]), "cart": lambda p: cart(*p[2:6], p[1]),
            "rack": lambda p: rack(*p[2:6], p[1]), "cots": lambda p: cot(*p[2:6], p[1]), "slump": lambda p: slump(*p[2:6], p[1]),
            "bonewall": lambda p: bonewall(*p[2:6], p[1]), "breach": lambda p: breach(*p[2:6], p[1]), "column": lambda p: column(*p[2:6], p[1]),
            "rubble": lambda p: rubble(*p[2:6], p[1]), "wellchain": lambda p: wellchain(*p[2:6], p[1])}
    def build(rooms):
        n = 0
        for p in A.get("props", []):
            if p[1] in rooms and p[0] in KIND: KIND[p[0]](p); n += 1
        for kind, X, Y, Z, nx, ny, room in A.get("fixtures", []):
            if room in rooms and kind == "sconce": sconce(X, Y, Z, nx, ny, room); n += 1
        print("props built", n)
    return build
