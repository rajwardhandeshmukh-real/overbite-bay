// Hands on the rifle.
import { R, L, type Seats } from './kind.ts';
export const rifle: Seats = {
  [`5.${R}Primary`]: { item: 5, side: 1, mode: 'wrap', at: [.018, -.05, .013], f: [-.42, -.18, -.9], p: [-.9, 0, -.43], trigger: true },
  [`5.${L}Support`]: { item: 5, side: -1, mode: 'wrap', at: [0, .009, -.33], f: [.84, .03, -.54], p: [0, 1, 0] },
  [`5.${L}Mag`]: { item: 5, side: -1, mode: 'wrap', at: [0, -.041, -.152], f: [.74, .1, -.66], p: [0, 1, .1], on: 'mag' },
  [`5.${L}Tap`]: { item: 5, side: -1, mode: 'open', at: [0, -.041, -.152], f: [.74, .06, -.66], p: [0, 1, .06], on: 'mag' },
  [`5.${R}Bolt`]: { item: 5, side: 1, mode: 'pinch', at: [.0566, .0397, .0415], f: [-.62, .1, -.78], p: [-.55, -.7, .35], on: 'slide', thick: .02 },
};
