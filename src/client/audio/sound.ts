// Plays everything: two aligned music layers per island, a bank of effects placed in the world, held loops, and gibberish for the locals.
// All of it is rendered by our own code in a worker (see synth.ts, songs.ts, sfx.ts). There are no audio files.
import { Bag, footfall } from '../foley.ts';
import type { Move } from '../gfx/choreo.ts';
import { BEATS, type BeatName } from '../../shared/reload.ts';
import { dropped, handled, MECH, type Dropped, type Fidget } from './mech.ts';
import type { LunchSound } from '../lunch.ts';
import type { Meta } from '../../net/protocol.ts';
import { FX, NPCS, QUESTS, SPECIES, TRICK, W } from '../../shared/content.ts';
import { beat, note } from '../../shared/tricks.ts';
import { payout, readReels, RUNG, rungs, spinEnd, stops, tense, tier } from '../../shared/slots.ts';
import type { Tread } from '../steps.ts';
import type { Ask, Reply } from './jobs.ts';

export type Tune = 'menu' | 'key' | 'cove' | 'rock' | 'boss1' | 'boss2' | 'boss3' | 'victory';
export type UiSound = 'move' | 'ok' | 'back' | 'error' | 'open' | 'swap' | 'join' | 'leave' | 'coin' | 'quest' | 'tick' | 'tip' | 'award';
export type LoopName = 'reel' | 'sea' | 'wind' | 'birds' | 'lava' | 'fire' | 'zap' | 'sing' | 'heartbeat';

const RATE = 44100, FADE = 1.5, VOICES = 28, SAME = 4, SAME_MS = 60, /* the biggest island with both layers, and its giant */ TUNE_BYTES = 83e6;
/** The tune most likely to be needed next, rendered quietly in advance so a boss never waits for its band: as soon as one may turn up, and not before, because it takes 24 MB. */
const NEXT: Partial<Record<Tune, Tune>> = { key: 'boss1', cove: 'boss2', rock: 'boss3' };
const LOOPS: Partial<Record<LoopName, string>> = { sea: 'sea', wind: 'wind', birds: 'birds', lava: 'lava', fire: 'fireloop', zap: 'zaploop', sing: 'linesing' };
const clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x, rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** Gives the numbers back at once. A tune is 26 MB, and the browser does not count these when it decides whether to clean up. */
const spill = (ch: Float32Array<ArrayBuffer>[]) => { for (const d of ch) (d.buffer as ArrayBuffer & { transfer(n: number): ArrayBuffer }).transfer(0); };
interface Loaded { calm: AudioBuffer; heat: AudioBuffer | null; asked: boolean; used: number }
interface Deck { tune: Tune; t0: number; gain: GainNode; hot: GainNode; calm: AudioBufferSourceNode; heat: AudioBufferSourceNode | null; gone: number }
interface Voice { n: string; src: AudioBufferSourceNode; gain: GainNode; level: number; end: number }
interface Held { src: AudioBufferSourceNode; gain: GainNode; vol: number; rate: number; dead: number }
/** One layer of an effect. g: loudness, r: speed, far: how far it carries, all: never quieter than this, t: delay, duck: how far the music steps back, hold: for how long. */
interface Lay { n: string; /** Keep the pitch exactly as written. */ exact?: boolean; /** Nothing above this pitch, in hertz. */ cut?: number; /** It is an echo already and needs no other. */ echo?: boolean; g?: number; r?: number; far?: number; all?: number; t?: number; duck?: number; hold?: number }

/** The highest pitch that gets through: everything on land, half of it with your ears in the waves, hardly any under water. Danger dulls the world too. */
export const cutoff = (under: boolean, swim: number, danger: number) => under ? 520 - 90 * danger : Math.max(900, 20000 * .17 ** danger * .13 ** swim);
/** How far the one who is nearest is from the bell: anybody can ring it. */
export const nearest = (all: readonly { x: number; z: number }[], b: { x: number; z: number } | undefined): number => b ? all.reduce((d, p) => Math.min(d, Math.hypot(p.x - b.x, p.z - b.z)), 1e3) : 1e3;
/** May a boss turn up soon? Its job is on, or you have beaten it before and somebody is near the bell (`d` metres away). `was`: the last answer. */
export const bossSoon = (m: Pick<Meta, 'isle' | 'quest' | 'step' | 'beaten'> | null, d: number, was: boolean): boolean => { if (!m) return false; const q = QUESTS[m.quest]; return q?.isle === m.isle && q.goal === 'boss' && m.step === 1 || (m.beaten[m.isle] ?? 0) > 0 && d < (was ? 80 : 60); };
/** How each island answers a shot. The key is flat: only the open water rolls it back, late and softly. The cove has cliffs all round, near and hard. The rock is one big hollow stone, slow and dark. g: how loud, r: how high and quick, cut: how bright, t: how late. */
export const ECHO = [{ g: .8, r: 1, cut: 20000, t: .03 }, { g: 1.15, r: 1.14, cut: 20000, t: 0 }, { g: 1, r: .88, cut: 1500, t: .015 }] as const;
const ISLE: Partial<Record<Tune, number>> = { key: 0, boss1: 0, cove: 1, boss2: 1, rock: 2, boss3: 2 };
/** The n-th round of one long burst: how loud and how bright. The first ones hit hard; after that the ear has had enough of the top end. */
export const tired = (n: number): readonly [number, number] => n < 1 ? [1, 20000] : [1 - .26 * (1 - Math.exp(-n / 5)), 9000 + 11000 * Math.exp(-n / 6)];
/** Whose arm goes which way: forehand, and backhand if the next cut follows within a second, the same rule the hands go by. */
export const swing = () => { const arms = new Map<number, { t: number; back: boolean }>(); return (who: number, t: number, flat: boolean): string => { if (flat) return 'swing.1'; const a = arms.get(who), back = !!a && !a.back && t - a.t < .95; arms.set(who, { t, back }); return back ? 'swing.back' : 'swing.0'; }; };
/** The same click in a small gun and in a big one. */
const CLICK: Record<number, number> = { [W.flare]: 1.25, [W.staple]: 1, [W.shred]: .9, [W.harpoon]: .82 }, GUN: Partial<Record<number, number>> = { [FX.flare]: W.flare, [FX.staple]: W.staple, [FX.shred]: W.shred, [FX.harpoon]: W.harpoon };
/** A blade that lands on nothing alive: by material. */
const EDGE = ['blade.sand', 'blade.sand', 'blade.wood', 'blade.rock', '', 'blade.rock'];
export class Sound {
  /** A boss may turn up soon, so its band gets ready. */ soon = false; muted = false; vol = { master: .8, sfx: .9, music: .6 }; ready = false; heat = 0; danger = 0; under = false; /** 1 while you swim. */ swim = 0; ear = { x: 0, y: 0, z: 0, yaw: 0 };
  private ctx: AudioContext | null = null; private master!: GainNode; private sfx!: GainNode; private music!: GainNode; private duck!: GainNode; private tone!: BiquadFilterNode; private dry!: GainNode; private sends: GainNode[] = []; private room: ConvolverNode | null = null; private space: AudioBuffer | null = null;
  private bank = new Map<string, AudioBuffer[]>(); private bag = new Bag(); private turn = new Map<string, number>(); private voices: Voice[] = []; private recent = new Map<number, number[]>(); private held = new Map<string, Held>();
  private tunes = new Map<Tune, Loaded>(); private want: Tune | null = null; private deck: Deck | null = null; private leaving: Deck[] = [];
  private job: { tune: Tune; heat: boolean; stop: () => void } | null = null; private banking = false; private tries = 0; private failed = new Set<string>();
  private isle = 0; private arm = swing(); private swung = { t: -9, x: 0, z: 0 }; /** Who has fired how many rounds without a pause, and when the last. */ private burst = new Map<number, { n: number; t: number }>(); /** What each of them held last. */ private gun = new Map<number, number>();
  private reelAt = 0; private beatAt = 0; private set = { m: -1, s: -1, u: -1, h: -1, f: -1 }; private talk: { left: number; at: number; n: number; voice: number; out: GainNode; src: AudioBufferSourceNode[] } | null = null; private duckEnd = 0;

  // ------------------------------------------------------------------ starting up
  /** Fills the bank. Needs no sound card, so it can run while the title screen is still waiting for a click. */
  private stock() {
    if (this.banking || this.ready || this.tries > 1) return; this.banking = true; this.tries++;
    this.run({ kind: 'bank' }, r => {
      if (r.kind === 'clip') this.bank.set(r.clip.name, r.clip.stereo ? [this.make(r.clip.data, r.clip.rate)] : r.clip.data.map(d => this.make([d], r.clip.rate)));
      else if (r.kind === 'room') { this.space = this.make([r.l, r.r], RATE); if (this.room) this.room.buffer = this.space; } else if (r.kind === 'done') { this.ready = true; this.banking = false; } else if (r.kind === 'failed') { this.banking = false; this.stock(); }
    });
  }
  /** Call on the first click or key press. Safe to call again and again. */
  start() {
    if (this.ctx) { if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {}); return; }
    let c: AudioContext; try { c = new AudioContext({ sampleRate: RATE, latencyHint: 'interactive' }); } catch { try { c = new AudioContext(); } catch { return; } } this.ctx = c;
    const G = (to: AudioNode, v = 1) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    // master > limiter > a last soft corner > out. The browser's compressor adds its own make-up gain, so take that back first.
    const corner = c.createWaveShaper(), n = 1025, curve = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1, a = Math.abs(x); curve[i] = a < .8 ? x : Math.sign(x) * (.8 + .18 * Math.tanh((a - .8) / .18)); } corner.curve = curve; corner.connect(c.destination);
    const limit = c.createDynamicsCompressor(); limit.threshold.value = -7; limit.knee.value = 5; limit.ratio.value = 14; limit.attack.value = .002; limit.release.value = .14; limit.connect(G(corner, .68)); this.master = G(limit, this.vol.master);
    this.tone = c.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 20000; this.tone.Q.value = .5; this.tone.connect(this.master);
    this.sfx = G(this.tone, this.vol.sfx); this.dry = G(this.sfx); this.music = G(this.tone, this.vol.music); this.duck = G(this.music);
    const room = c.createConvolver(); room.normalize = false; room.connect(this.sfx); this.sends = [.05, .16, .34].map(v => G(room, v)); this.room = room; if (this.space) room.buffer = this.space;
    setInterval(() => this.tick(), 50); void c.resume().catch(() => {});
    this.stock();
    if (this.want) { if (this.tunes.has(this.want)) this.cross(this.want); else this.fetch(); }
  }
  private make(ch: Float32Array<ArrayBuffer>[], rate: number) { const b = new AudioBuffer({ length: ch[0]!.length, numberOfChannels: ch.length, sampleRate: rate }); ch.forEach((d, i) => b.copyToChannel(d, i)); spill(ch); return b; }
  /** A whole tune is 26 MB: copied a slice at a time, so no frame waits for it. */
  private pour(ch: Float32Array<ArrayBuffer>[], done: (b: AudioBuffer) => void): () => void {
    const n = ch[0]!.length, b = new AudioBuffer({ length: n, numberOfChannels: ch.length, sampleRate: RATE }), STEP = 1 << 18; let at = 0, over = false;
    const go = () => { if (over) { spill(ch); return; } ch.forEach((d, i) => b.copyToChannel(d.subarray(at, Math.min(n, at + STEP)), i, at)); at += STEP; if (at < n) setTimeout(go, 4); else { spill(ch); done(b); } }; go(); return () => { over = true; };
  }
  /** Runs a job in its own worker, which is thrown away afterwards so its memory goes back. Without workers it runs here, a few milliseconds at a time. */
  private run(ask: Ask, got: (r: Reply) => void): () => void {
    let over = false, w: Worker | null = null, heard = false; const last = (r: Reply) => r.kind === 'done' || r.kind === 'stem' || r.kind === 'failed', stop = () => { over = true; w?.terminate(); w = null; };
    const take = (r: Reply) => { if (over) return; heard = true; const end = last(r); if (end) stop(); got(r); };
    const slow = () => { if (over) return; void import('./jobs.ts').then(m => { const g = m.work(ask), slice = () => { const until = performance.now() + 5; while (!over && performance.now() < until) { const s = g.next(); if (s.done) return; if (s.value) take(s.value); } if (!over) setTimeout(slice, 12); }; slice(); }).catch(e => take({ kind: 'failed', why: String(e) })); };
    try { w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }); w.onmessage = (e: MessageEvent<Reply>) => take(e.data); w.onerror = e => { e.preventDefault(); w?.terminate(); w = null; if (heard) take({ kind: 'failed', why: e.message }); else slow(); }; w.postMessage(ask); } catch { slow(); }
    return stop;
  }
  volume(master: number, sfx: number, music: number) { this.vol = { master, sfx, music }; this.levels(); }
  private levels() {
    const c = this.ctx; if (!c) return; const t = c.currentTime, s = this.set, m = this.muted ? 0 : clamp(this.vol.master, 0, 1), f = clamp(this.vol.sfx, 0, 1), u = clamp(this.vol.music, 0, 1);
    if (m !== s.m) { s.m = m; this.master.gain.setTargetAtTime(m, t, .03); } if (f !== s.s) { s.s = f; this.sfx.gain.setTargetAtTime(f, t, .03); } if (u !== s.u) { s.u = u; this.music.gain.setTargetAtTime(u, t, .03); }
  }

  // ------------------------------------------------------------------ twenty times a second
  private tick() {
    const c = this.ctx; if (!c) return; const t = c.currentTime, s = this.set; this.levels();
    const d = clamp(this.danger, 0, 1), f = cutoff(this.under, this.swim, d); if (Math.abs(f - s.f) > f * .01) { s.f = f; this.tone.frequency.cancelScheduledValues(t); this.tone.frequency.setTargetAtTime(f, t, this.under ? .06 : .18); }
    const h = clamp(this.heat, 0, 1); if (Math.abs(h - s.h) > .01 || (h === 0 && s.h !== 0)) { s.h = h; const g = this.deck?.hot.gain; if (g) { g.cancelScheduledValues(t); g.setTargetAtTime(h, t, h > g.value ? .35 : 1.1); } }
    if (d > .03) { if (this.beatAt < t) this.beatAt = t + .02; if (this.beatAt < t + .12) { this.beat(this.beatAt, .25 + .6 * d); this.beatAt += 60 / (66 + 62 * d); } }
    for (let i = this.voices.length - 1; i >= 0; i--) if (this.voices[i]!.end < t) this.voices.splice(i, 1);
    for (const [n, l] of this.held) if (l.dead && t > l.dead) { l.src.stop(); l.src.disconnect(); l.gain.disconnect(); this.held.delete(n); }
    for (let i = this.leaving.length - 1; i >= 0; i--) if (t > this.leaving[i]!.gone) { const k = this.leaving.splice(i, 1)[0]!; this.kill(k); this.tidy(); }
    this.speak(t); this.next();
  }
  /** The heart goes round the low-pass: it is inside your head. */
  private beat(at: number, v: number) { const c = this.ctx!, b = this.bank.get('heart')?.[0]; if (!b) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = v * clamp(this.vol.sfx, 0, 1); s.connect(g).connect(this.master); s.start(at); s.onended = () => g.disconnect(); }

  // ------------------------------------------------------------------ music
  /** Changes the tune. If it still has to be rendered, the old one plays on until the new one is ready. */
  play(tune: Tune | null) {
    if (tune === this.want) return; this.want = tune; if (tune) this.isle = ISLE[tune] ?? this.isle; if (tune) this.failed.delete(tune + false);
    if (this.job && this.job.tune !== tune) { const t = this.tunes.get(this.job.tune); if (this.job.heat && t) t.asked = false; this.job.stop(); this.job = null; }
    if (!this.ctx) { this.stock(); this.fetch(); return; }
    if (!tune) { this.leave(FADE); return; }
    if (this.deck?.tune === tune) return;
    if (this.tunes.has(tune)) this.cross(tune); else { if (tune === 'victory') this.leave(1.2); if (this.away > this.ctx.currentTime) this.away = this.ctx.currentTime + 2; else this.fetch(); }
  }
  /** The boat leaves. What this island's band still had to play is thrown out now, and the next one tunes up when the new island stands: the graphics chip needs that room for a moment. */
  sail() {
    const c = this.ctx; if (!c) return; this.away = c.currentTime + 8; if (this.job?.heat) { const t = this.tunes.get(this.job.tune); if (t) t.asked = false; } this.job?.stop(); this.job = null; const d = this.deck, got = d && this.tunes.get(d.tune); for (const t of [...this.tunes.keys()]) if (!this.busy(t)) this.tunes.delete(t);
    if (d?.heat && got && this.heat < .02 && d.hot.gain.value < .004) { d.heat.stop(); d.heat.disconnect(); d.heat = null; got.heat = null; got.asked = false; }
  }
  /** Until when nothing new is made. */ private away = 0;
  private fetch() { const t = this.want; if (t && !this.tunes.has(t)) this.render(t, false); }
  private render(tune: Tune, heat: boolean) {
    if (this.job || this.failed.has(tune + heat)) return;
    let halt = () => {}; const job = { tune, heat, stop: () => halt() }; this.job = job;
    const got = (buf: AudioBuffer | null) => {
      if (this.job !== job) return; this.job = null; const have = this.tunes.get(tune);
      if (heat) { if (have) { have.heat = buf; if (this.deck?.tune === tune) this.addHeat(this.deck, have); } return; }
      if (!buf) return; this.evict(tune); this.tunes.set(tune, { calm: buf, heat: null, asked: false, used: performance.now() }); if (this.ctx && this.want === tune && this.deck?.tune !== tune) this.cross(tune);
    };
    halt = this.run({ kind: 'stem', tune, heat }, r => { if (r.kind !== 'stem') { this.failed.add(tune + heat); if (this.job === job) this.job = null; } else if (r.l && r.r) halt = this.pour([r.l, r.r], got); else got(null); });
  }
  /** Quiet moments are for homework: the fight layer first, then the boss. */
  private next() {
    if (this.job || this.leaving.length || this.banking || this.away > this.ctx!.currentTime) return; const t = this.want; if (!t) return; const got = this.tunes.get(t); if (!got) { this.fetch(); return; } if (this.deck?.tune !== t) return;
    if (NEXT[t]) for (const k of [...this.tunes.keys()]) if (k !== NEXT[t] && !this.busy(k)) this.tunes.delete(k); /* the last island's, the title's */
    if (!got.asked && NEXT[t]) { got.asked = true; this.render(t, true); return; } const n = NEXT[t]; if (n && this.soon && !this.tunes.has(n)) this.render(n, false); if (n && !this.soon && !this.busy(n)) this.tunes.delete(n);
  }
  private size() { let b = 0; for (const t of this.tunes.values()) b += (t.calm.length + (t.heat?.length ?? 0)) * 8; return b; }
  private busy(t: Tune) { return this.deck?.tune === t || this.leaving.some(d => d.tune === t); }
  /** Never more than two tunes in memory: if both are sounding, the one on its way out goes at once. */
  private evict(incoming: Tune) { while (this.tunes.size >= 2 && this.leaving.length && ![...this.tunes.keys()].some(k => k !== incoming && !this.busy(k))) { const d = this.leaving.shift()!; this.cut(d); } const idle = [...this.tunes].filter(([k]) => k !== incoming && !this.busy(k)).sort((a, b) => +(a[0] in NEXT) - +(b[0] in NEXT) || a[1].used - b[1].used); /* islands last: you come back to them */ while (this.tunes.size >= 2 && idle.length) this.tunes.delete(idle.shift()![0]); }
  private tidy() { const idle = [...this.tunes].filter(([k]) => !this.busy(k)).sort((a, b) => a[1].used - b[1].used); while (idle.length && (this.size() > TUNE_BYTES || this.tunes.size > 2)) this.tunes.delete(idle.shift()![0]); }
  /** Out in a blink, but not on a step. */
  private cut(d: Deck) { const t = this.ctx!.currentTime, g = d.gain.gain, v = g.value; g.cancelScheduledValues(0); g.setValueAtTime(v, t); g.linearRampToValueAtTime(0, t + .04); d.calm.stop(t + .05); d.heat?.stop(t + .05); d.calm.onended = () => { d.calm.disconnect(); d.heat?.disconnect(); d.hot.disconnect(); d.gain.disconnect(); }; }
  private cross(tune: Tune) {
    const c = this.ctx!, got = this.tunes.get(tune)!; got.used = performance.now(); const first = !this.deck && !this.leaving.length; this.leave(FADE);
    const gain = c.createGain(), hot = c.createGain(), calm = c.createBufferSource(), t0 = Math.ceil((c.currentTime + .04) * c.sampleRate) / c.sampleRate; gain.gain.value = 0; hot.gain.value = clamp(this.heat, 0, 1); hot.connect(gain); gain.connect(this.duck); calm.buffer = got.calm; calm.loop = true; calm.connect(gain); calm.start(t0);
    this.ramp(gain.gain, 0, 1, t0, first ? .5 : FADE); const d: Deck = { tune, t0, gain, hot, calm, heat: null, gone: 0 }; this.deck = d; while (this.leaving.length > 3) this.cut(this.leaving.shift()!); if (got.heat) this.addHeat(d, got, true);
  }
  /** Equal power, so the middle of a crossfade does not sag. */
  private ramp(p: AudioParam, from: number, to: number, at: number, sec: number) { const n = 33, k = new Float32Array(n); for (let i = 0; i < n; i++) { const u = i / (n - 1); k[i] = to > from ? from + (to - from) * Math.sin(u * Math.PI / 2) : to + (from - to) * Math.cos(u * Math.PI / 2); } p.cancelScheduledValues(at); p.setValueCurveAtTime(k, at, sec); }
  private leave(sec: number) { const d = this.deck, c = this.ctx; if (!d || !c) return; this.deck = null; const t = c.currentTime + .01, g = d.gain.gain.value; d.gain.gain.cancelScheduledValues(0); d.gain.gain.setValueAtTime(g, t); this.ramp(d.gain.gain, g, 0, t + .005, sec); d.gone = t + sec + .1; if (d.heat && this.heat < .02 && d.hot.gain.value < .004) { d.heat.stop(); d.heat.disconnect(); d.heat = null; } this.leaving.push(d); }
  private kill(d: Deck) { d.calm.stop(); d.calm.disconnect(); d.heat?.stop(); d.heat?.disconnect(); d.hot.disconnect(); d.gain.disconnect(); }
  /** Starts the fight layer in step with the calm one, on an exact sample. If the fight is already on, it fades in. */
  private addHeat(d: Deck, got: Loaded, fresh = false) { const c = this.ctx!, b = got.heat; if (!b || d.heat) return; const k = Math.max(0, Math.ceil((c.currentTime + .05 - d.t0) * RATE)), s = c.createBufferSource(); s.buffer = b; s.loop = true; s.connect(d.hot); s.start(d.t0 + k / RATE, (k % b.length) / RATE); d.heat = s; if (!fresh) { d.hot.gain.cancelScheduledValues(0); d.hot.gain.setValueAtTime(0, c.currentTime); } this.set.h = -1; }
  /** The band leans back for something important. */
  private lean(by: number, hold: number) { const c = this.ctx; if (!c) return; const t = c.currentTime, g = this.duck.gain; if (t + hold < this.duckEnd && g.value <= 1 - by + .05) return; this.duckEnd = t + hold; const v = g.value; g.cancelScheduledValues(t); g.setValueAtTime(v, t); g.setTargetAtTime(1 - by, t, .035); g.setTargetAtTime(1, t + hold, .4); }

  // ------------------------------------------------------------------ one-shots
  private shot(name: string, level: number, rate = 1, pan = 0, cut = 20000, wet = 0, when = 0, pick = -1, band = 0): Voice | null {
    const c = this.ctx, list = this.bank.get(name); if (!c || !list?.length || level < .012) return null;
    const i = pick >= 0 ? pick % list.length : (this.turn.get(name) ?? Math.floor(Math.random() * list.length)) % list.length; this.turn.set(name, list.length > 2 ? i + 1 + Math.floor(Math.random() * (list.length - 1)) : i + 1);
    const t = c.currentTime + when, b = list[i]!, dur = b.duration / rate;
    if (this.voices.length >= VOICES) { let k = -1, low = level; this.voices.forEach((v, j) => { const w = v.level * clamp((v.end - t) * 3, .15, 1); if (w < low) { low = w; k = j; } }); if (k < 0) return null; const v = this.voices.splice(k, 1)[0]!; v.gain.gain.cancelScheduledValues(0); v.gain.gain.setTargetAtTime(0, c.currentTime, .012); v.src.stop(c.currentTime + .07); }
    const src = c.createBufferSource(), gain = c.createGain(); src.buffer = b; src.playbackRate.value = rate; gain.gain.value = level; src.connect(gain); let out: AudioNode = gain; const used: AudioNode[] = [gain];
    if (cut < 15000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = .4; out.connect(f); out = f; used.push(f); }
    if (band) { const f = c.createBiquadFilter(); f.type = 'peaking'; f.frequency.value = band; f.Q.value = .9; f.gain.value = 5; out.connect(f); out = f; used.push(f); }
    if (Math.abs(pan) > .02) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); out.connect(p); out = p; used.push(p); }
    out.connect(this.dry); if (wet > 0 && this.room?.buffer) out.connect(this.sends[wet - 1]!); src.start(t); const v: Voice = { n: name, src, gain, level, end: t + dur }; this.voices.push(v); src.onended = () => { for (const n of used) n.disconnect(); const k = this.voices.indexOf(v); if (k >= 0) this.voices.splice(k, 1); }; return v;
  }
  /** Something happened in the world. The meaning of a and b depends on the code; see layers(). */
  fx(code: number, x: number, y: number, z: number, a: number, b: number, me: number, c = 0) {
    if (code === FX.travel) this.sail();
    if (!this.ctx) return; const now = performance.now(), sec = now / 1000; if (code === FX.swing) this.swung = { t: sec, x, z }; else if (code === FX.impact && b === W.case && sec - this.swung.t < .12 && Math.hypot(x - this.swung.x, z - this.swung.z) < 4) b = -1; /* a blade, not a float: both have the number 0 */ if (GUN[code] !== undefined) this.gun.set(a, GUN[code]); else if (code === FX.reload) this.gun.set(a, b); const log = (this.recent.get(code) ?? []).filter(t => now - t < SAME_MS); if (log.length >= SAME) return; const own = OWNED.has(code) ? a === me : code === FX.hit || code === FX.style || code === FX.tricks ? b === me : false, lays = this.layers(code, a, b, own, c); if (!lays.length) return; log.push(now); this.recent.set(code, log); if (code === FX.spin) this.still(/^(win\.|hopper)/); /* a new pull: the band packs up */ if (code === FX.boom) this.still(/^fizz$/, .05); if (code === FX.staple) this.still(/^staple\.tail$/, .14); /* the echo of this round drowns the last one's, or twelve of them would pile up every second */
    const dx = x - this.ear.x, dy = y - this.ear.y, dz = z - this.ear.z, d = Math.hypot(dx, dy, dz), sn = Math.sin(this.ear.yaw), cs = Math.cos(this.ear.yaw), side = (dx * cs - dz * sn) / Math.max(1.5, d), ahead = (-dx * sn - dz * cs) / Math.max(1.5, d);
    for (const l of lays) { const near = 1 / (1 + d / (7 * (l.far ?? 1))), g = (l.g ?? 1) * (own ? Math.max(1, near) : Math.max(l.all ?? 0, near * .92)); this.shot(l.n, g, (l.r ?? 1) * (l.exact ? 1 : rnd(.965, 1.035)), own ? 0 : side * .85, Math.min(l.cut ?? 20000, own ? 20000 : 21000 / (1 + d / (22 * (l.far ?? 1))) * (ahead < 0 ? .8 : 1)), l.echo ? 0 : own ? 1 : d < 14 ? 1 : d < 45 ? 2 : 3, l.t ?? 0); if (l.duck && (own || near > .16 || l.all)) this.lean(l.duck, l.hold ?? .35); }
  }
  /** Which clips an event is made of. */
  private layers(code: number, a: number, b: number, own: boolean, c = 0): Lay[] {
    const z = (v: number, top: number) => clamp(Math.round(v) || 0, 0, top), sp = SPECIES[z(a, SPECIES.length - 1)], heavy = sp?.big ? .76 : sp && sp.mass > 10 ? .9 : 1.06;
    switch (code) {
      case FX.cast: return [{ n: 'cast', g: own ? .8 : .7, r: .92 + .2 * clamp(b, 0, 1) }];
      case FX.hookIn: return [{ n: 'hookIn', g: .8, far: 2 }];
      case FX.bite: return [{ n: 'bite', g: own ? 1.1 : .5, far: 1.5 }];
      case FX.hooked: return [{ n: 'hooked', g: own ? .9 : .5, far: 1.5 }];
      case FX.snap: return [{ n: 'snap', g: own ? 1 : .6 }];
      case FX.slack: return [{ n: 'slack', g: own ? .8 : .4 }];
      case FX.launch: return b ? [{ n: 'launch.1', far: 5, all: .3, duck: .3, hold: .5 }] : [{ n: 'launch.0', far: 3 }];
      case FX.splash: { const k = z(a, 3); return [{ n: 'splash.' + k, far: [1, 1.4, 2.4, 4][k]!, ...(k === 3 ? { duck: .25 } : {}) }]; }
      case FX.swing: return [{ n: this.arm(a, performance.now() / 1000, b > 0), g: own ? .85 : .7 }];
      case FX.bonk: return [{ n: b > 1.5 ? 'bonk.2' : b < .75 ? 'bonk.0' : 'bonk.1', far: 1.4 }]; /* home run, a colleague, a chop */
      case FX.hit: return [{ n: 'hit', g: own ? .8 : .7, r: clamp(1.18 - a / 220, .72, 1.18) }];
      case FX.armor: return [{ n: 'armor', g: .85 }];
      case FX.impact: { const k = z(a, 5); return [{ n: b < 0 && EDGE[k] || 'impact.' + k, g: .8 }]; }
      case FX.staple: { const t = performance.now() / 1000, last = this.burst.get(a), n = last && t - last.t < .3 ? last.n + 1 : 0, [g, cut] = tired(n); this.burst.set(a, { n, t }); return [{ n: 'staple', g: (own ? .72 : .8) * g, cut, far: 1.8 }, this.back('staple', .75 * g, 2.6)]; }
      case FX.flare: return [{ n: 'flare', g: own ? .85 : .9, far: 2.6 }, { n: 'flare.hiss', g: .55, t: .02, far: 2 }, this.back('flare', .6, 4)];
      case FX.shred: return [{ n: 'shred', g: own ? .85 : .95, far: 3.2, duck: .18, hold: .2 }, this.back('shred', .75, 5)];
      case FX.harpoon: return [{ n: 'harpoon', g: own ? .85 : .95, far: 5, duck: .22, hold: .25 }, this.back('harpoon', .85, 8)];
      case FX.reload: return own ? [] /* heard step by step, from your own hands: see gear() */ : MECH(b, BEATS[z(c, BEATS.length - 1)]!, false).map(m => ({ n: m.n, g: .45 * m.g, r: m.r, t: m.t, far: .7 }));
      case FX.dry: return [{ n: 'dry', g: own ? .8 : .35, r: CLICK[this.gun.get(a) ?? W.staple] ?? 1, far: .6 }];
      case FX.boom: { const k = z(a, 3) > 1 ? 2 : 1, far = 2.4 + k * 1.3, lean = { all: k > 1 ? .22 : 0, duck: .25 + .1 * k, hold: .25 + .2 * k }; return b >= 1 ? [{ n: 'boom.wet', r: k > 1 ? .84 : 1, far, ...lean }] : [{ n: 'boom.' + k, far, ...lean }, { n: 'boom.debris', r: k > 1 ? .85 : 1, g: .8, t: .03, far: 2 }, this.back('boom', .8, far * 1.7)]; }
      case FX.fizz: return own || a < 0 ? [{ n: 'fizz', g: .7 }] /* your own lever is heard from your hand, and a fish has none */ : [{ n: 'fizz', g: .7 }, { n: 'spoon', g: .5 }];
      case FX.kill: return [{ n: 'kill', r: heavy * (1 + .05 * clamp(b - 1, 0, 4)), far: 2.4 }, ...(sp?.big ? [{ n: 'land.3', far: 2, t: .03 }] : [])];
      case FX.style: case FX.tricks: return own ? [] /* combo() counts them out */ : [{ n: 'style', g: .35, r: code === FX.style ? 1 : 1.12, far: 2 }];
      case FX.sell: return [{ n: a >= 120 || b >= 2 ? 'sell.1' : 'sell.0', r: 1 + .025 * clamp(b - 1, 0, 5), far: 2.4, all: .25 }];
      case FX.buy: return [{ n: 'buy', g: own ? .9 : .6 }];
      case FX.grab: return [{ n: 'grab', g: own ? .7 : .5 }];
      case FX.toss: return [{ n: 'toss', g: own ? .75 : .6, r: 1.1 - .2 * clamp(b, 0, 1) }];
      case FX.land: { const k = z(a, 3); return [{ n: 'land.' + k, far: 1 + k * .7, ...(k === 3 ? { duck: .15, hold: .15 } : {}) }]; }
      case FX.hurt: return [{ n: 'hurt', g: own ? .95 : .6 }, ...(own && b >= 18 ? [{ n: 'land.2', g: .7 }] : [])];
      case FX.down: return [{ n: 'down', g: own ? 1 : .8, far: 3, all: .35, duck: .35, hold: 1.2 }];
      case FX.revive: return [{ n: 'revive', g: own ? 1 : .7, far: 2 }];
      case FX.respawn: return [{ n: 'respawn', g: own ? .9 : .5 }];
      case FX.eat: return [{ n: 'eat', g: own ? .9 : .6 }];
      case FX.sizzle: return [{ n: 'sizzle', g: .8 }];
      case FX.cooked: return [{ n: 'cooked', far: 3, all: .2 }];
      case FX.burnt: return [{ n: 'burnt', far: 1.6 }];
      case FX.spin: { const r = readReels(a), at = stops(r), l: Lay[] = [{ n: 'spin', g: .95, exact: true, duck: .7, hold: spinEnd(r) }]; const won = payout(r); at.forEach((t, i) => { l.push({ n: i === 1 ? 'stop.tight' : 'stop', t, r: i === 2 ? 1.04 : 1, exact: true, far: 1.3 }); if (i < 2 || won) l.push({ n: 'chime', t, r: 2 ** ([0, 4, r[0] === r[1] && r[1] === r[2] ? 12 : 7][i]! / 12), g: .8, exact: true, far: 1.3 }); else l.push({ n: 'clank', t, g: .8, exact: true, far: 1.1 }); }); if (tense(r)) l.push({ n: 'match', t: at[1], g: .7, exact: true, far: 1.6 }, { n: 'tense', t: at[1], exact: true, duck: .45, hold: at[2] }); return l; }
      case FX.win: return tier(c) > 1 ? [{ n: 'win.1', far: 3, all: .3, duck: .35, hold: 3, exact: true }, ...Array.from({ length: tier(c) > 2 ? 2 : 1 }, (_, i): Lay => ({ n: 'hopper', t: .12 + i * 1.5, r: 1 + i * .07, g: .8, far: 2.4, exact: true })), ...rungs(c).map((_, i, l): Lay => ({ n: 'badge', t: i * RUNG, r: 2 ** ([0, 4, 7, 12, 16][i + 5 - l.length]! / 12), g: .5, exact: true, far: 2 }))] : [{ n: 'win.0', far: 1.6 }];
      case FX.lose: return [{ n: 'lose', g: .9 }];
      case FX.scare: return [{ n: 'yelp.' + z(b, 4), g: .9, r: .72 + .3 * (NPCS[z(a, NPCS.length - 1)]!.voice), far: 1.5 }];
      case FX.rico: return [{ n: 'rico', g: .9, far: 1.8 }];
      case FX.talk: return [{ n: 'talk', g: .8 }];
      case FX.questDone: return [{ n: 'questDone', all: .85, duck: .55, hold: 1.7 }];
      case FX.questNew: return [{ n: 'questNew', all: .8, duck: .3, hold: .7 }];
      case FX.denture: return [{ n: 'denture', r: 1 + .035 * clamp(a, 0, 8), all: .5, duck: .2, hold: .8 }];
      case FX.roar: return [{ n: 'roar.' + z(a, 2), far: 9, all: .55, duck: .5, hold: 1.8 }];
      case FX.slam: return [{ n: b >= 1 ? 'slam.1' : 'slam.0', r: a === 0 ? 1.12 : a === 1 ? 1 : .88, far: 4, all: .25, duck: .3, hold: .3 }];
      case FX.bossHit: return [{ n: 'bossHit', g: .85, r: clamp(1.15 - a / 400, .78, 1.15), far: 3.5, all: .25 }];
      case FX.phase: return [{ n: 'phase', all: .8, duck: .5, hold: 1.4 }, { n: 'roar.' + z(a, 2), g: .6, r: 1.1, t: .6, far: 9, all: .4 }];
      case FX.bossDead: return [{ n: 'bossDead', r: a === 0 ? 1.08 : a === 1 ? 1 : .9, all: .95, duck: .7, hold: 3 }];
      case FX.shock: return [{ n: a >= 1 ? 'shock.1' : 'shock.0', far: 1.8 }];
      case FX.spit: return [{ n: 'spit', far: 1.5 }];
      case FX.fire: return [{ n: 'fire', far: 1.6 }];
      case FX.puff: return [{ n: 'puff', far: 1.3 }];
      case FX.steal: return [{ n: 'steal', all: .4, far: 2 }];
      case FX.travel: return [{ n: 'travel', all: .85, duck: .4, hold: 2.6 }];
      case FX.wave: return [{ n: 'wave', g: own ? .7 : .8, far: 1.8 }];
      case FX.bossTell: return a < 0 ? [{ n: 'swing.1', g: .6, far: 2 }] /* a small fish winding up, not a giant */ : [{ n: 'tell.' + z(a, 2), far: 6, all: .45 }];
      case FX.clamp: return [{ n: 'clamp', far: 1.4 }];
      case FX.bounce: return [{ n: 'bounce', far: 1.3 }];
      case FX.tooth: return [{ n: 'tooth', far: 6, all: .6, duck: .25, hold: .4 }];
      case FX.chomp: return [{ n: 'chomp.' + z(a, 2), far: 3.5, all: .2, duck: .15, hold: .15 }];
      case FX.coin: return [{ n: 'coin', g: .8, r: rnd(.95, 1.12) }];
      default: return []; // tracers fly in silence
    }
  }
  /** One note for each bonus, climbing, then the total. */
  combo(l: readonly number[], total: number) {
    const n = l.length, b = beat(n); l.forEach((_, i) => { this.shot('badge', .6 + .02 * i, 2 ** (note(i, n) / 12), i % 2 ? .14 : -.14, 20000, 1, i * b); });
    if (total >= TRICK.wow) { this.shot('wow', 1, 1, 0, 20000, 1, n * b); this.lean(.45, 1.6 + n * b); } else if (n > 1) this.shot('total', .75, 1 + .03 * Math.min(6, n), 0, 20000, 1, n * b);
  }
  /** What the island gives back. */
  private back(n: string, g: number, far: number): Lay { const E = ECHO[this.isle]!; return { n: n + '.tail', g: g * E.g, r: E.r, cut: E.cut, t: E.t, far, echo: true }; }
  /** Turning something over in your hands. kind: 0 the rod, 1 to 6 the weapons, 7 whatever you carry. */
  handle(n: Fidget, kind: number, wet = false) { const m = wet && n === 'lift' ? { n: 'grab', g: .5, r: .85 } : wet && n === 'slap' ? { n: 'squish', g: .6, r: 1 } : handled(n, kind); this.shot(m.n, m.g, m.r * rnd(.94, 1.06), rnd(-.1, .2)); }
  /** Another thing comes into your hands: steel out of its sheath, a sling, a sleeve. id: a weapon, or -1 for the rod. */
  drawn(id: number) { if (id === W.case) this.shot('blade.draw', .8, rnd(.97, 1.03), .1, 20000, 1); else this.shot(id === W.staple || id === W.shred || id === W.harpoon ? 'sling' : 'cloth', .8, id === W.harpoon ? .9 : rnd(.95, 1.05), .1); }
  /** One step of a reload in your own hands, on the picture that shows it. */
  gear(ev: BeatName | Move, id: number) { for (const m of MECH(id, ev, true)) this.shot(m.n, .8 * m.g, m.r * rnd(.975, 1.025), .06, 20000, 1, m.t ?? 0); }
  /** One tooth of a slot machine's ratchet: the faster the reel, the higher and lighter. */
  notch(v: number, side: number, far: number) { this.shot('notch', (.3 + .38 * (1 - Math.min(1, v))) / (1 + far * far * .06), .82 + .34 * v, side, 20000 / (1 + far / 8), 0); }
  /** Something you let go of has landed. hard: 0 to 1. */
  fell(what: Dropped, surf: number, wet: number, x: number, y: number, z: number, hard = .6) { this.at(dropped(what, surf, wet), x, y, z, .35 + .75 * hard, rnd(.94, 1.07)); }
  /** A noise at a place, for things only this computer knows about. */
  at(n: string, x: number, y: number, z: number, g = 1, r = 1, far = 1) { const dx = x - this.ear.x, dz = z - this.ear.z, d = Math.hypot(dx, y - this.ear.y, dz), side = (dx * Math.cos(this.ear.yaw) - dz * Math.sin(this.ear.yaw)) / Math.max(1.5, d); this.shot(n, g / (1 + d / (7 * far)), r, side * .85, 21000 / (1 + d / (22 * far)), d < 14 ? 1 : 2); }
  /** Things on the lunch table. */
  lunch(n: LunchSound, level = 1, rate = 1) { this.shot('lunch.' + n, level, rate); }
  ui(kind: UiSound) { this.shot('ui.' + kind, .8, kind === 'move' ? rnd(.97, 1.04) : 1); }
  /** One footfall, or one swimming stroke. How loud, how high and how bright was decided by whoever moved the foot. */
  tread(t: Tread) { for (const l of footfall(t, Math.random)) this.shot(l.n, l.g, l.r, l.pan, l.cut, 0, l.t ?? 0, this.bag.next(l.n, this.bank.get(l.n)?.length ?? 1), l.band); }
  jump() { this.shot('jump', .8, rnd(.95, 1.06)); }

  // ------------------------------------------------------------------ held sounds
  /** Call every frame with how loud and how fast; zero lets it go. */
  loop(name: LoopName, volume: number, pitch = 1) {
    const c = this.ctx; if (!c) return; const t = c.currentTime, v = Number.isFinite(volume) ? clamp(volume, 0, 1.5) : 0, p = Number.isFinite(pitch) ? clamp(pitch, .2, 4) : 1;
    if (name === 'reel') { if (v < .01) { this.reelAt = 0; return; } const list = this.bank.get('reel'); if (!list) return; if (this.reelAt < t) this.reelAt = t + .005; for (let n = 0; this.reelAt < t + .07 && n < 6; n++) { const s = c.createBufferSource(), g = c.createGain(); s.buffer = list[Math.floor(Math.random() * list.length)]!; s.playbackRate.value = clamp(.9 + p * .1, .85, 1.25) * rnd(.97, 1.03); g.gain.value = v * rnd(.75, 1); s.connect(g).connect(this.dry); s.start(this.reelAt); s.onended = () => g.disconnect(); this.reelAt += 1 / clamp(15 * p, 3, 42) * rnd(.94, 1.06); } return; }
    if (name === 'heartbeat') { if (v < .01) return; if (this.beatAt < t) this.beatAt = t + .01; if (this.beatAt < t + .06) { this.beat(this.beatAt, v); this.beatAt += 60 / (76 * p); } return; }
    let l = this.held.get(name); if (v < .003) { if (l && !l.dead) { l.gain.gain.cancelScheduledValues(0); l.gain.gain.setTargetAtTime(0, t, .09); l.dead = t + .7; l.vol = 0; } return; }
    if (!l) { const b = this.bank.get(LOOPS[name] ?? '')?.[0]; if (!b) return; const src = c.createBufferSource(), gain = c.createGain(); src.buffer = b; src.loop = true; src.playbackRate.value = p; gain.gain.value = 0; src.connect(gain).connect(this.sfx); src.start(t, Math.random() * b.duration); l = { src, gain, vol: 0, rate: p, dead: 0 }; this.held.set(name, l); }
    if (l.dead || Math.abs(v - l.vol) > .004) { l.dead = 0; l.vol = v; l.gain.gain.cancelScheduledValues(0); l.gain.gain.setTargetAtTime(v, t, .07); }
    if (Math.abs(p - l.rate) > .004) { l.rate = p; l.src.playbackRate.cancelScheduledValues(0); l.src.playbackRate.setTargetAtTime(p, t, .05); }
  }
  /** Lets go of every held sound. Music carries on. */
  /** Fades out what is sounding and calls off what was planned, for the clips with such names. */
  still(which: RegExp, sec = .2) { const c = this.ctx; if (!c) return; const t = c.currentTime; for (const v of this.voices.filter(o => which.test(o.n))) { v.gain.gain.cancelScheduledValues(0); v.gain.gain.setTargetAtTime(0, t, sec / 4); v.src.stop(t + sec); this.voices.splice(this.voices.indexOf(v), 1); } }
  quiet() { for (const n of [...this.held.keys()]) this.loop(n as LoopName, 0); this.reelAt = 0; }

  // ------------------------------------------------------------------ people
  /** Gibberish with feelings: about 45 ms a letter, pitched by the speaker (1 is average). */
  chatter(voice: number, chars: number) { this.hush(); const c = this.ctx; if (!c || !this.bank.has('syl') || chars < 1) return; const out = c.createGain(); out.gain.value = .8; out.connect(this.sfx); this.talk = { left: chars * .045, at: c.currentTime + .04, n: 0, voice: clamp(voice || 1, .5, 1.8), out, src: [] }; this.speak(c.currentTime); }
  hush() { const k = this.talk, c = this.ctx; if (!k || !c) return; this.talk = null; const t = c.currentTime, g = k.out.gain; g.setValueAtTime(.8, t); g.linearRampToValueAtTime(0, t + .03); setTimeout(() => k.out.disconnect(), 120); for (const s of k.src) try { s.stop(t + .035); } catch { /* already over */ } }
  /** Schedules syllables a little ahead: a falling line, a lilt, now and then a breath, up at the end like a question. */
  private speak(t: number) {
    const k = this.talk, c = this.ctx; if (!k || !c) return; const list = this.bank.get('syl')!; if (k.left > 0) this.lean(.28, .4); else if (t > k.at + .5) { k.out.disconnect(); this.talk = null; return; }
    while (k.left > 0 && k.at < t + .24) { const last = k.left < .16, p = k.voice * (1 + .07 * Math.sin(k.n * 1.9) + rnd(-.045, .045) + (last ? (Math.random() < .4 ? .16 : -.12) : 0) + .05 * Math.max(0, 1 - k.n / 8)), s = c.createBufferSource(), g = c.createGain(); s.buffer = list[Math.floor(Math.random() * list.length)]!; s.playbackRate.value = p; g.gain.value = rnd(.6, .85); s.connect(g).connect(k.out); s.start(k.at); s.onended = () => g.disconnect(); k.src.push(s); if (k.src.length > 12) k.src.shift(); let d = clamp(.112 / Math.sqrt(k.voice) * rnd(.85, 1.2), .07, .16); if (++k.n % 7 === 0 && Math.random() < .6) d += .1; k.at += d; k.left -= d; }
  }
  /** A soft chord. Notes are MIDI numbers (anything above 127 is taken as hertz). */
  chord(notes: number[], sec: number) {
    const c = this.ctx; if (!c || !notes.length) return;
    notes.slice(0, 8).forEach((x, i) => {
      const m = x > 127 ? 69 + 12 * Math.log2(x / 440) : x, k = m >= 70 ? 1 : 0, at = i * .014, v = this.shot('tine', .55 / Math.sqrt(notes.length), 2 ** ((m - (k ? 76 : 64)) / 12), 0, 20000, 1, at, k); if (!v) return;
      const t = c.currentTime + at + Math.max(.05, sec); v.gain.gain.setTargetAtTime(0, t, .09); v.src.stop(t + .6);
    });
  }
}
const OWNED = new Set<number>([FX.cast, FX.hookIn, FX.bite, FX.hooked, FX.snap, FX.slack, FX.swing, FX.bonk, FX.armor, FX.staple, FX.flare, FX.shred, FX.harpoon, FX.reload, FX.dry, FX.fizz, FX.buy, FX.grab, FX.toss, FX.hurt, FX.down, FX.revive, FX.respawn, FX.eat, FX.wave]);
