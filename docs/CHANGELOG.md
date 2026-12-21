# Changelog

Newest first. One line per change; the build number matches the title screen.

## 0.55.8 · Dec 21, 2026 (review/captions-0556)
- Merged review/gaoler-fluid-0557 (the Gaoler thread's 0.55.7) with the zone fixes 0.55.7 into one preview. Both were built on 0.55.6, so both entries below are in this build.

## 0.55.7 · Dec 21, 2026 (review/gaoler-fluid-0557, on 0.55.6)
- Gaoler smoother: his arm joint limits now ease in near the edge instead of stopping hard, the joint speed cap is soft, his body spring is better damped (6 Hz, damping 0.75, was 7 Hz/0.42), and his fists follow their paths through a spring. Jerk frames' worst kicks dropped from 20-63 cm/f² to 7-12 in most moves (gslam 63 to 9).
- Grip: during the grab's hold he now lifts you with his fist (up to ~0.65 m, collar never above the fist), then drives you down at the slam. Before, you stood on the floor a stride away while his empty fist went up.
- Throw finisher of the grab and pull: he catches you in both fists as you arrive (1.47 s), hoists you (to 1.76 s) and hurls you down in front of him at 1.88 s (24 damage, knockdown). Before, his arms swung before you arrived and you were knocked over his shoulder.
- Harder: HP 130 to 175, a fourth cut before he flinches, reads faster (0.22 s), counters 45% (was 30%), shorter rests and breathers (0.7-1.2 s).
- New check tools/review/foe_jerk.py (frames where a joint's acceleration jumps, outside hit windows). Results: 343 jerk frames; foe_hits, gaoler_joints arms 0 out of range; foes.py fails only G8 "bot never wins" (already failing since 0.53.4).
## 0.55.7b · Dec 21, 2026 (review/captions-0556; zone fixes, shipped in 0.55.8)
- Camera under stairs (Reid's playtest, the far-right stairs past fire A): the zone camera took its ceiling from the floor under it picked at the officer's foot height, so going down a stair the flight behind him was skipped, the floor beneath it set the ceiling and the camera was pushed under the stair. It now picks at the camera's own height, and a "ceiling" lower than his head (the spiral's open well, a lower flight) is ignored.
- Greybox markers gone: the green and purple posts and their labels (valves, torch bracket, bell rope, kick bar, hollow panel, Gaoler stand-in, beacon), the cyan bell-view sight lines and labels, and the id labels on pickups. The valves, the torch bracket and the bell rope get small iron and rope props against their walls; the rest show nothing (their doors and walls already show).
- Checks: headless sweep of every stair and the spiral, both directions, run and sprint, 3 pitches x 5 camera angles (660k frames): frames with the camera under a walking surface 6265 -> 525, all straight stairs 0; the rest are at the spiral's top exit in the test path. No page errors.

## 0.55.6 · Dec 21, 2026 (review/captions-0556, on 0.55.4)
- Captions for every spoken line (Elian, Iven, the ghosts), now on by default: a caption box under the screen centre, with Elian's name over her lines once she has introduced herself (C1). Toggle in Controls & settings > Captions (saved), or `?subs=0` on the link.
- N skips to the next line: it ends the current line at once and the queue or scene carries on as if it had finished. The hint "N next line" shows under every line, even with captions off, and N is listed in the controls.
- Checks: in Chrome, C1 shows "Elian" + text + hint; N ends the line and runs its done callback; ghost lines are unnamed; captions off hides the text and keeps the hint; no page errors.

## 0.55.4 · Dec 21, 2026 (review/zone1-loot-0540)
- Merged review/foe-anim-0550 into the loot branch, which holds draft 0.52.5 and loot 0.54.0. This brings in the Gaoler 0.53.0-0.53.4 (fitted rig, motion pass, joint locks, snare and grab, enemy awareness and backstab) and the enemy animation revamp 0.55.0-0.55.3, so one preview has everything.

## 0.55.3 · Dec 20, 2026 (review/foe-anim-0550)
- Thrower on the Gaoler method (`FOE_MOTION.T`): spring wave, key curves (a throw's release counts as the strike), body lead, joint limits, a free left hand that swings with him (pendulum at 0.8), recoveries 20% shorter.
- Crawler planted trot (`foeCrawlFeet`, foe-feet.js). Measured first: crawling at about 2.5 m/s its hands skated about 2 m per 2.5 s and its feet never lifted. Now diagonal pairs plant on world anchors for half the cycle (0.8 m per cycle) and swing to the next foothold with a lift, using two-bone IK that keeps the pose's own elbow and knee bend. Footholds are pulled in to where the limbs can reach (its pose hovers its hands ahead of its reach). Runs during travel and idle only; attacks pose themselves. Still open: at a full sprint one diagonal pair still slips up to about 17 cm late in its stance. The fix is lower shoulders or an earlier lift.
- Checks: foe_motion T strikes 10.6-13.5 m/s. foe_limbs T anchor 0. foes.py: W5d 3/3, C5 1/3, T9 3/3. G8 is 0/3, the same as 0.53.4, and the bot now loses 66 HP to him (was 16), so the faster moves made him harder.

## 0.55.2 · Dec 20, 2026 (review/foe-anim-0550)
- Watchman on the Gaoler method (new src/combat/foe-motion.js, `FOE_MOTION` per type, generalised from foe-gaoler-motion.js). Measured first: his cuts peaked at only 3.4-7.8 m/s at the hand, and in half of them the arm moved before the body.
- Stiffer spring with a longer hips → chest → arm → hand wave. Key curves on every cut (`gaolerCurves`): snap into the coil, speed up into contact, hard follow-through. Recoveries after the last cut are 25% shorter (`gaolerSqueeze` 0.75).
- `foeBodyLead`: the trunk turns toward where the sword hand is about to be.
- Human joint ranges and speed caps now apply to Watchmen (`gaolerLimits` body/arms).
- The shield arm swings with his momentum on a short leash (`foeOffArm`, a third of the Gaoler's pendulum). `foeShieldClear` still runs last and keeps the shield clear.
- AI ranges set to the measured blade reach: overhead 0-1.9, sweep 0-1.5, counter 0-1.7, rising 0-1.9, thrust 1.2-2.3, feint 1.0-1.9. Several cuts had been swung from out of reach.
- New check tools/review/foe_motion.py (TYPE=W|T|G). Watchman strike speed is now 9-18 m/s (overhead 16, lunge 18.5, combo 13.6) and the body leads in 9 of 11 moves. foe_limbs W: anchor 0-1 cm, arm twist at most 50 deg. foes.py: W5d bot 3/3, HP lost 36 (was 56).

## 0.55.1 · Dec 20, 2026 (review/foe-anim-0550)
- Gaoler moves (Reid: "too weird and slow, like he's dancing through it"). New src/combat/foe-gaoler-retime.js, which warps every time in a move (`gaolerWarpMove`) so the order of load, strike and recovery is kept.
- gslam: 2.7 to 2.25 s. The lift is 0.82 s (was 1.1), the knee raise is gone (both feet stay planted), and the crouch is shorter.
- gsweep: 3.6 to 2.7 s. Hits at 1.1 and 1.85 (were 1.66 and 2.88), and the arms-wide pose between them is gone.
- gswing: 2.2 to 1.95 s, hit from 0.82.
- gspin (below 40%) rebuilt as an overhead whirl: 3.6 s, was 5.1. Measuring it showed his body never actually spun. He stood still for 3 s while the hook circled at waist height, with a 1 s surge in the middle. Now his left fist (the chain hand) is overhead with the trunk leaning back, and the hook whirls tilted low in front (0.42 s a turn). He shuffles in with three heavy planted steps, then one arc over the top and the slam lands at 2.32. The free-arm pendulum lets go of that arm during the whirl. Hook path `M.hook === "whirl"` in foe-gaoler.js, numbers in `GAOLER_WHIRL`.
- Footwork, all foes: inside a step the feet take as footwork (average speed under 2.2 m/s), the legs no longer flip to the run clip at the step's eased peak. The rear foot lifts as the lead lands, so both feet are never off the floor. A foot still finishing a step starts the next one from where it lands.
- AI ranges set to the measured reach: gslam and gsweep 0-2.2 m.
- Checks: foe_limbs on G: anchor 0 cm in every move, gspin hang 0.54 (was 0.9-1.0) and knee 0 (was 54-109). foe_hits G reach: gslam 2.2, gsweep 2.2, whirl 3.6. foes.py G8 bot 0/3, same as 0.53.4, and the bot loses more HP (35 vs 16).

## 0.55.0 · Dec 20, 2026 (review/foe-anim-0550)
- Reid on 0.53.4: the Gaoler's legs bug out, his body slides over planted feet, his arms contort. These fixes apply to every upright enemy (plan: project files enemy-revamp/anim-natural-plan.md, approved).
- Planted feet stay planted. The joint limits now run in two parts (`gaolerLimits(f, dt, "body"|"arms")`): trunk and legs before the leg IK, arms after the arm IK. Before, clamping after the IK dragged the Gaoler's planted feet 6-40 cm off their spots. Anchor gap is now 0 cm in every move except gspin, which 0.55.1 replaces.
- Knees follow the feet. The IK pole is set from the foot's own yaw, not the hips' frame. Knees on gait legs (walk, strafe, run) are re-solved the same way (`foeKneeAlign`), which fixes the Gaoler's left knee pointing about 80 deg off its foot while walking (his fitted rest legs aren't straight). New `legHinge` IK twists the thigh so the knee bends only about its hinge, never sideways.
- Feet pivot on the ball once the body turns more than 20 deg past them. If the hips pass the support foot's reach, the swinging foot lands right away (`hasten`) and the next step is a quick catch step. The reach maths now use the Gaoler's 1.1 rig scale.
- Soft knees: planted foes sit 2 cm below locked legs (`FEET.soft`).
- Smoother hand-offs. A 0.14 s crossfade from the last pose runs whenever a move or state starts (`foeXfade`). A foot still in the air when a gait stops lands over 0.15 s instead of snapping to the floor. Leg joints are capped at 700 deg/s while the IK isn't holding them, and `plantOut` dropped from 14 to 9.
- Arms: summed twist down an arm is capped at 126 deg (`foeArmTwist`, taken off the forearm so the hand stays on its path). Before: grab 142, Thrower knife 185.
- New check tools/review/foe_limbs.py (TYPE=G|W|T): anchor, slide, stretch, hang, knee-vs-foot, knee pops, arm twist, arm behind back, elbow pops per move. gaoler_joints.py now reports thigh and foot ranges out of GAOLER_ROM: the hinge IK owns the legs, and their frames were checked by eye on a frame sheet. foe_feet worst 2 cm. foes.py duels match 0.53.4 run on the same seeds (C5 and G8 bot 0/3 on both).
- Still open: knee pops in a few Gaoler moves (gsweep, gwhip, gbarge, gcharge, about 20 frames each) and the Watchman strafe/backpedal switch. Those go into 0.55.1 and 0.55.2.

## 0.53.4 · Dec 16, 2026 (review/gaoler-0530)
- Enemy awareness (src/combat/foe-aware.js; Reid: "if their back is to me I should be able to move around"). Idle foes no longer wake whenever you're within 6 m. They see you in a ~120 deg cone, plus a slower ~80 deg more at the edges, never behind, faster the closer you are. They hear you by what you do: walking ~2 m, running 5.5, sprinting 9, a roll 7, a swing 8; through walls at 60%. Awareness builds and drains. From 0.35 they're suspicious: stop, turn and look, then walk over to check if it goes quiet. At 1 they engage. Test: walking 2.2 m behind a Watchman never engages him; running 3 m behind engages in 0.5 s; walking in front at 6-10 m engages in 0.8-1.6 s.
- Backstab: attack close behind an unaware fodder foe (not the Gaoler) and it's the riposte stab from behind (21 of a Watchman's 25 HP).
- Idle life: sentries, Throwers (short, on their perch) and the room-5 Gaoler pace or walk a loop round their post. Anyone busy at a prop leaves it every 10-22 s for a few steps and a look round, then goes back. Seated men, sleepers and ambushers keep their pose.
- Gaoler low-to-high sweep (Reid: reach back should take a bit, then a quick swipe): a long deep load behind his right hip with knees bent, a held coil, then one 0.28 s swipe with legs and hips first. Fist peak 19 m/s, was 9-11. foeCurve gains "lin" (carried through at speed).
- HANDOFF: "Enemy animation method" (the Gaoler process, for all enemies).
- Checks: awareness test above; foe_feet under 3 cm; joint locks 0 out of range; gsweep reach 2.4 m; foes.py 0 failures (G8 bot 2/6).

## 0.53.3 · Dec 16, 2026 (review/gaoler-0530)
- Gaoler's free (left) hand hangs at his side instead of held under his chest (Reid on 0.53.2). It swings with his momentum: a ~1 Hz pendulum at the shoulder (gaolerOffArm), driven by his surges, stops, trunk turns and spins. The swing keys no longer pose it.
- Harder (Reid: "I also want him to be harder. Maybe add some new attacks").
  - gsnare: crouched, the chain whipped round him at ankle height (~280 deg, body-driven). Can't be parried; roll through it. It trips you and the slam follows.
  - ggrab: his free hand seizes you, past a raised shield, after a 0.9 m lunge that reaches ~2.3 m. He lifts you and drives you into the floor (26 damage, knockdown). A roll dodges it; a miss leaves him stumbling (open).
  - Tuning: strings up to 5 blows (chainP 0.7), breathers 1.0-1.6 s, rest 0.15-0.4 s. Grab answers a turtled shield, snare covers his back, and barge and backhand can run into the grab.
- Checks: grab/snare in-place test (caught at 1.4 m and 2.4 m, through a guard; snare hits front and back and leads to the slam; a roll clears it), joint locks 0 out of range, foe_feet under 3 cm, foes.py 0 failures (G8 bot 1/6, 63 HP lost).

## 0.53.2 · Dec 16, 2026 (review/gaoler-0530)
- Gaoler joint locks (Reid on 0.53.1: "his joints need locks ... normal human range locks on each joint"). GAOLER_ROM in foe-gaoler-motion.js: every joint's rotation from rest splits into a twist about the bone and two swings, each held to a human range (shoulder 170 flex / 50 ext / 170 abd, elbow 145, knee 140, hip 120, wrist, ankle, spine, neck). Applied last, after keys, feet and arm IK. Turns are kept continuous with the last frame so a lock never flips to the far edge. Joint speed is capped (arms 1300, legs 1000, trunk 700 deg/s), so an arm-IK flip becomes a quick turn instead of a pop.
- Before: his right shoulder, elbows, right wrist and feet reached almost a full turn. After: 0 frames out of range (new tools/review/gaoler_joints.py).
- Recheck: frame sheets of all 12 moves look human. Peak fist speeds 10-20 m/s (the slam's contact snap of 50 m/s is gone). Reach with the locks: slam 2.6 m, sweep 2.2, backhand 1.6, wheel 2.0; their AI ranges now match.
- Checks: foe_feet under 3 cm; foes.py G8 bot 4/6, 62 HP lost. C5 0/6 this run (the Crawler, untouched; run variance seen 0-4/6 before).

## 0.53.1 · Dec 16, 2026 (review/gaoler-0530)
- Gaoler motion pass (src/combat/foe-gaoler-motion.js; Reid on 0.53.0: arms glued, buttery and slow, the hook's arc not driven by his body). Measured with the new tools/review/gaoler_motion.py.
- Keys can now set a curve (foeCurve: "in" speeds up into contact, "out" snaps off and settles); his strikes speed up into contact and his long wind-ups load fast and hold. Stiffer body spring and a longer hips -> chest -> arm -> hand wave (FOE_SPRING_T, FOE_LAG_T, FOE_HAND_LAG). Strike speeds 9-17 m/s (were 3-7 on the sweep and swing).
- Horizontal hook swing rebuilt: his fist draws back and drives round (IK path) with hips and trunk turning first, and the hook follows the fist on the chain (angular spring, capped ~25 m/s). It trails during the drive, whips through when he stops, and sags when slow.
- The body leads every held swing (hips and trunk turn toward where the fist is going). The left arm counter-swings against each turn. His carriage holds his arms off the belly (left forearm 0.25 -> 0.35-0.49 m from his trunk).
- No pops: a chained blow starts from the last blow's fist position, and the hook eases between hanging, held and thrown.
- Tempo: recoveries after melee blows are 40% shorter; every melee blow can chain (chainP 0.62, up to 4 blows), then a 1.5-2.2 s breather.
- Checks: foe_hits (gback/gturn reach 2.0 m, ranges set to 2.2), foe_feet 1 cm, foes.py 0 failures (G8 bot 4/6, 85 HP lost on average). New ?at=gaoler start.

## 0.53.0 · Dec 16, 2026 (review/gaoler-0530, on 0.52.1)
- Gaoler rework (plan: project files enemy-revamp/gaoler-rework-plan.md). Fitted rig (production/characters/zone1-bodies/gaoler_rig_build.py): officer bone names moved to his body, heat-map weights, spring bones for apron, keys and cuffs, so cloth and iron swing.
- Footwork: stride scales with his size and plants (worst slide 2 cm), heavy gait sway, the hook hangs and swings on its chain between blows, he drifts and shuffles instead of standing still.
- Moveset: gback (backhand return), gwhip (hops back, blow on landing), gturn (wheels round if you're behind him), gcharge (shoulder rush from range). Strings now fire (chainP 0.6; slam, sweep, barge, backhand mix into 2-3 hit combos), shorter rests.
- Grab-and-pull finishers: after a pull he picks strike, stomp, throw or trip into slam, with matching damage and knockback.
- Checks: foe_hits (gwhip reach 1.4 m), foe_feet 2 cm, foes.py 0 failures (G8 bot 5/6, 124 s, 27 HP mean lost, max 48; 60 chains per 6 seeds).
## 0.54.0 · Dec 16, 2026 (review/zone1-loot-0540, on the zone 1 draft 0.52.5)
Zone 1 loot pass, build 1 of 4: breakables (plan: project files zone1-loot/plan.md, approved by Reid).
- 275 breakable props in themed clusters along the walls of all nine rooms: crates, barrels, wine casks on cradles,
  stools, chairs, benches, small tables, plank barricades, weapon racks, shelves of jars, pots, urns, skull piles.
  Blender kit production/environments/zone1/zone1_breakables.py -> assets/zone1/breakables.glb (every board, stave,
  hoop arc and pot shard its own part, 100-900 tris a prop); placement zone1_break_place.py ->
  src/world/zone1-breakables-layout.js (off the route, doorways, enemy posts and staging, controls, fires, pickups;
  a lane kept in front; chests, written pieces and lamps get a metre clear at load).
- They use the arena's system: the officer's swings, rolls and bumps break them; foes' weapons break what they swing
  through, a foe knocked back bursts through one (a walking foe is stopped); ember jars burst them. Pieces settle on
  their own floor and stay out of the walls; rest or death puts everything back.
- Pots, jars and urns: about 40% hold 3-15 runes and three hold an ember jar or ward resin, paid once (saved).
  About 280 runes in all, most off the critical path.
- The art pass's baked crates and barrels (rooms 1-3) left the bake and became breakable clusters; rooms 1-3 rebaked.
- Drawn instanced per room, prop type and 10 m square (frustum-culled), kit materials, no shadows from whole props.
  zone_art.py at its 12 points: draws and triangles no higher than 0.52.1 (single frames swing with the torch shadow).
- Check: tools/review/zone_break.py (placement, swing, bump, foe walk vs knocked back, settle, reset, loot once).

## 0.52.5 · Dec 16, 2026 (review/zone1-draft-0520)
- Every other voiced line at Elian's new quality (Reid: "make sure the other lines we hear have the same quality"):
  the six ghost lines and Iven's six re-recorded on Eleven v4 with delivery tags (the roll call called out, the
  knock teacher low and patient, the bell ghost breaking into a shout, Iven weary then broken at the knockout).
  Same cast except the rope-tier ghost, moved from Lily (now Elian) to Alice. Trimmed and loudness-matched; the
  ghost and Iven rooms in game are unchanged. Script and settings: tools/voice/ghosts-iven-v4.json.

## 0.52.4 · Dec 16, 2026 (review/zone1-draft-0520)
- Officer lean scales with speed like Elden Ring (Reid: "the forward lean might be working against us"): the default
  run (3.05) leaned as far as the sprint (19.6 deg); it now carries ~8 deg, the sprint keeps its ~19.5 deg, and the
  walk stays upright (0.3 deg, unchanged). The weight at a run comes from more shoulder counter-swing against the hips
  (shoulders 15 -> 23 deg peak to peak). Lock-on carriage unchanged. Tune `UPRIGHT.runBack` (officer-anim.js).
  Check: tools/review/explore_posture.py (now walk/run/sprint cases + counter-rotation numbers; jitter unchanged).

## 0.52.3 · Dec 16, 2026 (review/zone1-draft-0520)
- Elian's voice (Reid: "make that not sound like a robot"): all 30 of her lines re-recorded on ElevenLabs' newest,
  most expressive model (Eleven v4) with an actress voice (Lily) in place of the educator voice (Alice on v2), with
  delivery tags per line (whispers, sighs, a tired laugh, urgent in the fight) and natural pauses; trimmed and
  loudness-matched. In game she gets a little more of the stone room (longer tail), still no warble or doubling.
  Tagged script and settings: tools/voice/elian-v4.json.

## 0.52.2 · Dec 16, 2026 (review/zone1-draft-0520)
- Music (Reid: boss, explore and rest music swapping properly): the boss track now plays in a Gaoler fight
  (from the fog sealing his room to his fall), not only Iven's duel; after a win it fades, a hush, then explore;
  after a death it drops fast. Checked by tools/review/music.py: explore in the rooms, the campfire track while
  resting, explore after, boss for the Gaoler and Iven, explore after each, the chapel theme in the pause menu.

## 0.52.1 · Dec 15, 2026 (review/zone1-draft-0520)
- Gatefront enemy builds 0.51.0-0.51.3 merged into the zone 1 draft (reactions, ragdoll deaths, ER strafe,
  soldier brain and alerts, the officer's shield on Watchmen, Watchman Gatefront timings, foe sound, Thrower
  close-range fire, Crawler bite and shake). A parry's reel keeps its own timing beside the new reactions;
  the lock-on still moves to the next foe when one dies.

## 0.52.0 · Dec 15, 2026 (review/zone1-draft-0520: parry 0.50.1 + Gaoler retime + lore 0.49.x)
Zone 1's final rough draft (plan: project files lore/zone1-draft-plan.md).
- Elian Rusk (src/characters/elian.js, assets/characters/elian.glb: Astra's turnaround -> Rodin Low -> rigged on the
  officer skeleton). Met at campfire A with her ear to a pipe; the catch-up when you sit (C1-C5, E2, E3); three
  speaking-pipe junctions (cellars, cistern, ossuary); campfire reactions; the tin cup from the Gaoler's vault
  strongbox; the shirt at campfire C; she joins you for Iven. In the fight she knocks twice (about 70% and 35% of
  his guard, or when you're low): he freezes 2.5 s to listen and every cut is an opening; his guard is 20% deeper
  only while she's there. The knockout: she kneels with the shirt (E23, I6, E24); without her, I6 alone. Iven
  speaks I1 (entering), I2 (wrist catch), I3 (second wind).
- Voices: 36 ElevenLabs takes for Elian (Alice) and Iven (Brian). Every voice now has its own room in
  voice.js: the dead are a shade slower, doubled, hollowed, warbling, with a long cavern tail and a far echo;
  Iven slower and heavier; Elian only the room. Ghosts quieter (Reid).
- Ghost animation (Reid: "zero animation"): breath, weight shifts, drifting heads, each scene's own work looped
  (hands over the kettle, the roll call, the pump hand's three-and-three, rocking, cranking, tracing the crack,
  shivering), and gestures with the words driven by the voice level.
- Chests (src/world/chests.js, mech.glb chest_base/chest_lid): every rune cache, shard and key glint is an
  iron-bound strongbox snapped against a wall or prop (floor under all four feet, a metre clear in front, clear of
  doors, posts, lamps, controls and fires), plus a new one in the lower cistern. Ember jars (1: thrown, burst and
  a burning patch) and ward resin (2: 20 s of 25% less damage), max 5 each, with a small HUD.
- Rune tuning: fodder W 15, C 10, T 22, G 125, chests x0.55, the stair purse 150: a first pass reaches level 7,
  Iven's 800 takes you to 9. Level scaling (progress.js IVEN_LEVEL): Iven tuned to a level-7 build; -3% dealt /
  +4% taken per level under 7.
- Valve order note moved up beside the valves (W8); the greybox note sat at the bottom past the gates it opens.
- The chipped column (P5): the chapel ring column's recipe at 6.6 m (mech.glb "column").
- Shortcut levers X1/X2 moved off their gates onto side walls, with a real lever model.
- Coffin Crawlers climb out clear of the box (C6c's 45-degree coffin trapped him) and guard the spot they climbed
  out to.
- Zone stairs: the body rides the pitch line, the feet probe along his facing and ease out at landings (foot jump
  0.47 -> 0.13 m per frame); the camera never ends up under a stair or landing.
- Checks: tools/review/chests.py, elian.py, zone_stairs.py (new); zone_route.py updated for the moved lever and
  the real Gaoler.
## 0.51.3 · Dec 16, 2026 (review/zone1-enemies-0470)
Gatefront enemies, build 4 of 4: Thrower and Crawler (Astra's earlier zone 1 PDF; her Gatefront study has no thrower
or hound measurements).
- Thrower's close-range fire (flare) rebuilt from T2 (Fort Haight defender): ignites at 0.17 s, draws, the hand
  goes high and stays there as you rush in, leans, and the blast leaves at 0.77 s, through a hit (armor 0.2-0.85 s).
  The blast is real fire now, three bursts down the lane. He starts it earlier against a charging officer.
- Crawler bite: a hound's bite and shake, the head worrying side to side after the snap.
- Checks: foes.py all pass (W5d 6/6 with 65 HP lost, C 1/6, T9 fights back: 12 HP, G 5/6, group reported),
  foe_feet worst under 3 cm, foe_react 0 failures.

## 0.51.2 · Dec 16, 2026 (review/zone1-enemies-0470)
Gatefront enemies, build 3 of 4: Watchman attacks on Astra's Gatefront numbers, and sound.
- Combo: the first cut lands 0.72 s from the carry (was 1.05) after a ~0.85 m step-in (Astra ~0.5 BH), the second
  1.1 s later, the guard back ~1.0 s after it (recovery window 0.93 s after the hit window closes).
- Overhead: the hand goes high, holds at least 0.3 s (longer when he has read your roll), falls in ~0.1 s.
- Running attack (lunge): a low arrival, a held 0.3 s beat, then the late burst.
- Sound (new src/audio/foe-sound.js): footfalls on each heel strike (heavier for the Gaoler, light for the Crawler),
  armour jangle on fast moves and big swings, an effort grunt as each attack drives, hurt grunts sized by reaction.
- Checks: foe_react (recovery after the last hit 0.72-1.05 s, shield 0 frames in the body), foe_feet worst 2 cm,
  foe_hits W combo reach 3.0 m; foes.py W5d 6/6 with 64 HP lost, C 2/6, T 6/6 (fights-back still fails: next build),
  G as before.

## 0.51.1 · Dec 16, 2026 (review/zone1-enemies-0470)
Gatefront enemies, build 2 of 4: the soldier brain, plus Reid's Dec 16 notes (officer's shield, never static).
- Watchmen carry the officer's own shield (Reid: it fits the lore), seated clear of the forearm and the body
  (foe_react.py: 0 of 2015 frames inside the body, worst 0 cm).
- Never static between attacks: in his slot a soldier shuffles guarded one way, holds, goes the other way, the
  head stays on you, the sword tip and shield keep moving; a waiting soldier clangs his shield now and then.
- Alerts: the first to see you points with his sword and shouts; idle foes within 15 m on that level (same room or
  in sight; never the Gaoler) turn out ~1 s later, sleepers within 8 m.
- Soldier brain (Watchman, Thrower): reads at most twice a second; Watchman evade 7% (was 25%), retreat 15%,
  blocks with the shield instead (70%, shield stamina from 0.51.0), punishes a flask only within 3.5 m, walks in
  guarded at ~1.3 m/s and runs only past 8 m, keeps 2.0-3.2 m, 1.1-2.2 s between attacks. Thrower evade 30%.
- Checks: foes.py W5d bot wins 6/6 with 54 HP lost (easier one on one, as planned; the "too easy" rule now lets a
  Watchman lose if he still costs 30+ HP), C 4/6, T 6/6 (still fails "fights back": 0.51.3), G 6/6 (as before),
  new group duel (armoury, reported), the Gaoler is kept out of the W5d duel (his room is next door);
  foe_feet worst slide 2 cm.

## 0.51.0 · Dec 16, 2026 (review/zone1-enemies-0470)
Gatefront enemies, build 1 of 4 (approved plan, project files enemy-revamp/gatefront-plan.md B and C; beats from
Astra's Gatefront frame study). New file src/combat/foe-react.js.
- Hit reactions by blow and side: light flinch 0.35 s knocked away from the blow (front, rear, left, right); the
  second cut inside 1.2 s or a running light is a stumble (two steps back, 0.5 m); a heavy plays Astra's three beats
  (recoil, crest ~0.5 s, folded ~0.85-1.1 s, upright 1.7 s); a heavy into the shield, or the shield's stamina spent
  (3 blocked lights), is a guard break (shield arm out, chest folds, upright 2.2 s); the sprint heavy knocks him
  down (2.8 s with a get-up); foeReact(e, "parry") is ready for the parry thread. All but the flinch are openings,
  and a bigger reaction is never cut short by a smaller one.
- Commitment: soldiers track through ~40% of the wind-up, then turn at most 90 deg/s (Gaoler unchanged; ?commit=off).
- Collapse deaths: the shared ragdoll (collapse.js script foeDeath) now works in the zone (zone floors by level,
  walls stop the trunk); on the ground in ~0.6 s, weapon stays in hand (?foedeath=old for the keyed fall).
- Locomotion: the officer's ER walk clip, and the ER strafe set on foes: hips open into the travel with the chest on
  you, backpedal runs the cycle in reverse; stumbles step with real legs.
- Checks: tools/review/foe_react.py (new), foe_sheet.py (new contact sheets: react / moves / walk); foes.py W 3/4,
  C 0/4, T 4/4, G 4/4 (unchanged pattern); foe_feet worst slide 2 cm.

## 0.50.1 · Dec 15, 2026 (review/parry-0501, on review/zone1-enemies-0470 0.50.0)
Lock-on (0.49.2) and parry (0.49.3) rebased onto the Gaoler build. Gaoler: gsweep, gcast, gswing and gspin can be
parried; gslam, gdrag and gbarge can't (foe-strike.js M.parry). No parry while hooked on his chain.
## 0.50.1 · Dec 15, 2026 (review/zone1-enemies-0470)
Gaoler retimed from Astra's G6-G9 sheets (uploads da0d453a).
- Chain spin: a turn every 0.30 s (was 0.7) while he walks in at ~1.4 m/s on the walk clip (no more sinking hips);
  the loop breaks at 2.6 s, slows into one wide arc with a knee lift, the arm goes up again and the slam lands
  ~1.1 s after the break (3.62 s), then he stays folded and rises over ~1.25 s.
- Drag: hook flies 0.33 s, he stays folded in a long lunge until the haul, hauls in 0.55 s, upright ~0.7 s later.
- Brute footwork: corrective steps take 0.30 s (was 0.48).
- Slam and sweep: held slam tell, sweep and barge chain on; rest between attacks 0.7-1.3 s.
- Checks: foe_hits G reaches 2.6-3.6 m, spin misses only hugging him (0.8 m); G8 duel bot 6/6, HP lost 4.

## 0.50.0 · Dec 15, 2026 (review/zone1-enemies-0470)
The Gaoler miniboss (approved plan, enemy-revamp/plan.md §4) plus Reid's fireball and shield notes.
- The Gaoler (FOE_TYPES.G, src/combat/foe-gaoler.js): 130 HP, poise 3 cuts, 7 moves: held overhead slam, two-hit
  sweep (chains into barge or slam), hook cast (catches, holds and yanks the officer in; no roll or swing while
  hooked), chain swing (misses inside ~1.2 m: roll in), drag, shoulder barge (guard break), and the chain spin
  below 40% HP. Fog seals rooms 8 and 5, boss bar "WARDEN OF THE LOWER CELLS", felled banner, stays dead on reload,
  opens door 27. Hook and chain are real meshes; the chain is a sagging instanced line hand to hook.
- Fireballs (src/render/flames.js): a sprite pool of flame, ember, smoke and core. The lit pot burns in the hand,
  flies as a ball of fire with a trail, bursts and leaves a burning patch. The orange sphere is gone.
- Watchman shield: placed from the forearm with its face out, then slid out until clear of trunk, head and thighs.
  Guard holds it upright in front of the chest; carried, it hangs at the side. 0 clipping frames of 1,919 checked.
- Checks: foes.py G8 duel added (the bot dodger wins 6/6 losing 3 HP, a passive officer lasts 21 s). Known fails:
  "Thrower run down doesn't fight back" (since 0.49.1); Crawler duel now 1/6 for the bot.

## 0.49.3 · Dec 15, 2026 (review/parry-0493, on review/lockon-0492)
Shield parry and riposte (Reid; plan project files parry/plan.md, approved). Astra's sheets: project files
parry/astra-output/parry-and-riposte.pdf (checked: times in order, 1E active marker 0.183-0.350 s matches ER's
4/6/14 f within a frame; angles, shield face and riposte input window were not measurable, set by design).
- E with the shield on the arm parries (an interact prompt on screen keeps E as interact). Active 0.15-0.35 s,
  actionable at 0.80 s, 14 stamina; earlier in the startup it half-blocks (50% chip), later it is a clean hit.
  Presses during a swing/roll are buffered; attack/dodge pressed in the recovery fire at 0.80 s.
- Parryable: Watchman sword, Crawler claws/bite, Thrower knife (foeHitParryable, the revamp's blade test);
  Iven's sweep, hook and upswing. Not: bash, kick, charge, pots, Iven's slam, leap, skyfall, whirl, shoulder, cast.
- Reid's rule: each enemy counts parries (no decay); 1st and 2nd make him reel 1 s, the 3rd breaks his stance:
  arched open, down on the right knee by 0.85 s, open 3.2 s, up by 4.3 s. Attack within 2.3 m in front
  (Iven 2.7 m) = the riposte: step in, draw back, stab at 1.05 s, held on the blade, pulled out at 3.0 s
  (damage 35% / 65% of 3x an opening cut), back in guard at 3.7 s, 4.0 s total; nothing lands on the officer
  meanwhile. The victim is jerked up on the blade, then thrown back onto his haunches (or dies at the pull).
- New src/combat/parry.js (`PARRY`), OFFICER_MOVES.riposte, PARRY_POSE layer (officer-shield.js), FOE_KEYS
  reel_parried / reel_broken / reel_impaled / reel_shoved, Iven ivenReelPose (iven-anim.js, knee IK, clapper
  grounded). Check: tools/review/parry.py (PASS).

## 0.49.2 · Dec 15, 2026 (review/lockon-0492, on review/zone1-enemies-0470 0.49.1)
Lock-on on Tab with lock-on camera settings (Reid). Plan: project files parry/plan.md (parry follows as its own build).
- Tab toggles lock-on (Iven in the duel, the zone foe nearest the middle of the view); Q still works as a backup.
- New settings (Controls & settings, saved in localStorage "bk.lock"): Toggle / Hold Tab; switch target with a
  mouse flick (140 px within 0.18 s, picks the next foe on that side); lock the next enemy when yours falls (ER);
  lock-on camera distance Close 3.5 / Standard 4.15 / Far 5.0 m.
- A held foe is let go past 20 m (acquiring still needs 14 m) or out of sight.
- New src/camera/lock-on.js (`LOCK`, `lockKey`, `lockMouse`, `lockSwitch`); foeToggleLock(quiet), foeLockable(e, far).
  Check: tools/review/lock_on.py (PASS).
## 0.49.1 · Dec 15, 2026 (review/zone1-lore-0490)
Reid on 0.49.0: heard no voices, saw no ghosts (the lamps were too easy to miss).
- Real voices for the six ghosts: ElevenLabs (multilingual v2, premade voices: Will, George, Bill, Lily, Harry,
  Callum), assets/voice/V1-V6.mp3, ~1,000 characters of the free tier's 10,000. The Web Audio listener now follows
  the camera, so each line comes from its ghost.
- Unlit lamps show a cold flickering ember, and the voiced ones murmur when you're within 7 m; E reaches 2 m.
- The roll-call lamp (V2) moved next to the descent-stair route.

## 0.49.1 · Dec 15, 2026 (review/zone1-enemies-0470)
Enemy combat revamp, pass 1 (Reid: blades hit him without touching; enemies slide; wind-ups too quick). Plan: project
files enemy-revamp/plan.md. (0.49.0 = lore, 0.49.2 = lock-on: other branches.)
- Hitboxes from the real weapon (src/combat/foe-strike.js): a blow lands only when the posed sword, shield, claws,
  jaw, knife, kicking foot or charging body touches the officer's capsule, swept between frames in 5 sub-steps.
  The old reach/arc cone only when a foe wasn't posed lately. tools/review/foe_hits.py: before, 209 of 700 test
  swings "hit" with the blade nowhere near. For the parry: foeStrikeVolumes, foeStrikeContact, foeStrikeBy,
  foeHitParryable; injure() gets the foe as a 4th argument.
- Timings from Astra's frame-stepped references (src/animation/foe-timing.js, ?foetime=old for A/B): Watchman
  2-hit 1.05/1.85 s (was 0.62/1.2), overhead 1.26 (0.95), bash 0.78 (0.36); Crawler leap strike 0.85-1.04, double
  claw ~0.45 s apart, back hop 0.95 s; Thrower lob release 0.73, panic 0.56; the rest stretched per type (W x1.6
  wind-up, C x1.25, T x1.3). Every recovery holds low before rising.
- Planted feet (src/animation/foe-feet.js): leg IK onto world anchors; an attack's step-in is real footwork (lead
  foot plants before the body arrives, the back foot drags up after), corrective steps on turns, hips drop for
  long stances, rear heel lifts, hips sway over the supporting foot. Running lunges/charges use the run clip, fast
  back/side steps hop. tools/review/foe_feet.py: worst planted-foot slide 1 cm over every W/T move and a 120 deg turn.
- Sword and knife arms follow authored paths by IK (src/animation/foe-hands.js): wound behind the shoulder, full
  reach at contact, follow-through low across the body. Keyed poses ride a hip->chest->arm lag (2-5 frames) and an
  underdamped spring (overshoot and settle). Step-ins and move ranges matched to blade reach.
- Bot duels (foes.py, 6 seeds) vs 0.48.5: Watchman bot wins 4/6 (6/6), Crawler 4/6 (3/6), Thrower 6/6 (6/6, HP
  lost 2 vs 14: its slower throws don't get off before the bot closes; foes.py flags it).

## 0.49.0 · Dec 15, 2026 (review/zone1-lore-0490, on 0.48.5)
Zone 1 lore, build L1 of the approved lore plan (project files lore/plan.md v3, script lore/script.md, world
lore/lore-bible.md). A mix of voice, paper, paint and stone, so nothing is all notes or all voice.
- voice.js: one spoken line at a time, the music ducks under it (score.js), subtitles off by default (?subs).
  Recorded lines will be assets/voice/<id>.mp3 (ElevenLabs, L4), panned in the room through the impact reverb;
  until then the browser's speech voice reads them as a stand-in. knockSignal(): three knocks, a pause, three.
- lore.js: 9 crew lamps, dark for 112 years. E with the torch in hand lights one; a ghost of the lower watch rises
  (the hollow body, a cold fresnel rim, posed in their last hours) and speaks: Tomas the cook (cellars), the roll
  call (descent stair), the pump hand who teaches the knock and then knocks (lower cistern), the woman tying the
  cup (ossuary), the one who's sure Mara will come (armoury), the bell ringing "accounted for" (chapel approach,
  last before Iven). Three silent scenes: two men on a seized wheel, a woman listening at a crack, three passing
  a cup. Lit lamps are saved; ghosts are built hidden at load so the shader warm-up compiles them.
- Written pieces (E to read on a card; walking off closes it): the carved lie over the gatehouse door, Elian's
  field note, the painted chapel signal board (teaches three-wait-three = crew present), the crew book, the
  rubbed-smooth portrait, the chairs report, the compensation ledger page. The greybox notes n2/n5 are gone.
- Check: tools/review/lore.py (placement on floors and walls, lamp use, silent scene, save/reload, card).
## 0.48.5 · Dec 15, 2026 (review/zone1-enemies-0470)
Astra's zone 1 enemy package checked (project files zone1-enemies/astra-output/: timings PDF + turnarounds zip; all
14 moves + 2 encounters and all 10 sheets present; reach/travel and tracking mostly unmeasurable, set by design).
- Crawler and Gaoler bodies: Rodin Gen-2.5 Low from the turnarounds (sources: project files zone1-enemies/rodin/),
  rigged on the officer skeleton by production/characters/zone1-bodies/rodin_body_build.py (scale to 1.91 m,
  decimate to 18k, joints moved onto the body's landmarks, symmetrised, nearest-limb weights, 1K JPEG maps):
  assets/characters/crawler.glb, gaoler.glb. The Crawler now uses its own body in game (open hooked hands,
  rig scaled to 1.7 m upright); the Gaoler's body waits for his fight.
- Crawler eased a touch (react 0.24, evade 0.30, counter 0.45), Watchman evade 0.25. Bot duels: W 5/6, C 2/6, T 6/6.
- Astra's timings show ER wind-ups 1.5-2.5x ours (combo hit ~1.1 s vs 0.62, overhead 1.3 vs 0.95, leap 0.95 vs
  0.55): folded into the enemy animation revamp after the walk.

## 0.48.4 · Dec 15, 2026 (review/zone1-enemies-0470)
Art gaps from Reid's playtest of 0.48.1.
- Doors and gates modelled (new production/environments/zone1/zone1_mech.py -> assets/zone1/mech.glb): plank double
  doors with iron straps, ring pull and lock plate swing open away from you; lever / torch / bell-rope gates and the
  Gaoler's gate are iron portcullises that rise; cistern gap rails are timber.
- Water: the flooded sluices (P2) pour across their doorways and drain when the valves turn; the crawler's pool in
  the cistern is a ragged patch of black standing water. The hidden wall (P3) is brick now.
- Coffin lids lean against the three room 6 coffins (the crawlers inside have shoved them off).
- Fix: two room 6 walls were filed under no room, so their greybox stood in front of the baked wall.
- Known: room 5 leak check still finds 14 of 73k rays slipping through hairline joints (nothing visible in game).

## 0.48.3 · Dec 15, 2026 (review/zone1-enemies-0470)
Reid on 0.48.1: AI "great, but almost a little too difficult", wants "a larger variety of attacks", and enemy
shield and weapon models. (Animation revamp waits for Astra's walk; art gaps + torch are the art thread's.)
- Easier by ~15%: reads later (react W 0.26, C 0.22, T 0.28), fewer evades (W 0.22, C 0.35, T 0.38) and counters,
  Watchman blows 13/20/14/16, pounce 14, lob 14. Picks a little more varied (temp W 0.32, C 0.35).
- New attacks (`FOE_MOVES`, keys in foe-anim.js): Watchman sweep (wide low cut: back off or roll), shield charge
  (gap closer, guard break, knockdown), feint (overhead wind-up into a thrust), rising cut (fast, into the
  overhead); Crawler leap (long high bound, knockdown), rake (lateral claw pass), ankle snap (fast, chains); Thrower
  fan (three flicks), fire line (three pots short of you across your approach; `throws[].frac`), knife jab. The
  reads use them too (flask: charge/leap/fan; whiff: rising/snap/knife; back: charge/leap).
- Modelled gear (assets/props/foe-gear.glb, production/props/foe-gear/foe_gear_build.py, ~4.8k tris): plank shield
  with iron rim, boss, rivets and straps; nicked arming sword; riveted kettle helm; clay fire pot with rope sling and
  burning rag; Thrower's belt knife (left hand). Built stand-ins remain as the fallback.
- Bot duels (6 seeds): Watchman 5/6 bot wins, Crawler 3/6, Thrower 6/6; all trigger checks pass.

## 0.48.2 · Dec 15, 2026 (review/zone1-enemies-0470)
- Fix (Reid's playtest): the torch was invisible from the first spawn until a death. The zone's chapel cull
  (zone-interact.js) collected the torch with the chapel because it starts on the landing; it now skips the torch.

## 0.48.1 · Dec 15, 2026 (review/zone1-enemies-0470, on art 0.48.0)
Foe entrances wired to the art pass's staging table (ZONE1.staging), so nobody is found standing frozen.
- Foes start at their staged spots (props nudged off the route carry their foes) and work at them until woken
  (foe-anim.js `FOE_BUSY`): leaning on tables, warming hands at braziers, grinding blades, kneeling at shrines,
  sitting on stools, picking at the bone wall, listening at doors. They let go over ~0.35 s as they turn on you.
- Crawlers crawl out of wall breaches, rise out of the cistern water, lie below coffin rims and climb out over the
  near side, and crouch visibly on the beams (watching) before dropping (fall time from the beam height).
- Door guards can't see through closed doors; opening the door wakes them and their pair (`foeDoorOpened`).
- Throwers run back to their perch (barricade/gallery) when rushed, if it's away from you.
- Foes see over low props (tables, coffins: ZONE1.blocks under 1.7 m); returning foes stay live in culled rooms.
- zoneArtCull no longer sets foe visibility (it marks `e.artShow`; foesPose owns rig.visible), fixing hidden or
  perched foes being shown and distant foes being drawn unposed.
- foes.py: duels use unpropped foes (W5d, C5, T9); group test opens door 08; patrol test pauses the art cull.

## 0.48.0 · Dec 15, 2026 (review/zone1-art-0480 → review/zone1-enemies-0470)
Zone 1 art pass, first build (Reid: "same level of detail as the Iven arena… perf passes… entrances finalized";
plan: project files zone1-art/plan.md, no approval needed).
- All 9 rooms rebuilt in Blender from the layout: closed shells (no square tubes): brick barrel vaults with stone
  ribs on pilasters, recessed wall bays, plinths and cornices, coursed door jambs with segmental arches, cut-stone
  stairs with raking vaults, open spiral tower (sector treads, parapet, ribbed dome with oculus), cistern pit.
- 67 Blender props (tables, braziers, shrine, coffins, beams, barricades, crates, carts, racks, bone walls, breaches,
  columns, well chain) + sconces; Cycles-baked light/AO/grime per room (webp lightmaps).
- Entrance staging: `ZONE1.staging` (40 rows: drop-in beams, crawl holes, wall breach, coffins, seats, doors, idle
  props, perches, braziers) for the enemies thread; props nudged off the route (zone_route: 0 failures).
- Perf: per-room streaming, one shared shader program, 4-light sconce pool (no light toggles), neighbour rooms drawn
  only near a connecting door, far foes hidden and only near foes cast shadows, quantized meshes (78 MB). Frame tris
  roughly halved (0.5-1.3M, 74-191 draws); no big shader compile at Iven's door.
- Known: room 5 hairline gaps (leak check), coffin lids/plank doors/C5 water still greybox-level, 2 missing-file
  404s in the console.

## 0.47.1 · Dec 15, 2026 (review/zone1-enemies-0470; main 0.45.2 merged in)
Foe AI pass (Reid on 0.47.0: "same sophisticated level as Iven… almost pvp… complete moveset… focused on killing me
and staying alive"; plan + research: project files zone1-enemies/ai-plan.md, no approval needed).
- New src/combat/foe-brain.js (`FOE_AI`): reads the officer a reaction time late (swing, whiff, flask, roll + roll end,
  turtling, back turned), scores moves by expected damage minus risk (softmax pick, like Iven), evades swings and
  counters, retreats after two cuts, punishes flasks/whiffs/roll ends, 2 melee attack tokens + group slots (front,
  flanks, Crawlers behind).
- Full movesets (`FOE_MOVES`): Watchman combo, overhead, thrust, shield bash, guard-break kick, lunge, counter,
  backstep, sidestep; Crawler pounce (knockdown), flurry, bite, skitter, hop (hit and run, hurt ones flee and re-hide);
  Thrower lob, flick, scatter, flare, panic, backstep (keeps range, holds galleries, flares when run down).
- Entrances: alert tells (Watchman shield rap, Thrower sparks, Crawler burst from below), idle life (patrols pause and
  look, sentries shift and look round, breathing/sway/head look) so nobody stands frozen. Hidden foes are invisible
  until they burst. Placement props/holes/doors come from the art thread's staging table.
- foes.py: bot locks on, sprints, duels W2/C6a/T9 over 6 seeds.
- Merged main 0.45.2 (officer walk, ER speeds, STAIR); officerStairs kept zone-aware (x-aware floor, past ZONE_EDGE).

## 0.47.0 · Dec 15, 2026 (review/zone1-enemies-0470, on review/zone1-greybox-0460)
Zone 1 enemies, part 1 (plan: project files zone1-enemies/plan.md, Reid approved). Reid on 0.46.x: "exploration
where you have to fight for each step".
- Framework (src/combat/foes.js): every foe thinks only while its room is shown; sight cone and range (shorter with
  the torch planted), hearing (sprints, rolls, swings), groups and nearby foes wake together, a chase that follows
  the player's trail round corners, a leash home (walks back and heals), at most 2 melee attackers at once (the rest
  circle), respawn on rest and on death. Runes on a kill; a death in the zone drops the runes where he fell.
- Both ways: the sword reaches foes through resolveHit (up to 2 per swing; a cut into a recovery is an opening);
  foes hurt him through injure(), now told where the blow comes from (shield, flinch and guard break face it).
  Q locks on to the foe nearest the middle of the view; the fight stance (3.05 m/s, duel stamina) is on near a fight.
- Watchman (sword and shield; blocks half the lights from the front, a heavy breaks it): 2-hit combo 15+15,
  overhead 22 (armoured), shield bash 10; 25 HP (5 lights). Crawler: lunge 18, double claw 10+10, skitters back;
  15 HP. Cinder Thrower: lobbed pot 16 + a 2.6 s fire patch, quick flick 12, panic swing 16; keeps 6-11 m, throws
  from galleries; 15 HP. First-pass timings; Astra's frame-stepped references replace them in 0.47.2.
- Bodies: the hollowed old watch, the officer's own body rotted (assets/characters/hollow.glb, 16k tris, greyed
  maps: production/characters/hollow/hollow_build.py) with built gear: kettle helm, round shield, notched sword;
  hood, satchel, ember pot. The Crawler crawls on the same body until its Rodin body lands (0.47.1).
  Animation (src/animation/foe-anim.js): the officer's mocap walk/jog/run (read only) + carriage + keyed attacks.
- Density: 22 -> 43 fodder by role (sentry, patrol, ambush, drop-in from the beams, ranged perch, sleeper, door
  pairs) and 5 small rune caches. zone_route.py now lists every stretch of over 20 m with nothing and fails over
  25 m (40 m round a campfire): none fail. Cross-branch first pass 11:13 -> 14:58 (fires A 2:07, B 6:48, C 11:58).
- Checks: tools/review/foes.py (numbers, bot duels, passive pressure, triggers, tokens, respawn): all pass.
  Perf: foes draw within 24 m only, culled by a sphere; +20-50 draws and +40-100k tris in a busy room.

## 0.46.2 · Dec 14, 2026 (review/zone1-greybox-0460)
Reid on 0.46.1: lag in the zone, a few-second freeze entering Iven's room, spiral ends still flicker, gaps.
- Freeze: the stand-in bell tower carried a point light that was shown/hidden at the chapel edge; changing the
  number of lights recompiles every material. Lights are never hidden now: the tower and the brazier are emissive
  only, and the four campfires share one light that sits at the nearest fire (campfire.js).
- Lag: deep in the zone the chapel is no longer drawn (zoneChapelCull: its top-level objects without lights are
  hidden and restored to their own visibility; the moon's shadow map stops updating; the half-res shafts skip).
  Headless counts at the spawn: 108 draws / 1.0M tris -> 54 / 0.42M; hub 43 / 0.42M; cistern 80 / 0.43M
  (the rotunda itself is unchanged, 454 / 2.8M on High). From room 9 the chapel shows again.
- Spiral: its curved pieces had inverted faces (drawn dark, and double-sided to show at all, so touching faces
  fought); winding fixed, single-sided again, and the neck plates sit 3 cm under the landing sectors.
- Gaps between walls (spiral corners, wall ends): planned for the art pass, which builds each room in Blender
  as one closed shell (kit walls with corner and junction pieces, the spiral as one lathed tower), plus a leak
  check in tools/review (camera rays from the route that must hit geometry). Hallways get shape there too (not
  square tubes: arches, ribs, uneven widths).

## 0.46.1 · Dec 14, 2026 (review/zone1-greybox-0460)
Reid on 0.46.0: "looks good", the spiral stair bugged out, wants roofs, feels sparse ("fight for each step").
- Spiral rebuilt as true curved solids (zoneSector): one per tread, landings in short pieces, the core parapet,
  the outer wall and a 4.2 m soffit, nothing overlapping (0.46.0's straight boxes overlapped and flickered).
- Roofs: every plate gets a ceiling at its room's clear height, every stair a soffit at 4.2 m; the camera stays
  under the stair soffits. zone_route.py still all pass.
- Density ("fight for each step") is planned for the enemies thread: see STATUS.

## 0.46.0 · Dec 14, 2026 (review/zone1-greybox-0460)
Zone 1, "The Gatehouse Descent": the whole crawl from a new gatehouse start to Iven's stair as a playable greybox.
Layout: Astra's package (project files zone1/), checked and fixed (zone1/layout-review.md; Reid approved A-D).
- Layout data: production/environments/zone1/zone1_layout.py holds Astra's tables (plates, stairs, spiral,
  partitions, openings, markers, route) plus fixes A (48 m start with a dog-leg, narrower hub, fire A central),
  B (room 9 one climb, run-back 126 m / 32 s), C (door 05 is the cellars' one-way, gate 06 gone), D (fire B2 at
  the top of the armoury stair, brazier at door 11). It derives walls (plate edges, shared room boundaries,
  partitions, openings cut), checks stairs/openings/markers and writes src/world/zone1-layout.js.
- src/world/zone.js: walk surfaces (plates, straight stairs, the open-core spiral; stacked floors picked by
  height), collision against walls and doors (no stepping through walls, 0.55 m step up, falls off the 1.9 m lip),
  camera pulled in front of walls and kept under ceilings, greybox meshes per room (2 m grid, branch tints),
  room visibility (current + linked rooms), doors/gates that slide or lift. floorHeight/stairPitch take (z, x,
  yRef) and hand over to the zone south of ZONE_EDGE (16.6); the chapel keeps its exact functions.
- src/world/zone-interact.js: doors (E), levers X1/X2, kick X3, locked gate 23 (key K2), P1 torch bracket (gate
  09 open while the torch burns there), P2 valves (handle K1, west then east), P3 hidden wall (strike it), P4 bell
  rope, P5 column bridge, Gaoler stand-in (E opens the portcullis until enemies exist), rune caches, 3 relic
  shards, 2 keys, 2 notes; enemy markers with patrol loops, bell views, a stand-in bell tower. Saved in PROG.zone.
- Campfires A, B, B2, C (campfire.js makes any number; the landing fire moved to C). Rest/respawn at the last fire
  rested at; a new game starts at the gatehouse. Review starts: ?at=A|B|B2|C|landing.
- tools/review/zone_route.py: route walk through the real collision, spiral, 1 m reachability flood, run-backs,
  13 mechanics. Now: first pass 11:13 (15 s per fodder), fires A 1:37, B 5:03, C 9:13; all pass.

## 0.45.2 · Dec 14, 2026 (review/officer-walk-0470, merged to main Dec 14; built as 0.47.0, renumbered: zone 1 branches use 0.47.0)
New officer walk, smooth stairs, and Elden Ring movement speeds (refs: Astra's frame-stepped ER light-weapon
movement, project files officer-walk/; plan officer-walk/plan.md, Reid approved).
- **Speeds** (Reid: "check base speed against similar games"): like ER, the default is the run, exploring and
  fighting alike, 3.05 m/s (ER run ~3.0 scaled to 1.8 m); sprint 3.9 -> 4.6 (ER ~4.7); **C toggles the walk**
  (1.75, Reid's pick). Exploring used to default to the 1.75 walk. `MOVE` in simulation.js.
- **Walk**: an authored cycle (`officer-walk.js`, `WALK` table) replaces the CMU walk for the officer (Iven keeps
  it; `?walk=old` for A/B). Footprints that never slide, each foot rocking heel -> flat -> ball; pelvis as high as
  the planted legs allow; mocap upper body re-phased. Steps 0.68 -> 0.87 m, 2.6 -> 2.0 steps/s at 1.75 m/s
  (ER-length steps at this speed would need a longer leg), ankles 14 cm apart (was 26), head bob 5.5 -> 4.9 cm,
  walk jerk peak 114 -> 91 m/s^2, toe clearance >= 4 cm.
- **Stairs**: each foot keeps its own tread offset; a planted foot keeps the tread it landed on (never toes in a
  riser), a swinging foot looks ahead and rises in time; the offset is rate-limited (2.6 m/s) so no foot jumps a
  riser in one frame (was ~0.18 m/frame at every tread edge). Feet now sit on the tread at the foot, not at the
  hips. Small extra lean climbing at speed (`STAIR`). Worst jerk on the stairs ~1400 -> 300-450 m/s^2 (walk, run,
  sprint, up and down; flat-ground run/sprint 150-220).
- **Transitions** checked (walk <-> idle, run, sprint, roll, attack, lock-on strafe, 90/180 turns): worst jerk
  equal or lower than the old walk in every case (walk stop 431 -> 171). officer_motion.py total slip 1.19 m
  (baseline 1.21).
- Known: starting off from standing with a 180 turn now happens at run speed and slides the planted feet 0.33 m
  (0.05 when walking); `officerStandLag` was tuned for the walk start.
- New check `tools/review/officer_walk.py [walk run sprint stairs trans]`; officer_motion.py takes TUNE.

## 0.45.1 · Dec 9, 2026 (review/slim-chest-0450, merged to main Dec 14)
Reid on 0.45.0: "fantastic", keep a mild athletic V taper.
- chest_slim.py now tapers with height: the upper chest keeps nearly its full width (SX_CHEST 0.97) and a fuller
  front (SZ_CHEST 0.80), the waist narrows (SX_WAIST 0.84, SZ_WAIST 0.72), smoothstep between y 1.10 and 1.34;
  fade-in starts lower (0.88-1.00) so the belt line narrows too. Waist width 0.58 -> 0.51 m at the belt and
  0.53 -> 0.47 m just above it; chest 0.48 m unchanged; chest depth still ~4-6 cm shallower in front.
- Largest edge change 1.5 cm (compression at the flanks); grip_drift.py still identical to main.

## 0.45.0 · Dec 9, 2026 (review/slim-chest-0450, merged to main Dec 14)
Reid: the officer reads a bit bulky from the front and side; keep the design, slim the chest so he looks like a
dexterous armored fighter. No new Rodin model and no animation changes.
- `production/characters/officer/slim/chest_slim.py` patches assets/characters/officer.glb in place (bind-pose
  positions and normals only; bones, weights, UVs and inverse binds untouched): the chest/belly front pulled back
  26% toward the spine line (front plate ~6 cm, depth at the chest 0.50 -> 0.43 m), the back 8%, the central chest
  13% narrower; fades out by the collar and below the belt. Arm, hand and finger verts are pinned and the field is
  smoothed over the mesh so the armpit/pauldron seam ramps instead of stretching (largest edge change 1.3 cm).
- Checks: grip_drift.py identical to main (grips untouched); the torso only moves inward, so arm/hand, shield
  and sword clearance can only grow; capelet back capsule (backR 0.2) unchanged and still outside the back.

## 0.44.5 · Dec 9, 2026 (review/rubble-0444, merged to main; Reid pre-approved)
Reid: the pillar break "still sounds like a cowbell", make it a thud; and Elden Ring's gold defeat banner with its
sound whenever Iven is defeated (Elden Ring shows "GREAT ENEMY FELLED" for bosses, "ENEMY FELLED" for lesser ones).
- Pillar break sound (column-break.js): a dropping 62 -> 30 Hz sub thump, a low noise body, settling gravel, and a
  second thump as the shaft lands (sfxTone / sfxNoise; long noise now loops its 1 s buffer).
- `showFelled()` (menu.js) from `knockOutIven` (sword.js): 1.4 s after the knockout (`FELLED.delay`), "GREAT ENEMY
  FELLED" in gold Georgia across a dark band (#felled, style.css) swells in from 106% over 0.7 s, holds, fades by
  4.6 s; with a deep swell (a low sine rising a fifth, a dark noise wash, soft high air).

## 0.44.4 · Dec 9, 2026 (review/rubble-0444, merged to main with 0.44.5)
Reid on 0.44.3: "looks great. Perfect. They should break into bigger, heavier pieces though, and not be sent as far."
- `COLUMN_FALL`: 11 pieces of 0.35-0.75 m (was 18 of 0.2-0.5), shoved 0.5-1.4 m/s out plus 0.7-1.5 along the
  swing (was 1.5-4 plus 2-4), lift 0.1-0.6 (was 0.5-2), spin less than half, bounce 0.1, friction 10. Pool 30.

## 0.44.3 · Dec 9, 2026 (review/pillars-0442, merged to main with 0.44.2)
Reid on 0.44.2: "looks fantastic", but the break froze the screen for a second ("that cannot happen"); and the
first hitting turn, while the clapper is still coming off the floor, is hard to read ("feels cheap, sharpen the cue").
- Break hitch: everything a break showed was created on the spot (18 geometries, 18 cloned materials, a cap, and
  first-use shader compiles and texture uploads). Now a pool of 44 lumps and the 8 stump caps share one material,
  are built at load, and `columnPrewarm` compiles their program (plus the dust, splinter and spark bursts) and
  uploads the textures on the first frame. A break only moves pooled meshes; clearing shrinks and sinks them.
  Headless (SwiftShader) frame at the break: 583 ms before, 9.8 ms now (median frame 4.2 ms). Looks unchanged.
- First-turn cue: a chain rattle as he pays it out, then sparks and a rising iron scrape along the clapper's path
  while it grinds the floor (`spinCue`, bellkeeper.js), and it lifts a little sooner (knee height by the time it
  first passes you).

## 0.44.2 · Dec 9, 2026 (review/pillars-0442, merged to main)
Reid: "if the weapon collides with a pillar, I want them to break and crumble, having the rubble visible on the
floor for a second or two before clearing" (go given Dec 9).
- New src/world/column-break.js (tune `COLUMN_FALL`). On the Tolling chain's hitting turns the clapper smashes any
  ring column it reaches (`clapperColumnBreaks`, bellkeeper.js). No new models: the columns are baked into
  chapel.glb, so the chapel shader cuts a broken one away above a 0.7-1.4 m stump (`COLUMN_BREAK` uniform,
  chapel-model.js), a jagged cap closes the stump, and 18 rough lumps in the kit's block stone fall, bounce and
  lie ~1.6 s before sinking away; stone dust and a crash. The stump keeps its collision. Death/reset stands them up.
- Check: chain spin 5 m from a column breaks it (and its neighbour), rubble clears ~4 s later, no errors.
  The columns sit 10.8 m out and the spin reaches ~5.6 m, so it happens when he fights near the edge.

## 0.44.1 · Dec 9, 2026 (review/chainspin-0441, merged to main)
Reid on the Tolling chain (0.43.0): pick the chain up and turn once before it's off the ground, two turns that hit
(barely time to dodge the second after the first), yank it back into his hand. Then (on the 0.43.1 preview): all
three turns hit, the chain fully taut at shoulder height on turns 2-3, chain contact does small damage, and use it
much more often.
- Wind 0.45 s (the pick-up at `SPIN.pick` 0.3 s). Active 2.25 s: a first turn gathering speed (`SPIN.first` 1.0 s,
  dragging the clapper off the floor and up), then two steady turns (`SPIN.turn` 0.7 s). Hits at ~0.95, 1.75 and
  2.4 s: one per turn.
- Taut chain: each frame the radius is solved so the clapper's eye sits a chain's length from the yoke hoop, at
  `ORBIT.y` 1.4 m (the officer's shoulder): ~5.6 m out. `ORBIT.live` feeds the hit test.
- Damage: the clapper's end (outer ~1 m) 22, the chain inside it `IVEN_DAMAGE.spinchain` 8; inside 1 m of him is
  safe. Then the yank (0.3 s, the clapper arcs up into his hands) and the dizzy stumble (1.3 s).
- AI: picked as often as in 0.43.1 (a 2.2x favour was "waaay too much", Reid); `AI_MOVES.favour` stays available.

## 0.44.0 · Dec 9, 2026 (review/campfire-music-0440, merged to main)
Campfire music (queue item 1 of the music plan): resting no longer borrows the chapel/title theme.
- New track "Ember" (production/score_rest.py, assets/audio/ember.ogg, ~69 s loop, D minor like the rest of
  the score): harp arpeggios over a warm string bed, the cello sings the chapel theme's rising third and its
  answer, a far flute once a loop. Plays from the top each rest, fades in under the veil, out as he stands.
- Veil stings: "kindle" (harp roll up D minor + string swell) as the screen covers when he sits, replacing the
  synth blip; "rise" (the signal falling A-F-D) as he stands to leave. score.js `scoreSting()`.
- The chapel theme stays the title/pause music; exploration resumes as before after resting. Tune levels in
  score.js `SCORE.ember` and the stings' gain in rest.js.

## 0.43.0 · Dec 9, 2026 (review/iven-ai-0420, merged to main; includes 0.42.1)
Reid on 0.42.0: "he feels much harder, but I think our damage might just be too high... or maybe his health is
too low"; then: a sweeping range attack (two full circles on the chain), and "he should be able to dodge our
attacks more consistently, especially if the officer is linking multiple attacks". Plans: project files
iven-ai/balance-plan.md, iven-ai/spin-dodge-plan.md.
- 0.42.1 balance (Elden Ring: Margit 4,174 HP takes ~25-30 early R1s; ripostes 2.6-4.2x a hit): the officer's
  "opening" damage into Iven's recovery was 3.2x (16 / 20 / 27), so ~8 cuts killed him. Now ~1.35x: 7 / 9 / 14
  (officer-moves.js); ~18 light cuts or ~9 heavies. The grate catch is the crit: x1.8 (sword.js). Iven HP 125 and
  his damage to the officer unchanged (already ER-like: 2-7 hits).
- Tolling chain (`chainspin`): coils right, lets the clapper out on the chain and turns twice with it (speeding
  up), clapper 3.3 m out (`ORBIT`, iven-anim.js `ivenOrbit`), 22 per turn, one hit per turn; safe hugging him
  (< 1.3 m) or beyond ~3.75 m; hauls it in and stumbles, dizzy (a big opening). AI: `AI_MOVES.chainspin`, mid
  range and behind. Sheet: `iven_sheet.py OUT chainspin` (top-down camera).
- Dodging: chained cuts (2nd/3rd of a combo or within 1 s of the last) 80 / 90%, first cut 45 / 55% (was 35 / 50),
  up to 3 in a row; he hops out of a chained cut from his hit window's end. No dodging out of the big openings
  (`AI_OPEN`: grate catch, Falling sky crater, shockwave, whirl and chain spin). `iven_ai.py`: string 19/20
  evaded, a lone peck into his recovery lands 14/20; all checks pass. Bot: 0/10 wins (0.42.0: 2/10), Iven left
  with ~60/125 guard on average; the chain spin landed 7 of the bot's 43 hits taken.

## 0.42.0 · Dec 9, 2026 (review/iven-ai-0420, merged to main with 0.43.0)
Reid on 0.41.0: "He still feels too easy. much too easy." Luke's playtest: he should pick moves for damage and
self-preservation. Plan: project files iven-ai/plan.md; timings from Astra's boss reaction PDF (uploads 1be3c715).
New src/combat/iven-ai.js (tune `IVEN_AI`; `?iven=easy|hard` scales it, `?iven=old` = the 0.41.1 AI):
- Reads the officer 0.18 s late (0.14 s phase two; Isshin leans away 0.17-0.33 s after a swing, Godfrey answers a
  flask in 0.05-0.15 s): flasks, swings started in his reach, swings that whiff, rolls during his wind-ups.
- Moves are scored (`aiScore`): reach and time to contact (`AI_MOVES`, measured with `iven_ai.py reach`) against
  what the officer is doing (mid-swing, rolling, drinking, low stamina, shield up) times `IVEN_DAMAGE`, minus how
  long he's open after a miss with the officer close; soft pick, still never three of a kind.
- Punishes: flask (75/90%: snap blow close, glide in mid, Falling sky far; drops a wind-up < 0.3 s old to do it),
  whiffed cut (65/85%: quickest blow that reaches, no cooldown), the rolled-early habit (after 3 samples, a hold
  timed so contact comes 0.68 s after the officer's usual roll; cap 0.55 s), hanging back (glide or Falling sky).
- Self-preservation: hops or skips clear of swings (35/50%, +25% vs heavies, more as he gets cut, out of the
  back of his recovery at 70%) with i-frames until he lands, and counters 0.13 s after landing; after two cuts
  in 2.2 s (when the 3-hit punish isn't ready) he hops out instead of trading; more of both under 30% guard.
- Strings: follow-ups scored from the moves that flow out of each one (`AI_FLOWS`), a third 15/40%, some through a
  step (skip into the cast, back-hop into the slam).
- Checks: `tools/review/iven_ai.py` (flask near/mid/far, whiff, heavy evade, roll habit, nothing while down,
  wind-ups >= 0.45 s: all pass). Bot (now drinks, throws heavies, falls for 60% of holds): old AI 6/6 bot wins,
  14 hits taken; new AI 2/10 wins, 40 hits in 10 rounds, Iven's guard left avg ~22. `punish.py` now runs with
  `?iven=old` (identical to main); with the AI on he evades some scripted cuts so the punish fires less often.

## 0.41.1 · Dec 9, 2026 (review/iven-agility-0410, merged to main)
Reid on 0.41.0: "I love it", but use the Falling sky from closer and he's still "much too easy". Quick knobs only;
the move-choice AI rework is its own thread (0.42.0).
- Falling sky from 4.5 m out (was 7), after 0.35 s (was 0.6), at most every 6 / 4.5 s (was 8 / 5.5).
- Chains 55% / 70% (was 42 / 60), gives ground 10% / 4% (was 20 / 8), cooldown 0.15 / 0.08 s (was 0.25 / 0.12),
  phase-one wind-ups 0.75-1.1x (was 0.8-1.25x), glide openers 50% (was 35%).
- Bot (6 rounds): 5/6 wins, 10 hits taken (0.41.0: 5/6, 11). The bot stands at 2.4 m and dodges on reflex, so it
  barely sees the closer Falling sky; Reid's playtest is the real measure.

## 0.41.0 · Dec 9, 2026 (review/iven-agility-0410, merged to main with 0.41.1)
Iven agility and drama pass (Luke's playtest: "more dramatic, unnaturally agile for his age"; plan: project files
agility/plan.md, approved by Reid; references frame-stepped by Astra, two PDFs, incl. ER rig yaw tracks).
Damage and move choice unchanged. New `src/combat/iven-agility.js` (`AGILITY` tunables, `IVEN_STEPS`).
- Tells: the tell pose arrives at 55% of the wind-up and is held alive (keeps sinking/coiling ~13% and turning to
  you), then snaps (`IVEN_MOVES[...].tell`, `ivenTellTime`). Feints dropped (no reference has one): tracking holds
  instead, slam/leap 0.35-0.65 s, rare 1.2-1.5 s Margit hold on the slam, 20% short holds on sweep/upswing/hook.
- Played lengths map onto the authored keys (`spans`): sweep active 0.92->0.78 / recover 0.8->0.6, cast
  1.04/1.12/0.9 -> 0.95/1.0/0.75, slam recover 1.32->1.2, yoke 0.75->0.65, hook 0.7/0.94 -> 0.62/0.75, upswing
  recover 1.0->0.8, whirl 1.0/1.5 -> 0.85/1.2, Falling bell 0.75/0.35/1.4 -> 0.7/0.5/1.2 (real jump, ~1 m feet up),
  Falling sky crouch 0.8->0.65, recover 1.8->1.5. No wind-up under 0.45 s. Chain gap 0.35->0.2, cooldown
  0.38/0.22 -> 0.25/0.12.
- Re-keyed: twist ~1.6x on the horizontal swings (chest ~90 deg in the coil), hips lead the chest by 0.05 s on
  wide swings and the chest leads by 0.03 s on overheads (`wave`), deeper impact crouches (~0.6 m), longer lunges
  (sweep 1.3 m, slam hops in 1.1 m, Falling bell 2.6 m), cast and upswing open from a back-hop, whirl drifts 0.8 m
  and leaves the floor, wider bell's-breath stagger and arms.
- Footwork: back-hop (0.47 s, 2.2 m), high Margit back-hop after big moves, low glide that opens into an attack
  with +1 m momentum, side-skips while circling, back-hop openers into the slam/cast. Ready stance sways.
- Move frames now turn about where he stands (planted feet no longer swing when he turns after a lunge).
- Check: `tools/review/iven_agility.py` (per-move timings, travel, feet height, planted-foot slide, spikes).

## 0.40.4 · Dec 9, 2026 (review/systems-0400, merged to main; 0.40.0-0.40.3 were its review builds)
Reid on 0.40.3: "his knees should be spread wider and feet on the floor, leaning forward on his knees. the
readjust should just be a small stretch."
- Seated pose (`SIT`, officer-rest.js): boots flat on the stone 0.27 m either side of centre, toes turned out
  with the knees; trunk leaning forward ~50 deg with the forearms across the knees (elbows over them, ~68 deg
  bend) and the hands between them; the sword stood point-down in front; head lifted toward the fire.
- Readjustments are now one small stretch every 6-10 s (`FIDGETS.stretch`, `FIDGET_WAIT`): he sits up a little,
  rolls his shoulders back and lifts his head, then settles forward again.
- `rest_joints.py`: all within human ranges (trunk 50/55, torso-thigh 55 deg, knees 73 deg, no pops).

## 0.40.3 · Dec 9, 2026 (review/systems-0400)
Reid: "while resting the officer should be seated on the log and readjust himself every now and then".
- Behind the transition screen he is put on the log; the rest view shows him seated there across the fire
  (`officerSitLog` back in officer-rest.js, held at full sit; no walk, sit-down or stand-up).
- **Readjustments** (`FIDGETS`): every 4-8 s one of: a weight shift onto one hip (hips slide and roll, trunk
  stays upright), straightening the back with the shoulders rolling back, a look down the stair, re-settling the
  forearms on the thighs, or sliding a foot forward and back. Smooth rise and settle, never the same twice running.
- `tools/review/rest_joints.py` is back: runs every readjustment to both sides while seated and measures each frame
  against human ranges (knees, hips, elbows, spine, neck, ankles, pops). All within range.
- The hint line is cleared when you rest, so it doesn't sit over the view.

## 0.40.2 · Dec 9, 2026 (review/systems-0400)
Reid: "scrap the walk to and from the bench, as well as the sit and stand animation ... a quick transition
screen that covers it ... when leaving ... tp the player back to where he was when he rested" (Elden Ring).
- **Transition screen** (`#restVeil`, shell.html/style.css; flow in rest.js): fades up in 0.35 s, black with a
  low ember glow and embers drifting up, the place ("GATEHOUSE STAIR"), a title ("Campfire" / "The watch
  resumes"), a gold rule and a line of advice (`REST_TIPS`, rotating), a small turning ring at the corner.
  Rest: health, flasks, breakables and the save are restored behind it; after ~1.6 s it fades onto a still view
  of the fire and the seat log with the rest menu (the officer is hidden there). Leave: the screen again, he is
  put back exactly where he stood and facing the same way, camera as it was, ~1.2 s.
- Removed: the walk to the log, the sit and the stand (officerSitLog), the torch stood against the log, and
  `rest_joints.py`. The seat log stays as set dressing.
- Fix: the killing blow's knockback no longer carries into the respawn (reset clears `hurtState.push`).

## 0.40.1 · Dec 9, 2026 (review/systems-0400)
Reid's review of 0.40.0: the sit's legs went wonky, the Blender models were too plain, the camera was odd
leaving the fire, and no joint may bend past what a human skeleton can.
- **Sits on a log** now (`officerSitLog`, officer-rest.js), the ending's bench-sit method: he walks round the
  fire to the seat log on the wall side (round it on the landing, never onto the treads), turns his back to it,
  and lowers with the weight over his feet while the chest comes forward, then sets down and straightens.
  Feet stay planted and slide 16 cm forward; forearms rest on the thighs, the sword hangs blade-down by his knee,
  a carried torch is stood on the stone against the log. Standing is the same curve backward. Limbs blend from
  the pose they are in (no elbow/knee flips), and the hands start from where the leaning body carries them.
- **Joint ranges** checked every frame of the walk, turn, sit, hold and stand from two approaches
  (`tools/review/rest_joints.py`): knee <= 150 deg and never bent backward, torso-to-thigh >= 50 deg, thigh out
  <= 40 deg, elbow <= 150 deg and never bent backward, trunk lean <= 55, side bend <= 20, neck <= 50, ankles over
  the stone, no joint jumping more than an ordinary walking foot does in a frame. All pass.
- **Models rebuilt** (`campfire_build.py`): sculpted, displaced fieldstones (Poly Haven rock_boulder_dry), an ash
  and burnt-ground bed (burned_ground_01), split bark logs (bark_brown_02) with charred tips whose crevices glow,
  end grain, coals; a felled seat log on chocks with a branch stub; the flask with a bronze collar and foot ring,
  leather cord, cork and red wax seal. Tinted to the chapel's tones in campfire.js. ~13k triangles in all.
- **Leaving the fire**: the follow camera takes the fire view's bearing and dollies out along it (it used to
  blend toward the old camera, then snap behind him).

## 0.40.0 · Dec 9, 2026 (review/systems-0400)
Systems slice from design bible 1 (sections 4, 6, 7; plan: project files systems/plan.md, approved by Reid with the
sitting rest animation added). Iven's moves and damage untouched; rune amounts are placeholders until the
damage (0.39.0) and AI passes.
- **Campfire** on the gatehouse stair's top landing (`src/world/campfire.js`; Blender model
  `production/props/campfire/campfire_build.py` -> `assets/props/campfire.glb`, nodes `campfire` and `flask`).
  E rests: full health, flasks refilled, breakables back, respawn point. Not during the duel.
- **Sitting at the fire** (`src/animation/officer-rest.js`): he steps to his place, lowers onto the floor facing
  the fire (sword-side knee up, sword tip resting on the stone, other leg folded, torch stood upright at his side),
  breathes, and stays seated while the rest and level-up menus are open; gets up when you leave (E / Esc).
  Camera eases to a low front view across the fire (`rest.js`).
- **Runes and levels** (`src/gameplay/progress.js`, menu in `rest.js`): cost `round(100*1.2^(L-1))`;
  Vigor +6 health, Endurance +5 stamina, Might +5% sword damage, Guard -4% damage taken (compounding).
  Bars grow with max health and stamina. Sources: Iven's defeat 800 (once per watch), a watchman's purse on the
  stair 300 (E), `?runes=N` for testing.
- **Death loop**: carried runes drop at the chapel door (boss death); touch to recover; die again first and
  they are lost. Respawn moves from the chapel floor to the campfire (torch/shield keep-kit unchanged).
- **Flasks**: R (R still rings at the rope). 2 at the start, +1 at levels 3, 6, 9, 12, 15, 18; 40% of max health
  at the swallow (0.78 s of 1.4 s), walk 0.8 m/s while drinking, a hit before the swallow spills it. Torch-hand
  drink; a carried torch is held down and out for it. HUD: flask count bottom left, runes bottom right.
- **Save** in `localStorage["blackoutKeep.save"]` (v1: level, stats, runes, flasks, drop, finds, deaths).
  Title shows Continue / New watch when a save exists.
- Music: the rest track (chapel theme) plays at the fire as the placeholder.
- Checks: `tools/review/systems.py` (22 numeric checks), sheet `tools/review/systems_sheet.py`.
## 0.39.0 · Dec 9, 2026 (review/iven-damage-0390, merged to main)
Iven damage rebalance (Luke's playtest: "his biggest impacts should do the most damage, smaller attacks less";
plan: project files damage/plan.md, approved by Reid). Damage only: timings, hit windows, AI, flinch sizes and
shield stamina costs unchanged.
- One table, `IVEN_DAMAGE` at the top of bellkeeper.js (the Falling sky reads it too; `SKY.damage` is gone).
- Falling sky core 46 -> 52, slam 43 -> 48, Falling bell 40 -> 44, whirl 30 -> 34, Rising bell 26 -> 28;
  Loose chain 31 -> 24, Short chain 28 -> 22 (per hit), hook 25 -> 20, Falling sky ring 22 -> 14.
  Yoke 12 and the bell's breath 0 unchanged.
- Weighted by his move choice the average blow barely moves (mid range 32.7 -> 32.2, close 23.8 -> 23.1);
  two Falling sky cores now kill, sweeps/hooks take five. Bot (6 rounds, 0.3 s) still wins all: sanity only.

## 0.38.0 · Dec 9, 2026 (review/roll-tuck-0380, merged to main)
Roll chin tuck (Noah's playtest: "the chin doesn't tuck until he's already getting up"; plan: project files
roll-tuck/plan.md; ER reference: aRRBR4JKEBA dodge roll ~300.94-301.64 s, sheet roll-tuck/er-roll-sheet.png).
- The head has its own key table (`rollHead`, dive-roll.js) instead of riding the arm keys. The chin drops from the
  launch and is tucked ~63 deg (head vs chest) by phase 0.2, before the hands land; before it the head was thrown
  back ~36 deg through the dive and tucked only with the head ~0.4 m off the floor.
- Still bowed (~44-52 deg) through the plant crouch, like ER; eyes come up only at the end of the rise (level by 0.93).
- Neck curls with the chin (`nod`, 0.05-0.2) instead of with the back.
- Gameplay unchanged: ROLL_TIME 0.59 s, i-frames, travel 2.59 m, cost 11. `check_roll.py` matches main except
  stairs-up's biggest per-frame foot step (0.44 -> 0.54 m at f10, same total path). New check `tools/review/roll_tuck.py`.

## 0.37.0 · Dec 9, 2026 (review/shockwave-punish-0370, merged to main)
Iven's answer to three quick cuts: "The bell's breath" (Luke's playtest; plan: project files punish/plan.md).
- Three light cuts that land, each within 1.5 s of the last (a heavy, or Iven hitting the officer, breaks the
  streak): he is rocked back a step and a half, drives the clapper head-down into the floor and folds over it,
  trembling harder as he gathers (rumble, grit drawn in along the floor), then snaps upright with both arms flung
  wide. A dust ring tears out from his feet to 6.5 m in 0.35 s. **No damage**: it throws the officer onto his
  back with the 0.35.0 knockdown (shield doesn't stop it; a roll's i-frames pass through it).
- The Falling sky follows out of the release (he takes the clapper back up in its crouch); after a knockdown it
  lands 0.3 s (0.22 s phase two) after the officer can act, otherwise on its normal timing.
- 1.6 s from the third cut to the wave (1.4 s phase two). Hyper armour through it. Cooldown 14 s (10 s phase two);
  inside it three cuts still get the quick yoke check. If he is mid-swing it starts as that swing's hit window ends.
- New `src/combat/iven-punish.js` (`PUNISH` tunables), move `punish` in iven-moves.js (tremble + free hands in
  iven-anim.js). Checks: `tools/review/punish.py`, `tools/review/iven_sheet.py OUT punish`.
- No other damage changed (the rebalance is its own thread).

## 0.35.0 · Dec 9, 2026 (review/shoulder-knockdown-0350, merged to main)
Iven's yoke check reworked, and a player knockdown (Luke's playtest; plan: project files shoulder-check/plan.md).
- Yoke check tell: wind-up 0.58 -> 0.95 s. He folds deep over his knees, turns the yoke end at you, the back foot
  slides away, holds the coil with a shudder, stamps (sound + dust) and drives. Recover 0.75 s. His answer to
  three quick cuts uses it at ~0.65 s (scale 0.68). Damage 22 -> 12.
- New `src/animation/knockdown.js`: `knockPlayer(from, {push})` throws the officer ~1.8 m onto his back
  (launch 0.42 s, down 0.78 s, rise 0.9 s; 2.1 s to control). Authored like the dive roll and fitted to the floor;
  sword, torch and shield stay in hand. Nothing can hurt him while down (`injure` returns null); a roll pressed
  in the last 0.45 s of the rise fires the moment he is up. Reusable for the coming shockwave (damage is the caller's).
- On a check that lands (not blocked), Iven skips the sweep chain and goes straight into the Falling sky; its hang
  is solved so it lands `SKY.afterUp` (0.3 s, 0.22 s in phase two) after the officer can act, and it counts for the
  skyfall cooldown. Iven starts nothing while the officer is down (`playerDown()`).
- `injure()` now returns "hit" / "blocked" / null. Check: `tools/review/knockdown.py` (numbers),
  `tools/review/knockdown_sheet.py` (frames). Roll on getting up: 12 damage total; standing up: 58.

## 0.34.0 · Dec 9, 2026 (review/input-buffer-0340, merged to main)
Input buffer redesign (Noah's playtest: "animation lock is annoying"; plan: project files input-buffer/plan.md).
- A press during a swing, roll or torch plant is kept for 0.2 s (`INPUT.buffer`, sword.js), not until the move
  ends: early presses are dropped instead of firing half a second later. A button still held when its press
  runs out stays kept, so press-early-and-hold still works. Latest press still wins.
- Block during a swing comes up at the cancel point only if held (or tapped within 0.2 s).
- Getting hit drops everything buffered (`clearBuffer()`), including rolls and torch plants.
- Light attacks can roll (or block) out just after the hit window: dodgeAt cut1 0.62->0.50, cut2 0.56->0.44,
  cut3 0.80->0.64, sprint 0.64->0.48. Walk-out (`moveAt`), chain points, damage, stamina and heavies unchanged.
- Removed the dead `dodgeBuffer`. New check `tools/review/input_buffer.py` (14 scripted cases).

## 0.33.0 · Dec 9, 2026 (review/set-dressing-0330, merged to main)
Set dressing in the chapel (plan: project files set-dressing/plan.md). Built in Blender from code
(`production/props/chapel/dressing_build.py`, no Rodin), one glb `assets/props/chapel/chapel_dressing.glb`.
Lighting untouched; the fight floor (r < 10 m) and the entrance lane stay clear.
- Two dead pilgrims seated against the ring wall: one at the statue's feet with a staff, one by the sealed door
  with his helm, a rusted sword driven into the floor and an open book. Rotted cloth over their laps.
- Bone piles round the room's edge, wall shackles by the door, books and loose pages, a rag heap.
- Four torn banners (faded red, tarnished bell) over the pews and a torn altar cloth in the same weave.
- Hanging chains in the ambulatory and two under the dome; banners and chains sway a little (still in cutscenes).
- Roots through the apse and ring wall and hanging from the oculus rim; cobwebs where the columns meet the vault,
  at the door, the statue, the apse corners and under Iven's bench; wax pools under candle stubs.
- Breakable: 5 skulls, 5 pots, 4 clusters of candle stubs (two on the altar). New breakables kinds `bone`,
  `clay`, `wax` (own sounds); per-prop shard size `BREAK.minSizeOf`.
- Cost: the static set is one node (one draw per material); nothing in the set casts shadows (soft contact
  shade quads under the dead instead). Balanced +32 draws, +80k triangles; render time within noise
  (SwiftShader). New check `tools/review/dressing.py` (placement rule, cost, breaks, reset; `OUT.png view` for a frame).
- Layout comes from ray casts against chapel.glb and the hero props: rerun the build script after a rebake.

## 0.32.2 · Dec 9, 2026 (review/keep-kit-0322, merged to main)
What he holds survives a death (Noah's playtest: "player status on what they're holding and where the torch is
should save between deaths").
- Retrying after a death (the "fall" film) keeps the torch in hand, or left standing where it was planted (it
  doesn't come back to the checkpoint with him), and the shield on his arm or on his back. A plant/pick-up or
  draw/stow cut short by the death keeps whichever state it had reached. `reset(near, keepKit)` in
  checkpoint.js; only the death path passes `keepKit`. New game and the post-ending restart still reset fully.
- If the torch is far away the checkpoint notice says it still stands where he planted it.

## 0.32.1 · Dec 9, 2026 (review/column-damage-0321, merged to main)
Column damage readable in the dark (Reid on 0.30.0: "the column damage isn't very visible in the dark").
- The south-west column's break now runs across two drums and cuts its outline as seen from the fight floor
  (a second scoop toward the side), three colonnettes are snapped (one lost its middle length too), and two
  broken-out blocks and another colonnette piece lie beside the plinth.
- Fresh break faces use the paler plaster set (split off the drum in `chapel_build.py` `drum()`), so the damage
  reads by tone as well as shape. `cut_drum` bites cut a full radius deep and take a list. Chapel glb and
  lightmap rebaked; nothing else changed.

## 0.32.0 · Dec 8, 2026 (review/officer-motion-0320, merged to main)
Officer motion polish: his feet step instead of skating when he turns on the spot and sets off in a new direction
(plan: project files officer-motion/plan.md). Gameplay is unchanged: speeds, turn rates, attack timings, step-in.
- Turning in place, in play (`officerStandLag`, `STAND_TURN`): the rig still turns as fast as before, but standing,
  the hips stay with the feet (up to 0.75 rad behind) and the spine, chest and head twist the rest of the way, so
  he faces the new way at once while the feet step round one at a time (the cutscene stepper `filmStepFeet`, now
  used in play too). 90 degrees takes about two steps over ~0.55 s.
- Setting off: a foot caught mid-step hands over to the foot lock from where it is (it snapped to the clip in one
  frame), and a foot the lock lets go of while the clip sweeps it along the floor now lifts instead of gliding.
- A respawn or a cut that moves him more than 0.8 m resets the standing feet instead of stepping across the room.
- New check `tools/review/officer_motion.py` (18 cases: starts, stops, turns in place, attacks; planted-foot slip).
  Total slip 5.01 -> 1.21 m, no case above 0.22 m. Biggest gains: explore 90/180 starts 0.98/1.05 -> 0.13/0.06 m,
  locked diagonal start 0.65 -> 0.01, light chain 0.50 -> 0.15, heavy 0.31 -> 0.03, turn 90 in place 0.30 -> 0.12.
- Not changed: stops (already 0.0-0.08 m, no braking step added) and the sprint attack (0.16 -> 0.09 m).
- Not done: the Elden Ring turn/stop reference pass (the desktop browser went offline); "Sprint to pivot" is at
  aRRBR4JKEBA 1:31 for a later check.

## 0.31.0 · Dec 8, 2026 (review/perf-0310, merged to main)
Performance pass so High runs on an M2 without changing the look (plan: project files perf/perf-plan.md).
- Moonlight shafts ray-march at half resolution (`shaftsRender`, chapel-atmosphere.js): a depth pass of the
  depth-writing scene at half size, the shaft box depth-tested against it, then added to the frame. The shafts
  went from ~25% of a High frame to ~9%.
- High's torch shadow now redraws like Balanced's (when the flame moves 2.5 cm, at least every other frame).
- Props under 6 cm radius leave the shadow passes; every material, hidden ones too, compiles after the
  reflection probe so the first spark, blood or move doesn't hitch.
- Automatic step-down judges the median frame over two 5 s windows (not one heavy moment), with a 3 s grace
  after play starts or the setting changes.
- F3 or `?perf` on the link: fps, frame ms (average, worst), draws and triangles of the whole frame.
- `tools/review/perf_probe.py`: per-setting numbers and the cost of each part. Mid-duel, 1470x956 at 2x,
  SwiftShader (shares, not M2 ms): High 448 draws / 1.77 M tris -> 341 / 1.12 M, frame -20%; Balanced -12%;
  Low -4%. Low and Balanced gain ~100 draws from the half-size depth pass but still come out cheaper.
- Re-measured on top of 0.30.0's stone kit (merge, Dec 8): frame time High -20%, Balanced -17%, Low -12% vs 0.30.0.
  (Single-frame draw counts swing by ~200 depending on whether that frame redraws the torch shadow.)
- Image check against 0.27.0 at fixed frames: Low and High differ no more than two runs of the old build.

## 0.30.0 · Dec 8, 2026 (review/stone-kit2-0300, merged to main)
Stone kit part 2: chipped columns, arches, doorways and stairs in the bell rotunda (Reid's queue, built without
waiting for plan approval; plan: project files environment/kit-pieces-plan.md). Layout, collision, fight floor and
lighting unchanged; only the chapel glb and its lightmap are rebuilt.
- `stone_kit.py`: `cut_stone` (block on an edge-dense grid; noise-driven chipped arrises and corners, spalls,
  pillowed faces, worn tops), `cut_drum` (column drums, optional damage bite), `voussoir_arch` (varied voussoirs,
  proud keystone), `coursed_jamb` (stacked quoined stones), `fragments` (loose chips). Each stone gets planar
  lightmap islands (`_lm_tag`) and drops faces bedded on other stones (`hide`); inside-out bent stones are flipped.
- Rotunda: the 8 columns are stacked drums with jointed colonnettes, cut plinths, base, capital and impost; the
  south-west column (by the broken pew) has a bite out of its shaft, two snapped colonnettes and their pieces at
  its foot. Entrance arch: 19 varied voussoirs on coursed jambs. Apse: a real round arch (crown 4.6 as before) on
  coursed jambs. West door and east niche: coursed jambs, lintel, relieving arch over a stone tympanum, worn
  threshold at the door (openings unchanged). Stair treads: chipped slabs with worn noses (tops within 2 mm of
  the old grid). Low fragments at the wall foot and the entrance jambs (no collision, out of the fight path).
- Bake: lightmap 1024 -> 2048, islands packed with a fractional margin (UV fill 15% -> 43%), so bounce and grime
  are about 3x sharper than main. Shell 255k -> 320k triangles, same 8 meshes/draws; glb 11.1 -> 14.7 MB,
  lightmap png 1.8 -> 6.2 MB. Block now has more triangles in the torch's shadow pass (it casts).

## 0.29.0 · Dec 8, 2026 (review/destructibles-0290, merged to main)
Destructible props (Reid, Dec 8: "break on collision with me or Iven, or our attacks"). Plan: project files
destructibles/plan.md. No rebake was needed: the baked pews left the bake in 0.23.0.
- Breakable: the 4 pews, the broken pew, the 2 candle stands and the debris pile. Whole: altar, statue, door,
  columns, and Iven's listening bench (the cutscenes seat him on it).
- Triggers: the officer or Iven pressing into one (collision.js; a walk knocks it apart, a sprint/roll bursts it),
  the officer's swing in its hit window (reach + forward cone, works out of the duel, tiny hitstop), Iven's
  clapper head while striking (bellkeeper.js), the Falling sky landing and its shockwave ring (iven-skyfall.js).
  The prop's circles leave `obstacles`, so the way is clear afterwards.
- New src/world/breakables.js: each prop type is cut once at load into up to 16 pieces (its own boards/bars,
  welded by position; long boards cut to <= 0.72 m; crumbs join neighbours). Pieces fly with a cheap step
  (gravity, bounce, floor friction, ring wall and columns) and settle onto their flattest side; when all rest
  they merge into one mesh per material, so a broken prop draws like a whole one. Dust and splinter bursts,
  procedural wood crack / iron clatter. reset() (death/retry) restores every prop.
- Check: `tools/review/breakables.py [OUT.png]` breaks every prop by body, sword, clapper and skyfall: all
  break, settle on the floor inside the ring, merge, and come back on reset; step cost ~0.05-0.2 ms/frame.
  Lighting unchanged (same materials).

## 0.28.0 · Dec 8, 2026 (review/iven-knockout-0280, merged to main)
Iven's knockout is the officer's death fall (Reid: "basically the same as the officer's death animation").
- The same every time, whatever the blow (`src/animation/iven-knockout.js`): the last cut still lands in slow
  motion; he staggers two heavy steps back (0.75 m, stopped by walls), looks down at himself with his right hand
  on his stomach while the clapper sinks to hang from his left hand, its head on the stone; his knees soften;
  at 2.4 s he tips over backward from the heels (1.6 s, `IVEN_KO`), and as his back meets the stone collapse.js
  "deathBack" takes over: slack, the clapper drops, he lies still on his back (asleep ~0.8 s after landing,
  nothing under the floor). The old kneel-and-pitch-forward script ("knockout") is no longer used.
- The camera holds on his chest while he staggers, then drops low as he goes down (`KO_VIEW`, follow.js).
- The bell rope waits until he is down. Removed the old stand-in's slump (rig-pose.js), which leaned the Rodin
  Iven forward 0.42 rad after the knockout.
- The ending: on his back, he first rolls onto his front (1.2 s, `IVEN_WAKE_ROLL`; collapseRelease `roll`),
  then the get-up runs as before. The ending is ~1.9 s longer. Checked with a numeric probe (hips/head height,
  lowest joint, chest facing) and `tools/review/film_sheet.py bench` (runs through, no errors).

## 0.27.0 · Dec 8, 2026 (review/camera-turn-0270, merged to main)
Smooth movement while turning the camera (Reid on 0.26.1: "choppy when I move the camera around").
0.26.0/0.26.1 (explore posture, review/explore-posture-0260) are rebased onto main here, unchanged.
- Cause: W/A/S/D took the raw mouse heading, and the mouse moves it in uneven jumps (its reports don't line up
  with frames: 0, 2x, 1x... per frame, worst on a 120 Hz screen). The officer's path and facing jerked with
  each report, and the camera lerped its whole position while aiming at once, so he slid across the screen
  too. Measured with `tools/review/camera_turn.py` (walk, uneven mouse at 2 rad/s): on-screen jitter 47 -> 2.3
  (60 Hz) and 25 -> 0.8 (120 Hz), facing jerk 30 -> 4-9 rad/s^2, path jerk 7 -> 4 m/s^2. Steady turning and
  straight walking read the same as before.
- `viewYaw` (movement.js) eases after the mouse over ~35 ms (`VIEW_YAW_RATE` 28); the camera and the movement
  keys both use it. Locked on it is the camera yaw itself (code-driven), so the duel is unchanged.
- The camera turns rigidly around a follow point that trails the officer like before (rate 11); props and the
  arena wall still pull the arm in smoothly.
- Exploring, small heading changes (under ~35 degrees, e.g. the camera steering) turn the travel instead of
  cutting the corner: a fast camera swing no longer drops a sprint from 3.9 to ~2.9 m/s (`STEER_RATE` 7 rad/s).
  Bigger key changes and the duel keep the old blend. explore_posture.py numbers identical to 0.26.1.

## 0.26.1 · Dec 8, 2026 (review branch review/explore-posture-0260, on 0.26.0)
Smoother walk with straighter legs (Reid: "a bit jittery", "upper legs might need to straighten").
- Cause of the jitter: the walk clip covers ~10% less ground per cycle than its stride (1.56 m) says, so the
  planted foot slid 8-9 cm forward under the foot lock and snapped forward at toe-off (knee spikes ~330 m/s^2
  against ~13 normal). `UPRIGHT.walkStride` 0.9 corrects it everywhere the walk plays (slip ~0); the sprint's
  extra reach only half shows on the floor (`reachStride` 0.5: steps 1.39 m, 2.8 steps/s). Toe-off knee
  spikes 336 -> ~130 m/s^2. The duel run is unchanged.
- Straighter stance leg: the body rises by however much the planted leg can straighten toward 0.2 rad (most at
  midstance, capped 5 cm, eased in time and never past what keeps the foot down) and the planted leg is
  re-solved onto its footprint. Midstance knee 34 -> 21 deg, hips +2 cm on average, feet stay on the floor.
- Known: the start/stop check's single worst foot-slip frame reads 2.1 m/s (was 0.7-1.6); steady walking slip is gone.

## 0.26.0 · Dec 8, 2026 (review branch review/explore-posture-0260, on 0.23.0)
The officer stands tall while exploring (Reid: "stand tall and proud"), measured against Elden Ring's light-weapon
walk/run/sprint (aRRBR4JKEBA ~0:16, 0:44, 1:11): ER keeps the walk trunk vertical with the head level, and leans
the run/sprint as one straight line from the hips with the head up.
- `officerUpright` (officer-anim.js, `UPRIGHT` table): spine/chest/neck/head offsets per gait, faded by
  `A.explore` (off when locked on or filming), so the duel strafe is unchanged (verified: same numbers).
- Walk: upper back +7 -> +2 deg, lower back -4 -> -2, gaze 20 -> 3 deg down, shoulders 2 cm back.
- Sprint: trunk 11 deg with a curled chest/neck (17 + 17) -> ~20 deg as one line, head in line, gaze 3 deg down;
  stride 1.21 -> 1.57 m per step (thigh swing x1.3, cycle slowed to match: 3.2 -> 2.5 steps/s).
- Explore idle: the approved combat stance stays; gaze 24 -> 6 deg down.
- New check `tools/review/explore_posture.py [OUT|-] [jitter idle walk sprint duel_run]`: lean per spine
  segment, gaze, heights, cadence, foot gap, and a jitter pass (walk/sprint/stop/turn/lock-on; no worse than main).
## 0.25.0 · Dec 8, 2026 (review/music-0250, merged to main)
Music split into rest, explore and boss (plan: project files music/music-plan.md). Two new original pieces,
composed in code (`production/score_tracks.py`, MIDI rendered with FluidSynth and the MIT MuseScore General
soundfont), same key (D minor) and motif as the chapel theme.
- Explore, "Undercroft" (96 s loop, ~8 dB under the theme): string/choir drones that breathe in and out, a far
  bell, the theme's rising third on viola once a loop, long near-silent gaps. Plays walking the keep and after the fight.
- Boss, "The Bellkeeper" (100 bpm, 57.6 s loop): 3-3-2 string ostinato, timpani and taiko, brass, horn on the
  theme, choir on the signal. A second stem (high strings, toms, full choir, the bell) fades in over ~3 s when
  Iven quickens (reads `iven2.quick`).
- Rest: the current theme (`vigil`) now plays on the title (after the first click or key: browsers block sound
  before a gesture) and in the pause menu. Campfire/rest waits for a rest system. `iron.ogg` stays in the repo
  for that, but is no longer loaded.
- `src/audio/score.js` is a small music director: the boss starts from its top on its downbeat hit when the
  duel begins; Iven beaten = ~4 s fade then ~8 s of room sound before exploration returns; the officer's fall
  drops it in ~1.5 s; pause crossfades to the theme and back; cutscenes duck as before.

## 0.24.2 · Dec 8, 2026 (review/iven-skyfall-0240, merged to main)
Falling sky a little more often (Reid): chance 50/67% -> 65/80% (phase one/two), cooldown 10/7 s -> 8/5.5 s.

## 0.24.1 · Dec 8, 2026 (review branch review/iven-skyfall-0240, on 0.24.0)
Camera fixes from Reid's review of the falling sky.
- Locked on while Iven is in the air, the camera pulls back 1.5 m, drops 1.1 m and looks up at him (aim at
  chest + 0.7 x his height), so both fighters stay in frame (officer head ~-0.4, Iven ~0.2-0.7 in screen Y).
- The ring columns no longer pull the camera arm in; a column between the camera and the officer or Iven
  dithers out to a faint ghost (shader on the chapel shell, COLUMN_FADE in chapel-architecture.js, fade in
  follow.js). Props (benches, braziers) still shorten the arm. Shadows are unchanged.

## 0.24.0 · Dec 8, 2026 (review branch review/iven-skyfall-0240, on 0.23.0)
Iven's new long-range gap closer, "Falling sky" (plan approved by Reid: project files iven-skyfall/skyfall-plan.md;
refs Radahn's meteor, Margit/Morgott's delayed leap, Malenia's Waterfowl, Crucible Knight dive, Godfrey's stomps).
- When the officer stays 7 m+ away for 0.6 s (inside the ring) Iven may leap: 50% (67% quickened), at most every
  10 s (7 s). Crouch + low toll (0.8 s), launch to 4.8 m over 0.5 s covering 75% of the gap, hang 0.45-0.9 s
  (0.35-0.7 quickened) drifting after the officer at 2.5 m/s (3.2), aim locks for the last 0.2 s, 0.2 s drop.
- A dark disc grows under the aim during the hang; it gets a pale ring at the lock. Landing: core 46 within 1.6 m
  of the disc (the clapper buries itself in it), shockwave band 1.6 -> 4.5 m over 0.35 s for 22 (rollable).
  1.8 s recovery with the clapper pinned in the floor. Lands on the grate: breaks it and sticks him, like the slam.
  Untouchable while more than 0.8 m up; the officer can pass under him. Quickened, he may chain a sweep.
- VFX/sound: dust at the crouch, a floor-hugging dust ring and crack decal at launch and landing (fade ~6 s),
  camera kick; launch rush, hang hum, deep boom + two chimes. No lights (lighting decision).
- New src/combat/iven-skyfall.js; authored keys in iven-moves.js (new `tuck` track, `follow` frame, `pinLift`);
  iven-anim.js reads ivenAir and the hang hold (airHold). iven_sheet.py gained a `skyfall` scenario.
- Removed the old nave's lower bell and beam (5.85-7.75 m beside the centre), a leftover from before the rotunda
  that sat in the flight path; the rotunda's bell over the centre stays.
- Checks: scripted runs: standing gets the core (46), sprinting from the hang gets the ring (22), a roll at the
  landing or after the lock avoids both. Bot 4/4 wins (it fights close, so it never triggers the leap).

## 0.23.0 · Dec 8, 2026 (review branch review/arena-0230, on 0.22.1)
The chapel becomes a round boss arena, "the bell rotunda", from Astra's layout (brief, plan, section and numbers in
project files arena/). Ring centre at game (0, -5.6); Astra's plan metres map to game space with ringAt(X, Y).
- Room: 27.2 m across inside a 40-sided ring wall (R 13.6), a 20 m fight floor clear to eight 1.6 m columns at
  R 10.8, a 2 m ambulatory behind them, a ring vault and a broken dome (spring 10 m, 3.2 m oculus at 14.5 m).
  The stairs and landing are unchanged and enter through an 11 m segmental arch on the south; the altar stands in
  an arched recess in the north apse; the statue (east) and sealed door (west) get stone surrounds.
- The bell hangs over the centre (9.6-12 m) from a headstock across the dome; its rope drops 1.5 m north of centre.
- Collision and cameras: arenaClamp() keeps bodies and cameras inside the ring or the entrance lane (collision.js,
  follow.js, cutscene shot search). Columns, pews (now in the ambulatory bays), altar, statue and debris block.
- Bench, rope, horn and cutscene marks moved together by (-1.25, -2.4), so every scene keeps its spacing; the
  listening horn's pipe now rises from the floor beside the bench; the flood pipe runs behind the statue.
- Grate at plan (-3, -1.5); braziers at plan (+-5, 10.2); six sconces round the wall; banners flank the apse.
- Light: same intensities and colours (arenaTune untouched). The moon now falls steeply through the oculus (its
  shadow frustum follows the fighters), the ray-marched shafts trace the broken oculus with the bell's silhouette
  cut out, and the rebake (chapel_build/props/bake) carries the sconces and moon in their new places. The stone
  kit gained local_uv panels so the ring wall wraps one continuous slate pattern. Baked pews and the bell frame
  are gone (the furniture glb has the pews).
- playtest_bot.py starts at the moved marks and reports "pinned" (seconds the officer spends against the edge).

## 0.22.1 · Dec 8, 2026 (review branch review/rodin-props-0220, on 0.22.0)
The rest of Astra's chapel sheet, built in Blender (no Rodin credits): production/props/chapel/furniture_build.py
makes pew, broken pew, plain bench, wall sconce, candle stand and a debris set (fallen bell, chain coil, hymn
book, cracked urn) from bevelled boards, bars and rings on the kit's wood/rust/block textures, all in one
assets/props/chapel/chapel_furniture.glb (~11k tris, textures once). heroProp() takes a node name and tints.
- New pews and bench where the baked ones stand (the stone-kit thread drops the baked ones on its next rebake),
  a broken pew on the right, snuffed candle stands either side of the altar, debris by the left wall.
- The six wall sconces are the new iron sconce (cage and torch stub) instead of a rod and brass cup.

## 0.22.0 · Dec 8, 2026 (review branch review/rodin-props-0220, on main 0.21.1 (built on 0.20.0, rebased))
Environment step 3, first hero props: four Rodin models from Astra's four-view turnarounds, made through the
Hyper3D API (tier Gen-2.5-Low, image-to-3D, 0.5 credit each). Numbered 0.22.0 because the stone kit took 0.21.0.
- production/props/chapel/chapel_props_build.py: decimates each Rodin source (project files props-rodin/, not in
  the repo) to a game budget, sets it on its base facing +z, shrinks textures, exports assets/props/chapel/*.glb.
  Altar 9k tris, brazier 6k, statue 16k, double door 9k; 2 MB in all.
- src/world/chapel-hero-props.js (heroProp loader): the carved altar over the baked block (its candles stay on
  top), the bell-keeper statue against the right wall, and a sealed double door in the right wall between columns.
- The two duel braziers by the altar are now the Rodin brazier (coals, flame and light kept).
- Not yet: the baked altar block and the procedural pews/benches stay until the stone-kit rebake removes them.

## Docs · Dec 8, 2026 (review/token-workflow, no build change)
Token-budget workflow (Reid approved): HANDOFF section "Token budget and Astra" (one image per build, helper
model for render sheets, Astra relay through briefs Claude writes), tools/start.sh for thread startup,
HANDOFF trimmed of 0.9-era history, STATUS Next list rewritten (arena rework, destructible props, music).

## 0.21.1 · Dec 8, 2026 (review/stone-kit-0210, merged to main with 0.21.0)
Performance pass for 60 fps with the stone kit (Reid).
- Surface shader: the damp/silt/algae noise now reads one 256 px tiling noise texture twice per pixel
  (was ~120 hash evaluations per pixel across the whole shell).
- Fog: world height from the view matrix's transpose (no per-vertex 4x4 inverse).
- The room's walls, floor, plaster and plinth no longer render into shadow maps (they never shadow anything
  inside the room); columns, arches and props still cast. Saves ~200k triangles x 6 for the torch cube shadow.
- Decals merged into one mesh (one draw call instead of ~30).
- Per frame (duel view): 140 draw calls, ~370k triangles including shadow passes.

## 0.21.0 · Dec 8, 2026 (review branch review/stone-kit-0210, on main 0.20.0)
Stone kit, step 2 of the environment plan: real relief in the walls and floor (lighting unchanged).
- New production/environments/kit/stone_kit.py: displaced_panel() builds a wall or floor face as a dense grid
  pushed out by the texture set's own height map (kit/disp/*.png) in the same world-space UVs the texture uses,
  so every painted stone stands proud of its mortar; then decimated and smooth-shaded. Reusable for any room.
- Chapel: the slate walls between plinth and string course (both sides and the window wall) stand up to 6 cm
  proud; the nave floor is real flagstones with joints sunk 3.5 cm (tops stay on y = 0, collision unchanged).
- chapel_bake.py: kit panels keep one planar lightmap island each (smart projection would shatter the relief),
  then all islands are scale-averaged and packed. Light rebaked.
- Shell 65k -> ~225k triangles.

## 0.20.0 · Dec 8, 2026 (review branch review/env-quickwin-0200, on main 0.19.3)
Environment quick win, step 1 of the plan to bring the chapel up to souls quality (lighting unchanged).
- New 2K CC0 Poly Haven textures: castle_wall_slates for the walls (was clean red brick), medieval_blocks_02 for
  columns/arches/trim, medieval_blocks_05 at 2K for the floor, dirt for silt. Converted by
  production/environments/chapel/kit_textures.py (EXR normals to JPG, ORM with cavity AO from the height map).
- Surface pass on the chapel materials (chapelSurface in chapel-model.js): world-space variation that breaks the
  tiling, damp that darkens and glosses the stone toward the floor line and in floor patches, cold algae on the
  dampest wall stone, silt banked against the walls. Tunables in CHAPEL_SURFACE_TUNE.
- Decals (src/world/chapel-decals.js, atlas from chapel_decals.py): wall cracks, damp blooms, floor damp, old
  blood near the altar and bench, soot drifts along the wall foot. About 30 quads, one material.
- Depth haze: the fog now thickens toward the floor and with distance (hazeTune in renderer-materials.js);
  nothing within 2.5 m of the camera changes.
- Iron fittings dulled (metalness 1 -> 0.55, darker tint) so they read as old wrought iron, not copper.

## 0.19.3 · Dec 8, 2026 (review branch review/attack-followups-0193, on main 0.19.1)
0.19.2 below on main 0.19.1, plus Reid's one note on it: the second swing came up too close to his head.
- cut2 (rising backhand) now finishes further out to his right and lower, with the blade laid outward instead of
  standing up beside the helmet. Closest the blade gets to the head: 0.16 -> 0.38 m (from the helmet's centre).
  cut3 starts from the new finish, so the chain doesn't jump.

## 0.19.2 · Dec 8, 2026 (review branch review/attack-followups-0192, on main 0.19.0; Reid previewed it)
The three follow-ups left from the attack rework.
- Shield out: the cuts no longer fling the shield arm back like the torch. The shield stays up in front of his left
  side and turns with the chest; it opens out to the left (face turned out) while the sword arm comes across the
  body, and closes across the chest (below the eyes) when the sword goes out to the right, on the torch keys' timing,
  eased like a heavy object. The forearm turns in the straps so the face points where it should (the arm solver alone
  spun it up to 40 degrees in a frame). Checked: sword arm and blade never touch the shield in the combo.
- Two-handed heavy: the free hand now lets go of the grip during the recovery (last ~0.4 s) and eases down to the
  pose it has standing, so it arrives there as the move ends. Before, it held the pommel to the last frame, stopped,
  and was then pulled away (the pop: hand back up to 2.6 m/s after the move; now 0.5). The free elbow's clearance
  solver also no longer jumps 13 degrees between frames in the recovery (it is eased now).
  With the new finger bones, the fingers open off the grip first (~0.1 s) and only then does the arm leave, so they
  don't drag through the handle.
- Sprint attack, from Elden Ring's running light (1WO0ynl4EpI ~174.3-175.3 s): still leans into the coil, then
  strikes more upright from the knees (torso 41 -> 31 degrees) and holds the arm out level at chest height while
  the run skids out, instead of finishing low. Timings, damage, reach and travel unchanged.
- Tools: `attack_review.py` has `shield_combo` and `shield_sprint` cases.

## 0.19.1 · Dec 8, 2026 (review branch review/hit-feedback-0191, on main 0.19.0)
Reid disliked the hit sounds and the officer's shake when struck; rework after DS3, Sekiro and Elden Ring (plan approved Dec 8).
First pushed as 0.19.0 on review/hit-feedback-0190; Reid's notes on it folded in (guard clank "sounds literally like a cowbell",
wants a bloody slash; no sound when he is hit, a brief red tinge instead).
- Sounds (`src/audio/impact.js`): synthesized in Web Audio (filtered noise + tones, no recorded audio) through a 1.4 s chapel
  reverb and a limiter. Every cut on Iven is a bloody slash (edge tear, cloth/flesh rip, wet chop, spatter), deeper on openings
  and heavies; no metal. Shield block (wood thunk + rim ring), guard break, and a swing whoosh. The officer being struck is silent.
  Replaces the bell chime on a landed cut and the sawtooth buzz when hurt.
- Red tinge (`#hurtTint`): when struck the screen edges flash red and fade in about half a second (stronger for large blows).
- Blood spray (dark red particles) where the blade cuts Iven, more on openings; sparks only on shield blocks and guard breaks.
- Hitstop: a true freeze of both fighters (was 10% slow motion): guarded cut 0.06 s, opening 0.095, +0.025 for heavies; officer
  struck 0.075 / 0.11; block 0.04-0.07; guard break 0.1. The knockout keeps its slow motion (`hitSlow`).
- Flinch (`src/combat/hit-feedback.js`) replaces the whole-body wobble: torso knocked back and twisted away from the blow, near
  shoulder buckles, head whips late; pushed back along the blow. Two sizes like Elden Ring's damage levels: medium (sweep, hook,
  cast: 0.5 s, 0.28 m) and large (slam, leap, shoulder, whirl, upswing: 0.82 s, 0.62 m). Getting hit cancels the attack in
  progress and its queued follow-up; movement, attacks and the dodge are locked until the recovery (`flinchLocked`).
- Camera kick along the blow, settling in ~150 ms: when struck, on openings, heavy guarded cuts, heavy blocks and guard breaks.
- Review stills: `tools/review/hit_check.py`.

## 0.19.0 · Dec 8, 2026 (review branch review/hands-0190, on main 0.18.6)
Finger bones for the officer (Reid: "add hand and finger bones to the officer skeleton").
- Rig: each hand had one bone for all four fingers (a mitten hinge) and one for the thumb, so the sword fist was a flat
  paddle folded through the grip. Now three bones per finger and three for the thumb (15 per hand), measured from the
  mesh (the glove's fingers are separate geometry below the knuckles). Only the hand vertices were re-weighted; body,
  textures and every other weight are unchanged. Tool: production/characters/officer/hands/hand_rig.py (patches the glb).
- Hands (src/animation/officer-hands.js): holding something, every finger closes until it meets the handle's real
  surface (sword grip 21 mm radius, torch shaft 41 mm), so the fist wraps the grip instead of passing through it. The
  free hand closes on the sword grip in two-handed moves, the left hand on the carried torch, a fist on the shield's
  handle until the shield falls off in a death (0.18.6); otherwise relaxed, limp in a death. Poses blend in over ~0.1 s. Replaces officerGrip.
- Review: tools/review/hand_sheet.py (close-ups of each hold).
## 0.18.6 · Dec 8, 2026 (review branch review/shield-death-0186)
Reid: the shield clipped into the body during the death.
- Struck, with the shield on his arm, the left hand no longer comes to his stomach (that put the shield
  in him); the arm sags heavy at his side with the shield hanging off the forearm.
- As he goes down the straps give: the shield drops off the forearm, falls as a flat disc and settles
  flat on the stone beside him (a collapse.js prop like the sword and torch). It is back on his back after
  the retry.
- Measured from the rim and face of the shield to his torso and legs through the whole death: it went
  15 cm into him before (in the stagger, and lying on top of him); now it stays at least 10 cm clear.
- tools/review/collapse_sheet.py: SHIELD=1 dies with the shield out.

## 0.18.5 · Dec 8, 2026 (review branch review/attacks-0185, on main 0.18.4)
The attack rework (0.15.0-0.18.2 below) on main 0.18.4, plus a steadier sword arm (Reid: "the arm could still be stabilized"):
- Elbow: its swivel (the solver that turns the elbow about the shoulder-hand line to keep the wrist in range) reset to zero at every chained cut, snapping the elbow, and flipped from one side to the other inside cut3. It now carries across chained cuts and moves more slowly (no flip).
- Forearm: it flicked up to 30 degrees in a single frame (and straight back) as the edge roll changed. Its twist now turns at most ~900 degrees/s, like a real forearm, and carries across chained cuts. Largest single-frame turn 35 -> 14 degrees; blade off its authored line median 16 -> 21 degrees.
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
## 0.18.2 · Dec 8, 2026 (review branch review/attacks-0182, on main 0.18.0)
The attack rework (0.15.0-0.17.1 below) on main 0.18.0, plus:
- Third swing (cut3, Reid: "the arm looks contorted"): the finish folded the forearm across the belly with the blade pointing back past the hip. Now the arm follows through forward and to the left with the blade down along the arm's line (forearm supination peak 52 to 20 degrees).
- Grip (Reid saw the pommel stuck to the wrist and fingers through the sword on main): 0.17.1's grip, diagonal across the palm and through the fist, is the fix; 12 of 330 glove vertices dip up to 1.3 cm into the grip (the palm squeezing it); the fingers wrap outside it.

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
## 0.17.1 · Dec 7, 2026 (review branch review/attacks-0171, on main 0.16.2)
- Sword grip (Reid: "the wrist is sliding on the pommel"): measured frame by frame, the glove never moved on the grip, but the grip ran nearly along the hand with its axis on the palm's surface, so the pommel pointed at the elbow and the fingers didn't close around it. Now the grip crosses the palm diagonally (SWORD_GRIP.pitch -0.35) and its axis runs through the fist (SWORD_GRIP x/z), fist against the guard (y +0.01). Carry wrist cocks 9 degrees more toward the little finger; ulnar range 35 to 40 degrees so cuts keep their lines (blade off its line: median 12 degrees in the combo, was 6). Roll floor check follows the new axis. Tool: tools/review/grip_drift.py.

## 0.17.0 · Dec 7, 2026 (review branch review/attacks-0170, on main 0.16.2)
The attack rework (0.15.0-0.15.3 below, built on 0.14.x review branches) rebased onto main 0.16.2 as one build:
Elden Ring lunges and sprint attacks, smoothness pass, step-in that shrinks for Iven and walls, wider stance,
standard grip under the guard, real wrist ranges with elbow swivel. No changes beyond the rebase.

## 0.15.3 · Dec 7, 2026 (review branch review/attacks-0152, on main 0.14.6)
Natural grip and wrist (Reid: the grip still looked unnatural; a hand turned an impossible way on a later hit).
- Standard one-handed grip for a hand-and-a-half sword: fist right under the guard, forefinger at the
  crossguard, the rest of the grip and the pommel free behind it (SWORD_GRIP.y -0.015; replaces 0.15.2's low
  grip). Two-handed: the left hand closes on the grip below the right.
- Real wrist ranges: forearm + wrist twist capped at ~90 degrees each way (was ~123; cut1/cut2 reached -129),
  and the wrist's bend held inside an anatomical ellipse (flexion 75, extension 65, ulnar 35, radial 22 degrees;
  before, a 70-degree cone in any direction, which allowed ~100 degrees of radial deviation in the sprint attack).
- Elbow swivel solves for the wrist: the elbow turns about the shoulder-hand line (the hand stays on its path)
  to the angle that keeps the wrist in range, smoothed frame to frame. Blade within 30 degrees of its authored
  line in 118 of 124 combo frames (main: 95), heavy median 10 degrees off.
- Sprint attack wind-up re-keyed (the blade started pointing backward from a low hand).
- New tools/review/wrist_check.py: per-frame forearm twist, wrist flexion/deviation and blade error vs real ranges.
- Known: the heavy's high chamber holds the blade flatter than authored (wrist limit); the free hand leaving
  the grip at the end of the heavy pops a little more (0.205 vs 0.148 m/step).

## 0.15.2 · Dec 7, 2026 (review branch review/attacks-0152, on main 0.14.6; includes 0.15.0-0.15.1)
Grip and stance (Reid: the sword hand should sit on the lower half of the grip, the pommel stuck out toward his
elbow; the light combo's foot placement should be wider).
- Sword hand on the lower half of the grip: the sword slides along its own axis inside the hand
  (`SWORD_GRIP.y` -0.135 on `knight.swordMount`); the fist now spans about 0.06-0.15 of the 0.22 m grip, so
  only the pommel and a finger's width of grip show past the heel of the hand, and the blade reaches 13.5 cm
  further. Two-handed moves slide the sword back up during the coil (right hand under the guard, left hand
  below it) and down again in the recovery. Lowest blade tip: combo 0.13 m, heavy 0.10 m above the floor;
  rolls on flat floor +0.016 (main +0.011), stairs-up -0.013 (main +0.002).
- Wider lunges: the light combo and the sprint attack stand 40% wider (feet ~0.39 m apart side to side at
  the hit, was ~0.28), and the lunge's back foot turns out ~25 degrees once the weight drives forward.
- tools/review/grip_sheet.py (close-ups of the sword hand: idle, cut1, heavy, three angles);
  attack_review.py FRONT=1 for a front camera.

## 0.15.1 · Dec 7, 2026 (review branch review/attacks-0150-main0144, on main 0.14.4; now review/attacks-0152)
Smoothness pass (Reid: the first swing of the light combo still looked snappy; fit it to the latest strafe).
- The snap was a one-frame pelvis jump (~12 cm) as cut1's lunging right foot passed the left: the front foot
  was picked frame by frame. Now fixed per move (the foot ahead at the hit). Same for cut2/cut3/sprint.
- The pelvis no longer stalls and reverses before the lunge: the rock back onto the back foot is a third of its
  old size, and the back-foot lean and front-foot drive are summed (each smooth) instead of switched by the
  weight's sign; the 10 cm shift limit is soft (it stopped the pelvis dead mid-lunge). cut1 hip speed now rises
  0.2 -> 5.2 m/s and eases off; head accel peak 222 -> 115 m/s^2, combo peaks back to ~330 (main: ~320).
- Torch arm swings spread over a longer window (cut1/2/3, sprint); cut1's step-in starts a little earlier.
- Step-in also shrinks for walls and pillars (probed along the facing at the press), so a stopped body no
  longer drags the planted feet: check_transitions planted-foot peaks attack from walk 2.22 -> 1.40, heavy
  3.74 -> 2.07, light after heavy 2.21 -> 1.42 m/s (all below main). Pops 0.142 -> 0.145-0.147.
- Out of the strafe (strafe_attack, run_attack) the entry matches the standing one (same speeds after 0.1 s).
- attack_review.py: PROFILE=joint,... prints per-frame speed/accel; XYZ=joint dumps positions.

## 0.15.0 · Dec 7, 2026 (review branch review/attacks-0150-main0144, on main 0.14.4; now review/attacks-0152)
Attack rework to Elden Ring's straight-sword set (ref youtube.com/watch?v=1WO0ynl4EpI, frame-stepped per
docs/design/animation-method.md). Hit windows, chain and cancel points unchanged.
- Every light is a lunge (Reid chose Elden Ring step-in): right foot ~1 m for cut1, a passing left-foot lunge for the
  rising cut2, a passing right-foot lunge for cut3 (the foot leads on the side the hips turn toward). Stance at the
  hit ~0.95 m (was 0.67), hips drop ~0.25-0.3 m (0.19), torso ~38 deg (31), travel ~0.85 m per cut (0.35-0.6;
  combo 2.46 m, was 1.43). The sword arm reaches further and holds the follow-through; the torch arm swings back
  against the cut. The back foot drags up in the recovery and a chained cut starts from the low pose.
- Bigger coil in the wind-up (chest turned further away, weight back) and the hips lead the chest by ~3 frames
  (hipLead 0.05 -> 0.07).
- Heavy: same two-handed overhead and timings, with the Elden Ring heavy's body: crouched coil, 1.1 m right-foot
  lunge, drop 0.28 m, torso ~50 deg, slow rise.
- New sprint attacks (attack pressed while sprinting, > 3.3 m/s): `sprint` (leaning forehand that keeps the run's
  momentum, ~1.5 m, hit 0.22-0.34, chains into cut2) and `sprintHeavy` (torch planted; two-handed overhead on a
  long lunge, ~1.8 m, hit 0.42-0.54). Same costs and damage as cut1 / heavy.
- Deep lunges: the back heel lifts (up to 9 cm, toes down) when the leg runs out of length, instead of the foot
  being dragged toward the hips.
- Close to Iven the step-in shrinks with the room left (`attack.step`, 0.45-1: feet and travel together), so the
  front foot doesn't lunge past a body that is stopped 1.35 m from him.
- New `tools/review/attack_review.py`: attack cases in the open duel floor (combo, heavy, sprint, sprintHeavy,
  run_attack, strafe_attack, close_combo) with travel, drop, pitch, stance, planted-foot and accel numbers and a
  following side contact sheet.
- Known: accel peaks rose with the faster lunges (~600 vs ~300 m/s^2 on head/torch hand); check_transitions'
  planted-foot number rises where walls stop the travel at its start spot. Attacks with the shield out still use
  the torch arm keys.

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
