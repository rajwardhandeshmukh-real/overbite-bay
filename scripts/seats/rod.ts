// Hands on the rod.
import { R, L, KNOB, type Seats } from './kind.ts';
export const rod: Seats = {
  [`0.${R}Primary`]: { item: 0, rod: 1, side: 1, mode: 'wrap', at: [.018, -.001, .078], f: [.06, -.5, -.86], p: [-1, -.1, 0] },
  [`0.${L}Crank`]: { item: 0, rod: 1, side: -1, mode: 'pinch', at: KNOB, f: [.72, -.12, -.68], p: [.12, -1, .1], on: 'handle', alone: true, thick: .018 },
  [`0.${L}Line`]: { item: 0, rod: 1, side: -1, mode: 'pinch', at: [0, -.052, -.2], f: [.3, .88, -.36], p: [.92, -.3, .1], on: 'line', thick: .002 },
  [`stick.${R}Primary`]: { item: 0, rod: 0, side: 1, mode: 'wrap', at: [.022, -.001, .072], f: [.06, -.5, -.86], p: [-1, -.1, 0] },
};
