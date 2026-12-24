// What falls out of a gun lands on the ground like a thing, not like a picture of one. And a line hangs like a line.
import test from 'node:test'; import assert from 'node:assert/strict';
const { Spent, catenary } = await import('../src/client/gfx/spent.ts');
const flat = { ground: () => 0, sea: () => -9 };
test('a dropped magazine falls, clatters a few times, each time softer, and lies still on the ground', () => {
  const s = new Spent({ x: 0, y: 1.4, z: 0 }, { x: .4, y: -.5, z: -.3 }, .012), hits: number[] = []; let t = 0; for (; t < 6; t += 1 / 60) { for (const e of s.step(1 / 60, flat)) { assert.equal(e.what, 'clatter'); hits.push(e.k); } assert.ok(s.p.y >= .011, `not into the ground: ${s.p.y}`); }
  assert.ok(hits.length >= 2 && hits.length <= 6, `${hits.length} knocks`); for (let i = 1; i < hits.length; i++) assert.ok(hits[i]! < hits[i - 1]!, 'softer each time'); assert.ok(s.still, 'comes to rest'); const p = { ...s.p }; s.step(1 / 60, flat); assert.deepEqual({ ...s.p }, p);
});
test('the first knock comes when a falling thing would arrive, at any frame rate', () => { for (const hz of [30, 60, 144]) { const s = new Spent({ x: 0, y: 1.4, z: 0 }, { x: 0, y: 0, z: 0 }, .012); let t = 0; while (!s.step(1 / hz, flat).length) t += 1 / hz; const want = Math.sqrt(2 * (1.4 - .012) / 9.8); assert.ok(Math.abs(t - want) < .045, `${hz}: ${t.toFixed(3)} s, not ${want.toFixed(3)}`); } });
test('over the sea it goes in with one splash and sinks out of sight', () => { const s = new Spent({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 0 }, .012), what: string[] = []; for (let i = 0; i < 400; i++) for (const e of s.step(1 / 60, { ground: () => -3, sea: () => 0 })) what.push(e.what); assert.deepEqual(what, ['splash']); assert.ok(s.p.y < -.5 && s.gone); });
test('it lies on a slope or a pier, not at sea level, and is tidied away after a while', () => { const s = new Spent({ x: 0, y: 3, z: 0 }, { x: 0, y: 0, z: 0 }, .012); for (let i = 0; i < 200; i++) s.step(1 / 60, { ground: () => 1.1, sea: () => 0 }); assert.ok(Math.abs(s.p.y - 1.112) < .01, String(s.p.y)); assert.ok(!s.gone); for (let i = 0; i < 900; i++) s.step(1 / 60, { ground: () => 1.1, sea: () => 0 }); assert.ok(s.gone); });
test('a slack line hangs in a catenary: level in the middle, steepest at the ends, and deeper than a bow of the same length', () => {
  assert.ok(Math.abs(catenary(0, .2)) < 1e-9 && Math.abs(catenary(1, .2)) < 1e-9); assert.ok(Math.abs(catenary(.5, .2) - 1) < 1e-9); for (const r of [.02, .13, .5]) { const slope = (u: number) => (catenary(u + .01, r) - catenary(u, r)) / .01; assert.ok(slope(0) > slope(.2) && slope(.2) > slope(.4), 'steeper towards the ends'); assert.ok(Math.abs(slope(.495)) < .02); assert.ok(Math.abs(catenary(.3, r) - catenary(.7, r)) < 1e-9, 'the same both ways'); }
  assert.ok(catenary(.2, .6) > catenary(.2, .02), 'a very slack one is fuller near the ends');
});
