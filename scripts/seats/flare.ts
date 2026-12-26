// Hands on the flare pistol.
import { R, L, type Seats } from './kind.ts';
export const flare: Seats = {
  [`2.${R}Primary`]: { item: 2, side: 1, mode: 'wrap', at: [.0130, -.036, .018], f: [.45, -.24, -.86], p: [-.88, 0, -.46], trigger: true, thumb: [-.0125, .0480, -.0020] },
  /* the thumb goes from the side of the frame to the spur of the hammer, and the hand no further than it must: first where the hammer is cocked, and from there back to where it lies */
  [`2.${R}Hammer`]: { item: 2, side: 1, mode: 'wrap', at: [.0130, -.036, .018], f: [.45, -.24, -.86], p: [-.88, 0, -.46], thumb: [0, .0492, .0285], after: `2.${R}Primary` },
  [`2.${R}Bolt`]: { item: 2, side: 1, mode: 'wrap', at: [.0130, -.036, .018], f: [.45, -.24, -.86], p: [-.88, 0, -.46], thumb: [0, .0492, .0285], after: `2.${R}Hammer`, turn: ['hammer', -.76] },
  [`2.${L}Support`]: { item: 2, side: -1, mode: 'wrap', at: [-.045, -.058, .004], f: [.3, -.1, -.95], p: [.95, 0, .3], over: `2.${R}Primary` },
  /* a fresh cartridge is held by its brass, just in front of the rim, between the thumb and two fingers; the last bit is pushed home with the end of the thumb */
  [`2.${L}Mag`]: { item: 2, side: -1, mode: 'pinch', at: [0, .073, -.060], f: [.36, .70, -.62], p: [.93, -.10, .40], on: 'round', alone: true, thick: .0265 },
  [`2.${L}Port`]: { item: 2, side: -1, mode: 'open', at: [0, .073, -.050], f: [.36, .60, -.72], p: [.93, -.10, .40], on: 'round', alone: true, thumb: [0, .073, -.0500] },
};
