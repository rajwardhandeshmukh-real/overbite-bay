// How the submachine gun is held, fired, loaded and shown.
// Its bolt is shut on an empty magazine like on any other day. So it is drawn back by the handle on the left of the tube, which is turned up into a notch and waits there; and when the new magazine is in, an open palm comes down on it.
import { bump, clamp, HOLD, ramp, snap, type Move, type Play, type Six } from './kind.ts';
/** How far the handle and the bolt go, and how far the handle turns up into its notch. */
const PULL = .1, UP = 50 * Math.PI / 180;
/** And how far the stock comes out for the shoulder. Pushed in, its plate would stand right in front of the face of somebody who aims. */
const OUT = .15;
/** The magazine: this far down it is clear of the well; this far it hangs in the hand; an empty one is flicked out and is on its own from here on, at this speed. */
const CLEAR = .0405, FAR = .15, FLICK = .085, FLUNG = .055, FAST = 2 * FLUNG / FLICK, LIP = .0475;
const FREE_T = (Math.sqrt(FAST * FAST + 2 * 9.8 * (FAR - FLUNG)) - FAST) / 9.8, FALL_V = FAST + 9.8 * FREE_T;
/** And from there to the pocket and back, always in the closed hand: this far, and this way as the gun sees it while it is held for loading. */
const WAY = .456, TO = [-.061, -.311, .328] as const;
/** The palm starts this high above the tube, meets the end of the handle at this share of it, and does not stop there: it carries on down past the left side. */
const HIGH = .13, MEETS = .24;
/** Knocked at `t0`: gone at once, back past the middle, and still again. */
const knock = (t: number, t0: number, hz: number, die: number) => t <= t0 ? 0 : Math.sin((t - t0) * hz * 6.2832) * Math.exp(-(t - t0) * die);
/** Straight down out of the well, and as soon as it is clear the foot swings forwards. */
const lean = (s: number) => { const u = clamp((s - CLEAR) / .06); return .52 * (1 - (1 - u) ** 2); };
/** How it is held meanwhile, added to the hip: to get at the handle, at the magazine, and for the slap. */
const COCKING: Six = [-.075, .05, .035, .1, .16, -.2], LOADING: Six = [-.085, .075, .03, .3, .34, -.46], SLAPPING: Six = [-.08, .035, .02, .1, .2, -.1];
export const smg: Play = {
  hip: [.17, -.195, -.42, .02, .06], aim: [0, 0, -.225, 0, 0], kg: 2.9, hands: 2, reaches: .4, kick: [.017, .029, .02],
  /* the engraving with the light running along it, then closer, for the lever; rolled over on its left side with the handle drawn back a third, to see the brass; let home by hand; the cartridges in the magazine and its foot; and back */
  show: { keys: [[0, .17, -.195, -.42, .02, .06, 0], [.55, .1, -.1, -.4, .08, 1.02, -.2], [1.05, .07, -.1, -.37, .05, 1.2, -.06], [1.46, .045, -.085, -.33, .1, 1.08, .08], [2.06, .035, -.155, -.385, .72, .36, 1.2], [2.4, .025, -.15, -.355, .82, .24, 1.3], [2.68, .02, -.148, -.35, .84, .21, 1.32], [2.92, .04, -.14, -.38, .66, .38, 1.1], [3.44, .09, -.02, -.39, .06, 1.16, -.52], [3.96, .08, -.02, -.36, .12, 1.4, -1.02], [4.36, .15, -.13, -.42, .12, .5, -.22], [5, .17, -.195, -.42, .02, .06, 0]],
    bare: 2.95, shift: [.6, 3.6], snd: [[.08, 'lift'], [2, 'draw'], [2.86, 'home'], [3.22, 'palm']], left: [HOLD, [1.96, .4, 'cock'], [2.92, .1, 'cock'], [3.24, .3, 'support']], rig: { cock: [[1.98, 0], [2.24, .33], [2.66, .33], [2.88, 0]], slide: [[1.98, 0], [2.24, .33], [2.66, .33], [2.88, 0]] } },
  out: FAR, drop: { part: 'mag', at: FAR, v: [0, -FALL_V, -.2] }, brass: { kind: 'brass9', shot: true, v: [2.7, 1.5, -.7] },
  /* half loaded, the handle still stands in its notch, with the bolt behind the port */
  resting(w, r) { if (!w.ready && (w.rounds || !w.seated)) r.cock = r.notch = r.slide = 1; return { gone: !w.seated, live: w.ready }; },
  filling(_g, f, at) {
    const { t, L, end } = at, open = at.when('open'), rel = at.when('release'), out = at.when('out'), inn = at.when('in'), rack = at.when('rack'), r = f.rig, add = (k: number, d: Six) => { if (k) for (let i = 0; i < 6; i++) f.d[i]! += d[i]! * k; };
    // how it is held: three poses that run into one another
    const load0 = open === undefined ? 0 : open + .02, load1 = open === undefined ? .22 : open + .3, slap0 = inn === undefined ? 0 : inn + .1, slap1 = inn === undefined ? .2 : inn + .4;
    if (open !== undefined) add(ramp(t, 0, .17) * (1 - ramp(t, load0, load1)), COCKING); if (inn !== undefined) add(ramp(t, load0, load1) * (1 - (rack === undefined ? ramp(t, inn + .12, end) : ramp(t, slap0, slap1))), LOADING); if (rack !== undefined) add(ramp(t, slap0, slap1) * (1 - ramp(t, rack + .1, end)), SLAPPING);
    if (open !== undefined) { // the handle: drawn back against the spring, up into its notch
      const pull = open - .14; L.push([pull, .19, 'cock'], [open + .06, .05, 'cock']); r.cock = ramp(t, pull, open - .045); r.notch = ramp(t, open - .05, open); r.slide = r.cock; add(bump(t, pull, open + .1), [-.004, -.004, .022, .05, .05, .05]); add(knock(t, open - .01, 5, 16), [0, .006, .004, .03, 0, -.05]);
    }
    if (rel !== undefined && out !== undefined) { // the old one
      L.push([rel, Math.min(.3, rel - .03), 'mag']); if (at.dry) { const u = t - rel, w = Math.max(0, u - FLICK), s = u <= 0 ? 0 : u < FLICK ? FLUNG * (u / FLICK) ** 2 : FLUNG + FAST * w + 4.9 * w * w; f.held = u > 0 && u < FLICK; f.slip = Math.min(FAR, s); if (s >= FAR) f.gone = f.loose = true; L.push([rel + FLICK, .02, 'mag'], [rel + FLICK + .27, .26, 'away']); add(knock(t, rel, 3.4, 9), [-.006, .012, -.004, .07, .05, -.13]); }
      else { /* into the pocket with it, never out of the hand */ const deep = out + .2; f.held = t > rel && t < deep; f.slip = ramp(t, rel - .02, out + .04) * FAR + ramp(t, out - .05, deep) * WAY; if (t >= deep) f.gone = true; add(bump(t, rel - .02, out + .12), [-.004, -.006, -.004, -.05, .02, -.05]); add(knock(t, rel + .1, 3.2, 9), [0, .007, 0, .03, 0, .04]); }
    } else if (inn !== undefined) { L.push([.17, .17, 'mag']); if (t < .2) f.slip = FAR + WAY; } /* nothing in it: straight to the pocket */
    if (inn !== undefined) { // the new one: up from the pocket, front edge against the well, a moment, and home
      const pocket = out === undefined ? .16 : at.dry ? out + .15 : out + .2, up0 = inn - (out === undefined ? .095 : .11), go0 = Math.max(pocket + (at.dry && out !== undefined ? .03 : 0), up0 - .29); L.push([Math.max(pocket, go0) + .03, .05, 'mag'], [inn + .19, .02, 'mag']);
      if (t > go0) { f.gone = false; f.loose = false; f.held = t < inn; f.full = true; f.slip = t < inn - .085 ? LIP + (FAR - LIP) * (1 - ramp(t, up0 - .12, inn - .085)) + WAY * (1 - ramp(t, go0, up0)) : t < inn - .055 ? LIP - .0014 * Math.sin((t - inn + .085) / .03 * Math.PI) : LIP * (1 - snap(t, inn - .055, inn)); } else if (t > pocket || out === undefined) { f.gone = true; f.held = false; f.slip = FAR + WAY; }
      add(bump(t, inn - .12, inn - .02), [0, -.006, 0, -.03, 0, .02]); add(knock(t, inn - .012, 3.6, 10), [.002, .017, .004, .06, 0, .03]); /* and a tug, to be sure */ add(bump(t, inn + .08, inn + .22), [-.003, -.016, 0, -.035, .01, -.03]);
    }
    if (rack !== undefined) { // the palm goes up, and comes down on the handle, which jumps out of its notch and flies home with the bolt
      /* nothing else to do: from below round by the handle, where the hand turns over */ if (inn === undefined) L.push([rack - .22, rack - .22, 'cock'], [rack - .1, .12, 'slap']); else L.push([rack - .19, .26, 'slap']); L.push([rack + .1, .02, 'slap']); if (t > rack - .36) r.hammer = t < rack ? ramp(t, Math.max(0, rack - .36), rack - .2) * (1 + .1 * bump(t, rack - .2, rack - .06)) * (1 - clamp((t - rack + .105) / .105) ** 2) : -(1 - (1 - clamp((t - rack) / .12)) ** 2) * (1 - ramp(t, rack + .3, end - .01)) /* by then the hand has let go of it */;
      if (t > rack - .1) r.notch = t < rack ? clamp(r.hammer / MEETS) : 0; if (t > rack) r.cock = r.slide = 1 - snap(t, rack, rack + .036); if (t >= rack) f.live = true;
      add(bump(t, rack - .26, rack - .02), [.004, .008, 0, .025, 0, .04]); add(knock(t, rack - .012, 3, 7.5), [.004, -.034, .004, -.13, .02, -.1]);
    }
    L.push([Math.min(end - .02, at.last + .34), rack === undefined ? .15 : .22, 'support']);
  },
  /* back in two hundredths of a second, a moment against the end cap, and the spring brings it home before the next one */
  firing(t, left, r) { r.slide = Math.max(r.slide, t < .026 ? t / .026 : t < .031 ? 1 : 1 - clamp((t - .031) / .039) ** 1.3); void left; },
  moves(P) { return P.beats.flatMap((b): { ev: Move; t: number }[] => b.ev === 'in' ? [{ ev: 'lip', t: b.t - .075 }] : b.ev === 'open' ? [{ ev: 'pull', t: b.t - .14 }] : []); },
  parts(b, s) {
    const r = s.rig, u = clamp((s.slip - CLEAR) / (FAR - CLEAR)); b.turn('latch', .13 * clamp((r.latch - .4) / .6)); /* the paddle waits until the thumb lies on it */ b.turn('slide', 0, 0, 0, 0, 0, PULL * r.slide); b.turn('cock', 0, 0, -UP * r.notch, 0, 0, PULL * r.cock); b.turn('stock', 0, 0, 0, 0, 0, OUT * ramp(s.aim, .05, .8)); /* the claw holds the cartridge against the bolt until the case is thrown out */ if (s.live && s.since > .03) b.along('round', 'slide'); else b.hide('round');
    const v = Math.max(0, s.slip - FAR) / WAY, d = Math.min(FAR, s.slip), bow = Math.sin(Math.min(1, v) * Math.PI); b.turn('mag', lean(d) + .3 * v, 0, .25 * bow, TO[0] * v - .035 * bow, TO[1] * v - d, TO[2] * v - .05 * bow - .02 * u * u); b.lies('mag'); if (s.gone) b.hide('mag'); { const h = Math.max(0, r.hammer), q = Math.max(0, -r.hammer); b.turn('hammer', .55 * h - .15 * q, 0, .12 * h + .55 * q, -.02 * h - .085 * q, HIGH * h - .075 * q * q, .02 * h - .01 * q); }
  },
};
