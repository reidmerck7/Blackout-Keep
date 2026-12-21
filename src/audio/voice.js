/* Voices (0.49.0): every spoken line in the game. Script and direction: Claude project files lore/script.md;
   lore: lore/lore-bible.md. One line at a time; the music ducks under it.
   A recorded line is assets/voice/<id>.mp3 (listed in assets/catalog.json, ElevenLabs takes come in L4) and
   plays positioned in the room through the impact reverb. Until a line is recorded it is read by the browser's
   speech voice as a stand-in (not positioned), so placement and length can be judged now.
   Captions (0.55.6) are on by default: Controls & settings > Captions, or ?subs=0 on the link, turns them off
   (saved as localStorage "bk.subs"). N skips to the next line; the hint sits under the caption. */
const VOICE = { cur: null, duck: 1, subs: !/[?&]subs=0\b/.test(location.search) && localStorage.getItem("bk.subs") !== "0", bufs: {}, el: null, paused: false, level: 0, an: null };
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
  // Elian and Iven (0.52.0; script: project files lore/script.md)
  E1: { who: "elian", text: "Don't. Sorry. Just a moment. ... There. Did you hear that?" },
  E1b: { who: "elian", text: "Sit down. I'll explain. That fire's the only warm thing for a mile." },
  C1: { who: "elian", text: "So someone did come down. I'm Elian. Elian Rusk, from the water office. I'd shake your hand, but mine are filthy." },
  C2: { who: "elian", text: "A well on Tanner Street came up forty centimetres in three days without a drop of rain. A well only does that when it's tied to something bigger. This one's tied to the river." },
  C3: { who: "elian", text: "The city says the Mercy gate down here was sealed a hundred years ago. Somebody's been working it. There's fresh grease on spindles nobody has touched since the flood." },
  C4: { who: "elian", text: "The men in the halls still wear the watch colours. As far as they know, the flood is still coming, and anyone near a gate is trying to open it. Don't expect them to listen." },
  C5: { who: "elian", text: "Past here it splits three ways. The cellars, the cistern, the ossuary. They all come back together at the old jail gate. The chapel is past that." },
  E2: { who: "elian", text: "And the knocking. Three, a pause, three. It's an old crew signal. It means someone's present. ... I know how that sounds. I'm a surveyor. I don't believe in anything I can't measure. So I've been measuring it." },
  E3: { who: "elian", text: "Every pipe down here runs to the chapel, and most of them are choked with a century of silt. Clear a junction and I can tell where it's coming from. There's one in the cellars, one off the cistern, one down in the ossuary. You can get places I can't." },
  E4: { who: "elian", text: "Cellars, cistern, ossuary. I'll be here with my ear against an iron pipe, looking very sane." },
  E5: { who: "elian", text: "That was you, wasn't it? It came through clean. I could count the gaps. Whoever's knocking isn't panicking. It's steady. Like they've had a long time to practise." },
  E6: { who: "elian", text: "It's coming from under the chapel. Of course it is. ... My family has a story about that chapel. I'll tell you some time. Not here." },
  E7: { who: "elian", text: "Three junctions, and every one of them points the same way. Under the bell." },
  E8: { who: "elian", text: "The jailer's dead? Good. He watched me cross the cistern the whole way and never moved. I think he was deciding." },
  E9: { who: "elian", text: "I heard a counterweight drop. That's been waiting a hundred years for someone to pull it." },
  E10: { who: "elian", text: "You look like you've been killed. Sorry. Surveyor's eye. Sit down, the fire's warm." },
  E11: { who: "elian", text: "I saw the light change from here. One of the old crew lamps? ... Did they say anything to you?" },
  E12: { who: "elian", text: "You saw the carving over the gate? My great-grandmother walked past it most days of her life. She never said a word about it. She didn't need to." },
  E13: { who: "elian", text: "Where did you... Give it here. Please. ... A second loop by the handle. So it hangs level. ... My grandmother said there was a cup. She said it came back up empty, and everyone decided that meant something different." },
  E14: { who: "elian", text: "I'm going on to the gate by the chapel. Find me there." },
  E15: { who: "elian", text: "This is the shirt. You can hold it, it's fine, it's only old. ... Anja brought it up the hillside every morning for six days. Her husband worked the pumps. She wanted him to have something dry when he came out." },
  E16: { who: "elian", text: "Her father rang the bell that sent everyone home. Iven Rusk. My... I'd have to count the greats. ... She said he finished ringing. That's all she ever told my grandmother about it. He finished ringing." },
  E17: { who: "elian", text: "He's still up there, isn't he. ... I'm coming with you. I can't swing a sword worth a damn, but I know how to knock." },
  E18: { who: "elian", text: "Whenever you're ready. He's waited a hundred and twelve years. He can wait for you to catch your breath." },
  E19: { who: "elian", text: "Keep him off the pipe. I'll do the rest." },
  E20: { who: "elian", text: "Get clear!" },
  E21: { who: "elian", text: "Iven. Listen." },
  E22: { who: "elian", text: "Get up. He's turning." },
  E23: { who: "elian", text: "It's all right. It's me. ... You don't know me. That's all right too." },
  E24: { who: "elian", text: "Then we'll be quiet now. We'll listen." },
  I1: { who: "iven", text: "Warm your hands, if you like. Leave the bell be." },
  I2: { who: "iven", text: "Not while they're knocking." },
  I3: { who: "iven", text: "Quiet. Be quiet. Be quiet!" },
  I4: { who: "iven", text: "... Who's there?" },
  I5: { who: "iven", text: "Again. Do it again." },
  I6: { who: "iven", text: "I couldn't hear over you. ... That's what she said. I couldn't hear over you." },
};
// Who a caption names: Elian once she has introduced herself (C1); the ghosts and the keeper stay unnamed.
const VOICE_NAMES = { elian: "Elian" };
function voiceSubs(text, who) {
  if (!VOICE.el) {
    const d = document.createElement("div");
    d.id = "voiceCaption";
    d.style.cssText = "position:fixed;left:50%;bottom:11%;transform:translateX(-50%);max-width:46em;width:max-content;text-align:center;font:17px/1.45 Georgia,serif;color:#eee6d6;text-shadow:0 1px 3px #000,0 0 8px #000;pointer-events:none;opacity:0;transition:opacity .4s;z-index:30;padding:.45em 1em;border-radius:6px;background:rgba(8,6,4,.42)";
    d.innerHTML = '<b style="display:block;font:600 13px/1.6 Georgia,serif;letter-spacing:.12em;text-transform:uppercase;color:#d9b77a"></b><span></span><i style="display:block;margin-top:.35em;font:italic 12px/1.4 Georgia,serif;color:#b8ab95;opacity:.85"><kbd style="font:600 11px monospace;border:1px solid #8c7f6a;border-radius:3px;padding:0 .35em;margin-right:.35em;font-style:normal">N</kbd>next line</i>';
    document.body.appendChild(d);
    VOICE.el = d;
  }
  const [name, line, hint] = VOICE.el.children;
  const shown = (text && VOICE.subs) || "";
  const label = shown && who && VOICE_NAMES[who] && (who !== "elian" || voiceElianKnown()) ? VOICE_NAMES[who] : "";
  name.textContent = label;
  name.style.display = label ? "block" : "none";
  if (text) line.textContent = text;
  // The skip hint shows while any line plays, captions on or off.
  hint.style.display = text ? "block" : "none";
  VOICE.el.style.background = shown ? "rgba(8,6,4,.42)" : "none";
  line.style.display = shown ? "inline" : "none";
  VOICE.el.style.opacity = text ? 1 : 0;
}
// She gives her name in C1; before that (E1, E1b) her caption is unnamed.
function voiceElianKnown() {
  if (VOICE.cur && /^(E1b?)$/.test(VOICE.cur.id)) return typeof elianState === "function" && elianState().said.includes("C1");
  return true;
}
function voiceSetSubs(on) {
  VOICE.subs = on;
  localStorage.setItem("bk.subs", on ? "1" : "0");
  if (VOICE.cur) {
    const L = VOICE_LINES[VOICE.cur.id];
    voiceSubs(L.text.replace(/\s*\.\.\.\s*/g, " … "), L.who);
  }
}
// N: end the line now and move on (the next queued line, or whatever the line was holding up, carries on).
function voiceSkip() {
  const c = VOICE.cur;
  if (!c || !c.end) return false;
  event("voice skip " + c.id);
  if (c.src) try { c.src.onended = null; c.src.stop(); } catch (e) {}
  if (c.src2) try { c.src2.stop(); } catch (e) {}
  if (c.u && window.speechSynthesis) (c.u.onend = c.u.onerror = null), speechSynthesis.cancel();
  c.end();
  return true;
}
addEventListener("keydown", (e) => {
  if (e.code !== "KeyN" || e.repeat || e.target.matches?.("select,input") || mode === "pause") return;
  if (voiceSkip()) e.preventDefault();
});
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
  voiceSubs(L.text.replace(/\s*\.\.\.\s*/g, " … "), L.who);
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
        fx = voiceFx(L.who);
      src.buffer = buf;
      src.playbackRate.value = fx.rate;
      pan.panningModel = "HRTF";
      pan.distanceModel = "inverse";
      pan.refDistance = 2.5;
      pan.rolloffFactor = 0.5;
      if (at) pan.positionX.value = at.x, pan.positionY.value = at.y, pan.positionZ.value = at.z;
      src.connect(fx.input);
      fx.output.connect(pan);
      pan.connect(audioCtx.destination);
      // the chorus voice: the same take a shade slower and later, behind the first (the dead speak twice)
      if (fx.chorus) {
        const s2 = audioCtx.createBufferSource(), d = audioCtx.createDelay(0.2), g = audioCtx.createGain();
        s2.buffer = buf;
        s2.playbackRate.value = fx.rate * fx.chorus.rate;
        d.delayTime.value = fx.chorus.delay;
        g.gain.value = fx.chorus.gain;
        s2.connect(d).connect(g).connect(fx.input);
        s2.start();
        cur.src2 = s2;
      }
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
// ---- the voices' rooms (0.52.0; Reid: the lines "don't sound like dungeon voices", "alter the audio for them in
// some way to make them fit the vibe", and a little quieter). Each speaker gets a chain:
//   the dead (ghosts): a shade slower and lower, a second take trailing 45 ms behind (doubled, hollow), thinned
//     to a band (no chest, no air), a slow warble, a long dark cavern tail and a far echo off the vault;
//   Iven: slower and lower still, heavy and close, a big stone tail;
//   Elian (the one living voice): only the room, a stone tail a little longer than a chamber, no warble or
//     doubling, so she reads as here. Her takes (0.52.3) are Eleven v4 "Lily" with delivery tags (script below
//     is the clean text; the tagged text and settings sent to ElevenLabs are in tools/voice/elian-v4.json).
//   Ghost and Iven takes were redone the same way in 0.52.5 (tools/voice/ghosts-iven-v4.json).
// The level is tapped (VOICE.level) so a ghost's head and hands move with the words (lore.js).
const VOICE_FX = {
  ghost: { rate: 0.93, hp: 220, lp: 2600, gain: 0.75, wet: 0.95, dry: 0.5, ir: [3.6, 1.5], echo: [0.34, 0.33], warble: 0.14, chorus: { rate: 0.985, delay: 0.045, gain: 0.55 } },
  iven: { rate: 0.9, hp: 60, lp: 4200, gain: 1.15, wet: 0.55, dry: 0.9, ir: [2.6, 2.2], echo: null, warble: 0, chorus: { rate: 0.97, delay: 0.022, gain: 0.3 } },
  elian: { rate: 1.0, hp: 80, lp: 7500, gain: 1.05, wet: 0.42, dry: 1.0, ir: [1.9, 3.0], echo: null, warble: 0, chorus: null },
};
const voiceIRs = {};
function voiceIR(sec, decay) {
  const key = sec + ":" + decay;
  if (voiceIRs[key] && voiceIRs[key].ctx === audioCtx) return voiceIRs[key].buf;
  const ctx = audioCtx, len = Math.floor(ctx.sampleRate * sec), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const ch = ir.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / ctx.sampleRate, k = 0.5 - 0.42 * (t / sec);
      lp += k * ((Math.random() * 2 - 1) - lp);
      ch[i] = lp * Math.exp(-t * decay) * (i < ctx.sampleRate * 0.02 ? 0 : 1);
    }
  }
  voiceIRs[key] = { ctx, buf: ir };
  return ir;
}
function voiceFx(who) {
  const F = VOICE_FX[who === "elian" || who === "iven" ? who : "ghost"], ctx = audioCtx;
  const input = ctx.createGain(), hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), out = ctx.createGain();
  hp.type = "highpass"; hp.frequency.value = F.hp;
  lp.type = "lowpass"; lp.frequency.value = F.lp; lp.Q.value = 0.4;
  input.connect(hp).connect(lp);
  let tone = lp;
  if (F.warble) {
    const trem = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
    trem.gain.value = 1 - F.warble;
    lfo.frequency.value = 5.3;
    depth.gain.value = F.warble;
    lfo.connect(depth).connect(trem.gain);
    lfo.start();
    lp.connect(trem);
    tone = trem;
  }
  const dry = ctx.createGain(), wet = ctx.createGain(), verb = ctx.createConvolver();
  dry.gain.value = F.dry;
  wet.gain.value = F.wet;
  verb.buffer = voiceIR(F.ir[0], F.ir[1]);
  tone.connect(dry).connect(out);
  tone.connect(verb).connect(wet).connect(out);
  if (F.echo) {
    const d = ctx.createDelay(1), fb = ctx.createGain(), dark = ctx.createBiquadFilter();
    d.delayTime.value = F.echo[0];
    fb.gain.value = F.echo[1];
    dark.type = "lowpass"; dark.frequency.value = 1400;
    tone.connect(d).connect(dark).connect(fb).connect(d);
    dark.connect(out);
  }
  out.gain.value = volume * F.gain;
  // the level tap
  const an = ctx.createAnalyser();
  an.fftSize = 256;
  lp.connect(an);
  VOICE.an = an;
  return { input, output: out, rate: F.rate, chorus: F.chorus };
}
const _voiceLv = new Uint8Array(128);
function voiceLevel() {
  if (!VOICE.cur || !VOICE.an) return 0;
  VOICE.an.getByteTimeDomainData(_voiceLv);
  let s = 0;
  for (let i = 0; i < 128; i++) s += ((_voiceLv[i] - 128) / 128) ** 2;
  return Math.sqrt(s / 128);
}
function voiceStop() {
  const c = VOICE.cur;
  if (!c) return;
  VOICE.cur = null;
  if (c.src) try { c.src.onended = null; c.src.stop(); } catch (e) {}
  if (c.src2) try { c.src2.stop(); } catch (e) {}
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
  VOICE.level += (Math.min(1, voiceLevel() * 4) - VOICE.level) * (1 - Math.exp(-dt * 14));
  const want = VOICE.cur ? 0.32 : 1;
  VOICE.duck += (want - VOICE.duck) * (1 - Math.exp(-dt * (want < VOICE.duck ? 6 : 1.5)));
  const hold = mode === "pause" || mode === "cover";
  if (window.speechSynthesis && hold !== VOICE.paused) {
    VOICE.paused = hold;
    hold ? speechSynthesis.pause() : speechSynthesis.resume();
  }
}
if (window.speechSynthesis) speechSynthesis.getVoices(); // some browsers fill the list lazily
// Settings panel (shell.html #subsMode).
{
  const s = document.getElementById("subsMode");
  if (s) {
    s.value = VOICE.subs ? "on" : "off";
    s.onchange = () => voiceSetSubs(s.value === "on");
  }
}
