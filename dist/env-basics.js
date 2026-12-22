// Basic pieces: ground slabs, walls, steps, plinths. Origin: center of the footprint, y 0 at the top of the ground.
const grounds = {
  Snow: ["#cfd6e2", "matte"], Asphalt: ["#3a3f49", "matte"], Cobble: ["#7d7f86", "matte"], Stone: ["#9aa0aa", "matte"],
  Ice: ["#a9c3d6", "satin"], Wood: ["#8a6242", "matte"], Grass: ["#5c7350", "matte"], Sand: ["#cbb18a", "matte"], Carpet: ["#8d4a45", "matte"],
};
export const groundKinds = Object.keys(grounds);
export const basics = {
  Ground: {
    size: [10, 0.2, 10],
    options: { width: 10, depth: 10, thick: 0.2, kind: "Snow", color: "" },
    build(k, o) {
      const [c, layer] = grounds[o.kind] || grounds.Snow;
      k.box(o.color || c, 0, -o.thick / 2, 0, o.width, o.thick, o.depth, { layer });
      k.walk(0, 0, o.width, o.depth, 0);
      if (o.kind === "Cobble") {
        // paving joints read as scale in wide shots; capped so a big square stays cheap
        const step = Math.max(1, Math.sqrt((o.width * o.depth) / 900));
        for (let x = -o.width / 2 + step; x < o.width / 2; x += step) k.box("#696b72", x, 0.001, 0, 0.04, 0.004, o.depth);
        for (let z = -o.depth / 2 + step; z < o.depth / 2; z += step) k.box("#696b72", 0, 0.001, z, o.width, 0.004, 0.04);
      }
    },
  },
  Block: {
    size: [1, 1, 1],
    options: { width: 1, height: 1, depth: 1, color: "#92929a", glow: false },
    build(k, o) {
      k.box(o.color, 0, o.height / 2, 0, o.width, o.height, o.depth, { layer: o.glow ? "glow" : "matte" });
      k.solid(0, 0, o.width, o.depth, 0, o.height);
      k.walk(0, 0, o.width, o.depth, o.height);
    },
  },
  Steps: {
    // rises toward +z
    size: [3, 1.6, 3],
    options: { width: 3, rise: 1.6, run: 3, count: 10, color: "#9aa0aa" },
    build(k, o) {
      const n = Math.max(1, Math.round(o.count));
      for (let i = 0; i < n; i++) {
        const h = (o.rise * (i + 1)) / n;
        k.box(o.color, 0, h / 2, -o.run / 2 + ((i + 0.5) * o.run) / n, o.width, h, o.run / n);
      }
      k.walk(0, 0, o.width, o.run, 0, o.rise);
    },
  },
};
