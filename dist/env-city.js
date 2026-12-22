// City pieces: town houses, street surfaces, street furniture and vehicles. Meters, +Y up, front faces +z.
// Flat layers are stacked 5 mm apart (tops): asphalt .010, patches .015, lane paint .020, flecks .025, slush .030,
// manholes .025-.035 (kept clear of patches and flecks), zebra .040 and its slush .045, steam grate .045-.055.

const SNOW = "#dde5f0", SLUSH = "#8b919e", IRON = "#23272e", DARK = "#161a20", WOOD = "#7a5236";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Seeded stream with the first values burned (small seeds start out nearly linear).
function stream(k, seed) {
  const r = k.random(seed);
  r(); r(); r();
  return r;
}
const pick = (r, list) => list[Math.floor(r() * list.length) % list.length];
const glow = { layer: "glow" }, satin = { layer: "satin" }, glass = { layer: "glass" };

// ------------------------------------------------------------------ town house
const facades = {
  Stone: { wall: "#a39a8c", joint: "#827a6e", trim: "#c6bdac", plinth: "#6f6961" },
  Brick: { wall: "#80493a", joint: "#a5826f", trim: "#c3b59e", plinth: "#655a52" },
  Plaster: { wall: "#c4a578", joint: "#b09368", trim: "#ddd2bb", plinth: "#77695a" },
};
const FRAME = "#e3ded2", ROOF = "#3c4250";
const warm = ["#ffb45c", "#ffc978", "#ffd99a", "#ff9e4a", "#f2d0a0", "#e8c48c"];
const curtain = ["#8a4a3c", "#a8743f", "#6d5a70", "#b49a72", "#56707a"];

function building(k, o) {
  const w = clamp(o.width, 4, 40), d = clamp(o.depth, 4, 30),
    n = clamp(Math.round(o.floors), 1, 8), fh = clamp(o.floorHeight, 2.6, 5),
    H = n * fh, T = 0.26, front = d / 2, back = front - T,
    pal = facades[o.style] || facades.Stone, wall = o.color || pal.wall,
    shop = !!o.shop, snow = !!o.snow,
    R = stream(k, o.seed), L = stream(k, o.seed + 101);
  const bays = clamp(Math.round(w / 2.5), 2, 14), bw = (w - 0.5) / bays,
    ww = Math.min(1.2, bw * 0.55), wh = Math.min(2, fh * 0.56),
    centre = (i) => -w / 2 + 0.25 + bw * (i + 0.5),
    doorBay = Math.floor(R() * bays), shutters = o.style === "Plaster" && R() < 0.7,
    shutter = pick(R, ["#3f5f52", "#5b3a32", "#39506b"]), pediment = R() < 0.5;
  const lit = () => L() < o.lit;

  // body: set back behind the facade so windows are truly recessed
  const g = shop ? fh : 0, inset = shop ? 1.5 : T;
  k.box(wall, 0, g + (H - g) / 2, -T / 2, w, H - g, d - T);
  if (shop) k.box(wall, 0, fh / 2, -inset / 2, w, fh, d - inset);
  k.solid(0, 0, w, d, 0, H);

  // one window of the front; (x, y) is the middle of the sill
  function frontWindow(x, y, width, height, o2 = {}) {
    const z = back, on = lit(), cy = y + height / 2;
    if (on) {
      const c = pick(L, warm), gain = 0.42 + L() * 0.5, style = L();
      k.box(c, x, cy, z + 0.01, width, height, 0.02, { layer: "glow", gain });
      const cc = pick(L, curtain);
      if (style < 0.28) // curtains drawn to the sides
        for (const s of [-1, 1]) k.box(cc, x + s * (width / 2 - width * 0.14), cy, z + 0.03, width * 0.22, height - 0.02, 0.012, { layer: "glow", gain: 0.45 });
      else if (style < 0.45) k.box(cc, x, y + height * 0.78, z + 0.03, width - 0.04, height * 0.42, 0.012, { layer: "glow", gain: 0.55 });
      else if (style < 0.55) k.box(cc, x - width * 0.22, cy, z + 0.03, width * 0.5, height - 0.02, 0.012, { layer: "glow", gain: 0.5 });
      else if (style < 0.66) { // a plant on the inner sill
        const px = x + width * 0.22;
        k.box("#6a3f2c", px, y + 0.13, z + 0.03, 0.14, 0.12, 0.012);
        for (const [dx, dy, a] of [[0, 0.3, 0], [-0.07, 0.27, 35], [0.07, 0.27, -35], [-0.04, 0.37, 15], [0.05, 0.35, -18]])
          k.box("#3d4a2a", px + dx, y + dy, z + 0.032 + a * 0.0001, 0.05, 0.18, 0.006, { rz: a });
      }
    } else {
      k.box(pick(L, ["#1a2434", "#202c40", "#141c2a"]), x, cy, z + 0.01, width, height, 0.02, satin);
      if (L() < 0.35) k.box("#565c6c", x, y + height * 0.82, z + 0.03, width - 0.04, height * 0.34, 0.012);
    }
    // timber frame, mullion and transom
    const fz = z + 0.075;
    for (const s of [-1, 1]) k.box(FRAME, x + s * (width / 2 - 0.035), cy, fz, 0.07, height, 0.05);
    for (const s of [y + 0.035, y + height - 0.035]) k.box(FRAME, x, s, fz, width - 0.14, 0.07, 0.05);
    k.box(FRAME, x, cy, fz, 0.05, height - 0.14, 0.035);
    k.box(FRAME, x, y + height * 0.68, fz, width - 0.14, 0.045, 0.044);
    // stone sill and lintel
    k.box(pal.trim, x, y - 0.05, front - 0.07, width + 0.2, 0.1, 0.36);
    if (snow) k.box(SNOW, x, y + 0.028, front + 0.035, width + 0.14, 0.055, 0.15);
    k.box(pal.trim, x, y + height + 0.09, front + 0.015, width + 0.24, 0.18, 0.05);
    if (o2.hood) {
      if (pediment) k.wedge(pal.trim, x, y + height + 0.34, front + 0.06, 0.14, 0.3, width + 0.36, { ry: 90 });
      else k.box(pal.trim, x, y + height + 0.22, front + 0.07, width + 0.4, 0.08, 0.14);
      if (snow && !pediment) k.box(SNOW, x, y + height + 0.29, front + 0.07, width + 0.36, 0.06, 0.12);
    }
    if (o2.shutters)
      for (const s of [-1, 1]) {
        const sx = x + s * (width / 2 + 0.2);
        k.box(shutter, sx, cy, front + 0.03, 0.32, height, 0.05);
        for (let j = 1; j < 8; j++) k.box(DARK, sx, y + (height * j) / 8, front + 0.058, 0.24, 0.025, 0.012);
      }
  }

  // front skin: piers beside each column of openings, then the wall between them floor by floor
  const openings = Array.from({ length: bays }, (_, i) => {
    const list = [];
    for (let f = shop ? 1 : 0; f < n; f++) {
      const door = f === 0 && i === doorBay;
      list.push({ f, door, w: door ? Math.min(1.35, bw - 0.4) : ww, y: door ? 0 : f * fh + (f ? 0.85 : 1.05), h: door ? Math.min(2.75, fh - 0.45) : f ? wh : Math.min(wh, fh - 1.45) });
    }
    return list;
  });
  const skin = (x, y0, y1, width) => y1 - y0 > 0.001 && width > 0.001 && k.box(wall, x, (y0 + y1) / 2, front - T / 2, width, y1 - y0, T);
  const bottom = shop ? fh : 0, big = bays * n > 20, course = 0.3 * Math.max(1, (bays * n) / 12); // big fronts get less fine detail
  for (let i = 0; i <= bays; i++) {
    const edge = -w / 2 + 0.25 + bw * i;
    const a = i === 0 ? -w / 2 : centre(i - 1) + ww / 2, b = i === bays ? w / 2 : centre(i) - ww / 2;
    skin((a + b) / 2, bottom, H, b - a);
    // surface texture on the piers: rustication, brick courses or a plaster patch
    if (o.style === "Brick")
      for (let y = bottom + 0.3; y < H - 0.3; y += course) k.box(pal.joint, (a + b) / 2, y, front + 0.002, b - a - 0.01, 0.014, 0.008);
    else if (o.style !== "Plaster")
      for (let y = bottom + 0.42; y < (shop ? fh * 2 : fh) - 0.2; y += 0.42) k.box(pal.joint, (a + b) / 2, y, front + 0.002, b - a - 0.01, 0.028, 0.01);
    else if (R() < 0.6) k.box(pal.joint, clamp(edge, a + 0.2, b - 0.2), bottom + 0.8 + R() * (H - bottom - 1.6), front + 0.003, 0.3, 0.5 + R() * 0.5, 0.006);
  }
  openings.forEach((list, i) => {
    const x = centre(i);
    let y = bottom;
    for (const q of list) {
      // the door is wider than the windows: trim the pier faces back with jambs instead
      skin(x, y, q.y, ww);
      if (q.door) {
        const extra = (q.w - ww) / 2, z = back;
        k.box(pal.trim, x, q.h / 2 + 0.02, z + 0.03, q.w + 0.04, q.h, 0.06);
        const leaf = pick(R, ["#4a2e22", "#27433a", "#243650", "#5a2a26"]);
        for (const s of [-1, 1]) {
          k.box(leaf, x + s * q.w * 0.23, (q.h - 0.55) / 2, z + 0.08, q.w * 0.44, q.h - 0.55, 0.05);
          for (const py of [0.55, 1.55]) k.box(leaf, x + s * q.w * 0.23, py, z + 0.11, q.w * 0.3, 0.7, 0.02, { gain: 1.35 });
          k.ball("#c9a24a", x + s * 0.09, 1.05, z + 0.15, 0.04, 0.04, 0.04, satin);
        }
        k.box("#ffc47a", x, q.h - 0.27, z + 0.08, q.w - 0.12, 0.38, 0.03, { layer: "glow", gain: 0.6 });
        for (const s of [-1, 0, 1]) k.box(FRAME, x + s * q.w * 0.22, q.h - 0.27, z + 0.11, 0.04, 0.38, 0.02);
        // surround proud of the wall, step and canopy slab
        for (const s of [-1, 1]) k.box(pal.trim, x + s * (q.w / 2 + 0.1), q.h / 2, front + 0.03 - (extra > 0 ? 0 : 0.01), 0.2, q.h, 0.1);
        k.box(pal.trim, x, q.h + 0.13, front + 0.09, q.w + 0.55, 0.22, 0.24);
        if (snow) k.box(SNOW, x, q.h + 0.29, front + 0.09, q.w + 0.5, 0.1, 0.22);
        k.box(pal.plinth, x, 0.07, front + 0.16, q.w + 0.4, 0.14, 0.34);
      } else frontWindow(x, q.y, q.w, q.h, { hood: q.f === 1, shutters: shutters && q.f > 0 && bw > ww + 0.85 });
      y = q.y + q.h;
    }
    skin(x, y, H, ww);
  });
  // plinth, broken at the door
  if (!shop) {
    const dx = centre(doorBay), half = Math.min(1.35, bw - 0.4) / 2 + 0.2;
    for (const [a, b] of [[-w / 2, dx - half], [dx + half, w / 2]]) k.box(pal.plinth, (a + b) / 2, 0.3, front + 0.02, b - a, 0.6, 0.08);
  }

  if (shop) shopfront();
  function shopfront() {
    const z = front - inset, top = fh - 0.45, doorX = (doorBay - (bays - 1) / 2) * Math.min(bw, (w - 3) / bays), dw = 1.15,
      frame = pick(R, ["#2c4038", "#3d2622", "#25303f"]);
    // lit room: floor, back wall, ceiling lamps, shelves and displays
    k.box("#6b4a30", 0, 0.02, z + inset / 2, w - 0.5, 0.04, inset);
    k.box("#d89a58", 0, top / 2, z + 0.015, w - 0.6, top, 0.02, { layer: "glow", gain: 0.55 });
    for (let x = -w / 2 + 0.9; x < w / 2 - 0.8; x += 1.5) {
      k.box("#ffe2b0", x, top - 0.03, z + 0.7, 0.45, 0.04, 0.3, glow);
      for (const y of [0.95, 1.6, 2.2]) {
        k.box("#4d321f", x, y, z + 0.17, 1.1, 0.05, 0.3);
        for (let j = -2; j <= 2; j += w > 11 ? 2 : 1) {
          const h = 0.16 + R() * 0.26;
          k.box(pick(R, ["#7a3b30", "#b8884a", "#3f5c58", "#c9b48c", "#5a4668"]), x + j * 0.2, y + 0.025 + h / 2, z + 0.2, 0.1 + R() * 0.06, h, 0.14);
        }
      }
    }
    // window display tables
    for (const s of [-1, 1]) {
      const x = s * (w / 4 + 0.3);
      if (Math.abs(x - doorX) < dw) continue;
      k.box("#5a3a26", x, 0.45, front - 0.6, 1.3, 0.1, 0.6);
      for (const l of [-0.55, 0.55]) k.box("#3c261a", x + l, 0.2, front - 0.6, 0.08, 0.4, 0.45);
      for (let j = -2; j <= 2; j++) k.ball(pick(R, ["#c4763a", "#d8b060", "#8c4434", "#e0cda0"]), x + j * 0.25, 0.58, front - 0.55 + (j % 2) * 0.08, 0.1, 0.09);
    }
    // end piers, fascia and stall riser
    for (const s of [-1, 1]) k.box(wall, s * (w / 2 - 0.2), top / 2, front - inset / 2, 0.4, top, inset);
    k.box(wall, 0, (top + fh) / 2, front - inset / 2, w, fh - top, inset);
    k.box(frame, 0, top + 0.21, front + 0.04, w - 0.3, 0.38, 0.08);
    k.box(pal.trim, 0, top + 0.43, front + 0.09, w - 0.2, 0.08, 0.18);
    const fz = front - 0.12, x0 = -w / 2 + 0.4, x1 = w / 2 - 0.4;
    for (const [a, b] of [[x0, doorX - dw / 2], [doorX + dw / 2, x1]]) {
      const len = b - a;
      if (len < 0.2) continue;
      k.box(frame, (a + b) / 2, 0.24, fz, len, 0.48, 0.14);
      k.box("#bcd6e4", (a + b) / 2, (0.48 + top) / 2, fz, len, top - 0.48, 0.012, glass);
      const panes = Math.max(1, Math.round(len / 1.5));
      for (let j = 0; j <= panes; j++) k.box(frame, a + (len * j) / panes + (j === 0 ? 0.03 : j === panes ? -0.03 : 0), (0.48 + top) / 2, fz, 0.06, top - 0.48, 0.09);
      k.box(frame, (a + b) / 2, top - 0.55, fz, len - 0.12, 0.05, 0.07);
      k.box(frame, (a + b) / 2, top - 0.035, fz, len - 0.12, 0.07, 0.11);
    }
    // glazed door
    for (const s of [-1, 1]) k.box(frame, doorX + s * (dw / 2 - 0.06), top / 2, fz - 0.05, 0.12, top, 0.09);
    k.box(frame, doorX, 0.22, fz - 0.05, dw - 0.24, 0.44, 0.07);
    for (const y of [2.3, top - 0.05]) k.box(frame, doorX, y, fz - 0.05, dw - 0.24, 0.1, 0.075);
    k.box("#bcd6e4", doorX, top / 2 + 0.2, fz - 0.05, dw - 0.24, top - 0.45, 0.012, glass);
    k.box("#d0ab55", doorX + dw * 0.28, 1.05, fz + 0.03, 0.05, 0.4, 0.05, satin);
    // striped awning with a scalloped valance
    const aw = w - 0.7, stripes = Math.round(aw / 0.45), sw = aw / stripes, cloth = pick(R, ["#8c3530", "#2f5a4a", "#2d476b"]),
      y = top - 0.18, a = 22, reach = 1.15, c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180);
    for (let i = 0; i < stripes; i++) {
      const x = -aw / 2 + sw * (i + 0.5), col = i % 2 ? "#d9cdb4" : cloth;
      k.box(col, x, y - (s * reach) / 2, front + 0.06 + (c * reach) / 2, sw, 0.035, reach, { rx: a });
      k.box(col, x, y - s * reach - 0.1, front + 0.075 + c * reach, sw - 0.02, 0.18, 0.02);
    }
    for (const x of [-aw / 2 + 0.03, aw / 2 - 0.03]) k.rod(IRON, [x, y - 0.75, front], [x, y - s * reach - 0.03, front + c * reach], 0.018);
    if (snow) k.box(SNOW, 0, y - (s * reach) / 2 + 0.05, front + 0.03 + (c * reach) / 2, aw - 0.1, 0.06, reach * 0.72, { rx: a });
    k.light(0, top - 0.35, front - 0.55, "#ffbd76", 26, 11);
  }

  // string courses between floors and a moulded cornice with dentils
  for (let f = 1; f < n; f++) {
    const y = f * fh;
    k.box(pal.trim, 0, y, front + 0.05, w + 0.1, 0.14, 0.12);
    for (const s of [-1, 1]) k.box(pal.trim, s * (w / 2 + 0.02), y, -0.05, 0.05, 0.13, d - 0.1);
    if (snow) k.box(SNOW, 0, y + 0.095, front + 0.06, w + 0.06, 0.05, 0.09);
  }
  k.box(pal.trim, 0, H - 0.2, front + 0.05, w + 0.14, 0.16, 0.14);
  for (let x = -w / 2 + 0.15; x < w / 2 - 0.1; x += 0.35) k.box(pal.trim, x, H - 0.065, front + 0.08, 0.14, 0.11, 0.18);
  k.box(pal.trim, 0, H + 0.06, 0, w + 0.4, 0.14, d + 0.5);
  if (snow) k.box(SNOW, 0, H + 0.16, front + 0.18, w + 0.34, 0.07, 0.14);

  // simple windows on the sides and back
  function flat(axis, sign, u, y, width, height, plain) {
    const on = lit(), c = on ? pick(L, warm) : "#1c2738", gain = on ? 0.35 + L() * 0.4 : 1;
    const at = (col, du, dy, out, a, b, t, o3) =>
      axis === "x" ? k.box(col, sign * (w / 2 + out), y + dy, u + du, t, b, a, o3) : k.box(col, u + du, y + dy, -d / 2 - out, a, b, t, o3);
    at(pal.trim, 0, height / 2, 0.012, width + 0.18, height + 0.18, 0.024);
    at(c, 0, height / 2, 0.03, width, height, 0.02, { layer: on ? "glow" : "satin", gain });
    if (plain) return; // the back of a big block: frame and pane only
    at(FRAME, 0, height / 2, 0.045, 0.05, height, 0.02);
    at(FRAME, 0, height * 0.66, 0.047, width, 0.05, 0.02);
    at(pal.trim, 0, -0.1, 0.06, width + 0.22, 0.09, 0.14);
    if (snow) at(SNOW, 0, -0.03, 0.07, width + 0.18, 0.05, 0.11);
  }
  const sides = clamp(Math.round(d / 3.2), 1, 6), sw = (d - 1) / sides;
  for (let f = 0; f < n; f++) {
    const y = f * fh + (f ? 0.9 : 1.1), h = Math.min(wh, fh - 1.45) - 0.05;
    for (const s of [-1, 1]) for (let i = 0; i < sides; i++) flat("x", s, -d / 2 + 0.4 + sw * (i + 0.5), y, Math.min(1, ww), h);
    for (let i = 0; i < bays; i++) flat("z", -1, centre(i), y, Math.min(1.05, ww), h, big);
  }

  // roof: attic gables in wall colour, two slopes with overhang, snow on top
  const base = H + 0.13, rh = clamp(d * 0.3, 1.6, 3.6), half = d / 2 + 0.05, ang = Math.atan2(rh, half),
    deg = (ang * 180) / Math.PI, len = Math.hypot(half, rh), cs = Math.cos(ang), sn = Math.sin(ang);
  k.wedge(wall, 0, base + rh / 2, 0, w, rh, half * 2);
  for (const s of [-1, 1]) {
    const slab = (col, from, to, lift, thick, width) => {
      const m = (from + to) / 2; // distance down the slope from the ridge
      k.box(col, 0, base + rh - m * sn + lift * cs, s * (m * cs + lift * sn), width, thick, to - from, { rx: s * deg });
    };
    slab(ROOF, 0, len + 0.32, 0.07, 0.12, w + 0.3);
    for (let m = 0.5; m < len; m += 0.45) slab("#2f3440", m, m + 0.04, 0.136, 0.012, w + 0.26);
    if (snow) slab(SNOW, 0.02, len + 0.12, 0.175, 0.07, w + 0.16);
    k.rod("#59606c", [-w / 2 - 0.15, base - 0.14, s * (d / 2 + 0.34)], [w / 2 + 0.15, base - 0.14, s * (d / 2 + 0.34)], 0.07, satin);
  }
  k.rod(snow ? SNOW : "#2f3440", [-w / 2 - 0.1, base + rh + 0.17, 0], [w / 2 + 0.1, base + rh + 0.17, 0], 0.1);
  // dormers on the front slope
  const dn = Math.max(1, Math.min(bays - 1, Math.round(w / 4)));
  for (let i = 0; i < dn; i++) {
    const x = ((i + 0.5) / dn - 0.5) * (w - 1.4), zf = half * 0.7, y0 = base + rh * 0.3 - 0.1,
      dh = Math.min(1.25, rh * 0.62), zb = half * Math.max(0, 1 - (rh * 0.3 + dh + 0.2) / rh), deep = zf - zb, zc = zb + deep / 2;
    k.box(wall, x, y0 + dh / 2, zc, 1.25, dh, deep);
    k.wedge(ROOF, x, y0 + dh + 0.26, zc, deep + 0.2, 0.52, 1.56, { ry: 90 });
    if (snow) k.wedge(SNOW, x, y0 + dh + 0.34, zc - 0.03, deep + 0.18, 0.5, 1.5, { ry: 90 });
    const on = lit();
    k.box(on ? pick(L, warm) : "#1c2738", x, y0 + dh * 0.55, zf + 0.01, 0.74, dh * 0.66, 0.02, { layer: on ? "glow" : "satin", gain: on ? 0.7 : 1 });
    for (const s of [-1, 0, 1]) k.box(FRAME, x + s * 0.385, y0 + dh * 0.55, zf + 0.03, s ? 0.08 : 0.045, dh * 0.66, 0.04);
    for (const s of [-1, 1]) k.box(FRAME, x, y0 + dh * (0.55 + s * 0.35), zf + 0.035, 0.85, 0.06, 0.05);
    if (snow) k.box(SNOW, x, y0 + dh * 0.19, zf + 0.09, 0.92, 0.09, 0.13);
  }
  // chimneys
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.7 - R() * w * 0.12), z = -0.5 - R() * d * 0.1, top = base + rh + 0.55 + R() * 0.45;
    k.box("#6d4338", x, (base + top) / 2, z, 0.8, top - base, 0.55);
    k.box(pal.trim, x, top + 0.05, z, 0.94, 0.12, 0.69);
    if (snow) k.box(SNOW, x, top + 0.14, z, 0.86, 0.08, 0.61);
    for (const p of [-0.2, 0.2]) k.cyl("#8a4a35", x + p, top + 0.3, z, 0.09, 0.4, { sides: 8 });
  }
  // gutter drop and drainpipe on the right front corner
  const px = w / 2 - 0.13, pz = front + 0.14;
  k.rod("#59606c", [px, H + 0.02, d / 2 + 0.34], [px, H - 0.5, pz], 0.055, satin);
  k.rod("#59606c", [px, H - 0.5, pz], [px, 0.35, pz], 0.055, satin);
  k.rod("#59606c", [px, 0.35, pz], [px, 0.12, pz + 0.2], 0.055, satin);
  for (let y = 1; y < H - 0.6; y += 1.7) k.box(IRON, px, y, pz - 0.04, 0.16, 0.05, 0.1);
}

// ------------------------------------------------------------------ street surfaces
function blob(k, col, x, top, z, rx, rz, sides = 9) {
  k.cyl(col, x, top - 0.01, z, rx, 0.02, { r2: rz, sides });
}
function road(k, o) {
  k.walk(0, 0, o.length, o.width, 0.01);
  const L = o.length, W = o.width, lanes = clamp(Math.round(o.lanes), 1, 8), R = stream(k, 7);
  k.box("#30343d", 0, -0.045, 0, L, 0.11, W);
  const holes = [];
  for (let x = -L / 2 + 4; x < L / 2 - 2; x += 11) holes.push([x, (lanes > 1 ? -W / 4 : 0) + (R() - 0.5) * 0.4]);
  // loose spots that stay off the manholes
  const scatter = (count, col, top, rx, rz, edge) => {
    for (let i = 0; i < count; i++) {
      const x = (R() - 0.5) * (L - 3), z = (R() - 0.5) * (W - edge), a = rx[0] + R() * rx[1], b = rz[0] + R() * rz[1];
      if (!holes.some(([hx, hz]) => Math.abs(hx - x) < a + 0.4 && Math.abs(hz - z) < b + 0.4)) blob(k, col, x, top, z, a, b, 6);
    }
  };
  scatter(Math.round(L * 0.8), "#363b45", 0.015, [0.3, 0.8], [0.15, 0.3], 1.4);
  const marks = "#b9bcc0";
  for (let i = 1; i < lanes; i++) {
    const z = -W / 2 + (W * i) / lanes;
    for (let x = -L / 2 + 1; x < L / 2 - 1; x += 4) k.box(marks, x + 0.6, 0.016, z, 2, 0.008, 0.13);
  }
  for (const s of [-1, 1]) k.box(marks, 0, 0.016, s * (W / 2 - 0.45), L, 0.008, 0.1);
  if (o.snow) {
    for (const s of [-1, 1]) {
      // banked gutter snow with a ragged slush edge
      for (let x = -L / 2 + 0.7; x < L / 2 - 0.7; x += 0.95) {
        blob(k, SLUSH, x + R() * 0.3, 0.03, s * (W / 2 - 0.38 - R() * 0.08), 0.68, 0.2 + R() * 0.22, 8);
        k.ball("#c4ccd8", x, 0.01, s * (W / 2 - 0.16), 0.7, 0.045 + R() * 0.05, 0.15, { sides: 6 });
      }
    }
    // churned slush over the lane paint
    for (let l = 1; l < lanes; l++) {
      const z = -W / 2 + (W * l) / lanes;
      for (let x = -L / 2 + 0.6; x < L / 2 - 0.6; x += 0.7 + R()) blob(k, SLUSH, x, 0.03, z + (R() - 0.5) * 0.3, 0.14 + R() * 0.4, 0.05 + R() * 0.11, 6);
    }
    scatter(Math.round(L), "#6d7482", 0.025, [0.06, 0.22], [0.025, 0.06], 1.2);
  }
  for (const [x, z] of holes) {
    k.cyl("#1c1f25", x, 0.015, z, 0.36, 0.02, { sides: 18 });
    k.cyl("#454a54", x, 0.02, z, 0.31, 0.02, { sides: 18, layer: "satin" });
    for (let j = -2; j <= 2; j++) k.box("#262a31", x + j * 0.11, 0.033, z, 0.04, 0.004, 0.48 - Math.abs(j) * 0.08);
  }
}
function pavement(k, o) {
  const L = o.length, W = o.width, h = Math.max(0, o.curb), R = stream(k, 11), kw = Math.min(0.2, W / 3);
  k.box("#4d5159", 0, (h - 0.06) / 2 - 0.01, -kw / 2, L, h + 0.04, W - kw);
  const nz = Math.max(1, Math.round((W - kw) / 0.8)), dz = (W - kw) / nz, nx = Math.round(L / 0.9), dx = L / nx;
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++)
      k.box(pick(R, ["#80848c", "#777b83", "#888b92"]), -L / 2 + dx * (i + 0.5) + (j % 2) * 0.012, h - 0.015, -W / 2 + dz * (j + 0.5), dx - 0.025, 0.03, dz - 0.02);
  for (let x = -L / 2; x < L / 2 - 0.05; x += 1) {
    const l = Math.min(1, L / 2 - x);
    k.box("#9a9da3", x + l / 2, h / 2 - 0.025, W / 2 - kw / 2, l - 0.012, h + 0.05, kw);
  }
  if (o.snow) {
    for (let x = -L / 2 + 0.75; x < L / 2 - 0.7; x += 1.05) {
      // drifts along the wall side and the curb, a trodden path between
      k.ball(SNOW, x + R() * 0.3, h - 0.02, -W / 2 + 0.4, 0.8, 0.06 + R() * 0.07, 0.34 + R() * 0.12, { sides: 6 });
      blob(k, SNOW, x, h + 0.012, -W / 2 + 0.75 + R() * 0.3, 0.75, 0.25 + R() * 0.25, 8);
      blob(k, SNOW, x + 0.2, h + 0.012, W / 2 - 0.5 - R() * 0.15, 0.7, 0.14 + R() * 0.2, 8);
      k.ball(SNOW, x, h, W / 2 - 0.12, 0.72, 0.025 + R() * 0.03, 0.1, { sides: 6 });
    }
    for (let i = 0; i < L * 1.6; i++) blob(k, "#b4bdcc", (R() - 0.5) * (L - 0.6), h + 0.006, (R() - 0.5) * (W - 0.8), 0.05 + R() * 0.2, 0.03 + R() * 0.11, 5);
  }
  k.walk(0, 0, L, W, h);
}
function crosswalk(k, o) {
  const n = Math.max(1, Math.floor((o.length - 0.5) / 1) + 1), R = stream(k, 5);
  for (let i = 0; i < n; i++) {
    const z = (i - (n - 1) / 2) * 1;
    k.box("#c9ccd0", 0, 0.035, z, o.width, 0.01, 0.5);
    for (let j = 0; j < 5; j++) blob(k, pick(R, ["#8b919e", "#777d8a"]), (R() - 0.5) * (o.width - 0.6), 0.045, z + (R() - 0.5) * 0.35, 0.05 + R() * 0.22, 0.03 + R() * 0.07, 7);
  }
}

// ------------------------------------------------------------------ street furniture
// Red standing and green walking figures, drawn on the face of a signal head at (y, z).
function figure(k, walking, on, y, z) {
  const c = walking ? (on ? "#38f08a" : "#14382a") : on ? "#ff4238" : "#40181a", o = { layer: on ? "glow" : "satin" };
  const bar = (a, b, r = 0.017) => k.rod(c, [a[0], y + a[1], z], [b[0], y + b[1], z], r, o);
  k.ball(c, walking ? 0.012 : 0, y + 0.098, z, 0.026, 0.026, 0.012, o);
  if (walking) {
    bar([0.01, 0.062], [-0.012, -0.015], 0.022);
    bar([-0.012, -0.015], [0.045, -0.06]); bar([0.045, -0.06], [0.055, -0.115]);
    bar([-0.012, -0.015], [-0.035, -0.07]); bar([-0.035, -0.07], [-0.07, -0.11]);
    bar([0.008, 0.055], [0.055, 0.005], 0.013); bar([0.008, 0.055], [-0.05, 0.02], 0.013);
  } else {
    bar([0, 0.062], [0, -0.02], 0.03);
    for (const s of [-1, 1]) {
      bar([s * 0.018, -0.02], [s * 0.022, -0.115]);
      bar([s * 0.05, 0.06], [s * 0.056, -0.02], 0.012);
    }
  }
}
function signal(k, o) {
  k.cyl("#2b3038", 0, 0.06, 0, 0.13, 0.12, { sides: 10 });
  k.cyl("#4a515c", 0, 1.45, 0, 0.055, 2.9, { sides: 10, layer: "satin" });
  k.box("#1d2128", 0, 2.7, 0.07, 0.34, 0.68, 0.18);
  for (const [y, walking] of [[2.85, false], [2.55, true]]) {
    const on = walking === !!o.go;
    k.box("#07090c", 0, y, 0.163, 0.28, 0.28, 0.01);
    figure(k, walking, on, y, 0.18);
    k.box("#1d2128", 0, y + 0.15, 0.21, 0.31, 0.02, 0.1);
    for (const s of [-1, 1]) k.box("#1d2128", s * 0.15, y + 0.07, 0.2, 0.014, 0.15, 0.08);
  }
  k.box(SNOW, 0, 3.07, 0.07, 0.33, 0.06, 0.2);
  // push-button box at hand height
  k.box("#d5a62c", 0, 1.1, 0.09, 0.16, 0.26, 0.09);
  k.cyl("#2b3038", 0, 1.06, 0.14, 0.038, 0.02, { rx: 90, layer: "satin" });
  k.cyl("#c9ced6", 0, 1.06, 0.152, 0.022, 0.012, { rx: 90, layer: "satin" });
  k.box(o.go ? "#38f08a" : "#ff8a30", 0, 1.17, 0.137, 0.08, 0.025, 0.006, glow);
  k.light(0, o.go ? 2.55 : 2.85, 0.45, o.go ? "#4dffa0" : "#ff5040", 5, 6);
  k.solid(0, 0, 0.2, 0.2, 0, 3);
}
function lamp(k, o) {
  const h = clamp(o.height, 2.4, 10), iron = "#28303a";
  k.solid(0, 0, 0.3, 0.3, 0, h);
  if (o.style === "Modern") {
    k.cyl("#565e69", 0, h / 2, 0, 0.075, h, { sides: 10, layer: "satin" });
    k.cyl(iron, 0, 0.2, 0, 0.11, 0.4, { sides: 10 });
    k.rod("#565e69", [0, h - 0.05, 0], [0, h + 0.08, 0.55], 0.045, satin);
    k.box("#565e69", 0, h + 0.09, 0.72, 0.3, 0.09, 0.5, satin);
    k.box("#ffe6bd", 0, h + 0.035, 0.73, 0.24, 0.02, 0.4, glow);
    k.box(SNOW, 0, h + 0.155, 0.72, 0.27, 0.05, 0.46);
    k.light(0, h - 0.15, 0.73, "#ffd9a8", 38, 16);
    return;
  }
  // fluted cast-iron post
  k.cyl(iron, 0, 0.1, 0, 0.2, 0.2, { sides: 8 });
  k.cyl(iron, 0, 0.45, 0, 0.13, 0.5, { sides: 8 });
  k.cyl(iron, 0, 0.73, 0, 0.16, 0.07, { sides: 8 });
  k.cyl(iron, 0, (h - 0.3) / 2 + 0.35, 0, 0.062, h - 1.0, { sides: 8 });
  for (const y of [1.6, h - 0.62]) k.cyl(iron, 0, y, 0, 0.1, 0.06, { sides: 8 });
  k.rod(iron, [-0.3, h - 0.55, 0], [0.3, h - 0.55, 0], 0.02);
  if (o.style === "Lantern") {
    const y = h - 0.08;
    k.cyl(iron, 0, h - 0.35, 0, 0.1, 0.08, { sides: 8 });
    k.cyl("#ffc574", 0, y, 0, 0.14, 0.42, { sides: 6, layer: "glow", gain: 0.9 });
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3, x = Math.sin(a), z = Math.cos(a);
      k.rod(iron, [x * 0.12, h - 0.32, z * 0.12], [x * 0.21, h + 0.17, z * 0.21], 0.016);
    }
    k.cyl(iron, 0, h - 0.3, 0, 0.16, 0.04, { sides: 6 });
    k.cyl(iron, 0, h + 0.17, 0, 0.25, 0.04, { sides: 6 });
    k.cone(iron, 0, h + 0.31, 0, 0.27, 0.24, { sides: 6 });
    k.cone(SNOW, 0, h + 0.385, 0, 0.19, 0.17, { sides: 6 });
    k.ball(iron, 0, h + 0.49, 0, 0.04);
    k.light(0, h - 0.05, 0, "#ffc27a", 38, 16);
  } else {
    k.cyl(iron, 0, h - 0.3, 0, 0.14, 0.09, { sides: 10 });
    k.ball("#ffd9a0", 0, h, 0, 0.26, 0.27, 0.26, { layer: "glow", sides: 14 });
    k.cyl(iron, 0, h + 0.26, 0, 0.13, 0.06, { sides: 10 });
    k.ball(SNOW, 0, h + 0.3, 0, 0.15, 0.07, 0.15);
    k.light(0, h, 0, "#ffc98a", 38, 16);
  }
}
function shelter(k, o) {
  const w = clamp(o.width, 2.4, 8), d = 1.6, iron = "#343c47", z = -d / 2;
  for (const x of [-w / 2 + 0.05, -w / 6, w / 6, w / 2 - 0.05]) k.box(iron, x, 1.28, z, 0.08, 2.56, 0.08, satin);
  for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) k.box(iron, x, 1.28, d / 2 - 0.25, 0.08, 2.56, 0.08, satin);
  k.box("#a9cde0", 0, 1.3, z, w - 0.2, 2.0, 0.012, glass);
  for (const y of [0.3, 2.3]) k.box(iron, 0, y, z, w - 0.16, 0.05, 0.05);
  // left glass end
  k.box("#a9cde0", -w / 2 + 0.05, 1.3, -0.13, 0.012, 2.0, 1.18, glass);
  for (const y of [0.3, 2.3]) k.box(iron, -w / 2 + 0.05, y, -0.13, 0.05, 0.05, 1.22);
  // roof with fascia, ceiling light and snow
  k.box(iron, 0, 2.62, 0, w + 0.3, 0.12, d + 0.3, satin);
  k.box(SNOW, 0, 2.73, -0.02, w + 0.2, 0.1, d + 0.18);
  for (let x = -w / 2 + 0.4; x < w / 2; x += 0.7) k.ball(SNOW, x, 2.772, -0.1, 0.45, 0.045, 0.62, { sides: 8 });
  k.box("#eef4ff", 0, 2.545, -0.1, w * 0.6, 0.025, 0.14, glow);
  // advertising case at the right end: abstract poster, lit from within
  const ax = w / 2 - 0.05;
  k.box(iron, ax, 1.3, -0.13, 0.14, 1.9, 1.16, satin);
  for (const s of [-1, 1]) {
    const x = ax + s * 0.074;
    k.box("#cfe2f2", x, 1.3, -0.13, 0.008, 1.72, 1.0, { layer: "glow", gain: 0.8 });
    k.box("#3d6f9c", x + s * 0.008, 0.82, -0.13, 0.006, 0.7, 1.0, glow);
    k.cyl("#e9a05a", x + s * 0.01, 1.6, -0.2, 0.3, 0.008, { rz: 90, sides: 20, layer: "glow" });
    k.box("#24405c", x + s * 0.016, 0.62, 0.02, 0.006, 0.34, 0.5, glow);
  }
  // timetable: ruled sheet, no text
  k.box(iron, w / 3, 1.5, z + 0.05, 0.6, 0.82, 0.04);
  k.box("#e4e6e2", w / 3, 1.5, z + 0.075, 0.52, 0.74, 0.012);
  k.box("#2d5f8a", w / 3, 1.82, z + 0.085, 0.48, 0.07, 0.006);
  for (let y = 1.2; y < 1.74; y += 0.065) for (const c of [-0.15, 0.03, 0.17]) k.box("#666d78", w / 3 + c, y, z + 0.084, c < 0 ? 0.15 : 0.08, 0.016, 0.006);
  // bench
  const bw = w * 0.6, bx = -w * 0.12;
  for (let i = 0; i < 3; i++) k.box(WOOD, bx, 0.47, z + 0.2 + i * 0.13, bw, 0.04, 0.11);
  for (const s of [-1, 1]) k.box(iron, bx + s * (bw / 2 - 0.15), 0.23, z + 0.33, 0.06, 0.45, 0.34);
  k.light(0, 2.3, 0, "#dce9ff", 8, 7);
  k.solid(0, z, w, 0.1, 0, 2.6);
  k.solid(-w / 2 + 0.05, -0.13, 0.1, 1.2, 0, 2.6);
  k.solid(ax, -0.13, 0.16, 1.16, 0, 2.6);
  k.solid(bx, z + 0.33, bw, 0.42, 0, 0.5);
}
function kiosk(k, o) {
  const body = o.color || "#2f4a44", w = 2.2, d = 1.8;
  k.box(body, 0, 0.5, 0, w, 1.0, d);
  k.box("#1e2a28", 0, 0.08, 0, w + 0.04, 0.16, d + 0.04);
  k.box(body, 0, 1.7, -d / 2 + 0.05, w, 1.4, 0.1);
  for (const s of [-1, 1]) {
    k.box(body, s * (w / 2 - 0.05), 1.7, 0, 0.1, 1.4, d - 0.2);
    k.box(body, s * (w / 2 - 0.06), 1.7, d / 2 - 0.05, 0.12, 1.4, 0.1);
  }
  k.box(body, 0, 2.55, 0, w, 0.3, d);
  k.box("#e2a866", 0, 1.7, -d / 2 + 0.11, w - 0.2, 1.4, 0.02, { layer: "glow", gain: 0.55 });
  const R = stream(k, 3);
  for (const y of [1.25, 1.65, 2.05]) {
    k.box("#5a3b25", 0, y, -d / 2 + 0.24, w - 0.24, 0.035, 0.24);
    for (let x = -0.85; x < 0.9; x += 0.17) {
      const h = 0.12 + R() * 0.2;
      k.box(pick(R, ["#8c3f34", "#d0a04c", "#3f6a72", "#d8cbaa", "#66507a"]), x, y + 0.018 + h / 2, -d / 2 + 0.26, 0.11, h, 0.1);
    }
  }
  k.box("#8a6a48", 0, 1.03, d / 2 + 0.06, w - 0.1, 0.06, 0.34);
  for (let x = -0.75; x < 0.8; x += 0.3) k.box(pick(R, ["#cfc9b8", "#b9c4cc", "#c9a27a"]), x, 1.075, d / 2 - 0.04, 0.24, 0.03, 0.3);
  k.box("#bcd6e4", 0, 1.7, d / 2 - 0.09, w - 0.24, 1.3, 0.012, glass);
  for (const x of [-0.34, 0.34]) k.box(body, x, 1.7, d / 2 - 0.07, 0.04, 1.4, 0.04);
  k.box("#1e2a28", 0, 2.73, 0.1, w + 0.45, 0.08, d + 0.55);
  k.wedge(body, 0, 2.92, 0.1, w + 0.2, 0.3, d + 0.3);
  k.wedge(SNOW, 0, 2.99, 0.1, w + 0.12, 0.28, d + 0.28);
  k.box(SNOW, 0, 2.79, d / 2 + 0.3, w + 0.4, 0.05, 0.14);
  k.box("#ffdca6", 0, 2.38, d / 2 - 0.3, 1.4, 0.03, 0.12, glow);
  k.light(0, 2.2, d / 2 - 0.2, "#ffc27c", 12, 7);
  k.solid(0, 0, w, d, 0, 2.8);
}
function mailbox(k, o) {
  const c = o.color || "#9c2f2a";
  k.cyl("#22262c", 0, 0.1, 0, 0.27, 0.2, { sides: 16 });
  k.cyl(c, 0, 0.73, 0, 0.23, 1.08, { sides: 16 });
  for (const y of [0.24, 1.25]) k.cyl(c, 0, y, 0, 0.255, 0.07, { sides: 16 });
  k.ball(c, 0, 1.28, 0, 0.26, 0.17, 0.26, { sides: 16 });
  k.ball(SNOW, 0, 1.4, 0, 0.19, 0.09, 0.19, { sides: 12 });
  k.box("#22262c", 0, 1.07, 0.226, 0.24, 0.07, 0.03);
  k.box(c, 0, 1.125, 0.245, 0.28, 0.025, 0.05);
  k.box(c, 0, 0.66, 0.22, 0.27, 0.56, 0.03);
  k.box("#d9d4c6", 0, 0.83, 0.238, 0.14, 0.1, 0.008);
  k.ball("#c9a24a", 0.09, 0.64, 0.24, 0.018, 0.018, 0.012, satin);
  k.solid(0, 0, 0.55, 0.55, 0, 1.45);
}
function sign(k, o) {
  k.cyl("#8d95a0", 0, 1.3, 0, 0.032, 2.6, { sides: 8, layer: "satin" });
  const y = 2.55, disc = (col, r, z, sides = 24, o2 = {}) => k.cyl(col, 0, y, z, r, 0.012, { rx: 90, sides, layer: "satin", ...o2 });
  if (o.shape === "Triangle") {
    // flat triangle from a three-sided prism, point up
    disc("#b52e2a", 0.44, 0.045, 3, { ry: 0, rx: -90 });
    disc("#e6e8e6", 0.29, 0.056, 3, { rx: -90 });
  } else if (o.shape === "Crossing") {
    k.box("#2a5c9e", 0, y, 0.045, 0.62, 0.62, 0.02, satin);
    k.box("#e6e8e6", 0, y - 0.015, 0.058, 0.46, 0.4, 0.008);
    k.ball(DARK, 0.02, y + 0.09, 0.07, 0.035, 0.035, 0.008);
    for (const [a, b] of [[[0.01, 0.05], [-0.01, -0.05]], [[-0.01, -0.05], [-0.08, -0.16]], [[-0.01, -0.05], [0.06, -0.16]], [[0.01, 0.03], [0.08, -0.02]], [[0.01, 0.03], [-0.07, 0]]])
      k.rod(DARK, [a[0], y + a[1], 0.07], [b[0], y + b[1], 0.07], 0.013);
  } else {
    disc("#b52e2a", 0.33, 0.045);
    disc("#e6e8e6", 0.25, 0.056);
  }
  for (const s of [-0.12, 0.12]) k.box("#565e69", 0, y + s, 0.03, 0.1, 0.04, 0.03);
  if (o.shape !== "Triangle") k.box(SNOW, 0, y + (o.shape === "Crossing" ? 0.325 : 0.33), 0.043, o.shape === "Crossing" ? 0.58 : 0.2, 0.028, 0.045);
  k.solid(0, 0, 0.12, 0.12, 0, 2.9);
}
function bin(k, o) {
  const c = o.color || "#3c4a44";
  k.cyl("#20252b", 0, 0.06, 0, 0.2, 0.12, { sides: 14 });
  k.cyl("#15181d", 0, 0.5, 0, 0.23, 0.78, { sides: 14 });
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI) / 9;
    k.box(c, Math.sin(a) * 0.245, 0.51, Math.cos(a) * 0.245, 0.062, 0.76, 0.022, { ry: i * 20 });
  }
  for (const y of [0.16, 0.9]) k.cyl("#555d66", 0, y, 0, 0.275, 0.05, { sides: 18, layer: "satin" });
  k.cyl(c, 0, 1.05, 0, 0.29, 0.06, { sides: 18 });
  for (const s of [-1, 1]) k.box(c, s * 0.21, 0.96, 0, 0.04, 0.14, 0.08);
  k.ball(SNOW, 0, 1.085, 0, 0.26, 0.09, 0.26, { sides: 14 });
  k.solid(0, 0, 0.58, 0.58, 0, 1.1);
}
function grate(k) {
  k.box("#15171b", 0, 0.035, 0, 1.3, 0.02, 0.85);
  for (const s of [-1, 1]) {
    k.box("#565c66", 0, 0.04, s * 0.43, 1.36, 0.03, 0.06, satin);
    k.box("#565c66", s * 0.65, 0.04, 0, 0.06, 0.03, 0.8, satin);
  }
  for (let x = -0.56; x < 0.6; x += 0.093) k.box("#69717d", x, 0.042, 0, 0.038, 0.016, 0.8, satin);
  k.box("#3a3f48", 0, 0.056, 0, 1.24, 0.008, 0.05);
}
function bench(k, o) {
  const L = clamp(o.length, 0.8, 6), iron = "#2a313a";
  for (let i = 0; i < 4; i++) k.box(WOOD, 0, 0.455, -0.17 + i * 0.125, L, 0.038, 0.1);
  for (let i = 0; i < 3; i++) k.box(WOOD, 0, 0.63 + i * 0.13, -0.26 - i * 0.033, L, 0.1, 0.034, { rx: -14 });
  const ends = L > 2.2 ? [-1, 0, 1] : [-1, 1];
  for (const s of ends) {
    const x = s * (L / 2 - 0.12);
    k.rod(iron, [x, 0, 0.23], [x, 0.43, 0.18], 0.028);
    k.rod(iron, [x, 0, -0.3], [x, 0.43, -0.2], 0.028);
    k.rod(iron, [x, 0.42, -0.2], [x, 0.98, -0.34], 0.028);
    k.box(iron, x, 0.42, 0, 0.05, 0.05, 0.46);
    if (s) {
      k.rod(iron, [x, 0.66, -0.26], [x, 0.66, 0.2], 0.024);
      k.rod(iron, [x, 0.66, 0.19], [x, 0.43, 0.2], 0.024);
    }
  }
  if (o.snow) {
    for (let x = -L / 2 + 0.2; x < L / 2 - 0.1; x += 0.3) k.ball(SNOW, x, 0.472, -0.02 + Math.sin(x * 9) * 0.04, 0.2, 0.022 + 0.012 * Math.abs(Math.sin(x * 5)), 0.17, { sides: 7 });
    k.box(SNOW, 0, 0.965, -0.34, L - 0.06, 0.05, 0.07);
  }
  k.solid(0, -0.05, L, 0.6, 0, 1);
}
function railing(k, o) {
  const L = clamp(o.length, 0.5, 60), h = clamp(o.height, 0.5, 2), iron = "#262d36",
    posts = Math.max(1, Math.round(L / 1.6)), n = Math.max(2, Math.round(L / 0.14));
  for (let i = 0; i <= posts; i++) {
    const x = -L / 2 + (L * i) / posts;
    k.box(iron, x, h / 2, 0, 0.07, h, 0.07);
    k.ball(iron, x, h + 0.05, 0, 0.055);
    k.box("#171b21", x, 0.02, 0, 0.14, 0.04, 0.14);
  }
  k.box(iron, 0, h - 0.04, 0, L, 0.05, 0.055);
  k.box(iron, 0, h - 0.2, 0, L, 0.025, 0.025);
  k.box(iron, 0, 0.14, 0, L, 0.035, 0.035);
  for (let i = 1; i < n; i++) k.box(iron, -L / 2 + (L * i) / n, (h - 0.06 + 0.14) / 2, 0, 0.018, h - 0.2, 0.018);
  k.box(SNOW, 0, h + 0.002, 0, L - 0.08, 0.035, 0.05);
  k.solid(0, 0, L, 0.14, 0, h);
}

// ------------------------------------------------------------------ vehicles (nose toward +x, doors on +z)
function wheel(k, x, z, r, width, side) {
  k.cyl("#111317", x, r, z, r, width, { rx: 90, sides: 18 });
  k.cyl("#8b929c", x, r, z + side * (width / 2 + 0.005), r * 0.6, 0.02, { rx: 90, sides: 14, layer: "satin" });
  k.cyl("#3b4048", x, r, z + side * (width / 2 + 0.018), r * 0.22, 0.02, { rx: 90, sides: 10, layer: "satin" });
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    k.cyl("#2a2e35", x + Math.cos(a) * r * 0.4, r + Math.sin(a) * r * 0.4, z + side * (width / 2 + 0.017), r * 0.09, 0.008, { rx: 90, sides: 6 });
  }
}
function car(k, o) {
  const R = stream(k, o.seed + 31), type = ["sedan", "hatch", "estate", "suv"][Math.abs(Math.round(o.seed) - 1) % 4],
    c = o.color || "#3b4350", paint = satin, W = 1.8, up = type === "suv" ? 0.12 : 0,
    L = type === "hatch" ? 4.05 : type === "sedan" ? 4.6 : 4.5,
    nose = L / 2, tail = -L / 2, r = 0.33 + up * 0.25,
    belt = 0.92 + up, roof = 1.43 + up * 2.2 + R() * 0.05;
  // cabin extents: screen foot, roof front, roof rear, rear glass foot
  const a = nose - 1.3 - R() * 0.15, b = a - 0.7,
    e = type === "sedan" ? tail + 1.35 : type === "hatch" ? tail + 0.55 : tail + 0.35,
    f = type === "sedan" ? e - 0.55 : type === "hatch" ? tail + 0.12 : tail + 0.1;
  const low = 0.3 + up;
  k.box(c, 0, (low + belt - 0.12) / 2, 0, L - 0.16, belt - 0.12 - low, W, paint);
  k.box(c, -0.02, belt - 0.07, 0, L - 0.3, 0.14, W - 0.06, paint);
  for (const s of [-1, 1]) k.box(c, s * (L / 2 - 0.08), (low + belt - 0.2) / 2, 0, 0.16, belt - 0.24 - low, W - 0.2, paint);
  k.box("#1a1d22", 0, low - 0.04, 0, L - 0.5, 0.12, W - 0.08);
  // glasshouse: dark core with sloped ends, painted roof and pillars
  const h = roof - belt, gw = W - 0.16, dark = "#121b28";
  k.box(dark, (b + e) / 2, belt + h / 2 - 0.02, 0, b - e, h - 0.04, gw, satin);
  k.wedge(dark, b, belt + h / 2 - 0.02, 0, gw - 0.01, h - 0.04, 2 * (a - b), { ry: 90, layer: "satin" });
  k.wedge(dark, e, belt + h / 2 - 0.02, 0, gw - 0.012, h - 0.04, 2 * (e - f), { ry: 90, layer: "satin" });
  k.box(c, (b + e) / 2, roof - 0.025, 0, b - e + 0.12, 0.07, gw - 0.02, paint);
  for (const s of [-1, 1]) {
    const z = s * (gw / 2 + 0.005);
    k.rod(c, [a, belt, z], [b, roof - 0.03, z], 0.035, paint);
    k.rod(c, [f, belt, z], [e, roof - 0.03, z], 0.045, paint);
    k.box(c, (b + e) / 2 + 0.05, belt + h / 2, z, 0.09, h - 0.06, 0.025, paint);
    k.box(c, (a + f) / 2, belt + 0.01, z, a - f, 0.05, 0.035, paint);
    // mirrors, door seams, handles, sill
    k.box(c, a - 0.12, belt + 0.09, s * (W / 2 + 0.06), 0.14, 0.12, 0.18, paint);
    for (const x of [a - 0.1, (b + e) / 2 + 0.05, e + 0.05]) k.box(DARK, x, (low + belt) / 2, s * (W / 2 + 0.001), 0.012, belt - low - 0.16, 0.008);
    for (const x of [(b + e) / 2 + 0.3, e + 0.3]) k.box("#aab1bb", x, belt - 0.2, s * (W / 2 + 0.014), 0.16, 0.035, 0.024, satin);
  }
  // wheels in dark arches
  for (const x of [nose - 0.82, tail + 0.82])
    for (const s of [-1, 1]) {
      k.cyl("#0c0e11", x, r, s * (W / 2 - 0.004), r + 0.07, 0.016, { rx: 90, sides: 18 });
      wheel(k, x, s * (W / 2 - 0.08), r, 0.22, s);
    }
  // lamps, grille, bumpers, plates
  for (const s of [-1, 1]) {
    k.box(o.lights ? "#fff1cf" : "#aeb8c4", nose - 0.07, belt - 0.22, s * 0.6, 0.04, 0.12, 0.36, { layer: o.lights ? "glow" : "satin" });
    k.box(o.lights ? "#ff3a30" : "#6e1c1c", tail + 0.07, belt - 0.2, s * 0.65, 0.04, 0.14, 0.3, { layer: o.lights ? "glow" : "satin" });
  }
  k.box("#14171c", nose - 0.062, belt - 0.23, 0, 0.03, 0.14, 0.66);
  for (const s of [-1, 1]) {
    k.box("#22262d", s * (L / 2 - 0.05), low + 0.1, 0, 0.14, 0.18, W - 0.1);
    k.box("#d9dbd5", s * (L / 2 + 0.023), low + 0.14, 0, 0.012, 0.11, 0.48);
  }
  if (o.snow) {
    k.box(SNOW, (b + e) / 2, roof + 0.045, 0, b - e, 0.07, gw - 0.14);
    for (let x = e + 0.2; x < b - 0.1; x += 0.35) k.ball(SNOW, x, roof + 0.07, (R() - 0.5) * 0.2, 0.28, 0.06, 0.62, { sides: 8 });
    k.box(SNOW, (a + nose) / 2 - 0.08, belt + 0.01, 0, nose - a - 0.42, 0.035, W - 0.35);
    if (type === "sedan") k.box(SNOW, (f + tail) / 2 + 0.05, belt + 0.015, 0, f - tail - 0.3, 0.05, W - 0.35);
    k.ball(SNOW, a - 0.03, belt, 0, 0.07, 0.035, gw / 2 - 0.12, { sides: 8 });
  }
  if (o.lights) k.light(nose + 1.5, 0.75, 0, "#ffe9c0", 7, 9);
  k.solid(0, 0, L, W + 0.05, 0, roof);
}

// Shared body for bus and tram: see-through glazing, a furnished interior and doors on +z.
function transit(k, L, W, o, tram) {
  const c = o.color || (tram ? "#8d2f2f" : "#26374a"), pale = "#cfd3d6", z = W / 2, floor = 0.36, sill = 1.22, head = 2.5,
    top = tram ? 3.12 : 2.95, nose = L / 2, doorW = 1.3, lit = o.lit,
    doors = tram ? [-5.4, 0, 5.4] : [-0.5, 4.55], open = !!o.doors,
    axles = tram ? [-6.9, -2.3, 2.3, 6.9] : [-3.3, 3.0], r = tram ? 0.34 : 0.48;
  // floor, underframe, roof
  k.box("#4b4f57", 0, floor - 0.05, 0, L - 0.1, 0.1, W - 0.1);
  k.box("#17191e", 0, 0.27, 0, L - 1.2, 0.1, W - 0.7);
  k.box(pale, 0, head + 0.14, 0, L - 0.5, 0.04, W - 0.14);
  for (const s of [-1, 1]) k.box(c, 0, (head + top) / 2, s * (z - 0.035), L, top - head, 0.07, satin);
  for (const s of [-1, 1]) k.box(c, s * (nose - 0.035), (head + top) / 2, 0, 0.07, top - head, W - 0.14, satin);
  k.box(pale, 0, top - 0.02, 0, L - 0.1, 0.08, W - 0.14, satin);
  k.box("#8c949e", -L * 0.12, top + 0.13, 0, L * 0.35, 0.22, W * 0.65, satin);
  k.box("#8c949e", L * 0.27, top + 0.09, 0, L * 0.16, 0.14, W * 0.55, satin);
  // side walls: split at the doors on the +z side
  for (const s of [-1, 1]) {
    const cuts = s > 0 ? doors : [];
    let x = -nose;
    for (const d of [...cuts, null]) {
      const to = d == null ? nose : d - doorW / 2, len = to - x, mid = x + len / 2;
      if (len > 0.05) {
        k.box(c, mid, (0.3 + sill) / 2, s * (z - 0.035), len, sill - 0.3, 0.07, satin);
        k.box(pale, mid, sill - 0.3, s * (z + 0.004), len - 0.02, 0.07, 0.01, satin);
        k.box(DARK, mid, 0.37, s * (z + 0.004), len - 0.02, 0.14, 0.01);
        k.box("#b7d2e2", mid, (sill + head) / 2, s * (z - 0.045), len, head - sill, 0.01, glass);
        const panes = Math.max(1, Math.round(len / 1.4));
        for (let i = 0; i <= panes; i++) {
          const px = clamp(x + (len * i) / panes, x + 0.04, to - 0.04);
          k.box(DARK, px, (sill + head) / 2, s * (z - 0.035), 0.08, head - sill, 0.06);
        }
        k.box(DARK, mid, sill + 0.025, s * (z - 0.02), len, 0.05, 0.05);
        k.solid(mid, s * (z - 0.06), len, 0.1, 0, top);
      }
      if (d != null) x = d + doorW / 2;
    }
  }
  // doors: closed leaves in the wall plane, or folded back inside
  for (const d of doors) {
    for (const s of [-1, 1]) {
      const w = doorW / 2 - 0.02;
      if (open) {
        const x = d + s * (doorW / 2 - 0.03), zc = z - 0.08 - w / 2;
        for (const e of [-1, 1]) k.box(DARK, x, (floor + head) / 2, zc + (e * (w - 0.06)) / 2, 0.04, head - floor, 0.06);
        for (const y of [floor + 0.06, 1.15, head - 0.05]) k.box(DARK, x, y, zc, 0.036, 0.1, w - 0.1);
        k.box("#b7d2e2", x, (floor + head) / 2, zc, 0.01, head - floor, w - 0.1, glass);
      } else {
        const x = d + s * (doorW / 4);
        for (const e of [-1, 1]) k.box(DARK, x + (e * (w - 0.07)) / 2, (floor + head) / 2, z - 0.05, 0.07, head - floor, 0.05);
        for (const y of [floor + 0.07, 1.1, head - 0.05]) k.box(DARK, x, y, z - 0.052, w - 0.14, 0.1, 0.044);
        k.box("#b7d2e2", x, (floor + head) / 2, z - 0.05, w - 0.1, head - floor, 0.01, glass);
        k.rod("#d9a92c", [d + s * 0.09, 0.95, z - 0.11], [d + s * 0.09, 1.7, z - 0.11], 0.016);
      }
    }
    k.box("#d9a92c", d, floor + 0.004, z - 0.12, doorW - 0.06, 0.008, 0.08);
    k.box(c, d, 0.29, z - 0.04, doorW, 0.06, 0.07, satin);
    if (!open) k.solid(d, z - 0.06, doorW, 0.1, 0, top);
  }
  // ends: windscreen, lamps, blank destination board
  for (const s of [-1, 1]) {
    const x = s * (nose - 0.035), front = s > 0 || tram;
    k.box(c, x, (0.3 + sill - 0.2) / 2, 0, 0.07, sill - 0.5, W - 0.14, satin);
    const gy = front ? sill - 0.2 : sill;
    k.box("#b7d2e2", x, (gy + head) / 2, 0, 0.01, head - gy, W - 0.2, glass);
    if (!front) k.box(c, x, (sill - 0.2 + sill) / 2, 0, 0.069, 0.2, W - 0.14, satin);
    for (const e of [-1, 0, 1]) k.box(DARK, x, (gy + head) / 2, e * (z - 0.09), 0.06, head - gy, e ? 0.14 : 0.04);
    k.box("#22262d", s * (nose + 0.02), 0.42, 0, 0.12, 0.26, W - 0.04);
    for (const e of [-1, 1]) {
      const col = s > 0 ? (lit ? "#fff0c8" : "#aeb8c4") : lit ? "#ff3a30" : "#6e1c1c";
      k.box(col, s * (nose + 0.012), 0.72, e * (z - 0.35), 0.03, 0.13, 0.3, { layer: lit ? "glow" : "satin" });
    }
    if (front) {
      k.box(DARK, s * (nose + 0.008), head + 0.22, 0, 0.02, 0.3, W * 0.66);
      k.box(lit ? "#e8a63a" : "#4a3a20", s * (nose + 0.022), head + 0.22, 0, 0.01, 0.09, W * 0.4, { layer: lit ? "glow" : "matte" });
    }
    k.solid(x, 0, 0.14, W, 0, top);
  }
  // wheels and arches
  for (const x of axles)
    for (const s of [-1, 1]) {
      k.cyl("#101216", x, r, s * (z - 0.002), r + 0.09, 0.016, { rx: 90, sides: 20 });
      wheel(k, x, s * (z - (tram ? 0.16 : 0.12)), r, 0.3, s);
      k.box("#3f434b", x, floor + 0.14, s * (z - 0.42), r * 1.8, 0.28, 0.66);
    }
  // seats: pairs both sides, facing the nose, clear of the doorways
  const seat = tram ? "#35605c" : "#2f4f7d";
  for (let x = -nose + 0.75; x < nose - 1.7; x += 0.9)
    for (const s of [-1, 1]) {
      if (s > 0 && doors.some((d) => Math.abs(x - d) < doorW / 2 + 0.35)) continue;
      const count = tram ? 1 : 2;
      for (let j = 0; j < count; j++) {
        const sz = s * (z - 0.32 - j * 0.45), y = axles.some((a) => Math.abs(a - x) < r + 0.2) ? 0.92 : 0.8;
        k.box(seat, x + 0.02, y, sz, 0.42, 0.09, 0.42);
        k.box(seat, x - 0.19, y + 0.34, sz, 0.08, 0.6, 0.42, { rz: 7 });
        k.box("#2b2f36", x, (floor + y) / 2, sz, 0.08, y - floor, 0.08);
      }
      k.rod("#d9a92c", [x - 0.23, 1.42, s * (z - 0.32 - (count - 1) * 0.45 - 0.2)], [x - 0.23, 1.55, s * (z - 0.32 - (count - 1) * 0.45 - 0.2)], 0.02);
    }
  // grab poles, ceiling rails and straps
  const aisle = tram ? z - 0.62 : z - 1.02;
  for (const s of [-1, 1]) {
    k.rod("#d9a92c", [-nose + 0.6, 2.2, s * aisle], [nose - 1.3, 2.2, s * aisle], 0.018);
    for (let x = -nose + 1.2; x < nose - 1.4; x += 1.8) k.rod("#d9a92c", [x, s > 0 && doors.some((d) => Math.abs(x - d) < 0.85) ? 2.2 : floor, s * aisle], [x, head + 0.14, s * aisle], 0.018);
    for (let x = -nose + 1.5; x < nose - 1.6; x += 0.6) k.box("#22262d", x, 2.08, s * aisle, 0.07, 0.2, 0.02);
  }
  for (const d of doors) for (const s of [-1, 1]) k.rod("#d9a92c", [d + s * (doorW / 2 + 0.06), floor, z - 0.35], [d + s * (doorW / 2 + 0.06), head + 0.14, z - 0.35], 0.018);
  // driver's place and ceiling lamps
  k.box("#262a32", nose - 0.45, 1.05, 0.0, 0.5, 0.5, W - 0.5);
  k.box("#1c2026", nose - 1.25, 0.92, -0.55, 0.45, 0.1, 0.48);
  k.box("#1c2026", nose - 1.48, 1.3, -0.55, 0.1, 0.72, 0.48);
  k.cyl("#15171b", nose - 0.82, 1.38, -0.55, 0.22, 0.04, { rz: 55, sides: 14 });
  for (const s of [-1, 1]) k.box(lit ? "#f2f6ff" : "#8f949c", 0, head + 0.11, s * (z - 0.5), L - 1.4, 0.02, 0.14, { layer: lit ? "glow" : "matte" });
  if (lit) for (const x of tram ? [-L / 4, L / 4] : [0]) k.light(x, 2.25, 0, "#ffe9cc", tram ? 9 : 13, tram ? 6 : 9);
  // mirrors
  for (const s of [-1, 1]) {
    k.rod(DARK, [nose - 0.1, 2.5, s * z], [nose + 0.35, 2.3, s * (z + 0.12)], 0.025);
    k.box(DARK, nose + 0.37, 2.1, s * (z + 0.12), 0.1, 0.4, 0.18);
  }
  k.walk(0, 0, L - 0.2, W - 0.1, floor);
  if (tram) {
    // low skirts over the bogies, roof fairings, articulation bellows and a pantograph
    for (const x of axles)
      for (const s of [-1, 1]) {
        k.box(c, x, 0.56, s * (z + 0.03), 1.25, 0.56, 0.03, satin);
        k.box(DARK, x, 0.24, s * (z + 0.03), 1.15, 0.08, 0.032);
      }
    for (const s of [-1, 1]) k.box("#3a3f47", 0, top + 0.1, s * (z - 0.16), L - 1.2, 0.16, 0.08, satin);
    for (const x of [-2.9, 2.9])
      for (let i = -3; i <= 3; i++) {
        for (const s of [-1, 1]) k.box(i % 2 ? "#1b1e23" : "#2c3037", x + i * 0.07, (0.3 + top) / 2, s * (z + 0.008), 0.065, top - 0.3, 0.02);
        k.box(i % 2 ? "#1b1e23" : "#2c3037", x + i * 0.07, top + 0.035, 0, 0.065, 0.03, W - 0.1);
      }
    const y = top + 0.1;
    k.box("#3a4049", 2.0, y, 0, 0.9, 0.12, 0.8);
    for (const s of [-0.3, 0.3]) {
      k.rod("#59616c", [1.65, y, s], [2.45, y + 0.55, s], 0.028);
      k.rod("#59616c", [2.45, y + 0.55, s], [1.85, y + 1.15, s], 0.022);
    }
    k.rod("#59616c", [1.85, y + 1.15, -0.8], [1.85, y + 1.15, 0.8], 0.03);
  }
}

export const city = {
  Building: {
    size: [10, 17, 10],
    options: { width: 10, depth: 10, floors: 4, floorHeight: 3.4, style: "Stone", color: "", shop: false, seed: 1, lit: 0.5, snow: true },
    build: building,
  },
  Road: { size: [40, 0.2, 8], options: { length: 40, width: 8, lanes: 2, snow: true }, build: road },
  Pavement: { size: [40, 0.15, 4], options: { length: 40, width: 4, curb: 0.15, snow: true }, build: pavement },
  Crosswalk: { size: [4, 0.1, 8], options: { width: 4, length: 8 }, build: crosswalk },
  Signal: { size: [0.4, 3.1, 0.4], options: { go: false }, build: signal },
  "Street lamp": { size: [0.6, 4.9, 0.6], options: { height: 4.4, style: "Globe" }, build: lamp },
  "Bus shelter": { size: [4, 2.8, 1.6], options: { width: 4 }, build: shelter },
  Bus: { size: [12, 3.2, 2.55], options: { doors: false, lit: true, color: "#26374a" }, build: (k, o) => transit(k, 12, 2.55, o, false) },
  Tram: { size: [18, 4.4, 2.5], options: { lit: true, color: "#8d2f2f" }, build: (k, o) => transit(k, 18, 2.5, o, true) },
  Car: { size: [4.6, 1.6, 1.8], options: { color: "#3b4350", lights: false, snow: true, seed: 1 }, build: car },
  Kiosk: { size: [2.2, 3, 1.8], options: { color: "" }, build: kiosk },
  Mailbox: { size: [0.55, 1.5, 0.55], options: { color: "" }, build: mailbox },
  "Traffic sign": { size: [0.7, 2.9, 0.2], options: { shape: "Round" }, build: sign },
  Bin: { size: [0.6, 1.2, 0.6], options: { color: "" }, build: bin },
  "Steam grate": { size: [1.36, 0.05, 0.92], options: {}, build: grate },
  Bench: { size: [1.8, 1, 0.65], options: { length: 1.8, snow: true }, build: bench },
  Railing: { size: [4, 1.15, 0.14], options: { length: 4, height: 1.1 }, build: railing },
};
