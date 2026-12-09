"""Chin tuck through the dodge roll, as numbers (0.38.0).
Run `python3 -m http.server 8000` from the repo root first.
usage: python3 -I tools/review/roll_tuck.py
Prints roll phase, head pitch relative to the upper chest (+ = chin to chest), chest tilt from vertical
(0-180, folds past upside down) and head height above the floor. Target (ER dodge roll): tucked
>40 deg by phase 0.14, held through the floor contact, still bowed ~45 deg at 0.82, level by 0.93."""
from playwright.async_api import async_playwright
JS = """
() => {
  window.requestAnimationFrame = () => 0;
  try { begin(); } catch (e) {}
  mode = 'play';
  player.set(0, 0, 2.2); knight.rig.rotation.set(0, Math.PI, 0); cameraYaw = 0;
  const step = (dt) => { clock += dt; update(dt); pose(dt); };
  for (let i = 0; i < 40; i++) step(1/60);
  keys.add('KeyW'); dodge(); keys.clear();
  const dur = roll, out = [];
  const c = knight.officerModel ? knight.ctrl : null;
  const Q = () => new T.Quaternion();
  while (roll > 0) {
    step(1/60);
    const n = 1 - roll / dur;
    knight.rig.updateMatrixWorld(true);
    const chestQ = c.upperChest.getWorldQuaternion(Q()), headQ = c.head.getWorldQuaternion(Q());
    const rel = chestQ.clone().invert().multiply(headQ);
    const e = new T.Euler().setFromQuaternion(rel, 'XYZ');
    // body pitch in world: chest up vector vs world up
    const up = new T.Vector3(0,1,0).applyQuaternion(chestQ);
    const hp = c.head.getWorldPosition(new T.Vector3()), hip = c.hips.getWorldPosition(new T.Vector3());
    out.push([+n.toFixed(2), +(e.x*57.3).toFixed(0), +(Math.acos(up.y)*57.3).toFixed(0), +(hp.y - floorHeight(hp.z)).toFixed(2)]);
  }
  return out;
}
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width":400,"height":300})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("http://localhost:8000/index.html")
        await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel", timeout=90000)
        await pg.wait_for_timeout(1000)
        r = await pg.evaluate(JS)
        print("n, head-vs-chest pitch deg (+=?), chest tilt from vertical deg, head height")
        for row in r[::2]: print(row)
        print(errs[:3])
        await b.close()
asyncio.run(main())
