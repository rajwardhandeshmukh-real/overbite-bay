// What the things on the dock are made of when you stop for lunch: old planks, rust, waxed paper, a cold can, a till receipt. The same light and the same method as the hardware (steel.ts), with surfaces of its own.
import * as THREE from 'three';
import { paint, type Geo, type Tf } from './geo.ts';
import { PINS } from '../dom.ts';
import { FIN, hard, type Hard, type More } from './steel.ts';
/** Numbers for the texture slot of a model, after those of the hardware. */
export const SURF = { plank: 64, rust: 65, flake: 66, wax: 67, can: 68, slip: 69, ink: 70, card: 71, lcd: 72, gold: 73, shell: 74, badge: 75, felt: 76, ice: 77 } as const;
/** Measured like the hardware: how rough from its smoothest to its roughest spot, and whether it conducts. */
export const TABLE: Record<keyof typeof SURF, { r: readonly [number, number]; m: 0 | 1 }> = { plank: { r: [.44, .92], m: 0 }, rust: { r: [.8, .96], m: 0 }, flake: { r: [.42, .88], m: 0 }, wax: { r: [.34, .5], m: 0 }, can: { r: [.06, .3], m: 0 }, slip: { r: [.5, .68], m: 0 }, ink: { r: [.55, .75], m: 0 }, card: { r: [.5, .66], m: 0 }, lcd: { r: [.12, .2], m: 0 }, gold: { r: [.12, .3], m: 1 }, shell: { r: [.3, .45], m: 0 }, badge: { r: [.4, .5], m: 0 }, felt: { r: [.88, .97], m: 0 }, ice: { r: [.05, .34], m: 0 } };
const S = SURF, R = (k: keyof typeof SURF, u: string) => { const { r, m } = TABLE[k]; return `gM=${m}.; gR=mix(${r[0].toFixed(3)},${r[1].toFixed(3)},clamp(${u},0.,1.));`; };
type Box = readonly [number, number, number, number];
/** Printing that never changes, on a sheet of 1024 by 1024: x, y, width, height. */
export const PRINT = { can: [0, 0, 1024, 440], sand: [0, 444, 520, 190], book: [524, 444, 340, 236], quit: [868, 444, 156, 78], lid: [0, 640, 520, 150], front: [0, 794, 520, 60], coaster: [0, 860, 164, 164], pinA: [168, 860, 120, 120], pinB: [292, 860, 120, 120], pinC: [416, 860, 120, 120], radio: [540, 860, 300, 62], bait: [540, 690, 480, 160] } as const satisfies Record<string, Box>;
/** Printing that says what is going on, on a sheet of 640 by 768. */
export const LIVE = { slip: [0, 0, 384, 752], lcd: [392, 0, 240, 84], badge: [392, 92, 240, 352], lesson: [392, 452, 240, 144] } as const satisfies Record<string, Box>;
const DISP = 'Overbite, "Arial Black", Arial, sans-serif', PLAIN = 'Arial, Helvetica, sans-serif';
/** Words that shrink to fit. */
export function say(c: CanvasRenderingContext2D, s: string, x: number, y: number, w: number, px: number, font: string, col: string, o: { al?: CanvasTextAlign; w?: string; sp?: string } = {}) { c.save(); c.font = `${o.w ?? '400'} ${px}px ${font}`; (c as unknown as { letterSpacing: string }).letterSpacing = o.sp ?? '0px'; c.textBaseline = 'middle'; c.textAlign = o.al ?? 'center'; c.fillStyle = col; const m = c.measureText(s).width || 1, k = Math.min(1, w / m); c.translate(x, y); c.scale(k, 1); c.fillText(s, 0, 0); c.restore(); }
function sheetOf(): THREE.CanvasTexture {
  const t = paint(1024, 1024, c => {
    c.clearRect(0, 0, 1024, 1024); const at = (b: Box, f: (x: number, y: number, w: number, h: number) => void) => { c.save(); c.beginPath(); c.rect(...(b as [number, number, number, number])); c.clip(); f(...(b as [number, number, number, number])); c.restore(); };
    /* the can: the name twice, so that it faces you whichever way it was put down */
    at(PRINT.can, (x, y, w, h) => { c.fillStyle = '#a8412b'; c.fillRect(x, y, w, h); c.fillStyle = '#d9a64a'; c.fillRect(x, y + h * .74, w, h * .26); c.fillStyle = '#efe3c4'; c.beginPath(); for (let i = 0; i <= 64; i++) c.lineTo(x + w * i / 64, y + h * .74 + Math.sin(i / 64 * Math.PI * 8) * 13); for (let i = 64; i >= 0; i--) c.lineTo(x + w * i / 64, y + h * .74 + 15 + Math.sin(i / 64 * Math.PI * 8) * 13); c.fill(); for (const k of [0, 1]) { const m = x + w * (k ? 0 : .5), put = (u: number) => { c.save(); c.translate(u, 0); c.strokeStyle = '#efe3c4'; c.lineWidth = 7; c.beginPath(); c.arc(0, y + 74, 40, 0, 7); c.stroke(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.beginPath(); c.moveTo(Math.cos(a) * 40, y + 74 + Math.sin(a) * 40); c.lineTo(Math.cos(a) * 54, y + 74 + Math.sin(a) * 54); c.lineWidth = 15; c.stroke(); } c.fillStyle = '#efe3c4'; c.beginPath(); c.arc(0, y + 74, 14, 0, 7); c.fill(); say(c, 'Settings', 0, y + 190, 292, 96, DISP, '#f4ead0'); say(c, 'adjust to taste', 0, y + 258, 260, 32, PLAIN, '#f0cf9c', { w: 'italic 700' }); say(c, '330 ml of preferences', 0, y + h * .905, 260, 25, PLAIN, '#4c1f12', { w: '700' }); c.restore(); }; put(m); if (k) put(m + w); } });
    at(PRINT.sand, (x, y, w, h) => { c.fillStyle = '#e9dfc2'; c.fillRect(x, y, w, h); c.strokeStyle = '#8d3a2a'; c.lineWidth = 5; c.strokeRect(x + 11, y + 11, w - 22, h - 22); say(c, 'Back to work', x + w / 2, y + 82, w - 60, 86, DISP, '#2a2018'); say(c, 'Egg. Probably', x + w / 2, y + 146, w - 80, 34, PLAIN, '#8d3a2a', { w: 'italic 700' }); });
    at(PRINT.book, (x, y, w, h) => { c.fillStyle = '#33524c'; c.fillRect(x, y, w, h); c.fillStyle = '#284039'; c.fillRect(x, y, 30, h); c.strokeStyle = '#d8c48a'; c.lineWidth = 3; c.strokeRect(x + 44, y + 14, w - 58, h - 28); say(c, 'How to play', x + 187, y + 92, 250, 66, DISP, '#ecdca8'); say(c, 'Staff handbook, 9th attempt', x + 187, y + 150, 246, 24, PLAIN, '#d8c48a', { w: 'italic 700' }); say(c, 'Do not feed to fish', x + 187, y + 186, 230, 20, PLAIN, '#a9b793', { w: '700' }); });
    at(PRINT.quit, (x, y, w, h) => { c.fillStyle = '#e4d8b4'; c.fillRect(x, y, w, h); c.strokeStyle = '#7c2f2a'; c.lineWidth = 4; c.strokeRect(x + 5, y + 5, w - 10, h - 10); say(c, 'Quit', x + w / 2, y + h / 2 + 2, w - 26, 62, DISP, '#7c2f2a'); });
    at(PRINT.lid, (x, y, w, h) => { say(c, 'Lunch break', x + w / 2, y + h / 2, w - 12, 128, DISP, '#fff', { sp: '2px' }); c.globalCompositeOperation = 'destination-out'; /* the bridges a stencil needs */ for (let i = 0; i < 9; i++) c.fillRect(x + 34 + i * 57, y, 5, h); });
    at(PRINT.front, (x, y, w, h) => { say(c, 'PROPERTY OF OVERBITE BAY', x + w / 2, y + h / 2, w - 10, 44, PLAIN, '#fff', { w: '900', sp: '3px' }); });
    at(PRINT.coaster, (x, y, w) => { const r = w / 2; c.translate(x + r, y + r); c.fillStyle = '#b48a55'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.strokeStyle = '#6d3a24'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, r - 8, 0, 7); c.stroke(); const s = [...'ACHIEVEMENTS']; c.font = `900 19px ${PLAIN}`; const wide = s.map(q => c.measureText(q).width + 3.5), all = wide.reduce((a, b) => a + b, 0); let at = -all / 2; s.forEach((q, i) => { c.save(); c.rotate(-(at + wide[i]! / 2) / (r - 21)); say(c, q, 0, r - 21, 40, 19, PLAIN, '#4c2415', { w: '900' }); c.restore(); at += wide[i]!; }); });
    (['pinA', 'pinB', 'pinC'] as const).forEach((k, i) => at(PRINT[k], (x, y, w) => { const r = w / 2; c.translate(x + r, y + r); const [col, art] = PINS[(['fish', 'crown', 'tooth'] as const)[i]!]; c.fillStyle = col; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); if (typeof Path2D !== 'undefined') { c.scale(w / 72, w / 72); c.translate(-32, -32); c.strokeStyle = c.fillStyle = '#efe6cb'; c.lineWidth = 4; c.lineJoin = c.lineCap = 'round'; const p = new Path2D(art); c.globalAlpha = .28; c.fill(p); c.globalAlpha = 1; c.stroke(p); } }));
    at(PRINT.radio, (x, y, w, h) => { c.fillStyle = '#16191a'; c.fillRect(x, y, w, h); say(c, 'Friends', x + w / 2, y + h / 2 + 1, w - 20, 52, DISP, '#efe6cb'); });
    at(PRINT.bait, (x, y, w, h) => { c.fillStyle = '#d9cfb2'; c.fillRect(x, y, w, h); say(c, 'LIVE BAIT', x + w / 2, y + 56, w - 30, 64, PLAIN, '#7c2f2a', { w: '900' }); say(c, 'The bait has asked for privacy', x + w / 2, y + 116, w - 30, 30, PLAIN, '#3a2d22', { w: 'italic 700' }); });
  }); t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; return t;
}
const n5 = (x: number) => x.toFixed(5), can = PRINT.can;
/** Heights, for the grain of wood, scale on rust, chipped paint and drops of water. */
const RELIEF = `
vec3 crum(vec2 p){ vec2 i=floor(p), f=p-i, t=vec2(0.); float a=9.,b=9.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=vec2(float(x),float(y)), o=h22(i+g), d=g+o-f; float l=dot(d,d); if(l<a){ b=a; a=l; t=o; } else if(l<b) b=l; } return vec3(h22(t*97.)-.5,sqrt(b)-sqrt(a)); }
/* weathered timber: soft wood washed out between hard rings, which wander and bow round the knots. x the broad rings, y the fine ones. Where the rings have wandered to (gBow) and how much of a knot there is (gKnot) changes so slowly that one answer does for a whole pixel */
float gBow, gKnot; void grow(vec2 p){ vec2 k=pit(p/vec2(.17,.31)+3.); float on=step(.55,k.y), kd=k.x*on+(1.-on); gKnot=on*smoothstep(.075,.035,kd); gBow=(vn(vec2(p.x*7.,p.y*1.9))-.5)*.013+(vn(vec2(p.x*31.,p.y*9.))-.5)*.0026+on*.014*smoothstep(.28,.03,kd); }
vec2 wood(vec2 p){ float x=p.x+gBow; return vec2(smoothstep(.24,.72,vn(vec2(x*330.,p.y*4.))),vn(vec2(x*1150.,p.y*26.))); }
float flk(vec2 p){ return vn(p*vec2(34.,12.))*.5+vn(p*vec2(120.,50.))*.32+vn(p*vec2(430.,200.))*.18; }
float crk(vec2 p){ return smoothstep(.72,.8,vn(vec2(p.x*76.+gBow*76.,p.y*1.7)))*smoothstep(.35,.6,vn(vec2(p.x*9.,p.y*6.))); }
float dew(vec2 p){ vec2 a=pit(p/vec2(.0062,.0068)), b=pit(p/.0025+7.); float r=.14+.28*a.y, s=.18+.22*b.y; return max(step(.38,a.y)*sqrt(max(0.,r*r-a.x*a.x))*.0046,step(.42,b.y)*sqrt(max(0.,s*s-b.x*b.x))*.0019); }
float hgtMore(int f, vec2 p){
 if(f==${S.plank}){ vec2 g=wood(p); return .00042*g.x+.00026*g.y*fd(.0022)-.0012*crk(p); }
 if(f==${S.rust}) return .00030*vn(p*190.)*fd(.004)+.00018*vn(p*560.)*fd(.0018);
 if(f==${S.flake}) return -.00034*smoothstep(.555,.6,flk(p))+.00016*vn(vec2((p.x+gBow)*320.,p.y*13.));
 if(f==${S.can}) return dew(p);
 if(f==${S.gold}){ vec2 g=p/vec2(.0034,.0030); g.x+=.5*mod(floor(g.y),2.); vec2 q=fract(g)-vec2(.5,.9); return .00016*smoothstep(.78,.5,length(q))*fd(.003); }
 if(f==${S.shell}){ vec2 a=pit(p/.0042); return .00028*smoothstep(.36,.05,a.x)*step(.4,a.y)*fd(.003)+.00012*vn(p*300.); }
 if(f==${S.felt}) return .00012*vn(p*900.);
 return 0.; }`;
const FINISH = `
 else if(f==${S.plank}){ grow(p); vec2 W=wood(p); float g=W.x, g2=W.y, ck=crk(p); c*=mix(.34,1.16,g*.55+smoothstep(.25,.8,g2)*.45); c=mix(c,c*vec3(.40,.30,.24),gKnot); c*=1.-.85*ck; c=mix(c,c*vec3(.70,.88,.64),smoothstep(.5,.8,bl)*.45); /* rust that has run out of the nails, along the grain */ { vec2 n=vec2(abs(fract(o.x/.151+.5)-.5)*.151-.043,min(abs(o.z-.12),abs(o.z+.42))); float st=smoothstep(.016,.002,length(n*vec2(1.,.42))+(g-.5)*.006); c=mix(c,c*vec3(.62,.34,.20),st*.8); } float wet=smoothstep(.5,.6,vn(o.xz*vec2(8.,5.)+2.)*.62+vn(o.xz*vec2(21.,13.)+7.)*.38+.1*(.5-g)); c*=1.-.5*wet; ${R('plank', '(1.-wet)*(.76+.24*sm)')} }
 else if(f==${S.rust}){ float q=f3(o*95.), t=vn(p*420.); c=mix(vec3(.105,.040,.018),vec3(.27,.105,.034),smoothstep(.25,.75,q)); c=mix(c,vec3(.40,.19,.065),smoothstep(.62,.8,sm)*.7); c*=.55+.7*t; ${R('rust', 'sm*.7+.4*t')} float b=bare*step(bl,.62); c=mix(c,steel*.55,b); gR=mix(gR,.34+.1*sm,b); if(b>0.) gM=b; }
 else if(f==${S.flake}){ float k=flk(p)+ed*.2+(bl-.5)*.24, off=edge(smoothstep(.555,.6,k)), rim=smoothstep(.5,.555,k)*(1.-off); grow(p); vec2 W=wood(p); float g=W.x; c*=.8+.34*bl; c*=1.-.30*smoothstep(.62,.72,vn(vec2(p.x*420.,p.y*13.)))*fd(.0026)*(1.-off); c=mix(c,c*.8+vec3(.05),smoothstep(.5,.8,sm)*.4); c*=1.-.3*rim; vec3 wd=vec3(.19,.15,.115)*mix(.32,1.35,W.x*.5+W.y*.5); c=mix(c,wd,off); ${R('flake', 'mix(sm*.4,.8+.2*g,off)')} }
 else if(f==${S.wax}){ vec3 a=crum(p/.034), b=crum(p/.0135+4.); gB=a.xy*.62+b.xy*.34*fd(.006); float cr=smoothstep(.07,0.,a.z)*.7+smoothstep(.09,0.,b.z)*.35*fd(.006); vec2 s=step(.5,fract(p/.0125)); c=mix(c,vec3(.50,.13,.10),(s.x+s.y)*.17*fd(.007)); c=mix(c,c*vec3(.80,.70,.50),smoothstep(.44,.72,bl)); c=mix(c,c*1.2+.02,cr*.4); ${R('wax', 'sm+cr*.4')} gK=.28; gKr=.26; }
 else if(f==${S.can}){ float d=dew(p), on=step(1e-5,d), run=smoothstep(.7,.78,vn(vec2(p.x*250.,p.y*5.))); vec2 q=vec2(atan(o.x,o.z)/6.2832+.5,(o.y-.0085)/.1025); vec3 t=textureGrad(uPrint,vec2(q.x,1.-(${n5(can[3] / 1024)}*(1.-clamp(q.y,0.,1.)))),vec2(dFdx(o.x)+dFdx(o.z),0.)*4.8,vec2(0.,dFdy(o.y))*4.2).rgb; c=t; c*=mix(1.,.8,on); ${R('can', 'on>.5?0.:.6+.4*sm')} gK=1.; gKr=on>.5?.02:mix(.34,.1,run); }
 else if(f==${S.slip}){ vec3 t=texture(uLive,p).rgb; vec2 q=vec2(p.x*.2,p.y*.24); vec3 a=crum(q/.052), b=crum(q/.02+2.); gB=a.xy*.20+b.xy*.09; float fold=smoothstep(.0035,0.,abs(q.y-.128)); c=t*(.95+.1*a.x)*(1.-.07*smoothstep(.05,0.,a.z)); c*=1.-.25*fold; c=mix(c,c*vec3(.82,.72,.5),smoothstep(.5,.72,bl)*.6); ${R('slip', 'sm')} }
 else if(f==${S.ink}){ ${R('ink', 'sm')} c*=.8+.3*sm; }
 else if(f==${S.card}){ c=texture(uPrint,p).rgb; c=mix(c,c*.7+vec3(.09,.08,.06),smoothstep(.6,.78,sm)*.5); c*=.86+.24*bl; ${R('card', 'sm')} gK=.14; gKr=.4; }
 else if(f==${S.lcd}){ c=texture(uLive,p).rgb; ${R('lcd', 'sm')} gK=1.; gKr=.05; }
 else if(f==${S.badge}){ c=texture(uLive,p).rgb; ${R('badge', 'sm')} gK=.9; gKr=.08+.22*smoothstep(.55,.75,sm); }
 else if(f==${S.gold}){ c*=.86+.2*bl; { vec2 q=p/vec2(.0034,.0030); q.x+=.5*mod(floor(q.y),2.); c*=mix(.62,1.,smoothstep(.62,.5,length(fract(q)-vec2(.5,.9)))); } ${R('gold', 'sm+sc*.5')} }
 else if(f==${S.shell}){ c*=.74+.5*bl; c=mix(c,c*vec3(1.25,1.2,1.1)+.03,smoothstep(.3,.05,pit(p/.0042).x)*.35); ${R('shell', 'sm')} gK=.8; gKr=.14; }
 else if(f==${S.ice}){ float q=f3(o*88.), h=smoothstep(.42,.7,q); c*=mix(vec3(.34,.47,.52),vec3(1.05),h); c=mix(c,vec3(.86,.93,.95),ed*.55); ${R('ice', 'h*.8+.2*sm')} gK=1.; gKr=.04+.14*h; }
 else if(f==${S.felt}){ c*=.8+.35*sm; ${R('felt', 'sm')} }`;
/** What covers much of the picture gets a program of its own, with one formula in it instead of all of them: that is several times as quick. */
export const OWN: readonly number[] = [S.plank, S.flake, S.rust, S.wax, S.can, S.slip, S.card, S.badge, S.ice, FIN.paint, FIN.brushed, FIN.poly, FIN.leather];
/** The stuff everything on the dock is made of: first the one that can be anything, then those that are one thing, in the order of OWN. */
export interface Ware { all: Hard[]; live: THREE.CanvasTexture; dispose(): void }
export function ware(): Ware {
  const live = paint(640, 768, () => {}, true); live.anisotropy = 8; const print = sheetOf(),  more: More = { grain: [S.plank, S.flake], bare: [S.plank, S.flake, S.rust], key: 'table', pars: `uniform sampler2D uPrint, uLive;`, relief: RELIEF, finish: FINISH, uniforms: { uPrint: { value: print }, uLive: { value: live } },
    cut: `if(gF==${S.ink}){ float a=texture(uPrint,vT.xy).a*smoothstep(.16,.34,vn(vObj.xz*420.+vObj.y*300.)*.45+f3(vObj*60.)*.55); if(uSoft>.5){ a=clamp((a-.12)*1.6,0.,1.); if(a<.1) discard; diffuseColor.a=a; } else if(a<.4) discard; } if(gF==${S.card}&&texture(uPrint,vT.xy).a<.5) discard;`, light: `if(gF==${S.lcd}) totalEmissiveRadiance+=gC*.28; if(gF==${S.shell}) totalEmissiveRadiance+=gC*gC*.35; if(gF==${S.ice}) totalEmissiveRadiance+=gC*.10; if(gF==${S.wax}) reflectedLight.directDiffuse*=1.12;` }, mk = (only?: number) => { const m = hard({ more, only }); m.side = THREE.FrontSide; return m; }, all = [mk(), ...OWN.map(f => mk(f))]; return { all, live, dispose() { for (const m of all) m.dispose(); print.dispose(); live.dispose(); } };
}
/** A printed patch, laid over a grid of points. `f` gives the point for how far across (0 to 1) and how far down (0 to 1) it is. */
export function patch(g: Geo, f: (u: number, v: number) => [number, number, number], nu: number, nv: number, b: Box, size: readonly [number, number], fin: number, color: Parameters<Geo['add']>[1] = '#ffffff', t?: Tf, back = false) {
  const p: number[] = [], n: number[] = [], u: number[] = [], e = 1e-3, N = (a: number, c: number) => { const P = f(Math.max(0, a - e), c), Q = f(Math.min(1, a + e), c), V = f(a, Math.max(0, c - e)), W = f(a, Math.min(1, c + e)), x = [Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]], y = [V[0] - W[0], V[1] - W[1], V[2] - W[2]], r = [x[1]! * y[2]! - x[2]! * y[1]!, x[2]! * y[0]! - x[0]! * y[2]!, x[0]! * y[1]! - x[1]! * y[0]!], l = Math.hypot(r[0]!, r[1]!, r[2]!) || 1; return r.map(v => v / l * (back ? -1 : 1)); };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = [[i, j + 1], [i + 1, j + 1], [i + 1, j], [i, j + 1], [i + 1, j], [i, j]] as [number, number][]; if (back) { [q[1], q[2]] = [q[2]!, q[1]!]; [q[4], q[5]] = [q[5]!, q[4]!]; } for (const [a, c] of q) { const x = a / nu, y = c / nv; p.push(...f(x, y)); n.push(...N(x, y)); u.push((b[0] + b[2] * x) / size[0], 1 - (b[1] + b[3] * y) / size[1]); } } g.tex(fin); g.add({ p, n, u }, color, t);
}
export const flat = (w: number, h: number) => (u: number, v: number): [number, number, number] => [(u - .5) * w, (.5 - v) * h, 0];
export const SIZE = [1024, 1024] as const, LSIZE = [640, 768] as const;
