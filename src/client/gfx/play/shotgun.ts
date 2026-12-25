// How the pump shotgun is held, fired, pumped, loaded and shown.
// PLACEHOLDER numbers from version 2.6, adapted to the new steps. To be redone after the real thing.
import { HOLD, ramp, type Move, type Play } from './kind.ts';
const FAR = .07;
export const shotgun: Play = {
  hip: [.21, -.23, -.44, .03, .08], aim: [0, 0, -.38, 0, 0], kg: 3.4, hands: 2, reaches: .6, kick: [.13, .34, .09],
  /* paper shredder: heavy and slow. The markings, a look into the teeth, a short pull on the pump to see the shell */
  show: { keys: [[0, .21, -.23, -.44, .03, .08, 0], [.6, .09, -.14, -.52, .12, .95, -.24], [1.15, .07, -.11, -.5, .04, 1.1, -.55], [1.7, .06, -.13, -.5, .16, .84, -.1], [2, .06, -.12, -.48, .2, .8, -.04], [2.25, .06, -.13, -.49, .17, .82, -.08], [2.9, .05, -.1, -.62, .02, 1.62, .06], [3.2, .06, -.1, -.6, .05, 1.5, 0], [3.65, .14, -.15, -.5, .16, -.5, .22], [4.3, .21, -.23, -.44, .03, .08, 0]],
    shift: [.7], snd: [[.08, 'lift'], [1.72, 'draw'], [2.16, 'home'], [2.86, 'tick'], [2.96, 'tick'], [3.06, 'tick']], left: [HOLD], rig: { pump: [[1.7, 0], [1.82, .23], [2.09, .23], [2.16, 0]] } },
  out: FAR, brass: { kind: 'hull', at: ['open', 'back'], v: [2.1, 1.3, .3] }, cycle: [{ ev: 'back', t: .27 }, { ev: 'home', t: .43 }],
  /* taken apart half way: the pump stays back until there is something to push forward for */
  resting(w, r) { r.pump = r.slide = w.seated ? 0 : 1; return { live: w.ready }; },
  filling(_g, f, at) {
    const { t, L } = at, S = at.all('shell'), open = at.when('open'), load = at.when('load'), close = at.when('close'), r = f.rig; f.d = at.lean(-.05, .05, .03, .26, .42, -.42); f.gone = true;
    if (open !== undefined) r.pump = r.slide = ramp(t, open - .1, open);
    if (load !== undefined) { L.push([load - .34, .2, 'away'], [load - .08, .24, 'port']); if (t > load - .33 && t < load) { f.gone = false; f.held = f.full = f.port = true; f.slip = t < load - .08 ? FAR : FAR * (1 - ramp(t, load - .08, load)); } if (t >= load) f.live = true; }
    if (close !== undefined) { L.push([close - .12, .16, 'support']); r.pump = r.slide = t < close - .09 ? 1 : 1 - ramp(t, close - .09, close); if (open !== undefined && t < open) r.pump = r.slide = ramp(t, open - .1, open); f.live ||= t >= close; }
    for (const [i, s] of S.entries()) { const gap = s - (S[i - 1] ?? s - .4), quick = Math.min(.17, gap * .5); L.push([s - quick - .04, .14, 'away'], [s - .05, quick * .8, 'mag']); if (t > s - quick - .03 && t < s) { f.gone = false; f.held = f.full = true; f.slip = t < s - .05 ? FAR * .8 : FAR * .8 * (1 - ramp(t, s - .05, s)); } }
    L.push([at.end - .02, .16, 'support']);
  },
  firing(t, left, r) { if (left.ready) r.pump = r.slide = Math.max(r.pump, ramp(t, .22, .34) * (1 - ramp(t, .37, .48))); },
  moves(P) { return P.beats.flatMap((b): { ev: Move; t: number }[] => b.ev === 'shell' ? [{ ev: 'feed', t: b.t - .066 }] : b.ev === 'load' ? [{ ev: 'feed', t: b.t - .1 }] : []); },
  parts(b, s) { b.turn('pump', 0, 0, 0, 0, 0, .066 * s.rig.pump); b.turn('round', 0, 0, 0, -s.slip * .22, -s.slip * .08, s.slip); b.lies('round'); if (s.gone) b.hide('round'); },
};
