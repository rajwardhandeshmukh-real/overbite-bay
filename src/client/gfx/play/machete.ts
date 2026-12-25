// How the machete is held, swung and shown.
// PLACEHOLDER numbers from version 2.6, adapted to the new steps. To be redone after the real thing.
import { FREE, ramp, type Play } from './kind.ts';
export const machete: Play = {
  hip: [.34, -.2, -.56, .05, .85], aim: [.33, -.05, -.64, .1, .85], kg: .65, hands: 1, reaches: .1, kick: [0, 0, 0],
  /* briefcase: one side, a hand under it, the other side, and what is in there? */
  show: { keys: [[0, .34, -.2, -.56, .05, .85, 0], [.5, .15, .05, -.68, .05, .34, -.06], [1.05, .12, .07, -.67, .3, -.62, .12], [1.5, .1, .09, -.64, .12, .06, .02], [1.66, .1, .105, -.63, .1, .08, .26], [1.82, .1, .095, -.63, .1, .06, -.22], [1.98, .1, .1, -.63, .08, .08, .1], [2.25, .12, .07, -.64, .05, .3, 0], [2.85, .34, -.2, -.56, .05, .85, 0]],
    shift: [1], snd: [[.08, 'lift'], [.62, 'tap'], [1.63, 'rattle'], [1.8, 'rattle'], [1.97, 'rattle']], left: [FREE, [.62, .4, 'support'], [2.45, .3, 'away']] },
  swing(n, o) {
    const k = n.ads; if (k > .02) { const c = n.charge * k; o.y += c * .07; o.z += c * .06; o.x += c * .03; o.ry += c * .3; o.rz -= c * .2; if (c > .95) o.x += Math.sin(n.t * 40) * .003; }
    if (n.act < .42 && (n.k === 1 || n.k === 2)) { const u = n.act / .42, e = ramp(u * 1.7, 0, 1), d = Math.sin(u * Math.PI), H = n.k === 2 ? 1.35 : 1; o.x += (.12 - .84 * e) * d * H; o.y += d * .16 * H; o.z -= d * .42 * H; o.ry -= d * .55 * H; o.rx += d * 1.05; o.rz += d * .45 * H; o.follow = d; }
  },
  parts() {},
};
