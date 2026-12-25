// Hands on the flare.
import { R, L, type Seats } from './kind.ts';
export const flare: Seats = {
  [`2.${R}Primary`]: { item: 2, side: 1, mode: 'wrap', at: [.018, -.041, .014], f: [-.42, -.16, -.9], p: [-.9, 0, -.43], trigger: true },
  [`2.${L}Support`]: { item: 2, side: -1, mode: 'wrap', at: [-.045, -.058, .004], f: [.3, -.1, -.95], p: [.95, 0, .3], over: `2.${R}Primary` },
  [`2.${L}Mag`]: { item: 2, side: -1, mode: 'pinch', at: [0, .078, -.062], f: [.86, -.16, -.5], p: [.12, -.96, .2], on: 'round', alone: true, thick: .031 },
};
