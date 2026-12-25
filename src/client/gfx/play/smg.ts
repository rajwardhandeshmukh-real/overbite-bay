// How the submachine gun is held, fired, loaded and shown.
// Its bolt is shut on an empty magazine like on any other day. So it is drawn back by the handle on the left of the tube, which is turned up into a notch and waits there; and when the new magazine is in, an open palm comes down on it.
import { bump, clamp, HOLD, ramp, snap, type Move, type Play, type Six } from './kind.ts';
/** How far the handle and the bolt go, and how far the handle turns up into its notch. */
const PULL = .1, UP = 50 * Math.PI / 180;
/** The magazine: this far down it is clear of the well; this far it hangs in the hand; an empty one is flicked out and is on its own from here on, at this speed. */
const CLEAR = .0405, FAR = .15, FLICK = .085, FLUNG = .055, FAST = 2 * FLUNG / FLICK, LIP = .0475;
const FREE_T = (Math.sqrt(FAST * FAST + 2 * 9.8 * (FAR - FLUNG)) - FAST) / 9.8, FALL_V = FAST + 9.8 * FREE_T;
/** The palm starts this high above the tube, and meets the end of the handle at this share of it. */
const HIGH = .105, MEETS = .25;
/** Knocked at `t0`: gone at once, back past the middle, and still again. */
const knock = (t: number, t0: number, hz: number, die: number) => t <= t0 ? 0 : Math.sin((t - t0) * hz * 6.2832) * Math.exp(-(t - t0) * die);
/** Straight down out of the well, and as soon as it is clear the foot swings forwards. */
const lean = (s: number) => { const u = clamp((s - CLEAR) / .06); return .52 * (1 - (1 - u) ** 2); };
/** How it is held meanwhile, added to the hip: to get at the handle, at the magazine, and for the slap. */
const COCKING: Six = [-.075, .05, .035, .1, .16, -.2], LOADING: Six = [-.085, .075, .03, .3, .34, -.46], SLAPPING: Six = [-.08, .035, .02, .1, .2, -.1];
export const smg: Play = {
  hip: [.17, -.195, -.42, .02, .06], aim: [0, 0, -.24, 0, 0], kg: 2.9, hands: 2, reaches: .4, kick: [.017, .029, .02],
  /* the engraving and the light along it, the lever, over to the other side with the handle drawn back a third to see the brass, let home by hand, the cartridges in the magazine, the muzzle, and back */
  show: { keys: [[0, .17, -.195, -.42, .02, .06, 0], [.52, .1, -.1, -.4, .08, 1.02, -.2], [1.02, .07, -.1, -.37, .05, 1.2, -.06], [1.4, .015, -.075, -.3, .12, 1.26, .05], [2.02, -.02, -.13, -.38, .28, -.84, .34], [2.34, -.02, -.12, -.35, .31, -.9, .4], [2.64, -.02, -.117, -.345, .32, -.92, .42], [2.88, -.01, -.13, -.37, .27, -.84, .34], [3.42, .09, -.03, -.39, .1, .96, -.86], [3.76, .085, -.02, -.37, .06, 1.1, -1.02], [4.14, .19, -.12, -.52, .06, 2.4, -.1], [4.4, .17, -.12, -.51, .11, 2.55, .06], [5, .17, -.195, -.42, .02, .06, 0]],
    bare: 2.95, shift: [.6, 3.5], snd: [[.08, 'lift'], [2, 'draw'], [2.86, 'home'], [3.38, 'tap']], left: [HOLD, [1.94, .36, 'cock'], [2.92, .1, 'cock'], [3.36, .32, 'mag'], [3.8, .1, 'mag'], [4.72, .5, 'support']], rig: { cock: [[1.98, 0], [2.2, .33], [2.66, .33], [2.88, 0]], slide: [[1.98, 0], [2.2, .33], [2.66, .33], [2.88, 0]] } },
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
      else { f.held = t > rel; f.slip = ramp(t, rel - .02, out + .03) * FAR; L.push([out + .01, .1, 'mag'], [out + .215, .205, 'away']); if (t > out + .215) f.gone = true; add(bump(t, rel - .02, out + .12), [-.004, -.006, -.004, -.05, .02, -.05]); add(knock(t, rel + .1, 3.2, 9), [0, .007, 0, .03, 0, .04]); }
    } else if (inn !== undefined) L.push([Math.max(.19, inn - .36), Math.max(.19, inn - .4), 'away']);
    if (inn !== undefined) { // the new one: up from the pocket, front edge against the well, a moment, and home
      const up0 = inn - (at.dry ? .15 : .115), from0 = out === undefined ? Math.max(.19, inn - .36) : at.dry ? out + .15 : out + .215, rise = Math.min(.34, up0 - from0); L.push([up0, Math.max(.05, rise), 'mag'], [inn + .19, .02, 'mag']);
      if (t > up0 - rise) { f.gone = false; f.loose = false; f.held = t < inn; f.full = true; f.slip = t < inn - .085 ? FAR + (LIP - FAR) * ramp(t, up0 - .1, inn - .085) : t < inn - .055 ? LIP - .0014 * Math.sin((t - inn + .085) / .03 * Math.PI) : LIP * (1 - snap(t, inn - .055, inn)); } else if (t > from0 || out === undefined) f.gone = true;
      add(bump(t, inn - .12, inn - .02), [0, -.006, 0, -.03, 0, .02]); add(knock(t, inn - .012, 3.6, 10), [.002, .017, .004, .06, 0, .03]); /* and a tug, to be sure */ add(bump(t, inn + .08, inn + .22), [-.003, -.016, 0, -.035, .01, -.03]);
    }
    if (rack !== undefined) { // the palm goes up, and comes down on the handle, which jumps out of its notch and flies home with the bolt
      const there = inn === undefined ? rack - .15 : rack - .19; L.push([there, inn === undefined ? there - .01 : .26, 'slap'], [rack + .1, .02, 'slap']); if (t > rack - .36) r.hammer = t < rack ? ramp(t, rack - .36, rack - .22) * (1 + .12 * bump(t, rack - .22, rack - .06)) * (1 - clamp((t - rack + .115) / .115) ** 2) : .3 * bump(t, rack + .03, rack + .33);
      if (t > rack - .1) r.notch = t < rack ? clamp(r.hammer / MEETS) : 0; if (t > rack) r.cock = r.slide = 1 - snap(t, rack, rack + .036); if (t >= rack) f.live = true;
      add(bump(t, rack - .26, rack - .02), [.004, .008, 0, .025, 0, .04]); add(knock(t, rack - .012, 3, 7.5), [.004, -.034, .004, -.13, .02, -.1]);
    }
    L.push([Math.min(end - .02, at.last + .34), rack === undefined ? .15 : .22, 'support']);
  },
  /* back in two hundredths of a second, a moment against the end cap, and the spring brings it home before the next one */
  firing(t, left, r) { r.slide = Math.max(r.slide, t < .026 ? t / .026 : t < .031 ? 1 : 1 - clamp((t - .031) / .039) ** 1.3); void left; },
  moves(P) { return P.beats.flatMap((b): { ev: Move; t: number }[] => b.ev === 'in' ? [{ ev: 'lip', t: b.t - .075 }] : b.ev === 'open' ? [{ ev: 'pull', t: b.t - .14 }] : []); },
  parts(b, s) {
    const r = s.rig, u = clamp((s.slip - CLEAR) / (FAR - CLEAR)); b.turn('slide', 0, 0, 0, 0, 0, PULL * r.slide); b.turn('cock', 0, 0, -UP * r.notch, 0, 0, PULL * r.cock); /* the claw holds the cartridge against the bolt until the case is thrown out */ if (s.live && s.since > .03) b.along('round', 'slide'); else b.hide('round');
    b.turn('mag', lean(s.slip), 0, 0, 0, -s.slip, -.02 * u * u); b.lies('mag'); if (s.gone) b.hide('mag'); b.turn('hammer', .5 * r.hammer, 0, .1 * r.hammer, -.012 * r.hammer, HIGH * r.hammer, .012 * r.hammer);
  },
};
