// What guns, the briefcase and fishing rods are made of. Physically based, and worked out by the graphics chip from formulas instead of picture files, so it stays sharp at any distance and costs no memory.
// Only hardware uses this. Islands, fish and people keep their soft painted look (mat.ts).
import * as THREE from 'three';
import { paint, type Geo } from './geo.ts';
import { air, GLSL_BUMP, GLSL_GLOW, U } from './mat.ts';
import { TX } from './textures.ts';
/** Numbers from here up in the texture slot of a model mean one of these materials. */
export const HARD = 32;
export const FIN = { paint: 32, blued: 33, brushed: 34, lathed: 35, polished: 36, anod: 37, poly: 38, stip: 39, knurl: 40, wood: 41, checker: 42, cork: 43, carbon: 44, wrap: 45, brass: 46, rubber: 47, leather: 48, paper: 49, lens: 50, smoke: 51, etch: 52, glow: 53, line: 54, ceramic: 55, rope: 56, bark: 57, bore: 58, glass: 59, stitch: 60 } as const;
/** Engraving and printing, all on one sheet. Each entry: x, y, width, height in pixels of a 1024 by 512 sheet. */
export const ETCH = { staple: [0, 0, 640, 56], serial: [0, 60, 420, 40], flare: [0, 104, 560, 48], shred: [0, 156, 560, 72], warn: [0, 232, 420, 84], harpoon: [0, 320, 700, 56], cal: [430, 60, 260, 40], initials: [720, 0, 240, 150], reel: [580, 160, 380, 60], rod: [0, 380, 900, 52], label: [0, 436, 560, 76], safe: [700, 230, 110, 60], dots: [830, 230, 110, 60], arrow: [720, 300, 200, 60] } as const;
export type Mark = keyof typeof ETCH;
let sheet: THREE.Texture | null = null;
function etched(): THREE.Texture {
  return sheet ??= (() => { const t = paint(1024, 512, c => { c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 512); c.fillStyle = '#fff'; c.strokeStyle = '#fff'; c.textBaseline = 'middle'; const say = (m: Mark, s: string, f: string, sp = '0px') => { const [x, y, w, h] = ETCH[m]; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.font = f; (c as unknown as { letterSpacing: string }).letterSpacing = sp; const k = Math.min(1, (w - 12) / Math.max(1, c.measureText(s).width || 1)); c.translate(x + 6, y + h / 2); c.scale(k, 1); c.fillText(s, 0, 2); c.restore(); };
    say('staple', 'OVERBITE BAY OFFICE SUPPLY CO.   MOD. 9 FASTENER', '900 35px Arial', '2px'); say('serial', 'SER. No. 0041-877-B', '700 31px "Courier New"'); say('cal', 'CAL. 24/6', '900 30px Arial', '2px'); say('flare', 'SIGNAL PISTOL  26.5 mm  MK II', '700 38px Georgia', '1px'); say('shred', 'CROSS-CUT 5000', '900 56px Arial', '3px'); say('harpoon', 'The Last Word   .60 HARPOON   Overbite Bay Arms', 'italic 700 36px Georgia'); say('initials', 'O.B.', '700 110px Georgia', '6px'); say('reel', 'QUIET QUITTER 3000', 'italic 900 34px Arial'); say('rod', 'OVERBITE BAY TACKLE   7\' 2"   MEDIUM HEAVY   12-20 lb', 'italic 700 34px Georgia', '1px'); say('label', 'FIZZ BOMB', '900 64px Georgia', '4px'); say('safe', 'F  S', '900 40px Arial'); say('arrow', '\u25c4 OPEN', '900 38px Arial');
    { const [x, y, w, h] = ETCH.warn; for (let i = -2; i < 12; i++) { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.beginPath(); c.moveTo(x + i * 44, y + h); c.lineTo(x + i * 44 + 22, y + h); c.lineTo(x + i * 44 + 22 + h, y); c.lineTo(x + i * 44 + h, y); c.fill(); c.restore(); } } { const [x, y] = ETCH.dots; for (const i of [0, 1, 2]) { c.beginPath(); c.arc(x + 20 + i * 34, y + 30, 11, 0, 7); c.fill(); } } }); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t; })();
}
/** A mark cut or printed on a flat place, `w` metres wide, facing +z of its own frame. */
export function mark(g: Geo, m: Mark, w: number, color: Parameters<Geo['add']>[1], t: Parameters<Geo['add']>[2]) { const [x, y, a, b] = ETCH[m], h = w * b / a / 2, W = w / 2, u0 = x / 1024, u1 = (x + a) / 1024, v1 = 1 - y / 512, v0 = 1 - (y + b) / 512; g.tex(FIN.etch); g.add({ p: [-W, -h, 0, W, -h, 0, W, h, 0, -W, -h, 0, W, h, 0, -W, h, 0], n: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], u: [u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1] }, color, t); return g; }

const NOISE = `
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y); }
float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1.,0.,0.)),f.x),mix(h3(i+vec3(0.,1.,0.)),h3(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(h3(i+vec3(0.,0.,1.)),h3(i+vec3(1.,0.,1.)),f.x),mix(h3(i+vec3(0.,1.,1.)),h3(i+vec3(1.,1.,1.)),f.x),f.y),f.z); }
float f3(vec3 p){ return n3(p)*.55+n3(p*2.1+5.)*.3+n3(p*4.3+9.)*.15; }`;
/** How high the surface stands, in metres, for everything with a regular or grained texture. `gPx` is how much of the surface one pixel covers: detail smaller than that fades instead of flickering. */
const HEIGHT = `
float gPx; float fd(float s){ return 1.-smoothstep(.3,.8,gPx/s); } float tr(float x){ return abs(fract(x)-.5)*2.; }
vec2 pit(vec2 p){ vec2 i=floor(p), f=p-i; float a=9.,b=0.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=vec2(float(x),float(y)), o=h22(i+g), d=g+o-f; d.x*=.55+.9*o.y; float l=dot(d,d); if(l<a){ a=l; b=o.x; } } return vec2(sqrt(a),b); }
float hgt(int f, vec2 p){
 if(f==${FIN.brushed}) return vn(vec2(p.x*1500.,p.y*26.))*.000030*fd(.0008)+vn(vec2(p.x*420.,p.y*9.))*.000034;
 if(f==${FIN.lathed}) return vn(vec2(p.x*22.,p.y*1700.))*.000026*fd(.0007)+vn(vec2(p.x*7.,p.y*480.))*.00003;
 if(f==${FIN.stip}){ vec2 g=p/.0023; g.x+=.5*mod(floor(g.y),2.); vec2 i=floor(g), c=fract(g)-.5+(h22(i)-.5)*.3; return .00042*smoothstep(.46,.16,length(c))*fd(.0023); }
 if(f==${FIN.knurl}) return .0005*min(tr((p.x+p.y)/.0021),tr((p.x-p.y)/.0021))*fd(.0021);
 if(f==${FIN.checker}) return .0006*min(tr((p.x*1.7+p.y)/.0042),tr((p.x*1.7-p.y)/.0042))*fd(.0026);
 if(f==${FIN.cork}){ vec2 a=pit(p/vec2(.0042,.0062)), b=pit(p/.0017+7.); return -.0005*smoothstep(.3,.05,a.x)*step(.78,a.y)*fd(.003)-.00016*smoothstep(.4,.1,b.x)*step(.6,b.y)*fd(.0014); }
 if(f==${FIN.carbon}){ vec2 g=p/.0026; float o=step(2.,mod(floor(g.x)+floor(g.y),4.)); float a=o>.5?fract(g.x):fract(g.y); return .00012*sin(a*3.1416)*fd(.0026); }
 if(f==${FIN.wrap}) return .00026*abs(sin(p.y*3.1416/.0012))*fd(.0012);
 if(f==${FIN.rope}) return .0011*abs(sin((p.x*1.5+p.y)*3.1416/.0062))+.0002*abs(sin((p.x*3.-p.y)*3.1416/.0016))*fd(.0016);
 if(f==${FIN.wood}) return -.00005*smoothstep(.62,.8,vn(vec2(p.x*1500.,p.y*48.)))*fd(.0009);
 if(f==${FIN.stitch}){ float a=fract(p.y/.0062); return .0009*smoothstep(0.,.16,a)*smoothstep(.8,.64,a)*smoothstep(.0011,.0003,abs(p.x)); }
 if(f==${FIN.paint}) return .000022*vn(p*620.)*fd(.0016)+.00010*vn(p*70.);
 if(f==${FIN.blued}) return .000022*vn(vec2(p.x*1100.,p.y*18.))*fd(.001)+.00013*vn(p*vec2(70.,30.));
 if(f==${FIN.polished}) return .00006*vn(p*60.);
 if(f==${FIN.poly}||f==${FIN.rubber}) return .00004*vn(p*1300.)*fd(.0009);
 if(f==${FIN.paper}) return .00002*vn(p*vec2(900.,300.))*fd(.001);
 if(f==${FIN.anod}) return .00001*vn(p*2400.)*fd(.0005);
 return 0.; }`;
/** Fills in colour, roughness (gR), metal (gM), clear coat (gK, gKr) and which way the shine is drawn out (gA: + across the grain, - along it). */
const FINISH = `
float gR,gM,gK,gKr,gA,gAo; vec3 gN; vec2 gB;
uniform vec4 uSoot[2]; uniform vec4 uMag; uniform float uRounds;
void finish(int f, vec2 p, vec3 o, float ed, inout vec3 c){
 gR=.5; gM=0.; gK=0.; gKr=.1; gA=0.; float bl=f3(o*34.), sm=f3(o*120.+3.), wr=smoothstep(.42,.78,ed+(sm-.5)*1.05); vec3 steel=vec3(.60,.585,.555);
 float sc=smoothstep(.985,1.,vn(vec2(p.x*900.+p.y*210.,p.y*7.+floor(p.x*60.))))*fd(.0009)*.8; // a few fine scratches
 if(f==${FIN.paint}){ float w=max(wr,sc*.6); c*=.86+.2*bl; gR=.5+.16*sm; gM=0.; c=mix(c,steel*.72,w); gM=w; gR=mix(gR,.34,w); }
 else if(f==${FIN.blued}){ gM=1.; c=mix(c*1.12,c*vec3(.62,.74,.95),smoothstep(.3,.7,bl)); gR=.2+.2*sm+.08*vn(vec2(p.x*700.,p.y*14.)); float ox=smoothstep(.6,.78,f3(o*46.+11.))*.4; c=mix(c,vec3(.105,.058,.032),ox); gR+=ox*.4; vec3 br=mix(vec3(.36,.27,.15),steel*.8,wr); c=mix(c,br,wr*.9); c=mix(c,steel*.6,sc*.5); gR=mix(gR,.25,wr); }
 else if(f==${FIN.brushed}||f==${FIN.lathed}){ gM=1.; float n=f==${FIN.brushed}?vn(vec2(p.x*900.,p.y*14.)):vn(vec2(p.x*14.,p.y*900.)); c*=.78+.34*mix(.5,n,fd(.0014)); gR=.26+.13*n+.1*bl; gA=f==${FIN.brushed}?.78:-.78; c*=1.-.12*smoothstep(.55,.8,bl); }
 else if(f==${FIN.polished}){ gM=1.; gR=.09+.16*smoothstep(.5,.8,bl)+.1*sc; }
 else if(f==${FIN.anod}){ gM=.7; gR=.34+.1*sm; float w=max(wr*.85,sc*.5); c*=.9+.18*bl; c=mix(c,vec3(.72,.73,.74),w); gR=mix(gR,.28,w); }
 else if(f==${FIN.poly}){ gR=.5+.16*sm; c*=.9+.2*bl; c=mix(c,c*1.7+.012,wr*.6); }
 else if(f==${FIN.stip}){ gR=.72; float d=hgt(f,p)/.00042; c*=mix(.62,1.25,mix(.55,d,fd(.0023))); }
 else if(f==${FIN.knurl}){ gM=1.; gR=.36+.1*sm; c*=mix(.5,1.1,mix(.55,hgt(f,p)/.0005,fd(.0021))); }
 else if(f==${FIN.wood}||f==${FIN.checker}){ float wv=vn(vec2(p.x*34.,p.y*6.)), g=vn(vec2(p.x*150.+wv*5.,p.y*7.+wv*2.)), g2=vn(vec2(p.x*520.+wv*9.,p.y*16.)), fig=vn(vec2(p.x*24.+3.,p.y*38.)); c*=mix(.36,1.22,smoothstep(.15,.85,g*.72+g2*.28)); c*=.86+.26*fig; c=mix(c,c*vec3(1.2,.88,.66),bl*.55); c*=1.-.5*smoothstep(.62,.8,vn(vec2(p.x*1500.,p.y*48.)))*fd(.0009); if(f==${FIN.wood}){ gR=.42; gK=1.; gKr=.07+.12*smoothstep(.45,.8,bl); c=mix(c,c*1.55+vec3(.03,.018,.008),wr*.55); } else { gR=.62; gK=.25; gKr=.5; c*=mix(.42,1.08,mix(.5,hgt(f,p)/.0006,fd(.0026))); } }
 else if(f==${FIN.cork}){ vec2 a=pit(p/vec2(.0042,.0062)), b=pit(p/.0017+7.), g=pit(p/.0034+3.); c*=.78+.34*g.y; c*=1.-.62*smoothstep(.3,.08,a.x)*step(.78,a.y)*fd(.003); c*=1.-.34*smoothstep(.4,.1,b.x)*step(.6,b.y)*fd(.0014); c=mix(c,c*vec3(.62,.55,.5),smoothstep(.5,.85,bl)*.6); gR=.92; }
 else if(f==${FIN.carbon}){ vec2 g=p/.0026; float v=step(2.,mod(floor(g.x)+floor(g.y),4.)), k=fd(.0034), th=vn(v>.5?vec2(p.x*5200.,p.y*90.):vec2(p.x*90.,p.y*5200.)); c*=mix(1.,mix(.55,1.5,v)+.3*th,k); gM=.72; gR=.33; gA=mix(0.,v>.5?.8:-.8,k); gK=1.; gKr=.05; }
 else if(f==${FIN.wrap}){ float a=mix(.6,abs(sin(p.y*3.1416/.0012)),fd(.0012)); c*=.42+.8*a; gR=.38; gK=1.; gKr=.03; }
 else if(f==${FIN.brass}){ gM=1.; gR=.2+.24*sm; c=mix(c,c*vec3(.46,.36,.26),smoothstep(.4,.8,bl)*.75*(1.-wr)); }
 else if(f==${FIN.rubber}){ gR=.88; c*=.85+.3*sm; }
 else if(f==${FIN.leather}){ vec4 a=texture(uCol,vec3(p/.075,${TX.leather}.)), n=texture(uNrm,vec3(p/.075,${TX.leather}.)), n2=texture(uNrm,vec3(p.yx/.2+.3,${TX.leather}.)); gB=(n.xy*2.-1.)*1.5*fd(.0022)+(n2.xy*2.-1.)*.7; float cr=smoothstep(.45,.85,bl); c*=a.rgb*a.rgb*3.; c*=.72+.4*sm; c=mix(c,c*1.9+vec3(.045,.024,.01),max(wr*.85,cr*.22)); gR=.46+.2*sm; gK=.3; gKr=.36+.2*bl; }
 else if(f==${FIN.stitch}){ float a=fract(p.y/.0062), t=smoothstep(0.,.1,a)*smoothstep(.84,.74,a)*smoothstep(.0011,.0007,abs(p.x)); c=mix(vec3(.05,.026,.014),c,t); gR=.8; }
 else if(f==${FIN.paper}){ gR=.9; c*=.93+.1*bl; }
 else if(f==${FIN.lens}){ gR=.05; gK=1.; gKr=.02; vec3 V=normalize(vViewPosition), N=normalize(vNormal); float e=1.-abs(dot(N,V)); c=mix(vec3(.01,.012,.03),mix(vec3(.22,.05,.34),vec3(.04,.3,.16),smoothstep(.2,.7,e+(o.x+o.y)*9.)),.35+.5*e); }
 else if(f==${FIN.line}){ gR=.45; gK=.4; gKr=.2; }
 else if(f==${FIN.ceramic}){ gR=.12; gK=1.; gKr=.03; }
 else if(f==${FIN.rope}){ c*=.34+.8*abs(sin((p.x*1.5+p.y)*3.1416/.0062)); c*=.85+.3*sm; gR=.95; }
 else if(f==${FIN.bark}){ vec4 a=texture(uCol,vec3(p/.11,${TX.bark}.)), n=texture(uNrm,vec3(p/.11,${TX.bark}.)); gB=(n.xy*2.-1.)*1.7; c*=a.rgb*a.rgb*3.4*mix(.6,1.1,n.b); c*=.8+.4*bl; gR=.82; gK=.12; gKr=.45; }
 else if(f==${FIN.bore}){ c=vec3(.004); gR=1.; }
 else if(f==${FIN.glass}){ gR=.06; gK=1.; gKr=.02; vec3 V=normalize(vViewPosition), N=normalize(vNormal); float e=pow(max(0.,1.-abs(dot(N,V))),1.6); vec2 b=pit(vec2(p.x/.009,(p.y-uTime*.02)/.009)); c=mix(c,c*3.2+vec3(.05,.03,.02),e); c+=.10*smoothstep(.16,.1,b.x)*step(.62,b.y); }
 { float cv=1.-gAo; c*=1.-cv*.5; gR=min(1.,gR+cv*.25*(1.-gM*.5)); }
 for(int i=0;i<2;i++) if(uSoot[i].w>0.){ float d=length(o-uSoot[i].xyz)/uSoot[i].w, k=smoothstep(1.,.15,d+(sm-.5)*.7)*.82; if(f!=${FIN.glow}&&f!=${FIN.lens}){ c=mix(c,vec3(.012,.011,.010),k); gR=mix(gR,.86,k); gM*=1.-k*.75; gK*=1.-k; } }
}
/** Look through the smoked side of a magazine at the brass inside. uMag: middle of the stack (y, z), half its height, and how far apart the rounds lie. */
void peer(vec3 o, vec3 d, inout vec3 c){
 float top=uMag.x+uMag.z, R=uMag.w*.52, t=.0012; bool hit=false; vec2 n=vec2(0.); float idx=0.; vec3 q=o; for(int i=0;i<14;i++){ q=o+d*t; float k=clamp(floor((top-q.y)/uMag.w),0.,max(0.,uRounds-1.)); float sd=mod(k,2.)*2.-1.; vec2 m=vec2(sd*.0034,top-(k+.5)*uMag.w); float l=length(q.xy-m)-R; if(l<.0003&&uRounds>.5){ hit=true; n=normalize(q.xy-m); idx=k; break; } t+=max(l,.0005); if(t>.05) break; }
 float fr=q.z-uMag.y; vec3 smoke=c; if(hit&&abs(fr)<.024){ float cop=smoothstep(-.0075,-.0085,fr), rim=smoothstep(.0205,.0212,fr)*smoothstep(.0226,.0219,fr); c=mix(vec3(.80,.56,.22),vec3(.72,.36,.2),cop)*(1.-rim*.75)*.62; gM=.95; gR=.24; gN=normalize(vec3(n,cop*-.5)); } else { float fl=top-uRounds*uMag.w; c=q.y<fl&&q.y>fl-.007?vec3(.42,.1,.06):vec3(.016,.017,.02)*(1.+.6*tr(q.y/.006)*step(q.y,fl)); gN=vec3(0.); gR=.8; } c=mix(c,smoke,.24); gK=1.; gKr=.09; }`;

export type Hard = THREE.MeshPhysicalMaterial & { u: { uBend: { value: THREE.Vector4 }; uPart: { value: THREE.Matrix4[] }; uSoot: { value: THREE.Vector4[] }; uMag: { value: THREE.Vector4 }; uRounds: { value: number }; uSag: { value: number } } };
/** 1 when the picture is drawn with several samples per pixel, so that fine print can fade at its edges. */
export const SOFT = { value: 1 };
/** The number of parts of one model that can move by themselves. */
export const MOVING = 12;
export function hard(o: { fp?: boolean; bend?: boolean } = {}): Hard {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: .1, anisotropy: .5, alphaToCoverage: true }) as unknown as Hard; m.u = { uBend: { value: new THREE.Vector4(0, 0, 1, 0) }, uPart: { value: Array.from({ length: MOVING }, () => new THREE.Matrix4()) }, uSoot: { value: [new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0)] /* a new Vector4 has 1 at the end, which would be soot everywhere */ }, uMag: { value: new THREE.Vector4(0, 0, .05, .009) }, uRounds: { value: 99 }, uSag: { value: 0 } };
  m.customProgramCacheKey = () => `hard${o.fp ? 'f' : ''}${o.bend ? 'b' : ''}`;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, m.u, { uEtch: { value: etched() }, uSoft: SOFT });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 aT; attribute float aSway; varying vec3 vT,vWP,vObj,vRay; varying float vAo; uniform mat4 uPart[${MOVING}]; uniform float uSag; uniform vec4 uBend;`)
      .replace('#include <beginnormal_vertex>', `mat4 pm=uPart[int(floor(aSway+.001))]; vAo=clamp(1.-fract(aSway+.001)/.9,0.,1.); vec3 objectNormal=mat3(pm)*normal;
#ifdef USE_TANGENT
 vec3 objectTangent=vec3(tangent.xyz);
#endif`)
      .replace('#include <begin_vertex>', `vT=aT; vObj=position; vRay=position-(inverse(modelMatrix*pm)*vec4(cameraPosition,1.)).xyz; vec3 transformed=(pm*vec4(position,1.)).xyz;
${o.bend ? `if(abs(aT.z-${FIN.line}.)<.5) transformed.y-=uSag*aT.y; { vec3 p=transformed; float L=uBend.z, z0=-L*.06, d=z0-p.z; if(d>0.){ float k=clamp(d/L,0.,1.), ay=uBend.y*k, ax=uBend.x*k; transformed=vec3(p.x*cos(ay)-d*sin(ay*.6),p.y*cos(ax)-d*sin(ax*.6),z0-d*cos(ay*.6)*cos(ax*.6)); } }` : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
${o.fp ? 'gl_Position.z=(gl_Position.z+gl_Position.w)*.05-gl_Position.w;' : ''}`).replace('#include <fog_vertex>', '#include <fog_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler2DArray; uniform sampler2DArray uCol, uNrm; uniform sampler2D uEtch; uniform float uTime,uSoft; uniform vec3 uRim; uniform mat3 normalMatrix; varying vec3 vT,vWP,vObj,vRay; varying float vAo;
${GLSL_GLOW} ${GLSL_BUMP} ${NOISE}`)
      .replace('#include <normal_pars_fragment>', `#include <normal_pars_fragment>\n${HEIGHT}\n${FINISH}`)
      .replace('#include <color_fragment>', `int gF=int(vT.z+.5); gPx=max(length(dFdx(vObj)),length(dFdy(vObj))); gAo=vAo; gN=vec3(0.); gB=vec2(0.); if(gF==${FIN.etch}){ float a=texture(uEtch,vT.xy).r; if(uSoft>.5){ a=clamp((a-.12)*1.9,0.,1.); if(a<.1) discard; diffuseColor.a=a; } else if(a<.36) discard; }
float gE=clamp((1.-length(vNormal))*3.6,0.,1.); vec3 gC=vColor.rgb; finish(gF,vT.xy,vObj,gE,gC); if(gF==${FIN.smoke}) peer(vObj,normalize(vRay),gC); diffuseColor.rgb*=gC;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;')
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace(/vUv(?=\s)/g, 'vT.xy'))
      .replace('#include <normal_fragment_maps>', `{ vec2 p=vT.xy; float e=max(gPx*.7,.00011), h0=hgt(gF,p); vec2 b=gB-vec2(hgt(gF,p+vec2(e,0.))-h0,hgt(gF,p+vec2(0.,e))-h0)/e; if(dot(b,b)>0.) normal=bumpN(normal,-vViewPosition,p,clamp(b,-1.2,1.2)); if(dot(gN,gN)>.1) normal=normalize(normalMatrix*gN); }`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
material.clearcoat=gK; material.clearcoatRoughness=clamp(gKr+geometryRoughness,.02,1.); material.anisotropy=abs(gA); material.alphaT=mix(pow2(material.roughness),1.,pow2(material.anisotropy)); if(gA<0.){ material.anisotropyT=tbn[1]; material.anisotropyB=-tbn[0]; } else { material.anisotropyT=tbn[0]; material.anisotropyB=tbn[1]; } if(dot(material.anisotropyB,material.anisotropyB)<1e-6) material.anisotropyB=normalize(cross(normal,abs(normal.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))); /* a flat end has no way of its own */`)
      .replace('#include <aomap_fragment>', `{ vec3 Ve=geometryViewDir; float ao=mix(.3,1.,gAo); /* the sky is above and the ground is dark: that edge in the reflection is what makes metal look like metal */
 float hz=mix(.16,1.,smoothstep(-.32,.1,inverseTransformDirection(reflect(-Ve,normal),viewMatrix).y)), hc=mix(.16,1.,smoothstep(-.32,.1,inverseTransformDirection(reflect(-Ve,nonPerturbedNormal),viewMatrix).y));
 reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=ao*hz*1.35; clearcoatSpecularIndirect*=ao*hc*1.2;
 reflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(2.4)); clearcoatSpecularDirect=min(clearcoatSpecularDirect,vec3(1.9));
 for(int i=0;i<5;i++){ vec3 d=uGlow[i].xyz-vWP; float l=length(d); if(l<uGlow[i].w){ float k=1.-l/uGlow[i].w; k*=k; vec3 Lv=normalize((viewMatrix*vec4(d,0.)).xyz), H=normalize(Lv+Ve); float nl=max(dot(normal,Lv),0.), nh=max(dot(normal,H),0.), a=max(material.roughness*material.roughness,.004), q=nh*nh*(a*a-1.)+1., D=min(a*a/(3.1416*q*q),60.), ck=pow(max(dot(nonPerturbedNormal,H),0.),900.)*9.*gK; reflectedLight.directDiffuse+=uGlowC[i]*k*(.35+.65*nl)*material.diffuseContribution*.6; reflectedLight.directSpecular+=uGlowC[i]*k*(nl*D*.25*material.specularColorBlended+ck*.12); } }
 float eg=1.-clamp(dot(normal,Ve),0.,1.); totalEmissiveRadiance+=(gC*.35+.03)*uRim*pow(eg,3.4)*ao; if(gF==${FIN.glow}) totalEmissiveRadiance+=vColor.rgb; if(gF==${FIN.line}) totalEmissiveRadiance+=vColor.rgb*.22; }`);
    air(s);
  }; return m;
}
let shared: Hard | null = null;
/** For hardware that lies about or that somebody else is holding. Everything in it is at rest. */
export const base = () => shared ??= hard();

/** Turn a finished model into something to draw: works out how much sky each corner can see, and stores that beside the number of the part it belongs to. */
export function forge(g: Geo): THREE.BufferGeometry {
  const P = g.pos, N = g.nor, n = P.length / 3, S = .007, lo = [1e9, 1e9, 1e9]; for (let i = 0; i < P.length; i++) lo[i % 3] = Math.min(lo[i % 3]!, P[i]!); const cell = new Set<number>(), key = (x: number, y: number, z: number) => (Math.floor((x - lo[0]!) / S) + 8) + (Math.floor((y - lo[1]!) / S) + 8) * 1024 + (Math.floor((z - lo[2]!) / S) + 8) * 1048576;
  for (let i = 0; i < P.length; i += 9) { const v = (a: number, b: number, c: number) => cell.add(key(P[i]! * a + P[i + 3]! * b + P[i + 6]! * c, P[i + 1]! * a + P[i + 4]! * b + P[i + 7]! * c, P[i + 2]! * a + P[i + 5]! * b + P[i + 8]! * c)), e = Math.max(Math.hypot(P[i]! - P[i + 3]!, P[i + 1]! - P[i + 4]!, P[i + 2]! - P[i + 5]!), Math.hypot(P[i]! - P[i + 6]!, P[i + 1]! - P[i + 7]!, P[i + 2]! - P[i + 8]!), Math.hypot(P[i + 6]! - P[i + 3]!, P[i + 7]! - P[i + 4]!, P[i + 8]! - P[i + 5]!)), k = Math.min(60, Math.max(1, Math.ceil(e / S))); for (let a = 0; a <= k; a++) for (let b = 0; b <= k - a; b++) v(a / k, b / k, (k - a - b) / k); }
  const was = [...g.swy], shade = new Map<string, number>(); for (let i = 0; i < n; i++) { const x = P[i * 3]!, y = P[i * 3 + 1]!, z = P[i * 3 + 2]!, a = N[i * 3]!, b = N[i * 3 + 1]!, c = N[i * 3 + 2]!, id = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)},${a.toFixed(1)},${b.toFixed(1)},${c.toFixed(1)}`; let o = shade.get(id); if (o === undefined) { o = 0; /* the way out, and four ways leaning over */ const ux = Math.abs(b) < .9 ? c : 0, uy = Math.abs(b) < .9 ? 0 : -c, uz = Math.abs(b) < .9 ? -a : b, l = Math.hypot(ux, uy, uz) || 1, U1 = [ux / l, uy / l, uz / l], V1 = [b * U1[2]! - c * U1[1]!, c * U1[0]! - a * U1[2]!, a * U1[1]! - b * U1[0]!]; for (const [p, q, w] of [[0, 0, 1], [1, 0, .8], [-1, 0, .8], [0, 1, .8], [0, -1, .8]] as const) for (let s = 1; s < 6; s++) { const f = S * (.8 + s * .95), dx = a + p * U1[0]! + q * V1[0]!, dy = b + p * U1[1]! + q * V1[1]!, dz = c + p * U1[2]! + q * V1[2]!, m = f / Math.hypot(dx, dy, dz); if (cell.has(key(x + a * S * .9 + dx * m, y + b * S * .9 + dy * m, z + c * S * .9 + dz * m))) { o += w * (1 - (s - 1) / 6) / 4.2; break; } } o = Math.min(.9, o); shade.set(id, o); } g.swy[i] = Math.round(was[i]!) + o * .9; }
  const r = g.build(); g.swy = was; return r;
}
