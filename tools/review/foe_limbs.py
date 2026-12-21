"""Leg and arm plausibility per move (0.55.0, Reid: the Gaoler's legs bug out, his body slides over planted feet past
what's possible, arms contort; fodder unchanged).
usage: python3 tools/review/foe_limbs.py [TYPE=G|W|T|C] [moves=all of that type's moves]
Runs each move against the officer at 60 Hz (plus 'walk' toward him and 'turn' 150 deg on the spot) and prints, per move:
  anchor  worst gap (cm) between a planted foot's ankle and its floor anchor, AFTER every later pass (limits, hands)
  slide   worst planted-ankle travel along the floor (cm, target < 3)
  stretch worst hip-to-ankle distance / leg length (1.00 = locked straight; over 0.99 = the leg ran out of reach)
  hang    worst hips-past-support: flat distance from the hips to the nearer planted foot / leg length (over ~0.75 the
          body has slid beyond what the planted feet can hold)
  knee    frames the knee points more than 60 deg away from its foot (a twisted or flipped leg)
  kpop    frames a knee's world motion changes by over 3.5 cm/frame in one frame: a pop, not a fast leg
  twist   worst summed twist down an arm (upper arm + forearm about their bones, deg; over ~150 reads as a wrung arm)
  behind  frames an upper arm points behind the back and above the shoulder line (contorted)
  epop    frames an elbow or hand jumps more than 12 cm / 25 cm in one frame relative to the chest
Summary only."""
import asyncio, os, sys
from playwright.async_api import async_playwright

TYPE = os.environ.get("TYPE", "G")
MOVES = sys.argv[1].split(",") if len(sys.argv) > 1 else None
JS = """([type, moves]) => { window.requestAnimationFrame = () => 0; localStorage.clear(); begin(); reset(); mode = 'play';
  const V = THREE.Vector3, Q = THREE.Quaternion;
  const pool = FOES.filter((x) => x.type === type && x.f);
  const e = type === 'G' ? FOES.find((x) => x.id === 'G8') : pool[0]; const out = {};
  const step = () => { hitStop = 0; hp = 1e9; update(1 / 60); foesPose(1 / 60); };
  injure = () => null; if (typeof knockPlayer !== 'undefined') knockPlayer = () => {};
  e.active = true;
  const list = moves || [...e.D.moves, 'walk', 'turn'];
  const c = e.f.ctrl, legs = e.f.legs || [];
  const wp = (o) => o.getWorldPosition(new V());
  const twistOf = (bone) => { const q = bone.quaternion, a = bone.children[0] ? bone.children[0].position.clone().normalize() : new V(0, 1, 0);
    const d = q.x * a.x + q.y * a.y + q.z * a.z; let t = 2 * Math.atan2(d, q.w); if (t > Math.PI) t -= 2 * Math.PI; if (t < -Math.PI) t += 2 * Math.PI; return t; };
  for (const k of list) {
    foesReset(); e.active = true; e.state = 'fight'; e.cool = 99; e.lastSeen = 1e9; e.hp = 999; e.feet = null;
    const dist = k === 'walk' ? 9 : 2.4;
    player.set(e.p.x + Math.sin(e.yaw) * dist, e.p.y, e.p.z + Math.cos(e.yaw) * dist);
    for (let i = 0; i < 20; i++) step(); e.cool = 99;
    const y0 = e.yaw;
    let m0 = null;
    if (k !== 'walk' && k !== 'turn') { foeStartMove(e, k); m0 = e.move; }
    const r = { anchor: 0, slide: 0, stretch: 0, hang: 0, knee: 0, kpop: 0, twist: 0, behind: 0, epop: 0, n: 0 };
    let last = null;
    for (let i = 0; i < 600; i++) {
      if (k === 'turn') { if (i > 100) break; e.cool = 99; e.state = 'fight'; e.yaw = y0 + 2.6 * Math.min(i, 50) / 50; }
      else if (k === 'walk') { if (i > 150) break; e.cool = 99; }
      else if (e.state !== 'attack' && e.state !== 'evade' || e.move !== m0) break;
      step(); e.f.rig.updateMatrixWorld(true); r.n++;
      const hipC = wp(c.hips), chC = wp(c.chest);
      const now = { hipC, chC, ank: legs.map((l) => wp(l.ankle)), knee: legs.map((l) => wp(l.shin)), hip: legs.map((l) => wp(l.thigh)),
        el: [wp(c.forearmL), wp(c.forearmR)], hand: [wp(c.handL), wp(c.handR)] };
      const len = legs.map((l) => wp(l.thigh).distanceTo(wp(l.shin)) + wp(l.shin).distanceTo(wp(l.ankle)));
      const planted = legs.map((l, j) => e.feet && e.plantW > 0.99 && e.feet[j] && !e.feet[j].sw);
      legs.forEach((l, j) => {
        r.stretch = Math.max(r.stretch, now.hip[j].distanceTo(now.ank[j]) / len[j]);
        const fr = e.move && e.state === 'attack' && foeLegFree(e.move.k)[j]; if (fr && e.move.t > fr[0] - 0.05 && e.move.t < fr[1] + 0.1) planted[j] = false; // a kick's own leg
        if (planted[j]) { const a = e.feet[j].p; r.anchor = Math.max(r.anchor, Math.hypot(now.ank[j].x - a.x, now.ank[j].z - a.z));
          if (last && last.pl[j]) { const d = Math.hypot(now.ank[j].x - last.ank[j].x, now.ank[j].z - last.ank[j].z); last.acc[j] += d; r.slide = Math.max(r.slide, last.acc[j]); } }
        // knee direction vs foot facing
        const hk = now.knee[j].clone().sub(now.hip[j]), ha = now.ank[j].clone().sub(now.hip[j]).normalize();
        const kd = hk.sub(ha.multiplyScalar(hk.dot(ha))); kd.y = 0;
        const toe = c[j === 0 ? 'toeR' : 'toeL'] || c[j === 0 ? 'toeL' : 'toeR'], fw = toe ? wp(toe).sub(now.ank[j]) : new V(Math.sin(e.yaw), 0, Math.cos(e.yaw)); fw.y = 0;
        if (kd.length() > 0.03 && fw.length() > 0.02) { if (kd.normalize().dot(fw.normalize()) < 0.5) { r.knee++; if (r.knee < 8) (r.kdbg = r.kdbg || []).push([i, j, +(Math.acos(kd.dot(fw)) * 57.3).toFixed(0), +(e.hipYaw || 0).toFixed(2), +e.v.toFixed(2), +(e.plantW || 0).toFixed(2), e.state]); } }
        now.kv = now.kv || []; now.kv[j] = last ? now.knee[j].clone().sub(last.knee[j]) : new V(); now.hv = last ? now.hipC.clone().sub(last.hipC) : new V();
        if (last && last.kv && now.kv[j].distanceTo(last.kv[j]) > 0.035) { r.kpop++; if (r.kpop < 6) (r.dbg = r.dbg || []).push([+(e.move ? e.move.t : i / 60).toFixed(2), +(e.plantW || 0).toFixed(2), e.feet ? e.feet.map((ft) => (ft.sw ? 1 : 0)).join('') : '-', j, +e.v.toFixed(2), +(now.kv[j].distanceTo(last.kv[j]) * 100).toFixed(1), +(last.hv ? now.hv.distanceTo(last.hv) * 100 : 0).toFixed(1)]); }
      });
      const pl = planted.map((p, j) => (p ? j : -1)).filter((j) => j >= 0);
      if (pl.length) { const hp0 = wp(c.hips); r.hang = Math.max(r.hang, Math.min(...pl.map((j) => Math.hypot(hp0.x - now.ank[j].x, hp0.z - now.ank[j].z) / len[j]))); }
      // arms
      const sL = wp(c.upperArmL), sR = wp(c.upperArmR), up = wp(c.neck).sub(wp(c.hips)).normalize(), right = sR.clone().sub(sL).normalize(), fwd = new V().crossVectors(right, up).normalize();
      // pick the forward sign that faces the way the feet face
      if (fwd.dot(new V(Math.sin(e.yaw), 0, Math.cos(e.yaw))) < 0) fwd.negate();
      [['L', sL], ['R', sR]].forEach(([s, sh], j) => {
        const tw = Math.abs(twistOf(c['upperArm' + s]) + twistOf(c['forearm' + s])) * 57.3; r.twist = Math.max(r.twist, tw);
        const ua = now.el[j].clone().sub(sh).normalize(); if (ua.dot(fwd) < -0.45 && ua.dot(up) > 0.1) r.behind++;
        if (last && (now.el[j].clone().sub(now.chC).distanceTo(last.el[j].clone().sub(last.chC)) > 0.12 || now.hand[j].clone().sub(now.chC).distanceTo(last.hand[j].clone().sub(last.chC)) > 0.25)) r.epop++;
        if (tw > 150) r['tw' + s] = (r['tw' + s] || 0) + 1;
      });
      const acc = last ? last.acc.map((a, j) => (planted[j] && last.pl[j] ? a : 0)) : [0, 0];
      last = { ...now, pl: planted, acc };
    }
    out[k] = r;
  }
  return out; }"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 320, "height": 240})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(os.environ.get("URL", "http://localhost:8000/index.html"))
        await pg.wait_for_function("() => typeof begin === 'function' && !document.getElementById('begin').disabled", timeout=90000)
        if os.environ.get("PRE"): await pg.evaluate("() => { " + os.environ["PRE"] + " }")
        r = await pg.evaluate(JS, [TYPE, MOVES])
        await b.close()
    print(f"{TYPE}: move      frames anchor slide stretch hang knee kpop twist behind epop")
    bad = 0
    for k, v in r.items():
        flag = v["anchor"] > 0.03 or v["slide"] > 0.03 or v["stretch"] > 0.99 or v["hang"] > 0.75 or v["knee"] or v["kpop"] or v["twist"] > 150 or v["behind"] or v["epop"]
        bad += bool(flag)
        print("%s %-9s %6d %5.0f %5.0f %7.2f %4.2f %4d %4d %5.0f %6d %4d %s" % ("!" if flag else " ", k, v["n"], v["anchor"] * 100, v["slide"] * 100, v["stretch"], v["hang"], v["knee"], v["kpop"], v["twist"], v["behind"], v["epop"], ("wrung L%d R%d" % (v.get("twL", 0), v.get("twR", 0))) if v["twist"] > 150 else ""))
    if os.environ.get("DEBUG"):
        for k, v in r.items():
            if v.get("dbg"): print(k, v["dbg"])
            if v.get("kdbg"): print("knee", k, v["kdbg"])
    print(f"{bad}/{len(r)} moves flagged; errors: {errs[:3]}")

asyncio.run(main())
