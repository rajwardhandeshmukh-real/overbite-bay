// Is progress on disk after the game is closed: by its window, by quitting, and in the first moments, before the save has been read? closing.mjs
import * as fs from 'node:fs'; import * as path from 'node:path'; import { ROOT, start, sleep } from './drive.mjs'; import { newRun, newSave } from '../../src/shared/save.ts'; import { QUESTS } from '../../src/shared/content.ts';
let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(`${v ? 'PASS' : 'FAIL'}  ${n} ${x}`); };
const q = QUESTS.findIndex(o => o.isle === 0 && o.goal === 'catch' && o.n > 1), read = n => JSON.parse(fs.readFileSync(path.join(ROOT, '.test', n, 'save.json'), 'utf8')).run;
const open = (n, coins) => { const s = newSave('test-token-0000-abcdefabcdef'); s.look.name = 'Rae'; s.run = { ...newRun(), isle: 0, open: 1, quest: q, step: 1, coins }; return start(n, { keep: true, size: [900, 600], save: s, settings: { quality: 0 }, nosound: true }); };
const end = async (g, how) => { const gone = new Promise(r => g.app.on('close', r)); await g.app.evaluate(({ app, BrowserWindow }, h) => { setTimeout(() => h === 'quit' ? app.quit() : BrowserWindow.getAllWindows()[0].close(), 10); }, how).catch(() => {}); const t = performance.now(), shut = await Promise.race([gone.then(() => true), sleep(1500).then(() => false)]); ok(`the game closes by itself, ${how}`, shut, `${Math.round(performance.now() - t)} ms`); await sleep(300); await g.stop(); }; // under the 2 s an ordinary autosave takes
for (const how of ['close', 'quit']) {
  const n = 'closing-' + how, g = await open(n, 50); await g.click('Continue'); await sleep(2500);
  await g.page.evaluate(sp => { app.hostG.w.onCatch(sp, false, 0, 1); app.hostG.d.run.coins += 123; }, QUESTS[q].sp ?? 0); await sleep(120); await g.page.evaluate(() => { app.s.fov = 97; app.settingsChanged(); }); await end(g, how);
  const r = read(n); ok(`progress is kept after ${how}`, r.coins === 173 && r.count === 1, `$${r.coins}`); const fov = JSON.parse(fs.readFileSync(path.join(ROOT, '.test', n, 'settings.json'), 'utf8')).fov; ok(`a setting changed just before is kept after ${how}`, fov === 97, `${fov}`);
}
// A slow disk: the save has been asked for but has not arrived when the player closes the game.
for (const how of ['close', 'quit']) {
  const n = 'closing-early-' + how, g = await open(n, 777);
  await g.app.evaluate(({ ipcMain, BrowserWindow }) => { const never = () => new Promise(() => {}); ipcMain.removeHandler('save:load'); ipcMain.handle('save:load', never); BrowserWindow.getAllWindows()[0].webContents.reload(); });
  await sleep(1500); const early = await g.page.evaluate(() => !app.menus); await end(g, how);
  const r = read(n); ok(`closing before the save has loaded leaves it alone, ${how}`, early && r?.coins === 777, `${r ? '$' + r.coins : 'BLANK SAVE'}${early ? '' : ' (the game had already started)'}`);
}
console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
