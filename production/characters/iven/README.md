# Iven: model pipeline

The game model is the Rodin Iven: see `rodin/README.md` (bake, rig, pose
test). The Rodin source export is in the Claude project files, not the repo.

`Iven_front/left/back.png` are the concept turnaround (`Iven_side.png` is the left view mirrored).

In the game: `src/characters/iven-model.js` (control joints, coat springs), `src/combat/iven-clapper.js`
(the clapper and its simulated chain), `src/combat/iven-moves.js` (authored moves) and
`src/animation/iven-anim.js` (walk, ready stance, moves, blending).
