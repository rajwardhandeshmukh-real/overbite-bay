// Which noise belongs to which part of which gun. Other people hear the main steps; you hear every one, because it is in your hands.
import { W } from '../../shared/content.ts';
import type { BeatName } from '../../shared/reload.ts';
import type { Move } from '../gfx/choreo.ts';
/** A clip, how loud, how high, and how much later. */
export interface Part { n: string; g: number; r: number; t?: number }
const p = (n: string, g = 1, r = 1, t = 0): Part => ({ n, g, r, t });
const OWN: Record<number, Partial<Record<BeatName | Move, Part[]>>> = {
  [W.flare]: { open: [p('break.open'), p('chamber', .3, 1.3, .1)], eject: [p('case.out')], feed: [p('case.in')], close: [p('break.shut'), p('chamber', .4, 1.25, .004)] },
  [W.staple]: { check: [p('rattle', .28, 1.3)], release: [p('mag.release', 1, 1.08)], out: [p('mag.out', .9, 1.08)], lip: [p('mag.lip', .9, 1.08), p('mag.well', .7, 1.1, .012)], in: [p('mag.in', 1, 1.08), p('mag.spring', .55, 1.1, .02)], seat: [p('mag.tap', .95, 1.08)], pull: [p('slide.back'), p('mag.spring', .4, 1.6, .05)], rack: [p('slide.home'), p('chamber', .5, 1.12, .022)] },
  [W.shred]: { feed: [p('shell.in'), p('mag.spring', .5, 1.3, .07)], pull: [p('pump.0')], rack: [p('pump.1'), p('chamber', .5, .92, .052)], back: [p('pump.0')], home: [p('pump.1'), p('chamber', .5, .92, .052)] },
  [W.harpoon]: { open: [p('bolt.open')], release: [p('mag.release', 1, .84)], out: [p('mag.out', 1, .82)], lip: [p('mag.lip', 1, .84), p('mag.well', .8, .86, .012)], in: [p('mag.in', 1, .84), p('mag.spring', .6, .84, .02)], seat: [p('mag.tap', 1, .88)], push: [p('bolt.push')], close: [p('bolt.shut'), p('chamber', .6, .82, .004)], back: [p('bolt.open')], home: [p('bolt.shut'), p('chamber', .6, .82, .004)] },
};
/** From across the beach a step is one noise: the part that is only a lead-in for your own ears is folded into it. */
const FAR: typeof OWN = { [W.flare]: { load: [p('case.in')] }, [W.shred]: { shell: [p('shell.in')], rack: [p('pump.0'), p('pump.1', 1, 1, .13)] }, [W.staple]: { rack: [p('slide.back'), p('slide.home', 1, 1, .15)] } };
export const MECH = (id: number, ev: BeatName | Move, own: boolean): readonly Part[] => (own ? undefined : FAR[id]?.[ev]) ?? OWN[id]?.[ev] ?? [];
/** What a magazine or a shell sounds like when it lands: on sand, on wet sand, on planks, on stone. */
export const dropped = (shell: boolean, surf: number, wet: number): string => shell ? surf > 1 ? 'drop.shell.hard' : 'drop.shell.soft' : surf === 2 ? 'drop.mag.wood' : surf === 3 ? 'drop.mag.rock' : wet > .3 ? 'drop.mag.wet' : 'drop.mag.sand';
