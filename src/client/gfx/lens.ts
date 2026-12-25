// Water on the glass you look through: it laps at it while you swim, and runs off it when your head comes up or you climb out.
const RUN = 1.7;
export class Lens {
  /** 1 while you swim. */ wet = 0; /** 1 the moment you come out, 0 when the last of it has run off. */ sheet = 0; /** How far water pulls the colours apart, as a share of the way to the edge. */ split = 0; private was = false; private low = false;
  update(dt: number, wet: boolean, under: boolean): this {
    const to = (v: number, a: number, k: number) => Math.abs(v - a) < .004 * k ? a : v + (a - v) * (1 - Math.exp(-dt * 6)); this.sheet = under ? 0 : Math.max(0, this.sheet - dt / RUN); if (this.low && !under) this.sheet = 1; else if (this.was && !wet) this.sheet = Math.max(this.sheet, .8);
    this.was = wet; this.low = under; this.wet = to(this.wet, wet ? 1 : 0, 1); this.split = to(this.split, under ? .009 : wet ? .0035 : 0, .01); return this;
  }
  clear() { this.wet = this.sheet = this.split = 0; this.was = this.low = false; }
}
