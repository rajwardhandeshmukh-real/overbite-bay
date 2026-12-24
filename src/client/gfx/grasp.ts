// How a hand is put together, and the poses it can take. Plain numbers, so the same bones are used to draw it, to close it round things, and to test that no finger goes through anything.
// Everything here is a right hand in its own space: the wrist at the origin, fingers pointing to -z, the back of the hand up (+y), the thumb on the -x side. A left hand is its mirror image.
export type P3 = [number, number, number];
/** Three bones of each finger, forefinger first, and where the knuckles are. */
export const LEN = [[.038, .029, .022], [.042, .032, .023], [.039, .03, .022], [.031, .023, .019]] as const;
export const KNUCKLE: readonly P3[] = [[-.0315, .001, -.056], [-.0105, .002, -.061], [.0105, .001, -.057], [.0315, -.001, -.049]];
export const THICK = [[.0118, .0112, .0106, .0092], [.012, .0114, .0108, .0094], [.0116, .011, .0104, .009], [.0104, .0098, .0092, .0082]] as const;
/** The thumb starts at the heel of the hand. */
export const THUMB = { at: [-.0255, -.006, .004] as P3, len: [.034, .03, .025], thick: [.0165, .0142, .0128, .0104] } as const;
/** 21 numbers: for each finger how far it is spread towards the thumb and how far its three joints are bent; then for the thumb: out, down, turned, and its two joints. Radians. */
export type Pose = readonly number[];
export const JOINTS = 21;
const F = (s: number, a: number, b: number, c: number) => [s, a, b, c];
export const POSES = {
  /** Hanging loose. */ rest: [...F(.05, .3, .38, .22), ...F(.01, .36, .44, .26), ...F(-.03, .42, .48, .28), ...F(-.08, .46, .5, .3), .62, .3, 1, .2, .18],
  /** Held out, ready to take something. */ open: [...F(.12, .06, .16, .1), ...F(.02, .08, .18, .1), ...F(-.07, .1, .2, .12), ...F(-.17, .14, .22, .14), .95, .2, 1, .06, .05],
  flat: [...F(.04, .02, .05, .03), ...F(0, .03, .05, .03), ...F(-.03, .04, .05, .03), ...F(-.07, .05, .06, .04), .5, .16, 1, .04, .03],
  /** Fingers together and slightly hollow: a paddle. */ cup: [...F(-.02, .2, .2, .12), ...F(0, .2, .2, .12), ...F(.02, .22, .2, .12), ...F(.05, .24, .22, .14), .3, .34, 1, .1, .08],
  fist: [...F(0, 1.35, 1.6, .9), ...F(0, 1.4, 1.65, .9), ...F(0, 1.42, 1.65, .9), ...F(0, 1.42, 1.6, .9), .22, .75, 1, .75, .6],
  point: [...F(.03, .04, .1, .06), ...F(0, 1.2, 1.5, .8), ...F(0, 1.3, 1.55, .8), ...F(0, 1.35, 1.5, .8), .3, .7, 1, .55, .45],
} satisfies Record<string, Pose>;
export const mixPose = (a: Pose, b: Pose, u: number, o: number[] = []): number[] => { for (let i = 0; i < JOINTS; i++) o[i] = a[i]! + (b[i]! - a[i]!) * u; return o; };
export interface Cap { a: P3; b: P3; r: number; r2: number }
/** The way a bone points. */
export const along = (spread: number, bent: number): P3 => [-Math.cos(bent) * Math.sin(spread), -Math.sin(bent), -Math.cos(bent) * Math.cos(spread)];
/** The same for the thumb, whose joints bend sideways across the palm. */
export function thumbWay(out: number, down: number, turned: number, bent: number): P3 { const x = Math.sin(bent) * Math.sin(turned), y0 = -Math.sin(bent) * Math.cos(turned), z0 = -Math.cos(bent), c = Math.cos(down), s = Math.sin(down), y = y0 * c + z0 * s, z = -y0 * s + z0 * c, C = Math.cos(out), S = Math.sin(out); return [x * C + z * S, y, -x * S + z * C]; }
const step = (a: P3, d: P3, l: number): P3 => [a[0] + d[0] * l, a[1] + d[1] * l, a[2] + d[2] * l];
/** One finger (0 to 3) or the thumb (4) as three rounded sticks. */
export function finger(i: number, p: Pose): Cap[] {
  const o: Cap[] = []; if (i < 4) { let a = KNUCKLE[i]!, bent = 0; for (let k = 0; k < 3; k++) { bent += p[i * 4 + 1 + k]!; const b = step(a, along(p[i * 4]!, bent), LEN[i]![k]!); o.push({ a, b, r: THICK[i]![k]!, r2: THICK[i]![k + 1]! }); a = b; } return o; }
  let a: P3 = [...THUMB.at], bent = 0; for (let k = 0; k < 3; k++) { if (k) bent += p[18 + k]!; const b = step(a, thumbWay(p[16]!, p[17]!, p[18]!, bent), THUMB.len[k]!); o.push({ a, b, r: THUMB.thick[k]!, r2: THUMB.thick[k + 1]! }); a = b; } return o;
}
/** The palm: four bones under the skin, and the two pads at its heel. */
export const PALM: readonly Cap[] = [...KNUCKLE.map((k): Cap => ({ a: [k[0] * .82, -.0005, .018], b: [k[0], k[1] - .002, k[2]], r: .0158, r2: .0138 })), { a: [-.022, -.006, .012], b: [-.027, -.005, -.026], r: .0165, r2: .0135 }, { a: [.024, -.006, .012], b: [.0285, -.005, -.032], r: .0162, r2: .0135 }];
/** How far a trigger turns when it is squeezed. */
export const SQUEEZE = -.3;
/** The middle of the palm's skin, where a held bar crosses it. */
export const HOLLOW: P3 = [0, -.0165, -.042];
