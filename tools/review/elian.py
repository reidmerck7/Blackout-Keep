"""Elian (0.52.0, elian.js). Serve the repo first:  python3 tools/review/elian.py
Walks the questline with the voice stubbed (each line "ends" at once): the model loads, the meeting at fire A
(E1, E1b, she sits), the catch-up while resting (C1..E3 in order), a junction cleared, the cup from R5 given
(E13, E14, she moves to C), the shirt at C (E15-E17, joined), Iven's guard +20%, the two knocks in the duel
(Iven freezes and every cut is an opening), the knockout (E23, I6, E24). Prints a summary and failures only."""
import asyncio, os, json
from playwright.async_api import async_playwright
URL = os.environ.get("URL", "http://localhost:8000/index.html")
JS = r"""
async () => {
  window.requestAnimationFrame = () => 0; localStorage.clear(); begin(); mode = 'play'; hp = 1e9;
  const out = { fails: [], said: [] };
  const said = out.said;
  voiceSay = (id, at, cb) => { said.push(id); VOICE.cur = { id }; setTimeout(() => { VOICE.cur = null; cb && cb(); }, 0); };
  const tick = async (n = 1) => { for (let i = 0; i < n; i++) { clock += 1 / 60; elianUpdate(1 / 60); zoneUpdate(1 / 60); await new Promise((r) => setTimeout(r, 0)); } };
  const stand = (X, Y, Z) => { player.set(X, Z + ZONE.oz, Y + ZONE.oy); player.y = floorHeight(player.z, player.x, Z + ZONE.oz + 0.3); ZONE.fallV = 0; update(1 / 60); };
  out.model = !!ELIAN.f;
  const S = elianState();
  stand(-18, 94, 6.84); await tick(5);
  out.room = ZONE.room;
  stand(-16.5, 95.5, 6.84); await tick(400);
  out.met = S.met; out.seated = ELIAN.pose;
  // rest at A
  const F = campfireById('A'); CAMPFIRE = F; restAct = { stage: 'menu', t: 0, from: {} };
  await tick(60);
  restAct = null;
  out.caught = S.caught;
  // junctions
  for (const J of ELIAN.junctions) { const d = ZONE_DIRS[J.look]; stand(J.X + d[0] * 0.8, J.Y + d[1] * 0.8, J.Z); if (!elianJunctionNear()) out.fails.push('junction ' + J.id + ' not reachable'); zoneInteract(); }
  out.pipes = S.pipes.slice();
  restAct = { stage: 'menu', t: 0, from: {} }; await tick(30); restAct = null; await tick(5);
  restAct = { stage: 'menu', t: 0, from: {} }; await tick(30); restAct = null; await tick(5);
  // cup
  const R5 = CHESTS.find((c) => c.id === 'R5'); stand(R5.X + R5.nx * 0.8, R5.Y + R5.ny * 0.8, R5.Z); zoneInteract();
  const L = ELIAN.logs.A; player.set(L.x - 1.2, L.y, L.z); player.y = floorHeight(player.z, player.x, L.y + 0.3); update(1 / 60); await tick(2);
  out.prompt = zonePrompt();
  zoneInteract(); await tick(400);
  out.cup = S.cup; out.at = S.at;
  // C
  const C = ELIAN.logs.C; player.set(C.x + 1.5, C.y, C.z); player.y = floorHeight(player.z, player.x, C.y + 0.3); update(1 / 60); await tick(40);
  out.joined = S.joined;
  out.guard = { solo: 0, with: +ivenMaxGuard().toFixed(1) };
  S.joined = false; out.guard.solo = +ivenMaxGuard().toFixed(1); S.joined = true;
  // the duel
  player.set(0, 0, -2); ZONE.inside = false; phase = 'walk'; startDuel(); move = null; await tick(10);
  guard = ivenMaxGuard() * 0.65; await tick(70);
  out.knock1 = { knocks: ELIAN.fight.knocks, listening: elianListening() };
  guard = ivenMaxGuard() * 0.3; await tick(200);
  out.knock2 = ELIAN.fight.knocks;
  knockOutIven(); await tick(60 * 9);
  out.ko = said.filter((x) => ['E23', 'I6', 'E24'].includes(x));
  return out;
}
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL)
        await pg.wait_for_function("() => typeof begin === 'function' && !document.getElementById('begin').disabled", timeout=90000)
        await pg.wait_for_function("() => ELIAN.ready && ZONE_MECH.ready", timeout=60000)
        r = await pg.evaluate(JS)
        await b.close()
    f = r.pop("fails")
    print(json.dumps(r))
    want = {"model": True, "met": True, "seated": "seat", "caught": 7, "cup": 2, "at": "C", "joined": True, "knock2": 2}
    for k, v in want.items():
        if r.get(k) != v: f.append("%s = %s (want %s)" % (k, r.get(k), v))
    if len(r["pipes"]) != 3: f.append("pipes " + str(r["pipes"]))
    if not r["knock1"]["knocks"] == 1 or not r["knock1"]["listening"]: f.append("knock1 " + json.dumps(r["knock1"]))
    if abs(r["guard"]["with"] / r["guard"]["solo"] - 1.2) > 0.01: f.append("guard " + json.dumps(r["guard"]))
    if r["ko"] != ["E23", "I6", "E24"]: f.append("knockout lines " + str(r["ko"]))
    for k in ["E5", "E6", "E7", "E13", "E14", "E15", "E16", "E17", "E19", "E20", "E21", "I4", "I5"]:
        if k not in r["said"]: f.append("never said " + k)
    f += ["page error: " + e for e in errs]
    print("FAILURES:\n  " + "\n  ".join(f) if f else "all pass")
asyncio.run(main())
