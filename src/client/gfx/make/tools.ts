// The workshop: what every weapon and rod is built with, and how a finished one is described.
// The hardware is built the way it would be machined: plates cut from outlines, parts turned on a lathe, every edge cut back. Anything that moves carries a part number, and the graphics chip moves it, so a whole gun is still one drawing call.
// Every item points along -z with the right-hand grip at the origin; in the helpers `f` is metres forwards, `y` up, `x` to the right.
import type * as THREE from 'three';
import { exact, Geo, plain, rounded, strip, type Paint, type RGB } from '../geo.ts';
import { ETCH, FIN, mark, type Mark } from '../steel.ts';
export type P3 = [number, number, number];
/** Which number each moving part goes by. Two things that are never on the same model may share one. */
export const PARTS = { body: 0, trigger: 1, hammer: 2, slide: 3, mag: 4, cover: 5, cock: 5, shell: 4, pin: 2, lever: 5, round: 6, barrel: 7, pump: 8, cylinder: 9, drumA: 10, drumB: 11, handle: 1, spool: 2, bail: 3, line: 4, latch: 8 } as const;
export type Part = keyof typeof PARTS;
/** `pivot`: the point each part turns about. `sight`: how high the sights are. `port`: where spent brass comes out. `soot`: where powder blackens it (x, y, z, how far). `oil`: where thumbs have been, or a palm (x, y, z, how wide). `mag`: the stack inside a see-through magazine (y, z, half its height, spacing). `finger`: where the forefinger lies along the frame, and where it rests on the trigger. */
export interface Gear { g: Geo; hi: THREE.BufferGeometry; lo: THREE.BufferGeometry; pivot: Partial<Record<Part, P3>>; muzzle: P3; left: P3 | null; len: number; sight: number; port: P3 | null; soot: [number, number, number, number][]; oil: [number, number, number, number][]; mag: [number, number, number, number] | null; finger: { frame: P3; on: P3 } | null; press: Catch | null }
/** What lets a magazine or a barrel go: which finger works it (0 the forefinger, 4 the thumb; of the right hand, or of the left one that takes the magazine), where it is touched, and how far it goes: metres, or radians down round its pivot. */
export interface Catch { limb: 0 | 4; left?: boolean; at: P3; push?: P3; turn?: number }
export type Model = Omit<Gear, 'hi' | 'lo'>;
export const RX = -Math.PI / 2, RY = Math.PI / 2;
export const BLUE = exact('#75787b'), STEEL = exact('#b9bcc0'), CHROME = exact('#d4d7da'), BLACK = exact('#323439'), BRASS = exact('#cf9c45'), WALNUT = exact('#8a4f27'), DARK = exact('#050505'), /* grey with a breath of straw in it, from the heat */ TITAN = exact('#a8a29a'), IVORY = exact('#e8e0cc');
export const kit = () => { const g = new Geo(0); g.fixed = true; return g; };
export const model = (g: Geo, o: Partial<Model>): Model => ({ g, pivot: {}, muzzle: [0, 0, 0], left: null, len: .3, sight: 0, port: null, soot: [], oil: [], mag: null, finger: null, press: null, ...o });
export type Out = ([number, number] | [number, number, number])[];
/** A shape seen from the side: first number forwards, second up, third how round the corner is. `w` is its width from left to right, `x` how far off the middle. */
export const side = (g: Geo, o: Out, w: number, c: Paint, b = .0016, x = 0, holes: [number, number][][] = []) => g.plate(rounded(o), w, c, { x, ry: RY }, b, holes);
/** Turned, lying along the barrel, starting `f` metres forward. */
export const bar = (g: Geo, p: [number, number][], n: number, c: Paint, f: number, y: number, x = 0, b = .0009) => g.turn(p, n, c, { x, y, z: -f, rx: RX }, b);
/** Turned, lying across the gun, middle at `x`. */
export const pin = (g: Geo, r: number, w: number, c: Paint, f: number, y: number, x = 0, n = 14) => g.turn([[0, -w / 2], [r, -w / 2], [r, w / 2], [0, w / 2]], n, c, { x, y, z: -f, rz: RX }, Math.min(.0008, r * .3));
export const block = (g: Geo, w: number, h: number, d: number, c: Paint, x: number, y: number, f: number, b?: number, rx = 0) => g.box(w, h, d, c, { x, y, z: -f, rx }, b);
export const part = (g: Geo, k: Part, f: () => void) => { g.sway = () => PARTS[k]; f(); g.sway = null; };
/** A round face looking along +z of its own frame. Its texture numbers run from -1 to 1 across it, so that the graphics chip can work out what lies behind it: a barrel, or the socket of a screw. */
export const disc = (g: Geo, r: number, n: number, c: Paint, t: Parameters<Geo['add']>[2]) => { const p: number[] = [], q: number[] = [], u: number[] = []; for (let i = 0; i < n; i++) { const a = i / n * 6.28319, b = (i + 1) / n * 6.28319; p.push(0, 0, 0, Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(b) * r, Math.sin(b) * r, 0); q.push(0, 0, 1, 0, 0, 1, 0, 0, 1); u.push(0, 0, Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)); } g.add({ p, n: q, u }, c, t); };
/** The open end of a barrel, `f` metres forward, with its rifling. */
export const muzzle = (g: Geo, r: number, f: number, y: number) => { g.tex(FIN.rifle); disc(g, r, plain() ? 10 : 20, STEEL, { y, z: -f, ry: Math.PI }); };
/** And the other end, on one that opens: you look right through it. */
export const breech = (g: Geo, r: number, f: number, y: number) => { g.tex(FIN.rifle); disc(g, r, plain() ? 10 : 20, STEEL, { y, z: -f }); };
/** A socket screw on the right (`s` = 1) or the left side. */
export const screw = (g: Geo, r: number, x: number, y: number, f: number, s: number, c: Paint = STEEL) => { if (plain()) return; g.tex(FIN.lathed); pin(g, r, .0024, c, f, y, x, 12); g.tex(FIN.hex); disc(g, r * .97, 12, c, { x: x + s * .00126, y, z: -f, rx: f * 9, ry: s * RY }); };
export const both = (f: (s: 1 | -1) => void) => { f(1); f(-1); };
export const label = (g: Geo, m: Mark, w: number, c: Paint, s: number, x: number, y: number, f: number) => { if (!plain()) mark(g, m, w, c, { x: x + s * .0002, y, z: -f, ry: s * RY }); };
/** The part your palm goes round, raked back. */
export const handle = (g: Geo, c: Paint, w = .0178, long = .112, k = 1) => { const c0 = (c as () => RGB)(); g.loft([[-.012, .9, .0235, -.002], [.01, .97, .0225, .003], [.032, 1.05, .0225, .009], [.056, 1.06, .0232, .0145], [.08, 1.03, .0236, .0205], [long, 1.02, .0252, .0275]].map(([z, a, h, y]) => ({ z: z!, w: w * a!, h: h! * k, y: y!, p: 2.7 })), 20, () => c0, { rx: RY }); };
export const blade = (g: Geo, c: Paint, f: number, y: number) => side(g, strip([[f + .001, y + .006], [f - .002, y - .004], [f - .001, y - .013], [f + .004, y - .021], [f + .009, y - .025]], .0052) as Out, .0084, c, .0012);
export const guard = (g: Geo, c: Paint, f0: number, f1: number, y: number, deep: number, w = .013) => side(g, strip([[f1, y], [f1 - .001, y - deep * .45], [f1 - .012, y - deep * .85], [f1 - .03, y - deep], [f0 + .026, y - deep * .96], [f0 + .008, y - deep * .72], [f0, y - deep * .2]], .0042) as Out, w, c, .001);
export type P4 = [number, number, number, number];
/** Extra points along a stick so that it can bend in a curve instead of at a corner. */
export const fine = (p: P4[], n: number): P4[] => p.slice(0, -1).flatMap((a, i) => Array.from({ length: n }, (_, k) => a.map((v, j) => v + (p[i + 1]![j]! - v) * k / n) as P4)).concat([p[p.length - 1]!]);
/** Printing that follows a round surface. `along`: the words run along the axis (z), otherwise round it (axis y). */
export function wrapped(g: Geo, m: Mark, r: number, w: number, c: Paint, at: P3, along: boolean) { if (plain()) return; const [x, y, a, b] = ETCH[m], h = w * b / a, n = 8, p: number[] = [], q: number[] = [], u: number[] = []; const put = (s: number, t: number) => { if (along) { const an = (t - .5) * h / r; p.push(Math.sin(an) * r, Math.cos(an) * r, (s - .5) * -w); q.push(Math.sin(an), Math.cos(an), 0); } else { const an = (s - .5) * w / r; p.push(Math.sin(an) * r, (t - .5) * h, Math.cos(an) * r); q.push(Math.sin(an), 0, Math.cos(an)); } u.push((x + a * s) / 1024, 1 - (y + b * (1 - t)) / 512); }; for (let i = 0; i < n; i++) { const [s0, s1, t0, t1] = along ? [0, 1, i / n, (i + 1) / n] : [i / n, (i + 1) / n, 0, 1]; const quad = [[s0, t0], [s1, t0], [s1, t1], [s0, t0], [s1, t1], [s0, t1]]; for (const [s, t] of along ? [quad[0]!, quad[2]!, quad[1]!, quad[3]!, quad[5]!, quad[4]!] : quad) put(s!, t!); } g.tex(FIN.etch).add({ p, n: q, u }, c, { x: at[0], y: at[1], z: at[2] }); }
