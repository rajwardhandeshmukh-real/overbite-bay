// Two giants and one landlord. All share a small state machine: every attack is a
// tell, then the hit, then a window where the giant can be hurt properly.
import RAPIER from '@dimforge/rapier3d-compat';
import { BA, BOSS, BOSSES, DT, EK, FX } from '../shared/content.ts';
import { BOLTS } from '../shared/level.ts';
import { clamp, distXZ, smooth, type V3 } from '../shared/math.ts';
import type { BossSnap } from '../net/protocol.ts';
import type { Ent, Player, World } from './world.ts';

const CREW_HP = [1, 1, 1.6, 2.15, 2.7];
export class BossFight {
  kind: number; max: number; hp: number; phase = 0; atk: number = BA.intro; t = 0; dur = 3; x = 0; y = -10; z = 13; yaw = 0; tx = 0; tz = 4; aux = 0;
  fx0: V3 = { x: 0, y: -10, z: 13 }; to: V3 = { x: 0, y: 0, z: 13 }; step = 0; left = 0; fed = 0; bolts = 15; bolt = 0; clawHp = 0; clawMax = 1; done = false; crew: number; age = 0; dropT = 0; lastBy = 0;
  onBolts: (w: World) => void = () => {};
  constructor(kind: number, players: number) {
    this.kind = kind; this.crew = clamp(players, 1, 4); this.max = this.hp = BOSSES[kind]!.hp * CREW_HP[this.crew]!;
    if (kind === BOSS.cruller) { this.fx0 = { x: -26, y: 14, z: 14 }; this.to = { x: 0, y: 5.5, z: 15 }; } else if (kind === BOSS.barge) { this.fx0 = { x: 0, y: 26, z: 24 }; this.to = { x: 0, y: 6.4, z: 15.5 }; }
    Object.assign(this, this.fx0);
  }
  snap(): BossSnap { return { kind: this.kind, phase: this.phase, atk: this.atk, hp: clamp(this.hp / this.max, 0, 1), t: this.t, x: this.x, y: this.y, z: this.z, yaw: this.yaw, tx: this.tx, tz: this.tz, aux: clamp(this.aux, 0, 1), bolts: this.bolts }; }
  get home(): V3 { return this.kind === BOSS.ladle ? { x: 0, y: 0, z: 13 } : this.kind === BOSS.cruller ? { x: 0, y: 5.5, z: 15 } : { x: 0, y: 6.4, z: 15.5 }; }

  private go(w: World, atk: number, dur: number, to: Partial<V3> = {}) {
    this.atk = atk; this.dur = dur; this.t = 0; this.aux = 0; this.dropT = 0; this.fx0 = { x: this.x, y: this.y, z: this.z }; this.to = { ...this.fx0, ...to };
    if (([BA.slamTell, BA.inhaleTell, BA.spitTell, BA.boltTell, BA.diveTell, BA.ringTell, BA.clawTell] as number[]).includes(atk)) w.fx(FX.bossTell, this.x, this.y, this.z, atk, this.kind);
    else if (([BA.slam, BA.inhale, BA.spit, BA.dive, BA.claw, BA.low] as number[]).includes(atk)) w.fx(FX.bossAttack, this.x, this.y, this.z, atk, this.kind);
  }
  private aim(w: World): Player | null { const a = w.active.filter(p => p.fallT <= 0); return a.length ? w.rng.pick(a) : null; }
  private marker(w: World, x: number, z: number, r: number, ttl: number) { const e = w.mk(EK.marker, 1, x, .03, z, r); e.ttl = ttl; e.data = ttl; }
  private ring(w: World, x: number, z: number, max: number) { const e = w.mk(EK.ring, 0, x, .1, z, .5); e.ttl = max / 8.5; e.data = max; w.fx(FX.stomp, x, .1, z, max); }

  tick(w: World) {
    this.t += DT; this.age += DT; const k = clamp(this.t / this.dur, 0, 1), m = smooth(k), a = this.fx0, b = this.to;
    if (this.atk !== BA.dive) { this.x = a.x + (b.x - a.x) * m; this.y = a.y + (b.y - a.y) * m; this.z = a.z + (b.z - a.z) * m; }
    ringTick(w); if (this.done) return; this.solid(w);
    if (this.kind === BOSS.ladle) this.ladle(w, k); else if (this.kind === BOSS.cruller) this.cruller(w, k); else this.barge(w, k);
    // A steady trickle of things to throw.
    if (this.atk !== BA.dead && Math.floor(this.age / 9) !== Math.floor((this.age - DT) / 9) && w.ents.filter(e => e.kind === EK.prop).length < 9) w.spawnProp(w.rng.pick([0, 1, 1, 2]), w.rng.range(-7, 7), 9, w.rng.range(-2, 5));
    if (this.atk !== BA.dead && Math.floor(this.age / 21) !== Math.floor((this.age - DT) / 21) && w.ents.filter(e => e.fish).length < 4) { const e = w.spawnFish(0, w.rng.range(-6, 6), 10, w.rng.range(-1, 5)); e.fish!.hop = 1.5; }
  }
  /** A grounded giant takes up room: nobody gets to stand inside one. */
  private solid(w: World) {
    if (this.atk !== BA.stagger && this.atk !== BA.slam) return; const R = this.kind === BOSS.cruller ? 2.1 : 2.95;
    for (const p of w.active) { if (p.fallT > 0 || p.mv.y > this.y + 3 || this.y - p.mv.y > 4) continue; const dx = p.mv.x - this.x, dz = p.mv.z - this.z, d = Math.hypot(dx, dz); if (d >= R) continue; const s = Math.min(.22, R - d), nx = d > .05 ? dx / d : 0, nz = d > .05 ? dz / d : -1; p.mv.x += nx * s; p.mv.z += nz * s; }
  }
  private stagger(w: World, dur: number, at: Partial<V3> = {}) { this.go(w, BA.stagger, dur, at); }
  private idle(w: World) { this.go(w, BA.idle, 1.5 - this.phase * .35, this.home); }

  // ---- Old Mother Ladle: slams, slurps, spits
  private ladle(w: World, k: number) {
    if (this.atk !== BA.inhale && w.windZ && !w.hazards) w.windZ = 0;
    switch (this.atk) {
      case BA.intro: case BA.recover: if (k >= 1) this.idle(w); break;
      case BA.idle: if (k >= 1) {
        const n = this.step++ % 3, p = this.aim(w);
        if (n === 0 || n === 2 && this.phase === 2) { this.tx = clamp(p?.mv.x ?? 0, -7, 7); this.tz = clamp(p?.mv.z ?? 4, 0, 5.5); const d = 1.45 - this.phase * .2; this.go(w, BA.slamTell, d, { x: this.tx, y: 5.5, z: 11.5 }); this.marker(w, this.tx, this.tz, 2.9, d + .22); }
        else if (n === 1) { this.fed = 0; this.go(w, BA.inhaleTell, 1.3, { x: 0, y: .6, z: 11.8 }); for (let i = 0; i < 2; i++) if (w.ents.filter(e => e.kind === EK.prop).length < 10) w.spawnProp(w.rng.pick([1, 2]), w.rng.range(-5, 5), 7, w.rng.range(-1, 4)); }
        else this.go(w, BA.spitTell, 1, { y: 2.5 });
      } break;
      case BA.slamTell: if (k >= 1) this.go(w, BA.slam, .22, { x: this.tx, y: 1.1, z: this.tz + 1.6 }); break;
      case BA.slam: if (k >= 1) { w.blast(this.tx, .2, this.tz, 2.9, 7, 40, -1, { players: 9, lift: 7 }); if (this.phase > 0) this.ring(w, this.tx, this.tz, 10); else w.fx(FX.stomp, this.tx, .1, this.tz, 3); this.stagger(w, 3.6 - this.phase * .3); } break;
      case BA.stagger: if (k >= 1) this.go(w, BA.recover, .8, this.home); break;
      case BA.inhaleTell: if (k >= 1) this.go(w, BA.inhale, 4.2); break;
      case BA.inhale: {
        this.aux = this.fed / 3; w.windZ = 3.9 * Math.min(1, this.t * 2, (this.dur - this.t) * 3); const mx = this.x, my = 1.3, mz = this.z - 2.4;
        for (const e of [...w.ents]) { if (!e.body || e.carriers.length) continue; const d = Math.hypot(e.x - mx, e.y - my, e.z - mz); if (d > 13) continue; const v = e.body.linvel(), g = (w.isBig(e) ? 12 : 30) * DT; e.body.setLinvel({ x: v.x + (mx - e.x) / d * g, y: v.y + (my - e.y) / d * g + 9 * DT, z: v.z + (mz - e.z) / d * g }, true); e.quiet = .1; if (d < 1.9) this.eat(w, e); if (this.atk !== BA.inhale) return; }
        for (const p of w.active) if (p.fallT <= 0 && Math.hypot(p.mv.x - mx, p.mv.z - mz) < 1.9 && p.mv.y < 3) { w.knock(p, w.rng.range(-3, 3), 9, -15, .9); w.fx(FX.spitOut, mx, my, mz, 99); }
        if (k >= 1) this.go(w, BA.recover, .8, this.home); break;
      }
      case BA.spitTell: if (k >= 1) this.go(w, BA.spit, 1.1); break;
      case BA.spit: this.volley(w, 2 + this.phase + this.crew, 0); if (k >= 1) this.go(w, BA.recover, .7, this.home); break;
      case BA.dead: this.ending(w, k); break;
    }
  }
  private eat(w: World, e: Ent) {
    const bomb = e.kind === EK.pepper, dmg = bomb ? 58 : e.kind === EK.fish ? 24 : 17; this.fed += bomb ? 3 : 1; w.fx(FX.bossHit, e.x, e.y, e.z, dmg, 1);
    if (e.home) { e.body!.setTranslation({ x: e.home.x, y: e.home.y + 7, z: e.home.z }, true); e.body!.setLinvel({ x: 0, y: 0, z: 0 }, true); e.quiet = .3; } else w.remove(e);
    this.harm(w, dmg, e.owner); if (this.fed >= 3 && this.hp > 0) { w.windZ = 0; this.stagger(w, 3.6, { y: 1.1, z: 9.3 }); } // indigestion
  }
  /** Lobs things at people. A pan sends them straight back. */
  private volley(w: World, count: number, sub: number) {
    this.dropT -= DT; if (this.dropT > 0 || this.aux >= 1) return; const i = this.left = this.aux === 0 ? count : this.left; if (i <= 0) { this.aux = 1; return; }
    this.left--; this.aux = Math.min(.99, 1 - this.left / count + .01); this.dropT = .9 / count; const p = this.aim(w), tx = (p?.mv.x ?? 0) + (p?.mv.vx ?? 0) * .4 + w.rng.range(-1, 1), tz = (p?.mv.z ?? 3) + w.rng.range(-1, 1), x = this.x, y = this.y + (sub ? -1 : .6), z = this.z - 2.4, T = 1.35;
    const e = w.mk(EK.dumpling, sub, x, y, z, .34); e.ttl = T + 1.2; w.attach(e, RAPIER.ColliderDesc.ball(.32), 1.5, { bounce: .3, ccd: true, proj: true }); e.body!.setLinvel({ x: (tx - x) / T, y: (.4 - y) / T + 8 * T, z: (tz - z) / T }, true); e.quiet = .3; this.marker(w, clamp(tx, -9.8, 9.8), clamp(tz, -5, 7.8), .9, T);
  }

  // ---- The Thunder Cruller: strikes, dives, rings
  private cruller(w: World, k: number) {
    switch (this.atk) {
      case BA.intro: case BA.recover: if (k >= 1) this.idle(w); break;
      case BA.idle: this.x += Math.sin(this.age * 1.3) * .03; if (k >= 1) {
        const n = this.step++ % (this.phase > 0 ? 3 : 2);
        if (n === 0) this.go(w, BA.boltTell, 1.7, { y: 9 }); else if (n === 1) { this.left = 1 + this.phase; this.startDive(w); } else { this.go(w, BA.ringTell, 1.3, { x: 0, y: 7, z: 9 }); this.left = 1 + this.phase; }
      } break;
      case BA.boltTell: if (this.t - DT <= 0) { for (let i = 0; i < 2 + this.phase; i++) w.lightning(w.rng.range(-8, 8), w.rng.range(-3.5, 6.5), 1.5, 2.1); for (const p of w.active) w.lightning(p.mv.x, p.mv.z, 1.5, 2.1); } if (k >= 1) { if (this.phase === 2 && this.aux === 0 && w.rng.next() < .5) { this.go(w, BA.boltTell, 1.7); this.aux = .5; } else this.go(w, BA.recover, .7, this.home); } break;
      case BA.diveTell: if (k >= 1) this.go(w, BA.dive, .95); break;
      case BA.dive: {
        const s = this.yaw > Math.PI ? 1 : -1, u = clamp(this.t / this.dur, 0, 1); this.x = -s * 17 + s * 34 * u; this.z = this.tz; this.y = .9 + Math.pow(Math.abs(u - .5) * 2, 2) * 6;
        for (const p of w.active) if (p.hurt <= 0 && Math.hypot(p.mv.x - this.x, p.mv.y + .7 - this.y, p.mv.z - this.z) < 2.1) w.knock(p, s * 11, 6, (p.mv.z - this.z) * 3, .8);
        for (const e of w.ents) if (e.body && e.quiet <= 0 && Math.hypot(e.x - this.x, e.y - this.y, e.z - this.z) < 2) w.kick(e, s * 9, 6, 0);
        if (k >= 1) { if (--this.left > 0) this.startDive(w); else { this.x = -s * 11; this.y = 4; this.stagger(w, 4.2 - this.phase * .3, { x: 0, y: .9, z: clamp(this.tz, 1, 5) }); this.fx0 = { x: s * 11, y: 5, z: this.tz }; } } break;
      }
      case BA.ringTell: if (k >= 1) { this.ring(w, 0, 2, 12); if (--this.left > 0) this.go(w, BA.ringTell, 1.15); else this.stagger(w, 3, { x: 0, y: .9, z: 4 }); } break;
      case BA.stagger: if (this.t > .8) { this.x = this.to.x; this.y = this.to.y; this.z = this.to.z; } if (k >= 1) this.go(w, BA.recover, 1, this.home); break;
      case BA.dead: this.ending(w, k); break;
    }
  }
  private startDive(w: World) { const p = this.aim(w), s = w.rng.next() < .5 ? 1 : -1; this.tz = clamp(p?.mv.z ?? 3, -2.5, 6); this.yaw = s > 0 ? 4.7 : 1.57; const d = 1.35 - this.phase * .12; this.go(w, BA.diveTell, d, { x: -s * 17, y: 7, z: this.tz }); this.tx = s; for (let i = -4; i <= 4; i++) this.marker(w, i * 2.4, this.tz, 1.5, d + .45); }

  // ---- The Final Notice: Lord Pennywrench, a barge and a very large wrench
  private barge(w: World, k: number) {
    switch (this.atk) {
      case BA.intro: case BA.recover: if (k >= 1) this.idle(w); break;
      case BA.idle: if (k >= 1) {
        const n = this.step++ % 3;
        if (n === 0) { const open = [0, 1, 2, 3].filter(i => this.bolts & 1 << i); this.bolt = w.rng.pick(open.length ? open : [0]); const b = BOLTS[this.bolt]!; this.tx = b.x; this.tz = b.z; this.go(w, BA.clawTell, 1.5, { x: b.x * .5 }); this.marker(w, b.x, b.z, 1.5, 1.5); }
        else if (n === 1) this.go(w, BA.spitTell, 1); else this.go(w, BA.low, 13, { x: 0, y: 2.6, z: 15.5 });
      } break;
      case BA.clawTell: if (k >= 1) { this.clawHp = this.clawMax = (52 + this.phase * 13) * (1 + (this.crew - 1) * .4); this.go(w, BA.claw, 11 - this.phase); w.blast(this.tx, .3, this.tz, 1.6, 6, 0, -1); } break;
      case BA.claw: {
        this.aux = k; if (this.phase > 0 && this.t % 3.4 < DT) { const l = this.left; this.left = 1; this.dropOne(w); this.left = l; }
        if (k >= 1) { this.bolts &= ~(1 << this.bolt); w.fx(FX.bolt, this.tx, .2, this.tz, 0); for (const p of w.active) w.knock(p, w.rng.range(-3, 3), 6, w.rng.range(-3, 3), .5); this.hp = Math.min(this.max, this.hp + this.max * .05); if (!this.bolts) { this.bolts = 15; this.hp = Math.min(this.max, this.hp + this.max * .2); this.onBolts(w); } this.go(w, BA.recover, .8, this.home); } break;
      }
      case BA.spitTell: if (k >= 1) this.go(w, BA.spit, 1.4); break;
      case BA.spit: this.volley(w, 3 + this.phase + this.crew, 1); if (k >= 1) this.go(w, BA.recover, .7, this.home); break;
      case BA.low: { const busy = w.players.some(p => p.fishing.st === 5 && p.fishing.sp === 200); if (k >= 1 && !busy || this.t > 24) this.go(w, BA.recover, .8, this.home); break; }
      case BA.stagger: if (k >= 1) this.go(w, BA.recover, 1, this.home); break;
      case BA.dead: this.ending(w, k); break;
    }
  }
  private dropOne(w: World) { const p = this.aim(w); if (!p) return; const x = p.mv.x, z = p.mv.z, e = w.mk(EK.dumpling, 1, x, 13, z, .34); e.ttl = 3; w.attach(e, RAPIER.ColliderDesc.ball(.32), 1.5, { bounce: .3, ccd: true, proj: true }); e.quiet = .3; this.marker(w, clamp(x, -9.8, 9.8), clamp(z, -5, 7.8), .9, 1.25); }
  hookable() { return this.kind === BOSS.barge && this.atk === BA.low; }
  hookTest(x: number, y: number, z: number) { return this.hookable() && this.t > .6 && Math.abs(x - this.x) < 5 && Math.abs(z - this.z) < 3.4 && y < this.y + 3 && y > this.y - 9; }
  reeled(w: World, by: number) { if (!this.hookable()) return; this.harm(w, 48, by); w.fx(FX.bossHit, this.x, this.y, this.z, 48, 1); if (this.hp > 0) this.stagger(w, 5, { x: 0, y: 1.7, z: 9.6 }); }

  // ---- being hit
  /** Where it can be struck, and how much that hurts. */
  private spots(): { x: number; y: number; z: number; r: number; k: number; claw?: boolean }[] {
    if (this.done || this.atk === BA.intro || this.atk === BA.dead) return [];
    const open = this.atk === BA.stagger, out: { x: number; y: number; z: number; r: number; k: number; claw?: boolean }[] = [{ x: this.x, y: this.y + (this.kind === BOSS.ladle ? .6 : 0), z: this.z, r: this.kind === BOSS.barge ? 3.2 : 2.6, k: open ? 1 : .4 }];
    if (this.atk === BA.claw) out.push({ x: this.tx, y: .9, z: this.tz, r: 1.25, k: 1, claw: true }); return out;
  }
  hurtAt(w: World, x: number, y: number, z: number, r: number, dmg: number, by: number): boolean {
    let hit = false; for (const s of this.spots()) if (!hit && Math.hypot(x - s.x, y - s.y, z - s.z) < s.r + r) { hit = true; if (s.claw) this.hitClaw(w, dmg, by); else { w.fx(FX.bossHit, x, y, z, dmg * s.k, s.k); this.harm(w, dmg * s.k, by); } } return hit;
  }
  hurtRay(w: World, o: V3, d: V3, max: number, dmg: number, by: number): boolean {
    for (const s of this.spots()) { const dx = s.x - o.x, dy = s.y - o.y, dz = s.z - o.z, t = dx * d.x + dy * d.y + dz * d.z; if (t < 0 || t > max + s.r) continue; if (Math.hypot(dx - d.x * t, dy - d.y * t, dz - d.z * t) < s.r) { const q = Math.max(0, t - s.r); return this.hurtAt(w, o.x + d.x * q, o.y + d.y * q, o.z + d.z * q, .3, dmg, by); } } return false;
  }
  private hitClaw(w: World, dmg: number, by: number) {
    this.clawHp -= dmg; w.fx(FX.bossHit, this.tx, 1, this.tz, dmg, 1); this.harm(w, dmg * .45, by); if (this.clawHp <= 0 && this.atk === BA.claw) { w.fx(FX.bolt, this.tx, .4, this.tz, 1); this.go(w, BA.recover, 1.1, this.home); }
  }
  private harm(w: World, dmg: number, by: number) {
    if (this.atk === BA.dead) return; this.hp -= dmg; this.lastBy = by; const ph = this.hp > this.max * .66 ? 0 : this.hp > this.max * .33 ? 1 : 2;
    if (this.hp <= 0) { this.hp = 0; w.windZ = 0; w.fx(FX.bossDown, this.x, this.y, this.z, this.kind); this.go(w, BA.dead, 4.5, { y: this.kind === BOSS.barge ? -14 : -12, z: this.z + 6 }); }
    else if (ph > this.phase) { this.phase = ph; w.fx(FX.bossPhase, this.x, this.y, this.z, ph, this.kind); }
  }
  private ending(w: World, k: number) { if (Math.floor(this.t * 4) !== Math.floor((this.t - DT) * 4)) w.fx(FX.boom, this.x + w.rng.range(-3, 3), this.y + w.rng.range(0, 3), this.z - 2, 2); if (k >= 1) this.done = true; }
}
function ringTick(w: World) {
  for (const e of [...w.ents]) { if (e.kind !== EK.ring) continue; e.r += 8.5 * DT; e.aux2 = clamp(e.r / 20, 0, 1); e.aux = clamp(e.r / e.data, 0, 1); if (e.r > e.data) { w.remove(e); continue; } for (const p of w.active) if (p.hurt <= 0 && p.mv.ground && p.fallT <= 0) { const d = distXZ(p.mv, e); if (Math.abs(d - e.r) < .35) w.knock(p, (p.mv.x - e.x) / Math.max(d, .3) * 6, 5, (p.mv.z - e.z) / Math.max(d, .3) * 6, .4); } }
}
