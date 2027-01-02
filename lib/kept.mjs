// What exists nowhere else is kept before it goes, so that nobody has to be asked. Files come into `~/.aep/held/kept-…`, on the same drive
// without taking room a second time; commits get a name under `refs/aep/kept/`. Each goes by itself after thirty days, and all of it
// together stays under two gigabytes.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ask, project } from './git.mjs';
import { home, KEPT } from './places.mjs';

const DAYS = 30;
const MOST = { bytes: Number(process.env.AEP_TEST_ROOT && process.env.AEP_TEST_MOST) || 2e9, files: 20_000 }; // a hook has half a minute
const slashes = (file) => file.replace(/\\/g, '/');
const stamp = () => `${new Date().toISOString().slice(0, 19).replace(/\D/g, '')}-${randomBytes(2).toString('hex')}`;

const store = () => path.join(home(), 'held');
/** When a place was made, by its name; none that somebody else named so. */
const made = (name) => { const its = /^(?:kept-)?(\d{4})(\d\d)(\d\d)\d{6}-/.exec(name); return its && Date.parse(`${its[1]}-${its[2]}-${its[3]}`); };
const older = (name, days) => made(name) && Date.now() - made(name) > days * 86_400_000;
const sum = (list) => list.reduce((size, one) => size + one.size, 0);

/** The files in these: each with its size and when it came to be. */
function all(files, leave = () => false) {
  const found = [];
  const walk = (file, top) => {
    const its = fs.lstatSync(file, { throwIfNoEntry: false });
    if (!its || (file !== top && leave(file)) || found.length > MOST.files) return;
    if (its.isDirectory()) { for (const name of fs.readdirSync(file)) walk(path.join(file, name), top); } else if (its.size || its.isSymbolicLink()) found.push({ file, size: its.size, at: its.birthtimeMs });
  };
  files.forEach((one) => walk(one, one));
  return found;
}

/** Makes room: the oldest of what has been kept for a week goes first. Gives back whether there is enough then. */
function room(size) {
  const names = fs.existsSync(store()) ? fs.readdirSync(store()).filter((one) => one.startsWith(KEPT)).sort() : [];
  const its = names.map((name) => ({ name, size: sum(all([path.join(store(), name)])) }));
  let now = sum(its);
  for (const one of its) if (now + size > MOST.bytes && older(one.name, 7)) { fs.rmSync(path.join(store(), one.name), { recursive: true, force: true }); now -= one.size; }
  return now + size <= MOST.bytes;
}

/**
 * Keeps what is about to go. What came to be since `began` is this chat's own: no word is lost about it, and a large one isn't kept.
 * `leave` names what a build makes again. Gives back `{ said }`, one sentence or '', or `{ large }` where it can't be kept.
 */
export function keep(gone, { began = Infinity, leave } = {}) {
  const from = new Map(gone.flatMap(({ files, stays }) => files.map((file) => [file, stays])));
  const its = [...from].flatMap(([file, stays]) => all([file], leave).map((one) => ({ ...one, stays })));
  const old = its.filter((one) => one.at < began);
  const these = sum(its) < 20e6 && its.length < 500 ? its : old;
  if (!these.length) return { said: '' };
  if (these.length > MOST.files || !room(sum(these))) return { large: true };
  // Below the folder that all of them share, so that one copy back puts each where it was.
  const top = these.map((one) => path.dirname(one.file)).reduce((a, b) => { let up = a; while (up !== path.dirname(up) && !`${b}${path.sep}`.startsWith(`${up}${path.sep}`)) up = path.dirname(up); return up; });
  const to = path.join(store(), `${KEPT}${stamp()}`);
  const roots = new Set(these.map((one) => path.parse(one.file).root));
  for (const { file, stays } of these) {
    const into = path.join(to, roots.size > 1 ? file.replace(/:/g, '') : path.relative(top, file));
    fs.mkdirSync(path.dirname(into), { recursive: true });
    // A second name for the same file takes no room. What is written over in its place needs a copy.
    try { if (stays || fs.lstatSync(file).isSymbolicLink()) throw new Error('a copy'); fs.linkSync(file, into); } catch { fs.cpSync(file, into, { preserveTimestamps: true, verbatimSymlinks: true }); }
  }
  const shown = old.slice(0, 3).map((one) => slashes(path.relative(top, one.file)));
  return { said: old.length ? `${shown.join(', ')}${old.length > 3 ? ` and ${old.length - 3} more` : ''} from ${slashes(top)} can be had back from ${slashes(to)}` : '' };
}

/** Gives commits that are about to lose their last name another one: `[{ root, name, ref }]`. */
export function name(refs) {
  const at = stamp();
  return refs.map(({ root, name: its, ref }) => {
    const to = `refs/aep/kept/${at}/${its.replace(/[^\w./-]+/g, '-').replace(/-$/, '')}`;
    execFileSync('git', ['-C', root, 'update-ref', to, `${ref}^{commit}`], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
    return `${its} is kept as ${to}`;
  }).join(', ');
}

/** A whole history in one file, also what only Git's own diary still knows. Null where it is too large. */
export function history(root) {
  const size = Number(/size-pack: (\d+)/.exec(ask(root, 'count-objects', '-v') ?? '')?.[1] ?? 0);
  if (size > 300_000) return null;
  const to = path.join(store(), `${KEPT}${stamp()}`, `${path.basename(root)}.bundle`);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  return ask(root, 'bundle', 'create', '-q', to, '--all', '--reflog') === null ? null : `the history as it was is in ${slashes(to)} (git fetch from it)`;
}

/** Takes away what has been kept for thirty days: on this computer, and the names in one project. */
export function clear(root) {
  for (const one of fs.existsSync(store()) ? fs.readdirSync(store()) : []) if (one.startsWith(KEPT) && older(one, DAYS)) fs.rmSync(path.join(store(), one), { recursive: true, force: true });
  const at = project(root);
  if (!at) return;
  for (const ref of (ask(root, 'for-each-ref', '--format=%(refname)', 'refs/aep/kept') ?? '').split('\n')) if (older(ref.split('/')[3] ?? '', DAYS)) execFileSync('git', ['-C', root, 'update-ref', '-d', ref], { windowsHide: true, stdio: 'ignore' });
}
