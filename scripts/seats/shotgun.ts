// Hands on the shotgun.
import { R, L, type Seats } from './kind.ts';
export const shotgun: Seats = {
  /* from behind: the web right under the stock, where the handle grows out of it, and the thumb round the left side until it meets the middle finger */
  [`4.${R}Primary`]: { item: 4, side: 1, mode: 'wrap', at: [.0160, -.044, .034], f: [.22, .08, -1], p: [-1, 0, -.22], trigger: true, thumb: [-.0170, -.020, .012], back: .018 },
  /* the pump lies across the palm, thumb up one side and fingers up the other */ [`4.${L}Support`]: { item: 4, side: -1, mode: 'wrap', at: [-.0071, .027, -.318], f: [.72, -.24, -.65], p: [.35, .94, .04], on: 'pump' },
  /* a shell at the gate: the hand comes from below, fingers across the shell, the thumb behind on the brass, the nose free */ [`4.${L}Mag`]: { item: 4, side: -1, mode: 'pinch', at: [0, .049, -.177], f: [-1, .05, -.1], p: [0, 1, .05], on: 'round', alone: true, thick: .026 },
  /* the same shell from above, on its way into the port */ [`4.${L}Port`]: { item: 4, side: -1, mode: 'pinch', at: [-.002, .077, -.13], f: [.25, -.85, -.5], p: [-.95, -.28, 0], on: 'shell', alone: true, thick: .026 },
};
