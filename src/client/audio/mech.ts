// Which noise belongs to which part of which gun. Other people hear the main steps; you hear every one, because it is in your hands.
import { W } from '../../shared/content.ts';
import type { BeatName } from '../../shared/reload.ts';
import type { Move } from '../gfx/choreo.ts';
/** A clip, how loud, how high, and how much later. */
export interface Part { n: string; g: number; r: number; t?: number }
const p = (n: string, g = 1, r = 1, t = 0): Part => ({ n, g, r, t });
const OWN: Record<number, Partial<Record<BeatName | Move, Part[]>>> = {
  [W.flare]: { open: [p('break.open')], eject: [p('case.out')], feed: [p('case.in')], close: [p('break.shut')] },
  [W.staple]: { release: [p('mag.release', 1, 1.08)], out: [p('mag.out', .9, 1.08)], lip: [p('mag.lip', .9, 1.08)], in: [p('mag.in', 1, 1.08)], pull: [p('slide.back')], rack: [p('slide.home')] },
  [W.shred]: { feed: [p('shell.in')], pull: [p('pump.0')], rack: [p('pump.1')], back: [p('pump.0')], home: [p('pump.1')] },
  [W.harpoon]: { open: [p('bolt.open')], release: [p('mag.release', 1, .84)], out: [p('mag.out', 1, .82)], lip: [p('mag.lip', 1, .84)], in: [p('mag.in', 1, .84)], push: [p('bolt.push')], close: [p('bolt.shut')], back: [p('bolt.open')], home: [p('bolt.shut')] },
};
/** From across the beach a step is one noise: the part that is only a lead-in for your own ears is folded into it. */
const FAR: typeof OWN = { [W.flare]: { load: [p('case.in')] }, [W.shred]: { shell: [p('shell.in')], rack: [p('pump.0'), p('pump.1', 1, 1, .13)] }, [W.staple]: { rack: [p('slide.back'), p('slide.home', 1, 1, .15)] } };
export const MECH = (id: number, ev: BeatName | Move, own: boolean): readonly Part[] => (own ? undefined : FAR[id]?.[ev]) ?? OWN[id]?.[ev] ?? [];
