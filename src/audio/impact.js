// Impact sounds (0.19.0). Reid disliked the old hit sounds (a bell chime when a cut landed, a buzz
// when he was struck). Built the way FromSoft's hits are layered, but synthesized here from filtered
// noise and tones, no recorded audio: a sharp transient (the crack), a body (flesh thud or armour
// clank), and a tail (cloth, a metal ring), with a short stone-room reverb behind them.
const SFX = { bus: null, wet: null, noise: null };
function sfxBus() {
  if (!audioCtx) return null;
  if (SFX.bus && SFX.ctx === audioCtx) return SFX.bus;
  const ctx = audioCtx;
  SFX.ctx = ctx;
  // White noise, 1 s, shared by every burst.
  const n = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate),
    d = n.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  SFX.noise = n;
  // The chapel: 1.4 s of decaying stereo noise, darker as it fades.
  const len = Math.floor(ctx.sampleRate * 1.4),
    ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const ch = ir.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / ctx.sampleRate,
        k = 0.55 - 0.4 * (t / 1.4);
      lp += k * ((Math.random() * 2 - 1) - lp);
      ch[i] = lp * Math.exp(-t * 4.2) * (i < ctx.sampleRate * 0.012 ? 0 : 1);
    }
  }
  const verb = ctx.createConvolver();
  verb.buffer = ir;
  const wet = ctx.createGain();
  wet.gain.value = 0.28;
  verb.connect(wet);
  wet.connect(ctx.destination);
  // A gentle limiter so stacked layers never clip.
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -10;
  comp.knee.value = 8;
  comp.ratio.value = 6;
  comp.attack.value = 0.002;
  comp.release.value = 0.12;
  comp.connect(ctx.destination);
  comp.connect(verb);
  SFX.bus = comp;
  return comp;
}
// Filtered noise burst. f0 -> f1 sweeps the filter over dur.
function sfxNoise({ type = "bandpass", f0 = 1000, f1 = f0, q = 1, dur = 0.1, gain = 0.2, delay = 0, attack = 0.002 }) {
  const bus = sfxBus();
  if (!bus || !volume) return;
  const ctx = audioCtx,
    t = ctx.currentTime + delay,
    src = ctx.createBufferSource(),
    filt = ctx.createBiquadFilter(),
    amp = ctx.createGain();
  src.buffer = SFX.noise;
  src.loop = dur > 0.45; // long swells run past the 1 s buffer (0.44.5)
  filt.type = type;
  filt.Q.value = q;
  filt.frequency.setValueAtTime(f0, t);
  filt.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume * gain), t + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filt);
  filt.connect(amp);
  amp.connect(bus);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.02);
}
// A pitched voice (thud body or metal partial).
function sfxTone({ f0 = 100, f1 = f0, type = "sine", dur = 0.2, gain = 0.2, delay = 0, attack = 0.002 }) {
  const bus = sfxBus();
  if (!bus || !volume) return;
  const ctx = audioCtx,
    t = ctx.currentTime + delay,
    osc = ctx.createOscillator(),
    amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(15, f1), t + dur);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume * gain), t + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp);
  amp.connect(bus);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}
// Struck iron: inharmonic partials (a plate, not a bell), short and dull.
function sfxMetal(f, dur, gain, delay = 0) {
  [1, 2.32, 3.97, 5.61].forEach((h, i) =>
    sfxTone({ f0: f * h * (1 + (Math.random() - 0.5) * 0.02), f1: f * h * 0.985, dur: dur / (1 + i * 0.5), gain: gain / (1 + i * 0.9), delay }),
  );
}
const rnd = (a, b) => a + Math.random() * (b - a);
// The swing: air torn by the blade, rising then falling.
function sfxSwing(heavy) {
  const d = heavy ? 0.34 : 0.22;
  sfxNoise({ type: "bandpass", f0: heavy ? 380 : 600, f1: heavy ? 1500 : 2200, q: 1.6, dur: d * 0.55, gain: heavy ? 0.09 : 0.07, attack: d * 0.4 });
  sfxNoise({ type: "bandpass", f0: heavy ? 1500 : 2200, f1: 500, q: 1.4, dur: d * 0.5, gain: heavy ? 0.06 : 0.045, delay: d * 0.5 });
}
// The officer's blade into Iven (0.19.1; Reid: the old guard clank "sounds literally like a cowbell",
// wanted a bloody slash). No metal at all: the edge tearing through cloth and flesh, a wet chop, and
// a spatter after. Guarded cuts are the same slash, shallower; openings and heavies go deeper.
function sfxSlash(deep, heavy) {
  const k = (deep ? 1.2 : 0.85) * (heavy ? 1.2 : 1);
  // The edge: a fast bright tear, falling.
  sfxNoise({ type: "bandpass", f0: 5200, f1: 1700, q: 0.9, dur: 0.07, gain: 0.28 * k, attack: 0.0008 });
  // Through cloth and flesh: a mid-band rip.
  sfxNoise({ type: "bandpass", f0: 1500, f1: 650, q: 1.3, dur: 0.11, gain: 0.32 * k, delay: 0.006 });
  // The wet chop: short dark bursts stacked a few ms apart.
  for (let i = 0; i < 3; i++)
    sfxNoise({ type: "lowpass", f0: rnd(700, 950), f1: 160, q: 3.5, dur: rnd(0.05, 0.08), gain: rnd(0.2, 0.3) * k, delay: 0.01 + i * rnd(0.012, 0.022) });
  sfxTone({ f0: deep ? 95 : 120, f1: 45, dur: deep ? 0.2 : 0.12, gain: (deep ? 0.32 : 0.18) * k });
  if (heavy && deep) sfxTone({ f0: 58, f1: 30, dur: 0.38, gain: 0.28, delay: 0.005 });
  // Spatter: drops landing on stone.
  const n = deep ? 6 : 3;
  for (let i = 0; i < n; i++)
    sfxNoise({ type: "bandpass", f0: rnd(1800, 3400), q: 5, dur: 0.025, gain: rnd(0.025, 0.05) * k, delay: rnd(0.07, 0.22) });
}
// A blow taken on the shield: a thick wooden thunk with the iron rim ringing; size 0.4..1.
function sfxBlock(size) {
  const k = 0.7 + 0.5 * size;
  sfxNoise({ type: "bandpass", f0: 2200, q: 1, dur: 0.02, gain: 0.3 * k, attack: 0.0008 });
  sfxNoise({ type: "bandpass", f0: 420, f1: 220, q: 2.2, dur: 0.12, gain: 0.5 * k });
  sfxTone({ f0: 150, f1: 70, dur: 0.18, gain: 0.35 * k });
  sfxMetal(rnd(420, 480), 0.5, 0.06 * k, 0.005);
}
// The guard breaks: the block's thunk, a crack through the boards, the arm thrown wide.
function sfxGuardBreak() {
  sfxBlock(1);
  sfxNoise({ type: "highpass", f0: 1800, q: 0.8, dur: 0.18, gain: 0.22, delay: 0.02 });
  sfxTone({ f0: 70, f1: 30, dur: 0.5, gain: 0.4, delay: 0.01 });
}
