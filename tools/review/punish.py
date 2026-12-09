"""Iven's 3-hit punish (0.37.0): numbers only.
usage: python3 tools/review/punish.py   (needs `python3 -m http.server 8000` in the repo)
Scenarios: three light cuts (stand / roll through the wave / phase two / again inside the cooldown),
a heavy in the streak, and the officer backing off out of the wave's reach."""
import asyncio, json, os
from playwright.async_api import async_playwright
SETUP = open(os.path.join(os.path.dirname(__file__), "attack_sheet.py")).read().split('SETUP = """')[1].split('"""')[0]
RUN = """(sc) => {
  window.__fast = window.__fast || ((dt) => { clock += dt; let left = dt; while (left > 1e-6) { const c = Math.min(1/120, left); update(c); pose(c); left -= c; } });
  const step = __fast;
  if (!sc.keep) { reset(true); punishReset(); }
  phase = 'duel'; locked = true; mode = 'play'; hp = 100; stamina = 100; guard = sc.quick ? 60 : 125;
  player.set(-0.6, 0, -2.6); keeper.set(-0.6, 0, -4.6); knight.rig.rotation.y = Math.PI; iven.rig.rotation.y = 0;
  iven2.quick = sc.quick || false; iven2.hits = []; move = null; cooldown = 99; skyState.ready = 99; attack = null;
  for (let i = 0; i < 20; i++) step(1/60);
  const log = []; const ev = event; window.event = event = (n) => { log.push([+elapsed.toFixed(3), n]); return ev(n); };
  const hp0 = hp, p0 = player.clone();
  let t = 0, cuts = 0, lastHit = null, knockAt = null, upAt = null, landAt = null, waveAt = null, startAt = null, minGap = 9, backing = false, maxTrem = 0;
  const plan = sc.cuts || [false, false, false];
  let bh = bossHits;
  while (t < 9) {
    if (cuts < plan.length && !attack && stamina > 20 && (!move || move.type !== 'punish')) { swing(plan[cuts]); cuts++; }
    step(1/60); t += 1/60;
    if (bossHits !== bh) { bh = bossHits; lastHit = t; }
    const has = (n) => log.some(e => e[1] === n);
    if (has('punish') && startAt === null) startAt = t;
    if (has('punish wave') && waveAt === null) { waveAt = t; if (sc.roll) dodge(); }
    if (sc.back && startAt !== null && waveAt === null) { const a = direction(keeper, player); blockMove(player, vec(Math.sin(a), 0, Math.cos(a)).multiplyScalar(6 * 1/60)); }
    if (knockActive() && knockAt === null) knockAt = t;
    if (knockAt !== null && !knockActive() && upAt === null) upAt = t;
    if (has('skyfall land') && landAt === null) landAt = t;
    if (landAt !== null && t > landAt + 0.4) break;
    if (!sc.expectPunish && t > 4.5 && startAt === null && !has('shoulder')) break;
  }
  event = ev;
  return { sc: sc.name, startAfterLastCut: startAt && lastHit && +(startAt - lastHit).toFixed(2), waveAfterStart: waveAt && startAt && +(waveAt - startAt).toFixed(2),
    knocked: knockAt !== null, landAfterUp: landAt && upAt && +(landAt - upAt).toFixed(3), landAfterWave: landAt && waveAt && +(landAt - waveAt).toFixed(2),
    hpLost: hp0 - hp, distEnd: +flatDist(player, keeper).toFixed(2),
    events: log.map(e => e[1]).filter(n => /punish|shoulder|knock|skyfall|death/.test(n)) };
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 480, "height": 360})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(os.environ.get("URL", "http://localhost:8000/index.html?iven=old"))  # 0.42.0: the punish mechanic on its own (the AI evades scripted cuts)
        await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=90000)
        await pg.wait_for_timeout(1000)
        await pg.evaluate(SETUP, "duel")
        for sc in [{"name": "3 lights, stand", "expectPunish": True},
                   {"name": "3 lights again (cooldown)", "keep": True},
                   {"name": "3 lights, roll through wave", "roll": True, "expectPunish": True},
                   {"name": "phase 2, stand", "quick": True, "expectPunish": True},
                   {"name": "light, heavy, light", "cuts": [False, True, False]},
                   {"name": "3 lights, back off", "back": True, "expectPunish": True}]:
            print(json.dumps(await pg.evaluate(RUN, sc)), flush=True)
        print("errors:", errs[:3])
        await b.close()
asyncio.run(main())
