"""Zone 1 stairs (0.52.0): the officer's feet and the camera on every zone stair. Serve the repo first.
    python3 tools/review/zone_stairs.py
feet: walk up and down each stair (U5 D5 E1 E2 U7 U9 W4, the spiral): worst per-frame ankle jump (m), summed ankle
  jerk (second difference of height, per metre walked) and frames with a foot under its tread.
camera: from points along each stair, the follow camera swung round 24 headings at 5 heights: how many end up
  under a stair or landing (a walking surface 0-1.6 m above the camera at its spot). Must be 0."""
import asyncio, os, json
from playwright.async_api import async_playwright
URL = os.environ.get("URL", "http://localhost:8000/index.html")
JS = r"""
() => {
  window.requestAnimationFrame = () => 0; localStorage.clear(); begin(); mode = 'play'; hp = 1e9;
  const res = { feet: {}, cam: { tried: 0, under: 0, where: [] } };
  const stairs = ZONE1.stairs.filter((s) => ['U5', 'D5', 'E1', 'E2', 'U7', 'U9', 'W4'].includes(s[0]));
  const W = (o) => o.getWorldPosition(new T.Vector3());
  for (const s of stairs) {
    const [id, room, x0, y0, x1, y1, z0, z1] = s;
    for (const dir of [1, -1]) {
      const [ax, ay, az, bx, by] = dir > 0 ? [x0, y0, z0, x1, y1] : [x1, y1, z1, x0, y0];
      const ux = bx - ax, uy = by - ay, L = Math.hypot(ux, uy);
      // start 1.5 m before the flight's foot on its floor
      const sx = ax - ux / L * 0.5, sy = ay - uy / L * 0.5;
      player.set(sx, zgy(az) + 0.05, zgz(sy)); player.y = floorHeight(player.z, player.x, zgy(az) + 0.3);
      const yaw = Math.atan2(ux, uy);
      knight.rig.rotation.set(0, yaw, 0); cameraYaw = yaw + Math.PI; cameraSnap = true;
      keys.clear(); keys.add('KeyW'); travelVelocity.set(0, 0, 0); attack = null; roll = 0; walkToggle = false;
      let prev = null, prev2 = null, rootJ = 0, py = null, relJ = 0, prel = null, jump = 0, jerk = 0, under = 0, walked = 0, last = player.clone();
      for (let i = 0; i < 60 * 14; i++) {
        clock += 1 / 60; hurt = 0; stamina = 100; hp = 1e9; cameraYaw = yaw + Math.PI;
        update(1 / 60); pose(1 / 60);
        knight.rig.updateMatrixWorld(true);
        const a = knight.legs.map((l) => W(l.ankle).y);
        if (py !== null && i > 20) rootJ = Math.max(rootJ, Math.abs(player.y - py)); py = player.y;
        const rel = a.map((v) => v - player.y);
        if (prel && i > 20) { const m = Math.max(...rel.map((v, k) => Math.abs(v - prel[k]))); if (m > relJ) { relJ = m; res.at = res.at || {}; res.at[id + dir] = [+(player.x).toFixed(2), +(player.z - ZONE.oy).toFixed(2), +(player.y - ZONE.oz).toFixed(2), Math.abs(stairPitch(player.z, player.x) - floorHeight(player.z, player.x)) > 1e-3]; } } prel = rel;
        if (prev && i > 20) jump = Math.max(jump, ...a.map((v, k) => Math.abs(v - prev[k])));
        if (prev2) jerk += a.reduce((t, v, k) => t + Math.abs(v - 2 * prev[k] + prev2[k]), 0);
        knight.legs.forEach((l) => { const w = W(l.ankle); if (w.y < floorHeight(w.z, w.x, player.y + 0.3) + 0.02) under++; });
        prev2 = prev; prev = a;
        walked += Math.hypot(player.x - last.x, player.z - last.z); last = player.clone();
        if (Math.hypot(player.x - (bx + ux / L), player.z - zgz(by + uy / L)) < 1) break;
      }
      res.feet[id + (dir > 0 ? ' fwd' : ' back')] = { jump: +jump.toFixed(3), root: +rootJ.toFixed(3), rel: +relJ.toFixed(3), jerkPerM: +(jerk / Math.max(walked, 0.1)).toFixed(3), under, walked: +walked.toFixed(1) };
      keys.clear();
    }
    // camera
    const ux = x1 - x0, uy = y1 - y0;
    for (const f of [0.15, 0.4, 0.6, 0.85]) {
      const X = x0 + ux * f, Y = y0 + uy * f;
      player.set(X, 0, zgz(Y)); player.y = floorHeight(player.z, player.x, zgy(z0 + (z1 - z0) * f) + 0.5);
      const focus = player.clone().add(vec(0, 1.5, 0));
      for (let h = 0; h < 24; h++) for (const dy of [-1.4, -0.8, -0.2, 0.6, 1.6]) {
        const a = (h / 24) * Math.PI * 2, desired = focus.clone().add(vec(Math.sin(a) * 3.4, dy, Math.cos(a) * 3.4));
        zoneCamera(focus, desired);
        res.cam.tried++;
        let bad = false;
        for (const q of zoneSurfaces(desired.x, desired.z - ZONE.oy, false)) if (q.Z > desired.y - ZONE.oz - 0.25 && q.Z < desired.y - ZONE.oz + 1.6) bad = true;
        if (bad) { res.cam.under++; if (res.cam.where.length < 6) res.cam.where.push(`${s[0]} f${f} h${h} dy${dy}`); }
      }
    }
  }
  return res;
}
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL)
        await pg.wait_for_function("() => typeof begin === 'function' && !document.getElementById('begin').disabled", timeout=90000)
        r = await pg.evaluate(JS)
        await b.close()
    fails = []
    for k, v in r["feet"].items():
        print("%-9s %s" % (k, json.dumps(v)))
        if v["walked"] < 4: print("   (start spot blocked, skipped)")
    c = r["cam"]
    print("worst at:", json.dumps(r.get("at")))
    print("camera: %d tried, %d under a stair %s" % (c["tried"], c["under"], c["where"]))
    if c["under"]: fails.append("camera under a stair %d times" % c["under"])
    fails += ["page error: " + e for e in errs]
    print("FAILURES:\n  " + "\n  ".join(fails) if fails else "all pass")
asyncio.run(main())
