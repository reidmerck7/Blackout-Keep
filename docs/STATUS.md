# Blackout Keep · Status

Read `docs/HANDOFF.md` first in a new chat, then this. Update both before you finish.

**Current build:** 0.23.0 on main (bell rotunda arena on top of the 0.22.1 chapel props, merged Dec 8)
**Main branch:** 0.23.0, live at https://reidmerck7.github.io/Blackout-Keep/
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

## Next

Done and merged (details in CHANGELOG): Rodin officer and Iven, sword, shield, strafe, attacks rework and
follow-ups, deaths, cutscenes, finger bones, hit feedback, lighting, environment quick win, stone kit, chapel
hero props (0.22.1) and the arena rework (0.23.0: the bell rotunda from Astra's layout, project files arena/).

1. **Iven closes distance** (Reid, Dec 8, after 0.23.0): the round room makes it easy to keep away from him.
   He should close fast; Reid suggests a supernatural leap: jumps very high toward you, hovers a moment, slams down.
2. **Destructible props** (Reid, Dec 8): props break on contact with the officer, Iven, or attacks. The baked
   pews are gone since 0.23.0; the breakables are the furniture glb pieces placed in chapel-hero-props.js.
3. **Environment to souls quality** (plan: project files environment/environment-plan.md): next kit pieces
   (chipped columns/arches, doorways), then set dressing. Lighting stays as is (0.23.0 only steepened the moon
   to fall through the oculus).
4. **Music** (Reid, Dec 8): current track becomes pause/rest/campfire/title music; add a quieter exploration
   track and a separate boss-fight track.
5. Explore posture (0.26.1, review/explore-posture-0260): upright walk/sprint, longer sprint stride, walk stride
   fix (no foot snap) and straighter stance leg. Awaiting Reid's preview. Tune in `UPRIGHT` (officer-anim.js); check with `tools/review/explore_posture.py`.
6. Officer motion: stepping in attacks, turn-in-place and start/stop clips; starting sideways from standing
   slides ~0.9 m (add a first turn-step).
7. Design bible doc 1: dungeon and bosses (before any second area).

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
