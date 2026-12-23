// The drawing limits, in the worst case: the first frame after a fast turn, from everywhere you can stand, looking eight ways, on High.
// Alone, then with three friends, twelve fish on the ground and the island's giant in the picture, and again with the widest view the settings allow in a wide window.
// Everything is moved by the game's own per-frame code, and the finishing passes are counted too. limits.mjs [quality]
import { start, sleep } from './drive.mjs'; import { newRun, newSave } from '../../src/shared/save.ts';
const TRIS = 250000, CALLS = 200, quality = +(process.argv[2] ?? 2); let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(`${v ? 'PASS' : 'FAIL'}  ${n} ${x}`); };
for (const isle of [0, 1, 2]) {
  const s = newSave('test-token-0000-abcdefabcdef'); s.run = { ...newRun(), isle, open: 3, quest: [2, 8, 13][isle], step: 1, beaten: [1, 1, 1] };
  const g = await start('limits', { keep: true, size: [1280, 800], save: s, settings: { quality }, nosound: true }); await g.click('Continue'); await sleep(3500);
  const scan = (crowd, fov, aspect) => g.page.evaluate(([crowd, fov, aspect]) => {
    app.frame = () => {}; const st = app.stage, wv = app.wv, cl = app.client, L = st.level, c = st.cam, H = window.__ground, spots = [], all = [], detail = [], calls = [], V = cl.view(1); let top = { t: 0 }, n = 0, miss = 0, worst = null;
    for (let x = -52; x <= 52; x += 8) for (let z = -52; z <= 60; z += 8) { const y = H(L, x, z); if (y > -.9 && y < 14) spots.push([x, Math.max(.4, y) + 1.65, z]); }
    const me = V.players.find(p => p.id === cl.id), friends = V.players.filter(p => p !== me), fish = V.ents.filter(e => e.kind === 1), G = st.r.getContext(); let drawn = 0; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const f = G[k]; G[k] = function (...a) { drawn++; return f.apply(this, a); }; G['_' + k] = f; }
    wv.freecam = true; for (const [x, y, z] of spots) for (let k = 0; k < 8; k++) {
      const a = k * .785, fx = Math.sin(a), fz = Math.cos(a), feet = y - 1.65; c.fov = fov; c.aspect = aspect; c.updateProjectionMatrix(); c.position.set(x, y, z); c.lookAt(x + fx, y - .08, z + fz); c.updateMatrixWorld(); wv.eye.copy(c.position);
      const put = (o, d, w, up) => { o.x = x + fx * d + fz * w; o.y = feet + up; o.z = z + fz * d - fx * w; }; if (me) put(me, 0, 0, 0);
      if (crowd) { friends.forEach((p, i) => put(p, 4 + i * 1.5, (i - 1) * 1.6, 0)); fish.forEach((e, i) => put(e, 3 + (i % 4) * 1.5, (i % 7 - 3) * 1.1, .2)); }
      wv.trauma = 0; wv.update(cl, V, 1 / 60, { yaw: Math.atan2(-fx, -fz), pitch: 0, menu: false, fov, sprintFov: 6 }); wv.hands.root.visible = wv.hands.hold.visible = true; if (crowd && wv.giant) { const r = wv.giant.root; r.position.set(x + fx * 11, feet, z + fz * 11); r.visible = true; }
      const B = st.budget; if (B) B.t = 0; st.dirty = true; drawn = 0; st.render(1 / 60, []); const t = st.info.tris, q = st.info.calls; all.push(t); calls.push(drawn); detail.push(B?.t ?? 0); n++; if (Math.abs(B.count.tris - t) > 60 || Math.abs(B.count.calls - q) > 2) { miss++; worst ??= [B.count, { ...st.info }]; } if (t > top.t) top = { t, x, z, a: +a.toFixed(2) };
    }
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) G[k] = G['_' + k]; const mid = l => [...l].sort((p, q) => p - q)[l.length >> 1]; return { n, top, over: all.filter(t => t >= 250000).length, calls: Math.max(...calls), half: mid(all), full: Math.round(detail.filter(d => d === 0).length / n * 100), least: Math.max(...detail), miss, worst: worst && JSON.stringify(worst), friends: friends.length, fish: fish.length, giant: !!wv.giant };
  }, [crowd, fov, aspect]);
  const say = (r, who) => { const k = `island ${isle + 1}, ${who}`; ok(`${k}: triangles under 250,000`, r.top.t < TRIS, `most ${r.top.t.toLocaleString()} at ${r.top.x},${r.top.z} facing ${r.top.a}, middle ${r.half.toLocaleString()}, over in ${r.over} of ${r.n}`); ok(`${k}: draw calls under 200, finishing passes included`, r.calls < CALLS && r.calls > 20, `most ${r.calls}`); ok(`${k}: counted right before drawing`, r.miss === 0, `${r.miss} of ${r.n} wrong ${r.worst ?? ''}; full detail in ${r.full}% of views, most saving needed ${Math.round(r.least * 100)}%`); };
  await g.page.evaluate(() => { window.frame0 = app.frame; }); say(await scan(false, 86, 1.6), 'alone');
  await g.page.evaluate(isle => { app.wv.freecam = false; app.frame = window.frame0; const w = app.hostG.w, d = app.hostG.d, l = w.players[0].look; for (const id of [1, 2, 3]) w.addPlayer(id, { ...l, name: 'F' + id, shirt: id, hat: id }); d.dirty = true; d.ring(w.players[0]); for (let i = 0; i < 12; i++) { const p = w.players[0].mv, e = w.spawnFish(i % 5 + isle * 5, p.x + Math.sin(i) * 3, p.y + 1, p.z + Math.cos(i) * 3, 1, false); w.damage(e, 1e6, 0, { x: 0, y: 0, z: 0 }, 0, { pierce: true }); } }, isle); await sleep(2500);
  const r = await scan(true, 86, 1.6); ok(`island ${isle + 1}: the test really has three friends, a giant and a pile of fish`, r.friends === 3 && r.giant && r.fish >= 12, `${r.friends} friends, ${r.fish} fish`); say(r, 'full crew'); say(await scan(true, 111, 1.78), 'full crew, widest view'); if (g.errors.length) ok('no console errors', false, g.errors[0].slice(0, 200)); await g.stop();
}
console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
