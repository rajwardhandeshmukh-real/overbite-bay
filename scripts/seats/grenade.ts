// Hands on the grenade.
import { L, R, type P3, type Seats } from './kind.ts';
const at: P3 = [.0274, -.014, -.01], f: P3 = [-.342, .35, -.94], p: P3 = [-.94, 0, .342], ring: P3 = [-.0283, .0535, .0049];
export const grenade: Seats = {
  /* the palm round the iron from the right, the ball of the thumb on the lever: as long as it lies there nothing happens */
  [`6.${R}Primary`]: { item: 6, side: 1, mode: 'wrap', at, f, p },
  /* the same hand, open: it has just let go, or is about to catch */
  [`6.${R}Free`]: { item: 6, side: 1, mode: 'open', at, f, p },
  /* and what flicks the ring when nobody is watching */
  [`6.${L}Free`]: { item: 6, side: -1, mode: 'pinch', at: [-.0405, .0475, .005], f: [.8, .2, -.7], p: [.3, -.8, .5], over: `6.${R}Primary`, thick: .003 },
  /* the left forefinger through the ring, palm down */
  [`6.${L}Pin`]: { item: 6, side: -1, mode: 'hook', at: ring, f: [.8, .2, -.7], p: [.3, -.8, .5], on: 'pin', over: `6.${R}Primary`, through: [.47, -.88, 0] },
};
