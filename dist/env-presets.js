// Named worlds: lists of placed pieces. base is the height of the empty ground plane below everything.
// Winter city, one map in meters (x east, z south; a camera at yaw 0 looks north):
//   square z -52..-4 (tree -8,-30; market around it; carousel -34,-36; stage -8,-46), rink 34,-28,
//   road z 0..8 with the crossing at x 2, bus stop -24,-2, south houses z 12..23 with a gap x -9..13 down to
//   the quay z 34, frozen river z 34..62 (ice at -3.05), footbridge x 2 from z 31 to 65, far bank and skyline.
const G = 0.15; // pavement height: the square and the quay are level with it
const at = (kind, x, z, yaw = 0, options = {}, y = 0) => ({ kind, pos: [x, y, z], yaw, options });

function winterCity(go = true) {
  const p = [],
    styles = ["Stone", "Plaster", "Brick", "Stone", "Plaster"];
  const slab = (x, z, width, depth, kind) => p.push(at("Ground", x, z, 0, { width, depth, kind, thick: 0.6 }, G));
  // the ground: square, south lane and quay, far bank
  slab(0, -29, 150, 50, "Cobble");
  slab(0, 23, 150, 22, "Cobble");
  slab(0, 82, 190, 40, "Snow");
  // the street
  for (const x of [-50, -10, 30]) p.push(at("Road", x + 10, 4, 0, { length: 40 }), at("Pavement", x + 10, -2, 0, { length: 40 }), at("Pavement", x + 10, 10, 180, { length: 40 }));
  p.push(at("Crosswalk", 2, 4, 0, { width: 4, length: 8 }));
  p.push(at("Signal", 4.7, -0.5, 0, { go }, G), at("Signal", -0.7, 8.5, 180, { go }, G));
  for (const x of [-42, -30, -14, 10, 24, 40]) p.push(at("Street lamp", x, -0.7, 0, {}, G));
  for (const x of [-36, -20, -7, 14, 32]) p.push(at("Street lamp", x, 8.7, 0, {}, G));
  p.push(at("Bus shelter", -24, -2.6, 0, {}, G), at("Bin", -21, -1.6, 0, {}, G), at("Mailbox", 8, 11, 180, {}, G), at("Steam grate", 7, -1.4, 0, {}, G));
  p.push(at("Car", -34, 7, 0, { seed: 2 }), at("Car", 20, 7, 0, { color: "#6a2f2c", seed: 3 }), at("Car", 27, 7, 0, { color: "#8a8f96", seed: 5 }));
  // houses: north and sides of the square, and the south side of the street with a gap to the river
  let seed = 3;
  const row = (x0, x1, z, yaw, along = "x") => {
    let x = x0;
    while (x < x1 - 4) {
      const width = Math.min(x1 - x, 9 + ((seed * 37) % 5)),
        c = x + width / 2,
        floors = 3 + (seed % 3 ? 1 : 0),
        o = { width, depth: 10, floors, style: styles[seed % 5], shop: seed % 2 === 0, seed, lit: 0.35 + ((seed * 13) % 30) / 100 };
      p.push(along === "x" ? at("Building", c, z, yaw, o, G) : at("Building", z, c, yaw, o, G));
      x += width;
      seed++;
    }
  };
  row(-60, 60, -58, 0);
  row(-52, -5, -64, 90, "z");
  row(-52, -5, 64, -90, "z");
  row(-60, -9, 17.5, 180);
  row(13, 60, 17.5, 180);
  // the square: the tree, the market lane toward the street, the carousel, a stage
  p.push(at("Christmas tree", -8, -30, 0, { height: 14, lights: 320 }, G), at("Carousel", -34, -36, 0, { turn: 20 }, G), at("Stage", -8, -46, 0, {}, G));
  const goods = ["Ornaments", "Mugs", "Gingerbread", "Toys"], colors = ["#7a4f33", "#6b4430", "#84583a", "#5f4a38"];
  for (let i = 0; i < 5; i++) {
    p.push(at("Market stall", -23, -10 - i * 5, 90, { goods: goods[i % 4], color: colors[i % 4], seed: i + 1 }, G));
    p.push(at("Market stall", 12, -10 - i * 5, -90, { goods: goods[(i + 2) % 4], color: colors[(i + 1) % 4], seed: i + 11 }, G));
  }
  for (const [x, z] of [[-21, -9], [-21, -19], [-21, -29]]) p.push(at("String lights", x, z, 0, { length: 31, height: 6, height2: 6, sag: 1.3, bulbs: 40 }, G));
  p.push(at("Fire basket", -15, -14, 0, {}, G), at("Barrel table", 5, -13, 0, {}, G), at("Barrel table", 6.5, -20, 0, {}, G), at("Bench", -17, -20, 90, {}, G));
  // the rink and its trees
  p.push(at("Ice rink", 36, -28, 0, { width: 30, depth: 18 }, G));
  for (const [x, z, h] of [[18, -42, 6], [54, -42, 7], [54, -13, 5], [19, -14, 5]]) p.push(at("Fir tree", x, z, 0, { height: h, lights: true }, G));
  // the river
  p.push(at("River", 0, 48, 0, { length: 190, width: 28.2, level: -3.2 }, G));
  for (const x of [-60, -30, 0, 30, 60].map((v) => v + 0)) {
    if (x === 0) continue;
    p.push(at("Embankment", x, 34, 0, { length: 30 }, G), at("Embankment", x, 62, 180, { length: 30 }, G));
  }
  for (const [x, l] of [[-7.6, 14.8], [9.6, 10.8]]) p.push(at("Embankment", x, 34, 0, { length: l }, G), at("Embankment", x, 62, 180, { length: l }, G));
  p.push(at("Footbridge", 2, 48, 0, {}, G), at("Riverboat", -34, 38.5, 0, {}, G - 3.2));
  for (const x of [-24, -10, 16, 28]) p.push(at("Street lamp", x, 32.6, 0, { style: "Lantern" }, G));
  p.push(at("Bench", 10, 31, 180, {}, G), at("Bench", -14, 31, 180, {}, G));
  // the park on the far bank, and the city beyond
  p.push(at("Park path", 2, 74, 0, { length: 40 }, G));
  for (const [x, z, h] of [[-20, 72, 8], [-12, 82, 10], [18, 78, 9], [30, 70, 7], [-34, 84, 9], [44, 82, 10]]) p.push(at("Fir tree", x, z, 0, { height: h }, G));
  p.push(at("Skyline", 0, 108, 180, { length: 190, height: 30, seed: 4 }, G), at("Skyline", 0, -86, 0, { length: 190, height: 34, seed: 9 }, G));
  return p;
}
export const presets = {
  "Empty lot": { base: -0.01, pieces: [{ kind: "Ground", options: { width: 60, depth: 60, kind: "Cobble" } }] },
  // a front room at Christmas, open toward +z: the camera stands at z 3 to 5
  "Christmas room": {
    base: -0.3,
    pieces: [
      at("Room", 0, 0, 0, { width: 6, depth: 5 }),
      at("Fireplace", 1.65, -2.15),
      at("Room tree", -2.25, -1.6),
      at("Sofa", -2.45, 0.45, 90),
      at("Rug", 0.1, -0.2),
      at("Armchair", 2.15, 0.45, -78),
      at("Coffee table", 0.05, -0.35),
      at("Snow globe", -0.22, -0.2, 0, {}, 0.433),
      at("Bookshelf", 2.82, -1.2, -90, { width: 0.9 }),
      at("Side table", -2.6, 1.9),
      at("Floor lamp", 0.5, -2.2),
    ],
  },
  "Winter city": { base: -3.6, pieces: winterCity() },
  "Winter city, red light": { base: -3.6, pieces: winterCity(false) },
};
