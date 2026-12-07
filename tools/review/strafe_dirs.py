"""Locked-on locomotion review: holds each WASD combination (and attack cases) in the duel with
Iven frozen, prints real speed / hip yaw / foot numbers and writes a contact sheet per case.
Run `python3 -m http.server 8000` from the repo root first.
usage: python3 tools/review/strafe_dirs.py OUTDIR [case ...]
cases: w wd d sd s sa a wa sprint_attack wd_attack (default: all)"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
CASES = {"w": ["KeyW"], "wd": ["KeyW", "KeyD"], "d": ["KeyD"], "sd": ["KeyS", "KeyD"], "s": ["KeyS"],
         "sa": ["KeyS", "KeyA"], "a": ["KeyA"], "wa": ["KeyW", "KeyA"], "sprint_attack": None, "wd_attack": None}
PICK = sys.argv[2:] or list(CASES)
SETUP = """() => { window.requestAnimationFrame = () => 0; try { begin(); } catch (e) {}
  el('hud').hidden = true; el('hint').style.display = 'none'; mode = 'play';
  window.keeperAI = () => {};
  window.__reset = () => { keys.clear(); attack = null; roll = 0; travelVelocity.set(0,0,0); phase = 'duel'; locked = true;
    keeper.set(-1.0, 0, -6.5); player.set(-1.0, 0, -2.6); stamina = 100; hp = 1e9; };
  window.__cam = 'game';
  window.__step = (dt) => { let left = dt; while (left > 1e-6) { const c = Math.min(1/60, left); clock += c; hp = 1e9; hurt = 0; stamina = Math.max(stamina, 40); update(c); pose(c); left -= c; }
    const back = new T.Vector3(player.x - keeper.x, 0, player.z - keeper.z).normalize();
    setLens(34);
    if (__cam === 'game') { camera.position.set(player.x + back.x * 3.6, 1.9, player.z + back.z * 3.6); camera.lookAt(player.x - back.x * 2, 0.9, player.z - back.z * 2); }
    else { camera.position.set(player.x - back.z * 3.8, 1.0, player.z + back.x * 3.8); camera.lookAt(player.x, 0.85, player.z); }
    renderer.render(scene, camera); };
  window.__probe = () => { knight.rig.updateMatrixWorld(true); const A = officerAnim;
    const a = knight.legs.map(l => l.ankle.getWorldPosition(new T.Vector3()));
    return { x: player.x, z: player.z, yaw: knight.rig.rotation.y, legYaw: A.legYaw, lane: A.lane || 0, strafe: A.strafe || 0,
      ax: a.map(v => v.x), ay: a.map(v => v.y), az: a.map(v => v.z), att: attack ? (attack.move && attack.move.name || 'atk') : '' }; };
}"""
async def shot(pg):
    await pg.locator("canvas").first.screenshot(path="/tmp/_sd.png"); return Image.open("/tmp/_sd.png").copy()
async def run(pg, name):
    await pg.evaluate("__reset()")
    for _ in range(20): await pg.evaluate("__step(1/60)")
    rows, frames = [], []
    if CASES[name]:
        await pg.evaluate(f"{json.dumps(CASES[name])}.forEach(k => keys.add(k))")
        steps, snap = 90, range(42, 90, 4)
    elif name == "sprint_attack":
        await pg.evaluate("keys.add('KeyW'); keys.add('ShiftLeft'); __reset(); keeper.set(-1,0,-14); keys.add('KeyW'); keys.add('ShiftLeft')")
        steps, snap = 110, range(44, 110, 5)
    else:
        await pg.evaluate("keys.add('KeyW'); keys.add('KeyD')")
        steps, snap = 110, range(44, 110, 5)
    for i in range(steps):
        if i == 50 and not CASES[name]: await pg.evaluate("swing(false)")
        await pg.evaluate("__step(1/60)")
        rows.append(await pg.evaluate("__probe()"))
        if i in snap:
            for cam in ("game", "side"):
                await pg.evaluate(f"__cam='{cam}'; __step(0)"); frames.append((cam, await shot(pg)))
    # numbers
    seg = rows[40:90] if CASES[name] else rows[20:50]
    d = ((seg[-1]["x"] - seg[0]["x"]) ** 2 + (seg[-1]["z"] - seg[0]["z"]) ** 2) ** .5 / (len(seg) / 60)
    ly = [r["legYaw"] for r in rows[40:90]]
    print(f"{name:14s} speed {d:.2f} m/s  legYaw {min(ly):+.2f}..{max(ly):+.2f}  lane {rows[80]['lane']:.2f}  strafe {rows[80]['strafe']:.2f}")
    W, H = frames[0][1].size; tw, th = W // 2, H // 2
    cams = [f for f in frames if f[0] == "game"], [f for f in frames if f[0] == "side"]
    n = len(cams[0]); sheet = Image.new("RGB", (tw * n, th * 2))
    for r, lst in enumerate(cams):
        for c, (_, im) in enumerate(lst): sheet.paste(im.resize((tw, th)), (c * tw, r * th))
    sheet.save(f"{OUT}/{name}.png")
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 360, "height": 420}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(os.environ.get("URL", "http://localhost:8000/index.html"))
        await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=60000)
        await pg.wait_for_timeout(1500); await pg.evaluate(SETUP)
        for name in PICK: await run(pg, name)
        print("errors:", errs); await b.close()
asyncio.run(main())
