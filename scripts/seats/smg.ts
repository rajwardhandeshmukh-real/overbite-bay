// Hands on the submachine gun.
import { R, L, type Seats } from './kind.ts';
export const smg: Seats = {
  [`3.${R}Primary`]: { item: 3, side: 1, mode: 'wrap', at: [.0165, -.04, .0125], f: [-.42, -.16, -.9], p: [-.9, 0, -.43], trigger: true },
  // under the handguard, thumb along its left side
  [`3.${L}Support`]: { item: 3, side: -1, mode: 'wrap', at: [-.004, .02, -.256], f: [.8, .06, -.6], p: [.12, 1, 0] },
  // round the magazine from the left, so low that the thumb reaches the paddle behind it
  [`3.${L}Mag`]: { item: 3, side: -1, mode: 'wrap', at: [-.0118, -.086, -.158], f: [.05, .5, -.86], p: [.99, 0, .1], on: 'mag' },
  // two fingers in front of the handle, the thumb behind it
  [`3.${L}Cock`]: { item: 3, side: -1, mode: 'pinch', at: [-.0275, .0954, -.3022], f: [.72, .16, -.68], p: [.6, -.22, .77], on: 'cock', thick: .0112 },
  // the flat of the hand on top of the tube, where the handle was a moment ago; it rides on a part that nobody sees (see play/smg.ts)
  [`3.${L}Slap`]: { item: 3, side: -1, mode: 'open', at: [-.016, .099, -.2], f: [.5, -.04, -.86], p: [.22, -1, .06], on: 'hammer' },
};
