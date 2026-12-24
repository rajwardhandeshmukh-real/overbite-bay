// Draws the app icon from shapes (no image files) and writes build/icon.icns and build/icon.ico.
import fs from 'node:fs'; import zlib from 'node:zlib'; import { execFileSync } from 'node:child_process';
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const C = Object.fromEntries(Object.entries({ sky: '#2c363b', sky2: '#6f7b7a', sea: '#2f4a4a', sea2: '#1d3236', foam: '#b9c0b4', ink: '#0e1112', throat: '#170e10', tongue: '#6e3634', gum: '#8a4f4b', gum2: '#6b3937', tooth: '#d8d1b5', tooth2: '#a89f7d', gold: '#c4983e', gold2: '#8a6722', steel: '#c5cac6', steel2: '#767f7e' }).map(([k, v]) => [k, hex(v)]));
const rrect = (x, y, cx, cy, w, h, r) => { const dx = Math.abs(x - cx) - w + r, dy = Math.abs(y - cy) - h + r; return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r; };
const poly = pts => (x, y) => { let d = Infinity, s = 1; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [ax, ay] = pts[i], [bx, by] = pts[j]; const ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay; const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)); d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2); const c1 = y >= ay, c2 = y < by, c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s; } return s * Math.sqrt(d); };
const barb = poly([[.282, .6], [.362, .628], [.3, .505]]);
function shade(x, y, px) { // 0..1 canvas; returns [r,g,b,a]
  let c = mix(C.sky, C.sky2, clamp(y / .7)); const put = (d, col) => { c = mix(c, col, clamp(.5 - d / px)); };
  const wave = .77 + Math.sin(x * 12.6) * .022; put(wave - .02 - y, C.foam); put(wave - y, C.sea); put(wave + .1 + Math.sin(x * 12.6 + 2) * .015 - y, C.sea2);
  // the grin
  const lip = rrect(x, y, .5, .535, .43, .365, .27); put(lip, C.ink); put(lip + .026, C.gum); put(Math.max(lip + .026, .72 - y + Math.abs(x - .5) * .1), C.gum2);
  const mouth = rrect(x, y, .5, .545, .345, .265, .19); put(mouth - .012, C.ink); put(mouth + .008, C.throat); put(Math.max(mouth + .014, Math.hypot((x - .5) * .8, y - .8) - .15), C.tongue);
  const tooth = (tx, ty, w, h, up, gold) => { const d = rrect(x, y, tx, ty, w, h, w * .62); put(Math.max(d - .014, lip + .03), C.ink); put(Math.max(d, lip + .03), gold ? C.gold : C.tooth); put(Math.max(d, lip + .03, (up ? ty + h * .45 - y : y - ty + h * .3)), gold ? C.gold2 : C.tooth2); };
  for (const [k, tx] of [.232, .366, .5, .634, .768].entries()) if (k !== 1) tooth(tx, .345 - Math.abs(k - 2) ** 2 * -.012, .06, .1, true, k === 3); for (const [k, tx] of [.232, .366, .5, .634, .768].entries()) tooth(tx, .765 - Math.abs(k - 2) ** 2 * .014, .06, .075, false, false);
  // the hook it has bitten
  const hx = .405, r = Math.hypot(x - hx, y - .56), ring = Math.max(Math.abs(r - .083) - .026, .56 - y), shank = rrect(x, y, hx + .083, .42, .026, .145, .02), tip = rrect(x, y, hx - .083, .55, .026, .03, .01), eye = Math.abs(Math.hypot(x - hx - .083, y - .245) - .036) - .017, line = Math.max(Math.abs(x - hx - .083 - (.24 - y) * .12) - .008, y - .225), hook = Math.min(ring, shank, tip, barb(x, y), eye);
  put(line - .008, C.ink); put(line, C.foam); put(hook - .016, C.ink); put(hook, C.steel); put(Math.max(hook, r < .12 && y > .56 ? .083 - r : hx + .09 - x), C.steel2);
  const a = clamp(.5 - rrect(x, y, .5, .5, .5, .5, .225) / px); return [...c, a * 255];
}
function render(size, inset) {
  const buf = Buffer.alloc(size * size * 4), S = size >= 512 ? 2 : 3;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let v = 0; v < S; v++) for (let u = 0; u < S; u++) {
      const x = ((i + (u + .5) / S) / size - inset) / (1 - 2 * inset), y = ((j + (v + .5) / S) / size - inset) / (1 - 2 * inset);
      if (x < -.02 || y < -.02 || x > 1.02 || y > 1.02) continue;
      const p = shade(x, y, .7 / size); r += p[0] * p[3]; g += p[1] * p[3]; b += p[2] * p[3]; a += p[3];
    }
    const o = (j * size + i) * 4; if (a) { buf[o] = r / a; buf[o + 1] = g / a; buf[o + 2] = b / a; } buf[o + 3] = a / (S * S);
  }
  return buf;
}
const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = ~0; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
const chunk = (t, d) => { const o = Buffer.alloc(12 + d.length); o.writeUInt32BE(d.length); o.write(t, 4, 'latin1'); d.copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + d.length)), 8 + d.length); return o; };
const done = new Map();
function png(size, inset) {
  const key = `${size}/${inset}`; if (!done.has(key)) done.set(key, encode(size, inset)); return done.get(key);
}
function encode(size, inset) {
  const px = render(size, inset), raw = Buffer.alloc((size * 4 + 1) * size);
  for (let j = 0; j < size; j++) px.copy(raw, j * (size * 4 + 1) + 1, j * size * 4, (j + 1) * size * 4);
  const h = Buffer.alloc(13); h.writeUInt32BE(size); h.writeUInt32BE(size, 4); h[8] = 8; h[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const set = 'build/icon.iconset'; fs.mkdirSync(set, { recursive: true });
for (const s of [16, 32, 128, 256, 512]) { fs.writeFileSync(`${set}/icon_${s}x${s}.png`, png(s, .09)); fs.writeFileSync(`${set}/icon_${s}x${s}@2x.png`, png(s * 2, .09)); }
execFileSync('iconutil', ['-c', 'icns', set, '-o', 'build/icon.icns']); fs.copyFileSync(`${set}/icon_512x512.png`, 'build/icon.png'); fs.rmSync(set, { recursive: true });
const sizes = [16, 24, 32, 48, 64, 128, 256], imgs = sizes.map(s => png(s, .02)); const head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4); let off = head.length;
sizes.forEach((s, i) => { const o = 6 + i * 16; head[o] = s & 255; head[o + 1] = s & 255; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(imgs[i].length, o + 8); head.writeUInt32LE(off, o + 12); off += imgs[i].length; });
fs.writeFileSync('build/icon.ico', Buffer.concat([head, ...imgs])); console.log('icons written');
