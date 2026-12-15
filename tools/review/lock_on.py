"""Lock-on check (0.49.2): Tab toggle/hold, target switch by mouse flick, relock when the held foe dies,
the 20 m break, camera distance setting and saved settings. Prints a summary plus failures.
Run `python3 -m http.server 8000` from the repo root first. usage: python3 tools/review/lock_on.py"""
import asyncio, os, json
from playwright.async_api import async_playwright

JS = r"""
() => {
  window.requestAnimationFrame = () => 0;
  localStorage.clear(); begin(); mode = 'play';
  const R = {}, key = (c, down) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code: c }));
  const step = (n) => { for (let i = 0; i < n; i++) { hp = maxHp(); update(1 / 60); foesPose(1 / 60); } };
  // Duel: Tab toggles Iven focus.
  phase = 'duel'; locked = false;
  key('Tab', true); key('Tab', false); R.duelOn = locked === true;
  key('Tab', true); key('Tab', false); R.duelOff = locked === false;
  key('KeyQ', true); key('KeyQ', false); R.qStillWorks = locked === true; locked = false;
  // Hold mode.
  LOCK.mode = 'hold';
  key('Tab', true); R.holdDown = locked === true; key('Tab', false); R.holdUp = locked === false;
  LOCK.mode = 'toggle';
  // Walk: three foes in front of the officer, left / middle / right.
  phase = 'walk';
  const fs = FOES.filter((e) => e.D.key !== 'G').slice(0, 3), base = fs[0].home;
  player.set(base.x, base.y, base.z); ZONE.fallV = 0;
  const look = cameraYaw + Math.PI;
  fs.forEach((e, i) => {
    const a = look + (i - 1) * 0.45;
    e.p.set(player.x + Math.sin(a) * 5, player.y, player.z + Math.cos(a) * 5);
    e.state = 'fight'; e.room = fs[0].room;
  });
  const vis = () => fs.forEach((e) => { if (e.f) e.f.rig.visible = true; });
  vis(); window.foeCanSee = () => true;
  key('Tab', true); key('Tab', false);
  R.walkLock = foeLock === fs[1] ? 'middle' : foeLock ? 'other' : 'none';
  // Flick: screen right then left.
  const flick = (dx) => { lockFlickCool = 0; for (let i = 0; i < 4; i++) lockMouse(dx / 4); };
  const idx = () => fs.indexOf(foeLock);
  flick(220); const r1 = idx(); flick(-220); const r2 = idx(); flick(-220); const r3 = idx();
  R.flick = [r1, r2, r3].join(',');
  flick(60); R.smallMoveKeeps = idx() === r3;
  // Relock on death.
  foeLock = fs[1]; locked = true; foeDie(fs[1]);
  R.relock = foeLock && foeLock !== fs[1] ? 'next' : 'none';
  LOCK.relock = false; const held = foeLock; foeDie(held); R.relockOff = foeLock === null && !locked; LOCK.relock = true;
  // 20 m break (14 m to acquire).
  const e3 = fs.find((e) => e.state !== 'dead');
  if (e3) {
    foeLock = e3; locked = true; vis();
    e3.p.set(player.x + 17, player.y, player.z); step(1); R.keeps17m = foeLock === e3;
    vis(); e3.p.set(player.x + 21, player.y, player.z); step(1); R.breaks21m = foeLock === null && !locked;
  }
  // Settings: camera distance and saved values.
  const sel = document.getElementById('lockDist'); sel.value = 'far'; sel.onchange();
  R.camFar = lockCamDist(); R.saved = localStorage.getItem('bk.lock');
  return R;
}
"""
WANT = {"duelOn": True, "duelOff": True, "qStillWorks": True, "holdDown": True, "holdUp": True, "walkLock": "middle",
        "relock": "next", "relockOff": True, "keeps17m": True, "breaks21m": True, "camFar": 5.0, "smallMoveKeeps": True}

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"),
                                    args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(os.environ.get("URL", "http://localhost:8000/index.html"))
        await pg.wait_for_function("() => typeof begin === 'function' && !document.getElementById('begin').disabled", timeout=120000)
        r = await pg.evaluate(JS)
        await b.close()
    fails = [k for k, v in WANT.items() if r.get(k) != v]
    if r.get("flick") != "0,1,2": fails.append("flick")  # right flick = lower yaw (cameraYaw -= movementX)
    print("lock_on:", json.dumps(r))
    print("PASS" if not fails and not errs else f"FAIL {fails} errors={errs[:3]}")

asyncio.run(main())
