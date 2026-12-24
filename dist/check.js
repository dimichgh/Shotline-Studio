// The check every draft passes before anyone is shown it. It poses each shot and measures the figures themselves (where
// the eyes point, where the hands are, what the lens sees), so a wrong setting can't vouch for itself.
// check(project) -> {ok, shots: [{name, measured}], fails: [...], notes: [...]}. fails break a stated intent or physical
// sense; notes are for a director's judgement.
import * as T from "./three.js";
import { poseAt, navigation } from "./scene.js";
import { targetPoint, EYE_X, EYE_Y } from "./intent.js";
import { position, bodyTime, faceAt } from "./performance.js";
import { iceLevel } from "./ice.js";
import { start, ratio } from "./model.js";
const V = T.Vector3,
  DEG = 180 / Math.PI,
  RATE = 8,
  r2 = (x) => +x.toFixed(2),
  angle = (a, b) => a.angleTo(b) * DEG,
  ray = new T.Raycaster();
const flat = (v) => new V(v.x, 0, v.z).normalize();

function figure(s, i, g, t) {
  const o = s.items[i],
    head = g.rig.body.userData.head,
    f = head.userData.face,
    eyes = head.localToWorld(new V(0, 5, 94)),
    q = head.getWorldQuaternion(new T.Quaternion()),
    ex = (f.lookX * EYE_X) / DEG,
    ey = (f.lookY * EYE_Y) / DEG,
    limb = (k) => g.rig.limbs.find((l) => l.k === k),
    hand = (k) => limb(k).wrist.localToWorld(new V(0, -0.06, 0)),
    shoulder = (k) => limb(k).a.getWorldPosition(new V());
  return {
    o,
    eyes,
    top: head.localToWorld(new V(0, 135, 0)),
    chin: head.localToWorld(new V(0, -105, 60)),
    look: new V(Math.sin(ex) * Math.cos(ey), Math.sin(ey), Math.cos(ex) * Math.cos(ey)).applyQuaternion(q).normalize(),
    lids: f.blink,
    jaw: faceAt(o, t).jaw || 0,
    hand: { left: hand(1), right: hand(-1) },
    shoulder: { left: shoulder(1), right: shoulder(-1) },
    feet: g.rig.limbs.map((l) => l.foot.localToWorld(new V(0, -0.074, 0.04))),
    base: g.position.clone(),
    ice: o.ice ? g.position.y + iceLevel(o, t) * 2 * o.scale : -1e9,
    moving: Math.hypot(...position(o, Math.min(1, t + 0.02)).map((x, k) => x - position(o, Math.max(0, t - 0.02))[k])) > 1e-4,
    pose: o.pose,
  };
}
export function check(p) {
  const fails = [],
    notes = [],
    seen = new Set(),
    shots = [],
    events = {};
  const say = (list, j, code, t, text) => {
    const key = j + code;
    if (seen.has(key)) return;
    seen.add(key);
    list.push({ shot: p.shots[j].name, at: r2(start(p, j) + t * p.shots[j].duration), code, text });
  };
  const happen = (who, what, time) => {
    const k = who + "|" + what;
    if (events[k] == null) events[k] = time;
  };
  const still = {},
    was = {};
  let last = null;
  p.shots.forEach((s, j) => {
    const n = Math.max(6, Math.ceil(s.duration * RATE)),
      nav = s.set === "World" ? navigation(s) : null,
      worst = new Map(),
      measured = {};
    let first, end;
    for (let k = 0; k <= n; k++) {
      const t = k / n,
        time = start(p, j) + t * s.duration,
        { objs, camera: cam, shot } = poseAt(s, t, p),
        st = shot.st,
        fig = {};
      s.items.forEach((o, i) => {
        if (o.type === "Actor" && objs[i].rig) fig[o.name ?? "Actor " + i] = figure(s, i, objs[i], st);
      });
      const screen = (v) => {
          const q = v.clone().project(cam);
          return { x: q.x, y: q.y, on: Math.abs(q.x) <= 1 && Math.abs(q.y) <= 1 && q.z < 1 && v.clone().applyMatrix4(cam.matrixWorldInverse).z < 0 };
        },
        hiddenBy = (v, name, hand) => {
          const d = v.clone().sub(cam.position),
            far = d.length() - 0.12;
          ray.set(cam.position, d.normalize());
          ray.far = far;
          for (const [other, f] of Object.entries(fig)) {
            if ((other === name && !hand) || f.o.hidden || f.o.statue?.split) continue; // the ray does not know about the gap in a split statue
            // his own head can hide his own hand
            const c = f.base.clone();
            c.y += 0.9 * f.o.scale;
            if (ray.ray.distanceToPoint(c) > 1.2) continue;
            const g = objs[s.items.indexOf(f.o)],
              m = [];
            const arms = new Set();
            if (other === name) g.rig.limbs.forEach((l) => l.a.traverse((q) => arms.add(q)));
            g.traverse((q) => q.isMesh && !q.userData.overlay && !q.userData.guide && !arms.has(q) && m.push(q));
            if (ray.intersectObjects(m, false).length) return other === name ? "their own body" : other;
          }
          return null;
        },
        size = (f) => {
          const a = f.top.clone().project(cam).y,
            b = f.base.clone().project(cam).y;
          return Math.abs(a - b) / 2; // body height as a share of the frame's
        };
      const spot = { eyes: (f) => [f.eyes], face: (f) => [f.top, f.chin], "left hand": (f) => [f.hand.left], "right hand": (f) => [f.hand.right], feet: (f) => f.feet, body: (f) => [f.top, ...f.feet] };

      // --- stated intent
      for (const c of s.intent || []) {
        if (c.order || t < (c.from ?? 0) - 1e-6 || t > (c.to ?? 1) + 1e-6) continue;
        const key = JSON.stringify(c),
          keep = (value, bad, text) => {
            const w = worst.get(key);
            if (!w || value > w.value) worst.set(key, { value, bad, text, t, c });
          };
        if (c.apart) {
          const [a, b] = c.apart.map((x) => targetPoint(s, x, st)),
            d = Math.hypot(a[0] - b[0], a[2] - b[2]);
          keep(-d, d < c.min, `${c.apart.join(" and ")} are ${r2(d)} m apart (at least ${c.min})`);
          continue;
        }
        if (c.close) continue;
        if (c.shy) {
          const [a, b] = c.shy.map((x) => fig[x]);
          if (!a || !b) continue;
          const off = Math.max(angle(a.look, b.eyes.clone().sub(a.eyes).normalize()), angle(b.look, a.eyes.clone().sub(b.eyes).normalize()));
          keep(-off, off < 14 && a.lids < 0.5 && b.lids < 0.5, `${c.shy.join(" and ")} ${off < 14 ? "look at each other at the same moment" : "never meet eyes"}`);
          continue;
        }
        const f = fig[c.who];
        if (!f) continue;
        if (c.looks != null || c.unaware != null) {
          const to = new V(...targetPoint(s, c.looks ?? c.unaware, st)).sub(f.eyes).normalize(),
            off = angle(f.look, to);
          if (c.looks != null) keep(off, off > 8, `${c.who}'s eyes are ${Math.round(off)}° off ${c.looks}`);
          else keep(-off, off < 25, `${c.who} looks ${Math.round(off)}° away from ${c.unaware}${off < 25 ? ", and should be unaware" : ""}`);
        }
        if (c.reaches != null) {
          const h = c.hand || "right",
            arm = f.hand[h].clone().sub(f.shoulder[h]),
            to = new V(...targetPoint(s, c.reaches, st)).sub(f.shoulder[h]),
            off = angle(flat(arm), flat(to)),
            up = Math.asin(arm.y / arm.length()) * DEG;
          keep(off + (up < -40 ? 100 : 0), off > 20 || up < -40, `${c.who}'s ${h} arm points ${Math.round(off)}° off ${c.reaches}, ${Math.round(up)}° from level`);
        }
        if (c.shows) {
          const pts = spot[c.shows](f),
            out = pts.filter((v) => !screen(v).on).length,
            by = out ? null : pts.map((v) => hiddenBy(v, c.who, /hand/.test(c.shows))).find(Boolean);
          if (!out && !by && screen(f.eyes).on)
            for (const x of Object.keys(fig))
              if (x !== c.who && !fig[x].o.hidden && !(s.intent || []).some((q) => q.who === x) && screen(fig[x].eyes).on && size(fig[x]) > size(f) * 1.25)
                say(notes, j, "extra " + x, t, `${x} is bigger in the frame than ${c.who} and draws the eye`);
          keep(out ? 2 : by ? 1 : 0, !!(out || by), out ? `${c.who}'s ${c.shows} out of frame` : by ? `${c.who}'s ${c.shows} hidden by ${by}` : `${c.who}'s ${c.shows} seen`);
        }
        if (c.focus) {
          const d = -f.eyes.clone().applyMatrix4(cam.matrixWorldInverse).z,
            blur = (shot.focal ** 2 * Math.abs(d - shot.focus)) / (s.stop * Math.max(0.01, d) * Math.max(1, shot.focus * 1000 - shot.focal)) / shot.gate;
          keep(blur, blur > 1 / 350, `${c.who} is ${blur > 1 / 350 ? "out of" : "in"} focus`);
        }
      }

      // --- what holds for any shot
      const names = Object.keys(fig).filter((x) => !fig[x].o.hidden);
      for (const name of names) {
        const f = fig[name],
          at = screen(f.eyes),
          big = size(f);
        if (at.on && f.lids < 0.5 && big > 0.25) {
          const lens = angle(f.look, cam.position.clone().sub(f.eyes).normalize());
          if (lens < (big > 0.55 ? 4 : 6) && !(s.intent || []).some((c) => c.who === name && c.looks === "lens")) say(notes, j, "lens " + name, t, `${name} looks into the lens (${r2(lens)}°)`);
        }
        if (at.on && !screen(f.top).on && big < 1.6 && screen(f.top).y > 1) say(notes, j, "crop " + name, t, `the top of ${name}'s head is cut off in a shot this wide`);
        if (nav && !(f.o.stopAt != null && f.o.stopAt === f.o.startAt)) {
          const low = Math.min(...f.feet.map((v) => v.y)),
            // on a curb the two feet may stand at two heights, so any ground under the body or a foot will do
            floor = [f.base, ...f.feet].map((v) => nav.heightAt(v.x, v.z, f.base.y + 0.1)).sort((a, b) => Math.abs(low - a) - Math.abs(low - b))[0];
          if (Math.abs(low - floor) > 0.09 && !(f.o.hops && low > floor && low - floor < 0.45)) say(fails, j, "ground " + name, t, `${name}'s lower foot is ${Math.round((low - floor) * 100)} cm ${low > floor ? "above" : "under"} the ground`);
          if (!f.o.seated && nav.blocked(f.base.x, f.base.z, f.base.y, 0.1)) say(fails, j, "wall " + name, t, `${name} walks through something solid`);
        }
        for (const other of names)
          if (other > name) {
            const d = Math.hypot(f.base.x - fig[other].base.x, f.base.z - fig[other].base.z);
            if (d < 0.42 && !(s.intent || []).some((c) => c.close?.includes(name) && c.close.includes(other))) say(fails, j, "touch " + name + other, t, `${name} and ${other} are ${r2(d)} m apart: bodies overlap`);
          }
        if (cam.position.distanceTo(f.eyes) < 0.35) say(notes, j, "near " + name, t, `the camera is ${r2(cam.position.distanceTo(f.eyes))} m from ${name}'s face`);
      }
      if (nav?.blocked(cam.position.x, cam.position.z, cam.position.y - 0.5, 0.02)) say(fails, j, "camera", t, "the camera is inside something solid");

      // --- events
      for (const [name, f] of Object.entries(fig)) {
        if (f.moving) (happen(name, "steps", time), (still[name] = null));
        else if (events[name + "|steps"] != null) happen(name, "stops", time);
        const foot = Math.min(...f.feet.map((v) => v.y));
        if (f.ice > foot + 0.02) happen(name, "ice", time);
        if (f.ice > f.chin.y) happen(name, "ice face", time);
        if (f.jaw > 0.45) happen(name, "calls", time);
        for (const h of ["left", "right"]) {
          const arm = f.hand[h].clone().sub(f.shoulder[h]);
          if (Math.asin(arm.y / arm.length()) * DEG > -40) happen(name, "lifts " + h, time); // past any walking swing
          if (f.ice > f.hand[h].y) happen(name, "ice hand " + h, time);
        }
        const on = !f.o.hidden && (screen(f.top).on || screen(f.eyes).on);
        if (was[name] && !on) happen(name, "leaves", time);
        was[name] = on;
      }
      const state = { fig, cam: cam.position.clone(), dir: cam.getWorldDirection(new V()), size: Object.fromEntries(names.map((x) => [x, size(fig[x])])), x: Object.fromEntries(names.map((x) => [x, screen(fig[x].eyes)])), side: {} };
      for (const name of names) {
        // which way this face looks on screen: right +, left -
        const right = new V().setFromMatrixColumn(cam.matrixWorld, 0);
        state.side[name] = Math.asin(Math.max(-1, Math.min(1, fig[name].look.dot(right)))) * DEG;
      }
      first ??= state;
      end = state;
    }
    for (const w of worst.values()) {
      if (w.bad) say(fails, j, JSON.stringify(w.c), w.t, w.text);
      measured[JSON.stringify(w.c)] = w.text;
    }
    // --- the cut into this shot
    if (last && p.shots[j - 1].scene === s.scene) {
      const both = Object.keys(first.size).filter((x) => last.size[x] && first.x[x].on && last.x[x].on),
        lead = both.sort((a, b) => first.size[b] - first.size[a])[0];
      if (lead) {
        const turn = angle(last.dir, first.dir),
          grow = Math.max(first.size[lead] / last.size[lead], last.size[lead] / first.size[lead]);
        if (turn < 25 && grow < 1.35) say(notes, j, "jump", 0, `the cut barely changes the view of ${lead} (${Math.round(turn)}°, size ×${r2(grow)}): it will jump`);
        const a = last.side[lead],
          b = first.side[lead];
        if (Math.abs(a) > 6 && Math.abs(b) > 6 && a * b < 0) say(notes, j, "eyeline", 0, `${lead} looks ${a > 0 ? "right" : "left"} before the cut and ${b > 0 ? "right" : "left"} after it`);
        const gap = last.fig[lead].base.distanceTo(first.fig[lead].base);
        if (gap > 0.6 && !p.shots[j].jump) say(fails, j, "place " + lead, 0, `${lead} jumps ${r2(gap)} m across the cut`);
      }
      if (!p.shots[j].jump && JSON.stringify(p.shots[j - 1].world) !== JSON.stringify(s.world) || p.shots[j - 1].set !== s.set || p.shots[j - 1].light !== s.light) say(fails, j, "world", 0, "same scene, but the set or light is different from the shot before");
    }
    last = end;
    shots.push({ name: s.name, intent: (s.intent || []).length, measured });
    if (!s.intent?.length) say(fails, j, "intent", 0, "no intent written: say what this shot is for before blocking it");
  });
  p.shots.forEach((s, j) => {
    for (const c of s.intent || [])
      if (c.order) {
        const when = c.order.map((e) => events[e.who + "|" + e.does + (["lifts", "ice hand"].includes(e.does) ? " " + (e.hand || "right") : "")]),
          text = c.order.map((e, i) => `${e.who} ${e.does}${e.hand ? " " + e.hand : ""} ${when[i] == null ? "never" : r2(when[i]) + " s"}`).join(", ");
        shots[j].measured.order = text;
        if (when.some((x, i) => x == null || (i && x < when[i - 1]))) say(fails, j, "order", 0, "wrong order: " + text);
      }
  });
  return { ok: !fails.length, seconds: r2(start(p, p.shots.length)), shots, fails, notes };
}
