// Spent cases: thrown out to the right, tumbling, bouncing lower each time, rolling, lying still. All of them together are one drawing call.
import test from 'node:test'; import assert from 'node:assert/strict';
import { THREE } from './lib/drawn.ts';
const { Brass, CASES, MAX } = await import('../src/client/gfx/brass.ts') as any;
const KINDS = ['brass9', 'brass300', 'hull'] as const, H = 1 / 60;
const on = (surf: number, wet = 0, ground = 0, sea = -9) => ({ ground: () => ground, sea: () => sea, surf: () => ({ surf, wet }) });
/** A gun at shoulder height that points away along -z. */
const GUN = new THREE.Matrix4().makeTranslation(0, 1.45, 0), PORT = new THREE.Vector3(.02, 1.5, -.05), V = [2.2, 1.4, .4] as const;
const toss = (B: any, kind: string, at = GUN, p = PORT) => B.toss(kind, p, at, V, 0, 0);
const live = (B: any): any[] => B.all.filter((c: any) => c.on);
/** How far the lowest and the highest corner of one drawn case are from the floor. */
const drawn = (B: any, i: number) => { const P = B.o.geometry.getAttribute('position'), n = P.count / MAX; let lo = 99, hi = -99; for (let k = i * n; k < (i + 1) * n; k++) { lo = Math.min(lo, P.getY(k)); hi = Math.max(hi, P.getY(k)); } return { lo, hi }; };

test('each kind has the size and the weight of the real one', () => {
  const mm = (x: number) => +(x * 1000).toFixed(1); assert.deepEqual([mm(CASES.brass9.len), mm(CASES.brass9.r * 2)], [19.2, 9.9]); assert.ok(mm(CASES.brass300.len) >= 64 && mm(CASES.brass300.len) <= 67, 'a long bottleneck'); assert.ok(mm(CASES.hull.len) >= 65 && mm(CASES.hull.len) <= 71 && mm(CASES.hull.r * 2) > 20 && mm(CASES.hull.r * 2) < 23);
  for (const k of KINDS) { const B = new Brass(); toss(B, k); B.step(H, on(2)); const g = B.o.geometry, P = g.getAttribute('position'), n = P.count / MAX, a = new THREE.Vector3(), b = new THREE.Vector3(); let far = 0; for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) far = Math.max(far, a.fromBufferAttribute(P, i).distanceTo(b.fromBufferAttribute(P, j))); assert.ok(far > CASES[k].len && far < CASES[k].len * 1.18, `${k} is drawn ${mm(far)} mm across`); }
  assert.ok(CASES.brass300.kg > CASES.brass9.kg && CASES.brass9.kg > .003 && CASES.brass300.kg < .02);
});
test('it leaves to the right of the gun, whichever way the gun points, and tumbles', () => {
  for (const yaw of [0, 1, 2.5, -2]) for (const k of KINDS) { const B = new Brass(), at = new THREE.Matrix4().makeRotationY(yaw).setPosition(0, 1.45, 0); toss(B, k, at, new THREE.Vector3(0, 1.5, 0)); const c = live(B)[0], q0 = [c.qx, c.qy, c.qz, c.qw]; for (let i = 0; i < 6; i++) B.step(H, on(2)); const right = c.x * Math.cos(yaw) - c.z * Math.sin(yaw); assert.ok(right > .1, `${k} at ${yaw}: ${right.toFixed(2)} m to the right after a tenth of a second`); const dot = Math.abs(q0[0] * c.qx + q0[1] * c.qy + q0[2] * c.qz + q0[3] * c.qw); assert.ok(2 * Math.acos(Math.min(1, dot)) > .3, `${k} turns`); assert.ok(c.y > 1.5, 'and goes up first'); }
  const B = new Brass(); B.toss('brass9', PORT, GUN, V, 5, 0); const C = new Brass(); C.toss('brass9', PORT, GUN, V, 0, 0); assert.ok(live(B)[0].vx - live(C)[0].vx > 3.5, 'it keeps the speed of whoever runs');
});
test('it never comes at the face of whoever fired, however the gun is turned while it is loaded', () => {
  const eye = new THREE.Vector3(0, 1.6, .4); for (const k of KINDS) for (const pitch of [-.6, 0, .5, 1]) for (const roll of [-1.2, -.5, 0, .5, 1.2]) for (const yaw of [-.5, 0, .6]) { const at = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')).setPosition(.06, 1.45, 0), B = new Brass(); B.eye = eye; toss(B, k, at); const c = live(B)[0], far = () => Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z), d0 = far(), say = `${k}, up ${pitch}, over ${roll}, left ${yaw}`; assert.ok(Math.hypot(c.vx, c.vy, c.vz) > 1.7, `${say}: still thrown`); let near = 9; for (let i = 0; i < 24; i++) { B.step(H, on(2)); near = Math.min(near, far()); } assert.ok(near > d0 - .01, `${say}: ${(near * 100).toFixed(0)} cm from the eye, and it left ${(d0 * 100).toFixed(0)} cm away`); }
  { const B = new Brass(), C = new Brass(), old = Math.random; Math.random = () => .5; try { C.eye = new THREE.Vector3(9, 1.6, 9); toss(B, 'hull'); toss(C, 'hull'); } finally { Math.random = old; } assert.equal(live(B)[0].vz, live(C)[0].vz, 'somebody a few metres away changes nothing'); }
});
test('no two shots throw it in quite the same way', () => { const s = new Set<string>(); for (let i = 0; i < 12; i++) { const B = new Brass(); toss(B, 'brass9'); const c = live(B)[0]; s.add(`${c.vx.toFixed(2)} ${c.vy.toFixed(2)} ${c.wx.toFixed(0)}`); } assert.ok(s.size > 9); });
test('it bounces lower and lower, comes to rest on its side on the ground, and never goes through it', () => {
  for (const k of KINDS) for (const surf of [0, 1, 2, 3]) for (const hz of [30, 60, 144]) { const B = new Brass(); toss(B, k); const c = live(B)[0], tops: number[] = []; let up = false, top = 0; for (let t = 0; t < 7; t += 1 / hz) { B.step(1 / hz, on(surf)); assert.ok(c.y > CASES[k].r * .2, `${k} on ${surf} at ${hz}: ${c.y}`); assert.ok(drawn(B, 0).lo > -.006, `${k} on ${surf} at ${hz}: a corner is ${(drawn(B, 0).lo * 1000).toFixed(0)} mm down`); if (c.vy > 0 && !up) { up = true; top = 0; } if (up) { top = Math.max(top, c.y); if (c.vy <= 0) { up = false; tops.push(top); } } }
    for (let i = 1; i < tops.length; i++) assert.ok(tops[i]! < tops[i - 1]!, `${k} on ${surf} at ${hz}: ${tops.map(x => x.toFixed(3))}`); assert.ok(tops.length >= (surf < 2 ? 1 : 3) && tops.length < 12, `${k} on ${surf}: ${tops.length} hops`); assert.ok(c.still, `${k} on ${surf} lies still after seven seconds`); const y = [c.qx, c.qy, c.qz, c.qw], ay = 1 - 2 * (y[0]! * y[0]! + y[2]! * y[2]!); assert.ok(Math.abs(ay) < (surf < 2 ? .45 : .06), `${k} on ${surf}: stands at ${ay.toFixed(2)}`); assert.ok(drawn(B, 0).hi < CASES[k].r * 2 + CASES[k].len * .45); }
});
test('rock and wood send it higher than sand, and only there it rolls', () => {
  const run = (surf: number) => { let hop = 0, roll = 0; for (let i = 0; i < 40; i++) { const B = new Brass(); toss(B, 'brass9'); const c = live(B)[0]; let hit = false, x = 0, z = 0, low = false; for (let j = 0; j < 400; j++) { B.step(H, on(surf)); if (c.y < .02) hit = true; else if (hit) hop += c.y > .05 ? 1 : 0; if (hit && !low && c.rolls) { low = true; x = c.x; z = c.z; } } if (low) roll += Math.hypot(c.x - x, c.z - z); } return { hop, roll: roll / 40 }; };
  const sand = run(0), wood = run(2), rock = run(3); assert.ok(sand.hop < wood.hop * .5 && wood.hop <= rock.hop * 1.25, `${sand.hop} ${wood.hop} ${rock.hop}`); assert.ok(sand.roll < .01 && wood.roll > .05 && wood.roll < 1.5, `rolls ${sand.roll.toFixed(2)}, ${wood.roll.toFixed(2)} m`);
});
test('one call when it lands, and only one, with what it landed on', () => {
  for (const k of KINDS) for (const surf of [0, 1, 2, 3]) { const B = new Brass(), said: any[] = []; B.onLand = (...a: any[]) => said.push(a); toss(B, k); for (let i = 0; i < 400; i++) B.step(H, on(surf, .5)); assert.equal(said.length, 1, `${k} on ${surf}: ${said.length}`); const [kind, hard, s, wet, x, y, z] = said[0]; assert.equal(kind, k); assert.ok(hard > .3 && hard <= 1); assert.equal(s, surf); assert.equal(wet, .5); assert.ok([x, y, z].every(Number.isFinite) && x > .2 && y < .1); }
  const B = new Brass(); let n = 0; B.onLand = () => { n++; }; for (let i = 0; i < 40; i++) toss(B, 'brass9'); for (let i = 0; i < 200; i++) B.step(H, on(2)); assert.ok(n >= 2 && n <= 12, `forty at once are not forty noises: ${n}`);
});
test('brass sinks, a plastic hull floats for a while first', () => {
  const sea = on(4, 1, -3, 0), deep = (k: string, sec: number) => { const B = new Brass(), said: any[] = []; B.onLand = (...a: any[]) => said.push(a); toss(B, k); for (let i = 0; i < sec * 60; i++) B.step(H, sea); assert.equal(said.length, 1); assert.equal(said[0][2], 4); return live(B)[0]?.y ?? -9; };
  for (const k of ['brass9', 'brass300']) { assert.ok(deep(k, 1.6) < -.1, `${k} is ${deep(k, 1.6).toFixed(2)} m down`); assert.equal(deep(k, 9), -9, 'and out of sight'); } assert.ok(Math.abs(deep('hull', 3.5)) < .05, `the hull is at ${deep('hull', 3.5)}`); assert.equal(deep('hull', 30), -9);
  { const B = new Brass(); toss(B, 'brass9'); for (let i = 0; i < 400; i++) B.step(H, on(4, 1, -.2, 0)); assert.ok(live(B)[0]?.still && live(B)[0].y < -.18, 'in ankle-deep water it lies on the bottom'); }
});
test('it falls off the edge of a pier and does not go through a wall', () => {
  { const B = new Brass(); toss(B, 'hull'); const W = { ground: (x: number, _z: number, y: number) => x < 1.1 && y > .9 ? 1 : 0, sea: () => -9, surf: () => ({ surf: 2, wet: 0 }) }; for (let i = 0; i < 40; i++) { const C = new Brass(); toss(C, 'hull'); const c = live(C)[0]; for (let j = 0; j < 600; j++) C.step(H, W); assert.ok(c.y < .05 || c.x < 1.12 && c.y > .99, `at ${c.x.toFixed(2)} it hangs at ${c.y.toFixed(2)}`); } void B; }
  for (let i = 0; i < 20; i++) { const B = new Brass(); toss(B, 'brass300'); const c = live(B)[0]; for (let j = 0; j < 500; j++) { B.step(H, { ...on(2), wall: (x: number) => x > .5 }); assert.ok(c.x <= .5 + 1e-6, `${c.x}`); } }
});
test('sixty of them at most: the oldest shrink away first, and ones nobody sees go at once', () => {
  const B = new Brass(); const p = B.o.geometry.getAttribute('position').array; for (let i = 0; i < 600; i++) { if (i % 5 === 0) toss(B, 'brass9'); B.step(H, on(2)); assert.ok(live(B).length <= MAX); } assert.ok(live(B).length > 40, `${live(B).length} lie about`); assert.equal(B.o.geometry.getAttribute('position').array, p, 'no new lists'); assert.equal(MAX, 60);
  { const C = new Brass(); for (let i = 0; i < 30; i++) toss(C, 'brass9'); let small = 0; for (let i = 0; i < 40 * 60; i++) { C.step(H, on(2)); for (const c of live(C)) if (c.size < 1 && c.size > 0) small++; } assert.equal(live(C).length, 0, 'gone after a while'); assert.ok(small > 60, 'and not all at a stroke'); assert.ok(!C.o.visible); }
  { const C = new Brass(); for (let i = 0; i < MAX; i++) toss(C, i % 2 ? 'brass9' : 'hull'); for (let i = 0; i < 200; i++) C.step(H, on(2)); const ids = live(C).filter((c: any) => c.kind === 'hull').length; for (let i = 0; i < 10; i++) { toss(C, 'brass300'); C.step(H, { ...on(2), seen: (x: number) => x < 0 }); } assert.equal(live(C).filter((c: any) => c.kind === 'brass300').length, 10); assert.ok(ids > 0); }
  B.clear(); assert.equal(live(B).length, 0); B.step(H, on(2)); assert.ok(!B.o.visible);
});
test('all kinds together are one mesh of a few thousand triangles, culled when behind you, and lit like the guns', () => {
  const B = new Brass(); for (let i = 0; i < MAX; i++) toss(B, KINDS[i % 3]!); for (let i = 0; i < 200; i++) B.step(H, on(2)); const g = B.o.geometry; assert.ok(B.o.isMesh && !Array.isArray(B.o.material)); assert.ok(g.drawRange.count / 3 <= 8000, `${g.drawRange.count / 3} triangles`); assert.ok(B.o.frustumCulled && !B.o.castShadow); for (const c of live(B)) assert.ok(g.boundingSphere.center.distanceTo(new THREE.Vector3(c.x, c.y, c.z)) <= g.boundingSphere.radius + 1e-6); for (const a of ['position', 'normal', 'color', 'aT', 'aSway']) assert.ok(g.getAttribute(a), a);
  const few = new Brass(); toss(few, 'hull'); few.step(H, on(2)); assert.ok(few.o.geometry.drawRange.count / 3 < 160, 'one case costs one case');
});
test('one that was thrown while you looked away is drawn where it is, and not where it was', () => {
  const B = new Brass(); toss(B, 'brass9'); B.step(H, on(2)); const P = B.o.geometry.getAttribute('position'); P.clearUpdateRanges(); /* as if it had just been sent to the graphics chip */ for (let i = 0; i < 9; i++) toss(B, 'hull'); for (let i = 0; i < 300; i++) B.step(H, on(2)); assert.equal(P.updateRanges.length, 1); const r = P.updateRanges[0], n = P.count / MAX * 3; assert.ok(r.start === 0 && r.count >= n * 10, `sends ${r.start} to ${r.start + r.count} of ${n * 10}`);
});
test('the game throws one out with every shot of the gun that has them, and passes the noise on', async () => {
  const { view } = await import('./lib/stage.ts'), { buildLevel } = await import('../src/shared/terrain.ts'), v = view(buildLevel(0)), heard: string[] = []; v.onLitter = (_k: any, _x: number, _y: number, _z: number, what: string) => heard.push(what);
  const at = new THREE.Matrix4().makeTranslation(v.st.level.spawns[0].x, v.st.level.spawns[0].y + 1.5, v.st.level.spawns[0].z); for (const k of KINDS) { v.hands.onCase(k, new THREE.Vector3().setFromMatrixPosition(at), at, [2, 1.3, .4]); for (let i = 0; i < 9; i++) v.tidy(H, v.st.level); } assert.equal(live(v.brass).length, 3); for (let i = 0; i < 180; i++) v.tidy(H, v.st.level); assert.deepEqual([...heard].sort(), [...KINDS].sort()); v.reset(); assert.equal(live(v.brass).length, 0, 'none on a new island');
});
