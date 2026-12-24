import { stage } from "./stage.js";
import { gait, plant } from "./gait.js";
import { updateCamera, opticsFor } from "./cine.js";
import { grade, fragment } from "./optical.js";
import { actor } from "./actor.js";
import { position, heading, leanAt, usesWaist } from "./performance.js";
import { iceShell } from "./ice.js";
import { buildPlastic, plasticActor, plasticHold } from "./plastic.js";
import { statueSkin, buildDrops } from "./statue.js";
import { gazeAt } from "./intent.js";
import { speechLevel } from "./sound.js";
import * as T from "./three.js";
import { mergeGeometries } from "./utils.js";
import { buildStreet, lookSignature } from "./world.js";
import { buildWorld, worldOf, baseOf, propMeshes } from "./env.js";
const V = T.Vector3,
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(45, 1, 0.035, 500),
  top = new T.OrthographicCamera(-12, 12, 10, -10, 0.01, 160);
export const renderer = new T.WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: true,
  alpha: true,
});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const sun = new T.DirectionalLight(0xffdfb4, 3.1),
  skyLight = new T.HemisphereLight(0xffebdf, 0xb17f81, 1.6);
const keyLight = new T.DirectionalLight(0xffe7d4, 2.1);
keyLight.position.set(-3, 5, 5);
scene.add(sun, skyLight, keyLight);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {
  left: -21,
  right: 21,
  top: 21,
  bottom: -21,
  far: 100,
});
sun.shadow.bias = -0.00025;
sun.shadow.normalBias = 0.012;
const sky = new T.Mesh(
  new T.SphereGeometry(260, 48, 32),
  new T.ShaderMaterial({
    side: T.BackSide,
    uniforms: { dir: { value: new V() }, tint: { value: new T.Color() } },
    vertexShader:
      "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 v;uniform vec3 dir;uniform vec3 tint;void main(){vec3 p=normalize(v);float d=distance(p,dir);vec3 c=mix(vec3(1.,.47,.205),vec3(.18,.21,.44),smoothstep(-.03,.42,p.y));c+=vec3(.65,.38,.09)*exp(-d*6.)+vec3(1.,1.,.65)*(1.-smoothstep(.038,.04,d));gl_FragColor=vec4(c*tint,1.);
#include <colorspace_fragment>
}`,
  }),
);
scene.add(sky);
let seed = 161;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
function group(p, x = 0, y = 0, z = 0) {
  let g = new T.Group();
  p.add(g);
  g.position.set(x, y, z);
  return g;
}
function mesh(p, geo, c, x, y, z, a, b, d) {
  let m = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      color: c,
      flatShading: true,
      roughness: 0.86,
    }),
  );
  m.position.set(x, y, z);
  m.scale.set(a, b, d);
  m.castShadow = m.receiveShadow = true;
  p.add(m);
  return m;
}
const box = (p, ...q) => mesh(p, new T.BoxGeometry(), ...q),
  ball = (p, ...q) => mesh(p, new T.SphereGeometry(1, 16, 10), ...q),
  rock = (p, ...q) => mesh(p, new T.DodecahedronGeometry(), ...q);
function bake(g) {
  if (!g.children.length) return;
  g.updateMatrixWorld();
  let ar = [];
  for (let m of g.children) {
    let a = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
    a.applyMatrix4(m.matrix);
    a.deleteAttribute("uv");
    let v = [];
    for (let j = 0; j < a.attributes.position.count; j++)
      v.push(...m.material.color.toArray());
    a.setAttribute("color", new T.Float32BufferAttribute(v, 3));
    ar.push(a);
    m.material.dispose();
    m.geometry.dispose();
  }
  g.clear();
  let m = new T.Mesh(
    mergeGeometries(ar),
    new T.MeshStandardMaterial({ vertexColors: true, flatShading: true }),
  );
  m.castShadow = m.receiveShadow = true;
  g.add(m);
}
let land = group(scene),
  floor = box(scene, 0xb36950, 0, -0.1, 0, 340, 0.2, 340);
// Shade the floor itself so the contact cue never writes extra IDs or depth.
const contacts = Array.from({ length: 32 }, () => new T.Vector4()),
  contactCount = { value: 0 };
const contactShade = (material) => {
 material.onBeforeCompile = (shader) => {
  shader.uniforms.contacts = { value: contacts };
  shader.uniforms.contactCount = contactCount;
  shader.vertexShader =
    "varying vec2 floorPoint;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n floorPoint=(modelMatrix*vec4(position,1.)).xz;",
    );
  shader.fragmentShader =
    "varying vec2 floorPoint; uniform vec4 contacts[32]; uniform int contactCount;\n" +
    shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
 for(int i=0;i<32;i++){
   if(i>=contactCount)break;
   vec4 c=contacts[i];
   vec2 d=(floorPoint-c.xy)*c.z;
   outgoingLight*=1.-c.w*exp(-dot(d,d));
 }
 #include <opaque_fragment>`,
    );
 };
};
contactShade(floor.material);
for (let i = 0; i < 110; i++) {
  let a = i * 2.4,
    r = 38 + rand() * 68,
    h = 3 + rand() * 14,
    x = Math.cos(a) * r,
    z = Math.sin(a) * r;
  if (z < 0 && Math.abs(x / r - 0.16) < 0.28) h *= 0.36;
  let w = 3 + rand() * 10;
  for (let j = 0; j < 4; j++)
    mesh(
      land,
      new T.CylinderGeometry(0.65, 1, 7),
      [0x693c48, 0x884c49, 0x713847, 0x904c46][j],
      x + j * 0.4,
      h * (0.08 + j * 0.2),
      z,
      w * (1 - j * 0.16),
      h * 0.38,
      w * (1 - j * 0.16),
    );
}
for (let i = 0; i < 2400; i++) {
  let x = rand() * 62 - 31,
    z = rand() * 46 - 33,
    s = 0.018 + rand() ** 5 * (Math.abs(x) > 6 ? 1.7 : 0.24);
  if (Math.abs(x) < 1.5) s *= 0.25;
  rock(
    land,
    [0x673735, 0x925142, 0xd98759, 0xa85c43][i % 4],
    x,
    0,
    z,
    s * 1.35,
    s * 0.66,
    s,
  ).rotation.y = rand() * 6;
}
for (let i = 0; i < 800; i++)
  rock(
    land,
    i % 2 ? 0xc37752 : 0x9d5445,
    rand() * 50 - 25,
    -0.001,
    rand() * 40 - 28,
    rand() * 2,
    0.009,
    rand() * 0.18,
  );
bake(land);
const street = buildStreet(scene);
const world = buildWorld(scene, contactShade),
  plastic = buildPlastic(scene),
  drops = buildDrops(scene);
scene.add(sun.target);
// Walk heights and obstacles of a World shot (play mode, agents).
export function navigation(s) {
  world.update(s, s.set === "World");
  return s.set === "World" ? world.nav() : null;
}
// The overhead view follows the shot in a World and stays on the stage origin elsewhere.
export const planCenter = (s) => (s.set === "World" ? [(s.aim[0] + s.endAim[0]) / 2, (s.aim[2] + s.endAim[2]) / 2] : [0, -3]);
let guides = [];
function astronaut(g) {
  let white = 0xeaddc7,
    black = 0x292633,
    red = 0xe44a17;
  ball(g, red, 0, 1.13, 0, 0.246, 0.354, 0.16);
  box(g, black, 0, 0.94, 0, 0.41, 0.09, 0.31);
  ball(g, black, 0, 1.44, 0, 0.205, 0.081, 0.18);
  ball(g, white, 0, 1.626, 0, 0.226, 0.231, 0.218);
  ball(g, 0x17192a, 0, 1.63, -0.074, 0.214, 0.17, 0.19);
  ball(g, 0x814335, 0, 1.66, -0.113, 0.205, 0.119, 0.156);
  box(g, black, 0, 1.21, 0.172, 0.365, 0.52, 0.2);
  box(g, white, 0, 1.245, 0.22, 0.333, 0.415, 0.175);
  box(g, 0x564d4b, 0, 1.24, 0.311, 0.26, 0.22, 0.012);
  for (let i = 0; i < 5; i++)
    box(g, black, 0, 1.18 + 0.03 * i, 0.321, 0.19, 0.015, 0.01);
  box(g, red, 0, 1.397, 0.312, 0.23, 0.042, 0.01);
  box(g, black, 0.155, 1.55, 0.224, 0.013, 0.38, 0.013);
  g.limbs = [];
  for (let k of [-1, 1]) {
    ball(g, black, k * 0.209, 1.614, 0, 0.035, 0.085, 0.084);
    ball(g, white, k * 0.22, 1.614, 0, 0.035, 0.06, 0.06);
    let arm = group(g, k * 0.272, 1.355, 0),
      leg = group(g, k * 0.117, 0.92, 0);
    let knee = group(leg, 0, -0.44, 0),
      foot = group(knee, 0, -0.375, 0);
    g.limbs.push({ arm, leg, knee, foot, k });
    arm.rotation.z = k * 0.12;
    ball(arm, red, 0, -0.167, 0, 0.106, 0.239, 0.119);
    ball(arm, white, 0, -0.048, 0, 0.114, 0.101, 0.122);
    ball(arm, black, 0, -0.355, 0, 0.085, 0.087, 0.09);
    ball(arm, red, 0, -0.47, -0.026, 0.092, 0.174, 0.1);
    ball(arm, black, 0, -0.64, -0.064, 0.076, 0.104, 0.083);
    ball(leg, red, 0, -0.207, 0, 0.124, 0.283, 0.133);
    ball(leg, black, 0, -0.44, 0, 0.117, 0.12, 0.13);
    ball(knee, red, 0, -0.16, 0, 0.106, 0.2, 0.11);
    ball(knee, white, 0, -0.205, 0, 0.11, 0.063, 0.113);
    box(foot, black, 0, 0.001, -0.026, 0.196, 0.21, 0.31);
    box(foot, 0x473738, 0, -0.08, -0.04, 0.21, 0.065, 0.34);
  }
}
function ship(g) {
  let w = 0xd5c4ad,
    b = 0x32313a;
  ball(g, b, 0, 1.46, 0, 2.3, 0.77, 1.7);
  ball(g, w, 0, 1.85, 0, 2.28, 0.71, 1.57);
  ball(g, b, 0, 2.29, 0.47, 1.27, 0.54, 1.04);
  for (let k of [-1, 1]) {
    box(g, w, k * 2, 1.47, 0, 3.45, 0.28, 1.42).rotation.z = k * 0.165;
    box(g, w, k * 2.97, 1.91, -0.4, 0.19, 1.66, 1.05).rotation.z = -k * 0.42;
    box(g, b, k * 1.31, 0.65, 0, 0.19, 1.4, 0.25).rotation.z = k * 0.45;
    box(g, b, k * 1.59, 0.12, 0, 0.78, 0.22, 1.52);
    ball(g, b, k * 2.67, 1.58, 0.1, 0.59, 0.53, 1.38);
    ball(g, w, k * 2.67, 1.63, -0.14, 0.606, 0.55, 1.16);
    ball(g, 0xf26923, k * 2.67, 1.62, 1.27, 0.32, 0.31, 0.22);
  }
  box(g, b, 0, 0.49, 1.74, 1.12, 0.1, 2.5).rotation.x = 0.4;
}
let objs = [],
  signature = "";
function rebuild(items, solid = false) {
  let key = JSON.stringify(
    items.map((o) => [o.type, o.action, o.action ? o.scale : null, lookSignature(o), !!o.ice, !!o.statue, solid, usesWaist(o), o.type === "Prop" ? [o.kind, o.options] : 0]),
  );
  if (key === signature) return;
  signature = key;
  for (let g of objs) {
    scene.remove(g);
    g.traverse((m) => {
      m.geometry?.dispose();
      m.material?.dispose();
    });
  }
  objs = items.map((o) => {
    let g = group(scene);
    if (o.type === "Explorer") {
      astronaut(g);
      g.soles = g.limbs.map((l) => l.foot);
    } else if (o.type === "Lander") ship(g);
    else if (o.type === "Actor") {
      actor(g, o);
      if (o.action) stage(g, o, { group, box, ball });
      if (o.ice) g.ice = iceShell(g);
      if (o.statue) g.statue = statueSkin(g);
      else if (solid) g.plastic = plasticActor(g);
    } else if (o.type === "Prop") propMeshes(g, o.kind, o.options);
    else if (o.type === "Rock")
      rock(g, 0x693936, 0, 0.32, 0, 0.95, 0.66, 0.75);
    else if (o.type === "Crate") {
      // color and band ("#rrggbb") make it a wrapped present: one ribbon each way
      const hex = (c, d) => (/^#[0-9a-f]{6}$/i.test(c || "") ? parseInt(c.slice(1), 16) : d);
      box(g, hex(o.color, 0x585562), 0, 0.5, 0, 1, 1, 1);
      if (o.color) {
        box(g, hex(o.band, 0xf1e6cf), 0, 0.5, 0, 0.14, 1.03, 1.03);
        box(g, hex(o.band, 0xf1e6cf), 0, 0.5, 0, 1.03, 1.03, 0.14);
      } else
        for (let k of [-1, 1])
          box(g, 0xc79046, k * 0.34, 0.5, 0, 0.08, 1.03, 1.03);
    } else box(g, 0x92929a, 0, 1.5, 0, 5, 3, 0.2);
    return g;
  });
  guides = [];
  for (const g of objs) g.traverse((m) => m.userData.guide && guides.push(m));
}
let helper = new T.CameraHelper(cam),
  grid = new T.GridHelper(60, 60, 0xc6a3ff, 0x554959);
scene.add(helper, grid);

function camera(s, t, aspect, sensor) {
  return updateCamera(cam, s, t, aspect, sensor);
}
export function project(s, t, aspect, sensor) {
  camera(s, t, aspect, sensor);
  return objs.map((g) =>
    new V(0, 1, 0).applyMatrix4(g.matrixWorld).project(cam).toArray(),
  );
}
export function ground(x, y, s, t, a, sensor) {
  camera(s, t, a, sensor);
  let r = new T.Raycaster();
  let k = 1 + opticsFor(s, sensor, a).dist * ((x - 0.5) ** 2 + (y - 0.5) ** 2);
  k /= 1 + Math.max(0, opticsFor(s, sensor, a).dist) * 0.5;
  r.setFromCamera({ x: (2 * x - 1) * k, y: (1 - 2 * y) * k }, cam);
  let p = r.ray.intersectPlane(new T.Plane(new V(0, 1, 0), 0), new V());
  return p && p.length() < 100 ? p.toArray() : null;
}
function setup(s, t, p, w, h, plan = false) {
  rebuild(s.items, !!s.plastic);
  let q = camera(s, t, w / h, p.sensor);
  t = q.st;
  let desert = s.set === "Canyon",
    night = s.light === "Moonlight",
    day = s.light === "Daylight";
  keyLight.intensity = s.items.some((o) => o.type === "Actor")
    ? night
      ? 1
      : 2.25
    : 0;
  land.visible = desert;
  const city = s.set === "Street",
    built = s.set === "World",
    w0 = built ? worldOf(s) : null;
  street.update(s, city);
  world.update(s, built);
  floor.position.y = -0.1 + (built ? baseOf(w0) : 0);
  for (const m of guides) m.visible = plan;
  floor.material.color.set(desert ? 0xae6049 : city ? 0x3a3f49 : built ? 0x8f9bab : 0x73747f);
  sky.visible = !plan && s.set !== "Plate" && (!built || w0.sky);
  floor.visible = s.set !== "Plate" || plan;
  sun.position.set(6, day ? 28 : 9, -32);
  sun.target.position.set(0, 0, 0);
  if (built) {
    const c = s.aim.map((x, i) => (x + s.endAim[i]) / 2);
    sun.target.position.set(c[0], baseOf(w0), c[2]);
    sun.position.set(c[0] + 14, baseOf(w0) + 34, c[2] - 18);
  }
  sun.intensity = night ? 0.82 : day ? 3 : 2.55;
  sun.color.set(night ? 0x86bcff : day ? 0xfffaff : 0xffca84);
  skyLight.intensity = night ? 0.39 : 1.48;
  skyLight.color.set(night ? 0x83a9ff : day ? 0xe3efff : 0xffeee6);
  sun.intensity *= s.keyPower ?? 1;
  keyLight.intensity *= s.keyPower ?? 1;
  skyLight.intensity *= s.fillPower ?? 1;
  sky.position.copy(cam.position);
  sky.material.uniforms.dir.value.set(0.105, 0.11, -1).normalize();
  sky.material.uniforms.tint.value.set(
    night ? 0x355990 : day ? 0xa4edff : 0xffffff,
  );
  scene.fog = plan
    ? null
    : new T.FogExp2(
        city || built ? (night ? 0x161d2b : day ? 0xc9d3df : 0x6d5a5a) : night ? 0x35446d : day ? 0xc1d7eb : 0xf5986b,
        desert ? 0.027 : city ? 0.018 : built ? w0.fog : 0.006,
      );
  world.blink(plastic(s, t, h));
  drops(s, t);
  contactCount.value = 0;
  objs.forEach((g, i) => {
    let o = s.items[i];
    g.position.fromArray(position(o, t));
    const lean = leanAt(o, t);
    g.rotation.set((lean.pitch * Math.PI) / 180, (heading(o, t) * Math.PI) / 180, (lean.side * Math.PI) / 180, "YXZ");
    g.visible = !o.hidden;
    const alive = o.statue ? 0 : plasticHold(o, t, "face");
    g.perform?.(o, t, alive * s.duration, speechLevel(s, i, alive * s.duration), gazeAt(s, i, plasticHold(o, t, "neck")));
    g.scale.setScalar(o.scale);
    g.ice?.(o, t, s.light === "Moonlight");
    g.plastic?.(o, t);
    g.statue?.(o, t);
    if (g.limbs) {
      const step = gait(o, t);
      g.position.y += step.bob * o.scale;
      for (let limb of g.limbs) {
        limb.arm.rotation.x = limb.k * step.arm;
        plant(step, limb);
      }
    }
    for (let foot of g.soles || []) {
      if (contactCount.value >= contacts.length) break;
      const pt = foot.localToWorld(
        new V(
          0,
          o.type === "Actor" ? -0.074 : -0.1125,
          o.type === "Actor" ? 0.04 : -0.04,
        ),
      );
      const h = Math.max(0, pt.y / o.scale);
      contacts[contactCount.value++].set(
        pt.x,
        pt.z,
        1 / (o.scale * (0.155 + h * 0.52)),
        0.62 * Math.exp(-h * 12),
      );
    }
  });
  helper.visible = grid.visible = plan;
  if (plan) {
    helper.update();
    const [cx, cz] = planCenter(s);
    top.position.set(cx, 40, cz);
    top.up.set(0, 0, -1);
    top.lookAt(cx, 0, cz);
    top.left = (-13 * w) / h;
    top.right = -top.left;
    top.top = 13;
    top.bottom = -13;
    top.updateProjectionMatrix();
  }
  return q;
}
// The posed scene without drawing it, for measuring.
export function poseAt(s, t, p) {
  const aspect = p.aspect.split(":").reduce((a, b) => a / b),
    shot = setup(s, t, p, 1000 * aspect, 1000);
  scene.updateMatrixWorld(true);
  return { objs, camera: cam, shot };
}
export function render(s, t, p, w, h, plan = false, depthOnly = false) {
  let q = setup(s, t, p, w, h, plan);
  if (renderer.domElement.width !== w || renderer.domElement.height !== h)
    renderer.setSize(w, h, false);
  if (plan) renderer.render(scene, top);
  else post(s, q, p, w, h, depthOnly, t);
  return renderer.domElement;
}
const rt = new T.WebGLRenderTarget(8, 8, {
    depthTexture: new T.DepthTexture(8, 8),
    samples: 4,
  }),
  quad = new T.Scene(),
  orth = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
let uniforms = {};
for (let name of [
  "img",
  "depth",
  "focus",
  "f",
  "stop",
  "sensor",
  "aspect",
  "dist",
  "vig",
  "depthOnly",
  "squeeze",
  "grain",
  "warm",
  "chroma",
  "curve",
  "latitude",
  "mode",
  "gain",
  "fringe",
  "diffuseAmount",
  "halo",
  "bloom",
  "streak",
  "time",
  "pixel",
  "sunUV",
])
  uniforms[name] = { value: 0 };
quad.add(
  new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      vertexShader:
        "varying vec2 v;void main(){v=uv;gl_Position=vec4(position,1.);}",
      fragmentShader: fragment,
    }),
  ),
);
function post(s, q, p, w, h, depthOnly, t) {
  rt.setSize(w, h);
  renderer.setRenderTarget(rt);
  renderer.render(scene, cam);
  renderer.setRenderTarget(null);
  let params = {
    depthOnly: depthOnly ? 1 : 0,
    img: rt.texture,
    depth: rt.depthTexture,
    focus: q.focus,
    f: q.focal,
    stop: s.stop,
    sensor: q.gate,
    aspect: w / h,
    dist: q.dist,
    ...grade(s, q, t * s.duration),
    pixel: new T.Vector2(1 / w, 1 / h),
    sunUV: (() => {
      let pt = sky.material.uniforms.dir.value
        .clone()
        .multiplyScalar(200)
        .add(cam.position)
        .project(cam);
      return pt.z > 1 || !sky.visible
        ? new T.Vector2(-1, -1)
        : new T.Vector2(0.5 + 0.5 * pt.x, 0.5 + 0.5 * pt.y);
    })(),
    vig: s.vig,
  };
  for (let k in params) uniforms[k].value = params[k];
  renderer.render(quad, orth);
}
export function pickFocus(s, t, p, x, y) {
  render(s, t, p, 480, Math.round(480 / ratioFor(p)));
  let ray = new T.Raycaster(),
    k =
      1 +
      opticsFor(s, p.sensor, ratioFor(p)).dist *
        ((x - 0.5) ** 2 + (y - 0.5) ** 2);
  k /= 1 + Math.max(0, opticsFor(s, p.sensor, ratioFor(p)).dist) * 0.5;
  ray.setFromCamera({ x: (2 * x - 1) * k, y: (1 - 2 * y) * k }, cam);
  let hit = ray.intersectObjects(
    [
      ...objs,
      ...(floor.visible ? [floor] : []),
      ...(land.visible ? [land] : []),
      ...(street.group.visible ? [street.group] : []),
      ...(world.group.visible ? [world.group] : []),
    ],
    true,
  )[0];
  return hit
    ? Math.max(
        0.1,
        Math.round(-hit.point.applyMatrix4(cam.matrixWorldInverse).z * 100) /
          100,
      )
    : null;
}
function ratioFor(p) {
  let [a, b] = p.aspect.split(":");
  return a / b;
}

// Floating point pinhole pass. Re-project each mesh, including animated limbs,
// from its current position into the following frame. Pixel Y increases down.
const motionTarget = new T.WebGLRenderTarget(1, 1, {
  type: T.FloatType,
  minFilter: T.NearestFilter,
  magFilter: T.NearestFilter,
});
const motionMat = new T.ShaderMaterial({
  side: T.DoubleSide,
  uniforms: {
    nextMVP: { value: new T.Matrix4() },
    size: { value: new T.Vector2() },
    label: { value: 0 },
  },
  vertexShader: `uniform mat4 nextMVP;attribute vec3 nextPoint;varying vec4 nextClip;varying float axial;
 void main(){vec4 view=modelViewMatrix*vec4(position,1.);axial=-view.z;gl_Position=projectionMatrix*view;nextClip=nextMVP*vec4(nextPoint,1.);}`,
  fragmentShader: `uniform vec2 size;uniform float label;varying vec4 nextClip;varying float axial;
 void main(){vec2 delta=((nextClip.xy/max(.00001,nextClip.w))*.5+.5)*size-gl_FragCoord.xy;
 gl_FragColor=vec4(delta.x,-delta.y,label<0.?0.:axial,label);}`,
});
export async function geometryPass(s, t, next, p, w, h) {
  if (!renderer.extensions.has("EXT_color_buffer_float"))
    throw Error("Float render targets are unavailable on this GPU");
  setup(s, next, p, w, h);
  scene.updateMatrixWorld(true);
  let nextVP = new T.Matrix4().multiplyMatrices(
      cam.projectionMatrix,
      cam.matrixWorldInverse,
    ),
    states = new Map();
  objs.forEach((g, i) =>
    g.traverse((m) => {
      if (m.isMesh) m.userData.channel = i + 1;
    }),
  );
  scene.traverse((m) => {
    if (!m.isMesh) return;
    let geo = m.geometry,
      attr = geo.attributes.position,
      points = attr;
    if (m.update && geo.type === "PlaneGeometry") {
      points = geo.attributes.nextPoint || attr.clone();
      points.copyArray(attr.array);
      points.needsUpdate = true;
    }
    if (geo.attributes.nextPoint !== points)
      geo.setAttribute("nextPoint", points);
    states.set(m, {
      mvp: nextVP.clone().multiply(m.matrixWorld),
      original: m.onBeforeRender,
    });
  });
  setup(s, t, p, w, h);
  const overlays = [];
  scene.traverse((m) => m.userData.overlay && m.visible && overlays.push(m));
  for (const m of overlays) m.visible = false;
  motionTarget.setSize(w, h);
  motionMat.uniforms.size.value.set(w, h);
  for (let [m, state] of states)
    m.onBeforeRender = () => {
      motionMat.uniforms.nextMVP.value.copy(state.mvp);
      motionMat.uniforms.label.value = m === sky ? -1 : m.userData.channel || 0;
      motionMat.uniformsNeedUpdate = true;
    };
  let raw = new Float32Array(w * h * 4);
  try {
    renderer.shadowMap.enabled = false;
    scene.overrideMaterial = motionMat;
    renderer.setRenderTarget(motionTarget);
    renderer.render(scene, cam);
    renderer.readRenderTargetPixels(motionTarget, 0, 0, w, h, raw);
  } finally {
    renderer.setRenderTarget(null);
    scene.overrideMaterial = null;
    renderer.shadowMap.enabled = true;
    for (let [m, state] of states) m.onBeforeRender = state.original;
    for (const m of overlays) m.visible = true;
  }
  let stream = new Blob([raw])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  return new Promise((resolve, reject) => {
    let r = new FileReader();
    r.onload = () => resolve(r.result.split(",")[1]);
    r.onerror = reject;
    new Response(stream).blob().then((b) => r.readAsDataURL(b), reject);
  });
}
