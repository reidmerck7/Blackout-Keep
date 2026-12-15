/* Voices (0.49.0): every spoken line in the game. Script and direction: Claude project files lore/script.md;
   lore: lore/lore-bible.md. One line at a time; the music ducks under it.
   A recorded line is assets/voice/<id>.mp3 (listed in assets/catalog.json, ElevenLabs takes come in L4) and
   plays positioned in the room through the impact reverb. Until a line is recorded it is read by the browser's
   speech voice as a stand-in (not positioned), so placement and length can be judged now.
   Subtitles are off by default: ?subs on the link, or localStorage "bk.subs" = "1". */
const VOICE = { cur: null, duck: 1, subs: /[?&]subs\b/.test(location.search) || localStorage.getItem("bk.subs") === "1", bufs: {}, el: null, paused: false };
// Stand-in voice per speaker (browser speech): which English voice (by index) and its pitch and rate.
const VOICE_CAST = {
  tomas: { v: 0, pitch: 1.15, rate: 1.02 },
  foreman: { v: 1, pitch: 0.75, rate: 0.88 },
  pump: { v: 2, pitch: 0.6, rate: 0.82 },
  tier: { v: 3, pitch: 1.3, rate: 0.86 },
  sure: { v: 1, pitch: 0.95, rate: 1.08 },
  bell: { v: 0, pitch: 1.0, rate: 1.14 },
  elian: { v: 3, pitch: 1.2, rate: 1.0 },
  iven: { v: 2, pitch: 0.2, rate: 0.72 },
};
// The lines (zone 1 ghosts in L1; Elian and Iven join in L2 and L3). Direction notes stay in the script file.
const VOICE_LINES = {
  V1: { who: "tomas", text: "That's the lamps, then. ... All right. Nobody move. She'll ring. Kettle's still warm, if anyone wants it. First one went down cold. That's the only reason I came back. Tell my sister that, when she asks. It was the broth's fault." },
  V2: { who: "foreman", text: "Roll call. Answer when you hear your name. Pell. Good. Ostrander. Good. Ruth Ainsley. ... Ruth? ... Somebody go and find Ruth. Nobody's gone until we've looked." },
  V3: { who: "pump", text: "Three. Then wait. Then three. Easy. Bang on it and it just sounds like the rock settling. Steady, like that. That's a hand. They have to know it's a hand.", knock: true },
  V4: { who: "tier", text: "Second loop, here, by the handle. So it hangs level and doesn't knock against the sides. No, leave it empty. They'll pull it up and feel the knot, and they'll know someone tied it." },
  V5: { who: "sure", text: "They'll come. You don't know Mara. She doesn't leave people. ... Stop looking at me like that. She doesn't." },
  V6: { who: "bell", text: "Listen. That's the bell. Count it. Long. Short. Short. ... That's accounted for. They're ringing accounted for. Knock. Everybody knock, he can't hear us over it, kn" },
};
function voiceSubs(text) {
  if (!VOICE.el) {
    const d = document.createElement("div");
    d.style.cssText = "position:fixed;left:50%;bottom:11%;transform:translateX(-50%);max-width:46em;text-align:center;font:17px/1.45 Georgia,serif;color:#eee6d6;text-shadow:0 1px 3px #000,0 0 8px #000;pointer-events:none;opacity:0;transition:opacity .4s;z-index:30";
    document.body.appendChild(d);
    VOICE.el = d;
  }
  VOICE.el.textContent = text || "";
  VOICE.el.style.opacity = text && VOICE.subs ? 1 : 0;
}
function voiceEnglish() {
  const all = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
  const en = all.filter((v) => /^en/i.test(v.lang));
  return en.length ? en : all;
}
// Say a line. at: a world position (recorded lines are panned from it). Calls done() when it ends.
function voiceSay(id, at, done = () => {}) {
  const L = VOICE_LINES[id];
  if (!L) return done();
  voiceStop();
  const cur = { id, done, t: 0 };
  VOICE.cur = cur;
  voiceSubs(L.text.replace(/\s*\.\.\.\s*/g, " … "));
  event("voice " + id);
  const end = () => {
    if (VOICE.cur !== cur) return;
    VOICE.cur = null;
    voiceSubs("");
    done();
  };
  cur.end = end;
  const file = (window.EMBED || {})["voice/" + id + ".mp3"] || (window.assetPaths || {})["voice/" + id + ".mp3"];
  if (file && audioCtx) {
    const play = (buf) => {
      if (VOICE.cur !== cur) return;
      const src = audioCtx.createBufferSource(),
        pan = audioCtx.createPanner(),
        amp = audioCtx.createGain();
      src.buffer = buf;
      pan.panningModel = "HRTF";
      pan.distanceModel = "inverse";
      pan.refDistance = 2.5;
      pan.rolloffFactor = 0.5;
      if (at) pan.positionX.value = at.x, pan.positionY.value = at.y, pan.positionZ.value = at.z;
      amp.gain.value = volume * 1.6;
      src.connect(pan).connect(amp);
      const bus = typeof sfxBus === "function" && sfxBus();
      amp.connect(bus || audioCtx.destination);
      src.onended = end;
      src.start();
      cur.src = src;
    };
    if (VOICE.bufs[id]) play(VOICE.bufs[id]);
    else
      fetch(file)
        .then((r) => r.arrayBuffer())
        .then((a) => audioCtx.decodeAudioData(a))
        .then((b) => play((VOICE.bufs[id] = b)))
        .catch(end);
    return;
  }
  // Stand-in: the browser's speech voice.
  if (!window.speechSynthesis) return setTimeout(end, 60 * L.text.length);
  const C = VOICE_CAST[L.who] || {},
    u = new SpeechSynthesisUtterance(L.text.replace(/\.\.\./g, ","));
  const vs = voiceEnglish();
  if (vs.length) u.voice = vs[(C.v || 0) % vs.length];
  u.pitch = C.pitch || 1;
  u.rate = C.rate || 1;
  u.volume = Math.min(1, volume * 1.4);
  u.onend = u.onerror = end;
  cur.u = u;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
function voiceStop() {
  const c = VOICE.cur;
  if (!c) return;
  VOICE.cur = null;
  if (c.src) try { c.src.onended = null; c.src.stop(); } catch (e) {}
  if (c.u && window.speechSynthesis) speechSynthesis.cancel();
  voiceSubs("");
}
const voiceBusy = () => !!VOICE.cur;
const _voiceV = new T.Vector3();
// Three knocks on iron, a pause, three more: "crew present" (the signal board in the guardroom teaches it).
// level 0..1: how clearly it comes through the pipe (faint and dull far away).
function knockSignal(level = 1, delay = 0) {
  const g = 0.08 + 0.17 * level;
  for (let s = 0; s < 2; s++)
    for (let j = 0; j < 3; j++) {
      const d = delay + s * 1.6 + j * 0.31;
      sound(235, 0.09, "triangle", g, 81, d);
      sound(630 * (0.8 + 0.2 * level), 0.05 + 0.04 * level, "sine", g * 0.3, 490, d);
      if (typeof sfxNoise === "function") sfxNoise({ type: "bandpass", f0: 900 + 900 * level, q: 3, dur: 0.05, gain: 0.05 * level, delay: d });
    }
  event("knock signal");
}
// Each frame: the music ducks under a line; the speech voice pauses with the game.
function voiceUpdate(dt) {
  // The ear follows the camera, so a ghost's voice comes from where the ghost stands.
  if (audioCtx && audioCtx.listener.positionX) {
    const Ls = audioCtx.listener, f = camera.getWorldDirection(_voiceV), t = audioCtx.currentTime;
    Ls.positionX.setTargetAtTime(camera.position.x, t, 0.05);
    Ls.positionY.setTargetAtTime(camera.position.y, t, 0.05);
    Ls.positionZ.setTargetAtTime(camera.position.z, t, 0.05);
    Ls.forwardX.setTargetAtTime(f.x, t, 0.05);
    Ls.forwardY.setTargetAtTime(f.y, t, 0.05);
    Ls.forwardZ.setTargetAtTime(f.z, t, 0.05);
  }
  const want = VOICE.cur ? 0.32 : 1;
  VOICE.duck += (want - VOICE.duck) * (1 - Math.exp(-dt * (want < VOICE.duck ? 6 : 1.5)));
  const hold = mode === "pause" || mode === "cover";
  if (window.speechSynthesis && hold !== VOICE.paused) {
    VOICE.paused = hold;
    hold ? speechSynthesis.pause() : speechSynthesis.resume();
  }
}
if (window.speechSynthesis) speechSynthesis.getVoices(); // some browsers fill the list lazily
