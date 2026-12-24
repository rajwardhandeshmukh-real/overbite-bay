// The score of Overbite Bay. Original music, written for this game.
// Every tune is built on one six-note figure, the Teeth: up a fourth, down a step, up a third, then two steps back down (a zigzag, like a bite mark).
//   sol DO ti RE la SOL in the sunny places, with a flattened sixth where things are after you.
// Melodies are written as text: pitch + length (w h q e s, u and t are the long and short of a triplet, "." adds half),
// "-" holds the note before, "r" rests, "/" slides in, "'" is short, ">" leans, "," is soft, "*" rolls. Bars must add up or it throws.
import { DRUM, INST, SR, Rng, amp, body, clamp, db, eq, hash, rotary, spring, squash, trem, warm, type Drum, type Fx, type Hit, type Inst, type Mix, type Track } from './synth.ts';

export type TuneName = 'menu' | 'key' | 'cove' | 'rock' | 'boss1' | 'boss2' | 'boss3' | 'victory';
export const TUNES: readonly TuneName[] = ['menu', 'key', 'cove', 'rock', 'boss1', 'boss2', 'boss3', 'victory'];
export interface Note { b: number; d: number; m: number; v: number; from: number; tie?: boolean }
export interface Chord { b: number; d: number; name: string; root: number; pcs: number[]; bass: number }
interface PartOpt { pan?: number; rev?: number; dly?: number; heat?: boolean; late?: number; lead?: boolean; fx?: () => Fx[]; /** Played twice, once at each side. */ twice?: number }
export interface Part extends PartOpt { name: string; inst: string; rel: number; notes: Note[] }

const PC: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }, LEN: Record<string, number> = { w: 4, h: 2, q: 1, e: .5, s: .25, u: 2 / 3, t: 1 / 3 };
const QUAL: Record<string, number[]> = { '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], '6': [0, 4, 7, 9], m6: [0, 3, 7, 9], '9': [0, 4, 7, 10, 2], add9: [0, 4, 7, 2], m7b5: [0, 3, 6, 10], dim7: [0, 3, 6, 9], '7b5': [0, 4, 6, 10], madd9: [0, 3, 7, 2], sus: [0, 5, 7], '7sus': [0, 5, 7, 10], '7b9': [0, 4, 7, 10, 1] };
const mod = (a: number, n = 12) => ((a % n) + n) % n;
const near = (pc: number, lo: number) => lo + mod(pc - lo);

export class Score {
  name: TuneName; bpm: number; beats: number; bars: number; key: string; swing: number; form: [string, number][]; lufs: number; air: number; wide: number; seed: number; room: Mix['room']; echo: number; echoGain: number;
  chords: Chord[] = []; parts = new Map<string, Part>();
  constructor(o: { name: TuneName; bpm: number; beats?: number; key: string; swing?: number; form: [string, number][]; lufs?: number; air?: number; wide?: number; room?: Partial<Mix['room']>; echo?: number; echoGain?: number }) {
    this.name = o.name; this.bpm = o.bpm; this.beats = o.beats ?? 4; this.key = o.key; this.swing = o.swing ?? .5; this.form = o.form; this.bars = o.form.reduce((s, f) => s + f[1], 0); this.lufs = o.lufs ?? -17; this.air = o.air ?? 1.5; this.wide = o.wide ?? 1; this.seed = hash(o.name);
    this.room = { sec: 1.6, size: 1, damp: .35, pre: .018, gain: .5, ...o.room }; this.echo = o.echo ?? .75; this.echoGain = o.echoGain ?? .5;
  }
  get seconds() { return this.bars * this.beats * 60 / this.bpm; }
  /** First bar of a section. */
  at(section: string) { let b = 0; for (const [n, l] of this.form) { if (n === section) return b; b += l; } throw new Error(`${this.name}: no section ${section}`); }
  /** Beats to seconds, with the swing. */
  sec(b: number) { const k = Math.floor(b + 1e-6), p = Math.max(0, b - k), s = this.swing; return (k + (p < .5 ? p * 2 * s : s + (p - .5) * 2 * (1 - s))) * 60 / this.bpm; }
  ch(text: string) {
    const bars = text.split('|').map(x => x.trim()).filter(Boolean); if (bars.length !== this.bars) throw new Error(`${this.name}: ${bars.length} bars of chords for ${this.bars}`);
    bars.forEach((bar, i) => { const c = bar.split(/\s+/), d = this.beats / c.length; c.forEach((name, k) => { const m = /^([A-G])([#b]?)([^/]*)(?:\/([A-G])([#b]?))?$/.exec(name), q = m && QUAL[m[3]!]; if (!m || !q) throw new Error('chord ' + name); const pc = (l: string, a: string) => mod(PC[l.toLowerCase()]! + (a === '#' ? 1 : a === 'b' ? -1 : 0)), root = pc(m[1]!, m[2]!); this.chords.push({ b: i * this.beats + k * d, d, name, root, pcs: q.map(x => mod(root + x)), bass: m[4] ? pc(m[4], m[5]!) : root }); }); }); return this;
  }
  chordAt(b: number) { let r = this.chords[0]!; for (const c of this.chords) if (c.b <= b + 1e-6) r = c; else break; return r; }
  part(name: string, inst: string, rel: number, o: PartOpt = {}) { this.parts.set(name, { name, inst, rel, notes: [], ...o }); return this; }
  private p(name: string) { const p = this.parts.get(name); if (!p) throw new Error(`${this.name}: no part ${name}`); return p; }

  /** The same tune after dark: the sunny chords swapped one for one for gloomier ones, every note moved along with its chord, and whatever is in between bent into the minor scale. */
  dusk(home: number, bpm: number, key: string, text: string) {
    const old = this.chords; this.chords = []; this.ch(text); const now = this.chords; if (old.length !== now.length) throw new Error(`${this.name}: ${now.length} chords for ${old.length}`); this.bpm = bpm; this.key = key;
    const tone = (i: number, p: number) => { const c = old[i], n = now[i]; if (!c || !n) return -1; const k = c.pcs.indexOf(p); return k >= 0 && k < n.pcs.length ? n.pcs[k]! : p === c.bass ? n.bass : -1; }, scale: Record<number, number> = { 4: 3, 9: 8, 11: 10 };
    const move = (m: number, b: number) => { let i = 0; while (i + 1 < old.length && old[i + 1]!.b <= b + 1e-6) i++; const p = mod(m), r = mod(p - home); let to = tone(i, p); if (to < 0 && old[i + 1] && old[i + 1]!.b - b <= .5) to = tone(i + 1, p); if (to < 0) to = now[i]!.pcs.includes(p) ? p : mod(home + (scale[r] ?? r)); return m + mod(to - p + 6) - 6; };
    for (const p of this.parts.values()) if (!DRUM[p.inst]) for (const n of p.notes) { if (n.from) n.from = move(n.from, n.b); n.m = move(n.m, n.b); } return this;
  }

  /** Written-out music. */
  mel(name: string, bar: number, text: string, v = .72, up = 0) {
    const out = this.p(name).notes; let b = bar * this.beats, last: Note | null = null, vel = v, n = 0;
    for (const chunk of text.split('|')) {
      const start = b, toks = chunk.trim().split(/\s+/).filter(Boolean); if (!toks.length) continue; n++;
      for (const t of toks) {
        if (t[0] === '@') { vel = +t.slice(1) / 100; continue; }
        const m = /^(r|-|[a-g][#b]?\d)([whqesut])(\.?)([>',/*]*)$/.exec(t); if (!m) throw new Error(`${this.name} ${name}: cannot read "${t}"`);
        const d = LEN[m[2]!]! * (m[3] ? 1.5 : 1), mk = m[4]!; if (m[1] === '-') { if (last) last.d += d; } else if (m[1] === 'r') last = null;
        else {
          const w = m[1]!, midi = PC[w[0]!]! + (w[1] === '#' ? 1 : w[1] === 'b' && w.length > 2 ? -1 : 0) + 12 * (+w[w.length - 1]! + 1) + up, on = Math.abs(b - Math.round(b)) < .01, prev: Note | null = last;
          const x: Note = { b, d, m: midi, v: clamp(vel + (on ? .03 : -.03) + (mk.includes('>') ? .13 : 0) - (mk.includes(',') ? .14 : 0), .1, 1), from: mk.includes('/') && prev ? prev.m : 0 };
          if (mk.includes("'")) x.d *= .45;
          if (mk.includes('*')) { const k = Math.round(d * 60 / this.bpm * 13), e = d / k; for (let i = 0; i < k; i++) out.push({ b: b + i * e, d: e, m: midi, v: x.v * (.72 + .28 * Math.sin(Math.PI * (i + .5) / k)) * (i % 2 ? .9 : 1), from: 0, tie: i > 0 }); last = null; } else { out.push(x); last = x; }
        }
        b += d;
      }
      if (Math.abs(b - start - this.beats) > .001) throw new Error(`${this.name} ${name} bar ${bar + n}: ${(b - start).toFixed(3)} beats in "${chunk.trim()}"`); b = start + this.beats;
    }
    return this;
  }
  /** Repeats a pattern of steps over some bars. fn gets the character, the beat and the length to the next hit. */
  private steps(from: number, bars: number, pat: string, fn: (c: string, b: number, d: number) => void) {
    const P = pat.split('|').map(s => s.replace(/\s/g, '')); for (let i = 0; i < bars; i++) { const s = P[i % P.length]!, st = this.beats / s.length; for (let k = 0; k < s.length; k++) if (s[k] !== '.') { let e = k + 1; while (e < s.length && s[e] === '.') e++; fn(s[k]!, (from + i) * this.beats + k * st, (e - k) * st); } }
  }
  /** Drums: 1-9 are loudness, x is 7. Any other part name plays its own instrument. */
  hit(from: number, bars: number, pats: Record<string, string>, k = 1) { for (const [n, pat] of Object.entries(pats)) { const out = this.p(n).notes; this.steps(from, bars, pat, (c, b) => { const v = c === 'x' ? .7 : +c / 10; if (v > 0) out.push({ b, d: .25, m: 60, v: clamp(v * k, .05, 1), from: 0 }); }); } return this; }
  /** Chord tones between lo and hi, moving as little as possible from chord to chord. */
  private voices(c: Chord, lo: number, hi: number, n: number, prev: number[]) {
    const all: number[] = []; for (let m = lo; m <= hi; m++) if (c.pcs.includes(mod(m))) all.push(m); let best = all.slice(0, n), cost = 1e9; const third = c.pcs[1]!, sev = c.pcs.length > 3 ? c.pcs[3]! : -1;
    const go = (i: number, got: number[]) => { if (got.length === n) { const p = got.map(x => mod(x)); let s = p.includes(third) ? 0 : 6; if (sev >= 0 && !p.includes(sev)) s += 4; s += (n - new Set(p).size) * 2.5; for (let k = 1; k < n; k++) { const g = got[k]! - got[k - 1]!; if (g < 3) s += 2; if (g > 7) s += 2; for (let j = 0; j < k; j++) { const h = got[k]! - got[j]!; if (h === 1 || h === 13) s += 9; } } if (prev.length) got.forEach((x, k) => { s += Math.abs(x - prev[k]!) * .7; }); else s += Math.abs(got.reduce((a, b) => a + b, 0) / n - (lo + hi) / 2) * .3; if (s < cost) { cost = s; best = got; } return; } for (let k = i; k < all.length; k++) if (!got.length || all[k]! - got[got.length - 1]! < 10) go(k + 1, [...got, all[k]!]); };
    go(0, []); return best;
  }
  /** Chords in rhythm: x short, X short and strong, o held, O held and strong, m soft and short. */
  comp(name: string, from: number, bars: number, pat: string, lo: number, hi: number, n: number, v = .6) { const out = this.p(name).notes; let prev: number[] = [], last: Chord | null = null; this.steps(from, bars, pat, (c, b, d) => { const h = this.chordAt(b); if (h !== last) { prev = this.voices(h, lo, hi, n, prev); last = h; } const e = Math.min(d, h.b + h.d - b); prev.forEach((m, i) => out.push({ b, d: c === 'x' || c === 'X' ? Math.min(e, .26) : c === 'm' ? Math.min(e, .2) : e * .97, m, v: v * (c === 'X' || c === 'O' ? 1.2 : c === 'm' ? .75 : 1) * (i === n - 1 ? 1.06 : 1), from: 0 })); }); return this; }
  /** Long chords, one per change. */
  pad(name: string, from: number, bars: number, lo: number, hi: number, n: number, v = .5) { const out = this.p(name).notes; let prev: number[] = []; for (const c of this.chords) if (c.b >= from * this.beats - .01 && c.b < (from + bars) * this.beats - .01) { prev = this.voices(c, lo, hi, n, prev); for (const m of prev) out.push({ b: c.b, d: c.d, m, v, from: 0 }); } return this; }
  /** Broken chords: digits pick voices from the bottom, b is the bass note. */
  arp(name: string, from: number, bars: number, pat: string, lo: number, hi: number, n: number, v = .55, ring = 1.5) { const out = this.p(name).notes; let prev: number[] = [], last: Chord | null = null; this.steps(from, bars, pat, (c, b) => { const h = this.chordAt(b); if (h !== last) { prev = this.voices(h, lo, hi, n, prev); last = h; } const m = c === 'b' ? near(h.bass, lo - 12) : prev[Math.min(n - 1, +c)]!, on = Math.abs(b - Math.round(b)) < .01; out.push({ b, d: Math.min(ring, h.b + h.d - b + .15), m, v: v * (on ? 1.08 : .92), from: 0 }); }); return this; }
  /** Bass by numbers: 1 3 5 7 are chord tones, 8 the octave, 6 the sixth, a leans into the next chord from a semitone away. */
  bass(name: string, from: number, bars: number, pat: string, lo: number, v = .7) {
    const out = this.p(name).notes, P = pat.split('|').map(s => s.trim().split(/\s+/)); let last: Note | null = null;
    for (let i = 0; i < bars; i++) { let b = (from + i) * this.beats; const s0 = b, bar = P[i % P.length]!; for (const [ti, t] of bar.entries()) {
      const m = /^([1-8ar-])([whqesut])(\.?)('?)$/.exec(t); if (!m) throw new Error('bass ' + t); const d = LEN[m[2]!]! * (m[3] ? 1.5 : 1), c = this.chordAt(b), root = near(c.bass, lo);
      if (m[1] === '-' && last && this.chordAt(last.b) !== c && !c.pcs.includes(mod(last.m))) { last = { b, d: d * .96, m: root, v, from: 0 }; out.push(last); } else if (m[1] === '-') { if (last) last.d += d; } else if (m[1] === 'r') last = null; else {
        let n = root; const iv = (k: number) => mod((c.pcs[k] ?? c.root) - c.bass), g = m[1]!; if (g === '8') n = root + 12; else if (g === '3') n = root + (iv(1) || 12); else if (g === '5') n = root + (iv(2) || 12); else if (g === '7') n = root + (c.pcs.length > 3 ? iv(3) || 12 : mod(c.root + (c.pcs.includes(mod(c.root + 3)) ? 10 : 9) - c.bass) || 12); else if (g === '6') n = root + mod(c.root + 9 - c.bass); else if (g === 'a') { const gap = /^r([whqesut])(\.?)$/.exec(bar[ti + 1] ?? ''), nx = this.chordAt((b + d + (gap ? LEN[gap[1]!]! * (gap[2] ? 1.5 : 1) : 0)) % (this.bars * this.beats)), t = near(nx.bass, lo); n = last && last.m > t ? t + 1 : t - 1; if (n < lo - 2) n = t + 1; }
        const left = c.b + c.d - b, turn = d - left > .4 && !this.chordAt(b + left).pcs.includes(mod(n)) ? left : d; last = { b, d: m[4] ? d * .5 : turn * .96, m: n, v: v + (Math.abs(b - Math.round(b)) < .01 ? .05 : -.04), from: 0 }; out.push(last); if (turn < d) { last = { b: b + turn, d: (d - turn) * .96, m: near(this.chordAt(b + turn).bass, lo), v, from: 0 }; out.push(last); }
      }
      b += d; } if (Math.abs(b - s0 - this.beats) > .001) throw new Error(`${this.name} bass pattern ${pat}: ${b - s0} beats`); }
    return this;
  }
  /** Strumming on real string shapes. D d down strong and light, U u up, x a muted chuck. tuning is the open strings. */
  strum(name: string, from: number, bars: number, pat: string, tuning: readonly number[], v = .6) {
    const out = this.p(name).notes, r = new Rng(this.seed + from * 31 + tuning.length); let last: Chord | null = null, shape: number[] = [];
    this.steps(from, bars, pat, (c, b, d) => { const h = this.chordAt(b); if (h !== last) { shape = fret(h, tuning); last = h; } const down = c === 'D' || c === 'd' || c === 'x', soft = c === 'd' || c === 'u', s = down ? shape : [...shape].reverse().slice(0, Math.max(3, shape.length - 1)), lag = (down ? .011 : .008) * this.bpm / 60 * r.r(.75, 1.35), len = c === 'x' ? .07 : Math.min(d * 1.02, h.b + h.d - b); s.forEach((m, i) => out.push({ b: b + i * lag, d: Math.max(.05, len - i * lag), m, v: v * (soft ? .72 : 1) * (c === 'x' ? .62 : 1) * (down ? .86 + .16 * i / s.length : 1 - .22 * i / s.length) * r.r(.92, 1.06), from: 0 })); });
    return this;
  }
  /** Electric guitar rhythm: c palm-muted, P power chord until the next mark, - stops it. chug and open are two parts through the same amplifier. */
  riff(chug: string, open: string, from: number, bars: number, pat: string, lo: number, v = .8) { const A = this.p(chug).notes, B = this.p(open).notes; this.steps(from, bars, pat, (c, b, d) => { for (let at = b, end = b + d; at < end - 1e-6;) { const h = this.chordAt(at), e = Math.min(end, h.b + h.d), m = near(h.bass, lo), has = (k: number) => h.pcs.includes(mod(m + k)), up = has(7) ? 7 : has(6) ? 6 : 12; if (c === 'c') A.push({ b, d: .25, m, v: v * .9, from: 0 }, { b, d: .25, m: m + up, v: v * .7, from: 0 }); else if (c === 'P') for (const k of up === 12 ? [0, 12] : [0, up, 12]) B.push({ b: at, d: (e - at) * .96, m: m + k, v: k ? v * .8 : v, from: 0 }); at = c === 'c' ? end : e; } }); return this; }
}
const UKE = [67, 60, 64, 69], GTR = [40, 45, 50, 55, 59, 64];
/** Finds a playable shape: low frets, every string a chord tone, the third and seventh present, the bass at the bottom. */
function fret(c: Chord, tuning: readonly number[]) {
  const n = tuning.length, opts = tuning.map(o => { const a: number[] = []; for (let f = 0; f < 6; f++) if (c.pcs.includes(mod(o + f))) a.push(f); return a; }); let best: number[] = [], cost = 1e9; const guitar = n > 4; let first = 0; if (guitar) while (first < 2 && !opts[first]!.some(f => mod(tuning[first]! + f) === c.bass)) first++;
  const go = (i: number, got: number[]) => { if (i === n) { const p = new Set(got.map((f, k) => mod(tuning[k + first]! + f))); let s = 0; c.pcs.slice(0, 4).forEach((x, k) => { if (!p.has(x)) s += k === 1 || k === 3 ? 12 : k === 0 ? (guitar ? 9 : 5) : 2; }); got.forEach((f, k) => { for (let j = 0; j < k; j++) if (Math.abs(tuning[k + first]! + f - tuning[j + first]! - got[j]!) === 1) s += 4; }); const hold = got.filter(f => f > 0); s += got.reduce((a, f) => a + f, 0) * .5; if (hold.length) s += Math.max(0, Math.max(...hold) - Math.min(...hold) - 2) * 4; if (guitar && mod(tuning[first]! + got[0]!) !== c.bass) s += 8; if (s < cost) { cost = s; best = got; } return; } for (const f of opts[i]!) go(i + 1, [...got, f]); };
  go(first, []); return best.map((f, i) => tuning[i + first]! + f);
}

// ------------------------------------------------------------------ channel strips: how each instrument sits by default
interface Strip { pan: number; rev: number; dly?: number; fx?: () => Fx[]; late?: number; loose?: number }
const STRIP: Record<string, Strip> = {
  nylon: { pan: -.2, rev: .22, fx: () => [body(.6, [[104, 9, .8], [208, 11, .75], [405, 9, .5], [620, 8, .32], [1080, 6, .3]]), eq(['hp', 80], ['peak', 260, 1, -2], ['peak', 3200, .8, 1.5])] },
  pluck: { pan: .3, rev: .22, fx: () => [body(.55, [[104, 9, .7], [208, 11, .75], [405, 9, .5], [620, 8, .32], [1080, 6, .3]]), eq(['hp', 95], ['peak', 250, 1, -3])] },
  uke: { pan: -.34, rev: .16, fx: () => [body(.5, [[295, 8, .7], [455, 10, .85], [730, 8, .5], [1180, 6, .42], [2350, 3, .28]]), eq(['hp', 190], ['peak', 480, 1, -2])] },
  steel6: { pan: .34, rev: .16, fx: () => [body(.65, [[100, 9, .6], [196, 10, .7], [390, 9, .4], [800, 6, .3]]), eq(['hp', 100], ['peak', 280, .9, -3], ['hi', 5200, .7, 1.5])] },
  upright: { pan: 0, rev: .05, fx: () => [body(.75, [[62, 4, .5], [108, 6, .7], [190, 6, .45], [430, 4, .3]]), eq(['hp', 40], ['peak', 850, .8, 3], ['lp', 3800]), squash(-20, 3)] },
  ebass: { pan: 0, rev: .02, fx: () => [eq(['hp', 38], ['peak', 220, .8, -2], ['peak', 900, .8, 4], ['lp', 4200]), warm(1.6), squash(-18, 3.5)] },
  growl: { pan: 0, rev: .02, fx: () => [warm(1.5), eq(['hp', 36], ['peak', 250, .8, -2], ['lp', 4800]), squash(-17, 3)] },
  surf: { pan: .08, rev: .1, dly: .12, fx: () => [eq(['hp', 120], ['peak', 2400, .8, 3], ['lp', 6800]), warm(1.4), trem(5.6, .3), spring(.42)] },
  power: { pan: 0, rev: .06 }, chug: { pan: 0, rev: .05 },
  marimba: { pan: .28, rev: .24, fx: () => [eq(['hp', 90])] }, steel: { pan: .22, rev: .26, dly: .1, fx: () => [eq(['hp', 170], ['peak', 3000, 1, -1.5])] }, kalimba: { pan: -.24, rev: .34, dly: .2 }, vibes: { pan: .3, rev: .34, dly: .1 }, glock: { pan: -.35, rev: .4, dly: .15 }, bell: { pan: .15, rev: .4 },
  accordion: { pan: .06, rev: .22, fx: () => [eq(['hp', 160], ['peak', 2700, .9, -2], ['hi', 6000, .7, -2])], late: .008 }, clarinet: { pan: -.18, rev: .28, fx: () => [eq(['hp', 130])], late: .01 },
  whistle: { pan: .04, rev: .3, dly: .1, fx: () => [eq(['hp', 380])], late: .012 }, flute: { pan: .1, rev: .36, dly: .1, fx: () => [eq(['hp', 200])], late: .012 }, saw: { pan: .1, rev: .4, dly: .16 },
  mute: { pan: .2, rev: .26, dly: .12, fx: () => [eq(['hp', 200], ['peak', 3200, 1, -2])], late: .01 }, trumpet: { pan: .12, rev: .26, fx: () => [eq(['hp', 170], ['peak', 3100, .9, -2])], late: .006 },
  brass: { pan: .1, rev: .24, fx: () => [eq(['hp', 130], ['peak', 3000, .8, -2])] }, bone: { pan: -.15, rev: .24, fx: () => [eq(['hp', 80], ['peak', 300, .9, -2])] },
  strings: { pan: -.05, rev: .32, fx: () => [eq(['hp', 120], ['peak', 300, .8, -2])] }, pad: { pan: 0, rev: .4, fx: () => [eq(['hp', 160], ['peak', 320, .7, -2])] }, choir: { pan: 0, rev: .45, fx: () => [eq(['hp', 140])] },
  organ: { pan: -.2, rev: .2, fx: () => [eq(['hp', 100]), warm(1.7), rotary(6.5)] },
  kick: { pan: 0, rev: .03 }, thump: { pan: 0, rev: .06 }, boom: { pan: 0, rev: .05 }, snare: { pan: .06, rev: .16 }, crack: { pan: .05, rev: .16 }, brush: { pan: .1, rev: .14 }, swish: { pan: -.12, rev: .12 }, rim: { pan: .16, rev: .24 }, hat: { pan: .32, rev: .05 }, open: { pan: .32, rev: .08 }, ride: { pan: -.34, rev: .1 }, crash: { pan: -.08, rev: .16 },
  tomLo: { pan: -.32, rev: .2 }, tomMid: { pan: .02, rev: .2 }, tomHi: { pan: .32, rev: .2 }, taiko: { pan: -.04, rev: .3 }, conga: { pan: .4, rev: .16 }, congaLo: { pan: .48, rev: .16 }, slap: { pan: .42, rev: .18 }, palm: { pan: .4, rev: .1 }, bongoHi: { pan: -.46, rev: .18 }, bongoLo: { pan: -.36, rev: .18 }, shaker: { pan: .52, rev: .08 }, cabasa: { pan: -.5, rev: .1 }, tamb: { pan: -.44, rev: .14 },
  block: { pan: -.4, rev: .28 }, blockLo: { pan: -.28, rev: .28 }, clave: { pan: .38, rev: .3 }, clap: { pan: -.08, rev: .24 }, cowbell: { pan: .3, rev: .16 }, timbale: { pan: .36, rev: .22 }, teeth: { pan: -.5, rev: .24, dly: .15 }, guiro: { pan: .5, rev: .16 }, gong: { pan: 0, rev: .3 },
};

/** Adds many percussion parts at once: name, level against the melody. */
const kit = (s: Score, heat: boolean, o: Record<string, number>) => { for (const [k, rel] of Object.entries(o)) { const d = k.replace(/H$/, ''); s.part(k, d, rel, { heat }); } };

// ================================================================== CAVITY KEY: C minor, lazy swing. A whistler who has nowhere to be, outside a funeral home.
function key(): Score {
  const s = new Score({ name: 'key', bpm: 104, key: 'C major', swing: .605, form: [['intro', 4], ['A', 8], ['B', 8], ['A2', 8], ['bridge', 4]], room: { sec: 1.3, gain: .42 }, echo: .75, lufs: -18, air: 2.5, wide: 1.45 });
  s.ch(`C | Am7 | Dm7 | G7 |
    C | A7 | Dm7 | G7 | C | A7 | Dm7 G7 | C G7 |
    F | Fm6 | Cmaj7 | A7 | D7 | D7 | G7sus | G7 |
    C | A7 | Dm7 | G7 | C C7 | F F#dim7 | C/G A7 | D7 G7 |
    Am7 | D9 | Ab6 | G7`);
  s.part('whistle', 'whistle', -.5, { lead: true }).part('steelLead', 'steel', 0, { lead: true, pan: .1 }).part('steel', 'steel', -4).part('marimba', 'marimba', -4.5).part('roll', 'marimba', -5.5, { pan: -.2, rev: .34 })
    .part('uke', 'uke', -3.5, { twice: .52 }).part('twin', 'nylon', -8, { pan: -.12, rev: .28 }).part('pluck', 'pluck', -6).part('bass', 'upright', -1.5).part('pad', 'pad', -10);
  kit(s, false, { thump: -4, rim: -11.5, shaker: -12, bongoHi: -10, bongoLo: -10, block: -12.5, blockLo: -12.5, teeth: -12.5 });
  const I = 0, A = 4, B = 12, C = 20, D = 28;
  const hook = 'rh rq re g5e, | c6q b5e d6e -q a5e g5e | e5e/ g5e -q re c#6q d6e | -q c6e e6e -q b5e a5e | b5q. g5e rq re g5e, | c6q b5e d6e -q a5e g5e | e6q.> c#6e -q a5e c#6e | d6e e6e f6q> d6e b5e a5e b5e | c6q. g5e rq g5e, a5e', again = 'c6q b5e d6e/ -q a5e g5e | e5e g5e bb5e a5e -e c#6q d6e | -e f6e> e6e c6e -q b5e a5e | b5e d6e f6q.> e6e d6e b5e | c6q b5e d6e/ bb5q a5e g5e | a5q c6e f6e eb6q> c6e a5e | e6q. d6e c#6e a5e e6e g6e/ | f#6q> d6e a5e b5e d6e g5q';
  s.mel('whistle', A - 1, hook); s.mel('twin', A - 1, hook, .6, -12); s.mel('twin', C, again, .7, -12); // a nylon guitar shadows the whistler an octave down
  s.mel('whistle', B, 'c6q. a5e c6q f6q/ | d6q.> ab5e -q rq | b5q. g5e b5q e6q/ | c#6q.> g5e -q rq | a5e d6e f#6q> e6e d6q. | c6e a5e f#5q. rq. | f6q e6e d6e c6q a5q | b5h rq. g5e,', .7);
  s.mel('whistle', C, again, .78);
  s.mel('steelLead', D, 'e5e g5e a5q> g5e e5e c5q | d5e f#5e a5q> e5q. eb5e | ab5q g5e bb5e> -q f5e eb5e | d5q. f5e b5q d6q', .84);
  // the steel drum answers at the ends of phrases, then sings underneath
  s.mel('steel', A + 3, 'rh g4e b4e d5e f5e | e5q rh. | rw | rw | rh rq e4e g4e', .62);
  s.mel('steel', B + 1, 'rh rq f5e ab5e | g5q rh. | rh rq g4e bb4e | a4q rh. | rq. a4e c5e d5e f#5e a5e | g5q rh. | re d5e g5e b5e d6q rq', .6);
  s.mel('steel', C, 'e5q d5e g5e -q f5e e5e | g4e a4e c#5e -q e5q f5e | -e a5e g5e f5e -q d5e c5e | d5e f5e b5q. g5e f5e d5e | e5q d5e f5e e5q f5e e5e | f5q a5e c6e a5q f#5e eb5e | c6q. g5e g5e e5e c#5e e5e | a5q f#5e d5e g5e b5e f5q', .6);
  s.mel('marimba', I, 'rq g3e, c4e -q b3e d4e | -q a3e g3e -q re e4e | f4e a4e d5e c5e -q a4q | g4e b4e d5e f5e -q rq', .86);
  s.arp('marimba', A, 8, '0.2.13.2 | .02.1.32'.replace(/ /g, ''), 55, 76, 4, .5); s.arp('marimba', C, 8, '0.231.32 | .02.1032', 55, 76, 4, .55);
  s.mel('roll', B, 'f4h* a4h* | ab4h* f4h* | e4h* g4h* | g4h* e4h* | f#4q* a4q* c5q* a4q* | f#4q.* d4e rh | f4q* a4q* c5q* d5q* | d5q* b4q* rh', .5);
  s.mel('roll', D, 'c4h* e4h* | f#4h* e4h* | eb4h* g4h* | f4h* b4h*', .5);
  s.strum('uke', I, 4, 'D.dU.UdU', UKE, .66); s.strum('uke', A, 8, 'D.dU.UdU|D.dU.udU|D.dU.UdU|D.xU.UdU', UKE, .58); s.strum('uke', B, 6, 'D.xU.UxU|D.xU.udU', UKE, .6); s.strum('uke', B + 6, 1, 'D.dUDUdU', UKE, .64); s.strum('uke', B + 7, 1, 'D...x.x.', UKE, .66); s.strum('uke', C, 8, 'D.dUxUdU|D.dUxUDU', UKE, .64); s.strum('uke', D, 4, 'D.xU.UxU|D.xU.UxU|D.xU.UxU|D.DUDUDU', UKE, .6);
  s.arp('pluck', B, 7, '.0.2.1.3', 50, 69, 4, .5); s.arp('pluck', C, 8, '.0.2.1.3', 50, 69, 4, .5); s.pad('pad', B, 8, 53, 72, 4, .5); s.pad('pad', D, 4, 53, 72, 4, .5);
  s.bass('bass', I, 3, '1q. 5e -h', 31, .7).bass('bass', I + 3, 1, '1q. 5e -q aq', 31, .72); s.bass('bass', A, 8, '1q. 5e -q 8e 5e | 1q. 5e -q 3e ae | 1q. 5e -q 8e 5e | 1q 5q 3q 5e ae', 31, .68);
  s.bass('bass', B, 6, '1q. 1e 5q 8q | 1q. 5e -q 3e ae', 31, .68).bass('bass', B + 6, 1, '1q 5q 8q 5q', 31, .72).bass('bass', B + 7, 1, "1q' rq rq. ae", 31, .72); s.bass('bass', C, 7, '1q. 5e -e 8e 5q | 1q. 5e 8q 5e ae', 31, .74).bass('bass', C + 7, 1, '1q 5e 3e 1q aq', 31, .74); s.bass('bass', D, 4, '1q. 5e -q 8q | 1q. 5e 8q 5e ae', 31, .68);
  s.hit(I, 4, { shaker: '..5...6...5...6.', block: '8.....7.....8...|....7...8.......', teeth: '................|..............45|................|............4.56' });
  s.hit(A, 8, { shaker: '4.6.4.6.4.6.4.6.', thump: '7.......6..3....', rim: '....5.......5...', bongoHi: '..4...5...4...54', bongoLo: '......5.......5.', block: '6.....5.....6...|....5...6.......' }); s.hit(A + 7, 1, { bongoHi: '....5.5.6.66....', bongoLo: '............7.7.', teeth: '........5.56....' });
  s.hit(B, 7, { shaker: '4.6.4.6.4.6.4.6.', thump: '7.....4.6.......', rim: '....5.......5..3', bongoHi: '..4.5.4...4.5.4.', bongoLo: '.......5.......5', blockLo: '6..5..6...5.5...' }); s.hit(B + 7, 1, { thump: '8...............', block: '....7.7.........', blockLo: '........7.......', teeth: '..........6676..' });
  s.hit(C, 8, { shaker: '426242624262426.', thump: '7..4....7..4....', rim: '....6.......6...', bongoHi: '..5...5...5.5.54', bongoLo: '......6.......6.', block: '6.....5.....6...|....5...6.......' }); s.hit(C + 7, 1, { bongoHi: '..5.5.6.6.66....', bongoLo: '............7.75' });
  s.hit(D, 4, { shaker: '4.6.4.6.4.6.4.6.', thump: '7.......6.......', blockLo: '6..5..6...5.5...', bongoHi: '..4.5.4...4.5.4.', teeth: '..............4.|................|..............45|........4.4.6666' });
  // the fight: a parade that has lost its permit
  s.part('hbass', 'ebass', -2, { heat: true }).part('hbrass', 'brass', -2, { heat: true, pan: -.1 }).part('hbone', 'bone', -4, { heat: true }).part('hstrum', 'steel6', -8, { heat: true, twice: .75 });
  kit(s, true, { boom: -3, clap: -8, snare: -8, tamb: -13, conga: -8, congaLo: -9, slap: -10, cowbell: -13, timbale: -9, crash: -9 });
  s.bass('hbass', 0, 32, "1e. 1s re 5e 1e 5e 8e' 5e | 1e. 1s re 5e 8e 5e 3e ae", 31, .74); s.strum('hstrum', 0, 32, '..D...D...D...DU'.replace(/\./g, '.'), GTR, .6);
  for (const [b, n] of [[I, 4], [A, 7], [B, 7], [C, 7], [D, 3]] as const) s.hit(b, n, { boom: '9...8...9...8...', clap: '....8.......8...', tamb: '3.6.3.6.3.6.3.6.', conga: '..4.5.4...4.5.65', congaLo: '......6...6.....', slap: '....7.......7...', cowbell: '7...5.5.7...5...', snare: '....6..2.2..6..3' });
  for (const b of [A + 7, B + 7, C + 7, D + 3]) s.hit(b, 1, { boom: '9...8...9.......', clap: '....8...........', snare: '....7..56.677789', timbale: '........7.78..88', tamb: '3.6.3.6.........', conga: '..4.5.4.........' }); for (const b of [I, A, B, C, D]) s.hit(b, 1, { crash: '7...............' });
  s.comp('hbrass', I, 4, '......X......X..|................', 57, 76, 3, .7); s.comp('hbrass', A, 8, '................|......X..X......|................|..........X.X.X.', 57, 77, 3, .72); s.comp('hbrass', B, 6, '..X.........X...|......X..X......', 57, 77, 3, .72); s.comp('hbrass', B + 6, 1, 'O...............', 57, 77, 3, .7); s.comp('hbrass', C, 8, '......X..X......|......X.......X.', 57, 77, 3, .74); s.comp('hbrass', D, 4, 'X.....X.........|X.....X...X.X...', 57, 77, 3, .74);
  s.mel('hbone', A + 1, 're a2e c#3e e3e g3q e3q | rw | re g2e b2e d3e f3q d3q', .7).mel('hbone', A + 5, 're a2e c#3e e3e g3q e3q | rw | re c3e e3e g3e f3q d3q', .7).mel('hbone', C + 1, 're a2e c#3e e3e g3q e3q | rw | re g2e b2e d3e f3q d3q | rw | rh rq c3e eb3e | rw | d3e f#3e a3e f#3e g3e f3e d3e b2e', .74);
  return s.dusk(0, 94, 'C minor', `Cm | Abmaj7 | Dm7b5 | G7 |
    Cm | Abmaj7 | Dm7b5 | G7 | Cm | Abmaj7 | Dm7b5 G7 | Cm G7 |
    Fm | Fm6 | Cm7 | Abmaj7 | D7b5 | D7b5 | G7sus | G7 |
    Cm | Abmaj7 | Dm7b5 | G7 | Cm Cm7 | Fm F#dim7 | Cm/G Abmaj7 | D7b5 G7 |
    Abmaj7 | D7b9 | Ab6 | G7`);
}

// ================================================================== CANINE COVE: G minor waltz. No sun, wet boots, somebody's accordion. Nobody's accordionist.
function cove(): Score {
  const s = new Score({ name: 'cove', bpm: 132, beats: 3, key: 'G major', form: [['intro', 4], ['A', 16], ['B', 8], ['A2', 16], ['bridge', 8]], room: { sec: 2.3, size: 1.15, gain: .5, damp: .42 }, echo: 1, echoGain: .4, lufs: -18, air: 2, wide: 1.5 });
  s.ch(`G | Em7 | Cmaj7 | D7 |
    G | G/F# | Em | Em/D | C | G/B | Am7 | D7 | G | B7/F# | Em | A7 | C | D7 | G | D7 |
    Em | Bm7 | C | G | Am7 | Em/G | F#m7b5 | B7 |
    G | G/F# | Em | Em/D | C | G/B | Am7 | D7 | G | B7/F# | Em | A7 | C | Cm6 | G/D | D7 |
    Eb | Bb/D | Cm7 | G | Am7 | Cm6 | D7sus | D7`);
  s.part('acc', 'accordion', 0, { lead: true }).part('clar', 'clarinet', -1, { lead: true }).part('flute', 'flute', -.5, { lead: true }).part('under', 'clarinet', -5.5, { pan: -.3 }).part('gtr', 'nylon', -6, { pan: -.36 }).part('strum', 'steel6', -10, { twice: .66 }).part('bass', 'upright', -4).part('strings', 'strings', -9.5).part('kal', 'kalimba', -11, { pan: .3 });
  kit(s, false, { thump: -7.5, swish: -15.5, brush: -13, tamb: -18, teeth: -17 });
  const A = 4, B = 20, C = 28, D = 44;
  s.mel('acc', A - 1, 'rh d5q, | g5h f#5e a5e | e5q d5h | b4q. d5e e5q | g5h d5q | c6h> b5e d6e | a5q g5h | e5q. g5e a5q | f#5h d5q, | g5h f#5e a5e | f#5q d#5h | e5q. f#5e g5q | a5h c#6q/ | c6h b5q | a5q. g5e f#5q | g5h. | rh.', .7);
  s.mel('clar', B, 'b5q. a5e g5q | f#5h d5q | e5q. f#5e g5q/ | d5h. | c5q e5q a5q | g5q. f#5e e5q | f#5q a5q c6q/ | b5q a5e f#5e d#5e d5e,', .68);
  s.mel('acc', C, 'g5q. g5e f#5e a5e | e5q d5h | b4e d5e e5q b5q | a5q. g5e d5q | c6h> b5e d6e | a5q g5h | e5e g5e a5q c6q | b5e a5e f#5q d5q | g5h f#5e a5e | f#5e a5e d#6h> | e6q.> d6e b5q | c#6q. b5e a5q | g5q c6q e6q/ | eb6q.> c6e a5q | b5q. g5e d5q | a5h f#5q', .78);
  s.mel('flute', D, 'g5h bb5q/ | f5h d5q | eb5q. f5e g5q | b4h d5q | c5q e5q g5q | a5q. g5e eb5q | d5h g5q | f#5h.', .64);
  // the clarinet keeps the accordion company with a line that walks the other way
  s.mel('under', A, 'b4h. | a4h. | g4h. | b4q a4q g4q | e4h. | d4q g4q b4q | c5h b4q | a4h c5q | b4h. | a4h. | g4q b4q e5q | e5h g4q | e4q g4q c5q | c5h a4q | b4q d5q b4q | a4q f#4q d4q', .54);
  s.mel('under', C, 'd5h. | c5q b4h | g4h. | e4q g4q b4q | e5h. | d5h b4q | c5q b4q a4q | f#4q a4q c5q | b4q d5q. c5e | b4q a4q f#5q | g5h e5q | e5q. d5e c#5q | e5h g5q | eb5h c5q | d5q b4q g4q | c5h a4q', .6);
  s.arp('gtr', 0, 4, 'b.0.2.3.1.2.'.replace(/\./g, '').replace(/(.)/g, '$1'), 55, 71, 4, .58, 2.6); s.arp('gtr', A, 16, 'b02131|b01232', 55, 71, 4, .55, 2.2); s.arp('gtr', B, 8, 'b12321', 55, 71, 4, .55, 2.2); s.arp('gtr', C, 16, 'b02131|b01232', 55, 71, 4, .6, 2.2); s.arp('gtr', D, 8, 'b01232', 55, 71, 4, .54, 2.8);
  s.strum('strum', B, 8, '..d.d.|..d.du', GTR, .5); s.strum('strum', C, 16, '..d.d.|..d.du', GTR, .58);
  s.pad('strings', B, 8, 55, 76, 3, .5); s.pad('strings', C + 8, 8, 55, 76, 4, .56); s.pad('strings', D, 8, 55, 77, 4, .6);
  s.arp('kal', 0, 4, '..3..2|.3..1.', 67, 84, 4, .5, 2); s.arp('kal', D, 8, '..3..2|.3..1.', 67, 84, 4, .5, 2);
  s.bass('bass', 0, 4, '1h.', 31, .55); s.bass('bass', A, 15, '1h 5q | 1h.', 31, .66).bass('bass', A + 15, 1, '1q 3q 5e ae', 31, .66); s.bass('bass', B, 8, '1h 5q | 1h 5q | 1h 5q | 1h 5e ae', 31, .68); s.bass('bass', C, 15, '1q. 5e 8q | 1h 5q', 31, .72).bass('bass', C + 15, 1, '1q 5q 8q', 31, .72); s.bass('bass', D, 8, '1h.', 31, .6);
  s.hit(0, 4, { swish: '4...3...3...' }); s.hit(A, 16, { swish: '5...4...4...', brush: '....4...4.3.', thump: '6...........|6.........3.' }); s.hit(A + 15, 1, { brush: '..3.5.4.5.55' }); s.hit(B, 8, { swish: '5...4...4...', brush: '....5...5...|....5..35.3.', thump: '6.....4.....' }); s.hit(B + 7, 1, { brush: '4.4.5.5.6.66' }); s.hit(C, 16, { swish: '5...5...4...', brush: '..3.6...6.3.|..3.6..46.4.', thump: '7.....5.....|7.......5...', tamb: '....5...5...' }); s.hit(D, 8, { swish: '4...3...3...', teeth: '............|............|..........3.|............' });
  // the fight: a barn dance with something under the floor
  s.part('fiddle', 'strings', -3, { heat: true, pan: .2 }).part('hbass', 'ebass', -2.5, { heat: true }).part('hstrum', 'steel6', -5, { heat: true, twice: .6 }).part('hbone', 'bone', -5, { heat: true });
  kit(s, true, { taiko: -3, tomLo: -6, tomMid: -8, clap: -9, tambH: -14, rim: -12, crash: -9, snare: -9 });
  s.bass('hbass', 0, 52, '1e 1e 5e 1e 8e 5e | 1e 1e 5e 8e 5e 3e | 1e 1e 5e 1e 8e 5e | 1e 1e 5e 8e 5e ae', 31, .74); s.strum('hstrum', 0, 52, 'D.duDu|D.xuDu', GTR, .64); s.arp('fiddle', 0, 52, '012321|210123|012321|321210', 62, 81, 4, .62, .42);
  for (const [b, n] of [[0, 4], [A, 15], [B, 7], [C, 15], [D, 7]] as const) s.hit(b, n, { taiko: '9.....7.....|9.....7...6.', tomLo: '6.3.5.6.3.5.', tomMid: '..4...4..45.', clap: '....7...7...', tambH: '5.3.6.3.6.3.', rim: '..5..5..5..5', snare: '....6...6.3.' }); for (const b of [A + 15, B + 7, C + 15, D + 7]) s.hit(b, 1, { taiko: '9.....8.8.8.', tomMid: '6.66....7.77', tomLo: '....7.77....', snare: '4.5.6.6.7788' }); for (const b of [0, A, A + 8, B, C, C + 8, D]) s.hit(b, 1, { crash: '7...........' });
  s.mel('hbone', A + 6, 'a2q. c3e e3q | d3q f#3q a3q', .7).mel('hbone', A + 14, 'g2q. b2e d3q | d3q c3q a2q', .7).mel('hbone', B, 'e3h. | d3h. | c3h. | b2q d3q g3q | a2h. | b2h. | c3q a2q f#2q | b2q d#3q f#3q', .66).mel('hbone', C + 6, 'a2q. c3e e3q | d3q f#3q a3q', .74).mel('hbone', C + 12, 'c3h e3q | eb3h c3q | d3q g3q b3q | a3q f#3q d3q', .74).mel('hbone', D, 'eb3h. | d3h. | c3h eb3q | g2q b2q d3q | a2h. | c3h. | d3h. | d3q c3q a2q', .66);
  return s.dusk(7, 120, 'G minor', `Gm | Ebmaj7 | Cm7 | D7 |
    Gm | Gm/F | Eb | Eb/D | Cm | Gm/Bb | Am7b5 | D7 | Gm | Bb7/F | Eb | A7b5 | Cm | D7 | Gm | D7 |
    Eb | Bbmaj7 | Cm | Gm | Am7b5 | Eb/G | Fm7 | Bb7 |
    Gm | Gm/F | Eb | Eb/D | Cm | Gm/Bb | Am7b5 | D7 | Gm | Bb7/F | Eb | A7b5 | Cm | Cm6 | Gm/D | D7 |
    Eb | Bb/D | Cm7 | Gm | Am7b5 | Cm6 | D7sus | D7`);
}

// ================================================================== WISDOM ROCK: E minor, straight eighths. A guitar in sunglasses, at night, on a volcano.
function rock(): Score {
  const s = new Score({ name: 'rock', bpm: 120, key: 'E minor', form: [['intro', 4], ['A', 8], ['B', 8], ['A2', 8], ['bridge', 8]], room: { sec: 2, size: 1.1, gain: .42, damp: .4 }, echo: .75, echoGain: .55, lufs: -18, air: 3, wide: 1.4 });
  s.ch(`Em | F/E | Em | B7 |
    Em | Em | C7 | B7 | Em | G | Am C7 | B7 |
    Am | Em | Am | Em | F | C | F#m7b5 | B7 |
    Em | Em | C7 | B7 | Em | G | Am C7 | B7 |
    Gm | Gm/F | Eb7 | D7 | Em | F/E | Am6 | B7`);
  s.part('gtr', 'surf', 0, { lead: true, dly: .16 }).part('mute', 'mute', 0, { lead: true }).part('vibes', 'vibes', -7).part('vlead', 'vibes', 0, { lead: true, pan: .12, dly: .2 }).part('organ', 'organ', -9.5).part('bass', 'upright', -3.5).part('low', 'surf', -8, { pan: -.3 }).part('pad', 'strings', -13);
  kit(s, false, { thump: -7, tomLo: -10, tomMid: -12, rim: -14.5, ride: -15.5, shaker: -15, teeth: -14, taiko: -9, gong: -12 });
  const A = 4, B = 12, C = 20, D = 28;
  s.mel('gtr', A - 1, 'rh rq re b3e | e4q> d4e f#4e -q c4e b3e | rq g4e f#4e e4e b3e -q | c4q. e4e bb4q> a4e g4e | f#4q d#4q b3q re b3e | e4q> d4e f#4e -q c4e b3e | d4e g4e b4q.> a4e g4q | c5q> a4e e4e bb4q g4e e4e | d#4e f#4e a4e b4e -q rq', .74);
  s.mel('mute', B, 'a4q. c5e e5q. d5e | b4h. rq | a4q. c5e e5e f#5e g5e a5e | b5q.> g5e/ e5h | a5q. g5e f5q c5q | e5q. d5e c5q g4q | a4e c5e e5q -e d#5e e5e f#5e | d#5q. f#5e a5q f#5e b4e', .7);
  s.mel('gtr', C, 'e5q> d5e f#5e -q c5e b4e | e5e g5e -q f#5e e5e b4q | c5e e5e g5e bb5e> -q a5e g5e | f#5e a5e -e f#5e d#5q re b4e | e5q> d5e f#5e -q c5e b4e | d5e g5e b5q.> a5e g5q | c6q> a5e e5e bb5q g5e e5e | d#5e f#5e a5e c6e> b5q re d5e', .8);
  s.mel('vlead', D, 'g5q> f5e a5e -q eb5e d5e | bb4e d5e g5q. f5e d5q | eb5q. g5e db6q> c6e bb5e | a5q f#5q d5q rq | rw | rw | c5q. b4e a4q f#4q | b4q a4e f#4e d#4q rq', .72);
  s.mel('low', 0, "e2q' re e2e g2e' re e2q' | f2q' re f2e a2e' re f2q' | e2q' re e2e g2e' re e2q' | b2q' a2q' f#2q' d#2q'", .7); s.mel('low', D + 4, 'e2e e3e d3e e3e bb2e b2e g2e e2e | f2e f3e c3e f3e a2e bb2e a2e f2e | e2e e3e c3e e3e f#2e a2e c3e e3e | b2q f#2q d#2q rq', .74);
  s.arp('vibes', A, 8, '..2...3.|....1.3.', 64, 81, 4, .5, 1.6); s.arp('vibes', C, 8, '..2..3.1|....1.32', 64, 81, 4, .55, 1.6); s.pad('organ', B, 8, 55, 74, 3, .5); s.comp('organ', A, 8, '................|....x..x........', 57, 74, 3, .55); s.comp('organ', C, 8, '....x..x........|....x..x....x...', 57, 74, 3, .6); s.comp('organ', D, 8, 'x..x..x.........|x..x..x...x.x...', 57, 74, 3, .55);
  s.pad('pad', 0, 4, 52, 71, 3, .45); s.pad('pad', B, 8, 55, 76, 3, .5); s.pad('pad', D, 4, 55, 76, 4, .5);
  s.bass('bass', 0, 4, "1q. 1e 5q rq", 28, .6); s.bass('bass', A, 8, '1q. 5e 8q 5e 1e | 1q. 5e 7q 5e ae', 28, .68); s.bass('bass', B, 8, '1q 5q 8q 5q | 1q 3q 5q -e ae', 28, .68); s.bass('bass', C, 8, '1q. 5e 8q 5e 1e | 1q. 5e 7q 5e ae', 28, .74); s.bass('bass', D, 8, '1q. 1e 5q 8q | 1q. 1e 5q 5e ae', 28, .68);
  s.hit(0, 4, { taiko: '7...............|............4.5.', shaker: '..3...4...3...4.', tomLo: '......4.........|......4...4.....', teeth: '............3.3.|................' }); s.hit(0, 1, { gong: '5...............' });
  s.hit(A, 8, { thump: '7.....5.6.......', tomLo: '......5.....4...|......5.........', tomMid: '...........4..4.|............4.54', rim: '....5.......5...', shaker: '3.5.3.5.3.5.3.5.', teeth: '................|......4.4.......', ride: '4...3...4...3...' }); s.hit(A + 7, 1, { tomLo: '........5.5.6.6.', tomMid: '....5.5.........' });
  s.hit(B, 8, { thump: '7.....5.7.......', rim: '....5..3....5...', shaker: '3.5.3.5.3.5.3.5.', ride: '5...4.3.5...4.3.', tomLo: '..............4.' }); s.hit(B + 7, 1, { tomLo: '........5.566.66', taiko: '........5.......' });
  s.hit(C, 8, { thump: '7.....6.7..4....', tomLo: '......6.....5...', tomMid: '...5.......4..55', rim: '....6.......6..3', shaker: '325232523252325.', ride: '5...4.3.5...4.3.', teeth: '..........4.4...|................' }); s.hit(C + 7, 1, { tomMid: '....5.55........', tomLo: '........6.6677..' }); s.hit(D, 8, { taiko: '7.....4.6.......', tomLo: '...4..5....4..5.', tomMid: '....4.......4.44', shaker: '..4...4...4...4.', teeth: '..............44|................' }); s.hit(D, 1, { gong: '5...............' });
  // the fight: the same guitar, on fire
  s.part('hbass', 'growl', -2.5, { heat: true }).part('hgtr', 'chug', -6, { heat: true, pan: -.45, fx: () => [amp(9, .5)] }).part('hopen', 'power', -7, { heat: true, pan: .45, fx: () => [amp(9, .5)] }).part('hbrass', 'brass', -4, { heat: true }).part('horgan', 'organ', -7, { heat: true, pan: .3 });
  kit(s, true, { boom: -3, crack: -5, hat: -13, open: -14, tomHi: -8, tomMidH: -8, tomLoH: -7, taikoH: -6, tamb: -15, crash: -9 });
  s.bass('hbass', 0, 36, '1e 1e 1e 1e 1e 5e 7e 8e | 1e 1e 1e 1e 8e 7e 5e ae', 28, .76); s.riff('hgtr', 'hopen', 0, 36, 'c.ccc.c.c.ccP...|c.ccc.c.P...P...', 40, .8);
  for (const [b, n] of [[0, 4], [A, 7], [B, 7], [C, 7], [D, 7]] as const) s.hit(b, n, { boom: '9.....7.9.7.....', crack: '....9..3....9.9.|....9..3.3..9...', hat: '6.4.6.4.6.4.6.4.', open: '..............6.|................', taikoH: '8...............', tamb: '3.5.3.5.3.5.3.5.' }); for (const b of [A + 7, B + 7, C + 7, D + 7]) s.hit(b, 1, { boom: '9...9...9...9...', crack: '..7.8.778.......', tomHi: '........888.....', tomMidH: '...........88...', tomLoH: '.............999', hat: '6.4.6.4.........' }); for (const b of [0, A, B, C, D, D + 4]) s.hit(b, 1, { crash: '8...............' });
  s.comp('hbrass', A, 8, '......X.........|..........X..X..|................|X..X..X.........', 57, 76, 3, .74); s.comp('hbrass', B, 8, 'O...............|......X..X......', 57, 76, 3, .7); s.comp('hbrass', C, 8, '......X...X.....|..........X..X..|......X.........|X..X..X...X.....', 57, 76, 3, .76); s.comp('hbrass', D, 8, 'X..X..X.........|................', 57, 76, 3, .74); s.comp('horgan', 0, 36, '..x...x...x...x.', 60, 77, 3, .62);
  return s;
}

// ================================================================== MENU: D minor. The brochure version of the bay, after the lawyers had read it.
function menu(): Score {
  const s = new Score({ name: 'menu', bpm: 100, key: 'D major', swing: .54, form: [['intro', 4], ['A', 8], ['B', 8], ['A2', 8], ['tag', 4]], room: { sec: 2.1, size: 1.1, gain: .5, damp: .38 }, echo: .75, lufs: -17.6, air: 2.5, wide: 1.25 });
  s.ch(`Dadd9 | Bm7 | Gmaj7 | A7sus |
    D | A/C# | Bm7 | Gmaj7 | D/F# | Em7 | Gm6 | A7sus A7 |
    G | A/G | F#m7 | Bm7 | Em7 | F#m7 | G Gm6 | A7sus A7 |
    D | A/C# | Bm7 | G | D/F# | Em7 | Gm6 A7 | D |
    Bbadd9 | C | D | A7sus`);
  s.part('gtr', 'nylon', 0, { lead: true, pan: -.05 }).part('acc', 'accordion', -.5, { lead: true }).part('whistle', 'whistle', -1.5, { lead: true }).part('kal', 'kalimba', -5).part('kalLead', 'kalimba', 0, { lead: true, pan: .05 }).part('pluck', 'pluck', -4.5).part('uke', 'uke', -6, { twice: .55 }).part('twin', 'nylon', -7, { pan: -.1 }).part('strings', 'strings', -6).part('cello', 'strings', -6, { pan: -.25 }).part('steel', 'steel', -4.5).part('bass', 'upright', -2).part('glock', 'glock', -11);
  kit(s, false, { thump: -5, brush: -10.5, shaker: -13, block: -14, teeth: -14, bongoHi: -12, bongoLo: -12, swish: -14, crash: -12 });
  const A = 4, B = 12, C = 20, D = 28;
  s.mel('gtr', A - 1, 'rh rq re a4e, | d5q. c#5e e5q. b4e | a4h. rq | b4q. a4e c#5q. g4e | f#4h -e d4e f#4e a4e | d5q. c#5e f#5q.> e5e | d5e b4e -q g4q b4q | e5q.> d5e bb4h | a4q. e4e c#5q rq', .84);
  s.mel('acc', B, 'b4q d5q g5q. f#5e | e5h. rq | a4q c#5q f#5q. e5e | d5h. rq | g5q. f#5e e5q b4q | a5q. g5e f#5q c#5q | b5q.> a5e bb5q. g5e | a5h. rq', .72);
  const sail = 'rh rq re a5e, | d6q. c#6e e6q.> b5e | a5q c#6e e6e a6q. g6e | f#6q. e6e d6q. c#6e | b5h -e d6e e6e f#6e | a6q.> f#6e d6q. a5e | g6q. e6e b5q d6q | e6q d6e bb5e c#6q. e6e | d6h. rq'; s.mel('whistle', C - 1, sail, .76); s.mel('twin', C - 1, sail, .66, -12);
  s.mel('kalLead', D, 'bb4q. a4e c5q. g4e | e4h g4h | f#4e a4e d5e f#5e a5h | e5h d5h', .84); s.mel('kalLead', D - 1, 'rh rq re f4e', .7);
  s.arp('kal', 0, 4, '0.2.3.1.|.3.2.1.3', 62, 81, 4, .74, 2); s.arp('kal', B, 8, '..3...2.|.3...1..', 62, 81, 4, .5, 2); s.arp('kal', C, 8, '0.2.3.1.|.3.2.1.3', 67, 86, 4, .5, 2);
  s.arp('pluck', 0, 4, 'b.1.2.31', 54, 71, 4, .72, 2.4); s.pad('strings', 0, 4, 57, 76, 4, .44); s.arp('pluck', A, 8, 'b.102.13|b.1.3.21', 54, 71, 4, .6, 2.4); s.arp('pluck', B, 8, 'b.1.2.31|b.102.13', 54, 71, 4, .54, 2.4); s.arp('pluck', C, 8, 'b.102.13|b.1.3.21', 54, 71, 4, .56, 2.4); s.arp('pluck', D, 4, 'b.1.2.3.', 54, 71, 4, .54, 2.6);
  s.strum('uke', B, 8, '..d.x.dU', UKE, .5); s.strum('uke', C, 8, 'D.dUxUdU', UKE, .56); s.pad('strings', A + 4, 4, 57, 76, 3, .42); s.pad('strings', B, 8, 57, 76, 4, .52); s.pad('strings', C, 8, 57, 78, 4, .6); s.pad('strings', D, 4, 57, 76, 4, .5);
  s.mel('cello', A, 'f#3h. a3q | e3h. a3q | d3h f#3h | b3h. a3q | a3h d4h | g3h b3h | bb3h g3h | d4h c#4h', .6); s.mel('cello', C, 'f#4h. e4q | c#4h e4h | d4h f#4h | d4h. b3q | a3h d4h | b3h g3h | bb3h g3h | f#3q a3q d4h', .58);
  s.mel('steel', B + 1, 're c#5e e5e a5e g5e e5e c#5q | rw | re f#4e a4e d5e c#5e a4e f#4q | rw | rw | rw | rq e5e g5e c#6e a5e e5q', .56); s.mel('steel', C + 1, 'rh rq e5e c#5e | rw | rq g5e f#5e d5e b4e g4q | rw | rq b4e d5e g5q e5q | rw | re a4e d5e f#5e a5q f#5e d5e', .6);
  s.mel('glock', C, 'rh a6q rq | rw | rh f#6q rq | rw | rh a6q rq | rw | rw | d7q rh.', .5); s.bass('bass', 0, 4, '1h. 5q', 28, .66); s.bass('bass', A, 8, '1q. 5e -q 5q | 1q. 5e -q 5e ae', 28, .64); s.bass('bass', B, 8, '1q. 1e 5q 8q | 1q. 5e 8q ae re', 28, .68); s.bass('bass', C, 8, '1q. 5e 8q 5q | 1q. 5e 8e 5e 3e ae', 28, .72); s.bass('bass', D, 4, '1q. 5e -h', 28, .7);
  s.hit(0, 4, { swish: '4.......4.......', teeth: '................|................|................|............3.44' }); s.hit(A, 8, { thump: '6.......5..3....', brush: '....4.......4...', shaker: '..3...4...3...4.' }); s.hit(A + 7, 1, { brush: '....4...4.4.5.55' }); s.hit(B, 8, { thump: '7.....4.6.......', brush: '....5.......5..3', shaker: '3.5.3.5.3.5.3.5.', bongoHi: '..4...4...4..44.', bongoLo: '......5.......5.', block: '5.....4.....5...|....4...5.......' }); s.hit(B + 7, 1, { brush: '....5.5.5.6.6677' }); s.hit(C, 8, { thump: '8.....5.7..4....', brush: '....6.......6..4', shaker: '425242524252425.', bongoHi: '..4.5.4...4.5.54', bongoLo: '......5...5.....', block: '5.....4.....5...|....4...5.......' }); s.hit(C, 1, { crash: '5...............' }); s.hit(D, 4, { thump: '6...............', swish: '4.......4.......', shaker: '..3...4...3...4.' });
  return s.dusk(2, 88, 'D minor', `Dmadd9 | Bbmaj7 | Gm7 | A7sus |
    Dm | A/C# | Bbmaj7 | Gm7 | Dm/F | Em7b5 | Gm6 | A7sus A7 |
    Gm | A/G | Fmaj7 | Bbmaj7 | Em7b5 | Fmaj7 | Gm Gm6 | A7sus A7 |
    Dm | A/C# | Bbmaj7 | Gm | Dm/F | Em7b5 | Gm6 A7 | Dm |
    Bbadd9 | C | Dm | A7sus`);
}

// ================================================================== RITA: A minor and up a third. A brass band chasing a crab round a car park.
function boss1(): Score {
  const s = new Score({ name: 'boss1', bpm: 156, key: 'A minor', swing: .5, form: [['intro', 4], ['A', 8], ['B', 8], ['C', 8], ['break', 4], ['A2', 8], ['turn', 4]], room: { sec: 1.2, gain: .36, damp: .4 }, echo: .75, echoGain: .4, lufs: -16.8 });
  const a = 'Am | E7 | Am | A7 | Dm | Am | B7 | E7 |';
  s.ch(`Am | Am | Am | E7 | ${a} F | G | C | E7/B | F | Dm | E7 | E7 | Cm | G7 | Cm | C7 | Fm | Cm | D7 | G7 | Am | Am | F | E7 | ${a} F | G | E7 | E7`);
  s.part('tpt', 'trumpet', 0, { lead: true }).part('brass', 'brass', -3).part('bone', 'bone', -4.5).part('surf', 'surf', 0, { lead: true, rev: .1 }).part('marimba', 'marimba', -5).part('organ', 'organ', -8.5).part('skank', 'steel6', -9, { twice: .7 }).part('bass', 'ebass', -2.5);
  kit(s, false, { boom: -3.5, crack: -4.5, hat: -14, open: -13, cowbell: -12, timbale: -8, conga: -11, slap: -12, tamb: -15, crash: -9, tomLo: -7, tomMid: -8, teeth: -11 });
  const A = 4, B = 12, C = 20, K = 28, D = 32, E = 40;
  const tune = "a4q> g#4e b4e -e f4e e4q | re g#4e b4e d5e e5e> d5e b4q | c5q b4e d5e -e a4e g4q | re c#5e e5e g5e a5e> g5e e5q | f5q.> e5e d5q a4q | e5q. d5e c5q a4q | d#5e f#5e a5q> f#5e d#5e b4q | g#4e b4e e5q> d5e b4e g#4e e4e";
  const riff = "a2q' g#2e b2e -e f2e e2q' | re e2e a2e c3e b2e a2e g#2e e2e";
  s.mel('bone', 0, `${riff} | ${riff}`.replace(/\| re e2e a2e c3e b2e a2e g#2e e2e$/, '| e2e g#2e b2e d3e e3e d3e b2e g#2e'), .84, 12); s.mel('brass', 2, "a4q'> g#4e b4e -e f4e e4q' | re e4e g#4e b4e d5e e5e g#5q'>", .8); s.mel('tpt', 3, 'rh rq re e4e', .7);
  s.mel('tpt', A, tune, .8); s.mel('tpt', D, tune, .9); s.mel('surf', C, tune, .84, 3); s.mel('marimba', D, tune, .66, 12);
  s.mel('tpt', B, 'c5q. a4e f5h/ | d5q. b4e g5h/ | e5q. c5e g5q a5q | g#5q. b5e> -h | a5q g5e f5e c5h | a5q f5e d5e a4h | g#4e a4e b4e c5e d5e e5e f5e g#5e | b5q> re b5e -q rq', .84);
  s.mel('surf', E, 'f4e a4e c5e f5e a5q c5q | g4e b4e d5e g5e b5q d5q | e5s e5s g#5s g#5s b5s b5s g#5s g#5s e5s e5s d5s d5s b4s b4s g#4s g#4s | e5q> re e5e -q rq', .84);
  s.mel('bone', A, "rw | re e3e g#3e b3e d4q' b3q' | rw | re a3e c#4e e4e g4q' e4q' | rw | rw | b3e d#4e f#4q d#4q b3q | e3e g#3e b3q e4q' rq", .74).mel('bone', D, "a3q' g#3e b3e -e f3e e3q' | re e3e g#3e b3e d4q' b3q' | a3q' g#3e b3e -e a3e g3q' | re a3e c#4e e4e g4q' e4q' | d3e f3e a3e d4e f4q' d4q' | c4e a3e e3e a3e c4q' a3q' | b3e d#4e f#4q d#4q b3q | e3e g#3e b3q e4q' rq", .8);
  s.mel('bone', C, "c4q' b3e d4e -e ab3e g3q' | rw | rw | rw | f3q. g3e ab3q c4q | eb4q. d4e c4q g3q | rw | g3e b3e d4e f4e g4q' rq", .78); s.mel('bone', E, "f3q'> rq f3q' a3e c4e | g3q'> rq g3q' b3e d4e | e3e g#3e b3e e4e d4q' b3q' | e3q'> re e3e -q rq", .84);
  s.comp('brass', A, 8, '................|................|..........X..X..|................', 60, 79, 3, .72); s.comp('brass', B, 7, '..X...X.........|..X...X...X.X...', 60, 79, 3, .76); s.comp('brass', B + 7, 1, 'X.....X.........', 60, 79, 3, .86); s.comp('brass', C, 8, '....X..X........|................|....X..X........|............X.X.', 60, 79, 3, .74); s.comp('brass', D, 8, '....X..X....X...|..X.........X.X.', 60, 79, 3, .8); s.comp('brass', E, 4, 'O...........X.X.|O...........X.X.|................|X.....X.........', 60, 79, 3, .86);
  s.arp('marimba', 0, 4, '0123210301232103', 57, 81, 4, .5, .5); s.arp('marimba', B, 8, '0123210301232103', 57, 81, 4, .58, .5); s.arp('marimba', C, 8, '0.23.12.0.23.12.', 60, 84, 4, .54, .5);
  s.comp('organ', A, 8, '..x...x...x...x.', 57, 76, 3, .58); s.comp('organ', B, 8, 'o.......o.......', 57, 76, 3, .56); s.comp('organ', C, 8, '..x...x...x...x.', 57, 76, 3, .62); s.comp('organ', D, 8, '..x...x...x...x.', 57, 76, 3, .62); s.comp('organ', E, 3, 'o.......o.......', 57, 76, 3, .6); s.strum('skank', 2, 30, '..D...D...D...D.', GTR, .6); s.strum('skank', D, 11, '..D...D...D...DU', GTR, .66);
  s.mel('bass', 0, `${riff} | ${riff}`.replace(/\| re e2e a2e c3e b2e a2e g#2e e2e$/, '| e2e g#2e b2e d3e e3e d3e b2e g#2e'), .8); s.bass('bass', A, 8, "1q 5q 8q 5q | 1q 3q 5q aq", 33, .76); s.bass('bass', B, 7, '1e 1e 5e 5e 8e 8e 5e 5e', 33, .78).bass('bass', B + 7, 1, "1q' re 1e -q aq", 33, .84); s.bass('bass', C, 8, '1q 5q 8q 5q | 1q 3q 5q aq', 33, .78); s.mel('bass', K, `${riff} | f2q' e2e g2e -e c3e a2q' | re e2e g#2e b2e d3e b2e g#2e e2e`, .84); s.bass('bass', D, 8, '1e 1e 5q 8q 5e 5e | 1e 1e 3q 5q aq', 33, .8); s.bass('bass', E, 3, '1e 1e 1e 1e 5e 5e 8e 8e', 33, .82).bass('bass', E + 3, 1, "1q' re 1e -q aq", 33, .86);
  s.hit(0, 2, { boom: '9.......9.......', tomLo: '......6.....6.66', cowbell: '6...6...6...6...', teeth: '..5...5...5.55..' }); s.hit(2, 1, { boom: '9...9...9...9...', crack: '....7.......7...', cowbell: '6...6...6...6...' }); s.hit(3, 1, { boom: '9...9...9.......', crack: '7.7.7.777788889.', timbale: '........7.7.8.88' });
  const main = { boom: '9...8...9...8...', crack: '....9.......9...|....9.......9..5', open: '..6...6...6...6.', cowbell: '7.5.75.57.57.5.5', conga: '..5..5....5..565', slap: '....6.......6...', tamb: '3.5.3.5.3.5.3.5.' };
  s.hit(A, 7, main); s.hit(B, 7, { ...main, cowbell: '7...7...7...7...', hat: '5.3.5.3.5.3.5.3.', boom: '9..79...9..79...' }); s.hit(C, 7, { ...main, tomLo: '7.....7.7.....7.', tomMid: '...6.......6....', cowbell: '................' }); s.hit(D, 7, { ...main, hat: '5.3.5.3.5.3.5.3.', boom: '9..79...9..79..7' }); s.hit(E, 2, { boom: '9..79...9..79...', crack: '....9.......9.77', cowbell: '7...7...7...7...', hat: '5.5.5.5.5.5.5.5.' }); s.hit(E + 2, 1, { boom: '9...9...9...9...', crack: '5566556677667788' }); s.hit(E + 3, 1, { boom: '9.....9.........', crack: '9.....9.........', timbale: '........7.78..88', teeth: '..........66....', tomLo: '............88..' });
  s.hit(A + 7, 1, { boom: '9...8...9.......', crack: '....9...8.888.88', timbale: '........7.7.7788' }); s.hit(B + 7, 1, { boom: '9.....9.........', crack: '9.....9.....7788', tomMid: '........88......', tomLo: '..........88....' }); s.hit(C + 7, 1, { boom: '9...8...9.......', crack: '....9.......8888', tomMid: '......7788......', tomLo: '..........88....' }); s.hit(D + 7, 1, { boom: '9...8...9.......', crack: '....9...7.778.88' });
  s.hit(K, 4, { boom: '9.......9.......', tomLo: '..7..7..7..7..7.', tomMid: '....6......6....', conga: '..6.66.6..6.66.6', cowbell: '6...6...6...6...', teeth: '..5...5.........|..5...5...5.55..' }); s.hit(K + 3, 1, { crack: '4.4.5.5.6.677889' }); for (const b of [2, A, B, C, D, E]) s.hit(b, 1, { crash: '8...............' });
  return s;
}

// ================================================================== THE LONG GOODBYE: B minor, rolling triplets. It comes up in one place and goes down in another.
function boss2(): Score {
  const s = new Score({ name: 'boss2', bpm: 144, key: 'B minor', form: [['intro', 4], ['A', 8], ['B', 8], ['bridge', 8], ['A2', 8], ['out', 4]], room: { sec: 1.8, size: 1.1, gain: .38, damp: .45 }, echo: 2 / 3, echoGain: .45, lufs: -16.8 });
  const a = 'Bm | Bm | G7 | F#7 | Bm | D | Em G7 | F#7 |';
  s.ch(`Bm | Bm | G7 | F#7 | ${a} Em | Bm | Em | Bm | G | A | F#7 | F#7 | Dm | Bb7 | Gm | A7 | Dm | F | Gm Bb7 | A7 F#7 | ${a} Bm | Bm | G7 | F#7`);
  s.part('organ', 'organ', 0, { lead: true, pan: -.05 }).part('surf', 'surf', -3.5, { pan: .25 }).part('brass', 'brass', 0, { lead: true }).part('eel', 'saw', 0, { lead: true }).part('strings', 'strings', -7).part('bone', 'bone', -5).part('bass', 'growl', -2.5).part('gtrL', 'chug', -7, { pan: -.7, fx: () => [amp(11, .5)] }).part('gtrR', 'power', -7, { pan: .7, fx: () => [amp(11, .5)] }).part('stabs', 'organ', -9, { pan: .3 });
  kit(s, false, { boom: -3.5, crack: -4.5, hat: -14, ride: -15, tomLo: -7, tomMid: -8, tomHi: -9, taiko: -6, crash: -9, cabasa: -16, gong: -9, teeth: -12, rim: -12 });
  const A = 4, B = 12, C = 20, D = 28, E = 36;
  const crawl = 'b1u b1t d2u b1t f2u e2t d2u c#2t | b1u b1t d2u f#2t a2u g2t f#2u f2t | g1u g1t b1u g1t d2u c#2t b1u g1t | f#1u f#1t a#1u c#2t e2u c#2t a#1u f#1t';
  const tune = 'b4q> a#4u c#5t -u g4t f#4q | rq d5u c#5t b4u f#4t -q | g4u b4t d5u f5t> -q e5u d5t | c#5q a#4q f#4q ru f#4t | b4q> a#4u c#5t -u g4t f#4q | a4u d5t f#5q> -u e5t d5q | g5u> e5t b4q f5u d5t b4q | a#4u c#5t e5u f#5t> -q ru f#4t';
  s.mel('bass', 0, crawl, .82); s.mel('bass', E, crawl, .88); s.mel('bone', 2, 'g2u g2t b2u g2t d3u c#3t b2u g2t | f#2u f#2t a#2u c#3t e3u c#3t a#2u f#2t', .8); s.mel('bone', E, crawl, .84, 12); s.mel('organ', A - 1, 'rh rq ru f#4t', .7);
  s.mel('organ', A, tune.replace(/ru f#4t$/, 'rq'), .8); s.mel('organ', D - 1, 'rh rq ru f#4t', .7).mel('organ', D, tune.replace(/ru f#4t$/, 'rq'), .88); s.mel('surf', A, tune.replace(/ru f#4t$/, 'rq'), .7, 12); s.mel('brass', D, tune.replace(/ru f#4t$/, 'rq'), .74, 0);
  s.mel('brass', B, 'g5q -u f#5t e5u f#5t g5q> | f#5q d5u b4t -h | g5q -u a5t b5u> a5t g5q | f#5q -u e5t d5h | b4q d5q g5q> -u f#5t | e5q c#5q a5q> -u g5t | f#5u> e5t c#5u a#4t f#5u e5t c#5u a#4t | g5u f#5t e5u d5t c#5u b4t a#4u g#4t', .82);
  s.mel('eel', C, 'd5h -u c#5t e5q/ | bb4h./ ab4q | g5h/ -u f#5t a5q/ | e5h/ c#5q a4q | d5u e5t f5u g5t a5h/ | c6h/ a5h/ | bb5q g5q/ ab5q/ f5q | e5u g5t a5q a#5u/ f#5t e5u c#5t', .8);
  s.mel('strings', B, 'b4h.* e5q* | d5h* f#5h* | e5h.* g5q* | d5h* b4h* | d5h* b4h* | c#5h* e5h* | a#4h* c#5h* | e5h* c#5h*', .56); s.pad('strings', C, 8, 53, 74, 4, .56); s.mel('strings', D, 'f#5h* d5h* | f#5h* b5h* | f5h* d5h* | e5h* c#5h* | f#5h* d5h* | a5h* f#5h* | b5h* g5h* | e5h* a#4h*', .52);
  s.mel('bone', C, 'd3h. a2q | bb2h. ab2q | g2h. d3q | a2h c#3h | d3h a2h | f3h c3h | g2h bb2h | a2h f#2h', .7); s.mel('bone', B, 'e3q> rq ru e3t g3q | b2q> rq ru b2t d3q | e3q> rq ru e3t g3q | b2q> rq ru b2t f#3q | g2q> rq ru b2t d3q | a2q> rq ru c#3t e3q | f#2q a#2q c#3q e3q | f#3q e3q c#3q a#2q', .76);
  s.bass('bass', A, 8, '1u 1t 1u 1t 5u 5t 1u 1t | 1u 1t 3u 1t 5u 3t 1u at', 30, .8); s.bass('bass', B, 8, '1u 1t 1u 1t 8u 7t 5u 1t', 30, .82); s.bass('bass', C, 7, '1h. 5q | 1h. aq', 30, .74).bass('bass', C + 7, 1, '1h 1u 1t 5u 5t', 30, .78); s.bass('bass', D, 8, '1u 1t 1u 1t 5u 5t 8u 1t | 1u 1t 3u 1t 5u 3t 1u at', 30, .86);
  s.riff('gtrL', 'gtrR', 0, 4, 'c.cc.cc.cP..', 35, .82); s.riff('gtrL', 'gtrR', A, 8, 'c.cc.cP..c.c|c.cc.cc.cP..', 35, .8); s.riff('gtrL', 'gtrR', B, 8, 'P..c.cP..c.c', 35, .8); s.riff('gtrL', 'gtrR', C + 4, 4, 'P...........', 35, .74); s.riff('gtrL', 'gtrR', D, 12, 'c.cc.cP..c.c|c.cc.cc.cP..', 35, .86); s.comp('stabs', B, 8, '..x..x..x..x', 57, 76, 3, .6); s.comp('stabs', C, 4, 'o...........', 57, 76, 3, .5);
  s.hit(0, 3, { boom: '9..9....8...', taiko: '9.....8.....', tomLo: '..6..6..6..6', cabasa: '5.35.35.35.3', teeth: '.........5.5|............' }); s.hit(3, 1, { boom: '9..9..9..9..', crack: '7.77.7888999', tomLo: '......888...' });
  const main = { boom: '9....89.....|9....89..8..', crack: '...9.....9..', hat: '6.46.46.46.4', cabasa: '4.54.54.54.5', tomLo: '.....5.....5' }; s.hit(A, 7, main); s.hit(B, 7, { ...main, ride: '7.57.57.57.5', hat: '............', boom: '9..8.89..8.8' }); s.hit(D, 7, { ...main, ride: '6.46.46.46.4', taiko: '8...........', boom: '9..8.89..8.8' }); s.hit(E, 3, { boom: '9..9..9..9..', crack: '...9.....9.7', taiko: '9.....8.....', tomLo: '..6..6..6..6', hat: '6.66.66.66.6' }); s.hit(E + 3, 1, { boom: '9..9..9.....', crack: '6677788.8999', tomLo: '.........888' });
  s.hit(C, 4, { taiko: '9...........|9.....5.....', gong: '7...........|............', rim: '......5.....', cabasa: '4..5..4..5..', teeth: '..........44|............' }); s.hit(C + 4, 3, { boom: '9.....7.....', crack: '......9.....', ride: '6..5..6..5..', taiko: '9...........' }); s.hit(C + 7, 1, { boom: '9..9..9..9..', crack: '4.45.56.6789', tomHi: '......88....', tomMid: '........88..', tomLo: '..........99' });
  s.hit(A + 7, 1, { boom: '9..9..9.....', crack: '...9..7.7888', tomMid: '......888...', tomLo: '.........888' }); s.hit(B + 7, 1, { boom: '9..9..9..9..', crack: '...8..8.8...', tomHi: '888.........', tomMid: '...888......', tomLo: '......888999' }); s.hit(D + 7, 1, { boom: '9..9..9.....', crack: '...9..777888' }); for (const b of [0, A, B, C, C + 4, D, D + 4, E]) s.hit(b, 1, { crash: '8...........' });
  return s;
}

// ================================================================== THE CHAIRMAN: D minor, then F minor. The board has met. The board has teeth.
function boss3(): Score {
  const s = new Score({ name: 'boss3', bpm: 166, key: 'D minor', form: [['intro', 8], ['A', 8], ['A1', 8], ['B', 8], ['bridge', 8], ['A2', 8]], room: { sec: 2.1, size: 1.2, gain: .38, damp: .42 }, echo: .75, echoGain: .35, lufs: -16.6 });
  s.ch(`Dm | Dm | Bb | A7 | Dm | Dm | Bb | A7 |
    Dm | Dm | Bb | C | Dm | F | Gm | A7 |
    Dm | Dm/C | Bb | C | Dm | F | Gm | C7 |
    Fm | Dbmaj7 | Ab | Eb | Fm | Db | Bbm | C7 |
    Dm | Dm/C | Bm7b5 | Bbmaj7 | Gm6 | Gm6 | A7sus | A7 |
    Dm | Dm/C | Bb | C | Dm | F | Gm | A7`);
  s.part('brass', 'brass', 0, { lead: true }).part('strings', 'strings', -2.5, { lead: true }).part('choir', 'choir', -5).part('chLead', 'choir', 0, { lead: true }).part('bone', 'bone', -4).part('organ', 'organ', -9).part('spic', 'strings', -8, { pan: .3 }).part('bass', 'growl', -2.5).part('gtrL', 'chug', -6, { pan: -.72, fx: () => [amp(12, .5)] }).part('gtrR', 'power', -6.5, { pan: .72, fx: () => [amp(12, .5)] }).part('bell', 'bell', -8);
  kit(s, false, { boom: -3.5, crack: -4.5, snare: -9, hat: -14, ride: -15, tomLo: -7, tomMid: -8, tomHi: -9, taiko: -5, crash: -9, gong: -9, teeth: -13, clave: -19 });
  const A = 8, A1 = 16, B = 24, C = 32, D = 40;
  s.mel('bone', 0, "d3q. c#3e e3q. bb2e | a2h. rq | bb2q. a2e d3q. f3e | e3q c#3q a2q rq | d3q. c#3e e3q. bb2e | a2h. a2e c#3e | d3q f3q bb3q f3q | e3q g3q a3q c#4q", .8);
  s.mel('brass', 7, 'rh rq re a4e | d5q.> c#5e e5q. bb4e | a4h. re a4e | bb4q. a4e d5q. c5e | g4q c5q e5q g5q | f5q.> e5e d5q a4q | c5q. d5e f5q a5q | bb5q.> a5e g5q d5q | c#5e e5e g5e bb5e a5q re a4e', .84);
  s.mel('brass', A1, 'd5q.> c#5e e5q. bb4e | a4q. c5e e5q a5q | d5q. f5e bb5q. a5e | g5q e5q c5q e5q | f5q.> g5e a5q d5q | c6q.> bb5e a5q f5q | bb5q. a5e g5q bb5q | g5q> e5q c5q rq', .88);
  s.mel('strings', B - 1, 'rh rq re c5e | f5q.> e5e g5q. db5e | c5q -e db5e f5q ab5q | c6q.> bb5e ab5q eb5q | bb5q. g5e eb5h | ab5q.> g5e f5q c5q | f5q. ab5e db6q> ab5q | f5q. db5e bb4q db5q | e5q g5q bb5q c6q', .84); s.mel('brass', B, 'rw | rh rq f4e ab4e | rw | rh g4e bb4e eb5q | rw | rh f4e ab4e db5q | rw | c5q> e5q g5q bb5q>', .74);
  s.mel('chLead', C, 'd5h. f5q | e5h c5h | d5h. a4q | d5h f5h | g5h. bb5q/ | e5h d5h | d5h e5h | c#5q e5q g5q a5q', .8);
  s.mel('brass', D - 1, 'rh rq re a4e | d5q.> c#5e e5q. bb4e | a4q. c5e e5q a5q | d5q. f5e bb5q. a5e | g5q c6q> g5q e5q | f5q.> g5e a5q d6q> | c6q. bb5e a5q f5q | bb5q.> a5e g5q d5q | c#5e e5e g5e bb5e a5h>', .94);
  s.mel('strings', D, 'a5h g5h | e5h c6h | f5h d6h | e6h c6h | d6h a5h | a5h c6h | d6h bb5h | a5q g5q e5q c#5q', .7);
  s.pad('choir', 4, 4, 50, 72, 4, .5); s.pad('choir', A1, 8, 55, 74, 4, .55); s.pad('choir', B, 8, 55, 75, 4, .62); s.pad('choir', D, 8, 57, 77, 4, .7); s.pad('organ', C, 8, 53, 72, 4, .56); s.comp('organ', A1, 8, '..x...x...x...x.', 57, 76, 3, .55); s.comp('organ', D, 8, '..x...x...x...x.', 57, 76, 3, .6);
  s.arp('spic', 4, 4, '0.1.2.1.0.1.2.3.', 57, 77, 4, .55, .24); s.arp('spic', A, 8, '0010200100102001', 57, 77, 4, .55, .22); s.arp('spic', B, 8, '0121012101210123', 60, 80, 4, .55, .22); s.arp('spic', C + 4, 4, '0.1.2.3.2.1.2.3.', 57, 77, 4, .55, .24);
  s.mel('bone', A1, 'd3h. a2q | c3h. e3q | bb2h. d3q | c3h e3h | d3h f3h | f3h a3h | g3h d3h | c3q e3q g3q c4q', .76); s.mel('bone', B, 'f3h. c3q | db3h. f3q | ab3h eb3h | eb3h g3h | f3h c3h | db3h ab3h | bb2h db3h | c3q e3q g3q bb3q', .78); s.mel('bone', D, 'd3q. c#3e e3q. bb2e | a2q. c3e e3h | d3q. f3e bb3h | g3q e3q c3q e3q | d3q. e3e f3q a3q | c4q. a3e f3h | g3q. bb3e d4h | c#4q a3q e3q a2q', .86);
  s.bass('bass', 4, 4, '1e 1e 1e 1e 1e 1e 1e 1e', 28, .7); s.mel('bass', 0, 'd2w | d2w | bb1w | a1h. rq', .7); s.bass('bass', A, 16, '1e 1s 1s 1e 1s 1s 1e 1s 1s 5e 8e', 28, .8); s.bass('bass', B, 8, '1e 1s 1s 1e 1s 1s 5e 5s 5s 8e 5e', 28, .82); s.bass('bass', C, 7, '1w', 28, .72).bass('bass', C + 7, 1, '1e 1e 1e 1e 1e 1e 1e 1e', 28, .8); s.bass('bass', D, 8, '1e 1s 1s 1e 1s 1s 1e 1s 1s 5e 8e', 28, .88);
  s.riff('gtrL', 'gtrR', 4, 4, 'P...............', 38, .76); s.riff('gtrL', 'gtrR', A, 16, 'c.ccc.ccc.ccP...|c.ccc.ccP...P...', 38, .82); s.riff('gtrL', 'gtrR', B, 8, 'P.....c.P.....cc', 38, .82); s.riff('gtrL', 'gtrR', C + 4, 3, 'P...............', 38, .74); s.riff('gtrL', 'gtrR', C + 7, 1, 'c.c.c.c.cccccccc', 38, .82); s.riff('gtrL', 'gtrR', D, 8, 'c.ccc.ccc.ccP...|c.ccc.ccP...P...', 38, .88);
  s.hit(0, 4, { taiko: '9.......7..6....|9.......7.7.7...', gong: '7...............|................|................|................', clave: '5.......4.......', teeth: '................|............4.44' }); s.mel('bell', 0, 'd4w | rw | d4w | rw | d4w | rw | d4w | rw', .7); s.mel('bell', C, 'd4w | rw | d4w | rw | g4w | rw | a4w | rw', .75);
  s.hit(4, 3, { taiko: '9..6..6.9..6..6.', snare: '6.446.446.446.66', boom: '9.......9.......' }); s.hit(7, 1, { boom: '9...9...9...9...', crack: '5.5.6.6.77778899', tomLo: '........7.7.8888' });
  const main = { boom: '9.779.779.779.77', crack: '....9.......9...', hat: '6...6...6...6...', taiko: '8...............|................' }; s.hit(A, 7, main); s.hit(A1, 7, { ...main, ride: '6.4.6.4.6.4.6.4.', hat: '................' }); s.hit(B, 7, { boom: '9.....7.9.7.....', crack: '....9.......9..5', ride: '7.5.7.5.7.5.7.5.', snare: '..3.4.3...3.4.33', taiko: '9...............' }); s.hit(D, 7, { ...main, ride: '7.5.7.5.7.5.7.5.', taiko: '9.......8.......', snare: '..3.4.3...3.4.33' });
  s.hit(C, 4, { taiko: '9...............|9.......5..5....', gong: '7...............|................|................|................' }); s.hit(C + 4, 3, { boom: '9.......7.......', crack: '........9.......', ride: '6...5...6...5...', taiko: '9...............' }); s.hit(C + 7, 1, { boom: '9...9...9...9...', crack: '4444555566778899', tomHi: '........88......', tomMid: '..........88....', tomLo: '............8899' });
  s.hit(A + 7, 1, { boom: '9...9...9.......', crack: '....9...7.778888', tomMid: '........88......', tomLo: '..........88....' }); s.hit(A1 + 7, 1, { boom: '9...9...9.......', crack: '..8.9.88........', tomHi: '........888.....', tomMid: '...........88...', tomLo: '.............999' }); s.hit(B + 7, 1, { boom: '9...9...9...9...', crack: '9...9...9.8.8899' }); s.hit(D + 7, 1, { boom: '9...9...9...9...', crack: '..8.9.8.7788....', tomLo: '............9999', tomMid: '........88......' }); for (const b of [4, A, A + 4, A1, A1 + 4, B, B + 4, C, D, D + 4]) s.hit(b, 1, { crash: '8...............' });
  return s;
}

// ================================================================== VICTORY: F major. Claim settled. Drinks are on expenses.
function victory(): Score {
  const s = new Score({ name: 'victory', bpm: 126, key: 'F major', swing: .56, form: [['fanfare', 4], ['A', 8], ['A1', 8], ['tag', 4]], room: { sec: 1.6, gain: .42 }, echo: .75, echoGain: .4, lufs: -16.8 });
  s.ch(`F | Bb/F | F | C7 | F | D7 | Gm7 | C7 | F | D7 | Gm7 C7 | F | Bb | Bbm6 | F/C | D7 | G7 | C7 | F D7 | Gm7 C7 | F | Db | Eb | F C7`);
  s.part('brass', 'brass', 0, { lead: true }).part('steel', 'steel', 0, { lead: true, pan: .08 }).part('whistle', 'whistle', -2, { lead: true }).part('stab', 'brass', -4.5, { pan: -.15 }).part('bone', 'bone', -5).part('uke', 'uke', -7, { twice: .6 }).part('marimba', 'marimba', -8).part('strings', 'strings', -8.5).part('bass', 'ebass', -2.5).part('glock', 'glock', -10);
  kit(s, false, { boom: -4, clap: -8, snare: -7, tamb: -14, shaker: -17, conga: -11, congaLo: -12, cowbell: -14, timbale: -9, crash: -9, teeth: -13, taiko: -7, tomLo: -8, tomMid: -9 });
  const A = 4, B = 12, T = 20;
  s.mel('brass', 0, 'f5q.> e5e g5q. d5e | c5h. c5e d5e | f5q.> g5e a5q c6q> | bb5q g5q e5q re c5e', .88); s.mel('bone', 0, 'f3q. e3e g3q. d3e | f3h. rq | f3q. e3e f3q a3q | c4q bb3q g3q rq', .8);
  s.mel('steel', A, 'f5q e5e g5e> -q d5e c5e | a4e c5e -q f#5q a5e g5e | f5e d5e bb4q -e d5e f5e g5e | e5q. c5e rq re c5e | f5q e5e g5e> -q d5e c5e | c5e f#5e a5q> -e c6e a5e f#5e | g5e bb5e d6q> bb5e g5e e5q | f5q. c5e f5q rq', .8);
  s.mel('steel', B, 'd5q. f5e bb5q f5q | db5q. f5e g5q bb5q | a5q.> f5e c5q f5q | f#5q a5q c6q> a5q | b5q.> g5e f5q d5q | e5q g5q bb5q> g5q | a5e c6e -q a5e f#5e d5q | bb5e g5e d5q e5e g5e c6q>', .82); s.mel('whistle', B, 'd6q. f6e bb6q f6q | db6q. f6e g6q bb6q | a6q.> f6e c6q f6q | f#6q a6q c7q> a6q | b6q.> g6e f6q d6q | e6q g6q bb6q> g6q | a6e c7e -q a6e f#6e d6q | bb6e g6e d6q e6e g6e c7q>', .6);
  s.mel('brass', T, 'a5q.> f5e c5q f5q | ab5q.> f5e db5q ab5q | bb5q. g5e eb5q bb5q | a5q> f5q e5q re c5e', .9); s.mel('glock', T, 'f6q a6q c7q a6q | f6q ab6q db7q ab6q | g6q bb6q eb7q bb6q | f6q rq g6q rq', .6); s.comp('stab', A, 8, '................|......X..X......|................|......X...X.X...', 58, 77, 3, .72); s.comp('stab', B, 8, '..X...X.........|......X..X......', 58, 77, 3, .74); s.comp('strings', 0, 4, 'o...............', 57, 77, 4, .56); s.pad('strings', B, 12, 57, 77, 4, .6);
  s.strum('uke', A, 16, 'D.dUxUdU', UKE, .6); s.strum('uke', T, 4, 'D.dUDUdU', UKE, .64); s.arp('marimba', A, 16, '0.231.32|.02.1032', 57, 79, 4, .56, 1); s.mel('bone', T, 'f3h. c3q | db3h. ab3q | eb3h. bb3q | f3q a3q g3q c3q', .8);
  s.bass('bass', 0, 4, '1q 1q 5q 8q', 29, .78); s.bass('bass', A, 16, '1q. 5e 8e 5e 6e 5e | 1q. 5e 8e 5e 3e ae', 29, .76); s.bass('bass', T, 4, '1e 1e 5e 5e 8e 8e 5e 5e', 29, .82);
  s.hit(0, 3, { boom: '9.......9.......', snare: '6..66.6.6..66.66', taiko: '8.......7.......', tamb: '5...5...5...5...' }); s.hit(3, 1, { boom: '9.......9.......', snare: '7.7.7.777788889.', tomLo: '........7.7.8.8.' }); const main = { boom: '9...8...9...8...', clap: '....8.......8...', shaker: '3.5.3.5.3.5.3.5.', conga: '..5.5.5...5.5.65', congaLo: '......6...6.....', cowbell: '6...5.5.6...5...', snare: '....5..3....5...' }; s.hit(A, 7, main); s.hit(A + 7, 1, { ...main, timbale: '........7.78.788' }); s.hit(B, 7, { ...main, tamb: '3.5.3.5.3.5.3.5.' }); s.hit(B + 7, 1, { boom: '9...8...9.......', snare: '6.6.7.778.888899', tomMid: '........7.7.....', teeth: '..5...5.........' }); s.hit(T, 3, { ...main, tamb: '5.5.5.5.5.5.5.5.', taiko: '8.......7.......' }); s.hit(T + 3, 1, { boom: '9...9...9.......', snare: '7...7...7.788899', teeth: '..........66....' }); for (const b of [0, 2, A, B, T, T + 1, T + 2]) s.hit(b, 1, { crash: '7...............' });
  return s;
}

const MAKE: Record<TuneName, () => Score> = { menu, key, cove, rock, boss1, boss2, boss3, victory };
export const score = (t: TuneName) => MAKE[t]();

/** Measured corrections in dB, so that each part's level against the melody is what the score asks for. Made by tests/audio/render.mjs --balance. */
export const TRIM: Partial<Record<TuneName, Record<string, number>>> = {
  menu: { gtr: -1.4, acc: -5.6, whistle: -9.7, kal: 0.9, kalLead: -4.7, pluck: 4, uke: 2.3, twin: 1, strings: -7.1, cello: -3.5, steel: -0.6, bass: 2.1, glock: 2.2, thump: 3.8, brush: 7.8, shaker: 13.1, block: 10.7, teeth: 10.4, bongoHi: 6.5, bongoLo: 5.5, swish: 11.5, crash: 3.7 },
  key: { whistle: -8.6, steelLead: -5, steel: -1.2, marimba: 0.1, roll: -2.6, uke: 0, twin: 0.7, pluck: 8.7, bass: 1.5, pad: -6.4, thump: 3.7, rim: 8.1, shaker: 9.5, bongoHi: 4.9, bongoLo: 3.8, block: 6.5, blockLo: 8, teeth: 5.6, hbass: -3.4, hbrass: -10.6, hbone: -7, hstrum: -3.3, boom: -4.1, clap: 0.3, snare: 0.6, tamb: 10.8, conga: 4.7, congaLo: 3.8, slap: 2.6, cowbell: 7, timbale: 0.2, crash: 1.6 },
  cove: { acc: -6.2, clar: -7.5, flute: -7.1, under: -5.9, gtr: -0.6, strum: 0.7, bass: 1.9, strings: -9, kal: 3.1, thump: 4.2, swish: 8.9, brush: 7.8, tamb: 11.6, teeth: 14.2, fiddle: -3.4, hbass: -4.6, hstrum: -4.2, hbone: -6.7, taiko: -3.8, tomLo: 3.1, tomMid: 5.3, clap: 1.9, tambH: 10.3, rim: 7.9, crash: 0.9, snare: 0.7 },
  rock: { gtr: -10, mute: -8.2, vibes: 0.7, vlead: -4.9, organ: -11, bass: 1.4, low: -8.8, pad: -5.1, thump: 2.8, tomLo: 6, tomMid: 6.4, rim: 9, ride: 14.8, shaker: 12.3, teeth: 10.8, taiko: 0.4, gong: 6.1, hbass: -5.2, hgtr: -11.1, hopen: -14.7, hbrass: -11.4, horgan: -8.6, boom: -4.6, crack: -4.9, hat: 9.8, open: 9.6, tomHi: -2.9, tomMidH: -2.2, tomLoH: -4.1, taikoH: -2.6, tamb: 12.3, crash: -0.6 },
  boss1: { tpt: -10.4, brass: -11.2, bone: -8, surf: -12.8, marimba: -2.6, organ: -10.4, skank: -4.5, bass: -4.4, boom: -5.9, crack: -5, hat: 10.9, open: 8.2, cowbell: 4.3, timbale: -0.6, conga: 2.3, slap: 4.9, tamb: 11.1, crash: -1, tomLo: 0.5, tomMid: 2, teeth: 7.7 },
  boss2: { organ: -14.2, surf: -10.2, brass: -8.9, eel: -9.9, strings: -4.3, bone: -8.2, bass: -5.8, gtrL: -10.9, gtrR: -14, stabs: -9.3, boom: -5.7, crack: -5, hat: 8.5, ride: 8.3, tomLo: 3.1, tomMid: -2.5, tomHi: -2.9, taiko: -3.3, crash: -0.7, cabasa: 10.2, gong: 0.4, teeth: 8.6, rim: 8.9 },
  boss3: { brass: -10.2, strings: -7.2, choir: -9, chLead: -7.3, bone: -8.9, organ: -10.7, spic: -0.9, bass: -5.5, gtrL: -12.8, gtrR: -14.9, bell: -0.3, boom: -7.6, crack: -5.2, snare: 3, hat: 9.4, ride: 7.1, tomLo: -3.7, tomMid: -2, tomHi: -3.1, taiko: -4, crash: -1.2, gong: 1.6, teeth: 9.9, clave: 9.9 },
  victory: { brass: -10.4, steel: -4.9, whistle: -7.9, stab: -9.7, bone: -8.7, uke: -0.6, marimba: 0.4, strings: -7.9, bass: -3.9, glock: -2.4, boom: -4.1, clap: 0.3, snare: -0.9, tamb: 11.5, shaker: 12.2, conga: 3.2, congaLo: 3.5, cowbell: 8.1, timbale: -1.3, crash: 1.1, teeth: 6.8, taiko: -2.3, tomLo: -0.7, tomMid: 0.1 },
};

/** Turns the written parts into hits for the desk: human timing, human loudness, alternating renderings of repeated notes. */
export function mixes(s: Score, raw = false): { calm: Mix; heat: Mix | null } {
  const len = Math.round(s.seconds * SR), make = (heat: boolean): Mix | null => {
    const tracks: Track[] = [];
    for (const p of s.parts.values()) for (const side of p.twice ? [-1, 1] : [0]) {
      if (!!p.heat !== heat || !p.notes.length) continue; const st = STRIP[p.inst]!, r = new Rng(s.seed ^ hash(p.name + (side > 0 ? ' again' : ''))), drum = DRUM[p.inst] as Drum | undefined, inst = INST[p.inst] as Inst | undefined, hits: Hit[] = []; let last = -1, take = 0;
      const late = p.late ?? st.late ?? 0, loose = drum ? .0028 : p.inst === 'chug' || p.inst === 'power' || p.inst === 'growl' ? .002 : .0045;
      for (const n of [...p.notes].sort((a, b) => a.b - b.b)) {
        const t = s.sec(n.b) + late + clamp(r.g(), -2, 2) * loose, v = clamp(n.v * (1 + r.g() * .045), .06, 1), q = Math.max(.1, Math.round(v * 8) / 8), d = Math.max(.03, Math.round((s.sec(n.b + n.d) - s.sec(n.b)) * 50) / 50); if (n.b - last > .02) { take = (take + 1 + Math.floor(r.next() * 2)) % 4; last = n.b; }
        const ring = p.inst === 'marimba' || p.inst === 'steel' || p.inst === 'kalimba' || p.inst === 'glock' || p.inst === 'bell' || p.inst === 'chug', id = drum ? `${p.inst} ${q} ${take}` : `${p.inst} ${n.m} ${q} ${ring ? 0 : d} ${n.from} ${side > 0 ? 'b' : ''}${take % (d > 1.2 ? 1 : 3)}`;
        hits.push({ at: t * SR, key: id, make: drum ? () => drum(q, new Rng(hash(id))) : () => inst!(n.m, d, q, new Rng(hash(id)), n.from), g: (v / q) ** 1.5, pan: 0 });
      }
      const wide = p.inst === 'brass' || p.inst === 'bone' || p.inst === 'strings' || p.inst === 'pad' || p.inst === 'choir' || p.inst === 'crash';
      tracks.push({ name: p.name, hits, gain: db((side ? -3 : 0) + p.rel + (raw ? 0 : TRIM[s.name]?.[p.name] ?? 0)), pan: side ? side * p.twice! : p.pan ?? st.pan, rev: p.rev ?? st.rev, dly: p.dly ?? st.dly ?? 0, fx: (p.fx ?? st.fx)?.() ?? [], stereo: wide });
    }
    return tracks.length ? { tracks, len, room: s.room, echo: { sec: s.echo * 60 / s.bpm, fb: .34, gain: s.echoGain }, lufs: heat ? HEAT[s.name] ?? -20 : s.lufs, glue: heat ? .4 : .42, air: s.air, wide: heat ? 1 : s.wide } : null;
  };
  return { calm: make(false)!, heat: make(true) };
}
/** How loud the fight layer is on its own. Together with the calm layer it lands about a decibel above it. */
const HEAT: Partial<Record<TuneName, number>> = { key: -21, cove: -21, rock: -21 };
/** The figure all the tunes share, as steps in semitones: sunny, stormy (raised seventh), smoky (natural minor). */
export const MOTIF: readonly (readonly number[])[] = [[5, -1, 3, -5, -2], [5, -1, 3, -6, -1], [5, -2, 4, -6, -1]];
