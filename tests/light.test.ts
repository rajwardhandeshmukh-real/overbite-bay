import test from 'node:test'; import assert from 'node:assert/strict'; import { THREE } from './lib/drawn.ts'; import { GLSL_HAZE } from '../src/client/gfx/mat.ts';
// The light and haze are edits to the library's own shaders. If a new version words them differently the edits would silently do nothing, so look for the results.
const { air, surf } = await import('../src/client/gfx/mat.ts'), { pixels } = await import('../src/client/thumbs.ts'), { MOODS } = await import('../src/client/gfx/sky.ts');
const built = (m: any, lib: 'standard' | 'lambert') => { const s = { uniforms: {}, vertexShader: THREE.ShaderLib[lib].vertexShader, fragmentShader: THREE.ShaderLib[lib].fragmentShader }; m.onBeforeCompile(s, null); return s; };
test('far shadows and haze reach every kind of lit shader', () => {
  for (const lib of ['standard', 'lambert'] as const) { const s = { fragmentShader: THREE.ShaderLib[lib].fragmentShader }; air(s); assert.match(s.fragmentShader, /cascade\( getShadow\( directionalShadowMap/, lib + ' shadows'); assert.match(s.fragmentShader, /hazeA\(vWP,fogNear,fogFar\)/, lib + ' haze'); assert.ok(!s.fragmentShader.includes('#include <fog_fragment>') && !s.fragmentShader.includes('#include <lights_fragment_begin>'), lib); }
});
test('people, fish, hands and props all get their edge light, and only wet things and hands shine', () => {
  const frag = (o: any) => built(surf(o), 'standard').fragmentShader; for (const o of [{ alive: true }, { alive: true, bend: true, wetskin: true }, { fp: true, wet: false }, {}]) assert.match(frag(o), /pow\(eg,/, JSON.stringify(o));
  assert.match(frag({ alive: true, wetskin: true }), /46\./); assert.doesNotMatch(frag({ alive: true }), /46\.|26\.\)/); assert.notEqual(surf({ alive: true }).customProgramCacheKey(), surf({ alive: true, wetskin: true }).customProgramCacheKey(), 'two shaders, two keys');
});
/** The same sum the shader does. */
const haze = (ey: number, wy: number, l: number, n: number, f: number, m: number) => { const y0 = Math.max(ey, 0) * .2, y1 = Math.max(wy, 0) * .2, d = y1 - y0, k = Math.abs(d) < .01 ? Math.exp(-y0) : (Math.exp(-y0) - Math.exp(-y1)) / d, t = Math.min(1, Math.max(0, (l - n) / (f - n))); return 1 - (1 - t * t * (3 - 2 * t)) * Math.exp(-Math.max(l - 7, 0) * k * m); };
test('haze is gentle: nothing within reach is hidden, it thickens with distance and thins with height', () => {
  assert.ok(GLSL_HAZE.includes('exp(-max(l-7.,0.)*k*uMist)')); for (const M of MOODS) { const at = (ey: number, wy: number, l: number) => haze(ey, wy, l, M.near, M.far, M.mist); assert.ok(at(1.7, 1, 6) < .02, 'arm’s length'); assert.ok(at(1.7, 1, 25) < .16, `25 m: ${at(1.7, 1, 25)}`); let was = 0; for (let l = 5; l < 200; l += 5) { const a = at(1.7, 1, l); assert.ok(a >= was - 1e-9 && a <= 1); was = a; } assert.ok(at(1.7, 14, 30) < at(1.7, 1, 30), 'a hilltop stands out of it'); }
});
test('belt pictures are drawn in whole squares with a dark line round them', () => {
  const n = 8, d = new Uint8ClampedArray(n * n * 4); for (let y = 2; y < 6; y++) for (let x = 2; x < 6; x++) d.set([201, 90, 33, x === 2 ? 95 : 230], (y * n + x) * 4); d.set([255, 0, 0, 40], 0); pixels(d, n); const px = (x: number, y: number) => [...d.subarray((y * n + x) * 4, (y * n + x) * 4 + 4)];
  for (let i = 3; i < d.length; i += 4) assert.ok(d[i] === 0 || d[i] === 255, 'no half squares'); assert.deepEqual(px(0, 0)[3], 0, 'dust goes'); assert.deepEqual(px(1, 3), [18, 21, 22, 255], 'outline'); assert.equal(px(3, 3)[0]! % 17, 0); assert.equal(px(1, 1)[3], 0, 'corners stay open');
});
