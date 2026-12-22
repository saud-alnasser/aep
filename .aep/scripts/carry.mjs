// What an older release's folders held that AEP did not write, brought into this
// release's: moved whole, so no word is lost, and left with a line that has an
// agent fit each page to its template.
//
// 4.x kept `position/` out of git, so what stands there exists once, in the main
// checkout, while an upgrade runs in a worktree. It is copied into the worktree
// and noted, and the original goes only once its own words are in the page that
// worktree's branch merged (`clearCarried`): where there is any doubt it stays, and
// the run says so. Everything here says the same when run twice.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  FORBIDDEN_DIRS, RETIRED_PER_CLONE, carriedLine, isLink, isNonEmptyString, leftInRetired, linksInRetired, readArtifact, toPosix, useWhenProblems, walk,
} from './contract.mjs';

/** Where the files of each retired folder go; a page pinned to a version and a source is a reference wherever it was. */
const HOMES = { policies: 'rules', modes: 'rules', tools: 'references' };
const TEMPLATES = { rules: 'rule', references: 'reference', contexts: 'context' };

const sha = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');

function git(cwd, args) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
  return { code: result.status, out: String(result.stdout ?? '').trim() };
}

/** The place in this release of `rel`, a file of a retired folder: flat, its folders in its name. */
export function homeOf(rel, fields = {}) {
  const [top, ...rest] = rel.split('/');
  const pinned = isNonEmptyString(fields.version) && isNonEmptyString(fields.source);
  return `${pinned ? 'references' : HOMES[top] ?? 'contexts'}/${rest.join('-')}`;
}

/**
 * A page as it stands in its new place: its own words, untouched, under a
 * `use-when` where it had none, and the line that says what is left to do.
 * Bytes that are not UTF-8 text come back as they are.
 */
export function dressed(bytes, rel, to) {
  const text = bytes.toString('utf8');
  if (!rel.endsWith('.md') || !Buffer.from(text, 'utf8').equals(bytes)) return bytes;
  const eol = /\r\n/.test(text) ? '\r\n' : '\n';
  const body = text.replace(/^\uFEFF/, '');
  const front = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(body);
  const name = path.posix.basename(to, '.md');
  const heading = (/^#\s+(.+?)\s*$/m.exec(front ? body.slice(front[0].length) : body)?.[1] ?? name).replace(/["\\`*]/g, '').split(/\s+/).slice(0, 12).join(' ');
  const said = `working on what ${heading} covers, kept by an older AEP`;
  const when = `use-when: "${useWhenProblems(said).length ? `working on what ${name} covers, kept by an older AEP` : said}"`;
  const line = carriedLine(rel, `templates/${TEMPLATES[to.split('/')[0]]}.template.md`);
  if (!front) return Buffer.from(['---', when, '---', '', line, '', body].join(eol), 'utf8');
  const kept = /^use-when\s*:/m.test(front[1]) ? front[0].replace(/\s*$/, '') : front[0].replace(/\s*$/, '').replace(/^---/, () => `---${eol}${when}`);
  return Buffer.from([kept, '', line, '', body.slice(front[0].length).replace(/^(?:\r?\n)+/, '')].join(eol), 'utf8');
}

const noteFile = (main) => path.join(main, 'scratch', 'carried.json');

/** What was copied out of the main checkout and waits for its merge: `{ from, sha256, to, head, branch, surface }`, `head` the commit it was copied onto. */
export function carriedNotes(main) {
  try {
    const list = JSON.parse(fs.readFileSync(noteFile(main), 'utf8'));
    return Array.isArray(list) ? list.filter((one) => one && [one.from, one.sha256, one.to, one.head, one.branch, one.surface].every(isNonEmptyString)) : [];
  } catch {
    return [];
  }
}

function writeNotes(main, list) {
  if (!list.length) return fs.rmSync(noteFile(main), { force: true });
  fs.mkdirSync(path.dirname(noteFile(main)), { recursive: true });
  return fs.writeFileSync(noteFile(main), `${JSON.stringify(list, null, 1)}\n`, 'utf8');
}

/** Removes the empty folders under `dir`, and `dir` itself once it is one. */
function prune(dir) {
  if (!fs.existsSync(dir) || isLink(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) if (entry.isDirectory()) prune(path.join(dir, entry.name));
  if (!fs.readdirSync(dir).length) fs.rmdirSync(dir);
}

const same = (a, b) => path.relative(path.resolve(a), path.resolve(b)) === '';

/** Whether a commit of `range` touched `rel`, a path under the `.aep/` at `aep`, by its very name. */
function touched(aep, range, rel) {
  const top = git(path.dirname(aep), ['rev-parse', '--show-prefix']).out;
  return git(path.dirname(aep), ['log', '-1', '--format=%H', range, '--', `:(top,literal)${top}${path.basename(aep)}/${rel}`]).out !== '';
}

/**
 * Whether the worktree a note names still has what was copied into it: the copy
 * stands there, or was committed there since. A branch started again under the
 * same name, or a copy thrown away before a commit, has it no more.
 */
export function stillThere(note) {
  const aep = path.join(note.surface, '.aep');
  if (!fs.existsSync(aep) || git(note.surface, ['merge-base', '--is-ancestor', note.head, 'HEAD']).code !== 0) return false;
  return fs.existsSync(path.join(aep, ...note.to.split('/'))) || touched(aep, `${note.head}..HEAD`, note.to);
}

/** The path under `aep` a file takes: the one it has already, a free one, or a numbered one beside another file. */
function placeFor(aep, to, bytes) {
  const { dir, name, ext } = path.posix.parse(to);
  for (let n = 1; ; n += 1) {
    const rel = n === 1 ? to : `${dir}/${name}-${n}${ext}`;
    const file = path.join(aep, ...rel.split('/'));
    if (!fs.existsSync(file)) return { rel, file, there: false };
    if (fs.statSync(file).isFile() && fs.readFileSync(file).equals(bytes)) return { rel, file, there: true };
  }
}

/**
 * Brings the files of the retired folders of `aep`, and of those only the main
 * checkout's `.aep/` at `main` has, into this release's. Returns `{ carried:
 * [{ from, to, ignored, raw }], kept: [{ rel, why }] }`; `ignored` marks what git
 * never had, which somebody reads before it is committed, and `raw` a page whose
 * bytes are not text this can write into.
 */
export function carryRetired(aep, { main = null, dryRun = false } = {}) {
  const carried = [];
  const kept = [];
  const elsewhere = main && !same(main, aep) && fs.existsSync(main);
  const notes = elsewhere ? carriedNotes(main) : [];
  const surface = path.dirname(aep);
  const take = (from, rel, own) => {
    const source = path.join(from, ...rel.split('/'));
    const bytes = fs.readFileSync(source);
    const sha256 = sha(bytes);
    if (!own && notes.some((one) => one.from === rel && one.sha256 === sha256 && same(one.surface, surface) && stillThere(one))) return;
    const to = homeOf(rel, rel.endsWith('.md') ? readArtifact(source).fields : {});
    const next = dressed(bytes, rel, to);
    const place = placeFor(aep, to, next);
    // What git would not take goes with the worktree, so it stays where it is.
    if (git(surface, ['check-ignore', '-q', '--', place.file]).code === 0) {
      kept.push({ rel: own ? rel : toPosix(path.dirname(from), source), why: `git ignores ${place.rel}` });
      return;
    }
    if (!dryRun) {
      if (!place.there) {
        fs.mkdirSync(path.dirname(place.file), { recursive: true });
        fs.writeFileSync(place.file, next, { mode: fs.statSync(source).mode });
      }
      if (own) fs.rmSync(source);
      else {
        const branch = git(surface, ['rev-parse', '--abbrev-ref', 'HEAD']).out || 'HEAD';
        const head = git(surface, ['rev-parse', 'HEAD']).out || 'none';
        const others = notes.filter((one) => one.from !== rel || !same(one.surface, surface));
        notes.splice(0, notes.length, ...others, { from: rel, sha256, to: place.rel, head, branch, surface });
        writeNotes(main, notes);
      }
    }
    carried.push({ from: rel, to: place.rel, ignored: Object.hasOwn(RETIRED_PER_CLONE, rel.split('/')[0]), raw: rel.endsWith('.md') && next === bytes });
  };
  for (const rel of leftInRetired(aep)) take(aep, rel, true);
  if (!dryRun) for (const dir of [...Object.keys(RETIRED_PER_CLONE), ...FORBIDDEN_DIRS]) prune(path.join(aep, dir));
  for (const rel of linksInRetired(aep)) kept.push({ rel, why: 'it is a link' });
  if (elsewhere) for (const rel of linksInRetired(main, Object.keys(RETIRED_PER_CLONE))) kept.push({ rel: toPosix(path.dirname(main), path.join(main, ...rel.split('/'))), why: 'it is a link' });
  if (elsewhere) for (const rel of leftInRetired(main, Object.keys(RETIRED_PER_CLONE))) take(main, rel, false);
  return { carried, kept };
}

const wordsOf = (text) => [...new Set(text.toLowerCase().match(/[\p{L}\p{N}]+(?:[._:-][\p{L}\p{N}]+)*/gu) ?? [])];

/**
 * The lines of `original` that `page` does not have, by number, or null where the two cannot be
 * compared as text. A line is there while half its words are (three in four of a
 * short one), and every word with a digit in it: a whole page can match while
 * the one private section somebody left out is gone. Headings and frontmatter
 * are form, which a rewrite changes, and count only where there is nothing else.
 */
export function missing(page, original) {
  if (page.equals(original)) return [];
  const [now, then] = [page, original].map((bytes) => bytes.toString('utf8'));
  if ([[now, page], [then, original]].some(([text, bytes]) => text.includes('\0') || !Buffer.from(text, 'utf8').equals(bytes))) return null;
  const parts = (words) => words.flatMap((word) => [word, ...word.split(/[._:-]/)]);
  const have = new Set(parts(wordsOf(now)));
  const front = /^\uFEFF?---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/.exec(then)?.[0] ?? '';
  const skip = front.split('\n').length - 1;
  const all = then.split('\n').map((text, at) => ({ at: at + 1, words: wordsOf(text), form: at < skip || /^#{1,6}\s/.test(text) })).filter((line) => line.words.length);
  const body = all.some((line) => !line.form) ? all.filter((line) => !line.form) : all;
  return body.filter(({ words }) => {
    if (words.some((word) => /\p{N}/u.test(word) && !have.has(word))) return true;
    const long = [...new Set(parts(words))].filter((word) => word.length >= 4);
    const want = long.length ? long : words;
    const share = !long.length ? 1 : want.length < 6 ? 0.75 : 0.5;
    return want.filter((word) => have.has(word)).length < Math.ceil(want.length * share);
  }).map((line) => line.at);
}

/**
 * Before the branches of a merged effort are deleted: the notes they carried,
 * each with `merged`, whether its words are in `base`, what they merged into, and
 * the lines it `lacks` there. The
 * branch must have committed the page itself since the copy, still have it, and the
 * page in the base must have every line of the original. A copy never committed, or
 * taken out again as private, fails that, and so does a branch that is gone.
 */
export function carriedBy(main, { branches = [], base }) {
  const repo = path.dirname(main);
  const top = git(repo, ['rev-parse', '--show-prefix']).out;
  const place = (one) => `${top}${path.basename(main)}/${one.to}`;
  const pageIn = (ref, one) => {
    const result = spawnSync('git', ['cat-file', 'blob', `${ref}:${place(one)}`], { cwd: repo, stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true, maxBuffer: 1024 * 1024 * 1024 });
    return result.status === 0 ? result.stdout : null;
  };
  return carriedNotes(main).filter((one) => branches.includes(one.branch)).map((one) => {
    const file = path.join(main, ...one.from.split('/'));
    const branch = `refs/heads/${one.branch}`;
    // Its own commits alone: one that came with the base may have brought another page of that name.
    const own = () => git(repo, ['merge-base', '--is-ancestor', one.head, branch]).code === 0
      && git(repo, ['log', '-1', '--format=%H', '--first-parent', '--no-merges', `${one.head}..${branch}`, '--', `:(top,literal)${place(one)}`]).out !== '';
    const page = base && fs.existsSync(file) && own() && pageIn(branch, one) ? pageIn(base, one) : null;
    const lacks = page ? missing(page, fs.readFileSync(file)) : null;
    return { ...one, merged: Boolean(lacks) && !lacks.length, lacks };
  });
}

/**
 * Removes the originals in the main checkout whose pages merged, where their bytes
 * are still the ones copied. AEP's own files there go with them once that
 * checkout runs a release with no such folder. Returns `{ removed, kept }`, paths
 * under `.aep/`.
 */
export function clearCarried(main, items = []) {
  const removed = [];
  const kept = [];
  for (const one of items) {
    const file = path.join(main, ...one.from.split('/'));
    if (!fs.existsSync(file) || isLink(path.join(main, one.from.split('/')[0]))) continue;
    if (sha(fs.readFileSync(file)) !== one.sha256) kept.push(`${one.from} (it changed since it was copied)`);
    else if (!one.merged) kept.push(`${one.from} (${one.lacks?.length ? `line${one.lacks.length > 1 ? 's' : ''} ${one.lacks.slice(0, 5).join(', ')}${one.lacks.length > 5 ? ` and ${one.lacks.length - 5} more` : ''} of it ${one.lacks.length > 1 ? 'are' : 'is'}` : 'its words are'} not in ${one.to} as it merged: remove it by hand where another page has them, or keep it where it was held back)`);
    else {
      fs.rmSync(file);
      removed.push(one.from);
    }
  }
  if (items.length) writeNotes(main, carriedNotes(main).filter((one) => !items.some((item) => item.from === one.from && item.surface === one.surface)));
  const { version = 0 } = readArtifact(path.join(main, 'protocol.md')).fields;
  for (const [dir, shipped] of Object.entries(RETIRED_PER_CLONE)) {
    const full = path.join(main, dir);
    if (!fs.existsSync(full) || isLink(full)) continue;
    if (Number.parseInt(version, 10) >= 5 && walk(full).every((file) => shipped.includes(toPosix(full, file)))) {
      for (const name of shipped) fs.rmSync(path.join(full, name), { force: true });
    }
    prune(full);
  }
  return { removed, kept };
}
