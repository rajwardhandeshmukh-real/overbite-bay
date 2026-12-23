// The shape of a night at the diner: shifts, orders, giants, rent, shopping, votes and the tutorial.
import { BOSS, FS, FX, REGIONS, SHIFT_SECONDS, SPECIES, TICK } from '../shared/content.ts';
import { buy, dishPay, giantFor, rentFor, rentIn, settleRent, styleOf, type BuyKind, type Dish } from '../shared/economy.ts';
import { OrderBook } from '../shared/orders.ts';
import { cleanRun, newRun, type RunSave } from '../shared/save.ts';
import { Rng } from '../shared/math.ts';
import { POT, SEATS } from '../shared/level.ts';
import type { Meta, Phase, Results } from '../net/protocol.ts';
import { BossFight } from './bosses.ts';
import type { Player, World } from './world.ts';

export const TUTORIAL_STEPS = 6;
export const GIANT_SECONDS = 330;
export class Director {
  w: World; run: RunSave; phase: Phase = 'lobby'; end = 0; book: OrderBook; rng: Rng; step = 0; results: Results | null = null; dirty = true; locked = false;
  votes = new Map<number, number>(); readySet = new Set<number>(); tally = { earned: 0, served: 0, style: 0, tips: 0, best: '', bestPay: 0 }; startAt = 0; shiftSeconds = SHIFT_SECONDS; readyAt = 0;
  onSave: (r: RunSave | null) => void = () => {}; onCatch: (sp: number, g: boolean, served: boolean, by: number) => void = () => {}; onWin: () => void = () => {}; onTutorial: () => void = () => {};
  constructor(w: World, run: RunSave | null, seed: number) {
    this.w = w; this.run = cleanRun(run) ?? newRun(); this.rng = new Rng(seed ^ 0x5bd1); this.book = new OrderBook(this.rng, 0, this.run.ups, 1, 1);
    w.onServe = (d, by, e) => this.serve(d, by, e.x, e.z); w.onCaught = (sp, g, by) => { this.onCatch(sp, g, false, by); if (this.phase === 'tutorial' && this.step === 2) this.advance(); }; w.onSteal = n => { const k = n > 0 ? Math.min(n, this.run.coins) : n; this.run.coins -= k; this.dirty = true; return Math.abs(k); };
    w.onUse = (id, p) => { if (id === 'mystery') this.acceptOffer(p); };
    w.setLevel(this.run.region, this.run.ups, false);
  }
  get shift() { return this.run.shift; }
  get crew() { return Math.max(1, this.w.active.length); }

  // ---- commands (already validated and permission-checked by the host)
  newGame() { if (this.phase !== 'lobby' && this.phase !== 'over' && this.phase !== 'victory') return; this.run = newRun(); this.phase = 'lobby'; this.gearCheck(); this.w.setLevel(0, this.run.ups, false); this.save(); this.dirty = true; }
  startTutorial() { if (this.phase !== 'lobby') return; this.phase = 'tutorial'; this.step = 0; this.w.tutorialFish = true; this.w.setLevel(0, this.run.ups, false); this.w.hazards = false; this.dirty = true; }
  endTutorial() { if (this.phase !== 'tutorial') return; this.phase = 'lobby'; this.w.tutorialFish = false; this.w.setLevel(this.run.region, this.run.ups, false); this.dirty = true; }
  startShift() {
    if (this.phase !== 'lobby' && this.phase !== 'results') return;
    if (this.phase === 'results' || this.votes.size) this.run.region = this.countVotes();
    this.run.shift++; this.run.crewMax = Math.max(this.shift % 3 === 1 ? 1 : this.run.crewMax, this.crew); this.phase = 'shift'; this.end = this.w.tick + this.shiftSeconds * TICK; this.startAt = this.w.tick; this.results = null; this.votes.clear(); this.readySet.clear(); this.readyAt = 0; this.tally = { earned: 0, served: 0, style: 0, tips: 0, best: '', bestPay: 0 };
    this.w.boss = null; this.w.setLevel(this.run.region, this.run.ups, false); this.w.hazards = true; this.w.gildBonus = 1;
    this.book = new OrderBook(this.rng, this.run.region, this.run.ups, this.crew, this.run.shift); this.book.start(this.w.tick); this.w.fx(FX.ding, 0, 2, -8, 1); this.dirty = true;
  }
  countVotes(): number { const n = REGIONS.map(() => 0); for (const [id, v] of this.votes) if (this.w.players.some(p => p.id === id && p.online)) n[v]!++; const top = Math.max(...n); if (!top) return this.run.region; return this.rng.pick(n.map((c, i) => c === top ? i : -1).filter(i => i >= 0)); }
  vote(id: number, region: number) { if (this.phase !== 'results' && this.phase !== 'lobby') return; this.votes.set(id, region); this.dirty = true; }
  ready(id: number, on: boolean) { if (this.phase !== 'results') return; if (on) this.readySet.add(id); else this.readySet.delete(id); this.dirty = true; }
  buy(kind: BuyKind, id: number): boolean { if (this.phase !== 'results' && this.phase !== 'lobby') return false; const ok = buy(this.run, kind, id); if (ok) { this.w.fx(FX.coins, 0, 2, -8, -1); if (kind === 'up' && this.phase === 'lobby') this.w.setLevel(this.run.region, this.run.ups, false); this.save(); } this.dirty = true; return ok; }
  equip(p: Player, rod: number, tools: readonly number[]) {
    if (this.run.rods[rod] && p.fishing.st === FS.none) p.rod = rod; const t = tools.map(i => i >= 0 && this.run.tools[i] ? i : -1); p.tools = t.map((v, i) => v >= 0 && t.indexOf(v) !== i ? -1 : v); this.dirty = true;
  }
  gearCheck() { for (const p of this.w.players) this.equip(p, p.rod, p.tools); }
  save() { this.onSave({ ...this.run, ups: [...this.run.ups], tools: [...this.run.tools], rods: [...this.run.rods] }); }

  acceptOffer(p: Player) {
    if (this.phase !== 'shift') return; const stake = this.book.accept(this.w.tick, this.run.coins); if (!stake) return;
    this.run.coins -= stake; this.w.fx(FX.mystery, p.mv.x, p.mv.y + 1.5, p.mv.z, 1, stake); this.dirty = true;
  }
  serve(d: Dish, by: number, x: number, z: number) {
    const w = this.w, P = w.players.find(p => p.id === by), st = styleOf(d); this.onCatch(d.sp, d.gilded, true, Math.max(0, by));
    if (this.phase === 'tutorial') { w.fx(FX.served, POT.x, 1.6, POT.z, 22, 2); w.fx(FX.serve, SEATS[2]!.x, 1.4, SEATS[2]!.z, d.sp, 2); if (this.step === 4) this.advance(); return; }
    if (this.phase !== 'shift') { w.fx(FX.serve, SEATS[2]!.x, 1.4, SEATS[2]!.z, d.sp, 2); w.fx(FX.ding, x, 1.5, z, 0); return; }
    const r = this.book.serve(d), pay = dishPay(d, this.run.region, this.run.ups, !!r, r ? this.book.patience(r.order, w.tick) : 0), seat = r ? r.order.seat : 2; let total = pay.total;
    if (r && r.order.mystery >= 0) { total = r.order.pay + pay.style; w.fx(FX.mystery, SEATS[seat]!.x, 2, SEATS[seat]!.z, 2, r.order.pay); }
    this.run.coins += total; this.tally.earned += total; this.tally.tips += r ? pay.tip : 0; this.tally.style += pay.style; if (total > this.tally.bestPay) { this.tally.bestPay = total; this.tally.best = `${d.gilded ? 'Gilded ' : ''}${SPECIES[d.sp]!.name}`; }
    if (r?.done) this.tally.served++; if (P) { P.stats.served++; P.stats.style += st.points; }
    w.fx(FX.serve, SEATS[seat]!.x, 1.4, SEATS[seat]!.z, d.sp, seat); w.fx(r ? FX.served : FX.wrong, POT.x, 1.6, POT.z, total, seat); if (st.points) w.fx(FX.style, POT.x, 2, POT.z, st.bits, st.points); this.dirty = true;
  }

  // ---- the clock
  tick() {
    const w = this.w; if (this.phase === 'tutorial') return this.tutorial();
    if (this.phase === 'shift') {
      const c = this.book.update(w.tick, this.run.coins); if (c.added.length || c.expired.length || c.offered) this.dirty = true;
      for (const o of c.added) w.fx(FX.orderNew, SEATS[o.seat]!.x, 2, SEATS[o.seat]!.z, o.sp, o.seat); for (const o of c.expired) w.fx(o.mystery >= 0 ? FX.mystery : FX.orderLate, SEATS[o.seat]!.x, 2, SEATS[o.seat]!.z, o.mystery >= 0 ? 3 : o.sp, o.seat); if (c.offered) w.fx(FX.mystery, -6.6, 2, -5.4, 0, 0);
      w.wanted = [...new Set(this.book.orders.map(o => o.sp).concat(this.book.offer ? [this.book.offer.sp] : []))];
      if (w.tick >= this.end) this.closeShift();
    } else if (this.phase === 'giant') {
      const b = w.boss; if (!b || b.done) this.settle(b ? b.kind : -1); else if (w.tick >= this.end && b.hp > 0 && b.kind !== BOSS.barge) { this.run.coins -= Math.round(this.run.coins * .2); w.boss = null; this.settle(-1); }
    } else if (this.phase === 'results') {
      const a = w.active; const all = a.length > 0 && a.every(p => this.readySet.has(p.id)); if (all && !this.readyAt) this.readyAt = w.tick + 1.2 * TICK; if (!all) this.readyAt = 0; if (this.readyAt && w.tick >= this.readyAt) this.startShift();
    }
  }
  closeShift() {
    const w = this.w; w.hazards = false; w.wanted = []; this.book.orders = []; this.book.offer = null; const g = giantFor(this.run.shift); w.fx(FX.ding, 0, 2, -8, 2);
    if (g < 0) return this.settle(-1);
    this.phase = 'giant'; w.setLevel(this.run.region, this.run.ups, true); w.boss = new BossFight(g, this.crew); this.end = w.tick + GIANT_SECONDS * TICK; w.fx(FX.bossRoar, 0, 0, 13, g);
    w.boss.onBolts = () => { const n = Math.min(this.run.coins, 120); this.run.coins -= n; this.dirty = true; }; this.dirty = true;
  }
  settle(giant: number) {
    const w = this.w, r = this.run; w.boss = null; w.hazards = false; if (giant >= 0) { const prize = 120 + giant * 60 + (this.crew - 1) * 40; r.coins += prize; this.tally.earned += prize; }
    const due = rentIn(r.shift) === 1, rent = rentFor(r.shift, r.crewMax); let paid = false, strike = false, over = false;
    if (due) { const s = settleRent(r.coins, rent, r.strikes); r.coins = s.coins; paid = s.paid; strike = !s.paid; r.strikes = s.strikes; over = s.over; r.crewMax = this.crew; }
    const won = giant === BOSS.barge && !r.endless; if (won) { over = false; r.strikes = 0; r.endless = true; }
    this.results = { shift: r.shift, earned: this.tally.earned, served: this.tally.served, missed: this.book.missed, style: this.tally.style, tips: this.tally.tips, rent: due ? rent : 0, rentPaid: paid, giant, strike, best: this.tally.best.slice(0, 40) };
    this.phase = won ? 'victory' : over ? 'over' : 'results'; w.setLevel(r.region, r.ups, false); this.dirty = true; if (won) this.onWin(); if (over) { this.onSave(null); this.run = newRun(); this.gearCheck(); } else this.save();
  }
  /** Leave the ending or game-over screen. */
  proceed() { if (this.phase === 'victory') { this.phase = 'results'; this.dirty = true; } else if (this.phase === 'over') { this.phase = 'lobby'; this.results = null; this.w.setLevel(0, this.run.ups, false); this.dirty = true; } }

  // ---- tutorial: 0 walk to the edge, 1 cast, 2 reel it in, 3 stun it, 4 serve it, 5 done
  advance() { this.step++; this.w.fx(FX.ding, 0, 2, 0, 0); this.dirty = true; if (this.step === 5) { this.end = this.w.tick + 5 * TICK; this.onTutorial(); } }
  tutorial() {
    const w = this.w, a = w.active;
    if (this.step === 0 && a.some(p => p.mv.z > 6)) this.advance();
    else if (this.step === 1 && a.some(p => p.fishing.st >= FS.wait)) this.advance();
    else if (this.step === 3) { const f = w.ents.filter(e => e.fish); if (f.some(e => w.stunned(e))) this.advance(); else if (!f.length) { this.step = 1; this.dirty = true; } }
    else if (this.step === 4) { const f = w.ents.filter(e => e.fish); if (!f.length) { this.step = 1; this.dirty = true; } }
    else if (this.step === 5 && w.tick >= this.end) this.endTutorial();
  }
  meta(): Meta {
    const r = this.run, n = Math.max(1, r.shift), next = this.phase === 'results' || this.phase === 'lobby' ? r.shift + 1 : n;
    return {
      t: 'meta', phase: this.phase, shift: r.shift, region: r.region, arena: this.w.arena, coins: Math.floor(r.coins), rent: rentFor(next, Math.max(this.crew, r.crewMax)), rentIn: rentIn(next), strikes: r.strikes, end: this.end, step: Math.min(20, this.step),
      orders: this.book.orders.map(o => ({ ...o })), offer: this.book.offer ? { kind: this.book.offer.kind, stake: this.book.offer.stake, sp: this.book.offer.sp, end: Math.round(this.book.offer.end) } : null, ups: [...r.ups], tools: [...r.tools], rods: [...r.rods],
      players: this.w.players.map(p => ({ id: p.id, name: p.look.name, crew: p.look.crew, hat: p.look.hat, paint: p.look.paint, on: p.online, rod: p.rod, tools: [...p.tools], ready: this.readySet.has(p.id), vote: this.votes.get(p.id) ?? -1, ...p.stats })),
      results: this.results, endless: r.endless, locked: this.locked,
    };
  }
}
