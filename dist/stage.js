import * as T from "./three.js";
import { water } from "./actions.js";
import { frostLayer } from "./world.js";
const { sin, cos, PI, max, min } = Math,
  V = T.Vector3,
  y = new V(0, 1, 0);
export function stage(g, o, { group, box, ball }) {
  const a = o.action,
    K = a.kind,
    S = o.scale,
    base = group(g),
    b = (...args) => box(base, ...args),
    gold = 0xffac39,
    ink = 0x172a38,
    white = 0xe4edef,
    steel = 0x496175;
  let update = () => {};
  function line(parent, color, width) {
    const l = box(parent, color, 0, 0, 0, width, 1, width);
    return (start, end) => {
      const v = new V(...start),
        d = new V(...end).sub(v);
      l.position.copy(v.addScaledVector(d, 0.5));
      l.scale.y = max(0.0001, d.length());
      l.quaternion.setFromUnitVectors(y, d.normalize());
    };
  }
  if (K === "Glass bump") {
    // The glass itself is never drawn: only its frost, and a guide line in the overhead plan.
    const guide = b(0x37d6ff, 0, 0.012, a.distance / S, 40 / S, 0.01, 0.03);
    guide.userData.guide = true;
    guide.castShadow = guide.receiveShadow = false;
    const frost = frostLayer(base);
    update = (m) => frost(m.frost || []);
  } else if (K.startsWith("Stairs")) {
    const n = a.steps,
      z = a.tread / S,
      h = a.rise / S;
    for (let i = 0; i <= n; i++) {
      const top = (K === "Stairs up" ? i : n - i) * h;
      b(
        i % 2 ? 0x365369 : 0x405d70,
        0,
        (top - 0.024) / 2,
        i * z,
        1.6,
        top + 0.024,
        z,
      );
      b(
        gold,
        0,
        top + 0.001,
        i * z + (K === "Stairs up" ? -1 : 1) * (z / 2 - 0.019),
        1.6,
        0.006,
        0.038,
      );
      if (i === 0 || i === n || i % 3 === 0)
        b(ink, 0.76, top + 0.46, i * z, 0.04, 0.92, 0.04);
    }
    line(
      base,
      ink,
      0.056,
    )(
      [0.76, 0.92 + (K === "Stairs up" ? 0 : n * h), 0],
      [0.76, 0.92 + (K === "Stairs up" ? n * h : 0), n * z],
    );
  } else if (K === "Sprint") {
    const d = a.distance / S,
      palette = [
        0xe44a28, 0x126997, 0xe4ac28, 0x287064, 0x752f58, 0xe4e8e2, 0x16304b,
        0x7156ab,
      ];
    const { body } = g.rig;
    body.traverse((m) => {
      if (m.material?.color.getHex() === 0x214357)
        m.material.color.set(palette[a.lane]);
    });
    box(body, white, 0, 1.22, 0.15, 0.246, 0.178, 0.016);
    for (let k = 0; k <= a.lane % 4; k++)
      box(
        body,
        ink,
        (-a.lane % 4) * 0.022 + k * 0.044,
        1.22,
        0.162,
        0.023,
        0.11,
        0.01,
      );
    b(
      a.lane % 2 ? 0xa34737 : 0xb04d3e,
      0,
      -0.014,
      d / 2,
      1.22 / S,
      0.03,
      d + 18,
    );
    b(white, -0.594 / S, 0.004, d / 2, 0.032, 0.009, d + 18);
    for (let z of [0, d]) b(white, 0, 0.007, z, 1.22 / S, 0.012, 0.085);
    for (let n = 10; n < a.distance; n += 10)
      b(gold, -0.44 / S, 0.008, n / S, 0.26, 0.012, 0.055);
    if (a.lane === 0) {
      b(0x467868, 8, -0.022, d / 2, 9, 0.048, d + 24);
      for (let n = 0; n < 4; n++)
        b(
          n % 2 ? 0x314457 : 0x3e596e,
          12 + n * 0.96,
          0.4 * n,
          d / 2,
          1,
          0.78,
          d + 30,
        );
      for (let i = -2; i < d / 5 + 3; i++) {
        b(i % 2 ? 0xd6e1df : 0x3b5362, 10, 0.55, 5 * i, 0.18, 1.1, 4.98);
        b(i % 2 ? 0x2b5d72 : gold, 9.89, 0.53, 5 * i, 0.08, 0.24, 3.9);
      }
    }
    if (a.lane === 0)
      for (let z of [0, d]) {
        b(ink, -0.85, 0.9, z, 0.055, 1.8, 0.055);
        b(gold, -0.85, 1.67, z + 0.17, 0.03, 0.25, 0.36);
      }
  } else if (K === "Throw") {
    const ballMesh = ball(g, gold, 0, 0, 0, 0.095, 0.095, 0.095);
    update = (m) =>
      ballMesh.position.fromArray(m.time < 0.7 ? m.limbs[0].hand : m.ball);
  } else if (K === "Prop recoil") {
    const prop = group(g);
    box(prop, ink, 0, 0.063, 0.095, 0.072, 0.089, 0.265);
    box(prop, 0x4a535b, 0, -0.025, 0, 0.063, 0.16, 0.078).rotation.x = -0.16;
    const flash = ball(prop, 0xffc257, 0, 0.075, 0.345, 0.086, 0.095, 0.145);
    flash.material.emissive.set(0xffad30);
    flash.material.emissiveIntensity = 4;
    const spill = new T.PointLight(0xffb95b, 0, 2.5);
    prop.add(spill);
    spill.position.z = 0.32;
    update = (m) => {
      prop.position.fromArray(m.limbs[0].hand);
      prop.position.x = 0;
      prop.rotation.x = -m.kick * 0.47;
      flash.visible = m.flash;
      spill.intensity = m.flash ? 4 : 0;
    };
  } else if (K === "Bar hang") {
    for (let k of [-1, 1]) {
      b(ink, k * 0.92, 1.168, 0, 0.07, 2.336, 0.07);
      b(steel, k * 0.92, 0.035, 0, 0.23, 0.07, 1.25);
    }
    b(gold, 0, 2.355, 0, 1.96, 0.048, 0.048);
  } else if (K === "Rope traverse" || K === "Rope climb") {
    if (K === "Rope climb") {
      let h = 2.75 + a.steps * 0.2;
      b(gold, 0, h * 0.5, 0.26, 0.046, h, 0.046);
      b(steel, 0, h, 0.26, 2, 0.085, 0.085);
    } else {
      const z = a.steps * 0.21;
      b(gold, 0, 2.355, z / 2, 0.049, 0.049, z + 1.8);
      for (let i of [-0.9, z + 0.9]) b(ink, 0, 1.23, i, 0.08, 2.46, 0.08);
    }
  } else if (K === "Jump rope") {
    const pieces = Array.from({ length: 28 }, () => line(g, gold, 0.021));
    update = (m) => {
      let prev = m.limbs[0].hand;
      for (let i = 1; i <= pieces.length; i++) {
        let u = i / pieces.length,
          r = sin(u * PI),
          theta = m.ropeAngle;
        let next = [-0.435 * cos(u * PI), prev[1], prev[2]];
        next[1] =
          m.limbs[0].hand[1] -
          (cos(theta) > 0 ? m.ropeDrop : 1.23) * cos(theta) * r;
        next[2] = m.limbs[0].hand[2] + 1.12 * sin(theta) * r;
        pieces[i - 1](prev, next);
        prev = next;
      }
    };
  } else if (water(K)) {
    const h = a.height / S;
    b(0x155d78, 0, -0.018, 2, 22, 0.048, 18);
    for (let i = -7; i <= 7; i++) b(0x28899d, i, 0.008, 2, 0.018, 0.01, 17);
    b(steel, 0, h / 2, -1.13, 0.86, h, 0.54);
    b(white, 0, h - 0.09, -0.71, 1.45, 0.18, 1.91);
    b(gold, 0, h - 0.035, 0.246, 1.46, 0.071, 0.044);
    const spray = Array.from({ length: 40 }, (_, i) =>
      ball(base, i % 3 ? 0xc5ebef : 0x6bbcd8, 0, 0, 0, 0.034, 0.08, 0.034),
    );
    update = (m) =>
      spray.forEach((p, i) => {
        let t = m.impact - (i % 7) * 0.042,
          r = t * (1 + (i % 6) * 0.32),
          v = 2.55 + (i % 11) * 0.27;
        p.position.set(
          sin(i * 2.4) * r,
          v * t - 4.905 * t * t,
          a.distance / S + cos(i * 2.4) * r,
        );
        p.visible = t > 0 && p.position.y > 0;
      });
  } else if (K === "Parachute") {
    let h = a.height / S;
    const plane = group(base, 0, h, -1.15);
    ball(plane, white, 0, 0.97, -3.05, 1.39, 1.34, 4.04);
    box(plane, steel, 0, 1.83, -3.15, 14, 0.18, 1.67);
    box(plane, ink, 0, 1.05, 1.04, 2.22, 2.12, 0.18);
    box(plane, steel, 0, -0.08, 1.28, 2.62, 0.16, 3.09);
    box(plane, gold, 0, 0.008, 2.73, 2.57, 0.025, 0.12);
    box(plane, white, 0, 2.17, 0.69, 2.58, 0.22, 1.64);
    box(plane, steel, 0, 2.66, 0.92, 5.38, 0.12, 1.15);
    for (let k of [-1, 1]) {
      box(plane, white, k * 1.205, 1.04, 0.46, 0.23, 2.16, 2.03);
      box(plane, gold, k * 1.34, 0.61, 0.45, 0.045, 0.18, 2.04);
      box(plane, white, k * 1.1, 2.98, 0.59, 0.15, 1.74, 1.47).rotation.x =
        0.26;
      box(plane, 0xe44a28, k * 1.1, 3.4, 0.72, 0.18, 0.34, 1.42).rotation.x =
        0.26;
      for (let i = 0; i < 5; i++)
        ball(plane, ink, k * 1.32, 1.34, -0.78 - i * 0.59, 0.08, 0.15, 0.18);
      ball(plane, steel, k * 3.25, 1.16, -3.28, 0.52, 0.58, 1.47);
      ball(plane, ink, k * 3.25, 1.16, -2.17, 0.37, 0.39, 0.47);
      line(plane, steel, 0.045)([k * 1.13, 1.81, 1.43], [k * 1.26, 0.05, 2.53]);
    }
    const canopy = group(g, 0, 4.3, 0),
      lines = [];
    for (let i = -5; i <= 5; i++) {
      const x = i * 0.42;
      ball(
        canopy,
        i % 3 ? 0xee5127 : white,
        x,
        -0.135 * x * x,
        0,
        0.33,
        0.31,
        1.27,
      );
      if (i % 2)
        for (let sign of [-1, 1]) lines.push([x, sign, line(g, white, 0.013)]);
    }
    const pack = box(g.rig.body, ink, 0, 1.24, -0.18, 0.38, 0.51, 0.19);
    update = (m) => {
      const u = m.open * (1 - 0.63 * m.landed);
      plane.position.z = -2.7 - m.time * 7;
      canopy.visible = u > 0.001;
      canopy.scale.set(max(0.001, u), max(0.001, u), max(0.001, u));
      canopy.position.y = 1.52 + 2.78 * u;
      for (let [x, sign, l] of lines) {
        const a = [Math.sign(x) * 0.196, 1.33, -0.05];
        l(
          a,
          u < 0.001
            ? a
            : [x * u, canopy.position.y - 0.135 * x * x * u, sign * u],
        );
      }
      pack.visible = true;
    };
  } else if (
    [
      "Kung fu",
      "Fight reaction",
      "Stage fight",
      "Crawl",
      "Fall",
      "Jump",
    ].includes(K)
  ) {
    b(
      K === "Fight reaction" ? 0x304251 : 0x375e70,
      0,
      -0.019,
      0,
      1.46,
      0.04,
      1.15,
    );
    b(gold, 0, 0.003, 0, 1.38, 0.005, 0.023);
    if (K === "Fight reaction")
      g.rig.body.traverse((m) => {
        if (m.material?.color.getHex() === 0x214357)
          m.material.color.set(0xc54e32);
      });
  }
  g.stage = (m) => {
    base.position.fromArray(m.root).negate();
    update(m);
  };
}
