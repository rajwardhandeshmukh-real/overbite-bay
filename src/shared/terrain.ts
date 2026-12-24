// The islands: ground heights, waves, buildings, trees and where everybody stands.
// Built the same way on every computer from the island number alone.
import { DENTURES, NPCS, PROP } from './content.ts';
import { clamp, fbm, lerp, noise, Rng, smooth, smoothstep, type V3 } from './math.ts';

export interface Prim { k: 'box' | 'cyl'; x: number; y: number; z: number; hx: number; hy: number; hz: number; yaw: number; mat: number; thin?: boolean }
export interface Struct { t: string; x: number; y: number; z: number; yaw: number; s: number }
export interface Spot { id: string; x: number; y: number; z: number; r: number; label: string; box?: { x: number; y: number; z: number; hx: number; hy: number; hz: number; yaw: number } }
export interface Tree { t: number; x: number; y: number; z: number; yaw: number; s: number }
export interface Level {
  isle: number; h: Float32Array; solids: Prim[]; cells: Prim[][]; structs: Struct[]; spots: Spot[]; trees: Tree[]; rocks: Tree[]; props: { t: number; x: number; y: number; z: number }[];
  spawns: V3[]; npcs: { i: number; x: number; y: number; z: number; yaw: number }[]; dentures: V3[]; arena: { x: number; z: number; r: number; y: number }; holes: { x: number; z: number; r: number }[]; lava: { x: number; z: number; r: number; y: number }[]; paths: { x: number; z: number }[][]; pads: { x: number; z: number; r: number; y: number; k: number }[];
}
export const N = 128, SIZE = 160, HALF = SIZE / 2, CELL = SIZE / N, EDGE = 74;
export const MAT = { sand: 0, grass: 1, wood: 2, rock: 3, water: 4, metal: 5 } as const;

// ------------------------------------------------------------------ sea
const WAVE = [.42, .26, .5] as const;
/** Height of the sea surface. The water shader uses the same three waves. */
export function waveAt(isle: number, x: number, z: number, t: number, ground: number): number {
  const a = WAVE[isle]! * clamp(-ground / 3.2, .12, 1);
  return a * (.5 * Math.sin(.11 * x + .07 * z + t * .9) + .3 * Math.sin(-.16 * x + .19 * z + t * 1.25) + .2 * Math.sin(.31 * x + .27 * z + t * 1.9));
}
export const waveAmp = (isle: number) => WAVE[isle]!;

// ------------------------------------------------------------------ ground
const at = (h: Float32Array, i: number, j: number) => h[clamp(j, 0, N) * (N + 1) + clamp(i, 0, N)]!;
/** Ground height, on exactly the triangles that are drawn and collided with. */
export function groundAt(L: Level, x: number, z: number): number {
  const u = (x + HALF) / CELL, v = (z + HALF) / CELL; if (u < 0 || v < 0 || u >= N || v >= N) return -9;
  const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, h00 = at(L.h, i, j), h10 = at(L.h, i + 1, j), h01 = at(L.h, i, j + 1), h11 = at(L.h, i + 1, j + 1);
  return a + b <= 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
}
export function slopeAt(L: Level, x: number, z: number): { x: number; z: number } { const e = .7; return { x: (groundAt(L, x + e, z) - groundAt(L, x - e, z)) / (2 * e), z: (groundAt(L, x, z + e) - groundAt(L, x, z - e)) / (2 * e) }; }
const seg = (px: number, pz: number, a: { x: number; z: number }, b: { x: number; z: number }) => { const dx = b.x - a.x, dz = b.z - a.z, t = clamp(((px - a.x) * dx + (pz - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(px - a.x - dx * t, pz - a.z - dz * t); };
export function pathDist(L: { paths: Level['paths'] }, x: number, z: number): number { let d = 99; for (const p of L.paths) for (let i = 1; i < p.length; i++) d = Math.min(d, seg(x, z, p[i - 1]!, p[i]!)); return d; }

function raw(isle: number, x: number, z: number): number {
  const wx = x + fbm(x * .035, z * .035, 3, 40 + isle) * 9, wz = z + fbm(x * .035 + 9, z * .035 - 5, 3, 50 + isle) * 9, d = Math.hypot(wx, wz), a = Math.atan2(wz, wx);
  const R = [48, 55, 52][isle]! + Math.sin(a * 3 + isle * 2) * 3.4 + Math.sin(a * 5 + 1) * 2, t = R - d; // metres inland
  let h = t > 0 ? 2.1 * (1 - Math.exp(-t / 7)) + (isle ? smoothstep(4, 16, t) * 1.2 : 0) : t * .16 - smoothstep(0, 16, -t) * 4;
  const land = smoothstep(5, 18, t), bump = (px: number, pz: number, r: number, top: number, p = 2) => { const k = clamp(1 - Math.hypot(x - px, z - pz) / r, 0, 1); return top * Math.pow(smooth(k), p === 2 ? 1 : .7); };
  h += land * (fbm(x * .05, z * .05, 4, 60 + isle) + .25) * [1.6, 3, 2.6][isle]!;
  if (isle === 0) h += bump(-14, -15, 24, 8.5) + bump(-24, -6, 12, 3.5) + land * Math.max(0, noise(x * .13, z * .13, 7)) * bump(-14, -15, 26, 2.2);
  if (isle === 1) { h += bump(-32, 8, 24, 11) + bump(-26, -24, 20, 7) + bump(30, -20, 22, 6.5); const bite = smoothstep(27, 13, Math.hypot(x - 2, z - 42)); h = lerp(h, -5, bite); }
  if (isle === 2) { const v = Math.hypot(x + 2, z + 33); h += bump(-2, -33, 30, 24, 1) - smoothstep(7, 1, v) * 9; h += land * Math.abs(noise(x * .11, z * .11, 9)) * 1.5; h = lerp(h, .95, smoothstep(26, 17, Math.hypot(x, z - 1)) * .96); h = lerp(h, -4.5, smoothstep(12.5, 9.5, Math.hypot(x, z - 1))); }
  const out = smoothstep(62, 78, Math.hypot(x, z)); return lerp(h, -9, out);
}

// ------------------------------------------------------------------ buildings: solid parts in their own space, facing +z
type Part = [k: 'box' | 'cyl', x: number, y: number, z: number, hx: number, hy: number, hz: number, mat: number, yaw?: number];
const HUT: Part[] = [['box', 0, .15, 0, 2.9, .15, 2.2, 2], ['box', 0, 1.6, -2.05, 2.8, 1.35, .1, 2], ['box', -2.75, 1.6, -.4, .1, 1.35, 1.7, 2], ['box', 2.75, 1.6, -.4, .1, 1.35, 1.7, 2], ['box', 0, .75, 1.35, 2.75, .5, .3, 2], ['box', 0, 3.2, .1, 3.3, .16, 2.7, 2]];
export const STRUCTS: Record<string, Part[]> = {
  hut: HUT,
  scale: [['cyl', 0, .18, 0, 1.75, .18, 0, 5], ['box', 0, 1.9, -1.9, .22, 1.9, .18, 5], ['box', -1.3, 1.2, -1.9, .1, 1.2, .1, 2], ['box', 1.3, 1.2, -1.9, .1, 1.2, .1, 2]],
  grill: [['box', 0, .5, 0, 1.05, .5, .55, 5]],
  slots: [['box', 0, 1.05, 0, .55, 1.05, .45, 5]],
  bell: [['box', -.9, 1.3, 0, .11, 1.3, .11, 2], ['box', .9, 1.3, 0, .11, 1.3, .11, 2], ['box', 0, 2.65, 0, 1.15, .1, .13, 2]],
  parasol: [['cyl', 0, 1.3, 0, .06, 1.3, 0, 5], ['cyl', 0, .72, 0, .75, .05, 0, 2]],
  tent: [['box', 0, .25, 0, 1.2, .25, 1.6, 1], ['box', 0, .75, 0, .8, .25, 1.6, 1], ['box', 0, 1.25, 0, .4, .25, 1.6, 1]],
  cabin: [['box', 0, .2, 0, 3.2, .2, 2.6, 2], ['box', 0, 1.7, -.3, 3, 1.5, 2.1, 2], ['box', 0, 3.6, -.2, 2.2, .5, 1.6, 2]],
  tower: [['box', -1.3, 2.6, -1.3, .13, 2.6, .13, 2], ['box', 1.3, 2.6, -1.3, .13, 2.6, .13, 2], ['box', -1.3, 2.6, 1.3, .13, 2.6, .13, 2], ['box', 1.3, 2.6, 1.3, .13, 2.6, .13, 2], ['box', 0, 5.2, 0, 1.8, .12, 1.8, 2], ['box', 0, 5.75, -1.75, 1.8, .45, .06, 2], ['box', -1.75, 5.75, 0, .06, .45, 1.8, 2], ['box', 1.75, 5.75, 0, .06, .45, 1.8, 2], ...Array.from({ length: 12 }, (_, i): Part => ['box', 0, .22 + i * .44, 6.8 - i * .42, .6, .06, .24, 2])],
  log: [['cyl', 0, .3, 0, .3, .3, 0, 2], ['box', 0, .3, 0, 1.6, .3, .3, 2]],
  bench: [['box', 0, .25, 0, .8, .25, .25, 2]],
  sign: [['box', 0, .8, 0, .08, .8, .08, 2]],
  container: [['box', 0, 1.3, 0, 3, 1.3, 1.22, 5]],
  wreck: [['box', -3.4, 1.7, 0, 2.6, 1.9, .3, 5, .35], ['box', 2.4, 1.3, -1.4, 3.6, 1.6, .3, 5, -.18], ['box', 0, .5, -.2, 5.4, .5, 1.3, 5], ['cyl', -.5, 3.4, -.6, .24, 3.4, 0, 2]],
  bigtooth: [['cyl', 0, 1.6, 0, 2.5, 3.2, 0, 3]],
  fang: [['cyl', 0, 2.5, 0, 1.9, 4, 0, 3], ['cyl', 0, 8, 0, 1.05, 2.6, 0, 3]],
  post: [['cyl', 0, .55, 0, .13, .55, 0, 2]],
  lamp: [['cyl', 0, 1.5, 0, .08, 1.5, 0, 5]],
  cabinet: [['box', 0, .65, 0, .3, .65, .35, 5]],
  boat: [['box', 0, .25, 0, 1.05, .35, 2.2, 2]],
  stone: [['box', 0, .9, 0, .5, 1.1, .32, 3]],
};
/** The part of each building you look at to use it: how far forward, how high, then half sizes. */
const USE: Record<string, [number, number, number, number, number]> = { shop: [.7, 1.45, 2.6, 1.25, 1], grill: [0, .75, 1.12, .8, .62], slots: [0, 1.1, .62, 1.1, .52], bell: [0, 1.35, 1.15, 1.45, .3], boat: [0, 1.5, 1.3, 1.8, 2.5] };
/** Trunks lean and rocks taper, so each is a stack of posts: sideways, forwards, bottom, top, radius. */
const TRUNKS: [number, number, number, number, number][][] = [
  [[.03, .06, -.6, 1.3, .19], [.14, .13, 1.3, 2.5, .17], [.28, .13, 2.5, 3.8, .15]], [[0, 0, -.6, 3.8, .28]], [[0, 0, -.6, 3.8, .28]], [[.13, .01, -.6, .75, .18], [.29, .03, .75, 1.5, .16], [.55, .09, 1.5, 2.4, .13]],
];
const ROCKS: [number, number, number, number, number][][] = [
  [[.05, .05, -.5, .4, .9], [-.05, .04, .4, .65, .66], [.05, .1, .65, .8, .38]], [[.07, .05, -.5, .44, 1.02], [.1, -.06, .44, .68, .74], [.17, -.18, .68, .78, .42]], [[-.08, -.05, -.5, .44, .9], [-.17, -.03, .44, .7, .68], [-.42, -.16, .7, .95, .38]],
];
const stack = (L: Level, parts: [number, number, number, number, number][], t: Tree, mat: number) => { const c = Math.cos(t.yaw), q = Math.sin(t.yaw); for (const [x, z, a, b, r] of parts) L.solids.push({ k: 'cyl', x: t.x + (x * c + z * q) * t.s, y: t.y + (a + b) / 2 * t.s, z: t.z + (-x * q + z * c) * t.s, hx: r * t.s, hy: (b - a) / 2 * t.s, hz: r * t.s, yaw: 0, mat, thin: mat === 2 }); };
const LABEL: Record<string, string> = { shop: 'Shop with ', scale: '', grill: 'Grill', slots: 'Pull the lever', bell: 'Ring the bell', boat: 'Take the boat' };

interface Plan { pads: [number, number, number, number, number][]; paths: number[][][]; structs: [string, number, number, number, number?][]; pier: [number, number, number, number]; spots: [string, number, number, number][]; npc: [number, number, number][]; arena: [number, number, number]; spawn: [number, number]; trees: number; rocks: number; dent: [number, number][]; props: [number, number, number][] }
/** pads: x, z, radius, height, kind (0 sand, 1 dirt, 2 stone). structs: type, x, z, yaw, scale. */
const PLANS: Plan[] = [
  { pads: [[0, 33, 13, 1.7, 0], [-14, 25, 7, 2, 1], [13, 27, 6.5, 1.8, 0], [31, -19, 15.5, 1.25, 0], [-14, -15, 5, 10, 2]], paths: [[[0, 42], [-2, 32], [-13, 28.5]], [[-2, 32], [13, 28]], [[4, 30], [12, 12], [22, -6], [30, -14]], [[-12, 28], [-20, 8], [-22, -8], [-15, -12]]],
    structs: [['hut', -15, 22.5, .25], ['scale', 14, 25, -.35], ['grill', 5.5, 24.5, 0], ['slots', -9.2, 21.6, .12], ['parasol', 21, 17, 0], ['bell', 18.5, -9, .7], ['wreck', 40, -27, -.6], ['container', 24, -30, .5], ['container', 41, -11, 1.9], ['bigtooth', -14, -15.5, .4, 1.5], ['bench', -4, 27.5, .1], ['sign', 3.8, 28.6, -.4], ['post', -3.4, 40.2, 0], ['post', 3.4, 40.2, 0], ['lamp', -8.2, 29, 0], ['lamp', 8.6, 29.5, 0]],
    pier: [0, 41, 0, 25], spots: [['shop', -14.4, 25.3, 2.6], ['scale', 14, 25, 3], ['grill', 5.5, 25.5, 2.2], ['slots', -9, 22.7, 1.7], ['bell', 18.8, -8.6, 2.4], ['boat', 3, 62, 3.4]], npc: [[4.3, 38.6, Math.PI * .85], [-14.8, 23, .25], [16.7, 24.1, -.6], [21.3, 18.6, .2]], arena: [31, -19, 15], spawn: [0, 36.5], trees: 62, rocks: 46,
    dent: [[-14, -9.5], [35, -30.5], [-38, 12], [-30, -26], [30, 28], [2, -34], [0, 65], [-24, 22.5]], props: [[PROP.crate, 9.5, 23], [PROP.crate, 10.4, 23.4], [PROP.barrel, -18.6, 27], [PROP.ball, 6, 33], [PROP.ball, -6, 35], [PROP.cooler, 7.6, 25.6], [PROP.chair, 19, 18.5], [PROP.chair, 23.4, 18.6], [PROP.crate, 26, -26], [PROP.barrel, 37, -14], [PROP.barrel, 27, -12], [PROP.crate, 36, -24]] },
  { pads: [[27, 16, 12, 2.4, 1], [35, 4, 7, 3, 1], [0, -14, 19, .85, 1], [-32, 8, 5, 13, 2], [17, 27, 5, 1.7, 1]], paths: [[[16, 30], [22, 20], [30, 14], [35, 6]], [[22, 18], [12, 4], [4, -4]], [[-4, -4], [-20, 6], [-29, 9]], [[30, 12], [30, -6], [16, -14]]],
    structs: [['cabin', 36.5, 1, -.9], ['hut', 31, 10.5, -.5], ['scale', 19.5, 12.2, .5], ['grill', 25, 21, 2.8], ['slots', 36.2, 11.8, -.9], ['tent', 34.5, 19, -1.6], ['tent', 31, 24, -2.3], ['log', 23.4, 18.6, .7], ['log', 27.6, 18.4, -.8], ['tower', -32, 7.5, 1.2], ['fang', -15, 53, 0], ['fang', 20, 55, 1.4, .85], ['bell', 5.5, 3, .3], ['stone', -17, -8, 1.2], ['stone', -15, -25, .5], ['stone', 0, -32, 0], ['stone', 15, -26, -.7], ['stone', 18, -10, -1.3], ['sign', 14.5, 25, .6], ['lamp', 28.2, 13.2, 0], ['lamp', 21.5, 24.4, 0], ['post', 13.2, 29.5, 0], ['post', 17, 32, 0]],
    pier: [13.6, 31, -.42, 17], spots: [['shop', 29.7, 12.9, 2.6], ['scale', 19.5, 12.2, 3], ['grill', 24.7, 20.1, 2.2], ['slots', 35.3, 12.5, 1.7], ['bell', 5.7, 3.8, 2.4], ['boat', 9.5, 45, 3.6]], npc: [[17.6, 24.2, 2.6], [30.8, 11, -.5], [22.4, 12.2, -.4], [36.4, 6.6, -1.6]], arena: [0, -14, 17], spawn: [18.5, 25.5], trees: 120, rocks: 44,
    dent: [[-32, 9], [38, -2.4], [-15, -27], [0, -31], [-40, -14], [30, -32], [-22, 26], [44, 14]], props: [[PROP.crate, 22.2, 9.4], [PROP.crate, 23, 9.9], [PROP.barrel, 34, 13], [PROP.cooler, 27.6, 22], [PROP.chair, 25.6, 16], [PROP.barrel, 11, -4], [PROP.barrel, -12, -5], [PROP.crate, -12, -22], [PROP.ball, 20, 28], [PROP.crate, 12, -24]] },
  { pads: [[0, 34, 12, 2, 2], [-15, 29, 6.5, 2.3, 2], [15, 30, 6.5, 2.2, 2]], paths: [[[0, 43], [0, 33], [-13, 31]], [[0, 33], [14, 31.5]], [[0, 30], [0, 17]], [[14, 28], [24, 12], [26, -4]], [[-14, 27], [-24, 10], [-25, -8]]],
    structs: [['hut', -16, 26.6, .4], ['scale', 16, 27.6, -.45], ['grill', 6.6, 28.2, -.2], ['slots', -9.6, 26.4, .1], ['bell', 0, 21.6, 0], ['cabinet', 20.8, 31.2, -.6], ['cabinet', 21.6, 31.9, -.9], ['cabinet', -21, 30.6, 1], ['cabinet', 10.6, 35.6, 2.4], ['container', -21, 36, 1], ['lamp', -4.6, 37, 0], ['lamp', 4.6, 37, 0], ['lamp', -3.4, 23, 0], ['lamp', 3.4, 23, 0], ['sign', 4.4, 32, -.3], ['stone', 13.5, 15, -.8], ['stone', -13.5, 15, .8], ['stone', -19.5, -2, 1.5], ['stone', 19.5, -2, -1.5], ['wreck', 34, 24, 2.2], ['bench', -3.6, 31, .5]],
    pier: [0, 42, 0, 22], spots: [['shop', -14.9, 29.3, 2.6], ['scale', 16, 27.6, 3], ['grill', 6.4, 29.2, 2.2], ['slots', -9.5, 27.5, 1.7], ['bell', 0, 22.3, 2.4], ['boat', 3, 60, 3.4]], npc: [[4.6, 35, 2.8], [-15.8, 27.1, .4], [18.7, 27, -.8], [-6.4, 34.4, 2.2]], arena: [0, 1, 24], spawn: [0, 37.5], trees: 46, rocks: 90,
    dent: [[36, 26], [-23, 38], [-14, -19], [26, -22], [-34, 6], [38, -4], [-22, -22], [0, 62]], props: [[PROP.crate, 11.4, 26.4], [PROP.crate, 12.2, 27], [PROP.barrel, -20, 27], [PROP.barrel, 9, 14], [PROP.barrel, -9, 14], [PROP.cooler, 8.8, 29], [PROP.chair, -8, 35], [PROP.barrel, 17, 4], [PROP.barrel, -17, 4], [PROP.crate, 15, -8], [PROP.crate, -15, -8]] },
];
const HOLES: [number, number, number][] = [[-11, -8, 2.6], [10, -7, 2.6], [-12, -21, 2.7], [11, -22, 2.7], [0, -27, 2.5], [0, -13, 3]];
const LAVA: [number, number, number][] = [[-9, -15.5, 2.6], [9, -15.5, 2.6], [25, 6, 2.2], [-27, 14, 2.4], [30, -8, 2.6], [-33, -6, 2.4], [-1, -33, 4.5]];

const cacheL = new Map<number, Level>();
export function buildLevel(isle: number): Level {
  const hit = cacheL.get(isle); if (hit) return hit; const P = PLANS[isle]!, rng = new Rng(991 + isle * 77), h = new Float32Array((N + 1) * (N + 1));
  const L: Level = { isle, h, solids: [], cells: [], structs: [], spots: [], trees: [], rocks: [], props: [], spawns: [], npcs: [], dentures: [], arena: { x: P.arena[0], z: P.arena[1], r: P.arena[2], y: 0 }, holes: isle === 1 ? HOLES.map(([x, z, r]) => ({ x, z, r })) : [], lava: [], paths: P.paths.map(p => p.map(q => ({ x: q[0]!, z: q[1]! }))), pads: P.pads.map(([x, z, r, y, k]) => ({ x, z, r, y, k })) };
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = i * CELL - HALF, z = j * CELL - HALF; let y = raw(isle, x, z);
    const pd = pathDist(L, x, z); if (y > .3) y = lerp(y, raw(isle, x * .97, z * .97) * .5 + y * .5 - .12, smoothstep(3.4, 1, pd) * .8);
    for (const p of L.pads) y = lerp(y, p.y + fbm(x * .2, z * .2, 2, 3) * .08, smoothstep(p.r * 1.45, p.r * .78, Math.hypot(x - p.x, z - p.z)));
    for (const o of L.holes) y = lerp(y, -2.4, smoothstep(o.r + 1.1, o.r - .9, Math.hypot(x - o.x, z - o.z)));
    if (isle === 2) for (const [lx, lz, r] of LAVA) y -= smoothstep(r + 1.2, r - 1, Math.hypot(x - lx, z - lz)) * .55;
    h[j * (N + 1) + i] = y;
  }
  const g = (x: number, z: number) => groundAt(L, x, z); L.arena.y = g(L.arena.x, L.arena.z); if (isle === 2) { L.arena.y = .95; L.lava = LAVA.map(([x, z, r]) => ({ x, z, r, y: g(x, z) + .32 })); }
  const add = (t: string, x: number, z: number, yaw: number, s = 1, y = g(x, z)) => {
    L.structs.push({ t, x, y, z, yaw, s }); const c = Math.cos(yaw), sn = Math.sin(yaw);
    for (const p of STRUCTS[t] ?? []) L.solids.push({ k: p[0], x: x + (p[1] * c + p[3] * sn) * s, y: y + p[2] * s, z: z + (-p[1] * sn + p[3] * c) * s, hx: p[4] * s, hy: p[5] * s, hz: (p[0] === 'cyl' ? p[4] : p[6]) * s, yaw: yaw + (p[8] ?? 0), mat: p[7] });
  };
  for (const [t, x, z, yaw, s] of P.structs) add(t, x, z, yaw, s ?? 1);
  { const [px, pz, a, len] = P.pier, dx = Math.sin(a), dz = Math.cos(a), top = 1.45; L.structs.push({ t: 'pier', x: px, y: top, z: pz, yaw: a, s: len }); L.solids.push({ k: 'box', x: px + dx * len / 2, y: top - .12, z: pz + dz * len / 2, hx: 1.6, hy: .12, hz: len / 2, yaw: a, mat: 2 }); const ex = px + dx * (len - 2.2), ez = pz + dz * (len - 2.2); L.solids.push({ k: 'box', x: ex, y: top - .12, z: ez, hx: 3.4, hy: .12, hz: 2.2, yaw: a, mat: 2 }); L.structs.push({ t: 'boat', x: ex + Math.cos(a) * 5.2, y: 0, z: ez - Math.sin(a) * 5.2, yaw: a + .12, s: 1 }); }
  for (const [id, x, z, r] of P.spots) L.spots.push({ id, x, y: id === 'boat' ? 1.45 : g(x, z), z, r, label: LABEL[id] ?? '' });
  for (const s of L.spots) { const u = USE[s.id], b = L.structs.find(o => o.t === (s.id === 'shop' ? 'hut' : s.id)); if (u && b) s.box = { x: b.x + Math.sin(b.yaw) * u[0], y: b.y + u[1], z: b.z + Math.cos(b.yaw) * u[0], hx: u[2], hy: u[3], hz: u[4], yaw: b.yaw }; }
  const mine = NPCS.map((n, i) => ({ n, i })).filter(q => q.n.isle === isle); mine.forEach((q, k) => { const [x, z, yaw] = P.npc[k]!; L.npcs.push({ i: q.i, x, y: g(x, z) + (q.n.role === 'shop' ? .3 : 0), z, yaw }); const s = L.spots.find(o => o.id === q.n.role); if (s) s.label = q.n.role === 'shop' ? `Shop with ${q.n.name}` : `${q.n.name}'s scale`; });
  for (let i = 0; i < 4; i++) { const a = i / 4 * 6.28 + .8, x = P.spawn[0] + Math.cos(a) * 1.3, z = P.spawn[1] + Math.sin(a) * 1.3; L.spawns.push({ x, y: g(x, z), z }); }
  // ---- trees and rocks, kept off paths, buildings and the arena
  const clear = (x: number, z: number, m: number) => pathDist(L, x, z) > 1.6 + m && !L.structs.some(s => Math.hypot(s.x - x, s.z - z) < (s.t === 'pier' ? 3 : 3.2 * s.s + m)) && !L.spots.some(s => Math.hypot(s.x - x, s.z - z) < s.r + m) && !L.npcs.some(s => Math.hypot(s.x - x, s.z - z) < 1.8 + m) && Math.hypot(P.spawn[0] - x, P.spawn[1] - z) > 5 && Math.hypot(L.arena.x - x, L.arena.z - z) > L.arena.r + 1 + m && !L.lava.some(l => Math.hypot(l.x - x, l.z - z) < l.r + 1.2) && !P.dent.some(d => Math.hypot(d[0] - x, d[1] - z) < 1.3 + m);
  const steep = (x: number, z: number) => { const s = slopeAt(L, x, z); return Math.hypot(s.x, s.z); };
  for (let k = 0, tries = 0; k < P.trees && tries < 5000; tries++) {
    const a = rng.range(0, 6.283), r = Math.sqrt(rng.next()) * 56, x = Math.cos(a) * r, z = Math.sin(a) * r, y = g(x, z), dens = noise(x * .06, z * .06, 21 + isle);
    if (y < [1, 1.7, 1.8][isle]! || y > [7, 14, 12][isle]! || steep(x, z) > .75 || dens < (isle === 1 ? -.55 : -.2) || !clear(x, z, .5) || L.trees.some(t => Math.hypot(t.x - x, t.z - z) < (isle === 1 ? 2.5 : 3.1))) continue;
    const s = rng.range(.78, 1.25); L.trees.push({ t: isle === 0 ? 0 : isle === 1 ? (rng.next() < .8 ? 1 : 2) : 3, x, y, z, yaw: rng.range(0, 6.28), s }); const t = L.trees[L.trees.length - 1]!; stack(L, TRUNKS[t.t]!, t, 2); k++;
  }
  for (let k = 0, tries = 0; k < P.rocks && tries < 5000; tries++) {
    const a = rng.range(0, 6.283), r = Math.sqrt(rng.next()) * 64, x = Math.cos(a) * r, z = Math.sin(a) * r, y = g(x, z), s = Math.pow(rng.next(), 2) * 1.5 + .3;
    if (y < -3 || !clear(x, z, s) || L.trees.some(t => Math.hypot(t.x - x, t.z - z) < s + .6) || L.rocks.some(t => Math.hypot(t.x - x, t.z - z) < s + t.s)) continue;
    L.rocks.push({ t: rng.int(3), x, y, z, yaw: rng.range(0, 6.28), s }); const o = L.rocks[L.rocks.length - 1]!; if (s > .42) stack(L, ROCKS[o.t]!, o, 3); k++;
  }
  for (const [x, z] of P.dent.slice(0, DENTURES)) L.dentures.push({ x, y: Math.max(g(x, z), z > 60 ? 1.45 : -9), z });
  for (const [t, x, z] of P.props) L.props.push({ t, x, y: g(x, z), z });
  // ---- lookup grid for collisions
  L.cells = Array.from({ length: 400 }, () => []); for (const p of L.solids) { const R = (p.k === 'cyl' ? p.hx : Math.hypot(p.hx, p.hz)) + .5, a = cell(p.x - R), b = cell(p.x + R), c = cell(p.z - R), d = cell(p.z + R); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) L.cells[j * 20 + i]!.push(p); }
  cacheL.set(isle, L); return L;
}
const cell = (v: number) => clamp(Math.floor((v + HALF) / 8), 0, 19);
export const near = (L: Level, x: number, z: number): Prim[] => L.cells[cell(z) * 20 + cell(x)]!;
/** What is underfoot, for footsteps and dust. */
export function matAt(L: Level, x: number, z: number, y: number): number { for (const p of near(L, x, z)) if (Math.abs(p.y + p.hy - y) < .2 && Math.hypot(p.x - x, p.z - z) < Math.hypot(p.hx, p.hz) + .1) return p.mat; if (y < .12) return MAT.water; return L.isle === 0 ? grassy(L, x, z) > .5 ? 1 : 0 : L.isle === 1 ? 1 : 3; }
/** 0 bare to 1 thick grass. */
export function grassy(L: Level, x: number, z: number): number { const y = groundAt(L, x, z), n = fbm(x * .12, z * .12, 3, 80 + L.isle), s = slopeAt(L, x, z); let k = smoothstep([1.5, .9, 2.4][L.isle]!, [2.4, 1.6, 3.6][L.isle]!, y + n * 1.1) * smoothstep(.95, .55, Math.hypot(s.x, s.z)) * smoothstep(1, 2.2, pathDist(L, x, z) + n * .6); for (const p of L.pads) if (p.k !== 1 || L.isle !== 1 || p.r < 15) k *= smoothstep(p.r * .72, p.r * 1.05, Math.hypot(x - p.x, z - p.z)); if (L.isle === 2) k *= .7 * smoothstep(-.1, .35, n); return clamp(k, 0, 1); }
