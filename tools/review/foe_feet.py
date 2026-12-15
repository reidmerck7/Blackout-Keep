"""Enemy foot slide (0.49.1, foe-feet.js). Serve the repo (python3 -m http.server 8000), then:
    python3 tools/review/foe_feet.py
Plays every Watchman and Thrower move (and a 120-degree turn on the spot) against a still officer 1.6 m away and
measures how far each foot's ankle travels along the floor while that foot is planted (not stepping, not in a
hop or run). Prints the worst slide per move (target < 3 cm) and the steps it took. Summary + failures only."""
import asyncio, os, sys
from playwright.async_api import async_playwright

URL = os.environ.get("URL", "http://localhost:8000/index.html")
JS = r"""
() => {
  window.requestAnimationFrame = () => 0; localStorage.clear(); begin(); mode = 'play';
  injure = () => null; knockPlayer = () => {}; foeThrow = () => {};
  const out = {}, dt = 1 / 60;
  const free = (x) => { const q = x.home.clone(); zoneBlock(q, vec(Math.sin(x.homeYaw) * 3.5, 0, Math.cos(x.homeYaw) * 3.5)); return flatDist(q, x.home); };
  for (const type of ['W', 'T']) {
    const e = FOES.filter((x) => x.type === type && x.f).sort((a, b) => free(b) - free(a))[0]; e.active = true;
    const moves = [...e.D.moves, 'turn'];
    for (const k of moves) {
      e.p.copy(e.home); e.yaw = e.homeYaw; e.state = 'fight'; e.move = null; e.feet = null; e.plantW = 1; e.speed = 0; e.v = 0; e.posePrev = null;
      player.set(e.p.x + Math.sin(e.yaw) * 1.6, e.p.y, e.p.z + Math.cos(e.yaw) * 1.6);
      for (let i = 0; i < 20; i++) { foePose(e, dt); clock += dt; }
      let slide = 0, steps = 0, n = 0, last = null;
      const y0 = e.yaw;
      if (k !== 'turn') foeStartMove(e, k, {});
      while (n++ < 400) {
        if (k === 'turn') { if (n > 90) break; e.yaw = y0 + (2.1 * Math.min(n, 45)) / 45; }
        else { foeAttackUpdate(e, dt); if (!e.move || e.move.k !== k) break; }
        clock += dt; foePose(e, dt); e.f.rig.updateMatrixWorld(true);
        const now = e.f.legs.map((l) => l.ankle.getWorldPosition(new THREE.Vector3()));
        if (last && e.feet && e.plantW > 0.99)
          e.feet.forEach((ft, i) => { const fr = k !== 'turn' && e.move && foeLegFree(k)[i]; if (fr && e.move.t > fr[0] - 0.05 && e.move.t < fr[1] + 0.1) return; if (!ft.sw) { const d = Math.hypot(now[i].x - last[i].x, now[i].z - last[i].z); if (d < 0.2) slide = Math.max(slide, (ft.acc = (ft.acc || 0) + d)); } else { if (!ft.counted) steps++; ft.counted = 1; ft.acc = 0; } });
        if (e.feet) e.feet.forEach((ft) => { if (!ft.sw) ft.counted = 0; });
        last = now;
      }
      out[type + ' ' + k] = [Math.round(slide * 100), steps];
    }
  }
  return out;
}
"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL)
        await pg.wait_for_function("() => typeof begin === 'function' && !document.getElementById('begin').disabled", timeout=90000)
        await pg.wait_for_function("() => FOES.some((e) => e.f)", timeout=60000)
        r = await pg.evaluate(JS); await b.close()
    bad = [f"{k}: {v[0]} cm ({v[1]} steps)" for k, v in r.items() if v[0] >= 3]
    print("moves:", len(r), " worst slide:", max(v[0] for v in r.values()), "cm  steps:", " ".join(f"{k.split()[1]}={v[1]}" for k, v in r.items()))
    print("over 3 cm:", "; ".join(bad) or "none")
    for e in errs[:3]: print("PAGE ERROR", e)

asyncio.run(main())
