// How the machete is held, swung and shown.
// A cut is a sweep in one plane: the hand travels, the blade turns round it, and the edge looks where the blade is going, because that is what makes it a cut and not a slap. The home run is a slap.
import { clamp, FREE, ramp, type Now, type Play, type Pose } from './kind.ts';
type V = readonly [number, number, number];
/** One moment: seconds, where the hand is, where the blade points, where its edge looks. */
type At = readonly number[];
const len = (a: V) => Math.hypot(a[0], a[1], a[2]) || 1, unit = (a: V): V => { const l = len(a); return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Through all the moments without stopping at any. */
const through = (K: readonly At[], t: number): number[] => { let i = 0; while (i < K.length - 2 && K[i + 1]![0]! <= t) i++; const a = K[i]!, b = K[i + 1]!, p = K[i - 1] ?? a, q = K[i + 2] ?? b, h = b[0]! - a[0]!, u = clamp((t - a[0]!) / h), u2 = u * u, u3 = u2 * u, o: number[] = []; for (let j = 1; j < 10; j++) { const m = i ? (b[j]! - p[j]!) / (b[0]! - p[0]!) * h : 0, n = i < K.length - 2 ? (q[j]! - a[j]!) / (q[0]! - a[0]!) * h : 0; o.push((2 * u3 - 3 * u2 + 1) * a[j]! + (u3 - 2 * u2 + u) * m + (3 * u2 - 2 * u3) * b[j]! + (u3 - u2) * n); } return o; };
const mix = (a: readonly number[], b: readonly number[], w: number) => w <= 0 ? [...a] : a.map((v, i) => v + (b[i]! - v) * w);
/** The way it is held, as a place and two directions instead of three angles: those can be mixed. And back. */
const plain = (o: Pose): number[] => { const [sx, cx, sy, cy, sz, cz] = [Math.sin(o.rx), Math.cos(o.rx), Math.sin(o.ry), Math.cos(o.ry), Math.sin(o.rz), Math.cos(o.rz)]; return [o.x, o.y, o.z, -sy * cx, sx, -cy * cx, cy * sz - sy * sx * cz, -cx * cz, -sy * sz - cy * sx * cz]; };
const pose = (a: readonly number[], o: Pose) => { const z = unit([-a[3]!, -a[4]!, -a[5]!]), e: V = [-a[6]!, -a[7]!, -a[8]!], k = dot(e, z), y = unit([e[0] - z[0] * k, e[1] - z[1] * k, e[2] - z[2] * k]), x = cross(y, z); o.x = a[0]!; o.y = a[1]!; o.z = a[2]!; o.rx = Math.asin(-Math.max(-1, Math.min(1, z[1]))); o.ry = Math.atan2(z[0], z[2]); o.rz = Math.atan2(x[1], y[1]); };
/** A sweep towards `way`, out of straight ahead tilted by `up`: at each time how far round the blade is (degrees, 0 is straight ahead) and where the hand is. With `flat` it is the side that goes first. */
const sweep = (way: V, up: number, K: readonly (readonly [t: number, round: number, x: number, y: number, z: number])[], flat = false): At[] => { const u = unit([0, up, -1]), w0 = unit(way), k = dot(u, w0), w = unit([w0[0] - u[0] * k, w0[1] - u[1] * k, w0[2] - u[2] * k]); return K.map(([t, deg, x, y, z]) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), d: V = [u[0] * c + w[0] * s, u[1] * c + w[1] * s, u[2] * c + w[2] * s], q: V = [w[0] * c - u[0] * s, w[1] * c - u[1] * s, w[2] * c - u[2] * s], n = cross(d, q); return [t, x, y, z, ...d, ...(flat ? [-n[0], -n[1], -n[2]] : q)]; }); };
/** After a forehand it lies low on the left, and is carried back in front of you; after a backhand it already stands on the right. */
const LOW: At = [.52, .17, -.31, -.5, -.72, .3, -.6, -.25, -.85, -.4], HIGH: At = [.36, .41, -.1, -.5, .22, .93, -.2, -.2, -.1, -.95];
/** Four cuts, one after another for as long as the button is held: down from the right, back up from the left, a chop, and a level one back. */
const CUTS: readonly At[][] = [
  [...sweep([-.74, -.67, 0], .12, [[0, -50, .36, -.03, -.46], [.05, -40, .33, -.05, -.47], [.075, -10, .22, -.09, -.53], [.1, 24, .09, -.14, -.56], [.135, 54, -.05, -.21, -.54], [.19, 68, -.16, -.32, -.5]]), [.275, -.2, -.4, -.48, -.82, -.52, -.2, -.45, -.1, -.88], LOW],
  [...sweep([.86, .5, 0], .05, [[0, -82, -.02, -.27, -.5], [.045, -74, 0, -.26, -.5], [.075, -40, .07, -.21, -.55], [.1, 0, .17, -.14, -.58], [.13, 32, .3, -.07, -.56], [.16, 46, .39, -.02, -.53]]), [.215, .52, .03, -.49, .82, .56, -.12, .12, .05, -.99], [.27, .54, .03, -.49, .72, .69, -.1, .05, .08, -.99], HIGH],
  [...sweep([-.42, -.9, 0], .1, [[0, -64, .33, .02, -.44], [.05, -52, .3, .01, -.46], [.075, -20, .2, -.04, -.54], [.1, 14, .08, -.12, -.58], [.135, 38, -.01, -.23, -.56], [.19, 48, -.07, -.34, -.51]]), [.275, -.1, -.42, -.48, -.75, -.6, -.25, -.5, .1, -.86], LOW],
  [...sweep([.97, .2, 0], .1, [[0, -84, -.02, -.2, -.5], [.045, -76, 0, -.2, -.5], [.075, -42, .07, -.17, -.55], [.1, -2, .17, -.14, -.58], [.13, 30, .3, -.1, -.56], [.16, 44, .4, -.07, -.53]]), [.215, .53, -.04, -.49, .87, .47, -.12, .13, .05, -.99], [.27, .55, -.03, -.49, .74, .67, -.1, .05, .08, -.99], HIGH],
];
/** Wound up over the right shoulder, like a bat. */
const WOUND = [.3, -.02, -.44, .42, .86, .12, .55, -.2, -.8];
const BAT: At[] = [[0, ...WOUND], [.05, .33, -.03, -.47, .66, .55, -.5, .45, -.82, -.25], ...sweep([-.97, -.22, 0], .16, [[.085, -24, .29, -.08, -.55], [.115, 14, .18, -.12, -.61], [.15, 54, .04, -.15, -.6], [.2, 90, -.11, -.18, -.54], [.28, 104, -.24, -.24, -.49], [.36, 104, -.3, -.32, -.47]], true), [.66, .1, -.31, -.5, -.72, .3, -.6, -.1, -.9, -.35]];
/** Carried at a run: low, to the side, its point down and its edge turned in, so that it swings past the knee and not into it. */
const RUN = [.38, -.32, -.49, .12, -.31, -.94, -.94, -.3, .02];
/** Where a cut is `t` seconds in, and how much of it is left before it is only held again. */
const during = (k: number, nth: number, t: number, rest: readonly number[]): number[] => { const K = k === 2 ? BAT : CUTS[nth % 4]!, end = K[K.length - 1]![0]!, back = k === 2 ? .36 : .3; return t >= end + back ? [...rest] : mix(through(K, Math.min(t, end)), rest, ramp(t, end - (k === 2 ? .1 : .08), end + back)); };
const busy = (k: number) => k === 1 || k === 2, OVER = 1.05;
export const machete: Play = {
  hip: [.35, -.25, -.53, 1.03, .78], aim: [.34, -.19, -.55, 1.12, .7], kg: .65, hands: 1, reaches: .1, kick: [0, 0, 0],
  /* one side with a light running along it, the thumb across the edge, the other side, and a turn of the wrist for nobody in particular */
  show: { keys: [[0, .35, -.25, -.53, 1.03, .78, 0], [.55, .24, -.18, -.53, .7, 1.3, -.2], [1.2, .23, -.17, -.54, .64, 1.12, -.06], [1.9, .22, -.165, -.54, .6, .9, .12], [2.3, .24, -.17, -.52, .52, 1.08, -.1], [2.95, .24, -.165, -.52, .52, 1.1, -.18], [3.3, .24, -.16, -.54, .46, 1.12, .7], [3.68, .22, -.19, -.54, .36, 1.18, 2.72], [4.12, .22, -.185, -.54, .4, 1.24, 3.0], [4.42, .27, -.18, -.52, .8, .75, 1.1], [4.62, .34, -.22, -.52, 1.2, .5, -.4], [4.9, .35, -.25, -.53, 1.03, .78, 0]],
    shift: [1], snd: [[.08, 'lift'], [2.32, 'blade'], [2.75, 'blade'], [3.4, 'whoosh'], [4.4, 'whoosh']], left: [FREE, [2.3, .5, 'free'], [3.35, .42, 'away']] },
  swing(n: Now, o: Pose) {
    const wound = clamp(n.charge * 1.04) * n.ads, going = busy(n.k) && n.act < OVER; if (!going && n.run < .002 && wound < .002) return;
    let a = plain(o); if (n.run > .002) a = mix(a, [RUN[0]! + (o.x - .35) * .8, RUN[1]! + (o.y + .25) * .8, ...RUN.slice(2)], ramp(n.run, 0, 1)); if (wound > .002) { a = mix(a, WOUND, ramp(wound, 0, 1) * .5 + wound * .5); /* all the way back, the arm begins to tremble */ const s = ramp(wound, .9, 1) * .0025; a[0]! += Math.sin(n.t * 39) * s; a[1]! += Math.sin(n.t * 47) * s; }
    if (going) { const rest = a, was = busy(n.wasK) && n.was < OVER ? during(n.wasK, n.wasNth, n.was + n.act, rest) : rest; a = mix(was, during(n.k, n.nth, n.act, rest), ramp(n.act, 0, .055)); o.follow = ramp(n.act, .02, .1) * (1 - ramp(n.act, .25, .6)); }
    pose(a, o);
  },
  parts() {},
};
