// The sea. Same three waves as the physics, plus ripples, depth colour, shoreline foam and sun glitter.
import * as THREE from 'three';
import { CALM, N } from '../../shared/terrain.ts';
import { BOAT, WATERLINE } from '../../shared/shapes.ts';
import { GLSL_GLOW, GLSL_HAZE, U } from './mat.ts';
import { SKY_GLSL, skyU } from './sky.ts';
export const seaU = { cShal: { value: new THREE.Color() }, cDeep: { value: new THREE.Color() }, fogC: { value: new THREE.Color() }, fogN: { value: 40 }, fogF: { value: 300 }, uC: { value: new THREE.Vector2() }, uMoor: { value: new THREE.Vector2(0, 999) }, uBoat: { value: new THREE.Vector4(0, 999, 0, 0) }, uRip: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, -99, 0)) } };
export const GLSL_H = `float groundH(vec2 p){ vec2 u=(p+80.)/160.*${(N / (N + 1)).toFixed(6)}+${(.5 / (N + 1)).toFixed(6)}; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) return -9.; return texture2D(uH,u).r; }`;
/** How much the waves shrink near the moored dinghy, as in waveAt(). Needs the uMoor uniform. */
export const GLSL_CALM = (p: string) => `mix(${CALM[0]},1.,smoothstep(${CALM[1].toFixed(1)},${CALM[2].toFixed(1)},distance(${p},uMoor)))`;
/** The sea lies round you like a cake. `from`: where each slice begins in the list of triangles, which goes round twice, so that any slices side by side are one piece of it. `edge`: the outline of each slice, seen from above. */
export interface Fan { from: number[]; edge: [number, number][][] }
const SLICES = 36, /** The highest wave. */ SWELL = 1.4;
function slices(p: number[], ix: number[]): Fan & { ix: number[] } {
  const S: number[][] = Array.from({ length: SLICES }, () => []); for (let i = 0; i < ix.length; i += 3) { const t = [ix[i]!, ix[i + 1]!, ix[i + 2]!], x = t.reduce((a, k) => a + p[k * 3]!, 0), z = t.reduce((a, k) => a + p[k * 3 + 2]!, 0); S[Math.floor((Math.atan2(z, x) / Math.PI / 2 + 1) * SLICES) % SLICES]!.push(...t); }
  const from = [0], all: number[] = []; for (let k = 0; k < SLICES * 2; k++) { for (const i of S[k % SLICES]!) all.push(i); from.push(all.length); }
  /* the outline: the corners a string round all of them would touch */ const edge = S.map(l => { const q = [...new Set(l)].map(i => [p[i * 3]!, p[i * 3 + 2]!] as [number, number]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (q: [number, number][]) => { const h: [number, number][] = []; for (const c of q) { while (h.length > 1) { const a = h[h.length - 2]!, b = h[h.length - 1]!; if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) break; h.pop(); } h.push(c); } h.pop(); return h; }; return [...half(q), ...half(q.reverse())]; }); return { ix: all, from, edge };
}
/** Only the slices of sea that can be in the picture are drawn: from the first one you see to the last. Call it when the camera is in place. `x`, `z`: the middle of the sea. */
export function aimSea(o: THREE.Mesh, F: THREE.Frustum, x: number, z: number): void {
  const { from, edge } = o.userData.fan as Fan, seen = edge.map(e => F.planes.every(({ normal: n, constant: d }) => { let m = -Infinity; for (const [a, b] of e) m = Math.max(m, n.x * (a + x) + n.z * (b + z)); return m + Math.abs(n.y) * SWELL + d >= 0; }));
  /* the longest gap is what is left out */ let gap = 0, end = 0, run = 0; for (let i = 0; i < SLICES * 2; i++) { run = seen[i % SLICES] ? 0 : run + 1; if (run > gap && run <= SLICES) { gap = run; end = (i + 1) % SLICES; } } o.visible = gap < SLICES; if (o.visible) o.geometry.setDrawRange(from[end]!, from[end + SLICES - gap]! - from[end]!);
}
export function makeSea(seg: number): THREE.Mesh {
  const g = new THREE.BufferGeometry(), n = seg, p: number[] = [], ix: number[] = [], f = (s: number) => Math.sign(s) * (Math.abs(s) * 58 + Math.pow(Math.abs(s), 6) * 1100); for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) p.push(f(i / n * 2 - 1), 0, f(j / n * 2 - 1)); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; ix.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const fan = slices(p, ix); g.setIndex(fan.ix);
  const m = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: true, uniforms: { ...seaU, ...skyU, uTime: U.uTime, uTick: U.uTick, uAmp: U.uAmp, uWater: U.uWater, uH: U.uH, uSunC: U.uSunC, uGlow: U.uGlow, uGlowC: U.uGlowC, uDetail: U.uDetail, uSun: U.uSun, uHaze: U.uHaze, uMist: U.uMist },
    vertexShader: `uniform vec2 uC,uMoor; uniform float uTick,uAmp; uniform sampler2D uH; varying vec3 vP; varying vec3 vN; varying float vA; ${GLSL_H}
void main(){ vec3 p=position; p.xz+=uC; float gr=groundH(p.xz); float a=uAmp*clamp(-gr/3.2,.12,1.)*${GLSL_CALM('p.xz')}; float x=p.x,z=p.z,t=uTick; float A=.11*x+.07*z+t*.9,B=-.16*x+.19*z+t*1.25,C=.31*x+.27*z+t*1.9; p.y=a*(.5*sin(A)+.3*sin(B)+.2*sin(C)); float dx=a*(.055*cos(A)-.048*cos(B)+.062*cos(C)), dz=a*(.035*cos(A)+.057*cos(B)+.054*cos(C)); vN=normalize(vec3(-dx,1.,-dz)); vA=a>0.?p.y/a:0.; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `varying vec3 vP; varying vec3 vN; varying float vA; uniform sampler2D uWater,uH; uniform float uTime,uTick,uAmp,fogN,fogF,uDetail; uniform vec3 cShal,cDeep,fogC,uSunC; uniform vec4 uRip[10],uBoat; ${SKY_GLSL} ${GLSL_GLOW} ${GLSL_HAZE} ${GLSL_H}
// no sea inside the dinghy: the same outline as boatHalf() in shapes.ts
float inHull(vec2 p){ vec2 d=p-uBoat.xy; float c=cos(uBoat.z),s=sin(uBoat.z); vec2 l=vec2(c*d.x-s*d.y,s*d.x+c*d.y); if(l.y<${BOAT.z0.toFixed(2)}||l.y>${BOAT.z1.toFixed(2)}) return 0.; float u=clamp((l.y+.3)/3.1,0.,1.), a=clamp((-.3-l.y)/1.95,0.,1.); return step(abs(l.x),1.18*pow(max(0.,1.-pow(u,2.3)),.72)*(1.-.16*a*a)*${WATERLINE}); }
void main(){ if(inHull(vP.xz)>.5) discard; vec3 V=cameraPosition-vP; float dist=length(V); V/=dist; float t=uTime;
vec2 q=vP.xz; vec3 a=texture2D(uWater,q*.11+vec2(t*.021,t*.013)).rgb,b=texture2D(uWater,q*.071-vec2(t*.016,-t*.019)+.37).rgb,c=texture2D(uWater,q*.31+vec2(-t*.05,t*.034)).rgb; float far=1./(1.+dist*.014); vec2 r=((a.xy+b.xy-1.)*1.25+(c.xy*2.-1.)*.5*uDetail)*(.16+.34*uAmp)*mix(.3,1.,far);
for(int i=0;i<10;i++){ float age=t-uRip[i].z; if(age<2.4){ vec2 d=q-uRip[i].xy; float l=length(d), w=l-age*2.6; r+=d/max(l,.05)*sin(w*9.)*exp(-w*w*6.)*(1.-age/2.4)*uRip[i].w; } }
float nr=1.-smoothstep(.6,7.,dist); /* with your eyes at the water: finer ripples */ r+=(texture2D(uWater,q*1.35+vec2(t*.09,-t*.07)).xy*2.-1.)*nr*.13; vec3 N=normalize(vN+vec3(r.x,0.,r.y)*.62); if(!gl_FrontFacing) N=-N;
float gr=groundH(q), dep=max(vP.y-gr,0.), nv=clamp(dot(N,V),0.,1.), th=dep/max(V.y,.22);
float al=1.-exp(-th*.62); vec3 body=mix(cShal,cDeep,1.-exp(-dep*.2)); body*=.55+.45*max(sSun.y,.25)*length(uSunC)*.2; float crest=smoothstep(-.2,1.,vA); body+=cShal*crest*.14*(1.-sNight*.6);
float F=.03+.97*pow(1.-nv,5.); vec3 R=reflect(-V,N); R.y=abs(R.y)+.02; R=normalize(R); vec3 sk=skyBase(R); vec4 k=clouds(R,t); sk=mix(sk,k.rgb,k.a*.75); vec3 col=mix(body,sk,F*.88);
float s=max(dot(R,sSun),0.); float sp=pow(s,520.)*9.+pow(s,60.)*.32; float gl=pow(c.x*c.y*2.2,3.)*pow(s,18.)*4.5; float li=(sp+gl)*.55; col+=uSunC*mix(li,li/(1.+li*2.4),nr); /* a spark an arm's length away is not a searchlight */ col+=glowAt(vP,N)*(.12+F*1.6);
float fo=a.b*.6+c.b*.7, n=texture2D(uWater,q*.05).a; float sh=smoothstep(.62,.02,dep+(n-.5)*.5); float band=sin(dep*5.2-t*1.35+n*9.)*.5+.5; float lace=smoothstep(1.7,.25,dep)*smoothstep(.72,.98,band)*.8; float cap=smoothstep(.62,1.,vA+n*.35-.2)*smoothstep(.3,.5,uAmp)*smoothstep(2.5,5.,dep)*.75; float foam=clamp(sh*(.35+fo*1.3)+lace*(.25+fo)+cap*fo*1.5,0.,1.); foam*=smoothstep(140.,40.,dist)*.92;
vec3 fc=(vec3(.93,.98,1.)*(uSunC*.24+skyBase(vec3(0.,1.,0.))*.35+.05)); col=mix(col,fc,foam); al=max(al,foam); al=max(al,F); al=mix(al,1.,smoothstep(30.,80.,dist)); al*=smoothstep(0.,.05,dep);
float fg=hazeA(vP,fogN,fogF); vec3 hz=skyBase(normalize(vec3(-V.x,.02,-V.z))); col=mix(col,mix(fogC+hazeC(vP)*.6,hz,smoothstep(.4,1.,fg)),fg); if(!gl_FrontFacing){ col=mix(cShal,sHor,.4)*.7; al=.8; } gl_FragColor=vec4(col,al); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 10; o.userData.fan = { from: fan.from, edge: fan.edge } satisfies Fan; return o;
}
