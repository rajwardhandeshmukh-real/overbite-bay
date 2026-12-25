// Hands on the flare pistol.
import { R, L, type Seats } from './kind.ts';
export const flare: Seats = {
  [`2.${R}Primary`]: { item: 2, side: 1, mode: 'wrap', at: [.0130, -.036, .018], f: [.45, -.24, -.86], p: [-.88, 0, -.46], trigger: true, thumb: [-.0125, .0400, -.0010] },
  /* the hand goes up a little and the thumb takes the spur of the hammer, first where it lies and then where it is cocked */
  [`2.${R}Bolt`]: { item: 2, side: 1, mode: 'wrap', at: [.0085, -.024, .022], f: [.55, -.50, -.70], p: [-.83, 0, -.56], thumb: [0, .0720, .0010], turn: ['hammer', -.76] },
  [`2.${R}Hammer`]: { item: 2, side: 1, mode: 'wrap', at: [.0100, -.034, .021], f: [.50, -.28, -.82], p: [-.85, 0, -.52], thumb: [0, .0523, .0203] },
  [`2.${L}Support`]: { item: 2, side: -1, mode: 'wrap', at: [-.045, -.058, .004], f: [.3, -.1, -.95], p: [.95, 0, .3], over: `2.${R}Primary` },
  [`2.${L}Mag`]: { item: 2, side: -1, mode: 'pinch', at: [0, .073, -.054], f: [.64, .62, -.45], p: [-.3, .72, .62], on: 'round', alone: true, thick: .027 },
  [`2.${L}MagB`]: { item: 2, side: -1, mode: 'pinch', at: [0, .073, -.054], f: [.75, .5, -.43], p: [-.5, .86, .1], on: 'round', alone: true, thick: .027 },
  [`2.${L}MagC`]: { item: 2, side: -1, mode: 'pinch', at: [0, .073, -.054], f: [.64, .62, -.45], p: [.43, -.77, -.45], on: 'round', alone: true, thick: .027 },
  [`2.${L}MagD`]: { item: 2, side: -1, mode: 'pinch', at: [0, .073, -.054], f: [.55, .75, -.35], p: [.75, -.62, -.22], on: 'round', alone: true, thick: .027 },
  [`2.${L}Port`]: { item: 2, side: -1, mode: 'open', at: [0, .073, -.050], f: [.85, .53, 0], p: [-.53, .85, 0], on: 'round', alone: true, thumb: [0, .073, -.0500] },
};
