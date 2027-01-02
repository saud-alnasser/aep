// The places where an agent keeps its own passing things: `scratch`, `worktrees`
// and `held`. What lies there is its to clear. An original of somebody's comes in as a
// copy, or under a name that every later chat knows.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bare, expand, nameOf, posix } from './commands.mjs';
import { key } from './record.mjs';

export const home = () => process.env.AEP_HOME ?? path.join(os.homedir(), '.aep');
const within = (folder, file) => key(file) === key(folder) || key(file).startsWith(`${key(folder)}/`);
/** How a folder in `held` begins that holds originals from elsewhere. */
export const THEIRS = 'theirs-';

export const real = (file) => { try { return fs.realpathSync.native(file); } catch { return file; } };
/** The `held` that a file lies in: the one of this computer, or the project's own; '' where it lies in none. */
export const heldOf = (file) => [home(), real(home())].map((one) => path.join(one, 'held')).find((one) => within(one, file)) ?? /^.*?[\\/]\.aep[\\/]held(?=[\\/]|$)/i.exec(path.resolve(file))?.[0] ?? '';
const named = (file) => {
  const homes = [home(), real(home())];
  if (heldOf(file)) return 'held';
  if (/\/\.aep\/scratch(\/|$)/.test(key(file)) || homes.some((one) => within(path.join(one, 'scratch'), file))) return 'scratch';
  return /\/\.aep\/worktrees(\/|$)/.test(key(file)) ? 'worktrees' : null;
};
/** Which of them a file lies in, or null. What lies behind a link that leads out of one is not in it. */
export function place(file) {
  let up = path.dirname(file);
  while (!fs.existsSync(up) && path.dirname(up) !== up) up = path.dirname(up);
  return named(up) && !named(real(up)) ? null : named(file);
}

/** A name whose value only the shell knows, or what another command hands over. */
const UNREAD = /\$([\w{(/\\]|$)|`|%\w+%|\{\}/;
/**
 * What a plain command moves into one of the places: `{ from, unread }`, or null where it moves nothing
 * there. `unread` where a name in it, or what is handed to it, can't be read.
 */
export function movesIn(one, powershell) {
  let words = bare(one.words);
  let from = [];
  let fed = Boolean(one.fed ?? one.from);
  const run = nameOf(words[0]) === 'find' ? words.findIndex((word) => /^-(exec|ok)(dir)?$/.test(word)) : -1;
  if (run > 0) {
    from = words.slice(1, words.findIndex((word, i) => i && /^[-(!]/.test(word)));
    words = words.slice(run + 1).filter((word) => !/^([;+]|\\;)$/.test(word));
    fed = false;
    if (!from.length) from = ['.'];
  }
  const name = nameOf(words[0]);
  // A move that can't be read, in a line that has a path with `held`.
  const unclear = () => (/[\\/'"]held(?![\w.-])|\bheld(?=[\\/'")]|\s*$)/i.test(one.line ?? '') ? { into: path.join(home(), 'held', 'x'), from: [], unread: true } : null);
  if (words.some((word) => /(::Move|(^|\.)MoveTo)$/i.test(word)) || (name === 'zip' && words.some((word) => /^-[a-z]*m/.test(word))) || (/^7za?$/.test(name) && words.includes('-sdel')) || (run > 0 && /^(ba|z|da)?sh$/.test(name) && /\bmv\b/.test(words.join(' ')))) return unclear();
  const whole = name === 'robocopy' ? words.some((word) => /^\/{1,2}move?$/i.test(word)) : name === 'rsync' && words.some((word) => /^--remove-(source|sent)-files$/.test(word));
  const renames = /^(ren|rni|rename-item)$/.test(name);
  if (name === 'tar' && words.includes('--remove-files')) { // it packs them, and deletes them where they were
    const at = words.findIndex((word) => /^(-?[a-z]*f|--file)$/i.test(word));
    const own = words.find((word) => /^--file=/.test(word))?.slice(7);
    const to = own ?? (at > 0 ? words[at + 1] : '-');
    if (!to || to === '-') return unclear();
    return movesIn({ ...one, words: ['mv', ...words.filter((word, i) => i && i !== at + 1 && !/^-/.test(word) && i !== at), to] }, powershell);
  }
  if (!whole && !renames && !/^(mv|move|mi|move-item)$/.test(name)) return null;
  if (one.unsure && unclear()) return unclear();
  let to;
  const named = [];
  for (let i = 1; i < words.length; i += 1) {
    const target = /^(?:-t|--target-directory=?|-dest(?:ination)?:?|-newname:?)(.*)$/i.exec(words[i]);
    if (target) { to = target[1] || words[i += 1]; continue; }
    const source = /^-(?:literal)?path:(.+)$/i.exec(words[i]);
    if (source) { named.push(source[1]); continue; }
    if (/^-(S|--suffix|erroraction|ea|filter|include|exclude)$/i.test(words[i])) { i += 1; continue; }
    if (/^-/.test(words[i]) || (/^(move|robocopy)$/.test(name) && /^\/{1,2}-?[a-z]+(:\S*)?$/i.test(words[i]) && !fs.existsSync(words[i]))) continue;
    named.push(...(powershell ? words[i].split(',') : [words[i]]));
  }
  to ??= name === 'robocopy' ? named.splice(1).at(0) : named.pop();
  if (!to || !(renames || named.length || from.length || fed)) return unclear();
  const given = (one.fed ?? one.from ?? []).slice(1).filter((word) => !/^-/.test(word)).map((word) => path.resolve(one.cwd, posix(word)));
  if (renames && !named.length) named.push(...given); // `Get-Item x | Rename-Item -NewName y`
  if (renames && named[0]) { const its = path.resolve(one.cwd, posix(named[0])); to = path.join(place(path.dirname(its)) ? path.dirname(its) : place(its) ? its : path.dirname(its), to); }
  // Of a target such as `$X/.aep/held/$(date)-x` the words that stand there say enough.
  const text = posix(to).replace(/\\/g, '/');
  const sign = UNREAD.test(text) && /(?:^|\/)(?:\.aep\/(?:scratch|worktrees|held)|held)(?:\/(.*))?$/.exec(text);
  if (!sign && UNREAD.test(text)) return unclear();
  let into = sign ? path.join(home(), 'held', sign[1] || 'x') : path.resolve(one.cwd, text);
  if (/[*?]/.test(text)) into = expand(one.cwd, text)[0] ?? into;
  if (!place(into) && place(real(into))) into = real(into); // by a link
  const all = [...from, ...named.filter((word) => !(run > 0 && word === '{}'))].map(posix);
  const read = all.filter((word) => !UNREAD.test(word)).flatMap((word) => expand(one.cwd, word, { hidden: powershell }));
  // `mv held .aep/`, or a folder that becomes an `.aep` and has one of them in it: what counts is where each of them ends up.
  const lands = (file) => {
    const at = fs.existsSync(into) && fs.statSync(into).isDirectory() ? path.join(into, path.basename(file)) : into;
    return ['', 'scratch', 'worktrees', 'held'].some((name) => fs.existsSync(path.join(file, name)) && place(path.join(at, name)) && !place(path.join(file, name)));
  };
  // `mv private x && mv x .aep/held`: what an earlier move of the line brings isn't there to be looked at yet.
  if (read.some((file) => !fs.existsSync(file) && !place(file) && (place(into) ?? place(path.join(into, path.basename(file)))) === 'held') && (one.line ?? '').match(/\b(mv|move|move-item|mi|ren|rni|rename-item)\s/gi)?.length > 1) return { into, from: [], unread: true };
  if (isTheirs(into) || !(place(into) || read.some(lands))) return null;
  // What stays in the place where it is, or where the command stands, comes in from nowhere.
  const here = place(into);
  const inner = here === 'held' ? given.length > 0 && given.every((file) => /^(held|scratch)$/.test(place(file))) : place(path.join(one.cwd, 'x')) === here || (given.length > 0 && given.every((file) => place(file) === here));
  return { into, from: read, unread: !inner && (all.some((word) => UNREAD.test(word)) || (fed && !named.length)) };
}

/** Whether it lies among what was set aside from elsewhere. */
const first = (file) => (heldOf(file) ? path.relative(heldOf(file), path.resolve(file)).split(path.sep)[0] : '');
export const isTheirs = (file) => first(file).startsWith(THEIRS);
/** AEP up to 6.2.0 had an agent's things and the person's set aside under a bare number: whose they are has to be looked at. */
export const isOld = (file) => /^\d{14}$/.test(first(file));
/** Work of a work folder that was set aside and is saved nowhere: its name says so to a later chat. */
export const WORK = 'work-';
export const isWork = (file) => first(file).startsWith(WORK);
/** What is not an agent's to clear of a place that goes: itself, or what of that kind it holds. */
export function kept(file) {
  if (isTheirs(file) || isOld(file)) return [file];
  if (key(file) !== key(heldOf(file) || path.join(home(), 'held'))) return [];
  try { return fs.readdirSync(file).map((name) => path.join(file, name)).filter((one) => isTheirs(one) || isOld(one)); } catch { return []; }
}
