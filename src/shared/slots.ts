// The Lucky Molar's rules. The host draws all three pictures the moment the lever is pulled; everything after that is theatre.
import type { Rng } from './math.ts';

export const SPIN_COST = [20, 100, 400] as const;
/** From the commonest to the rarest. */
export const SYMBOLS = ['skull', 'dynamite', 'seven', 'diamond', 'crown', 'anchovy', 'skin'] as const;
export const SKIN = 6;
/** How often each comes up, out of 100. */
export const ODDS = [26, 22, 18, 13, 10, 7, 4] as const;
/** Times the stake for three of a kind and for two. */
export const PAYS = { three: [6, 10, 21, 30, 50, 100, 250], two: [0, 1, 1, 2, 2, 3, 5] } as const;
/** The strip of paper round each reel, in the order the pictures go by, and where on it each of them is. Beside every dear one is a cheap one, as on any real machine. That changes what a miss looks like and nothing else: which picture stops is drawn first, by the odds above, and they are printed on the front. */
export const STRIP = [6, 0, 5, 1, 4, 2, 3] as const; const L = STRIP.length;
export const PLACE = SYMBOLS.map((_, i) => STRIP.indexOf(i as 0));
export const payout = (r: readonly number[]): number => { const [x, y, z] = r as [number, number, number]; return x === y && y === z ? PAYS.three[x]! : x === y || y === z || x === z ? PAYS.two[x === y ? x : z]! : 0; };
/** Returns about 90% over time, and never looks at how you have been doing. */
export function spinResult(r: Rng): { reels: number[]; pay: number } { const reels = [0, 1, 2].map(() => r.weighted([...ODDS])); return { reels, pay: payout(reels) }; }
/** The odds of three alike. */
export const chance = (s: number) => (ODDS[s]! / 100) ** 3;
/** From here up a picture is worth holding your breath for. */
export const HIGH = 1;
/** The first two match and are worth something, so the last one is worth watching. */
export const tense = (r: readonly number[]) => r[0] === r[1] && r[0]! >= HIGH;
/** The one you wanted went by one notch ago. */
export const missed = (r: readonly number[]) => tense(r) && PLACE[r[2]!] === (PLACE[r[0]!]! + 1) % L;
/** Seconds from the pull until the lever is down and lets the reels go. */
export const TRIP = .3;
/** Seconds after the pull at which each reel stops. Pictures, sound and money all go by this. */
export const stops = (r: readonly number[]): [number, number, number] => [TRIP + .8, TRIP + 1.5, TRIP + (tense(r) ? 3.2 : 2.1)];
export const spinEnd = (r: readonly number[]) => stops(r)[2] + (payout(r) ? .3 : .06);
/** 0 nothing, 1 a pair, 2 three of a kind, 3 three of something rare. */
export const tier = (pay: number) => pay >= 21 ? 3 : pay >= 6 ? 2 : pay > 0 ? 1 : 0;
/** What the multiplier counts through on its way up after three alike, and the seconds between two of them. */
export const RUNG = .17, rungs = (pay: number): number[] => tier(pay) < 2 ? [] : [...[2, 3, 5, 8, 14, 32, 64, 128].filter(v => v < pay).slice(-4), pay];
export const packReels = (r: readonly number[]) => (r[0]! * L + r[1]!) * L + r[2]!; export const readReels = (n: number): [number, number, number] => { n = Math.min(L ** 3 - 1, Math.max(0, Math.floor(n) || 0)); return [Math.floor(n / L / L), Math.floor(n / L) % L, n % L]; };
