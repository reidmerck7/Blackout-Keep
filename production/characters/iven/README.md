# Iven: model pipeline

1. Concept turnaround (ChatGPT image generation) → `Iven_front/left/back.png`; `Iven_side.png` is the left view mirrored.
2. Shape: Tencent Hunyuan3D-2mv, front + left + back → `iven_raw_hunyuan.glb` (untextured, 262k faces).
3. `iven_texture.py` — scale to 2.05 m (top of the head), decimate to 30k faces, project the four views by
   surface normal (sharp blend, power 10, so the face doesn't ghost), bake `iven_color.png`. Figure bounds per
   view are in `iven_bbox.json` (measured against the grey backdrop).
4. `iven_rig.py` — the shared skeleton fitted to his proportions, plus four two-bone coat chains
   (front/back × left/right) hanging from the hips. Heat weights for the body, then rules: the yoke and its
   hoops are rigid on the upper chest; nothing near the torso below the shoulders follows the arms (lantern,
   strap); the coat skirt is weighted to the coat chains (blended across the centre seams, a little thigh near
   the waist) and handed over gradually to the shins at the boot tops. Exports `assets/characters/iven.glb`.
5. `iven_posetest.py` — renders a stride / arms-down test pose to check the weights.

Run with Blender's Python (`pip install bpy`, then `python3 -I script.py`). The paths at the top of each script
point at the working folder used when the model was made.

In the game: `src/characters/iven-model.js` (control joints, coat springs), `src/combat/iven-clapper.js`
(the clapper and its simulated chain), `src/combat/iven-moves.js` (authored moves) and
`src/animation/iven-anim.js` (walk, ready stance, moves, blending).
