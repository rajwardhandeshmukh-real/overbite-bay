// Owns the world and everyone connected to it. The host's own player joins through
// an in-memory link, so solo play and online play run exactly the same code.
import { EF, EK, FX, GAME_VERSION, PROTOCOL, TICK, W, WEAPONS } from '../shared/content.ts';
import { World, type Player } from '../sim/world.ts';
import { Director } from '../sim/director.ts';
import type { RunSave } from '../shared/save.ts';
import { decodeClientMsg, decodeInputs, encodeMsg, encodeSnapshot, MSG, type ClientMsg, type HostMsg, type Look, type RejectReason, type Snapshot } from './protocol.ts';
import type { Link } from './transport.ts';

interface Conn { link: Link; player: Player | null; token: string; local: boolean; bad: number; msgs: number; bytes: number; since: number; heard: number }
export interface HostOptions { run: RunSave | null; seed: number; proto?: number; version?: string }
export const SNAP_EVERY = TICK / 20;

export class GameHost {
  w: World; d: Director; conns: Conn[] = []; tokens = new Map<string, number>(); banned = new Set<string>(); locked = false; acc = 0; last = 0; closed = false; metaAt = 0; opts: HostOptions; clock = 0;
  onRoster: () => void = () => {};
  constructor(opts: HostOptions) { this.opts = opts; this.w = new World(opts.seed); this.d = new Director(this.w, opts.run, opts.seed); this.d.onCatch = (sp, g, by, size) => this.all({ t: 'catch', sp, g, by, size }); this.d.onSay = (p, npc, lines, kind) => { const c = this.conns.find(o => o.player === p); if (c) this.send(c, { t: 'say', npc, lines, kind }); }; this.d.onWin = () => this.all({ t: 'win' }); this.d.onTrick = (by, n) => this.all({ t: 'trick', by, n }); }

  addLink(link: Link, local = false): void {
    if (this.closed || this.conns.length >= 12) { link.close(); return; }
    const c: Conn = { link, player: null, token: '', local, bad: 0, msgs: 0, bytes: 0, since: this.clock, heard: this.clock }; this.conns.push(c);
    link.onData = b => this.data(c, b); link.onClose = () => this.gone(c);
  }
  private send(c: Conn, m: HostMsg) { c.link.send(encodeMsg(m), true); }
  private all(m: HostMsg) { const b = encodeMsg(m); for (const c of this.conns) if (c.player) c.link.send(b, true); }
  private reject(c: Conn, reason: RejectReason) { this.send(c, { t: 'reject', reason, ver: this.opts.version ?? GAME_VERSION }); const l = c.link; this.conns = this.conns.filter(o => o !== c); setTimeout(() => l.close(), 600); }

  private data(c: Conn, b: Uint8Array) {
    if (!this.conns.includes(c)) return; c.heard = this.clock;
    if (!c.local) { // a flood is a fault, whoever sends it
      c.msgs++; c.bytes += b.length; if (c.msgs > 400 || c.bytes > 200_000) return this.drop(c);
    }
    if (b[0] === MSG.input) { const l = decodeInputs(b); if (!l) return this.strike(c); const p = c.player; if (p) for (const i of l) { const newest = p.queue.length ? p.queue[p.queue.length - 1]!.seq : p.lastSeq; if (i.seq > newest && i.seq < newest + 6000 && p.queue.length < 40) p.queue.push(i); } return; }
    const m = decodeClientMsg(b); if (!m) return this.strike(c); if (!c.player) { if (m.t === 'hello') this.hello(c, m); return; } this.message(c, c.player, m);
  }
  private strike(c: Conn) { if (++c.bad >= 20) this.drop(c); }
  private drop(c: Conn) { c.link.close(); this.gone(c); }

  /** Two people with the same name get told apart: the later one becomes "Name 2". */
  private named(l: Look, id: number): Look { const taken = (n: string) => this.w.players.some(q => q.id !== id && q.online && q.look.name === n); if (!taken(l.name)) return l; let s = [...l.name].slice(0, 12); while (s.join('').length > 14) s = s.slice(0, -1); for (let n = 2; n < 6; n++) { const t = `${s.join('')} ${n}`; if (!taken(t)) return { ...l, name: t }; } return l; }
  private hello(c: Conn, m: Extract<ClientMsg, { t: 'hello' }>) {
    if (m.proto !== (this.opts.proto ?? PROTOCOL) || m.ver !== (this.opts.version ?? GAME_VERSION)) return this.reject(c, 'version');
    if (this.banned.has(m.token)) return this.reject(c, 'kicked');
    const known = this.tokens.get(m.token), old = this.w.players.find(p => p.id === known);
    if (!old && this.locked && !c.local) return this.reject(c, 'locked');
    let p = old; if (p) { const prev = this.conns.find(o => o !== c && o.player === p); if (prev?.local) return this.reject(c, 'bad'); if (prev) { prev.player = null; this.conns = this.conns.filter(o => o !== prev); prev.link.close(); } p.look = this.named(m.look, p.id); p.lastSeq = 0; p.queue = []; this.w.setOnline(p, true); }
    else {
      let id = [0, 1, 2, 3].find(i => !this.w.players.some(q => q.id === i));
      if (id === undefined) { const away = this.w.players.find(q => !q.online); if (away) { id = away.id; for (const [t, i] of this.tokens) if (i === id) this.tokens.delete(t); this.w.removePlayer(id); } } // a seat held for someone who left goes to whoever turns up
      if (id === undefined) return this.reject(c, 'full'); p = this.w.addPlayer(id, this.named(m.look, id)); if (c.local) this.d.moveIn(p); this.tokens.set(m.token, id);
    }
    c.player = p; c.token = m.token; this.send(c, { t: 'welcome', id: p.id, proto: PROTOCOL, ver: GAME_VERSION }); this.send(c, this.d.meta()); const tags = this.w.ents.filter(e => e.mult !== 1 && e.kind === EK.fish && e.flags & EF.dead).map(e => [FX.tag, e.x, e.y, e.z, e.mult, 0, e.id]); if (tags.length) this.send(c, { t: 'fx', l: tags.slice(0, 60) }); this.d.dirty = true; this.onRoster();
  }
  private message(c: Conn, p: Player, m: ClientMsg) {
    switch (m.t) {
      case 'look': p.look = this.named(m.look, p.id); this.d.dirty = true; break; case 'buy': this.d.buy(p, m.kind, m.id, m.lvl); break; case 'equip': this.d.equip(p, m.rod, m.lure); break;
      case 'travel': this.d.travel(m.to); break; case 'ping': this.send(c, { t: 'pong', n: m.n }); break; default: break;
    }
  }
  private gone(c: Conn) { if (!this.conns.includes(c)) return; this.conns = this.conns.filter(o => o !== c); if (c.player) { this.w.setOnline(c.player, false); c.player = null; this.d.dirty = true; this.onRoster(); } }

  // ---- host controls
  kick(id: number) { for (const [t, i] of [...this.tokens]) if (i === id && !this.conns.some(o => o.local && o.token === t)) { this.tokens.delete(t); this.banned.add(t); } const c = this.conns.find(o => o.player?.id === id && !o.local); if (c) { this.banned.add(c.token); this.tokens.delete(c.token); this.send(c, { t: 'bye', reason: 'kicked' }); const l = c.link; this.conns = this.conns.filter(o => o !== c); c.player = null; setTimeout(() => l.close(), 400); } this.w.removePlayer(id); this.d.dirty = true; this.onRoster(); }
  setLocked(on: boolean) { this.locked = this.d.locked = on; this.d.dirty = true; }
  close() { if (this.closed) return; this.closed = true; for (const c of this.conns) { if (c.player && !c.local) this.send(c, { t: 'bye', reason: 'closed' }); const l = c.link; setTimeout(() => l.close(), c.local ? 0 : 300); } this.conns = []; this.w.dispose(); }

  // ---- time
  /** Call often with the current time in ms; runs however many fixed steps are due. */
  advance(now: number) { if (this.closed) return; if (!this.last) this.last = now; this.acc += Math.min(250, now - this.last); this.last = now; let n = 0; while (this.acc >= 1000 / TICK && n < 8) { this.acc -= 1000 / TICK; n++; this.tick(); } if (n >= 8) this.acc = 0; }
  tick() {
    const w = this.w; this.d.tick(); w.step(); this.clock += 1000 / TICK; const net = w.tick % SNAP_EVERY === 0;
    if (w.tick % TICK === 0) for (const c of [...this.conns]) { c.msgs = c.bytes = 0; if (!c.local && this.clock - c.heard > 12_000) this.drop(c); else if (!c.player && this.clock - c.since > 10_000) this.drop(c); }
    if (this.d.dirty && w.tick >= this.metaAt) { this.d.dirty = false; this.metaAt = w.tick + 6; this.all(this.d.meta()); }
    if (w.fxq.length) { const l = w.fxq; w.fxq = []; for (let i = 0; i < l.length; i += 60) this.all({ t: 'fx', l: l.slice(i, i + 60) }); }
    let shared: Omit<Snapshot, 'own'> | null = null;
    for (const c of this.conns) {
      const p = c.player; if (!p || (!c.local && !net) || !c.link.ready()) continue;
      shared ??= { tick: w.tick, players: w.players.map(q => w.playerSnap(q)), ents: w.ents.map(e => w.entSnap(e)), shoals: w.shoalSnaps(), boss: w.boss?.snap() ?? null };
      c.link.send(encodeSnapshot({ ...shared, own: { ack: p.lastSeq, mv: p.mv, ammo: p.ammo, spare: p.spare, seated: p.seated, ready: p.ready, reload: p.reloadT, from: p.from, fizz: p.fizzT / WEAPONS[W.fizz]!.reload } }), false);
    }
  }
}
