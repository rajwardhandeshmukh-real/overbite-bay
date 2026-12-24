// The parts of the Lunch Break table that are only arithmetic.
/** A weight on a spring. `step` says when it has come to rest. */
export class Spring {
  x: number; v = 0; k: number; c: number;
  constructor(k = 240, c = 16, x = 0) { this.k = k; this.c = c; this.x = x; }
  step(to: number, dt: number): boolean { let t = Math.min(.1, dt); while (t > 0) { const h = Math.min(t, 1 / 120); this.v += (this.k * (to - this.x) - this.c * this.v) * h; this.x += this.v * h; t -= h; } if (Math.abs(to - this.x) < .002 && Math.abs(this.v) < .02) { this.x = to; this.v = 0; return true; } return false; }
}
/** Three goes at a crumb, not too far apart. Returns how many that makes. */
export class Crumb { private n = 0; private last = -1e9; tap(now: number): number { this.n = now - this.last < 3500 && this.n < 3 ? this.n + 1 : 1; this.last = now; return this.n; } }
export const WORD = 'snack';
/** Listens for the word, but only while the pointer rests on the ring pull. */
export class Whisper { private s = ''; key(k: string, on: boolean): boolean { if (!on) { this.s = ''; return false; } if (k.length !== 1) return false; this.s = (this.s + k.toLowerCase()).slice(-WORD.length); if (this.s !== WORD) return false; this.s = ''; return true; } }
/** A lure on a swivel. Angles in radians; three blades. Returns how many blades went past. */
export class Fidget { a = 0; v = 0; flick(v: number) { this.v = Math.max(-40, Math.min(40, this.v + v)); } step(dt: number): number { const was = Math.floor(this.a / 2.0944); this.a += this.v * dt; this.v *= Math.exp(-dt * .34); this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), dt * .9); return Math.abs(Math.floor(this.a / 2.0944) - was); } }
export const clock = (sec: number) => { const s = Math.max(0, Math.floor(sec)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, p = (n: number) => String(n).padStart(2, '0'); return h ? `${h}:${p(m)}:${p(s % 60)}` : `${m}:${p(s % 60)}`; };
