"""Officer flinch stills (medium and large blow from the front-left), sparks, and the hit flow checks.
usage: python3 tools/review/hit_check.py OUT.png"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
OUT = sys.argv[1]
SETUP = open(os.path.join(os.path.dirname(__file__), "attack_sheet.py")).read().split('SETUP = """')[1].split('"""')[0]
TIMES = [0.0, 0.06, 0.12, 0.22, 0.4]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 640, "height": 720})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=60000); await pg.wait_for_timeout(1500)
        await pg.evaluate(SETUP, "duel")
        # Flow checks: an attack is cancelled by a hit; input locks; hitstop is a freeze; sparks appear.
        res = await pg.evaluate("""() => {
          keeper.set(player.x - 0.6, 0, player.z - 2.2); move = null;
          window.keeperAI = () => {}; for (let i = 0; i < 30; i++) __step(1/60);
          swing(false); for (let i = 0; i < 6; i++) __step(1/60);
          const had = !!attack, p0 = player.clone();
          hitStop = 0; injure(10, 'sweep');
          const out = { hadAttack: had, attackAfter: !!attack, hurt, stop: hitStop, slow: hitSlow, locked: flinchLocked() };
          for (let i = 0; i < 40; i++) __step(1/60);
          out.pushed = +p0.distanceTo(player).toFixed(3); out.lockedLater = flinchLocked();
          return out; }""")
        print(json.dumps(res), errs, flush=True)
        shots = []
        for kind in ["sweep", "slam"]:
            await pg.evaluate("""(k) => { hurt = 0; hitStop = 0; for (let i = 0; i < 60; i++) __step(1/60);
              knight.rig.rotation.y = direction(player, keeper); injure(5, k); }""", kind)
            last = 0
            for t in TIMES:
                await pg.evaluate("(d) => { if (d > 0) __step(d); }", t - last); last = t
                await pg.evaluate("""() => { const y = knight.rig.rotation.y + 1.2; __cam = {p:[player.x+Math.sin(y)*3.4, 1.5, player.z+Math.cos(y)*3.4], t:[player.x, 1.05, player.z]}; view(0); renderer.render(scene, camera); }""")
                await pg.screenshot(path="/tmp/_hc.png", timeout=120000)
                im = Image.open("/tmp/_hc.png").copy().crop((120, 40, 520, 720)); ImageDraw.Draw(im).text((6, 6), f"{kind} {t:.2f}", fill=(255, 255, 255)); shots.append(im)
        # Sparks on a guarded cut.
        await pg.evaluate("""() => { hurt = 0; for (let i = 0; i < 60; i++) __step(1/60); const c = cutContact(); sparks(c.at, c.toward, 1); __step(0.05);
          __cam = {p:[c.at.x + 1.6, c.at.y + 0.3, c.at.z + 1.2], t:[c.at.x, c.at.y, c.at.z]}; view(0); renderer.render(scene, camera); }""")
        await pg.screenshot(path="/tmp/_hc.png", timeout=120000)
        im = Image.open("/tmp/_hc.png").copy().crop((120, 40, 520, 720)); ImageDraw.Draw(im).text((6, 6), "sparks 0.05", fill=(255, 255, 255)); shots.append(im)
        cols = 6; rows = (len(shots) + cols - 1) // cols
        sheet = Image.new("RGB", (400 * cols, 680 * rows))
        for i, im in enumerate(shots): sheet.paste(im, ((i % cols) * 400, (i // cols) * 680))
        sheet.save(OUT); await b.close()
        print(json.dumps(res), "errors:", errs)
asyncio.run(main())
