// Which version the human is shown, and which they saw last: `aep page version`.
//
// A prototype and an open effort are their own branch; a vision, and the project
// itself, are the default branch as last fetched. What was shown is kept in the
// main checkout's scratch, so the next time says what landed in between, and how
// it was started stands ready. Showing one version twice compares with the one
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
 * The version of `scope` (`{ kind, key, title, ref, folder, merged, start }`), with
 * its commit, what landed since they last saw it, and where it can be run.
 */
export function versionOf(repo, aep, scope) {
  const [commit = '', short = '', at = ''] = git(repo, ['log', '-1', '--format=%H%x09%h%x09%cI', scope.ref]).split('\t');
  if (!commit) return null;
  const all = shownSoFar(aep);
  const last = all[scope.key];
  // The default branch is started one way, whichever name it was last shown under.
  const same = !['project', 'vision'].includes(scope.kind) ? null : Object.entries(all).find(([key, item]) => /^(?:project$|vision )/.test(key) && item?.start)?.[1].start;
  const seen = seenBefore(last, commit);
  const landed = scope.merged
    ? scope.merged.filter((name) => !(seen?.merged ?? []).includes(name))
    : scope.kind === 'project' && seen?.commit ? git(repo, ['log', '--first-parent', '--max-count=30', '--format=%s', `${seen.commit}..${commit}`]).split('\n').filter(Boolean) : [];
  const head = scope.folder ? null : git(repo, ['rev-parse', 'HEAD']);
  const behind = head && head !== commit ? Number(git(repo, ['rev-list', '--count', `HEAD..${commit}`]) || 0) : 0;
  return {
    ...scope, commit, short, at, landed, first: !seen, start: last?.start ?? scope.start ?? same ?? null,
    where: scope.folder ? `run it in ${scope.folder}`
      : head === commit ? `the main checkout, ${repo}, has it`
        : behind ? `the main checkout, ${repo}, is ${behind} commit${behind === 1 ? '' : 's'} behind it: bring that up to date where it is clean and on the default branch, or run it from a worktree of your own at ${short}`
          : `the main checkout, ${repo}, is on something else: run it from a worktree of your own at ${short}`,
  };
}

/** Keeps that this version was shown, and how it is started. The same one again keeps what came before it. */
export function keepShown(aep, version, start) {
  const all = shownSoFar(aep);
  const before = seenBefore(all[version.key], version.commit);
  const next = { ...all, [version.key]: { commit: version.commit, start, ...(version.merged ? { merged: version.merged } : {}), ...(before ? { before: { commit: before.commit, ...(before.merged ? { merged: before.merged } : {}) } } : {}) } };
  fs.mkdirSync(path.dirname(fileOf(aep)), { recursive: true });
  fs.writeFileSync(fileOf(aep), `${JSON.stringify(next, null, 1)}\n`, 'utf8');
}

/** The running visions whose human has not seen the last three merges or more, as a line for the agent, or null. */
export function dueToShow(visions, aep) {
  const all = shownSoFar(aep);
  const due = visions.filter((vision) => vision.status === 'active').map((vision) => ({ vision, last: all[`vision ${vision.slug}`], merged: vision.merged ?? [] }))
    .map((item) => ({ ...item, since: item.merged.filter((name) => !(item.last?.merged ?? []).includes(name)) })).filter((item) => item.since.length >= SHOW_AFTER);
  return due.length ? `to show: ${due.map(({ vision, last, since }) => `${vision.slug}: ${since.length} landed ${last ? 'since they last saw it' : 'and they were never shown it'}`).join('. ')}. Show the latest version with pictures, and go on (skills/show)` : null;
}
