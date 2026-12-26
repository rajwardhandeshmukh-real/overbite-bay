// Hands on the rifle: the right one round the pistol grip, or with the knob of the bolt between thumb and fingers; the left one under the fore-end, or under the magazine.
import { R, L, type Seats } from './kind.ts';
export const rifle: Seats = {
  /* the palm on the right of the grip, the fingers down and round the front of it, and the thumb over the top of the stock behind the bolt, its pad on the left */
  [`5.${R}Primary`]: { item: 5, side: 1, mode: 'wrap', at: [.0193, .034, .066], f: [-.04, -.4, -.92], p: [-1, -.05, 0], trigger: true, thumb: [-.018, .080, .060], high: .003, back: .018 },
  [`5.${L}Support`]: { item: 5, side: -1, mode: 'wrap', at: [0, .0612, -.3], f: [.84, .03, -.54], p: [0, 1, 0] },
  [`5.${L}Mag`]: { item: 5, side: -1, mode: 'wrap', at: [0, .0517, -.128], f: [.74, .1, -.66], p: [0, 1, .1], on: 'mag' },
  [`5.${L}Tap`]: { item: 5, side: -1, mode: 'open', at: [0, .0517, -.14], f: [.86, .06, -.5], p: [-.14, 1, -.2], on: 'mag' },
  /* shut, the handle hangs down, and the hand comes from behind and below with its palm up: sixty degrees later it stands the way a hand stands by itself */
  [`5.${R}Bolt`]: { item: 5, side: 1, mode: 'pinch', at: [.0461, .0695, .0027], f: [-.45, .5, -.72], p: [-.5, .45, .7], on: 'slide', thick: .0208 },
};
