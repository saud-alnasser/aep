// How AEP shows things to a person: one set of colours, bars, times and
// headings, used by every report, page and command, so nothing looks different
// from one place to the next. `skills/write/visuals.md` says the same to
// whoever writes a report, and the suite holds the two, the templates and the
// board to it.
//
// A colour never stands without its word: a reader may not see colours, and a
// terminal may not draw them.

import { STAGES, stageLabel } from './contract.mjs';

/**
 * The five states anything can be in: the mark and the square in text, the
 * theme's colour on a page, and the word that always goes with them.
 */
export const STATES = {
  done: { dot: '\u{1F7E2}', square: '\u{1F7E9}', color: 'success', word: 'done' },
  running: { dot: '\u{1F535}', square: '\u{1F7E6}', color: 'info', word: 'running' },
  waiting: { dot: '\u{1F7E1}', square: '\u{1F7E8}', color: 'warning', word: 'waiting' },
  stopped: { dot: '\u{1F534}', square: '\u{1F7E5}', color: 'destructive', word: 'stopped' },
  todo: { dot: '\u26AA', square: '\u2B1C', color: 'border', word: 'not started' },
};

/** The mark of each kind of heading AEP writes, in a report, a pull request or an issue; nothing else carries one. */
export const HEADINGS = {
  heartbeat: '\u{1FAC0}', catchup: '\u{1F44B}', landed: '\u2705', needs: '\u270B', blocked: '\u26D4', plan: '\u{1F9ED}', explainer: '\u{1F4D6}',
  outcome: '\u{1F3AF}', changed: '\u{1F527}', checks: '\u2705', evidence: '\u{1F9EA}', risks: '\u26A0\uFE0F', links: '\u{1F517}', fold: '\u{1F9FE}',
  happens: '\u{1F41E}', wanted: '\u2728', expected: '\u{1F3AF}', seen: '\u{1F4CD}', idea: '\u{1F4A1}', notes: '\u{1F4DD}',
  measures: '\u{1F4CF}', resume: '\u{1F501}',
};

/** Squares in a bar of an amount. */
export const BAR = 10;

/**
 * An amount as ten squares, `🟩🟩🟩🟩⬜⬜⬜⬜⬜⬜`. Started never reads as none, and
 * short of the whole never reads as full.
 */
export function amountBar(n, of, state = 'done') {
  const total = Number(of);
  const part = Math.max(0, Math.min(Number(n) || 0, total));
  let filled = total > 0 ? Math.round((part / total) * BAR) : 0;
  if (part > 0 && filled === 0) filled = 1;
  if (part < total && filled === BAR) filled = BAR - 1;
  return STATES[state].square.repeat(filled) + STATES.todo.square.repeat(BAR - filled);
}

/**
 * Five squares, one a stage: those behind it done, the one it is in coloured
 * by its state, those ahead empty. A landed effort is all done.
 */
export function stageSquares(index, state = 'running') {
  if (state === 'done') return STATES.done.square.repeat(STAGES.length);
  const at = STATES[state] && state !== 'todo' ? state : 'running';
  return STAGES.map((_, i) => (i < index ? STATES.done.square : i === index ? STATES[at].square : STATES.todo.square)).join('');
}

const capital = (text) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

/** The stage strip with its words: `🟩🟩🟩🟦⬜ Review 1/2`. */
export function stageStrip({ stage, round = null, build = null, index }, state = 'running') {
  return `${stageSquares(index, state)} ${capital(stageLabel({ stage, round, build }))}`;
}

/** A local time as AEP writes it: `13:30`, with its day when that is not today (`19 Dec 13:30`). */
export function clock(at, now = Date.now()) {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return String(at);
  const two = (n) => String(n).padStart(2, '0');
  const time = `${two(date.getHours())}:${two(date.getMinutes())}`;
  const today = new Date(now);
  if (date.toDateString() === today.toDateString()) return time;
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][date.getMonth()];
  return `${date.getDate()} ${month}${date.getFullYear() === today.getFullYear() ? '' : ` ${date.getFullYear()}`} ${time}`;
}

/** The most characters a title may have, so it reads whole in a narrow list of threads. */
export const TITLE_MAX = 40;

/**
 * What a person calls an effort or a vision, the same in its thread's name and
 * in every report: its number, then its subject. `#87 \u00b7 CSV export`,
 * `Vision closed-alpha \u00b7 First playable`. The subject is the file's
 * `title:`, else the words of its slug.
 */
export function nameOf({ effort = null, vision = null, title = null }) {
  const own = typeof title === 'string' && title.trim() ? title.trim() : null;
  if (vision) return `Vision ${vision}${own && own.toLowerCase() !== 'vision' ? ` \u00b7 ${own}` : ''}`;
  const [, number, slug] = /^(?:(\d+)-)?(.*)$/.exec(effort);
  return `${number ? `#${number} \u00b7 ` : ''}${own ?? capital(slug.replace(/-/g, ' '))}`;
}

/** What is wrong with a `title:`, or null. The number, the step and the state are not its to carry. */
export function badTitle(title) {
  if (title === undefined || title === null || title === '') return null;
  const text = String(title).trim();
  if (/^<.*>$/.test(text)) return `title is still the template's ${text}; write the subject, or remove the line`;
  if (text.length > TITLE_MAX) return `title is ${text.length} characters; write the subject in general words, ${TITLE_MAX} at most`;
  return /^#?\d+\s*(?:[\u00b7:-]|$)/.test(text) ? 'title starts with a number; AEP adds the effort\'s own, so write the subject alone' : null;
}

/**
 * Every mark in `text` that this style does not have, for a check: emoji and
 * geometric blocks outside `STATES` and `HEADINGS`.
 */
export function strangeMarks(text) {
  const own = new Set([...Object.values(STATES).flatMap((state) => [state.dot, state.square]), ...Object.values(HEADINGS)].map((mark) => mark.replace(/\uFE0F/g, '')));
  const found = String(text).match(/[\u25A0-\u25FF\u2580-\u259F]|\p{Extended_Pictographic}/gu) ?? [];
  return [...new Set(found)].filter((mark) => !own.has(mark) && !['\u00A9', '\u00AE', '\u2122'].includes(mark));
}
