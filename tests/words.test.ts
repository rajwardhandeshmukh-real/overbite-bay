// Everything the game says to explain itself: no broken key names, nothing too long for its card, and every job has a plain "how".
import test from 'node:test';
import assert from 'node:assert/strict';
import { QUESTS, SPECIES, WEAPONS } from '../src/shared/content.ts';
import { PAGES } from '../src/client/handbook.ts';
import { STEPS } from '../src/client/lesson.ts';
import { TIPS } from '../src/client/tips.ts';
import { ACTIONS } from '../src/client/settings.ts';
const keys = (t: string) => [...t.matchAll(/\{([^}]*)\}/g)].map(m => m[1]!), fine = (t: string, max: number, where: string) => { for (const k of keys(t)) assert.ok((ACTIONS as readonly string[]).includes(k), `${where}: {${k}} is not a key`); assert.ok(t.length <= max, `${where}: ${t.length} letters`); assert.ok(/[.!?]$/.test(t), `${where}: no full stop`); assert.ok(!/[\u2014\u2013]/.test(t), where); };
test('every job says how to do it', () => { for (const q of QUESTS) { assert.ok(q.how && q.how.length > 20, q.title); fine(q.how, 150, q.title); } });
test('lesson steps', () => { for (const s of STEPS) { fine(s.text, 150, s.id); if (s.pad) fine(s.pad, 150, s.id); } });
test('first-time tips', () => { for (const [id, t] of Object.entries(TIPS)) { fine(t.text, 170, id); assert.ok(t.title.length < 32, id); assert.ok(id.length < 24, id); } });
test('the How to play pages', () => { assert.ok(PAGES.length >= 5); for (const p of PAGES) { assert.ok(p.rows.length >= 3 && p.rows.length <= 5, p.name); for (const r of p.rows) { fine(r.text, 210, `${p.name}: ${r.title}`); if (r.icon.fish !== undefined) assert.ok(SPECIES[r.icon.fish]); if (r.icon.weapon !== undefined) assert.ok(WEAPONS[r.icon.weapon]); } } });
