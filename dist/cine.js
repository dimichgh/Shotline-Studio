import { motion, torso, contacts } from "./actions.js";
import { gait } from "./gait.js";
import { Vector3 as V, PerspectiveCamera, Euler } from "./three.js";
import { position, heading, faceAt, leanAt } from "./performance.js";
import { bodies, glass, moves, stocks, framing } from "./catalog.js";
export { bodies, glass, moves, stocks, framing };
const { sin, cos, PI, min, max, abs } = Math,
  rad = PI / 180;
const v = (a) => new V(...a),
  up = new V(0, 1, 0),
  clamp = (x, a = 0, b = 1) => min(b, max(a, x)),
  smooth = (x) => x * x * (3 - 2 * x),
  mix = (a, b, t) => a + (b - a) * t;
const power = (x, p) => x ** p / (x ** p + (1 - x) ** p);
const sizes = {
  Actor: 1.81,
  Explorer: 1.86,
  Lander: 2.83,
  Crate: 1,
  Wall: 3,
  Rock: 0.98,
  Prop: 0.22,
};
const size = (o) => sizes[o.type] * o.scale;
export function validateCine(s) {
  if (s.takes !== undefined && !Array.isArray(s.takes))
    throw Error("Invalid takes");
  let c = s.cine;
  if (c === undefined) return;
  function ok(b, k) {
    if (!b) throw Error("Invalid cinematography field: " + k);
  }
  function range(n, a, b, k) {
    ok(Number.isFinite(n) && n >= a && n <= b, k);
  }
  function vector(a) {
    ok(
      Array.isArray(a) &&
        a.length === 3 &&
        a.every((x) => Number.isFinite(x) && abs(x) <= 10000),
      "XYZ",
    );
  }
  ok(c && typeof c === "object" && !Array.isArray(c), "cine");
  for (let [key, list] of Object.entries({
    body: bodies,
    glass,
    stock: stocks,
    framing,
    focusMode: { Manual: 1, Eye: 1, Subject: 1 },
    rig: { Tripod: 1, Handheld: 1, Shoulder: 1, Steadicam: 1, Gimbal: 1 },
  }))
    if (c[key] != null) ok(Object.hasOwn(list, c[key]), key);
  for (let [k, [lo, hi]] of Object.entries({
    shutter: [0, 360],
    iso: [25, 25600],
    ev: [-6, 6],
    stabilize: [0, 1],
    seed: [0, 65535],
    x: [0, 1],
    y: [0, 1],
    headroom: [0, 0.4],
    diffusion: [0, 1],
    grain: [0, 1],
    bloom: [0, 1],
    readout: [0, 1],
    fringe: [0, 2],
    halation: [0, 1],
    flare: [0, 2],
    squeeze: [1, 2.5],
    breathing: [0, 0.5],
    motionSamples: [1, 12],
    temperature: [1800, 12000],
    lead: [-0.5, 0.5],
    freeze: [0, 1],
  }))
    if (c[k] != null) range(c[k], lo, hi, k);
  if (c.subject != null)
    ok(Number.isInteger(c.subject) && s.items[c.subject], "subject");
  for (let a of ["keys", "moves"])
    ok(Array.isArray(c[a] ?? []) && (c[a] || []).length <= 200, a);
  let last = -1;
  for (let k of c.keys || []) {
    range(k.at, 0, 1, "key time");
    ok(k.at > last, "key order");
    last = k.at;
    vector(k.pos);
    vector(k.aim);
    for (let a of ["in", "out", "aimIn", "aimOut"]) if (k[a]) vector(k[a]);
    for (let [n, lo, hi] of [
      ["lens", 2, 1200],
      ["roll", -3600, 3600],
      ["focus", 0.05, 10000],
    ])
      if (k[n] != null) range(k[n], lo, hi, n);
  }
  for (let m of c.moves || []) {
    ok(Object.hasOwn(moves, m.name), "move");
    range(m.start ?? 0, 0, 1, "start");
    range(m.end ?? 1, 0, 1, "end");
    ok((m.end ?? 1) > (m.start ?? 0), "move interval");
    if (m.amount != null) range(m.amount, -3600, 3600, "amount");
    ok(
      !m.ease || ["Smooth", "Linear", "In", "Out"].includes(m.ease),
      "move ease",
    );
  }
}
export function opticsFor(s, sensor, aspect) {
  let c = s.cine || {},
    body = bodies[c.body] || {
      width: sensor,
      height: sensor / aspect,
      latitude: 14,
      grain: 0,
      saturation: 1,
      warmth: 0,
      readout: 0,
      mode: 0,
    },
    lens = glass[c.glass] || {},
    squeeze = c.squeeze ?? lens.squeeze ?? 1;
  // Horizontal gate fit, cropped vertically where possible. Portrait delivery crops the sides.
  let gate = min(body.width * squeeze, body.height * aspect);
  return {
    body,
    lens,
    gate,
    squeeze,
    dist: clamp(s.dist + (lens.dist || 0), -0.8, 0.85),
  };
}
export function applyLook(s, patch) {
  let c = (s.cine ??= {});
  if (patch.glass && patch.glass !== c.glass && glass[patch.glass])
    s.lens = s.endLens = glass[patch.glass].mm;
  Object.assign(c, patch);
  for (let k of Object.keys(c)) if (c[k] === null) delete c[k];
  validateCine(s);
}
export function compose(s, p, name, index = 0, opts = {}) {
  let f = framing[name],
    o = s.items[index];
  if (!o || !f) throw Error("Select a subject and a framing preset.");
  let c = (s.cine ??= {}),
    aspect =
      typeof p.aspect === "string"
        ? p.aspect.split(":").reduce((a, b) => a / b)
        : p.aspect,
    { gate } = opticsFor(s, p.sensor, aspect);
  let h = size(o),
    mid = v(o.pos).addScaledVector(up, h * f.center),
    span = h * f.span;
  if (name === "Two-shot" || name === "Group master") {
    let cast = [o, ...s.items.filter((a) => a !== o)].slice(
      0,
      name === "Two-shot" ? 2 : Infinity,
    );
    if (cast.length < 2) throw Error("Add a second subject.");
    let points = cast.map((a) =>
      v(a.pos).addScaledVector(up, size(a) * f.center),
    );
    mid = points
      .reduce((a, b) => a.add(b), new V())
      .multiplyScalar(1 / points.length);
    span = max(
      span,
      ...points.map(
        (pt, j) =>
          size(cast[j]) * 1.25 + (2 * pt.distanceTo(mid)) / min(aspect, 1.6),
      ),
    );
  }
  let yaw = (o.yaw + (o.type === "Explorer" ? 180 : 0) + (f.yaw || 0)) * rad,
    e = f.elevation * rad,
    d = max(0.25, (span * s.lens * aspect) / gate);
  if (f.elevation < 0 && d * Math.sin(e) + mid.y < 0.075)
    e = -Math.asin(clamp((mid.y - 0.075) / d));
  let cam = mid
    .clone()
    .addScaledVector(new V(sin(yaw) * cos(e), sin(e), cos(yaw) * cos(e)), d);
  let eyePoint = eye(o, 0),
    head = opts.headroom;
  Object.assign(s, {
    from: cam.toArray(),
    to: cam.toArray(),
    aim: mid.toArray(),
    endAim: mid.toArray(),
    roll: f.roll,
    focus: d,
    endFocus: d,
    endLens: s.lens,
    follow: index,
  });
  delete c.headroom;
  Object.assign(c, {
    subject: index,
    framing: name,
    x: opts.x ?? f.x,
    y: opts.y ?? (head != null ? clamp(head + (1 - f.center) / f.span) : f.y),
    focusMode: ["Actor", "Explorer"].includes(o.type) ? "Eye" : "Subject",
    keys: [],
  });
  if (head != null) c.headroom = head;
  if (c.focusMode === "Eye")
    s.focus = s.endFocus = max(
      0.1,
      eyePoint.sub(cam).dot(mid.sub(cam).normalize()),
    );
  validateCine(s);
  return s;
}
function eye(o, t, duration = 0) {
  if (o.type === "Actor") {
    let f = faceAt(o, t),
      yaw = heading(o, t) * rad,
      bob = o.action ? 0 : gait(o, t).bob;
    let pt = new V(0, 0.005, 0.094)
      .applyEuler(new Euler(f.nod * 0.43, f.turn * 0.78, f.tilt * 0.42))
      .add(new V(0, 1.637 + bob, 0.014));
    if (o.action) {
      const { rotation, shift } = torso(motion(o, t));
      pt.applyQuaternion(rotation).add(shift);
    }
    const lean = leanAt(o, t);
    return pt
      .applyEuler(new Euler(lean.pitch * rad, yaw, lean.side * rad, "YXZ"))
      .multiplyScalar(o.scale)
      .add(v(position(o, t)));
  }
  let y =
    o.type === "Actor"
      ? 1.642 - (o.pose === "Crouch" ? 0.28 : 0)
      : o.type === "Explorer"
        ? 1.63 + gait(o, t).bob
        : sizes[o.type] * 0.5;
  let a = heading(o, t) * rad,
    r = o.type === "Actor" ? 0.105 : o.type === "Explorer" ? -0.17 : 0;
  return v(position(o, t)).addScaledVector(
    new V(sin(a) * r, y, cos(a) * r),
    o.scale,
  );
}
function curve(a, b, c, d, u) {
  let z = 1 - u;
  return a
    .clone()
    .multiplyScalar(z * z * z)
    .addScaledVector(b, 3 * z * z * u)
    .addScaledVector(c, 3 * z * u * u)
    .addScaledVector(d, u * u * u);
}
function keysAt(s, t) {
  const c = s.cine || {},
    keys = [...(c.keys || [])];
  if (!keys.length || keys[0].at > 0)
    keys.unshift({
      at: 0,
      pos: s.from,
      aim: s.aim,
      lens: s.lens,
      focus: s.focus,
      roll: s.roll,
    });
  if (keys.at(-1).at < 1)
    keys.push({
      at: 1,
      pos: s.to,
      aim: s.endAim,
      lens: s.endLens,
      focus: s.endFocus,
      roll: s.roll,
    });
  let j = keys.findIndex((k) => k.at >= t);
  j = max(1, j < 0 ? keys.length - 1 : j);
  let a = keys[j - 1],
    b = keys[j],
    prev = keys[j - 2] || a,
    next = keys[j + 1] || b,
    u = (t - a.at) / (b.at - a.at);
  function bez(k, cin, cout) {
    let x = v(a[k]),
      y = v(b[k]);
    let h1 = a[cout]
      ? v(a[cout])
      : x
          .clone()
          .addScaledVector(
            y.clone().sub(v(prev[k])),
            (b.at - a.at) / (3 * (b.at - prev.at)),
          );
    let h2 = b[cin]
      ? v(b[cin])
      : y
          .clone()
          .addScaledVector(
            x.clone().sub(v(next[k])),
            (b.at - a.at) / (3 * (next.at - a.at)),
          );
    return curve(x, h1, h2, y, u);
  }
  let scalar = (k, lo, hi) =>
    mix(a[k] ?? mix(lo, hi, a.at), b[k] ?? mix(lo, hi, b.at), u);
  return {
    pos: bez("pos", "in", "out"),
    aim: bez("aim", "aimIn", "aimOut"),
    lens: scalar("lens", s.lens, s.endLens),
    focus: scalar("focus", s.focus, s.endFocus),
    roll: scalar("roll", s.roll, s.roll),
  };
}
export function sceneTime(s, t) {
  let c = s.cine || {};
  if (c.freeze != null) return c.freeze;
  let bullet = c.moves?.find((m) => moves[m.name].kind === "bullet");
  if (!bullet) return t;
  let a = bullet.start ?? 0,
    b = bullet.end ?? 1;
  return t - clamp(t - a, 0, b - a);
}
export function sample(s, t, aspect, sensor) {
  t = clamp(t);
  let c = s.cine || {},
    q =
      s.ease === "Hold" ||
      c.moves?.some(
        (m) => m.name === "Locked" && t >= (m.start ?? 0) && t <= (m.end ?? 1),
      )
        ? 0
        : s.ease === "Smooth" && !c.keys?.length
          ? smooth(t)
          : t;
  let { pos, aim, lens, focus, roll } = keysAt(s, q),
    fmt = opticsFor(s, sensor, aspect);
  let st = sceneTime(s, t),
    o = s.items[c.subject ?? s.follow ?? 0],
    follow = s.items[s.follow];
  if (follow) {
    let delta = v(position(follow, st)).sub(v(follow.pos));
    pos.add(delta);
    aim.add(delta);
  }
  let sec = t * s.duration,
    seed = c.seed ?? 17,
    shake = 0,
    manual = false;
  for (let m of c.moves || []) {
    let begin = m.start ?? 0,
      end = m.end ?? 1;
    if (t < begin) continue;
    let r = clamp((t - begin) / (end - begin)),
      u =
        m.ease === "Linear"
          ? r
          : m.ease === "In"
            ? r * r
            : m.ease === "Out"
              ? 1 - (1 - r) ** 2
              : smooth(r);
    let def = moves[m.name],
      k = def.kind,
      a = m.amount ?? def.amount,
      z = a * u;
    let dir = aim.clone().sub(pos),
      dist = max(0.001, dir.length());
    dir.normalize();
    let right = dir.clone().cross(up).normalize(),
      offset = pos.clone().sub(aim);
    const orbit = (degrees) =>
      pos.copy(aim).add(offset.clone().applyAxisAngle(up, degrees * rad));
    const shift = (axis, n) => {
      pos.addScaledVector(axis, n);
      aim.addScaledVector(axis, n);
    };
    const push = (d) => pos.addScaledVector(dir, min(d, dist * 0.85));
    switch (k) {
      case "lock":
        break;
      case "dolly":
        push(z);
        break;
      case "creep":
        push(a * r ** 2);
        break;
      case "crash":
        push(a * power(r, 6));
        break;
      case "truck":
        shift(right, z);
        break;
      case "slide":
        pos.addScaledVector(right, z);
        break;
      case "lift":
        shift(up, z);
        break;
      case "crane":
        if (a < 0) {
          pos.y += -a * (1 - u);
          pos.addScaledVector(dir, a * (1 - u) * 0.33);
        } else {
          pos.y += z;
          pos.addScaledVector(dir, -abs(z) * 0.33);
        }
        break;
      case "jib":
        pos.addScaledVector(right, z);
        pos.y += abs(a) * 0.62 * sin((u * PI) / 2);
        break;
      case "pan":
      case "whip":
        aim
          .copy(pos)
          .addScaledVector(
            dir.applyAxisAngle(up, -a * rad * (k === "whip" ? power(r, 8) : u)),
            dist,
          );
        break;
      case "tilt":
        aim.copy(pos).addScaledVector(dir.applyAxisAngle(right, z * rad), dist);
        break;
      case "roll":
        roll += z;
        break;
      case "zoom":
      case "snap":
        lens *= mix(1, a, k === "snap" ? power(r, 7) : u);
        break;
      case "vertigo": {
        let factor = max(0.1, 1 - z);
        pos.copy(aim).addScaledVector(offset, factor);
        lens *= factor;
        focus = dist * factor;
        manual = true;
        break;
      }
      case "orbit":
      case "bullet":
        orbit(z);
        break;
      case "spiral":
        orbit(z);
        pos.lerp(aim, Math.sign(a) * u * 0.49);
        break;
      case "riseOrbit":
      case "drone":
      case "heli":
        orbit(z);
        pos.y +=
          k === "riseOrbit" ? u * 2 : k === "drone" ? 4 * sin(PI * u) : u * 3;
        if (k === "heli") {
          roll += sin(u * PI) * 13;
          shake += 0.33;
        }
        break;
      case "ascent":
        pos.y += z;
        pos.addScaledVector(dir, -z * 0.4);
        break;
      case "dive":
        pos.y += a * (1 - u);
        pos.addScaledVector(dir, -a * (1 - u) * 0.53);
        break;
      case "fpv":
      case "flyby":
        shift(dir, z);
        shift(right, Math.sin(PI * u) * a * 0.38);
        roll += sin(PI * 2 * u) * 19;
        pos.y += 0.28 * sin(u * PI * 2);
        if (k === "flyby") shift(right, z);
        break;
      case "cable":
        shift(right, z);
        shift(up, -abs(a) * 0.12 * sin(u * PI));
        break;
      case "robot":
        orbit(z);
        pos.y += 0.6 * sin(u * PI * 2);
        pos.lerp(aim, 0.48 * sin(u * PI));
        roll += 24 * sin(u * PI);
        break;
      case "bolt":
        push(a * power(r, 4));
        pos.y += sin(PI * u) * 0.25;
        roll += sin(PI * u) * -19;
        break;
      case "pov":
      case "chest":
      case "side":
      case "lead":
      case "rear": {
        if (!o) break;
        let front =
            heading(o, st) * rad +
            (o.type === "Explorer" ? PI : 0),
          forward = new V(sin(front), 0, cos(front)),
          center = eye(o, st, s.duration);
        if (k === "pov") {
          manual = true;
          focus = max(2, focus);
          pos.copy(center).addScaledVector(forward, 0.2);
          aim.copy(pos).addScaledVector(forward, 4);
          shake += a * 0.58;
        } else {
          aim.copy(center);
          if (k !== "chest") aim.y -= 0.35 * o.scale;
          pos
            .copy(aim)
            .addScaledVector(
              k === "side" ? forward.clone().cross(up) : forward,
              k === "rear" ? -a : a,
            );
          if (k === "chest") {
            pos.y -= 0.14;
            roll += 2 * sin(sec * 4);
          }
        }
        break;
      }
      case "noise":
        shake += a * (t <= end ? 1 : 0);
        break;
      case "steady":
      case "gimbal":
        shift(dir, z);
        shake += k === "steady" ? 0.22 : 0.085;
        break;
      case "breathe":
        pos.y += 0.012 * a * sin(PI * 2 * r);
        push(0.022 * a * sin(PI * r));
        break;
      case "pendulum":
        orbit(a * sin(2 * PI * u));
        break;
      case "eight":
        pos.addScaledVector(right, a * sin(2 * PI * u));
        pos.y += a * 0.42 * sin(4 * PI * u);
        break;
      case "elevator":
        pos.y += z;
        aim.y += z * 0.55;
        break;
      case "under":
        push(z);
        pos.y -= 0.85 * sin(PI * u);
        break;
      case "rack":
        focus = mix(focus, a, u);
        manual = true;
        break;
      case "spin":
        roll += z;
        push(0.4 * dist * u);
        break;
    }
  }
  shake += {
    Tripod: 0,
    Handheld: 1,
    Shoulder: 0.68,
    Steadicam: 0.22,
    Gimbal: 0.08,
  }[c.rig || "Tripod"];
  shake *= 1 - (c.stabilize ?? 0);
  const noise = (k) =>
    sin(sec * 3.13 + k + seed) * 0.52 +
    sin(sec * 8.42 + k * 7 + seed) * 0.31 +
    sin(sec * 25.5 + 2 * k + seed) * 0.17;
  pos.x += shake * 0.028 * noise(1);
  pos.y += shake * 0.04 * noise(2);
  aim.x += shake * 0.034 * noise(3);
  aim.y += shake * 0.036 * noise(4);
  roll += shake * 1.44 * noise(5);
  if (!manual && o && ["Eye", "Subject"].includes(c.focusMode)) {
    let target =
      c.focusMode === "Eye"
        ? eye(o, st, s.duration)
        : v(position(o, st)).addScaledVector(up, size(o) * 0.5);
    focus = max(0.05, target.sub(pos).dot(aim.clone().sub(pos).normalize()));
  }
  let focal =
    clamp(lens, 2, 1200) *
    (1 + (c.breathing ?? fmt.lens.breathing ?? 0) / max(0.5, focus));
  return {
    ...fmt,
    pos: pos.toArray(),
    aim: aim.toArray(),
    roll,
    focus,
    focal,
    lens,
    st,
    x: clamp((c.x ?? 0.5) + (c.lead ?? 0), 0, 1),
    y: c.y ?? 0.5,
  };
}
export function updateCamera(cam, s, t, aspect, sensor) {
  let a = sample(s, t, aspect, sensor);
  cam.position.fromArray(a.pos);
  cam.lookAt(...a.aim);
  cam.rotateZ(a.roll * rad);
  cam.aspect = aspect;
  cam.fov = (2 * Math.atan(a.gate / (2 * aspect * a.focal))) / rad;
  cam.updateProjectionMatrix();
  cam.projectionMatrix.elements[8] = 1 - 2 * a.x;
  cam.projectionMatrix.elements[9] = 2 * a.y - 1;
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  cam.updateMatrixWorld();
  return a;
}
export function cameraData(s, t, p, w, h) {
  let cam = new PerspectiveCamera(45, 1, 0.035, 500),
    a = updateCamera(cam, s, t, w / h, p.sensor),
    f = (w * a.focal) / a.gate;
  const subjects = s.items.map((o, id) => {
    let feet = v(position(o, a.st)),
      top = feet.clone().addScaledVector(up, size(o)),
      eyes = eye(o, a.st, s.duration);
    let screen = (pt) => {
      let [x, y, z] = pt.project(cam).toArray();
      if (![x, y, z].every(Number.isFinite)) return [-1, -1, -2];
      let u = x / 2,
        b = -y / 2,
        k = a.dist,
        m = 1 + max(0, k) * 0.5;
      for (let i = 0; i < 9; i++) {
        let scale = m / max(0.2, 1 + k * (u * u + b * b));
        u = x * 0.5 * scale;
        b = -y * 0.5 * scale;
      }
      return [0.5 + u, 0.5 + b, z];
    };
    return {
      id,
      eyeDepth: -eyes.clone().applyMatrix4(cam.matrixWorldInverse).z,
      top: screen(top),
      base: screen(feet),
      eye: screen(eyes),
      position: position(o, a.st),
      ...(o.action
        ? { action: o.action.kind, performance: motion(o, a.st) }
        : {}),
    };
  });
  return {
    t,
    sceneTime: a.st,
    position: a.pos,
    aim: a.aim,
    roll: a.roll,
    focus: a.focus,
    mm: a.focal,
    gate: a.gate,
    squeeze: a.squeeze,
    distortion: a.dist,
    overscan: 1 + max(0, a.dist) * 0.5,
    fov: (2 * Math.atan((0.5 * w) / f)) / rad,
    shutter: s.cine?.shutter ?? 0,
    exposureSeconds: (s.cine?.shutter ?? 0) / 360 / p.fps,
    K: [f, 0, w * a.x, 0, f, h * a.y, 0, 0, 1],
    view: cam.matrixWorldInverse.toArray(),
    world: cam.matrixWorld.toArray(),
    projection: cam.projectionMatrix.toArray(),
    subjects,
  };
}
export function report(p) {
  let aspect = p.aspect.split(":").reduce((a, b) => a / b),
    previous;
  return p.shots.map((s, index) => {
    let warnings = [],
      peakSpeed = 0,
      peakTurn = 0,
      prev,
      first,
      last,
      seen = new Set(),
      target = s.cine?.subject ?? s.follow ?? 0;
    function warn(code, t, detail) {
      if (!seen.has(code)) {
        warnings.push({ code, seconds: +(t * s.duration).toFixed(3), detail });
        seen.add(code);
      }
    }
    let count = Math.max(12, Math.min(360, Math.ceil(s.duration * p.fps)));
    for (let j = 0; j <= count; j++) {
      let t = j / count,
        d = cameraData(s, t, p, aspect * 1000, 1000),
        pt = v(d.position),
        dir = v(d.aim).sub(pt).normalize();
      let eye = d.subjects[target]?.eye;
      if (eye && s.items[target].type === "Actor") {
        let dz = d.subjects[target].eyeDepth,
          diameter =
            (d.mm * d.mm * abs(dz - d.focus)) /
            (s.stop * max(0.01, dz) * max(1, d.focus * 1000 - d.mm));
        if (dz > 0.05 && diameter > d.gate / 550)
          warn("focus", t, "Eye blur exceeds 1/550 of the image width");
      }
      if (
        eye &&
        (eye[0] < 0.05 ||
          eye[0] > 0.95 ||
          eye[1] < 0.05 ||
          eye[1] > 0.95 ||
          abs(eye[2]) > 1)
      )
        warn("eye-safe", t, "Subject eye anchor outside 90% safe area");
      if (pt.y < 0.05) warn("floor", t, "Camera below ground or within 5 cm");
      if (pt.distanceTo(v(d.aim)) < 0.02)
        warn("aim", t, "Aim coincides with camera");
      for (let a of d.subjects) {
        let o = s.items[a.id],
          base = v(a.position),
          height = size(o),
          radius =
            {
              Actor: 0.25,
              Explorer: 0.31,
              Rock: 0.8,
              Crate: 0.6,
              Lander: 2.2,
              Wall: 1.25,
              Prop: 0.12,
            }[o.type] * o.scale;
        if (
          pt.y > base.y &&
          pt.y < base.y + height &&
          Math.hypot(pt.x - base.x, pt.z - base.z) < radius
        )
          warn(
            "intersection",
            t,
            "Camera enters approximate bounds of object " + a.id,
          );
        if (a.id !== target && eye) {
          let center = base.addScaledVector(up, height * 0.5),
            relative = center.clone().sub(pt),
            along = relative.dot(dir);
          if (
            along > 0 &&
            along < pt.distanceTo(v(d.aim)) &&
            relative.addScaledVector(dir, -along).length() < radius
          )
            warn(
              "occlusion",
              t,
              "Object " + a.id + " may obstruct the sightline",
            );
        }
      }
      if (prev) {
        let dt = s.duration / count;
        peakSpeed = max(peakSpeed, pt.distanceTo(prev.pt) / dt);
        peakTurn = max(peakTurn, dir.angleTo(prev.dir) / rad / dt);
        if (peakTurn > 180) warn("fast-pan", t, "Angular speed exceeds 180°/s");
      }
      first ??= { pt, dir, d };
      last = prev = { pt, dir, d };
    }
    if (previous) {
      let a = previous.d.subjects[target],
        b = first.d.subjects[target];
      if (
        a &&
        b &&
        previous.dir.angleTo(first.dir) < 30 * rad &&
        abs(a.base[1] - a.top[1] - (b.base[1] - b.top[1])) < 0.12
      )
        warn("jump-cut", 0, "Small angle and subject-size change at cut");
      const side = (o) => {
        let [a, b] = o.d.subjects.map((s) => s.position);
        return b
          ? (b[0] - a[0]) * (o.pt.z - a[2]) - (b[2] - a[2]) * (o.pt.x - a[0])
          : 0;
      };
      if (side(previous) * side(first) < 0)
        warn("axis", 0, "Camera crosses the first pair’s action axis");
      if (a && b && abs(a.eye[0] - b.eye[0]) > 0.45)
        warn("eye-trace", 0, "Large eye-position jump across cut");
    }
    previous = last;
    return {
      index,
      name: s.name,
      peakMetersPerSecond: peakSpeed,
      peakDegreesPerSecond: peakTurn,
      warnings,
    };
  });
}

export const cameraFields = [
  "from",
  "to",
  "aim",
  "endAim",
  "lens",
  "endLens",
  "focus",
  "endFocus",
  "roll",
  "dist",
  "vig",
  "stop",
  "ease",
  "follow",
  "cine",
];
export function snapshot(s) {
  return structuredClone(
    Object.fromEntries(
      cameraFields.filter((k) => s[k] != null).map((k) => [k, s[k]]),
    ),
  );
}
export function restore(s, data) {
  for (let k of cameraFields) {
    if (k in data) s[k] = structuredClone(data[k]);
    else delete s[k];
  }
}
export function take(s, name, action = "Save") {
  if (!name || typeof name !== "string" || name.length > 80)
    throw Error("Give the take a name (1–80 characters).");
  let list = (s.takes ??= []),
    n = list.findIndex((a) => a.name === name);
  if (action === "Save") {
    let a = { name, camera: snapshot(s) };
    if (n < 0) list.push(a);
    else list[n] = a;
  } else {
    if (n < 0) throw Error("Unknown take");
    if (action === "Restore") restore(s, list[n].camera);
    else if (action === "Delete") list.splice(n, 1);
    else throw Error("Unknown take action");
  }
}
export function brief(s, p) {
  const c = s.cine || {},
    descriptors = [
      c.framing,
      c.body,
      c.glass || s.lens + " mm",
      c.stock,
      c.rig,
      c.shutter ? c.shutter + " degree shutter" : null,
    ].filter(Boolean);
  let beats = (c.moves || []).map((m) => ({
    startSec: (m.start ?? 0) * s.duration,
    endSec: (m.end ?? 1) * s.duration,
    move: m.name,
    amount: m.amount ?? moves[m.name].amount,
  }));
  return {
    name: s.name,
    seconds: s.duration,
    fps: p.fps,
    aspect: p.aspect,
    beats,
    actions: s.items.flatMap((o, id) =>
      o.action ? [{ id, ...o.action, events: contacts(o.action) }] : [],
    ),
    prompt: [
      s.prompt,
      s.items
        .map((o, id) =>
          o.action ? "Actor " + id + " performs " + o.action.kind : "",
        )
        .filter(Boolean)
        .join(", "),
      descriptors.join(", "),
      beats
        .map(
          (b) =>
            b.startSec.toFixed(2) + "–" + b.endSec.toFixed(2) + "s " + b.move,
        )
        .join(", "),
      c.focusMode && c.focusMode !== "Manual"
        ? c.focusMode + " focus on subject " + (c.subject ?? 0)
        : "Focus " + s.focus + " m to " + s.endFocus + " m",
      s.light + " light",
    ]
      .filter(Boolean)
      .join(". "),
    continuity: s.items.map((o, id) => ({
      id,
      type: o.type,
      first: position(o, sceneTime(s, 0)),
      last: position(o, sceneTime(s, 1)),
      identity: o.name || o.type + " " + id,
    })),
  };
}

export function direct(s, p, options) {
  let {
    framing: name,
    actor = 0,
    moves: sequence,
    keys,
    headroom,
    keepFov,
    ...patch
  } = options;
  let aspect = p.aspect.split(":").reduce((a, b) => a / b),
    oldGate = opticsFor(s, p.sensor, aspect).gate,
    oldLens = s.lens,
    oldEnd = s.endLens;
  for (let k of ["lens", "stop", "endLens", "roll", "focus", "endFocus"])
    if (patch[k] != null) {
      s[k] = patch[k];
      delete patch[k];
    }
  if (options.lens != null && options.endLens == null) s.endLens = s.lens;
  if (options.focus != null && options.endFocus == null) s.endFocus = s.focus;
  applyLook(s, patch);
  if (options.lens != null) {
    s.lens = options.lens;
    s.endLens = options.endLens ?? s.lens;
  }
  if (keepFov) {
    let factor = opticsFor(s, p.sensor, aspect).gate / oldGate;
    s.lens = oldLens * factor;
    s.endLens = oldEnd * factor;
    for (let key of s.cine.keys || []) if (key.lens != null) key.lens *= factor;
  }
  if (name) {
    compose(s, p, name, actor, { x: patch.x, y: patch.y, headroom });
    if (patch.focusMode) s.cine.focusMode = patch.focusMode;
    if (options.focus != null) {
      s.focus = options.focus;
      s.endFocus = options.endFocus ?? options.focus;
    }
    if (options.roll != null) s.roll = options.roll;
  } else if (options.actor != null) s.cine.subject = actor;
  if (sequence) {
    if (
      sequence.some(
        (m) =>
          m.duration != null &&
          (!Number.isFinite(m.duration) || m.duration <= 0),
      )
    )
      throw Error("Use positive motion weights");

    let sum = sequence.reduce((a, m) => a + (m.duration ?? 1), 0),
      at = 0;
    s.cine.moves = sequence.map((m) => {
      let a = at;
      at += (m.duration ?? 1) / sum;
      return {
        name: m.name,
        amount: m.amount,
        ease: m.ease,
        start: m.start != null ? m.start / s.duration : a,
        end: m.end != null ? m.end / s.duration : min(1, at),
      };
    });
  }
  if (keys) s.cine.keys = keys;
  validateCine(s);
  return s;
}

// Fit a three-quarter view to sampled action bounds, including a thrown ball
// and the deployed canopy. Keep fast or high subjects on a tracking rig.
export function frameAction(s, p, index) {
  const o = s.items[index];
  if (!o?.action) throw Error("Select an actor with a body action");
  const kind = o.action.kind,
    tracking = kind === "Sprint" || kind === "Parachute";
  const theta = o.yaw * rad,
    pts = [];
  const world = (a) =>
    v(a).multiplyScalar(o.scale).applyAxisAngle(up, theta).add(v(o.pos));
  for (let n = 0; n <= 80; n++) {
    const m = motion(o, n / 80),
      base = tracking ? new V() : v(m.root);
    const include = (xyz) => pts.push(world(v(xyz).add(base).toArray()));
    const { rotation, shift } = torso(m);
    include(new V(0, 1.84, 0).applyQuaternion(rotation).add(shift).toArray());
    for (const l of m.limbs) {
      include(l.foot);
      include(l.hand);
    }
    if (m.ball) include(m.ball);
    if (kind === "Parachute")
      for (const k of [-1, 1]) include([k * 2.46, 4.7, 0]);
    if (kind === "Jump rope") include([0, 2.36, 0]);
  }
  const [w, h] = p.aspect.split(":").map(Number),
    angle = theta - (kind === "Bar hang" || kind === "Jump rope" ? 0.48 : 1.26);
  const back = new V(sin(angle), 0.135, cos(angle)).normalize(),
    right = up.clone().cross(back).normalize(),
    vertical = back.clone().cross(right);
  const mid = new V();
  for (const axis of [right, vertical, back]) {
    const projections = pts.map((pt) => pt.dot(axis));
    mid.addScaledVector(axis, (min(...projections) + max(...projections)) / 2);
  }
  let distance = 1.5;
  for (const point of pts) {
    const offset = point.clone().sub(mid);
    distance = max(
      distance,
      offset.dot(back) +
        2.22 *
          max(
            abs(offset.dot(right)) + 0.22 * o.scale,
            ((abs(offset.dot(vertical)) + 0.2 * o.scale) * w) / h,
          ),
    );
  }
  if (!s.takes?.some((a) => a.name === "Before action framing"))
    take(s, "Before action framing");
  delete s.cine;
  if (tracking) s.follow = index;
  else delete s.follow;
  s.from = mid.clone().addScaledVector(back, distance).toArray();
  s.to = [...s.from];
  s.aim = mid.toArray();
  s.endAim = [...s.aim];
  s.lens = s.endLens = p.sensor;
  s.focus = s.endFocus = min(500, distance);
  s.stop = 11;
  s.roll = 0;
  s.dist = 0;
}
