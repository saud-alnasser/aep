// Where things are, as one short report: `aep catchup`.
//
//   node .aep/scripts/aep.mjs catchup [<vision|effort>|all] [--beat] [--input <file|->] [--html] [--json]
//
// The facts come from the repository: each open effort's stage, checks and
// measures, what landed, what waits on the human, what changed since the last
// report. What the files cannot know, the agent gives as JSON in `--input`,
// and never HTML or CSS: how each thread stands and the decisions to put.
// What was done, is being done and is next comes from commits, `aep note` and
// the spec, and what the agent gives stands before each. Without its input the
// report still comes out whole, with each thread's state said to be unknown.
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
import { boardFor, knownBase, outputWords, tendOutput } from './aep.mjs';
import { mapOf, notesOf } from './board.mjs';
import { escape } from './board-render.mjs';
import { PARTS, TOKENS, badge, cells, track, withWords } from './glass.mjs';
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
      measure: view.measure, state: view.unknown ? null : view.state, asks: view.asks, ...(view.output?.over ? { over: true } : {}),
    }])),
  };
}

/** The report this one is compared with. A run right after another is the same report again, so it looks at the one before that. */
const beforeOf = (last, now) => (!last ? null : now - last.at < SAME_MS ? last.before ?? null : { at: last.at, facts: last.facts });

const short = (text) => (text.length > 110 ? `${text.slice(0, 109).trimEnd()}\u2026` : text);

/**
 * What files say of an open effort, so no thread is read for it: `done` from
 * its commits since the last report, `now` from its agent's `aep note`, `next`
 * from the first check not ticked. What the agent gives stands before each.
 */
function toldOf(effort, { repo, base, note, since, now }) {
  const landing = effort.status === 'implemented';
  const commits = since && base && effort.branch ? git(repo, ['log', '--format=%s', `--since=${Math.floor(since / 1000)}`, `${base}..${effort.branch}`]).split(/\r?\n/).filter(Boolean) : [];
  return {
    done: commits.length ? short(`${plural(commits.length, 'commit')}, the last: ${commits[0].replace(/^\w+(?:\([^)]*\))?!?: /, '')}`) : null,
    now: note && !landing ? `${short(note.text)} (${clock(note.at, now)})` : null,
    next: effort.next_check && !landing ? short(effort.next_check) : null,
  };
}

/** What differs between two reports' facts, a line an effort; a thread whose state is unknown says nothing either way. */
function changesOf(before, after, sizes = {}) {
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
    if (now.over && !was.over) parts.push(`takes ${sizes[name]}`);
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
 * merged, total, ready, later }`; `output` is what `tendOutput` measured;
 * `record` is what the last reports left.
 */
export function reportOf({ scope, efforts, merged = [], visions = [], free = null, output = null, input = {}, beat = false, heartbeat, record = null, now = Date.now() }) {
  const kind = beat ? 'beat' : 'catchup';
  const last = record?.[kind] ?? null;
  const before = beforeOf(last, now);
  const open = new Set(efforts.map((effort) => effort.effort));
  const fresh = (scope.type === 'effort' ? merged : before ? merged.filter((name) => !before.facts.merged.includes(name)) : []).filter((name) => !open.has(name));
  const views = [...efforts, ...fresh.map((effort) => ({ effort, landed: true }))].map((effort) => {
    const said = input.efforts?.[effort.effort];
    return {
      name: effort.effort, title: effort.name ?? nameOf({ effort: effort.effort }), ...standing(effort, said, now),
      index: effort.landed ? STAGES.length - 1 : effort.stage_index ?? 0, label: effort.landed ? 'Landed' : capital(effort.stage_label ?? effort.stage ?? STAGES[0]),
      checks: effort.checks ?? { ticked: 0, total: 0 }, measures: effort.measures ?? [], measure: effort.measure ?? null,
      output: output?.efforts[effort.effort] ?? null, asks: effort.landed ? [] : asksOf(effort), done: said?.done?.trim() || effort.told?.done || null, now: said?.now?.trim() || effort.told?.now || null, next: said?.next?.trim() || effort.told?.next || null,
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
  const changes = before ? changesOf(before.facts, facts, Object.fromEntries(views.map((view) => [view.name, view.output?.words]))) : [];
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
    scope, free, output, counts, unknown: views.filter((view) => view.unknown).length,
    large: views.filter((view) => view.output?.over && !before?.facts.efforts[view.name]?.over).map((view) => view.name),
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

/** `builds take 404 GB, up 12 GB`: what the report's efforts take together, once it comes to anything. */
function buildsWords(output) {
  const all = Object.values(output?.efforts ?? {});
  const sum = (key) => all.reduce((total, item) => total + (item[key] ?? 0), 0);
  if (!worthSaying({ bytes: sum('bytes') })) return null;
  return `builds take ${outputWords({ bytes: sum('bytes'), partial: all.some((item) => item.partial), grew: sum('grew'), since: null, over: false }, 0)}`;
}
const worthSaying = (output) => Boolean(output) && (output.bytes >= 1024 ** 3 || output.over);
const diskWords = (report) => [
  report.free === null ? null : `${Math.round(report.free)} GB free`,
  buildsWords(report.output),
  report.output?.freed >= 1024 ** 3 ? `${Math.round(report.output.freed / 1024 ** 3)} GB of old build output removed` : null,
].filter(Boolean);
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

/** What changed, where several efforts did the same thing said once: `{ state, titles, text }`. */
function grouped(report) {
  const groups = [];
  for (const change of report.changes) {
    const title = said(report, change);
    const same = title && groups.find((group) => group.text === change.text && group.titles.length);
    if (same) same.titles.push([change.state, title]);
    else groups.push({ state: change.state, text: change.text, titles: title ? [[change.state, title]] : [] });
  }
  return groups;
}

/** What a report draws one by one: the efforts still open, or the one it is about. What landed is in the bar and under what changed. */
const drawn = (report) => (single(report) ? report.efforts : report.efforts.filter((view) => view.state !== 'done'));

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
  out.push(`${sub} ${HEADINGS.needs} Needs you`, '');
  if (!report.decisions.length) out.push('Nothing needs you.');
  const asked = [];
  for (const [at, item] of report.decisions.entries()) {
    asked.push(`${at + 1}. ${item.question}${named(report, item) ? ` (${item.title})` : ''}`, ...item.options.map((option) => `   - ${option}`));
    if (item.recommend) asked.push(`   - **I recommend:** ${item.recommend}`);
  }
  if (asked.length) out.push(...callout('IMPORTANT', asked));
  out.push('');
  if (report.resume.length) out.push(`${sub} ${HEADINGS.resume} Stopped threads`, '', ...callout('CAUTION', report.resume.map((item) => `- **${item.title}** ${item.why}; ${item.text}`)), '');
  out.push(report.since === null ? `${sinceWords(report)}.` : `${sub} ${sinceWords(report)}`, '');
  for (const { titles, text } of grouped(report)) out.push(`- ${titles.length ? `${titles.map(([, title]) => `**${title}**`).join(', ')} ` : ''}${text}`);
  if (report.changes.length) out.push('');
  for (const view of drawn(report)) {
    out.push(`${sub} ${view.title}`, '', `- ${inMarkdown(stageBar(view.index, view.state))} ${view.label} \u00b7 **${view.word}**`);
    if (view.checks.total) out.push(`- ${bar(view.checks.ticked, view.checks.total)} ${view.checks.ticked} of ${plural(view.checks.total, 'check')}`);
    for (const item of view.measures) out.push(`- ${item.percent ? `${bar(item.number, 100)} ` : ''}${item.name} ${measureWords(item)}`);
    if (view.measure) out.push(`- ${view.measure}`);
    if (worthSaying(view.output)) out.push(`- Takes ${view.output.words}`);
    for (const [label, text] of [['Done', view.done], ['Now', view.now], ['Next', view.next]]) if (text) out.push(`- **${label}:** ${text}`);
    out.push('');
  }
  while (out.at(-1) === '') out.pop();
  if (timer) out.push('', timer);
  return out.join('\n');
}

/**
 * The report as a page, in the board's own look (`glass.mjs`) and order. It is
 * shown inside a chat, so it takes that theme's text, card and type where the
 * theme gives them, draws no background of its own, and runs no script.
 */
const CSS = `${TOKENS}${PARTS}
:root{--ink:var(--foreground,light-dark(#17202b,#eef3f8));--ink-2:var(--muted-foreground,light-dark(#4c5968,#aab8c7));--sheet:var(--card,light-dark(#ffffffc4,#1b2532d1));--edge:var(--rule);--type:var(--font-sans,system-ui,sans-serif);--show:var(--type);--round:var(--s5)}
body{margin:0;font:var(--t2)/1.5 var(--type);color:var(--ink);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
h1,h2,h3,p,ul,ol,dl,dd{margin:0;padding:0}ul,ol{list-style:none}
h1{font:600 var(--t5)/1.2 var(--show);letter-spacing:-.018em}h2{font:600 var(--t4)/1.3 var(--show);margin-bottom:var(--s3)}h3{font-size:var(--t3);font-weight:600;line-height:1.35}
main,section,.sheet,.meters{display:grid}main{gap:var(--s6)}section{gap:0}.sheet{padding:var(--s5);gap:var(--s4);align-content:start}
.soft,dt{color:var(--ink-2)}.words{display:flex;flex-wrap:wrap;align-items:center;gap:var(--s2)}
.hero{background:radial-gradient(30rem 16rem at 0% 0%,color-mix(in oklab,var(--waiting-2),transparent calc(100% - var(--w)*1%)),transparent 72%),radial-gradient(34rem 18rem at 100% 0%,color-mix(in oklab,var(--running-2),transparent calc(100% - var(--r)*1%)),transparent 72%),radial-gradient(34rem 14rem at 60% 110%,color-mix(in oklab,var(--done-2),transparent calc(100% - var(--d)*1%)),transparent 72%),var(--sheet)}
.meter{display:grid;gap:var(--s2)}.meter>p{display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 var(--s4)}.hero .cells{height:var(--s5)}
.cards{display:grid;gap:var(--s4);grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr))}
.effort header{display:grid;justify-items:start;gap:var(--s2)}.meters{gap:var(--s3)}
dl{display:grid;gap:var(--s2)}dl div{display:grid;grid-template-columns:3rem minmax(0,1fr);gap:var(--s2)}
.goal{position:relative;display:block}.goal u{position:absolute;top:calc(-1*var(--s1));bottom:calc(-1*var(--s1));width:2px;border-radius:2px;background:var(--ink)}
.state{color:var(--c);font-weight:600}
.list{gap:0}.list>li{padding-block:var(--s2);border-top:1px solid var(--rule)}.list>li:first-child{padding-top:0;border-top:0}.list>li:last-child{padding-bottom:0}.list b{font-weight:600}
.ask{background:linear-gradient(180deg,color-mix(in oklab,var(--waiting-2),transparent 80%),transparent 7rem),var(--sheet)}
.halt{background:linear-gradient(180deg,color-mix(in oklab,var(--stopped-2),transparent 84%),transparent 7rem),var(--sheet)}
.ask .chips{display:flex;flex-wrap:wrap;margin-block:var(--s2)}.ask .chip{white-space:normal}.ask .pick{color:var(--waiting);font-weight:600}
@media(max-width:560px){main{gap:var(--s5)}.sheet{padding:var(--s4)}}
@media print{.sheet{break-inside:avoid;box-shadow:none;border:1px solid var(--rule)}}`;

export function renderHtml(report) {
  const words = tally(report);
  const all = words.reduce((sum, [state]) => sum + (state === 'todo' ? report.unknown : report.counts[state]), 0);
  const share = (value) => Math.max(0, Math.min(100, value));
  const section = (title, body) => `<section><h2>${title}</h2>${body}</section>`;
  /** An amount: its name, what it comes to, and its cells, with a line at the target it has. */
  const meter = (name, amount, said, goal = null) => `<div class="meter"><p><span>${escape(name)}</span><span>${said}</span></p>${amount ? `<span class="goal">${cells([[amount[0], amount[1]]], amount[2], `${escape(name)}: ${Number(amount[1])} of ${Number(amount[2])}`, 40)}${goal === null ? '' : `<u style="left:${share(goal).toFixed(0)}%"></u>`}</span>` : ''}</div>`;
  const effort = (view) => {
    const at = view.state === 'done' ? STAGES.length : view.index;
    const said = [['Done', view.done], ['Now', view.now], ['Next', view.next]].filter(([, text]) => text).map(([label, text]) => `<div><dt>${label}</dt><dd>${escape(text)}</dd></div>`).join('');
    const meters = [
      view.checks.total ? meter('Checks', ['done', view.checks.ticked, view.checks.total], `<span class="soft">${view.checks.ticked} of ${view.checks.total}</span>`) : '',
      ...view.measures.map((item) => meter(item.name, item.percent ? [measureState(item), share(item.number), 100] : null, `<span class="state s-${measureState(item)}">${escape(measureWords(item))}</span>`, item.percent ? item.goal : null)),
      view.measure ? `<p class="soft">${escape(view.measure)}</p>` : '',
      worthSaying(view.output) ? `<p class="${view.output.over ? 'state s-waiting' : 'soft'}">Takes ${escape(view.output.words)}</p>` : '',
    ].join('');
    return `<li class="effort sheet"><header>${badge(view.state, view.state === 'done' ? view.word : `${view.label}, ${view.word}`)}<h3>${escape(view.title)}</h3></header>${track(view.state === 'todo' ? 'running' : view.state, at, STAGES, escape(view.label))}${said ? `<dl>${said}</dl>` : ''}${meters ? `<div class="meters">${meters}</div>` : ''}</li>`;
  };
  const row = (state, titles, text) => `<li>${titles.length ? `${titles.map(([own, title]) => `<b class="state s-${own}">${escape(title)}</b>`).join(', ')} ${escape(text)}` : `<span class="state s-${state}">${escape(text)}</span>`}</li>`;
  const asked = report.decisions.map((item) => {
    const recommended = (option) => option === item.recommend;
    return `<li><b>${escape(item.question)}</b>${named(report, item) ? ` <span class="soft">${escape(item.title)}</span>` : ''}${item.options.length ? `<p class="chips">${item.options.map((option) => `<span class="chip${recommended(option) ? ' pick' : ''}">${escape(option)}</span>`).join('')}</p>` : ''}${item.recommend ? `<p><span class="soft">I recommend:</span> ${escape(item.recommend)}</p>` : ''}</li>`;
  }).join('');
  const timer = timerWords(report);
  const light = `--w:${report.counts.waiting || report.decisions.length ? 40 : 0};--r:${report.counts.running ? 36 : 10};--d:${report.counts.done ? 30 : 8}`;
  return [
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${TITLES[report.kind]}</title><style>${CSS}</style><main>`,
    `<header class="hero sheet" style="${light}"><div><h1>${HEADINGS[report.kind]} ${TITLES[report.kind]} \u00b7 ${clock(report.at, report.at)}</h1><p class="soft">${escape(report.scope.title)}</p></div>`,
    ...report.visions.filter((vision) => vision.total).map((vision) => `<div class="meter">${meter(vision.title === report.scope.title ? 'Landed' : vision.title, ['done', vision.merged, vision.total], `${vision.merged} of ${vision.total}`)}${notStarted(vision) ? `<p class="soft">${escape(notStarted(vision))}</p>` : ''}</div>`),
    single(report) || !all ? '' : `<p class="words">${words.map(([state, said]) => badge(state, said)).join('')}${diskWords(report).map((said) => `<span class="soft">${said}</span>`).join('')}</p>`,
    '</header>',
    section(`${HEADINGS.needs} Needs you`, asked ? `<ol class="ask sheet list">${asked}</ol>` : '<p class="soft">Nothing needs you.</p>'),
    ...(report.resume.length ? [section(`${HEADINGS.resume} Stopped threads`, `<ul class="halt sheet list">${report.resume.map((item) => row('stopped', [['stopped', item.title]], `${item.why}; ${item.text}`)).join('')}</ul>`)] : []),
    report.since === null ? `<p class="soft">${sinceWords(report)}.</p>` : section(sinceWords(report), report.changes.length ? `<ul class="sheet list">${grouped(report).map(({ state, titles, text }) => row(state, titles, text)).join('')}</ul>` : ''),
    ...(drawn(report).length ? [section(single(report) ? 'The effort' : 'Open efforts', `<ul class="cards">${drawn(report).map(effort).join('')}</ul>`)] : []),
    ...(timer ? [`<p class="soft">${escape(timer)}</p>`] : []),
    '</main></html>', '',
  ].join('\n');
}

/** What the agent does after the report, apart from it: the page to show, whom to wake, what to launch, what the project adds, the timer. */
function stepsOf(report, page, added = []) {
  const of = (act) => report.resume.filter((item) => item.act === act).map((item) => item.name);
  const lines = [`show: ${page ? 'the page below where your runtime can show one, else ' : ''}the report above, copied line by line; what you did comes after it`];
  // By its path a page costs nothing; read and written out again, it costs its whole length twice.
  if (page) lines.push(`page: ${page} (pass it by its path, unread; only where that is refused, print it with --html and pass the text)`);
  const landed = report.changes.filter((change) => change.state === 'done' && change.name).map((change) => change.name);
  if (report.kind === 'heartbeat' && report.scope.type === 'vision' && landed.length) lines.push(`relay: ${landed.join(', ')} landed; tell the open efforts it touches to take the default branch in`);
  if (of('wake').length) lines.push(`wake: ${of('wake').join(', ')} (only a thread you launched; read its state again first)`);
  if (of('self').length) lines.push('carry on: this effort is yours');
  if ([...of('offer'), ...of('leave')].length) lines.push(`wake only on the human's word: ${[...of('offer'), ...of('leave')].join(', ')}`);
  if (report.kind === 'heartbeat' && report.scope.type !== 'all' && report.ready.length) lines.push(`launch: ${report.ready.join(', ')}`);
  if (report.large.length) lines.push(`disk: tell ${report.large.join(', ')} to remove the build output it no longer needs`);
  if (report.output?.failed.length) lines.push(`a trim failed: ${report.output.failed.join('; ')}`);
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
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } }).trim();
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
  const output = flags.beat === true ? tendOutput(board.repo, efforts, { all: board.efforts }) : null;
  const kept = catchupRecord(aep, key);
  const now = Date.now();
  const since = beforeOf(kept?.[flags.beat === true ? 'beat' : 'catchup'], now)?.at ?? null;
  const notes = notesOf(aep, efforts);
  const told = efforts.map((effort) => ({ ...effort, told: toldOf(effort, { repo: board.repo, base, note: notes[effort.effort], since, now }) }));
  const { record, ...report } = reportOf({
    scope: { type: scope.type, name: scope.name, title: scope.title }, efforts: told, merged, visions, free: board.disk?.free_gb ?? null, output, input,
    beat: flags.beat === true, heartbeat, record: kept, now,
  });
  const file = catchupFile(aep, key);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(record, null, 1)}\n`, 'utf8');
  const page = report.quiet ? null : file.replace(/\.json$/, '.html');
  const html = page ? renderHtml(report) : '';
  const markdown = renderMarkdown(report);
  if (page) fs.writeFileSync(page, withWords(html, markdown), 'utf8');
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
