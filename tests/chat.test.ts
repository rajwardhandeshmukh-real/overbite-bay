// Being talked to: however long the line, one press shows all of it and the next one moves on.
import test from 'node:test'; import assert from 'node:assert/strict';
import { NPCS, QUESTS } from '../src/shared/content.ts';
await import('./lib/stage.ts'); const { Hud } = await import('../src/client/hud.ts');

test('one press shows the whole line, the next one moves on, for everything anybody says', () => {
  const all = [...NPCS.flatMap(n => n.idle), ...QUESTS.flatMap(q => [...q.ask, ...q.done])]; assert.ok(all.some(l => l.length > 110), 'there are long lines to try');
  for (const l of all) { let closed = 0; const T = { npc: 0, lines: [l], at: 5, i: 0, n: 5, kind: 0 }, hud: any = { talk: T, line() {}, closeTalk() { closed++; this.talk = null; } }; Hud.prototype.next.call(hud); T.n = Math.min(l.length, Math.floor(T.at)); assert.equal(T.n, l.length, `${T.n} of ${l.length} letters after a press: ${l}`); Hud.prototype.next.call(hud); assert.equal(closed, 1); }
});
