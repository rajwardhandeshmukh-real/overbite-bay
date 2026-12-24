// The first-day lesson: one step at a time, ticked off by doing it, and never in the way of someone who already knows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FS } from '../src/shared/content.ts';
import { Lesson, STEPS, type Now } from '../src/client/lesson.ts';

const now = (o: Partial<Now> = {}): Now => ({ dt: 1 / 60, turned: 0, moved: 0, quest: 0, step: 0, talking: false, fs: FS.none, item: 0, caught: 0, kills: 0, sold: 0, held: 'none', live: 0, dead: 0, busy: false, ...o });
const id = (l: Lesson) => l.step?.id ?? 'end';
/** Let the tick show for a moment, as it does in the game. */
const settle = (l: Lesson, o: Partial<Now> = {}, secs = 2) => { for (let i = 0; i < secs * 60; i++) l.update(now(o)); };

test('every step says what to do and why, briefly', () => { assert.ok(STEPS.length >= 8); for (const s of STEPS) { assert.ok(s.title.length < 34, s.id); assert.ok(s.text.length > 20 && s.text.length < 150, s.id); } });
test('it starts with looking and walking, and moves on when you do them', () => {
  const l = new Lesson(false); assert.equal(id(l), 'look'); settle(l); assert.equal(id(l), 'look'); for (let i = 0; i < 60; i++) l.update(now({ turned: .05 })); settle(l); assert.equal(id(l), 'walk'); for (let i = 0; i < 90; i++) l.update(now({ moved: .06 })); settle(l); assert.equal(id(l), 'talk');
});
test('the whole lesson can be walked through by playing', () => {
  const l = new Lesson(false), seen: string[] = []; const go = (o: Partial<Now>, n = 1) => { for (let i = 0; i < n; i++) l.update(now(o)); settle(l, { ...o, turned: 0, moved: 0 }); if (seen.at(-1) !== id(l)) seen.push(id(l)); };
  go({ turned: .05 }, 60); go({ moved: .06 }, 90); go({ step: 1 }); const j = { step: 1 }; go({ ...j, fs: FS.wait }); go({ ...j, fs: FS.fight }); const c = { step: 2, caught: 1 }; go({ ...c, live: 1 }); go({ ...c, live: 1, item: 1 }); go({ ...c, item: 1, kills: 1, dead: 1 }); go({ ...c, item: 1, kills: 1, held: 'dead' }); const s = { ...c, item: 1, kills: 1, sold: 1 }; go(s); go({ ...s, quest: 1, step: 0 });
  assert.deepEqual(seen, ['walk', 'talk', 'cast', 'bite', 'land', 'arm', 'swing', 'lift', 'sell', 'report', 'end']); assert.ok(l.done);
});
test('losing a fish on the line sends you back to casting', () => { const l = new Lesson(false); l.jump('bite'); settle(l, { step: 1, fs: FS.wait }); settle(l, { step: 1, fs: FS.none }); assert.equal(id(l), 'cast'); l.jump('land'); settle(l, { step: 1, fs: FS.none }); assert.equal(id(l), 'cast'); });
test('if the fish on the beach is gone, you go and catch another', () => { const l = new Lesson(false); l.jump('swing'); settle(l, { step: 2, caught: 1, live: 0, dead: 0 }); assert.equal(id(l), 'swing', 'not straight away'); settle(l, { step: 2, caught: 1 }, 3); assert.equal(id(l), 'cast'); l.jump('lift'); settle(l, { step: 2, caught: 1, kills: 1 }, 5); assert.equal(id(l), 'cast'); });
test('someone who has already sold a fish never sees it', () => { const l = new Lesson(false); l.update(now({ caught: 3, kills: 3, sold: 1, quest: 2 })); assert.ok(l.done); });
test('a finished or skipped lesson stays away', () => { assert.ok(new Lesson(true).done); const l = new Lesson(false); l.skip(); assert.ok(l.done); assert.equal(l.step, null); });
test('joining a friend further along skips the introductions', () => { const l = new Lesson(false); for (let i = 0; i < 60; i++) l.update(now({ turned: .05, quest: 5, step: 1 })); settle(l, { quest: 5, step: 1 }); for (let i = 0; i < 90; i++) l.update(now({ moved: .06, quest: 5, step: 1 })); settle(l, { quest: 5, step: 1 }); assert.equal(id(l), 'cast'); });

test('with friends about, a friend\'s fish does not tick your fishing steps', () => {
  const l = new Lesson(false); l.jump('cast'); settle(l, { step: 1, live: 1, alone: false }, 6); assert.equal(id(l), 'cast', 'you have not cast yet'); l.update(now({ step: 1, live: 1, alone: false, fs: FS.wait })); settle(l, { step: 1, live: 1, alone: false, fs: FS.wait }, 4); assert.equal(id(l), 'bite'); settle(l, { step: 1, live: 1, alone: false, fs: FS.fight }, 2); assert.equal(id(l), 'land'); settle(l, { step: 1, live: 1, alone: false, fs: FS.fight }, 3); assert.equal(id(l), 'land', 'still reeling'); settle(l, { step: 1, live: 2, alone: false, caught: 1 }, 2); assert.equal(id(l), 'arm');
});
