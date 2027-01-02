// Reads the plain forms of a shell command. It does not guess what a script or
// a program will do; what it cannot read it says nothing about.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** A `>` in quotes, which leads nowhere. */
const QUOTED = '\uE000';
export const shown = (text) => text.replaceAll(QUOTED, '>');

/** A word that says where output goes or input comes from, as `2>` with its place behind it in the same word or the next. */
const LEADS = /^(?:\d*|[&*])(?:>>|>|<<<|<)(?:&?-?)/;
/** The words of a command without where its output goes and its input comes from: no place of that kind is one of its own names. */
export function bare(words) {
  const all = [];
  for (let i = 0; i < words.length; i += 1) { const lead = LEADS.exec(words[i]); if (!lead) all.push(words[i]); else if (lead[0] === words[i] && !words[i].endsWith('-')) i += 1; }
  return all;
}

/** Words that stand before a command and are none. */
const BEFORE = new Set(['sudo', 'command', 'time', 'nohup', 'env', 'if', 'then', 'elif', 'else', 'while', 'until', 'do', '!']);

/** The simple commands of a line: `[{ words, cwd }]`. A `cd` before one moves it. */
export function simple(text, cwd, { powershell = false } = {}) {
  // What is handed to a command as text is no command.
  const line = (powershell ? text.replace(/@(['"])\r?\n[\s\S]*?\r?\n\1@/g, '\'\'') : text.replace(/<<-?[ \t]*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n[ \t]*\2(?=\s|$)/g, '$3'))
    .replace(/\$\(mktemp( -d| -q)*\)/g, () => path.join(os.tmpdir(), 'made').replace(/\\/g, '/')); // a new place for passing things
  const all = [];
  let words = [];
  let piped = false; // what comes before hands its output to the next one
  let word = null;
  const endWord = () => { if (word !== null) { words.push(word); word = null; } };
  const end = () => { endWord(); if (words.length) all.push(Object.assign(words, { piped })); words = []; piped = false; };
  // A brace is a part of its word in `stash@{1}` and `{a,b}`, and stands for itself elsewhere.
  const opens = (i) => (powershell ? word?.endsWith('@') : word !== null || /\S/.test(line[i + 1] ?? ' '));
  for (let i = 0; i < line.length; i += 1) {
    const c = line[i];
    if (c === '\'' || c === '"') {
      word ??= '';
      for (i += 1; i < line.length && line[i] !== c; i += 1) {
        if (c === '"' && line[i] === (powershell ? '`' : '\\') && /["\\$`]/.test(line[i + 1] ?? '')) i += 1;
        word += line[i] === '>' ? QUOTED : line[i];
      }
    } else if (c === (powershell ? '`' : '\\') && i + 1 < line.length) {
      i += 1;
      if (line[i] === '\r') i += 1;
      if (line[i] !== '\n') word = (word ?? '') + (line[i] === '>' ? QUOTED : line[i]);
    } else if (c === '#' && word === null) { while (i + 1 < line.length && line[i + 1] !== '\n') i += 1; } else if ((c === '{' && opens(i)) || (c === '}' && word !== null && word.split('{').length > word.split('}').length)) word = (word ?? '') + c;
    else if (c === '|' && line[i - 1] === '>' && word?.endsWith('>')) continue; // `>|` is a `>` that never asks
    else if (/[;\n|&(){}]/.test(c)) {
      if (c === '&' && line[i - 1] === '>') word = (word ?? '') + c;
      else if (c === '&' && line[i + 1] === '>') { endWord(); word = c; }
      else { end(); if (c === '(' || c === ')') all.push([c]); piped = c === '|' && line[i - 1] !== '|' && line[i + 1] !== '|'; }
    } else if (/\s/.test(c)) endWord();
    else if (c === '>' || c === '<') {
      // `main>log` is `main >log`; only a number, `&` or `*` right before it belongs to it.
      if (word !== null && !/^(?:\d+|[&*])$|^(?:\d*|[&*])[<>]+$/.test(word)) endWord();
      word = (word ?? '') + c;
    }
    else word = (word ?? '') + c;
  }
  end();

  let at = cwd;
  let last = cwd;
  const inner = []; // what a pair of round brackets changes ends with it
  const pushed = [];
  const found = [];
  let astray = false; // after a `cd` to a place that can't be read
  const values = {};
  const hazy = new Set();
  const isHazy = (words) => words.some((word) => [...word.matchAll(/\$\{?(\w+)/g)].some(([, name]) => hazy.has(name.toLowerCase())));
  const known = (word) => { const name = /^\$(?:\{(\w+)\}|(\w+))$/.exec(word); return values[name?.[1] ?? name?.[2]] ?? [word.replace(/\$(?:\{(\w+)\}|(\w+))/g, (all, a, b) => (values[a ?? b]?.length === 1 ? values[a ?? b][0] : all))]; };
  for (const [i, each] of all.entries()) {
    let its = each;
    if (/^\$\w+$/.test(its[0]) && its[1] === '=') {
      values[its[0].slice(1)] = its.slice(2).flatMap(known);
      // `$d = (…)` and `$d = Join-Path (…) x`: what stands in it is known only when it runs.
      if (powershell && (its.length === 2 || all[i + 1]?.[0] === '(' || /^join-path$/i.test(its[2]) || isHazy(its.slice(2)))) hazy.add(its[0].slice(1).toLowerCase()); else hazy.delete(its[0].slice(1).toLowerCase());
      continue;
    }
    const set = powershell && its.length === 1 && /^\$(\w+)=(.+)$/s.exec(its[0]); // the same without spaces
    if (set) { values[set[1]] = known(set[2]); continue; }
    if (its[0] === 'for' && its[2] === 'in') { values[its[1]] = its.slice(3).flatMap(known); continue; }
    const unsure = isHazy(its);
    its = Object.assign(its.flatMap(known), { piped: its.piped });
    if (its[0] === '(') { inner.push(at); continue; }
    if (its[0] === ')') { at = inner.pop() ?? at; continue; }
    let from = 0;
    const leads = []; // where the output goes may stand first: `2>/dev/null rm x`
    for (;;) {
      if (/^\w+=/.test(its[from] ?? '') || BEFORE.has(its[from])) from += 1;
      else if (LEADS.test(its[from] ?? '')) { const size = LEADS.exec(its[from])[0] === its[from] ? 2 : 1; leads.push(...its.slice(from, from + size)); from += size; }
      else if (['timeout', 'nice', 'stdbuf'].includes(its[from])) {
        const name = its[from];
        for (from += 1; /^-/.test(its[from] ?? ''); from += 1) if (/^-[nks]$/.test(its[from])) from += 1;
        if (name === 'timeout') from += 1;
      } else break;
    }
    const env = its.slice(0, from).filter((one) => one.includes('='));
    const rest = [...its.slice(from), ...leads];
    if (from === its.length && leads.length) rest.unshift(':'); // `> x` alone empties it
    // `KEY=x; node pay.mjs`: a value alone is set for what follows.
    for (const one of rest.length && rest[0] !== 'export' ? [] : [...env, ...rest]) { const [, name, value] = /^(\w+)=(.*)$/s.exec(one) ?? []; if (name) values[name] = [value]; }
    if (!rest.length) { if (env.length) found.push({ words: ['export', ...env], env: [], cwd: at }); continue; }
    if (/^(cd|pushd|push-location|set-location|sl|chdir)$/i.test(rest[0])) {
      const to = rest.slice(1).find((one) => one === '-' || !/^-/.test(one));
      const now = at;
      if (/^push/i.test(rest[0])) pushed.push(at);
      if (to === '-') at = last;
      else if (!to || !/[$*%]/.test(posix(to))) at = path.resolve(at, posix(to ?? '~'));
      else astray = true;
      last = now;
      continue;
    }
    if (/^(popd|pop-location)$/i.test(rest[0])) { at = pushed.pop() ?? at; continue; }
    found.push({ words: rest, env, cwd: at, ...(astray ? { astray } : {}), ...(unsure ? { unsure } : {}), ...(its.piped && found.length ? { from: found.at(-1).words } : {}) });
  }
  // What was set for the whole line before a command: where its server is may stand there.
  found.forEach((one, i) => { const set = found.slice(0, i).map((its) => its.words.join(' ')).filter((text) => /^(export|source|\.|eval|set|setx|declare|\$env:|docker context) ?/i.test(text)); if (set.length) one.before = set; });
  return found;
}

/** The place a path means: Git Bash writes `/c/x` for `C:/x`, and the home and passing folders have names. */
export const posix = (file) => {
  const its = file.replace(/^[\\/]{2}[?.][\\/](?=[a-z]:)/i, '').replace(/^(?:~|\$HOME\b|\$\{HOME\}|\$env:(?:USERPROFILE|HOME)\b|%USERPROFILE%)(?=[\\/]|$)/i, () => os.homedir()).replace(/^(?:\$(?:env:)?(?:TEMP|TMP|TMPDIR)\b|\$\{TMPDIR\}|%TEMP%)/i, () => os.tmpdir());
  return process.platform === 'win32' ? its.replace(/^\/([a-zA-Z])(?=\/|$)/, '$1:') : its;
};

/** `{ sub, args, cwd, set }` of a call of git: its own command, what follows, and what `-c` sets. */
export function gitCall({ words: all, env, cwd }) {
  const words = bare(all);
  if (!/^(?:.*[\\/])?git(?:\.exe)?$/i.test(words[0])) return null;
  const set = [];
  let i = 1;
  for (; i < words.length && words[i].startsWith('-'); i += 1) {
    if (words[i] === '-C') { cwd = path.resolve(cwd, posix(words[i + 1] ?? '.')); i += 1; } else if (words[i] === '-c') { set.push(words[i + 1] ?? ''); i += 1; } else if (['--git-dir', '--work-tree', '--namespace'].includes(words[i])) i += 1;
  }
  return { sub: words[i] ?? '', args: words.slice(i + 1), cwd, set, env };
}

/** The paths a plain delete names, or null where it is none. */
export function deletes({ words: all, from, cmd, inner }, { powershell = false } = {}) {
  let words = bare(all);
  const name = words[0].toLowerCase().replace(/^.*[\\/]/, '').replace(/\.exe$/, '');
  if (!['rm', 'rmdir', 'unlink', 'remove-item', 'ri', 'del', 'erase', 'rd'].includes(name)) return null;
  const windows = ['del', 'erase', 'rd', 'rmdir'].includes(name);
  // A shell's own takes only a folder with nothing in it. That of `cmd` takes all with a flag, in many forms, and PowerShell's is another command.
  if (name === 'rmdir' && !powershell && !inner) return null;
  const found = [];
  let names = false; // after `--` nothing is a flag
  for (let i = 1; i < words.length; i += 1) {
    if (names) { found.push(posix(words[i])); continue; }
    if (words[i] === '--') { names = true; continue; }
    const path = /^-(?:path|literalpath|lp|pspath)(?::(.*))?$/i.exec(words[i]);
    if (path && !path[1]) continue;
    if (path) words = words.with(i, path[1]);
    if (/^-(erroraction|ea|filter|include|exclude)$/i.test(words[i])) { i += 1; continue; }
    if (/^-/.test(words[i]) || (windows && /^(\/{1,2}[a-z])+$/i.test(words[i]))) continue;
    // `cmd` reads flags that hang on a name too: `rmdir old/s/q`.
    const plain = cmd && words[i].replace(/(\/[a-z])+$/i, '');
    if (plain && plain !== words[i]) found.push(posix(plain));
    found.push(...(powershell || name === 'remove-item' || name === 'ri' ? words[i].split(',') : [words[i]]).map(posix));
  }
  // `Get-Item x | Remove-Item`: the names stand one command earlier. A search that goes deep is not read.
  if (!found.length && from && /^(get-item|gi|get-childitem|gci|ls|dir)$/i.test(from[0]) && !from.some((one) => /^-(r|rec|recurse|filter|include|exclude)$/i.test(one))) return deletes({ words: ['ri', ...from.slice(1)] }, { powershell: true });
  return found.filter(Boolean);
}

/** What a path with `*`, `?` or `[…]` stands for now; one without them is itself. */
export function expand(cwd, file, { hidden = false } = {}) {
  const full = path.resolve(cwd, file);
  const [, before, inner, after] = /^(.*?)\{([^{}]*,[^{}]*)\}(.*)$/.exec(file) ?? [];
  if (inner !== undefined && !fs.existsSync(full)) return inner.split(',').flatMap((one) => expand(cwd, `${before}${one}${after}`, { hidden }));
  if (!/[*?[]/.test(file) || fs.existsSync(full)) return [full];
  const { root } = path.parse(full);
  return full.slice(root.length).split(/[\\/]/).reduce((all, bit) => {
    if (!/[*?[]/.test(bit)) return all.map((one) => path.join(one, bit));
    const form = new RegExp(`^${bit.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*+/g, '.*').replace(/\?/g, '.').replace(/\[!/g, '[^')}$`, process.platform === 'win32' ? 'i' : '');
    return all.flatMap((one) => {
      let names = [];
      try { names = fs.readdirSync(one); } catch { /* no folder, so nothing in it */ }
      return names.filter((name) => (hidden || bit.startsWith('.') || !name.startsWith('.')) && form.test(name)).map((name) => path.join(one, name));
    });
  }, [root]);
}

const SHELLS = /^(bash|sh|zsh|dash|powershell|pwsh|cmd)$/;
export const nameOf = (word) => (word ?? '').split(/[\\/]/).at(-1).toLowerCase().replace(/\.(exe|cmd|bat)$/, '');

/** The commands of a line, with those that another shell or `xargs` is handed. */
export function commands(text, cwd, how = {}, depth = 0) {
  return simple(text, cwd, how).flatMap((it) => {
    const one = { ...it, line: text };
    const name = nameOf(one.words[0]);
    const at = SHELLS.test(name) ? one.words.findIndex((word, i) => i && /^(-\w*c|-command|\/{1,2}c)$/i.test(word)) : name === 'eval' ? 0 : -1;
    if (at >= 0 && depth < 3) return commands(shown(one.words.slice(at + 1).join(' ')).replace(name === 'cmd' ? /\\/g : /(?!)/, '/'), one.cwd, { powershell: /^(powershell|pwsh)$/.test(name), cmd: name === 'cmd' }, depth + 1).map((its) => (/^(cmd|powershell|pwsh)$/.test(name) ? { ...its, cmd: name === 'cmd', inner: true } : its));
    // PowerShell hands names on to `Remove-Item` in the same way.
    if (name !== 'xargs') return [/^(remove-item|ri|rm|rmdir|rd|del|erase)$/.test(name) && one.from ? { ...one, fed: one.from } : one];
    const from = one.words.findIndex((word, i) => i && !/^-/.test(word) && !/^-[nPIdLs]$/.test(one.words[i - 1]));
    return from < 0 ? [] : [{ ...one, words: one.words.slice(from), fed: one.from ?? ['…'] }];
  });
}
