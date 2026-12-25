// Hands on the smg.
import { R, L, type Seats } from './kind.ts';
export const smg: Seats = {
  [`3.${R}Primary`]: { item: 3, side: 1, mode: 'wrap', at: [.018, -.04, .014], f: [-.42, -.14, -.9], p: [-.9, 0, -.43], trigger: true },
  [`3.${L}Support`]: { item: 3, side: -1, mode: 'wrap', at: [-.0135, -.066, -.172], f: [.14, .1, -.98], p: [.99, 0, .14] },
  [`3.${L}Mag`]: { item: 3, side: -1, mode: 'wrap', at: [-.0135, -.084, -.172], f: [.14, .12, -.98], p: [.99, 0, .14], on: 'mag' },
  [`3.${L}Rack`]: { item: 3, side: -1, mode: 'pinch', at: [-.0285, .1, -.206], f: [.5, .2, -.84], p: [.55, -.8, .1], on: 'slide', thick: .0125 },
  [`3.${L}Tap`]: { item: 3, side: -1, mode: 'open', at: [0, -.1345, -.172], f: [.62, .1, -.78], p: [0, 1, 0], on: 'mag' },
  [`3.${L}Slide`]: { item: 3, side: -1, mode: 'wrap', at: [0, .119, -.046], f: [.97, -.12, -.2], p: [-.1, -1, 0], on: 'slide' },
};
