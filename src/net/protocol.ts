// Wire format. Snapshots and inputs are compact binary; everything else is small JSON.
// Nothing received from the network is used before it has passed through this file.
import { FX, HATS, ISLES, LURES, MAX_PLAYERS, NPCS, QUESTS, RODS, SHIRTS, SKINS, SPECIES, STYLES, TIES, WEAPONS } from '../shared/content.ts';
import { clamp, type Q4 } from '../shared/math.ts';
import type { Input, MoveState } from '../shared/move.ts';
import type { Works } from '../shared/reload.ts';

export const MSG = { input: 1, snap: 2 } as const;
export const MAX_JSON = 24_000, MAX_BIN = 8_000;

// ---------------------------------------------------------------- inputs
export const INPUT_BYTES = 11;
/** Sends the newest few inputs every time, so a lost packet costs nothing. */
export function encodeInputs(list: readonly Input[]): Uint8Array {
  const n = Math.min(list.length, 12), use = list.slice(-n), b = new Uint8Array(6 + n * INPUT_BYTES), d = new DataView(b.buffer);
  d.setUint8(0, MSG.input); d.setUint8(1, n); d.setUint32(2, use[0]?.seq ?? 0, true);
  use.forEach((i, k) => {
    const o = 6 + k * INPUT_BYTES;
    d.setUint16(o, i.buttons, true); d.setInt8(o + 2, Math.round(clamp(i.mx, -1, 1) * 127)); d.setInt8(o + 3, Math.round(clamp(i.mz, -1, 1) * 127));
    d.setUint16(o + 4, angle16(i.yaw), true); d.setInt16(o + 6, Math.round(clamp(i.pitch, -1.6, 1.6) * 20000), true); d.setUint8(o + 8, i.slot & 7); d.setUint16(o + 9, i.vt & 0xffff, true);
  });
  return b;
}
const angle16 = (a: number) => Math.round((((a / (Math.PI * 2)) % 1) + 1) % 1 * 65536) & 65535;
const unangle16 = (v: number) => v / 65536 * Math.PI * 2;
/** What the host will decode; clients predict with exactly these rounded values. */
export function quantizeInput(i: Input): Input {
  return { seq: i.seq, buttons: i.buttons & 127, mx: Math.round(clamp(i.mx, -1, 1) * 127) / 127, mz: Math.round(clamp(i.mz, -1, 1) * 127) / 127, yaw: unangle16(angle16(i.yaw)), pitch: Math.round(clamp(i.pitch, -1.6, 1.6) * 20000) / 20000, slot: i.slot & 7, vt: i.vt & 0xffff };
}
export function decodeInputs(b: Uint8Array): Input[] | null {
  if (b.length < 6 || b[0] !== MSG.input) return null;
  const n = b[1]!; if (n < 1 || n > 12 || b.length !== 6 + n * INPUT_BYTES) return null;
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength), s0 = d.getUint32(2, true), out: Input[] = [];
  if (s0 > 0xf0000000) return null;
  for (let k = 0; k < n; k++) {
    const o = 6 + k * INPUT_BYTES;
    out.push({ seq: s0 + k, buttons: d.getUint16(o, true) & 127, mx: clamp(d.getInt8(o + 2) / 127, -1, 1), mz: clamp(d.getInt8(o + 3) / 127, -1, 1), yaw: unangle16(d.getUint16(o + 4, true)), pitch: clamp(d.getInt16(o + 6, true) / 20000, -1.6, 1.6), slot: d.getUint8(o + 8) & 7, vt: d.getUint16(o + 9, true) });
  }
  return out;
}

// ---------------------------------------------------------------- snapshots
export interface PSnap { id: number; flags: number; x: number; y: number; z: number; yaw: number; pitch: number; item: number; hp: number; charge: number; fs: number; hx: number; hy: number; hz: number; held: number; tension: number; prog: number }
/** bx, by: how far the tail is bent up and sideways. hp: 0 to 1. */
export interface ESnap { id: number; kind: number; sub: number; flags: number; size: number; hp: number; bx: number; by: number; x: number; y: number; z: number; q: Q4 }
export interface ShoalSnap { sp: number; x: number; z: number; dir: number }
export interface BossSnap { kind: number; phase: number; atk: number; hp: number; t: number; x: number; y: number; z: number; yaw: number; tx: number; tz: number; aux: number; bolts: number }
/** What the shop sells. */
export type Ware = 'rod' | 'lure' | 'weapon' | 'upgrade' | 'ammo';
export interface OwnSnap { ack: number; mv: MoveState; ammo: number[]; /** Rounds in the bag. */ spare: number[]; /** Which magazines are in, and which guns are shut with one in the chamber. */ seated: boolean[]; ready: boolean[]; /** Seconds since a reload began, 0 when there is none, and what the gun was like at that moment. */ reload: number; from: Works; fizz: number }
export interface Snapshot { tick: number; own: OwnSnap | null; players: PSnap[]; ents: ESnap[]; shoals: ShoalSnap[]; boss: BossSnap | null }

const buf = new Uint8Array(MAX_BIN), dv = new DataView(buf.buffer);
const P = 64; const p16 = (v: number) => Math.round(clamp(v, -500, 500) * P); const u8f = (v: number) => Math.round(clamp(v, 0, 1) * 255);
const bits = (l: readonly boolean[]) => l.reduce((a, b, i) => a | (b ? 1 << i : 0), 0);
const MVK = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'coyote', 'jumpBuf', 'stumble', 'mul', 'air', 't'] as const;

function packQuat(q: Q4): number {
  const a = [q.x, q.y, q.z, q.w]; let m = 0; for (let i = 1; i < 4; i++) if (Math.abs(a[i]!) > Math.abs(a[m]!)) m = i;
  const s = a[m]! < 0 ? -1 : 1; let r = m;
  for (let i = 0; i < 4; i++) if (i !== m) r = r * 1024 + clamp(Math.round((a[i]! * s * Math.SQRT2 * .5 + .5) * 1023), 0, 1023);
  return r >>> 0;
}
function unpackQuat(v: number): Q4 {
  const c = [0, 0, 0]; for (let i = 2; i >= 0; i--) { c[i] = ((v % 1024) / 1023 - .5) * Math.SQRT2; v = Math.floor(v / 1024); }
  const m = v & 3, a = [0, 0, 0, 0]; let k = 0, s = 0; for (let i = 0; i < 4; i++) if (i !== m) { a[i] = c[k++]!; s += a[i]! * a[i]!; }
  a[m] = Math.sqrt(Math.max(0, 1 - s)); return { x: a[0]!, y: a[1]!, z: a[2]!, w: a[3]! };
}

export function encodeSnapshot(s: Snapshot): Uint8Array {
  let o = 0; const u8 = (v: number) => { dv.setUint8(o, v); o += 1; }, i8 = (v: number) => { dv.setInt8(o, v); o += 1; };
  const u16 = (v: number) => { dv.setUint16(o, v, true); o += 2; }, i16 = (v: number) => { dv.setInt16(o, v, true); o += 2; }, u32 = (v: number) => { dv.setUint32(o, v, true); o += 4; }, f32 = (v: number) => { dv.setFloat32(o, v, true); o += 4; };
  u8(MSG.snap); u32(s.tick);
  if (s.own) {
    u8(1); u32(s.own.ack); for (const k of MVK) f32(s.own.mv[k]); u8((s.own.mv.ground ? 1 : 0) | (s.own.mv.held ? 2 : 0) | (s.own.mv.swim ? 4 : 0) | (s.own.mv.wet ? 8 : 0));
    for (let i = 0; i < WEAPONS.length; i++) { u8(clamp(s.own.ammo[i] ?? 0, 0, 255)); u16(clamp(s.own.spare[i] ?? 0, 0, 65535)); } u8(bits(s.own.seated)); u8(bits(s.own.ready)); u16(Math.round(clamp(s.own.reload, 0, 30) * 1000)); u8(clamp(s.own.from.rounds, 0, 63) | (s.own.from.seated ? 64 : 0) | (s.own.from.ready ? 128 : 0)); u16(clamp(s.own.from.spare ?? 0, 0, 65535)); u8(u8f(s.own.fizz));
  } else u8(0);
  u8(s.players.length);
  for (const p of s.players) {
    u8(p.id); u16(p.flags); i16(p16(p.x)); i16(p16(p.y)); i16(p16(p.z)); u16(angle16(p.yaw)); i8(Math.round(clamp(p.pitch, -1.58, 1.58) * 80));
    u8(p.item); u8(p.hp > 0 ? Math.max(1, u8f(p.hp)) : 0); u8(u8f(p.charge)); u8(p.fs); u16(p.held); u8(u8f(p.tension)); u8(u8f(p.prog)); i16(p16(p.hx)); i16(p16(p.hy)); i16(p16(p.hz));
  }
  const ne = Math.min(s.ents.length, 120); u8(ne);
  for (let i = 0; i < ne; i++) { const e = s.ents[i]!; u16(e.id); u8(e.kind); u8(e.sub); u8(e.flags); u8(Math.round(clamp(e.size, 0, 3.9) * 64)); u8(e.hp > 0 ? Math.max(1, u8f(e.hp)) : 0); i8(Math.round(clamp(e.bx, -1.55, 1.55) * 80)); i8(Math.round(clamp(e.by, -1.55, 1.55) * 80)); i16(p16(e.x)); i16(p16(e.y)); i16(p16(e.z)); u32(packQuat(e.q)); }
  u8(s.shoals.length); for (const h of s.shoals) { u8(h.sp); i16(p16(h.x)); i16(p16(h.z)); u8(angle16(h.dir) >> 8); }
  const b = s.boss;
  if (b) { u8(1); u8(b.kind); u8(b.phase); u8(b.atk); u16(Math.round(clamp(b.hp, 0, 1) * 65535)); f32(b.t); i16(p16(b.x)); i16(p16(b.y)); i16(p16(b.z)); u16(angle16(b.yaw)); i16(p16(b.tx)); i16(p16(b.tz)); u8(u8f(b.aux)); u8(b.bolts); } else u8(0);
  return buf.slice(0, o);
}

/** Returns null for anything malformed. */
export function decodeSnapshot(b: Uint8Array): Snapshot | null {
  if (b.length < 10 || b.length > MAX_BIN || b[0] !== MSG.snap) return null;
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength); let o = 1;
  try {
    const u8 = () => d.getUint8(o++), i8 = () => d.getInt8(o++), u16 = () => { const v = d.getUint16(o, true); o += 2; return v; }, i16 = () => { const v = d.getInt16(o, true); o += 2; return v; };
    const u32 = () => { const v = d.getUint32(o, true); o += 4; return v; }, f32 = () => { const v = d.getFloat32(o, true); o += 4; if (!Number.isFinite(v)) throw 0; return v; };
    const s: Snapshot = { tick: u32(), own: null, players: [], ents: [], shoals: [], boss: null };
    if (u8()) {
      const ack = u32(), mv = {} as MoveState; for (const k of MVK) mv[k] = clamp(f32(), -1e6, 1e6); const fl = u8(); mv.ground = (fl & 1) !== 0; mv.held = fl & 2 ? 1 : 0; mv.swim = (fl & 4) !== 0; mv.wet = (fl & 8) !== 0;
      const ammo: number[] = [], spare: number[] = []; for (let i = 0; i < WEAPONS.length; i++) { ammo.push(u8()); spare.push(u16()); } const a = u8(), r = u8(), reload = u16() / 1000, f = u8(), left = u16(), on = (m: number) => WEAPONS.map((_, i) => (m & 1 << i) !== 0); s.own = { ack, mv, ammo, spare, seated: on(a), ready: on(r), reload, from: { rounds: f & 63, seated: (f & 64) !== 0, ready: (f & 128) !== 0, spare: left }, fizz: u8() / 255 };
    }
    const np = u8(); if (np > MAX_PLAYERS) return null;
    for (let i = 0; i < np; i++) {
      const p: PSnap = { id: u8(), flags: u16(), x: i16() / P, y: i16() / P, z: i16() / P, yaw: unangle16(u16()), pitch: i8() / 80, item: u8(), hp: u8() / 255, charge: u8() / 255, fs: u8(), held: u16(), tension: u8() / 255, prog: u8() / 255, hx: i16() / P, hy: i16() / P, hz: i16() / P };
      if (p.id >= MAX_PLAYERS || p.item > WEAPONS.length || p.fs > 5) return null; s.players.push(p);
    }
    const ne = u8(); if (ne > 120) return null;
    for (let i = 0; i < ne; i++) {
      const e: ESnap = { id: u16(), kind: u8(), sub: u8(), flags: u8(), size: u8() / 64, hp: u8() / 255, bx: i8() / 80, by: i8() / 80, x: i16() / P, y: i16() / P, z: i16() / P, q: unpackQuat(u32()) };
      if (e.kind < 1 || e.kind > 3 || (e.kind === 1 && e.sub >= SPECIES.length) || (e.kind === 2 && e.sub > 7) || (e.kind === 3 && e.sub > 5)) return null; s.ents.push(e);
    }
    const nh = u8(); if (nh > 24) return null;
    for (let i = 0; i < nh; i++) { const h = { sp: u8(), x: i16() / P, z: i16() / P, dir: unangle16(u8() << 8) }; if (h.sp >= SPECIES.length) return null; s.shoals.push(h); }
    if (u8()) { s.boss = { kind: u8(), phase: u8(), atk: u8(), hp: u16() / 65535, t: f32(), x: i16() / P, y: i16() / P, z: i16() / P, yaw: unangle16(u16()), tx: i16() / P, tz: i16() / P, aux: u8() / 255, bolts: u8() }; if (s.boss.kind >= ISLES.length || s.boss.phase > 2) return null; }
    return o === b.length ? s : null;
  } catch { return null; }
}

// ---------------------------------------------------------------- JSON messages
type Check = (v: unknown) => boolean;
const int = (lo: number, hi: number): Check => v => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
const num = (lo: number, hi: number): Check => v => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const bool: Check = v => typeof v === 'boolean';
const str = (max: number): Check => v => typeof v === 'string' && v.length <= max;
const one = (...a: unknown[]): Check => v => a.includes(v);
const arr = (c: Check, max: number, min = 0): Check => v => Array.isArray(v) && v.length <= max && v.length >= min && v.every(c);
const obj = (shape: Record<string, Check>): Check => v => {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return false;
  for (const k of Object.keys(v)) if (!Object.hasOwn(shape, k)) return false; // unknown fields are refused
  for (const k in shape) if (!shape[k]!((v as Record<string, unknown>)[k])) return false;
  return true;
};
const look = { name: str(16), skin: int(0, SKINS.length - 1), shirt: int(0, SHIRTS.length - 1), tie: int(0, TIES.length - 1), hat: int(0, HATS.length - 1) };

export interface Look { name: string; skin: number; shirt: number; tie: number; hat: number }
export type ClientMsg =
  | { t: 'hello'; proto: number; ver: string; token: string; look: Look }
  | { t: 'look'; look: Look } | { t: 'buy'; kind: Ware; id: number; /** For an upgrade: the level the button was showing. For ammunition: 0 for one box, 1 for a full bag. */ lvl: number } | { t: 'equip'; rod: number; lure: number }
  | { t: 'travel'; to: number } | { t: 'ping'; n: number };
const CLIENT: Record<string, Check> = {
  look: obj({ t: one('look'), look: obj(look) }), buy: obj({ t: one('buy'), kind: one('rod', 'lure', 'weapon', 'upgrade', 'ammo'), id: int(0, 11), lvl: int(0, 9) }),
  equip: obj({ t: one('equip'), rod: int(0, RODS.length - 1), lure: int(0, LURES.length - 1) }), travel: obj({ t: one('travel'), to: int(0, ISLES.length - 1) }), ping: obj({ t: one('ping'), n: int(0, 2 ** 31) }),
};
// The greeting must stay readable by every version of the game, so extra fields are allowed here.
const HELLO: Check = v => { const h = v as Record<string, unknown>; return int(0, 1e6)(h.proto) && str(20)(h.ver) && typeof h.token === 'string' && /^[a-z0-9-]{16,40}$/.test(h.token); };

function parse(b: Uint8Array): Record<string, unknown> | null {
  if (b.length > MAX_JSON || b.length < 2 || b[0] !== 123) return null;
  try { const v = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(b)); return v && typeof v === 'object' && typeof v.t === 'string' ? v : null; } catch { return null; }
}
export function cleanName(s: unknown): string {
  // eslint-disable-next-line no-control-regex
  const t = typeof s === 'string' ? s.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff<>]/g, '').trim() : '';
  return [...t].slice(0, 14).join('').slice(0, 16) || 'Adjuster';
}
export function decodeClientMsg(b: Uint8Array): ClientMsg | null {
  const v = parse(b); if (!v) return null;
  if (v.t === 'hello') {
    if (!HELLO(v)) return null;
    const ok = obj(look)(v.look);
    const l = ok ? v.look as Look : { name: '', skin: 0, shirt: 0, tie: 0, hat: 0 };
    return { t: 'hello', proto: v.proto as number, ver: v.ver as string, token: v.token as string, look: { ...l, name: cleanName(l.name) } };
  }
  const c = Object.hasOwn(CLIENT, v.t as string) ? CLIENT[v.t as string] : undefined; if (!c || !c(v)) return null;
  if (v.t === 'look') (v.look as Look).name = cleanName((v.look as Look).name);
  return v as unknown as ClientMsg;
}

export type Phase = 'play' | 'boss' | 'victory';
export interface PlayerInfo extends Look { id: number; on: boolean; rod: number; lure: number; caught: number; kills: number; best: number; downs: number; earned: number }
export interface Meta { t: 'meta'; phase: Phase; isle: number; open: number; coins: number; quest: number; step: number; count: number; rods: boolean[]; lures: boolean[]; weapons: boolean[]; levels: number[]; dentures: number[]; beaten: number[]; travel: number; locked: boolean; players: PlayerInfo[] }
export type RejectReason = 'version' | 'full' | 'locked' | 'kicked' | 'bad';
/** say.kind: 0 chat, 1 new job, 2 job done, 3 shop, 4 boat. */
export type HostMsg =
  | { t: 'welcome'; id: number; proto: number; ver: string } | { t: 'reject'; reason: RejectReason; ver: string } | Meta
  | { t: 'fx'; l: number[][] } | { t: 'bye'; reason: 'closed' | 'kicked' } | { t: 'pong'; n: number } | { t: 'catch'; sp: number; g: boolean; by: number; size: number } | { t: 'say'; npc: number; lines: string[]; kind: number } | { t: 'win' } | { t: 'trick'; by: number; n: number };
const big = 1e9;
/** How strong an effect may be. A host sends these numbers, and some of them decide how many sparks fly, so they are never trusted. null = nonsense, skip it. */
const STRONG: Record<number, number> = { [FX.land]: 4, [FX.splash]: 3, [FX.slam]: 4, [FX.shock]: 60, [FX.hurt]: 200, [FX.bossHit]: 5000, [FX.boom]: 4, [FX.fire]: 10, [FX.denture]: 8 };
export function tame(f: number[]): number[] | null { const m = STRONG[f[0]!]; if (f[0] === FX.tricks && !(Number.isInteger(f[4]) && f[4]! >= 0 && f[4]! < 1 << STYLES.length)) return null; if ((f[0] === FX.kill || f[0] === FX.launch) && !SPECIES[f[4]!]) return null; return m === undefined ? f : f.map((v, i) => i === 4 || i === 5 ? clamp(v, -m, m) : v); }
const HOST: Record<string, Check> = {
  welcome: obj({ t: one('welcome'), id: int(0, MAX_PLAYERS - 1), proto: int(0, 1e6), ver: str(20) }),
  fx: obj({ t: one('fx'), l: arr(arr(num(-1e6, 1e9), 9, 4), 80) }), bye: obj({ t: one('bye'), reason: one('closed', 'kicked') }), pong: obj({ t: one('pong'), n: int(0, 2 ** 31) }),
  catch: obj({ t: one('catch'), sp: int(0, SPECIES.length - 1), g: bool, by: int(0, 3), size: num(0, 4) }), say: obj({ t: one('say'), npc: int(-1, NPCS.length - 1), lines: arr(str(260), 8), kind: int(0, 4) }), win: obj({ t: one('win') }), trick: obj({ t: one('trick'), by: int(0, 3), n: int(0, 32) }),
  meta: obj({
    t: one('meta'), phase: one('play', 'boss', 'victory'), isle: int(0, ISLES.length - 1), open: int(1, ISLES.length), coins: int(0, big), quest: int(0, QUESTS.length), step: int(0, 2), count: int(0, 1e7), rods: arr(bool, RODS.length, RODS.length), lures: arr(bool, LURES.length, LURES.length), weapons: arr(bool, WEAPONS.length, WEAPONS.length), levels: arr(int(0, 9), WEAPONS.length, WEAPONS.length), dentures: arr(int(0, 255), ISLES.length, ISLES.length), beaten: arr(int(0, 1e6), ISLES.length, ISLES.length), travel: int(-1, ISLES.length - 1), locked: bool,
    players: arr(obj({ ...look, id: int(0, 3), on: bool, rod: int(0, RODS.length - 1), lure: int(0, LURES.length - 1), caught: int(0, big), kills: int(0, big), best: int(0, big), downs: int(0, big), earned: int(0, big) }), MAX_PLAYERS),
  }),
};
export function decodeHostMsg(b: Uint8Array): HostMsg | null {
  const v = parse(b); if (!v) return null;
  if (v.t === 'reject') return one('version', 'full', 'locked', 'kicked', 'bad')(v.reason) && str(20)(v.ver) ? { t: 'reject', reason: v.reason as RejectReason, ver: v.ver as string } : null;
  const c = Object.hasOwn(HOST, v.t as string) ? HOST[v.t as string] : undefined; if (!c || !c(v)) return null; const m = v as unknown as HostMsg; if (m.t === 'say' && (!m.lines.length && m.kind < 3 || m.kind === 3 && m.npc < 0)) return null; if (m.t === 'fx') m.l = m.l.map(tame).filter(f => f !== null); return m;
}
export const encodeMsg = (m: ClientMsg | HostMsg): Uint8Array => new TextEncoder().encode(JSON.stringify(m));
