/* A character's joint frame before its model loads: the rig root, body, head, arms (upper, lower,
   hand), legs (thigh, shin, and the officer's ankle) and an empty weapon mount in the right hand.
   It has no meshes and stays hidden; bindRiggedModel (officer-model.js) rebuilds the joints from
   the Rodin model's skeleton and shows the rig, so only the real model is ever on screen. */
function figure(isKeeper = false) {
  const rig = group(scene),
    body = group(rig),
    head = group(body, 0, 1.62, 0),
    arms = [],
    legs = [];
  rig.visible = false;
  for (const s of [-1, 1]) {
    const upper = group(body, s * 0.345, 1.5, 0),
      lower = group(upper, 0, -0.325, 0),
      hand = group(lower, 0, -0.287, 0.015);
    arms.push({ upper, lower, hand, s });
    const thigh = group(body, s * 0.159, 0.87, 0),
      shin = group(thigh, 0, -0.405, 0),
      leg = { thigh, shin, s };
    if (!isKeeper) leg.ankle = group(shin, 0, -0.355, 0);
    legs.push(leg);
  }
  const weapon = group(arms[1].hand, 0, -0.068, 0);
  if (!isKeeper) weapon.rotation.x = -0.87;
  if (isKeeper) rig.scale.setScalar(1.14);
  return { rig, body, head, arms, legs, weapon };
}
const knight = figure(),
  iven = figure(true);
