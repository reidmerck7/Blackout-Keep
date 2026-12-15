"""Zone 1 lore (0.49.0, lore.js + voice.js). Serve the repo (python3 -m http.server 8000), then:
    python3 tools/review/lore.py
1. Placement: every crew lamp, ghost and written piece stands on a floor of its room; wall pieces hang on a
   wall (a wall right behind them, open floor in front) and can be read from that floor.
2. Use: light a lamp with the torch in hand (refused while it is planted), the ghost rises, speaks (a stand-in
   voice that ends on cue here), the knock plays after the pump hand, the ghost fades, the lamp stays lit through
   a save and reload; a piece opens the reading card and E closes it; walking off closes it too.
3. The old greybox notes are gone from the pickups; no page errors.
Prints a summary and the failures only."""
import asyncio, os, json
from playwright.async_api import async_playwright

URL = os.environ.get("URL", "http://localhost:8000/index.html")
JS = r"""
() => {
  window.requestAnimationFrame = () => 0;
  localStorage.clear(); begin(); mode = 'play';
  const out = { fails: [], ghosts: LORE.ghosts.length, lamps: LORE.lamps.length, pieces: LORE.pieces.length, place: [] };
  const D = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
  const stand = (X, Y, Z) => { player.set(X, Z + ZONE.oz, Y + ZONE.oy); player.y = floorHeight(player.z, player.x, Z + ZONE.oz + 0.3); ZONE.fallV = 0; for (let i = 0; i < 3; i++) update(1 / 60); };
  const floorZ = (X, Y, Z) => floorHeight(Y + ZONE.oy, X, Z + ZONE.oz + 0.3) - ZONE.oz;
  const segs = (Z) => zoneSegsFor(Z);
  // 1. placement
  for (const L of LORE.lamps) {
    const fz = floorZ(L.X, L.Y, L.Z);
    if (Math.abs(fz - L.Z) > 0.25) out.fails.push(`lamp ${L.id} floor ${fz.toFixed(2)} vs ${L.Z}`);
    for (const f of L.ghostsBuilt) {
      const gz = f.rig.position.y - ZONE.oz;
      if (Math.abs(gz - L.Z) > 0.3) out.fails.push(`ghost of ${L.id} stands at Z ${gz.toFixed(2)}`);
      const p = zonePushOut(f.rig.position.x, f.rig.position.z - ZONE.oy, segs(L.Z), 0.3);
      if (p && Math.hypot(p[0] - f.rig.position.x, p[1] - (f.rig.position.z - ZONE.oy)) > 0.05) out.fails.push(`ghost of ${L.id} inside a wall`);
    }
    const p = zonePushOut(L.X, L.Y, segs(L.Z), 0.15);
    if (p && Math.hypot(p[0] - L.X, p[1] - L.Y) > 0.05) out.fails.push(`lamp ${L.id} inside a wall`);
    out.place.push(L.id);
  }
  for (const P of LORE.pieces) {
    const d = D[P.look];
    const ax = P.X + d[0] * 0.9, ay = P.Y + d[1] * 0.9;
    const fz = floorZ(ax, ay, P.Z);
    if (Math.abs(fz - P.Z) > 0.25) out.fails.push(`piece ${P.id}: no floor in front (Z ${fz.toFixed(2)})`);
    const wallish = ['carved', 'board', 'paper'].includes(P.kind) && !P.floor;
    if (wallish && !zoneCrosses(ax, ay, P.X - d[0] * 0.6, P.Y - d[1] * 0.6, segs(P.Z))) out.fails.push(`piece ${P.id}: no wall behind it`);
    stand(ax, ay, P.Z);
    const n = loreNearest();
    if (n !== P) out.fails.push(`piece ${P.id}: from its floor, E finds ${n ? n.id : 'nothing'}`);
    out.place.push(P.id);
  }
  // 2. use
  const S = () => PROG.zone.lore;
  let said = null, done = null;
  const realSay = voiceSay;
  voiceSay = (id, at, cb) => { said = id; done = cb; VOICE.cur = { id }; };
  const L = LORE.lamps.find((l) => l.id === 'V3');
  stand(L.X + 0.6, L.Y, L.Z);
  planted = true;
  const refused = loreInteract();
  planted = false;
  const prompt = lorePrompt();
  const ok = loreInteract();
  let peak = 0;
  for (let i = 0; i < 120; i++) { loreUpdate(1 / 60); peak = Math.max(peak, L.ghostsBuilt[0].skin.material.opacity); }
  const speaking = said === 'V3' && L.ghostsBuilt[0].rig.visible;
  VOICE.cur = null; done && done();
  let gone = false;
  for (let i = 0; i < 60 * 8; i++) { loreUpdate(1 / 60); if (!L.ghostsBuilt[0].rig.visible) { gone = true; break; } }
  out.use = { refusedWhilePlanted: !refused, prompt, lit: ok && L.lit, said, peak: +peak.toFixed(2), speaking, gone, saved: S().lamps.includes('V3') };
  // silent scene
  const L2 = LORE.lamps.find((l) => l.id === 'S3');
  stand(L2.X + 0.5, L2.Y + 1.6, L2.Z); said = null;
  loreLight(L2, true);
  let t = 0, seen = 0;
  for (; t < 12 * 60; t++) { loreUpdate(1 / 60); if (L2.ghostsBuilt.every((f) => f.rig.visible)) seen++; if (t > 60 && !L2.ghostsBuilt[0].rig.visible) break; }
  out.silent = { ghosts: L2.ghostsBuilt.length, shownSec: +(seen / 60).toFixed(1), endsSec: +(t / 60).toFixed(1), spoke: said };
  // reload keeps the lamps
  saveProgress(); const saved = localStorage.getItem('blackoutKeep.save');
  for (const x of LORE.lamps) x.lit = false;
  loadProgress && loadProgress(); zoneLoadState();
  out.reload = LORE.lamps.filter((x) => x.lit).map((x) => x.id);
  // reading card
  const W = LORE.pieces.find((p) => p.id === 'W3');
  stand(W.X, W.Y - 1.0, W.Z);
  loreInteract(); const opened = LORE.card && LORE.card.style.display === 'block';
  loreInteract(); const closed = LORE.card.style.display === 'none';
  loreInteract(); stand(W.X, W.Y - 6, W.Z); loreUpdate(1 / 60); const walkedOff = LORE.card.style.display === 'none';
  out.card = { opened, closed, walkedOff, read: S().read.slice() };
  out.notes = zonePickups.filter((p) => p.kind === 'note').length;
  voiceSay = realSay;
  return out;
}
"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL)
        await pg.wait_for_function("() => typeof begin === 'function' && !document.getElementById('begin').disabled", timeout=90000)
        await pg.wait_for_function("() => LORE.ghosts.length > 0", timeout=60000)
        r = await pg.evaluate(JS)
        await b.close()
    fails = r["fails"]
    print("built: %d lamps, %d ghosts, %d written pieces" % (r["lamps"], r["ghosts"], r["pieces"]))
    print("placement checked: %s" % " ".join(r["place"]))
    print("use: " + json.dumps(r["use"]))
    u = r["use"]
    if not (u["refusedWhilePlanted"] and u["lit"] and u["said"] == "V3" and u["peak"] > 0.25 and u["speaking"] and u["gone"] and u["saved"]):
        fails.append("lamp use " + json.dumps(u))
    print("silent scene: " + json.dumps(r["silent"]))
    s = r["silent"]
    if not (s["ghosts"] == 3 and 3 < s["shownSec"] < 7 and s["spoke"] is None):
        fails.append("silent scene " + json.dumps(s))
    print("after reload, lit: %s" % r["reload"])
    if sorted(r["reload"]) != ["S3", "V3"]:
        fails.append("reload lost the lamps")
    print("card: " + json.dumps(r["card"]))
    c = r["card"]
    if not (c["opened"] and c["closed"] and c["walkedOff"] and "W3" in c["read"]):
        fails.append("card " + json.dumps(c))
    if r["notes"]:
        fails.append("old notes still in the pickups")
    if r["ghosts"] != 12:
        fails.append("expected 12 ghosts, built %d" % r["ghosts"])
    for e in errs:
        fails.append("page error: " + e)
    print("FAILURES:\n  " + "\n  ".join(fails) if fails else "all pass")

asyncio.run(main())
