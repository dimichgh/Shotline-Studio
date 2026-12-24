// Worlds: any environment built from placed pieces (buildings, bridges, stalls, rooms...).
// A shot with set "World" carries world: {preset?, pieces?: [{kind, pos, yaw, scale, options}], base?, fog?, sky?}.
// A preset is a named list of pieces (env-presets.js); a shot's own pieces are added to it. Meters, +Y up.
// Pieces live in the kits (env-*.js). Everything a piece draws is merged into a few meshes, so thousands of parts
// stay cheap and the depth, ID and motion passes treat the world like any other mesh.
import * as T from "./three.js";
import { basics } from "./env-basics.js";
import { city } from "./env-city.js";
import { winter } from "./env-winter.js";
import { river } from "./env-river.js";
import { rooms } from "./env-rooms.js";
import { presets } from "./env-presets.js";
import { plasticShade } from "./plastic.js";

export const kits = { Basics: basics, City: city, Winter: winter, River: river, Rooms: rooms };
export const pieces = Object.assign({}, ...Object.values(kits));
export { presets };
export const worldDefaults = { preset: null, pieces: [], base: 0, fog: 0.01, sky: true };
export const worldOf = (s) => ({ ...worldDefaults, ...(s.world || {}) });

// Every piece of a world with its options filled in.
export function placed(world) {
  const w = { ...worldDefaults, ...(world || {}) },
    from = w.preset ? presets[w.preset] : null;
  return [...(from?.pieces || []), ...w.pieces].map((o) => ({
    kind: o.kind,
    pos: o.pos || [0, 0, 0],
    yaw: o.yaw || 0,
    scale: o.scale || 1,
    options: { ...pieces[o.kind].options, ...(o.options || {}) },
  }));
}
export const baseOf = (world) => world?.base ?? (world?.preset ? presets[world.preset].base : null) ?? 0;

const ok = (v, m) => {
  if (!v) throw Error("Invalid " + m);
};
function verifyOptions(kind, options) {
  const d = pieces[kind].options || {};
  for (const [k, v] of Object.entries(options || {})) {
    ok(Object.hasOwn(d, k), kind + " option " + k);
    ok(d[k] === null || typeof v === typeof d[k], kind + " option " + k);
    if (typeof v === "number") ok(Number.isFinite(v) && Math.abs(v) <= 1000, kind + " option " + k);
  }
}
export function verifyEnv(s) {
  for (const o of s.items || []) if (o.type === "Prop") ok(Object.hasOwn(pieces, o.kind ?? "Snow globe"), "prop kind " + o.kind), verifyOptions(o.kind ?? "Snow globe", o.options);
  const w = s.world;
  if (w == null) return;
  ok(typeof w === "object" && !Array.isArray(w), "world");
  for (const k of Object.keys(w)) ok(Object.hasOwn(worldDefaults, k), "world field " + k);
  if (w.preset != null) ok(Object.hasOwn(presets, w.preset), "world preset");
  if (w.base != null) ok(Number.isFinite(w.base) && Math.abs(w.base) <= 100, "world base");
  if (w.fog != null) ok(Number.isFinite(w.fog) && w.fog >= 0 && w.fog <= 0.2, "world fog");
  if (w.sky != null) ok(typeof w.sky === "boolean", "world sky");
  ok(w.pieces == null || (Array.isArray(w.pieces) && w.pieces.length <= 400), "world pieces");
  for (const o of w.pieces || []) {
    ok(o && Object.hasOwn(pieces, o.kind), "piece kind " + o?.kind);
    if (o.pos != null) ok(Array.isArray(o.pos) && o.pos.length === 3 && o.pos.every((x) => Number.isFinite(x) && Math.abs(x) <= 1000), "piece pos");
    if (o.yaw != null) ok(Number.isFinite(o.yaw), "piece yaw");
    if (o.scale != null) ok(Number.isFinite(o.scale) && o.scale >= 0.01 && o.scale <= 50, "piece scale");
    verifyOptions(o.kind, o.options);
  }
}

// ------------------------------------------------------------------ the builder handed to a piece
const unit = {};
function geometry(name) {
  if (unit[name]) return unit[name];
  const [kind, n] = name.split(":"),
    g =
      kind === "box"
        ? new T.BoxGeometry()
        : kind === "cyl"
          ? new T.CylinderGeometry(1, 1, 1, +n || 12)
          : kind === "cone"
            ? new T.ConeGeometry(1, 1, +n || 10)
            : kind === "ball"
              ? new T.SphereGeometry(1, +n || 10, Math.max(5, Math.round((+n || 10) * 0.7)))
              : kind === "wedge"
                ? wedge()
                : null;
  if (!g) throw Error("Unknown shape " + name);
  const flat = g.index ? g.toNonIndexed() : g;
  if (kind !== "ball") flat.computeVertexNormals();
  return (unit[name] = flat);
}
// A gable roof prism: 1 wide (x), 1 high, 1 deep (z), the ridge along x; centered like the box.
function wedge() {
  const a = -0.5, b = 0.5, g = new T.BufferGeometry(),
    q = [
      [a, a, b], [b, a, b], [b, b, 0], [a, a, b], [b, b, 0], [a, b, 0],
      [b, a, a], [a, a, a], [a, b, 0], [b, a, a], [a, b, 0], [b, b, 0],
      [a, a, a], [a, a, b], [a, b, 0], [b, a, b], [b, a, a], [b, b, 0],
      [a, a, a], [b, a, a], [b, a, b], [a, a, a], [b, a, b], [a, a, b],
    ];
  g.setAttribute("position", new T.Float32BufferAttribute(q.flat(), 3));
  return g;
}
export const layers = ["matte", "satin", "glow", "ice", "glass", "cloudy"];
const color = new T.Color(), v = new T.Vector3(), nm = new T.Matrix3();

export function builder() {
  const out = Object.fromEntries(layers.map((k) => [k, { p: [], n: [], c: [] }])),
    lights = [], walks = [], solids = [];
  let root = new T.Matrix4(), rootYaw = 0, size = 1;
  const local = new T.Matrix4(), e = new T.Euler(), quat = new T.Quaternion();
  function put(shape, col, x, y, z, a, b, c, o = {}) {
    const layer = out[o.layer || "matte"];
    if (!layer) throw Error("Unknown layer " + o.layer);
    const g = geometry(shape), P = g.attributes.position, N = g.attributes.normal;
    e.set(((o.rx || 0) * Math.PI) / 180, ((o.ry || 0) * Math.PI) / 180, ((o.rz || 0) * Math.PI) / 180, "YXZ");
    local.compose(new T.Vector3(x, y, z), quat.setFromEuler(e), new T.Vector3(a, b, c)).premultiply(root);
    nm.getNormalMatrix(local);
    color.set(col);
    if (o.gain) color.multiplyScalar(o.gain);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(local);
      layer.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      layer.n.push(v.x, v.y, v.z);
      layer.c.push(color.r, color.g, color.b);
    }
  }
  const world = (x, y, z) => new T.Vector3(x, y, z).applyMatrix4(root).toArray();
  const k = {
    // Centers are given; sizes are full widths for box/wedge, radius and full height for cyl/cone, radii for ball.
    // o: {layer: matte|satin|glow|ice|glass|cloudy (thick ice: what is behind it shows soft), rx, ry, rz (degrees), gain}
    box: (c, x, y, z, w, h, d, o) => put("box", c, x, y, z, w, h, d, o),
    wedge: (c, x, y, z, w, h, d, o) => put("wedge", c, x, y, z, w, h, d, o),
    cyl: (c, x, y, z, r, h, o = {}) => put("cyl:" + (o.sides || 12), c, x, y, z, r, h, o.r2 ?? r, o),
    cone: (c, x, y, z, r, h, o = {}) => put("cone:" + (o.sides || 10), c, x, y, z, r, h, r, o),
    ball: (c, x, y, z, a, b = a, d = a, o = {}) => put("ball:" + (o.sides || 10), c, x, y, z, a, b, d, o),
    // A thin rod between two points (cables, rails, branches).
    rod: (c, p, q, r, o = {}) => {
      const A = new T.Vector3(...p), B = new T.Vector3(...q), D = B.clone().sub(A), L = D.length();
      if (L < 1e-6) return;
      D.divideScalar(L);
      put("cyl:" + (o.sides || 6), c, ...A.add(B).multiplyScalar(0.5).toArray(), r, L, r, {
        ...o,
        rx: (Math.acos(Math.max(-1, Math.min(1, D.y))) * 180) / Math.PI,
        ry: (Math.atan2(D.x, D.z) * 180) / Math.PI,
      });
    },
    // A practical light. Only the ones nearest the shot are lit (10), so give every real lamp one.
    light: (x, y, z, col = "#ffb873", power = 30, range = 16) =>
      lights.push({ at: world(x, y, z), color: col, power: power * size * size, range: range * size }),
    // Walkable rectangle, centered at x,z; y at its -z edge, y2 (default y) at its +z edge (ramps and stairs).
    walk: (x, z, w, d, y = 0, y2 = y) => walks.push({ m: root.clone().invert(), root: root.clone(), x, z, w, d, y, y2 }),
    // A solid footprint an actor cannot walk through, from y0 to y1.
    solid: (x, z, w, d, y0 = 0, y1 = 3) => solids.push({ m: root.clone().invert(), x, z, w, d, y0, y1 }),
    // Repeatable random numbers for a piece.
    random: (seed = 1) => {
      let r = (Math.abs(Math.round(seed * 7919)) % 2147483646) + 1;
      return () => ((r = (r * 16807) % 2147483647) / 2147483647);
    },
  };
  return {
    out, lights, walks, solids, k,
    begin(o) {
      size = o.scale;
      rootYaw = (o.yaw * Math.PI) / 180;
      root = new T.Matrix4().compose(new T.Vector3(...o.pos), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), rootYaw), new T.Vector3(size, size, size));
    },
  };
}
// Compute a world without a GPU (tests, walking, agents).
export function assemble(world) {
  const b = builder();
  for (const o of placed(world)) {
    b.begin(o);
    pieces[o.kind].build(b.k, o.options);
  }
  return b;
}
// One piece as a movable item (type "Prop"): a globe a hand turns, a toy, a cup. Its lamps do not light the scene.
export function propMeshes(g, kind = "Snow globe", options = {}) {
  const b = builder();
  b.begin({ pos: [0, 0, 0], yaw: 0, scale: 1 });
  pieces[kind].build(b.k, { ...pieces[kind].options, ...options });
  const make = { matte: { roughness: 0.92 }, satin: { roughness: 0.28, metalness: 0.15 }, ice: { roughness: 0.07, transparent: true, opacity: 0.8 }, glass: { roughness: 0.08, transparent: true, opacity: 0.16, depthWrite: false, side: T.DoubleSide }, cloudy: { roughness: 0.55, transparent: true, opacity: 0.6 } };
  for (const name of layers) {
    const q = b.out[name];
    if (!q.p.length) continue;
    const geo = new T.BufferGeometry();
    for (const [key, v] of [["position", q.p], ["normal", q.n], ["color", q.c]]) geo.setAttribute(key, new T.Float32BufferAttribute(v, 3));
    const m = new T.Mesh(geo, name === "glow" ? new T.MeshBasicMaterial({ vertexColors: true }) : new T.MeshStandardMaterial({ vertexColors: true, ...make[name] }));
    m.castShadow = m.receiveShadow = name === "matte" || name === "satin";
    if (name === "glass") (m.userData.overlay = true), (m.renderOrder = 5);
    g.add(m);
  }
}
export function navigator(b, base = 0) {
  const p = new T.Vector3();
  return {
    // The highest walkable surface under (x, z) that a step from height y can reach.
    heightAt(x, z, y = 1000, step = 0.45) {
      let best = base <= y + step ? base : -Infinity;
      for (const a of b.walks) {
        p.set(x, 0, z).applyMatrix4(a.m);
        if (Math.abs(p.x - a.x) > a.w / 2 || Math.abs(p.z - a.z) > a.d / 2) continue;
        const f = (p.z - a.z) / a.d + 0.5,
          h = new T.Vector3(p.x, a.y + (a.y2 - a.y) * f, p.z).applyMatrix4(a.root).y;
        if (h <= y + step && h > best) best = h;
      }
      return best;
    },
    blocked(x, z, y = 0, r = 0.25) {
      return b.solids.some((a) => {
        p.set(x, y + 0.5, z).applyMatrix4(a.m);
        return p.y > a.y0 && p.y < a.y1 && Math.abs(p.x - a.x) < a.w / 2 + r && Math.abs(p.z - a.z) < a.d / 2 + r;
      });
    },
  };
}

// ------------------------------------------------------------------ the world set in the scene
const POOL = 10;
export function buildWorld(scene, shade) {
  const g = new T.Group();
  g.visible = false;
  scene.add(g);
  const mats = {
    matte: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }),
    satin: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.15 }),
    glow: new T.MeshBasicMaterial({ vertexColors: true }),
    ice: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.07, metalness: 0.05, transparent: true, opacity: 0.8, emissive: 0x24506b, emissiveIntensity: 0.55 }),
    glass: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, transparent: true, opacity: 0.16, depthWrite: false, side: T.DoubleSide }),
    cloudy: new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, transmission: 0.84, thickness: 0.15, ior: 1.25, emissive: 0x2b5c78, emissiveIntensity: 0.4 }),
  };
  shade?.(mats.matte);
  shade?.(mats.satin);
  plasticShade(mats.matte, "world");
  plasticShade(mats.satin, "world");
  plasticShade(mats.glow, "glow");
  const pool = Array.from({ length: POOL }, () => {
    const l = new T.PointLight(0xffffff, 0, 16, 1.4);
    g.add(l);
    return l;
  });
  let built = "", meshes = [], data = null, nav = null, lit = "";
  function layout(world) {
    const key = JSON.stringify([world.preset, world.pieces, baseOf(world)]);
    if (key === built) return;
    built = key;
    lit = "";
    for (const m of meshes) {
      g.remove(m);
      m.geometry.dispose();
    }
    data = assemble(world);
    nav = navigator(data, baseOf(world));
    meshes = layers.flatMap((name) => {
      const q = data.out[name];
      if (!q.p.length) return [];
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(q.p, 3));
      geo.setAttribute("normal", new T.Float32BufferAttribute(q.n, 3));
      geo.setAttribute("color", new T.Float32BufferAttribute(q.c, 3));
      q.p = q.n = q.c = null; // the GPU has it now
      const m = new T.Mesh(geo, mats[name]);
      m.castShadow = name === "matte" || name === "satin";
      m.receiveShadow = m.castShadow;
      if (name === "glass") (m.userData.overlay = true), (m.renderOrder = 5);
      g.add(m);
      return [m];
    });
  }
  return {
    group: g,
    nav: () => nav,
    // practicals within reach of a blinking signal follow it
    blink({ on, blink }) {
      for (const p of pool) p.visible = on || !blink.some((b) => Math.hypot(p.position.x - b[0], p.position.y - b[1], p.position.z - b[2]) < 1);
    },
    update(s, visible) {
      g.visible = visible;
      if (!visible) return;
      const world = worldOf(s), night = s.light === "Moonlight", dusk = s.light === "Sunset";
      layout(world);
      mats.glow.color.setScalar(night ? 1.25 : dusk ? 0.9 : 0.5);
      const c = s.aim.map((x, i) => (x + s.endAim[i]) / 2),
        key = c.join() + s.light;
      if (key === lit) return;
      lit = key;
      const near = data.lights
        .map((l) => ({ l, d: Math.hypot(l.at[0] - c[0], l.at[1] - c[1], l.at[2] - c[2]) / Math.sqrt(l.power) }))
        .sort((a, b) => a.d - b.d);
      pool.forEach((p, i) => {
        const l = near[i]?.l;
        p.intensity = l ? l.power * (night ? 1 : dusk ? 0.35 : 0) : 0;
        if (!l) return;
        p.color.set(l.color);
        p.distance = l.range;
        p.position.fromArray(l.at);
      });
    },
  };
}
