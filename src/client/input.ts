// Keyboard, mouse and gamepad into one stream of inputs.
import { BT } from '../shared/content.ts';
import type { Input } from '../shared/move.ts';
import { inspectKey, type Action, type Settings } from './settings.ts';

export class Controls {
  s: Settings; canvas: HTMLCanvasElement; down = new Set<string>(); tapped = new Set<string>(); yaw = 0; pitch = 0; slot = 0; owned: boolean[] = [true, true]; playing = false; zoom = 1; capture: ((code: string | null) => void) | null = null; padUsed = false; padSprint = false; private padPrev: boolean[] = []; /** Buttons held since a menu was open. They do nothing until let go. */ private padOld: number[] = []; private padBtn = 0; private padMx = 0; private padMz = 0; private padTap = 0; private navT = 0;
  onPause: () => void = () => {}; onLock: (on: boolean) => void = () => {}; onNav: (d: 'up' | 'down' | 'left' | 'right' | 'ok' | 'back') => void = () => {}; onSlot: () => void = () => {}; onInspect: () => void = () => {}; onFirst: () => void = () => {}; force = false; /** Whether both hands are in the water. Asked at every press, because one picture late is late. */ wet: () => boolean = () => false;
  constructor(canvas: HTMLCanvasElement, s: Settings) {
    this.canvas = canvas; this.s = s;
    addEventListener('keydown', e => { this.onFirst(); if (this.capture) { e.preventDefault(); e.stopPropagation(); if (!e.repeat && !e.code.startsWith('Meta')) { /* Command and Windows keys belong to the computer */ const c = this.capture; this.capture = null; c(e.code === 'Escape' ? null : e.code); } return; } if (!this.playing) return; if (e.code === 'Escape') { if (!this.locked) this.onPause(); return; } if (e.metaKey || e.altKey && e.code === 'F4') return; /* closing the window belongs to the computer */ e.preventDefault(); if (!e.repeat) { this.lock(0); this.press(e.code); } }, true);
    addEventListener('keyup', e => { this.down.delete(e.code); if (e.key === 'Meta') this.down.clear(); }, true);
    addEventListener('mousedown', e => { this.onFirst(); if (this.capture && !(e.target as HTMLElement).closest?.('.key-cancel')) { e.preventDefault(); e.stopPropagation(); const c = this.capture; this.capture = null; c('Mouse' + e.button); this.swallow = true; return; } this.swallow = false; if (!this.playing) return; if (!this.locked) { this.lock(); return; } this.padUsed = false; this.press('Mouse' + e.button); }, true);
    addEventListener('click', e => { if (this.swallow) { this.swallow = false; e.preventDefault(); e.stopPropagation(); } }, true);
    addEventListener('mouseup', e => { this.down.delete('Mouse' + e.button); }, true); addEventListener('contextmenu', e => e.preventDefault()); addEventListener('blur', () => { this.down.clear(); });
    addEventListener('mousemove', e => { if (!this.playing || !this.locked) return; const mx = Math.abs(e.movementX) > 400 ? 0 : e.movementX, my = Math.abs(e.movementY) > 400 ? 0 : e.movementY; this.turn(-mx * .0022 * this.s.sens * this.zoom, -my * .0022 * this.s.sens * this.zoom * (this.s.invert ? -1 : 1)); });
    addEventListener('wheel', e => { if (!this.playing || !this.locked || Math.abs(e.deltaY) < 4) return; const n = performance.now(); if (n - this.wheelAt < 130) return; this.wheelAt = n; this.cycle(e.deltaY > 0 ? 1 : -1); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { const on = document.pointerLockElement === this.canvas; if (on && !this.playing) { document.exitPointerLock(); return; } if (!on) this.down.clear(); this.onLock(on); if (!on && this.playing && !this.force) this.onPause(); });
    document.addEventListener('pointerlockerror', () => {});
  }
  private swallow = false; private wheelAt = 0;
  get locked() { return this.force || document.pointerLockElement === this.canvas; }
  /** Browsers refuse a new lock for about a second after Escape, so keep trying briefly. */
  lock(tries = 6) { if (this.force || !this.playing || this.locked) return; let r: unknown; try { r = this.canvas.requestPointerLock(); } catch { r = Promise.reject(); } if (r && typeof (r as Promise<void>).catch === 'function') (r as Promise<void>).catch(() => { if (tries > 0) setTimeout(() => this.lock(tries - 1), 280); }); }
  setPlaying(on: boolean) { if (this.playing === on) return; this.playing = on; this.down.clear(); this.tapped.clear(); this.padBtn = 0; if (on) { this.padOld = Array(20).fill(1); this.lock(); } else if (document.pointerLockElement) document.exitPointerLock(); }
  private press(c: string) { this.down.add(c); this.tapped.add(c); const k = this.s.keys; for (let i = 0; i < 7; i++) if (c === k[`slot${i + 1}` as Action]) this.pick(i); if (inspectKey(this.s, c)) this.show(); }
  /** Nothing can be swapped, shown or used. */
  get stowed() { return this.wet(); }
  private show() { if (!this.stowed) this.onInspect(); }
  pick(i: number) { if (this.stowed || i === this.slot || !this.owned[i]) return; this.slot = i; this.onSlot(); }
  /** Next or previous thing you actually own. */
  cycle(d: number) { for (let i = 1; i < 7; i++) { const n = (this.slot + d * i + 70) % 7; if (this.owned[n]) return this.pick(n); } }
  private turn(dy: number, dp: number) { this.yaw += dy; if (this.yaw > Math.PI) this.yaw -= Math.PI * 2; if (this.yaw < -Math.PI) this.yaw += Math.PI * 2; this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch + dp)); }
  is(a: Action) { const c = this.s.keys[a]; return this.down.has(c) || this.tapped.has(c); }

  /** Read the gamepad once per frame. */
  poll(dt: number) {
    const g = navigator.getGamepads?.().find(p => p && p.connected && p.mapping === 'standard') ?? null; this.padMx = this.padMz = 0; this.padBtn = 0; if (!g) { this.padPrev = []; return; } const b = g.buttons.map(x => x.pressed || x.value > .4); if (this.playing) b.forEach((on, i) => { if (!on) this.padOld[i] = 0; else if (this.padOld[i]) b[i] = false; }); const hit = (i: number) => !!b[i] && !this.padPrev[i]; if (b.some(x => x)) this.onFirst();
    const dead = (x: number, y: number): [number, number] => { const l = Math.hypot(x, y); if (l < .16) return [0, 0]; const k = Math.min(1, (l - .16) / .8) / l; return [x * k, y * k]; }; const [lx, ly] = dead(g.axes[0] ?? 0, g.axes[1] ?? 0), [rx, ry] = dead(g.axes[2] ?? 0, g.axes[3] ?? 0); if (lx || ly || rx || ry || b.some(x => x)) this.padUsed = true;
    if (this.playing) {
      this.padMx = lx; this.padMz = ly; const cv = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 1.7), k = 3.4 * this.s.pad * dt * this.zoom; this.turn(-cv(rx) * k, -cv(ry) * k * .75 * (this.s.invert ? -1 : 1)); if (hit(10)) this.padSprint = !this.padSprint; if (Math.hypot(lx, ly) < .3) this.padSprint = false;
      const map: [number, number][] = [[0, BT.jump], [2, BT.grab], [7, BT.use], [6, BT.aim], [3, BT.emote], [1, BT.reload]]; for (const [i, v] of map) { if (b[i]) this.padBtn |= v; if (hit(i)) this.padTap |= v; } if (this.padSprint) this.padBtn |= BT.sprint; if (hit(5) || hit(15)) this.cycle(1); if (hit(4) || hit(14)) this.cycle(-1); if (hit(12)) this.pick(0); if (hit(13)) this.pick(1); if (hit(11)) this.show(); if (hit(9)) this.onPause();
    } else { this.navT -= dt; const dir = b[12] || ly < -.6 ? 'up' : b[13] || ly > .6 ? 'down' : b[14] || lx < -.6 ? 'left' : b[15] || lx > .6 ? 'right' : null; if (!dir) this.navT = 0; else if (this.navT <= 0) { this.navT = this.navT === 0 ? .32 : .16; this.onNav(dir); } if (hit(0)) this.onNav('ok'); if (hit(1) || hit(9)) this.onNav('back'); }
    this.padPrev = b;
  }
  /** Buttons that went down while your hands were in the water: they mean nothing until they have been let go. */ private soaked = 0;
  /** One fixed input tick. Taps shorter than a tick still count. */
  take(): Omit<Input, 'seq' | 'vt'> {
    let buttons = 0, mx = 0, mz = 0; if (this.playing) { const f = (a: Action, v: number) => { if (this.is(a)) buttons |= v; }; f('jump', BT.jump); f('sprint', BT.sprint); f('grab', BT.grab); f('use', BT.use); f('aim', BT.aim); f('emote', BT.emote); f('reload', BT.reload); buttons |= this.padBtn | this.padTap; mx = (this.is('right') ? 1 : 0) - (this.is('left') ? 1 : 0) + this.padMx; mz = (this.is('back') ? 1 : 0) - (this.is('fwd') ? 1 : 0) + this.padMz; /* forward is -z, as in stepMove */ const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; } }
    const B = BT.use | BT.aim | BT.reload; if (this.stowed) this.soaked = B; else this.soaked &= buttons; buttons &= ~this.soaked; this.padTap = 0; this.tapped.clear(); return { buttons, mx, mz, yaw: this.yaw, pitch: this.pitch, slot: this.slot };
  }
}
