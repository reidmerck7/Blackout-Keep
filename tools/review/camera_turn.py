"""Explore movement while the camera turns (Reid, 0.26.1: "choppy when I move the camera around").
Holds W (or W+Shift) out of the duel while the mouse turns the camera, running the real frame pipeline
(update chunks, pose, view) and prints smoothness numbers per case. Run `python3 -m http.server 8000` first.
usage: python3 tools/review/camera_turn.py [case ...]      TUNE='js' runs a snippet after setup.
Cases: <gait>_<mouse>_<hz>, gait walk|sprint, mouse none|smooth|bursty|flick, hz 60|120."""
import asyncio, os, sys, math, json
from playwright.async_api import async_playwright
SETUP = """() => { window.requestAnimationFrame = () => 0; try { begin(); } catch (e) {}
  el('hud').hidden = true; el('hint').style.display = 'none'; mode = 'play'; window.keeperAI = () => {};
  window.__reset = () => { keys.clear(); attack = null; roll = 0; travelVelocity.set(0,0,0); stamina = 100; hp = 1e9;
    phase = 'walk'; locked = false; keeper.set(-1.0, 0, -30); player.set(0, 0, 3.0); cameraYaw = 0; pitch = 0.2;
    knight.rig.rotation.y = Math.PI; cameraSnap = true; };
  // One rendered frame the way main.js runs it, after the mouse moved the camera by dyaw.
  window.__frame = (dt, dyaw) => { cameraYaw += dyaw; clock += dt; let left = dt;
    while (left > 1e-6) { const c = Math.min(1/60, left); hp = 1e9; hurt = 0; stamina = 100; update(c); left -= c; }
    conduct(); pose(dt); view(dt); camera.updateMatrixWorld(true);
    knight.rig.updateMatrixWorld(true); const c = knight.ctrl, W = (o) => o.getWorldPosition(new T.Vector3());
    const hips = W(c.hips), head = W(c.head), fl = W(knight.legs[0].ankle), fr = W(knight.legs[1].ankle);
    const sh = hips.clone().project(camera), shd = head.clone().project(camera);
    const L = officerAnim.lock || [];
    return { t: clock, x: player.x, z: player.z, yaw: knight.rig.rotation.y, cam: cameraYaw, v: walkSpeed,
      hips: hips.toArray(), head: head.toArray(), feet: [fl.toArray(), fr.toArray()],
      sx: sh.x, sy: sh.y, hx: shd.x, hy: shd.y, cp: camera.position.toArray(),
      locks: L.map(l => l ? (l.out ? 2 : 1) : 0) }; };
}"""
def mouse(kind, i, hz, rate=2.0):
    """Yaw change this frame. rate rad/s while turning (2 rad/s is a steady mouse pan)."""
    dt = 1 / hz
    if kind == "none" or i < 30: return 0.0
    if kind == "smooth": return rate * dt
    if kind == "bursty":  # mouse reports that don't line up with frames: 0, 2x, 1x, 0, 2x...
        return rate * dt * [0, 2, 1, 0, 2, 1][i % 6] / 1.0
    if kind == "flick":  # short fast swipes then rest
        return 6.0 * dt if (i // 20) % 3 == 0 else 0.0
    raise ValueError(kind)
def d2(rows, key, scale):
    out = []
    for i in range(1, len(rows) - 1):
        a, b, c = rows[i - 1][key], rows[i][key], rows[i + 1][key]
        if isinstance(a, list): out.append(math.sqrt(sum((c[k] - 2 * b[k] + a[k]) ** 2 for k in range(3))) * scale)
        else: out.append(abs(c - 2 * b + a) * scale)
    return out
def pct(xs, p): s = sorted(xs); return s[min(len(s) - 1, int(p * len(s)))]
async def run(pg, name):
    gait, kind, hz = name.split("_"); hz = int(hz); dt = 1 / hz
    await pg.evaluate("__reset()")
    await pg.evaluate("keys.add('KeyW')" + (";keys.add('ShiftLeft')" if gait == "sprint" else ""))
    rows = []
    n = int(hz * 4)
    for i in range(n):
        rows.append(await pg.evaluate(f"__frame({dt}, {mouse(kind, i, hz)})"))
    rows = rows[int(hz * 0.8):]
    hz2 = hz * hz
    # Body points relative to the root (the animation itself), the root path, and the officer on screen.
    rel = [dict(r, hipsR=[r["hips"][0] - r["x"], r["hips"][1], r["hips"][2] - r["z"]], headR=[r["head"][0] - r["x"], r["head"][1], r["head"][2] - r["z"]]) for r in rows]
    jh, jd = d2(rel, "hipsR", hz2), d2(rel, "headR", hz2)
    root = [dict(r, p=[r["x"], 0, r["z"]]) for r in rows]
    jr = d2(root, "p", hz2)
    yawacc = d2(rows, "yaw", hz2)
    scr = [dict(r, s=[r["sx"], r["sy"], 0]) for r in rows]
    js = d2(scr, "s", 1)  # NDC second difference per frame (x1000 below ~ pixels on a 2000 px wide view)
    vs = [r["v"] for r in rows]
    # Planted-foot slip: horizontal speed of a foot while its lock holds.
    slip = []
    for i in range(1, len(rows)):
        for k in range(2):
            if rows[i]["locks"][k] == 1 and rows[i - 1]["locks"][k] == 1:
                a, b = rows[i - 1]["feet"][k], rows[i]["feet"][k]
                slip.append(math.hypot(b[0] - a[0], b[2] - a[2]) * hz)
    rel_out = sum(1 for i in range(1, len(rows)) for k in range(2) if rows[i]["locks"][k] == 2 and rows[i - 1]["locks"][k] == 1)
    f = lambda xs: f"{pct(xs, .5):6.1f}/{pct(xs, .95):6.1f}/{max(xs):6.1f}"
    print(f"{name:17s} speed {min(vs):.2f}-{max(vs):.2f}  hips {f(jh)}  head {f(jd)}  root {f(jr)}  yaw'' {f(yawacc)}"
          f"  screen {f([x * 1000 for x in js])}  slip p95 {pct(slip, .95) if slip else 0:.2f}  releases {rel_out}")
async def main():
    cases = sys.argv[1:] or [f"{g}_{m}_{h}" for g in ("walk", "sprint") for m in ("none", "smooth", "bursty", "flick") for h in (60, 120)]
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 300, "height": 300}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(os.environ.get("URL", "http://localhost:8000/index.html"))
        await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel", timeout=90000)
        await pg.wait_for_timeout(1500); await pg.evaluate(SETUP)
        if os.environ.get("TUNE"): await pg.evaluate(os.environ["TUNE"])
        print("columns: median/p95/max. hips, head: body accel vs root m/s^2; root m/s^2; yaw'' rad/s^2; screen: NDC 2nd diff x1000")
        for c in cases: await run(pg, c)
        print("errors:", errs[:3]); await b.close()
asyncio.run(main())
