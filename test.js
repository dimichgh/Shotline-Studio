import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
const home = mkdtempSync(join(tmpdir(), "shotline-test-"));
process.env.SHOTLINE_PORT = "18469";
process.env.SHOTLINE_HOME = home;
const { serve, url } = await import("./server.js"),
  server = serve();
const client = new Client({ name: "shotline-test", version: "1.0" });
try {
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: ["mcp.js"],
      env: { ...process.env },
    }),
  );
  let list = (await client.listTools()).tools;
  console.log(list.length, "MCP tools");
  let tested = new Set();
  async function call(name, args = {}) {
    let r = await client.callTool({ name, arguments: args }, undefined, {
      timeout: 240000,
    });
    assert(!r.isError, r.content[0].text.slice(0, 160));
    tested.add(name);
    return JSON.parse(r.content[0].text);
  }
  let { revision } = await call("project_read");
  await call("project_create", { name: "Test", revision });
  let error = await client.callTool({
    name: "project_create",
    arguments: { revision },
  });
  assert(error.isError);
  await call("actor_add", { type: "Actor", pos: [0, 0, 0] });
  assert((await call("action_catalog")).Sprint.defaults.distance === 100);
  await call("actor_action", {
    actor: 0,
    kind: "Jump",
    frame: true,
    sound: true,
    options: { height: 0.75 },
  });
  assert(
    (await call("action_sample", { actor: 0, seconds: 0.85 })).position[1] >
      0.7,
  );
  await call("actor_look", { actor: 0, look: { preset: "Mila", scarf: null } });
  await call("lighting_set", {
    set: "Street",
    light: "Moonlight",
    street: { road: [-6, 1.5] },
  });
  await call("actor_action", {
    actor: 0,
    kind: "Glass bump",
    sound: true,
    options: { distance: 1.4, steps: 2, slide: 0.2 },
  });
  {
    const plan = (await call("action_catalog"))["Glass bump"].defaults;
    assert.equal(plan.palms, 1);
    const late = await call("action_sample", { actor: 0, seconds: 4.4 });
    assert(late.state.press > 0.999);
    assert(late.contacts.length === 2);
    // a real bump, then the hands search the glass in three more places
    await call("actor_action", {
      actor: 0,
      kind: "Glass bump",
      options: { distance: 1.4, steps: 2, bump: 1, press: 0.2, stare: 0.4, touches: 3, slide: -0.6, hold: 1.8 },
    });
    const search = await call("action_sample", { actor: 0, seconds: 7.4 });
    assert.equal(search.contacts.length, 6);
    assert(search.state.frost.length >= 5);
  }
  await call("actor_action", { actor: 0, kind: "None" });
  await call("actor_set_pose", { actor: 0, pose: "Wave" });
  await call("actor_animate", { actor: 0, end: [0.1, 0, 0] });
  await call("face_keyframe", { actor: 0, at: 0.6, mood: "Joy" });
  await call("camera_create", {
    from: [0, 1.68, 1.4],
    to: [0, 1.68, 1.1],
    aim: [0, 1.63, 0],
    endAim: [0, 1.63, 0],
  });
  await call("camera_set_lens", { lens: 50 });
  await call("camera_rack_focus", { focus: 1.3, endFocus: 1 });
  await call("camera_follow_actor", { actor: 0 });
  await call("lighting_set", { light: "Daylight" });
  {
    const c = await call("world_catalog");
    assert(c.presets["Winter city"].pieces > 50 && c.kits.City.Building);
    await call("lighting_set", { set: "World", light: "Moonlight", world: { preset: "Empty lot" } });
    await call("world_piece", { action: "Add", kind: "Bench", pos: [1, 0, -2] });
    await call("world_piece", { action: "Add", kind: "Street lamp", pos: [-1, 0, -2] });
    await call("world_piece", { action: "Change", index: 0, yaw: 90, options: { length: 2.4 } });
    await call("world_piece", { action: "Remove", index: 1 });
    const w = (await call("project_read")).project.shots[0].world;
    assert.deepEqual(w.pieces, [{ kind: "Bench", pos: [1, 0, -2], yaw: 90, options: { length: 2.4 } }]);
    await call("actor_animate", { actor: 0, stopAt: 0.5, ice: { from: 0, to: 1 }, jointKeys: [{ at: 0, values: {} }, { at: 1, values: { leftArm: -150, leftSway: 20 } }] });
    await call("frame_render", { width: 320, seconds: 0 });
    await call("lighting_set", { set: "Studio", light: "Daylight" });
  }
  await call("annotation_read");
  await call("motion_path_apply", { actor: 0, path: [[0.08, 0, 0]] });
  await call("timeline_edit", { settings: { duration: 1 } });
  await call("dialogue_add", { actor: 0, text: "Hello." });
  await call("sound_place", { track: "Foley", kind: "Footsteps" });
  await call("music_add", { gain: 0.25 });
  await call("effect_add", { kind: "Snow" });
  await call("scene_create", { name: "Cut" });
  await call("timeline_edit", { shot: 1, remove: true });
  await call("continuity_check");
  let names = await call("camera_catalog");
  assert(
    names.moves.length >= 50 &&
      names.bodies.length >= 25 &&
      names.glass.length >= 30 &&
      names.framing.length >= 20,
  );
  await call("camera_take", { action: "Save", name: "base" });
  await call("camera_direct", {
    actor: 0,
    body: "ARRI ALEXA 35",
    glass: "Anamorphic 50",
    framing: "Medium",
    shutter: 90,
    readout: 0,
    motionSamples: 2,
    moves: [
      { name: "Orbit left", amount: -35 },
      { name: "Dolly in", amount: 0.3 },
    ],
  });
  await call("camera_curve", {
    keys: [
      {
        at: 0.5,
        pos: [0.2, 1.61, 2.9],
        aim: [0, 1.6, 0],
        out: [0.45, 1.65, 2.9],
      },
    ],
  });
  let d = await call("camera_sample", { seconds: 0.25 });
  assert(d.camera.K.length === 9 && d.camera.world.length === 16);
  await call("camera_coverage", { actor: 0, frames: ["Close-up", "Cowboy"] });
  await call("camera_review");
  await call("camera_take", { action: "Restore", name: "base" });
  await call("timeline_edit", { settings: { duration: 0.25 } });
  let passes = await call("passes_export", { width: 160 });
  assert.equal(passes.output.count, 6);
  for (let dir of ["motion", "flow"]) {
    let raw = readFileSync(join(passes.output.directory, dir, "000000.flo"));
    assert.equal(raw.toString("ascii", 0, 4), "PIEH");
    assert(raw.subarray(12).some((x) => x));
  }
  await call("timeline_edit", { settings: { duration: 1 } });

  let file = (await call("frame_render", { width: 480 })).output.files[0];
  assert(readFileSync(file).length > 1000);
  let stems = (await call("stems_export")).output.files;
  assert.equal(stems.length, 6);
  assert(
    readFileSync(stems[1])
      .subarray(44)
      .some((x) => x),
  );
  let video = (await call("animatic_export", { width: 480 })).output.files[0];
  let info = execFileSync("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "stream=codec_name",
    video,
  ]).toString();
  assert(info.includes("aac") && info.includes("h264"));
  let pack = JSON.parse(
    readFileSync((await call("ai_reference_export")).output.files[0]),
  );
  assert(pack.shots[0].audio.length === 3);
  assert.equal(tested.size, list.length);
  console.log(
    "All tools passed, including stale revision rejection, speech, stems, PNG, MP4 and references",
  );
} finally {
  await client.close();
  await (await import("./engine.js")).close();
  server.close();
  rmSync(home, { recursive: true, force: true });
}
