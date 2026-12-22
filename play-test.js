import assert from "node:assert/strict";
import { demo, clone, validate, item, ratio } from "./dist/model.js";
import { position, heading } from "./dist/performance.js";
import { gait, stridePlan } from "./dist/gait.js";
import { sample, snapshot } from "./dist/cine.js";
import { assemble, navigator } from "./dist/env.js";
import * as play from "./dist/play.js";

const flat = { preset: null, pieces: [{ kind: "Ground", options: { width: 60, depth: 60 } }] },
  stairs = {
    pieces: [
      { kind: "Ground", options: { width: 60, depth: 60 } },
      // rises from z = 2.5 to z = 5.5, a 1.6 m high top edge at its far end
      { kind: "Steps", pos: [0, 0, 4] },
      { kind: "Block", pos: [6, 0, 0], options: { width: 2, height: 1, depth: 2 } },
      { kind: "Block", pos: [-6, 0, 0], yaw: 45, options: { width: 3, height: 2, depth: 3 } },
    ],
  },
  nav = navigator(assemble(stairs), 0),
  open = navigator(assemble(flat), 0),
  idle = { x: 0, y: 0, run: false, turn: 0, camYaw: 0 },
  keys = (o) => ({ ...idle, ...o });

function act(state, plan, world, dt = 1 / 60) {
  const samples = [play.sampleOf(state, 0)];
  let time = 0;
  for (const [seconds, input] of plan)
    for (let i = 0; i < Math.round(seconds / dt); i++) {
      state = play.step(state, keys(input), dt, world);
      samples.push(play.sampleOf(state, (time += dt)));
    }
  return { state, samples, duration: time };
}
const start = (x = 0, z = 0, world = nav) => play.startState(item("Actor", x, z), 0, world);

// speeds, acceleration and camera-relative directions
{
  let { state, samples } = act(start(), [[2, { y: 1 }]], open);
  assert(Math.abs(state.speed - 1.35) < 1e-6, "walk speed");
  assert(state.z > 2.3 && Math.abs(state.x) < 1e-6, "forward is +Z at camera yaw 0");
  assert(samples[2].speed < 0.3, "accelerates");
  assert(Math.abs(act(start(), [[2, { y: 1, run: true }]], open).state.speed - 3.4) < 1e-6, "run speed");
  // camera looking +Z: its right hand side is -X
  assert(act(start(), [[1, { x: 1 }]], open).state.x < -0.8, "D is screen right");
  assert(act(start(), [[1, { y: 1, camYaw: 90 }]], open).state.x > 0.8, "relative to the camera");
  assert(act(start(), [[0.5, { turn: 1 }]], open).state.yaw > 70, "Q turns left");
}

// stairs: step up, stop at the far edge; blocked walls and sliding
{
  const up = act(start(), [[5.2, { y: 1 }]], nav);
  let top = 0;
  for (const q of up.samples) top = Math.max(top, q.y);
  assert(top > 1.45, "climbs the stairs, got " + top);
  const mid = up.samples.find((q) => q.z > 4);
  assert(Math.abs(mid.y - 0.8) < 0.1, "on the ramp at half height, got " + mid.y);
  assert(up.state.z > 5.2 && up.state.z <= 5.5 && up.state.y > 1.45, "stops at the drop " + up.state.z);
  const down = act(up.state, [[5, { y: -1 }]], nav).state;
  assert(down.z < 2 && down.y === 0, "walks back down " + [down.z, down.y]);
  const side = act(start(-4, 4.6), [[4, { y: 1, camYaw: 90 }]], nav).state;
  assert(side.x < -1.5 && side.y === 0, "the stair side is a wall, got " + side.x);
  const wall = act(start(6, -4), [[4, { y: 1 }]], nav).state;
  assert(wall.z < -1.2 && wall.z > -1.35 && wall.y === 0, "stops at a block, got " + wall.z);
  const rotated = act(start(-5.2, -4), [[5, { y: 1 }]], nav).state;
  assert(rotated.x > -4.5 && rotated.z > -1, "slides along a turned wall " + [rotated.x, rotated.z]);
  assert(play.free(null, 6, 0, 0), "no navigation on other sets");
}

// the live walker: stands where the character is, and a planted foot stays put
{
  const o = item("Actor");
  o.action = undefined;
  let state = start(0, 0, open),
    previous = null,
    planted = 0,
    worst = 0;
  for (let i = 0; i < 600; i++) {
    state = play.step(state, keys({ y: 1 }), 1 / 60, open);
    const t = i / 600, // the shot clock runs while walking
      w = play.walker(o, state, t, open),
      u = play.liveTime(t);
    const here = position(w, u);
    assert(Math.hypot(here[0] - state.x, here[2] - state.z) < 1e-6, "walker position at " + t);
    const feet = gait(w, u).feet.map((f) => ({
      planted: f.planted,
      x: here[0] + f.target.x,
      z: here[2] + f.target.z,
    }));
    if (previous && i > 60)
      for (let k = 0; k < 2; k++)
        if (feet[k].planted && previous[k].planted) {
          planted++;
          worst = Math.max(worst, Math.hypot(feet[k].x - previous[k].x, feet[k].z - previous[k].z));
        }
    previous = feet;
  }
  assert(planted > 100 && worst < 0.01, "planted feet slide " + worst + " m over " + planted);
  state = act(state, [[1.5, {}]], open).state;
  const w = play.walker(o, state, 0.5, open);
  assert(!state.stepping && w.path.length === 0 && w.pos.join() === w.end.join(), "comes to a stand");
}

// a held or stopped body clock must not clamp the live character or a new take
{
  const o = Object.assign(item("Actor"), { startAt: 0.4, stopAt: 0.4 }),
    state = { ...start(0, 0, open), x: 2, z: 3, stepping: true };
  for (const t of [0.1, 0.9]) {
    const w = play.walker(o, state, t, open);
    assert(Math.abs(position(w, play.liveTime(t))[0] - 2) < 1e-6, "walker ignores stopAt");
  }
  play.commit(o, play.resample(act(state, [[1, { y: 1 }]], open).samples, 1));
  assert(o.startAt == null && o.stopAt == null);
}

// resampling: the played path keeps the acted timing within 5 cm at every frame
function fidelity(plan, world, from = start(0, 0, world), fps = 24) {
  const { samples, duration } = act(from, plan, world),
    take = play.resample(samples, duration),
    o = item("Actor");
  play.commit(o, take);
  assert(o.path.length + 2 <= 60, "at most 60 points");
  // within one frame of timing and then this far in space
  let worst = 0;
  for (let f = 0; f <= Math.round(duration * fps); f++) {
    const time = Math.min(duration, f / fps),
      a = position(o, time / duration);
    let near = Infinity;
    for (let k = -10; k <= 10; k++) {
      const b = play.at(samples, time + k / 10 / fps);
      near = Math.min(near, Math.hypot(a[0] - b.x, a[1] - b.y, a[2] - b.z));
    }
    worst = Math.max(worst, near);
  }
  const s = clone(demo.shots[0]);
  s.set = "World";
  s.world = stairs;
  s.duration = duration;
  s.items = [o];
  validate({ ...demo, shots: [s] });
  return { worst, o, take, duration, samples };
}
{
  const walk = fidelity([[0.5, {}], [2.5, { y: 1 }], [1, { y: 1, camYaw: 70 }], [1, {}]], open);
  assert(walk.worst < 0.05, "walk " + walk.worst);
  assert.equal(walk.o.pose, "Walk");
  const run = fidelity([[2, { y: 1, run: true }], [1.5, { x: 1, run: true }], [1, { y: -1 }]], open);
  assert(run.worst < 0.05, "run " + run.worst);
  const climb = fidelity([[5, { y: 1 }]], nav);
  assert(climb.worst < 0.05, "stairs " + climb.worst);
  assert(climb.o.path.some((p) => p[1] > 1), "height is kept");
  const around = fidelity([[2, { y: 1 }], [2, { x: 1 }], [2, { y: 1 }]], nav, start(6, -4));
  assert(around.worst < 0.05, "around a block " + around.worst);
  const hop = navigator(assemble({ pieces: [...stairs.pieces, { kind: "Block", pos: [0, 0, -4], options: { width: 3, height: 0.4, depth: 2 } }] }), 0);
  const curb = fidelity([[4, { y: -1, run: true }], [1, {}]], hop);
  assert(curb.worst < 0.05, "a run over a 0.4 m block " + curb.worst);
  const still = fidelity([[2, {}]], open);
  assert(still.o.path.length === 0 && still.o.end.join() === still.o.pos.join() && still.o.turns == null);
  const spin = fidelity([[2, { turn: 1 }]], open);
  assert(Math.abs(spin.o.turns.at(-1) - 300) < 5, "a turn on the spot is kept");
}

// facing: a take plays back the way it was acted, round corners and back again, walked and never shuffled
{
  const plans = {
    corner: [[2, { y: 1 }], [2, { x: 1 }]],
    "there and back": [[2.5, { y: 1 }], [2.5, { y: -1 }]],
    dodge: [[1.25, { x: -1 }], [2.5, { y: 1 }], [1.25, { x: 1 }], [4, { y: 1 }]],
  };
  for (const [name, plan] of Object.entries(plans)) {
    const { o, samples, duration } = fidelity(plan, open);
    let sum = 0,
      n = 0;
    for (let time = 0; time <= duration; time += 1 / 24, n++) {
      const off = heading(o, time / duration) - play.at(samples, time).yaw;
      sum += Math.abs(((off % 360) + 540) % 360 - 180);
    }
    assert(sum / n < 4, name + ": facing off by " + sum / n);
    assert(!stridePlan(o).side, name + ": no side-steps");
  }
}
{
  const explorer = item("Explorer", 0, 0, 0),
    st = play.startState(explorer, 0, null);
  assert.equal(st.yaw, -180);
  assert.equal(play.walker(explorer, st, 0, null).yaw, 0);
}

// cameras: fly view, set start/end, add, swap, grid
{
  const s = clone(demo.shots[0]),
    project = { ...demo, shots: [s] },
    actor = item("Actor");
  actor.end = [3, 0, 2];
  s.items = [actor];
  s.follow = 0;
  s.ease = "Hold";
  const view = play.flyView(play.flyFrom({ pos: [1, 2, 6], aim: [0, 1, 0], lens: 50 }), [0, 1.6, 0]);
  play.setCamera(s, "start", view);
  play.setCamera(s, "end", view);
  validate(project);
  for (const t of [0, 1]) {
    const q = sample(s, t, ratio(demo), 36);
    q.pos.forEach((v, i) => assert(Math.abs(v - view.pos[i]) < 0.002, "set camera matches at " + t));
    assert(Math.abs(q.lens - 50) < 0.01);
  }
  assert.equal(s.ease, "Smooth");
  assert.equal(play.addCamera(s, "Side", view), "Side");
  assert.equal(play.addCamera(s, "Side", { ...view, lens: 85 }), "Side 2");
  validate(project);
  assert.equal(play.cameras(s).length, 3);
  assert.equal(play.cameras(s)[2].shot.lens, 85);
  assert.equal(s.lens, 50, "building the grid does not change the shot");
  const before = snapshot(s);
  play.swapTake(s, 1);
  assert.equal(s.lens, 85);
  assert.equal(s.follow, undefined);
  assert.equal(s.takes.length, 2);
  assert.equal(s.takes[1].name, "Previous camera");
  assert.deepEqual(s.takes[1].camera, before);
  validate(project);
  play.swapTake(s, 1);
  assert.deepEqual(snapshot(s), before);
  for (let i = 0; i < 12; i++) play.addCamera(s, "Extra", view);
  assert.equal(play.cameras(s).length, 9);
  assert.deepEqual(play.gridLayout(1), { cols: 1, rows: 1 });
  assert.deepEqual(play.gridLayout(5), { cols: 3, rows: 2 });
  // the shot camera frames the live character the way playback would
  const moved = play.framing({ ...s, to: s.from, endAim: s.aim, follow: 0 }, 0, { ...start(0, 0, open), x: 2 }, 0.5, ratio(demo), 36);
  assert(Math.abs(moved.pos[0] - s.from[0] - 2) < 0.01, "follow moves with the live character");
  // third person sits behind, and a wall pulls it in
  const behind = play.orbit(start(0, 0, open), { yaw: 0, pitch: 10, dist: 4 }, open);
  assert(behind.pos[2] < -3.8 && behind.aim[2] === 0);
  const tight = play.orbit(start(-6, -2.8), { yaw: 180, pitch: 0, dist: 4 }, nav);
  assert(tight.pos[2] < -2.1, "camera stays out of the 2 m block " + tight.pos[2]);
}
console.log("Play mode: walking, stairs, walls, live gait, take resampling and cameras passed");
