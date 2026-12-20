// The progress board: one self-contained page built from the repository alone.
//
//   node .aep/scripts/aep.mjs board [--out <dir>] [--data <dir>] [--live <dir>]
//
// Writes `index.html` to the main checkout's `.aep/scratch/board/` (per clone,
// never committed), or to `--out <dir>`.
//
// The live board: `--data <dir>` writes the same board's data, the hook's
// sections included, as JSON documents for the artifact db, each under
// `DOC_LIMIT`, with `manifest.json` to write last; no absolute path or profile
// setting is in them (`stripLocal`). `--live <dir>` writes the page that reads
// them: a static shell that declares nothing itself (its artifact is declared
// `db`), subscribes to the `board` collection, and draws the view with the
// same render code, `board-render.mjs`, embedded verbatim. It never writes.
// The render code is shared, so `--out` and the live page draw the same board. The page holds each active vision's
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
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { boardFor, knownBase } from './aep.mjs';
import { EFFORT_CAPS, OLD_HOME_SETTINGS, SETTINGS_FILE, STAGES, aepHome, stripLocal } from './contract.mjs';
import { CSS, SCRIPT, dayOf, escape, renderPage, visionTitle } from './board-render.mjs';

export { escape };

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
export function mapOf(vision, open, mergedAll) {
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

/** The section a failed hook leaves on the board: its error, and where to fix it. */
function failedHtml(message, file) {
  return `<p class="fail">${escape(`the project's board hook failed: ${message}`)}</p><p class="muted">Fix <code>${escape(file)}</code>: it exports <code>sections(context)</code>, returning an array of <code>{ title, html }</code>. The rest of the board is complete.</p>`;
}

function hookTimeout() {
  const wanted = Number(process.env.AEP_BOARD_HOOK_TIMEOUT_MS);
  return Number.isFinite(wanted) && wanted > 0 ? wanted : HOOK_TIMEOUT;
}

function hookSections(file, context) {
  if (!fs.existsSync(file)) return { state: 'none', sections: [] };
  const failed = (message) => ({ state: 'failed', message, sections: [{ title: 'The project\'s board hook failed', failed: true, message, html: failedHtml(message, file) }] });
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

// --- the view ----------------------------------------------------------------

/**
 * Text with the path of the human's settings written as `~/.aep/settings.md`,
 * or under the older name where that is the file meant:
 * the page is shared, and an absolute path names the person's account.
 */
const HOME_FILE = new RegExp(`(~/\\.aep/(?:${SETTINGS_FILE.replace('.', '\\.')}|${OLD_HOME_SETTINGS.replace('.', '\\.')}))`);
function homeless(text) {
  return [SETTINGS_FILE, OLD_HOME_SETTINGS].reduce((out, name) => out.split(path.join(aepHome(), name)).join(`~/.aep/${name}`), String(text ?? ''));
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

// --- the command ---------------------------------------------------------------

/** An open effort as the page draws it: what the board reads, and nothing else. */
function effortView(effort) {
  if (!effort) return null;
  const keep = ['effort', 'name', 'effort_level', 'cap', 'last', 'branch', 'status', 'waiting', 'vision', 'checks', 'stage', 'stage_index', 'stage_label', 'stage_round', 'measure', 'measures'];
  return Object.fromEntries(keep.filter((key) => effort[key] !== undefined).map((key) => [key, effort[key]]));
}

/**
 * The view the render code draws: plain JSON, every Map an object, every
 * constant the page needs carried in it, and nothing the page does not draw.
 */
function viewOf({ board, repo, now, base, baseSha, commits, win, visions, times, hook }) {
  const flight = new Set(board.efforts.map((effort) => effort.branch).filter(Boolean));
  const rowsOf = (vision) => vision.rows.map((row) => ({
    slug: row.slug, outcome: row.outcome, deps: row.deps, state: row.state, effort: row.effort,
    ...(row.waitsOn ? { waitsOn: row.waitsOn } : {}),
    ...(row.open ? { open: effortView(row.open) } : {}),
  }));
  const outcomes = {};
  for (const vision of visions) for (const row of vision.rows) if (row.state === 'flight' && !(row.effort in outcomes)) outcomes[row.effort] = row.outcome;
  const shown = new Set(visions.flatMap((vision) => vision.rows.filter((row) => row.state === 'merged').map((row) => row.effort)));
  const mergedAt = {};
  for (const commit of [...commits].reverse()) for (const effort of commit.efforts) if (shown.has(effort) && !(effort in mergedAt)) mergedAt[effort] = commit.at;
  const groups = waitingOf(board);
  return {
    repoName: path.basename(repo),
    now,
    base,
    baseSha,
    stages: STAGES,
    levels: EFFORT_CAPS,
    windowDays: WINDOW_DAYS,
    board: {
      version: board.version ?? null,
      effort_cap: board.effort_cap ? { level: board.effort_cap.level ?? null, notice: homeless(board.effort_cap.notice ?? '') } : null,
      efforts: board.efforts.map(effortView),
    },
    // The page lists the eight latest merges; the window counts the rest.
    commits: commits.slice(0, 8),
    window: win,
    visions: visions.map((vision) => ({
      slug: vision.slug, title: vision.title ?? null, effort_cap: vision.effort_cap ?? null,
      rows: rowsOf(vision), milestones: vision.milestones ?? null,
    })),
    times: Object.fromEntries([...times].filter(([branch]) => flight.has(branch))),
    outcomes,
    mergedAt,
    groups,
    waitingCount: groups.reduce((sum, group) => sum + group.items.length, 0),
    hook: { sections: hook.sections },
  };
}

// --- the live board ------------------------------------------------------------

/** Where the live board's documents live in the artifact db: one collection. */
const DB_COLLECTION = 'board';
/** The most bytes one document's JSON may take: under the db's 256 KiB cap, with room to spare. */
export const DOC_LIMIT = 200 * 1024;

/**
 * The view with no one's local data: every string through `stripLocal`, so no
 * absolute path, session id or profile setting leaves the machine. A hook
 * section's `html` is the project's own markup, so only the repository's own
 * path and the profile's are taken out of it.
 */
function shareable(view, repo) {
  // Each path as Windows, POSIX, JSON and Git Bash write it, matched without
  // regard to case where the file system ignores it.
  const forms = (p) => {
    const posix = p.split(path.sep).join('/');
    const drive = /^([A-Za-z]):\//.exec(posix);
    return [p, posix, p.split(path.sep).join('\\\\'), ...(drive ? [`/${drive[1].toLowerCase()}${posix.slice(2)}`] : [])];
  };
  const flags = process.platform === 'win32' || process.platform === 'darwin' ? 'gi' : 'g';
  const away = (text, p, to) => forms(p).reduce((out, form) => out.replace(new RegExp(form.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags), to), text);
  const unplace = (text) => away(away(homeless(text), repo, '.'), os.homedir(), '~');
  const clean = (value, key) => {
    if (typeof value === 'string') {
      if (key === 'html') return unplace(value);
      // The home's file written with `~` names no account, so it stays as the page says it.
      return homeless(value).split(HOME_FILE).map((piece, at) => (at % 2 ? piece : stripLocal(piece).text)).join('');
    }
    if (Array.isArray(value)) return value.map((item) => clean(item, null));
    if (value && typeof value === 'object') {
      // A failed hook's section is AEP's own markup around an error message,
      // which can name any path on the machine: it is rebuilt from the
      // message with every local path taken out before it is escaped.
      if (value.failed === true && typeof value.message === 'string') {
        const message = stripLocal(unplace(value.message)).text;
        return { ...clean({ ...value, message: undefined }, null), message, html: failedHtml(message, '.aep/board.mjs') };
      }
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, clean(v, k)]));
    }
    return value;
  };
  return clean(view, null);
}

/**
 * The view as db documents: `head` (all but the efforts, the visions and the
 * hook), `efforts`, one `vision.<slug>` each, and `hook`. A part whose JSON
 * passes `DOC_LIMIT` is cut into `<id>.<n>` documents of text. Each document
 * names the build it belongs to; `manifest` lists them all and is written last.
 */
export function documentsOf(view, limit = DOC_LIMIT) {
  const build = String(view.now);
  const { board, visions, hook, ...head } = view;
  const parts = [
    ['head', { ...head, board: { version: board.version, effort_cap: board.effort_cap } }],
    ['efforts', { efforts: board.efforts }],
    ...visions.map((vision, i) => [`vision.${String(i + 1).padStart(3, '0')}`, { vision }]),
    ['hook', hook],
  ];
  const docs = [];
  const listed = [];
  for (const [name, value] of parts) {
    const whole = { build, part: name, value };
    if (Buffer.byteLength(JSON.stringify(whole)) <= limit) {
      docs.push([name, whole]);
      listed.push({ name, docs: [name] });
      continue;
    }
    const text = JSON.stringify(value);
    const ids = [];
    let at = 0;
    for (let n = 1; at < text.length; n += 1) {
      // Cut by characters, then shrink until the piece fits in bytes.
      let size = Math.floor(limit / 4);
      while (Buffer.byteLength(JSON.stringify({ build, part: name, chunk: n, text: text.slice(at, at + size) })) > limit) size = Math.floor(size / 2);
      const id = `${name}.${n}`;
      docs.push([id, { build, part: name, chunk: n, text: text.slice(at, at + size) }]);
      ids.push(id);
      at += size;
    }
    listed.push({ name, docs: ids });
  }
  const manifest = { build, at: new Date(view.now).toISOString(), base: view.base, commit: view.baseSha, collection: DB_COLLECTION, parts: listed };
  return { manifest, docs };
}

function writeData(dir, view) {
  const { manifest, docs } = documentsOf(view);
  fs.mkdirSync(dir, { recursive: true });
  for (const name of fs.readdirSync(dir)) if (name.endsWith('.json')) fs.rmSync(path.join(dir, name));
  for (const [id, body] of docs) fs.writeFileSync(path.join(dir, `${id}.json`), `${JSON.stringify(body, null, 1)}\n`, 'utf8');
  fs.writeFileSync(path.join(dir, 'manifest.json'), `${JSON.stringify(manifest, null, 1)}\n`, 'utf8');
  return { manifest, files: docs.length + 1 };
}

/**
 * The live page: a static shell that reads the board's documents from the
 * artifact db and draws them with the same render code `--out` uses. It only
 * reads; whoever runs `aep board --data` writes.
 */
export function renderShell() {
  const source = fs.readFileSync(new URL('./board-render.mjs', import.meta.url), 'utf8')
    .replace(/^export \{[^}]*\};?\s*$/m, '')
    .replace(/<\/script/gi, '<\\/script')
    .replace(/<!--/g, '<\\!--');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="AEP board, live">
<title>Progress board</title>
<meta name="claude:search" content="A live progress board for a software project run with AEP: each vision's map of efforts, the efforts in flight with their stage and checks, recent merges by day, and what waits on the human. It redraws itself as new board data arrives. A project dashboard, status page or roadmap tracker.">
<style>${CSS}
.live{max-width:72rem;margin:0 auto;padding:.75rem 1.25rem 0;font-size:.9rem;color:var(--muted,#666)}
.live code{font-size:.85em}
.project .body{overflow:auto;contain:paint}
</style>
</head>
<body>
<p class="live" id="stamp" role="status">Waiting for the board's data. Run <code>node .aep/scripts/aep.mjs board --data &lt;dir&gt;</code> and write its documents to this page's db.</p>
<div id="board"></div>
<script src="https://cdn.jsdelivr.net/npm/dompurify@3.5.0/dist/purify.min.js" integrity="sha384-DOUwTXbuiiQxlONuue5N42674XXDfjIJ/LTPtJMZ2ZV1Ir4NRQ3OnM/yM505YQAc" crossorigin="anonymous"></script>
<script id="aep-render">
${source}
</script>
<script>
{
const COLLECTION = ${JSON.stringify(DB_COLLECTION)};
const stamp = document.getElementById('stamp');
const root = document.getElementById('board');
const ago = () => { ${SCRIPT} };
let shown = null;
const say = (text) => { stamp.textContent = text; };
// The project's markup through DOMPurify, or as plain text where it is missing.
const clean = (html) => {
  if (window.DOMPurify) return window.DOMPurify.sanitize(html, { FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select'], FORBID_ATTR: ['style'] });
  return '';
};
function show(manifest, view) {
  const safe = { ...view, hook: { sections: (view.hook?.sections ?? []).map((item) => ({ ...item, html: clean(String(item.html ?? '')) })) } };
  // The db's data is untrusted: with DOMPurify the whole board passes it; without, nothing draws.
  if (!window.DOMPurify) {
    say('The board cannot be drawn safely here: its sanitizer did not load.');
    return;
  }
  root.innerHTML = window.DOMPurify.sanitize(renderBody(safe));
  // Only https links and anchors leave the page.
  for (const a of root.querySelectorAll('a[href]')) if (!/^(https:\\/\\/|#)/i.test(a.getAttribute('href'))) a.removeAttribute('href');
  shown = manifest;
  ago();
  stampOf();
}
function stampOf() {
  if (!shown) return;
  stamp.textContent = '';
  stamp.append('Live from ');
  const base = document.createElement('code');
  base.textContent = (shown.base || 'no base') + (shown.commit ? ' at ' + shown.commit : '');
  stamp.append(base, ', data built ');
  const time = document.createElement('time');
  time.dateTime = shown.at;
  time.dataset.ago = '';
  time.textContent = shown.at;
  stamp.append(time, '.');
  ago();
}
setInterval(stampOf, 60000);
(async () => {
  const db = window.claude && typeof window.claude.use === 'function' ? await window.claude.use('db') : null;
  if (!db) {
    say('This view cannot read the board\\'s data. Open the page on claude.ai, signed in.');
    return;
  }
  let timer = setTimeout(() => say(shown ? 'The board\\'s data cannot be reached right now, so it may be out of date.' : 'The board\\'s data cannot be reached yet.'), 10000);
  db.collection(COLLECTION).onSnapshot((snap) => {
    const byId = {};
    for (const doc of snap.docs) if (doc.exists) byId[doc.id] = doc.data();
    if (!snap.metadata.fromCache) clearTimeout(timer);
    const manifest = byId.manifest;
    if (!manifest) {
      if (!snap.metadata.fromCache && !shown) say('Waiting for the board\\'s data: no manifest has been written yet.');
      return;
    }
    if (shown && shown.build === manifest.build) return;
    const view = viewFrom(manifest, byId);
    if (view) show(manifest, view);
    else if (!shown) say('Waiting for the board\\'s data: its documents are still being written.');
  }, (error) => {
    clearTimeout(timer);
    say(shown ? 'The board stopped updating (' + error.code + '); what shows may be out of date.' : 'The board\\'s data could not be read (' + error.code + ').');
  });
})();
}
</script>
</body>
</html>
`;
}

export async function run(root, args = { positional: [], flags: {} }) {
  let board;
  try {
    board = boardFor(path.dirname(root), { shared: true });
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
  const view = viewOf({ board, repo, now, base, baseSha, commits, win, visions, times: branchTimes(repo), hook });
  const flags = args.flags ?? {};
  for (const flag of ['out', 'data', 'live']) {
    if (flags[flag] === true || flags[flag] === '') return { code: 2, output: { stop: `--${flag} needs a directory`, summary: `stopped: --${flag} needs a directory` } };
  }
  const wrote = [];
  let file = null;
  if (flags.out || (!flags.data && !flags.live)) {
    const dir = flags.out ? path.resolve(String(flags.out)) : path.join(aep, 'scratch', 'board');
    file = path.join(dir, 'index.html');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, renderPage(view), 'utf8');
    wrote.push(`the board: ${file}`);
  }
  let data = null;
  if (flags.data) {
    const dir = path.resolve(String(flags.data));
    const { manifest, files } = writeData(dir, shareable(view, repo));
    data = { dir, manifest: path.join(dir, 'manifest.json'), documents: files, build: manifest.build };
    wrote.push(`the board's data: ${files} documents in ${dir}, the manifest last`);
  }
  let live = null;
  if (flags.live) {
    const dir = path.resolve(String(flags.live));
    live = path.join(dir, 'index.html');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(live, renderShell(), 'utf8');
    wrote.push(`the live board's page: ${live}`);
  }
  const summary = `wrote ${wrote.join('; ')}${hook.state === 'failed' ? `; the project's board hook failed: ${hook.message}` : ''}`;
  return {
    code: 0,
    output: {
      path: file,
      ...(data ? { data } : {}),
      ...(live ? { live } : {}),
      visions: visions.length,
      efforts: board.efforts.length,
      merged_in_window: win.count,
      waiting: view.waitingCount,
      hook: hook.state,
      ...(hook.state === 'failed' ? { hook_error: hook.message } : {}),
      summary,
    },
  };
}
