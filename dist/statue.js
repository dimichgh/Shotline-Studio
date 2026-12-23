// An actor carved in ice. item.statue = {crack: [{at, run}], split: [{at, gap}]}: a crack starts at the left shoulder and runs
// `run` rig meters down across the body to the right foot; `gap` opens the two halves (meters at the shoulder), each leaning
// away on its own foot. The pose is an ordinary pose, held still; nobody blinks in ice.
// shot.drops = [{keys: [{at, pos, size}]}]: drops of meltwater that slide down a surface.
import * as T from "./three.js";
const at = (keys, t, name) => {
  if (!keys?.length) return 0;
  const n = keys.findIndex((k) => k.at > t);
  if (n === 0) return keys[0][name];
  if (n < 0) return keys.at(-1)[name];
  const a = keys[n - 1], b = keys[n];
  return a[name] + ((b[name] - a[name]) * (t - a.at)) / (b.at - a.at);
};
const NOISE = `float sh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float sn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(sh(i),sh(i+vec3(1,0,0)),f.x),mix(sh(i+vec3(0,1,0)),sh(i+vec3(1,1,0)),f.x),f.y),mix(mix(sh(i+vec3(0,0,1)),sh(i+vec3(1,0,1)),f.x),mix(sh(i+vec3(0,1,1)),sh(i+vec3(1,1,1)),f.x),f.y),f.z);}
// signed distance to the fault: + is the half with the left arm
float fault(vec3 p){return p.x-(-.10+.335*clamp(p.y,0.,1.6)/1.42)+(sn(vec3(p.y*9.,2.,3.))-.5)*.07+(sn(vec3(p.y*34.,5.,1.))-.5)*.022;}
`;
export function statueSkin(g) {
  const inv = { value: new T.Matrix4() }, fwd = { value: new T.Matrix4() }, run = { value: 0 }, gap = { value: 0 }, meshes = [];
  g.traverse((m) => m.isMesh && !m.userData.overlay && !m.userData.guide && meshes.push(m));
  const skin = (half) => {
    const material = new T.MeshStandardMaterial({ color: 0xbfe2f4, roughness: 0.1, metalness: 0.05, transparent: true, opacity: 0.8, side: T.DoubleSide });
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { sInv: inv, sFwd: fwd, sRun: run, sGap: gap, sHalf: { value: half } });
      s.vertexShader = "varying vec3 sAt;uniform mat4 sInv,sFwd;uniform float sGap,sHalf;\n" + s.vertexShader.replace("#include <project_vertex>", `
 vec4 sP=sInv*modelMatrix*vec4(transformed,1.);sAt=sP.xyz;
 float sA=-sHalf*sGap/1.4,sX=sHalf*.12;vec2 sQ=vec2(sP.x-sX,sP.y);
 sP.xy=vec2(sQ.x*cos(sA)-sQ.y*sin(sA)+sX,sQ.x*sin(sA)+sQ.y*cos(sA));
 vec4 mvPosition=viewMatrix*sFwd*sP;gl_Position=projectionMatrix*mvPosition;`);
      s.fragmentShader = "varying vec3 sAt;uniform float sRun,sGap,sHalf;\n" + NOISE + s.fragmentShader
        .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\n float sD=fault(sAt);if(sD*sHalf<0.)discard;")
        .replace("#include <opaque_fragment>", `
 { vec3 V=normalize(vViewPosition);float rim=pow(1.-abs(dot(normal,V)),2.2),cloud=smoothstep(.45,.8,sn(sAt*7.)*.6+sn(sAt*23.)*.4),fine=1.-smoothstep(0.,.03,abs(sn(sAt*vec3(9.,5.,9.)+4.)-.5));
   outgoingLight=outgoingLight*.75+vec3(.62,.80,.94)*(.34*rim+.12*cloud+.05*fine)+vec3(.03,.05,.07);
   diffuseColor.a=clamp(.60+.35*rim+.22*cloud,0.,.96);
   float left=sRun-(1.45-sAt.y);
   if(left>0.){float w=.0045*min(1.,left*8.),d=abs(sD);float pale=1.-smoothstep(1.,5.,d/w),core=1.-smoothstep(.4,1.,d/w);
    outgoingLight=mix(outgoingLight,vec3(.97,.99,1.),pale*.85)*(1.-.8*core*step(sGap,.001));diffuseColor.a=max(diffuseColor.a,pale);} }
 #include <opaque_fragment>`);
    };
    material.customProgramCacheKey = () => "statue";
    return material;
  };
  const a = skin(1), b = skin(-1);
  for (const m of meshes) {
    m.material = a;
    const twin = new T.Mesh(m.geometry, b);
    twin.castShadow = false;
    twin.userData.twin = true;
    m.add(twin);
    m.frustumCulled = twin.frustumCulled = false;
  }
  return (o, t) => {
    g.updateMatrixWorld();
    fwd.value.copy(g.matrixWorld);
    inv.value.copy(g.matrixWorld).invert();
    run.value = at(o.statue.crack, t, "run");
    gap.value = at(o.statue.split, t, "gap");
  };
}
export function buildDrops(scene) {
  const mat = new T.MeshStandardMaterial({ color: 0xdff3ff, roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.85, emissive: 0x9fc4dd, emissiveIntensity: 0.25 }),
    list = Array.from({ length: 6 }, () => {
      const g = new T.Group(), head = new T.Mesh(new T.SphereGeometry(1, 20, 14), mat), tail = new T.Mesh(new T.ConeGeometry(0.72, 3.4, 16), mat);
      head.scale.set(1, 1.15, 0.6);
      tail.position.y = 2.0;
      tail.scale.z = 0.4;
      g.add(head, tail);
      g.visible = false;
      scene.add(g);
      return g;
    });
  return (s, t) => list.forEach((g, i) => {
    const k = s.drops?.[i]?.keys;
    g.visible = !!k && at(k, t, "size") > 1e-5;
    if (!g.visible) return;
    const p = (u) => [0, 1, 2].map((j) => at(k.map((q) => ({ at: q.at, v: q.pos[j] })), u, "v")), a = p(t), b = p(Math.max(0, t - 0.03));
    g.position.fromArray(a);
    g.rotation.z = Math.abs(a[1] - b[1]) > 1e-5 ? Math.atan2(a[0] - b[0], b[1] - a[1]) : 0;
    g.scale.setScalar(at(k, t, "size"));
  });
}
export function verifyStatue(p) {
  const ok = (b, m) => { if (!b) throw Error("Invalid " + m); }, num = (x, a, b) => Number.isFinite(x) && x >= a && x <= b;
  const keys = (list, name, hi) => ok(Array.isArray(list) && list.length && list.length <= 60 && list.every((k, i) => num(k.at, 0, 1) && num(k[name], 0, hi) && (!i || k.at > list[i - 1].at)), name + " keys");
  for (const s of p.shots) {
    if (s.drops != null) {
      ok(Array.isArray(s.drops) && s.drops.length <= 6, "drops");
      for (const d of s.drops) keys(d.keys, "size", 1), ok(d.keys.every((k) => Array.isArray(k.pos) && k.pos.length === 3 && k.pos.every((x) => num(x, -1000, 1000))), "drop");
    }
    for (const o of s.items) if (o.statue != null) {
      ok(o.type === "Actor" && typeof o.statue === "object", "statue");
      if (o.statue.crack != null) keys(o.statue.crack, "run", 5);
      if (o.statue.split != null) keys(o.statue.split, "gap", 3);
    }
  }
}
