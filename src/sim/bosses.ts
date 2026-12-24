// The three giants. Every attack is announced, every fight has three phases, and all of them can be beaten alone.
import { BOSS_HP, DT, EF, EK, FX, PROJ, PROP } from '../shared/content.ts';
import { clamp, lerp, lookDir, smooth, wrapAngle, yawTo, type V3 } from '../shared/math.ts';
import { floorAt, keepOut, type MoveState } from '../shared/move.ts';
import { groundAt } from '../shared/terrain.ts';
import type { BossSnap } from '../net/protocol.ts';
import type { Player, World } from './world.ts';

export const BA = { idle: 0, tired: 1, intro: 2, dying: 3, walk: 4, slamTell: 5, slam: 6, chargeTell: 7, charge: 8, spinTell: 9, spin: 10, throwTell: 11, burst: 12, under: 14, bubble: 15, up: 16, biteTell: 17, bite: 18, sink: 19, leap: 20, chompTell: 25, chomp: 26, inhaleTell: 27, inhale: 28, fireTell: 29, fire: 30, belch: 31, choke: 32 } as const;
export const TEETH = 8;
interface Part { x: number; y: number; z: number; r: number; k: number; id: number }
export interface BossHit { t: number; part: Part }

/** Keeps a person outside a giant. Run by the host and by each player's own prediction, so nobody sinks into one. */
export function bossSolid(b: { kind: number; phase: number; atk: number; x: number; y: number; z: number; yaw: number }, m: MoveState): void {
  if (b.atk === BA.dying || b.kind === 1 && (b.atk === BA.under || b.atk === BA.bubble || b.atk === BA.leap)) return; const dx = m.x - b.x, dz = m.z - b.z, fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
  if (b.kind === 0 && b.phase < 2) { // a shipping container with a face
    const a = dx * fx + dz * fz, s = dz * fx - dx * fz, back = a + 4.1, front = 3.2 - a, side = 1.62 - Math.abs(s), up = m.y - b.y; if (back <= 0 || front <= 0 || side <= 0 || up > 3.36 || up < -2) return;
    if (up > 2.5 && m.vy <= .5) { m.y = b.y + 3.36; m.vy = 0; m.ground = true; return; } // the roof can be stood on
    const k = Math.min(back, front, side), nx = k === side ? -fz * Math.sign(s || 1) : k === front ? fx : -fx, nz = k === side ? fx * Math.sign(s || 1) : k === front ? fz : -fz, p = Math.min(k, .22); m.x += nx * p; m.z += nz * p; const v = m.vx * nx + m.vz * nz; if (v < 0) { m.vx -= nx * v; m.vz -= nz * v; } return;
  }
  const r = [1.4, 1.25, 3.7][b.kind]!, l = Math.hypot(dx, dz) || .01; if (l >= r || m.y > b.y + [2, 5, 7][b.kind]!) return; const nx = dx / l, nz = dz / l, p = Math.min(r - l, .22); m.x += nx * p; m.z += nz * p; const v = m.vx * nx + m.vz * nz; if (v < 0) { m.vx -= nx * v; m.vz -= nz * v; }
}

/** Where the eel's head is. Shared with the drawing code, so what you see is what you can hit. */
export function eelHead(b: { x: number; z: number; tx: number; tz: number; atk: number; t: number; aux: number; y: number }): { x: number; y: number; z: number; lean: number } {
  const dx = b.tx - b.x, dz = b.tz - b.z, l = Math.hypot(dx, dz) || 1, up = smooth(b.aux); let reach = 1.1 * up, y = -2 + up * (b.y + 6.4), lean = .25;
  if (b.atk === BA.biteTell) { const k = smooth(b.t / .5); reach -= k * 1.7; y += k * .8; lean = -.35 * k; } if (b.atk === BA.bite) { const k = b.t < .16 ? smooth(b.t / .16) : 1 - smooth((b.t - .55) / .5); reach = lerp(1.1, Math.min(l, 8.5), k); y = lerp(b.y + 4.4, b.y + .7, k); lean = 1.2 * k; } if (b.atk === BA.tired) { const k = smooth(b.t / .5); reach = lerp(1.1, 3.9, k); y = lerp(b.y + 4.4, b.y + .75, k); lean = 1.2 * k; } if (b.atk === BA.dying) { const k = smooth(b.t / 1.4); reach = lerp(1.1, 4.4, k); y = lerp(b.y + 4.4, b.y + .5, k); lean = 1.3 * k; }
  if (b.atk === BA.leap) { const k = clamp(b.t / 1.25, 0, 1); return { x: b.x + dx * k, z: b.z + dz * k, y: -1.5 + Math.sin(k * Math.PI) * 7.5, lean: (k - .5) * 2.4 }; }
  return { x: b.x + dx / l * reach, z: b.z + dz / l * reach, y, lean };
}

export class BossFight {
  w: World; kind: number; phase = 0; atk: number = BA.intro; t = 0; hpMax: number; hp: number; x: number; y: number; z: number; yaw = 0; tx = 0; tz = 0; aux = 0; bolts = 0; tired = 0; count = 0; last = -1; alone = 0; teeth: number[]; rings: { x: number; z: number; r: number; hit: Set<number> }[] = []; hitOnce = new Set<number>(); feel = 0; done = false; fled = false; hole = 0; onDead: () => void = () => {};
  constructor(w: World, kind: number) {
    this.w = w; this.kind = kind; const A = w.level.arena, n = Math.max(1, w.active.length); this.hpMax = this.hp = BOSS_HP[kind]! * (1 + .65 * (n - 1)); this.x = A.x; this.y = A.y; this.z = A.z; this.teeth = Array.from({ length: TEETH }, () => BOSS_HP[2] * .028 * (1 + .5 * (n - 1))); this.bolts = kind === 2 ? 255 : 0; if (kind === 0) { this.x = A.x + 2; this.z = A.z - 2; } /* in the open, beside the wreck */ if (kind === 2) this.y = -.4; if (kind === 1) { this.y = .85; this.hole = 5; this.x = w.level.holes[5]!.x; this.z = w.level.holes[5]!.z; }
    const p = w.nearest(this.x, this.z); if (p) { this.tx = p.mv.x; this.tz = p.mv.z; this.yaw = yawTo(p.mv.x - this.x, p.mv.z - this.z); } w.fx(FX.roar, this.x, this.y + 2, this.z, kind);
  }
  get fwd() { return lookDir(this.yaw, 0); }
  private set(a: number) { this.atk = a; this.t = 0; this.hitOnce.clear(); if (([BA.slamTell, BA.chargeTell, BA.spinTell, BA.throwTell, BA.biteTell, BA.bubble, BA.chompTell, BA.inhaleTell, BA.fireTell] as number[]).includes(a)) this.w.fx(FX.bossTell, this.x, this.y + 2, this.z, this.kind); }
  private target(): Player | null { return this.w.nearest(this.x, this.z, 46); }
  private aim(p: Player | null, rate: number) { if (!p) return; this.yaw += clamp(wrapAngle(yawTo(p.mv.x - this.x, p.mv.z - this.z) - this.yaw), -rate * DT, rate * DT); }

  // ------------------------------------------------------------ being hit
  /** Everything that can be hit, a set of balls laid over the drawing (tests/drawn.test.ts compares the two). id 0 is the soft spot, 1 and 2 the rest, 10 and up the gold teeth. */
  parts(): Part[] {
    const f = this.fwd, T = this.t, a = this.atk, open = a === BA.tired, l: Part[] = [], at = (ahead: number, right: number, y: number, r: number, k: number, id: number) => { l.push({ x: this.x + f.x * ahead - f.z * right, y, z: this.z + f.z * ahead + f.x * right, r, k, id }); }, both = (ahead: number, side: number, y: number, r: number, k: number, id: number) => { at(ahead, side, y, r, k, id); at(ahead, -side, y, r, k, id); };
    if (this.kind === 0) {
      const y = this.y, bare = this.phase === 2, back = bare ? 1.6 : 0, spin = a === BA.spin, soft = bare ? open ? 1.5 : 1 : spin ? .05 : open ? 2 : a === BA.charge || a === BA.slam || a === BA.slamTell ? .8 : .4, limb = Math.min(1, soft), up = a === BA.slamTell || a === BA.throwTell ? smooth(T / .5) : a === BA.burst ? 1 : 0, low = open ? -.4 : a === BA.spin || a === BA.spinTell ? -.35 : a === BA.burst ? Math.sin(clamp(T, 0, 1) * Math.PI) * 1.4 : 0;
      if (bare) { at(.1, 0, y + 1.2 + low, 1.1, soft, 0); both(.6, .55, y + 1.2 + low, .72, soft, 0); at(-1.2, 0, y + 1.1 + low, .75, soft, 0); at(-2, -.35, y + 1.1 + low, .5, soft, 0); } else { at(2.3, 0, y + 1.35 + low, 1, soft, 0); at(-1.1, 0, y + 1.9 + low, 1.75, .06, 1); at(.7, 0, y + 1.9 + low, 1.7, .06, 1); }
      both((open ? 2.15 : 2.4) - back, open ? .9 : .5, y + (open ? 2.3 : 2.65 + low), .45, soft, 0); /* eyes */
      const [ahead, side, high] = a === BA.slam && T < .5 ? [4.05, .22, .15] : a === BA.charge || a === BA.chargeTell ? [4, .5, .95] : spin ? [2.7, 2.15, .8] : open ? [3.05, 1.5, -.15] : [lerp(3.45, 2.95, up), lerp(1.5, .7, up), lerp(.25 + low, 3.1 + low, up)]; both(ahead - back, side, y + high, .58, limb, 3); both(ahead - back + .5, Math.max(.12, side - .15), y + high + (up > .5 ? .75 : a === BA.charge || a === BA.chargeTell ? .2 : -.25), .45, limb, 3); both((ahead + 1.75) / 2 - back, (side + .95) / 2 + .2, y + (high + 1.35 + low) / 2, .42, limb, 3); /* claws and arms */
      for (const q of [1.2, .1, -1.1]) both(q - back * .8, 1.65 - (bare ? .3 : 0), y + .95 + low * .5, .42, limb, 3); /* legs */ return l;
    }
    if (this.kind === 1) {
      if (a === BA.under || a === BA.bubble) return l; const h = eelHead(this); const dx = this.tx - this.x, dz = this.tz - this.z, n = Math.hypot(dx, dz) || 1, lean = h.lean * (open ? .3 : 1), c = Math.cos(lean), s = Math.sin(lean), jaw = [BA.biteTell, BA.intro, BA.leap, BA.tired, BA.bite].includes(a as never) ? .7 : .3, on = (d: number, up: number, r: number, k: number, id: number) => { l.push({ x: h.x + dx / n * (d * c + up * s), y: h.y - d * s + up * c, z: h.z + dz / n * (d * c + up * s), r, k, id }); };
      on(0, 0, 1.1, open ? 2.2 : 1, 0); on(1, .1, .8, open ? 2.2 : 1, 0); on(.7, -.35 - jaw, .62, open ? 2.2 : 1, 0); on(1.4, -.2 - jaw * 1.1, .5, open ? 2.2 : 1, 0); on(.1, 1.05, .55, open ? 2.2 : 1, 0); /* head, snout, jaw, hat */
      if (a === BA.leap) { for (let i = 0; i < 8; i++) { const q = T / 1.25 - .1 - i * .08; if (q > -.05) l.push({ x: lerp(this.x, this.tx, q), y: -1.5 + (q < 0 ? q * 14 : Math.sin(q * Math.PI) * 7.5), z: lerp(this.z, this.tz, q), r: lerp(.9, .4, i / 8), k: .55, id: 1 }); } return l; }
      on(-1.1, 0, .9, .55, 1); on(-2, 0, .82, .55, 1); for (let i = 3; i <= 8; i++) { const u = i / 8; l.push({ x: lerp(h.x, this.x, u), y: lerp(h.y, -.5, u * u) + (open || a === BA.bite ? Math.sin(u * Math.PI) * 1.6 : 0), z: lerp(h.z, this.z, u), r: .86, k: .55, id: 1 }); } return l;
    }
    const lift = a === BA.chomp ? 3.2 * Math.sin(clamp(T / .5, 0, 1) * Math.PI) : 0, bx = this.x + f.x * lift, bz = this.z + f.z * lift, k = this.phase === 2 ? .8 : .45; at(lift, 0, 2.2, 4.6, k, 1); at(lift * 1.45 + 5.2, 0, 7.4 - lift * .32, .9, 1.8, 2); /* the lamp swings forwards and down when he bites */ if (a === BA.inhale || a === BA.choke || open) at(lift + 4.4, 0, 2, 2, 2, 0);
    both(lift + 3.1, 1.8, 5.35, 1.1, k, 1); both(lift + 3.7, 1.75, 6.35, .5, k, 1); at(lift + 3.4, 0, 5, 1.05, k, 1); at(lift + 1.5, 0, 6.3, .5, k, 1); at(lift + 1.4, 0, 7.2, .4, k, 1); at(lift + 1.8, 0, 8.2, .4, k, 1); at(lift + 2.8, 0, 9.05, .4, k, 1); at(lift + 4, 0, 8.95, .35, k, 1); /* brow, nose, lamp post */ both(lift + 2.6, 3.1, 3.9, 1, k, 1); at(lift + .3, 0, 5.9, 1.2, k, 1);
    for (let i = 0; i < TEETH; i++) if (this.bolts & 1 << i) { const q = this.toothAt(i, bx, bz); l.push({ ...q, r: .62, k: 1, id: 10 + i }); } return l;
  }
  toothAt(i: number, bx = this.x, bz = this.z) { const a = this.yaw + (i % 4 - 1.5) * .3, d = lookDir(a, 0), low = i >= 4; return { x: bx + d.x * 5, y: low ? 1 : 3.5, z: bz + d.z * 5 }; }
  ray(o: V3, d: V3, max: number): BossHit | null { let b: BossHit | null = null; if (this.atk === BA.dying) return null; for (const p of this.parts()) { const px = p.x - o.x, py = p.y - o.y, pz = p.z - o.z, t = px * d.x + py * d.y + pz * d.z, q = px * px + py * py + pz * pz; if (q < p.r * p.r) { if (!b || b.t > 0) b = { t: 0, part: p }; continue; } if (t < 0 || t > max + p.r) continue; const e = q - t * t; if (e < p.r * p.r) { const th = t - Math.sqrt(p.r * p.r - e); if (th <= max && (!b || th < b.t)) b = { t: th, part: p }; } } return b; }
  /** Loose things do not pass through a giant. They come back off it, and a hard throw hurts. */
  bounceOff() {
    if (this.atk === BA.dying || this.atk === BA.inhale || this.atk === BA.choke) return; const l = this.parts(); if (!l.length) return;
    for (const e of [...this.w.ents]) { if (!e.body || e.kind === EK.proj || e.flags & EF.held || e.kind === EK.prop && e.data === 1) continue;
      for (const p of l) { let x = e.x - p.x, y = e.y - p.y, z = e.z - p.z, d = Math.hypot(x, y, z) || .01; const deep = p.r + e.r * .8 - d; if (deep <= 0) continue; if (y < 0) { y = 0; d = Math.hypot(x, z); if (d < .05) { x = 1; d = 1; } } /* sideways, never down into the ground */ const n = { x: x / d, y: y / d, z: z / d }, into = -(e.vx * n.x + e.vy * n.y + e.vz * n.z), k = Math.min(deep, .5); for (const b of [e.body, e.tail]) if (b) { const t = b.translation(); b.setTranslation({ x: t.x + n.x * k, y: t.y + n.y * k, z: t.z + n.z * k }, true); }
        if (into > 0) this.w.vel(e, n.x * into * 1.5, n.y * into * 1.5, n.z * into * 1.5); if (into > 4) { this.w.fx(FX.bonk, e.x, e.y, e.z, e.thrown?.by ?? -1, 1); if (e.thrown && this.w.tick - e.thrown.t < 150) { this.hit({ t: 0, part: p }, into * Math.sqrt(e.mass) * .7, e.thrown.by, { x: -n.x, y: -n.y, z: -n.z }); e.thrown.t = -999; } } break; } }
  }
  near(x: number, y: number, z: number, r: number) { return this.parts().some(p => Math.hypot(p.x - x, p.y - y, p.z - z) < p.r + r); }
  hit(h: BossHit, dmg: number, by: number, d: V3) { const p = h.part; if (this.atk === BA.dying || this.atk === BA.intro) return; if (p.id >= 10) return this.tooth(p.id - 10, dmg, by); this.take(dmg * p.k, by, p, p.k < .2, p.k > 1.3); }
  private take(d: number, by: number, p: { x: number; y: number; z: number }, armor: boolean, crit: boolean) {
    if (by >= 0 && (this.w.players.find(q => q.id === by)?.buff ?? 0) > 0) d *= 1.25; this.hp -= d; if (armor) this.w.fx(FX.armor, p.x, p.y, p.z, by); else this.w.fx(FX.bossHit, p.x, p.y + .6, p.z, d, by, crit ? 1 : 0); const f = this.hp / this.hpMax;
    if (this.hp <= 0) { this.hp = 0; this.set(BA.dying); this.rings = []; this.w.fx(FX.bossDead, this.x, this.y + 2, this.z, this.kind); return; } const ph = f > .66 ? 0 : f > .33 ? 1 : 2; if (ph > this.phase) this.next(ph);
  }
  private next(ph: number) { this.phase = ph; this.count = 0; this.w.fx(FX.phase, this.x, this.y + 2, this.z, this.kind, ph); if (this.kind === 0 && ph === 2) { this.set(BA.burst); this.w.fx(FX.boom, this.x, this.y + 2, this.z, 2); for (const p of this.w.up) { const a = p.mv.x - this.x, b = p.mv.z - this.z, l = Math.hypot(a, b) || 1; if (l < 7) this.w.hurt(p, 8, a / l * 14, 8, b / l * 14, .4); } for (let i = 0; i < 4; i++) { const c = this.w.spawnProp(PROP.crate, this.x, this.y + 3, this.z); c.ttl = 40; this.w.vel(c, this.w.rng.range(-8, 8), 9, this.w.rng.range(-8, 8), true); } } else if (this.kind === 2 && this.atk !== BA.choke) this.set(BA.tired); }
  private tooth(i: number, dmg: number, by: number) { if (!(this.bolts & 1 << i)) return; const q = this.toothAt(i); this.w.fx(FX.hit, q.x, q.y, q.z, dmg, by, 0); this.teeth[i]! -= dmg; if (this.teeth[i]! > 0) return; this.bolts &= ~(1 << i); this.w.fx(FX.tooth, q.x, q.y, q.z, i, by); const e = this.w.spawnProp(PROP.tooth, q.x, q.y, q.z), f = lookDir(this.yaw + this.w.rng.range(-.5, .5), 0); e.owner = by; this.w.vel(e, f.x * 8, 8, f.z * 8, true); this.take(this.hpMax * .03, by, q, false, true); }
  blast(x: number, y: number, z: number, R: number, dmg: number, by: number) {
    if (this.atk === BA.dying || this.atk === BA.intro) return; let best: Part | null = null, bd = 9e9; for (const p of this.parts()) { const d = Math.hypot(p.x - x, p.y - y, p.z - z) - p.r; if (d < bd) { bd = d; best = p; } } if (!best || bd > R) return; const k = 1 - Math.max(0, bd) / R * .6;
    if (this.kind === 2 && this.atk === BA.inhale) { const f = this.fwd, m = Math.hypot(this.x + f.x * 4.6 - x, 1.8 - y, this.z + f.z * 4.6 - z); if (m < 4) { this.set(BA.choke); this.take(dmg * 7, by, { x: this.x + f.x * 5, y: 3, z: this.z + f.z * 5 }, false, true); return; } }
    if (this.kind === 2) for (let i = 0; i < TEETH; i++) { const q = this.toothAt(i); if (this.bolts & 1 << i && Math.hypot(q.x - x, q.y - y, q.z - z) < R * .7) this.tooth(i, dmg * .8, by); } this.take(dmg * k * Math.max(.5, Math.min(1.2, best.k)), by, best, false, best.k > 1.3);
  }

  // ------------------------------------------------------------ attacks
  private smash(x: number, z: number, r: number, dmg: number, ring: boolean) { const y = groundAt(this.w.level, x, z); this.w.fx(FX.slam, x, y, z, this.kind, r / 3); for (const p of this.w.up) { const a = p.mv.x - x, b = p.mv.z - z, l = Math.hypot(a, b) || 1; if (l < r && p.mv.y < y + 2.6) this.w.hurt(p, dmg, a / l * 11, 7, b / l * 11, .5); } for (const e of this.w.ents) if (e.kind !== EK.proj && Math.hypot(e.x - x, e.z - z) < r + 1.5) this.w.vel(e, 0, 6, 0); if (ring) this.rings.push({ x, z, r: 1, hit: new Set() }); }
  private ringsTick(speed: number, dmg: number, far: number) { for (const g of [...this.rings]) { g.r += speed * DT; if (g.r > far) { this.rings.splice(this.rings.indexOf(g), 1); continue; } for (const p of this.w.up) { const d = Math.hypot(p.mv.x - g.x, p.mv.z - g.z); if (Math.abs(d - g.r) < .5 && p.mv.ground && !g.hit.has(p.id)) { g.hit.add(p.id); if (this.w.hurt(p, dmg, 0, 6, 0)) p.shock = .6; } } if (Math.round(g.r * 2) !== Math.round((g.r - speed * DT) * 2)) this.w.fx(FX.shock, g.x, groundAt(this.w.level, g.x, g.z), g.z, -g.r); } }
  /** `box` is for the container: how far past its sides and its face it still hurts. */
  private bump(r: number, dmg: number, k: number, box = 0) { const f = this.fwd; for (const p of this.w.up) { const a = p.mv.x - this.x, b = p.mv.z - this.z, l = Math.hypot(a, b) || 1, ahead = a * f.x + b * f.z; if ((box ? ahead < 3.2 + box && ahead > -4.1 - box && Math.abs(b * f.x - a * f.z) < 1.62 + box : l < r) && p.mv.y < this.y + 3 && !this.hitOnce.has(p.id)) { this.hitOnce.add(p.id); this.w.hurt(p, dmg, a / l * k, 8, b / l * k, .5); } else if (!box && l < r * .8) this.w.knock(p, a / l * 2, 0, b / l * 2); } }
  private walk(yaw: number, sp: number) { const f = lookDir(yaw, 0), A = this.w.level.arena; this.x += f.x * sp * DT; this.z += f.z * sp * DT; const dx = this.x - A.x, dz = this.z - A.z, d = Math.hypot(dx, dz); let out = false; if (d > A.r - 1.5) { this.x = A.x + dx / d * (A.r - 1.5); this.z = A.z + dz / d * (A.r - 1.5); out = true; }
    for (const o of this.kind || this.phase === 2 ? [0] : [1.9, 0, -2.4]) { const g = this.fwd, h = keepOut(this.w.level, this.x + g.x * o, this.y, this.z + g.z * o, this.phase === 2 ? 1.1 : 1.35); this.x += h.x; this.z += h.z; if (h.x * f.x + h.z * f.z < -.02) out = true; } /* containers and the wreck stop it as they stop you */ this.y += (floorAt(this.w.level, this.x, this.z, 1, this.y + 1.5) - this.y) * .2; return out; }

  tick() {
    const p = this.target(); this.t += DT; const T = this.t;
    if (this.atk === BA.dying) { if (T > 4.2 && !this.done) { this.done = true; this.onDead(); } return; } if (!p) { this.alone += DT; if (this.alone > 14) this.fled = true; } else this.alone = 0; if (this.atk === BA.intro) { this.aim(p, 3); this.aux = clamp(T / 1.5, 0, 1); if (T > 2.6) this.set(this.kind === 1 ? BA.sink : this.kind === 0 ? BA.walk : BA.idle); return; }
    if (this.kind === 0) this.crab(p, T); else if (this.kind === 1) this.eel(p, T); else this.chair(p, T);
  }
  private crab(p: Player | null, T: number) {
    const w = this.w, bare = this.phase === 2, d = p ? Math.hypot(p.mv.x - this.x, p.mv.z - this.z) : 99; this.ringsTick(8.5, 14, 11);
    switch (this.atk) {
      case BA.walk: this.aim(p, bare ? 5 : 2.4); if (d > (bare ? 3 : 5)) this.walk(this.yaw, bare ? 6.2 : 3.4 + this.phase); this.bump(1.6, 6, 6, bare ? 0 : .15); if (T > (bare ? .75 : 1.25) && p) { if (this.count >= (bare ? 4 : 3)) { this.count = 0; this.set(BA.tired); break; } this.count++; const o = bare ? [BA.slamTell, BA.chargeTell] : this.phase ? [BA.spinTell, BA.slamTell, BA.throwTell, BA.chargeTell] : [BA.slamTell, BA.chargeTell]; let a = d < 6.5 ? BA.slamTell : BA.chargeTell as number; if (w.rng.next() < .55) a = w.rng.pick(o); if (a === this.last && o.length > 2) a = w.rng.pick(o); this.last = a; this.set(a); } break;
      case BA.slamTell: this.aim(p, 3); if (T < .55 && p) { const A = w.level.arena, dx = p.mv.x - A.x, dz = p.mv.z - A.z, k = Math.min(1, (A.r - 1.5) / (Math.hypot(dx, dz) || 1)); this.tx = A.x + dx * k; this.tz = A.z + dz * k; } if (T > (bare ? .65 : .9)) { this.set(BA.slam); const f = this.fwd, r = bare ? 1.6 : 4; if (bare) { this.smash(this.tx, this.tz, 2.4, 14, false); this.x = lerp(this.x, this.tx, .7); this.z = lerp(this.z, this.tz, .7); } else this.smash(this.x + f.x * r, this.z + f.z * r, 3.5, 20, this.phase > 0); } break;
      case BA.slam: if (T > .7) this.set(BA.walk); break;
      case BA.chargeTell: this.aim(p, T < .6 ? 5 : .5); if (T > .95) this.set(BA.charge); break;
      case BA.charge: { const out = this.walk(this.yaw, bare ? 15 : 14); this.bump(1.9, 20, 14, bare ? 0 : .3); if (T > 1.15 || out) { if (out && T > .15) { this.smash(this.x, this.z, 2.5, 8, false); this.set(BA.tired); this.count = 0; } else this.set(BA.walk); /* a run that starts against a wall is no run at all */ } break; }
      case BA.spinTell: if (T > 1) this.set(BA.spin); break;
      case BA.spin: { this.yaw += 15 * DT; if (p) { const a = yawTo(p.mv.x - this.x, p.mv.z - this.z); this.walk(a, 6); } if (T % 1 < DT) this.hitOnce.clear(); this.bump(3.5, 16, 16); if (T > 4) { this.count = 0; this.set(BA.tired); } break; }
      case BA.throwTell: this.aim(p, 4); if (T > .9 && p) { for (let i = 0; i < 2 + w.active.length; i++) { const q = w.rng.pick(w.up), c = w.spawnProp(w.rng.next() < .3 ? PROP.barrel : PROP.crate, this.x + (i - 1) * 1.1, this.y + 4.2, this.z), t = .95 + i * .12; c.ttl = 14; w.vel(c, (q.mv.x - c.x) / t, 18 * t / 2 - 2.5 / t, (q.mv.z - c.z) / t, true); c.data = 1; } this.set(BA.slam); } break;
      case BA.burst: if (T > 1.3) this.set(BA.walk); break;
      case BA.tired: if (T > (bare ? 2.4 : 3.8)) this.set(BA.walk); break;
    }
    for (const c of w.ents) if (c.kind === EK.prop && c.data === 1) { if (c.age > 3) c.data = 0; for (const q of w.up) if (Math.hypot(c.x - q.mv.x, c.y - q.mv.y - .9, c.z - q.mv.z) < 1.05 && Math.hypot(c.vx, c.vy, c.vz) > 5) { c.data = 0; w.hurt(q, 13, c.vx * .6, 5, c.vz * .6, .4); } }
  }
  private eel(p: Player | null, T: number) {
    const w = this.w, H = w.level.holes, ph = this.phase; this.ringsTick(9.5, 16, 15);
    switch (this.atk) {
      case BA.sink: this.aux = clamp(1 - T / .7, 0, 1); if (T > .8) { this.aux = 0; this.set(BA.under); } break;
      case BA.under: if (T > (ph === 2 ? .35 : .7)) { let b = this.hole, bd = 1e9; H.forEach((h, i) => { const d = (p ? Math.hypot(h.x - p.mv.x, h.z - p.mv.z) : 5) + w.rng.range(0, 9); if (i !== this.hole && d < bd) { bd = d; b = i; } }); this.hole = b; this.x = H[b]!.x; this.z = H[b]!.z; this.y = .85; if (p) { this.tx = p.mv.x; this.tz = p.mv.z; } this.set(BA.bubble); } break;
      case BA.bubble: if (T > (ph ? .85 : 1.15)) { w.fx(FX.splash, this.x, 0, this.z, 3); for (const q of w.up) if (Math.hypot(q.mv.x - this.x, q.mv.z - this.z) < 3) w.hurt(q, 12, 0, 12, 0, .4); if (ph === 2 && this.count % 2 === 0) { let b = this.hole; while (b === this.hole) b = w.rng.int(H.length); this.tx = H[b]!.x; this.tz = H[b]!.z; this.bolts = b; this.set(BA.leap); } else this.set(BA.up); this.count++; } break;
      case BA.leap: { const h = eelHead(this); for (const q of w.up) if (Math.hypot(q.mv.x - h.x, q.mv.y + .9 - h.y, q.mv.z - h.z) < 1.7) w.hurt(q, 18, 0, 9, 0, .4); if (T > 1.25) { this.hole = this.bolts; this.smash(this.tx, this.tz, 3.4, 14, true); this.x = this.tx; this.z = this.tz; this.aux = 0; this.set(BA.under); } break; }
      case BA.up: this.aux = clamp(T / .5, 0, 1); if (p) { this.tx = lerp(this.tx, p.mv.x, .08); this.tz = lerp(this.tz, p.mv.z, .08); } if (T > (ph ? .8 : 1.2)) this.set(BA.biteTell); break;
      case BA.biteTell: if (p && T < .5) { this.tx = lerp(this.tx, p.mv.x, .2); this.tz = lerp(this.tz, p.mv.z, .2); } if (T > (ph === 2 ? .6 : .75)) this.set(BA.bite); break;
      case BA.bite: { const h = eelHead(this); if (T < .4) for (const q of w.up) if (!this.hitOnce.has(q.id) && Math.hypot(q.mv.x - h.x, q.mv.y + .8 - h.y, q.mv.z - h.z) < 1.9) { this.hitOnce.add(q.id); w.hurt(q, 24, (q.mv.x - this.x) * .8, 7, (q.mv.z - this.z) * .8, .5); } if (T > .17 && !this.hitOnce.has(-1)) { this.hitOnce.add(-1); this.smash(h.x, h.z, 1.6, 10, ph > 0); } if (T > 1.1) { this.tired++; if (this.tired >= (ph === 2 ? 2 : 3)) { this.tired = 0; this.set(BA.tired); } else this.set(w.rng.next() < .55 ? BA.biteTell : BA.sink); } break; }
      case BA.tired: if (T > 4) this.set(BA.sink); break;
    }
  }
  private chair(p: Player | null, T: number) {
    const w = this.w, f = this.fwd; this.y = -.4; if (([BA.idle, BA.chompTell, BA.inhaleTell, BA.fireTell, BA.fire] as number[]).includes(this.atk)) this.aim(p, this.atk === BA.idle ? 1.6 : .8);
    switch (this.atk) {
      case BA.idle: if (T > (this.phase ? 1 : 1.6) && p) { this.count++; if (this.count % 5 === 0) { this.set(BA.belch); break; } const o = [BA.chompTell, BA.fireTell, BA.inhaleTell] as number[]; let a = this.count % 3 === 0 ? BA.inhaleTell as number : w.rng.pick(o); if (a === this.last) a = o[(o.indexOf(a) + 1) % 3]!; this.last = a; this.tx = p.mv.x; this.tz = p.mv.z; this.set(a); } break;
      case BA.chompTell: if (p && T < .8) { const a = p.mv.x - this.x, b = p.mv.z - this.z, l = Math.hypot(a, b) || 1, r = clamp(l, 11, 17); this.tx = this.x + a / l * r; this.tz = this.z + b / l * r; } if (T > 1.15) { this.set(BA.chomp); } break;
      case BA.chomp: if (T > .24 && !this.hitOnce.has(-1)) { this.hitOnce.add(-1); this.smash(this.tx, this.tz, 4.1, 32, false); w.fx(FX.chomp, this.tx, 1, this.tz, 2); } if (T > 1.2) this.set(this.phase && w.rng.next() < .45 ? BA.chompTell : BA.idle); break;
      case BA.fireTell: if (T > .9) this.set(BA.fire); break;
      case BA.fire: { const n = 4 + this.phase * 2 + w.active.length; if (this.hitOnce.size < n && T > this.hitOnce.size * .22) { this.hitOnce.add(100 + this.hitOnce.size); const q = w.up.length ? w.rng.pick(w.up) : null; if (q) { const e = w.mk(EK.proj, PROJ.spit, this.x + f.x * 3, 5.5, this.z + f.z * 3, .35), tx = q.mv.x + w.rng.range(-3, 3), tz = q.mv.z + w.rng.range(-3, 3), t = 1.35; e.size = 2.2; e.vx = (tx - e.x) / t; e.vz = (tz - e.z) / t; e.vy = (q.mv.y - e.y) / t + 13 * t / 2; e.ttl = 5; e.data = 20; w.fx(FX.spit, e.x, e.y, e.z, 2); } } if (T > n * .22 + .8) this.set(BA.idle); break; }
      case BA.inhaleTell: if (T > 1.1) this.set(BA.inhale); break;
      case BA.inhale: {
        const mx = this.x + f.x * 5, mz = this.z + f.z * 5; for (const q of w.up) { const a = mx - q.mv.x, b = mz - q.mv.z, l = Math.hypot(a, b) || 1, dot = (-a * f.x - b * f.z) / l; if (l > 24 || dot < .35) continue; const k = (this.phase === 2 ? 40 : 34) * (1.25 - l / 24) * DT; q.mv.vx += a / l * k; q.mv.vz += b / l * k; if (l < 2.9) { if (w.hurt(q, 34)) { q.hurtT = 1.2; w.knock(q, f.x * 20, 13, f.z * 20, .6); w.fx(FX.chomp, mx, 2, mz, 2); } } }
        for (const e of w.ents) if (e.body && !(e.flags & 1)) { const a = mx - e.x, b = mz - e.z, l = Math.hypot(a, b) || 1; if (l > 24 || (-a * f.x - b * f.z) / l < .3) continue; w.vel(e, a / l * 26 * DT, (2.2 - e.y) * 2 * DT, b / l * 26 * DT); if (l < 2.6) { if (e.kind === EK.proj) w.fizzGo(e); else if (e.kind === EK.prop && e.sub === PROP.barrel) { e.flags |= 2; e.ttl = Math.min(e.ttl, .02); e.owner = w.up[0]?.id ?? 0; } else if (e.sub !== PROP.tooth || e.kind === EK.fish) { w.remove(e); this.hp = Math.min(this.hpMax, this.hp + this.hpMax * .002); w.fx(FX.chomp, mx, 2, mz, 2); } } }
        if (T > 4) this.set(BA.idle); break;
      }
      case BA.belch: if (T > .7 && !this.hitOnce.has(-1)) { this.hitOnce.add(-1); w.fx(FX.roar, this.x, 3, this.z, 2); const n = 1 + Math.ceil(w.active.length / 2); for (let i = 0; i < n; i++) { const e = w.spawnFish(w.rng.pick([0, 1, 10]), this.x + f.x * 6, 4, this.z + f.z * 6, 1.1), a = this.yaw + w.rng.range(-.6, .6), g = lookDir(a, 0); w.vel(e, g.x * 11, 8, g.z * 11, true); } if (w.ents.filter(e => e.sub === PROP.barrel && e.kind === EK.prop).length < 3) { const e = w.spawnProp(PROP.barrel, this.x + f.x * 6, 4, this.z + f.z * 6); w.vel(e, f.x * 12, 8, f.z * 12, true); } } if (T > 1.5) this.set(BA.idle); break;
      case BA.choke: if (T > 4.5) this.set(BA.idle); break; case BA.tired: if (T > 3.5) this.set(BA.idle); break;
    }
    for (const q of w.up) { const a = q.mv.x - this.x, b = q.mv.z - this.z, l = Math.hypot(a, b) || 1; if (l < 6 && this.atk !== BA.inhale) w.knock(q, a / l * 1.5, 0, b / l * 1.5); }
  }
  snap(): BossSnap { return { kind: this.kind, phase: this.phase, atk: this.atk, hp: this.hp / this.hpMax, t: this.t, x: this.x, y: this.y, z: this.z, yaw: this.yaw, tx: this.tx, tz: this.tz, aux: clamp(this.aux, 0, 1), bolts: this.bolts }; }
}
