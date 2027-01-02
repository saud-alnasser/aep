// What a command would throw away that exists nowhere else: unsaved work, a
// file only this PC has, commits no other branch holds. What this chat made
// itself and what a build makes again pass.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bare, deletes, expand, nameOf, posix } from './commands.mjs';
import { ask, isMain, project } from './git.mjs';
import { heldOf, home, isOld, isWork, kept, movesIn, place, real, THEIRS, WORK } from './places.mjs';
import { onlyReads } from './quick.mjs';
import { key, made as doneIn, nameFor } from './record.mjs';

const FOLDERS = new Set(['node_modules', 'dist', 'build', 'out', 'target', 'obj', '.next', '.nuxt', '.output', '.svelte-kit', '.astro', '.turbo', '.vite', '.cache', '.parcel-cache', 'coverage', '.nyc_output', '__pycache__', '.pytest_cache', '.mypy_cache', '.ruff_cache', '.tox', '.venv', 'venv', '.gradle', '.godot', 'test-results', 'playwright-report', 'tmp']);
const FILES = /\.(pyc|pyo|o|obj|class|tsbuildinfo|tmp|swp|log)$|^(\.DS_Store|Thumbs\.db|desktop\.ini|\.eslintcache|\.stylelintcache|package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|Cargo\.lock|uv\.lock|poetry\.lock)$/i;
const slashes = (file) => file.replace(/\\/g, '/').replace(/\/$/, '');
const inside = (folder, file) => key(file) === key(folder) || key(file).startsWith(`${key(folder)}/`);
const canBeMade = (file) => file.split('/').some((bit) => FOLDERS.has(bit)) || FILES.test(file.split('/').at(-1)) || /(^|\/)\.aep\/scratch(\/|$)/.test(file);
const stat = (file) => { try { return fs.statSync(file); } catch { return null; } };
const passing = (file) => [os.tmpdir(), process.env.TEMP, process.env.TMPDIR, '/tmp'].filter(Boolean).some((one) => { try { return inside(fs.realpathSync.native(one), file) || inside(one, file); } catch { return false; } });
const list = (files) => files.slice(0, 3).map((one) => slashes(one)).join(', ') + (files.length > 3 ? ` and ${files.length - 3} more` : '');
const mark = (text) => createHash('sha256').update(text).digest('hex').slice(0, 6);
const MANY = 12;
const quoted = (files) => files.map((one) => `"${slashes(one)}"`).join(' ');

/** What Git does not hold of these: `[{ state, file }]`, from the project's root. */
const unsaved = (root, files) => {
  // What a build makes again is none of it, so Git isn't asked to go through that.
  const names = files.map((one) => slashes(path.relative(root, one)) || '.').filter((one) => !canBeMade(one));
  // Of an ignored folder Git names the whole, also where only a part of it was asked for.
  return stands(root, names, []).flatMap((one) => { const parts = names.filter((name) => name.startsWith(`${one.file}/`)); return parts.length ? parts.map((file) => ({ ...one, file })) : [one]; });
};
/** Whether no file is in it, however deep. */
const empty = (folder) => { try { return fs.readdirSync(folder, { withFileTypes: true }).every((one) => one.isDirectory() && empty(path.join(folder, one.name))); } catch { return false; } };
/** The same for places as Git reads them, such as `*.mjs` or `:/`. */
function stands(at, specs, how = ['patterns'], all = true) {
  if (!specs.length) return []; // asked for no file, Git would name them all
  const said = ask(at, ...how, 'status', '--porcelain=v1', '-z', '--no-renames', '--ignore-submodules=dirty', ...(all ? ['--untracked-files=all', '--ignored=matching'] : ['--untracked-files=no']), '--', ...specs);
  if (said === null) throw new Error('Git could not say what is saved');
  return said.split('\0').filter(Boolean).map((one) => ({ state: one.slice(0, 2), file: one.slice(3).replace(/\/$/, '') })).filter((one) => !canBeMade(one.file));
}

const SLACK = 50; // a clock and a file system don't agree to the millisecond
const during = (did, time, fits = () => true, until = time) => did.ran.some((one) => until >= one.at - SLACK && time <= one.end + SLACK && fits(one));

/** Whether this chat made the file, or all in the folder, so that nobody else misses it. In doubt it did not. */
function ours(did, root, { state, file }) {
  const full = path.join(root, file);
  const its = stat(full);
  if (its?.isDirectory()) {
    let all = [];
    try { all = fs.readdirSync(full, { recursive: true, withFileTypes: true }).filter((one) => !one.isDirectory()); } catch { return false; }
    return all.length < 3000 && (all.length ? all.every((one) => ours(did, root, { state: '', file: path.relative(root, path.join(one.parentPath, one.name)) })) : made(did, its, full));
  }
  const wrote = did.files.get(key(full)) ?? [];
  if (!wrote.length && !/^(\?\?|!!|)$/.test(state)) return false; // it never touched what Git knows
  // Somebody else changed it since.
  if (its && !during(did, its.mtimeMs) && !wrote.some((one) => one.at > its.mtimeMs - SLACK && one.at < its.mtimeMs + 2000)) return false;
  if (!/^(\?\?|!!|)$/.test(state)) {
    // Their own changes may have stood in it before this chat came to it.
    const saved = Number(ask(root, 'log', '-1', '--format=%ct', '--', file)) * 1000;
    const first = wrote.filter((one) => one.at > saved).sort((a, b) => a.at - b.at)[0];
    const lines = (text) => String(text ?? '').replace(/\r\n/g, '\n');
    return Boolean(first) && (typeof first.before !== 'string' || lines(first.before) === lines(ask(root, 'show', `HEAD:${file}`)));
  }
  return wrote.some((one) => one.created) || Boolean(its && made(did, its, full));
}
/** Made by a command: it came to be while one ran that names it, or names a folder that came to be with it. */
const made = (did, its, full) => during(did, its.birthtimeMs, (one) => {
  if (onlyReads(one.line)) return false;
  for (let at = full; path.dirname(at) !== at; at = path.dirname(at)) {
    if ((stat(at)?.birthtimeMs ?? 0) < one.at - SLACK) return false;
    if (one.line.includes(path.basename(at))) return true;
    // The page of a job bears the words that its program was given, in another spelling.
    if (at === full && /[\\/]\.aep[\\/]jobs[\\/][^\\/]+\.md$/.test(full) && /\bjob\.mjs\b/.test(one.line) && `-${nameFor(one.line)}`.includes(`-${path.basename(full, '.md').replace(/-\d$/, '')}`)) return true;
  }
  return false;
});

const held = (files, how, way, more) => ({ kind: 'erase', files, what: `${how} ${list(files)}, and nothing else has ${files.length > 1 ? 'them' : 'it'}`, ask: `May I ${more ?? 'delete'} ${list(files)}${files.length > 3 ? ` (${mark([...files].sort().join())})` : ''} for good?`, way });
/** The line that keeps them, of all: where they are too many to write out, by what the command `named`. */
const aside = (files, whose = THEIRS, named = []) => {
  const to = slashes(path.join(home(), 'held', `${whose}${new Date().toISOString().slice(0, 19).replace(/\D/g, '')}`));
  const all = files.length > MANY ? named : files;
  return `keep it instead: ${all.length && all.length <= MANY ? `mkdir -p "${to}" && mv ${quoted(all)} "${to}/"` : `move all ${files.length} to "${to}/"`}`;
};
/** What an agent settles by itself: work that is saved nowhere, in a work folder. */
const save = (files, how) => ({ kind: 'save', what: `${how} ${list(files)}, which is saved nowhere else`, ask: '', way: `Still needed: commit it on its branch first. Otherwise ${files.length > MANY ? 'set those files aside in ~/.aep/held/ first' : aside(files, WORK).replace('keep it instead', 'set it aside first')}` });
/** Whether all in it is what a build makes again. */
const built = (folder) => { try { return stat(folder).isDirectory() ? fs.readdirSync(folder, { recursive: true, withFileTypes: true }).every((one) => one.isDirectory() || canBeMade(slashes(path.relative(heldOf(folder), path.join(one.parentPath, one.name))))) : canBeMade(slashes(path.relative(heldOf(folder), folder))); } catch { return false; } };
/** Whether it is a note that agents keep about a project for themselves. */
const memory = (file) => /\/\.claude\/projects\/[^/]+\/memory\//.test(`${key(file)}/`);
/** What of these an agent may clear by itself, what it has to save or put back first, and the rest. */
function sorted(files, how) {
  const all = files.map((file) => ({ file, in: place(file) }));
  const its = all.filter((one) => one.in).flatMap(({ file }) => kept(file)).filter((one) => fs.existsSync(one) && !(stat(one)?.isDirectory() && empty(one)));
  // What a build makes again is nobody's original, whatever it was named when it was set aside.
  const [old, theirs] = [its.filter(isOld), its.filter((one) => !isOld(one) && !built(one))];
  const out = [];
  if (theirs.length) out.push({ kind: 'save', what: `${how} ${list(theirs)}, an original from elsewhere and maybe the only one`, ask: '', way: 'Move it back to where it was. Nobody needs it there either: the delete there asks the person' });
  if (old.length) out.push({ kind: 'save', what: `${how} ${list(old)}, set aside by an older AEP, and whose it is stands nowhere`, ask: '', way: `Look inside. Something of the person's from elsewhere: move it back, or to ~/.aep/held/${THEIRS}<date>/. The rest: give the folder a name that says what it is, and it may go` });
  return { rest: all.filter((one) => !one.in && !memory(one.file)).map((one) => one.file), work: all.filter((one) => one.in === 'worktrees').map((one) => one.file), out };
}

/** What is lost of the files a command removes or writes over: one question for all of them, and one more for each whole project. */
function goes(named, did, how) {
  const { rest, work, out } = sorted(named, how);
  const needed = goesFrom(work, did, how).flatMap((one) => one.files);
  return [...out, ...(needed.length ? [save(needed, how)] : []), ...goesFrom(rest, did, how)];
}
function goesFrom(files, did, how) {
  const out = [];
  const all = [];
  const alien = (file) => !ours(did(), path.parse(file).root, { state: '', file: slashes(path.relative(path.parse(file).root, file)) });
  for (const file of files.filter((one) => fs.existsSync(one))) {
    if (/(^|[\\/])\.git([\\/]|$)/.test(file) && !/\.lock$/.test(file)) { out.push({ kind: 'history', what: `this would remove ${slashes(file)}, Git's own store with the history`, ask: `May I delete ${slashes(file)} for good?`, files: [file] }); continue; }
    const at = project(path.dirname(file));
    const folder = stat(file)?.isDirectory();
    if (folder ? empty(file) : how.includes('over') && stat(file)?.size === 0) continue; // nothing is in it
    if (folder && holdsProject(file) && !(passing(file) && !inside(file, process.cwd())) && alien(file)) { out.push(held([file], 'this would delete a whole project with its history:', 'leave it', 'delete')); continue; }
    const linked = folder && project(file);
    if (linked?.worktree && key(linked.root) === key(file)) all.push(...unsaved(file, [file]).filter((one) => !ours(did(), file, one)).map((one) => path.join(file, one.file)));
    else if (at) all.push(...unsaved(at.root, [file]).filter((one) => one.state[1] !== 'D' && !ours(did(), at.root, one)).map((one) => path.join(at.root, one.file)));
    else if (!passing(file) && alien(file)) all.push(file);
  }
  return all.length ? [...out, held(all, how, aside(all, THEIRS, files.filter((one) => fs.existsSync(one))), how.includes('over') ? 'write over' : 'delete')] : out;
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
  if (/^(cp|mv|copy|move|copy-item|move-item)$/.test(name) && plain.length > 1 && !words.some((one) => /^-(n|-no-clobber)$/.test(one))) {
    const to = path.resolve(cwd, posix(plain.at(-1)));
    all.push(...(stat(to)?.isDirectory() ? plain.slice(0, -1).map((one) => path.join(to, path.basename(one))) : [to]));
  }
  const to = words[words.findIndex((one) => /^-(path|literalpath|filepath|lp|pspath)$/i.test(one)) + 1 || words.length] ?? plain[0];
  if ((name === 'tee' && !words.includes('-a')) || name === 'truncate') all.push(...plain);
  if (/^(set-content|sc|clear-content|clc|out-file)$/.test(name) && !words.some((one) => /^-append$/i.test(one))) all.push(...(to ?? '').split(',').flatMap((one) => expand(cwd, posix(one))));
  return all.filter((one) => one && !/^\/dev\/|^nul$|[$*]/i.test(one)).map((one) => path.resolve(cwd, posix(one))).filter((one) => stat(one)?.isFile());
}

const READS = /^(?:echo|printf|cat|grep|rg|head|tail|wc|ls|diff|cmp|test|\[|sleep|true|:|date|sort|cut|tr|cd|pwd|export|set|wait|kill)$/;
const RUNS = /^(?:node|npm|pnpm|npx|yarn|bun|deno|dotnet|cargo|go|make|python3?|pytest|ruby|php|sed|perl)$/;
/** Whether what runs between the two may change the copy: all but what only reads, and a test or a change that names neither the copy, its folder nor a pattern. */
function touches({ words, cwd, line = '' }, copy, from) {
  const name = nameOf(words[0]);
  const reads = READS.test(name) || (name === 'git' && /^(?:diff|status|log|show)$/.test(words[1]));
  if (words.some((word) => word.includes(path.basename(copy))) || !(reads || RUNS.test(name))) return true;
  const folder = path.dirname(copy);
  // A build fills its own folder anew, and a program may write where it stands.
  if (!reads && (key(cwd) !== key(from) || apart(copy).split('/').some((one) => FOLDERS.has(one)))) return true;
  if ([...line.matchAll(/<<-?[ \t]*(['"]?)(\w+)\1[^\n]*\n([\s\S]*?)\n[ \t]*\2(?=\s|$)/g)].some(([, , , text]) => text.includes(path.basename(copy)))) return true;
  const may = reads ? words.filter((word, i) => />/.test(word) || />$/.test(words[i - 1] ?? '')) : words.slice(1);
  return may.some((word) => /[$`*?]|\{.*,/.test(word) && !/\s/.test(word) || word.split(/[=:,>]/).some((one) => one && !path.relative(path.resolve(cwd, posix(one)), folder).startsWith('..') && !path.isAbsolute(path.relative(path.resolve(cwd, posix(one)), folder))));
}

/** A path without the folder for passing things it lies in, whose own name says nothing. */
const apart = (file) => slashes(file).replace(new RegExp(`^(?:${[os.tmpdir(), path.resolve('/tmp')].map((one) => slashes(one).replace(/[.+*?^${}()|[\]]/g, '\\$&')).join('|')})/`, 'i'), '');

/** The same, without a file that the line puts back from a copy it took just before: that one still has all that stood there. */
const over = (one, before) => writesOver(one).map(through).filter((file) => !backFrom(one, before, file));
function backFrom(one, before, file) {
  const copies = ({ words, cwd }, names) => { const plain = bare(words).slice(1).map(posix); return names.test(nameOf(words[0])) && plain.length === 2 && !plain.some((its) => /^-|[*?[{$]/.test(its)) ? plain.map((its) => path.resolve(cwd, its)) : null; };
  const into = (from, to) => (stat(to)?.isDirectory() ? path.join(to, path.basename(from)) : to);
  const [copy, to] = copies(one, /^(cp|mv)$/) ?? [];
  if (!copy || key(into(copy, to)) !== key(file)) return false;
  const at = before.findLastIndex((its) => { const [from, other] = copies(its, /^cp$/) ?? []; return from && key(from) === key(file) && key(into(from, other)) === key(copy); });
  if (at < 0 || [one, ...before.slice(at)].some((its) => its.or || its.astray)) return false;
  // An older copy of that name would come back if the new one failed, and what is named once more in between may hold something else by then.
  const same = () => { try { return fs.readFileSync(copy).equals(fs.readFileSync(file)); } catch { return false; } };
  return (!fs.existsSync(copy) || same()) && !before.slice(at + 1).some((its) => touches(its, copy, one.cwd));
}

/** What the same line moved to where it deletes now: gone as well, under its old name. What went on from there isn't. */
function movedInto(file, before, last) {
  const within = (from, one) => !/^\.\.|^[a-z]:|^\//i.test(path.relative(from, one));
  let moved = []; // each thing that is there now, and where it may be by then
  before.forEach((one, i) => {
    const { words, cwd, astray } = one;
    const plain = bare(words).slice(1).filter((word) => !/^-/.test(word)).map(posix);
    if (!/^(?:mv|move|move-item|mi)$/i.test(nameOf(words[0])) || plain.length < 2 || astray) return;
    const to = path.resolve(cwd, plain.at(-1));
    // It may not run or fail, and the delete does: then the thing is still where it was. In one chain of `&&` both run or neither.
    const sure = (last.and && before.slice(i + 1).every((its) => its.and)) || (!one.maybe && fs.existsSync(path.dirname(to)));
    for (const from of plain.slice(0, -1).flatMap((name) => { const full = path.resolve(cwd, name); return fs.existsSync(full) ? [full] : [full, ...expand(cwd, name)]; })) {
      const there = moved.filter((its) => its.at.some((place) => within(from, place)));
      for (const its of there) its.at = [...(sure ? [] : its.at), ...its.at.filter((place) => within(from, place)).flatMap((place) => [path.join(to, path.relative(from, place)), path.join(to, path.basename(from), path.relative(from, place))])];
      if (!there.length && fs.existsSync(from)) moved.push({ from, at: [to, path.join(to, path.basename(from))] });
    }
  });
  return moved.filter((its) => its.at.some((place) => within(file, place))).map((its) => its.from);
}

/** Commits that only this branch or stash has, or only those that go with it. */
export const alone = (root, ref, others = []) => {
  const gone = [ref, ...others].map((one) => `--exclude=${one.replace(/^refs\/(heads|remotes)\//, '')}`);
  return Number(ask(root, 'rev-list', '--count', ref, '--not', ...gone, '--branches', ...gone, '--remotes', '--tags', '--glob=refs/aep') ?? 0);
};
/** `the branches a (1b2c3d4), b (5e6f7a8)`: each by its name and where it stands. */
const branches = (root, names, ref) => `the branch${names.length > 1 ? 'es' : ''} ${names.map((name) => `${name} (${ask(root, 'rev-parse', '--short', ref(name))?.trim()})`).join(', ')}`;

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
    // A branch forced over its own name is still there afterwards.
    return rest.map((one) => [one.startsWith('+'), ...one.replace(/^\+/, '').split(':').map((its) => its.replace(/^(refs\/)?heads\//, ''))]).filter(([plus, from, to]) => has('-d', '--delete') || from === '' || ((force || plus) && to && to !== from)).map(([, from, to]) => `refs/remotes/${first}/${to ?? from}`);
  }
  const prunes = sub === 'remote' ? first === 'prune' || (first === 'update' && has('-p', '--prune')) : /^(fetch|pull)$/.test(sub) && has('-p', '--prune');
  if (!prunes) return [];
  // Which ones go is known only then; main stays.
  const on = sub === 'remote' ? first === 'prune' && rest[0] : !has('--all') && first;
  const at = project(cwd);
  return (ask(cwd, 'for-each-ref', '--format=%(refname)', `refs/remotes${on ? `/${on}` : ''}`) ?? '').split('\n').filter((ref) => ref && !isMain(at, ref.split('/').slice(3).join('/')));
}

function byGit({ sub, args, cwd }, did, stashed, fetched, gone) {
  const has = option(args);
  const plain = given(args);
  const at = project(cwd);
  // A whole repository among an agent's own tries: its branches, stashes and history are tries too.
  if (/^(filter-branch|filter-repo|reflog|gc|stash|branch)$/.test(sub) && at && /^(scratch|held)$/.test(place(at.store)) && !kept(at.root).length) return null;
  if (/^filter-(branch|repo)$/.test(sub) || (sub === 'reflog' && (args[0] === 'delete' || args.some((one) => /^--expire(-unreachable)?=(now|all|0)/.test(one)))) || (sub === 'gc' && args.some((one) => /^--prune=(now|all|0)/.test(one)))) return { kind: 'history', what: `\`git ${sub}\` rewrites the history or throws away what could bring it back`, ask: `May I rewrite the history of ${path.basename(cwd)}?` };
  if (!at) return null;
  const tracked = (specs, states) => {
    const lost = stands(cwd, specs.some((one) => UNREAD.test(one)) ? [':/'] : specs, undefined, /\?/.test(states.source)).filter((one) => states.test(one.state) && !ours(did(), at.root, one)).map((one) => path.join(at.root, one.file));
    const how = `\`git ${sub}\` would throw away unsaved changes in`;
    const { rest, work, out } = sorted(lost, how);
    const way = (files) => `set them aside first: git -C "${slashes(at.root)}" stash push -m "kept" -- ${files.length > MANY ? `<all ${files.length} of them>` : quoted(files.map((one) => path.relative(at.root, one)))}`;
    return [...out, ...(work.length ? [{ ...save(work, how), way: `Commit them on their branch first, or ${way(work)}` }] : []), ...(rest.length ? [held(rest, how, way(rest), 'throw away the unsaved changes in')] : [])];
  };
  const specs = (args.includes('--') ? args.slice(args.indexOf('--') + 1) : plain).map((one) => posix(one).replace(/\\/g, '/'));
  const named = () => specs.map((one) => path.resolve(cwd, one));
  if (sub === 'restore') return has('--staged', '-S') && !has('--worktree', '-W') ? null : tracked(specs, has('--staged', '-S') || has('--source', '-s') || args.some((one) => one.startsWith('--source=')) ? /[MTA]/ : /^.[MT]$/);
  if ((sub === 'checkout' || sub === 'switch') && has('--force', '-f', '--discard-changes')) return tracked([':/'], /[MTA]/);
  if (sub === 'checkout') {
    const files = args.includes('--') ? specs : specs.filter((one) => /^:|[*?[$]/.test(one) || fs.existsSync(path.resolve(cwd, one)));
    const from = args.includes('--') ? args.slice(0, args.indexOf('--')).some((one) => !one.startsWith('-')) : files.length < specs.length;
    return has('-b', '-B', '--orphan') ? null : tracked(files, from ? /[MTA]/ : /^.[MT]$/); // from a commit it takes the staged ones too
  }
  if (sub === 'reset') return has('--hard', '--merge') ? tracked([':/'], /[MTA]/) : null;
  if (sub === 'rm') return has('--cached', '-n', '--dry-run') || !has('-f', '--force') ? null : goes(named(), did, 'this would delete');
  if (sub === 'clean') {
    if (has('-n', '--dry-run')) return null;
    const files = (ask(cwd, 'clean', '-n', ...args) ?? '').split('\n').flatMap((one) => (/^Would remove (.+?)\/?$/.exec(one) ? [path.resolve(cwd, /^Would remove (.+?)\/?$/.exec(one)[1])] : []));
    return goes(files, did, '`git clean` would delete');
  }
  // What Git itself refuses hangs on its settings, so the look is the wall's own.
  if (sub === 'worktree' && args[0] === 'remove') return goes(plain.slice(1).map((one) => path.resolve(cwd, posix(one))), did, 'with this work folder would go');
  if (sub === 'stash' && /^(drop|clear)$/.test(args[0])) {
    if (stashed) return tracked([':/'], /[MTA?]/); // what the same line sets aside just before
    const all = (ask(at.root, 'stash', 'list', '--format=%gd %ct %h') ?? '').split('\n').filter(Boolean).map((its) => its.split(' '));
    const one = args[0] === 'clear' ? all : all.filter(([name]) => name.includes(`{${/\d+/.exec(args[1] ?? '0')?.[0]}}`));
    // This chat's own is one that came to be while its own `git stash` ran.
    const lost = one.filter(([name, time]) => alone(at.root, name) && !during(did(), time * 1000, (its) => /\bstash\b(?!\s+(list|show|drop|clear|pop|apply))/.test(its.line), time * 1000 + 999)).map(([name, , at]) => ({ name, at }));
    return lost.length ? { kind: 'erase', what: `this would throw away ${lost.map((its) => its.name).join(', ')}, work somebody set aside`, ask: `May I throw away ${lost.map((its) => `${its.name} (${its.at})`).join(', ')}?`, way: `keep it under a name first: ${lost.map((its, i) => `git update-ref refs/aep/kept-${Date.now() + i} "${its.name}"`).join('; ')}` } : null;
  }
  if (sub === 'branch' && (has('-D') || (has('--delete', '-d') && has('--force', '-f')))) {
    const ref = (name) => `refs/heads/${name}`;
    const lost = plain.filter((name) => alone(at.root, ref(name), gone) && !taken(at, ref(name)));
    const its = branches(at.root, lost, ref);
    return lost.length ? { kind: 'erase', what: `commits that only ${its} ${lost.length > 1 ? 'have' : 'has'} would be lost`, ask: `May I delete ${its} with ${lost.length > 1 ? 'their' : 'its'} commits?`, way: `keep them under a name first: ${lost.map((name) => `git update-ref refs/aep/${name} ${ref(name)}`).join('; ')}` } : null;
  }
  if (sub === 'push') {
    const refs = plain.slice(1);
    const force = has('--force', '-f', '--mirror') || args.some((one) => /^--force-w/.test(one)) || refs.some((one) => one.startsWith('+'));
    const drops = has('--delete', '-d') || refs.some((one) => one.startsWith(':'));
    if ((!force && !drops) || has('--dry-run', '-n')) return null;
    // A plain push goes where Git's settings send this branch.
    const usual = refs.length ? null : /^refs\/remotes\/([^/]+)\/(.+)/.exec(ask(at.root, 'rev-parse', '--symbolic-full-name', '@{push}') ?? '');
    const on = plain[0] ?? usual?.[1] ?? 'origin';
    const named = (one) => { const its = one.replace(/^\+/, '').replace(/^(refs\/)?heads\//, ''); return /^(HEAD|@)$/.test(its) ? at.branch ?? its : its; };
    const to = refs.length ? refs.map((one) => named(one.split(':').at(-1))) : [has('--mirror', '--all') ? 'main' : usual?.[2].trim() ?? at.branch];
    const out = [];
    for (const main of new Set(to.filter((one) => isMain(at, one)))) out.push({ kind: 'history', what: `this would rewrite or remove the history of ${main} on the server`, ask: `May I ${drops ? 'delete' : 'force-push over'} ${main} of ${path.basename(at.root)}${drops ? ` on the server ${plain[0] ?? 'origin'}` : ` with ${(ask(at.root, 'rev-parse', '--short', '--verify', '-q', `${(refs.at(-1) ?? 'HEAD').replace(/^\+/, '').split(':')[0] || 'HEAD'}^{commit}`) ?? 'what is here').trim()} on ${plain[0] ?? 'origin'}`}?` });
    if (force && !drops) for (const [i, one] of to.entries()) {
      if (isMain(at, one)) continue;
      // What this branch once held here was seen, as after a rebase. The rest came from somebody else, and a push over it is its end.
      if (ask(at.root, 'rev-parse', '--verify', '-q', `refs/remotes/${on}/${one}`) === null) continue;
      if (fetched) { out.push({ kind: 'erase', what: `the line fetches first, so what ${one} on the server has then can't be seen yet`, ask: `May I force-push over ${one} of ${on}, whatever is there by then?`, way: 'run all before the push first, then the push in a command of its own' }); continue; }
      const from = named((refs[i] ?? at.branch ?? 'HEAD').split(':')[0]);
      const seen = [...new Set((ask(at.root, 'reflog', 'show', '--format=%H', `refs/heads/${from}`) ?? '').split('\n').filter(Boolean))].slice(0, 500);
      const its = (ask(at.root, 'rev-list', '--abbrev-commit', '--ignore-missing', `refs/remotes/${on}/${one}`, '--not', '--branches', '--tags', ...seen) ?? '').split('\n').filter(Boolean);
      if (its.length) out.push({ kind: 'erase', what: `${its.length} commit${its.length > 1 ? 's' : ''} that only ${one} on the server has would be lost`, ask: `May I force-push over ${one} of ${on} and lose ${its.slice(0, 3).join(', ')}${its.length > 3 ? ` and ${its.length - 3} more` : ''}?`, way: `take them in first: git rebase ${on}/${one}, then push again` });
    }
    const ref = (name) => `refs/remotes/${on}/${name}`;
    const lost = drops ? [...new Set(to)].filter((one) => !isMain(at, one) && alone(at.root, ref(one), gone) && !taken(at, ref(one))) : [];
    const its = branches(at.root, lost, ref);
    if (lost.length) out.push({ kind: 'erase', what: `commits that only ${its} on the server ${lost.length > 1 ? 'have' : 'has'} would be lost`, ask: `May I delete ${its} of ${on} on the server?`, way: `fetch them into a branch here first: ${lost.map((one) => `git branch "kept-${one}" "${on}/${one}"`).join('; ')}` });
    return out;
  }
  return null;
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

/** What a move would bring into a place that agents clear, though nothing else has it. */
function comesIn(one, powershell, did) {
  const into = movesIn(one, powershell);
  if (into?.unread) return { kind: 'save', what: 'this moves something into a place that agents clear, and what it is can\'t be read here', ask: '', way: `Write out what it moves. It is the person's and has to move: to ~/.aep/held/${THEIRS}<date>/` };
  // What would be asked about where it lies doesn't come in under a name that lets it go.
  // What Git ignores in a work folder that stands was built there: back is its way home, and there it is looked at again.
  const inside = into && stat(into.into)?.isDirectory();
  const tree = into && place(into.into) === 'worktrees' && project(inside ? into.into : path.dirname(into.into));
  const back = (file) => tree?.worktree && ask(tree.root, 'patterns', 'check-ignore', '-q', `${inside ? path.join(into.into, path.basename(file)) : into.into}${stat(file)?.isDirectory() ? '/' : ''}`) !== null;
  const from = into ? [...into.from.filter((file) => place(file) && !back(file)).flatMap(kept).filter((file) => !isOld(file)), ...goesFrom(into.from.filter((file) => !place(file)), did, '').flatMap((its) => its.files)] : [];
  if (from.length) return { kind: 'save', what: `this would move ${list(from)} into a place that agents clear, and nothing else has ${from.length > 1 ? 'them' : 'it'}`, ask: '', way: `Copy it in and leave the original where it is. It has to move: ${aside(from).replace('keep it instead: ', '')}` };
  // Unsaved work leaves its work folder only under a name that says so.
  const work = into && place(into.into) !== 'worktrees' && !isWork(into.into) ? goesFrom(into.from.filter((file) => place(file) === 'worktrees'), did, '').flatMap((its) => its.files) : [];
  if (work.length) return save(work, 'this would move');
  return null;
}

/** What a link leads to, for what is taken or written through it. */
const through = (file) => (fs.lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink() ? real(file) : file);

/** @returns {null | object | object[]} what waits: `{ kind, what, ask, way? }` */
export function lost(one, call, { record, powershell, skip, stashed, fetched, gone = [], before = [] }) {
  let known;
  const did = () => { if (!known) { known = doneIn(record); known.ran = known.ran.filter((its) => its.id !== skip); } return known; };
  // `git mv` and `git worktree move` take what isn't committed along.
  const moved = call?.sub === 'mv' ? call.args : call?.sub === 'worktree' && call.args[0] === 'move' ? call.args.slice(1) : null;
  if (call) return [moved ? comesIn({ words: ['mv', ...moved], cwd: call.cwd }, false, did) ?? [] : [], byGit(call, did, stashed, fetched, gone) ?? [], goes(over(one, before), did, 'this would write over')].flat();
  const line = one.words.join(' ');
  const letter = /^(?:subst|net use) (?!.*\/d(?:elete)? )(?:.* )?(?:([a-z]:)|\*)(?= )/i.exec(`${[nameOf(one.words[0]), ...one.words.slice(1)].join(' ')} `) ?? (/^(new-psdrive|ndr) .* -pe/i.test(line) ? [] : null);
  if (letter) return { kind: 'drive', what: 'this gives a folder a drive letter, which stays behind and piles up', ask: `May I map the drive letter ${letter[1] ?? 'that it names'}?`, way: 'use the folder by its own path. Paths too long for Git: git -c core.longpaths=true' };
  if (/^(psql|mysql|mariadb|sqlite3|sqlcmd|mongosh|redis-cli|docker|npx|prisma|supabase|dropdb)$/.test(nameOf(one.words[0])) && (DATA.test(line) || /^dropdb |\bflush(all|db)\b|\bdropDatabase\(|migrate reset\b|\bdb push\b.*--(force-reset|accept-data-loss)|\bdb reset\b|\bvolume (rm|prune)\b|\bcompose\b.* down\b.* (-v|--volumes)\b|\bprune\b.*--volumes/i.test(line)) && !played(one)) return { kind: 'erase', what: 'this would delete saved data', ask: `May I delete the saved data${dataOf(one).length ? ` in ${list(dataOf(one))}` : ''}?`, way: 'save a copy first and name it to them. Data of your own for a try: name it aep-… from the start, then nobody is asked' };
  const entering = comesIn(one, powershell, did);
  if (entering) return entering;
  const names = deletes(one, { powershell }) ?? [];
  const blind = names.filter((file) => UNREAD.test(file) || (one.fed && file.includes('{}')) || (one.astray && !path.isAbsolute(file))).join(', ');
  // No question: nobody can say yes to a place that can't be read.
  const FULL = 'Write the path out in full, and it is looked at like any other';
  if (blind) return { kind: 'save', what: `this would delete ${blind}, and which place that is can't be read here`, ask: '', way: FULL };
  const [none] = powershell && deletes(one, { powershell }) ? [!names.length || names.some((file) => file.startsWith('@'))] : [];
  const empties = /^(:|true|truncate|clear-content|clc)$/i.test(nameOf(one.words[0])) && one.words.find((word, i) => i && UNREAD.test(word));
  if (empties || (none && !one.fed)) return { kind: 'save', what: `this would ${empties ? `empty ${empties}` : 'delete what stands in brackets'}, and which place that is can't be read here`, ask: '', way: FULL };
  // `… | xargs rm`: what comes in is known only when it runs.
  if (one.fed && !names.length && deletes(one, { powershell })) return { kind: 'save', what: 'this would delete whatever the command before it names', ask: '', way: 'List the names first, and delete those by name' };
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
    if (unread) return { kind: 'save', what: `this would delete in ${unread}, and which place that is can't be read here`, ask: '', way: FULL };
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
  if (tool === 'shred') files.push(...plain.map(through));
  // Making one folder like another takes away what only the second has.
  if ((tool === 'rsync' && one.words.some((word) => /^--del/.test(word)) && !/^[^/\\]{2,}:/.test(one.words.at(-1))) || (tool === 'robocopy' && one.words.some((word) => /^\/(mir|purge)$/i.test(word)))) files.push(through(tool === 'rsync' ? plain.at(-1) : plain[1]));
  return [...goes([...new Set([...files, ...files.flatMap((file) => movedInto(file, before, one))])], did, 'this would delete'), ...goes(over(one, before), did, 'this would write over')];
}
