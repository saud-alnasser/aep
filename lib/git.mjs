// Git, asked without a shell, so that nothing a folder carries is started: no
// setting, hook, filter, watcher or program of it. What can be read from Git's
// own files is read there, which is quicker too.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// On Windows a program that lies in the current folder is otherwise found first.
process.env.NoDefaultCurrentDirectoryInExePath = '1';

const QUIET = ['-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null', '-c', 'core.pager=cat', '-c', 'core.untrackedCache=false', '-c', 'log.showSignature=false', '-c', 'core.quotePath=false', '-c', 'diff.external=', '-c', 'submodule.recurse=false'];
const env = () => ({ ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^GIT_(?!CONFIG_GLOBAL$|CONFIG_NOSYSTEM$)/.test(name))), GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0', GIT_NO_LAZY_FETCH: '1', GIT_LITERAL_PATHSPECS: '1', LC_ALL: 'C' });
const filters = {};
/** All of a look's questions to Git together: past this the look gives up, and says so. */
let END = Date.now() + (process.env.AEP_TEST_ROOT && Number(process.env.AEP_LOOK_MS) || 20_000);

/** For a program that a person or an agent starts, and that may take its time. */
export const patient = () => { END = Infinity; };
/** For one that stays: each of its looks has the whole time again. */
export const anew = () => { END = Date.now() + 10_000; };
/** Time that went to somebody else's answer is not Git's. */
export const later = (ms) => { END += ms; };

/** Git's answer as text; null where it has none. It only ever reads. */
export function ask(cwd, ...args) {
  // Names are names; only after this word may one be a pattern, as in `git checkout -- "*.js"`.
  const patterns = args[0] === 'patterns' ? { GIT_LITERAL_PATHSPECS: '0' } : {};
  if (args[0] === 'patterns') args.shift();
  const run = (list, more) => {
    const left = END - Date.now();
    const its = left > 0 ? spawnSync('git', list, { cwd, env: { ...env(), ...more }, encoding: 'utf8', windowsHide: true, timeout: Number.isFinite(left) ? left : undefined, maxBuffer: 256 * 1024 * 1024 }) : null;
    if (!its || its.error?.code === 'ETIMEDOUT') throw new Error('Git took too long to answer');
    return its;
  };
  if (!filters[cwd] && /^(status|diff|ls-files)$/.test(args[0])) {
    const keys = (run(['config', '--name-only', '-z', '--get-regexp', '^filter\\..*\\.(clean|smudge|process|required)$']).stdout ?? '').split('\0').filter(Boolean);
    // Not with -c: a filter's name may hold an equals sign.
    filters[cwd] = Object.fromEntries([['GIT_CONFIG_COUNT', String(keys.length)], ...keys.flatMap((key, i) => [[`GIT_CONFIG_KEY_${i}`, key], [`GIT_CONFIG_VALUE_${i}`, /required$/.test(key) ? 'false' : '']])]);
  }
  const its = run([...QUIET, ...args], { ...filters[cwd], ...patterns });
  return its.status === 0 ? its.stdout : null;
}

const read = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch { return null; } };

/** The project a folder or file lies in, from Git's own files: `{ root, store, own, branch, remotes, set }`. */
export function project(from) {
  let root = path.resolve(from);
  while (!fs.existsSync(path.join(root, '.git'))) { if (path.dirname(root) === root) return null; root = path.dirname(root); }
  const named = /^gitdir: *(.+?)\s*$/m.exec(read(path.join(root, '.git')) ?? '')?.[1];
  const own = named ? path.resolve(root, named) : path.join(root, '.git');
  const store = path.resolve(own, (read(path.join(own, 'commondir')) ?? '.').trim());
  const set = {};
  let part = '';
  for (const line of (read(path.join(store, 'config')) ?? '').split(/\r?\n/)) {
    const head = /^\s*\[(\w[\w.-]*)(?:\s+"(.*)")?\]/.exec(line);
    if (head) part = `${head[1].toLowerCase()}.${head[2] === undefined ? '' : `${head[2].replace(/\\(.)/g, '$1')}.`}`;
    const pair = /^\s*([\w-]+)\s*=\s*"?(.*?)"?\s*$/.exec(line);
    if (pair) set[part + pair[1].toLowerCase()] = pair[2].replace(/\\\\/g, '\\');
  }
  const remotes = Object.fromEntries(Object.entries(set).filter(([key]) => /^remote\..+\.url$/.test(key)).map(([key, url]) => [key.slice(7, -4), set[key.replace(/url$/, 'pushurl')] ?? url]));
  return { root, store, own, worktree: Boolean(named), set, remotes, branch: /^ref: refs\/heads\/(.+)/.exec(read(path.join(own, 'HEAD')) ?? '')?.[1]?.trim() };
}

/** Every work folder that Git has on record for a project, whoever made it and wherever it stands: `{ own, folder }`. One may be gone. */
export function linked(store) {
  const at = path.join(store, 'worktrees');
  let names = [];
  try { names = fs.readdirSync(at); } catch { /* none was ever made */ }
  return names.map((name) => path.join(at, name)).flatMap((own) => { const named = read(path.join(own, 'gitdir'))?.trim(); return named ? [{ own, folder: path.dirname(path.resolve(own, named)) }] : []; });
}

/** The names of the main branch here. */
export const isMain = (its, name) => ['main', 'master', 'trunk', /refs\/remotes\/[^/]+\/(.+)/.exec(read(path.join(its.store, 'refs/remotes/origin/HEAD')) ?? '')?.[1]?.trim()].includes(name);

/** Whether main has all of it: the commits themselves, or each changed file once as it is here. */
export function inMain(ask, its, head, home) {
  const refs = (ask(its.root, 'for-each-ref', '--format=%(refname)', 'refs/heads', 'refs/remotes') ?? '').split('\n').filter((ref) => ref && ref !== `refs/heads/${its.branch}`);
  const named = refs.filter((ref) => isMain(its, ref.replace(/^refs\/(heads|remotes\/[^/]+)\//, '')));
  const mains = named.length ? named : refs.filter((ref) => ref === `refs/heads/${home}`); // what the project's own folder stands on
  const files = (...args) => [...(ask(its.root, ...args, '--raw', '--no-abbrev', '--no-renames') ?? '').matchAll(/^:\d+ (\d+) \w+ (\w+) \w\t(.+)$/gm)].map((one) => one.slice(1).join(' '));
  return mains.some((main) => {
    const base = ask(its.root, 'merge-base', main, head)?.trim();
    if (!base || base === head) return Boolean(base);
    const mine = files('diff', base, head);
    const there = new Set(mine.length ? files('log', '-m', '--first-parent', '--format=', `${base}..${main}`) : []);
    return mine.length > 0 && mine.every((one) => there.has(one));
  });
}

/** `{ owner, name }` behind an address; null for a folder on this PC. */
export function address(url) {
  if (!url || /^(file:|\.{0,2}[\\/]|[a-zA-Z]:[\\/])/.test(url)) return null;
  const its = /^(?:[\w+.-]+:\/\/)?(?:[^@/]+@)?([^/:]+)(?::\d+(?=\/))?[/:](.+?)(?:\.git)?\/?$/.exec(url);
  const bits = its?.[2].split('/') ?? [];
  return bits.length < 2 ? null : { owner: bits[0].toLowerCase(), name: bits.slice(1).join('/').toLowerCase() };
}
