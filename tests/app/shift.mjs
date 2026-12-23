// The bot plays one real shift through the game's ordinary inputs. Usage: shift.mjs [seconds] [new] 
import { start, sleep, ROOT } from './drive.mjs'; import * as fs from 'node:fs';
fs.mkdirSync(ROOT + '/.test/shots', { recursive: true }); for (const f of fs.readdirSync(ROOT + '/.test/shots')) if (/^p-\d/.test(f)) fs.rmSync(ROOT + '/.test/shots/' + f);
const secs = +(process.argv[2] ?? 45), fresh = process.argv[3] === 'new';
const g = await start('shift', { size: [1280, 800] }), ev = (f, a) => g.page.evaluate(f, a);
await g.click('Play solo'); await sleep(400); await g.shot('p-first'); if (fresh) await g.page.locator('.btn.red').first().click(); else { await g.click('Skip it'); await sleep(500); await g.click('Open the diner'); }
await sleep(800); await ev(() => { app.botOn = true; }); const seen = {}; let n = 0; const t0 = Date.now(); let worst = 0, calls = 0, tris = 0;
while (Date.now() - t0 < secs * 1000) {
  await sleep(120); const s = await ev(() => { const m = app.client.world?.players?.find?.(p => p.id === app.client.id); const w = app.hostG.w, p = w.players[0]; return { fs: p.fishing.st, carry: !!p.carry, slot: p.slot, st: app.stats, bodies: w.ents.filter(e => e.body).length, coins: app.hostG.d.run.coins, served: app.hostG.d.tally?.served, step: app.hostG.d.lesson ?? app.hostG.d.tut, phase: app.hostG.d.phase }; });
  calls = Math.max(calls, s.st.calls); tris = Math.max(tris, s.st.tris); worst = Math.max(worst, s.bodies); const key = fresh ? `s${JSON.stringify(s.step)}-${s.fs}-${+s.carry}` : `${s.fs}-${+s.carry}-${s.slot}`; seen[key] = (seen[key] ?? 0) + 1;
  if (seen[key] === 3 && n < 16) { await g.shot('p-' + String(n++).padStart(2, '0')); } globalThis.last = s;
}
console.log(JSON.stringify(last), 'most calls', calls, 'tris', tris, 'bodies', worst); console.log(JSON.stringify(seen), 'shots', n, (await g.mem()).mb + ' MB'); console.log([...new Set(g.errors)].slice(0, 6)); await g.stop();
