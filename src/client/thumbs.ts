// Little pictures for the menus, taken of the game's own models.
import * as THREE from 'three';
import { RODS, SPECIES, TOOLS, UPGRADES } from '../shared/content.ts';
import { Geo, gold, lit, mesh } from './geo.ts';
import { crewModel, fishModel, toolGeo } from './models.ts';

export interface Thumbs { fish: string[]; gold: string[]; rods: string[]; tools: string[]; ups: string[]; crew(kind: number, paint: number, hat: number): string }
const rodGeo = (k: number) => { const c = [['#8a5636', '#d95f43'], ['#6fc3a4', '#fff0d4'], ['#5d6b7d', '#cdd6de'], ['#8b6bd0', '#f3c74e']][k]!, g = new Geo().cyl(.05, .065, .5, 8, c[0]!, { y: -.75 }); if (k === 1) for (let i = 0; i < 6; i++) g.cyl(.03 - i * .003, .033 - i * .003, .34, 6, c[i % 2]!, { x: Math.sin(i * .9) * .07, y: -.35 + i * .3, rz: -Math.cos(i * .9) * .2 }); else if (k === 2) g.box(.11, 1.7, .11, c[1]!, { y: .35 }).box(.16, .07, .16, c[0]!, { y: 0 }).box(.16, .07, .16, c[0]!, { y: .6 }).box(.16, .07, .16, c[0]!, { y: 1.15 }); else if (k === 3) for (let i = 0; i < 9; i++) g.torus(.07, .024, c[i % 2]!, { y: -.45 + i * .1, rx: Math.PI / 2 }).cyl(.016, .016, .15, 5, c[1]!, { y: .5 + i * .1, x: (i % 2 ? .03 : -.03) }); else g.cyl(.02, .036, 1.7, 7, c[1]!, { y: .35 }).ball(.1, 1, '#cdd6de', { y: 1.22, sz: .4 }); return g.cyl(.12, .12, .1, 12, '#e3a93b', { x: .1, y: -.55, rx: Math.PI / 2 }).build(); };
const upGeo = [
  () => new Geo().cyl(.6, .66, .22, 14, '#3a2f4a', { y: -.5 }).torus(.36, .05, '#8892a3', { y: -.36, rx: Math.PI / 2 }).cone(.34, 1, 7, '#ff7a3c', { y: .2 }).cone(.2, .62, 7, '#ffd35c', { y: .08, z: .16 }).cone(.16, .5, 6, '#ff7a3c', { x: .32, y: .02 }).cone(.16, .5, 6, '#ff7a3c', { x: -.32, y: .02 }),
  () => new Geo().cyl(.52, .52, .26, 16, '#e2412f', { y: .38 }).cyl(.54, .54, .06, 16, '#e3a93b', { y: .24 }).cyl(.08, .08, .9, 8, '#cdd6de', { y: -.25 }).cyl(.42, .46, .1, 14, '#cdd6de', { y: -.7 }),
  () => new Geo().cyl(.36, .36, .7, 12, '#e3a93b', { rx: Math.PI / 2, y: .3 }).cyl(.46, .46, .1, 12, '#3a2f4a', { rx: Math.PI / 2, y: .3, z: .36 }).cyl(.46, .46, .1, 12, '#3a2f4a', { rx: Math.PI / 2, y: .3, z: -.36 }).box(.05, .6, .05, '#fff0d4', { x: .34, y: -.1 }).torus(.2, .06, '#cdd6de', { x: .34, y: -.55, rz: -2.4 }, 4.4, 12),
  () => new Geo().cyl(.13, .13, 1, 10, '#e2412f', { x: -.6, y: -.15 }).cyl(.13, .13, 1, 10, '#e2412f', { x: .6, y: -.15 }).cyl(.1, .1, 1.3, 10, '#fff0d4', { y: .12, rz: Math.PI / 2 }).cyl(.1, .1, 1.3, 10, '#fff0d4', { y: -.28, rz: Math.PI / 2 }),
  () => new Geo().box(1.4, .8, .14, '#3a2f4a').box(1.2, .07, .05, '#ff6a4d', { y: .27, z: .1 }).box(1.2, .07, .05, '#ff6a4d', { y: -.27, z: .1 }).torus(.17, .04, '#5fe0d0', { x: -.3, z: .1 }).torus(.17, .04, '#ffd35c', { x: .08, z: .1 }).box(.06, .36, .05, '#5fe0d0', { x: .4, z: .1 }).box(.05, .5, .05, '#cdd6de', { x: -.4, y: -.6 }).box(.05, .5, .05, '#cdd6de', { x: .4, y: -.6 }),
  () => new Geo().cyl(.72, .76, .2, 16, '#3a2f4a', { y: -.4 }).cyl(.62, .62, .14, 16, '#ff7f50', { y: -.26 }).torus(.36, .05, '#fff0d4', { y: -.17, rx: Math.PI / 2 }).cone(.24, .4, 4, '#ffd35c', { y: .52 }).box(.15, .34, .15, '#ffd35c', { y: .2 }),
];
class Booth {
  r: THREE.WebGLRenderer; cv: HTMLCanvasElement; s = new THREE.Scene(); cam = new THREE.PerspectiveCamera(26, 1, .1, 40);
  constructor(px: number) { this.cv = document.createElement('canvas'); this.r = new THREE.WebGLRenderer({ canvas: this.cv, alpha: true, antialias: true, preserveDrawingBuffer: true }); this.r.setSize(px, px, false); this.s.add(new THREE.HemisphereLight('#fff2e2', '#a98aa4', 2.2)); const d = new THREE.DirectionalLight('#ffe9c8', 2.3); d.position.set(-2, 3, 3.5); this.s.add(d); }
  shoot(o: THREE.Object3D, yaw: number, pitch = .28, fill = 1): string { this.s.add(o); const b = new THREE.Box3().setFromObject(o).getBoundingSphere(new THREE.Sphere()), d = b.radius / Math.sin(13 * Math.PI / 180) / fill * .92; this.cam.position.set(b.center.x + Math.sin(yaw) * Math.cos(pitch) * d, b.center.y + Math.sin(pitch) * d, b.center.z + Math.cos(yaw) * Math.cos(pitch) * d); this.cam.lookAt(b.center); this.r.render(this.s, this.cam); this.s.remove(o); return this.cv.toDataURL('image/png'); }
  close() { this.r.dispose(); this.r.forceContextLoss(); }
}
let live: Booth | null = null, closer = 0; const seen = new Map<string, string>();
export function makeThumbs(): Thumbs {
  const b = new Booth(168), fish = (sp: number, g: boolean) => { const m = fishModel(sp), o = new THREE.Group(), t = mesh(m.tail, g ? gold : lit); t.position.z = m.tailZ; t.rotation.y = .3; o.add(mesh(m.body, g ? gold : lit), t); if (g) { const e = mesh(m.body, lit); e.scale.setScalar(.985); o.add(e); } return b.shoot(o, -2.05, .3, 1.16); };
  const out: Thumbs = { fish: SPECIES.map((_, i) => fish(i, false)), gold: SPECIES.map((_, i) => fish(i, true)), rods: RODS.map((_, i) => { const o = mesh(rodGeo(i)); const g = new THREE.Group(); o.rotation.z = -.75; g.add(o); return b.shoot(g, .3, .1, 1.05); }), tools: TOOLS.map((_, i) => { const o = mesh(toolGeo[i + 1]!()); if (i === 0) o.rotation.x = 1.1; return b.shoot(o, i === 0 ? .5 : -1.1, i === 0 ? .2 : .35, 1.1); }), ups: UPGRADES.map((_, i) => b.shoot(mesh(upGeo[i]!()), .5, .3, 1.08)),
    crew(kind, paint, hat) { const k = `${kind}/${paint}/${hat}`; let u = seen.get(k); if (u) return u; live ??= new Booth(300); const m = crewModel(kind, paint, hat); m.arms[0]!.rotation.z = -.35; m.arms[1]!.rotation.set(2.5, 0, .2); u = live.shoot(m.root, Math.PI + .45, .12, 1.12); if (seen.size > 40) seen.clear(); seen.set(k, u); clearTimeout(closer); closer = window.setTimeout(() => { live?.close(); live = null; }, 4000); return u; } };
  b.close(); return out;
}
