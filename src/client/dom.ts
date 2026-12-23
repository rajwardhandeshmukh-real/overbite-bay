// Tiny page builder. It only ever sets text, never HTML, so nothing another player types can become part of the page.
export type Kid = Node | string | number | null | undefined | false | Kid[];
export type Props = Record<string, unknown>;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', props: Props | null = null, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); if (cls) e.className = cls; if (props) for (const [k, v] of Object.entries(props)) { if (v === undefined || v === false) continue; if (k.startsWith('on')) (e as unknown as Record<string, unknown>)[k] = v; else if (k in e && k !== 'list') (e as unknown as Record<string, unknown>)[k] = v; else e.setAttribute(k, String(v)); }
  const add = (k: Kid) => { if (k === null || k === undefined || k === false) return; if (Array.isArray(k)) k.forEach(add); else e.append(k instanceof Node ? k : String(k)); }; add(kids); return e;
}
export function svg(tag: string, props: Record<string, string | number>, ...kids: SVGElement[]): SVGElement { const e = document.createElementNS('http://www.w3.org/2000/svg', tag) as SVGElement; for (const [k, v] of Object.entries(props)) e.setAttribute(k, String(v)); e.append(...kids); return e; }
export const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
export const key = (k: string) => h('kbd', '', null, k);
/** One tooth, root up, about 40 wide and 52 tall. */
export const TOOTH = 'M3 4C12 0 28 0 37 4C40 14 39 26 36 36C34 45 28 51 20 51C12 51 6 45 4 36C1 26 0 14 3 4Z';
/** The name of the game as an open mouth: eight letters on eight upper teeth that overhang the lower three. */
export function logo(): SVGElement {
  const g = svg('svg', { viewBox: '0 0 760 372', class: 'logo', role: 'img', 'aria-label': 'Overbite Bay' }), ink = '#17245a', P = 88, x0 = 28, T = (x: number, y: number, k: number, up: boolean, gold: boolean, r: number) => svg('g', { transform: `translate(${x} ${y}) rotate(${r}) scale(${k} ${up ? -k : k}) translate(-20 0)` }, svg('path', { d: TOOTH, fill: gold ? '#ffc62e' : '#ffffff', stroke: ink, 'stroke-width': 5, 'stroke-linejoin': 'round' }), svg('path', { d: 'M29 10C32 20 31 30 27 39', fill: 'none', stroke: gold ? '#d98a12' : '#cfe3f2', 'stroke-width': 4.5, 'stroke-linecap': 'round' }));
  const bow = (i: number, n: number, d: number) => { const u = (i + .5) / n * 2 - 1; return (1 - u * u) * -d; };
  const low = svg('g', { class: 'low' }); for (let i = 0; i < 4; i++) low.append(T(264 + i * 77, 283 - bow(i, 4, 10) * -.6, 1.75, true, false, (i - 1.5) * -3)); low.append(svg('path', { d: 'M196 262C260 246 500 246 564 262C586 268 590 340 560 350C500 366 260 366 200 350C170 340 174 268 196 262Z', fill: '#ff7f96', stroke: ink, 'stroke-width': 10, 'stroke-linejoin': 'round' }), svg('path', { d: 'M208 338C270 352 490 352 552 338', fill: 'none', stroke: '#e2577a', 'stroke-width': 9, 'stroke-linecap': 'round' }));
  const up = svg('g', { class: 'up' }); for (let i = 0; i < 8; i++) up.append(T(x0 + P * (i + .5), 118 + bow(i, 8, 14) * -.4, 2.02, false, i === 5, (i - 3.5) * 1.1)); up.append(svg('path', { d: 'M34 34C200 4 560 4 726 34C752 42 754 122 730 138C560 118 200 118 30 138C6 122 8 42 34 34Z', fill: '#ff7f96', stroke: ink, 'stroke-width': 10, 'stroke-linejoin': 'round' }), svg('path', { d: 'M44 48C200 20 560 20 716 48', fill: 'none', stroke: '#ffb3c1', 'stroke-width': 9, 'stroke-linecap': 'round' }));
  const L = (c: string, x: number, y: number, s: number, r: number) => { const t = svg('text', { x: 0, y: 0, 'text-anchor': 'middle', 'font-family': 'Overbite', 'font-size': s, fill: '#fff', stroke: ink, 'stroke-width': 13, 'stroke-linejoin': 'round', 'paint-order': 'stroke fill', transform: `translate(${x} ${y}) rotate(${r})` }); t.textContent = c; return t; };
  [...'OVERBITE'].forEach((c, i) => up.append(L(c, x0 + P * (i + .5), 112 + bow(i, 8, 14), 104, (i - 3.5) * 1.6))); [...'BAY'].forEach((c, i) => low.append(L(c, 282 + i * 98, 338 + bow(i, 3, 4), 104, (i - 1) * -3))); g.append(low, up); return g;
}
