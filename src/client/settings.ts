// Player settings. Anything odd in the file falls back to a sensible value.
export const ACTIONS = ['fwd', 'back', 'left', 'right', 'jump', 'sprint', 'grab', 'use', 'aim', 'reload', 'slot1', 'slot2', 'slot3', 'slot4', 'slot5', 'slot6', 'slot7', 'inspect', 'emote'] as const;
export type Action = typeof ACTIONS[number];
export const ACTION_NAMES: Record<Action, string> = { fwd: 'Walk forward', back: 'Walk back', left: 'Step left', right: 'Step right', jump: 'Jump', sprint: 'Run', grab: 'Pick up / talk', use: 'Cast / swing / shoot', aim: 'Aim', reload: 'Reload', slot1: 'Fishing rod', slot2: 'Briefcase', slot3: 'Flare pistol', slot4: 'Staple gun', slot5: 'Paper shredder', slot6: 'Harpoon rifle', slot7: 'Fizz bomb', inspect: 'Look it over', emote: 'Dance' };
export const DEFAULT_KEYS: Record<Action, string> = { fwd: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', sprint: 'ShiftLeft', grab: 'KeyE', use: 'Mouse0', aim: 'Mouse2', reload: 'KeyR', slot1: 'Digit1', slot2: 'Digit2', slot3: 'Digit3', slot4: 'Digit4', slot5: 'Digit5', slot6: 'Digit6', slot7: 'Digit7', inspect: 'KeyF', emote: 'KeyG' };
/** F looks a thing over, and so does I for as long as I has no other job. */
export const inspectKey = (s: { keys: Record<Action, string> }, code: string) => code === s.keys.inspect || code === 'KeyI' && !ACTIONS.some(a => s.keys[a] === 'KeyI');
export interface Turn { url: string; user: string; pass: string }
export interface Settings { sens: number; pad: number; invert: boolean; fov: number; master: number; sfx: number; music: number; quality: -1 | 0 | 1 | 2; shake: number; marks: boolean; keys: Record<Action, string>; turn: Turn }
export const defaults = (): Settings => ({ sens: 1, pad: 1, invert: false, fov: 80, master: .8, sfx: .9, music: .7, quality: -1, shake: 1, marks: true, keys: { ...DEFAULT_KEYS }, turn: { url: '', user: '', pass: '' } });
const N = (v: unknown, a: number, b: number, d: number) => typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
const T = (v: unknown, n: number) => typeof v === 'string' ? v.slice(0, n) : '';
export function cleanSettings(v: unknown): Settings {
  const s = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, d = defaults(), k = (s.keys && typeof s.keys === 'object' ? s.keys : {}) as Record<string, unknown>, t = (s.turn && typeof s.turn === 'object' ? s.turn : {}) as Record<string, unknown>, q = N(s.quality, -1, 2, -1);
  for (const a of ACTIONS) if (typeof k[a] === 'string' && /^(?!Meta)[A-Za-z0-9]{2,20}$/.test(k[a] as string)) d.keys[a] = k[a] as string;
  const taken = (c: string) => ACTIONS.some(a => a !== 'inspect' && d.keys[a] === c); if (typeof k.inspect !== 'string' && taken(d.keys.inspect)) d.keys.inspect = ['KeyI', 'KeyL', 'KeyV', 'KeyB', 'KeyK', 'KeyN', 'KeyJ'].find(c => !taken(c)) ?? 'KeyI'; // from before there was anything to look over
  return { sens: N(s.sens, .1, 4, 1), pad: N(s.pad, .2, 3, 1), invert: s.invert === true, fov: N(s.fov, 60, 105, 80), master: N(s.master, 0, 1, .8), sfx: N(s.sfx, 0, 1, .9), music: N(s.music, 0, 1, .7), quality: Math.round(q) as Settings['quality'], shake: N(s.shake, 0, 1, 1), marks: s.marks !== false, keys: d.keys, turn: { url: T(t.url, 200), user: T(t.user, 100), pass: T(t.pass, 200) } };
}
/** A TURN address the browser will accept, or null. */
export const turnOk = (u: string) => /^turns?:[A-Za-z0-9.\-[\]:]+(\?transport=(udp|tcp))?$/.test(u.trim());
const NAMES: Record<string, string> = { Mouse0: 'Left click', Mouse1: 'Middle click', Mouse2: 'Right click', Mouse3: 'Mouse 4', Mouse4: 'Mouse 5', Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Alt', AltRight: 'Right Alt', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Enter: 'Enter', Tab: 'Tab', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\' };
export const keyName = (c: string) => NAMES[c] ?? c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
