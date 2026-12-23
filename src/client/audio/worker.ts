// Renders music and effects away from the game loop, and hands the buffers over without copying.
import { cargo, work, type Ask, type Reply } from './jobs.ts';

const port = self as unknown as { postMessage(m: Reply, t: ArrayBuffer[]): void; onmessage: ((e: MessageEvent<Ask>) => void) | null };
port.onmessage = e => {
  try { for (const r of work(e.data)) if (r) port.postMessage(r, cargo(r)); }
  catch (err) { port.postMessage({ kind: 'failed', why: String(err) }, []); }
};
