// How the flare pistol is held, fired, broken open, loaded, cocked and shown, the way it is done with a real break-action signal pistol: one round at a time, and nothing happens that a hand does not do.
// The right hand never lets go of the handle. Its thumb works the latch and the hammer, its wrist throws the old case out and the barrel shut. The left hand only brings the next cartridge.
import { bump, clamp, FREE, GRIP, ramp, type Move, type Play, type Six } from './kind.ts';
/** How far the barrel drops and the hammer goes back, in radians. */
export const OPEN = .715; const COCK = .76;
/** How far a spent case is out when it leaves for good, and how long that takes; how far off a fresh one is when it is lined up, when its nose just finds the chamber, and when the fingers have to let go of its rim. */
const HOP = .1, OUT = .06, FAR = .104, NOSE = .076, LAST = .026;
/** How far the left hand is from the chamber, along its own road, when it is in the pocket; and from the hinge to the middle of the breech, up and back, as on the model. */
const POCKET = .56, ROOT = [.043, .042] as const;
/** The road of a fresh cartridge from the pocket, as the open barrel sees it: x, y, z, nose up, and leaning over. It comes up from below on the left, swings round behind the breech, and goes in along the bore. Below 0 it is in, and only the hand goes on: back a little, so that the thumb is clear, and down to the pocket. */
export function way(s: number): [x: number, y: number, z: number, rx: number, rz: number] {
  if (s >= 0 && s <= FAR) return [0, 0, s, 0, 0]; const v = Math.min(1, s < 0 ? -s / POCKET : (s - FAR) / (POCKET - FAR)), w = 1 - v, q = (a: number, b: number, c: number) => a * w * w + b * 2 * v * w + c * v * v;
  return s < 0 ? [q(0, -.05, -.24), q(0, .02, -.50), q(0, .12, -.03), .5 * v * v, .25 * v * v] : [q(0, 0, -.17), q(0, -.02, -.615), q(FAR, FAR + .1, .03), .55 * v, .3 * v];
}
/** The barrel falls this long, and is snapped shut this long before the hammer is cocked. */
const FALL = .098, SHUT = .26;
type Row = readonly [t: number, ...Six];
/** A road through all of these without a stop at any of them: a hand that has somewhere to go next does not stand still first. */
function road(K: readonly Row[], t: number): Six {
  const n = K.length - 1; if (t <= K[0]![0]) return K[0]!.slice(1) as Six; if (t >= K[n]![0]) return K[n]!.slice(1) as Six; let i = 0; while (K[i + 1]![0] < t) i++; const a = K[i]!, b = K[i + 1]!, h = b[0] - a[0], u = (t - a[0]) / h, u2 = u * u, u3 = u2 * u;
  const way = (k: number, j: number) => { if (k === 0 || k === n) return 0; const p = K[k - 1]!, q = K[k]!, r = K[k + 1]!, d0 = (q[j]! - p[j]!) / (q[0] - p[0]), d1 = (r[j]! - q[j]!) / (r[0] - q[0]); return d0 * d1 <= 0 ? 0 : 2 * d0 * d1 / (d0 + d1); /* turns round softly, and never swings further than it was told to */ };
  return [1, 2, 3, 4, 5, 6].map(j => a[j]! * (2 * u3 - 3 * u2 + 1) + b[j]! * (3 * u2 - 2 * u3) + way(i, j) * h * (u3 - 2 * u2 + u) + way(i + 1, j) * h * (u3 - u2)) as Six;
}
/** The barrel, `t` seconds after the latch let go: it falls by its own weight, quicker and quicker, hits its stop, comes back a little, twice, and hangs. */
const falls = (t: number) => t <= 0 ? 0 : t < FALL ? (t / FALL) ** 2 : 1 - .13 * bump(t, FALL, FALL + .085) - .035 * bump(t, FALL + .085, FALL + .14);
export const flare: Play = {
  hip: [.18, -.185, -.44, .13, .05], aim: [0, 0, -.45, 0, 0], kg: 1.2, hands: 1, reaches: .25, kick: [.1, .52, .09],
  /* the engraving on the left, the thumb on the hammer; broken open a little: there is brass in it; shut; and a look down the barrel, which is what the label says not to do */
  show: { keys: [[0, .18, -.185, -.44, .13, .05, 0], [.3, .142, -.14, -.4, .47, .24, -.05], [.68, .085, -.076, -.322, .17, 1.08, -.17], [1.1, .052, -.058, -.28, .05, 1.34, .13], [1.62, .056, -.064, -.28, .15, 1.16, -.1], [2.02, .078, -.095, -.315, .47, .84, .02], [2.36, .078, -.118, -.322, .62, .55, .08], [2.82, .068, -.112, -.305, .67, .42, .2], [3.03, .078, -.1, -.325, .72, .5, .1], [3.42, .12, -.078, -.38, .2, 1.7, .08], [3.84, .1, -.075, -.36, .09, 2.62, .05], [4.2, .092, -.068, -.35, .03, 2.8, -.06], [4.62, .15, -.138, -.402, .54, .5, -.04], [5, .18, -.185, -.44, .13, .05, 0]],
    shift: [.75, 3.9], snd: [[.06, 'lift'], [.5, 'cloth'], [1.42, 'thumb'], [2.2, 'clack'], [2.99, 'home'], [3.3, 'cloth']], right: [GRIP, [1.12, .32, 'hammer'], [1.92, .28, 'grip']], rig: { latch: [[2.1, 0], [2.22, 1], [2.36, 1], [2.55, 0]], barrel: [[2.21, 0], [2.36, .52], [2.44, .45], [2.86, .47], [2.99, 0]] } },
  out: FAR, drop: { part: 'shell', at: HOP, v: [1, 1.7, 2.7] },
  resting(w, r) { r.hammer = w.ready ? 1 : 0; r.barrel = !w.ready && w.rounds ? 1 : 0; return { live: w.rounds > 0 }; },
  filling(_g, f, at) {
    const { t, end, L, R } = at, open = at.when('open'), eject = at.when('eject'), load = at.when('load'), close = at.when('close')!, shut = close - SHUT, r = f.rig, K: Row[] = [[0, 0, 0, 0, 0, 0, 0]]; L[0] = FREE; R[0] = GRIP;
    if (open !== undefined) { /* up and inwards, so that the thumb reaches the latch */ K.push([open - .17, -.03, .002, .012, .16, .06, -.1], [open - .03, -.085, .05, .06, .26, .25, -.3]);
      r.latch = ramp(t, open - .15, open - .012) * (1 - ramp(t, open + .07, open + .24)); r.barrel = falls(t - open); /* a kilo of barrel hits its stop: the muzzle is pulled down */ K.push([open + FALL + .035, -.1, .036, .066, .2, .19, -.2]); }
    if (eject !== undefined) { /* the wrist winds up, and throws */ K.push([eject - .055, -.102, .034, .058, .17, .13, -.12], [eject + .02, -.095, .078, .1, .56, .07, .02], [eject + .12, -.098, .062, .078, .42, .05, -.02]); if (t > eject) { const u = clamp((t - eject) / OUT); f.slip = u < 1 ? u * u * HOP : POCKET; f.gone = f.loose = u >= 1; } }
    if (load !== undefined) { const reach = load - .19, got = Math.max(reach - .285, (eject ?? 0) + OUT + .005), thumb = load - .03, away = load + .022;
      K.push([reach, -.106, .052, .076, .38, .06, -.06], [load - .11, -.108, .054, .08, .37, .06, -.07], [load + .005, -.104, .042, .056, .31, .055, -.05]); /* the push goes through the whole gun */
      L.push([got, .1, 'mag'], [thumb, .055, 'port'], [load + .37, .08, 'away']);
      if (t > got) { f.loose = true; f.full = f.live = t > got + .045; f.gone = !f.live; f.held = f.live && t < thumb - .055; const find = ramp(t, reach, load - .11); /* fetched; lined up, a moment of looking for the edge; in as far as the fingers go, and the rest with the thumb; and the empty hand goes back down */
        f.slip = t < reach ? FAR + (POCKET - FAR) * (1 - ramp(t, got, reach)) : t < load - .11 ? FAR + (NOSE - FAR) * find + .0012 * Math.sin(find * 9.4) : t < thumb ? NOSE + (LAST - NOSE) * ramp(t, load - .11, thumb - .032) : t < away ? LAST * (1 - ramp(t, thumb - .004, load - .002)) : -POCKET * ramp(t, away, load + .3); } }
    /* a dip, and up with it: when the gun stops, the barrel does not */ K.push([shut - .105, -.095, .03, .06, .2, .07, -.04], [shut - .01, -.085, .082, .072, .5, .09, .02], [shut + .055, -.082, .068, .06, .37, .1, -.03]); if (t > shut - .1) { const u = clamp((t - shut + .1) / .1); r.barrel = Math.min(r.barrel, 1 - u * u); }
    /* the thumb leaves the side of the frame, takes the spur, and draws it back until it clicks */ R.push([close - .155, .12, 'bolt'], [close, .15, 'hammer'], [end - .05, .17, 'grip']); r.hammer = at.from.ready ? 1 : ramp(t, close - .15, close); K.push([close - .13, -.078, .06, .056, .33, .11, -.06], [close - .01, -.07, .05, .066, .4, .1, -.09], [close + .05, -.062, .044, .052, .31, .09, -.07], [end, 0, 0, 0, 0, 0, 0]);
    f.d = road(K, t);
  },
  firing(_t, left, r) { r.hammer = left.ready ? 1 : 0; },
  /** After the blow comes the push: a slow heavy round leans on the arm long after the bang, and the arm takes its time to come back down. */
  swing(n, o) { o.follow = .3 - .12 * n.ads; /* the wrist is bent round the back of the handle, which would pull the elbow in front of the stomach; up at the eye it may come in a little, and the wrist is straighter for it */ o.rx += .56 * n.run; o.y -= .035 * n.run; o.z += .03 * n.run; /* and on the run it is carried across the chest with its nose up, not pointing at a foot */ if (n.k || n.act > 1.2) return; const u = n.act / .1, a = u * Math.exp(1 - u) * (1 - .4 * n.ads); o.rx += .15 * a; o.z += .035 * a; o.y += .022 * a; o.x -= .006 * a; },
  moves(P) { return P.beats.flatMap((b): { ev: Move; t: number }[] => b.ev === 'load' ? [{ ev: 'feed', t: b.t - .11 }] : b.ev === 'close' ? [{ ev: 'shut', t: b.t - SHUT }] : []); },
  parts(b, s) {
    b.turn('barrel', -OPEN * s.rig.barrel); b.turn('hammer', COCK * (s.rig.hammer - 1));
    /* where the left hand is, or would be: on its road to the open barrel, whatever the barrel does by then */ const [x, y, z, rx, rz] = way(s.live || s.gone ? s.slip : POCKET), c = Math.cos(OPEN), n = -Math.sin(OPEN), Y = ROOT[0] + y, Z = ROOT[1] + z; b.turn('round', rx - OPEN, 0, rz, x, Y * c - Z * n - ROOT[0], Y * n + Z * c - ROOT[1]); b.lies('round');
    if (!s.live || s.slip <= 0) b.along('round', 'barrel'); b.along('shell', 'barrel', 0, 0, 0, 0, 0, s.live ? 0 : s.slip); if (s.gone || !s.live) b.hide('round'); if (s.gone || s.live) b.hide('shell');
  },
};
