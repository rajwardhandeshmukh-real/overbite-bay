// How the submachine gun is held, fired, loaded and shown.
// PLACEHOLDER numbers from version 2.6, adapted to the new steps. To be redone after the real thing.
import { clamp, HOLD, ramp, snap, type Move, type Play } from './kind.ts';
const FAR = .15, FALL = .17, FALL_V = Math.sqrt(2 * 9.8 * FALL);
export const smg: Play = {
  hip: [.21, -.21, -.46, .02, .07], aim: [0, 0, -.35, 0, 0], kg: 2.9, hands: 2, reaches: .5, kick: [.024, .06, .03],
  /* staple gun: the markings, over to the other side, slide back a finger's width to see the brass, let it home, tap the magazine, turn its base up, and round to the muzzle */
  show: { keys: [[0, .21, -.21, -.46, .02, .07, 0], [.5, .07, -.1, -.38, .08, 1.08, -.3], [1.05, .055, -.095, -.36, .04, 1.2, -.08], [1.62, .08, -.13, -.37, .3, -.46, .56], [1.95, .075, -.125, -.35, .33, -.5, .62], [2.3, .075, -.12, -.345, .34, -.52, .64], [2.44, .08, -.13, -.36, .29, -.46, .56], [2.84, .1, -.1, -.38, .16, .5, -.3], [2.92, .1, -.088, -.38, .19, .5, -.31], [3.06, .1, -.1, -.38, .15, .48, -.28], [3.4, .1, -.085, -.4, .1, .98, -1.12], [3.66, .095, -.09, -.39, .06, 1.08, -1.02], [4.1, .19, -.12, -.52, .06, 2.4, -.1], [4.42, .17, -.12, -.51, .11, 2.6, .08], [4.98, .21, -.21, -.46, .02, .07, 0]],
    bare: 2.46, shift: [.55, 3.35], snd: [[.08, 'lift'], [1.76, 'draw'], [2.36, 'home'], [2.9, 'tap']], left: [HOLD, [1.7, .36, 'rack'], [2.38, .1, 'rack'], [2.78, .28, 'mag'], [2.94, .08, 'mag'], [3.28, .26, 'away'], [4.8, .34, 'support']], rig: { slide: [[1.72, 0], [1.88, .395], [2.3, .395], [2.36, 0]],  } },
  out: FAR, drop: { part: 'mag', at: FALL, v: [0, -FALL_V, 0] }, brass: { kind: 'brass9', shot: true, v: [2.4, 1.5, .5] },
  /* empty, the bolt is shut like on any other day; half loaded, the handle still stands in its notch */
  resting(w, r) { if (!w.ready && (w.rounds || !w.seated)) r.cock = r.notch = r.slide = 1; return { gone: !w.seated, live: w.ready }; },
  filling(_g, f, at) {
    const { t, L } = at, open = at.when('open'), rel = at.when('release'), out = at.when('out'), inn = at.when('in'), rack = at.when('rack'), r = f.rig; f.d = at.lean(-.075, .045, .035, .3, .34, -.34);
    if (open !== undefined) { const pull = open - .14; L.push([pull, .16, 'cock'], [open + .06, .05, 'cock']); r.cock = ramp(t, pull + .01, open - .04); r.notch = ramp(t, open - .05, open); r.slide = r.cock; }
    if (rel !== undefined && out !== undefined) { r.latch = ramp(t, rel - .13, rel) * (1 - ramp(t, rel + .08, rel + .24)); if (at.dry) { const fall = 4.9 * Math.max(0, t - rel - .02) ** 2; L.push([rel + .12, .24, 'away']); if (fall < FALL) f.slip = fall; else f.gone = f.loose = true; } else { L.push([rel + .05, .14, 'mag'], [out + .26, .24, 'away']); if (t > rel) f.held = true; f.slip = ramp(t, rel + .05, out + .02) * FAR; if (t > out + .26) f.gone = true; } }
    else if (inn !== undefined) L.push([Math.max(.16, inn - .36), Math.max(.16, inn - .4), 'away']);
    if (inn !== undefined) { const up0 = inn - .15, from0 = out === undefined ? Math.max(.16, inn - .36) : out + .26, rise = Math.min(.26, up0 - from0), lip = FAR * .16; L.push([up0, Math.max(.05, rise), 'mag']); if (t > up0 - rise) { f.gone = false; f.loose = f.loose && t < up0 - rise; f.held = t < inn; f.full = true; f.slip = t < up0 ? FAR : t < inn - .075 ? FAR + (lip - FAR) * ramp(t, up0, inn - .075) : t < inn - .03 ? lip * (1 - .12 * Math.sin((t - inn + .075) / .045 * Math.PI)) : lip * (1 - snap(t, inn - .03, inn)); } else if (t > from0 || out === undefined && f.gone) f.gone = true; }
    if (rack !== undefined) { L.push([rack - .1, .22, 'slap'], [rack, .06, 'cock']); if (t > rack - .03) { r.notch = 1 - snap(t, rack - .03, rack); r.cock = r.slide = 1 - snap(t, rack, rack + .04); } if (t >= rack) f.live = true; }
    L.push([Math.min(at.end, at.last + .3), .24, 'support']);
  },
  firing(t, left, r) { const s = t < .022 ? t / .022 : 1 - clamp((t - .022) / .05); r.slide = Math.max(r.slide, s); void left; },
  moves(P) { return P.beats.flatMap((b): { ev: Move; t: number }[] => b.ev === 'in' ? [{ ev: 'lip', t: b.t - .075 }] : b.ev === 'open' ? [{ ev: 'pull', t: b.t - .14 }] : []); },
  parts(b, s) { b.turn('slide', 0, 0, 0, 0, 0, .038 * s.rig.slide); if (!s.live) b.hide('round'); else b.turn('round', 0); b.turn('mag', s.slip * .4, 0, 0, 0, -s.slip, 0); b.lies('mag'); if (s.gone) b.hide('mag'); },
};
