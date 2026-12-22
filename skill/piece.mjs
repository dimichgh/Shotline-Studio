#!/usr/bin/env node
// Look at world pieces while building a kit: writes a small project showing them and renders it.
//   node skill/piece.mjs <out.png> '<pieces json>' [--from x,y,z] [--aim x,y,z] [--lens 35] [--light Moonlight|Daylight|Sunset]
//        [--ground Snow|...|none] [--preset name] [--actor x,y,z] [--width 1280]
// pieces: a kind name, or [{"kind":"Bench","pos":[0,0,0],"yaw":0,"options":{}}, ...]. An actor stands by for scale.
import { writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(dirname(fileURLToPath(import.meta.url)), ".."),
  { validate, demo } = await import(join(root, "dist/model.js")),
  { pieces, assemble } = await import(join(root, "dist/env.js"));
const [out, what, ...rest] = process.argv.slice(2),
  f = Object.fromEntries(rest.map((x, i) => (x.startsWith("--") ? [x.slice(2), rest[i + 1]] : null)).filter(Boolean)),
  v = (s, d) => (s ? s.split(",").map(Number) : d);
const list = what && what.trim().startsWith("[") ? JSON.parse(what) : what ? [{ kind: what }] : [],
  size = pieces[list[0]?.kind]?.size || [4, 3, 4],
  R = Math.max(...size),
  aim = v(f.aim, [0, size[1] * 0.45, 0]),
  from = v(f.from, [R * 0.75, Math.max(1.7, size[1] * 0.7), R * 1.25 + 1.5]);
const p = structuredClone(demo);
p.name = "piece";
p.aspect = "16:9";
p.shots = [p.shots[0]];
const s = p.shots[0],
  ground = f.ground ?? "Snow",
  a = v(f.actor, [size[0] / 2 + 0.7, 0, size[2] / 2]);
Object.assign(s, {
  set: "World", light: f.light || "Moonlight", from, to: from, aim, endAim: aim, lens: +(f.lens || 35), endLens: +(f.lens || 35), stop: 11,
  world: { ...(f.preset ? { preset: f.preset } : {}), pieces: [...(ground === "none" ? [] : [{ kind: "Ground", options: { width: 80, depth: 80, kind: ground } }]), ...list], ...(f.preset ? {} : { base: -0.3 }) },
  items: [{ type: "Actor", pos: a, end: a, path: [], yaw: 0, scale: 1 }],
});
s.focus = s.endFocus = Math.hypot(...from.map((x, i) => x - aim[i]));
validate(p);
const dir = join(root, ".tmp/env");
mkdirSync(dir, { recursive: true });
const file = join(dir, "piece-" + process.pid + ".json");
writeFileSync(file, JSON.stringify(p));
const b = assemble(s.world), t0 = Date.now();
execFileSync(process.execPath, [join(root, "cli.js"), "frame", file, resolve(out), f.width || "1280", "0"], { cwd: root, stdio: "inherit" });
console.log(JSON.stringify({ ok: true, out: resolve(out), triangles: Object.values(b.out).reduce((n, q) => n + q.p.length / 9, 0), lights: b.lights.length, ms: Date.now() - t0 }));
