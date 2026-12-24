// The Lucky Molar: a neon slot machine that nobody on the island admits to installing.
import * as THREE from 'three';
import { PAYS } from '../../shared/slots.ts';
import type { Struct } from '../../shared/terrain.ts';
import { Geo, paint, type Tf } from './geo.ts';
import { mesh } from './mat.ts';
import { icon } from './props.ts';
import { Act, lampAt, type Lamp } from './slot.ts';
import { TX } from './textures.ts';

export const PICS = ['fish', 'bone', 'tooth', 'star', 'gold'];
/** Behind each picture, from the middle to the edge. */
const BACK = [['#1f8fd6', '#0a2f66'], ['#a94dff', '#3d0f86'], ['#ff5bb4', '#a10a5e'], ['#3a35c9', '#120a4a'], ['#7a5a12', '#120c02']] as const;
const W = 768, CELL = W / 5, R = .26, ARC = .88, FRONT = .27, EYE = 1.38, FONT = '"Arial Black", "Arial Bold", Arial, sans-serif';
/** One picture sheet: the reel strip, the same strip smeared by speed, the sign and the table of prices. */
function sheet(): THREE.CanvasTexture {
  const t = paint(W, W, k => {
    const strip = (x: number, dy: number) => { for (let j = -1; j < 6; j++) { const n = (j + 5) % 5, y = W - (j + .5) * CELL + dy, g = k.createRadialGradient(x + 64, y, 8, x + 64, y, 92); g.addColorStop(0, BACK[n]![0]); g.addColorStop(1, BACK[n]![1]); k.fillStyle = g; k.fillRect(x, y - CELL / 2, 128, CELL + 1); k.save(); k.translate(x + 64, y); k.scale(1, 1.02); icon(k, PICS[n]!, 58, n === 3 ? '#ffe11f' : undefined); k.restore(); } };
    k.save(); k.beginPath(); k.rect(0, 0, 124, W); k.clip(); strip(-2, 0); k.restore(); for (let j = 0; j < 5; j++) { k.fillStyle = '#0b0410'; k.fillRect(0, j * CELL - 2.5, 124, 5); }
    k.save(); k.beginPath(); k.rect(130, 0, 126, W); k.clip(); for (let i = 0; i < 9; i++) { k.globalAlpha = 1 / (i + 1); strip(130, (i - 4) * 21); } k.restore();
    k.fillStyle = '#1c0826'; k.fillRect(256, 0, 512, W); const say = (s: string, x: number, y: number, px: number, c: string, al: CanvasTextAlign = 'center') => { k.font = `900 ${px}px ${FONT}`; k.textAlign = al; k.textBaseline = 'middle'; k.fillStyle = c; k.fillText(s, x, y); };
    k.lineJoin = 'round'; k.font = `900 66px ${FONT}`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.lineWidth = 16; k.strokeStyle = '#ff1fa8'; k.strokeText('LUCKY MOLAR', 512, 70, 470); k.fillStyle = '#fff3c0'; k.fillText('LUCKY MOLAR', 512, 70, 470);
    k.font = `italic 700 40px Georgia, serif`; k.fillStyle = '#ff7ccb'; k.fillText('The house always bites', 512, 446, 470); /* the price list: every number on it is the number the host uses */
    const y0 = 150; k.fillStyle = '#12051a'; k.fillRect(266, y0, 492, 240); for (let i = 0; i < 5; i++) { const x = 318 + i * 97, n = 4 - i; k.save(); k.translate(x, y0 + 46); icon(k, PICS[n]!, 34); k.restore(); say(`${PAYS.three[n]}x`, x, y0 + 116, 36, '#ffd21f'); say(PAYS.two[n] ? `${PAYS.two[n]}x` : '0', x, y0 + 168, 27, '#35e8ff'); }
    say('gold: three alike     blue: two alike', 512, y0 + 214, 21, '#d9b8ff');
  }); t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
let map: THREE.CanvasTexture | null = null;

/** Two triangles in the sheet, facing +z. */
const quad = (P: number[], N: number[], U: number[], C: number[], x: number, y: number, z: number, w: number, h: number, u0: number, v0: number, u1: number, v1: number, k: number) => { const a = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]; for (const [i, j] of a as [number, number][]) { P.push(x + i * w / 2, y + j * h / 2, z); N.push(0, 0, 1); U.push(i < 0 ? u0 : u1, j < 0 ? v0 : v1); C.push(k, k, k); } };
const ARCS = 10;

/** On the left, where your free hand is. */
const LEVER = { x: -.7, y: 1.2, z: .1 };
export class Molar {
  root = new THREE.Group(); act = new Act(); face: THREE.Mesh; neon: THREE.Mesh; lever: THREE.Mesh; light: { x: number; y: number; z: number; r: number; c: [number, number, number]; f: number }; private lamps: { l: Lamp; a: number; b: number }[] = []; private pull = 9; private step = -1; private s: Struct; private seen = '';
  constructor(s: Struct, body: Geo, gold: Geo) {
    this.s = s; this.root.position.set(s.x, s.y, s.z); this.root.rotation.y = s.yaw; this.root.name = 'molar';
    const D = '#3b1147', K = '#1d0a26'; body.tex(TX.metal, 1.2).box(1.1, 2.1, .84, D, { y: 1.05, z: -.03 }, .05).box(1.2, .16, 1, K, { y: .08 }).box(1.16, .36, .5, K, { y: 2.28, z: .05 }, .05)
      .box(1.04, .1, .17, D, { y: 1.65, z: .475 }, .03).box(1.04, .1, .17, D, { y: 1.11, z: .475 }, .03).box(.07, .48, .17, D, { x: -.485, y: EYE, z: .475 }, .02).box(.07, .48, .17, D, { x: .485, y: EYE, z: .475 }, .02).box(.03, .46, .14, K, { x: -.15, y: EYE, z: .46 }, .008).box(.03, .46, .14, K, { x: .15, y: EYE, z: .46 }, .008).box(.96, .5, .02, '#08030b', { y: EYE, z: .4 }, 0)
      .box(.64, .32, .2, K, { y: .42, z: .49 }, .04).box(.5, .2, .03, '#08030b', { y: .44, z: .585 }, .005).box(.16, .3, .16, K, { x: LEVER.x + .08, y: LEVER.y, z: LEVER.z }, .04);
    gold.push({ y: 2.7, z: .05, s: 1.15 }).lathe([[0, -.07], [.13, -.07], [.17, 0], [.19, .1], [.165, .165], [0, .15]], 16, '#ffce4a', { sz: .88 }); for (const x of [-1, 1]) { for (const z of [-1, 1]) gold.ball(.1, 1, '#ffce4a', { x: x * .08, y: .12, z: z * .068, sy: .8 }); gold.lathe([[0, -.25], [.03, -.23], [.062, -.12], [.085, -.02]], 10, '#ffce4a', { x: x * .085, rz: x * .14, sz: .95 }); } gold.pop();

    const P: number[] = [], N: number[] = [], U: number[] = [], C: number[] = []; for (let r = 0; r < 3; r++) for (let j = 0; j < ARCS; j++) { const a = ((j / ARCS) * 2 - 1) * ARC, b = (((j + 1) / ARCS) * 2 - 1) * ARC, x = -.3 + r * .3, q = (h: number, side: number, k: number) => { P.push(x + side * .134, EYE + Math.sin(h) * R, FRONT + Math.cos(h) * R); N.push(0, Math.sin(h), Math.cos(h)); U.push(0, 0); void k; const l = .12 + 1.05 * Math.cos(h / ARC * 1.42) ** 1.3; C.push(l, l, l); }; q(a, -1, 0); q(a, 1, 0); q(b, 1, 0); q(a, -1, 0); q(b, 1, 0); q(b, -1, 0); }
    quad(P, N, U, C, 0, 2.28, .303, .98, .25, 256 / W, 1 - 134 / W, 1, 1 - 6 / W, 1.5); quad(P, N, U, C, 0, 1.87, .394, .9, .13, 264 / W, 1 - 484 / W, 760 / W, 1 - 412 / W, 1.6); quad(P, N, U, C, 0, .86, .394, .82, .36, 264 / W, 1 - 392 / W, 760 / W, 1 - 148 / W, 1.05);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeBoundingSphere();
    this.face = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: map ??= sheet(), vertexColors: true, fog: true }));

    const e = new Geo(0), lamp = (l: Lamp, f: () => void) => { const a = e.pos.length / 3; f(); this.lamps.push({ l, a, b: e.pos.length / 3 }); }, bar = (k: Lamp['k'], w: number, h: number, t: Tf, d = .022) => lamp({ k, i: 0, n: 1 }, () => e.box(w, h, d, '#ffffff', t, 0));
    for (const x of [-.558, .558]) { bar('magenta', .03, 1.86, { x, y: 1.1, z: .38 }, .03); bar('cyan', .022, .44, { x: x * .87, y: EYE, z: .568 }); bar('gold', .02, .4, { x: x * .765, y: .86, z: .4 }); bar('lime', .02, .26, { x: x * .54, y: .43, z: .595 }); } bar('magenta', 1.14, .03, { y: 2.055, z: .385 }, .03); bar('cyan', .99, .022, { y: 1.611, z: .568 }); bar('cyan', .99, .022, { y: 1.149, z: .568 }); bar('gold', .87, .02, { y: 1.05, z: .4 }); bar('gold', .87, .02, { y: .665, z: .4 }); bar('lime', .62, .02, { y: .57, z: .595 }); bar('lime', .62, .02, { y: .3, z: .595 });
    for (const x of [-1, 1]) lamp({ k: 'lime', i: 0, n: 1 }, () => e.fin([[-.035, -.04], [.045, 0], [-.035, .04]], .012, '#ffffff', { x: x * .463, y: EYE, z: .572, rz: x > 0 ? Math.PI : 0 })); const spots: [number, number][] = []; for (let i = 0; i < 10; i++) spots.push([-.54 + i * .12, 2.435]); spots.push([.56, 2.33], [.56, 2.23]); for (let i = 9; i >= 0; i--) spots.push([-.54 + i * .12, 2.125]); spots.push([-.56, 2.23], [-.56, 2.33]);
    spots.forEach(([x, y], i) => lamp({ k: 'bulb', i, n: spots.length }, () => e.rock(.026, 0, 0, '#ffffff', { x, y, z: .315 }))); this.neon = new THREE.Mesh(e.build(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: true }));

    this.lever = mesh(new Geo().tex(TX.metal).cyl(.026, .032, .6, 8, '#d5dae0', { y: .3 }).ball(.085, 2, '#e0186f', { y: .64 }).cyl(.05, .05, .09, 10, '#8a8f98', { rz: Math.PI / 2 })); this.lever.position.set(LEVER.x, LEVER.y, LEVER.z); this.root.add(this.face, this.neon, this.lever); this.light = { ...this.at(0, 1.5, 1.15), r: 5, c: [1.6, .3, 1.4], f: 0 }; this.paint(); this.turn();
  }
  /** A spot on the machine, in the world. */
  at(x: number, y: number, z: number) { const c = Math.cos(this.s.yaw), q = Math.sin(this.s.yaw); return { x: this.s.x + x * c + z * q, y: this.s.y + y, z: this.s.z - x * q + z * c }; }
  /** Out of the front of it. */
  get out() { return { x: Math.sin(this.s.yaw), z: Math.cos(this.s.yaw) }; }
  spin(r: readonly number[]) { this.act.spin(r); this.pull = -.1; /* a hand has to get there first */ }
  /** The ball on the lever, in the world. */
  ball(o: THREE.Vector3) { return this.lever.localToWorld(o.set(0, .64, 0)); }
  end(pay: number) { this.act.end(pay); }
  get ticks() { return this.act.reels.ticks; }
  private paint() {
    const a = this.neon.geometry.getAttribute('color') as THREE.BufferAttribute, d = a.array as Float32Array, A = this.act; let r = 0, g = 0, b = 0; for (const o of this.lamps) { const c = lampAt(A.mood, A.t, o.l); for (let i = o.a * 3; i < o.b * 3; i += 3) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; } r += c[0]; g += c[1]; b += c[2]; }
    a.needsUpdate = true; const k = 2.1 / this.lamps.length; this.light.c = [r * k, g * k, b * k];
  }
  private turn() { const a = this.face.geometry.getAttribute('uv') as THREE.BufferAttribute, d = a.array as Float32Array, X = this.act.reels; let i = 0; for (let r = 0; r < 3; r++) { const fast = X.speed[r]! > 6, u0 = (fast ? 134 : 3) / W, u1 = (fast ? 252 : 121) / W, v = (X.at[r]! + .5) / 5; for (let j = 0; j < ARCS; j++) { const p = v + ((j / ARCS) * 2 - 1) * ARC / 6.28319, q = v + (((j + 1) / ARCS) * 2 - 1) * ARC / 6.28319; for (const [u, w] of [[u0, p], [u1, p], [u1, q], [u0, p], [u1, q], [u0, q]] as [number, number][]) { d[i++] = u; d[i++] = w; } } } a.needsUpdate = true; }
  /** `far` is how far away you are: from a distance only the slow parts are worth the work. Returns the reels that stopped. */
  update(dt: number, far: number): number[] {
    const A = this.act, hit = A.update(dt), n = Math.floor(A.t * (far > 40 ? 4 : 30)); this.pull += dt; const p = this.pull; this.lever.rotation.x = p > 2 || p < 0 ? 0 : p < .16 ? (p / .16) ** 2 * 1.35 : p < .3 ? 1.35 : 1.35 * Math.exp(-(p - .3) * 9) * Math.cos((p - .3) * 15);
    if (n !== this.step || this.seen !== A.mood) { this.step = n; this.seen = A.mood; this.paint(); } if (A.reels.t < 5) this.turn(); (this.face.material as THREE.MeshBasicMaterial).color.setScalar(A.mood === 'jackpot' || A.mood === 'win' ? 1.25 + .25 * Math.sin(A.t * 15) : A.mood === 'lose' ? .5 + .5 * Math.min(1, A.t / 1.4) : 1); return hit;
  }
}
