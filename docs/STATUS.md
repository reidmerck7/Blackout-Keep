# Blackout Keep · Status

Read this first in every session. Update it before you finish.

**Current build:** 0.5.1 (review branch `review/attacks-051`, built on 0.5.0; waiting for Reid's playtest)
**Main branch:** 0.4.0 (commit b390142), live at https://reidmerck7.github.io/Blackout-Keep/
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
| Officer attacks redesigned (Elden Ring pacing) | Claude | 0.5.0 approved on speed; 0.5.1 adds commitment and a higher wind-up |
| Iven: model, clapper weapon, new moves | Claude | After the attacks (0.6) |
| GitHub access for Claude | Reid | Done; Claude pushes review branches |

## Next

1. Reid playtests 0.5.1: light combo (J / left click, up to three), heavy (plant torch with F, then K / right
   click), dodge out of a swing, attacks while locked on to Iven.
2. Iven (0.6): textured and rigged on the shared skeleton, coat spring bones, the clapper on its chain, new moves.
3. Getting hit interrupts an attack; turn-in-place and start/stop clips for the officer.
4. Design bible doc 1: Dungeon and bosses.

## Decisions

- Gameplay first: the lore is the world's texture, not a script. Bosses fit the world and serve the lore.
- Engine stays Three.js in desktop Chrome; revisit at the end of Phase 1 if 60 fps fails on the M2.
- One shared humanoid skeleton for the officer, Iven and human-sized enemies; giants use it scaled.
- Dodge travel stays 2.59 m (Reid, Dec 6).
- Controller support: later, not a priority.
- Sword in the right hand. Combat pacing close to Elden Ring. Iven's weapon: the great bell's clapper, chained to his yoke.
- Attack speed as in 0.5.0 is right; swings should commit harder (Reid, Dec 6).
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
