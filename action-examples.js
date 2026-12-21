import { item, clone, demo, validate } from "./dist/model.js";
import {
  assignAction,
  duration,
  contacts,
  actions,
  water,
} from "./dist/actions.js";
import { cue } from "./dist/performance.js";
import { writeFileSync } from "node:fs";
function project(name) {
  return { name, aspect: "16:9", fps: 30, sensor: 36, shots: [] };
}
const race = project("100 m • Final"),
  reel = project("Action studies");
function shot(p, kind, eye, aim, options = {}, follow = false) {
  const s = clone(demo.shots[0]);
  Object.assign(s, {
    name: kind,
    from: eye,
    to: eye,
    aim,
    endAim: aim,
    lens: 36,
    endLens: 36,
    light: "Daylight",
    set: "Studio",
    stop: 11,
    ease: "Linear",
    vig: 0.22,
    duration: 0.25,
    items: [],
    audio: [],
    prompt:
      kind +
      " • continuous full-body action, preserve contact and screen direction.",
  });
  const o = item("Actor");
  s.items.push(o);
  assignAction(s, o, kind, options);
  s.focus = s.endFocus = Math.hypot(...eye.map((x, i) => x - aim[i]));
  if (follow) s.follow = 0;
  p.shots.push(s);
  if (
    [
      "Stairs up",
      "Stairs down",
      "Sprint",
      "Jump",
      "Jump rope",
      "Crawl",
    ].includes(kind)
  )
    s.audio.push({ ...cue("Foley", 0, s.duration), actor: 0, gain: 0.51 });
  if (
    ["Prop recoil", "Stage fight", "Fall", "Parachute", "Throw"].includes(
      kind,
    ) ||
    water(kind)
  )
    for (let t of contacts(o.action))
      s.audio.push({
        ...cue("Effects", t, water(kind) ? 0.95 : 0.37),
        kind: water(kind)
          ? "Splash"
          : kind === "Prop recoil"
            ? "Prop report"
            : kind === "Throw"
              ? "Whoosh"
              : "Impact",
        fadeIn: 0,
        gain: kind === "Prop recoil" ? 0.8 : 0.36,
      });
  if (kind === "Parachute" || water(kind))
    s.audio.push({ ...cue("Ambience", 0, s.duration), gain: 0.26 });
  return s;
}
const r = shot(race, "Sprint", [-7.25, 1.67, 3.9], [1.12, 0.89, 0.1], {}, true);
r.prompt =
  "100 meter final. A low tracking camera holds the near runner as three lanes accelerate through the finish.";
for (let i = 1; i < 3; i++) {
  const o = item("Actor", i * 1.22);
  r.items.push(o);
  assignAction(
    r,
    o,
    "Sprint",
    { lane: i, finish: i === 1 ? 11.09 : 10.61, delay: i === 1 ? 0.18 : 0.14 },
    false,
  );
}
r.name = "100 m final";
r.set = "Studio";
r.duration = 11.15;
r.audio.push({
  ...cue("Effects", 0, 0.38),
  kind: "Prop report",
  gain: 0.61,
  fadeIn: 0,
});
for (let i = 1; i < 3; i++)
  r.audio.push({ ...cue("Foley", 0, r.duration), actor: i, gain: 0.34 });
for (let k of ["Stairs up", "Stairs down"])
  shot(reel, k, [-5.95, 2.32, 3.46], [0, 1.58, 1.15], { steps: 7 });
shot(reel, "Jump", [-5.63, 1.4, 2.23], [0, 1.23, 1.1]);
shot(reel, "Throw", [-8.23, 1.86, 5.12], [0, 1.46, 3.1]);
shot(reel, "Prop recoil", [-2.56, 1.47, 2.09], [0, 1.22, 0.26]);
shot(reel, "Fall", [-4.55, 1.09, 1.27], [0, 0.91, -0.5]);
shot(reel, "Bar hang", [-2.13, 1.48, 4.91], [0, 1.28, 0]);
shot(reel, "Rope traverse", [-5.12, 1.47, 2.71], [0, 1.27, 0.84]);
shot(reel, "Rope climb", [-5.96, 2.35, 5.63], [0, 2.04, 0]);
let fight = shot(reel, "Stage fight", [-4.05, 1.33, 1.37], [0, 0.89, 0.45]);
const opp = item("Actor", 0, 1.01, 180);
fight.items.push(opp);
assignAction(fight, opp, "Fight reaction");
shot(reel, "Kung fu", [-3.72, 1.34, 2.09], [0, 0.91, 0.11]);
shot(reel, "Crawl", [-4.67, 0.93, 3.16], [0, 0.55, 1.46]);
shot(reel, "Jump rope", [-2.08, 1.22, 4.6], [0, 1.04, 0]);
shot(reel, "Water entry", [-6.5, 2.57, 3.26], [0, 1.35, 0.89]);
shot(reel, "5 m platform", [-13.63, 4.05, 5.05], [0, 3.57, 1.11]);
let sky = shot(
  reel,
  "Parachute",
  [-6.66, 2.46, 8.42],
  [0, 2.12, 0],
  { height: 36 },
  true,
);
sky.set = "Studio";
sky.to = [-8, 1.48, 7];
sky.endAim = [0, 2.1, 0];
// A night street: one walks up to an unseen glass wall and presses; one turns head first and walks off.
let bump = shot(reel, "Glass bump", [-2.4, 1.62, 4.1], [0, 1.45, 1.4], {
  distance: 2,
  steps: 3,
  slide: 0.25,
});
Object.assign(bump, { set: "Street", light: "Moonlight", stop: 2.8 });
bump.items[0].look = { preset: "Nik" };
let turn = shot(reel, "Turn", [-3.1, 1.5, 3.3], [0, 1.25, 0.5], {
  turn: 140,
  steps: 2,
  away: 1.5,
});
turn.items[0].look = { preset: "Mila" };
for (const [name, p] of [
  ["race", race],
  ["stunts", reel],
]) {
  writeFileSync("dist/" + name + ".json", JSON.stringify(validate(p), null, 2));
  console.log(name, p.shots.map((s) => s.name + " " + s.duration).join(", "));
}
