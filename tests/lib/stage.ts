// The real scene and world view with a pretend graphics card.
import { el, THREE } from './drawn.ts';
const { Stage } = await import('../../src/client/gfx/stage.ts'), { Budget } = await import('../../src/client/gfx/budget.ts'), { makeSky } = await import('../../src/client/gfx/sky.ts'); export const { WorldView } = await import('../../src/client/gfx/view.ts');
export function fakeStage(): any {
  const s: any = Object.create(Stage.prototype); Object.assign(s, { scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(78, 1.6, .06, 1400), sun: new THREE.DirectionalLight('#fff', 3), hemi: new THREE.HemisphereLight('#fff', '#888', .4), sea: null, level: null, key: '', live: null, world: new THREE.Group(), near: [], lods: [], budget: new Budget(), grass: [], env: null, quality: 2, scale: 1, glows: [], frame: 0, time: 0, ripI: 0, under: 0, info: { calls: 0, tris: 0 }, tick: 0, w: 0, h: 0, flash: 0, pushI: 0, dirty: true, mood: null });
  s.sky = makeSky(); s.pm = { fromScene: () => ({ texture: null, dispose() {} }) }; s.r = { shadowMap: {}, info: { reset() {}, render: { calls: 0, triangles: 0 } }, setPixelRatio() {}, setSize() {} }; s.post = { mood() {}, size() {}, out: { uniforms: { under: { value: 0 } } }, render: () => ({ calls: 0, tris: 0 }) }; s.sun.castShadow = true; s.scene.fog = new THREE.Fog('#fff', 40, 300); s.scene.add(s.sky, s.sun, s.sun.target, s.hemi, s.world, s.cam); return s;
}
export const view = (L: any): any => { const st = fakeStage(), v: any = new WorldView(st, el() as any, el() as any); st.setQuality(2, 1); st.setLevel(L); v.level(L); return v; };
