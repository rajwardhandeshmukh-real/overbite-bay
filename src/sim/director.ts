// The office: money, quests, shops, the slot machine, travel and giants.
import { ammoOffer, DENTURE_PAY, DENTURES, EF, EK, FX, GILD_PAY, ISLES, LURES, NPCS, QUESTS, RODS, SPECIES, STYLE, TICK, UPG_MAX, upgPrice, WEAPONS, type Goal, type Quest } from '../shared/content.ts';
import { Rng } from '../shared/math.ts';
import { onGrill } from '../shared/reach.ts';
import { bodyH } from '../shared/terrain.ts';
import { newRun, type RunSave } from '../shared/save.ts';
import type { Meta, Phase, Ware } from '../net/protocol.ts';
import { BossFight } from './bosses.ts';
import type { Ent, Player, World } from './world.ts';
import { packReels, spinEnd, SPIN_COST, spinResult } from '../shared/slots.ts';
import { fullOf } from '../shared/reload.ts';
/** After a job is paid, when there is another one on the same island. What to do comes first. */
const MORE = ['Talk to me again for the next job. There is always a next job.', 'Talk to me again when you have your breath back. There is more.', 'Talk to me again. The next one is worse, but it pays.'];

export const fishPrice = (sp: number, size: number, gilded: boolean, mult: number) => Math.max(1, Math.round(SPECIES[sp]!.pay * Math.pow(size, 1.6) * (gilded ? GILD_PAY : 1) * mult));

export class Director {
  w: World; run: RunSave; phase: Phase = 'play'; dirty = true; locked = false; rng: Rng; spin: { t: number; reels: number[]; pay: number; by: number; bet: number } | null = null; travelT = 0; travelTo = -1; saveT = 0; endT = 0; won = false;
  onSave: (r: RunSave) => void = () => {}; onCatch: (sp: number, g: boolean, by: number, size: number) => void = () => {}; onSay: (p: Player, npc: number, lines: string[], kind: number) => void = () => {}; onWin: () => void = () => {}; onProgress: (n: number, q: Quest) => void = () => {}; onTrick: (by: number, n: number) => void = () => {};
  constructor(w: World, run: RunSave | null, seed: number) {
    this.w = w; this.run = run ? structuredClone(run) : newRun(); this.rng = new Rng(seed ^ 0x5bd1e995); this.apply(); w.setLevel(this.run.isle);
    w.onKill = (e, p, st) => { this.goal('kill', 1, e.sub); if (st.includes(STYLE.air)) this.goal('air', 1); if (st.length) { this.goal('style', st.length); if (p) this.onTrick(p.id, st.length); } };
    w.onStyle = (by, n) => { this.goal('style', n); if (by >= 0) this.onTrick(by, n); };
    w.onCatch = (sp, g, by, size) => { this.goal('catch', 1, sp); this.dirty = true; this.onCatch(sp, g, by, size); }; w.onCook = () => this.goal('cook', 1); w.onSell = (e, by) => this.sell(e, by); w.onFeed = (e, p) => this.feed(e, p); w.onSteal = n => { if (n < 0) { this.pay(-n); return 0; } const k = Math.min(this.run.coins, Math.max(5, Math.min(400, Math.round(this.run.coins * .06)))); this.run.coins -= k; this.dirty = true; return k; }; w.onDown = () => { const k = Math.min(250, Math.round(this.run.coins * .05)); this.run.coins -= k; this.dirty = true; }; w.onUse = (s, p) => this.use(s, p);
  }
  private apply() { this.w.owned = [...this.run.weapons]; this.w.levels = [...this.run.levels]; }
  private pay(n: number) { this.run.coins += n; this.dirty = true; this.saveT = Math.min(this.saveT || 9, 2); }
  private sell(e: Ent, by: number, spot = 'scale') { const s = this.w.level.spots.find(o => o.id === spot)!, v = e.kind === EK.prop ? 400 : fishPrice(e.sub, e.size, (e.flags & EF.gilded) !== 0, e.mult); this.pay(v); this.run.earned += v; const p = this.w.players.find(q => q.id === by); if (p) { p.stats.earned += v; p.stats.best = Math.max(p.stats.best, v); } this.w.fx(FX.sell, s.x, s.y + 1.6, s.z, v, e.mult, by); this.goal('sell', 1); this.goal('earn', v); }

  // ------------------------------------------------------------ quests
  get quest() { return QUESTS[this.run.quest] ?? null; }
  private goal(g: Goal, n: number, sp?: number) {
    const R = this.run, fits = (o?: Quest | null) => !!o && o.goal === g && (o.sp === undefined || o.sp === sp) && o.isle === R.isle, q = this.quest;
    if (!q || R.step !== 1 || !fits(q)) { const k = R.quest + (R.step ? 1 : 0), o = QUESTS[k]; if (g !== 'boss' && fits(o)) { if (R.step === 0) R.count = Math.min(o!.n, R.count + n); else { if (R.early.q !== k) R.early = { q: k, n: 0 }; R.early.n += n; } this.dirty = true; this.saveT ||= 2; } return; }
    this.onProgress(Math.min(q.n, R.count + n), q); this.run.count = Math.min(q.n, this.run.count + n); this.dirty = true; this.saveT ||= 2; if (this.run.count >= q.n) { this.run.step = 2; const s = this.storyNpc(); this.w.fx(FX.questNew, s.x, s.y + 2, s.z, 1); this.saveT = 1; }
  }
  private storyNpc() { return this.w.level.npcs.find(n => NPCS[n.i]!.role === 'story')!; }
  private talk(i: number, p: Player) {
    const n = NPCS[i]!, q = this.quest, at = this.w.level.npcs.find(o => o.i === i)!; this.w.fx(FX.talk, at.x, at.y + bodyH(i) - .2, at.z, i, p.id);
    if (n.role === 'story' && q && q.isle === this.run.isle) {
      if (this.run.step === 0) { const had = this.run.count; this.run.step = 1; this.run.count = 0; this.dirty = true; this.saveT = 1; if (q.goal === 'buy' && this.run.weapons.some((o, k) => o && WEAPONS[k]!.price > 0)) this.goal('buy', 1); else if (had) this.goal(q.goal, had, q.sp); this.onSay(p, i, had && q.goal !== 'buy' ? [...q.ask, had >= q.n ? 'Oh. You have done it already. You let me do the whole speech. Talk to me again to get paid.' : `You have made a start, I see. That is ${had} of ${q.n} already.`] : q.ask, 1); this.w.fx(FX.questNew, at.x, at.y + 2, at.z, 0); return; }
      if (this.run.step === 2) { this.pay(q.pay); this.run.quest++; this.run.step = 0; this.run.count = this.run.early.q === this.run.quest ? Math.min(QUESTS[this.run.quest]!.n, this.run.early.n) : 0; this.run.early = { q: -1, n: 0 }; this.w.fx(FX.questDone, at.x, at.y + 2, at.z, q.pay, p.id); this.onSay(p, i, [...q.done, ...(QUESTS[this.run.quest]?.isle === this.run.isle ? [MORE[this.run.quest % MORE.length]!] : [])], 2); this.dirty = true; this.saveT = .5; return; }
      this.onSay(p, i, [q.hint + '.'], 0); return;
    }
    this.onSay(p, i, [this.rng.pick(n.idle)], 0);
  }
  private use(spot: string, p: Player) {
    if (spot.startsWith('npc')) return this.talk(Number(spot.slice(3)), p); const L = this.w.level;
    if (spot === 'shop') { const n = L.npcs.find(o => NPCS[o.i]!.role === 'shop')!; this.onSay(p, n.i, [], 3); } else if (spot === 'scale') { const n = L.npcs.find(o => NPCS[o.i]!.role === 'scale')!; this.talk(n.i, p); } else if (spot === 'boat') this.onSay(p, -1, [], 4);
    else if (spot === 'grill') { const e = onGrill(L, this.w.ents); if (e) this.w.grab(p, e); else this.onSay(p, -1, ['Throw a fish on the grill and take it off when the bell rings. Any longer and it is a cremation.'], 0); }
    else if (spot === 'slots') this.pull(p); else if (spot === 'bell') this.ring(p);
  }
  /** The chute says coins or fish, and means it: the fish is sold for what it is worth, and the stake comes off that. */
  private feed(e: Ent, p: Player): boolean {
    if (this.spin) return true; const gold = (e.flags & EF.gilded) !== 0, c = SPIN_COST[this.run.isle]!, v = this.run.coins + fishPrice(e.sub, e.size, gold, e.mult); if (v < c) { this.onSay(p, -1, [`The machine wants $${c}. Fish and all, you come to $${v}.`], 0); return true; }
    this.sell(e, p.id, 'slots'); this.w.remove(e); this.pull(p, 1 + e.sub * 2 + (gold ? 1 : 0)); return true;
  }
  private pull(p: Player, fish = 0) { const c = SPIN_COST[this.run.isle]!, s = this.w.level.spots.find(o => o.id === 'slots')!; if (this.spin) return; if (this.run.coins < c) { this.onSay(p, -1, [`The machine wants $${c}. It can smell that you do not have it.`], 0); return; } this.run.coins -= c; const o = spinResult(this.rng); this.spin = { t: spinEnd(o.reels), ...o, by: p.id, bet: c }; this.dirty = true; this.w.fx(FX.spin, s.x, s.y + 1, s.z, packReels(o.reels), p.id, fish); this.goal('spin', 1); }
  private ring(p: Player) {
    const boss = (k: number) => NPCS.find(n => n.isle === k && n.role === 'story')!.name;
    if (this.w.boss || this.travelT > 0) return; const q = this.quest, i = this.run.isle, ready = this.run.beaten[i]! > 0 || (q?.isle === i && q.goal === 'boss' && this.run.step === 1); if (!ready) { this.onSay(p, -1, [q && q.isle !== i ? `The bell does nothing yet. ${boss(q.isle)} on ${ISLES[q.isle]!.name} still has business with you.` : `The bell does nothing yet. It is the last job on this island, and ${boss(i)} hands out the jobs.`], 0); return; } const s = this.w.level.spots.find(o => o.id === 'bell')!; this.w.fx(FX.cooked, s.x, s.y + 2, s.z, 9); const b = this.w.boss = new BossFight(this.w, i); this.phase = 'boss'; this.dirty = true;
    b.onDead = () => { const first = this.run.beaten[i] === 0; this.run.beaten[i]!++; this.goal('boss', 1); const n = first ? 0 : [250, 900, 3000][i]!; if (n) this.pay(n); if (first && i + 1 < ISLES.length) this.run.open = Math.max(this.run.open, i + 2); this.endBoss(); if (first && i === ISLES.length - 1) { this.won = true; this.phase = 'victory'; this.endT = 6; this.onWin(); } this.saveT = .2; };
  }
  private endBoss() { this.w.boss = null; this.phase = 'play'; this.dirty = true; for (const e of [...this.w.ents]) if (e.kind === EK.prop && e.home === null && e.ttl < 60) e.ttl = Math.min(e.ttl, 20); }

  // ------------------------------------------------------------ shop and travel
  /** The player this save belongs to finds the guns and the bag as they were left. */
  moveIn(p: Player) { this.host = p; WEAPONS.forEach((g, i) => { if (!g.mag) return; const n = this.run.rounds[i]!; p.spare[i] = Math.min(g.bag, Math.max(0, n - g.mag)); p.ammo[i] = n - p.spare[i]!; /* first a full magazine, then the bag, and what is left over goes into the chamber */ p.ready[i] = !g.box || p.ammo[i]! > 0; }); }
  private host: Player | null = null;
  private kept(): RunSave { const p = this.host; if (p) this.run.rounds = WEAPONS.map((g, i) => Math.min(fullOf(i) + g.bag, p.ammo[i]! + p.spare[i]!)); return structuredClone(this.run); }
  buy(p: Player, kind: Ware, id: number, lvl = this.run.levels[id]) {
    const R = this.run; if (kind === 'ammo') { const o = ammoOffer(id, p.spare[id] ?? 0, lvl === 1); if (!R.weapons[id] || !o.n || R.coins < o.price) return; R.coins -= o.price; p.spare[id]! += o.n; this.dirty = true; this.saveT = .5; this.w.fx(FX.buy, p.mv.x, p.mv.y + 1.4, p.mv.z, p.id); return; }
    let price = 0; if (kind === 'rod') { const r = RODS[id]; if (!r || R.rods[id] || r.isle > R.isle) return; price = r.price; } else if (kind === 'lure') { const r = LURES[id]; if (!r || R.lures[id] || r.isle > R.isle) return; price = r.price; } else if (kind === 'weapon') { const r = WEAPONS[id]; if (!r || R.weapons[id] || r.isle > R.isle) return; price = r.price; } else { if (!WEAPONS[id] || !R.weapons[id] || R.levels[id]! >= UPG_MAX || R.levels[id]! > R.isle || lvl !== R.levels[id]) return; /* someone else just bought this one */ price = upgPrice(id, R.levels[id]!); }
    if (R.coins < price) return; R.coins -= price; if (kind === 'rod') { R.rods[id] = true; p.rod = id; } else if (kind === 'lure') { R.lures[id] = true; p.lure = id; } else if (kind === 'weapon') { R.weapons[id] = true; for (const q of this.w.players) { q.ammo[id] = WEAPONS[id]!.mag; q.spare[id] = WEAPONS[id]!.bag; q.seated[id] = q.ready[id] = true; } this.goal('buy', 1); } else R.levels[id]!++; this.apply(); this.dirty = true; this.saveT = .5; this.w.fx(FX.buy, p.mv.x, p.mv.y + 1.4, p.mv.z, p.id);
  }
  equip(p: Player, rod: number, lure: number) { if (this.run.rods[rod]) p.rod = rod; if (this.run.lures[lure]) p.lure = lure; this.dirty = true; }
  travel(to: number) { if (this.travelT > 0 || this.w.boss || to === this.run.isle || to >= this.run.open || to < 0) return; this.travelTo = to; this.travelT = 2.2; const s = this.w.level.spots.find(o => o.id === 'boat')!; this.w.fx(FX.travel, s.x, s.y, s.z, to); }
  tick() {
    const w = this.w;
    if (this.travelT > 0 && (this.travelT -= 1 / TICK) <= 0) { this.travelT = 0; this.settle(); this.run.isle = this.travelTo; w.setLevel(this.travelTo); this.phase = 'play'; this.dirty = true; this.saveT = .1; }
    if (this.spin && (this.spin.t -= 1 / TICK) <= 0) { const s = this.spin, at = w.level.spots.find(o => o.id === 'slots')!; this.spin = null; const n = s.pay * s.bet; if (n) this.pay(n); w.fx(n > 0 ? FX.win : FX.lose, at.x, at.y + 1.3, at.z, n, s.by, s.pay); }
    if (w.boss?.fled) { this.endBoss(); w.fxq.push([FX.lose, w.level.arena.x, w.level.arena.y + 2, w.level.arena.z, 0, -1]); } if (this.endT > 0 && (this.endT -= 1 / TICK) <= 0) { this.phase = 'play'; this.dirty = true; }
    if (w.tick % 30 === 0) { const q = this.quest; w.want = q && this.run.step === 1 && q.isle === this.run.isle && q.sp !== undefined ? q.sp : -1; } if (w.tick % 10 === 0) { const L = w.level, i = this.run.isle; L.dentures.forEach((d, k) => { if (this.run.dentures[i]! & 1 << k) return; for (const p of w.up) if (Math.hypot(p.mv.x - d.x, p.mv.z - d.z) < 1.1 && Math.abs(p.mv.y - d.y) < 2.2) { this.run.dentures[i]! |= 1 << k; const n = L.dentures.filter((_, j) => this.run.dentures[i]! & 1 << j).length; this.pay(DENTURE_PAY[i]! * (n === DENTURES ? 6 : 1)); w.fx(FX.denture, d.x, d.y + 1, d.z, n, p.id); this.saveT = .5; break; } }); }
    if (this.saveT > 0 && (this.saveT -= 1 / TICK) <= 0) { this.saveT = 0; this.onSave(this.kept()); }
  }
  /** Pays what the reels were going to say, without a show: nobody will be there to see it. */
  private settle() { if (!this.spin) return; this.run.coins += this.spin.pay * this.spin.bet; this.spin = null; this.dirty = true; }
  /** Save right now, for when the host leaves. Reels that are still turning have already been drawn, so they are paid. */
  flush() { this.settle(); this.saveT = 0; this.onSave(this.kept()); }
  meta(): Meta {
    const R = this.run; return { t: 'meta', phase: this.phase, isle: R.isle, open: R.open, coins: R.coins, quest: R.quest, step: R.step, count: R.count, rods: R.rods, lures: R.lures, weapons: R.weapons, levels: R.levels, dentures: R.dentures, beaten: R.beaten, travel: this.travelT > 0 ? this.travelTo : -1, locked: this.locked, players: this.w.players.map(p => ({ id: p.id, ...p.look, on: p.online, rod: p.rod, lure: p.lure, caught: p.stats.caught, kills: p.stats.kills, best: p.stats.best, downs: p.stats.downs, earned: p.stats.earned })) };
  }
}
