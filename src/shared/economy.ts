// Prices, pay, style and rent. No physics, no drawing, fully unit tested.
import { FINAL_SHIFT, GILDED_MULT, REGIONS, RENT_EVERY, RODS, SPECIES, STYLE, TOOLS, UP, UPGRADES } from './content.ts';

export interface Dish { sp: number; gilded: boolean; mini: boolean; sauced: boolean; dist: number; bounces: number; airStun: boolean; passes: number }
export const LONG_THROW = 6;

export function styleOf(d: Dish): { points: number; bits: number } {
  let points = 0, bits = 0;
  if (d.dist >= LONG_THROW) { points += Math.min(45, Math.round((d.dist - LONG_THROW + 2) * 3)); bits |= STYLE.long; }
  if (d.dist > 0 && d.bounces > 0) { points += Math.min(3, d.bounces) * 8; bits |= STYLE.bounce; }
  if (d.airStun) { points += 15; bits |= STYLE.air; }
  if (d.passes > 0) { points += Math.min(3, d.passes) * 12; bits |= STYLE.pass; }
  if (d.sauced) { points += 6; bits |= STYLE.sauce; }
  if (d.gilded) bits |= STYLE.gilded;
  return { points: d.mini ? Math.ceil(points / 3) : points, bits };
}
/** Menu price of one full order, shown on the ticket. */
export const menuPrice = (sp: number, region: number) => Math.round(SPECIES[sp]!.value * REGIONS[region]!.pay);
/** Coins for a delivered dish. `ordered` is false when nobody asked for it. */
export function dishPay(d: Dish, region: number, ups: readonly boolean[], ordered: boolean, patience: number): { base: number; tip: number; style: number; total: number } {
  let base = SPECIES[d.sp]!.value * REGIONS[region]!.pay * (d.gilded ? GILDED_MULT : 1) * (ups[UP.burner] ? 1.2 : 1);
  if (d.mini) base /= 3;
  if (!ordered) base *= .4;
  const tip = ordered ? Math.round(base * .35 * Math.max(0, Math.min(1, patience)) * (ups[UP.neon] ? 1.5 : 1)) : 0;
  const style = styleOf(d).points; const b = Math.max(1, Math.round(base));
  return { base: b, tip, style, total: b + tip + style };
}
const CREW_FACTOR = [1, 1, 1.7, 2.3, 2.9];
/** Rent for the cycle that contains `shift` (1-based). */
export function rentFor(shift: number, players: number): number {
  const cycle = Math.ceil(Math.max(1, shift) / RENT_EVERY);
  const base = cycle === 1 ? 400 : cycle === 2 ? 850 : cycle === 3 ? 1300 : 1300 + (cycle - 3) * 400;
  return Math.round(base * CREW_FACTOR[Math.max(1, Math.min(4, players))]! / 10) * 10;
}
/** Shifts left before rent is taken, counting the current one. 1 means it is due tonight. */
export const rentIn = (shift: number) => RENT_EVERY - ((Math.max(1, shift) - 1) % RENT_EVERY);
export const giantFor = (shift: number): number => shift % RENT_EVERY !== 0 ? -1 : shift <= FINAL_SHIFT ? shift / RENT_EVERY - 1 : (shift / RENT_EVERY) % 2;

export interface Wallet { coins: number; ups: boolean[]; tools: boolean[]; rods: boolean[] }
export type BuyKind = 'tool' | 'rod' | 'up';
export function priceOf(kind: BuyKind, id: number): number | null {
  const list: readonly { price: number }[] = kind === 'tool' ? TOOLS : kind === 'rod' ? RODS : UPGRADES;
  return Number.isInteger(id) && id >= 0 && id < list.length ? list[id]!.price : null;
}
/** Buys if possible. Returns true and changes the wallet only on success. */
export function buy(w: Wallet, kind: BuyKind, id: number): boolean {
  const price = priceOf(kind, id); if (price === null) return false;
  const owned = kind === 'tool' ? w.tools : kind === 'rod' ? w.rods : w.ups;
  if (owned[id] || w.coins < price) return false;
  w.coins -= price; owned[id] = true; return true;
}
/** Takes the rent. Falling short once is a strike; the second time ends the run. */
export function settleRent(coins: number, rent: number, strikes: number): { coins: number; paid: boolean; strikes: number; over: boolean } {
  if (coins >= rent) return { coins: coins - rent, paid: true, strikes, over: false };
  return { coins: 0, paid: false, strikes: strikes + 1, over: strikes + 1 >= 2 };
}
