# Armor: glint now, removable sets later

Plan only (Dec 7, 2026). Nothing here is built yet.

## Why the armor doesn't glint today

1. **The texture has painting in it.** The officer's colour map was made by projecting the concept paintings
   onto the model. The paintings already contain their own lighting and highlights. The model has no
   separate metal or roughness information at all.
2. **One material for everything.** Steel, leather, cloth and rope share one material:
   metalness 0.18, roughness 0.74. Real steel is ~0.9 metal and 0.25-0.45 rough; cloth is 0 and 0.85+.
3. **Nothing to reflect.** Metal shows what is around it. The scene's reflection map is a painted gradient,
   so plates can't pick up the torches, candles or the moonlit window.
4. **No bloom.** Bright specular points don't spill light, so even a strong highlight reads as flat white.

## Glint (quick win, works on the current model and every future one)

- **Split the materials** into steel, leather, cloth and rope. On the current model we can derive the split
  from the colour map (steel is the low-saturation grey regions). New models will come with proper PBR maps.
  Steel: metalness 0.9, roughness 0.3-0.45, with a tiling CC0 scratch/wear map breaking up the roughness so
  highlights travel across the plates as he moves. Edge wear lighter and shinier, recesses darker and rougher.
- **Reflection probe per area**: render a cube map of the chapel from the nave once after it loads (three.js
  CubeCamera → PMREM) and use it as the environment. Plates then reflect the candles, sconces and window.
- **Bloom on highlights only** (UnrealBloomPass with a high threshold), so a torch catching a pauldron glints.
- Optional: clearcoat on polished plates; a faint rim of moonlight from the window side.

## Removable armor sets

Elden Ring's model: four slots (head, chest, arms, legs), each a separate mesh on the same skeleton.

- **Base body**: the officer without armor (gambeson, trousers, boots, hood or bare head), rigged on the
  shared skeleton. This is what shows when a slot is empty.
- **Slots**: head, chest (cuirass + pauldrons), arms (vambraces + gauntlets), legs (greaves + cuisses), plus
  a cosmetic cloak/capelet slot that is spring-simulated (this is also where the officer's cape motion lands).
- **Each piece** is its own skinned glb whose bone names match the shared skeleton. In the game, a piece
  binds to the officer's existing control joints (no new rig per piece), so every animation, IK and roll
  works with any combination.
- **No poke-through**: each piece declares which body regions it covers; those regions of the base body are
  hidden (a per-vertex region id on the body and a mask in its shader).
- **Stats**: defense, poise, weight. Total weight sets the roll (light / medium / heavy, as in Elden Ring), so
  armor choice changes how the fight feels, not just the numbers.
- **Drops and saving**: bosses drop a full set, enemies drop single pieces; an equip screen; saved in the
  browser (localStorage) with the checkpoint.

## Production pipeline per set

1. Astra: concept sheet for the set (front, side, back), and once, the unarmored base body.
2. Generate in a paid 3D tool with native PBR materials and part segmentation (see below), either the full
   armored figure split into slots, or each piece on its own.
3. Blender: fit each piece over the base body, transfer weights from the body, pose-test (the same stride and
   arms-down tests as Iven), export one glb per piece. Shared scripts under `production/characters/armor/`.
4. Game: register the set (slots, stats, drop source), check glint in the chapel, check rolls and attacks.
Once the pipeline exists, a set should take about one session.

## Should we pay for a 3D tool?

Yes, if the plan is a 5-6 hour game with 8 bosses, a dozen-plus enemy types, several armor sets and many
props, because the free route is the weakest link in the current models: rough heads and faces, painted-on
lighting, no metal/roughness maps. The paid 2026 tools produce native PBR materials, cleaner topology, part
segmentation and much finer detail. None produce a finished game character on their own; the Blender
rigging and weighting pipeline stays.

Suggested approach (see the chat of Dec 7 for current prices and sources):
- Try before paying: Rodin lets you generate for free and pay only to download, so we can judge quality on
  the officer's base body first.
- If it holds up, one month of Rodin's Creator plan for the hero pass: base body, first armor set, Iven
  regenerated. Re-evaluate before committing longer.
- For volume (enemies, props) later, one month of Tripo or Meshy when we batch those. No annual plans yet.

## Order of work

1. Glint on the current officer: material split, chapel reflection probe, bloom. (1 session)
2. Slot system proven with the current armor cut into slots over a base body. (1 session)
3. First new armor set from the paid tool, through the full pipeline. (1 session)
4. Drops, equip screen, stats and weight classes, saving. (1 session)
