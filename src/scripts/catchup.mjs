// Where things are, as one short report: `aep catchup`.
//
//   node .aep/scripts/aep.mjs catchup [<vision|effort>|all] [--beat] [--input <file|->] [--html] [--json]
//
// The facts come from the repository: each open effort's stage, checks and
// measures, what landed, what waits on the human, what changed since the last
// report. What the files cannot know, the agent gives as JSON in `--input`,
// and never HTML or CSS: what was done, what is being done, what is next, how
// each thread stands and the decisions to put. Without it the report still
// comes out whole, with each thread's state said to be unknown.
//
//   {
//     "efforts": {
//       "12-csv": {
//         "thread": "running",            running, waiting, ended, stopped or failed
//         "by": "limit",                  what stopped it: limit, human or error
//         "resets": "2026-12-20T14:00",   when its limit resets, local time
//         "why": "the weekly limit",      in words
//         "done": "", "now": "", "next": ""
//       }
//     },
//     "decisions": [{ "question": "", "effort": "", "options": ["", ""], "recommend": "" }]
//   }
//
// One set of data draws both forms: Markdown, printed, and a small page that
// loads nothing, written to `.aep/scratch/catchup/` in the main checkout.
// `--beat` is a heartbeat's: it has its own "since", says in one line that
// nothing changed, and ends with what its thread does next: whom to wake, and
// what becomes of the timer. This script wakes nobody. Run again within five
// minutes it compares with the same earlier report, so a retry says the same.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { boardFor, knownBase } from './aep.mjs';
import { mapOf } from './board.mjs';
import { escape } from './board-render.mjs';
import { STAGES, aepHome, catchupFile, catchupRecord, heartbeatOf, settingsOf } from './contract.mjs';
import { HEADINGS, STATES, amountBar, clock, inMarkdown, nameOf, stageBar } from './style.mjs';

const THREADS = ['running', 'waiting', 'ended', 'stopped', 'failed'];
const STOPPERS = ['limit', 'human', 'error'];
const EFFORT_KEYS = ['thread', 'by', 'resets', 'why', 'done', 'now', 'next'];
const DECISION_KEYS = ['question', 'effort', 'options', 'recommend'];
/** A run this soon after another is the same report again. */
const SAME_MS = 5 * 60000;
/** How long after a limit's reset a thread is given to carry on by itself. */
const GRACE_MS = 10 * 60000;

const capital = (text) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// --- what the agent gives ------------------------------------------------------------------

/** What is wrong with `input`, each thing named, so a typo never drops out unseen. */
export function inputProblems(input, names) {
  const problems = [];
  const plain = (value) => value && typeof value === 'object' && !Array.isArray(value);
  if (!plain(input)) return ['the input is one JSON object: { "efforts": { … }, "decisions": [ … ] }'];
  for (const key of Object.keys(input)) if (!['efforts', 'decisions'].includes(key)) problems.push(`"${key}" is not one of efforts, decisions`);
  if (input.efforts !== undefined && !plain(input.efforts)) return [...problems, 'efforts is an object, one entry per effort by name'];
  for (const [name, said] of Object.entries(input.efforts ?? {})) {
    if (!names.includes(name)) problems.push(`"${name}" is no effort of this report: ${names.join(', ') || 'it has none'}`);
    if (!plain(said)) {
      problems.push(`${name}: an object of ${EFFORT_KEYS.join(', ')}`);
      continue;
    }
    for (const [key, value] of Object.entries(said)) {
      if (!EFFORT_KEYS.includes(key)) problems.push(`${name}: "${key}" is not one of ${EFFORT_KEYS.join(', ')}`);
      else if (typeof value !== 'string') problems.push(`${name}: ${key} is text`);
    }
    if (said.thread !== undefined && !THREADS.includes(said.thread)) problems.push(`${name}: thread is "${said.thread}", one of: ${THREADS.join(', ')}`);
    if (said.by !== undefined && !STOPPERS.includes(said.by)) problems.push(`${name}: by is "${said.by}", one of: ${STOPPERS.join(', ')}`);
    if (said.resets !== undefined && Number.isNaN(Date.parse(said.resets))) problems.push(`${name}: resets is "${said.resets}": write the date and time, as 2026-12-20T14:00`);
  }
  if (input.decisions !== undefined && !Array.isArray(input.decisions)) return [...problems, 'decisions is a list'];
  for (const [at, item] of (input.decisions ?? []).entries()) {
    const where = `decisions, item ${at + 1}`;
    if (!plain(item) || typeof item.question !== 'string' || !item.question.trim()) {
      problems.push(`${where}: it needs a question`);
      continue;
    }
    for (const key of Object.keys(item)) if (!DECISION_KEYS.includes(key)) problems.push(`${where}: "${key}" is not one of ${DECISION_KEYS.join(', ')}`);
    if (item.options !== undefined && !(Array.isArray(item.options) && item.options.every((one) => typeof one === 'string'))) problems.push(`${where}: options is a list of text`);
    for (const key of ['recommend', 'effort']) if (item[key] !== undefined && typeof item[key] !== 'string') problems.push(`${where}: ${key} is text`);
  }
  return problems;
}

// --- the report ----------------------------------------------------------------------------

const READY = 'ready to merge';
const asksOf = (effort) => (effort.waiting ?? []).filter((item) => item !== READY);

/** How one effort stands, as a state of the style and its words. */
function standing(effort, said, now) {
  if (effort.landed) return { state: 'done', word: 'landed' };
  const closed = effort.status === 'implemented';
  const asks = asksOf(effort).length > 0;
  const thread = said?.thread;
  // Closed and waiting for the human's merge, its thread has nothing left to do.
  if (closed && !effort.merges) return { state: 'waiting', word: READY, waits: 'you' };
  // One that sits out a limit and has not carried on ten minutes after it is stopped.
  const limit = said?.by === 'limit' && said.resets ? Date.parse(said.resets) : null;
  const late = thread === 'waiting' && limit !== null && now >= limit + GRACE_MS;
  if (['stopped', 'failed'].includes(thread) || late || (thread === 'ended' && !asks)) {
    const why = said.why || { limit: 'a usage limit', human: 'by you', error: 'an error' }[said.by] || (thread === 'ended' ? 'its turn ended before the work did' : null);
    const when = limit ? `, ${limit > now ? 'resets' : 'reset'} ${clock(limit, now)}` : '';
    return { state: 'stopped', word: `${thread === 'failed' ? 'failed' : 'stopped'}${why ? `: ${why}` : ''}${when}` };
  }
  // A limit or a check it waits for decides when to look again; what it asks is listed beside it.
  const elsewhere = thread === 'waiting' && said.by !== 'human' && (said.by === 'limit' || said.why);
  if (asks && thread !== 'running' && !elsewhere) return { state: 'waiting', word: 'needs you', waits: 'you' };
  if (thread === 'waiting') {
    const why = said.why || (said.by === 'limit' ? 'a usage limit' : said.by === 'human' ? 'your answer' : null);
    const when = limit ? `, resets ${clock(limit, now)}` : '';
    return { state: 'waiting', word: `waiting${why ? `: ${why}` : ''}${when}`, waits: said.by === 'human' ? 'you' : 'other', ...(limit ? { until: limit + GRACE_MS } : {}) };
  }
  if (closed) return { state: 'running', word: 'landing' };
  if (thread === 'running') return { state: 'running', word: 'running' };
  return { state: 'todo', word: 'thread state unknown', unknown: true };
}

/** What happens to a thread that is down: whether this report's thread may wake it, and the words for it. */
function wakeFor(view, said, { beat, wake, own, now }) {
  if (view.state !== 'stopped') return null;
  const carry = `say "wake ${view.title}" and it carries on`;
  if (said.by === 'human') return { act: 'leave', text: `you stopped it, so it stays stopped; ${carry}` };
  const reset = said.by === 'limit' && said.resets ? Date.parse(said.resets) : null;
  // What is not known is the human's to say: it may have been them who stopped it.
  if (said.thread === 'stopped' && !said.by) return { act: 'offer', text: `who stopped it is not known; ${carry}` };
  if (said.by === 'limit' && reset === null) return { act: 'offer', text: `when its limit resets is not known; ${carry}` };
  if (reset !== null && now < reset + GRACE_MS) return { act: 'later', at: reset + GRACE_MS, text: 'carries on once the limit has reset' };
  if (own) return { act: 'self', text: 'carries on now' };
  if (!beat) return { act: 'offer', text: carry };
  if (wake === 'off') return { act: 'offer', text: `waking is off here; ${carry}` };
  return { act: 'wake', text: 'woken now' };
}

/** What a later report compares with: facts only, never the agent's words about them. */
function factsOf(views, merged, decisions) {
  return {
    merged: [...merged].sort(),
    decisions,
    efforts: Object.fromEntries(views.filter((view) => view.state !== 'done').map((view) => [view.name, {
      stage: view.label, ticked: view.checks.ticked, total: view.checks.total,
      measures: Object.fromEntries(view.measures.map((item) => [item.name, item.value])),
      measure: view.measure, state: view.unknown ? null : view.state, asks: view.asks,
    }])),
  };
}

/** What differs between two reports' facts, a line an effort; a thread whose state is unknown says nothing either way. */
function changesOf(before, after) {
  const lines = after.merged.filter((name) => !before.merged.includes(name)).map((name) => ({ state: 'done', name, text: 'landed' }));
  for (const [name, now] of Object.entries(after.efforts)) {
    const was = before.efforts[name];
    if (!was) {
      lines.push({ state: now.state ?? 'todo', name, text: 'started' });
      continue;
    }
    const parts = [];
    if (was.stage !== now.stage) parts.push(`${was.stage} \u2192 ${now.stage}`);
    if (was.state && now.state && was.state !== now.state) parts.push(`${STATES[was.state].word} \u2192 ${STATES[now.state].word}`);
    if (was.ticked !== now.ticked || was.total !== now.total) parts.push(`checks ${was.ticked} \u2192 ${now.ticked} of ${now.total}`);
    for (const [key, value] of Object.entries(now.measures)) {
      if (was.measures[key] !== value) parts.push(was.measures[key] === undefined ? `${key} ${value}` : `${key} ${was.measures[key]} \u2192 ${value}`);
    }
    if (was.measure !== now.measure && now.measure) parts.push(now.measure);
    const asked = now.asks.filter((item) => !was.asks.includes(item)).length;
    if (asked) parts.push(`asks ${plural(asked, 'new thing')} of you`);
    else if (was.asks.length > now.asks.length) parts.push('got an answer it waited for');
    if (parts.length) lines.push({ state: now.state ?? 'todo', name, text: parts.join(', ') });
  }
  for (const name of Object.keys(before.efforts)) if (!after.efforts[name] && !after.merged.includes(name)) lines.push({ state: 'todo', name, text: 'is no longer open' });
  // A record from before the questions were kept says nothing of them.
  const put = Array.isArray(before.decisions) ? before.decisions : after.decisions;
  const asked = after.decisions.filter((question) => !put.includes(question)).length;
  if (asked) lines.push({ state: 'waiting', name: null, text: `${plural(asked, 'new decision')} waiting on you` });
  return lines;
}

/** What becomes of the timer after this beat. */
function timerFor({ views, scope, visions, heartbeat, resume, ready, now }) {
  const open = views.filter((view) => view.state !== 'done');
  if (!heartbeat.minutes) return { act: 'remove', why: 'it is off here' };
  if (!open.length) {
    const [vision] = visions;
    if (scope.type === 'effort' || (vision?.total > 0 && vision.merged === vision.total)) return { act: 'remove', why: `${scope.title} has landed` };
    return ready.length ? { act: 'keep' } : { act: 'pause', why: 'nothing runs' };
  }
  if (ready.length || open.some((view) => view.state === 'running' || view.unknown || (view.waits === 'other' && !view.until)) || resume.some((item) => ['wake', 'self'].includes(item.act))) return { act: 'keep' };
  const later = [...resume.filter((item) => item.act === 'later').map((item) => item.at), ...open.filter((view) => view.until).map((view) => view.until)];
  if (later.length) {
    const at = Math.min(...later);
    return at - now > heartbeat.minutes * 60000 ? { act: 'once', at, why: 'everything waits for a usage limit to reset' } : { act: 'keep' };
  }
  return { act: 'pause', why: open.every((view) => view.state === 'waiting') ? 'everything waits on you' : 'nothing runs' };
}

/**
 * One report as data, both forms drawn from it. `efforts` are the board's;
 * `merged` is every effort in scope on the base; `visions` are `{ slug, title,
 * merged, total, ready, later }`; `record` is what the last reports left.
 */
export function reportOf({ scope, efforts, merged = [], visions = [], free = null, input = {}, beat = false, heartbeat, record = null, now = Date.now() }) {
  const kind = beat ? 'beat' : 'catchup';
  const last = record?.[kind] ?? null;
  // A run right after another is the same report again, so it looks at the one before that.
  const before = !last ? null : now - last.at < SAME_MS ? last.before ?? null : { at: last.at, facts: last.facts };
  const open = new Set(efforts.map((effort) => effort.effort));
  const fresh = (scope.type === 'effort' ? merged : before ? merged.filter((name) => !before.facts.merged.includes(name)) : []).filter((name) => !open.has(name));
  const views = [...efforts, ...fresh.map((effort) => ({ effort, landed: true }))].map((effort) => {
    const said = input.efforts?.[effort.effort];
    return {
      name: effort.effort, title: effort.name ?? nameOf({ effort: effort.effort }), ...standing(effort, said, now),
      index: effort.landed ? STAGES.length - 1 : effort.stage_index ?? 0, label: effort.landed ? 'Landed' : capital(effort.stage_label ?? effort.stage ?? STAGES[0]),
      checks: effort.checks ?? { ticked: 0, total: 0 }, measures: effort.measures ?? [], measure: effort.measure ?? null,
      asks: effort.landed ? [] : asksOf(effort), done: said?.done?.trim() || null, now: said?.now?.trim() || null, next: said?.next?.trim() || null,
    };
  });
  // A report on everything has no thread of its own to wake another from.
  const wake = scope.type === 'all' ? 'off' : heartbeat.wake;
  const resume = views.map((view) => {
    const to = wakeFor(view, input.efforts?.[view.name] ?? {}, { beat, wake, own: scope.type === 'effort', now });
    return to && { name: view.name, title: view.title, why: view.word, ...to };
  }).filter(Boolean);
  // A decision the agent words stands in for what that effort's spec asks.
  const decisions = (input.decisions ?? []).map((item) => ({ question: item.question.trim(), effort: item.effort ?? null, options: item.options ?? [], recommend: item.recommend ?? null }));
  const worded = new Set(decisions.map((item) => item.effort).filter(Boolean));
  for (const view of views.filter((item) => !worded.has(item.name))) {
    if (view.word === READY) decisions.push({ question: `Merge ${view.title}? It is done and waits for your word.`, effort: view.name, options: [], recommend: null });
    for (const ask of view.asks) decisions.push({ question: ask, effort: view.name, options: [], recommend: null });
  }
  const facts = factsOf(views, merged, (input.decisions ?? []).map((item) => item.question.trim()));
  const changes = before ? changesOf(before.facts, facts) : [];
  const called = new Map(views.map((view) => [view.name, view.title]));
  for (const item of [...changes, ...decisions]) item.title = called.get(item.name ?? item.effort) ?? (item.name || item.effort ? nameOf({ effort: item.name ?? item.effort }) : null);
  const ready = visions.flatMap((vision) => vision.ready);
  const counts = Object.fromEntries(Object.keys(STATES).map((state) => [state, views.filter((view) => view.state === state && !view.unknown).length]));
  let timer = beat ? timerFor({ views, scope, visions, heartbeat, resume, ready, now }) : null;
  // A timer that was paused, or held one wake-up, has no interval to keep.
  const was = !last ? null : now - last.at < SAME_MS && !['pause', 'once'].includes(last.timer) ? last.was ?? null : last.timer ?? null;
  if (timer?.act === 'keep' && ['pause', 'once'].includes(was)) timer = { act: 'set', why: was === 'once' ? 'it held one wake-up' : 'it was paused' };
  return {
    kind: beat ? 'heartbeat' : 'catchup', at: now, since: before?.at ?? null,
    quiet: beat && Boolean(before) && !changes.length && heartbeat.report !== 'always' && !resume.some((item) => item.act === 'wake'),
    scope, free, counts, unknown: views.filter((view) => view.unknown).length,
    changes, efforts: views, visions, decisions, resume, ready, timer,
    record: { ...(record ?? {}), [kind]: { at: now, facts, before, ...(timer ? { every: heartbeat.every, timer: timer.act === 'set' ? 'keep' : timer.act, was, ...(timer.at ? { until: new Date(timer.at).toISOString() } : {}) } : {}) } },
  };
}

// --- drawn ---------------------------------------------------------------------------------

const TITLES = { heartbeat: 'Heartbeat', catchup: 'Catch-up' };

const wordOf = (state) => (state === 'done' ? 'landed' : STATES[state].word);
/** `2 running`, `1 waiting`: each state with any, as `[state, words]`. */
function tally(report) {
  const parts = ['done', 'running', 'waiting', 'stopped'].filter((state) => report.counts[state]).map((state) => [state, `${report.counts[state]} ${wordOf(state)}`]);
  if (report.unknown) parts.push(['todo', `${report.unknown} with the thread state unknown`]);
  return parts.length ? parts : [['todo', 'nothing open']];
}

const diskWords = (report) => (report.free === null ? [] : [`${report.free} GB free`]);
function sinceWords(report) {
  if (report.since === null) return 'The first report here, so there is nothing to compare with';
  return `${report.changes.length ? 'Since' : 'Nothing changed since'} ${clock(report.since, report.at)}`;
}
const measureState = (item) => (item.met === null ? 'todo' : item.met ? 'done' : 'waiting');
/** `95%, at least 90%, met · nightly 12-20`: the number, its target, the run it came from. */
function measureWords(item) {
  const against = item.target ? `, ${item.kind} ${item.target}${item.met === null ? '' : item.met ? ', met' : ', not met'}` : ', no target';
  return `${item.value}${against} \u00b7 ${item.run ?? 'its run is not named'}`;
}
const notStarted = (vision) => [
  vision.ready.length ? `${vision.ready.length} ready to start: ${vision.ready.join(', ')}` : null,
  vision.later ? `${vision.later} waiting for others` : null,
].filter(Boolean).join(', ');
function timerWords(report) {
  const { act, why, at } = report.timer ?? {};
  if (act === 'pause') return `The heartbeat pauses: ${why}. It starts again with the work.`;
  if (act === 'once') return `The heartbeat waits until ${clock(at, report.at)}: ${why}.`;
  return act === 'remove' ? `The heartbeat ends: ${why}.` : null;
}
/** One effort's report says its name once, above its strip. */
const single = (report) => report.scope.type === 'effort' && report.efforts.length === 1;
const named = (report, item) => (item.title && !single(report) && !item.question.includes(item.title) ? item.title : null);
const said = (report, item) => (item.title && !single(report) ? item.title : null);

/** A callout Markdown colours, around lines: amber for what needs the human, red for what stopped. */
const callout = (kind, lines) => [`> [!${kind}]`, ...lines.map((line) => (line ? `> ${line}` : '>'))];

/**
 * The report in Markdown, which has no colour of its own: bars in code spans,
 * one under another so they line up, each state as its word, and callouts for
 * what the eye should find first.
 */
export function renderMarkdown(report) {
  const mark = HEADINGS[report.kind];
  const sub = report.kind === 'heartbeat' ? '####' : '###';
  const bar = (n, of) => inMarkdown(amountBar(n, of));
  const line = [...tally(report).map(([, words]) => words), ...diskWords(report)].join(' \u00b7 ');
  const timer = timerWords(report);
  if (report.quiet) return [`${mark} ${clock(report.at, report.at)} \u00b7 nothing changed since ${clock(report.since, report.at)} \u00b7 ${line}`, timer].filter(Boolean).join('\n\n');
  const out = [`${report.kind === 'heartbeat' ? '###' : '##'} ${mark} ${TITLES[report.kind]} \u00b7 ${clock(report.at, report.at)}`, '', ...(single(report) ? [] : [`**${report.scope.title}** \u00b7 ${line}`, ''])];
  for (const vision of report.visions.filter((item) => item.total)) {
    const about = vision.title === report.scope.title ? '' : `**${vision.title}** `;
    out.push(`${bar(vision.merged, vision.total)} ${about}${vision.merged} of ${vision.total} landed${notStarted(vision) ? ` \u00b7 ${notStarted(vision)}` : ''}`, '');
  }
  out.push(`${sub} ${sinceWords(report)}`, '');
  for (const change of report.changes) out.push(`- ${said(report, change) ? `**${said(report, change)}** ` : ''}${change.text}`);
  if (report.changes.length) out.push('');
  for (const view of report.efforts) {
    out.push(`${sub} ${view.title}`, '', `- ${inMarkdown(stageBar(view.index, view.state))} ${view.label} \u00b7 **${view.word}**`);
    if (view.checks.total) out.push(`- ${bar(view.checks.ticked, view.checks.total)} ${view.checks.ticked} of ${plural(view.checks.total, 'check')}`);
    for (const item of view.measures) out.push(`- ${item.percent ? `${bar(item.number, 100)} ` : ''}${item.name} ${measureWords(item)}`);
    if (view.measure) out.push(`- ${view.measure}`);
    for (const [label, text] of [['Done', view.done], ['Now', view.now], ['Next', view.next]]) if (text) out.push(`- **${label}:** ${text}`);
    out.push('');
  }
  out.push(`${sub} ${HEADINGS.needs} Needs you`, '');
  if (!report.decisions.length) out.push('Nothing needs you.');
  const asked = [];
  for (const [at, item] of report.decisions.entries()) {
    asked.push(`${at + 1}. ${item.question}${named(report, item) ? ` (${item.title})` : ''}`, ...item.options.map((option) => `   - ${option}`));
    if (item.recommend) asked.push(`   - **I recommend:** ${item.recommend}`);
  }
  if (asked.length) out.push(...callout('IMPORTANT', asked));
  if (report.resume.length) out.push('', `${sub} ${HEADINGS.resume} Stopped threads`, '', ...callout('CAUTION', report.resume.map((item) => `- **${item.title}** ${item.why}; ${item.text}`)));
  if (timer) out.push('', timer);
  return out.join('\n');
}

/** The theme's colours, each with one of ours, light and dark, for where the page is shown outside it. */
const THEME = {
  ok: ['success', '#0d7a2f', '#4cc38a'], go: ['info', '#1f6fd0', '#5aa7f5'], wait: ['warning', '#a86a00', '#f0b44a'], bad: ['destructive', '#c62f2f', '#f2716b'],
  rule: ['border', '#d9d7d2', '#3a3c40'], off: ['border', '#e6e4df', '#2c2e32'], ink: ['foreground', '#1b1b1a', '#ececea'], dim: ['muted-foreground', '#5f5e5a', '#a3a29d'],
};
const themed = (at) => Object.entries(THEME).map(([name, value]) => `--${name}:var(--${value[0]},${value[at]})`).join(';');
const CSS = `:root{color-scheme:light dark;${themed(1)}}@media(prefers-color-scheme:dark){:root{${themed(2)}}}
body{margin:0;font:14px/1.5 var(--font-sans,system-ui,sans-serif);color:var(--ink);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
h1{font-size:17px;margin:0}h2{font-size:15px;margin:0}p,ul,ol{margin:4px 0 0}ul,ol{padding-left:18px}ul.p{list-style:none;padding:0}small,.d{color:var(--dim)}
section{padding:14px 0 0;margin-top:14px;border-top:1px solid var(--rule)}header{display:flex;flex-wrap:wrap;gap:2px 14px;align-items:baseline}
.done{--c:var(--ok)}.running{--c:var(--go)}.waiting{--c:var(--wait)}.stopped{--c:var(--bad)}.todo{--c:var(--dim)}
.s{color:var(--c);font-weight:600}.k{display:inline-block;padding:0 8px;border-radius:4px;background:color-mix(in srgb,var(--c) 16%,transparent)}.e{margin-left:auto}
.a{display:flex;gap:3px;height:10px;margin:10px 0 6px}.a i{border-radius:4px;background:var(--c)}.a .todo{background:var(--off)}
ul.p li{margin-top:4px}.w{background:color-mix(in srgb,var(--wait) 10%,transparent);border-radius:6px;padding:8px 12px;margin-top:8px}
.g{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;margin:10px 0;font-size:12px;color:var(--dim)}.g i,.t{display:block;height:8px;border-radius:4px;background:var(--off)}.g .f i{background:var(--ok)}.g .n i{background:var(--c)}.g .n{color:var(--ink);font-weight:600}
dl{display:grid;grid-template-columns:44px 1fr;gap:2px 8px;margin:0}dt{color:var(--dim)}dd{margin:0}
.r{display:grid;grid-template-columns:110px 1fr 250px;gap:10px;align-items:center;margin-top:8px;font-size:13px}.t{position:relative}.t b{position:absolute;inset:0 auto 0 0;border-radius:4px;background:var(--c)}.t u{position:absolute;top:-3px;width:2px;height:14px;background:var(--ink)}
@media(max-width:560px){.r{grid-template-columns:auto 1fr;gap:4px 10px}.r .t{grid-column:1/-1;grid-row:2}.r>:last-child{text-align:right}.e{margin-left:0}}`;

export function renderHtml(report) {
  const mark = (state, text) => `<span class="s ${state}">${escape(text)}</span>`;
  const chip = (state, text) => `<span class="s k ${state}">${escape(text)}</span>`;
  const every = [...['done', 'running', 'waiting', 'stopped'].map((state) => [state, report.counts[state]]), ['todo', report.unknown]].filter(([, n]) => n);
  const overall = every.length ? `<div class="a">${every.map(([state, n]) => `<i class="${state}" style="flex:${Number(n)}"></i>`).join('')}</div>` : '';
  const at = (value) => Math.max(0, Math.min(100, value)).toFixed(0);
  const row = (name, part, state, words, goal = null) => `<div class="r"><span>${escape(name)}</span>${part === null ? '<span></span>' : `<span class="t ${state}"><b style="width:${at(part)}%"></b>${goal === null ? '' : `<u style="left:${at(goal)}%"></u>`}</span>`}<span>${words}</span></div>`;
  const list = (items) => `<ul class="p">${items.map(([state, name, text]) => `<li>${name ? `<span class="s ${state}">${escape(name)}</span> ${escape(text)}` : mark(state, text)}</li>`).join('')}</ul>`;
  const part = (title, body) => `<section><h2>${title}</h2>${body}</section>`;
  const effort = (view) => {
    const steps = STAGES.map((stage, i) => {
      const done = view.state === 'done' || i < view.index;
      const here = !done && i === view.index;
      return `<span${done ? ' class="f"' : here ? ` class="n ${view.state === 'todo' ? 'running' : view.state}"` : ''}><i></i>${escape(here ? view.label : capital(stage))}</span>`;
    }).join('');
    const words = [['Done', view.done], ['Now', view.now], ['Next', view.next]].filter(([, text]) => text).map(([label, text]) => `<dt>${label}</dt><dd>${escape(text)}</dd>`).join('');
    const checks = view.checks.total ? row('Checks', (100 * view.checks.ticked) / view.checks.total, 'done', `${view.checks.ticked} of ${view.checks.total}`) : '';
    const measures = view.measures.map((item) => row(item.name, item.percent ? item.number : null, measureState(item), mark(measureState(item), measureWords(item)), item.percent ? item.goal : null)).join('');
    return `<section><header><h2>${escape(view.title)}</h2><span class="e">${chip(view.state, view.word)}</span></header><div class="g">${steps}</div>${words ? `<dl>${words}</dl>` : ''}${checks}${measures}${view.measure ? `<p class="d">${escape(view.measure)}</p>` : ''}</section>`;
  };
  const decisions = report.decisions.map((item) => `<li>${escape(item.question)}${named(report, item) ? ` <small>${escape(item.title)}</small>` : ''}${item.options.length ? `<ul>${item.options.map((one) => `<li>${escape(one)}</li>`).join('')}</ul>` : ''}${item.recommend ? `<p><b>I recommend:</b> ${escape(item.recommend)}</p>` : ''}</li>`).join('');
  const timer = timerWords(report);
  return [
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${TITLES[report.kind]}</title><style>${CSS}</style>`,
    `<header><h1>${HEADINGS[report.kind]} ${TITLES[report.kind]} \u00b7 ${clock(report.at, report.at)}</h1>${single(report) ? '' : `<span>${escape(report.scope.title)}</span>`}</header>`,
    single(report) ? '' : `${overall}<header>${tally(report).map(([state, words]) => mark(state, words)).join('')}${diskWords(report).map((words) => `<span class="d">${words}</span>`).join('')}</header>`,
    ...report.visions.filter((vision) => vision.total).map((vision) => part(escape(vision.title), `${row('Landed', (100 * vision.merged) / vision.total, 'done', `${vision.merged} of ${vision.total}`)}${notStarted(vision) ? `<p>${mark('todo', notStarted(vision))}</p>` : ''}`)),
    part(sinceWords(report), report.changes.length ? list(report.changes.map((change) => [change.state, said(report, change), change.text])) : ''),
    ...report.efforts.map(effort),
    part(`${HEADINGS.needs} Needs you`, decisions ? `<div class="w"><ol>${decisions}</ol></div>` : '<p>Nothing needs you.</p>'),
    ...(report.resume.length ? [part(`${HEADINGS.resume} Stopped threads`, list(report.resume.map((item) => ['stopped', item.title, `${item.why}; ${item.text}`])))] : []),
    ...(timer ? [`<p class="d">${escape(timer)}</p>`] : []),
    '</html>', '',
  ].join('\n');
}

/** What the agent does after the report, apart from it: the page to show, whom to wake, what to launch, what the project adds, the timer. */
function stepsOf(report, page, added = []) {
  const of = (act) => report.resume.filter((item) => item.act === act).map((item) => item.name);
  const lines = ['show: the report above, copied line by line or as its page; what you did comes after it'];
  if (page) lines.push(`page: ${page} (show it where your runtime can; --html prints it)`);
  if (of('wake').length) lines.push(`wake: ${of('wake').join(', ')} (only a thread you launched; read its state again first)`);
  if (of('self').length) lines.push('carry on: this effort is yours');
  if ([...of('offer'), ...of('leave')].length) lines.push(`wake only on the human's word: ${[...of('offer'), ...of('leave')].join(', ')}`);
  if (report.kind === 'heartbeat' && report.scope.type !== 'all' && report.ready.length) lines.push(`launch: ${report.ready.join(', ')}`);
  if (report.kind === 'heartbeat' && added.length) lines.push(`also, as they say: ${added.join(', ')}`);
  if (report.timer) {
    const { act, at, why } = report.timer;
    lines.push(`timer: ${act === 'once' ? `one wake-up at ${new Date(at).toISOString()}, in place of the interval; that beat says to set it again` : act === 'set' ? 'set the interval again' : act === 'pause' ? 'pause; run a beat when work starts again, and it says to set the interval' : act}${why ? ` (${why})` : ''}`);
  }
  return lines;
}

// --- the timer -----------------------------------------------------------------------------

/**
 * The timer that beats for `scope`: its title, how often, and the message it
 * sends each time. The message is the heartbeat template's, so it is the same
 * in every tool and names nothing that changes while the work runs.
 */
export function timerOf(scope, heartbeat) {
  const template = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'templates', 'heartbeat.template.md'), 'utf8').replace(/\r\n/g, '\n');
  const values = {
    call: scope.type === 'vision' ? `/aep:vision ${scope.name}: heartbeat` : `/aep:catchup ${scope.name}: heartbeat`,
    title: scope.title, name: scope.name,
  };
  const message = /```text\n([\s\S]*?)\n```/.exec(template)[1].replace(/\{\{(\w+)\}\}/g, (_, key) => values[key]);
  return { title: `${scope.title} \u00b7 heartbeat`, every: heartbeat.every, everyMs: heartbeat.minutes * 60000, message };
}

/** Where a beat's own extras stand, for everything, this project, and this vision or effort: those that exist. */
function addedTo(scope, aep, file) {
  const part = (text) => /^# Heartbeat[ \t]*$/m.test(text.replace(/^```[\s\S]*?^```/gm, ''));
  return [
    ...(fs.existsSync(path.join(aepHome(), 'references', 'heartbeat.md')) ? ['~/.aep/references/heartbeat.md'] : []),
    ...(fs.existsSync(path.join(aep, 'references', 'heartbeat.md')) ? ['.aep/references/heartbeat.md'] : []),
    ...(file && fs.existsSync(file) && part(fs.readFileSync(file, 'utf8')) ? [`"# Heartbeat" in ${scope.type === 'vision' ? `.aep/visions/${path.basename(file)}` : 'its spec'}`] : []),
  ];
}

// --- the command ---------------------------------------------------------------------------

function git(cwd, args) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } }).trim();
  } catch {
    return '';
  }
}

/** The vision, the effort or the whole project `name` means; without one, what this checkout is on. */
function scopeOf(board, landed, name, surface) {
  const everything = { type: 'all', name: 'all', title: path.basename(board.repo) };
  const visionScope = (vision) => ({ type: 'vision', name: vision.slug, title: vision.name, vision });
  const effortScope = (effort) => ({ type: 'effort', name: effort, title: board.efforts.find((item) => item.effort === effort)?.name ?? nameOf({ effort }) });
  if (name === 'all') return everything;
  if (!name) {
    const here = board.efforts.find((effort) => effort.surface && path.resolve(effort.surface) === path.resolve(surface));
    if (here) return effortScope(here.effort);
    if (board.visions.length === 1) return visionScope(board.visions[0]);
    return !board.visions.length && board.efforts.length === 1 ? effortScope(board.efforts[0].effort) : everything;
  }
  const vision = board.visions.find((item) => item.slug === name);
  if (vision) return visionScope(vision);
  for (const list of [board.efforts.map((effort) => effort.effort), landed]) {
    const found = list.find((effort) => effort === name) ?? list.filter((effort) => effort.replace(/^\d+-/, '') === name || effort.startsWith(`${name}-`)).at(-1);
    if (found) return effortScope(found);
  }
  return null;
}

export function run(root, args = { positional: [], flags: {} }) {
  const stop = (reason) => ({ code: 1, output: { stop: reason, summary: `stopped: ${reason}` } });
  const { flags, positional: [name] } = args;
  const top = path.dirname(root);
  const board = boardFor(top);
  const rel = path.relative(git(top, ['rev-parse', '--show-toplevel']) || top, root).split(path.sep).join('/') || '.aep';
  const aep = path.join(board.repo, ...rel.split('/'));
  const base = knownBase({ repo: board.repo });
  const open = board.efforts.map((effort) => effort.effort);
  const landed = (base ? git(board.repo, ['ls-tree', '--name-only', base, `${rel}/efforts/`]) : '').split(/\r?\n/).filter(Boolean).map((line) => path.posix.basename(line)).filter((effort) => !open.includes(effort));
  const scope = scopeOf(board, landed, name, top);
  if (!scope) return stop(`no open vision or effort is named ${name}. Open here: ${[...board.visions.map((vision) => vision.slug), ...open].join(', ') || 'none'}`);
  let input = {};
  if (flags.input !== undefined) {
    try {
      input = JSON.parse(fs.readFileSync(flags.input === '-' ? 0 : path.resolve(flags.input), 'utf8').replace(/^\uFEFF/, ''));
    } catch (error) {
      return stop(`--input could not be read as JSON: ${error.message}`);
    }
  }
  const efforts = board.efforts.filter((effort) => scope.type === 'all' || (scope.type === 'vision' ? effort.vision === scope.name : effort.effort === scope.name));
  const merged = scope.type === 'vision' ? (scope.vision.merged ?? []).filter((effort) => !open.includes(effort)) : scope.type === 'effort' ? landed.filter((effort) => effort === scope.name) : landed;
  const problems = inputProblems(input, [...efforts.map((effort) => effort.effort), ...merged]);
  if (problems.length) return stop(`--input: ${problems.join('; ')}`);
  const settings = settingsOf(aep).fields.heartbeat;
  const heartbeat = (scope.type === 'vision' ? scope.vision.beat : efforts[0]?.beat) ?? heartbeatOf(undefined, { settings, on: scope.type !== 'effort' });
  if (flags.timer === true) {
    if (scope.type === 'all') return stop('a timer beats for one vision or one effort: name it');
    if (!heartbeat?.minutes) return stop(`the heartbeat of ${scope.title} is off: set heartbeat: in its file first`);
    const timer = timerOf(scope, heartbeat);
    return { code: 0, output: { ...timer, text: `title: ${timer.title}\nevery: ${timer.every} (${timer.everyMs} ms)\nmessage, word for word:\n\n${timer.message}\n`, summary: `the timer of ${scope.title}` } };
  }
  const visions = (scope.type === 'vision' ? [scope.vision] : scope.type === 'all' ? board.visions : []).map((vision) => {
    const rows = mapOf(vision, board.efforts, landed);
    const beside = [...merged.filter((effort) => (vision.merged ?? []).includes(effort)), ...(vision.open ?? [])].filter((effort) => !rows.some((row) => row.effort === effort));
    return {
      slug: vision.slug, title: vision.name, total: rows.length + beside.length,
      merged: rows.filter((row) => row.state === 'merged').length + beside.filter((effort) => merged.includes(effort)).length,
      ready: rows.filter((row) => row.state === 'ready' && row.slug).map((row) => row.slug), later: rows.filter((row) => row.state === 'blocked').length,
    };
  });
  const key = scope.type === 'all' ? 'all' : `${scope.type}.${scope.name}`;
  const { record, ...report } = reportOf({
    scope: { type: scope.type, name: scope.name, title: scope.title }, efforts, merged, visions, free: board.disk?.free_gb ?? null, input,
    beat: flags.beat === true, heartbeat, record: catchupRecord(aep, key),
  });
  const file = catchupFile(aep, key);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(record, null, 1)}\n`, 'utf8');
  const page = report.quiet ? null : file.replace(/\.json$/, '.html');
  const html = page ? renderHtml(report) : '';
  if (page) fs.writeFileSync(page, html, 'utf8');
  const markdown = renderMarkdown(report);
  const steps = stepsOf(report, page, addedTo(scope, aep, scope.type === 'vision' ? path.join(aep, 'visions', `${scope.name}.md`) : efforts[0]?.surface && path.join(efforts[0].surface, ...rel.split('/'), 'efforts', scope.name, 'spec.md')));
  return {
    code: 0,
    output: {
      ...report, page, markdown, steps,
      text: `${markdown}\n${steps.length ? `\n--- for you, not for the report ---\n${steps.join('\n')}\n` : ''}${flags.html === true && page ? `\n--- the page ---\n${html}` : ''}`,
      summary: report.quiet ? 'nothing changed' : `${TITLES[report.kind].toLowerCase()} on ${scope.title}`,
    },
  };
}
