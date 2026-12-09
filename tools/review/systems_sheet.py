"""Systems slice render sheet (0.40.0): the officer sitting at the campfire (game view and a side view), the
level-up menu, a flask drink at the swallow (side and front, torch carried) and the dropped runes at the
chapel door. usage: python3 tools/review/systems_sheet.py OUT.png   (server on :8000)"""
import asyncio, os, sys, io
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw

SHOTS = [
    ("seated, game view", """() => { reset(); player.set(CAMPFIRE.x + 1.3, 0, CAMPFIRE.z - 0.6); player.y = floorHeight(player.z); interact(); }""", 2.2, None),
    ("seated, side", "() => {}", 0.3, ("seat", 0, 1.0, 2.2)),
    ("level up menu", "() => openLevelView()", 0.4, None),
    ("drink, front", """() => { el('rest').hidden = true; restAct = null; reset(); player.set(0, 0, 3); player.y = 0; knight.rig.rotation.y = Math.PI; drinkAct = { t: 0.75, healed: true }; mode = 'rest'; }""", 0.6, ("player", 1.2, 0.0, 2.0)),
    ("drink, side", "() => {}", 0.3, ("player", 2.0, 0, 0.3)),
    ("runes at the door", """() => { drinkAct = null; mode = 'play'; PROG.drop = { runes: 500, x: 0, z: 7.4 }; player.set(0.2, 0, 11.5); player.y = floorHeight(11.5); knight.rig.rotation.y = Math.PI; cameraYaw = 0; cameraSnap = true; }""", 1.2, None),
]
CAM = """([kind, sx, sy, sz]) => { window.__cam = [kind, sx, sy, sz]; if (!window.__view0) { window.__view0 = view; view = (dt) => { __view0(dt); const c = window.__cam; if (!c) return;
  const at = c[0] === 'seat' ? new THREE.Vector3(CAMPFIRE.seat.x, CAMPFIRE.y, CAMPFIRE.seat.z) : player.clone();
  const y = knight.rig.rotation.y, fwd = new THREE.Vector3(Math.sin(y), 0, Math.cos(y)), side = new THREE.Vector3(Math.cos(y), 0, -Math.sin(y));
  const look = at.clone().add(new THREE.Vector3(0, c[0] === 'seat' ? 0.55 : 1.3, 0));
  camera.position.copy(look).addScaledVector(side, c[0] === 'seat' ? 2.2 : c[1] || 0.001).addScaledVector(fwd, c[3]).add(new THREE.Vector3(0, c[0] === 'seat' ? 0.3 : 0.1, 0)); camera.lookAt(look); }; } }"""

async def main(out):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"),
                                    args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 960, "height": 600}); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(os.environ.get("URL", "http://localhost:8000/index.html"))
        await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && assetsReady", timeout=120000)
        await pg.evaluate("() => { localStorage.clear(); begin(); PROG.runes = 900; window.keeperAI = () => {}; }")
        await pg.wait_for_timeout(1500)
        tiles = []
        for name, js, wait, cam in SHOTS:
            await pg.evaluate(js)
            await pg.evaluate("(c) => { window.__cam = c; }" if not cam else CAM, cam)
            await pg.wait_for_timeout(int(wait * 1000))
            img = Image.open(io.BytesIO(await pg.screenshot())).convert("RGB")
            ImageDraw.Draw(img).text((10, 10), name, fill=(255, 230, 160))
            tiles.append(img)
        W, H = tiles[0].size
        sheet = Image.new("RGB", (W * 3, H * 2))
        for i, t in enumerate(tiles): sheet.paste(t, ((i % 3) * W, (i // 3) * H))
        sheet = sheet.resize((W * 3 * 2 // 3, H * 2 * 2 // 3))
        sheet.save(out)
        print(out, "page errors:", errs or "none")
        await b.close()
asyncio.run(main(sys.argv[1] if len(sys.argv) > 1 else "systems-sheet.png"))
