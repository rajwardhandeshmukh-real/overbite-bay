// Photographs every tool in hand, mid-use, and carrying a fish.
import { start, sleep } from './drive.mjs';
const all = Array(6).fill(true); const g = await start('tools', { save: { v: 1, look: { name: 'Pat', crew: 0, hat: 0, paint: 0 }, token: 'test-token-aaaaaaaaaaaa', run: { shift: 1, coins: 640, region: 0, strikes: 0, ups: Array(6).fill(false), tools: all, rods: [true, true, true, true], endless: false, crewMax: 1 }, guide: [], tutorialDone: true, wins: 0, best: 0, gear: { rod: 0, tools: [0, 1, 2] } }, size: [1280, 800] }), ev = (f, a) => g.page.evaluate(f, a);
await sleep(500); await g.click('Continue'); await sleep(400); await ev(() => app.hostG.d.startShift()); await sleep(900);
console.log(await ev(() => Object.keys(app.hostG.w.players[0]).join(' ')));
for (let i = 0; i < 6; i++) { await ev(i => { const w = app.hostG.w; for (const e of [...w.ents]) if (e.fish) w.remove(e); w.spawnFish(i, 0, .6, -1.5, false); const p = w.players[0]; p.tools = [i, (i + 1) % 6, (i + 2) % 6]; }, i); await sleep(250); await g.page.keyboard.press('Digit2'); await sleep(500); await g.shot(`t${i}-idle`); await g.page.mouse.move(640, 400); await g.page.mouse.down(); await sleep(i === 3 ? 500 : 110); await g.shot(`t${i}-use`); await g.page.mouse.up(); await sleep(300); }
console.log([...new Set(g.errors)].slice(0, 5)); await g.stop();
