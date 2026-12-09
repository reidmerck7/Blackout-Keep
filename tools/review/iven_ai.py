"""Iven's move-choice AI (0.42.0, iven-ai.js): scripted situations, each checked for the expected answer.
Serve the repo on :8000 first.
usage: python3 tools/review/iven_ai.py            (scenarios, PASS/FAIL per line)
       python3 tools/review/iven_ai.py reach      (reach and time to contact per move, for AI_MOVES)
Scenarios run 20 seeds each and report how often he answered as planned:
  flask-near / flask-mid / flask-far: the officer drinks at 2 m / 3.5 m / 7 m with Iven free
  whiff: a light cut that misses 2.6 m in front of him
  heavy: a heavy started 2.2 m in front of him (evade, counter)
  roll-habit: the officer rolls 0.45 s before contact five times; then the next holdable move holds
  down: officer knocked down: nothing starts
  string: three cuts chained 2.4 m in front of him: he evades (0.43.0)
  peck: one cut into his recovery from a sweep lands
  fair: every wind-up he starts across all scenarios is >= 0.45 s"""
import asyncio, os, sys, json
from playwright.async_api import async_playwright
URL = os.environ.get("URL", "http://localhost:8000/index.html")
MODE = sys.argv[1] if len(sys.argv) > 1 else "scenarios"
SETUP = r"""
window.requestAnimationFrame = () => 0;
try { begin(); } catch (e) {}
let seed = 1; ivenRand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const dt = 1 / 60;
const at = (d) => { reset(true); mode = 'play'; phase = 'duel'; locked = true; hp = 100; stamina = 100;
  keeper.set(RING.x, 0, RING.z + 2); player.set(RING.x, 0, RING.z + 2 - d);
  iven.rig.rotation.y = direction(keeper, player); knight.rig.rotation.y = direction(player, keeper);
  move = null; cooldown = 0.6; ivenAIReset(); for (const k in ivenAI.stats) if (typeof ivenAI.stats[k] === 'number') ivenAI.stats[k] = 0; };
const run = (sec, each) => { for (let t = 0; t < sec; t += dt) { clock += dt; update(dt); pose(dt); if (each && each(t)) return t; } return null; };
let minWind = 9;
const watchWind = () => { if (move && !move.step && move.t < 0.02 && move.type !== 'punish') minWind = Math.min(minWind, move.wind); };
"""
SCEN = SETUP + r"""
() => {
  const out = {};
  const N = 20;
  const tally = (name, fn) => { let ok = 0; const notes = {}; for (let i = 0; i < N; i++) { seed = 7 + i * 131; const r = fn(); if (r === true) ok++; else notes[r] = (notes[r] || 0) + 1; } out[name] = [ok, N, notes]; };
  const drink = (d) => () => { at(d); PROG.flasks = 2; run(0.05); drinkFlask(); let what = null;
    run(1.6, () => { watchWind(); if (move && !what) what = move.step ? move.type : move.type; return false; });
    return ivenAI.stats.flask > 0 ? true : 'none:' + (what || '-'); };
  tally('flask-near', drink(2));
  tally('flask-mid', drink(3.5));
  tally('flask-far', drink(7));
  const ev = IVEN_AI.evade.p, ec = IVEN_AI.evade.chained; IVEN_AI.evade.p = IVEN_AI.evade.chained = [0, 0]; // the whiff on its own (an evade would answer it first)
  tally('whiff', () => { at(3.4); run(0.05); swing(false); cooldown = 2; const k0 = keeper.clone(); // he stands his ground until the cut is spent
    run(1.0, () => { if (attack) keeper.copy(k0); watchWind(); }); return ivenAI.stats.whiff > 0 ? true : attack && attack.hit ? 'landed' : 'none'; });
  IVEN_AI.evade.p = ev; IVEN_AI.evade.chained = ec;
  tally('heavy', () => { at(2.2); cooldown = 3; plantTorch(); run(1.2); cooldown = 0.6; ivenAIReset(); swing(true); let ev = false;
    run(1.6, () => { watchWind(); if (move && move.evade) ev = true; return false; });
    return ev ? true : 'no-evade'; });
  // 0.43.0: a string of cuts gets dodged by the second; a lone peck into his recovery mostly lands.
  tally('string', () => { at(2.4); cooldown = 9; run(0.05); swing(false); let n = 0;
    run(2.0, (t) => { if (attack && attack.time > 0.45 && n < 3) { swing(false); n++; } return ivenAI.stats.evades > 0; });
    return ivenAI.stats.evades > 0 ? true : 'no-evade'; });
  tally('peck', () => { at(2.2); hp = 1e6; cooldown = 99; chooseMove('sweep', { noChain: true }); move.queue = null; const m = move;
    run(4, () => move === m && m.t > m.wind + m.active + 0.05); const b0 = bossHits; swing(false);
    run(1.0, () => { hurt = 0; return false; }); return bossHits > b0 ? true : 'missed'; });
  tally('roll-habit', () => { at(2.0); hp = 1e6; let rolls = 0, held = null, after = 0;
    run(30, () => { watchWind(); hurt = 0;
      const m = move;
      if (m && !m.step && AI_MOVES[m.type] && m.t < m.wind) {
        const contact = m.wind + Math.max(0, AI_MOVES[m.type].hit - m.baseWind);
        if (!roll && rolls < 5 && !m.__r && contact - m.t < 0.45) { m.__r = 1; stamina = 100; dodge(); rolls++; }
        if (rolls >= 5 && m.t < 0.02 && AGILITY.holds[m.type] && ++after <= 4 && m.hold > (held || 0)) held = m.hold;
        if (after >= 4) return true;
      }
      return false; });
    return held > 0.12 ? true : 'reads:' + ivenAI.stats.rollReads; });
  tally('down', () => { at(2.0); knockPlayer(keeper); let started = false;
    run(1.8, () => { if (move && !move.step && move.t < 0.02 && playerDown()) started = true; return false; });
    return started ? 'attacked-while-down' : true; });
  out.fairMinWind = +minWind.toFixed(3);
  return out;
}
"""
REACH = SETUP + r"""
() => {
  const out = {};
  for (const ty of ['sweep','cast','slam','shoulder','hook','upswing','whirl','leap']) {
    const row = [];
    for (let d = 1.0; d <= 6.01; d += 0.25) {
      at(d); hp = 1e6; cooldown = 99; chooseMove(ty, { noChain: true, scale: 1 });
      const m = move; m.wind -= m.hold; m.hold = 0; m.queue = null; let t = 0, hitAt = null;
      while (move === m && t < 6) { cooldown = 99; clock += dt; update(dt); pose(dt); t += dt; hurt = 0; if (hp < 1e6 && hitAt === null) hitAt = +t.toFixed(2); }
      if (hitAt !== null) row.push([d, hitAt]);
    }
    out[ty] = row.length ? { max: row[row.length - 1][0], hit: row[0][1] } : null;
  }
  return out;
}
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page()
        await pg.goto(URL)
        await pg.wait_for_function("() => typeof iven !== 'undefined' && !!iven.ivenModel && !!knight.officerModel", timeout=60000)
        await pg.wait_for_timeout(1500)
        res = await pg.evaluate(REACH if MODE == "reach" else SCEN)
        if MODE == "reach":
            for k, v in res.items(): print(k, v)
        else:
            want = {"flask-near": 0.6, "flask-mid": 0.6, "flask-far": 0.6, "whiff": 0.5, "heavy": 0.4, "roll-habit": 0.5, "down": 1.0, "string": 0.7, "peck": 0.5}
            for k, w in want.items():
                ok, n, notes = res[k]
                print(("PASS" if ok / n >= w else "FAIL"), f"{k}: {ok}/{n} (want >= {int(w * 100)}%)", notes if notes else "")
            print(("PASS" if res["fairMinWind"] >= 0.449 else "FAIL"), "shortest wind-up started:", res["fairMinWind"], "s (want >= 0.45)")
        await b.close()
asyncio.run(main())
