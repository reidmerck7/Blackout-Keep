# Blackout Keep · Status

Read `docs/HANDOFF.md` first in a new chat, then this. Update both before you finish.

**Current build:** 0.21.1 on main (stone kit + perf pass, merged Dec 8); review 0.22.1 (Rodin hero props + Blender furniture, review/rodin-props-0220)
**Main branch:** 0.21.1, live at https://reidmerck7.github.io/Blackout-Keep/
**Preview a review build without downloading:** `https://raw.githack.com/reidmerck7/Blackout-Keep/<commit>/index.html` (Claude posts the link with each build)
**Lead:** Claude · **Contractor:** GPT-6.2 Astra (via Reid) · **Director:** Reid
**Plan:** Blackout Keep — Project Plan and Workflow (Claude doc, link in the Claude project)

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

000000. Environment to souls quality (Reid approved Dec 8, plan: project files environment/environment-plan.md):
   (1) quick win 0.20.0 MERGED: new 2K stone, surface pass, decals, depth haze; (2) stone kit: 0.21.1 MERGED Dec 8 (displaced slate walls
   and flagstone floor via production/environments/kit/stone_kit.py); next kit pieces: chipped columns/arches,
   doorways, stairs; (3) hero props: Astra is drawing turnarounds (brief: project files
   environment/astra-props-brief.md). Reid finds Rodin by hand tedious: build furniture/stone props in Blender
   from Astra's sheets, Rodin (API, Reid's key, never stored) only for the statue once the network allows it;
   (4) set dressing. Lighting stays as is.
   Review 0.22.x (review/rodin-props-0220): Rodin altar, brazier, statue, double door (Hyper3D API works from
   cloud threads; key only allows Gen-2.5-Low, 0.5 credit/job; keep credits for future bosses/arenas) and Blender
   furniture from Astra's sheet (pews, broken pew, bench, sconces, candle stands, debris). After merge the
   stone-kit owner drops the baked pews/bench from chapel_props.py and rebakes.

00000. Merged 0.19.1 (Dec 8, review/hit-feedback-0191): bloody slash sounds, red tinge when struck, hitstop freeze, flinch + hit-interrupt, camera kick, blood/sparks. Tune after Reid plays it.

0000. Merged 0.19.0 (Dec 8): officer finger bones, fingers wrap the sword grip / torch shaft (officer-hands.js).

000. Merged 0.18.0 (Dec 8): authored officer death (stagger back, look down, fall backward, lie still).

0. Merged 0.17.0 (Iven motion pass, refs in docs/design/animation-method.md section 5). 0.18.1 adds the rising bell,
   whirling bell and falling bell (both phases, can be held), plus harder pacing; bell rush and toll ring left out on purpose (overlap).

0. Merged 0.18.5 (Dec 8): attack rework. Merged 0.19.3 (Dec 8): the attack follow-ups (shield-out cut pose, cut2 finish away from the head,
   heavy free-hand release, sprint attack held level at chest height). sprintHeavy left as is.

00. Merged 0.16.2 (Dec 7): deaths (collapse.js, bodies still once down) + cutscene walking + Iven waking in the ending.
- Review 0.15.0 (deaths: `src/animation/collapse.js`). Open threads in parallel: strafe (0.13.x), shield (0.14.x),
  cutscene walking (0.16.0, will use `collapseRest` / `collapseRelease` for Iven waking in the ending).
  Known: after Iven lands his legs can shuffle a little before he goes still.
0. Merged 0.14.2: old knight/keeper models and unused assets removed; "Enter the keep" waits for the real
   models. Open branches (light 0.14.1, attacks, deaths, cutscenes) rebase onto it; only docs/build-number conflicts.

0. Starting sideways from standing still slides (~0.9 m): add a first turn-step so the hips don't rotate over planted feet. Then the attack rework (docs/design/animation-method.md).

0. Shield (0.14.0, on top of strafe 0.13.2): merges together with strafe after Reid's preview. Attacks with the shield out still use the old free-arm pose.

0. Review 0.13.1 (sword grip fit). New sword merged in 0.13.0; Rodin source zip 920d0a5e-... is in the project files, not the repo.

1. Merged 0.12.1 (Rodin Iven at 2.25 m, new clapper, seated/rising/ending on the new body, wrist-catch shot,
   AI retune). Known: the sweep is still his most dangerous move for the bot; the coat stretches a little
   between hem and boot on long steps.
2. (Hit-interrupt done in 0.19.1.) Stepping in attacks; turn-in-place and start/stop clips for the officer.
3. Design bible doc 1: Dungeon and bosses (before any second area).
   Armor: plan in `docs/design/armor-and-equipment.md` (removable slots later).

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
- `python3 tools/review/check_transitions.py` — pops, planted-foot slide and floor clearance across state changes.
- `python3 tools/review/attack_sheet.py OUT [combo|heavy|cut1|duel]` — attack contact sheets plus per-frame numbers.
- `python3 tools/review/attack_gif.py OUT.gif [combo|heavy|cut1|duel] [camera yaw]` — the attack in motion.
All need Python with `playwright` and Chrome (`CHROME=/path/to/chrome` or `--chrome`).
