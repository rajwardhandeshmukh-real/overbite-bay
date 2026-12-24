import { test } from 'node:test'; import assert from 'node:assert/strict';
import { rig, sp } from './rig.ts'; import { AI, EF, EK, FX, QUESTS, SPECIES } from '../src/shared/content.ts'; import { groundAt } from '../src/shared/terrain.ts'; import type { Ent } from '../src/sim/world.ts';
const Q = (t: string) => QUESTS.findIndex(q => q.title === t);
const setup = (run = {}, players = 1) => { const r = rig(players, 5, { bots: false, run }); r.run(.3); const w = r.host.w; for (const e of [...w.ents]) w.remove(e); return { r, w, d: r.host.d, p: w.players[0]! }; };
const hit = (w: any, e: Ent, by = 0) => w.damage(e, 9999, by, { x: 0, y: 1, z: 0 }, 0);
/** Straight out to sea from a player standing on the south beach. */
const inSea = (w: any, name: string) => { const e: Ent = w.spawnFish(sp(name), 8, .1, 62); e.fish!.dazed = 0; return e; };
const onBeach = (w: any, p: any) => { Object.assign(p.mv, { x: 14, z: 38, y: groundAt(w.level, 14, 38) + .05, vx: 0, vy: 0, vz: 0 }); };

test('fish dealt with before the job was taken still count for it', () => {
  const { r, w, d, p } = setup({ quest: Q('A firm letter'), step: 0 }); hit(w, w.spawnFish(sp('Nibblet'), 0, 3, 30)); assert.equal(d.run.step, 0); (d as any).talk(0, p); assert.equal(d.run.step, 1); assert.equal(d.run.count, 1); hit(w, w.spawnFish(sp('Nibblet'), 0, 3, 30)); assert.equal(d.run.step, 2); r.run(.1);
});
test('fish dealt with while an earlier job was still open count for the next one', () => {
  const { w, d, p } = setup({ quest: Q('Wet paperwork'), step: 1 }); for (let i = 0; i < 2; i++) hit(w, w.spawnFish(sp('Nibblet'), 0, 3, 30)); w.onCatch(0, false, 0, 1); assert.equal(d.run.step, 2); (d as any).talk(0, p); assert.equal(d.run.quest, Q('A firm letter')); (d as any).talk(0, p); assert.equal(d.run.step, 2, 'both were already dealt with');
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
