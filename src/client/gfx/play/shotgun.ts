// How the pump shotgun is held, fired, pumped, loaded and shown.
import { W } from '../../../shared/content.ts';
import { STROKE } from '../../../shared/reload.ts';
import { bump, clamp, HOLD, ramp, type Move, type Play, type Six } from './kind.ts';
/** How far the pump and the bolt go, where the tube begins, where the rim of a shell is that has gone in, and how long one is: the same as on the model. */
const TRAVEL = .07, MOUTH = .163, HOME = .1605, LONG = .065;
/** On its way out of the tube a shell comes back level until its nose is free, tips down round its nose, and then leaves through the gate along its own length: how far it has come by then. TIP is how steep it hangs, and GATE is where a hand brings it to: the nose just inside. */
const FREE = LONG + HOME - MOUTH, TIP = .7, HUNG = FREE + LONG * TIP, GATE = HUNG + .018, FAR = .36;
/** The part `shell` lies in the chamber. With the port shut nobody can see that one, and then it is the last one in the tube instead: this far lower and further forward. */
const TUBED = [-.032, -.048] as const;
/** Metres out of the port at which a shell is held above it, and how far off it comes from. */
const OVER = .062, OFF = .42, /** No nearer than this can the fingers get: from here it drops. */ EDGE = .034;
/** Where a shell is that goes in at the port: down through it from the right, and before that over the top of the gun, from where the left hand fetches it. */
function drop(s: number): [x: number, y: number, z: number, rx: number, rz: number] {
  const u = Math.min(s, OVER), x = u, y = u * .13 + Math.max(0, u - .03) * .5, z = -Math.min(.0035, u * .5); if (s <= OVER) return [x, y, z, 0, 0]; const v = Math.min(1, (s - OVER) / (OFF - OVER)), w = 1 - v, q = (a: number, b: number, c: number) => a * w * w + b * 2 * v * w + c * v * v; return [q(x, .13, -.22), q(y, .13, -.02), q(z, .06, .34), -.5 * v, .7 * v];
}
/** Something heavy that is pulled until it stops dead: slow at first, fastest at the end. */
const haul = (t: number, a: number, b: number) => clamp((t - a) / (b - a)) ** 1.7;
/** A number between -1 and 1 that is the same every time for the same shell, but another one for the next. */
const odd = (i: number, k: number) => { const v = Math.sin(i * 12.9898 + k * 78.233 + 4.1) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
/** Where a shell is that has come `s` metres out of the tube: x, y and z beside its place in the tube, and how far its nose is up. */
function way(s: number): [x: number, y: number, z: number, tip: number] {
  if (s <= FREE) return [0, 0, s, 0]; const tip = TIP * Math.min(1, (s - FREE) / (HUNG - FREE)), y = -LONG * Math.sin(tip), z = HOME - MOUTH + LONG * Math.cos(tip); if (s <= HUNG) return [0, y, z, tip]; /* its rim hangs from its nose */
  const d = s - HUNG, far = Math.max(0, d - .055), w = far * far / (far + .04); return [1.05 * w, y - .7 * d + .12 * w, z + .71 * d - .62 * w, tip]; /* and once the nose is out as well, away to the side the hand comes from */
}
/** The tip of the thumb of a hand that holds a shell, seen from the middle of its rim (from scripts/seats): it says where the rest of the hand has to be when the thumb pushes. */
const THUMB = [.021, .001, -.0115] as const;
/** The way back is the same way, but nobody turns a wrist back in a hurry: that takes until it is far below. And the thumb goes down out of the gate before it goes back, or it would go through the plate behind it. */
const leave = (s: number) => { const p = push(s, 1 - ramp(s, 0, .26)); p[1] -= .04 * ramp(s, 0, .04) * (1 - ramp(s, .1, .26)); return p; };
/** Where the hand is that brings it. As the nose goes in at the gate the fingers let go and slide along the outside of the receiver, the thumb slips behind the brass, pushes, and follows it all the way into the gate; `e` says how far it has got with that. Answers like `way`, and how far the hand has turned over. */
function push(s: number, e = ramp(GATE - s, 0, .11)): [x: number, y: number, z: number, tip: number, over: number] {
  const [x, y, z, tip] = way(s); if (e <= 0) return [x, y, z, tip, 0]; const rz = -.42 * e, rx = TIP * (1 - .45 * e), c = Math.cos(rz), n = Math.sin(rz), X = THUMB[0] * c - THUMB[1] * n, Y = THUMB[0] * n + THUMB[1] * c, Z = THUMB[2], C = Math.cos(rx), N = Math.sin(rx);
  /* the thumb goes from beside the brass to just behind the middle of the rim: round below it, not through it and the plate */ const ty = THUMB[1] * (1 - e), tz = Z + (.0098 - Z) * e, dip = .045 * bump(e, 0, 1); return [x + THUMB[0] * (1 - e) - X, y - dip + ty * Math.cos(tip) - tz * Math.sin(tip) - (Y * C - Z * N), z + ty * Math.sin(tip) + tz * Math.cos(tip) - (Y * N + Z * C), rx, rz];
}
export const shotgun: Play = {
  hip: [.2, -.225, -.42, .03, .07], aim: [0, 0, -.33, 0, 0], kg: 3.4, hands: 2, reaches: .6, kick: [.15, .36, .07],
  /* the right side with the port, the pump drawn back until the brass shows, home again; the row of ribs and the wood in the light; the left side with the engraving; and back to the shoulder */
  show: { keys: [[0, .2, -.225, -.42, .03, .07, 0], [.5, .14, -.23, -.37, .36, .04, .5], [.98, .1, -.235, -.34, .62, .02, .96], [1.3, .09, -.225, -.315, .64, .02, 1.04], [2.1, .094, -.215, -.31, .66, .04, .98], [2.55, .1, -.2, -.35, .52, .16, .6], [3.05, .11, -.15, -.41, .32, .5, .16], [3.5, .1, -.112, -.44, .12, 1, .03], [4.15, .095, -.1, -.43, .05, 1.14, -.3], [5, .2, -.225, -.42, .03, .07, 0]],
    shift: [.8, 3.6], snd: [[.08, 'lift'], [1.34, 'draw'], [2.2, 'home'], [4.65, 'sling']], left: [HOLD], rig: { pump: [[1.28, 0], [1.62, .23], [2.06, .23], [2.2, 0]], slide: [[1.28, 0], [1.62, .23], [2.06, .23], [2.2, 0]] } },
  out: FAR, brass: { kind: 'hull', at: ['open', 'back'], v: [2.1, 1.3, .3] }, cycle: [{ ev: 'pull', t: .165 }, { ev: 'back', t: .27 }, { ev: 'push', t: .33 }, { ev: 'home', t: STROKE[W.shred]! }],
  /* broken off half way: the pump stays back until there is something to push forward for */
  resting(w, r) { r.pump = r.slide = w.seated ? 0 : 1; r.latch = w.rounds > (w.ready ? 1 : 0) ? 1 : 0; /* the shell latch, which keeps them in the tube */ return { live: w.rounds > 0 /* also one that was dropped into the open port, before the pump is pushed forward */, gone: true }; },
  filling(_g, f, at) {
    const { t, L, end } = at, S = at.all('shell'), open = at.when('open'), load = at.when('load'), close = at.when('close'), r = f.rig, dry = close !== undefined, s0 = S[0] ?? end, t0 = close === undefined ? 0 : close + .02; /* t0: the left hand lets go of the pump to fetch the first one for the tube */ f.gone = true; r.latch = at.from.rounds > (at.from.ready ? 1 : 0) || S.length && t > s0 ? 1 : 0; const add = (k: number, d: Six) => { for (let i = 0; i < 6; i++) f.d[i]! += d[i]! * k; };
    /* rolled to the left, so that the open port on the right looks up; and rolled over to the right, so that the belly with the gate does */
    const port = dry ? ramp(t, 0, .3) * (1 - ramp(t, close + .03, close + .34)) : 0, belly = S.length ? (dry ? ramp(t, close + .02, s0 - .07) : ramp(t, 0, .27)) * (1 - ramp(t, Math.max(S[S.length - 1]! + .03, end - .24), end)) : 0; add(port, [-.12, .045, .1, .42, -.04, .9]); add(belly, [-.12, .11, .13, .34, .7, -1.8]);
    if (open !== undefined) { r.pump = r.slide = haul(t, open - .13, open); f.live = t < open && (at.from.ready || at.from.seated); add(bump(t, open - .12, open + .16), [0, -.004, .022, .05, 0, 0]); }
    if (load !== undefined && close !== undefined) { /* over the top of the gun to the open port: fetched, held above it, pressed in with the thumb */
      const got = load - .26, over = load - .1, go = open === undefined ? 0 : open + .03; L.push([got - .01, got - .01 - go, 'port']); if (t < close - .1) f.port = true; f.held = f.full = t >= got && t < load - .035; if (t >= got) f.live = true; f.slip = t < got ? OFF : t < over ? OVER + (OFF - OVER) * (1 - ramp(t, got, over)) : t < load - .035 ? OVER + (EDGE - OVER) * ramp(t, over, load - .037) : EDGE * (1 - haul(t, load - .035, load)); if (t < close - .1) f.gone = false; add(bump(t, load - .02, load + .14), [0, -.007, 0, -.02, 0, -.03]); /* one hand alone cannot keep it up: it sags, and is lifted to meet the shell */ add(ramp(t, go, go + .26) * (1 - ramp(t, got + .02, over + .04)), [.006, -.013, .006, -.06, -.02, .05]);
    }
    if (dry) { L.push([close - .1, .185, 'support']); if (t >= close - .09) r.pump = r.slide = 1 - haul(t, close - .09, close); if (t >= close) f.live = true; add(bump(t, close - .1, close + .17), [0, .003, -.03, -.05, 0, 0]); }
    for (const [i, s] of S.entries()) {
      const p = i ? S[i - 1]! : s - .36, feed = s - .066, up = feed - .132 - .008 * odd(i, 1), k = bump(t, p, s + .02) ** 2; /* the gun is not held still while the hand is away, and never quite the same twice; and it gives a little as the shell goes in */ add(k, [.005 * odd(i, 2), .006 * odd(i, 3) - .003, .004 * odd(i, 4), .025 * odd(i, 5), .025 * odd(i, 6), .05 * odd(i, 7) + .02]); add(bump(t, feed + .01, s + .13), [0, .002, -.009, -.016, 0, -.03]);
      if (!i) L.push([up - .01, up - .01 - t0, 'mag']); if (i && t < p + .004 || t >= s + .004) continue; /* below 0 the hand goes and the shell stays */
      if (t >= feed) { f.gone = false; f.slip = GATE * (1 - ramp(t, feed, s)); } /* pushed in */ else if (t >= up) { f.gone = false; f.held = f.full = true; f.slip = GATE + (FAR - GATE) * (1 - ramp(t, up, feed)); } /* brought up */ else if (!i) { if (!f.port) f.slip = FAR; } else { f.gone = false; f.slip = -FAR * ramp(t, p + .004, up) ** 1.35; } /* and down for the next one */
    }
    if (S.length) { const l = S[S.length - 1]!; if (t >= l + .004) { f.slip = -GATE * .9 * ramp(t, l + .004, l + .16); f.gone = t > l + .2; } L.push([end - .02, .2, 'support']); }
  },
  firing(t, left, r) { if (left.ready) r.pump = r.slide = Math.max(r.pump, haul(t, .16, .268) * (1 - haul(t, .32, .452))); /* home when its clack is loudest, a moment after the step */ },
  /** The gun is drawn back with the pump and tips over to the left, so that the empty hull has a free way out; it stops with a jerk, goes forward with it, and nods when that stops. */
  swing(n, o) {
    if (n.k !== 0 || n.act > 1 || !n.works.ready || !n.works.seated) return; const t = n.act, a = 1 - n.ads * .5, b = haul(t, .15, .268) * (1 - ramp(t, .315, .46)), h = bump(t, .325, .565), j = bump(t, .262, .34), k = bump(t, .445, .58);
    o.x -= b * .028 * a; o.y += (b * .014 - k * .006) * a; o.z += (b * .034 + j * .008 - h * .026) * a; o.rx += (b * .1 + j * .022 - h * .045 - k * .02) * a; o.ry += b * .035 * a; o.rz += (b * .27 + j * .03 - h * .04) * a;
  },
  moves(P) { return P.beats.flatMap((b): { ev: Move; t: number }[] => b.ev === 'shell' ? [{ ev: 'feed', t: b.t - .066 }] : b.ev === 'load' ? [{ ev: 'feed', t: b.t - .1 }] : b.ev === 'open' ? [{ ev: 'pull', t: b.t - .125 }] : b.ev === 'close' ? [{ ev: 'push', t: b.t - .085 }] : []); },
  parts(b, s) {
    const back = TRAVEL * s.rig.slide; b.turn('pump', 0, 0, 0, 0, 0, TRAVEL * s.rig.pump); b.turn('slide', 0, 0, 0, 0, 0, back);
    /* the shell in the chamber goes back with the bolt; one from the side slides in over the edge of the port, and the hand stays outside */ const over = (u: number) => { const [x, y, z, rx, rz] = drop(u); b.turn('shell', rx, 0, rz, x, y, back + z); }, up = 1 - ramp(s.since, .276, .325);
    if (s.port) { over(Math.max(EDGE, s.slip)); b.lies('shell'); over(s.slip); } else if (s.since > .272 && s.since < .452 && s.rig.slide > .001) /* the empty one is out, and the next one comes up from below in front of the bolt */ b.turn('shell', -.12 * up, 0, 0, 0, -.026 * up, back - .002 * up); else b.turn('shell', 0, 0, 0, 0, 0, back); if (!s.live) b.hide('shell'); if (!s.port && s.rig.latch > .5 && s.rig.slide < .001) /* the one behind it pushes it on, until it is out of sight */ { const far = s.gone ? LONG : s.slip; if (far < .03) b.hide('shell'); else b.turn('shell', 0, 0, 0, 0, TUBED[0], TUBED[1] - clamp(1 - far / LONG) * LONG); }
    const lay = ([x, y, z, tip, over = 0]: readonly [number, number, number, number, number?]) => b.turn('round', tip, 0, over, x, y, z), u = s.slip; if (s.port) b.hide('round'); else { lay(u < 0 ? leave(-u) : push(u)); b.lies('round'); lay(way(Math.max(0, u))); if (s.gone) b.hide('round'); }
  },
};
