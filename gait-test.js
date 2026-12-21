import { Group, Vector3 } from "./dist/three.js";
import { gait, plant, stridePlan } from "./dist/gait.js";
import { position } from "./dist/performance.js";
import assert from "node:assert/strict";
let count = 0,
  worst = 0,
  low = 0;
for (const type of ["Actor", "Explorer"])
  for (let scale of [0.65, 1, 1.7])
    for (let motion of [
      { end: [-0.65, 0, 0.4] },
      { end: [0, 0, -2.4] },
      { end: [0, 0, 5], pose: "Run" },
      {
        end: [2, 0, 1],
        path: [
          [0, 0, 1],
          [1.6, 0, 1],
        ],
        endYaw: 80,
      },
      { endYaw: 170 },
      {},
      { pose: "Crouch" },
    ]) {
      const o = {
        type,
        scale,
        pos: [0, 0, 0],
        end: [0, 0, 0],
        yaw: 0,
        path: [],
        ...motion,
      };
      const p = stridePlan(o);
      for (let j = 0; j < p.steps; j++)
        assert(
          Math.abs(p.phase(p.time(j + 1 - p.margin)) - (j + 1 - p.margin)) <
            1e-7,
        );
      let previous = [];
      for (let i = 0; i <= 360; i++) {
        const t = i / 360,
          step = gait(o, t);
        for (let f of step.feet) {
          const leg = new Group(),
            knee = new Group(),
            foot = new Group(),
            root = new Group();
          root.position.fromArray(position(o, t));
          root.rotation.y = ((o.endYaw || 0) * t * Math.PI) / 180;
          root.scale.setScalar(scale);
          root.add(leg);
          leg.position.set(f.x, step.hip + step.bob, 0);
          leg.add(knee);
          knee.position.y = -step.upper;
          knee.add(foot);
          foot.position.y = -step.lower;
          plant(step, { leg, knee, foot, k: f.k });
          const sole = foot.localToWorld(
            new Vector3(0, type === "Actor" ? -0.074 : -0.1125, 0.04),
          );
          low = Math.min(low, sole.y);
          if (f.planted) {
            assert(Math.abs(sole.y) < 1e-6, JSON.stringify({ o, t, sole }));
            if (previous[f.k]) {
              count++;
              worst = Math.max(worst, previous[f.k].distanceTo(sole));
            }
          }
          previous[f.k] = f.planted ? sole : null;
        }
      }
    }
console.log({ count, worst, low });
assert(worst < 1e-6 && low > -1e-6);
