// Hands on the machete.
import { R, L, type Seats } from './kind.ts';
export const machete: Seats = {
  /* a hammer grip, the handle a little across the palm, the little finger in the hook of the butt */
  [`1.${R}Primary`]: { item: 1, side: 1, mode: 'wrap', at: [.0118, .002, .008], f: [.05, -.76, -.65], p: [-1, -.06, 0] },
  /* the thumb across the edge, never along it, and two fingers behind the flat to hold it still */
  [`1.${L}Free`]: { item: 1, side: -1, mode: 'pinch', at: [0, -.017, -.33], f: [1, -.25, .3], p: [.25, .97, 0], thick: .006 },
};
