/* Performance helpers (0.28.0).
   1. Shader warm-up: once the room, the characters and the reflection probe are in, every material in the
      scene (hidden ones too: blood, sparks, dropped props) is compiled behind the title screen, so the first
      cut, the first spark or a move's first frame doesn't hitch while a shader compiles.
   2. Small static props (bounding radius under 6 cm: wax drips, pebbles, nails) leave the shadow passes;
      at that size their shadow is under a pixel of the torch's cube map.
   3. Frame readout: F3, or ?perf on the link. Frames per second, frame time (average and worst of the last
      second), draw calls and triangles of the whole frame (shadow maps and post included), setting and
      drawing size. */
const perf = { on: /[?&]perf\b/.test(location.search), el: null, frames: 0, sum: 0, worst: 0, t: 0, last: 0, trimmed: 0 };

function perfWarm() {
  const shown = [];
  scene.traverse((o) => {
    if (!o.visible && !o.isLight) {
      o.visible = true;
      shown.push(o);
    }
  });
  try {
    renderer.compile(scene, camera);
  } finally {
    shown.forEach((o) => (o.visible = false));
  }
}
function perfTrimCasters() {
  const s = new T.Vector3();
  scene.traverse((o) => {
    if (!o.isMesh || !o.castShadow || o.isSkinnedMesh || o.layers.mask !== 1) return;
    const g = o.geometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    o.getWorldScale(s);
    if (g.boundingSphere.radius * Math.max(s.x, s.y, s.z) < 0.06) {
      o.castShadow = false;
      perf.trimmed++;
    }
  });
}
{
  const before = glintProbe;
  glintProbe = function (...args) {
    const r = before.apply(this, args);
    perfTrimCasters();
    perfWarm();
    return r;
  };
}

renderer.info.autoReset = false; // count every pass of a frame; reset once per frame below
function perfShow(on) {
  perf.on = on;
  if (!perf.el) {
    perf.el = document.createElement("div");
    perf.el.style.cssText =
      "position:fixed;left:8px;top:8px;z-index:50;padding:4px 7px;font:12px/1.35 ui-monospace,Menlo,monospace;" +
      "color:#cfd8df;background:rgba(10,14,18,.72);border-radius:4px;pointer-events:none;white-space:pre";
    document.body.appendChild(perf.el);
  }
  perf.el.hidden = !on;
}
addEventListener("keydown", (e) => {
  if (e.code === "F3") {
    e.preventDefault();
    perfShow(!perf.on);
  }
});
if (perf.on) perfShow(true);
{
  const before = renderFrame;
  renderFrame = function (...args) {
    renderer.info.reset();
    const r = before.apply(this, args);
    const now = performance.now(),
      ms = perf.last ? now - perf.last : 0;
    perf.last = now;
    if (!perf.on || ms > 500) return r;
    perf.frames++;
    perf.sum += ms;
    perf.worst = Math.max(perf.worst, ms);
    if (now - perf.t > 1000) {
      const b = renderer.getDrawingBufferSize(new T.Vector2()),
        i = renderer.info.render;
      perf.el.textContent =
        `${Math.round((1000 * perf.frames) / perf.sum)} fps  ${(perf.sum / perf.frames).toFixed(1)} ms (worst ${perf.worst.toFixed(1)})\n` +
        `${i.calls} draws  ${(i.triangles / 1e6).toFixed(2)} M tris\n` +
        `${el("quality").value}  ${b.x}x${b.y}`;
      perf.t = now;
      perf.frames = perf.sum = perf.worst = 0;
    }
    return r;
  };
}
