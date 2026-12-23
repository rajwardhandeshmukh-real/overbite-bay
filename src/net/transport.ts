// The only things the game knows about networking. PeerJS and the in-memory test
// version both implement these.
export interface Link {
  readonly id: string;
  send(data: Uint8Array, reliable: boolean): void;
  onData: (data: Uint8Array) => void;
  onClose: () => void;
  close(): void;
  /** False when unreliable data is backing up and a snapshot should be skipped. */
  ready(): boolean;
}
export interface HostTransport { onLink: (l: Link) => void; close(): void }

/** Two joined ends in the same process, with optional delay, loss and reordering. */
export interface Conditions { delay: number; jitter: number; loss: number }
export function memoryPair(cond?: Conditions, rand: () => number = Math.random, later: (fn: () => void, ms: number) => void = (f, ms) => { setTimeout(f, ms); }): [Link, Link] {
  let open = true; const nextReliable = [0, 0];
  const mk = (i: 0 | 1): Link => ({
    id: 'mem' + i, onData: () => {}, onClose: () => {}, ready: () => true,
    send(data, reliable) {
      if (!open) return; const other = ends[1 - i]!;
      if (!cond) { const d = data; queueMicrotask(() => { if (open) other.onData(d); }); return; }
      if (!reliable && rand() < cond.loss) return;
      let ms = cond.delay + rand() * cond.jitter;
      if (reliable) { nextReliable[i] = Math.max(nextReliable[i]! , ms); ms = nextReliable[i]!; }
      later(() => { if (open) other.onData(data); }, ms);
    },
    close() { if (!open) return; open = false; const [a, b] = ends; queueMicrotask(() => { a!.onClose(); b!.onClose(); }); },
  });
  const ends: Link[] = []; ends.push(mk(0), mk(1)); return [ends[0]!, ends[1]!];
}
/** Joined ends that deliver instantly. For fast simulation in tests. */
export function directPair(): [Link, Link] {
  let open = true; const mk = (i: number): Link => ({ id: 'dir' + i, onData: () => {}, onClose: () => {}, ready: () => true, send(d) { if (open) ends[1 - i]!.onData(d); }, close() { if (!open) return; open = false; ends[0]!.onClose(); ends[1]!.onClose(); } });
  const ends: Link[] = [mk(0), mk(1)]; return [ends[0]!, ends[1]!];
}
/** One timer that waits longer after every try, and is never running twice. */
export class Backoff { private id: ReturnType<typeof setTimeout> | undefined; private n = 0; next(fn: () => void) { clearTimeout(this.id); this.id = setTimeout(fn, Math.min(20000, 1500 * 2 ** this.n++)); } reset() { clearTimeout(this.id); this.n = 0; } }
