// Rooms kit: a camera-ready room, furniture for a winter evening, and the snow globe.
// Furniture origin: center of the footprint on the floor; front faces +z.
const WOOD = "#6b4731", WOOD2 = "#80583a", DARK = "#3f2a1f", CREAM = "#e3d8c4", BRASS = "#a8854a",
  WARM = "#ffc27a", GREEN = "#23452f", SNOW = "#dbe3f0", IRON = "#24282e";
const FRAME2 = "#e3ded2";
const BOOKS = ["#7b2f2f", "#2f4a6b", "#3d5e45", "#b08a47", "#5b3b5e", "#c9bda2", "#31363f", "#8a4a2c"];

// A candle with its flame.
function candle(k, x, y, z, h = 0.14, light = 0) {
  k.cyl("#eadfca", x, y + h / 2, z, 0.018, h, { sides: 6 });
  k.cone("#ffc56e", x, y + h + 0.025, z, 0.011, 0.045, { sides: 5, layer: "glow" });
  if (light) k.light(x, y + h + 0.08, z, "#ffa85a", light, 5);
}
// A drum shade on a stem, lit from inside.
function shadeLamp(k, x, y, z, h, r, power) {
  k.cyl(BRASS, x, y + 0.02, z, r * 0.6, 0.04, { sides: 14 });
  k.cyl(BRASS, x, y + h / 2, z, 0.012, h, { sides: 8 });
  k.cyl("#c99a63", x, y + h, z, r, r * 1.25, { sides: 16, layer: "glow", gain: 0.95 });
  k.cyl(BRASS, x, y + h + r * 0.63, z, r * 1.02, 0.015, { sides: 16 });
  k.cyl(BRASS, x, y + h - r * 0.63, z, r * 1.02, 0.015, { sides: 16 });
  k.light(x, y + h, z + 0.02, "#ffb870", power, 8);
}
const legs = (k, c, w, d, h, t = 0.05, y = 0, x0 = 0, z0 = 0) => {
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(c, x0 + (x * (w - t)) / 2, y + h / 2, z0 + (z * (d - t)) / 2, t, h, t);
};
// A simple upright chair facing +z (s = 1) or -z (s = -1).
function chair(k, x, z, s, seat = "#7a5140") {
  legs(k, DARK, 0.44, 0.44, 0.44, 0.04, 0, x, z);
  k.box(WOOD, x, 0.445, z, 0.46, 0.04, 0.46);
  k.box(seat, x, 0.48, z + s * 0.01, 0.42, 0.04, 0.42);
  for (const u of [-0.2, 0.2]) k.box(DARK, x + u, 0.71, z - s * 0.21, 0.04, 0.52, 0.035);
  k.box(WOOD, x, 0.93, z - s * 0.21, 0.46, 0.09, 0.03);
  k.box(WOOD, x, 0.72, z - s * 0.21, 0.08, 0.36, 0.018);
}

// ------------------------------------------------------------------ the room
const Room = {
  size: [6.24, 2.8, 5.24],
  options: { width: 6, depth: 5, height: 2.8, floor: "Wood", wall: "#b9a58c", ceiling: false, window: true },
  build(k, o) {
    const W = o.width, D = o.depth, H = o.height, T = 0.12, r = k.random(4), c = o.wall;
    // floor, top at 1 cm so that it clears any ground under the room
    if (o.floor === "Carpet") k.box("#7c5750", 0, -0.04, 0, W, 0.1, D);
    else {
      k.box("#3b281c", 0, -0.044, 0, W, 0.1, D);
      const n = Math.round(W / 0.19), pw = W / n;
      for (let i = 0; i < n; i++) {
        let z = -D / 2;
        let len = 0.4 + r() * 1.6;
        while (z < D / 2 - 0.01) {
          if (D / 2 - z - len < 0.35) len = D / 2 - z;
          k.box(["#805838", "#8a6140", "#765033", "#85603f"][(r() * 4) | 0], -W / 2 + (i + 0.5) * pw, 0, z + len / 2, pw - 0.005, 0.02, len - 0.005);
          z += len;
          len = 1.1 + r() * 0.9;
        }
      }
    }
    k.walk(0, 0, W, D, 0.01);
    // walls sit outside the interior size
    const wall = (x, y, z, w, h, d) => k.box(c, x, y, z, w, h, d);
    for (const s of [-1, 1]) {
      wall(s * (W / 2 + T / 2), H / 2, -T / 2, T, H, D + T);
      k.solid(s * (W / 2 + T / 2), 0, T, D, 0, H);
      k.box(CREAM, s * (W / 2 - 0.01), 0.065, 0, 0.02, 0.11, D);
      k.box(CREAM, s * (W / 2 - 0.02), H - 0.04, 0, 0.04, 0.08, D);
    }
    const bz = -D / 2 - T / 2, face = -D / 2;
    k.solid(0, bz, W, T, 0, H);
    k.box(CREAM, 0, 0.065, face + 0.01, W - 0.04, 0.11, 0.02);
    k.box(CREAM, 0, H - 0.04, face + 0.02, W - 0.08, 0.08, 0.04);
    if (!o.window) wall(0, H / 2, bz, W, H, T);
    else {
      const ww = Math.min(1.6, W * 0.4), wh = Math.min(1.45, H - 1.2), sill = 0.85, wx = -W * 0.1, top = sill + wh;
      const l = wx - ww / 2, rr = wx + ww / 2;
      wall((-W / 2 + l) / 2, H / 2, bz, l + W / 2, H, T);
      wall((rr + W / 2) / 2, H / 2, bz, W / 2 - rr, H, T);
      wall(wx, sill / 2, bz, ww, sill, T);
      wall(wx, (top + H) / 2, bz, ww, H - top, T);
      // night outside: a deep blue board with a few far windows and snow
      const out = -D / 2 - T - 0.5;
      k.box("#18294a", wx, sill + wh / 2, out, ww + 1.2, wh + 1, 0.04, { layer: "glow" });
      for (let i = 0; i < 9; i++) {
        const h = 0.2 + r() * 0.55, bx = wx - ww / 2 - 0.3 + (i * (ww + 0.6)) / 8;
        k.box("#0c1426", bx, sill - 0.3 + h / 2, out + 0.04 + (i % 2) * 0.012, 0.3, h, 0.02, { layer: "glow" });
        k.box(SNOW, bx, sill - 0.3 + h + 0.015, out + 0.05 + (i % 2) * 0.012, 0.32, 0.03, 0.02, { layer: "glow", gain: 0.25 });
        if (i % 3 !== 1) k.box("#ffbd6a", bx + 0.05, sill - 0.3 + h * 0.6, out + 0.08, 0.05, 0.07, 0.01, { layer: "glow" });
      }
      for (let i = 0; i < 40; i++) k.box("#cdd9ee", wx + (r() - 0.5) * ww, sill + r() * wh, out + 0.12 + r() * 0.2, 0.012, 0.012, 0.012, { layer: "glow", gain: 0.6 });
      // frame, bars, pane, snowy ledge
      for (const [x, y, w, h] of [[l, sill + wh / 2, 0.07, wh], [rr, sill + wh / 2, 0.07, wh], [wx, top, ww + 0.07, 0.07], [wx, sill, ww + 0.07, 0.07]])
        k.box(CREAM, x, y, face - 0.03, w, h, 0.1);
      k.box(CREAM, wx, sill + wh / 2, face - 0.06, 0.035, wh, 0.03);
      k.box(CREAM, wx, sill + wh * 0.66, face - 0.06, ww, 0.03, 0.04);
      k.box("#9fc4e8", wx, sill + wh / 2, face - 0.085, ww, wh, 0.006, { layer: "glass" });
      k.box(SNOW, wx, sill + 0.05, face - 0.11, ww - 0.1, 0.035, 0.06);
      k.box(CREAM, wx, sill - 0.045, face + 0.07, ww + 0.2, 0.04, 0.16);
      candle(k, wx + ww * 0.3, sill - 0.025, face + 0.08);
      // curtains in folds, on a brass rod
      k.rod(BRASS, [l - 0.45, top + 0.17, face + 0.1], [rr + 0.45, top + 0.17, face + 0.1], 0.016);
      for (const [edge, s] of [[l, -1], [rr, 1]]) {
        k.ball(BRASS, edge + s * 0.47, top + 0.17, face + 0.1, 0.035, 0.035, 0.035, { sides: 8 });
        for (let i = 0; i < 7; i++) {
          const x = edge + s * (-0.04 + i * 0.065);
          k.cyl(i % 2 ? "#6d2730" : "#7f2f38", x, (top + 0.16 + 0.04) / 2, face + 0.085 + (i % 2) * 0.035, 0.042, top + 0.12, { sides: 8 });
        }
        k.box(BRASS, edge + s * 0.155, 1.05, face + 0.15, 0.46, 0.05, 0.06);
      }
    }
    // door on the right wall, shut
    const dz = Math.min(D / 2 - 0.65, D * 0.2), x = W / 2, dh = Math.min(2.05, H - 0.15);
    k.box("#d9cfba", x - 0.02, dh / 2 + 0.01, dz, 0.04, dh, 0.9);
    for (const s of [-1, 1]) k.box(CREAM, x - 0.03, dh / 2 + 0.04, dz + s * 0.49, 0.06, dh + 0.06, 0.09);
    k.box(CREAM, x - 0.03, dh + 0.085, dz, 0.064, 0.09, 1.09);
    for (const [y, h] of [[0.55, 0.75], [1.48, 0.82]])
      for (const u of [-0.2, 0.2]) k.box("#cbc0a8", x - 0.045, y, dz + u, 0.012, h, 0.3);
    k.cyl(BRASS, x - 0.07, 1.02, dz - 0.34, 0.012, 0.07, { sides: 8, rz: 90 });
    k.ball(BRASS, x - 0.11, 1.02, dz - 0.34, 0.032, 0.032, 0.032, { sides: 8 });
    if (o.ceiling) {
      k.box("#d8cebc", 0, H + 0.05, -T / 2, W + T * 2, 0.1, D + T);
      k.cyl(BRASS, 0, H - 0.12, 0, 0.008, 0.24, { sides: 6 });
      k.ball("#f0c58a", 0, H - 0.33, 0, 0.17, 0.11, 0.17, { sides: 14, layer: "glow" });
      k.light(0, H - 0.55, 0, "#ffc98c", 14, 9);
    }
  },
};

// ------------------------------------------------------------------ fireplace
const Fireplace = {
  size: [1.9, 1.5, 0.7],
  options: { lit: true, stockings: true },
  build(k, o) {
    const r = k.random(8), stone = "#b7aea0";
    k.box("#6f6a64", 0, 0.03, 0.06, 1.75, 0.06, 0.6); // hearth slab
    k.box("#141110", 0, 0.48, -0.21, 1.0, 0.86, 0.06);
    for (const s of [-1, 1]) {
      k.box("#1d1917", s * 0.44, 0.45, -0.03, 0.05, 0.78, 0.34);
      k.box(stone, s * 0.62, 0.51, -0.02, 0.32, 0.9, 0.42);
      k.box(CREAM, s * 0.62, 0.53, 0.205, 0.2, 0.72, 0.03);
      k.box(stone, s * 0.62, 0.12, 0.2, 0.34, 0.14, 0.06);
      k.box(stone, s * 0.62, 0.92, 0.2, 0.34, 0.08, 0.06);
    }
    // brick back and the lintel
    for (let j = 0; j < 7; j++)
      for (let i = 0; i < 5; i++) {
        const x = -0.4 + i * 0.2 + (j % 2 ? 0.05 : -0.05);
        k.box(["#4a2a22", "#3f241e", "#52301f"][(r() * 3) | 0], x, 0.13 + j * 0.11, -0.17, 0.185, 0.095, 0.02);
      }
    k.box(stone, 0, 1.03, -0.02, 1.56, 0.18, 0.42);
    k.box(CREAM, 0, 1.03, 0.2, 0.9, 0.1, 0.03);
    k.box(CREAM, 0, 1.145, 0, 1.68, 0.05, 0.48);
    k.box(WOOD, 0, 1.2, 0.02, 1.84, 0.065, 0.54); // mantel shelf
    // grate and logs
    for (let i = -3; i <= 3; i++) k.box(IRON, i * 0.1, 0.13, 0.02, 0.022, 0.13, 0.022);
    k.box(IRON, 0, 0.185, 0.02, 0.66, 0.022, 0.022);
    for (const [x, y, z, ry] of [[-0.08, 0.13, -0.06, 14], [0.1, 0.13, -0.1, -18], [0, 0.21, -0.08, 4]])
      k.cyl("#4b2f20", x, y, z, 0.05, 0.5, { sides: 8, rz: 90, ry });
    if (o.lit) {
      k.box("#ff7a2b", 0, 0.075, -0.06, 0.5, 0.025, 0.2, { layer: "glow" });
      for (let i = 0; i < 9; i++) {
        const x = -0.24 + i * 0.06 + (r() - 0.5) * 0.03, h = 0.14 + r() * 0.24 * (1 - Math.abs(i - 4) / 6);
        k.cone("#ff8a2e", x, 0.2 + h / 2, -0.09 + (i % 2) * 0.04, 0.05, h, { sides: 6, layer: "glow" });
        k.cone("#ffd873", x + 0.012, 0.19 + h * 0.3, -0.03 + (i % 3) * 0.012, 0.026, h * 0.6, { sides: 5, layer: "glow" });
      }
      k.light(0, 0.45, 0.45, "#ff8a3d", 9, 7);
    }
    // garland along the mantel with little lights
    for (let i = 0; i < 28; i++) {
      const x = -0.9 + (i / 27) * 1.8, sag = Math.sin((i / 27) * Math.PI * 3);
      for (let j = 0; j < 3; j++)
        k.box(j % 2 ? GREEN : "#2e5a3c", x + (r() - 0.5) * 0.05, 1.255 - Math.abs(sag) * 0.02 + (r() - 0.5) * 0.04, 0.24 + (r() - 0.5) * 0.07,
          0.17, 0.022, 0.022, { ry: (r() - 0.5) * 140, rz: (r() - 0.5) * 70 });
      if (i % 3 === 1) k.box(i % 6 === 1 ? "#ffd58a" : "#ff9a5c", x, 1.26, 0.3, 0.022, 0.022, 0.022, { layer: "glow", ry: 45 });
    }
    for (const s of [-1, 1]) for (let j = 0; j < 10; j++)
      k.box(j % 2 ? GREEN : "#2e5a3c", s * (0.9 + (r() - 0.5) * 0.04), 1.2 - j * 0.035, 0.29, 0.1 - j * 0.005, 0.02, 0.02, { rz: (r() - 0.5) * 120 });
    candle(k, -0.55, 1.232, 0, 0.2);
    candle(k, -0.44, 1.232, 0.04, 0.13);
    candle(k, 0.58, 1.232, 0, 0.17);
    k.box(BRASS, 0, 1.36, -0.12, 0.34, 0.26, 0.03);
    k.box("#3a4d63", 0, 1.36, -0.1, 0.29, 0.21, 0.02);
    if (o.stockings)
      [-0.45, -0.02, 0.41].forEach((x, i) => {
        const c = i === 1 ? "#2f5740" : "#8c2b30";
        k.box(BRASS, x, 1.16, 0.3, 0.02, 0.05, 0.02);
        k.box(CREAM, x, 1.1, 0.31, 0.15, 0.08, 0.06);
        k.box(c, x, 0.94, 0.31, 0.125, 0.26, 0.045);
        k.box(c, x + 0.055, 0.82, 0.31, 0.2, 0.1, 0.044, { rz: -8 });
        k.ball(c, x + 0.15, 0.805, 0.31, 0.05, 0.052, 0.024, { sides: 8 });
      });
    k.solid(0, 0.02, 1.84, 0.6, 0, 1.25);
  },
};

// ------------------------------------------------------------------ seats
// Upholstered seat: arms, plump cushions with rolled front edges, short wooden feet.
function seat(k, w, color, places, throwOn) {
  const arm = 0.17, inner = w - arm * 2;
  legs(k, DARK, w - 0.06, 0.82, 0.1, 0.06);
  k.box(color, 0, 0.21, 0, w - 0.02, 0.22, 0.9, { gain: 0.82 });
  k.box(color, 0, 0.56, -0.37, w - 0.04, 0.5, 0.18, { gain: 0.9 });
  k.cyl(color, 0, 0.81, -0.37, 0.09, w - 0.04, { sides: 12, rz: 90, gain: 0.9 });
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - arm / 2);
    k.box(color, x, 0.42, 0.02, arm - 0.02, 0.34, 0.9, { gain: 0.92 });
    k.cyl(color, x, 0.59, 0.02, arm / 2 + 0.008, 0.91, { sides: 12, rx: 90 });
  }
  const cw = inner / places;
  for (let i = 0; i < places; i++) {
    const x = -inner / 2 + cw * (i + 0.5);
    k.box(color, x, 0.385, 0.1, cw - 0.015, 0.13, 0.68);
    k.cyl(color, x, 0.385, 0.42, 0.063, cw - 0.02, { sides: 10, rz: 90 });
    k.box(color, x, 0.63, -0.22, cw - 0.04, 0.36, 0.15, { rx: -12, gain: 1.08 });
    k.cyl(color, x, 0.81, -0.183, 0.075, cw - 0.04, { sides: 10, rz: 90, gain: 1.08 });
  }
  if (!throwOn) return;
  // a scatter cushion, and a knitted throw over the right arm
  k.box("#c8a25e", -inner / 2 + 0.17, 0.62, -0.06, 0.34, 0.32, 0.11, { rz: 14, rx: -16 });
  const x = w / 2 - arm / 2, c = "#b9a988";
  k.box(c, x, 0.695, 0.1, arm + 0.05, 0.025, 0.42);
  k.box(c, x + arm / 2 + 0.028, 0.49, 0.1, 0.022, 0.42, 0.42);
  k.box(c, x - arm / 2 - 0.022, 0.575, 0.1, 0.022, 0.24, 0.42);
  for (const z of [-0.03, 0.23]) {
    k.box("#8f3a3a", x, 0.709, z, arm + 0.056, 0.008, 0.022);
    k.box("#8f3a3a", x + arm / 2 + 0.041, 0.49, z, 0.008, 0.42, 0.022);
  }
  for (let i = 0; i < 12; i++) k.box(c, x + arm / 2 + 0.028, 0.25, -0.09 + i * 0.035, 0.008, 0.07, 0.008);
}
const Sofa = {
  size: [2.1, 0.9, 0.95],
  options: { width: 2.1, color: "#6e4f45" },
  build(k, o) {
    seat(k, o.width, o.color, Math.max(1, Math.round((o.width - 0.34) / 0.6)), true);
    k.solid(0, 0, o.width, 0.95, 0, 0.9);
  },
};
const Armchair = {
  size: [0.98, 0.9, 0.95],
  options: { color: "#4f6357" },
  build(k, o) {
    seat(k, 0.98, o.color, 1, false);
    k.box("#c8a25e", 0.08, 0.6, -0.08, 0.34, 0.3, 0.11, { rz: -12, rx: -16 });
    k.solid(0, 0, 0.98, 0.95, 0, 0.9);
  },
};

// ------------------------------------------------------------------ small furniture
const CoffeeTable = {
  size: [1.15, 0.5, 0.65],
  options: { bare: false },
  build(k, o) {
    k.solid(0, 0, 1.15, 0.65, 0, 0.45);
    legs(k, DARK, 1.05, 0.55, 0.39, 0.055);
    k.box(WOOD2, 0, 0.41, 0, 1.15, 0.045, 0.65);
    k.box(WOOD, 0, 0.36, 0, 1.02, 0.05, 0.52);
    k.box(WOOD, 0, 0.15, 0, 1.0, 0.025, 0.5);
    if (o.bare) return;
    for (let i = 0; i < 3; i++) k.box(BOOKS[i + 1], -0.3 + i * 0.012, 0.448 + i * 0.03, -0.08, 0.24 - i * 0.02, 0.028, 0.18, { ry: i * 9 });
    k.cyl("#b5483f", 0.27, 0.48, 0.12, 0.042, 0.095, { sides: 12 });
    k.cyl("#3b241a", 0.27, 0.529, 0.12, 0.035, 0.004, { sides: 12 });
    k.box("#b5483f", 0.325, 0.48, 0.12, 0.03, 0.05, 0.012);
    k.cyl(CREAM, 0.05, 0.438, 0.14, 0.13, 0.012, { sides: 18 });
    for (let i = 0; i < 6; i++) k.ball("#b0713b", 0.05 + Math.sin(i) * 0.065, 0.458, 0.14 + Math.cos(i * 1.7) * 0.055, 0.034, 0.012, 0.034, { sides: 7 });
    candle(k, 0.4, 0.432, -0.14, 0.09);
  },
};
const Bookshelf = {
  size: [1.2, 2.1, 0.34],
  options: { width: 1.2, height: 2.1, seed: 1 },
  build(k, o) {
    const W = o.width, H = o.height, r = k.random(o.seed + 7), shelves = Math.max(2, Math.round((H - 0.1) / 0.38)), step = (H - 0.1) / shelves;
    k.box(DARK, 0, H / 2, -0.155, W, H, 0.02);
    for (const s of [-1, 1]) k.box(WOOD, s * (W / 2 - 0.02), H / 2, 0, 0.04, H, 0.33);
    k.box(WOOD, 0, H - 0.02, 0.008, W + 0.05, 0.045, 0.36);
    k.box(WOOD, 0, 0.035, 0, W - 0.08, 0.07, 0.3);
    let left = 130;
    for (let i = 0; i < shelves; i++) {
      const y = 0.09 + i * step;
      k.box(WOOD2, 0, y - 0.012, 0, W - 0.08, 0.024, 0.31);
      let x = -W / 2 + 0.06;
      while (x < W / 2 - 0.1 && left > 0) {
        if (r() < 0.07) {
          // a gap with a vase or a box
          if (r() < 0.5) k.cyl("#5d7d86", x + 0.08, y + 0.08, 0.02, 0.05, 0.16, { sides: 10 });
          else k.box("#b08a47", x + 0.08, y + 0.05, 0.02, 0.13, 0.1, 0.18);
          x += 0.17;
          continue;
        }
        const w = 0.022 + r() * 0.035, h = step * (0.55 + r() * 0.3), d = 0.18 + r() * 0.06, lean = r() < 0.08 ? 9 : 0;
        k.box(BOOKS[(r() * BOOKS.length) | 0], x + w / 2 + (lean ? 0.02 : 0), y + h / 2, 0.135 - d / 2, w - 0.003, h, d, { rz: -lean });
        x += w + (lean ? 0.045 : 0);
        left--;
      }
    }
    k.solid(0, 0, W, 0.34, 0, H);
  },
};
const FloorLamp = {
  size: [0.5, 1.75, 0.5],
  options: {},
  build(k) {
    shadeLamp(k, 0, 0, 0, 1.5, 0.22, 7);
    k.solid(0, 0, 0.3, 0.3, 0, 1.7);
  },
};
const Rug = {
  size: [2.6, 0.04, 1.8],
  options: { width: 2.6, depth: 1.8, color: "#7b3a3a" },
  build(k, o) {
    const W = o.width, D = o.depth;
    // stacked layers, 5 mm apart, to sit on the room floor (1 cm)
    k.box(o.color, 0, 0.014, 0, W, 0.012, D);
    k.box("#d6c49c", 0, 0.0195, 0, W - 0.16, 0.011, D - 0.16);
    k.box(o.color, 0, 0.025, 0, W - 0.24, 0.01, D - 0.24);
    k.box("#2f3f55", 0, 0.0305, 0, W - 0.62, 0.009, D - 0.62);
    k.box(o.color, 0, 0.0355, 0, W - 0.7, 0.009, D - 0.7);
    const m = Math.min(W, D) * 0.24;
    k.box("#d6c49c", 0, 0.0405, 0, m, 0.009, m, { ry: 45 });
    k.box("#2f3f55", 0, 0.0455, 0, m * 0.55, 0.008, m * 0.55, { ry: 45 });
    for (const s of [-1, 1]) for (let z = -D / 2 + 0.03; z < D / 2; z += 0.06) k.box("#d6c49c", s * (W / 2 + 0.035), 0.013, z, 0.07, 0.006, 0.014);
  },
};

// ------------------------------------------------------------------ Christmas tree
const RoomTree = {
  size: [1.3, 2.1, 1.3],
  options: {},
  build(k) {
    const r = k.random(12);
    k.cyl("#7b3030", 0, 0.16, 0, 0.2, 0.32, { sides: 14 });
    k.cyl(BRASS, 0, 0.32, 0, 0.215, 0.03, { sides: 14 });
    k.cyl(DARK, 0, 0.42, 0, 0.055, 0.25, { sides: 8 });
    // overlapping tiers with a ragged fringe of boughs
    const tiers = 7, rad = (i) => 0.62 - i * 0.074, base = (i) => 0.42 + i * 0.205;
    for (let i = 0; i < tiers; i++) {
      const R = rad(i), y = base(i);
      k.cone(i % 2 ? GREEN : "#1f3d2a", 0, y + 0.22, 0, R * 0.9, 0.44, { sides: 11, ry: i * 17 });
      const n = 13 - i;
      for (let j = 0; j < n; j++) {
        const a = ((j + r() * 0.5) / n) * Math.PI * 2;
        k.cone(j % 2 ? "#2c5439" : GREEN, Math.sin(a) * R * 0.82, y + 0.05 + r() * 0.03, Math.cos(a) * R * 0.82, 0.07, 0.25, { sides: 4, rx: 108, ry: (a * 180) / Math.PI });
      }
    }
    // radius of the foliage at a height, for hanging things on it
    const at = (y) => {
      const i = Math.max(0, Math.min(tiers - 1, Math.floor((y - 0.42) / 0.205)));
      return rad(i) * 0.9 * Math.max(0.18, 1 - (y - base(i)) / 0.44);
    };
    for (let i = 0; i < 38; i++) {
      const t = i / 38, y = 0.5 + t * 1.35, a = t * Math.PI * 11, R = at(y) + 0.045;
      k.box(i % 3 ? "#ffd489" : "#ffab5e", Math.sin(a) * R, y, Math.cos(a) * R, 0.024, 0.03, 0.024, { layer: "glow", ry: (a * 180) / Math.PI });
    }
    const paints = ["#b03036", "#c9a24e", "#9fb6cc", "#b03036"];
    for (let i = 0; i < 22; i++) {
      const y = 0.55 + (i / 22) * 1.2 + r() * 0.06, a = i * 2.4, R = at(y) + 0.055;
      k.ball(paints[i % 4], Math.sin(a) * R, y, Math.cos(a) * R, 0.038, 0.038, 0.038, { sides: 6, layer: "satin" });
    }
    // star
    k.box("#ffe09a", 0, 2.03, 0, 0.1, 0.1, 0.03, { layer: "glow", rz: 45 });
    k.box("#ffe09a", 0, 2.03, 0, 0.1, 0.1, 0.028, { layer: "glow" });
    for (const [x, z, w, h, d, c, rib, ry] of [
      [-0.42, 0.34, 0.32, 0.2, 0.26, "#8d2f34", "#e1c57a", 20], [0.34, 0.44, 0.24, 0.26, 0.24, "#2f4f74", "#e8e0d0", -28],
      [0.02, 0.58, 0.28, 0.13, 0.2, "#d8ccb4", "#8d2f34", 8], [0.5, -0.02, 0.22, 0.17, 0.3, "#3d5e45", "#e1c57a", 45],
    ]) {
      k.box(c, x, h / 2, z, w, h, d, { ry });
      k.box(rib, x, h / 2 + 0.003, z, 0.04, h + 0.006, d + 0.008, { ry });
      k.box(rib, x, h / 2 + 0.004, z, w + 0.012, h + 0.008, 0.036, { ry });
      for (const s of [-1, 1]) k.box(rib, x + s * 0.035, h + 0.028, z, 0.07, 0.022, 0.04, { rz: s * 28, ry });
    }
    k.light(0, 1.1, 0.72, "#ffb46a", 5, 5);
    k.solid(0, 0, 1.2, 1.2, 0, 2.1);
  },
};

const SideTable = {
  size: [0.5, 1.15, 0.5],
  options: { lamp: true },
  build(k, o) {
    k.cyl(DARK, 0, 0.02, 0, 0.17, 0.04, { sides: 16 });
    k.cyl(WOOD, 0, 0.29, 0, 0.035, 0.54, { sides: 10 });
    k.cyl(WOOD2, 0, 0.58, 0, 0.26, 0.04, { sides: 20 });
    if (o.lamp) {
      k.ball("#4f7280", 0, 0.7, -0.05, 0.09, 0.1, 0.09, { sides: 12, layer: "satin" });
      shadeLamp(k, 0, 0.6, -0.05, 0.36, 0.14, 4);
    }
    k.solid(0, 0, 0.52, 0.52, 0, 0.62);
  },
};

const DiningSet = {
  size: [1.8, 1.0, 1.9],
  options: {},
  build(k) {
    legs(k, DARK, 1.5, 0.8, 0.72, 0.07);
    k.box(WOOD2, 0, 0.74, 0, 1.6, 0.045, 0.9);
    k.box("#d8cdb8", 0, 0.766, 0, 1.62, 0.008, 0.34);
    for (const x of [-0.4, 0.4]) {
      chair(k, x, -0.62, 1);
      chair(k, x, 0.62, -1);
      for (const z of [-0.29, 0.29]) {
        k.cyl("#e9e4da", x, 0.77, z, 0.13, 0.012, { sides: 18 });
        k.cyl("#cfc8ba", x, 0.778, z, 0.085, 0.006, { sides: 18 });
        k.box("#b9bec6", x + 0.17, 0.766, z, 0.018, 0.006, 0.18, { layer: "satin" });
        k.box("#b9bec6", x - 0.17, 0.766, z, 0.024, 0.006, 0.18, { layer: "satin" });
        k.cyl("#cfe2f0", x + 0.14, 0.83, z - Math.sign(z) * 0.14, 0.033, 0.12, { sides: 10, layer: "glass" });
      }
    }
    for (let i = 0; i < 16; i++) k.box(i % 2 ? GREEN : "#2e5a3c", Math.sin(i * 2.1) * 0.13, 0.785, Math.cos(i * 1.3) * 0.06, 0.14, 0.02, 0.022, { ry: i * 37 });
    candle(k, -0.07, 0.77, 0, 0.18);
    candle(k, 0.07, 0.77, 0.01, 0.14);
    k.light(0, 1.05, 0, "#ffa85a", 4, 5);
    k.solid(0, 0, 1.7, 1.7, 0, 0.95);
  },
};

const Desk = {
  size: [1.4, 1.2, 1.3],
  options: {},
  build(k) {
    const z = -0.28;
    k.box(WOOD2, 0, 0.745, z, 1.4, 0.04, 0.68);
    legs(k, DARK, 1.3, 0.58, 0.73, 0.06, 0, 0, z);
    k.box(WOOD, 0.42, 0.6, z, 0.42, 0.25, 0.6);
    for (const y of [0.54, 0.66]) {
      k.box(WOOD2, 0.42, y, z + 0.306, 0.38, 0.1, 0.012);
      k.box(BRASS, 0.42, y, z + 0.322, 0.1, 0.014, 0.016);
    }
    k.box(CREAM, -0.08, 0.769, z + 0.1, 0.22, 0.006, 0.3, { ry: 8 });
    k.box("#f0eadc", 0.12, 0.768, z + 0.08, 0.2, 0.005, 0.27, { ry: -14 });
    k.rod(IRON, [0.0, 0.776, z + 0.2], [0.13, 0.776, z + 0.12], 0.005);
    for (let i = 0; i < 3; i++) k.box(BOOKS[i], 0.45, 0.779 + i * 0.033, z - 0.1, 0.26, 0.031, 0.19, { ry: i * 7 - 6 });
    // angled lamp
    k.cyl(IRON, -0.5, 0.778, z - 0.14, 0.085, 0.025, { sides: 14 });
    k.rod(BRASS, [-0.5, 0.78, z - 0.14], [-0.58, 1.02, z - 0.16], 0.011);
    k.rod(BRASS, [-0.58, 1.02, z - 0.16], [-0.39, 1.14, z - 0.06], 0.011);
    k.cone("#2f4f44", -0.37, 1.11, z - 0.04, 0.09, 0.12, { sides: 14, rz: 25 });
    k.cyl("#ffdf9e", -0.345, 1.048, z - 0.04, 0.065, 0.008, { sides: 14, rz: 25, layer: "glow" });
    k.light(-0.3, 1.0, z, "#ffc580", 3, 4);
    chair(k, -0.1, 0.36, -1);
    k.solid(0, z, 1.4, 0.68, 0, 0.8);
    k.solid(-0.1, 0.36, 0.46, 0.46, 0, 0.95);
  },
};

const Bed = {
  // head at -z
  size: [1.7, 1.1, 2.2],
  options: { color: "#5d7186" },
  build(k, o) {
    legs(k, DARK, 1.68, 2.16, 0.14, 0.08);
    k.box(WOOD, 0, 0.23, 0, 1.7, 0.18, 2.18);
    k.box(WOOD, 0, 0.62, -1.09, 1.72, 0.96, 0.08);
    for (let x = -0.66; x <= 0.67; x += 0.33) k.box(WOOD2, x, 0.72, -1.04, 0.28, 0.6, 0.025);
    k.box(WOOD2, 0, 1.12, -1.09, 1.8, 0.055, 0.12);
    k.box(WOOD, 0, 0.36, 1.09, 1.72, 0.44, 0.07);
    k.box("#e8e2d6", 0, 0.42, 0, 1.6, 0.2, 2.08);
    k.box(o.color, 0, 0.53, 0.28, 1.66, 0.09, 1.5);
    for (const s of [-1, 1]) {
      k.box(o.color, s * 0.84, 0.42, 0.28, 0.035, 0.28, 1.5);
      k.cyl(o.color, s * 0.81, 0.53, 0.28, 0.046, 1.5, { sides: 10, rx: 90 });
    }
    k.box("#efeade", 0, 0.585, -0.4, 1.68, 0.04, 0.24);
    k.box("#8f3a3a", 0, 0.59, 0.74, 1.7, 0.035, 0.42);
    for (const x of [-0.4, 0.4]) {
      k.ball("#f2eee4", x, 0.6, -0.76, 0.34, 0.1, 0.2, { sides: 14 });
      k.box("#f2eee4", x, 0.57, -0.76, 0.58, 0.09, 0.32);
    }
    k.solid(0, 0, 1.72, 2.22, 0, 0.65);
  },
};

const KitchenCounter = {
  size: [2.4, 2.2, 0.65],
  options: {},
  build(k) {
    const body = "#4f6660", front = "#5b746d";
    k.box(IRON, 0, 0.05, -0.04, 2.36, 0.1, 0.52);
    k.box(body, 0, 0.48, -0.01, 2.4, 0.76, 0.6);
    k.box("#cfc8bb", 0, 0.88, 0.01, 2.44, 0.045, 0.66, { layer: "satin" });
    for (let i = 0; i < 4; i++) {
      const x = -0.9 + i * 0.6;
      k.box(front, x, 0.4, 0.297, 0.56, 0.56, 0.016);
      k.box(front, x, 0.775, 0.297, 0.56, 0.13, 0.016);
      k.box(BRASS, x, 0.775, 0.32, 0.16, 0.016, 0.022);
      k.box(BRASS, x + (i % 2 ? -0.2 : 0.2), 0.58, 0.32, 0.016, 0.13, 0.022);
    }
    // backsplash, sink and tap
    k.box("#ddd6c8", 0, 1.17, -0.3, 2.4, 0.54, 0.02);
    for (let x = -1.05; x < 1.2; x += 0.15) k.box("#bdb6a8", x, 1.17, -0.287, 0.006, 0.54, 0.004);
    k.box("#9aa2ac", -0.6, 0.906, 0.02, 0.52, 0.008, 0.4, { layer: "satin" });
    k.box("#4e555e", -0.6, 0.912, 0.02, 0.44, 0.006, 0.32, { layer: "satin" });
    k.cyl("#c4cad2", -0.6, 1.04, -0.22, 0.016, 0.28, { sides: 10, layer: "satin" });
    k.rod("#c4cad2", [-0.6, 1.17, -0.22], [-0.6, 1.17, -0.04], 0.014, { layer: "satin" });
    // things on the worktop
    k.cyl("#b5483f", 0.25, 0.99, -0.04, 0.09, 0.16, { sides: 14, layer: "satin" });
    k.ball("#b5483f", 0.25, 1.07, -0.04, 0.09, 0.05, 0.09, { sides: 12, layer: "satin" });
    k.rod("#b5483f", [0.32, 1.0, -0.04], [0.4, 1.08, -0.04], 0.012);
    k.box(WOOD2, 0.82, 0.915, 0.04, 0.4, 0.025, 0.26, { ry: -8 });
    k.ball("#b07a42", 0.82, 0.965, 0.04, 0.13, 0.05, 0.07, { sides: 10 });
    for (let i = 0; i < 3; i++) k.cyl("#d8cdb8", 0.55 + i * 0.16, 0.99 + i * 0.015, -0.22, 0.055, 0.17 + i * 0.03, { sides: 12 });
    // wall cupboards with a light strip under them
    for (const x of [-0.85, 0.85]) {
      k.box(body, x, 1.83, -0.15, 0.7, 0.7, 0.32);
      for (const u of [-0.17, 0.17]) {
        k.box(front, x + u, 1.83, 0.018, 0.32, 0.66, 0.016);
        k.box(BRASS, x + u * 0.25, 1.62, 0.04, 0.016, 0.12, 0.022);
      }
      k.box("#ffdca6", x, 1.473, -0.14, 0.6, 0.012, 0.05, { layer: "glow" });
      k.light(x, 1.38, 0.0, "#ffcf94", 3, 4);
    }
    k.box(WOOD, 0, 1.55, -0.21, 0.96, 0.03, 0.2);
    for (let i = 0; i < 5; i++) k.cyl(i % 2 ? CREAM : "#4f7280", -0.34 + i * 0.17, 1.62, -0.21, 0.05, 0.11, { sides: 12 });
    k.solid(0, 0, 2.44, 0.66, 0, 0.95);
  },
};

const WindowWall = {
  size: [5, 2.8, 0.2],
  options: { width: 5, height: 2.8 },
  build(k, o) {
    const W = o.width, H = o.height, n = Math.max(1, Math.round(W / 1.25)), bay = W / n;
    k.box(IRON, 0, 0.04, 0, W, 0.08, 0.14);
    k.box(IRON, 0, H - 0.04, 0, W, 0.08, 0.14);
    for (let i = 0; i <= n; i++) {
      const x = Math.max(-W / 2 + 0.03, Math.min(W / 2 - 0.03, -W / 2 + i * bay));
      k.box(IRON, x, H / 2, 0, 0.06, H - 0.16, 0.12);
    }
    for (let i = 0; i < n; i++) {
      const x = -W / 2 + (i + 0.5) * bay;
      k.box("#9fc4e8", x, H / 2, 0, bay - 0.06, H - 0.16, 0.008, { layer: "glass" });
      k.box(BRASS, x + (i % 2 ? -1 : 1) * (bay / 2 - 0.1), 1.05, 0.045, 0.02, 0.3, 0.03);
    }
    k.solid(0, 0, W, 0.14, 0, H);
  },
};

// ------------------------------------------------------------------ snow globe
const SnowGlobe = {
  // base bottom at y 0; radius 0.09 is hand-held, radius 18 is a globe to stand inside
  size: [0.2, 0.22, 0.2],
  // inside: Bridge (two figures on it), Square (a lit square before a bridge and a frozen river) or City (roofs along a
  // river, one house with a wide warm window in front). For a globe that moves use items of type Prop, with the pieces
  // Globe dancers and Globe snow (same radius, own turns) on top.
  options: { radius: 0.09, base: true, scene: true, zoom: 1.8, inside: "Bridge" },
  build(k, o) {
    const R = Math.max(0.01, o.radius), bh = o.base ? R * 0.62 : 0, cy = bh + R * 0.93;
    if (o.base) {
      // turned wooden foot: mouldings stacked, with a brass collar holding the glass
      for (const [y, h, rr, c] of [
        [0.05, 0.1, 1.06, DARK], [0.135, 0.07, 1.0, WOOD], [0.215, 0.09, 0.9, WOOD2], [0.335, 0.15, 0.82, WOOD],
        [0.45, 0.08, 0.87, WOOD2], [0.53, 0.08, 0.77, DARK],
      ]) k.cyl(c, 0, y * R, 0, rr * R, h * R, { sides: 28, layer: "satin" });
      k.cyl(BRASS, 0, 0.6 * R, 0, 0.73 * R, 0.07 * R, { sides: 28, layer: "satin" });
      k.cyl(BRASS, 0, 0.335 * R, 0, 0.835 * R, 0.025 * R, { sides: 28, layer: "satin" });
    }
    k.ball("#cfe6ff", 0, cy, 0, R, R, R, { sides: 32, layer: "glass" });
    if (!o.scene) return;
    if (o.inside === "Square") return miniSquare(k, R, cy);
    if (o.inside === "City") return miniCity(k, R, cy);
    // the little world, in scene metres of u each; u = radius / 18 is life size at radius 18
    const u = (R / 18) * o.zoom, SR = R / u, g = cy - 0.52 * R, rg = 0.84 * SR, r = k.random(31);
    const P = (x, y, z) => [x * u, g + y * u, z * u];
    const box = (c, x, y, z, w, h, d, opt) => k.box(c, ...P(x, y, z), w * u, h * u, d * u, opt);
    const cyl = (c, x, y, z, rr, h, opt = {}) => k.cyl(c, ...P(x, y, z), rr * u, h * u, opt);
    cyl(SNOW, 0, -0.35, 0, rg, 0.7, { sides: 32 });
    k.cyl("#c3cde0", 0, g - 0.1 * R, 0, rg * u * 0.93, 0.14 * R, { sides: 28 });
    // frozen stream under the bridge
    box("#7fa6c8", 0, 0.012, 1.2, 4.2, 0.03, rg * 1.3, { layer: "satin" });
    // arched footbridge along x
    const half = 4.2, z = 1.5, N = 10, Y = (x) => 0.12 + 1.15 * Math.max(0, 1 - (x / half) ** 2);
    for (let i = 0; i < N; i++) {
      const x0 = -half + (i * 2 * half) / N, x1 = x0 + (2 * half) / N, y0 = Y(x0), y1 = Y(x1), m = (x0 + x1) / 2,
        len = Math.hypot(x1 - x0, y1 - y0), rz = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI, ym = (y0 + y1) / 2;
      box("#9a6a52", m, ym - 0.13, z, len + 0.04, 0.26, 2.0, { rz });
      box(SNOW, m, ym + 0.015, z, len, 0.03, 0.3, { rz });
      for (const s of [-1, 1]) {
        box(IRON, m, ym + 1.05, z + s * 0.95, len + 0.02, 0.09, 0.09, { rz });
        box(IRON, x0, y0 + 0.52, z + s * 0.95, 0.09, 1.06, 0.09);
        box(IRON, m, ym + 0.52, z + s * 0.95, 0.055, 1.04, 0.055);
      }
    }
    for (const s of [-1, 1]) box(IRON, half, Y(half) + 0.52, z + s * 0.95, 0.09, 1.06, 0.09);
    // walk surface: finer flat steps than the drawn deck
    for (let i = 0; i < 40; i++) {
      const w = (2 * half) / 40, x = -half + (i + 0.5) * w;
      k.walk(x * u, z * u, w * u, 1.9 * u, g + Y(x) * u);
    }
    k.walk(0, 0, rg * 1.4 * u, rg * 1.4 * u, g);
    // two small figures side by side at the rail
    for (const [x, coat, hat] of [[-0.45, "#a2323a", "#e8e0d0"], [0.45, "#2f4a6b", "#8d2f34"]]) {
      const y = Y(x), fz = z + 0.55;
      for (const s of [-1, 1]) cyl("#22262e", x + s * 0.11, y + 0.4, fz, 0.085, 0.8, { sides: 6 });
      k.cone(coat, ...P(x, y + 1.02, fz), 0.34 * u, 0.9 * u, { sides: 10 });
      cyl(coat, x, y + 1.2, fz, 0.19, 0.42, { sides: 8 });
      k.ball("#d9a582", ...P(x, y + 1.6, fz), 0.18 * u, 0.2 * u, 0.18 * u, { sides: 10 });
      k.ball(hat, ...P(x, y + 1.73, fz), 0.195 * u, 0.13 * u, 0.195 * u, { sides: 10 });
    }
    // lit houses behind
    for (const [x, hz, w, h, c, ry] of [[-4.6, -3.4, 2.4, 2.1, "#8d5a4a", 18], [-1.3, -5.2, 2.6, 2.9, "#4f6272", 4], [2.1, -4.8, 2.3, 2.3, "#8a7550", -8], [5.0, -2.8, 2.0, 1.8, "#6b4a5e", -24]]) {
      const a = (ry * Math.PI) / 180, at = (dx, dz) => [x + dx * Math.cos(a) + dz * Math.sin(a), hz - dx * Math.sin(a) + dz * Math.cos(a)];
      box(c, x, h / 2, hz, w, h, 2, { ry });
      k.wedge("#3b3f52", ...P(x, h + 0.55, hz), (w + 0.3) * u, 1.1 * u, 2.4 * u, { ry });
      k.wedge(SNOW, ...P(x, h + 0.72, hz), (w + 0.36) * u, 0.85 * u, 1.9 * u, { ry });
      for (const dx of [-w * 0.24, w * 0.24]) {
        const [px, pz] = at(dx, 1.03);
        box("#ffc67a", px, h * 0.62, pz, 0.5, 0.6, 0.08, { ry, layer: "glow" });
        box(DARK, px, h * 0.62, pz, 0.06, 0.62, 0.12, { ry });
      }
      const [px, pz] = at(0, 1.03);
      box(DARK, px, 0.45, pz, 0.45, 0.9, 0.07, { ry });
    }
    for (const [x, tz, h] of [[-6.6, -0.4, 3], [-3.1, -6.6, 3.6], [0.6, -7.2, 2.8], [3.9, -6.2, 3.3], [6.6, -0.2, 2.6], [-6, 3, 1.9], [5.9, 3.4, 2.1]])
      for (let i = 0; i < 3; i++) {
        const y = h * (0.22 + i * 0.22);
        k.cone(GREEN, ...P(x, y + h * 0.2, tz), h * (0.3 - i * 0.065) * u, h * 0.45 * u, { sides: 8 });
        k.cone(SNOW, ...P(x, y + h * 0.36, tz), h * (0.14 - i * 0.03) * u, h * 0.15 * u, { sides: 8 });
      }
    for (const x of [-4.9, 4.9]) {
      cyl(IRON, x, 1.2, 2.6, 0.07, 2.4, { sides: 6 });
      k.ball("#ffd493", ...P(x, 2.55, 2.6), 0.22 * u, 0.26 * u, 0.22 * u, { sides: 8, layer: "glow" });
    }
    // falling snow
    for (let i = 0; i < 130; i++) {
      let x, y, sz;
      do {
        x = (r() - 0.5) * 1.8 * SR;
        y = r() * 1.35 * SR;
        sz = (r() - 0.5) * 1.8 * SR;
      } while (x * x + sz * sz + (y - 0.52 * SR) ** 2 > (0.92 * SR) ** 2);
      box("#eef4ff", x, y, sz, 0.065, 0.065, 0.065, { layer: "glow", gain: 0.45, ry: 45, rx: 35 });
    }
    // lamp power grows with the square of the globe so it reads the same at any radius
    const q = (R / 18) ** 2;
    k.light(0, g + 4 * u, 3 * u, "#ffd0a0", 34 * q, 2.2 * R);
    k.light(0, g + 2.2 * u, -2.6 * u, "#ffa860", 20 * q, 1.4 * R);
  },
};

// The little worlds, in shares of the globe's radius: ground at -0.45, front toward +z.
const MINI = 0.45;
const mini = (k, R, cy) => {
  const g = cy - MINI * R;
  return {
    box: (c, x, y, z, w, h, d, o) => k.box(c, x * R, g + y * R, z * R, w * R, h * R, d * R, o),
    cyl: (c, x, y, z, r, h, o) => k.cyl(c, x * R, g + y * R, z * R, r * R, h * R, o),
    cone: (c, x, y, z, r, h, o) => k.cone(c, x * R, g + y * R, z * R, r * R, h * R, o),
    ball: (c, x, y, z, r, o) => k.ball(c, x * R, g + y * R, z * R, r * R, r * R, r * R, o),
    wedge: (c, x, y, z, w, h, d, o) => k.wedge(c, x * R, g + y * R, z * R, w * R, h * R, d * R, o),
  };
};
// w along the front, windows on the front; ry turns it (0 = front toward +z)
function miniHouse(m, r, x, z, w, h, d, ry, wall, big) {
  const a = (ry * Math.PI) / 180, at = (dx, dz) => [x + dx * Math.cos(a) + dz * Math.sin(a), z - dx * Math.sin(a) + dz * Math.cos(a)];
  m.box(wall, x, h / 2, z, w, h, d, { ry });
  m.wedge("#39404e", x, h + 0.045, z, w + 0.02, 0.09, d + 0.03, { ry });
  m.wedge(SNOW, x, h + 0.057, z, w + 0.026, 0.085, d + 0.02, { ry });
  const glow = (dx, y, ww, hh, c = "#ffc06a", gain = 0.95) => { const [px, pz] = at(dx, d / 2 + 0.003); m.box(c, px, y, pz, ww, hh, 0.006, { ry, layer: "glow", gain }); };
  if (big) return glow(0, h * 0.62, w * 0.62, h * 0.36, "#ffd58c", 1.15), glow(-w * 0.3, h * 0.2, 0.025, 0.035), glow(w * 0.3, h * 0.2, 0.025, 0.035);
  const nx = Math.max(2, Math.round(w / 0.055)), ny = Math.max(1, Math.round(h / 0.075));
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) if (r() < 0.62) glow(-w / 2 + (w * (i + 0.5)) / nx, (h * (j + 0.55)) / ny, 0.02, 0.032, r() < 0.3 ? "#ff9e4a" : "#ffc978", 0.6 + r() * 0.5);
}
function miniTree(m, x, z, h, lit) {
  for (let i = 0; i < 4; i++) {
    m.cone(GREEN, x, h * (0.22 + i * 0.2), z, h * (0.3 - i * 0.062), h * 0.36, { sides: 9 });
    if (!lit) m.cone(SNOW, x, h * (0.31 + i * 0.2), z, h * (0.15 - i * 0.03), h * 0.16, { sides: 9 });
  }
  if (!lit) return;
  for (let i = 0; i < 70; i++) { const t = i / 70, a = i * 2.4, q = h * 0.3 * (1 - t) + 0.006; m.box(i % 5 ? "#ffd27a" : "#ff8a4a", x + Math.sin(a) * q, h * (0.1 + 0.86 * t), z + Math.cos(a) * q, 0.008, 0.008, 0.008, { layer: "glow" }); }
  m.ball("#ffe9ac", x, h * 1.04, z, 0.016, { sides: 6, layer: "glow" });
}
function miniBridge(m, x, z0, z1) {
  const L = z0 - z1, z = (z0 + z1) / 2;
  m.box("#8d8478", x, 0.022, z, 0.12, 0.016, L);
  m.box(SNOW, x, 0.032, z, 0.09, 0.006, L);
  for (const s of [-1, 1]) {
    m.box(IRON, x + s * 0.058, 0.062, z, 0.005, 0.005, L);
    for (let i = 0; i < 5; i++) {
      const q = z0 - (L * (i + 0.1)) / 4.2;
      m.cyl(IRON, x + s * 0.062, 0.075, q, 0.004, 0.12, { sides: 5 });
      m.ball("#ffd493", x + s * 0.062, 0.142, q, 0.012, { sides: 6, layer: "glow" });
    }
  }
}
function miniGround(m) {
  m.cyl(SNOW, 0, -0.03, 0, 0.885, 0.06, { sides: 36 });
  m.cyl("#c3cde0", 0, -0.16, 0, 0.83, 0.2, { sides: 32 });
}
function miniSquare(k, R, cy) {
  const m = mini(k, R, cy), r = k.random(31);
  miniGround(m);
  for (let i = 0; i < 12; i++) { const x = -0.76 + i * 0.138, z = -0.2 + 0.05 * Math.sin(i * 0.9); m.box("#86a9c4", x, 0.003, z, 0.15, 0.008, 0.25, { layer: "satin", ry: Math.cos(i * 0.9) * -14 }); }
  miniBridge(m, 0, -0.03, -0.38);
  miniTree(m, -0.36, 0.0, 0.42, true);
  for (const [x, z, w, h, d, ry] of [[-0.64, 0.02, 0.2, 0.3, 0.13, 70], [-0.6, 0.25, 0.22, 0.34, 0.13, 82], [-0.47, -0.52, 0.24, 0.2, 0.12, 12], [-0.17, -0.62, 0.22, 0.25, 0.12, 4], [0.16, -0.63, 0.22, 0.21, 0.12, -4], [0.45, -0.53, 0.22, 0.24, 0.12, -14]]) miniHouse(m, r, x, z, w, h, d, ry, r() < 0.6 ? "#b98a45" : "#a87a4c");
  for (const [x, z, h] of [[0.62, -0.2, 0.2], [0.7, 0.0, 0.24], [0.68, 0.2, 0.17], [-0.7, -0.24, 0.2], [0.62, -0.42, 0.18]]) miniTree(m, x, z, h);
  const q = (R / 18) ** 2;
  k.light(0, cy + 0.2 * R, 0.4 * R, "#ffd0a0", 34 * q, 2.2 * R);
}
// a river town by night, seen across the ice: home with its wide window in the middle, the footbridge on the right, the city behind
function miniCity(k, R, cy) {
  const m = mini(k, R, cy), r = k.random(47), night = ["#4b4a55", "#5a4a48", "#45505c", "#5d5348", "#54465a"];
  miniGround(m);
  for (let i = 0; i < 14; i++) { const x = -0.8 + i * 0.123; if (Math.abs(x) < 0.8) m.box("#4f78a0", x, 0.003, 0.36, 0.135, 0.008, 0.34 * Math.sqrt(1 - x * x * 0.9), { layer: "satin" }); }
  for (const [z, w] of [[0.185, 1.6], [0.545, 1.3]]) m.box("#6b6a70", 0, 0.014, z, w, 0.028, 0.012);
  miniBridge(m, 0.24, 0.57, 0.16);
  miniHouse(m, r, 0.02, 0.05, 0.25, 0.19, 0.15, 0, "#6d6152", true);
  for (const [x, z, w, h] of [[-0.3, 0.02, 0.28, 0.25], [-0.6, 0.02, 0.26, 0.24], [0.43, 0.02, 0.26, 0.24], [0.69, 0.0, 0.2, 0.23]]) miniHouse(m, r, x, z, w, h, 0.14, 0, night[(r() * 5) | 0]);
  for (const [z, n, h0] of [[-0.25, 7, 0.27], [-0.45, 6, 0.36], [-0.64, 4, 0.45]]) for (let i = 0; i < n; i++) { const span = Math.sqrt(0.72 - z * z), x = -span + (2 * span * (i + 0.5)) / n; miniHouse(m, r, x, z, (1.7 * span) / n, h0 + r() * 0.08, 0.12, 0, night[(r() * 5) | 0]); }
  m.box("#4d5058", -0.14, 0.32, -0.55, 0.08, 0.64, 0.08);
  m.cone("#3d5a52", -0.14, 0.74, -0.55, 0.065, 0.24, { sides: 8 });
  for (const [x, z, h] of [[-0.13, 0.12, 0.13], [0.2, -0.08, 0.16], [-0.76, 0.12, 0.15], [0.8, 0.1, 0.13], [-0.3, 0.68, 0.1], [0.0, 0.76, 0.08], [0.42, 0.65, 0.1]]) miniTree(m, x, z, h);
  const q = (R / 18) ** 2;
  k.light(0, cy + 0.2 * R, 0.5 * R, "#ffd0a0", 34 * q, 2.2 * R);
}
// The crowd of the Square globe: tiny people with their arms up, one in white in the middle. half 0 or 1 gives every
// other dancer, so two items can bob in turn.
const GlobeDancers = {
  size: [0.2, 0.22, 0.2],
  options: { radius: 0.09, half: 0 },
  build(k, o) {
    const R = o.radius, m = mini(k, R, R * 1.55), r = k.random(5), coats = ["#a2323a", "#2f4a6b", "#c98a2f", "#3d5e45", "#7b4a86", "#2f7f7a", "#4a3a34", "#b5562f"];
    for (let i = 0; i < 74; i++) {
      const row = i % 8, x = (((i / 8) | 0) - 4.3 + 0.5 * (row % 2) + (r() - 0.5) * 0.4) * 0.118, z = 0.1 + row * 0.075 + (r() - 0.5) * 0.03, lift = [r() * 40, r() * 40];
      const c = coats[(r() * 8) | 0];
      if (x * x + z * z > 0.62 || i % 2 !== o.half || (Math.hypot(x, z - 0.33) < 0.06)) continue;
      person(x, z, c, "#d9a582", lift);
    }
    if (!o.half) person(0, 0.33, "#f4f2ee", "#f4f2ee", [20, 26], 1.12);
    function person(x, z, c, hat, lift, s = 1) {
      m.cone(c, x, 0.036 * s, z, 0.02 * s, 0.072 * s, { sides: 7 });
      m.ball(hat, x, 0.08 * s, z, 0.0125 * s, { sides: 7 });
      for (const k2 of [0, 1]) { const e = k2 ? 1 : -1, a = ((25 + lift[k2]) * Math.PI) / 180; m.box(c, x + e * (0.01 + Math.sin(a) * 0.017) * s, (0.06 + Math.cos(a) * 0.017) * s, z, 0.007 * s, 0.036 * s, 0.007 * s, { rz: (-e * a * 180) / Math.PI }); }
    }
  },
};
const GlobeSnow = {
  size: [0.2, 0.22, 0.2],
  options: { radius: 0.09, seed: 1, count: 110 },
  build(k, o) {
    const R = o.radius, cy = R * 1.55, r = k.random(o.seed + 60);
    for (let i = 0; i < o.count; ) {
      const x = r() * 2 - 1, y = r() * 1.36 - 0.42, z = r() * 2 - 1;
      if (x * x + y * y + z * z > 0.84) continue;
      k.box("#eef4ff", x * R, cy + y * R, z * R, 0.011 * R, 0.011 * R, 0.011 * R, { layer: "glow", gain: 0.7, ry: 45, rx: 35 });
      i++;
    }
  },
};

// ------------------------------------------------------------------ home
// A house with one furnished-to-taste room behind a wide window. Origin: the ground under the middle of the window; the
// front faces +z, the room lies behind it (z 0 to -depth) with its floor at `up`. Nothing blocks a camera in the window.
const Home = {
  size: [9.4, 9, 7],
  options: { width: 7, depth: 5.8, up: 3.5, height: 2.9, window: 4.6, sill: 0.42, high: 2.05, wall: "#c4a578", inner: "#a8876a" },
  build(k, o) {
    const W = o.width, D = o.depth, Y = o.up, H = o.height, T = 0.24, out = W + 1.6, ww = o.window, s0 = Y + o.sill, s1 = s0 + o.high, top = Y + H + 0.35, r = k.random(9);
    // floor of planks, inner walls, ceiling
    k.box("#3b281c", 0, Y - 0.13, -D / 2, W, 0.24, D);
    for (let i = 0, n = Math.round(W / 0.2); i < n; i++) for (let z = -D, len = 0; z < -0.01; z += len) (len = Math.min(1 + r() * 0.9, -z)), k.box(["#805838", "#8a6140", "#765033", "#85603f"][(r() * 4) | 0], -W / 2 + ((i + 0.5) * W) / n, Y, z + len / 2, W / n - 0.005, 0.02, len - 0.005);
    k.walk(0, -D / 2, W, D, Y + 0.01);
    for (const s of [-1, 1]) (k.box(o.inner, s * (W / 2 + 0.06), Y + H / 2, -D / 2, 0.12, H, D), k.box(CREAM, s * (W / 2 - 0.01), Y + 0.065, -D / 2, 0.02, 0.11, D), k.solid(s * (W / 2 + 0.06), -D / 2, 0.12, D, Y, Y + H));
    k.box(o.inner, 0, Y + H / 2, -D - 0.06, W, H, 0.12);
    k.box(CREAM, 0, Y + 0.065, -D + 0.01, W, 0.11, 0.02);
    k.solid(0, -D - 0.06, W, 0.12, Y, Y + H);
    k.box("#d8cebc", 0, Y + H + 0.05, -D / 2, W, 0.1, D);
    // front wall round the window, plastered outside, papered inside
    const front = (x, y, w, h) => w > 0.01 && h > 0.01 && (k.box(o.wall, x, y, -T / 2 + 0.06, w, h, T - 0.12), k.box(o.inner, x, y, -T + 0.03, w, h, 0.06));
    for (const s of [-1, 1]) front(s * (ww / 2 + (out - ww) / 4), (Y + top) / 2, (out - ww) / 2, top - Y);
    front(0, (Y - 0.25 + s0) / 2, ww, s0 - Y + 0.25);
    front(0, (s1 + top) / 2, ww, top - s1);
    // timber frame with slim posts, a clear middle, a snowy ledge
    for (const y of [s0, s1]) k.box(CREAM, 0, y, -0.08, ww + 0.1, 0.09, 0.18);
    for (const x of [-ww / 2, -ww * 0.27, ww * 0.27, ww / 2]) k.box(CREAM, x, (s0 + s1) / 2, -0.08, 0.06, o.high, 0.12);
    for (const s of [-1, 1]) k.box(CREAM, s * ww * 0.385, s0 + o.high * 0.72, -0.08, ww * 0.23, 0.04, 0.08);
    k.box("#9fc4e8", 0, (s0 + s1) / 2, -0.07, ww, o.high, 0.006, { layer: "glass" });
    k.box(SNOW, 0, s0 - 0.02, 0.09, ww + 0.2, 0.07, 0.16);
    k.box(CREAM, 0, s0 + 0.02, -T - 0.08, ww + 0.2, 0.05, 0.2);
    // curtains drawn to the sides
    k.rod(BRASS, [-ww / 2 - 0.55, s1 + 0.16, -T - 0.09], [ww / 2 + 0.55, s1 + 0.16, -T - 0.09], 0.016);
    for (const s of [-1, 1]) for (let i = 0; i < 8; i++) k.cyl(i % 2 ? "#6d2730" : "#7f2f38", s * (ww / 2 - 0.02 + i * 0.065), Y + (s1 - Y + 0.16) / 2, -T - 0.09 + (i % 2) * 0.03, 0.042, s1 - Y + 0.12, { sides: 8 });
    // the rest of the house: ground floor with a door and small lit windows, sides, a snowy roof with a chimney
    k.box(o.wall, 0, (Y - 0.25) / 2, -D / 2 - 0.1, out, Y - 0.25, D + 0.2);
    k.solid(0, -D / 2, out, D, 0, Y - 0.25);
    k.box("#ddd2bb", 0, Y - 0.13, -D / 2 - 0.1, out + 0.12, 0.27, D + 0.3);
    for (const s of [-1, 1]) k.box(o.wall, s * (W / 2 + 0.46), (Y + top) / 2, -D / 2 - 0.1, 0.68, top - Y, D - 0.1);
    k.box(o.wall, 0, (Y + top) / 2, -D - 0.2, out, top - Y, 0.14);
    for (const x of [-3, -1.5, 1.5, 3]) (k.box(FRAME2, x, 1.75, 0.015, 1.02, 1.4, 0.05), k.box("#ffc070", x, 1.75, 0.045, 0.86, 1.24, 0.02, { layer: "glow", gain: 0.6 }), k.box(FRAME2, x, 1.75, 0.06, 0.05, 1.24, 0.02), k.box(SNOW, x, 1.05, 0.1, 1.1, 0.06, 0.16));
    k.box("#5a2a26", 0, 1.1, 0.03, 1.05, 2.2, 0.06);
    k.box("#ffc47a", 0, 2.38, 0.03, 1.05, 0.28, 0.04, { layer: "glow", gain: 0.7 });
    k.box("#77695a", 0, 0.25, 0.01, out + 0.06, 0.5, 0.06);
    k.box("#ddd2bb", 0, top - 0.02, 0.05, out + 0.2, 0.16, 0.2);
    k.wedge("#3c4250", 0, top + 1.1, -D / 2 - 0.1, out + 0.4, 2.1, D + 0.9);
    k.wedge(SNOW, 0, top + 1.2, -D / 2 - 0.1, out + 0.46, 2.08, D + 0.8);
    k.box("#8d5a4a", W * 0.3, top + 1.9, -D / 2 - 1, 0.7, 1.6, 0.6);
    k.box(SNOW, W * 0.3, top + 2.74, -D / 2 - 1, 0.8, 0.1, 0.7);
    // a string of warm lights under the eaves
    for (let i = 0; i <= 26; i++) k.ball("#ffd08a", -out / 2 + (i * out) / 26, top - 0.2 - 0.09 * Math.abs(Math.sin((i * Math.PI) / 4)), 0.14, 0.035, 0.035, 0.035, { sides: 6, layer: "glow" });
    k.light(0, Y + H - 0.4, -D * 0.55, "#ffc98c", 11, 9);
  },
};

export const rooms = {
  Room, Fireplace, Sofa, Armchair,
  "Coffee table": CoffeeTable,
  Bookshelf,
  "Floor lamp": FloorLamp,
  Rug,
  "Room tree": RoomTree,
  "Side table": SideTable,
  "Dining set": DiningSet,
  Desk,
  Bed,
  "Kitchen counter": KitchenCounter,
  "Window wall": WindowWall,
  "Snow globe": SnowGlobe,
  "Globe dancers": GlobeDancers,
  "Globe snow": GlobeSnow,
  Home,
};
