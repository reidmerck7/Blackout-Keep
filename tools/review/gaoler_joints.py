"""Gaoler joint ranges (0.53.2, Reid: "his joints need locks ... normal human range locks on each joint").
usage: python3 tools/review/gaoler_joints.py [moves=all G moves]
Runs each move (and a walk) at 60 Hz and prints, per joint, the min/max of its rotation from rest (deg, split as the locks
split it: x = flex swing, s = side swing, t = twist about the bone) and how many frames break GAOLER_ROM (foe-gaoler-motion.js) by over
2 deg (0 once the locks hold)."""
import asyncio, os, sys
from playwright.async_api import async_playwright

MOVES = sys.argv[1].split(",") if len(sys.argv) > 1 else None
JS = """(moves) => { window.requestAnimationFrame = () => 0; localStorage.clear(); begin(); reset(); mode = 'play';
  const e = FOES.find((x) => x.id === 'G8'); const R = {}, bad = {}, E = new THREE.Euler();
  const ROM = typeof GAOLER_ROM !== 'undefined' ? GAOLER_ROM : {};
  const step = () => { hitStop = 0; hp = 1e9; update(1 / 60); foesPose(1 / 60);
    for (const j of FOE_BASE_JOINTS) { const c = e.f.ctrl[j]; if (!c || j === 'body') continue;
      const A = gaolerRomAxes(e.f)[j]; if (!A) continue; const q = c.quaternion, d = q.x * A.a.x + q.y * A.a.y + q.z * A.a.z;
      let tw = 2 * Math.atan2(d, q.w); if (tw > Math.PI) tw -= 2 * Math.PI; if (tw < -Math.PI) tw += 2 * Math.PI;
      const sw = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(A.a, tw).invert()); if (sw.w < 0) sw.set(-sw.x, -sw.y, -sw.z, -sw.w);
      const sn = Math.hypot(sw.x, sw.y, sw.z), an = 2 * Math.atan2(sn, sw.w), rv = sn > 1e-6 ? new THREE.Vector3(sw.x, sw.y, sw.z).multiplyScalar(an / sn) : new THREE.Vector3();
      const a = [rv.dot(A.x), rv.dot(A.s), tw].map((v) => v * 57.3);
      const r = R[j] || (R[j] = [[1e9, -1e9], [1e9, -1e9], [1e9, -1e9]]);
      a.forEach((v, i) => { r[i][0] = Math.min(r[i][0], v); r[i][1] = Math.max(r[i][1], v); });
      const L = ROM[j]; if (L) [L.x, L.s, L.t].forEach((l, i) => { if (a[i] < l[0] * 57.3 - 2 || a[i] > l[1] * 57.3 + 2) bad[j] = (bad[j] || 0) + 1; }); } };
  for (let i = 0; i < 300; i++) step();
  const list = moves || e.D.moves;
  for (const k of list) {
    foesReset(); e.state = 'fight'; e.cool = 99; e.lastSeen = 1e9; e.hp = 999;
    player.set(e.p.x + Math.sin(e.yaw) * 2.4, e.p.y, e.p.z + Math.cos(e.yaw) * 2.4);
    for (let i = 0; i < 20; i++) step(); e.cool = 99; foeStartMove(e, k);
    for (let i = 0; i < 400 && e.state === 'attack'; i++) step();
  }
  foesReset(); e.state = 'fight'; e.cool = 0; e.lastSeen = 1e9; e.hp = 999;
  for (let i = 0; i < 900; i++) { player.set(e.p.x + Math.sin(i / 90) * 5, e.p.y, e.p.z + Math.cos(i / 90) * 5); step(); }
  return { R, bad }; }"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 320, "height": 240})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(os.environ.get("URL", "http://localhost:8000/index.html"))
        await pg.wait_for_function("() => typeof begin === 'function' && !document.getElementById('begin').disabled", timeout=90000)
        r = await pg.evaluate(JS, MOVES)
        await b.close()
    print("joint         x (flex)     s (side)     t (twist)   frames out of range")
    for j, v in r["R"].items():
        print("%-12s" % j + "".join(" %5d..%-5d" % (a, b) for a, b in v) + "  %d" % r["bad"].get(j, 0))
    print("total out of range:", sum(r["bad"].values()), "errors:", errs[:3])

asyncio.run(main())
