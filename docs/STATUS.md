# Blackout Keep · Status

Read `docs/HANDOFF.md` first in a new chat, then this. Update both before you finish.

**Current build:** 0.11.4 on review/strafe-run-0114 (Elden Ring-style strafe run, dodge cost 11); main is 0.11.3
**Main branch:** 0.11.3 (commit 37680cb), live at https://reidmerck7.github.io/Blackout-Keep/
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
| Rodin officer (paid tool): game-ready model with PBR | Claude | 0.10.0 model + 0.11.0 motion fixes and glint pass, awaiting review |
| GitHub access for Claude | Reid | Done; Claude pushes review branches |

## Next

1. Review 0.11.0 (Rodin officer + motion fixes, glint, hit reactions, sidesteps, Iven rising, torch plant). Then: getting hit interrupts an attack, wrist-catch framing, stepping in attacks; then plan the dungeon and bosses.
   Armor: plan in `docs/design/armor-and-equipment.md` (glint first, then removable slots); Reid to decide on a paid 3D tool (Rodin trial suggested).
2. Next areas use the same environment layers; the kit textures and scripts carry over.
2. Iven's cutscene poses on the new body (seated, rising, the ending); tune his AI and timings to the new moves.
3. Getting hit interrupts an attack; turn-in-place and start/stop clips for the officer.
4. Design bible doc 1: Dungeon and bosses.

## Decisions

- Locked-on sideways movement is a hip-turned run (Elden Ring strafe run), feet in separate lanes, never crossing (Reid, Dec 7). Dodge costs 11 stamina (Reid, Dec 7).
- Next for the core set: compare guard idle, forward run, backpedal, starts/stops, turn in place and weapon carry against the ER light-weapon reference and list mismatches for Reid.

- Gameplay first: the lore is the world's texture, not a script. Bosses fit the world and serve the lore.
- Engine stays Three.js in desktop Chrome; revisit at the end of Phase 1 if 60 fps fails on the M2.
- One shared humanoid skeleton for the officer, Iven and human-sized enemies; giants use it scaled.
- Dodge travel stays 2.59 m (Reid, Dec 6).
- Controller support: later, not a priority.
- Sword in the right hand. Combat pacing close to Elden Ring. Iven's weapon: the great bell's clapper, chained to his yoke.
- Attack speed as in 0.5.0 is right; swings should commit harder (Reid, Dec 6).
- Environments are built in Blender in layers (layout, kit, materials, props, baked light, atmosphere); textures are CC0 from Poly Haven (Reid, Dec 6).
- Builds go to review branches; Reid merges to main.

## How to check motion

Serve the repo (`python3 -m http.server 8000`), then:
- `python3 tools/review/check_roll.py` — floor clearance for body, hands, sword and torch on flat floor,
  both stair directions and the wall, plus travel and the largest per-frame joint jump.
- `python3 tools/review/roll_sheet.py OUT [forward|stairs|blocked|left|stand]` — side and rear contact sheets.
- `python3 tools/review/check_transitions.py` — pops, planted-foot slide and floor clearance across state changes.
- `python3 tools/review/attack_sheet.py OUT [combo|heavy|cut1|duel]` — attack contact sheets plus per-frame numbers.
- `python3 tools/review/attack_gif.py OUT.gif [combo|heavy|cut1|duel] [camera yaw]` — the attack in motion.
All need Python with `playwright` and Chrome (`CHROME=/path/to/chrome` or `--chrome`).
