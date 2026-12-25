// Decides how much detail fits in a frame by counting what it would cost before it is drawn. Reacting after a heavy frame is a frame too late.
import * as THREE from 'three';
/** A little under the real limits of 250,000 and 200. Up to 15 more calls follow for the finishing passes in post.ts. */
export const MAX_TRIS = 244000, MAX_CALLS = 182;
interface Item { o: THREE.Mesh; view: number; cast: number; vc: number; d: number; r: number; n: number; lite: number }
export interface Scenery { scene: THREE.Scene; world: THREE.Object3D; sun: THREE.DirectionalLight; cam: THREE.PerspectiveCamera; near: THREE.Object3D[]; lods: THREE.Object3D[]; grass: THREE.Mesh[] }
/** How far each kind of detail reaches when `t` runs from 0 (everything) to 1 (the least). The least noticeable things go first. `fine` is how near a fish or a person must be to get the detailed model. */
export const reach = (t: number) => { const e = Math.max(0, t - .75) * 4; return { trees: Math.max(0, 1 - t * 2), fine: 16 - Math.min(1, t * 2.5) * 13 - e * 3, litter: 1 - t * .75 - e * .2, grass: 1 - t * .36 - e * .37, shadow: t <= 0 ? 1e9 : 30 - t * 24 - e * 3.5 }; };
/** The smallest saving that fits. Goes up at once when it must, and back down slowly, so detail grows back instead of popping. */
export function choose(now: number, dt: number, fits: (t: number, spare: number) => boolean): number { const N = 16; if (!fits(now, 0)) { for (let i = Math.floor(now * N) + 1; i < N; i++) if (fits(i / N, 0)) return i / N; return 1; } const less = Math.max(0, now - dt * .4); return less < now && fits(less, 6000) ? less : now; }

/** Should this fish or person get the detailed model? One that has just turned light rests for a moment, and must then come clearly inside the line, or a crowd at the limit would make it flicker. */
export const detailed = (d: number, line: number, light: boolean, rest: number): boolean => light ? rest <= 0 && d < line * .8 : d < line;
const REST = 1.2;

const VF = new THREE.Frustum(), PM = new THREE.Matrix4(), C = new THREE.Vector3();
export class Budget {
  t = 0; count = { tris: 0, calls: 0 }; /** Room to keep free for what is drawn besides the scene: the live picture of the surroundings. */ reserve = { tris: 0, calls: 0 }; private dim: THREE.Mesh[] = [];
  /** Set how much of everything is drawn in the frame about to be rendered. `trees` is the furthest full-detail tree, `litter` scales how far small plants and shells show. */
  plan(s: Scenery, dt: number, trees: number, litter: number) {
    s.scene.updateMatrixWorld(); const sh = s.sun.shadow; sh.updateMatrices(s.sun); const SF = sh.getFrustum(), e = s.cam.position; VF.setFromProjectionMatrix(PM.multiplyMatrices(s.cam.projectionMatrix, s.cam.matrixWorldInverse));
    let tris = 0, calls = 0; const moving: Item[] = [], zoom = Math.max(1, .8391 / Math.tan(s.cam.fov * Math.PI / 360)); // looking through a scope brings things nearer
    const close = (i: Item, fine: number) => detailed(i.d, fine * zoom, i.o.geometry === i.o.userData.lo, (i.o.userData.rest as number | undefined) ?? 0);
    const size = (o: THREE.Mesh, g = (o.userData.hi ?? o.geometry) as THREE.BufferGeometry) => { const n = Math.min(g.index ? g.index.count : g.attributes.position?.count ?? 0, g.drawRange.count) / 3; return n * ((o as THREE.InstancedMesh).isInstancedMesh ? (o as THREE.InstancedMesh).count : (g as THREE.InstancedBufferGeometry).isInstancedBufferGeometry ? (g as THREE.InstancedBufferGeometry).instanceCount : 1); };
    const item = (o: THREE.Mesh, sphere?: THREE.Sphere | null): Item => { const n = size(o), m = o.material as THREE.Material, two = m.transparent && m.side === THREE.DoubleSide && !m.forceSinglePass ? 2 : 1, all = !o.frustumCulled, r = sphere?.radius ?? 0; return { o, view: n && (all || VF.intersectsObject(o)) ? n * two : 0, vc: two, cast: n && o.castShadow && (all || SF.intersectsObject(o)) ? n : 0, d: Math.hypot((sphere ? sphere.center : C.setFromMatrixPosition(o.matrixWorld)).x - e.x, (sphere ? sphere.center : C).z - e.z), r, n, lite: o.userData.lo ? size(o, o.userData.lo as THREE.BufferGeometry) : n }; };
    const add = (i: Item) => { if (i.view) { tris += i.view; calls += i.vc; } if (i.cast) { tris += i.cast; calls++; } };
    const walk = (o: THREE.Object3D, still: boolean) => { if (!o.visible) return; const m = o as THREE.Mesh; if (m.isMesh) { const i = item(m); if (m.userData.lo || m.userData.dims || !still && i.cast && (m.geometry.boundingSphere?.radius ?? 9) < 2.2) { if (m.userData.rest > 0) m.userData.rest -= dt; if (i.view || i.cast) moving.push(i); } else add(i); } for (const k of o.children) walk(k, still); };
    const flex = new Set<THREE.Object3D>([...s.near, ...s.lods, ...s.grass]); for (const o of s.scene.children) if (o !== s.world) walk(o, false); for (const o of s.world.children) if (!flex.has(o)) walk(o, true);
    const ball = (o: THREE.Object3D) => item(o as THREE.Mesh, (o as THREE.InstancedMesh).boundingSphere), near = s.near.map(ball), lods = s.lods.map(ball);
    const showNear = (i: Item, k: number) => i.d < (i.o.userData.near as number) * litter * k + i.r * .6, showLod = (i: Item, k: number) => (i.d - i.r * .5 < trees * k) === (i.o.userData.lod === 1);
    const cost = (t: number) => { const R = reach(t); let a = tris, c = calls; const put = (i: Item) => { if (i.view) { a += i.view; c += i.vc; } if (i.cast) { a += i.cast; c++; } }; for (const i of near) if (showNear(i, R.litter)) put(i); for (const i of lods) if (showLod(i, R.trees)) put(i); for (const i of moving) { const n = close(i, R.fine) ? i.n : i.lite; if (i.view) { a += n * i.vc; c += i.vc; } if (i.cast && i.d < R.shadow) { a += n; c++; } } for (const g of s.grass) { a += (g.geometry.index!.count / 3) * bladesWithin(g, R.grass); c++; } return { a, c }; };
    this.t = choose(this.t, dt, (t, spare) => { const k = cost(t); return k.a + this.reserve.tris <= MAX_TRIS - spare && k.c + this.reserve.calls <= MAX_CALLS - (spare ? 4 : 0); });
    const R = reach(this.t), k = cost(this.t); this.count.tris = Math.round(k.a); this.count.calls = k.c;
    for (const i of near) i.o.visible = showNear(i, R.litter); for (const i of lods) i.o.visible = showLod(i, R.trees); for (const i of moving) { const u = i.o.userData; if (u.lo && u.lo !== u.hi) { const want = (close(i, R.fine) ? u.hi : u.lo) as THREE.BufferGeometry; if (want !== i.o.geometry) { i.o.geometry = want; u.rest = want === u.lo ? REST : 0; } } if (i.cast && i.d >= R.shadow) { i.o.castShadow = false; this.dim.push(i.o); } }
    for (const g of s.grass) { const u = g.userData as Turf, P = u.P; P.y = u.R * R.grass; P.w = u.inner * R.grass; (g.geometry as THREE.InstancedBufferGeometry).instanceCount = bladesWithin(g, R.grass); }
  }
  /** After drawing: shadows switched off for one frame only. */
  done() { for (const o of this.dim) o.castShadow = true; this.dim.length = 0; }
}
/** What a patch of grass needs to shrink: its uniforms, its full radius in metres, the radius the finer patch covers, and how far out each clump sits, in order. */
export interface Turf { P: THREE.Vector4; R: number; inner: number; cell: number; out: Float32Array }
export function bladesWithin(g: THREE.Mesh, k: number): number { const u = g.userData as Turf, want = u.R * k / u.cell + .7; let a = 0, b = u.out.length; while (a < b) { const m = (a + b) >> 1; if (u.out[m]! < want) a = m + 1; else b = m; } return a; }
