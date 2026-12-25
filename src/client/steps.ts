// Feet, and arms in the water. One clock moves the picture and makes the noise, so a step is heard on the frame it is seen.
import { strike } from './foley.ts'; import { eight, Gait } from './gfx/motion.ts';
/** What a foot, or a hand in the water, just did. */
export interface Tread { /** heel comes down, toe pushes off, land is both feet after a drop, stroke is an arm in the water. */ part: 'heel' | 'toe' | 'land' | 'stroke'; surf: number; /** 0 dry to 1 soaked, for sand and stone near the sea. */ wet: number; side: -1 | 1; /** How fast the foot came down, metres a second: this alone decides how loud it is. */ hit: number; /** 0 to 1: how much what you carry is thrown about. */ rattle: number; loud: number; pitch: number; /** Nothing above this many hertz. */ cut: number }
export interface Feet { x: number; y: number; z: number; yaw: number; ground: boolean; swim: boolean; /** Deep enough that the arms are out in the water, even with a foot on the ground. */ wet?: boolean; vy: number; /** Aiming is this game's way of being careful. */ aim: boolean }
export type Probe = (x: number, z: number, y: number) => { surf: number; wet: number };
/** No two footfalls closer than this, whatever happens. */
const REST = .2, QUARTER = Math.PI / 4, clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x;
/** Which footfall came last, counted from the start of the walk. The foot comes down at the bottom of the eight. */
const fall = (ph: number) => Math.floor((ph - QUARTER * 3) / Math.PI), at = (n: number) => n * Math.PI + QUARTER * 3;

export class Steps {
  gait = new Gait(); /** Metres a second over the ground, as the feet see it. */ speed = 0; /** Where in a swimming stroke: 0 reach, a quarter catch, half push, three quarters glide. */ stroke = 0; private lx = NaN; private lz = 0; private since = 9; private still = 9; private air = 0; private drop = 0; private skip = true; private last = 1; private strokeSide: -1 | 1 = 1; private vx = 0; private vz = 0; /** How hard you have just sped up, braked or turned, dying away. */ private jerk = 0;
  get ph() { return this.gait.ph; }
  constructor() { this.gait.ph = QUARTER; }
  update(dt: number, m: Feet, probe: Probe): Tread[] {
    const out: Tread[] = []; if (!(this.lx === this.lx)) { this.lx = m.x; this.lz = m.z; } const dx = m.x - this.lx, dz = m.z - this.lz, h = Math.min(dt, .05), d = Math.min(Math.hypot(dx, dz), 10 * h); this.lx = m.x; this.lz = m.z; if (dt <= 0) return out; this.since += dt; const v = d / h; this.speed += (v - this.speed) * (1 - Math.exp(-dt * 14)); { const w = d / (Math.hypot(dx, dz) || 1) / h, k = 1 - Math.exp(-dt * 14), ax = (dx * w - this.vx) * k, az = (dz * w - this.vz) * k; this.vx += ax; this.vz += az; this.jerk = Math.max(Math.hypot(ax, az) / h, this.jerk * Math.exp(-dt * 5)); }
    if (m.swim) { this.air = this.drop = 0; this.skip = true; const s0 = this.stroke; this.stroke += h * (.42 + Math.min(this.speed, 5) * .1); if (s0 % 1 < .25 && this.stroke % 1 >= .25) { this.strokeSide = -this.strokeSide as 1 | -1; out.push({ part: 'stroke', surf: 4, wet: 1, side: this.strokeSide, hit: 0, rattle: 0, loud: clamp(.28 + this.speed * .13, .28, 1), pitch: this.wander(), cut: 4200 + this.speed * 1600 }); } if (this.stroke > 64) this.stroke -= 64; return out; }
    if (m.wet) this.stroke = (this.stroke + h * .42) % 64; /* treading water, without a splash */
    if (!m.ground) { this.air += dt; this.drop = Math.max(this.drop, -m.vy); if (this.air > .12) return out; } else {
      const fell = this.drop, was = this.air; this.air = this.drop = 0; if (was > .12 && fell > 2.2 && this.since >= REST) { this.gait.ph = at(fall(this.ph)) + Math.PI / 2; this.skip = true; this.since = 0; this.still = 0; out.push(this.tread('land', m, 0, 0, fell, 1, 5200 + fell * 500, probe)); return out; }
    }
    // Standing still: put the foot down that was in the air, then get ready to set off with half a step.
    if (v < .4) { this.still += dt; if (this.still > .1) { const n = fall(this.ph), done = (this.ph - at(n)) / Math.PI; if (this.still - dt <= .1 && done > .55 && this.since >= REST) { this.gait.ph = at(n + 1) + .01; this.skip = true; this.since = 0; out.push(this.tread('heel', m, 0, 0, .5, 1, 3200, probe)); } else { const to = at(n) + Math.PI / 2; this.gait.ph += (to - this.ph) * (1 - Math.exp(-dt * 9)); this.skip = true; } } return out; }
    this.still = 0; const p0 = this.ph, n0 = fall(p0), toe = at(n0) + Math.PI * .3, l = Math.hypot(dx, dz) || 1, lead = Math.min(.2, v * .05); this.gait.walk(d, clamp((v - 5) / 2.6, 0, 1)); const p1 = p0 + (this.ph >= p0 ? this.ph - p0 : 0), hit = (.3 + .28 * v) * (m.aim ? .7 : 1) /* a quicker step swings the foot higher, and it drops from there */, cut = 1700 + 1500 * v;
    if (!this.skip && p0 < toe && p1 >= toe) { this.skip = true; out.push(this.tread('toe', m, 0, 0, hit, .45 + .25 * clamp((v - 5) / 3, 0, 1), cut * 1.15, probe)); }
    if (fall(p1) > n0) { this.skip = this.since < REST; if (!this.skip) { this.since = 0; out.push(this.tread('heel', m, dx / l * lead, dz / l * lead, hit, 1, cut, probe)); } }
    return out;
  }
  private tread(part: Tread['part'], m: Feet, ox: number, oz: number, hit: number, part1: number, cut: number, probe: Probe): Tread {
    const side: -1 | 1 = part === 'land' ? 1 : fall(this.ph) % 2 ? -1 : 1, o = part === 'land' ? 0 : .11 * side, g = probe(m.x + ox + Math.cos(m.yaw) * o, m.z + oz - Math.sin(m.yaw) * o, m.y); return { part, surf: g.surf, wet: g.wet, side, hit, rattle: clamp(.05 + .028 * this.speed + .012 * this.jerk + (part === 'land' ? .2 + .05 * hit : 0), 0, 1), loud: strike(hit) * part1, pitch: this.wander(), cut: cut * (.88 + Math.random() * .24) };
  }
  /** Up to four percent either way, and never the same twice. */
  private wander() { let p = 1; do p = .96 + Math.random() * .08; while (Math.abs(p - this.last) < .006); return this.last = p; }
}
export { eight };
