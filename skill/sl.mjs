#!/usr/bin/env node
// sl: drive the local Shotline Studio from a shell or an agent.
// Every command prints one JSON object (except `help`). Paths are written where you ask, never into dist/.
//
//   sl status                          service, revision, and a one-line-per-shot summary of the live project
//   sl tools                           MCP tool names with their argument names
//   sl call <tool> ['{json}']          call any MCP tool (project_create gets the live revision automatically)
//   sl load <project.json>             replace the live project (the old one is saved to studio/backups/ first)
//   sl save <out.json>                 write the live project to a file
//   sl frame <sec> [--width W] [--out f.png] [--marked] [--depth] [--file project.json]
//   sl sheet <s1,s2,...> --out sheet.jpg [--width W] [--cols N] [--file project.json]
//   sl animatic --out film.mp4 [--width W] [--marked] [--file project.json]
//   sl refs --out dir [--file project.json]      AI reference pack, unpacked (first/last frames, depth, masks)
//   sl cameras <sec> [--width W] [--out f.png] [--file project.json]   the shot camera and its takes in one grid
//   sl review [--file project.json]    camera_review: focus, axis, composition, occlusion, speed
//   sl wardrobe [--file project.json]  each named actor must keep one look within a scene (shot.scene label)
//   sl restart                         restart the service after changing dist/*.js or server code
//   sl open                            open the live editor in the browser
//
// --file renders a project file in a private headless session (cli.js), leaving the live project alone.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync, rmSync } from "node:fs";
import { execFileSync, spawn } from "node:child_process";
import { dirname, join, resolve, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";

const STUDIO = resolve(process.env.SHOTLINE_STUDIO || join(dirname(fileURLToPath(import.meta.url)), "..")),
  PORT = Number(process.env.SHOTLINE_PORT || 8467),
  URL = "http://127.0.0.1:" + PORT;
const [cmd = "help", ...rest] = process.argv.slice(2);
const flags = {},
  args = [];
for (let i = 0; i < rest.length; i++) {
  const a = rest[i];
  if (a.startsWith("--")) {
    const k = a.slice(2),
      v = rest[i + 1];
    if (v === undefined || v.startsWith("--")) flags[k] = true;
    else (flags[k] = v), i++;
  } else args.push(a);
}
const out = (o) => console.log(JSON.stringify(o, null, 1));
const fail = (msg, extra = {}) => {
  console.log(JSON.stringify({ ok: false, error: msg, ...extra }));
  process.exit(1);
};

async function api(path, body) {
  const r = await fetch(URL + "/api/" + path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {});
  const j = await r.json();
  if (!r.ok) throw Error(j.error || r.status);
  return j;
}
async function info() {
  return api("info").catch(() => null);
}
async function ensure() {
  if (await info()) return;
  const child = spawn(process.execPath, [join(STUDIO, "server.js")], { cwd: STUDIO, detached: true, stdio: "ignore" });
  child.unref();
  for (let i = 0; i < 80; i++) {
    await new Promise((r) => setTimeout(r, 150));
    if (await info()) return;
  }
  fail("Shotline service did not start on " + URL);
}
let client;
async function mcp() {
  if (client) return client;
  const { Client } = await import(join(STUDIO, "node_modules/@modelcontextprotocol/sdk/dist/esm/client/index.js"));
  const { StdioClientTransport } = await import(join(STUDIO, "node_modules/@modelcontextprotocol/sdk/dist/esm/client/stdio.js"));
  client = new Client({ name: "sl", version: "1.0" });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [join(STUDIO, "mcp.js")], env: { ...process.env }, stderr: "ignore" }));
  return client;
}
async function call(name, a = {}) {
  await ensure();
  const c = await mcp();
  if (name === "project_create" && a.revision == null) a.revision = (await api("live")).revision;
  const r = await c.callTool({ name, arguments: a }, undefined, { timeout: 1200000 });
  const text = r.content?.[0]?.text ?? "";
  if (r.isError) throw Error(text);
  return JSON.parse(text);
}
function summary(p) {
  let t = 0;
  return p.shots.map((s, i) => {
    const row = {
      i,
      name: s.name,
      at: +t.toFixed(3),
      dur: s.duration,
      set: s.set + "/" + s.light,
      lens: s.lens,
      cast: s.items.map((o) => (o.name || o.type) + (o.action ? "[" + o.action.kind + (o.action.skip ? "+" + o.action.skip : "") + "]" : o.pose ? "[" + o.pose + "]" : "")),
    };
    t += s.duration;
    return row;
  });
}
// Render through cli.js in a private headless session (does not touch the live project).
function cli(...a) {
  return execFileSync(process.execPath, [join(STUDIO, "cli.js"), ...a], { cwd: STUDIO, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 256 << 20 }).toString();
}
function scratch() {
  const d = join(tmpdir(), "sl-" + process.pid);
  mkdirSync(d, { recursive: true });
  return d;
}
async function frameTo(sec, width, file, opts = {}) {
  if (opts.project) {
    cli(opts.depth ? "depth" : opts.marked ? "marked" : "frame", opts.project, file, String(width), String(sec));
    return file;
  }
  const r = await call("frame_render", { seconds: +sec, width: +width, marked: !!opts.marked, depth: !!opts.depth });
  copyFileSync(r.output.files[0], file);
  return file;
}

try {
  if (cmd === "help" || cmd === "--help") {
    console.log(readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(1, 20).map((l) => l.replace(/^\/\/ ?/, "")).join("\n"));
  } else if (cmd === "status") {
    await ensure();
    const i = await info(),
      { project: p, revision } = await api("live");
    out({ ok: true, url: URL + "/?live", home: i.home, revision, name: p.name, fps: p.fps, aspect: p.aspect, seconds: +p.shots.reduce((a, s) => a + s.duration, 0).toFixed(3), shots: summary(p) });
  } else if (cmd === "tools") {
    await ensure();
    const { tools } = await (await mcp()).listTools();
    out(Object.fromEntries(tools.map((t) => [t.name, Object.keys(t.inputSchema.properties || {}).join(",")])));
  } else if (cmd === "call") {
    const [name, json] = args;
    if (!name) fail("sl call <tool> ['{json}']");
    out(await call(name, json ? JSON.parse(json) : {}));
  } else if (cmd === "load") {
    const file = args[0];
    if (!file) fail("sl load <project.json>");
    await ensure();
    const project = JSON.parse(readFileSync(file, "utf8")),
      live = await api("live"),
      dir = join((await info()).home, "backups");
    mkdirSync(dir, { recursive: true });
    const keep = join(dir, "live-r" + live.revision + "-" + Date.now() + ".json");
    writeFileSync(keep, JSON.stringify(live.project));
    const r = await api("live", { revision: live.revision, project });
    out({ ok: true, revision: r.revision, previous: keep, url: URL + "/?live", note: "Reload the browser tab if the editor has unsaved focus." });
  } else if (cmd === "save") {
    if (!args[0]) fail("sl save <out.json>");
    await ensure();
    const { project, revision } = await api("live");
    writeFileSync(resolve(args[0]), JSON.stringify(project));
    out({ ok: true, revision, file: resolve(args[0]) });
  } else if (cmd === "frame") {
    const sec = args[0] ?? "0",
      width = flags.width || 1280,
      file = resolve(flags.out || "frame-" + sec + ".png");
    out({ ok: true, file: await frameTo(sec, width, file, { marked: flags.marked, depth: flags.depth, project: flags.file && resolve(flags.file) }) });
  } else if (cmd === "cameras") {
    const sec = args[0] ?? "0",
      file = resolve(flags.out || "cameras-" + sec + ".png");
    let project = flags.file && resolve(flags.file),
      d;
    if (!project) {
      // render a read-only copy of the live project
      await ensure();
      d = scratch();
      project = join(d, "live.json");
      writeFileSync(project, JSON.stringify((await api("live")).project));
    }
    cli("cameras", project, file, String(flags.width || 1920), String(sec));
    if (d) rmSync(d, { recursive: true, force: true });
    out({ ok: true, file });
  } else if (cmd === "sheet") {
    const times = (args[0] || "").split(",").filter(Boolean),
      width = flags.width || 640,
      cols = +(flags.cols || Math.min(4, times.length));
    if (!times.length || !flags.out) fail("sl sheet <s1,s2,...> --out sheet.jpg");
    const d = scratch(),
      files = [];
    for (const [k, t] of times.entries()) files.push(await frameTo(t, width, join(d, "f" + k + ".png"), { project: flags.file && resolve(flags.file) }));
    const rows = Math.ceil(files.length / cols),
      inputs = files.flatMap((f) => ["-i", f]),
      sum = (n, ch) => (n ? Array.from({ length: n }, () => ch + "0").join("+") : "0"),
      layout = files.map((_, k) => sum(k % cols, "w") + "_" + sum(Math.floor(k / cols), "h"));
    const filter = files.length === 1 ? "[0]copy" : files.map((_, k) => `[${k}]`).join("") + `xstack=inputs=${files.length}:layout=${layout.join("|")}:fill=black`;
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...inputs, "-filter_complex", filter, resolve(flags.out)]);
    rmSync(d, { recursive: true, force: true });
    out({ ok: true, file: resolve(flags.out), frames: times, cols, rows });
  } else if (cmd === "animatic") {
    const width = flags.width || 1280,
      file = resolve(flags.out || "animatic.mp4");
    if (flags.file) cli("render", resolve(flags.file), file, String(width));
    else copyFileSync((await call("animatic_export", { width: +width, marked: !!flags.marked })).output.files[0], file);
    out({ ok: true, file });
  } else if (cmd === "refs") {
    const dir = resolve(flags.out || "references");
    let pack;
    if (flags.file) {
      const d = scratch();
      cli("pack", resolve(flags.file), join(d, "pack.json"));
      pack = join(d, "pack.json");
    } else pack = (await call("ai_reference_export")).output.files[0];
    execFileSync(process.execPath, [join(STUDIO, "unpack.js"), pack, dir], { cwd: STUDIO });
    out({ ok: true, dir, manifest: join(dir, "manifest.json") });
  } else if (cmd === "review") {
    if (flags.file) out(JSON.parse(cli("review", resolve(flags.file))));
    else out(await call("camera_review"));
  } else if (cmd === "wardrobe") {
    const { wardrobe } = await import(join(STUDIO, "dist/world.js"));
    const p = flags.file ? JSON.parse(readFileSync(resolve(flags.file), "utf8")) : (await ensure(), (await api("live")).project);
    const w = wardrobe(p);
    out({ ok: !w.issues.length, ...w });
  } else if (cmd === "restart") {
    let pids = "";
    try {
      pids = execFileSync("lsof", ["-ti", "tcp:" + PORT, "-sTCP:LISTEN"]).toString().trim();
    } catch {}
    for (const pid of pids.split(/\s+/).filter(Boolean)) process.kill(+pid, "SIGTERM");
    for (let i = 0; i < 40 && (await info()); i++) await new Promise((r) => setTimeout(r, 150));
    await ensure();
    out({ ok: true, stopped: pids.split(/\s+/).filter(Boolean), url: URL + "/?live", note: "Reload any open editor tab to load the new code." });
  } else if (cmd === "open") {
    await ensure();
    execFileSync("open", [URL + "/?live"]);
    out({ ok: true, url: URL + "/?live" });
  } else fail("unknown command " + cmd + " (sl help)");
} catch (e) {
  fail(e.message.slice(0, 2000));
} finally {
  await client?.close?.();
}
