import { L, R, type Seats } from './kind.ts';
type T = [number, number, number]; const o: Seats = {};
for (const deg of [-15, 5, 25, 45]) for (const y of [-.010, .002]) { const a = deg * Math.PI / 180, r = .0292, p: T = [-Math.cos(a), 0, Math.sin(a)], f0: T = [-Math.sin(a), 0, -Math.cos(a)]; for (const up of [.0, .22]) o[`6.${R}Free_${deg}_${y * 1000}_${up}`] = { item: 6, side: 1, mode: 'wrap', at: [Math.cos(a) * r, y, -Math.sin(a) * r], f: [f0[0], up, f0[2]], p }; }
const wire: T = [-.0370, .0486, -.0080], mid: T = [-.030, .0525, -.006];
const F: [string, T, T][] = [['a', [1, -.2, -.1], [0, -1, .1]], ['b', [.8, -.5, -.4], [-.3, -.85, .3]], ['c', [.7, .1, -.7], [.2, -1, 0]], ['d', [.8, .3, -.4], [.35, -.9, .1]], ['e', [.5, -.1, -.85], [.85, -.3, .4]], ['g', [.6, .6, -.4], [.7, -.7, 0]]];
for (const [n, f, p] of F) for (const [m, at] of [['w', wire], ['m', mid]] as const) o[`6.${L}Free_${n}${m}`] = { item: 6, side: -1, mode: 'pinch', at, f, p, on: 'pin', thick: .0017 };
export const vars = o;
