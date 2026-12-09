"""Contact sheets of Iven on his rigged model. Serve the repo on :8000 first.
usage: python3 tools/review/iven_sheet.py OUTPREFIX SCENARIO [camera yaw]
  SCENARIO: seat | ready | walk | sweep | cast | slam | slamstuck | shoulder | hook | upswing | whirl | chainspin | leap | skyfall | punish
Writes OUTPREFIX.png (frames across the move) and prints the clapper's flight height and
whether each frame's officer was hit."""
import asyncio, os, sys
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
OUT, SC = sys.argv[1], sys.argv[2]
ANG = float(sys.argv[3]) if len(sys.argv) > 3 else 1.2
SETUP = """
(sc) => {
  window.requestAnimationFrame = () => 0;
  try { begin(); } catch (e) {}
  el('hud').hidden = true; el('hint').style.display = 'none';
  mode = 'play';
  if (sc !== 'seat') { phase = 'duel'; locked = true; keeper.set(-1.0, 0, -4.6); player.set(-0.6, 0, -1.6); }
  if (sc === 'walk') player.set(1.2, 0, 1.5);
  if (sc === 'leap') player.set(-0.6, 0, 1.2);
  if (sc === 'upswing') player.set(-0.9, 0, -2.8);
  if (sc === 'skyfall') { keeper.set(RING.x, 0, RING.z + 5); player.set(RING.x + 0.5, 0, RING.z - 4); }
  hp = 1e9;
  window.__cam = null;
  window.view = function () { if (__cam) { setLens(30); camera.position.set(...__cam.p); camera.lookAt(...__cam.t); } };
  window.__step = (dt) => { clock += dt; let left = dt; while (left > 1e-6) { const c = Math.min(1/60, left); cooldown = 99; hurt = 0; update(c); pose(c); left -= c; } view(dt); renderer.render(scene, camera); };
  for (let i = 0; i < 40; i++) __step(1/60);
  window.__force = (type) => { const k = type === 'slamstuck' ? 'slam' : type;
    move = { ...moves[k], type: k, t: 0, aim: direction(keeper, player), target: player.clone(), hits: new Set(), grate: false };
    if (k === 'skyfall') { move = null; chooseMove('skyfall', { noChain: true, scale: 1 }); move.active = 1.25; move.airHold.len = 0.2; move.sky.hang = 0.55; }
    if (k === 'punish') { move = null; punishReset(); punishStart(); }
    if (type === 'slamstuck') { grate.set(keeper.x, 0, keeper.z + 1.9); } };
}
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 560, "height": 600}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(os.environ.get("URL", "http://localhost:8000/index.html")); await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=60000); await pg.wait_for_timeout(1500)
        await pg.evaluate(SETUP, SC)
        if SC in ("sweep", "cast", "slam", "slamstuck", "shoulder", "hook", "upswing", "whirl", "chainspin", "leap", "skyfall", "punish"):
            await pg.evaluate(f"__force('{SC}')")
        total = {"seat": 1.5, "ready": 1.5, "walk": 2.0, "sweep": 2.7, "cast": 3.2, "slam": 2.9, "slamstuck": 5.2, "shoulder": 1.8, "hook": 2.3, "upswing": 2.0, "whirl": 3.5, "chainspin": 4.1, "leap": 2.6, "skyfall": 3.9, "punish": 2.0}[SC]
        n = 16 if total < 3 else 20
        dt = total / n
        shots = []
        for i in range(n):
            await pg.evaluate(f"__step({dt})")
            d = await pg.evaluate(f"""(() => {{ const k = keeper, SP = {1 if SC == "chainspin" else 0}, y = (SP && move ? move.aim : iven.rig.rotation.y) + {ANG}, R = SP ? 7.5 : 5.4;
              const A = ivenAir || 0; __cam = {{p:[k.x + Math.sin(y)*R, (SP ? 4.2 : 1.7) + 0.8 * A, k.z + Math.cos(y)*R], t:[k.x + Math.sin(iven.rig.rotation.y)*0.6, 1.0 + A, k.z + Math.cos(iven.rig.rotation.y)*0.6]}};
              view(0); renderer.render(scene, camera);
              return {{ t: move ? move.t : -1, type: move ? move.type : "-", d: flatDist(keeper, player), tipD: flatDist(clapperState.tip, player), tipY: clapperState.tip.y, hits: move ? [...move.hits].join(',') : '', hp }}; }})()""")
            await pg.locator("canvas").first.screenshot(path="/tmp/_iv.png")
            im = Image.open("/tmp/_iv.png").copy().crop((60, 0, 500, 600)).resize((220, 300))
            ImageDraw.Draw(im).text((4, 4), f"{d['type']} {d['t']:.2f}", fill=(255, 255, 0))
            shots.append(im)
            print(f"{d['type']:8s} t={d['t']:.2f} d={d.get('d',0):.2f} tipD={d.get('tipD',0):.2f} tipY={d['tipY']:.2f} hits={d['hits']}")
        per = 8
        rows = (len(shots) + per - 1) // per
        sheet = Image.new("RGB", (220 * per, 300 * rows))
        for i, im in enumerate(shots): sheet.paste(im, ((i % per) * 220, (i // per) * 300))
        sheet.save(OUT + ".png")
        print("errors:", errs[:4])
        await b.close()
asyncio.run(main())
