"""Zone 1 greybox checks (0.46.0). Serve the repo (python3 -m http.server 8000), then:
    python3 tools/review/zone_route.py
1. Route: walks the timed cross-branch route through the real collision at walk speed (everything opened),
   prints where it gets stuck, the metres walked, and first-pass times at 1.4 m/s plus fights
   (15 s per fodder marker passed within 6 m on the same floor, 60 s for the Gaoler) at each fire and the arch.
   Density (0.47.0, Reid: "fight for each step"): gaps over 20 m with no enemy, pickup, control or fire are listed;
   over 25 m fails
   (40 m next to a campfire, whose room is kept safe).
2. Spiral: down the whole descent stair and back up.
3. Reach: flood fill on a 1 m grid from the spawn (all doors open): every pickup, control, fire and enemy
   marker must be reachable; then with doors as they start: what the player can reach on a fresh game.
4. Run-backs at sprint (3.9 m/s): C to the stair foot, B to the Gaoler, B2 to the Gaoler.
5. Mechanics: one-way sides, the valve order, the column bridge, the locked gate, the torch bracket.
Prints a summary and the failures only."""
import asyncio, os, json
from playwright.async_api import async_playwright

URL = os.environ.get("URL", "http://localhost:8000/index.html")
JS = r"""
() => {
  window.requestAnimationFrame = () => 0;
  localStorage.clear(); begin();
  const out = { fails: [] };
  const P = () => [player.x, player.z - ZONE.oy, player.y - ZONE.oz];
  const openAll = () => { for (const [id, , , , , , , , type] of ZONE1.openings) if (type !== 'sealed') ZONE.open.add(id);
    ZONE.open.add('P5'); ZONE.dyn.add('P5'); };
  const place = (X, Y, Z) => { player.set(X, Z + ZONE.oz, Y + ZONE.oy); player.y = floorHeight(player.z, player.x, Z + ZONE.oz + 0.3); ZONE.fallV = 0; };
  const dt = 1 / 60;
  // Walk to (X, Y) at speed v; returns metres walked or null when stuck.
  const walkTo = (X, Y, v) => {
    let walked = 0, best = 1e9, still = 0;
    for (let i = 0; i < 20000; i++) {
      const [x, y] = P(), dx = X - x, dy = Y - y, d = Math.hypot(dx, dy);
      if (d < 0.15) return walked;
      const s = Math.min(d, v * dt);
      const before = [player.x, player.z];
      ZONE.dt = dt;
      blockMove(player, new T.Vector3(dx / d * s, 0, dy / d * s));
      walked += Math.hypot(player.x - before[0], player.z - before[1]);
      if (d < best - 0.01) { best = d; still = 0; } else if (++still > 90) return null;
    }
    return null;
  };
  // 1. the timed route
  openAll();
  const route = ZONE1.route.filter((p) => p !== 'spiral');
  place(route[0][0], route[0][1], 6.84);
  const enemies = ZONE1.enemies.map(([id, type, room, X, Y, Z]) => ({ id, type, X, Y, Z, met: false }));
  const meets = []; let walked = 0, fight = 0, times = {}, stuck = [];
  const meet = () => { const [x, y, z] = P();
    for (const e of enemies) if (!e.met && Math.hypot(e.X - x, e.Y - y) < (e.type === 'G' ? 9 : 6) && Math.abs(e.Z - z) < 1.6) { e.met = true; meets.push([walked, e.id]); fight += e.type === 'G' ? 60 : 15; } };
  const things = ZONE1.pickups.map(([id, , , X, Y, Z]) => ({ id, X, Y, Z })).concat(ZONE1.controls.map(([id, , X, Y, Z]) => ({ id, X, Y, Z })), ZONE1.fires.map(([id, , X, Y, Z]) => ({ id: 'fire ' + id, X, Y, Z })));
  const near = () => { const [x, y, z] = P(); for (const e of things) if (!e.met && Math.hypot(e.X - x, e.Y - y) < 6 && Math.abs(e.Z - z) < 1.6) { e.met = true; meets.push([walked, e.id]); } };
  const fires = ZONE1.fires.map(([id, , X, Y, Z]) => ({ id, X, Y, Z }));
  for (let i = 1; i < route.length; i++) {
    const [X, Y] = route[i], [x0, y0] = P();
    // walk in short hops so fights and fires register along the way
    const n = Math.max(1, Math.ceil(Math.hypot(X - x0, Y - y0) / 1.0));
    let ok = true;
    for (let k = 1; k <= n && ok; k++) {
      const w = walkTo(x0 + (X - x0) * k / n, y0 + (Y - y0) * k / n, 1.75);
      if (w === null) { ok = false; break; }
      walked += w; meet(); near();
      const [x, y, z] = P();
      for (const f of fires) if (!(f.id in times) && Math.hypot(f.X - x, f.Y - y) < 2.5 && Math.abs(f.Z - z) < 1.2) times[f.id] = walked / 1.4 + fight;
    }
    if (!ok) { stuck.push([i, route[i], P().map((v) => +v.toFixed(2))]); place(X, Y, P()[2]); }
  }
  out.route = { walked: +walked.toFixed(1), fight, total: walked / 1.4 + fight, fires: times, gaps: (() => { const m = meets.slice().sort((a, b) => a[0] - b[0]); const g = []; let last = [0, 'start'];
    for (const x of m.concat([[walked, 'end']])) { if (x[0] - last[0] > 20) g.push([+(x[0] - last[0]).toFixed(0), last[1], x[1]]); last = x; } return g; })(), met: enemies.filter((e) => e.met).map((e) => e.id), stuck };
  // 2. the spiral, down and back up
  {
    const S = ZONE1.spiral; place(-12, 76, 6.84);
    let ok = walkTo(-12, 72.2, 1.75) !== null;
    for (let t = 0.05; t <= Math.PI * 2 + 0.001 && ok; t += 0.05) ok = walkTo(S.c[0] + 8 * Math.sin(t), S.c[1] + 8 * Math.cos(t), 1.75) !== null;
    const bottom = P()[2];
    ok = ok && walkTo(-12, 76, 1.75) !== null;
    const foot = P()[2];
    let up = walkTo(-12, 72.2, 1.75) !== null;
    for (let t = Math.PI * 2 - 0.05; t >= 0 && up; t -= 0.05) up = walkTo(S.c[0] + 8 * Math.sin(t), S.c[1] + 8 * Math.cos(t), 1.75) !== null;
    out.spiral = { down: ok, bottom: +bottom.toFixed(2), foot: +foot.toFixed(2), up, top: +P()[2].toFixed(2) };
  }
  // 3. reachability on a 1 m grid (cells keyed by X, Y and floor)
  const flood = (start) => {
    const seen = new Map(), q = [start];
    const key = (X, Y, Z) => X + ',' + Y + ',' + Math.round(Z * 2);
    seen.set(key(...start), start);
    while (q.length) {
      const [X, Y, Z] = q.pop();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        place(X, Y, Z);
        // two half steps so a riser or a door edge is handled like walking
        const tx = X + dx, ty = Y + dy;
        if (walkTo(tx, ty, 6) === null) continue;
        const [x, y, z] = P();
        if (Math.hypot(x - tx, y - ty) > 0.2) continue;
        // let a drop finish
        for (let f = 0; f < 120 && ZONE.fallV > 0; f++) { ZONE.dt = dt; blockMove(player, new T.Vector3()); }
        const c = [tx, ty, P()[2]], k = key(...c);
        if (!seen.has(k)) { seen.set(k, c); q.push(c); }
      }
    }
    return [...seen.values()];
  };
  const reachIn = (cells, X, Y, Z) => cells.some(([x, y, z]) => Math.hypot(x - X, y - Y) <= 2.0 && Math.abs(z - Z) < 1.3); // 2 m: a foe in a coffin (0.48.0 staging) lies inside its footprint
  const sp = ZONE1.spawn;
  const all = flood([Math.round(sp[0]), Math.round(sp[1]), sp[2]]);
  const targets = [].concat(
    ZONE1.pickups.map(([id, , , X, Y, Z]) => [id, X, Y, Z]), ZONE1.controls.map(([id, , X, Y, Z]) => [id, X, Y, Z]),
    ZONE1.fires.map(([id, , X, Y, Z]) => ['fire ' + id, X, Y, Z]),
    ZONE1.enemies.filter((e) => e[0] !== 'C7').map(([id, , , X, Y, Z]) => [id, X, Y, Z]), [['stair foot', 0, -3.06, 0]]);
  out.reach = { cells: all.length, missing: targets.filter(([id, X, Y, Z]) => !reachIn(all, X, Y, Z)).map((t) => t[0]) };
  // fresh game: only open floors and plain doors (E opens them); no levers, keys, puzzles or Gaoler
  ZONE.open = new Set(ZONE1.openings.filter((o) => o[8] === 'door').map((o) => o[0])); ZONE.dyn = new Set();
  const fresh = flood([Math.round(sp[0]), Math.round(sp[1]), sp[2]]);
  out.fresh = { cells: fresh.length, reach: targets.filter(([id, X, Y, Z]) => reachIn(fresh, X, Y, Z)).map((t) => t[0]).filter((id) => /^(fire|S|K|X|P|G8)/.test(id)) };
  // 4. run-backs at sprint
  openAll();
  const run = (from, path) => { place(...from); let m = 0; for (const [X, Y] of path) { const w = walkTo(X, Y, 3.9); if (w === null) return null; m += w; } return +m.toFixed(1); };
  const spawnOf = (id) => { const F = campfireById(id); return [F.spawn.x, F.spawn.z - ZONE.oy, F.y - ZONE.oz]; };
  const C = ZONE1.fires.find((f) => f[0] === 'C'), B = ZONE1.fires.find((f) => f[0] === 'B'), B2 = ZONE1.fires.find((f) => f[0] === 'B2');
  const iRoute = ZONE1.route.findIndex((p) => p[0] === -1.4 && p[1] === 24.1);
  out.runback = {
    C: run(spawnOf('C'), ZONE1.route.slice(iRoute + 1).filter((p) => p !== 'spiral')),
    B_to_gaoler: run(spawnOf('B'), [[14, 47], [-18, 47], [-18, 40], [-12, 38], [-6, 38]]),
    B2_to_gaoler: B2 && run(spawnOf('B2'), [[12, 38], [12, 36], [6, 36]]),
  };
  // 5. mechanics on a fresh state
  ZONE.open = new Set(); ZONE.dyn = new Set(); PROG.zone = newZoneProgress(); zoneLoadState();
  const ctl = (id) => zoneControls.find((c) => c.id === id);
  const at = (X, Y, Z) => { place(X, Y, Z); zoneUpdate(dt); };
  const m = {};
  at(-22, 84, -6.84); m.door05_from_spiral = [zonePrompt(), (interact(), ZONE.open.has('05'))];
  at(-29.5, 86.9, -6.84); interact(); m.X1_from_cellars = ZONE.open.has('05');
  at(3, 82, -6.84); interact(); m.valve_without_handle = PROG.zone.p2;
  PROG.zone.keys.push('K1'); at(9, 82, -6.84); interact(); const wrong = PROG.zone.p2;
  at(3, 82, -6.84); interact(); at(9, 82, -6.84); interact(); m.valves = [wrong, PROG.zone.p2, ZONE.open.has('15'), ZONE.open.has('16')];
  at(14, 50, 0); interact(); for (let i = 0; i < 90; i++) zoneUpdate(dt); m.column = [PROG.zone.column, ZONE.dyn.has('P5')];
  place(14, 50, 0); m.bridge = walkTo(25, 50, 1.75) !== null && Math.abs(P()[2]) < 0.05;
  at(47, 36, -13.68); interact(); const locked = ZONE.open.has('23'); PROG.zone.keys.push('K2'); interact(); m.locked23 = [locked, ZONE.open.has('23')];
  at(53, 56, -13.68); m.lip_from_below = walkTo(53, 52, 1.75) === null || P()[1] > 54;
  ZONE.open.add('25'); at(53, 52, -11.78); const dropped = walkTo(53, 57, 1.75); for (let f = 0; f < 120; f++) { ZONE.dt = dt; blockMove(player, new T.Vector3()); }
  m.lip_drop = [dropped !== null, +P()[2].toFixed(2)];
  at(-43, 58, -6.84); const shut = zoneBlocking(ZONE.blockers.find((b) => b.id === '09'));
  planted = true; plant.set(-41.5, zgy(-6.84), zgz(58)); zoneUpdate(dt); const lit = !zoneBlocking(ZONE.blockers.find((b) => b.id === '09'));
  planted = false; zoneUpdate(dt); m.bracket = [shut, lit, zoneBlocking(ZONE.blockers.find((b) => b.id === '09'))];
  at(-34, 54, -6.84); attack = { fake: true }; zoneUpdate(dt); attack = null; m.illusory = ZONE.open.has('10');
  at(0, 30, -6.84); { const g = FOES.find((e) => e.id === 'G8'); if (g) foeDie(g); } zoneUpdate(dt); m.gaoler = [PROG.zone.gaoler, ZONE.open.has('27')];
  at(0, 114, 6.84); for (let i = 0; i < 3; i++) zoneUpdate(dt); m.place = zonePlace();
  out.mech = m;
  return out;
}
"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL)
        await pg.wait_for_function("() => typeof begin === 'function' && !document.getElementById('begin').disabled", timeout=60000)
        r = await pg.evaluate(JS)
        await b.close()
    fails = []
    R = r["route"]
    mm = lambda s: "%d:%02d" % divmod(round(s), 60)
    print("route: %.0f m walked, %d s fights, first pass %s; fires %s; fights met %d" % (
        R["walked"], R["fight"], mm(R["total"]), ", ".join("%s %s" % (k, mm(v)) for k, v in sorted(R["fires"].items(), key=lambda kv: kv[1])), len(R["met"])))
    print("gaps over 20 m between encounters, pickups, controls or fires on the route: %s" % (", ".join("%d m (%s to %s)" % tuple(g) for g in R["gaps"]) or "none"))
    for g in R["gaps"]:
        # The walk to a campfire and back is its safe room (fire A sits off the route in the hub): 40 m allowed.
        if g[0] > (40 if "fire" in g[1] + g[2] else 25):
            fails.append("density: %d m with nothing between %s and %s" % tuple(g))
    for s in R["stuck"]:
        fails.append("route stuck before waypoint %d %s at %s" % tuple(s))
    S = r["spiral"]
    print("spiral: down %s (bottom Z %.2f, foot %.2f), up %s (top Z %.2f)" % (S["down"], S["bottom"], S["foot"], S["up"], S["top"]))
    if not (S["down"] and S["up"] and abs(S["foot"] + 6.84) < 0.05 and abs(S["top"] - 6.84) < 0.05):
        fails.append("spiral " + json.dumps(S))
    print("reach: %d cells from the spawn, missing %s" % (r["reach"]["cells"], r["reach"]["missing"] or "none"))
    if r["reach"]["missing"]:
        fails.append("unreachable: %s" % r["reach"]["missing"])
    print("fresh game (no levers/keys/puzzles): reaches %s" % " ".join(r["fresh"]["reach"]))
    print("run-backs at sprint: %s" % ", ".join("%s %s" % (k, ("%.0f m / %.0f s" % (v, v / 3.9)) if v else "STUCK") for k, v in r["runback"].items()))
    for k, v in r["runback"].items():
        if v is None:
            fails.append("run-back %s stuck" % k)
    m = r["mech"]
    expect = {"door05_from_spiral": lambda v: v[1] is False, "X1_from_cellars": True, "valve_without_handle": 0,
              "valves": [0, 2, True, True], "column": [True, True], "bridge": True, "locked23": [False, True],
              "lip_from_below": True, "lip_drop": lambda v: v[0] and abs(v[1] + 13.68) < 0.05, "bracket": [True, True, True],
              "illusory": True, "gaoler": [True, True], "place": "GATEHOUSE LANDING"}
    for k, want in expect.items():
        ok = want(m[k]) if callable(want) else m[k] == want
        if not ok:
            fails.append("mechanic %s: %s" % (k, m[k]))
    print("mechanics: %d of %d as designed" % (len(expect) - sum(1 for f in fails if f.startswith("mechanic")), len(expect)))
    if errs:
        fails.append("page errors: %s" % errs[:3])
    print("FAILURES: %d" % len(fails))
    for f in fails:
        print("  -", f)

asyncio.run(main())
