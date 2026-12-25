// Light from the real surroundings, for what you hold. A small round picture of the island is taken from where your eyes are, one side of it in each frame, and metal looks into that picture:
// sand and sea from below, the hut on one side, trees on the other, sky and cloud from above. Everything else in the game keeps a still picture of its island (stage.ts).
import * as THREE from 'three';
import { CELL, groundAt, HALF, layers, N, type Level } from '../../shared/terrain.ts';
import { chipOnly, rgb, type RGB } from './geo.ts';
import { soil } from './land.ts';
import { GLSL_GLOW, GLSL_HAZE, U } from './mat.ts';
import { GLSL_H, seaU } from './sea.ts';
import { SKY_GLSL, skyU } from './sky.ts';
/** By quality: how many pixels along one side, and how many frames between two sides. */
export const SIDES = [{ n: 64, every: 2 }, { n: 128, every: 1 }, { n: 256, every: 1 }] as const;
/** The most triangles the small copy of an island may have. */
export const PROBE_TRIS = 9000;
/** Its smaller copies, which rough metal looks into, are made for all six sides at once and cost more than drawing a side. So they are made after every third side, not after each. */
const COPIES = 3;
/** What built things are made of, by the number the physics uses: cloth, wood, stone, iron. */
const STUFF: Record<number, RGB> = { 0: rgb('#cdbb92'), 1: rgb('#b9a68c'), 2: rgb('#8a6a48'), 3: rgb('#8d8a84'), 5: rgb('#7c6256') };
type V3 = { x: number; y: number; z: number };

/** A small copy of an island: ground, trunks and crowns, rocks, buildings as plain blocks, lamps and lava. One mesh. A corner without a direction shines by itself. `root` is the real thing, to take the colours from. */
export function around(L: Level, root?: THREE.Object3D, lights: { x: number; y: number; z: number; c: readonly number[] }[] = []): THREE.BufferGeometry {
  const P: number[] = [], Q: number[] = [], C: number[] = [], I: number[] = [], put = (x: number, y: number, z: number, n: readonly number[], c: RGB) => { P.push(x, y, z); Q.push(n[0]!, n[1]!, n[2]!); C.push(Math.min(1, c[0]), Math.min(1, c[1]), Math.min(1, c[2])); return P.length / 3 - 1; };
  // the ground, every second point of it, and only where it stands out of the water
  const S = 2, W = N / S + 1, at = new Int32Array(W * W).fill(-1), H = (i: number, j: number) => L.h[Math.min(N, Math.max(0, j)) * (N + 1) + Math.min(N, Math.max(0, i))]!, corner = (i: number, j: number) => { const k = j * W + i; if (at[k]! >= 0) return at[k]!; const a = i * S, b = j * S, x = a * CELL - HALF, z = b * CELL - HALF, nx = H(a - 1, b) - H(a + 1, b), nz = H(a, b - 1) - H(a, b + 1), l = Math.hypot(nx, 2 * CELL, nz); return at[k] = put(x, H(a, b), z, [nx / l, 2 * CELL / l, nz / l], soil(L.isle, layers(L, x, z, H(a, b)))); };
  for (let j = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) { const h = [H(i * S, j * S), H(i * S + S, j * S), H(i * S, j * S + S), H(i * S + S, j * S + S)]; if (Math.max(...h) < -.3) continue; const [a, b, c, d] = [corner(i, j), corner(i + 1, j), corner(i, j + 1), corner(i + 1, j + 1)]; if (Math.max(h[0]!, h[1]!, h[2]!) > -.3) I.push(a, c, b); if (Math.max(h[1]!, h[2]!, h[3]!) > -.3) I.push(b, c, d); }
  const ground = I.length / 3;
  /** A ring of corners, `n` round, standing upright. */
  const tube = (x: number, z: number, y0: number, y1: number, r0: number, r1: number, n: number, c0: RGB, c1: RGB, dx = 0, dz = 0) => { const s = P.length / 3, sl = (r0 - r1) / Math.max(.01, y1 - y0), l = Math.hypot(1, sl); for (let k = 0; k <= n; k++) { const a = k / n * 6.28319, c = Math.cos(a), q = Math.sin(a), m = [c / l, sl / l, q / l]; put(x + c * r0, y0, z + q * r0, m, c0); put(x + dx + c * r1, y1, z + dz + q * r1, m, c1); } for (let k = 0; k < n; k++) { const a = s + k * 2; I.push(a, a + 1, a + 2); if (r1 > .001) I.push(a + 1, a + 3, a + 2); } };
  const lid = (x: number, y: number, z: number, r: number, n: number, c: RGB, up = 1, shines = false) => { const m = shines ? [0, 0, 0] : [0, up, 0], s = put(x, y, z, m, c); for (let k = 0; k <= n; k++) put(x + Math.cos(k / n * 6.28319) * r, y, z + Math.sin(k / n * 6.28319) * r, m, c); for (let k = 0; k < n; k++) I.push(s, ...(up > 0 ? [s + k + 2, s + k + 1] : [s + k + 1, s + k + 2])); };
  const [bark, frond, frond2, fir, fir2, leaf, leaf2, burnt] = ['#8a7258', '#4f8a2e', '#9db848', '#2c4d2e', '#6a8a3a', '#a8642e', '#dd9a3e', '#4c4048'].map(rgb) as [RGB, RGB, RGB, RGB, RGB, RGB, RGB, RGB];
  for (const t of L.trees) {
    const c = Math.cos(t.yaw), q = Math.sin(t.yaw), k = t.s;
    if (t.t === 0) { const X = t.x + (.7 * c + .05 * q) * k, Z = t.z + (.05 * c - .7 * q) * k, Y = t.y + 4.85 * k; tube(t.x, t.z, t.y - .3, Y, .24 * k, .13 * k, 3, bark, bark, X - t.x, Z - t.z); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28319 + t.yaw, u = Math.cos(a), w = Math.sin(a), r = 2.2 * k, s = put(X, Y + .1 * k, Z, [0, 1, 0], frond); put(X + u * r * .6 - w * .55 * k, Y + .3 * k, Z + w * r * .6 + u * .55 * k, [0, 1, 0], frond2); put(X + u * r * .6 + w * .55 * k, Y + .3 * k, Z + w * r * .6 - u * .55 * k, [0, 1, 0], frond2); put(X + u * r, Y - .75 * k, Z + w * r, [u * .5, .86, w * .5], frond); I.push(s, s + 1, s + 2, s + 1, s + 3, s + 2); } }
    else if (t.t === 1) { tube(t.x, t.z, t.y - .3, t.y + 2 * k, .25 * k, .22 * k, 3, bark, bark); tube(t.x, t.z, t.y + 1.5 * k, t.y + 5 * k, 1.75 * k, .35 * k, 6, fir, fir2); tube(t.x, t.z, t.y + 4 * k, t.y + 7.3 * k, 1.05 * k, 0, 5, fir, fir2); }
    else if (t.t === 2) { tube(t.x, t.z, t.y - .3, t.y + 3 * k, .27 * k, .16 * k, 3, bark, bark); tube(t.x, t.z, t.y + 2.7 * k, t.y + 4.1 * k, 1.1 * k, 2 * k, 6, leaf, leaf2); tube(t.x, t.z, t.y + 4.1 * k, t.y + 5.7 * k, 2 * k, .5 * k, 6, leaf2, leaf2); lid(t.x, t.y + 5.7 * k, t.z, .5 * k, 6, leaf2); }
    else { tube(t.x, t.z, t.y - .3, t.y + 1.4 * k, .22 * k, .14 * k, 4, burnt, burnt, .3 * c * k, -.3 * q * k); tube(t.x + .3 * c * k, t.z - .3 * q * k, t.y + 1.4 * k, t.y + 3.3 * k, .14 * k, .03 * k, 4, burnt, burnt, .6 * c * k, -.6 * q * k); }
  }
  const [r0, r1] = [['#b49a7c', '#e3cda6'], ['#77736f', '#a8a39a'], ['#3d3742', '#675d6b']][L.isle]!.map(rgb) as [RGB, RGB]; for (const t of L.rocks) if (t.s > .45 && t.y + .45 * t.s > -.1) { tube(t.x, t.z, t.y - .4 * t.s, t.y + .45 * t.s, 1.05 * t.s, .75 * t.s, 5, r0, r1); lid(t.x, t.y + .45 * t.s, t.z, .75 * t.s, 5, r1); }
  // everything built, as the plain blocks you bump into. The islanders come after the buildings in that list, and the trees and rocks after them.
  const built = L.solids.slice(0, Math.max(0, L.solids.findIndex(p => p.who !== undefined))).filter(p => Math.max(p.hx, p.hz) * p.hy > .035 && p.y + p.hy > 0), sum = built.map(() => [0, 0, 0, 0]); if (root) sample(root, built, sum);
  built.forEach((p, i) => { const s = sum[i]!, c: RGB = s[3]! > 2 ? [s[0]! / s[3]!, s[1]! / s[3]!, s[2]! / s[3]!] : STUFF[p.mat] ?? STUFF[3]!; if (p.k === 'cyl') { tube(p.x, p.z, p.y - p.hy, p.y + p.hy, p.hx, p.hx, 5, c, c); if (p.hx > .12) lid(p.x, p.y + p.hy, p.z, p.hx, 5, c); return; } const u = Math.cos(p.yaw), w = Math.sin(p.yaw), pt = (x: number, y: number, z: number, n: number[]) => put(p.x + x * p.hx * u + z * p.hz * w, p.y + y * p.hy, p.z - x * p.hx * w + z * p.hz * u, [n[0]! * u + n[2]! * w, n[1]!, -n[0]! * w + n[2]! * u], c), face = (n: number[], a: number[], b: number[]) => { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => pt(n[0]! + a[0]! * s! + b[0]! * t!, n[1]! + a[1]! * s! + b[1]! * t!, n[2]! + a[2]! * s! + b[2]! * t!, n)); I.push(q[0]!, q[1]!, q[2]!, q[0]!, q[2]!, q[3]!); }; face([0, 1, 0], [0, 0, 1], [1, 0, 0]); if (p.y - p.hy > Math.max(-.2, groundAt(L, p.x, p.z) + .5)) face([0, -1, 0], [1, 0, 0], [0, 0, 1]); if (p.hz > .06) { face([1, 0, 0], [0, 1, 0], [0, 0, 1]); face([-1, 0, 0], [0, 0, 1], [0, 1, 0]); } if (p.hx > .06) { face([0, 0, 1], [1, 0, 0], [0, 1, 0]); face([0, 0, -1], [0, 1, 0], [1, 0, 0]); } });
  for (const l of L.lava) lid(l.x, l.y + .02, l.z, l.r, 10, [1, .24, .04], 1, true);
  for (const l of lights) { const m = Math.max(...l.c, .01), c: RGB = [l.c[0]! / m, l.c[1]! / m, l.c[2]! / m], s = P.length / 3; for (const [x, y, z] of [[.16, 0, 0], [-.16, 0, 0], [0, .2, 0], [0, -.2, 0], [0, 0, .16], [0, 0, -.16]]) put(l.x + x!, l.y + y!, l.z + z!, [0, 0, 0], c); for (const [a, b, d] of [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]]) I.push(s + a!, s + b!, s + d!); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.userData.ground = ground; return g;
}
/** Add up the colours of the real thing inside each block: every seventh corner is plenty. */
function sample(root: THREE.Object3D, built: { x: number; y: number; z: number; hx: number; hy: number; hz: number; yaw: number }[], sum: number[][]) {
  const cell = new Map<number, number[]>(), key = (x: number, z: number) => Math.floor((x + 100) / 4) * 64 + Math.floor((z + 100) / 4), v = new THREE.Vector3(); built.forEach((p, i) => { const R = Math.hypot(p.hx, p.hz) + .2; for (let x = Math.floor((p.x - R) / 4); x <= Math.floor((p.x + R) / 4); x++) for (let z = Math.floor((p.z - R) / 4); z <= Math.floor((p.z + R) / 4); z++) { const k = key(x * 4, z * 4), l = cell.get(k); if (l) l.push(i); else cell.set(k, [i]); } });
  root.updateMatrixWorld(true); root.traverse(o => { const m = o as THREE.Mesh, a = m.isMesh ? m.geometry.getAttribute('position') : null, c = a && m.geometry.getAttribute('color'); if (!a || !c || !(a as THREE.BufferAttribute).array || a.count < 30) return; for (let i = 0; i < a.count; i += 7) { v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); for (const k of cell.get(key(v.x, v.z)) ?? []) { const p = built[k]!, dx = v.x - p.x, dz = v.z - p.z, u = Math.cos(p.yaw), w = Math.sin(p.yaw); if (Math.abs(v.y - p.y) < p.hy + .12 && Math.abs(u * dx - w * dz) < p.hx + .12 && Math.abs(w * dx + u * dz) < p.hz + .12) { const s = sum[k]!; s[0]! += Math.min(1, c.getX(i)); s[1]! += Math.min(1, c.getY(i)); s[2]! += Math.min(1, c.getZ(i)); s[3]!++; } } } });
}

/** Sky, cloud and sea in all directions, seen from `cameraPosition`. */
const backdrop = () => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { ...skyU, ...seaU, uWater: U.uWater, uTime: U.uTime, uH: U.uH, uSunC: U.uSunC, uSun: U.uSun, uHaze: U.uHaze, uMist: U.uMist },
  vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
  fragmentShader: `varying vec3 vD; uniform sampler2D uWater,uH; uniform float uTime,fogN,fogF; uniform vec3 cShal,cDeep,fogC,uSunC; ${SKY_GLSL} ${GLSL_HAZE} ${GLSL_H}
vec3 over(vec3 d){ vec3 c=skyBase(d); if(sNight>.5&&d.y>0.){ float au=texture2D(uWater,vec2(d.x*.5+uTime*.002,d.z*.18)).a; c+=vec3(.12,.5,.42)*pow(au,4.)*smoothstep(.15,.5,d.y)*smoothstep(.95,.5,d.y)*.9; } /* the northern lights, as in sky.ts */ vec4 k=clouds(d,uTime); return veil(c,k,dot(d,sSun)); }
void main(){ vec3 d=normalize(vD); if(d.y>=0.){ gl_FragColor=vec4(over(d),1.); return; } float e=max(cameraPosition.y,.4), t=min(e/max(-d.y,1e-3),900.); vec3 p=cameraPosition+d*t; p.y=0.;
 vec2 r=(texture2D(uWater,p.xz*.09+uTime*.015).xy*2.-1.)*.12; vec3 n=normalize(vec3(r.x,1.,r.y)), R=reflect(d,n); R.y=abs(R.y)+.02; R=normalize(R); float dep=max(-groundH(p.xz),0.), F=.03+.97*pow(1.-clamp(-dot(d,n),0.,1.),5.); vec3 b=mix(cShal,cDeep,1.-exp(-dep*.2)); b*=.55+.45*max(sSun.y,.25)*length(uSunC)*.2;
 vec3 c=mix(b,over(R),F*.88); c+=uSunC*pow(max(dot(R,sSun),0.),60.)*.3; float a=hazeA(p,fogN,fogF); gl_FragColor=vec4(mix(c,fogC+hazeC(p)*.6,a),1.); }` });
/** The small island in it, lit at its corners only: sun with its real shadows, sky, and every lamp nearby. */
const island = () => new THREE.ShaderMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false, uniforms: { ...skyU, ...seaU, ...U, uEnv: { value: .7 } },
  vertexShader: `varying vec3 vC,vWP; uniform vec3 uSun,uSunC,sZen,sHor,sUnder; uniform float uEnv,uFarK; uniform highp sampler2DShadow uFar; uniform mat4 uFarM; ${GLSL_GLOW}
void main(){ vWP=position; vec3 n=normal; if(dot(n,n)<.25) vC=color*5.; else { vec3 q=(uFarM*vec4(position+n*.25+uSun*.3,1.)).xyz; float s=uFarK<.5||q.x<.01||q.y<.01||q.x>.99||q.y>.99?1.:texture(uFar,vec3(q.xy,q.z-.0006)); vec3 sky=mix(sUnder*.7,mix(sHor,sZen,.45),n.y*.5+.5); vC=color*(uSunC*max(dot(n,uSun),0.)*s*.3183+sky*uEnv+glowAt(position,n)); } gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
  fragmentShader: `varying vec3 vC,vWP; uniform vec3 fogC; uniform float fogN,fogF; ${GLSL_HAZE} void main(){ if(vWP.y<-.04) discard; gl_FragColor=vec4(mix(vC,fogC+hazeC(vWP),hazeA(vWP,fogN,fogF)),1.); }` });

/** What every held thing looks into. `uProbeN` is the number of pixels along a side, `uProbeK` how strongly it shows. */
export const probeU = { uProbe: { value: null as THREE.Texture | null }, uProbeN: { value: 128 }, uProbeK: { value: 1 } };
/** Looking into the round picture. Its smaller copies are plain averages, so a rough surface takes five looks around the middle one: smooth from every side, for the price of a few reads on the few pixels that need it. */
export const GLSL_PROBE = `uniform samplerCube uProbe; uniform float uProbeN,uProbeK;
vec3 probeTaps( vec3 d, float w ) { vec3 a=normalize(cross(d,abs(d.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))), b=cross(d,a); float l=max(0.,log2(w*uProbeN*.6366)); a*=w*.62; b*=w*.62; return (textureLod(uProbe,d,l).rgb*2.+textureLod(uProbe,d+a+b*.4,l).rgb+textureLod(uProbe,d-a-b*.4,l).rgb+textureLod(uProbe,d+b-a*.4,l).rgb+textureLod(uProbe,d-b+a*.4,l).rgb)*.16667; }
/* somebody stands right in front of the thing: you. Head, neck and shoulders are a dark shape in every surface that looks back at you, lit by what lies in front of you. The light spreads by w for each metre */
vec3 you( vec3 c, vec3 d, float w ) { vec3 h=cameraPosition-vec3(0.,.03,0.), o=vWP-h; float t=max(-dot(o,d),.05), s=w*t+.012, k=1.-smoothstep(-s,s,length((o+d*t)*vec3(1.,.8,1.))-.105);
 float u=max(-dot(o.xz,d.xz)/max(dot(d.xz,d.xz),1e-3),.05), y=o.y+d.y*u; s=w*u+.02; vec3 q=o+d*u; q.y=y-clamp(y,-1.7,-.36); float b=1.-smoothstep(-s,s,length(q)-.2); if(max(k,b)<.004) return c; vec3 l=textureLod(uProbe,-d,log2(uProbeN)-1.5).rgb; return mix(mix(c,l*vec3(.13,.17,.23),b),l*vec3(.30,.22,.17),k); }
/* worked steel mirrors in two ways at once: a wide sheen from the grain, and inside it a clearer picture from the flats between, which is what you see sliding along it as you turn. The rougher it is, the less there is of that */
vec3 probeAt( vec3 d, float rough ) { float a=rough*rough, k=.5*smoothstep(.56,.26,rough); vec3 c=probeTaps(d,.006+a*1.9); if(k>.01) c=mix(c,probeTaps(d,.006+a*.32),k); return you(c,d,.006+a*1.2)*uProbeK; }
vec3 probeSoft( vec3 d ) { return probeTaps(d,1.15)*uProbeK; }`;
/** Turn a lit shader from the still picture of the island to the live one. */
export function lookAround(s: { fragmentShader: string; uniforms: Record<string, THREE.IUniform> }): void {
  Object.assign(s.uniforms, probeU); const L = THREE.ShaderChunk.envmap_physical_pars_fragment.replace('textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD )', 'vec4( probeSoft( worldNormal ), 1.0 )').replace(/textureLod\( envMap, envMapRotation \* (\w+), roughnessToMip\( roughness \) \)/g, 'vec4( probeAt( $1, roughness ), 1.0 )');
  s.fragmentShader = s.fragmentShader.replace('#include <envmap_physical_pars_fragment>', `${GLSL_PROBE}\n${L}`);
}

export class Probe {
  private scene = new THREE.Scene(); private sky = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), backdrop()); private isle: THREE.Mesh | null = null; private mat = island(); private cube: THREE.WebGLCubeRenderTarget | null = null; private eye: THREE.CubeCamera | null = null; private at = 0; private turn = 0; private q = 2; /** Something in it is out of date on every side: call `fresh`. */ stale = true; readonly none = { calls: 0, tris: 0 }; private last = { calls: 0, tris: 0 };
  constructor() { this.sky.frustumCulled = false; this.sky.renderOrder = -1; this.scene.add(this.sky); }
  /** A new island. `root` and `lights` only lend their colours. */
  level(L: Level, root?: THREE.Object3D, lights: { x: number; y: number; z: number; c: readonly number[] }[] = [], env = .7) { this.isle?.geometry.dispose(); this.isle?.removeFromParent(); const g = around(L, root, lights); this.isle = new THREE.Mesh(g, this.mat); this.isle.frustumCulled = false; chipOnly(this.isle); this.scene.add(this.isle); this.mat.uniforms.uEnv!.value = env; this.stale = true; }
  quality(q: number) { this.q = q; const n = SIDES[q]!.n; if (this.cube?.width === n) return; this.cube?.dispose(); this.cube = new THREE.WebGLCubeRenderTarget(n, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); this.eye = new THREE.CubeCamera(.05, 400, this.cube); this.eye.coordinateSystem = THREE.WebGLCoordinateSystem; this.eye.updateCoordinateSystem(); probeU.uProbe.value = this.cube.texture; probeU.uProbeN.value = n; this.stale = true; }
  /** How much it costs in a frame, at most. */
  get cost() { return { calls: 2, tris: (this.isle ? this.isle.geometry.index!.count / 3 : 0) + this.sky.geometry.index!.count / 3 }; }
  /** What is inside it, for the still picture the rest of the island looks into. */
  get set(): THREE.Scene { return this.scene; }
  /** Draw the next side, if it is time. Says what that cost. */
  step(r: THREE.WebGLRenderer, p: V3): { calls: number; tris: number } { if (!this.cube || !this.isle || this.turn++ % SIDES[this.q]!.every) return this.none; this.side(r, p, this.at, this.at % COPIES === COPIES - 1); this.at = (this.at + 1) % 6; return Object.assign(this.last, this.cost); }
  /** All six at once: a new island, or a changed setting. */
  fresh(r: THREE.WebGLRenderer, p: V3): { calls: number; tris: number } { if (!this.cube || !r.render) return this.none; this.stale = false; for (let f = 0; f < 6; f++) this.side(r, p, f, f === 5); const c = this.cost; return Object.assign(this.last, { calls: c.calls * 6, tris: c.tris * 6 }); }
  private side(r: THREE.WebGLRenderer, p: V3, f: number, copies: boolean) { const E = this.eye!, T = this.cube!.texture, was = r.getRenderTarget(), ac = r.autoClear; E.position.set(p.x, p.y, p.z); E.updateMatrixWorld(true); r.autoClear = true; r.setRenderTarget(this.cube, f); /* only now: it is set up here for the first time, and must be told that there will be copies */ T.generateMipmaps = copies; r.render(this.scene, E.children[f] as THREE.Camera); T.generateMipmaps = true; r.setRenderTarget(was); r.autoClear = ac; }
  /** The graphics chip has forgotten everything. */
  lost() { this.cube = null; this.quality(this.q); }
}
