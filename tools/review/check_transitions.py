"""Planted = within 7 mm of ankle height and not rising. Play the officer through a fixed sequence of state changes at 120 steps/s and report
pops (largest joint jump in one step, relative to the rig), foot sliding while a foot is
planted, and floor clearance. Run `python3 -m http.server 8000` from the repo root first."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
SEQ = [  # label, seconds, keys held, one-shot action
    ("idle", 0.8, [], None), ("start walk", 0.9, ["KeyW"], None), ("sprint", 1.0, ["KeyW", "ShiftLeft"], None),
    ("sprint to walk", 0.7, ["KeyW"], None), ("stop", 0.9, [], None), ("dodge from idle", 0.8, ["KeyW"], "dodge"),
    ("walk after dodge", 0.8, ["KeyW"], None), ("dodge while walking", 0.8, ["KeyW"], "dodge"),
    ("attack from walk", 0.9, ["KeyW"], "cut"), ("combo", 1.2, [], "cut2"), ("dodge out of attack", 0.8, ["KeyD"], "cutdodge"),
    ("turn walk", 1.0, ["KeyA"], None), ("idle again", 0.8, [], None),
    ("full combo", 2.4, [], "combo3"), ("walk out of combo", 0.8, ["KeyW"], None),
    ("heavy", 1.7, [], "heavy"), ("light after heavy", 1.0, [], "cut"), ("idle at end", 0.6, [], None),
]
JS = """
(seq) => {
  window.requestAnimationFrame = () => 0;
  try { begin(); } catch (e) {}
  mode = 'play'; player.set(0, 0, 4); knight.rig.rotation.set(0, Math.PI, 0); cameraYaw = 0;
  const ctrlNames = Object.keys(knight.ctrl);
  const rel = () => { knight.rig.updateMatrixWorld(true); const inv = knight.rig.matrixWorld.clone().invert();
    return ctrlNames.map(n => knight.ctrl[n].getWorldPosition(new T.Vector3()).applyMatrix4(inv)); };
  const feet = () => [knight.ctrl.footL, knight.ctrl.footR].map(b => b.getWorldPosition(new T.Vector3()));
  const step = (dt) => { clock += dt; update(dt); pose(dt); };
  for (let i = 0; i < 60; i++) step(1/120);
  const report = []; let prev = rel(), prevFeet = feet();
  for (const [label, secs, held, action] of seq) {
    keys.clear(); held.forEach(k => keys.add(k));
    if (action === 'dodge') dodge();
    if (action === 'cut') swing(false);
    if (action === 'cut2') { swing(false); }
    if (action === 'cutdodge') { swing(false); }
    if (action === 'combo3') swing(false);
    if (action === 'heavy') { if (!planted) plantTorch(); stamina = 100; swing(true); }
    let pop = 0, popAt = '', slide = 0, low = 0, buffered = false;
    const steps = Math.round(secs * 120);
    for (let i = 0; i < steps; i++) {
      if (action === 'cut2' && i === 30) swing(false);
      if (action === 'combo3' && (i === 30 || i === 100)) swing(false);
      if (action === 'cutdodge' && i === 25 && !buffered) { dodge(); buffered = true; }
      step(1/120);
      const now = rel(); now.forEach((v, k) => { const d = v.distanceTo(prev[k]); if (d > pop) { pop = d; popAt = ctrlNames[k] + ' @' + (i/120).toFixed(2) + 's'; } }); prev = now;
      const f = feet(); f.forEach((p, k) => { const h = p.y - floorHeight(p.z), rise = Math.abs(p.y - prevFeet[k].y) * 120; if (h < 0.107 && rise < 0.15 && roll === 0) { const s = Math.hypot(p.x - prevFeet[k].x, p.z - prevFeet[k].z) * 120; slide = Math.max(slide, s); } low = Math.min(low, h - 0.1); }); prevFeet = f;
    }
    report.push({ label, pop: +pop.toFixed(3), popAt, slide: +slide.toFixed(2), footBelowFloor: +low.toFixed(3) });
  }
  return report;
}
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(os.environ.get("URL", "http://localhost:8000/index.html")); await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=60000); await pg.wait_for_timeout(1500)
        rep = await pg.evaluate(JS, SEQ)
        print(f"{'state change':22s} {'pop (m/step)':>12s}  {'planted-foot slide (m/s)':>24s}  {'foot under floor':>16s}  worst joint")
        for r in rep:
            print(f"{r['label']:22s} {r['pop']:12.3f}  {r['slide']:24.2f}  {r['footBelowFloor']:16.3f}  {r['popAt']}")
        print("page errors:", errs or "none")
        await b.close()
asyncio.run(main())
