// Every giant, beaten by bots using only normal controls: node tests/giants.mjs [players...]
import { rig } from './rig.ts';
import { newRun } from '../src/shared/save.ts';
for (const n of process.argv.slice(2).map(Number)) for (const g of [0, 1, 2]) {
  const run = newRun(); run.shift = g * 3 + 2; run.region = g; run.coins = 5000; const r = rig(n, 5 + g, { run }), h = r.host; h.d.shiftSeconds = 1; h.d.startShift(); r.run(3, () => h.d.phase === 'giant');
  const t0 = h.w.tick, atk = {}; let bodies = 0; const ok = r.run(400, () => { const b = h.w.boss; bodies = Math.max(bodies, h.w.phys.bodies.len()); if (b) atk[b.atk] = (atk[b.atk] ?? 0) + 1; return h.d.phase !== 'giant'; });
  console.log(`players ${n} giant ${g} ${ok ? h.d.results.giant === g ? 'BEATEN' : 'ESCAPED' : 'STUCK'} in ${((h.w.tick - t0) / 60).toFixed(0)}s phase=${h.d.phase} falls ${h.w.players.map(p => p.stats.falls)} bodies ${bodies} states ${Object.entries(atk).map(([k, v]) => k + ':' + (v / 60).toFixed(0)).join(' ')}`);
}
process.exit(0);
