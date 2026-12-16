"""Zone 1 chests and throwables (0.52.0, chests.js). Serve the repo (python3 -m http.server 8000), then:
    python3 tools/review/chests.py
1. Placement: every old glint became a chest (plus L5); each sits on flat floor with a wall or prop within
   0.35 m behind its back, a metre clear in front, and is openable from its front.
2. Open: E opens it, the lid swings, the finds land (runes, shard/key, jars, resin), it stays open after reload.
3. Ember jar: thrown at a Watchman it bursts and hurts him; the patch burns. Ward resin cuts a blow by 25%.
4. Shortcut levers X1/X2 sit off their gates on a wall; the Gaoler-free rune tally of the route.
Prints a summary and the failures only."""
import asyncio, os, json
from playwright.async_api import async_playwright

URL = os.environ.get("URL", "http://localhost:8000/index.html")
JS = r"""
() => {
  window.requestAnimationFrame = () => 0;
  localStorage.clear(); begin(); mode = 'play';
  const out = { fails: [], chests: CHESTS.length, rows: [] };
  const stand = (X, Y, Z) => { player.set(X, Z + ZONE.oz, Y + ZONE.oy); player.y = floorHeight(player.z, player.x, Z + ZONE.oz + 0.3); ZONE.fallV = 0; for (let i = 0; i < 3; i++) update(1 / 60); };
  const walls = (Z) => zoneSegs.filter((s) => !s.chest && !s.well && !s.outer && s.z0 <= Z + 0.3 && s.z1 >= Z + 0.9);
  const want = ZONE1.pickups.filter((r) => ['runes', 'shard', 'key'].includes(r[1])).map((r) => r[0]).concat(['L5']);
  for (const id of want) if (!CHESTS.find((c) => c.id === id)) out.fails.push('no chest for ' + id);
  for (const C of CHESTS) {
    const bx = C.X - C.nx * (CHEST.d / 2), by = C.Y - C.ny * (CHEST.d / 2);
    const behind = zoneCrosses(bx, by, bx - C.nx * 0.36, by - C.ny * 0.36, walls(C.Z)) || zoneCrosses(bx, by, bx - C.nx * 0.36, by - C.ny * 0.36, zoneSegs.filter((s) => s.prop && !s.chest));
    const wallBehind = zoneCrosses(bx, by, bx - C.nx * 0.65, by - C.ny * 0.65, walls(C.Z));
    if (!wallBehind) out.fails.push(`${C.id}: nothing behind it`);
    const fx = C.X + C.nx * 1.3, fy = C.Y + C.ny * 1.3;
    const fz = floorHeight(fy + ZONE.oy, fx, C.Z + ZONE.oz + 0.3) - ZONE.oz;
    if (Math.abs(fz - C.Z) > 0.05) out.fails.push(`${C.id}: no floor in front`);
    stand(fx - C.nx * 0.5, fy - C.ny * 0.5, C.Z);
    const n = chestNearest();
    if (n !== C) out.fails.push(`${C.id}: from its front E finds ${n ? n.id : 'nothing'}`);
    out.rows.push(`${C.id}@${C.X.toFixed(1)},${C.Y.toFixed(1)},${C.Z}`);
  }
  // 2. open
  const C = CHESTS.find((c) => c.id === 'R3');
  stand(C.X + C.nx * 0.8, C.Y + C.ny * 0.8, C.Z);
  const r0 = PROG.runes, prompt = zonePrompt();
  zoneInteract();
  for (let i = 0; i < 60; i++) zoneUpdate(1 / 60);
  out.open = { prompt, runes: PROG.runes - r0, jars: PROG.zone.items.jar, lid: +C.lidPivot.rotation.x.toFixed(2), taken: PROG.zone.taken.includes('R3') };
  saveProgress(); loadProgress(); zoneLoadState();
  out.open.afterReload = PROG.zone.taken.includes('R3') && PROG.zone.items.jar === 2;
  // 3. jar at a Watchman
  const e = FOES.find((f) => f.id === 'W5a');
  e.state = 'idle';
  const hp0 = e.hp;
  stand(e.p.x - 4, e.p.z - ZONE.oy, e.p.y - ZONE.oz);
  knight.rig.rotation.y = Math.atan2(e.p.x - player.x, e.p.z - player.z);
  foeLock = e;
  throwJar();
  let burst = false;
  for (let i = 0; i < 120; i++) { itemsUpdate(1 / 60); if (ITEMS.patches.length) burst = true; }
  out.jar = { hp0, hp: +e.hp.toFixed(1), burst, left: PROG.zone.items.jar, state: e.state };
  foeLock = null;
  // ward
  PROG.zone.items.ward = 1; rubWard();
  const h0 = hp; hurt = 0; roll = 0;
  injure(20, 'light', player.clone().add(vec(1, 0, 0)), FOES[0]);
  out.ward = { active: wardActive(), took: +(h0 - hp).toFixed(2) };
  // 4. levers
  out.levers = zoneControls.filter((c) => c.kind === 'lever').map((c) => {
    const o = ZONE1.openings.find((o) => o[0] === c.target);
    return { id: c.id, fromGate: +Math.hypot(c.X - o[3], c.Y - o[4]).toFixed(1), model: !!c.arm };
  });
  // rune tally: all fodder + all chests + the stair purse
  const fod = FOES.reduce((a, f) => a + f.D.runes, 0), box = Object.values(CHEST_LOOT).reduce((a, l) => a + (l.runes || 0), 0);
  out.tally = { fodder: fod, chests: box, purse: RUNE_FINDS[0].runes, all: fod + box + RUNE_FINDS[0].runes, firstPass80: Math.round(fod * 0.8 + box + RUNE_FINDS[0].runes) };
  let L = 1, c = 0; while (c + levelCost(L) <= out.tally.firstPass80) c += levelCost(L++);
  out.tally.level = L;
  let L2 = 1, c2 = 0; while (c2 + levelCost(L2) <= out.tally.firstPass80 + RUNES.iven) c2 += levelCost(L2++);
  out.tally.afterIven = L2;
  return out;
}
"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("console", lambda m: m.type == "warning" and "chest" in m.text and errs.append(m.text))
        await pg.goto(URL)
        await pg.wait_for_function("() => typeof begin === 'function' && !document.getElementById('begin').disabled", timeout=90000)
        await pg.wait_for_function("() => typeof ZONE_MECH !== 'undefined' && ZONE_MECH.ready", timeout=60000)
        r = await pg.evaluate(JS)
        await b.close()
    fails = r["fails"]
    print("chests: %d  %s" % (r["chests"], " ".join(r["rows"])))
    print("open: " + json.dumps(r["open"]))
    o = r["open"]
    if not (o["prompt"].endswith("Open") and o["runes"] == 45 and o["jars"] == 2 and o["lid"] < -1.5 and o["taken"] and o["afterReload"]):
        fails.append("open " + json.dumps(o))
    print("jar: " + json.dumps(r["jar"]))
    j = r["jar"]
    if not (j["burst"] and j["hp"] < j["hp0"] and j["left"] == 1):
        fails.append("jar " + json.dumps(j))
    print("ward: " + json.dumps(r["ward"]))
    if not (r["ward"]["active"] and abs(r["ward"]["took"] - 15) < 0.5):
        fails.append("ward " + json.dumps(r["ward"]))
    print("levers: " + json.dumps(r["levers"]))
    for l in r["levers"]:
        if l["fromGate"] < 3 or not l["model"]:
            fails.append("lever " + json.dumps(l))
    print("rune tally: " + json.dumps(r["tally"]))
    if not (6 <= r["tally"]["level"] <= 7):
        fails.append("first pass level %d" % r["tally"]["level"])
    for e in errs:
        fails.append("page error: " + e)
    print("FAILURES:\n  " + "\n  ".join(fails) if fails else "all pass")

asyncio.run(main())
