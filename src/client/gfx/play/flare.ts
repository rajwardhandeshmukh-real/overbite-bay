// How the flare pistol is held, broken open, loaded and shown. One round at a time: that is how the real ones work.
// PLACEHOLDER numbers from version 2.6, adapted to the new steps. To be redone after the real thing.
import { bump, FREE, ramp, snap, type Move, type Play } from './kind.ts';
/** How far the spent case hops, and how far a new one is from its chamber when it is brought up. */
const HOP = .1, FAR = .085, SHUT = .26;
export const flare: Play = {
  hip: [.21, -.2, -.5, .02, .06], aim: [0, 0, -.44, 0, 0], kg: 1.2, hands: 1, reaches: .25, kick: [.09, .5, .1],
  /* flare pistol: the markings, break it open a little, see the brass, shut it, and a look down the barrel, which is what the label says not to do */
  show: { keys: [[0, .21, -.2, -.5, .02, .06, 0], [.45, .07, -.1, -.38, .1, 1.12, -.26], [.95, .05, -.095, -.365, .04, 1.24, -.06], [1.3, .08, -.13, -.36, .48, .62, .2], [1.75, .075, -.12, -.345, .56, .54, .14], [2, .085, -.125, -.36, .42, .48, .1], [2.12, .09, -.12, -.36, .6, .44, .08], [2.42, .11, -.1, -.4, .3, .9, .1], [2.85, .17, -.1, -.47, .06, 2.4, .1], [3.3, .15, -.1, -.46, .11, 2.6, -.08], [4, .21, -.2, -.5, .02, .06, 0]],
    shift: [.5, 2.5], snd: [[.08, 'lift'], [1.36, 'clack'], [2.06, 'home']], rig: { latch: [[1.2, 0], [1.34, 1], [1.5, 1], [1.62, 0]], barrel: [[1.34, 0], [1.46, .78], [1.54, .7], [1.96, .7], [2.06, 0]] } },
  out: FAR, drop: { part: 'round', at: HOP, v: [.35, .9, 1.4] },
  resting(w, r) { r.hammer = w.ready ? 1 : 0; r.barrel = !w.ready && w.rounds ? 1 : 0; return { live: true }; },
  filling(_g, f, at) {
    const { t, L, R } = at, open = at.when('open'), eject = at.when('eject'), load = at.when('load'), close = at.when('close')!, shut = close - SHUT, r = f.rig; L[0] = FREE; f.d = at.lean(-.075, .05, .02, .5, .3, -.16);
    if (open !== undefined) { r.latch = ramp(t, open - .12, open - .02) * (1 - ramp(t, open + .1, open + .22)); r.barrel = ramp(t, open - .02, open + .1) * (1 + .1 * bump(t, open + .06, open + .22)); const c = ramp(t, 0, open - .04) * (1 - ramp(t, open + .02, open + .2)); f.d[0] -= c * .04; f.d[4] -= c * .5; f.d[5] += c * .7; }
    if (t > shut - .11) r.barrel = 1 - snap(t, shut - .11, shut); r.hammer = at.from.ready ? 1 : ramp(t, close - .14, close); const k = bump(t, shut - .12, shut + .12); f.d[3] += k * .22; f.d[1] += k * .02;
    if (load !== undefined) { const gone = eject ?? (open ?? 0) + .12, reach = load - .16, off = Math.max(gone + .08, reach - .3); f.loose = t > gone + .07; /* from then on: a slow picture must not miss it */ L.push([reach, reach - Math.max(gone, reach - .3), 'mag'], [load + .3, .24, 'away']); /* on its way up, still below the picture, while the old one hops out */ if (t > off) { f.held = t < load; f.full = true; f.slip = t < reach ? FAR : FAR * (1 - ramp(t, reach, load)); } else if (t > gone) { f.slip = snap(t, gone, gone + .07) * HOP; f.gone = f.loose; } }
    void R;
  },
  firing(t, left, r) { r.hammer = left.ready ? 1 : 0; void t; },
  moves(P) { return P.beats.flatMap((b): { ev: Move; t: number }[] => b.ev === 'load' ? [{ ev: 'feed', t: b.t - .11 }] : b.ev === 'close' ? [{ ev: 'shut', t: b.t - SHUT }] : []); },
  parts(b, s) { b.turn('barrel', -.72 * s.rig.barrel); b.turn('hammer', .55 * s.rig.hammer - .55); b.along('round', 'barrel', 0, 0, 0, 0, s.slip * .25, s.slip); b.lies('round'); if (s.gone) b.hide('round'); },
};
