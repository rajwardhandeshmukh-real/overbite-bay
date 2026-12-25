// What a footfall sounds like, in three layers: the thud of the foot coming down, the ground giving way under it, and what you carry rattling along.
import type { Tread } from './steps.ts';
/** Kinds of ground, in the order of their numbers: dry sand and gravel, damp grass, dock planks, stone with barnacles on it, ankle-deep sea, wet sand. */
export const SOLES = ['grit', 'grass', 'timber', 'stone', 'surf', 'wet'] as const;
/** Which of them is under a foot: `surf` from the ray down through the sole, and how wet that place is. */
export const sole = (surf: number, wet: number): number => { const s = Math.round(surf); return s === 0 ? wet > .5 ? 5 : 0 : s >= 1 && s <= 4 ? s : 0; };
/** From how fast a foot comes down, in metres a second, to how loud that is. Always the same for the same foot. */
export const strike = (hit: number): number => 1.3 * (1 - Math.exp(-((Math.max(0, hit) / 2) ** 1.2)));
/** One sound: how loud, how fast it plays, how far to the side, nothing above `cut`, seconds after the picture, and the pitch that is lifted a little. */
export interface Layer { n: string; g: number; r: number; pan: number; cut: number; t?: number; band?: number }
const BAND = [2300, 2900, 900, 2600, 1250, 780], GROUND = [.95, .82, .8, .78, .95, 1], LATE = .018, SHIFT = .06;
export function footfall(t: Tread, rnd: () => number): Layer[] {
  const pan = t.side * (t.part === 'stroke' ? .3 : .13); if (t.part === 'stroke') return [{ n: 'swim', g: t.loud, r: t.pitch, pan, cut: t.cut }];
  const s = sole(t.surf, t.wet), k = 'foot.' + SOLES[s], late = () => rnd() * LATE, band = (f: number) => f * (1 - SHIFT + 2 * SHIFT * rnd()); if (t.part === 'toe') return [{ n: k + '.toe', g: t.loud * GROUND[s]!, r: t.pitch, pan, cut: t.cut, band: band(BAND[s]! * 1.15) }];
  const out: Layer[] = [{ n: k + '.heel', g: t.loud, r: t.pitch, pan, cut: 20000 }, { n: k + '.grain', g: t.loud * GROUND[s]!, r: 2 - t.pitch, pan, cut: t.cut, t: late(), band: band(BAND[s]!) }, { n: 'foot.gear', g: .55 * t.rattle, r: 1, pan: pan * .5, cut: 20000, t: late(), band: band(4200) }];
  if (t.part === 'land') out.push({ n: 'foot.land', g: t.loud, r: t.pitch, pan: 0, cut: t.cut }); if (t.wet > .25 && s >= 1 && s <= 3) out.push({ n: 'foot.surf.toe', g: t.loud * t.wet * .4, r: t.pitch, pan, cut: t.cut * .7, t: late() }); return out;
}
/** Deals the takes of a sound like cards: every one is heard before any comes back, and the first of a new deal is never the last of the old one. */
export class Bag {
  private left = new Map<string, number[]>(); private last = new Map<string, number>(); private rnd: () => number;
  constructor(rnd: () => number = Math.random) { this.rnd = rnd; }
  next(name: string, n: number): number {
    if (n < 2) return 0; let l = this.left.get(name); if (!l?.length) { l = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [l[i], l[j]] = [l[j]!, l[i]!]; } if (l[n - 1] === this.last.get(name)) { [l[n - 1], l[0]] = [l[0]!, l[n - 1]!]; } this.left.set(name, l); }
    const k = l.pop()!; this.last.set(name, k); return k;
  }
}
