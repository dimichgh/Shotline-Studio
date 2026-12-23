import { Vector3 as V, Quaternion } from "./three.js";
import { position, heading } from "./performance.js";
const { sin, cos, PI, min, max, hypot, sqrt } = Math,
  up = new V(0, 1, 0),
  down = new V(0, -1, 0);
const clamp = (x) => max(0, min(1, x));
const yaw = (o, t) => (heading(o, t) * PI) / 180;

// Travel is measured in unscaled rig meters. Turns also consume stride distance.
// Each anchor is sampled on the original timed polyline, independent of playback history.
export function stridePlan(o) {
  const points = [o.pos, ...o.path, o.end],
    segments = points.length - 1;
  const arc = [0],
    turn = (Math.abs(yaw(o, 1) - yaw(o, 0)) * 0.19) / segments;
  let lateral = 0;
  for (let i = 0; i < segments; i++) {
    const dx = (points[i + 1][0] - points[i][0]) / o.scale,
      dz = (points[i + 1][2] - points[i][2]) / o.scale;
    const angle = yaw(o, (i + 0.5) / segments);
    lateral += Math.abs(dx * cos(angle) - dz * sin(angle));
    arc.push(arc[i] + hypot(dx, dz) + turn);
  }
  const length = arc.at(-1),
    run = o.pose === "Run",
    side = lateral > length * 0.44;
  let steps =
    length < 1e-7
      ? 0
      : max(2, Math.ceil(length / (side ? 0.24 : run ? 0.66 : 0.49)));
  if (side && steps % 2) steps++;
  const phase = (t) => {
    let f = clamp(t) * segments,
      i = min(segments - 1, Math.floor(f));
    return length
      ? ((arc[i] + (arc[i + 1] - arc[i]) * (f - i)) * steps) / length
      : 0;
  };
  function time(q) {
    if (q <= 0) return 0;
    if (q >= steps) return 1;
    let d = (length * q) / steps,
      i = 1;
    while (arc[i] < d) i++;
    return (i - 1 + (d - arc[i - 1]) / (arc[i] - arc[i - 1])) / segments;
  }
  const a = position(o, time(1)),
    dir =
      (a[0] - o.pos[0]) * cos(yaw(o, 0)) - (a[2] - o.pos[2]) * sin(yaw(o, 0));
  return {
    steps,
    length,
    phase,
    time,
    first: dir < 0 ? -1 : 1,
    side,
    run,
    margin: run ? 0.025 : 0.09,
  };
}
export function gait(o, t) {
  // glide: carried over the ground without steps, as on skates; the legs move by jointKeys alone
  if (o.glide) {
    const at = position(o, t);
    o = { ...o, pos: at, end: at, path: [], yaw: heading(o, t), endYaw: undefined, turns: undefined, startAt: undefined, stopAt: undefined };
  }
  const p = stridePlan(o),
    explorer = o.type === "Explorer",
    hip = explorer ? 0.92 : 0.921,
    ankle = explorer ? 0.1125 : 0.074;
  const upper = explorer ? 0.44 : 0.45,
    lower = explorer ? 0.375 : 0.408,
    width = explorer ? 0.117 : 0.106;
  const q = p.phase(t),
    i = min(p.steps - 1, Math.floor(q)),
    k0 = i % 2 ? -p.first : p.first;
  const u = clamp((q - i - p.margin) / (1 - 2 * p.margin)),
    mix = u * u * (3 - 2 * u),
    angle = yaw(o, t);
  const origin = new V(...position(o, t)),
    feet = [];
  let bob = o.pose === "Crouch" ? -0.28 : 0;
  // Each swing crosses the support foot. On lateral moves, lead out then close.
  function anchor(k, j) {
    let at =
      j < 0
        ? 0
        : j >= p.steps - 1
          ? 1
          : p.time(j + (p.side ? (j % 2 ? 1 : 2) : 1.5));
    const rot = yaw(o, at);
    let point = new V(...position(o, at)).sub(origin).divideScalar(o.scale);
    point
      .add(new V(k * width, 0, 0).applyAxisAngle(up, rot))
      .applyAxisAngle(up, -angle);
    return { point, rot: rot - angle };
  }
  for (let k of [-1, 1]) {
    let swing = p.steps > 0 && k === k0,
      j = swing ? i : i - 1;
    const end = anchor(k, j),
      start = swing ? anchor(k, j - 2) : end;
    const target = start.point.clone().lerp(end.point, mix);
    const lift = swing
      ? Math.min(
          p.run ? 0.21 : 0.102,
          start.point.distanceTo(end.point) * 0.22,
        ) *
        sin(PI * u) ** 2
      : 0;
    target.y = ankle + lift;
    const x = k * width,
      reach = upper + lower - 0.002;
    bob = min(
      bob,
      target.y +
        sqrt(max(0, reach ** 2 - (target.x - x) ** 2 - target.z ** 2)) -
        hip,
    );
    feet.push({
      k,
      x,
      target,
      rot: start.rot + (end.rot - start.rot) * mix,
      planted: !swing || u === 0 || u === 1,
    });
  }
  const stride = feet[1].target.z - feet[0].target.z;
  return {
    feet,
    bob,
    hip,
    upper,
    lower,
    forward: explorer ? -1 : 1,
    arm: max(-0.78, min(0.78, stride * 0.83)),
  };
}

// Two-bone IK with a forward knee pole and a level, world-locked sole.
export function plant(g, limb, legOffset = 0, kneeOffset = 0) {
  const { leg, knee, foot, k } = limb,
    f = g.feet[k === 1 ? 1 : 0];
  const delta = f.target.clone().sub(new V(f.x, g.hip + g.bob, 0));
  const d = max(0.0001, delta.length()),
    axis = delta.clone().normalize();
  const along = (d * d + g.upper ** 2 - g.lower ** 2) / (2 * d);
  let pole = new V(0, 0, g.forward);
  pole.addScaledVector(axis, -axis.dot(pole)).normalize();
  const joint = axis
    .multiplyScalar(along)
    .addScaledVector(pole, sqrt(max(0, g.upper ** 2 - along ** 2)));
  const shin = new Quaternion().setFromUnitVectors(
    down,
    delta.sub(joint).normalize(),
  );
  leg.quaternion.setFromUnitVectors(down, joint.normalize());
  knee.quaternion.copy(leg.quaternion).invert().multiply(shin);
  foot.quaternion
    .copy(shin)
    .invert()
    .multiply(new Quaternion().setFromAxisAngle(up, f.rot));
  if (legOffset) leg.rotateX(legOffset);
  if (kneeOffset) knee.rotateX(kneeOffset);
}
