// Ice growing over an actor: ice {from, to, start, end}. from/to: how much of the body is covered, from the soles (0)
// to over the head (1); start/end: when it climbs, in shot time 0..1. A clear, uneven coat over every body part, with
// a ragged leading edge. It is an overlay: depth, IDs and motion passes see the actor under it.
import * as T from "./three.js";
export const iceDefaults = { from: 0, to: 1, start: 0, end: 1 };
export function iceLevel(o, t) {
  const keys = o.ice?.keys; // [{at, level}], for a climb that runs on across cuts
  if (keys) {
    const n = keys.findIndex((k) => k.at > t);
    if (n === 0) return keys[0].level;
    if (n < 0) return keys.at(-1).level;
    const a = keys[n - 1],
      b = keys[n];
    return a.level + ((b.level - a.level) * (t - a.at)) / (b.at - a.at);
  }
  const i = { ...iceDefaults, ...o.ice },
    q = Math.max(0, Math.min(1, (t - i.start) / Math.max(1e-6, i.end - i.start)));
  return i.from + (i.to - i.from) * q * q * (3 - 2 * q);
}
export function iceShell(g) {
  const level = { value: 0 }, // world height of the edge
    head = { value: 0 }, // the coat is thinner from the chin up, so the face reads through it
    material = new T.MeshStandardMaterial({ color: 0xd3ecf8, roughness: 0.12, metalness: 0.05, transparent: true, depthWrite: false, emissive: 0x9fd0ea, emissiveIntensity: 0.12 });
  material.onBeforeCompile = (s) => {
    s.uniforms.iceLevel = level;
    s.uniforms.iceHead = head;
    s.vertexShader = "varying vec3 iceAt;varying vec3 iceN;uniform float iceHead;\n" + s.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
 { vec3 n0=normalize(mat3(modelMatrix)*normal);vec4 w0=modelMatrix*vec4(position,1.);float iceFace=step(iceHead,w0.y);
   float lump=.5+.5*sin(w0.x*61.+sin(w0.y*47.)*2.)*sin(w0.y*53.+w0.z*59.);
   vec3 grow=n0*(iceFace>.5?.004+.005*lump:.010+.016*lump);
   // undo each part's own scale, so the coat is equally thick everywhere
   transformed+=inverse(mat3(modelMatrix))*grow;
   iceAt=w0.xyz;iceN=n0; }`,
    );
    s.fragmentShader = `varying vec3 iceAt;varying vec3 iceN;uniform float iceLevel;
float ih(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float in3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(ih(i),ih(i+vec3(1,0,0)),f.x),mix(ih(i+vec3(0,1,0)),ih(i+vec3(1,1,0)),f.x),f.y),mix(mix(ih(i+vec3(0,0,1)),ih(i+vec3(1,0,1)),f.x),mix(ih(i+vec3(0,1,1)),ih(i+vec3(1,1,1)),f.x),f.y),f.z);}
` + s.fragmentShader.replace(
      "#include <opaque_fragment>",
      `float edge=iceLevel-iceAt.y+(in3(iceAt*vec3(26.,9.,26.))-.5)*.16;
 if(edge<0.)discard;
 float rim=pow(1.-abs(dot(normalize(iceN),normalize(cameraPosition-iceAt))),2.);
 float cloud=in3(iceAt*17.)*.6+in3(iceAt*43.)*.4;
 float crack=1.-smoothstep(.0,.035,abs(in3(iceAt*11.+3.)-.5));
 diffuseColor.a=clamp(.20+.30*smoothstep(.45,.8,cloud)+.45*rim+.30*crack+.5*(1.-smoothstep(0.,.05,edge)),0.,.88);
 #include <opaque_fragment>`,
    );
  };
  const parts = [];
  g.traverse((m) => m.isMesh && !m.userData.guide && !m.userData.overlay && parts.push(m));
  g.updateWorldMatrix(true, true);
  const inv = g.matrixWorld.clone().invert(), ball = new T.Sphere();
  for (const m of parts) {
    // eyes, brows, lips and nostrils sit under the face's own coat; a coat of their own reads as goggles
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    ball.copy(m.geometry.boundingSphere).applyMatrix4(m.matrixWorld).applyMatrix4(inv);
    if (ball.center.y > 1.5 && ball.radius < 0.06) continue;
    const shell = new T.Mesh(m.geometry, material);
    shell.userData.overlay = true;
    shell.renderOrder = 4;
    if (m.morphTargetInfluences) shell.morphTargetInfluences = m.morphTargetInfluences;
    m.add(shell);
  }
  return (o, t, night) => {
    const q = iceLevel(o, t);
    head.value = g.position.y + 1.5 * o.scale;
    level.value = g.position.y + (q <= 0 ? -1 : q * 2.0 * o.scale);
    material.emissiveIntensity = night ? 0.16 : 0.05;
  };
}
