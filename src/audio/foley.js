function sound(
  freq,
  dur = 0.16,
  type = "sine",
  gain = 0.15,
  end = freq,
  delay = 0,
) {
  if (!audioCtx || !volume) return;
  let time = audioCtx.currentTime + delay,
    osc = audioCtx.createOscillator(),
    amp = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, time);
  osc.frequency.exponentialRampToValueAtTime(Math.max(15, end), time + dur);
  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.exponentialRampToValueAtTime(
    Math.max(0.0002, volume * gain),
    time + 0.009,
  );
  amp.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  osc.connect(amp);
  amp.connect(audioCtx.destination);
  osc.start(time);
  osc.stop(time + dur + 0.02);
}
function chime(f) {
  [1, 2.38, 3.12, 4.21].forEach((h, i) =>
    sound(f * h, 1.1 - i * 0.16, "sine", 0.13 / (i + 1), f * h * 0.996),
  );
}
function knocks() {
  for (let j = 0; j < 3; j++) {
    sound(235, 0.09, "triangle", 0.23, 81, j * 0.29);
    sound(630, 0.055, "sine", 0.07, 490, j * 0.29);
  }
}
