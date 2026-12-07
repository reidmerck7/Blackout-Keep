"""Large stills of one attack at chosen times from a three-quarter front view.
usage: python3 tools/review/attack_frames.py OUT.png MOVE t1 t2 ...   (MOVE: cut1|cut2|cut3|heavy)
cut2/cut3 are reached by chaining from cut1; times are within the named move."""
import asyncio, os, sys
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
OUT, MOVE, TIMES = sys.argv[1], sys.argv[2], [float(x) for x in sys.argv[3:]]
ANG = float(os.environ.get("ANG", "0.7")); DIST = float(os.environ.get("DIST", "3.6")); TY = float(os.environ.get("TY", "1.05"))
SETUP = open(os.path.join(os.path.dirname(__file__), "attack_sheet.py")).read().split('SETUP = """')[1].split('"""')[0]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 640, "height": 720})
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=60000); await pg.wait_for_timeout(1500)
        await pg.evaluate(SETUP, "heavy" if MOVE == "heavy" else "combo")
        await pg.evaluate("""(m) => { window.__get = () => attack && attack.move === m;
          swing(m === 'heavy'); if (m !== 'cut1' && m !== 'heavy') { for (let i = 0; i < 12; i++) __step(1/60); swing(false); }
          if (m === 'cut3') { let n = 0; while (!(attack && attack.move === 'cut2') && n++ < 400) __step(1/120); for (let i = 0; i < 12; i++) __step(1/60); swing(false); }
          let n = 0; while (!__get() && n++ < 600) __step(1/120); }""", MOVE)
        shots = []
        for t in TIMES:
            await pg.evaluate("(t) => { let n = 0; while (attack && attack.time < t && n++ < 2000) __step(1/240); }", t)
            await pg.evaluate(f"""__cam={{p:[player.x+Math.sin(knight.rig.rotation.y+{ANG})*{DIST},{TY}+0.4,player.z+Math.cos(knight.rig.rotation.y+{ANG})*{DIST}],t:[player.x,{TY},player.z]}}; view(0); renderer.render(scene, camera);""")
            await pg.locator("canvas").first.screenshot(path="/tmp/_af.png")
            im = Image.open("/tmp/_af.png").copy().crop((120, 40, 520, 720)); ImageDraw.Draw(im).text((6, 6), f"{MOVE} {t:.2f}", fill=(255, 255, 255)); shots.append(im)
        sheet = Image.new("RGB", (400 * len(shots), 680))
        for i, im in enumerate(shots): sheet.paste(im, (i * 400, 0))
        sheet.save(OUT); await b.close()
asyncio.run(main())
