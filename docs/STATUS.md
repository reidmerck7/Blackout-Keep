# Blackout Keep · Status

Read `docs/HANDOFF.md` first in a new chat, then this. Update both before you finish.

**Current build:** 0.55.8 on review/captions-0556 = 0.55.6 captions + N to skip, the zone fixes (stair camera, greybox markers removed) and the Gaoler thread's 0.55.7 (smoother Gaoler, grip lift, throw hoist, harder), on top of 0.55.4. Known: rooms 4-9 still have crates and barrels baked into the room shells, so they can't break (only rooms 1-3 were rebaked in 0.54.0). Older: 0.55.4 on review/zone1-loot-0540 (loot 0.54.0 + draft 0.52.5 + Gaoler 0.53.x + enemy animation revamp 0.55.0-0.55.3, merged Dec 21); testing branch review/zone1-enemies-0470; main is 0.45.2
**Main branch:** 0.45.1, live at https://reidmerck7.github.io/Blackout-Keep/
**Preview a review build without downloading:** `https://raw.githack.com/reidmerck7/Blackout-Keep/<commit>/index.html` (Claude posts the link with each build)
**Lead:** Claude · **Contractor:** GPT-6.2 Astra (via Reid) · **Director:** Reid
**Plan:** Blackout Keep — Project Plan and Workflow (Claude doc, link in the Claude project)
**Token budget / Astra relay workflow:** `docs/HANDOFF.md`, "Token budget and Astra"

## Sprint goal (winter break)

The first hour of the game: the gatehouse descent and Iven's chapel plus one more area and boss,
with the officer and Iven rebuilt on real skeletons.

## In progress

| Task | Owner | State |
| --- | --- | --- |
| Concept art: officer and Iven turnarounds | Astra | Done |
| Officer model: textured, rigged, in game | Claude | Done in 0.3.0 |
| Officer movement and weapons (mocap locomotion, sword, grips) | Claude | Done in 0.4.0, on main |
| Officer attacks redesigned (Elden Ring pacing) | Claude | Done in 0.5.1, on main |
| Iven: model, clapper weapon, new moves | Claude | Done, on main (0.9.0) |
| Rodin officer (paid tool): game-ready model with PBR | Claude | Done, on main (0.11.3) |
| Rodin Iven (model, rig, 2.25 m, new clapper, scenes, AI retune, wrist catch) | Claude | Done, on main (0.12.1) |
| GitHub access for Claude | Reid | Done; Claude pushes review branches |
| Performance pass for High on Reid's M2 (plan: project files perf/perf-plan.md) | Claude | Done, on main (0.31.0) |

## Next

0. **Natural enemy animation** 0.55.0 on review/foe-anim-0550 (plan: project files enemy-revamp/anim-natural-plan.md, approved Dec 17): planted feet, knee hinge IK, pivots, arm twist cap, hand-off crossfade. Check tools/review/foe_limbs.py. 0.55.1 Gaoler moves (foe-gaoler-retime.js). 0.55.2 Watchman, 0.55.3 Thrower (foe-motion.js FOE_MOTION, check foe_motion.py) + Crawler planted trot (foeCrawlFeet). NEXT: Reid's playtest; then into the zone 1 draft. Open: Crawler sprint slip, knee pops in Gaoler hop/charge moves, Watchman strafe-backpedal switch. Was: 0.55.3 Thrower + Crawler on the Gaoler method.
0. **Enemy awareness** 0.53.4 (foe-aware.js: sight cone, hearing by action, suspicious/engaged, backstab, pacing). Next: bring the fodder animation to the Gaoler standard (HANDOFF "Enemy animation method").
0. **Gaoler rework** 0.53.4 on review/gaoler-0530 (0.53.4 faster low-to-high sweep; 0.53.3 free arm pendulum, gsnare + ggrab, harder; 0.53.2 joint locks GAOLER_ROM, check tools/review/gaoler_joints.py; 0.53.1 motion pass: foe-gaoler-motion.js, check tools/review/gaoler_motion.py; test start ?at=gaoler; fitted rig + spring bones, planted footwork, hanging hook, gback/gwhip/gturn/gcharge, chains, grab finishers). Awaiting Reid's playtest; goes into the zone 1 draft when OK.
0. **Zone 1 loot, decor and breakables** (plan: project files zone1-loot/plan.md, approved by Reid Dec 16, charms
   included) on review/zone1-loot-0540. 0.54.0 breakables: 275 props (zone1_breakables.py kit, zone1_break_place.py
   placement, src/world/zone-breakables.js runtime on breakables.js; check tools/review/zone_break.py). Rerun
   zone1_layout.py -> zone1_break_place.py after layout edits. NEXT: 0.54.1 loot (3 chest tiers, padlocked coffers,
   kneel-open, item card + 4-slot belt, corpses, hidden alcoves, trap coffer, rune purses, iron darts, 3 charms in 1
   slot, rune retune), 0.54.2 decor rooms 1-5, 0.54.3 decor rooms 6-9 + perf. Rebase on the Gaoler rework when it lands.
0. **Zone 1 final rough draft** 0.52.0 on review/zone1-draft-0520 (parry 0.50.1 + Gaoler retime + lore, plan: project files lore/zone1-draft-plan.md): Elian questline and Iven fight (elian.js), 36 Elian/Iven voices + voice rooms, ghost animation, chests + ember jars + ward resin (chests.js), rune tuning + Iven level scaling (progress.js IVEN_LEVEL), stairs feet + camera, column, levers, coffin fix. Checks: tools/review/lore.py, chests.py, elian.py, zone_stairs.py, zone_route.py, foes.py. 0.52.1 merged Gatefront 0.51.0-0.51.3. 0.52.4 officer lean by speed (run ~8 deg, sprint ~19.5, `UPRIGHT.runBack`; Reid approved the run Dec 16). NEXT: Reid's playtest; then onto the testing branch.
0. **Parry + Tab lock-on** (plan: project files parry/plan.md, approved; Astra: parry/astra-output). 0.49.2 lock-on on
   review/lockon-0492 (check tools/review/lock_on.py); 0.49.3 parry + 3-parry stance break + riposte on
   review/parry-0493, both rebased onto the Gaoler 0.50.0 as 0.50.1 on review/parry-0501 (src/combat/parry.js `PARRY`, OFFICER_MOVES.riposte, check tools/review/parry.py). Awaiting
   Reid's playtest; both go onto the testing branch review/zone1-enemies-0470 when he OKs (not main).
0. **Enemy revamp** 0.50.1 (Gaoler with Astra G6-G9 timings, fireballs, shield fix; next: Gatefront plan, project files enemy-revamp/gatefront-plan.md, awaiting Reid) on review/zone1-enemies-0470 (plan: project files enemy-revamp/plan.md): weapon hitboxes
0. **Enemy revamp** 0.51.1 (Gatefront builds 1-2: reactions, commitment, collapse deaths, ER strafe, soldier brain, alerts, officer shield on Watchmen; next 0.51.2-3 attacks, then the Gaoler rework with his own fitted rig (Reid chose it; plan: project files enemy-revamp/gaoler-rework-plan.md); plan: project files enemy-revamp/gatefront-plan.md, approved) on review/zone1-enemies-0470 (plan: project files enemy-revamp/plan.md): weapon hitboxes
0. **Enemy revamp** 0.51.2 (Gatefront builds 1-3: reactions, commitment, collapse deaths, ER strafe, soldier brain, alerts, officer shield on Watchmen, Astra-timed Watchman attacks, foe sound; next 0.51.3 Thrower/Crawler, then the Gaoler rework with his own fitted rig (Reid chose it; plan: project files enemy-revamp/gaoler-rework-plan.md); plan: project files enemy-revamp/gatefront-plan.md, approved) on review/zone1-enemies-0470 (plan: project files enemy-revamp/plan.md): weapon hitboxes
0. **Enemy revamp** 0.51.3 (Gatefront builds 1-4 done: reactions, commitment, collapse deaths, ER strafe, soldier brain, alerts, officer shield on Watchmen, Astra-timed Watchman attacks, foe sound, Thrower T2 flare, Crawler bite-and-shake; next: then the Gaoler rework with his own fitted rig (Reid chose it; plan: project files enemy-revamp/gaoler-rework-plan.md); plan: project files enemy-revamp/gatefront-plan.md, approved) on review/zone1-enemies-0470 (plan: project files enemy-revamp/plan.md): weapon hitboxes
   (foe-strike.js), Astra timings (foe-timing.js), planted feet (foe-feet.js), sword/knife arm paths (foe-hands.js).
   Checks: tools/review/foe_hits.py, foe_feet.py, foes.py. NEXT: Gaoler fight 0.50.x (plan section 4, approved by Reid
   Dec 15; Astra brief enemy-revamp/astra-gaoler-brief.md for chain moves); Crawler feet (not planted yet); strafe
   circling still uses the forward walk with hips turned. Parry + lock-on live in their own thread (0.49.2+).
0. **Zone 1 enemies** 0.48.1 on review/zone1-enemies-0470 (0.47.1 foe AI, foe-brain.js `FOE_AI`; 0.48.0 art pass; 0.48.1 entrances from ZONE1.staging, `FOE_BUSY` poses; 0.48.3 easier, +10 attacks, modelled gear foe-gear.glb; 0.48.5 Crawler Rodin body (crawler.glb), Gaoler body ready (gaoler.glb), Astra timings in project files zone1-enemies/astra-output; NEXT: enemy animation revamp after Astra's walk; main 0.45.2 merged in) (on top of the greybox branch) (plan: project files zone1-enemies/plan.md, approved).
   No merge to main until art AND enemies are in (Reid). Built: foes.js framework, Watchman / Crawler / Thrower on
   the hollowed officer body, 43 fodder by role, density check in zone_route.py. Tune `FOE`, `FOE_TYPES`,
   `FOE_MOVES`, `CINDER` (foes.js), poses `FOE_CARRY` / `FOE_KEYS` (foe-anim.js), placements in
   zone1_layout.py (ENEMIES rows carry role + group; rerun it). Checks: tools/review/foes.py, zone_route.py.
   Next: 0.47.1 Gaoler (Rodin Low body + Blender chain-hook, fog-sealed fight in rooms 8 and 5) and the Crawler's
   Rodin body, both from Astra's turnarounds (brief: zone1-enemies/astra-enemies-brief.md, Reid relays); 0.47.2
   Reid's feedback + Astra's move timings.
0a. **Zone 1 art** 0.48.0 merged onto review/zone1-enemies-0470 (plan: project files zone1-art/plan.md). All 9 rooms
   Blender-built + baked, 67 props, entrance staging table, perf culling. 0.48.4: doors/portcullises/water/lids. Next:
   Astra prop turnarounds
   (brief zone1-art/astra-zone1-art-brief.md), perf pass 2 on Reid's M2.
0. **Zone 1 greybox** 0.46.2 on review/zone1-greybox-0460, awaiting Reid (0.46.0: "looks good"; 0.46.1 spiral + roofs; 0.46.2 perf + spiral flicker).
   Art pass musts (Reid): closed shells with no gaps (corner/junction kit pieces, lathed spiral tower, leak check),
   hallways not square tubes (arches, ribs, uneven widths), perf: chapel culled deep in the zone, never toggle lights.
   Reid: it must not feel like a walking simulator, "exploration where you have to fight for each step forward".
   Density rule for the enemies thread: an encounter, pickup or hazard every ~15-20 m of path; ~35-40 fodder on
   the critical+branch paths instead of 22 (ambushes, drop-ins, archers covering approaches, pairs at doors). Layout data and fixes:
   production/environments/zone1/zone1_layout.py (rerun with `python3 -I`, then `python3 build.py`); runtime
   src/world/zone.js + zone-interact.js; check tools/review/zone_route.py. Then: enemies (framework + Watchman,
   Crawler, Thrower, Gaoler; markers already placed), then art per branch (0.47.0 rooms 1-3 + bell tower,
   0.48.0 rooms 4-5, 0.49.0 rooms 6-9), then level scaling / rune tuning. Plan: project files zone1/plan.md.
0. **Officer walk + stairs + ER speeds** 0.45.2 merged Dec 14 (Reid).
   Default move is now the run (3.05), sprint 4.6, C toggles the 1.75 walk (`MOVE`, simulation.js). Walk: `WALK`
   (officer-walk.js, `?walk=old` for A/B); stairs: `STAIR` + `officerStairs` (officer-anim.js). Check
   `tools/review/officer_walk.py`. Known: explore run start with a 180 turn slides 0.33 m. Re-check Iven
   balance against the faster sprint and zone 1 pacing (~15 min between bosses) against the faster default.

0. **Slimmer officer chest + V taper** 0.45.1 merged Dec 14 (to tune, re-run
   production/characters/officer/slim/chest_slim.py with new SZ/SX on the main-0.44.5 officer.glb to tune; never run it twice on the same file).

0. **Campfire music** 0.44.0 merged Dec 9: "Ember" rest loop + kindle/rise veil stings
   (production/score_rest.py; score.js `SCORE.ember`, `scoreSting`). Music queue after it: none open.
0. **Systems slice** 0.40.4 merged Dec 9: runes, levels, campfire rest behind an ER-style transition screen
   (seated on the log, leaning on his knees, an occasional stretch; `SIT`/`FIDGETS` in officer-rest.js, check `rest_joints.py`),
   flasks, rune drop/recovery, save. Tune `STAT`, `RUNES`, `RUNE_FINDS`, `FLASK` (progress.js), `REST`/`REST_TIPS` (rest.js),
   `CAMPFIRE` (campfire.js). sword.js `injure`/`resolveHit` carry the Guard/Might multipliers on top of 0.39.0's `IVEN_DAMAGE`. Rune rewards get tuned after the damage/agility/AI passes. Check `tools/review/systems.py`.

Done and merged (details in CHANGELOG): Rodin officer and Iven, sword, shield, strafe, attacks rework and
follow-ups, deaths, cutscenes, finger bones, hit feedback, lighting, environment quick win, stone kit, chapel
hero props (0.22.1), the arena rework (0.23.0), Iven's "Falling sky" leap (0.24.2), music split (0.25.0),
explore posture + camera turn (0.27.0), held items kept across deaths (0.32.2), and on Dec 8: Iven's knockout (0.28.0; tune `IVEN_KO` in
iven-knockout.js, `KO_VIEW` in follow.js, `IVEN_WAKE_ROLL` in film-walk.js), destructible props (0.29.0;
breakables.js, register with `breakable(...)` in chapel-hero-props.js, tune `BREAK`, check
`tools/review/breakables.py`), stone kit part 2 (0.30.0; plan: project files environment/kit-pieces-plan.md; column damage made readable in 0.32.1, merged) and
the performance pass (0.31.0; F3 / `?perf` readout, `tools/review/perf_probe.py`).

0. **Iven move-choice AI** 0.43.0 merged Dec 9 (AI 0.42.0 + damage balance 0.42.1 + chain spin and more dodging; Reid: "that feels incredible"). Planned, not built: boss numbers hold at each boss's recommended level, with an under-level penalty (design bible section 4). Officer damage: `opening` in officer-moves.js; spin: `ORBIT` (iven-anim.js), `moves.chainspin`; dodging: `IVEN_AI.evade`.
   src/combat/iven-ai.js: tune `IVEN_AI` (react, evade, flask, whiff, rollRead, retreat, passive, temperature,
   risk), reach table `AI_MOVES`, follow-ups `AI_FLOWS`. `?iven=easy|hard|old`. Checks: `tools/review/iven_ai.py`,
   bot `playtest_bot.py` (AI=old to compare). Plan: project files iven-ai/plan.md.
0. **Iven agility pass** 0.41.1 (0.41.0 + closer Falling sky and difficulty knobs) merged Dec 9 (Reid: "I love it"; still "much too easy", AI thread 0.42.0 next).
   Tune `AGILITY` (iven-agility.js: holds, chain gap, cooldown, hops/glide/skip chances), lengths in
   bellkeeper.js `moves`, keys in iven-moves.js (`tell`, `wave`, `spans`). Check `tools/review/iven_agility.py`.
   Next: move-choice AI (Luke: damage + self-preservation). Gehrman's two-hit leap noted for it.
0. **Iven damage rebalance** 0.39.0 merged Dec 9. Tune `IVEN_DAMAGE` (bellkeeper.js). Reid: "a bit too
   easy" after it; he expects the agility/drama pass and the move-choice AI (next, in that order) to fix that.
0. **Roll chin tuck**: 0.38.0 merged Dec 9. Head keys `rollHead` in
   dive-roll.js (ER dodge roll ref aRRBR4JKEBA ~301 s); check `tools/review/roll_tuck.py`.
0. **Input buffer**: 0.34.0 merged Dec 9: presses live 0.2 s (`INPUT.buffer`,
   sword.js), held buttons count, earlier roll out of lights. Check `tools/review/input_buffer.py`.
0. **Yoke check + player knockdown** 0.35.0 merged Dec 9. Tune `KNOCK`
   (knockdown.js), `SKY.afterUp` (iven-skyfall.js), the shoulder keys (iven-moves.js). Next from Luke's playtest
   (one thread each): agility pass, then move-choice AI (damage rebalance is 0.39.0).
0. **3-hit punish** 0.37.0 merged Dec 9. Tune `PUNISH` (iven-punish.js),
   keys `IVEN_MOVES.punish`, arms `PUNISH_ARMS` (iven-anim.js). Check `tools/review/punish.py`.
1. **Set dressing**: 0.33.0 merged Dec 9. To change it, edit
   `production/props/chapel/dressing_build.py` (layout tables at the bottom), rerun it (`python3 -I`, ~1 min),
   then `python3 build.py`; check with `tools/review/dressing.py`. Rerun after any chapel rebake.
2. **Destructibles follow-ups** (optional): settled debris that can be kicked again, stone props (closed
   chunks), more breakable props from set dressing.
3. **Performance follow-ups** (optional, if Balanced/High still dip on the M2): low-poly shadow stand-ins for
   the two characters (their ~95k triangles are drawn into all six faces of the torch shadow), and a lighter
   shaft depth pass. Dynamic resolution was offered and declined for now.
4. **Music**: the campfire/rest state plays the chapel theme once a rest system exists (Reid: not now).
5. Officer motion: 0.32.0 merged Dec 8 (turn in place by steps, starts without skating; check
   `tools/review/officer_motion.py`). Left: ER "Sprint to pivot" reference
   (aRRBR4JKEBA 1:31) and a braking step on stops if Reid still sees a slide.
6. Design bible doc 1: dungeon and bosses, zone 1 draft in `docs/design/dungeon-and-bosses.md` (Dec 9, awaiting Reid's approval; next: systems vertical slice).

Known: Iven's legs can shuffle a little after he lands before going still; his coat stretches between hem and
boot on long steps; the sweep is his most dangerous move for the bot.

## Decisions

- Iven circles and gives ground between attacks (Reid, Dec 7); his attack timings and hit windows stay as they were.
  Reid is open to new attacks for Iven.

- Locked-on sideways movement is a hip-turned run (Elden Ring strafe run), legs never cross (Reid, Dec 7). Dodge costs 11 stamina (Reid, Dec 7). Officer attacks get reworked with the same method (docs/design/animation-method.md).

- The torch is mainly an exploration mechanic; the fighters always read: a brighter room (more ambient fill), a soft moon, and a fill + rim on the characters themselves. No flare-up of light sources when a fight starts (Reid, Dec 7).

- Gameplay first: the lore is the world's texture, not a script. Bosses fit the world and serve the lore.
- Engine stays Three.js in desktop Chrome; revisit at the end of Phase 1 if 60 fps fails on the M2.
- One shared humanoid skeleton for the officer, Iven and human-sized enemies; giants use it scaled.
- Dodge travel stays 2.59 m (Reid, Dec 6).
- Controller support: later, not a priority.
- Sword in the right hand. Combat pacing close to Elden Ring. Iven's weapon: the great bell's clapper, chained to his yoke.
- Attack speed as in 0.5.0 is right; swings should commit harder (Reid, Dec 6).
- Environments are built in Blender in layers (layout, kit, materials, props, baked light, atmosphere); textures are CC0 from Poly Haven (Reid, Dec 6).
- Builds go to review branches; Reid merges to main.
- Sword hand: standard grip under the guard (Reid, Dec 7, after trying it low on the grip). Wrist stays in real ranges (wrist_check.py). Attacks use Elden Ring step-in (~0.85 m per light).
- Iven stands 2.25 m, a head over the officer (Reid, Dec 7). Clapper redesign approved (Dec 7).

## How to check motion

Serve the repo (`python3 -m http.server 8000`), then:
- `python3 tools/review/check_roll.py` — floor clearance for body, hands, sword and torch on flat floor,
  both stair directions and the wall, plus travel and the largest per-frame joint jump.
- `python3 tools/review/roll_sheet.py OUT [forward|stairs|blocked|left|stand]` — side and rear contact sheets.
- `python3 tools/review/explore_posture.py - [jitter idle walk sprint duel_run]` — explore posture and cadence numbers.
- `python3 tools/review/check_transitions.py` — pops, planted-foot slide and floor clearance across state changes.
- `python3 tools/review/attack_sheet.py OUT [combo|heavy|cut1|duel]` — attack contact sheets plus per-frame numbers.
- `python3 tools/review/attack_gif.py OUT.gif [combo|heavy|cut1|duel] [camera yaw]` — the attack in motion.
All need Python with `playwright` and Chrome (`CHROME=/path/to/chrome` or `--chrome`).
