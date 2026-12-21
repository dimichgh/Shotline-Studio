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
  // Walk up to an unseen glass wall, one upright step, face pressed flat, then palms and frost.
  // bump 1: the step arrives at walking speed and rebounds (a real bump); stare: a pause looking at the
  // empty air; touches: the hands search the glass in that many new places (slide gives the direction and
  // how far); push: seconds leaning in with a braced foot; spread: without touches, the palms slide apart to
  // both sides, that far each, to see whether the glass ends anywhere; frost 0: nothing ever shows on the glass;
  // glance: seconds of a look up from the hands, in the pause of a spread, toward gaze (degrees, + = the actor's
  // left), at someone far beyond the glass.
  "Glass bump": {
    distance: 2,
    steps: 3,
    period: 0.62,
    hesitate: 0.6,
    last: 0.25,
    bump: 0,
    press: 1.2,
    back: 1,
    stare: 0,
    palms: 1,
    touches: 0,
    slide: 0,
    hold: 2,
    push: 0,
    spread: 0,
    glance: 0,
    gaze: 0,
    frost: 1,
    leave: 0,
    turn: 90,
    away: 3,
    skip: 0,
  },
  // Turn head first, then shoulders and hips with small steps; optionally walk away.
  Turn: { turn: 120, steps: 2, period: 0.6, away: 0, skip: 0 },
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
  hesitate: [0, 4, 0.05],
  last: [0.1, 0.5, 0.01],
  bump: [0, 1, 1],
  stare: [0, 4, 0.05],
  touches: [0, 8, 1],
  push: [0, 4, 0.05],
  spread: [0, 0.8, 0.01],
  glance: [0, 1.5, 0.05],
  gaze: [-90, 90, 1],
  frost: [0, 1, 1],
  press: [0, 6, 0.05],
  back: [0, 1, 1],
  palms: [0, 1, 1],
  slide: [-1.5, 1.5, 0.01],
  hold: [0, 10, 0.05],
  leave: [0, 1, 1],
  turn: [-180, 180, 1],
  away: [0, 20, 0.05],
  skip: [0, 120, 0.01],
};
export function limits(kind, key) {
  if (kind === "Glass bump" && key === "steps") return [0, 16, 1];
  if (kind === "Glass bump" && key === "distance") return [0.3, 15, 0.01];
  if (kind === "Turn" && key === "steps") return [1, 8, 1];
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
  if (a.kind === "Glass bump") return glassPlan(a).end - a.skip;
  if (a.kind === "Turn") return max(0.25, turnLength(a, a.steps) - a.skip);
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
    // settings added after a project was saved take their defaults (which keep the old behaviour)
    if (a[k] === undefined) a[k] = defaults[k];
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
  if (a.kind === "Glass bump") {
    const P = glassPlan(a, o.scale);
    if (a.steps === 0 && (P.last < 0.08 || P.last > 0.5))
      throw Error(
        "With steps 0 the glass must be one step away: distance " +
          ((TOE + 0.01 + 0.25) * o.scale).toFixed(2) +
          " m for a 0.25 m step",
      );
    if (a.steps > 0 && P.stride > 0.9) throw Error("Add steps: strides over 0.9 m");
    if (a.steps > 0 && P.stride < 0.12) throw Error("Use fewer steps or a longer distance");
    if (a.touches > 0 && !a.palms) throw Error("Touches need palms on the glass");
    if (a.touches > 0 && a.hold / (a.touches + 0.4) < 0.45)
      throw Error("Allow more hold time: about 0.45 s or more per touch");
  }
  if (a.skip >= duration({ ...a, skip: 0 }) && a.skip > 0)
    throw Error("Skip is past the end of the action");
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
  if (a.kind === "Glass bump") {
    const P = glassPlan(a);
    times.push(P.th + contactPhase(P) * (P.tf - P.th) - a.skip);
    if (P.spots) for (const t of new Set(P.spots.map((e) => e.t1))) times.push(t - a.skip);
    else if (a.palms) times.push(P.tr - a.skip);
  }
  return times.filter((x) => x >= 0);
}
export function actionPosition(o, t) {
  const r = motion(o, t).root,
    theta = (o.yaw * PI) / 180;
  return [
    o.pos[0] + (r[2] * sin(theta) + r[0] * cos(theta)) * o.scale,
    o.pos[1] + r[1] * o.scale,
    o.pos[2] + (r[2] * cos(theta) - r[0] * sin(theta)) * o.scale,
  ];
}
export function motion(o, t) {
  if (o.action.kind === "Glass bump" || o.action.kind === "Turn")
    return blocking(o, t);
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

const downAxis = new V(0, -1, 0),
  yAxis = new V(0, 1, 0),
  zAxis = new V(0, 0, 1),
  xAxis = new V(1, 0, 0);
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
    // Palm flat on a surface facing +Z of the opening frame: fingers up, turned by the body's twist.
    const wrist = limbs[i].wrist;
    if (wrist) {
      if (l.palm) {
        const want = new Quaternion()
          .setFromAxisAngle(yAxis, m.twist)
          .multiply(new Quaternion().setFromAxisAngle(zAxis, PI * l.palm));
        wrist.quaternion
          .copy(rotation)
          .multiply(a.quaternion)
          .multiply(b.quaternion)
          .invert()
          .multiply(want);
      } else wrist.quaternion.identity();
    }
    solve(
      leg,
      knee,
      foot,
      target(l.foot),
      new V(0.085 * k, 0, 1),
      0.45,
      0.408,
      l.yaw || l.pitch
        ? inv
            .clone()
            .multiply(new Quaternion().setFromAxisAngle(yAxis, l.yaw || 0))
            .multiply(new Quaternion().setFromAxisAngle(xAxis, l.pitch || 0))
        : inv,
    );
  }
}

// ------------------------------------------------------------------ Glass bump and Turn
// Rig units throughout (meters at scale 1). Root is relative to the opening position, in the actor's
// opening frame (+Z forward, +X the actor's left). Feet carry their own yaw so a turn reads as steps.
export const FACE_FREE = 0.147,
  FACE_PRESSED = 0.102,
  TOE = 0.2,
  STRIDE = 0.62;
function turnTime(ns, period) {
  return 0.3 + ns * period;
}
function awaySteps(a) {
  return a.away > 0 ? max(1, ceil(a.away / STRIDE)) : 0;
}
export function turnLength(a, ns = 2) {
  const n = awaySteps(a);
  return turnTime(ns, a.period) + (n ? (n + 0.6) * a.period : 0);
}
// The carry of the last step: a slow lean that settles (smooth), or a bump that arrives at walking speed
// and stops dead on the glass.
const carry = (v, bump) => (bump ? v ** 1.4 : smooth(v));
// The head snaps back on a bump and settles: 0..1.
const jolt = (dt) => (dt < 0 ? 0 : dt < 0.08 ? dt / 0.08 : exp(-(dt - 0.08) / 0.28));
// Fraction of the final step at which the face first touches the glass.
function contactPhase(P) {
  const need = P.G - FACE_PRESSED - (P.Z0 + P.last),
    shift = need * 0.54,
    tilt = Math.asin(Math.min(0.2, (need - shift) / 0.716)),
    head = (u) => P.Z0 + (P.last + shift) * u + 0.716 * Math.sin(tilt * u);
  let lo = 0,
    hi = 1;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (head(carry(mid, P.bump)) < P.G - FACE_FREE) lo = mid;
    else hi = mid;
  }
  return hi;
}
export function glassPlan(a, S = 1) {
  const n = a.steps,
    G = a.distance / S;
  // Upright, the toes reach further than the nose: the front toes stop 1 cm short of the glass and the
  // step's momentum carries the whole body (from the ankles, back heel rising) the last centimetres.
  const front = G - TOE - 0.01;
  let last = a.last,
    Z0 = front - last;
  if (n === 0) {
    last = front;
    Z0 = 0;
  }
  const bump = a.bump ? 1 : 0,
    nt = a.palms ? a.touches || 0 : 0,
    tw = n ? (n + 0.6) * a.period : 0,
    th = tw + a.hesitate,
    tf = th + (bump ? 1 : 1.8) * a.period,
    tp = tf + a.press,
    tb = tp + (a.back ? a.period + 0.2 : 0),
    ts = tb + (a.stare || 0),
    tr = ts + (a.palms ? (nt ? 1.25 : 0.7) : 0),
    tq = tr + (a.palms ? a.hold : 0),
    tl = tq + (a.palms ? a.push || 0 : 0),
    tdown = tl + (a.leave && a.palms ? 0.5 : 0),
    end = tdown + (a.leave ? turnLength(a, 2) : 0);
  const P = { G, n, last, Z0, stride: n ? Z0 / n : 0, bump, tw, th, tf, tp, tb, ts, tr, tq, tl, tdown, end };
  if (nt) glassSearch(P, a, S, nt);
  return P;
}
const lead0 = (a) => (a.slide < 0 ? -1 : 1);
// Palms on the glass without touches: both land shoulder-width apart, then slide together toward slide or,
// with spread, apart to both sides in two moves with a catch between them, as a person feels whether a wall
// ends anywhere. Both stay on one plane; a spread is limited to what the arms reach without locking.
function palmsAt(a, S, P, tau) {
  const q = clamp((tau - P.tr) / max(0.01, a.hold));
  if (!(a.spread > 0)) return { x: { [-1]: -0.2 + (a.slide / S) * smooth(q), [1]: 0.2 + (a.slide / S) * smooth(q) }, y: 1.4, q, w: 0 };
  const w = q < 0.45 ? 0.55 * smooth(q / 0.45) : q < 0.58 ? 0.55 : 0.55 + 0.45 * smooth((q - 0.58) / 0.42),
    // the hands go out and a little down, chest height at the end, never a T-pose
    y = 1.35 - 0.13 * w,
    dz = P.G - P.Z0 - 0.045 - 0.02,
    most = 0.229 + sqrt(max(0, 0.6 ** 2 - dz ** 2 - (y - 1.344) ** 2)) - 0.2,
    out = min(a.spread / S, most) * w;
  return { x: { [-1]: -0.2 - out, [1]: 0.2 + out }, y, q, w };
}
// The search, as a person feels for a wall in the dark: one hand reaches first and pauses just short,
// then fingertips, then the palm; the other joins on its own side; then both hands lift a little and land
// together somewhere new along the glass (toward slide, |slide| = how far), a little higher or lower, the
// body sidestepping with them. Both palms always meet the glass at the same distance, each on its own side.
// Spots are [x, y] in the action's opening frame (+X the actor's left); body moves are root x.
function glassSearch(P, a, S, nt) {
  const dir = a.slide < 0 ? -1 : 1,
    W = abs(a.slide) / S,
    lead = dir,
    // wrist heights: palms at shoulder to chest height, where people feel a wall in front of them
    H = [1.38, 1.28, 1.4, 1.3, 1.36, 1.29, 1.39, 1.32],
    R = [0.85, 1.25, 0.95, 1.15, 0.9, 1.2, 1, 1.05],
    unit = a.hold / (R.slice(0, nt).reduce((x, y) => x + y, 0) + 0.4),
    spots = [
      { k: lead, x: lead * 0.22, y: 1.34, t0: P.ts, t1: P.ts + 0.8, first: true },
      { k: -lead, x: -lead * 0.22, y: 1.33, t0: P.ts + 0.78, t1: P.ts + 1.25, first: true },
    ],
    body = [];
  let bx = 0,
    t1 = P.tr;
  for (let i = 1; i <= nt; i++) {
    const c = dir * W * (i / nt),
      gap = R[(i - 1) % R.length] * unit,
      y = H[(i - 1) % H.length];
    t1 += gap;
    const t0 = t1 - min(0.5, 0.75 * gap),
      to = 0.9 * c;
    for (const k of [lead, -lead]) spots.push({ k, x: c + k * 0.22, y: y + k * 0.015, t0, t1 });
    if (abs(to - bx) > 0.04) body.push({ t0, t1, from: bx, to });
    bx = to;
  }
  spots.forEach((e, i) => {
    const at = body.reduce((v, b) => (e.t1 >= b.t1 ? b.to : v), 0);
    // the eyes go to where the hands land: toward the side of the first hand, then along the glass
    e.look = e.first ? lead * 0.18 : Math.atan((e.x - e.k * 0.22 - at) / 0.5) * 0.9 + lead * 0.12 * (i % 2 ? 1 : -1);
  });
  P.spots = spots;
  P.body = body;
  P.bodyEnd = bx;
}
const rotY = ([x, y, z], q) => [x * cos(q) + z * sin(q), y, -x * sin(q) + z * cos(q)];
// A straight walk from (ox, oz) along heading th: n strides and an optional closing step.
function walkLine(time, n, period, ox, oz, th, stride, first, close = true) {
  const f = [sin(th), cos(th)],
    l = [cos(th), -sin(th)],
    total = n + (close ? 1 : 0),
    s = { [-1]: 0, [1]: 0 },
    lift = { [-1]: 0, [1]: 0 };
  let t0 = 0,
    swing = 0,
    u = 0;
  for (let i = 0; i < total; i++) {
    const k = i % 2 ? -first : first,
      d = i < n ? period : 0.6 * period,
      land = i < n ? (i + 1) * stride : n * stride;
    if (time >= t0 + d) {
      s[k] = land;
      t0 += d;
      continue;
    }
    if (time > t0) {
      u = clamp((time - t0) / d);
      s[k] += (land - s[k]) * smooth(u);
      lift[k] = 0.085 * sin(PI * u);
      swing = k;
    }
    break;
  }
  const at = (k) => [ox + f[0] * s[k] + l[0] * k * 0.106, oz + f[1] * s[k] + l[1] * k * 0.106],
    mid = (s[-1] + s[1]) / 2;
  return {
    feet: { [-1]: [...at(-1), lift[-1], th], [1]: [...at(1), lift[1], th] },
    root: [ox + f[0] * mid, oz + f[1] * mid],
    swing,
    u,
  };
}
// Turn in place by phi with ns small steps (turning-side foot first), head leading; then walk away.
function turnWalk(time, a, ns, ox, oz, th0, phi) {
  const first = phi >= 0 ? 1 : -1,
    T1 = turnTime(ns, a.period),
    headAngle = th0 + phi * smooth(time / (0.3 + 0.45 * ns * a.period)),
    body = th0 + phi * smooth((time - 0.3) / (ns * a.period));
  if (time < T1) {
    const ang = { [-1]: th0, [1]: th0 },
      lift = { [-1]: 0, [1]: 0 };
    let swing = 0,
      u = 0;
    for (let i = 0; i < ns; i++) {
      const k = i % 2 ? -first : first,
        t0 = 0.3 + i * a.period,
        target = th0 + (phi * (i + 1)) / ns;
      if (time >= t0 + a.period) ang[k] = target;
      else if (time > t0) {
        u = clamp((time - t0) / a.period);
        ang[k] += (target - ang[k]) * smooth(u);
        lift[k] = 0.05 * sin(PI * u);
        swing = k;
      }
    }
    const foot = (k) => [ox + cos(ang[k]) * k * 0.106, oz - sin(ang[k]) * k * 0.106, lift[k], ang[k]];
    return { feet: { [-1]: foot(-1), [1]: foot(1) }, root: [ox, oz], twist: body, head: headAngle, swing, u };
  }
  const n = awaySteps(a),
    w = walkLine(time - T1, n, a.period, ox, oz, th0 + phi, n ? a.away / n : 0, -first, true);
  return { ...w, twist: th0 + phi, head: th0 + phi };
}
function blocking(o, t) {
  const a = o.action,
    S = o.scale,
    glass = a.kind === "Glass bump",
    P = glass ? glassPlan(a, S) : null,
    full = glass ? P.end : turnLength(a, a.steps),
    time = min(full, max(0, t * a.clock) + a.skip),
    m = { root: [0, 0, 0], bob: 0, pitch: 0, twist: 0, roll: 0, limbs: [], time };
  let feet,
    rootXZ,
    swing = 0,
    u = 0,
    head = 0,
    hands = null,
    press = 0;
  const first = -1;
  if (!glass) {
    const w = turnWalk(time, a, a.steps, 0, 0, 0, (a.turn * PI) / 180);
    ({ feet, swing, u } = w);
    rootXZ = w.root;
    m.twist = w.twist;
    head = w.head - w.twist;
  } else {
    m.glass = P.G;
    const Z0 = P.Z0,
      front = (P.n + 1) % 2 ? -first : first;
    if (time < P.tw) {
      const w = walkLine(time, P.n, a.period, 0, 0, 0, P.stride, first, true);
      ({ feet, swing, u } = w);
      rootXZ = w.root;
    } else {
      const side = (k) => [k * 0.106, Z0, 0, 0, 0];
      feet = { [-1]: side(-1), [1]: side(1) };
      let rz = Z0;
      // The face must end 11 cm or so past the front ankle (toes reach further than the nose). Half of that
      // comes from the pelvis moving over the front foot, half from the straight body tilting a few degrees
      // from the ankle (torso aligned with the legs): it reads upright, never as a bow.
      const need = P.G - FACE_PRESSED - (Z0 + P.last),
        shift = need * 0.54,
        tilt = Math.asin(Math.min(0.2, (need - shift) / 0.716)),
        reach = P.last + shift;
      if (time >= P.th) {
        const v = clamp((time - P.th) / (P.tf - P.th)),
          step = clamp(v / 0.75),
          heel = 0.38 * smooth((v - 0.3) / 0.7);
        let lean = carry(v, P.bump),
          away = 0;
        feet[front][1] = Z0 + P.last * smooth(step);
        feet[front][2] = 0.05 * sin(PI * step);
        if (time >= P.tp && a.back) {
          const b = clamp((time - P.tp) / (P.tb - P.tp)),
            // a bump rebounds at once and the foot follows a moment later
            fb = P.bump ? clamp((b - 0.1) / 0.9) : b;
          away = P.bump ? 1 - (1 - b) ** 2.4 : smooth(b);
          feet[front][1] = Z0 + P.last * (1 - smooth(fb));
          feet[front][2] = 0.04 * sin(PI * fb);
          lean = 1 - away;
          if (fb > 0 && fb < 1) (swing = front), (u = fb);
        } else if (v > 0 && v < 0.75) (swing = front), (u = step);
        rz = Z0 + reach * lean;
        m.pitch = tilt * lean;
        if (P.bump && time >= P.tp) {
          // the head snaps back and the straight body rocks back from the ankles, then both settle
          const j = jolt(time - P.tp);
          m.nod = -0.55 * j;
          m.pitch -= 0.05 * j;
        }
        feet[-front][4] = heel * (1 - away);
      }
      // sidesteps along the glass while searching: the foot on that side first, then the other
      let bx = 0;
      if (P.body)
        for (const b of P.body) {
          if (time >= b.t1) {
            bx = b.to;
            continue;
          }
          if (time > b.t0) {
            const q = (time - b.t0) / (b.t1 - b.t0),
              lead = b.to > b.from ? 1 : -1;
            for (const k of [-1, 1]) {
              const f = clamp(k === lead ? q / 0.6 : (q - 0.4) / 0.6);
              feet[k][0] = b.from + (b.to - b.from) * smooth(f) + k * 0.106;
              feet[k][2] = 0.04 * sin(PI * f);
              if (f > 0 && f < 1) (swing = k), (u = f);
            }
            bx = (feet[-1][0] + feet[1][0]) / 2;
            break;
          }
          bx = b.from;
          break;
        }
      if (P.body && !(swing && feet[swing][2] > 0))
        for (const k of [-1, 1]) if (time >= P.ts) feet[k][0] = bx + k * 0.106;
      rootXZ = [bx, rz];
      const headZ = rz + 0.716 * Math.sin(m.pitch);
      press = clamp((headZ - (P.G - FACE_FREE)) / (FACE_FREE - FACE_PRESSED));
      if (a.palms && P.spots && time >= P.ts) {
        const down = a.leave ? smooth((time - P.tl) / 0.5) : 0;
        hands = {};
        for (const k of [-1, 1]) {
          const mine = P.spots.filter((e) => e.k === k);
          let h = { x: k * 0.2, y: 1.4, lift: 0, up: 0, palm: 0 };
          for (let i = 0; i < mine.length; i++) {
            const e = mine[i];
            if (time < e.t0) break;
            const q = clamp((time - e.t0) / (e.t1 - e.t0));
            if (e.first) {
              // reaching out, unsure: the hand stops just short, then fingertips find the glass, then the palm
              const up = q < 0.6 ? 0.88 * smooth(q / 0.6) : 0.88 + 0.12 * smooth((q - 0.72) / 0.28);
              h = { x: e.x, y: e.y, lift: 0.04 * (1 - up), up, palm: smooth((q - 0.72) / 0.28) };
            } else {
              const p = mine[i - 1],
                w = smooth(q);
              h = {
                x: p.x + (e.x - p.x) * w,
                y: p.y + (e.y - p.y) * w,
                lift: e.slide ? 0 : 0.06 * sin(PI * q),
                up: 1,
                palm: e.slide ? 1 : 1 - 0.3 * sin(PI * q),
              };
            }
          }
          h.up *= 1 - down;
          h.palm *= 1 - down;
          hands[k] = h;
        }
        let look = 0;
        for (const e of P.spots) {
          if (time >= e.t1) look = e.look;
          else if (time > e.t0) {
            look += (e.look - look) * smooth((time - e.t0) / (e.t1 - e.t0));
            break;
          }
        }
        head = look * (1 - down);
        // a slight lean in toward the glass while searching
        m.pitch += 0.025 * smooth((time - P.ts) / 0.8) * (1 - down);
        // the push: the hands stay where they are, one foot steps back to brace, the straight body leans its
        // weight in from the ankles, twice harder; nothing gives; the foot comes back as the hands drop
        if (a.push > 0 && time >= P.tq) {
          const pu = clamp((time - P.tq) / a.push),
            brace = smooth(clamp(pu / 0.35)) * (1 - smooth((time - P.tl) / 0.5)),
            k = -lead0(a),
            shove = sin(PI * clamp((pu - 0.3) / 0.7) * 2) ** 2;
          feet[k][1] = Z0 - 0.24 * brace;
          feet[k][4] = 0.32 * brace;
          if (pu > 0 && pu < 0.35) (swing = k), (u = pu / 0.35), (feet[k][2] = 0.04 * sin(PI * pu / 0.35));
          rootXZ = [rootXZ[0], rz - 0.1 * brace];
          m.pitch += (0.11 + 0.04 * shove) * brace;
          m.nod = (m.nod || 0) + 0.18 * brace;
        }
      } else if (a.palms && time >= P.ts) {
        const up = smooth((time - P.ts) / 0.7),
          down = a.leave ? smooth((time - P.tl) / 0.5) : 0,
          at = palmsAt(a, S, P, time),
          v = up * (1 - down);
        hands = {};
        for (const k of [-1, 1]) hands[k] = { x: at.x[k], y: at.y, lift: 0, up: v, palm: smooth((v - 0.4) / 0.6) };
        if (a.spread > 0) {
          // the eyes follow one hand out, then the other; she leans in a little, arms wide on the glass
          const l = lead0(a);
          if (a.glance > 0) {
            // in the pause between the hands the head comes up off the first hand to gaze, holds, then goes on
            // to the other hand: centred on the catch in the spread, 0.15 s to turn each way
            const hold = max(0.01, a.hold),
              gq = min(0.5, a.glance / hold),
              g0 = 0.5 - gq / 2,
              g1 = 0.5 + gq / 2,
              tr = min(gq / 2, 0.15 / hold),
              into = smooth((at.q - g0) / tr),
              out = smooth((at.q - g1) / max(0.05, 0.95 - g1)),
              h = 0.55 * l * smooth(at.q / max(0.05, g0)),
              gz = (a.gaze * PI) / 180;
            head = (h + (gz - h) * into) * (1 - out) + -0.55 * l * out;
            const lift = 0.1 * into * (1 - out) * (1 - down);
            if (lift) m.nod = (m.nod || 0) - lift;
            head *= 1 - down;
          } else {
            const first = smooth(at.q / 0.35),
              second = smooth((at.q - 0.5) / 0.4);
            head = 0.55 * l * (first - 2 * second) * (1 - down);
          }
          m.pitch += 0.02 * v;
        }
      }
      if (a.leave && time >= P.tdown) {
        const w = turnWalk(time - P.tdown, a, 2, P.bodyEnd || 0, rz, 0, (a.turn * PI) / 180);
        ({ feet, swing, u } = w);
        rootXZ = w.root;
        m.twist = w.twist;
        head = w.head - w.twist;
        press = 0;
      }
    }
  }
  m.root = [rootXZ[0], 0, rootXZ[1]];
  m.press = press;
  m.look = clamp(head / 1.56 + 0.5) * 2 - 1;
  for (const k of [-1, 1]) {
    const [fx, fz, lift, yaw, pitch = 0] = feet[k];
    // heel up: the foot pivots on its ball, so the ankle rises and comes back a little
    const foot = [
      fx - m.root[0],
      0.074 + lift + 0.15 * sin(pitch),
      fz - m.root[2] - 0.15 * (1 - cos(pitch)),
    ];
    let swingArm = swing ? (k === swing ? -1 : 1) * 0.16 * sin(PI * u) : 0;
    let hand = rotY([0.25 * k, 0.73, 0.09 + swingArm], m.twist);
    let palm = 0;
    const H = hands && hands[k];
    if (H && H.up > 0) {
      const target = [H.x - m.root[0], H.y, P.G - m.root[2] - 0.045 - H.lift];
      hand = hand.map((x, j) => x + (target[j] - x) * H.up);
      palm = H.palm;
    }
    m.limbs.push({ k, foot, hand, locked: lift < 0.002, yaw: yaw || 0, pitch, palm });
  }
  // Frost: a handprint where each palm lands, then more prints every 3 cm as a palm slides; each
  // frosts outward with age. [x, y, z, size, shape, spread] in the action's opening frame.
  if (glass && a.frost === 0) {
    // nothing ever shows on the glass
  } else if (glass && P.spots && time > P.spots[0].t1) {
    // the search: a print where each palm lands, kept; a sliding palm leaves only a light smear (small,
    // faint prints every 9 cm), never a band
    m.frost = [];
    const print = (x, y, k, at, smear = false) => {
      const spread = (1 - exp(-(time - at) / 1.8)) * (smear ? 0.35 : 1);
      m.frost.push([x, y + 0.07, P.G + 0.004, (smear ? 0.2 : 0.36) * (1 + 0.9 * spread), smear ? 0 : -k, spread]);
    };
    P.spots.forEach((e, i) => {
      if (time < e.t0 || (a.leave && e.t1 > P.tl)) return;
      if (e.slide) {
        const p = P.spots.slice(0, i).reverse().find((f) => f.k === e.k),
          n = max(1, ceil(Math.hypot(e.x - p.x, e.y - p.y) / 0.09));
        for (let j = 1; j <= n; j++) {
          const at = e.t0 + ((e.t1 - e.t0) * j) / n;
          if (time < at) break;
          const w = smooth(j / n);
          print(p.x + (e.x - p.x) * w, p.y + (e.y - p.y) * w, e.k, at, j < n);
        }
      } else if (time >= e.t1) print(e.x, e.y, e.k, e.t1);
    });
  } else if (glass && a.palms && time > P.tr) {
    m.frost = [];
    const end = a.leave ? min(time, P.tl) : time;
    let last = null;
    for (let tau = P.tr; tau <= end + 1e-6; tau += 0.04) {
      const at = palmsAt(a, S, P, tau);
      if (last !== null && abs(at.x[1] - last[1]) < 0.06 && abs(at.x[-1] - last[-1]) < 0.06) continue;
      last = at.x;
      const spread = 1 - exp(-(time - tau) / 1.8);
      for (const k of [-1, 1])
        m.frost.push([at.x[k], at.y + 0.07, P.G + 0.004, 0.36 * (1 + 0.9 * spread), -k, spread]);
    }
  }
  for (const l of m.limbs)
    if (l.locked) {
      const [x, y, z] = l.foot,
        hipX = 0.106 * l.k * cos(m.twist),
        hipZ = -0.106 * l.k * sin(m.twist);
      m.bob = min(m.bob, y + sqrt(max(0.001, 0.856 ** 2 - (z - hipZ) ** 2 - (x - hipX) ** 2)) - 0.921);
    }
  return m;
}
