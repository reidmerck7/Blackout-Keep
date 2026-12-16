"""Zone 1 breakables (0.54.0, zone-breakables.js). Serve the repo (python3 -m http.server 8000), then:
    python3 tools/review/zone_break.py
1. Placement: every prop stands on its own floor, off the timed route, inside its room; counts per room and type.
2. A swing breaks a crate in front of the officer; walking into a barrel bursts it; a walking foe is stopped by a
   prop but a foe knocked back (fast) bursts through.
3. The pieces settle on the prop's floor (not the chapel's, not through a wall) and merge; reset restores the prop.
4. A pot with runes pays once, not again after a reset.
5. Draws: instanced meshes per room.
Prints a summary and the failures only."""
import asyncio, os, json
from playwright.async_api import async_playwright

URL = os.environ.get("URL", "http://localhost:8000/index.html")
JS = r"""
() => {
  window.requestAnimationFrame = () => 0;
  localStorage.clear(); begin(); mode = 'play';
  const out = { fails: [], n: ZBREAK.list.length, rooms: {}, types: {}, draws: {} };
  const stand = (X, Y, Z) => { player.set(X, Z + ZONE.oz, Y + ZONE.oy); player.y = floorHeight(player.z, player.x, Z + ZONE.oz + 0.3); ZONE.fallV = 0; for (let i = 0; i < 3; i++) update(1 / 60); };
  const segD = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-9; const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / L2)); return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy); };
  const R = ZONE1.route;
  for (const b of ZBREAK.list) {
    const { room } = b.zone, X = b.g.position.x, Y = b.g.position.z - ZONE.oy, Z = b.g.position.y - ZONE.oz;
    out.rooms[room] = (out.rooms[room] || 0) + 1;
    out.types[b.node] = (out.types[b.node] || 0) + 1;
    const s = zonePick(X, Y, Z + 0.3);
    if (!s || Math.abs(s.Z - Z) > 0.03) out.fails.push(`${b.zone.id} ${b.node}: no floor under it`);
    else if (s.room !== room) out.fails.push(`${b.zone.id} ${b.node}: in room ${s.room}, listed ${room}`);
    let rd = 1e9;
    for (let i = 0; i + 1 < R.length; i++) rd = Math.min(rd, segD(X, Y, R[i], R[i + 1]));
    if (rd < b.circles[0][2] + 0.6) out.fails.push(`${b.zone.id} ${b.node}: ${rd.toFixed(2)} m from the route`);
  }
  for (const r in ZONE.rooms) out.draws[r] = ZONE.rooms[r].children.filter((c) => c.isInstancedMesh).length;
  const face = (b) => { knight.rig.rotation.y = Math.atan2(b.g.position.x - player.x, b.g.position.z - player.z); };
  const front = (b, d) => { const a = b.g.rotation.y; return [b.g.position.x + Math.sin(a) * d, b.g.position.z - ZONE.oy + Math.cos(a) * d, b.g.position.y - ZONE.oz]; };
  const settle = (b) => { for (let i = 0; i < 480 && b.pieces.length; i++) updateBreakables(1 / 60); };
  // 2a. swing at a crate
  const crate = ZBREAK.list.find((b) => b.node === 'crate');
  stand(...front(crate, 1.2)); face(crate);
  attack = null; swingBreaks({ reach: 1.6 });
  out.swing = crate.broken;
  if (!crate.broken) out.fails.push('a swing in reach did not break ' + crate.zone.id);
  settle(crate);
  const floorY = crate.g.position.y;
  let low = 0, high = 0;
  for (const m of crate.merged) {
    const p = m.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 7) { const y = p.getY(i); if (y < floorY - 0.06) low++; if (y > floorY + 1.2) high++; }
  }
  out.settle = { left: crate.pieces.length, merged: crate.merged.length, below: low, above: high };
  if (crate.pieces.length || !crate.merged.length) out.fails.push('crate pieces did not settle and merge');
  if (low) out.fails.push(`crate: ${low} piece vertices under its floor`);
  // 2b. walk into a barrel
  const bar = ZBREAK.list.find((b) => b.node === 'barrel' && !b.broken);
  stand(...front(bar, 1.0));
  const d = vec(bar.g.position.x - player.x, 0, bar.g.position.z - player.z).normalize();
  for (let i = 0; i < 40 && !bar.broken; i++) { ZONE.dt = 1 / 60; blockMove(player, d.clone().multiplyScalar(3.05 / 60)); }
  out.bump = bar.broken;
  if (!bar.broken) out.fails.push('walking into ' + bar.zone.id + ' did not break it');
  // 2c. a foe: stopped walking, bursts through fast
  const pot = ZBREAK.list.find((b) => b.node === 'urn' && !b.broken);
  const fp = new T.Vector3();
  const [fx, fy, fz] = front(pot, 0.9);
  fp.set(fx, fz + ZONE.oz, fy + ZONE.oy);
  const toward = vec(pot.g.position.x - fp.x, 0, pot.g.position.z - fp.z).normalize();
  for (let i = 0; i < 40; i++) { ZONE.dt = 1 / 60; zoneBlock(fp, toward.clone().multiplyScalar(1.4 / 60)); }
  out.foeWalk = pot.broken;
  if (pot.broken) out.fails.push('a walking foe broke ' + pot.zone.id);
  for (let i = 0; i < 20; i++) { ZONE.dt = 1 / 60; zoneBlock(fp, toward.clone().multiplyScalar(6 / 60)); }
  out.foeFast = pot.broken;
  if (!pot.broken) out.fails.push('a foe knocked into ' + pot.zone.id + ' did not break it');
  // 3. reset
  resetBreakables();
  const m = new T.Matrix4(); crate.ims[0].getMatrixAt(crate.i, m);
  out.reset = !crate.broken && m.elements.every((v, k) => Math.abs(v - crate.home.elements[k]) < 1e-4) && obstacles.includes(crate.circles[0]) && !crate.merged.length;
  if (!out.reset) out.fails.push('reset did not restore ' + crate.zone.id);
  // 4. loot once
  const lp = ZBREAK.list.find((b) => b.zone.loot && b.zone.loot.runes);
  const r0 = PROG.runes;
  breakProp(lp, player, vec(1, 0, 0), 0.6);
  const got = PROG.runes - r0;
  resetBreakables();
  breakProp(lp, player, vec(1, 0, 0), 0.6);
  out.loot = { want: lp.zone.loot.runes, got, again: PROG.runes - r0 - got };
  if (got !== lp.zone.loot.runes || out.loot.again) out.fails.push('pot loot ' + JSON.stringify(out.loot));
  resetBreakables();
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
        await pg.wait_for_function("() => typeof begin === 'function' && !document.getElementById('begin').disabled", timeout=90000)
        await pg.wait_for_function("() => typeof ZBREAK !== 'undefined' && ZBREAK.ready && ZONE_MECH.ready", timeout=60000)
        r = await pg.evaluate(JS)
        await b.close()
    fails = r.pop("fails")
    print(json.dumps(r))
    for e in errs[:5]: print("PAGE ERROR", e)
    print("FAILS (%d):" % len(fails))
    for f in fails[:40]: print("  ", f)

asyncio.run(main())
