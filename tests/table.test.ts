// The weapon table is the only place where the numbers of a weapon are written: what the shop shows is what happens.
import test from 'node:test'; import assert from 'node:assert/strict'; import { aimAt, bare } from './rig.ts';
import { BT, EK, FX, PROJ, TICK, upgDmg, UPG_MAX, W, WEAPONS } from '../src/shared/content.ts'; import { EYE } from '../src/shared/move.ts'; import { BA, BossFight } from '../src/sim/bosses.ts'; import type { Player, World } from '../src/sim/world.ts';
const key = (w: World, p: Player, id: number, buttons = 0, yaw = 0, pitch = 0) => p.queue.push({ buttons, mx: 0, mz: 0, yaw, pitch, slot: id + 1, seq: w.tick + 1, vt: w.tick });
const armed = (id: number, lvl = 0) => { const r = bare(0), { w, p } = r; w.owned.fill(true); w.levels.fill(lvl); Object.assign(p.mv, { x: 0, z: 34, y: 2 }); r.go(.5, () => key(w, p, id)); for (const e of [...w.ents]) w.remove(e); return r; };
/** One pull of the trigger at a fish right in front, and everything it loses at once, without what the fire does later. */
function onFish(id: number, lvl = 0) {
  const { w, p } = armed(id, lvl), e = w.spawnFish(0, 0, 3, 30), hit: number[] = [], real = w.damage.bind(w); w.damage = (x, n, by, d, k, o) => { if (x === e && !o?.burn) hit.push(n); return real(x, n, by, d, k, o); }; e.hp = e.max = 1e6;
  for (let i = 0; i < 40; i++) { for (const b of [e.body, e.tail]) if (b) { b.setTranslation({ x: p.mv.x, y: p.mv.y + EYE - .02, z: p.mv.z - (id === W.case ? 1.4 : 1.8) }, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); } key(w, p, id, i === 2 ? BT.use : 0); w.step(); } return hit.reduce((a, b) => a + b, 0);
}
/** The same at the first giant, before the soft and hard parts of it are counted. */
function onGiant(id: number, lvl = 0) {
  const { w, p } = armed(id, lvl), b = w.boss = new BossFight(w, 0); b.atk = BA.tired; let sum = 0; const real = b.hit.bind(b); b.hit = (h, n, by, d) => { sum += n; real(h, n, by, d); };
  for (let i = 0; i < 40; i++) { const f = b.fwd, n = id === W.case ? 4.6 : 6; b.t = 0; p.hp = 100; Object.assign(p.mv, { x: b.x + f.x * n, z: b.z + f.z * n, y: b.y, vx: 0, vy: 0, vz: 0 }); const a = aimAt(p.mv, { x: b.x + f.x * 2.3, y: b.y + 1.35, z: b.z + f.z * 2.3 }); key(w, p, id, i === 2 ? BT.use : 0, a.yaw, a.pitch); w.step(); } return sum;
}
test('one flare does what the shop says, to a fish and to a giant, at every upgrade', () => { for (let l = 0; l <= UPG_MAX; l++) { const want = WEAPONS[W.flare]!.dmg * upgDmg(l); assert.ok(Math.abs(onFish(W.flare, l) - want) < .01, `level ${l}, fish: ${onFish(W.flare, l)} for ${want}`); assert.ok(Math.abs(onGiant(W.flare, l) - want) < .01, `level ${l}, giant: ${onGiant(W.flare, l)} for ${want}`); } });
test('no weapon has a damage of its own hidden in the rules: change the table, and every hit changes with it', () => {
  for (const id of [W.case, W.flare, W.staple, W.shred, W.harpoon]) for (const [name, f] of [['fish', onFish], ['giant', onGiant]] as const) { const g = WEAPONS[id]! as { dmg: number }, was = g.dmg, a = f(id); try { g.dmg = was * 3; const b = f(id); assert.ok(a > 0, `${WEAPONS[id]!.name} hits the ${name}`); assert.ok(Math.abs(b / a - 3) < 1e-6, `${WEAPONS[id]!.name} on a ${name}: ${a} and with three times the damage in the table ${b}`); } finally { g.dmg = was; } }
});
test('a spit ball sent back with the machete is no flare from the shop: it keeps its 26', () => {
  const { w, p } = armed(W.case, 3), f = w.spawnFish(0, 0, 3, 30), got: number[] = [], real = w.damage.bind(w); w.damage = (x, n, by, d, k, o) => { if (!o?.burn) got.push(n); return real(x, n, by, d, k, o); }; f.hp = f.max = 1e6; const e = w.mk(EK.proj, PROJ.spit, p.mv.x, p.mv.y + 1.6, p.mv.z - 1.4, .16); e.vz = 2; e.ttl = 4; e.data = 5;
  for (let i = 0; i < 60; i++) { for (const b of [f.body, f.tail]) if (b) { b.setTranslation({ x: p.mv.x, y: p.mv.y + 1.6, z: p.mv.z - 4 }, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); } key(w, p, W.case, i < 3 ? BT.use : 0, 0, -.08); w.step(); } assert.equal(e.sub, PROJ.flare, 'it was sent back'); assert.deepEqual(got, [26]);
});
void FX; void TICK;
