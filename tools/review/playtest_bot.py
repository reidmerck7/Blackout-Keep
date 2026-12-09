"""Play rounds against Iven with a simple bot and report how they went.
The bot locks on, keeps the clapper's reach in mind, rolls when it sees an attack coming (after a human-ish
reaction delay), and cuts during Iven's recovery or when the slam is stuck in the grate (heavy, torch
planted). It is not a good player; it is a consistent one, so the numbers compare between builds.
0.42.0: like a person, it can't see a tracking hold coming: it rolls on the unheld timing 60% of the time
(so it rolls early into holds), drinks a flask when low, and throws a heavy into some openings, so Iven's
reads (iven-ai.js) get something to read. AI=old compares against the 0.41.1 AI (?iven=old).
usage: python3 tools/review/playtest_bot.py [rounds] [reaction seconds]"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
ROUNDS = int(sys.argv[1]) if len(sys.argv) > 1 else 3
REACT = float(sys.argv[2]) if len(sys.argv) > 2 else 0.3
BOT = r"""
([seed, react]) => {
  window.requestAnimationFrame = () => 0;
  try { begin(); } catch (e) {}
  reset(true); mode = 'play'; phase = 'walk';
  // The rotunda (0.23.0) moved the bench and the rope by (-1.25, -2.4); older builds start where they were.
  const [ox, oz] = typeof RING === 'undefined' ? [0, 0] : [-1.25, -2.4];
  player.set(0.6 + ox, 0, -2.8 + oz); keeper.set(-1.75 + ox, 0, -6.05 + oz); knight.rig.rotation.set(0, Math.PI, 0);
  // How often the officer is pinned against the room's edge (within 0.6 m of where collision stops him).
  const edgeGap = () => typeof RING === 'undefined'
    ? Math.min(5.52 - Math.abs(player.x), player.z + 9.25)
    : (RING.wall - 0.48) - Math.hypot(player.x - RING.x, player.z - RING.z);
  startDuel();
  let s = seed; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const log = { pinned: 0, hitsTaken: {}, dodges: 0, dodgedClean: 0, cuts: 0, heavies: 0, hitsLanded: 0, openings: 0, grate: 0, time: 0, result: 'timeout', hpTrace: [] };
  let seen = null, dodgedThis = false, plantedOnce = false, lastHp = hp, lastHits = bossHits, lastMoveHits = 0;
  const dt = 1 / 60;
  const hold = (k, on) => (on ? keys.add(k) : keys.delete(k));
  const moveKeys = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
  for (let f = 0; f < 60 * 150; f++) {
    log.time = f * dt;
    // What is Iven doing, as the player would see it (after the reaction delay)?
    const m = move, d = flatDist(player, keeper);
    if (m && seen !== m) { seen = m; dodgedThis = false; m.__seenAt = log.time; lastMoveHits = 0; m.__fooled = rnd() < 0.6; }
    moveKeys.forEach((k) => hold(k, false));
    if (!planted && !plantedOnce && d > 3) { plantTorch(); plantedOnce = true; }
    let wantDist = 2.4;
    if (m) {
      const react_ok = log.time - m.__seenAt > react;
      const strikeAt = m.wind - (m.__fooled ? m.hold || 0 : 0); // where it looks like the strike begins
      const stuck = m.stuck && m.t > m.wind + m.active;
      const recovering = m.t > m.wind + m.active + 0.05;
      if (react_ok && !dodgedThis && !recovering && m.t > strikeAt - 0.16 - rnd() * 0.08 && stamina >= 22) {
        // Roll away from the swing: back for the sweep and cast, to the side for the slam and hook.
        const k = m.type === 'slam' || m.type === 'hook' || m.type === 'shoulder' ? (rnd() < 0.5 ? 'KeyA' : 'KeyD') : 'KeyS';
        hold(k, true); dodge(); log.dodges++; dodgedThis = true;
      } else if (stuck || recovering) {
        wantDist = 1.6;
        if (d < 2.0 && !attack && stamina > 40) {
          if (stuck && planted && flatDist(player, plant) < 9) { swing(true); log.heavies++; }
          else if (rnd() < 0.15 && stamina > 60) { swing(true); log.heavies++; }
          else { swing(false); log.cuts++; }
        }
      } else if (m.type === 'sweep' && dodgedThis && m.t < m.wind + m.active) {
        hold('KeyS', true); // the sweep's second pass: keep backing off
      }
    } else if (hp < 50 && PROG.flasks > 0 && !drinkAct && !attack && !roll && (d > 3.2 || rnd() < 0.01)) { drinkFlask(); log.drinks = (log.drinks || 0) + 1;
    } else if (cooldown < 0.4 && d < 2.1 && !attack && stamina > 55 && rnd() < 0.04) { swing(false); log.cuts++; }
    // Keep the chosen distance when not rolling or attacking.
    if (!roll && !attack && !keys.has('KeyA') && !keys.has('KeyD') && !keys.has('KeyS')) {
      if (d > wantDist + 0.3) hold('KeyW', true);
      else if (d < wantDist - 0.4) hold('KeyS', true);
      else hold(rnd() < 0.5 ? 'KeyA' : 'KeyD', (f % 90) < 40);
    }
    clock += dt; update(dt); pose(dt);
    if (player.z < 7 && edgeGap() < 0.6) log.pinned += dt;
    if (hp < lastHp) { const t = m ? m.type : 'none'; log.hitsTaken[t] = (log.hitsTaken[t] || 0) + 1; if (dodgedThis) log.hitDuringDodgeMove = (log.hitDuringDodgeMove || 0) + 1; }
    lastHp = hp;
    if (bossHits > lastHits) log.hitsLanded += bossHits - lastHits;
    lastHits = bossHits;
    if (f % 120 === 0) log.hpTrace.push([Math.round(log.time), Math.round(hp), Math.round(guard)]);
    if (phase === 'choice') { log.result = 'won'; break; }
    if (mode === 'film' || hp <= 0) { log.result = 'died'; break; }
  }
  log.pinned = +log.pinned.toFixed(1); log.grate = grateBreaks; log.hp = Math.round(hp); log.guard = Math.round(guard); log.moves = moveIndex;
  if (typeof ivenAI !== 'undefined') { const S = ivenAI.stats; log.ai = { ev: S.evades, fl: S.flask, wh: S.whiff, rr: S.rollReads, re: S.retreats, st: S.strings, th: S.thirds }; }
  return log;
}
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        for r in range(ROUNDS):
            pg = await b.new_page(); await pg.goto(os.environ.get("URL", "http://localhost:8000/index.html") + ("?iven=" + os.environ["AI"] if os.environ.get("AI") else "")); await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=60000); await pg.wait_for_timeout(1500)
            res = await pg.evaluate(BOT, [r * 977 + 13, REACT])
            print(json.dumps(res))
            await pg.close()
        await b.close()
asyncio.run(main())
