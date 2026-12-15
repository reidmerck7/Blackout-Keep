"""Zone 1 art check (0.48.0). Serve the repo (python3 -m http.server 8000), then:
    python3 tools/review/zone_art.py [shots_dir] [names]
Loads the game, walks the player to fixed points in each room, waits for the baked rooms to stream in and prints,
per point: which rooms have art, draws and triangles of the frame, render ms (SwiftShader: compare builds, not
absolute), and page errors. With shots_dir, saves one screenshot per point (for the helper review / Reid)."""
import asyncio, os, sys
from playwright.async_api import async_playwright
URL = os.environ.get("URL", "http://localhost:8000/index.html")
# name: plan X, Y, Z, camera yaw (deg, 0 = looking east/+X, 90 = north/-Y)
POINTS = {
    "r1": (8, 113, 6.84, 180), "r2": (-20, 96, 6.84, 180), "r2w": (-50, 100, 6.84, 0), "r3": (-12, 80, 6.84, 90),
    "spiral": (-12, 73, 6.84, 90), "r3m": (-14, 82, -6.84, 0), "r4": (-38, 60, -6.84, 90), "r5": (8, 50, -6.84, 0),
    "r6": (40, 82, -13.68, 90), "r7": (52, 36, -13.68, 180), "r8": (0, 34, -6.84, 90), "r9": (-20, 20, -6.84, 0),
}
SETUP = """async () => { try { begin(); } catch (e) {} el('hud').hidden = true; el('hint').style.display = 'none'; mode = 'play';
  for (const [id, , , , , , , , type] of ZONE1.openings) if (type !== 'sealed') ZONE.open.add(id); }"""
GO = """async ([X, Y, Z, yaw]) => {
  player.set(X, Z + ZONE.oz, Y + ZONE.oy); player.y = floorHeight(player.z, player.x, Z + ZONE.oz + 0.3); ZONE.fallV = 0;
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
  const dt = 1 / 60, step = () => { update(dt); conduct(); pose(dt); view(dt); };
  for (let i = 0; i < 4; i++) step();
  const t0 = performance.now();
  while (performance.now() - t0 < 25000) { await new Promise(r => setTimeout(r, 200)); const want = [ZONE.room, ...(zoneLinks[ZONE.room] || [])].filter(r => r >= 1 && r <= 9);
    if (want.every(r => ZONE_ART.rooms[r] || !window.assetPaths['zone1-r' + r + '.glb'])) break; }
  const a = (yaw * Math.PI) / 180, dir = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
  for (let i = 0; i < 30; i++) step();
  camera.position.set(player.x - dir.x * 3.4, player.y + 2.0, player.z - dir.z * 3.4);
  camera.lookAt(player.x + dir.x * 6, player.y + 1.2, player.z + dir.z * 6); camera.updateMatrixWorld(true);
  const gl = renderer.getContext(), px = new Uint8Array(4), sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  renderer.info.autoReset = false; renderer.info.reset(); renderFrame(); sync();
  const draws = renderer.info.render.calls, tris = renderer.info.render.triangles; renderer.info.autoReset = true;
  let ms = 0; for (let i = 0; i < 4; i++) { const s = performance.now(); renderFrame(); sync(); ms += performance.now() - s; }
  return { room: ZONE.room, art: Object.keys(ZONE_ART.rooms).join(''), draws, tris, ms: +(ms / 4).toFixed(0) }; }"""
async def main():
    shots = sys.argv[1] if len(sys.argv) > 1 else None
    names = sys.argv[2].split(",") if len(sys.argv) > 2 else list(POINTS)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        await pg.goto(URL)
        await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel", timeout=120000)
        await pg.evaluate(SETUP)
        for n in names:
            r = await pg.evaluate(GO, list(POINTS[n]))
            print(f"{n:7s} room {r['room']} art [{r['art']}] draws {r['draws']} tris {r['tris']} render {r['ms']} ms")
            if shots:
                os.makedirs(shots, exist_ok=True); await pg.screenshot(path=os.path.join(shots, n + ".png"), timeout=120000)
        print("errors:", len(errs), errs[:5])
        await b.close()
asyncio.run(main())
