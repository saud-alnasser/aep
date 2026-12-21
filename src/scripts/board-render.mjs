// The board's render code: the view `board.mjs` builds, as one HTML page. It
// reads nothing. Every value it places is escaped or made a number, except a
// project hook section's `html`, the project's own markup.
//
// The picture is the default branch, drawn as one tube of liquid down the right
// of the page, and everything meets it: an open effort is a tube that fills as
// it travels its five stages towards it, and a landed one is a bead in it. A
// person reads down: what needs them, what is moving, what comes next, what
// landed. Whatever they seldom need is folded. The material is `glass.mjs`'s.

import { LENS, PARTS, TOKENS, sky, tube } from './glass.mjs';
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
function inline(text) {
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

/** A state as a badge: its colour, and always its word. */
const badge = (state, text) => `<span class="badge s-${state}">${escape(text)}</span>`;

/** An effort another names, as a chip: its number where it has one, its whole name on hover. */
function chip(effort) {
  const name = nameOf({ effort: String(effort) });
  return `<span class="chip" title="${escape(name)}">${escape(name.replace(/ \u00b7 .*$/, ''))}</span>`;
}

function meter(n, of, label) {
  const total = Number(of) || 0;
  const part = Number(n) || 0;
  return tube([['done', total ? (100 * part) / total : 0]], `${part} of ${total} ${escape(label)}`);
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

function renderHeader(data) {
  const { board, repoName, now, window: win, visions } = data;
  const waiting = Number(data.waitingCount);
  const open = board.efforts.length;
  const under = open ? `${plural(open, 'effort')} under way` : 'Nothing is under way';
  const landed = Number(win.count) ? `${Number(win.count)} landed in the last ${Number(data.windowDays)} days` : '';
  const title = waiting ? `${plural(waiting, 'thing')} ${waiting === 1 ? 'needs' : 'need'} you` : open ? 'Nothing needs you' : 'All quiet';
  const strips = visions.map((vision, at) => {
    const total = vision.rows.length;
    if (!total) return `<div class="strip"><p><b>${escape(visionTitle(vision))}</b><span>no map yet: add an <code># Efforts</code> table to <code>visions/${escape(vision.slug)}.md</code></span></p></div>`;
    const count = (state) => vision.rows.filter((row) => row.state === state).length;
    const tally = ['flight', 'ready', 'blocked'].filter(count).map((state) => `<span>${count(state)} ${MAP[state].word.toLowerCase()}</span>`).join('');
    return `<a class="strip" href="#map-${at + 1}"><p><b>${escape(visionTitle(vision))}</b><span><b>${count('merged')}</b> of ${total} landed</span>${tally}</p>
${tube([['done', (100 * count('merged')) / total], ['running', (100 * count('flight')) / total]], `${escape(visionTitle(vision))}: ${count('merged')} landed, ${count('flight')} under way, ${count('ready')} ready to start, ${count('blocked')} held up`)}</a>`;
  }).join('\n');
  const next = visions.reduce((sum, vision) => sum + vision.rows.filter((row) => row.state === 'ready' || row.state === 'blocked').length, 0);
  const tabs = [['waiting', 'Needs you', waiting], ['flight', 'Under way', open], ['next', 'Up next', next], ['merges', 'Landed', Number(win.count)]].filter(([, , n]) => n);
  return `${sky({ waiting, running: open, done: Number(win.count) })}
<nav class="bar lens" aria-label="Parts of the board"><b>${escape(repoName)}</b>${tabs.map(([id, label, n]) => `<a href="#${id}"${id === 'waiting' ? ' class="hot"' : ''}>${label} <span>${n}</span></a>`).join('')}<span id="stamp" role="status"><span id="how">Built</span> ${when(now)}</span></nav>
<header class="top">
<h1>${title}</h1>
<p class="say">${[under, landed].filter(Boolean).join(', ')}.</p>
${strips}
</header>`;
}

function renderWaiting(data) {
  const { groups } = data;
  const nameFor = (group) => data.board.efforts.find((effort) => effort.effort === group.name)?.name ?? nameOf({ effort: group.name });
  let n = 0;
  const asks = groups.map((group) => `<article class="ask sheet"><header>${badge('waiting', plural(group.items.length, 'thing'))}<h3>${escape(group.code ? headed(nameFor(group)) : group.name)}</h3></header><ul>${group.items.map((item) => {
    const [point, rest] = pointOf(item);
    n += 1;
    return `<li>${rest ? `<details id="ask-${n}"><summary>${inline(point)}</summary><p>${inline(rest)}</p></details>` : inline(point)}</li>`;
  }).join('')}</ul></article>`).join('');
  return asks ? `<section class="bare" id="waiting" aria-labelledby="waiting-h"><h2 id="waiting-h">Needs you</h2><div class="asks">${asks}</div></section>` : '';
}

/** The last piece of a lane, bending into the main line. */
const joins = (state) => `<svg class="join ${state}" width="88" height="56" viewBox="0 0 88 56" aria-hidden="true"><path d="M0 12H34C62 12 56 46 88 46"/></svg>`;

function renderFlight(data) {
  const { board, times, outcomes, stages } = data;
  const lanes = board.efforts.map((effort) => {
    const state = laneState(effort);
    const at = Math.max(0, Math.min(stages.length - 1, Number(effort.stage_index ?? stages.indexOf(effort.stage)) || 0));
    const label = effort.stage_label ?? effort.stage ?? 'plan';
    const name = effort.name ?? nameOf({ effort: effort.effort });
    const outcome = own(outcomes, effort.effort);
    const waits = (effort.waiting ?? []).length;
    const word = effort.status === 'implemented' ? 'ready to merge' : effort.status === 'held twice' ? 'held by two branches' : waits ? 'needs you' : STATES[state].word;
    const total = Number(effort.checks?.total ?? 0);
    const numbers = [effort.measure, ...(effort.measures ?? []).map((item) => `${item.name} ${item.value}${item.target ? `, ${item.kind} ${item.target}` : ''}`)].filter(Boolean);
    const above = effort.effort_level && effort.cap && data.levels.indexOf(effort.effort_level) > data.levels.indexOf(effort.cap);
    const last = own(times, effort.branch);
    const more = [
      effort.effort_level ? ['Reasoning effort', `${escape(effort.effort_level)}${above ? `, above its cap of ${escape(effort.cap)}` : ''}`] : null,
      effort.vision ? ['Vision', escape(effort.vision)] : null,
      ['Branch', `<code>${escape(effort.branch ?? effort.effort)}</code>`],
      effort.last ? ['Last commit', `<code>${escape(effort.last.replace(/\s*\([^)]*\)\s*$/, ''))}</code>${last ? ` ${when(last)}` : ''}`] : null,
    ].filter(Boolean);
    const key = `e-${String(effort.effort).replace(/[^\w-]/g, '-')}`;
    const note = own(data.notes, effort.effort);
    return `<li class="lane s-${state}">
<div class="who2"><h3>${escape(headed(name))}</h3>${note ? `<p class="note">${inline(note.text)} <span class="soft">${when(note.at)}</span></p>` : outcome && !wordsOf(name).includes(wordsOf(outcome)) ? `<p>${inline(capital(outcome))}</p>` : ''}
<details id="${key}"><summary>${badge(state, `${capital(label)}, ${word}`)}${total ? `<span class="checks">${meter(effort.checks.ticked, total, 'checks')} ${Number(effort.checks.ticked)} of ${plural(total, 'check')}</span>` : '<span>no checks yet</span>'}${numbers.map((text) => `<span class="measure">${escape(text)}</span>`).join('')}</summary><dl>${note && outcome ? `<div><dt>Outcome</dt><dd>${inline(capital(outcome))}</dd></div>` : ''}${more.map(([term, value]) => `<div><dt>${term}</dt><dd>${value}</dd></div>`).join('')}</dl></details></div>
<div class="track" style="--at:${((100 * (at + 0.5)) / stages.length).toFixed(1)}%">${tube([[state, (100 * (at + 0.5)) / stages.length]], `stage ${at + 1} of ${stages.length}: ${escape(label)}`)}<b class="head" style="view-transition-name:${key}"></b></div>${joins('open')}
</li>`;
  }).join('\n');
  const head = `<div class="stages" aria-hidden="true"><span></span><div>${stages.map((stage) => `<span>${escape(capital(stage))}</span>`).join('')}</div></div>`;
  return `<section class="sheet" id="flight" aria-labelledby="flight-h"><h2 id="flight-h">${lanes ? 'Under way' : 'Nothing is under way'}</h2>
${lanes ? `${head}<ol class="lanes">${lanes}</ol>` : '<p class="empty">Open an effort and its lane appears here.</p>'}
</section>`;
}

/** What a vision has not started: what can start now, then what waits, and on what. */
function renderNext(data) {
  const rows = data.visions.flatMap((vision) => vision.rows.filter((row) => row.state === 'ready' || row.state === 'blocked').map((row) => ({ ...row, vision })));
  if (!rows.length) return '';
  const several = data.visions.length > 1;
  const line = (row) => `<li class="next sheet r-${escape(row.state)}">${row.state === 'ready' ? badge('running', 'Ready to start') : badge('todo', 'Held up')}<h3>${escape(nameOf({ effort: row.slug ?? '?' }))}</h3><p>${inline(capital(row.outcome ?? ''))}</p><footer>${row.state === 'ready' ? '<span>Nothing in its way</span>' : `<span>After</span> ${row.waitsOn.map(chip).join(' ')}`}${several ? `<span>${escape(visionTitle(row.vision))}</span>` : ''}</footer></li>`;
  const ordered = [...rows.filter((row) => row.state === 'ready'), ...rows.filter((row) => row.state === 'blocked')];
  const shown = ordered.slice(0, 6).map(line).join('');
  const rest = ordered.slice(6).map(line).join('');
  return `<section class="bare" id="next" aria-labelledby="next-h"><h2 id="next-h">Up next</h2>
<ol class="nexts">${shown}</ol>${rest ? `<details id="next-rest"><summary>${plural(ordered.length - 6, 'more effort')} further on</summary><ol class="nexts">${rest}</ol></details>` : ''}
</section>`;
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
  if (!base) return '<section class="sheet" id="merges" aria-labelledby="merges-h"><h2 id="merges-h">Nothing has landed</h2><p class="empty">No default branch resolves here, so there is nothing to land on.</p></section>';
  const stops = commits.slice(0, 6).map((commit) => {
    const said = commit.subject.replace(/^\w+(?:\([^)]*\))?!?:\s*/, '');
    // The numbers a subject ends with, `(#143, #144) (#171)`, stand apart from its words.
    const [, subject, refs] = /^(.*?)((?:\s*\((?:#\d+(?:,\s*)?)+\))*)$/s.exec(said);
    const numbers = [...new Set([...(refs.match(/#\d+/g) ?? []), ...commit.efforts.map((effort) => /^(\d+)-/.exec(effort)?.[1]).filter(Boolean).map((n) => `#${n}`)])];
    return `<li class="stop"><span class="day">${escape(dayLabel(dayOf(commit.at)))}</span><p><span>${inline(capital(subject || said))}</span>${numbers.length ? `<span class="chips">${numbers.slice(0, 3).map((n) => `<span class="chip">${escape(n)}</span>`).join('')}</span>` : ''}</p>${joins('landed')}</li>`;
  }).join('');
  return `<section class="bare" id="merges" aria-labelledby="merges-h"><h2 id="merges-h">Landed on <code>${escape(base.replace(/^origin\//, ''))}</code></h2>
<div class="landed">${Number(win.count) ? `<div class="pace sheet"><p><b>${Number(win.count)}</b> landed in ${Number(data.windowDays)} days</p>${renderChart(win)}</div>` : ''}
${stops ? `<ol class="stops sheet">${stops}</ol>` : '<p class="empty">No effort has landed yet.</p>'}</div>
</section>`;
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

/** Each vision in full, folded: its milestones in the open, every effort of its map behind a click. */
function renderMaps(data) {
  return data.visions.filter((vision) => vision.rows.length).map((vision, i) => {
    const at = data.visions.indexOf(vision) + 1;
    const rows = vision.rows.map((row) => {
      const landed = own(data.mergedAt, row.effort);
      const detail = row.state === 'merged' ? (landed ? dayLabel(dayOf(landed)) : '')
        : row.state === 'flight' ? row.open?.stage_label ?? ''
          : row.state === 'blocked' ? `after ${row.waitsOn.map((dep) => nameOf({ effort: String(dep) })).join(', ')}` : '';
      return `<li class="row r-${escape(row.state)} s-${MAP[row.state].state}"><span class="word">${MAP[row.state].word}</span><span><b data-slug="${escape(row.slug ?? '?')}">${escape(nameOf({ effort: row.effort ?? row.slug ?? '?' }))}</b> ${inline(row.outcome)}</span><span class="soft">${escape(detail)}</span></li>`;
    }).join('');
    const lowered = vision.effort_cap && data.board.effort_cap && vision.effort_cap !== data.board.effort_cap.level ? `<p class="soft">Its efforts run at ${escape(vision.effort_cap)} reasoning effort at most.</p>` : '';
    return `<section class="vision sheet" id="map-${at}" aria-labelledby="map-${at}-h"><h2 id="map-${at}-h">${escape(visionTitle(vision))}</h2>${lowered}
${renderMilestones(vision)}
<details id="map-${at}-all"><summary>All ${plural(vision.rows.length, 'effort')} on the map</summary><ol class="map">${rows}</ol></details>
</section>`;
  }).join('\n');
}

function renderProject(hook) {
  return hook.sections.map((item, i) => `<section class="project sheet${item.failed ? ' failed' : ''}" id="project-${i + 1}" aria-labelledby="project-${i + 1}-h"><h2 id="project-${i + 1}-h">${escape(item.title)}</h2>
<div class="body">${item.html}</div>
</section>`).join('\n');
}

function renderFooter(data) {
  const cap = data.board.effort_cap;
  const notice = cap?.notice ?? '';
  return `<footer>
${notice ? `<details id="cap"><summary>Reasoning effort is capped${cap.level ? ` at ${escape(cap.level)}` : ''}</summary><p>${escape(capital(notice))}.</p></details>` : ''}
<p>Read from the repository alone${data.base ? `, <code>${escape(data.base)}</code>${data.baseSha ? ` at <code>${escape(data.baseSha)}</code>` : ''} as last fetched` : ''}${data.board.version ? `, by AEP ${escape(data.board.version)}` : ''}.</p>
</footer>`;
}

const CSS = `${TOKENS}${PARTS}
:root{--liquid:light-dark(#7a4bc4,#8b62d6);--liquid-2:light-dark(#b490ef,#b99af0);--liquid-3:light-dark(#54309a,#5f3fa6);--trunk:24px;--pad:clamp(var(--s4),4vw,var(--s7));--in:var(--s5);--gap:var(--s8)}
html{-webkit-text-size-adjust:100%;scroll-padding-top:var(--s8);scroll-behavior:smooth}
body{margin:0;background:var(--base);color:var(--ink);font:400 16px/1.55 var(--type);font-variant-numeric:tabular-nums;overflow-x:clip}
h1,h2,h3,h4,p,ol,ul,dl,dd,figure{margin:0;padding:0}
ol,ul{list-style:none}
a{color:inherit}
code{font-family:var(--mono);font-size:.86em;overflow-wrap:anywhere}
i{font-style:normal}
:focus-visible{outline:3px solid var(--running);outline-offset:3px;border-radius:12px}
#board{position:relative;max-width:78rem;margin-inline:auto;padding:var(--s4) var(--pad) var(--s7)}
.soft{color:var(--ink-2)}
.bar{position:sticky;top:1rem;z-index:5;display:flex;align-items:center;gap:var(--s1);margin-right:calc(-1*min(var(--s4),var(--pad)/2));margin-left:calc(-1*min(var(--s4),var(--pad)/2));padding:var(--s2) var(--s2) var(--s2) var(--s5);border-radius:var(--round);background:light-dark(#ffffff5c,#18222e66);-webkit-backdrop-filter:blur(14px) saturate(1.7);backdrop-filter:blur(14px) saturate(1.7);
box-shadow:inset 0 1.5px 1px light-dark(#fff,#ffffff73),inset 0 -1px 1px light-dark(#ffffffb0,#ffffff24),inset 0 0 0 1px light-dark(#ffffff73,#ffffff1c),inset 0 -8px 16px -10px light-dark(#4c6b8c38,#0006),0 1px 3px var(--shade),0 16px 36px -12px var(--shade)}
.bar>b{margin-right:auto;font:600 var(--t3)/1.2 var(--show)}
.bar a{padding:var(--s2) var(--s4);border-radius:99px;font-size:var(--t2);font-weight:500;text-decoration:none;white-space:nowrap}
.bar a span{margin-left:var(--s1);color:var(--ink-2)}
.bar a.hot,.bar a.hot span{color:var(--waiting)}
.bar a:hover{background:light-dark(#ffffffa6,#ffffff24);box-shadow:inset 0 1px 0 var(--rim)}
#stamp{margin-left:var(--s3);padding-right:var(--s8);color:var(--ink-2);font-size:var(--t1);white-space:nowrap}
h1{font:600 clamp(2.6rem,1.7rem + 4vw,4.75rem)/1.02 var(--show);letter-spacing:-.035em;text-wrap:balance}
h2{font:600 var(--t5)/1.2 var(--show);letter-spacing:-.018em;margin-bottom:var(--s5);text-wrap:balance}
h2 code{font:inherit}
h3{font-size:var(--t4);font-weight:600;line-height:1.35;text-wrap:pretty}
summary{cursor:pointer;width:fit-content}
.top{padding:clamp(var(--s7),7vw,var(--s8)) calc(var(--gap) + var(--trunk)) clamp(var(--s7),5vw,var(--s8)) 0}
.say{margin-top:var(--s4);font-size:var(--t4);color:var(--ink-2)}
.strip{display:block;margin-top:var(--s7);text-decoration:none}
.strip p{display:flex;flex-wrap:wrap;align-items:baseline;gap:var(--s1) var(--s5);margin-bottom:var(--s3);color:var(--ink-2)}
.strip p>b{font:600 var(--t4)/1.3 var(--show);color:var(--ink)}
.strip span b{color:var(--ink);font-weight:600}
.strip .tube{height:30px}
main{position:relative}
main::before{content:"";position:absolute;z-index:-1;top:-200vh;bottom:0;right:0;width:var(--trunk);border-radius:99px;
background:linear-gradient(90deg,#ffffff00 12%,#ffffffa6 24%,#ffffff1a 40%,#ffffff00 70%,#ffffff40 92%,#ffffff00),linear-gradient(90deg,var(--liquid-2),var(--liquid) 45%,var(--liquid-3));box-shadow:inset 0 0 0 2px light-dark(#ffffff8c,#ffffff33),0 8px 28px -6px var(--shade)}
.line,.rest{display:grid;gap:var(--s5);padding-right:calc(var(--gap) + var(--trunk))}
.rest{padding-top:var(--s5)}
.sheet{position:relative;padding:var(--in)}
.bare{padding-top:var(--s5)}
.asks{display:grid;align-items:start;gap:var(--s5);grid-template-columns:repeat(auto-fit,minmax(min(100%,22rem),1fr))}
.ask{padding-bottom:var(--s3);background:linear-gradient(180deg,color-mix(in oklab,var(--waiting-2),transparent 80%),transparent 7rem),var(--sheet)}
.ask header{display:grid;justify-items:start;gap:var(--s3);margin-bottom:var(--s4)}
.badge,.chip{display:inline-block;border-radius:99px;font-size:var(--t1);font-weight:600;line-height:1.3;white-space:nowrap}
.badge{padding:var(--s1) var(--s3);color:var(--c);background:color-mix(in oklab,var(--c2),transparent 82%);box-shadow:inset 0 0 0 1px color-mix(in oklab,var(--c2),transparent 62%),inset 0 1px 0 var(--edge)}
.chip{padding:var(--s1) var(--s2);font-weight:500;color:var(--ink-2);background:var(--well);box-shadow:inset 0 0 0 1px var(--rule)}
.chips{display:inline-flex;gap:var(--s1)}
.ask li{padding-block:var(--s3);border-top:1px solid var(--rule);line-height:1.45}
.ask li p{margin-top:var(--s2);color:var(--ink-2);font-size:var(--t2)}
.ask summary{width:auto;list-style:none;display:grid;grid-template-columns:1fr auto;gap:var(--s4)}
.stages,.lane{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:var(--s7)}
.stages{font-size:var(--t1);color:var(--ink-2)}
.stages div{display:grid;grid-template-columns:repeat(5,1fr);text-align:center}
.lane{position:relative;padding-block:var(--s5)}
.lane+.lane{border-top:1px solid var(--rule)}
.lane:last-child{padding-bottom:0}
.who2 p{color:var(--ink-2);font-size:var(--t2)}
.who2 .note{color:var(--ink)}
.who2 details{margin-top:var(--s2);font-size:var(--t2);color:var(--ink-2)}
.who2 summary{display:flex;flex-wrap:wrap;align-items:center;gap:var(--s1) var(--s4);list-style:none}
.who2 summary::after,.ask summary::after{content:"+";font:400 1.3rem/1 var(--show);color:var(--ink-2)}
.who2 [open] summary::after,.ask [open] summary::after{content:"\\2212"}
summary::-webkit-details-marker{color:var(--ink-2)}
.who2 summary::-webkit-details-marker,.ask summary::-webkit-details-marker{display:none}
.checks,.count{display:inline-flex;align-items:center;gap:var(--s2);white-space:nowrap}
.checks .tube,.count .tube{width:5.5rem;height:8px}
.who2 dl{display:grid;gap:var(--s1);margin-top:var(--s2)}
.who2 dl div{display:grid;grid-template-columns:8.5rem 1fr}
.who2 dd{color:var(--ink)}
.track{position:relative;height:28px}
.track .tube{top:7px;height:14px}
.track .head{position:absolute;left:var(--at);top:0;width:28px;height:28px;margin-left:-14px;border-radius:50%;background:radial-gradient(circle at 34% 26%,#fff 0 9%,#ffffff00 32%),radial-gradient(circle at 50% 112%,color-mix(in oklab,var(--c2),#fff 60%),#ffffff00 58%),radial-gradient(circle,var(--c2),var(--c));box-shadow:inset 0 0 0 1.5px #ffffff8c,0 3px 10px -1px color-mix(in oklab,var(--c),transparent 45%)}
.join{position:absolute;z-index:-1;right:calc(-88px);fill:none;overflow:visible;margin-right:calc(88px - var(--in) - var(--gap) - 1px)}
.lane .join{top:calc(var(--s5) + 2px)}
.join path{stroke-linecap:round}
.join.open path{stroke:var(--todo-2);stroke-width:2;stroke-dasharray:1 6}
.join.landed path{stroke:var(--liquid);stroke-width:4}
.nexts{display:grid;gap:var(--s5);grid-template-columns:repeat(auto-fill,minmax(min(100%,19rem),1fr))}
.next{display:grid;grid-template-rows:auto auto 1fr auto;justify-items:start;gap:var(--s1)}
.next .badge{margin-bottom:var(--s2)}
.next p{color:var(--ink-2);font-size:var(--t2)}
.next footer{display:flex;flex-wrap:wrap;align-items:center;gap:var(--s1);width:100%;margin-top:var(--s3);padding:var(--s3) 0 0;border-top:1px solid var(--rule);color:var(--ink-2);font-size:var(--t1)}
#next>details{margin-top:var(--s4)}#next>details .nexts{margin-top:var(--s3)}.vision>details{margin-top:var(--s3)}
#next>details>summary,.vision>details>summary{font-weight:600;padding-block:var(--s1)}
.stop{position:relative;display:grid;grid-template-columns:4.5rem minmax(0,1fr);gap:var(--s4);min-height:3.75rem;padding-block:var(--s1)}
.stop .day{color:var(--ink-2)}
.stop p{display:flex;align-items:center;gap:var(--s2) var(--s5);height:1.55em}
.stop p>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.stop p::after{content:"";flex:1 1 1rem;height:4px;margin-right:calc(-1*var(--in));background:linear-gradient(90deg,#ffffff00,var(--liquid) 5rem)}
.stop .join{top:calc(var(--s1) + .775em - 12px)}
.stop::after{content:"";position:absolute;right:calc(-1*var(--in) - var(--gap) - var(--trunk)/2 - 7px);top:calc(var(--s1) + .775em + 27px);width:14px;height:14px;border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff 0 20%,#e9defc 55%,#c9b2f2);box-shadow:0 1px 4px #2a10595e}
.landed{display:grid;grid-template-columns:minmax(0,19rem) minmax(0,1fr);gap:var(--s5)}
.landed>:only-child{grid-column:1/-1}
.pace{display:grid;align-content:space-between;gap:var(--s5)}
.pace p{color:var(--ink-2)}
.pace p b{display:block;color:var(--ink);font:600 4rem/1 var(--show);letter-spacing:-.03em}
.chart div{display:flex;gap:4px;height:5rem;border-bottom:1px solid var(--rule)}
.chart i{flex:1;display:flex;align-items:end}
.chart i b{width:100%;max-width:18px;margin-inline:auto;border-radius:6px 6px 2px 2px;background:linear-gradient(90deg,var(--liquid-2),var(--liquid) 55%,var(--liquid-3));box-shadow:inset 0 1.5px 0 #ffffff80}
.chart figcaption{display:flex;justify-content:space-between;margin-top:var(--s2);font-size:var(--t1);color:var(--ink-2)}
.empty{color:var(--ink-2)}
.milestones{display:grid;gap:var(--s6) var(--s7);grid-template-columns:repeat(auto-fill,minmax(min(100%,16rem),1fr))}
.milestones h4{font-size:var(--t3);font-weight:600;line-height:1.35}
.milestones p{color:var(--ink-2);font-size:var(--t2);margin-top:var(--s1)}
.milestones .count{margin-top:var(--s2)}
.row{display:grid;grid-template-columns:8rem minmax(0,1fr) minmax(0,10rem);gap:var(--s1) var(--s5);padding-block:var(--s2);border-top:1px solid var(--rule);font-size:var(--t2);color:var(--ink-2)}
.row b{color:var(--ink);font-weight:600}
.row .word{color:var(--c)}
.row>:last-child{text-align:right}
.map{margin-top:var(--s3)}
.project .body{display:grid;gap:var(--s4);overflow-x:auto}
.project table{border-collapse:collapse}.project th,.project td{text-align:left;padding:var(--s2) var(--s4) var(--s2) 0;vertical-align:top;border-bottom:1px solid var(--rule)}
.failed .fail{color:var(--stopped);font-weight:600}
footer{display:grid;gap:var(--s2);padding:var(--s7) calc(var(--gap) + var(--trunk)) 0 0;color:var(--ink-2);font-size:var(--t2)}
footer details p{margin-top:var(--s2);max-width:48rem}
::view-transition-group(*){animation-duration:.7s;animation-timing-function:cubic-bezier(.3,1.2,.4,1)}
@media(prefers-contrast:more),(prefers-reduced-transparency:reduce){.bar{background:var(--solid);-webkit-backdrop-filter:none;backdrop-filter:none}}
@media(max-width:58rem){#stamp{display:none}}
@media(max-width:52rem){
:root{--trunk:12px;--gap:var(--s3);--in:var(--s5)}.sheet{border-radius:22px}
.bar{overflow-x:auto;scrollbar-width:none;padding-left:var(--s2)}.bar>b{display:none}
.stages{display:none}.lane{grid-template-columns:1fr;gap:var(--s4)}
.landed,.row{grid-template-columns:1fr}.row>:last-child{text-align:left}
.join,.stop p::after{display:none}
.stop{min-height:0;padding-block:var(--s2);grid-template-columns:3.75rem minmax(0,1fr)}.stop p{height:auto;flex-wrap:wrap}.stop p>span:first-child{white-space:normal}
.stop::after{width:8px;height:8px;right:calc(-1*var(--in) - var(--gap) - var(--trunk)/2 - 4px);top:1.1rem}
.chart div{gap:2px}.strip .tube{height:24px}
}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}::view-transition-group(*),::view-transition-old(*),::view-transition-new(*){animation:none!important}}
`;

// Rewrites each time to "N minutes ago" as the page is read. Where `aep board
// --serve` serves the page it also listens for a new build and puts it in
// place, whatever is folded open and the place on the page kept.
const SCRIPT = `{
const ago=()=>{for(const t of document.querySelectorAll('time[data-ago]')){const s=Math.max(0,(Date.now()-Date.parse(t.dateTime))/1e3);if(!isFinite(s))continue;const m=Math.round(s/60),h=Math.round(m/60),d=Math.round(h/24);const n=(v,w)=>v+' '+w+(v===1?'':'s')+' ago';t.textContent=s<90?'just now':m<90?n(m,'minute'):h<36?n(h,'hour'):d<21?n(d,'day'):n(Math.round(d/7),'week')}};
ago();setInterval(ago,3e4);
${LENS}
if(document.documentElement.dataset.live!==undefined){
const how=(text)=>{const at=document.getElementById('how');if(at)at.textContent=text};
const swap=async()=>{
const answer=await fetch('/',{cache:'no-store'});if(!answer.ok)return;
const next=new DOMParser().parseFromString(await answer.text(),'text/html');
const put=()=>{const open=[...document.querySelectorAll('details[open][id]')].map((d)=>d.id);
document.getElementById('board').replaceWith(document.adoptNode(next.getElementById('board')));document.title=next.title;
for(const id of open){const d=document.getElementById(id);if(d)d.open=true}
how('Live, last change');ago();lens()};
if(document.startViewTransition&&!document.hidden)document.startViewTransition(put);else put()};
const feed=new EventSource('/events');
feed.onopen=()=>how('Live, last change');
feed.onerror=()=>how('Not connected, last change');
feed.addEventListener('build',()=>swap().catch(()=>how('Not connected, last change')));
}}`;

/** The board's body, from the view `board.mjs` builds (`viewOf`). */
function renderBody(data) {
  return `<div id="board">
${renderHeader(data)}
<main>
<div class="line">
${[renderWaiting(data), renderFlight(data), renderNext(data), renderMerges(data)].filter(Boolean).join('\n')}
</div>
<div class="rest">
${[renderMaps(data), renderProject(data.hook)].filter(Boolean).join('\n')}
</div>
</main>
${renderFooter(data)}
</div>`;
}

/** The whole page `aep board` writes: one file that loads nothing. */
function renderPage(data) {
  const name = escape(data.repoName);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="AEP board">
<title>${name}: progress</title>
<meta name="claude:search" content="A progress board for the software project ${name}: what needs a person, the efforts under way and the stage each has reached, what comes next, and what landed on the default branch. A status page, dashboard or roadmap tracker.">
<style>${CSS}</style>
</head>
<body>
${renderBody(data)}
<script>${SCRIPT}</script>
</body>
</html>
`;
}

export { CSS, SCRIPT, dayOf, escape, renderBody, renderPage, visionTitle };
