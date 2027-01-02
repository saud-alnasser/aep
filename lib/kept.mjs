// What exists nowhere else is kept before it goes, so that nobody has to be asked. Files come into `~/.aep/held/kept-…`, on the same drive
// without taking room a second time; commits get a name under `refs/aep/kept/`. Each goes by itself after thirty days, and all of it
// together stays under two gigabytes: where room runs out the oldest goes sooner, never in its first week.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ask, project } from './git.mjs';
import { home, KEPT } from './places.mjs';
import { key } from './record.mjs';

const DAYS = 30;
const MOST = { bytes: Number(process.env.AEP_TEST_ROOT && process.env.AEP_TEST_MOST) || 2e9, files: 20_000 }; // a hook has half a minute
const COPIED = { bytes: Math.min(MOST.bytes, 5e8), files: 2_000 }; // what has to be written a second time, in that half minute
const slashes = (file) => file.replace(/\\/g, '/');
const stamp = () => `${new Date().toISOString().slice(0, 19).replace(/\D/g, '')}-${randomBytes(2).toString('hex')}`;

const store = () => path.join(home(), 'held');
/** When a place was made, by its name; none that somebody else named so. */
const made = (name) => { const its = /^(?:kept-)?(\d{4})(\d\d)(\d\d)\d{6}-/.exec(name); return its && Date.parse(`${its[1]}-${its[2]}-${its[3]}`); };
const older = (name, days) => made(name) && Date.now() - made(name) > days * 86_400_000;
const sum = (list) => list.reduce((size, one) => size + one.size, 0);

/** What an agent moved there itself, since it was too large to keep: it took no new room, so it leaves the rest of it free. */
const MOVED = /-0$/;

/** The files in these, each with its size, up to one more than can be kept. */
function all(files, leave = () => false) {
  const found = [];
  const walk = (file, top) => {
    const its = fs.lstatSync(file, { throwIfNoEntry: false });
    if (!its || (file !== top && leave(file)) || found.length > MOST.files) return;
    if (its.isDirectory()) { for (const name of fs.readdirSync(file)) walk(path.join(file, name), top); } else if (its.size || its.isSymbolicLink()) found.push({ file, size: its.size, dev: its.dev, time: its.mtime, link: its.isSymbolicLink() });
  };
  files.forEach((one) => walk(one, one));
  return found;
}

/** Makes room: the oldest of what has been kept for a week goes first. Gives back whether there is enough then. */
function room(size) {
  const names = fs.existsSync(store()) ? fs.readdirSync(store()).filter((one) => one.startsWith(KEPT) && !MOVED.test(one)).sort() : [];
  const its = names.map((name) => ({ name, size: sum(all([path.join(store(), name)])) }));
  let now = sum(its);
  for (const one of its) if (now + size > MOST.bytes && older(one.name, 7)) { fs.rmSync(path.join(store(), one.name), { recursive: true, force: true }); now -= one.size; }
  return now + size <= MOST.bytes;
}

/**
 * Keeps what is about to go, whoever made it. `leave` names what a build makes again. Gives back `{ said }`, one sentence or '', or
 * `{ large }` where it can't be kept.
 */
export function keep(gone, leave) {
  // A file may be named twice in a line, by itself and with its folder: written over once, it needs a copy.
  const found = new Map();
  for (const { files, stays } of gone) for (const one of all(files, leave)) { const at = key(one.file); found.set(at, { ...one, stays: stays || found.get(at)?.stays }); }
  const these = [...found.values()];
  if (!these.length) return { said: '' };
  if (these.length > MOST.files || !room(sum(these))) return { large: true };
  fs.mkdirSync(store(), { recursive: true });
  const here = fs.statSync(store()).dev;
  // A second name for the same file takes no room. What is written over in its place, or lives on under another name, needs a copy.
  const copied = (one) => one.stays || one.link || one.dev !== here;
  const twice = these.filter(copied);
  if (sum(twice) > COPIED.bytes || twice.length > COPIED.files) return { large: true };
  // Below the folder that all of them share, so that one copy back puts each where it was.
  const top = these.map((one) => path.dirname(one.file)).reduce((a, b) => { let up = a; while (up !== path.dirname(up) && !`${b}${path.sep}`.startsWith(`${up}${path.sep}`)) up = path.dirname(up); return up; });
  const to = path.join(store(), `${KEPT}${stamp()}`);
  const roots = new Set(these.map((one) => path.parse(one.file).root));
  const save = (one) => {
    const into = path.join(to, roots.size > 1 ? one.file.replace(/:/g, '') : path.relative(top, one.file));
    fs.mkdirSync(path.dirname(into), { recursive: true });
    if (one.link) { fs.writeFileSync(`${into}.link`, fs.readlinkSync(one.file)); return; } // where it led is all there is of it
    if (!copied(one)) try { fs.linkSync(one.file, into); return; } catch { /* not every disk can */ }
    fs.copyFileSync(one.file, into);
    fs.utimesSync(into, one.time, one.time);
  };
  // One that another program holds can't be read: half a copy is none.
  try { these.forEach(save); } catch { fs.rmSync(to, { recursive: true, force: true }); return { large: true }; }
  const shown = these.slice(0, 3).map((one) => slashes(path.relative(top, one.file)));
  return { said: `${shown.join(', ')}${these.length > 3 ? ` and ${these.length - 3} more` : ''} from ${slashes(top)} can be had back from ${slashes(to)}` };
}

/** Where an agent moves by itself what is too large to keep. */
export const aside = () => `${slashes(store())}/${KEPT}${new Date().toISOString().slice(0, 19).replace(/\D/g, '')}-0`;

/** Gives commits that are about to lose their last name another one: `[{ root, name, ref }]`. */
export function name(refs) {
  const at = stamp();
  const once = [...new Map(refs.map((one) => [`${one.root} ${one.ref}`, one])).values()];
  return once.map(({ root, name: its, ref }, i) => {
    // Each below a stamp of its own: two names may come out alike.
    const to = `refs/aep/kept/${at}${i ? `-${i}` : ''}/${its.replace(/[^\p{L}\p{M}\p{N}_./-]+/gu, '-').split('/').map((bit) => bit.replace(/^[-.]+|[-.]+$/g, '')).filter(Boolean).join('/') || 'it'}`;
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
