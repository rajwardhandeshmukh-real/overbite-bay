// Hands on the submachine gun.
import { R, L, type Seats } from './kind.ts';
export const smg: Seats = {
  // from behind: the web between thumb and forefinger high under the end of the housing, the palm round the right of the back, the thumb along the left below the lever
  [`3.${R}Primary`]: { item: 3, side: 1, mode: 'wrap', at: [.0135, -.042, .028], f: [.32, .05, -1], p: [-1, 0, -.32], trigger: true, thumb: [-.0170, .002, -.010] },
  // under the handguard and a little to its left, so that the fingers close round the right side; the thumb along the left
  [`3.${L}Support`]: { item: 3, side: -1, mode: 'wrap', at: [-.0175, .028, -.250], f: [.70, -.35, -.62], p: [.62, .78, 0], rest: [-.0221, .066, -.322] },
  // round the magazine from the left and behind: its front edge lies in the fingers, and the thumb reaches up to the paddle
  [`3.${L}Mag`]: { item: 3, side: -1, mode: 'wrap', at: [-.0125, -.074, -.127], f: [.05, .4, -.92], p: [.99, 0, .35], on: 'mag' },
  // over the handle like over the grip of a bicycle: three fingers hook round the front of it, the little one hangs off its end, the forearm lies behind it
  [`3.${L}Cock`]: { item: 3, side: -1, mode: 'wrap', at: [-.041, .092, -.301], f: [.25, .62, -.78], p: [.1, -.75, -.62], on: 'cock' },
  // the flat of the hand on top of the tube, where the handle was a moment ago; it rides on a part that nobody sees (see play/smg.ts)
  [`3.${L}Slap`]: { item: 3, side: -1, mode: 'open', at: [-.016, .099, -.2], f: [.5, -.04, -.86], p: [.07, -1, .06], on: 'hammer' },
};
