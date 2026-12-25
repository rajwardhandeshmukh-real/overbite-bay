// Hands on the machete.
import { R, L, type Seats } from './kind.ts';
export const machete: Seats = {
  [`1.${R}Primary`]: { item: 1, side: 1, mode: 'wrap', at: [0, .019, .002], f: [0, -.3, -.95], p: [0, -.95, .3] },
  [`1.${L}Support`]: { item: 1, side: -1, mode: 'flat', at: [-.17, -.4, .0], f: [.6, 0, -.8], p: [0, 1, 0] },
};
