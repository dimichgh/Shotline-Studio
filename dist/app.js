import { check as checkDraft } from "./check.js";
import {
  actions,
  limits,
  assignAction,
  duration as actionDuration,
} from "./actions.js";
import { lab } from "./lab.js";
import { brief, sceneTime } from "./cine.js";
import { geometryPass } from "./scene.js";
import {
  validateCine,
  sample,
  cameraData,
  report,
  applyLook,
  frameAction,
  compose,
  opticsFor,
} from "./cine.js";
import { catalog, bodies, glass, moves, framing, stocks } from "./catalog.js";
import { sets, lights, lookPresets } from "./world.js";
import * as audio from "./sound.js";
import { composite } from "./effects.js";
import {
  actionAudio,
  moods,
  controls,
  poses,
  effects,
  tracks,
  cue,
  presets,
  faceAt,
  position, heading,
} from "./performance.js";
import {
  demo,
  clone,
  item,
  validate,
  ratio,
  total,
  start,
  locate,
  bounds,
} from "./model.js";
import { render, ground, project, pickFocus, navigation } from "./scene.js";
import { kits, pieces, presets as worlds, worldOf, baseOf } from "./env.js";
import * as basicsKit from "./env-basics.js";
import {
  playable,
  front,
  startState,
  step,
  walker,
  liveTime,
  sampleOf,
  resample,
  commit,
  viewShot,
  framing as liveFraming,
  orbit,
  fly,
  flyFrom,
  flyView,
  setCamera,
  addCamera,
  swapTake,
  cameras,
  gridLayout,
} from "./play.js";
import { Muxer, ArrayBufferTarget } from "./mux.js";
const $ = (id) => document.getElementById(id),
  ic = (n) => '<i data-lucide="' + n + '"></i>',
  icons = () => lucide.createIcons(),
  esc = (x) =>
    String(x)
      .replaceAll("&", "&amp;")
      .replaceAll('"', "&quot;")
      .replaceAll("<", "&lt;"),
  pad = (x) => String(x).padStart(2, "0"),
  button = (id, label, cls = "outline") =>
    '<button id="' + id + '" class="' + cls + '">' + label + "</button>",
  on = (id, fn) => ($(id).onclick = fn);
let picking = false,
  p = clone(demo),
  i = 0,
  t = 0,
  tab = "Camera",
  view = "Camera",
  idx = 0,
  playing = false,
  loop = false,
  draw = false,
  tool = "Arrow",
  color = "#ffda52",
  guides = 0,
  history = [],
  future = [],
  busy = false,
  photos = {},
  thumbs = [],
  timer,
  game = null, // Play mode state while the Play view is open
  notice;
const shot = () => p.shots[i],
  now = () => start(p, i) + t * shot().duration,
  dialog = document.querySelector("dialog");
function toast(msg) {
  clearTimeout(notice);
  $("toast").textContent = msg;
  $("toast").hidden = false;
  notice = setTimeout(() => ($("toast").hidden = true), 3500);
}
function modal(title, html) {
  pause();
  $("modal").innerHTML = "<h2>" + title + "</h2>" + html;
  dialog.showModal();
  icons();
}
on("close", () => dialog.close());
const db = await new Promise((resolve) => {
  try {
    let req = indexedDB.open("shotline", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("edits");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  } catch {
    resolve(null);
  }
});
const live =
  location.hostname === "127.0.0.1" &&
  new URLSearchParams(location.search).has("live");
let revision = 0,
  dirty = 0,
  sending = false,
  conflict = false;
async function request(path, data) {
  let r = await fetch(
    "/api/" + path,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {},
  );
  let body = await r.json();
  if (!r.ok) throw Error(body.error);
  return body;
}
function status() {
  if (live) $("saved").textContent = "Live · r" + revision;
}
async function push() {
  dirty++;
  if (sending || conflict) return;
  sending = true;
  try {
    while (dirty) {
      let n = dirty;
      $("saved").textContent = "Syncing…";
      let response = await request("live", { revision, project: p });
      revision = response.revision;
      dirty -= n;
      status();
    }
  } catch (e) {
    conflict = true;
    $("saved").textContent = "Sync paused";
    modal(
      "Live edit conflict",
      "<p>" +
        esc(e.message) +
        " Your changes remain in this window. Save them before reloading the shared copy.</p>" +
        button("backup", "Download my edits", "wide outline") +
        button("reload", "Reload shared project", "primary wide"),
    );
    on("backup", () => download(p.name + ".json", json(p)));
    on("reload", () => location.reload());
  } finally {
    sending = false;
  }
}
async function pull() {
  if (
    !live ||
    conflict ||
    dirty ||
    busy ||
    playing ||
    game?.rec ||
    game?.review ||
    dialog.open ||
    ["TEXTAREA", "INPUT", "SELECT"].includes(document.activeElement.tagName)
  )
    return;
  let before = revision;
  try {
    let info = await request("info");
    if (info.revision === revision) {
      status();
      return;
    }
    let state = await request("live"),
      project = validate(state.project);
    await preload(project);
    if (
      revision !== before ||
      dirty ||
      busy ||
      playing ||
      game?.rec ||
      game?.review ||
      dialog.open ||
      ink.hasPointerCapture?.(1)
    )
      return;
    p = project;
    revision = state.revision;
    history = [];
    future = [];
    refresh();
    status();
  } catch {
    $("saved").textContent = "Reconnecting…";
  }
}
if (live) {
  let state = await request("live");
  revision = state.revision;
  p = validate(state.project);
  status();
} else if (!location.search.includes("cli")) {
  try {
    p = validate(await (await fetch("./beacon.json")).json());
  } catch {}
}

if (!live && db && !location.search.includes("cli"))
  await new Promise((ok) => {
    let r = db.transaction("edits").objectStore("edits").get("project");
    r.onsuccess = () => {
      try {
        p = validate(r.result);
      } catch {}
      ok();
    };
    r.onerror = ok;
  });
function save() {
  if (live) {
    push();
    return;
  }
  if (!db || location.search.includes("cli")) return;
  $("saved").textContent = "Saving…";
  let r = db
    .transaction("edits", "readwrite")
    .objectStore("edits")
    .put(p, "project");
  r.onsuccess = () => {
    $("saved").innerHTML = ic("cloud-check") + " Saved";
    icons();
  };
  r.onerror = () => ($("saved").textContent = "Save failed");
}
function remember() {
  pause();
  history.push([clone(p), i, t]);
  if (history.length > 40) history.shift();
  future = [];
}
function change(fn) {
  if (busy) return;
  if (game?.rec) {
    toast("Stop the take first (R or Esc).");
    return panel();
  }
  if (game) game.review = null;
  remember();
  try {
    fn();
    validate(p);
    refresh();
    save();
  } catch (e) {
    [p, i, t] = history.pop();
    toast(e.message);
    refresh();
  }
}
function undo(a, b) {
  if (!a.length || busy || game?.rec) return;
  if (game) game.review = null;
  pause();
  b.push([p, i, t]);
  [p, i, t] = a.pop();
  refresh();
  save();
}
on("undo", () => undo(history, future));
on("redo", () => undo(future, history));
async function preload(pr) {
  await audio.prepare(pr);
  await Promise.all(
    pr.shots
      .filter((s) => s.plate)
      .map(async (s) => {
        if (photos[s.plate]) return;
        let im = new Image();
        im.src = s.plate;
        await im.decode();
        photos[s.plate] = im;
      }),
  );
}
await preload(p);
function strokes(c, marks, mask = false) {
  let { width: w, height: h } = c.canvas;
  c.save();
  c.lineWidth = Math.max(2, w / 350);
  c.lineCap = c.lineJoin = "round";
  for (let m of marks) {
    if (mask && m.tool !== "Mask") continue;
    let pts = m.points.map(([x, y]) => [x * w, y * h]);
    c.strokeStyle = c.fillStyle = mask ? "white" : m.color;
    c.beginPath();
    c.moveTo(...pts[0]);
    for (let pt of pts.slice(1)) c.lineTo(...pt);
    if (m.tool === "Mask") {
      c.closePath();
      c.globalAlpha = mask ? 1 : 0.3;
      c.fill();
      c.globalAlpha = 1;
    }
    c.stroke();
    if (["Path", "Arrow"].includes(m.tool) && pts.length > 1) {
      let [x, y] = pts.at(-1),
        [a, b] = pts.at(-2),
        r = Math.atan2(y - b, x - a);
      c.beginPath();
      for (let d of [-0.52, 0.52]) {
        c.moveTo(x, y);
        c.lineTo(
          x - w * 0.02 * Math.cos(r + d),
          y - w * 0.02 * Math.sin(r + d),
        );
      }
      c.stroke();
    }
  }
  c.restore();
}
function frame(canvas, s, f, w, plan = false, marks = false, quick = false) {
  let h = Math.round(w / ratio(p) / 2) * 2;
  canvas.width = w;
  canvas.height = h;
  let c = canvas.getContext("2d");
  c.fillStyle = "#13141a";
  c.fillRect(0, 0, w, h);
  if (s.set === "Plate" && photos[s.plate] && !plan) {
    let im = photos[s.plate],
      k = Math.max(w / im.width, h / im.height);
    c.drawImage(
      im,
      (w - im.width * k) / 2,
      (h - im.height * k) / 2,
      im.width * k,
      im.height * k,
    );
  }
  const cine = s.cine || {},
    readout = cine.readout ?? bodies[cine.body]?.readout ?? 0;
  let samples =
    plan || quick || !cine.shutter
      ? 1
      : Math.max(1, Math.round(cine.motionSamples ?? 4));
  let bands = plan || quick || readout === 0 ? 1 : playing ? 2 : 6;
  if (playing) samples = Math.min(samples, 2);
  if (bands * samples === 1) c.drawImage(render(s, f, p, w, h, plan), 0, 0);
  else {
    const count = Math.max(samples, bands),
      buffer = cv();
    buffer.width = w;
    buffer.height = h;
    const target = buffer.getContext("2d");
    // Accumulate time samples with a scanline-dependent exposure window.
    const shutter = (cine.shutter || 0) / 360;
    const extent = shutter + readout,
      nt = count + (shutter > 0 && readout > 0 ? 2 : 0);
    const weights = new Array(bands).fill(0);
    for (let n = 0; n < nt; n++) {
      const delta = ((n + 0.5) / nt - 0.5) * extent;
      let texture = render(
        s,
        Math.max(0, Math.min(1, f + delta / (p.fps * s.duration))),
        p,
        w,
        h,
      );
      for (let b = 0; b < bands; b++) {
        let center = ((b + 0.5) / bands - 0.5) * readout,
          d = Math.abs(delta - center);
        if (d > Math.max(shutter * 0.5, (extent / nt) * 0.501)) continue;
        let y = Math.floor((h * b) / bands),
          rows = Math.floor((h * (b + 1)) / bands) - y;
        target.globalAlpha = 1 / ++weights[b];
        target.drawImage(texture, 0, y, w, rows, 0, y, w, rows);
      }
    }
    c.drawImage(buffer, 0, 0);
  }
  if (!plan) composite(c, s, f);
  if (marks) strokes(c, s.marks);
  return canvas;
}
const cv = () => document.createElement("canvas");
function tc(sec) {
  let n = Math.round(sec * p.fps);
  return [
    Math.floor(n / p.fps / 3600),
    Math.floor(n / p.fps / 60) % 60,
    Math.floor(n / p.fps) % 60,
    n % p.fps,
  ]
    .map(pad)
    .join(":");
}
function overlay() {
  let a = $("ink"),
    c = a.getContext("2d"),
    w = (a.width = $("screen").width),
    h = (a.height = $("screen").height);
  if (view === "Camera") {
    if (guides) {
      c.strokeStyle = "#ffffff88";
      c.lineWidth = 1.5;
      if (guides === 1)
        for (let v of [1 / 3, 2 / 3]) {
          c.beginPath();
          c.moveTo(w * v, 0);
          c.lineTo(w * v, h);
          c.moveTo(0, h * v);
          c.lineTo(w, h * v);
          c.stroke();
        }
      else
        for (let v of [0.05, 0.1])
          c.strokeRect(w * v, h * v, w * (1 - v * 2), h * (1 - v * 2));
    }
    if (!playing) strokes(c, shot().marks);
  }
}
function clock() {
  $("time").textContent = tc(now());
  if ($("head")) $("head").style.left = (now() / total(p)) * 100 + "%";
}
function paint() {
  if (view === "Play") return clock(); // Play mode draws on its own frames
  if (view === "Cameras") {
    paintCameras();
    return clock();
  }
  let a = $("monitor"),
    w = Math.max(
      1,
      Math.min(a.clientWidth - 28, (a.clientHeight - 20) * ratio(p)),
    );
  $("frame").style.cssText = "width:" + w + "px;height:" + w / ratio(p) + "px";
  frame(
    $("screen"),
    shot(),
    t,
    Math.max(320, Math.min(playing ? 854 : 1440, Math.round(w * 1.65))),
    view === "Overhead",
  );
  overlay();
  clock();
}
function tabs(id, choices, value, fn) {
  $(id).innerHTML = choices
    .map(
      ([name, icon]) =>
        '<button class="' +
        (value === name ? "active" : "") +
        '">' +
        (icon ? ic(icon) : "") +
        name +
        "</button>",
    )
    .join("");
  [...$(id).children].forEach((b, n) => (b.onclick = () => fn(choices[n][0])));
}
function list() {
  let shots = p.shots;
  $("count").textContent = shots.length;
  $("shots").innerHTML = shots
    .map(
      (s, n) =>
        '<button draggable="true" class="' +
        (n === i ? "active" : "") +
        '"><img src="' +
        thumbs[n] +
        '"><span><small>SHOT ' +
        pad(n + 1) +
        "</small><b>" +
        esc(s.name) +
        "</b><small>" +
        s.duration +
        " s · " +
        s.lens +
        " mm</small></span></button>",
    )
    .join("");
  [...$("shots").children].forEach((b, n) => {
    b.onclick = () => select(n);
    b.ondragstart = (e) => e.dataTransfer.setData("text/plain", n);
    b.ondragover = (e) => e.preventDefault();
    b.ondrop = (e) => {
      e.preventDefault();
      let j = Number(e.dataTransfer.getData("text/plain"));
      if (p.shots[j])
        change(() => {
          p.shots.splice(n, 0, p.shots.splice(j, 1)[0]);
          i = n;
          t = 0;
        });
    };
  });
  timeline();
}
function timeline() {
  let len = total(p),
    inc =
      [0.25, 0.5, 1, 2, 5, 10, 20, 30, 60, 120, 600, 3600, 7200].find(
        (v) => (v * $("zoom").value * innerWidth) / len >= 70,
      ) || 7200;
  $("timeline").style.width = 100 * $("zoom").value + "%";
  $("lane").textContent = lane === "Audio" ? "Picture" : "Audio";
  $("timeline").classList.toggle("audio", lane === "Audio");
  $("details").textContent = tc(len) + "  ·  " + p.fps + " fps  ·  " + p.aspect;
  $("timeline").innerHTML =
    '<div id="ruler" style="--tick:' +
    (inc / len) * 20 +
    '%">' +
    Array.from(
      { length: Math.ceil(len / inc) },
      (_, n) =>
        '<span style="width:' +
        (inc / len) * 100 +
        '%;flex:none;overflow:hidden">' +
        tc(n * inc).slice(3, 8) +
        "</span>",
    ).join("") +
    '</div><div id="clips">' +
    p.shots
      .map(
        (s, n) =>
          '<div class="clip ' +
          (n === i ? "active" : "") +
          '" style="width:' +
          (100 * s.duration) / len +
          "%;background-image:url(" +
          thumbs[n] +
          ')"><span>' +
          pad(n + 1) +
          " &nbsp; " +
          esc(s.name) +
          "</span></div>",
      )
      .join("") +
    '</div><div id="motions">' +
    p.shots
      .map(
        (s) =>
          '<div class="motion" style="width:' +
          (100 * s.duration) / len +
          '%">' +
          ic("diamond") +
          (s.cine?.moves?.length
            ? s.cine.moves.map((m) => esc(m.name)).join(" + ")
            : s.cine?.keys?.length
              ? "Bézier path"
              : s.ease === "Hold"
                ? "Locked"
                : s.endFocus - s.focus > 3
                  ? "Rack focus"
                  : s.from[1] - s.to[1] > 1
                    ? "Crane down"
                    : Math.abs(s.from[0] - s.aim[0]) > 3
                      ? "Tracking"
                      : s.from.join() !== s.to.join()
                        ? "Dolly"
                        : s.lens !== s.endLens
                          ? "Zoom"
                          : "Static") +
          " · " +
          s.duration +
          "s</div>",
      )
      .join("") +
    "</div>" +
    (lane === "Audio" ? lanes() : "") +
    '<div id="head"></div>';
  icons();
}
function refresh() {
  i = Math.min(i, p.shots.length - 1);
  idx = Math.max(0, Math.min(idx, shot().items.length - 1));
  $("project").innerHTML = esc(p.name) + ic("chevron-down");
  $("undo").disabled = !history.length;
  $("redo").disabled = !future.length;
  $("delete").disabled = p.shots.length === 1;
  thumbs = p.shots.map((s) =>
    frame(cv(), s, 0, 320).toDataURL("image/jpeg", 0.9),
  );
  list();
  panel();
  paint();
  icons();
}
function select(n, f = 0) {
  pause();
  i = Math.max(0, Math.min(p.shots.length - 1, n));
  t = f;
  idx = 0;
  highlight();
  paint();
}
function highlight() {
  if ($("shots").children[i] && innerWidth > 740) {
    let a = $("shots"),
      b = a.children[i];
    if (
      b.offsetTop + b.offsetHeight - a.offsetTop >
        a.scrollTop + a.clientHeight ||
      b.offsetTop - a.offsetTop < a.scrollTop
    )
      a.scrollTop = b.offsetTop - a.offsetTop;
  }
  [...$("shots").children].forEach((b, n) =>
    b.classList.toggle("active", n === i),
  );
  [...$("clips").children].forEach((b, n) =>
    b.classList.toggle("active", n === i),
  );
  panel();
}
$("zoom").oninput = () => {
  timeline();
  paint();
};
function seek(sec) {
  if (!Number.isFinite(sec)) throw Error("Expected finite seconds");
  let last = i;
  [i, t] = locate(p, Math.max(0, Math.min(total(p), sec)));
  if (last !== i) {
    idx = 0;
    highlight();
  }
  paint();
}
$("timeline").onpointerdown = (e) => {
  pause();
  let target = e.target.closest("[data-clip]");
  if (target) {
    trackIndex = +target.dataset.clip;
    tab = "Sound";
    let n = +target.dataset.shot;
    select(
      n,
      Math.min(1, p.shots[n].audio[trackIndex].start / p.shots[n].duration),
    );
    return;
  }
  let el = $("timeline");
  el.setPointerCapture(e.pointerId);
  let move = (e) =>
    seek(
      Math.round(
        ((e.clientX - el.getBoundingClientRect().left) / el.clientWidth) *
          total(p) *
          p.fps,
      ) / p.fps,
    );
  move(e);
  el.onpointermove = move;
  el.onlostpointercapture = () => (el.onpointermove = null);
};
function pause() {
  if (!playing && $("play").children.length) return;
  playing = false;
  audio.stop();
  $("play").innerHTML = ic("play");
  $("play").title = "Play (Space)";
  icons();
}
on("play", () => {
  if (game?.rec) return;
  if (playing) {
    pause();
    paint();
    return;
  }
  playing = true;
  $("play").innerHTML = ic("pause");
  icons();
  let offset = now() >= total(p) ? 0 : now();
  let base = audio.listen(p, offset) - offset * 1000;
  function step() {
    if (!playing) return;
    let sec = (performance.now() - base) / 1000;
    if (sec >= total(p)) {
      if (loop) (base = audio.listen(p, 0)), (sec = 0);
      else pause();
    }
    seek(sec);
    if (playing) requestAnimationFrame(step);
  }
  step();
});
on("loop", () => {
  loop = !loop;
  $("loop").classList.toggle("active", loop);
});
on("prev", () => select(i - 1));
on("next", () => select(i + 1));
for (let [id, d] of [
  ["back", -1],
  ["forward", 1],
])
  on(id, () => {
    pause();
    seek(now() + d / p.fps);
  });
on("add", () =>
  change(() => {
    let s = clone(shot());
    s.name = "New shot";
    if (s.cine) {
      let end = sample(s, 1, ratio(p), p.sensor);
      Object.assign(s, {
        to: end.pos,
        endAim: end.aim,
        endLens: Math.min(300, Math.max(8, end.lens)),
        endFocus: Math.max(0.1, Math.min(500, end.focus)),
        roll: (((end.roll % 360) + 540) % 360) - 180,
      });
      for (let o of s.items) {
        o.end = position(o, end.st);
        if (o.turns || o.endYaw != null) o.endYaw = ((heading(o, end.st) % 360) + 540) % 360 - 180;
        delete o.turns;
      }
      s.cine.moves = [];
      s.cine.keys = [];
      s.cine.rig = "Tripod";
      delete s.cine.freeze;
      delete s.takes;
    }
    s.audio = [];
    s.fx = [];
    s.from = clone(s.to);
    s.aim = clone(s.endAim);
    s.focus = s.endFocus;
    s.lens = s.endLens;
    s.marks = [];
    s.prompt = "";
    s.items.forEach((o) => {
      if (o.keys?.length) {
        o.face = faceAt(o, 1);
        o.keys = [];
        o.mood = "Neutral";
      }
      if (o.turns) o.yaw = ((heading(o, 1) % 360) + 540) % 360 - 180;
      else if (o.endYaw != null) o.yaw = o.endYaw;
      delete o.turns;
      if (o.action) {
        if (!s.cine) o.end = position(o, 1);
        delete o.action;
      }
      o.pos = clone(o.end);
      o.path = [];
    });
    p.shots.splice(++i, 0, s);
    t = 0;
  }),
);
on("copy", () =>
  change(() => {
    let s = clone(shot());
    s.name += " copy";
    p.shots.splice(++i, 0, s);
    t = 0;
  }),
);
on("delete", () =>
  change(() => {
    p.shots.splice(i, 1);
    i = Math.min(i, p.shots.length - 1);
    t = 0;
  }),
);
on("split", () => {
  let a = shot();
  if (Math.min(t, 1 - t) * a.duration < 0.25)
    return toast("Choose a point at least ¼ second from either cut.");
  if (a.cine?.moves?.length || a.cine?.keys?.length || a.cine?.freeze != null)
    return toast(
      "Split the base shot before adding a camera path or movement stack.",
    );
  if (a.items.some((o) => o.action))
    return toast("Duplicate the action shot to create another camera angle.");
  if (a.items.some((o) => o.path.length))
    return toast("Clear motion paths before splitting.");
  change(() => {
    let b = clone(a),
      q = a.ease === "Hold" ? 0 : a.ease === "Smooth" ? t * t * (3 - 2 * t) : t;
    function cut(a, b, k, l, r) {
      let v = Array.isArray(a[k])
        ? a[k].map((x, j) => x + (a[l][j] - x) * r)
        : a[k] + (a[l] - a[k]) * r;
      a[l] = v;
      b[k] = clone(v);
    }
    for (let [k, l] of [
      ["from", "to"],
      ["aim", "endAim"],
      ["focus", "endFocus"],
      ["lens", "endLens"],
    ])
      cut(a, b, k, l, q);
    a.items.forEach((o, j) => cut(o, b.items[j], "pos", "end", t));
    let splitTime = a.duration * t;
    b.audio = (b.audio || [])
      .filter((c) => c.start >= splitTime)
      .map((c) => ({ ...c, start: c.start - splitTime }));
    a.audio = (a.audio || []).filter((c) => c.start < splitTime);
    b.fx = (b.fx || [])
      .filter((c) => c.start + c.duration > splitTime)
      .map((c) => ({
        ...c,
        start: Math.max(0, c.start - splitTime),
        duration: c.duration - Math.max(0, splitTime - c.start),
      }));
    for (let [j, o] of a.items.entries())
      if (o.keys?.length) {
        let values = faceAt(o, t),
          other = b.items[j];
        other.face = values;
        other.mood = "Neutral";
        other.keys = other.keys
          .filter((k) => k.at > t)
          .map((k) => ({ ...k, at: (k.at - t) / (1 - t) }));
        o.keys = [
          ...o.keys
            .filter((k) => k.at < t)
            .map((k) => ({ ...k, at: k.at / t })),
          { at: 1, values },
        ];
      }
    b.duration *= 1 - t;
    a.duration *= t;
    b.name += " B";
    b.marks = a.marks
      .filter((m) => m.at >= t)
      .map((m) => ({ ...m, at: (m.at - t) / (1 - t) }));
    a.marks = a.marks
      .filter((m) => m.at < t)
      .map((m) => ({ ...m, at: m.at / t }));
    p.shots.splice(++i, 0, b);
    t = 0;
  });
});
const title = (n, icon) => '<div class="title">' + ic(icon) + n + "</div>";
let binds = [];
function field(o, k, label, options) {
  let v = o[k],
    id = (o.shots ? "projectField" : "field") + binds.length;
  binds.push(
    () =>
      ($(id).onchange = (e) =>
        change(() => {
          let x = e.target.value;
          o[k] = typeof v === "number" ? Number(x) : x;
          if (k === "lens" && o.endLens === v) o.endLens = o.lens;
          if (k === "focus" && o.endFocus === v) o.endFocus = o.focus;
          if ((k === "focus" || k === "endFocus") && o.cine)
            o.cine.focusMode = "Manual";
        })),
  );
  let attr = ' id="' + id + '" aria-label="' + label + '"';
  return (
    '<label class="row">' +
    label +
    (options
      ? "<select" +
        attr +
        ">" +
        options
          .map(
            (x) =>
              "<option " + (v === x ? "selected" : "") + ">" + x + "</option>",
          )
          .join("") +
        "</select>"
      : k === "prompt"
        ? '</label><textarea rows="5"' + attr + ">" + esc(v) + "</textarea>"
        : "<input" +
          attr +
          ' type="' +
          (typeof v === "number" ? 'number" step="any' : "text") +
          '" value="' +
          esc(typeof v === "number" ? +v.toFixed(4) : v) +
          '">') +
    "</label>"
  );
}
function vec(o, k, label) {
  return (
    '<div class="row">' +
    label +
    '</div><div class="triple">' +
    o[k].map((v, n) => field(o[k], n, "XYZ"[n])).join("") +
    "</div>"
  );
}
let lane = "Picture",
  trackIndex = 0,
  fxIndex = 0,
  faceIndex = -1;
function selectBox(id, options, selected, callback) {
  binds.push(() => ($(id).onchange = (e) => callback(e.target.value)));
  return (
    '<select class="wide" id="' +
    id +
    '">' +
    options
      .map(
        ([v, n]) =>
          '<option value="' +
          esc(v) +
          '" ' +
          (v === selected ? "selected" : "") +
          ">" +
          esc(n) +
          "</option>",
      )
      .join("") +
    "</select>"
  );
}
function control(label, value, min, max, step, commit) {
  let id = "slider" + binds.length;
  binds.push(() => {
    let el = $(id);
    el.oninput = () => ($(id + "out").textContent = el.value);
    el.onchange = () => change(() => commit(+el.value));
  });
  return (
    '<label class="slider">' +
    label +
    '<input id="' +
    id +
    '" type="range" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '" value="' +
    value +
    '"><output id="' +
    id +
    'out">' +
    (+value).toFixed(2) +
    "</output></label>"
  );
}
function actPanel(s) {
  let cast = s.items
    .map((o, n) => [n, (o.name || o.type) + " " + (n + 1)])
    .filter(([n]) => s.items[n].type === "Actor");
  if (!cast.length) {
    binds.push(() =>
      on("addActor", () =>
        change(() => {
          idx = s.items.length;
          s.items.push(item("Actor"));
        }),
      ),
    );
    return (
      title("Facial performance", "smile") +
      "<p>Add an unhelmeted Actor for facial keyframes, gaze and body poses.</p>" +
      button("addActor", "Add actor", "primary wide")
    );
  }
  if (s.items[idx]?.type !== "Actor") idx = cast[0][0];
  let o = s.items[idx],
    key = o.keys?.[faceIndex],
    target = key || o,
    values = (key ? key.values : o.face) || {};
  if (!key) faceIndex = -1;
  let h =
    title("Performance", "drama") +
    selectBox("cast", cast, idx, (v) => {
      idx = +v;
      faceIndex = -1;
      panel();
    }) +
    selectBox(
      "pose",
      poses.map((x) => [x, x]),
      o.pose || "Idle",
      (v) =>
        change(() => {
          delete o.action;
          o.pose = v;
        }),
    );
  h +=
    title("Body action", "activity") +
    selectBox(
      "bodyAction",
      ["None", ...Object.keys(actions)].map((x) => [
        x,
        x === "None" ? "Pose and path" : x,
      ]),
      o.action?.kind || "None",
      (kind) =>
        change(() => {
          assignAction(s, o, kind);
          if (s.audio?.some((c) => c.actionCue && c.actor === idx))
            actionAudio(s, idx);
          t = 0;
        }),
    );
  if (o.action) {
    const a = o.action;
    const labels = {
      height: "Height · m",
      distance: "Travel · m",
      tread: "Tread · m",
      rise: "Rise · m",
      period: "Period · s",
      finish: "Finish · s",
      delay: "Start delay · s",
      deploy: "Open at · s",
      lane: "Lane",
      steps: "Steps",
      cycles: "Cycles",
      count: "Count",
      hesitate: "Hesitate · s",
      last: "Last step · m",
      bump: "Real bump (0/1)",
      stare: "Stare · s",
      touches: "Touches",
      push: "Push · s",
      spread: "Spread · m",
      glance: "Glance · s",
      gaze: "Gaze · °",
      frost: "Frost (0/1)",
      press: "Face pressed · s",
      back: "Draw back (0/1)",
      palms: "Palms on glass (0/1)",
      slide: "Palms slide · m",
      hold: "Palms hold · s",
      leave: "Turn away (0/1)",
      turn: "Turn · °",
      away: "Walk away · m",
      skip: "Start into action · s",
    };
    if (a.kind === "Glass bump") labels.distance = "Glass at · m";
    for (const k of Object.keys(actions[a.kind])) {
      if (a.kind === "5 m platform" && k === "height") continue;
      h += control(labels[k], a[k], ...limits(a.kind, k), (v) => {
        a[k] = v;
        // Glass bump and Turn run across cuts (skip): the shot keeps its cut length.
        if (!["Glass bump", "Turn"].includes(a.kind))
          s.duration = Math.max(s.duration, actionDuration(a));
        if (s.audio?.some((c) => c.actionCue && c.actor === idx))
          actionAudio(s, idx);
      });
    }
    h +=
      "<p>Action starts at the opening position and follows the actor’s facing. Choose Pose and path to restore blocking.</p>" +
      button(
        "fitAction",
        "Fit shot · " + actionDuration(a).toFixed(2) + " s",
        "outline wide",
      ) +
      button("frameAction", "Frame whole action", "outline wide") +
      button("soundAction", "Sync action sounds", "outline wide") +
      button(
        "trackAction",
        s.follow === idx ? "Stop following" : "Follow action",
        "outline wide",
      );
    binds.push(() => {
      on("frameAction", () => change(() => frameAction(s, p, idx)));
      on("soundAction", () => change(() => actionAudio(s, idx)));
      on("fitAction", () =>
        change(() => {
          s.duration = Math.max(
            ...s.items
              .filter((x) => x.action)
              .map((x) => actionDuration(x.action)),
          );
          t = 0;
        }),
      );
      on("trackAction", () =>
        change(() => {
          if (s.follow === idx) delete s.follow;
          else s.follow = idx;
        }),
      );
    });
  }
  h +=
    button("portrait", "Frame face", "outline wide") +
    "<hr>" +
    title("Expression", "smile");
  h += selectBox(
    "keys",
    [
      [-1, "Opening expression"],
      ...(o.keys || []).map((k, n) => [
        n,
        tc(k.at * s.duration) + " · " + k.mood,
      ]),
    ],
    faceIndex,
    (n) => {
      faceIndex = +n;
      t = o.keys?.[faceIndex]?.at ?? 0;
      panel();
      paint();
    },
  );
  h += selectBox(
    "mood",
    Object.keys(moods).map((x) => [x, x]),
    target.mood || "Neutral",
    (v) =>
      change(() => {
        target.mood = v;
        if (key) key.values = {};
        else o.face = {};
      }),
  );
  h +=
    button("key", "Set key at playhead", "primary wide") +
    (key ? button("delKey", "Remove key", "wide") : "");
  binds.push(() => {
    on("portrait", () =>
      change(() => {
        let a = (o.yaw * Math.PI) / 180,
          dir = [Math.sin(a), 0, Math.cos(a)],
          center = o.pos.map((x, n) => x + (n === 1 ? 1.634 * o.scale : 0));
        s.aim = center;
        s.endAim = [...center];
        s.from = center.map((x, n) => x + dir[n] * 1.3 * o.scale);
        s.to = [...s.from];
        s.focus = s.endFocus = 1.205 * o.scale;
        s.lens = s.endLens = Math.min(
          120,
          (p.sensor * 1.3) / (0.38 * ratio(p)),
        );
        s.follow = idx;
        t = 0;
      }),
    );
    on("key", () =>
      change(() => {
        let at = Math.round(t * 100000) / 100000,
          k = { at, mood: target.mood || "Neutral", values: clone(values) };
        o.keys = [...(o.keys || []).filter((v) => v.at !== at), k].sort(
          (a, b) => a.at - b.at,
        );
        faceIndex = o.keys.indexOf(k);
      }),
    );
    if (key)
      on("delKey", () =>
        change(() => {
          o.keys.splice(faceIndex, 1);
          faceIndex = -1;
        }),
      );
  });
  h += title("Face controls", "scan-face");
  for (let k of controls)
    h += control(
      k,
      values[k] ?? moods[target.mood || "Neutral"][k] ?? 0,
      [
        "smile",
        "brow",
        "inner",
        "asym",
        "lookX",
        "lookY",
        "tilt",
        "turn",
        "nod",
        "sneer",
      ].includes(k)
        ? -1
        : 0,
      1,
      0.01,
      (v) => {
        if (key) (key.values ??= {})[k] = v;
        else (o.face ??= {})[k] = v;
      },
    );
  h += title("Joint offsets · °", "person-standing");
  for (let side of ["left", "right"])
    for (let part of ["Arm", "Elbow", "Leg", "Knee"]) {
      let k = side + part;
      h += control(
        k,
        o.joints?.[k] || 0,
        -180,
        180,
        1,
        (v) => ((o.joints ??= {})[k] = v),
      );
    }
  return h;
}
function soundPanel(s) {
  let clips = s.audio || [],
    h = title("Add audio", "audio-lines");
  h +=
    '<div class="actions">' +
    presets
      .filter((x) => !["Voice", "File"].includes(x))
      .map((kind) => button("s" + kind, kind, "pill"))
      .join("") +
    "</div>" +
    button("importSound", "Import audio file", "wide outline") +
    button(
      "voice",
      live ? "Generate dialogue" : "Add recorded dialogue",
      "wide primary",
    );
  function add(c) {
    change(() => {
      trackIndex = clips.length;
      (s.audio ??= []).push(c);
      lane = "Audio";
    });
  }
  function fileInput(track) {
    pick("audio/*", async (f) => {
      let reader = new FileReader(),
        data = await new Promise((ok, fail) => {
          reader.onload = () => ok(reader.result);
          reader.onerror = fail;
          reader.readAsDataURL(f);
        });
      let duration = await audio.measure(data);
      add({
        ...cue(track, t * s.duration, duration),
        actor: track === "Dialogue" && s.items[idx] ? idx : -1,
        kind: "File",
        source: data,
        text: f.name,
      });
    });
  }
  binds.push(() => {
    for (let kind of presets.filter((x) => !["Voice", "File"].includes(x)))
      on("s" + kind, () => {
        let track = ["Score", "Drone"].includes(kind)
          ? "Music"
          : kind === "Wind"
            ? "Ambience"
            : kind === "Footsteps"
              ? "Foley"
              : "Effects";
        add({
          ...cue(track, t * s.duration, Math.max(0.1, (1 - t) * s.duration)),
          kind,
          actor: kind === "Footsteps" && s.items[idx] ? idx : -1,
        });
      });
    on("importSound", () => fileInput("Effects"));
    on("voice", () => {
      if (!live) return fileInput("Dialogue");
      modal(
        "Generate dialogue",
        '<textarea id="line" rows="4" placeholder="Enter dialogue"></textarea><label class="row">System voice<input id="speaker" placeholder="Default"></label><label class="row">Words per minute<input type="number" id="wpm" value="162"></label><p>The selected subject drives the voice position. The shot extends to fit the line.</p>' +
          button("speak", "Generate & insert", "primary wide") +
          '<p id="voiceError"></p>',
      );
      on("speak", async () => {
        try {
          $("speak").disabled = true;
          let v = await request("voice", {
            text: $("line").value,
            voice: $("speaker").value,
            rate: +$("wpm").value,
          });
          await audio.measure(v.source);
          let c = {
            ...cue("Dialogue", t * s.duration),
            actor: s.items[idx] ? idx : -1,
            ...v,
          };
          dialog.close();
          change(() => {
            trackIndex = clips.length;
            (s.audio ??= []).push(c);
            s.duration = Math.max(s.duration, c.start + c.duration + 0.2);
            lane = "Audio";
          });
        } catch (e) {
          $("voiceError").textContent = e.message;
          $("speak").disabled = false;
        }
      });
    });
  });
  if (!live)
    h +=
      "<p>Use the local live studio for text-to-speech. Uploaded recordings also drive the mouth.</p>";
  if (!clips.length) return h;
  trackIndex = Math.min(trackIndex, clips.length - 1);
  let c = clips[trackIndex];
  h +=
    "<hr>" +
    title("Clip mixer", "sliders-horizontal") +
    selectBox(
      "audioClip",
      clips.map((x, n) => [n, x.track + " · " + (x.text || x.kind)]),
      trackIndex,
      (n) => {
        trackIndex = +n;
        panel();
      },
    );
  h +=
    field(c, "track", "Track", tracks) +
    field(c, "start", "Start · s") +
    field(c, "duration", "Duration · s") +
    selectBox(
      "spatial",
      [
        [-1, "Stereo · manual"],
        ...s.items.map((x, n) => [
          n,
          "Follow " + (x.name || x.type) + " " + (n + 1),
        ]),
      ],
      c.actor ?? -1,
      (v) =>
        change(() => {
          c.actor = +v;
          delete c.xyz;
        }),
    );
  for (let k of ["gain", "pan", "duck"])
    h += control(
      k,
      c[k] ?? 0,
      k === "pan" ? -1 : 0,
      k === "gain" ? 2 : 1,
      0.01,
      (v) => (c[k] = v),
    );
  h +=
    field(c, "fadeIn", "Fade in · s") +
    field(c, "fadeOut", "Fade out · s") +
    button("mute", c.mute ? "Unmute" : "Mute", "wide outline") +
    button("auto", "Key gain & pan here", "wide outline");
  h +=
    (c.automation || [])
      .map((a, n) =>
        button(
          "ak" + n,
          a.at.toFixed(2) + " s · " + a.gain + " / " + a.pan + " ×",
          "wide",
        ),
      )
      .join("") + button("removeSound", "Remove clip", "wide");
  binds.push(() => {
    on("mute", () => change(() => (c.mute = !c.mute)));
    on("removeSound", () => change(() => clips.splice(trackIndex, 1)));
    on("auto", () =>
      change(() => {
        let at = t * s.duration - c.start;
        if (at < 0 || at > c.duration)
          throw Error("Move the playhead inside the clip.");
        c.automation = [
          ...(c.automation || []).filter((a) => a.at !== at),
          { at, gain: c.gain, pan: c.pan },
        ].sort((a, b) => a.at - b.at);
      }),
    );
    (c.automation || []).forEach((a, n) =>
      on("ak" + n, () => change(() => c.automation.splice(n, 1))),
    );
  });
  return h;
}
function effectsPanel(s) {
  let fx = s.fx || [],
    h =
      title("Add effect", "sparkles") +
      '<div class="actions">' +
      effects
        .map((x) => button("fx" + effects.indexOf(x), x, "pill"))
        .join("") +
      "</div>";
  binds.push(() =>
    effects.forEach((kind, n) =>
      on("fx" + n, () =>
        change(() => {
          fxIndex = fx.length;
          (s.fx ??= []).push({
            kind,
            start: t * s.duration,
            duration: Math.max(
              0.1,
              Math.min(
                (1 - t) * s.duration,
                ["Explosion", "Flash", "Lightning", "Shake"].includes(kind)
                  ? 1
                  : s.duration,
              ),
            ),
            x: 0.5,
            y: 0.5,
            amount: 0.7,
          });
        }),
      ),
    ),
  );
  if (!fx.length) return h;
  fxIndex = Math.min(fxIndex, fx.length - 1);
  let x = fx[fxIndex];
  h +=
    "<hr>" +
    title("Layers", "layers") +
    selectBox(
      "layers",
      fx.map((a, n) => [n, n + 1 + " · " + a.kind]),
      fxIndex,
      (v) => {
        fxIndex = +v;
        panel();
      },
    );
  h += field(x, "start", "Start · s") + field(x, "duration", "Duration · s");
  for (let k of ["amount", "x", "y"])
    h += control(k, x[k], 0, k === "amount" ? 2 : 1, 0.01, (v) => (x[k] = v));
  binds.push(() => on("removeFx", () => change(() => fx.splice(fxIndex, 1))));
  return (
    h +
    button("removeFx", "Remove layer", "wide outline") +
    "<p>Position is normalized from the upper left. Weather, grain and shake cover the frame.</p>"
  );
}
function lanes() {
  let len = total(p);
  return tracks
    .map(
      (name, n) =>
        '<div class="soundLane lane' +
        n +
        '"><b>' +
        name +
        "</b><div>" +
        p.shots
          .map((s, j) =>
            (s.audio || [])
              .map((c, k) => {
                if (c.track !== name) return "";
                let at = start(p, j) + c.start;
                return (
                  '<button data-shot="' +
                  j +
                  '" data-clip="' +
                  k +
                  '" style="left:' +
                  (at / len) * 100 +
                  "%;width:" +
                  (c.duration / len) * 100 +
                  "%;opacity:" +
                  (c.mute ? 0.35 : 1) +
                  '">' +
                  esc(c.text || c.kind) +
                  "</button>"
                );
              })
              .join(""),
          )
          .join("") +
        "</div></div>",
    )
    .join("");
}

function panel() {
  tabs(
    "tabs",
    [["Camera"], ["Scene"], ["Direction"], ["Acting"], ["Sound"], ["Effects"]],
    tab,
    (x) => {
      tab = x;
      lane = x === "Sound" ? "Audio" : "Picture";
      timeline();
      paint();
      panel();
      $("panel").scrollTop = 0;
    },
  );
  let s = shot(),
    o = s.items[idx];
  binds = [];
  let html = "";
  if (tab === "Camera")
    html =
      button(
        "openLab",
        ic("aperture") + "Camera lab" + ic("sliders-horizontal"),
        "wide",
      ) +
      '<div class="labSummary">' +
      esc(
        [
          s.cine?.body || p.sensor + " mm gate",
          s.cine?.glass || "Custom lens",
          s.cine?.moves?.length ? s.cine.moves.length + " moves" : null,
        ]
          .filter(Boolean)
          .join(" · "),
      ) +
      "</div>" +
      title("Optics", "aperture") +
      field(s, "lens", "Lens · mm") +
      '<div class="actions">' +
      [18, 24, 35, 50, 85]
        .map((v) =>
          button("lens" + v, v, "pill " + (s.lens === v ? "active" : "")),
        )
        .join("") +
      "</div>" +
      field(s, "stop", "Aperture · ƒ/") +
      field(s, "focus", "Focus · m") +
      field(s, "endFocus", "End focus · m") +
      field(s, "endLens", "End lens · mm") +
      button(
        "pickFocus",
        ic("scan-eye") + "Pick focus on frame",
        "wide outline",
      ) +
      "<hr>" +
      title("Camera motion", "move-3d") +
      selectBox(
        "followCam",
        [
          [-1, "Free camera"],
          ...s.items.map((o, n) => [
            n,
            "Follow " + (o.name || o.type) + " " + (n + 1),
          ]),
        ],
        s.follow ?? -1,
        (v) =>
          change(() => {
            if (+v < 0) delete s.follow;
            else s.follow = +v;
          }),
      ) +
      field(s, "ease", "Easing", ["Linear", "Smooth", "Hold"]) +
      vec(s, "from", "Start position · m") +
      vec(s, "to", "End position · m") +
      vec(s, "aim", "Look at · start") +
      vec(s, "endAim", "Look at · end") +
      field(s, "roll", "Roll · °") +
      "<hr>" +
      title("Lens effects", "scan") +
      field(s, "dist", "Distortion") +
      field(s, "vig", "Vignette") +
      "<p>Drag to pan and tilt. Scroll over the frame to zoom. Distortion ranges from −0.8 to 0.8.</p>";
  if (tab === "Scene")
    html =
      title("Environment", "sun") +
      field(s, "set", "Set", sets) +
      field(s, "light", "Lighting", lights) +
      control(
        "Key light",
        s.keyPower ?? 1,
        0,
        3,
        0.05,
        (v) => (s.keyPower = v),
      ) +
      control("Fill", s.fillPower ?? 1, 0, 3, 0.05, (v) => (s.fillPower = v)) +
      button("plate", "Import background image", "outline wide") +
      (s.set === "World" ? "<hr>" + worldPanel(s) : "") +
      "<hr>" +
      title("Cast & props", "box") +
      '<div class="actions"><select id="kind">' +
      ["Explorer", "Actor", "Lander", "Crate", "Rock", "Wall", "Prop"]
        .map((k) => "<option>" + k + "</option>")
        .join("") +
      "</select>" +
      button("insert", "+ Add") +
      "</div>" +
      s.items
        .map((v, n) =>
          button(
            "obj" + n,
            ic("box") + esc(v.name || v.type + " " + (n + 1)),
            "wide " + (idx === n ? "active" : ""),
          ),
        )
        .join("") +
      (o
        ? (o.type === "Actor"
            ? '<label class="row">Look</label>' +
              selectBox(
                "lookPreset",
                Object.keys(lookPresets).map((k) => [k, k]),
                o.look?.preset ?? "Default",
                (v) =>
                  change(() => {
                    if (v === "Default") delete o.look;
                    else o.look = { preset: v };
                  }),
              )
            : "") +
          vec(o, "pos", "Start · m") +
          vec(o, "end", "End · m") +
          field(o, "yaw", "Rotation · °") +
          field(o, "scale", "Scale") +
          button("path", "Draw motion path", "outline wide") +
          (o.path.length
            ? button("clearPath", "Clear path", "outline wide")
            : "") +
          button("remove", "Remove object", "wide")
        : "");
  if (tab === "Direction")
    html =
      title("Shot " + pad(i + 1), "clapperboard") +
      field(s, "name", "Shot name") +
      field(s, "duration", "Seconds") +
      field(s, "prompt", "Action & model instructions") +
      title("Annotations", "pencil") +
      button("annotate", "Draw on frame", "outline wide") +
      s.marks
        .map((m, n) =>
          button(
            "mark" + n,
            m.tool + " · " + tc(m.at * s.duration) + "  ×",
            "wide",
          ),
        )
        .join("") +
      title("Framing check", "scan-eye") +
      '<p id="check"></p>';
  if (tab === "Acting") html = actPanel(s);
  if (tab === "Sound") html = soundPanel(s);
  if (tab === "Effects") html = effectsPanel(s);
  $("panel").innerHTML = html;
  if (tab === "Camera")
    on("openLab", () =>
      lab({
        project: p,
        index: i,
        time: t,
        frame,
        modal,
        download,
        apply: (s, f) =>
          change(() => {
            p.shots[i] = s;
            t = f;
          }),
      }),
    );
  binds.forEach((fn) => fn());
  for (let el of $("panel").querySelectorAll("details.piece"))
    el.ontoggle = () => openPieces[el.open ? "add" : "delete"](+el.dataset.n);
  icons();
  if (tab === "Camera")
    on("pickFocus", () => {
      drawing(false);
      setView("Camera");
      views();
      paint();
      picking = true;
      ink.style.cursor = "crosshair";
      toast("Click a 3D surface to set focus.");
    });
  if (tab === "Camera")
    for (let v of [18, 24, 35, 50, 85])
      on("lens" + v, () => change(() => (s.lens = s.endLens = v)));
  if (tab === "Scene") {
    on("plate", () =>
      pick("image/jpeg,image/png,image/webp", async (file) => {
        let im = await createImageBitmap(file),
          c = cv(),
          k = Math.min(1, 2400 / Math.max(im.width, im.height));
        c.width = im.width * k;
        c.height = im.height * k;
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        let data = c.toDataURL("image/jpeg", 0.93);
        photos[data] = c;
        change(() => {
          s.plate = data;
          s.set = "Plate";
        });
      }),
    );
    on("insert", () =>
      change(() => {
        idx = s.items.length;
        s.items.push(item($("kind").value));
      }),
    );
    s.items.forEach((v, n) =>
      on("obj" + n, () => {
        idx = n;
        panel();
      }),
    );
    if (o) {
      on("remove", () =>
        change(() => {
          s.items.splice(idx, 1);
          for (let config of [s, ...(s.takes || []).map((a) => a.camera)]) {
            if (config.cine?.subject === idx) delete config.cine.subject;
            else if (config.cine?.subject > idx) config.cine.subject--;
            if (config !== s) {
              if (config.follow === idx) delete config.follow;
              else if (config.follow > idx) config.follow--;
            }
          }
          if (s.follow === idx) delete s.follow;
          else if (s.follow > idx) s.follow--;
          for (let c of s.audio || []) {
            if (c.actor === idx) c.actor = -1;
            else if (c.actor > idx) c.actor--;
          }
          for (let m of s.marks) {
            if (m.object === idx) delete m.object;
            else if (m.object > idx) m.object--;
          }
        }),
      );
      on("path", () => {
        tool = "Path";
        drawing(true);
      });
      if ($("clearPath"))
        on("clearPath", () =>
          change(() => {
            o.path = [];
            o.end = clone(o.pos);
          }),
        );
    }
  }
  if (tab === "Direction") {
    on("annotate", () => drawing(true));
    s.marks.forEach((m, n) =>
      on("mark" + n, () => change(() => s.marks.splice(n, 1))),
    );
    $("check").textContent =
      [
        ...check(s),
        ...report(p)[i].warnings.map((w) => w.seconds + "s · " + w.detail),
      ].join(" ") || "No warnings in the sampled frames.";
  }
}
function check(s) {
  let set = new Set();
  let prev = p.shots[p.shots.indexOf(s) - 1];
  if (
    prev &&
    s.items.length >= 2 &&
    prev.items.length >= 2 &&
    s.items.slice(0, 2).every((o, n) => o.type === prev.items[n].type)
  ) {
    function side(scene, k, c) {
      let [a, b] = scene.items.map((o) => o[k]);
      return (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]);
    }
    if (side(prev, "end", prev.to) * side(s, "pos", s.from) < 0)
      set.add("Camera crosses the axis between the first two objects.");
  }
  for (let f of [0, 0.5, 1]) {
    render(s, f, p, 256, Math.round(256 / ratio(p)));
    project(s, f, ratio(p), p.sensor).forEach(([x, y, z], n) => {
      if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) > 1)
        set.add(s.items[n].type + " " + (n + 1) + " leaves frame.");
    });
  }
  for (let c of s.audio || []) {
    if (start(p, p.shots.indexOf(s)) + c.start + c.duration > total(p) + 0.001)
      set.add(c.track + " extends beyond the final frame.");
  }
  return [...set];
}
function pick(type, fn) {
  let el = $("file");
  el.value = "";
  el.accept = type;
  el.onchange = async () => {
    try {
      if (el.files[0]) await fn(el.files[0]);
    } catch (e) {
      toast(e.message);
    }
  };
  el.click();
}
function views() {
  tabs(
    "views",
    [
      ["Camera", "video"],
      ["Overhead", "map"],
      ["Play", "gamepad-2"],
      ["Cameras", "layout-grid"],
    ],
    view,
    (x) => {
      setView(x);
      drawing(false);
      paint();
    },
  );
  icons();
}
function drawing(b) {
  picking = false;
  pause();
  draw = b;
  if (b) setView("Camera");
  views();
  $("draw").classList.toggle("active", b);
  $("drawbar").hidden = !b;
  $("ink").style.cursor = b ? "crosshair" : "grab";
  $("drawbar").innerHTML =
    ["Pen", "Arrow", "Path", "Mask"]
      .map((v, n) =>
        button(
          v,
          ic(["pencil", "move-up-right", "route", "lasso"][n]),
          v === tool ? "active" : "",
        ),
      )
      .join("") +
    '<input type="color" id="color" value="' +
    color +
    '">' +
    button("erase", ic("eraser"), "") +
    button("done", "Done", "primary");
  for (let k of ["Pen", "Arrow", "Path", "Mask"]) {
    $(k).title = k;
    on(k, () => {
      tool = k;
      drawing(true);
      toast(k === "Path" ? "Trace a ground route for the selected object." : k);
    });
  }
  $("color").oninput = (e) => (color = e.target.value);
  $("erase").title = "Remove last annotation";
  on("erase", () =>
    change(() => {
      let m = shot().marks.pop();
      if (m?.tool === "Path" && shot().items[m.object]) {
        let o = shot().items[m.object];
        o.path = [];
        o.end = clone(o.pos);
      }
    }),
  );
  on("done", () => drawing(false));
  icons();
  paint();
}
on("draw", () => drawing(!draw));
on("guides", () => {
  guides = (guides + 1) % 3;
  $("guides").classList.toggle("active", !!guides);
  overlay();
});
on("full", () => document.querySelector("section").classList.toggle("big"));
const ink = $("ink"),
  pt = (e) => {
    let r = ink.getBoundingClientRect();
    return [(e.clientX - r.x) / r.width, (e.clientY - r.y) / r.height].map(
      (x) => Math.max(0, Math.min(1, x)),
    );
  };
ink.onpointerdown = (e) => {
  if (busy) return;
  if (view === "Play") return look(e);
  if (view === "Cameras") return pickCamera(e);
  pause();
  let s = shot(),
    a = pt(e),
    m = { tool, color, at: t, points: [a] },
    old = clone(s),
    o = s.items[idx];
  if (picking) {
    picking = false;
    ink.style.cursor = "grab";
    let z = pickFocus(s, t, p, ...a);
    if (z)
      change(() => {
        s.focus = s.endFocus = z;
        if (s.cine) s.cine.focusMode = "Manual";
      });
    else toast("No 3D surface at that point.");
    return;
  }
  ink.setPointerCapture(e.pointerId);
  ink.onpointermove = (e) => {
    let b = pt(e);
    if (draw) {
      if (tool === "Arrow") m.points = [a, b];
      else m.points.push(b);
      overlay();
      strokes(ink.getContext("2d"), [m]);
    } else if (view === "Camera") {
      let d =
        (Math.hypot(...s.from.map((x, j) => x - s.aim[j])) * p.sensor) / s.lens;
      for (let k of ["aim", "endAim"])
        s[k] = [
          old[k][0] + (a[0] - b[0]) * d,
          old[k][1] + ((b[1] - a[1]) * d) / ratio(p),
          old[k][2],
        ];
      paint();
    } else if (o) {
      for (let k of ["pos", "end"])
        o[k] = [
          old.items[idx][k][0] + (b[0] - a[0]) * 26 * ratio(p),
          o[k][1],
          old.items[idx][k][2] + (b[1] - a[1]) * 26,
        ];
      paint();
    }
  };
  ink.onlostpointercapture = () => {
    ink.onpointermove = null;
    if (draw && m.points.length > 1) {
      change(() => {
        if (tool === "Path") {
          if (!o) throw Error("Add an object in Scene first.");
          let route = m.points
            .map(([x, y]) => ground(x, y, s, t, ratio(p), p.sensor))
            .filter(Boolean);
          if (route.length < 2) throw Error("Draw the path on visible ground.");
          delete o.action;
          o.pos = route.shift();
          o.end = route.pop();
          o.path = route;
          m.object = idx;
        }
        m.note = s.prompt;
        s.marks.push(m);
      });
      if (tool === "Path") drawing(false);
    } else if (!draw) {
      let updated = clone(s);
      p.shots[i] = old;
      change(() => (p.shots[i] = updated));
    }
  };
};
ink.onwheel = (e) => {
  if (draw || busy || view === "Cameras") return;
  e.preventDefault();
  if (view === "Play") return zoom(e);
  let s = shot();
  change(
    () =>
      (s.lens = s.endLens =
        Math.min(300, Math.max(8, s.lens + Math.sign(e.deltaY) * 2))),
  );
};
on("project", () => {
  let a = clone(p);
  binds = [];
  modal(
    "Project settings",
    field(a, "name", "Name") +
      field(a, "aspect", "Aspect ratio", [
        "2.39:1",
        "16:9",
        "4:3",
        "1:1",
        "9:16",
      ]) +
      field(a, "fps", "Frame rate", [24, 25, 30, 60]) +
      field(a, "sensor", "Sensor width · mm", [36, 24.89, 17.3]) +
      button("apply", "Apply settings", "wide primary") +
      '<hr><div class="actions">' +
      button("new", "New project") +
      button("load", "Open JSON") +
      button("beacon", "Beacon · sound demo") +
      button("raceStudy", "100 m · three-lane race") +
      button("actionStudy", "Action studies · 16 shots") +
      button("cameraStudy", "Camera study · motion & optics") +
      button("reset", "The Arrival") +
      "</div><p>Projects autosave in the current studio. Export JSON to keep a portable copy. Undo restores the previous project.</p>",
  );
  binds.forEach((fn) => fn());
  ["name", "aspect", "fps", "sensor"].forEach(
    (k, n) =>
      ($("projectField" + n).onchange = (e) =>
        (a[k] = typeof a[k] === "number" ? +e.target.value : e.target.value)),
  );
  on("apply", () => {
    change(() => (p = a));
    dialog.close();
  });
  on("load", () =>
    pick(".json", async (f) => {
      await replace(JSON.parse(await f.text()));
      dialog.close();
    }),
  );
  for (const [id, file] of [
    ["raceStudy", "race"],
    ["actionStudy", "stunts"],
  ])
    on(id, async () => {
      await replace(await (await fetch("./" + file + ".json")).json());
      dialog.close();
    });
  on("cameraStudy", async () => {
    await replace(await (await fetch("./camera-demo.json")).json());
    dialog.close();
  });
  on("beacon", async () => {
    await replace(await (await fetch("./beacon.json")).json());
    dialog.close();
  });
  on("reset", () => {
    change(() => {
      p = clone(demo);
      i = t = 0;
    });
    dialog.close();
  });
  on("new", () => {
    let q = clone(demo);
    q.name = "Untitled";
    q.shots.length = 1;
    Object.assign(q.shots[0], {
      name: "Opening",
      set: "Studio",
      items: [],
      prompt: "",
    });
    change(() => {
      p = q;
      i = t = 0;
    });
    dialog.close();
  });
});
async function replace(data) {
  if (busy) throw Error("Render in progress");
  let q = validate(clone(data));
  await preload(q);
  change(() => {
    p = q;
    i = t = 0;
  });
  return { shots: p.shots.length, duration: total(p) };
}
function download(name, blob) {
  let a = document.createElement("a");
  a.download = name;
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
const json = (data) =>
  new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
function depth(s, f, w = 960) {
  let h = Math.round(w / ratio(p) / 2) * 2;
  return render(s, f, p, w, h, false, true).toDataURL();
}
function optics(s) {
  let gate = opticsFor(s, p.sensor, ratio(p)).gate;
  let lens = (f, d) => {
    let h = (f * f) / ((s.stop * gate) / 1200) + f,
      l = d * 1000;
    return {
      horizontalFovDegrees: (2 * Math.atan(gate / (2 * f)) * 180) / Math.PI,
      nearMeters: (h * l) / (h + l - f) / 1000,
      farMeters: h <= l - f ? null : (h * l) / (h - l + f) / 1000,
    };
  };
  let a = sample(s, 0, ratio(p), p.sensor),
    b = sample(s, 1, ratio(p), p.sensor);
  return { start: lens(a.focal, a.focus), end: lens(b.focal, b.focus) };
}
function pack() {
  return {
    ...p,
    review: report(p),
    coordinates:
      "meters, Y up, camera looks toward aim. Screen points normalized from top left. at = fraction of shot.",
    shots: p.shots.map((s, n) => {
      let mask = cv();
      mask.width = 960;
      mask.height = Math.round(960 / ratio(p) / 2) * 2;
      let c = mask.getContext("2d");
      c.fillRect(0, 0, mask.width, mask.height);
      strokes(c, s.marks, true);
      let image = (f, m = false) =>
        frame(cv(), s, f, 960, false, m).toDataURL("image/jpeg", 0.93);
      return {
        ...s,
        brief: brief(s, p),
        start: start(p, n),
        warnings: check(s),
        optics: optics(s),
        cameraSamples: [0, 0.25, 0.5, 0.75, 1].map((t) =>
          cameraData(s, t, p, 960, mask.height),
        ),
        first: image(0),
        last: image(1),
        depthStart: depth(s, 0),
        depthEnd: depth(s, 1),
        mask: mask.toDataURL(),
        references: [...new Set(s.marks.map((m) => m.at))].map((at) => ({
          at,
          clean: image(at),
          marked: image(at, true),
          depth: depth(s, at),
        })),
      };
    }),
  };
}
on("agent", () => {
  modal(
    "Agent console",
    '<p>Read and replace the complete timeline with <code>window.shotline</code>. Positions use meters, Y up. Edit the JSON below or call <code>get(), replace(project), seek(seconds), inspect(), frame(seconds, marked), pack(), video(width)</code>.</p><textarea id="data" class="mono" rows="12"></textarea><p id="error"></p><div class="actions">' +
      button("run", "Apply project", "primary") +
      button("validate", "Validate") +
      button("get", "Download JSON") +
      "</div>",
  );
  $("data").value = JSON.stringify(p, null, 2);
  let note = document.createElement("p");
  note.textContent = live
    ? "Shared local project · revision " +
      revision +
      ". MCP clients on this machine can read and edit this timeline."
    : "Browser-local project. Export JSON to transfer it to the local MCP studio.";
  $("modal").prepend(note);
  on("get", () => download(p.name + ".json", json(p)));
  for (let id of ["run", "validate"])
    on(id, async () => {
      try {
        let q = validate(JSON.parse($("data").value));
        if (id === "run") {
          await replace(q);
          dialog.close();
        } else
          $("error").textContent =
            "Valid · " + q.shots.length + " shots · " + total(q) + " s";
      } catch (e) {
        $("error").textContent = e.message;
      }
    });
});
async function video(width = 1280, progress = () => {}, marks = false) {
  if (!window.VideoEncoder)
    throw Error(
      "MP4 needs WebCodecs in a secure browser. Try Chrome or the CLI.",
    );
  pause();
  busy = true;
  try {
    let height = Math.round(width / ratio(p) / 2) * 2,
      fps = p.fps,
      canvas = cv(),
      target = new ArrayBufferTarget(),
      muxer = new Muxer({
        target,
        video: { codec: "avc", width, height },
        ...(audio.hasAudio(p)
          ? {
              audio: {
                codec: "aac",
                sampleRate: audio.rate,
                numberOfChannels: 2,
              },
              firstTimestampBehavior: "offset",
            }
          : {}),
        fastStart: "in-memory",
      }),
      err,
      enc = new VideoEncoder({
        output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
        error: (e) => (err = e),
      });
    enc.configure({
      codec: "avc1.640034",
      width,
      height,
      bitrate: 8000000,
      framerate: fps,
      latencyMode: "quality",
    });
    if (audio.hasAudio(p)) {
      if (!window.AudioEncoder)
        throw Error("AAC unavailable. Use Chrome or the local render service.");
      await audio.encodeAudio(p, muxer);
    }
    let count = Math.round(total(p) * fps);
    for (let n = 0; n < count; n++) {
      if (err) throw err;
      let [j, f] = locate(p, n / fps);
      frame(canvas, p.shots[j], f, width, false, marks);
      let vf = new VideoFrame(canvas, {
        timestamp: Math.round((n * 1e6) / fps),
        duration: Math.round(1e6 / fps),
      });
      enc.encode(vf, { keyFrame: n % (fps * 2) === 0 });
      vf.close();
      if (n % 5 === 0) {
        progress(n / count);
        await new Promise((r) => setTimeout(r, 0));
      }
      while (enc.encodeQueueSize > 8 && !err)
        await new Promise((r) => setTimeout(r, 5));
    }
    await enc.flush();
    if (err) throw err;
    enc.close();
    muxer.finalize();
    return new Blob([target.buffer], { type: "video/mp4" });
  } finally {
    busy = false;
    paint();
  }
}
on("export", () => {
  modal(
    "Export sequence",
    "<p>" +
      p.shots.length +
      " shots · " +
      tc(total(p)) +
      " · " +
      p.fps +
      " fps · " +
      p.aspect +
      '</p><label class="row">Frame width<select id="res"><option>1280</option><option>1920</option><option>854</option></select></label><label><input type="checkbox" id="burn"> Include drawing overlays</label>' +
      button("movie", "Render MP4", "wide primary") +
      button(
        "camData",
        "Camera matrices & shot briefs · JSON",
        "wide outline",
      ) +
      (live
        ? button(
            "controlPasses",
            "Render control layers locally",
            "wide outline",
          )
        : "") +
      '<div id="progress"></div><hr>' +
      button("png", "Current frame · PNG", "wide outline") +
      button("depth", "Depth map · PNG", "wide outline") +
      button("bundle", "AI reference pack · JSON", "wide outline") +
      title("Audio · stereo WAV", "audio-lines") +
      '<div class="actions">' +
      ["Mix", ...tracks].map((k) => button("wave" + k, k, "pill")).join("") +
      "</div>" +
      "<p>Includes first and last frames, clean and marked reference pairs, masks, paths, camera data, prompts and framing checks.</p>" +
      button("portable", "Editable project · JSON", "wide outline") +
      button("board", "Print storyboard / Save PDF", "wide outline"),
  );
  for (let k of ["Mix", ...tracks])
    on("wave" + k, () => download(p.name + "-" + k + ".wav", audio.wave(p, k)));
  on("camData", () => {
    let width = +$("res").value;
    download(
      p.name + "-cameras.json",
      json({
        fps: p.fps,
        briefs: p.shots.map((s) => brief(s, p)),
        review: report(p),
        frames: Array.from({ length: Math.round(total(p) * p.fps) }, (_, n) => {
          let [j, f] = locate(p, n / p.fps);
          return {
            frame: n,
            shot: j,
            seconds: n / p.fps,
            ...cameraData(
              p.shots[j],
              f,
              p,
              width,
              Math.round(width / ratio(p) / 2) * 2,
            ),
          };
        }),
      }),
    );
  });
  if (live)
    on("controlPasses", async () => {
      let msg = $("progress"),
        b = $("controlPasses");
      b.disabled = true;
      try {
        if (dirty || conflict) throw Error("Wait for sync before rendering.");
        msg.textContent =
          "Rendering RGB, depth, masks, motion and optical flow…";
        let result = await request("render", {
          task: "passes_export",
          width: +$("res").value,
          revision,
        });
        msg.textContent =
          "Saved " +
          result.output.count +
          " frames in " +
          result.output.directory;
      } catch (e) {
        msg.textContent = e.message;
      } finally {
        b.disabled = false;
      }
    });
  on("depth", () => {
    let a = document.createElement("a");
    a.download = shot().name + "-depth.png";
    a.href = depth(shot(), t, +$("res").value);
    a.click();
  });
  on("portable", () => download(p.name + ".json", json(p)));
  on("png", () =>
    frame(cv(), shot(), t, +$("res").value, false, $("burn").checked).toBlob(
      (b) => download(shot().name + ".png", b),
    ),
  );
  on("bundle", () => download(p.name + "-references.json", json(pack())));
  on("board", () => {
    let div = document.createElement("div");
    div.id = "print";
    div.innerHTML = p.shots
      .map(
        (s, n) =>
          '<div><img width="100%" src="' +
          frame(cv(), s, 0, 960, false, $("burn").checked).toDataURL() +
          '"><h3>' +
          pad(n + 1) +
          " " +
          esc(s.name) +
          " · " +
          s.duration +
          "s · " +
          s.lens +
          "mm · f/" +
          s.stop +
          "</h3>" +
          esc(s.prompt) +
          "</div>",
      )
      .join("");
    document.body.append(div);
    dialog.close();
    window.print();
    setTimeout(() => div.remove(), 1000);
  });
  on("movie", async () => {
    let el = $("progress");
    $("movie").disabled = true;
    $("close").disabled = true;
    dialog.oncancel = (e) => e.preventDefault();
    try {
      download(
        p.name + ".mp4",
        await video(
          +$("res").value,
          (v) => (el.textContent = "Rendering " + Math.round(v * 100) + "%"),
          $("burn").checked,
        ),
      );
      el.textContent = "Render complete";
    } catch (e) {
      el.textContent = e.message;
    } finally {
      $("movie").disabled = false;
      $("close").disabled = false;
      dialog.oncancel = null;
    }
  });
});
// ------------------------------------------------------------------ multicam
// The shot camera and its takes at one moment, in one image. Cells render one after another.
function grid(canvas, s, f, width, quick = false) {
  let list = cameras(s),
    { cols, rows } = gridLayout(list.length),
    w = Math.floor(width / cols / 2) * 2,
    h = Math.round(w / ratio(p) / 2) * 2,
    cell = cv();
  canvas.width = w * cols;
  canvas.height = h * rows;
  let c = canvas.getContext("2d");
  c.fillStyle = "#0b0c10";
  c.fillRect(0, 0, canvas.width, canvas.height);
  list.forEach((v, n) => {
    let x = (n % cols) * w,
      y = Math.floor(n / cols) * h,
      size = Math.max(11, Math.round(w / 34)),
      text =
        v.name +
        " · " +
        Math.round(sample(v.shot, f, ratio(p), p.sensor).lens) +
        " mm";
    c.drawImage(frame(cell, v.shot, f, w, false, false, quick), x, y);
    c.font = "600 " + size + "px -apple-system, Arial, sans-serif";
    c.textBaseline = "middle";
    c.fillStyle = "#11131bd9";
    c.fillRect(
      x + 6,
      y + 6,
      Math.min(w - 12, c.measureText(text).width + size),
      size * 1.8,
    );
    c.fillStyle = n ? "#ececf2" : "#d4c6ff";
    c.fillText(text, x + 6 + size / 2, y + 6 + size * 0.95, w - 12 - size);
    c.lineWidth = n ? 2 : 4;
    c.strokeStyle = n ? "#0b0c10" : "#b59aff";
    c.strokeRect(
      x + c.lineWidth / 2,
      y + c.lineWidth / 2,
      w - c.lineWidth,
      h - c.lineWidth,
    );
  });
  return canvas;
}
// Fit the #frame box holding both canvases into the monitor.
function fitFrame(aspect) {
  let a = $("monitor"),
    w = Math.max(
      1,
      Math.min(a.clientWidth - 28, (a.clientHeight - 20) * aspect),
    ),
    css = "width:" + w + "px;height:" + w / aspect + "px";
  if ($("frame").style.cssText !== css) $("frame").style.cssText = css;
  return w;
}
function paintCameras() {
  let { cols, rows } = gridLayout(cameras(shot()).length),
    w = fitFrame((ratio(p) * cols) / rows);
  grid(
    $("screen"),
    shot(),
    t,
    Math.max(480, Math.min(playing ? 1080 : 1600, Math.round(w * 1.5))),
    true,
  );
  overlay();
}
function pickCamera(e) {
  let list = cameras(shot()),
    { cols, rows } = gridLayout(list.length),
    [x, y] = pt(e),
    n =
      Math.min(rows - 1, Math.floor(y * rows)) * cols +
      Math.min(cols - 1, Math.floor(x * cols));
  if (n >= list.length) return;
  if (!n)
    return toast(
      list.length > 1
        ? "Already the shot camera."
        : "Add cameras in Play (free camera) or save takes in the Camera lab.",
    );
  change(() => swapTake(shot(), n - 1));
  toast(list[n].name + " is now the shot camera. ⌘Z restores.");
}

// ------------------------------------------------------------------ play mode
const held = new Set(),
  moveKeys = [
    "KeyW",
    "KeyA",
    "KeyS",
    "KeyD",
    "KeyQ",
    "KeyE",
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "ShiftLeft",
    "ShiftRight",
  ],
  camModes = { follow: "Follow", shoulder: "Shoulder", shot: "Shot camera" },
  STEP = 1 / 60,
  limit = (x, a, b) => Math.max(a, Math.min(b, x));
const cast = (s) =>
  s.items.map((_, n) => n).filter((n) => playable(s.items[n]));
function setView(v) {
  if (v === view) return;
  if (view === "Play") leavePlay();
  view = v;
  if (v === "Play") enterPlay();
}
function enterPlay() {
  pause();
  let g = (game = {
    shot: -1,
    actor: -1,
    mode: "follow",
    orbit: { yaw: 0, pitch: 12, dist: 3.6 },
    fly: null,
    rec: null,
    review: null,
    st: null,
    mark: null,
    view: null,
    last: performance.now(),
    hud: "",
  });
  held.clear();
  sync();
  $("hud").hidden = false;
  requestAnimationFrame(function tick() {
    if (game !== g) return;
    requestAnimationFrame(tick);
    let time = performance.now(),
      dt = Math.min(0.1, (time - g.last) / 1000);
    g.last = time;
    if (busy || dialog.open) return cancelTake();
    sync();
    update(time, dt);
    drawPlay();
    hud(time);
  });
}
function leavePlay() {
  cancelTake();
  game = null;
  held.clear();
  $("hud").hidden = true;
}
const blockingOf = (o) =>
  o
    ? JSON.stringify([
        o.pos,
        o.path,
        o.end,
        o.yaw,
        o.endYaw,
        o.turns,
        o.action,
        o.startAt,
        o.stopAt,
      ])
    : "";
// Follow the selection: another shot or actor, or edited blocking, puts the character back on its mark.
function sync() {
  let s = shot(),
    list = cast(s),
    k = list.includes(idx) ? idx : (list[0] ?? -1),
    other = game.shot !== i || game.actor !== k,
    blocking = blockingOf(s.items[k]);
  if (!other && blocking === game.blocking) return;
  // "To mark" also puts the camera back behind the character
  let behind = other || game.blocking === null;
  if (other) {
    cancelTake();
    game.review = game.mark = null;
  }
  Object.assign(game, { shot: i, actor: k, blocking });
  game.st = k < 0 ? null : startState(s.items[k], t, navigation(s));
  if (behind && game.st) game.orbit.yaw = game.st.yaw;
}
const down = (...codes) => (codes.some((c) => held.has(c)) ? 1 : 0),
  input = () => ({
    x: down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft"),
    y: down("KeyW", "ArrowUp") - down("KeyS", "ArrowDown"),
    up: down("Space") - down("KeyC"),
    run: !!down("ShiftLeft", "ShiftRight"),
    turn: down("KeyQ") - down("KeyE"),
  });
function walk(dt, nav) {
  let keys = input(),
    before = game.st.yaw,
    v = game.view;
  keys.camYaw =
    game.mode === "shot" && v
      ? (Math.atan2(v.aim[0] - v.pos[0], v.aim[2] - v.pos[2]) * 180) / Math.PI
      : game.orbit.yaw;
  game.st = step(game.st, keys, dt, nav, shot().items[game.actor].scale);
  // turning on the spot keeps the camera behind
  if (!keys.x && !keys.y && keys.turn) game.orbit.yaw += game.st.yaw - before;
}
function update(time, dt) {
  let s = shot(),
    rec = game.rec;
  if (game.fly) {
    game.fly = fly(game.fly, input(), dt);
    return;
  }
  if (!game.st) return;
  if (rec?.phase === "count") {
    if (time - rec.at >= 3000) startTake();
    return;
  }
  let nav = navigation(s);
  if (rec) {
    let elapsed = Math.min((time - rec.base) / 1000, s.duration);
    while (rec.sim + STEP <= elapsed + 1e-9) {
      walk(STEP, nav);
      rec.samples.push(sampleOf(game.st, (rec.sim += STEP)));
    }
    t = limit(elapsed / s.duration, 0, 1);
    clock();
    if (elapsed >= s.duration) finishTake();
  } else if (game.review) {
    t = (((time - game.review.at) / 1000) % s.duration) / s.duration;
    clock();
  } else
    for (let left = dt; left > 1e-6; left -= STEP)
      walk(Math.min(STEP, left), nav);
}
const headOf = () => {
  let st = game.st;
  return st && [st.x, st.y + 1.55 * shot().items[game.actor].scale, st.z];
};
function drawPlay() {
  let s = shot(),
    k = game.actor,
    aspect = ratio(p),
    fw = fitFrame(aspect),
    w = Math.max(320, Math.min(1440, Math.round((fw * 1.4) / 2) * 2)),
    h = Math.round(w / aspect / 2) * 2,
    nav = navigation(s),
    o = s.items[k],
    time = game.review ? t : liveTime(t),
    items = s.items,
    here = game.st,
    seen = null,
    drawn = s;
  if (game.review && o) {
    let [x, y, z] = position(o, t);
    here = { x, y, z };
  } else if (o)
    items = s.items.map((v, n) =>
      n === k ? walker(o, game.st, t, nav) : v,
    );
  let live = { ...s, items };
  if (game.fly && !game.review) {
    seen = flyView(game.fly, headOf());
    drawn = viewShot(live, seen);
  } else if (game.mode !== "shot" && o) {
    seen = orbit(
      here,
      { ...game.orbit, shoulder: game.mode === "shoulder" },
      nav,
      o.scale,
      p.sensor,
    );
    drawn = Object.assign(viewShot(live, seen), {
      stop: 11,
      dist: 0,
      vig: 0.12,
    });
  } else if (!game.review && o) {
    seen = liveFraming(s, k, game.st, t, aspect, p.sensor);
    drawn = viewShot(live, seen, { offsets: true });
  }
  game.view = seen ?? sample(s, t, aspect, p.sensor);
  let canvas = $("screen"),
    ink = $("ink");
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = ink.width = w;
    canvas.height = ink.height = h;
  }
  ink.getContext("2d").clearRect(0, 0, w, h);
  let c = canvas.getContext("2d");
  c.drawImage(render(drawn, time, p, w, h), 0, 0);
  composite(c, drawn, t);
}

function record() {
  if (game.rec) return;
  sync();
  if (game.actor < 0) return toast("Add an Actor in the Scene tab first.");
  pause();
  idx = game.actor;
  game.review = null;
  game.fly = null;
  game.st = {
    ...game.st,
    speed: 0,
    stepping: false,
    running: false,
    phase: 0.5,
  };
  game.mark = { ...game.st };
  game.markYaw = game.orbit.yaw;
  game.rec = { phase: "count", at: performance.now() };
  t = 0;
  clock();
}
function startTake() {
  // the shot clock runs once, with the sequence sound from the start of this shot
  let base = audio.listen(p, start(p, i));
  game.rec = {
    phase: "rec",
    base,
    sim: 0,
    samples: [sampleOf(game.st, 0)],
  };
}
function finishTake() {
  let rec = game.rec,
    s = shot(),
    k = game.actor;
  audio.stop();
  // stopped early: the character holds the last pose until the cut
  if (rec.sim < s.duration - 1e-6)
    rec.samples.push(sampleOf(game.st, s.duration));
  let taken = resample(rec.samples, s.duration, front(s.items[k])),
    before = history.at(-1);
  game.samples = rec.samples;
  game.rec = null;
  t = 0;
  change(() => {
    let q = shot();
    commit(q.items[k], taken);
    if (q.audio?.some((c) => c.actionCue && c.actor === k)) actionAudio(q, k);
  });
  if (history.at(-1) !== before)
    game.review = { entry: history.at(-1), at: performance.now() };
}
function cancelTake() {
  if (!game?.rec) return;
  audio.stop();
  game.rec = null;
  backToMark();
  t = 0;
  clock();
}
function keep() {
  game.review = null;
  t = 0;
  sync();
  clock();
  toast("Take kept. ⌘Z restores the previous blocking.");
}
// Back to the previous blocking, standing on the mark where the take started.
function discard() {
  let { entry } = game.review;
  game.review = null;
  if (history.at(-1) === entry) undo(history, future);
  else toast("The project changed after this take. Use Undo.");
  t = 0;
  sync();
  backToMark();
  clock();
}
function backToMark() {
  game.st = { ...game.mark };
  game.orbit.yaw = game.markYaw;
}
function retry() {
  discard();
  record();
}
function recordKey() {
  if (game.review) retry();
  else if (!game.rec) record();
  else if (game.rec.phase === "count") cancelTake();
  else finishTake();
}
function cycleCamera() {
  if (game.fly) return;
  let names = Object.keys(camModes);
  game.mode = names[(names.indexOf(game.mode) + 1) % names.length];
}
function toggleFly() {
  if (game.rec || game.review) return toast("Finish the take first.");
  held.clear();
  game.fly = game.fly ? null : flyFrom(game.view);
}
function useView(which) {
  let view = flyView(game.fly, headOf()),
    removed = [];
  change(() => (removed = setCamera(shot(), which, view)));
  toast(
    (which === "start" ? "Start" : "End") +
      " camera set" +
      (removed.length ? "; camera " + removed.join(" and ") + " removed" : "") +
      ". ⌘Z restores.",
  );
}
function saveView() {
  let view = flyView(game.fly, headOf()),
    name = $("camName").value,
    label;
  change(() => (label = addCamera(shot(), name, view)));
  if (label) toast("Added camera “" + label + "”. See the Cameras view.");
}
const legends = {
  walk: [
    ["W A S D / arrows", "move"],
    ["Shift", "run"],
    ["Q E", "turn"],
    ["Drag · wheel", "orbit · zoom"],
    ["F", "camera"],
    ["G", "free camera"],
    ["R", "record"],
    ["Space", "play the shot"],
  ],
  fly: [
    ["W A S D / arrows", "fly"],
    ["Space · C", "up · down"],
    ["Shift", "faster"],
    ["Drag · wheel", "look · lens"],
    ["G / Esc", "back"],
  ],
  rec: [
    ["W A S D · Shift · Q E", "act"],
    ["R", "stop and use"],
    ["Esc", "cancel"],
  ],
  review: [
    ["Enter", "keep"],
    ["R", "retry"],
    ["Esc", "discard"],
  ],
};
function hud(time) {
  let s = shot(),
    rec = game.rec,
    list = cast(s),
    mode = rec ? "rec" : game.review ? "review" : game.fly ? "fly" : "walk",
    names = list.map(
      (n) => (s.items[n].name || s.items[n].type) + " " + (n + 1),
    ),
    key = JSON.stringify([
      mode,
      game.mode,
      rec?.phase,
      game.actor,
      names,
      s.takes?.length,
    ]);
  if (key !== game.hud) {
    game.hud = key;
    let act = [];
    const b = (id, label, fn, cls = "outline") => {
      act.push([id, fn]);
      return button(id, label, cls);
    };
    let bar =
      mode === "rec"
        ? (rec.phase === "count"
            ? ""
            : b("hudStop", "■ Stop (R)", recordKey, "primary")) +
          b("hudCancel", "Cancel (Esc)", cancelTake)
        : mode === "review"
          ? b("hudKeep", "Keep (Enter)", keep, "primary") +
            b("hudRetry", "Retry (R)", retry) +
            b("hudDiscard", "Discard (Esc)", discard)
          : mode === "fly"
            ? b("hudStart", "Set start", () => useView("start")) +
              b("hudEnd", "Set end", () => useView("end")) +
              '<input id="camName" aria-label="Camera name" maxlength="70" value="Camera ' +
              ((s.takes?.length || 0) + 1) +
              '">' +
              b("hudAdd", "Add camera", saveView) +
              b("hudBack", "Back (G)", toggleFly, "primary")
            : (list.length
                ? '<select id="hudActor" aria-label="Character">' +
                  list
                    .map(
                      (n, j) =>
                        '<option value="' +
                        n +
                        '"' +
                        (n === game.actor ? " selected" : "") +
                        ">" +
                        esc(names[j]) +
                        "</option>",
                    )
                    .join("") +
                  "</select>"
                : "<span>Add an Actor in the Scene tab.</span>") +
              b("hudRecord", "● Record (R)", record, "primary") +
              b(
                "hudCamera",
                "View: " + camModes[game.mode] + " (F)",
                cycleCamera,
              ) +
              b("hudFly", "Free camera (G)", toggleFly) +
              b("hudMark", "To mark", () => (game.blocking = null));
    $("hud").innerHTML =
      '<div id="hudStatus"></div><div id="hudKeys">' +
      legends[mode]
        .map(([k, v]) => "<div><b>" + k + "</b>" + v + "</div>")
        .join("") +
      '</div><div id="hudCount"></div><div id="hudBar">' +
      bar +
      "</div>";
    for (let [id, fn] of act)
      on(id, () => {
        document.activeElement.blur();
        fn();
      });
    if ($("hudActor"))
      $("hudActor").onchange = (e) => {
        idx = +e.target.value;
        e.target.blur();
        panel();
      };
  }
  $("hudCount").textContent =
    rec?.phase === "count"
      ? Math.max(1, Math.ceil(3 - (time - rec.at) / 1000))
      : "";
  $("hudStatus").className = mode === "rec" ? "rec" : "";
  $("hudStatus").textContent =
    mode === "rec"
      ? rec.phase === "count"
        ? "Get ready"
        : "● REC  " +
          (t * s.duration).toFixed(1) +
          " / " +
          s.duration.toFixed(1) +
          " s"
      : mode === "review"
        ? "Playing your take"
        : mode === "fly"
          ? "Free camera · " + Math.round(game.fly.lens) + " mm"
          : camModes[game.mode] +
            (game.mode === "shot" ? " · " + s.lens + " mm" : "");
}
function look(e) {
  document.activeElement.blur();
  ink.setPointerCapture(e.pointerId);
  let x = e.clientX,
    y = e.clientY;
  ink.onpointermove = (e) => {
    if (!game) return;
    let dx = e.clientX - x,
      dy = e.clientY - y;
    x = e.clientX;
    y = e.clientY;
    if (game.fly) {
      game.fly.yaw -= dx * 0.2;
      game.fly.pitch = limit(game.fly.pitch - dy * 0.2, -85, 85);
    } else {
      game.orbit.yaw -= dx * 0.3;
      game.orbit.pitch = limit(game.orbit.pitch + dy * 0.25, -15, 70);
    }
  };
  ink.onlostpointercapture = () => (ink.onpointermove = null);
}
function zoom(e) {
  if (!game) return;
  if (game.fly)
    game.fly.lens = limit(game.fly.lens + Math.sign(e.deltaY) * 2, 8, 300);
  else
    game.orbit.dist = limit(
      game.orbit.dist * Math.exp(limit(e.deltaY, -100, 100) * 0.002),
      1.2,
      12,
    );
}
// Keys used by Play mode; anything else falls through to the editor shortcuts.
function playKey(e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return false;
  let c = e.code,
    used = true;
  if (moveKeys.includes(c) || (game.fly && (c === "Space" || c === "KeyC")))
    held.add(c);
  else if (["KeyR", "KeyF", "KeyG"].includes(c)) {
    if (!e.repeat)
      ({ KeyR: recordKey, KeyF: cycleCamera, KeyG: toggleFly })[c]();
  } else if (c === "Enter" && game.review) keep();
  else if (c === "Escape" && (game.rec || game.review || game.fly)) {
    if (game.rec) cancelTake();
    else if (game.review) discard();
    else toggleFly();
  } else
    used =
      (c === "Space" && !!(game.rec || game.review)) ||
      (c === "KeyC" && !!game.rec);
  if (used) e.preventDefault();
  return used;
}
document.onkeyup = (e) => held.delete(e.code);
window.addEventListener("blur", () => {
  held.clear();
  cancelTake();
});

// ------------------------------------------------------------------ World pieces in the Scene tab
const openPieces = new Set();
function entry(label, value, type, commit) {
  let id = "entry" + binds.length;
  binds.push(
    () =>
      ($(id).onchange = (e) => {
        let el = e.target;
        if (type === "number" && el.value.trim() === "") return panel();
        change(() =>
          commit(
            type === "number"
              ? Number(el.value)
              : type === "checkbox"
                ? el.checked
                : el.value,
          ),
        );
      }),
  );
  let attr =
    ' id="' + id + '" aria-label="' + esc(label) + '" type="' + type + '"';
  return (
    "<input" +
    attr +
    (type === "checkbox"
      ? value
        ? " checked"
        : ""
      : (type === "number" ? ' step="any"' : "") +
        ' value="' +
        esc(value) +
        '"') +
    ">"
  );
}
const row = (label, html) =>
  '<label class="row">' + esc(label) + html + "</label>";
function optionField(piece, key, fallback) {
  let value = piece.options?.[key] ?? fallback,
    set = (v) => ((piece.options ??= {})[key] = v);
  if (piece.kind === "Ground" && key === "kind" && basicsKit.groundKinds)
    return row(
      key,
      selectBox(
        "ground" + binds.length,
        basicsKit.groundKinds.map((k) => [k, k]),
        value,
        (v) => change(() => set(v)),
      ),
    );
  if (fallback === null)
    return row(
      key,
      entry(
        key,
        value == null ? "" : JSON.stringify(value),
        "text",
        (text) => {
          if (!text) return delete piece.options?.[key];
          try {
            set(JSON.parse(text));
          } catch {
            set(text);
          }
        },
      ),
    );
  let type =
    typeof fallback === "number"
      ? "number"
      : typeof fallback === "boolean"
        ? "checkbox"
        : /^#[0-9a-f]{6}$/i.test(fallback) && /^#[0-9a-f]{6}$/i.test(value)
          ? "color"
          : "text";
  return row(key, entry(key, value, type, set));
}
function worldPanel(s) {
  let w = worldOf(s),
    own = s.world?.pieces || [],
    fixed = w.preset ? worlds[w.preset]?.pieces.length : 0;
  binds.push(() =>
    on("addPiece", () =>
      change(() => {
        let kind = $("pieceKind").value,
          base = baseOf(worldOf(s)),
          mid = (n) => Math.round((s.aim[n] + s.endAim[n]) * 5) / 10;
        let list = ((s.world ??= {}).pieces ??= []);
        openPieces.clear();
        openPieces.add(list.length);
        // in front of the camera, on the ground of this world
        list.push({
          kind,
          pos: [mid(0), Math.abs(base) < 0.05 ? 0 : base, mid(2)],
          yaw: 0,
          scale: 1,
          options: {},
        });
      }),
    ),
  );
  return (
    title("World", "globe") +
    '<label class="row">Preset</label>' +
    selectBox(
      "worldPreset",
      [["", "None"], ...Object.keys(worlds).map((k) => [k, k])],
      w.preset ?? "",
      (v) =>
        change(() => {
          s.world ??= {};
          if (v) s.world.preset = v;
          else delete s.world.preset;
        }),
    ) +
    '<div class="actions"><select id="pieceKind" aria-label="Piece">' +
    Object.entries(kits)
      .filter(([, kit]) => Object.keys(kit).length)
      .map(
        ([name, kit]) =>
          '<optgroup label="' +
          esc(name) +
          '">' +
          Object.keys(kit)
            .map((k) => "<option>" + esc(k) + "</option>")
            .join("") +
          "</optgroup>",
      )
      .join("") +
    "</select>" +
    button("addPiece", "+ Add piece") +
    "</div>" +
    (fixed
      ? "<p>" +
        fixed +
        " pieces come with the preset. Pieces listed below are this shot’s own.</p>"
      : "") +
    own
      .map((piece, n) => {
        let at = piece.pos || [0, 0, 0];
        binds.push(() =>
          on("removePiece" + n, () =>
            change(() => {
              openPieces.clear();
              s.world.pieces.splice(n, 1);
            }),
          ),
        );
        return (
          '<details class="piece" data-n="' +
          n +
          '"' +
          (openPieces.has(n) ? " open" : "") +
          "><summary>" +
          esc(piece.kind) +
          "<small>" +
          +at[0].toFixed(1) +
          ", " +
          +at[2].toFixed(1) +
          "</small></summary>" +
          '<div class="row">Position · m</div><div class="triple">' +
          [0, 1, 2]
            .map(
              (j) =>
                "<label>" +
                "XYZ"[j] +
                entry(
                  piece.kind + " " + "XYZ"[j],
                  at[j],
                  "number",
                  (v) => ((piece.pos ??= [0, 0, 0])[j] = v),
                ) +
                "</label>",
            )
            .join("") +
          "</div>" +
          row(
            "Rotation · °",
            entry("Piece rotation", piece.yaw ?? 0, "number", (v) => {
              piece.yaw = v;
            }),
          ) +
          row(
            "Scale",
            entry("Piece scale", piece.scale ?? 1, "number", (v) => {
              piece.scale = v;
            }),
          ) +
          Object.entries(pieces[piece.kind]?.options || {})
            .map(([k, v]) => optionField(piece, k, v))
            .join("") +
          button("removePiece" + n, "Remove piece", "wide") +
          "</details>"
        );
      })
      .join("")
  );
}

document.onkeydown = (e) => {
  if (dialog.open || ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName))
    return;
  if (game && playKey(e)) return;
  if (e.key.toLowerCase() === "c" && !e.metaKey && !e.ctrlKey) {
    tab = "Camera";
    panel();
    $("openLab").click();
    return;
  }
  if (e.code === "Space") {
    e.preventDefault();
    $("play").click();
  }
  if (e.key === "Escape") {
    document.querySelector("section").classList.remove("big");
    drawing(false);
  }
  if (e.key === "ArrowRight") $("forward").click();
  if (e.key === "ArrowLeft") $("back").click();
  if (e.key === "z" && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    $(e.shiftKey ? "redo" : "undo").click();
  }
};
window.shotline = {
  catalog: () => clone(catalog),
  report: () => report(p),
  check: () => checkDraft(p),
  camera: (sec, width = 1280) => {
    let [j, f] = locate(p, sec);
    return cameraData(
      p.shots[j],
      f,
      p,
      width,
      Math.round(width / ratio(p) / 2) * 2,
    );
  },
  pass: async ({ j, t, next, width, height }) => ({
    image: frame(cv(), p.shots[j], t, width).toDataURL(),
    geometry: await geometryPass(p.shots[j], t, next, p, width, height),
  }),
  wave: (stem) => audio.wave(p, stem),
  depth: (sec, w) => {
    let [j, f] = locate(p, sec);
    return depth(p.shots[j], f, w);
  },
  get: () => clone(p),
  replace,
  seek: (v) => {
    pause();
    seek(v);
    return now();
  },
  inspect: () =>
    p.shots.map((s, n) => ({
      name: s.name,
      start: start(p, n),
      warnings: check(s),
    })),
  frame: (sec, marks = false, width = 1280) => {
    let [j, f] = locate(p, sec);
    return frame(cv(), p.shots[j], f, width, false, marks).toDataURL();
  },
  pack,
  video,
  cameras: (sec, width = 1920) => {
    let [j, f] = locate(p, sec);
    return grid(cv(), p.shots[j], f, width).toDataURL();
  },
  playState: () =>
    game &&
    clone({
      actor: game.actor,
      state: game.st,
      mode: game.mode,
      fly: game.fly,
      phase: game.rec?.phase ?? (game.review ? "review" : "walk"),
      samples: game.rec?.samples ?? game.samples ?? null,
      t,
    }),
};
on("lane", () => {
  lane = lane === "Picture" ? "Audio" : "Picture";
  timeline();
  paint();
});
pause();
views();
refresh();
if (live) setInterval(pull, 1200);
new ResizeObserver(() => {
  if (!busy) paint();
}).observe($("monitor"));
if (navigator.modelContext?.registerTool)
  for (let [name, description, properties, fn] of [
    ["read_previs", "Read the editable Shotline project", {}, () => clone(p)],
    [
      "replace_previs",
      "Validate and replace all shots. Read the existing project for schema.",
      { project: { type: "object" } },
      (x) => replace(x.project),
    ],
    [
      "inspect_previs",
      "Check framing and edit timing",
      {},
      () => window.shotline.inspect(),
    ],
    [
      "preview_previs",
      "Seek the visible monitor to seconds",
      { seconds: { type: "number" } },
      (x) => window.shotline.seek(x.seconds),
    ],
  ])
    navigator.modelContext.registerTool({
      name,
      description,
      inputSchema: {
        type: "object",
        properties,
        required: Object.keys(properties),
      },
      execute: async (x) => ({
        content: [{ type: "text", text: JSON.stringify(await fn(x)) }],
      }),
    });
