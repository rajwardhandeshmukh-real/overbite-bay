// Safe JSON storage: write to a temporary file, flush, rename; keep one backup.
import * as fs from 'node:fs';
import * as path from 'node:path';

/** A window no bigger than its screen, and all of it on the screen. */
export function fitTo<T extends { width: number; height: number; x?: number; y?: number }>(s: T, a: { x: number; y: number; width: number; height: number }): T { const o = { ...s, width: Math.min(s.width, a.width), height: Math.min(s.height, a.height) }; if (o.x !== undefined && o.y !== undefined) { o.x = Math.max(a.x, Math.min(o.x, a.x + a.width - o.width)); o.y = Math.max(a.y, Math.min(o.y, a.y + a.height - o.height)); } return o; }
export type LoadResult = { data: unknown; status: 'ok' | 'recovered' | 'new' | 'damaged' };
export const MAX_BYTES = 512 * 1024;

function readJson(file: string): unknown {
  const st = fs.statSync(file);
  if (st.size > MAX_BYTES) throw new Error('file too large');
  const v = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (v === null || typeof v !== 'object') throw new Error('not an object');
  return v;
}

/** `check` rejects data that parses but is not usable, so the backup is tried instead. */
export function loadSafe(dir: string, name: string, check: (v: unknown) => boolean = () => true): LoadResult {
  const main = path.join(dir, name);
  const bak = main + '.bak';
  let existed = false;
  for (const [file, status] of [[main, 'ok'], [bak, 'recovered']] as const) {
    if (!fs.existsSync(file)) continue;
    existed = true;
    try {
      const data = readJson(file);
      if (check(data)) return { data, status };
    } catch { /* try the next copy */ }
  }
  return { data: null, status: existed ? 'damaged' : 'new' };
}

export function saveSafe(dir: string, name: string, data: unknown): void {
  const text = JSON.stringify(data);
  if (Buffer.byteLength(text) > MAX_BYTES) throw new Error('save too large');
  fs.mkdirSync(dir, { recursive: true });
  const main = path.join(dir, name);
  const tmp = main + '.tmp';
  const fd = fs.openSync(tmp, 'w');
  try { fs.writeSync(fd, text); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  if (fs.existsSync(main)) {
    // Only a readable file may become the backup; a damaged one must not replace a good backup.
    try { readJson(main); fs.copyFileSync(main, main + '.bak'); } catch { /* keep old backup */ }
  }
  // On Windows a virus scanner may hold the file for a moment. Try for up to a third of a second.
  for (let i = 0; ; i++) try { fs.renameSync(tmp, main); break; } catch (e) {
    if (i >= 8 || !['EPERM', 'EACCES', 'EBUSY'].includes((e as NodeJS.ErrnoException).code ?? '')) throw e;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 40);
  }
}
