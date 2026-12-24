// What you see of yourself: two arms and whatever they are holding. Lives in camera space.
import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../shared/math.ts';
import { bobber, gear } from './gear.ts';
import { Geo, shade } from './geo.ts';
import { surf, type Mat } from './mat.ts';
import { CARRIED, Inspect, mixAngle, OneTwo, Sway, toLever } from './motion.ts';
import { bendTip, type Wear } from './people.ts';
import { TX } from './textures.ts';
export interface HandState { item: number; rod: number; aim: boolean; charge: number; fs: number; tension: number; speed: number; ground: boolean; vy: number; reload: number; swim: boolean; carry: boolean; wide: number; down: boolean; emote: boolean; dyaw: number; dpitch: number; /** Where in the walk, and speed to the right. */ ph: number; side: number; sprint: boolean; use: boolean; shocked: boolean; hidden: boolean; /** Something else deserves the view: keep the thing low. */ away?: boolean }
type P5 = [number, number, number, number, number];
const HIP: P5[] = [[.3, -.3, -.5, .5, -.1], [.36, -.2, -.62, .05, 1.15], [.21, -.2, -.52, .02, .06], [.21, -.21, -.46, .02, .07], [.21, -.23, -.44, .03, .08], [.2, -.2, -.4, .02, .05], [.28, -.25, -.55, .1, .2]];
const ADS: P5[] = [[.3, -.3, -.5, .5, -.1], [.33, -.05, -.64, .1, .85], [0, -.125, -.46, 0, 0], [0, -.137, -.36, 0, 0], [0, -.215, -.4, 0, 0], [0, -.15, -.22, 0, 0], [.28, -.25, -.55, .1, .2]];
/** One hand in its own space: fingers point to -z, the back of the hand is up (+y), and the thumb is on the inside, which is -x on a right hand (s = 1).
 *  `bar` is the thickness (radius) of what it holds: every finger and the thumb bend until they touch it. 0 is an open hand. */
function handGeo(skin: string, s: number, bar: number): Geo {
  const g = new Geo(.012), dark = shade(skin, .93), nail = shade(skin, 1.14); g.tex(TX.skin, .25);
  g.tube([[0, 0, .052, .0325], [0, .001, .034, .0335], [0, .001, .016, .036], [0, .001, .002, .034]], 12, skin); // wrist
  g.box(.084, .034, .088, skin, { y: .001, z: -.02 }, .016).ball(.021, 2, skin, { x: -s * .024, y: -.009, z: -.012, sz: 1.5, sy: .8 }).ball(.017, 2, skin, { x: s * .026, y: -.009, z: -.014, sz: 1.6, sy: .75 }); // palm, with the two pads at its heel
  const LEN = [[.038, .029, .022], [.042, .032, .023], [.039, .03, .022], [.031, .023, .019]] as const, ROOT = [-.056, -.061, -.057, -.049], cy = -.017 - bar, cz = BAR_Z;
  /** The next joint: turn from angle `a` until the end of a `l` long bone lies `R` from the middle of the bar. */
  const bend = (y: number, z: number, a: number, l: number, R: number, dir: number) => { let best = a, bd = Infinity; for (let k = 0; k < 95; k++) { const b = a + dir * k * .02, d = Math.hypot(y - Math.sin(b) * l - cy, z - Math.cos(b) * l - cz); if (d < bd) { bd = d; best = b; } if (d <= R) break; } return best; };
  for (let i = 0; i < 4; i++) { // forefinger first
    const x = -s * (.0315 - i * .021), spread = bar ? 0 : -s * (1.5 - i) * .063, r = i === 3 ? .0098 : .0112; let y = .003, z = ROOT[i]!, a = .1, X = x; const p: [number, number, number, number][] = [[X, y, z + .016, r * 1.02], [X, y, z, r * 1.08]];
    LEN[i]!.forEach((l, k) => { a = bar ? bend(y, z, a, l, bar + r * .9, 1) : a + .08; X += Math.sin(spread) * l; y -= Math.sin(a) * l; z -= Math.cos(a) * l; p.push([X, y, z, r * [1, .95, .8][k]!]); }); g.tube(p, 7, skin).ball(r * 1.14, 1, dark, { x, y: .0075, z: ROOT[i]! + .002, sy: .7 });
    const q = p[p.length - 1]!; g.box(r * 1.25, .003, .012, nail, { x: q[0], y: q[1] + Math.cos(a) * r * .74 + Math.sin(a) * .004, z: q[2] - Math.sin(a) * r * .74 + Math.cos(a) * .004, rx: -a }, 0);
  }
  const T: [number, number, number, number][] = [[-s * .028, -.004, .006, .016]]; if (!bar) T.push([-s * .05, -.007, -.014, .0145], [-s * .066, -.01, -.038, .0128], [-s * .075, -.012, -.06, .0105]); else { let y = -.004, z = .004, a = 2.3; [[.03, .046, .0145], [.031, .05, .0128], [.025, .046, .0105]].forEach(([l, x, t]) => { a = bend(y, z, a, l!, bar + t! * .9, -1); y -= Math.sin(a) * l!; z -= Math.cos(a) * l!; T.push([-s * x!, y, z, t!]); }); }
  g.tube(T, 8, skin); return g;
}
/** Where a held bar crosses the palm, forward of the wrist. */
const BAR_Z = -.05;
/** From the wrist back to the elbow along +z, with a rolled sleeve, and a watch on the left. The back of the arm is +y. */
function armGeo(w: Wear, s: number): Geo {
  const g = new Geo(.02); g.tex(TX.skin, .3).ball(.0335, 1, w.skin).tube([[0, 0, 0, .0325], [0, 0, .08, .035], [0, 0, .24, .045], [0, 0, .4, .05]], 10, w.skin);
  if (s < 0) g.tex(TX.metal, .2).cyl(.0405, .0405, .022, 14, '#2b2b33', { z: .055, rx: Math.PI / 2 }).cyl(.023, .025, .012, 14, '#ffce4a', { y: .041, z: .055 }).cyl(.019, .019, .003, 14, '#fff8ee', { y: .048, z: .055 }, 0).box(.003, .002, .015, '#2b2b33', { y: .05, z: .05 }, 0).box(.01, .002, .003, '#2b2b33', { y: .05, z: .056, x: .004 }, 0);
  g.tex(TX.cloth, .25).tube([[0, 0, .31, .06], [0, 0, .33, .066], [0, 0, .5, .072], [0, 0, .78, .082]], 11, w.top).cyl(.069, .069, .03, 12, shade(w.top, 1.12), { z: .325, rx: Math.PI / 2 }).cyl(.071, .071, .008, 12, shade(w.top, .8), { z: .342, rx: Math.PI / 2 }, 0); return g;
}
/** How a hand holds something, in the space of the thing: the middle of the bar it grips, the way the fingers point, the way the palm faces, and how thick the bar is. */
interface Grip { at: P3; f: P3; p: P3; r: number }
type P3 = [number, number, number];
const RIGHT: Grip[] = [
  { at: [0, 0, .06], f: [.1, -.5, -.86], p: [-1, -.12, 0], r: .019 }, { at: [0, .004, 0], f: [0, -.34, -.94], p: [0, -.94, .34], r: .012 }, { at: [0, -.044, .012], f: [0, -.17, -1], p: [-1, 0, 0], r: .021 }, { at: [0, -.05, .012], f: [0, -.11, -1], p: [-1, 0, 0], r: .021 },
  { at: [0, -.056, .012], f: [0, -.16, -1], p: [-1, 0, 0], r: .021 }, { at: [0, -.05, .014], f: [0, -.2, -1], p: [-1, 0, 0], r: .021 }, { at: [0, -.05, 0], f: [0, .1, -1], p: [-1, 0, 0], r: .05 },
];
/** The other hand: under the barrel, or round the right hand on a pistol. */
const LEFT: (Grip | null)[] = [null, null, { at: [-.004, -.066, .002], f: [.2, -.12, -.97], p: [.97, 0, .2], r: .043 }, { at: [0, -.062, -.17], f: [.12, .06, -1], p: [1, 0, .12], r: .026 }, { at: [0, -.045, -.27], f: [.8, 0, -.6], p: [0, 1, 0], r: .028 }, { at: [0, .028, -.27], f: [.78, .1, -.62], p: [-.1, 1, .04], r: .03 }, null];
/** Not holding anything: both arms out, waving, swimming. x is mirrored for the left. */
const CARRY = { f: [-.12, .1, -1] as P3, p: [-1, 0, .12] as P3 }, WAVE = { f: [.08, 1, -.1] as P3, p: [0, -.1, -1] as P3 }, SWIM = { f: [-.15, -.05, -1] as P3, p: [0, -1, .05] as P3 }, CRANK: Grip = { at: [0, 0, 0], f: [.75, -.1, -.65], p: [.1, -1, .1], r: .013 };
const X1 = new THREE.Vector3(), Y1 = new THREE.Vector3(), Z1 = new THREE.Vector3(), M1 = new THREE.Matrix4(), E1 = new THREE.Vector3(), NOQ = new THREE.Quaternion();
const V = new THREE.Vector3(), /** Seconds for a press, a lever and a jab. */ REACH = [.38, .62, .32];
export class Hands {
  root = new THREE.Group(); hold = new THREE.Group(); L: THREE.Mesh; R: THREE.Mesh; armL: THREE.Mesh; armR: THREE.Mesh; skin = ''; shapes = new Map<string, THREE.BufferGeometry>(); mat = surf({ fp: true, wet: false }); rodM: Mat; item = -1; want = -1; rodI = 0; lure = -1; sw = 1; mv: THREE.Mesh | null = null; at: [number, number, number] = [0, 0, 0]; len = 0; muzzle = new THREE.Vector3(); ads = 0; way = new Sway(); /** Showing off what you hold. */ look = new Inspect(); /** Where to put your hands on a carried thing while you look it over, in camera space. */ on: [P3, P3] | null = null; /** The slot machine's lever, in camera space. */ lever: P3 = [-.5, .1, -1.6]; private put = 0; private pair = new OneTwo(); fling = 0; reach = 9; reachK = 4; busy = true; lastRx = 0; act = 9; actK = 0; follow = 0; /** Elbows out to the sides, so that the arms do not hide the thing you are looking at. */ private splay = 0; t = 0; spin = 0; tip = new THREE.Vector3(); chg = 0; run = 0; bob: THREE.Mesh | null = null;
  constructor(w: Wear) { this.rodM = surf({ fp: true, bend: true, wet: false }); this.rodM.u.uWave.value = 0; this.skin = w.skin; [this.L, this.R] = [-1, 1].map(s => this.mk(this.shape(s, .019))) as [THREE.Mesh, THREE.Mesh]; this.armL = this.mk(armGeo(w, -1)); this.armR = this.mk(armGeo(w, 1)); this.root.add(this.hold, this.L, this.R, this.armL, this.armR); }
  /** The finished model of one hand, made the first time it is needed. */
  private shape(s: number, bar: number) { const n = s + '/' + bar; let g = this.shapes.get(n); if (!g) { g = handGeo(this.skin, s, bar).build(); this.shapes.set(n, g); } return g; }
  private mk(g: Geo | THREE.BufferGeometry, m: THREE.Material = this.mat) { const o = new THREE.Mesh(g instanceof Geo ? g.build() : g, m); o.frustumCulled = false; o.renderOrder = -1; return o; }
  wear(w: Wear) { for (const g of this.shapes.values()) g.dispose(); this.shapes.clear(); this.skin = w.skin; this.L.geometry = this.shape(-1, .019); this.R.geometry = this.shape(1, .019); for (const [m, s] of [[this.armL, -1], [this.armR, 1]] as const) { m.geometry.dispose(); m.geometry = armGeo(w, s).build(); } }
  private swap() { for (const o of [...this.hold.children]) { (o as THREE.Mesh).geometry.dispose(); this.hold.remove(o); } this.item = this.want; this.mv = this.bob = null; if (this.item < 0) return; const g = gear(this.item, this.rodI), m = this.mk(g.g, this.item ? this.mat : this.rodM); this.rodM.u.uBend.value.z = g.len; this.len = g.len; this.at = g.at; this.muzzle.set(...g.muzzle); this.hold.add(m); if (g.mv) { this.mv = this.mk(g.mv); this.mv.position.set(...g.at); this.hold.add(this.mv); } if (this.item === 0) { this.bob = this.mk(bobber(Math.max(0, this.lure))); this.hold.add(this.bob); } }
  /** 0 shot, 1 swing, 2 home run, 3 cast or throw, 4 press or take something, 5 pull a lever, 6 a jab with the left. */
  do(k: number, item = this.item) { this.look.stop(); if (k === 1 && this.item === 1 && this.pair.swing(this.t)) k = 6; if (k >= 4) { this.reach = 0; this.reachK = k; return; } this.act = 0; this.actK = k; if (k === 0) this.way.kick(Math.max(0, item), this.ads); if (k === 3 && this.item < 0) this.fling = .3; }
  /** Look over whatever you hold. Again to start over, or to put a carried thing back down to your chest. */
  show() { if (this.busy) return; if (this.item < 0 && this.look.on) return this.look.stop(); this.look.start(this.item < 0 ? CARRIED : this.item); }
  update(dt: number, s: HandState) {
    this.t += dt; this.act += dt; const t = this.t, k6 = 1 - Math.exp(-dt * 7), k12 = 1 - Math.exp(-dt * 13); this.fling = Math.max(0, this.fling - dt); this.reach += dt; this.want = s.down || s.carry || s.emote || this.fling > 0 || s.swim && s.item === 0 ? -1 : s.item; const fresh = this.want !== this.item || s.item === 0 && this.want === 0 && this.rodI !== s.rod;
    if (fresh) { this.sw = Math.max(0, this.sw - dt * 7.5); if (this.sw <= 0) { this.rodI = s.rod; this.swap(); } } else this.sw = Math.min(1, this.sw + dt * 4.6); this.root.visible = !s.down && !s.hidden; const it = this.item;
    this.ads = lerp(this.ads, s.aim && !s.reload ? 1 : 0, k12); this.chg = lerp(this.chg, s.charge, k12); this.put = lerp(this.put, s.away && !this.look.on && this.act > 1.2 ? 1 : 0, k6); this.run = lerp(this.run, s.sprint && s.ground && !s.aim && !s.use ? 1 : 0, k6); 
    this.busy = s.down || s.emote || s.aim || s.use || s.reload > 0 || s.charge > .02 || s.fs > 0 || s.swim || fresh || s.hidden || this.want < 0 && !s.carry || this.look.on && (this.look.kind === CARRIED) !== s.carry; if (this.busy) this.look.stop(); this.look.update(dt); const I = this.look, P = I.pose, iw = I.kind === CARRIED ? 0 : I.w;
    const mv = clamp(s.speed / 5, 0, 1.5) * (s.ground ? 1 : 0), W = this.way.out; this.way.update(dt, { ph: s.ph, pace: mv, ground: s.ground || s.swim, vy: s.vy, turn: dt > 0 ? s.dyaw / dt : 0, tilt: dt > 0 ? s.dpitch / dt : 0, side: s.side, steady: Math.max(this.ads, iw * .75) });
    const soft = 1 - this.ads * .8, bx = W.x, by = W.y + Math.sin(t * 1.7) * .003 * soft; const sh = s.shocked ? (Math.random() - .5) * .03 : 0, down = 1 - smooth(this.sw); let showR = it >= 0, showL = false; const lift = new THREE.Vector3();
    if (it >= 0) {
      const a = HIP[it]!, b = ADS[it]!, k = this.ads; let x = lerp(a[0], b[0], k) + bx + sh, y = lerp(a[1], b[1], k) + by - down * .55, z = lerp(a[2], b[2], k) + W.z, rx = lerp(a[3], b[3], k) + W.rx - down * .8, ry = lerp(a[4], b[4], k) + W.ry, rz = W.rz;
      if (this.run > .01 && it !== 1) { x -= this.run * .05; y -= this.run * .04; rx -= this.run * (it ? .32 : -.25); ry += this.run * (it ? .5 : .1); }
      if (s.reload > 0) { const u = s.reload, d = Math.sin(clamp(u * 1.15, 0, 1) * Math.PI); rx += d * .55; rz += d * .6; y -= d * .07; x -= d * .06; if (it === 2) rx += d * .5; if (it === 5) ry += d * .4; }
      if (it === 0) { const c = this.chg; if (s.fs === 1) { rx += c * 1.25; y += c * .12; z += c * .12; x += c * .04; } if (this.act < .45 && this.actK === 3) { const u = this.act / .45, d = Math.sin(Math.pow(u, .55) * Math.PI); rx -= d * .95; z -= d * .16; } if (s.fs === 5) { rx += .16 + s.tension * .25; x -= .08; y += Math.sin(t * 31) * .004 * s.tension; rz += Math.sin(t * 27) * .01 * s.tension; } if (s.fs === 4) y += Math.sin(t * 34) * .008; const u = this.rodM.u.uBend.value, bend = s.fs === 5 ? .3 + s.tension * .85 : s.fs === 4 ? .4 + Math.sin(t * 30) * .15 : s.fs === 1 ? -c * .5 : this.act < .5 && this.actK === 3 ? -.7 * Math.sin(this.act * 9) : Math.sin(s.ph * 2) * .05 * mv; u.x = lerp(u.x, bend, k12); u.y = lerp(u.y, s.fs === 5 ? Math.sin(t * 2.3) * .22 : W.ry * 1.4, k6); }
      this.follow = 0; if (it === 1) { if (k > .02) { const c = this.chg * k; y += c * .07; z += c * .06; x += c * .03; ry += c * .3; rz -= c * .2; if (c > .95) { x += Math.sin(t * 40) * .003; } } if (this.act < .42 && (this.actK === 1 || this.actK === 2)) { const u = this.act / .42, e = smooth(Math.min(1, u * 1.7)), d = Math.sin(u * Math.PI), H = this.actK === 2 ? 1.35 : 1; x += lerp(.12, -.72, e) * d * H; y += d * .16 * H; z -= d * .42 * H; ry -= d * .55 * H; rx += d * 1.05; rz += d * .45 * H; this.follow = d; } /* the case flies out ahead of the hand */ }
      if (it === 6) { const c = this.chg; y += c * .12; z += c * .25; rx += c * .5; if (c > .02) { x += Math.sin(t * 50) * .006 * c; rz += Math.sin(t * 43) * .06 * c; } if (this.act < .35 && this.actK === 3) { const d = Math.sin(this.act / .35 * Math.PI); z -= d * .45; y += d * .15; rx -= d * 1; } }
      if (iw > 0) { x = lerp(x, P.x + W.x, iw); y = lerp(y, P.y + W.y, iw); z = lerp(z, P.z + W.z, iw); rx = mixAngle(rx, P.rx + W.rx, iw); ry = mixAngle(ry, P.ry + W.ry, iw); rz = mixAngle(rz, P.rz + W.rz, iw); } if (it === 0) { /* a long thin stick never keeps up with the hand */ const u = this.rodM.u.uBend.value; if (dt > 0 && s.fs < 4) u.x = clamp(u.x - clamp((rx - this.lastRx) / dt, -14, 14) * .013, -.9, .9); this.lastRx = rx; }
      if (this.put > .002) { y -= this.put * .5; rx -= this.put * (it ? .7 : 1.9); }
      this.splay = it < 2 ? iw : 0; this.hold.position.set(x, y, z); this.hold.rotation.set(rx, ry, rz, 'YXZ'); this.hold.updateMatrix(); const G = RIGHT[it]!, l = LEFT[it]; this.grip(1, G, this.hold.matrix, this.hold.quaternion);
      if (l && (it !== 2 || this.ads > .5 || s.reload > 0)) { showL = true; if (s.reload > 0) { const u = s.reload; lift.set(-Math.sin(u * Math.PI) * .06, -Math.sin(clamp(u * 1.3, 0, 1) * Math.PI) * .28, 0); } this.grip(-1, l, this.hold.matrix, this.hold.quaternion, lift); }
      if (it === 0) { if (s.fs === 5 && s.use) this.spin += dt * 15; if (P.mv > .5 && iw > .5) this.spin += dt * 9; if (s.fs >= 4 || iw > .5 && P.mv > .95) { const an = this.spin; CRANK.at = [-.068, -.09 + Math.cos(an) * .065, -.02 + Math.sin(an) * .065]; showL = true; this.grip(-1, CRANK, this.hold.matrix, this.hold.quaternion); } }
      if (this.mv) { if (it === 0) this.mv.rotation.x = this.spin; else if (it === 3) this.mv.position.z = this.at[2] + clamp(W.z * .9, -.02, .05) + P.mv * iw * .05; else if (it === 4) this.mv.rotation.x = this.spin += dt * (this.act < .8 ? 30 * (1 - this.act) : 1 + P.mv * iw * 11); else if (it === 5) this.mv.visible = this.act > .75 && s.reload <= 0 || s.reload > .75; else if (it === 2) this.mv.rotation.x = s.reload > 0 ? -.8 : -Math.max(0, .3 - this.act) * 3 - P.mv * iw * .8; }
      if (it === 0) { const u = this.rodM.u.uBend.value; bendTip(this.len, u.x, u.y, this.tip); if (this.bob) { this.bob.visible = s.fs < 2; this.bob.position.copy(this.tip); this.bob.position.y -= .3; this.bob.quaternion.copy(this.hold.quaternion).invert(); this.bob.position.copy(this.tip).add(V.set(Math.sin(t * 2.3) * .03 + W.rz * .3, -.26, 0).applyQuaternion(this.bob.quaternion)); this.bob.rotateZ(-W.rz * .8 + Math.sin(t * 2.3) * .1); } }
      if (iw > 0 && P.tw % 6.283 > .01) { this.hold.rotateX(mixAngle(0, P.tw, iw)); this.hold.updateMatrix(); } /* spun round one finger: the hand stays where it is */
    }
    this.splay = 0; if (it < 0) { const free = (x: number, y: number, z: number, h: { f: P3; p: P3 }, dx = 0, dy = 0, dz = 0) => { showL = showR = true; for (const e of [-1, 1]) { const m = (v: P3): P3 => [v[0] * e, v[1], v[2]]; this.grip(e, { at: [(x + dx * e) * e + bx + (s.carry ? .072 : 0), y + dy * e + by, z + dz * e], f: m(h.f), p: m(h.p), r: 0 }, null, NOQ); } };
      const c = this.chg, th = this.fling > 0 ? Math.sin((1 - this.fling / .3) * Math.PI) : 0; if (s.carry && this.look.w > .02 && this.on) { showL = showR = true; const w = this.look.w; for (const e of [-1, 1]) { const H = this.on[e < 0 ? 0 : 1], m = (v: P3): P3 => [v[0] * e, v[1], v[2]], X = clamp(s.wide, .13, .36); this.grip(e, { at: [lerp(X * e + .072 + bx, H[0], w), lerp(-.27 + by, H[1] + by, w), lerp(-.6, H[2], w)], f: m(CARRY.f), p: m([-1, lerp(0, .55, w), .12]), r: 0 }, null, NOQ); } }
      else if (s.carry || this.fling > 0) free(clamp(s.wide, .13, .36) + c * .03 - th * .04, -.27 + c * .1 + th * .13, -.6 + c * .17 - th * .36, CARRY); else if (s.emote) free(.3, -.06, -.62, WAVE, Math.sin(t * 14) * .03, Math.sin(t * 14) * .07); else if (s.swim) { const a = t * 3.6; free(.22, -.24, -.55, SWIM, Math.sin(a) * .12, 0, Math.cos(a) * .2); } }
    if (this.reach < REACH[this.reachK - 4]! && !s.down && !s.hidden && it >= 0) { /* the free hand does it */ const K = this.reachK, u = this.reach / REACH[K - 4]!; showL = true;
      if (K === 5) this.grip(-1, { at: toLever(this.reach, this.lever), f: [.15, .2, -1], p: [.3, -1, 0], r: .031 }, null, NOQ);
      else if (K === 6) { const o = u < .3 ? 1 - (1 - u / .3) ** 3 : 1 - smooth((u - .3) / .7); this.grip(-1, { at: [lerp(-.34, -.05, o) + bx, lerp(-.46, -.1, o) + by, lerp(-.3, -.92, o)], f: [.14, .1, -1], p: [.45, -1, 0], r: .012 }, null, NOQ); }
      else { const o = smooth(Math.min(1, u * 4)) * smooth(Math.min(1, (1 - u) * 3.2)); this.grip(-1, { at: [lerp(-.34, -.05, o) + bx, lerp(-.55, -.09, o) + by, lerp(-.3, -.68, o)], f: [.12, .08, -1], p: [.2, -1, .1], r: 0 }, null, NOQ); } }
    this.R.visible = this.armR.visible = showR; this.L.visible = this.armL.visible = showL;
  }
  /** Put a hand round something, then run the arm from its wrist to where the elbow is. */
  private grip(s: number, g: Grip, m: THREE.Matrix4 | null, q: THREE.Quaternion, off?: THREE.Vector3) {
    const o = s > 0 ? this.R : this.L, a = s > 0 ? this.armR : this.armL; o.geometry = this.shape(s, g.r); Z1.set(...g.f).normalize().negate(); Y1.set(...g.p).negate(); X1.crossVectors(Y1, Z1).normalize(); Y1.crossVectors(Z1, X1); o.quaternion.setFromRotationMatrix(M1.makeBasis(X1, Y1, Z1)).premultiply(q);
    o.position.set(...g.at); if (m) o.position.applyMatrix4(m); if (g.r) o.position.sub(V.set(0, -.017 - g.r, BAR_Z).applyQuaternion(o.quaternion)); if (off) o.position.add(off);
    a.position.set(0, 0, .042).applyQuaternion(o.quaternion).add(o.position); E1.set(s > 0 ? .36 + o.position.x * .25 - this.follow * .3 : -.42 + o.position.x * .2, -.64, .12 - this.follow * .2); if (this.splay > 0) E1.lerp(s < 0 && !this.item ? V.set(-.78, o.position.y - .5, o.position.z + .08) /* from below, leaving the blank in view */ : V.set(s * .8, o.position.y - .22, o.position.z * .55), s > 0 || !this.item ? this.splay : this.splay * .3); E1.sub(a.position).normalize(); // towards the elbow
    Y1.set(0, 1, 0).applyQuaternion(o.quaternion); X1.crossVectors(Y1, E1); if (X1.lengthSq() < 1e-4) X1.set(1, 0, 0); X1.normalize(); Y1.crossVectors(E1, X1); a.quaternion.setFromRotationMatrix(M1.makeBasis(X1, Y1, E1));
  }
  tipWorld(o: THREE.Vector3) { this.hold.updateWorldMatrix(true, false); return o.copy(this.tip).applyMatrix4(this.hold.matrixWorld); }
  muzzleWorld(o: THREE.Vector3) { this.hold.updateWorldMatrix(true, false); return o.copy(this.muzzle).applyMatrix4(this.hold.matrixWorld); }
  dispose() { this.root.traverse(o => (o as THREE.Mesh).geometry?.dispose()); for (const g of this.shapes.values()) g.dispose(); this.mat.dispose(); this.rodM.dispose(); this.root.removeFromParent(); }
}
