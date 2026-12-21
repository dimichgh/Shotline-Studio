import { stocks, glass } from "./catalog.js";
export function grade(s, a, seconds) {
  const c = s.cine || {},
    l = glass[c.glass] || {},
    b = a.body,
    [heat, sat, contrast, noise] = stocks[c.stock || "Neutral"],
    iso = (c.iso ?? 800) / 800;
  return {
    squeeze: a.squeeze,
    grain: c.grain ?? (noise + b.grain) * Math.sqrt(iso),
    warm:
      heat +
      b.warmth +
      ((c.temperature ?? 5600) - 5600) / 14500 +
      (c.glass?.startsWith("Warm") ? 0.09 : 0),
    chroma: b.saturation * sat,
    curve: contrast,
    latitude: c.body ? b.latitude : 6,
    mode: b.mode,
    gain: 2 ** (c.ev || 0) * iso,
    fringe: c.fringe ?? l.fringe ?? 0,
    diffuseAmount: c.diffusion ?? l.diffusion ?? 0,
    halo: c.halation ?? l.halation ?? 0,
    bloom: c.bloom ?? (s.cine?.glass?.length ? 0.08 : 0),
    streak: c.flare ?? l.flare ?? 0,
    time: seconds + (c.seed || 0),
  };
}
export const fragment = `
varying vec2 v;
uniform sampler2D img,depth;
uniform float focus,f,stop,sensor,aspect,dist,vig,depthOnly,squeeze,grain,warm,chroma,curve,latitude,mode,gain,fringe,diffuseAmount,halo,bloom,streak,time;
uniform vec2 pixel,sunUV;
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
void main(){
vec2 u=v-.5;float r=dot(u,u);vec2 p=.5+u*(1.+dist*r)/(1.+max(0.,dist)*.5);
float d=texture2D(depth,p).x;float z=.035*500./(500.-d*(500.-.035));
bool outside=any(greaterThan(abs(p-.5),vec2(.5)));
if(depthOnly>.5){gl_FragColor=vec4(vec3(outside?0.:1.-min(1.,z/50.)),1.);return;}
float coc=clamp(f*f*abs(z-focus)/(stop*z*max(1.,focus*1000.-f)*sensor)*.5,0.,.058);
vec4 c=texture2D(img,p);
if(coc>.00035){for(int i=1;i<=32;i++){float a=float(i)*2.39996;vec2 delta=vec2(cos(a),sin(a)*aspect*squeeze)*sqrt(float(i)/32.)*coc;c+=texture2D(img,p+delta);}c/=33.;}
if(fringe>0.){
vec2 offset=u*fringe*r*.035;
c.r+=.8*(texture2D(img,p+offset).r-texture2D(img,p).r);
c.b+=.8*(texture2D(img,p-offset).b-texture2D(img,p).b);}
if(diffuseAmount+bloom+halo>0.){
vec3 blur=vec3(0.),high=vec3(0.);
for(int i=1;i<=16;i++){
float a=float(i)*2.39996;vec2 off=vec2(cos(a),sin(a)*aspect)*sqrt(float(i)/16.);
blur+=texture2D(img,p+off*.005).rgb;
vec3 glow=texture2D(img,p+off*.02).rgb;
high+=glow*smoothstep(.45,.99,lum(glow));}
c.rgb=mix(c.rgb,blur/16.,diffuseAmount*.72);
c.rgb+=(bloom*high+halo*vec3(1.,.18,.04)*lum(high)*(1.-clamp(lum(c.rgb),0.,1.)))/16.;
}
if(streak>0.&&sunUV.x>0.&&sunUV.x<1.&&sunUV.y>0.&&sunUV.y<1.){
vec2 axis=sunUV-.5;
float source=smoothstep(.5,.98,lum(texture2D(img,sunUV).rgb));
float line=exp(-abs(p.y-sunUV.y)*aspect*135.)*exp(-abs(p.x-sunUV.x)*3.);
float ghost=exp(-length((u+axis*.75)*vec2(1.,1./aspect))*23.);
c.rgb+=source*streak*(vec3(.2,.47,1.)*line+vec3(.18,.34,.29)*ghost);
}
c.rgb=max(vec3(0.),c.rgb*gain);c.rgb*=vec3(1.+warm,.999,1.-warm);
float light=lum(c.rgb);
c.rgb=mix(vec3(light),c.rgb,chroma);c.rgb=(c.rgb-.18)*curve+.18;
float knee=clamp((latitude-6.)/11.,0.,1.);
c.rgb=mix(c.rgb, c.rgb/(1.+.24*max(vec3(0.),c.rgb-.35)),knee*.72);
if(mode==1.||mode==2.)c.rgb*=.90+.1*sin(v.y*1250.);
if(mode==2.)c.rgb.b=mix(c.b,texture2D(img,p+vec2(.006,0.)).b,.63);
if(mode==3.)c.rgb=vec3(.075,1.,.24)*sqrt(max(0.,light))*1.15;
if(mode==4.)c.rgb=clamp(vec3(2.7*light,2.8*light-1.,1.1-3.*light),0.,1.);
if(mode==5.)c.rgb=mix(c.rgb*vec3(.46,1.,1.),vec3(.008,.21,.27),1.-exp(-z*.084));
c.rgb*=1.-vig*smoothstep(.035,.54,r);
c.rgb+=grain*.37*(hash(floor(v/pixel)+floor(time*120.))-.5)*sqrt(max(.018,lum(c.rgb)));
if(outside)c=vec4(0.,0.,0.,1.);
gl_FragColor=c;
#include <colorspace_fragment>
}`;
