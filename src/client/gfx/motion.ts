// How a held thing moves because its owner does: springs, a figure-eight walk in step with the feet, lag and roll on turns, landings, recoil, and showing it off.
// Plain numbers, no drawing, so it can be tested without a window. Metres and radians, in front of the eye: +x right, +y up, -z away.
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

/** One pose: seconds, x, y, z, then turned up, left and over. `mv` works the moving part (0 to 1), `tw` twirls the thing in the hand without the hand. */
export type Key = readonly [t: number, x: number, y: number, z: number, rx: number, ry: number, rz: number, mv?: number, tw?: number];
export interface Show { keys: readonly Key[]; /** Little noises on the way. */ snd: readonly (readonly [number, Foley])[] }
export type Foley = 'lift' | 'clack' | 'tick' | 'whoosh' | 'rattle' | 'fizz' | 'slap';
export const INSPECT: readonly Show[] = [
  /* rod: across you, the reel to your eye with nothing in front of it, wind it, then a whip */ { keys: [[0, .3, -.3, -.5, .5, -.1, 0], [.45, .16, -.17, -.52, .3, .8, -.3], [.95, .12, -.12, -.44, .12, .95, -1.15], [1.5, .11, -.11, -.42, .2, .85, -1.3], [1.65, .12, -.12, -.44, .12, .95, -1.15, 1], [2.2, .12, -.12, -.43, .16, .9, -1.05, 1], [2.6, .2, -.2, -.5, 1.2, .1, 0], [2.85, .24, -.26, -.56, .02, .02, 0], [3.3, .3, -.3, -.5, .5, -.1, 0]], snd: [[.1, 'lift'], [1.65, 'tick'], [1.77, 'tick'], [1.89, 'tick'], [2.01, 'tick'], [2.13, 'tick'], [2.7, 'whoosh']] },
  /* briefcase: one side, the other side, then shake it by your ear */ { keys: [[0, .36, -.2, -.62, .05, 1.15, 0], [.5, .14, .1, -.8, .05, .3, -.08], [1, .1, .13, -.76, .15, -.7, .12], [1.4, .08, .16, -.7, .08, .1, .0], [1.55, .08, .19, -.68, .08, .1, .34], [1.68, .08, .17, -.68, .08, .1, -.34], [1.81, .08, .19, -.68, .08, .1, .34], [1.94, .08, .17, -.68, .08, .1, -.3], [2.15, .1, .12, -.7, .05, .3, 0], [2.7, .36, -.2, -.62, .05, 1.15, 0]], snd: [[.1, 'lift'], [1.55, 'rattle'], [1.72, 'rattle'], [1.9, 'rattle']] },
  /* flare pistol: both sides, break it open, snap it shut, twirl */ { keys: [[0, .21, -.2, -.52, .02, .06, 0], [.4, .1, -.1, -.42, .08, 1.2, -.12], [.8, .09, -.09, -.4, .05, 1.3, -.8], [1.1, .08, -.13, -.38, .9, .6, .12], [1.2, .08, -.13, -.38, .95, .6, .12, 1], [1.6, .08, -.12, -.36, 1.02, .5, .05, 1], [1.72, .1, -.1, -.4, .3, .1, .4], [2.05, .13, -.09, -.42, .05, -.95, .45], [2.4, .2, -.16, -.5, .1, .1, 0, 0, 0], [2.85, .2, -.15, -.5, .1, .1, 0, 0, TAU], [3.05, .21, -.2, -.52, .02, .06, 0, 0, TAU]], snd: [[.1, 'lift'], [1.17, 'clack'], [1.68, 'clack'], [2.45, 'whoosh']] },
  /* staple gun: side, magazine from below, rack it, other side */ { keys: [[0, .21, -.21, -.46, .02, .07, 0], [.4, .1, -.1, -.42, .06, 1.15, -.15], [.9, .08, -.06, -.36, -.1, 1.25, -1.25], [1.25, .08, -.1, -.38, .2, .85, .25], [1.36, .09, -.11, -.34, .28, .85, .3, 1], [1.5, .08, -.1, -.39, .16, .85, .25], [1.95, .13, -.09, -.42, .2, -.9, .5], [2.25, .14, -.1, -.42, .1, -.8, .2], [2.7, .21, -.21, -.46, .02, .07, 0]], snd: [[.1, 'lift'], [.8, 'slap'], [1.32, 'clack'], [1.48, 'clack']] },
  /* paper shredder: heavy, slow, and yes, look into the teeth */ { keys: [[0, .21, -.23, -.44, .03, .08, 0], [.6, .1, -.12, -.62, .12, .8, -.2], [1.15, .08, -.06, -.62, -.05, 1, -.75], [1.65, .04, -.08, -.7, .05, 1.8, .05, 1], [2.3, .04, -.08, -.68, .08, 1.85, -.05, 1], [2.75, .12, -.14, -.6, .3, -.6, .3], [3.4, .21, -.23, -.44, .03, .08, 0]], snd: [[.1, 'lift'], [1.1, 'slap'], [1.6, 'rattle'], [1.85, 'rattle'], [2.1, 'rattle'], [2.7, 'slap']] },
  /* harpoon rifle: along the barrel, underneath, then the point */ { keys: [[0, .2, -.2, -.4, .02, .05, 0], [.55, .17, -.14, -.42, .08, .85, -.2], [1.1, .13, -.1, -.4, .02, 1.1, -.95], [1.6, .1, -.22, -.38, .95, .55, .1], [2.05, .1, -.21, -.36, 1.02, .4, .25], [2.5, .18, -.14, -.42, .1, -.7, .4], [3.1, .2, -.2, -.4, .02, .05, 0]], snd: [[.1, 'lift'], [1.05, 'slap'], [2.02, 'tick'], [2.45, 'clack']] },
  /* fizz bomb: read the label, then do what the label says not to */ { keys: [[0, .28, -.25, -.55, .1, .2, 0], [.45, .12, -.05, -.4, .05, -.8, .08], [1.15, .1, -.04, -.36, .0, 1.1, -.08], [1.5, .1, .0, -.38, -.1, .3, .35], [1.62, .1, .05, -.38, -.1, .3, -.35], [1.74, .1, -.02, -.38, -.1, .3, .4], [1.86, .1, .05, -.38, -.1, .3, -.35], [2.1, .11, -.02, -.36, .25, .1, .0], [2.7, .28, -.25, -.55, .1, .2, 0]], snd: [[.1, 'lift'], [1.55, 'fizz'], [1.7, 'rattle'], [1.85, 'rattle'], [2.1, 'fizz']] },
  /* whatever you carry: a slow turn for as long as you like. z is in multiples of its size */ { keys: [[0, 0, 0, -1, 0, 1.4, 0], [.7, 0, .02, -1, .12, .9, .1], [1.7, 0, 0, -1, -.15, 2.2, -.12], [2.7, 0, .03, -1, .5, 1.7, .22], [3.6, 0, 0, -1, .05, 1.35, 0]], snd: [[.05, 'lift'], [.75, 'slap'], [1.8, 'slap'], [2.75, 'slap']] },
];
/** The one kind that goes on until you stop it. */
export const CARRIED = 7;
export class Inspect {
  on = false; kind = 0; t = 0; /** How much of the hands' usual place it has taken over, 0 to 1. */ w = 0; pose = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, mv: 0, tw: 0 }; noise: (f: Foley) => void = () => {}; private u = 0; private S = Array.from({ length: 6 }, () => new Spring(210, 23));
  start(kind: number) { const K = INSPECT[kind]; if (!K) return; const fresh = !this.on || this.kind !== kind; this.on = true; this.kind = kind; this.t = 0; if (fresh && this.w < .05) this.S.forEach((s, i) => { s.x = K.keys[0]![i + 1]!; s.v = 0; }); this.pose.tw = 0; }
  stop() { this.on = false; }
  update(dt: number) {
    const K = INSPECT[this.kind]!, k = K.keys, end = k[k.length - 1]![0], t0 = this.t; if (this.on) { this.t += dt; for (const [t, f] of K.snd) if (t > t0 && t <= this.t) this.noise(f); if (this.t >= end && this.kind !== CARRIED) this.on = false; } this.u = clamp(this.u + (this.on ? dt / .28 : -dt / .26), 0, 1); this.w = smooth(this.u); if (this.w <= 0) return;
    let i = 1; while (i < k.length - 1 && k[i]![0] < this.t) i++; const a = k[i - 1]!, b = k[i]!, q = smooth((this.t - a[0]) / (b[0] - a[0])), at = (j: number) => (a[j] ?? 0) + ((b[j] ?? 0) - (a[j] ?? 0)) * q, P = this.pose, more = Math.max(0, this.t - end), idle = this.kind === CARRIED ? smooth(more) : 0;
    const to = [at(1), at(2) + Math.sin(this.t * 1.9) * .008 * idle, at(3), at(4) + Math.sin(more * .8) * .22 * idle, at(5) + Math.sin(more * .55) * .75 * idle, at(6) + Math.sin(more * .67) * .12 * idle]; (['x', 'y', 'z', 'rx', 'ry', 'rz'] as const).forEach((n, j) => { P[n] = this.S[j]!.step(to[j]!, dt); }); P.mv = at(7); P.tw = at(8);
  }
}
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
