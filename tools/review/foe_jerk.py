"""Jerkiness per move (0.55.7, Reid: the Gaoler is "kinda jerky", not fluid). usage: TYPE=G python3 tools/review/foe_jerk.py [moves]
Plays each move at 60 Hz and tracks hips, chest, head and both hands in world space. A "jerk" is a frame where a
point's acceleration changes by more than 2 cm/frame^2 from the frame before (a velocity kink the eye reads as a hitch;
hit windows and the 0.15 s drive into them are excluded: a snap into contact is the point). Prints jerk frames per point and the worst value. env PRE=js
runs first (to switch a pass off and compare)."""
import asyncio, os, sys
from playwright.async_api import async_playwright
TYPE = os.environ.get("TYPE", "G")
MOVES = sys.argv[1].split(",") if len(sys.argv) > 1 else None
JS = """([type, moves]) => { window.requestAnimationFrame = () => 0; localStorage.clear(); begin(); reset(); mode = 'play';
  const e = type === 'G' ? FOES.find((x) => x.id === 'G8') : FOES.filter((x) => x.type === type && x.f)[0]; e.active = true; injure = () => null;
  const step = () => { hitStop = 0; hp = 1e9; update(1 / 60); foesPose(1 / 60); };
  for (let i = 0; i < 300; i++) step();
  const V = THREE.Vector3, c = e.f.ctrl, pts = ['hips', 'chest', 'head', 'handR', 'handL'], out = {};
  for (const k of moves || e.D.moves) {
    foesReset(); e.active = true; e.state = 'fight'; e.cool = 99; e.lastSeen = 1e9; e.hp = 999;
    player.set(e.p.x + Math.sin(e.yaw) * 2.4, e.p.y, e.p.z + Math.cos(e.yaw) * 2.4);
    for (let i = 0; i < 20; i++) step(); e.cool = 99;
    foeStartMove(e, k); const m0 = e.move; const P = [], T0 = [];
    for (let i = 0; i < 600 && e.move === m0 && e.move; i++) { step(); if (e.move !== m0) break; P.push(pts.map((p) => c[p].getWorldPosition(new V()))); T0.push(e.move.t); }
    const r = Object.fromEntries(pts.map((p) => [p, 0])); let worst = 0, at = 0;
    const inHit = (t) => FOE_MOVES[k].hits.some((h) => t >= h[0] - 0.15 && t <= h[1] + 0.1);
    for (let i = 3; i < P.length; i++) { if (inHit(T0[i])) continue;
      pts.forEach((p, j) => { const a1 = P[i][j].clone().sub(P[i - 1][j].clone().multiplyScalar(2)).add(P[i - 2][j]), a0 = P[i - 1][j].clone().sub(P[i - 2][j].clone().multiplyScalar(2)).add(P[i - 3][j]);
        const d = a1.distanceTo(a0); if (d > 0.02) r[p]++; if (d > worst) (worst = d), (at = +T0[i].toFixed(2) + ' ' + p); }); }
    out[k] = { n: P.length, ...r, worst: +(worst * 100).toFixed(1), at };
  }
  return out; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 320, "height": 240}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(os.environ.get("URL", "http://localhost:8000/index.html"))
        await pg.wait_for_function("() => typeof begin === 'function' && !document.getElementById('begin').disabled", timeout=90000)
        if os.environ.get("PRE"): await pg.evaluate("() => { " + os.environ["PRE"] + " }")
        r = await pg.evaluate(JS, [TYPE, MOVES]); await b.close()
    print("move      frames  hips chest head handR handL  worst cm/f2 at"); tot = 0
    for k, v in r.items():
        s = v["hips"] + v["chest"] + v["head"] + v["handR"] + v["handL"]; tot += s
        print("%-9s %6d %5d %5d %4d %5d %5d  %5.1f  %s" % (k, v["n"], v["hips"], v["chest"], v["head"], v["handR"], v["handL"], v["worst"], v["at"]))
    print("total jerk frames:", tot, "errors:", errs[:3])
asyncio.run(main())
