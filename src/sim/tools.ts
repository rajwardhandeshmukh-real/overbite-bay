// Six kitchen tools. Each one moves things in its own way.
import { DT, EF, EK, FX, TOOL, TOOLS } from '../shared/content.ts';
import { lookDir, type V3 } from '../shared/math.ts';
import { floorAt } from '../shared/move.ts';
import RAPIER from '@dimforge/rapier3d-compat';
import type { Ent, Player, World } from './world.ts';

const front = (w: World, p: Player, d: V3, e: Ent, reach: number, cone: number) => { const o = w.eye(p), dx = e.x - o.x, dy = e.y - o.y, dz = e.z - o.z, l = Math.hypot(dx, dy, dz); return l < reach + e.r && (l < .9 + e.r || (dx * d.x + dy * d.y + dz * d.z) / l > cone) ? l : -1; };
const mates = (w: World, p: Player) => w.active.filter(q => q !== p && q.fallT <= 0);
export function toolIdle(p: Player) { p.heat = Math.max(0, p.heat - DT * 1.3); if (p.heat <= 0 && p.cds[TOOL.whisk]! < 0) p.cds[TOOL.whisk] = 0; }

/** First loose thing or surface along a ray, with a generous radius for things. */
export function shoot(w: World, p: Player, d: V3, max: number, fat: number): { ent: Ent | null; dist: number; mate: Player | null } {
  const o = w.eye(p); let dist = w.ray(o.x, o.y, o.z, d.x, d.y, d.z, max) ?? max, ent: Ent | null = null, mate: Player | null = null;
  const test = (x: number, y: number, z: number, r: number) => { const dx = x - o.x, dy = y - o.y, dz = z - o.z, t = dx * d.x + dy * d.y + dz * d.z; if (t < .2 || t > dist + r) return -1; return Math.hypot(dx - d.x * t, dy - d.y * t, dz - d.z * t) < r + fat ? Math.max(.2, t - r * .5) : -1; };
  for (const e of w.ents) if (e.body && !e.carriers.includes(p.id)) { const t = test(e.x, e.y, e.z, e.r); if (t >= 0 && t < dist) { dist = t; ent = e; mate = null; } }
  for (const q of mates(w, p)) { const t = test(q.mv.x, q.mv.y + .75, q.mv.z, .45); if (t >= 0 && t < dist) { dist = t; mate = q; ent = null; } }
  return { ent, dist, mate };
}

export function toolUse(w: World, p: Player, tool: number, pressed: boolean): void {
  const d = lookDir(p.yaw, p.pitch), o = w.eye(p), T = TOOLS[tool]!; if (tool !== TOOL.whisk) toolIdle(p);
  if (tool === TOOL.whisk) return whisk(w, p, d, o);
  if (p.cds[tool]! > 0 || (tool !== TOOL.sauce && !pressed)) return;
  p.cds[tool] = T.cd; p.using = true;
  if (tool === TOOL.pan) {
    let any = false; w.fx(FX.bonkMiss, o.x + d.x, o.y + d.y, o.z + d.z, p.id, 0);
    for (const e of [...w.ents]) {
      if (!e.body || e.carriers.length) continue; const l = front(w, p, d, e, 2.5, .5); if (l < 0) continue; any = true;
      if (e.kind === EK.dumpling) { w.kick(e, d.x * 25, d.y * 25 + 4, d.z * 25, true); e.data = 1; e.ttl = 3; e.owner = p.id; w.fx(FX.bonk, e.x, e.y, e.z, p.id, 1); p.stats.bonks++; continue; }
      w.fx(FX.bonk, e.x, e.y, e.z, p.id, w.isBig(e) ? .5 : 1); p.stats.bonks++;
      e.owner = p.id; w.kick(e, d.x * 6.5, 3.8 + Math.max(0, d.y) * 5, d.z * 6.5); w.daze(e, 34, p.id, true);
    }
    for (const q of mates(w, p)) { const dx = q.mv.x - o.x, dz = q.mv.z - o.z, l = Math.hypot(dx, dz); if (l < 2 && (dx * d.x + dz * d.z) / Math.max(l, .1) > .6 && Math.abs(q.mv.y - p.mv.y) < 1.5) { any = true; w.knock(q, d.x * 5, 3.5, d.z * 5, .25); w.fx(FX.bonk, q.mv.x, q.mv.y + 1, q.mv.z, p.id, .7); } }
    if (!any && w.boss?.hurtAt(w, o.x + d.x * 1.4, o.y + d.y * 1.4, o.z + d.z * 1.4, 1.3, 13, p.id)) w.fx(FX.bonk, o.x + d.x * 1.6, o.y + d.y * 1.6, o.z + d.z * 1.6, p.id, 1);
  } else if (tool === TOOL.plunger) {
    const h = shoot(w, p, d, 26, .22), x = o.x + d.x * h.dist, y = o.y + d.y * h.dist, z = o.z + d.z * h.dist; w.fx(FX.plunger, x, y, z, p.id);
    if (w.boss?.hurtRay(w, o, d, h.dist, 9, p.id)) return;
    if (h.ent) {
      const e = h.ent; w.fx(FX.plungerHit, e.x, e.y, e.z, 1); e.owner = p.id; if (e.kind === EK.dumpling) { e.ttl = 0; return; }
      if (e.fish) { const f = floorAt(w.level, e.x, e.z, .2, e.y + .5); e.tie = f > -Infinity ? { x: e.x, y: f, z: e.z, t: 10 } : { x: p.mv.x, y: p.mv.y + .2, z: p.mv.z, t: 10 }; e.flags |= EF.tied; w.daze(e, 15, p.id); } else w.kick(e, d.x * 7, 2, d.z * 7);
    } else if (h.mate) { w.knock(h.mate, d.x * 7, 3, d.z * 7, .3); w.fx(FX.plungerHit, x, y, z, 2); } else w.fx(FX.plungerHit, x, y, z, 0);
  } else if (tool === TOOL.sauce) {
    const e = w.mk(EK.sauce, 0, o.x + d.x * .6, o.y + d.y * .6 - .15, o.z + d.z * .6, .14); e.owner = p.id; e.ttl = 3; e.vx = d.x * 19 + p.mv.vx * .3; e.vy = d.y * 19 + 1.5; e.vz = d.z * 19 + p.mv.vz * .3;
    p.mv.vx -= d.x * 1.5; p.mv.vz -= d.z * 1.5; if (!p.mv.ground && d.y < -.6) p.mv.vy = Math.min(5, p.mv.vy + 2.4); w.fx(FX.sauce, e.x, e.y, e.z, p.id);
  } else if (tool === TOOL.mitt) {
    const h = shoot(w, p, d, 24, .35), x = o.x + d.x * h.dist, y = o.y + d.y * h.dist, z = o.z + d.z * h.dist; p.hook = { x, y, z, t: .32 }; w.fx(FX.mitt, x, y, z, p.id);
    const reel = (tx: number, ty: number, tz: number, t: number) => { p.mv.pullX = tx; p.mv.pullY = ty; p.mv.pullZ = tz; p.mv.pullT = t; p.hook!.t = t; w.fx(FX.mittHit, tx, ty, tz, p.id, 1); };
    if (w.boss?.hurtRay(w, o, d, h.dist, 9, p.id)) { w.fx(FX.mittHit, x, y, z, p.id); return; }
    if (h.ent) {
      const e = h.ent; e.owner = p.id; if (w.isBig(e)) { w.daze(e, 10, p.id); reel(e.x, e.y + .8, e.z, .7); return; }
      const dx = o.x - e.x, dz = o.z - e.z, l = Math.max(.5, Math.hypot(dx, dz)), t = Math.max(.35, l / 17); e.tie = null; w.kick(e, dx / t * .86, (o.y - .3 - e.y) / t + 8 * t, dz / t * .86, true); w.daze(e, 13, p.id); w.fx(FX.mittHit, e.x, e.y, e.z, p.id, 0);
    } else if (h.mate) { const m = h.mate.mv, dx = o.x - m.x, dz = o.z - m.z; w.knock(h.mate, dx * 1.1, 5, dz * 1.1, .25); w.fx(FX.mittHit, x, y, z, p.id, 0); }
    else if (h.dist < 23.9) reel(x, y, z, Math.min(1.2, h.dist / 15 + .15));
  } else if (tool === TOOL.pepper) {
    const e = w.mk(EK.pepper, 0, o.x + d.x * .7, o.y + d.y * .7, o.z + d.z * .7, .17); e.owner = p.id; e.ttl = 1.5; w.attach(e, RAPIER.ColliderDesc.ball(.17), .8, { bounce: .72, friction: .5, ccd: true, proj: true });
    e.body!.setLinvel({ x: d.x * 14 + p.mv.vx * .4, y: d.y * 14 + 3, z: d.z * 14 + p.mv.vz * .4 }, true); e.vx = d.x * 14; e.vy = d.y * 14 + 3; e.vz = d.z * 14; w.fx(FX.pepper, e.x, e.y, e.z, p.id);
  }
}
function whisk(w: World, p: Player, d: V3, o: V3) {
  if (p.cds[TOOL.whisk]! > 0) return; p.using = true; p.heat += DT / 3.6;
  if (p.heat >= 1) { p.heat = 0; p.cds[TOOL.whisk] = 1.6; w.fx(FX.playerHit, o.x, o.y, o.z, p.id, 1); return; }
  const cx = o.x + d.x * 1.5, cy = o.y + d.y * 1.5 - .2, cz = o.z + d.z * 1.5; p.mv.vx += d.x * 9 * DT; p.mv.vz += d.z * 9 * DT;
  for (const e of [...w.ents]) {
    if (!e.body || e.carriers.length) continue; const l = front(w, p, d, e, 4.4, .55); if (l < 0) continue; const big = w.isBig(e) ? .35 : 1, v = e.body.linvel();
    const dx = cx - e.x, dy = cy - e.y, dz = cz - e.z, r = Math.max(.35, Math.hypot(dx, dy, dz)), pull = 46 * DT * big / Math.max(1, r * .7), sw = 34 * DT * big;
    e.body.setLinvel({ x: v.x * .95 + dx / r * pull - dz / r * sw, y: v.y * .95 + dy / r * pull + 16 * DT * big, z: v.z * .95 + dz / r * pull + dx / r * sw }, true); e.body.setAngvel({ x: 0, y: 14, z: 0 }, true); e.quiet = .1; e.owner = p.id; if (l < 3) w.daze(e, 40 * DT, p.id);
  }
  if (w.tick % 6 === 0) w.boss?.hurtAt(w, cx, cy, cz, 1.4, 2.4, p.id);
}
/** Sauce blobs are too short-lived to deserve a physics body. */
export function sauceTick(w: World) {
  for (const e of [...w.ents]) {
    if (e.kind !== EK.sauce) continue; e.vy -= 15 * DT; const l = Math.hypot(e.vx, e.vy, e.vz), s = l * DT, dx = e.vx / l, dy = e.vy / l, dz = e.vz / l; let hit = false;
    if (w.boss?.hurtAt(w, e.x, e.y, e.z, .3, 4, e.owner)) hit = true;
    for (const o of w.ents) if (!hit && o.body && o.fish && Math.hypot(o.x - e.x, o.y - e.y, o.z - e.z) < o.r + .32) { hit = true; o.sauce = 12; o.flags |= EF.sauced; o.owner = e.owner; w.kick(o, e.vx * .12, 1, e.vz * .12); w.daze(o, 7, e.owner); }
    for (const q of w.active) if (!hit && q.id !== e.owner && Math.hypot(q.mv.x - e.x, q.mv.y + .8 - e.y, q.mv.z - e.z) < .65) { hit = true; q.sauce = 2.5; q.mv.vx += e.vx * .15; q.mv.vz += e.vz * .15; }
    if (hit) { w.fx(FX.splat, e.x, e.y, e.z, 0); w.remove(e); continue; }
    const t = w.ray(e.x, e.y, e.z, dx, dy, dz, s + .1);
    if (t !== null) { const x = e.x + dx * t, y = e.y + dy * t, z = e.z + dz * t, f = floorAt(w.level, x, z, .1, y + .2); w.fx(FX.splat, x, y, z, 0); w.remove(e); if (f > -Infinity && Math.abs(f - y) < .3 && dy < -.1) { const pud = w.ents.filter(o => o.kind === EK.puddle); if (pud.length >= 8) w.remove(pud[0]!); if (!pud.some(o => Math.hypot(o.x - x, o.z - z) < .5)) { const u = w.mk(EK.puddle, 0, x, f + .02, z, 1.1); u.ttl = 10; } } continue; }
    e.x += e.vx * DT; e.y += e.vy * DT; e.z += e.vz * DT; if (e.ttl <= 0 || e.y < -9) w.remove(e);
  }
}
