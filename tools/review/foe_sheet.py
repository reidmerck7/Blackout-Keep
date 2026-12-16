"""One contact sheet of a zone foe's moves or reactions, from a fixed side camera (0.51.0).
usage: python3 tools/review/foe_sheet.py OUT.png [react|moves|walk] [foe id=W5d]
  env (moves): MOVES=a,b  AT=0.1,0.2,... (fractions of dur)  CAM=front|back|threeq  UP=1.2
react: flinch front/rear, stumble, heavy, guard break, knockdown, death (4 frames each).
moves: each of the foe's attacks at 5 points. walk: approach, strafe left/right, backpedal (the ER strafe set).
A flat fill light is added so the pose reads; the room's own light is not judged here."""
import asyncio, os, sys, json
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw

OUT = sys.argv[1]
WHAT = sys.argv[2] if len(sys.argv) > 2 else "react"
FID = sys.argv[3] if len(sys.argv) > 3 else "W5d"
W, H = 260, 300

SETUP = """(fid) => { window.requestAnimationFrame = () => 0; localStorage.clear(); begin(); reset(); mode = 'play';
  el('hud').hidden = true; el('hint').style.display = 'none';
  const e = FOES.find((x) => x.id === fid); if (e.door) zoneOpenSaved(e.door);
  window.__e = e;
  player.set(e.p.x + Math.sin(e.yaw) * 2.2, e.p.y, e.p.z + Math.cos(e.yaw) * 2.2); ZONE.fallV = 0;
  const fill = new THREE.HemisphereLight(0xdde4ff, 0x40342c, 2.2); scene.add(fill);
  window.__step = (n) => { for (let i = 0; i < n; i++) { hitStop = 0; hp = 1e9; update(1 / 60); foesPose(1 / 60); } };
  window.__shot = () => {
    const c = __e.p, y = __e.yaw + (window.__cam || Math.PI / 2), up = window.__camUp || 1.2;
    camera.position.set(c.x + Math.sin(y) * 3.6, c.y + up, c.z + Math.cos(y) * 3.6);
    camera.lookAt(c.x, c.y + 0.8, c.z); knight.rig.visible = false; renderer.render(scene, camera); knight.rig.visible = true; };
  window.__fresh = () => { const e = __e; foesReset(); e.state = 'fight'; e.cool = 99; e.lastSeen = 1e9; e.hp = 999;
    player.set(e.p.x + Math.sin(e.yaw) * 2.2, e.p.y, e.p.z + Math.cos(e.yaw) * 2.2); __step(20); e.cool = 99; };
  window.__strike = (move, heavy, ang, guard) => { const e = __e; const a = e.yaw + (ang || 0); if (!guard) e.guardUp = 0;
    player.set(e.p.x + Math.sin(a) * 1.6, e.p.y, e.p.z + Math.cos(a) * 1.6);
    attack = { time: 0.3, duration: 1, heavy: !!heavy, hit: false, combo: 1, move, origin: player.clone(), yaw: 0, step: 1 };
    foeStruck(e, OFFICER_MOVES[heavy ? (move === 'sprintHeavy' ? 'sprintHeavy' : 'heavy') : 'cut1']); attack = null; };
  return true; }"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 640, "height": 720})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(os.environ.get("URL", "http://localhost:8000/index.html"))
        await pg.wait_for_function("() => typeof begin === 'function' && !document.getElementById('begin').disabled", timeout=90000)
        await pg.evaluate(SETUP, FID)
        for _ in range(12):  # rooms stream in
            await pg.evaluate("() => __step(30)")
            await pg.wait_for_timeout(700)
        rows = []
        async def frame(label):
            await pg.evaluate("() => __shot()")
            await pg.locator("canvas").first.screenshot(path="/tmp/_f.png")
            im = Image.open("/tmp/_f.png").convert("RGB")
            w, h = im.size
            im = im.crop((w * 0.2, h * 0.08, w * 0.8, h * 0.92)).resize((W, H))
            ImageDraw.Draw(im).text((6, 6), label, fill=(255, 255, 0))
            return im
        if WHAT == "react":
            plans = [("flinch front", "cut1", False, 0, [0.04, 0.1, 0.2, 0.33]), ("flinch rear", "cut1", False, 3.14, [0.04, 0.1, 0.2, 0.33]),
                     ("stumble", "cut2", False, 0, [0.1, 0.35, 0.6, 0.85]), ("heavy", "heavy", True, 0, [0.1, 0.5, 0.95, 1.4]),
                     ("guard break", "heavy", True, 0, [0.12, 0.5, 1.4, 1.9]), ("knockdown", "sprintHeavy", True, 0, [0.3, 0.8, 1.7, 2.3]),
                     ("death", "cut1", False, 0, [0.15, 0.35, 0.6, 1.2])]
            if os.environ.get("ONLY"): plans = [x for x in plans if x[0] in os.environ["ONLY"].split(",")]
            for label, move, heavy, ang, times in plans:
                await pg.evaluate("() => __fresh()")
                if label == "stumble":
                    await pg.evaluate("() => { __strike('cut1', false, 0); __step(12); }")
                if label == "guard break":
                    await pg.evaluate("() => { __e.guardUp = 1; __e.D.shield = 1; }")
                if label == "death":
                    await pg.evaluate("() => { __e.hp = 1; }")
                await pg.evaluate("([m, h, a, g]) => __strike(m, h, a, g)", [move, heavy, ang, label == "guard break"])
                if label == "guard break":
                    await pg.evaluate("() => { __e.D.shield = 0.55; }")
                t, row = 0, []
                for tt in times:
                    n = max(0, round((tt - t) * 60))
                    await pg.evaluate("(n) => __step(n)", n)
                    t += n / 60
                    row.append(await frame("%s %.2f" % (label, tt)))
                rows.append(row)
        elif WHAT == "walk":
            for label, ang in [("approach", 0), ("strafe L", 1.57), ("strafe R", -1.57), ("backpedal", 3.14)]:
                await pg.evaluate("() => __fresh()")
                row = []
                for k in range(4):
                    await pg.evaluate("""(ang) => { const e = __e; for (let i = 0; i < 9; i++) { const y = e.yaw + ang;
                        e.p.x += Math.sin(y) * 1.2 / 60; e.p.z += Math.cos(y) * 1.2 / 60; e.state = 'fight'; e.cool = 99;
                        player.set(e.p.x + Math.sin(e.yaw) * 3, e.p.y, e.p.z + Math.cos(e.yaw) * 3); __step(1); } }""", ang)
                    row.append(await frame("%s %d" % (label, k)))
                rows.append(row)
        else:
            moves = await pg.evaluate("() => __e.D.moves.filter((k) => FOE_MOVES[k].hits.length || FOE_MOVES[k].throws)")
            if os.environ.get("MOVES"): moves = os.environ["MOVES"].split(",")
            # CAM=front|back|threeq (0.53.1): the side view hides a flat arc; UP raises the camera.
            await pg.evaluate("([a, u]) => { window.__cam = a; window.__camUp = u; }", [{"front": 0.3, "back": 2.8, "threeq": 0.8}.get(os.environ.get("CAM", ""), 1.5708), float(os.environ.get("UP", "1.2"))])
            fr = [float(x) for x in os.environ["AT"].split(",")] if os.environ.get("AT") else [0.2, 0.4, 0.55, 0.7, 0.9]
            for k in moves[:7]:
                await pg.evaluate("() => __fresh()")
                dur = await pg.evaluate("(k) => { foeStartMove(__e, k); return FOE_MOVES[k].dur; }", k)
                t, row = 0, []
                for u in fr:
                    n = max(0, round((u * dur - t) * 60))
                    await pg.evaluate("(n) => { for (let i = 0; i < n; i++) { if (__e.state !== 'attack') break; __step(1); } }", n)
                    t += n / 60
                    row.append(await frame("%s %.2f" % (k, u * dur)))
                rows.append(row)
        await b.close()
    cols = max(len(r) for r in rows)
    sheet = Image.new("RGB", (cols * W, len(rows) * H), (20, 20, 20))
    for j, r in enumerate(rows):
        for i, im in enumerate(r):
            sheet.paste(im, (i * W, j * H))
    sheet.save(OUT)
    print("wrote", OUT, sheet.size, "errors:", errs[:3])

asyncio.run(main())
