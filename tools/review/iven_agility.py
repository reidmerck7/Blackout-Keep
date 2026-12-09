"""Iven's agility pass (0.41.0): numbers for every move and step against the plan (project files
agility/plan.md). Serve the repo on :8000 first.
usage: python3 tools/review/iven_agility.py [moves...]
Per move: real wind / hold / hit window / recover, when the tell pose arrives, the snap from leaving the
tell to the hit window, root travel, how high the feet leave the floor, the worst planted-foot slide
(plan: under 5 cm, ER refs slide under 0.02-0.03 BH) and the worst acceleration spike of the hips, chest,
head and hands relative to his root (single-frame spikes = a pop)."""
import asyncio, os, sys, json
from playwright.async_api import async_playwright
URL = os.environ.get("URL", "http://localhost:8000/index.html")
WANT = sys.argv[1:] or ["sweep", "cast", "slam", "shoulder", "hook", "upswing", "whirl", "leap", "skyfall", "punish", "hopBack", "hopBackHigh", "glide", "skipL"]
JS = r"""
(want) => {
  window.requestAnimationFrame = () => 0;
  try { begin(); } catch (e) {}
  const out = {};
  for (const ty of want) {
    reset(true); mode = 'play'; phase = 'duel'; locked = true; hp = 1e9;
    keeper.set(RING.x, 0, RING.z + 1.5); player.set(RING.x, 0, RING.z - (ty === 'skyfall' ? 6 : ty === 'leap' ? 3.5 : 1.6));
    move = null; cooldown = 99;
    if (typeof IVEN_STEPS !== 'undefined' && IVEN_STEPS[ty]) startStep(ty); else if (ty === 'punish') punishStart(); else chooseMove(ty, { noChain: true });
    const m = move, M = IVEN_MOVES[ty];
    m.hold = m.hold || 0;
    const dt = 1 / 60, p0 = keeper.clone();
    let t = 0, prev = [], prev2 = [], spike = 0, spikeAt = 0, slide = [0, 0], plant = [null, null], ftop = 0, tellAt = null, base = null;
    const bones = () => [iven.ctrl.hips, iven.ctrl.chest, iven.ctrl.head, iven.arms[0].hand, iven.arms[1].hand].map((b) => b.getWorldPosition(new T.Vector3()).sub(iven.rig.position));
    while (move === m && t < 8) {
      cooldown = 99; update(dt); pose(dt); t += dt;
      if (move !== m) break;
      iven.rig.updateMatrixWorld(true);
      const kt = ivenMoveTime(m, M);
      if (M.tell !== undefined && tellAt === null && kt >= M.tell - 1e-3) tellAt = m.t;
      const feet = [0, 1].map((i) => iven.legs[i].ankle.getWorldPosition(new T.Vector3()));
      if (base === null) base = floorHeight(keeper.z) + IVEN_ANKLE;
      ftop = Math.max(ftop, Math.min(feet[0].y, feet[1].y) - base);
      feet.forEach((f, i) => {
        if (f.y < base + 0.012 && m.t > 0.2) { if (plant[i]) slide[i] = Math.max(slide[i], Math.hypot(f.x - plant[i].x, f.z - plant[i].z)); else plant[i] = f.clone(); }
        else plant[i] = null;
      });
      const b = bones();
      if (prev2.length) b.forEach((v, i) => { const a = v.clone().sub(prev[i].clone().multiplyScalar(2)).add(prev2[i]).length() / (dt * dt); if (a > spike && m.t > 0.1) { spike = a; spikeAt = m.t; } });
      prev2 = prev; prev = b;
    }
    const w = m.wind, h = m.hold;
    out[ty] = { wind: +w.toFixed(2), hold: +h.toFixed(2), tellAt: tellAt === null ? '-' : +tellAt.toFixed(2),
      snap: tellAt === null ? '-' : +(w - Math.min(Math.max(0, ((M.spans && M.spans.wind) || m.baseWind) - M.tell) * AGILITY.snap, 0.4 * w)).toFixed(2),
      active: +m.active.toFixed(2), recover: +m.recover.toFixed(2), total: +t.toFixed(2), travel: +flatDist(p0, keeper).toFixed(2),
      feetUp: +ftop.toFixed(2), slideMax: +Math.max(...slide).toFixed(3), spike: Math.round(spike), spikeAt: +spikeAt.toFixed(2) };
  }
  return out;
}
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL)
        await pg.wait_for_function("() => typeof iven !== 'undefined' && !!iven.ivenModel && typeof knight !== 'undefined' && !!knight.officerModel", timeout=90000)
        await pg.wait_for_timeout(1000)
        r = await pg.evaluate(JS, WANT)
        print("move        wind  hold  tellAt snapFrom active recover total  travel feetUp slideMax spike@t")
        for k, v in r.items():
            print(f"{k:11s} {v['wind']:5} {v['hold']:5} {str(v['tellAt']):6} {str(v['snap']):8} {v['active']:6} {v['recover']:7} {v['total']:6} {v['travel']:6} {v['feetUp']:6} {v['slideMax']:8} {v['spike']}@{v['spikeAt']}")
        if errs: print("page errors:", errs[:5])
        await b.close()
asyncio.run(main())
