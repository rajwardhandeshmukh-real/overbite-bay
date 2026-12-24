import { test } from 'node:test'; import assert from 'node:assert/strict';
import { aimAt, bare, rig, sp } from './rig.ts'; import { BT, EF, EK, FS, FX, PROP, QUESTS, RODS, SPECIES, STYLE, W, WEAPONS } from '../src/shared/content.ts'; import { groundAt, slopeAt } from '../src/shared/terrain.ts'; import { floorAt, keepOut } from '../src/shared/move.ts'; import { BA, BossFight } from '../src/sim/bosses.ts'; import { lookDir } from '../src/shared/math.ts'; import { cleanRun, gearOnJoin } from '../src/shared/save.ts'; import { decodeHostMsg, tame } from '../src/net/protocol.ts'; import { fishPrice } from '../src/sim/director.ts'; import { Hud } from '../src/client/hud.ts'; import { launchTo, type Player, type World } from '../src/sim/world.ts'; import { weaponTick } from '../src/sim/weapons.ts';
const Q = (t: string) => QUESTS.findIndex(q => q.title === t), up = { x: 0, y: 1, z: 0 };
const put = (w: World, p: Player, x: number, z: number, y = floorAt(w.level, x, z, .2, 99) + .02) => { Object.assign(p.mv, { x, y, z, vx: 0, vy: 0, vz: 0 }); p.hp = 100; p.downT = 0; };
const empty = (isle = 0, seed = 3) => { const b = bare(isle, seed); for (const e of [...b.w.ents]) b.w.remove(e); return b; };
/** Open ground that slopes like an ordinary beach, with a straight free line 9 m uphill. */
const slopes = (w: World) => { const l: { x: number; z: number; ux: number; uz: number }[] = []; for (let x = -40; x <= 40; x += 4) for (let z = -46; z <= 46; z += 4) { const g = groundAt(w.level, x, z), s = slopeAt(w.level, x, z), k = Math.hypot(s.x, s.z); if (g < .5 || k < .18 || k > .42) continue; const ux = s.x / k, uz = s.z / k; let ok = true; for (let d = -2; d <= 10 && ok; d += .5) for (const o of [-.8, 0, .8]) { const a = x + ux * d - uz * o, b = z + uz * d + ux * o, y = groundAt(w.level, a, b); if (y < .3 || Math.abs(floorAt(w.level, a, b, .5, 99) - y) > .05) ok = false; } if (ok) l.push({ x, z, ux, uz }); } return l; };

test('the biggest fish come after you on sloping ground too, and lying there is not flying', () => {
  for (const [isle, name] of [[2, 'Great White Collar'], [2, 'Sturgeon General'], [1, 'Jackhammerhead']] as const) {
    const { w, p, go } = empty(SPECIES[sp(name)]!.isle), at = slopes(w).slice(0, 14), idle: string[] = []; void isle; assert.ok(at.length >= 6, `${name}: ${at.length} slopes`); let air = 0;
    for (const s of at) { for (const turn of [0, Math.PI / 2]) { const x = s.x + Math.cos(turn) * s.ux * 9 - Math.sin(turn) * s.uz * 9, z = s.z + Math.cos(turn) * s.uz * 9 + Math.sin(turn) * s.ux * 9; if (turn && groundAt(w.level, x, z) < .3) continue; const e = w.spawnFish(sp(name), s.x, groundAt(w.level, s.x, s.z) + 1.2, s.z, 1.2); let near = 99; go(10, () => { put(w, p, x, z); near = Math.min(near, Math.hypot(e.x - x, e.z - z)); if (e.age > 2 && Math.hypot(e.vx, e.vz) < .6 && Math.abs(e.vy) < .6) air = Math.max(air, e.air); }); if (near > 6) idle.push(`${s.x},${s.z} got to ${near.toFixed(1)} m`); w.remove(e); } }
    assert.ok(idle.length <= 2, `${name} lay still at ${idle.length} of ${at.length * 2}: ${idle.slice(0, 5).join('; ')}`); assert.ok(air < 2, `${name} "in the air" for ${air.toFixed(1)} s`);
  }
});
test('a well-aimed shot at a fish in the water hits it', () => {
  let n = 0, hits = 0; const { w, p, go } = empty(); for (let i = 0; i < 90; i++) {
    const e = w.spawnFish(sp('Minor Claim'), -8 + i % 5 * 3, -.1, 69 + i % 4 * 3, 1.4); go(.4 + (i % 7) * .13, () => put(w, p, 0, 60)); const hp = e.hp = e.max = 5000, a = aimAt(p.mv, e); Object.assign(p, { slot: W.harpoon + 1, cd: 0, reloadT: 0, lag: 0, ...a }); p.ammo[W.harpoon] = 1; p.ready[W.harpoon] = true; const o = w.eye(p); if (w.ray(o, lookDir(a.yaw, a.pitch), 40).t < Math.hypot(e.x - o.x, e.y - o.y, e.z - o.z)) { w.remove(e); continue; } /* a post is in the way */
    weaponTick(w, p, BT.use | BT.aim, BT.use, 0); assert.equal(p.ammo[W.harpoon], 0, 'fired'); n++; if (e.hp < hp) hits++; w.remove(e);
  } assert.ok(n >= 30, `${n} shots fired`); assert.ok(hits / n > .93, `${hits} of ${n} hit`);
});
test('a fish caught beside the pier comes up onto it, not against the planks from below', () => {
  let stuck = 0, n = 0; const { w, p, go } = empty(); for (const name of ['Minor Claim', 'Barrelcuda', 'Inflated Claim', 'Clampdown']) for (const [x, z] of [[3, 58.5], [-3, 58.5], [2.6, 59.5], [0, 60.4], [-2, 57.6], [1, 58]] as const) {
    put(w, p, 0, 58.5); const e = w.spawnFish(sp(name), x, .3, z); launchTo(w, e, p, .5); let out = false; go(5, () => { put(w, p, 0, 58.5); out ||= e.y > p.mv.y + .1; }); n++; if (!out) stuck++; w.remove(e);
  } assert.ok(stuck <= 1, `${stuck} of ${n} stayed below`);
});
test('a finished fish stays for its full time, however long it lived', () => {
  const { w, p, go } = empty(), e = w.spawnFish(sp('Minor Claim'), 0, 5, 10); put(w, p, 0, 30); e.fish!.t = 160; w.damage(e, 9999, 0, up, 0); go(100); assert.ok(w.ents.includes(e)); go(60); assert.ok(!w.ents.includes(e));
});
test('slam dunks, team lifts and two-for-ones count for the job that asks for tricks', () => {
  const r = rig(2, 5, { bots: false, run: { quest: Q('Showing off'), step: 1, isle: QUESTS[Q('Showing off')]!.isle, open: 3 } }); r.run(.3); const w = r.host.w, d = r.host.d, [p, q] = w.players as [Player, Player], s = w.level.spots.find(o => o.id === 'scale')!; for (const e of [...w.ents]) w.remove(e); assert.equal(d.run.count, 0);
  const dead = (x: number, y: number, z: number) => { const e = w.spawnFish(sp('Minor Claim'), x, y, z); e.fish!.dazed = 9; w.damage(e, 9999, -1, up, 0); return e; };
  const a = dead(s.x, s.y + 1.2, s.z); a.thrown = { by: 0, x: s.x + 9, z: s.z, t: w.tick }; r.run(2); assert.ok(!w.ents.includes(a), 'sold'); assert.equal(d.run.count, 1, 'dunk');
  const b = dead(s.x + 8, s.y + 4, s.z); b.thrown = { by: 0, x: 0, z: 0, t: w.tick }; b.air = .5; w.grab(q, b); assert.equal(d.run.count, 2, 'team lift'); w.drop(q); w.remove(b); void p;
  const at = w.players[0]!.mv; for (const o of [2, 2.6]) { const e = w.spawnFish(sp('Minor Claim'), at.x + o, at.y + .5, at.z); e.hp = 1; e.air = 0; } w.explode(at.x + 2.3, at.y + .4, at.z, 4, 90, 0); assert.ok(d.run.count >= 4, `two for one: ${d.run.count}`);
});
test('a big one bites as well as a small one of the same kind', () => {
  for (const name of ['Barrelcuda', 'Act of Cod', 'Swordfishmonger']) for (const size of [1, 1.45, 1.8]) {
    const { w, p, go } = empty(SPECIES[sp(name)]!.isle, 7), s = w.level.spawns[0]!, e = w.spawnFish(sp(name), s.x + 4, s.y + 1, s.z, size); let bites = 0; go(40, () => { if (p.hp < 100) bites++; put(w, p, s.x, s.z); p.hurtT = 0; }); assert.ok(bites >= 6, `${name} at size ${size}: ${bites} bites in 40 s`); void e;
  }
});
test('the biggest fish can bite somebody who is swimming', () => {
  for (const name of ['Great White Collar', 'Sturgeon General', 'Jackhammerhead', 'Barrelcuda']) for (const size of [1, 1.6]) {
    const { w, p, go } = empty(SPECIES[sp(name)]!.isle, 4); let z = 40; while (groundAt(w.level, 0, z) > -3 || w.ray({ x: 0, y: .2, z }, { x: 0, y: 0, z: 1 }, 14).t < 14) z += 1; const e = w.spawnFish(sp(name), 7, .1, z + 6, size); e.fish!.dazed = 0; let bites = 0; go(20, () => { if (p.hp < 99) bites++; p.hp = 100; p.hurtT = 0; Object.assign(p.mv, { x: 0, z: z + 6, y: -1.2, vx: 0, vz: 0, vy: 0, swim: true }); }); assert.ok(bites >= 4, `${name} at size ${size}: ${bites} bites in 20 s`);
  }
});
test('things thrown at a giant bounce off it and hurt it', () => {
  for (const isle of [0, 1, 2]) {
    const { w, p, go } = empty(isle), b = w.boss = new BossFight(w, isle), A = w.level.arena; put(w, p, A.x, A.z + A.r - 2); go(3.6, () => put(w, p, A.x, A.z + A.r - 2)); b.tick = () => {}; if (isle !== 1) Object.assign(b, { x: A.x, y: A.y, z: A.z }); b.atk = isle === 1 ? BA.up : isle ? BA.idle : BA.walk; b.aux = 1; b.yaw = 0; b.tx = b.x; b.tz = b.z - 9; const part = b.parts()[0]!, hp = b.hp;
    const y = Math.max(part.y, groundAt(w.level, part.x, part.z) + .5), c = w.spawnProp(PROP.crate, part.x, y + .3, part.z - part.r - 3); w.vel(c, 0, 1.2, 15, true); c.thrown = { by: 0, x: 0, z: 0, t: w.tick }; let past = -99, bonk = false; go(1.2, () => { past = Math.max(past, c.z - part.z); bonk ||= w.fxq.some(f => f[0] === FX.bonk); w.fxq.length = 0; });
    assert.ok(past < 0, `isle ${isle}: flew ${past.toFixed(1)} m past its middle`); assert.ok(bonk, `isle ${isle}: heard`); assert.ok(b.hp < hp, `isle ${isle}: hurt`); assert.ok(hp - b.hp < b.hpMax * .08, `isle ${isle}: took ${(hp - b.hp).toFixed(0)}`);
  }
});
test('the Container Crab goes round the containers and the wreck, not through them', () => {
  const { w, p, go } = empty(0), b = w.boss = new BossFight(w, 0), A = w.level.arena; let t = 0, inside = 0; go(90, () => { t += 1 / 60; const a = t * .35; put(w, p, A.x + Math.cos(a) * (A.r - 1), A.z + Math.sin(a) * (A.r - 1), Math.max(0, groundAt(w.level, A.x + Math.cos(a) * (A.r - 1), A.z + Math.sin(a) * (A.r - 1)))); b.hp = Math.max(b.hp, b.hpMax * .8);
    for (const s of w.level.structs) if (s.t === 'container' || s.t === 'wreck') { const c = Math.cos(s.yaw), q = Math.sin(s.yaw), dx = b.x - s.x, dz = b.z - s.z, [hx, hz] = s.t === 'container' ? [3.04, 1.25] : [6, 1.8]; if (Math.abs(c * dx - q * dz) < hx! && Math.abs(q * dx + c * dz) < hz!) { inside++; break; } } }); assert.ok(inside < 60, `${(inside / 60).toFixed(1)} s of 90 inside a container or the wreck`);
});
test('whoever puts the fish on the scale gets the sale', () => {
  const { w, p } = empty(), q = w.addPlayer(1, { name: 'Two', skin: 0, shirt: 0, tie: 0, hat: 0 }), e = w.spawnFish(sp('Minor Claim'), 0, 4, 20); w.kill(e, 0, []); e.owner = p.id; w.grab(q, e); w.drop(q); assert.equal(e.owner, q.id);
});
test('fish blown out of the sea count as caught on the crew list', () => {
  const { w, p } = empty(), z = 70; put(w, p, 0, 58); let caught = 0; w.onCatch = () => { caught++; }; const e = w.mk(EK.proj, 0, 0, -.2, z, .16); e.owner = p.id; w.fizzGo(e); assert.ok(caught > 0); assert.equal(p.stats.caught, caught);
});
test('nothing in the Fish file tells you to do what the game does not allow', () => { assert.ok(!SPECIES.some(s => /throw it/i.test(s.tip)), 'only small ones and finished ones can be thrown'); void EF; void STYLE; });

test('work done early for the next job is still there after saving and loading', () => {
  const a = rig(1, 5, { bots: false, run: { quest: 0, step: 2 } }); a.run(.2); const w = a.host.w; for (let i = 0; i < 2; i++) w.damage(w.spawnFish(sp('Minor Claim'), 0, 3, 30), 9999, 0, up, 0); const kept = cleanRun(JSON.parse(JSON.stringify(a.host.d.run)))!;
  const b = rig(1, 5, { bots: false, run: kept }); b.run(.2); const d = b.host.d as any, p = b.host.w.players[0]!; d.talk(0, p); assert.equal(d.run.quest, 1); d.talk(0, p); assert.equal(d.run.step, 2, `counted ${d.run.count} of 2`); assert.equal(cleanRun({ early: { q: 'x', n: -4 } })!.early.n, 0);
});
test('a job that names a fish always has one swimming, and the marker points at it', () => {
  for (const q of [Q('Jaw samples'), Q('Lost property'), Q('Controlled demolition'), Q('Hostile takeover')]) { const J = QUESTS[q]!, r = rig(1, 5, { bots: false, run: { quest: q, step: 1, isle: J.isle, open: 3 } }); r.run(3); const c = r.clients[0]!; let none = 0, blind = 0;
    for (let i = 0; i < 90; i++) { r.run(1); for (const e of [...r.host.w.ents]) if (e.kind === EK.fish) r.host.w.remove(e); if (!c.snaps.at(-1)!.shoals.some(s => s.sp === J.sp)) none++; const V = c.view(1)!, me = V.players[0]!, far = c.snaps.at(-1)!.shoals.filter(s => s.sp === J.sp).every(s => Math.hypot(s.x - me.x, s.z - me.z) > 9), t = (Hud.prototype as any).target.call({ lesson: { step: null } }, c, V, me); if (far && t?.t !== SPECIES[J.sp!]!.name) blind++; } assert.equal(none, 0, `${J.title}: none about for ${none} s`); assert.equal(blind, 0, `${J.title}: no marker for ${blind} s`); }
});
test('a thief that finds no money takes none and gives none back', () => {
  const r = rig(1, 5, { bots: false, run: { isle: 1, open: 3, quest: 7, coins: 0 } }); r.run(.3); const w = r.host.w, p = w.players[0]!; for (const e of [...w.ents]) w.remove(e); const e = w.spawnFish(sp('Pikepocket'), p.mv.x + 2, p.mv.y + .5, p.mv.z), seen: number[][] = [], fx = w.fx.bind(w); w.fx = (c: number, ...a: any[]) => { if (c === FX.steal) seen.push(a); (fx as any)(c, ...a); }; r.run(12, () => { p.hp = 100; return e.fish!.mode === 2; }); assert.equal(e.fish!.mode, 2, 'it bit and ran'); w.damage(e, 9999, 0, up, 0); assert.equal(r.host.d.run.coins, 0);
});
test('money a thief took comes back, and is not called a sale', () => { const { w } = empty(1), e = w.spawnFish(sp('Pikepocket'), 0, 5, 10); let back = 0; w.onSteal = n => { back -= n; return 0; }; e.fish!.loot = 40; w.fxq.length = 0; w.damage(e, 9999, 0, up, 0); assert.equal(back, 40); const f = w.fxq.find(x => x[0] === FX.sell)!; assert.equal(f[4], 40); assert.equal(f[5], 0); });
test('what people say never names a fixed key, and never promises what is not so', () => {
  const said = [...QUESTS.flatMap(q => [...q.ask, q.hint, ...q.done]), ...WEAPONS.map(w => w.how), ...SPECIES.map(s => s.tip)]; for (const t of said) assert.ok(!/\b(right |left )?click\b|\bpress \w\b|with E\b/i.test(t), t); assert.ok(!RODS.some(r => /unbreak/i.test(r.blurb))); assert.ok(!said.some(t => /pays double/.test(t)));
});
test('a throw from five steps away is a slam dunk, one from right beside the scale is not', () => { for (const [d, want] of [[2, false], [4.3, true]] as const) { const { w, p } = empty(), s = w.level.spots.find(o => o.id === 'scale')!; let got = false; w.onStyle = () => { got = true; }; void p; const e = w.spawnFish(sp('Minor Claim'), s.x, s.y + 1, s.z); w.kill(e, -1, []); e.thrown = { by: 0, x: s.x + d, z: s.z, t: w.tick }; for (let i = 0; i < 120; i++) w.step(); assert.ok(!w.ents.includes(e)); assert.equal(got, want, `${d} m`); } });

test('two people pressing Upgrade at once buy one upgrade, at the price they saw', () => {
  const r = rig(2, 5, { bots: false, run: { isle: 1, open: 2, coins: 50000, weapons: WEAPONS.map(() => true) } }); r.run(.5); for (const c of r.clients) c.say({ t: 'buy', kind: 'upgrade', id: W.harpoon, lvl: 0 }); r.run(.5); assert.equal(r.host.d.run.levels[W.harpoon], 1); r.clients[1]!.say({ t: 'buy', kind: 'upgrade', id: W.harpoon, lvl: 1 }); r.run(.5); assert.equal(r.host.d.run.levels[W.harpoon], 2);
});
test('a guest who drops out for a moment comes back with the rod and bait in their hand, not the first ones', () => {
  const own = { rod: 0, lure: 0 }, last = { room: 'ABCDE', rod: 2, lure: 1 }; assert.deepEqual(gearOnJoin(false, 'ABCDE', own, last), { rod: 2, lure: 1 }); assert.deepEqual(gearOnJoin(false, 'OTHER', own, last), own); assert.deepEqual(gearOnJoin(true, 'ABCDE', { rod: 1, lure: 0 }, last), { rod: 1, lure: 0 }); assert.deepEqual(gearOnJoin(false, 'ABCDE', own, null), own);
});
test('the price over a fish is the price the scale pays', () => {
  const r = rig(1, 5, { bots: false, run: { isle: 2, open: 3 } }); r.run(.3); const w = r.host.w, c = r.clients[0]!; for (const e of [...w.ents]) w.remove(e); for (let i = 0; i < 25; i++) { const e = w.spawnFish(sp('Great White Collar'), 0, 5, 20, .8 + i * .037); w.kill(e, -1, []); r.run(.15); const s = c.view(1)!.ents.find(o => o.id === e.id)!; assert.equal(fishPrice(s.sub, s.size, false, 1), fishPrice(e.sub, e.size, false, 1), `size ${e.size}`); w.remove(e); }
});
test('a very big hit on a giant is shown as big as it was', () => { assert.equal(tame([FX.bossHit, 1, 2, 3, 1862, 0, 1])![4], 1862); assert.ok(tame([FX.bossHit, 1, 2, 3, 1e9, 0, 1])![4]! <= 5000); });
test('a shop message with nobody behind the counter is refused', () => { const m = (o: object) => decodeHostMsg(new TextEncoder().encode(JSON.stringify({ t: 'say', lines: [], ...o }))); assert.equal(m({ npc: -1, kind: 3 }), null); assert.ok(m({ npc: 1, kind: 3 })); assert.ok(m({ npc: -1, kind: 4 })); });

test('nothing ever ends up under the ground: not from a giant treading on it, nor any other way', () => {
  const { w, go } = empty(0), b = w.boss = new BossFight(w, 0), A = w.level.arena; go(.1); b.tick = () => {}; b.atk = BA.walk; Object.assign(b, { x: A.x, y: A.y, z: A.z, yaw: 0 }); const l = b.parts().flatMap(p => [-.6, 0, .6].map(o => w.spawnProp(PROP.crate, p.x + o, groundAt(w.level, p.x + o, p.z) + .35, p.z + o))); let low = 9; go(3, () => { for (const e of l) low = Math.min(low, e.y - groundAt(w.level, e.x, e.z)); }); assert.ok(low > 0, `a crate got ${low.toFixed(2)} m from the surface`); w.boss = null;
  const g = groundAt(w.level, 0, 10), c = w.spawnProp(PROP.crate, 0, g - 2, 10), f = w.spawnFish(sp('Barrelcuda'), 3, g - 2, 10); go(1.5); for (const e of [c, f]) assert.ok(e.y > groundAt(w.level, e.x, e.z), 'lifted out');
});

test('the fish a job names can be reached from land, stays put on the map, and comes to a patient float', () => {
  for (const q of [Q('Jaw samples'), Q('Lost property'), Q('Controlled demolition'), Q('Hostile takeover')]) { const J = QUESTS[q]!, worst: number[] = []; for (let seed = 3; seed <= 6; seed++) { const r = rig(1, seed, { bots: false, run: { quest: q, step: 1, isle: J.isle, open: 3 } }); r.run(2); const w = r.host.w, L = w.level, p = w.players[0]!, land = (x: number, z: number) => { for (let d = 4; d <= 24; d += 2) for (let k = 0; k < 16; k++) if (groundAt(L, x + Math.cos(k * .3927) * d, z + Math.sin(k * .3927) * d) > .4) return d; return 99; };
      let far = 0, jumps = 0, was: { x: number; z: number } | null = null; for (let i = 0; i < 100; i++) { r.run(1); const s = w.shoals.find(o => o.sp === J.sp)!; if (i > 25 && land(s.x, s.z) > 22) far++; if (was && !w.shoals.some(o => o.sp === J.sp && Math.hypot(o.x - was!.x, o.z - was!.z) < 5)) jumps++; was = { x: s.x, z: s.z }; } assert.ok(far < 4, `${J.title}, game ${seed}: out of reach for ${far} s`); assert.equal(jumps, 0, `${J.title}, game ${seed}: the marker jumped ${jumps} times`);
      let hx = 0, hz = 0; for (let k = 0; k < 64 && !hz; k++) { const a = k * .7 + seed; for (let d = 20; d < 66; d += 1) { const x = Math.cos(a) * d, z = Math.sin(a) * d; if (groundAt(L, x, z) < -1.8 && land(x, z) < 16) { hx = x; hz = z; break; } } } let n = 0; for (; n < 40; n++) { Object.assign(p.fishing, { st: FS.wait, x: hx, y: 0, z: hz, t: 0, wait: 5, dist0: Math.hypot(hx - p.mv.x, hz - p.mv.z) + 60, shoal: null }); let got = -1; for (let i = 0; i < 60 * 40 && got < 0; i++) { p.hp = 100; p.fishing.dist0 = 200; r.run(1 / 60); if (p.fishing.st === FS.bite) got = p.fishing.sp; } if (p.fishing.shoal) w.takeShoal(p.fishing.shoal); p.fishing.shoal = null; p.fishing.st = FS.none; if (got === J.sp) break; r.run(8); } worst.push(n + 1); }
    assert.ok(Math.max(...worst) <= 6, `${J.title}: it took ${worst.join(', ')} bites`); }
});
test('Rita comes for you wherever you stand, and does not wear herself out on the wreck', () => {
  for (const [name, x, z] of [['at the bell', -12.2, 10.4], ['nine metres off', 0, 6], ['behind the wreck', 13, -11]] as const) for (const seed of [3, 4, 5]) { const { w, p } = bare(0, seed), A = w.level.arena, b: any = w.boss = new BossFight(w, 0); let first = -1, tired = 0, n = 0; const X = b.x, Z = b.z; for (let i = 0; i < 60 * 60 && w.boss; i++) { Object.assign(p.mv, { x: A.x + x, z: A.z + z, y: groundAt(w.level, A.x + x, A.z + z), vx: 0, vy: 0, vz: 0, ground: true }); p.hp = 100; p.downT = 0; w.step(); if (first < 0 && Math.hypot(b.x - X, b.z - Z) > 2) first = i / 60; if (b.atk !== BA.intro) { n++; if (b.atk === BA.tired) tired++; } }
    assert.ok(first >= 0 && first < 25, `player ${name}, seed ${seed}: she ${first < 0 ? 'never leaves the spot where she came up' : `takes ${first.toFixed(0)} s to leave`}`); assert.ok(tired / n < .48, `player ${name}, seed ${seed}: worn out ${(tired / n * 100).toFixed(0)}% of the time`); }
});
test('Rita comes up in the open, not inside the wreck', () => { const { w } = bare(0, 3), b: any = new BossFight(w, 0); for (const o of [2.6, 1.3, 0, -1.3, -2.6, -3.6]) { const f = b.fwd, h = keepOut(w.level, b.x + f.x * o, b.y, b.z + f.z * o, 1.6); assert.ok(Math.hypot(h.x, h.z) < .05, `${o} m along her shell is inside something`); } });
test('a job that names a fish leaves the rest of the sea alone', () => { for (const [isle, want] of [[0, 'Clampdown'], [1, 'Pikepocket'], [2, 'Great White Collar']] as const) for (const seed of [7]) { const { w } = bare(isle, seed), k = sp(want); w.want = k; let most = 0, gone = 0; for (let i = 0; i < 60 * 60 * 9; i++) { w.step(); if (i % 60 === 0 && i > 300) { const n = w.shoals.filter(s => s.sp === k).length; most = Math.max(most, n); if (!n) gone++; } } assert.ok(most <= 6, `${want}, seed ${seed}: ${most} of ${w.shoals.length} shoals`); assert.equal(gone, 0, 'always some about'); } });
test('friends hear about every fish you land, job or not', () => { const G = rig(2, 5, { bots: false, run: { quest: 0, step: 2 } as any }); G.run(1); const w = G.host.w, p = w.players[1]!; const was = G.clients[1]!.meta!.players.find(q => q.id === p.id)!.caught; p.stats.caught++; w.onCatch(sp('Clampdown'), false, p.id, 1); G.run(1); assert.equal(G.clients[1]!.meta!.players.find(q => q.id === p.id)!.caught, was + 1, 'the lesson of a guest counts on this'); });
