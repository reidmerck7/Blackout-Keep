"""Contact sheets and numbers for the collapse (collapse.js): Iven knocked out, or the officer's death.
usage: python3 tools/review/collapse_sheet.py OUT_PREFIX [knockout|death] [seconds] [cols]   (env SHIELD=1|2: shield out|raised)
Writes OUT_PREFIX-side.png (fixed side camera) and OUT_PREFIX-game.png (the game's own camera), and prints
per-frame numbers: hips height, the lowest point below the floor, and the biggest per-frame joint jumps."""
import asyncio, os, sys, json
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw

OUT = sys.argv[1]
KIND = sys.argv[2] if len(sys.argv) > 2 else "knockout"
SECS = float(sys.argv[3]) if len(sys.argv) > 3 else 5.5
COLS = int(sys.argv[4]) if len(sys.argv) > 4 else 6
STEP = 1 / 60
SHOT_EVERY = SECS / (COLS * 3)

SETUP = """(kind) => { window.requestAnimationFrame = () => 0; try { begin(); } catch (e) {}
  el('hud').hidden = true; el('hint').style.display = 'none'; mode = 'play';
  phase = 'duel'; locked = true; keeper.set(-0.6, 0, -4.9); player.set(0.2, 0, -2.4); cooldown = 99;
  window.__frame = (dt, god) => {
    clock += dt;
    if (god) { hp = 1e9; hurt = 0; }
    if (mode === 'play') { let left = dt; if (hitStop > 0) { hitStop -= dt; left = dt * 0.1; }
      while (left > 1e-6 && mode === 'play') { const c = Math.min(1/60, left); update(c); left -= c; } }
    if (mode === 'film') filmAdvance(dt);
    pose(dt); view(dt); renderer.render(scene, camera);
  };
  for (let i = 0; i < 90; i++) __frame(1/60, true);
  window.__fig = kind === 'death' ? knight : iven;
  window.__joints = ['hips','chest','head','handL','handR','footL','footR','shinL','shinR'];
  window.__last = null;
  window.__probe = () => { const f = __fig; f.rig.updateMatrixWorld(true);
    const w = __joints.map(j => f.ctrl[j].getWorldPosition(new T.Vector3()));
    let jump = 0, which = '';
    if (__last) w.forEach((p, i) => { const d = p.distanceTo(__last[i]); if (d > jump) { jump = d; which = __joints[i]; } });
    __last = w;
    const S = collapseState.get(f); let under = 0, lowName = '';
    if (S && S.p) S.p.forEach((p, i) => { const u = floorHeight(p.z) - (p.y - S.rad[i]); if (u > under) { under = u; lowName = COLLAPSE_POINTS[i][0]; } });
    return { hips: w[0].y - floorHeight(w[0].z), head: w[2].y - floorHeight(w[2].z), jump, which, under, lowName,
             sh: S && S.p ? S.p[0].y - floorHeight(S.p[0].z) : 0, t: S && S.active ? S.t : -1, asleep: !!(S && S.asleep), mode, film: film.kind };
  };
  window.__dots = COLLAPSE_POINTS.map(() => { const m = new T.Mesh(new T.SphereGeometry(0.035, 6, 4), new T.MeshBasicMaterial({ color: 0xff2020, depthTest: false })); m.renderOrder = 999; m.visible = false; scene.add(m); return m; });
  window.__side = () => { const f = __fig; const S = collapseState.get(f);
    const dots = !!window.__showDots && S && S.p; __dots.forEach((m, i) => { m.visible = dots; if (dots) m.position.copy(S.p[i]); });
    const c = S && S.p ? S.p[0] : f.ctrl.hips.getWorldPosition(new T.Vector3());
    const yaw = keeper.clone().sub(player); yaw.y = 0; yaw.normalize();
    const side = new T.Vector3(-yaw.z, 0, yaw.x);
    setLens(40); camera.position.set(c.x + side.x * 4.2, floorHeight(c.z) + 1.3, c.z + side.z * 4.2);
    camera.lookAt(c.x, floorHeight(c.z) + 0.75, c.z); renderer.render(scene, camera); __dots.forEach(m => m.visible = false); };
}"""


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"),
                                    args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 420, "height": 300})
        await pg.goto("http://localhost:8000/index.html")
        await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=90000)
        await pg.wait_for_timeout(1500)
        await pg.evaluate(SETUP, KIND)
        if os.environ.get("DOTS"): await pg.evaluate("() => { window.__showDots = true; }")
        if os.environ.get("SHIELD"):  # die with the shield on the arm (SHIELD=1) or raised (SHIELD=2)
            await pg.evaluate("(g) => { planted = true; plant.copy(player).add(new T.Vector3(0.6, 0, 0.3)); cooldown = 99; toggleShield(); for (let i = 0; i < 60; i++) __frame(1/60, true); guardHeld = g; for (let i = 0; i < 20; i++) __frame(1/60, true); }", os.environ["SHIELD"] == "2")
        if KIND == "death":
            # Let Iven start a swing, then the blow lands mid-move.
            await pg.evaluate("() => { cooldown = 0; for (let i = 0; i < 40; i++) __frame(1/60, true); hurt = 0; roll = 0; injure(1e12); __probe(); }")
        else:
            await pg.evaluate("() => { for (let i = 0; i < 20; i++) __frame(1/60, true); knockOutIven(); __probe(); }")
        side, game, rows = [], [], []
        n = int(SECS / STEP)
        next_shot = 0.0
        for i in range(n):
            r = await pg.evaluate(f"() => {{ __frame({STEP}, false); return __probe(); }}")
            t = i * STEP
            r["time"] = round(t, 3)
            rows.append(r)
            if t >= next_shot - 1e-9 and len(game) < COLS * 3:
                next_shot += SHOT_EVERY
                await pg.locator("canvas").first.screenshot(path="/tmp/_g.png")
                game.append((t, Image.open("/tmp/_g.png").convert("RGB")))
                await pg.evaluate("() => __side()")
                await pg.locator("canvas").first.screenshot(path="/tmp/_s.png")
                side.append((t, Image.open("/tmp/_s.png").convert("RGB")))
        await b.close()
    for name, shots in (("side", side), ("game", game)):
        w, h = shots[0][1].size
        rows_n = (len(shots) + COLS - 1) // COLS
        sheet = Image.new("RGB", (w * COLS, h * rows_n), "black")
        for k, (t, im) in enumerate(shots):
            d = ImageDraw.Draw(im)
            d.text((6, 4), f"{t:.2f}s", fill=(255, 230, 120))
            sheet.paste(im, ((k % COLS) * w, (k // COLS) * h))
        sheet.save(f"{OUT}-{name}.png")
    # Numbers.
    for r in rows[:: max(1, int(0.25 / STEP))]:
        print(f"{r['time']:5.2f}s sim {r['t']:5.2f} simhips {r.get('sh',0):.2f} hips {r['hips']:.2f} head {r['head']:.2f} under {r['under']:.3f} {r['lowName']:10s} mode {r['mode']} {'asleep' if r['asleep'] else ''}")
    top = sorted(rows, key=lambda r: -r["jump"])[:6]
    print("largest per-frame joint moves (m):", ", ".join(f"{r['jump']:.3f} {r['which']} @{r['time']:.2f}" for r in top))
    print("deepest under floor (m):", max(r["under"] for r in rows))


asyncio.run(main())
