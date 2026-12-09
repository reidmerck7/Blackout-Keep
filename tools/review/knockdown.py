"""Knockdown + yoke check follow-up (0.35.0): numbers only.
usage: python3 tools/review/knockdown.py   (needs `python3 -m http.server 8000` in the repo)
Scenarios: Iven's yoke check connects; the officer (a) rolls out of the get-up (pressed during the rise),
(b) rolls the moment he is up, (c) just stands up. Prints times, push, floor contact and damage."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
SETUP = open(os.path.join(os.path.dirname(__file__), "attack_sheet.py")).read().split('SETUP = """')[1].split('"""')[0]
RUN = """(sc) => {
  window.__fast = window.__fast || ((dt) => { clock += dt; let left = dt; while (left > 1e-6) { const c = Math.min(1/120, left); update(c); pose(c); left -= c; } });
  const __step = __fast;
  reset(true); phase = 'duel'; locked = true; mode = 'play'; hp = 100; stamina = 100;
  player.set(-0.6, 0, -2.6); keeper.set(-0.6, 0, -4.6); knight.rig.rotation.y = Math.PI; iven.rig.rotation.y = 0;
  iven2.quick = sc.quick || false; move = null; cooldown = 99; skyState.ready = 0;
  for (let i = 0; i < 20; i++) __step(1/60);
  const log = []; const ev = event; window.event = event = (n) => { log.push([+elapsed.toFixed(3), n]); return ev(n); };
  const hp0 = hp, p0 = player.clone();
  chooseMove('shoulder', { noChain: true, scale: 1 });
  let t = 0, knockAt = null, upAt = null, landAt = null, minLow = 9, maxHipDown = 0, hitsWhileDown = 0, rolled = null, pushed = 0, wind = move.wind;
  while (t < 6) {
    __step(1/60); t += 1/60;
    if (knockActive() && knockAt === null) knockAt = t;
    if (knockActive()) {
      knight.rig.updateMatrixWorld(true);
      minLow = Math.min(minLow, lowestClearance(knight, {}));
      if (knock.t > 0.6 && knock.t < 1.1) maxHipDown = Math.max(maxHipDown, knight.ctrl.hips.getWorldPosition(new T.Vector3()).y);
      if (injure(5, 'test') !== null) hitsWhileDown++;
      pushed = Math.max(pushed, flatDist(p0, player));
      if (sc.roll === 'early' && knockRecoverIn() < 0.3) dodge();
    }
    if (knockAt !== null && !knockActive() && upAt === null) { upAt = t; if (sc.roll === 'onUp') dodge(); }
    if (roll > 0 && rolled === null && upAt !== null) rolled = +(t - upAt).toFixed(3);
    if (log.some(e => e[1] === 'skyfall land') && landAt === null) landAt = t;
    if (landAt !== null && t > landAt + 0.6) break;
  }
  event = ev;
  return { sc: sc.name, wind: +wind.toFixed(2), knockAt: knockAt && +knockAt.toFixed(3), downFor: upAt && knockAt && +(upAt - knockAt).toFixed(3),
    landAfterUp: landAt && upAt && +(landAt - upAt).toFixed(3), rollStartAfterUp: rolled, pushed: +pushed.toFixed(2),
    minClearanceDown: +minLow.toFixed(3), hipsWhileDown: +maxHipDown.toFixed(2), hitsWhileDown, hpLost: hp0 - hp,
    events: log.map(e => e[1]).filter(n => /shoulder|knock|skyfall|death/.test(n)) };
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 480, "height": 360})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("http://localhost:8000/index.html")
        await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=90000)
        await pg.wait_for_timeout(1000)
        await pg.evaluate(SETUP, "duel")
        for sc in [{"name": "roll out of get-up", "roll": "early"}, {"name": "roll on up", "roll": "onUp"}, {"name": "stand up", "roll": None},
                   {"name": "phase 2, roll on up", "roll": "onUp", "quick": True}]:
            print(json.dumps(await pg.evaluate(RUN, sc)), flush=True)
        print("errors:", errs[:3])
        await b.close()
asyncio.run(main())
