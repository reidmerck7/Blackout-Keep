# Changelog

Newest first. One line per change; the build number matches the title screen.

## 0.18.5 · Dec 8, 2026 (review branch review/shield-death-0185)
Reid: the shield clipped into the body during the death.
- Struck, with the shield on his arm, the left hand no longer comes to his stomach (that put the shield
  in him); the arm sags heavy at his side with the shield hanging off the forearm.
- As he goes down the straps give: the shield drops off the forearm, falls as a flat disc and settles
  flat on the stone beside him (a collapse.js prop like the sword and torch). It is back on his back after
  the retry.
- Measured from the rim and face of the shield to his torso and legs through the whole death: it went
  15 cm into him before (in the stagger, and lying on top of him); now it stays at least 10 cm clear.
- tools/review/collapse_sheet.py: SHIELD=1 dies with the shield out.

## 0.18.4 · Dec 8, 2026
Reid: at rest the drawn shield sat inside his body; he wants it down at his side.
- Rest pose: the left arm hangs with the forearm forward through the straps, and the forearm turns in them
  so the shield hangs upright beside his hip and thigh, face out (tilted 20 degrees forward at the top).
  It clears the left leg by about 8 cm walking, sprinting and strafing. The turn fades out as he braces,
  so the brace is unchanged.
- Draw and stow: two half-turn flips found while checking (also on main). The arm IK could flip the
  forearm's twist as the hand came over the shoulder, and the glide between back and arm could flip the
  shield mid-way. Now the forearm is carried from frame to frame through the draw and unwinds after, and
  the glide eases from a fixed start in the new mount's frame. Peak rim acceleration in the draw is
  about 700 m/s^2, down from about 2,400 (it is a quick swing, so some remains).

## 0.18.3 · Dec 8, 2026
Reid: diagonal strafes looked slightly off, legs not wide enough; model it on Elden Ring.
- Strafe base: whenever locked-on travel has a sideways part (|sin angle| up to 0.6 ramps in, so diagonals get all of
  it) each ankle is kept 0.19 m out to its own side of the hips (`WIDE_LANE`, via `officerLanes`, weight `A.wide`).
  Ankle-to-ankle width: W+D 0.24 -> 0.38 m, D 0.24 -> 0.38, S+D 0.21 -> 0.37; forward run unchanged at 0.24.
  ER's strafe frames (aRRBR4JKEBA 7:12 and 7:44) show the feet on two separate tracks, never the run's single line.
- Planted-foot slide unchanged or better: W+D steady 0.17 -> 0.13 m, W -> W+D 0.64 -> 0.52, W+D -> D 0.33 -> 0.23.

## 0.18.1 · Dec 7, 2026 (review branch review/iven-attacks-0181, on main 0.18.0; was 0.18.0)
Reid: open to new attacks for Iven; add the ones that fit. Three of the five proposed (bell rush overlaps the chain
throw, toll ring would muddle the slam-slam-sweep toll).
- Rising bell (`upswing`, 0.6 / 0.3 / 1.0 s, 26 dmg): when you crowd or flank him he steps back dragging the clapper
  along the floor, then heaves it up through you as he steps in again. Weighted 3 when you're behind him, 2.5 up close.
  Can chain into the slam.
- Whirling bell (`whirl`, 0.9 / 1.0 / 1.5 s, 30 dmg): coiled to his left, one full turn (slow-fast-slow) with the
  clapper at arm's length, then a dizzy stagger: the opening. Mid range only (weight 1.5).
- Falling bell (`leap`, 0.75 / 0.35 / 1.4 s, 40 dmg, second phase only): a crouch, a hop forward (~1.8 m, still stops
  short of you) with the clapper overhead, and it comes down as he lands; the ring of the landing also catches you
  within ~1.7 m. Chains into the sweep.
- Shield costs: upswing 32, whirl 34, leap 44. Bot (4 rounds): wins all four, 35-41 s.
- Harder, after Reid's preview ("a little too easy now"): the falling bell comes in both phases (weight 2 mid range,
  3 far; x1.5 once he quickens); it can wait in its crouch like the held slam (30% / 40% in phase two, `holdAt`), so a
  reflex roll lands in it; breathers after a move 30% -> 20% (phase two 15% -> 8%); chained follow-ups 30% -> 42%
  (phase two 55% -> 60%). Bot (4 rounds, 0.3 s reactions): still wins every round, taking 1-2 hits in three of four.
- `tools/review/iven_sheet.py` takes upswing / whirl / leap and prints distance and clapper-to-officer distance.
## 0.18.0 · Dec 8, 2026 (review branch review/death-authored-0180, on main 0.17.0)
The officer's death is one authored sequence, the same every time (Reid: no matter the hit direction or
what he was doing):
- Struck, he rocks back and staggers two steps backward (0.6 m, held facing), then curls over to look down
  at himself, his torch hand coming to his stomach and his sword arm hanging heavy, his knees softening.
- At 2.4 s he goes over backward like a felled man, slow at first and gathering speed (1.45 s), knees giving
  a little, arms lifting off his sides, chin tucked (`officerStruck` / `officerFallBack`, film-walk.js).
- As his back meets the stone the ragdoll takes over only to let him go slack (collapse.js "deathBack":
  hands let go, arms and head drop) and he lies still. The death scene is 7.7 s (was 5.6).

## 0.17.0 · Dec 7, 2026 (review branch review/iven-motion-0170, on main 0.16.2)
Reid: same measured-reference method as the officer, for Iven. References: Elden Ring two-handed colossal weapon
light chain and heavy (c167q22MxeY), heavy-weapon movement (UBxqHGD4NGY), Gundyr (DS3). Attack timings, hit
windows and damage are unchanged.
- Weight in all five moves (`iven-moves.js`): deeper drops (sweep 0.13 -> 0.27, slam 0.24 -> 0.33, hook 0.18 -> 0.27,
  in his frame), more forward pitch at the blow (sweep 0.25 -> 0.45 rad), hips turning ~0.05 s before the chest,
  wider lunges (sweep front foot 0.55 -> 0.78, back foot set back for the coil), and a new `shift` key: the pelvis
  rides back over the rear foot in the coil and forward into the blow. The sweep's follow-through drags the clapper
  low before he heaves it back up.
- Slam: the fall now takes ~0.26 s and speeds up (was a 0.14 s snap), starting right after the top-of-swing pause;
  impact is on the same frame. He rises onto his toes at the top and lands in a deep crouch.
- Chain throw: he leans against the spinning clapper and hauls it home with his legs.
- Duel walking (`ivenLoco` with `IVEN_DUEL_GAIT`): only travel along his facing walks the legs (backwards plays the
  cycle in reverse); a fast approach (>2.1 m/s) blends into a heavy jog instead of an over-quick walk; feet are held
  by the foot lock with Iven-sized thresholds (`IVEN_FOOT_LOCK`, `officerFootLock` now takes `A.footLock`).
- Circling and giving ground (`bellkeeper.js`, Reid chose it): after ~30% of moves (15% in phase two, never out of
  a stuck slam) he steps back ~0.6 m and circles for 0.8-1.4 s before choosing again; closing in from mid range he
  angles round you. Sideways he stays in stance and steps (lead foot opens, other closes, never crossing).
  Planted-foot slide while circling 0.08 m/s. Bot (4 rounds): still wins every round, rounds ~5 s longer.
- Fix: a stop from walking no longer snaps the feet forward (the stance lock started from the predicted step).
- Tool: `tools/review/iven_loco.py OUT [approach|far|pace|orbit|turn]` (sheet, slide, foot acceleration).

## 0.16.2 · Dec 7, 2026 (review/cutscene-walk-0161)
Reid's notes on the deaths and the get-up:
- Bodies lie still once they've fallen. They never settled before (the joint limits kept correcting against
  the floor, so the ragdoll never went to sleep and twitched on the stone). Now, once hips and chest are both
  down, the motion is damped hard for a quarter second and the body freezes (at most 1.2 s after landing).
- The officer no longer looks deflated: the spine can't compress (hips-neck range 0.84 -> 0.95), thicker
  floor radii for his armoured hips, chest, head and upper arms, and his skirt and capelet keep half their
  shape on the floor (cloth drape capped at 0.5).
- Iven's get-up is smoother: a longer push from the floor (1.8 s), shorter pauses, and each stage starts
  before the last has stopped.

## 0.16.1 · Dec 7, 2026 (review branch review/cutscene-walk-0161 = 0.15.0 deaths + 0.16.0 walking + this)
Iven wakes in the ending (he was knocked out when his guard broke, 0.15.0):
- The ending opens with him lying where he fell. He stays down through the pipe's answer, then gets up the way a
  heavy, hurt man does (`ivenGetUp`, film-walk.js): pushes up from the floor onto hands and knees (the floor pose
  blends into it), hangs there a breath, brings his right boot forward onto one knee with a hand on that knee,
  waits, then drives up over the front foot while the back foot comes in beside it. ~5.3 s.
- A new low shot holds on him while he gets up, rising with him; then he turns and walks home to the bench.
- Replaces the stopgap blend from the floor in interaction.js. The ending is now ~26 s.

## 0.16.0 · Dec 7, 2026 (review branch review/cutscene-walk-0160, from main 0.13.1)
Walking in the cutscenes (Reid: "they should be walking, not gliding; slower, more dramatic and realistic").
New `src/cinematics/film-walk.js`; scene timing in `chapel-scenes.js` (`filmScript`).
- Every walk in the review, rope and ending scenes is a timed path with a speed curve: short first steps to
  get going, a steady pace, a slowing step into the stop. Both characters walk it on their motion-capture walk
  (the same one as in play) with the feet held on the floor; the cadence follows the travel, so feet don't skate.
- Pacing: the officer walks at 1.0 m/s on shorter steps (careful, not slow motion); Iven at 0.8 m/s with long,
  slow steps, softer knees and the yoke's weight rolling over each step. In the rope scene he comes for the
  officer faster (1.1 m/s, longer stride) and catches his wrist as he arrives.
- Big turns are stepped round (one foot at a time) before setting off and after arriving, not spun.
- Beats wait for the walks: scene lengths follow the distances (rope ~14.5 s, ending ~19.5 s).
- Iven's first steps come out of his rise from the bench; at the end of the rope scene both back off a step
  into the fight instead of sliding apart.
- Iven drags the clapper on its chain when he walks instead of it sliding along beside him.
- In the ending the officer walks over, turns, and sits on the bench properly (hips onto the seat, boots on the
  floor, hands on his thighs, by IK) instead of the old figure's sitting angles; he sits a little further from Iven.
- Check: `tools/review/film_sheet.py` (planted-foot slip per scene plus a contact sheet). Officer frames with a
  planted foot slipping over 0.15 m/s: review 422 -> 58, rope 376 -> 69, ending 354 -> 139 (the rest are
  release steps); worst pops 15 m/s -> under 4 m/s.
- The death ("fall") scene is untouched here (the deaths thread owns it).
## 0.15.0 · Dec 7, 2026 (review branch, on main 0.13.1)
Deaths that go limp and fall (Reid: "bodies go limp and hit the floor"; Iven is knocked out, not killed).
New `src/animation/collapse.js`: a small ragdoll on the shared skeleton (points at the joints, fixed bone
lengths, near-rigid pelvis and chest, joint limits: knees and elbows bend one way, hips, shoulders and neck
capped), landing on the real floor and stopping at walls and columns. It starts from the pose and motion of
the frame before the blow. Muscle tone fades in stages (legs, then torso, then head) and a support under the
hips lowers the body, so it buckles instead of dropping like a puppet. Joint rotations are solved from the
points after the animation, so the cloth springs and the clapper chain still act on top.
- Officer death: the blow knocks him back, his knees go and he sinks, the torso pitches over, the head goes
  last. The carried torch falls and keeps burning on the floor; the sword slips from his hand and rings on the
  stone. The death scene is 5.6 s (was 3.3); the camera holds on the body from a clear angle (never inside a
  column or behind Iven) and pushes in low. Iven finishes his swing instead of freezing.
- Iven knocked out: the last blow lands in slow motion, his head lolls, the clapper swings out of his hand and
  falls (its chain follows), he drops to his knees, sways, and pitches forward onto the floor, where he stays.
  The camera eases over the officer's shoulder and holds on him until you move. "Iven falls senseless."
- Cloth on a body on the floor hangs under its own weight (`clothDrape`).
- Until the ending gets its own waking, he blends back up from the floor when the bench ending starts.
- API for scenes: `collapseStart / collapseActive / collapseRest / collapseRelease / collapseStop`.
- `tools/review/collapse_sheet.py OUT [knockout|death]`: side and game-camera contact sheets plus numbers.
## 0.14.6 · Dec 7, 2026 (review branch)
Reid: the backpedal still leaned a bit too much. Spine -0.20, chest -0.07, head +0.03 (review 0.14.5 tried
-0.27/-0.10/+0.06; main had 0.13.3's -0.42/-0.16/+0.12). Nearly upright with a hint of lean back.

## 0.14.5 · Dec 7, 2026 (review branch review/shield-cape-0145)
Reid: the cape popped through the shield slung on his back. The capelet's springs swung its tips back
through the shield whenever he walked or ran. The slung shield is now a wall for the capelet
(springChains, officer-model.js): its points stay 7 cm on the body's side of the shield's back face
within the shield's radius. Only while it is on his back. Checked standing, walking, sprinting, stopping,
turning both ways, rolling and attacking: the capelet tips never come closer than 6.5 cm to the shield.
tools/review/shield_check.py waits for the shield model the way 0.14.2 loads it.

## 0.14.4 · Dec 7, 2026 (review branch; was 0.14.1/0.14.3)
Reid: rolls should carry as far as they can and stop where interrupted, not cancel. Plus the first turn-step.
- Roll travel: every frame goes through `blockMove` and keeps what it gets, sliding along Iven, benches and walls or
  stopping against them, and carries on once past. Before, one frame blocked by more than ~65% zeroed `rollDir` for the
  rest of the roll. Glancing off Iven: 1.45 -> 2.38 m; straight into him still stops at him; into a wall 0 -> 0.26 m.
- Foot lock, starting off: one foot steps at a time (the other stays planted unless stretched past 1.8x reach) while
  the stand weight is above 0.2. Planted-foot slide in the first 0.8 s: start sideways 0.95 -> 0.69 m (foot jerk
  403 -> 183), stop 0.36 -> 0.11 m; a D<->A reversal is 0.98 -> 1.30 m with lower jerk (232 -> 170).

## 0.14.3 · Dec 7, 2026 (review branch; was 0.14.1 / 0.13.2 light)
Reid: can the light code run smoother on lower-end machines? Measured per frame in headless Chrome (software
GL, so relative numbers): the torch's shadow was ~35% of a Balanced frame (its cube map redraws the room six
times), the moon's shadow ~10%.
- Balanced: the torch shadow is redrawn only when the flame has moved more than 2.5 cm, and at least every
  other frame (the shadow bias covers the gap); the moon's faint shadow is High only. Standing duel frame
  640 -> 477 ms in the test (-25%); a moving torch saves less (~10%). High is unchanged.
- The moon's shadow, where on, is cast only by the fighters (layer 5), not the room.
- Low: one unshadowed moon and no brazier lights (flames and coals still glow).
- Automatic step-down: if more than half of 4 s of play runs under ~40 fps, quality drops one step
  (High -> Balanced -> Low) with a note on screen; never after the player picks a setting.
- Character fill/rim now also reaches gear added later (the shield).
From Reid's lighting notes (this build also carries the 0.13.2 light):
Reid: the moonlight is a bit much; no flaring of the light sources in the fight; the characters should be
better lit and less shadowed, and the game overall is darker than he'd like and leans too much on placed lights.
(`src/world/chapel-fight-light.js`, `src/render/renderer-materials.js`)
- No duel flare-up: the sconces stay as they are, the two braziers are simply lit; the light is the same in
  and out of the fight.
- Moon x0.8, and only 30% of it casts shadows (was 60%), so its shadows are faint.
- Brighter room: sky/bounce fill 0.3 -> 0.72, exposure 1.18 -> 1.3; the torch is 20% weaker so it no longer
  blows out whatever it is next to.
- The officer, Iven and the clapper get a soft fill from above (their own colour, never into black) and keep
  a gentler rim (cool moon / warm fire) plus 1.3x probe glint, at all times.
## 0.14.2 · Dec 7, 2026 (review branch review/remove-old-models-0142, on main 0.14.0; light 0.14.1 is a separate branch)
Old models removed (Reid: the old knight sometimes showed while loading in).
- Cause: "Enter the keep" was enabled when the loading manager reported done, which can come before the glb
  models are parsed and attached, so the old procedural knight (scanned armor + helm) stood in until the Rodin
  officer arrived. Now the button also waits for the officer, Iven, the clapper and the shield to be in place
  (modelReady in renderer-materials.js), and the characters' pre-model joint frames (figure-rig.js) have no
  meshes and stay hidden until bindRiggedModel shows the real model. No stand-in is ever on screen.
- Deleted: the old knight and keeper figures (procedural body, scanned armor/helm and Iven's head scan in
  assets/characters/rig-meshes.js, knight-skin.js, iven-costume-and-set.js), their textures (armor-*, helm-*,
  iven-face, iven-normal, keeper-aged, keeper-cloth), the procedural sword, the stand-in clapper and shield disc,
  the procedural benches (the modelled pews replaced them; the side pews still block movement), the Hunyuan
  officer/Iven raw models and their old Blender scripts, production/weapons/officer_sword.py, production/weather.py
  and licenses/HEAD-LICENSE.txt (the head scan is no longer shipped). CREDITS updated (Rodin, no Mint/scan).
  About 16 MB less in the repo, 1.4 MB less script at load.
- Kept: keeper-rough.jpg (worn metal on the listening horn and hand bell, now defined in flood-marks-and-pipe.js),
  the concept turnarounds and the Rodin pipeline scripts.
- The shield glb now loads with the game instead of on first mount. tools/review/shield_check.py waits for one
  child (no disc). check_roll and check_transitions numbers unchanged from main.
## 0.14.0 · Dec 7, 2026 (review branch review/shield-0140, on strafe 0.13.4)
The shield (Reid: Elden Ring hand slots, torch or shield in the left hand; a realistic full-body brace).
- Hand slots: F plants / takes the torch as before. With the torch on the ground, X takes the shield off his
  back (the left hand reaches over the shoulder, swings it round, forearm into the straps, 0.7 s); X puts it
  back at any time. F at the torch with the shield out slings the shield, then takes the torch.
- Block: with the shield out, hold right click (or K); it replaces the two-handed heavy. Blocks blows within
  70 degrees of his front: 25% chip, no stagger, stamina by Iven's move (slam 42, sweep 36, shoulder 30,
  hook 28, cast 24), refill at a third while raised, slide back 0.1-0.2 m. Out of stamina = guard break
  (arm knocked wide, 1 s stagger, no roll). Guarded movement 1.9 m/s, no sprint.
- Block pressed during a swing is buffered (Reid asked; Elden Ring does this): the wind-up and hit play out,
  and the shield comes up at the move's recovery cancel point (dodgeAt, e.g. 0.62 s into cut1). Held, it
  stays up; a tap that was let go by then still raises it for 0.3 s.
- Dodge gets the same buffer (Reid): pressed anywhere in a swing it is kept (it used to expire after
  0.3 s, so an early press was dropped) and rolls at the recovery cancel point. The latest press wins: a
  dodge drops a queued attack, and an attack pressed after it drops the dodge.
- And mid-roll (Reid): an attack (light or heavy), a block or another dodge pressed during a roll is kept and
  plays the moment the roll ends. One rule across swings and rolls: the latest press wins (bufferPress in
  sword.js).
- The brace (src/animation/officer-shield.js, layered over the mocap per docs/design/animation-method.md):
  raised in 0.18 s, lowered in 0.25 s; hips 9 cm lower, pelvis turned so the left shoulder leads, torso
  pitched into the shield, chin tucked with the eyes just over the rim (rim 1.44 m, head 1.48 m), staggered
  stance with the shield foot forward and the back foot turned out (feet step out into it), sword drawn
  back by the hip with the point forward. A blocked hit drives the shield back, the knees give and the back
  foot slides, recovering over 0.35 s. Lowered, the shield is carried across the belly.
- On 0.13.3's idle stance: standing, the brace adds only what the idle hasn't (it already sinks 5 cm, blades
  0.22 rad and leans), so the totals are unchanged; the feet start from the idle's wide stance.
- Shield model: Reid's Rodin shield (Astra option B: round, iron rim and boss, slate-blue paint, three-wave
  emblem; arm pad, grip and slung strap on the back), 0.62 m, 12k triangles, 1K PBR textures
  (production/props/officer-shield/shield_build.py; source zip 27f55ce0-... in the Claude project files).
  The forearm mount is solved by tools/review/shield_check.py --solve; rim at 1.48 m in the brace.
- Checks: tools/review/shield_check.py (numbers + contact sheet: back, draw, carry, brace, hit, break, walk,
  attack, roll, stow). Jerk peaks through raise/walk/block/draw/stow stay within the strafe's own range.
## 0.13.4 · Dec 7, 2026 (review branch)
Reid's follow-ups from the strafe glide.
- Foot lock: grabs a stance foot up to 4.5 cm above the floor (was 3 cm; mid-blend stance feet hovered just over it and
  skated) and holds it until it is 26 cm from its clip spot (was 16 cm). Stop slide 0.67 -> 0.33 m, D<->A 1.0 -> 0.84 m.
  Starts from standing sideways are unchanged (~0.9 m): the hips turn 90 degrees over the planted feet in ~10 frames;
  the real fix is a first turn-step (next).
- Dodge: in the gather the feet stay where he stood instead of being carried with the body, and peel off over
  n 0.10-0.30 (was 0.12-0.22). Worst single-frame foot jump 0.39 m -> 0.33 m spread over a ramp; check_roll clearances unchanged.
- Iven circling (measured only): planted-foot slide mean 0.29 m/s, peak 3.8 m/s while moving. Mild; not worth a pass yet.

## 0.13.3 · Dec 7, 2026 (review branch)
Reid: idle stance more like Elden Ring's; backpedal should tilt back.
- `officerIdleStance` (ref aRRBR4JKEBA 0:00), layered on the stand weight: feet out to 17 cm each side and staggered
  (torch foot 13 cm forward, sword foot 10 cm back, toes out 0.22 rad), hips sunk 5 cm with soft knees, hips bladed
  0.22 rad with the sword shoulder back (spine/chest turn 70% of it back), chest rounded 0.09, head down 0.06.
  Each foot keeps its stance until the walk cycle lifts it, so starting off doesn't drag a planted foot.
- Backpedal leans back: spine -0.42, chest -0.16, head +0.12 (was -0.2/-0.08).
- New `tools/review/idle_sheet.py` (idle from four sides).

## 0.13.2 · Dec 7, 2026 (review branch; was strafe 0.12.3/0.13.1)
Locked-on locomotion to Elden Ring's light-weapon set (ref youtube.com/watch?v=aRRBR4JKEBA: strafe run 7:34).
Reid picked the hip-turned strafe run over the gallop, then flagged diagonals, forward/back and attacks out of motion.
- Sideways: the run cycle turned into the line of travel. Hips open up to 1.2 rad (~70°); spine/chest/head twist
  back (0.5/0.3/0.15 of it) toward the target. The gallop and backstep stepper are removed.
- `officerLanes`: past the hip limit each ankle stays 9 cm off the line of travel on its own hip's side, so legs
  never cross. Diagonals (W+D etc.) no longer get the lane push: their hips turn the full angle, feet run straight.
- Back (S, S+A, S+D): a backpedal, the jog cycle reversed (run is capped to jog), hips turned toward the opposite of
  travel up to 1.0 rad, forward lean taken out (spine -0.2, chest -0.08).
- Attacks are rooted: `swing()` zeroes leftover travel velocity. Before, a sprint (3.8 m/s) coasted ~0.7 m and a
  W+D run (2.9 m/s) ~0.4 m into the swing, sliding the body off the planted feet.
- Dodge stamina cost halved: 22 -> 11 (`DODGE_COST` in movement.js); stamina max still 100.
- Measured speeds unchanged: sideways 2.95 m/s, diagonals 2.89, back 2.99 (diagonals are not faster).
- Smoothing pass: travel direction smoothed (A.vel), forward run and backpedal blend over 1.85-2.2 rad instead of
  switching, the cycle advances by travel along the legs (slows through a reversal), lanes measured on the hips' own
  right axis (they flipped sides in reversals). Foot jerk in a D/A/W+D/S+D/S sweep: peak 1977 -> 244 m/s^2, mean 60 -> 36.
- Transitions (Reid: W+D then release W glided): sideways the hips now turn the full way (up to 1.6 rad); at 1.2 the
  planted foot skated ~1 m/s across the line of travel. Steady D planted-foot slide 0.76 -> 0.15 m per 0.8 s; W+D -> D
  0.90 -> 0.47 m. Hips follow faster (velocity smoothing 14 -> 30, hip yaw 10 -> 12). New `tools/review/strafe_transitions.py`.
- Method write-up for attacks/shield: docs/design/animation-method.md.
- New `tools/review/strafe_dirs.py`: every WASD combo + attack cases in the duel with Iven frozen, numbers + sheets.

## 0.13.1 · Dec 7, 2026 (review branch)
Grip on the new sword (Reid: "grip could be slightly adjusted"):
- The sword sits 7 cm further down in the fist, so the guard is right under the sword hand instead of a hand's
  width below it, and in the two-handed heavy the free hand closes on the grip instead of the pommel ball.
- Reach follows the tip: attacks reach 0.08 m further than before the new sword (was 0.15 in 0.13.0).

## 0.13.0 · Dec 7, 2026 (review branch)
New sword for the officer (Astra concept → Rodin → Blender, `production/props/officer-sword/sword_build.py`):
- Blackened steel and brass hilt with the three-wave emblem on the guard, drooping quillons, a wrapped grip
  and a pierced ball pommel. Rodin's blade came out short and broad, so the build lengthens the blade (x1.3)
  and the grip (x1.2, room for two hands), then scales it to 1.25 m (was 0.93 m). 14k triangles, 1K PBR maps.
- The tip sits 15 cm further out, so every attack's reach grows by 0.15 m.

## 0.12.2 · Dec 7, 2026 (review branch; was 0.11.5)
Reid: the torch is for exploring; in the boss fight the officer and Iven should catch light wherever the fight
goes without placing the torch. New `src/world/chapel-fight-light.js` (lighting and world only):
- When the duel starts the room wakes over ~3 s: the six wall sconces flare (17 -> 23, reach 8 -> 10 m) and
  two new iron braziers by the altar steps catch, one after the other. They fade back over 5 s after the fight.
- The moon is the key light: cool, from the window, a little stronger in the fight (x1.55), and it now casts
  shadows (its light sits inside the nave so the window wall doesn't shadow the room). Off on Low quality.
- A rim on the officer, Iven and the clapper: a thin edge of cool moon on one side and warm fire on the other
  (aimed each frame at the fire that reaches them most), plus 1.5x reflection-probe glint in the fight.
  Only during the duel; exploration is unchanged apart from the moon's shadows.
- The torch still adds its own light up close.
## 0.12.1 · Dec 7, 2026 (review branch)
Iven's scenes and fight on the new body.
- Seated: his hips are placed on the listening bench and his boots on the floor in front of it (IK), instead
  of the old figure's joint angles, which left the bigger model crouched in front of the bench. Used before
  the fight, through the rise in the review scene (its beats unchanged), the rope scene and the ending.
- Wrist catch (Astra's note 5): the rope scene cuts from the wide shot to a side two-shot from the officer's
  side at 5.7 s, low enough that his hand on the rope and Iven's hand closing on his wrist both read, and
  holds it with a slow push-in until 10.7 s, then cuts back.
- AI retune for his size, checked with the playtest bot (0.3 s reactions). 0.11.3: 4 of 4 won, 3 hits taken
  a round. 0.12.0 as first scaled: 1 of 6 won, mostly sweeps. Now: 4 of 6 won, 2.2 hits a round (sweeps 9,
  casts 3, yoke 1). Changes: the sweep winds up 8% longer (bigger body, wider arc, same read), its hit test
  no longer adds a scaled margin to the longer reach (0.31 -> 0.12 m); the grate catch area grew 10% with
  the bigger bulb.

## 0.12.0 · Dec 7, 2026 (review branch)
Iven rebuilt from Reid's Rodin model, and a new clapper.
- Model: 50k triangles baked from the 500k Rodin mesh (colour with AO, metal/roughness, normals; full PBR
  like the officer). Shared skeleton with his weight rules: yoke and hoops rigid on the chest, lantern rigid
  on the hips, hair on the head, the coat on the four spring chains. The model looked up at the bell; his
  head is brought level in the rest pose (production/characters/iven/rodin).
- Height: 2.25 m standing straight (was 2.05), a head over the officer. His rig is scaled (IVEN_SIZE), so
  his moves grow with him; world numbers scale too: clapper and chain (chain 3.6 -> 4.26 m), hit radii, AI
  ranges, lunge stops, step sizes, his collision radius (0.78 -> 0.92 m) and the officer's reach to him.
  He walks a little faster on the longer legs (1.42 -> 1.55, closing 2.55 -> 2.75 m/s).
- Clapper: modelled and baked in Blender (production/props/clapper): forged eye, leather grip bound with
  rope, hammered square shank with riveted collars, pear-shaped bulb and the short flight; rust and worn
  edges. Replaces the rod-and-ball that read as a spoon.
Not yet: cutscene poses on the new body (seated, rising, ending), AI/timing retune, wrist-catch framing (0.12.1).

## 0.11.3 · Dec 7, 2026 (review branch)
Reid: no two-handed rest. With the torch planted the free hand lets go and falls back to his side; light
attacks stay one-handed and only the heavy (right click) is two-handed. The heavy keeps 0.11.2's front
start/end and its chamber in front of the helmet, and `clearElbow` still guards the free arm.

## 0.11.2 · Dec 7, 2026 (review branch)
From Reid: the free arm still went into the body when holding the sword two-handed.
- Two-handed guard (torch planted): hands well out in front of the chest (about 0.5 m), shoulders
  brought forward and turned a little, elbows out; blade low and forward.
- Heavy: starts and ends in that guard instead of at the hip, and the overhead chamber is in front of
  the helmet rather than over the back of it, so the free forearm passes in front of the face.
- New `clearElbow` (pose-layers.js): swings an elbow around the shoulder-to-hand line, hand fixed, until
  the arm clears the torso and helmet; used on both arms in the guard and the free arm in two-handed moves.
  Closest the free arm now comes to the torso centre line is 0.19 m (was 0.10), 0.20 m to the helmet.

## 0.11.1 · Dec 7, 2026 (review branch)
From Reid's notes on 0.11.0:
- Sidesteps are a gallop (chasse) now: the lead foot reaches out, the trailing foot closes up behind it
  with a short skip, and the legs never cross. Backsteps are unchanged.
- With the torch planted, the free hand no longer reaches through the body for the pommel: he holds the
  sword two-handed in front of the belt, blade low and forward.

## 0.11.0 · Dec 7, 2026 (review branch)
From Reid's notes on 0.10.0 (foot slide, choppy sprint, the hand contorting in attacks, swings without the body):
- Sprint: the run clip's loop seam snapped the right shin 54 degrees once per stride (also on 0.9.0). The
  clip builder now searches for the cleanest loop and spreads what's left of the seam over the cycle
  (`production/motion/officer/retarget.py`); run and jog re-cut. Worst joint jerk in a steady sprint 0.18 -> 0.05.
- Foot slide: feet lock where they land for the whole stance while walking and running, and let go as the
  clip lifts them (with a short lifted step if a turn forces it); swinging feet clear the floor when blending
  out of standing. Peak planted-foot slide: starting to walk 4.2 (0.9.0) -> 0.3 m/s, walk turn 5.9 -> 0.3,
  walking out of a combo 4.2 -> 0.4, sprint 1.4 -> 0.
- Hand: the blade's leading edge was chosen afresh each frame, which flipped the hand half a turn between cuts
  (178 degrees in one frame). The edge now stays continuous; the twist goes mostly to the forearm (up to
  ~105 degrees), the wrist twists at most ~17 degrees and bends at most ~70; when the blade points along the
  cut the edge is let go instead of spinning. Worst hand spin per frame 178 -> 34 degrees (the strike itself).
- Whole-body swings: the hips lead the chest and the chest leads the arm; the weight loads onto the back
  foot in the wind-up, then the pelvis drives over the front foot through the hit with a lean into it; the
  body overshoots after the hit and is caught; the wind-up coils a little further. Timings and hit windows
  are unchanged.
- Glint: a reflection probe of the chapel (rendered once after loading) is now the environment, so the steel
  reflects the window, candles and sconces; bloom on highlights only, on the finished frame (High and
  Balanced quality); wear noise breaks up the roughness of the officer's metal so highlights travel.
From Astra's 0.9.0 notes:
- Hit reactions: a guarded hit makes Iven brace and kicks the officer's blade aside; a hit in his recovery
  buckles his near shoulder, tips the yoke, turns his chest away and drops his weight while the near boot
  steps back to catch him. The reaction follows the direction the blade travelled. Short hit-stop on contact
  (0.055 s guarded, 0.085 s clean).
- Locked-on sidesteps and backstep: the hips stay square to Iven and the feet step one at a time (lead foot
  first, a lifted step each) instead of the forward cycle turned sideways. Planted-foot slide strafing right
  5.3 (0.9.0) -> 0.9 m/s, left 5.0 -> 0.9, back 1.9 -> 0.03. Speeds unchanged.
- Iven rising in the review scene: still while he listens, his hand stays on the pipe, a boot draws under,
  the weight comes forward over it, he pushes up, and the first step starts before he is upright.
- Torch plant is now an action (0.6 s): he sinks and leans, the hand slides up the shaft as it lowers, the
  torch stands where it meets the stone, and the freed hand returns to his side (0.11.3). Picking it up runs the other way. An attack pressed during it plays when the hand
  is free; a roll or a hit finishes it at once.
Known: stopping from a walk slides a planted foot a little more than 0.9.0 (1.65 vs 0.89 m/s); attacks still
slide a planted foot (heavy 3.7 m/s) - stepping in attacks is a next pass. Not done: Astra's note 5 (wrist
catch framing) and getting hit interrupting an attack.

## 0.10.0 · Dec 7, 2026 (review branch)
The officer rebuilt from Reid's Rodin model (`production/characters/officer/rodin/`):
- New body: decimated from 1M to 45k triangles with fresh UVs, and Rodin's colour, metal/roughness and
  normal maps baked onto it at 2K, plus ambient occlusion. The visor slit, rivets, chain links, buckles,
  the medallion and separate fingers all come through. Full PBR in game (it was a projected colour map
  with a flat sheen).
- Same skeleton and control joints, re-measured on the new body, so every move, roll and attack drives it
  unchanged.
- The skirt below the belt (four chains) and the capelet down the back (two chains) swing on springs.
  The spring code is now shared with Iven's coat (`springChains`), and it carries the cloth most of the
  way through a quick turn so the hem doesn't fly a full turn behind.
- Review tools wait for both models to load before measuring (the roll check sampled the sword too early
  with the bigger model).
- Checks against 0.9.0: roll clearances match (body slightly higher off the floor); no new pops; peak
  planted-foot slide a little higher on starting to walk (5.1 vs 4.2 m/s) and on the walk turn (7.0 vs 5.9).

## 0.9.0 · Dec 7, 2026 (review branch)
Smoother motion between moves, for both characters:
- Inertialized transitions (`src/animation/inertialize.js`): every switch (moving, rolling, attacking, Iven's
  moves) takes the new pose at once and lets the old motion die away on a critically damped spring, starting
  at the joints' own speed, instead of crossfading. Swings follow through instead of slowing to a stop midway.
- Feet stay planted: a foot that is down when a switch happens holds its spot while the transition settles
  (released early in a fast spin). Stopping keeps the planted foot down while the other comes in.
- Walking out of a swing: late in an attack's recovery, pressing a direction ends it and walks out. The walk
  cycle resumes on the right foot, matched to where the feet actually are (also when starting from standing
  and when coming out of a roll).
- Weight and turns: he leans into a start and back out of a stop; in a turn the upper body lags the legs and
  banks toward the inside.
- Iven turns by stepping: standing, each foot stays planted until the stance has turned or drifted away, then
  steps (one at a time, lifted). In a full circle he takes about thirteen steps instead of spinning on his
  soles. His moves start from wherever his last one left him (the inertialization carries it).
- Secondary motion: Iven's head and neck ride a spring and trail his body; the officer's helmet trails by a
  hair. (The officer's cape needs its own bones, which comes with the armor rebuild; see
  `docs/design/armor-and-equipment.md`.)
- Planted-foot slide while stopping fell from 2.3 to 0.6-0.9 m/s peak, and while turning from 5.9-7.1 to 2.3
  (with steps, Iven's feet stay planted most of the time).

## 0.8.1 · Dec 7, 2026 (review branch)
Chapel atmosphere (layer 6, `src/world/chapel-atmosphere.js`):
- Moonlight shafts through the window, ray-marched through the nave and patterned by the window's own
  mullions, transoms and rose; dust drifts through them; the same pattern lies on the floor where they land.
- Dust motes on slow currents (2,600), catching the moonlight in the shafts and the torch's glow near you.
- Water drips from the vault into three puddles that ripple and reflect the torches (and plink nearby).
- Low fog over the nave floor in three drifting layers, warmed where your torch passes.
- The bell rope sways a little in the draught (still during cutscenes).
- The quality setting scales the shafts (16 / 36 / 48 ray-march steps).

## 0.8.0 · Dec 7, 2026 (review branch)
Iven's AI, from Claude's playtest (a bot won 5/5 in 34-46 s with 38 hp left; he was too easy to read):
- Moves are picked by distance and where you stand, with randomness, never the same move three times running.
- Wind-ups vary from quick to slow; a slam is sometimes held at the top before it falls.
- He sometimes chains moves: sweep into slam, hook into sweep, yoke check into sweep.
- Three cuts within 2.5 s and he answers with a quick yoke check.
- The grate catch lasts 2.5 s (was 3.5): one heavy and a cut, not two heavies.
- Below half his guard: "The bell's rhythm quickens." Faster wind-ups, shorter rests, more chains, and once,
  the toll: slam, slam, sweep.
- Same bot afterwards: 3 wins in 4 at a quick reaction time (65-78 s, often with little health left), and it
  mostly loses at a slow one. `tools/review/playtest_bot.py` plays these rounds.

## 0.7.1 · Dec 6, 2026 (review branch)
- Chapel props (layer 4, `production/environments/chapel/chapel_props.py`), baked into the same lightmap so they
  get the bounce light and grime and darken the floor where they stand:
  - Pews with carved ends, back boards and kneelers replace the procedural benches (same places, same seat
    height; Iven's is a plain one).
  - A stone altar under the window with candles; candle clusters at the foot of the window wall and on the wall
    ledges. Their warm light is baked, two clusters flicker live, and every lit candle has a flame.
  - Rubble and fallen bricks in the corners and along the walls; loose stones at the edges of the stairs.
  - Chains hanging from the vault bosses, ending in hooks; a coil of rope by the bell rope.
  - The bell's frame: timbers from the beam to the walls, diagonal braces on stone corbels, a wheel on the axle.
- The altar and the two floor candle clusters are obstacles.
- Combat movement: 3.05 m/s locked on (was 2.15), sprint 3.9 (was 2.85), and he reaches speed faster in a fight.

## 0.7.0 · Dec 6, 2026 (review branch, chapel draft)
- The chapel rebuilt in Blender, in layers (see `production/environments/chapel/README.md`): the same layout,
  now with depth: rubble plinth and cap course along the walls and up the stairs, brick, a string course,
  plaster above; cut-stone columns with colonnettes, capitals and stepped imposts; arches of individual
  voussoirs with keystones; diagonal vault ribs with bosses; stair treads as uneven slabs; the window wall with
  a stone surround, mullions, transoms and rose.
- Materials: eight CC0 Poly Haven texture sets (brick, two stones, rubble, plaster, wood, planks, rusted iron).
  The procedural benches, bell beam, rails and grate bars take the new wood and rust.
- Baked light: bounce light from the sconces and the moon, the night sky through the openings, and grime
  (dark crevices, damp rising from the floor, runs under the window, soot above the sconces) baked into one
  lightmap. Live lights still cast the direct light and shadows. The flat ambient fill is much lower, so the
  room reads darker and colder between the torches.
- Collision, the fight and every cutscene are unchanged.
- Next passes: props (pews, candles, rubble, chains, bell machinery) and atmosphere (light shafts, dust, drips).

## 0.6.1 · Dec 6, 2026 (review branch)
- Camera sits 0.65 m higher and looks a little further down, so the officer no longer blocks the view; locked
  on, it sits further to the side so Iven shows past his shoulder.
- Stairs: the officer's pelvis used to drop a tread at a time to follow his lower foot, which read as the
  camera shaking. It now sits a fixed, eased amount lower on the stairs (body jolts back to flat-floor levels).

## 0.6.0 · Dec 6, 2026 (review branch)
- Iven is a new rigged model built from his concept art: the long patched coat, the yoke with its two iron
  hoops, the lantern on its strap, the bandaged wrist. Same skeleton as the officer, plus four coat chains that
  swing as springs and are pushed aside by his legs. He stands 2.05 m, stooped, chin up past the yoke.
- New weapon: the great bell's clapper, a 1.4 m iron striker held two-handed, chained to the left hoop of his
  yoke. The 3.6 m chain is simulated: it swings, drags on the floor and pays out when he throws the clapper.
- His moves are rebuilt on the new body, authored like the officer's (hips lead, feet step, the body drops):
  - Sweep: a wide pass from his right, and the momentum carries it back across.
  - Cast: whirls it overhead, throws it out on the chain, hauls it home, stoops to take it up.
  - Slam: overhead onto the floor in front of him. Into the grate it wedges, and he heaves at it (the opening).
  - Yoke check: turns the yoke's end toward you and drives in with his weight.
  - Hook: a low swing that catches the legs, then a hard pull back.
- Hits come from where the clapper actually is. His lunges stop 1.3 m short of the officer (the yoke check
  is meant to connect). Walking uses the officer's motion capture scaled to him, slower and stooped.
- Model pipeline in `production/characters/iven/`; new check `tools/review/iven_sheet.py` and `duel_gif.py`.
- Not yet: his cutscene poses (seated by the pipe, rising, the ending) still use the old shared pose code on the
  new body; the cast's pick-up is quick; the AI and move timings are unchanged from before.

## 0.5.1 · Dec 6, 2026
- More commitment, same speed (from Reid's 0.5.0 playtest): hips and chest turn about 30% further, the pelvis
  drops deeper into each strike, and every step and lunge is 25% longer. Dodge-cancel points come later
  (light 0.56 to 0.80 s, heavy 1.14 s) and he stops turning toward the target earlier in the wind-up.
- Wider wind-ups: the first cut and the finisher raise the sword arm at the shoulder, with the elbow out and up
  and the fist above the helmet line; a hand above the shoulder now lifts the shoulder with it.

## 0.5.0 · Dec 6, 2026 (review branch)
- Officer attacks rebuilt at Elden Ring pacing (`src/combat/officer-moves.js`, `src/animation/officer-attack.js`).
  Each move is authored as a path for the sword hand plus the body that drives it: hips lead, chest follows,
  feet step and stay planted, the pelvis drops into the strike, the head stays on the target.
- Light combo: descending diagonal (0.86 s), rising backhand (0.80 s), horizontal finisher (1.0 s), each
  flowing out of the last one's end pose. Heavy (torch planted): two-handed overhead chop, 1.4 s, with a lunge.
- Every move carries its own timing: hit window, chain point, dodge-cancel point, and how long he can still
  turn toward the target. Presses during a move are kept and play at the chain point (light or heavy).
- Moves carry the officer forward by their step (0.3 to 0.56 m) instead of sliding at walking speed; the step
  stops short of Iven. No more instant turn on the first frame: he turns into the target during the wind-up.
- The blade is turned by the wrist from a relaxed grip, with its edge set on the cut's line from the wind-up
  on; the wrist bends at most about 70 degrees and the forearm takes most of the twist.
- Hits land on the first frame of the window where Iven is in reach and in front; damage per move
  (5/5/7 light, 10 heavy; 16/16/20 and 27 into an opening).
- New checks: `tools/review/attack_sheet.py`, `attack_frames.py`, `attack_gif.py`; the transition check now
  runs a full combo, a heavy and a light after a heavy.
- Not yet: getting hit doesn't interrupt an attack; turn-in-place and start/stop clips.

## 0.4.0 · Dec 6, 2026
- Officer locomotion is motion capture (CMU walk, jog, run, stand) retargeted to the new skeleton, blended by
  speed with one shared footstep phase, so speeding up or slowing down never restarts a stride.
- Natural step width (feet land near the midline), hip sway, shoulders counter-rotating, upright posture.
- Standing: breathing, weight shift, head turning. Locked on: legs follow the direction of travel (strafe,
  backpedal) while the chest keeps facing the target.
- Carry layer: sword low and ready, torch held up and out; both arms keep part of the walk's swing.
- New one-handed arming sword (0.93 m, 0.78 m blade), edge-down in the fist; finger and thumb joints close
  both hands around what they hold. The sword is now in the right hand.
- One pose blend smooths every change of state (moving, rolling, attacking, cutscenes).
- Fixed: the officer faced backwards while walking (a rig rotation flip); the dodge's hands no longer flip
  their elbows on release; identical dodges now give identical results; arms never pass through the floor.
- Torch light kept 0.95 m from the chest; armour toned down so it reads under torchlight.
- New checks: `tools/review/check_transitions.py` (pops, planted-foot slide, floor) and `move_sheet.py`.
- Not yet: the attacks are still the old ones (next build), turn-in-place and start/stop clips.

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
