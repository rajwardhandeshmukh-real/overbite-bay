// Cast, wait, tug, tension. The host runs all of it; clients only see the numbers.
import { DT, EF, EK, FS, FX, GILD_CHANCE, LURES, RODS, SPECIES } from '../shared/content.ts';
import { clamp, dist, distXZ, lookDir } from '../shared/math.ts';
import { nearestOn } from '../shared/reach.ts';
import { blocked } from '../shared/move.ts';
import { groundAt, stuffAt } from '../shared/terrain.ts';
import { launchTo, type Player, type Shoal, type World } from './world.ts';

export interface Fishing { st: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; tension: number; dist: number; dist0: number; sp: number; size: number; gilded: boolean; shoal: Shoal | null; slack: number; over: number; surge: number; surgeT: number; wait: number; side: number; leap: number; px: number; pz: number }
export function resetFishing(p: Player) { if (p.fishing?.shoal) p.fishing.shoal.claimed = -1; p.fishing = { st: FS.none, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, tension: 0, dist: 1, dist0: 1, sp: 0, size: 1, gilded: false, shoal: null, slack: 0, over: 0, surge: 0, surgeT: 0, wait: 0, side: 1, leap: 0, px: 0, pz: 0 }; p.charge = 0; }

export function fishingTick(w: World, p: Player, use: boolean, down: boolean, up: boolean): void {
  const f = p.fishing, rod = RODS[p.rod]!, lure = LURES[p.lure]!; f.t += DT; const eye = w.eye(p); if (p.mv.swim) { if (f.st) resetFishing(p); return; }
  switch (f.st) {
    case FS.none: if (down) { f.st = FS.charge; p.charge = 0; } break;
    case FS.charge:
      p.charge = Math.min(1, p.charge + DT / .95);
      if (up || !use) { const d = lookDir(p.yaw, clamp(p.pitch + .2, -1.2, 1.25)), sp = (8 + 18 * p.charge) * Math.sqrt(rod.cast); Object.assign(f, { st: FS.fly, t: 0, x: eye.x + d.x * .9, y: eye.y + .35, z: eye.z + d.z * .9, vx: d.x * sp, vy: d.y * sp + 2, vz: d.z * sp }); w.fx(FX.cast, eye.x, eye.y, eye.z, p.id, p.charge); p.charge = 0; } break;
    case FS.fly: {
      f.vy -= 15 * DT; f.x += f.vx * DT; f.y += f.vy * DT; f.z += f.vz * DT; p.using = true; const g = groundAt(w.level, f.x, f.z), sea = w.sea(f.x, f.z);
      const mid = { x: f.x - f.vx * DT / 2, y: f.y - f.vy * DT / 2, z: f.z - f.vz * DT / 2 }, snag = w.ents.find(e => e.kind !== EK.proj && !(e.flags & EF.held) && [f, mid].some(h => dist(nearestOn(e, e, h), h) < e.r + .25)); // hook something loose and yank it over
      if (snag) { const dx = p.mv.x - snag.x, dz = p.mv.z - snag.z, d = Math.hypot(dx, dz) || 1, T = clamp(d / 13, .45, 1.5), k = clamp(1.2 - snag.mass / 120, .35, 1); w.vel(snag, dx / T * k * .9, 9 * T * k + 1, dz / T * k * .9, true); w.spinUp(snag, 5); w.fx(FX.hooked, snag.x, snag.y, snag.z, p.id, -1); resetFishing(p); break; }
      if (f.y <= sea && g < -.75) { f.y = sea; f.st = FS.wait; f.t = 0; f.dist0 = distXZ(p.mv, f); f.wait = w.rng.range(3.2, 6.5) * lure.wait; w.fx(FX.hookIn, f.x, f.y, f.z, p.id); } else if (f.t > .06 && blocked(w.level, f.x, f.y, f.z, .05) || f.t > 6) { w.fx(FX.impact, f.x, f.y, f.z, stuffAt(w.level, f.x, f.y, f.z), 0); resetFishing(p); } break;
    }
    case FS.wait: {
      f.y = w.sea(f.x, f.z); if (down) { w.fx(FX.slack, f.x, f.y, f.z, p.id, 1); resetFishing(p); break; }
      if (!f.shoal) { let bd = 7; for (const h of w.shoals) if (h.claimed < 0) { const d = Math.hypot(h.x - f.x, h.z - f.z); if (d < bd) { bd = d; f.shoal = h; } } if (f.shoal) f.shoal.claimed = p.id; }
      if (f.shoal) { const h = f.shoal, dx = f.x - h.x, dz = f.z - h.z, d = Math.hypot(dx, dz); h.dir = Math.atan2(dz, dx); const s = Math.min(d, (2.2 + d * .45) * DT); if (d > .01) { h.x += dx / d * s; h.z += dz / d * s; } if (d < .5 && f.t > 1) bite(w, p, h.sp); } else if (f.t > f.wait) bite(w, p, w.pickSpecies(lure.rare)); if (distXZ(p.mv, f) > Math.max(55, f.dist0 + 12)) { w.fx(FX.snap, eye.x, eye.y, eye.z, p.id); resetFishing(p); } break;
    }
    case FS.bite: f.y = w.sea(f.x, f.z) - .3 - Math.abs(Math.sin(f.t * 13)) * .25; if (down) start(w, p); else if (f.t > 1.5) { w.fx(FX.slack, f.x, f.y, f.z, p.id, 2); if (f.shoal) w.takeShoal(f.shoal); f.shoal = null; f.st = FS.wait; f.t = 0; f.wait = w.rng.range(3, 6) * lure.wait; } break;
    case FS.fight: fight(w, p, use); break;
  }
}
function bite(w: World, p: Player, sp: number) { const f = p.fishing; f.sp = sp; f.size = .78 + Math.pow(w.rng.next(), 2.4) * 1.1; f.gilded = w.rng.next() < GILD_CHANCE * RODS[p.rod]!.luck * LURES[p.lure]!.gild; f.st = FS.bite; f.t = 0; w.fx(FX.bite, f.x, f.y, f.z, p.id, sp); }
/** A hooked fish bolts for open water, so there is always this much sea to win back, however close to the beach it bit: about three quarters of an ordinary cast. */
const BOLT = 14;
/** How far from the player the beach begins, coming in from the hook. 3 when there is no beach in between, as on a pier. */
function shoreline(w: World, p: Player, f: Fishing): number { const d = distXZ(p.mv, f), x = (f.x - p.mv.x) / (d || 1), z = (f.z - p.mv.z) / (d || 1); let s = d; while (s > 3 && groundAt(w.level, p.mv.x + x * s, p.mv.z + z * s) < -.7) s -= .25; return Math.max(3, s); }
function start(w: World, p: Player) { const f = p.fishing; f.st = FS.fight; f.t = 0; f.tension = .4; f.slack = f.over = 0; f.dist = f.dist0 = Math.max(distXZ(p.mv, f), shoreline(w, p, f) + BOLT * RODS[p.rod]!.cast); f.px = p.mv.x; f.pz = p.mv.z; f.surge = 0; f.surgeT = .7; f.side = w.rng.next() < .5 ? -1 : 1; f.leap = 0; w.fx(FX.hooked, f.x, f.y, f.z, p.id, f.sp); }

/** One tick of the tug of war. Split out so tests can play it. */
export function tensionStep(f: Fishing, use: boolean, pull: number, rod: { line: number; reel: number }, rnd: () => number): 'fight' | 'snap' | 'slack' | 'land' {
  f.surgeT -= DT; if (f.surgeT <= 0) { f.surge = f.surge > 0 ? 0 : .5 + rnd() * .5; f.surgeT = f.surge > 0 ? .5 + rnd() * .7 : .8 + rnd() * 1.1; f.side = rnd() < .5 ? -1 : 1; }
  const drag = pull * (.35 + f.surge); if (use) { f.tension += (.34 + drag * .95) / rod.line * DT; f.dist -= (6.2 - drag * 3) * rod.reel * DT; } else { f.tension -= (.75 - drag * .3) * DT; f.dist += drag * 1.7 * DT; }
  f.tension = clamp(f.tension, 0, 1.05); f.dist = Math.min(f.dist, f.dist0 * 1.3); f.over = f.tension >= 1 ? f.over + DT : Math.max(0, f.over - DT * 2); f.slack = f.tension <= .06 ? f.slack + DT : 0; if (f.over > .42) return 'snap'; if (f.slack > 1.4) return 'slack'; return f.dist <= 3 ? 'land' : 'fight';
}
function fight(w: World, p: Player, use: boolean) {
  const f = p.fishing, s = SPECIES[f.sp]!; p.using = use; let r = tensionStep(f, use, clamp(s.pull * (.75 + f.size * .25), 0, 1.15), RODS[p.rod]!, () => w.rng.next()); const eye = w.eye(p), dx = f.x - p.mv.x, dz = f.z - p.mv.z, d = Math.hypot(dx, dz) || 1, a = Math.atan2(dz, dx) + f.side * f.surge * (2.6 / Math.max(6, d)) * 1.6 * DT, nd = d + clamp(f.dist - d, -14 * DT, 8 * DT), nx = p.mv.x + Math.cos(a) * nd, nz = p.mv.z + Math.sin(a) * nd;
  if (groundAt(w.level, nx, nz) < -.7) { f.x = nx; f.z = nz; } else if (nd < d) { if (r === 'fight' && f.dist <= Math.min(Math.hypot(f.x - f.px, f.z - f.pz) + 1, f.dist0 - (BOLT - 2) * RODS[p.rod]!.cast)) r = 'land'; } else f.side = -f.side; // up against the beach: it comes out once enough line is in, however far you ran or it swam along the shore
  if (f.leap > 0) f.leap -= DT; else if (f.surge > .75 && w.rng.next() < .01) { f.leap = .8; w.fx(FX.splash, f.x, 0, f.z, 1); } f.y = w.sea(f.x, f.z) - .35 + (f.leap > 0 ? Math.sin((.8 - f.leap) / .8 * Math.PI) * 1.9 : 0); if (p.mv.ground && f.surge > .4 && use) { p.mv.vx += dx / d * s.pull * f.size * 7 * DT; p.mv.vz += dz / d * s.pull * f.size * 7 * DT; }
  if (r === 'fight') return; if (r !== 'land') { w.fx(r === 'snap' ? FX.snap : FX.slack, eye.x, eye.y, eye.z, p.id); if (f.shoal && r === 'snap') { w.takeShoal(f.shoal); f.shoal = null; } resetFishing(p); if (r === 'snap') w.knock(p, Math.sin(p.yaw) * 4, 0, Math.cos(p.yaw) * 4); return; }
  const e = w.spawnFish(f.sp, f.x, w.sea(f.x, f.z) + .5, f.z, f.size, f.gilded); launchTo(w, e, p, clamp((f.tension - .3) / .6, 0, 1)); w.fx(FX.launch, f.x, 0, f.z, f.sp, s.big ? 1 : 0, f.gilded ? 1 : 0); if (f.shoal) w.takeShoal(f.shoal); f.shoal = null; w.onCatch(f.sp, f.gilded, p.id, f.size); p.stats.caught++; resetFishing(p);
}
