"""Enemy motion numbers for any type (0.55.2; generalised from gaoler_motion.py, the Gaoler method, HANDOFF).
usage: TYPE=W|T|G python3 tools/review/foe_motion.py [moves=all that type's attacks]
For W and T the "hook" columns are the weapon (sword, or the right hand when nothing is held).
Per move, 60 Hz: twist = most the chest turns from his feet (deg); hand = peak right-hand speed (m/s) and snap; pops = one-frame jumps of hand or hook (a pose snapping)
(peak / mean while moving; floaty moves are near 2); hook = peak hook speed; lead = how long the chest's turn
speed peaks before the hook's (s, > 0 means the body throws it); armsOut = mean distance of each elbow from the
trunk axis (m; glued is under ~0.25); strike = peak speed of what hits (fist, or the hook when thrown) in
the hit windows (m/s)."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

MOVES = sys.argv[1].split(",") if len(sys.argv) > 1 else None
TYPE = os.environ.get("TYPE", "W")
JS = """([moves, type]) => { window.requestAnimationFrame = () => 0; localStorage.clear(); begin(); reset(); mode = 'play';
  const e = type === 'G' ? FOES.find((x) => x.id === 'G8') : FOES.filter((x) => x.type === type && x.f)[0]; e.active = true; injure = () => null; const out = {};
  const step = () => { hitStop = 0; hp = 1e9; update(1 / 60); foesPose(1 / 60); };
  for (let i = 0; i < 300; i++) step();
  const list = moves || e.D.moves.filter((k) => FOE_MOVES[k].hits.length);
  const V = THREE.Vector3, yawOf = (o) => { const d = new V(1, 0, 0).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion())); return Math.atan2(-d.z, d.x); };
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  for (const k of list) {
    foesReset(); e.state = 'fight'; e.cool = 99; e.lastSeen = 1e9; e.hp = 999;
    player.set(e.p.x + Math.sin(e.yaw) * 2.4, e.p.y, e.p.z + Math.cos(e.yaw) * 2.4);
    for (let i = 0; i < 20; i++) step(); e.cool = 99;
    foeStartMove(e, k); const c = e.f.ctrl, rows = [], m0 = e.move;
    for (let i = 0; i < 600 && e.state === 'attack' && e.move === m0; i++) {
      step(); const ry = e.f.rig.rotation.y;
      const h = c.handR.getWorldPosition(new V()), hk = (e.f.foeHook || e.f.foeSword || c.handR).getWorldPosition(new V()), ch = c.chest.getWorldPosition(new V()), hp0 = c.hips.getWorldPosition(new V());
      const el = (n) => { const p = c[n].getWorldPosition(new V()); return Math.hypot(p.x - ch.x, p.z - ch.z); };
      if (e.move !== m0) break;
      rows.push([e.move.t, wrap(yawOf(c.chest) - ry), h, hk, el('forearmL'), el('forearmR')]);
    }
    let twist = 0, hs = [], ks = [], cs = [], arm = [0, 0];
    for (let i = 1; i < rows.length; i++) { const a = rows[i - 1], b = rows[i];
      twist = Math.max(twist, Math.abs(b[1])); hs.push(b[2].distanceTo(a[2]) * 60); ks.push(b[3].distanceTo(a[3]) * 60); cs.push(Math.abs(wrap(b[1] - a[1])) * 60);
      arm[0] += b[4] / rows.length; arm[1] += b[5] / rows.length; }
    const pk = (s) => s.reduce((m, v, i) => (v > s[m] ? i : m), 0), mv = hs.filter((v) => v > 0.3);
    const hmax = Math.max(...hs), mean = mv.reduce((a, b) => a + b, 0) / Math.max(1, mv.length);
    out[k] = { dur: FOE_MOVES[k].dur, twist: Math.round(twist * 57.3), hand: +hmax.toFixed(1), snap: +(hmax / Math.max(0.01, mean)).toFixed(1),
      hook: +Math.max(...ks).toFixed(1), lead: +((pk(ks) - pk(cs)) / 60).toFixed(2), tHook: +rows[pk(ks) + 1][0].toFixed(2), strike: +Math.max(0, ...rows.slice(1).map((r, i) => FOE_MOVES[k].hits.some((h) => r[0] >= h[0] - 0.15 && r[0] <= h[1]) ? (FOE_MOVES[k].hook && FOE_MOVES[k].hook !== 'hand' ? ks[i] : hs[i]) : 0)).toFixed(1), tHand: +rows[pk(hs) + 1][0].toFixed(2), jumps: ks.filter((v, i) => v > 25 && (ks[i - 1] || 0) < 12).length + hs.filter((v, i) => v > 12 && (hs[i - 1] || 0) < 5).length, armsOut: [+arm[0].toFixed(2), +arm[1].toFixed(2)] };
  }
  return out; }"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 320, "height": 240})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(os.environ.get("URL", "http://localhost:8000/index.html"))
        await pg.wait_for_function("() => typeof begin === 'function' && !document.getElementById('begin').disabled", timeout=90000)
        r = await pg.evaluate(JS, [MOVES, TYPE])
        await b.close()
    print("move     dur  twist  hand  snap  hook  lead  armsOut L/R   peaks at (hand, hook)  pops  strike")
    for k, v in r.items():
        print("%-8s %4.1f %5d° %5.1f %5.1f %5.1f %5.2f  %s" % (k, v["dur"], v["twist"], v["hand"], v["snap"], v["hook"], v["lead"], v["armsOut"]) + "   %.2f %.2f  %d   %.1f" % (v["tHand"], v["tHook"], v["jumps"], v["strike"]))
    print("errors:", errs[:3])

asyncio.run(main())
