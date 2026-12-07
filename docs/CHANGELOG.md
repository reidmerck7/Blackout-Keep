# Changelog

Newest first. One line per change; the build number matches the title screen.

## 0.3.0 · Dec 6, 2026 (review branch)
- The relief officer is a new rigged model built from the chosen concept art: sallet helmet, blue cape with
  the three-wave insignia, brass seal, belt pouches and rope coil. 22-bone skeleton with a real spine.
- The dive roll curls the spine through the tuck and leans over the feet on landing; floor contact runs
  head, upper back, mid back, lower back.
- Second floor pass after hand placement keeps elbows and shoulders off the floor.
- Added the three.js glTF loader (`vendor/GLTFLoader.js`) and the model pipeline in `production/characters/officer/`.
- Known: rolling up the stairs, the sword and torch dip about 11 cm for a frame; the carried torch can
  blow out the chest highlights at very close range; the sword is still in the officer's left hand.

## 0.2.2 · Dec 6, 2026 (review branch)
- Dodge on stairs: hands, feet and body now meet the tread under each point, not the rig's height.
- Sword and torch never pass through the floor; the cross-guard lies flat near the floor.
- The carried torch turns with the fist during the roll instead of staying upright.
- Torch light lifts away from the body during the roll, so the armour isn't blown out at hand contact.
- Turning into a sideways or backward dodge takes 0.08 s instead of 0.06 s.
- Added `tools/review/` motion checks, `docs/STATUS.md`, this changelog and `docs/design/`.

## 0.2.1 · Dec 6, 2026 (review branch)
- Dodge reworked into a grounded forward dive roll: gather, dive, hand plant, tuck and shoulder roll,
  foot plant, rise. Travel 2.59 m (was 2.83 m). Invulnerable for the full 0.59 s.

## 0.2.0
- Sprint, responsive dodge and a visible build version.
