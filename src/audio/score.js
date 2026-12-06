/* Both recordings share a downbeat, so entering combat can reveal the second part in time. */
const music = {
  ready: false,
  bus: null,
  low: null,
  pulse: null,
  gain: 0.56,
  failed: false,
};
async function openScore() {
  if (music.bus) return;
  const ctx = audioCtx;
  music.bus = ctx.createGain();
  music.bus.gain.value = 0;
  music.bus.connect(ctx.destination);
  try {
    const parts = await Promise.all(
      ["vigil", "iron"].map(async (name) => {
        const data = await fetch(
          (window.EMBED || {})[name + ".ogg"] ||
            window.assetPaths[name + ".ogg"],
        );
        if (!data.ok) throw Error("Score unavailable");
        return ctx.decodeAudioData(await data.arrayBuffer());
      }),
    );
    const when = ctx.currentTime + 0.035;
    for (let i = 0; i < 2; i++) {
      const src = ctx.createBufferSource(),
        g = ctx.createGain();
      src.buffer = parts[i];
      src.loop = true;
      g.gain.value = i ? 0 : 0.68;
      src.connect(g).connect(music.bus);
      src.start(when);
      if (i) music.pulse = g;
      else music.low = g;
    }
    music.ready = true;
  } catch (err) {
    music.failed = true;
    console.warn("The chapel score could not start.", err);
  }
}
function conduct() {
  if (!music.ready) return;
  let quiet = mode === "pause" || mode === "cover" || document.hidden;
  let attention =
    mode === "film"
      ? film.kind === "fall"
        ? 0.32
        : 0.17
      : heldRope
        ? 0.28
        : 1;
  const now = audioCtx.currentTime;
  music.bus.gain.setTargetAtTime(
    quiet ? 0 : volume * music.gain * attention,
    now,
    0.34,
  );
  music.pulse.gain.setTargetAtTime(
    phase === "duel" && mode === "play" ? 0.82 : 0,
    now,
    0.76,
  );
}
