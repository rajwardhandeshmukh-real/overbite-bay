// Cast, wait, tug, tension. The host runs all of it; clients only see the numbers.
import { CLOUD_Y, DT, FS, FX, GILDED_CHANCE, RODS, SP, SPECIES } from '../shared/content.ts';
import { clamp, dist, distXZ, lookDir } from '../shared/math.ts';
import { floorAt } from '../shared/move.ts';
import type { Player, Shoal, World } from './world.ts';

export interface Fishing { st: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; tension: number; dist: number; dist0: number; sp: number; gilded: boolean; shoal: Shoal | null; slack: number; over: number; surge: number; surgeT: number; wait: number }
export const LANDLORD = 200; // species code for hooking the finale barge
export function resetFishing(p: Player) { if (p.fishing?.shoal) p.fishing.shoal.claimed = -1; p.fishing = { st: FS.none, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, tension: 0, dist: 1, dist0: 1, sp: 0, gilded: false, shoal: null, slack: 0, over: 0, surge: 0, surgeT: 0, wait: 0 }; p.charge = 0; }

export function fishingTick(w: World, p: Player, use: boolean, down: boolean, up: boolean): void {
  const f = p.fishing, rod = RODS[p.rod]!; f.t += DT; const eye = w.eye(p);
  switch (f.st) {
    case FS.none: if (down) { f.st = FS.charge; p.charge = 0; } break;
    case FS.charge:
      p.charge = Math.min(1, p.charge + DT / .95);
      if (up || !use) { const d = lookDir(p.yaw, clamp(p.pitch + .16, -1.2, 1.2)), sp = (7 + 17 * p.charge) * Math.sqrt(rod.cast); Object.assign(f, { st: FS.fly, t: 0, x: eye.x + d.x * .8, y: eye.y + .3, z: eye.z + d.z * .8, vx: d.x * sp, vy: d.y * sp + 2.4, vz: d.z * sp }); w.fx(FX.cast, eye.x, eye.y, eye.z, p.id, p.charge); p.charge = 0; }
      break;
    case FS.fly: {
      f.vy -= 15 * DT; f.x += f.vx * DT; f.y += f.vy * DT; f.z += f.vz * DT; p.using = true;
      if (w.boss?.hookTest(f.x, f.y, f.z)) { startFight(w, p, LANDLORD, false); break; }
      if (f.y <= CLOUD_Y) { f.y = CLOUD_Y; f.st = FS.wait; f.t = 0; f.wait = w.rng.range(5, 8); w.fx(FX.hookIn, f.x, f.y, f.z, p.id); }
      else if (floorAt(w.level, f.x, f.z, .05, f.y + .35) > f.y - .1 || f.t > 5) { w.fx(FX.impact, f.x, f.y, f.z, .2, 101); resetFishing(p); } // hooked the furniture
      break;
    }
    case FS.wait: {
      if (down) { w.fx(FX.slack, f.x, f.y, f.z, p.id, 1); resetFishing(p); break; }
      if (!f.shoal) { let bd = 6.5; for (const h of w.shoals) if (h.claimed < 0) { const d = Math.hypot(h.x - f.x, h.z - f.z); if (d < bd) { bd = d; f.shoal = h; } } if (f.shoal) f.shoal.claimed = p.id; }
      if (f.shoal) { const h = f.shoal, dx = f.x - h.x, dz = f.z - h.z, d = Math.hypot(dx, dz); h.dir = Math.atan2(dz, dx); const s = Math.min(d, (2.6 + d * .5) * DT); if (d > .01) { h.x += dx / d * s; h.z += dz / d * s; } if (d < .5 && f.t > 1.1) bite(w, p, h.sp); }
      else if (f.t > f.wait) bite(w, p, w.tutorialFish ? SP.crumb : w.rng.weighted(SPECIES.map(s => s.big ? 0 : s.weights[w.region as 0 | 1 | 2])));
      if (distXZ(p.mv, f) > 46) { w.fx(FX.snap, eye.x, eye.y, eye.z, p.id); resetFishing(p); }
      break;
    }
    case FS.bite:
      if (down) startFight(w, p, f.sp, f.gilded); else if (f.t > 1.5) { w.fx(FX.slack, f.x, f.y, f.z, p.id, 2); if (f.shoal) w.takeShoal(f.shoal); f.shoal = null; f.st = FS.wait; f.t = 0; f.wait = w.rng.range(4, 7); }
      break;
    case FS.fight: fight(w, p, use); break;
  }
}
function bite(w: World, p: Player, sp: number) { const f = p.fishing; f.sp = sp; f.gilded = w.rng.next() < GILDED_CHANCE * RODS[p.rod]!.gild; f.st = FS.bite; f.t = 0; w.fx(FX.bite, f.x, f.y, f.z, p.id, sp); }
function startFight(w: World, p: Player, sp: number, gilded: boolean) { const f = p.fishing; f.sp = sp; f.gilded = gilded; f.st = FS.fight; f.t = 0; f.tension = .38; f.slack = f.over = 0; f.dist = f.dist0 = clamp(dist(w.eye(p), f), 9, 30); f.surge = 0; f.surgeT = .8; w.fx(FX.hooked, f.x, f.y, f.z, p.id, sp); }

/** One tick of the tug of war. Split out so tests can play it. */
export function tensionStep(f: Fishing, use: boolean, pull: number, rod: { line: number; reel: number; jitter: number }, rnd: () => number): 'fight' | 'snap' | 'slack' | 'land' {
  f.surgeT -= DT; if (f.surgeT <= 0) { f.surge = f.surge > 0 ? 0 : .5 + rnd() * .5; f.surgeT = f.surge > 0 ? .5 + rnd() * .7 : .8 + rnd() * 1.1; }
  const drag = pull * (.35 + f.surge); // how hard it is pulling right now
  if (use) { f.tension += (.34 + drag * .95) / rod.line * DT; f.dist -= (5.2 - drag * 2.6) * rod.reel * DT; } else { f.tension -= (.75 - drag * .3) * DT; f.dist += drag * 1.5 * DT; }
  if (rod.jitter) f.tension += Math.sin(f.t * 9) * .32 * DT;
  f.tension = clamp(f.tension, 0, 1.05); f.dist = Math.min(f.dist, f.dist0 * 1.25);
  f.over = f.tension >= 1 ? f.over + DT : Math.max(0, f.over - DT * 2); f.slack = f.tension <= .06 ? f.slack + DT : 0;
  if (f.over > .4) return 'snap'; if (f.slack > 1.3) return 'slack'; return f.dist <= 1.5 ? 'land' : 'fight';
}
function fight(w: World, p: Player, use: boolean) {
  const f = p.fishing, landlord = f.sp === LANDLORD, s = landlord ? null : SPECIES[f.sp]!; p.using = use;
  const r = tensionStep(f, use, s ? s.pull : .72, RODS[p.rod]!, () => w.rng.next()), eye = w.eye(p), k = clamp(1 - f.dist / f.dist0, 0, 1);
  if (landlord) { const b = w.boss; if (!b || !b.hookable()) { resetFishing(p); return; } f.x = b.x; f.y = b.y - 1; f.z = b.z; }
  else { // the hook is dragged in towards the deck edge while the fish weaves
    const dx = p.mv.x - f.x, dz = p.mv.z - f.z, d = Math.hypot(dx, dz), want = 4 + (1 - k) * (f.dist0 - 4), m = d > want ? (d - want) * .06 : 0, weave = Math.sin(f.t * 3.1) * f.surge * 1.6 * DT;
    if (d > .1) { const nx = f.x + dx / d * m - dz / d * weave, nz = f.z + dz / d * m + dx / d * weave; if (floorAt(w.level, nx, nz, .8, 2) === -Infinity) { f.x = nx; f.z = nz; } }
  }
  if (r === 'fight') return;
  if (r !== 'land') { w.fx(r === 'snap' ? FX.snap : FX.slack, eye.x, eye.y, eye.z, p.id); if (f.shoal && r === 'snap') { w.takeShoal(f.shoal); f.shoal = null; } resetFishing(p); if (r === 'snap') p.mv.vx += Math.sin(p.yaw) * 3; if (r === 'snap') p.mv.vz += Math.cos(p.yaw) * 3; return; }
  if (landlord) { w.boss!.reeled(w, p.id); resetFishing(p); return; }
  // It leaves the clouds at speed and lands somewhere inconvenient behind you.
  let tx = clamp(p.mv.x * .8, -6.5, 6.5) + w.rng.range(-1, 1), tz = clamp(p.mv.z - 3, -1.5, 5) + w.rng.range(-.8, .8);
  if (Math.hypot(tx - p.mv.x, tz - p.mv.z) > 15) { const len = Math.hypot(p.mv.x, p.mv.z), r = 3.4; tx = p.mv.x - p.mv.x / len * r; tz = p.mv.z - p.mv.z / len * r; if (floorAt(w.level, tx, tz, .4, p.mv.y + 3) === -Infinity) { tx = p.mv.x; tz = p.mv.z; } }
  const e = w.spawnFish(f.sp, f.x, CLOUD_Y + .6, f.z, f.gilded), rise = p.mv.y + 5.2 - e.y, vy = Math.sqrt(2 * 16 * rise), T = vy / 16 + Math.sqrt(2 * 4.6 / 16);
  e.body!.setGravityScale(1, true); w.kick(e, (tx - e.x) / T, vy, (tz - e.z) / T, true); e.vx = (tx - e.x) / T; e.vy = vy; e.vz = (tz - e.z) / T; e.owner = p.id; e.data = Math.min(vy / 16, .9); e.col!.setCollisionGroups(0); e.fish!.hop = T + 2.2; e.fish!.t = -T - 2.2; if (e.sub === SP.prickle) e.fish!.hop = T * .8;
  w.fx(FX.launch, f.x, CLOUD_Y, f.z, f.sp, f.gilded ? 1 : 0); if (f.shoal) w.takeShoal(f.shoal); f.shoal = null; w.onCaught(f.sp, f.gilded, p.id); p.stats.caught++; resetFishing(p);
}
