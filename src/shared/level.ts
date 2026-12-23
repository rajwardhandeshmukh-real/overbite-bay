// Level geometry as plain boxes and cylinders. The same list drives the picture,
// the physics colliders on the host, and movement prediction on every client.
import { UP } from './content.ts';
import { Rng } from './math.ts';

export type Mat = 'rock' | 'rock2' | 'plank' | 'plank2' | 'cream' | 'red' | 'tile' | 'tile2' | 'steel' | 'dark' | 'lamp' | 'wood' | 'brass' | 'teal' | 'jar' | 'jarRed' | 'jarGold' | 'tin' | 'cloth' | 'rubber' | 'lilac' | 'moss';
export interface Prim { k: 'box' | 'cyl'; x: number; y: number; z: number; hx: number; hy: number; hz: number; yaw: number; mat: Mat; solid: boolean; vis: boolean; /** cylinder top radius factor */ taper: number }
export interface Rotor { x: number; y: number; z: number; len: number; hy: number; hw: number; blades: number; speed: number }
export interface Spot { id: 'pot' | 'winch' | 'mystery' | 'rack'; x: number; y: number; z: number; r: number }
export interface Level {
  region: number; prims: Prim[]; solids: Prim[]; rotors: Rotor[]; spots: Spot[];
  spawns: { x: number; y: number; z: number }[]; waters: { x: number; z: number; r: number }[];
  props: { type: number; x: number; y: number; z: number }[]; mat: { x: number; z: number; r: number } | null;
  /** Areas flooded by the cloud tide, [x0,z0,x1,z1]. */ low: [number, number, number, number][];
  lamps: { x: number; y: number; z: number }[]; bounds: number;
}
export const POT = { x: 0, z: -8.2, r: 1, top: .8, rim: 1.2 };
export const SEATS = [-4.4, -2.2, 0, 2.2, 4.4].map(x => ({ x, y: 1.0, z: -12.55 }));
export const GANTRY = { x: 0, y: 3.45, z: -6.9 };
export const TIDE = { period: 75, warn: 6, up: 13, y: -.75 };
/** Bolts holding the diner to the rock; the finale is about these. */
export const BOLTS = [{ x: -9, z: 6.8 }, { x: 9, z: 6.8 }, { x: -9, z: -3.6 }, { x: 9, z: -3.6 }];

export function buildLevel(region: number, upgrades: readonly boolean[] = [], arena = false): Level {
  const prims: Prim[] = [];
  const L: Level = { region, prims, solids: [], rotors: [], spots: [], spawns: [], waters: [], props: [], mat: null, low: [], lamps: [], bounds: 60 };
  const rng = new Rng(77 + region);
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: Mat, o: Partial<Prim> = {}) =>
    prims.push({ k: 'box', x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hy: (y1 - y0) / 2, hz: (z1 - z0) / 2, yaw: 0, mat, solid: true, vis: true, taper: 1, ...o });
  const cyl = (x: number, z: number, r: number, y0: number, y1: number, mat: Mat, o: Partial<Prim> = {}) =>
    prims.push({ k: 'cyl', x, y: (y0 + y1) / 2, z, hx: r, hy: (y1 - y0) / 2, hz: r, yaw: 0, mat, solid: true, vis: true, taper: 1, ...o });
  const deco = { solid: false };
  /** Planked platform: solid slab plus visible boards. */
  const planks = (x0: number, x1: number, z0: number, z1: number, top: number, along: 'x' | 'z' = 'x') => {
    box(x0, x1, top - .5, top - .06, z0, z1, 'wood');
    box(x0, x1, top - .5, top, z0, z1, 'wood', { vis: false });
    const n = Math.max(1, Math.round((along === 'x' ? z1 - z0 : x1 - x0) / .8));
    for (let i = 0; i < n; i++) {
      const m: Mat = (i + rng.int(2)) % 2 ? 'plank' : 'plank2';
      if (along === 'x') { const w = (z1 - z0) / n; box(x0, x1, top - .1, top, z0 + i * w + .02, z0 + (i + 1) * w - .02, m, deco); }
      else { const w = (x1 - x0) / n; box(x0 + i * w + .02, x0 + (i + 1) * w - .02, top - .1, top, z0, z1, m, deco); }
    }
  };
  const lamp = (x: number, z: number, y: number, h = 2.9) => {
    cyl(x, z, .09, y, y + h, 'dark'); cyl(x, z, .2, y, y + .18, 'dark', deco);
    cyl(x, z, .26, y + h, y + h + .1, 'dark', deco); cyl(x, z, .19, y + h - .42, y + h, 'lamp', deco);
    L.lamps.push({ x, y: y + h - .2, z });
  };
  const rock = (x: number, z: number, r: number, top: number, depth: number) => {
    cyl(x, z, r, top - depth * .3, top, 'rock', { taper: 1.06, solid: false });
    cyl(x, z, r * .78, top - depth * .65, top - depth * .3, 'rock2', { taper: 1.25, solid: false });
    cyl(x, z, r * .42, top - depth, top - depth * .65, 'rock', { taper: 1.7, solid: false });
  };

  // ---------- the diner: the same in every region ----------
  rock(0, -3, 13.5, -.5, 13); rock(-7, 3, 7, -.5, 8); rock(7.5, 2, 7, -.5, 9);
  planks(-10, 10, -5, 8, 0);
  box(-10, 10, -.5, 0, -14.3, -5, 'cream');
  for (let i = 0; i < 16; i++) for (let j = 0; j < 9; j++) if ((i + j) % 2) box(-8 + i, -7 + i, 0, .012, -14 + j, -13 + j, 'red', deco);
  box(-8.3, 8.3, 0, 1.2, -14.3, -14, 'cream'); box(-8.3, 8.3, 2.9, 3.7, -14.3, -14, 'cream');
  box(-8.3, 8.3, 1.2, 2.9, -14.3, -14, 'cream', { vis: false });
  for (const x of [-8.15, -4.1, 0, 4.1, 8.15]) box(x - .15, x + .15, 1.2, 2.9, -14.3, -14, 'red', deco);
  for (const s of [-1, 1]) {
    const a = Math.min(s * 8, s * 8.3), b = Math.max(s * 8, s * 8.3);
    box(a, b, 0, 3.7, -14.3, -9.4, 'cream'); box(a, b, 0, .9, -9.4, -6.8, 'cream'); box(a - .02, b + .02, .9, 1.02, -9.4, -6.8, 'red');
    box(a - .02, b + .02, 0, .3, -14.3, -6.8, 'red', deco); box(s * 8.15 - .18, s * 8.15 + .18, 0, 3.7, -6.8, -6.45, 'red');
  }
  box(-8.9, 8.9, 3.7, 3.95, -14.8, -6.2, 'red');
  box(-8.2, 8.2, 3.95, 4.3, -14.1, -7, 'cream', { solid: false });
  for (let i = 0; i < 18; i++) box(-9 + i, -8 + i, 3.42, 3.7, -6.35, -5.55, i % 2 ? 'red' : 'cream', deco); // striped awning
  for (let i = 0; i < 18; i++) box(-9 + i, -8 + i, 3.2, 3.42, -5.7, -5.55, i % 2 ? 'red' : 'cream', deco);
  box(-5.6, 5.6, 0, 1, -11.7, -11.1, 'red'); box(-5.8, 5.8, 1, 1.1, -11.85, -10.95, 'steel');
  for (const x of [-4.4, -2.2, 0, 2.2, 4.4]) { cyl(x, -12.6, .07, 0, .6, 'steel', deco); cyl(x, -12.6, .3, .6, .72, 'red', deco); }
  // the Big Pot
  cyl(POT.x, POT.z, 1.25, 0, .3, 'dark'); cyl(POT.x, POT.z, POT.r, .3, POT.top, 'steel', { taper: 1.05 });
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; prims.push({ k: 'box', x: POT.x + Math.cos(a) * 1.05, y: 1, z: POT.z + Math.sin(a) * 1.05, hx: .3, hy: .22, hz: .05, yaw: -a + Math.PI / 2, mat: 'steel', solid: false, vis: true, taper: 1 }); }
  // winch, mystery post, tool rack, order board
  cyl(5.9, -5.6, .45, 0, .5, 'dark'); cyl(5.9, -5.6, .28, .5, 1.15, 'brass'); box(5.75, 6.05, 0, 3.4, -6.1, -5.85, 'dark');
  box(-.12, .12, 3.45, 3.62, -8.4, -2.8, 'dark', deco); box(-.3, .3, 3.3, 3.5, -7.1, -6.7, 'brass', deco); box(-.1, .1, 3.3, 3.7, -2.95, -2.8, 'dark', deco);
  cyl(-6.6, -5.4, .08, 0, 1, 'dark'); box(-7, -6.2, 1, 1.55, -5.65, -5.15, 'lilac'); box(-6.95, -6.25, 1.55, 1.65, -5.6, -5.2, 'brass', deco);
  box(7.2, 7.95, 0, 2.3, -12.4, -10.2, 'wood'); for (const y of [.7, 1.4]) box(7.1, 7.9, y, y + .08, -12.3, -10.3, 'plank2', deco);
  L.spots.push({ id: 'pot', x: POT.x, y: 1, z: POT.z, r: 2.6 }, { id: 'winch', x: 5.9, y: .9, z: -5.6, r: 2 }, { id: 'mystery', x: -6.6, y: 1.2, z: -5.4, r: 2 }, { id: 'rack', x: 7.4, y: 1.1, z: -11.3, r: 2.2 });
  // bolts that hold it all on
  for (const b of BOLTS) { cyl(b.x, b.z, .42, 0, .16, 'steel', deco); }
  for (let i = 0; i < 4; i++) L.spawns.push({ x: -2.4 + i * 1.6, y: 0, z: 1 });
  lamp(-9.4, -5.6, 0); lamp(9.4, -5.6, 0);
  L.lamps.push({ x: -4, y: 3.2, z: -9 }, { x: 4, y: 3.2, z: -9 });
  if (upgrades[UP.mat]) { L.mat = { x: 0, z: -3.6, r: 1 }; cyl(0, -3.6, 1.1, 0, .1, 'dark', deco); cyl(0, -3.6, .95, .1, .16, 'rubber', deco); }

  // gaps in the bumper rails where paths leave the deck: [side, from, to]
  let gaps: ['l' | 'r' | 'f', number, number][] = [];
  if (arena) {
    // The jetties are hauled in for a giant; only the main deck is left.
    L.waters.push({ x: 0, z: 22, r: 6 });
    L.props.push({ type: 2, x: -8, y: .6, z: 5 }, { type: 0, x: 6, y: .6, z: -3 }, { type: 1, x: 7, y: .5, z: -3.4 }, { type: 2, x: 8, y: .6, z: 5 }, { type: 0, x: -5, y: .6, z: -4 }, { type: 1, x: -8.6, y: .5, z: 2 }, { type: 3, x: 8.6, y: .5, z: 1 });
    lamp(-9.4, 7.4, 0); lamp(9.4, 7.4, 0);
  } else if (region === 0) {
    planks(-2, 2, 8, 18, 0); rock(0, 13, 2.6, -.5, 7);
    for (const [x, z] of [[-1.7, 10], [1.7, 13.5], [-1.7, 17.6]] as const) lamp(x, z, 0, 2.5);
    planks(-17, -11.4, 0, 11, -1.5, 'z'); rock(-14.2, 5.5, 4.4, -2, 8); for (let i = 0; i < 3; i++) box(-10.48 - i * .47, -10 - i * .47, -1.9, -.375 * (i + 1), 2.5, 5.5, 'rock');
    planks(11.4, 16.5, 2, 14, -1.5, 'z'); rock(14, 8, 4.4, -2, 8); for (let i = 0; i < 3; i++) box(10 + i * .47, 10.48 + i * .47, -1.9, -.375 * (i + 1), 3.5, 6.5, 'rock');
    lamp(-16.5, 10.4, -1.5); lamp(16, 13.4, -1.5); lamp(-16.5, .6, -1.5, 2.2);
    L.low.push([-17, 0, -11, 11], [11, 2, 16.5, 14]);
    gaps = [['l', 2.5, 5.5], ['r', 3.5, 6.5], ['f', -2, 2]];
    L.waters.push({ x: 0, z: 30, r: 9 }, { x: -23, z: 14, r: 6 }, { x: 22, z: 20, r: 6 }, { x: -10, z: 21, r: 5 });
    L.props.push({ type: 2, x: -8, y: .6, z: 5 }, { type: 0, x: 6, y: .6, z: -3 }, { type: 1, x: 7, y: .5, z: -3.4 }, { type: 2, x: -14, y: -1, z: 8 }, { type: 3, x: 13.5, y: -1, z: 10 }, { type: 1, x: 8.6, y: .5, z: 6 }, { type: 0, x: -5, y: .6, z: -7 }, { type: 2, x: 8, y: .6, z: 5 });
  } else if (region === 1) {
    planks(-1.8, 1.8, 8, 15.4, 0); rock(0, 22, 7, -.5, 10); cyl(0, 22, 7.4, -.6, 0, 'moss');
    cyl(0, 22, 1.5, 0, 4.6, 'cream', { taper: .8 }); cyl(0, 22, 1.7, 0, .4, 'rock2', deco); cyl(0, 22, 1.35, 4.6, 5.9, 'red', { taper: .1, solid: false });
    L.rotors.push({ x: 0, y: .62, z: 22, len: 5.3, hy: .2, hw: .32, blades: 2, speed: .75 });
    box(-10.7, -10, -.5, .4, 2.6, 5.4, 'rock'); cyl(-14.6, 4, 4.1, -.6, .8, 'moss'); rock(-14.6, 4, 3.9, .2, 8); lamp(-17.6, 5, .8, 2.4);
    box(10, 14, -.5, 0, 3, 5.6, 'plank'); cyl(16.6, 4.3, 3.4, -.6, 0, 'moss'); rock(16.6, 4.3, 3.2, -.5, 8); lamp(18.8, 5.6, 0, 2.4);
    cyl(16.8, 3.6, .5, 0, 2.6, 'wood', { taper: .7 });
    gaps = [['l', 2.6, 5.4], ['r', 3, 5.6], ['f', -1.8, 1.8]];
    L.waters.push({ x: 0, z: 37, r: 7 }, { x: -15, z: 20, r: 7 }, { x: 16, z: 19, r: 6 }, { x: -25, z: 5, r: 4 });
    L.props.push({ type: 1, x: 7, y: .5, z: -3.4 }, { type: 0, x: 6, y: .6, z: -3 }, { type: 3, x: -13.6, y: 1.4, z: 5 }, { type: 1, x: -8, y: .5, z: 6 }, { type: 2, x: 8, y: .6, z: 6 }, { type: 0, x: -5, y: .6, z: -7 }, { type: 1, x: 16, y: .5, z: 6 }, { type: 3, x: 3.5, y: .5, z: 25 });
  } else {
    planks(-5, 5, 8, 14.5, -.45); rock(0, 11, 4.6, -.95, 8);
    box(10, 11, -.5, .4, -3, 0, 'tin'); box(11, 17.5, -.5, .8, -4, 4, 'wood'); rock(14.2, 0, 4.2, -.5, 9); box(10.95, 17.55, .72, .86, -4.05, 4.05, 'plank', deco);
    box(12.5, 14.5, .8, 1.25, 3, 4, 'jarRed'); box(11.5, 17, .8, 1.7, 4, 10.5, 'wood'); rock(14.2, 7.5, 3.6, .8, 9); box(11.45, 17.05, 1.62, 1.76, 3.95, 10.55, 'plank2', deco);
    box(-10.6, -10, -.5, -.25, 1, 5, 'tin'); planks(-17, -10.6, -1, 9, -.5, 'z'); rock(-13.8, 4, 4.6, -1, 8);
    for (const [x, z, r, h, m, y] of [[16.4, -2.8, .8, 1.9, 'jar', .8], [14.4, -3.2, .55, 1.3, 'jarGold', .8], [16.2, 9.6, .7, 1.8, 'jarRed', 1.7], [-16, 7.6, .9, 2.2, 'jar', -.5], [-16.2, .2, .65, 1.4, 'jarGold', -.5]] as const) {
      cyl(x, z, r, y, y + h, m); cyl(x, z, r * .8, y + h, y + h + .25, 'steel', deco);
    }
    lamp(-4.6, 14, -.45, 2.5); lamp(4.6, 14, -.45, 2.5); lamp(12, 10, 1.7, 2.3);
    gaps = [['l', 1, 5], ['r', -3, 0], ['f', -5, 5]];
    L.waters.push({ x: 0, z: 27, r: 8 }, { x: -19, z: 19, r: 6 }, { x: 22, z: 17, r: 6 }, { x: 25, z: 4, r: 4 });
    L.props.push({ type: 1, x: 7, y: .5, z: -3.4 }, { type: 1, x: 7.6, y: .5, z: -3 }, { type: 0, x: 6, y: .6, z: -3 }, { type: 1, x: 13, y: 1.3, z: 1 }, { type: 3, x: 15, y: 2.2, z: 7 }, { type: 1, x: -13, y: .1, z: 5 }, { type: 0, x: -5, y: .6, z: -7 }, { type: 2, x: 3, y: .2, z: 12 });
  }
  if (upgrades[UP.bumpers]) {
    const rail = (side: 'l' | 'r' | 'f', a: number, b: number) => {
      const cuts = gaps.filter(g => g[0] === side).sort((p, q) => p[1] - q[1]); let from = a;
      const seg = (p: number, q: number) => { if (q - p < .3) return; if (side === 'f') { box(p, q, 0, .55, 7.8, 8, 'red'); } else { const x = side === 'l' ? -10 : 9.8; box(x, x + .2, 0, .55, p, q, 'red'); } };
      for (const c of cuts) { seg(from, c[1]); from = c[2]; } seg(from, b);
    };
    rail('l', -5, 8); rail('r', -5, 8); rail('f', -10, 10);
  }
  L.solids = prims.filter(p => p.solid);
  return L;
}
