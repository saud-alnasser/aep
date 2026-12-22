// Which version the human is shown, and which they saw last: `aep page version`.
//
// A prototype and an open effort are their own branch; a vision, and the project
// itself, are the default branch as last fetched. What was shown is kept in the
// main checkout's scratch, so the next time says what landed in between, and how
// it was started stands ready; the default branch is started one way, whatever it
// was shown as. Showing one version twice compares with the one
// before it, so a page made again says the same.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

/** After how many merges a vision's human is shown the product again. */
export const SHOW_AFTER = 3;

const git = (cwd, args) => {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } }).trim();
  } catch {
    return '';
  }
};

const fileOf = (aep) => path.join(aep, 'scratch', 'shown.json');

/** What was shown so far, by name; a file that cannot be read is none. */
export function shownSoFar(aep) {
  try {
    const said = JSON.parse(fs.readFileSync(fileOf(aep), 'utf8'));
    return said && typeof said === 'object' && !Array.isArray(said) ? said : {};
  } catch {
    return {};
  }
}

/** What they had seen before this version: of the last one shown, or of the one before where this is that one. */
const seenBefore = (last, commit) => (last?.commit === commit ? last.before ?? null : last ?? null);

/**
 * The version of `scope` (`{ kind, key, title, ref, folder, open, merged, start }`), with
 * its commit, the efforts that landed since they last saw it, and where it can be
 * run. `open` is what gives a branch with no folder one; `made` is when anything
 * but AEP's own records last changed, which a picture has to be newer than.
 */
export function versionOf(repo, aep, scope) {
  const [commit = '', short = '', at = ''] = git(repo, ['log', '-1', '--format=%H%x09%h%x09%cI', scope.ref]).split('\t');
  if (!commit) return null;
  const all = shownSoFar(aep);
  const last = all[scope.key];
  const based = onBase(scope);
  const rel = path.relative(repo, aep).split(path.sep).join('/');
  const seen = seenBefore(last, commit);
  const landed = scope.merged
    ? scope.merged.filter((name) => !(seen?.merged ?? []).includes(name))
    : scope.kind === 'project' && seen?.commit ? [...new Set(git(repo, ['log', '--no-renames', '--diff-filter=A', '--format=', '--name-only', `${seen.commit}..${commit}`, '--', `:(glob)${rel}/efforts/*/spec.md`]).split('\n').filter(Boolean).map((file) => path.posix.basename(path.posix.dirname(file))))].reverse() : [];
  return {
    ...scope, commit, short, at, landed, first: !seen, made: git(repo, ['log', '-1', '--first-parent', '--format=%cI', commit, '--', '.', `:(exclude)${rel}`]) || at,
    start: (based ? all.start : scope.start ?? last?.start) ?? null,
    where: scope.folder ? `in ${scope.folder}` : based ? whereOnBase(repo, aep, commit, short, scope.ref) : `it has no folder now: ${scope.open} gives it one, to run it in`,
  };
}

const onBase = ({ kind }) => kind === 'project' || kind === 'vision';

/** The folder, in the main checkout's scratch, a version is run from where that checkout holds other work. */
const COPY = 'latest';
const emptyDir = (dir) => {
  try {
    return fs.readdirSync(dir).length === 0;
  } catch {
    return false;
  }
};

/** Whether a folder is such a copy. */
export const isCopy = (aep, dir) => path.resolve(path.dirname(dir)) === path.resolve(aep, 'scratch') && new RegExp(`^${COPY}(?:-\\d+)?$`).test(path.basename(dir));

/** Where the default branch can be run: the main checkout where that is it, or can simply become it, else a copy of its own. */
function whereOnBase(repo, aep, commit, short, ref) {
  const head = git(repo, ['rev-parse', 'HEAD']);
  if (head === commit) return `the main checkout, ${repo}, has it${git(repo, ['status', '--porcelain', '-uno']) ? ', with changes that are not committed' : ''}`;
  const behind = Number(git(repo, ['rev-list', '--count', `HEAD..${commit}`]) || 0);
  const on = git(repo, ['symbolic-ref', '--quiet', '--short', 'HEAD']);
  if (behind && on && (ref === on || ref.endsWith(`/${on}`)) && git(repo, ['merge-base', 'HEAD', commit]) === head && !git(repo, ['status', '--porcelain', '-uno'])) return `the main checkout, ${repo}, is ${behind} commit${behind === 1 ? '' : 's'} behind it: git -C "${repo}" merge --ff-only ${ref}`;
  // A folder left there is no copy: git in it would be git in the main checkout, and move that.
  const at = (n) => path.join(aep, 'scratch', n ? `${COPY}-${n + 1}` : COPY);
  let n = 0;
  while (fs.existsSync(at(n)) && !fs.existsSync(path.join(at(n), '.git')) && !emptyDir(at(n))) n += 1;
  const copy = at(n).split(path.sep).join('/');
  return `the main checkout, ${repo}, holds other work, so run it from a copy: git -C "${fs.existsSync(path.join(copy, '.git')) ? `${copy}" checkout --detach ${short}` : `${repo}" worktree add -f --detach "${copy}" ${short}`}, and once nobody tries it: git -C "${repo}" worktree remove "${copy}"`;
}

/** Keeps that this version was shown, and how it is started: the project's is each running vision's too. The same one again keeps what came before it. */
export function keepShown(aep, version, start) {
  const all = shownSoFar(aep);
  const next = { ...all, ...(onBase(version) ? { start } : {}) };
  for (const { key, merged } of [version, ...(version.visions ?? [])]) {
    const before = seenBefore(all[key], version.commit);
    next[key] = { commit: version.commit, ...(onBase(version) ? {} : { start }), ...(merged ? { merged } : {}), ...(before ? { before: { commit: before.commit, ...(before.merged ? { merged: before.merged } : {}) } } : {}) };
  }
  const file = fileOf(aep);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.${process.pid}`, `${JSON.stringify(next, null, 1)}\n`, 'utf8');
  fs.renameSync(`${file}.${process.pid}`, file);
}

/** The running visions whose human has not seen the last three merges or more, as a line for the agent, or null. */
export function dueToShow(visions, aep) {
  const all = shownSoFar(aep);
  const due = visions.filter((vision) => vision.status === 'active').map((vision) => ({ vision, last: all[`vision ${vision.slug}`], merged: vision.merged ?? [] }))
    .map((item) => ({ ...item, since: item.merged.filter((name) => !(item.last?.merged ?? []).includes(name)) })).filter((item) => item.since.length >= SHOW_AFTER);
  return due.length ? `to show: ${due.map(({ vision, last, since }) => `${vision.slug}: ${since.length} landed ${last ? 'since they last saw it' : 'and they were never shown it'}`).join('. ')}. Show the latest version with pictures, and go on (skills/show)` : null;
}
