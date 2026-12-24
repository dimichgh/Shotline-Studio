import {
  actions,
  limits,
  assignAction,
  duration as actionDuration,
  contacts,
  motion,
  actionPosition,
} from "./dist/actions.js";
import {
  catalog,
  bodies,
  glass,
  framing,
  stocks,
  moves,
} from "./dist/catalog.js";
import {
  frameAction,
  sceneTime,
  cameraData,
  report,
  direct,
  take,
  brief,
} from "./dist/cine.js";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { work, url } from "./server.js";
import { item, demo, clone, validate, total } from "./dist/model.js";
import { kits, pieces, presets as worlds, worldDefaults } from "./dist/env.js";
import { sets, lights, lookPresets, lookKeys, defaultStreet } from "./dist/world.js";
import {
  actionAudio,
  cue,
  tracks,
  poses,
  moods,
  effects,
  controls,
  presets,
} from "./dist/performance.js";
async function api(path, data) {
  let response = await fetch(
    url + "/api/" + path,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
          signal: AbortSignal.timeout(1200000),
        }
      : {},
  );
  let result = await response.json();
  if (!response.ok) throw Error(result.error);
  return result;
}
async function ensure() {
  let info = await api("info").catch(() => null);
  if (!info) {
    let child = spawn(
      process.execPath,
      [fileURLToPath(new URL("./server.js", import.meta.url))],
      { detached: true, stdio: "ignore" },
    );
    child.unref();
    for (let i = 0; i < 60 && !info; i++) {
      await new Promise((r) => setTimeout(r, 100));
      info = await api("info").catch(() => null);
    }
  }
  if (info?.name !== "Shotline" || info.home !== work)
    throw Error(
      "Local studio port occupied or unavailable. Check SHOTLINE_PORT and SHOTLINE_HOME.",
    );
}
const str = { type: "string" },
  num = { type: "number" },
  bool = { type: "boolean" },
  obj = { type: "object" },
  arr = { type: "array" },
  int = { type: "integer", minimum: 0 },
  vec = { ...arr, items: num, minItems: 3, maxItems: 3 },
  choice = (values) => ({ ...str, enum: values });
let specs = [];
function tool(name, description, properties = {}, required = [], read = false) {
  specs.push({
    name,
    description,
    inputSchema: {
      type: "object",
      properties: read ? properties : { ...properties, revision: int },
      required,
      additionalProperties: false,
    },
    annotations: { readOnlyHint: read },
  });
}
const shot = { shot: int },
  actor = { ...shot, actor: int },
  time = { start: num, duration: num },
  audio = {
    ...shot,
    ...time,
    actor: int,
    gain: num,
    pan: num,
    fadeIn: num,
    fadeOut: num,
    duck: num,
    xyz: vec,
    automation: arr,
    source: str,
    loop: bool,
  };
tool(
  "project_read",
  "Get the live project, zero-based shots and object indices. Binary assets elided unless includeMedia=true.",
  { includeMedia: bool },
  [],
  true,
);
tool(
  "project_create",
  "Replace live project with a new single-shot project or an entire supplied project. First read and supply the current revision.",
  { name: str, project: obj },
  ["revision"],
);
tool(
  "scene_create",
  "Append a shot copied from the specified shot or last shot. Optional shot fields override the copy.",
  { ...shot, name: str, settings: obj },
);
tool(
  "actor_add",
  "Add a character or prop. Actors face +Z. Positions in meters, Y up.",
  {
    ...shot,
    type: choice(["Actor", "Explorer", "Rock", "Wall", "Crate", "Lander", "Prop"]),
    pos: vec,
    yaw: num,
    scale: num,
    name: str,
    look: obj,
  },
);
tool(
  "action_catalog",
  "List body actions, default options, units and allowed ranges.",
  {},
  [],
  true,
);
tool(
  "actor_action",
  "Direct one staged action from an Actor’s opening position along its yaw. Lengths in meters, times in seconds. Fit extends short shots. Use frame=true to fit the camera. Set sound=true for synchronized action cues. None restores normal blocking.",
  {
    ...actor,
    kind: choice(["None", ...Object.keys(actions)]),
    options: obj,
    fit: bool,
    frame: bool,
    sound: bool,
  },
  ["actor", "kind"],
);
tool(
  "action_sample",
  "Inspect procedural body motion at shot seconds. Root is world meters, limbs are local rig targets. Includes cue times.",
  { ...actor, seconds: num },
  ["actor"],
  true,
);
tool(
  "actor_set_pose",
  "Set detailed Actor pose and optional joint angles in degrees, e.g. leftArm, rightElbow, leftKnee.",
  { ...actor, pose: choice(poses), joints: obj },
  ["actor", "pose"],
);
tool(
  "actor_animate",
  "Set start, end, intermediate XYZ path or facing angles. stopAt (0..1 of the shot): the body stops dead mid-move while the face goes on; startAt = stopAt holds one instant. turns: facing along a path, degrees from yaw at even times, first 0 (replaces endYaw). jointKeys [{at 0..1, values: {leftArm: -150, leftElbow, leftSway...}}]: arms moved over time, in degrees. ice {from, to, start, end}: a clear coat of ice climbs the body, 0 soles to 1 over the head.",
  {
    ...actor,
    startAt: num,
    stopAt: num,
    ice: obj,
    pos: vec,
    end: vec,
    path: { ...arr, items: vec },
    yaw: num,
    endYaw: num,
    turns: arr,
    jointKeys: arr,
  },
  ["actor"],
);
tool(
  "face_keyframe",
  "Add or replace an Actor expression at a normalized shot time. Values from -1 to 1 override the preset.",
  {
    ...actor,
    at: num,
    mood: choice(Object.keys(moods)),
    values: {
      type: "object",
      properties: Object.fromEntries(controls.map((k) => [k, num])),
      additionalProperties: false,
    },
  },
  ["actor", "at", "mood"],
);
tool("camera_create", "Set camera endpoints, look targets, roll and easing.", {
  ...shot,
  from: vec,
  to: vec,
  aim: vec,
  endAim: vec,
  roll: num,
  ease: choice(["Linear", "Smooth", "Hold"]),
});
tool(
  "camera_set_lens",
  "Set millimeters, f-stop, radial distortion and vignette.",
  { ...shot, lens: num, endLens: num, stop: num, dist: num, vig: num },
);
tool(
  "camera_rack_focus",
  "Set start and end focus distance in meters.",
  { ...shot, focus: num, endFocus: num },
  ["focus", "endFocus"],
);
tool(
  "camera_follow_actor",
  "Follow subject displacement. Use enabled=false to unlock.",
  { ...actor, enabled: bool },
  ["actor"],
);
tool("lighting_set", "Set environment and key light.", {
  ...shot,
  keyPower: num,
  fillPower: num,
  light: choice(lights),
  set: choice(sets),
  street: {
    type: "object",
    description:
      "Street set only. road: [near z, far z] of the asphalt in meters (the street runs along X); pavement: width beyond each curb; curb: height; lamps: street lamps on/off. Defaults " +
      JSON.stringify(defaultStreet),
  },
  world: {
    type: "object",
    description:
      "World set only: {preset, pieces: [{kind, pos, yaw, scale, options}], base, fog, sky}. See world_catalog; world_piece places single pieces.",
  },
});
tool(
  "world_catalog",
  "List world presets and the kits of pieces (buildings, market, bridge, rooms...) with size in meters and default options.",
  {},
  [],
  true,
);
tool(
  "world_piece",
  "Add, change or remove one piece of a shot's world (switches the shot to the World set). Add needs kind; Change and Remove need index into world.pieces. Preset pieces are fixed; your own pieces are added to them.",
  { ...shot, action: choice(["Add", "Change", "Remove"]), index: int, kind: choice(Object.keys(pieces)), pos: vec, yaw: num, scale: num, options: obj },
  ["action"],
);
tool(
  "actor_look",
  "Set an Actor's look: preset (" +
    Object.keys(lookPresets).join(", ") +
    ") plus overrides. Colors are #rrggbb; scarf and hat may be null. Fields: " +
    Object.keys(lookKeys).join(", ") +
    ". Pass look: null to restore the default.",
  { ...actor, look: { type: ["object", "null"] } },
  ["actor", "look"],
);
tool(
  "annotation_read",
  "Read normalized pen, arrow, mask and path annotations.",
  shot,
  [],
  true,
);
tool(
  "motion_path_apply",
  "Apply 3D intermediate points or reuse an existing drawn Path annotation by mark index.",
  { ...actor, path: { ...arr, items: vec }, mark: int },
  ["actor"],
);
tool(
  "dialogue_add",
  "Synthesize and embed a voice, attach to a character and optionally fit shot to line. Seconds relative to shot.",
  { ...audio, text: str, voice: str, rate: num, fit: bool },
  ["actor", "text"],
);
tool(
  "sound_place",
  "Place a prerecorded audio data URI or synthesized spatial cue. Negative actor index is unnecessary. Use xyz or actor.",
  { ...audio, kind: choice(presets), track: choice(tracks), interval: num },
  ["kind"],
);
tool(
  "music_add",
  "Add a Score, Drone or embedded File with fades, sidechain ducking and gain/pan keyframes.",
  { ...audio, kind: choice(["Score", "Drone", "File"]) },
);
tool(
  "effect_add",
  "Add a timed VFX layer at normalized screen x,y. Amount 0 to 2.",
  { ...shot, ...time, kind: choice(effects), x: num, y: num, amount: num },
  ["kind"],
);
tool(
  "timeline_edit",
  "Update shot fields, reorder to index or remove. Supply arrays to replace complete audio, fx, items or marks.",
  { ...shot, settings: obj, moveTo: int, remove: bool },
);
tool(
  "continuity_check",
  "Inspect framing and camera-axis crossings.",
  {},
  [],
  true,
);
for (let [k, d] of Object.entries({
  frame_render: "Render and return a still at absolute seconds.",
  animatic_export: "Render synchronized H.264/AAC MP4.",
  ai_reference_export:
    "Save structured model references and clean/marked images.",
  stems_export: "Export mix and five stereo WAV tracks.",
}))
  tool(
    k,
    d,
    k === "frame_render"
      ? { seconds: num, width: int, marked: bool, depth: bool }
      : k === "animatic_export"
        ? { width: int, marked: bool }
        : {},
  );

tool(
  "camera_catalog",
  "Read exact profile names and movement defaults. Supply a category for full coefficients.",
  { category: choice(Object.keys(catalog)) },
  [],
  true,
);
tool(
  "camera_direct",
  "Set a shot’s camera package and framing. Movement start/end are shot-local seconds. Otherwise durations weight a sequential stack. Amounts use meters, degrees or factors. Set keepFov to match angle of view when changing formats.",
  {
    ...actor,
    body: choice(Object.keys(bodies)),
    glass: choice(Object.keys(glass)),
    stock: choice(Object.keys(stocks)),
    framing: choice(Object.keys(framing)),
    rig: choice(["Tripod", "Shoulder", "Handheld", "Steadicam", "Gimbal"]),
    focusMode: choice(["Eye", "Subject", "Manual"]),
    lens: num,
    endLens: num,
    stop: num,
    focus: num,
    endFocus: num,
    roll: num,
    iso: num,
    temperature: num,
    ev: num,
    shutter: num,
    motionSamples: int,
    stabilize: num,
    seed: int,
    keepFov: bool,
    lead: num,
    headroom: num,
    x: num,
    y: num,
    grain: num,
    bloom: num,
    halation: num,
    diffusion: num,
    fringe: num,
    squeeze: num,
    breathing: num,
    readout: num,
    flare: num,
    freeze: num,
    moves: {
      ...arr,
      items: {
        type: "object",
        properties: {
          name: choice(Object.keys(moves)),
          amount: num,
          start: num,
          end: num,
          duration: num,
          ease: choice(["Smooth", "Linear", "In", "Out"]),
        },
        required: ["name"],
        additionalProperties: false,
      },
    },
  },
);
tool(
  "camera_curve",
  "Replace Bézier path keys. at is normalized 0–1, handles are absolute world positions. Empty list restores the base path.",
  {
    ...shot,
    keys: {
      ...arr,
      items: {
        type: "object",
        properties: {
          at: num,
          pos: vec,
          aim: vec,
          in: vec,
          out: vec,
          aimIn: vec,
          aimOut: vec,
          lens: num,
          focus: num,
          roll: num,
        },
        required: ["at", "pos", "aim"],
        additionalProperties: false,
      },
    },
  },
  ["keys"],
);
tool(
  "camera_sample",
  "Get evaluated camera intrinsics, transforms, screen anchors and model direction at a shot-local time in seconds.",
  { ...shot, seconds: num, width: int },
  [],
  true,
);
tool(
  "camera_take",
  "Save or recall a named non-destructive camera variant. Does not duplicate scene geometry or audio.",
  { ...shot, name: str, action: choice(["Save", "Restore", "Delete"]) },
  ["name", "action"],
);
tool(
  "camera_review",
  "Find first risky frame for focus, axis, composition, occlusion, collision and speed. Read-only.",
  {},
  [],
  true,
);
tool(
  "camera_coverage",
  "Create named framing alternatives in the shot’s take library while keeping its current camera. Does not change timeline duration.",
  { ...actor, frames: { ...arr, items: choice(Object.keys(framing)) } },
  ["frames"],
);
tool(
  "passes_export",
  "Write the whole sequence as RGB, depth, IDs, camera matrices, geometric vectors, estimated image flow and validity masks. Defaults to 640 px wide.",
  { width: int },
);
function compact(v) {
  return JSON.parse(
    JSON.stringify(v, (k, x) =>
      typeof x === "string" && x.startsWith("data:")
        ? "[embedded " + x.length + " characters]"
        : x,
    ),
  );
}
async function call(name, args) {
  await ensure();
  let spec = specs.find((t) => t.name === name);
  if (!spec) throw Error("Unknown tool");
  for (let k of spec.inputSchema.required)
    if (args[k] == null) throw Error("Required: " + k);
  for (let k in args)
    if (!Object.hasOwn(spec.inputSchema.properties, k))
      throw Error("Unexpected " + k);
  let { project: p, revision } = await api("live");
  let { shot = 0, actor, revision: expected, ...fields } = args;
  if (expected != null && expected !== revision)
    throw Error("Stale revision. Call project_read.");
  if (name === "world_catalog")
    return {
      defaults: worldDefaults,
      presets: Object.fromEntries(Object.entries(worlds).map(([k, w]) => [k, { base: w.base, pieces: w.pieces.length }])),
      kits: Object.fromEntries(Object.entries(kits).map(([k, kit]) => [k, Object.fromEntries(Object.entries(kit).map(([n, q]) => [n, { size: q.size, options: q.options }]))])),
    };
  if (name === "action_catalog")
    return Object.fromEntries(
      Object.entries(actions).map(([kind, defaults]) => [
        kind,
        {
          defaults,
          units: "meters and seconds",
          bounds: Object.fromEntries(
            Object.keys(defaults).map((k) => [k, limits(kind, k)]),
          ),
        },
      ]),
    );
  if (name === "action_sample") {
    const s = p.shots[shot],
      o = s?.items[actor],
      sec = fields.seconds ?? 0;
    if (!o?.action || !Number.isFinite(sec) || sec < 0 || sec > s.duration)
      throw Error("Choose an action and a valid time");
    const t = sceneTime(s, sec / s.duration);
    return {
      revision,
      kind: o.action.kind,
      duration: actionDuration(o.action),
      contacts: contacts(o.action),
      position: actionPosition(o, t),
      state: motion(o, t),
    };
  }
  if (name === "camera_catalog")
    return fields.category
      ? catalog[fields.category]
      : Object.fromEntries(
          Object.entries(catalog).map(([k, v]) => [k, Object.keys(v)]),
        );
  if (name === "camera_review") return report(p);
  if (name === "camera_sample") {
    let s = p.shots[shot],
      w = fields.width ?? 1280;
    if (!s || !w || (fields.seconds ?? 0) < 0 || fields.seconds > s.duration)
      throw Error("Invalid shot, time or width");
    return {
      revision,
      brief: brief(s, p),
      camera: cameraData(
        s,
        (fields.seconds ?? 0) / s.duration,
        p,
        w,
        Math.round(w / p.aspect.split(":").reduce((a, b) => a / b) / 2) * 2,
      ),
    };
  }
  if (name === "project_read")
    return {
      revision,
      url: url + "/?live",
      project: args.includeMedia ? p : compact(p),
    };
  if (
    name.endsWith("_export") ||
    name === "frame_render" ||
    name === "continuity_check"
  )
    return api("render", { ...fields, task: name, revision });
  let s = p.shots[shot],
    o = s?.items[actor];
  if (name === "annotation_read") return { revision, marks: s.marks };
  if (name === "project_create") {
    p = fields.project || {
      ...clone(demo),
      name: fields.name || "Untitled",
      shots: [
        {
          ...clone(demo.shots[0]),
          items: [],
          name: "Opening",
          prompt: "",
          set: "Studio",
        },
      ],
    };
  } else if (name === "scene_create") {
    let base = clone(p.shots[args.shot ?? p.shots.length - 1]);
    p.shots.push({
      ...base,
      marks: [],
      audio: [],
      fx: [],
      name: fields.name || "New shot",
      ...fields.settings,
    });
  } else if (name === "actor_add") {
    let { type = "Actor", pos = [0, 0, 0], ...other } = fields;
    s.items.push({ ...item(type), pos, end: [...pos], ...other });
    actor = s.items.length - 1;
  } else if (name === "actor_action") {
    assignAction(s, o, fields.kind, fields.options, fields.fit);
    if (fields.frame && o.action) frameAction(s, p, actor);
    if (fields.sound || s.audio?.some((c) => c.actionCue && c.actor === actor))
      actionAudio(s, actor);
  } else if (name === "world_piece") {
    const { action, index, ...piece } = fields;
    s.set = "World";
    const list = ((s.world ??= {}).pieces ??= []);
    if (action === "Add") {
      if (!piece.kind) throw Error("Add needs a kind (see world_catalog)");
      list.push(piece);
    } else {
      if (!list[index]) throw Error("No world piece at index " + index);
      if (action === "Remove") list.splice(index, 1);
      else {
        if (piece.options && (!piece.kind || piece.kind === list[index].kind)) piece.options = { ...list[index].options, ...piece.options };
        Object.assign(list[index], piece);
      }
    }
  } else if (name === "actor_animate" || name === "actor_set_pose") {
    if (name === "actor_set_pose" && o?.type !== "Actor")
      throw Error("Choose an Actor");
    if (name === "actor_animate" || fields.pose) delete o.action;
    if (fields.endYaw != null && !fields.turns) delete o.turns;
    Object.assign(o, fields);
  } else if (name === "face_keyframe") {
    if (o?.type !== "Actor") throw Error("Choose an Actor");
    o.keys = [...(o.keys || []).filter((k) => k.at !== fields.at), fields].sort(
      (a, b) => a.at - b.at,
    );
  } else if (name === "camera_direct" || name === "camera_curve") {
    direct(s, p, { ...fields, actor });
  } else if (name === "camera_take") {
    take(s, fields.name, fields.action);
  } else if (name === "camera_coverage") {
    for (let frame of fields.frames) {
      let variant = clone(s);
      direct(variant, p, { framing: frame, actor: actor ?? 0, moves: [] });
      take(variant, frame);
      s.takes = variant.takes;
    }
  } else if (name === "actor_look") {
    if (o?.type !== "Actor") throw Error("Choose an Actor");
    if (fields.look === null) delete o.look;
    else o.look = fields.look;
  } else if (name === "camera_follow_actor") {
    if (fields.enabled === false) delete s.follow;
    else s.follow = actor;
  } else if (name.startsWith("camera_") || name === "lighting_set") {
    if (fields.lens != null && fields.endLens == null)
      fields.endLens = fields.lens;
    Object.assign(s, fields);
  } else if (name === "motion_path_apply") {
    delete o.action;
    if (fields.mark != null) {
      let m = s.marks[fields.mark],
        a = s.items[m.object];
      if (m.tool !== "Path" || !a)
        throw Error("Choose a path with a source actor");
      Object.assign(o, clone({ pos: a.pos, path: a.path, end: a.end }));
    } else {
      if (!fields.path) throw Error("Provide path or mark");
      o.path = fields.path;
    }
  } else if (name === "effect_add")
    (s.fx ??= []).push({
      start: 0,
      duration: s.duration,
      x: 0.5,
      y: 0.5,
      amount: 1,
      ...fields,
    });
  else if (["music_add", "sound_place", "dialogue_add"].includes(name)) {
    let track =
        name === "music_add"
          ? "Music"
          : name === "dialogue_add"
            ? "Dialogue"
            : fields.track || "Effects",
      c = { ...cue(track, 0, s.duration), ...fields, actor: actor ?? -1 };
    if (name === "dialogue_add") {
      if (!o) throw Error("Choose a source actor");
      Object.assign(
        c,
        await api("voice", {
          text: fields.text,
          voice: fields.voice,
          rate: fields.rate,
        }),
      );
      if (fields.fit !== false)
        s.duration = Math.max(s.duration, c.start + c.duration + 0.2);
    }
    if (c.source && name !== "dialogue_add") c.kind = "File";
    (s.audio ??= []).push(c);
  } else if (name === "timeline_edit") {
    if (!s) throw Error("Unknown shot");
    Object.assign(s, fields.settings || {});
    if (fields.remove) p.shots.splice(shot, 1);
    else if (fields.moveTo != null)
      p.shots.splice(fields.moveTo, 0, p.shots.splice(shot, 1)[0]);
  }
  validate(p);
  let result = await api("live", { project: p, revision });
  return {
    ...result,
    actor,
    shots: p.shots.length,
    seconds: total(p),
    url: url + "/?live",
  };
}
const srv = new Server(
  { name: "shotline", version: "3.1.0" },
  { capabilities: { tools: {} } },
);
srv.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: specs }));
srv.setRequestHandler(CallToolRequestSchema, async (r) => {
  try {
    let result = await call(r.params.name, r.params.arguments || {}),
      content = [{ type: "text", text: JSON.stringify(result) }];
    if (r.params.name === "frame_render")
      content.push({
        type: "image",
        mimeType: "image/png",
        data: readFileSync(result.output.files[0]).toString("base64"),
      });
    return { content };
  } catch (e) {
    return { isError: true, content: [{ type: "text", text: e.message }] };
  }
});
await srv.connect(new StdioServerTransport());
