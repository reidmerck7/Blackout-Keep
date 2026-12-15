"""Officer walk / stairs / speed check (0.47.0). Numbers only, summary lines.
Run `python3 -m http.server 8000` from the repo root first.
usage: python3 tools/review/officer_walk.py [case ...]   cases: walk run sprint stairs trans  (default: all)
QUERY='?walk=old' compares with the old mocap walk. TUNE='js' runs a snippet after setup (e.g. WALK.step = 0.75).
walk/run/sprint: speed, cadence, step, pelvis and head bob, ankle gap, planted-foot slip, toe clearance, knee range,
  jerk peaks (body points relative to the root).
stairs: walk and sprint up and down the chapel stair: worst per-frame ankle jump (m), feet below the treads,
  pelvis jerk.
trans: walk <-> idle, run, sprint, roll, attack, lock-on strafe, turn 180: worst jerk and planted-foot slip per case."""
import asyncio, os, sys, math
from playwright.async_api import async_playwright
QUERY = os.environ.get("QUERY", "")
SETUP = """() => { window.requestAnimationFrame = () => 0; try { begin(); } catch (e) {}
  el('hud').hidden = true; el('hint').style.display = 'none'; mode = 'play'; window.keeperAI = () => {};
  window.__reset = (z, duel) => { keys.clear(); attack = null; roll = 0; travelVelocity.set(0,0,0); stamina = 100; hp = 1e9;
    phase = duel ? 'duel' : 'walk'; locked = !!duel; keeper.set(-1.0, 0, duel ? -16 : -30); player.set(-1.0, stairPitch(z), z); walkToggle = false; };
  window.__step = (dt) => { let left = dt; while (left > 1e-6) { const c = Math.min(1/60, left); clock += c; hp = 1e9; hurt = 0; stamina = 100;
    cameraYaw = 0; update(c); pose(c); left -= c; } };
  window.__probe = () => { const f = knight; f.rig.updateMatrixWorld(true); const c = f.ctrl, W = (o) => o.getWorldPosition(new T.Vector3());
    const yaw = f.rig.rotation.y, fw = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), sd = new T.Vector3(fw.z, 0, -fw.x);
    const ank = f.legs.map(l => W(l.ankle)), toes = [W(c.toeR), W(c.toeL)];
    const knee = f.legs.map(l => { const h = W(l.thigh), k = W(l.shin), a = W(l.ankle); return Math.PI - h.sub(k).angleTo(a.sub(k)); });
    const pts = [c.head, c.chest, c.hips, c.handL, c.handR, c.footL, c.footR].map(o => W(o).sub(player).toArray());
    const ptsW = [c.head, c.chest, c.hips, c.handL, c.handR, c.footL, c.footR].map(o => W(o).sub(new T.Vector3(player.x, 0, player.z)).toArray());
    return { ptsW, x: player.x, y: player.y, z: player.z, hip: W(c.hips).y - player.y, head: W(c.head).y - player.y,
      gap: Math.abs(ank[0].clone().sub(ank[1]).dot(sd)), ank: ank.map(v => v.toArray()), toe: toes.map(v => [v.y - floorHeight(v.z), v.z]),
      floor: ank.map(v => floorHeight(v.z + 0.05)), knee, pts, sp: walkSpeed }; };
}"""
def jerk(rows, tags=None, key="pts"):
    worst = (0, -1, "")
    names = ["head", "chest", "hips", "handL", "handR", "footL", "footR"]
    for i in range(1, len(rows) - 1):
        for j, nm in enumerate(names):
            a, b, c = rows[i - 1][key][j], rows[i][key][j], rows[i + 1][key][j]
            v = sum((c[k] - 2 * b[k] + a[k]) ** 2 for k in range(3)) ** .5 * 3600
            if v > worst[0]: worst = (v, i, nm + (f" ({tags[i]})" if tags else ""))
    return worst
def slip(rows):
    """Planted foot (ankle within 1.5 cm of its lowest) horizontal speed in the world, m/s: mean and max."""
    out = []
    for i in range(1, len(rows)):
        for k in range(2):
            a0, a1 = rows[i - 1]["ank"][k], rows[i]["ank"][k]
            fl = rows[i]["floor"][k]
            if a1[1] - fl < 0.115 and a0[1] - rows[i - 1]["floor"][k] < 0.115:
                out.append(math.hypot(a1[0] - a0[0], a1[2] - a0[2]) * 60)
    return (sum(out) / len(out) if out else 0, max(out) if out else 0)
async def hold(pg, keys, n, extra=""):
    await pg.evaluate(f"keys.clear(); {';'.join(f'keys.add(`{k}`)' for k in keys)}; {extra}")
    rows = []
    for _ in range(n):
        await pg.evaluate("__step(1/60)"); rows.append(await pg.evaluate("__probe()"))
    return rows
async def gait(pg, name, keys, toggle):
    await pg.evaluate(f"__reset(4, false); walkToggle = {toggle}")
    await hold(pg, [], 20)
    rows = (await hold(pg, keys, 300))[90:]
    T = len(rows) / 60; d = math.hypot(rows[-1]["x"] - rows[0]["x"], rows[-1]["z"] - rows[0]["z"]); v = d / T
    # steps: count changes of which ankle is further along the travel
    dirx, dirz = (rows[-1]["x"] - rows[0]["x"]) / d, (rows[-1]["z"] - rows[0]["z"]) / d
    lead = [1 if (r["ank"][0][0] - r["ank"][1][0]) * dirx + (r["ank"][0][2] - r["ank"][1][2]) * dirz > 0 else 0 for r in rows]
    steps = sum(1 for i in range(1, len(lead)) if lead[i] != lead[i - 1])
    hips = [r["hip"] for r in rows]; heads = [r["head"] for r in rows]
    sw = [r["toe"][k][0] for r in rows for k in range(2) if r["ank"][k][1] - r["floor"][k] > 0.14]
    knees = [math.degrees(r["knee"][k]) for r in rows for k in range(2)]
    s = slip(rows); j = jerk(rows)
    print(f"{name:7s} v {v:.2f}  steps/s {steps / T:.2f}  step {d / max(steps, 1):.2f} m  hip {min(hips):.3f}-{max(hips):.3f} (avg {sum(hips)/len(hips):.3f})"
          f"  head bob {max(heads)-min(heads):.3f}  gap {sum(r['gap'] for r in rows)/len(rows):.3f}")
    print(f"        slip mean {s[0]:.2f} max {s[1]:.2f} m/s  toe clear min {min(sw) if sw else 0:.3f}  knee {min(knees):.0f}-{max(knees):.0f} deg  jerk {j[0]:.0f} m/s^2 {j[2]}")
async def stairs(pg):
    for name, z0, keys, sprint in [("walk up", 6.5, ["KeyS"], False), ("sprint up", 6.0, ["KeyS", "ShiftLeft"], True),
                                   ("run up", 6.0, ["KeyS"], None), ("walk down", 17.2, ["KeyW"], False), ("sprint down", 17.2, ["KeyW", "ShiftLeft"], True), ("run down", 17.2, ["KeyW"], None)]:
        await pg.evaluate(f"__reset({z0}, false); walkToggle = {'true' if sprint is False else 'false'}")
        await hold(pg, [], 20)
        rows = await hold(pg, keys, 260)
        rows = [r for r in rows if 7.6 < r["z"] < 16.8]
        jump = max((abs(rows[i]["ank"][k][1] - rows[i - 1]["ank"][k][1]) for i in range(1, len(rows)) for k in range(2)), default=0)
        below = min((r["ank"][k][1] - 0.1 - r["floor"][k] for r in rows for k in range(2)), default=0)
        toe, tz, tpl = min(((r["toe"][k][0], r["z"], r["ank"][k][1] - r["floor"][k] < 0.12) for r in rows for k in range(2)), default=(0, 0, 0))
        j = jerk(rows, key="ptsW"); hj = 0
        for i in range(1, len(rows) - 1):
            a, b, c = rows[i - 1]["ptsW"][2][1], rows[i]["ptsW"][2][1], rows[i + 1]["ptsW"][2][1]
            hj = max(hj, abs(c - 2 * b + a) * 3600)
        print(f"{name:11s} frames {len(rows):3d}  ankle max dy {jump:.3f} m/frame  ankle below tread {below:+.3f}  toe min {toe:+.3f} (z {tz:.1f}{' planted' if tpl else ''})"
              f"  pelvis y jerk {hj:.0f}  worst jerk {j[0]:.0f} {j[2]}")
TRANS = [  # (name, setup js, [(frames, keys, js)])
    ("walk>idle>walk", "walkToggle = true", [(80, ["KeyW"], ""), (60, [], ""), (80, ["KeyW"], "")]),
    ("walk<>run", "walkToggle = true", [(80, ["KeyW"], ""), (80, ["KeyW"], "walkToggle = false"), (80, ["KeyW"], "walkToggle = true")]),
    ("walk<>sprint", "walkToggle = true", [(80, ["KeyW"], ""), (80, ["KeyW", "ShiftLeft"], ""), (80, ["KeyW"], "")]),
    ("walk>roll>walk", "walkToggle = true", [(80, ["KeyW"], ""), (1, ["KeyW"], "dodge()"), (90, ["KeyW"], "")]),
    ("walk>attack>walk", "walkToggle = true", [(80, ["KeyW"], ""), (1, ["KeyW"], "swing(false)"), (100, ["KeyW"], "")]),
    ("walk>lock strafe", "walkToggle = true", [(80, ["KeyW"], ""), (80, ["KeyD"], "locked = true; phase = 'duel'"), (60, ["KeyW"], "locked = false; phase = 'walk'")]),
    ("walk turn 180", "walkToggle = true", [(80, ["KeyW"], ""), (90, ["KeyS"], "")]),
    ("walk 90 turn", "walkToggle = true", [(80, ["KeyW"], ""), (90, ["KeyD"], "")]),
    ("run>idle>run", "", [(80, ["KeyW"], ""), (60, [], ""), (80, ["KeyW"], "")]),
]
async def trans(pg):
    for name, setup, segs in TRANS:
        await pg.evaluate(f"__reset(4, false); {setup}")
        await hold(pg, [], 20)
        rows, tags = [], []
        for n, ks, js in segs:
            r = await hold(pg, ks, n, js); rows += r; tags += ["+".join(ks) or "idle"] * n
        j = jerk(rows, tags); s = slip(rows)
        print(f"{name:17s} worst jerk {j[0]:5.0f} m/s^2 {j[2]:22s} slip mean {s[0]:.2f} max {s[1]:.2f} m/s")
async def main():
    cases = sys.argv[1:] or ["walk", "run", "sprint", "stairs", "trans"]
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 640, "height": 360}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("http://localhost:8000/index.html" + QUERY)
        await pg.wait_for_function("typeof knight !== 'undefined' && knight.officerModel", timeout=120000)
        await pg.evaluate(SETUP)
        if os.environ.get("TUNE"): await pg.evaluate(os.environ["TUNE"])
        for c in cases:
            if c == "walk": await gait(pg, "walk", ["KeyW"], "true")
            elif c == "run": await gait(pg, "run", ["KeyW"], "false")
            elif c == "sprint": await gait(pg, "sprint", ["KeyW", "ShiftLeft"], "false")
            elif c == "stairs": await stairs(pg)
            elif c == "trans": await trans(pg)
        print("errors:", errs[:3])
        await b.close()
asyncio.run(main())
