// What the audio worker can be asked to do. A generator, so the page can run it in small slices if there is no worker.
import { CLIPS, clipSteps, impulse, type Clip } from './sfx.ts';
import { mixes, score, type TuneName } from './songs.ts';
import { clearTables, renderMix, type Buf } from './synth.ts';

export type Ask = { kind: 'bank' } | { kind: 'stem'; tune: TuneName; heat: boolean };
export type Reply = { kind: 'clip'; clip: Clip } | { kind: 'room'; l: Buf; r: Buf } | { kind: 'stem'; tune: TuneName; heat: boolean; l: Buf | null; r: Buf | null } | { kind: 'done' } | { kind: 'failed'; why: string };

/** Yields finished pieces, and null whenever it is a good moment to pause. */
export function* work(ask: Ask): Generator<Reply | null, void, void> {
  if (ask.kind === 'bank') { for (const c of CLIPS) yield { kind: 'clip', clip: yield* clipSteps(c.name) }; clearTables(); const [l, r] = impulse(); yield { kind: 'room', l, r }; yield { kind: 'done' }; return; }
  const m = mixes(score(ask.tune)), mix = ask.heat ? m.heat : m.calm; if (!mix) { yield { kind: 'stem', tune: ask.tune, heat: ask.heat, l: null, r: null }; return; }
  const g = renderMix(mix); for (;;) { const s = g.next(); if (s.done) { yield { kind: 'stem', tune: ask.tune, heat: ask.heat, l: s.value.l, r: s.value.r }; return; } yield null; }
}
/** The buffers in a reply that can be handed over instead of copied. */
export const cargo = (r: Reply): ArrayBuffer[] => r.kind === 'clip' ? r.clip.data.map(d => d.buffer) : (r.kind === 'room' || r.kind === 'stem') && r.l && r.r ? [r.l.buffer, r.r.buffer] : [];
