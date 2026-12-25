// Hands on the rifle: the right one round the pistol grip, or with the knob of the bolt between thumb and fingers; the left one under the fore-end, or under the magazine.
import { R, L, type Seats } from './kind.ts';
export const rifle: Seats = {
  [`5.${R}Primary`]: { item: 5, side: 1, mode: 'wrap', at: [.0192, .034, .057], f: [-.42, -.2, -.9], p: [-.9, 0, -.43], trigger: true },
  [`5.${L}Support`]: { item: 5, side: -1, mode: 'wrap', at: [0, .0612, -.3], f: [.84, .03, -.54], p: [0, 1, 0] },
  [`5.${L}Mag`]: { item: 5, side: -1, mode: 'wrap', at: [0, .0517, -.128], f: [.74, .1, -.66], p: [0, 1, .1], on: 'mag' },
  [`5.${L}Tap`]: { item: 5, side: -1, mode: 'open', at: [0, .0517, -.128], f: [.74, .06, -.66], p: [0, 1, .06], on: 'mag' },
  /* the magazine by itself, clear of the wood: thumb on one side of the box, fingers on the other */
  [`5.${L}Port`]: { item: 5, side: -1, mode: 'wrap', at: [0, .0517, -.125], f: [.8, .1, -.6], p: [0, 1, .06], on: 'mag', alone: true },
  /* shut, the handle hangs down, and the hand comes from behind and below with its palm up: sixty degrees later it stands the way a hand stands by itself */
  [`5.${R}Bolt`]: { item: 5, side: 1, mode: 'pinch', at: [.0466, .0687, .0027], f: [-.55, .25, -.8], p: [-.35, .85, .35], on: 'slide', thick: .0208 },
};
