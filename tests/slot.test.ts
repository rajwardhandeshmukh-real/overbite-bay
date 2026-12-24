// The Lucky Molar: when each reel stops, what the lights do, and what it pays.
import test from 'node:test'; import assert from 'node:assert/strict';
import { PAYS, payout, rungs, RUNG, SPIN_COST, spinEnd, spinResult, stops, tense } from '../src/shared/slots.ts'; import { Act, Reels, lampAt, MOODS, type Lamp } from '../src/client/gfx/slot.ts'; import { Rng } from '../src/shared/math.ts'; import { FX } from '../src/shared/content.ts'; import { rig, sp } from './rig.ts';

const combos = Array.from({ length: 125 }, (_, i) => [Math.floor(i / 25), Math.floor(i / 5) % 5, i % 5]), D = 1 / 60;
test('the reels stop one after another, and the last one takes its time when the first two match', () => {
  for (const r of combos) { const [a, b, c] = stops(r); assert.ok(a > .8 && b > a + .3 && c > b + .3, r.join()); assert.equal(tense(r), r[0] === r[1]); if (tense(r)) assert.ok(c - b > 1.2, 'a pause worth holding your breath for'); else assert.ok(c - b < .8, 'no false hope'); assert.ok(spinEnd(r) > c && spinEnd(r) < c + .6); }
});
test('each reel lands exactly on the picture the host drew', () => {
  for (const r of combos) { const R = new Reels(); R.spin(r); for (let t = 0; t < spinEnd(r) + .6; t += D) R.update(D); R.at.forEach((p, i) => assert.ok(Math.abs((p - r[i]! + 7.5) % 5 - 2.5) < .01, `${r}: reel ${i} shows ${p.toFixed(2)}`)); }
});
test('the reels never jump, not even when you pull again from any picture', () => {
  const R = new Reels(); for (const r of [[0, 0, 0], [4, 4, 1], [2, 3, 1], [1, 1, 1], [0, 4, 2]]) { R.spin(r); let last = [...R.at]; for (let t = 0; t < spinEnd(r) + .6; t += D) { R.update(D); R.at.forEach((p, i) => { const d = p - last[i]!; assert.ok(d > -.35 && d < .45, `reel ${i} moved ${d.toFixed(2)} pictures in one frame at ${t.toFixed(2)} s`); }); last = [...R.at]; } }
});
test('a reel says when it stops, once, at the time the sound is planned for', () => {
  for (const r of [[0, 1, 2], [3, 3, 0]]) { const R = new Reels(), hits: [number, number][] = []; R.spin(r); for (let t = D; t < 5; t += D) for (const i of R.update(D)) hits.push([i, t]); assert.deepEqual(hits.map(h => h[0]), [0, 1, 2]); hits.forEach(([i, t]) => assert.ok(Math.abs(t - stops(r)[i]!) < .04)); }
});
test('the last reel crawls before it stops when two match', () => {
  const pace = (r: number[]) => { const R = new Reels(); R.spin(r); const S = stops(r)[2]; let p = 0; for (let t = 0; t < S - D * 2; t += D) { p = R.at[2]!; R.update(D); } return (R.at[2]! - p) / D; }; assert.ok(pace([1, 1, 3]) < 3, 'you can read the pictures go by'); assert.ok(pace([1, 2, 3]) > 7);
});
test('the machine is brightest when it pays, dull when it does not, and calm in between', () => {
  const lamps: Lamp[] = [...Array.from({ length: 24 }, (_, i): Lamp => ({ k: 'bulb', i, n: 24 })), ...(['magenta', 'cyan', 'gold', 'lime'] as const).map((k): Lamp => ({ k, i: 0, n: 1 }))];
  const light = (m: typeof MOODS[number]) => { let s = 0; for (let t = 0; t < 2; t += .05) for (const l of lamps) s += lampAt(m, t, l).reduce((a, b) => a + b, 0); return s / 40 / lamps.length; };
  assert.ok(light('jackpot') > light('win') && light('win') > light('idle') && light('idle') > light('lose') * 1.5); assert.ok(light('spin') > light('idle'));
  for (const m of MOODS) for (let t = 0; t < 3; t += .02) for (const l of lamps) for (const v of lampAt(m, t, l)) assert.ok(v >= 0 && v < 5 && Number.isFinite(v));
  for (const k of ['magenta', 'cyan', 'gold', 'lime'] as const) { const c = lampAt('idle', 0, { k, i: 0, n: 1 }); assert.ok(Math.max(...c) > 1, `${k} glows`); assert.ok(Math.min(...c) / Math.max(...c) < .25, `${k} is a pure colour, not a faded one`); }
});
test('nothing on the machine flashes as a whole more than three times a second', () => {
  const lamps: Lamp[] = Array.from({ length: 24 }, (_, i): Lamp => ({ k: 'bulb', i, n: 24 })), sum = (m: typeof MOODS[number], t: number) => lamps.reduce((s, l) => s + lampAt(m, t, l).reduce((a, b) => a * 1 + b, 0), 0) + (['magenta', 'cyan', 'gold', 'lime'] as const).reduce((s, k) => s + 6 * lampAt(m, t, { k, i: 0, n: 1 }).reduce((a, b) => a + b, 0), 0);
  for (const m of MOODS) { const v = Array.from({ length: 400 }, (_, i) => sum(m, i / 100)), mean = v.reduce((a, b) => a + b, 0) / v.length; let ups = 0, low = v[0]!; for (const x of v) { if (x < low) low = x; if (x > low + mean * .2) { ups++; low = Infinity; } else if (low === Infinity) low = x; if (low === Infinity) low = x; } assert.ok(ups / 4 <= 3, `${m}: ${ups / 4} flashes a second`); }
});
test('what it pays is what the table on the front says, and it keeps about a tenth', () => {
  for (const r of combos) { const [x, y, z] = r as [number, number, number], p = payout(r); if (x === y && y === z) assert.equal(p, PAYS.three[x]); else if (x === y || y === z || x === z) assert.equal(p, PAYS.two[x === y ? x : z]); else assert.equal(p, 0); }
  const rng = new Rng(4); let s = 0; for (let i = 0; i < 60000; i++) { const o = spinResult(rng); assert.equal(o.pay, payout(o.reels)); s += o.pay; } assert.ok(s / 60000 > .82 && s / 60000 < .98, `returns ${(s / 60000).toFixed(3)}`);
});
test('the money arrives after the last reel has stopped, and the event says how big a win it was', () => {
  const G = rig(1, 3, { bots: false, run: { isle: 0, open: 3, quest: 14, step: 0, coins: 5000 } }); G.run(.2); const w = G.host.w, d = G.host.d as any, p = w.players[0]!; let seen = 0;
  for (let k = 0; k < 40; k++) { const ev: number[][] = [], fx = w.fx.bind(w); w.fx = ((...a: number[]) => { ev.push(a); return (fx as any)(...a); }) as any; const had = d.run.coins; d.pull(p); const pay = d.spin.pay, due = spinEnd(d.spin.reels); let t = 0; while (d.spin && t < 6) { G.run(D); t += D; } w.fx = fx as any; const e = ev.find(o => o[0] === FX.win || o[0] === FX.lose)!; assert.ok(e, 'it finished'); assert.equal(e[0], pay ? FX.win : FX.lose); if (pay) { assert.equal(e[4], pay * SPIN_COST[0]); assert.equal(e[6], pay); seen++; } assert.equal(d.run.coins, had - SPIN_COST[0] + pay * SPIN_COST[0]); assert.ok(Math.abs(t - due) < .05); } assert.ok(seen > 5);
});
void sp;
test('the machine lights up, turns and pays in the real scene, on every island', async () => {
  const { buildLevel } = await import('../src/shared/terrain.ts'), { view } = await import('./lib/stage.ts');
  for (const isle of [0, 1, 2]) { const v = view(buildLevel(isle)), M = v.molar; assert.ok(M, 'it is there'); const meshes: any[] = []; M.root.traverse((o: any) => o.isMesh && meshes.push(o)); assert.ok(meshes.length <= 4, 'four things to draw, no more'); { const n = meshes.reduce((k, m) => k + (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3, 0); assert.ok(n < 3450, `${n} triangles`); }
    const uv = M.face.geometry.attributes.uv.array, col = M.neon.geometry.attributes.color.array, sum = () => col.reduce((a: number, b: number) => a + b, 0), a = [...uv], idle = sum(); M.spin([2, 2, 1]); for (let t = 0; t < 1; t += D) M.update(D, 3); assert.notDeepEqual([...uv].slice(0, 60), a.slice(0, 60)); assert.deepEqual([...uv].slice(-24), a.slice(-24), 'the sign stands still');
    for (let t = 0; t < 2; t += D) M.update(D, 3); assert.equal(M.act.mood, 'tense'); for (let t = 0; t < 1; t += D) M.update(D, 3); M.end(14); M.update(.1, 3); assert.equal(M.act.mood, 'jackpot'); assert.ok(sum() > idle * 1.2); for (let t = 0; t < 11; t += D) M.update(D, 3); assert.equal(M.act.mood, 'idle');
    const p = M.at(0, 0, 1), s = buildLevel(isle).spots.find(o => o.id === 'slots')!; assert.ok(Math.hypot(p.x - s.x, p.z - s.z) < .5, 'it faces the place you stand'); }
});
test('leaving while the reels turn still pays what was drawn', () => {
  const r = rig(1, 4, { bots: false, run: { isle: 2, open: 3, coins: 5000 } }); r.run(.5); const d = r.host.d; let saved = 0; d.onSave = s => { saved = s.coins; }; for (let i = 0; i < 60; i++) { d.spin = null; const c = d.run.coins; d.spin = { t: 2, reels: [0, 0, 0], pay: 4, bet: 400, by: 0 } as never; d.flush(); assert.equal(saved, c + 1600); assert.equal(d.spin, null); break; }
});
test('a reel snaps a little past its picture and springs back onto it', () => {
  const E = .002; for (const r of [[0, 1, 2], [3, 3, 1]]) { const S = stops(r), first = new Reels(); first.spin(r); for (let t = 0; t < S[2] + 1.5; t += E) first.update(E); const rest = [...first.at], R = new Reels(), top = [0, 0, 0], late = [0, 0, 0]; R.spin(r);
    for (let t = E; t < S[2] + 1; t += E) { R.update(E); for (let i = 0; i < 3; i++) { const o = R.at[i]! - rest[i]!; if (t > S[i]!) top[i] = Math.max(top[i]!, o); if (t > S[i]! + .45) late[i] = Math.max(late[i]!, Math.abs(o)); } }
    top.forEach((o, i) => { assert.ok(o > .09 && o < .2, `reel ${i} goes ${o.toFixed(3)} past`); assert.ok(late[i]! < .012, `reel ${i} is still`); }); }
});
test('while everybody holds their breath the bulbs run faster and faster, and the island goes dark by how much is at stake', () => {
  const lamps: Lamp[] = Array.from({ length: 50 }, (_, i): Lamp => ({ k: 'bulb', i, n: 50 })), pat = (t: number) => lamps.map(l => Math.max(...lampAt('tense', t, l)) > 2 ? 1 : 0).join(''), changes = (a: number, b: number) => { let n = 0, p = pat(a); for (let t = a; t < b; t += .005) { const q = pat(t); if (q !== p) n++; p = q; } return n; };
  assert.ok(changes(1.2, 1.6) > changes(0, .4) * 2, 'faster'); const dark = (r: number[], t: number) => { const A = new Act(); A.spin(r); for (let q = 0; q < t; q += D) A.update(D); return A.gloom; };
  assert.ok(dark([4, 4, 1], 3) > .7); assert.ok(dark([0, 0, 1], 3) < dark([4, 4, 1], 3) - .15, 'a pair of fish is not worth a blackout'); assert.ok(dark([0, 1, 2], 1.9) < .2); const A = new Act(); A.spin([4, 4, 1]); for (let q = 0; q < 3.4; q += D) A.update(D); A.end(3); A.update(D); assert.equal(A.gloom, 0, 'the lights come back with the money');
});
test('a big win counts its multiplier up, step by step, to exactly what it paid', () => { for (const p of PAYS.three) { const l = rungs(p); assert.equal(l.at(-1), p); assert.ok(l.length >= 3 && l.length <= 5, String(l)); assert.deepEqual([...l].sort((a, b) => a - b), l); assert.ok(l.length * RUNG < 1.4); } assert.deepEqual(rungs(1), []); assert.deepEqual(rungs(0), []); });
