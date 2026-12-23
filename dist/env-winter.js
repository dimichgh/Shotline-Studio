// Winter market kit: trees, stalls, lights, carousel, ice rink, stage and street props. Meters, +Y up, fronts face +z.

const TAU = Math.PI * 2,
  DEG = 180 / Math.PI;
const WARM = "#ffcd85", SNOW = "#dfe6f1", WOOD = "#7a4f33", DARKWOOD = "#4a3022", IRON = "#24272e",
  GOLD = "#d8a748", PINE = ["#1f4a36", "#285a40", "#1b4033", "#30654a"],
  BRIGHT = ["#b8323a", "#d8a748", "#2f6fb0", "#c9ced8", "#2e8a57"];
const clamp = (x, a, b) => Math.max(a, Math.min(b, Number.isFinite(x) ? x : a));
const pick = (list, r) => list[Math.floor(r() * list.length) % list.length];
const glow = { layer: "glow" }, satin = { layer: "satin" };

// A turned and shifted copy of the builder, for repeated sub-parts (horses, masts, gifts).
function frame(k, x0, y0, z0, yaw) {
  const c = Math.cos(yaw / DEG), s = Math.sin(yaw / DEG),
    at = (x, y, z) => [x0 + x * c + z * s, y0 + y, z0 - x * s + z * c],
    part = (name) => (col, x, y, z, a, b, d, o = {}) => k[name](col, ...at(x, y, z), a, b, d, { ...o, ry: (o.ry || 0) + yaw });
  return {
    at,
    box: part("box"),
    wedge: part("wedge"),
    ball: (col, x, y, z, a, b = a, d = a, o = {}) => part("ball")(col, x, y, z, a, b, d, o),
    cyl: (col, x, y, z, r, h, o = {}) => k.cyl(col, ...at(x, y, z), r, h, { ...o, ry: (o.ry || 0) + yaw }),
    cone: (col, x, y, z, r, h, o = {}) => k.cone(col, ...at(x, y, z), r, h, { ...o, ry: (o.ry || 0) + yaw }),
    rod: (col, p, q, r, o) => k.rod(col, at(...p), at(...q), r, o),
  };
}

// A bulb is a tiny tilted cube: 12 triangles, reads as a point of light.
const bulb = (k, x, y, z, s = 0.07, col = WARM, gain = 1.3) => k.box(col, x, y, z, s * 0.82, s * 1.15, s * 0.82, { layer: "glow", gain, ry: (x * 517 + z * 331) % 90, rz: 45, rx: 35 });

// A point on a sagging cable from p to q.
const along = (p, q, sag, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - sag * 4 * t * (1 - t), p[2] + (q[2] - p[2]) * t];
// Cable with bulbs hanging on short sockets.
function cable(k, p, q, sag, bulbs, { size = 0.07, segments = 20, colors = [WARM], wire = "#1a1c22" } = {}) {
  let last = p;
  for (let i = 1; i <= segments; i++) {
    const next = along(p, q, sag, i / segments);
    k.rod(wire, last, next, 0.012, { sides: 3 });
    last = next;
  }
  for (let i = 0; i < bulbs; i++) {
    const [x, y, z] = along(p, q, sag, (i + 0.5) / bulbs);
    k.box(wire, x, y - 0.03, z, 0.035, 0.055, 0.035);
    bulb(k, x, y - 0.06 - size * 0.6, z, size, colors[i % colors.length]);
  }
}
// Evergreen rope: clumps of needles along a sag.
function greenery(k, r, p, q, sag, thick = 0.1, per = 2) {
  const len = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]),
    n = clamp(Math.ceil(len / (thick * 0.7)), 4, 160),
    heading = Math.atan2(q[0] - p[0], q[2] - p[2]) * DEG;
  for (let i = 0; i <= n; i++) {
    const [x, y, z] = along(p, q, sag, i / n);
    for (let j = 0; j < per; j++)
      k.cone(pick(PINE, r), x, y + (r() - 0.5) * thick * 0.6, z, thick * (0.36 + r() * 0.2), thick * 3.2, {
        sides: 4, ry: heading + ((per > 1 ? j : i % 2) ? 42 : -42) * (0.6 + r()), rx: 62 + r() * 62,
      });
  }
}

// ------------------------------------------------------------------ firs
// Bough radius at height fraction t (0 lowest tier, 1 top).
const spread = (R, t) => R * (0.1 + 0.9 * Math.pow(1 - t, 0.95));
function fir(k, r, H, R, y0, y1, tiers, snow, lean = false) {
  const step = (y1 - y0) / tiers;
  k.cyl("#4d3425", 0, (y0 + step) / 2, 0, H * 0.022 + 0.03, y0 + step, { sides: 8 });
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers, y = y0 + i * step, rad = spread(R, t);
    // dark core so no sky shows through the middle
    k.cone("#17352b", 0, y + step * 1.05, 0, rad * 0.62, step * 2.1, { sides: 9, ry: i * 23 });
    const n = clamp(Math.round((TAU * rad) / (H * (lean ? 0.095 : 0.052))), 5, lean ? 13 : 24);
    for (let j = 0; j < n; j++) {
      const a = ((j + (i % 2) * 0.5 + (r() - 0.5) * 0.35) / n) * TAU,
        len = rad * (0.66 + r() * 0.16), mid = rad - len / 2, droop = 14 + r() * 12,
        x = Math.sin(a) * mid, z = Math.cos(a) * mid, yy = y + step * (0.34 + r() * 0.18),
        wide = Math.min((TAU * rad) / n * (lean ? 0.75 : 0.62), step * 0.6);
      k.cone(pick(PINE, r), x, yy, z, wide, len, { sides: 4, ry: a * DEG, rx: 90 + droop });
      // short upper sprig fills the gap to the next tier
      const up = rad * 0.55;
      if (!lean && t < 0.7 && j % 2 === 0) k.cone(pick(PINE, r), Math.sin(a + 0.17) * up, yy + step * 0.42, Math.cos(a + 0.17) * up, wide * 0.7, len * 0.6, { sides: 4, ry: (a + 0.17) * DEG, rx: 82 });
      if (snow && r() < (lean ? 0.6 : 0.8)) {
        const far = mid + len * 0.08;
        k.cone(SNOW, Math.sin(a) * far, yy + wide * 0.55, Math.cos(a) * far, wide * 0.6, len * 0.62, { sides: 3, ry: a * DEG, rx: 90 + droop });
      }
    }
  }
  k.cone(PINE[1], 0, y1 + step * 0.35, 0, spread(R, 1) * 0.9, step * 1.6, { sides: 7 });
}
// Bulbs in one rising spiral around the boughs, spaced evenly by length.
function spiral(k, n, R, y0, y1, size) {
  const turns = 7.5, pts = [];
  let total = 0;
  for (let i = 0; i <= 600; i++) {
    const t = i / 600, rad = spread(R, t * 0.97) * 1.015, a = t * turns * TAU,
      p = [Math.sin(a) * rad, y0 + (y1 - y0) * t, Math.cos(a) * rad];
    if (i) total += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]);
    pts.push([...p, total]);
  }
  let j = 1;
  for (let i = 0; i < n; i++) {
    const s = ((i + 0.5) / n) * total;
    while (j < pts.length - 1 && pts[j][3] < s) j++;
    // hung unevenly, so the spiral reads as a string and not a dashed line
    const h = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    bulb(k, pts[j][0] * (1 - 0.035 * h), pts[j][1] + h * size * 2.6, pts[j][2] * (1 - 0.035 * h), size * (0.85 + 0.3 * Math.abs(h)));
  }
}
function star(k, y, s) {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    k.cone("#ffd76a", Math.sin(a) * s * 0.55, y + Math.cos(a) * s * 0.55, 0, s * 0.24, s * 0.9, { layer: "glow", gain: 1.3, sides: 4, rz: -a * DEG });
  }
  k.ball("#ffe7a8", 0, y, 0, s * 0.3, s * 0.3, s * 0.14, { layer: "glow", gain: 1.4, sides: 8 });
}

const christmasTree = {
  size: [7, 12, 7],
  options: { height: 12, lights: 260, star: true, snow: true },
  build(k, o) {
    const H = clamp(o.height, 2, 40), R = H * 0.26, r = k.random(11),
      y0 = H * 0.085, y1 = H * 0.88, tiers = 12;
    fir(k, r, H, R, y0, y1, tiers, o.snow);
    spiral(k, clamp(Math.round(o.lights), 0, 265), R, y0 + H * 0.03, y1 + H * 0.015, H * 0.0072);
    for (let i = 0; i < 48; i++) {
      const t = 0.02 + 0.9 * (1 - Math.sqrt(1 - (i + 0.5) / 50)),
        a = i * 2.39996, rad = spread(R, t) * 0.97, s = H * 0.0125 * (0.8 + r() * 0.45),
        x = Math.sin(a) * rad, z = Math.cos(a) * rad, y = y0 + (y1 - y0) * t + H * 0.006;
      k.ball(BRIGHT[i % BRIGHT.length], x, y, z, s, s, s, { layer: "satin", sides: 6 });
      k.cyl(GOLD, x, y + s, z, s * 0.28, s * 0.3, { layer: "satin", sides: 5 });
    }
    if (o.star) star(k, H * 0.955, H * 0.045);
    else k.ball(GOLD, 0, H * 0.94, 0, H * 0.015, H * 0.03, H * 0.015, satin);
    // fenced base: pickets and two rails on a ring
    const F = R + 0.35, n = clamp(Math.round((TAU * F) / 0.44), 12, 48);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, x = Math.sin(a) * F, z = Math.cos(a) * F;
      k.box("#8a5c3a", x, 0.36, z, 0.08, 0.72, 0.035, { ry: a * DEG });
      k.wedge("#8a5c3a", x, 0.76, z, 0.08, 0.08, 0.035, { ry: (a * DEG) + 90 });
      if (o.snow) k.box(SNOW, x, 0.808, z, 0.055, 0.025, 0.055, { ry: a * DEG });
      for (const y of [0.22, 0.56]) k.rod(DARKWOOD, [Math.sin(a) * (F - 0.035), y, Math.cos(a) * (F - 0.035)], [Math.sin(b) * (F - 0.035), y, Math.cos(b) * (F - 0.035)], 0.022, { sides: 3 });
    }
    if (o.snow) k.cyl(SNOW, 0, 0.03, 0, R * 0.9, 0.06, { sides: 24 });
    // Three lamps just outside the boughs.
    const scale = H / 12;
    [[0.14, 0], [0.4, 125], [0.66, -115]].forEach(([t, deg]) => {
      const rad = spread(R, t) + 1.8 * scale, a = deg / DEG;
      k.light(Math.sin(a) * rad, y0 + (y1 - y0) * t, Math.cos(a) * rad, "#ffb76b", 13 * scale * scale + 3, 13 * scale + 2);
    });
    k.solid(0, 0, F * 1.7, F * 1.7, 0, H);
  },
};

const firTree = {
  size: [2.6, 5, 2.6],
  options: { height: 5, snow: true, lights: false },
  build(k, o) {
    const H = clamp(o.height, 1, 30), R = H * 0.24, y0 = H * 0.1, y1 = H * 0.86, r = k.random(Math.round(H * 13));
    fir(k, r, H, R, y0, y1, 6, o.snow, true);
    k.cone(PINE[1], 0, H * 0.94, 0, H * 0.025, H * 0.12, { sides: 6 });
    if (o.snow) k.cyl(SNOW, 0, 0.03, 0, R * 0.65, 0.06, { sides: 14 });
    if (o.lights) {
      spiral(k, 44, R, y0 + H * 0.04, y1, H * 0.01 + 0.01);
      k.light(0, H * 0.35, spread(R, 0.3) + 0.5, "#ffb76b", 8, 7);
    }
    k.solid(0, 0, R, R, 0, H);
  },
};

// ------------------------------------------------------------------ market stall
function goods(k, kind, x, y, z, r) {
  const col = pick(BRIGHT, r);
  if (kind === "Mugs") {
    const c = pick(["#a8333a", "#e4ded0", "#2d5c8f", "#3c6e4f"], r);
    k.cyl(c, x, y + 0.06, z, 0.048, 0.12, { layer: "satin", sides: 7 });
    k.box(c, x + 0.062, y + 0.065, z, 0.028, 0.065, 0.02, satin);
    k.cyl("#3a2018", x, y + 0.123, z, 0.038, 0.006, { sides: 6 });
  } else if (kind === "Gingerbread") {
    // a standing heart: two rounds and a diamond, iced edge dots
    for (const d of [-0.038, 0.038]) k.cyl("#9a5a2c", x + d, y + 0.11, z, 0.055, 0.03, { rx: 90, sides: 6 });
    k.box("#9a5a2c", x, y + 0.072, z + 0.001, 0.093, 0.093, 0.028, { rz: 45 });
    for (const d of [-1, 1]) k.box("#f4eee4", x + d * 0.022, y + 0.082, z + 0.019, 0.05, 0.011, 0.008, { rz: d * 32 });
  } else if (kind === "Toys") {
    const t = Math.floor(r() * 3);
    if (t === 0) {
      // wooden engine
      k.box(col, x, y + 0.055, z, 0.17, 0.05, 0.08);
      k.cyl(col, x + 0.025, y + 0.11, z, 0.035, 0.1, { rz: 90, sides: 8 });
      k.box("#c69a63", x - 0.05, y + 0.125, z, 0.06, 0.09, 0.075);
      for (const d of [-0.05, 0.05]) k.cyl(DARKWOOD, x + d, y + 0.03, z, 0.03, 0.1, { rx: 90, sides: 8 });
    } else if (t === 1) {
      // bear
      k.ball("#a5794e", x, y + 0.075, z, 0.065, 0.075, 0.055, { sides: 6 });
      k.ball("#b58a5c", x, y + 0.185, z, 0.048, 0.046, 0.044, { sides: 6 });
      for (const d of [-0.037, 0.037]) k.box("#8c643f", x + d, y + 0.23, z, 0.028, 0.028, 0.02);
    } else {
      k.box(col, x, y + 0.045, z, 0.09, 0.09, 0.09, { ry: r() * 30 });
      k.box(pick(BRIGHT, r), x + 0.01, y + 0.128, z, 0.07, 0.07, 0.07, { ry: 20 + r() * 30 });
    }
  } else {
    k.ball(col, x, y + 0.062, z, 0.062, 0.062, 0.062, { layer: "satin", sides: 5 });
    k.cyl(GOLD, x, y + 0.128, z, 0.02, 0.022, { layer: "satin", sides: 5 });
  }
}

const marketStall = {
  size: [3.5, 3.3, 2.7],
  options: { width: 3, goods: "Ornaments", color: WOOD, seed: 1 },
  build(k, o) {
    const W = clamp(o.width, 1.6, 8), D = 1.9, hw = W / 2, hd = D / 2, r = k.random(o.seed),
      col = o.color || WOOD, E = 2.36, rise = 0.78, over = 0.42;
    const planks = (z, x0, x1, y0, y1) => {
      const n = Math.max(1, Math.round((x1 - x0) / 0.19)), w = (x1 - x0) / n;
      for (let i = 0; i < n; i++) k.box(col, x0 + (i + 0.5) * w, (y0 + y1) / 2, z, w - 0.012, y1 - y0, 0.05, { gain: 0.86 + r() * 0.28 });
    };
    k.box(DARKWOOD, 0, 0.04, 0, W + 0.1, 0.08, D + 0.1);
    planks(-hd + 0.03, -hw, hw, 0.08, E);
    planks(hd - 0.03, -hw, hw, 0.08, 1.02);
    // thin backing inside the boards, so no sky shows through the joints
    k.box(DARKWOOD, 0, (0.08 + E) / 2, -hd + 0.014, W - 0.02, E - 0.1, 0.012);
    k.box(DARKWOOD, 0, 0.55, hd - 0.046, W - 0.02, 0.92, 0.012);
    // side walls: boards running back to front
    for (const sx of [-1, 1]) {
      k.box(DARKWOOD, sx * (hw - 0.01), (0.08 + E) / 2, 0, 0.012, E - 0.1, D - 0.06);
      const n = 10, d = (D - 0.11) / n;
      for (let i = 0; i < n; i++) k.box(col, sx * (hw - 0.025), (0.08 + E) / 2, -hd + 0.055 + (i + 0.5) * d, 0.05, E - 0.08, d - 0.012, { gain: 0.8 + r() * 0.26 });
      for (const z of [-hd, hd]) k.box(DARKWOOD, sx * hw, E / 2, z, 0.13, E, 0.13);
      // gable end
      k.wedge(col, sx * (hw - 0.025), E + rise / 2, 0, 0.05, rise, D, { gain: 0.9 });
    }
    k.box(DARKWOOD, 0, E - 0.09, hd, W - 0.13, 0.18, 0.09);
    for (const y of [0.2, 0.9]) k.box(DARKWOOD, 0, y, hd + 0.005, W - 0.13, 0.07, 0.03);
    k.box("#a9764a", 0, 1.06, hd + 0.04, W + 0.16, 0.07, 0.48);
    // roof slabs, snow on top
    const run = hd + over, slope = Math.atan(rise / (hd + 0.02)), drop = run * Math.tan(slope), len = run / Math.cos(slope), a = slope * DEG,
      top = E + rise + 0.05;
    for (const s of [-1, 1]) {
      const zc = (s * run) / 2, yc = top - drop / 2, ny = Math.cos(slope), nz = s * Math.sin(slope);
      k.box("#5a2f27", 0, yc, zc, W + 0.4, 0.08, len, { rx: s * a });
      k.box(SNOW, 0, yc + ny * 0.082, zc + nz * 0.082, W + 0.34, 0.07, len - 0.1, { rx: s * a });
      const n = Math.round(W / 0.34);
      if (s > 0) for (let i = 0; i <= n; i++)
        k.ball(SNOW, -hw - 0.14 + (i * (W + 0.28)) / n, top - drop + 0.085, s * (run - 0.08), 0.22 + r() * 0.04, 0.075 + r() * 0.04, 0.12, { sides: 5 });
    }
    k.cyl(SNOW, 0, top + 0.09, 0, 0.09, W + 0.34, { rz: 90, sides: 8 });
    // eaves: greenery and a bulb string just under the front edge
    const ey = top - drop - 0.045, ez = hd + over - 0.06, spans = 2;
    for (let i = 0; i < spans; i++) {
      const x0 = -hw - 0.1 + (i * (W + 0.2)) / spans, x1 = -hw - 0.1 + ((i + 1) * (W + 0.2)) / spans;
      greenery(k, r, [x0, ey, ez], [x1, ey, ez], 0.1, 0.1, 1);
      cable(k, [x0, ey - 0.03, ez + 0.08], [x1, ey - 0.03, ez + 0.08], 0.12, Math.max(4, Math.round(W * 2.1)), { size: 0.045, segments: 6 });
    }
    for (const x of [-hw - 0.08, 0, hw + 0.08]) k.ball("#b8323a", x, ey, ez + 0.09, 0.075, 0.075, 0.05, { layer: "satin", sides: 8 });
    // shelves, goods and hanging pieces
    const kind = ["Ornaments", "Mugs", "Gingerbread", "Toys"].includes(o.goods) ? o.goods : "Ornaments";
    const row = (y, z, spacing) => {
      const n = Math.max(2, Math.floor((W - 0.4) / spacing));
      for (let i = 0; i < n; i++) goods(k, kind, -((n - 1) * spacing) / 2 + i * spacing + (r() - 0.5) * 0.04, y, z + (r() - 0.5) * 0.05, r);
    };
    for (const y of [1.32, 1.72]) {
      k.box("#a9764a", 0, y - 0.02, -hd + 0.19, W - 0.12, 0.04, 0.24);
      row(y, -hd + 0.2, kind === "Gingerbread" ? 0.37 : 0.29);
    }
    row(1.096, hd + 0.1, 0.34);
    for (let x = -hw + 0.3; x <= hw - 0.3; x += 0.4) {
      const drp = 0.14 + r() * 0.16, z = hd - 0.14, y = E - 0.18 - drp;
      k.box("#c9b58f", x, E - 0.09 - drp / 2, z, 0.008, drp + 0.02, 0.008);
      if (kind === "Mugs") goods(k, kind, x, y - 0.1, z, r);
      else if (kind === "Gingerbread") goods(k, kind, x, y - 0.15, z, r);
      else k.ball(pick(BRIGHT, r), x, y - 0.03, z, 0.05, 0.05, 0.05, { layer: "satin", sides: 5 });
    }
    // lamp: glowing tube under the lintel, real light inside
    k.box("#ffdca6", 0, E - 0.02, hd - 0.3, W - 0.6, 0.035, 0.07, glow);
    k.light(0, 2.05, 0.3, "#ffb060", 5, 6);
    k.solid(0, 0.05, W + 0.16, D + 0.3, 0, 3);
  },
};

// ------------------------------------------------------------------ strung lights
const stringLights = {
  size: [12, 5, 0.3],
  options: { length: 12, height: 5, height2: 5, sag: 0.8, bulbs: 24 },
  build(k, o) {
    const L = clamp(o.length, 0.5, 100), n = clamp(Math.round(o.bulbs), 1, 120), p = [0, o.height, 0], q = [L, o.height2, 0];
    cable(k, p, q, o.sag, n, { size: 0.085, segments: clamp(Math.round(L * 2), 10, 60) });
    const m = clamp(Math.round(n / 8), 1, 6);
    for (let i = 0; i < m; i++) {
      const [x, y, z] = along(p, q, o.sag, (i + 0.5) / m);
      k.light(x, y - 0.3, z, "#ffbd75", 5, 8);
    }
  },
};

const garland = {
  size: [6, 3.8, 0.4],
  options: { length: 6, height: 3.5 },
  build(k, o) {
    const L = clamp(o.length, 0.5, 60), y = o.height, n = Math.max(1, Math.round(L / 2)), w = L / n, r = k.random(5), z = 0.12;
    for (let i = 0; i < n; i++) {
      const x0 = -L / 2 + i * w, p = [x0, y, z], q = [x0 + w, y, z];
      greenery(k, r, p, q, 0.34, 0.14, 1);
      cable(k, [x0, y - 0.05, z + 0.15], [x0 + w, y - 0.05, z + 0.15], 0.34, 8, { size: 0.055, segments: 8 });
    }
    for (let i = 0; i <= n; i++) {
      const x = -L / 2 + i * w;
      greenery(k, r, [x, y, z], [x, y - 0.55, z], 0, 0.1, 1);
      for (const s of [-1, 1]) {
        k.cone("#a8303a", x + s * 0.11, y + 0.02, z + 0.16, 0.08, 0.22, { layer: "satin", sides: 4, rz: s * 90 });
        k.box("#a8303a", x + s * 0.05, y - 0.16, z + 0.15, 0.055, 0.28, 0.02, { layer: "satin", rz: s * 14 });
      }
      k.ball("#c0404a", x, y + 0.02, z + 0.17, 0.05, 0.05, 0.04, { layer: "satin", sides: 6 });
    }
    const m = clamp(Math.round(L / 3), 1, 4);
    for (let i = 0; i < m; i++) k.light(-L / 2 + ((i + 0.5) * L) / m, y - 0.45, 0.7, "#ffbd75", 5, 6);
  },
};

// ------------------------------------------------------------------ carousel
// A horse facing +z, its belly about 0.25 m above the frame origin.
function horse(f, coat, mane, cloth) {
  const s = { layer: "satin", sides: 7 };
  f.ball(coat, 0, 0.55, 0, 0.21, 0.24, 0.42, s);
  f.ball(coat, 0, 0.6, 0.27, 0.2, 0.25, 0.2, s);
  f.ball(coat, 0, 0.58, -0.27, 0.21, 0.24, 0.21, s);
  // neck, head, muzzle, ears
  f.cyl(coat, 0, 0.87, 0.43, 0.1, 0.52, { layer: "satin", sides: 7, rx: 32, r2: 0.14 });
  f.box(coat, 0, 1.12, 0.65, 0.15, 0.17, 0.33, { layer: "satin", rx: 32 });
  f.box(coat, 0, 1.0, 0.81, 0.11, 0.11, 0.14, { layer: "satin", rx: 32 });
  for (const x of [-0.05, 0.05]) {
    f.cone(coat, x, 1.27, 0.56, 0.035, 0.12, { layer: "satin", sides: 4, rz: -x * 200 });
    f.box("#15161a", x * 1.54, 1.16, 0.68, 0.012, 0.03, 0.035);
  }
  for (let i = 0; i < 5; i++) f.box(mane, 0, 1.2 - i * 0.1, 0.5 - i * 0.062, 0.07, 0.15, 0.11, { rx: 32 });
  f.cone(mane, 0, 0.44, -0.58, 0.1, 0.55, { sides: 6, rx: 215 });
  // saddle cloth, saddle, breast strap
  f.cyl(cloth, 0, 0.6, -0.02, 0.222, 0.36, { layer: "satin", sides: 10, rx: 90, r2: 0.252 });
  f.box("#5a2a1e", 0, 0.87, -0.03, 0.22, 0.07, 0.26);
  f.box("#5a2a1e", 0, 0.91, -0.16, 0.18, 0.09, 0.05);
  f.cyl(GOLD, 0, 0.62, 0.3, 0.212, 0.06, { layer: "satin", sides: 10, rx: 90, r2: 0.258 });
  // prancing legs: front pair lifted and bent, hind pair stretched back
  for (const x of [-0.12, 0.12]) {
    const lift = x < 0 ? 0.1 : 0, o = { sides: 5 };
    f.rod(coat, [x, 0.48, 0.3], [x, 0.3 + lift, 0.55], 0.058, o);
    f.rod(coat, [x, 0.3 + lift, 0.55], [x, 0.04 + lift * 1.6, 0.48], 0.04, o);
    f.box("#2b2420", x, 0.02 + lift * 1.6, 0.48, 0.085, 0.07, 0.095);
    f.rod(coat, [x, 0.5, -0.3], [x, 0.29, -0.52], 0.066, o);
    f.rod(coat, [x, 0.29, -0.52], [x, 0.04, -0.5 - lift], 0.042, o);
    f.box("#2b2420", x, 0.02, -0.5 - lift, 0.085, 0.07, 0.095);
  }
}
// Flat triangular sectors tiled into a many-sided cone.
function canopy(k, n, R, y, rise, colors, lift = 0, thick = 0.05) {
  const ap = R * Math.cos(Math.PI / n), L = Math.hypot(ap, rise), phi = Math.atan2(rise, ap), base = 2 * R * Math.sin(Math.PI / n);
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TAU, rad = ap / 2 + Math.sin(phi) * lift;
    k.wedge(colors[i % colors.length], Math.sin(a) * rad, y + rise / 2 + Math.cos(phi) * lift, Math.cos(a) * rad, thick, L, base, { rz: 90 - phi * DEG, ry: a * DEG - 90 });
  }
}

const carousel = {
  size: [11, 7, 11],
  options: { radius: 5, turn: 0, snow: true },
  build(k, o) {
    const R = clamp(o.radius, 2.5, 9), N = 16, deck = 0.35, eave = 3.75, rise = 2.1, r = k.random(3);
    k.cyl("#5d3a28", 0, 0.13, 0, R + 0.06, 0.26, { sides: 32 });
    k.cyl("#b98a55", 0, deck - 0.045, 0, R, 0.09, { sides: 32 });
    k.cyl(GOLD, 0, 0.245, 0, R + 0.09, 0.04, { layer: "satin", sides: 32 });
    for (let i = 0; i < 32; i++) {
      const a = ((i + 0.5) / 32) * TAU;
      bulb(k, Math.sin(a) * (R + 0.1), 0.13, Math.cos(a) * (R + 0.1), 0.06);
    }
    // mirrored centre drum
    const C = R * 0.24, panel = 2 * C * Math.tan(Math.PI / 12);
    k.cyl("#7b2c35", 0, (deck + eave) / 2, 0, C - 0.05, eave - deck, { sides: 12 });
    for (let i = 0; i < 12; i++) {
      const f = frame(k, 0, 0, 0, i * 30);
      f.box("#b9cbe0", 0, 1.95, C, panel - 0.14, 2.3, 0.04, satin);
      f.box("#e8f1ff", -panel * 0.14, 2.15, C + 0.027, 0.035, 1.5, 0.006, { rz: -12, layer: "satin" });
      f.box(GOLD, panel / 2 - 0.02, 1.95, C + 0.02, 0.07, 2.55, 0.07, satin);
      for (const y of [0.74, 3.16]) f.box(GOLD, 0, y, C + 0.01, panel - 0.04, 0.12, 0.07, satin);
      for (const y of [0.55, 3.45]) bulb(k, ...f.at(0, y, C + 0.07), 0.07);
    }
    // horses on their poles
    const PR = R - 0.85, n = clamp(Math.round((TAU * PR) / 2.9), 4, 10),
      coats = ["#ece8e0", "#8a5434", "#d9c29a", "#4a4550"], cloths = ["#b8323a", "#2f6fb0", "#2e8a57", "#d8a748"];
    for (let i = 0; i < n; i++) {
      const th = (i / n) * TAU + o.turn / DEG, x = Math.sin(th) * PR, z = Math.cos(th) * PR, y = deck + 0.12 + (i % 2) * 0.32;
      k.cyl(GOLD, x, (deck + eave) / 2, z, 0.032, eave - deck, { layer: "satin", sides: 8 });
      for (const yy of [deck + 0.04, eave - 0.1]) k.cyl(GOLD, x, yy, z, 0.07, 0.08, { layer: "satin", sides: 8 });
      horse(frame(k, x, y, z, th * DEG + 90), coats[i % 4], i % 4 === 1 ? "#2a1a12" : "#c9a24c", cloths[(i + 1) % 4]);
    }
    // crown: fascia with scallops and bulbs, striped roof, finial
    const RR = R + 0.3, side = 2 * RR * Math.sin(Math.PI / N), ap = RR * Math.cos(Math.PI / N);
    for (let i = 0; i < N; i++) {
      const a = ((i + 0.5) / N) * TAU, f = frame(k, 0, 0, 0, a * DEG), c = i % 2 ? "#efe6d2" : "#a82f3a";
      f.box(c, 0, eave - 0.16, ap - 0.03, side + 0.02, 0.36, 0.07);
      f.box(GOLD, 0, eave + 0.04, ap - 0.02, side + 0.04, 0.07, 0.11, satin);
      f.box(GOLD, 0, eave - 0.36, ap - 0.02, side + 0.04, 0.05, 0.1, satin);
      for (let j = 0; j < 3; j++) {
        const x = (j - 1) * (side / 3);
        f.cyl(c, x, eave - 0.39, ap - 0.03, side / 6.4, 0.055, { rx: 90, sides: 7 });
        bulb(k, ...f.at(x, eave - 0.16, ap + 0.045), 0.085);
      }
      // inner ribs under the roof
      f.rod(GOLD, [0, eave - 0.05, ap - 0.1], [0, eave + 0.2, C], 0.035, { layer: "satin", sides: 4 });
      for (const t of [0.35, 0.65]) bulb(k, ...f.at(0, eave - 0.1 + 0.25 * t, ap + (C - ap) * t), 0.06);
    }
    canopy(k, N, RR + 0.08, eave + 0.06, rise, ["#a82f3a", "#efe6d2"]);
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU, p = [Math.sin(a) * (RR + 0.1), eave + 0.11, Math.cos(a) * (RR + 0.1)], top = [0, eave + 0.11 + rise, 0];
      k.rod(GOLD, p, top, 0.03, { layer: "satin", sides: 4 });
      for (let j = 0; j < 5; j++) {
        const t = 0.07 + j * 0.16;
        bulb(k, p[0] * (1 - t), p[1] + rise * t + 0.06, p[2] * (1 - t), 0.065);
      }
      if (o.snow) k.ball(SNOW, Math.sin(a + Math.PI / N) * ap, eave + 0.13, Math.cos(a + Math.PI / N) * ap, 0.3 + r() * 0.15, 0.06, 0.16, { sides: 5, ry: (a + Math.PI / N) * DEG });
    }
    const tip = eave + 0.06 + rise;
    if (o.snow) canopy(k, N, RR * 0.36, tip - rise * 0.36, rise * 0.36, [SNOW], 0.085, 0.06);
    k.cyl(GOLD, 0, tip + 0.18, 0, 0.14, 0.4, { layer: "satin", sides: 10 });
    k.ball(GOLD, 0, tip + 0.52, 0, 0.19, 0.19, 0.19, { layer: "satin", sides: 10 });
    k.cyl(GOLD, 0, tip + 0.93, 0, 0.022, 0.62, { layer: "satin", sides: 6 });
    k.wedge("#b8323a", 0.2, tip + 1.12, 0, 0.02, 0.36, 0.22, { rz: -90 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.4;
      k.light(Math.sin(a) * R * 0.55, eave - 0.55, Math.cos(a) * R * 0.55, "#ffbd75", 11, 10);
    }
    k.walk(0, 0, R * 1.42, R * 1.42, deck);
    k.walk(0, 0, R * 1.9, R * 0.62, deck);
    k.walk(0, 0, R * 0.62, R * 1.9, deck);
    k.solid(0, 0, C * 1.8, C * 1.8, 0, 4);
  },
};

// ------------------------------------------------------------------ ice rink
// Clear safety panes that stand on top of the rink boards, in slim posts. width: along the boards; low/high: heights of the pane.
const rinkScreen = {
  size: [9, 2.6, 0.12],
  options: { width: 9, low: 1.15, high: 2.5 },
  build(k, o) {
    const W = clamp(o.width, 1, 40), n = Math.max(1, Math.round(W / 1.8)), h = o.high - o.low, y = o.low + h / 2;
    for (let i = 0; i <= n; i++) k.box("#59616e", -W / 2 + (i * W) / n, y, 0, 0.05, h, 0.06, satin);
    for (let i = 0; i < n; i++) k.box("#6d8090", -W / 2 + ((i + 0.5) * W) / n, y, 0, W / n - 0.05, h, 0.014, { layer: "glass" });
    k.box("#59616e", 0, o.high, 0, W + 0.05, 0.035, 0.05, satin);
    k.solid(0, 0, W, 0.12, 0, o.high);
  },
};
const iceRink = {
  size: [30, 6, 18],
  options: { width: 30, depth: 18 },
  build(k, o) {
    const W = clamp(o.width, 6, 80), D = clamp(o.depth, 6, 80), hw = W / 2, hd = D / 2, r = k.random(7), gate = Math.min(2.6, W / 3);
    k.box("#9fbdd6", 0, 0.025, 0, W, 0.05, D, satin);
    k.walk(0, 0, W, D, 0.05);
    // boards: kick strip, panels, wooden rail
    const board = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(-(z1 - z0), x1 - x0) * DEG, n = Math.max(1, Math.round(len / 1.5)),
        f = frame(k, (x0 + x1) / 2, 0, (z0 + z1) / 2, ang);
      for (let i = 0; i < n; i++) {
        const x = -len / 2 + ((i + 0.5) * len) / n;
        f.box("#d5dbe4", x, 0.58, 0, len / n - 0.025, 0.78, 0.09, satin);
        f.box("#3a4150", -len / 2 + (i * len) / n, 0.55, 0, 0.07, 1.1, 0.13);
      }
      f.box("#3a4150", len / 2, 0.55, 0, 0.07, 1.1, 0.13);
      f.box("#27466b", 0, 0.11, 0, len, 0.22, 0.12);
      f.box("#a8323c", 0, 0.985, 0, len, 0.05, 0.11);
      f.box("#9a6a42", 0, 1.11, 0, len + 0.14, 0.08, 0.18);
      k.solid((x0 + x1) / 2, (z0 + z1) / 2, Math.max(0.16, Math.abs(x1 - x0)), Math.max(0.16, Math.abs(z1 - z0)), 0, 1.15);
    };
    board(-hw, -hd, hw, -hd);
    board(-hw, -hd, -hw, hd);
    board(hw, -hd, hw, hd);
    board(-hw, hd, -gate / 2, hd);
    board(gate / 2, hd, hw, hd);
    // gate leaf standing open, outward
    const g = frame(k, -gate / 2, 0, hd + 0.12, -100);
    g.box("#d5dbe4", gate * 0.24, 0.6, 0, gate * 0.46, 0.8, 0.06, satin);
    g.box("#9a6a42", gate * 0.24, 1.04, 0, gate * 0.47, 0.07, 0.12);
    k.box("#2e333d", 0, 0.034, hd, gate - 0.2, 0.068, 0.5);
    // skate scratches: short runs of thin arcs
    const count = clamp(Math.round((W * D) / 8), 12, 80);
    for (let i = 0; i < count; i++) {
      const R = 1 + r() * 3.5, cx = (r() - 0.5) * (W - 5), cz = (r() - 0.5) * (D - 5), a0 = r() * TAU, sweep = Math.min(1.6, (1.2 + r() * 2.8) / R);
      let last = null;
      for (let j = 0; j <= 4; j++) {
        const a = a0 + (sweep * j) / 4, p = [clamp(cx + Math.cos(a) * R, -hw + 0.3, hw - 0.3), clamp(cz + Math.sin(a) * R, -hd + 0.3, hd - 0.3)];
        if (last) {
          const L = Math.hypot(p[0] - last[0], p[1] - last[1]);
          if (L > 0.02) k.box("#cfe0ee", (p[0] + last[0]) / 2, 0.056 + (i % 3) * 0.0004, (p[1] + last[1]) / 2, 0.016, 0.002, L, { layer: "satin", ry: Math.atan2(p[0] - last[0], p[1] - last[1]) * DEG });
        }
        last = p;
      }
    }
    // corner masts and lights crossing overhead
    const mx = hw + 0.45, mz = hd + 0.45, H = 5.6;
    const corners = [[-mx, -mz], [mx, -mz], [mx, mz], [-mx, mz]];
    for (const [x, z] of corners) {
      k.cyl(IRON, x, 0.12, z, 0.24, 0.24, { sides: 10 });
      k.cyl(IRON, x, H / 2, z, 0.075, H, { sides: 8 });
      k.cyl(IRON, x, H + 0.03, z, 0.2, 0.07, { sides: 8 });
      k.ball("#ffe2b0", x, H + 0.24, z, 0.18, 0.2, 0.18, { layer: "glow", sides: 8 });
      k.cone(IRON, x, H + 0.52, z, 0.24, 0.2, { sides: 8 });
      k.light(x * 0.86, H - 0.6, z * 0.82, "#ffcf9a", 24, Math.max(14, W * 0.6));
      k.solid(x, z, 0.3, 0.3, 0, H);
    }
    const top = corners.map(([x, z]) => [x, H - 0.05, z]), per = (p, q) => clamp(Math.round(Math.hypot(q[0] - p[0], q[2] - p[2]) / 0.8), 6, 50);
    for (const [a, b, sag] of [[0, 2, 1.4], [1, 3, 1.55], [0, 1, 0.9], [1, 2, 0.7], [2, 3, 0.9], [3, 0, 0.7]])
      cable(k, top[a], top[b], sag, per(top[a], top[b]), { size: 0.09, segments: 18 });
    for (const x of [-hw * 0.45, hw * 0.45]) k.light(x, 3.8, 0, "#ffd4a3", 18, Math.max(14, W * 0.5));
  },
};

// ------------------------------------------------------------------ trees and snow
const bareTree = {
  size: [5, 7, 5],
  options: { height: 7, seed: 1, snow: true },
  build(k, o) {
    const H = clamp(o.height, 1.5, 25), r = k.random(o.seed + 17), bark = "#4b3b33";
    const limb = (p, q, rad, level) => {
      k.rod(bark, p, q, rad, { sides: level ? 4 : 8 });
      const flat = Math.hypot(q[0] - p[0], q[2] - p[2]) / Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      if (o.snow && level && flat > 0.45)
        k.rod(SNOW, [p[0], p[1] + rad * 1.1, p[2]], [q[0], q[1] + rad * 0.8, q[2]], rad * 0.6, { sides: 3 });
    };
    const branch = (p, dir, len, rad, level) => {
      const q = [p[0] + dir[0] * len, p[1] + dir[1] * len, p[2] + dir[2] * len];
      limb(p, q, rad, level);
      if (level >= 3) return;
      const kids = level === 0 ? 5 : 3, turn = r() * TAU;
      for (let i = 0; i < kids; i++) {
        const t = i === kids - 1 ? 1 : 0.45 + (0.5 * i) / kids, a = turn + i * 2.4,
          base = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t],
          out = 0.55 + r() * 0.45,
          d = [dir[0] * 0.5 + Math.sin(a) * out, dir[1] * 0.5 + 0.45 + r() * 0.3, dir[2] * 0.5 + Math.cos(a) * out],
          m = Math.hypot(...d);
        branch(base, d.map((x) => x / m), len * (level === 0 ? 0.72 : 0.62) * (0.85 + r() * 0.3), rad * 0.45, level + 1);
      }
    };
    branch([0, 0, 0], [0, 1, 0], H * 0.46, H * 0.028, 0);
    k.cone(bark, 0, H * 0.03, 0, H * 0.048, H * 0.08, { sides: 8 });
    if (o.snow) k.ball(SNOW, 0, 0, 0, H * 0.09, H * 0.018, H * 0.09, { sides: 8 });
    k.solid(0, 0, H * 0.08, H * 0.08, 0, H);
  },
};

const snowbank = {
  size: [4, 0.6, 1.3],
  options: { length: 4, height: 0.6, seed: 1 },
  build(k, o) {
    const L = clamp(o.length, 0.5, 40), H = clamp(o.height, 0.1, 3), r = k.random(o.seed + 29),
      n = clamp(Math.round(L / (H * 0.75)), 3, 18);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = -L / 2 + t * L, fall = 0.55 + 0.45 * Math.sin(Math.PI * t),
        h = H * fall * (0.8 + r() * 0.2), rx = Math.min((L / n) * 1.8, H * 2.2);
      k.ball(SNOW, clamp(x, -L / 2 + rx, L / 2 - rx), 0, (r() - 0.5) * H * 0.3, rx, h, H * (0.8 + r() * 0.3) * fall + 0.1, { sides: 9, ry: (r() - 0.5) * 25 });
      k.ball(SNOW, x + (r() - 0.5) * 0.3, 0, H * 0.7 + r() * 0.15, H * 0.4, H * 0.28 * (0.6 + r()), H * 0.4, { sides: 7, gain: 0.97 });
    }
    k.solid(0, 0.05, L, H * 1.8, 0, H);
  },
};

const snowman = {
  size: [1.1, 1.8, 0.9],
  options: {},
  build(k) {
    const s = { sides: 14 };
    k.ball(SNOW, 0, 0.38, 0, 0.43, 0.4, 0.43, s);
    k.ball(SNOW, 0, 0.95, 0, 0.31, 0.3, 0.31, s);
    k.ball(SNOW, 0, 1.38, 0, 0.21, 0.21, 0.21, s);
    for (const x of [-0.07, 0.07]) k.ball("#14151a", x, 1.43, 0.19, 0.025, 0.025, 0.025, { sides: 6 });
    k.cone("#e0762a", 0, 1.37, 0.3, 0.035, 0.22, { sides: 8, rx: 90 });
    for (let i = 0; i < 5; i++) k.box("#14151a", (i - 2) * 0.033, 1.29 + Math.abs(i - 2) * 0.012, 0.195, 0.022, 0.022, 0.02);
    for (const y of [0.83, 0.97, 1.09]) k.ball("#14151a", 0, y, 0.302 - Math.abs(y - 0.95) * 0.22, 0.03, 0.03, 0.025, { sides: 6 });
    k.cyl("#b4323c", 0, 1.19, 0, 0.2, 0.09, { sides: 14 });
    k.box("#b4323c", 0.11, 1.04, 0.25, 0.09, 0.3, 0.035, { rz: 8, rx: -14 });
    k.cyl("#1c1e25", 0, 1.57, 0, 0.21, 0.03, { sides: 14 });
    k.cyl("#1c1e25", 0, 1.7, 0, 0.13, 0.24, { sides: 14 });
    k.cyl("#b4323c", 0, 1.62, 0, 0.137, 0.05, { sides: 14 });
    for (const x of [-1, 1]) {
      const a = [x * 0.27, 1.02, 0], b = [x * 0.62, 1.25, 0.05];
      k.rod("#4b3424", a, b, 0.022);
      k.rod("#4b3424", b, [x * 0.72, 1.39, 0.08], 0.013);
      k.rod("#4b3424", b, [x * 0.76, 1.25, 0.04], 0.013);
    }
    k.solid(0, 0, 0.8, 0.8, 0, 1.7);
  },
};

// ------------------------------------------------------------------ street props
const barrelTable = {
  size: [1, 1.25, 1],
  options: {},
  build(k) {
    for (const [y, rad, h] of [[0.12, 0.29, 0.24], [0.5, 0.335, 0.52], [0.88, 0.29, 0.24]]) k.cyl("#7c5134", 0, y, 0, rad, h, { sides: 14 });
    for (let i = 0; i < 14; i++) {
      const f = frame(k, 0, 0, 0, (i / 14) * 360);
      f.box(DARKWOOD, 0, 0.5, 0.329, 0.012, 0.5, 0.012);
    }
    for (const [y, rad] of [[0.07, 0.3], [0.25, 0.345], [0.75, 0.345], [0.93, 0.3]]) k.cyl(IRON, 0, y, 0, rad, 0.04, { layer: "satin", sides: 14 });
    k.cyl("#a9764a", 0, 1.035, 0, 0.47, 0.07, { sides: 20 });
    k.cyl(DARKWOOD, 0, 0.995, 0, 0.4, 0.014, { sides: 20 });
    // paper cups
    for (const [x, z] of [[0.19, 0.17], [-0.23, 0.06], [0.05, -0.22]]) {
      k.cyl("#e9e3d6", x, 1.13, z, 0.04, 0.12, { sides: 10 });
      k.cyl("#a8323c", x, 1.125, z, 0.0465, 0.05, { sides: 10 });
      k.cyl("#e9e3d6", x, 1.19, z, 0.046, 0.012, { sides: 10 });
      k.cyl("#4a1a1c", x, 1.1975, z, 0.036, 0.004, { sides: 10 });
    }
    // small candle jar
    k.cyl("#ffc978", -0.03, 1.115, 0.03, 0.035, 0.09, { layer: "glow", sides: 8 });
    k.cyl(IRON, -0.03, 1.165, 0.03, 0.04, 0.012, { sides: 8 });
    k.solid(0, 0, 0.8, 0.8, 0, 1.07);
  },
};

const fireBasket = {
  size: [0.9, 1.4, 0.9],
  options: {},
  build(k) {
    const r = k.random(4), R = 0.3, y0 = 0.45, y1 = 0.92;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.5;
      k.rod(IRON, [Math.sin(a) * 0.36, 0, Math.cos(a) * 0.36], [Math.sin(a) * 0.2, y0 + 0.02, Math.cos(a) * 0.2], 0.025);
    }
    k.cyl(IRON, 0, y0, 0, R * 0.82, 0.04, { sides: 12 });
    const ring = (y, rad) => {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU, b = ((i + 1) / 16) * TAU;
        k.rod(IRON, [Math.sin(a) * rad, y, Math.cos(a) * rad], [Math.sin(b) * rad, y, Math.cos(b) * rad], 0.014, { sides: 4 });
      }
    };
    ring(y0 + 0.02, R * 0.85);
    ring(y0 + 0.24, R * 0.94);
    ring(y1, R * 1.05);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      k.rod(IRON, [Math.sin(a) * R * 0.84, y0, Math.cos(a) * R * 0.84], [Math.sin(a) * R * 1.07, y1 + 0.07, Math.cos(a) * R * 1.07], 0.012, { sides: 4 });
    }
    for (let i = 0; i < 16; i++) {
      const a = r() * TAU, d = r() * 0.2;
      k.box(pick(["#ff6a1f", "#ff8c2e", "#c23c12"], r), Math.sin(a) * d, y0 + 0.07 + r() * 0.08, Math.cos(a) * d, 0.09, 0.07, 0.09, { layer: "glow", ry: r() * 90, rz: r() * 40 });
    }
    for (let i = 0; i < 5; i++) {
      const a = i * 72;
      k.cyl("#3b2416", Math.sin(a / DEG) * 0.07, y0 + 0.24, Math.cos(a / DEG) * 0.07, 0.045, 0.42, { ry: a + 90, rz: 62, sides: 7 });
    }
    // flames: tall thin tongues, hotter in the middle
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4, d = 0.03 + 0.016 * i, h = 0.52 - 0.028 * i + r() * 0.1;
      k.cone(i < 3 ? "#ffd05a" : i < 7 ? "#ff9227" : "#e8561a", Math.sin(a) * d, y0 + 0.3 + h / 2, Math.cos(a) * d, 0.055 + r() * 0.02, h, { layer: "glow", sides: 5, rz: (r() - 0.5) * 18, rx: (r() - 0.5) * 18 });
    }
    for (let i = 0; i < 6; i++) bulb(k, (r() - 0.5) * 0.4, 1.25 + r() * 0.5, (r() - 0.5) * 0.4, 0.014, "#ffab45");
    k.light(0, 1.35, 0, "#ff8a35", 13, 9);
    k.solid(0, 0, 0.7, 0.7, 0, 1.2);
  },
};

const sleigh = {
  size: [1.2, 1.35, 2.6],
  options: {},
  build(k) {
    const red = "#9e2b35", s = { layer: "satin" };
    for (const x of [-0.48, 0.48]) {
      // runner with a curled front
      const path = [[-1.1, 0.14], [-0.95, 0.035], [0.7, 0.035], [1.0, 0.1], [1.2, 0.28], [1.27, 0.52], [1.18, 0.68], [1.04, 0.66], [1.0, 0.54]];
      for (let i = 1; i < path.length; i++) k.rod(GOLD, [x, path[i - 1][1], path[i - 1][0]], [x, path[i][1], path[i][0]], 0.033, s);
      for (const z of [-0.65, 0, 0.6]) k.rod(IRON, [x, 0.05, z], [x * 0.85, 0.36, z], 0.025);
      const sx = x * 0.96;
      k.box(red, sx, 0.55, -0.1, 0.07, 0.38, 1.4, s);
      k.box(red, sx, 0.86, -0.63, 0.07, 0.26, 0.34, s);
      k.box(red, sx, 0.8, 0.52, 0.07, 0.14, 0.22, s);
      k.cyl(red, sx, 0.73, -0.45, 0.14, 0.072, { rz: 90, layer: "satin", sides: 12 });
      k.rod(GOLD, [sx, 0.76, -0.2], [sx, 0.76, 0.42], 0.022, s);
      k.rod(GOLD, [sx, 0.76, 0.42], [sx, 0.89, 0.62], 0.022, s);
      k.rod(GOLD, [sx, 1.0, -0.8], [sx, 1.0, -0.47], 0.028, s);
      k.box(GOLD, x * 1.04, 0.42, -0.1, 0.012, 0.03, 1.3, s);
    }
    k.box(DARKWOOD, 0, 0.38, -0.08, 0.86, 0.07, 1.46);
    k.box(red, 0, 0.72, -0.81, 0.88, 0.76, 0.07, { rx: -8, layer: "satin" });
    k.cyl(GOLD, 0, 1.1, -0.862, 0.035, 0.96, { rz: 90, layer: "satin", sides: 8 });
    k.box(red, 0, 0.66, 0.66, 0.88, 0.58, 0.07, { rx: 18, layer: "satin" });
    k.box("#2e4a38", 0, 0.62, -0.48, 0.84, 0.14, 0.44);
    k.box("#8a6242", -0.18, 0.56, 0.2, 0.34, 0.3, 0.34, { ry: 12 });
    k.box("#2f6fb0", 0.2, 0.52, 0.25, 0.26, 0.22, 0.26, { ry: -18, layer: "satin" });
    k.ball("#8b7355", 0.05, 0.84, -0.35, 0.24, 0.24, 0.2, { sides: 9 });
    k.solid(0, 0.05, 1.1, 2.4, 0, 1.1);
  },
};

function gift(k, x, y, z, w, h, d, yaw, col, rib) {
  const f = frame(k, x, y, z, yaw);
  f.box(col, 0, h / 2, 0, w, h, d, satin);
  f.box(rib, 0, h / 2, 0, w * 0.16, h + 0.012, d + 0.012, satin);
  f.box(rib, 0, h / 2, 0, w + 0.024, h + 0.024, d * 0.16, satin);
  for (const s of [-1, 1]) f.ball(rib, s * w * 0.11, h + 0.045, 0, w * 0.12, 0.035, d * 0.09, { layer: "satin", sides: 6, rz: s * 24 });
}
const giftPile = {
  size: [1.6, 0.9, 1.2],
  options: { count: 6, seed: 1 },
  build(k, o) {
    const n = clamp(Math.round(o.count), 1, 12), r = k.random(o.seed + 41),
      cols = ["#a8323c", "#2e6b4a", "#2f5d94", "#e4ddcb", "#d09a3c", "#6d3f7c"],
      spots = [[-0.38, -0.12], [0.3, -0.18], [0.02, 0.28], [-0.55, 0.32], [0.62, 0.2], [0, -0.5]], tops = [];
    for (let i = 0; i < n; i++) {
      const up = i >= 6 && tops.length, base = up ? tops[(i - 6) % tops.length] : null,
        shrink = up ? 0.6 : 1,
        w = (0.26 + r() * 0.24) * shrink, h = (0.16 + r() * 0.3) * shrink, d = (0.24 + r() * 0.2) * shrink,
        x = up ? base[0] : spots[i % 6][0], z = up ? base[2] : spots[i % 6][1], y = up ? base[1] : 0,
        col = cols[(i + Math.floor(r() * 6)) % 6], rib = col === "#e4ddcb" ? "#a8323c" : r() < 0.5 ? GOLD : "#e8e4da";
      gift(k, x, y, z, w, h, d, (r() - 0.5) * 50, col, rib);
      if (!up) tops.push([x, h + 0.018, z]);
    }
    k.solid(0, 0, 1.4, 1.1, 0, 0.6);
  },
};

// ------------------------------------------------------------------ stage and sound
// A square lattice beam from p to q.
function truss(k, p, q, size = 0.26) {
  const A = [p, q], vertical = Math.abs(q[1] - p[1]) > Math.abs(q[0] - p[0]) + Math.abs(q[2] - p[2]),
    u = vertical || Math.abs(q[0] - p[0]) < 0.01 ? [size / 2, 0, 0] : [0, 0, size / 2],
    v = vertical ? [0, 0, size / 2] : [0, size / 2, 0],
    corner = (t, i) => {
      const a = i === 0 || i === 3 ? -1 : 1, b = i < 2 ? -1 : 1;
      return [0, 1, 2].map((j) => A[0][j] + (A[1][j] - A[0][j]) * t + a * u[j] + b * v[j]);
    },
    n = Math.max(2, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / 0.45)), o = { layer: "satin", sides: 4 };
  for (let i = 0; i < 4; i++) {
    k.rod("#9aa1ad", corner(0, i), corner(1, i), 0.022, o);
    for (let j = 0; j < n; j++) k.rod("#8b929e", corner(j / n, i), corner((j + 1) / n, (i + 1) % 4), 0.01, { sides: 3 });
  }
}
const stage = {
  size: [9, 4.6, 5.4],
  options: { width: 8, depth: 5, height: 0.8, truss: true },
  build(k, o) {
    const W = clamp(o.width, 2, 30), D = clamp(o.depth, 2, 20), H = clamp(o.height, 0.2, 2), hw = W / 2, hd = D / 2;
    k.box("#2a2d35", 0, (H - 0.08) / 2, 0, W - 0.08, H - 0.08, D - 0.08);
    const n = Math.round(W / 0.3);
    for (let i = 0; i < n; i++) k.box("#8a6242", -hw + ((i + 0.5) * W) / n, H - 0.04, 0, W / n - 0.01, 0.08, D, { gain: 0.9 + ((i * 7) % 5) * 0.045 });
    k.box(IRON, 0, H - 0.055, hd + 0.01, W + 0.04, 0.1, 0.03);
    // pleated skirt and footlights
    for (let x = -hw + 0.12; x < hw - 0.1; x += 0.24) k.box("#1d1f27", x, (H - 0.11) / 2, hd - 0.02, 0.11, H - 0.11, 0.05);
    for (let x = -hw + 0.4; x <= hw - 0.35; x += 0.8) k.box("#ffd596", x, H - 0.055, hd + 0.03, 0.16, 0.035, 0.012, glow);
    k.walk(0, 0, W, D, H);
    k.solid(0, 0, W, D, 0, H - 0.1);
    // steps at the +x end
    const steps = Math.max(0, Math.ceil(H / 0.27) - 1), run = 0.34;
    for (let i = 0; i < steps; i++) {
      const h = (H * (steps - i)) / (steps + 1), x = hw + run * (i + 0.5);
      k.box("#4a3b30", x, h / 2 - 0.02, hd - 0.8, run, h - 0.04, 1.2);
      k.box("#8a6242", x, h - 0.02, hd - 0.8, run + 0.02, 0.04, 1.24);
      k.walk(x, hd - 0.8, run, 1.2, h);
    }
    if (!o.truss) return;
    const tx = hw - 0.2, tz = hd - 0.2, T = H + 3.6;
    for (const x of [-tx, tx])
      for (const z of [-tz, tz]) {
        k.box(IRON, x, H + 0.025, z, 0.5, 0.05, 0.5);
        truss(k, [x, H + 0.05, z], [x, T - 0.13, z]);
        k.solid(x, z, 0.3, 0.3, H, T);
      }
    for (const z of [-tz, tz]) truss(k, [-tx - 0.13, T, z], [tx + 0.13, T, z]);
    for (const x of [-tx, tx]) truss(k, [x, T, -tz + 0.13], [x, T, tz - 0.13]);
    // spot heads: two on the front beam, two on the back, angled at the deck
    const hues = ["#ff4f7b", "#4fa8ff", "#ffb347", "#a46bff"];
    [[-0.55, 1], [0.55, 1], [-0.28, -1], [0.28, -1]].forEach(([fx, s], i) => {
      const x = fx * W * 0.8, z = s * tz, y = T - 0.42, tilt = -s * 145;
      k.box(IRON, x, T - 0.21, z, 0.07, 0.18, 0.07);
      const d = [0, Math.cos(tilt / DEG), Math.sin(tilt / DEG)];
      k.cyl("#31353f", x, y, z, 0.15, 0.32, { rx: tilt, layer: "satin", sides: 12 });
      k.cyl(hues[i], x, y + d[1] * 0.17, z + d[2] * 0.17, 0.125, 0.025, { rx: tilt, layer: "glow", gain: 1.4, sides: 12 });
      k.light(x, H + 2.2, z * 0.5, hues[i], 9, 8);
    });
  },
};

const speakerStack = {
  size: [0.9, 1.9, 0.7],
  options: {},
  build(k) {
    const cab = (y, w, h, d, drivers) => {
      k.box("#1b1d23", 0, y + h / 2, 0, w, h, d);
      k.box("#2b2e37", 0, y + h / 2, d / 2 + 0.006, w - 0.08, h - 0.08, 0.012);
      for (const [x, dy, rad] of drivers) {
        k.cyl("#565c69", x, y + dy, d / 2 + 0.018, rad, 0.012, { rx: 90, layer: "satin", sides: 16 });
        k.cyl("#0e0f13", x, y + dy, d / 2 + 0.026, rad * 0.84, 0.012, { rx: 90, sides: 16 });
        k.cone("#3a3f4a", x, y + dy, d / 2 + 0.05, rad * 0.32, 0.036, { rx: 90, sides: 12 });
      }
      for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) for (const yy of [y + 0.03, y + h - 0.03]) k.box("#8d939f", x, yy, d / 2 + 0.01, 0.045, 0.045, 0.02, satin);
    };
    for (const x of [-0.36, 0.36]) k.box(IRON, x, 0.03, 0, 0.1, 0.06, 0.62);
    cab(0.06, 0.88, 0.66, 0.66, [[0, 0.33, 0.25]]);
    cab(0.725, 0.88, 0.66, 0.66, [[0, 0.33, 0.25]]);
    cab(1.39, 0.66, 0.46, 0.46, [[-0.14, 0.23, 0.12], [0.17, 0.23, 0.07]]);
    k.box("#7dffb0", 0.26, 1.8, 0.246, 0.02, 0.02, 0.008, glow);
    k.solid(0, 0, 0.9, 0.7, 0, 1.85);
  },
};

const bollardLights = {
  size: [6, 0.95, 0.3],
  options: { count: 4, spacing: 1.8 },
  build(k, o) {
    const n = clamp(Math.round(o.count), 1, 30), sp = clamp(o.spacing, 0.4, 10);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * sp;
      k.cyl(IRON, x, 0.025, 0, 0.13, 0.05, { sides: 12 });
      k.cyl(IRON, x, 0.37, 0, 0.065, 0.66, { sides: 12 });
      k.cyl("#ffdca4", x, 0.77, 0, 0.055, 0.14, { layer: "glow", sides: 12 });
      for (let j = 0; j < 4; j++) {
        const a = (j / 4) * TAU + 0.785;
        k.box(IRON, x + Math.sin(a) * 0.064, 0.77, Math.cos(a) * 0.064, 0.012, 0.16, 0.012);
      }
      k.cyl(IRON, x, 0.865, 0, 0.1, 0.05, { sides: 12 });
      k.cone(IRON, x, 0.92, 0, 0.085, 0.06, { sides: 12 });
      if (i % 2 === 0) k.light(x, 0.8, 0.28, "#ffc184", 3, 5);
      k.solid(x, 0, 0.2, 0.2, 0, 0.95);
    }
  },
};

// One person's line of boot prints pressed into snow, walking toward +z from the origin; turn bends the line (degrees
// over its length, + toward +x). Static: frame them behind the walker, not ahead.
const bootPrints = {
  size: [0.5, 0.03, 4],
  options: { length: 4, turn: 0, straight: 0, small: false },
  build(k, o) {
    const len = clamp(o.length, 0.5, 20), step = o.small ? 0.58 : 0.68, s = o.small ? 0.86 : 1;
    let x = 0, z = 0;
    for (let i = 0; i * step < len; i++) {
      const u = Math.max(0, i * step - o.straight) / Math.max(0.1, len - o.straight), a = (o.turn * Math.min(1, u * 1.4) * Math.PI) / 180, side = i % 2 ? 1 : -1;
      const px = x + side * 0.1 * Math.cos(a), pz = z - side * 0.1 * Math.sin(a), ry = (a * 180) / Math.PI;
      const f = (d) => [px + Math.sin(a) * d, pz + Math.cos(a) * d];
      const [bx, bz] = f(0.05 * s), [hx, hz] = f(-0.1 * s);
      k.box("#6f7f98", bx, 0.006, bz, 0.105 * s, 0.006, 0.17 * s, { ry });
      k.box("#6f7f98", hx, 0.006, hz, 0.08 * s, 0.006, 0.09 * s, { ry });
      k.box("#e6edf7", bx, 0.003, bz, 0.135 * s, 0.006, 0.2 * s, { ry });
      x += Math.sin(a) * step;
      z += Math.cos(a) * step;
    }
  },
};
// Fresh snow settled on something: a shoulder, a hat, a parcel.
const snowCap = {
  size: [0.17, 0.05, 0.14],
  options: {},
  build(k) {
    k.ball("#f4f8ff", 0, 0.012, 0, 0.085, 0.026, 0.07);
    k.ball("#ffffff", 0.025, 0.024, 0.01, 0.05, 0.022, 0.045);
    k.ball("#ffffff", -0.035, 0.018, -0.012, 0.042, 0.02, 0.038);
  },
};

// A cut block of clear ice for a statue to stand on. crack: 0 whole, 1 a crack from the top that forks halfway down its front (+z).
const icePlinth = {
  size: [0.7, 0.3, 0.6],
  options: { width: 0.66, height: 0.3, depth: 0.56, crack: 0 },
  build(k, o) {
    const { width: w, height: h, depth: d } = o, f = d / 2 + 0.001;
    k.box("#5f9dc6", 0, h / 2, 0, w, h, d, { layer: "satin" });
    k.box("#a8d3ec", 0, h - 0.004, 0, w + 0.012, 0.012, d + 0.012, { layer: "satin" });
    k.box("#eef4fb", 0, 0.012, 0, w + 0.14, 0.03, d + 0.14);
    const r = k.random(5);
    for (let i = 0; i < 26; i++) k.ball("#e4f4fc", (r() - 0.5) * w * 0.94, 0.03 + r() * (h - 0.05), f - 0.001, 0.0016 + r() * 0.002, 0.0016 + r() * 0.003, 0.0008, { layer: "satin", sides: 6 });
    if (o.crack) {
      const line = (pts) => pts.slice(1).forEach((q, i) => (k.rod("#f4fbff", [...pts[i], f], [...q, f], 0.0022, { sides: 5 }), k.rod("#3f6a82", [...pts[i], f + 0.0016], [...q, f + 0.0016], 0.0008, { sides: 4 })));
      line([[0.004, h], [-0.003, h * 0.9], [0.005, h * 0.8], [0, h * 0.68], [0.002, h * 0.6]]);
      line([[0.002, h * 0.6], [-0.02, h * 0.5], [-0.034, h * 0.42], [-0.062, h * 0.3], [-0.078, h * 0.16], [-0.1, 0.03]]);
      line([[0.002, h * 0.6], [0.018, h * 0.52], [0.04, h * 0.4], [0.056, h * 0.31], [0.084, h * 0.18], [0.098, 0.03]]);
    }
    k.solid(0, 0, w, d, 0, 2);
  },
};

const ICE = { layer: "ice" }, CLEAR = { layer: "glass" };
const iceTone = ["#bfe4f7", "#a4d3ef", "#d5effb"];
// The same dome laid in courses of thick, half-clear ice blocks with snowy joints: people behind it are soft shapes.
function iceBlocks(k, o) {
  const R = o.radius, n = o.sides, step = 360 / n, rad = Math.PI / 180, low = 3, rows = o.rows, rise = 90 / rows, T0 = 0.22, CLOUDY = { layer: "cloudy" };
  const at = (el, az, r = R) => [r * Math.cos(el * rad) * Math.sin(az * rad), o.wall + r * Math.sin(el * rad), r * Math.cos(el * rad) * Math.cos(az * rad)];
  const gap = (az) => Math.abs((((az - o.door) % 360) + 540) % 360 - 180), tone = ["#cfe6f0", "#bcdcea", "#dcedf4"];
  const lay = (el, az, y, h, w, rx, i) => { const [x, , z] = at(el, az); k.box(tone[(i * 7) % 3], x, y, z, w - 0.02, h - 0.02, T0, { ry: az, rx, ...CLOUDY }); };
  for (let j = 0; j < low; j++) for (let i = 0; i < n; i++) {
    const az = (i + (j % 2) / 2) * step, h = o.wall / low, w = 2 * R * Math.tan((step / 2) * rad);
    if (gap(az) < o.open / 2 + step * 0.3) continue;
    lay(0, az, h * (j + 0.5), h, w, 0, i + j);
    const [x, , z] = at(0, az);
    k.box("#e9f3f9", x, h * (j + 1), z, w, 0.016, T0 * 0.9, { ry: az });
    if (!j) k.box("#eef5fb", x, 0.04, z, w + 0.06, 0.1, T0 + 0.2, { ry: az });
  }
  for (let j = 0; j < rows; j++) { const m = Math.max(5, Math.round(n * Math.cos((j + 0.5) * rise * rad))), st = 360 / m; for (let i = 0; i < m; i++) {
    const az = (i + ((j + 1) % 2) / 2) * st, el = (j + 0.5) * rise, w = 2 * R * Math.cos(el * rad) * Math.tan((st / 2) * rad), h = 2 * R * Math.tan((rise / 2) * rad), [x, y, z] = at(el, az);
    if (gap(az) < o.open / 2 + st * 0.3 && at(j * rise, 0)[1] < 2.0) continue;
    k.box(tone[(i * 5 + j) % 3], x, y, z, w - 0.02, h - 0.02, T0, { ry: az, rx: -el, ...CLOUDY });
    const a = at((j + 1) * rise, az - st / 2), b = at((j + 1) * rise, az + st / 2);
    if (j < rows - 1) k.rod("#e9f3f9", a, b, 0.016, { sides: 5 });
  } }
  // the doorway: a frame of solid blocks and a lintel
  const a0 = o.door - o.open / 2 - 2, a1 = o.door + o.open / 2 + 2;
  for (const a of [a0, a1]) for (let y = 0.17; y < 2.1; y += 0.34) { const p = at(0, a, R + 0.08); k.box(iceTone[1], p[0], y, p[2], 0.34, 0.32, 0.5, { ry: a, ...ICE }); }
  const [lx, , lz] = at(0, o.door, R * Math.cos(o.open / 2 * rad) + 0.12); k.box(iceTone[2], lx, 2.28, lz, 2 * R * Math.sin((o.open / 2 + 4) * rad), 0.34, 0.5, { ry: o.door, ...ICE });
  k.light(0, 3.2, 0, "#ffe2bd", 20, 10);
  k.light(0, 0.6, -1.2, "#8fd0ff", 7, 7);
}
// A walk-in dome of clear ice panels with pale joints. door: degrees around from +z where the arch is; open: its width in degrees.
const iceDome = {
  size: [6.6, 3.4, 6.6],
  options: { radius: 3.2, door: 270, open: 28, sides: 18, rows: 6, wall: 1.2, ice: "Clear" },
  build(k, o) {
    if (o.ice === "Blocks") return iceBlocks(k, o);
    const R = o.radius, n = o.sides, m = o.rows, step = 360 / n, rise = 90 / m, rad = Math.PI / 180;
    const at = (el, az, r = R) => [r * Math.cos(el * rad) * Math.sin(az * rad), o.wall + r * Math.sin(el * rad), r * Math.cos(el * rad) * Math.cos(az * rad)];
    const gap = (az) => Math.abs((((az - o.door) % 360) + 540) % 360 - 180);
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      const az = i * step, e0 = j * rise, e1 = e0 + rise, el = (e0 + e1) / 2, top = 2.15;
      if (gap(az) < o.open / 2 + step * 0.4 && at(e0, 0)[1] < top - 0.1) continue;
      const w = 2 * R * Math.cos(el * rad) * Math.tan((step / 2) * rad), h = 2 * R * Math.tan((rise / 2) * rad);
      k.box("#46697c", ...at(el, az), w, h, 0.07, { ry: az, rx: -el, ...CLEAR });
      if (j < m - 1) k.rod("#d8f0fb", at(e0, az - step / 2), at(e1, az - step / 2), 0.013, { sides: 5, ...ICE });
      if (j) k.rod("#d8f0fb", at(e0, az - step / 2), at(e0, az + step / 2), 0.013, { sides: 5, ...ICE });
      if (j) continue;
      const [bx, , bz] = at(0, az), [jx, , jz] = at(0, az - step / 2);
      k.box("#46697c", bx, o.wall / 2, bz, w, o.wall, 0.07, { ry: az, ...CLEAR });
      k.rod("#d8f0fb", [jx, 0, jz], [jx, o.wall, jz], 0.013, { sides: 5, ...ICE });
      k.rod("#d8f0fb", at(0, az - step / 2), at(0, az + step / 2), 0.013, { sides: 5, ...ICE });
      k.box("#eef5fb", bx, 0.05, bz, w + 0.06, 0.12, 0.2, { ry: az });
    }
    const a0 = o.door - o.open / 2 - step * 0.35, a1 = o.door + o.open / 2 + step * 0.35;
    for (const a of [a0, a1]) for (let y = 0.15; y < 2.2; y += 0.3) { const e = (Math.asin(Math.max(0, y - o.wall) / R) * 180) / Math.PI, p = at(e, a); k.box(iceTone[1], p[0], y, p[2], 0.3, 0.28, 0.3, { ry: a, ...ICE }); }
    k.light(0, 3.2, 0, "#ffe2bd", 18, 10);
    k.light(0, 0.5, -1.2, "#8fd0ff", 7, 7);
    for (let i = 0; i < 12; i++) k.ball("#ffe6c0", ...at(58, i * 30, R - 0.1), 0.026, 0.026, 0.026, { layer: "glow", sides: 6 });
  },
};
// Carved ice, one kind per piece: Castle, Arch, Swan, Tree, Star, Bear.
const iceCarving = {
  size: [2, 2.6, 1.2],
  options: { kind: "Swan", light: "#7cc6ff" },
  build(k, o) {
    const c = (i) => iceTone[i % 3];
    k.box("#eef4fb", 0, 0.04, 0, 2.0, 0.1, 1.2);
    k.box(iceTone[1], 0, 0.24, 0, 1.7, 0.34, 0.95, ICE);
    const y = 0.41;
    if (o.kind === "Castle") {
      for (const [x, z, h, r] of [[-0.6, 0.2, 1.3, 0.22], [0.6, 0.2, 1.3, 0.22], [-0.3, -0.2, 1.9, 0.24], [0.32, -0.22, 2.2, 0.26]]) {
        k.cyl(c(0), x, y + h / 2, z, r, h, { sides: 8, ...ICE });
        k.cone(c(2), x, y + h + 0.28, z, r * 1.25, 0.56, { sides: 8, ...ICE });
        for (let i = 0; i < 6; i++) k.box(c(1), x + Math.sin(i * 1.047) * r, y + h, z + Math.cos(i * 1.047) * r, 0.09, 0.14, 0.09, ICE);
      }
      k.box(c(1), 0, y + 0.42, 0.24, 1.1, 0.84, 0.16, ICE);
      k.box("#ffdda6", 0, y + 0.24, 0.33, 0.26, 0.46, 0.02, { layer: "glow", gain: 0.8 });
    } else if (o.kind === "Arch") {
      for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; k.box(c(i), -Math.cos(a) * 0.72, y + 0.75 + Math.sin(a) * 0.95, 0, 0.3, 0.27, 0.36, { rz: 90 - (a * 180) / Math.PI, ...ICE }); }
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.box(c(i), s * 0.72, y + 0.13 + i * 0.25, 0, 0.31, 0.25, 0.38, ICE);
      k.ball(c(2), 0, y + 1.95, 0, 0.16, 0.16, 0.16, ICE);
    } else if (o.kind === "Swan") {
      k.ball(c(0), 0, y + 0.36, 0, 0.72, 0.36, 0.36, { sides: 18, ...ICE });
      const neck = [[0.55, 0.45], [0.78, 0.75], [0.7, 1.1], [0.55, 1.38], [0.68, 1.6], [0.86, 1.56]];
      for (let i = 1; i < neck.length; i++) k.rod(c(2), [neck[i - 1][0], y + neck[i - 1][1], 0], [neck[i][0], y + neck[i][1], 0], 0.1 - i * 0.008, { sides: 10, ...ICE }), k.ball(c(2), neck[i][0], y + neck[i][1], 0, 0.1 - i * 0.006, undefined, undefined, { sides: 10, ...ICE });
      k.cone(c(1), 1.02, y + 1.52, 0, 0.05, 0.22, { rz: -100, ...ICE });
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) k.ball(c(i), -0.15 - i * 0.11, y + 0.62 + i * 0.12, s * (0.26 + i * 0.015), 0.36 - i * 0.03, 0.09, 0.05, { rz: -35 - i * 6, sides: 10, ...ICE });
    } else if (o.kind === "Tree") {
      k.cyl(c(1), 0, y + 0.2, 0, 0.12, 0.4, ICE);
      for (let i = 0; i < 6; i++) k.cone(c(i), 0, y + 0.62 + i * 0.32, 0, 0.72 - i * 0.11, 0.55, { sides: 9, ry: i * 17, ...ICE });
      k.ball("#ffe9b8", 0, y + 2.56, 0, 0.09, 0.09, 0.09, { layer: "glow" });
    } else if (o.kind === "Star") {
      for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3, d = [Math.sin(a), Math.cos(a)], q = (r, t = 0) => [d[0] * r + d[1] * t, y + 1.05 + d[1] * r - d[0] * t, 0]; k.rod(c(0), q(0), q(0.95), 0.065, { sides: 6, ...ICE }); for (const r of [0.42, 0.68]) for (const s of [-1, 1]) k.rod(c(2), q(r), q(r + 0.2, s * 0.2), 0.042, { sides: 6, ...ICE }); }
    } else {
      k.ball(c(0), 0, y + 0.52, 0, 0.42, 0.52, 0.38, { sides: 16, ...ICE });
      k.ball(c(2), 0, y + 1.2, 0.05, 0.28, 0.27, 0.27, { sides: 16, ...ICE });
      k.ball(c(1), 0, y + 1.14, 0.3, 0.12, 0.09, 0.12, ICE);
      for (const s of [-1, 1]) { k.ball(c(1), s * 0.2, y + 1.43, 0, 0.09, 0.09, 0.05, ICE); k.ball(c(2), s * 0.36, y + 0.72, 0.2, 0.12, 0.26, 0.14, { rz: s * 30, ...ICE }); k.ball(c(1), s * 0.26, y + 0.12, 0.34, 0.16, 0.13, 0.22, ICE); }
    }
    k.light(0, 0.55, 0.9, o.light, 5, 5);
    k.solid(0, 0, 1.8, 1.0, 0, 2.4);
  },
};

export const winter = {
  "Ice dome": iceDome,
  "Ice carving": iceCarving,
  "Ice plinth": icePlinth,
  "Boot prints": bootPrints,
  "Snow cap": snowCap,
  "Christmas tree": christmasTree,
  "Market stall": marketStall,
  "String lights": stringLights,
  Garland: garland,
  Carousel: carousel,
  "Ice rink": iceRink,
  "Rink screen": rinkScreen,
  "Fir tree": firTree,
  "Bare tree": bareTree,
  Snowbank: snowbank,
  Snowman: snowman,
  "Barrel table": barrelTable,
  "Fire basket": fireBasket,
  Sleigh: sleigh,
  "Gift pile": giftPile,
  Stage: stage,
  "Speaker stack": speakerStack,
  "Bollard lights": bollardLights,
};
