// The kill bonuses: every one of them earned with a real shot, swing or blast.
import test from 'node:test'; import assert from 'node:assert/strict';
import { bare, rig, sp } from './rig.ts'; import { BT, EF, FX, GILD_PAY, PROJ, EK, QUESTS, SPECIES, STYLE, STYLES, TRICK, W, WEAPONS } from '../src/shared/content.ts';
import { EYE } from '../src/shared/move.ts'; import { note, sorted, unmask, worth } from '../src/shared/tricks.ts'; import { weaponTick } from '../src/sim/weapons.ts'; import { badges } from '../src/sim/tricks.ts'; import { fishPrice } from '../src/sim/director.ts'; import { tame } from '../src/net/protocol.ts';
import type { Ent, Player, World } from '../src/sim/world.ts';
const S = STYLE, names = (l: number[]) => l.map(i => STYLES[i]!.name).join(', '), UP = { x: 0, y: 1, z: 0 };
/** High above the island with nothing in the way: one fish, `d` metres in front of the player. `turn` 0 faces the player, 2 is tail first, 1 is side on. */
function duel(o: { fish?: string; d?: number; gun?: number; turn?: number; gold?: boolean; hp?: number; ammo?: number } = {}) {
  const { w, p } = bare(0), gun = o.gun ?? W.harpoon, d = o.d ?? 12; for (const e of [...w.ents]) w.remove(e); Object.assign(p.mv, { x: 0, y: 30, z: d, vx: 0, vy: 0, vz: 0, air: 0, ground: true });
  const put = (name: string, x: number, y = 0) => { const e = w.spawnFish(sp(name), x, 30 + EYE + y, 0, 1, o.gold ?? false), a = (o.turn ?? 2) * Math.PI / 2; e.fish!.dazed = 99; e.air = 0; e.q = { x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) }; return e; }, e = put(o.fish ?? 'Barrelcuda', 0); if (o.hp) { e.hp = o.hp; e.fish!.hits = 1; }
  Object.assign(p, { slot: gun + 1, cd: 0, reloadT: 0, lag: 0, yaw: 0, pitch: 0, charge: 0 }); p.ammo[gun] = o.ammo ?? 2; w.fxq = [];
  const pull = (buttons = 0) => { p.cd = 0; p.reloadT = 0; weaponTick(w, p, buttons | BT.use, BT.use, 0); }, steady = () => { weaponTick(w, p, BT.aim, 0, 0); w.tick += 90; pull(BT.aim); }; /* a long, careful aim */
  return { w, p, e, put, pull, steady, tick: (n: number) => { for (let i = 0; i < n; i++) { w.tick++; for (const q of w.ents.filter(q => q.kind === EK.proj)) { q.age += 1 / 60; w.projTick(q); } } } };
}
const has = (e: Ent, k: number, msg = '') => assert.ok(e.styles.includes(k), `${STYLES[k]!.name} missing, got: ${names(e.styles)} ${msg}`), not = (e: Ent, k: number, msg = '') => assert.ok(!e.styles.includes(k), `${STYLES[k]!.name} should not be there: ${names(e.styles)} ${msg}`);

test('all twenty-three bonuses exist with the values asked for', () => {
  const want: Record<string, number> = { '360': 1.5, Explosion: 1.5, Dogfight: 1.5, Longshot: 1.3, Killsteal: 1.3, Headshot: 1.25, Aerial: 1.25, 'Fly fishing': 1.25, 'One shot, one kill': 1.25, Overkill: 1.25, 'Last bullet': 1.25, 'Endangered species': 1.25, Multikill: 1.25, 'Penta kill': 1.25, 'No scope': 1.2, 'Quadra kill': 1.2, 'Triple kill': 1.15, 'Point blank': 1.1, Finally: 1.1, Quickscope: 1.1, 'Double kill': 1.1, Melee: 1.05, Stylish: 2 };
  assert.equal(Object.keys(want).length, 23); for (const [n, m] of Object.entries(want)) assert.equal(STYLES.find(s => s.name === n)?.mul, m, n); assert.equal(new Set(STYLES.map(s => s.name)).size, STYLES.length); assert.equal(Object.keys(STYLE).length, STYLES.length);
  for (const s of STYLES) { assert.match(s.c, /^#[0-9a-f]{6}$/i); assert.ok(s.how.length > 8, s.name + ' says how'); } assert.ok(STYLES.length <= 29, 'they are saved as one bit each');
});
test('bonuses multiply, and the example from the brief comes out right', () => { assert.equal(worth([S.spin, S.noscope, S.air, S.head]).toFixed(2), '2.81'); assert.equal(worth([]), 1); assert.equal(worth([S.boom, S.boom]), 1.5, 'one bonus counts once'); });
test('a kill sends one message with every badge in it, smallest first and the combo last', () => {
  const d = duel({ gun: W.harpoon }); d.p.mv.air = 1; d.e.air = 1; d.pull(); const m = d.w.fxq.filter(f => f[0] === FX.tricks); assert.equal(m.length, 1); assert.deepEqual([...unmask(m[0]![4]!)].sort((a, b) => a - b), [...d.e.styles].sort((a, b) => a - b)); assert.equal(m[0]![5], d.p.id); assert.equal(m[0]![6], d.e.id); assert.ok(!d.w.fxq.some(f => f[0] === FX.style), 'not twice');
  const l = sorted([S.combo, S.spin, S.melee, S.head]); assert.deepEqual(l, [S.melee, S.head, S.spin, S.combo]); assert.ok(Math.abs(d.e.mult - worth(d.e.styles)) < 1e-9); const k = d.w.fxq.find(f => f[0] === FX.kill)!; assert.ok(Math.abs(k[5]! - d.e.mult) < .02);
});
test('a plain kill earns nothing', () => { const d = duel({ fish: 'Grenadier', hp: 30, d: 12 }); d.steady(); assert.ok(d.e.flags & EF.dead); assert.equal(names(d.e.styles), ''); assert.equal(d.e.mult, 1); assert.ok(!d.w.fxq.some(f => f[0] === FX.tricks)); });

const spinUp = (w: World, p: Player, turn: number, sec = .5) => { let yaw = p.yaw; const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { yaw += turn / n; p.queue.push({ seq: w.tick + 1, vt: w.tick & 0xffff, buttons: 0, mx: 0, mz: 0, yaw, pitch: 0, slot: p.slot }); w.step(); } p.yaw = 0; };
test('360: a full turn just before the shot counts, half a turn or an old one does not', () => {
  for (const [turn, wait, want] of [[6.3, 0, true], [-6.3, 0, true], [6.3, 40, true], [6.3, 90, false], [3.4, 0, false]] as const) { const { w, p } = bare(0); for (const e of [...w.ents]) w.remove(e); p.slot = W.harpoon + 1; w.owned = WEAPONS.map(() => true); p.yaw = 0; spinUp(w, p, turn); for (let i = 0; i < wait; i++) { p.queue.push({ seq: w.tick + 1, vt: w.tick & 0xffff, buttons: 0, mx: 0, mz: 0, yaw: turn, pitch: 0, slot: p.slot }); w.step(); } Object.assign(p.mv, { x: 0, y: 30, z: 12, air: 0 }); const e = w.spawnFish(sp('Barrelcuda'), 0, 30 + EYE, 0); Object.assign(p, { yaw: 0, pitch: 0, cd: 0, lag: 0 }); p.ammo[W.harpoon] = 2; weaponTick(w, p, BT.use, BT.use, 0); assert.ok(e.flags & EF.dead); (want ? has : not)(e, S.spin, `turn ${turn}, then ${wait} ticks`); }
});
test('explosion, multikill and the quick ones: five fish in one blast', () => {
  const d = duel({ fish: 'Minor Claim' }), l = [d.e, ...[-.8, .8, -1.6, 1.6].map(x => d.put('Minor Claim', x))]; d.w.explode(0, 30 + EYE, 0, 6, 900, d.p.id); for (const e of l) { assert.ok(e.flags & EF.dead); has(e, S.boom); has(e, S.multi); not(e, S.one, 'a grenade is not a bullet'); }
  const n = (k: number) => l.filter(e => e.styles.includes(k)).length; assert.deepEqual([n(S.double), n(S.triple), n(S.quadra), n(S.penta)], [1, 1, 1, 1]);
});
test('double and triple kills need to come quickly', () => {
  const d = duel({ gun: W.harpoon, ammo: 3 }), k = (wait: number) => { d.w.tick += wait; const e = d.put('Barrelcuda', 0); d.p.ammo[W.harpoon] = 3; d.pull(); assert.ok(e.flags & EF.dead); d.w.remove(e); return e; }; d.w.remove(d.e); const a = k(0), b = k(60), c = k(60), z = k(60 * 30); for (const q of [S.double, S.triple]) not(a, q); has(b, S.double); not(b, S.multi, 'two shots'); has(c, S.triple); not(c, S.double, 'only the highest'); not(z, S.double, 'too late');
});
test('dogfight, aerial and fly fishing: who is in the air', () => { for (const [me, it, want] of [[1, 1, [S.jump, S.air, S.dogfight]], [1, 0, [S.jump]], [0, 1, [S.air]], [0, 0, []]] as const) { const d = duel(); d.p.mv.air = me; d.e.air = it; d.pull(); for (const k of [S.jump, S.air, S.dogfight]) ((want as readonly number[]).includes(k) ? has : not)(d.e, k); } });
test('longshot, point blank and no scope go by distance', () => {
  const far = duel({ d: TRICK.far + 3 }); far.pull(); has(far.e, S.long); has(far.e, S.noscope); not(far.e, S.close); const mid = duel({ d: 14 }); mid.pull(); not(mid.e, S.long); has(mid.e, S.noscope); const near = duel({ d: 1.6 }); near.pull(); has(near.e, S.close); not(near.e, S.noscope, 'anyone can hit that');
  const aimed = duel({ d: 14 }); aimed.steady(); not(aimed.e, S.noscope); not(aimed.e, S.quick);
});
test('quickscope: aim and fire in one movement', () => { const d = duel(); d.pull(BT.aim); has(d.e, S.quick); not(d.e, S.noscope); const s = duel(); weaponTick(s.w, s.p, BT.aim, 0, 0); s.w.tick += Math.ceil(TRICK.quick * 60) + 2; s.pull(BT.aim); not(s.e, S.quick); });
test('headshot: the front of the fish, whichever way it faces', () => {
  const nose = duel({ turn: 0 }); nose.pull(); has(nose.e, S.head); const tail = duel({ turn: 2 }); tail.pull(); not(tail.e, S.head);
  for (const [k, want] of [[.42, true], [-.3, false], [0, false]] as const) { const d = duel({ turn: 1, d: 8 }), len = SPECIES[d.e.sub]!.len; d.p.mv.x = k * len; d.pull(); assert.ok(d.e.flags & EF.dead, `hit at ${k}`); (want ? has : not)(d.e, S.head, `at ${k}`); }
  const round = duel({ fish: 'Inflated Claim', turn: 0 }); round.pull(); has(round.e, S.head); const back = duel({ fish: 'Inflated Claim', turn: 2 }); back.pull(); not(back.e, S.head);
});
test('one shot, one kill: from full health with one bullet or one swing', () => { const a = duel(); a.pull(); has(a.e, S.one); const b = duel({ hp: 5 }); b.pull(); not(b.e, S.one); const c = duel({ fish: 'Minor Claim', gun: W.case, d: 1.4 }); c.pull(); assert.ok(c.e.flags & EF.dead); has(c.e, S.one); has(c.e, S.melee); not(c.e, S.close, 'a machete is always close'); not(c.e, S.last); });
test('overkill: a big weapon on a small fish', () => { const a = duel({ fish: 'Minor Claim' }); a.pull(); has(a.e, S.over); const b = duel({ fish: 'Grenadier' }); b.pull(); not(b.e, S.over, '150 is not twice 90'); const c = duel({ fish: 'Minor Claim', gun: W.staple, d: 4, hp: 4 }); c.pull(); not(c.e, S.over, 'one round of nine'); const d = duel({ fish: 'Minor Claim', gun: W.shred, d: 3 }); d.pull(); has(d.e, S.over); });
test('last bullet: taking the magazine out first does not count, or you could do it all day', () => { for (const seated of [true, false]) { const a = duel({ gun: W.staple, ammo: 1, hp: 5 }); a.p.seated[W.staple] = seated; a.pull(); assert.equal(a.p.ammo[W.staple], 0); assert.ok(a.e.flags & EF.dead, 'it hit'); (seated ? has : not)(a.e, S.last); } });
test('last bullet: the magazine is empty after it', () => { const a = duel({ ammo: 1 }); a.pull(); has(a.e, S.last); const b = duel({ ammo: 2 }); b.pull(); not(b.e, S.last); });
test('endangered species: gold teeth', () => { const a = duel({ gold: true }); a.pull(); has(a.e, S.rare); const b = duel(); b.pull(); not(b.e, S.rare); });
test('killsteal: somebody else did the work', () => { const d = duel({ hp: 20 }); d.w.addPlayer(1, { name: 'B', skin: 0, shirt: 0, tie: 0, hat: 0 }); d.w.damage(d.e, 3, 1, UP, 0); d.pull(); has(d.e, S.steal); const s = duel({ hp: 20 }); s.w.damage(s.e, 3, 0, UP, 0); s.pull(); not(s.e, S.steal, 'your own work'); });
test('finally: it took a great many hits, or a very long time', () => {
  const a = duel({ gun: W.staple, d: 4 }); a.e.hp = a.e.max = 4000; for (let i = 0; i < TRICK.hits; i++) { a.p.ammo[W.staple] = 20; a.p.heat = 0; a.pull(BT.aim); } a.e.hp = 1; a.p.ammo[W.staple] = 20; a.p.heat = 0; a.pull(BT.aim); has(a.e, S.finally); const b = duel({ hp: 60 }); b.w.damage(b.e, 1, 0, UP, 0); b.w.tick += TRICK.long * 60 + 5; b.pull(); has(b.e, S.finally); const c = duel(); c.w.damage(c.e, 1, 0, UP, 0); c.w.tick += 60; c.pull(); not(c.e, S.finally);
});
test('stylish: six at once doubles the lot', () => { const d = duel({ fish: 'Minor Claim', turn: 0, ammo: 1 }); d.p.mv.air = 1; d.e.air = 1; d.pull(); has(d.e, S.combo); assert.ok(d.e.styles.length > TRICK.combo); assert.ok(d.e.mult >= TRICK.wow, `${d.e.mult}`); const few = duel({ turn: 2 }); few.pull(); not(few.e, S.combo, names(few.e.styles)); });
test('a flare remembers how it was fired until it lands', () => {
  const d = duel({ gun: W.flare, d: 12, fish: 'Act of Cod', ammo: 1, hp: 10 }); d.p.pitch = .02; d.p.mv.air = 1; d.pull(); d.p.mv.air = 0; assert.ok(d.w.ents.some(e => e.kind === EK.proj && e.sub === PROJ.flare)); d.tick(40); assert.ok(d.e.flags & EF.dead, 'hit'); has(d.e, S.jump, 'in the air when it was fired'); not(d.e, S.last, 'it only ever holds one'); has(d.e, S.noscope);
});
test('a thrown grenade too, and it is never a headshot or a no scope', () => { const d = duel({ gun: W.fizz, fish: 'Minor Claim', d: 5, turn: 0, ammo: 1 }); d.p.mv.air = 1; weaponTick(d.w, d.p, BT.use, BT.use, 0); weaponTick(d.w, d.p, 0, 0, BT.use); d.p.mv.air = 0; const b = d.w.ents.find(e => e.kind === EK.proj && e.sub === PROJ.fizz)!; Object.assign(b, { x: 0, y: 30 + EYE, z: .8 }); d.w.fizzGo(b); has(d.e, S.boom); has(d.e, S.jump); has(d.e, S.last); has(d.e, S.over); for (const k of [S.head, S.noscope, S.quick, S.close, S.long, S.one]) not(d.e, k); });
test('nobody\'s kill is nobody\'s trick', () => { const d = duel({ gold: true }); d.e.air = 1; d.w.kill(d.e, -1); assert.deepEqual(d.e.styles, []); assert.equal(d.e.mult, 1); });
test('the price paid is the price of the fish times all its bonuses, and a slam dunk goes on top', () => {
  const r = rig(1, 5, { bots: false }); r.run(.3); const w = r.host.w, p = w.players[0]!, s = w.level.spots.find(o => o.id === 'scale')!; for (const e of [...w.ents]) w.remove(e); const e = w.spawnFish(sp('Barrelcuda'), s.x, s.y + 1.2, s.z, 1, true); w.damage(e, 9999, p.id, UP, 0, { styles: [S.home] }); const m = e.mult; assert.ok(m > 1.5, names(e.styles)); e.thrown = { by: p.id, x: s.x + 9, z: s.z, t: w.tick }; const had = r.host.d.run.coins; r.run(2); assert.ok(!w.ents.includes(e), 'sold'); assert.equal(r.host.d.run.coins - had, fishPrice(e.sub, 1, true, m * STYLES[S.dunk]!.mul)); void GILD_PAY;
});
test('the job that asks for tricks counts badges, and takes more than two lucky swings', () => { const q = QUESTS.find(o => o.goal === 'style')!; assert.ok(q.n >= 12); assert.ok(q.ask.join(' ').toLowerCase().includes('fifteen') || !/\bsix\b/i.test(q.ask.join(' ') + q.hint)); });
test('nonsense from a host is thrown away', () => { assert.equal(tame([FX.tricks, 0, 0, 0, -4, 0, 1]), null); assert.equal(tame([FX.tricks, 0, 0, 0, 1.5, 0, 1]), null); assert.equal(tame([FX.tricks, 0, 0, 0, 2 ** 29, 0, 1]), null, 'badges that do not exist'); assert.ok(tame([FX.tricks, 0, 0, 0, 1 << S.combo, 0, 1])); assert.deepEqual(unmask(-1 >>> 0).filter(i => !STYLES[i]), []); });
test('every player\'s game remembers what a finished fish is worth, bonuses and later tricks included', () => {
  const r = rig(2, 5, { bots: false }); r.run(.5); const w = r.host.w; for (const e of [...w.ents]) w.remove(e); const e = w.spawnFish(sp('Barrelcuda'), 0, 12, 0), at = w.players[0]!; e.air = 1; w.damage(e, 9999, at.id, UP, 0); r.run(.3); assert.ok(e.mult > 1.2); for (const c of r.clients) assert.ok(Math.abs((c.mult.get(e.id) ?? 0) - e.mult) < 1e-6, `${c.mult.get(e.id)} and ${e.mult}`);
  e.thrown = { by: 0, x: 0, z: 0, t: w.tick }; e.air = 1; w.grab(w.players[1]!, e); r.run(.3); assert.ok(e.styles.includes(S.team)); for (const c of r.clients) assert.ok(Math.abs((c.mult.get(e.id) ?? 0) - e.mult) < 1e-6, 'after the catch'); assert.equal(r.clients[0]!.mult.get(12345), undefined);
});
test('several kills in the same moment show the best one, and the stack goes away again', async () => {
  await import('./lib/drawn.ts'); const { Combo, HOLD } = await import('../src/client/combo.ts'); const rows: string[] = [], c = new Combo({ show: k => { rows.push(names(k.l)); }, hide: () => { rows.push('gone'); } });
  c.offer([S.head], 10); c.offer([S.boom, S.multi, S.triple], 50); c.offer([S.double], 5); const k = c.update(.016)!; assert.deepEqual(k.l, sorted([S.boom, S.multi, S.triple])); assert.equal(k.price, 50); assert.equal(rows.length, 1); assert.equal(c.update(.016), null, 'shown once'); for (let t = 0; t < HOLD + 2; t += .1) c.update(.1); assert.equal(rows.at(-1), 'gone');
  c.offer([S.melee], 3); assert.ok(c.update(.016), 'and again for the next one');
});
test('a long stack is read out faster, so it never takes much more than a second', async () => { const { beat } = await import('../src/shared/tricks.ts'); for (let n = 1; n < 20; n++) assert.ok(beat(n) * n <= 1.1, `${n}`); assert.ok(beat(3) >= .08); });
test('achievements: every badge is remembered, and a five times kill has one of its own', async () => {
  const { Awards, AWARDS } = await import('../src/shared/awards.ts'), { newSave, cleanSave } = await import('../src/shared/save.ts') as any; const s = newSave('x'.repeat(20)), got: string[] = [], a = new Awards(() => s, w => got.push(w.id)); a.fx([FX.tricks, 0, 0, 0, 1 << S.head | 1 << S.combo, 0, 7], 0, 1); assert.equal(s.tally.styles, 1 << S.head | 1 << S.combo); assert.ok(!got.includes('wow'));
  a.fx([FX.tricks, 0, 0, 0, 1 << S.head, 1, 7], 0, 1); a.fx([FX.tricks, 0, 0, 0, 1 << S.combo | 1 << S.spin | 1 << S.boom | 1 << S.head, 1, 7], 0, 1); assert.ok(!got.includes('wow'), 'somebody else\'s'); a.fx([FX.tricks, 0, 0, 0, 1 << S.combo | 1 << S.spin | 1 << S.boom | 1 << S.head, 0, 7], 0, 1); assert.ok(got.includes('wow')); const n = AWARDS.find(o => o.id === 'styles')!.n; assert.ok(n >= 12 && n <= STYLES.length - 2, 'possible alone');
  if (cleanSave) { const all = (2 ** STYLES.length) - 1; s.tally.styles = all; assert.equal(cleanSave(JSON.parse(JSON.stringify(s)), 'y'.repeat(20)).tally.styles, all, 'survives saving'); }
});
test('the Handbook lists every bonus', async () => { const { PAGES } = await import('../src/client/handbook.ts'); assert.ok(PAGES.some(p => p.bonuses)); });

// ---- found by reading it again with fresh eyes (2.3.0)
test('a Grenadier that blows itself up counts for the job, but earns no badges and shows no price', () => {
  const d = duel({ fish: 'Grenadier', gold: true, d: 3 }), { w, p, e } = d; w.damage(e, 5, p.id, UP, 0, {}); w.fxq = []; e.fish!.dazed = 0; e.fish!.mode = 2; e.fish!.cool = .01; const kills = p.stats.kills; let told = 0; w.onKill = () => { told++; }; for (let i = 0; i < 30 && w.ents.includes(e); i++) w.step();
  assert.ok(!w.ents.includes(e), 'it went off'); assert.equal(told, 1); assert.equal(p.stats.kills, kills + 1); assert.ok(!w.fxq.some(f => f[0] === FX.tricks || f[0] === FX.style)); assert.equal(p.run ?? 0, 0, 'nor does it start a double kill');
});
test('whoever joins later sees the same prices as everybody else', () => {
  const r = rig(1, 3, { bots: false }); r.run(1); const w = r.host.w, e = w.spawnFish(sp('Barrelcuda'), 0, 3, 20); w.kill(e, 0, { head: true, blast: true }); assert.ok(e.mult > 1); r.run(.5); const [a] = r.clients, b = r.join(); r.run(1); assert.equal(b.id, 1); assert.ok(Math.abs(a!.mult.get(e.id)! - e.mult) < .01); assert.ok(Math.abs((b.mult.get(e.id) ?? 1) - e.mult) < .01, `${b.mult.get(e.id)} instead of ${e.mult}`);
});
test('a flare that comes back off an islander is neither point blank nor a quickscope', () => {
  const { w, p, e } = duel({ gun: W.flare }); const l = badges(w, e, p, { shot: { w: W.flare, air: false, spin: false, ads: true, quick: false, last: false }, far: undefined, styles: [S.bank] }, 1, 1, false); assert.ok(!l.includes(S.close), names(l));
});
test('burning is one hit that goes on, not a dozen', () => {
  const { w, p, e } = duel({ fish: 'Moral Hazard', gun: W.flare }); w.damage(e, 26, p.id, UP, 0, {}); for (let i = 0; i < 16; i++) w.damage(e, 1, p.id, { x: 0, y: 0, z: 0 }, 0, { quiet: true, pierce: true, burn: true }); assert.equal(e.fish!.hits, 1);
});
test('a team lift from before the kill stays in the badges and in the price', () => {
  const r = rig(2, 5, { bots: false }); r.run(1); const w = r.host.w, [p, q] = w.players, e = w.spawnFish(sp('Minor Claim'), 0, 3, 20); e.thrown = { by: p!.id, x: 0, z: 20 } as never; e.air = 1; w.grab(q!, e); w.drop(q!); assert.ok(e.styles.includes(S.team)); let n: number[] = []; const old = w.onKill; w.onKill = (e, p, l) => { n = l; old(e, p, l); }; w.kill(e, p!.id, { head: true, shot: null });
  assert.ok(e.styles.includes(S.team), names(e.styles)); assert.ok(Math.abs(e.mult - worth(e.styles)) < 1e-9); assert.ok(!n.includes(S.team), 'but it is not counted twice'); r.run(.5); for (const c of r.clients) assert.ok(Math.abs(c.mult.get(e.id)! - e.mult) < .01, 'and the label agrees');
});
test('every badge rings higher than the one before it, however many there are', () => { for (let n = 1; n <= STYLES.length; n++) { const l = Array.from({ length: n }, (_, i) => note(i, n)); for (let i = 1; i < n; i++) assert.ok(l[i]! > l[i - 1]!, `${n} badges: ${l.map(x => x.toFixed(1))}`); assert.ok(l[0] === 0 && l[n - 1]! <= 31, 'and not into a whistle'); } });
