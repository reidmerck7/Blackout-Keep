/* Chapel set dressing (0.33.0): bones and two dead pilgrims, torn banners, hanging chains, shackles, roots,
   cobwebs, wax, pottery, books. Built by production/props/chapel/dressing_build.py into one glb,
   chapel_dressing.glb; positions come from its generated layout (chapel-dressing-layout.js).
   - `dressing_static` is already placed in game space: one mesh per material, a handful of draws. Nothing casts
     shadows (soft contact shade quads sit under the dead and the bone piles instead); the cobwebs are soft blended cards that neither cast nor receive.
   - Banners and chains sway a little in the draught (dressingSway, from updateAtmosphere; still in cutscenes).
   - Skulls, pots and candle stubs break (breakables.js kinds "bone", "clay", "wax").
   The lighting is approved and untouched: nothing here emits or adds a light. */
Object.assign(heroTint, { root: 0x5b4a3a, clay: 0x96684c, bone: 0x8c8172, cloth: 0xb0a898 }); // bone and cloth toned to the room
const DRESSING = { file: "chapel_dressing.glb", sway: [], groups: [] }; // groups: everything placed (tools/review/dressing.py)
{
  const L = DRESSING_LAYOUT;
  const look = (g, fn) => heroPropFiles[DRESSING.file].then(() => g.traverse((o) => o.isMesh && fn(o)));
  const stat = heroProp("chapel_dressing", scene, 0, 0, 0, 0, "dressing_static");
  DRESSING.groups.push(stat);
  look(stat, (o) => {
    const name = o.material.name;
    o.castShadow = false;
    if (name === "web") {
      Object.assign(o.material, { transparent: true, depthWrite: false, alphaTest: 0, side: T.DoubleSide, opacity: 0.85 });
      o.receiveShadow = false;
      o.renderOrder = 2;
    }
    if (name === "blob") {
      Object.assign(o.material, { transparent: true, depthWrite: false, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -2 });
      o.receiveShadow = false;
      o.renderOrder = 1;
    }
    if (name === "cloth" || name === "banner") Object.assign(o.material, { transparent: false, alphaTest: 0.5, side: T.DoubleSide });
  });
  const noShadow = (g) => look(g, (o) => (o.castShadow = false)); // hung high or tiny: not worth a shadow pass
  for (const [x, y, z, turn] of L.banner) {
    const g = heroProp("chapel_dressing", scene, x, y, z, turn, "banner");
    noShadow(g);
    g.rotation.order = "YXZ"; // the sway tilts about the rod, after the turn
    look(g, (o) => {
      if (o.material.name === "banner") Object.assign(o.material, { transparent: false, alphaTest: 0.5, side: T.DoubleSide });
    });
    DRESSING.groups.push(g);
    DRESSING.sway.push({ g, kind: "banner", phase: x * 0.7 + z * 0.3 });
  }
  for (const [x, y, z, turn] of L.chain) {
    const g = heroProp("chapel_dressing", scene, x, y, z, turn, "chain");
    noShadow(g);
    g.rotation.order = "YXZ";
    DRESSING.groups.push(g);
    DRESSING.sway.push({ g, kind: "chain", phase: x * 0.5 - z * 0.4 });
  }
  const brk = (node, list, r, kind) => {
    for (const [x, y, z, turn] of list) {
      const g = heroProp("chapel_dressing", scene, x, y, z, turn, node);
      DRESSING.groups.push(g);
      noShadow(g);
      breakable(g, DRESSING.file, node, [[x, z, r]], kind);
    }
  };
  brk("skull", L.skull, 0.13, "bone");
  brk("pot_a", L.pot_a, 0.17, "clay");
  brk("pot_b", L.pot_b, 0.15, "clay");
  brk("stubs", L.stubs, 0.13, "wax");
  for (const [x, z, r] of L.blockers) obstacles.push([x, z, r]); // the two seated dead and the rag heap
}
// Called from updateAtmosphere. Banners swing out from the wall a few centimetres; chains turn and swing.
function dressingSway(t, film) {
  for (const s of DRESSING.sway) {
    const p = s.phase;
    if (s.kind === "banner") s.g.rotation.x = film ? -0.012 : -(0.012 + 0.009 * Math.sin(t * 0.55 + p) + 0.004 * Math.sin(t * 1.7 + p));
    else {
      s.g.rotation.x = film ? 0 : 0.006 * Math.sin(t * 0.47 + p);
      s.g.rotation.z = film ? 0 : 0.007 * Math.sin(t * 0.61 + p * 1.3);
    }
  }
}
