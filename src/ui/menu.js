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
