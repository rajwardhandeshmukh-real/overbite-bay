// Sun rays. The sun comes through holes in the cloud and between leaves, and the damp air over the bay shows where. Drawn in a small picture, softened, and laid over the big one.
// Three kinds, added up: long shafts across the island, light that streams past things from the sun itself, and fine blades of light in the air round whatever you hold. The same blades fall on the thing in your hands, so it lights up in stripes as you turn it.
import * as THREE from 'three';
import { U } from './mat.ts';
/** By quality: one pixel here covers this many of the real picture, and how many places along each line of sight are looked at. */
export const RAY = [{ part: 6, steps: 7 }, { part: 4, steps: 11 }, { part: 4, steps: 15 }] as const;
/** Holes that light falls through. `m`: turns of the pattern per metre. `lo`, `hi`: where shade ends and full light begins. `run`: how much the pattern is drawn out along one side. */
export interface Holes { m: number; lo: number; hi: number; run: number; seed: number; drift: number }
export const GAPS: Holes = { m: .034, lo: .455, hi: .59, run: 1, seed: .37, drift: .0045 }, BLADES: Holes = { m: 1.12, lo: .45, hi: .6, run: .34, seed: .71, drift: .011 };
type V3 = { x: number; y: number; z: number };
/** Two directions across the light, at right angles to it and to each other. */
export function across(s: V3, x = new THREE.Vector3(), y = new THREE.Vector3()) { x.set(s.z, 0, -s.x); if (x.lengthSq() < 1e-6) x.set(1, 0, 0); x.normalize(); y.set(s.x, s.y, s.z).cross(x).normalize(); return { x, y }; }
/** How much light falls through at a place `a`, `b` metres across it: the same sum as in the shader. */
export function through(W: Uint8Array, H: Holes, a: number, b: number, t: number): number { const S = Math.sqrt(W.length / 4), at = (u: number, v: number) => { u = (u - Math.floor(u)) * S - .5; v = (v - Math.floor(v)) * S - .5; const x = Math.floor(u), y = Math.floor(v), f = u - x, g = v - y, q = (i: number, j: number) => W[(((j + S) % S) * S + (i + S) % S) * 4 + 3]! / 255; return (q(x, y) * (1 - f) + q(x + 1, y) * f) * (1 - g) + (q(x, y + 1) * (1 - f) + q(x + 1, y + 1) * f) * g; }, u = a * H.m + t * H.drift, v = b * H.m * H.run + t * H.drift * .5, n = at(u, v) * .64 + at(u * 2.9 + H.seed, v * 2.9 + H.seed) * .36, k = Math.min(1, Math.max(0, (n - H.lo) / (H.hi - H.lo))); return k * k * (3 - 2 * k); }
const n = (x: number) => x.toFixed(5), holes = (name: string, H: Holes) => `float ${name}(vec3 p){ vec2 q=vec2(dot(p,uBeamX),dot(p,uBeamY)*${n(H.run)})*${n(H.m)}+uTime*vec2(${n(H.drift)},${n(H.drift * .5)}); float a=textureLod(uWater,q,0.).a*.64+textureLod(uWater,q*2.9+${n(H.seed)},0.).a*.36; return smoothstep(${n(H.lo)},${n(H.hi)},a); }`;
/** Shared by the rays and by everything they fall on. `uHold`: 1 while a rod or a weapon is in your hands, 0 for a fish. */
export const beamU = { uBeamX: { value: new THREE.Vector3(1, 0, 0) }, uBeamY: { value: new THREE.Vector3(0, 0, 1) }, uHold: { value: 0 } };
const GLSL_HOLES = `uniform vec3 uBeamX,uBeamY; ${holes('gaps', GAPS)} ${holes('blades', BLADES)}`;
/** How much of the light belongs to what you hold. Nothing for a fish, for empty hands and through a scope; little while you aim, so that you can see. */
export const emphasis = (s: { item: number; carry: boolean; aim: boolean; hidden: boolean; away: boolean }): number => s.item < 0 || s.carry || s.hidden || s.away ? 0 : s.aim ? .35 : 1;
/** Let the beams fall on a lit shader, for things in your hands. Call after `air`. `declared`: it already knows the water picture. */
export function striped(s: { fragmentShader: string; uniforms: Record<string, THREE.IUniform> }, declared = false): void {
  Object.assign(s.uniforms, beamU, { uWater: U.uWater, uTime: U.uTime }); s.fragmentShader = s.fragmentShader.replace('void main() {', `${declared ? '' : 'uniform sampler2D uWater;'} uniform float uHold; ${GLSL_HOLES}
/* in a beam it is brighter than plain sun, between two it is nearly shade */ float beams( vec3 p ) { return mix( 1., .4 + 1.35 * blades( p ) * ( .45 + .55 * gaps( p ) ), uHold ); }\nvoid main() {`).replace(/\? cascade\(/g, '? beams( vWP ) * cascade(');
}
/** Where the sun stands in the picture (0 to 1 both ways), and how much of its light streams into it: all when it is in view, less and less beyond the edge, none behind you. */
export function sunAt(c: THREE.PerspectiveCamera, sun: V3, o = { x: 0, y: 0, k: 0 }) { const e = c.matrixWorld.elements, x = sun.x * e[0]! + sun.y * e[1]! + sun.z * e[2]!, y = sun.x * e[4]! + sun.y * e[5]! + sun.z * e[6]!, z = -(sun.x * e[8]! + sun.y * e[9]! + sun.z * e[10]!), t = Math.tan(c.fov * Math.PI / 360), d = Math.max(.05, z); o.x = .5 + x / d / t / c.aspect * .5; o.y = .5 + y / d / t * .5; const out = Math.max(0, Math.abs(o.x - .5) - .5, Math.abs(o.y - .5) - .5), a = Math.max(0, 1 - out / .85), b = Math.min(1, Math.max(0, (z - .08) / .3)); o.k = a * a * (3 - 2 * a) * b; return o; }
/** What the light is like in this frame. `near`: the sharp shadows round you, and where they lie. `air`: how strongly it shows. `sky`: the colour of the light from the sun's own place. */
export interface Light { near: THREE.Texture | null; nearM: THREE.Matrix4; sun: THREE.Vector3; color: THREE.Color; sky: THREE.Color; air: number; hold: number; under: number }
const VS = 'varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
export class Rays {
  a: THREE.WebGLRenderTarget | null = null; b: THREE.WebGLRenderTarget | null = null; mat: THREE.ShaderMaterial; soft: THREE.ShaderMaterial; private on = { x: 0, y: 0, k: 0 };
  constructor() {
    const mk = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false });
    this.mat = mk(`varying vec2 v; precision highp sampler2DShadow; uniform sampler2D d,t,uWater; uniform sampler2DShadow uNear,uFar; uniform mat4 nearM,uFarM,cw; uniform vec4 lens; uniform vec3 eye,uSun,col,sky,sunP; uniform float uTime,uFarK,air,uHold,under,aspect,hasNear; ${GLSL_HOLES}
float lin(float z){ return lens.x*lens.y/(lens.y-z*(lens.y-lens.x)); }
/* does the sun reach this place? The sharp shadows near you, the painted ones beyond them */
float lit(vec3 p){ if(hasNear>.5){ vec4 q=nearM*vec4(p,1.); if(q.x>.02&&q.y>.02&&q.x<.98&&q.y<.98&&q.z<1.) return texture(uNear,q.xyz); } vec3 q=(uFarM*vec4(p,1.)).xyz; if(uFarK<.5||q.x<.01||q.y<.01||q.x>.99||q.y>.99||q.z>1.) return 1.; return texture(uFar,q); }
/* under water the waves gather the light in moving columns */ float column(vec3 p){ vec2 q=vec2(dot(p,uBeamX),dot(p,uBeamY))*.13; float t=uTime*.03; return pow(min(textureLod(uWater,q+t,0.).b,textureLod(uWater,q*1.21-t*.8+.4,0.).b)*2.6,1.4); }
void main(){ float raw=textureLod(d,v,0.).r; bool mine=raw<.05; float z=lin(mine?raw*20.:raw); vec3 r=vec3((v*2.-1.)*lens.zw,-1.); float l=length(r); vec3 rd=mat3(cw)*(r/l); float L=min(z*l,under>.5?18.:46.);
 float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), c=dot(rd,uSun), ph=.2+.45*pow(max(c*.5+.5,0.),3.)+1.5*pow(max(c,0.),10.), s=0., f=0.;
 for(int i=0;i<STEPS;i++){ float u=(float(i)+j)/float(STEPS), k=L*u*u; vec3 p=eye+rd*k; if(under>.5) s+=column(p)*exp(min(p.y,0.)*.12-k*.09)*u; else s+=lit(p)*gaps(p)*exp(-max(p.y,0.)*.055)*u; } s*=2.*L/float(STEPS);
 if(uHold>.01){ float M=min(L,2.6), here=lit(eye+rd*min(L,.6)); for(int i=0;i<6;i++){ float k=.16+(M-.16)*(float(i)+j)/6.; if(k<L) f+=blades(eye+rd*k)*smoothstep(2.6,.5,k); } f*=here*max(M-.16,0.)/6.*(.35+.65*gaps(eye)); }
 float g=0.; if(sunP.z>.002){ vec2 q=v, e=(sunP.xy-v)*.96/12.; float w=1., W=0.; q+=e*j; for(int i=0;i<12;i++){ vec2 h=clamp(q,.002,.998); if(textureLod(d,h,0.).r>=.99999){ vec3 k=textureLod(t,h,0.).rgb; g+=smoothstep(.25,1.6,max(k.r,max(k.g,k.b)))*w; } W+=w; w*=.93; q+=e; } vec2 o=(sunP.xy-v)*vec2(aspect,1.); g*=exp(-dot(o,o)*2.2)*sunP.z/W; }
 gl_FragColor=vec4(col*(s*air*ph*.02+f*uHold*(.16+ph*.2))+sky*g*air,1.); }`,
      { d: { value: null }, t: { value: null }, uWater: U.uWater, uNear: { value: null }, hasNear: { value: 0 }, nearM: { value: new THREE.Matrix4() }, uFar: U.uFar, uFarM: U.uFarM, uFarK: U.uFarK, cw: { value: new THREE.Matrix4() }, lens: { value: new THREE.Vector4() }, eye: { value: new THREE.Vector3() }, uSun: U.uSun, col: { value: new THREE.Color() }, sky: { value: new THREE.Color() }, sunP: { value: new THREE.Vector3() }, uTime: U.uTime, air: { value: 1 }, under: { value: 0 }, aspect: { value: 1 }, ...beamU }, { STEPS: RAY[2]!.steps });
    this.soft = mk(`varying vec2 v; uniform sampler2D a,d; uniform vec2 px; uniform vec2 lens; float lin(float z){ return lens.x*lens.y/(lens.y-z*(lens.y-lens.x)); } float far(vec2 u){ float r=textureLod(d,u,0.).r; return r<.05?lin(r*20.)*.25:lin(r); }
void main(){ /* sixteen neighbours, which is one whole tile of the grain, and none from the other side of an edge */ float z=far(v), W=1e-4; vec3 s=vec3(0.); for(int y=0;y<4;y++) for(int x=0;x<4;x++){ vec2 u=v+(vec2(float(x),float(y))-1.5)*px; float q=far(u), w=1./(1.+pow(abs(q-z)/(z*.12+.03),2.)); s+=texture2D(a,u).rgb*w; W+=w; } gl_FragColor=vec4(s/W,1.); }`, { a: { value: null }, d: { value: null }, px: { value: new THREE.Vector2() }, lens: { value: new THREE.Vector2() } });
  }
  size(w: number, h: number, q: number) { this.a?.dispose(); this.b?.dispose(); const k = RAY[q]!, mk = () => new THREE.WebGLRenderTarget(Math.ceil(w / k.part), Math.ceil(h / k.part), { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); this.a = mk(); this.b = mk(); if (this.mat.defines!.STEPS !== k.steps) { this.mat.defines!.STEPS = k.steps; this.mat.needsUpdate = true; } }
  /** `pass` draws one of the materials over the whole of a picture. `main` is the finished scene, with its depth. */
  draw(pass: (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget) => void, main: THREE.WebGLRenderTarget, c: THREE.PerspectiveCamera, L: Light) {
    const u = this.mat.uniforms, t = Math.tan(c.fov * Math.PI / 360), o = sunAt(c, L.sun, this.on); u.d!.value = main.depthTexture; u.t!.value = main.texture; u.uNear!.value = L.near; u.hasNear!.value = L.near ? 1 : 0; (u.nearM!.value as THREE.Matrix4).copy(L.nearM); (u.cw!.value as THREE.Matrix4).copy(c.matrixWorld); (u.lens!.value as THREE.Vector4).set(c.near, c.far, t * c.aspect, t); (u.eye!.value as THREE.Vector3).setFromMatrixPosition(c.matrixWorld); (u.col!.value as THREE.Color).copy(L.color); (u.sky!.value as THREE.Color).copy(L.sky); (u.sunP!.value as THREE.Vector3).set(o.x, o.y, L.under ? 0 : o.k); u.air!.value = L.air; u.under!.value = L.under; u.aspect!.value = c.aspect; beamU.uHold.value = L.hold; pass(this.mat, this.a!);
    const s = this.soft.uniforms; s.a!.value = this.a!.texture; s.d!.value = main.depthTexture; (s.px!.value as THREE.Vector2).set(1 / this.a!.width, 1 / this.a!.height); (s.lens!.value as THREE.Vector2).set(c.near, c.far); pass(this.soft, this.b!);
  }
}
