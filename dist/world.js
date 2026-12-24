// Sets, looks and glass shared by the editor, the renderer and the agent tools.
// World units are meters, +Y up. A street runs along X; its road spans street.road in Z.
import * as T from "./three.js";
import { verifyEnv } from "./env.js";

export const sets = ["Canyon", "Studio", "Plate", "Street", "World"];
export const lights = ["Sunset", "Daylight", "Moonlight"];
export const types = ["Explorer", "Actor", "Lander", "Rock", "Wall", "Crate", "Prop"];
export const hairStyles = ["Short", "Long", "Bun"];
export const builds = ["Male", "Female"];

// Colors are sRGB hex strings. scarf and hat may be null.
export const lookKeys = {
  skin: "color",
  hair: "color",
  eyes: "color",
  coat: "color",
  trim: "color",
  trousers: "color",
  shoes: "color",
  scarf: "color?",
  hat: "color?",
  gloves: "color?",
  hairStyle: hairStyles,
  build: builds,
  freckles: "bool",
  earrings: "bool",
  coatLength: [0.6, 1.25],
};
export const defaultLook = {
  skin: "#d99570",
  hair: "#28191e",
  eyes: "#437477",
  coat: "#214357",
  trim: "#f3a849",
  trousers: "#273245",
  shoes: "#151924",
  scarf: null,
  hat: null,
  gloves: null,
  hairStyle: "Short",
  build: "Male",
  freckles: true,
  earrings: true,
  coatLength: 0.6,
};
export const lookPresets = {
  Default: {},
  // Two example cast looks (palette linear to sRGB).
  Nik: {
    skin: "#c99e86",
    hair: "#3a2f26",
    eyes: "#4a3a2c",
    coat: "#33363f",
    trim: "#33363f",
    trousers: "#2b2c31",
    shoes: "#1c1b1d",
    scarf: "#7d7e84",
    hairStyle: "Short",
    build: "Male",
    freckles: false,
    earrings: false,
    coatLength: 0.95,
  },
  Mila: {
    skin: "#dcb6a3",
    hair: "#6e4f3b",
    eyes: "#5b6b45",
    coat: "#c2ae92",
    trim: "#c2ae92",
    trousers: "#3d393d",
    shoes: "#765a45",
    scarf: "#b23b3b",
    hat: "#e6e0d8",
    hairStyle: "Long",
    build: "Female",
    freckles: true,
    earrings: false,
    coatLength: 1.05,
  },
};
export function resolveLook(o) {
  const l = o.look || {};
  return { ...defaultLook, ...(lookPresets[l.preset] || {}), ...l };
}
// Shots grouped by scene label (unlabeled shots form one scene); for each named actor, the looks seen.
export function wardrobe(p) {
  const scenes = {};
  p.shots.forEach((s, i) => {
    const key = s.scene || "(unlabeled)";
    for (const o of s.items) {
      if (o.type !== "Actor" || !o.name) continue;
      const look = JSON.stringify(resolveLook(o)),
        cast = ((scenes[key] ??= {})[o.name] ??= {});
      (cast[look] ??= []).push(i);
    }
  });
  const issues = [];
  for (const [scene, cast] of Object.entries(scenes))
    for (const [name, looks] of Object.entries(cast))
      if (Object.keys(looks).length > 1)
        issues.push({ scene, name, looks: Object.entries(looks).map(([l, shots]) => ({ shots, look: JSON.parse(l) })) });
  return { scenes: Object.fromEntries(Object.entries(scenes).map(([k, c]) => [k, Object.keys(c)])), issues };
}
export const lookSignature = (o) =>
  o.type === "Actor" && o.look ? JSON.stringify(resolveLook(o)) : null;

export const defaultStreet = { road: [-6, 2], pavement: 4, curb: 0.15, lamps: true };
export const streetOf = (s) => ({ ...defaultStreet, ...(s.street || {}) });

export function verifyWorld(p) {
  const ok = (v, m) => {
    if (!v) throw Error("Invalid " + m);
  };
  const color = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
  for (const s of p.shots) {
    verifyEnv(s);
    // scene: an optional label grouping shots of one place and time (one wardrobe per scene)
    if (s.scene != null) ok(typeof s.scene === "string" && s.scene.length <= 80, "scene label");
    if (s.street != null) {
      const st = s.street;
      ok(typeof st === "object" && !Array.isArray(st), "street");
      for (const k of Object.keys(st))
        ok(Object.hasOwn(defaultStreet, k), "street field " + k);
      const q = streetOf(s);
      ok(
        Array.isArray(q.road) &&
          q.road.length === 2 &&
          q.road.every(Number.isFinite) &&
          q.road[1] - q.road[0] >= 2 &&
          q.road[1] - q.road[0] <= 60,
        "street road",
      );
      ok(Number.isFinite(q.pavement) && q.pavement >= 1 && q.pavement <= 20, "street pavement");
      ok(Number.isFinite(q.curb) && q.curb >= 0 && q.curb <= 0.4, "street curb");
      ok(typeof q.lamps === "boolean", "street lamps");
    }
    for (const o of s.items) {
      if (o.name != null) ok(typeof o.name === "string" && o.name.length <= 80, "name");
      if (o.look == null) continue;
      ok(o.type === "Actor", "look (Actors only)");
      ok(typeof o.look === "object" && !Array.isArray(o.look), "look");
      for (const [k, v] of Object.entries(o.look)) {
        if (k === "preset") {
          ok(Object.hasOwn(lookPresets, v), "look preset");
          continue;
        }
        const rule = lookKeys[k];
        ok(rule, "look field " + k);
        if (rule === "color") ok(color(v), k);
        else if (rule === "color?") ok(v === null || color(v), k);
        else if (rule === "bool") ok(typeof v === "boolean", k);
        else if (typeof rule[0] === "number")
          ok(Number.isFinite(v) && v >= rule[0] && v <= rule[1], k);
        else ok(rule.includes(v), k);
      }
    }
  }
}

// ------------------------------------------------------------------ the street set
function windowsTexture(seed, lit) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const g = c.getContext("2d");
  let r = seed;
  const rand = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  g.fillStyle = lit ? "#000" : "#656b76";
  g.fillRect(0, 0, 256, 512);
  for (let row = 0; row < 8; row++)
    for (let col = 0; col < 4; col++) {
      const on = rand() > 0.5;
      g.fillStyle = lit
        ? on
          ? "#ffb15c"
          : "#000"
        : on
          ? "#c99a62"
          : "#1a1f29";
      g.fillRect(col * 64 + 18, row * 64 + 12, 28, 40);
    }
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

export function buildStreet(scene) {
  const g = new T.Group();
  scene.add(g);
  const mat = (color, extra = {}) =>
    new T.MeshStandardMaterial({ color, roughness: 0.9, ...extra });
  const snow = mat(0xcfd6e2, { roughness: 0.95 }),
    curbStone = mat(0x9aa0aa),
    asphalt = mat(0x3d424c, { roughness: 0.75 }),
    slush = mat(0xaab3c2),
    iron = mat(0x16181d, { roughness: 0.5 }),
    bulb = new T.MeshStandardMaterial({
      color: 0xffd7a0,
      emissive: 0xffc27a,
      emissiveIntensity: 0,
    });
  const facadeTex = [1, 2].map((k) => windowsTexture(97 * k, false)),
    glowTex = [1, 2].map((k) => windowsTexture(97 * k, true));
  const facade = [0, 1].map(
    (k) =>
      new T.MeshStandardMaterial({
        color: k ? 0x868d9b : 0x8f95a2,
        map: facadeTex[k],
        emissive: 0xffffff,
        emissiveMap: glowTex[k],
        emissiveIntensity: 0,
        roughness: 0.92,
      }),
  );
  const parts = [];
  const add = (geo, m, x, y, z, a, b, d) => {
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    o.scale.set(a, b, d);
    o.castShadow = o.receiveShadow = true;
    g.add(o);
    parts.push(o);
    return o;
  };
  const box = new T.BoxGeometry(),
    cyl = new T.CylinderGeometry(1, 1, 1, 12),
    ball = new T.SphereGeometry(1, 14, 10);
  let built = "";
  const lamps = [];
  function layout(st) {
    const key = JSON.stringify(st);
    if (key === built) return;
    built = key;
    for (const o of parts) g.remove(o);
    parts.length = 0;
    for (const l of lamps) g.remove(l);
    lamps.length = 0;
    const [z0, z1] = st.road,
      w = st.pavement,
      c = st.curb,
      L = 160;
    // the road is the stage floor itself (asphalt colored), so contact shadows land on it
    // slush along both gutters
    for (const z of [z0 + 0.25, z1 - 0.25])
      add(box, slush, 0, 0.003, z, L, 0.012, 0.5);
    for (const [zc, dir] of [
      [z0 - w / 2, -1],
      [z1 + w / 2, 1],
    ]) {
      add(box, snow, 0, c / 2, zc, L, c, w);
      add(box, curbStone, 0, c / 2 + 0.002, zc - (dir * w) / 2 + dir * 0.09, L, c + 0.004, 0.18);
    }
    let r = 7;
    const rand = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    for (const [zFront, dir, k] of [
      [z0 - w - 0.2, -1, 0],
      [z1 + w + 0.2, 1, 1],
    ])
      for (let x = -48; x <= 48; x += 9) {
        const h = 13 + rand() * 7,
          o = add(box, facade[k], x + k * 3, h / 2, zFront + (dir * 6) / 2, 8.6, h, 6);
        o.material = facade[k].clone();
        o.material.map = facadeTex[k].clone();
        o.material.map.repeat.set(8.6 / 6.8, h / 12.4);
        o.material.map.offset.set(rand(), 0);
        o.material.map.needsUpdate = true;
        o.material.emissiveMap = glowTex[k].clone();
        o.material.emissiveMap.repeat.copy(o.material.map.repeat);
        o.material.emissiveMap.offset.copy(o.material.map.offset);
        o.material.emissiveMap.needsUpdate = true;
      }
    if (st.lamps)
      for (const [x, z] of [
        [-3.2, z0 - 0.6],
        [6, z0 - 0.6],
        [15, z0 - 0.6],
        [-6, z1 + 0.6],
        [9, z1 + 0.6],
        [-12, z1 + 0.6],
      ]) {
        add(cyl, iron, x, c + 2.1, z, 0.07, 4.2, 0.07);
        add(ball, bulb, x, c + 4.3, z, 0.17, 0.17, 0.17).castShadow = false;
        const p = new T.PointLight(0xffb873, 0, 16, 1.4);
        p.position.set(x, c + 4.1, z);
        g.add(p);
        lamps.push(p);
      }
  }
  return {
    group: g,
    update(s, visible) {
      g.visible = visible;
      if (!visible) return;
      const st = streetOf(s),
        night = s.light === "Moonlight",
        dusk = s.light === "Sunset";
      layout(st);
      bulb.emissiveIntensity = night ? 3 : dusk ? 1.2 : 0;
      for (const o of parts)
        if (o.material.emissiveMap) o.material.emissiveIntensity = night ? 1.1 : dusk ? 0.35 : 0;
      for (const l of lamps) l.intensity = night ? 38 : dusk ? 10 : 0;
    },
  };
}

// ------------------------------------------------------------------ frost on glass
// Each stamp is a handprint (shape +1 left hand, -1 right, mirrored) or a soft disk (0), frosting
// outward as spread grows from 0 to 1. Stamps never write depth, so passes and focus ignore them.
const frostMaterial = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
  vertexShader: `attribute float shape;attribute float spread;varying vec2 v;varying float m;varying float g;
void main(){v=uv*2.-1.;m=shape;g=spread;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec2 v;varying float m;varying float g;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float cap(vec2 p,vec2 a,vec2 b,float r){vec2 pa=p-a,ba=b-a;float t=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*t)-r;}
float hand(vec2 p){p*=1.55;p.x*=sign(m);
 float d=length((p-vec2(0.,-.3))/vec2(.4,.44))-1.;d*=.4;
 d=min(d,cap(p,vec2(-.27,0.),vec2(-.31,.62),.085));d=min(d,cap(p,vec2(-.09,.05),vec2(-.1,.86),.09));
 d=min(d,cap(p,vec2(.09,.05),vec2(.11,.8),.09));d=min(d,cap(p,vec2(.26,0.),vec2(.32,.55),.08));
 d=min(d,cap(p,vec2(.33,-.42),vec2(.66,-.02),.09));return d/1.55;}
void main(){vec2 w=v*(1.+.9*g);float r=length(w);
 float d=abs(m)>.5?hand(w):r-.32;
 float edge=.015+.3*g+.06*n(w*9.+m*3.);
 float a=1.-smoothstep(edge-.06,edge,d);
 if(a<=0.)discard;
 float ang=atan(w.y,w.x),grain=n(w*18.)*.6+n(w*41.)*.4;
 float fern=pow(abs(sin(ang*7.+n(w*4.)*5.)),10.)*smoothstep(edge-.25,edge,d);
 float core=1.-smoothstep(-.02,.02,d);
 float alpha=a*(.07+.13*grain+.22*fern)+core*.1;
 gl_FragColor=vec4(vec3(.86,.93,1.)*(.9+.2*grain),clamp(alpha,0.,.4));}`,
});
export function frostLayer(parent, capacity = 96) {
  const geo = new T.PlaneGeometry(1, 1),
    shape = new T.InstancedBufferAttribute(new Float32Array(capacity), 1),
    spread = new T.InstancedBufferAttribute(new Float32Array(capacity), 1);
  geo.setAttribute("shape", shape);
  geo.setAttribute("spread", spread);
  const m = new T.InstancedMesh(geo, frostMaterial, capacity);
  m.count = 0;
  m.frustumCulled = false;
  m.renderOrder = 5;
  m.userData.overlay = true;
  parent.add(m);
  const q = new T.Matrix4();
  // stamps: [x, y, z, size, shape, spread] in the parent's frame; size is the stamp's full width.
  return (stamps) => {
    m.count = Math.min(capacity, stamps.length);
    for (let i = 0; i < m.count; i++) {
      const [x, y, z, size, sh, sp] = stamps[i];
      q.makeScale(size, size, 1).setPosition(x, y, z);
      m.setMatrixAt(i, q);
      shape.setX(i, sh);
      spread.setX(i, sp);
    }
    m.instanceMatrix.needsUpdate = shape.needsUpdate = spread.needsUpdate = true;
  };
}
