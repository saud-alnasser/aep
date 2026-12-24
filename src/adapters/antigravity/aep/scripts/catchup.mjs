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
// loads nothing, written to `.aep/scratch/catchup/` in the main checkout. With
// `--html` that page is printed in place of the Markdown, short enough to write
// out where a runtime takes no path.
// `--beat` is a heartbeat's: it has its own "since", says in one line that
// nothing changed, and ends with what its thread does next: whom to wake, and
// what becomes of the timer. This script wakes nobody. Run again within five
// minutes it compares with the same earlier report, so a retry says the same.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { boardFor, detectRuntime, knownBase, nearPairs, outputWords, refusedOf, tendOutput, locate, withLock } from './aep.mjs';
import { circleIn } from './waits.mjs';
import { mapOf, notesOf } from './board.mjs';
import { escape } from './board-render.mjs';
import { SHORT, bar, chatPage, road, withWords } from './glass.mjs';
import { howToShow, opensAlone, writtenPage } from './look.mjs';
import { laterLines } from './later.mjs';
import { dueToShow } from './shown.mjs';
import { runElsewhere } from './launch.mjs';
import { draw } from './sketches.mjs';
import { STAGES, aepHome, catchupFile, catchupRecord, heartbeatOf, settingsOf, spanWords } from './contract.mjs';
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
  if (['stopped', 'failed'].includes(thread) || late || (thread === 'ended' && !asks && !effort.wait)) {
    const why = said.why || { limit: 'a usage limit', human: 'by you', error: 'an error' }[said.by] || (thread === 'ended' ? 'its turn ended before the work did' : null);
    const when = limit ? `, ${limit > now ? 'resets' : 'reset'} ${clock(limit, now)}` : '';
    return { state: 'stopped', word: `${thread === 'failed' ? 'failed' : 'stopped'}${why ? `: ${why}` : ''}${when}` };
  }
  // A limit or a check it waits for decides when to look again; what it asks is listed beside it.
  const elsewhere = thread === 'waiting' && said.by !== 'human' && (said.by === 'limit' || said.why);
  if (asks && thread !== 'running' && !elsewhere) return { state: 'waiting', word: 'needs you', waits: 'you' };
  // Asleep until another effort lands: its thread ended its turn on purpose, and nothing is to be done for it before.
  if (effort.wait && thread !== 'running') {
    const on = (list) => list.map((name) => nameOf({ effort: name }).split(' ')[0]).join(', ');
    return effort.wait.over
      ? { state: 'waiting', word: `${on(effort.wait.landed)} landed, so it goes on`, waits: 'other', due: true }
      : { state: 'waiting', word: `waiting for ${on([...effort.wait.left, ...effort.wait.gone])}`, waits: 'other', asleep: true };
  }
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
      measure: view.measure, state: view.unknown ? null : view.state, asks: view.asks, ...(view.time?.set ? { time: view.time.set, ...(view.time.why ? { why: view.time.why } : {}) } : {}), ...(view.output?.over ? { over: true } : {}),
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
    now: note && !note.over && !landing ? `${short(note.text)} (${clock(note.at, now)})` : null,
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
    if (was.time && now.time && was.time !== now.time) parts.push(`time ${spanWords(was.time)} \u2192 ${spanWords(now.time)}${now.why ? ` (${now.why})` : ''}`);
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

/**
 * The efforts asleep until others land: `due` may go on, `stuck` waits for
 * what will never land, in a circle, or for a thread that is down, and `hub` is the one
 * effort every other open one waits for, which is where a large wait shows.
 */
function sleepersOf(efforts, views) {
  const waits = efforts.filter((effort) => effort.wait);
  const view = (name) => views.find((item) => item.name === name);
  const down = (name) => view(name)?.state === 'stopped';
  const asleep = waits.filter((effort) => view(effort.effort)?.asleep);
  const open = views.filter((item) => item.state !== 'done');
  const hub = open.find((item) => asleep.length > 1 && asleep.length === open.length - 1 && asleep.every((effort) => effort.wait.left.includes(item.name)));
  const list = waits.map((effort) => ({ effort: effort.effort, left: effort.wait.left }));
  const circle = list.map((item) => circleIn(list, item.effort, item.left)).find(Boolean) ?? null;
  return {
    circle,
    due: waits.filter((effort) => view(effort.effort)?.due).map((effort) => ({ name: effort.effort, message: effort.wait.message, plain: effort.wait.plain ?? effort.wait.message })),
    stuck: waits.map((effort) => ({ name: effort.effort, gone: effort.wait.gone, down: effort.wait.left.filter(down) })).filter((item) => item.gone.length || item.down.length),
    hub: hub ? { name: hub.name, title: hub.title, waits: asleep.map((effort) => ({ name: effort.effort, needs: effort.wait.needs })) } : null,
  };
}

/** What becomes of the timer after this beat. */
function timerFor({ efforts, views, scope, visions, heartbeat, resume, ready, last, now }) {
  const open = views.filter((view) => view.state !== 'done');
  // One armed before, by an older release or in another app, is ended once.
  if (heartbeat.told) return ['keep', 'once', 'pause'].includes(last?.timer) ? { act: 'remove', why: 'its app says when a thread stops' } : null;
  if (!heartbeat.minutes) return { act: 'remove', why: 'it is off here' };
  if (!open.length) {
    const [vision] = visions;
    if (scope.type === 'effort' || (vision?.total > 0 && vision.merged === vision.total)) return { act: 'remove', why: `${scope.title} has landed` };
    return ready.length ? { act: 'keep' } : { act: 'pause', why: 'nothing runs' };
  }
  if (ready.length || open.some((view) => view.state === 'running' || view.unknown || view.due || (view.waits === 'other' && !view.until && !view.asleep)) || resume.some((item) => ['wake', 'self'].includes(item.act))) return { act: 'keep' };
  // A person may merge it anywhere, and then only a beat finds that the sleeper may go on.
  const merges = open.filter((view) => view.word === READY).map((view) => view.name);
  const sleeper = efforts.find((effort) => effort.wait?.left.some((name) => merges.includes(name)));
  if (sleeper) return { act: 'keep', why: `${sleeper.effort} sleeps until ${sleeper.wait.left.find((name) => merges.includes(name))} is merged` };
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
 * merged, total, ready, later, threads }`; `output` is what `tendOutput` measured;
 * `record` is what the last reports left.
 */
export function reportOf({ scope, efforts, merged = [], visions = [], free = null, output = null, input = {}, beat = false, heartbeat, record = null, near = [], long = null, now = Date.now() }) {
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
      time: effort.time ?? null, output: output?.efforts[effort.effort] ?? null, asks: effort.landed ? [] : asksOf(effort), done: said?.done?.trim() || effort.told?.done || null, now: said?.now?.trim() || (effort.wait && !effort.wait.over ? `asleep, since it needs ${effort.wait.needs}` : null) || (said?.thread === 'running' && said.why?.trim()) || (said?.thread === 'waiting' && said.why ? null : effort.told?.now) || null, next: said?.next?.trim() || effort.wait?.then || effort.told?.next || null,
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
  const facts = { ...factsOf(views, merged, (input.decisions ?? []).map((item) => item.question.trim())), ...(near.length ? { near: near.map((pair) => pair.efforts.join(' ')) } : {}) };
  const changes = before ? changesOf(before.facts, facts, Object.fromEntries(views.map((view) => [view.name, view.output?.words]))) : [];
  const called = new Map(views.map((view) => [view.name, view.title]));
  for (const item of [...changes, ...decisions]) item.title = called.get(item.name ?? item.effort) ?? (item.name || item.effort ? nameOf({ effort: item.name ?? item.effort }) : null);
  const ready = visions.flatMap((vision) => vision.ready);
  // What waits for the human, or was stopped by them, runs nothing, so it holds no place; one whose state is not known does.
  const left = new Set(resume.filter((item) => item.act === 'leave').map((item) => item.name));
  const threads = scope.type === 'vision' ? visions[0]?.threads ?? null : null;
  const busy = views.filter((view) => view.state !== 'done' && view.waits !== 'you' && !view.asleep && !left.has(view.name)).length;
  const room = threads === null ? ready.length : Math.max(0, threads - busy);
  const sleep = sleepersOf(efforts, views);
  const counts = Object.fromEntries(Object.keys(STATES).map((state) => [state, views.filter((view) => view.state === state && !view.unknown).length]));
  let timer = beat ? timerFor({ efforts, views, scope, visions, heartbeat, resume, ready, last, now }) : null;
  // A timer that was paused, or held one wake-up, has no interval to keep.
  const was = !last ? null : now - last.at < SAME_MS && !['pause', 'once'].includes(last.timer) ? last.was ?? null : last.timer ?? null;
  if (timer?.act === 'keep' && ['pause', 'once'].includes(was)) timer = { act: 'set', why: was === 'once' ? 'it held one wake-up' : 'it was paused' };
  return {
    kind: beat ? 'heartbeat' : 'catchup', at: now, since: before?.at ?? null,
    quiet: beat && Boolean(before) && !changes.length && heartbeat.report !== 'always' && !resume.some((item) => item.act === 'wake') && !sleep.due.length,
    sleep, wake, near: near.filter((pair) => !before?.facts.near?.includes(pair.efforts.join(' '))), long,
    scope, free, output, counts, unknown: views.filter((view) => view.unknown).length,
    large: views.filter((view) => view.output?.over && !before?.facts.efforts[view.name]?.over).map((view) => view.name),
    changes, efforts: views, visions, decisions, resume, ready, room, threads, busy, timer,
    record: { ...(record ?? {}), [kind]: { at: now, facts, before, ...(timer ? { every: heartbeat.every, timer: timer.act === 'set' ? 'keep' : timer.act, was, ...(timer.at ? { until: new Date(timer.at).toISOString() } : {}) } : {}) } },
  };
}

// --- drawn ---------------------------------------------------------------------------------

const TITLES = { heartbeat: 'Heartbeat', catchup: 'Catch-up' };

const wordOf = (state) => (state === 'done' ? 'landed' : STATES[state].word);
/** `2 running`, `1 needs you`: each state with any, as `[state, words, tone, how many]`. */
function tally(report) {
  // What waits for the human is said as its card says it, apart from what waits for anything else.
  const yours = report.efforts.filter((view) => view.state === 'waiting' && view.waits === 'you' && !view.unknown).length;
  const parts = ['done', 'running', 'yours', 'waiting', 'stopped'].map((state) => {
    const n = state === 'yours' ? yours : report.counts[state] - (state === 'waiting' ? yours : 0);
    return n ? [state === 'yours' ? 'waiting' : state, state === 'yours' ? `${n} ${n === 1 ? 'needs' : 'need'} you` : `${n} ${wordOf(state)}`, state === 'yours' ? 'y' : state === 'waiting' ? 'n' : SHORT[state], n] : null;
  }).filter(Boolean);
  if (report.unknown) parts.push(['todo', `${report.unknown} with the thread state unknown`, 'n', report.unknown]);
  return parts.length ? parts : [['todo', 'nothing open', 'n', 0]];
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
const measureState = (item) => (item.met === null ? 'todo' : item.met ? 'done' : 'running');
/** `95%, at least 90%, met · nightly 12-20`: the number, its target, the run it came from. */
function measureWords(item) {
  const against = item.target ? `, ${item.kind} ${item.target}${item.met === null ? '' : item.met ? ', met' : ', not met'}` : ', no target';
  return `${item.value}${against} \u00b7 ${item.run ?? 'its run is not named'}`;
}
/** What of a vision has not started; how many wait for others is in the picture, where there is one. */
const notStarted = (vision, drawn = false) => [
  vision.ready.length ? `${vision.ready.length} ready to start: ${vision.ready.join(', ')}` : null,
  vision.later && !drawn ? `${vision.later} waiting for others` : null,
].filter(Boolean).join(', ');
function timerWords(report) {
  const { act, why, at } = report.timer ?? {};
  if (act === 'pause') return `The heartbeat pauses: ${why}. It starts again with the work.`;
  if (act === 'once') return `The heartbeat waits until ${clock(at, report.at)}: ${why}.`;
  return act === 'remove' ? `The heartbeat ends: ${why}.` : null;
}
const hubWords = (report) => `Every other open effort waits for ${report.sleep.hub.title}`;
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

/** Past this many open efforts, those that need nothing from the human say only their stage and what they do now, after the others. One that runs may still have asked. */
const MANY = 6;
const HEAD_BRIEF = 'Need nothing from you';
const inBrief = (report, view) => drawn(report).length > MANY && ['b', 'n'].includes(toneOf(view)) && !view.output?.over && !report.decisions.some((item) => item.effort === view.name);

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
  if (report.sleep.hub) out.push(`${hubWords(report)}.`, '');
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
  const brief = drawn(report).filter((view) => inBrief(report, view));
  for (const view of drawn(report).filter((item) => !brief.includes(item))) {
    out.push(`${sub} ${view.title}`, '', `- ${inMarkdown(stageBar(view.index, view.state))} ${view.label} \u00b7 **${view.word}**`);
    if (view.checks.total) out.push(`- ${bar(view.checks.ticked, view.checks.total)} ${view.checks.ticked} of ${plural(view.checks.total, 'check')}`);
    for (const item of view.measures) out.push(`- ${item.percent ? `${bar(item.number, 100)} ` : ''}${item.name} ${measureWords(item)}`);
    if (view.measure) out.push(`- ${view.measure}`);
    if (view.time) out.push(`- **Time:** ${view.time.words}`);
    if (worthSaying(view.output)) out.push(`- Takes ${view.output.words}`);
    for (const [label, text] of [['Done', view.done], ['Now', view.now], ['Next', view.next]]) if (text) out.push(`- **${label}:** ${text}`);
    out.push('');
  }
  if (brief.length) out.push(`${sub} ${HEAD_BRIEF}`, '', ...brief.map((view) => `- ${inMarkdown(stageBar(view.index, view.state))} ${view.label} \u00b7 **${view.title}** ${view.word}${view.now ? `: ${view.now}` : ''}`));
  while (out.at(-1) === '') out.pop();
  if (timer) out.push('', timer);
  return out.join('\n');
}

/** The letter of what a report draws: amber is what waits for the human, so what waits for anything else has no colour. */
const toneOf = (view) => (view.state === 'waiting' && view.waits !== 'you' ? 'n' : SHORT[view.state]);

/**
 * The report as a page, in the look of every chat page (`chatPage` in
 * `glass.mjs`). It is shown inside a chat, whose agent may have to write it out
 * (`writtenPage` in `look.mjs`), so it is short: it draws no background of its own, and runs no script.
 * All of it is in the open: what needs the human stands first, and each effort
 * says what is done, what it is at and what comes next, one under the other.
 */
export const renderHtml = (report) => chatPage(pageOf(report));

/** What that page is made of: `{ title, body }`. */
export function pageOf(report) {
  const soft = (text) => `<small>${text}</small>`;
  const mark = (tone, text) => `<u class="${tone}">${escape(capital(text))}</u>`;
  const line = (name, said) => `<p class="w"><span>${escape(name)}</span>${said}</p>`;
  const section = (title, body) => `<section><h2>${title}</h2>${body}</section>`;
  const card = (tone, rows) => `<div class="s ${tone}">${rows.map((row) => `<div>${row}</div>`).join('')}</div>`;
  const amount = (name, done, of) => `${line(name, soft(`<b>${Number(done)}</b> of ${Number(of)}`))}${bar(done, of, `${escape(name)}: ${Number(done)} of ${Number(of)}`, { most: 40 })}`;
  // What needs the human first, then what stopped, then what runs by itself.
  const order = ['y', 'r', 'b', 'n', 'g'];
  const shown = [...drawn(report)].sort((a, b) => order.indexOf(toneOf(a)) - order.indexOf(toneOf(b)));
  const stage = (view, head = '<span>Stage</span>') => {
    const state = view.state === 'done' ? 'g' : ['todo', 'waiting'].includes(view.state) && toneOf(view) === 'n' ? 'b' : toneOf(view);
    const at = view.state === 'done' ? STAGES.length : view.index;
    return `<div class="${state}"><div class="w">${head}<b>${escape(view.label)}</b></div>${bar(at, STAGES.length, `stage ${Math.min(at + 1, STAGES.length)} of ${STAGES.length}: ${escape(view.label)}`, { here: 1 })}</div>`;
  };
  const effort = (view) => {
    const steps = [['g', 'Done', view.done], ['b', 'Now', view.now], ['', 'Next', view.next]].filter(([, , text]) => text);
    return `<div class="s ${toneOf(view)}">${[
      `${mark(toneOf(view), view.word)}<h3>${escape(view.title)}</h3>`,
      stage(view),
      view.checks.total ? `<div>${amount('Checks', view.checks.ticked, view.checks.total)}</div>` : '',
      ...view.measures.map((item) => {
        const own = Math.max(0, Math.min(100, item.number));
        return `<div class="${SHORT[measureState(item)]}">${line(item.name, `<b>${escape(measureWords(item))}</b>`)}${item.percent ? bar(0, 100, `${escape(item.name)}: ${own} of 100`, { here: own, goal: item.goal, most: 40 }) : ''}</div>`;
      }),
      view.measure ? `<p>${soft(escape(view.measure))}</p>` : '',
      view.time ? line('Time', soft(escape(view.time.words))) : '',
      worthSaying(view.output) ? `<p class="${view.output.over ? 'r' : 'n'}"><b class="t">Takes ${escape(view.output.words)}</b></p>` : '',
      steps.length ? `<ol class="rail">${steps.map(([tone, label, text]) => `<li${tone ? ` class="${tone}"` : ''}>${soft(label)}<span>${escape(capital(text))}</span></li>`).join('')}</ol>` : '',
    ].join('')}</div>`;
  };
  const brief = shown.filter((view) => inBrief(report, view));
  const whole = shown.filter((view) => !brief.includes(view));
  const efforts = `<div class="k even">${whole.map(effort).join('')}</div>`;
  // The state is said once for all that share it; each says its stage and what it does now.
  const words = [...new Set(brief.map((view) => view.word))];
  const rest = `<div class="s n">${words.map((word) => {
    const all = brief.filter((view) => view.word === word);
    return `<div class="${toneOf(all[0])}">${mark(toneOf(all[0]), word)}<div class="k">${all.map((view) => `<div>${stage(view, `<h3>${escape(view.title)}</h3>`)}${view.now ? soft(escape(capital(view.now))) : ''}</div>`).join('')}</div></div>`;
  }).join('')}</div>`;
  // Where all of it stands, as one picture; one effort's report has its own bar.
  const visions = report.visions.filter((vision) => vision.total);
  const sum = (count) => visions.reduce((total, vision) => total + count(vision), 0);
  const picture = single(report) || !shown.length ? '' : road({
    picture: draw, stages: STAGES, next: sum((vision) => vision.ready.length + vision.later), landed: visions.length ? sum((vision) => vision.merged) : report.counts.done,
    efforts: shown.map((view) => {
      const [, id, name] = /^(#\d+)? ?(?:\u00b7 )?(.*)$/s.exec(view.title);
      return { at: view.index, tone: toneOf(view), id: escape(id ?? name), name: '', word: escape(view.word.split(':')[0]) };
    }),
  });
  const row = (tone, titles, text) => (titles.length ? `${titles.map(([own, title]) => `<b class="t ${SHORT[own]}">${escape(title)}</b>`).join(', ')} ${escape(text)}` : `<span class="t ${tone}">${escape(text)}</span>`);
  const asked = report.decisions.map((item) => [
    `<p><b>${escape(item.question)}</b>${named(report, item) ? ` ${soft(escape(item.title))}` : ''}</p>`,
    item.options.length ? `<ol class="picks">${item.options.map((option) => `<li>${escape(option)}${option === item.recommend ? ` ${mark('y', 'I recommend')}` : ''}</li>`).join('')}</ol>` : '',
    item.recommend && !item.options.includes(item.recommend) ? `<p>${soft('I recommend')} ${escape(item.recommend)}</p>` : '',
  ].join(''));
  const timer = timerWords(report);
  const yours = report.efforts.some((view) => toneOf(view) === 'y');
  const lead = report.counts.stopped ? 'r' : report.decisions.length || yours ? 'y' : report.counts.running ? 'b' : 'g';
  return {
    title: TITLES[report.kind],
    body: [
      `<header class="s ${lead}"><h1>${HEADINGS[report.kind]} ${TITLES[report.kind]} \u00b7 ${clock(report.at, report.at)}</h1><p>${escape(report.scope.title)}</p>`,
      picture,
      ...visions.map((vision) => `<div>${amount(vision.title === report.scope.title ? 'Landed' : vision.title, vision.merged, vision.total)}${notStarted(vision, Boolean(picture)) ? `<p>${soft(escape(capital(notStarted(vision, Boolean(picture)))))}</p>` : ''}</div>`),
      report.sleep.hub ? `<p class="y"><b class="t">${escape(hubWords(report))}</b></p>` : '',
      single(report) || !diskWords(report).length ? '' : `<p>${diskWords(report).map((said) => soft(escape(said))).join(' \u00b7 ')}</p>`,
      '</header>',
      section(`${HEADINGS.needs} Needs you`, asked.length ? card('y', asked) : '<p>Nothing needs you.</p>'),
      ...(report.resume.length ? [section(`${HEADINGS.resume} Stopped threads`, card('r', report.resume.map((item) => row('r', [['stopped', item.title]], `${item.why}; ${item.text}`))))] : []),
      report.since === null ? `<p>${soft(`${sinceWords(report)}.`)}</p>` : section(sinceWords(report), report.changes.length ? card('n', grouped(report).map(({ state, titles, text }) => row(SHORT[state], titles, text))) : ''),
      ...(whole.length ? [section(single(report) ? 'The effort' : 'Open efforts', efforts)] : []),
      ...(brief.length ? [section(HEAD_BRIEF, rest)] : []),
      ...(timer ? [`<p>${soft(escape(timer))}</p>`] : []),
    ].join('\n'),
  };
}

/** What the agent does after the report, apart from it: the page to show, whom to wake, what to launch, what the project adds, the timer. */
function stepsOf(report, page, added = [], written = false, alone = null) {
  const of = (act) => report.resume.filter((item) => item.act === act).map((item) => item.name);
  const lines = [`${page ? howToShow(page, { written, ...alone }) : 'show: the report above, copied line by line.'} What you did comes after it.`];
  const landed = report.changes.filter((change) => change.state === 'done' && change.name).map((change) => change.name);
  const { due, stuck, hub, circle } = report.sleep;
  if (report.scope.type === 'effort' && due.length) lines.push(`go on: ${due[0].plain}`);
  else for (const item of due) lines.push(report.kind === 'heartbeat' && report.wake !== 'off' ? `wake: ${item.name}, whose wait is over, unless it runs already; send it, word for word: ${item.message}` : `its wait is over: ${item.name}; on the human's word, send it: ${item.message}`);
  if (circle) lines.push(`a circle: ${circle.join(' waits for ')}, so none goes on. Have one copy in what it needs, cut that loose to land first, or do it after, then aep wait ${circle[0]} --done`);
  for (const item of stuck) lines.push(`stuck: ${item.name} waits for ${[...item.gone.map((name) => `${name}, which is neither open nor landed`), ...item.down.map((name) => `${name}, whose thread is down`)].join(' and ')}: see to that one first, or have it wait no longer (aep wait ${item.name} --done)`);
  if (hub) lines.push(`one holds all: every other open effort waits for ${hub.name}. Ask of each whether what it needs can be copied in, cut loose and landed first, or done after as a follow-up: ${hub.waits.map((item) => `${item.name} (${item.needs})`).join('; ')}`);
  for (const pair of report.near) lines.push(`nearly the same work: ${pair.efforts.join(' and ')} both change ${pair.shared.length} of the smaller one's ${pair.of} files (${pair.shared.slice(0, 5).join(', ')}${pair.shared.length > 5 ? ', \u2026' : ''}). Read both specs, then decide: one takes it, or one waits for the other. Efforts that share a few files need nothing: whoever lands second merges`);
  if (report.kind === 'heartbeat' && report.scope.type === 'vision' && landed.length) lines.push(`relay: ${landed.join(', ')} landed; tell an open effort only where it needs what landed, and the rest take it in when they land`);
  if (of('wake').length) lines.push(`wake: ${of('wake').join(', ')} (only a thread you launched; read its state again first)`);
  if (of('self').length) lines.push('carry on: this effort is yours');
  if ([...of('offer'), ...of('leave')].length) lines.push(`wake only on the human's word: ${[...of('offer'), ...of('leave')].join(', ')}`);
  if (report.kind === 'heartbeat' && report.scope.type !== 'all' && report.ready.length) {
    const [now, held] = [report.ready.slice(0, report.room), report.ready.slice(report.room)];
    if (now.length) lines.push(`launch: ${now.join(', ')}`);
    if (held.length) lines.push(`hold until a thread ends: ${held.join(', ')} (vision-threads allows ${report.threads} at once, and ${report.busy + now.length} will be running)`);
  }
  if (report.long?.due) lines.push(`long tests: due, since work landed after they last passed. Run aep long --base in the background; what it says when it fails is what to do`);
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

/**
 * What the human's yes does not cover yet, in one place, so a vision asks once:
 * for its efforts, for open ones that belong to nobody, for what the runtime
 * refused; and what merged work left for the human to try.
 */
export function permissionsOf(scope, board, efforts, aep) {
  if (scope.type !== 'vision') return [];
  const lines = [];
  const { slug, merge } = scope.vision;
  const without = efforts.filter((effort) => !effort.merges).map((effort) => effort.effort);
  if (without.length && merge !== 'auto') lines.push(`permissions: ${without.join(', ')} may not merge without the human: ask once for all of them, aep grants ${slug}`);
  const loose = board.efforts.filter((effort) => !effort.vision && !effort.merges).map((effort) => effort.effort);
  if (loose.length) lines.push(`permissions: ${loose.join(', ')} belong${loose.length > 1 ? '' : 's'} to no vision and wait${loose.length > 1 ? '' : 's'} for the human's own yes; one that is part of this vision: aep open <effort> --vision ${slug}`);
  const refused = efforts.map((effort) => [effort.effort, refusedOf(aep, effort.effort).length]).filter(([, times]) => times);
  if (refused.length) lines.push(`permissions: the runtime refused calls of ${refused.map(([effort, times]) => `${effort} (${times})`).join(', ')} this week; aep grants <effort> lists them, for the same question`);
  if (board.to_try?.length) lines.push(`to try: tell the human once what merged work left for them: ${board.to_try.map((item) => `${item.effort}: ${item.checks.join('; ')}`).join('. ')}`);
  return lines;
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
export function scopeOf(board, landed, name, surface) {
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
  // Moved to another app, its old thread's timer may beat on: it must start and wake nobody.
  const elsewhere = flags.beat === true && scope.type === 'vision' ? runElsewhere(path.join(aep, 'scratch'), scope.name) : null;
  if (elsewhere) return { code: 0, output: { elsewhere, text: `${elsewhere}\n`, summary: elsewhere } };
  const efforts = board.efforts.filter((effort) => scope.type === 'all' || (scope.type === 'vision' ? effort.vision === scope.name : effort.effort === scope.name));
  const merged = scope.type === 'vision' ? (scope.vision.merged ?? []).filter((effort) => !open.includes(effort)) : scope.type === 'effort' ? landed.filter((effort) => effort === scope.name) : landed;
  const problems = inputProblems(input, [...efforts.map((effort) => effort.effort), ...merged]);
  if (problems.length) return stop(`--input: ${problems.join('; ')}`);
  const all = settingsOf(aep);
  const heartbeat = (scope.type === 'vision' ? scope.vision.beat : efforts[0]?.beat) ?? heartbeatOf(undefined, { settings: all.fields.heartbeat, mine: all.ownHeartbeat, on: scope.type !== 'effort' });
  if (flags.timer === true) {
    if (scope.type === 'all') return stop('a timer beats for one vision or one effort: name it');
    if (!heartbeat?.minutes) return stop(`the heartbeat of ${scope.title} is off: set heartbeat: in .aep/settings.local.md for a vision, in its spec for an effort`);
    const timer = timerOf(scope, heartbeat);
    return { code: 0, output: { ...timer, text: `title: ${timer.title}\nevery: ${timer.every} (${timer.everyMs} ms)\nmessage, word for word:\n\n${timer.message}\n`, summary: `the timer of ${scope.title}` } };
  }
  const visions = (scope.type === 'vision' ? [scope.vision] : scope.type === 'all' ? board.visions : []).map((vision) => {
    const rows = mapOf(vision, board.efforts, landed);
    const beside = [...merged.filter((effort) => (vision.merged ?? []).includes(effort)), ...(vision.open ?? [])].filter((effort) => !rows.some((row) => row.effort === effort));
    return {
      slug: vision.slug, title: vision.name, total: rows.length + beside.length,
      merged: rows.filter((row) => row.state === 'merged').length + beside.filter((effort) => merged.includes(effort)).length,
      ready: rows.filter((row) => row.state === 'ready' && row.slug).map((row) => row.slug), later: rows.filter((row) => row.state === 'blocked').length, threads: vision.threads ?? null,
    };
  });
  const key = scope.type === 'all' ? 'all' : `${scope.type}.${scope.name}`;
  const output = flags.beat === true ? tendOutput(board.repo, efforts, { all: board.efforts }) : null;
  const kept = catchupRecord(aep, key);
  const now = Date.now();
  const since = beforeOf(kept?.[flags.beat === true ? 'beat' : 'catchup'], now)?.at ?? null;
  const notes = notesOf(aep, efforts, { repo: board.repo, base });
  const told = efforts.map((effort) => ({ ...effort, told: toldOf(effort, { repo: board.repo, base, note: notes[effort.effort], since, now }) }));
  const { record, ...report } = reportOf({
    scope: { type: scope.type, name: scope.name, title: scope.title }, efforts: told, merged, visions, free: board.disk?.free_gb ?? null, output, input,
    beat: flags.beat === true, heartbeat, record: kept, near: scope.type === 'effort' ? [] : nearPairs(board.repo, efforts), long: scope.type === 'effort' ? null : board.long, now,
  });
  const file = catchupFile(aep, key);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(record, null, 1)}\n`, 'utf8');
  const page = report.quiet ? null : file.replace(/\.json$/, '.html');
  const parts = page ? pageOf(report) : null;
  const alone = opensAlone(detectRuntime()?.name);
  const written = page && flags.html === true ? writtenPage(parts, all.fields.pages, alone) : null;
  const markdown = renderMarkdown(report);
  if (page) fs.writeFileSync(page, withWords(chatPage(parts, { alone }), markdown), 'utf8');
  const steps = stepsOf(report, page, addedTo(scope, aep, scope.type === 'vision' ? path.join(aep, 'visions', `${scope.name}.md`) : efforts[0]?.surface && path.join(efforts[0].surface, ...rel.split('/'), 'efforts', scope.name, 'spec.md')), Boolean(written), { alone, title: page ? `${parts.title}${scope.type === 'all' ? '' : ` · ${scope.title}`}` : '', project: path.basename(board.repo) });
  const over = efforts.filter(({ effort, status }) => notes[effort]?.over && status !== 'implemented' && !['why', 'now'].some((key) => input.efforts?.[effort]?.[key]));
  if (over.length) steps.push(`left out, as no longer true: ${over.map(({ effort }) => `the note of ${effort} (${notes[effort].over})`).join(', ')}. Say what each does now, as its why in the JSON or once with: aep note ${over[0].effort} "<what it does now>"`);
  const ready = scope.type === 'effort' ? [] : (board.prototypes ?? []).filter((item) => item.status === 'ready');
  if (ready.length) steps.push(`to try: ${ready.map((item) => `${item.name}: ${item.try}`).join('. ')}. Where you have not asked yet: what they liked, what they did not, and whether to change it, drop it or build it (skills/prototype)`);
  const unseen = scope.type === 'effort' ? null : dueToShow((board.visions ?? []).filter((vision) => scope.type !== 'vision' || vision.slug === scope.name), aep);
  if (unseen) steps.push(unseen);
  if (report.kind === 'heartbeat') steps.push(...permissionsOf(scope, board, efforts, aep));
  if (!report.quiet) steps.push(...laterLines(aep, `catchup ${key}`, { lock: (act) => withLock(locate(aep), act, { patience: 1000 }) }));
  return {
    code: 0,
    output: {
      ...report, page, markdown, steps,
      // The page and the Markdown say the same, so only the one asked for is printed.
      text: `${written ? '' : `${markdown}\n\n`}--- for you, not for the report ---\n${steps.join('\n')}\n${written ? `\n--- the page ---\n${written}` : ''}`,
      summary: report.quiet ? 'nothing changed' : `${TITLES[report.kind].toLowerCase()} on ${scope.title}`,
    },
  };
}
