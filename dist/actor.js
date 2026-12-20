import * as T from "./three.js";
import { faceAt } from "./performance.js";
const { sin, cos, abs, sqrt, PI, exp, max, min } = Math,
  V = T.Vector3,
  clamp = (x) => min(1, max(0, x));
function node(p, x = 0, y = 0, z = 0) {
  let n = new T.Group();
  p.add(n);
  n.position.set(x, y, z);
  return n;
}
function mesh(p, geo, color, x = 0, y = 0, z = 0) {
  let m = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({ color, roughness: 0.69, side: T.DoubleSide }),
  );
  p.add(m);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}
function ell(p, c, x, y, z, a, b, d, n = 24) {
  let m = mesh(p, new T.SphereGeometry(1, n, (n * 0.67) | 0), c, x, y, z);
  m.scale.set(a, b, d);
  return m;
}
function sheet(p, c, w, h, fn) {
  let geo = new T.PlaneGeometry(1, 1, w, h),
    m = mesh(p, geo, c),
    pos = geo.attributes.position;
  m.frustumCulled = false;
  m.update = (fn) => {
    for (let j = 0; j <= h; j++)
      for (let i = 0; i <= w; i++)
        pos.setXYZ(j * (w + 1) + i, ...fn(i / w, j / h));
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  };
  if (fn) m.update(fn);
  return m;
}
function strand(p, c, pts, r) {
  let path = new T.CatmullRomCurve3(pts.map((v) => new V(...v)));
  return mesh(p, new T.TubeGeometry(path, 14, r, 6, false), c);
}
const skin = 0xd99570,
  hair = 0x28191e,
  coat = 0x214357,
  trim = 0xf3a849;
function head(g) {
  let h = node(g, 0, 1.637, 0.014);
  h.scale.setScalar(0.001);
  let gauss = (x, y, a, b) => exp((-x * x) / (a * a) - (y * y) / (b * b));
  function surface(x, y) {
    let a = abs(x),
      base =
        96 *
        sqrt(
          max(
            0.001,
            1 - (y / 132) ** 2 - (x / (94 - 18 * clamp((-y - 18) / 92))) ** 2,
          ),
        );
    return (
      base +
      17 * gauss(x, y + 96, 38, 26) +
      9 * gauss(x, y + 59, 48, 29) +
      14 * gauss(x, y + 8, 12, 43) +
      24 * gauss(x, y + 29, 15, 14) +
      12 * gauss(a - 14, y + 33, 8, 8) -
      8 * gauss(a - 37, y - 6, 23, 14) +
      6 * gauss(a - 44, y + 21, 25, 19) +
      6 * gauss(a - 31, y - 27, 28, 12)
    );
  }
  let skull = sheet(h, skin, 160, 128, (u, v) => {
    let y = 131.99 * cos(v * PI),
      x =
        (94 - 18 * clamp((-y - 18) / 92)) *
        sin(v * PI) *
        sin((u - 0.5) * 2 * PI),
      a = cos((u - 0.5) * 2 * PI);
    return [x, y, a >= 0 ? surface(x, y) : 113 * sin(v * PI) * a];
  });
  let col = [],
    pos = skull.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = abs(pos.getX(i)),
      y = pos.getY(i),
      c = new T.Color(skin)
        .lerp(
          new T.Color(0xc4584f),
          0.46 * gauss(x - 52, y + 24, 21, 15) +
            0.32 * gauss(x, y + 30, 20, 12),
        )
        .lerp(new T.Color(0x854437), 0.56 * gauss(x - 35, y - 6, 26, 16));
    c.multiplyScalar(0.98 + 0.025 * sin(i * 43.26));
    col.push(...c.toArray());
  }
  skull.geometry.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  skull.material.vertexColors = true;
  skull.material.color.set(0xffffff);
  let parts = [];
  const cheekVertices = [];
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    if (z > 0 && y < 0 && y > -55 && abs(x) > 24)
      cheekVertices.push([i, y, z, gauss(abs(x) - 53, y + 24, 18, 12)]);
  }
  parts.push((f) => {
    for (const [i, y, z, weight] of cheekVertices) {
      pos.setY(i, y + weight * 3 * f.cheek);
      pos.setZ(i, z + weight * 2 * f.cheek);
    }
    pos.needsUpdate = true;
    skull.geometry.computeVertexNormals();
  });
  for (let k of [-1, 1]) {
    ell(h, skin, k * 87, -10, -3, 16, 30, 13);
    ell(h, 0xac5f50, k * 94, -10, 5, 7, 17, 6);
    ell(h, trim, k * 94, -31, 6, 4, 5, 4);
    let nostril = ell(
      h,
      0x713d37,
      k * 11,
      -37,
      surface(11, -37) + 1,
      4,
      1.8,
      2,
    );
    nostril.rotation.z = k * 0.2;
    parts.push((f) => {
      nostril.position.x = k * (11 + f.flare * 2);
      nostril.scale.x = 4 + f.flare * 2;
    });
    let root = node(h, k * 36, 5, 0),
      white = sheet(root, 0xfff2df, 36, 14),
      upper = sheet(root, 0x42212a, 36, 3),
      lower = sheet(root, 0xa1574b, 36, 3),
      crease = sheet(root, 0x9c5746, 36, 3),
      brow = sheet(root, hair, 40, 5),
      iris = node(root, 0, 0, 0);
    ell(iris, 0x152c33, 0, 0, 0, 10, 10, 2);
    ell(iris, 0x437477, 0, 0, 1, 8.4, 8.4, 1.6);
    ell(iris, 0x14232d, 0, 0, 2, 5, 5, 1.3);
    ell(iris, 0xffffff, -3, 3, 3.4, 2, 2, 1);
    ell(iris, 0xffffff, 3, -2, 3, 0.85, 0.85, 0.6);
    for (let n = 0; n < 24; n++) {
      let a = (n * 2 * PI) / 24;
      ell(
        iris,
        n % 2 ? 0x6c9888 : 0x285b59,
        6.7 * sin(a),
        6.7 * cos(a),
        2.12,
        0.32,
        1.28,
        0.24,
        8,
      ).rotation.z = -a;
    }
    for (let n = 0; n < 22; n++) {
      let x = k * (24 + ((n * 19) % 41)),
        y = -17 - ((n * 13.7) % 20);
      ell(
        h,
        0xb06a52,
        x,
        y,
        surface(x, y) + 0.16,
        0.48 + (n % 3) * 0.21,
        0.55,
        0.36,
        8,
      );
    }
    parts.push((f) => {
      let open = max(
        0.015,
        1 -
          f.blink -
          (k === 1 ? f.winkL : f.winkR) -
          f.squint * 0.66 +
          f.wide * 0.36 -
          0.18 * f.cheek,
      );
      let edge = (u, v) => {
        let a = 2 * u - 1,
          x = k * a * 21,
          y = (1 - a * a) * open * (11 - v * 19) + a * 2,
          z = surface(x + k * 36, y + 5) + 2 + 10 * (1 - a * a);
        return [x, y, z];
      };
      white.update(edge);
      iris.position.set(f.lookX * 7, f.lookY * 4, edge(0.5, 0)[2] + 1);
      iris.scale.y = min(1, open * 0.93);
      iris.visible = open > 0.1;
      for (let [m, q, off, size] of [
        [upper, 0, 0, 2.7],
        [lower, 1, -0.4, 1.1],
        [crease, 0, 5, 1],
      ])
        m.update((u, v) => {
          let [x, y, z] = edge(u, q);
          y += (off + size * v) * sin(PI * u);
          return [x, y, off ? surface(x + 36 * k, y + 5) + 1.2 : z + 1.7];
        });
      brow.update((u, v) => {
        let x = k * (u * 48 - 22),
          y =
            18 +
            sin(u * PI) * 7 +
            f.brow * 10 +
            f.inner * 14 * (1 - u) +
            k * f.asym * 7 +
            v * (7 - 5 * u) * Math.min(1, u * 9, (1 - u) * 8);
        return [x, y, surface(k * 36 + x, y + 5) + 2 + sin(v * PI) * 1.8];
      });
    });
  }
  let lips = [sheet(h, 0x873a40, 48, 8), sheet(h, 0xbd5b59, 48, 8)],
    inside = sheet(h, 0x461e2b, 48, 5),
    teeth = sheet(h, 0xffedda, 48, 4);
  ell(h, hair, 0, 47, -35, 102, 101, 99);
  ell(h, hair, 0, 99, 3, 94, 53, 77);
  for (let k of [-1, 1]) ell(h, hair, k * 85, 41, -4, 14, 53, 49);
  for (let j = 0; j < 46; j++) {
    let r = j / 45,
      x = -88 + 174 * r,
      a = sin(r * PI),
      y = 46 + 45 * a + 14 * sin(r * PI * 2);
    strand(
      h,
      [0x2f1e22, 0x41292a, 0x392426, 0x52302a][j % 4],
      [
        [x, y, surface(x, y) + 2],
        [x - 12 * a, y + 24, 65 * a + 29],
        [x - 24 * a, 109 + 43 * a, 20],
        [x - 12, 111 + 31 * a, -40],
        [x, 66, -97],
      ],
      4 + 2 * a,
    );
  }
  return (f, sec, voice) => {
    f.blink = max(f.blink, clamp(1 - abs(((sec + 0.8) % 3.27) - 1.63) / 0.105));
    h.rotation.set(f.nod * 0.43, f.turn * 0.78, f.tilt * 0.42);
    parts.forEach((fn) => fn(f));
    f.purse = clamp(f.purse + voice.round * 0.83);
    let jaw = clamp(f.jaw + voice.open * 0.84),
      wide = 31 + f.smile * 7 - f.purse * 9,
      opening = max(0.35, (jaw * 18 + max(0, f.smile) * 6) * (1 - f.lipPress));
    function mouth(u, v) {
      let a = u * 2 - 1,
        x = wide * a,
        y =
          -60 +
          f.smile * 10 * a * a +
          f.sneer * a * 4 -
          opening * (1 - a * a) * v;
      return [x, y, surface(x, y) + 4 + f.purse * 5];
    }
    inside.update(mouth);
    teeth.visible = opening > 3;
    teeth.update((u, v) => {
      let [x, y, z] = mouth(u, v * min(0.48, 5 / opening));
      return [x, y, z + 1.7];
    });
    lips.forEach((m, n) =>
      m.update((u, v) => {
        let [x, y, z] = mouth(u, n);
        y +=
          (n ? -7 : 4 + 2 * exp(-((abs(x) - 7) ** 2) / 26)) * sin(u * PI) * v;
        return [x, y, surface(x, y) + 4.5 + sin(PI * v) * 2.6 + f.purse * 5];
      }),
    );
  };
}
export function actor(g) {
  let body = node(g),
    animate = head(body);
  ell(body, skin, 0, 1.47, -0.018, 0.061, 0.142, 0.063);
  ell(body, coat, 0, 1.173, 0, 0.235, 0.327, 0.148);
  ell(body, 0x142a3b, 0, 1.43, 0, 0.133, 0.054, 0.113);
  for (let k of [-1, 1])
    strand(
      body,
      trim,
      [
        [k * 0.21, 1.354, 0.047],
        [k * 0.15, 1.331, 0.096],
        [k * 0.03, 1.25, 0.145],
        [k * 0.015, 1.06, 0.134],
      ],
      0.009,
    );
  let limbs = [];
  for (let k of [-1, 1]) {
    let a = node(body, k * 0.229, 1.344, 0),
      b = node(a, 0, -0.31, 0),
      l = node(body, k * 0.106, 0.921, 0),
      d = node(l, 0, -0.45, 0);
    ell(a, coat, 0, -0.119, 0, 0.087, 0.208, 0.098);
    ell(b, coat, 0, -0.122, 0, 0.071, 0.185, 0.076);
    ell(b, trim, 0, -0.24, 0, 0.062, 0.018, 0.065);
    ell(b, skin, 0, -0.319, 0, 0.047, 0.065, 0.031);
    for (let digit = 0; digit < 4; digit++) {
      let finger = ell(
        b,
        skin,
        (digit - 1.5) * 0.021,
        -0.39 + Math.abs(digit - 1) * 0.008,
        0.007,
        0.011,
        0.05 - Math.abs(digit - 1) * 0.005,
        0.013,
        12,
      );
      finger.rotation.z = (digit - 1.5) * 0.075;
    }
    ell(
      b,
      skin,
      -k * 0.046,
      -0.333,
      0.019,
      0.017,
      0.044,
      0.017,
      12,
    ).rotation.z = -k * 0.52;
    ell(l, 0x273245, 0, -0.181, 0, 0.109, 0.278, 0.119);
    ell(d, 0x253143, 0, -0.187, 0, 0.089, 0.251, 0.093);
    ell(d, 0x151924, 0, -0.413, 0.04, 0.089, 0.074, 0.159);
    limbs.push({ a, b, l, d, k });
  }
  g.perform = (o, t, seconds, voice) => {
    let pose =
        o.pose ||
        (o.path.length || o.pos.some((x, i) => x !== o.end[i])
          ? "Walk"
          : "Idle"),
      run = pose === "Run",
      moving =
        run ||
        pose === "Walk" ||
        (pose !== "Idle" &&
          (o.path.length > 0 || o.end.some((v, n) => o.pos[n] !== v))),
      wave = sin(seconds * (run ? 10 : 6)),
      bend = pose === "Crouch",
      j = o.joints || {};
    body.position.y =
      (bend ? -0.28 : 0) +
      (moving ? 0.04 * abs(wave) : 0.005 * sin(seconds * 3));
    animate(faceAt(o, t), seconds, voice);
    for (let { a, b, l, d, k } of limbs) {
      let side = k > 0 ? "left" : "right",
        offset = (x) => ((j[side + x] || 0) * PI) / 180;
      a.rotation.set(
        (moving ? wave * k * 0.55 : 0) -
          (pose === "Reach" ? 1.23 : pose === "Point" && k < 0 ? 1.54 : 0) +
          offset("Arm"),
        0,
        k *
          (pose === "Hands up" ? 2.66 : pose === "Wave" && k < 0 ? 1.84 : 0.13),
      );
      b.rotation.set(
        (run ? -1.21 : -0.14) + offset("Elbow"),
        0,
        pose === "Wave" && k < 0 ? -1.05 + 0.46 * sin(seconds * 7) : 0,
      );
      l.rotation.x =
        (bend ? -0.86 : moving ? -k * wave * (run ? 0.87 : 0.45) : 0) +
        offset("Leg");
      d.rotation.x =
        (bend
          ? 1.58
          : moving
            ? max(0, k * cos(seconds * (run ? 10 : 6))) * (run ? 1.26 : 0.58)
            : 0) + offset("Knee");
    }
  };
}
