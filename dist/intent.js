// What a shot is meant to say, and whether it does.
//
// item.gaze: [{at, target}]   the studio aims head and eyes itself. target: an item's name, [x, y, z], or null (free).
// item.hidden: true           has a place in the scene but isn't drawn: someone who has walked out of frame and is
//                             still being looked at.
// shot.intent: [claims]       written before the blocking, checked against the posed figures:
//   {who, looks: target, from?, to?}                   eyes on it
//   {who, unaware: target, from?, to?}                 never looks near it
//   {who, reaches: target, hand: "left"|"right", ...}  the arm is up and points at it
//   {who, shows: "eyes"|"face"|"left hand"|"right hand"|"feet"|"body", from?, to?}  in frame and not hidden by anyone
//   {apart: [a, b], min}                               metres
//   {close: [a, b]}                                    they are meant to touch (a hug, a hand held)
//   {shy: [a, b]}                                      they never look at each other at the same moment
//   {who, focus: true, from?, to?}                     sharp
//   {order: [event, event, ...]}                       events in this order through the whole project
//     event: {who, does: "steps"|"stops"|"ice"|"ice hand"|"ice face"|"lifts"|"calls"|"leaves", hand?}
// from/to are 0..1 of the shot.
import { position, heading, jointsAt, usesWaist } from "./performance.js";
import { pieces } from "./env.js";
const DEG = 180 / Math.PI;
export const HEAD_TURN = 0.78 * DEG, // degrees at turn 1
  HEAD_NOD = 0.43 * DEG,
  EYE_X = 17, // degrees the iris can travel
  EYE_Y = 11;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  wrap = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
export const EYE = 1.64;
export const does = ["steps", "stops", "ice", "ice hand", "ice face", "lifts", "calls", "leaves"];
export const parts = ["eyes", "face", "left hand", "right hand", "feet", "body"];

export function targetPoint(s, target, t) {
  if (Array.isArray(target)) return target;
  const o = s.items.find((o) => o.name === target);
  if (!o) return null;
  const p = position(o, t);
  if (o.type === "Actor") return eyePoint(o, t);
  if (o.type === "Prop") return [p[0], p[1] + (pieces[o.kind ?? "Snow globe"].size[1] / 2) * o.scale, p[2]];
  return [p[0], p[1] + (o.type === "Actor" || o.type === "Explorer" ? EYE * o.scale : 0.5 * o.scale), p[2]];
}
// Where an actor's eyes are, with the waist bent (a seated figure leaning to a table).
function eyePoint(o, t) {
  const p = position(o, t),
    j = o.action ? {} : jointsAt(o, t),
    h = ((heading(o, t) + (j.waistTurn || 0)) * Math.PI) / 180,
    w = ((j.waist || 0) * Math.PI) / 180,
    front = usesWaist(o) ? 0.108 : 0, // the eyes sit in front of the neck: it matters once the body bends
    f = (Math.sin(w) * 0.719 + Math.cos(w) * front) * o.scale,
    s = -Math.sin(((j.waistSide || 0) * Math.PI) / 180) * 0.719 * o.scale,
    y = 0.921 - Math.sin(w) * front + 0.719 * Math.cos(w) * Math.cos(((j.waistSide || 0) * Math.PI) / 180);
  return [p[0] + Math.sin(h) * f + Math.cos(h) * s, p[1] + y * o.scale, p[2] + Math.cos(h) * f - Math.sin(h) * s];
}
// Face channels that put actor i's eyes on its target at shot time t, or null. The head does most of it, the eyes the
// rest; a change of target takes a third of a second.
export function gazeAt(s, i, t) {
  const o = s.items[i];
  if (!o.gaze?.length || o.type !== "Actor") return null;
  const n = o.gaze.findLastIndex((k) => k.at <= t + 1e-9);
  if (n < 0) return null;
  const aim = (target) => {
    if (target == null) return { turn: 0, nod: 0, lookX: 0, lookY: 0 };
    const p = targetPoint(s, target, t);
    if (!p) return null;
    const a = eyePoint(o, t),
      j = o.action ? {} : jointsAt(o, t),
      // the target seen from the chest: undo the facing, then the bend and the side lean of the waist
      h = (heading(o, t) + (j.waistTurn || 0)) / DEG, w = (j.waist || 0) / DEG, l = (j.waistSide || 0) / DEG,
      [dx, dy, dz] = p.map((x, k) => x - a[k]),
      x0 = dx * Math.cos(h) - dz * Math.sin(h), z0 = dx * Math.sin(h) + dz * Math.cos(h),
      y1 = dy * Math.cos(w) + z0 * Math.sin(w), z = z0 * Math.cos(w) - dy * Math.sin(w),
      x = x0 * Math.cos(l) + y1 * Math.sin(l), y = y1 * Math.cos(l) - x0 * Math.sin(l),
      yaw = Math.atan2(x, z) * DEG,
      pitch = Math.atan2(y, Math.hypot(x, z)) * DEG,
      ex = clamp(yaw * 0.25, -EYE_X * 0.7, EYE_X * 0.7),
      ey = clamp(pitch * 0.4, -EYE_Y * 0.8, EYE_Y * 0.8);
    return { turn: clamp((yaw - ex) / HEAD_TURN, -1.35, 1.35), nod: clamp((ey - pitch) / HEAD_NOD, -1.2, 1.2), lookX: ex / EYE_X, lookY: ey / EYE_Y };
  };
  const to = aim(o.gaze[n].target);
  if (!to) return null;
  let u = n ? clamp(((t - o.gaze[n].at) * s.duration) / 0.33, 0, 1) : 1;
  if (u >= 1) return to;
  const from = aim(o.gaze[n - 1].target) || to;
  u = u * u * (3 - 2 * u);
  return Object.fromEntries(Object.keys(to).map((k) => [k, from[k] + (to[k] - from[k]) * u]));
}
export function verifyIntent(p) {
  const ok = (b, m) => {
    if (!b) throw Error("Invalid " + m);
  };
  for (const s of p.shots) {
    const known = (x) => Array.isArray(x) ? x.length === 3 && x.every(Number.isFinite) : s.items.some((o) => o.name === x);
    for (const o of s.items) {
      for (const k of ["glide", "hops", "seated"]) if (o[k] != null) ok(typeof o[k] === "boolean", k);
      if (o.lean != null) ok(Array.isArray(o.lean) && o.lean.length <= 60 && o.lean.every((k, i) => k.at >= 0 && k.at <= 1 && (!i || k.at > o.lean[i - 1].at) && [k.pitch ?? 0, k.side ?? 0].every((x) => Math.abs(x) <= 90)), "lean");
      if (o.hidden != null) ok(typeof o.hidden === "boolean", "hidden");
      if (o.gaze != null) {
        ok(Array.isArray(o.gaze) && o.gaze.length <= 60, "gaze");
        o.gaze.forEach((k, i) => {
          ok(k.at >= 0 && k.at <= 1 && (!i || k.at > o.gaze[i - 1].at), "gaze time");
          ok(k.target == null || known(k.target), "gaze target " + k.target + " in " + s.name);
        });
      }
    }
    if (s.intent == null) continue;
    ok(Array.isArray(s.intent) && s.intent.length <= 60, "intent");
    for (const c of s.intent) {
      const say = "intent " + JSON.stringify(c) + " in " + s.name;
      if (c.order) {
        ok(Array.isArray(c.order) && c.order.length > 1 && c.order.every((e) => does.includes(e.does) && p.shots.some((q) => q.items.some((o) => o.name === e.who))), say);
        continue;
      }
      if (c.apart) {
        ok(c.apart.length === 2 && c.apart.every(known) && c.min > 0, say);
        continue;
      }
      if (c.close) {
        ok(c.close.length === 2 && c.close.every(known), say);
        continue;
      }
      if (c.shy) {
        ok(c.shy.length === 2 && c.shy.every(known), say);
        continue;
      }
      ok(typeof c.who === "string" && known(c.who), say);
      const kinds = ["looks", "unaware", "reaches", "shows", "focus"].filter((k) => c[k] != null);
      ok(kinds.length === 1, say);
      for (const k of ["looks", "unaware", "reaches"]) if (c[k] != null) ok(known(c[k]), say);
      if (c.shows) ok(parts.includes(c.shows), say);
    }
  }
}
