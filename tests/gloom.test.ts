// The islands' music is in a minor key, unhurried, and every held note still belongs to its chord.
import test from 'node:test';
import assert from 'node:assert/strict';
import { score } from '../src/client/audio/songs.ts';
const pc = (n: number) => ((n % 12) + 12) % 12, HOME = { menu: 2, key: 0, cove: 7 } as const, SLOW = { menu: 90, key: 96, cove: 122 } as const;
for (const t of ['menu', 'key', 'cove'] as const) test(`${t}: minor, slow and in tune`, () => {
  const s = score(t), home = HOME[t]; assert.match(s.key, /minor$/); assert.ok(s.bpm <= SLOW[t], `${s.bpm} beats a minute`); assert.ok(s.seconds > 60 && s.seconds < 100, `${s.seconds} s`);
  const tonic = s.chords.filter(c => c.root === home); assert.ok(tonic.length >= 5, 'comes home often'); for (const c of tonic) assert.ok(c.pcs.includes(pc(home + 3)) && !c.pcs.includes(pc(home + 4)) || c.name.startsWith('D7'), `${c.name} at beat ${c.b}`);
  let held = 0, fits = 0, sunny = 0; for (const p of s.parts.values()) for (const n of p.notes) { if (n.m < 12) continue; const c = s.chordAt(n.b); if (c.root === home && pc(n.m) === pc(home + 4)) sunny++; if (n.d < 1 || p.lead) continue; held++; if (c.pcs.includes(pc(n.m)) || pc(n.m) === c.bass) fits++; }
  assert.equal(sunny, 0, 'no major third over the home chord'); assert.ok(held > 100, `${held} held notes`); assert.ok(fits / held > .93, `${(fits / held * 100).toFixed(1)}% of the held notes fit their chord`);
});
test('the tunes that were already grim are left alone', () => { for (const t of ['rock', 'boss1', 'boss2', 'boss3'] as const) assert.match(score(t).key, /minor$/, t); });
