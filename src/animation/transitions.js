// Blend the outgoing upper-body pose briefly at action boundaries. Feet and weapon
// collision continue on their own clocks so a visual transition cannot delay a hit.
const transitions = new WeakMap();
function easeActionChange(actor, key, dt, cinematic) {
  const bones = [
    actor.body,
    actor.head,
    ...actor.arms.flatMap((a) => [a.upper, a.lower]),
    actor.weapon,
  ];
  let s = transitions.get(actor);
  if (!s) {
    s = {
      key,
      age: 1,
      previous: bones.map((b) => b.quaternion.clone()),
      from: bones.map((b) => b.quaternion.clone()),
    };
    transitions.set(actor, s);
  }
  if (s.key !== key) {
    s.key = key;
    s.age = 0;
    s.from.forEach((q, i) => q.copy(s.previous[i]));
  }
  s.age += dt;
  const duration = key === "rest" ? 0.17 : 0.075,
    weight = ease(s.age / duration);
  for (let i = 0; i < bones.length; i++) {
    const q = bones[i].quaternion;
    if (!cinematic && weight < 1)
      q.slerpQuaternions(s.from[i], q.clone(), weight);
    s.previous[i].copy(q);
  }
}
