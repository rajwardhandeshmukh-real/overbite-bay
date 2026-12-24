// How a held thing moves because its owner does: springs, a figure-eight walk in step with the feet, lag and roll on turns, landings, recoil, and showing it off.
// Plain numbers, no drawing, so it can be tested without a window. Metres and radians, in front of the eye: +x right, +y up, -z away.
import { go, type Go, type Rig, type Stop } from './choreo.ts';
const TAU = Math.PI * 2, clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x, smooth = (u: number) => { const x = clamp(u, 0, 1); return x * x * (3 - 2 * x); };
/** Stiffness k, damping c. Always stepped in slices of at most 1/240 s, so it feels the same at every frame rate. */
export class Spring {
  x = 0; v = 0; k: number; c: number;
  constructor(k: number, c: number) { this.k = k; this.c = c; }
  step(to: number, dt: number) { const t = Math.min(dt, .1), n = Math.max(1, Math.ceil(t * 240 - 1e-6)), h = t / n; for (let i = 0; i < n; i++) { this.v += ((to - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; }
  /** A blow that throws it about this far before the spring brings it back. */
  hit(far: number) { const w = Math.sqrt(this.k), z = Math.min(.98, this.c / 2 / w); this.v += far * w * Math.exp(z / Math.sqrt(1 - z * z) * Math.acos(z)); }
  rest() { this.x = this.v = 0; }
}
/** An eight lying on its side. One lap is two footsteps. */
export const eight = (ph: number): [number, number] => [Math.sin(ph), Math.sin(ph * 2) * .5];
/** Walking distance into steps. Pictures and footstep sounds both follow this one clock. */
export class Gait { ph = Math.PI / 2; /** True on the frame a foot lands: the bottom of the eight. */ walk(d: number, fast: boolean | number): boolean { const n = (p: number) => Math.floor((p - Math.PI * .75) / Math.PI), a = n(this.ph); this.ph += d / (1.9 + .6 * Number(fast)) * Math.PI; const fell = n(this.ph) > a; if (this.ph > TAU * 50) this.ph -= TAU * 50; return fell; } }

export interface Moving { /** Where in the walk. */ ph: number; /** 0 standing, 1 walking, 1.5 running. */ pace: number; ground: boolean; vy: number; /** How fast you look round, to the left and up, radians a second. */ turn: number; tilt: number; /** Speed to the right. */ side: number; /** 1 while aiming. */ steady: number }
/** Per item: how far back, how much up and how much roll one shot gives it. */
export const KICKS: readonly (readonly [number, number, number])[] = [[.02, -.12, .02], [0, 0, 0], [.075, .42, .1], [.024, .06, .03], [.13, .34, .09], [.17, .3, .06], [0, 0, 0]];
export class Sway {
  out = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 }; private yaw = new Spring(120, 12.5); private pit = new Spring(130, 14); private roll = new Spring(95, 10.5); private lean = new Spring(90, 13); private air = new Spring(90, 13); private land = new Spring(170, 14.5); private pace = new Spring(60, 15.5); private back = new Spring(420, 25); private up = new Spring(400, 23); private twist = new Spring(300, 17); private fall = 0; private was = true;
  kick(item: number, steady: number, way = Math.random() < .5 ? -1 : 1) { const K = KICKS[item] ?? KICKS[0]!, s = 1 - steady * .45; this.back.hit(K[0] * s); this.up.hit(K[1] * s); this.twist.hit(K[2] * s * way); }
  /** Any other knock: catching something, a slammed door, a full pocket. */
  jolt(down: number) { this.land.hit(-down); }
  update(dt: number, m: Moving) {
    const soft = 1 - m.steady * .82, T = Math.tanh; if (m.ground && !this.was) this.land.hit(-clamp(this.fall * .0125, .018, .17)); else if (!m.ground && this.was && m.vy > 1) this.land.hit(-.022); this.was = m.ground; this.fall = m.ground ? 0 : Math.max(0, -m.vy);
    const yaw = this.yaw.step(T(m.turn / 8), dt), pit = this.pit.step(T(m.tilt / 7), dt), roll = this.roll.step(T(m.turn / 9), dt), lean = this.lean.step(clamp(m.side / 5, -1.4, 1.4), dt), air = this.air.step(m.ground ? 0 : clamp(-m.vy / 9, -1, 1), dt), land = clamp(this.land.step(0, dt), -.24, .1), pace = clamp(this.pace.step(m.pace, dt), 0, 1.6), [ex, ey] = eight(m.ph), o = this.out, back = clamp(this.back.step(0, dt), -.08, .22), up = clamp(this.up.step(0, dt), -.3, .62), twist = clamp(this.twist.step(0, dt), -.25, .25);
    o.x = (yaw * .062 - lean * .016 + ex * .017 * pace) * soft; o.y = (-pit * .05 + air * .055 + ey * .03 * pace) * soft + land * (1 - m.steady * .5); o.z = back + Math.abs(yaw) * .012 * soft - land * .1;
    o.rx = (-pit * .16 + air * .1 - ey * .03 * pace) * soft + land * .9 + up; o.ry = (-yaw * .2 + ex * .02 * pace) * soft; o.rz = (-roll * .34 + lean * -.085 - ex * .03 * pace) * soft + twist;
  }
}

/** One pose: seconds, x, y, z, then turned up, left and over. */
export type Key = readonly [t: number, x: number, y: number, z: number, rx: number, ry: number, rz: number];
/** A number that goes from one value to the next. */
export type Track = readonly (readonly [t: number, v: number])[];
export interface Show { keys: readonly Key[]; /** Little noises, each on the frame of what makes it. */ snd: readonly (readonly [number, Foley])[]; /** Where the two hands go meanwhile, and what moves on the thing itself. */ left?: readonly Stop[]; right?: readonly Stop[]; rig?: Partial<Record<keyof Rig, Track>>; /** The magazine comes this far out of its place. */ slip?: Track }
export type Foley = 'lift' | 'clack' | 'tick' | 'whoosh' | 'rattle' | 'fizz' | 'slap' | 'draw' | 'home' | 'tap' | 'line';
const FREE: Stop = [-9, 0, 'away'], HOLD: Stop = [-9, 0, 'support'];
export const INSPECT: readonly Show[] = [
  /* rod: across you, rolled along its length so that the light runs over the wraps, a flick of the crank, a tug on the line */
  { keys: [[0, .3, -.3, -.5, .5, -.1, 0], [.5, .15, -.17, -.52, .3, .74, -.2], [1, .13, -.14, -.48, .2, .86, -.95], [1.55, .13, -.13, -.47, .18, .84, .3], [1.9, .13, -.12, -.46, .22, .8, -.12], [2.55, .13, -.12, -.46, .24, .78, -.1], [2.85, .13, -.13, -.47, .2, .76, -.06], [3.2, .13, -.12, -.47, .17, .76, -.06], [3.36, .14, -.13, -.47, .25, .74, -.04], [3.95, .3, -.3, -.5, .5, -.1, 0]],
    snd: [[.08, 'lift'], [2.04, 'tick'], [2.13, 'tick'], [2.22, 'tick'], [2.32, 'tick'], [2.44, 'tick'], [3.3, 'line']], left: [FREE, [1.98, .4, 'crank'], [2.62, .1, 'crank'], [2.92, .26, 'line'], [3.32, .1, 'line'], [3.66, .32, 'away']], rig: { handle: [[2, 0], [2.36, 1.9], [2.6, 2.25]], sag: [[2.92, 0], [3.18, 1], [3.29, 1], [3.33, -.25], [3.42, 0]] } },
  /* briefcase: one side, a hand under it, the other side, and what is in there? */
  { keys: [[0, .34, -.2, -.56, .05, .85, 0], [.5, .15, .05, -.68, .05, .34, -.06], [1.05, .12, .07, -.67, .3, -.62, .12], [1.5, .1, .09, -.64, .12, .06, .02], [1.66, .1, .105, -.63, .1, .08, .26], [1.82, .1, .095, -.63, .1, .06, -.22], [1.98, .1, .1, -.63, .08, .08, .1], [2.25, .12, .07, -.64, .05, .3, 0], [2.85, .34, -.2, -.56, .05, .85, 0]],
    snd: [[.08, 'lift'], [.62, 'tap'], [1.63, 'rattle'], [1.8, 'rattle'], [1.97, 'rattle']], left: [FREE, [.62, .4, 'support'], [2.45, .3, 'away']] },
  /* flare pistol: the markings, break it open a little, see the brass, shut it, look along both sides of the barrel */
  { keys: [[0, .21, -.2, -.5, .02, .06, 0], [.45, .07, -.1, -.38, .1, 1.12, -.26], [.95, .05, -.095, -.365, .04, 1.24, -.06], [1.3, .08, -.13, -.36, .48, .62, .2], [1.75, .075, -.12, -.345, .56, .54, .14], [2, .085, -.125, -.36, .42, .48, .1], [2.12, .09, -.12, -.36, .6, .44, .08], [2.6, .13, -.1, -.4, .06, -.72, .34], [3, .13, -.12, -.42, .04, -.36, .1], [3.45, .21, -.2, -.5, .02, .06, 0]],
    snd: [[.08, 'lift'], [1.36, 'clack'], [2.06, 'home']], rig: { latch: [[1.2, 0], [1.34, 1], [1.5, 1], [1.62, 0]], barrel: [[1.34, 0], [1.46, .78], [1.54, .7], [1.96, .7], [2.06, 0]] } },
  /* staple gun: the markings, slide back a finger's width to see the brass, let it home, tap the magazine, both sides of the muzzle */
  { keys: [[0, .21, -.21, -.46, .02, .07, 0], [.45, .07, -.1, -.38, .08, 1.08, -.3], [.95, .055, -.095, -.36, .04, 1.2, -.08], [1.32, .085, -.145, -.37, .2, .62, .22], [1.6, .08, -.135, -.35, .26, .66, .3], [1.96, .08, -.13, -.345, .27, .68, .32], [2.1, .085, -.14, -.36, .22, .62, .24], [2.5, .1, -.1, -.38, .16, .5, -.3], [2.58, .1, -.088, -.38, .19, .5, -.31], [2.72, .1, -.1, -.38, .15, .48, -.28], [3.1, .14, -.1, -.41, .05, -.62, .3], [3.7, .21, -.21, -.46, .02, .07, 0]],
    snd: [[.08, 'lift'], [1.46, 'draw'], [2.02, 'home'], [2.56, 'tap']], left: [HOLD, [1.38, .34, 'rack'], [2.04, .1, 'rack'], [2.44, .28, 'mag'], [2.6, .08, 'mag'], [3, .3, 'support']], rig: { slide: [[1.4, 0], [1.6, .42], [1.96, .42], [2.02, 0]], cover: [[1.4, 0], [1.5, 1], [2.9, 1], [3.1, 0]] } },
  /* paper shredder: heavy and slow. The markings, a look into the teeth, a short pull on the pump to see the shell */
  { keys: [[0, .21, -.23, -.44, .03, .08, 0], [.6, .09, -.14, -.52, .12, .95, -.24], [1.15, .07, -.11, -.5, .04, 1.1, -.55], [1.7, .06, -.13, -.5, .16, .84, -.1], [2, .06, -.12, -.48, .2, .8, -.04], [2.25, .06, -.13, -.49, .17, .82, -.08], [2.9, .05, -.1, -.62, .02, 1.62, .06], [3.2, .06, -.1, -.6, .05, 1.5, 0], [3.65, .14, -.15, -.5, .16, -.5, .22], [4.3, .21, -.23, -.44, .03, .08, 0]],
    snd: [[.08, 'lift'], [1.72, 'draw'], [2.16, 'home'], [2.86, 'tick'], [2.96, 'tick'], [3.06, 'tick']], left: [HOLD], rig: { pump: [[1.7, 0], [1.88, .36], [2.08, .36], [2.16, 0]], drums: [[2.8, 0], [3.1, .4]] } },
  /* harpoon rifle: along the receiver, lift the bolt and draw it back far enough to see the brass, home, tap the magazine, the point */
  { keys: [[0, .2, -.2, -.4, .02, .05, 0], [.5, .12, -.15, -.42, .06, .82, -.18], [1.05, .1, -.13, -.4, .03, 1, -.42], [1.5, .1, -.16, -.4, .14, .66, .06], [1.85, .1, -.155, -.385, .18, .68, .12], [2.15, .1, -.16, -.4, .14, .64, .05], [2.6, .12, -.13, -.41, .12, .5, -.3], [2.72, .12, -.118, -.41, .15, .5, -.31], [2.86, .12, -.13, -.41, .11, .46, -.28], [3.25, .17, -.15, -.42, .05, -.5, .26], [3.85, .2, -.2, -.4, .02, .05, 0]],
    snd: [[.08, 'lift'], [1.52, 'clack'], [1.62, 'draw'], [2.12, 'home'], [2.7, 'tap']], left: [HOLD, [2.58, .32, 'mag'], [2.74, .1, 'mag'], [3.14, .3, 'support']], right: [[-9, 0, 'grip'], [1.46, .28, 'bolt'], [2.2, .1, 'bolt'], [2.5, .26, 'grip']], rig: { lift: [[1.46, 0], [1.56, 1], [2.02, 1], [2.12, 0]], slide: [[1.58, 0], [1.76, .34], [1.92, .34], [2.02, 0]] } },
  /* fizz bomb: read the label, hold it to the light, then do what the label says not to */
  { keys: [[0, .28, -.25, -.55, .1, .2, 0], [.45, .12, -.05, -.42, .05, -.8, .08], [1.15, .1, -.04, -.38, 0, 1.1, -.08], [1.55, .1, .02, -.39, -.2, .5, .22], [1.7, .1, .05, -.39, -.12, .4, -.24], [1.85, .1, .0, -.39, -.2, .4, .26], [2, .1, .05, -.39, -.12, .4, -.24], [2.3, .11, -.02, -.37, .22, .1, 0], [2.95, .28, -.25, -.55, .1, .2, 0]], snd: [[.08, 'lift'], [1.62, 'fizz'], [1.78, 'rattle'], [1.93, 'rattle'], [2.28, 'fizz']] },
  /* whatever you carry: a slow turn for as long as you like. z is in multiples of its size */ { keys: [[0, 0, 0, -1, 0, 1.4, 0], [.7, 0, .02, -1, .12, .9, .1], [1.7, 0, 0, -1, -.15, 2.2, -.12], [2.7, 0, .03, -1, .5, 1.7, .22], [3.6, 0, 0, -1, .05, 1.35, 0]], snd: [[.05, 'lift'], [.75, 'slap'], [1.8, 'slap'], [2.75, 'slap']] },
];
/** The one kind that goes on until you stop it. */
export const CARRIED = 7;
const track = (K: Track, t: number) => { let i = 0; while (i < K.length && K[i]![0] <= t) i++; if (!i) return K[0]![1]; if (i === K.length) return K[i - 1]![1]; const a = K[i - 1]!, b = K[i]!; return a[1] + (b[1] - a[1]) * smooth((t - a[0]) / (b[0] - a[0])); };
export class Inspect {
  on = false; kind = 0; t = 0; /** How much of the hands' usual place it has taken over, 0 to 1. */ w = 0; pose = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 }; noise: (f: Foley) => void = () => {}; private u = 0; private S = Array.from({ length: 6 }, () => new Spring(210, 23));
  start(kind: number) { const K = INSPECT[kind]; if (!K) return; const fresh = !this.on || this.kind !== kind; this.on = true; this.kind = kind; this.t = 0; if (fresh && this.w < .05) this.S.forEach((s, i) => { s.x = K.keys[0]![i + 1]!; s.v = 0; }); }
  /** At once: from this frame on the hands are on their way back, and quicker than they came. */
  stop() { this.on = false; }
  /** A moving part, as far as the show has it now. It shuts as the hands go back. */
  part(k: keyof Rig): number { const T = INSPECT[this.kind]!.rig?.[k]; return T && this.w > 0 ? track(T, this.t) * (this.on ? 1 : this.w) : 0; }
  hand(right: boolean): Go | null { const S = right ? INSPECT[this.kind]!.right : INSPECT[this.kind]!.left; return S && this.w > 0 ? go(S, this.t) : null; }
  update(dt: number) {
    const K = INSPECT[this.kind]!, k = K.keys, end = k[k.length - 1]![0], t0 = this.t; if (this.on) { this.t += dt; for (const [t, f] of K.snd) if (t > t0 && t <= this.t) this.noise(f); if (this.t >= end && this.kind !== CARRIED) this.on = false; } this.u = clamp(this.u + (this.on ? dt / .28 : -dt / .2), 0, 1); this.w = this.on ? smooth(this.u) : this.u * this.u * (3 - 2 * this.u); if (this.w <= 0) return;
    let i = 1; while (i < k.length - 1 && k[i]![0] < this.t) i++; const a = k[i - 1]!, b = k[i]!, q = smooth((this.t - a[0]) / (b[0] - a[0])), at = (j: number) => a[j]! + (b[j]! - a[j]!) * q, P = this.pose, more = Math.max(0, this.t - end), idle = this.kind === CARRIED ? smooth(more) : 0;
    const to = [at(1), at(2) + Math.sin(this.t * 1.9) * .008 * idle, at(3), at(4) + Math.sin(more * .8) * .22 * idle, at(5) + Math.sin(more * .55) * .75 * idle, at(6) + Math.sin(more * .67) * .12 * idle]; (['x', 'y', 'z', 'rx', 'ry', 'rz'] as const).forEach((n, j) => { P[n] = this.S[j]!.step(to[j]!, dt); });
  }
}
/** No hand is ever quite still: a slow drift and a small quick shake, bigger the longer something heavy is held up. */
export const tremor = (t: number, k: number): [number, number, number] => [(Math.sin(t * 7.3) * .5 + Math.sin(t * 11.9 + 1) * .35 + Math.sin(t * 23.7 + 2) * .15) * k, (Math.sin(t * 6.1 + 4) * .5 + Math.sin(t * 13.3) * .35 + Math.sin(t * 21.1 + 1) * .15) * k, (Math.sin(t * 5.3 + 2) * .6 + Math.sin(t * 17.9 + 3) * .4) * k];
/** Between two angles the short way round. */
export const mixAngle = (a: number, b: number, w: number) => a + (((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI) * w;

type P3 = [number, number, number]; type At = { x: number; y: number; z: number };
/** No arm is longer than this. */
export const ARM = .74;
/** A carried thing held up to your face: how far off, and how much smaller to draw it so that it fills just as much of the picture from within your reach. */
export function closeUp(_fish: boolean, len: number, r: number) { const far = .34 + Math.max(len, r * 2.7) * .6, d = Math.min(far, ARM), k = d / far; return { d, k, len: len * k, r: r * k }; }
/** Left palm, right palm: under both halves of a fish, on both sides of anything else. `c` is its middle, `v` the way its nose points. */
export function palms(fish: boolean, N: { len: number; r: number }, c: At, v: At): [P3, P3] {
  const g = fish ? N.len * .24 : 0, s = v.x < 0 ? 1 : -1, one = (m: number, side: number): P3 => [clamp(c.x + v.x * g * m + (fish ? 0 : side * N.r), -.42, .42), clamp(c.y + v.y * g * m - (fish ? N.r + .02 : 0), -.46, .1), clamp(c.z + v.z * g * m, -.8, -.34)]; return [one(s, -1), one(-s, 1)];
}
/** Swing with the right, then a jab with the left if you are quick. */
export class OneTwo { private last = -9; private jab = false; swing(t: number): boolean { this.jab = !this.jab && t - this.last < .95; this.last = t; return this.jab; } }
/** The free hand at the slot machine: `t` seconds after the pull, with the lever's ball at `ball`, in front of the eye. An arm is short, so it stops on the way there, right in front of the ball. */
export function toLever(t: number, ball: Readonly<P3>): P3 { const o = smooth(t / .1) * smooth((.62 - t) / .2), k = Math.min(1, .72 / Math.hypot(...ball)), rest = [-.34, -.62, -.3]; return ball.map((b, i) => rest[i]! + (b * k - rest[i]!) * o) as P3; }
