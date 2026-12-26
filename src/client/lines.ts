// The dry bits: what people shout, what they mutter, and what head office has to say about it.
import { NPCS } from '../shared/content.ts';

/** What an islander shouts, by what was done to them: a swing, a bullet, something thrown, a bang nearby, a live fish. */
export const SHOUT: readonly (readonly string[])[] = [
  ['I have a pension!', 'I am on lunch!', 'There are witnesses!', 'That is assault!', 'I already had a haircut!', 'I know a lawyer!'],
  ['Is this how I go?', 'I am not a fish!', 'I have dependants!', 'Put it in writing!', 'You missed my heart!', 'Ricochet! Everybody down!'],
  ['Who throws that?', 'I felt that!', 'That was somebody once!', 'I will be sending a bill!', 'Use your words!'],
  ['My ears!', 'Not again!', 'Somebody update my will!', 'I saw my grandmother!', 'We talked about this!'],
  ['It is still alive!', 'Eat Keith first!', 'It knows my name!', 'It looked at me!', 'Take the intern!'],
];

/** Across the screen when you go down. */
export const KNOCKED: readonly string[] = ['Out of office', 'Written off', 'Not covered', 'Position vacant', 'Claim denied', 'On sick leave', 'Partly eaten', 'Restructured'];
/** And underneath, a word from head office. */
export const MEMOS: readonly string[] = [
  'Your desk has been reassigned. It went quickly.',
  'We have sent flowers. You will be invoiced for the flowers.',
  'Please do not bleed on the forms.',
  'This counts as your break.',
  'Your emergency contact asked who you were.',
  'The fish has given a statement. It is very convincing.',
  'This was on the risk assessment. You signed the risk assessment.',
  'Nobody has been told. It seemed kinder.',
  'A replacement was interviewed this morning. Nice person.',
  'We would like the machete back. Wash it first.',
  'Your life insurance is with us, so do not get your hopes up.',
  'Thoughts and prayers have been approved. Money has not.',
  'Human Resources would like to know if that was on purpose.',
  'You are survived by your paperwork.',
  'The office held a minute of silence. It was a busy minute.',
  'Your last words were recorded for training purposes.',
  'The kettle is on. Not for you. It is just on.',
  'Lying down is not in your job description.',
  'We looked it up. This is your fault.',
  'The sea would like to know if there are any more of you.',
];

/** Pinned up on the first screen. */
export const NOTICES: readonly string[] = [
  'Notice: the lifeboats are decorative.',
  'Notice: whoever is feeding the fish, stop. We found the shoes.',
  'Notice: swimming is permitted. Coming back is between you and them.',
  'Notice: the suggestion box has been eaten.',
  'Notice: the wellness session is cancelled. The instructor is no longer well.',
  'Notice: lost property now includes three left legs. No questions.',
  'Notice: the company picnic will go ahead, with fewer plates.',
  'Notice: days since the last incident. We ran out of zeros.',
  'Notice: the first aid kit is a stapler and a positive attitude.',
  'Notice: the pineapple in the fruit basket is not fruit.',
  'Notice: please label your lunch. Please label your fingers.',
  'Notice: morale will be collected at the end of the shift.',
  'Notice: the dental plan does not cover teeth that are not yours.',
];

/** One of these, but not the one from last time. `r` is a random number from 0 to 1. */
export const fresh = (l: readonly string[], last: string, r: number): string => { const o = l.length > 1 ? l.filter(t => t !== last) : l; return o[Math.min(o.length - 1, Math.floor(r * o.length))]!; };

const JOB = 6, SAY = 4.5;
/** The small print under an islander's name: what they do, and every few seconds something they say to nobody in particular. `t` in seconds. */
export const smallPrint = (i: number, t: number): string => { const n = NPCS[i]!, k = (t + i * 4.1) / (JOB + SAY), m = Math.floor(k); return (k - m) * (JOB + SAY) < JOB ? n.job : `"${n.mutter[m % n.mutter.length]}"`; };
