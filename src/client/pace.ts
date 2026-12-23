// Holds the picture at 60 frames a second on average, whatever the screen's own speed is.
export class Pace {
  private next = 0;
  /** True when it is time to draw. Counts from when a frame was due, not from the last one drawn, so 75 or 144 Hz screens do not fall to a half or a third. */
  due(now: number): boolean { if (now < this.next - 1.6) return false; this.next = Math.max(this.next + 1000 / 60, now - 4); return true; }
}
/** Are these frame times too slow for 60 fps? A 50 Hz screen never shows a frame in under 20 ms, and that is not the computer's fault. */
export function tooSlow(ft: number[]): boolean { const l = [...ft].sort((a, b) => a - b), usual = l[Math.floor(l.length * .1)]!; return ft.reduce((a, t) => a + t, 0) / ft.length > Math.max(19.5, Math.min(21.5, usual * 1.07)); }
