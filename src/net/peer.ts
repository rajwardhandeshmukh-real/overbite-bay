// Online play: WebRTC through PeerJS. Room codes become peer ids on the free public PeerJS
// server, which only introduces the two computers. The game itself travels directly.
import { Peer, type DataConnection } from 'peerjs';
import type { HostTransport, Link } from './transport.ts';

const PREFIX = 'skyhook-diner-1-', ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L
export const CODE_LEN = 5;
export const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LEN);
export const makeCode = () => { const r = new Uint32Array(CODE_LEN); crypto.getRandomValues(r); return [...r].map(v => ALPHABET[v % ALPHABET.length]).join(''); };
export type NetProblem = 'offline' | 'noroom' | 'blocked' | 'turn' | 'lost';
export interface TurnInfo { url: string; user: string; pass: string }
const options = (turn: TurnInfo | null) => ({ debug: 0, config: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, ...(turn ? [{ urls: turn.url, username: turn.user, credential: turn.pass }] : [])], iceCandidatePoolSize: 2 } });

/** Wraps an open PeerJS connection. A second channel carries snapshots with no resending. */
class PeerLink implements Link {
  readonly id: string; onData: (d: Uint8Array) => void = () => {}; onClose: () => void = () => {}; private c: DataConnection; private fast: RTCDataChannel | null = null; private open = true; private early: Uint8Array[] = []; private live = false;
  constructor(c: DataConnection, fast: RTCDataChannel | null) {
    this.c = c; this.id = c.peer; this.fast = fast; const take = (d: unknown) => { const b = d instanceof ArrayBuffer ? new Uint8Array(d) : ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : null; if (!b || !this.open) return; if (this.live) this.onData(b); else if (this.early.length < 40) this.early.push(b); };
    c.on('data', take); if (fast) { fast.binaryType = 'arraybuffer'; fast.onmessage = e => take(e.data); fast.onerror = () => {}; } c.on('close', () => this.ended()); c.on('error', () => this.ended()); c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') this.ended(); });
  }
  /** Start delivering once the game has attached its handlers. */
  start() { this.live = true; const e = this.early; this.early = []; for (const b of e) this.onData(b); }
  private ended() { if (!this.open) return; this.open = false; this.onClose(); setTimeout(() => { try { this.c.close(); } catch { /* already gone */ } }, 0); }
  send(d: Uint8Array, reliable: boolean) { if (!this.open) return; const ch = !reliable && this.fast?.readyState === 'open' ? this.fast : this.c.dataChannel; if (!ch || ch.readyState !== 'open') return; if (ch.bufferedAmount > (reliable ? 4_000_000 : 60_000)) { if (reliable) this.ended(); return; } try { ch.send(d as Uint8Array<ArrayBuffer>); } catch { /* closing */ } }
  ready() { const ch = this.fast?.readyState === 'open' ? this.fast : this.c.dataChannel; return !!ch && ch.bufferedAmount < 24_000; }
  close() { this.ended(); }
}
const side = (c: DataConnection): RTCDataChannel | null => { try { return c.peerConnection.createDataChannel('snap', { negotiated: true, id: 42, ordered: false, maxRetransmits: 0 }); } catch { return null; } };
const tooLong = (ms: number, fn: () => void) => { const t = setTimeout(fn, ms); return () => clearTimeout(t); };

/** Opens a room. Keeps trying to stay listed so friends can still join after a network blip. */
export class PeerHost implements HostTransport {
  onLink: (l: Link) => void = () => {}; onState: (s: 'open' | 'lost') => void = () => {}; code = ''; private peer: Peer | null = null; private closed = false; private retry = 0; private turn: TurnInfo | null;
  constructor(turn: TurnInfo | null) { this.turn = turn; }
  open(): Promise<string> {
    return new Promise((ok, bad) => { let tries = 0; const attempt = () => { const code = makeCode(), p = new Peer(PREFIX + code, options(this.turn)); let settled = false; const cancel = tooLong(15000, () => fail()); const fail = () => { if (settled) return; settled = true; cancel(); p.destroy(); bad('offline' satisfies NetProblem); };
      p.on('open', () => { if (this.closed) { p.destroy(); return; } this.retry = 0; if (!settled) { settled = true; cancel(); this.peer = p; this.code = code; ok(code); } this.onState('open'); });
      p.on('error', e => { if (!settled && e.type === 'unavailable-id' && tries++ < 5) { settled = true; cancel(); p.destroy(); attempt(); } else if (!settled) fail(); });
      p.on('disconnected', () => { if (!settled || this.closed || p.destroyed) return; this.onState('lost'); this.again(p); }); p.on('connection', c => this.incoming(c)); }; attempt(); });
  }
  private again(p: Peer) { const ms = Math.min(20000, 1500 * 2 ** this.retry++); setTimeout(() => { if (this.closed || p.destroyed || !p.disconnected) return; try { p.reconnect(); } catch { /* tries again on the next disconnect */ } setTimeout(() => { if (!this.closed && !p.destroyed && p.disconnected) this.again(p); }, 4000); }, ms); }
  private incoming(c: DataConnection) { if (this.closed) { c.close(); return; } const fast = side(c), l = new PeerLink(c, fast); const cancel = tooLong(30000, () => l.close()); c.on('open', () => { cancel(); if (this.closed) { l.close(); return; } this.onLink(l); l.start(); }); }
  close() { this.closed = true; const p = this.peer; this.peer = null; if (p) setTimeout(() => p.destroy(), 500); }
}

type Joined = Link & { start(): void }; type Step = (s: 'server' | 'room' | 'direct') => void;
/** Joins a room. Rejects with a NetProblem the menus can explain. Now and then the introduction service loses the address messages and neither side ever starts dialling, so the first two tries give up on that quickly and start over. */
export async function joinRoom(code: string, turn: TurnInfo | null, onStep: Step, cancelled: () => boolean): Promise<Joined> {
  for (const patience of [5000, 7000]) try { return await tryJoin(code, turn, onStep, cancelled, patience); } catch (why) { if (why !== 'again') throw why; } return tryJoin(code, turn, onStep, cancelled, 0);
}
function tryJoin(code: string, turn: TurnInfo | null, onStep: Step, cancelled: () => boolean, patience: number): Promise<Joined> {
  return new Promise((ok, bad) => {
    const p = new Peer(options(turn)); let done = false, met = false; onStep('server'); const stop = tooLong(12000, () => fail('offline')); let stop2 = () => {}, stop3 = () => {}; const poll = setInterval(() => { if (cancelled()) fail('lost'); }, 200);
    const fail = (why: NetProblem | 'again') => { if (done) return; done = true; stop(); stop2(); stop3(); clearInterval(poll); p.destroy(); bad(why); };
    p.on('error', e => { if (e.type === 'peer-unavailable') fail('noroom'); else if (e.type === 'webrtc') fail(turn ? 'turn' : 'blocked'); else if (!done) fail('offline'); });
    p.on('open', () => {
      if (done) return; stop(); onStep('room'); const c = p.connect(PREFIX + code, { reliable: true, serialization: 'raw', label: 'game' }), fast = side(c), l = new PeerLink(c, fast); stop2 = tooLong(22000, () => fail(met ? (turn ? 'turn' : 'blocked') : 'noroom')); if (patience) stop3 = tooLong(patience, () => { if (c.peerConnection.iceConnectionState === 'new') fail('again'); });
      c.peerConnection.addEventListener('signalingstatechange', () => { if (c.peerConnection.remoteDescription) { met = true; if (!done) onStep('direct'); } }); c.on('iceStateChanged', s => { if (s === 'checking') { met = true; onStep('direct'); } if (s === 'failed') fail(turn ? 'turn' : 'blocked'); }); c.on('error', () => fail(met ? (turn ? 'turn' : 'blocked') : 'noroom')); c.on('close', () => { if (!done) fail(met ? 'blocked' : 'noroom'); });
      c.on('open', () => { if (done) { l.close(); return; } done = true; stop2(); stop3(); clearInterval(poll); const close = l.close.bind(l); l.close = () => { close(); setTimeout(() => p.destroy(), 300); }; p.disconnect(); ok(l); });
    });
  });
}
