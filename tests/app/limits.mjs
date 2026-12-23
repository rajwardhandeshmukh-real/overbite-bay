// The drawing limits, in the worst case: the first frame after a fast turn, from everywhere you can stand, looking eight ways, running (widest view), on High.
// Once alone and once with three friends and the island's giant in the picture. limits.mjs
import { start, sleep } from './drive.mjs'; import { newRun, newSave } from '../../src/shared/save.ts';
const TRIS = 250000, CALLS = 200; let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(`${v ? 'PASS' : 'FAIL'}  ${n} ${x}`); };
for (const isle of [0, 1, 2]) {
  const s = newSave('test-token-0000-abcdefabcdef'); s.run = { ...newRun(), isle, open: 3, quest: [2, 8, 13][isle], step: 1, beaten: [1, 1, 1] };
  const g = await start('limits', { keep: true, size: [1280, 800], save: s, settings: { quality: 2 }, nosound: true }); await g.click('Continue'); await sleep(3500);
  const scan = crowd => g.page.evaluate(crowd => {
    app.frame = () => {}; const st = app.stage, L = st.level, c = st.cam, H = window.__ground, spots = [], all = [], detail = [], calls = []; let top = { t: 0 }, n = 0, miss = 0, worst = null;
    for (let x = -52; x <= 52; x += 8) for (let z = -52; z <= 60; z += 8) { const y = H(L, x, z); if (y > -.9 && y < 14) spots.push([x, Math.max(.4, y) + 1.65, z]); }
    for (const [x, y, z] of spots) for (let k = 0; k < 8; k++) {
      const a = k * .785, fx = Math.sin(a), fz = Math.cos(a); c.fov = 86; c.updateProjectionMatrix(); c.position.set(x, y, z); c.lookAt(x + fx, y - .08, z + fz); app.wv.eye.copy(c.position);
      if (crowd) { [...app.wv.people.values()].forEach((o, i) => { const d = 4 + i * 1.5, w = (i - 1) * 1.6; o.p.root.position.set(x + fx * d + fz * w, y - 1.6, z + fz * d - fx * w); o.p.root.visible = o.p.mesh.castShadow = true; }); if (app.wv.giant) { const r = app.wv.giant.root; r.position.set(x + fx * 11, y - 1.6, z + fz * 11); r.visible = true; } }
      const B = st.budget; if (B) B.t = 0; else { st.lodD = 16; st.info = { calls: 0, tris: 220000 }; } st.r.shadowMap.needsUpdate = true; st.render(.016, []); const t = st.info.tris, q = st.info.calls; all.push(t); calls.push(q); detail.push(B?.t ?? 0); n++; if (B && (Math.abs(B.count.tris - t) > 60 || Math.abs(B.count.calls - q) > 2)) { miss++; worst ??= [B.count, { ...st.info }]; } if (t > top.t) top = { t, x, z, a: +a.toFixed(2) };
    }
    const mid = l => [...l].sort((p, q) => p - q)[l.length >> 1]; return { n, top, calls: Math.max(...calls), half: mid(all), full: Math.round(detail.filter(d => d === 0).length / n * 100), least: Math.max(...detail), miss, worst: worst && JSON.stringify(worst), friends: app.wv.people.size, giant: !!app.wv.giant };
  }, crowd);
  const say = (r, who) => { const k = `island ${isle + 1}, ${who}`; ok(`${k}: triangles under 250,000`, r.top.t < TRIS, `most ${r.top.t.toLocaleString()} at ${r.top.x},${r.top.z} facing ${r.top.a}, middle ${r.half.toLocaleString()}`); ok(`${k}: draw calls under 200`, r.calls < CALLS, `most ${r.calls}`); ok(`${k}: counted right before drawing`, r.miss === 0, `${r.miss} of ${r.n} wrong ${r.worst ?? ''}; full detail in ${r.full}% of views, most saving needed ${Math.round(r.least * 100)}%`); };
  await g.page.evaluate(() => { window.frame0 = app.frame; }); say(await scan(false), 'alone');
  await g.page.evaluate(() => { app.frame = window.frame0; const w = app.hostG.w, d = app.hostG.d, l = w.players[0].look; for (const id of [1, 2, 3]) w.addPlayer(id, { ...l, name: 'F' + id, shirt: id, hat: id }); d.dirty = true; d.ring(w.players[0]); }); await sleep(3500);
  const r = await scan(true); ok(`island ${isle + 1}: the test really has three friends and a giant`, r.friends === 3 && r.giant); say(r, 'with three friends and a giant'); if (g.errors.length) ok('no console errors', false, g.errors[0].slice(0, 200)); await g.stop();
}
console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
