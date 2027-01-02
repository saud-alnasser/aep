// What a command would throw away that exists nowhere else: unsaved work, a file only this PC has, commits no other branch holds.
// Whoever asks gets it named, so that it is copied first. What a build makes again isn't. Saved data that a program keeps can't be
// copied from here, and a server's main isn't ours alone: those wait for the person.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bare, deletes, expand, nameOf, posix } from './commands.mjs';
import { ask, isMain, linked, project } from './git.mjs';
import { isAside, isKept, kept, movesIn, place, real } from './places.mjs';
import { key } from './record.mjs';

const FOLDERS = new Set(['node_modules', 'dist', 'build', 'out', 'target', 'obj', '.next', '.nuxt', '.output', '.svelte-kit', '.astro', '.turbo', '.vite', '.cache', '.parcel-cache', 'coverage', '.nyc_output', '__pycache__', '.pytest_cache', '.mypy_cache', '.ruff_cache', '.tox', '.venv', 'venv', '.gradle', '.godot', 'test-results', 'playwright-report', 'tmp']);
const FILES = /\.(pyc|pyo|o|obj|class|tsbuildinfo|tmp|swp|log)$|^(\.DS_Store|Thumbs\.db|desktop\.ini|\.eslintcache|\.stylelintcache|package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|Cargo\.lock|uv\.lock|poetry\.lock)$/i;
const slashes = (file) => file.replace(/\\/g, '/').replace(/\/$/, '');
const inside = (folder, file) => key(file) === key(folder) || key(file).startsWith(`${key(folder)}/`);
const canBeMade = (file) => file.split('/').some((bit) => FOLDERS.has(bit)) || FILES.test(file.split('/').at(-1)) || /(^|\/)\.aep\/scratch(\/|$)/.test(file);
/** The same for one name in a folder that no Git knows: there a `build` may be anybody's. */
export const remade = (file) => /^(node_modules|\.venv|venv|__pycache__|\.next|\.turbo|\.gradle|\.cache)$/.test(path.basename(file));
const stat = (file) => { try { return fs.statSync(file); } catch { return null; } };
const passing = (file) => [os.tmpdir(), process.env.TEMP, process.env.TMPDIR, '/tmp'].filter(Boolean).some((one) => { try { return inside(fs.realpathSync.native(one), file) || inside(one, file); } catch { return false; } });
const list = (files) => files.slice(0, 3).map((one) => slashes(one)).join(', ') + (files.length > 3 ? ` and ${files.length - 3} more` : '');
/** What the agent puts right by itself. */
const first = (what, way) => ({ kind: 'save', what, way });

/** What Git does not hold of these: `[{ state, file }]`, from the project's root. */
const unsaved = (root, files) => {
  // What a build makes again is none of it, so Git isn't asked to go through that.
  const names = files.map((one) => slashes(path.relative(root, one)) || '.').filter((one) => !canBeMade(one));
  // Of an ignored folder Git names the whole, also where only a part of it was asked for.
  return stands(root, names, []).flatMap((one) => { const parts = names.filter((name) => name.startsWith(`${one.file}/`)); return parts.length ? parts.map((file) => ({ ...one, file })) : [one]; });
};
/** The same for places as Git reads them, such as `*.mjs` or `:/`. */
function stands(at, specs, how = ['patterns'], all = true) {
  if (!specs.length) return []; // asked for no file, Git would name them all
  const said = ask(at, ...how, 'status', '--porcelain=v1', '-z', '--no-renames', '--ignore-submodules=dirty', ...(all ? ['--untracked-files=all', '--ignored=matching'] : ['--untracked-files=no']), '--', ...specs);
  if (said === null) throw new Error('Git could not say what is saved');
  return said.split('\0').filter(Boolean).map((one) => ({ state: one.slice(0, 2), file: one.slice(3).replace(/\/$/, '') })).filter((one) => !canBeMade(one.file));
}

/** Whether it is a note that agents keep about a project for themselves. */
const memory = (file) => /\/\.claude\/projects\/[^/]+\/memory\//.test(`${key(file)}/`);

/** What nothing else has of the files that a command removes, moves or writes over. */
function goes(named, over = false, moved = over) {
  const files = [];
  const copies = [];
  for (const file of named.filter((one) => fs.existsSync(one) && !memory(one))) {
    if (/^(scratch|held)$/.test(place(file))) { // the agents' own, but for what came there from elsewhere
      const its = kept(file);
      copies.push(...its.filter(isKept));
      files.push(...its.filter((one) => !isKept(one)));
      continue;
    }
    if (over && stat(file)?.size === 0) continue;
    if (/(^|[\\/])\.git([\\/]|$)/.test(file)) { if (!/\.lock$/.test(file)) files.push(file); continue; }
    const at = project(path.dirname(file));
    const folder = stat(file)?.isDirectory();
    if (folder && holdsProject(file) && !(passing(file) && !inside(file, process.cwd()))) { files.push(file); continue; }
    const own = folder && project(file);
    const root = own?.worktree && key(own.root) === key(file) ? file : at?.root;
    if (root) files.push(...unsaved(root, [file]).filter((one) => one.state[1] !== 'D').map((one) => path.join(root, one.file)));
    else if (!passing(file) && !remade(file)) files.push(file);
  }
  return [{ files, stays: moved }, ...(copies.length ? [{ kind: 'kept', what: `${list(copies)} is a copy that AEP made before something went`, way: 'leave it: it goes by itself thirty days after it was made' }] : [])];
}

function holdsProject(folder, deep = 3) {
  if (stat(path.join(folder, '.git'))?.isDirectory()) return true;
  let names = [];
  try { names = deep ? fs.readdirSync(folder, { withFileTypes: true }) : []; } catch { /* not to be read */ }
  return names.slice(0, 300).some((one) => one.isDirectory() && one.name !== 'node_modules' && holdsProject(path.join(folder, one.name), deep - 1));
}

/** The files a plain command writes over. */
function writesOver({ words, cwd }) {
  const named = bare(words);
  const all = words.flatMap((word, i) => { const its = /^[12&]?>(?![>&])\|?(.*)$/.exec(word); return its && its[1] !== '&1' ? [its[1] || words[i + 1]] : []; });
  const plain = named.slice(1).filter((one) => !/^-/.test(one));
  const name = nameOf(words[0]);
  if (/^(mv|move|move-item)$/.test(name) && plain.length > 1 && !words.some((one) => /^-(n|-no-clobber)$/.test(one))) {
    const to = path.resolve(cwd, posix(plain.at(-1)));
    all.push(...(stat(to)?.isDirectory() ? plain.slice(0, -1).flatMap((one) => expand(cwd, posix(one))).map((one) => path.join(to, path.basename(one))) : [to]));
  }
  const to = words[words.findIndex((one) => /^-(path|literalpath|filepath|lp|pspath)$/i.test(one)) + 1 || words.length] ?? plain[0];
  if ((name === 'tee' && !words.includes('-a')) || name === 'truncate') all.push(...plain);
  if (/^(set-content|sc|clear-content|clc|out-file)$/.test(name) && !words.some((one) => /^-append$/i.test(one))) all.push(...(to ?? '').split(',').flatMap((one) => expand(cwd, posix(one))));
  return all.filter((one) => one && !/^\/dev\/|^nul$|[$*]/i.test(one)).map((one) => path.resolve(cwd, posix(one))).filter((one) => stat(one)?.isFile());
}

/** What a robocopy names: where from and where to, wherever its options stand. */
const ends = (words) => words.slice(1).filter((one) => !/^\/{1,2}[a-z]+(:\S*)?$/i.test(one)).slice(0, 2);

/** From where and to where a command copies, each as it was written: `{ from, to }`, or null where it copies over nothing. */
function copies({ words, cwd, cmd }, powershell) {
  const [tool, ...rest] = bare(words);
  const shell = powershell && !cmd; // there `cp` is another one, and a list has commas
  const name = shell && /^(cp|cpi|copy)$/.test(nameOf(tool)) ? 'copy-item' : nameOf(tool);
  if (!/^(cp|copy|copy-item|rsync|robocopy|xcopy)$/.test(name)) return null;
  if (rest.some((one) => (/^(cp|rsync)$/.test(name) && /^-[a-zA-Z]*n/.test(one)) || /^--(no-clobber|ignore-existing|dry-run)$/.test(one))) return null;
  const from = [];
  let to;
  for (let i = 0; i < rest.length; i += 1) {
    const one = rest[i];
    const target = { cp: /^(?:-[a-zA-Z]*t|--target-directory=?)(.*)$/, 'copy-item': /^-dest[a-z]*:?(.*)$/i }[name]?.exec(one);
    if (target) { to = target[1] || rest[i += 1]; continue; }
    if (/^--(exclude|include|filter|files-from|exclude-from|include-from|suffix|backup-dir)$|^-(e|f|filter|include|exclude|erroraction|ea)$/i.test(one)) { i += name === 'cp' ? 0 : 1; continue; }
    if (/^-/.test(one) || (/^(copy|xcopy|robocopy)$/.test(name) && /^\/{1,2}-?[a-z]+(:\S*)?$/i.test(one))) continue;
    from.push(...(shell && !fs.existsSync(path.resolve(cwd, posix(one))) ? one.split(',').filter(Boolean) : [one]));
  }
  const read = (one) => posix(one ?? '').replace(/^\$(PWD|\{PWD\}|\(pwd\))(?=[\\/]|$)/i, cwd);
  if (name === 'robocopy') return from.length > 1 ? { name, from: [read(from[0])], to: read(from[1]) } : null; // the rest are names of files
  to ??= from.pop();
  return from.length && to ? { name, from: from.map(read), to: read(to) } : null;
}

/** What a command copies over that nothing else has: `{ files, stays }`. What is the same as the new one isn't lost. */
function copiedOver(one, powershell, later) {
  const its = copies(one, powershell);
  if (!its || UNREAD.test(its.to)) return [];
  const to = path.resolve(one.cwd, its.to);
  const whole = stat(to)?.isDirectory();
  if (/^(scratch|held)$/.test(place(to)) && !kept(to).length) return [];
  const over = new Map();
  let seen = 0;
  const lay = (from, into) => {
    if (!fs.existsSync(into) || (seen += 1) > 20_000) return;
    if (!stat(from)?.isDirectory()) { if (stat(into)?.isFile() && stat(into).size) over.set(into, from); return; }
    for (const name of fs.readdirSync(from)) if (name !== '.git' && !remade(name)) lay(path.join(from, name), path.join(into, name));
  };
  for (const word of its.from) for (const from of expand(one.cwd, word, { hidden: powershell || one.cmd || its.name === 'xcopy' })) {
    const inner = stat(from)?.isDirectory() && !/[*?]/.test(word) && (/^(robocopy|xcopy)$/.test(its.name) || /(^|[\\/])\.$/.test(word) || (its.name === 'rsync' && /\/$/.test(word)));
    lay(from, whole && !inner ? path.join(to, path.basename(from)) : to);
  }
  if (!over.size) return [];
  if (seen > 20_000) return [first('this copies over more than 20,000 files, too many to look at in one go', 'Copy its folders one by one')];
  // Git is asked once for all of them.
  const at = project(whole ? path.join(to, 'x') : to);
  if (!at && passing(to)) return [];
  const open = at && unsaved(at.root, [to]).map((its) => key(path.join(at.root, its.file)));
  const files = [...over.keys()].filter((file) => !memory(file) && (!open || open.some((its) => key(file) === its || key(file).startsWith(`${its}/`))));
  const same = (a, b) => { const [x, y] = [stat(a), stat(b)]; return x && y && x.size === y.size && x.size < 1e6 && fs.readFileSync(a).equals(fs.readFileSync(b)); };
  // What an earlier command in the line may still change is not the same yet.
  return [{ files: files.filter((file) => later || !same(file, over.get(file))).map(through), stays: true }];
}

/** Commits that only this branch or stash has, or only those that go with it. */
export const alone = (root, ref, others = []) => {
  const gone = [ref, ...others].map((one) => `--exclude=${one.replace(/^refs\/(heads|remotes)\//, '')}`);
  return Number(ask(root, 'rev-list', '--count', ref, '--not', ...gone, '--branches', ...gone, '--remotes', '--tags', '--glob=refs/aep') ?? 0);
};
/** What only the HEAD of a work folder names that stands on no branch: with the folder that name goes. */
const unnamed = (folders, cwd) => [...new Map(folders.flatMap((one) => [one, ...linked(project(cwd)?.store ?? '').map((its) => its.folder).filter((its) => inside(one, its))]).map((one) => [key(one), one])).values()].flatMap((one) => {
  const its = fs.existsSync(one) && project(one);
  if (!its?.worktree || its.branch || key(its.root) !== key(one)) return [];
  const head = ask(one, 'rev-parse', '--verify', '-q', 'HEAD')?.trim();
  return head && alone(its.store, head) ? [{ refs: [{ root: its.store, name: path.basename(one), ref: head }] }] : [];
});
/** Whether main has all that a branch changed, as after a squash merge. */
const taken = (at, ref) => ['main', 'master', 'trunk'].flatMap((one) => [`refs/heads/${one}`, `refs/remotes/origin/${one}`]).some((main) => {
  const from = ask(at.root, 'merge-base', main, ref)?.trim();
  if (!from) return false;
  const quiet = ['diff', '--name-only', '-z', '--no-renames', '--no-ext-diff', '--no-textconv', '--ignore-submodules=dirty'];
  const files = (ask(at.root, ...quiet, from, ref, '--') ?? '').split('\0').filter(Boolean);
  return files.length > 0 && files.length < 500 && ask(at.root, ...quiet, main, ref, '--', ...files) === '';
});

/** Whether one of these options is there. Git takes a long one by its first letters as well. */
const option = (args) => (...names) => args.some((one) => names.includes(one) || (/^--\w/.test(one) && names.some((name) => name.startsWith(one))) || (/^-[a-zA-Z]+$/.test(one) && names.some((name) => name.length === 2 && one.includes(name[1]))));

/** What is no option and no option's value. */
const given = (args) => args.filter((one, i) => !one.startsWith('-') && !/^(-o|--push-option)$/.test(args[i - 1]));

/** The branches a command takes away, here or on a server: what a whole line removes is no second home for any of it. */
export function removed({ sub, args, cwd } = {}) {
  const has = option(args ?? []);
  const [first, ...rest] = given(args ?? []);
  if (sub === 'branch' && has('-d', '-D', '--delete')) return given(args).map((name) => `refs/${has('-r', '--remotes') ? 'remotes' : 'heads'}/${name}`);
  if (sub === 'push') {
    const force = has('-f', '--force') || args.some((one) => /^--force-w/.test(one));
    return rest.map((one) => [one.startsWith('+'), ...one.replace(/^\+/, '').split(':').map((its) => its.replace(/^(refs\/)?heads\//, ''))]).filter(([plus, from, to]) => has('-d', '--delete') || from === '' || force || plus).map(([, from, to]) => `refs/remotes/${first}/${to ?? from}`);
  }
  const prunes = sub === 'remote' ? first === 'prune' || (first === 'update' && has('-p', '--prune')) : /^(fetch|pull)$/.test(sub) && has('-p', '--prune');
  if (!prunes) return [];
  // Which ones go is known only then; main stays.
  const on = sub === 'remote' ? first === 'prune' && rest[0] : !has('--all') && first;
  const at = project(cwd);
  return (ask(cwd, 'for-each-ref', '--format=%(refname)', `refs/remotes${on ? `/${on}` : ''}`) ?? '').split('\n').filter((ref) => ref && !isMain(at, ref.split('/').slice(3).join('/')));
}

/** What Git's own command would throw away. */
function byGit({ sub, args, cwd }, { stashed, fetched, gone }) {
  const has = option(args);
  const plain = given(args);
  const at = project(cwd);
  // A whole repository among an agent's own tries: its branches, stashes and history are tries too.
  if (!at || (/^(filter-branch|filter-repo|reflog|gc|stash|branch)$/.test(sub) && /^(scratch|held)$/.test(place(at.store)) && !kept(at.root).length)) return [];
  if (/^filter-(branch|repo)$/.test(sub) || (sub === 'reflog' && (args[0] === 'delete' || args.some((one) => /^--expire(-unreachable)?=(now|all|0)/.test(one)))) || (sub === 'gc' && args.some((one) => /^--prune=(now|all|0)/.test(one)))) return [{ history: at.root }];
  const tracked = (specs, states) => ({ stays: true, files: stands(cwd, specs.some((one) => UNREAD.test(one)) ? [':/'] : specs, undefined, /\?/.test(states.source)).filter((one) => states.test(one.state)).map((one) => path.join(at.root, one.file)) });
  const specs = (args.includes('--') ? args.slice(args.indexOf('--') + 1) : plain).map((one) => posix(one).replace(/\\/g, '/'));
  /** Commits that go with a name, each under what it was called. */
  const names = (all, ref) => all.map((one) => ({ root: at.root, name: one, ref: ref(one) }));
  if (sub === 'restore') return has('--staged', '-S') && !has('--worktree', '-W') ? [] : [tracked(specs, has('--staged', '-S') || has('--source', '-s') || args.some((one) => one.startsWith('--source=')) ? /[MTA]/ : /^.[MT]$/)];
  if ((sub === 'checkout' || sub === 'switch') && has('--force', '-f', '--discard-changes')) return [tracked([':/'], /[MTA]/)];
  if (sub === 'checkout') {
    const files = args.includes('--') ? specs : specs.filter((one) => /^:|[*?[$]/.test(one) || fs.existsSync(path.resolve(cwd, one)));
    const from = args.includes('--') ? args.slice(0, args.indexOf('--')).some((one) => !one.startsWith('-')) : files.length < specs.length;
    return has('-b', '-B', '--orphan') ? [] : [tracked(files, from ? /[MTA]/ : /^.[MT]$/)]; // from a commit it takes the staged ones too
  }
  if (sub === 'reset') return has('--hard', '--merge') ? [tracked([':/'], /[MTA]/)] : [];
  if (sub === 'rm') return has('--cached', '-n', '--dry-run') || !has('-f', '--force') ? [] : goes(specs.map((one) => path.resolve(cwd, one)));
  if (sub === 'clean') return has('-n', '--dry-run') ? [] : goes((ask(cwd, 'clean', '-n', ...args) ?? '').split('\n').flatMap((one) => (/^Would remove (.+?)\/?$/.exec(one) ? [path.resolve(cwd, /^Would remove (.+?)\/?$/.exec(one)[1])] : [])));
  if (sub === 'worktree' && args[0] === 'remove') {
    const folders = plain.slice(1).map((one) => path.resolve(cwd, posix(one)));
    return [...goes(folders), ...unnamed(folders, cwd)];
  }
  if (sub === 'stash' && /^(drop|clear)$/.test(args[0])) {
    const all = (ask(at.root, 'stash', 'list', '--format=%gd %H') ?? '').split('\n').filter(Boolean).map((its) => its.split(' '));
    // All that only a stash has: dropping one moves the others up, and the line may drop another.
    return [...(stashed ? [tracked([':/'], /[MTA?]/)] : []), { refs: all.filter(([name]) => alone(at.root, name)).map(([name, ref]) => ({ root: at.root, name, ref })) }];
  }
  if (sub === 'branch' && (has('-D') || (has('--delete', '-d') && has('--force', '-f')))) {
    const ref = (name) => `refs/${has('-r', '--remotes') ? 'remotes' : 'heads'}/${name}`;
    return [{ refs: names(plain.filter((name) => alone(at.root, ref(name), gone) && !taken(at, ref(name))), ref) }];
  }
  if (sub !== 'push') return [];
  const refs = plain.slice(1);
  const force = has('--force', '-f', '--mirror') || args.some((one) => /^--force-w/.test(one)) || refs.some((one) => one.startsWith('+'));
  const drops = has('--delete', '-d') || refs.some((one) => one.startsWith(':'));
  if ((!force && !drops) || has('--dry-run', '-n')) return [];
  // A plain push goes where Git's settings send this branch.
  const usual = refs.length ? null : /^refs\/remotes\/([^/]+)\/(.+)/.exec(ask(at.root, 'rev-parse', '--symbolic-full-name', '@{push}') ?? '');
  const on = plain[0] ?? usual?.[1] ?? 'origin';
  const named = (one) => { const its = one.replace(/^\+/, '').replace(/^(refs\/)?heads\//, ''); return /^(HEAD|@)$/.test(its) ? at.branch ?? its : its; };
  const to = [...new Set(refs.length ? refs.map((one) => named(one.split(':').at(-1))) : [has('--mirror', '--all') ? 'main' : usual?.[2].trim() ?? at.branch])];
  const main = to.filter((one) => isMain(at, one));
  const out = main.length ? [{ kind: 'history', what: `this would rewrite or remove the history of ${main.join(', ')} on the server, which others build on` }] : [];
  const ref = (name) => `refs/remotes/${on}/${name}`;
  const there = to.filter((one) => ask(at.root, 'rev-parse', '--verify', '-q', ref(one)) !== null);
  if (force && there.length && fetched) return [...out, first(`the line fetches first, so what ${there.join(', ')} on the server has then can't be kept yet`, 'Run all before the push first, then the push in a command of its own')];
  // What is forced over, or goes there: what this PC last saw of it gets a name here.
  return [...out, { refs: names(there.filter((one) => alone(at.root, ref(one), gone) && !taken(at, ref(one))), ref) }];
}

/** A name whose value only the shell knows. */
const UNREAD = /\$([\w{(]|$)|`|%\w+%|\{[^{}]*\.\.[^{}]*\}/;
const DATA = /\b(drop\s+(table|database|schema)|truncate\s+(table\s+)?\w|delete\s+from\s+[\w."]+\s*(;|$))/i;

/** The databases, containers and volumes that a line names; none where it doesn't say. */
function dataOf({ words }) {
  const line = bare(words).join(' ');
  return [...new Set([
    ...[...line.matchAll(/\bdrop\s+(?:database|schema)\s+(?:if\s+exists\s+)?["'`]?([\w-]+)/gi)].map(([, name]) => name),
    ...(/^dropdb$/.test(nameOf(words[0])) ? [bare(words).slice(1).filter((one, i, all) => !/^-/.test(one) && !/^-[hpUO]$/.test(all[i - 1] ?? ''))[0]] : []),
    ...(/\bvolume rm\b/.test(line) ? line.split(/\bvolume rm\b/)[1].split(/\s+/).filter((one) => one && !/^-/.test(one)) : []),
    ...(/\bdrop\s+(table|view)|\btruncate\b|\bdelete\s+from\b|\bflush(all|db)\b|dropDatabase/i.test(line) ? [/\bdocker (?:compose )?exec (?:-\w+ )*([\w.-]+)/.exec(line)?.[1] ?? / (?:-d|--dbname)[ =]([\w-]+)/.exec(line)?.[1] ?? /\w:\/\/[^\s/]*(?:localhost|127\.0\.0\.1)[^\s/]*\/([\w-]+)/.exec(line)?.[1]] : []),
  ])].filter(Boolean);
}
/**
 * Whether all the data a line would delete is AEP's own, made for a try: its name begins with `aep-`, and it is on this computer.
 * That a chat once named it proves nothing: "create if not exists" and a volume that is only mounted name what was there before.
 */
function played(one) {
  const words = bare(one.words);
  const line = words.join(' ');
  const host = [...line.matchAll(/(?:^|\s)(?:-h[ =]?|--host(?:name)?[ =]|-H[ =]?|--context[ =]|-S[ =]?)(\S+)|:\/\/(?:[^\s/@]*@)?([^\s/:?]+)/g)].map(([, a, b]) => a ?? b);
  if (host.some((its) => !/^(localhost|127\.0\.0\.1|::1)$/i.test(its)) || /\b(host|hostaddr|service)=/i.test(line)) return false;
  // The server may stand in a variable: before the command, earlier in the line, or in what this chat was started with.
  const around = [...one.env ?? [], ...one.before ?? []];
  if (around.some((its) => /^(source|\.|eval|docker context)( |$)/i.test(its) && !/\/activate$/.test(its)) || /^docker -c /.test(line) || [...around, ...Object.entries(process.env).map(([name, its]) => `${name}=${its}`)].some((its) => [...its.matchAll(/\b(?:PGHOST|PGHOSTADDR|PGSERVICE|MYSQL_HOST|DOCKER_HOST|DOCKER_CONTEXT)\b["']?\s*=\s*["']?([^\s"']*)/gi)].some(([, to]) => to && !/^(localhost|127\.0\.0\.1|::1|default|desktop-linux|\/.*|unix:.*|npipe:.*)$/i.test(to)))) return false;
  const own = (name) => /^aep[-_]\w/i.test(name ?? '');
  // Given twice, the last one counts, and none of them is somebody else's.
  if ([...line.matchAll(/ (?:-d|-D|--dbname|--database)[ =]?([\w-]+)(?=\s|$)/g)].some(([, name]) => !own(name)) && !/^docker$/.test(nameOf(words[0]))) return false;
  if (/^dropdb$/.test(nameOf(words[0]))) return own(dataOf(one)[0]) && words.slice(1).filter((its) => !/^-/.test(its)).length === 1;
  if (/^docker$/.test(nameOf(words[0])) && !/\bexec\b/.test(line)) { const its = line.split(/\bvolume rm\b/)[1]?.split(/\s+/).filter((name) => name && !/^-/.test(name)) ?? []; return its.length > 0 && its.every(own); }
  // Whole databases by their own names, and nothing beside them. Else what it is connected to has to be AEP's: a container, or a database.
  const rest = line.replace(/\bdrop\s+database\s+(?:if\s+exists\s+)?["'`]?aep[-_][\w-]+["'`]?(?=\s*(?:;|$|["']))/gi, '');
  if (rest !== line && !DATA.test(rest) && !/\bflush(all|db)\b|dropDatabase/i.test(rest)) return true;
  if (/\bdrop\s+database\b/i.test(rest) || /\\c(onnect)?\s|\buse\s+\w/i.test(line)) return false;
  if (/^docker$/.test(nameOf(words[0]))) return own(/\bdocker exec (?:-\w+ )*([\w.-]+)/.exec(line)?.[1]);
  return own(/ (?:-d|--dbname)[ =]([\w-]+)(?=\s|$)/.exec(line)?.[1] ?? /\w:\/\/[^\s/]*\/([\w-]+)/.exec(line)?.[1]);
}

/** What a move brings into a place that agents clear, though nothing else has it. */
function comesIn(one, powershell) {
  const into = movesIn(one, powershell);
  if (into?.unread) return [first('this moves something into a place that agents clear, and what it is can\'t be read here', 'Write out what it moves')];
  if (!into || isAside(into.into)) return []; // there nobody clears it before its time
  return goes(into.from.filter((file) => !place(into.into) || place(file) !== place(into.into)), false, true);
}

/** What a link leads to, for what is taken or written through it. */
const through = (file) => (fs.lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink() ? real(file) : file);

/** @returns {object[]} what goes: `{ files, stays }`, where `stays` means that each is written over in its place, `{ refs }` or `{ history }`; and what stops: `{ kind, what, way, ask }` */
export function lost(one, call, { powershell, stashed, fetched, gone = [], later }) {
  // `git mv` and `git worktree move` take what isn't committed along.
  const moved = call?.sub === 'mv' ? call.args : call?.sub === 'worktree' && call.args[0] === 'move' ? call.args.slice(1) : null;
  if (call) return [...(moved ? comesIn({ words: ['mv', ...moved], cwd: call.cwd }, false) : []), ...byGit(call, { stashed, fetched, gone }), ...goes([...writesOver(one), ...(call.sub === 'mv' && option(call.args)('-f', '--force') ? writesOver({ words: ['mv', ...moved], cwd: call.cwd }) : [])].map(through), true)];
  const line = one.words.join(' ');
  const letter = /^(?:subst|net use) (?!.*\/d(?:elete)? )(?:.* )?(?:([a-z]:)|\*)(?= )/i.exec(`${[nameOf(one.words[0]), ...one.words.slice(1)].join(' ')} `) ?? (/^(new-psdrive|ndr) .* -pe/i.test(line) ? [] : null);
  if (letter) return [first('this gives a folder a drive letter, which stays behind and piles up', 'Use the folder by its own path. Paths too long for Git: git -c core.longpaths=true')];
  if (/^(psql|mysql|mariadb|sqlite3|sqlcmd|mongosh|redis-cli|docker|npx|prisma|supabase|dropdb)$/.test(nameOf(one.words[0])) && (DATA.test(line) || /^dropdb |\bflush(all|db)\b|\bdropDatabase\(|migrate reset\b|\bdb push\b.*--(force-reset|accept-data-loss)|\bdb reset\b|\bvolume (rm|prune)\b|\bcompose\b.* down\b.* (-v|--volumes)\b|\bprune\b.*--volumes/i.test(line)) && !played(one)) return [{ kind: 'data', what: `this would delete saved data${dataOf(one).length ? ` in ${list(dataOf(one))}` : ''}`, way: 'do it without deleting. Data of your own for a try: name it aep-… from the start, then nobody is asked' }];
  const entering = comesIn(one, powershell);
  if (entering.some((its) => its.kind)) return entering;
  const names = deletes(one, { powershell }) ?? [];
  const blind = names.filter((file) => UNREAD.test(file) || (one.fed && file.includes('{}')) || (one.astray && !path.isAbsolute(file))).join(', ');
  const FULL = 'Write the path out in full, and it is looked at like any other';
  if (blind) return [first(`this would delete ${blind}, and which place that is can't be read here`, FULL)];
  const [none] = powershell && deletes(one, { powershell }) ? [!names.length || names.some((file) => file.startsWith('@'))] : [];
  const empties = /^(:|true|truncate|clear-content|clc)$/i.test(nameOf(one.words[0])) && one.words.find((word, i) => i && UNREAD.test(word));
  if (empties || (none && !one.fed)) return [first(`this would ${empties ? `empty ${empties}` : 'delete what stands in brackets'}, and which place that is can't be read here`, FULL)];
  // `… | xargs rm`: what comes in is known only when it runs.
  if (one.fed && !names.length && deletes(one, { powershell })) return [first('this would delete whatever the command before it names', 'List the names first, and delete those by name')];
  // `rm -r link/`, what PowerShell lists in one and cmd's `del` take what lies behind the link; else only the link goes.
  const lists = powershell && (/^(gci|ls|dir|get-childitem)$/i.test(one.fed?.[0]) || one.words.some((word) => /^-(include|exclude|filter)$/i.test(word)));
  const behind = (name, file) => (/[\\/]$/.test(name) || lists || (one.cmd && /^(del|erase)$/i.test(one.words[0])) ? through(file) : file);
  let files = names.flatMap((name) => expand(one.cwd, name, { hidden: powershell }).map((file) => behind(name, file.replace(/(?<=[^\\/:])[\\/]+$/, ''))));
  const at = one.words.findIndex((word) => /^-(-?delete|exec)$/.test(word));
  if (nameOf(one.words[0]) === 'find' && at > 0 && (one.words[at] === '-delete' || one.words[at + 1] === 'rm')) {
    const name = one.words[one.words.indexOf('-name') + 1];
    const form = one.words.includes('-name') ? new RegExp(`^${name.replace(/[.+^${}()|\\[\]]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`) : /./;
    const start = one.words.slice(1, one.words.findIndex((word, i) => i && /^[-(!]/.test(word))).map(posix);
    const unread = start.filter((its) => UNREAD.test(its) || one.astray && !path.isAbsolute(its)).join(', ');
    if (unread) return [first(`this would delete in ${unread}, and which place that is can't be read here`, FULL)];
    const deep = one.words.slice(at + 1).some((word) => /^-\w*r/i.test(word)); // `rm -r` takes folders too
    for (const from of (start.length ? start : ['.']).map((its) => path.resolve(one.cwd, its))) {
      let all = [];
      try { all = fs.readdirSync(from, { recursive: true }).filter((its) => form.test(path.basename(its)) && !/(^|[\\/])(\.git|node_modules)([\\/]|$)/.test(its)).map((its) => path.join(from, its)).filter((its) => deep || stat(its)?.isFile()); } catch { /* not there */ }
      files.push(...(all.length > 100 ? [from] : all)); // too many to look at one by one
    }
  }
  const plain = one.words.slice(1).filter((word) => !/^-/.test(word)).map((word) => path.resolve(one.cwd, posix(word)));
  const tool = nameOf(one.words[0]);
  if (tool === 'mv' && one.words.at(-1) === '/dev/null') files.push(...plain.slice(0, -1));
  // Making one folder like another takes away what only the second has, and writes over the rest in its place.
  const like = [];
  if ((tool === 'rsync' && one.words.some((word) => /^--del/.test(word)) && !/^[^/\\]{2,}:/.test(one.words.at(-1))) || (tool === 'robocopy' && one.words.some((word) => /^\/{1,2}(mir|purge)$/i.test(word)))) like.push(through(tool === 'rsync' ? plain.at(-1) : path.resolve(one.cwd, posix(ends(bare(one.words))[1] ?? '.'))));
  return [...entering, ...goes(files), ...unnamed(files, one.cwd), ...goes(like, false, true), ...goes([...writesOver(one), ...(tool === 'shred' ? plain : [])].map(through), true), ...copiedOver(one, powershell, later)];
}
