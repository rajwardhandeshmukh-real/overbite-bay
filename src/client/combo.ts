// What a kill earned, for the badges beside the crosshair. A blast can finish five fish in one moment: the best one is shown.
import { beat, sorted, worth } from '../shared/tricks.ts';
export interface Kill { l: number[]; total: number; price: number }
/** How long the finished stack stays, in seconds. */
export const HOLD = 2.3;
export class Combo {
  private best: Kill | null = null; private left = 0; private to: { show(k: Kill): void; hide(): void };
  constructor(to: { show(k: Kill): void; hide(): void }) { this.to = to; }
  offer(l: readonly number[], price: number) { const total = worth(l); if (!this.best || total > this.best.total) this.best = { l: sorted(l), total, price }; }
  /** Once a frame. Returns the kill to announce, if there is a new one. */
  update(dt: number): Kill | null { const k = this.best; if (k) { this.best = null; this.left = HOLD + beat(k.l.length) * k.l.length; this.to.show(k); return k; } if (this.left > 0 && (this.left -= dt) <= 0) this.to.hide(); return null; }
  clear() { this.best = null; if (this.left > 0) this.to.hide(); this.left = 0; }
}
