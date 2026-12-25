// What the hardware is made of, in numbers. A real metal is a metal and a real plastic is not: there is nothing in between.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import './lib/drawn.ts';
import { FIN, GLSL_FINISH, GLSL_HEIGHT, PBR } from '../src/client/gfx/steel.ts'; import { gear } from '../src/client/gfx/gear.ts';
const used = (i: number, r = 0) => new Set(gear(i, r).g.uvl.filter((_, k) => k % 3 === 2));
test('every material has a measured roughness and is either a conductor or not', () => {
  for (const k of Object.keys(FIN) as (keyof typeof FIN)[]) { const p = PBR[k]; assert.ok(p, `${k} was never measured`); assert.ok(p.m === 0 || p.m === 1, `${k}: metal ${p.m}`); assert.ok(p.r[0] >= .02 && p.r[1] <= 1 && p.r[0] <= p.r[1], `${k}: ${p.r}`); }
  for (const k of ['blued', 'brushed', 'lathed', 'polished', 'anod', 'knurl', 'brass', 'swirl', 'rifle', 'hex'] as const) assert.equal(PBR[k].m, 1, `${k} is bare metal`);
  for (const k of ['paint', 'poly', 'stip', 'wood', 'checker', 'cork', 'carbon', 'wrap', 'rubber', 'leather', 'paper', 'lens', 'glass', 'ceramic', 'line'] as const) assert.equal(PBR[k].m, 0, `${k} does not conduct`);
});
test('the base finishes are the ones in the measured tables', () => { assert.deepEqual(PBR.blued.r, [.38, .45]); assert.deepEqual(PBR.anod.r, [.28, .35]); assert.deepEqual(PBR.wood.r, [.55, .65]); assert.deepEqual(PBR.checker.r, [.55, .65]); assert.deepEqual(PBR.poly.r, [.72, .82]); assert.deepEqual(PBR.stip.r, [.72, .82]); });
test('the shader takes those numbers from the table, and never writes a half metal', () => {
  for (const [k, p] of Object.entries(PBR)) if (p.r[0] < p.r[1]) assert.ok(GLSL_FINISH.includes(`mix(${p.r[0].toFixed(3)},${p.r[1].toFixed(3)},`), `${k} is not read from the table`);
  for (const m of GLSL_FINISH.matchAll(/gM\s*(\*?=)\s*([^;]+);/g)) assert.ok(/^(0\.|1\.|bare|1\.-foul|M\d+)$/.test(m[2]!.trim()), `gM${m[1]}${m[2]}`);
});
test('no surface is one flat value: every material anyone holds varies in roughness', () => { for (const [k, p] of Object.entries(PBR)) if (!['glow', 'bore', 'line', 'etch', 'stitch', 'lens', 'glass', 'smoke'].includes(k)) assert.ok(p.r[1] - p.r[0] >= .03, `${k}: ${p.r}`); });
test('tool marks: milled swirls, hexagon sockets and rifling where a machinist would leave them', () => {
  for (const f of ['swirl', 'hex'] as const) assert.ok(GLSL_HEIGHT.includes(`f==${FIN[f]}`) || GLSL_FINISH.includes(`f==${FIN[f]}`), f);
  for (const i of [3, 5]) assert.ok(used(i).has(FIN.rifle), `gun ${i} has no rifling`); assert.ok(!used(2).has(FIN.rifle) && !used(2).has(FIN.hex), 'a signal pistol has a smooth bore and slotted screws'); for (const i of [4, 5]) assert.ok(used(i).has(FIN.hex), `gun ${i} has no sockets in its screws`); for (const i of [2, 4, 5]) assert.ok(used(i).has(FIN.swirl), `gun ${i} has no milling marks`);
  for (const r of [1, 2, 3]) { assert.ok(used(0, r).has(FIN.hex), `rod ${r}`); assert.ok(used(0, r).has(FIN.wrap) && used(0, r).has(FIN.ceramic) && used(0, r).has(FIN.cork)); }
});
test('hands leave marks: a thumbprint on the serrations and on the glass, and a palm in the cork', () => { for (const i of [2, 3, 4, 5]) assert.ok(gear(i).oil.length >= 1, `gun ${i}`); assert.ok(gear(5).oil.some(o => o[2] < -.17 && Math.abs(o[1] - .15) < .02), 'on the front lens'); for (const r of [1, 2, 3]) assert.ok(gear(0, r).oil.some(o => o[2] > .1), 'where the palm rests'); for (const i of [2, 3, 4, 5]) for (const o of gear(i).oil) assert.ok(o[3] >= .006 && o[3] <= .014, 'as big as a thumb'); });
test('the slot machine too: every finish a true metal or not one at all, none of them equally rough all over, and every one of them used', async () => {
  const { CASE, CASING } = await import('../src/client/gfx/casing.ts'), src = readFileSync(new URL('../src/client/gfx/casing.ts', import.meta.url), 'utf8'), body = src.slice(src.indexOf('const FINISH = `'), src.indexOf('const LIGHT = `'));
  assert.deepEqual(Object.keys(CASING).sort(), Object.keys(CASE).sort()); for (const [k, p] of Object.entries(CASING)) { assert.ok(p.m === 0 || p.m === 1, k); assert.ok(p.r[1] - p.r[0] >= .05 && p.r[0] > .02 && p.r[1] < 1, `${k}: ${p.r}`); assert.ok(body.includes(`f==\${C.${k}}`) && body.includes(`R('${k}'`), `${k} is drawn from the table`); }
  assert.deepEqual(CASING.alu.r, PBR.anod.r, 'the same anodising as on the guns'); for (const m of body.matchAll(/gM\s*(\*?=)\s*([^;]+);/g)) assert.ok(/^(mt|\$\{m\}\.|1\.-(edge\((salt|ox)\)|ink))$/.test(m[2]!.trim()), `gM${m[1]}${m[2]}`); assert.ok(/mt=bare\*step\(/.test(body), 'bare iron is bare or it is not');
  const { Molar } = await import('../src/client/gfx/molar.ts'), { Geo } = await import('../src/client/gfx/geo.ts'), on = new Set<number>(), M = new Molar({ x: 0, y: 0, z: 0, yaw: 0 } as never, new Geo(), () => 0); M.spin([6, 6, 6]); for (let i = 0; i < 260; i++) M.update(1 / 60, 3); M.end(250); /* the hide is only on the prize */ M.update(1 / 60, 3); M.root.traverse(o => { const a = (o as any).geometry?.getAttribute?.('aT'); if (a) for (let i = 0; i < a.count; i++) on.add(Math.round(a.getZ(i))); }); for (const k of Object.keys(CASE) as (keyof typeof CASE)[]) assert.ok(on.has(CASE[k]), `${k} is nowhere on the machine`);
});
