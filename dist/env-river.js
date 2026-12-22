// River kit: frozen river, quay wall, arched footbridge, far skyline, park path, moored boat.
const SNOW = "#d3dbe8", SNOW2 = "#c3cee0", STONE = "#8c8a86", STONE2 = "#7b7a78", COPE = "#a6a29b",
  IRON = "#242c33", IRON2 = "#34404a", BRASS = "#8d7444", WARM = "#ffc27a";

// A box running from (z0,y0) to (z1,y1) in the plane x, w wide and t thick.
// y0/y1 are its TOP face when top is set, else its axis. +rx tips the +z end down.
function beam(k, c, x, z0, y0, z1, y1, w, t, top = false, o = {}) {
  const dz = z1 - z0, dy = y1 - y0, L = Math.hypot(dz, dy), a = Math.atan2(dy, dz),
    d = top ? t / 2 : 0;
  k.box(c, x, (y0 + y1) / 2 - d * Math.cos(a), (z0 + z1) / 2 + d * Math.sin(a), w, t, L, { ...o, rx: (-a * 180) / Math.PI });
}

// A street lantern on a slim iron post; `inward` is where the light spills.
function lamp(k, x, y, z, h, inward = 0, power = 14, snow = true) {
  k.cyl(IRON, x, y + 0.2, z, 0.085, 0.4, { sides: 6 });
  k.cyl(IRON, x, y + h / 2, z, 0.04, h, { sides: 6 });
  k.cyl(BRASS, x, y + h * 0.72, z, 0.055, 0.05, { sides: 6 });
  k.box(IRON, x, y + h + 0.02, z, 0.2, 0.04, 0.2);
  k.box(WARM, x, y + h + 0.19, z, 0.17, 0.27, 0.17, { layer: "glow" });
  for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) k.box(IRON, x + a * 0.092, y + h + 0.19, z + b * 0.092, 0.022, 0.3, 0.022);
  k.cone(IRON, x, y + h + 0.41, z, 0.19, 0.16, { sides: 4, ry: 45 });
  if (snow) k.cone(SNOW, x, y + h + 0.48, z, 0.11, 0.07, { sides: 4, ry: 45 });
  k.box(BRASS, x, y + h + 0.53, z, 0.035, 0.06, 0.035, { ry: 45 });
  k.light(x + inward, y + h + 0.12, z, "#ffb366", power, 11);
}

// ------------------------------------------------------------------ frozen river
const River = {
  size: [120, 4, 28],
  options: { length: 120, width: 28, level: -3.2, ice: true },
  build(k, o) {
    const L = o.length, W = o.width, y = o.level, r = k.random(11);
    // dark water body under everything
    k.box("#0d1b2a", 0, y - 0.45, 0, L, 0.6, W);
    k.walk(0, 0, L, W, y);
    if (!o.ice) {
      k.box("#132b42", 0, y - 0.09, 0, L, 0.1, W, { layer: "satin" });
      for (let i = 0; i < L * 0.5; i++)
        k.cyl(SNOW2, (r() - 0.5) * (L - 3), y - 0.035 + r() * 0.008, (r() - 0.5) * (W - 3), 0.3 + r() * 0.8, 0.05, { sides: 7, ry: r() * 360 });
      return;
    }
    k.box("#55789a", 0, y - 0.09, 0, L, 0.14, W, { layer: "satin" }); // top at y - 0.02
    // refrozen plates: a jittered grid of polygons that do not overlap
    const tints = ["#5e81a3", "#678aab", "#50729a", "#7295b3", "#587b9d"], cell = 4.6,
      nx = Math.floor(L / cell), nz = Math.floor(W / cell);
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        if (r() < 0.2) continue;
        const rad = cell * (0.32 + r() * 0.15);
        k.cyl(tints[(r() * tints.length) | 0], -L / 2 + (i + 0.5) * (L / nx) + (r() - 0.5) * 0.3, y - 0.022,
          -W / 2 + (j + 0.5) * (W / nz) + (r() - 0.5) * 0.3, rad, 0.02, { sides: 5 + ((r() * 3) | 0), ry: r() * 360, layer: "satin", r2: rad * (0.75 + r() * 0.25) });
      }
    // cracks: jagged walks with the odd branch
    const crack = (x, z, a, n, w) => {
      for (let i = 0; i < n; i++) {
        const len = 0.5 + r() * 1.1;
        a += (r() - 0.5) * 1.1;
        const x2 = x + Math.cos(a) * len, z2 = z + Math.sin(a) * len;
        if (Math.abs(x2) > L / 2 - 0.3 || Math.abs(z2) > W / 2 - 0.3) return;
        k.box("#c2d6e6", (x + x2) / 2, y - 0.006, (z + z2) / 2, len + w, 0.008, w * (1 - (i / n) * 0.6), { ry: (-a * 180) / Math.PI, layer: "satin" });
        if (n > 4 && r() < 0.18) crack(x2, z2, a + (r() < 0.5 ? 1 : -1), 3, w * 0.55);
        x = x2;
        z = z2;
      }
    };
    for (let i = 0; i < L / 3; i++) crack((r() - 0.5) * L, (r() - 0.5) * W, r() * 6.3, 5 + ((r() * 6) | 0), 0.035);
    // wind-blown snow: clusters of thin discs at staggered heights
    for (let i = 0; i < L / 2.4; i++) {
      const x = (r() - 0.5) * (L - 8), z = (r() - 0.5) * (W - 6), big = 0.5 + r() * 1.3;
      for (let j = 0; j < 4; j++) {
        const rad = big * (0.35 + r() * 0.55);
        k.cyl(j % 2 ? SNOW : SNOW2, x + (r() - 0.5) * big * 2.4, y + 0.004 + j * 0.006 + r() * 0.002, z + (r() - 0.5) * big,
          rad, 0.012, { sides: 9, ry: (r() - 0.5) * 30, r2: rad * (0.35 + r() * 0.25) });
      }
    }
    // drifts banked against both quays
    for (const s of [-1, 1])
      for (let x = -L / 2 + 1.5; x < L / 2 - 1; x += 2.4) {
        const d = 0.7 + r() * 1.2;
        k.ball(r() < 0.5 ? SNOW : SNOW2, x + r() * 0.5, y - 0.03, s * (W / 2 - d * 0.55), 1.7, 0.14 + r() * 0.2, d * 0.6, { sides: 8 });
      }
  },
};

// ------------------------------------------------------------------ quay wall
const Embankment = {
  // the river face is at z = 0 and looks to +z; the walk behind reaches z = -3
  size: [30, 4.3, 3],
  options: { length: 30, drop: 3.2, balustrade: true },
  build(k, o) {
    const L = o.length, D = Math.max(0.4, o.drop), r = k.random(5);
    k.box("#55565a", 0, -(D + 0.5) / 2 - 0.1, -1.55, L, D + 0.3, 2.9);
    // coursed ashlar, each block a little proud of the next
    const rows = Math.max(1, Math.round((D - 0.2) / 0.42)), rh = (D + 0.2 - 0.14) / rows;
    for (let j = 0; j < rows; j++) {
      let x = -L / 2;
      while (x < L / 2 - 0.02) {
        let w = 0.7 + r() * 0.8;
        if (L / 2 - x - w < 0.5) w = L / 2 - x;
        const p = r() * 0.035;
        k.box([STONE, STONE2, "#949089", "#83827f"][(r() * 4) | 0], x + w / 2, -0.14 - rh * (j + 0.5), -0.09 + p / 2, w - 0.025, rh - 0.025, 0.18 + p);
        x += w;
      }
    }
    // coping stones over the edge, then the paving behind
    for (let x = -L / 2; x < L / 2 - 0.02; x += 1.5) {
      const w = Math.min(1.5, L / 2 - x);
      k.box(COPE, x + w / 2, -0.075, -0.18, w - 0.012, 0.16, 0.62);
    }
    k.box("#777a82", 0, -0.055, -1.75, L, 0.11, 2.5);
    k.box(SNOW, 0, 0.004, -1.9, L, 0.014, 2.2);
    k.walk(0, -1.5, L, 3, 0.011);
    k.solid(0, -0.1, L, 0.2, -D, -0.05);
    // mooring rings on iron plates
    for (let x = -L / 2 + 3; x < L / 2 - 1; x += 6) {
      const y = -Math.min(1.1, D * 0.4);
      k.box(IRON, x, y + 0.13, 0.045, 0.2, 0.2, 0.05);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2, b = ((i + 1) / 10) * Math.PI * 2;
        k.rod(IRON2, [x + Math.sin(a) * 0.14, y - 0.02 + Math.cos(a) * 0.14, 0.09], [x + Math.sin(b) * 0.14, y - 0.02 + Math.cos(b) * 0.14, 0.09], 0.022);
      }
      // ice and damp streak below the ring
      k.box("#6d6e70", x, y - 0.75, 0.04, 0.16, 1.1, 0.012);
    }
    if (!o.balustrade) return;
    const z = -0.2, bays = Math.max(1, Math.round(L / 3)), bw = L / bays;
    for (let i = 0; i <= bays; i++) {
      const x = -L / 2 + i * bw;
      k.box(COPE, x, 0.09, z, 0.42, 0.18, 0.42);
      k.box(STONE, x, 0.6, z, 0.32, 0.86, 0.32);
      k.box(COPE, x, 1.085, z, 0.44, 0.11, 0.44);
      k.cone(SNOW, x, 1.19, z, 0.27, 0.11, { sides: 4, ry: 45 });
    }
    for (let i = 0; i < bays; i++) {
      const x = -L / 2 + i * bw, n = Math.floor((bw - 0.4) / 0.27);
      k.box(COPE, x + bw / 2, 0.08, z, bw - 0.4, 0.15, 0.28);
      k.box(COPE, x + bw / 2, 0.94, z, bw - 0.3, 0.12, 0.3);
      k.box(SNOW, x + bw / 2, 1.022, z, bw - 0.46, 0.05, 0.24);
      for (let j = 0; j < n; j++) {
        const bx = x + 0.2 + ((j + 0.5) * (bw - 0.4)) / n;
        k.box(STONE, bx, 0.19, z, 0.14, 0.08, 0.14);
        k.cyl("#9b978f", bx, 0.38, z, 0.075, 0.3, { sides: 8 });
        k.cyl("#9b978f", bx, 0.69, z, 0.038, 0.32, { sides: 8 });
        k.box(STONE, bx, 0.87, z, 0.13, 0.05, 0.13);
      }
    }
    k.solid(0, z, L, 0.34, 0, 1.15);
  },
};

// ------------------------------------------------------------------ footbridge
const Footbridge = {
  size: [4.3, 5.6, 34],
  options: { span: 34, width: 4, height: 2.4, arch: 0.9, lamps: true, snow: true },
  build(k, o) {
    const half = o.span / 2, W = o.width, top = Math.max(0.17, o.height - o.arch), arch = o.height - top,
      n = Math.max(1, Math.round(top / 0.167)), rise = top / n, tread = 0.32, D = half - n * tread;
    // one polyline drives the deck drawing, the walk surfaces, the rails and the solids
    const N = 12, zs = Array.from({ length: N + 1 }, (_, i) => -D + (2 * D * i) / N),
      ys = zs.map((z) => top + arch * (1 - (z / D) ** 2));
    const deckY = (z) => {
      const f = Math.max(0, Math.min(N - 1e-6, ((z + D) / (2 * D)) * N)), i = f | 0;
      return ys[i] + (ys[i + 1] - ys[i]) * (f - i);
    };
    const railX = W / 2 - 0.1, snow = o.snow;
    for (let i = 0; i < N; i++) {
      const [z0, z1, y0, y1] = [zs[i], zs[i + 1], ys[i], ys[i + 1]];
      k.walk(0, (z0 + z1) / 2, W, z1 - z0, y0, y1);
      beam(k, i % 2 ? "#8d8b88" : "#96938e", 0, z0, y0, z1, y1, W, 0.11, true);
      for (const s of [-1, 1]) {
        // iron fascia girder with a stone string course on top
        beam(k, IRON2, s * (W / 2 - 0.02), z0, y0 - 0.11, z1, y1 - 0.11, 0.12, 0.3, true);
        beam(k, COPE, s * (W / 2 + 0.01), z0, y0 - 0.02, z1, y1 - 0.02, 0.12, 0.09, true);
        if (snow) beam(k, SNOW, s * (W / 2 - 0.32), z0, y0 + 0.022, z1, y1 + 0.022, 0.26, 0.022, true);
        k.solid(s * railX, (z0 + z1) / 2, 0.1, z1 - z0, Math.min(y0, y1) - 0.2, Math.max(y0, y1) + 1.3);
      }
      beam(k, IRON, 0, z0, y0 - 0.11, z1, y1 - 0.11, W - 0.3, 0.06, true);
    }
    // stairs, both ends; tread i = 0 is the lowest
    for (const e of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const z = e * (half - (i + 0.5) * tread), h = rise * (i + 1);
        k.walk(0, z, W, tread, h);
        k.box(STONE, 0, (h - 0.06 - 0.35) / 2, z, W - 0.04, h - 0.06 + 0.35, tread);
        k.box(COPE, 0, h - 0.03, z + e * 0.015, W + 0.06, 0.06, tread + 0.03);
        if (snow) for (const s of [-1, 1]) k.box(SNOW, s * (W / 2 - 0.34), h + 0.011, z - e * 0.02, 0.32, 0.022, tread - 0.08);
        for (const s of [-1, 1]) k.solid(s * railX, z, 0.1, tread, h - 0.4, h + 1.3);
      }
      k.box(STONE2, 0, -0.68, e * (half - (n * tread) / 2), W + 0.3, 0.66, n * tread);
    }
    // railing: a path of straight runs [z0, deck y0, z1, deck y1]
    const bar = (s, z0, y0, z1, y1) => {
      const x = s * railX;
      beam(k, IRON, x, z0, y0 + 1.1, z1, y1 + 1.1, 0.085, 0.05, true);
      beam(k, IRON2, x, z0, y0 + 0.965, z1, y1 + 0.965, 0.04, 0.03);
      beam(k, IRON2, x, z0, y0 + 0.14, z1, y1 + 0.14, 0.045, 0.04);
      if (snow) beam(k, SNOW, x, z0, y0 + 1.122, z1, y1 + 1.122, 0.06, 0.022, true);
    };
    const post = (s, z, y) => {
      const x = s * railX;
      k.box(IRON, x, y + 0.09, z, 0.15, 0.18, 0.15);
      k.box(IRON, x, y + 0.64, z, 0.085, 1.03, 0.085);
      k.box(BRASS, x, y + 1.17, z, 0.12, 0.035, 0.12);
      k.cone(snow ? SNOW : IRON, x, y + 1.235, z, 0.07, 0.095, { sides: 6 });
    };
    // one bay between posts: slim balusters round a central ring with four small scrolls
    const bay = (s, z0, z1, Y) => {
      const x = s * railX, zc = (z0 + z1) / 2, yc = Y(zc) + 0.555, R = 0.2,
        slope = (Y(z1) - Y(z0)) / (z1 - z0), at = (dz, dy) => [x, yc + dy + dz * slope, zc + dz];
      const count = Math.max(1, Math.round((z1 - z0) / 0.182));
      for (let j = 1; j < count; j++) {
        const z = z0 + ((z1 - z0) * j) / count, dz = z - zc, y = Y(z);
        if (Math.abs(dz) < R + 0.02) continue;
        k.box(IRON, x, y + 0.552, z, 0.022, 0.83, 0.022);
      }
      for (let j = 0; j < 8; j++) {
        const a = ((j + 0.5) / 8) * Math.PI * 2, len = 2 * R * Math.sin(Math.PI / 8) + 0.012, m = R * Math.cos(Math.PI / 8);
        const p = at(Math.sin(a) * m, Math.cos(a) * m);
        k.box(IRON, p[0], p[1], p[2], 0.024, 0.026, len, { rx: (a * 180) / Math.PI });
      }
      for (const a of [45, -45]) {
        const p = at(0, 0);
        k.box(IRON, p[0], p[1], p[2], 0.018, 0.018, R * 1.9, { rx: a });
      }
      k.box(BRASS, x, yc, zc, 0.035, 0.08, 0.08, { rx: 45 });
    };
    const bays = Math.max(2, Math.round((2 * D) / 2.3));
    const stairY = (e) => (z) => top + ((D - e * z) * rise) / tread; // the line through the step noses
    for (const s of [-1, 1]) {
      for (let i = 0; i < N; i++) bar(s, zs[i], ys[i], zs[i + 1], ys[i + 1]);
      for (let i = 0; i <= bays; i++) {
        const z = -D + (2 * D * i) / bays;
        post(s, z, deckY(z));
        if (i < bays) bay(s, z, z + (2 * D) / bays, deckY);
      }
      for (const e of [-1, 1]) {
        const Y = stairY(e), a = e * D, b = e * (half - 0.16), z0 = Math.min(a, b), z1 = Math.max(a, b);
        bar(s, z0, Y(z0), z1, Y(z1));
        post(s, b, rise);
        bay(s, z0, z1, Y);
      }
    }
    // stone piers with pointed cutwaters, and iron arch ribs between them
    const pz = Math.min(o.span * 0.235, D - 1), py = deckY(pz) - 0.47;
    for (const e of [-1, 1]) {
      const z = e * pz, h = py + 6;
      k.box(STONE, 0, -6 + h / 2, z, W - 0.2, h, 1.3);
      k.box(COPE, 0, py + 0.02, z, W + 0.3, 0.14, 1.55);
      for (const s of [-1, 1]) {
        k.box(STONE2, s * (W / 2 - 0.1), -3.8, z, 0.92, 4.4, 0.92, { ry: 45 });
        k.cone(COPE, s * (W / 2 - 0.1), -1.3, z, 0.66, 0.6, { sides: 4 });
        if (snow) k.cone(SNOW, s * (W / 2 - 0.1), -1.05, z, 0.36, 0.3, { sides: 4 });
        k.box(COPE, s * (W / 2 - 0.08), py - 0.5, z, 0.14, 0.6, 1.0);
      }
      for (let y = py - 0.55; y > -5.5; y -= 0.6) k.box("#6c6b69", 0, y, z, W - 0.17, 0.025, 1.33);
      k.solid(0, z, W, 1.3, -6, py);
    }
    const spring = -1.7;
    const rib = (a, b, crown, ya, yb) => {
      const M = 8, pt = (i) => {
        const t = i / M, z = a + (b - a) * t, base = ya + (yb - ya) * t;
        return [z, base + (crown - base) * 4 * t * (1 - t)];
      };
      for (let i = 0; i < M; i++) {
        const [z0, y0] = pt(i), [z1, y1] = pt(i + 1);
        for (const s of [-1, 1]) beam(k, IRON, s * (W / 2 - 0.12), z0, y0, z1, y1, 0.14, 0.16);
      }
      for (let i = 1; i < M; i++) {
        const [z, y] = pt(i), h = deckY(z) - 0.44 - y;
        if (h < 0.15) continue;
        for (const s of [-1, 1]) k.box(IRON2, s * (W / 2 - 0.12), y + h / 2, z, 0.07, h, 0.09);
      }
    };
    const edge = pz - 0.65;
    rib(-edge, edge, deckY(0) - 0.55, spring, spring);
    for (const e of [-1, 1]) rib(e * (pz + 0.65), e * D, deckY(e * (pz + D) * 0.5) - 0.55, spring, -0.5);
    if (o.lamps)
      for (const s of [-1, 1])
        for (const f of [-0.75, -0.25, 0.25, 0.75]) {
          const z = f * D + (2 * D) / bays / 2;
          lamp(k, s * (W / 2 + 0.07), deckY(z) - 0.2, z, 2.85, -s * 0.35, 12, false);
        }
  },
};

// ------------------------------------------------------------------ far city silhouette
const Skyline = {
  size: [160, 26, 12],
  options: { length: 160, height: 26, seed: 1, depth: 12 },
  build(k, o) {
    const r = k.random(o.seed + 3), L = o.length, H = o.height, D = o.depth;
    const walls = ["#2b3247", "#343a50", "#262c3f", "#3b3c4e"], roofs = ["#1d2434", "#2a2f42"],
      lit = ["#ffbe6e", "#ffd595", "#f2a65c", "#cfe0ff"];
    let budget = 470;
    const windows = (x, y0, w, h, z, share) => {
      for (let y = y0 + 1.4; y < y0 + h - 0.8; y += 1.9)
        for (let u = x - w / 2 + 0.9; u < x + w / 2 - 0.6; u += 1.5)
          if (budget > 0 && r() < share) {
            budget--;
            k.box(lit[(r() * r() * 4) | 0], u, y, z + 0.06, 0.55, 0.95, 0.1, { layer: "glow", gain: 0.6 + r() * 0.4 });
          }
    };
    // two ranks of houses: a low near one and a taller far one
    for (const [zc, lo, hi, share] of [[D * 0.27, 0.16, 0.34, 0.24], [-D * 0.22, 0.3, 0.52, 0.11]]) {
      let x = -L / 2;
      while (x < L / 2 - 2) {
        const w = Math.min(L / 2 - x, 4 + r() * 6), h = H * (lo + r() * (hi - lo)), d = D * (0.25 + r() * 0.15),
          c = walls[(r() * 4) | 0], rh = 0.8 + r() * 2.2, cx = x + w / 2;
        k.box(c, cx, h / 2, zc, w - 0.1, h, d);
        if (r() < 0.75) {
          k.wedge(roofs[(r() * 2) | 0], cx, h + rh / 2, zc, w - 0.1, rh, d + 0.3);
          if (r() < 0.6) k.box(c, cx + (r() - 0.5) * w * 0.6, h + rh * 0.8, zc, 0.6, rh * 0.9, 0.6);
        } else k.box("#8f9ab4", cx, h + 0.13, zc, w + 0.1, 0.26, d + 0.2);
        windows(cx, 0, w, h, zc + d / 2, share);
        x += w;
      }
    }
    // landmarks: church towers with spires and a couple of domes
    const tower = (x, h) => {
      const w = 3.2;
      k.box("#3a4057", x, h * 0.34, 0, w, h * 0.68, w);
      k.box("#8f9ab4", x, h * 0.685, 0, w + 0.5, 0.3, w + 0.5);
      k.box("#424860", x, h * 0.75, 0, w * 0.72, h * 0.13, w * 0.72);
      k.cone("#222a3c", x, h * 0.91, 0, w * 0.55, h * 0.2, { sides: 8 });
      k.ball("#c9a45c", x, h * 1.02, 0, 0.22, 0.22, 0.22, { sides: 6 });
      k.box("#c9a45c", x, h * 1.05, 0, 0.1, 1.0, 0.1);
      for (const u of [-0.55, 0.55]) k.box("#ffd595", x + u, h * 0.6, w / 2 + 0.06, 0.45, 1.4, 0.1, { layer: "glow" });
      k.ball("#ffe2ad", x, h * 0.75, w * 0.36 + 0.05, 0.65, 0.65, 0.08, { sides: 10, layer: "glow" });
      k.light(x, h * 0.3, w, "#ffb873", 40, 20);
    };
    const dome = (x, h) => {
      const R = 4;
      k.box("#353b52", x, h * 0.22, 0, R * 3, h * 0.44, R * 1.6);
      windows(x, 0, R * 3, h * 0.44, R * 0.8, 0.3);
      k.cyl("#40465e", x, h * 0.52, 0, R * 0.86, h * 0.2, { sides: 16 });
      for (let i = -3; i <= 3; i++) k.box("#ffc983", x + Math.sin(i * 0.36) * R * 0.87, h * 0.52, Math.cos(i * 0.36) * R * 0.87, 0.4, h * 0.11, 0.1, { layer: "glow", ry: (i * 0.36 * 180) / Math.PI });
      k.ball("#4a6170", x, h * 0.62, 0, R, h * 0.21, R, { sides: 16 });
      k.cyl("#8f9ab4", x, h * 0.625, 0, R * 1.04, 0.3, { sides: 16 });
      k.cyl("#ffd595", x, h * 0.86, 0, 0.6, 1.2, { sides: 8, layer: "glow" });
      k.cone("#222a3c", x, h * 0.93, 0, 0.9, h * 0.08, { sides: 8 });
      k.box("#c9a45c", x, h * 0.99, 0, 0.1, 1.2, 0.1);
    };
    const marks = Math.max(2, Math.round(L / 30));
    for (let i = 0; i < marks; i++) {
      const x = -L / 2 + ((i + 0.3 + r() * 0.4) * L) / marks, h = H * (0.72 + r() * 0.26);
      if (i % 3 === 1) dome(x, H * 0.9);
      else tower(x, h);
    }
  },
};

// ------------------------------------------------------------------ winding park path
const ParkPath = {
  size: [20, 3.8, 6],
  options: { length: 20, width: 3 },
  build(k, o) {
    const L = o.length, W = o.width, r = k.random(9), amp = Math.min(1.4, L * 0.07),
      zAt = (x) => Math.sin((x / L) * Math.PI * 2) * amp,
      n = Math.max(4, Math.round(L / 0.8)), step = L / n;
    k.walk(0, 0, L, W + amp * 2, 0.02);
    for (let i = 0; i < n; i++) {
      const x0 = -L / 2 + i * step, x1 = x0 + step, z0 = zAt(x0), z1 = zAt(x1), len = Math.hypot(step, z1 - z0),
        ry = (-Math.atan2(z1 - z0, step) * 180) / Math.PI, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2,
        nx = -(z1 - z0) / len, nz = step / len;
      k.box("#a9b4c6", cx, 0, cz, len + 0.04, 0.03 + (i % 2) * 0.001, W, { ry });
      for (const s of [-1, 1]) {
        const off = s * (W / 2 + 0.06), ex = cx + nx * off, ez = cz + nz * off;
        k.box("#6d6b68", ex, 0.07, ez, len - 0.03, 0.14, 0.12, { ry });
        k.box(SNOW, ex, 0.155, ez, len - 0.05, 0.035, 0.13, { ry });
        k.ball(r() < 0.5 ? SNOW : SNOW2, cx + nx * s * (W / 2 + 0.45), -0.02, cz + nz * s * (W / 2 + 0.45), 0.55, 0.12 + r() * 0.12, 0.4, { sides: 8 });
      }
    }
    // trodden footprints
    for (let x = -L / 2 + 0.3, i = 0; x < L / 2 - 0.3; x += 0.42, i++)
      k.box("#8c98ad", x, 0.019, zAt(x) + (i % 2 ? 0.11 : -0.11) + (r() - 0.5) * 0.05, 0.24, 0.006, 0.1);
    const lamps = Math.max(1, Math.round(L / 6.5));
    for (let i = 0; i < lamps; i++) {
      const x = -L / 2 + ((i + 0.5) * L) / lamps, s = i % 2 ? 1 : -1;
      lamp(k, x, 0, zAt(x) + s * (W / 2 + 0.4), 3.0, 0, 18);
      k.solid(x, zAt(x) + s * (W / 2 + 0.4), 0.2, 0.2);
    }
  },
};

// ------------------------------------------------------------------ moored riverboat
const Riverboat = {
  // origin at the ice line; place it at the river's level
  size: [17, 5.4, 4.4],
  options: {},
  build(k) {
    const r = k.random(21), B = 4, A = -6, F = 5.5;
    const slab = (c, y, h, beamW, x0, x1, bow, stern, layer) => {
      k.box(c, (x0 + x1) / 2, y, 0, x1 - x0, h, beamW, { layer });
      // triangular prisms in plan: the wedge's apex is turned to point fore or aft
      k.wedge(c, x1 + bow / 2, y, 0, h, bow, beamW, { rz: -90, layer });
      k.wedge(c, x0 - stern / 2, y, 0, h, stern, beamW, { rz: 90, layer });
    };
    slab("#5a2428", 0.2, 0.5, B - 0.3, A, F, 2.6, 1.0);
    slab("#1f2b3d", 0.75, 0.6, B, A, F, 3, 1.2, "satin");
    slab("#d9d2c2", 1.095, 0.09, B + 0.1, A, F, 3.1, 1.25);
    slab("#7a5a40", 1.17, 0.06, B - 0.2, A, F, 2.8, 1.1);
    // saloon with lit windows
    k.box("#d8cfbd", -1, 2.15, 0, 7.6, 1.9, 2.8);
    for (let x = -4.2; x <= 2.3; x += 0.92)
      for (const s of [-1, 1]) {
        k.box("#6a4630", x, 2.35, s * 1.41, 0.72, 0.92, 0.04);
        k.box("#ffc47c", x, 2.35, s * 1.44, 0.6, 0.8, 0.03, { layer: "glow", gain: 0.85 + r() * 0.15 });
        k.box("#6a4630", x, 2.35, s * 1.462, 0.04, 0.8, 0.012);
      }
    k.box("#8a3436", -1, 3.16, 0, 8, 0.14, 3.2);
    k.box(SNOW, -1, 3.29, 0, 7.9, 0.12, 3.05);
    // wheelhouse and funnel
    k.box("#d8cfbd", 1.4, 3.85, 0, 1.8, 1.05, 2);
    for (const s of [-1, 1]) k.box("#ffd595", 1.4, 3.98, s * 1.02, 1.4, 0.5, 0.03, { layer: "glow" });
    k.box("#ffd595", 2.32, 3.98, 0, 0.03, 0.5, 1.6, { layer: "glow" });
    k.box("#8a3436", 1.4, 4.45, 0, 2.1, 0.12, 2.3);
    k.box(SNOW, 1.4, 4.57, 0, 2, 0.12, 2.15);
    k.cyl("#1c222c", -2.4, 4.1, 0, 0.36, 1.7, { sides: 14 });
    k.cyl("#b8463a", -2.4, 4.45, 0, 0.375, 0.34, { sides: 14 });
    k.cyl(SNOW, -2.4, 4.99, 0, 0.3, 0.08, { sides: 14 });
    // deck railing
    for (const s of [-1, 1]) {
      const z = s * (B / 2 - 0.08);
      k.box("#e4ddcd", (A + F) / 2, 2.13, z, F - A, 0.06, 0.07);
      k.box(SNOW, (A + F) / 2, 2.178, z, F - A, 0.035, 0.06);
      k.rod("#e4ddcd", [A, 1.7, z], [F, 1.7, z], 0.018);
      for (let x = A; x <= F + 0.01; x += (F - A) / 12) k.box("#e4ddcd", x, 1.66, z, 0.05, 0.94, 0.05);
      k.rod("#e4ddcd", [F, 2.13, z], [F + 2.8, 2.13, 0], 0.035);
      k.rod("#e4ddcd", [A, 2.13, z], [A - 1.1, 2.13, 0], 0.035);
    }
    // masts and strings of bulbs
    const tips = [[A - 0.7, 3.4, 0], [-2.4, 5.0, 0], [1.4, 4.7, 0], [F + 2.4, 4.2, 0]];
    for (const [x, y] of [tips[0], tips[3]]) k.cyl("#3a2d24", x, (y + 1.1) / 2, 0, 0.05, y - 1.1, { sides: 8 });
    for (let s = 0; s < 3; s++) {
      const p = tips[s], q = tips[s + 1], m = 12;
      const at = (i) => [p[0] + ((q[0] - p[0]) * i) / m, p[1] + ((q[1] - p[1]) * i) / m - Math.sin((Math.PI * i) / m) * 0.45, 0];
      for (let i = 0; i < m; i++) {
        k.rod("#141820", at(i), at(i + 1), 0.008, { sides: 3 });
        const [x, y] = at(i + 0.5);
        k.box(["#ffcf86", "#ffb066", "#ffe0b0"][i % 3], x, y - 0.07, 0, 0.07, 0.1, 0.07, { layer: "glow" });
      }
    }
    // gangplank, mooring lines, snow banked round the hull
    k.box("#6b5038", -1, 1.0, 2.5, 0.9, 0.08, 1.7, { rx: 22 });
    for (const x of [A, F]) k.rod("#6d5a3f", [x, 1.25, 1.9], [x + 0.5, 0.05, 3.2], 0.03);
    for (let x = A - 0.6; x < F + 2; x += 1.1)
      for (const s of [-1, 1]) {
        const taper = x > F ? 1 - (x - F) / 3.2 : 1;
        k.ball(r() < 0.5 ? SNOW : SNOW2, x, -0.02, s * ((B / 2) * taper + 0.15), 0.85, 0.16 + r() * 0.16, 0.5, { sides: 8 });
      }
    for (const x of [-4, 0, 3.5]) k.light(x, 2.5, 2.0, "#ffb873", 12, 9);
    k.solid(0, 0, 14.5, B, -0.2, 3.2);
  },
};

export const river = {
  River, Embankment, Footbridge, Skyline,
  "Park path": ParkPath,
  Riverboat,
};
