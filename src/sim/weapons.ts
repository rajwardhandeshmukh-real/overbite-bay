// Everything in slots 2 to 7. Shots are tested against where fish were on the shooter's screen.
import RAPIER from '@dimforge/rapier3d-compat';
import { BT, DT, EK, FX, pellets, PROJ, STYLE, TRICK, upgDmg, W, WEAPONS } from '../shared/content.ts';
import { clamp, lookDir, type V3 } from '../shared/math.ts';
import { BEATS, canFire, plan, turn, working, type Works } from '../shared/reload.ts';
import { headAt, nearestOn, touch } from '../shared/reach.ts';
import { P_HEIGHT } from '../shared/move.ts';
import { BODY, bodyH, stuffAt } from '../shared/terrain.ts';
import { shotOf, type Shot } from './tricks.ts';
import type { Ent, Player, World } from './world.ts';

/** What is in a player's gun, and in the bag for it. */
const worksOf = (p: Player, id: number): Works => ({ rounds: p.ammo[id]!, seated: p.seated[id]!, ready: p.ready[id]!, spare: p.spare[id]! });
export function weaponTick(w: World, p: Player, buttons: number, down: number, up: number): void {
  const id = p.slot - 1, g = WEAPONS[id]!, use = (buttons & BT.use) !== 0, aim = (buttons & BT.aim) !== 0; if (aim && !p.sighted) p.aimT = w.tick; p.aiming = p.sighted = aim;
  if (id === W.case) { p.charge = p.aiming ? Math.min(1, p.charge + DT / .75) : p.charge > 0 && use ? p.charge : 0; if (use && p.cd <= 0) { swing(w, p, p.charge > .72); p.charge = 0; } return; }
  if (id === W.fizz) { if (use && p.cd <= 0 && p.ammo[id]! > 0) p.charge = Math.min(1, p.charge + DT / .8); if (up & BT.use && p.charge > 0) { lob(w, p, p.charge); p.charge = 0; } else if (down & BT.use && p.ammo[id]! <= 0) w.fx(FX.dry, p.mv.x, p.mv.y + 1.3, p.mv.z, p.id, id); return; }
  const G = worksOf(p, id); if (p.reloadT > 0) { if (down & BT.use && p.cd <= 0 && canFire(G) && (id === W.shred || !p.plan!.beats.length)) stopReload(p); else return; } /* between two shells, or once the magazine is home, a shot goes first, if there can be one */ if (down & BT.reload && (g.mag > 1 || p.cd <= 0) && reload(w, p, id)) return;
  if (g.mag === 1 && p.cd <= 0 && !canFire(G) && reload(w, p, id)) return; /* one shot at a time: the next one is loaded without being asked for, as long as there is one, and R does not make it any quicker */
  if (!(g.auto ? use : down & BT.use)) return; if (p.cd > 0) return; if (!canFire(G)) { const on = reload(w, p, id); if (down & BT.use || on && !G.rounds) w.fx(FX.dry, p.mv.x, p.mv.y + 1.3, p.mv.z, p.id, id); return; } /* one click for one pull, however long it is held; what was left undone is finished either way */
  if (!--p.ammo[id]!) p.ready[id] = false; p.cd = g.rate; p.shotAt = w.tick; p.again = false; p.using = true; const o = w.eye(p), shot = shotOf(w, p, id, g.mag > 1 && p.ammo[id]! <= 0 && p.seated[id]!), mul = upgDmg(w.levels[id]!), ads = p.aiming;
  if (id === W.flare) { const d = lookDir(p.yaw, p.pitch + .012), e = w.mk(EK.proj, PROJ.flare, o.x + d.x * .5, o.y + d.y * .5 - .06, o.z + d.z * .5, .1); e.vx = d.x * 44; e.vy = d.y * 44; e.vz = d.z * 44; e.ttl = 3; e.owner = p.id; e.size = mul; e.data = p.lag; e.shot = shot; e.from = o; w.fx(FX.flare, o.x, o.y, o.z, p.id); }
  else if (id === W.staple) { p.heat = Math.min(1.6, p.heat + .21); /* a round comes every five ticks, and in five ticks it cools by .18: five rounds fly straight, and at the end of a magazine it wanders about three quarters further than at the start */ const s = (ads ? .006 : .016) + p.heat * (ads ? .008 : .02); w.fx(FX.staple, o.x, o.y, o.z, p.id); shoot(w, p, o, [spread(w, p, s)], g.range, g.dmg * mul, g.kick, 1, ads, id, shot); }
  else if (id === W.shred) { w.fx(FX.shred, o.x, o.y, o.z, p.id); const l: V3[] = []; for (let i = 0; i < pellets(id); i++) l.push(spread(w, p, i ? ads ? .055 : .085 : .01)); shoot(w, p, o, l, g.range, g.dmg * mul, g.kick, 1, ads, id, shot); const d = lookDir(p.yaw, p.pitch), k = p.mv.ground ? 3 : 7.5; w.knock(p, -d.x * k, d.y < -.45 ? 8.6 * -d.y : 0, -d.z * k); }
  else { w.fx(FX.harpoon, o.x, o.y, o.z, p.id); shoot(w, p, o, [spread(w, p, ads ? 0 : .012)], g.range, g.dmg * mul, g.kick, 4, ads, id, shot); const d = lookDir(p.yaw, 0); w.knock(p, -d.x * 2.5, 0, -d.z * 2.5); }
  if (p.ammo[id]! <= 0) p.cd = Math.max(p.cd, .35);
}
/** Pump or bolt still on its way after the last shot? */
const busy = (w: World, p: Player, id: number) => working(id, (w.tick - p.shotAt) * DT, p.ready[id]!);
/** True if there is something to do. While the action is being worked it is only noted down, and begins as soon as that is home. */
function reload(w: World, p: Player, id: number): boolean { const g = worksOf(p, id), P = plan(id, g); if (!P) return false; if (busy(w, p, id)) return p.again = true; p.plan = P; p.from = g; p.reloadT = 1e-4; return true; }
/** Whatever is done is done, and the rest is not. One that was still waiting for the action is forgotten, and so is the action: whoever has put the gun away does not go on working it. */
export function stopReload(p: Player) { p.plan = null; p.reloadT = 0; p.again = false; p.shotAt = -999; }
/** One tick of a reload: the steps that are due happen, and everybody hears them. */
export function reloadTick(w: World, p: Player) {
  const id = p.slot - 1; if (p.carry || p.downT > 0 || p.mv.wet) return stopReload(p); if (p.again && !busy(w, p, id)) { p.again = false; reload(w, p, id); } const P = p.plan; if (!P || p.reloadT <= 0) return; p.reloadT += DT;
  while (P.beats.length && P.beats[0]!.t <= p.reloadT + 1e-6) { const b = P.beats.shift()!, g = worksOf(p, id); turn(id, g, b.ev); p.ammo[id] = g.rounds; p.spare[id] = g.spare!; p.seated[id] = g.seated; p.ready[id] = g.ready; w.fx(FX.reload, p.mv.x, p.mv.y + 1.2, p.mv.z, p.id, id, BEATS.indexOf(b.ev)); }
  if (p.reloadT >= P.end) stopReload(p);
}
function spread(w: World, p: Player, s: number): V3 { const a = w.rng.range(0, 6.283), r = Math.sqrt(w.rng.next()) * s; return lookDir(p.yaw + Math.cos(a) * r, clamp(p.pitch + Math.sin(a) * r, -1.57, 1.57)); }

function shoot(w: World, p: Player, o: V3, dirs: V3[], range: number, dmg: number, kick: number, pierce: number, ads: boolean, id: number, shot: Shot) {
  const hits = new Map<Ent, { n: number; d: V3; t: number; head: boolean }>(); let back = 0;
  for (const d of dirs) {
    const wall = w.ray(o, d, range).t; let sea = range; if (d.y < -.01) { sea = (w.sea(o.x, o.z) - o.y) / d.y; for (let i = 0; i < 4; i++) sea = (w.sea(o.x + d.x * sea, o.z + d.z * sea) - .35 - o.y) / d.y; } /* a little below the surface, where the fish are, in the waves out there and not the ones here */ let end = Math.min(wall, Math.max(0, sea) || range), left = pierce; const skip: Ent[] = [];
    const b = w.boss?.ray(o, d, end) ?? null; let stop = b ? b.t : end;
    while (left > 0) { const h = w.rayEnts(o, d, stop, p.lag, skip); if (!h) break; skip.push(h.e); left--; const r = hits.get(h.e), head = h.e.kind === EK.fish && headAt(h.e, w.past(h.e, p.lag), { x: o.x + d.x * h.t, y: o.y + d.y * h.t, z: o.z + d.z * h.t }); if (r) { r.n++; r.head ||= head; } else hits.set(h.e, { n: 1, d, t: h.t, head }); if (left === 0) { stop = h.t; break; } }
    if (b && left > 0) { const far = id === W.shred ? clamp(1.25 - b.t / range, .35, 1) : 1; w.boss!.hit(b, dmg * far, p.id, d); } else if (stop >= end && end < range) { const x = o.x + d.x * end, y = o.y + d.y * end, z = o.z + d.z * end, n = end === wall ? w.npcAt(x, y, z, .06) : undefined; if (n) { w.scare(n, 1, p.id); if (back++ < 4) ricochet(w, p, n, { x, y, z }, d, dmg, id, back === 1, shot); } else w.fx(FX.impact, x, end === wall ? y : y + .35, z, end === wall ? stuffAt(w.level, x, y, z) : 4, id); }
    end = stop; if (id !== W.shred || w.rng.next() < .5) w.fx(FX.tracer, o.x, o.y, o.z, p.id, id, o.x + d.x * end, o.y + d.y * end, o.z + d.z * end);
  }
  w.oneBlow(() => { for (const [e, h] of hits) w.damage(e, dmg * h.n * (id === W.shred ? clamp(1.3 - h.t / range, .3, 1) : 1), p.id, { x: h.d.x, y: h.d.y + .22, z: h.d.z }, kick * (id === W.shred ? .4 + h.n * .09 : 1), { shot, far: h.t, head: h.head }); });
}
/** People are bulletproof here. The shot comes back, stings whoever is in the way, and counts as a trick if that is a fish. */
function ricochet(w: World, p: Player, n: { i: number; x: number; z: number }, at: V3, d: V3, dmg: number, id: number, loud: boolean, shot: Shot) {
  const b = w.bounce(n, at, d, p.id), R = 22; let end = w.ray(b.o, b.d, R).t; const h = w.rayEnts(b.o, b.d, end, 0); if (h) end = h.t; let q: Player | null = null;
  for (const o of w.up) { const dx = o.mv.x - b.o.x, dz = o.mv.z - b.o.z, t = Math.max(0, dx * b.d.x + dz * b.d.z) / (b.d.x * b.d.x + b.d.z * b.d.z || 1), y = b.o.y + b.d.y * t; if (t < end && Math.hypot(b.o.x + b.d.x * t - o.mv.x, b.o.z + b.d.z * t - o.mv.z) < .42 && y > o.mv.y && y < o.mv.y + P_HEIGHT + .1) { end = t; q = o; } }
  if (loud) w.fx(FX.rico, at.x, at.y, at.z, n.i, id); w.fx(FX.tracer, b.o.x, b.o.y, b.o.z, -1, id, b.o.x + b.d.x * end, b.o.y + b.d.y * end, b.o.z + b.d.z * end);
  if (q) { if (q.hp > 6) w.hurt(q, Math.min(4, q.hp - 2), b.d.x * 3, 1.5, b.d.z * 3); } else if (h) w.damage(h.e, dmg * .7, p.id, { x: b.d.x, y: b.d.y + .2, z: b.d.z }, 2, { styles: [STYLE.bank], shot: { ...shot, ads: true, quick: false }, far: end + TRICK.close }); else if (end < R) thud(w, b.o, b.d, end, id);
}
const thud = (w: World, o: V3, d: V3, t: number, id: number) => { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; w.fx(FX.impact, x, y, z, stuffAt(w.level, x, y, z), id); };
function swing(w: World, p: Player, home: boolean) {
  const g = WEAPONS[W.case]!, o = w.eye(p), d = lookDir(p.yaw, p.pitch); p.cd = home ? 38 * DT : g.rate; p.using = true; w.fx(FX.swing, p.mv.x, p.mv.y + 1.2, p.mv.z, p.id, home ? 1 : 0); let any = false; const shot = shotOf(w, p, W.case, false);
  const inArc = (x: number, y: number, z: number, r: number, more = 0) => { const dx = x - o.x, dy = y - o.y, dz = z - o.z, l = Math.hypot(dx, dy, dz); return l < g.range + more + r && (dx * d.x + dy * d.y + dz * d.z) / Math.max(.01, l) > (l < .9 + r ? .25 : .74) && (l < .5 || w.ray(o, { x: dx / l, y: dy / l, z: dz / l }, l).t > l - r - .05); }, dmg = g.dmg * upgDmg(w.levels[W.case]!) * (home ? 2.4 : 1), kick = g.kick * (home ? 2.5 : 1), dir = { x: d.x, y: Math.max(home ? .62 : .32, d.y + (home ? .5 : .25)), z: d.z };
  w.oneBlow(() => { for (const e of [...w.ents]) { if (e.kind === EK.proj) { if (e.sub === PROJ.spit && inArc(e.x, e.y, e.z, .8, .7)) { e.vx = d.x * 20; e.vy = d.y * 20 + 2; e.vz = d.z * 20; e.sub = PROJ.flare; e.owner = p.id; e.data = 0; any = true; } else if (e.sub === PROJ.fizz && inArc(e.x, e.y, e.z, .5, .7)) { w.vel(e, d.x * 17, d.y * 17 + 4, d.z * 17, true); any = true; } continue; } const at = w.past(e, p.lag), c = nearestOn(e, at, { x: o.x + d.x * 1.2, y: o.y + d.y * 1.2, z: o.z + d.z * 1.2 }); if (!inArc(c.x, c.y, c.z, e.r)) continue; any = true; w.fx(FX.bonk, e.x, e.y, e.z, p.id, home ? 2 : 1); const t = e.kind === EK.fish ? touch(o, d, e, at, .04) : null; w.damage(e, dmg, p.id, dir, kick, { styles: home ? [STYLE.home] : [], shot, head: t !== null && headAt(e, at, { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t }) }); if (home && e.kind === EK.fish) e.thrown = { by: p.id, x: p.mv.x, z: p.mv.z, t: w.tick }; } });
  for (const q of w.active) if (q !== p && inArc(q.mv.x, q.mv.y + .9, q.mv.z, .4)) { any = true; w.fx(FX.bonk, q.mv.x, q.mv.y + 1.2, q.mv.z, p.id, home ? 2 : .5); if (q.downT > 0) w.revive(q, p.id); else w.knock(q, d.x * (home ? 15 : 5), home ? 8 : 3, d.z * (home ? 15 : 5), home ? .6 : 0); }
  for (const n of w.level.npcs) { const dx = n.x - o.x, dz = n.z - o.z, l = Math.hypot(dx, dz), y = clamp(o.y + d.y * l, n.y + .3, n.y + bodyH(n.i) - .1); if (inArc(n.x, y, n.z, BODY.r + .06)) { any = true; const k = (l - BODY.r) / (l || 1); w.fx(FX.bonk, o.x + dx * k, y, o.z + dz * k, p.id, home ? 2 : 1); w.knock(p, -dx / l * (home ? 9 : 4), home ? 4 : 0, -dz / l * (home ? 9 : 4)); w.scare(n, 0, p.id); } else if (l < g.range + 1.6 && Math.abs(n.y - p.mv.y) < 2 && (dx * d.x + dz * d.z) / (l || 1) > .55) w.scare(n, 0, p.id); }
  const b = w.boss?.ray(o, d, w.ray(o, d, g.range + 1).t); if (b) { any = true; w.fx(FX.bonk, o.x + d.x * b.t, o.y + d.y * b.t, o.z + d.z * b.t, p.id, 1); w.boss!.hit(b, dmg, p.id, d); }
  if (!any) { const t = w.ray(o, d, g.range).t; if (t < g.range) { thud(w, o, d, t, 0); if (home && d.y < -.6) w.knock(p, 0, 9, 0); } }
}
function lob(w: World, p: Player, k: number) {
  const o = w.eye(p), d = lookDir(p.yaw, clamp(p.pitch + .14, -1.5, 1.5)), sp = 7 + 17 * k, e = w.mk(EK.proj, PROJ.fizz, o.x + d.x * .6, o.y + d.y * .6, o.z + d.z * .6, .14); p.ammo[W.fizz]!--; p.cd = WEAPONS[W.fizz]!.rate; e.owner = p.id; e.shot = shotOf(w, p, W.fizz, p.ammo[W.fizz]! <= 0); e.ttl = 2.1; e.size = upgDmg(w.levels[W.fizz]!); e.mass = 1;
  e.body = w.phys.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(e.x, e.y, e.z).setCcdEnabled(true).setAngularDamping(1)); e.col = w.phys.createCollider(RAPIER.ColliderDesc.capsule(.1, .09).setMass(.8).setRestitution(.42).setFriction(.6).setCollisionGroups((8 << 16) | 1), e.body); e.body.setLinvel({ x: d.x * sp + p.mv.vx * .5, y: d.y * sp + 1, z: d.z * sp + p.mv.vz * .5 }, true); e.body.setAngvel({ x: 9, y: 2, z: 7 }, true); w.fx(FX.fizz, e.x, e.y, e.z, p.id);
}
