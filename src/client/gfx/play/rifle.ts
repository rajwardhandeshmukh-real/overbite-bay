// How the hunting rifle is held, fired, its bolt worked, loaded and shown.
// PLACEHOLDER numbers from version 2.6, adapted to the new steps. To be redone after the real thing.
import { bump, go, GRIP, HOLD, ramp, snap, type Move, type Play } from './kind.ts';
const FAR = .085, SLAP = .17, LAST = .0024;
export const rifle: Play = {
  hip: [.2, -.2, -.4, .02, .05], aim: [0, 0, -.22, 0, 0], kg: 4.3, hands: 2, reaches: .75, kick: [.17, .3, .06],
  /* harpoon rifle: along the receiver, lift the bolt and draw it back far enough to see the brass, home, tap the magazine and turn its base up */
  show: { keys: [[0, .2, -.2, -.4, .02, .05, 0], [.5, .12, -.15, -.42, .06, .82, -.18], [1.05, .1, -.13, -.4, .03, 1, -.42], [1.62, .1, -.165, -.4, .24, .56, .44], [2, .095, -.158, -.375, .29, .54, .52], [2.36, .093, -.156, -.37, .3, .52, .54], [2.62, .1, -.165, -.4, .24, .56, .42], [3.06, .12, -.13, -.41, .12, .5, -.3], [3.18, .12, -.118, -.41, .15, .5, -.31], [3.32, .12, -.13, -.41, .11, .46, -.28], [3.72, .11, -.1, -.43, .08, .96, -1.08], [4.08, .105, -.105, -.42, .05, 1.06, -.98], [4.8, .2, -.2, -.4, .02, .05, 0]],
    bare: 2.7, shift: [.6, 3.66], snd: [[.08, 'lift'], [1.66, 'clack'], [1.76, 'draw'], [2.58, 'home'], [3.16, 'tap']], left: [HOLD, [3.04, .32, 'mag'], [3.2, .1, 'mag'], [3.56, .28, 'away'], [4.6, .36, 'support']], right: [[-9, 0, 'grip'], [1.6, .3, 'bolt'], [2.66, .1, 'bolt'], [2.96, .26, 'grip']], rig: { lift: [[1.6, 0], [1.7, 1], [2.48, 1], [2.58, 0]], slide: [[1.72, 0], [1.84, .17], [2.4, .17], [2.48, 0]] } },
  out: FAR, drop: { part: 'mag', at: FAR, v: [-.5, -.7, .1] }, brass: { kind: 'brass300', at: ['open', 'back'], v: [1.7, 1.4, .7] }, cycle: [{ ev: 'back', t: .44 }, { ev: 'home', t: .94 }],
  resting(w, r) { if (!w.ready && (w.rounds || !w.seated)) r.slide = r.lift = 1; return { gone: !w.seated, live: w.ready }; },
  filling(_g, f, at) {
    const { t, L, R, dry } = at, open = at.when('open'), rel = at.when('release'), out = at.when('out'), inn = at.when('in'), close = at.when('close'), r = f.rig; f.d = at.lean(-.07, .07, .03, .2, .3, -.3);
    if (rel !== undefined && out !== undefined) { L.push([rel - .01, .25, 'mag'], [out + .26, .24, 'away']); if (t > rel) f.held = true; f.slip = ramp(t, rel + .05, out + .02) * FAR; if (dry && t > out + .03) { /* empty: swept out and left to fall */ f.held = false; f.gone = f.loose = true; } if (t > out + .26) f.gone = true; } else if (inn !== undefined) L.push([Math.max(.16, inn - .36), Math.max(.16, inn - .4), 'away']);
    if (inn !== undefined) { const up0 = inn - .2, from0 = out === undefined ? Math.max(.16, inn - .36) : out + .26, rise = Math.min(.34, up0 - from0), lip = FAR * .16; L.push([up0, Math.max(.05, rise), 'mag']); if (t > up0 - rise) { f.gone = false; f.held = t < inn; f.full = true; f.slip = t < up0 ? FAR : t < inn - .075 ? FAR + (lip - FAR) * ramp(t, up0, inn - .075) : t < inn - .03 ? lip * (1 - .12 * Math.sin((t - inn + .075) / .045 * Math.PI)) : lip * (1 - snap(t, inn - .03, inn)); } else if (t > from0) f.gone = true;
      if (dry) { /* it is in, but not trusted yet: down goes the hand, and up again flat */ const hit = inn + SLAP; L.push([hit - .062, .098, 'under'], [hit, .052, 'tap']); if (t >= inn && t < hit) f.slip = LAST * (1 - snap(t, hit - .012, hit)); const k = bump(t, hit - .012, hit + .118); f.d[1] += k * .013; f.d[3] += k * .055; } }
    if (open !== undefined) { R.push([open - .1, .16, 'bolt']); r.lift = ramp(t, open - .09, open); r.slide = ramp(t, open, open + .13); if (close !== undefined && close - open > .7) R.push([open + .28, .15, 'grip']); }
    if (close !== undefined) { if (open === undefined || close - open > .7) R.push([close - .24, .2, 'bolt']); if (t > close - .2) { r.slide = 1 - ramp(t, close - .18, close - .06); r.lift = 1 - ramp(t, close - .06, close); } R.push([close + .22, .18, 'grip']); f.live ||= t >= close - .06; }
    L.push([Math.min(at.end, at.last + .3), .24, 'support']);
  },
  firing(t, left, r) { if (left.ready) { const lift = ramp(t, .34, .44) * (1 - ramp(t, .86, .94)), back = ramp(t, .44, .58) * (1 - ramp(t, .66, .84)); r.lift = Math.max(r.lift, lift); r.slide = Math.max(r.slide, back); } },
  /** The right hand leaves the grip to work the bolt between two shots. */
  right(n) { return n.k === 0 && n.act < 1.2 && n.works.ready ? go([GRIP, [.33, .16, 'bolt'], [1.12, .17, 'grip']], n.act) : null; },
  moves(P) { const dry = P.kind === 'dry'; return P.beats.flatMap((b): { ev: Move; t: number }[] => b.ev === 'in' ? [{ ev: 'lip', t: b.t - .075 }, ...(dry ? [{ ev: 'seat' as const, t: b.t + SLAP }] : [])] : b.ev === 'close' ? [{ ev: 'push', t: b.t - .17 }] : []); },
  parts(b, s) { b.turn('slide', 0, 0, 1.05 * s.rig.lift, 0, 0, .088 * s.rig.slide); b.turn('mag', s.slip * .5, 0, 0, 0, -s.slip, 0); b.lies('mag'); if (s.gone) b.hide('mag'); if (s.live) b.turn('round', 0); else b.hide('round'); },
};
