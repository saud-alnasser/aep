// How AEP shows things to a person: one set of colours, bars, times and
// headings, used by every report, page and command, so nothing looks different
// from one place to the next. `skills/write/visuals.md` says the same to
// whoever writes a report, and the suite holds the two, the templates and the
// board to it.
//
// Progress is a bar and a state is a word, coloured where colour can be drawn:
// a page and a terminal. An emoji only heads a section. A colour never stands
// without its word: a reader may not see colours, and Markdown has none.

import { STAGES, stageLabel } from './contract.mjs';

/**
 * The five states anything can be in: the theme's colour on a page, the
 * terminal's, and the word that always goes with them.
 */
export const STATES = {
  done: { color: 'success', ansi: 32, word: 'done' },
  running: { color: 'info', ansi: 34, word: 'running' },
  waiting: { color: 'warning', ansi: 33, word: 'waiting' },
  stopped: { color: 'destructive', ansi: 31, word: 'stopped' },
  todo: { color: 'border', ansi: 90, word: 'not started' },
};

/** The mark of each kind of heading AEP writes, in a report, a pull request or an issue; nothing else carries one. */
export const HEADINGS = {
  heartbeat: '\u{1FAC0}', catchup: '\u{1F44B}', landed: '\u2705', needs: '\u270B', blocked: '\u26D4', plan: '\u{1F9ED}', explainer: '\u{1F4D6}', version: '\u{1F3AC}',
  outcome: '\u{1F3AF}', changed: '\u{1F527}', checks: '\u2705', evidence: '\u{1F9EA}', risks: '\u26A0\uFE0F', links: '\u{1F517}', fold: '\u{1F9FE}',
  happens: '\u{1F41E}', wanted: '\u2728', expected: '\u{1F3AF}', seen: '\u{1F4CD}', idea: '\u{1F4A1}', notes: '\u{1F4DD}',
  resume: '\u{1F501}',
};

/** The most cells a bar has: up to this many things get one each, and past it a cell is a tenth. */
export const BAR = 10;
/**
 * A cell that is done, one under way, and one ahead. These three stand level
 * and apart in the monospace fonts of GitHub, terminals and editors, where the
 * shaded blocks come from another font than the full one.
 */
export const CELLS = { done: '\u25A0', here: '\u25E7', ahead: '\u25A1' };

/**
 * An amount in cells, one for each thing up to ten: `■■■□` is 3 of 4. Past
 * ten each cell is a tenth; started never reads as none, and short of the whole
 * never reads as full.
 */
export function amountBar(n, of) {
  const total = Number(of);
  const part = Math.max(0, Math.min(Number(n) || 0, total));
  const size = Number.isInteger(total) && total > 0 && total <= BAR ? total : BAR;
  let filled = total > 0 ? Math.round((part / total) * size) : 0;
  if (part > 0 && filled === 0) filled = 1;
  if (part < total && filled === size) filled = size - 1;
  return CELLS.done.repeat(filled) + CELLS.ahead.repeat(size - filled);
}

/**
 * The way through the five stages, a cell each: those behind it full, the one
 * it is in half-toned, those ahead empty. A landed effort is full.
 */
export function stageBar(index, state = 'running') {
  return STAGES.map((_, i) => CELLS[state === 'done' || i < index ? 'done' : i === index ? 'here' : 'ahead']).join('');
}

/** A bar in Markdown: a code span keeps its cells the same width and gives it a track. */
export const inMarkdown = (bar) => `\`${bar}\``;

/**
 * Whether to colour what goes to `stream`: a terminal, unless `NO_COLOR` is
 * set, or anything where `FORCE_COLOR` is. An agent reads it plain.
 */
export function colours(stream = process.stdout, env = process.env) {
  if (env.NO_COLOR) return false;
  if (env.FORCE_COLOR !== undefined) return !['0', 'false'].includes(env.FORCE_COLOR);
  return Boolean(stream?.isTTY) && env.TERM !== 'dumb';
}

/** `text` in a state's colour, for a terminal; as it is where `on` is false. */
export function paint(text, state, on) {
  return on && STATES[state] ? `\u001b[${STATES[state].ansi}m${text}\u001b[39m` : text;
}

const capital = (text) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

/** The stage bar with its words: `■■■◧□ Review 1/2`. */
export function stageStrip({ stage, round = null, build = null, index }, state = 'running') {
  return `${stageBar(index, state)} ${capital(stageLabel({ stage, round, build }))}`;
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

const MARK = /[\u25A0-\u25FF\u2580-\u259F]|\p{Extended_Pictographic}/gu;
const TYPED = ['\u00A9', '\u00AE', '\u2122'];

/**
 * Every mark in `text` that this style does not have, for a check: emoji and
 * geometric blocks outside `CELLS` and `HEADINGS`.
 */
export function strangeMarks(text) {
  const own = new Set([...Object.values(CELLS), ...Object.values(HEADINGS)].map((mark) => mark.replace(/\uFE0F/g, '')));
  return [...new Set(String(text).match(MARK) ?? [])].filter((mark) => !own.has(mark) && !TYPED.includes(mark));
}

/**
 * The lines of a report, a page or a body where an emoji does a word's or a
 * bar's work, for a check: any emoji that does not open a heading, in Markdown
 * or HTML, or a fold's title.
 */
export function straysOf(text) {
  return String(text).split(/\r?\n|(?<=<\/h[1-6]>)|(?=<h[1-6]>)/).filter((line) => {
    const rest = line.replace(/^\s*(?:#{1,6} +|<h[1-6]>|(?:<details>)?<summary>)\p{Extended_Pictographic}\uFE0F? /u, '');
    return (rest.match(/\p{Extended_Pictographic}/gu) ?? []).some((mark) => !TYPED.includes(mark));
  }).map((line) => line.trim());
}
