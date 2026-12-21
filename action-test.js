import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { Group, Vector3 as V } from "./dist/three.js";
import {
  actions,
  assignAction,
  contacts,
  duration,
  motion,
  poseRig,
  race,
  drop,
} from "./dist/actions.js";
import { actor } from "./dist/actor.js";
import { actionAudio, position } from "./dist/performance.js";
import { item, validate } from "./dist/model.js";
const load = (name) =>
  validate(JSON.parse(readFileSync("dist/" + name + ".json")));
const group = new Group();
actor(group);
const { body, limbs } = group.rig;
const seen = new Set();
let frames = 0,
  locks = 0;
for (const p of [load("race"), load("stunts")])
  for (const s of p.shots)
    for (const o of s.items) {
      const a = o.action,
        k = a.kind;
      seen.add(k);
      const at = (x) => motion(o, x / s.duration);
      if (k === "Sprint") {
        assert(Math.abs(position(o, a.finish / s.duration)[2] - 100) < 1e-8);
        assert.equal(race(a, a.delay), 0);
      }
      if (k === "Jump" || k === "5 m platform" || k === "Water entry") {
        const h = 0.01,
          t = 0.78,
          y = (x) => at(x).root[1];
        assert(
          Math.abs((y(t + h) + y(t - h) - 2 * y(t)) / (h * h) + 9.81) < 1e-6,
        );
        assert(Math.abs(y(contacts(a)[0])) < 1e-7);
        if (k === "5 m platform") assert.equal(y(0), 5);
      }
      if (k === "Throw") {
        let m = at(0.7);
        assert(new V(...m.ball).distanceTo(new V(...m.limbs[0].hand)) < 1e-6);
        assert(Math.abs(at(2.45).ball[1] - 0.095) < 1e-7);
      }
      if (k === "Parachute") {
        assert(Math.abs(drop(a, duration(a) - 0.65) - a.height) < 1e-6);
        assert.equal(at(0).open, 0);
        assert.equal(at(3).open, 1);
      }
      if (k === "Prop recoil")
        assert(at(0.55).kick > 0 && at(0.55).flash && !at(0.7).flash);
      const prev = [];
      for (let i = 0; i <= Math.ceil(s.duration * 120); i++) {
        const t = Math.min(1, i / (120 * s.duration)),
          m = motion(o, t);
        poseRig(body, limbs, m);
        frames++;
        for (let j = 0; j < 2; j++) {
          const rig = limbs[j],
            l = m.limbs[j];
          const foot = rig.foot.localToWorld(new V()),
            hand = rig.b.localToWorld(new V(0, -0.345, 0));
          for (let v of [...foot, ...hand, ...position(o, t)])
            assert(Number.isFinite(v));
          if (
            [
              "Bar hang",
              "Rope traverse",
              "Rope climb",
              "Crawl",
              "Prop recoil",
            ].includes(k)
          )
            assert(hand.distanceTo(new V(...l.hand)) < 1e-6, k);
          if (k === "Bar hang")
            assert(Math.abs(hand.y + m.root[1] - 2.355) < 1e-6);
          if (k.startsWith("Stairs") || k === "Sprint") {
            const world = foot.clone().add(new V(...m.root));
            if (k.startsWith("Stairs"))
              for (let dz of [-0.1, 0.14]) {
                const n = Math.max(
                  0,
                  Math.min(a.steps, Math.round((world.z + dz) / a.tread)),
                );
                const y = (k === "Stairs up" ? n : a.steps - n) * a.rise;
                assert(world.y - 0.074 >= y - 1e-6, "Tread intersection");
              }
            if (l.locked) {
              assert(foot.distanceTo(new V(...l.foot)) < 1e-6, k);
              if (prev[j]) {
                assert(prev[j].distanceTo(world) < 1e-6, k + " slide at " + t);
                locks++;
              }
            }
            prev[j] = l.locked ? world : null;
          }
        }
      }
    }
assert.equal(seen.size, Object.keys(actions).length);
const o = item("Actor"),
  s = { items: [o], duration: 1 };
assignAction(s, o, "Prop recoil");
actionAudio(s, 0);
actionAudio(s, 0);
assert.equal(s.audio.length, 3);
assert.throws(() => assignAction(s, o, "Sprint", { finish: 2 }));
assert.throws(() => assignAction(s, o, "Parachute", { height: 20, deploy: 4 }));
console.log("Action checks passed", { actions: seen.size, frames, locks });
import { frameAction, cameraData } from "./dist/cine.js";
for (const p of [load("race"), load("stunts")])
  for (const s of p.shots) {
    frameAction(s, p, 0);
    validate(p);
    for (const t of [0, 0.2, 0.5, 0.8, 1]) {
      const subject = cameraData(s, t, p, 960, 540).subjects[0];
      assert(
        subject.eye.slice(0, 2).every((v) => v >= 0 && v <= 1),
        s.name + " action framing",
      );
    }
  }
