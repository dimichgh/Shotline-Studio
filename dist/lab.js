import {
  bodies,
  glass,
  moves,
  stocks,
  framing,
  compose,
  applyLook,
  report,
  cameraData,
  restore,
  snapshot,
  take,
  brief,
  sample,
} from "./cine.js";
import { ratio, validate, clone } from "./model.js";
const $ = (x) => document.getElementById(x),
  esc = (x) =>
    String(x)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;"),
  round = (x) => Math.round(x * 1000) / 1000;
export function lab({ project, index, time, frame, modal, apply, download }) {
  const original = project.shots[index],
    dialog = document.querySelector("dialog"),
    aspect = ratio(project);
  let s = clone(original),
    section = "Setup",
    compare = false,
    reference = clone(original),
    playing = false,
    guide = "Clean",
    cursor = time,
    keyIndex = 0,
    draftMove = "Orbit right",
    undo = [],
    redo = [];
  s.cine ??= {};
  s.cine.moves ??= [];
  s.cine.keys ??= [];
  let controls = [];
  function register(fn) {
    let id = "lab-" + controls.length;
    controls.push(() => fn($(id)));
    return id;
  }
  const button = (text, fn, cls = "outline") =>
    '<button class="' +
    cls +
    '" id="' +
    register((el) => (el.onclick = () => fn())) +
    '">' +
    esc(text) +
    "</button>";
  function select(label, values, current, fn) {
    let id = register((el) => (el.onchange = () => fn(el.value)));
    return (
      '<label class="labField">' +
      label +
      '<select id="' +
      id +
      '">' +
      values
        .map((x) => {
          let [v, n] = Array.isArray(x) ? x : [x, x];
          return (
            '<option value="' +
            esc(v) +
            '" ' +
            (String(current) === String(v) ? "selected" : "") +
            ">" +
            esc(n) +
            "</option>"
          );
        })
        .join("") +
      "</select></label>"
    );
  }
  function input(label, value, fn, step = 0.01) {
    let id = register(
      (el) =>
        (el.onchange = () => {
          if (el.value === "") {
            el.value = value;
            return;
          }
          edit(() => fn(+el.value));
        }),
    );
    return (
      '<label class="labField">' +
      label +
      '<input type="number" step="' +
      step +
      '" id="' +
      id +
      '" value="' +
      round(value) +
      '"></label>'
    );
  }
  const vec = (label, a) =>
    '<div class="labVec"><small>' +
    label +
    "</small>" +
    a.map((x, i) => input("XYZ"[i], x, (v) => (a[i] = v))).join("") +
    "</div>";
  function edit(fn) {
    let before = clone(s);
    try {
      fn();
      validate({ ...project, shots: [s] });
      undo.push(before);
      if (undo.length > 50) undo.shift();
      redo = [];
      $("labError").textContent = "";
    } catch (e) {
      s = before;
      $("labError").textContent = e.message;
    }
    build();
    paint();
  }
  function history(a, b) {
    if (a.length) {
      b.push(s);
      s = a.pop();
      build();
      paint();
    }
  }
  modal(
    "Camera lab",
    '<div class="labGrid"><div class="labPreview"><div class="labMonitor"><canvas id="labCanvas"></canvas></div><div class="labMeta"><span id="labTime"></span><span id="labMeta"></span></div><div class="labPlay"><button class="primary" id="labPlay">Play</button><input type="range" id="labSeek" min="0" max="1" step=".001"><select id="labGuide"><option>Clean</option><option>Thirds</option><option>Safe areas</option><option>Exposure</option><option>Trajectory</option></select></div><div id="labBeats"></div><div id="compareBar" hidden><small>Reference</small><input id="wipe" type="range" min="0" max="1" step=".005" value=".5"><small>Draft</small></div><div id="labError" role="alert"></div></div><div class="labSettings"><div class="tabs" id="labTabs"></div><div id="labBody"></div></div></div><div class="labFoot"><button id="labUndo">Undo</button><button id="labRedo">Redo</button><div class="grow"></div><button id="labCancel">Cancel</button><button id="labApply" class="primary">Apply to shot</button></div>',
  );
  dialog.classList.add("labDialog");
  dialog.addEventListener(
    "close",
    () => {
      playing = false;
      dialog.classList.remove("labDialog");
    },
    { once: true },
  );
  const canvas = $("labCanvas"),
    ctx = canvas.getContext("2d"),
    tmp = document.createElement("canvas");
  $("labCancel").onclick = () => dialog.close();
  $("labApply").onclick = () => {
    dialog.close();
    apply(s, cursor);
  };
  $("labUndo").onclick = () => history(undo, redo);
  $("labRedo").onclick = () => history(redo, undo);
  $("labSeek").oninput = (e) => {
    stop();
    cursor = +e.target.value;
    paint();
  };
  $("labGuide").onchange = (e) => {
    guide = e.target.value;
    paint();
  };
  $("wipe").oninput = () => paint();
  function stop() {
    playing = false;
    $("labPlay").textContent = "Play";
  }
  $("labPlay").onclick = () => {
    if (playing) {
      stop();
      paint();
      return;
    }
    playing = true;
    $("labPlay").textContent = "Pause";
    let start =
      performance.now() - (cursor >= 1 ? 0 : cursor) * s.duration * 1000;
    function tick() {
      if (!playing || !dialog.open) return;
      cursor = Math.min(1, (performance.now() - start) / (s.duration * 1000));
      if (cursor === 1) stop();
      paint();
      if (playing) requestAnimationFrame(tick);
    }
    tick();
  };
  function paint() {
    if (!dialog.open) return;
    let w = Math.round(Math.min(playing ? 540 : 960, aspect * 850) / 2) * 2;
    frame(canvas, s, cursor, w);
    let h = canvas.height;
    let a = cameraData(s, cursor, project, w, h);
    $("labTime").textContent =
      (cursor * s.duration).toFixed(2) + " / " + s.duration + " s";
    $("labMeta").textContent =
      a.mm.toFixed(1) +
      " mm  ·  " +
      a.fov.toFixed(1) +
      "°  ·  ƒ/" +
      s.stop +
      "  ·  " +
      a.focus.toFixed(2) +
      " m";
    $("labSeek").value = cursor;
    $("compareBar").hidden = !compare;
    ctx.save();
    ctx.strokeStyle = "#fff9";
    ctx.lineWidth = 1.5;
    if (compare) {
      let x = +$("wipe").value * w;
      frame(tmp, reference, cursor, w);
      if (x > 0) ctx.drawImage(tmp, 0, 0, x, h, 0, 0, x, h);
      ctx.fillStyle = "white";
      ctx.fillRect(x, 0, 2, h);
    }
    if (guide === "Thirds") {
      for (let n of [1 / 3, 2 / 3]) {
        ctx.beginPath();
        ctx.moveTo(w * n, 0);
        ctx.lineTo(w * n, h);
        ctx.moveTo(0, h * n);
        ctx.lineTo(w, h * n);
        ctx.stroke();
      }
    }
    if (guide === "Safe areas")
      for (let n of [0.05, 0.1])
        ctx.strokeRect(w * n, h * n, w * (1 - 2 * n), h * (1 - 2 * n));
    if (guide === "Exposure") {
      let pix = ctx.getImageData(0, 0, w, h),
        d = pix.data;
      for (let i = 0; i < d.length; i += 4) {
        let l = 0.21 * d[i] + 0.72 * d[i + 1] + 0.07 * d[i + 2];
        if (l > 243) d.set([255, 60, 75], i);
        else if (l < 15) d.set([65, 75, 255], i);
        else if (l > 110 && l < 126) d.set([83, 200, 130], i);
        else d[i] = d[i + 1] = d[i + 2] = l;
      }
      ctx.putImageData(pix, 0, 0);
    }
    if (guide === "Trajectory") {
      let path = Array.from({ length: 101 }, (_, j) =>
          sample(s, j / 100, aspect, project.sensor),
        ),
        points = path.flatMap((v) => [v.pos, v.aim]),
        xmin = Math.min(...points.map((v) => v[0])),
        xmax = Math.max(...points.map((v) => v[0])),
        zmin = Math.min(...points.map((v) => v[2])),
        zmax = Math.max(...points.map((v) => v[2])),
        scale =
          0.75 *
          Math.min(
            w / Math.max(0.2, xmax - xmin),
            h / Math.max(0.2, zmax - zmin),
          ),
        map = (v) => [
          w * 0.5 + (v[0] - (xmin + xmax) / 2) * scale,
          h * 0.5 + (v[2] - (zmin + zmax) / 2) * scale,
        ];
      ctx.fillStyle = "#090a13c9";
      ctx.fillRect(0, 0, w, h);
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#b69aff";
      ctx.beginPath();
      path.forEach((v, n) =>
        n ? ctx.lineTo(...map(v.pos)) : ctx.moveTo(...map(v.pos)),
      );
      ctx.stroke();
      ctx.strokeStyle = "#7ce9d6";
      ctx.beginPath();
      ctx.moveTo(...map(a.position));
      ctx.lineTo(...map(a.aim));
      ctx.stroke();
      for (let [pt, color] of [
        [a.position, "white"],
        [a.aim, "#7ce9d6"],
      ]) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(...map(pt), 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    $("labBeats").style.setProperty("--cursor", cursor * 100 + "%");
  }
  function build() {
    let c = (s.cine ??= {}),
      keys = (c.keys ??= []),
      sequence = (c.moves ??= []),
      o = c.subject ?? s.follow ?? 0;
    let html = "",
      box = $("labBody"),
      scroll = box.scrollTop;
    controls = [];
    $("labTabs").innerHTML = [
      "Setup",
      "Framing",
      "Moves",
      "Path",
      "Optics",
      "Review",
    ]
      .map((n) =>
        button(
          n,
          () => {
            section = n;
            box.scrollTop = 0;
            build();
          },
          section === n ? "active" : "",
        ),
      )
      .join("");
    $("labUndo").disabled = !undo.length;
    $("labRedo").disabled = !redo.length;
    $("labBeats").innerHTML =
      sequence
        .map(
          (m) =>
            '<div style="margin-left:' +
            (m.start ?? 0) * 100 +
            "%;width:" +
            ((m.end ?? 1) - (m.start ?? 0)) * 100 +
            '%">' +
            esc(m.name) +
            "</div>",
        )
        .join("") ||
      "<small>" +
        keys.length +
        " path keys · " +
        esc(s.ease) +
        " interpolation</small>";
    const set = (k, v) => edit(() => applyLook(s, { [k]: v }));
    const choose = (label, k, values, def) =>
      select(label, values, c[k] ?? def, (v) => set(k, v || null));
    const subject = () =>
      select(
        "Subject",
        s.items.map((x, n) => [n, (x.name || x.type) + " " + (n + 1)]),
        o,
        (v) => set("subject", +v),
      );
    const heading = (x) => "<h3>" + x + "</h3>";
    if (section === "Setup") {
      html =
        heading("Camera and lens") +
        choose(
          "Body",
          "body",
          [["", "Project sensor"], ...Object.keys(bodies)],
          "",
        ) +
        choose(
          "Glass",
          "glass",
          [["", "Custom prime"], ...Object.keys(glass)],
          "",
        ) +
        choose("Film stock", "stock", Object.keys(stocks), "Neutral");
      let body = bodies[c.body],
        gate = body?.width || project.sensor;
      html +=
        "<p>" +
        gate +
        " mm sensor width · " +
        (36 / gate).toFixed(2) +
        "× crop" +
        (body ? " · " + body.latitude + " stop look" : "") +
        "</p>";
      html +=
        input("Lens · mm", s.lens, (v) => (s.lens = s.endLens = v)) +
        input("Aperture · ƒ/", s.stop, (v) => (s.stop = v)) +
        input("ISO", c.iso ?? 800, (v) => (c.iso = v), 100) +
        input("Exposure · EV", c.ev ?? 0, (v) => (c.ev = v), 0.25) +
        input(
          "White balance · K",
          c.temperature ?? 5600,
          (v) => (c.temperature = v),
          100,
        ) +
        input("Shutter · °", c.shutter ?? 0, (v) => (c.shutter = v), 15) +
        input(
          "Time samples",
          c.motionSamples ?? 4,
          (v) => (c.motionSamples = v),
          1,
        );
      html +=
        "<p>Profile responses are creative approximations. Use a 180° shutter for half-frame exposure. Zero disables temporal blur.</p>";
    }
    if (section === "Framing") {
      html = heading("Compose around a subject");
      if (!s.items.length)
        html += "<p>Add a cast member or prop in Scene to start.</p>";
      else
        html +=
          subject() +
          select(
            "Frame",
            [["", "Choose framing"], ...Object.keys(framing)],
            c.framing || "",
            (name) => {
              if (name) edit(() => compose(s, project, name, o));
            },
          ) +
          button(
            "Reframe",
            () =>
              edit(() =>
                compose(s, project, c.framing || "Medium", o, {
                  headroom: c.headroom,
                }),
              ),
            "outline wide",
          ) +
          choose("Focus", "focusMode", ["Manual", "Eye", "Subject"], "Manual") +
          input("Screen X", c.x ?? 0.5, (v) => (c.x = v)) +
          input("Screen Y", c.y ?? 0.5, (v) => (c.y = v)) +
          input("Lead room", c.lead ?? 0, (v) => (c.lead = v)) +
          input("Headroom", c.headroom ?? 0.08, (v) => {
            c.headroom = v;
            compose(s, project, c.framing || "Medium", o, { headroom: v });
          }) +
          "<p>Changing framing replaces the base path. Moves in the stack stay in place. Eye focus follows the rig’s eye anchor.</p>";
    }
    if (section === "Moves") {
      html =
        heading("Choreography") +
        choose(
          "Rig",
          "rig",
          ["Tripod", "Handheld", "Shoulder", "Steadicam", "Gimbal"],
          "Tripod",
        ) +
        input(
          "Stabilization",
          c.stabilize ?? 0,
          (v) => (c.stabilize = v),
          0.05,
        ) +
        input("Repeatable seed", c.seed ?? 17, (v) => (c.seed = v), 1);
      html +=
        select("Movement", Object.keys(moves), draftMove, (v) => {
          draftMove = v;
        }) +
        button(
          "Add movement",
          () =>
            edit(() => {
              sequence.push({
                name: draftMove,
                start: 0,
                end: 1,
                amount: moves[draftMove].amount,
                ease: "Smooth",
              });
            }),
          "wide primary",
        );
      html +=
        '<div class="actions">' +
        button("Sequence", () =>
          edit(() =>
            sequence.forEach((m, j) => {
              m.start = j / sequence.length;
              m.end = (j + 1) / sequence.length;
            }),
          ),
        ) +
        button("Overlap", () =>
          edit(() =>
            sequence.forEach((m) => {
              m.start = 0;
              m.end = 1;
            }),
          ),
        ) +
        button("Clear", () => edit(() => (c.moves = []))) +
        "</div>";
      sequence.forEach((m, n) => {
        let kind = moves[m.name].kind;
        html +=
          heading(n + 1 + " · " + esc(m.name)) +
          input(
            "Start · s",
            (m.start ?? 0) * s.duration,
            (v) => (m.start = v / s.duration),
          ) +
          input(
            "End · s",
            (m.end ?? 1) * s.duration,
            (v) => (m.end = v / s.duration),
          ) +
          input(
            "Amount",
            m.amount ?? moves[m.name].amount,
            (v) => (m.amount = v),
          ) +
          select(
            "Ease",
            ["Smooth", "Linear", "In", "Out"],
            m.ease || "Smooth",
            (v) => edit(() => (m.ease = v)),
          ) +
          '<div class="actions">' +
          (n
            ? button("Earlier", () =>
                edit(() => sequence.splice(n - 1, 0, ...sequence.splice(n, 1))),
              )
            : "") +
          button("Remove", () => edit(() => sequence.splice(n, 1))) +
          "</div>";
      });
      html +=
        "<p>Movement offsets are applied in list order. Distances use meters, angles use degrees, zoom uses a multiplier and dolly zoom uses a fraction of subject distance.</p>";
    }
    if (section === "Path") {
      html =
        heading("Bézier camera path") +
        button(
          "Add key at playhead",
          () =>
            edit(() => {
              let at = round(cursor),
                a = sample(
                  {
                    ...s,
                    follow: undefined,
                    cine: {
                      ...c,
                      rig: "Tripod",
                      moves: [],
                      focusMode: "Manual",
                    },
                  },
                  at,
                  aspect,
                  project.sensor,
                );
              let k = {
                at,
                pos: a.pos,
                aim: a.aim,
                roll: a.roll,
                lens: a.lens,
                focus: a.focus,
              };
              c.keys = [...keys.filter((v) => v.at !== at), k].sort(
                (a, b) => a.at - b.at,
              );
              keyIndex = c.keys.indexOf(k);
            }),
          "wide primary",
        );
      html += button(
        "View trajectory",
        () => {
          $("labGuide").value = guide = "Trajectory";
          paint();
        },
        "wide outline",
      );
      if (keys.length) {
        keyIndex = Math.min(keys.length - 1, keyIndex);
        let k = keys[keyIndex];
        html +=
          select(
            "Key",
            keys.map((v, i) => [i, round(v.at * s.duration) + " s"]),
            keyIndex,
            (v) => {
              keyIndex = +v;
              cursor = keys[keyIndex].at;
              build();
              paint();
            },
          ) +
          input("Time · s", k.at * s.duration, (v) => (k.at = v / s.duration)) +
          vec("Position", k.pos) +
          vec("Look at", k.aim) +
          input("Focal length", k.lens ?? s.lens, (v) => (k.lens = v)) +
          input("Roll · °", k.roll ?? s.roll, (v) => (k.roll = v)) +
          input("Focus · m", k.focus ?? s.focus, (v) => (k.focus = v));
        for (let n of ["in", "out", "aimIn", "aimOut"])
          html += k[n]
            ? vec(n, k[n]) + button("Auto " + n, () => edit(() => delete k[n]))
            : button(
                "Edit " + n + " handle",
                () =>
                  edit(
                    () => (k[n] = [...(n.startsWith("aim") ? k.aim : k.pos)]),
                  ),
                "wide outline",
              );
        html += button(
          "Delete key",
          () => edit(() => keys.splice(keyIndex, 1)),
          "wide outline",
        );
      }
      html +=
        "<p>Handles use world XYZ. Unset handles create smooth tangents. Keys start from the base camera before stacked moves and subject tracking.</p>";
    }
    if (section === "Optics") {
      let l = glass[c.glass] || {};
      html =
        heading("Lens character") +
        input("Distortion trim", s.dist, (v) => (s.dist = v)) +
        input("Vignette", s.vig, (v) => (s.vig = v));
      for (let [k, label, def] of [
        ["squeeze", "Squeeze", 1],
        ["breathing", "Breathing", 0],
        ["fringe", "Color fringing", 0],
        ["diffusion", "Diffusion", 0],
        ["halation", "Halation", 0],
        ["bloom", "Bloom", 0.08],
        ["flare", "Lens flare", 0],
        ["grain", "Film grain", bodies[c.body]?.grain || 0],
        ["readout", "Rolling shutter", bodies[c.body]?.readout || 0],
      ])
        html += input(label, c[k] ?? l[k] ?? def, (v) => (c[k] = v), 0.01);
      html +=
        button(
          "Use profile defaults",
          () =>
            edit(() => {
              for (let k of [
                "squeeze",
                "breathing",
                "fringe",
                "diffusion",
                "halation",
                "bloom",
                "flare",
                "grain",
                "readout",
              ])
                delete c[k];
            }),
          "wide outline",
        ) +
        "<p>Squeeze ranges from 1 to 2.5. Readout is in frame intervals. Exposure view shows clipped highlights in red, deep shadows in blue and midtones in green.</p>";
    }
    if (section === "Review") {
      let q = {
          ...project,
          shots: project.shots.map((x, j) => (j === index ? s : x)),
        },
        r = report(q)[index];
      html =
        heading("Check the cut") +
        "<p>Peak " +
        r.peakMetersPerSecond.toFixed(2) +
        " m/s · " +
        r.peakDegreesPerSecond.toFixed(1) +
        "°/s</p>";
      html +=
        r.warnings
          .map((w) =>
            button(
              w.seconds.toFixed(2) + " s · " + w.detail,
              () => {
                cursor = w.seconds / s.duration;
                paint();
              },
              "wide warning",
            ),
          )
          .join("") || "<p>No framing or motion flags in the samples.</p>";
      html +=
        heading("Compare takes") +
        button(
          compare ? "Hide wipe" : "Compare with original",
          () => {
            reference = original;
            compare = !compare;
            build();
            paint();
          },
          "wide outline",
        ) +
        '<input id="takeName" class="wide" value="Take ' +
        ((s.takes?.length || 0) + 1) +
        '">' +
        button(
          "Save current camera",
          () => edit(() => take(s, $("takeName").value)),
          "wide primary",
        );
      for (let a of s.takes || [])
        html +=
          "<p>" +
          esc(a.name) +
          '</p><div class="actions">' +
          button("Compare", () => {
            reference = clone(s);
            restore(reference, a.camera);
            compare = true;
            paint();
          }) +
          button("Restore", () => edit(() => restore(s, a.camera))) +
          button("Delete", () => edit(() => take(s, a.name, "Delete"))) +
          "</div>";
      html += button(
        "Export shot brief",
        () =>
          download(
            "shot-brief.json",
            new Blob([JSON.stringify(brief(s, project), null, 2)], {
              type: "application/json",
            }),
          ),
        "wide outline",
      );
    }
    box.innerHTML = html;
    controls.forEach((fn) => fn());
    box.scrollTop = scroll;
  }
  build();
  paint();
}
