// The one surface material everything is made of, with textures, bumps, wind, warm light spots, bending and hit flashes.
import * as THREE from 'three';
import { LIMB, PUPIL } from './geo.ts';
import { striped } from './rays.ts';
import { LAYERS, paintTiles, paintWater, TX } from './textures.ts';
export const GLOWS = 12;
/** Shared by every shader in the game. */
export const U = {
  uTime: { value: 0 }, uWind: { value: new THREE.Vector3(1, .3, .5) }, uCol: { value: null as THREE.Texture | null }, uNrm: { value: null as THREE.Texture | null }, uWater: { value: null as THREE.Texture | null }, uH: { value: null as THREE.Texture | null }, uMask: { value: null as THREE.Texture | null },
  uGlow: { value: Array.from({ length: GLOWS }, () => new THREE.Vector4(0, -99, 0, 1)) }, uGlowC: { value: Array.from({ length: GLOWS }, () => new THREE.Vector3()) }, uPush: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -99, 0, 0)) }, uAmp: { value: .4 }, uTick: { value: 0 }, uSun: { value: new THREE.Vector3(.4, .8, .3) }, uSunC: { value: new THREE.Color('#fff') }, uCaus: { value: 1 }, uEye: { value: new THREE.Vector3() }, /** Edge light on living things, and how much light skin gets back in the dark. */ uRim: { value: new THREE.Vector3(.2, .24, .3) }, uSkin: { value: 1 }, uAhead: { value: new THREE.Vector2(0, -1) }, uDetail: { value: 1 },
  /** The whole island's shadows from the sun, painted once when it is built, for everything beyond the sharp ones. */ uFar: { value: null as THREE.Texture | null }, uFarM: { value: new THREE.Matrix4() }, uFarK: { value: 0 }, /** Sunlight caught in the haze, and how much mist lies low over the water. */ uHaze: { value: new THREE.Color(0, 0, 0) }, uMist: { value: 0 },
};
/** What a light sees, for its shadows: 16 bits of depth, and the smallest colour layer there is, because nobody looks at it. A quarter of what the library makes by itself. */
export function shade(n: number): THREE.WebGLRenderTarget { const t = new THREE.WebGLRenderTarget(n, n, { format: THREE.RedFormat }), d = t.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedShortType); d.format = THREE.DepthFormat; d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; return t; }
export function loadTiles(S: number) {
  const { col, nrm } = paintTiles(S), mk = (d: Uint8Array) => { const t = new THREE.DataArrayTexture(d as Uint8Array<ArrayBuffer>, S, S, LAYERS); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 6; t.needsUpdate = true; t.onUpdate = () => { (t.image as { data: unknown }).data = null; }; return t; };
  U.uCol.value = mk(col); U.uNrm.value = mk(nrm); const w = new THREE.DataTexture(paintWater(256) as Uint8Array<ArrayBuffer>, 256, 256, THREE.RGBAFormat); w.wrapS = w.wrapT = THREE.RepeatWrapping; w.minFilter = THREE.LinearMipmapLinearFilter; w.magFilter = THREE.LinearFilter; w.generateMipmaps = true; w.anisotropy = 6; w.needsUpdate = true; U.uWater.value = w;
}
export const GLSL_GLOW = `uniform vec4 uGlow[${GLOWS}]; uniform vec3 uGlowC[${GLOWS}];
vec3 glowAt(vec3 p, vec3 n){ vec3 s=vec3(0.); for(int i=0;i<${GLOWS};i++){ vec3 d=uGlow[i].xyz-p; float r=uGlow[i].w, l=length(d); if(l<r){ float k=1.-l/r; s+=uGlowC[i]*k*k*(.45+.55*max(0.,dot(n,d/max(l,.001)))); } } return s; }`;
export const GLSL_BUMP = `vec3 bumpN(vec3 N, vec3 P, vec2 uv, vec2 b){ vec3 q0=dFdx(P), q1=dFdy(P); vec2 s0=dFdx(uv), s1=dFdy(uv); vec3 a=cross(q1,N), c=cross(N,q0); vec3 T=a*s0.x+c*s1.x, B=a*s0.y+c*s1.y; float d=max(dot(T,T),dot(B,B)); float k=d<=0.?0.:inversesqrt(d); return normalize(T*k*b.x+B*k*b.y+N); }`;
/** Eyes. All of it is counted from the middle of the iris, 1 at its edge. `sclera` is the white, bluish where it is thin, with fine blood vessels creeping in from the back, which fork. `iris` paints what lies under the clear dome: a hollow with folds in it. The line of sight is bent by the dome and then followed step by step until it meets the bottom, so the iris slides about behind the glass when the head turns. `glowThrough` is light that went in and came out again a little redder. `shineOn` is what the wet surface reflects: a small bright window, the sky, and every lamp and sign nearby. */
const GLSL_EYE = `
vec3 sclera(vec2 q, float w){ float r=length(q), an=atan(q.y,q.x)*.1591549, vein=0., k=1.-smoothstep(.05,.2,w); vec3 o=mix(vec3(.56,.60,.66),vec3(.97,.945,.89),smoothstep(.86,1.5,r));
 for(int i=0;i<2;i++){ float n=i==0?9.:19., s=float(i)*3.7, x=an*n+sin(an*12.56637+r*2.3+s)*.5+sin(r*6.1+an*25.13274+s)*.17, h=fract(sin(mod(floor(x),n)*91.3+s*7.1)*43758.5), from=1.3+h*1.4+float(i)*.3, fork=.19*smoothstep(from+.25,from+1.2,r), f=abs(abs(fract(x)-.5)-fork), hw=(i==0?.017:.011)*(.5+.5*smoothstep(from,from+1.5,r)), wx=(hw+w*.6)*n/(6.283*max(r,.5)); vein+=(1.-smoothstep(wx*.35,wx*1.25,f))*smoothstep(from,from+.4,r)*hw/(hw+w*.6); }
 o=mix(o,vec3(.52,.075,.06),min(1.,vein)*.62*k); return o*mix(vec3(1.),vec3(.97,.88,.84),smoothstep(1.7,3.4,r)); }
float bowl(vec2 q){ return .34*(1.-min(1.,dot(q,q))); }
vec3 iris(vec3 c, vec2 q, vec3 N, vec3 V, vec3 q0, vec3 q1, vec2 s0, vec2 s1){
 vec3 a=cross(q1,N), b=cross(N,q0); vec3 T=normalize(a*s0.x+b*s1.x+1e-12), B=normalize(a*s0.y+b*s1.y+1e-12); float w=max(length(s0),length(s1)), l=length(q); vec3 d=refract(-normalize(vec3(dot(V,T),dot(V,B),max(dot(V,N),.1))),vec3(0.,0.,1.),.727); vec2 go=d.xy/-d.z*.05, p=q; float t=0.;
 for(int i=0;i<8;i++){ float at=bowl(p)-t*.05, to=(t+1.)*.05-bowl(p+go); if(to>0.){ p+=go*at/max(at+to,1e-4); break; } p+=go; t+=1.; }
 float r=length(p)/${LIMB}, an=atan(p.y,p.x), k=1.-smoothstep(.02,.1,w), stroma=mix(.5,(sin(an*38.+sin(an*11.+r*4.)*1.9)*.5+.5)*.55+(sin(an*83.+sin(an*29.)*2.2-r*6.)*.5+.5)*.45,k), ring=.47+.03*k*sin(an*9.+sin(an*4.)*2.), hill=(r-ring)/.05;
 c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.78); vec3 o=c*(.8+2.1*stroma*stroma); o=mix(o,o*vec3(1.35,1.1,.74)+vec3(.012,.008,.002),(1.-smoothstep(ring-.04,ring+.17,r))*.8); /* warmer round the pupil, up to a wavy ridge */ o*=1.+.5*exp(-hill*hill); o*=1.-.45*k*smoothstep(.7,.95,sin(an*7.+sin(an*3.)*2.)*.5+.5)*smoothstep(.12,.0,abs(r-ring-.17)); /* little pits */
 o*=.7+.75*smoothstep(.6,-.9,q.y); /* light falls in at the top and lights up the bottom */ float limbal=smoothstep(.76,.98+w,r); o=mix(o,c*.09,limbal*.92); float pupil=1.-smoothstep(${PUPIL}-w*.7,${PUPIL}+.015+w*.7,r); o=mix(o,vec3(.0035,.003,.004),pupil);
 return mix(o,sclera(q,w),smoothstep(${LIMB}-.04-w,.985,l)); }
vec3 glowThrough(vec3 N, vec3 L){ float d=dot(N,L); return uSunC*vec3(.3,.08,.055)*smoothstep(-.5,0.,d)*(1.-smoothstep(.05,.65,d)); }
vec3 shineOn(vec3 N, vec3 V, vec3 p, float cornea){
 vec3 R=reflect(-V,N), up=(viewMatrix*vec4(0.,1.,0.,0.)).xyz; float s=smoothstep(.962,.982,dot(R,normalize(vec3(-.42,.62,.66))))*(.5+.42*cornea); float hz=dot(R,up), F=.02+.98*pow(1.-clamp(dot(N,V),0.,1.),5.); vec3 o=uSunC*s+uRim*smoothstep(.15,.95,hz)*(.12+.3*cornea)+uRim*smoothstep(-.03,.05,hz)*(.06*cornea+F*.7); /* the line between sea and sky */
 for(int i=0;i<8;i++){ vec3 d=uGlow[i].xyz-p; float l=length(d), g=uGlow[i].w*1.4; if(l<g){ float f=1.-l/g; o+=uGlowC[i]*f*(pow(max(dot(R,normalize((viewMatrix*vec4(d,0.)).xyz)),0.),70.)*(.35+.75*cornea)); } } return min(o,vec3(1.6)); }`;
export const GLSL_CAUS = `float caustic(vec3 p){ vec2 q=p.xz*.17; float t=uTime*.045; float a=texture2D(uWater,q+vec2(t,t*.6)).b, b=texture2D(uWater,q*1.13-vec2(t*.7,-t*.9)+.4).b; return pow(min(a,b)*2.2+a*b*2.,1.5); }`;
export const GLSL_BEND = `uniform vec4 uBend,uJaw,uLimb; uniform float uWave;
vec2 rt(vec2 v,float a){ float c=cos(a),s=sin(a); return vec2(v.x*c-v.y*s,v.x*s+v.y*c); }
vec3 bendP(vec3 p){ float part=floor(aSway+.5), L=uBend.z, fr=aSway-part; bool gone=uWave>0.&&uWave<.01; if(gone?fr<-.1:fr>.1) return vec3(0.); if(part==1.){ p.zy=rt(p.zy-uJaw.xy,-uJaw.z)+uJaw.xy; } else if(part==2.||part==3.){ float sd=part==2.?0.:3.1416; float h=max(0.,uLimb.z-p.y); p.z+=sin(uLimb.x+sd)*uLimb.y*h; p.y+=max(0.,cos(uLimb.x+sd))*uLimb.y*h*.35; } else if(part==4.||part==5.){ float sd=part==4.?1.:-1.; p.xy=rt(p.xy-vec2(sd*uJaw.w,0.),sd*uLimb.w)+vec2(sd*uJaw.w,0.); } else if(part==6.){ p.zy=rt(p.zy-uJaw.xy,uJaw.z)+uJaw.xy; }
 float z0=-L*.06, d=z0-p.z; vec3 q=p; float wv=sin(uBend.w+p.z*5.5/L)*.05*clamp(.35-p.z/L,0.,1.)*L; if(d>0.){ float k=clamp(uWave>0.?d/(L*.3):d/L,0.,1.); float ay=uBend.y*k, ax=uBend.x*k; q.z=z0-d*cos(ay*.6)*cos(ax*.6); q.x=p.x*cos(ay)-d*sin(ay*.6); q.y=p.y*cos(ax)-d*sin(ax*.6); } q.x+=wv*uWave; return q; }`;
/** Distance haze that thickens near the ground and warms towards the sun. `a` is how much of it lies between the eye and a point. */
export const GLSL_HAZE = `uniform vec3 uSun,uHaze; uniform float uMist;
float hazeA(vec3 wp,float n,float f){ float l=distance(wp,cameraPosition), y0=max(cameraPosition.y,0.)*.2, y1=max(wp.y,0.)*.2, d=y1-y0, k=abs(d)<.01?exp(-y0):(exp(-y0)-exp(-y1))/d; return 1.-(1.-smoothstep(n,f,l))*exp(-max(l-7.,0.)*k*uMist); }
vec3 hazeC(vec3 wp){ return uHaze*pow(max(dot(normalize(wp-cameraPosition),uSun),0.),5.); }`;
/** The far half of the shadow cascade. Needs the point in the world. */
const GLSL_FAR = `uniform highp sampler2DShadow uFar; uniform mat4 uFarM; uniform float uFarK;
float farShade(vec3 wp){ vec3 q=(uFarM*vec4(wp+uSun*.3,1.)).xyz; if(uFarK<.5||q.x<.01||q.y<.01||q.x>.99||q.y>.99||q.z>1.) return 1.; q.z-=.0004; const float r=1.6/2048.; return (texture(uFar,q)+texture(uFar,q+vec3(r,r*.4,0.))+texture(uFar,q+vec3(-r*.4,r,0.))+texture(uFar,q+vec3(-r,-r*.4,0.))+texture(uFar,q+vec3(r*.4,-r,0.)))*.2; }
float cascade(float near,vec4 c,vec3 wp){ vec2 e=abs(c.xy/c.w-.5)*2.; float k=smoothstep(.8,.98,max(e.x,e.y)); return k<=0.?near:mix(near,farShade(wp),k); }`;
/** Give a lit shader both: call after its own changes. It must have `vWP`, the point in the world. */
export function air(s: { fragmentShader: string }): void {
  const L = THREE.ShaderChunk.lights_fragment_begin.replace(/getShadow\( directionalShadowMap\[ i \].*?vDirectionalShadowCoord\[ i \] \)/, m => `cascade( ${m}, vDirectionalShadowCoord[ i ], vWP )`);
  s.fragmentShader = s.fragmentShader.replace('void main() {', `${GLSL_HAZE}\n${GLSL_FAR}\nvoid main() {`).replace('#include <lights_fragment_begin>', L).replace('#include <fog_fragment>', '#ifdef USE_FOG\n gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor+hazeC(vWP),hazeA(vWP,fogNear,fogFar));\n#endif');
}
/** From where the light off things in your hands is bent, and the most it ever becomes. Pictures glow from 0.85, and at first only just. */
export const SHINE = { knee: .7, top: 1.1 };
/** Cold hardware does not shine like a lamp, whatever sun or neon falls on it: past a point all three colours bend together towards a ceiling, so that brass stays brass. */
export function cold(s: { fragmentShader: string }): void { const k = SHINE.knee.toFixed(3), w = (SHINE.top - SHINE.knee).toFixed(3); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{ outgoingLight=min(outgoingLight,vec3(900.)); float hi=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)); if(hi>${k}) outgoingLight*=(${k}+${w}*(1.-exp(-(hi-${k})/${w})))/hi; }\n#include <opaque_fragment>`); }
export interface MatOpt { bend?: boolean; own?: boolean; rough?: number; metal?: number; bump?: number; sway?: boolean; color?: string; side?: THREE.Side; fp?: boolean; emissive?: string; wet?: boolean; /** People and fish: gets the edge light. */ alive?: boolean; /** A thing you carry: it shows what is around it now, and the beams fall on it. */ held?: boolean; /** Fresh out of the sea: a sharp highlight from the sun. */ wetskin?: boolean }
export type Mat = THREE.MeshStandardMaterial & { u: { uBend: { value: THREE.Vector4 }; uFlash: { value: THREE.Vector4 }; uFade: { value: number }; /** Your own hands only: how high the water stands here. */ uDip: { value: number }; uJaw: { value: THREE.Vector4 }; uLimb: { value: THREE.Vector4 }; uWave: { value: number }; /** Colour and strength of a glow around the edge, for things worth money. */ uAura: { value: THREE.Vector4 } } };
export function surf(o: MatOpt = {}): Mat {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: o.rough ?? 1, metalness: o.metal ?? 0, color: o.color ?? '#ffffff', side: o.side ?? THREE.FrontSide, emissive: o.emissive ?? '#000000' }) as Mat; m.u = { uBend: { value: new THREE.Vector4(0, 0, 1, 0) }, uFlash: { value: new THREE.Vector4(1, 1, 1, 0) }, uFade: { value: 0 }, uJaw: { value: new THREE.Vector4() }, uLimb: { value: new THREE.Vector4() }, uWave: { value: 1 }, uAura: { value: new THREE.Vector4(0, 0, 0, 0) }, uDip: { value: -99 } };
  const key = `surf${o.bend ? 'b' : ''}${o.sway ? 's' : ''}${o.fp ? 'f' : ''}${o.wet === false ? 'd' : ''}${o.alive ? 'a' : ''}${o.wetskin ? 'w' : ''}${o.held ? 'h' : ''}`, bump = { value: o.bump ?? 1 }; m.customProgramCacheKey = () => key;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, m.u, { uBump: bump });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 aT; attribute float aSway; varying vec3 vT; varying vec3 vWP; varying vec3 vGl; uniform float uTime; uniform vec3 uWind; ${o.fp ? 'uniform float uDip;' : ''} ${GLSL_GLOW}
${o.bend ? GLSL_BEND : ''}`)
      .replace('#include <begin_vertex>', `vec3 transformed=${o.bend ? 'bendP(position)' : 'position'}; vT=aT;
${o.sway ? `{ vec3 ip=vec3(0.);
#ifdef USE_INSTANCING
 ip=vec3(instanceMatrix[3]);
#endif
 float ph=uTime*1.5+ip.x*.21+ip.z*.17; float g=.55+.45*sin(uTime*.37+ip.x*.05+ip.z*.03); vec3 sw=vec3(uWind.x,0.,uWind.y)*(sin(ph)*.35+.55+sin(ph*2.7+position.x*2.)*.12)*g*uWind.z; float a=aSway; transformed+=sw*a*a*.16; transformed.y+=sin(ph*3.1+position.x*3.+position.z*2.)*.035*a*uWind.z; }` : ''}`)
      .replace('#include <project_vertex>', `${o.fp ? '{ vec3 wq=(modelMatrix*vec4(transformed,1.)).xyz; float dk=smoothstep(0.,-.1,wq.y-uDip); transformed.x+=sin(uTime*3.1+wq.x*17.+wq.z*23.)*.0065*dk; transformed.y+=(sin(uTime*2.6+wq.z*19.)*.0045+.012)*dk; }' : ''}
#include <project_vertex>
${o.fp ? 'gl_Position.z=(gl_Position.z+gl_Position.w)*.05-gl_Position.w;' : ''}`).replace('#include <fog_vertex>', `#include <fog_vertex>
{ vec4 wp=vec4(transformed,1.);
#ifdef USE_SKINNING
 wp=vec4(transformed,1.);
#endif
#ifdef USE_INSTANCING
 wp=instanceMatrix*wp;
#endif
 wp=modelMatrix*wp; vWP=wp.xyz; vec3 wn=normalize(mat3(modelMatrix)*objectNormal);
#ifdef USE_INSTANCING
 wn=normalize(mat3(modelMatrix)*(mat3(instanceMatrix)*objectNormal));
#endif
 vGl=glowAt(vWP,wn); vGl/=1.+.34*max(vGl.r,vGl.g); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler2DArray; uniform sampler2DArray uCol, uNrm; uniform sampler2D uWater; uniform float uBump, uTime, uFade, uCaus, uSkin; uniform vec3 uRim,uSunC; uniform vec4 uFlash,uAura; ${o.fp ? 'uniform float uDip;' : ''} varying vec3 vT; varying vec3 vWP; varying vec3 vGl; ${GLSL_BUMP} ${GLSL_CAUS} ${GLSL_GLOW} ${GLSL_EYE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec4 tC=texture(uCol,vT), tN=texture(uNrm,vT); float eyeR=0., cornea=0.; vec3 eP0=dFdx(vViewPosition), eP1=dFdy(vViewPosition); vec2 eU0=dFdx(vT.xy), eU1=dFdy(vT.xy); if(vT.z>19.5){ tC=vec4(.5,.5,.5,1.); tN=vec4(.5,.5,1.,1.); eyeR=.13; if(vT.z>21.5){ float tear=smoothstep(0.,.5,vT.y); eyeR=.05; cornea=1.; diffuseColor.rgb=mix(vec3(.8,.72,.67),diffuseColor.rgb*vec3(.86,.72,.68),tear); } else if(vT.z>20.5) diffuseColor.rgb=sclera(vT.xy,max(length(eU0),length(eU1))); else { eyeR=.05; cornea=1.; diffuseColor.rgb=iris(diffuseColor.rgb,vT.xy,normalize(vNormal),normalize(vViewPosition),-eP0,-eP1,eU0,eU1); } } { vec3 k=tC.rgb*2.; diffuseColor.rgb*=k*k*mix(.8,1.06,tN.b); } ${o.wet === false ? '' : 'float wetK=smoothstep(.28,-.05,vWP.y); diffuseColor.rgb*=1.-wetK*.4;'} ${o.fp ? '{ float dy=vWP.y-uDip, dp=smoothstep(.012,-.05,dy); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.34,.66,.72)+vec3(.0,.028,.034),dp*.85); diffuseColor.rgb+=vec3(.5,.6,.62)*smoothstep(.02,.0,abs(dy-.004))*.5; }' : ''}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(roughness*tC.a${o.wet === false ? '' : '*(1.-wetK*.55)'},.05,1.); if(eyeR>0.) roughnessFactor=eyeR;`).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif(eyeR>0.) metalnessFactor=0.;')
      .replace('#include <normal_fragment_maps>', `normal=bumpN(normal,-vViewPosition,vT.xy,(tN.xy*2.-1.)*uBump);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance+=vGl*diffuseColor.rgb; if(eyeR>0.) totalEmissiveRadiance+=shineOn(normal,normalize(vViewPosition),vWP,cornea)+(vT.z>21.5?(uRim*.9+vGl*2.+uSunC*.1)*exp(-pow((vT.y-.42)/.15,2.))*(.5+.5*sin(vT.x*9.+1.)):vec3(0.)) /* the tear line holds the sky, and every lamp nearby */+diffuseColor.rgb*(glowThrough(normal,normalize((viewMatrix*vec4(uSun,0.)).xyz))+vec3(.05,.034,.028)*uSkin); if(abs(vT.z-${TX.skin}.)<.5) totalEmissiveRadiance+=diffuseColor.rgb*vec3(.2,.115,.075)*uSkin*(1.35-min(1.1,dot(diffuseColor.rgb,vec3(.4,.6,.2))*1.5)); { vec3 Ve=normalize(vViewPosition); float eg=1.-clamp(dot(normal,Ve),0.,1.), top=.45+.55*clamp(dot(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz)+.35,0.,1.); ${o.alive ? 'totalEmissiveRadiance+=(diffuseColor.rgb*.75+.06)*uRim*pow(eg,2.6)*top; totalEmissiveRadiance+=uAura.rgb*uAura.a*(.05+pow(eg,1.7));' : `totalEmissiveRadiance+=(diffuseColor.rgb*.6+.035)*uRim*pow(eg,3.)*top*${o.fp ? '1.15' : '.4'};`} ${o.wetskin || o.fp ? `totalEmissiveRadiance+=uSunC*pow(max(dot(normal,normalize(Ve+normalize((viewMatrix*vec4(uSun,0.)).xyz))),0.),${o.fp ? '26.' : '46.'})*${o.fp ? '.03' : '.11'};` : ''} } ${o.wet === false ? '' : 'if(vWP.y<.02) totalEmissiveRadiance+=diffuseColor.rgb*caustic(vWP)*uCaus*smoothstep(.05,-.5,vWP.y);'} totalEmissiveRadiance=mix(totalEmissiveRadiance,uFlash.rgb,uFlash.a); diffuseColor.rgb*=1.-uFlash.a;`); air(s); if (o.fp || o.held) striped(s, true); if (o.fp) cold(s);
  }; return m;
}
/** Shadow versions of swaying or bending things must move the same way. */
export function depthFor(m: Mat, bend: boolean): THREE.MeshDepthMaterial {
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.customProgramCacheKey = () => 'depth' + (bend ? 'b' : 's'); d.onBeforeCompile = s => { Object.assign(s.uniforms, U, m.u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute float aSway; uniform float uTime; uniform vec3 uWind; ${bend ? GLSL_BEND : ''}`).replace('#include <begin_vertex>', bend ? 'vec3 transformed=bendP(position);' : `vec3 transformed=position; { vec3 ip=vec3(0.);
#ifdef USE_INSTANCING
 ip=vec3(instanceMatrix[3]);
#endif
 float ph=uTime*1.5+ip.x*.21+ip.z*.17; float g=.55+.45*sin(uTime*.37+ip.x*.05+ip.z*.03); transformed+=vec3(uWind.x,0.,uWind.y)*(sin(ph)*.35+.55+sin(ph*2.7+position.x*2.)*.12)*g*uWind.z*aSway*aSway*.16; }`); }; return d;
}
let basic: Mat | null = null, goldM: Mat | null = null;
export const base = () => basic ??= surf();
export const GOLD: MatOpt = { color: '#ffffff', metal: .9, rough: .42, emissive: '#3a2000' }, goldMat = () => goldM ??= surf(GOLD);
export const mesh = (g: Geo2, m: THREE.Material = base()) => { const o = new THREE.Mesh('build' in g ? g.build() : g, m); o.castShadow = true; o.receiveShadow = true; return o; };
/** Something with nothing to see, that needs the same program as the real thing: to make that program ready before the real thing is drawn. */
export const standIn = (m: THREE.Material): THREE.Mesh => { const g = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['color', 3], ['aT', 3], ['aSway', 1]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(new Array(n * 3).fill(0), n)); return new THREE.Mesh(g, m); };
type Geo2 = THREE.BufferGeometry | { build(): THREE.BufferGeometry };
