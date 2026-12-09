function announce(s, t = 3) {
  el("hint").textContent = s;
  el("hint").style.opacity = 1;
  noticeEnd = clock + t;
}
function popup(k, h, m, b, fn, controls = false, sec = "", sf = () => {}) {
  if (document.pointerLockElement) document.exitPointerLock();
  keys.clear();
  drag = false;
  el("modal").hidden = false;
  el("eyebrow").textContent = k;
  el("heading").textContent = h;
  el("message").textContent = m;
  el("controls").hidden = !controls;
  el("accept").textContent = b;
  el("secondary").hidden = !sec;
  el("secondary").textContent = sec;
  accepted = fn;
  secondaryAction = sf;
}
function closePopup() {
  el("modal").hidden = true;
  keys.clear();
  previous = performance.now();
}
function capture() {
  try {
    const p = renderer.domElement.requestPointerLock?.();
    p?.catch?.(() => {});
  } catch (e) {}
}
function resume() {
  closePopup();
  mode = "play";
  capture();
}
function pause() {
  if (mode !== "play") return;
  mode = "pause";
  popup(
    "BLACKOUT KEEP",
    "Watch suspended",
    "Return when you’re ready to take the watch.",
    "Resume",
    resume,
    true,
  );
}
el("accept").onclick = () => accepted();
el("secondary").onclick = () => secondaryAction();
el("menuBtn").onclick = pause;
el("quality").onchange = (e) => torchQuality(e.target.value);
el("volume").oninput = (e) => (volume = Number(e.target.value));
el("settings").onclick = () => {
  popup(
    "BLACKOUT KEEP",
    "Controls & settings",
    "With focus enabled, your movement circles Iven. Plant your torch to use a heavy strike.",
    "Back",
    () => closePopup(),
    true,
  );
};

// Iven beaten (0.44.5, Reid: Elden Ring's gold "GREAT ENEMY FELLED" with its deep swell): shown once the
// knockout's slow motion has played out. The swell: a low sine rising a fifth, a darker noise wash, a soft high air.
const FELLED = { delay: 1.4 };
function showFelled() {
  const e = el("felled");
  setTimeout(() => {
    e.hidden = false;
    // Swell in (0.7 s, settling from 106% size), hold, fade (1.3 s): driven here, not by a CSS animation.
    const t0 = performance.now(),
      tick = setInterval(() => {
        const t = (performance.now() - t0) / 1000,
          a = t < 0.7 ? t / 0.7 : t < 3.3 ? 1 : Math.max(0, 1 - (t - 3.3) / 1.3);
        e.style.opacity = a.toFixed(3);
        e.style.transform = `scale(${(1 + 0.06 * Math.max(0, 1 - t / 0.7)).toFixed(3)})`;
        if (t > 4.6) clearInterval(tick);
      }, 30);
    sfxTone({ f0: 49, f1: 73.5, dur: 3.6, gain: 0.5, attack: 0.5 });
    sfxTone({ f0: 98, f1: 110, type: "triangle", dur: 2.8, gain: 0.12, attack: 0.7 });
    sfxNoise({ type: "lowpass", f0: 320, f1: 90, q: 0.7, dur: 3.2, gain: 0.35, attack: 0.6 });
    sfxNoise({ type: "bandpass", f0: 2400, f1: 1600, q: 0.8, dur: 2.4, gain: 0.05, attack: 0.9 });
    setTimeout(() => (e.hidden = true), 4800);
  }, FELLED.delay * 1000);
}
