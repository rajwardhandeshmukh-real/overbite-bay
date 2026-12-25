import { test } from 'node:test'; import assert from 'node:assert/strict';
import { aimAt, bare, rig, sp } from './rig.ts'; import { AI, BT, EF, EK, FX, QUESTS, SPECIES } from '../src/shared/content.ts'; import { groundAt, slopeAt } from '../src/shared/terrain.ts'; import { blocked, floorAt } from '../src/shared/move.ts'; import { aimed } from '../src/shared/reach.ts'; import type { Ent } from '../src/sim/world.ts';
const Q = (t: string) => QUESTS.findIndex(q => q.title === t);
const setup = (run = {}, players = 1) => { const r = rig(players, 5, { bots: false, run }); r.run(.3); const w = r.host.w; for (const e of [...w.ents]) w.remove(e); return { r, w, d: r.host.d, p: w.players[0]! }; };
const hit = (w: any, e: Ent, by = 0) => w.damage(e, 9999, by, { x: 0, y: 1, z: 0 }, 0);
/** Straight out to sea from a player standing on the south beach. */
const inSea = (w: any, name: string) => { const e: Ent = w.spawnFish(sp(name), 8, .1, 62); e.fish!.dazed = 0; return e; };
const onBeach = (w: any, p: any) => { Object.assign(p.mv, { x: 14, z: 38, y: groundAt(w.level, 14, 38) + .05, vx: 0, vy: 0, vz: 0 }); };

test('fish dealt with before the job was taken still count for it', () => {
  const { r, w, d, p } = setup({ quest: Q('A firm letter'), step: 0 }); hit(w, w.spawnFish(sp('Minor Claim'), 0, 3, 30)); assert.equal(d.run.step, 0); (d as any).talk(0, p); assert.equal(d.run.step, 1); assert.equal(d.run.count, 1); hit(w, w.spawnFish(sp('Minor Claim'), 0, 3, 30)); assert.equal(d.run.step, 2); r.run(.1);
});
test('fish dealt with while an earlier job was still open count for the next one', () => {
  const { w, d, p } = setup({ quest: Q('Wet paperwork'), step: 1 }); for (let i = 0; i < 2; i++) hit(w, w.spawnFish(sp('Minor Claim'), 0, 3, 30)); w.onCatch(0, false, 0, 1); assert.equal(d.run.step, 2); (d as any).talk(0, p); assert.equal(d.run.quest, Q('A firm letter')); (d as any).talk(0, p); assert.equal(d.run.step, 2, 'both were already dealt with');
});
test('one fish never counts for two jobs, and the giant has to be beaten after the job is given', () => {
  const { w, d, p } = setup({ quest: Q('Local wildlife') - 1, isle: 0, open: 2, step: 0 }); (d as any).goal('boss', 1); (d as any).talk(0, p); assert.equal(d.run.step, 1); assert.equal(d.run.count, 0); void w;
});
test('a Grenadier that blows itself up after being hit counts as dealt with', () => {
  const { r, w } = setup({ isle: 2, open: 3, quest: 14 }); const e = w.spawnFish(sp('Grenadier'), 0, 3, 34), seen: number[] = []; const old = w.onKill; w.onKill = (x, q, s) => { seen.push(x.sub); old(x, q, s); }; e.fish!.dazed = 0; w.damage(e, e.max * .7, 0, { x: 0, y: 0, z: 0 }, 0); r.run(4); assert.ok(!w.ents.includes(e), 'it went off'); assert.deepEqual(seen, [e.sub]);
});
test('a live fish that ends up in the sea comes back out for you, every kind on every island', () => {
  for (const [n, s] of SPECIES.entries()) {
    const { r, w, p } = setup({ isle: s.isle, open: 3 }), S = w.level.spawns[0]!; let z = S.z; while (groundAt(w.level, S.x + 6, z) > .8) z += .5; Object.assign(p.mv, { x: S.x + 6, z: z - 2, y: groundAt(w.level, S.x + 6, z - 2) + .05, vx: 0, vy: 0, vz: 0 }); while (groundAt(w.level, S.x + 6, z) > -2) z += .5;
    const e = w.spawnFish(n, S.x + 6, .1, z + 2); e.fish!.dazed = 0; let back = false; for (let i = 0; i < 9 * 60 && !back; i++) { p.hp = 100; p.downT = 0; r.run(1 / 60); assert.ok(w.ents.includes(e), `${s.name} left after ${(i / 60).toFixed(1)} s`); back = groundAt(w.level, e.x, e.z) > .3; } assert.ok(back, `${s.name} came ashore`); assert.equal(e.hp, e.max); assert.ok(!(e.flags & EF.dead));
  }
});
test('it goes on for as long as you are standing', () => {
  const { r, w, p } = setup(); onBeach(w, p); const e = inSea(w, 'Barrelcuda'); for (let i = 0; i < 100 * 60; i++) { p.hp = 100; p.downT = 0; r.run(1 / 60); assert.ok(w.ents.includes(e), `gone after ${(i / 60).toFixed(0)} s`); }
});
test('the boat and the pier posts do not stop it: it swims round them', () => {
  const stuck: string[] = []; for (const [x, z] of [[7.4, 62], [7, 66], [6.6, 61.5], [3.4, 60], [-3, 57], [8, 64]] as const) { const { r, w, p } = setup(); Object.assign(p.mv, { x: 0, z: 70, y: -1.2, vx: 0, vy: 0, vz: 0 }); const e = w.spawnFish(sp('Barrelcuda'), x, .1, z); e.fish!.dazed = 0; let near = 99; for (let i = 0; i < 9 * 60 && near > 2; i++) { r.run(1 / 60); near = Math.min(near, Math.hypot(e.x - p.mv.x, e.z - p.mv.z)); } if (near > 2) stuck.push(`${x},${z} got to ${near.toFixed(1)} m`); } assert.deepEqual(stuck, []);
});
test('it swims at you if you are swimming, and bites', () => {
  const { r, w, p } = setup(); Object.assign(p.mv, { x: 0, z: 70, y: -1.2, vx: 0, vy: 0, vz: 0 }); const e = w.spawnFish(sp('Barrelcuda'), 7, .1, 66); e.fish!.dazed = 0; let near = 99, bitten = false; for (let i = 0; i < 8 * 60; i++) { r.run(1 / 60); near = Math.min(near, Math.hypot(e.x - p.mv.x, e.z - p.mv.z)); bitten ||= p.hp < 97; } assert.ok(near < 2, `closest ${near.toFixed(1)} m`); assert.ok(bitten, 'it bit');
});
test('it goes home once everybody is down', () => {
  const { r, w, p } = setup(); onBeach(w, p); const e = inSea(w, 'Barrelcuda'); p.hp = 1; w.hurt(p, 50); p.downT = 30; r.run(5); assert.ok(!w.ents.includes(e));
});
test('a dead fish in the sea is still yours: it floats back, it does not vanish', () => {
  const { r, w, p } = setup(); onBeach(w, p); const e = inSea(w, 'Barrelcuda'); hit(w, e); r.run(20); assert.ok(w.ents.includes(e)); void AI; void EK; void FX;
});
test('a fish shut in behind something solid jumps out at you, every kind', () => {
  const bad: string[] = [], at = (s: any, x: number, z: number) => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); return { x: s.x + x * c + z * n, z: s.z - x * n + z * c }; };
  for (const isle of [0, 2]) for (const [place, fx, fz, px, pz] of [['wreck', 0, 1.5, 5.4, 1.5], ['wreck', 0, -3, -5, -3], ['wreck', -.5, 0, 9, -4], ['hut', 0, -1, .5, 6.5], ['hut', 0, -1, .5, -5.5]] as const) for (const [n, s] of SPECIES.entries()) {
    if (place === 'hut' && s.name === 'Great White Collar') continue; /* too big to get in over the counter, so it can never be in there */
    const { r, w, p } = setup({ isle, open: 3 }), S = w.level.structs.find((o: any) => o.t === place)!, f = at(S, fx, fz), q = at(S, px, pz), y = Math.max(.3, groundAt(w.level, q.x, q.z)); Object.assign(p.mv, { x: q.x, z: q.z, y: y + .05, vx: 0, vy: 0, vz: 0 });
    const e = w.spawnFish(n, f.x, S.y + (place === 'hut' ? .5 + s.r * 1.3 : 2.2), f.z); e.fish!.dazed = .5; const sees = () => { const o = { x: p.mv.x, y: p.mv.y + 1.4, z: p.mv.z }, d = { x: e.x - o.x, y: e.y + .1 - o.y, z: e.z - o.z }, l = Math.hypot(d.x, d.y, d.z); return l < 14 && w.ray(o, { x: d.x / l, y: d.y / l, z: d.z / l }, l).t > l - e.r - .15; };
    let seen = 0, i = 0; for (; i < 20 * 60 && seen < 30; i++) { Object.assign(p.mv, { x: q.x, z: q.z, vx: 0, vz: 0 }); p.hp = 100; p.downT = 0; r.run(1 / 60); if (!w.ents.includes(e)) break; seen = sees() ? seen + 1 : 0; } if (seen < 30 && w.ents.includes(e)) bad.push(`${isle} ${place} to ${px},${pz} ${s.name} at ${(e.x - S.x).toFixed(1)},${(e.y - S.y).toFixed(1)},${(e.z - S.z).toFixed(1)}`);
  }
  assert.deepEqual(bad, []);
});
test('standing on a roof is not safe: it jumps up after you', () => {
  const bad: string[] = []; for (const [n, s] of SPECIES.entries()) { if (s.ai === AI.spit || s.ai === AI.fly) continue; const { r, w, p } = setup({ isle: 0, open: 3 }), S = w.level.structs.find((o: any) => o.t === 'container')!, top = floorAt(w.level, S.x, S.z, .2, 9); Object.assign(p.mv, { x: S.x, z: S.z, y: top + .02, vx: 0, vy: 0, vz: 0 }); const e = w.spawnFish(n, S.x + 4.5, groundAt(w.level, S.x + 4.5, S.z + 1) + .6, S.z + 1); e.fish!.dazed = .3; let up = false; for (let i = 0; i < 14 * 60 && !up; i++) { Object.assign(p.mv, { x: S.x, z: S.z, vx: 0, vz: 0 }); p.hp = 100; p.downT = 0; r.run(1 / 60); if (!w.ents.includes(e)) break; up = Math.hypot(e.x - p.mv.x, e.z - p.mv.z) < 3.4 && e.y > top - .1; } if (!up && w.ents.includes(e)) bad.push(s.name); } assert.deepEqual(bad, []);
});
test('a finished fish never stays where nobody can get it: roofs, the container, behind the counter', () => {
  const bad: string[] = [], out = (w: any, e: Ent, hut: any) => { const dx = e.x - hut.x, dz = e.z - hut.z, c = Math.cos(hut.yaw), n = Math.sin(hut.yaw), x = dx * c - dz * n, z = dx * n + dz * c; return e.y - groundAt(w.level, e.x, e.z) < 1.6 && !(Math.abs(x) < 2.7 && z > -2 && z < 1 && e.y < hut.y + 1.25); /* lying on the counter is fine */ };
  for (const isle of [0, 1, 2]) for (const name of ['Minor Claim', 'Sturgeon General']) { const { r, w, p } = setup({ isle, open: 3 }), hut = w.level.structs.find((o: any) => o.t === 'hut')!; Object.assign(p.mv, { x: hut.x + 12, z: hut.z + 9 }); p.mv.y = groundAt(w.level, p.mv.x, p.mv.z) + .05;
    const spots: [string, number, number, number][] = [['behind the counter', hut.x, hut.y + 1, hut.z]]; for (const s of w.level.structs) if (['hut', 'cabin', 'container', 'bigtooth', 'slots', 'fang', 'scale'].includes(s.t)) { let top = 0, x = s.x, z = s.z; for (const [a, b] of [[0, 0], [.3, 0], [0, .3], [0, -1.8]]) { const f = floorAt(w.level, s.x + a!, s.z + b!, .1, 99); if (f > top) { top = f; x = s.x + a!; z = s.z + b!; } } spots.push([s.t, x, top + .6, z]); }
    for (const [t, x, y, z] of spots) { const e = w.spawnFish(sp(name), x, y, z); hit(w, e); w.vel(e, 0, 0, 0, true); r.run(16); if (!w.ents.includes(e)) { if (t !== 'scale') bad.push(`${isle} ${t} ${name} vanished`); /* on the scale it was sold */ } else if (e.wet <= 0 && !out(w, e, hut)) bad.push(`${isle} ${t} ${name} left at ${(e.x - x).toFixed(1)},${(e.y - groundAt(w.level, e.x, e.z)).toFixed(1)},${(e.z - z).toFixed(1)}`); w.remove(e); } }
  assert.deepEqual(bad, []);
});
test('a finished fish on the deck of the wreck or the tower stays where it is', () => {
  for (const [isle, t, dz, up] of [[0, 'wreck', 3, 2.4], [1, 'tower', 0, 5.8]] as const) { const { r, w } = setup({ isle, open: 3 }), s = w.level.structs.find((o: any) => o.t === t)!, x = s.x + dz * Math.sin(s.yaw), z = s.z + dz * Math.cos(s.yaw), e = w.spawnFish(sp('Clampdown'), x, s.y + up, z); hit(w, e); w.vel(e, 0, 0, 0, true); r.run(3); const a = { x: e.x, y: e.y, z: e.z }; r.run(9); assert.ok(Math.hypot(e.x - a.x, e.y - a.y, e.z - a.z) < .6, `${t}: moved ${Math.hypot(e.x - a.x, e.y - a.y, e.z - a.z).toFixed(1)} m`); }
});
test('a finished fish stays on the sand where it came to rest, and does not roll into the sea', () => {
  const bad: string[] = []; let tried = 0, seed = 7; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (const isle of [0, 1, 2]) { const { w, p, go } = bare(isle, 1), L = w.level, own = SPECIES.map((s, i) => ({ s, i })).filter(o => o.s.isle === isle); Object.assign(p.mv, { x: 0, z: 0, y: 20 });
    for (let n = 0; n < 30; n++) { let x = 0, z = 0, ok = false; for (let i = 0; i < 2000 && !ok; i++) { const a = R() * 6.28, d = 14 + R() * 45; x = Math.cos(a) * d; z = Math.sin(a) * d; const g = groundAt(L, x, z), k = slopeAt(L, x, z); ok = g > .5 && g < 2.2 && Math.hypot(k.x, k.z) < .5 && !blocked(L, x, g + .5, z, 1.2) && [0, 1, 2, 3, 4, 5].every(i => { const s = slopeAt(L, x + Math.cos(i * 1.05) * 2, z + Math.sin(i * 1.05) * 2); return Math.hypot(s.x, s.z) < .8; }) /* a beach, not the edge of a cliff or a pool */ && !L.lava.some(l => Math.hypot(x - l.x, z - l.z) < l.r + 3); } if (!ok) continue;
      for (const e of [...w.ents]) if (e.kind === EK.fish) w.remove(e); const o = own[n % own.length]!, f = w.spawnFish(o.i, x, groundAt(L, x, z) + o.s.r + .3, z, 1, false); w.damage(f, 99999, p.id, { x: 0, y: 1, z: 0 }, 1); go(2); const x0 = f.x, z0 = f.z; go(10); tried++; const d = Math.hypot(f.x - x0, f.z - z0); if (d > .8) bad.push(`isle ${isle}, ${o.s.name}: ${d.toFixed(1)} m, from ground ${groundAt(L, x0, z0).toFixed(1)} to ${groundAt(L, f.x, f.z).toFixed(1)}`); } }
  assert.ok(tried > 80, `tried ${tried}`); assert.deepEqual(bad, [], `${bad.length} of ${tried} went for a walk`); });
test('a fish at rest on the sand still flies when hit, moves when something runs into it, and is picked up with one press', () => {
  const { r, w, p } = setup(); onBeach(w, p); const lay = () => { const e = w.spawnFish(sp('Minor Claim'), 15.3, groundAt(w.level, 15.3, 38) + .4, 38); hit(w, e); r.run(2.5); return e; };
  const a = lay(); const x = a.x, z = a.z; r.run(1); assert.ok(Math.hypot(a.x - x, a.z - z) < .02, 'lies still'); w.damage(a, 1, 0, { x: 1, y: .6, z: 0 }, 9); r.run(.5); assert.ok(Math.hypot(a.x - x, a.z - z) > 1.2, `a hit moved it ${Math.hypot(a.x - x, a.z - z).toFixed(2)} m`); w.remove(a);
  for (let k = 0; k < 8; k++) { const b = lay(), bx = b.x, bz = b.z, dx = Math.cos(k * .785), dz = Math.sin(k * .785), sx = bx - dx * 1.2, sz = bz - dz * 1.2, c = w.spawnFish(sp('Clampdown'), sx, groundAt(w.level, sx, sz) + .35, sz); hit(w, c); w.vel(c, dx * 9, -1, dz * 9, true); r.run(.8); assert.ok(Math.hypot(b.x - bx, b.z - bz) > .3, `a fish thrown at it from side ${k} moved it ${Math.hypot(b.x - bx, b.z - bz).toFixed(2)} m`); w.remove(b); w.remove(c); }
  const d = lay(); r.act[0] = { ...aimAt(p.mv, d) }; r.run(.1); r.act[0] = { ...aimAt(p.mv, d), buttons: BT.grab }; r.run(.05); r.act[0] = { ...aimAt(p.mv, d) }; r.run(.4); assert.equal(p.carry, d.id, 'one press picks it up'); assert.ok(d.y > groundAt(w.level, d.x, d.z) + .3, 'and lifts it'); });
test('you can pick up a fish at your feet and an easy stoop away, uphill and downhill, but nothing further off', () => {
  const L = { ...bare(0, 1).w.level, solids: [], structs: [], npcs: [], spots: [] } as any, reach = (across: number, down: number) => { const x = 15.3, z = 38, y = groundAt(L, x, z) + 40, m = { x, y, z }, e: any = { kind: EK.fish, sub: sp('Minor Claim'), flags: EF.dead, size: 1, x: x + across, y: y - down + .13, z, q: { x: 0, y: 0, z: 0, w: 1 } }, a = aimAt(m, e); return aimed(L, m, a.yaw, a.pitch, [e])?.e === e; }; /* 40 m up, where no sand is in the way */
  for (const [across, down] of [[.4, 0], [1, 0], [1.45, 0], [1.3, .35], [1.1, .6], [1.45, -.4], [1.6, -1.2]] as const) assert.ok(reach(across, down), `${across} m away and ${down} m down is within reach`);
  for (const [across, down] of [[1.95, 0], [1.9, .3], [1.6, .9], [2.5, -.6], [2.6, -1.4], [.3, 1.7]] as const) assert.ok(!reach(across, down), `${across} m away and ${down} m down is too far`); });
