// A whole game in memory: one host, up to four clients, and either robot players or hand-written input.
import { GameHost } from '../src/net/host.ts';
import { GameClient } from '../src/net/client.ts';
import { directPair } from '../src/net/transport.ts';
import { initPhysics, World, type Player } from '../src/sim/world.ts';
import { Bot } from '../src/bot/bot.ts';
import { newRun, type RunSave } from '../src/shared/save.ts';
import { EYE, type Input } from '../src/shared/move.ts';
import { SPECIES } from '../src/shared/content.ts';
await initPhysics();
export type Act = Partial<Omit<Input, 'seq' | 'vt'>>;
export const IDLE = { buttons: 0, mx: 0, mz: 0, yaw: 0, pitch: 0, slot: 0 }, look = (n: string) => ({ name: n, skin: 0, shirt: 0, tie: 0, hat: 0 });
export interface Rig { host: GameHost; clients: GameClient[]; bots: Bot[]; act: Act[]; ms: number; run(sec: number, until?: () => boolean): boolean; join(local?: boolean, token?: string): GameClient }
export function rig(players: number, seed = 1, o: { run?: Partial<RunSave>; bots?: boolean } = {}): Rig {
  const host = new GameHost({ run: o.run ? { ...newRun(), ...o.run } : null, seed }); const r: Rig = { host, clients: [], bots: [], act: [], ms: 0,
    join(local = false, token = `test-token-${r.clients.length}-abcdefgh`) { const [a, b] = directPair(); host.addLink(a, local); const c = new GameClient(b, look('Bot' + r.clients.length), token, { local }); c.now = r.ms; r.clients.push(c); r.bots.push(new Bot(c, r.bots.length)); r.act.push({}); return c; },
    run(sec, until) { for (let i = 0; i < sec * 60; i++) { r.ms += 1000 / 60; r.clients.forEach((c, k) => { if (c.ended) return; c.update(1 / 60, r.ms); if (c.id >= 0) c.input(o.bots === false ? { ...IDLE, ...r.act[k] } : r.bots[k]!.think()); }); host.tick(); if (until?.()) return true; } return false; } };
  for (let i = 0; i < players; i++) r.join(i === 0); return r;
}
export const sp = (name: string) => { const i = SPECIES.findIndex(s => s.name === name); if (i < 0) throw new Error(name); return i; };
/** Just the world and one player, without any networking. */
export function bare(isle = 0, seed = 3): { w: World; p: Player; go(sec: number, f?: () => void): void } { const w = new World(seed); w.setLevel(isle); const p = w.addPlayer(0, look('Solo')); return { w, p, go(sec, f) { for (let i = 0; i < sec * 60; i++) { f?.(); w.step(); } } }; }
/** Turn towards a point, as a player's mouse would. */
export const aimAt = (m: { x: number; y: number; z: number }, t: { x: number; y: number; z: number }) => { const dx = t.x - m.x, dy = t.y - m.y - EYE, dz = t.z - m.z; return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) }; };
