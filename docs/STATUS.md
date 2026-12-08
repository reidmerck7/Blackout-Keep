# Blackout Keep · Status

Read `docs/HANDOFF.md` first in a new chat, then this. Update both before you finish.

**Current build:** 0.31.0 on review/perf-0310 (performance pass, waiting for Reid); 0.27.0 on main (upright explore walk/sprint and smooth movement while turning the camera; merged Dec 8) (0.25.0 music split)
**Main branch:** 0.27.0, live at https://reidmerck7.github.io/Blackout-Keep/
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
| Performance pass for High on Reid's M2 (plan: project files perf/perf-plan.md) | Claude | 0.31.0 on review/perf-0310, waiting for Reid |

## Next

Done and merged (details in CHANGELOG): Rodin officer and Iven, sword, shield, strafe, attacks rework and
follow-ups, deaths, cutscenes, finger bones, hit feedback, lighting, environment quick win, stone kit, chapel
hero props (0.22.1), the arena rework (0.23.0: the bell rotunda from Astra's layout, project files arena/) and
Iven's long-range "Falling sky" leap (0.24.2; tuning in SKY, iven-skyfall.js).

1. **Destructible props** (Reid, Dec 8): props break on contact with the officer, Iven, or attacks. The baked
   pews are gone since 0.23.0; the breakables are the furniture glb pieces placed in chapel-hero-props.js.
2. **Environment to souls quality** (plan: project files environment/environment-plan.md): stone kit part 2
   (0.30.0, review/stone-kit2-0300, waiting for Reid's review; plan: project files environment/kit-pieces-plan.md):
   chipped cut stones, drum columns (one damaged), voussoir arches, kit doorways, worn stair slabs, wall-foot
   fragments; lightmap 2048. Next: heavier set dressing (bones, cloth, chains, roots, cobwebs, wax) as its own
   build. Lighting stays as is (0.23.0 only steepened the moon to fall through the oculus).
3. **Music** (Reid, Dec 8): explore and boss tracks done in 0.25.0 (merged). Still to do: the
   campfire/rest state plays the chapel theme once a rest system exists (Reid: keep in plan, not now).
4. Explore posture + camera turn (0.27.0, merged to main Dec 8): upright walk/sprint
   (0.26.x, Reid: "looks great") and smooth movement while turning the camera.
   Tune in `UPRIGHT` (officer-anim.js), `VIEW_YAW_RATE` (movement.js), `STEER_RATE` (simulation.js); check
   with `tools/review/explore_posture.py` and `tools/review/camera_turn.py`.
5. Officer motion: stepping in attacks, turn-in-place and start/stop clips; starting sideways from standing
   slides ~0.9 m (add a first turn-step).
6. Design bible doc 1: dungeon and bosses (before any second area).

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
