// A player's side of the connection: prediction for yourself, smooth interpolation for everything else.
import { BT, DT, EF, FX, GAME_VERSION, PF, PROTOCOL, STYLES, TICK } from '../shared/content.ts';
import { unmask, worth } from '../shared/tricks.ts';
import { clamp, lerp, lerpAngle, type Q4 } from '../shared/math.ts';
import { buildLevel, type Level } from '../shared/terrain.ts';
import { newMove, stepMove, type Input, type MoveState } from '../shared/move.ts';
import { decodeHostMsg, decodeSnapshot, encodeInputs, encodeMsg, MSG, quantizeInput, type BossSnap, type ClientMsg, type ESnap, type HostMsg, type Look, type Meta, type PSnap, type RejectReason, type Snapshot } from './protocol.ts';
import type { Link } from './transport.ts';
import { bossSolid } from '../sim/bosses.ts';

export type EndReason = RejectReason | 'closed' | 'lost';
export interface View { players: PSnap[]; ents: ESnap[]; boss: BossSnap | null; tick: number }
const nlerp = (a: Q4, b: Q4, t: number): Q4 => { const s = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w < 0 ? -1 : 1, x = lerp(a.x, b.x * s, t), y = lerp(a.y, b.y * s, t), z = lerp(a.z, b.z * s, t), w = lerp(a.w, b.w * s, t), l = Math.hypot(x, y, z, w) || 1; return { x: x / l, y: y / l, z: z / l, w: w / l }; };

export class GameClient {
  link: Link; local: boolean; id = -1; meta: Meta | null = null; level: Level | null = null; levelKey = ''; snaps: Snapshot[] = []; me: MoveState = newMove(0, 0, 0); pending: Input[] = []; seq = 0; ended: EndReason | null = null; hostVersion = '';
  err = { x: 0, y: 0, z: 0 }; clock = 0; offset: number | null = null; delay: number; rtt = 0; lastHeard = 0; now = 0; own: Snapshot['own'] = null; pings = new Map<number, number>(); pingN = 0; prevMe = { x: 0, y: 0, z: 0 }; late = 0; /** What the bonuses multiply the price of each finished fish by. */ mult = new Map<number, number>();
  onFx: (l: number[][]) => void = () => {}; onMeta: (m: Meta, first: boolean) => void = () => {}; onEnd: (r: EndReason, ver: string) => void = () => {}; onCatch: (sp: number, g: boolean, by: number, size: number) => void = () => {}; onSay: (npc: number, lines: string[], kind: number) => void = () => {}; onWin: () => void = () => {}; onTrick: (by: number, n: number) => void = () => {}; onWelcome: () => void = () => {};
  constructor(link: Link, look: Look, token: string, o: { local?: boolean; proto?: number; version?: string } = {}) {
    this.link = link; this.local = !!o.local; this.delay = this.local ? 1.2 : 6.5; // ticks behind the host
    link.onData = b => this.data(b); link.onClose = () => this.end('lost'); this.say({ t: 'hello', proto: o.proto ?? PROTOCOL, ver: o.version ?? GAME_VERSION, token, look });
  }
  say(m: ClientMsg) { if (!this.ended) this.link.send(encodeMsg(m), true); }
  private end(r: EndReason, ver = '') { if (this.ended) return; this.ended = r; this.hostVersion = ver; this.onEnd(r, ver); }
  leave() { this.ended ??= 'closed'; this.link.close(); }

  private data(b: Uint8Array) {
    if (this.ended) return; this.lastHeard = this.now;
    if (b[0] === MSG.snap) { const s = decodeSnapshot(b); if (s) this.snapshot(s); return; } const m = decodeHostMsg(b); if (m) this.message(m);
  }
  private message(m: HostMsg) {
    switch (m.t) {
      case 'welcome': this.id = m.id; this.onWelcome(); break; case 'reject': this.end(m.reason, m.ver); break; case 'bye': this.end(m.reason); break; case 'fx': for (const f of m.l) this.price(f); this.onFx(m.l); break; case 'catch': this.onCatch(m.sp, m.g, m.by, m.size); break; case 'say': this.onSay(m.npc, m.lines, m.kind); break; case 'win': this.onWin(); break; case 'trick': this.onTrick(m.by, m.n); break;
      case 'pong': { const t = this.pings.get(m.n); if (t !== undefined) { this.rtt = this.rtt ? lerp(this.rtt, this.now - t, .2) : this.now - t; this.pings.delete(m.n); } break; }
      case 'meta': { const first = !this.meta; this.meta = m; const key = 'i' + m.isle; if (key !== this.levelKey) { this.levelKey = key; this.level = buildLevel(m.isle); this.pending = []; this.mult.clear(); } this.onMeta(m, first); break; }
    }
  }
  private price(f: number[]) {
    const M = this.mult, id = f[6]!; if (f[0] === FX.tricks) M.set(id, worth(unmask(f[4]!))); else if (f[0] === FX.tag) M.set(id, clamp(f[4]!, 0, 1e4)); else if (f[0] === FX.style && id > 0 && STYLES[f[4]!]) M.set(id, (M.get(id) ?? 1) * STYLES[f[4]!]!.mul); else return; while (M.size > 60) M.delete(M.keys().next().value!);
  }
  private snapshot(s: Snapshot) {
    const last = this.snaps[this.snaps.length - 1]; if (last && s.tick <= last.tick) return; // late or duplicated
    this.snaps.push(s); if (this.snaps.length > 40) this.snaps.shift();
    const o = s.tick - this.clock; if (this.offset === null || Math.abs(o - this.offset) > 30) this.offset = o; else this.offset += (o - this.offset) * (this.local ? .5 : .08);
    if (s.own) this.reconcile(s);
  }
  private reconcile(s: Snapshot) {
    const own = s.own!; this.own = own; if (!this.level) return; this.pending = this.pending.filter(i => i.seq > own.ack); const bx = this.me.x + this.err.x, by = this.me.y + this.err.y, bz = this.me.z + this.err.z, me = { ...own.mv }, fallen = this.mine(s)?.flags! & PF.fallen;
    for (const i of this.pending) { stepMove(me, fallen ? { ...i, buttons: 0, mx: 0, mz: 0 } : i, this.level); if (s.boss) bossSolid(s.boss, me); } this.me = me;
    this.err = { x: bx - me.x, y: by - me.y, z: bz - me.z }; if (Math.hypot(this.err.x, this.err.y, this.err.z) > 3) this.err = { x: 0, y: 0, z: 0 };
  }
  mine(s = this.snaps[this.snaps.length - 1]): PSnap | undefined { return s?.players.find(p => p.id === this.id); }

  /** One fixed input tick. */
  input(i: Omit<Input, 'seq' | 'vt'>) {
    if (this.id < 0 || this.ended) return; const q = quantizeInput({ ...i, seq: ++this.seq, vt: Math.max(0, Math.round(this.hostTick - this.delay)) }); this.pending.push(q); if (this.pending.length > 180) this.pending.shift(); this.prevMe = { x: this.me.x, y: this.me.y, z: this.me.z };
    if (this.level) stepMove(this.me, this.mine()?.flags! & PF.fallen ? { ...q, buttons: 0, mx: 0, mz: 0 } : q, this.level); const B = this.snaps[this.snaps.length - 1]?.boss; if (B) bossSolid(B, this.me); for (const k of ['x', 'y', 'z'] as const) this.err[k] *= .86;
    if (this.local || this.seq % 2 === 0) this.link.send(encodeInputs(this.pending.length > 8 ? this.pending.slice(-8) : this.pending), false);
    if (this.seq % TICK === 0 && !this.local) { this.pings.set(++this.pingN, this.now); if (this.pings.size > 10) this.pings.clear(); this.say({ t: 'ping', n: this.pingN }); }
  }
  /** Real time passes. Detects a host that has gone silent. */
  update(dt: number, nowMs: number) { this.now = nowMs; this.clock += dt * TICK; if (!this.lastHeard) this.lastHeard = nowMs; if (!this.local && !this.ended && nowMs - this.lastHeard > 9000) { this.link.close(); this.end('lost'); } }
  get hostTick() { return this.clock + (this.offset ?? 0); }
  get quiet() { return this.now - this.lastHeard; }

  /** Everything to draw at this instant. `alpha` is the fraction of an input tick already elapsed. */
  view(alpha: number): View | null {
    const n = this.snaps.length; if (!n) return null; const t = this.hostTick - this.delay; let b = this.snaps[n - 1]!, a = b;
    for (let i = n - 1; i > 0; i--) if (this.snaps[i - 1]!.tick <= t) { a = this.snaps[i - 1]!; b = this.snaps[i]!; break; } else { a = b = this.snaps[i - 1]!; }
    const k = b.tick > a.tick ? clamp((t - a.tick) / (b.tick - a.tick), 0, 1.25) : 1; // a touch of extrapolation hides one lost packet
    const pa = new Map(a.players.map(p => [p.id, p])), ea = new Map(a.ents.map(e => [e.id, e])); const jump = (p: { x: number; y: number; z: number }, q: { x: number; y: number; z: number }) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) > 6;
    const mix = <T extends { x: number; y: number; z: number }>(p: T, q: T): T => ({ ...q, x: lerp(p.x, q.x, k), y: lerp(p.y, q.y, k), z: lerp(p.z, q.z, k) });
    let dx = 0, dy = 0, dz = 0, held = 0;
    const players = b.players.map(q => { const p = pa.get(q.id); let r = !p || jump(p, q) ? q : { ...mix(p, q), yaw: lerpAngle(p.yaw, q.yaw, k), pitch: lerp(p.pitch, q.pitch, k), charge: lerp(p.charge, q.charge, k), tension: lerp(p.tension, q.tension, k), prog: lerp(p.prog, q.prog, k), hx: p.fs === q.fs ? lerp(p.hx, q.hx, k) : q.hx, hy: p.fs === q.fs ? lerp(p.hy, q.hy, k) : q.hy, hz: p.fs === q.fs ? lerp(p.hz, q.hz, k) : q.hz };
      if (q.id === this.id) { const m = this.me, x = lerp(this.prevMe.x, m.x, alpha) + this.err.x, y = lerp(this.prevMe.y, m.y, alpha) + this.err.y, z = lerp(this.prevMe.z, m.z, alpha) + this.err.z; dx = x - r.x; dy = y - r.y; dz = z - r.z; held = q.held; r = { ...r, x, y, z }; } return r; });
    const ents = b.ents.map(q => { const p = ea.get(q.id); let r = !p || p.kind !== q.kind || jump(p, q) ? q : { ...mix(p, q), q: nlerp(p.q, q.q, k), bx: lerp(p.bx, q.bx, k), by: lerp(p.by, q.by, k) }; if (held && q.id === held && q.flags & EF.held) r = { ...r, x: r.x + dx, y: r.y + dy, z: r.z + dz }; return r; }); // what you carry moves with you, not with the network
    const ba = a.boss, bb = b.boss, boss = bb ? ba && ba.kind === bb.kind ? { ...bb, x: lerp(ba.x, bb.x, k), y: lerp(ba.y, bb.y, k), z: lerp(ba.z, bb.z, k), t: ba.atk === bb.atk ? lerp(ba.t, bb.t, k) : bb.t, yaw: lerpAngle(ba.yaw, bb.yaw, k), tx: lerp(ba.tx, bb.tx, k), tz: lerp(ba.tz, bb.tz, k), aux: lerp(ba.aux, bb.aux, k), hp: lerp(ba.hp, bb.hp, k) } : bb : null;
    return { players, ents, boss, tick: Math.max(0, t) };
  }
}
export { BT, DT };
