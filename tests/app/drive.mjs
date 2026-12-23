// Starts a copy of the game for testing. By default the development build; set APP to test a packaged app.
import { _electron } from 'playwright-core';
import * as fs from 'node:fs'; import * as path from 'node:path'; import { execFileSync } from 'node:child_process';
export const ROOT = path.resolve(import.meta.dirname, '../..');
const DEV = path.join(ROOT, '.tools/dev/Electron.app/Contents/MacOS/Electron');
export const PACKED = path.join(ROOT, 'release/Overbite Bay.app/Contents/MacOS/Overbite Bay');
export async function start(name, o = {}) {
  const data = path.join(ROOT, '.test', name); if (!o.keep) fs.rmSync(data, { recursive: true, force: true }); fs.mkdirSync(data, { recursive: true });
  if (o.save) fs.writeFileSync(path.join(data, 'save.json'), JSON.stringify(o.save)); if (o.settings) fs.writeFileSync(path.join(data, 'settings.json'), JSON.stringify(o.settings)); if (o.size) fs.writeFileSync(path.join(data, 'window.json'), JSON.stringify({ width: o.size[0], height: o.size[1] }));
  const packed = o.packed ?? !!process.env.PACKED; const app = await _electron.launch({ executablePath: packed ? PACKED : DEV, args: [...(packed ? [] : [path.join(ROOT, 'dist/main.cjs')]), '--overbite-test', `--overbite-data=${data}`, ...(o.flags ?? [])], cwd: ROOT, timeout: 25000 });
  const page = await app.firstWindow(), errors = []; page.setDefaultTimeout(4000); page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); }); page.on('pageerror', e => errors.push('pageerror: ' + (e.stack ?? e.message)));
  await page.waitForFunction(() => !document.getElementById('boot') || /could not start/.test(document.getElementById('boot').textContent), null, { timeout: 30000 });
  await page.evaluate(() => { app.ctl.force = true; app.snd.muted = true; app.snd.volume(app.snd.vol.master, app.snd.vol.sfx, app.snd.vol.music); });
  if (o.nosound) await page.evaluate(() => { app.snd.start = app.snd.play = () => {}; });
  const shot = async n => { fs.mkdirSync(path.join(ROOT, '.test/shots'), { recursive: true }); const f = path.join(ROOT, '.test/shots', n + '.png'); await page.screenshot({ path: f, scale: 'css' }); return f; };
  const mem = async () => { const m = await app.evaluate(({ app }) => app.getAppMetrics().map(p => [p.type, Math.round((p.memory.privateBytes ?? p.memory.workingSetSize) / 1024), Math.round(p.memory.workingSetSize / 1024)])); let real = 0; const each = {}; try { const o = execFileSync('/usr/bin/footprint', (await app.evaluate(({ app }) => app.getAppMetrics().map(p => p.pid))).map(String), { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); for (const k of o.matchAll(/^(.+) \[(\d+)\]:.*Footprint: ([\d.]+) (KB|MB|GB)/gm)) { const v = +k[3] * { KB: 1 / 1024, MB: 1, GB: 1024 }[k[4]]; each[k[2]] = Math.round(v); real += v; } } catch {} return { parts: m, mb: m.reduce((a, p) => a + p[2], 0), real: Math.round(real), each: Object.values(each) }; };
  return { app, page, errors, shot, mem, click: t => page.locator('button', { hasText: t }).first().click(), stop: async () => { await app.close().catch(() => {}); } };
}
export const sleep = ms => new Promise(r => setTimeout(r, ms));
