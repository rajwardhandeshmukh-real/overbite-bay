// Draws the app icon from shapes (no image files) and writes build/icon.icns and build/icon.ico.
import fs from 'node:fs'; import zlib from 'node:zlib'; import { execFileSync } from 'node:child_process';
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const C = Object.fromEntries(Object.entries({ top: '#6d5aa8', mid: '#e79a86', low: '#ffd3a1', cloud: '#fff1de', cloud2: '#f4c3b8', rock: '#2f8f8c', rock2: '#1f6b70', cream: '#fff3d9', red: '#e2412f', red2: '#b52c22', lamp: '#ffc94d', dark: '#33254f', steel: '#dfe6ee' }).map(([k, v]) => [k, hex(v)]));
const rrect = (x, y, cx, cy, w, h, r) => { const dx = Math.abs(x - cx) - w + r, dy = Math.abs(y - cy) - h + r; return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r; };
const poly = pts => (x, y) => { let d = Infinity, s = 1; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [ax, ay] = pts[i], [bx, by] = pts[j]; const ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay; const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)); d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t)); const c1 = y >= ay, c2 = y < by, c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s; } return s * d; };
const rock = poly([[.16, .66], [.84, .66], [.74, .8], [.62, .86], [.5, .95], [.38, .86], [.24, .8]]), rockShade = poly([[.5, .66], [.84, .66], [.74, .8], [.62, .86], [.5, .95]]);
const roof = poly([[.2, .47], [.28, .35], [.72, .35], [.8, .47]]);
function shade(x, y, px) { // 0..1 canvas; returns [r,g,b,a]
  let c = y < .55 ? mix(C.top, C.mid, y / .55) : mix(C.mid, C.low, (y - .55) / .45);
  const put = (d, col) => { c = mix(c, col, clamp(.5 - d / px)); };
  for (const [cx, cy, r] of [[.1, .82, .13], [.28, .9, .12], [.92, .8, .14], [.72, .92, .12]]) put(Math.hypot(x - cx, y - cy) - r, C.cloud2);
  put(rock(x, y), C.rock); put(rockShade(x, y), C.rock2);
  put(rrect(x, y, .5, .565, .26, .105, .02), C.cream);
  for (const wx of [.33, .5]) put(rrect(x, y, wx, .555, .062, .045, .014), C.lamp);
  put(rrect(x, y, .665, .59, .05, .08, .014), C.red2);
  put(rrect(x, y, .5, .655, .27, .02, .01), C.red);
  put(roof(x, y), C.red); for (const sx of [.36, .5, .64]) put(Math.max(roof(x, y), Math.abs(x - sx) - .035), C.cream);
  // the skyhook: a fat steel fishing hook holding the diner up
  put(rrect(x, y, .5, .09, .02, .09, .005), C.dark);
  const hk = Math.hypot(x - .5, y - .235); const ring = Math.abs(hk - .075) - .026; const gap = x < .5 && y < .235 ? 1 : 0;
  put(gap ? 1 : ring, C.dark); put(gap ? 1 : ring + .009, C.steel); put(rrect(x, y, .5, .15, .034, .024, .01), C.steel);
  put(poly([[.395, .245], [.455, .245], [.425, .175]])(x, y), C.steel);
  for (const [cx, cy, r] of [[.0, .98, .16], [.2, 1.02, .12], [.42, 1.05, .12], [.62, 1.04, .12], [.82, 1.02, .13], [1, .98, .14]]) put(Math.hypot(x - cx, y - cy) - r, C.cloud);
  const a = clamp(.5 - rrect(x, y, .5, .5, .5, .5, .225) / px);
  return [...c, a * 255];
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
