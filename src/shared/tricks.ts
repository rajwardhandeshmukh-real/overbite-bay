// Kill bonuses as a set of bits, a list in the order they are read out, and a number to multiply the price by.
import { STYLE, STYLES } from './content.ts';
/** Smallest first, so that the count climbs, and the combo last. */
export const sorted = (l: readonly number[]): number[] => [...new Set(l)].filter(i => STYLES[i]).sort((a, b) => Number(a === STYLE.combo) - Number(b === STYLE.combo) || STYLES[a]!.mul - STYLES[b]!.mul || a - b);
export const worth = (l: readonly number[]): number => [...new Set(l)].reduce((m, i) => m * (STYLES[i]?.mul ?? 1), 1);
export const toMask = (l: readonly number[]): number => l.reduce((m, i) => m | 1 << i, 0);
export const unmask = (m: number): number[] => sorted(STYLES.map((_, i) => i).filter(i => m >> i & 1));
/** Seconds between one badge and the next. The picture and the chimes both keep to it. */
export const beat = (n: number): number => Math.min(.1, 1.05 / Math.max(1, n));
/** The note, in semitones, of badge `i` out of `n`: always higher than the last one. */
export const note = (i: number, n: number): number => n <= 7 ? [0, 4, 7, 12, 16, 19, 24][i]! : n <= 14 ? [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31][i]! : i * 28 / (n - 1);
