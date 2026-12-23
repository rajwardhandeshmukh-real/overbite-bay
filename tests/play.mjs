// Quick look at how a bot run goes: node tests/play.mjs [players] [shifts] [seed]
import { rig } from './rig.ts';
const [n = 1, shifts = 1, seed = 1] = process.argv.slice(2).map(Number); const r = rig(n, seed, { style: true }), h = r.host; const t0 = performance.now();
if (process.argv[5] !== 'skip') { h.d.startTutorial(); const ok = r.run(180, () => h.d.phase === 'lobby'); console.log('tutorial', ok ? 'done' : 'STUCK step ' + h.d.step, (h.w.tick / 60).toFixed(0) + 's', r.bots[0].note); }
let maxBodies = 0, maxMs = 0, snap = 0;
for (let s = 0; s < shifts; s++) {
  if (h.d.phase === 'lobby') h.d.startShift(); const notes = {}; let fxs = {}; const old = r.clients[0].onFx; r.clients[0].onFx = l => { for (const f of l) fxs[f[0]] = (fxs[f[0]] ?? 0) + 1; }; const start = h.w.tick;
  const ok = r.run(420 + 340, () => { const k = r.bots[0].note.split(' ')[0]; notes[k] = (notes[k] ?? 0) + 1; maxBodies = Math.max(maxBodies, h.w.phys.bodies.len()); return !['shift', 'giant'].includes(h.d.phase); }); const R = h.d.results;
  console.log(`shift ${h.d.run.shift} region ${h.d.run.region} ${ok ? '' : 'STUCK'} ${h.d.phase} t=${((h.w.tick - start) / 60).toFixed(0)}s`, JSON.stringify(R), 'coins', h.d.run.coins, 'caught', h.w.players.map(p => p.stats.caught + '/' + p.stats.falls).join(' '), 'time', Object.entries(notes).map(([k, v]) => k + ':' + (v / 60).toFixed(0)).join(' '));
  if (process.argv[6]) console.log(JSON.stringify(fxs)); r.run(20, () => h.d.phase === 'shift'); if (h.d.phase === 'victory') { h.d.proceed(); r.run(5, () => h.d.phase === 'shift'); }
}
console.log('max bodies', maxBodies, 'sim ms/tick', ((performance.now() - t0) / h.w.tick).toFixed(3));
process.exit(0);
