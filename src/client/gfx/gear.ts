// Rods, lures and the six weapons, near and far, and what they are dressed in. The models themselves are in make/.
import type * as THREE from 'three';
import { LURES, PROJ, WEAPONS } from '../../shared/content.ts';
import { exact, Geo, lighter, mix, rgb, strip, type RGB } from './geo.ts';
import { flare } from './make/flare.ts';
import { grenade } from './make/grenade.ts';
import { machete } from './make/machete.ts';
import { rifle } from './make/rifle.ts';
import { rod } from './make/rod.ts';
import { shotgun } from './make/shotgun.ts';
import { smg } from './make/smg.ts';
import { kit, type Gear, type Model } from './make/tools.ts';
import { FIN, forge, hard, type Hard } from './steel.ts';
import { TX } from './textures.ts';
export { ROD_L } from './make/rod.ts';
export { PARTS, type Catch, type Gear, type Part } from './make/tools.ts';
const M = '#c9ced6', K = '#2b2b33';
const MAKE: (() => Model)[] = [() => rod(0), machete, flare, smg, shotgun, rifle, grenade];
/** A pineapple grenade without its pin and its lever, standing up, for the moment between the hand and the bang. Cast iron in five rows of eight. */
function pineapple(g: Geo) {
  const IRON = exact('#4a5138'), OLD = exact('#6d6f68'); g.tex(FIN.paint).turn([[0, -.043], [.013, -.043], [.0215, -.034], [.0255, -.012], [.0255, .008], [.021, .029], [.0125, .038], [0, .038]], 16, exact('#2f3424'), {}, .001);
  for (let i = 0; i < 5; i++) { const y = -.0315 + i * .0152, w = [.0215, .0258, .0272, .0262, .0222][i]!; for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * 6.283; g.box(w * .66, .0122, .007, IRON, { x: Math.sin(a) * w, y, z: Math.cos(a) * w, ry: a, rx: 0 }, .0016); } }
  g.tex(FIN.brushed).turn([[0, .037], [.0125, .037], [.0125, .044], [.009, .047], [.009, .058], [.0065, .061], [0, .061]], 14, OLD, {}, .0008).box(.0125, .009, .019, OLD, { y: .056, z: .003 }, .001);
}
/** Its lever: a strip of tin that hugged the side of it, with the hook that held it to the fuse. */
export const lever = () => new Geo(0).tex(FIN.brushed).plate(strip([[-.002, .052], [.012, .055], [.021, .048], [.029, .03], [.031, .008], [.028, -.018], [.024, -.03]], .0014) as [number, number][], .0125, exact('#8b8d85'), { ry: Math.PI / 2 }, .0003);
const cg = new Map<number, Gear>();
/** A held item, near and far. Everyone shares one of each, so swapping items builds nothing and leaves nothing behind. Never dispose them. */
export const gear = (item: number, rodI = 0): Gear => { const k = item ? item + 10 : rodI; let r = cg.get(k); if (!r) { const f = () => item ? MAKE[item]!() : rod(rodI), m = f(), hi = forge(m.g); m.g.pack(hi); r = { ...m, hi, lo: forge(lighter(f).g) }; cg.set(k, r); } return r; };
/** How many rounds the clear side of a magazine shows. More go in than there is room for, so that the picture counts in shares of a full one. */
export const stacked = (G: Pick<Gear, 'mag'>, n: number, most: number) => { if (!G.mag || n <= 0) return 0; const fits = Math.min(most, Math.floor(G.mag[2] * 2 / G.mag[3])); return Math.max(1, Math.round(n / most * fits)); };
/** Tells a material whose thumbs have been on this one, where the powder went, and what is in its magazine. `fresh`: straight from the shop. */
export function dress(m: Hard, G: Gear, item: number, fresh = false) {
  const put = (v: THREE.Vector4, o?: readonly [number, number, number, number]) => { if (o && !fresh) v.set(...o); else v.set(0, 0, 0, 0); }; m.u.uSoot.value.forEach((v, i) => put(v, G.soot[i])); m.u.uOil.value.forEach((v, i) => put(v, G.oil[i])); if (G.mag) { const most = WEAPONS[item - 1]!.mag; m.u.uMag.value.set(...G.mag); m.u.uRounds.value = stacked(G, most, most); } return m;
}
const cm = new Map<number, Hard>();
/** What a gun is made of when it is not in your own hands: one material for each, however many there are. Nothing on it moves. */
export const issued = (item: number, fresh = false): Hard => { const k = item * 2 + (fresh ? 1 : 0); let m = cm.get(k); if (!m) cm.set(k, m = dress(hard(), gear(item), item, fresh)); return m; };
/** Float and lure at the end of the line. */
export function bobber(lure: number): Geo { const g = new Geo(.02).tex(TX.snowless), c = LURES[lure]!.c; g.ball(.075, 1, (_x, y) => y > 0 ? rgb('#d8452f') : rgb('#fff8ee')).cyl(.01, .014, .1, 6, K, { y: .1 }).ball(.018, 0, '#ffce4a', { y: .155 }); if (lure === 0) g.tex(TX.skin, .2).tube([[0, -.08, 0, .012], [.03, -.13, .01, .014], [-.01, -.17, 0, .014], [.02, -.21, -.01, .008]], 6, c); else if (lure === 1) g.tex(TX.metal, .2).fin([[0, .05], [.035, 0], [0, -.06], [-.035, 0]], .01, c, { y: -.15 }).fin([[0, .03], [.02, 0], [0, -.03], [-.02, 0]], .02, '#ff6f91', { y: -.15 }); else g.tooth(.022, .06, { y: -.2 }, c).torus(.022, .005, c, { y: -.12 }, undefined, 10); g.tex(TX.metal, .2).torus(.02, .005, M, { y: -.24 }, Math.PI * 1.3, 10); return g; }
/** Things in flight, nose along -z. */
export function projGeo(k: number): Geo {
  const g = new Geo(.03), hot = (c: string, m: number) => { const q = rgb(c); return (): RGB => [q[0] * m, q[1] * m, q[2] * m]; };
  if (k === PROJ.fizz) /* as light as a thing across the beach may be: six hundred triangles and not seven thousand */ return lighter(() => { const o = kit(); pineapple(o); /* <- when make/grenade.ts has it: import { body } and write body(o, false) here instead */ return o; }); if (k === PROJ.flare) /* only the burning star itself; its light and its sparks are in view.ts */ return g.tex(TX.snowless).ball(.036, 1, hot('#ffd9b8', 7));
  if (k === PROJ.spit) return g.tex(TX.skin, .3).ball(.17, 1, '#8fdc5a').ball(.09, 0, '#c8f59a', { x: .1, y: .09 }).ball(.07, 0, '#6fb83f', { x: -.1, y: -.08, z: .1 }); if (k === PROJ.tooth) return g.tooth(.09, .24, { rx: -Math.PI / 2, z: .1 }, undefined, true); if (k === PROJ.harpoon) return g.tex(TX.metal).cyl(.014, .014, .9, 6, '#e6edf5', { rx: Math.PI / 2 }).cone(.04, .16, 6, '#e6edf5', { z: -.5, rx: -Math.PI / 2 });
  for (let i = 0; i < 5; i++) { const a = i * 1.257, r = i ? .14 : 0; g.tex(TX.snowless).fin([[-.07, 0], [.07, 0], [.05, .14], [0, i ? .28 : .5], [-.04, .16]], .02, (_x, y) => { const t = y / .45, h = mix([3.4, 2.4, .7], [3, .5, .05], t); return h; }, { x: Math.cos(a) * r, z: Math.sin(a) * r, ry: a }); } return g;
}
/** Where a point of the catch is when it has gone `k` of its way. */
export function pressed(G: Pick<Gear, 'press' | 'pivot'>, v: THREE.Vector3, k: number): THREE.Vector3 { const c = G.press; if (!c) return v; if (c.push) { v.x += c.push[0] * k; v.y += c.push[1] * k; v.z += c.push[2] * k; } if (c.turn) { const p = G.pivot.latch!, a = c.turn * k, y = v.y - p[1], z = v.z - p[2]; v.y = p[1] + y * Math.cos(a) - z * Math.sin(a); v.z = p[2] + y * Math.sin(a) + z * Math.cos(a); } return v; }
