// Order tickets: who wants what, how long they wait, and which ticket a dish fills.
import { CUSTOMERS, DT, MYSTERY, SPECIES, SP, TICK, UP } from './content.ts';
import { menuPrice, LONG_THROW, type Dish } from './economy.ts';
import type { Rng } from './math.ts';
import type { OrderInfo } from '../net/protocol.ts';

export const AIRMAIL_DIST = LONG_THROW + 1;
export interface Offer { kind: number; stake: number; sp: number; end: number }
export type Served = { order: OrderInfo; done: boolean } | null;

export class OrderBook {
  orders: OrderInfo[] = []; offer: Offer | null = null; missed = 0;
  nextId = 1; nextAt = 0; offerAt = 0; offersLeft = 2;
  rng: Rng; region: number; ups: readonly boolean[]; players: number; shift: number;
  constructor(rng: Rng, region: number, ups: readonly boolean[], players: number, shift: number) {
    this.rng = rng; this.region = region; this.ups = ups; this.players = Math.max(1, players); this.shift = shift;
  }
  start(tick: number) { this.nextAt = tick + 2 * TICK; this.offerAt = tick + this.rng.range(70, 110) * TICK; }
  get max() { return Math.min(5, 2 + this.players + (this.ups[UP.neon] ? 1 : 0)); }
  waitSeconds(sp: number) { return (100 + (SPECIES[sp]!.big ? 45 : 0) + SPECIES[sp]!.tough * .4) * (this.ups[UP.stools] ? 1.35 : 1) * Math.max(.75, 1 - (this.shift - 1) * .025); }
  pickSpecies(): number {
    const open = new Set(this.orders.map(o => o.sp));
    return this.rng.weighted(SPECIES.map((s, i) => s.weights[this.region as 0 | 1 | 2] * (open.has(i) ? .25 : 1) * (this.shift <= 1 && (s.big || s.tough > 40) ? .15 : 1)));
  }
  freeSeat(): number { const s = [0, 1, 2, 3, 4].filter(i => !this.orders.some(o => o.seat === i)); return s.length ? this.rng.pick(s) : -1; }
  add(tick: number, sp: number, mystery = -1, pay = menuPrice(sp, this.region), seconds = this.waitSeconds(sp)): OrderInfo | null {
    const seat = this.freeSeat(); if (seat < 0) return null;
    const total = Math.round(seconds * TICK), o: OrderInfo = { id: this.nextId++, sp, seat, who: this.rng.int(CUSTOMERS.length), pay, end: tick + total, total, prog: 0, mystery };
    this.orders.push(o); return o;
  }
  /** Returns what changed this tick. */
  update(tick: number, coins: number): { added: OrderInfo[]; expired: OrderInfo[]; offered: boolean } {
    const added: OrderInfo[] = [], expired: OrderInfo[] = []; let offered = false;
    this.orders = this.orders.filter(o => { if (tick < o.end) return true; expired.push(o); if (o.mystery < 0) this.missed++; return false; });
    if (tick >= this.nextAt) {
      if (this.orders.filter(o => o.mystery < 0).length < this.max && this.freeSeat() >= 0) { const o = this.add(tick, this.pickSpecies()); if (o) added.push(o); }
      this.nextAt = tick + this.rng.range(20, 28) / (1 + (this.players - 1) * .45) * TICK;
    }
    if (this.offer && tick >= this.offer.end) this.offer = null;
    if (!this.offer && this.offersLeft > 0 && tick >= this.offerAt) {
      const stake = Math.min(80, Math.max(20, Math.round(coins * .15 / 10) * 10));
      if (coins >= stake) {
        // Only ordinary-sized fish, so one appliance can always win the bet.
        let sp = this.pickSpecies(); for (let i = 0; i < 20 && (SPECIES[sp]!.big || sp === SP.cod); i++) sp = this.pickSpecies();
        this.offer = { kind: this.rng.int(MYSTERY.length), stake, sp, end: tick + 45 * TICK }; offered = true;
      }
      this.offersLeft--; this.offerAt = tick + this.rng.range(130, 170) * TICK;
    }
    return { added, expired, offered };
  }
  /** Accept the mystery order. Returns the stake to take from the till, or 0 if it cannot be accepted. */
  accept(tick: number, coins: number): number {
    const f = this.offer; if (!f || coins < f.stake) return 0;
    if (!this.add(tick, f.sp, f.kind, f.stake * 2, MYSTERY[f.kind]!.time)) return 0;
    this.offer = null; return f.stake;
  }
  meets(kind: number, d: Dish): boolean { return kind === 0 ? true : kind === 1 ? d.dist >= AIRMAIL_DIST : d.dist > 0 && d.bounces >= 1; }
  /** Finds the best ticket for a dish: risky ones first, then whoever has waited longest. */
  serve(d: Dish): Served {
    const fits = this.orders.filter(o => o.sp === d.sp && (o.mystery < 0 || (!d.mini && this.meets(o.mystery, d))));
    if (!fits.length) return null;
    fits.sort((a, b) => (b.mystery >= 0 ? 1 : 0) - (a.mystery >= 0 ? 1 : 0) || b.prog - a.prog || a.end - b.end);
    const o = fits[0]!; o.prog = d.mini ? Math.min(3, o.prog + 1) : 3;
    const done = o.prog >= 3; if (done) this.orders = this.orders.filter(x => x !== o);
    return { order: o, done };
  }
  patience(o: OrderInfo, tick: number) { return Math.max(0, Math.min(1, (o.end - tick) / o.total)); }
}
export const secondsLeft = (end: number, tick: number) => Math.max(0, (end - tick) * DT);
