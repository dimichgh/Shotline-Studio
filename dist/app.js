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
import { render, ground, project, pickFocus } from "./scene.js";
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
if (db && !location.search.includes("cli"))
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
  if (!a.length || busy) return;
  pause();
  b.push([p, i, t]);
  [p, i, t] = a.pop();
  refresh();
  save();
}
on("undo", () => undo(history, future));
on("redo", () => undo(future, history));
async function preload(pr) {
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
function frame(canvas, s, f, w, plan = false, marks = false) {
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
  c.drawImage(render(s, f, p, w, h, plan), 0, 0);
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
function paint() {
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
  $("time").textContent = tc(now());
  if ($("head")) $("head").style.left = (now() / total(p)) * 100 + "%";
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
          (s.ease === "Hold"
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
    '</div><div id="head"></div>';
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
  $("play").innerHTML = ic("play");
  $("play").title = "Play (Space)";
  icons();
}
on("play", () => {
  if (playing) {
    pause();
    paint();
    return;
  }
  playing = true;
  $("play").innerHTML = ic("pause");
  icons();
  let base = performance.now() - (now() >= total(p) ? 0 : now() * 1000);
  function step() {
    if (!playing) return;
    let sec = (performance.now() - base) / 1000;
    if (sec >= total(p)) {
      if (loop) (base = performance.now()), (sec = 0);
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
    s.from = clone(s.to);
    s.aim = clone(s.endAim);
    s.focus = s.endFocus;
    s.lens = s.endLens;
    s.marks = [];
    s.prompt = "";
    s.items.forEach((o) => {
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
function panel() {
  tabs("tabs", [["Camera"], ["Scene"], ["Direction"]], tab, (x) => {
    tab = x;
    panel();
  });
  let s = shot(),
    o = s.items[idx];
  binds = [];
  let html = "";
  if (tab === "Camera")
    html =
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
      field(s, "set", "Set", ["Canyon", "Studio", "Plate"]) +
      field(s, "light", "Lighting", ["Sunset", "Daylight", "Moonlight"]) +
      button("plate", "Import background image", "outline wide") +
      "<hr>" +
      title("Cast & props", "box") +
      '<div class="actions"><select id="kind">' +
      ["Explorer", "Actor", "Lander", "Crate", "Rock", "Wall"]
        .map((k) => "<option>" + k + "</option>")
        .join("") +
      "</select>" +
      button("insert", "+ Add") +
      "</div>" +
      s.items
        .map((v, n) =>
          button(
            "obj" + n,
            ic("box") + v.type + " " + (n + 1),
            "wide " + (idx === n ? "active" : ""),
          ),
        )
        .join("") +
      (o
        ? vec(o, "pos", "Start · m") +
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
  $("panel").innerHTML = html;
  binds.forEach((fn) => fn());
  icons();
  if (tab === "Camera")
    on("pickFocus", () => {
      drawing(false);
      view = "Camera";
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
      on("remove", () => change(() => s.items.splice(idx, 1)));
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
      check(s).join(" ") || "All object centers in frame at sampled times.";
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
    ],
    view,
    (x) => {
      view = x;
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
  if (b) view = "Camera";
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
    if (z) change(() => (s.focus = s.endFocus = z));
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
  if (draw || busy) return;
  e.preventDefault();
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
      button("reset", "Load demo") +
      "</div><p>Projects autosave in this browser. Export JSON to keep a portable copy. Undo restores the previous project.</p>",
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
  let lens = (f, d) => {
    let h = (f * f) / ((s.stop * p.sensor) / 1200) + f,
      l = d * 1000;
    return {
      horizontalFovDegrees: (2 * Math.atan(p.sensor / (2 * f)) * 180) / Math.PI,
      nearMeters: (h * l) / (h + l - f) / 1000,
      farMeters: h <= l - f ? null : (h * l) / (h - l + f) / 1000,
    };
  };
  return { start: lens(s.lens, s.focus), end: lens(s.endLens, s.endFocus) };
}
function pack() {
  return {
    ...p,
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
        start: start(p, n),
        warnings: check(s),
        optics: optics(s),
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
      '<div id="progress"></div><hr>' +
      button("png", "Current frame · PNG", "wide outline") +
      button("depth", "Depth map · PNG", "wide outline") +
      button("bundle", "AI reference pack · JSON", "wide outline") +
      "<p>Includes first and last frames, clean and marked reference pairs, masks, paths, camera data, prompts and framing checks.</p>" +
      button("portable", "Editable project · JSON", "wide outline") +
      button("board", "Print storyboard / Save PDF", "wide outline"),
  );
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
document.onkeydown = (e) => {
  if (dialog.open || ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName))
    return;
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
};
pause();
views();
refresh();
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
