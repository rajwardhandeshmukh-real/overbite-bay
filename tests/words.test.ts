// Everything the game says to explain itself: no broken key names, nothing too long for its card, and every job has a plain "how".
import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as content from '../src/shared/content.ts';
import * as lines from '../src/client/lines.ts';
import { AWARDS } from '../src/shared/awards.ts';
import { GAME_VERSION, QUESTS, SPECIES, WEAPONS } from '../src/shared/content.ts';
import { PAGES } from '../src/client/handbook.ts';
import { STEPS } from '../src/client/lesson.ts';
import { TIPS } from '../src/client/tips.ts';
import { ACTION_NAMES, ACTIONS } from '../src/client/settings.ts';
const keys = (t: string) => [...t.matchAll(/\{([^}]*)\}/g)].map(m => m[1]!), fine = (t: string, max: number, where: string) => { for (const k of keys(t)) assert.ok((ACTIONS as readonly string[]).includes(k), `${where}: {${k}} is not a key`); assert.ok(t.length <= max, `${where}: ${t.length} letters`); assert.ok(/[.!?]$/.test(t), `${where}: no full stop`); assert.ok(!/[\u2014\u2013]/.test(t), where); };
test('every job says how to do it', () => { for (const q of QUESTS) { assert.ok(q.how && q.how.length > 20, q.title); fine(q.how, 150, q.title); } });
test('lesson steps', () => { for (const s of STEPS) { fine(s.text, 150, s.id); if (s.pad) fine(s.pad, 150, s.id); } });
test('first-time tips', () => { for (const [id, t] of Object.entries(TIPS)) { fine(t.text, 170, id); assert.ok(t.title.length < 32, id); assert.ok(id.length < 24, id); } });
test('the How to play pages', () => { assert.ok(PAGES.length >= 5); for (const p of PAGES) { assert.ok(p.rows.length >= 3 && p.rows.length <= 5, p.name); for (const r of p.rows) { fine(r.text, 210, `${p.name}: ${r.title}`); if (r.icon.fish !== undefined) assert.ok(SPECIES[r.icon.fish]); if (r.icon.weapon !== undefined) assert.ok(WEAPONS[r.icon.weapon]); } } });

/** Every piece of text inside something, however deep. */
const all = (o: unknown, at = ''): [string, string][] => typeof o === 'string' ? [[at, o]] : o && typeof o === 'object' ? Object.entries(o).flatMap(([k, v]) => all(v, `${at}.${k}`)) : [];
const GUIDES = ['mac', 'windows'].map(k => fs.readFileSync(new URL(`../scripts/HOW_TO_PLAY-${k}.txt`, import.meta.url), 'utf8'));
const READ = all({ content, lines, AWARDS, PAGES, STEPS, TIPS, ACTION_NAMES, GUIDES });
test('nobody is told about a weapon that is no longer there', () => { for (const [at, t] of READ) assert.ok(!/briefcase|luggage|staple gun|staples\b|paper shredder|harpoon|fizz|\bbombs?\b|bottle|cola|flare gun/i.test(t), `${at}: ${t.slice(0, 200)}`); });
test('nor about anybody who makes real ones', () => { for (const [at, t] of READ) assert.ok(!/heckler|koch|\bmp-?5|remington|mossberg|winchester|savage|mauser|colt\b|glock|smith &|weatherby|\bruger|kimber|cold steel|\bm67\b|mk ?2/i.test(t), `${at}: ${t.slice(0, 200)}`); });
test('the keys are named after what they take out, and the guides go through all of it', () => {
  WEAPONS.forEach((w, i) => { assert.equal(ACTION_NAMES[`slot${i + 2}` as keyof typeof ACTION_NAMES].toLowerCase(), w.name.toLowerCase()); for (const g of GUIDES) assert.match(g, new RegExp(`^ +${i + 2} +${w.name}\\b`, 'm')); });
  for (const g of GUIDES) { assert.ok(g.includes(GAME_VERSION), 'which version this is'); assert.match(g, /same version/); for (const l of g.split('\n')) assert.ok(l.length <= 80, l); }
});
test('what a weapon does fits beside its picture, and says how to use it', () => { for (const w of WEAPONS) { fine(w.how, 80, w.name); fine(w.blurb, 90, w.name); assert.ok(Math.ceil(w.blurb.length / 48) + Math.ceil(w.how.length / 46) <= 3, `${w.name}: more than three lines, and the button to buy it is cut off in the smallest window`); if (w.box) { fine(w.pack, 70, w.name); assert.ok(w.round.length <= 16, w.round); } } const how = (i: number) => WEAPONS[i]!.how; assert.match(how(0), /[Hh]old/); assert.match(how(1), /itself/); assert.match(how(5), /pin/); });
