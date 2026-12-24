import { plasticHold } from "./plastic.js";
import { checkAction, actionPosition, contacts, water } from "./actions.js";
export const moods = {
  Neutral: {},
  Joy: { smile: 0.95, squint: 0.38, brow: 0.22, cheek: 0.85 },
  Concern: { inner: 0.92, brow: -0.24, smile: -0.38 },
  Anger: { inner: -0.95, brow: -0.36, squint: 0.46, smile: -0.45, flare: 1 },
  Surprise: { brow: 0.94, wide: 0.86, jaw: 0.75, purse: 0.7 },
  Sadness: { inner: 1, brow: -0.55, smile: -0.86, squint: 0.24 },
  Fear: { inner: 0.65, wide: 0.85, brow: 0.44, jaw: 0.46, smile: -0.5 },
  Suspicion: { asym: 0.92, squint: 0.5, lookX: 0.45, tilt: -0.25 },
  Disgust: { squint: 0.48, flare: 1, smile: -0.54, asym: 0.52, jaw: 0.16 },
};
export const controls = [
  "smile",
  "jaw",
  "purse",
  "brow",
  "inner",
  "asym",
  "squint",
  "wide",
  "blink",
  "lookX",
  "lookY",
  "tilt",
  "turn",
  "nod",
  "cheek",
  "flare",
  "winkL",
  "winkR",
  "sneer",
  "lipPress",
  "press",
];
export const poses = [
  "Idle",
  "Walk",
  "Run",
  "Point",
  "Wave",
  "Reach",
  "Crouch",
  "Hands up",
  "Palms",
];
export const effects = [
  "Embers",
  "Rain",
  "Snow",
  "Smoke",
  "Explosion",
  "Lightning",
  "Lens flare",
  "Grain",
  "Shake",
  "Flash",
];
export const tracks = ["Dialogue", "Music", "Ambience", "Foley", "Effects"];
export const presets = [
  "Voice",
  "Score",
  "Drone",
  "Wind",
  "Footsteps",
  "Impact",
  "Whoosh",
  "Thunder",
  "Splash",
  "Prop report",
  "Chime",
  "File",
];
// stopAt (0..1 of the shot): the body stops dead there, mid-step if need be; the face keeps playing its keys.
// startAt: the body's time never runs before this; startAt = stopAt holds one instant of a move for a whole shot.
export const bodyTime = (o, t) => Math.max(o.startAt ?? 0, Math.min(plasticHold(o, t, "feet"), o.stopAt ?? 1));
export function position(o, t) {
  t = bodyTime(o, t);
  if (o.action) return actionPosition(o, t);
  let arr = [o.pos, ...o.path, o.end],
    f = t * (arr.length - 1),
    n = Math.min(arr.length - 2, Math.floor(f));
  return arr[n].map((x, j) => x + (arr[n + 1][j] - x) * (f - n));
}
// Facing in degrees at shot time t: one sweep from yaw to endYaw, or through `turns`, degrees from yaw at even times
// (first 0), for a walk that turns corners. A staged action keeps the opening yaw.
export function heading(o, t) {
  if (o.action) return o.yaw;
  t = bodyTime(o, t);
  if (!o.turns?.length) return o.yaw + ((o.endYaw ?? o.yaw) - o.yaw) * t;
  const f = t * (o.turns.length - 1),
    n = Math.max(0, Math.min(o.turns.length - 2, Math.floor(f)));
  return o.yaw + o.turns[n] + (o.turns[n + 1] - o.turns[n]) * (f - n);
}
// The whole body tipped about the soles, for losing one's balance: lean [{at, pitch, side}], degrees, in shot time.
// pitch + is forward, side + toward the actor's own right.
export function leanAt(o, t) {
  const k = o.lean;
  if (!k?.length) return { pitch: 0, side: 0 };
  const n = k.findIndex((q) => q.at > t),
    b = k[n < 0 ? k.length - 1 : n],
    a = k[n < 0 ? k.length - 1 : Math.max(0, n - 1)],
    f = b.at > a.at ? Math.max(0, Math.min(1, (t - a.at) / (b.at - a.at))) : 0,
    u = f * f * (3 - 2 * f),
    mix = (c) => (a[c] || 0) + ((b[c] || 0) - (a[c] || 0)) * u;
  return { pitch: mix("pitch"), side: mix("side") };
}
export const jointNames = ["leftArm", "rightArm", "leftElbow", "rightElbow", "leftSway", "rightSway", "leftLeg", "rightLeg", "leftKnee", "rightKnee", "leftWrist", "rightWrist", "leftOut", "rightOut", "leftPoint", "rightPoint", "waist", "waistSide", "waistTurn"];
const waistNames = ["waist", "waistSide", "waistTurn"];
export const usesWaist = (o) => [o.joints, ...(o.jointKeys || []).map((k) => k.values)].some((v) => v && waistNames.some((k) => v[k] != null));
const partOf = { Arm: "shoulder", Elbow: "elbow", Sway: "elbow", Out: "shoulder", Point: "wrist", Wrist: "wrist", Leg: "hip", Knee: "knee", waist: "hip", waistSide: "hip", waistTurn: "hip" };
// Joint angles at shot time t: `joints`, then `jointKeys` [{at, values}] on top. Like the face they run in shot time,
// so an arm can go on moving after stopAt has stopped the walk.
export function jointsAt(o, t) {
  if (!o.plastic) return jointsFree(o, t);
  const out = {}, all = {};
  for (const [name, part] of Object.entries(partOf)) all[name] = jointsFree(o, plasticHold(o, t, part));
  for (const k of jointNames) { const v = all[k.replace(/^(left|right)/, "")][k]; if (v != null) out[k] = v; }
  return out;
}
function jointsFree(o, t) {
  const base = o.joints || {},
    keys = o.jointKeys;
  if (!keys?.length) return base;
  const n = keys.findIndex((k) => k.at > t),
    b = keys[n < 0 ? keys.length - 1 : n],
    a = n > 0 ? keys[n - 1] : b;
  let u = a === b ? 0 : (t - a.at) / (b.at - a.at);
  u = u * u * (3 - 2 * u);
  const out = { ...base };
  for (const k of new Set([...Object.keys(a.values), ...Object.keys(b.values)])) {
    const x = a.values[k] ?? base[k] ?? 0,
      y = b.values[k] ?? base[k] ?? 0;
    out[k] = x + (y - x) * u;
  }
  return out;
}
export function faceAt(o, t) {
  t = plasticHold(o, t, "face");
  const get = (k) => ({ ...moods[k.mood || "Neutral"], ...k.values });
  let keys = [{ at: 0, mood: o.mood, values: o.face }, ...(o.keys || [])].sort(
      (a, b) => a.at - b.at,
    ),
    n = keys.findIndex((k) => k.at > t);
  let a = keys[n < 0 ? keys.length - 1 : n - 1],
    b = n < 0 ? a : keys[n],
    u = a === b ? 0 : (t - a.at) / (b.at - a.at);
  u = u * u * (3 - 2 * u);
  let x = get(a),
    y = get(b);
  return Object.fromEntries(
    controls.map((k) => [k, (x[k] || 0) * (1 - u) + (y[k] || 0) * u]),
  );
}
export function cue(track, start = 0, duration = 2) {
  return {
    track,
    start,
    duration,
    kind: ["Voice", "Score", "Wind", "Footsteps", "Impact"][
      tracks.indexOf(track)
    ],
    gain: track === "Dialogue" ? 1 : 0.38,
    pan: 0,
    fadeIn: 0.025,
    fadeOut: 0.12,
    actor: -1,
    duck: 0.6,
    text: "",
    automation: [],
  };
}
export function verifyExtras(p) {
  function ok(v, msg) {
    if (!v) throw Error("Invalid " + msg);
  }
  const range = (x, a, b, k) => ok(Number.isFinite(x) && x >= a && x <= b, k);
  for (let s of p.shots) {
    for (let k of ["keyPower", "fillPower"])
      if (s[k] != null) range(s[k], 0, 3, k);
    for (let key of ["audio", "fx"]) ok(Array.isArray(s[key] ?? []), key);
    for (let o of s.items) {
      checkAction(o, s.duration);
      ok(!o.pose || poses.includes(o.pose), "pose");
      ok(Array.isArray(o.keys ?? []), "facial keys");
      for (let k of [
        { at: 0, mood: o.mood, values: o.face },
        ...(o.keys || []),
      ]) {
        range(k.at, 0, 1, "key time");
        ok(!k.mood || Object.hasOwn(moods, k.mood), "expression");
        for (let [n, v] of Object.entries(k.values || {})) {
          ok(controls.includes(n), n);
          range(v, -1, 1, n);
        }
      }
      const angles = (joints) => {
        for (let [k, v] of Object.entries(joints || {})) {
          ok(jointNames.includes(k), "joint");
          range(v, -180, 180, "joint angle");
        }
      };
      angles(o.joints);
      if (o.jointKeys != null) {
        ok(Array.isArray(o.jointKeys) && o.jointKeys.length <= 60, "jointKeys");
        o.jointKeys.forEach((k, i) => {
          range(k.at, 0, 1, "joint key time");
          ok(!i || k.at > o.jointKeys[i - 1].at, "joint keys in time order");
          ok(k.values && typeof k.values === "object", "joint key values");
          angles(k.values);
        });
      }
      if (o.endYaw != null) range(o.endYaw, -360, 360, "endYaw");
      if (o.turns != null) {
        ok(Array.isArray(o.turns) && o.turns.length > 1 && o.turns.length <= 60 && o.turns[0] === 0, "turns");
        o.turns.forEach((x) => range(x, -7200, 7200, "turns"));
      }
      for (const k of ["startAt", "stopAt"]) if (o[k] != null) range(o[k], 0, 1, k);
      if (o.ice != null) {
        ok(o.type === "Actor" && typeof o.ice === "object" && Object.keys(o.ice).every((k) => ["from", "to", "start", "end", "keys"].includes(k)), "ice");
        for (const k of o.ice.keys || []) {
          range(k.at, 0, 1, "ice time");
          range(k.level, 0, 1.4, "ice level");
        }
        for (const k of ["from", "to", "start", "end"]) if (o.ice[k] != null) range(o.ice[k], 0, 1.4, "ice " + k);
      }
    }
    if (s.follow != null)
      ok(Number.isInteger(s.follow) && s.items[s.follow], "follow index");
    for (let c of [...(s.audio || []), ...(s.fx || [])]) {
      range(c.start, 0, 600, "cue start");
      range(c.duration, 0.001, 3600, "cue length");
      if (c.offset != null) range(c.offset, 0, 3600, "offset");
    }
    for (let c of s.audio || []) {
      ok(tracks.includes(c.track) && presets.includes(c.kind), "audio type");
      range(c.gain, 0, 4, "gain");
      range(c.pan, -1, 1, "pan");
      for (let k of ["fadeIn", "fadeOut"]) range(c[k] ?? 0, 0, 3600, k);
      range(c.duck ?? 0, 0, 1, "duck");
      if (c.actor != null && c.actor !== -1)
        ok(Number.isInteger(c.actor) && s.items[c.actor], "audio source");
      if (c.xyz != null)
        ok(
          Array.isArray(c.xyz) &&
            c.xyz.length === 3 &&
            c.xyz.every(Number.isFinite),
          "spatial audio",
        );
      if (c.interval != null) range(c.interval, 0.01, 60, "step interval");
      if (c.text != null) ok(typeof c.text === "string", "clip text");
      if (c.source)
        ok(
          typeof c.source === "string" &&
            /^data:audio\/[\w.+-]+;base64,[A-Za-z0-9+/=]+$/.test(c.source),
          "audio file",
        );
      if (["Voice", "File"].includes(c.kind))
        ok(c.source, "voice or file audio data");
      for (let a of c.automation || []) {
        range(a.at, 0, 3600, "automation time");
        range(a.gain, 0, 4, "automation gain");
        range(a.pan, -1, 1, "automation pan");
      }
    }
    for (let x of s.fx || []) {
      ok(effects.includes(x.kind), "effect");
      range(x.x, 0, 1, "effect x");
      range(x.y, 0, 1, "effect y");
      range(x.amount, 0, 2, "intensity");
    }
  }
}

// Rebuild only the generated cues for this cast member. Imported audio is untouched.
export function actionAudio(s, index) {
  const a = s.items[index]?.action;
  s.audio = (s.audio || []).filter((c) => !c.actionCue || c.actor !== index);
  if (!a) return;
  const add = (kind, at, length, gain = 0.4) => {
    if (at >= s.duration) return;
    const track =
      kind === "Footsteps" ? "Foley" : kind === "Wind" ? "Ambience" : "Effects";
    s.audio.push({
      ...cue(track, at, length),
      actor: index,
      kind,
      actionCue: true,
      gain,
      fadeIn: 0.001,
    });
  };
  if (
    [
      "Jump",
      "Sprint",
      "Stairs up",
      "Stairs down",
      "Crawl",
      "Jump rope",
    ].includes(a.kind)
  )
    add("Footsteps", 0, s.duration);
  else
    for (let t of contacts(a))
      add(
        water(a.kind)
          ? "Splash"
          : a.kind === "Prop recoil"
            ? "Prop report"
            : a.kind === "Throw"
              ? "Whoosh"
              : "Impact",
        t,
        water(a.kind) ? 0.96 : 0.4,
        0.6,
      );
  if (a.kind === "Parachute") add("Wind", 0, s.duration);
  if (["Bar hang", "Rope traverse", "Rope climb", "Kung fu"].includes(a.kind)) {
    for (let j = 0; j < (a.cycles ?? a.steps); j++)
      add("Whoosh", a.period * (j + 0.12), 0.35, 0.24);
  }
}
