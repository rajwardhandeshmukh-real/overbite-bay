// What a fish does once it is on land and annoyed. One small brain per species.
import { AI, DT, EF, EK, FX, GRAV, PROJ, SPECIES } from '../shared/content.ts';
import { clamp, lookDir, qrot, wrapAngle, yawTo, type Rng, type V3 } from '../shared/math.ts';
import { blocked, floorAt, P_HEIGHT, P_RADIUS } from '../shared/move.ts';
import { groundAt, slopeAt } from '../shared/terrain.ts';
import { clearSky, launchTo, type Ent, type Player, type World } from './world.ts';

/** mode 0 = flopping about, not dangerous, small ones can be picked up. Other modes depend on the species. */
export interface FishState { mode: number; t: number; dazed: number; cool: number; yaw: number; angry: number; n: number; loot: number; side: number; hop: number; sea: number; lost: number; /** Seconds without a way to you, seconds in one spot, and that spot. */ shut: number; still: number; /** Lying still on the ground, until something wakes it. */ rest: boolean; sx: number; sz: number; /** The last jump hit something: get some room first. How many did, one after another. */ cramped: boolean; tries: number; /** Hits so far, and the tick of the first one. */ hits: number; first: number; leap: { t: number; T: number; up: number; vx: number; vy: number; vz: number } | null }
export const newFish = (r: Rng): FishState => ({ mode: 0, t: 0, dazed: .8, cool: r.range(.4, 1.2), yaw: r.range(-3, 3), angry: 0, n: 0, loot: 0, side: r.next() < .5 ? -1 : 1, hop: r.range(.1, .4), sea: 0, lost: 0, shut: 0, still: 0, rest: false, sx: 0, sz: 0, cramped: false, tries: 0, hits: 0, first: 0, leap: null });
/** How far a fish will come after you, and how long it looks for you before it gives up and goes home. */
const CHASE = 60, GIVE_UP = 20, SHUT = 2.4;

export function fishThink(w: World, e: Ent): void {
  const F = e.fish!, s = SPECIES[e.sub]!, floor = w.onFloor(e, .2), held = (e.flags & EF.held) !== 0; F.t += DT; F.cool -= DT; F.angry = Math.max(0, F.angry - DT);
  const foe = w.nearest(e.x, e.z, CHASE); F.lost = foe ? 0 : F.lost + DT; if (e.wet > .3 && !held) { inSea(w, e, F, foe); return; } F.sea = 0;
  if (held) { F.hop -= DT; if (F.hop <= 0) { F.hop = .18; const k = 6; e.tail?.setAngvel({ x: w.rng.range(-k, k), y: w.rng.range(-k * 2, k * 2), z: 0 }, true); } return; }
  if (F.leap) { const J = F.leap; J.t += DT; if (F.dazed > 0 || J.t > J.T || J.t > J.T * .8 && floor) { F.leap = null; w.solid(e, 'all'); F.dazed = Math.max(F.dazed, .35); F.cramped = Math.hypot(e.x - F.sx, e.z - F.sz) < Math.hypot(J.vx, J.vz) * (J.T - J.up) * .4; F.tries = F.cramped ? F.tries + 1 : 0; } else { const k = J.t < J.up ? 0 : 1; w.heavy(e); w.vel(e, J.vx * k, J.vy - GRAV * J.t, J.vz * k, true); w.face(e, yawTo(J.vx, J.vz), 9, clamp((J.vy - GRAV * J.t) * .12, -1.1, 1.1)); return; } }
  if (F.dazed > 0) { F.dazed -= DT; F.mode = 0; flop(w, e, F, floor, .55); return; }
  const p = foe; if (!p) { F.mode = 0; w.heavy(e); toSea(w, e, F, floor, s.speed); return; }
  if (Math.floor(F.t * 5) !== Math.floor((F.t - DT) * 5)) {
    if (sees(w, e, p.mv) && !(p.mv.ground && p.mv.y > e.y + 1.5 && Math.hypot(p.mv.x - e.x, p.mv.z - e.z) < 7)) { F.shut = 0; if (Math.hypot(e.x - F.sx, e.z - F.sz) > .8 || s.ai === AI.spit || s.ai === AI.fly || Math.hypot(p.mv.x - e.x, p.mv.z - e.z) < 4.5) { F.sx = e.x; F.sz = e.z; F.still = 0; } else if ((F.still += .2) > 2.6 && floor) { F.still = 0; if (!leap(w, e, F, p)) room(w, e, F); return; } /* caught on something small: over it */ } else { if (!F.shut || Math.hypot(e.x - F.sx, e.z - F.sz) > 2.5) { F.sx = e.x; F.sz = e.z; F.still = 0; } F.shut += .2; F.still += .2; if ((F.still > SHUT || F.shut > 6 && !F.loot) && (floor || s.ai === AI.fly || F.still > 3.4)) { F.still = SHUT - .3; F.shut = 5.8; F.sx = e.x; F.sz = e.z; if (F.cramped || !leap(w, e, F, p)) room(w, e, F); return; } }
  }
  const dx = p.mv.x - e.x, dz = p.mv.z - e.z, d = Math.hypot(dx, dz), want = yawTo(dx, dz), ax = qrot(e.q, { x: 0, y: 0, z: 1 }), near = clamp(dx * ax.x + dz * ax.z, -e.half, e.half), gap = Math.hypot(dx - ax.x * near, dz - ax.z * near) - e.r - P_RADIUS - Math.max(0, .7 * e.r - .06 * s.len * e.size) /* a big one's nose sticks out further */, touch = gap < .12 && p.mv.y < e.y + e.r + .3 && p.mv.y + P_HEIGHT > e.y - e.r, bite = (dmg: number, k: number, up: number) => { const l = d || 1; if (w.hurt(p, dmg, dx / l * k, up, dz / l * k, k > 9 ? .55 : 0)) { w.fx(FX.chomp, e.x, e.y, e.z, -1); return true; } return false; };
  e.flags &= ~(EF.angry | EF.shock);
  switch (s.ai) {
    case AI.flop: F.mode = 0; flop(w, e, F, floor, 1, p); if (touch && F.cool < 0) { F.cool = 1.1; bite(s.dmg, 3, 2); } break;
    case AI.hop:
      if (floor && F.cool < 0) { F.cool = w.rng.range(.75, 1.3); const T = clamp(d / 7.5, .35, .85), v = 18 * T / 2 + .6; F.mode = 1; F.yaw = want; w.vel(e, dx / T * .92, v, dz / T * .92, true); w.fx(FX.bounce, e.x, e.y, e.z, 0); } else if (floor && F.cool < .3) w.face(e, want, 9, .5); if (!floor) w.face(e, Math.hypot(e.vx, e.vz) > 1 ? yawTo(e.vx, e.vz) : want, 8, clamp(e.vy * .09, -.8, .8)); if (touch && !floor) bite(s.dmg, 5, 3.5); break;
    case AI.bounce: { const big = e.flags & EF.puffed ? 1 : 0; F.mode = 1; if (floor && F.cool < 0) { F.cool = .32; const l = d || 1, k = 2.6 + big * 1.6; w.vel(e, dx / l * k + w.rng.range(-1.5, 1.5), 6.2 + big * 4.2, dz / l * k + w.rng.range(-1.5, 1.5), true); w.fx(FX.bounce, e.x, e.y, e.z, 1); } w.face(e, want, 5); if (touch) bite(s.dmg, 8, 6); break; }
    case AI.clam: {
      const open = F.t % 3.5 > 2.15; if (F.t > 8) { F.t = 0; } if (open !== ((e.flags & EF.puffed) !== 0)) { e.flags ^= EF.puffed; if (!open) w.fx(FX.clamp, e.x, e.y, e.z, 0); } F.mode = 1; w.face(e, want, 6); if (floor && F.cool < 0) { F.cool = open ? .7 : 1; const l = d || 1; w.vel(e, dx / l * (open ? 5 : 2.6), open ? 5.2 : 3, dz / l * (open ? 5 : 2.6), true); } if (touch && open) bite(s.dmg, 6, 4); break;
    }
    case AI.charge: case AI.shark: {
      const shark = s.ai === AI.shark;
      if (F.mode === 0 || F.mode === 1) { if (F.mode === 0) { F.mode = 1; F.cool = shark ? .4 : .75; } e.flags |= EF.angry; w.face(e, want, 8); if (shark && gap < .6 && F.cool < 0) { F.cool = .9; F.n++; if (bite(s.dmg, 9, 5)) w.vel(e, dx / d * 3, 2, dz / d * 3); if (F.n >= 4) { F.mode = 3; F.cool = 2.8; F.n = 0; } } else if (shark && d < 9) run(w, e, want, s.speed * (F.n > 2 ? .7 : 1), floor); else if (F.cool < 0) { F.mode = 2; F.cool = shark ? 1.5 : 1.25; F.yaw = want; w.fx(FX.bossTell, e.x, e.y, e.z, -1); } }
      else if (F.mode === 2) { e.flags |= EF.angry; const off = wrapAngle(want - F.yaw); F.yaw += clamp(off, -.9 * DT, .9 * DT); run(w, e, F.yaw, shark ? 13 : 12.5, floor, true); if (touch) { bite(s.dmg, 13, 6.5); F.mode = 1; F.cool = 1.2; if (shark) F.n++; } const f = lookDir(F.yaw, 0), sp = Math.hypot(e.vx, e.vz); if (F.cool < .95 && sp < 4 && blocked(w.level, e.x + f.x * (e.half + e.r + .45), e.y + .1, e.z + f.z * (e.half + e.r + .45), .1)) { F.mode = 3; F.cool = 2.3; w.fx(FX.slam, e.x, e.y, e.z, -1, .4); w.vel(e, -f.x * 4, 4, -f.z * 4, true); } else if (F.cool < 0) { F.mode = 1; F.cool = .8; } }
      else { flop(w, e, F, floor, .4); if (F.cool < 0) { F.mode = 1; F.cool = .5; } } break;
    }
    case AI.thief:
      if (!F.loot) { F.mode = 1; run(w, e, want + Math.sin(F.t * 7) * .35, s.speed, floor, false, 3.4); if (touch && F.cool < 0) { F.loot = w.onSteal(1); F.cool = 1; bite(s.dmg, 4, 3); F.t = 0; w.fx(FX.steal, e.x, e.y, e.z, F.loot); if (!F.loot) F.loot = -1; /* off it goes with nothing */ } } else { F.mode = 2; e.flags |= EF.angry; const flee = F.t < 5 ? want + Math.PI + Math.sin(F.t * 2) * .7 : yawTo(e.x, e.z); run(w, e, flee, s.speed * 1.05, floor, false, 3.4); } break;
    case AI.shock:
      F.mode = 1; if (F.n) { e.flags |= EF.shock; w.face(e, want, 6); if (F.cool < 0) { F.n = 0; F.cool = 2.6; w.fx(FX.shock, e.x, e.y, e.z, 1); for (const q of w.up) if (Math.hypot(q.mv.x - e.x, q.mv.z - e.z) < 3.1 && Math.abs(q.mv.y - e.y) < 2.4 && w.hurt(q, s.dmg)) { q.shock = 1.1; w.drop(q); } } } else { run(w, e, want + Math.sin(F.t * 5) * .8, d > 2 ? s.speed : 1, floor); if (d < 4.5 && F.cool < 0) { F.n = 1; F.cool = .85; } } break;
    case AI.tank:
      F.mode = 1; if (F.n) { e.flags |= EF.angry; w.face(e, want, 4); if (F.cool < 0) { F.n = 0; F.cool = 1.7; w.fx(FX.slam, e.x, e.y - e.r, e.z, -1, .78); for (const q of w.up) { const a = q.mv.x - e.x, b = q.mv.z - e.z, l = Math.hypot(a, b); if (l < 3.15 && q.mv.y < e.y + .8) w.hurt(q, s.dmg, a / l * 11, 7, b / l * 11, .5); } } } else { const cur = heading(e); run(w, e, cur + clamp(wrapAngle(want - cur), -.5, .5), s.speed, floor); if (d < 2.9 && F.cool < 0) { F.n = 1; F.cool = .75; } } break;
    case AI.fly:
      if (F.mode === 3) { e.body?.setGravityScale(1, true); e.tail?.setGravityScale(1, true); flop(w, e, F, floor, .5); if (F.cool < 0) { F.mode = 1; F.cool = 3; } }
      else { e.body?.setGravityScale(0, true); e.tail?.setGravityScale(.2, true); if (F.mode !== 2) { F.mode = 1; const a = F.t * .95 * F.side, tx = p.mv.x + Math.cos(a) * 7.5, tz = p.mv.z + Math.sin(a) * 7.5, ty = Math.max(groundAt(w.level, e.x, e.z), p.mv.y) + 5.4 + Math.sin(F.t * 2); steer(w, e, tx, ty, tz, s.speed, 2.6); if (F.cool < 0) { F.mode = 2; F.cool = 1.5; w.fx(FX.bossTell, e.x, e.y, e.z, -2); } } else { e.flags |= EF.angry; steer(w, e, p.mv.x, p.mv.y + .9, p.mv.z, 15, 3.4); if (Math.hypot(dx, dz) < .95 && Math.abs(p.mv.y + .9 - e.y) < 1.1) { bite(s.dmg, 8, 5); F.mode = 1; F.cool = 3.4; } else if (floor) { F.mode = 3; F.cool = 1.7; w.fx(FX.land, e.x, e.y, e.z, 1, 1); } else if (F.cool < 0) { F.mode = 1; F.cool = 2.6; } } } break;
    case AI.spit:
      F.mode = 1; if (d < 7) run(w, e, want + Math.PI + .5 * F.side, s.speed, floor, false, 2.6); else if (d > 13) run(w, e, want, s.speed, floor, false, 2.6); else w.face(e, want, 7); if (F.cool < .35 && d < 18) { e.flags |= EF.angry; w.face(e, want, 9, .3); } if (F.cool < 0 && d < 18) { F.n = (F.n + 1) % 3; F.cool = F.n ? .42 : 2.1; const T = clamp(d / 13, .3, 1.2), b = w.mk(EK.proj, PROJ.spit, e.x + dx / d * .7, e.y + .35, e.z + dz / d * .7, .16); b.vx = dx / T + p.mv.vx * .3; b.vz = dz / T + p.mv.vz * .3; b.vy = (p.mv.y + 1 - b.y) / T + 13 * T / 2; b.ttl = 4; b.data = s.dmg; w.fx(FX.spit, b.x, b.y, b.z, 0); } break;
    case AI.slam:
      if (F.mode < 2) { F.mode = 1; w.face(e, want, 6); if (F.cool < .55) e.flags |= EF.angry; if (d > 7 && F.cool > .5) run(w, e, want, s.speed, floor); else if (floor && F.cool < 0) { const T = 1.05; F.mode = 2; F.cool = .35; w.vel(e, dx / T * .85, 9.6, dz / T * .85, true); } } else { w.face(e, want, 5, e.vy < 0 ? -1 : .3); if (floor && F.cool < 0) { F.mode = 1; F.cool = 2.2; w.fx(FX.slam, e.x, e.y - e.r, e.z, -1, 1.1); for (const q of w.up) { const a = q.mv.x - e.x, b = q.mv.z - e.z, l = Math.hypot(a, b) || 1; if (l < 4.45 && (q.mv.ground || l < 1.6)) w.hurt(q, s.dmg * (l < 1.8 ? 1.3 : 1), a / l * 9, 8, b / l * 9, .4); } } } break;
    case AI.fire:
      F.mode = 1; e.flags |= EF.angry; run(w, e, want + Math.sin(F.t * 3.3) * 1.1, s.speed, floor, false, 2.8); if (floor && F.hop < 0) { F.hop = .45; if (w.ents.filter(o => o.kind === EK.proj && o.sub === PROJ.fire).length < 16 && groundAt(w.level, e.x, e.z) > .3) { const f = w.mk(EK.proj, PROJ.fire, e.x, floorAt(w.level, e.x, e.z, .1, e.y + .3), e.z, .5); f.ttl = 3.6; } } F.hop -= DT; if (touch && F.cool < 0) { F.cool = 1; if (bite(s.dmg, 6, 4)) p.burn = 2.5; } break;
    case AI.bomb:
      if (F.mode === 2) { e.flags |= EF.angry; if (floor) run(w, e, want, s.speed * .6, floor); if (F.cool < 0) { const { x, y, z } = e; if (e.hitBy.length) w.kill(e, e.hitBy[0]!, {}, false, true); w.remove(e); w.explode(x, y, z, 5.4, 60, e.hitBy[0] ?? p.id, true); return; } } else { F.mode = 1; run(w, e, want, s.speed, floor, false, 2.6); if (d < 2.8 || e.hp < e.max * .35) { F.mode = 2; F.cool = 1.35; w.fx(FX.fizz, e.x, e.y, e.z, -1); } } break;
    case AI.duel:
      if (F.mode === 0 || F.mode === 1) { F.mode = 1; const a = want + F.side * 1.35; if (d > 8) run(w, e, want, s.speed * .7, floor); else run(w, e, a, s.speed * .45, floor); w.face(e, want, 9); if (F.cool < 0 && d < 10) { F.mode = 2; F.cool = .5; F.yaw = want; w.fx(FX.bossTell, e.x, e.y, e.z, -1); } }
      else if (F.mode === 2) { e.flags |= EF.angry; w.face(e, want, 12); F.yaw = want; if (F.cool < 0) { F.mode = 3; F.cool = .5; const f = lookDir(F.yaw, 0); w.vel(e, f.x * 18, 1.5, f.z * 18, true); } }
      else if (F.mode === 3) { e.flags |= EF.angry; w.face(e, F.yaw, 12); if (touch) bite(s.dmg, 10, 5); if (F.cool < 0) { F.n++; if (F.n >= 3) { F.n = 0; F.mode = 4; F.cool = 2.4; w.vel(e, 0, 0, 0, true); w.fx(FX.clamp, e.x, e.y, e.z, 1); } else { F.mode = 2; F.cool = .4; } } }
      else { w.face(e, F.yaw, 10, -1.1); if (F.cool < 0) { F.mode = 1; F.cool = 1; w.vel(e, 0, 5, 0); } } break;
  }
}
/** In the sea it is not beaten, only wet. It comes for you if you are swimming, and jumps back out if you are not. It goes home when there is nobody left standing. */
function inSea(w: World, e: Ent, F: FishState, p: Player | null) {
  const s = SPECIES[e.sub]!; F.sea += DT; e.flags &= ~(EF.angry | EF.shock); F.dazed = 0; w.heavy(e); if (!p) { if (F.lost > (w.up.length ? GIVE_UP : 1.5)) { w.fx(FX.splash, e.x, 0, e.z, 1); w.remove(e); } return; }
  const dx = p.mv.x - e.x, dz = p.mv.z - e.z, d = Math.hypot(dx, dz) || 1, wade = p.mv.swim || w.depth(p.mv.x, p.mv.z) > .9 && p.mv.y < .2;
  if (wade && d < 26) { const back = F.cool > .5 ? -1 : 1, v = Math.max(5, s.speed * .9); if (back < 0) F.sea = 0; e.flags |= EF.angry; const yaw = around(w, e, F, yawTo(dx * back, dz * back)), f = lookDir(yaw, 0); w.face(e, yaw, 8); w.vel(e, (f.x * v - e.vx) * .09, 0, (f.z * v - e.vz) * .09); if (d < e.r + e.half + .8 && Math.abs(p.mv.y + .9 - e.y) < 1.5 && F.cool < 0) { F.cool = 1.7; if (w.hurt(p, s.dmg, dx / d * 4, 1, dz / d * 4)) w.fx(FX.chomp, e.x, e.y, e.z, -1); } return; }
  w.face(e, yawTo(dx, dz), 6, .3); if (F.sea < (F.loot ? 3 : 1.1)) return; const out = clearSky(w, e); if (out && (out.x !== e.x || out.z !== e.z) && F.sea < 4) { const yaw = yawTo(out.x - e.x, out.z - e.z), f = lookDir(yaw, 0); w.face(e, yaw, 8); w.vel(e, (f.x * 5 - e.vx) * .1, 0, (f.z * 5 - e.vz) * .1); return; } /* out from under the pier first */ const o = e.owner, l = F.loot; w.fx(FX.splash, e.x, 0, e.z, 2); launchTo(w, e, p, 0); e.owner = o; F.loot = l; F.sea = 0; e.wet = 0; F.dazed = Math.min(F.dazed, 1.9); F.cool = .3;
}
/** Swimming round the boat, posts and rocks: the first free direction on the side it is already going round. */
function around(w: World, e: Ent, F: FishState, yaw: number) {
  const L = w.level, r = e.r * .7, reach = e.r + e.half + .9, free = (a: number) => { const f = lookDir(a, 0); for (let d = .5; d <= reach; d += .3) if (blocked(L, e.x + f.x * d, e.y + .1, e.z + f.z * d, r)) return false; return true; };
  if (free(yaw)) return yaw; for (let k = 0; k < 2; k++) { for (const o of [.45, .9, 1.35, 1.8, 2.3]) if (free(yaw + o * F.side)) return yaw + o * F.side; F.side = -F.side; } return yaw + Math.PI;
}
const sees = (w: World, o: V3, m: V3) => { const x = m.x - o.x, y = m.y + 1.4 - (o.y + .1), z = m.z - o.z, l = Math.hypot(x, y, z) || 1; return w.ray({ x: o.x, y: o.y + .1, z: o.z }, { x: x / l, y: y / l, z: z / l }, l).t > l - .3; };
/** A hop towards wherever there is most space. */
function room(w: World, e: Ent, F: FishState) {
  let b = 0, bd = -1; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + F.t, f = lookDir(a, 0), t = w.ray({ x: e.x, y: e.y + .15, z: e.z }, f, 5).t + w.rng.next() * .8; if (t > bd) { bd = t; b = a; } } const f = lookDir(b, 0), v = clamp(bd * 1.3, 1.5, 4.5); F.cramped = false; w.heavy(e); w.vel(e, f.x * v, 4.2, f.z * v, true); F.dazed = .55; F.still = SHUT - .3;
}
/** Shut in behind something, or you are up where it cannot reach: finds a jump that touches nothing on the way (straight up first, if it has to) and ends in view of you, or at least nearer. */
function leap(w: World, e: Ent, F: FishState, p: Player): boolean {
  const L = w.level, G = GRAV, dx = p.mv.x - e.x, dz = p.mv.z - e.z, d = Math.hypot(dx, dz), want = yawTo(dx, dz), y0 = e.y + .1, R = e.r * 1.05; let bs = 1e9; const J = { t: 0, T: 0, up: 0, vx: 0, vy: 0, vz: 0 };
  for (const a of [0, .4, -.4, .8, -.8, 1.3, -1.3, 1.9, -1.9, 2.5, -2.5, Math.PI]) for (const r of [clamp(d - 1.6, 2.2, 13), 8, 5, 3]) {
    const f = lookDir(want + a, 0), x = e.x + f.x * r, z = e.z + f.z * r, g = floorAt(L, x, z, .2, p.mv.y + 1) + e.r + .1; if (g < .5) continue; const s = (sees(w, { x, y: g + .1, z }, p.mv) ? 0 : w.ray({ x, y: g, z }, { x: 0, y: 1, z: 0 }, 9).t < 9 ? 50 : 20) + Math.hypot(p.mv.x - x, p.mv.z - z) + Math.abs(p.mv.y + .4 - g) * 2 + Math.abs(a); if (s >= bs) continue; let ok = false;
    for (const h of [.7, 1.4, 2.4, 4, 6.5]) { if (ok) break; const vy = Math.sqrt(2 * G * (Math.max(y0, g) + h - y0)), T = vy / G + Math.sqrt(2 * (Math.max(y0, g) + h - g) / G);
      for (const k of [0, .4, .8]) { const up = vy / G * k, vx = (x - e.x) / (T - up), vz = (z - e.z) / (T - up), sx = f.z * R, sz = -f.x * R; let q = { x: e.x, y: y0, z: e.z }; ok = true;
        for (let i = 1; i <= 10 && ok; i++) { const t = T * i / 10, m = Math.max(0, t - up), n = { x: e.x + vx * m, y: y0 + vy * t - G * t * t / 2, z: e.z + vz * m }, l = Math.hypot(n.x - q.x, n.y - q.y, n.z - q.z) || 1, u = { x: (n.x - q.x) / l, y: (n.y - q.y) / l, z: (n.z - q.z) / l }; for (const [ox, oy, oz] of [[0, 0, 0], [0, -R, 0], [0, R, 0], [sx, 0, sz], [-sx, 0, -sz]] as const) if (ok && !(oy < 0 && (i === 1 || i === 10)) && w.ray({ x: q.x + ox, y: q.y + oy, z: q.z + oz }, u, l).t < l - .02) ok = false; q = n; }
        if (ok) { Object.assign(J, { T, up, vx, vy, vz }); bs = s; break; } } } }
  if (bs > 1e8) return false; F.leap = J; F.mode = 0; e.air = .1; if (F.tries > 1) w.solid(e, 'none'); /* wedged between two ribs: it wriggles through */ w.fx(FX.bounce, e.x, e.y, e.z, 1); return true;
}
const heading = (e: Ent) => { const f = qrot(e.q, { x: 0, y: 0, z: 1 }); return yawTo(f.x, f.z); };
/** Thrash: alternating kicks through nose and tail, which the joint turns into a real flop. */
function flop(w: World, e: Ent, F: FishState, floor: boolean, k: number, p?: Player) {
  F.hop -= DT; if (F.hop > 0) return; F.hop = w.rng.range(.16, .5) / k; if (!floor || !e.body) return; const c = 5 + 5 * k, s = F.side = -F.side; let vx = w.rng.range(-1.4, 1.4), vz = w.rng.range(-1.4, 1.4); if (p) { const dx = p.mv.x - e.x, dz = p.mv.z - e.z, l = Math.hypot(dx, dz) || 1; vx += dx / l * 1.8 * k; vz += dz / l * 1.8 * k; }
  w.vel(e, vx, w.rng.range(1.8, 3.6) * Math.min(1.2, k + .3), vz); e.body.setAngvel({ x: w.rng.range(-c, c), y: s * c * 1.2, z: w.rng.range(-c, c) }, true); e.tail?.setAngvel({ x: w.rng.range(-c, c), y: -s * c * 2.2, z: w.rng.range(-c, c) }, true); if (w.rng.next() < .3) w.fx(FX.bounce, e.x, e.y, e.z, 2);
}
/** Scuttle along the ground, little hops and all. */
function run(w: World, e: Ent, yaw: number, speed: number, floor: boolean, straight = false, hop = 0) {
  if (!e.body) return; if (!straight) { const f = lookDir(yaw, 0), a = e.r + e.half + .7, x = e.x + f.x * a, z = e.z + f.z * a; if (blocked(w.level, x, Math.min(Math.max(e.y + .25, groundAt(w.level, x, z) + .3), e.y + .25 + a), z, .15)) yaw += 1.1 * e.fish!.side; } /* a hill is not a wall */ const f = lookDir(yaw, 0), hill = floor ? slopeAt(w.level, e.x, e.z) : null; w.face(e, yaw, 10, hill ? Math.atan(hill.x * f.x + hill.z * f.z) : clamp(e.vy * .05, -.4, .4)); if (!floor) return; const k = .16, v = e.body.linvel(), ty = hop && w.rng.next() < .2 ? hop : v.y; for (const b of [e.body, e.tail]) if (b) { const u = b.linvel(); b.setLinvel({ x: u.x + (f.x * speed - u.x) * k, y: ty, z: u.z + (f.z * speed - u.z) * k }, true); }
}
function steer(w: World, e: Ent, x: number, y: number, z: number, speed: number, k: number) { const dx = x - e.x, dy = y - e.y, dz = z - e.z, l = Math.hypot(dx, dy, dz) || 1, a = Math.min(1, k * DT); w.vel(e, (dx / l * speed - e.vx) * a, (dy / l * speed - e.vy) * a, (dz / l * speed - e.vz) * a); w.face(e, yawTo(e.vx, e.vz), 7, clamp(e.vy * .08, -1, 1)); }
function toSea(w: World, e: Ent, F: FishState, floor: boolean, speed: number) { flop(w, e, F, floor, .8); if (floor && e.body) { const l = Math.hypot(e.x, e.z) || 1; run(w, e, yawTo(e.x / l, e.z / l), Math.min(5, speed), floor, false, 3); } }
