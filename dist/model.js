import { validateCine } from "./cine.js";
import { verifyIntent } from "./intent.js";
import { verifyPlastic } from "./plastic.js";
import { verifyStatue } from "./statue.js";
import { verifyExtras } from "./performance.js";
import { sets, lights, verifyWorld } from "./world.js";
export const clone = structuredClone;
export const item = (type, x = 0, z = 0, yaw = 0) => ({
  type,
  pos: [x, 0, z],
  end: [x, 0, z],
  path: [],
  yaw,
  scale: 1,
});
function shot(
  name,
  duration,
  from,
  to,
  aim,
  lens,
  x,
  z,
  move,
  prompt,
  yaw = 0,
) {
  let actor = item("Explorer", x, z, yaw);
  actor.end[2] -= move;
  return {
    name,
    duration,
    from,
    to,
    aim,
    endAim: [...aim],
    lens,
    endLens: lens,
    roll: 0,
    focus: +Math.hypot(from[0] - x, from[2] - z).toFixed(2),
    endFocus: +Math.hypot(to[0] - x, to[2] - z + move).toFixed(2),
    stop: 5.6,
    vig: 0.28,
    dist: 0,
    ease: "Smooth",
    light: "Sunset",
    set: "Canyon",
    items: [actor, item("Lander", 3.6, -12, -22)],
    marks: [],
    prompt,
  };
}
export const demo = {
  name: "The Arrival",
  fps: 24,
  aspect: "2.39:1",
  sensor: 36,
  shots: [
    shot(
      "First light",
      5,
      [0, 1.32, 5.9],
      [0, 1.18, 4.7],
      [0, 1.01, 0],
      35,
      -1.05,
      0,
      1.2,
      "Slow push toward a lone explorer approaching the stranded lander. Dust drifts across the valley.",
    ),
    shot(
      "The crossing",
      4,
      [3, 0.63, 1],
      [3, 0.72, -2],
      [-1, 0.91, -2.4],
      28,
      -1,
      -1.2,
      2.4,
      "Track beside the explorer as boots cross the red sand.",
    ),
    shot(
      "Visor",
      3,
      [0.34, 1.68, -5.28],
      [0.15, 1.69, -5.09],
      [-1, 1.6, -3.6],
      70,
      -1,
      -3.6,
      0,
      "Hold on the amber visor. A glint of light passes across it.",
    ),
    shot(
      "The signal",
      4,
      [-0.8, 1.49, -2.18],
      [-0.43, 1.52, -2.39],
      [0.6, 1.6, -7],
      36,
      -1,
      -3.6,
      0,
      "Shift focus from the explorer to the hull.",
    ),
    shot(
      "Touchdown site",
      5,
      [9, 6, 4],
      [7, 4, 2],
      [1, 1, -8],
      32,
      -1,
      -3.6,
      3,
      "Crane down to reveal the scope of the landing site.",
    ),
    shot(
      "Last approach",
      3,
      [0.4, 0.72, -5],
      [0.4, 0.8, -6],
      [3, 1.5, -12],
      29,
      -1,
      -6.6,
      1,
      "Tilt up slightly to frame the silent lander against the sky.",
    ),
  ],
};
demo.shots[3].endFocus = 10;
demo.shots[3].stop = 1.4;
export const ratio = (p) => {
  let [a, b] = p.aspect.split(":");
  return +a / +b;
};
export const total = (p) => p.shots.reduce((a, s) => a + s.duration, 0);
export const start = (p, i) => total({ shots: p.shots.slice(0, i) });
export function locate(p, t) {
  let i = 0;
  while (i < p.shots.length - 1 && t >= p.shots[i].duration - 1e-7)
    t -= p.shots[i++].duration;
  return [i, Math.max(0, Math.min(1, t / p.shots[i].duration))];
}
export const bounds = {
  duration: [0.25, 600],
  lens: [8, 300],
  endLens: [8, 300],
  focus: [0.1, 500],
  endFocus: [0.1, 500],
  stop: [0.7, 64],
  dist: [-0.8, 0.8],
  vig: [0, 1],
  roll: [-180, 180],
  yaw: [-360, 360],
  scale: [0.01, 30],
};
export function validate(p) {
  function check(b, k) {
    if (!b) throw Error("Invalid " + k);
  }
  function num(v, k) {
    let [a, b] = bounds[k] || [-1000, 1000];
    check(Number.isFinite(v) && v >= a && v <= b, k);
  }
  function vec(v) {
    check(Array.isArray(v) && v.length === 3, "XYZ");
    v.forEach((x) => num(x, "XYZ"));
  }
  check(
    typeof p.name === "string" &&
      [24, 25, 30, 60].includes(p.fps) &&
      [36, 24.89, 17.3].includes(p.sensor) &&
      ["2.39:1", "16:9", "4:3", "1:1", "9:16"].includes(p.aspect),
    "project settings",
  );
  check(
    Array.isArray(p.shots) && p.shots.length > 0 && p.shots.length <= 100,
    "shots",
  );
  for (let s of p.shots) {
    check(
      typeof s.name === "string" &&
        typeof s.prompt === "string" &&
        sets.includes(s.set) &&
        lights.includes(s.light) &&
        ["Smooth", "Linear", "Hold"].includes(s.ease),
      "shot settings",
    );
    if (s.plate)
      check(/^data:image\/(jpeg|png|webp);base64,/.test(s.plate), "plate");
    for (let k in bounds) if (!["scale", "yaw"].includes(k)) num(s[k], k);
    [s.from, s.to, s.aim, s.endAim].forEach(vec);
    check(
      Array.isArray(s.items) && s.items.length <= 60 && Array.isArray(s.marks),
      "scene",
    );
    for (let o of s.items) {
      check(
        ["Explorer", "Actor", "Lander", "Rock", "Wall", "Crate", "Prop"].includes(
          o.type,
        ) && Array.isArray(o.path),
        "object",
      );
      [o.pos, ...o.path, o.end].forEach(vec);
      num(o.scale, "scale");
      num(o.yaw, "yaw");
    }
    for (let m of s.marks) {
      check(
        ["Pen", "Arrow", "Path", "Mask"].includes(m.tool) &&
          /^#[0-9a-f]{6}$/i.test(m.color) &&
          Array.isArray(m.points) &&
          m.points.length &&
          Number.isFinite(m.at) &&
          m.at >= 0 &&
          m.at <= 1,
        "mark",
      );
      for (let point of m.points)
        check(
          point.length === 2 &&
            point.every((x) => Number.isFinite(x) && x >= 0 && x <= 1),
          "stroke",
        );
    }
  }
  verifyExtras(p);
  verifyIntent(p);
  verifyPlastic(p);
  verifyStatue(p);
  verifyWorld(p);
  for (let s of p.shots) {
    validateCine(s);
    for (let a of s.takes || []) {
      if (
        typeof a.name !== "string" ||
        !a.camera ||
        Object.keys(a.camera).some(
          (k) =>
            ![
              "from",
              "to",
              "aim",
              "endAim",
              "lens",
              "endLens",
              "focus",
              "endFocus",
              "roll",
              "dist",
              "vig",
              "stop",
              "ease",
              "follow",
              "cine",
            ].includes(k),
        )
      )
        throw Error("Invalid camera take");
      validate({ ...p, shots: [{ ...s, ...a.camera, takes: undefined }] });
    }
  }
  return p;
}
