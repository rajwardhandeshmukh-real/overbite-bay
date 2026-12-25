// What guns, the briefcase and fishing rods are made of. Physically based, and worked out by the graphics chip from formulas instead of picture files, so it stays sharp at any distance and costs no memory.
// Only hardware uses this. Islands, fish and people keep their soft painted look (mat.ts).
import * as THREE from 'three';
import { paint, type Geo } from './geo.ts';
import { air, cold, GLSL_BUMP, GLSL_GLOW, U } from './mat.ts';
import { RIPPLE } from './motion.ts';
import { lookAround } from './probe.ts';
import { striped } from './rays.ts';
import { TX } from './textures.ts';
/** Numbers from here up in the texture slot of a model mean one of these materials. */
export const HARD = 32;
export const FIN = { paint: 32, blued: 33, brushed: 34, lathed: 35, polished: 36, anod: 37, poly: 38, stip: 39, knurl: 40, wood: 41, checker: 42, cork: 43, carbon: 44, wrap: 45, brass: 46, rubber: 47, leather: 48, paper: 49, lens: 50, smoke: 51, etch: 52, glow: 53, line: 54, ceramic: 55, rope: 56, bark: 57, bore: 58, glass: 59, stitch: 60, swirl: 61, rifle: 62, hex: 63 } as const;
/** Engraving and printing, all on one sheet. Each entry: x, y, width, height in pixels of a 1024 by 512 sheet. */
export const ETCH = { staple: [0, 0, 640, 56], serial: [0, 60, 420, 40], flare: [0, 104, 560, 48], shred: [0, 156, 560, 72], warn: [0, 232, 420, 84], harpoon: [0, 320, 700, 56], cal: [430, 60, 260, 40], initials: [720, 0, 240, 150], reel: [580, 160, 380, 60], rod: [0, 380, 900, 52], label: [0, 436, 560, 76], safe: [700, 230, 110, 60], dots: [830, 230, 110, 60], arrow: [720, 300, 200, 60], serialFlare: [430, 236, 260, 40], serialShred: [570, 436, 420, 38], serialHarpoon: [570, 474, 420, 38] } as const;
export type Mark = keyof typeof ETCH;
let sheet: THREE.Texture | null = null;
function etched(): THREE.Texture {
  return sheet ??= (() => { const t = paint(1024, 512, c => { c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 512); c.fillStyle = '#fff'; c.strokeStyle = '#fff'; c.textBaseline = 'middle'; const say = (m: Mark, s: string, f: string, sp = '0px') => { const [x, y, w, h] = ETCH[m]; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.font = f; (c as unknown as { letterSpacing: string }).letterSpacing = sp; const k = Math.min(1, (w - 12) / Math.max(1, c.measureText(s).width || 1)); c.translate(x + 6, y + h / 2); c.scale(k, 1); c.fillText(s, 0, 2); c.restore(); };
    say('staple', 'OVERBITE BAY OFFICE SUPPLY CO.   MOD. 9 FASTENER', '900 35px Arial', '2px'); say('serial', 'SER. No. 0041-877-B', '700 31px "Courier New"'); say('serialFlare', 'No. 26-1174', '700 31px "Courier New"'); say('serialShred', 'S/N 5000-03318-K', '700 31px "Courier New"'); say('serialHarpoon', 'SER. No. LW-000060', '700 31px "Courier New"'); say('cal', 'CAL. 24/6', '900 30px Arial', '2px'); say('flare', 'SIGNAL PISTOL  26.5 mm  MK II', '700 38px Georgia', '1px'); say('shred', 'CROSS-CUT 5000', '900 56px Arial', '3px'); say('harpoon', 'The Last Word   .60 HARPOON   Overbite Bay Arms', 'italic 700 36px Georgia'); say('initials', 'O.B.', '700 110px Georgia', '6px'); say('reel', 'QUIET QUITTER 3000', 'italic 900 34px Arial'); say('rod', 'OVERBITE BAY TACKLE   7\' 2"   MEDIUM HEAVY   12-20 lb', 'italic 700 34px Georgia', '1px'); say('label', 'FIZZ BOMB', '900 64px Georgia', '4px'); say('safe', 'F  S', '900 40px Arial'); say('arrow', '\u25c4 OPEN', '900 38px Arial');
    { const [x, y, w, h] = ETCH.warn; for (let i = -2; i < 12; i++) { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.beginPath(); c.moveTo(x + i * 44, y + h); c.lineTo(x + i * 44 + 22, y + h); c.lineTo(x + i * 44 + 22 + h, y); c.lineTo(x + i * 44 + h, y); c.fill(); c.restore(); } } { const [x, y] = ETCH.dots; for (const i of [0, 1, 2]) { c.beginPath(); c.arc(x + 20 + i * 34, y + 30, 11, 0, 7); c.fill(); } } }); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t; })();
}
/** A mark cut or printed on a flat place, `w` metres wide, facing +z of its own frame. */
export function mark(g: Geo, m: Mark, w: number, color: Parameters<Geo['add']>[1], t: Parameters<Geo['add']>[2]) { const [x, y, a, b] = ETCH[m], h = w * b / a / 2, W = w / 2, u0 = x / 1024, u1 = (x + a) / 1024, v1 = 1 - y / 512, v0 = 1 - (y + b) / 512; g.tex(FIN.etch); g.add({ p: [-W, -h, 0, W, -h, 0, W, h, 0, -W, -h, 0, W, h, 0, -W, h, 0], n: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], u: [u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1] }, color, t); return g; }

export const NOISE = `
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y); }
float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1.,0.,0.)),f.x),mix(h3(i+vec3(0.,1.,0.)),h3(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(h3(i+vec3(0.,0.,1.)),h3(i+vec3(1.,0.,1.)),f.x),mix(h3(i+vec3(0.,1.,1.)),h3(i+vec3(1.,1.,1.)),f.x),f.y),f.z); }
float f3(vec3 p){ return n3(p)*.55+n3(p*2.1+5.)*.3+n3(p*4.3+9.)*.15; }`;
/** Measured: how rough each finish is, from its smoothest spot to its roughest, and whether it conducts. A surface is a metal or it is not; what looks like something in between is one lying on top of the other. */
export const PBR: Record<keyof typeof FIN, { r: readonly [number, number]; m: 0 | 1 }> = {
  /* bare metal */ blued: { r: [.38, .45], m: 1 }, brushed: { r: [.24, .36], m: 1 }, lathed: { r: [.22, .34], m: 1 }, polished: { r: [.08, .2], m: 1 }, anod: { r: [.28, .35], m: 1 }, knurl: { r: [.34, .44], m: 1 }, brass: { r: [.2, .42], m: 1 }, swirl: { r: [.16, .3], m: 1 }, rifle: { r: [.24, .32], m: 1 }, hex: { r: [.22, .34], m: 1 },
  /* everything that does not conduct */ paint: { r: [.46, .6], m: 0 }, poly: { r: [.72, .82], m: 0 }, stip: { r: [.72, .82], m: 0 }, wood: { r: [.55, .65], m: 0 }, checker: { r: [.55, .65], m: 0 }, cork: { r: [.8, .92], m: 0 }, carbon: { r: [.3, .38], m: 0 }, wrap: { r: [.34, .44], m: 0 }, rubber: { r: [.82, .92], m: 0 }, leather: { r: [.44, .64], m: 0 }, paper: { r: [.84, .94], m: 0 }, ceramic: { r: [.08, .14], m: 0 }, rope: { r: [.88, .96], m: 0 }, bark: { r: [.76, .88], m: 0 },
  lens: { r: [.04, .04], m: 0 }, glass: { r: [.05, .05], m: 0 }, smoke: { r: [.3, .3], m: 0 }, etch: { r: [.56, .56], m: 0 }, glow: { r: [.5, .5], m: 0 }, line: { r: [.28, .28], m: 0 }, bore: { r: [1, 1], m: 0 }, stitch: { r: [.8, .8], m: 0 },
};
/** `is` one finish: its number, and its roughness and metal from the table. `u` says where between smooth and rough. */
const is = (k: keyof typeof FIN, u = '.5') => { const { r, m } = PBR[k]; return `f==${FIN[k]}){ gM=${m}.; gR=${r[0] < r[1] ? `mix(${r[0].toFixed(3)},${r[1].toFixed(3)},clamp(${u},0.,1.))` : r[0].toFixed(3)};`; };
/** How high the surface stands, in metres, for everything with a regular or grained texture. `gPx` is how much of the surface one pixel covers: detail smaller than that fades instead of flickering. */
export const GLSL_HEIGHT = `
float gPx; float fd(float s){ return 1.-smoothstep(.3,.8,gPx/s); } float tr(float x){ return abs(fract(x)-.5)*2.; }
/* where a ray through clear lacquer (gSlip) or straight through a hole (gDive) has got to one metre down, in the surface's own two directions */
vec2 gSlip, gDive; float gUnit; void dive(vec2 p){ vec3 N=normalize(vNormal), V=normalize(vViewPosition), q0=dFdx(-vViewPosition), q1=dFdy(-vViewPosition), a=cross(q1,N), c=cross(N,q0); vec2 s0=dFdx(p), s1=dFdy(p); float det=dot(q0,a); det=abs(det)<1e-14?1e-14:det; vec3 U=(a*s0.x+c*s1.x)/det, W=(a*s0.y+c*s1.y)/det, R=refract(-V,N,.667); vec3 t=(R-N*dot(R,N))/max(.2,-dot(R,N)), d=(-V+N*dot(V,N))/max(.2,dot(V,N)); gSlip=clamp(vec2(dot(U,t),dot(W,t)),-4e3,4e3); gDive=clamp(vec2(dot(U,d),dot(W,d)),-4e3,4e3); gUnit=1./max(length(U),1e-6); }
vec2 pit(vec2 p){ vec2 i=floor(p), f=p-i; float a=9.,b=0.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=vec2(float(x),float(y)), o=h22(i+g), d=g+o-f; d.x*=.55+.9*o.y; float l=dot(d,d); if(l<a){ a=l; b=o.x; } } return vec2(sqrt(a),b); }
/* braided carbon runs round the blank at an angle */ vec2 helix(vec2 p){ return vec2(p.x*.8192+p.y*.5736,p.y*.8192-p.x*.5736)/.0026; }
/* an end mill set down again and again in overlapping rounds, each one cutting into the last: which way out from the middle of the one on top, and how far */
vec3 rounds(vec2 p){ vec2 g=p/.0052; vec3 r=vec3(1.,0.,9.); for(int y=1;y>=-1;y--) for(int x=1;x>=-1;x--){ vec2 i=floor(g)+vec2(float(x),float(y)), d=g-i-.5; float l=length(d); if(l<.74) r=vec3(d/max(l,1e-4),l); } return r; }
float hexa(vec2 q){ q=abs(q); return max(q.x*.866+q.y*.5,q.y)-.5; }
float hgt(int f, vec2 p){
 if(f==${FIN.brushed}) return vn(vec2(p.x*1500.,p.y*26.))*.000030*fd(.0008)+vn(vec2(p.x*420.,p.y*9.))*.000034;
 if(f==${FIN.lathed}) return vn(vec2(p.x*22.,p.y*1700.))*.000026*fd(.0007)+vn(vec2(p.x*7.,p.y*480.))*.00003;
 if(f==${FIN.swirl}) return .000016*sin(rounds(p).z*52.)*fd(.0009)+vn(p*70.)*.00003;
 if(f==${FIN.stip}){ vec2 g=p/.0023; g.x+=.5*mod(floor(g.y),2.); vec2 i=floor(g), c=fract(g)-.5+(h22(i)-.5)*.3; return .00042*smoothstep(.46,.16,length(c))*fd(.0023); }
 if(f==${FIN.knurl}) return .0005*min(tr((p.x+p.y)/.0021),tr((p.x-p.y)/.0021))*fd(.0021);
 if(f==${FIN.checker}) return .0006*min(tr((p.x*1.7+p.y)/.0042),tr((p.x*1.7-p.y)/.0042))*fd(.0026);
 if(f==${FIN.cork}){ vec2 a=pit(p/vec2(.0042,.0062)), b=pit(p/.0017+7.); return -.0006*smoothstep(.3,.05,a.x)*step(.74,a.y)*fd(.003)-.00018*smoothstep(.4,.1,b.x)*step(.55,b.y)*fd(.0014)+.00009*vn(p*900.)*fd(.0011); }
 if(f==${FIN.wrap}) return .00016*vn(p*vec2(60.,160.))+.00006*abs(sin(p.y*3.1416/.0012))*fd(.0012);
 if(f==${FIN.rope}) return .0011*abs(sin((p.x*1.5+p.y)*3.1416/.0062))+.0002*abs(sin((p.x*3.-p.y)*3.1416/.0016))*fd(.0016);
 if(f==${FIN.wood}) return -.00005*smoothstep(.62,.8,vn(vec2(p.x*1500.,p.y*48.)))*fd(.0009)+.00004*vn(vec2(p.x*260.,p.y*20.));
 if(f==${FIN.stitch}){ float a=fract(p.y/.0062); return .0009*smoothstep(0.,.16,a)*smoothstep(.8,.64,a)*smoothstep(.0011,.0003,abs(p.x)); }
 if(f==${FIN.paint}) return .000022*vn(p*620.)*fd(.0016)+.00010*vn(p*70.);
 if(f==${FIN.blued}) /* blasted with fine beads before it was treated */ return .000045*vn(p*1500.)*fd(.0008)+.00003*vn(p*560.)*fd(.0018)+.00010*vn(p*vec2(70.,30.));
 if(f==${FIN.polished}) return .00006*vn(p*60.);
 if(f==${FIN.poly}||f==${FIN.rubber}) return .00005*vn(p*1300.)*fd(.0009)+.00003*vn(p*420.);
 if(f==${FIN.paper}) return .00002*vn(p*vec2(900.,300.))*fd(.001);
 if(f==${FIN.anod}) return .000014*vn(p*2400.)*fd(.0005)+.000012*vn(vec2(p.x*640.,p.y*40.))*fd(.0016);
 return 0.; }`;
/** Fills in colour, roughness (gR), metal (gM), clear coat (gK, gKr) and which way the shine is drawn out (gA: + across the grain, - along it). Three layers: the finish as it left the works, the marks of the tools that made it, and what years of hands, holsters and powder did to it since. */
export const GLSL_FINISH = `
float gR,gM,gK,gKr,gA,gAo; vec3 gN; vec2 gB,gTh;
uniform vec4 uSoot[2],uOil[4]; uniform vec4 uMag; uniform float uRounds;
/* a hard edge, as soft as one pixel */ float edge(float w){ return clamp((w-.5)/clamp(fwidth(w),.02,.6)+.5,0.,1.); }
/* a whorl of ridges half a millimetre apart, fading out where the thumb rolled off */ vec2 print(vec2 q, float r){ vec2 w=q*vec2(1.,.74); float l=length(w)/r, on=smoothstep(1.,.5,l+(vn(q*230.)-.5)*.55); w+=.0011*(vec2(vn(q*260.),vn(q*260.+9.))-.5); return vec2(on,on*mix(.6,smoothstep(-.35,.5,sin(length(w-vec2(0.,r*.12))*6.2832/.00062)),fd(.00075))); }
void finish(int f, vec2 p, vec3 o, float ed, inout vec3 c){
 DIVE gR=.5; gM=0.; gK=0.; gKr=.1; gA=0.; gTh=vec2(0.); float bl=BLOTCH, sm=SMEAR, wr=smoothstep(.42,.78,ed+(sm-.5)*1.05); vec3 steel=vec3(.60,.585,.555);
 float sc=smoothstep(.985,1.,vn(vec2(p.x*900.+p.y*210.,p.y*7.+floor(p.x*60.))))*fd(.0009)*.8; // a few fine scratches
 float bare=edge(max(wr*(.62+.75*vn(p*310.)),sc*.75)-.12+(sm-.5)*.5), rub=smoothstep(.12,.6,max(wr,sc*.6))*(1.-bare);
 if(${is('paint', 'sm*1.3-.1')} c*=.86+.2*bl; c=mix(c,vec3(.075,.05,.035),rub*.6); /* primer, then steel */ c=mix(c,steel*.5,bare); gR=mix(gR,.3+.1*sm,bare); if(bare>0.) gM=bare; }
 else if(${is('blued', 'sm*.7+.3*vn(p*900.)')} c=mix(c*1.1,c*vec3(.74,.8,.88),smoothstep(.3,.7,bl)); c*=.84+.32*mix(.5,vn(p*1500.),fd(.0008)); float ox=smoothstep(.6,.78,f3(o*46.+11.))*.4; c=mix(c,vec3(.105,.058,.032),ox); /* worn through on the edges: brown first, then white */ c=mix(c,vec3(.36,.27,.15),rub*.7); c=mix(c,steel*.7,bare); gR=mix(gR,.24+.08*sm,bare); }
 else if(${is('brushed', 'vn(vec2(p.x*900.,p.y*14.))*.8+.3*bl')} float n=vn(vec2(p.x*900.,p.y*14.)); c*=.78+.34*mix(.5,n,fd(.0014)); gA=.8; c*=1.-.12*smoothstep(.55,.8,bl); }
 else if(${is('lathed', 'vn(vec2(p.x*14.,p.y*900.))*.8+.3*bl')} float n=vn(vec2(p.x*14.,p.y*900.)); c*=.78+.34*mix(.5,n,fd(.0014)); gA=-.8; c*=1.-.12*smoothstep(.55,.8,bl); }
 else if(${is('swirl', 'bl*.7+.4*sm')} vec3 r=rounds(p); vec2 v=gDive*gUnit; float vl=length(v), w=vl<.02?.5:abs(dot(r.xy,v/vl)); /* every round shines in the two wedges that face you, and they turn as you do */ c*=mix(.5,1.5,pow(w,5.))*(.86+.14*sin(r.z*52.)*fd(.0009)); c*=1.-.35*smoothstep(.64,.74,r.z)*fd(.0016); gB=r.xy*.05*(1.-fd(.0016)*.4); }
 else if(${is('polished', 'smoothstep(.4,.85,bl)+sc*.6')} c*=1.-.1*sc; }
 else if(${is('anod', 'sm*.8+.2*vn(p*2400.)')} c*=.9+.18*bl; gA=.35; c=mix(c,c*.6,rub*.5); c=mix(c,vec3(.72,.73,.74),bare); }
 else if(${is('poly', 'sm*.7+.3*vn(p*1300.)')} c*=.9+.2*bl; c=mix(c,c*1.7+.012,wr*.6); }
 else if(${is('stip', 'sm')} float d=hgt(f,p)/.00042; c*=mix(.62,1.25,mix(.55,d,fd(.0023))); }
 else if(${is('knurl', 'sm*1.2')} c*=mix(.5,1.1,mix(.55,hgt(f,p)/.0005,fd(.0021))); }
 else if(f==${FIN.wood}||f==${FIN.checker}){ float wv=vn(vec2(p.x*34.,p.y*6.)), g=vn(vec2(p.x*150.+wv*5.,p.y*7.+wv*2.)), g2=vn(vec2(p.x*520.+wv*9.,p.y*16.)), fig=vn(vec2(p.x*24.+3.,p.y*38.)); c*=mix(.36,1.22,smoothstep(.15,.85,g*.72+g2*.28)); c*=.86+.26*fig; c=mix(c,c*vec3(1.2,.88,.66),bl*.55); c*=1.-.5*smoothstep(.62,.8,vn(vec2(p.x*1500.,p.y*48.)))*fd(.0009); /* rubbed with oil, not varnished: the grain drinks it unevenly, and the figure glows as it turns */ gM=0.; gR=mix(${PBR.wood.r[0].toFixed(3)},${PBR.wood.r[1].toFixed(3)},clamp(g2*.6+bl*.5,0.,1.)); gA=.3; gK=.16; gKr=.42+.14*bl; if(f==${FIN.wood}){ float ch=vn(vec2(p.x*24.+gDive.x*gUnit*2.,p.y*38.+gDive.y*gUnit*3.)); c*=.9+.26*ch; c=mix(c,c*1.55+vec3(.03,.018,.008),wr*.55); } else c*=mix(.42,1.08,mix(.5,hgt(f,p)/.0006,fd(.0026))); }
 else if(${is('cork', 'sm*.8+.3*bl')} vec2 a=pit(p/vec2(.0042,.0062)), b=pit(p/.0017+7.), g=pit(p/.0034+3.); c*=.74+.42*g.y; c=mix(c,c*vec3(1.12,.9,.72),step(.72,g.y)*.5); c*=1.-.68*smoothstep(.3,.08,a.x)*step(.74,a.y)*fd(.003); c*=1.-.38*smoothstep(.4,.1,b.x)*step(.55,b.y)*fd(.0014); c=mix(c,c*vec3(.62,.55,.5),smoothstep(.5,.85,bl)*.6); }
 else if(${is('carbon', 'sm')} /* under .5 mm of lacquer */ vec2 g=helix(p+gSlip*.0005); float v=step(2.,mod(floor(g.x)+floor(g.y),4.)), k=fd(.0034), th=vn(v>.5?vec2(g.x*13.5,g.y*.23):vec2(g.x*.23,g.y*13.5)), up=v>.5?tr(g.x*.5+.25):tr(g.y*.5+.25); c*=mix(1.,mix(.6,1.3,v)*(.66+.5*th)*(.7+.4*up),k); gTh=(v>.5?vec2(.5736,.8192):vec2(.8192,-.5736))*mix(.35,1.,k); gA=0.; gK=1.; gKr=.04; }
 else if(${is('wrap', 'sm')} /* silk under several coats of epoxy: the thread is seen through it, bent, and the coat gathers light at its edges */ float y=p.y+gSlip.y*.0011+.0002*vn(p*90.), a=mix(.6,abs(sin(y*3.1416/.00085)),fd(.0009)), tw=mix(.5,tr(p.x/.0011+y/.0034),fd(.0011)); vec3 V=normalize(vViewPosition), N=normalize(vNormal); float e=max(0.,1.-abs(dot(N,V))); c*=(.3+.85*a)*(.8+.35*tw); c+=c*2.2*pow(e,2.5)+vec3(.05,.045,.03)*pow(e,4.); gK=1.; gKr=.02; gTh=vec2(1.,0.)*.7; }
 else if(${is('brass', 'sm*1.2')} c=mix(c,c*vec3(.46,.36,.26),smoothstep(.4,.8,bl)*.75*(1.-wr)); }
 else if(${is('rubber', 'sm')} c*=.85+.3*sm; }
 else if(${is('leather', 'sm')} vec4 a=texture(uCol,vec3(p/.075,${TX.leather}.)), n=texture(uNrm,vec3(p/.075,${TX.leather}.)), n2=texture(uNrm,vec3(p.yx/.2+.3,${TX.leather}.)); gB=(n.xy*2.-1.)*1.5*fd(.0022)+(n2.xy*2.-1.)*.7; float cr=smoothstep(.45,.85,bl); c*=a.rgb*a.rgb*3.; c*=.72+.4*sm; c=mix(c,c*1.9+vec3(.045,.024,.01),max(wr*.85,cr*.22)); gK=.3; gKr=.36+.2*bl; }
 else if(${is('stitch')} float a=fract(p.y/.0062), t=smoothstep(0.,.1,a)*smoothstep(.84,.74,a)*smoothstep(.0011,.0007,abs(p.x)); c=mix(vec3(.05,.026,.014),c,t); }
 else if(${is('paper', 'sm')} c*=.93+.1*bl; }
 else if(${is('lens')} gK=1.; gKr=.02; c=vec3(.004,.006,.012); }
 else if(${is('line')} gK=.4; gKr=.2; }
 else if(${is('ceramic', 'bl')} gK=1.; gKr=.03; }
 else if(${is('rope', 'sm')} c*=.34+.8*abs(sin((p.x*1.5+p.y)*3.1416/.0062)); c*=.85+.3*sm; }
 else if(${is('bark', 'bl')} vec4 a=texture(uCol,vec3(p/.11,${TX.bark}.)), n=texture(uNrm,vec3(p/.11,${TX.bark}.)); gB=(n.xy*2.-1.)*1.7; c*=a.rgb*a.rgb*3.4*mix(.6,1.1,n.b); c*=.8+.4*bl; gK=.12; gKr=.45; }
 else if(${is('bore')} c=vec3(.004); }
 else if(${is('rifle', 'sm')} /* look down the barrel: six grooves turning once in twenty-five centimetres. p runs from -1 to 1 across the hole, and backwards on a disc that faces forwards. */ vec3 d=normalize(vRay); float r=gUnit; float sx=d.z>0.?-1.:1.; vec2 D=vec2(sx*d.x,d.y)/r; float a=dot(D,D), b=dot(p,D), t=a<1e-6?9.:(-b+sqrt(max(0.,b*b-a*(dot(p,p)-1.))))/a, z=abs(d.z)*t; vec2 h=p+D*t; float an=atan(h.y,h.x), g=sin(6.*an+z*150.), k=fd(.004); c=steel*mix(.7,mix(.28,1.05,smoothstep(-.25,.25,g)),k)*exp(-z/(r*5.5)); c*=1.-.6*smoothstep(.5,.0,g*g)*k*.6; gN=normalize(vec3(-h+vec2(-h.y,h.x)*cos(6.*an+z*150.)*.5*k,sign(-d.z)*.12)); gN.x*=sx; if(d.z<0.&&z>.198){ /* from behind, an empty one: daylight */ c=vec3(.62,.68,.70); gM=0.; gR=1.; gN=vec3(0.,.8,.6); } }
 else if(${is('hex', 'vn(vec2(length(p)*40.,3.))')} /* a socket screw. p runs from -1 to 1 across the head, and the bottom of the hole lies most of a radius down. */ float l=length(p), h=hexa(p), n=vn(vec2(l*26.,2.)); if(h<0.){ vec2 v=gDive*gUnit*.5; v*=min(1.,.42/max(length(v),1e-3)); vec2 q=p+v; float in2=hexa(q), wall=smoothstep(-.02,.04,in2); c*=mix(.05+.07*smoothstep(-.5,0.,in2),mix(.1,.34,clamp(.5-q.y*.8,0.,1.)),wall); gR=.5; } else { c*=.7+.3*n; c*=1.-.5*smoothstep(.93,1.,l); c*=1.+.5*smoothstep(.1,.03,h); gA=-.7; gB=normalize(p+1e-4)*(.8*smoothstep(.8,1.,l)-.5*smoothstep(.09,0.,h)); } }
 else if(${is('glass')} gK=1.; gKr=.02; vec3 V=normalize(vViewPosition), N=normalize(vNormal); float e=pow(max(0.,1.-abs(dot(N,V))),1.6); vec2 b=pit(vec2(p.x/.009,(p.y-uTime*.02)/.009)); c=mix(c,c*3.2+vec3(.05,.03,.02),e); c+=.10*smoothstep(.16,.1,b.x)*step(.62,b.y); }
/*MORE*/ else if(${is('etch')} /* struck into the metal and filled with paint: dark under its upper edge, bright on its lower one */ vec2 s=vec2(1.1/1024.,1.1/512.); float up=texture(uEtch,p+vec2(0.,s.y)).r, dn=texture(uEtch,p-vec2(0.,s.y)).r, lf=texture(uEtch,p-vec2(s.x,0.)).r, rt=texture(uEtch,p+vec2(s.x,0.)).r; gB=vec2(rt-lf,up-dn)*.9; c*=mix(.42,1.,smoothstep(.2,1.,up)); c*=.82+.3*sm; }
 { float cv=1.-gAo; c*=1.-cv*.5; gR=min(1.,gR+cv*.25*(1.-gM*.5)); }
 for(int i=0;i<4;i++) if(uOil[i].w>0.){ vec3 d=o-uOil[i].xyz; if(dot(d,d)<uOil[i].w*uOil[i].w*(f==${FIN.cork}?30.:1.4)&&f!=${FIN.etch}&&f!=${FIN.hex}&&f!=${FIN.line}){ if(f==${FIN.cork}){ /* years of the same palm */ float k=smoothstep(5.2,1.,length(d*vec3(1.,1.,.55))/uOil[i].w); c*=mix(vec3(1.),vec3(.66,.58,.5),k*(.6+.4*sm)); gR=mix(gR,.6,k*.7); gK=.18*k; gKr=.5; } else { vec2 k=print(f==${FIN.lens}||f==${FIN.ceramic}?d.xy:d.zy,uOil[i].w); if(f==${FIN.lens}){ gR=mix(gR,.4,k.y*.8); gKr=mix(gKr,.36,k.y*.85); c+=vec3(.012,.013,.012)*k.y; } else { gR=mix(gR,gM>.5?.2:.44,k.y*.55); c*=1.-.24*k.x*(1.-k.y*.6); } } } }
 for(int i=0;i<2;i++) if(uSoot[i].w>0.){ float d=length(o-uSoot[i].xyz)/uSoot[i].w, k=smoothstep(1.,.15,d+(sm-.5)*.7)*.82, foul=smoothstep(.42,.5,k); if(f!=${FIN.glow}&&f!=${FIN.lens}&&f!=${FIN.rifle}){ c=mix(c,vec3(.012,.011,.010),k); gR=mix(gR,.88,k); gM*=1.-foul; gK*=1.-k; } }
}
/** Look through the smoked side of a magazine at the brass inside. uMag: middle of the stack (y, z), half its height, and how far apart the rounds lie. */
void peer(vec3 o, vec3 d, inout vec3 c){
 float top=uMag.x+uMag.z, R=uMag.w*.52, t=.0012; bool hit=false; vec2 n=vec2(0.); float idx=0.; vec3 q=o; for(int i=0;i<14;i++){ q=o+d*t; float k=clamp(floor((top-q.y)/uMag.w),0.,max(0.,uRounds-1.)); float sd=mod(k,2.)*2.-1.; vec2 m=vec2(sd*.0034,top-(k+.5)*uMag.w); float l=length(q.xy-m)-R; if(l<.0003&&uRounds>.5){ hit=true; n=normalize(q.xy-m); idx=k; break; } t+=max(l,.0005); if(t>.05) break; }
 gR=.3; float fr=q.z-uMag.y; vec3 smoke=c; if(hit&&abs(fr)<.024){ float cop=smoothstep(-.0075,-.0085,fr), rim=smoothstep(.0205,.0212,fr)*smoothstep(.0226,.0219,fr); c=mix(vec3(.80,.56,.22),vec3(.72,.36,.2),cop)*(1.-rim*.75)*.62; gM=1.; gR=.24; gN=normalize(vec3(n,cop*-.5)); } else { float fl=top-uRounds*uMag.w; c=q.y<fl&&q.y>fl-.007?vec3(.42,.1,.06):vec3(.012,.013,.016); gN=vec3(0.); gR=.8; /* the spring: nine turns of steel wire, squeezed into whatever room the rounds leave it */ float bot=uMag.x-uMag.z, pt=max(.0012,(fl-.007-bot)/9.); for(int j=0;j<2;j++){ float x0=j==0?-.0062:.0062, u=(x0-o.x)/(abs(d.x)<1e-4?1e-4:d.x); vec3 w=o+d*u; if(u>0.&&u<.06&&w.y<fl-.006&&w.y>bot&&abs(w.z-uMag.y)<.0165){ float v=(w.y-bot)/pt+(w.z-uMag.y)*(j==0?14.:-14.), a=(fract(v)-.5)*pt; if(abs(a)<.0007){ c=vec3(.5,.5,.48)*(j==0?1.:.7); gM=1.; gR=.28; gN=normalize(vec3(sign(-d.x),a/.0009,0.)); break; } } } } c=mix(c,smoke,.24); gK=1.; gKr=.09; }`;

/** A number the way a shader wants it. */
const n = (x: number) => x.toFixed(5);
export type Hard = THREE.MeshPhysicalMaterial & { u: { uBend: { value: THREE.Vector4 }; uPart: { value: THREE.Matrix4[] }; uSoot: { value: THREE.Vector4[] }; uOil: { value: THREE.Vector4[] }; uMag: { value: THREE.Vector4 }; uRounds: { value: number }; uSag: { value: number } } };
/** 1 when the picture is drawn with several samples per pixel, so that fine print can fade at its edges. */
export const SOFT = { value: 1 };
/** The number of parts of one model that can move by themselves. */
export const MOVING = 12;
/** Surfaces somebody else brings along: declarations, heights, a branch for each finish, what to cut away, and light of their own. */
export interface More { key: string; pars: string; relief: string; finish: string; /** Those that hardly slope along their own second direction. */ grain: readonly number[]; /** Those with nothing clear on top and no way that they were brushed. */ bare: readonly number[]; cut: string; light: string; uniforms: Record<string, THREE.IUniform> }
/** `only`: everything drawn with it has this one finish, which makes a much smaller program, for things that fill the screen. */
export function hard(o: { fp?: boolean; bend?: boolean; more?: More; only?: number } = {}): Hard {
  const bare = !!o.more?.bare.includes(o.only ?? -1), m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 1, metalness: 1, clearcoat: bare ? 0 : 1, clearcoatRoughness: .1, anisotropy: bare ? 0 : .5, alphaToCoverage: true }) as unknown as Hard; m.u = { uBend: { value: new THREE.Vector4(0, 0, 1, 0) }, uPart: { value: Array.from({ length: MOVING }, () => new THREE.Matrix4()) }, uSoot: { value: [new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0)] /* a new Vector4 has 1 at the end, which would be soot everywhere */ }, uOil: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) }, uMag: { value: new THREE.Vector4(0, 0, .05, .009) }, uRounds: { value: 99 }, uSag: { value: 0 } };
  m.customProgramCacheKey = () => `hard${o.fp ? 'f' : ''}${o.bend ? 'b' : ''}${o.more?.key ?? ''}${o.only ?? ''}`; const M = o.more, H = M ? GLSL_HEIGHT.replace('float hgt(int f, vec2 p){', `${M.relief}\nfloat hgt(int f, vec2 p){ if(f>63) return hgtMore(f,p);`) : GLSL_HEIGHT, F = (o.only === undefined ? '#define DIVE dive(p);\n#define BLOTCH f3(o*34.)\n#define SMEAR f3(o*120.+3.)\n' : /* flat boards: the same stains, worked out on the flat */ '#define DIVE\n#define BLOTCH (vn(p*34.)*.64+vn(p*77.+5.)*.36)\n#define SMEAR (vn(p*120.+3.)*.64+vn(p*270.+8.)*.36)\n') + (M ? GLSL_FINISH.replace('/*MORE*/', M.finish) : GLSL_FINISH);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, m.u, M?.uniforms, { uEtch: { value: etched() }, uSoft: SOFT });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 aT; attribute float aSway; varying vec3 vT,vWP,vObj,vRay; varying float vAo; uniform mat4 uPart[${MOVING}]; uniform float uSag; uniform vec4 uBend;`)
      .replace('#include <beginnormal_vertex>', `mat4 pm=uPart[int(floor(aSway+.001))]; vAo=clamp(1.-fract(aSway+.001)/.9,0.,1.); vec3 objectNormal=mat3(pm)*normal;
#ifdef USE_TANGENT
 vec3 objectTangent=vec3(tangent.xyz);
#endif`)
      .replace('#include <begin_vertex>', `vT=aT; vObj=position; vRay=position-(inverse(modelMatrix*pm)*vec4(cameraPosition,1.)).xyz; vec3 transformed=(pm*vec4(position,1.)).xyz;
${o.bend ? `if(abs(aT.z-${FIN.line}.)<.5) transformed.y-=uSag*aT.y; { vec3 p=transformed; float L=uBend.z, z0=-L*.06, d=z0-p.z; if(d>0.){ float k=clamp(d/L,0.,1.), ay=uBend.y*k, ax=uBend.x*k; transformed=vec3(p.x*cos(ay)-d*sin(ay*.6),p.y*cos(ax)-d*sin(ax*.6),z0-d*cos(ay*.6)*cos(ax*.6)); if(uBend.w>=0.) transformed.y+=${n(RIPPLE.size)}*(.35+.65*k)*smoothstep(0.,1.,k*6.)*smoothstep(0.,1.,(uBend.w*${n(RIPPLE.speed)}-k)*5.)*exp(-uBend.w*${n(RIPPLE.die)})*sin(k*${n(RIPPLE.waves)}-uBend.w*${n(RIPPLE.turn)}); } }` : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
${o.fp ? 'gl_Position.z=(gl_Position.z+gl_Position.w)*.05-gl_Position.w;' : ''}`).replace('#include <fog_vertex>', '#include <fog_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler2DArray; uniform sampler2DArray uCol, uNrm; uniform float uTime,uSoft; uniform vec3 uRim; uniform mat3 normalMatrix; varying vec3 vT,vWP,vObj,vRay; varying float vAo;
${GLSL_GLOW} ${GLSL_BUMP} ${NOISE}`)
      .replace('#include <normal_pars_fragment>', `#include <normal_pars_fragment>\nuniform sampler2D uEtch;\n${M?.pars ?? ''}\n${H}\n${F}`)
      .replace('#include <color_fragment>', `${o.only === undefined ? 'int gF=int(vT.z+.5);' : `const int gF=${o.only};`} gPx=max(length(dFdx(vObj)),length(dFdy(vObj))); gAo=vAo; gN=vec3(0.); gB=vec2(0.); if(gF==${FIN.etch}){ float a=texture(uEtch,vT.xy).r; if(uSoft>.5){ a=clamp((a-.12)*1.9,0.,1.); if(a<.1) discard; diffuseColor.a=a; } else if(a<.36) discard; }
${M?.cut ?? ''}
float gE=clamp((1.-length(vNormal))*3.6,0.,1.); vec3 gC=vColor.rgb; finish(gF,vT.xy,vObj,gE,gC); if(gF==${FIN.smoke}) peer(vObj,normalize(vRay),gC); diffuseColor.rgb*=gC;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;')
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace(/vUv(?=\s)/g, 'vT.xy'))
      .replace('#include <normal_fragment_maps>', `{ vec2 p=vT.xy; float e=max(gPx*.7,.00011); /* round a loop whose end the compiler cannot know: written out three times, the formula is six times as slow, because the chip runs out of registers */ vec3 hh=vec3(0.); int K=uTime>-1.?${M?.grain.includes(o.only ?? -1) ? 2 : 3}:1; for(int k=0;k<K;k++) hh[k]=hgt(gF,p+vec2(k==1?e:0.,k==2?e:0.)); vec2 b=gB-(hh.yz-hh.x)/e; if(dot(b,b)>0.) normal=bumpN(normal,-vViewPosition,p,clamp(b,-1.2,1.2)); if(dot(gN,gN)>.1) normal=normalize(normalMatrix*gN); }`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
${bare ? '' : `material.clearcoat=gK; material.clearcoatRoughness=clamp(gKr+geometryRoughness,.02,1.); material.anisotropy=abs(gA); material.alphaT=mix(pow2(material.roughness),1.,pow2(material.anisotropy)); if(gA<0.){ material.anisotropyT=tbn[1]; material.anisotropyB=-tbn[0]; } else { material.anisotropyT=tbn[0]; material.anisotropyB=tbn[1]; } if(dot(material.anisotropyB,material.anisotropyB)<1e-6) material.anisotropyB=normalize(cross(normal,abs(normal.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))); /* a flat end has no way of its own */`}`)
      .replace('#include <aomap_fragment>', `{ vec3 Ve=geometryViewDir; float ao=mix(.3,1.,gAo); ${o.fp ? '/* the real ground, sea and sky are in the reflection already */' : `/* the sky is above and the ground is dark: that edge in the reflection is what makes metal look like metal */
 float hz=mix(.16,1.,smoothstep(-.32,.1,inverseTransformDirection(reflect(-Ve,normal),viewMatrix).y)), hc=mix(.16,1.,smoothstep(-.32,.1,inverseTransformDirection(reflect(-Ve,nonPerturbedNormal),viewMatrix).y));`}
 reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=ao*${o.fp ? '1.5' : 'hz*1.35'}; ${bare ? '' : `clearcoatSpecularIndirect*=ao*${o.fp ? '1.4' : 'hc*1.2'}; clearcoatSpecularDirect=min(clearcoatSpecularDirect,vec3(1.9));`}
 reflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(2.4));
 for(int i=0;i<5;i++){ vec3 d=uGlow[i].xyz-vWP; float l=length(d); if(l<uGlow[i].w){ float k=1.-l/uGlow[i].w; k*=k; vec3 Lv=normalize((viewMatrix*vec4(d,0.)).xyz), H=normalize(Lv+Ve); float nl=max(dot(normal,Lv),0.), nh=max(dot(normal,H),0.), a=max(material.roughness*material.roughness,.004), q=nh*nh*(a*a-1.)+1., D=min(a*a/(3.1416*q*q),60.), ck=pow(max(dot(nonPerturbedNormal,H),0.),900.)*9.*gK; reflectedLight.directDiffuse+=uGlowC[i]*k*(.35+.65*nl)*material.diffuseContribution*.6; reflectedLight.directSpecular+=uGlowC[i]*k*(nl*D*.25*material.specularColorBlended+ck*.12); } }
 ${bare ? '' : `/* threads shine across their run, so the weave lights up in turn as the thing is tilted */ if(dot(gTh,gTh)>.01){ vec3 T=normalize(tbn[0]*gTh.x+tbn[1]*gTh.y); float gl=0.; vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
#if NUM_DIR_LIGHTS > 0
 { vec3 H=normalize(directionalLights[0].direction+Ve); float d=dot(T,H); reflectedLight.directSpecular+=directionalLights[0].color*pow(max(0.,1.-d*d),46.)*max(0.,dot(nonPerturbedNormal,directionalLights[0].direction)+.15)*.055*length(gTh)*(gC*2.+.12); }
#endif
 { vec3 H=normalize(up*.8+Ve); float d=dot(T,H); gl=pow(max(0.,1.-d*d),24.); reflectedLight.indirectSpecular+=uRim*gl*.34*length(gTh)*(gC*1.6+.1)*ao; } }
 /* many coats on the glass: it throws back magenta when you look straight at it and green when you look along it */ if(gF==${FIN.lens}){ float e=1.-clamp(dot(nonPerturbedNormal,Ve),0.,1.); /* dished: every spot of it looks at another part of the sky */ vec2 q=(vObj.xy-vec2(0.,.15))/.019; vec3 Rv=inverseTransformDirection(reflect(-Ve,normalize(nonPerturbedNormal+vec3(q*.42,0.))),viewMatrix), R2=inverseTransformDirection(reflect(-Ve,normalize(nonPerturbedNormal-vec3(q*.9,0.))),viewMatrix); float sky1=smoothstep(-.05,.5,Rv.y), sky2=smoothstep(.1,.35,R2.y)*smoothstep(.75,.45,R2.y), r=length(q); vec3 mag=vec3(.62,.05,.42), eme=vec3(.03,.6,.24); totalEmissiveRadiance+=uRim*(mag*sky1*(.10+.5*e)*smoothstep(1.05,.2,r)+eme*(sky2*.34+.16*smoothstep(.45,1.,r+e*.4))); clearcoatSpecularIndirect*=mix(mag,eme,smoothstep(.3,.9,r))*1.4+.12; reflectedLight.indirectSpecular*=.2; }
 `} float eg=1.-clamp(dot(normal,Ve),0.,1.); totalEmissiveRadiance+=(gC*.35+.03)*uRim*pow(eg,3.4)*ao; if(gF==${FIN.glow}) totalEmissiveRadiance+=vColor.rgb; if(gF==${FIN.line}) totalEmissiveRadiance+=vColor.rgb*.22; ${M?.light ?? ''} }`);
    air(s); if (o.fp) { lookAround(s); striped(s); } if (!M) cold(s);
  }; return m;
}
/** Turn a finished model into something to draw: works out how much sky each corner can see, and stores that beside the number of the part it belongs to. */
export function forge(g: Geo, S = .007): THREE.BufferGeometry {
  const P = g.pos, N = g.nor, n = P.length / 3, lo = [1e9, 1e9, 1e9]; for (let i = 0; i < P.length; i++) lo[i % 3] = Math.min(lo[i % 3]!, P[i]!); const cell = new Set<number>(), key = (x: number, y: number, z: number) => (Math.floor((x - lo[0]!) / S) + 8) + (Math.floor((y - lo[1]!) / S) + 8) * 1024 + (Math.floor((z - lo[2]!) / S) + 8) * 1048576;
  for (let i = 0; i < P.length; i += 9) { const v = (a: number, b: number, c: number) => cell.add(key(P[i]! * a + P[i + 3]! * b + P[i + 6]! * c, P[i + 1]! * a + P[i + 4]! * b + P[i + 7]! * c, P[i + 2]! * a + P[i + 5]! * b + P[i + 8]! * c)), e = Math.max(Math.hypot(P[i]! - P[i + 3]!, P[i + 1]! - P[i + 4]!, P[i + 2]! - P[i + 5]!), Math.hypot(P[i]! - P[i + 6]!, P[i + 1]! - P[i + 7]!, P[i + 2]! - P[i + 8]!), Math.hypot(P[i + 6]! - P[i + 3]!, P[i + 7]! - P[i + 4]!, P[i + 8]! - P[i + 5]!)), k = Math.min(60, Math.max(1, Math.ceil(e / S))); for (let a = 0; a <= k; a++) for (let b = 0; b <= k - a; b++) v(a / k, b / k, (k - a - b) / k); }
  const was = [...g.swy], shade = new Map<string, number>(); for (let i = 0; i < n; i++) { const x = P[i * 3]!, y = P[i * 3 + 1]!, z = P[i * 3 + 2]!, a = N[i * 3]!, b = N[i * 3 + 1]!, c = N[i * 3 + 2]!, id = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)},${a.toFixed(1)},${b.toFixed(1)},${c.toFixed(1)}`; let o = shade.get(id); if (o === undefined) { o = 0; /* the way out, and four ways leaning over */ const ux = Math.abs(b) < .9 ? c : 0, uy = Math.abs(b) < .9 ? 0 : -c, uz = Math.abs(b) < .9 ? -a : b, l = Math.hypot(ux, uy, uz) || 1, U1 = [ux / l, uy / l, uz / l], V1 = [b * U1[2]! - c * U1[1]!, c * U1[0]! - a * U1[2]!, a * U1[1]! - b * U1[0]!]; for (const [p, q, w] of [[0, 0, 1], [1, 0, .8], [-1, 0, .8], [0, 1, .8], [0, -1, .8]] as const) for (let s = 1; s < 6; s++) { const f = S * (.8 + s * .95), dx = a + p * U1[0]! + q * V1[0]!, dy = b + p * U1[1]! + q * V1[1]!, dz = c + p * U1[2]! + q * V1[2]!, m = f / Math.hypot(dx, dy, dz); if (cell.has(key(x + a * S * .9 + dx * m, y + b * S * .9 + dy * m, z + c * S * .9 + dz * m))) { o += w * (1 - (s - 1) / 6) / 4.2; break; } } o = Math.min(.9, o); shade.set(id, o); } g.swy[i] = Math.round(was[i]!) + o * .9; }
  const r = g.build(); g.swy = was; return r;
}
