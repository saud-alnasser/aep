// The places where an agent keeps its own passing things: `scratch`, `worktrees`
// and `held`. What lies there is its to clear. What was moved in from elsewhere is not.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { commands, gitCall, nameOf, posix } from './commands.mjs';
import { key } from './record.mjs';

export const home = () => process.env.AEP_HOME ?? path.join(os.homedir(), '.aep');
const within = (folder, file) => key(file) === key(folder) || key(file).startsWith(`${key(folder)}/`);
/** What the walls themselves have set aside from elsewhere: a name that a later chat knows as well. */
export const THEIRS = 'theirs-';

const real = (file) => { try { return fs.realpathSync.native(file); } catch { return file; } };
const named = (file) => {
  const homes = [home(), real(home())];
  if (homes.some((one) => within(path.join(one, 'held'), file))) return 'held';
  if (/\/\.aep\/scratch(\/|$)/.test(key(file)) || homes.some((one) => within(path.join(one, 'scratch'), file))) return 'scratch';
  return /\/\.aep\/worktrees(\/|$)/.test(key(file)) ? 'worktrees' : null;
};
/** Which of them a file lies in, or null. What lies behind a link that leads out of one is not in it. */
export function place(file) {
  let up = path.dirname(file);
  while (!fs.existsSync(up) && path.dirname(up) !== up) up = path.dirname(up);
  return named(up) && !named(real(up)) ? null : named(file);
}

/** What a plain command moves: `{ from: [...], to, into }`; `into` where the target is surely a folder. */
function moves({ words, cwd }, powershell) {
  const git = gitCall({ words, env: [], cwd });
  if (git ? git.sub !== 'mv' : !/^(mv|move|mi|move-item)$/.test(nameOf(words[0]))) return null;
  const all = git ? git.args : words.slice(1);
  const at = git?.cwd ?? cwd;
  const from = [];
  let to;
  for (let i = 0; i < all.length; i += 1) {
    if (/^[\d&]?>/.test(all[i])) { if (/^[\d&]?>+$/.test(all[i])) i += 1; continue; }
    if (/^(-t|--target-directory|-destination|-dest)$/i.test(all[i])) { i += 1; to = all[i]; continue; }
    if (/^--target-directory=/.test(all[i])) { to = all[i].slice(19); continue; }
    if (/^-(S|--suffix|erroraction|ea|filter|include|exclude)$/i.test(all[i])) { i += 1; continue; }
    if (/^-/.test(all[i]) || (/^(move|mv)$/i.test(words[0]) && /^\/{1,2}-?y$/i.test(all[i]))) continue;
    from.push(...(powershell ? all[i].split(',') : [all[i]]));
  }
  to ??= from.pop();
  if (!to || !from.length || UNREAD.test(to)) return null;
  return { from: from.filter((one) => !UNREAD.test(one)).map((one) => path.resolve(at, posix(one))), to: path.resolve(at, posix(to)), into: from.length > 1 || /[\\/]\.?$/.test(to) };
}
const UNREAD = /\$([\w{(]|$)|`|%\w+%|\{\}/;
const there = (file) => fs.existsSync(file);

/**
 * What this chat moved into one of the places from elsewhere, and where it lies now.
 * @param {object[]} ran the commands that ran, each `{ line, cwd, powershell, at }`
 * @param {object[]} before the commands that stand earlier in the line that is looked at
 * @param {(file: string) => boolean} passes whether a file may go wherever it lies
 * @returns {{ lies: string, was: string }[]}
 */
export function movedIn(ran, before, passes, powershell) {
  let all = [];
  const step = (one, shell, now) => {
    const its = moves(one, shell);
    for (const from of its?.from ?? []) {
      const bare = /[*?[]/.test(from) ? path.dirname(from.slice(0, from.search(/[*?[]/) + 1)) : null; // `docs/*`: what it stood for is known no more
      const names = bare ? [its.to] : its.into ? [path.join(its.to, path.basename(from))] : [path.join(its.to, path.basename(from)), its.to];
      const known = all.filter((old) => old.lies.some((lie) => within(bare ?? from, lie)));
      all = all.filter((old) => !known.includes(old));
      const into = place(its.to);
      if (!into) continue; // it went back, or out
      for (const old of known) {
        const rest = old.lies.filter((lie) => within(bare ?? from, lie)).map((lie) => path.relative(bare ?? from, lie));
        all.push({ was: old.was, now, lies: bare ? [its.to] : names.flatMap((name) => rest.map((one) => path.join(name, one))) });
      }
      const inner = place(from) && !isTheirs(from);
      if (!inner && !known.length && !passes(from)) all.push({ was: from, now, lies: names });
    }
  };
  for (const one of [...ran].sort((a, b) => a.at - b.at)) {
    if (!/\b(mv|move|mi|move-item)\b/i.test(one.line)) continue;
    for (const its of commands(one.line, one.cwd ?? '.', { powershell: one.powershell })) step(its, one.powershell, false);
  }
  for (const one of before) step(one, powershell, true);
  return all.flatMap(({ was, lies, now }) => {
    // What the same line moves isn't there yet: each place it may come to counts.
    const its = now ? lies : lies.filter(there).slice(0, 1);
    return its.map((lie) => ({ lies: lie, was }));
  });
}

/** Whether it lies among what a wall had set aside from elsewhere. */
export const isTheirs = (file) => { const rel = path.relative(path.join(home(), 'held'), file).split(path.sep)[0]; return rel.startsWith(THEIRS); };
/** Those of them that a folder holds. */
export const theirsIn = (folder) => { if (key(folder) !== key(path.join(home(), 'held'))) return []; try { return fs.readdirSync(folder).filter((one) => one.startsWith(THEIRS)).map((one) => path.join(folder, one)); } catch { return []; } };
