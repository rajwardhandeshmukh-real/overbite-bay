// Sun rays. The sun comes through holes in the cloud and between leaves, and the damp air over the bay shows where. Drawn in a small picture, softened, and laid over the big one.
// Three kinds, added up: long shafts across the island, light that streams past things from the sun itself, and fine blades of light in the air round whatever you hold. The same blades fall on the thing in your hands, so it lights up in stripes as you turn it.
import * as THREE from 'three';
import { U } from './mat.ts';
/** By quality: one pixel here covers this many of the real picture; and how many places are looked at along each line of sight, near your hands, and on the way to the sun. */
export const RAY = [{ part: 6, steps: 6, close: 0, stream: 8 }, { part: 4, steps: 9, close: 4, stream: 10 }, { part: 4, steps: 12, close: 5, stream: 12 }] as const;
/** Holes that light falls through. `m`: turns of the pattern per metre. `lo`, `hi`: where shade ends and full light begins. `run`: how much the pattern is drawn out along one side. */
export interface Holes { m: number; lo: number; hi: number; run: number; seed: number; drift: number }
export const GAPS: Holes = { m: .022, lo: .465, hi: .595, run: 1, seed: .37, drift: .0035 }, BLADES: Holes = { m: 1.12, lo: .465, hi: .555, run: .3, seed: .71, drift: .009 };
type V3 = { x: number; y: number; z: number };
/** Two directions across the light, at right angles to it and to each other. */
export function across(s: V3, x = new THREE.Vector3(), y = new THREE.Vector3()) { x.set(s.z, 0, -s.x); if (x.lengthSq() < 1e-6) x.set(1, 0, 0); x.normalize(); y.set(s.x, s.y, s.z).cross(x).normalize(); return { x, y }; }
/** The fine blades are sheets of light, and they lean over by this much. Upright ones would be edge on when you look across the light, and there would be nothing to see of them. */
export const LEAN = .62;
export function lean(X: THREE.Vector3, Y: THREE.Vector3, x = new THREE.Vector3(), y = new THREE.Vector3()) { const c = Math.cos(LEAN), s = Math.sin(LEAN); x.copy(X).multiplyScalar(c).addScaledVector(Y, s); y.copy(Y).multiplyScalar(c).addScaledVector(X, -s); return { x, y }; }
/** How much light falls through at a place `a`, `b` metres across it: the same sum as in the shader. */
export function through(W: Uint8Array, H: Holes, a: number, b: number, t: number): number { const S = Math.sqrt(W.length / 4), at = (u: number, v: number) => { u = (u - Math.floor(u)) * S - .5; v = (v - Math.floor(v)) * S - .5; const x = Math.floor(u), y = Math.floor(v), f = u - x, g = v - y, q = (i: number, j: number) => W[(((j + S) % S) * S + (i + S) % S) * 4 + 3]! / 255; return (q(x, y) * (1 - f) + q(x + 1, y) * f) * (1 - g) + (q(x, y + 1) * (1 - f) + q(x + 1, y + 1) * f) * g; }, u = a * H.m + t * H.drift, v = b * H.m * H.run + t * H.drift * .5, n = at(u, v) * .64 + at(u * 2.9 + H.seed, v * 2.9 + H.seed) * .36, k = Math.min(1, Math.max(0, (n - H.lo) / (H.hi - H.lo))); return k * k * (3 - 2 * k); }
const n = (x: number) => x.toFixed(5), holes = (name: string, H: Holes, x = 'uBeam', slip = '') => `float ${name}(vec3 p){ vec2 q=(vec2(dot(p,${x}X),dot(p,${x}Y))${slip})*vec2(${n(H.m)},${n(H.m * H.run)})+uTime*vec2(${n(H.drift)},${n(H.drift * .5)}); float a=textureLod(uWater,q,0.).a*.64+textureLod(uWater,q*2.9+${n(H.seed)},0.).a*.36; return smoothstep(${n(H.lo)},${n(H.hi)},a); }`;
/** Shared by the rays and by everything they fall on. `uHold`: 1 while a rod or a weapon is in your hands, 0 for a fish. `uGrip`: where it is. `uSlip`, `uCalm`: see Slip. */
export const beamU = { uBeamX: { value: new THREE.Vector3(1, 0, 0) }, uBeamY: { value: new THREE.Vector3(0, 0, 1) }, uBladeX: { value: new THREE.Vector3(1, 0, 0) }, uBladeY: { value: new THREE.Vector3(0, 0, 1) }, uHold: { value: 0 }, uGrip: { value: new THREE.Vector3() }, uSlip: { value: new THREE.Vector2() }, uCalm: { value: 1 } };
/** The share of light in the fine blades on average. What they fade to when they would pass too quickly. */
export const MEAN = .4;
export const GLSL_HOLES = `uniform vec3 uBeamX,uBeamY,uBladeX,uBladeY; uniform vec2 uSlip; uniform float uCalm; ${holes('gaps', GAPS)} ${holes('blade0', BLADES, 'uBlade', '+uSlip')} float blades(vec3 p){ return mix(${n(MEAN)},blade0(p),uCalm); }`;
/** At most this many fine blades cross what you hold in a second, and how wide one is, dark part included, in metres. */
export const PASS = 1.6, WIDE = .18;
/** The fine blades stand still in the air while you look about. But nobody may run through them at sixteen a second: that would flicker. So when you walk, they come along with you, slowly falling behind; and when the thing in your hand swings through them quickly, they fade into even light. */
export class Slip {
  readonly o = new THREE.Vector2(); calm = 1; private a = 0; private b = 0; private c = 0; private d = 0; private on = false;
  step(dt: number, eye: V3, grip: V3, X: V3, Y: V3): void {
    const at = (p: V3, q: V3) => p.x * q.x + p.y * q.y + p.z * q.z, a = at(eye, X), b = at(eye, Y), c = at(grip, X) - a, d = at(grip, Y) - b, dx = a - this.a, dy = b - this.b, tx = c - this.c, ty = d - this.d, was = this.on; this.a = a; this.b = b; this.c = c; this.d = d; this.on = true; if (!was || dt <= 0) return; if (Math.hypot(dx, dy) > 3) { /* carried somewhere else */ this.o.x -= dx; this.o.y -= dy; return; }
    const top = PASS * WIDE * .5, s = Math.hypot(dx, dy * BLADES.run) / dt, k = top / (top + s); this.o.x -= dx * (1 - k); this.o.y -= dy * (1 - k); const rate = Math.hypot(dx * k + tx, (dy * k + ty) * BLADES.run) / dt / WIDE, want = Math.min(1, PASS / Math.max(rate, 1e-6)); this.calm += (want * want - this.calm) * (1 - Math.exp(-dt * (want < this.calm ? 26 : 2.6)));
  }
  clear() { this.on = false; this.calm = 1; }
}
/** How much of the light belongs to what you hold: a rod, a weapon, or a thing you carry. Nothing for a fish, for empty hands, for the place where the next grenade will be, and through a scope; little while you aim, so that you can see. */
export const emphasis = (s: { item: number; carry: boolean; /** What you carry is a fish. */ fish: boolean; aim: boolean; hidden: boolean; away: boolean; /** Nothing of it is drawn. */ bare?: boolean }): number => s.hidden || s.away ? 0 : s.carry ? s.fish ? 0 : 1 : s.item < 0 || s.bare ? 0 : s.aim ? .35 : 1;
/** Let the beams fall on a lit shader, for things in your hands. Call after `air`. `declared`: it already knows the water picture.
 * The shade on them is that of the island only. In the sharp shadow map your own body stands where your eyes are, with a copy of the same gun in its hands, and everything you hold would always be in the dark. */
export function striped(s: { fragmentShader: string; uniforms: Record<string, THREE.IUniform> }, declared = false): void {
  Object.assign(s.uniforms, beamU, { uWater: U.uWater, uTime: U.uTime }); s.fragmentShader = s.fragmentShader.replace('void main() {', `${declared ? '' : 'uniform sampler2D uWater;'} uniform float uHold; ${GLSL_HOLES}
/* in a beam it is brighter than plain sun, between two it is nearly shade */ float beams( vec3 p ) { return mix( 1., .22 + 2.7 * blades( p ) * ( .65 + .35 * gaps( p ) ), uHold ); }\nvoid main() {`).replace(/\( directLight\.visible && receiveShadow \) \? cascade\( getShadow\( directionalShadowMap.*? vWP \) : 1\.0/, 'beams( vWP ) * farShade( vWP )');
  /* hardware only: `declared` is the hands. Steel is dark in itself and shows what is around it, so most of its light never comes straight from the sun */
  if (!declared) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
 if( uHold > .001 ) { float dull=smoothstep( .1, .34, roughnessFactor );
 /* worked metal is a mirror for the sheets of light that hang in the air beside it: bands travel along it as you turn, brighter in one, darker between two, and the same on the whole. A clear mirror shows the island instead, and only a trace of them */
 vec3 off=inverseTransformDirection( reflect( -geometryViewDir, geometryNormal ), viewMatrix )*.12; float b=blades( vWP + off )*( .65 + .35*gaps( vWP ) ); vec3 k=vec3( mix( 1., mix( .86 + .45*b, .5 + 1.9*b, dull ), uHold ) ); radiance*=k;
 #ifdef USE_CLEARCOAT
 clearcoatRadiance*=k;
 #endif
 /* and nothing that is carried about is ever quite clean: a film of oil and dust catches the light where a beam lies on it */
 reflectedLight.directDiffuse+=directLight.color*max( dot( geometryNormal, directLight.direction ), 0. )*( .012 + .03*dull*( .3 + metalnessFactor ) )*uHold;
 }
#endif`);
}
/** Where the sun stands in the picture (0 to 1 both ways), and how much of its light streams into it: all when it is in view, less and less beyond the edge, none behind you. */
export function sunAt(c: THREE.PerspectiveCamera, sun: V3, o = { x: 0, y: 0, k: 0 }) { const e = c.matrixWorld.elements, x = sun.x * e[0]! + sun.y * e[1]! + sun.z * e[2]!, y = sun.x * e[4]! + sun.y * e[5]! + sun.z * e[6]!, z = -(sun.x * e[8]! + sun.y * e[9]! + sun.z * e[10]!), t = Math.tan(c.fov * Math.PI / 360), d = Math.max(.05, z); o.x = .5 + x / d / t / c.aspect * .5; o.y = .5 + y / d / t * .5; const out = Math.max(0, Math.abs(o.x - .5) - .5, Math.abs(o.y - .5) - .5), a = Math.max(0, 1 - out / .85), b = Math.min(1, Math.max(0, (z - .08) / .3)); o.k = a * a * (3 - 2 * a) * b; return o; }
/** What the light is like in this frame. `near`: the sharp shadows round you, and where they lie. `air`: how strongly it shows. `sky`: the colour of the light from the sun's own place. */
export interface Light { near: THREE.Texture | null; nearM: THREE.Matrix4; sun: THREE.Vector3; color: THREE.Color; sky: THREE.Color; air: number; hold: number; under: number }
const VS = 'varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
/** How far away things are, for softening: what you hold is squeezed into the first twentieth of the depth, and lies apart from everything else. Needs `lens` (near, far). */
const GLSL_FAR = 'float lin(float z){ return lens.x*lens.y/(lens.y-z*(lens.y-lens.x)); } float gulf(float r){ return r<.05?lin(r*20.)*.25:min(lin(r)+1.,64.); }';
/** For the last pass: the small picture of the light, laid over the big one without spilling over the edge of anything. `y`: that picture, with distances beside the colours. `z`: how far away everything is. */
export const GLSL_LAY = `${GLSL_FAR} vec3 light(vec2 u){ ivec2 s=textureSize(y,0), i; vec2 p=u*vec2(s)-.5, f=fract(p); i=ivec2(floor(p)); float d=gulf(textureLod(z,u,0.).r); vec4 A=texelFetch(y,clamp(i,ivec2(0),s-1),0), B=texelFetch(y,clamp(i+ivec2(1,0),ivec2(0),s-1),0), C=texelFetch(y,clamp(i+ivec2(0,1),ivec2(0),s-1),0), D=texelFetch(y,clamp(i+ivec2(1,1),ivec2(0),s-1),0); vec4 w=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y)+.002, q=(vec4(A.a,B.a,C.a,D.a)-d)/(d*.1+.03); q*=q; w/=1.+q*q; return (A.rgb*w.x+B.rgb*w.y+C.rgb*w.z+D.rgb*w.w)/(w.x+w.y+w.z+w.w); }`;
export class Rays {
  a: THREE.WebGLRenderTarget | null = null; b: THREE.WebGLRenderTarget | null = null; mat: THREE.ShaderMaterial; soft: THREE.ShaderMaterial; private on = { x: 0, y: 0, k: 0 };
  constructor() {
    const mk = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false });
    this.mat = mk(`varying vec2 v; precision highp sampler2DShadow; uniform sampler2D d,t,uWater; uniform sampler2DShadow uNear,uFar; uniform mat4 nearM,uFarM,cw; uniform vec4 lens; uniform vec3 eye,uSun,col,sky,sunP,uGrip,much; uniform ivec3 steps; uniform float uTime,uFarK,air,uHold,under,aspect,hasNear; const float MEAN=${n(MEAN)}; ${GLSL_HOLES} ${GLSL_FAR}
/* sixteen places in the grain, so that the softening afterwards finds each of them once and nothing is left of it */ const float B[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
/* does the sun reach this place? The sharp shadows near you, the painted ones beyond them */
float painted(vec3 p){ vec3 q=(uFarM*vec4(p,1.)).xyz; return uFarK<.5||q.x<.01||q.y<.01||q.x>.99||q.y>.99||q.z>1.?1.:texture(uFar,q); }
/* the shade behind your own body, seen from inside your own head, would be one dark column always in front of you: there only the island counts */ bool own(vec3 p){ vec3 a=p-eye; float y=dot(a,uBeamY); return abs(dot(a,uBeamX))<.75&&y<.45&&y>-2.; }
float lit(vec3 p){ if(hasNear>.5&&!own(p)){ vec4 q=nearM*vec4(p,1.); if(q.x>.02&&q.y>.02&&q.x<.98&&q.y<.98&&q.z<1.) return texture(uNear,q.xyz); } return painted(p); }
/* under water the waves gather the light in moving columns */ float column(vec3 p){ vec2 q=vec2(dot(p,uBeamX),dot(p,uBeamY))*.13; float t=uTime*.03; return pow(min(textureLod(uWater,q+t,0.).b,textureLod(uWater,q*1.21-t*.8+.4,0.).b)*2.6,1.4); }
void main(){ float raw=textureLod(d,v,0.).r; bool mine=raw<.05; float z=lin(mine?raw*20.:raw); vec3 r=vec3((v*2.-1.)*lens.zw,-1.); float l=length(r); vec3 rd=mat3(cw)*(r/l); float L=min(z*l,under>.5?18.:52.);
 ivec2 g4=ivec2(gl_FragCoord.xy)&3; float j=(B[g4.y*4+g4.x]+.5)/16., c=dot(rd,uSun), ph=.55+.6*pow(max(c*.5+.5,0.),4.)+1.2*pow(max(c,0.),10.), s=0., f=0., g=0.;
 for(int i=0;i<steps.x;i++){ float u=(float(i)+j)/float(steps.x), k=L*u*u; vec3 p=eye+rd*k; if(under>.5) s+=column(p)*exp(min(p.y,0.)*.12-k*.09)*u; else { float h=gaps(p); s+=((h>.004?h*lit(p):0.)-(.27-.12*max(c,0.)))*exp(-max(p.y,0.)*.05)*u; } /* measured from ordinary haze: between two shafts the air is darker than usual, or it would all be one bright fog. Towards the sun less is taken away: haze throws most of the light onwards, so there it is brightest */ } s*=2.*L/float(steps.x);
 /* round what you hold: only where the line of sight comes near it */
 if(uHold>.01&&steps.y>0){ vec3 h=uGrip-eye; float m=max(dot(h,rd),.2), a=max(.13,m-.75), b=min(L,m+1.); if(b>a){ float q=(b-a)/float(steps.y); for(int i=0;i<steps.y;i++){ vec3 p=eye+rd*(a+q*(float(i)+j)), o=p-uGrip; f+=(blades(p)-MEAN)*exp(-dot(o,o)*4.)*smoothstep(.02,.34,abs(dot(p-eye,uBladeX))); /* they are sheets: one that goes right through your eye would be seen from its edge, as a line sharp as a knife */ } f*=q*painted(uGrip+uSun*.3)*(.5+.5*gaps(eye)); } }
 /* light that streams past things from the sun itself: how much open, bright sky lies between here and there */
 if(sunP.z>.002){ vec2 q=v, e=(sunP.xy-v)*.97/float(steps.z); float w=1., W=0.; q+=e*j; for(int i=0;i<steps.z;i++){ vec2 h=clamp(q,.002,.998); if(textureLod(d,h,0.).r>=.99999){ vec3 k=textureLod(t,h,0.).rgb; g+=smoothstep(.3,1.7,max(k.r,max(k.g,k.b)))*w; } W+=w; w*=.94; q+=e; } vec2 o=(sunP.xy-v)*vec2(aspect,1.); g*=exp(-dot(o,o)*2.4)*sunP.z/W*(1.-exp(-L*.09)); }
 gl_FragColor=vec4(col*(s*air*ph*.02*much.x+f*uHold*sqrt(air)*(.75+ph*.27)*much.y)+sky*g*air*.6*much.z,gulf(raw)); }`,
      { d: { value: null }, t: { value: null }, uWater: U.uWater, uNear: { value: null }, hasNear: { value: 0 }, nearM: { value: new THREE.Matrix4() }, uFar: U.uFar, uFarM: U.uFarM, uFarK: U.uFarK, cw: { value: new THREE.Matrix4() }, lens: { value: new THREE.Vector4() }, eye: { value: new THREE.Vector3() }, uSun: U.uSun, col: { value: new THREE.Color() }, sky: { value: new THREE.Color() }, sunP: { value: new THREE.Vector3() }, uTime: U.uTime, air: { value: 1 }, under: { value: 0 }, aspect: { value: 1 }, /* how much of each kind: shafts, blades, streams */ much: { value: new THREE.Vector3(1, 1, 1) }, steps: { value: new THREE.Vector3() }, ...beamU });
    this.soft = mk(`varying vec2 v; uniform sampler2D a;
void main(){ /* the neighbours that make up one whole tile of the grain, and that tile smoothed once more over its next place: nothing of the grain is left, not even where the light changes quickly. And none from the other side of an edge */ const float K[5]=float[5](1.,2.,2.,2.,1.); ivec2 p=ivec2(gl_FragCoord.xy), m=textureSize(a,0)-1; float z=texelFetch(a,p,0).a, W=1e-4; vec3 s=vec3(0.); for(int y=0;y<5;y++) for(int x=0;x<5;x++){ vec4 q=texelFetch(a,clamp(p+ivec2(x,y)-2,ivec2(0),m),0); float k=(q.a-z)/(z*.1+.03); k*=k; float w=K[x]*K[y]/(1.+k*k); s+=q.rgb*w; W+=w; } gl_FragColor=vec4(s/W,z); }`, { a: { value: null } });
  }
  size(w: number, h: number, q: number) { this.a?.dispose(); this.b?.dispose(); const k = RAY[q]!, mk = () => new THREE.WebGLRenderTarget(Math.ceil(w / k.part), Math.ceil(h / k.part), { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }); this.a = mk(); this.b = mk(); (this.mat.uniforms.steps!.value as THREE.Vector3).set(k.steps, k.close, k.stream); /* a number and not a different program: changing the setting must not make the picture stick */ }
  /** `pass` draws one of the materials over the whole of a picture. `main` is the finished scene, with its depth. */
  draw(pass: (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget) => void, main: THREE.WebGLRenderTarget, c: THREE.PerspectiveCamera, L: Light) {
    const u = this.mat.uniforms, t = Math.tan(c.fov * Math.PI / 360), o = sunAt(c, L.sun, this.on); u.d!.value = main.depthTexture; u.t!.value = main.texture; u.uNear!.value = L.near; u.hasNear!.value = L.near ? 1 : 0; (u.nearM!.value as THREE.Matrix4).copy(L.nearM); (u.cw!.value as THREE.Matrix4).copy(c.matrixWorld); (u.lens!.value as THREE.Vector4).set(c.near, c.far, t * c.aspect, t); (u.eye!.value as THREE.Vector3).setFromMatrixPosition(c.matrixWorld); (u.col!.value as THREE.Color).copy(L.color); (u.sky!.value as THREE.Color).copy(L.sky); (u.sunP!.value as THREE.Vector3).set(o.x, o.y, L.under ? 0 : o.k); u.air!.value = L.air; u.under!.value = L.under; u.aspect!.value = c.aspect; beamU.uHold.value = L.hold; pass(this.mat, this.a!); this.soft.uniforms.a!.value = this.a!.texture; pass(this.soft, this.b!);
  }
}
