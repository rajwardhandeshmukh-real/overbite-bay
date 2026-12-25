// Hands on the shotgun.
import { R, L, type Seats } from './kind.ts';
export const shotgun: Seats = {
  [`4.${R}Primary`]: { item: 4, side: 1, mode: 'wrap', at: [.0174, -.058, .03], f: [-.42, -.14, -.9], p: [-.9, 0, -.43], trigger: true },
  /* the pump lies across the palm, thumb up one side and fingers up the other */ [`4.${L}Support`]: { item: 4, side: -1, mode: 'wrap', at: [-.0071, .027, -.318], f: [.72, -.24, -.65], p: [.35, .94, .04], on: 'pump' },
  /* a shell at the gate: the hand comes from below, fingers across the shell, the thumb behind on the brass, the nose free */ [`4.${L}Mag`]: { item: 4, side: -1, mode: 'pinch', at: [0, .0445, -.18], f: [-.72, .05, -.69], p: [0, 1, .05], on: 'round', alone: true, thick: .02 },
  /* the same shell from above, on its way into the port */ [`4.${L}Port`]: { item: 4, side: -1, mode: 'pinch', at: [.003, .08, -.138], f: [.3, -.5, -.81], p: [-.62, -.72, .22], on: 'shell', alone: true, thick: .02 },
};
