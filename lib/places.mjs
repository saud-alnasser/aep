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

/** The same kind of folder inside a project, where its name says that it holds an agent's work. */
const OWN = /\/\.aep\/held\/work-[^/]+(\/|$)/;

const real = (file) => { try { return fs.realpathSync.native(file); } catch { return file; } };
const named = (file) => {
  const homes = [home(), real(home())];
  if (homes.some((one) => within(path.join(one, 'held'), file))) return 'held';
  if (/\/\.aep\/scratch(\/|$)/.test(key(file)) || homes.some((one) => within(path.join(one, 'scratch'), file))) return 'scratch';
  if (/\/\.aep\/worktrees(\/|$)/.test(key(file))) return 'worktrees';
  // Work that an agent set aside inside the project: only the name says so. What else lies there may be anybody's.
  return OWN.test(key(file)) ? 'held' : null;
};
/** Which of them a file lies in, or null. What lies behind a link that leads out of one is not in it. */
export function place(file) {
  let up = path.dirname(file);
  while (!fs.existsSync(up) && path.dirname(up) !== up) up = path.dirname(up);
  return named(up) && !named(real(up)) ? null : named(file);
}

/** A name whose value only the shell knows, or what another command hands over. */
const UNREAD = /\$([\w{(]|$)|`|%\w+%|\{\}/;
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
  const whole = name === 'robocopy' ? words.some((word) => /^\/mov(e)?$/i.test(word)) : name === 'rsync' && words.includes('--remove-source-files');
  const renames = /^(ren|rni|rename-item)$/.test(name);
  if (!whole && !renames && !/^(mv|move|mi|move-item)$/.test(name)) return null;
  let to;
  const named = [];
  for (let i = 1; i < words.length; i += 1) {
    const target = /^(?:-t|--target-directory=?|-dest(?:ination)?:?|-newname:?)(.*)$/i.exec(words[i]);
    if (target) { to = target[1] || words[i += 1]; continue; }
    if (/^-(S|--suffix|erroraction|ea|filter|include|exclude)$/i.test(words[i])) { i += 1; continue; }
    if (/^-/.test(words[i]) || (/^(move|robocopy)$/.test(name) && /^\/{1,2}-?[a-z]+(:\S*)?$/i.test(words[i]) && !fs.existsSync(words[i]))) continue;
    named.push(...(powershell ? words[i].split(',') : [words[i]]));
  }
  to ??= name === 'robocopy' ? named.splice(1).at(0) : named.pop();
  if (!to) return null;
  const given = (one.fed ?? one.from ?? []).slice(1).filter((word) => !/^-/.test(word)).map((word) => path.resolve(one.cwd, posix(word)));
  if (renames && !named.length) named.push(...given); // `Get-Item x | Rename-Item -NewName y`
  if (renames && named[0]) { const its = path.resolve(one.cwd, posix(named[0])); to = path.join(place(path.dirname(its)) ? path.dirname(its) : place(its) ? its : path.dirname(its), to); }
  // Of a target such as `$X/.aep/held/$(date)-x` the words that stand there say enough.
  const text = posix(to).replace(/\\/g, '/');
  const sign = UNREAD.test(text) && /(?:^|\/)(?:\.aep\/(?:scratch|worktrees|held)|held)(?:\/(.*))?$/.exec(text);
  const into = sign ? path.join(home(), 'held', sign[1] || 'x') : path.resolve(one.cwd, text);
  if ((!sign && UNREAD.test(text)) || !place(into) || isTheirs(into)) return null;
  const all = [...from, ...named.filter((word) => !(run > 0 && word === '{}'))].map(posix);
  // What stays in the place where it is, or where the command stands, comes in from nowhere.
  const here = place(into);
  const inner = place(path.join(one.cwd, 'x')) === here || (given.length > 0 && given.every((file) => place(file) === here));
  return { into, from: all.filter((word) => !UNREAD.test(word)).flatMap((word) => expand(one.cwd, word, { hidden: powershell })), unread: !inner && (all.some((word) => UNREAD.test(word)) || (fed && !named.length)) };
}

/** Whether it lies among what was set aside from elsewhere. */
const first = (file) => (within(path.join(home(), 'held'), file) ? path.relative(path.join(home(), 'held'), file).split(path.sep)[0] : '');
export const isTheirs = (file) => first(file).startsWith(THEIRS);
/** AEP up to 6.2.0 had an agent's things and the person's set aside under a bare number: whose they are has to be looked at. */
export const isOld = (file) => /^\d{14}$/.test(first(file));
/** Work of a work folder that was set aside and is saved nowhere: its name says so to a later chat. */
export const WORK = 'work-';
export const isWork = (file) => first(file).startsWith(WORK) || OWN.test(key(file));
/** What is not an agent's to clear of a place that goes: itself, or what of that kind it holds. */
export function kept(file) {
  if (isTheirs(file) || isOld(file)) return [file];
  if (key(file) !== key(path.join(home(), 'held'))) return [];
  try { return fs.readdirSync(file).map((name) => path.join(file, name)).filter((one) => isTheirs(one) || isOld(one)); } catch { return []; }
}
