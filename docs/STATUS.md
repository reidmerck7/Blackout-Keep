# Blackout Keep · Status

Read this first in every session. Update it before you finish.

**Current build:** 0.4.0 (review branch `review/officer-040`, which contains 0.2.2 and 0.3.0; none are on main yet)
**Main branch:** 0.2.0 (commit 28feca4), live at https://reidmerck7.github.io/Blackout-Keep/
**Preview a review build without downloading:** `https://raw.githack.com/reidmerck7/Blackout-Keep/<commit>/index.html` (Claude posts the link with each build)
**Lead:** Claude · **Contractor:** GPT-6.2 Astra (via Reid) · **Director:** Reid
**Plan:** Blackout Keep — Project Plan and Workflow (Claude doc, link in the Claude project)

## Sprint goal (winter break)

The first hour of the game: the gatehouse descent and Iven's chapel plus one more area and boss,
with the officer and Iven rebuilt on real skeletons.

## In progress

| Task | Owner | State |
| --- | --- | --- |
| Dodge fixes from the 0.2.1 review (stairs, sword, torch, glare) | Claude | Done in 0.2.2, waiting for Reid's playtest |
| Concept art: officer and Iven turnarounds | Astra | Done |
| Officer model: textured, rigged, in game | Claude | Done in 0.3.0 |
| Officer movement and weapons (mocap locomotion, sword, grips) | Claude | Done in 0.4.0, waiting for Reid's playtest |
| Officer attacks redesigned (Elden Ring pacing) | Claude | Next (0.5) |
| Iven: model, clapper weapon, new moves | Claude | After the attacks (0.6) |
| GitHub access for Claude | Reid | Done; Claude pushes review branches |

## Next

1. Reid playtests 0.2.2 on the Mac (flat floor, stairs both ways, wall, torch carried and planted).
2. Iven through the same pipeline; then his moves on the new skeleton.
3. Move set on the new rig; camera and lock-on for large targets.
4. Design bible doc 1: Dungeon and bosses.

## Decisions

- Gameplay first: the lore is the world's texture, not a script. Bosses fit the world and serve the lore.
- Engine stays Three.js in desktop Chrome; revisit at the end of Phase 1 if 60 fps fails on the M2.
- One shared humanoid skeleton for the officer, Iven and human-sized enemies; giants use it scaled.
- Dodge travel stays 2.59 m (Reid, Dec 6).
- Controller support: later, not a priority.
- Sword in the right hand. Combat pacing close to Elden Ring. Iven's weapon: the great bell's clapper, chained to his yoke.
- Builds go to review branches; Reid merges to main.

## How to check motion

Serve the repo (`python3 -m http.server 8000`), then:
- `python3 tools/review/check_roll.py` — floor clearance for body, hands, sword and torch on flat floor,
  both stair directions and the wall, plus travel and the largest per-frame joint jump.
- `python3 tools/review/roll_sheet.py OUT [forward|stairs|blocked|left|stand]` — side and rear contact sheets.
Both need Python with `playwright` and Chrome (`CHROME=/path/to/chrome` or `--chrome`).
