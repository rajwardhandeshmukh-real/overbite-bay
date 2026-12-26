// The telescope is on the rifle. So the picture through it comes when the rifle is at your eye, and not when you have only just thought of it.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import './lib/drawn.ts'; import { look } from './rig.ts'; import { GameHost } from '../src/net/host.ts'; import { GameClient } from '../src/net/client.ts'; import { directPair } from '../src/net/transport.ts'; import { BT, W, WEAPONS } from '../src/shared/content.ts'; import { newRun } from '../src/shared/save.ts';
const { view } = await import('./lib/stage.ts');
/** Somebody who has the machete out and then asks for the rifle with the aim held down. `f` sees every picture. */
function play(fps: number, f: (t: number, v: any, me: any) => { buttons?: number; slot?: number; menu?: boolean } | void, sec = 3) {
  const h = new GameHost({ run: { ...newRun(), weapons: WEAPONS.map(() => true) }, seed: 9 }), [a, b] = directPair(); h.addLink(a, true); const c = new GameClient(b, look('Host'), 'token-host-abcdefgh', { local: true }); let v: any = null, ms = 0, tick = 0, act: { buttons?: number; slot?: number; menu?: boolean } = { slot: 1 };
  const frame = () => { ms += 1000 / fps; c.update(1 / fps, ms); for (; tick < Math.floor(ms * .06 + 1e-6); tick++) { if (c.id >= 0) c.input({ buttons: act.buttons ?? 0, mx: 0, mz: 0, yaw: 0, pitch: .3, slot: act.slot ?? 0 }); h.tick(); } if (!v && c.level) v = view(c.level); const V = c.view(0); if (V && c.own && v) v.update(c, V, 1 / fps, { yaw: 0, pitch: .3, menu: !!act.menu, fov: 78, sprintFov: 6 }); };
  while (ms < 1600) frame(); const t0 = ms; for (;;) { const t = (ms - t0) / 1000; if (t > sec) break; act = f(t, v, h.w.players[0]) ?? act; frame(); } h.close();
}
for (const fps of [30, 60, 144]) test(`asked for with the aim held down, the rifle is drawn and raised first, ${fps} pictures a second`, () => {
  let at = -1, early = ''; play(fps, (t, v) => { const H = v.hands; if (v.scoped) { if (at < 0) at = t; if (H.item !== 5 || H.ads < .75) early ||= `${t.toFixed(2)} s: item ${H.item}, raised ${H.ads.toFixed(2)}`; } return { slot: W.harpoon + 1, buttons: BT.aim }; }, 1.6);
  assert.equal(early, ''); assert.ok(at > .2 && at < .8, `after ${at.toFixed(2)} s`);
});
test('it is gone at once when you let go, and while you load', () => {
  let gone = -1, load = -1, again = -1; play(60, (t, v, me) => { if (t < 1) return { slot: 5, buttons: BT.aim }; if (t > 1.01 && t < 1.5) { if (!v.scoped && gone < 0) gone = t - 1; return { slot: 5, buttons: 0 }; } if (t < 2) { me.ammo[W.harpoon] = 1; return { slot: 5, buttons: BT.aim }; } if (me.reloadT > 0 && t > 2.1) { if (!v.scoped && load < 0) load = t - 2; if (v.scoped && t > 2.3) again = t; } return { slot: 5, buttons: BT.aim | (t < 2.05 ? BT.reload : 0) }; }, 3);
  assert.ok(gone > 0 && gone < .15, `${gone}`); assert.ok(load > 0 && load < .25, `${load}`); assert.equal(again, -1);
});
test('a menu takes the black ring away, and then the rifle is there again at once: a guest who opens one has to wait until the host knows that he does not aim any more', () => {
  let out = 0, was = false; play(60, (t, v) => { const menu = t > 1; if (t <= 1) was ||= v.scoped; else if (v.scoped || !v.hands.root.visible) out++; return { slot: 5, buttons: BT.aim, menu }; }, 1.3); assert.ok(was, 'he aimed'); assert.ok(out <= 1, `neither ring nor rifle for ${out - 1} pictures`); /* the first one is from before the menu */
});
test('the zoom and the black ring ask the same question: nobody works it out a second time', () => { for (const f of ['main', 'hud']) { const s = readFileSync(new URL(`../src/client/${f}.ts`, import.meta.url), 'utf8'); assert.ok(!/item === 5[^;]*PF\.reload/.test(s), `${f}.ts`); assert.ok(/wv\.scoped/.test(s), `${f}.ts`); } });
