// How the hunting rifle is held, fired, its bolt worked, loaded and shown.
// Nothing about it is quick. It weighs more than four kilograms, it kicks like a door, and everything the bolt does the right hand has to do: turn it up, draw it back until the case flies, push the next one home, turn it down. The rest of the rifle feels each of these.
import { W } from '../../../shared/content.ts';
import { STROKE } from '../../../shared/reload.ts';
import { clamp, go, GRIP, HOLD, ramp, snap, type Key, type Move, type Play, type Rig, type Six, type Stop } from './kind.ts';
/** How far the magazine comes out before it is clear, how long after it is in it is slapped, how far down it still hangs until then, and the way of the bolt. */
const FAR = .085, SLAP = .17, LAST = .0024, WAY = .088, TURN = Math.PI / 3;
/** Three numbers a rifle has no other use for say where its cartridges are. `hammer`: what is in the chamber, or on its way out of it: 0 a good one, 1 a spent case, 2 nothing. `notch`: 1 while the next one is being pushed up out of the magazine. `pin`: 1 when nothing is left in the magazine and its floor looks up. */
const GOOD = 0, SPENT = 1, NONE = 2;
/** One soft line through all of these poses: an arm slows down where it turns round, but does not stop at every step. */
function glide(K: readonly Key[], t: number): Six {
  const n = K.length, out: Six = [0, 0, 0, 0, 0, 0]; if (t <= K[0]![0]) return K[0]!.slice(1) as Six; if (t >= K[n - 1]![0]) return K[n - 1]!.slice(1) as Six; let i = 0; while (K[i + 1]![0] < t) i++; const a = K[i]!, b = K[i + 1]!, h = b[0] - a[0], u = (t - a[0]) / h, u2 = u * u, u3 = u2 * u;
  for (let c = 1; c < 7; c++) { const d = (j: number) => (K[j + 1]![c]! - K[j]![c]!) / (K[j + 1]![0] - K[j]![0]), m = (j: number) => { if (!j || j === n - 1) return 0; const p = d(j - 1), q = d(j); return p * q <= 0 ? 0 : 2 * p * q / (p + q); }; out[c - 1] = (2 * u3 - 3 * u2 + 1) * a[c]! + (u3 - 2 * u2 + u) * h * m(i) + (3 * u2 - 2 * u3) * b[c]! + (u3 - u2) * h * m(i + 1); } return out;
}
/** A blow at `at`: it gives way, comes back a little past where it was, and is still. */
const knock = (t: number, at: number, far: number, w = 21, die = 9) => t <= at ? 0 : far * 1.5 * Math.sin((t - at) * w) * Math.exp((at - t) * die);
/** The hand on the bolt after a shot. It leaves the grip as soon as the kick has let go of it. */
const WORK: readonly Stop[] = [GRIP, [.325, .185, 'bolt'], [1.12, .18, 'grip']];
/** And what the rifle does meanwhile: it tips over towards the hand, is dragged back with the bolt, nods when that is pushed home, and is pressed down with the handle. */
const ROCK: readonly Key[] = [[.13, 0, 0, 0, 0, 0, 0], [.32, -.012, -.008, .002, -.03, .02, .2], [.388, -.014, .005, .005, -.024, .032, .34], [.46, -.012, -.004, .034, .034, .004, .27], [.56, -.012, -.01, .024, -.01, .012, .235], [.66, -.012, -.009, .01, -.022, .018, .22], [.78, -.011, -.009, -.01, -.042, .026, .21], [.865, -.011, -.006, -.022, -.026, .032, .24], [.935, -.008, -.03, -.006, -.064, .006, .04], [1.12, -.003, -.007, .002, -.012, 0, .025], [1.42, 0, 0, 0, 0, 0, 0]];
/** What the three spare numbers say when nothing moves. */
const lies = (r: Rig, rounds: number, ready: boolean, seated: boolean) => { r.hammer = ready ? GOOD : !rounds && seated ? SPENT : NONE; r.pin = rounds - (ready ? 1 : 0) > 0 ? 0 : 1; };
export const rifle: Play = {
  hip: [.165, -.222, -.36, .02, .05], aim: [0, 0, -.25, 0, 0], kg: 4.3, hands: 2, reaches: .75, kick: [.17, .3, .06],
  /* turned no further across you, and brought home low: the stock lies between your hand and your shoulder, and the arm would come out through the wood. Along the action with its name in the light; the bolt turned up and drawn back until the brass and the jewelling show, and home again; the wood; a glint across the front lens; and back to the shoulder */
  show: {
    keys: [[0, .165, -.222, -.36, .02, .05, 0], [.52, .09, -.13, -.33, .05, .75, -.2], [1.12, .045, -.115, -.29, .03, .86, -.34], [1.56, -.02, -.16, -.33, .38, .34, .2], [1.9, -.03, -.15, -.29, .6, .04, .42], [2.42, -.012, -.138, -.281, .62, 0, .46], [2.74, 0, -.16, -.33, .42, .28, .2], [3.14, .1, -.11, -.35, 0, .78, -.7], [3.46, .1, -.095, -.37, -.03, 1, -1], [4, .13, -.115, -.47, .08, 2.06, -.1], [4.24, .125, -.12, -.46, .1, 2.14, .02], [4.5, .22, -.3, -.3, .05, .9, 0], [5, .165, -.222, -.36, .02, .05, 0]],
    bare: 2.95, shift: [.6, 3.5], snd: [[.08, 'lift'], [1.65, 'clack'], [1.93, 'draw'], [2.79, 'home'], [3.2, 'wood']],
    left: [HOLD], right: [GRIP, [1.61, .36, 'bolt'], [3.14, .32, 'grip']], rig: { lift: [[1.63, 0], [1.8, 1], [2.66, 1], [2.81, 0]], slide: [[1.8, 0], [2.04, .53], [2.45, .53], [2.67, 0]] },
  },
  out: FAR, drop: { part: 'mag', at: FAR, v: [-.25, -.9, .12] }, brass: { kind: 'brass300', at: ['open', 'back'], v: [1.7, 1.4, .7] }, cycle: [{ ev: 'pull', t: .34 }, { ev: 'back', t: .44 }, { ev: 'push', t: .74 }, { ev: 'home', t: STROKE[W.harpoon]! }],
  /* empty, it is shut on the last spent case; half loaded, the bolt stands open until there is something to push home */
  resting(w, r) { if (!w.ready && (w.rounds || !w.seated)) r.slide = r.lift = 1; lies(r, w.rounds, w.ready, w.seated); return { gone: !w.seated, live: w.ready }; },
  filling(_g, f, at) {
    const { t, L, R, dry, end } = at, open = at.when('open'), rel = at.when('release'), out = at.when('out'), inn = at.when('in'), close = at.when('close'), r = f.rig, K: Key[] = [[0, 0, 0, 0, 0, 0, 0]];
    // the bolt, by the right hand
    if (open !== undefined) { R.push([open - .112, Math.min(.19, open - .12), 'bolt']); r.lift = ramp(t, open - .112, open - .045); r.slide = ramp(t, open - .05, open + .014); if (t >= open) r.hammer = NONE; R.push([open + .31, .285, 'grip']); K.push([open - .1, -.05, .03, .006, .02, .12, .4], [open - .05, -.055, .044, .004, .03, .13, .52], [open + .015, -.05, .036, .042, .1, .09, .44], [open + .13, -.055, .04, .03, .06, .12, .3]); }
    const low = close === undefined ? 0 : close - .17;
    if (close !== undefined) { R.push([low - .02, Math.min(.24, low - .03), 'bolt'], [Math.min(end - .04, close + .35), .32, 'grip']); if (t > low) { r.slide = 1 - ramp(t, low, low + .1); r.lift = 1 - ramp(t, low + .088, close); r.hammer = GOOD; r.notch = r.slide > 0 ? 1 : 0; f.live = true; } }
    // the magazine, by the left
    if (rel !== undefined && out !== undefined) { /* the thumb is on the catch when it gives, and from then on it lies in the hand: the palm under its floor, the fingers up one side, the thumb up the other */
      L.push([rel - .015, Math.min(.28, rel - .03), 'mag'], [out + .25, .22, 'away']); f.slip = ramp(t, rel + .015, out) * FAR; K.push([rel - .03, -.075, .108, .03, .3, .3, -.62], [rel + .05, -.075, .118, .034, .33, .31, -.66], [out - .01, -.075, .098, .03, .29, .32, -.68], [out + .12, -.075, .112, .03, .31, .32, -.64]);
      if (t > out) { if (dry) { /* empty: swept out, and left to fall */ f.loose = t > out + .012; f.gone = f.loose; } else { f.held = true; if (t > out + .25) f.gone = true; } }
    }
    if (inn !== undefined) {
      const lip = FAR * .17, up0 = inn - .19, from0 = out === undefined ? Math.max(.21, inn - .5) : out + .25, rise = Math.max(.1, Math.min(.34, up0 - from0)); if (out === undefined) { f.gone = true; if (from0 > .1) L.push([from0, Math.min(.3, from0 - .02), 'away']); }
      /* four kilograms in one hand: while the other one is in the pocket the barrel sinks, and it is lifted again for the magazine */ if (up0 - from0 > .2) K.push([(from0 + up0) / 2 - .05, -.071, .086, .036, .21, .335, -.575]); L.push([up0, rise, 'mag']); if (t > up0 - rise) { r.pin = 0; f.gone = f.loose = false; f.full = true; f.held = t < up0; f.slip = t < up0 ? FAR : t < inn - .075 ? FAR + (lip - FAR) * ramp(t, up0, inn - .075) : t < inn - .035 ? lip * (1 - .1 * Math.sin((t - inn + .075) / .04 * Math.PI)) : lip + ((dry ? LAST : 0) - lip) * snap(t, inn - .035, inn); }
      K.push([up0 - .03, -.075, .1, .03, .27, .33, -.66], [inn - .075, -.075, .096, .03, .26, .32, -.64], [inn, -.074, .112, .032, .3, .31, -.62]);
      if (dry) { /* it is in, but not trusted yet: down goes the hand, and up again flat */ const hit = inn + SLAP; L.push([hit - .045, .124, 'under'], [hit, .044, 'tap']); if (t >= inn) f.slip = LAST * (1 - snap(t, hit - .012, hit)); K.push([hit - .03, -.074, .09, .03, .26, .31, -.6], [hit + .05, -.072, .106, .03, .3, .3, -.52]); }
    }
    if (close !== undefined) { K.push([low - .03, -.05, .036, .012, .05, .1, .3], [low + .05, -.05, .03, -.006, .015, .11, .36], [low + .115, -.05, .03, -.022, .02, .12, .4], [close, -.036, -.006, -.004, -.03, .05, .14], [close + .14, -.012, .004, .002, 0, .01, .04]); L.push([low - .04, .19, 'support']); } else L.push([Math.min(end - .04, at.last + .4), .35, 'support']);
    K.push([end, 0, 0, 0, 0, 0, 0]); K.sort((a, b) => a[0] - b[0]); f.d = glide(K.filter((k, i) => !i || k[0] > K[i - 1]![0] + .012), t);
    // and every blow goes through the whole of it
    const hit = (at: number | undefined, y: number, up: number, roll = 0) => { if (at === undefined) return; f.d[1] += knock(t, at, y); f.d[3] += knock(t, at, up); f.d[5] += knock(t, at, roll, 17, 8); }; hit(rel, -.0015, -.006); hit(inn, .005, .012, .01); if (dry && inn !== undefined) hit(inn + SLAP - .004, .011, .034, .02); hit(close, -.007, -.016, -.03);
  },
  firing(t, left, r) {
    if (!left.ready || t > .95) return; const lift = ramp(t, .325, .385) * (1 - ramp(t, .855, .937)), slide = ramp(t, .378, .454) * (1 - ramp(t, .64, .865)); r.lift = Math.max(r.lift, lift); r.slide = Math.max(r.slide, slide);
    r.hammer = t < .44 ? SPENT : t < .62 ? NONE : GOOD; r.notch = t >= .62 && slide > 0 ? 1 : 0; if (t < .72) r.pin = 0;
  },
  /** The kick itself is a spring. This is what comes after it: the barrel stays up for a moment and sinks back slowly, and then the bolt is worked. */
  swing(n, o) {
    if (n.k || n.act > 1.6) return; const t = n.act, q = 1 - .7 * n.ads, up = (t < .1 ? ramp(t, 0, .1) : Math.exp((.1 - t) * 2.6)) * (1 - ramp(t, .8, 1.5)) * q; o.rx += .07 * up; o.z += .018 * up; o.y += .006 * up; if (!n.works.ready) return;
    const d = glide(ROCK, t); o.x += d[0] * q; o.y += (d[1] + knock(t, .458, .003) + knock(t, .865, -.003)) * q; o.z += (d[2] + knock(t, .458, .006) - knock(t, .865, .005)) * q; o.rx += (d[3] + knock(t, .458, .012) - knock(t, .93, .012)) * q; o.ry += d[4] * q; o.rz += (d[5] - knock(t, .93, .02)) * q; o.follow = Math.max(o.follow, .5 * ramp(t, .16, .4) * (1 - ramp(t, .92, 1.12)));
  },
  /** The right hand leaves the grip to work the bolt between two shots. */
  right(n) { return n.k === 0 && n.act < 1.2 && n.works.ready ? go(WORK, n.act) : null; },
  moves(P) { const dry = P.kind === 'dry'; return P.beats.flatMap((b): { ev: Move; t: number }[] => b.ev === 'in' ? [{ ev: 'lip', t: b.t - .075 }, ...(dry ? [{ ev: 'seat' as const, t: b.t + SLAP }] : [])] : b.ev === 'open' ? [{ ev: 'pull', t: b.t - .1 }] : b.ev === 'close' ? [{ ev: 'push', t: b.t - .17 }] : []); },
  parts(b, s) {
    const r = s.rig, back = WAY * r.slide; b.turn('slide', 0, 0, TURN * r.lift, 0, 0, back);
    /* the magazine comes out with its front end first, and tips over once it is clear */ const out = clamp(s.slip / .01), free = clamp((s.slip - .034) / .05); b.turn('mag', -.035 * out - .3 * free * free * (3 - 2 * free), 0, 0, 0, -s.slip, 0); b.lies('mag'); if (r.pin > .5) b.along('hammer', 'mag'); else b.hide('hammer'); if (s.gone) { b.hide('mag'); b.hide('hammer'); }
    /* whatever was in the chamber comes back on the face of the bolt. The next one lies to the right in the magazine, a little lower and further back than that: the bolt catches its rim on the way home, its nose climbs first, and then the rest of it */
    const got = r.notch > .5, foot = .0788, d = got ? Math.min(back, foot) : back, k = clamp((d - .03) / (foot - .03)), rise = got ? k * k * (3 - 2 * k) : 0, nose = got ? clamp((foot - back) / .02) * clamp((back - .012) / .03) : 0; if (r.hammer < .5 && s.live) b.turn('round', nose * .075, 0, 0, rise * .0036, -.0172 * rise, d); else b.hide('round'); if (Math.abs(r.hammer - SPENT) < .5) b.turn('cock', 0, 0, 0, 0, 0, back); else b.hide('cock');
  },
};
