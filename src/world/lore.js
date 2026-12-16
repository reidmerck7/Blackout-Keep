/* Zone 1 lore (0.49.0, build L1 of the lore plan: Claude project files lore/plan.md, script lore/script.md,
   world lore/lore-bible.md). Three kinds of piece, a mix so nothing is all notes or all voice:
   - Crew lamps: dark for 112 years. Hold your torch to one (E) and it catches; one of the forty-three rises as a
     ghost in the pose of their last hours and speaks (voice.js), or, for the silent ones, is simply seen for a
     few seconds. Then the lamp stays lit (saved) and the ghost fades.
   - Written pieces: things the world would have paper or paint for (a field note, the crew book, a report),
     read on a card with E. Two are also legible in the room itself: the carving over the gatehouse door and the
     chapel signal board, which teaches the knock (three, wait, three: crew present).
   - Objects (the portrait) with a line of description.
   Positions are plan space (zone.js: X east, Y south, Z the floor level), facings are compass letters. */
const LORE = { ghosts: [], lamps: [], pieces: [], card: null, open: null, mat: null };
const LORE_REACH = 2.0;
// Written pieces. look: the way its face points (into the room). h: height of its centre above the floor.
const LORE_PIECES = [
  { id: "W1", kind: "carved", room: 1, X: 6, Y: 117.55, Z: 6.84, h: 3.25, look: "N", w: 4.2, ht: 0.62,
    title: "Carved over the gatehouse door", text: "ALL HANDS WERE WITHDRAWN BEFORE THE LOWER WORKS WERE SEALED" },
  { id: "W2", kind: "paper", room: 1, X: 13.55, Y: 112.6, Z: 6.84, h: 1.45, look: "W",
    title: "A field note, pinned under fresh pry marks",
    text: "Tanner St. well up 0.4 m in three days. No rain. It rises and falls with the river, so it's connected.\n\nCity plans show the Mercy gate sealed. The plans are wrong. Gone down to find out how wrong.\n\nE.R." },
  { id: "W3", kind: "board", room: 2, X: -26, Y: 103.55, Z: 6.84, h: 1.95, look: "N", w: 1.7, ht: 1.2,
    title: "Chapel signals, painted on the wall",
    text: "CHAPEL SIGNALS\nLong, long: close the galleries.\nLong, short, long: leave by high ground.\nLong, short, short: all crews accounted for.\n\nFROM BELOW\nThree, wait, three: crew present. Answer it." },
  { id: "W4", kind: "book", room: 2, X: -29.7, Y: 100.2, Z: 6.84, h: 0.9, look: "S", desk: true,
    title: "The crew book, open on the desk",
    text: "Relief is not given until the name is said right. Ostrander is os-TRAN-der, not OSS-tran-der. He held the north wheel an extra hour on account of it and asked me to write this down so it does not happen again." },
  { id: "W5", kind: "portrait", room: 2, X: -29.0, Y: 100.25, Z: 6.84, h: 0.98, look: "S",
    title: "A small portrait in a tin frame",
    text: "Two boys in Sunday collars. Both faces have been rubbed smooth by a thumb, over and over, as if someone were trying to see them better." },
  { id: "W6", kind: "paper", room: 4, X: -49.55, Y: 77.5, Z: -6.84, h: 1.5, look: "E",
    title: "A disciplinary report, nailed by the kitchen door",
    text: "Third complaint: kitchen chairs found in No. 2 pump room. T. Venn states the pump hands “cannot be expected to eat standing up.” Chairs to be returned.\nSgt. Holloway\n\nUnderneath, in another hand: Chairs returned. Chairs taken again." },
  { id: "W7", kind: "paper", room: 5, X: 25.6, Y: 45.6, Z: -6.84, h: 0.35, look: "N", floor: true,
    title: "A ledger page, in the jailer's vault",
    text: "Veyr Council, Relief of Families.\nCause of loss: eastern ridge collapse.\n\nRusk, Anja (widow): paid.\n\nIn the margin: Declined second payment. Returned the coin with a note. Note not kept." },
  // 0.52.0: the valve order, beside the valves (Reid: the greybox note sat at the bottom, past the gates it opened).
  { id: "W8", kind: "paper", room: 5, X: 6, Y: 80.45, Z: -6.84, h: 1.5, look: "S",
    title: "A sluice tally, tacked between the stair gates",
    text: "No. 2 CISTERN, DRAWDOWN\nWest 6 turns, east 6 turns. Gates up.\nWest 6, east 6. Gates up.\nEast first, to save the walk. Nothing. Drained it again from the top.\n\nThe last line is in another hand: West first. The water has to know where it's going before you let it go." },
];
// Crew lamps and their ghosts. line: a VOICE_LINES id, or none for a silent tableau. ghosts: offsets from the
// lamp (plan metres), facing, and pose (FOE_BUSY names, or LORE_POSES below). prop: what the scene leans on.
const LORE_LAMPS = [
  { id: "V1", room: 4, X: -46.2, Y: 82.2, Z: -6.84, line: "V1", ghosts: [{ dx: 0.9, dy: 0, look: "W", pose: "brazier" }], prop: { kind: "kettle", dx: 0.15, dy: 0 } },
  { id: "V2", room: 3, X: -16.5, Y: 85.6, Z: -6.84, line: "V2", ghosts: [{ dx: 1.0, dy: 0.2, look: "E", pose: "roll" }] },
  { id: "V3", room: 5, X: 12.2, Y: 45.0, Z: -13.68, line: "V3", ghosts: [{ dx: 1.1, dy: -0.35, look: "N", pose: "niche" }], prop: { kind: "pipe", dx: 1.1, dy: -0.95 } },
  { id: "V4", room: 6, X: 55.6, Y: 88.6, Z: -13.68, line: "V4", ghosts: [{ dx: 0, dy: -0.9, look: "E", pose: "table" }], prop: { kind: "crate", dx: 0.75, dy: -0.9 } },
  { id: "V5", room: 7, X: 55.8, Y: 30.6, Z: -13.68, line: "V5", ghosts: [{ dx: 0, dy: 0.95, look: "W", pose: "seat" }], prop: { kind: "crate", dx: 0.45, dy: 0.95 } },
  { id: "V6", room: 9, X: -2.9, Y: 10.5, Z: 0, line: "V6", ghosts: [{ dx: 0.2, dy: 1.0, look: "N", pose: "listen" }] },
  // Silent: two men leaning on a seized wheel; a woman holding her lamp to a crack; three passing one cup.
  { id: "S1", room: 4, X: -31.5, Y: 67.5, Z: -6.84, ghosts: [{ dx: -0.8, dy: -0.5, look: "W", pose: "grindstone" }, { dx: -0.8, dy: 0.5, look: "W", pose: "grindstone" }], prop: { kind: "wheel", dx: -1.75, dy: 0 } },
  { id: "S2", room: 5, X: 2.0, Y: 53.0, Z: -13.68, ghosts: [{ dx: -0.6, dy: 0.6, look: "W", pose: "crack" }] },
  { id: "S3", room: 6, X: 40.5, Y: 62.8, Z: -13.68, ghosts: [{ dx: 0.9, dy: 0, look: "W", pose: "huddle_seat" }, { dx: -0.45, dy: 0.8, look: "N", pose: "huddle_seat" }, { dx: -0.45, dy: -0.8, look: "S", pose: "huddle_seat" }] },
];
const LORE_POSES = {
  roll: (c, w) => ({ spine: [0.05, 0.18 * Math.sin(c * 0.5 + w), 0], neck: [0.1, 0.5 * Math.sin(c * 0.35 + w), 0], upperArmL: [-0.9, 0, 0.2], forearmL: [-1.3, 0, 0] }),
  listen: (c, w) => ({ spine: [-0.1, 0, 0], neck: [-0.45, 0.25, 0.1], upperArmR: [-2.4, 0.2, -0.5], forearmR: [-1.9, 0, 0], upperArmL: [-0.3, 0, 0.25], forearmL: [-0.4 - 0.15 * Math.sin(c * 2.2 + w), 0, 0] }),
  crack: (c, w) => ({ spine: [-0.15, 0, 0], neck: [-0.7, 0, 0], upperArmR: [-2.7, 0, -0.15], forearmR: [-0.25, 0, 0], upperArmL: [-0.2, 0, 0.15] }),
  huddle_seat: (c, w) => Object.assign(FOE_BUSY.seat(c, w), { spine: [0.5, 0, 0], neck: [0.15, 0, 0], upperArmL: [-0.9, 0, 0.35], forearmL: [-0.9, 0, 0], upperArmR: [-0.95, 0, -0.35], forearmR: [-0.85 - 0.25 * Math.max(0, Math.sin(c * 0.8 + w)), 0, 0] }),
};
const LORE_GHOST = { rise: 0.9, fade: 1.6, silent: 5.0, alpha: 0.42 };

const loreState = () => {
  const Z = PROG.zone || (PROG.zone = newZoneProgress());
  return Z.lore || (Z.lore = { lamps: [], read: [] });
};
const loreDir = (look) => ZONE_DIRS[look];
const loreYaw = (look) => Math.atan2(loreDir(look)[0], loreDir(look)[1]);
const loreRoom = (r) => ZONE.rooms[r] || zoneRoot;

// ---- materials and textures ----
function loreCanvasTex(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function loreWrap(g, text, x, y, maxW, lh) {
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(" ")) {
      const t = line ? line + " " + word : word;
      if (g.measureText(t).width > maxW && line) {
        g.fillText(line, x, y);
        y += lh;
        line = word;
      } else line = t;
    }
    g.fillText(line, x, y);
    y += lh;
  }
}
const LORE_GLOW = loreCanvasTex(64, 64, (g, w) => {
  const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  r.addColorStop(0, "rgba(255,214,150,1)");
  r.addColorStop(0.25, "rgba(255,170,80,0.45)");
  r.addColorStop(1, "rgba(255,140,40,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, w, w);
});
// The ghosts: a cold rim that brightens toward the silhouette's edge (fresnel), added over the scene.
function loreGhostMat() {
  const m = new T.MeshStandardMaterial({ color: 0x000000, emissive: 0x7fa8e8, emissiveIntensity: 0.5, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, roughness: 1, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      "#include <emissivemap_fragment>\n  float loreFr = 1.0 - abs(dot(normalize(vViewPosition), normal));\n  totalEmissiveRadiance *= 0.05 + 1.5 * loreFr * loreFr * loreFr;",
    );
  };
  m.customProgramCacheKey = () => "lore-ghost";
  return m;
}

// ---- written pieces ----
function loreBuildPiece(P) {
  const g = new T.Group(),
    d = loreDir(P.look);
  g.position.set(P.X, zgy(P.Z) + P.h, zgz(P.Y));
  g.rotation.y = loreYaw(P.look);
  if (P.kind === "carved") {
    // Letters cut into a dressed stone lintel: dark grooves, catching the torch.
    const tex = loreCanvasTex(2048, 304, (c, w, h) => {
      c.fillStyle = "#7d6656";
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 1800; i++) {
        c.fillStyle = `rgba(${Math.random() < 0.5 ? "30,28,26" : "150,144,134"},${0.05 + Math.random() * 0.08})`;
        c.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 6, 2 + Math.random() * 4);
      }
      c.font = "bold 88px Georgia, serif";
      c.textAlign = "center";
      c.fillStyle = "rgba(220,214,200,0.35)";
      const [a, b] = ["ALL HANDS WERE WITHDRAWN", "BEFORE THE LOWER WORKS WERE SEALED"];
      c.fillText(a, w / 2 + 2, 128);
      c.fillText(b, w / 2 + 2, 250);
      c.fillStyle = "#24211e";
      c.fillText(a, w / 2, 126);
      c.fillText(b, w / 2, 248);
    });
    const m = new T.Mesh(new T.BoxGeometry(P.w, P.ht, 0.12), new T.MeshStandardMaterial({ map: tex, roughness: 0.92 }));
    g.add(m);
  } else if (P.kind === "board") {
    const tex = loreCanvasTex(768, 544, (c, w, h) => {
      c.fillStyle = "#5a5148";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "rgba(225,205,165,0.82)";
      c.font = "bold 46px Georgia, serif";
      c.fillText("CHAPEL SIGNALS", 34, 66);
      c.font = "31px Georgia, serif";
      const rows = [["— —", "close the galleries"], ["— · —", "leave by high ground"], ["— · ·", "all crews accounted for"]];
      rows.forEach(([s, t], i) => {
        c.fillText(s, 40, 128 + i * 52);
        c.fillText(t, 190, 128 + i * 52);
      });
      c.font = "bold 46px Georgia, serif";
      c.fillText("FROM BELOW", 34, 344);
      c.font = "38px Georgia, serif";
      c.fillText("●●●   pause   ●●●", 40, 408);
      c.font = "31px Georgia, serif";
      c.fillText("crew present.  Answer it.", 40, 462);
      // flaking paint
      for (let i = 0; i < 260; i++) {
        c.fillStyle = `rgba(70,62,55,${0.3 + Math.random() * 0.5})`;
        c.fillRect(Math.random() * w, Math.random() * h, 3 + Math.random() * 16, 2 + Math.random() * 7);
      }
    });
    g.add(new T.Mesh(new T.PlaneGeometry(P.w, P.ht), new T.MeshStandardMaterial({ map: tex, roughness: 0.95 })));
  } else {
    // Paper, the open book, the portrait: small, so a faint warm glint says "look here" in the dark.
    const paper = new T.MeshStandardMaterial({ color: 0xd8ccb0, roughness: 0.95, emissive: 0x2a2418 });
    if (P.kind === "portrait") {
      const frame = new T.Mesh(new T.BoxGeometry(0.2, 0.26, 0.02), new T.MeshStandardMaterial({ color: 0x6a6258, metalness: 0.7, roughness: 0.5 }));
      frame.rotation.x = -0.25;
      g.add(frame);
    } else if (P.kind === "book") {
      const b = new T.Mesh(new T.BoxGeometry(0.42, 0.03, 0.3), paper);
      g.add(b);
    } else {
      const s = new T.Mesh(new T.PlaneGeometry(0.24, 0.32), paper);
      if (P.floor) s.rotation.x = -Math.PI / 2 + 0.05;
      g.add(s);
    }
    if (P.desk) {
      // A plain clerk's table: a planked top on four legs.
      const wood = new T.MeshStandardMaterial({ color: 0x3b2e22, roughness: 0.88 });
      const desk = new T.Group();
      const top = new T.Mesh(new T.BoxGeometry(1.3, 0.05, 0.62), wood);
      top.position.y = -0.04;
      desk.add(top);
      for (const [x, z] of [[-0.58, -0.25], [0.58, -0.25], [-0.58, 0.25], [0.58, 0.25]]) {
        const leg = new T.Mesh(new T.BoxGeometry(0.06, 0.84, 0.06), wood);
        leg.position.set(x, -0.48, z);
        desk.add(leg);
      }
      const rail = new T.Mesh(new T.BoxGeometry(1.2, 0.08, 0.03), wood);
      rail.position.set(0, -0.12, -0.28);
      desk.add(rail);
      desk.position.set(0.25, -0.015, 0.05);
      desk.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = true));
      g.add(desk);
    }
    const glint = new T.Sprite(new T.SpriteMaterial({ map: LORE_GLOW, color: 0xffe2b0, transparent: true, opacity: 0.28, depthWrite: false, blending: T.AdditiveBlending }));
    glint.scale.setScalar(0.32);
    glint.position.set(0, 0.03, 0.05);
    g.add(glint);
  }
  g.position.x += d[0] * 0.01;
  g.position.z += d[1] * 0.01;
  loreRoom(P.room).add(g);
  return { ...P, kind2: "piece", g };
}

// ---- lamps and their props ----
function loreBuildLamp(L) {
  const g = new T.Group();
  g.position.set(L.X, zgy(L.Z), zgz(L.Y));
  const iron = new T.MeshStandardMaterial({ color: 0x3a3632, metalness: 0.8, roughness: 0.6 });
  const glass = new T.MeshStandardMaterial({ color: 0x2a2620, roughness: 0.3, metalness: 0.1, emissive: 0xffa040, emissiveIntensity: 0 });
  const base = new T.Mesh(new T.CylinderGeometry(0.09, 0.11, 0.05, 10), iron);
  base.position.y = 0.025;
  const pane = new T.Mesh(new T.CylinderGeometry(0.075, 0.085, 0.18, 10), glass);
  pane.position.y = 0.14;
  const cap = new T.Mesh(new T.ConeGeometry(0.1, 0.08, 10), iron);
  cap.position.y = 0.27;
  const ring = new T.Mesh(new T.TorusGeometry(0.045, 0.008, 6, 12), iron);
  ring.position.y = 0.33;
  g.add(base, pane, cap, ring);
  g.rotation.z = 0.04;
  const glow = new T.Sprite(new T.SpriteMaterial({ map: LORE_GLOW, color: 0xbfd4ff, transparent: true, opacity: 0.16, depthWrite: false, blending: T.AdditiveBlending }));
  glow.scale.setScalar(1.1);
  glow.position.y = 0.15;
  g.add(glow);
  const P = L.prop;
  if (P) {
    const wood = new T.MeshStandardMaterial({ color: 0x46382a, roughness: 0.9 });
    let m;
    if (P.kind === "kettle") {
      m = new T.Mesh(new T.CylinderGeometry(0.16, 0.2, 0.26, 12), iron);
      m.position.y = 0.13;
    } else if (P.kind === "crate") {
      m = new T.Mesh(new T.BoxGeometry(0.7, 0.46, 0.55), wood);
      m.position.y = 0.23;
    } else if (P.kind === "pipe") {
      m = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 3.2, 10), iron);
      m.position.y = 1.6;
    } else if (P.kind === "wheel") {
      m = new T.Mesh(new T.TorusGeometry(0.55, 0.05, 8, 20), iron);
      m.position.y = 1.0;
      m.rotation.y = Math.PI / 2;
    }
    m.position.x += P.dx;
    m.position.z += P.dy;
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  loreRoom(L.room).add(g);
  return { ...L, kind2: "lamp", g, glass, glow, ghostsBuilt: [], t: -1, lit: false };
}

// ---- ghosts (built once the hollow watch body loads, hidden, so the shader warm-up compiles them) ----
function loreBuildGhosts(gltf) {
  if (!LORE.mat) LORE.mat = loreGhostMat();
  for (const L of LORE.lamps)
    for (const G of L.ghosts) {
      const f = figure();
      const { skin, ctrl } = bindRiggedModel(f, { scene: foeCloneScene(gltf.scene) }, OFFICER_JOINTS.concat(OFFICER_FINGERS), "ghost-" + L.id);
      skin.material = LORE.mat.clone();
      skin.castShadow = skin.receiveShadow = false;
      skin.geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 0.9, 0), 1.7);
      f.ctrl = ctrl;
      f.skin = skin;
      f.rig.position.set(L.X + G.dx, zgy(L.Z), zgz(L.Y + G.dy));
      f.rig.position.y = floorHeight(f.rig.position.z, f.rig.position.x, f.rig.position.y + 0.3);
      f.rig.rotation.y = loreYaw(G.look);
      f.rig.visible = false;
      f.ghost = { pose: G.pose, w: Math.random() * 6 };
      L.ghostsBuilt.push(f);
      LORE.ghosts.push(f);
    }
}
// 0.52.0 (Reid: "the ghosts have zero animation. I want them to be detailed and fluid"): three layers over the
// scene's pose. Life: breath through the chest and shoulders, weight shifting hip to hip, the head drifting on
// slow overlapping waves, the whole figure floating a hand's breadth. Action: each scene's own work, looped
// (hands rubbed over the kettle, names read off the roll and looked up for, the pump hand's three-and-three on
// the pipe, the tally pencil, rocking on the bench, the ear pressed and lifted at each count, the grindstone
// cranked, the crack traced, the huddle shivering). Speech: while its line plays the speaker moves with the words
// (VOICE.level from the voice chain): head beats, the chest lifts on stressed syllables, and the free hand works
// through a few gestures (open palm, a point down at the floor, a hand to the chest), crossfaded every phrase.
const wave = (t, w, a, b, c) => Math.sin(t * a + w) * 0.6 + Math.sin(t * b + w * 1.7) * 0.3 + Math.sin(t * c + w * 2.3) * 0.1;
const LORE_ACTION = {
  brazier: (t, w) => ({ forearmL: [0.18 * Math.sin(t * 5.2 + w), 0, 0], forearmR: [-0.18 * Math.sin(t * 5.2 + w), 0, 0], handL: [0, 0.3 * Math.sin(t * 5.2 + w), 0], handR: [0, -0.3 * Math.sin(t * 5.2 + w), 0], spine: [0.05 * Math.sin(t * 0.7 + w), 0, 0] }),
  roll: (t, w) => {
    const name = Math.floor(t / 2.2), u = (t % 2.2) / 2.2, look = Math.sin(name * 2.4 + w) * 0.55;
    return { neck: [-0.35 * Math.sin(Math.PI * Math.min(1, u * 1.6)), look * Math.sin(Math.PI * Math.min(1, u * 1.6)), 0], upperArmR: [-0.5 - 0.5 * Math.max(0, Math.sin(name * 1.3 + w)) * Math.sin(Math.PI * u), 0, -0.2], forearmR: [-0.6, 0, 0] };
  },
  niche: (t, w) => {
    const k = t % 4.2, hit = [0, 0.38, 0.76, 2.0, 2.38, 2.76].reduce((m, h) => Math.max(m, Math.exp(-Math.max(0, k - h) * 14) * (k >= h ? 1 : 0)), 0);
    return { forearmR: [0.5 * hit - 0.25, 0, 0], handR: [-0.4 * hit, 0, 0], neck: [0, 0.18 * Math.sin(t * 0.6 + w), 0.12 * hit] };
  },
  table: (t, w) => ({ forearmR: [0.12 * Math.sin(t * 7 + w) * Math.max(0, Math.sin(t * 0.9 + w)), 0.1 * Math.sin(t * 1.3), 0], neck: [0.1 * Math.sin(t * 0.5 + w), 0.2 * Math.sin(t * 0.31 + w), 0], spine: [0.04 * Math.sin(t * 0.45 + w), 0, 0] }),
  seat: (t, w) => ({ spine: [0.16 * Math.sin(t * 0.9 + w), 0, 0], neck: [-0.1 * Math.sin(t * 0.9 + w), 0.15 * Math.sin(t * 0.27 + w), 0], forearmL: [0.1 * Math.sin(t * 0.9 + w), 0, 0], forearmR: [0.1 * Math.sin(t * 0.9 + w), 0, 0] }),
  listen: (t, w) => {
    const k = t % 3.6, press = Math.exp(-Math.max(0, k - 0.2) * 3) * (k > 0.2 ? 1 : 0);
    return { neck: [-0.12 * press, 0.1 * press, 0.15 * press], spine: [0.06 * press, 0, 0.05 * Math.sin(t * 0.5 + w)], forearmL: [0.15 * Math.sin(t * 1.1 + w), 0, 0] };
  },
  grindstone: (t, w) => ({ upperArmR: [0.3 * Math.sin(t * 2.6 + w), 0, 0.2 * Math.cos(t * 2.6 + w)], forearmR: [0.35 * Math.cos(t * 2.6 + w), 0, 0], upperArmL: [0.3 * Math.sin(t * 2.6 + w + 0.4), 0, -0.2 * Math.cos(t * 2.6 + w + 0.4)], spine: [0.08 * Math.sin(t * 2.6 + w), 0.1 * Math.cos(t * 2.6 + w), 0], hips: [0, 0.06 * Math.cos(t * 2.6 + w), 0] }),
  crack: (t, w) => ({ upperArmR: [0.25 * Math.sin(t * 0.55 + w), 0.2 * Math.sin(t * 0.37 + w), 0], forearmR: [0.2 * Math.sin(t * 0.55 + w + 1), 0, 0], neck: [0.15 * Math.sin(t * 0.55 + w), 0.12 * Math.sin(t * 0.37 + w), 0] }),
  huddle_seat: (t, w) => ({ spine: [0.08 * Math.sin(t * 0.8 + w), 0, 0.02 * Math.sin(t * 23 + w)], upperArmL: [0, 0, 0.03 * Math.sin(t * 19 + w)], upperArmR: [0, 0, -0.03 * Math.sin(t * 21 + w)], neck: [0.1 * Math.sin(t * 0.8 + w), 0.2 * Math.sin(t * 0.21 + w), 0] }),
};
const LORE_GESTURES = [
  { upperArmR: [-0.75, 0.25, -0.35], forearmR: [-1.0, 0, 0], handR: [0, 0.9, 0] }, // open palm, out to the listener
  { upperArmR: [-0.4, 0, -0.15], forearmR: [-0.9, 0, 0], handR: [0.6, 0, 0] }, // a point down at the floor
  { upperArmR: [-0.55, 0.6, -0.1], forearmR: [-1.9, 0, 0], handR: [0, 0, 0] }, // the hand to the chest
  {}, // let it hang
];
function lorePoseGhost(f, L, a = 1) {
  const c = f.ctrl, G = f.ghost, t = clock;
  for (const k of FOE_BASE_JOINTS) c[k] && c[k].quaternion.identity();
  const fn = LORE_POSES[G.pose] || FOE_BUSY[G.pose];
  const acc = { by: 0, bz: 0 };
  if (fn) {
    const A = fn(t, G.w);
    foeLayer(f, A, A, 0, 1, acc);
  }
  // action
  const act = LORE_ACTION[G.pose];
  if (act) {
    const A = act(t, G.w);
    foeLayer(f, A, A, 0, 1, acc);
  }
  // life
  const breath = Math.sin(t * 1.35 + G.w);
  const life = {
    chest: [-0.035 * breath, 0, 0], upperChest: [-0.02 * breath, 0, 0],
    clavicleL: [0, 0, 0.03 * breath], clavicleR: [0, 0, -0.03 * breath],
    hips: [0, 0, 0.035 * wave(t, G.w, 0.37, 0.61, 1.3)],
    neck: [0.06 * wave(t, G.w + 1, 0.29, 0.53, 1.1), 0.16 * wave(t, G.w + 2, 0.21, 0.47, 0.9), 0.04 * wave(t, G.w + 3, 0.33, 0.71, 1.7)],
  };
  foeLayer(f, life, life, 0, 1, acc);
  // speech
  const speaking = L && L.speaking && VOICE.cur && VOICE.cur.id === L.line && f === L.ghostsBuilt[0];
  G.talk = (G.talk || 0) + ((speaking ? 1 : 0) - (G.talk || 0)) * Math.min(1, 0.05 + 0.04);
  if (G.talk > 0.01) {
    const lv = VOICE.level || 0;
    const phrase = Math.floor((t + G.w) / 1.9), u = ((t + G.w) % 1.9) / 1.9;
    const A0 = LORE_GESTURES[phrase % LORE_GESTURES.length], B0 = LORE_GESTURES[(phrase + 1) % LORE_GESTURES.length];
    const sp = { neck: [0.14 * lv - 0.04, 0.06 * Math.sin(t * 2.1), 0.05 * lv], chest: [-0.06 * lv, 0, 0], forearmR: [-0.25 * lv, 0, 0] };
    foeLayer(f, sp, sp, 0, G.talk, acc);
    if (!["niche", "grindstone"].includes(G.pose)) foeLayer(f, A0, B0, ease(clamp((u - 0.7) / 0.3, 0, 1)), G.talk * 0.8, acc);
  }
  c.body.position.set(0, acc.by + 0.035 * Math.sin(t * 0.8 + G.w) - 0.25 * (1 - a), acc.bz + 0.02 * Math.sin(t * 0.53 + G.w));
}

// ---- reading card ----
function loreCard(P) {
  if (!LORE.card) {
    const d = document.createElement("div");
    d.style.cssText = "position:fixed;left:50%;top:50%;transform:translate(-50%,-52%);width:min(30em,82vw);padding:1.6em 1.9em 1.3em;background:#d9ccb0 linear-gradient(160deg,rgba(255,250,235,.35),rgba(120,95,60,.25));color:#2b241b;font:17px/1.55 Georgia,serif;box-shadow:0 10px 40px rgba(0,0,0,.7),inset 0 0 60px rgba(90,60,30,.35);border-radius:2px;z-index:31;white-space:pre-line;display:none";
    document.body.appendChild(d);
    LORE.card = d;
  }
  const d = LORE.card;
  if (!P) {
    d.style.display = "none";
    LORE.open = null;
    return;
  }
  d.innerHTML = "";
  const h = document.createElement("div");
  h.textContent = P.title;
  h.style.cssText = "font:italic 13px Georgia,serif;letter-spacing:.06em;color:#6a5a44;margin-bottom:.9em;text-transform:uppercase";
  const b = document.createElement("div");
  b.textContent = P.text;
  if (P.kind === "carved") b.style.cssText = "font:bold 19px Georgia,serif;letter-spacing:.12em;text-align:center";
  const f = document.createElement("div");
  f.textContent = "E  ·  close";
  f.style.cssText = "font:12px sans-serif;color:#6a5a44;text-align:right;margin-top:1.1em";
  d.append(h, b, f);
  d.style.display = "block";
  LORE.open = P;
  const S = loreState();
  if (!S.read.includes(P.id)) {
    S.read.push(P.id);
    saveProgress();
  }
  event("lore read " + P.id);
}

// ---- E ----
function loreDistTo(o) {
  return Math.hypot(player.x - o.X, player.z - zgz(o.Y)) + 2 * Math.max(0, Math.abs(player.y - zgy(o.Z)) - 0.6);
}
function loreNearest() {
  if (!ZONE.inside || !PROG.zone) return null;
  let best = null,
    bd = LORE_REACH;
  for (const P of LORE.pieces) {
    const r = P.kind === "carved" ? 3.6 : P.kind === "board" ? 2.4 : LORE_REACH;
    const d = loreDistTo(P) * (LORE_REACH / r);
    if (d < bd) (bd = d), (best = P);
  }
  for (const L of LORE.lamps) {
    const d = loreDistTo(L);
    if (d < bd) (bd = d), (best = L);
  }
  return best;
}
function lorePrompt() {
  if (LORE.open) return "E   ·   Close";
  const n = loreNearest();
  if (!n) return "";
  if (n.kind2 === "piece") return "E   ·   " + (n.kind === "portrait" ? "Look" : "Read");
  if (n.lit) return "";
  return planted ? "A crew lamp, long dark · bring your torch" : "E   ·   Light the lamp";
}
function loreInteract() {
  if (LORE.open) return loreCard(null), true;
  const n = loreNearest();
  if (!n) return false;
  if (n.kind2 === "piece") return loreCard(n), true;
  if (n.lit || planted) return false;
  loreLight(n, true);
  return true;
}
function loreLight(L, wake) {
  L.lit = true;
  L.glass.emissiveIntensity = 2.2;
  L.glow.material.opacity = 0.75;
  L.glow.material.color.set(0xffffff);
  const S = loreState();
  if (!S.lamps.includes(L.id)) {
    S.lamps.push(L.id);
    saveProgress();
  }
  if (!wake) return;
  sound(180, 0.5, "sine", 0.05, 140);
  if (typeof sfxNoise === "function") sfxNoise({ type: "lowpass", f0: 2400, f1: 600, dur: 0.5, gain: 0.08 });
  L.t = 0; // the ghost rises
  L.speaking = false;
  event("lore lamp " + L.id);
}
// Each frame: ghosts rise, speak and fade; lit lamps flicker; the card closes when you walk off.
function loreUpdate(dt) {
  if (!LORE.lamps.length || typeof PROG === "undefined" || !PROG.zone) return;
  if (LORE.open && (loreDistTo(LORE.open) > (LORE.open.kind === "carved" ? 5 : 3) || mode !== "play")) loreCard(null);
  for (const L of LORE.lamps) {
    if (L.lit) {
      const fl = 0.85 + 0.1 * Math.sin(clock * 9.3 + L.X) + 0.05 * Math.sin(clock * 23.1 + L.Y);
      L.glow.material.opacity = 0.7 * fl;
      L.glass.emissiveIntensity = 2.2 * fl;
    }
    else {
      // Unlit: a cold ember that flickers in the dark, and the voiced ones murmur when you come near.
      L.glow.material.opacity = 0.16 + 0.08 * Math.sin(clock * 3.1 + L.X) * Math.sin(clock * 1.7 + L.Y);
      if (L.line && dt > 0 && clock > (LORE.murmur || 0) && loreDistTo(L) < 7 && !voiceBusy()) {
        LORE.murmur = clock + 5 + Math.random() * 3;
        if (typeof sfxNoise === "function")
          for (let k = 0; k < 3; k++) sfxNoise({ type: "bandpass", f0: 900 + 500 * Math.random(), f1: 1400 + 600 * Math.random(), q: 4, dur: 0.35 + 0.3 * Math.random(), gain: 0.025, delay: k * 0.5 + Math.random() * 0.2, attack: 0.12 });
      }
    }
    if (L.t < 0) continue;
    L.t += dt;
    const R = LORE_GHOST;
    // Silent scenes hold a few seconds; a speaking ghost holds until its line ends.
    if (L.line && !L.speaking && L.t > R.rise * 0.6 && !L.said) {
      L.speaking = L.said = true;
      const f = L.ghostsBuilt[0],
        at = f ? f.rig.position.clone().add(new T.Vector3(0, 1.6, 0)) : null;
      voiceSay(L.line, at, () => {
        L.speaking = false;
        L.end = L.t;
        if (VOICE_LINES[L.line].knock) knockSignal(0.7, 0.4);
      });
    }
    let a;
    if (L.line) {
      if (L.speaking || L.end === undefined) a = Math.min(1, L.t / R.rise);
      else a = 1 - Math.min(1, (L.t - L.end - (VOICE_LINES[L.line].knock ? 3.4 : 0.6)) / R.fade);
    } else a = Math.min(1, L.t / R.rise, Math.max(0, (R.silent - L.t) / R.fade + 1));
    a = clamp(a, 0, 1);
    const flick = 0.85 + 0.15 * Math.sin(clock * 17 + L.X * 3) * Math.sin(clock * 5.3);
    for (const f of L.ghostsBuilt) {
      f.rig.visible = a > 0.001;
      if (!f.rig.visible) continue;
      f.skin.material.opacity = LORE_GHOST.alpha * a * flick;
      lorePoseGhost(f, L, a);
    }
    if (a <= 0 && L.t > R.rise) {
      L.t = -1;
      for (const f of L.ghostsBuilt) f.rig.visible = false;
    }
  }
}
// Leaving the zone or a restart: lamps keep their saved state, any ghost and line stop.
function loreReset() {
  if (!LORE.lamps.length) return;
  const S = loreState();
  for (const L of LORE.lamps) {
    L.t = -1;
    L.said = L.speaking = false;
    L.end = undefined;
    L.lit = S.lamps.includes(L.id);
    L.glass.emissiveIntensity = L.lit ? 2.2 : 0;
    L.glow.material.opacity = L.lit ? 0.75 : 0.16;
    L.glow.material.color.set(L.lit ? 0xffffff : 0xbfd4ff);
    for (const f of L.ghostsBuilt) f.rig.visible = false;
  }
  voiceStop();
  loreCard(null);
}

// ---- build, and hook into the zone's E prompt ----
LORE.pieces = LORE_PIECES.map(loreBuildPiece);
LORE.lamps = LORE_LAMPS.map(loreBuildLamp);
{
  const basePrompt = zonePrompt,
    baseInteract = zoneInteract,
    baseLoad = zoneLoadState;
  zonePrompt = function () {
    return lorePrompt() || basePrompt();
  };
  zoneInteract = function () {
    return loreInteract() || baseInteract();
  };
  zoneLoadState = function () {
    baseLoad();
    loreReset();
  };
}
