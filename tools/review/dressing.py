"""Chapel set dressing (0.33.0): placement rules, cost, and the breakable bits, as numbers.
Run `python3 -m http.server 8000` first. usage: python3 tools/review/dressing.py [OUT.png [view]]
view: one of the named camera views below (default 'knight'); OUT.png is one frame for the final look."""
import asyncio, sys, os
from playwright.async_api import async_playwright

VIEWS = {  # camera position, look-at (game space)
    'knight': ([-8.8, 1.7, -7.6], [-12.9, 0.6, -8.6]),
    'pilgrim': ([8.7, 1.7, -7.8], [12.9, 0.6, -8.8]),
    'altar': ([0.0, 2.0, -10.5], [0.0, 1.4, -18.0]),
    'wide': ([0.0, 2.0, 4.0], [0.0, 4.0, -14.0]),
    'east': ([-6.0, 2.0, -5.6], [13.0, 4.0, -5.6]),
}
SETUP = """async () => { window.requestAnimationFrame = () => 0; try { begin(); } catch (e) {}
  el('hud').hidden = true; el('hint').style.display = 'none'; mode = 'play'; phase = 'duel'; window.keeperAI = () => {};
  await Promise.all(Object.values(heroPropFiles)); await new Promise(r => setTimeout(r, 50)); }"""
CHECK = """() => {
  const D = DRESSING, mine = breakables.filter(b => b.g && D.groups.includes(b.g));
  // placement: nothing above 4 cm inside the clear fight floor (r < 10 m) or the entrance lane
  const bad = [], v = new THREE.Vector3(); let tris = 0, meshes = 0;
  for (const g of D.groups) g.traverse(o => { if (!o.isMesh) return; meshes++; const a = o.geometry.attributes.position, ix = o.geometry.index;
    tris += (ix ? ix.count : a.count) / 3; o.updateMatrixWorld(true);
    for (let i = 0; i < a.count; i += 3) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld);
      const r = Math.hypot(v.x - RING.x, v.z - RING.z), lane = Math.abs(v.x - RING.x) < RING.portal - 0.3 && v.z > RING.z + 9;
      const tall = v.y > 0.04 && v.y < 3.0 && Math.hypot(v.x + 3, v.z + 8.65) > 1.4; // under Iven's bench is fine
      if (tall && (r < 10 || lane)) { bad.push([o.material.name, v.x.toFixed(2), v.y.toFixed(2), v.z.toFixed(2)]); break; } } });
  return { groups: D.groups.length, meshes, tris: Math.round(tris), breakables: mine.length,
    nodes: [...new Set(mine.map(b => b.node))].join(' '), shards: [...new Set(mine.map(b => b.node + ':' + b.template.length))].join(' '),
    blockedInFloor: bad.slice(0, 6), blockedCount: bad.length };
}"""
COST = """(q) => { torchQuality(q); const gl = renderer.getContext(), px = new Uint8Array(4);
  const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const dt = 1 / 60, step = () => { update(dt); conduct(); pose(dt); view(dt); };
  const run = (n) => { let t = 0; for (let i = 0; i < n; i++) { step(); sync(); const a = performance.now(); renderFrame(); sync(); t += performance.now() - a; } return +(t / n).toFixed(1); };
  const counts = () => { renderer.info.autoReset = false; renderer.info.reset(); renderFrame(); sync(); const r = [renderer.info.render.calls, renderer.info.render.triangles]; renderer.info.autoReset = true; return r; };
  const vis = (on) => DRESSING.groups.forEach(g => g.visible = on);
  const out = {}; for (const on of [false, true]) { vis(on); run(3); const [c, t] = counts(); out[on ? 'with' : 'without'] = { draws: c, tris: t, ms: run(8) }; }
  vis(true); return out; }"""
BREAK = """() => { const mine = breakables.filter(b => DRESSING.groups.includes(b.g)); const res = [];
  for (const b of mine) { const g = b.g.position; blastBreaks(g.clone().add(vec(0.3, 0, 0.3)), 0, 1.5); }
  for (let i = 0; i < 360; i++) updateBreakables(1 / 60);
  for (const b of mine) { const pts = []; for (const m of b.merged) { const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i += 5) pts.push([a.getX(i), a.getY(i), a.getZ(i)]); }
    const ys = pts.map(p => p[1]); res.push([b.node, b.broken, b.pieces.length, b.merged.length, pts.length ? Math.min(...ys).toFixed(3) : 'none', b.circles.filter(c => obstacles.includes(c)).length]); }
  return res; }"""
async def main():
    out = sys.argv[1] if len(sys.argv) > 1 else None
    view = sys.argv[2] if len(sys.argv) > 2 else 'knight'
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 800})
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("http://localhost:8000/index.html")
        await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel && breakables.every(b => b.template)", timeout=120000)
        await pg.evaluate(SETUP)
        c = await pg.evaluate(CHECK)
        print(f"placed groups {c['groups']} meshes {c['meshes']} tris {c['tris']} | breakables {c['breakables']} ({c['shards']})")
        print("tall pieces inside the fight floor / entrance lane:", c['blockedCount'], c['blockedInFloor'] or "")
        if out:
            cam, at = VIEWS[view]
            await pg.evaluate("""([cam, at]) => { player.set(0, 0, -40); keeper.set(0, 0, -45); torchQuality('balanced'); for (let i = 0; i < 3; i++) { update(1/60); conduct(); pose(1/60); view(1/60); }
              camera.position.set(...cam); camera.lookAt(...at); camera.updateMatrixWorld(true); renderFrame(); }""", [cam, at])
            await pg.screenshot(path=out, timeout=120000)
            print("frame:", out)
        else:
            await pg.evaluate("() => { reset(true); mode = 'play'; phase = 'duel'; }")
            for q in ('balanced', 'high'):
                r = await pg.evaluate(COST, q)
                w, o = r['with'], r['without']
                print(f"{q:9s} draws {o['draws']} -> {w['draws']} (+{w['draws'] - o['draws']}), tris {o['tris']} -> {w['tris']} (+{w['tris'] - o['tris']}), render ms {o['ms']} -> {w['ms']} (SwiftShader)")
            for row in await pg.evaluate(BREAK):
                node, broken, flying, merged, miny, left = row
                ok = broken and flying == 0 and left == 0 and miny != 'none' and float(miny) > -0.03
                print(f"  {node:6s} broken {broken} flying {flying} merged {merged} min y {miny} obstacles left {left}{'' if ok else '  <-- FAIL'}")
            r = await pg.evaluate("() => { reset(); return breakables.every(b => !b.broken && b.g.visible); }")
            print("after reset all whole:", r)
        print("page errors:", errs[:3] if errs else "none")
        await b.close()
asyncio.run(main())
