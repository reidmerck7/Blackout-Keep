# Animation method (how the strafe was done; use it for attacks, shield and the rest)

Worked out on the locked-on strafe (0.11.4 -> 0.13.1, Dec 7). Reid: "with how good strafe looks, the attacks can
look just as good." This is the loop that got it there.

## 1. Reference first, measured, not remembered
- Source: "Video Game Animation References" on YouTube. It has clean, uncut captures of Elden Ring's movement
  and attack sets with timecodes in each description. Officer = light weapons (straight sword, torch):
  movement `aRRBR4JKEBA` (idle 0:00, walk 0:11, run 0:38, backstep 4:37, strafe walk 7:00, strafe run 7:34),
  straight sword attacks `1WO0ynl4EpI`, unarmed `PVVQSZ6Lk44`. A medium/heavy set exists for the shield and Iven.
- Match the reference to OUR numbers before picking a clip: the duel moves at 3.05 m/s, which is ER's strafe
  RUN, not its strafe walk. The gallop looked wrong because it was walk footwork sped up to running pace.
- Frame-step it. In the built-in browser on the YouTube page: move the `<video>` element full window, then a
  small JS helper seeks `t0 + i*dt`, waits for `seeked`, and `drawImage`s a crop of each frame into a canvas grid
  (MSE video is not tainted), giving a labelled contact sheet in one screenshot. 0.067-0.1 s steps over one cycle,
  cropped tight on the character. Coarse 1-2 s sheets first to find the section.
- Write down what the body does as numbers: stance width, hip yaw vs travel, chest/head vs target, lean,
  weapon carriage, cycle time, flight phase or not. Reference only: never copy ER assets.

## 2. Build on what moves well, as layers
- Keep the mocap cycle (officer-clips.js) and layer procedural intent on top, each blended by its own weight,
  rather than replacing it with a hand-built stepper. The strafe is: run cycle -> hips yawed into travel
  (`A.legYaw`, max 1.2 rad) -> spine/chest/head counter-twist (0.5/0.3/0.15) -> `officerLanes` (thigh
  abduction so feet never cross) -> foot lock. Backpedal = same cycle reversed, run capped to jog, lean removed.
- Corrections that preserve the clip beat IK that replaces it: rotate the thigh a little (keeps knee bend
  and foot roll) instead of re-solving the whole leg.
- Every switch is a blend: no booleans driving poses. Forward vs backpedal blend over an angle band;
  the cycle advances by travel along the legs (`delta . legDir`) so it slows through a reversal.
- Measure sides in a frame that can't flip (the hips' own axes), not the line of travel.

## 3. Check it with numbers and sheets, then with Reid
- `tools/review/strafe_dirs.py OUT [cases]`: every WASD combo + attack-from-motion in the duel with Iven frozen;
  prints real speed and hip yaw, writes game-camera + side contact sheets per case.
- Jitter: record world positions of hips/chest/head/hands/feet per frame through a sweep of direction changes,
  take the second difference relative to the root, list the top spikes with the state (legYaw, lane, back,
  foot lock). Single-frame spikes = a discontinuity (flip, switch); fix those first. Strafe went from foot
  peak 1977 to 244 m/s^2 this way.
- Look for root problems, not just pose: attacks out of a run looked wrong because leftover velocity slid the
  body off the planted feet (now `swing()` zeroes it).
- Then the preview link; Reid's eye is the final check.

## 4. Applying it to the attacks (proposal)
1. Frame-step ER's straight sword R1 chain, R2 and running/rolling attacks (`1WO0ynl4EpI`): for each, wind-up /
   commit / hit / recovery timings, where the weight is (front/back foot), how far the hips and chest turn and in
   which order (hips lead the chest by ~2-3 frames), the step-in distance, and where the off hand and torch go.
2. Compare against `OFFICER_MOVES` keys (officer-attack.js) move by move; tabulate mismatches for Reid.
3. Rework as layers over a stance: foot plants and step-in from the reference distances, then a hip -> chest ->
   shoulder -> arm wave keyed from the measured timings, blade path checked against the new sword's reach.
4. Same checks: per-move contact sheets beside the reference sheet, jitter pass across chains and transitions
   (attack <-> strafe, sprint -> attack, attack -> dodge), then preview.

## 5. Iven (0.17.0)
- Refs: ER colossal weapon attacks `c167q22MxeY` (2H light chain 18:42, swing ~1123.0-1125.4 s; 2H heavy 19:40,
  slam top ~1181.75, impact ~1182.2), heavy-weapon movement `UBxqHGD4NGY` (2H walk 14:32, strafe walk 20:59).
  Boss fights (Godfrey, Gundyr) were too busy to frame-step; Gundyr only confirms the weapon held low across the body.
- Measured: sweep = coil ~0.6 s on the back leg, strike ~0.3 s with a ~0.8 m step, stance ~0.75x height, hips down
  ~15% of height, torso ~30 deg forward, follow-through drags into the floor. Slam = ~0.45 s accelerating fall with a
  whole-body step, impact in a deep crouch, held ~0.35 s.
- Kept every wind/active/recover time; weight changes are drop, pitch, feet and the `shift` key only.
- Check: `tools/review/iven_sheet.py` per move, `tools/review/iven_loco.py` for walking/circling, `playtest_bot.py`.

## 6. Done for the attacks (0.15.0)
- Ref timecodes (1WO0ynl4EpI): 1H light chain 0:23 (clean side profile ~37.4-39.3 s), 1H heavy 1:40, running light
  2:48, running heavy 3:20, 2H heavy 10:48. Seeks far ahead stall while the browser pane is hidden: time out each seek.
- Measured: lunge stance 1.1-1.3 m, hips -0.25-0.3 m, torso 35-40 deg, arm held extended ~0.2 s, off arm back,
  stays low between hits, ~0.6-0.7 s per hit. Our timings already matched, so only bodies were re-keyed.
- Check: `tools/review/attack_review.py OUT [cases]` (open floor, follows the officer).
