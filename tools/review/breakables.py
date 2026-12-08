"""Breakable props (0.29.0): breaks every breakable by each trigger and prints numbers.
Run `python3 -m http.server 8000` first. usage: python3 tools/review/breakables.py [OUT.png]
OUT.png: one frame of a broken pew from close by (for the final look)."""
import asyncio, sys, json
from playwright.async_api import async_playwright

SETUP = """async () => { window.requestAnimationFrame = () => 0; try { begin(); } catch (e) {}
  el('hud').hidden = true; el('hint').style.display = 'none'; mode = 'play'; phase = 'duel';
  window.keeperAI = () => {};
  await Promise.all(Object.values(heroPropFiles)); await new Promise(r => setTimeout(r, 50));
  window.__step = (s) => { const t = []; for (let i = 0; i < Math.round(s * 60); i++) { const a = performance.now(); updateBreakables(1/60); t.push(performance.now() - a); } return t; };
  window.__state = (b) => { const ps = b.pieces.map(p => p.o.position), ms = b.merged;
    const pts = []; for (const m of ms) { const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i += 9) pts.push([a.getX(i), a.getY(i), a.getZ(i)]); }
    const out = pts.filter(([x, y, z]) => Math.hypot(x - RING.x, z - RING.z) > RING.wall + 0.05 && z < RING.z + RING.wall).length;
    const nan = pts.some(p => p.some(Number.isNaN));
    const ys = pts.map(p => p[1] - floorHeight(p[2]));
    return { node: b.node, broken: b.broken, flying: ps.length, merged: ms.length, obstaclesLeft: b.circles.filter(c => obstacles.includes(c)).length,
      out, nan, minY: Math.min(...ys).toFixed(3), maxY: Math.max(...ys).toFixed(2), spread: (Math.max(...pts.map(p => Math.hypot(p[0] - b.g.position.x, p[2] - b.g.position.z)))).toFixed(2) }; };
}"""

async def main():
    out = sys.argv[1] if len(sys.argv) > 1 else None
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 960, "height": 600})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("http://localhost:8000/index.html")
        await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel && breakables.every(b => b.template)", timeout=120000)
        await pg.evaluate(SETUP)
        if errs: print("page errors at load:", errs[:3])
        info = await pg.evaluate("""() => { const a = performance.now(); buildBreakTemplate(scene.getObjectByName('debris') || breakables[7].g.children[0]); const ms = performance.now() - a;
          return { obstacles: obstacles.length, ms: ms.toFixed(1), props: breakables.map(b => `${b.node}:${b.template.length}`).join(' ') }; }""")
        print("pieces per prop:", info["props"], "| obstacles", info["obstacles"], "| template build (debris)", info["ms"], "ms")
        res = []
        # 1 the officer walks into pew 0; 2 a sword swing at pew 1; 3 Iven walks into the broken pew;
        # 4 the clapper on pew 2; 5 the skyfall wave on pew 3, the candle stands and the debris.
        cases = {
          "officer body": """() => { const b = breakables[0], c = b.circles[0]; player.set(c[0] + 1.2, 0, c[1]); for (let i = 0; i < 40 && !b.broken; i++) blockMove(player, vec(-0.05, 0, 0)); return 0; }""",
          "sword swing": """() => { const b = breakables[1], c = b.circles[0]; player.set(c[0] + 1.6, 0, c[1]); knight.rig.rotation.y = Math.atan2(c[0] - player.x, c[1] - player.z);
             attack = null; roll = 0; stamina = 100; swing(false); for (let i = 0; i < 60 && !b.broken; i++) { hp = 100; update(1/60); } return attack ? attack.time.toFixed(2) : -1; }""",
          "iven body": """() => { const b = breakables[4], c = b.circles[0]; keeper.set(c[0] + 1.5, 0, c[1]); for (let i = 0; i < 60 && !b.broken; i++) blockMove(keeper, vec(-0.05, 0, 0), false); return 0; }""",
          "clapper": """() => { const b = breakables[2], c = b.circles[0]; keeper.set(c[0] + 2, 0, c[1]); clapperBreaks(vec(c[0] + 0.4, 0.5, c[1])); return 0; }""",
          "skyfall": """() => { for (const i of [3, 5, 6, 7]) { const g = breakables[i].g.position; blastBreaks(g.clone().add(vec(0.5, 0, 0.5)), 0, 2.2); } return 0; }""",
        }
        idx = {"officer body": [0], "sword swing": [1], "iven body": [4], "clapper": [2], "skyfall": [3, 5, 6, 7]}
        for name, js in cases.items():
            await pg.evaluate(js)
            t = await pg.evaluate("__step(6)")
            for i in idx[name]:
                s = await pg.evaluate(f"__state(breakables[{i}])")
                res.append((name, s))
            print(f"{name:13s} step ms: mean {sum(t)/len(t):.3f} max {max(t):.2f}")
        for name, s in res:
            flag = "" if s["broken"] and s["flying"] == 0 and s["obstaclesLeft"] == 0 and s["out"] == 0 and not s["nan"] and float(s["minY"]) > -0.02 else "  <-- FAIL"
            print(f"  {name:13s} {s['node']:12s} broken {s['broken']} merged meshes {s['merged']} flying {s['flying']} obstacles left {s['obstaclesLeft']} outside ring {s['out']} y {s['minY']}..{s['maxY']} spread {s['spread']} m{flag}")
        if out:
            await pg.evaluate("""() => { const g = breakables[0].g.position, c = vec(RING.x - g.x, 0, RING.z - g.z).normalize();
              player.set(g.x + c.x * 6, 0, g.z + c.z * 6); keeper.set(0, 0, -40); view(0);
              camera.position.set(g.x + c.x * 3.2, 1.9, g.z + c.z * 3.2); camera.lookAt(g.x, 0.2, g.z); camera.updateMatrixWorld(true);
              renderer.render(scene, camera); }""")
            await pg.screenshot(path=out, timeout=120000)
        r = await pg.evaluate("() => { reset(); return { obstacles: obstacles.length, whole: breakables.every(b => !b.broken && b.g.visible && !b.merged.length) }; }")
        print("after reset:", r, "(obstacles should equal the start)")
        print("page errors:", errs[:3] if errs else "none")
        await b.close()

asyncio.run(main())
