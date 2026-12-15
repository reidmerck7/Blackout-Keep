"""Enemy hitboxes (0.49.1, foe-strike.js). Serve the repo (python3 -m http.server 8000), then:
    python3 tools/review/foe_hits.py [types=WCT]
Every melee move of each type is played against a still officer standing at a ring of distances and angles off the
foe's facing. For each hit window it records what the OLD reach/arc cone said and whether the posed weapon volume
actually touched his body capsule. Prints per move: air hits (cone yes, blade no = the bug), blade-only hits, and the
farthest straight-ahead distance the blade connects at. Summary + oddities only."""
import asyncio, os, json, sys
from playwright.async_api import async_playwright

URL = os.environ.get("URL", "http://localhost:8000/index.html")
TYPES = sys.argv[1] if len(sys.argv) > 1 else "WCT"
JS = r"""
(TYPES) => {
  window.requestAnimationFrame = () => 0;
  localStorage.clear(); begin(); mode = 'play';
  injure = () => null; knockPlayer = () => {}; foeThrow = () => {};
  const dt = 1 / 60, out = {};
  const D = [0.8, 1.0, 1.2, 1.4, 1.6, 1.8, 2.0, 2.2, 2.4, 2.6, 2.8, 3.0, 3.2, 3.6], A = [0, 35, 70];
  for (const type of TYPES) {
    const free = (x) => { const q = x.home.clone(); zoneBlock(q, vec(Math.sin(x.homeYaw) * 3.5, 0, Math.cos(x.homeYaw) * 3.5)); return flatDist(q, x.home); };
    const e = FOES.filter((x) => x.type === type && x.f).sort((a, b) => free(b) - free(a))[0];
    if (!e) { out[type] = 'no body'; continue; }
    e.active = true;
    const res = (out[type] = {});
    for (const k of e.D.moves) {
      const M = FOE_MOVES[k];
      if (!M || !M.hits.length) continue;
      const row = (res[k] = { range: M.range.join('-'), air: [], bladeOnly: [], reach: 0, by: foeStrikeBy(e, M).join('+'), cases: 0, both: 0 });
      for (const d of D) for (const a of A) {
        for (const sgn of a ? [1, -1] : [1]) {
          e.p.copy(e.home); e.yaw = e.homeYaw; e.state = 'fight'; e.move = null; e.strike = e.strikePrev = null;
          const y = e.yaw + (sgn * a * Math.PI) / 180;
          player.set(e.p.x + Math.sin(y) * d, e.p.y, e.p.z + Math.cos(y) * d);
          roll = 0; hurt = 0;
          foeStartMove(e, k, { hold: M.hold ? 0.4 : 0 });
          let cone = 0, blade = 0, guard = 0;
          while (e.move && e.move.k === k && guard++ < 600) {
            const t0 = e.move.t;
            foeAttackUpdate(e, dt);
            clock += dt;
            if (!e.move || e.move.k !== k) break;
            foePose(e, dt); foeStrikeCapture(e);
            const t = e.move.t;
            for (const [h0, h1, , , reach, arc] of M.hits) {
              if (t < h0 || t0 > h1) continue;
              const dd = flatDist(e.p, player), dy = Math.abs(player.y - e.p.y);
              if (dy < 1.4 && dd < reach + FOE.playerR * 0.5 && Math.cos(direction(e.p, player) - e.yaw) > arc) cone = 1;
              if (foeStrikeContact(e)) blade = 1;
            }
          }
          row.cases++;
          const tag = d + '@' + sgn * a;
          if (cone && !blade) row.air.push(tag);
          if (blade && !cone) row.bladeOnly.push(tag);
          if (cone && blade) row.both++;
          if (blade && a === 0) row.reach = Math.max(row.reach, d);
        }
      }
    }
  }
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
        await pg.wait_for_function("() => FOES.some((e) => e.f)", timeout=60000)
        r = await pg.evaluate(JS, TYPES)
        await b.close()
    tot_air = tot = 0
    for t, moves in r.items():
        if isinstance(moves, str):
            print(t, moves)
            continue
        for k, m in moves.items():
            tot_air += len(m["air"])
            tot += m["cases"]
            print(f"{t} {k:9s} by {m['by']:16s} reach {m['reach']:.1f} m (range {m['range']})  both {m['both']:2d}  air {len(m['air']):2d} {' '.join(m['air'][:6])}  blade-only {len(m['bladeOnly']):2d} {' '.join(m['bladeOnly'][:4])}")
    print(f"air hits (old cone hit, blade missed): {tot_air} of {tot} cases")
    for e in errs[:5]:
        print("PAGE ERROR", e)


asyncio.run(main())
