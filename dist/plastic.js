// The world turning into plastic. shot.plastic = {sources: [[x, z, delay]], keys: [{at, radius}], climb, blink: [[x,y,z]],
// period}: a front spreads over the ground from its sources (delay in meters) and climbs what it meets (climb: meters of
// ground per meter of height), so everything goes from the ground up. Colors stay; surfaces turn into glossy molded
// plastic with a bright bead at the edge. An actor with its own pace has item.plastic = {keys: [{at, level}]}, level as in
// ice (0 soles, 1 over the head): it climbs the body, and from the shoulder it runs up the head and out along the arm at
// once, so a raised hand is always the last of its arm to go. What it has reached never moves again (plasticHold). Glowing things near a blink point go on and off, `period` seconds each way.
// shot.steam = [{pos, amount}]: steam that rises in the scene itself, so a moving camera passes it.
import * as T from "./three.js";
const N = 6;
const U = {
  pR: { value: -1 }, pClimb: { value: 2 }, pN: { value: 0 }, pS: { value: Array.from({ length: N }, () => new T.Vector3()) },
  pOn: { value: 1 }, pB: { value: Array.from({ length: 4 }, () => new T.Vector4(0, 0, 0, 0)) },
};
const track = (keys, t, name) => {
  const n = keys.findIndex((k) => k.at > t);
  if (n === 0) return keys[0][name];
  if (n < 0) return keys.at(-1)[name];
  const a = keys[n - 1], b = keys[n];
  return a[name] + ((b[name] - a[name]) * (t - a.at)) / (b.at - a.at);
};
export const plasticLevel = (o, t) => (o.plastic ? track(o.plastic.keys, t, "level") : null);
export const plasticRadius = (s, t) => (s.plastic ? track(s.plastic.keys, t, "radius") : -1);
// The arm hangs off the shoulder on the plastic's way: ARM level-meters for each meter from the shoulder to the fingertips.
const SHOULDER = 1.344, ARM = 0.5;
const reach = { feet: 0.03, knee: 0.23, hip: 0.46, shoulder: SHOULDER / 2, elbow: (SHOULDER + ARM * 0.31) / 2, wrist: (SHOULDER + ARM * 0.62) / 2, neck: 0.75, face: 0.79 };
// Shot time as a body part lives it: it stops for good when the plastic gets there.
export function plasticHold(o, t, part) {
  const keys = o.plastic?.keys, q = reach[part];
  if (!keys) return t;
  const n = keys.findIndex((k) => k.level >= q);
  if (n < 0) return t;
  if (n === 0) return Math.min(t, keys[0].at);
  const a = keys[n - 1], b = keys[n];
  return Math.min(t, a.at + ((b.at - a.at) * (q - a.level)) / (b.level - a.level));
}
// How far the front has got past a point: > 0 is plastic.
export function plasticAt(s, t, [x, y, z]) {
  if (!s.plastic) return -1;
  return plasticRadius(s, t) - Math.min(...s.plastic.sources.map((q) => Math.hypot(x - q[0], z - q[1]) + (q[2] || 0))) - (s.plastic.climb ?? 2) * Math.max(0, y);
}
const HEAD = `varying vec3 pAt;varying float pD;uniform float pR,pClimb,pLevel;uniform vec4 pBody;uniform int pN;uniform vec3 pS[${N}];
float ph(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float pn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(ph(i),ph(i+vec3(1,0,0)),f.x),mix(ph(i+vec3(0,1,0)),ph(i+vec3(1,1,0)),f.x),f.y),mix(mix(ph(i+vec3(0,0,1)),ph(i+vec3(1,0,1)),f.x),mix(ph(i+vec3(0,1,1)),ph(i+vec3(1,1,1)),f.x),f.y),f.z);}
float pEdge(){
 if(pLevel>-50.){
  if(pBody.z>.5)return (pLevel-pBody.x-pBody.y*${SHOULDER})/${ARM.toFixed(2)}-pBody.y*pD+(pn3(vec3(pD*7.,pAt.xz*19.))-.5)*.07;
  return pLevel-pAt.y+(pn3(pAt*vec3(19.,7.,19.))-.5)*.08;}
 if(pR<=0.)return -1.;float d=1e6;
 for(int i=0;i<${N};i++){if(i>=pN)break;d=min(d,length(pAt.xz-pS[i].xy)+pS[i].z);}
 return pR-d-pClimb*max(0.,pAt.y)+(pn3(pAt*2.3)-.5)*.9+(pn3(pAt*9.)-.5)*.25;}
`;
export function plasticShade(material, kind, level = { value: -99 }, body = { value: new T.Vector4() }, row = { value: new T.Vector4() }) {
  const before = material.onBeforeCompile, prior = before?.toString().length > 30 ? before : null;
  material.onBeforeCompile = (s, r) => {
    prior?.(s, r);
    Object.assign(s.uniforms, U, { pLevel: level, pBody: body, pRow: row });
    s.vertexShader = "varying vec3 pAt;varying float pD;uniform vec4 pRow;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n pAt=(modelMatrix*vec4(position,1.)).xyz;pD=-dot(pRow,vec4(position,1.));");
    if (kind === "glow") {
      s.fragmentShader = "varying vec3 pAt;uniform float pOn;uniform vec4 pB[4];\n" + s.fragmentShader.replace("#include <opaque_fragment>", "for(int i=0;i<4;i++)if(pB[i].w>0.&&distance(pAt,pB[i].xyz)<pB[i].w)outgoingLight*=mix(.07,1.,pOn);\n#include <opaque_fragment>");
      return;
    }
    s.fragmentShader = HEAD + s.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>
 float pE=pEdge(),pQ=smoothstep(0.,.05,pE);
 { float g=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(diffuseColor.rgb,clamp(mix(vec3(g),diffuseColor.rgb,1.45)*1.12+.012,0.,1.),pQ); }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.17,pQ);")
      .replace("#include <opaque_fragment>", `
 if(pE>0.){ vec3 V=normalize(vViewPosition),W=inverseTransformDirection(normal,viewMatrix),R=inverseTransformDirection(reflect(-V,normal),viewMatrix);
   float fr=pow(1.-clamp(dot(normal,V),0.,1.),3.);
   float box=smoothstep(.30,.42,R.y)*(1.-smoothstep(.62,.74,R.y))*smoothstep(-.2,.1,sin(atan(R.x,R.z)*3.));
   outgoingLight+=pQ*(vec3(.72,.84,1.)*(.10*box+.16*fr)+diffuseColor.rgb*.07);
   float bead=1.-smoothstep(0.,pLevel>-50.?.02:.16,pE);outgoingLight=mix(outgoingLight,vec3(.93,.97,1.),bead*.75); }
 #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => "plastic-" + kind;
  return level;
}
export function plasticActor(g) {
  const level = { value: -99 }, bodies = [], down = new Map();
  g.rig.limbs.forEach((l) => [[l.a, 0], [l.b, 0.31], [l.wrist, 0.62]].forEach(([n, d]) => down.set(n, d)));
  g.traverse((m) => {
    if (!m.isMesh || !m.material.isMeshStandardMaterial || m.userData.overlay) return;
    const body = { value: new T.Vector4(0, 1, 0, 0) }, row = { value: new T.Vector4() }, d = down.get(m.parent);
    if (d != null) {
      m.updateMatrix();
      const e = m.matrix.elements; // distance down the arm = d - y in the joint's own frame, however the arm is held
      body.value.z = 1;
      row.value.set(e[1], e[5], e[9], e[13] - d);
    }
    bodies.push(body.value);
    plasticShade(m.material, "actor", level, body, row);
  });
  return (o, t) => {
    const q = plasticLevel(o, t);
    level.value = q == null ? -99 : g.position.y + (q <= 0 ? -1 : q * 2 * o.scale);
    for (const b of bodies) (b.x = g.position.y), (b.y = o.scale);
  };
}
const COUNT = 90;
export function buildPlastic(scene) {
  const geo = new T.BufferGeometry(), seed = new Float32Array(COUNT * 4 * 3);
  let r = 77;
  for (let i = 0; i < seed.length; i++) seed[i] = (r = (r * 16807) % 2147483647) / 2147483647;
  geo.setAttribute("position", new T.BufferAttribute(new Float32Array(COUNT * 4 * 3), 3));
  geo.setAttribute("seed", new T.BufferAttribute(seed, 3));
  geo.setAttribute("grate", new T.BufferAttribute(Float32Array.from({ length: COUNT * 4 }, (_, i) => Math.floor(i / COUNT)), 1));
  const u = { time: { value: 0 }, at: { value: Array.from({ length: 4 }, () => new T.Vector4()) }, high: { value: 720 } };
  const steam = new T.Points(geo, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 seed;attribute float grate;uniform float time,high;uniform vec4 at[4];varying float a;
void main(){vec4 g=at[int(grate+.5)];float q=fract(time*(.20+.10*seed.y)+seed.x);float w=.10+.55*q;
 vec3 p=g.xyz+vec3((seed.y-.5)*(.9+w)+sin(time*.9+seed.x*20.)*.18*q+.35*q*q,.05+q*2.7,(seed.z-.5)*(.6+w)+cos(time*.7+seed.z*17.)*.15*q);
 vec4 e=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*e;a=g.w*sin(3.1416*pow(q,.6))*smoothstep(.3,1.2,-e.z);
 gl_PointSize=min(700.,(.35+1.1*q)*projectionMatrix[1][1]*high*.5/max(.2,-e.z));}`,
    fragmentShader: "varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.80,.86,.95,a*.085*exp(-d*d*3.)*(1.-smoothstep(.8,1.,d)));}" }));
  steam.frustumCulled = false;
  steam.userData.overlay = true;
  steam.renderOrder = 6;
  steam.visible = false;
  scene.add(steam);
  return (s, t, high) => {
    const p = s.plastic;
    U.pR.value = plasticRadius(s, t);
    U.pClimb.value = p?.climb ?? 2;
    U.pN.value = p?.sources.length ?? 0;
    p?.sources.forEach((q, i) => U.pS.value[i].set(q[0], q[1], q[2] || 0));
    U.pB.value.forEach((v, i) => (p?.blink?.[i] ? v.set(...p.blink[i], 0.75) : v.set(0, 0, 0, 0)));
    U.pOn.value = p?.blink && Math.floor((t * s.duration) / (p.period ?? 0.5)) % 2 ? 0 : 1;
    steam.visible = !!s.steam?.length;
    u.time.value = 20 + t * s.duration;
    u.high.value = high;
    u.at.value.forEach((v, i) => (s.steam?.[i] ? v.set(...s.steam[i].pos, s.steam[i].amount ?? 1) : v.set(0, -99, 0, 0)));
    return { on: U.pOn.value, blink: p?.blink || [] };
  };
}
export function verifyPlastic(p) {
  const ok = (b, m) => { if (!b) throw Error("Invalid " + m); }, num = (x, a, b) => Number.isFinite(x) && x >= a && x <= b;
  const keys = (list, name, lo, hi) => { ok(Array.isArray(list) && list.length && list.length <= 60, name); list.forEach((k, i) => ok(num(k.at, 0, 1) && num(k[name], lo, hi) && (!i || k.at > list[i - 1].at), name + " key")); };
  const point = (x) => Array.isArray(x) && x.length === 3 && x.every((v) => num(v, -1000, 1000));
  for (const s of p.shots) {
    if (s.plastic != null) {
      const q = s.plastic;
      ok(typeof q === "object" && Object.keys(q).every((k) => ["sources", "keys", "climb", "blink", "period"].includes(k)), "plastic");
      ok(Array.isArray(q.sources) && q.sources.length && q.sources.length <= N && q.sources.every((x) => (x.length === 2 || x.length === 3) && x.every((v) => num(v, -1000, 1000))), "plastic sources");
      keys(q.keys, "radius", -1, 1000);
      ok(q.climb == null || num(q.climb, 0, 20), "plastic climb");
      ok(q.blink == null || (q.blink.length <= 4 && q.blink.every(point)), "plastic blink");
      ok(q.period == null || num(q.period, 0.1, 10), "plastic period");
    }
    if (s.steam != null) ok(Array.isArray(s.steam) && s.steam.length <= 4 && s.steam.every((x) => point(x.pos) && (x.amount == null || num(x.amount, 0, 3))), "steam");
    for (const o of s.items) if (o.plastic != null) { ok(o.type === "Actor", "plastic item"); keys(o.plastic.keys, "level", 0, 1.4); }
  }
}
