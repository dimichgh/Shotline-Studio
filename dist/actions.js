// All public distances are meters and times are seconds. Local vectors are in rig units.
import { Vector3 as V, Quaternion, Euler } from "./three.js";
const { PI, sin, cos, sqrt, exp, min, max, ceil, abs } = Math,
  G = 9.81;
const clamp = (x) => max(0, min(1, x)),
  smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x)),
  pulse = (x, w) => exp(-((x / w) ** 2));
export const actions = {
  "Stairs up": { steps: 8, rise: 0.17, tread: 0.3, period: 0.48 },
  "Stairs down": { steps: 8, rise: 0.17, tread: 0.3, period: 0.5 },
  Jump: { height: 0.65, distance: 2.25 },
  Sprint: { distance: 100, finish: 10.8, delay: 0.16, lane: 0 },
  Throw: { distance: 6, height: 1.25 },
  "Prop recoil": { count: 3, period: 0.65 },
  Fall: {},
  "Bar hang": { cycles: 2, period: 1.65 },
  "Rope traverse": { steps: 8, period: 0.48 },
  "Rope climb": { steps: 8, period: 0.55 },
  "Stage fight": { cycles: 2, period: 1.85 },
  "Fight reaction": { cycles: 2, period: 1.85 },
  "Kung fu": { cycles: 2, period: 2.45 },
  Parachute: { height: 55, deploy: 1.65 },
  "Jump rope": { cycles: 7, period: 0.54 },
  "Water entry": { height: 1, distance: 1.75 },
  "5 m platform": { height: 5, distance: 2.75 },
  Crawl: { steps: 10, period: 0.44 },
};
export const ranges = {
  steps: [2, 40, 1],
  rise: [0.1, 0.21, 0.01],
  tread: [0.25, 0.38, 0.01],
  period: [0.32, 4, 0.01],
  distance: [0, 150, 0.05],
  finish: [1, 60, 0.05],
  delay: [0, 3, 0.01],
  lane: [0, 7, 1],
  height: [0.05, 150, 0.05],
  count: [1, 16, 1],
  cycles: [1, 32, 1],
  deploy: [0.5, 4, 0.05],
};
export function limits(kind, key) {
  if (key === "height")
    return kind === "Parachute"
      ? [20, 150, 1]
      : kind === "Jump"
        ? [0.1, 1.6, 0.05]
        : kind === "Throw"
          ? [0.1, 5, 0.05]
          : [0.25, 10, 0.25];
  if (key === "distance")
    return kind === "Sprint"
      ? [2, 150, 1]
      : kind === "Throw"
        ? [1, 25, 0.25]
        : [0, 5, 0.05];
  if (key === "period" && kind === "Jump rope") return [0.34, 0.95, 0.01];
  return ranges[key];
}
export function drop(a, t) {
  const d = min(t, a.deploy),
    r = max(0, t - d),
    v = G * d;
  return (G * d * d) / 2 + 4.4 * r + (v - 4.4) * 0.62 * (1 - exp(-r / 0.62));
}
function landing(a) {
  let lo = 0,
    hi = 50;
  for (let i = 0; i < 38; i++) {
    let m = (lo + hi) / 2;
    if (drop(a, m) < a.height) lo = m;
    else hi = m;
  }
  return hi;
}
export const water = (k) => k === "Water entry" || k === "5 m platform";
export function duration(a) {
  if (a.kind.startsWith("Stairs")) return (a.steps + 1) * a.period;
  if (a.kind === "Sprint") return a.finish + 0.4;
  if (water(a.kind))
    return 0.48 + (2.2 + sqrt(2.2 ** 2 + 2 * G * a.height)) / G + 1.05;
  if (a.kind === "Jump") return 1.15 + 2 * sqrt((2 * a.height) / G);
  if (a.kind === "Throw") return 1.55 + 2 * sqrt((2 * a.height) / G);
  if (a.kind === "Parachute") return landing(a) + 0.65;
  if (a.kind === "Prop recoil") return 1.2 + (a.count - 1) * a.period;
  return a.period ? (a.steps ?? a.cycles) * a.period : 2.1;
}
export function assignAction(s, o, kind, options = {}, fit = true) {
  if (o?.type !== "Actor") throw Error("Select an Actor for body actions");
  if (kind === "None") {
    delete o.action;
    return;
  }
  if (!Object.hasOwn(actions, kind)) throw Error("Unknown action");
  for (let key of Object.keys(options))
    if (!Object.hasOwn(actions[kind], key))
      throw Error("Unknown action option " + key);
  const a = (o.action = { kind, ...actions[kind], ...options });
  checkAction(o, s.duration);
  if (fit) s.duration = max(s.duration, Math.ceil(duration(a) * 1000) / 1000);
  a.clock = s.duration;
}
export function checkAction(o, seconds) {
  const a = o.action;
  if (a == null) return;
  if (o.type !== "Actor" || !Object.hasOwn(actions, a.kind))
    throw Error("Invalid action");
  const defaults = actions[a.kind];
  for (let k of Object.keys(a))
    if (!["kind", "clock"].includes(k) && !Object.hasOwn(defaults, k))
      throw Error("Invalid action setting " + k);
  for (let k in defaults) {
    const [lo, hi, inc] = limits(a.kind, k),
      v = a[k];
    if (
      !Number.isFinite(v) ||
      v < lo ||
      v > hi ||
      (inc === 1 && !Number.isInteger(v))
    )
      throw Error("Invalid " + k + " for " + a.kind);
  }
  if (a.kind === "5 m platform" && a.height !== 5)
    throw Error("Platform height is five meters");
  if (
    a.kind === "Sprint" &&
    (a.finish <= a.delay || a.distance / (a.finish - a.delay) > 10.75)
  )
    throw Error("Increase finish time for this sprint distance");
  if (a.kind === "Parachute" && drop(a, a.deploy + 0.9) > a.height)
    throw Error("Allow more height for the canopy to open");
  a.clock = seconds;
}
export function race(a, t) {
  const T = a.finish - a.delay,
    u = clamp((t - a.delay) / T),
    tau = min(1.38, T * 0.22);
  const curve = (x) => x - tau * (1 - exp(-x / tau));
  const v = a.distance / curve(T);
  return (
    (a.distance * curve(T * u)) / curve(T) +
    max(0, t - a.finish) * v * (1 - exp(-T / tau))
  );
}
function beats(a) {
  return Math.ceil((a.finish - a.delay) * 4.55);
}
export function contacts(a) {
  let times = [],
    n = a.steps || a.cycles || a.count || 0;
  if (a.kind === "Sprint")
    for (let i = 0; i <= beats(a) + 1; i++)
      times.push(a.delay + (i * (a.finish - a.delay)) / beats(a));
  if (a.kind.startsWith("Stairs"))
    for (let i = 0; i <= n; i++) times.push((i + 0.94) * a.period);
  if (a.kind === "Jump rope" || a.kind === "Crawl")
    for (let i = 0; i < n; i++) times.push((i + 0.87) * a.period);
  if (a.kind === "Jump") times.push(0.48 + 2 * sqrt((2 * a.height) / G));
  if (water(a.kind)) times.push(duration(a) - 1.05);
  if (a.kind === "Parachute") times.push(landing(a));
  if (a.kind === "Prop recoil")
    for (let i = 0; i < n; i++) times.push(0.5 + i * a.period);
  if (a.kind === "Stage fight")
    for (let i = 0; i < n; i++)
      times.push((i + 0.22) * a.period, (i + 0.63) * a.period);
  if (a.kind === "Fall") times.push(0.94);
  if (a.kind === "Throw") times.push(0.7);
  return times;
}
export function actionPosition(o, t) {
  const r = motion(o, t).root,
    theta = (o.yaw * PI) / 180;
  return [
    o.pos[0] + r[2] * o.scale * sin(theta),
    o.pos[1] + r[1] * o.scale,
    o.pos[2] + r[2] * o.scale * cos(theta),
  ];
}
export function motion(o, t) {
  const a = o.action,
    K = a.kind,
    S = o.scale,
    sec = max(0, t * a.clock),
    time = K === "Sprint" ? sec : min(sec, duration(a)),
    q = time / (a.period || 1),
    f = q % 1,
    w = q * PI * 2;
  const m = {
      root: [0, 0, 0],
      bob: 0,
      pitch: 0,
      twist: 0,
      roll: 0,
      limbs: [],
      time,
    },
    root = m.root;
  const leg = (k, y = 0.074, z = 0, x = 0.106 * k) => [x, y, z],
    arm = (k, y = 0.73, z = 0.09, x = 0.25 * k) => [x, y, z];
  const stairs = K.startsWith("Stairs"),
    down = K === "Stairs down",
    rope = K.startsWith("Rope "),
    climb = K === "Rope climb";
  let tau = 0,
    phase = 0;
  if (stairs) {
    const u = min(a.steps, max(0, q - 0.5));
    root[2] = (u * a.tread) / S;
    root[1] = ((down ? a.steps - u : u) * a.rise) / S;
    m.pitch = 0.11;
  } else if (K === "Sprint") {
    const period = (a.finish - a.delay) / beats(a);
    phase = (time - a.delay) / period;
    root[2] = race(a, time) / S;
    const ready = smooth((time - a.delay) / 0.65),
      cycle = phase - Math.round(phase);
    m.bob =
      -0.29 * (1 - ready) + ready * (-0.158 + 0.108 * sin(PI * cycle) ** 2);
    m.pitch = 1.05 * (1 - ready) + ready * (0.13 + 0.22 * exp(-time / 1.7));
    m.twist = 0.085 * sin(max(0, phase) * PI);
  } else if (K === "Jump" || water(K)) {
    const wet = water(K),
      v = wet ? 2.2 : sqrt(2 * G * a.height),
      h = wet ? a.height : 0,
      flight = (v + sqrt(v * v + 2 * G * h)) / G;
    tau = time - 0.48;
    const u = clamp(tau / flight),
      r = u * flight;
    root[2] = (a.distance * u) / S;
    root[1] = (h + v * r - (G * r * r) / 2) / S;
    if (wet && tau > flight) root[1] = -1.9 * (1 - exp(-(tau - flight) * 7));
    m.bob =
      -0.29 * pulse(time - 0.26, 0.134) -
      (!wet ? 0.285 * pulse(tau - flight - 0.14, 0.12) : 0);
    m.pitch = 0.39 * pulse(time - 0.26, 0.14) + 0.16 * sin(PI * u);
    phase = sin(PI * u);
    m.impact = tau - flight;
  } else if (K === "Jump rope") {
    const air = 0.68 * a.period,
      r = clamp((f - 0.19) / 0.68) * air;
    root[1] = (G * r * (air - r)) / 2 / S;
    m.bob = -0.075 * pulse(f - 0.08, 0.095) - 0.05 * pulse(f - 0.96, 0.07);
    m.ropeAngle = 2 * PI * (f - 0.53);
    m.ropeDrop = 0.97 + 0.055 * cos(m.ropeAngle) + root[1] - 0.027;
  } else if (K === "Fall") {
    phase = smooth((time - 0.23) / 0.74);
    m.pitch = (-phase * PI) / 2 + 0.1 * pulse(time - 1.06, 0.088);
    root[2] = -0.79 * phase;
    m.bob = -0.75 * phase;
  } else if (K === "Bar hang" || rope) {
    const u = rope ? min(q, a.steps) : 0;
    root[1] = 0.46 + (climb ? u * 0.2 : 0);
    root[2] = rope && !climb ? u * 0.21 : 0;
    m.bob = K === "Bar hang" ? 0.22 * (1 - cos(w)) : 0.04 * sin(w);
    m.pitch = 0.095 * sin(w);
  } else if (K === "Crawl") {
    root[2] = min(q, a.steps) * 0.285;
    m.bob = -0.43 + 0.022 * cos(w);
    m.pitch = 1.42;
  } else if (K === "Parachute") {
    root[1] = max(0, a.height - drop(a, time)) / S;
    root[2] = ((1 - exp(-time * 0.55)) * 6) / S;
    m.open = smooth((time - a.deploy) / 0.9);
    const end = landing(a);
    m.pitch =
      1.26 * smooth(time / 0.78) * (1 - m.open) +
      0.37 * pulse(time - end - 0.1, 0.19);
    m.bob = -0.3 * pulse(time - end - 0.16, 0.18);
    m.air = 1 - smooth((time - end + 0.65) / 0.65);
    m.landed = smooth((time - end) / 0.65);
  } else if (K === "Prop recoil") {
    tau = time - 0.5;
    let j = max(0, min(a.count - 1, Math.floor(tau / a.period)));
    const r = tau - j * a.period;
    m.kick = r < 0 ? 0 : exp(-r * 11) * sin(min(PI * 0.5, r * 39));
    m.flash = r >= 0 && r < 0.075;
    m.pitch = 0.1 - 0.15 * m.kick;
  } else if (K === "Throw") {
    phase = smooth((time - 0.18) / 0.36) - smooth((time - 0.54) / 0.34);
    m.twist = -0.33 * phase + 0.19 * smooth((time - 0.52) / 0.32);
    m.pitch = 0.18 * smooth((time - 0.6) / 0.26);
    let dt = max(0, time - 0.7),
      v = sqrt(2 * G * a.height),
      end = (v + sqrt(v * v + 2 * G * (1.65 * S - 0.095))) / G,
      r = min(end, dt);
    m.ball = [
      -0.235,
      1.65 + (v * r - (G * r * r) / 2) / S,
      0.51 + (a.distance * r) / end / S,
    ];
  } else if (K === "Stage fight" || K === "Fight reaction" || K === "Kung fu") {
    const defense = K === "Fight reaction",
      lag = defense ? 0.045 : 0;
    m.jab = pulse(f - 0.22 - lag, 0.069);
    m.kick = pulse(f - 0.63 - lag, 0.087);
    m.bob = -0.11 - 0.065 * sin(w) ** 2;
    m.pitch = defense ? -0.33 * (m.jab + m.kick) : 0.14 * m.jab - 0.27 * m.kick;
    m.twist = (defense ? -1 : 1) * (0.38 * m.jab - 0.41 * m.kick);
    if (K === "Kung fu") m.twist += 2 * PI * smooth((f - 0.31) / 0.24);
  }
  for (let k of [-1, 1]) {
    let foot = leg(k),
      hand = arm(k),
      locked = true;
    if (stairs) {
      const j = min(a.steps, Math.floor(q)),
        swing = j % 2 ? 1 : -1,
        u = clamp((q - j - 0.055) / 0.885);
      const b = max(0, j - 1),
        e = min(j + 1, a.steps);
      const ht = (x) => ((down ? a.steps - x : x) * a.rise) / S;
      let h = ht(j),
        z = (j * a.tread) / S;
      if (k === swing) {
        const top = max(ht(b), ht(e)) + 0.115;
        h =
          ht(b) +
          (top - ht(b)) * smooth(u / 0.3) +
          (ht(e) - top) * smooth((u - 0.7) / 0.3);
        z = ((b + (e - b) * smooth((u - 0.24) / 0.52)) * a.tread) / S;
        locked = u === 0 || u === 1;
      }
      foot = leg(k, 0.074 + h - root[1], z - root[2]);
      hand = arm(k, 0.8, 0.04 - 0.24 * k * cos(PI * q));
    } else if (K === "Sprint") {
      const period = (a.finish - a.delay) / beats(a),
        offset = k < 0 ? 0 : 1,
        j = 2 * Math.floor((phase - offset + 0.21) / 2) + offset;
      const r = phase - j,
        land = (n) => race(a, a.delay + n * period) / S - root[2];
      const u = clamp((r - 0.21) / 1.58),
        swing = sin(PI * u),
        driver = -k * sin(max(0, phase) * PI);
      locked = r <= 0.21;
      const contact = (n) =>
        race(a, a.delay + n * period) / S + (n === 0 ? 0.12 : 0);
      const back = contact(j) - race(a, a.delay + (j + 0.21) * period) / S;
      const front = contact(j + 2) - race(a, a.delay + (j + 1.79) * period) / S;
      const bend = 0.24 * sin(PI * u) ** 2;
      let z = locked
        ? contact(j) - root[2]
        : back + (front - back) * smooth(u) - 0.12 * sin(2 * PI * u);
      let lift = swing * (0.31 + 0.13 * cos(PI * u)) + bend;
      if (j < 0) {
        const v = clamp(phase / 0.79);
        z = -0.41 + (0.41 + front) * smooth(v);
        lift = 0.24 * sin(v * PI);
      }
      if (phase < 0) {
        z = k < 0 ? 0.12 : -0.41;
        lift = 0;
        locked = true;
      }
      foot = leg(k, 0.074 + lift, z);
      const start = 1 - smooth(phase / 2);
      hand = arm(
        k,
        (1.14 + 0.27 * driver) * (1 - start) + 0.15 * start,
        (0.42 * driver + 0.14) * (1 - start) + 0.59 * start,
      );
    } else if (K === "Jump" || water(K)) {
      hand = arm(
        k,
        0.8 +
          0.99 * smooth((time - 0.32) / 0.32) * (1 - smooth(m.impact / 0.4)),
        0.2 + 0.19 * phase - 0.49 * pulse(time - 0.25, 0.12),
      );
      foot = leg(k, 0.074 + 0.18 * phase, -0.24 * phase);
      locked = phase < 0.001;
    } else if (K === "Jump rope") {
      hand = arm(
        k,
        0.97 + 0.055 * cos(m.ropeAngle),
        0.045 * sin(m.ropeAngle),
        k * 0.435,
      );
      locked = root[1] < 0.001;
    } else if (K === "Fall") {
      foot = leg(k, 0.074, 0.79 * phase);
      hand = arm(
        k,
        0.75 - 0.62 * phase,
        0.12 + 0.04 * phase,
        k * (0.26 + 0.18 * phase),
      );
    } else if (K === "Bar hang" || rope) {
      const i = min(a.steps - 1, Math.floor(q)),
        swing = i % 2 ? 1 : -1,
        u = smooth((q - i - 0.06) / 0.86);
      let anchor = rope
        ? (k === swing
            ? max(0, i - 1) + (min(a.steps, i + 1) - max(0, i - 1)) * u
            : i) - min(a.steps, q)
        : 0;
      hand = arm(
        k,
        1.895 +
          (climb ? 0.2 * anchor - 0.079 : 0) -
          (rope && k === swing ? 0.12 * sin(u * PI) : 0),
        climb ? 0.26 : anchor * 0.21,
        climb ? k * 0.036 : k * (rope ? 0.048 : 0.235),
      );
      foot = leg(k, 0.29 + m.bob + 0.09 * k * sin(w), -0.3 + 0.18 * k * cos(w));
      locked = false;
    } else if (K === "Crawl") {
      const crawl = (side) => {
        let i = min(a.steps - 1, Math.floor(q)),
          u = clamp((q - i - 0.08) / 0.79),
          swing = side === (i % 2 ? 1 : -1);
        return [
          ((swing
            ? max(i - 1, 0) + (min(i + 1, a.steps) - max(i - 1, 0)) * smooth(u)
            : i) -
            min(q, a.steps)) *
            0.285,
          swing ? 0.115 * sin(PI * u) ** 2 : 0,
        ];
      };
      const [hz, hy] = crawl(-k),
        [fz, fy] = crawl(k);
      hand = arm(k, 0.078 + hy, 0.58 + hz);
      foot = leg(k, 0.074 + fy, -0.39 + fz);
      locked = !fy;
    } else if (K === "Parachute") {
      hand = arm(k, 1.32 + 0.38 * m.open, 0.22, k * (0.71 - 0.37 * m.open));
      foot = leg(
        k,
        0.074 + m.air * (0.24 + 0.09 * k),
        m.air * (-0.43 + 0.13 * k),
      );
      locked = !m.air;
    } else if (K === "Throw") {
      if (k < 0)
        hand =
          time < 0.7
            ? arm(
                k,
                1.13 + 0.52 * smooth(time / 0.44),
                0.16 -
                  0.48 * smooth(time / 0.53) +
                  0.83 * smooth((time - 0.53) / 0.17),
                -0.235,
              )
            : arm(
                k,
                1.65 - 0.81 * smooth((time - 0.7) / 0.46),
                0.51 - 0.34 * smooth((time - 0.7) / 0.52),
                -0.235,
              );
      else hand = arm(k, 0.9 + 0.42 * phase, 0.12 + 0.36 * phase);
      foot = leg(k, 0.074, 0.21 * k);
    } else if (K === "Prop recoil") {
      hand = arm(
        k,
        1.385 + 0.085 * m.kick,
        0.55 - 0.11 * m.kick + (k > 0 ? 0.035 : 0),
        k * 0.037,
      );
      foot = leg(k, 0.074, k * 0.18);
    } else if (m.jab != null) {
      const defense = K === "Fight reaction",
        kung = K === "Kung fu";
      hand = arm(
        k,
        1.41 + 0.12 * m.jab + (defense ? 0.09 * m.kick : 0),
        0.32 + (!defense && k < 0 ? 0.36 * m.jab : 0),
        k * (0.15 + 0.13 * m.kick),
      );
      foot = leg(k, 0.074, k * 0.22, k * 0.16);
      if (!defense && k > 0) {
        foot = leg(
          k,
          0.074 + (kung ? 1.31 : 1.05) * m.kick + 0.32 * pulse(f - 0.49, 0.063),
          0.22 + (kung ? 0.445 : 0.56) * m.kick,
          k * 0.15,
        );
        locked = m.kick < 0.001;
      }
    }
    m.limbs.push({ k, foot, hand, locked });
  }
  // Lower the pelvis when necessary to keep support legs within reach.
  for (const l of m.limbs)
    if ((l.locked || stairs) && K !== "Fall") {
      let [x, y, z] = l.foot;
      const hipX = 0.106 * l.k * cos(m.twist) * cos(m.roll),
        hipZ = -0.106 * l.k * sin(m.twist);
      m.bob = min(
        m.bob,
        y +
          sqrt(max(0.001, 0.856 ** 2 - (z - hipZ) ** 2 - (x - hipX) ** 2)) -
          0.921,
      );
    }
  return m;
}

const downAxis = new V(0, -1, 0);
export function torso(m) {
  const rotation = new Quaternion().setFromEuler(
    new Euler(m.pitch, m.twist, m.roll, "YXZ"),
  );
  const shift = new V(0, 0.921 + m.bob, 0).sub(
    new V(0, 0.921, 0).applyQuaternion(rotation),
  );
  return { rotation, shift };
}
function solve(parent, child, tip, goal, pole, a, b, rotation) {
  const delta = goal.sub(parent.position),
    distance = min(a + b - 0.00001, max(abs(a - b) + 0.0001, delta.length())),
    axis = delta.normalize();
  const along = (distance ** 2 + a * a - b * b) / (2 * distance);
  pole.addScaledVector(axis, -axis.dot(pole));
  if (pole.lengthSq() < 1e-8) pole.set(1, 0, 0);
  const middle = axis
    .clone()
    .multiplyScalar(along)
    .addScaledVector(pole.normalize(), sqrt(max(0, a * a - along * along)));
  const lower = new Quaternion().setFromUnitVectors(
    downAxis,
    axis.multiplyScalar(distance).sub(middle).normalize(),
  );
  parent.quaternion.setFromUnitVectors(downAxis, middle.normalize());
  child.quaternion.copy(parent.quaternion).invert().multiply(lower);
  if (tip) tip.quaternion.copy(lower).invert().multiply(rotation);
}
export function poseRig(body, limbs, m) {
  const { rotation, shift } = torso(m),
    inv = rotation.clone().invert();
  body.position.copy(shift);
  body.quaternion.copy(rotation);
  const target = (p) => new V(...p).sub(shift).applyQuaternion(inv);
  for (let i = 0; i < 2; i++) {
    const { a, b, leg, knee, foot, k } = limbs[i],
      l = m.limbs[i];
    solve(a, b, null, target(l.hand), new V(k * 0.52, -0.55, -1), 0.31, 0.345);
    solve(
      leg,
      knee,
      foot,
      target(l.foot),
      new V(0.085 * k, 0, 1),
      0.45,
      0.408,
      inv,
    );
  }
}
