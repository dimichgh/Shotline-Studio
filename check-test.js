// The scene check must catch the mistakes it was built for. Each case breaks one thing in a scene that passes.
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { plasticHold } from "./dist/plastic.js";
import { gait } from "./dist/gait.js";
import { jointsAt, leanAt, position } from "./dist/performance.js";
const dir = mkdtempSync(join(tmpdir(), "shotline-check-"));
const actor = (name, pos, end, yaw, more) => ({ type: "Actor", name, pos, end, path: [], yaw, scale: 1, ...more });
const shot = (name, more) => ({ name, scene: "Test", duration: 2, prompt: "", set: "World", world: { preset: "Empty lot" }, light: "Daylight", ease: "Smooth", from: [0.6, 1.5, 6], to: [0.6, 1.5, 6], aim: [0.6, 1, 0], endAim: [0.6, 1, 0], lens: 35, endLens: 35, focus: 6, endFocus: 6, stop: 5.6, roll: 0, vig: 0, dist: 0, marks: [], ...more });
const good = () => ({
  name: "Check", fps: 24, aspect: "16:9", sensor: 36,
  shots: [
    shot("Wide", {
      items: [
        actor("A", [0, 0, -1], [0, 0, 0], 25, { pose: "Walk", stopAt: 0.4, gaze: [{ at: 0, target: "B" }], ice: { keys: [{ at: 0.45, level: 0 }, { at: 1, level: 0.4 }] }, jointKeys: [{ at: 0.6, values: {} }, { at: 1, values: { leftArm: -80 } }] }),
        actor("B", [1.5, 0, 1.5], [1.5, 0, 3], 0, { pose: "Walk" }),
      ],
      intent: [{ who: "A", looks: "B" }, { who: "B", unaware: "A" }, { apart: ["A", "B"], min: 2 }, { who: "A", shows: "face" }, { who: "A", reaches: "B", hand: "left", from: 0.95 }, { order: [{ who: "A", does: "stops" }, { who: "A", does: "ice" }, { who: "A", does: "lifts", hand: "left" }] }],
    }),
  ],
});
const A = (p) => p.shots[0].items[0], B = (p) => p.shots[0].items[1];
const cases = {
  "nothing broken": [() => {}, null],
  "eyes set by hand, too far to one side": [(p) => { delete A(p).gaze; A(p).face = { turn: 0.6, lookX: 0.5 }; }, /eyes are \d+° off B/],
  "the arm moves before the ice": [(p) => { A(p).jointKeys = [{ at: 0.1, values: {} }, { at: 0.4, values: { leftArm: -80 } }]; }, /wrong order/],
  "the arm points elsewhere": [(p) => { A(p).yaw = -40; }, /left arm points/],
  "too close": [(p) => { B(p).pos = [0.6, 0, 0.6]; }, /apart \(at least 2\)/],
  "she sees him": [(p) => { B(p).yaw = 180; }, /B looks \d+° away from A, and should be unaware/],
  "his face is out of frame": [(p) => { p.shots[0].aim = p.shots[0].endAim = [4, 1, 0]; }, /face out of frame/],
  "someone stands in front of him": [(p) => { p.shots[0].items.push(actor("C", [0.3, 0, 3], [0.3, 0, 3], 0, {})); }, /hidden by C/],
  "his own body hides his hand": [(p) => { A(p).yaw = 180; delete A(p).gaze; A(p).joints = { leftArm: -80 }; p.shots[0].intent = [{ who: "A", shows: "left hand", from: 0.9 }]; p.shots[0].from = p.shots[0].to = [2.4, 1.35, 6]; }, /hidden by their own body/],
  "feet in the air": [(p) => { B(p).pos[1] = B(p).end[1] = 0.3; }, /above the ground/],
  "a dancer may hop": [(p) => { B(p).pos[1] = B(p).end[1] = 0.3; B(p).hops = true; }, null],
  "a hop is not a flight": [(p) => { B(p).pos[1] = B(p).end[1] = 0.6; B(p).hops = true; }, /above the ground/],
  "bodies overlap": [(p) => { p.shots[0].items.push(actor("C", [1.6, 0, 1.6], [1.6, 0, 3.1], 0, {})); }, /bodies overlap/],
  "he jumps across a cut": [(p) => { const s = structuredClone(p.shots[0]); s.name = "Close"; s.intent = [{ who: "A", looks: "B" }]; s.lens = s.endLens = 70; s.items[0].pos = s.items[0].end = [1, 0, -1.5]; p.shots.push(s); }, /jumps .* across the cut/],
  "they look at each other at once": [(p) => { B(p).yaw = 180; B(p).gaze = [{ at: 0, target: "A" }]; p.shots[0].intent = [{ shy: ["A", "B"] }]; }, /look at each other at the same moment/],
  "a glance into the lens in a wide shot": [(p) => { A(p).gaze = [{ at: 0, target: [0.6, 1.5, 6] }]; p.shots[0].intent = [{ who: "A", shows: "face" }]; }, /A looks into the lens/],
  "no intent": [(p) => { delete p.shots[0].intent; }, /no intent written/],
};
// Plastic runs from the body out to the hands, and what it has reached never moves again.
{
  const o = { ...actor("P", [0, 0, 0], [0, 0, 1], 0, { pose: "Walk" }), plastic: { keys: [{ at: 0, level: 0 }, { at: 1, level: 1.06 }] }, jointKeys: [{ at: 0, values: { leftArm: 0, leftElbow: 0, leftWrist: 0 } }, { at: 1, values: { leftArm: -90, leftElbow: -90, leftWrist: 40 } }] },
    held = ["feet", "knee", "hip", "shoulder", "elbow", "wrist"].map((x) => plasticHold(o, 1, x));
  assert(held.every((x, i) => x < 1 && (!i || x > held[i - 1])), "plastic order " + held);
  ["leftArm", "leftElbow", "leftWrist"].forEach((n, i) => {
    assert.equal(jointsAt(o, held[i + 3] + 0.02)[n], jointsAt(o, 1)[n], n + " moves in plastic");
    assert.notEqual(jointsAt(o, held[i + 3] - 0.05)[n], jointsAt(o, 1)[n], n + " stops too early");
  });
  assert.deepEqual(position(o, 0.5), position(o, 1), "feet walk in plastic");
}
// Losing one's balance: the lean eases between its keys and holds the last; a glide takes no steps.
{
  const o = { ...actor("S", [0, 0, 0], [0, 0, 3], 0, {}), glide: true, lean: [{ at: 0.2, pitch: 0 }, { at: 0.6, pitch: -20, side: 4 }] };
  assert.deepEqual([leanAt(o, 0).pitch, Math.round(leanAt(o, 0.4).pitch), leanAt(o, 1).pitch, leanAt(o, 1).side], [0, -10, -20, 4]);
  const feet = (t) => gait(o, t).feet.map((f) => f.target ? f.target.toArray() : JSON.stringify(f));
  assert.deepEqual(feet(0.1), feet(0.7), "a glide steps");
}
try {
  const files = Object.entries(cases).map(([name, [breakIt]], i) => { const p = good(); breakIt(p); const f = join(dir, i + ".json"); writeFileSync(f, JSON.stringify(p)); return f; });
  const out = spawnSync(process.execPath, ["cli.js", "check", files.join(",")], { encoding: "utf8" }),
    reports = out.stdout.split("=== ").slice(1);
  assert.equal(reports.length, files.length, out.stderr + out.stdout);
  Object.entries(cases).forEach(([name, [, expect]], i) => {
    if (expect) assert.match(reports[i], expect, name + "\n" + reports[i]);
    else assert(!/FAIL/.test(reports[i]), name + "\n" + reports[i]);
  });
  console.log("Scene check: " + (files.length - 1) + " planted mistakes caught, the clean scene passes");
} finally {
  rmSync(dir, { recursive: true });
}
