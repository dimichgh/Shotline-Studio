// Play mode and multicam logic without any DOM: walking a character, turning a take into blocking,
// camera views and take swapping. Node tests use it directly; app.js does the input and drawing.
// A "travel" yaw is the direction the character walks, in degrees (0 = +Z). An item's yaw is travel + front(o).
import { position, heading } from "./performance.js";
import { stridePlan } from "./gait.js";
import { sample, sceneTime, snapshot, restore } from "./cine.js";

export const WALK = 1.35,
  RUN = 3.4,
  STEP_UP = 0.45,
  RATE = 8, // recorded points per second
  MAX_POINTS = 60,
  MAX_CAMERAS = 9;
const HEAD = 1.7,
  RAD = Math.PI / 180,
  clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  mod = (x, n) => ((x % n) + n) % n,
  wrap = (a) => mod(a + 180, 360) - 180,
  round = (x) => Math.round(x * 1e4) / 1e4;
// The Explorer's visor faces -Z at yaw 0, the Actor faces +Z.
export const front = (o) => (o.type === "Explorer" ? 180 : 0);
export const playable = (o) => o?.type === "Actor" || o?.type === "Explorer";

// ------------------------------------------------------------------ walking
export function startState(o, t, nav) {
  const [x, y0, z] = position(o, t),
    h = nav ? nav.heightAt(x, z, y0, STEP_UP) : y0,
    yaw = heading(o, t);
  return {
    x,
    y: Number.isFinite(h) ? h : y0,
    z,
    yaw: yaw - front(o),
    speed: 0,
    phase: 0.5, // strides walked; .5 is the pose with the stance foot under the body
    stepping: false,
    running: false,
  };
}

// Solids block. So does a walkable surface between a step and head height (a stair's side, a block's face)
// and a drop deeper than a step (an edge): the way up and down is stairs, ramps and curbs.
export function free(nav, x, z, y, scale = 1) {
  if (!nav) return true;
  if (nav.blocked(x, z, y) || nav.heightAt(x, z, y, HEAD * scale) > y + STEP_UP) return false;
  const floor = nav.heightAt(x, z, y, STEP_UP);
  return !Number.isFinite(floor) || y - floor <= STEP_UP + 0.05;
}

// input: {x: right -1..1, y: forward -1..1, run, turn: +1 left -1 right, camYaw: degrees}
export function step(state, input, dt, nav, scale = 1) {
  const s = { ...state },
    wants = !!(input.x || input.y);
  let target = 0;
  if (wants) {
    const c = input.camYaw * RAD,
      goal =
        Math.atan2(
          Math.sin(c) * input.y - Math.cos(c) * input.x,
          Math.cos(c) * input.y + Math.sin(c) * input.x,
        ) / RAD;
    s.yaw += clamp(wrap(goal - s.yaw), -540 * dt, 540 * dt);
    // turn first, then walk: no sliding sideways while the body is still coming round
    target =
      (input.run ? RUN : WALK) *
      Math.max(0, Math.cos(Math.min(90, Math.abs(wrap(goal - s.yaw))) * RAD));
  } else if (input.turn) s.yaw += input.turn * 150 * dt;
  const rate = target > s.speed ? (input.run ? 6 : 4) : 7;
  s.speed += clamp(target - s.speed, -rate * dt, rate * dt);
  if (s.speed < 1e-6) s.speed = 0;
  let moved = 0;
  if (s.speed > 0) {
    const stuck = !free(nav, s.x, s.z, s.y, scale);
    // Straight ahead, else the nearest free direction to either side: that slides along walls.
    for (const a of [0, 15, -15, 30, -30, 45, -45, 60, -60, 75, -75, 85, -85, 89, -89]) {
      const d = s.speed * dt * Math.cos(a * RAD),
        h = (s.yaw + a) * RAD,
        x = s.x + Math.sin(h) * d,
        z = s.z + Math.cos(h) * d;
      if (stuck || free(nav, x, z, s.y, scale)) {
        s.x = x;
        s.z = z;
        moved = d;
        break;
      }
    }
    if (!moved) s.speed = 0;
  }
  if (nav) {
    const h = nav.heightAt(s.x, s.z, s.y, STEP_UP);
    // a step is taken over a few frames, not in one, so recorded points can follow it
    const rise = Math.max(1.5, s.speed * 0.6) * dt;
    if (Number.isFinite(h)) s.y += clamp(h - s.y, -rise, rise);
  }
  s.running = s.speed > (s.running ? 2 : 2.4);
  if (moved > 1e-6) {
    s.phase += moved / ((s.running ? 0.66 : 0.49) * scale);
    s.stepping = true;
  } else if (s.stepping) {
    // finish the step in the air, then stand
    const left = mod(0.5 - s.phase, 1);
    if (left <= 2.5 * dt || Math.abs(mod(s.phase, 1) - 0.5) < 0.15) {
      s.stepping = false;
      s.phase = 0.5;
    } else s.phase += 2.5 * dt;
  }
  return s;
}

// What would override or clamp an item's own motion.
function unhold(o) {
  delete o.action;
  delete o.startAt;
  delete o.stopAt;
  return o;
}
// An item that stands at the state when rendered at shot time t, with the existing gait at state.phase.
// gait() derives the stride phase from arc length along pos/path/end, so the item is a straight line along the
// facing, exactly 8 strides long, timed so that position(t) is the character and arc(t) matches the phase.
const N = 400;
export const liveTime = (t) => clamp(t, 2 / N, 1 - 3 / N);
export function walker(o, state, t, nav) {
  const { x, y, z } = state,
    yaw = state.yaw + front(o),
    out = { ...o, yaw, endYaw: yaw, turns: undefined, path: [] };
  unhold(out);
  out.pose = state.running
    ? "Run"
    : o.pose === "Run" || (!state.stepping && o.pose === "Walk")
      ? state.stepping
        ? "Walk"
        : "Idle"
      : o.pose;
  if (!state.stepping) {
    out.pos = [x, y, z];
    out.end = [x, y, z];
    return out;
  }
  const stride = (out.pose === "Run" ? 0.66 : 0.49) * o.scale,
    length = 8 * stride * (1 - 1e-9),
    s = (2 + mod(state.phase, 2)) * stride,
    // the tiny bias keeps which foot leads from depending on rounding noise
    h = state.yaw * RAD + 1e-6,
    dx = Math.sin(h),
    dz = Math.cos(h);
  let slope = 0;
  if (nav) {
    const a = nav.heightAt(x + dx * 0.25, z + dz * 0.25, y, STEP_UP),
      b = nav.heightAt(x - dx * 0.25, z - dz * 0.25, y, STEP_UP);
    if (Math.abs(a - b) < STEP_UP) slope = clamp((a - b) / 0.5, -0.7, 0.7);
  }
  const u = liveTime(t),
    n = Math.floor(u * N),
    m = s / 2,
    near = s + (n / N - u) * m, // arc at point n
    arc = (k) =>
      k <= n
        ? (near * k) / n
        : k === n + 1
          ? near + m / N
          : near + m / N + ((length - near - m / N) * (k - n - 1)) / (N - n - 1),
    points = Array.from({ length: N + 1 }, (_, k) => {
      const d = arc(k) - s;
      return [x + dx * d, y + slope * d, z + dz * d];
    });
  out.pos = points[0];
  out.end = points[N];
  out.path = points.slice(1, -1);
  return out;
}

// ------------------------------------------------------------------ takes of a performance
export const sampleOf = (state, time) => ({
  t: time,
  x: state.x,
  y: state.y,
  z: state.z,
  yaw: state.yaw,
  speed: state.speed,
});

export function at(samples, time) {
  let lo = 0,
    hi = samples.length - 1;
  if (time <= samples[0].t) return samples[0];
  if (time >= samples[hi].t) return samples[hi];
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].t <= time) lo = mid;
    else hi = mid;
  }
  const a = samples[lo],
    b = samples[hi],
    u = (time - a.t) / (b.t - a.t);
  return Object.fromEntries(Object.keys(a).map((k) => [k, a[k] + (b[k] - a[k]) * u]));
}

// Recording (samples over `duration` seconds) to the item's motion fields: equal time per segment.
export function resample(samples, duration, offset = 0) {
  const segments = clamp(Math.ceil(duration * RATE - 1e-6), 1, MAX_POINTS - 1);
  let travel = 0,
    running = 0;
  for (let i = 1; i < samples.length; i++) {
    const d = Math.hypot(samples[i].x - samples[i - 1].x, samples[i].z - samples[i - 1].z);
    travel += d;
    if (samples[i].speed > 2.4) running += d;
  }
  const moved = travel > 0.02;
  let points = Array.from({ length: segments + 1 }, (_, i) => {
    const q = at(samples, (i * duration) / segments);
    return [round(q.x), round(q.y), round(q.z)];
  });
  if (!moved) points = [points[0], [...points[0]]];
  // facing at the same times as the points, unwrapped, as degrees from the first
  let turns = [0],
    was = at(samples, 0).yaw;
  const first = wrap(was + offset);
  for (let i = 1; i <= segments; i++) {
    const y = at(samples, (i / segments) * duration).yaw;
    turns.push(turns[i - 1] + wrap(y - was));
    was = y;
  }
  turns = turns.map(round);
  return {
    pos: points[0],
    path: points.slice(1, -1),
    end: points.at(-1),
    yaw: round(first),
    turns,
    pose: moved ? (running > travel / 2 ? "Run" : "Walk") : null,
  };
}

// Writes a resampled take onto an item. The action goes: it would override pos/path, and a held or
// stopped body clock (startAt, stopAt) would freeze parts of the take.
export function commit(o, take) {
  unhold(o);
  Object.assign(o, {
    pos: take.pos,
    path: take.path,
    end: take.end,
    yaw: take.yaw,
  });
  delete o.endYaw;
  delete o.turns;
  if (take.turns.some((x) => Math.abs(x) >= 0.5)) o.turns = take.turns;
  if (take.pose === "Run") o.pose = "Run";
  else if (o.pose === "Run" || (take.pose && !o.pose)) o.pose = "Walk";
}

// ------------------------------------------------------------------ cameras
// A copy of the shot seen from a fixed view {pos, aim, lens, focus, roll}, for drawing Play mode. It drops
// what would move the camera or the scene clock, so the items are drawn at exactly the time asked for.
export function viewShot(s, view, { offsets = false } = {}) {
  const lens = clamp(view.lens, 8, 300),
    focus = clamp(view.focus, 0.1, 500),
    out = {
      ...s,
      from: [...view.pos],
      to: [...view.pos],
      aim: [...view.aim],
      endAim: [...view.aim],
      lens,
      endLens: lens,
      focus,
      endFocus: focus,
      roll: view.roll || 0,
      ease: "Hold",
    };
  delete out.follow;
  if (s.cine) {
    out.cine = { ...s.cine, moves: [], keys: [], focusMode: "Manual", rig: "Tripod" };
    delete out.cine.freeze;
    if (!offsets) for (const k of ["x", "y", "lead"]) delete out.cine[k];
  }
  return out;
}

// The shot camera as it would frame the live character (follow, moves and focus included).
export function framing(s, index, state, t, aspect, sensor) {
  const here = [state.x, state.y, state.z],
    items = s.items.map((o, n) =>
      n === index ? unhold({ ...o, path: Array(N - 1).fill(here), end: here }) : o,
    ),
    a = sample({ ...s, items }, liveTime(t), aspect, sensor);
  return { pos: a.pos, aim: a.aim, lens: a.lens, focus: a.focus, roll: a.roll };
}

// Third person: behind the character, or over the right shoulder. Walls pull the camera in.
export function orbit(state, { yaw, pitch, dist, shoulder }, nav, scale = 1, sensor = 36) {
  const c = yaw * RAD,
    q = pitch * RAD,
    reach = shoulder ? dist * 0.65 : dist,
    target = [state.x, state.y + (shoulder ? 1.5 : 1.2) * scale, state.z];
  if (shoulder) {
    target[0] -= Math.cos(c) * 0.55 * scale;
    target[2] += Math.sin(c) * 0.55 * scale;
  }
  const back = [-Math.sin(c) * Math.cos(q), Math.sin(q), -Math.cos(c) * Math.cos(q)],
    point = (d) => target.map((v, i) => v + back[i] * d);
  let d = reach;
  if (nav)
    for (let k = 0.15; k <= reach; k += 0.15) {
      const [x, y, z] = point(k);
      if (nav.blocked(x, z, y - 0.5, 0.12)) {
        d = Math.max(0.3, k - 0.15);
        break;
      }
    }
  const pos = point(d),
    ground = nav ? nav.heightAt(pos[0], pos[2], target[1], 0) : state.y;
  pos[1] = Math.max(pos[1], (Number.isFinite(ground) ? ground : state.y) + 0.2);
  return { pos, aim: target, lens: ((shoulder ? 32 : 28) * sensor) / 36, focus: d };
}

// Fly camera: {pos, yaw, pitch, lens}
export function direction(yaw, pitch) {
  const c = yaw * RAD,
    q = pitch * RAD;
  return [Math.sin(c) * Math.cos(q), Math.sin(q), Math.cos(c) * Math.cos(q)];
}
export function fly(cam, input, dt) {
  const d = direction(cam.yaw, cam.pitch),
    c = cam.yaw * RAD,
    right = [-Math.cos(c), 0, Math.sin(c)],
    v = (input.run ? 9 : 2.5) * dt;
  return {
    ...cam,
    pos: cam.pos.map((p, i) =>
      clamp(p + v * (d[i] * input.y + right[i] * input.x + (i === 1 ? input.up : 0)), -999, 999),
    ),
  };
}
export function flyFrom(view) {
  const [x, y, z] = view.aim.map((v, i) => v - view.pos[i]);
  return {
    pos: [...view.pos],
    yaw: Math.atan2(x, z) / RAD,
    pitch: Math.atan2(y, Math.hypot(x, z)) / RAD,
    lens: view.lens,
  };
}
// The view of a fly camera; focus on `subject` when it is in front, else 5 m.
export function flyView(cam, subject) {
  const d = direction(cam.yaw, cam.pitch);
  let focus = subject ? d.reduce((a, v, i) => a + v * (subject[i] - cam.pos[i]), 0) : 5;
  if (focus < 0.5) focus = 5;
  return { pos: cam.pos, aim: cam.pos.map((v, i) => v + d[i] * focus), lens: cam.lens, focus };
}

const r3 = (a) => a.map((v) => Math.round(v * 1000) / 1000);
// Write the view as the shot's start or end. Moves, Bezier keys and framing offsets would shift it, so they go.
export function setCamera(s, which, view) {
  const t = which === "start" ? 0 : 1,
    follow = s.items[s.follow],
    delta = follow
      ? position(follow, sceneTime(s, t)).map((v, i) => v - follow.pos[i])
      : [0, 0, 0],
    removed = [];
  if (s.cine) {
    if (s.cine.moves?.length) removed.push("moves");
    if (s.cine.keys?.length) removed.push("Bézier keys");
    s.cine = { ...s.cine, moves: [], keys: [], focusMode: "Manual" };
    for (const k of ["x", "y", "lead"]) delete s.cine[k];
  }
  const pos = r3(view.pos.map((v, i) => v - delta[i])),
    aim = r3(view.aim.map((v, i) => v - delta[i])),
    lens = clamp(view.lens, 8, 300),
    focus = Math.round(clamp(view.focus, 0.1, 500) * 100) / 100;
  if (which === "start") Object.assign(s, { from: pos, aim, lens, focus });
  else {
    Object.assign(s, { to: pos, endAim: aim, endLens: lens, endFocus: focus });
    if (s.ease === "Hold") s.ease = "Smooth";
  }
  s.roll = 0;
  return removed;
}

export function uniqueName(takes, name, skip = -1) {
  const used = new Set((takes || []).filter((_, n) => n !== skip).map((a) => a.name));
  let out = name,
    n = 2;
  while (used.has(out)) out = name + " " + n++;
  return out;
}
export function addCamera(s, name, view) {
  const v = viewShot(s, view);
  v.ease = s.ease;
  v.from = v.to = r3(v.from);
  v.aim = v.endAim = r3(v.aim);
  v.focus = v.endFocus = Math.round(v.focus * 100) / 100;
  if (s.cine?.freeze != null) v.cine.freeze = s.cine.freeze;
  const label = uniqueName(s.takes, String(name || "Camera").trim().slice(0, 70) || "Camera");
  (s.takes ??= []).push({ name: label, camera: snapshot(v) });
  return label;
}

// Take k becomes the shot camera; the camera it replaces takes its place in the list.
export function swapTake(s, k) {
  const next = s.takes?.[k];
  if (!next) throw Error("Unknown take");
  const previous = snapshot(s);
  restore(s, next.camera);
  s.takes[k] = { name: uniqueName(s.takes, "Previous camera", k), camera: previous };
}

// The shot camera and every take as separate shots, at most nine.
export function cameras(s) {
  return [
    { name: "Shot camera", shot: s },
    ...(s.takes || []).slice(0, MAX_CAMERAS - 1).map((a) => {
      const shot = { ...s };
      restore(shot, a.camera);
      return { name: a.name, shot };
    }),
  ];
}
export function gridLayout(n) {
  const cols = Math.ceil(Math.sqrt(n));
  return { cols, rows: Math.ceil(n / cols) };
}
