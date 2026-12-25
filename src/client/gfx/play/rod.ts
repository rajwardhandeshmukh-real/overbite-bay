// How a rod is held, worked and shown.
import { FREE, type Play } from './kind.ts';
export const rod: Play = {
  hip: [.3, -.3, -.5, .5, -.1], aim: [.3, -.3, -.5, .5, -.1], kg: .32, hands: 1, reaches: 0, kick: [.02, -.12, .02],
  /* rod: across you, rolled along its length so that the light runs over the wraps, a flick of the crank, a tug on the line */
  show: { keys: [[0, .3, -.3, -.5, .5, -.1, 0], [.5, .15, -.17, -.52, .3, .74, -.2], [1, .13, -.14, -.48, .2, .86, -.95], [1.55, .13, -.13, -.47, .18, .84, .3], [1.9, .13, -.12, -.46, .22, .8, -.12], [2.55, .13, -.12, -.46, .24, .78, -.1], [2.85, .13, -.13, -.47, .2, .76, -.06], [3.2, .13, -.12, -.47, .17, .76, -.06], [3.36, .14, -.13, -.47, .25, .74, -.04], [3.95, .3, -.3, -.5, .5, -.1, 0]],
    pluck: 3.3, shift: [.62], snd: [[.08, 'lift'], [2.03, 'tick'], [2.07, 'tick'], [2.115, 'tick'], [2.17, 'tick'], [2.235, 'tick'], [2.315, 'tick'], [2.41, 'tick'], [2.53, 'tick'], [3.3, 'line']], left: [FREE, [1.98, .4, 'crank'], [2.62, .1, 'crank'], [2.92, .26, 'line'], [3.32, .1, 'line'], [3.66, .32, 'away']], rig: { handle: [[2, 0], [2.36, 1.9], [2.6, 2.25]], sag: [[2.92, 0], [3.18, 1], [3.29, 1], [3.33, -.25], [3.42, 0]] } },
  parts(b, { rig }) { const a = rig.handle * Math.PI * 2; b.turn('handle', a); b.turn('spool', 0, 0, 0, 0, 0, Math.sin(a * .37) * .0035); b.turn('bail', 0, 0, a * 2.6); },
};
