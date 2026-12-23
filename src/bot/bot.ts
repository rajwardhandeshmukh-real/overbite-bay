// A player made of if-statements. It sees only what a client sees and acts only through
// ordinary inputs, so it proves the game can be finished by hand. Used by tests.
import { BA, BOSS, BT, CLOUD_Y, EF, EK, FS, PF, RODS, SPECIES, TOOL, UP } from '../shared/content.ts';
import { clamp, distXZ, Rng, wrapAngle, yawTo } from '../shared/math.ts';
import { BOLTS, POT, type Level } from '../shared/level.ts';
import { EYE, floorAt, STEP, type Input } from '../shared/move.ts';
import type { GameClient } from '../net/client.ts';
import type { ESnap } from '../net/protocol.ts';

const N = 96, CELL = .5, OFF = N * CELL / 2;
class Nav {
  h = new Float32Array(N * N); key: Level; dist = new Int32Array(N * N);
  constructor(L: Level) { this.key = L; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i * CELL - OFF, z = j * CELL - OFF + 4; let f = floorAt(L, x, z, .15, 3); if (f > 0.5 && f < 3 && floorAt(L, x, z, .34, 3) > f + .3) f = 99; const wide = floorAt(L, x, z, .42, 3); this.h[j * N + i] = f === -Infinity ? -99 : wide > f + STEP ? 99 : f; } }
  cell(x: number, z: number) { return clamp(Math.round((z - 4 + OFF) / CELL), 0, N - 1) * N + clamp(Math.round((x + OFF) / CELL), 0, N - 1); }
  ok(c: number) { return this.h[c]! > -50 && this.h[c]! < 50; }
  near(c: number): number { if (this.ok(c)) return c; const cx = c % N, cy = (c / N) | 0; for (let r = 1; r < 12; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = cx + dx, y = cy + dy; if (Math.max(Math.abs(dx), Math.abs(dy)) === r && x >= 0 && y >= 0 && x < N && y < N && this.ok(y * N + x)) return y * N + x; } return c; }
  /** Direction to walk from a to b, or null when there is no way. */
  next(ax: number, az: number, bx: number, bz: number): { x: number; z: number } | null {
    const s = this.near(this.cell(ax, az)), g = this.near(this.cell(bx, bz)); if (s === g) return { x: bx, z: bz }; const d = this.dist; d.fill(-1); d[g] = 0; const q = [g]; let qi = 0;
    while (qi < q.length) { const c = q[qi++]!; if (c === s) break; const cx = c % N, cy = (c / N) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) { const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= N || y >= N) continue; const n = y * N + x; if (d[n] !== -1 || !this.ok(n) || this.h[c]! - this.h[n]! > STEP) continue; if (dx && dy && (!this.ok(cy * N + x) || !this.ok(y * N + cx))) continue; d[n] = d[c]! + 1; q.push(n); } }
    if (d[s] === -1) return null; let c = s; for (let i = 0; i < 3 && c !== g; i++) { const cx = c % N, cy = (c / N) | 0; let best = c; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= N || y >= N) continue; const n = y * N + x; if (dx && dy && (!this.ok(cy * N + x) || !this.ok(y * N + cx))) continue; if (d[n]! >= 0 && d[n]! < d[best]!) best = n; } c = best; }
    return { x: (c % N) * CELL - OFF, z: ((c / N) | 0) * CELL - OFF + 4 };
  }
}
const FISH_SPOTS: Record<number, { x: number; z: number }[]> = { 0: [{ x: 0, z: 17 }, { x: -14, z: 10 }, { x: 14, z: 13 }], 1: [{ x: 0, z: 12.6 }, { x: -15, z: 7 }, { x: 16, z: 6.6 }], 2: [{ x: 0, z: 13.6 }, { x: -13, z: 8.2 }, { x: 14.5, z: 9.6 }] };

export class Bot {
  c: GameClient; rng: Rng; nav: Nav | null = null; t = 0; way: { x: number; z: number } | null = null; wayT = 0; stuck = 0; lx = 0; lz = 0; jumpT = 0; hold = 0; want = 0; press = 0; spot = { x: 0, z: 17 }; spotT = 0; style: boolean; shopped = -1; note = ''; dodge = 0;
  constructor(c: GameClient, seed: number, o: { style?: boolean } = {}) { this.c = c; this.rng = new Rng(seed); this.style = o.style ?? false; }
  think(): Omit<Input, 'seq'> {
    const c = this.c, i = { buttons: 0, mx: 0, mz: 0, yaw: Math.PI, pitch: 0, slot: 0 }; this.t++; const L = c.level, M = c.meta, s = c.snaps[c.snaps.length - 1], me = c.me, P = c.mine(); if (!L || !M || !s || !P) return i;
    if (this.nav?.key !== L) { this.nav = new Nav(L); this.way = null; } this.press = Math.max(0, this.press - 1); const slotOf = (t: number) => (M.players.find(p => p.id === c.id)?.tools.indexOf(t) ?? 0) + 1;
    const look = (x: number, y: number, z: number) => { i.yaw = yawTo(x - me.x, z - me.z); i.pitch = Math.atan2(y - me.y - EYE, Math.hypot(x - me.x, z - me.z)); };
    const walk = (x: number, z: number) => { if (--this.wayT <= 0 || !this.way) { this.way = this.nav!.next(me.x, me.z, x, z); this.wayT = 10; } const w = this.way ?? { x, z }, a = yawTo(w.x - me.x, w.z - me.z), r = wrapAngle(a - i.yaw), d = Math.hypot(w.x - me.x, w.z - me.z), k = Math.min(1, d * 2.5 + .1); i.mx = -Math.sin(r) * k; i.mz = -Math.cos(r) * k; if (i.mz < -.7 && Math.hypot(x - me.x, z - me.z) > 5) i.buttons |= BT.sprint; if (this.t % 30 === 0) { this.stuck = Math.hypot(me.x - this.lx, me.z - this.lz) < .25 ? this.stuck + 1 : 0; this.lx = me.x; this.lz = me.z; if (this.stuck > 1) { this.jumpT = 12; this.way = null; } } if (this.jumpT-- > 0) i.buttons |= BT.jump; };
    const tap = (b: number, every = 14) => { if (this.t % every < every / 2) i.buttons |= b; };
    if (M.phase === 'results') { this.shop(); if (this.t % 60 === 0 && !M.players.find(p => p.id === c.id)?.ready) c.say({ t: 'ready', on: true }); return i; }
    if (P.flags & PF.fallen) return i; const fish = s.ents.filter(e => e.kind === EK.fish), held = P.held ? s.ents.find(e => e.id === P.held) : undefined;
    if (M.phase === 'giant' && s.boss) return this.giant(i, look, walk, tap, slotOf);
    const wanted = new Set(M.orders.map(o => o.sp)), tut = M.phase === 'tutorial'; const danger = s.ents.find(e => e.kind === EK.marker && e.sub === 0 && distXZ(e, me) < e.aux2 * 10 + .6);
    if (danger && !P.fs) { const dx = me.x - danger.x || .1, dz = me.z - danger.z; look(me.x + dx, me.y + 1, me.z + dz); i.mz = -1; i.buttons |= BT.sprint; this.note = 'dodge'; return i; }
    if (held) {
      this.note = 'carry'; const d = distXZ(me, POT), big = held.kind === EK.fish && SPECIES[held.sub]!.big;
      if (held.kind !== EK.fish) { look(me.x, me.y, me.z + 3); tap(BT.grab); return i; } i.slot = 1;
      if (this.style && !big && d > 7.2 && d < 9.5 && me.z > -5 && Math.abs(me.x) < 5) { // throw from range, aiming for the pot
        look(POT.x, 0, POT.z); const dist = d - 1, sp = 6 + 12.5 * .62; let best = 0, be = 1e9; for (let a = -.1; a < 1; a += .02) { const vy = Math.sin(a + .12) * sp + 1.2, vx = Math.cos(a + .12) * sp, h = EYE - .3 - 1.3, T = (vy + Math.sqrt(Math.max(0, vy * vy + 32 * h))) / 16, e = Math.abs(vx * T - dist); if (e < be) { be = e; best = a; } } i.pitch = best; this.hold++; if (this.hold < 32) i.buttons |= BT.use; else if (this.hold > 40) this.hold = 0; return i; }
      this.hold = 0; look(POT.x, .9, POT.z); if (d > 2.5) walk(POT.x, POT.z + 2.2); else tap(BT.grab); return i;
    }
    if (P.fs >= FS.fly) return this.reel(i, look, P.fs, P.tension, P.hx, P.hy, P.hz);
    const mine = (e: ESnap) => !(e.flags & EF.held) && e.y > -5 && e.y < 4.5; const others = s.players.filter(p => p.id !== c.id && !(p.flags & PF.offline)); const closest = (e: ESnap) => !others.some(o => distXZ(o, e) + .5 < distXZ(me, e) && !o.held);
    const stunned = fish.filter(e => e.flags & EF.stunned && mine(e)), small = stunned.filter(e => !SPECIES[e.sub]!.big && closest(e)).sort((a, b) => distXZ(a, me) - distXZ(b, me))[0], bigOne = stunned.find(e => SPECIES[e.sub]!.big && e.y < 1.4);
    if (small) { this.note = 'fetch'; i.slot = slotOf(TOOL.pan); look(small.x, small.y, small.z); if (distXZ(small, me) > 1.5) walk(small.x, small.z); else tap(BT.grab); return i; }
    if (bigOne && !fish.some(e => e.flags & EF.held && e.id === bigOne.id) && (c.id === s.players[0]!.id)) { this.note = 'winch'; const w = L.spots.find(p => p.id === 'winch')!; look(w.x, w.y, w.z); if (distXZ(me, w) > 1.7) walk(w.x - .8, w.z + 1); else if (this.t % 240 === 0) i.buttons |= BT.grab; return i; }
    const awake = fish.filter(e => !(e.flags & EF.stunned) && mine(e) && this.reachable(e)).sort((a, b) => distXZ(a, me) - distXZ(b, me))[0]; const pan = slotOf(TOOL.pan), plunger = slotOf(TOOL.plunger);
    if (awake) {
      this.note = 'fight ' + awake.sub; const d = Math.hypot(awake.x - me.x, awake.y - me.y - EYE, awake.z - me.z); look(awake.x, awake.y, awake.z);
      const tieIt = plunger > 0 && !(awake.flags & EF.tied) && ([1, 2, 4, 5, 6, 7, 9, 10, 11].includes(awake.sub)) && d < 14; const keepOff = awake.sub === 4 && !(awake.flags & EF.mini) && plunger > 0;
      if ((tieIt || keepOff) && d > 1.6 || keepOff) { i.slot = plunger; if (d > 9) walk(awake.x, awake.z); tap(BT.use, 8); return i; }
      i.slot = pan; if (awake.sub === 9 && awake.aux2 > .1 && d < 4) { i.mz = 1; return i; } if (d > 2) walk(awake.x, awake.z); if (d < 2.6) tap(BT.use, 10); return i;
    }
    if (M.offer && M.phase === 'shift' && M.offer.kind !== 2 && M.coins > M.offer.stake * 2 && c.id === 0 && this.style) { const m = L.spots.find(p => p.id === 'mystery')!; look(m.x, m.y, m.z); if (distXZ(me, m) > 1.8) walk(m.x + .6, m.z + 1.2); else tap(BT.grab); return i; }
    return this.cast(i, look, walk, wanted, tut);
  }
  private reachable(e: ESnap) { const n = this.nav!; return n.ok(n.near(n.cell(e.x, e.z))) && floorAt(n.key, e.x, e.z, .3, 5) > -Infinity; }
  private cast(i: Omit<Input, 'seq'>, look: (x: number, y: number, z: number) => void, walk: (x: number, z: number) => void, wanted: Set<number>, tut: boolean) {
    const c = this.c, s = c.snaps[c.snaps.length - 1]!, me = c.me, region = c.meta!.region; this.note = 'cast'; i.slot = 0; const spots = FISH_SPOTS[region]!; if (--this.spotT <= 0) { let bs = -1e9; const sh = s.shoals; for (const p of spots) { let v = -distXZ(p, me) * .15 - s.players.filter(o => o.id !== c.id && distXZ(o, p) < 4).length * 4; for (const h of sh) { const d = distXZ(h, p); if (d > 4 && d < 22) v += (wanted.has(h.sp) ? 4 : .4); } if (v > bs) { bs = v; this.spot = p; } } this.spotT = 400; }
    if (tut) this.spot = { x: 0, z: 17 }; const off = (c.id - 1.5) * .7; const sx = this.spot.x + (spots[0] === this.spot ? off : 0), sz = this.spot.z; if (Math.hypot(me.x - sx, me.z - sz) > 1.1 && this.hold === 0) { look(sx, me.y + 1, sz); walk(sx, sz); return i; }
    let best: { x: number; z: number } | null = null, bs = -1e9; for (const h of s.shoals) { const d = distXZ(h, me); if (d < 5 || d > 21 * Math.sqrt(RODS[c.meta!.players.find(p => p.id === c.id)?.rod ?? 0]!.cast)) continue; const v = (wanted.has(h.sp) ? 30 : 0) - d * .3 - (SPECIES[h.sp]!.big && !wanted.has(h.sp) ? 20 : 0); if (v > bs) { bs = v; best = h; } } const tg = best ?? { x: me.x + (region ? 0 : 0), z: me.z + 14 };
    if (this.hold === 0) { const d = distXZ(tg, me), rod = RODS[c.meta!.players.find(p => p.id === c.id)?.rod ?? 0]!; const drop = me.y + EYE + .3 - CLOUD_Y, a = .16; let q = 0, be = 1e9; for (let k = 0; k <= 1; k += .03) { const v = (7 + 17 * k) * Math.sqrt(rod.cast), vx = Math.cos(a) * v, vy = Math.sin(a) * v + 2.4, T = (vy + Math.sqrt(vy * vy + 30 * drop)) / 15, e = Math.abs(vx * T + .8 - d); if (e < be) { be = e; q = k; } } this.want = Math.max(4, Math.round(q * .95 * 60)); this.lastAim = yawTo(tg.x - me.x, tg.z - me.z); }
    i.yaw = this.lastAim; i.pitch = 0; this.hold++; if (this.hold > 2 && this.hold <= this.want + 2) i.buttons |= BT.use; if (this.hold > this.want + 20) this.hold = 0; return i;
  }
  lastAim = Math.PI; reelOn = true;
  private reel(i: Omit<Input, 'seq'>, look: (x: number, y: number, z: number) => void, fs: number, tension: number, hx: number, hy: number, hz: number) { this.note = 'reel ' + fs; this.hold = 0; i.slot = 0; look(hx, hy, hz); i.pitch = Math.max(-.6, i.pitch); if (fs === FS.bite) { if (this.t % 16 < 8) i.buttons |= BT.use; } else if (fs === FS.fight) { if (tension > .72) this.reelOn = false; if (tension < .42) this.reelOn = true; if (this.reelOn) i.buttons |= BT.use; } return i; }
  private shop() {
    const M = this.c.meta!; if (this.shopped === M.shift || this.c.id !== 0) return; this.shopped = M.shift; const due = M.rentIn, spare = M.coins - (due === 1 ? M.rent * .8 : due === 2 ? M.rent * .45 : 0); let left = spare;
    for (const u of [UP.stools, UP.burner, UP.winch, UP.bumpers, UP.neon]) { const price = [180, 140, 160, 200, 260, 150][u]!; if (!M.ups[u] && left > price + 60) { this.c.say({ t: 'buy', kind: 'up', id: u }); left -= price; } } this.c.say({ t: 'vote', region: M.shift % 3 });
  }
  private giant(i: Omit<Input, 'seq'>, look: (x: number, y: number, z: number) => void, walk: (x: number, z: number) => void, tap: (b: number, e?: number) => void, slotOf: (t: number) => number) {
    const c = this.c, s = c.snaps[c.snaps.length - 1]!, b = s.boss!, me = c.me, P = c.mine()!; i.slot = slotOf(TOOL.pan); this.note = 'giant ' + b.atk; if (P.held) { look(0, 2, 10); tap(BT.grab); return i; }
    if (P.fs >= FS.fly) return this.reel(i, look, P.fs, P.tension, P.hx, P.hy, P.hz);
    const ring = s.ents.find(e => e.kind === EK.ring && Math.abs(distXZ(e, me) - e.aux2 * 20) < 1.5); if (ring) i.buttons |= BT.jump; const m = s.ents.find(e => e.kind === EK.marker && distXZ(e, me) < e.aux2 * 10 + .5);
    if (m) { let dx = me.x - m.x, dz = me.z - m.z; if (b.kind === BOSS.cruller && b.atk === BA.diveTell) { dx = 0; dz = me.z >= b.tz ? 1 : -1; if (me.z + dz * 2.5 > 7.4) dz = -1; if (me.z + dz * 2.5 < -4.4) dz = 1; } const l = Math.hypot(dx, dz) || 1; look(me.x + dx / l * 3, me.y + EYE, me.z + dz / l * 3); i.mz = -1; i.buttons |= BT.sprint; if (Math.abs(me.x) > 9 || me.z > 7.2) { look(0, me.y + EYE, 1); } return i; }
    const dump = s.ents.find(e => e.kind === EK.dumpling && Math.hypot(e.x - me.x, e.y - me.y - 1, e.z - me.z) < 3.4); if (dump) { look(b.x, b.y + 1, b.z); tap(BT.use, 6); return i; }
    if (b.kind === BOSS.barge && b.atk === BA.claw) { const q = BOLTS.reduce((p, o) => distXZ(o, { x: b.tx, z: b.tz }) < distXZ(p, { x: b.tx, z: b.tz }) ? o : p); look(q.x, .8, q.z); if (distXZ(me, q) > 1.9) walk(q.x * .85, q.z * .85); else tap(BT.use, 8); return i; }
    if (b.kind === BOSS.barge && b.atk === BA.low) { i.slot = 0; const hx = c.id * 1.6 - 1.6; if (Math.hypot(me.x - hx, me.z - 6.6) > 1) { look(hx, me.y + 1, 6.6); walk(hx, 6.6); return i; } look(b.x, b.y, b.z); i.pitch = .1; this.hold++; if (this.hold > 2 && this.hold < 14) i.buttons |= BT.use; if (this.hold > 40) this.hold = 0; return i; } this.hold = 0;
    if (b.atk === BA.stagger) { const d = Math.hypot(b.x - me.x, b.z - me.z); look(b.x, b.y + .4, b.z); if (d > 3) walk(clamp(b.x, -9, 9), clamp(b.z - 2, -4, 6.9)); tap(BT.use, 8); return i; }
    if (b.atk === BA.inhale || b.atk === BA.inhaleTell) { const pr = s.ents.filter(e => e.kind === EK.prop && e.y < 2).sort((p, q) => distXZ(p, me) - distXZ(q, me))[0]; if (pr && distXZ(pr, me) < 6) { look(b.x, 1, b.z); const beh = { x: pr.x, z: pr.z - 1.2 }; if (distXZ(me, beh) > .8) walk(beh.x, beh.z); else tap(BT.use, 8); return i; } look(b.x, me.y + 1, b.z); i.mz = me.z > 0 ? 1 : 0; return i; }
    look(b.x, b.y + .5, b.z); i.slot = slotOf(TOOL.plunger); tap(BT.use, 10); if (distXZ(me, { x: 0, z: 1.5 }) > 2.5) walk(0, 1.5); return i;
  }
}
