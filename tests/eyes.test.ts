// Every eye in the game: a white ball, a coloured iris with a smaller pupil in it, and a clear dome over the front.
import test from 'node:test'; import assert from 'node:assert/strict';
import { THREE } from './lib/drawn.ts'; import { NPCS, SPECIES } from '../src/shared/content.ts';
const { EYE, IRIS, PUPIL, Geo } = await import('../src/client/gfx/geo.ts') as any, { personGeo, npcWear, J } = await import('../src/client/gfx/body.ts') as any, { fishShape } = await import('../src/client/gfx/fish.ts') as any, { surf } = await import('../src/client/gfx/mat.ts') as any;
/** All corners of the coloured parts, grouped by eye. */
const irises = (g: any) => { const P = g.getAttribute('position'), T = g.getAttribute('aT'), out: { p: any; r: number }[] = []; for (let i = 0; i < P.count; i++) if (Math.abs(T.getZ(i) - EYE) < .1) out.push({ p: new THREE.Vector3().fromBufferAttribute(P, i), r: Math.hypot(T.getX(i), T.getY(i)) }); return out; };

test('the pupil is 35 to 45% narrower than the iris, which is as big as the old black dot was', () => { assert.ok(PUPIL >= .55 && PUPIL <= .65, `pupil ${PUPIL} of the iris`); assert.ok(IRIS >= .4 && IRIS <= .5, `iris ${IRIS}`); });
test('everybody and every fish has two irises, measured from the middle to the rim, near and far', () => {
  const all: [string, any][] = [...NPCS.map((n, i) => [n.name, personGeo(npcWear(i)).build()] as [string, any]), ...SPECIES.flatMap((s, i) => [[s.name, fishShape(i, false).geo], [s.name + ' far off', fishShape(i, false).lo]] as [string, any][])];
  for (const [n, g] of all) { const e = irises(g); assert.ok(e.length >= 24, `${n}: ${e.length} corners`); const r = e.map(q => q.r); assert.ok(Math.min(...r) < .001 && Math.abs(Math.max(...r) - 1) < .001, `${n}: runs from ${Math.min(...r)} to ${Math.max(...r)}`); const sides = new Set(e.map(q => Math.sign(Math.round(q.p.x * 1e3)))); assert.ok(sides.has(1) && sides.has(-1), `${n}: one on each side`); }
});
test('the front of an eye is a dome standing out from the ball, and it faces forwards', () => {
  for (const r of [.06, .3, .95]) { const g = new Geo(.01).eye(r, {}, undefined, false).build(), P = g.getAttribute('position'), N = g.getAttribute('normal'), T = g.getAttribute('aT'); let apex = 0, rim = 0, n = 0; for (let i = 0; i < P.count; i++) if (Math.abs(T.getZ(i) - EYE) < .1) { const q = Math.hypot(T.getX(i), T.getY(i)), l = Math.hypot(P.getX(i), P.getY(i), P.getZ(i)); if (q < .01) apex = l; if (q > .99) rim = l; assert.ok(N.getZ(i) < -.3, 'faces forwards'); n++; } assert.ok(n > 30); assert.ok(apex > rim * 1.03 && rim >= r, `apex ${apex}, rim ${rim}, ball ${r}`); }
});
test('the light on an eye is worked out from the sky, the sun and the glowing things nearby', () => {
  const m = surf(), s = { uniforms: {} as any, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; m.onBeforeCompile(s, null); const f = s.fragmentShader; for (const w of ['uGlowC[i]', 'eyeR', 'limbal', 'stroma', 'pupil', 'cornea']) assert.ok(f.includes(w), w); void J;
});
