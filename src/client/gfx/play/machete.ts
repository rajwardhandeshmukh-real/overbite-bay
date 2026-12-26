// How the machete is held, swung and shown.
// A cut is a sweep in one plane: the hand travels, the blade turns round it, and the edge looks where the blade is going, because that is what makes it a cut and not a slap. The home run is a slap.
// After each cut the wrist rolls over, edge down, for the next one: after a forehand the palm looks up and turns down, after a backhand it looks down and turns up. So one cut is already the beginning of the other.
import { clamp, FREE, ramp, type Now, type Play, type Pose } from './kind.ts';
type V = readonly [number, number, number];
/** One moment: seconds, where the hand is, and how the thing in it is turned (a quaternion). Everything here is a turn and never two directions: halfway between two directions there may be nothing at all, and there the blade would flip over. */
type At = readonly number[];
const len = (a: V) => Math.hypot(a[0], a[1], a[2]) || 1, unit = (a: V): V => { const l = len(a); return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** How it is turned when the blade points along `d` and its edge looks towards `e`. */
const turned = (d: V, e: V): number[] => { const z = unit([-d[0], -d[1], -d[2]]), k = dot(e, z), y = unit([z[0] * k - e[0], z[1] * k - e[1], z[2] * k - e[2]]), x = cross(y, z), t = x[0] + y[1] + z[2]; if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; } if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; } if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; } const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]; };
const held = (x: number, y: number, z: number, d: V, e: V): number[] => [x, y, z, ...turned(d, e)];
/** A turn and its opposite numbers are the same turn: along a row of moments always the one nearer to the last. */
const row = (K: readonly At[]): At[] => { const o: At[] = []; for (const k of K) { const p = o[o.length - 1]; o.push(p && p[4]! * k[4]! + p[5]! * k[5]! + p[6]! * k[6]! + p[7]! * k[7]! < 0 ? k.map((v, i) => i > 3 ? -v : v) : k); } return o; };
/** Through all the moments without stopping at any. */
const through = (K: readonly At[], t: number): number[] => { let i = 0; while (i < K.length - 2 && K[i + 1]![0]! <= t) i++; const a = K[i]!, b = K[i + 1]!, p = K[i - 1] ?? a, q = K[i + 2] ?? b, h = b[0]! - a[0]!, u = clamp((t - a[0]!) / h), u2 = u * u, u3 = u2 * u, o: number[] = []; for (let j = 1; j < 8; j++) { const m = i ? (b[j]! - p[j]!) / (b[0]! - p[0]!) * h : 0, n = i < K.length - 2 ? (q[j]! - a[j]!) / (q[0]! - a[0]!) * h : 0; o.push((2 * u3 - 3 * u2 + 1) * a[j]! + (u3 - 2 * u2 + u) * m + (3 * u2 - 2 * u3) * b[j]! + (u3 - u2) * n); } const l = Math.hypot(o[3]!, o[4]!, o[5]!, o[6]!) || 1; for (let j = 3; j < 7; j++) o[j]! /= l; return o; };
/** Which way round it is shorter from one to the other. */
const way = (a: readonly number[], b: readonly number[]) => a[3]! * b[3]! + a[4]! * b[4]! + a[5]! * b[5]! + a[6]! * b[6]! < 0 ? -1 : 1;
/** Part of the way from one to the other: the shorter way round, or `s`, where the one is about opposite the other and would change its mind from one picture to the next. */
const mix = (a: readonly number[], b: readonly number[], w: number, s = way(a, b)): number[] => { if (w <= 0) return [...a]; const c = Math.max(-1, Math.min(1, (a[3]! * b[3]! + a[4]! * b[4]! + a[5]! * b[5]! + a[6]! * b[6]!) * s)), th = Math.acos(c), n = Math.sin(th), p = n < .001 ? 1 - w : Math.sin((1 - w) * th) / n, q = (n < .001 ? w : Math.sin(w * th) / n) * s; return a.map((v, i) => i < 3 ? v + (b[i]! - v) * w : v * p + b[i]! * q); };
/** The way it is held, as a place and one turn instead of three angles: those can be mixed. And back. */
const plain = (o: Pose): number[] => { const [a, b, c, d, e, f] = [Math.sin(o.rx / 2), Math.cos(o.rx / 2), Math.sin(o.ry / 2), Math.cos(o.ry / 2), Math.sin(o.rz / 2), Math.cos(o.rz / 2)]; return [o.x, o.y, o.z, a * d * f + b * c * e, b * c * f - a * d * e, b * d * e - a * c * f, b * d * f + a * c * e]; };
const pose = (a: readonly number[], o: Pose) => { const [x, y, z, w] = [a[3]!, a[4]!, a[5]!, a[6]!]; o.x = a[0]!; o.y = a[1]!; o.z = a[2]!; o.rx = Math.asin(Math.max(-1, Math.min(1, 2 * (w * x - y * z)))); o.ry = Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y)); o.rz = Math.atan2(2 * (x * y + w * z), 1 - 2 * (x * x + z * z)); };
/** A sweep towards `way`, out of straight ahead tilted by `up`: at each time how far round the blade is (degrees, 0 is straight ahead) and where the hand is. With `flat` it is the side that goes first. */
const sweep = (way: V, up: number, K: readonly (readonly [t: number, round: number, x: number, y: number, z: number])[], flat = false): At[] => { const u = unit([0, up, -1]), w0 = unit(way), k = dot(u, w0), w = unit([w0[0] - u[0] * k, w0[1] - u[1] * k, w0[2] - u[2] * k]); return K.map(([t, deg, x, y, z]) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), d: V = [u[0] * c + w[0] * s, u[1] * c + w[1] * s, u[2] * c + w[2] * s], q: V = [w[0] * c - u[0] * s, w[1] * c - u[1] * s, w[2] * c - u[2] * s], n = cross(d, q); return [t, ...held(x, y, z, d, flat ? [-n[0], -n[1], -n[2]] : q)]; }); };
/** After a forehand it lies low on the left with the palm turned down, ready to come back; after a backhand it stands on the right, ready to come down. */
const LOW: At = [.46, ...held(.06, -.31, -.5, [-.91, -.12, -.4], [.12, -.4, -.91])], HIGH: At = [.44, ...held(.41, -.12, -.5, [.16, .94, -.3], [-.42, -.22, -.88])];
/** Four cuts, one after another for as long as the button is held: down from the right, back up from the left, a chop, and a level one back. */
const CUTS: readonly At[][] = [
  row([...sweep([-.74, -.67, 0], .12, [[0, -50, .36, -.03, -.46], [.05, -40, .33, -.05, -.47], [.075, -10, .22, -.09, -.53], [.1, 24, .09, -.14, -.56], [.135, 54, -.05, -.21, -.54], [.19, 68, -.16, -.32, -.5]]), [.265, ...held(-.2, -.4, -.48, [-.84, -.53, -.14], [-.3, -.8, .5])], [.36, ...held(-.1, -.375, -.49, [-.92, -.36, -.24], [0, -.85, -.5])], LOW]),
  row([...sweep([.86, .5, 0], .05, [[0, -82, -.02, -.27, -.5], [.045, -74, 0, -.26, -.5], [.075, -40, .07, -.21, -.55], [.1, 0, .17, -.14, -.58], [.13, 32, .3, -.07, -.56], [.16, 46, .39, -.02, -.53]]), [.22, ...held(.5, .03, -.49, [.8, .56, -.2], [.42, -.45, .78])], [.29, ...held(.53, .02, -.49, [.76, .62, -.18], [.45, -.75, .1])], [.365, ...held(.48, -.05, -.5, [.48, .86, -.18], [.1, -.5, -.75])], HIGH]),
  row([...sweep([-.42, -.9, 0], .1, [[0, -64, .33, .02, -.44], [.05, -52, .3, .01, -.46], [.075, -20, .2, -.04, -.54], [.1, 14, .08, -.12, -.58], [.135, 38, -.01, -.23, -.56], [.19, 48, -.07, -.34, -.51]]), [.265, ...held(-.12, -.42, -.48, [-.7, -.68, -.22], [-.45, -.6, .6])], [.36, ...held(-.07, -.385, -.49, [-.9, -.4, -.24], [-.1, -.85, -.45])], LOW]),
  row([...sweep([.97, .2, 0], .1, [[0, -84, -.02, -.2, -.5], [.045, -76, 0, -.2, -.5], [.075, -42, .07, -.17, -.55], [.1, -2, .17, -.14, -.58], [.13, 30, .3, -.1, -.56], [.16, 44, .4, -.07, -.53]]), [.22, ...held(.51, -.04, -.49, [.85, .4, -.2], [.3, -.45, .8])], [.29, ...held(.54, -.03, -.49, [.8, .58, -.1], [.45, -.75, .1])], [.365, ...held(.49, -.07, -.5, [.5, .85, -.18], [.1, -.5, -.75])], HIGH]),
];
/** Wound up over the right shoulder, like a bat, the wrist cocked so far that you see the flat it will hit with. */
const WOUND = held(.3, -.02, -.44, [.42, .86, .12], [.82, -.36, -.46]);
const BAT: readonly At[] = row([[0, ...WOUND], [.045, ...held(.33, -.03, -.47, [.66, .66, -.35], [.52, -.68, -.52])], ...sweep([-.97, -.22, 0], .16, [[.085, -24, .29, -.08, -.55], [.115, 14, .18, -.12, -.61], [.15, 54, .04, -.15, -.6], [.2, 90, -.11, -.18, -.54], [.28, 104, -.24, -.24, -.49], [.36, 104, -.3, -.32, -.47]], true), [.66, ...held(.1, -.31, -.5, [-.72, .3, -.6], [-.1, -.9, -.35])]]);
/** Carried at a run: low, to the side, its point down and its edge turned in, so that it swings past the knee and not into it. */
const RUN = held(.38, -.32, -.49, [.12, -.31, -.94], [-.94, -.3, .02]);
/** Where a cut is `t` seconds in, and how much of it is left before it is only held again. */
const during = (k: number, nth: number, t: number, rest: readonly number[]): number[] => { const K = k === 2 ? BAT : CUTS[nth % 4]!, end = K[K.length - 1]![0]!, back = k === 2 ? .36 : .3; return t >= end + back ? [...rest] : mix(through(K, Math.min(t, end)), rest, ramp(t, end - (k === 2 ? .1 : .08), end + back)); };
const busy = (k: number) => k === 1 || k === 2, OVER = 1.05;
export const machete: Play = {
  hip: [.35, -.25, -.53, 1.03, .78], aim: [.34, -.19, -.55, 1.12, .7], kg: .65, hands: 1, reaches: .1, kick: [0, 0, 0],
  /* one side with a light running along it, the thumb across the edge, the other side, and a turn of the wrist for nobody in particular */
  show: { keys: [[0, .35, -.25, -.53, 1.03, .78, 0], [.55, .24, -.18, -.53, .7, 1.3, -.2], [1.2, .23, -.17, -.54, .64, 1.12, -.06], [1.9, .22, -.165, -.54, .6, .9, .12], [2.3, .24, -.17, -.52, .52, 1.08, -.1], [2.95, .24, -.165, -.52, .52, 1.1, -.18], [3.3, .24, -.16, -.54, .46, 1.12, .7], [3.68, .22, -.19, -.54, .36, 1.18, 2.72], [4.12, .22, -.185, -.54, .4, 1.24, 3.0], [4.42, .27, -.18, -.52, .8, .75, 1.1], [4.62, .34, -.22, -.52, 1.2, .5, -.4], [4.9, .35, -.25, -.53, 1.03, .78, 0]],
    shift: [1], snd: [[.08, 'lift'], [2.32, 'blade'], [2.75, 'blade'], [3.4, 'whoosh'], [4.4, 'whoosh']], left: [FREE, [2.3, .5, 'free'], [3.35, .42, 'away']] },
  swing(n: Now, o: Pose) {
    /* the lesser of the two: when both die away at once, both together would be twice as quick */ const wound = Math.min(clamp(n.charge * 1.04), n.ads), going = busy(n.k) && n.act < OVER; if (!going && n.run < .002 && wound < .002) return;
    let a = plain(o); if (n.run > .002) a = mix(a, [RUN[0]! + (o.x - .35) * .8, RUN[1]! + (o.y + .25) * .8, ...RUN.slice(2)], ramp(n.run, 0, 1)); const low = a, back = ramp(wound, 0, 1) * .5 + wound * .5; if (wound > .002) { a = mix(a, WOUND, back); /* all the way back, the arm begins to tremble */ const s = ramp(wound, .9, 1) * .0025; a[0]! += Math.sin(n.t * 39) * s; a[1]! += Math.sin(n.t * 47) * s; }
    if (going) {
      const rest = a, had = busy(n.wasK) && n.was < OVER, /* wound up again before the last one is all the way back: it goes there from where it is */ one = (k: number, nth: number, t: number) => mix(during(k, nth, t, low), WOUND, back * ramp(t, .2, .42), /* the way round that is shorter once it gets there */ way(during(k, nth, Math.max(t, .42), low), WOUND)), was = had ? one(n.wasK, n.wasNth, n.was + n.act) : rest;
      /* out of wherever it was. The further round that is, the longer it takes, and then it goes into the cut straight away without reaching back for it */ const f = had ? one(n.wasK, n.wasNth, n.was) : rest, S = CUTS[n.nth % 4]![0]!, far = 2 * Math.acos(Math.min(1, Math.abs(f[3]! * S[4]! + f[4]! * S[5]! + f[5]! * S[6]! + f[6]! * S[7]!)));
      a = mix(was, one(n.k, n.nth, n.act), ramp(n.act, 0, n.k === 2 ? .075 : Math.max(.055, Math.min(.115, .055 * far)))); o.follow = ramp(n.act, .02, .1) * (1 - ramp(n.act, .25, .6));
    }
    pose(a, o);
  },
  parts() {},
};
