"""Explore-mode posture numbers: holds W+C toggle (walk 1.75), W (run 3.05) and W+Shift (sprint 4.6) out of the duel, plus idle and the locked
duel run for comparison, and prints trunk/neck/head lean, hip/head height, cadence, stride and foot spacing.
Run `python3 -m http.server 8000` from the repo root first.
usage: python3 tools/review/explore_posture.py [OUTDIR|-] [case ...]   (OUTDIR: also write one side-view sheet per case)
TUNE='js' runs a snippet after setup (e.g. try UPRIGHT values without editing)."""
import asyncio, os, sys, math
from playwright.async_api import async_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] != "-" else None
if OUT: os.makedirs(OUT, exist_ok=True)
CASES = {"jitter": None, "idle": ([], False), "walk": (["KeyW"], False, True), "run": (["KeyW"], False), "sprint": (["KeyW", "ShiftLeft"], False), "duel_run": (["KeyW"], True)}
SETUP = """() => { window.requestAnimationFrame = () => 0; try { begin(); } catch (e) {}
  el('hud').hidden = true; el('hint').style.display = 'none'; mode = 'play'; window.keeperAI = () => {};
  window.__reset = (duel) => { keys.clear(); attack = null; roll = 0; travelVelocity.set(0,0,0); stamina = 100; hp = 1e9;
    phase = duel ? 'duel' : 'walk'; locked = !!duel; keeper.set(-1.0, 0, duel ? -16 : -30); player.set(-1.0, 0, 4.0); };
  window.__step = (dt) => { let left = dt; while (left > 1e-6) { const c = Math.min(1/60, left); clock += c; hp = 1e9; hurt = 0; stamina = 100; cameraYaw = 0; update(c); pose(c); left -= c; } };
  window.__shot = () => { const f = new T.Vector3(Math.sin(knight.rig.rotation.y), 0, Math.cos(knight.rig.rotation.y));
    setLens(30); camera.position.set(player.x + f.z * 4.2, 1.0, player.z - f.x * 4.2); camera.lookAt(player.x, 0.95, player.z); renderer.render(scene, camera); };
  window.__probe = () => { knight.rig.updateMatrixWorld(true); const c = knight.ctrl, W = (o) => o.getWorldPosition(new T.Vector3());
    const yaw = knight.rig.rotation.y, f = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), s = new T.Vector3(f.z, 0, -f.x);
    const hips = W(c.hips), chest = W(c.chest), neck = W(c.neck), head = W(c.head), sl = W(c.upperArmL), sr = W(c.upperArmR);
    const hq = c.head.getWorldQuaternion(new T.Quaternion()), hf = new T.Vector3(0, 0, 1).applyQuaternion(hq);
    const a = knight.legs.map(l => W(l.ankle)), sh = sl.clone().add(sr).multiplyScalar(0.5);
    const lean = (p, q) => { const d = q.clone().sub(p); return Math.atan2(d.dot(f), d.y) * 57.3; };
    const yawOf = (o) => { const q = o.getWorldQuaternion(new T.Quaternion()), x = new T.Vector3(1, 0, 0).applyQuaternion(q); return Math.atan2(-x.z, x.x) * 57.3; };
    const ry = yaw * 57.3, rel = (d) => ((d - ry + 540) % 360) - 180, hipYaw = rel(yawOf(c.hips)), shYaw = Math.atan2(-(sl.z - sr.z), sl.x - sr.x) * 57.3;
    return { sp: walkSpeed, twist: rel(shYaw) - hipYaw, hipYaw, shYaw: rel(shYaw), ph: officerAnim.phase, x: player.x, z: player.z, hipY: hips.y - player.y, headY: head.y - player.y, trunk: lean(hips, neck), lower: lean(hips, chest),
      upper: lean(chest, neck), neck: lean(neck, head), gaze: Math.asin(Math.max(-1, Math.min(1, -hf.y))) * 57.3,
      shFwd: (sh.clone().sub(chest)).dot(f), headFwd: (head.clone().sub(hips)).dot(f),
      side: (a[0].clone().sub(a[1])).dot(s), ay: a.map(v => v.y - player.y), af: a.map(v => (v.clone().sub(hips)).dot(f)) }; };
}"""
def stats(xs): return min(xs), sum(xs) / len(xs), max(xs)
JIT = [(60, ["KeyW"], 0), (90, ["KeyW", "ShiftLeft"], 0), (60, ["KeyW"], 0), (50, [], 0), (70, ["KeyW", "ShiftLeft"], 0),
       (60, [], 0), (40, ["KeyD"], 0), (60, ["KeyW"], 1), (50, ["KeyW"], 0)]
async def jitter(pg):
    """Peak second difference (m/s^2) of body points relative to the root across walk/sprint/stop/turn/lock-on."""
    await pg.evaluate("__reset(false)")
    for _ in range(20): await pg.evaluate("__step(1/60)")
    pts = []; tags = []
    for n, ks, lock in JIT:
        await pg.evaluate(f"keys.clear(); {';'.join(f'keys.add(\'{k}\')' for k in ks)}; locked = {'true' if lock else 'false'}; phase = locked ? 'duel' : 'walk'")
        for i in range(n):
            await pg.evaluate("__step(1/60)")
            pts.append(await pg.evaluate("(() => { knight.rig.updateMatrixWorld(true); const c = knight.ctrl; return [c.head, c.chest, c.handL, c.handR, c.footL, c.footR].map(o => o.getWorldPosition(new T.Vector3()).sub(knight.rig.position).toArray()); })()"))
            tags.append("+".join(ks) + (" lock" if lock else ""))
    names = ["head", "chest", "handL", "handR", "footL", "footR"]; worst = []
    for i in range(1, len(pts) - 1):
        for j, nm in enumerate(names):
            a = sum((pts[i + 1][j][k] - 2 * pts[i][j][k] + pts[i - 1][j][k]) ** 2 for k in range(3)) ** .5 * 3600
            worst.append((a, i, nm, tags[i]))
    worst.sort(reverse=True)
    print("jitter peaks m/s^2:", "  ".join(f"{a:.0f} {nm}@{i} ({t})" for a, i, nm, t in worst[:5]))
async def run(pg, name):
    if name == "jitter": return await jitter(pg)
    ks, duel, *wt = CASES[name]
    await pg.evaluate(f"__reset({'true' if duel else 'false'}); walkToggle = {'true' if wt else 'false'}")
    for _ in range(20): await pg.evaluate("__step(1/60)")
    for k in ks: await pg.evaluate(f"keys.add('{k}')")
    rows = []
    for i in range(240):
        await pg.evaluate("__step(1/60)")
        if i >= 60: rows.append(await pg.evaluate("__probe()"))
    T = len(rows) / 60; d = math.hypot(rows[-1]["x"] - rows[0]["x"], rows[-1]["z"] - rows[0]["z"]); v = d / T
    # cadence: count crossings of the front-back ankle difference
    steps_s = 2 * abs(rows[-1]["ph"] - rows[0]["ph"]) / T  # phase counts cycles; two steps per cycle
    f = lambda k: "%5.1f/%5.1f/%5.1f" % stats([r[k] for r in rows])
    tw = [r["twist"] for r in rows]; hy = [r["hipYaw"] for r in rows]; sy = [r["shYaw"] for r in rows]
    print(f"{name:9s} gait speed {sum(r['sp'] for r in rows) / len(rows):4.2f}  hip-shoulder counter-rotation (pk-pk deg): hips {max(hy) - min(hy):4.1f}  shoulders {max(sy) - min(sy):4.1f}  twist {max(tw) - min(tw):4.1f}")
    print(f"{name:9s} v {v:4.2f}  steps/s {steps_s:4.2f}  step {v / steps_s if steps_s else 0:4.2f} m")
    print(f"   lean deg (min/avg/max): trunk {f('trunk')}  lower {f('lower')}  upper {f('upper')}  neck {f('neck')}  gaze {f('gaze')}")
    g = lambda k, m=1: "%.3f/%.3f/%.3f" % tuple(x * m for x in stats([r[k] for r in rows]))
    print(f"   hipY {g('hipY')}  headY {g('headY')}  shoulders fwd of chest {g('shFwd')}  head fwd of hips {g('headFwd')}")
    print(f"   foot side gap {g('side')}  (neg = crossed)  ankle lift max {max(max(r['ay']) for r in rows):.3f}  min {min(min(r['ay']) for r in rows):.3f}")
    if OUT:
        from PIL import Image
        ims = []
        for i in range(8):
            for _ in range(5): await pg.evaluate("__step(1/60)")
            await pg.evaluate("__shot()"); await pg.locator("canvas").first.screenshot(path="/tmp/_ep.png"); ims.append(Image.open("/tmp/_ep.png").copy())
        w, h = ims[0].size; sheet = Image.new("RGB", (w * 8, h))
        for i, im in enumerate(ims): sheet.paste(im, (i * w, 0))
        sheet.save(f"{OUT}/{name}.png")
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 300, "height": 420}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(os.environ.get("URL", "http://localhost:8000/index.html"))
        await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=90000)
        await pg.wait_for_timeout(1500); await pg.evaluate(SETUP)
        if os.environ.get("TUNE"): await pg.evaluate(os.environ["TUNE"])  # e.g. TUNE='UPRIGHT.walk.head=-0.2'
        for name in (sys.argv[2:] or CASES): await run(pg, name)
        print("errors:", errs[:3]); await b.close()
asyncio.run(main())
