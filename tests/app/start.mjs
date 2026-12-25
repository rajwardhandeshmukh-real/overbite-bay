// Memory in the moments that need the most: Continue pressed the instant the title shows, on every island, and sailing from one to the next, in a window as big as the screen allows. The ten-minute test looks twice a minute and misses these. start.mjs; PACKED=1 for the packaged app.
import { start, sleep } from './drive.mjs'; import { newRun, newSave } from '../../src/shared/save.ts';
let bad = 0; const LIMIT = 1228, ok = (n, v, x = '') => { if (!v) bad++; console.log(`${v ? 'PASS' : 'FAIL'}  ${n} ${x}`); }, errors = new Set();
const save = isle => { const s = newSave('test-token-0000-abcdefabcdef'); s.run = { ...newRun(), isle, open: 3, quest: isle === 2 ? 15 : 3, step: 0, beaten: [1, 1, 0], coins: 2500, weapons: Array(6).fill(true), rods: Array(4).fill(true) }; s.hints = ['lesson']; return s; };
const watch = async (g, sec) => { let top = 0, n = 0, at = 0; const t = Date.now(); while (Date.now() - t < sec * 1000) { const m = await g.mem(); n++; if (process.env.V) console.log(((Date.now() - t) / 1000).toFixed(1), m.real, m.mb, m.each.join(' ')); if (m.real > top) { top = m.real; at = (Date.now() - t) / 1000; } await sleep(60); } return { top, n, at: at.toFixed(1) }; }, say = m => `${m.top} MB at most, ${m.at} s in, looked ${m.n} times`;
for (const isle of process.argv[2] ? [+process.argv[2]] : [0, 1, 2]) {
  const g = await start('start', { size: [1710, 1040], save: save(isle) }), sweeps = () => g.page.evaluate(() => sweeps); await g.page.evaluate(() => { const gc = globalThis.gc; window.sweeps = []; globalThis.gc = () => { const t = performance.now(); gc(); sweeps.push(Math.round(performance.now() - t)); }; });
  await g.click('Continue'); const m = await watch(g, 11); ok(`island ${isle + 1}, Continue at once: under 1.2 GB`, m.top > 400 && m.top < LIMIT, say(m)); console.log('   sweeping took', (await sweeps()).join(', '), 'ms');
  if (isle === 2) for (const to of [0, 1, 2]) { await g.page.evaluate(to => { app.hostG.d.travel(to); }, to); const m = await watch(g, 13), there = await g.page.evaluate(() => app.client.level.isle); ok(`sailing to island ${to + 1}: under 1.2 GB`, there === to && m.top > 400 && m.top < LIMIT, say(m)); }
  for (const e of g.errors) errors.add(e); await g.stop();
}
ok('no errors in the console', !errors.size, [...errors].slice(0, 4).join(' | ')); console.log(bad ? `${bad} FAILED` : 'ALL PASSED'); process.exit(bad ? 1 : 0);
