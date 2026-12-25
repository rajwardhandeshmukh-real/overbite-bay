// How the grenade is held, its pin pulled, thrown and shown.
// PLACEHOLDER numbers from version 2.6, adapted to the new steps. To be redone after the real thing.
import { ramp, type Play } from './kind.ts';
export const grenade: Play = {
  hip: [.28, -.25, -.55, .1, .2], aim: [.28, -.25, -.55, .1, .2], kg: .6, hands: 1, reaches: 0, kick: [0, 0, 0],
  /* fizz bomb: read the label, hold it to the light, then do what the label says not to */
  show: { keys: [[0, .28, -.25, -.55, .1, .2, 0], [.45, .12, -.05, -.42, .05, -.8, .08], [1.15, .1, -.04, -.38, 0, 1.1, -.08], [1.55, .1, .02, -.39, -.2, .5, .22], [1.7, .1, .05, -.39, -.12, .4, -.24], [1.85, .1, .0, -.39, -.2, .4, .26], [2, .1, .05, -.39, -.12, .4, -.24], [2.3, .11, -.02, -.37, .22, .1, 0], [2.95, .28, -.25, -.55, .1, .2, 0]], shift: [.6], snd: [[.08, 'lift'], [1.62, 'fizz'], [1.78, 'rattle'], [1.93, 'rattle'], [2.28, 'fizz']] },
  swing(n, o) { const c = n.charge; o.y += c * .12; o.z += c * .25; o.rx += c * .5; if (n.act < .35 && n.k === 3) { const d = Math.sin(n.act / .35 * Math.PI); o.z -= d * .45; o.y += d * .15; o.rx -= d; } },
  works(n, r) { r.pin = ramp(n.charge, .02, .2); r.lever = n.k === 3 && n.act < .5 ? 1 : 0; },
  parts() {},
};
