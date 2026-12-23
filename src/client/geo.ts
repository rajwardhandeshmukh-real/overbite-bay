// A tiny modelling kit: coloured low-poly solids merged into one flat-shaded mesh.
import * as THREE from 'three';
const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), V = new THREE.Vector3();
let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export interface Tf { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; sx?: number; sy?: number; sz?: number; s?: number }
const cache = new Map<string, THREE.BufferGeometry>();
const prim = (key: string, mk: () => THREE.BufferGeometry) => { let g = cache.get(key); if (!g) { const raw = mk(); g = raw.index ? raw.toNonIndexed() : raw; cache.set(key, g); } return g; };

export class Geo {
  pos: number[] = []; col: number[] = []; jitter: number; private stack: THREE.Matrix4[] = [];
  constructor(jitter = .035) { this.jitter = jitter; }
  push(t: Tf) { const m = new THREE.Matrix4().compose(P.set(t.x ?? 0, t.y ?? 0, t.z ?? 0), Q.setFromEuler(E.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0, 'YXZ')), S.set((t.sx ?? 1) * (t.s ?? 1), (t.sy ?? 1) * (t.s ?? 1), (t.sz ?? 1) * (t.s ?? 1))); const top = this.stack[this.stack.length - 1]; this.stack.push(top ? top.clone().multiply(m) : m); return this; }
  pop() { this.stack.pop(); return this; }
  add(g: THREE.BufferGeometry, color: string, t: Tf = {}) {
    this.push(t); M.copy(this.stack[this.stack.length - 1]!); this.pop(); const a = g.getAttribute('position'); C.set(color);
    for (let i = 0; i < a.count; i += 3) { const j = 1 + (rnd() - .5) * 2 * this.jitter; for (let k = 0; k < 3; k++) { V.fromBufferAttribute(a, i + k).applyMatrix4(M); this.pos.push(V.x, V.y, V.z); this.col.push(C.r * j, C.g * j, C.b * j); } } return this;
  }
  box(w: number, h: number, d: number, color: string, t?: Tf) { return this.add(prim('box', () => new THREE.BoxGeometry(1, 1, 1)), color, { ...t, sx: w * (t?.sx ?? 1), sy: h * (t?.sy ?? 1), sz: d * (t?.sz ?? 1) }); }
  /** Box with its vertical edges cut off, which reads as "rounded" in low poly. */
  slab(w: number, h: number, d: number, bevel: number, color: string, t?: Tf) { return this.add(prim(`slab${w},${h},${d},${bevel}`, () => { const x = w / 2, z = d / 2, b = bevel, s = new THREE.Shape([[-x + b, -z], [x - b, -z], [x, -z + b], [x, z - b], [x - b, z], [-x + b, z], [-x, z - b], [-x, -z + b]].map(p => new THREE.Vector2(p[0], p[1]))); const g = new THREE.ExtrudeGeometry(s, { depth: h - b, bevelEnabled: true, bevelThickness: b / 2, bevelSize: b / 2, bevelSegments: 1, steps: 1 }); g.translate(0, 0, -(h - b) / 2); g.rotateX(-Math.PI / 2); return g; }), color, t); }
  cyl(rt: number, rb: number, h: number, seg: number, color: string, t?: Tf) { return this.add(prim(`cyl${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), color, t); }
  cone(r: number, h: number, seg: number, color: string, t?: Tf) { return this.add(prim(`cone${r},${h},${seg}`, () => new THREE.ConeGeometry(r, h, seg)), color, t); }
  ball(r: number, detail: number, color: string, t?: Tf) { return this.add(prim(`ball${detail}`, () => new THREE.IcosahedronGeometry(1, detail)), color, { ...t, sx: r * (t?.sx ?? 1), sy: r * (t?.sy ?? 1), sz: r * (t?.sz ?? 1) }); }
  torus(r: number, tube: number, color: string, t?: Tf, arc = Math.PI * 2, seg = 14) { return this.add(prim(`tor${r},${tube},${arc},${seg}`, () => new THREE.TorusGeometry(r, tube, 6, seg, arc)), color, t); }
  /** A flat fin or fang from outline points, given a little thickness. */
  fin(pts: [number, number][], thick: number, color: string, t?: Tf) { return this.add(prim('fin' + thick + pts.join(), () => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), { depth: thick, bevelEnabled: false }); g.translate(0, 0, -thick / 2); return g; }), color, t); }
  /** Googly eye looking along +x of its own frame. */
  eye(r: number, t: Tf, pupil = .55, lid?: string) { this.push(t); this.ball(r, 1, '#fffaf0', { sx: .7 }); this.ball(r * pupil, 1, '#231a30', { x: r * .5, y: -r * .04, sx: .55 }); this.ball(r * .16, 0, '#ffffff', { x: r * .8, y: r * .22, z: r * .15 }); if (lid) this.ball(r * 1.08, 1, lid, { x: -r * .06, y: r * .38, sx: .8, sy: .72 }); return this.pop(); }
  build(): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.computeVertexNormals(); g.computeBoundingSphere(); return g; }
}
export const lit = new THREE.MeshLambertMaterial({ vertexColors: true });
export const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
export const gold = new THREE.MeshPhongMaterial({ color: '#f5b82e', emissive: '#6b3d00', specular: '#fff3b0', shininess: 60, flatShading: true });
export const mesh = (g: Geo | THREE.BufferGeometry, m: THREE.Material = lit) => { const o = new THREE.Mesh(g instanceof Geo ? g.build() : g, m); o.castShadow = true; o.receiveShadow = true; return o; };

/** Canvas-drawn picture. All textures in the game are painted here at start-up. */
export function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

/** The twelve species marks and four player marks, as plain shapes so colour is never the only clue. */
export function drawMark(c: CanvasRenderingContext2D, mark: string, x: number, y: number, r: number, fill: string, line = '#2b2140') {
  c.save(); c.translate(x, y); c.lineJoin = 'round'; c.lineCap = 'round'; c.fillStyle = fill; c.strokeStyle = line; c.lineWidth = r * .22; const poly = (p: number[][]) => { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0]! * r, q[1]! * r) : c.moveTo(q[0]! * r, q[1]! * r)); c.closePath(); c.stroke(); c.fill(); }, disc = (px: number, py: number, pr: number) => { c.beginPath(); c.arc(px * r, py * r, pr * r, 0, 7); c.stroke(); c.fill(); };
  switch (mark) {
    case 'circle': disc(0, 0, .8); break; case 'square': poly([[-.75, -.75], [.75, -.75], [.75, .75], [-.75, .75]]); break; case 'triangle': poly([[0, -.9], [.9, .7], [-.9, .7]]); break; case 'diamond': poly([[0, -1], [.8, 0], [0, 1], [-.8, 0]]); break;
    case 'ring': c.lineWidth = r * .72; c.beginPath(); c.arc(0, 0, r * .62, 0, 7); c.stroke(); c.lineWidth = r * .36; c.strokeStyle = fill; c.stroke(); break;
    case 'wave': c.lineWidth = r * .75; for (const col of [line, fill]) { c.strokeStyle = col; c.beginPath(); c.moveTo(-r * .9, r * .2); c.bezierCurveTo(-r * .4, -r * 1.1, r * .4, r * 1.1, r * .9, -r * .2); c.stroke(); c.lineWidth = r * .4; } break;
    case 'dots': disc(-.5, .42, .38); disc(.5, .42, .38); disc(0, -.48, .38); break; case 'wheel': disc(0, 0, .85); c.beginPath(); for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; c.moveTo(Math.cos(a) * r * .8, Math.sin(a) * r * .8); c.lineTo(-Math.cos(a) * r * .8, -Math.sin(a) * r * .8); } c.lineWidth = r * .16; c.stroke(); break;
    case 'star': poly(Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2 - Math.PI / 2, k = i % 2 ? .55 : 1; return [Math.cos(a) * k, Math.sin(a) * k]; })); break; case 'bar': poly([[-.95, -.4], [.95, -.4], [.95, .4], [-.95, .4]]); break;
    case 'bolt': poly([[.25, -1], [-.6, .15], [-.05, .15], [-.3, 1], [.6, -.2], [.05, -.2]]); break; case 'moon': c.beginPath(); c.arc(0, 0, r * .9, .9, 5.4); c.arc(r * .42, 0, r * .72, 4.75, 1.55, true); c.closePath(); c.stroke(); c.fill(); break; default: disc(0, 0, .6);
  } c.restore();
}
