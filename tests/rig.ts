import { GameHost } from '../src/net/host.ts';
import { GameClient } from '../src/net/client.ts';
import { directPair } from '../src/net/transport.ts';
import { initPhysics } from '../src/sim/world.ts';
import { Bot } from '../src/bot/bot.ts';
import type { RunSave } from '../src/shared/save.ts';
await initPhysics();
export interface Rig { host: GameHost; clients: GameClient[]; bots: Bot[]; run(sec: number, until?: () => boolean): boolean; join(local?: boolean, token?: string): GameClient; ms: number }
export function rig(players: number, seed = 1, o: { run?: RunSave | null; style?: boolean; bots?: boolean } = {}): Rig {
  const host = new GameHost({ run: o.run ?? null, seed }); const r: Rig = { host, clients: [], bots: [], ms: 0,
    join(local = false, token = `test-token-${Math.random().toString(36).slice(2).padEnd(12, 'x')}-aaaa`) { const [a, b] = directPair(); host.addLink(a, local); const c = new GameClient(b, { name: 'Bot' + r.clients.length, crew: r.clients.length % 4, hat: 0, paint: 0 }, token, { local }); c.now = r.ms; r.clients.push(c); r.bots.push(new Bot(c, seed * 31 + r.bots.length, { style: o.style })); return c; },
    run(sec, until) { for (let i = 0; i < sec * 60; i++) { r.ms += 1000 / 60; for (let k = 0; k < r.clients.length; k++) { const c = r.clients[k]!; if (c.ended) continue; c.update(1 / 60, r.ms); c.input(o.bots === false ? { buttons: 0, mx: 0, mz: 0, yaw: Math.PI, pitch: 0, slot: 0 } : r.bots[k]!.think()); } host.tick(); if (until?.()) return true; } return false; } };
  for (let i = 0; i < players; i++) r.join(i === 0); return r;
}
