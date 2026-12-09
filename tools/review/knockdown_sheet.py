"""Frame sheet: Iven's yoke-check tell (4 frames) and the officer's knockdown + get-up (6 frames), side view.
usage: python3 tools/review/knockdown_sheet.py OUT.png   (needs `python3 -m http.server 8000` in the repo)"""
import asyncio, os, sys
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
OUT = sys.argv[1]
SETUP = open(os.path.join(os.path.dirname(__file__), "attack_sheet.py")).read().split('SETUP = """')[1].split('"""')[0]
FAST = "() => { window.__fast = (dt) => { clock += dt; let left = dt; while (left > 1e-6) { const c = Math.min(1/120, left); update(c); pose(c); left -= c; } }; }"
SHOT = """(o) => { const c = o.who === 'iven' ? keeper : player, y = (o.who === 'iven' ? iven : knight).rig.rotation.y + Math.PI / 2;
  __cam = {p:[c.x + Math.sin(y) * 5.2, 1.4, c.z + Math.cos(y) * 5.2], t:[c.x, o.who === 'iven' ? 1.1 : 0.7, c.z]}; view(0); renderer.render(scene, camera); }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 480, "height": 480})
        await pg.goto("http://localhost:8000/index.html")
        await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=90000)
        await pg.wait_for_timeout(1000)
        await pg.evaluate(SETUP, "duel"); await pg.evaluate(FAST)
        await pg.evaluate("""() => { reset(true); phase = 'duel'; locked = true; mode = 'play'; hp = 100;
          player.set(-0.6, 0, -2.6); keeper.set(-0.6, 0, -4.6); knight.rig.rotation.y = Math.PI; iven.rig.rotation.y = 0;
          move = null; cooldown = 99; for (let i = 0; i < 20; i++) __fast(1/60); chooseMove('shoulder', { noChain: true, scale: 1 }); }""")
        shots, last = [], 0
        plan = [("iven", t) for t in [0.3, 0.6, 0.85, 1.05]]
        for who, t in plan:
            await pg.evaluate("(d) => __fast(d)", t - last); last = t
            await pg.evaluate(SHOT, {"who": who}); await pg.screenshot(path="/tmp/_kd.png")
            im = Image.open("/tmp/_kd.png").copy(); ImageDraw.Draw(im).text((6, 6), f"yoke {t:.2f}", fill=(255, 255, 0)); shots.append(im)
        await pg.evaluate("() => { while (!knockActive()) __fast(1/120); }")
        last = 0
        for t in [0.12, 0.3, 0.45, 0.9, 1.3, 1.5, 1.7, 1.9]:
            await pg.evaluate("(d) => __fast(d)", t - last); last = t
            await pg.evaluate(SHOT, {"who": "knight"}); await pg.screenshot(path="/tmp/_kd.png")
            im = Image.open("/tmp/_kd.png").copy(); ImageDraw.Draw(im).text((6, 6), f"down {t:.2f}", fill=(255, 255, 0)); shots.append(im)
        cols = 4; rows = (len(shots) + cols - 1) // cols
        sheet = Image.new("RGB", (480 * cols, 480 * rows))
        for i, im in enumerate(shots): sheet.paste(im, ((i % cols) * 480, (i // cols) * 480))
        sheet.save(OUT); await b.close()
asyncio.run(main())
