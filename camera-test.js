import assert from "node:assert/strict";
import { demo, clone, validate, item, ratio } from "./dist/model.js";
import { catalog } from "./dist/catalog.js";
import {
  sample,
  cameraData,
  compose,
  direct,
  take,
  sceneTime,
  report,
} from "./dist/cine.js";
const p = clone(demo),
  s = p.shots[0];
s.items[0] = item("Actor");
s.items[0].end = [0.3, 0, -0.55];
s.items[0].keys = [{ at: 0.4, mood: "Surprise", values: { turn: 0.5 } }];
const evaluate = (o, t) => sample(o, t, ratio(p), p.sensor);
let samples = 0;
for (let type of ["bodies", "glass", "moves", "framing", "stocks"])
  for (let name of Object.keys(catalog[type])) {
    let a = clone(s);
    direct(
      a,
      p,
      type === "moves"
        ? { moves: [{ name }] }
        : {
            [type === "bodies" ? "body" : type === "stocks" ? "stock" : type]:
              name,
          },
    );
    validate({ ...p, shots: [a] });
    for (let n = 0; n <= 24; n++) {
      let m = cameraData(a, n / 24, p, 960, 402);
      assert(
        [
          ...m.view,
          ...m.K,
          ...m.projection,
          ...m.position,
          m.mm,
          m.focus,
          ...m.subjects.flatMap((x) => x.eye),
        ].every(Number.isFinite),
        name,
      );
      assert(m.mm > 0 && m.focus > 0);
      samples++;
    }
  }
let a = clone(s);
direct(a, p, { framing: "Medium", moves: [{ name: "360 orbit" }] });
let start = evaluate(a, 0),
  end = evaluate(a, 1);
assert(Math.abs(end.pos[0] - start.pos[0] - 0.3) < 1e-8);
assert(Math.abs(end.pos[2] - start.pos[2] + 0.55) < 1e-8);
direct(a, p, { moves: [{ name: "Bullet time" }] });
assert.equal(sceneTime(a, 0.9), 0);
direct(a, p, { moves: [{ name: "Dolly zoom in" }] });
let scale = (t) => {
  let f = evaluate(a, t);
  return f.focal / Math.hypot(...f.pos.map((x, j) => x - f.aim[j]));
};
assert(Math.abs(scale(0.9) - scale(0)) < 1e-6);
take(a, "A");
let tmp = clone(a);
direct(a, p, { rig: "Handheld", seed: 321, glass: "Portrait 85" });
assert.deepEqual(evaluate(a, 0.65), evaluate(a, 0.65));
take(a, "A", "Restore");
assert.deepEqual(evaluate(a, 0.65), evaluate(tmp, 0.65));
let curve = clone(s);
direct(curve, p, {
  keys: [{ at: 0.5, pos: [1, 2, 3], aim: [0, 1, 0], out: [1, 2, 4] }],
});
assert.deepEqual(evaluate(curve, 0.5).pos, [1, 2, 3]);
assert.throws(() =>
  direct(clone(a), p, { keys: [{ at: 1.1, pos: [0, 0, 0], aim: [0, 1, 0] }] }),
);
assert.throws(() => direct(clone(a), p, { moves: [{ name: "Unknown" }] }));
assert.throws(() =>
  direct(clone(a), p, { moves: [{ name: "Orbit left", duration: -1 }] }),
);
let warn = clone(s);
warn.from[1] = -1;
assert(
  report({ ...p, shots: [warn] })[0].warnings.some((w) => w.code === "floor"),
);
console.log(
  "Verified",
  samples,
  "profile samples, orbit closure, frozen action, dolly zoom scale, take recall, keys and validation",
);

import { grade } from "./dist/optical.js";
const anamorphic = clone(s);
direct(anamorphic, p, { glass: "Anamorphic 50" });
const optical = grade(anamorphic, evaluate(anamorphic, 0), 0);
assert.equal(optical.streak, catalog.glass["Anamorphic 50"].flare);
assert(optical.streak > 0 && optical.halo > 0);
