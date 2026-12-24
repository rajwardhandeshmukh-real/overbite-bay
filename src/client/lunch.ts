// Lunch Break: the pause menu, laid out on the lid of the crew's cooler box. Everything you can choose is something you can pick up.
import { h, money, type Kid } from './dom.ts';
import { bars, boxBody, boxLid, boxLidIn, can, cap, crab, crumb, flask, hook, ITEMS, lid, pull, sandwich, slip, spinner, tin, tray } from './lunchart.ts';
import { clock, Crumb, Fidget, Spring, Whisper } from './lunchbits.ts';
import { pin } from './dom.ts';

export type LunchSound = 'paper' | 'can' | 'box' | 'slip' | 'cap' | 'steam' | 'crumb' | 'lid' | 'fanfare' | 'shut' | 'blade' | 'tin';
export interface LunchState { online: boolean; code: string; host: boolean; lesson: boolean; face: string; title: string; since: number; caught: number; kills: number; best: number; downs: number; coins: number; earned: number }
export interface LunchActs { play(): void; room(): void; guide(): void; settings(): void; fish(): void; awards(): void; look(): void; lesson(): void; leave(): void; quit(): void; sound(n: LunchSound, level?: number, rate?: number): void; /** Somebody found it. */ found(): void }
const W = 1180, H = 700, TITLE = 'Certified Snack Thief', CONF = ['#ff2e8a', '#35e8ff', '#b6ff2e', '#ffd21f', '#f4efe0'];
interface Card { box: HTMLElement; e: HTMLElement; sh: HTMLElement | null; r: number; up: Spring; rx: Spring; ry: Spring; rz: Spring; hot: boolean; down: boolean; mx: number; my: number; deep: number; rest: boolean; drop: number; tall: number }
interface Bit { x: number; y: number; vx: number; vy: number; t: number; life: number; r: number; k: 0 | 1 | 2; c: string; a: number; s: number }
/** Where the crab's tune has a note worth opening your mouth for, in seconds from the first one. The clip `lunch.fanfare` sings the same ones. */
export const SUNG = [1.6, 1.8, 2, 2.4, 2.6, 2.8, 3.2, 3.6, 3.8, 4] as const;

export class Lunch {
  el: HTMLElement; private table: HTMLElement; private cards: Card[] = []; private A: LunchActs; private s: LunchState; private calm = matchMedia('(prefers-reduced-motion: reduce)').matches; private last = 0; private rows = new Map<string, HTMLElement>(); private texts = new Map<string, HTMLElement>(); private sheet: HTMLCanvasElement; private bits: Bit[] = []; private crumb = new Crumb(); private whisper = new Whisper(); private onPull = false; private spin = new Fidget(); private blades!: HTMLElement; private party = -1; private boxE!: HTMLElement; private px = new Spring(90, 16); private py = new Spring(90, 16); private mx = 0; private my = 0; private notes = 0; private capUp = new Spring(300, 11); private capE!: HTMLElement; private face!: HTMLImageElement; private alive = false;
  constructor(A: LunchActs, s: LunchState) {
    this.A = A; this.s = s; const T = this.table = h('div', 'lb-table', null, h('div', 'lb-lid', null, lid())); this.sheet = h('canvas', 'lb-fx', { width: W, height: H });
    /* the sandwich comes first in the page, so that it is the first thing a keyboard or a controller reaches */
    this.card('sand', 360, 520, 460, 164, -1.2, sandwich(), 'Back to work', () => A.play(), 'paper', 7, [h('b', '', null, 'Back to work'), h('span', '', null, 'Egg. Probably')]);
    this.lunchbox(T); this.tackle(T); this.soda(); this.receipt(); this.props(T); T.append(this.sheet);
    this.el = h('div', 'lunch', { role: 'dialog', 'aria-label': 'Lunch break' }, T); this.el.addEventListener('pointermove', e => { this.mx = e.clientX / innerWidth * 2 - 1; this.my = e.clientY / innerHeight * 2 - 1; }); this.update(s);
  }
  // ---------------------------------------------------------------- things on the lid
  private card(cls: string, x: number, y: number, w: number, hh: number, turn: number, pic: Kid, name: string, act: () => void, snd: LunchSound, deep: number, kids: Kid = null, into: HTMLElement = this.table, flat = false): Card {
    const e = h('button', `lb-card lb-${cls}`, { 'data-k': name, onclick: () => { this.A.sound(snd, 1, .86); act(); } }, pic, kids), sh = flat ? null : h('i', 'lb-sh'), box = h('div', `lb-at lb-at-${cls}`, { style: `left:${x}px;top:${y}px;width:${w}px;height:${hh}px` }, sh, e);
    const c: Card = { box, e, sh, r: turn, up: new Spring(280, 17), rx: new Spring(210, 13), ry: new Spring(210, 13), rz: new Spring(170, 9), hot: false, down: false, mx: 0, my: 0, deep, rest: false, drop: this.cards.length, tall: flat ? 14 : 22 }; c.up.x = this.calm ? 0 : flat ? 0 : 1.6; this.cards.push(c); into.append(box);
    const on = () => { if (c.hot) return; c.hot = true; c.rest = false; this.wake(); if (!this.calm) c.rz.v += (Math.random() < .5 ? -1 : 1) * 26; this.A.sound(snd, .75, .95 + Math.random() * .1); }, off = () => { c.hot = c.down = false; c.mx = c.my = 0; this.wake(); };
    e.addEventListener('pointerenter', on); e.addEventListener('pointerleave', () => { if (document.activeElement !== e || !e.matches(':focus-visible')) off(); }); e.addEventListener('focus', () => { if (e.matches(':focus-visible') || this.el?.parentElement?.classList.contains('nav')) on(); }); e.addEventListener('blur', off); e.addEventListener('pointerdown', () => { c.down = true; this.wake(); }); e.addEventListener('pointerup', () => { c.down = false; });
    e.addEventListener('pointermove', v => { const r = box.getBoundingClientRect(); c.mx = Math.max(-1, Math.min(1, (v.clientX - r.x) / r.width * 2 - 1)); c.my = Math.max(-1, Math.min(1, (v.clientY - r.y) / r.height * 2 - 1)); }); return c;
  }
  private text(k: string, el: HTMLElement) { this.texts.set(k, el); return el; }
  private lunchbox(T: HTMLElement) {
    this.boxE = h('div', 'lb-box', null, h('div', 'lb-body', null, boxBody()), h('div', 'lb-crabby', null, h('div', '', null, crab())), h('div', 'lb-front', null, boxBody()), h('div', 'lb-hinge', null, h('div', 'lb-top', null, boxLid(), h('h2', '', null, 'Lunch break')), h('div', 'lb-under', null, boxLidIn())), h('div', 'lb-prize', { role: 'status' }, h('b', '', null, TITLE), h('span', '', null, 'It is on your staff badge now'))); T.append(this.boxE);
  }
  private tackle(T: HTMLElement) {
    const box = h('div', 'lb-tray', null, h('i', 'lb-sh'), tray()), A = this.A; T.append(box); this.face = h('img', 'lb-face', { alt: '' });
    const bay = (i: number, name: string, pic: Kid, act: () => void) => { const t = this.text(name, h('b', '', null, name)); return this.card('bay', 20 + (i % 3) * 146, 18 + Math.floor(i / 3) * 134, 138, 126, 0, h('span', 'lb-pic', null, pic), name, act, 'box', 0, t, box, true); };
    bay(0, 'How to play', ITEMS.guide(), () => A.guide()); bay(1, 'Settings', ITEMS.settings(), () => A.settings()); bay(2, 'Fish file', ITEMS.fish(), () => A.fish()); bay(3, 'Achievements', h('span', 'lb-pins', null, pin('fish', 42), pin('star', 42), pin('slot', 42)), () => A.awards()); bay(4, 'Staff badge', h('span', 'lb-badge', null, this.face), () => A.look()); const l = bay(5, 'Repeat the lesson', ITEMS.lesson(), () => A.lesson()); l.e.dataset.k = 'lesson';
  }
  private soda() {
    const ring = h('span', 'lb-pull', null, pull()); ring.addEventListener('pointerenter', () => { this.onPull = true; ring.classList.add('on'); this.A.sound('can', .4, 1.5); }); ring.addEventListener('pointerleave', () => { this.onPull = false; ring.classList.remove('on'); });
    const c = this.card('can', 190, 78, 136, 252, 2.5, can(), 'Invite friends', () => this.A.room(), 'can', 5, [ring, this.text('room', h('b', '', null, 'Invite friends')), this.text('code', h('span', '', null, ''))]); c.e.dataset.k = 'room'; c.tall = 30;
  }
  private receipt() {
    const line = (k: string, name: string) => { const v = h('dd', '', null, ''); this.rows.set(k, v); return [h('dt', '', null, name), v]; }, P = h('div', 'lb-slip', null, h('i', 'lb-sh'), slip(252, 520), h('div', 'lb-print', null, h('strong', '', null, 'OVERBITE BAY'), h('em', '', null, 'Bait, tackle, regrets'), h('dl', '', null, line('time', 'Time at work'), line('caught', 'Fish caught'), line('kills', 'Finished off'), line('best', 'Best sale'), line('downs', 'Naps on the floor'), line('earned', 'Brought in')), h('dl', 'sum', null, line('coins', 'Crew money')), bars(), h('em', '', null, 'No refunds. No returns.'), h('em', '', null, 'No questions about the smell.')));
    this.table.append(h('div', 'lb-at', { style: 'left:882px;top:34px;width:252px;height:520px' }, P)); const l = this.card('stub', 884, 556, 122, 84, 1.6, null, 'Save and leave', () => this.A.leave(), 'slip', 3, this.text('leave', h('b', '', null, 'Save and leave'))); l.e.dataset.k = 'leave'; this.card('stub', 1010, 554, 122, 84, -1.2, null, 'Quit to desktop', () => this.A.quit(), 'slip', 3, h('b', '', null, 'Quit to desktop'));
  }
  private props(T: HTMLElement) {
    const f = h('button', 'lb-flask', { 'data-k': 'flask', 'aria-label': 'Flask', onclick: () => this.puff() }, h('i', 'lb-sh'), flask(), this.capE = h('span', 'lb-cap', null, cap())); T.append(f); f.addEventListener('pointerenter', () => this.A.sound('cap', .45, 1.2));
    this.blades = h('span', 'lb-blades', null, spinner()); const sp = h('button', 'lb-spin', { 'data-k': 'spinner', 'aria-label': 'Spinner', onclick: () => { this.spin.flick(17); this.A.sound('blade', 1, .8); this.wake(); } }, h('i', 'lb-sh'), h('span', 'lb-hook', null, hook()), this.blades); let ox = 0, oy = 0; T.append(sp);
    sp.addEventListener('pointermove', e => { if (ox || oy) { const r = sp.getBoundingClientRect(), x = e.clientX - r.x - r.width / 2, y = e.clientY - r.y - r.height / 2, d = Math.max(18, Math.hypot(x, y)); this.spin.flick((x * (e.clientY - oy) - y * (e.clientX - ox)) / (d * d) * 2.2); this.wake(); } ox = e.clientX; oy = e.clientY; }); sp.addEventListener('pointerleave', () => { ox = oy = 0; });
    T.append(h('div', 'lb-note', null, 'The fish do not stop while this is open. They are not in a union.')); const t = h('div', 'lb-tin', null, h('i', 'lb-sh'), tin()); t.addEventListener('pointerdown', () => { this.A.sound('tin', .7, .95 + Math.random() * .1); t.animate([{ transform: 'rotate(-7deg)' }, { transform: 'rotate(-10deg) translateY(-3px)' }, { transform: 'rotate(-7deg)' }], 160); }); T.append(t);
    const c = h('span', 'lb-crumb', null, crumb()); c.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (this.party >= 0) return; const n = this.crumb.tap(performance.now()); c.className = 'lb-crumb n' + n; this.A.sound('crumb', .6 + n * .15, [1, 1.26, 1.5][n - 1]); if (n === 3) this.celebrate(); }); T.append(c);
  }
  // ---------------------------------------------------------------- what the numbers say
  update(s: LunchState) {
    this.s = s; const set = (e: HTMLElement | undefined, t: string) => { if (e && e.textContent !== t) e.textContent = t; }, R = (k: string, t: string) => set(this.rows.get(k), t);
    R('time', clock((performance.now() - s.since) / 1000)); R('caught', String(s.caught)); R('kills', String(s.kills)); R('best', money(s.best)); R('downs', String(s.downs)); R('earned', money(s.earned)); R('coins', money(s.coins)); set(this.texts.get('room'), s.online ? 'Room and crew' : 'Invite friends'); set(this.texts.get('code'), s.code ? `Code ${s.code}` : s.online ? '' : 'Mac or Windows'); set(this.texts.get('leave'), s.host ? 'Save and leave' : 'Leave the room'); set(this.texts.get('Repeat the lesson'), s.lesson ? 'Skip the lesson' : 'Repeat the lesson'); if (this.face.getAttribute('src') !== s.face) this.face.src = s.face; this.boxE.classList.toggle('won', !!s.title);
  }
  /** On the page: start moving, and listen for a word being typed. */
  open() { if (this.alive) return; this.alive = true; this.fit(); addEventListener('keydown', this.typed); addEventListener('resize', this.fit); this.last = performance.now(); requestAnimationFrame(this.tick); }
  private close() { this.alive = false; removeEventListener('keydown', this.typed); removeEventListener('resize', this.fit); }
  private typed = (e: KeyboardEvent) => { if (this.party < 0 && this.whisper.key(e.key, this.onPull)) this.celebrate(); };
  private fit = () => { const k = Math.min(1.35, innerWidth / (W + 170), innerHeight / (H + 104)); this.table.style.setProperty('zoom', k.toFixed(4)); };
  private wake() { for (const c of this.cards) if (c.hot) c.rest = false; }
  // ---------------------------------------------------------------- steam, confetti and a crab
  private puff() { this.capUp.v += this.calm ? 0 : 420; this.A.sound('cap'); this.A.sound('steam'); for (let i = 0; i < (this.calm ? 4 : 13); i++) this.bits.push({ x: 104 + (Math.random() - .5) * 34, y: 74, vx: (Math.random() - .5) * 26, vy: -34 - Math.random() * 46, t: -i * .045, life: 1.5 + Math.random() * .9, r: 9 + Math.random() * 9, k: 0, c: '', a: Math.random() * 6, s: 1 }); }
  private burst(n: number, x: number, y: number) { for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 1.9, v = 240 + Math.random() * 520; this.bits.push({ x: x + (Math.random() - .5) * 200, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: -Math.random() * .12, life: 2.4 + Math.random() * 1.4, r: 4 + Math.random() * 5, k: 1, c: CONF[i % 5]!, a: Math.random() * 6, s: (Math.random() - .5) * 18 }); } }
  private celebrate() { this.party = 0; this.notes = 0; this.boxE.classList.add('rattle'); this.A.sound('lid'); this.A.found(); }
  private act(dt: number) {
    const was = this.party, t = this.party = was + dt, at = (s: number) => was < s && t >= s, C = this.boxE.classList; if (at(.42)) { C.remove('rattle'); C.add('open'); this.burst(this.calm ? 0 : 130, 590, 128); } if (at(.62)) C.add('up'); if (at(1.12)) C.add('cool'); if (at(1.25)) { C.add('sing'); this.A.sound('fanfare'); }
    const N = 1.25 + (SUNG[this.notes] ?? 99); if (this.notes < SUNG.length && t >= N) { this.notes++; if (!this.calm) this.bits.push({ x: 590 + (this.notes % 2 ? 90 : -90), y: 74, vx: (this.notes % 2 ? 1 : -1) * (24 + Math.random() * 30), vy: -48, t: 0, life: 1.5, r: 15, k: 2, c: CONF[this.notes % 4]!, a: 0, s: 0 }); C.remove('mouth'); void this.boxE.offsetWidth; C.add('mouth'); } if (at(2.1)) { C.add('prize'); if (!this.calm) this.burst(60, 590, 120); }
    if (at(6.5)) C.remove('sing', 'mouth'); if (at(6.8)) C.remove('up'); if (at(7.3)) { C.remove('open', 'cool'); this.A.sound('shut'); } if (at(9)) { C.remove('prize'); this.party = -1; C.add('won'); }
  }
  private paint(dt: number) {
    const c = this.sheet.getContext('2d'); if (!c) return; c.clearRect(0, 0, W, H); for (const b of this.bits) { b.t += dt; if (b.t < 0) continue; const u = b.t / b.life; if (u >= 1) continue; if (b.k === 0) { b.vx += Math.sin(b.a + b.t * 3) * 34 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy *= 1 - dt * .5; const r = b.r * (1 + u * 2.1), g = c.createRadialGradient(b.x, b.y, 0, b.x, b.y, r), a = .5 * Math.sin(Math.PI * Math.min(1, u * 1.15 + .06)); g.addColorStop(0, `rgba(232,236,232,${Math.max(0, a).toFixed(3)})`); g.addColorStop(1, 'rgba(232,236,232,0)'); c.fillStyle = g; c.beginPath(); c.arc(b.x, b.y, r, 0, 7); c.fill(); }
      else if (b.k === 1) { b.vy += 760 * dt; b.vx *= 1 - dt * 1.3; b.vy *= 1 - dt * .9; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.s * dt; c.save(); c.translate(b.x, b.y); c.rotate(b.a * .4); c.scale(1, Math.cos(b.a)); c.globalAlpha = Math.min(1, (1 - u) * 4); c.fillStyle = b.c; c.fillRect(-b.r, -b.r * .55, b.r * 2, b.r * 1.1); c.restore(); } else { b.x += b.vx * dt; b.y += b.vy * dt; c.globalAlpha = Math.min(1, (1 - u) * 2.5); c.fillStyle = b.c; c.strokeStyle = '#15191a'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(b.x, b.y, 8, 6, -.4, 0, 7); c.rect(b.x + 5, b.y - 26, 4, 25); c.fill(); c.globalAlpha = 1; } }
    this.bits = this.bits.filter(b => b.t < b.life);
  }
  private tick = (now: number) => {
    if (!this.el.isConnected) { this.close(); return; } const dt = Math.min(.05, (now - this.last) / 1000); this.last = now; const q = this.calm ? 0 : 1; this.px.step(this.mx * q, dt); this.py.step(this.my * q, dt); this.table.style.transform = this.calm ? '' : `perspective(1500px) rotateX(${(-this.py.x * 1.1).toFixed(3)}deg) rotateY(${(this.px.x * 1.4).toFixed(3)}deg)`;
    for (const c of this.cards) { if (c.drop > 0) { c.drop -= dt * 34; continue; } if (c.rest) continue; const on = c.hot ? c.down ? .35 : 1 : 0, a = c.up.step(on, dt), b = c.rx.step(c.hot ? -c.my * 9 * q : 0, dt), d = c.ry.step(c.hot ? c.mx * 11 * q : 0, dt), e = c.rz.step(0, dt), up = c.up.x * c.tall; c.e.style.transform = `perspective(900px) translate3d(0,${(-up * .55).toFixed(2)}px,${up.toFixed(2)}px) rotateX(${c.rx.x.toFixed(2)}deg) rotateY(${c.ry.x.toFixed(2)}deg) rotate(${(c.r + c.rz.x).toFixed(3)}deg)`; if (c.sh) { c.sh.style.transform = `translate(${(6 + up * .6).toFixed(1)}px,${(9 + up * .9).toFixed(1)}px) rotate(${c.r}deg) scale(${(1 + up * .0012).toFixed(3)})`; c.sh.style.opacity = (.62 - Math.max(0, Math.min(1.6, c.up.x)) * .2).toFixed(3); } c.rest = a && b && d && e && !c.hot; }
    const n = this.spin.v ? this.spin.step(dt) : 0; if (this.spin.v || n) this.blades.style.transform = `rotate(${(this.spin.a * 57.2958 % 360).toFixed(2)}deg)`; if (n) this.A.sound('blade', Math.min(1, .3 + Math.abs(this.spin.v) * .03), .8 + Math.min(1, Math.abs(this.spin.v) / 40) * .7);
    if (!this.capUp.step(0, dt) || this.capUp.x) this.capE.style.transform = `translateY(${Math.min(0, -this.capUp.x).toFixed(1)}px) rotate(${(this.capUp.x * .5).toFixed(2)}deg)`; if (this.party >= 0) this.act(dt); if (this.bits.length) { this.paint(dt); if (!this.bits.length) this.sheet.getContext('2d')?.clearRect(0, 0, W, H); } const T = this.rows.get('time'), txt = clock((performance.now() - this.s.since) / 1000); if (T && T.textContent !== txt) T.textContent = txt; requestAnimationFrame(this.tick);
  };
}
