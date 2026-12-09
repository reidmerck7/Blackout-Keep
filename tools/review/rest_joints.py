"""Joint ranges while seated at the campfire (0.40.3; Reid: "make sure his body doesn't contort in a way the
human skeleton shouldn't"). Rests at the fire, then runs every readjustment (FIDGETS, officer-rest.js) to
each side while he sits on the log; at 120 Hz it measures every seated frame against human ranges and
prints the worst value of each:
  knee flexion <= 150 deg, never hyperextended (knee in front of the hip-ankle line when bent)
  hip: torso-to-thigh angle >= 50 deg (no folding the thigh into the chest), thigh out to the side <= 40 deg
  elbow flexion <= 150 deg, the elbow never in front of the shoulder-hand line (no backward bend)
  spine: trunk lean <= 55 deg from vertical, side bend <= 20 deg; neck vs chest <= 50 deg
  ankles >= 3 cm over the stone; biggest per-frame jump of any joint (pops) < 7 cm at 120 Hz
  (a swinging foot in the ordinary walk start peaks at ~5.8 cm a frame)
usage: python3 tools/review/rest_joints.py   (server on :8000; V=1 prints the worst frame of each)"""
import asyncio, os
from playwright.async_api import async_playwright

RUN = """(start) => { window.requestAnimationFrame = () => 0; localStorage.clear(); begin(); window.keeperAI = () => {};
  const V = (o) => o.getWorldPosition(new THREE.Vector3()), deg = (r) => r * 180 / Math.PI;
  const ang = (a, b) => deg(a.angleTo(b));
  reset(); player.set(start[0], 0, start[1]); player.y = floorHeight(player.z); knight.rig.rotation.y = start[2];
  for (let k = 0; k < 60; k++) { clock += 1/120; update(1/120); pose(1/120); }
  interact();
  for (let k = 0; k < 240; k++) { clock += 1/120; advanceRest(1/120); pose(1/120); }
  const worst = {}, at = {}, keep = (k, v, stage) => { if (worst[k] === undefined || v > worst[k]) { worst[k] = v; at[k] = stage; } };
  const queue = []; for (const kind of Object.keys(FIDGETS)) for (const sd of [-1, 1]) queue.push([kind, sd]);
  let prev = null, frames = 0, cur = null;
  for (let i = 0; i < 120 * 40 && (queue.length || cur); i++) {
    clock += 1/120;
    const F = officerAnim.fidget;
    if (F && !F.kind) { cur = queue.shift(); if (cur) Object.assign(F, { kind: cur[0], side: cur[1], t: 0, wait: 99 }); }
    if (F && !F.kind && !queue.length) cur = null;
    advanceRest(1/120); pose(1/120);
    if (restSitAmount() < 1) continue;
    knight.rig.updateMatrixWorld(true);
    const st = (officerAnim.fidget && officerAnim.fidget.kind ? officerAnim.fidget.kind + (officerAnim.fidget.side > 0 ? '+' : '-') + '@' + officerAnim.fidget.t.toFixed(2) : 'still'), y = knight.rig.rotation.y;
    const fwd = new THREE.Vector3(Math.sin(y), 0, Math.cos(y)), up = new THREE.Vector3(0, 1, 0);
    const C = knight.ctrl, hips = V(C.hips), neck = V(C.neck), chest = V(C.chest), head = V(C.head), fl = floorHeight(player.z);
    const trunk = neck.clone().sub(hips);
    keep('trunk lean', ang(trunk, up), st);
    const side = new THREE.Vector3(Math.cos(y), 0, -Math.sin(y));
    keep('side bend', Math.abs(deg(Math.asin(trunk.clone().normalize().dot(side)))), st);
    keep('neck vs chest', ang(head.clone().sub(neck), neck.clone().sub(chest)), st);
    const pts = [];
    knight.legs.forEach((l) => {
      const h = V(l.thigh), k = V(l.shin), a = V(l.ankle), th = k.clone().sub(h), sh = a.clone().sub(k);
      const flex = ang(th, sh); keep('knee flexion', flex, st);
      if (flex > 10) { const t = k.clone().sub(h).dot(a.clone().sub(h)) / a.clone().sub(h).lengthSq(); const off = k.clone().sub(h.clone().lerp(a, t));
        keep('knee bent backward (m)', -off.dot(fwd), st); }
      keep('hip fold (180 - torso/thigh)', 180 - ang(trunk, th), st);
      keep('thigh out to side', Math.abs(deg(Math.asin(th.clone().normalize().dot(side)))) * (Math.sign(th.dot(side)) === Math.sign(l.s) ? 1 : 0), st);
      keep('ankle under 3 cm (m)', 0.03 - (a.y - floorHeight(a.z)), st);
      pts.push(h, k, a);
    });
    knight.arms.forEach((m) => {
      const s = V(m.upper), e = V(m.lower), h = V(m.hand);
      keep('elbow flexion', ang(e.clone().sub(s), h.clone().sub(e)), st);
      const t = e.clone().sub(s).dot(h.clone().sub(s)) / Math.max(1e-6, h.clone().sub(s).lengthSq()), off = e.clone().sub(s.clone().lerp(h, t));
      keep('elbow in front of line (m)', off.dot(fwd), st);
      pts.push(e, h);
    });
    pts.push(hips, head);
    if (prev) { const dj = pts.map((p, j) => p.distanceTo(prev[j])); const m = Math.max(...dj); keep('per-frame jump (m)', m, st + ' joint ' + dj.indexOf(m)); }
    prev = pts.map((p) => p.clone()); frames++;
  }
  return { worst, at, frames, ended: !queue.length };
}"""
LIMITS = {"knee flexion": 150, "knee bent backward (m)": 0.0, "hip fold (180 - torso/thigh)": 130, "thigh out to side": 40,
          "elbow flexion": 150, "elbow in front of line (m)": 0.05, "trunk lean": 55, "side bend": 20, "neck vs chest": 50,
          "ankle under 3 cm (m)": 0.0, "per-frame jump (m)": 0.07}
STARTS = {"seated, every readjustment": [-1.3, 16.6, 3.0]}

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"),
                                    args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(os.environ.get("URL", "http://localhost:8000/index.html"))
        await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && assetsReady", timeout=120000)
        fails = 0
        for name, start in STARTS.items():
            r = await pg.evaluate(RUN, start)
            print(f"{name}: {r['frames']} seated frames, all readjustments run: {r['ended']}")
            for k, lim in LIMITS.items():
                v = r["worst"].get(k)
                ok = v is not None and v <= lim
                fails += not ok
                extra = f"  at {r['at'].get(k)}" if (os.environ.get("V") or not ok) else ""
                print(f"  {'ok  ' if ok else 'FAIL'} {k:30s} {v if v is None else round(v, 3):>8} (limit {lim}){extra}")
        print(f"{'all within human ranges' if not fails else str(fails) + ' out of range'}; page errors: {errs or 'none'}")
        await b.close()
asyncio.run(main())
