// Twelve fish, twelve ways to ruin an afternoon.
import { DT, EF, EK, FX, PROPS, SP, SPECIES } from '../shared/content.ts';
import { clamp, distXZ, type Rng } from '../shared/math.ts';
import { floorAt } from '../shared/move.ts';
import type { Ent, World } from './world.ts';

export interface FishState { daze: number; stun: number; calm: number; t: number; hop: number; dir: number; power: number; mode: number; prey: number; loot: number }
export const newFishState = (r: Rng): FishState => ({ daze: 0, stun: 0, calm: 0, t: 0, hop: r.range(.2, .7), dir: r.range(0, 6.28), power: 0, mode: 0, prey: 0, loot: 0 });
export const FUSE_CYCLE = 4.2, FUSE_WARN = 1.1, FUSE_R = 3.1;

/** Species reactions to being hit. Returns how dizzy it actually gets. */
export function fishHit(w: World, e: Ent, amount: number, hit: boolean): number {
  const f = e.fish!;
  if (e.sub === SP.cod && !(e.flags & EF.mini) && hit && amount >= 12) { // there is always a smaller cod in there
    const g = (e.flags & EF.gilded) !== 0; w.fx(FX.split, e.x, e.y, e.z, e.sub); w.remove(e);
    for (let i = 0; i < 3; i++) { const a = i / 3 * 6.28 + f.dir, m = w.spawnFish(SP.cod, e.x + Math.cos(a) * .4, e.y + .3, e.z + Math.sin(a) * .4, g, true); w.kick(m, Math.cos(a) * 4, 5, Math.sin(a) * 4, true); m.owner = e.owner; }
    return 0;
  }
  if (e.sub === SP.puff && f.power > .15) { f.mode = 1; f.t = 0; f.dir = w.rng.range(0, 6.28); w.fx(FX.deflate, e.x, e.y, e.z, f.power); } // raspberry
  if (e.sub === SP.jelly) return e.vy < -.5 ? amount * 1.8 : e.vy > 2 ? amount * .5 : amount;
  if (e.sub === SP.magpie && f.loot > 0) f.loot = w.returnLoot(e);
  if (e.sub === SP.prickle) f.mode = 0;
  return amount;
}

function setRadius(e: Ent, r: number) { e.r = r; e.col?.setRadius(r); }
const vel = (e: Ent) => e.body!.linvel();

export function fishThink(w: World, e: Ent): void {
  const f = e.fish!, b = e.body!, s = SPECIES[e.sub]!, mini = !!(e.flags & EF.mini), held = e.carriers.length > 0;
  f.t += DT; e.aux2 = 0;
  if (w.stunned(e)) {
    if (!held) f.stun -= DT; else f.stun -= DT * .5; // being carried is oddly soothing
    if (e.sub === SP.puff) { f.power = Math.max(0, f.power - DT * 1.5); setRadius(e, s.r * (1 + .8 * f.power)); e.aux2 = f.power; }
    if (f.stun <= 0) { f.stun = 0; f.daze = 0; f.hop = .2; f.mode = 0; e.flags &= ~EF.stunned; e.air.stun = false; w.fx(FX.wake, e.x, e.y, e.z, e.sub); }
    return;
  }
  if (f.calm > 0) f.calm -= DT; else f.daze = Math.max(0, f.daze - DT * 7);
  const sauce = e.sauce > 0 ? .45 : 1, tied = e.tie ? .35 : 1, k = sauce * tied;
  if (held) { if (e.sub === SP.puff) { f.power = Math.min(.5, f.power); e.aux2 = f.power; } return; }
  f.hop -= DT;
  const roam = () => { const out = Math.hypot(e.x, e.z - 1) / 8; f.dir = w.rng.next() < .3 + out * .5 ? Math.atan2(1 - e.z, -e.x) + w.rng.range(-.9, .9) : w.rng.range(0, 6.28); };
  const hop = (h: number, up: number, spin = 5) => { const a = f.dir; b.setLinvel({ x: Math.cos(a) * h * k, y: up * (k < 1 ? .75 : 1), z: Math.sin(a) * h * k }, true); b.setAngvel({ x: w.rng.range(-spin, spin), y: w.rng.range(-spin, spin), z: w.rng.range(-spin, spin) }, true); e.quiet = .12; };
  const cruise = (sp: number, grip = .12) => { const v = vel(e); b.setLinvel({ x: v.x + (Math.cos(f.dir) * sp * k - v.x) * grip, y: v.y, z: v.z + (Math.sin(f.dir) * sp * k - v.z) * grip }, true); };
  switch (e.sub) {
    case SP.eel: { // no friction at all: it slithers, and rebounds off whatever it meets
      const v = vel(e), sp = Math.hypot(v.x, v.z); if (sp > .8) f.dir = Math.atan2(v.z, v.x); f.dir += Math.sin(f.t * 5) * .07; if (w.grounded(e, .25)) cruise(6.2, .05); b.setAngvel({ x: 0, y: Math.cos(f.t * 5) * 3, z: 0 }, true); if (e.sauce > 0) e.col?.setFriction(1); else e.col?.setFriction(0); break;
    }
    case SP.puff: {
      if (f.mode === 1) { f.power = Math.max(0, f.power - DT * .8); f.dir += DT * 9; b.setLinvel({ x: Math.cos(f.dir) * 8 * k, y: 2.5 + Math.sin(f.t * 14) * 3, z: Math.sin(f.dir) * 8 * k }, true); e.quiet = .1; if (f.power <= 0 || f.t > 1.4) { f.mode = 0; f.power = 0; f.t = 0; } }
      else { f.power = Math.min(1, f.power + DT / 5.5 * k); if (f.hop <= 0 && f.power < .4 && w.grounded(e)) { roam(); hop(2.2, 3.4); f.hop = w.rng.range(.7, 1.2); } }
      const p = f.power; b.setGravityScale(p > .45 ? (e.tie ? -.15 : -.1) : 1, true); if (p > .45) { const v = vel(e), up = e.tie ? 1.5 : 1.15; b.setLinvel({ x: v.x * .985 + Math.sin(f.t * .7 + f.dir) * .02, y: v.y + (up - v.y) * .03, z: v.z * .985 + Math.cos(f.t * .6) * .02 }, true); }
      setRadius(e, s.r * (1 + .8 * p)); e.aux2 = p; break;
    }
    case SP.tunny: {
      if (f.hop <= 0 && w.grounded(e)) { roam(); hop(2.1, 3.8, 2); f.hop = w.rng.range(1.3, 2); }
      e.aux2 = .5 + .5 * Math.sin(f.t * 3);
      for (const o of w.ents) if (o.kind === EK.prop && PROPS[o.sub] !== 'crate' && o.body && !o.carriers.length) { const d = Math.hypot(o.x - e.x, o.y - e.y, o.z - e.z); if (d < 8 && d > .5) { const v = vel(o), g = 26 * DT * (1 - d / 9); o.body.setLinvel({ x: v.x + (e.x - o.x) / d * g, y: v.y + (e.y - o.y) / d * g + g * .5, z: v.z + (e.z - o.z) / d * g }, true); o.quiet = Math.max(o.quiet, .05); } }
      for (const p of w.active) { const d = distXZ(p.mv, e); if (d < 5 && d > .9 && Math.abs(p.mv.y - e.y) < 3 && p.fallT <= 0) { const g = 13 * DT * (1 - d / 5.5); p.mv.vx += (e.x - p.mv.x) / d * g; p.mv.vz += (e.z - p.mv.z) / d * g; } } // the whole crew is made of metal
      break;
    }
    case SP.jelly: {
      if (w.grounded(e, .06)) { const v = vel(e); if (f.hop <= 0) { roam(); b.setLinvel({ x: Math.cos(f.dir) * 4.2 * k, y: clamp(Math.abs(v.y) + 5, 7, 11.5) * (k < 1 ? .5 : 1), z: Math.sin(f.dir) * 4.2 * k }, true); f.hop = .28; e.quiet = .08; w.fx(FX.jumpPad, e.x, e.y - e.r, e.z, 1); } } break;
    }
    case SP.wheel: {
      f.dir += (.85 + Math.sin(f.t * .9) * .5) * DT; const v = vel(e); if (f.t > 1 && Math.hypot(v.x, v.z) < 2.2 && f.hop <= 0) { f.dir += 2 + w.rng.next(); f.hop = .5; } if (w.grounded(e, .3)) cruise(8.2, .07);
      b.setRotation({ x: 0, y: Math.sin(-f.dir / 2), z: 0, w: Math.cos(-f.dir / 2) }, true); e.aux2 = clamp(Math.hypot(v.x, v.z) / 10, 0, 1);
      for (const p of w.active) if (p.hurt <= 0 && Math.hypot(v.x, v.z) > 4 && distXZ(p.mv, e) < e.r + .5 && Math.abs(p.mv.y + .4 - e.y) < .9) w.knock(p, v.x * .8, 4, v.z * .8, .5); break;
    }
    case SP.prickle: {
      if (f.mode === 1) { b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); if (f.hop <= 0) { f.mode = 0; b.setGravityScale(1, true); roam(); hop(5, 6.5); f.hop = .35; } }
      else if (f.hop <= 0) { let stuck = false; w.phys.contactPairsWith(e.col!, c => { if (!c.parent() || c.parent()!.isKinematic()) stuck = true; }); if (stuck) { f.mode = 1; b.setGravityScale(0, true); f.hop = w.rng.range(1.8, 3.4) / k; w.fx(FX.plungerHit, e.x, e.y, e.z, 9); } }
      e.aux2 = f.mode; for (const p of w.active) if (p.hurt <= 0 && Math.hypot(p.mv.x - e.x, p.mv.y + .7 - e.y, p.mv.z - e.z) < e.r + .72) { const d = Math.max(.2, distXZ(p.mv, e)); w.knock(p, (p.mv.x - e.x) / d * 6, 4, (p.mv.z - e.z) / d * 6, .35); } break;
    }
    case SP.anvil: {
      if (f.mode === 0 && f.hop <= 0 && w.grounded(e)) { roam(); hop(1.7, 7.6, 0); f.mode = 1; f.t = 0; }
      else if (f.mode === 1) { b.setAngvel({ x: 0, y: 0, z: 0 }, true); if (f.t > .25 && w.grounded(e, .2)) { f.mode = 0; f.hop = w.rng.range(2, 2.8) / k; w.fx(FX.stomp, e.x, e.y - e.r, e.z, 5); for (const p of w.active) { const d = distXZ(p.mv, e); if (p.mv.ground && d < 5 && Math.abs(p.mv.y - e.y) < 1.4) w.knock(p, (p.mv.x - e.x) / Math.max(d, .3) * 5, 6.5, (p.mv.z - e.z) / Math.max(d, .3) * 5, .45); } for (const o of w.ents) if (o !== e && o.body && !o.carriers.length && distXZ(o, e) < 5) w.kick(o, 0, 4.5, 0); } }
      e.aux2 = f.mode === 0 ? clamp(1 - f.hop / 1.2, 0, 1) : 0; break;
    }
    case SP.fuse: {
      if (f.hop <= 0 && w.grounded(e)) { roam(); hop(2.6, 3.4); f.hop = w.rng.range(.7, 1.2); }
      const c = f.t % FUSE_CYCLE; e.aux2 = clamp((c - (FUSE_CYCLE - FUSE_WARN)) / FUSE_WARN, 0, 1); if (c >= FUSE_CYCLE - FUSE_WARN && c - DT < FUSE_CYCLE - FUSE_WARN) w.fx(FX.zapWarn, e.x, e.y, e.z, FUSE_R);
      if (c < DT && f.t > 1) { w.fx(FX.zap, e.x, e.y, e.z, FUSE_R); for (const p of w.active) { const d = Math.hypot(p.mv.x - e.x, p.mv.y + .7 - e.y, p.mv.z - e.z); if (d < FUSE_R) w.knock(p, (p.mv.x - e.x) / Math.max(d, .3) * 5, 5, (p.mv.z - e.z) / Math.max(d, .3) * 5, .8); } for (const o of [...w.ents]) if (o !== e && o.fish && Math.hypot(o.x - e.x, o.y - e.y, o.z - e.z) < FUSE_R) w.daze(o, 34, e.owner); } break;
    }
    case SP.moon: {
      b.setGravityScale(.17, true); if (f.hop <= 0 && w.grounded(e, .1)) { roam(); hop(1.9, 3.9 * (k < 1 ? .5 : 1), 2); f.hop = .6; } break;
    }
    case SP.magpie: magpie(w, e, k, hop); break;
    default: if (f.hop <= 0 && w.grounded(e)) { roam(); hop(mini ? 3 : 2.7, mini ? 3.6 : w.rng.range(3.2, 4.8)); f.hop = w.rng.range(.45, .9); }
  }
}

function magpie(w: World, e: Ent, k: number, hop: (h: number, up: number, spin?: number) => void) {
  const f = e.fish!; e.aux2 = f.prey || f.loot ? 1 : 0;
  const prey = f.prey ? w.ents.find(o => o.id === f.prey) : undefined;
  if (prey?.body) { if (prey.carriers.length) f.prey = 0; else { prey.body.setLinvel({ x: (e.x - prey.x) * 14, y: (e.y + .55 - prey.y) * 14, z: (e.z - prey.z) * 14 }, true); prey.quiet = .1; } } else f.prey = 0;
  if (f.hop > 0 || !w.grounded(e)) return;
  if (f.prey || f.loot) { // run for the nearest edge and leap
    let best = 1e9, dir = f.dir; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; for (let r = 1; r < 14; r += 1) if (floorAt(w.level, e.x + Math.cos(a) * r, e.z + Math.sin(a) * r, .2, e.y + .6) === -Infinity) { if (r < best) { best = r; dir = a; } break; } }
    f.dir = dir; hop(5.2, 3); f.hop = .42; return;
  }
  let tx = 0, tz = 0, bd = 13, who: Ent | null = null, purse = false;
  for (const o of w.ents) if (o !== e && !o.carriers.length && w.winch?.ent !== o.id && ((o.kind === EK.prop && o.sub !== 2) || (o.fish && w.stunned(o) && !w.isBig(o)))) { const d = distXZ(o, e) + (o.fish ? 0 : 3); if (d < bd) { bd = d; who = o; tx = o.x; tz = o.z; } }
  for (const p of w.active) { const d = distXZ(p.mv, e) + 4; if (d < bd && p.fallT <= 0) { bd = d; who = null; purse = true; tx = p.mv.x; tz = p.mv.z; } }
  if (bd >= 13) { f.dir = w.rng.range(0, 6.28); hop(3, 3.6); f.hop = .7; return; }
  const near = Math.hypot(tx - e.x, tz - e.z);
  if (near < 1.2) { if (who) { f.prey = who.id; w.fx(FX.steal, e.x, e.y, e.z, 0); } else if (purse) { const n = w.onSteal(8); if (n > 0) { f.loot = n; w.fx(FX.steal, e.x, e.y, e.z, n); } else f.dir += 2; } f.hop = .3; }
  f.dir = Math.atan2(tz - e.z, tx - e.x); hop(Math.min(4.6, near * 2.2 + 1), 3); f.hop = .45 / Math.max(.6, k);
}
