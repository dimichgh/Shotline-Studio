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
