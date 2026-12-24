// Achievements: earned by the right person for the right thing, once, and kept in the save.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FX, SPECIES, STYLE, WEAPONS } from '../src/shared/content.ts';
import { AWARDS, Awards } from '../src/shared/awards.ts';
import { cleanSave, newRun, newSave, type SaveData } from '../src/shared/save.ts';
import type { Meta } from '../src/net/protocol.ts';

const ME = 1, FRIEND = 0;
const meta = (o: Partial<Meta> = {}): Meta => ({ t: 'meta', phase: 'play', isle: 0, open: 1, coins: 0, quest: 0, step: 0, count: 0, rods: [], lures: [], weapons: WEAPONS.map(w => w.price === 0), levels: [], dentures: [0, 0, 0], beaten: [0, 0, 0], travel: -1, locked: false, players: [], ...o }) as Meta;
function book(s: SaveData = newSave('test-token-0000-abcdefabcdef')) { const got: string[] = [], a = new Awards(() => s, x => got.push(x.id)); a.meta(meta(), ME); return { s, a, got }; }

test('every achievement has its own name, a plain description and a goal', () => { assert.ok(AWARDS.length >= 20); assert.equal(new Set(AWARDS.map(a => a.id)).size, AWARDS.length); assert.equal(new Set(AWARDS.map(a => a.name)).size, AWARDS.length); for (const a of AWARDS) { assert.ok(a.text.length > 8 && a.text.length < 70, a.id); assert.ok(a.n >= 1); } });
test('a new player starts with none', () => { const { got, s } = book(); assert.deepEqual(got, []); assert.deepEqual(s.awards, []); });
test('finishing off a fish earns one, once', () => { const { a, got, s } = book(), kill = [FX.kill, 0, 1, 0, 0, 1, ME]; a.fx(kill, ME, 2); a.fx(kill, ME, 2); assert.deepEqual(got, ['kill1']); assert.equal(s.tally.kill, 2); });
test('a friend finishing off a fish does not earn it for you', () => { const { a, got } = book(); a.fx([FX.kill, 0, 1, 0, 0, 1, FRIEND], ME, 2); assert.deepEqual(got, []); });
test('a fish finished off in the sea earns the water one', () => { const { a, got } = book(); a.fx([FX.kill, 0, .1, 0, 0, 1, ME], ME, -2); assert.ok(got.includes('wet')); });
test('catching: first fish, gold teeth and kinds come from the fish file', () => { const { a, got, s } = book(); s.guide[0]!.c = 1; a.check(); assert.deepEqual(got, ['catch1']); s.guide[0]!.g = 1; a.check(); assert.ok(got.includes('gold')); for (let i = 0; i < 5; i++) s.guide[i]!.c = 1; a.check(); assert.ok(got.includes('kinds5')); assert.ok(!got.includes('kinds15')); for (let i = 0; i < SPECIES.length; i++) s.guide[i]!.c = 1; a.check(); assert.ok(got.includes('kinds15')); });
test('tricks are remembered by kind', () => { const { a, got, s } = book(); a.fx([FX.style, 0, 0, 0, STYLE.air, ME], ME, 0); assert.ok(got.includes('air')); for (let i = 0; i < 20; i++) a.fx([FX.style, 0, 0, 0, STYLE.long, ME], ME, 0); assert.ok(!got.includes('styles')); for (const k of [2, 3, 4, 5, 6, 8]) a.fx([FX.style, 0, 0, 0, k, ME], ME, 0); assert.ok(got.includes('styles') && got.includes('dunk') && got.includes('home')); assert.equal(s.awards.length, got.length); });
test('selling, eating, winning, scaring and falling', () => { const { a, got } = book(); a.fx([FX.sell, 0, 0, 0, 12, 1, ME], ME, 0); assert.deepEqual(got, ['sell1']); a.fx([FX.sell, 0, 0, 0, 650, 1, ME], ME, 0); assert.ok(got.includes('top')); a.fx([FX.eat, 0, 0, 0, ME], ME, 0); a.fx([FX.win, 0, 0, 0, 80, ME], ME, 0); a.fx([FX.scare, 0, 0, 0, 2, 1, ME], ME, 0); a.fx([FX.down, 0, 0, 0, ME], ME, 0); for (const k of ['eat1', 'spin', 'scare', 'down']) assert.ok(got.includes(k), k); });
test('with friends: sharing a shift and pulling someone up', () => { const { a, got } = book(); const p = (id: number, on: boolean) => ({ id, on }) as Meta['players'][number]; a.meta(meta({ players: [p(0, true), p(1, true)] }), ME); assert.deepEqual(got, ['crew']); a.fx([FX.revive, 0, 0, 0, ME, FRIEND], ME, 0); assert.ok(!got.includes('revive')); a.fx([FX.revive, 0, 0, 0, FRIEND, ME], ME, 0); assert.ok(got.includes('revive')); });
test('getting up again by yourself is not helping a friend', () => { const { a, got } = book(); a.fx([FX.revive, 0, 0, 0, ME, ME], ME, 0); a.fx([FX.revive, 0, 0, 0, ME, -1], ME, 0); assert.ok(!got.includes('revive')); });
test('money, weapons, crates and giants are read from the crew\'s progress', () => { const { a, got } = book(); a.meta(meta({ coins: 5200 }), ME); assert.ok(got.includes('rich')); a.meta(meta({ weapons: WEAPONS.map(() => true) }), ME); assert.ok(got.includes('arms')); a.meta(meta({ dentures: [255, 0, 0] }), ME); assert.ok(got.includes('crates')); assert.ok(!got.includes('crates24')); a.meta(meta({ dentures: [255, 255, 255] }), ME); assert.ok(got.includes('crates24')); a.meta(meta({ beaten: [1, 0, 0] }), ME); assert.ok(got.includes('boss0') && !got.includes('boss1')); });
test('progress can be shown for the ones that take a while', () => { const { a } = book(); for (let i = 0; i < 7; i++) a.fx([FX.kill, 0, 1, 0, 0, 1, ME], ME, 2); assert.equal(a.progress('kill100'), 7); });
test('achievements survive saving and loading, and nonsense in the file is dropped', () => {
  const { a, s } = book(); a.fx([FX.kill, 0, 1, 0, 0, 1, ME], ME, 2); const r = cleanSave(JSON.parse(JSON.stringify(s)), 'x'); assert.deepEqual(r.awards, ['kill1']); assert.equal(r.tally.kill, 1);
  const bad = cleanSave({ ...JSON.parse(JSON.stringify(s)), awards: ['kill1', 'kill1', 'made-up', 7, null], tally: { kill: 'lots', sell: -4, eat: 1e99, other: 3 } }, 'x'); assert.deepEqual(bad.awards, ['kill1']); assert.equal(bad.tally.kill, 0); assert.equal(bad.tally.sell, 0); assert.ok(bad.tally.eat <= 1e9); assert.equal('other' in bad.tally, false);
  const old = JSON.parse(JSON.stringify(s)); delete old.awards; delete old.tally; assert.deepEqual(cleanSave(old, 'x').awards, []);
});
test('a save from before achievements gets credit for what it already shows', () => { const s = newSave('test-token-0000-abcdefabcdef'); s.guide[2]!.c = 4; s.run = { ...newRun(), beaten: [1, 0, 0] }; s.wins = 0; const { got } = book(s); assert.ok(got.includes('catch1')); });
