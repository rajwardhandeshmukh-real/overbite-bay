import { test } from 'node:test'; import assert from 'node:assert/strict';
import { bare, look, sp } from './rig.ts'; import { BT, PROP } from '../src/shared/content.ts'; import { groundAt } from '../src/shared/terrain.ts';
const FISH = ['Clampdown', 'Minor Claim', 'Act of Cod', 'Barrelcuda', 'Inflated Claim'];
/** Somebody stands on open beach with a finished fish, or a crate, against their legs. Then `move` takes their body somewhere else in one go. How fast is it afterwards, at most, and is it still on the island? */
const fastest = (move: (r: ReturnType<typeof bare>) => void) => {
  const out: { what: string; v: number; gone: boolean }[] = [];
  for (const name of [...FISH, 'crate']) for (let k = 0; k < 8; k++) {
    const r = bare(0, 5), { w, p, go } = r; for (const e of [...w.ents]) w.remove(e); const x = 14 + k * .7, z = 38.5, put = () => Object.assign(p.mv, { x, z, y: groundAt(w.level, x, z), vx: 0, vy: 0, vz: 0 });
    put(); go(.1, put); const a = k * Math.PI / 4, d = .5 + (k % 3) * .12, X = x + Math.sin(a) * d, Z = z + Math.cos(a) * d, Y = groundAt(w.level, X, Z) + .5, e = name === 'crate' ? w.spawnProp(PROP.crate, X, Y, Z) : w.spawnFish(sp(name), X, Y, Z, 1); if (e.fish) w.kill(e, p.id);
    go(1.2, put); w.vel(e, (x - e.x) * 2, 0, (z - e.z) * 2, true); go(.25, put); /* leaning on them */ move(r); let v = 0; go(3, () => { if (w.find(e.id)) v = Math.max(v, Math.hypot(e.vx, e.vy, e.vz)); }); out.push({ what: name, v, gone: !w.find(e.id) });
  }
  return out.sort((a, b) => b.v - a.v);
};
const fine = (l: ReturnType<typeof fastest>, when: string) => { const bad = l.filter(o => o.v > 14 || o.gone); assert.equal(bad.length, 0, `${when}: ${bad.length} of ${l.length} were flung, ${bad.slice(0, 5).map(o => `${o.what} at ${o.v.toFixed(0)} m/s${o.gone ? ', off the island' : ''}`).join('; ')}`); };

test('whoever goes down does not fling what lies at their feet', () => { fine(fastest(({ w, p }) => { p.hurtT = 0; w.hurt(p, 500); assert.ok(p.downT > 0); }), 'going down'); });
test('whoever is helped up does not fling what has rolled over them', () => { fine(fastest(({ w, p, go }) => { p.hurtT = 0; w.hurt(p, 500); go(1); const q = w.addPlayer(1, look('Friend')); Object.assign(q.mv, { x: p.mv.x + 1.6, y: p.mv.y, z: p.mv.z }); go(2, () => { if (p.downT > 0) q.queue.push({ seq: q.lastSeq + 1, buttons: BT.grab, mx: 0, mz: 0, yaw: 0, pitch: 1.2, slot: 0, vt: w.time }); }); assert.ok(p.downT <= 0 && p.hp < 100, 'the friend has helped them up'); }), 'helped up'); });
test('somebody who is moved a few metres in one go does not hit things on the way', () => { fine(fastest(({ p }) => { Object.assign(p.mv, { x: p.mv.x * .92, z: p.mv.z * .92, y: 3 }); }), 'moved'); });
test('walking into a thing still pushes it', () => {
  const { w, p, go } = bare(0, 5); for (const e of [...w.ents]) w.remove(e); const x = 15, z = 38, e = w.spawnProp(PROP.crate, x, groundAt(w.level, x, z - 1.4) + .5, z - 1.4); Object.assign(p.mv, { x, z, y: groundAt(w.level, x, z) }); go(.8); const z0 = e.z; go(1.2, () => { p.queue.push({ seq: p.lastSeq + 1, buttons: 0, mx: 0, mz: -1, yaw: 0, pitch: 0, slot: 0, vt: w.time }); }); assert.ok(z0 - e.z > .5, `pushed ${(z0 - e.z).toFixed(2)} m`);
});
test('a friend whose keys arrive six at a time on a bad line runs into things as gently as anybody', () => {
  const push = (bunch: number) => { let top = 0; for (const name of [...FISH, 'crate']) for (let k = 0; k < 6; k++) { const { w, p, go } = bare(0, 5); for (const e of [...w.ents]) w.remove(e); const x = 14 + k * .6, z = 40, Z = z - 1.6 - k * .13, Y = groundAt(w.level, x, Z) + .5, e = name === 'crate' ? w.spawnProp(PROP.crate, x, Y, Z) : w.spawnFish(sp(name), x, Y, Z, 1); if (e.fish) w.kill(e, p.id); Object.assign(p.mv, { x, z, y: groundAt(w.level, x, z) }); go(1); let n = 0, seq = p.lastSeq; go(1.3, () => { if (n++ % bunch === 0) for (let i = 0; i < bunch; i++) p.queue.push({ seq: ++seq, buttons: BT.sprint, mx: 0, mz: -1, yaw: 0, pitch: 0, slot: 0, vt: w.time }); top = Math.max(top, Math.hypot(e.vx, e.vy, e.vz)); }); } return top; };
  const good = push(1), bad = push(6); assert.ok(good < 17, `on a good line ${good.toFixed(1)} m/s`); assert.ok(bad < good + 1.5, `on a bad line ${bad.toFixed(1)} m/s, on a good one ${good.toFixed(1)}`);
});
