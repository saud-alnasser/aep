// The board's render code: the view `board.mjs` builds, as one HTML page. It
// reads nothing. Every value it places is escaped or made a number, except a
// project hook section's `html`, the project's own markup.
//
// A person reads down: what needs them, what is moving, what comes next, what
// landed. It is drawn like every page of AEP's, as `/aep:explain` has it: each
// part has a heading and one line that says what it shows, a state is a shape and
// its word in the one colour it has everywhere, and nothing waits behind a press.
// The material is `glass.mjs`'s, the drawings `sketches.mjs`'s.

import { LENS, LINES, PARTS, ROAD, SHORT, SKY, TOKENS, badge, cells, road, sky, track, withWords, wordsIn } from './glass.mjs';
import { sketch } from './sketches.mjs';
import { nameOf, STATES } from './style.mjs';

/** A key's own value in a JSON object, never one it inherits. */
const own = (object, key) => (object && Object.prototype.hasOwnProperty.call(object, key) ? object[key] : undefined);

/** A time as its local `YYYY-MM-DD`. */
function dayOf(at) {
  const date = new Date(at);
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Escapes text for HTML and SVG. */
function escape(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/**
 * A link's target where it is safe to keep: http, https or mailto, or a
 * relative path (`/`, `#`, `./`, `../`, or a plain path segment). Anything with
 * a control character or a space is refused, since a browser strips those
 * ahead of a scheme and `\x01javascript:` would run.
 */
function safeHref(href) {
  if (/[\u0000-\u0020\u007f-\u009f]/.test(href)) return null;
  if (/^(https?:\/\/|mailto:)/i.test(href)) return href;
  if (/^(\/|#|\.\.?\/)/.test(href)) return href;
  if (/^[\w.~%-]+(?:[/?#]|$)/.test(href) && !/^[^/?#]*:/.test(href)) return href;
  return null;
}

/** Text from a Markdown file, escaped, with its code spans, bold and links kept. */
export function inline(text) {
  let out = escape(text);
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (whole, label, href) => {
    const kept = safeHref(href);
    return kept ? `<a href="${kept}">${label}</a>` : label;
  });
  return out;
}

/** A vision's name: its first heading where that is a title, not the template's `# Vision`, else its slug. */
const visionTitle = (vision) => (vision.title && !/^vision$/i.test(vision.title) ? vision.title
  : vision.slug.charAt(0).toUpperCase() + vision.slug.slice(1).replace(/-/g, ' '));

const plural = (n, one, many = `${one}s`) => `${Number(n)} ${Number(n) === 1 ? one : many}`;
const capital = (text) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
/** An effort's name with its subject capitalised, as a heading reads. */
const headed = (name) => String(name).replace(/^(#\d+ \u00b7 )?(\p{Ll})/u, (whole, number = '', letter) => `${number}${letter.toUpperCase()}`);
const wordsOf = (text) => String(text ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const longDate = (at) => new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const dayLabel = (day, { year = false } = {}) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 12).toLocaleString('en-GB', { day: 'numeric', month: year ? 'long' : 'short', ...(year ? { year: 'numeric' } : {}) });
};

/** A time the page shows relative to when it is read; the absolute date is the fallback. */
function when(at) {
  if (!at) return '';
  const date = escape(longDate(at));
  return `<time datetime="${new Date(at).toISOString()}" title="${date}" data-ago>${date}</time>`;
}

/**
 * The far right of the bar: whether the page is live, and when what it shows
 * was last updated. A page nobody serves says when it was built.
 */
const stamp = (now) => `<p id="stamp"><span id="how" role="status">Built</span> ${when(now).replace(' data-ago', ' data-ago="short"')}</p>`;

/** Each state of a map's row: its colour's state in `style.mjs`, and its word here. */
const MAP = {
  merged: { state: 'done', word: 'Landed' },
  flight: { state: 'running', word: 'Under way' },
  ready: { state: 'todo', word: 'Ready to start' },
  blocked: { state: 'todo', word: 'Held up' },
};

/** What an open effort's lane is coloured by. */
function laneState(effort) {
  if (effort.status === 'held twice') return 'stopped';
  if ((effort.waiting ?? []).length) return 'waiting';
  return effort.status === 'implemented' ? 'done' : 'running';
}

function meter(n, of, label) {
  return cells([['done', n]], of, `${Number(n) || 0} of ${Number(of) || 0} ${escape(label)}`, 12);
}

/** A question's point, and the rest of it: its bold opening, or its first sentence where it is long. */
function pointOf(item) {
  const text = capital(String(item ?? ''));
  const bold = /^\*\*([^*]+)\*\*[\s:.,;]*(.*)$/s.exec(text);
  if (bold) return [bold[1].replace(/[\s:.,;]+$/, ''), bold[2] ? capital(bold[2]) : ''];
  if (text.length <= 150) return [text, ''];
  const first = /^(.{20,150}?[.;:])\s+(.+)$/s.exec(text);
  return first ? [first[1].replace(/[;:]$/, ''), capital(first[2])] : [text, ''];
}

// --- the parts ------------------------------------------------------------------

const namesOf = (list) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);
/** An effort's number apart from its words: `['#4', 'Pay when booking']`. */
const partsOf = (name) => {
  const [, id = '', words] = /^(?:(#\d+) \u00b7 )?(.*)$/s.exec(headed(name));
  return [id, words];
};
const nameIn = (board, effort) => board.efforts.find((item) => item.effort === effort)?.name ?? nameOf({ effort });
const stageOf = (effort, stages) => Math.max(0, Math.min(stages.length - 1, Number(effort.stage_index ?? stages.indexOf(effort.stage)) || 0));
/** Where an effort stands, in a word: what its colour says. */
function wordOf(effort) {
  if (effort.status === 'implemented') return 'ready to merge';
  if (effort.status === 'held twice') return 'held by two branches';
  return (effort.waiting ?? []).length ? 'needs you' : STATES[laneState(effort)].word;
}

/** How far a vision is: a cell for each effort on its map, and under each run of cells what they are and how many. */
function renderStrip(vision) {
  const total = vision.rows.length;
  const title = escape(visionTitle(vision));
  if (!total) return `<div class="strip"><h2>${title}</h2><p class="soft">No map yet: add an <code># Efforts</code> table to <code>visions/${escape(vision.slug)}.md</code></p></div>`;
  const count = (state) => vision.rows.filter((row) => row.state === state).length;
  const runs = [['merged', 'landed'], ['flight', 'under way'], ['ready', 'ready to start'], ['blocked', 'held up']].map(([state, word]) => [state, count(state), word]).filter(([, n]) => n);
  return `<div class="strip"><h2>${title}</h2>
${cells([['done', count('merged')], ['running', count('flight')]], total, `${title}: ${count('merged')} landed, ${count('flight')} under way, ${count('ready')} ready to start, ${count('blocked')} held up`)}<p class="runs" aria-hidden="true">${runs.map(([state, n, word]) => `<span class="s-${MAP[state].state}" style="--n:${n}"><b>${n}</b> ${word}</span>`).join('')}</p></div>`;
}

function renderHeader(data) {
  const { board, repoName, now, window: win, visions, stages, groups } = data;
  const waiting = Number(data.waitingCount);
  const open = board.efforts.length;
  // It names what needs the human; how many is never the news.
  const efforts = groups.filter((group) => group.code).map((group) => partsOf(nameIn(board, group.name)));
  const named = efforts.map(([id, words]) => (efforts.filter((one) => one[1] === words).length > 1 && id ? id : words));
  const asking = [...(efforts.length > 2 ? [`${efforts.length} efforts`] : named), ...groups.filter((group) => !group.code).map((group) => `the ${group.name.toLowerCase()}`)];
  const title = !waiting ? (open ? 'Nothing needs you' : 'All quiet') : `${capital(namesOf(asking))} ${asking.length === 1 && efforts.length < 3 ? 'needs' : 'need'} you`;
  // As the strips under the picture count it, all of a vision; what landed on no map, only the last days tell.
  const recent = Number(win.count);
  const mapped = visions.reduce((sum, vision) => sum + vision.rows.filter((row) => row.state === 'merged').length, 0);
  const next = visions.reduce((sum, vision) => sum + vision.rows.filter((row) => row.state === 'ready' || row.state === 'blocked').length, 0);
  const picture = road({
    stages, next, landed: mapped || recent,
    since: !mapped ? `in ${Number(data.windowDays)} days` : recent > mapped ? 'on the map' : '',
    efforts: board.efforts.map((effort) => {
      const [id, words] = partsOf(effort.name ?? nameOf({ effort: effort.effort }));
      return { at: stageOf(effort, stages), tone: SHORT[laneState(effort)], id: escape(id), name: escape(words), word: escape(wordOf(effort)) };
    }),
  });
  const tabs = [['waiting', 'Needs you', waiting], ['flight', 'Under way', open], ['next', 'Up next', next], ['merges', 'Landed', Number(win.count)]].filter(([, , n]) => n);
  return `${sky({ waiting, running: open, done: Number(win.count) })}
<nav class="bar lens" aria-label="Parts of the board"><b>${escape(repoName)}</b><div>${tabs.map(([id, label]) => `<a href="#${id}"${id === 'waiting' ? ' class="hot"' : ''}>${label}</a>`).join('')}</div>${stamp(now)}</nav>
<header class="top">
<h1>${escape(title)}</h1>
<div class="hero sheet">${picture}
${visions.map(renderStrip).join('\n')}</div>
</header>`;
}

function renderWaiting(data) {
  const asks = data.groups.map((group) => {
    const merge = group.items.every((item) => /^ready to merge$/i.test(String(item).trim()));
    const [id, words] = group.code ? partsOf(nameIn(data.board, group.name)) : ['', group.name];
    return `<article class="ask sheet s-waiting">${sketch(merge ? 'land' : 'question')}<div><p class="of">${id ? `<b>${escape(id)}</b> ` : ''}${escape(words)}</p><ul>${group.items.map((item) => {
      const [point, rest] = pointOf(item);
      return `<li><h3>${inline(point)}</h3>${rest ? `<p>${inline(rest)}</p>` : ''}</li>`;
    }).join('')}</ul></div></article>`;
  }).join('');
  return asks ? section('waiting', 'Needs you', 'Your answer moves these on.', `<div class="asks">${asks}</div>`) : '';
}

/**
 * One section, the same everywhere: its heading, one line that says what it
 * shows, then what it holds, all of it in the open.
 */
const section = (id, title, says, body, kind = '') => {
  return `<section${kind ? ` class="${kind}"` : ''} id="${id}" aria-labelledby="${id}-h"><h2 id="${id}-h">${title}</h2>${says ? `<p class="says">${says}</p>` : ''}\n${body}\n</section>`;
};

function renderFlight(data) {
  const { board, times, outcomes, stages } = data;
  // What needs the human first, then what stopped, then what runs by itself.
  const order = ['waiting', 'stopped', 'running', 'done'];
  const lanes = [...board.efforts].sort((a, b) => order.indexOf(laneState(a)) - order.indexOf(laneState(b))).map((effort) => {
    const state = laneState(effort);
    const at = stageOf(effort, stages);
    const label = effort.stage_label ?? effort.stage ?? 'plan';
    const name = effort.name ?? nameOf({ effort: effort.effort });
    const [id, words] = partsOf(name);
    const outcome = own(outcomes, effort.effort);
    const total = Number(effort.checks?.total ?? 0);
    const above = effort.effort_level && effort.cap && data.levels.indexOf(effort.effort_level) > data.levels.indexOf(effort.cap);
    const last = own(times, effort.branch);
    const key = `e-${String(effort.effort).replace(/[^\w-]/g, '-')}`;
    const note = effort.status === 'implemented' ? null : own(data.notes, effort.effort); // what it was at is over
    const fact = (term, value, bar = '') => `<div><dt>${term}</dt>${bar ? `<dd class="amount">${bar}</dd>` : ''}<dd>${value}</dd></div>`;
    // What only a person looking for it wants, in one quiet line.
    const quiet = [
      `<code>${escape(effort.branch ?? effort.effort)}</code>`,
      last ? `last commit ${when(last)}` : '',
      effort.effort_level ? `${escape(effort.effort_level)} reasoning effort${above ? `, above its cap of ${escape(effort.cap)}` : ''}` : '',
      effort.vision && data.visions.length > 1 ? `vision ${escape(effort.vision)}` : '',
    ].filter(Boolean);
    return `<li class="lane sheet ${SHORT[state]} s-${state}" id="${key}">
<div class="who2">${badge(state, capital(wordOf(effort)))}<h3>${id ? `<span>${escape(id)}</span> ` : ''}${escape(words)}</h3>${outcome && !wordsOf(name).includes(wordsOf(outcome)) ? `<p>${inline(capital(outcome))}</p>` : ''}${note ? `<p class="note"><b>Now</b> ${inline(note.text)} <span class="soft">${when(note.at)}</span></p>` : ''}
</div>
<div class="how">${track(state, at, stages, escape(label), key)}
<dl>${[
    total ? fact('Checks', `<b>${Number(effort.checks.ticked)}</b> of ${total}`, meter(effort.checks.ticked, total, 'checks')) : fact('Checks', 'none yet'),
    effort.time ? fact('Time', escape(effort.time.words)) : '',
    effort.measure ? fact('Measure', escape(effort.measure)) : '',
    ...(effort.measures ?? []).map((item) => fact(escape(capital(item.name)), `<b>${escape(item.value)}</b>${item.target ? `, ${escape(item.kind)} ${escape(item.target)}` : ''}`)),
  ].join('')}</dl></div>
<p class="quiet">${quiet.map((text) => `<span>${text}</span>`).join('')}</p>
</li>`;
  }).join('\n');
  if (!lanes) return section('flight', 'Nothing is under way', '', '<div class="sheet"><p class="empty">Open an effort and its lane appears here.</p></div>');
  return section('flight', 'Under way', 'Each one goes through five stages, from plan to land.', `<ol class="lanes">${lanes}</ol>`);
}

/** What a vision has not started: what can start now, then what waits, and on what. */
function renderNext(data) {
  const rows = data.visions.flatMap((vision) => vision.rows.filter((row) => row.state === 'ready' || row.state === 'blocked').map((row) => ({ ...row, vision })));
  if (!rows.length) return '';
  const several = data.visions.length > 1;
  const card = (row) => `<li class="next sheet r-${escape(row.state)}">${row.state === 'ready' ? badge('todo', 'Ready to start') : ''}<h3>${escape(nameOf({ effort: row.slug ?? '?' }))}</h3><p>${inline(capital(row.outcome ?? ''))}</p>${several ? `<p class="of">${escape(visionTitle(row.vision))}</p>` : ''}</li>`;
  // What waits for the same thing stands behind it, so the way to it is seen at once.
  const node = (vision, dep) => {
    const row = vision.rows.find((item) => item.slug === dep || item.effort === dep);
    const state = row?.open ? laneState(row.open) : 'todo';
    return `<li class="node"><b>${escape(row?.open?.name ?? nameOf({ effort: row?.effort ?? String(dep) }))}</b>${badge(state, row?.open ? capital(wordOf(row.open)) : 'Not started')}</li>`;
  };
  const draw = (list) => {
    const paths = new Map();
    for (const row of list) {
      const key = row.state === 'ready' ? '' : `${row.vision.slug}\n${row.waitsOn.join('\n')}`;
      paths.set(key, [...(paths.get(key) ?? []), row]);
    }
    return [...paths].map(([key, rows]) => (key ? `<div class="path"><ul class="from" aria-label="After">${rows[0].waitsOn.map((dep) => node(rows[0].vision, dep)).join('')}</ul><span class="then" aria-hidden="true"></span><ol class="nexts">${rows.map(card).join('')}</ol></div>` : `<ol class="nexts">${rows.map(card).join('')}</ol>`)).join('');
  };
  const ordered = [...rows.filter((row) => row.state === 'ready'), ...rows.filter((row) => row.state === 'blocked')];
  return section('next', 'Up next', 'Ready to start now, or once the one before it has landed.', `<div class="paths">${draw(ordered.slice(0, 6))}</div>${ordered.length > 6 ? `<p class="says">And ${plural(ordered.length - 6, 'more effort')} further on, all in the map below.</p>` : ''}`);
}

/** Efforts landed a day, as columns. */
function renderChart(win) {
  const max = Math.max(1, ...win.days.map((d) => d.efforts.length));
  const columns = win.days.map((d) => {
    const n = d.efforts.length;
    const tip = `${dayLabel(d.day, { year: true })}: ${n ? `${n} landed (${d.efforts.join(', ')})` : 'none landed'}`;
    return `<i title="${escape(tip)}">${n ? `<b style="height:${((100 * n) / max).toFixed(1)}%"></b>` : ''}</i>`;
  }).join('');
  const label = (i) => `<span>${escape(dayLabel(win.days[i].day))}</span>`;
  return `<figure class="chart" role="img" aria-label="${escape(`Efforts landed a day, ${dayLabel(win.from, { year: true })} to ${dayLabel(win.to, { year: true })}: ${win.count} in all, ${max} at most`)}"><div>${columns}</div><figcaption>${label(0)}${label(Math.floor(win.days.length / 2))}${label(win.days.length - 1)}</figcaption></figure>`;
}

function renderMerges(data) {
  const { window: win, commits, base } = data;
  if (!base) return section('merges', 'Nothing has landed', '', '<div class="sheet"><p class="empty">No default branch resolves here, so there is nothing to land on.</p></div>');
  const stops = commits.slice(0, 6).map((commit) => {
    const said = commit.subject.replace(/^\w+(?:\([^)]*\))?!?:\s*/, '');
    // The numbers a subject ends with, `(#143, #144) (#171)`, stand apart from its words.
    const [, subject, refs] = /^(.*?)((?:\s*\((?:#\d+(?:,\s*)?)+\))*)$/s.exec(said);
    const numbers = [...new Set([...(refs.match(/#\d+/g) ?? []), ...commit.efforts.map((effort) => /^(\d+)-/.exec(effort)?.[1]).filter(Boolean).map((n) => `#${n}`)])];
    return `<li class="stop"><span class="day">${escape(dayLabel(dayOf(commit.at)))}</span><p><span>${inline(capital(subject || said))}</span>${numbers.length ? `<span class="chips">${numbers.slice(0, 3).map((n) => `<span class="chip">${escape(n)}</span>`).join('')}</span>` : ''}</p></li>`;
  }).join('');
  return section('merges', `Landed on <code>${escape(base.replace(/^origin\//, ''))}</code>`, 'Finished work, the latest first.', `<div class="landed">${Number(win.count) ? `<div class="pace sheet"><p><b>${Number(win.count)}</b> landed in ${Number(data.windowDays)} days</p>${renderChart(win)}</div>` : ''}
${stops ? `<ol class="stops sheet">${stops}</ol>` : '<div class="sheet"><p class="empty">No effort has landed yet.</p></div>'}</div>`);
}

function renderMilestones(vision) {
  const ms = vision.milestones;
  if (!ms) return '';
  const rows = ms.rows.map((row) => {
    const [name = '', ...rest] = row.cells;
    const said = rest.filter((_, i) => !/^efforts?$/i.test(ms.head[i + 1] ?? '')).filter(Boolean);
    return `<li><h4>${inline(name)}</h4>${said.map((cell) => `<p>${inline(cell)}</p>`).join('')}<p class="count">${row.efforts.length ? `${meter(row.merged, row.efforts.length, 'landed')} ${Number(row.merged)} of ${row.efforts.length} landed` : 'names no effort'}</p></li>`;
  }).join('');
  return `<ol class="milestones" id="milestones-${escape(vision.slug)}">${rows}</ol>`;
}

/** Each vision in full: its milestones, what is still to land row by row, and what has landed by its name. */
function renderMaps(data) {
  return data.visions.filter((vision) => vision.rows.length).map((vision, i) => {
    const at = data.visions.indexOf(vision) + 1;
    // An effort has one name and one state, here as in its lane.
    const called = (row) => row?.open?.name ?? nameOf({ effort: row?.effort ?? row?.slug ?? '?' });
    const title = (row) => `<b data-slug="${escape(row.slug ?? '?')}">${escape(called(row))}</b>`;
    const order = ['flight', 'ready', 'blocked'];
    const rows = vision.rows.filter((row) => row.state !== 'merged').sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state)).map((row) => {
      const detail = row.state === 'flight' ? capital(row.open?.stage_label ?? '') : row.state === 'blocked' ? `after ${row.waitsOn.map((dep) => called(vision.rows.find((item) => item.slug === dep || item.effort === dep) ?? { slug: String(dep) })).join(', ')}` : '';
      const [state, word] = row.open ? [laneState(row.open), capital(wordOf(row.open))] : [MAP[row.state].state, MAP[row.state].word];
      return `<li class="row r-${escape(row.state)} s-${state}">${badge(state, word)}<span>${title(row)} ${inline(row.outcome)}</span><span class="soft">${escape(detail)}</span></li>`;
    }).join('');
    const past = vision.rows.filter((row) => row.state === 'merged').map((row) => {
      const landed = own(data.mergedAt, row.effort);
      return `<li class="r-merged s-done">${title(row)}${landed ? ` <span class="soft">${dayLabel(dayOf(landed))}</span>` : ''}</li>`;
    }).join('');
    const lowered = vision.effort_cap && data.board.effort_cap && vision.effort_cap !== data.board.effort_cap.level ? `<p class="soft">Its efforts run at ${escape(vision.effort_cap)} reasoning effort at most.</p>` : '';
    return section(`map-${at}`, escape(visionTitle(vision)), 'The whole map, landed or not.', `<div class="sheet">${lowered}
${renderMilestones(vision)}
${rows ? `<ol class="map">${rows}</ol>` : ''}${past ? `<div class="past">${badge('done', 'Landed')}<ul>${past}</ul></div>` : ''}</div>`, 'vision');
  }).join('\n');
}

function renderProject(hook) {
  return hook.sections.map((item, i) => section(`project-${i + 1}`, escape(item.title), '', `<div class="sheet body">${item.html}</div>`, `project${item.failed ? ' failed' : ''}`)).join('\n');
}

function renderFooter(data) {
  const cap = data.board.effort_cap;
  return `<footer>
${cap?.level && cap.level !== 'max' ? `<p>Reasoning effort is capped at ${escape(cap.level)}.</p>` : ''}
<p>Read from the repository alone${data.base ? `, <code>${escape(data.base)}</code>${data.baseSha ? ` at <code>${escape(data.baseSha)}</code>` : ''} as last fetched` : ''}${data.board.version ? `, by AEP ${escape(data.board.version)}` : ''}.</p>
</footer>`;
}

const CSS = `${TOKENS}${PARTS}${SKY}
:root{--pad:clamp(var(--s4),4vw,var(--s7));--k:var(--solid);--q:var(--ink-2);--l:var(--rule)}
.g{--c:var(--done)}.b{--c:var(--running)}.y{--c:var(--waiting)}.r{--c:var(--stopped)}.n{--c:var(--ink-2)}
html{-webkit-text-size-adjust:100%;scroll-padding-top:var(--s8);scroll-behavior:smooth}
body{margin:0;background:var(--base);color:var(--ink);font:400 var(--t3)/1.55 var(--type);font-variant-numeric:tabular-nums;overflow-x:clip}
h1,h2,h3,h4,p,ol,ul,dl,dd,figure{margin:0;padding:0}
ol,ul{list-style:none}
a{color:inherit}
code{font-family:var(--mono);font-size:var(--code);overflow-wrap:anywhere}
i{font-style:normal}
:focus-visible{outline:3px solid var(--running);outline-offset:3px;border-radius:12px}
${LINES}
${ROAD}
#board{position:relative;max-width:70rem;margin-inline:auto;padding:var(--s4) var(--pad) var(--s7)}
.soft{color:var(--ink-2)}
.bar{position:sticky;top:1rem;z-index:5;display:flex;align-items:center;gap:var(--s1);padding:var(--s2) var(--s2) var(--s2) var(--s5);border-radius:var(--round);background:light-dark(#ffffff5c,#18222e66);-webkit-backdrop-filter:blur(14px) saturate(1.7);backdrop-filter:blur(14px) saturate(1.7);
box-shadow:inset 0 1.5px 1px light-dark(#fff,#ffffff73),inset 0 -1px 1px light-dark(#ffffffb0,#ffffff24),inset 0 0 0 1px light-dark(#ffffff73,#ffffff1c),0 1px 3px var(--shade),0 16px 36px -12px var(--shade)}
.bar>b{font:600 var(--t3)/1.2 var(--show)}
.bar>div{flex:1;min-width:0;display:flex;justify-content:flex-end;gap:var(--s1)}
.bar a{flex:none;padding:var(--s2) var(--s4);border-radius:99px;font-size:var(--t2);font-weight:500;text-decoration:none;white-space:nowrap}
.bar a.hot{color:var(--waiting)}
.bar a:hover{background:light-dark(#ffffffa6,#ffffff24);box-shadow:inset 0 1px 0 var(--rim)}
#stamp{flex:none;display:flex;align-items:center;gap:var(--s2);margin-left:var(--s2);padding:var(--s2) var(--s4);border-radius:99px;background:var(--well);box-shadow:inset 0 0 0 1px var(--rule);color:var(--ink-2);font-size:var(--t1);line-height:1.3;white-space:nowrap}
#how{font-weight:600}
[data-live=on] #how{--c:var(--done);color:var(--c)}[data-live=lost] #how{--c:var(--stopped);color:var(--c)}
:is([data-live=on],[data-live=lost]) #how::before{content:"";display:inline-block;width:8px;height:8px;margin-right:var(--s2);border-radius:50%;background:var(--c)}
[data-live=on] #how::before{animation:live 2.4s ease-out infinite}
@keyframes live{0%{box-shadow:0 0 0 0 color-mix(in oklab,var(--c),transparent 40%)}70%,100%{box-shadow:0 0 0 8px #0000}}
h1{font:600 var(--t7)/1.1 var(--show);letter-spacing:-.025em;text-wrap:balance}
h2{font:600 var(--t5)/1.25 var(--show);letter-spacing:-.012em}
h2 code{font:inherit}
h3{font-size:var(--t4);font-weight:600;line-height:1.35;text-wrap:pretty}
.says{margin:var(--s1) 0 var(--s5);color:var(--ink-2)}
h2+div,h2+ol{margin-top:var(--s5)}
.top{display:grid;gap:var(--s5);padding:var(--s7) 0}
.hero{display:grid;gap:var(--s6)}.hero .road{font-size:var(--t2)}.hero .road svg{height:64px}.hero .road>li+li::before{top:31px}
.strip{padding-top:var(--s5);border-top:1px solid var(--rule)}
.strip h2{margin-bottom:var(--s3);font-size:var(--t4)}
.strip .cells{height:var(--s5)}.strip .cells>i{border-radius:7px}
.runs{display:flex;gap:3px;margin-top:var(--s2);color:var(--ink-2);font-size:var(--t2)}.runs span{flex:var(--n) 1 0;min-width:max-content}@media(max-width:560px){.runs{flex-wrap:wrap;gap:0 var(--s4)}.runs span{flex:none}}
.runs b,.how b,.road strong{font-weight:600}.runs b{color:var(--c);font-size:var(--t4)}
main,.lead,.rest{display:grid;gap:var(--s8)}main .rest:empty{display:none}
.sheet{position:relative;padding:var(--s5)}
.sheet[class*=" s-"]{background:linear-gradient(165deg,color-mix(in oklab,var(--c),transparent 86%),transparent 55%),var(--sheet)}
.asks{display:grid;align-items:start;gap:var(--s4);grid-template-columns:repeat(auto-fit,minmax(min(100%,22rem),1fr))}
.ask{display:grid;grid-template-columns:5.25rem minmax(0,1fr);gap:var(--s5);align-items:start}.ask svg{width:100%}
.ask .of{color:var(--ink-2)}
.ask li+li{margin-top:var(--s4);padding-top:var(--s4);border-top:1px solid var(--rule)}.ask li p{margin-top:var(--s1);color:var(--ink-2);max-width:72ch}
.lanes{display:grid;gap:var(--s4)}
.lane{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);gap:var(--s4) var(--s7)}
.who2{display:grid;align-content:start;justify-items:start;gap:var(--s2)}
.who2 h3{font-size:var(--t5);line-height:1.25;font-family:var(--show)}.who2 h3 span{color:var(--ink-2);font-weight:400}.who2 p{color:var(--ink-2)}.who2 .note{color:var(--ink)}.note .soft{white-space:nowrap}.note b{margin-right:var(--s1);color:var(--c);font-weight:600}
.how{display:grid;align-content:start;gap:var(--s3)}
.count{display:flex;align-items:center;gap:var(--s3);color:var(--ink-2);font-size:var(--t1);white-space:nowrap}.count .cells{width:7rem}
.how dl{display:grid;gap:var(--s2);font-size:var(--t2);color:var(--ink-2)}
.how dl div{display:grid;grid-template-columns:minmax(4rem,auto) minmax(0,1fr) auto;align-items:center;gap:var(--s3)}
.how dd:last-child{grid-column:3;text-align:right}.how dd:nth-child(2):last-child{grid-column:2/4}.how b{color:var(--ink);font-size:var(--t4)}
.quiet{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:var(--s1) var(--s5);padding-top:var(--s3);border-top:1px solid var(--rule);color:var(--ink-2);font-size:var(--t1)}
.paths{display:grid;gap:var(--s5)}
.path{display:grid;grid-template-columns:minmax(0,15rem) var(--s7) minmax(0,1fr);align-items:center;gap:var(--s4)}
.from{display:grid;gap:var(--s2)}
.node{padding:var(--s3) var(--s4);border-radius:var(--s4);background:var(--solid);box-shadow:inset 0 0 0 1px var(--rule)}
.node b{display:block;font-weight:600}
.then{position:relative;height:2px;background:var(--ink-2)}.then::after{content:"";position:absolute;right:1px;top:-4px;width:8px;height:8px;border:solid var(--ink-2);border-width:2px 2px 0 0;rotate:45deg}
.nexts{display:grid;gap:var(--s4);grid-template-columns:repeat(auto-fill,minmax(min(100%,16rem),1fr))}
.next{display:grid;align-content:start;justify-items:start;gap:var(--s1)}
.next .badge{margin-bottom:var(--s1)}.next p{color:var(--ink-2)}.next .of{font-size:var(--t1)}
#next .paths+.says{margin:var(--s5) 0 0}.vision .milestones+*{margin-top:var(--s5)}
.landed{display:grid;grid-template-columns:minmax(0,20rem) minmax(0,1fr);gap:var(--s4)}
.landed>:only-child{grid-column:1/-1}
.pace{display:grid;align-content:space-between;gap:var(--s5)}
.pace p{color:var(--ink-2)}
.pace p b{color:var(--ink);font:600 var(--t5)/1.3 var(--show)}
.stops{display:grid;align-content:start}
.stop{display:grid;grid-template-columns:4rem minmax(0,1fr);gap:var(--s4);padding-block:var(--s3);border-top:1px solid var(--rule)}
.stop:first-child{padding-top:0;border:0}.stop:last-child{padding-bottom:0}
.stop .day{color:var(--ink-2)}
.stop p{display:flex;justify-content:space-between;align-items:start;gap:var(--s2) var(--s4)}
.chart div{display:flex;gap:3px;height:5rem;border-bottom:1px solid var(--rule)}
.chart i{flex:1;display:flex;align-items:end}
.chart i b{width:100%;max-width:18px;margin-inline:auto;border-radius:4px 4px 0 0;background:linear-gradient(180deg,color-mix(in oklab,var(--done-2),#fff 30%),var(--done-2) 50%)}
.chart figcaption{display:flex;justify-content:space-between;margin-top:var(--s2);font-size:var(--t1);color:var(--ink-2)}
.empty{color:var(--ink-2)}
.milestones{display:grid;gap:var(--s6) var(--s7);grid-template-columns:repeat(auto-fill,minmax(min(100%,16rem),1fr))}
.milestones h4{font-size:var(--t3);font-weight:600;line-height:1.35}
.milestones p{color:var(--ink-2);font-size:var(--t2);margin-top:var(--s1)}
.milestones .count{margin-top:var(--s2)}
.row{display:grid;grid-template-columns:8rem minmax(0,1fr) minmax(0,10rem);gap:var(--s1) var(--s5);padding-block:var(--s2);border-top:1px solid var(--rule);font-size:var(--t2);color:var(--ink-2)}
.row b{color:var(--ink);font-weight:600}
.row:first-child{border:0}
.past{display:grid;grid-template-columns:8rem minmax(0,1fr);gap:var(--s1) var(--s5);margin-top:var(--s2);padding-top:var(--s3);border-top:1px solid var(--rule);font-size:var(--t2)}.past>.badge{align-self:start}.past ul{display:grid;gap:var(--s1) var(--s5);grid-template-columns:repeat(auto-fill,minmax(min(100%,15rem),1fr))}.past b{font-weight:500}.past:first-child{margin:0;padding:0;border:0}
.row>:last-child{text-align:right}
.project .body{display:grid;gap:var(--s4);overflow-x:auto}
.project table{border-collapse:collapse}.project th,.project td{text-align:left;padding:var(--s2) var(--s4) var(--s2) 0;vertical-align:top;border-bottom:1px solid var(--rule)}
.failed .fail{color:var(--stopped);font-weight:600}
footer{display:grid;gap:var(--s3);padding:var(--s7) 0 0;color:var(--ink-2);font-size:var(--t2)}
::view-transition-group(*){animation-duration:.7s;animation-timing-function:cubic-bezier(.3,1.2,.4,1)}
@media(prefers-contrast:more),(prefers-reduced-transparency:reduce){.bar{background:var(--solid);-webkit-backdrop-filter:none;backdrop-filter:none}.sheet[class*=" s-"]{background:var(--solid)}}
@media(max-width:52rem){
main,.lead,.rest{gap:var(--s7)}
.bar{padding-left:var(--s2)}.bar>b{display:none}.bar>div{justify-content:flex-start;overflow-x:auto;scrollbar-width:none}
.lane,.landed,.row,.path,.past{grid-template-columns:1fr}.ask{grid-template-columns:3.5rem minmax(0,1fr);gap:var(--s4)}.row>:last-child{text-align:left}
.then{justify-self:center;width:2px;height:var(--s5)}.then::after{right:-4px;top:auto;bottom:1px;rotate:135deg}
.strip .cells{gap:2px}
}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}#how::before{animation:none!important}::view-transition-group(*),::view-transition-old(*),::view-transition-new(*){animation:none!important}}
`;

// Rewrites each time to "N minutes ago" as the page is read. Where `aep board
// --serve` serves the page it also listens for a new build and puts it in
// place, whatever a project's own part has open and the place on the page kept.
const SCRIPT = `{
const ago=()=>{for(const t of document.querySelectorAll('time[data-ago]')){const s=Math.max(0,(Date.now()-Date.parse(t.dateTime))/1e3);if(!isFinite(s))continue;const m=Math.round(s/60),h=Math.round(m/60),d=Math.round(h/24);const n=(v,w)=>v+' '+(t.dataset.ago?{minute:'min',hour:'h',day:'d',week:'wk'}[w]:w+(v===1?'':'s'))+' ago';t.textContent=s<90?'just now':m<90?n(m,'minute'):h<36?n(h,'hour'):d<21?n(d,'day'):n(Math.round(d/7),'week')}};
ago();setInterval(ago,3e4);
${LENS}
if('live' in document.documentElement.dataset){
const root=document.documentElement;
const how=(live)=>{root.dataset.live=live?'on':'lost';const at=document.getElementById('how');if(at)at.textContent=live?'Live':'Offline'};
const swap=async()=>{
const answer=await fetch('/',{cache:'no-store'});if(!answer.ok)throw new Error();
const next=new DOMParser().parseFromString(await answer.text(),'text/html');
const put=()=>{const open=[...document.querySelectorAll('details[open][id]')].map((d)=>d.id);
document.getElementById('board').replaceWith(document.adoptNode(next.getElementById('board')));document.title=next.title;
for(const id of open){const d=document.getElementById(id);if(d)d.open=true}
how(1);ago();lens()};
if(document.startViewTransition&&!document.hidden)document.startViewTransition(put);else put()};
const feed=new EventSource('/events');let met=false;
// Back after a break it reads the board again first: a green mark never stands on an old one.
feed.onopen=()=>{if(met)swap().catch(()=>how(0));else{met=true;how(1)}};
feed.onerror=()=>how(0);
feed.addEventListener('build',()=>swap().catch(()=>how(0)));
}}`;

/** The board's body, from the view `board.mjs` builds (`viewOf`). */
function renderBody(data) {
  return `<div id="board">
${renderHeader(data)}
<main>
<div class="lead">
${[renderWaiting(data), renderFlight(data), renderNext(data), renderMerges(data)].filter(Boolean).join('\n')}
</div>
<div class="rest">${[renderMaps(data), renderProject(data.hook)].filter(Boolean).join('\n')}</div>
</main>
${renderFooter(data)}
</div>`;
}

/** The whole page `aep board` writes: one file that loads nothing. */
function renderPage(data, { shared = false } = {}) {
  const name = escape(data.repoName);
  const parts = [renderHeader(data), renderWaiting(data), renderFlight(data), renderNext(data), renderMerges(data), renderMaps(data), renderProject(data.hook)].filter(Boolean);
  return withWords(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="AEP board">
${shared ? `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:">\n` : ''}<title>${name}: progress</title>
<meta name="claude:search" content="A progress board for the software project ${name}: what needs a person, the efforts under way and the stage each has reached, what comes next, and what landed on the default branch. A status page, dashboard or roadmap tracker.">
<style>${CSS}</style>
</head>
<body>
${renderBody(data)}
<script>${SCRIPT}</script>
</body>
</html>
`, wordsIn(parts.join('\n')));
}

export { CSS, SCRIPT, dayOf, escape, renderBody, renderPage, visionTitle };
