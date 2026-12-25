// Who does what, when: which hand is where, and how far every moving part has gone, while a gun is fired, filled again or looked over.
// The numbers of each weapon are in play/. This puts them on the clock of the reload itself, so a picture can never be ahead of or behind the bullets.
import type { BeatName, Going, Plan, Works } from '../../shared/reload.ts';
import { PLAY } from './play/all.ts';
import { atRest, go, ramp, type Clock, type Frame, type Go, type Move, type Now, type Rig, type Six } from './play/kind.ts';
export { atRest, go, NAMES, ramp, snap, type Case, type Frame, type Go, type Move, type Place, type Rig, type Six, type Stop } from './play/kind.ts';
/** Weapons go by the number the rules know them by: one less than the item. */
const of = (id: number) => PLAY[id + 1];
/** How far a magazine or shell comes out before it is clear. */
export const OUT = (id: number) => of(id)?.out ?? .1;
/** What a gun looks like when nothing is going on. */
export function resting(id: number, w: Works, rig = atRest()): { rig: Rig; gone: boolean; live: boolean } { const r = of(id)?.resting?.(w, rig); return { rig, gone: r?.gone ?? false, live: r?.live ?? w.ready }; }
/** Everything about a reload at one moment. */
export function filling(g: Going): Frame {
  const { id, t, plan, from } = g, B = plan.beats, first = B[0]!.t, last = B[B.length - 1]!.t, end = plan.end, R = resting(id, from), up = ramp(t, 0, Math.min(.24, first + .06)) * (1 - ramp(t, Math.max(last, end - .3), end));
  const f: Frame = { d: [0, 0, 0, 0, 0, 0], rig: R.rig, left: { a: 'support', b: 'support', u: 0 }, right: { a: 'grip', b: 'grip', u: 0 }, slip: 0, held: false, gone: R.gone, full: false, loose: false, port: false, live: R.live };
  const c: Clock = { t, end, first, last, from, up, dry: plan.kind === 'dry', when: e => B.find(b => b.ev === e)?.t, all: e => B.filter(b => b.ev === e).map(b => b.t), lean: (...d) => d.map(v => v * up) as Six, L: [[-9, 0, 'support']], R: [[-9, 0, 'grip']] };
  of(id)?.filling?.(g, f, c); const by = (a: readonly [number, ...unknown[]], b: readonly [number, ...unknown[]]) => a[0] - b[0]; f.left = go(c.L.sort(by), t); f.right = go(c.R.sort(by), t); return f;
}
/** What moves by itself after a shot: `t` seconds since, `left` what is still in it. */
export function firing(id: number, t: number, left: Works, rig: Rig): void { if (t < 2) of(id)?.firing?.(t, left, rig); }
/** The right hand leaves the grip to work the bolt between two shots. */
export const cycling = (id: number, n: Now): Go | null => of(id)?.right?.(n) ?? null;
/** The small steps between the big ones. */
export const moves = (id: number, P: Plan): { ev: Move; t: number }[] => of(id)?.moves?.(P) ?? [];
/** Seconds after a shot at which the action is worked. */
export const CYCLE = (id: number): readonly { ev: Move; t: number }[] => of(id)?.cycle ?? [];
export type Step = BeatName | Move;
