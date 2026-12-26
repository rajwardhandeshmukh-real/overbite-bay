// Everything engraved or printed on the hardware, all on one sheet of 1024 by 512 pixels that the graphics chip reads.
// Every item has a strip of its own, so that nobody needs to look at the others: `at` is x, y, width, height in pixels, and has to stay inside that strip.
// Names of real makers never appear here: everything comes from Overbite Bay Arms.
export type Rect = readonly [x: number, y: number, w: number, h: number];
export interface Engraving { at: Rect; say?: string; font?: string; /** Extra space between the letters. */ gap?: string; /** Something other than words, in white. */ draw?: (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void }
const SERIAL = '700 31px "Courier New"';
const stripes: Engraving['draw'] = (c, x, y, w, h) => { for (let i = -2; i < 12; i++) { c.beginPath(); c.moveTo(x + i * 44, y + h); c.lineTo(x + i * 44 + 22, y + h); c.lineTo(x + i * 44 + 22 + h, y); c.lineTo(x + i * 44 + h, y); c.fill(); } };
/** The fish on the side of the shotgun, leaping out of an oval, with the jaw that gave the bay its name. */
const crest: Engraving['draw'] = (c, x, y, w, h) => {
  const X = (u: number) => x + w * u, Y = (v: number) => y + h * v; c.lineCap = c.lineJoin = 'round'; c.lineWidth = 2.4; c.beginPath(); c.ellipse(X(.5), Y(.5), w * .485, h * .46, 0, 0, 7); c.stroke(); c.lineWidth = 1.1; c.beginPath(); c.ellipse(X(.5), Y(.5), w * .455, h * .4, 0, 0, 7); c.stroke();
  c.beginPath(); c.moveTo(X(.17), Y(.49)); c.bezierCurveTo(X(.27), Y(.2), X(.5), Y(.18), X(.68), Y(.44)); c.lineTo(X(.84), Y(.25)); c.lineTo(X(.8), Y(.5)); c.lineTo(X(.86), Y(.74)); c.lineTo(X(.68), Y(.56)); c.bezierCurveTo(X(.52), Y(.76), X(.34), Y(.76), X(.245), Y(.63)); c.lineTo(X(.27), Y(.56)); c.lineTo(X(.18), Y(.56)); c.closePath(); c.fill(); /* fin on the back */ c.beginPath(); c.moveTo(X(.4), Y(.27)); c.lineTo(X(.55), Y(.13)); c.lineTo(X(.58), Y(.35)); c.fill();
  c.fillStyle = c.strokeStyle = '#000'; c.beginPath(); c.arc(X(.27), Y(.44), 2.6, 0, 7); c.fill(); c.lineWidth = 1.7; c.beginPath(); c.moveTo(X(.36), Y(.32)); c.quadraticCurveTo(X(.4), Y(.5), X(.35), Y(.68)); c.stroke(); for (const [u, v] of [[.45, .42], [.52, .5], [.45, .58], [.59, .46]] as const) { c.beginPath(); c.arc(X(u), Y(v), 3.4, -1.2, 1.2); c.stroke(); } c.fillStyle = c.strokeStyle = '#fff';
};
const all = <T extends Record<string, Engraving>>(o: T) => o;
export const MARKS = all({
  // submachine gun: y 0 to 100
  staple: { at: [0, 0, 640, 52], say: 'OVERBITE BAY ARMS   MOD. 9  "STAPLER"', font: '900 35px Arial', gap: '2px' },
  serial: { at: [0, 56, 420, 40], say: 'SER. No. 0041-877-B', font: SERIAL },
  cal: { at: [430, 56, 260, 40], say: 'CAL. 9 mm', font: '900 30px Arial', gap: '2px' },
  safe: { at: [700, 0, 50, 56], say: 'S', font: '900 50px Arial' },
  one: { at: [756, 0, 40, 56], say: '1', font: '900 50px Arial' },
  many: { at: [802, 0, 72, 56], say: '30', font: '900 50px Arial' },

  // flare pistol: y 104 to 156
  flare: { at: [0, 106, 560, 48], say: 'SIGNAL PISTOL  26.5 mm  MK II', font: '700 38px Georgia', gap: '1px' },
  serialFlare: { at: [570, 110, 260, 40], say: 'No. 26-1174', font: SERIAL },

  // pump shotgun: y 160 to 236
  shred: { at: [0, 162, 480, 72], say: 'MOD. 12 "SHREDDER"', font: '900 44px Arial', gap: '2px' },
  crest: { at: [486, 162, 150, 72], draw: crest },
  arrow: { at: [642, 162, 160, 34], say: '12 GA. 2¾ IN.', font: '900 28px Arial' },
  maker: { at: [808, 162, 214, 34], say: 'OVERBITE BAY ARMS', font: '700 24px Georgia' },
  serialShred: { at: [642, 198, 380, 38], say: 'S/N 5000-03318-K', font: SERIAL },

  // hunting rifle: y 240 to 300
  harpoon: { at: [0, 242, 400, 56], say: 'The Last Word', font: 'italic 700 47px "Snell Roundhand", "Segoe Script", "Brush Script MT", Georgia' },
  maker: { at: [410, 244, 610, 26], say: '.300 MAGNUM     OVERBITE BAY ARMS', font: '700 22px Georgia', gap: '2px' },
  serialHarpoon: { at: [410, 274, 330, 25], say: 'SER. No. LW-000060', font: '700 23px "Courier New"' },
  three: { at: [750, 273, 270, 26], say: 'THREE SHOULD DO', font: '700 21px Georgia', gap: '3px' },

  // machete: y 304 to 372, x 0 to 630
  initials: { at: [0, 304, 300, 68], say: 'O.B.  18 IN.', font: '700 48px Georgia', gap: '2px' },
  issue: { at: [306, 318, 322, 40], say: 'RETURN TO HEAD OFFICE', font: '700 26px Arial', gap: '2px' },

  // grenade: y 376 to 452
  label: { at: [0, 376, 640, 74], say: 'PULL PIN. THROW. LEAVE.', font: '900 48px Arial', gap: '2px' },

  // rods: y 456 to 512, and the reel at x 640, y 304
  reel: { at: [640, 306, 380, 60], say: 'QUIET QUITTER 3000', font: 'italic 900 34px Arial' },
  rod: { at: [0, 458, 900, 52], say: 'OVERBITE BAY TACKLE   7\' 2"   MEDIUM HEAVY   12-20 lb', font: 'italic 700 34px Georgia', gap: '1px' },
});
export type Mark = keyof typeof MARKS;
export const ETCH = Object.fromEntries(Object.entries(MARKS).map(([k, m]) => [k, m.at])) as unknown as Record<Mark, Rect>;
/** Draws all of it, white on black. */
export function engrave(c: CanvasRenderingContext2D): void {
  c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 512); c.fillStyle = c.strokeStyle = '#fff'; c.textBaseline = 'middle';
  for (const m of Object.values(MARKS) as Engraving[]) { const [x, y, w, h] = m.at; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); if (m.draw) m.draw(c, x, y, w, h); if (m.say) { c.font = m.font!; (c as unknown as { letterSpacing: string }).letterSpacing = m.gap ?? '0px'; const k = Math.min(1, (w - 12) / Math.max(1, c.measureText(m.say).width || 1)); c.translate(x + 6, y + h / 2); c.scale(k, 1); c.fillText(m.say, 0, 2); } c.restore(); }
}
