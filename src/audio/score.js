/* Music director (0.25.0; campfire 0.44.0). Four tracks, each a set of looping stems started together:
   rest     the chapel theme (score.py): title and pause
   ember    the campfire (score_rest.py): harp and strings while he sits; two one-shot stings
            (kindle as the screen covers when he sits, rise as he stands to leave) via scoreSting()
   explore  "Undercroft" (score_tracks.py): quiet, for walking the keep
   boss     "The Bellkeeper": base stem, plus a rise stem that fades in when Iven quickens
   Only volumes move per frame. Explore and boss restart from their top each time they come back,
   so the boss always opens on its downbeat hit. Rendered by production/score.py and score_tracks.py. */
const SCORE = {
  rest: { stems: ["vigil"], level: 0.68 },
  ember: { stems: ["ember"], level: 0.66 },
  explore: { stems: ["undercroft"], level: 0.68 },
  boss: { stems: ["bellkeeper", "bellkeeper-rise"], level: 0.72 },
};
const music = {
  ready: false,
  failed: false,
  bus: null,
  gain: 0.56,
  tracks: {},
  scene: null, // what gameplay wants under any pause: "explore", "boss" or null
  calm: 0, // audioCtx time before which the explore track stays silent (after a fight ends)
  stings: {}, // one-shot buffers by name
};
// A one-shot over the score (the campfire veil). Silent until the stings have decoded.
function scoreSting(name, level = 0.9) {
  const buffer = music.stings[name];
  if (!buffer || !music.bus) return false;
  const src = audioCtx.createBufferSource(),
    g = audioCtx.createGain();
  src.buffer = buffer;
  g.gain.value = level;
  src.connect(g).connect(music.bus);
  src.start(audioCtx.currentTime + 0.02);
  return true;
}
function loadStem(name) {
  return fetch((window.EMBED || {})[name + ".ogg"] || window.assetPaths[name + ".ogg"])
    .then((r) => {
      if (!r.ok) throw Error("Score unavailable: " + name);
      return r.arrayBuffer();
    })
    .then((data) => audioCtx.decodeAudioData(data));
}
async function openScore() {
  if (music.bus) return;
  const ctx = audioCtx;
  music.bus = ctx.createGain();
  music.bus.gain.value = 0;
  music.bus.connect(ctx.destination);
  // Each track becomes playable as soon as its own stems decode: the title theme first, then the rest.
  const load = async (name) => {
    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(music.bus);
    const track = (music.tracks[name] = { out, buffers: null, stems: [], sources: [], target: -1, idle: 0 });
    try {
      track.buffers = await Promise.all(SCORE[name].stems.map(loadStem));
    } catch (err) {
      music.failed = true;
      console.warn("Part of the score could not start.", err);
    }
  };
  await load("rest");
  music.ready = true;
  await Promise.all([
    ...["explore", "boss", "ember"].map(load),
    ...["ember-kindle", "ember-rise"].map((n) =>
      loadStem(n).then((b) => (music.stings[n] = b), () => {})),
  ]);
}
function startTrack(name) {
  const track = music.tracks[name];
  stopTrack(track);
  const when = audioCtx.currentTime + 0.03;
  track.stems = track.buffers.map((buffer, i) => {
    const src = audioCtx.createBufferSource(),
      g = audioCtx.createGain();
    src.buffer = buffer;
    src.loop = true;
    g.gain.value = i ? 0 : 1;
    src.connect(g).connect(track.out);
    src.start(when);
    track.sources.push(src);
    return g;
  });
}
function stopTrack(track) {
  for (const src of track.sources) {
    try {
      src.stop();
    } catch (e) {}
  }
  track.sources = [];
  track.stems = [];
}
// Fade a track toward level over about 3 time constants; only reschedules when the target changes.
function fadeTrack(name, level, tc) {
  const track = music.tracks[name];
  if (!track || Math.abs(track.target - level) < 0.004) return;
  track.target = level;
  const now = audioCtx.currentTime;
  track.out.gain.cancelScheduledValues(now);
  track.out.gain.setTargetAtTime(level, now, tc);
}
function conduct() {
  if (!music.ready) return;
  const now = audioCtx.currentTime;
  // At the campfire the ember track plays (from the top each rest) and leaves as he stands.
  const resting = typeof restAct !== "undefined" && !!restAct;
  const fire = resting && restAct.stage !== "out" && mode !== "pause";
  const paused = mode === "cover" || mode === "pause" || resting;
  // What the game wants under the pause menu. The officer's fall and Iven's knockout end the boss track.
  // 0.52.2: the boss track is any boss fight: Iven's duel, or a Gaoler fight in zone 1 (fog up, his bar shown).
  const falling = mode === "film" && film.kind === "fall";
  const gaolerOn = typeof gaoler !== "undefined" && !!gaoler.fight && gaoler.fight.e.state !== "dead";
  let scene = (phase === "duel" || gaolerOn) && !falling ? "boss" : mode === "cover" ? null : "explore";
  const died = falling || (typeof hp !== "undefined" && hp <= 0);
  if (music.scene === "boss" && scene !== "boss")
    // Beaten: the boss fades over ~4 s, then ~8 s of room sound. Died: it drops in ~1.5 s, a short hush.
    music.calm = now + (died ? 5 : 12);
  const beaten = music.scene === "boss" && scene !== "boss" && !died;
  music.scene = scene;
  const attention = mode === "film" ? 0.17 : heldRope ? 0.28 : 1;
  music.bus.gain.setTargetAtTime(document.hidden ? 0 : volume * music.gain * (typeof VOICE !== "undefined" ? VOICE.duck : 1), now, 0.34);
  for (const name in SCORE) {
    const track = music.tracks[name];
    if (!track || !track.buffers) continue;
    const want = name === "ember" ? fire : name === "rest" ? paused && !resting : scene === name && (name !== "explore" || now >= music.calm);
    const fresh = want && !track.sources.length;
    if (fresh) startTrack(name);
    // Tracks that are out of the scene for a while stop, so they start from the top next time.
    const held = name === "rest" || scene === name || (name === "ember" && resting);
    track.idle = held ? 0 : track.idle + 1;
    if (track.idle > 600 && track.sources.length) stopTrack(track);
    const level = want ? SCORE[name].level * (name === "rest" || name === "ember" ? 1 : paused ? 0 : attention) : 0;
    const tc =
      name === "boss"
        ? level > track.target ? (fresh ? 0.12 : 0.5) : beaten || track.target === -1 ? 1.3 : 0.5
        : name === "explore"
          ? level > track.target ? 2 : 0.6
          : name === "ember"
            ? level > track.target ? 1.1 : 0.45
            : 0.5;
    fadeTrack(name, level, tc);
  }
  // Iven's second phase: the rise layer (high strings, toms, full choir, the bell) joins over ~3 s.
  const boss = music.tracks.boss;
  if (boss && boss.stems[1])
    boss.stems[1].gain.setTargetAtTime(scene === "boss" && iven2.quick ? 1 : 0, now, 1);
}
