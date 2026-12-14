// The progress board: one self-contained page built from the repository alone.
//
//   node .aep/scripts/aep.mjs board [--out <dir>]
//
// Writes `index.html` to the main checkout's `.aep/scratch/board/` (per clone,
// never committed), or to `--out <dir>`. The page holds each active vision's
// map, its milestones, the efforts in flight with their checks and levels, the
// efforts merged over the last 30 days, and what waits on the human. It reads
// files and git, and nothing else: no network, no forge, no sweep. The page
// loads nothing either: its style and its one small script are inline.
//
// The project hook
// ----------------
// A repository adds sections of its own with `.aep/board.mjs` in its main
// checkout. The file is the repository's, committed with it; AEP never writes
// it. It exports one function:
//
//   export async function sections(context) {
//     return [{ title: 'Evals', html: '<p>...</p>' }];
//   }
//
// `context` holds:
//   repo     the main checkout's path
//   aep      the main checkout's `.aep/` path
//   base     the default branch's remote copy as last fetched, else the local
//            default branch, or null where none resolves
//   board    what `aep status --json` reads for this repository: `version`,
//            `effort_cap`, `visions`, `efforts`, `disk`
//   visions  each active vision's map as the page draws it: `{ slug, title,
//            rows: [{ slug, outcome, deps, state, effort }], milestones }`,
//            where `state` is merged, flight, blocked or ready
//   merges   `{ commits: [{ sha, at, subject, efforts }], window }`: the
//            commits on the base that added an effort's spec, newest first, and
//            the 30-day window the chart counts
//   escape   escapes text for HTML; use it on every value the hook did not write
//
// It returns an array of `{ title, html }`, or a promise of one. `title` is
// text and is escaped; `html` is the hook's own markup, placed as given, so the
// hook escapes what it puts in it.
//
// The hook runs in a Node process of its own, started in the main checkout, so
// `context` arrives as JSON (`escape` is the runner's own) and the answer
// must be JSON too. A hook that throws, returns another shape, exits before it
// answers, or takes longer than 20 seconds (it is then killed) is reported on
// the page as a section of its own, and the board is still written. Timers and
// servers a hook leaves running end with its process once it answers; a child
// process it starts that holds the output open is not, and the build then
// waits for the timeout before it takes the answer.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { boardFor, knownBase } from './aep.mjs';
import { STAGES, aepHome, effortRank } from './contract.mjs';

const WINDOW_DAYS = 30;
const HOOK_TIMEOUT = 20000;

// --- reading -------------------------------------------------------------------

function git(cwd, args) {
  try {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 64 * 1024 * 1024,
      env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
    }).replace(/\s+$/, '');
  } catch {
    return null;
  }
}

/** The body of one `# <heading>` section, up to the next top-level heading. */
function section(text, heading) {
  const match = new RegExp(`^#\\s+${heading}\\s*$([\\s\\S]*?)(?=^#\\s|(?![\\s\\S]))`, 'im').exec(String(text ?? ''));
  return match ? match[1] : null;
}

/** The first Markdown table in `text`, as rows of cells, the separator dropped. */
function table(text) {
  const rows = [];
  let started = false;
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('|')) {
      if (started) break;
      continue;
    }
    started = true;
    const cells = trimmed.replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, '|'));
    if (cells.every((cell) => /^:?-{2,}:?$/.test(cell))) continue;
    rows.push(cells);
  }
  return rows;
}

const NUMBERED = /^(\d+)-(.+)$/;

/** True where an effort directory is the one a map's slug names: `12-csv` is `csv` and `12-csv`. */
function names(dir, slug) {
  if (!slug) return false;
  if (dir === slug) return true;
  const d = NUMBERED.exec(dir);
  const s = NUMBERED.exec(slug);
  const rest = d ? d[2] : dir;
  if (s) return Boolean(d) && d[1] === s[1] && rest === s[2];
  return rest === slug;
}

/** A vision's `# Efforts` table: `{ slug, outcome, deps }` per row. */
function mapRows(text) {
  // A Markdown table's first row is its header.
  const rows = table(section(text, 'Efforts')).slice(1);
  return rows.map(([first = '', deps = '']) => {
    const match = /^`?([a-z0-9][a-z0-9-]*)`?\s*:\s*(.*)$/i.exec(first);
    return {
      slug: match ? match[1] : null,
      outcome: match ? match[2].trim() : first,
      deps: deps.split(/,|;|\band\b/).map((dep) => dep.trim().replace(/[`#]/g, '').trim())
        .filter((dep) => dep && !/^(-|–|—|none|n\/a)$/i.test(dep)),
    };
  });
}

/**
 * Each map row's state: merged, flight (an open effort holds it), blocked (a
 * dependency has not merged) or ready (not started, nothing in its way).
 */
function mapOf(vision, open, mergedAll) {
  const text = fs.existsSync(vision.file) ? fs.readFileSync(vision.file, 'utf8') : '';
  const rows = mapRows(text);
  const ownMerged = vision.merged ?? [];
  const pick = (list, slug) => list.filter((dir) => names(dir, slug)).sort().at(-1) ?? null;
  for (const row of rows) {
    const mergedOwn = pick(ownMerged, row.slug);
    const flightOwn = open.find((effort) => effort.vision === vision.slug && names(effort.effort, row.slug));
    const flightAny = open.find((effort) => names(effort.effort, row.slug));
    const mergedAny = pick(mergedAll, row.slug);
    if (mergedOwn) Object.assign(row, { state: 'merged', effort: mergedOwn });
    else if (flightOwn || flightAny) Object.assign(row, { state: 'flight', effort: (flightOwn ?? flightAny).effort, open: flightOwn ?? flightAny });
    else if (mergedAny) Object.assign(row, { state: 'merged', effort: mergedAny });
    else Object.assign(row, { state: null, effort: null });
  }
  // A dependency is a row's slug, or a number (`75`) naming a row or an effort.
  const depRow = (dep) => (/^\d+$/.test(dep)
    ? rows.find((item) => item.slug?.startsWith(`${dep}-`) || item.effort?.startsWith(`${dep}-`))
    : rows.find((item) => item.slug && (item.slug === dep || names(item.effort ?? '', dep) || names(dep, item.slug))));
  const mergedDep = (dep) => {
    const row = depRow(dep);
    if (row) return row.state === 'merged';
    return mergedAll.some((dir) => (/^\d+$/.test(dep) ? dir.startsWith(`${dep}-`) : names(dir, dep)));
  };
  for (const row of rows) {
    if (row.state) continue;
    row.waitsOn = row.deps.filter((dep) => !mergedDep(dep)).map((dep) => depRow(dep)?.slug ?? dep);
    row.state = row.waitsOn.length ? 'blocked' : 'ready';
  }
  return rows;
}

/** A vision's `# Milestones` table, with how many of the efforts each row names have merged. */
function milestonesOf(text, rows, open, mergedAll) {
  const found = table(section(text, 'Milestones'));
  if (found.length < 2) return null;
  const [head, ...body] = found;
  const known = [...new Set([
    ...rows.filter((row) => row.slug).map((row) => row.slug),
    ...open.map((effort) => effort.effort),
    ...mergedAll,
  ])];
  const isMerged = (slug) => {
    const row = rows.find((item) => item.slug === slug);
    if (row) return row.state === 'merged';
    return mergedAll.includes(slug);
  };
  return {
    head,
    rows: body.map((cells) => {
      const line = cells.join(' ');
      const named = known.filter((slug) => new RegExp(`(^|[^a-z0-9-])${slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z0-9-])`, 'i').test(line));
      // A map row named by its slug and also by its effort's directory counts once.
      const slugs = named.filter((slug) => !named.some((other) => other !== slug && rows.some((row) => row.slug === other && row.effort === slug)));
      return { cells, efforts: slugs, merged: slugs.filter(isMerged).length };
    }),
  };
}

/**
 * The commits on the base that added an effort's spec, newest first: one
 * `git log` over the first-parent history.
 */
function mergesOf(repo, base, aepRel) {
  if (!base) return [];
  const SEP = '\u001f';
  const prefix = `${aepRel}/efforts/`;
  const args = (diffMerges) => ['log', '--first-parent', ...diffMerges, `--format=@@${SEP}%H${SEP}%ct${SEP}%s`, '--name-only', '--diff-filter=A', base, '--', `${prefix}*/spec.md`];
  // Older git has no --diff-merges, and there -m with --first-parent says the same.
  const out = git(repo, args(['--diff-merges=first-parent'])) ?? git(repo, args(['-m'])) ?? '';
  const commits = [];
  let current = null;
  for (const line of out.split(/\r?\n/)) {
    if (line.startsWith(`@@${SEP}`)) {
      const [, sha, at, ...subject] = line.split(SEP);
      current = { sha, at: Number(at) * 1000, subject: subject.join(SEP), efforts: [] };
      commits.push(current);
      continue;
    }
    const file = line.trim();
    if (!current || !file.startsWith(prefix)) continue;
    const parts = file.slice(prefix.length).split('/');
    if (parts.length === 2 && parts[1] === 'spec.md' && !current.efforts.includes(parts[0])) current.efforts.push(parts[0]);
  }
  return commits.filter((commit) => commit.efforts.length);
}

/** A time as its local `YYYY-MM-DD`. */
function dayOf(at) {
  const date = new Date(at);
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The last `WINDOW_DAYS` local days to `now`, with the efforts merged on each, each effort once. */
function windowOf(commits, now) {
  const today = new Date(now);
  const days = [];
  for (let back = WINDOW_DAYS - 1; back >= 0; back -= 1) {
    const day = dayOf(new Date(today.getFullYear(), today.getMonth(), today.getDate() - back, 12).getTime());
    days.push({ day, efforts: [] });
  }
  const byDay = new Map(days.map((entry) => [entry.day, entry]));
  const seen = new Set();
  for (const commit of [...commits].reverse()) {
    const entry = byDay.get(dayOf(commit.at));
    if (!entry) continue;
    for (const effort of commit.efforts) {
      if (seen.has(effort)) continue;
      seen.add(effort);
      entry.efforts.push(effort);
    }
  }
  return { from: days[0].day, to: days.at(-1).day, count: seen.size, days };
}

/** Each local branch's tip time, in one call. */
function branchTimes(repo) {
  const times = new Map();
  for (const line of (git(repo, ['for-each-ref', '--format=%(refname:short)%09%(committerdate:unix)', 'refs/heads']) ?? '').split(/\r?\n/)) {
    const [name, at] = line.split('\t');
    if (name && at) times.set(name, Number(at) * 1000);
  }
  return times;
}

// --- the project hook ----------------------------------------------------------

/** Marks the runner's answer on stdout, so whatever the hook prints is not read as it. */
const MARK = '\u0000aep-board-hook\u0000';

/**
 * Runs in a child process of its own, so a hook that never settles, leaves a
 * timer or a server open, or calls `process.exit` cannot hang or end the
 * build. It reads the context as JSON on stdin, gives the hook its own
 * `escape`, and writes the hook's answer after the mark, then exits.
 */
const RUNNER = `
import { pathToFileURL } from 'node:url';
const MARK = ${JSON.stringify(MARK)};
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const say = (answer) => process.stdout.write(MARK + JSON.stringify(answer), () => process.exit(0));
let input = '';
for await (const chunk of process.stdin) input += chunk;
try {
  const mod = await import(pathToFileURL(process.argv[1]).href);
  if (typeof mod.sections !== 'function') say({ error: 'it exports no sections function' });
  else say({ result: (await mod.sections({ ...JSON.parse(input), escape })) ?? null });
} catch (error) {
  say({ error: error?.message ?? String(error) });
}
`;

function hookTimeout() {
  const wanted = Number(process.env.AEP_BOARD_HOOK_TIMEOUT_MS);
  return Number.isFinite(wanted) && wanted > 0 ? wanted : HOOK_TIMEOUT;
}

function hookSections(file, context) {
  if (!fs.existsSync(file)) return { state: 'none', sections: [] };
  const failed = (message) => ({ state: 'failed', message, sections: [{ title: 'The project\'s board hook failed', failed: true, html: `<p class="fail">${escape(`the project's board hook failed: ${message}`)}</p><p class="muted">Fix <code>${escape(file)}</code>: it exports <code>sections(context)</code>, returning an array of <code>{ title, html }</code>. The rest of the board is complete.</p>` }] });
  const timeout = hookTimeout();
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', RUNNER, file], {
    cwd: context.repo,
    input: JSON.stringify(context),
    encoding: 'utf8',
    timeout,
    killSignal: 'SIGKILL',
    maxBuffer: 64 * 1024 * 1024,
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  const at = String(child.stdout ?? '').lastIndexOf(MARK);
  let answer = null;
  if (at !== -1) {
    try {
      answer = JSON.parse(child.stdout.slice(at + MARK.length));
    } catch {
      answer = null;
    }
  }
  if (answer?.error !== undefined) return failed(String(answer.error));
  if (!answer || !('result' in answer)) {
    if (child.error?.code === 'ENOBUFS') return failed('it printed more than 64 MB, so its answer could not be read');
    if (child.error?.code === 'ETIMEDOUT' || (child.signal && !child.status)) return failed(`it took longer than ${Math.round(timeout / 100) / 10} seconds`);
    const said = String(child.stderr ?? '').trim().split(/\r?\n/).filter(Boolean).at(-1);
    return failed(`it ended with exit code ${child.status ?? 'none'} before returning its sections${said ? `: ${said}` : ''}`);
  }
  const result = answer.result;
  if (!Array.isArray(result)) return failed(`it returned ${result === null ? 'nothing' : typeof result}, not an array of { title, html }`);
  const bad = result.findIndex((item) => !item || typeof item.title !== 'string' || typeof item.html !== 'string');
  if (bad !== -1) return failed(`item ${bad + 1} it returned is not a { title, html } of strings`);
  return { state: 'ok', sections: result.map((item) => ({ title: item.title, html: item.html })) };
}

// --- writing -------------------------------------------------------------------

/** Escapes text for HTML and SVG. */
export function escape(value) {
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

/**
 * Text with the human's profile path written as `~/.aep/profile.md`: the page
 * is shared, and an absolute path names the person's account.
 */
function homeless(text) {
  return String(text ?? '').split(path.join(aepHome(), 'profile.md')).join('~/.aep/profile.md');
}

/** A vision's name: its first heading where that is a title, not the template's `# Vision`, else its slug. */
const visionTitle = (vision) => (vision.title && !/^vision$/i.test(vision.title) ? vision.title
  : vision.slug.charAt(0).toUpperCase() + vision.slug.slice(1).replace(/-/g, ' '));

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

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

const STATE = {
  merged: 'Merged',
  flight: 'In flight',
  blocked: 'Blocked',
  ready: 'Not started',
};

const pill = (state, text = STATE[state]) => `<span class="pill s-${state}"><i aria-hidden="true"></i>${escape(text)}</span>`;

function checksBar(checks) {
  const total = checks?.total ?? 0;
  const ticked = checks?.ticked ?? 0;
  if (!total) return '<span class="muted">no checks yet</span>';
  return `<span class="checks"><span class="meter" role="img" aria-label="${ticked} of ${total} checks ticked"><span style="width:${((100 * ticked) / total).toFixed(1)}%"></span></span><span><b>${ticked}</b> of ${plural(total, 'check')}</span></span>`;
}

/** Five segments, one per stage: done, the current one, to come; then the stage's name and the effort's key number. */
function stageBar(effort) {
  if (!effort?.stage) return '';
  const at = effort.stage_index ?? STAGES.indexOf(effort.stage);
  const label = effort.stage_label ?? `${effort.stage}${effort.stage_round ? ` ${effort.stage_round}` : ''}`;
  const segments = STAGES.map((stage, i) => `<span class="${i < at ? 'done' : i === at ? 'now' : 'todo'}" title="${stage}"></span>`).join('');
  const measure = effort.measure ? `<span class="measure">${escape(effort.measure)}</span>` : '';
  return `<span class="stage"><span class="stages" role="img" aria-label="stage ${at + 1} of ${STAGES.length}: ${escape(label)}">${segments}</span><b>${escape(label)}</b>${measure}</span>`;
}

function renderHeader(data) {
  const { board, repoName, now, waitingCount, window: win, visions } = data;
  const mapTotal = visions.reduce((sum, vision) => sum + vision.rows.length, 0);
  const mapMerged = visions.reduce((sum, vision) => sum + vision.rows.filter((row) => row.state === 'merged').length, 0);
  const tiles = [
    visions.length ? ['map', mapMerged, `of ${mapTotal} mapped ${mapTotal === 1 ? 'effort' : 'efforts'} merged`] : null,
    ['flight', board.efforts.length, `${board.efforts.length === 1 ? 'effort' : 'efforts'} in flight`],
    ['waiting', waitingCount, waitingCount === 1 ? 'thing waits on you' : 'things wait on you'],
    ['merges', win.count, `${win.count === 1 ? 'effort' : 'efforts'} merged in ${WINDOW_DAYS} days`],
  ].filter(Boolean);
  const notice = homeless(board.effort_cap?.notice ?? '');
  return `<header class="top">
<p class="kicker">${escape(repoName)}${board.version ? ` <span class="dotsep">·</span> AEP ${escape(board.version)}` : ''} <span class="dotsep">·</span> built ${when(now)}</p>
<h1>${waitingCount ? `${plural(waitingCount, 'thing')} ${waitingCount === 1 ? 'waits' : 'wait'} on you` : 'Nothing waits on you'}</h1>
<nav class="tiles" aria-label="Parts of the board">${tiles.map(([id, n, label]) => `<a class="tile${id === 'waiting' && n ? ' hot' : ''}" href="#${id}"><b>${n}</b><span>${escape(label)}</span></a>`).join('')}</nav>
${notice ? `<p class="cap" id="cap"><span class="caplabel">Effort cap</span>${escape(notice.charAt(0).toUpperCase() + notice.slice(1))}.</p>` : ''}
</header>`;
}

function renderMaps(data) {
  const { visions } = data;
  const parts = visions.map((vision) => {
    const counts = { merged: 0, flight: 0, blocked: 0, ready: 0 };
    for (const row of vision.rows) counts[row.state] += 1;
    const total = vision.rows.length;
    const title = visionTitle(vision);
    if (!total) {
      return `<article class="vision"><h3>${escape(title)}</h3><p class="muted">No map yet: add an <code># Efforts</code> table to <code>visions/${escape(vision.slug)}.md</code>.</p></article>`;
    }
    const track = ['merged', 'flight', 'ready', 'blocked'].filter((state) => counts[state])
      .map((state) => `<span class="s-${state}" style="flex:${counts[state]}"></span>`).join('');
    const legend = ['merged', 'flight', 'ready', 'blocked'].filter((state) => counts[state])
      .map((state) => `<span><i class="sw s-${state}" aria-hidden="true"></i><b>${counts[state]}</b> ${STATE[state].toLowerCase()}</span>`).join('');
    const rows = vision.rows.map((row) => {
      let detail = '';
      if (row.state === 'merged') {
        const at = data.mergedAt.get(row.effort);
        const as = row.effort !== row.slug ? ` as <code>${escape(row.effort)}</code>` : '';
        detail = `<span class="muted">merged${as}${at ? ` on ${escape(dayLabel(dayOf(at)))}` : ''}</span>`;
      }
      else if (row.state === 'flight') {
        const level = row.open?.effort_level ? `<span class="level">effort ${escape(row.open.effort_level)}</span>` : '';
        detail = `${stageBar(row.open)}${checksBar(row.open?.checks)}${level}`;
      } else if (row.state === 'blocked') detail = `<span>waits on ${row.waitsOn.map((dep) => `<code>${escape(dep)}</code>`).join(', ')}</span>`;
      else detail = `<span class="muted">${row.deps.length ? 'ready: what it needs has merged' : 'ready: it needs nothing first'}</span>`;
      return `<li class="row r-${row.state}">${pill(row.state)}<div class="what"><code class="slug">${escape(row.slug ?? '?')}</code><span>${inline(row.outcome)}</span></div><div class="detail">${detail}</div></li>`;
    }).join('');
    const lowered = vision.effort_cap && data.board.effort_cap && vision.effort_cap !== data.board.effort_cap.level
      ? ` <span class="muted">Its efforts are capped at ${escape(vision.effort_cap)}.</span>` : '';
    return `<article class="vision">
<div class="vhead"><h3>${escape(title)}</h3><p><b>${counts.merged}</b> of ${plural(total, 'effort')} merged.${lowered}</p></div>
<div class="track" role="img" aria-label="${counts.merged} merged, ${counts.flight} in flight, ${counts.ready} not started, ${counts.blocked} blocked">${track}</div>
<div class="legend">${legend}</div>
<ol class="map">${rows}</ol>
${renderMilestones(vision)}
</article>`;
  });
  return `<section id="map" aria-labelledby="map-h">
<div class="head"><h2 id="map-h">${visions.length ? (visions.length === 1 ? 'The vision\'s map' : `${visions.length} visions, mapped`) : 'No active vision'}</h2>
<p>${visions.length ? 'Every effort a vision plans, in its order, and where each stands.' : 'A vision\'s map of efforts appears here once one is active.'}</p></div>
${parts.join('\n')}
</section>`;
}

function renderMilestones(vision) {
  const ms = vision.milestones;
  if (!ms) return '';
  const head = ms.head.map((cell) => `<th scope="col">${inline(cell)}</th>`).join('');
  const rows = ms.rows.map((row) => {
    const cells = ms.head.map((_, i) => `<td>${inline(row.cells[i] ?? '')}</td>`).join('');
    const count = row.efforts.length
      ? `<span class="checks"><span class="meter" role="img" aria-label="${row.merged} of ${row.efforts.length} merged"><span style="width:${((100 * row.merged) / row.efforts.length).toFixed(1)}%"></span></span><span><b>${row.merged}</b> of ${row.efforts.length} merged</span></span>`
      : '<span class="muted">names no effort</span>';
    return `<tr>${cells}<td class="msc">${count}</td></tr>`;
  }).join('');
  return `<div class="milestones" id="milestones-${escape(vision.slug)}"><h4>Milestones</h4><div class="scroll"><table><thead><tr>${head}<th scope="col">Efforts</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}

function renderFlight(data) {
  const { board, times, outcomes } = data;
  const cards = board.efforts.map((effort) => {
    const above = effort.effort_level && effort.cap && effortRank(effort.effort_level) > effortRank(effort.cap);
    const level = effort.effort_level
      ? `<span class="level${above ? ' warn' : ''}">effort ${escape(effort.effort_level)}${above ? `, above its cap of ${escape(effort.cap)}` : ''}</span>`
      : '<span class="level muted">no effort level</span>';
    const last = effort.last ? effort.last.replace(/\s*\([^)]*\)\s*$/, '') : '';
    const at = times.get(effort.branch);
    const ready = effort.status === 'implemented';
    const waits = (effort.waiting ?? []).length;
    const outcome = outcomes.get(effort.effort);
    return `<article class="card">
<header><h3><code>${escape(effort.effort)}</code></h3><span class="status${ready ? ' good' : ''}">${escape(ready ? 'ready to merge' : effort.status)}</span></header>
${outcome ? `<p>${inline(outcome)}</p>` : ''}
<div class="facts">${stageBar(effort)}${checksBar(effort.checks)}${level}</div>
<p class="meta">${effort.vision ? `vision <b>${escape(effort.vision)}</b>` : 'beside any vision'}${effort.branch && effort.branch !== effort.effort ? ` <span class="dotsep">·</span> branch <code>${escape(effort.branch)}</code>` : ''}${waits ? ` <span class="dotsep">·</span> <a href="#waiting">${plural(waits, 'thing')} for you</a>` : ''}</p>
${last ? `<p class="meta last">last: <code>${escape(last.split(' ')[0])}</code> ${escape(last.split(' ').slice(1).join(' '))}${at ? `, ${when(at)}` : ''}</p>` : ''}
</article>`;
  });
  return `<section id="flight" aria-labelledby="flight-h">
<div class="head"><h2 id="flight-h">${board.efforts.length ? `${plural(board.efforts.length, 'effort')} in flight` : 'Nothing in flight'}</h2>
<p>Each open effort: its stage (plan, build, prove, review, land), its checks ticked, and the reasoning effort it runs at.</p></div>
${cards.length ? `<div class="cards">${cards.join('')}</div>` : '<p class="empty">No effort is open.</p>'}
</section>`;
}

function renderChart(win) {
  const W = 600;
  const H = 150;
  const top = 18;
  const bottom = 22;
  const plot = H - top - bottom;
  const slot = W / win.days.length;
  const bar = Math.min(14, slot - 4);
  const max = Math.max(1, ...win.days.map((d) => d.efforts.length));
  const base = top + plot;
  const bars = win.days.map((d, i) => {
    const n = d.efforts.length;
    const x = i * slot + (slot - bar) / 2;
    const tip = `${dayLabel(d.day, { year: true })}: ${n ? `${plural(n, 'effort')} merged (${d.efforts.join(', ')})` : 'none merged'}`;
    let mark = '';
    if (n) {
      const h = Math.max(2, (plot * n) / max);
      const r = Math.min(4, h, bar / 2);
      const y = base - h;
      mark = `<path class="bar" d="M${x.toFixed(1)} ${base}V${(y + r).toFixed(1)}Q${x.toFixed(1)} ${y.toFixed(1)} ${(x + r).toFixed(1)} ${y.toFixed(1)}H${(x + bar - r).toFixed(1)}Q${(x + bar).toFixed(1)} ${y.toFixed(1)} ${(x + bar).toFixed(1)} ${(y + r).toFixed(1)}V${base}Z"/><text class="val" x="${(x + bar / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}">${n}</text>`;
    }
    return `<g class="day"><title>${escape(tip)}</title><rect class="hit" x="${(i * slot).toFixed(1)}" y="0" width="${slot.toFixed(1)}" height="${H}"/>${mark}</g>`;
  }).join('');
  const label = (i, anchor) => `<text class="axis" x="${(i * slot + slot / 2).toFixed(1)}" y="${H - 5}" text-anchor="${anchor}">${escape(dayLabel(win.days[i].day))}</text>`;
  const mid = Math.floor(win.days.length / 2);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escape(`Efforts merged per day, ${dayLabel(win.from, { year: true })} to ${dayLabel(win.to, { year: true })}: ${win.count} in all`)}"><line class="base" x1="0" x2="${W}" y1="${base}" y2="${base}"/>${bars}${label(0, 'start')}${label(mid, 'middle')}${label(win.days.length - 1, 'end')}</svg>`;
}

function renderMerges(data) {
  const { window: win, commits, base, baseSha } = data;
  if (!base) {
    return `<section id="merges" aria-labelledby="merges-h"><div class="head"><h2 id="merges-h">No merges to count</h2><p>No default branch resolves here, so nothing has merged into one.</p></div></section>`;
  }
  const span = `${dayLabel(win.from, { year: true })} to ${dayLabel(win.to, { year: true })}`;
  const latest = commits.slice(0, 8).map((commit) => `<li><span class="date">${escape(dayLabel(dayOf(commit.at), { year: true }))}</span><span class="subj">${inline(commit.subject)}</span><span class="muted">${commit.efforts.map((effort) => `<code>${escape(effort)}</code>`).join(' ')}</span></li>`).join('');
  const busy = win.days.filter((d) => d.efforts.length);
  const tableView = busy.length
    ? `<details class="tv"><summary>The chart as a table</summary><table><thead><tr><th scope="col">Day</th><th scope="col">Efforts merged</th></tr></thead><tbody>${busy.map((d) => `<tr><td>${escape(dayLabel(d.day, { year: true }))}</td><td>${d.efforts.map((effort) => `<code>${escape(effort)}</code>`).join(', ')}</td></tr>`).join('')}</tbody></table></details>`
    : '';
  return `<section id="merges" aria-labelledby="merges-h">
<div class="head"><h2 id="merges-h">${plural(win.count, 'effort')} merged from ${escape(span)}</h2>
<p>Efforts whose spec reached <code>${escape(base)}</code>${baseSha ? ` (at <code>${escape(baseSha)}</code>)` : ''}, by day, each effort counted once.</p></div>
<div class="panel">${renderChart(win)}${tableView}</div>
${latest ? `<h3 class="sub">Latest merges</h3><ol class="latest">${latest}</ol>` : '<p class="empty">No effort has merged yet.</p>'}
</section>`;
}

/** What waits on the human: each effort's waiting items, the disk's warnings, and problems with the cap. */
function waitingOf(board) {
  const groups = [];
  for (const effort of board.efforts) {
    if ((effort.waiting ?? []).length) groups.push({ name: effort.effort, code: true, items: effort.waiting });
  }
  const disk = board.disk?.warnings ?? [];
  if (disk.length) groups.push({ name: 'Disk', items: disk });
  const cap = (board.effort_cap?.problems ?? []).map(homeless);
  if (cap.length) groups.push({ name: 'Effort cap', items: cap });
  return groups;
}

function renderWaiting(data) {
  const { groups, waitingCount } = data;
  const body = groups.map((group) => `<article class="ask"><h3>${group.code ? `<code>${escape(group.name)}</code>` : escape(group.name)}</h3><ul>${group.items.map((item) => `<li>${inline(item)}</li>`).join('')}</ul></article>`).join('');
  return `<section id="waiting" aria-labelledby="waiting-h">
<div class="head"><h2 id="waiting-h">${waitingCount ? `Waiting on you: ${waitingCount}` : 'Nothing waits on you'}</h2>
<p>Each open effort's <code># Needs you</code>, what the disk and the effort cap ask of you.</p></div>
${body ? `<div class="asks">${body}</div>` : '<p class="empty">Every open effort can go on without you.</p>'}
</section>`;
}

function renderProject(hook) {
  return hook.sections.map((item, i) => `<section class="project${item.failed ? ' failed' : ''}" id="project-${i + 1}" aria-labelledby="project-${i + 1}-h">
<div class="head"><h2 id="project-${i + 1}-h">${escape(item.title)}</h2></div>
<div class="body">${item.html}</div>
</section>`).join('\n');
}

const CSS = `
:root{color-scheme:light;--bg:#f7f7f5;--surface:#fff;--sunk:#efeeeb;--rule:#e3e1dc;--text:#1b1b1a;--text-2:#5f5e5a;--act:#257de0;--act-soft:#e3eefb;--ink:#2a2a28;--warn:#8a5a00;--warn-bg:#fdf3dc;--good:#0d7a2f;--good-bg:#e2f4e7;
--g1:.25rem;--g2:.5rem;--g3:.75rem;--g4:1rem;--g5:1.5rem;--g6:2rem;--g7:3rem;--r:.625rem;--mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
@media (prefers-color-scheme:dark){:root{color-scheme:dark;--bg:#121314;--surface:#1b1c1e;--sunk:#242528;--rule:#2e3033;--text:#ececea;--text-2:#a3a29d;--act:#338ced;--act-soft:#1c2a3b;--ink:#e2e1dd;--warn:#f0b44a;--warn-bg:#3a2d12;--good:#4cc38a;--good-bg:#173022}}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--text);font:400 15px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-variant-numeric:tabular-nums}
main{max-width:64rem;margin:0 auto;padding:var(--g6) clamp(1rem,4vw,2rem) var(--g7)}
h1,h2,h3,h4,p{margin:0}
a{color:var(--act)}
code{font-family:var(--mono);font-size:.88em}
b{font-weight:650}
.muted{color:var(--text-2)}
.dotsep{color:var(--text-2);padding:0 .15em}
.top{display:grid;gap:var(--g4);padding-bottom:var(--g6)}
.kicker{color:var(--text-2);font-size:.875rem}
h1{font-size:clamp(1.6rem,1.2rem + 2vw,2.25rem);line-height:1.15;letter-spacing:-.02em;font-weight:700}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(10rem,1fr));gap:var(--g3)}
.tile{display:grid;gap:var(--g1);padding:var(--g3) var(--g4);background:var(--surface);border:1px solid var(--rule);border-radius:var(--r);color:inherit;text-decoration:none}
.tile:hover{border-color:var(--act)}
.tile b{font-size:1.5rem;line-height:1.1}
.tile span{color:var(--text-2);font-size:.85rem}
.tile.hot{border-color:var(--warn);background:var(--warn-bg)}
.cap{font-size:.875rem;color:var(--text-2);padding:var(--g3) var(--g4);border-left:3px solid var(--act);background:var(--act-soft);border-radius:0 var(--r) var(--r) 0}
.caplabel{display:block;font-weight:650;color:var(--text);margin-bottom:var(--g1)}
section{padding:var(--g6) 0;border-top:1px solid var(--rule);display:grid;gap:var(--g4)}
.head{display:grid;gap:var(--g1)}
h2{font-size:1.25rem;letter-spacing:-.01em;font-weight:700}
.head p{color:var(--text-2);font-size:.9rem}
h3{font-size:1rem;font-weight:650}
h3.sub,h4{font-size:.8rem;text-transform:uppercase;letter-spacing:.06em;color:var(--text-2);font-weight:650}
.empty{color:var(--text-2);padding:var(--g4);background:var(--surface);border:1px dashed var(--rule);border-radius:var(--r)}
.vision{display:grid;gap:var(--g3)}
.vision+.vision{margin-top:var(--g5)}
.vhead{display:flex;flex-wrap:wrap;align-items:baseline;gap:var(--g2) var(--g4)}
.vhead p{color:var(--text-2);font-size:.9rem}
.stage{display:inline-flex;align-items:center;gap:var(--g2);font-size:.85rem}
.stages{display:inline-flex;gap:2px}
.stages span{width:.9rem;height:.5rem;border-radius:2px;box-shadow:inset 0 0 0 1px var(--rule)}
.stages .done{background:var(--ink);box-shadow:none}
.stages .now{background:var(--act);box-shadow:none}
.measure{color:var(--text-2);font-variant-numeric:tabular-nums}
.track{display:flex;gap:2px;height:.5rem}
.track span{border-radius:3px}
.legend{display:flex;flex-wrap:wrap;gap:var(--g2) var(--g4);font-size:.85rem;color:var(--text-2)}
.legend span{display:inline-flex;align-items:center;gap:var(--g2)}
.sw{width:.7rem;height:.7rem;border-radius:3px;display:inline-block}
.s-merged{background:var(--ink)}
.s-flight{background:var(--act)}
.s-ready{background:transparent;box-shadow:inset 0 0 0 2px var(--text-2)}
.s-blocked{background:repeating-linear-gradient(135deg,var(--warn) 0 2px,transparent 2px 5px);box-shadow:inset 0 0 0 1px var(--warn)}
.map{list-style:none;margin:0;padding:0;background:var(--surface);border:1px solid var(--rule);border-radius:var(--r)}
.row{display:grid;grid-template-columns:7.5rem minmax(0,1fr) minmax(0,16rem);gap:var(--g3);align-items:center;padding:var(--g3) var(--g4)}
.row+.row{border-top:1px solid var(--rule)}
.what{display:grid;gap:2px}
.what .slug{font-weight:600}
.what span{color:var(--text-2);font-size:.9rem}
.detail{display:flex;flex-wrap:wrap;gap:var(--g2) var(--g3);align-items:center;font-size:.875rem;justify-content:flex-end;text-align:right}
.r-merged .what{opacity:.75}
.pill{display:inline-flex;align-items:center;gap:var(--g2);font-size:.8rem;font-weight:600;white-space:nowrap}
.pill i{width:.65rem;height:.65rem;border-radius:50%;flex:none}
.pill.s-merged,.pill.s-flight,.pill.s-ready,.pill.s-blocked{background:none;box-shadow:none}
.pill.s-merged i{background:var(--ink)}
.pill.s-flight i{background:var(--act)}
.pill.s-flight{color:var(--act)}
.pill.s-ready i{box-shadow:inset 0 0 0 2px var(--text-2)}
.pill.s-ready{color:var(--text-2)}
.pill.s-blocked i{border-radius:2px;background:repeating-linear-gradient(135deg,var(--warn) 0 2px,transparent 2px 4px);box-shadow:inset 0 0 0 1px var(--warn)}
.pill.s-blocked{color:var(--warn)}
.checks{display:inline-flex;align-items:center;gap:var(--g2);white-space:nowrap}
.meter{display:inline-block;width:4.5rem;height:.375rem;border-radius:3px;background:var(--sunk);overflow:hidden}
.meter span{display:block;height:100%;background:var(--act);border-radius:3px}
.level{font-size:.8rem;padding:1px var(--g2);border-radius:999px;background:var(--sunk);white-space:nowrap}
.level.warn,.status.warn{background:var(--warn-bg);color:var(--warn)}
.milestones{display:grid;gap:var(--g2);margin-top:var(--g2)}
.scroll{overflow-x:auto;background:var(--surface);border:1px solid var(--rule);border-radius:var(--r)}
table{border-collapse:collapse;width:100%;font-size:.875rem}
th,td{text-align:left;padding:var(--g2) var(--g3);vertical-align:top}
th{color:var(--text-2);font-weight:600;border-bottom:1px solid var(--rule)}
tbody tr+tr td{border-top:1px solid var(--rule)}
td.msc{white-space:nowrap}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(19rem,1fr));gap:var(--g3)}
.card{display:grid;gap:var(--g3);align-content:start;padding:var(--g4);background:var(--surface);border:1px solid var(--rule);border-radius:var(--r)}
.card header{display:flex;justify-content:space-between;gap:var(--g3);align-items:baseline}
.card h3 code{font-size:.95rem}
.card>p{color:var(--text-2);font-size:.9rem}
.status{font-size:.8rem;padding:1px var(--g2);border-radius:999px;background:var(--sunk);white-space:nowrap}
.status.good{background:var(--good-bg);color:var(--good);font-weight:600}
.facts{display:flex;flex-wrap:wrap;gap:var(--g2) var(--g4);align-items:center;font-size:.875rem}
.meta{font-size:.8rem;color:var(--text-2)}
.panel{padding:var(--g4);background:var(--surface);border:1px solid var(--rule);border-radius:var(--r);display:grid;gap:var(--g3)}
.chart{width:100%;min-width:34rem;height:auto;display:block;overflow:visible}
.panel:has(.chart){overflow-x:auto}
.chart .bar{fill:var(--act)}
.chart .hit{fill:transparent}
.chart .day:hover .hit{fill:var(--sunk)}
.chart .base{stroke:var(--rule);stroke-width:1}
.chart text{fill:var(--text-2);font-size:11px;font-family:inherit}
.chart .val{text-anchor:middle;fill:var(--text);font-weight:600}
.tv summary{cursor:pointer;color:var(--text-2);font-size:.85rem}
.tv table{margin-top:var(--g2)}
.latest{list-style:none;margin:0;padding:0;display:grid;gap:var(--g2)}
.latest li{display:grid;grid-template-columns:8.5rem minmax(0,1fr) auto;gap:var(--g3);font-size:.9rem;align-items:baseline}
.latest .date{color:var(--text-2);font-size:.85rem}
.asks{display:grid;gap:var(--g3)}
.ask{padding:var(--g3) var(--g4);background:var(--surface);border:1px solid var(--rule);border-left:3px solid var(--warn);border-radius:var(--r);display:grid;gap:var(--g2)}
.ask ul{margin:0;padding-left:1.1rem;display:grid;gap:var(--g1)}
.project .body{display:grid;gap:var(--g3)}
.failed .fail{color:var(--warn);font-weight:600}
footer{max-width:64rem;margin:0 auto;padding:0 clamp(1rem,4vw,2rem) var(--g6);color:var(--text-2);font-size:.8rem}
@media (max-width:44rem){.row{grid-template-columns:1fr}.detail{justify-content:flex-start;text-align:left}.latest li{grid-template-columns:1fr}}
@media (prefers-reduced-motion:no-preference){.tile{transition:border-color .15s}}
`;

// Rewrites each absolute time to "N minutes ago" when the page is read, so a
// page opened a day after it was built does not say "just now".
const SCRIPT = `for(const t of document.querySelectorAll('time[data-ago]')){const s=Math.max(0,(Date.now()-Date.parse(t.dateTime))/1e3);if(!isFinite(s))continue;const m=Math.round(s/60),h=Math.round(m/60),d=Math.round(h/24);t.textContent=s<90?'just now':m<90?m+' minutes ago':h<36?h+' hours ago':d<21?d+' days ago':Math.round(d/7)+' weeks ago'}`;

function renderPage(data, hook) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="AEP board">
<title>${escape(data.repoName)}: progress</title>
<style>${CSS}</style>
</head>
<body>
<main>
${renderHeader(data)}
${renderWaiting(data)}
${renderMaps(data)}
${renderFlight(data)}
${renderMerges(data)}
${renderProject(hook)}
</main>
<footer>Built from the repository alone${data.base ? ` and <code>${escape(data.base)}</code> as last fetched` : ''}. Rebuild with <code>node .aep/scripts/aep.mjs board</code>.</footer>
<script>${SCRIPT}</script>
</body>
</html>
`;
}

// --- the command ---------------------------------------------------------------

export async function run(root, args = { positional: [], flags: {} }) {
  let board;
  try {
    board = boardFor(path.dirname(root));
  } catch (error) {
    const reason = error?.message ?? String(error);
    return { code: 1, output: { stop: reason, summary: `stopped: ${reason}` } };
  }
  const now = Date.now();
  const repo = board.repo;
  const top = git(path.dirname(root), ['rev-parse', '--show-toplevel']);
  const aepRel = top ? path.relative(top, root).split(path.sep).join('/') || '.aep' : '.aep';
  const aep = path.join(repo, ...aepRel.split('/'));
  const base = knownBase({ repo });
  const baseSha = base ? git(repo, ['rev-parse', '--short', base]) : null;
  const commits = mergesOf(repo, base, aepRel);
  const win = windowOf(commits, now);
  const mergedAll = [...new Set([...commits.flatMap((commit) => commit.efforts), ...board.visions.flatMap((vision) => vision.merged ?? [])])];
  const visions = board.visions.map((vision) => {
    const text = fs.existsSync(vision.file) ? fs.readFileSync(vision.file, 'utf8') : '';
    const rows = mapOf(vision, board.efforts, mergedAll);
    return { ...vision, rows, milestones: milestonesOf(text, rows, board.efforts, mergedAll) };
  });
  const outcomes = new Map();
  for (const vision of visions) for (const row of vision.rows) if (row.state === 'flight' && !outcomes.has(row.effort)) outcomes.set(row.effort, row.outcome);
  const groups = waitingOf(board);
  const mergedAt = new Map();
  for (const commit of [...commits].reverse()) for (const effort of commit.efforts) if (!mergedAt.has(effort)) mergedAt.set(effort, commit.at);
  const data = {
    board,
    repoName: path.basename(repo),
    now,
    base,
    baseSha,
    commits,
    window: win,
    visions,
    times: branchTimes(repo),
    outcomes,
    mergedAt,
    groups,
    waitingCount: groups.reduce((sum, group) => sum + group.items.length, 0),
  };
  const context = {
    repo,
    aep,
    base,
    board,
    visions: visions.map((vision) => ({
      slug: vision.slug,
      title: visionTitle(vision),
      rows: vision.rows.map((row) => ({ slug: row.slug, outcome: row.outcome, deps: row.deps, state: row.state, effort: row.effort })),
      milestones: vision.milestones,
    })),
    merges: { commits, window: win },
    escape,
  };
  const hook = hookSections(path.join(aep, 'board.mjs'), context);
  const dir = args.flags?.out ? path.resolve(String(args.flags.out)) : path.join(aep, 'scratch', 'board');
  const file = path.join(dir, 'index.html');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, renderPage(data, hook), 'utf8');
  const summary = `wrote the board: ${file}${hook.state === 'failed' ? `; the project's board hook failed: ${hook.message}` : ''}`;
  return {
    code: 0,
    output: {
      path: file,
      visions: visions.length,
      efforts: board.efforts.length,
      merged_in_window: win.count,
      waiting: data.waitingCount,
      hook: hook.state,
      ...(hook.state === 'failed' ? { hook_error: hook.message } : {}),
      summary,
    },
  };
}
