// The voice of the game: dry, grown-up, short enough for its box, and never the same joke twice in a row.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ISLES, LURES, NPCS, QUESTS, RODS, SPECIES, WEAPONS } from '../src/shared/content.ts';
import { fresh, KNOCKED, MEMOS, NOTICES, SHOUT, smallPrint } from '../src/client/lines.ts';
const tidy = (t: string, max: number, end = true) => { assert.ok(t.length <= max, `${t.length} letters: ${t}`); assert.ok(!/[\u2014\u2013]/.test(t), t); if (end) assert.ok(/[.!?]$/.test(t), `no full stop: ${t}`); };
const spoken = [...QUESTS.flatMap(q => [...q.ask, ...q.done]), ...NPCS.flatMap(n => n.idle)];
test('everything said fits in the speech box', () => { for (const t of spoken) tidy(t, 175); });
test('nobody is excited to be here', () => { const loud = spoken.filter(t => t.includes('!')); assert.ok(loud.length <= 2, loud.join('\n')); });
test('the names are for adults', () => { const all = [...SPECIES, ...NPCS, ...ISLES, ...LURES, ...RODS, ...WEAPONS].map(o => o.name); assert.equal(new Set(all).size, all.length); for (const n of all) { tidy(n, 26, false); assert.ok(!/nibbl|chomp|gumball|milktooth|uncle|party/i.test(n), n); } });
test('small print fits under pictures', () => { for (const o of [...SPECIES, ...LURES, ...RODS, ...WEAPONS]) tidy(o.blurb, 90); for (const s of SPECIES) tidy(s.tip, 80); for (const i of ISLES) { tidy(i.sub, 40, false); tidy(i.bossSub, 44, false); } });
test('no joke is told twice', () => { const all = [...spoken, ...MEMOS, ...NOTICES, ...SHOUT.flat(), ...NPCS.flatMap(n => n.mutter), ...[...SPECIES, ...LURES, ...RODS, ...WEAPONS].map(o => o.blurb)]; assert.deepEqual(all.filter((t, i) => all.indexOf(t) !== i), []); });
test('head office always has something to say', () => { assert.ok(MEMOS.length >= 16); for (const m of MEMOS) tidy(m, 74); assert.ok(KNOCKED.length >= 6); for (const k of KNOCKED) tidy(k, 20, false); assert.ok(NOTICES.length >= 10); for (const n of NOTICES) tidy(n, 80); });
test('shouts are short, one set for every way to upset someone', () => { assert.equal(SHOUT.length, 5); for (const l of SHOUT) { assert.ok(l.length >= 5); for (const t of l) tidy(t, 28); } });
test('never the same line twice running', () => { for (const l of [MEMOS, KNOCKED, SHOUT[0]!]) { let last = ''; for (let i = 0; i < 400; i++) { const t = fresh(l, last, (i * .37) % 1); assert.notEqual(t, last); assert.ok(l.includes(t)); last = t; } } assert.equal(fresh(['only'], 'only', .5), 'only'); assert.equal(fresh(MEMOS, '', .99999), MEMOS[MEMOS.length - 1]); });
test('islanders mutter under their name, and their job title comes back in between', () => {
  for (const [i, n] of NPCS.entries()) {
    assert.ok(n.mutter.length >= 3, n.name); for (const m of n.mutter) tidy(m, 48); tidy(n.job, 40, false); const seen = new Set<string>(); let last = '', since = 0; /* the first one may be half over, so it does not count */
    for (let t = 0; t < 120; t += .25) { const s = smallPrint(i, t); if (s !== last) { if (last) assert.ok(since >= 3, `${s} after ${since}s`); assert.ok(last === '' || last === n.job || s === n.job, 'two mutters in a row'); since = last ? 0 : 9; last = s; } since += .25; seen.add(s); }
    assert.deepEqual([...seen].sort(), [n.job, ...n.mutter.map(m => `"${m}"`)].sort());
  }
  assert.ok(new Set([0, 1, 2, 3].map(i => smallPrint(i, 7) === NPCS[i]!.job)).size === 2, 'they do not all speak at once');
});
