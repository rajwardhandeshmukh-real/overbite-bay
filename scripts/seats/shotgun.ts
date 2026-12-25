// Hands on the shotgun.
import { R, L, type Seats } from './kind.ts';
export const shotgun: Seats = {
  [`4.${R}Primary`]: { item: 4, side: 1, mode: 'wrap', at: [.0185, -.053, .016], f: [-.42, -.16, -.9], p: [-.9, 0, -.43], trigger: true },
  [`4.${L}Support`]: { item: 4, side: -1, mode: 'wrap', at: [0, -.071, -.27], f: [.84, .02, -.54], p: [0, 1, 0], on: 'pump' },
  [`4.${L}Mag`]: { item: 4, side: -1, mode: 'pinch', at: [-.029, .0452, -.092], f: [.86, -.1, -.5], p: [.12, -.96, .2], on: 'round', alone: true, thick: .022 },
};
