// How the grenade is held, its pin pulled, thrown and shown.
// One clock runs through the whole throw: the left hand comes for the ring, the pin is out before the arm goes back, and nothing leaves the hand before that. After the throw a second clock, the seconds since, brings up the next one.
import { clamp, FREE, go, GRIP, ramp, type Now, type Play, type Pose, type Six, type Stop } from './kind.ts';
/** Seconds on the clock of a throw: the ring is taken, the pin is out, the hand with it is gone, the arm is back, it leaves the hand, and the arm is down again. */
export const TAKE = .165, OUT = .27, GONE = .48, READY = .72, OFF = .825, END = 1.16;
/** The next one comes up between these, in seconds after the button was let go. */
const NEXT = [.43, .8] as const;
const HIP: Six = [.2, -.17, -.43, .3, -.25, 0], LOW = -.5;
/** One moment: when, where it is, and how it is turned: up, left, over. The first is wherever it is held, the last is out of the picture below. */
type At = readonly [t: number, ...Six];
const THROW: readonly At[] = [
  [0, ...HIP], [.15, .125, -.125, -.4, .22, .08, .02], [.21, .12, -.122, -.4, .2, .1, .09], [OUT, .15, -.118, -.395, .26, .0, -.12], [.36, .2, -.09, -.38, .5, -.12, -.1],
  [.52, .29, .0, -.33, .95, -.18, -.08], [READY, .315, .055, -.3, 1.2, -.12, -.12], [.765, .295, .085, -.335, 1.02, -.02, -.06], [OFF, .15, .085, -.52, -.05, .1, .06],
  [.875, .05, -.03, -.58, -.85, .25, .12], [.95, -.07, -.27, -.52, -1.35, .4, .2], [1.04, -.05, -.5, -.42, -1.2, .3, .1], [END, .2, -.17 + LOW, -.43, -.2, -.25, 0],
];
/** Through all the moments without stopping at any. */
const through = (K: readonly At[], t: number): Six => { let i = 0; while (i < K.length - 2 && K[i + 1]![0] <= t) i++; const a = K[i]!, b = K[i + 1]!, p = K[i - 1] ?? a, q = K[i + 2] ?? b, h = b[0] - a[0], u = clamp((t - a[0]) / h), u2 = u * u, u3 = u2 * u, o: number[] = []; for (let j = 1; j < 7; j++) { const m = i ? (b[j]! - p[j]!) / (b[0] - p[0]) * h : 0, n = i < K.length - 2 ? (q[j]! - a[j]!) / (q[0] - a[0]) * h : 0; o.push((2 * u3 - 3 * u2 + 1) * a[j]! + (u3 - 2 * u2 + u) * m + (3 * u2 - 2 * u3) * b[j]! + (u3 - u2) * n); } return o as Six; };
/** The left hand: to the ring, out with it, away. */
const LEFT: readonly Stop[] = [FREE, [TAKE, .165, 'pin'], [GONE + .02, .235, 'away']];
/** The right one opens as it lets go, and is round the next one before that shows. */
const RIGHT: readonly Stop[] = [GRIP, [OFF + .04, .045, 'free'], [1.08, .06, 'grip']];
/** How the lever goes: the spring throws it up and out to the right, turning head over heels. */
const FLY = END - OFF, [LX, LY, LZ, LA, LB, LC] = through(THROW, OFF), HINGE = [-.0007, .0606, -.0142] as const, V = [2.5, 2.1, -.5, -23, 4, 3] as const;
const turned = (v: readonly [number, number, number], a: number, b: number, c: number): [number, number, number] => { const [x, y, z] = v, x1 = x * Math.cos(c) - y * Math.sin(c), y1 = x * Math.sin(c) + y * Math.cos(c), y2 = y1 * Math.cos(a) - z * Math.sin(a), z2 = y1 * Math.sin(a) + z * Math.cos(a); return [x1 * Math.cos(b) + z2 * Math.sin(b), y2, -x1 * Math.sin(b) + z2 * Math.cos(b)]; };
const FROM = turned(HINGE, LA, LB, LC);
/** Tossed up from the open palm while it is looked over, and caught: seconds, how high, and once round its long side. */
const UP = 3.78, CAUGHT = 4.12, PALM: Six = [.13, -.15, -.41, .12, .3, -1.3], SKY = ((): [number, number, number] => { /* which way up is, seen from the grenade in that hand */ const e = [0, 1, 2].map(i => turned([+(i === 0), +(i === 1), +(i === 2)], PALM[3], PALM[4], PALM[5])[1]); return e as [number, number, number]; })();
export const grenade: Play = {
  hip: [HIP[0], HIP[1], HIP[2], HIP[3], HIP[4]], aim: [.17, -.13, -.41, .34, -.2], kg: .6, hands: 1, reaches: 0, kick: [0, 0, 0],
  /* read the lever, turn it in the light, flick the ring, and up in the air once, with a straight face */
  show: { keys: [[0, ...HIP], [.55, .1, -.08, -.36, .42, -.12, 0], [1.05, .095, -.078, -.352, .34, .02, .05], [1.62, .1, -.07, -.345, .2, 1.1, -.1], [2.15, .09, -.06, -.34, -.62, 1.58, .06], [2.72, .1, -.08, -.36, .3, .12, .04], [2.98, .1, -.08, -.36, .32, .1, .05], [3.08, .104, -.077, -.358, .3, .06, .0], [3.55, ...PALM], [UP - .1, PALM[0], PALM[1] - .022, PALM[2], PALM[3], PALM[4], PALM[5]], [UP + .02, PALM[0], PALM[1] + .012, PALM[2], PALM[3], PALM[4], PALM[5]], [CAUGHT - .06, ...PALM], [CAUGHT + .08, PALM[0], PALM[1] - .03, PALM[2], PALM[3], PALM[4], PALM[5]], [CAUGHT + .3, .14, -.15, -.41, .15, .2, -1.1], [4.95, ...HIP]],
    shift: [1.0], snd: [[.08, 'lift'], [1.2, 'cloth'], [2.98, 'tick'], [UP, 'cloth'], [CAUGHT, 'palm']],
    left: [FREE, [2.86, .5, 'free'], [3.32, .36, 'away']], right: [GRIP, [UP, .07, 'free'], [CAUGHT + .03, .09, 'grip']],
    /* the ring swings up when it is flicked and falls back, twice; and `lift` is how far through the air it is */ rig: { latch: [[2.97, 0], [3.03, 1], [3.17, .12], [3.25, .5], [3.37, .04], [3.44, .2], [3.55, 0]], lift: [[UP, 0], [CAUGHT, 1], [CAUGHT, 0]] } },
  throws: { ready: READY, hurry: 7, end: END, steps: [{ ev: 'pin', t: OUT }, { ev: 'spoon', t: OFF }] },
  none: (w, t) => !w.rounds && (!t || t > OFF + .1),
  swing(n: Now, o: Pose) {
    const pose = (): Six => [o.x, o.y, o.z, o.rx, o.ry, o.rz]; let from = pose();
    if (n.k === 3 && n.act < 1) { const k = 1 - ramp(n.act, NEXT[0], NEXT[1]); o.y += LOW * k + Math.sin(ramp(n.act, NEXT[1] - .12, 1) * Math.PI) * .008; o.rx -= .5 * k; }
    const T = n.toss; if (T <= 0) return; /* let go after a short tap, it is still where it was held; only the next one comes from below */ if (T < n.act) from = pose(); const back = ramp(T, 1.06, END), s = through(T < .15 ? [[0, ...from], ...THROW.slice(1)] : THROW, T), K = o as unknown as Record<string, number>; (['x', 'y', 'z', 'rx', 'ry', 'rz'] as const).forEach((a, i) => { K[a] = s[i]! + (K[a]! - s[i]!) * back; });
    /* all the way back, the arm begins to tremble, and leans back a little more the longer it is held */ const w = ramp(T, .6, READY) * (1 - ramp(T, READY, READY + .04)); o.x += Math.sin(n.t * 37) * .0016 * w * n.charge; o.y += Math.sin(n.t * 43) * .0018 * w * n.charge; o.z += .02 * w * n.charge; o.rx += .1 * w * n.charge; o.follow = ramp(T, .3, .6) * (1 - ramp(T, .9, 1.05));
  },
  works(n, r) { const T = n.toss; r.pin = T > 1.07 ? 0 : T >= GONE ? 2 : T <= 0 ? 0 : .06 * ramp(T, TAKE, .2) + .94 * clamp((T - .205) / (OUT - .205)) ** 2; r.lever = T > OFF ? clamp((T - OFF) / FLY) : 0; },
  left: n => { const T = n.toss; if (T <= 0 || T >= GONE) return null; const g = go(LEFT, T); return { ...g, takes: g.a === 'pin' }; },
  right: n => n.toss > OFF - .02 ? go(RIGHT, n.toss) : null,
  parts(b, s) {
    const { pin, lever, latch } = s.rig, off = lever > 0 && lever < .77, /* by then the hand is down in the bag and has the next one */ /* even in time: nobody pushes it in the air */ u = .5 - Math.sin(Math.asin(clamp(1 - s.rig.lift) * 2 - 1) / 3), h = u * 4 * (1 - u) * .13, a = u * 6.28319; b.turn('body', 0, a, 0, SKY[0] * h, SKY[1] * h, SKY[2] * h); if (off) b.hide('body');
    if (!lever) b.along('lever', 'body'); else if (lever < 1) { const t = lever * FLY; b.loose('lever', LX + FROM[0] + V[0] * t, LY + FROM[1] + V[1] * t - 4.9 * t * t, LZ + FROM[2] + V[2] * t, LA + V[3] * t, LB + V[4] * t, LC + V[5] * t); } else b.hide('lever');
    /* a small twist first, then all of it at once */ const out = Math.min(1, pin); b.along('pin', 'body', Math.sin(Math.min(1, out * 9) * 2.4) * .3 * (1 - out), 0, -latch * .95, -.034 * out, 0, .0017 * out); if (pin > 1 && !lever || off) b.hide('pin');
  },
};
