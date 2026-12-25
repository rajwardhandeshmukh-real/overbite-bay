// Light from the real surroundings: a small round picture of the island, taken from where you stand, that metal in your hands looks into.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeStage } from './lib/stage.ts';
import { THREE } from './lib/drawn.ts';
import { buildLevel, groundAt } from '../src/shared/terrain.ts';
const { around, Probe, SIDES, PROBE_TRIS } = await import('../src/client/gfx/probe.ts'), { MAX_CALLS, MAX_TRIS } = await import('../src/client/gfx/budget.ts'), { hard } = await import('../src/client/gfx/steel.ts'), { surf } = await import('../src/client/gfx/mat.ts');
const compile = (m: any): { v: string; f: string; u: any } => { const lib = THREE.ShaderLib.physical, s: any = { uniforms: {}, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader }; m.onBeforeCompile(s, null); return { v: s.vertexShader, f: s.fragmentShader, u: s.uniforms }; };
/** A graphics card that only writes down what it is asked to draw. */
const card = () => { const log: { face: number; at: number[]; objects: number }[] = [], r: any = { autoClear: true, face: -1, target: null, info: { render: { calls: 0, triangles: 0 } }, getRenderTarget: () => r.target, setRenderTarget: (t: any, f = 0) => { r.target = t; r.face = f; }, render: (s: any, c: any) => { c.updateMatrixWorld(); const p = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld), l: any[] = []; s.traverse((o: any) => { if (o.isMesh && o.visible) l.push(o); }); log.push({ face: r.face, at: p.toArray(), objects: l.length }); r.info.render.calls += l.length; for (const o of l) r.info.render.triangles += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } }; return { r, log }; };
for (const I of [0, 1, 2]) {
  const L = buildLevel(I), g = around(L), p = g.getAttribute('position'), c = g.getAttribute('color'), n = g.getAttribute('normal'), T = g.index!.count / 3;
  test(`island ${I + 1}: a small copy of it, in few triangles`, () => { assert.ok(T > 1500 && T <= PROBE_TRIS, `${T} triangles`); for (const a of [p, c, n]) for (let i = 0; i < a.count * a.itemSize; i++) if (!Number.isFinite(a.array[i]!)) assert.fail('a number is missing'); });
  test(`island ${I + 1}: ground, trees and buildings are where they really are`, () => {
    const tall = (x: number, z: number, r: number) => { let y = -9; for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i) - x, p.getZ(i) - z) < r) y = Math.max(y, p.getY(i)); return y; };
    for (const t of L.trees) assert.ok(tall(t.x, t.z, 1.6 * t.s) > t.y + 1.2 * t.s, `tree of kind ${t.t} at ${t.x.toFixed(0)},${t.z.toFixed(0)}`);
    const hut = L.structs.find(s => s.t === 'hut' || s.t.startsWith('hut') || s.t === 'scale')!; assert.ok(tall(hut.x, hut.z, 3) > hut.y + 1.5, 'a building stands there');
    let worst = 0; const ix = g.index!, v = [0, 1, 2].map(() => new THREE.Vector3()); for (let k = 0; k < (g.userData.ground as number) * 3; k += 3) { v.forEach((o, j) => o.fromBufferAttribute(p, ix.getX(k + j))); const m = v[0]!.clone().add(v[1]!).add(v[2]!).divideScalar(3); worst = Math.max(worst, Math.abs(m.y - groundAt(L, m.x, m.z))); } assert.ok(worst < 4, `ground is ${worst.toFixed(2)} m off somewhere`);
  });
  test(`island ${I + 1}: nothing of the sea floor in it, and every colour is a real one`, () => { const ix = g.index!; for (let k = 0; k < ix.count; k += 3) assert.ok(Math.max(p.getY(ix.getX(k)), p.getY(ix.getX(k + 1)), p.getY(ix.getX(k + 2))) > -1.2, 'under water'); let lo = 9, hi = 0; for (let i = 0; i < c.count; i++) { const l = c.getX(i) * .3 + c.getY(i) * .6 + c.getZ(i) * .1; lo = Math.min(lo, l); hi = Math.max(hi, l); } assert.ok(lo >= 0 && hi <= 1.001 && hi - lo > .1, `${lo} to ${hi}`); });
}
test('one side in each frame, all six in turn, from where your eyes are', () => {
  const { r, log } = card(), P = new Probe(); P.level(buildLevel(0)); P.quality(2); for (let i = 0; i < 12; i++) P.step(r, { x: i, y: 2, z: 5 }); assert.equal(log.length, 12); assert.deepEqual([...log.slice(0, 6).map(l => l.face)].sort(), [0, 1, 2, 3, 4, 5]); assert.deepEqual(log.slice(6).map(l => l.face), log.slice(0, 6).map(l => l.face)); log.forEach((l, i) => { assert.ok(Math.abs(l.at[0]! - i) < 1e-6 && l.at[1] === 2 && l.at[2] === 5); assert.ok(l.objects <= 2, 'the sky with the sea, and the island'); });
});
test('on Low it is smaller and only every second frame', () => { const { r, log } = card(), P = new Probe(); P.level(buildLevel(0)); P.quality(0); for (let i = 0; i < 12; i++) P.step(r, { x: 0, y: 2, z: 0 }); assert.equal(log.length, 6); assert.ok(SIDES[0]!.n < SIDES[2]!.n); });
test('a new island or a changed setting fills all six sides at once, so that nothing old is reflected', () => { const { r, log } = card(), P = new Probe(); P.level(buildLevel(0)); P.quality(2); P.fresh(r, { x: 0, y: 2, z: 0 }); assert.equal(new Set(log.map(l => l.face)).size, 6); });
test('it gives back the picture that was being drawn on', () => { const { r } = card(), P = new Probe(), was = {}; r.target = was; P.level(buildLevel(0)); P.quality(2); P.step(r, { x: 0, y: 2, z: 0 }); assert.equal(r.target, was); });
test('it says honestly what it cost, and the frame leaves room for it', () => { const { r } = card(), P = new Probe(); P.level(buildLevel(1)); P.quality(2); const c = P.step(r, { x: 0, y: 2, z: 0 }); assert.ok(c.calls >= 1 && c.calls <= 2 && c.tris > 1500 && c.tris <= PROBE_TRIS + 1200, JSON.stringify(c)); assert.ok(MAX_TRIS + 1000 < 250000); assert.ok(MAX_CALLS + 2 + 15 < 200, 'the scene, two for this, fifteen finishing passes'); });
test('the budget counts it before anything is drawn', () => {
  const st = fakeStage(); st.setQuality(2, 1); st.setLevel(buildLevel(1)); st.cam.position.set(0, 3, 30); st.cam.updateMatrixWorld(); const B = st.budget; B.reserve = { tris: 0, calls: 0 }; B.t = 0; B.plan(st, 1, 16, 1); const a = B.count.tris; B.reserve = { tris: 60000, calls: 2 }; B.t = 0; B.plan(st, 1, 16, 1); assert.ok(B.count.tris + 60000 <= MAX_TRIS || B.t === 1, `${B.count.tris} and 60,000 more, detail ${B.t}`); assert.ok(a >= B.count.tris);
});
test('what you hold looks into it, by roughness; everything else keeps the still picture', () => {
  const a = compile(hard({ fp: true })), b = compile(hard({ fp: true, bend: true })), c = compile(hard()); for (const s of [a, b]) { assert.match(s.f, /uniform samplerCube uProbe/); assert.match(s.f, /vec4 envMapColor = vec4\( probeAt\( reflectVec, roughness \)/); assert.match(s.f, /vec4 envMapColor = vec4\( probeSoft\( worldNormal \)/); assert.ok(!/textureLod\( envMap/.test(s.f), 'nothing still asks the old picture'); assert.ok(s.u.uProbe && 'value' in s.u.uProbe); } assert.ok(!/uProbe/.test(c.f));
});
test('fish and people never look into it: it belongs to the things in your hands', () => { for (const o of [{ bend: true, alive: true, wetskin: true }, { alive: true }, {}]) assert.ok(!/uProbe/.test(compile(surf(o)).f)); });
test('nothing pretends there is a horizon any more where the real one is reflected', () => { const a = compile(hard({ fp: true })).f; assert.ok(!/float hz=mix\(\.16/.test(a), 'the made-up dark ground is gone from what you hold'); });
test('a clear mirror on High: a blade shows a palm and not a smudge, and all of it stays small', () => { assert.ok(SIDES[2]!.n >= 256); for (const q of SIDES) assert.ok(q.n * q.n * 6 * 8 * 1.34 < 6e6, 'under 6 MB'); });
test('you stand in your own reflections', () => { const f = compile(hard({ fp: true })).f; assert.match(f, /vec3 you\( vec3 c, vec3 d, float w \)/); assert.match(f, /return you\(c,d/); });
