/* The zone foes' sound (0.51.2, Gatefront plan C "Sound"): footfalls on stone, the armour's jangle on fast moves,
   effort grunts as an attack drives, hurt grunts on a reaction. All synthesized on the impact bus (impact.js) and
   faded by distance; lines with real words stay with the lore and voice work. Tune FOE_SFX. */
const FOE_SFX = { range: 16, step: 0.05, jangle: 0.035, grunt: 0.05, hurt: 0.06 };
const foeSfxVol = (e) => clamp(1 - flatDist(e.p, player) / FOE_SFX.range, 0, 1);
// A foot meeting the floor (foe-anim.js calls this as the gait passes each heel strike).
function foeSfxStep(e, speed) {
  const v = foeSfxVol(e);
  if (v <= 0.02) return;
  const heavy = e.type === "G" ? 1.8 : e.type === "C" ? 0.45 : 1,
    k = v * heavy * clamp(0.5 + speed / 4, 0.5, 1.3);
  sfxNoise({ type: "lowpass", f0: rnd(380, 520) / Math.sqrt(heavy), f1: 120, q: 1.2, dur: 0.06 * heavy, gain: FOE_SFX.step * k });
  sfxNoise({ type: "bandpass", f0: rnd(1800, 2600), q: 3, dur: 0.02, gain: FOE_SFX.step * 0.35 * k, delay: 0.004 }); // grit
  if (speed > 2.4 && e.type === "W") foeSfxJangle(e, 0.6);
}
// Mail and plates shaken.
function foeSfxJangle(e, size = 1) {
  const v = foeSfxVol(e) * size;
  if (v <= 0.02 || e.type === "C") return;
  for (let i = 0; i < 3; i++) sfxNoise({ type: "bandpass", f0: rnd(3500, 6500), q: 6, dur: rnd(0.03, 0.06), gain: FOE_SFX.jangle * v, delay: i * rnd(0.02, 0.05) });
}
// The drive of an attack: a short voiced exhale, lower for bigger bodies.
function foeSfxEffort(e, big) {
  const v = foeSfxVol(e);
  if (v <= 0.02) return;
  const f = e.type === "G" ? 70 : e.type === "C" ? 300 : e.type === "T" ? 150 : 115;
  sfxTone({ f0: f * (big ? 1.15 : 1.05), f1: f * 0.75, type: "sawtooth", dur: big ? 0.26 : 0.16, gain: FOE_SFX.grunt * v, attack: 0.02 });
  sfxNoise({ type: "bandpass", f0: f * 6, f1: f * 3, q: 1.5, dur: big ? 0.24 : 0.14, gain: FOE_SFX.grunt * 0.6 * v, attack: 0.015 });
  foeSfxJangle(e, big ? 1 : 0.6);
}
// Struck: a hurt grunt sized by the reaction.
function foeSfxHurt(e, kind) {
  const v = foeSfxVol(e);
  if (v <= 0.02) return;
  const big = kind !== "flinch",
    f = e.type === "G" ? 80 : e.type === "C" ? 380 : 140;
  sfxTone({ f0: f * 1.3, f1: f * 0.7, type: "sawtooth", dur: big ? 0.3 : 0.14, gain: FOE_SFX.hurt * v * (big ? 1.2 : 0.8), attack: 0.005 });
  if (big) foeSfxJangle(e, 1);
}
