// The shape of everything built on the islands. The pictures and the collisions both start from the numbers in this file, so what you see is what you bump into.
export type V = [x: number, y: number, z: number];
/** A solid piece in a building's own space, facing +z: kind, middle, half sizes, what it is made of, and its own turn. */
export type Part = [k: 'box' | 'cyl', x: number, y: number, z: number, hx: number, hy: number, hz: number, mat: number, yaw?: number];
const WOOD = 2, STONE = 3, METAL = 5, CLOTH = 1;
const cl = (v: number, a = 0, b = 1) => v < a ? a : v > b ? b : v, sm = (v: number) => { v = cl(v); return v * v * (3 - 2 * v); };
/** A leaning bar, as a row of small upright blocks. */
export function bar(a: V, b: V, r: number, mat: number, n = 0): Part[] {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], h = Math.hypot(dx, dz); n ||= Math.max(1, Math.ceil(Math.hypot(h, dy) / .32)); return Array.from({ length: n }, (_, i): Part => { const t = (i + .5) / n; return ['box', a[0] + dx * t, a[1] + dy * t, a[2] + dz * t, r, Math.abs(dy) / n / 2 + r * .8, h / n / 2 + r * .5, mat, h > .001 ? Math.atan2(dx, dz) : 0]; });
}
/** A sloping roof as steps you can walk up: eaves height, ridge height, middle, half depth at the eaves, half width. */
const roof = (y0: number, y1: number, z: number, hz: number, hx: number, mat: number, n = 4): Part[] => Array.from({ length: n }, (_, i): Part => { const h = (y1 - y0) / n; return ['box', 0, y0 + (i + .5) * h, z, hx, h / 2, Math.max(.2, hz * (1 - (i + .4) / n)), mat]; });

// ------------------------------------------------------------------ the wreck of the S.S. Gumline: bow at -x, torn open along +z
export const SHIP = { x0: -5.3, len: 12.2, deck: .95, keel: -.9, fore: .24, hole: [.32, .7] as const, ribs: [.35, .43, .51, .59, .665], broken: 2, mast: .47, house: [.765, .94] as const };
export const shipX = (s: number) => SHIP.x0 + s * SHIP.len;
export const shipBeam = (s: number) => 1.85 * (1 - Math.pow(1 - cl(s / .45), 2.1)) * (1 - .3 * sm((s - .72) / .28));
export const shipTop = (s: number) => 2.3 + 1.35 * Math.pow(1 - cl(s / .45), 1.6) + .4 * sm((s - .7) / .3);
/** A point on the hull: `s` from bow to stern, `v` from keel to rail, `sd` which side. */
export const hullAt = (s: number, v: number, sd: number): V => [shipX(s) - Math.pow(1 - cl(s / .3), 2) * v * 1.1, SHIP.keel + (shipTop(s) - SHIP.keel) * v, sd * shipBeam(s) * (.5 + .5 * Math.pow(v, .45))];
export const deckV = (s: number) => (SHIP.deck - SHIP.keel) / (shipTop(s) - SHIP.keel);
/** One rib, from the deck up and curling in over it. */
export function ribAt(k: number): V[] { const s = SHIP.ribs[k]!, v0 = deckV(s) - .12, out: V[] = []; const end = k === SHIP.broken ? .42 : 1; for (let i = 0; i <= 5; i++) { const v = v0 + (1 - v0) * i / 5 * (k === SHIP.broken ? .55 : 1), p = hullAt(s, v, 1); out.push([p[0], p[1], p[2] - .07]); } if (end === 1) { const w = shipBeam(s), h = shipTop(s); out.push([shipX(s), h + .22, w * .9], [shipX(s), h + .4, w * .72], [shipX(s), h + .5, w * .5]); } return out; }
function wreck(): Part[] {
  const l: Part[] = [], N = 13, D = SHIP.deck; for (let i = 0; i < N; i++) {
    const s0 = i / N, s1 = (i + 1) / N, s = (s0 + s1) / 2, half = SHIP.len / N / 2 + .02, w = Math.abs(hullAt(s, deckV(s), 1)[2]); l.push(['box', shipX(s), (D - 1.6) / 2, 0, half, (D + 1.6) / 2, w, WOOD]);
    if (s < SHIP.fore) { const h = shipTop(s) - .42; l.push(['box', shipX(s), (D + h) / 2, 0, half, (h - D) / 2, w, METAL]); }
    for (const sd of [1, -1]) { if (sd > 0 && s > SHIP.hole[0] && s < SHIP.hole[1]) continue; const a = hullAt(s0, .82, sd), b = hullAt(s1, .82, sd), dx = b[0] - a[0], dz = b[2] - a[2], top = shipTop(s) + .04; l.push(['box', (a[0] + b[0]) / 2, (D - .4 + top) / 2, (a[2] + b[2]) / 2 - sd * .05, Math.hypot(dx, dz) / 2 + .04, (top - D + .4) / 2, .11, METAL, Math.atan2(-dz, dx)]); }
  }
  { const h = shipTop(1), w = shipBeam(1); l.push(['box', shipX(1), (h - 1) / 2, 0, .1, (h + 1) / 2, w, METAL]); }
  for (let k = 0; k < SHIP.ribs.length; k++) { const p = ribAt(k); for (let i = 1; i < p.length; i++) l.push(...bar(p[i - 1]!, p[i]!, .09, METAL, 1)); }
  const [h0, h1] = SHIP.house, hx = (shipX(h1) - shipX(h0)) / 2, hc = (shipX(h1) + shipX(h0)) / 2, m = shipX(SHIP.mast); l.push(['box', hc, D + 1.05, 0, hx, 1.05, 1.1, WOOD], ['box', hc, D + 2.17, 0, hx + .2, .08, 1.32, WOOD], ['cyl', hc + .35, D + 2.95, 0, .36, .75, 0, METAL], ['cyl', m, 3.9, 0, .14, 3.1, 0, WOOD], ['cyl', m, 5.75, 0, .46, .34, 0, WOOD], ['box', m, 4.75, 0, .06, .06, 1.35, WOOD], ['box', shipX(1) + .42, .15, 0, .34, .6, .1, METAL]); return l;
}

// ------------------------------------------------------------------ the dinghy at the end of every pier: bow at +z, y = 0 is the still water
export const BOAT = { z0: -2.25, z1: 2.8, keel: -.42, floor: .16, bow: 1.75, seats: [-1.15, .35] as const };
export const boatHalf = (z: number) => 1.18 * Math.pow(1 - Math.pow(cl((z + .3) / 3.1), 2.3), .72) * (1 - .16 * Math.pow(cl((-.3 - z) / 1.95), 2));
export const boatRail = (z: number) => .74 + .42 * Math.pow(cl((z + .4) / 3.2), 2);
/** A point on the hull, `v` from the bottom to the rail. */
export const boatAt = (z: number, v: number, sd: number): V => [sd * boatHalf(z) * (.64 + .36 * Math.pow(v, .6)), BOAT.keel + (boatRail(z) - BOAT.keel) * v, z + Math.max(0, z - 1.4) * (v - 1) * .22];
/** The hull's width where it meets the water, as a share of its width at the rail. */
export const WATERLINE = .84;
function dinghy(): Part[] {
  const l: Part[] = [], N = 10, L = BOAT.z1 - BOAT.z0; for (let i = 0; i < N; i++) {
    const z0 = BOAT.z0 + L * i / N, z1 = z0 + L / N, z = (z0 + z1) / 2, w = boatHalf(z), top = z > BOAT.bow ? boatRail(z) - .06 : BOAT.floor; l.push(['box', 0, (BOAT.keel + top) / 2, z, Math.max(.05, w * .94), (top - BOAT.keel) / 2, L / N / 2 + .01, WOOD]);
    for (const sd of [1, -1]) { const a = boatHalf(z0) * .97 * sd, b = boatHalf(z1) * .97 * sd; l.push(['box', (a + b) / 2, (BOAT.keel + boatRail(z)) / 2, z, .055, (boatRail(z) - BOAT.keel) / 2, Math.hypot(b - a, L / N) / 2 + .02, WOOD, Math.atan2(b - a, L / N)]); }
  }
  l.push(['box', 0, .16, BOAT.z0, boatHalf(BOAT.z0) * .95, .58, .06, WOOD]); for (const z of BOAT.seats) l.push(['box', 0, .37, z, boatHalf(z) * .94, .21, .19, WOOD]); l.push(['box', 0, .62, BOAT.z0 - .2, .19, .58, .24, METAL]); return l;
}
/** Where the dinghy is tied up, for a pier starting at x, z, heading `a`, `len` metres long. */
export const boatSpot = (p: readonly [number, number, number, number]) => { const [x, z, a, len] = p, e = len - 2.2; return { x: x + Math.sin(a) * e + Math.cos(a) * 5.2, z: z + Math.cos(a) * e - Math.sin(a) * 5.2, yaw: a + .12 }; };
/** The posts of a pier: sideways, and along. The deck widens for the last 4.4 metres. */
export function pierPosts(len: number): [number, number][] { const l: [number, number][] = []; for (let z = 2; z < len - 1; z += 3.4) for (const s of [-1, 1]) l.push([s * (z > len - 4.4 ? 3.2 : 1.5), z]); for (const s of [-1, 1]) l.push([s * 3.2, len - .3]); return l; }
export const pierParts = (len: number): Part[] => [['box', 0, -.12, len / 2, 1.6, .12, len / 2, WOOD], ['box', 0, -.12, len - 2.2, 3.4, .12, 2.2, WOOD], ['box', -1.3, -.24, len / 2, .1, .1, len / 2, WOOD], ['box', 1.3, -.24, len / 2, .1, .1, len / 2, WOOD], ...pierPosts(len).map(([x, z]): Part => ['cyl', x, -2.1, z, .16, 2.7, 0, WOOD]), ['box', 3.24, .24, len - 1.5, .1, .4, .4, CLOTH]];

// ------------------------------------------------------------------ everything else
const HUT: Part[] = [['box', 0, .15, 0, 2.9, .15, 2.2, WOOD], ['box', 0, 1.6, -2.05, 2.8, 1.35, .1, WOOD], ['box', -2.75, 1.6, -.4, .1, 1.35, 1.7, WOOD], ['box', 2.75, 1.6, -.4, .1, 1.35, 1.7, WOOD], ['box', -2.75, 1.7, 1.3, .1, 1.4, .1, WOOD], ['box', 2.75, 1.7, 1.3, .1, 1.4, .1, WOOD], ['box', 0, .81, 1.35, 2.75, .51, .36, WOOD],
  ['box', 0, 2.03, -1.8, 2.5, .58, .2, WOOD], ['box', 2, 1.47, 1.3, .21, .15, .17, METAL], ['box', -2.75, 1.35, 1.95, .3, 1.1, .05, METAL], ['box', 0, 3.35, 2.72, 1.65, .5, .08, WOOD], ['box', 0, 2.8, 1.75, 3.08, .13, .3, CLOTH], ['box', 0, 2.52, 2.32, 3.08, .24, .28, CLOTH]];
const RAIL = (x: number): Part[] => bar([x, .85, 7.1], [x, 6, 2.15], .035, WOOD, 13);
const brace = (x0: number, z0: number, x1: number, z1: number): Part[] => bar([x0, 1.24, z0], [x1, 3.98, z1], .05, WOOD, 9);
export const STRUCTS: Record<string, Part[]> = {
  hut0: [...HUT, ...roof(2.92, 4.48, .1, 3.35, 3.45, WOOD)], hut1: [...HUT, ...roof(2.86, 4.74, .1, 3.35, 3.45, WOOD, 5)], hut2: [...HUT, ['box', 0, 3.38, .05, 3.35, .2, 2.88, METAL]],
  scale: [['cyl', 0, .18, 0, 1.75, .18, 0, METAL], ['box', 0, 1.9, -1.9, .22, 1.9, .18, METAL], ['box', -1.3, 1.2, -1.9, .1, 1.2, .1, WOOD], ['box', 1.3, 1.2, -1.9, .1, 1.2, .1, WOOD], ['box', 0, 2.2, -1.76, 1.5, .25, .07, WOOD], ['box', 0, 3.75, -1.84, .95, .36, .18, METAL], ['box', 0, 3.75, -1.84, .7, .7, .18, METAL], ['box', 0, 3.75, -1.84, .38, .93, .18, METAL]],
  grill: [['box', 0, .47, 0, 1.05, .47, .55, METAL], ['box', 1.35, .84, 0, .25, .03, .45, WOOD], ['cyl', 1.4, .96, -.25, .06, .1, 0, METAL]],
  slots: [['box', 0, 1.05, -.03, .55, 1.05, .42, METAL], ['box', 0, .08, 0, .6, .08, .5, METAL], ['box', 0, .42, .49, .32, .16, .1, METAL], ['box', 0, 1.38, .475, .52, .32, .085, METAL], ['box', .68, 1.48, .1, .09, .42, .09, METAL], ['box', 0, 2.28, .05, .58, .18, .25, METAL], ['box', 0, 2.67, .05, .2, .22, .18, METAL]],
  bell: [['box', -.9, 1.3, 0, .12, 1.35, .12, WOOD], ['box', .9, 1.3, 0, .12, 1.35, .12, WOOD], ['box', 0, 2.69, 0, 1.25, .11, .14, WOOD], ['box', 0, 2.98, 0, .6, .16, .04, WOOD], ['cyl', 0, 2.27, 0, .3, .3, 0, METAL], ...bar([-.9, 2.05, 0], [-.32, 2.62, 0], .05, WOOD, 3), ...bar([.9, 2.05, 0], [.32, 2.62, 0], .05, WOOD, 3), ['cyl', -.9, .05, 0, .38, .22, 0, STONE], ['cyl', .9, .05, 0, .38, .22, 0, STONE]],
  parasol: [['cyl', 0, 1.35, 0, .06, 1.4, 0, METAL], ['cyl', 0, .05, 0, .43, .06, 0, METAL], ['cyl', 0, .74, 0, .75, .04, 0, WOOD], ['cyl', .3, .88, .2, .06, .1, 0, METAL], ['cyl', -.32, .88, -.1, .06, .1, 0, METAL], ['cyl', 0, 2.25, 0, 1.72, .17, 0, CLOTH], ['cyl', 0, 2.5, 0, 1.2, .09, 0, CLOTH], ['cyl', 0, 2.72, 0, .62, .14, 0, CLOTH]],
  tent: [['box', 0, .25, 0, 1.22, .25, 1.6, CLOTH], ['box', 0, .75, 0, .82, .25, 1.6, CLOTH], ['box', 0, 1.25, 0, .42, .25, 1.6, CLOTH], ['box', 0, 1.65, 0, .13, .16, 1.63, CLOTH], ['cyl', 0, 1, 1.63, .05, 1, 0, WOOD], ['cyl', 0, 1, -1.63, .05, 1, 0, WOOD], ['box', -.85, .4, 1.76, .3, .4, .1, CLOTH, .4], ['box', .85, .4, 1.76, .3, .4, .1, CLOTH, -.4], ['box', 0, .9, 1.68, .34, .75, .06, CLOTH]],
  cabin: [['box', 0, .2, 0, 3.2, .2, 2.6, WOOD], ['box', 0, 1.88, -.3, 3.08, 1.5, 2.23, WOOD], ['box', .2, 1.5, 1.98, .7, 1.12, .08, WOOD], ['box', -1.7, 1.85, 1.98, .58, .58, .1, WOOD], ['box', 1.9, 1.85, 1.98, .58, .58, .1, WOOD], ['box', -3, 1.75, 2.45, .09, 1.45, .09, WOOD], ['box', 3, 1.75, 2.45, .09, 1.45, .09, WOOD], ['box', .2, 3, 2.07, .95, .3, .07, WOOD], ['box', -2.1, 2.9, -1.8, .45, 2.8, .45, STONE], ...roof(3.06, 5.3, -.3, 3.35, 3.5, WOOD, 5)],
  tower: [...[-1.3, 1.3].flatMap(x => [-1.3, 1.3].map((z): Part => ['box', x, 2.6, z, .14, 2.7, .14, WOOD])), ['box', 0, 5.2, 0, 1.8, .12, 1.8, WOOD], ['box', 0, 5.75, -1.75, 1.85, .48, .06, WOOD], ['box', -1.75, 5.75, 0, .06, .48, 1.8, WOOD], ['box', 1.75, 5.75, 0, .06, .48, 1.8, WOOD], ...[-1.7, 1.7].flatMap(x => [-1.7, 1.7].map((z): Part => ['box', x, 6.8, z, .07, 1.5, .07, WOOD])), ['box', 0, 8.32, 0, 1.98, .14, 1.98, WOOD], ['box', 0, 8.65, 0, 1.45, .3, 1.45, WOOD], ['box', 0, 9.25, 0, .62, .4, .62, WOOD], ...Array.from({ length: 12 }, (_, i): Part => ['box', 0, .22 + i * .44, 6.8 - i * .42, .6, .06, .24, WOOD]), ...RAIL(-.62), ...RAIL(.62), ...[-.62, .62].flatMap(x => bar([x, .1, 6.95], [x, 5.05, 2.1], .06, WOOD, 13)), ...[-1.35, 1.35].flatMap(z => [...brace(-1.16, z, 1.16, z), ...brace(1.16, z, -1.16, z)]), ...[-1.35, 1.35].flatMap(x => [...brace(x, -1.16, x, 1.16), ...brace(x, 1.16, x, -1.16)])],
  log: [['cyl', 0, .3, 0, .3, .3, 0, WOOD], ['box', 0, .3, 0, 1.6, .3, .3, WOOD]],
  bench: [['box', 0, .27, 0, .8, .27, .26, WOOD], ['box', 0, .74, -.28, .8, .26, .05, WOOD]],
  sign: [['box', 0, .9, 0, .08, .9, .08, WOOD], ['box', 0, 1.62, .1, .85, .4, .06, WOOD]],
  container: [['box', 0, 1.33, 0, 3.04, 1.33, 1.25, METAL]],
  wreck: wreck(),
  bigtooth: [['cyl', 0, -.4, 0, 2.84, .64, 0, STONE], ['box', 0, .2, 2.86, .65, .17, .3, STONE], ['box', 0, 1.35, 2.58, .55, 1.25, .12, WOOD], ['box', 0, 2.62, 2.67, .5, .2, .06, WOOD], ['cyl', -.95, 4.4, -1, .19, .6, 0, METAL], ['cyl', 0, -.2, 0, 2.5, 1.4, 0, STONE], ['cyl', 0, 2.1, 0, 2.68, .95, 0, STONE], ['cyl', 0, 3.35, 0, 2.3, .2, 0, STONE], ...[-1.2, 1.2].flatMap(x => [-1.2, 1.2].map((z): Part => ['cyl', x, 3.75, z, .86, .62, 0, STONE]))],
  fang: ([[-4.5, -1, 2.05], [-1, 3, 1.9], [3, 5, 1.72], [5, 6.6, 1.52], [6.6, 7.8, 1.26], [7.8, 9, 1], [9, 9.8, .76], [9.8, 10.6, .55], [10.6, 11.4, .26]] as const).map(([a, b, r]): Part => ['cyl', 0, (a + b) / 2, 0, r, (b - a) / 2, 0, STONE]).concat([['cyl', 1.3, -1, .8, 1.15, .62, 0, STONE], ['cyl', -1.4, -1.1, -.6, 1, .55, 0, STONE]]),
  post: [['cyl', 0, .55, 0, .15, .55, 0, WOOD]],
  lamp: [['cyl', 0, 1.5, 0, .08, 1.5, 0, METAL], ['cyl', 0, .08, 0, .19, .08, 0, METAL], ['box', .2, 3.18, 0, .24, .1, .05, METAL], ['cyl', .52, 2.94, 0, .24, .18, 0, METAL]],
  cabinet: [['box', 0, .66, .02, .3, .66, .37, METAL]],
  boat: dinghy(),
  stone: [['box', 0, .45, 0, .52, .85, .33, STONE], ['box', 0, 1.65, 0, .4, .5, .24, STONE]],
};
