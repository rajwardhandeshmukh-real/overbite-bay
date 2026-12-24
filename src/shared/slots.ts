// The Lucky Molar's rules. The host draws all three pictures the moment the lever is pulled; everything after that is theatre.
import type { Rng } from './math.ts';

export const SPIN_COST = [20, 100, 400] as const;
/** Fish, bone, tooth, star, gold: how often each comes up, out of 100. */
export const ODDS = [34, 27, 19, 12, 8] as const;
/** Times the stake for three of a kind and for two. */
export const PAYS = { three: [4, 7, 14, 32, 90], two: [0, 1, 1, 2, 3] } as const;
export const payout = (r: readonly number[]): number => { const [x, y, z] = r as [number, number, number]; return x === y && y === z ? PAYS.three[x]! : x === y || y === z || x === z ? PAYS.two[x === y ? x : z]! : 0; };
/** Returns about 90% over time, and never looks at how you have been doing. */
export function spinResult(r: Rng): { reels: number[]; pay: number } { const reels = [0, 1, 2].map(() => r.weighted([...ODDS])); return { reels, pay: payout(reels) }; }
/** The first two match, so the last one is worth watching. */
export const tense = (r: readonly number[]) => r[0] === r[1];
/** Seconds after the pull at which each reel stops. Pictures, sound and money all go by this. */
export const stops = (r: readonly number[]): [number, number, number] => [1.05, 1.6, tense(r) ? 3.3 : 2.15];
export const spinEnd = (r: readonly number[]) => stops(r)[2] + .3;
/** 0 nothing, 1 a pair, 2 three of a kind, 3 three of something rare. */
export const tier = (pay: number) => pay >= 14 ? 3 : pay >= 4 ? 2 : pay > 0 ? 1 : 0;
/** What the multiplier counts through on its way up after three alike, and the seconds between two of them. */
export const RUNG = .17, rungs = (pay: number): number[] => pay < 4 ? [] : [...[2, 3, 5, 8, 14, 32].filter(v => v < pay).slice(-4), pay];
export const packReels = (r: readonly number[]) => r[0]! * 25 + r[1]! * 5 + r[2]!; export const readReels = (n: number): [number, number, number] => { n = Math.min(124, Math.max(0, Math.floor(n) || 0)); return [Math.floor(n / 25), Math.floor(n / 5) % 5, n % 5]; };
