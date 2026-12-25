// How the pump shotgun is held, fired, pumped, loaded and shown.
import { bump, clamp, HOLD, ramp, type Move, type Play, type Six } from './kind.ts';
/** How far the pump and the bolt go, where the tube begins, where the rim of a shell is that has gone in, and how long one is: the same as on the model. */
const TRAVEL = .07, MOUTH = .163, HOME = .1605, LONG = .065;
/** On its way out of the tube a shell comes back level until its nose is free, tips down round its nose, and then leaves through the gate along its own length: how far it has come by then. TIP is how steep it hangs, and GATE is where a hand brings it to: the nose just inside. */
const FREE = LONG + HOME - MOUTH, TIP = .7, HUNG = FREE + LONG * TIP, GATE = HUNG + .018, FAR = .42;
/** Metres out of the port at which a shell is held above it. */
const OVER = .062;
/** Something heavy that is pulled until it stops dead: slow at first, fastest at the end. */
const haul = (t: number, a: number, b: number) => clamp((t - a) / (b - a)) ** 1.7;
/** A number between -1 and 1 that is the same every time for the same shell, but another one for the next. */
const odd = (i: number, k: number) => { const v = Math.sin(i * 12.9898 + k * 78.233 + 4.1) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
/** Where a shell is that has come `s` metres out of the tube: x, y and z beside its place in the tube, and how far its nose is up. */
function way(s: number): [x: number, y: number, z: number, tip: number] {
  if (s <= FREE) return [0, 0, s, 0]; const tip = TIP * Math.min(1, (s - FREE) / (HUNG - FREE)), y = -LONG * Math.sin(tip), z = HOME - MOUTH + LONG * Math.cos(tip); if (s <= HUNG) return [0, y, z, tip]; /* its rim hangs from its nose */
  const d = s - HUNG, far = Math.max(0, d - .055), w = far * far / (far + .05); return [.95 * w, y - .7 * d, z + .71 * d - .6 * w, tip]; /* and once the nose is out as well, away to the side the hand comes from */
}
/** The hand on it. It goes no deeper than the gate: the thumb pushes the last bit from outside. */
function push(s: number): [x: number, y: number, z: number, tip: number] { if (s >= GATE) return way(s); const [x, y, z, tip] = way(GATE), k = 1 - s / GATE; return [x, y - .004 * k, z - .046 * k, tip - .3 * k]; }
export const shotgun: Play = {
  hip: [.2, -.225, -.42, .03, .07], aim: [0, 0, -.33, 0, 0], kg: 3.4, hands: 2, reaches: .6, kick: [.15, .36, .07],
  /* the right side with the port, the pump drawn back until the brass shows, home again; the row of ribs and the wood in the light; the left side with the engraving; and back to the shoulder */
  show: { keys: [[0, .2, -.225, -.42, .03, .07, 0], [.5, .14, -.23, -.37, .36, .04, .5], [.98, .1, -.235, -.34, .62, .02, .96], [1.3, .096, -.24, -.335, .66, 0, 1.02], [2.05, .098, -.232, -.33, .68, .02, 1], [2.5, .1, -.21, -.35, .55, .15, .62], [3, .11, -.15, -.41, .32, .5, .16], [3.45, .1, -.11, -.45, .1, 1.02, -.12], [3.95, .095, -.1, -.45, .06, 1.12, -.2], [4.8, .2, -.225, -.42, .03, .07, 0]],
    shift: [.8, 3.5], snd: [[.08, 'lift'], [1.34, 'draw'], [2.2, 'home'], [4.35, 'sling']], left: [HOLD], rig: { pump: [[1.28, 0], [1.62, .214], [2.06, .214], [2.2, 0]], slide: [[1.28, 0], [1.62, .214], [2.06, .214], [2.2, 0]] } },
  out: FAR, brass: { kind: 'hull', at: ['open', 'back'], v: [2.1, 1.3, .3] }, cycle: [{ ev: 'back', t: .27 }, { ev: 'home', t: .43 }],
  /* broken off half way: the pump stays back until there is something to push forward for */
  resting(w, r) { r.pump = r.slide = w.seated ? 0 : 1; return { live: w.ready }; },
  filling(_g, f, at) {
    const { t, L, end } = at, S = at.all('shell'), open = at.when('open'), load = at.when('load'), close = at.when('close'), r = f.rig, dry = close !== undefined, s0 = S[0] ?? end; f.gone = true; const add = (k: number, d: Six) => { for (let i = 0; i < 6; i++) f.d[i]! += d[i]! * k; };
    /* rolled to the left, so that the open port on the right looks up; and rolled over to the right, so that the belly with the gate does */
    const port = dry ? ramp(t, 0, .3) * (1 - ramp(t, close + .03, close + .34)) : 0, belly = S.length ? (dry ? ramp(t, close + .02, s0 - .07) : ramp(t, 0, .27)) * (1 - ramp(t, Math.max(S[S.length - 1]! + .03, end - .24), end)) : 0; add(port, [-.11, .02, .06, .46, -.08, .95]); add(belly, [-.15, .09, .07, .2, .68, -1.5]);
    if (open !== undefined) { r.pump = r.slide = haul(t, open - .13, open); f.live = t < open && (at.from.ready || at.from.seated); add(bump(t, open - .12, open + .16), [0, -.004, .022, .05, 0, 0]); }
    if (load !== undefined) { L.push([load - .33, .2, 'away'], [load - .1, .21, 'port']); if (t > load - .33 && t < load + .02) { f.port = true; f.gone = false; f.held = f.full = t < load - .03; f.live = true; f.slip = t < load - .03 ? OVER + (.02 - OVER) * ramp(t, load - .1, load - .025) : .02 * (1 - haul(t, load - .03, load)); } if (t >= load) f.live = true; add(bump(t, load - .02, load + .14), [0, -.007, 0, -.02, 0, -.03]); }
    if (dry) { L.push([close - .1, .16, 'support']); if (t >= close - .09) r.pump = r.slide = 1 - haul(t, close - .09, close); if (t >= close) f.live = true; add(bump(t, close - .1, close + .17), [0, .003, -.03, -.05, 0, 0]); }
    for (const [i, s] of S.entries()) {
      const p = i ? S[i - 1]! : s - .36, feed = s - .066, up = feed - .125 - .01 * odd(i, 1), k = bump(t, p, s + .02) ** 2; /* the gun is not held still while the hand is away, and never quite the same twice; and it gives a little as the shell goes in */ add(k, [.005 * odd(i, 2), .006 * odd(i, 3) - .003, .004 * odd(i, 4), .025 * odd(i, 5), .025 * odd(i, 6), .05 * odd(i, 7) + .02]); add(bump(t, feed + .01, s + .13), [0, .002, -.009, -.016, 0, -.03]);
      if (!i) L.push([feed - .16, .16, 'away'], [feed, .155, 'mag']); if (i && t < p + .03 || t >= s + .03) continue;
      if (t >= feed) { f.gone = false; f.slip = GATE * (1 - ramp(t, feed, s)); } /* pushed in */ else if (t >= (i ? up : feed - .155)) { f.gone = false; f.held = f.full = true; f.slip = GATE + (i ? FAR - GATE : .1) * (1 - ramp(t, i ? up : feed - .155, feed)); } /* brought up */ else if (i) { f.gone = t > p + .045; f.slip = FAR * ramp(t, p + .03, up - .01); } /* and down for the next one */
    }
    if (S.length) { const l = S[S.length - 1]!; if (t >= l + .03) { f.slip = GATE * .9 * ramp(t, l + .03, l + .14); f.gone = t > l + .045; } L.push([end - .02, .2, 'support']); }
  },
  firing(t, left, r) { if (left.ready) r.pump = r.slide = Math.max(r.pump, haul(t, .16, .268) * (1 - haul(t, .305, .43))); },
  /** The gun is drawn back with the pump and pushed forward with it, and dips a little when it stops. */
  swing(n, o) { if (n.k !== 0 || n.act > .9 || !n.works.ready || !n.works.seated) return; const t = n.act, a = 1 - n.ads * .45, b = bump(t, .17, .36), h = bump(t, .33, .58); o.z += (b * .03 - h * .02) * a; o.y -= b * .006 * a; o.rx += (b * .06 - h * .035) * a; o.rz += (b * .035 - h * .02) * a; },
  moves(P) { return P.beats.flatMap((b): { ev: Move; t: number }[] => b.ev === 'shell' ? [{ ev: 'feed', t: b.t - .066 }] : b.ev === 'load' ? [{ ev: 'feed', t: b.t - .1 }] : []); },
  parts(b, s) {
    const back = TRAVEL * s.rig.slide; b.turn('pump', 0, 0, 0, 0, 0, TRAVEL * s.rig.pump); b.turn('slide', 0, 0, 0, 0, 0, back);
    /* the shell in the chamber goes back with the bolt; one from the side slides in over the edge of the port, and the hand stays outside */ const over = (u: number) => b.turn('shell', 0, 0, 0, u, u * .13 + Math.max(0, u - .03) * .5, back - Math.min(.0035, u * .5)), up = 1 - ramp(s.since, .276, .325);
    if (s.port) { over(Math.max(.02, s.slip)); b.lies('shell'); over(s.slip); } else if (s.since > .272 && s.since < .43 && s.rig.slide > .001) /* the empty one is out, and the next one comes up from below in front of the bolt */ b.turn('shell', -.12 * up, 0, 0, 0, -.026 * up, back - .002 * up); else b.turn('shell', 0, 0, 0, 0, 0, back); if (!s.live) b.hide('shell');
    const lay = ([x, y, z, tip]: readonly [number, number, number, number]) => b.turn('round', tip, 0, 0, x, y, z), u = Math.max(0, s.slip); if (s.port) b.hide('round'); else { lay(push(u)); b.lies('round'); lay(way(u)); if (s.gone) b.hide('round'); }
  },
};
