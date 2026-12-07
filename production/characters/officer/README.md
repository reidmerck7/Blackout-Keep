# Relief officer: model pipeline

The game model is the Rodin officer: see `rodin/README.md` (bake, rig, pose test). The Rodin source export is in the
Claude project files, not the repo.

`Officer_front/left/back.png` are the concept turnaround (`Officer_right.png` is the left view mirrored).

In the game, `src/characters/officer-model.js` builds the control joints the animation code drives and hangs
the skin bones from them (arms lowered from the A-pose to hanging).
