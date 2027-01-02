// Reads the plain forms of a shell command. It does not guess what a script or
// a program will do; what it cannot read it says nothing about.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { project } from './git.mjs';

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

const TOP = 'AEP_TOP'; // stands for the top of the project that a command stands in

/** What opens and closes a part of a line that may run once, often or not at all. */
const OPENS = /^(?:if|while|until|for|select|case|\{)$/;
const AGAIN = /^(?:while|until|for|select)$/;
const CLOSES = /^(?:fi|done|esac|\})$/;
const SETS = /^(?:export|declare|local|readonly|typeset)$/;

/** The names that a command gives a value: `[[name, value]]`, without a value where it is known only when it runs. */
function sets(words) {
  let its = words.slice(Math.max(0, words.findIndex((one) => !BEFORE.has(one))));
  const first = its.findIndex((one) => !/^\w+\+?=/.test(one));
  if (/^(?:read|mapfile|readarray)$/.test(its[first])) its = its.slice(first); // `IFS= read -r name`
  const from = SETS.test(its[0]) ? 1 : 0;
  const names = its.slice(from).filter((one) => !/^-/.test(one));
  if (its[0] === 'for' || its[0] === 'select') return [[its[1]]];
  if (/^(?:read|mapfile|readarray|unset|getopts|printf)$/.test(its[0])) return names.slice(1).filter((one) => /^\w+$/.test(one)).map((one) => [one]);
  if (/^\$\w+$/.test(its[0]) && /^[-+*/]?=$/.test(its[1])) return [[its[0].slice(1)]];
  // `KEY=x node pay.mjs` sets it for that command alone, but `KEY=\`cat x\`` for what follows.
  const alone = !from && names.some((one) => !/^\$?\w+\+?=/.test(one) && !LEADS.test(one));
  return names.flatMap((one) => {
    const [, name, more, value] = /^\$?(\w+)(\+?)=(.*)$/s.exec(one) ?? [];
    return !name || (alone && !value.includes('`')) ? [] : [[name, more || /\$$|\$\(|`/.test(value) ? undefined : value]];
  });
}

const MADE = path.join(os.tmpdir(), 'made');
const isFolder = (file) => { if (path.resolve(file) === MADE) return true; try { return fs.statSync(file).isDirectory(); } catch { return false; } };

/**
 * The simple commands of a line: `[{ words, cwd }]`. A `cd` before one moves it. `or` are the other places it may stand in, since
 * a `cd` can fail, or never run, and the line goes on all the same.
 */
export function simple(text, cwd, { powershell = false } = {}) {
  // What is handed to a command as text is no command.
  const plain = (powershell ? text.replace(/@(['"])\r?\n[\s\S]*?\r?\n\1@/g, '\'\'') : text.replace(/<<-?[ \t]*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n[ \t]*\2(?=\s|$)/g, '$3'));
  const others = [...plain.matchAll(/(?:^|[;&|(\n]|\b(?:then|do|else)\b)\s*(?:eval|source|\.)\s/g)].at(-1)?.index ?? -1; // what comes from there may set any name anew
  const line = plain
    .replace(/\$\(mktemp((?: -[dqu]+)*)(?: -t [\w.-]+)?\)/g, (all, how, from) => (from < others ? all : slashes(/d/.test(how) && !/u/.test(how) ? MADE : `${MADE}-file`))) // a new place for passing things
    // Where the command stands, and the same path in another spelling.
    .replace(powershell ? /(?!)/ : /\$\(pwd(?: -[WPL])?\)|`pwd(?: -[WPL])?`/g, () => '${PWD}').replace(/\$\(git rev-parse --show-toplevel\)/g, () => `\${${TOP}}`)
    .replace(/\$\(cygpath(?: -[a-z]+)* (?:"([^\s"'`()]+)"|([^\s"'`()]+))\)/g, (all, a, b) => a ?? b);
  const all = [];
  let words = [];
  let piped = false; // what comes before hands its output to the next one
  let word = null;
  const endWord = () => { if (word !== null) { words.push(word); word = null; } };
  let and = false; // it runs only where what stands before it went well
  let other = false; // or only where that failed
  const end = () => { endWord(); if (words.length) all.push(Object.assign(words, { piped, and, other })); words = []; piped = false; };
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
      else {
        const nothing = !words.length && word === null;
        end();
        if (c === '&' && line[i + 1] !== '&' && line[i - 1] !== '&') for (let k = all.length - 1; k >= 0; k -= 1) { all[k].apart = true; if (!all[k].and && !all[k].other) break; }
        if (/[(){}]/.test(c)) { all.push(Object.assign([c], { and, other })); if (c === '(' || c === '{') continue; }
        other = (c === '|' && (line[i + 1] === '|' || line[i - 1] === '|')) || (c === '\n' && nothing && other);
        piped = c === '|' && line[i - 1] !== '|' && line[i + 1] !== '|';
        and = (c === '&' && (line[i + 1] === '&' || line[i - 1] === '&')) || (c === '\n' && nothing && and);
      }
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
  let or = []; // where it stands if a `cd` failed or never ran
  let then = []; // the same, for what comes after the `&&` that the `cd` stands in
  let blocks = []; // each `if`, loop and pair of braces that is open
  // The `)` behind a pattern of a `case`, which ends no brackets.
  const branch = () => blocks.at(-1)?.word === 'case' && blocks.length > (inner.at(-1)?.[4].length ?? 0);
  let strict = false; // after `set -e`
  const been = new Set([cwd]);
  const join = (...of) => [...new Set(of.flat())];
  const stands = () => join(at, or, then);

  // A name that gets more than one value, one of them where it may not run or run again, has none that is known.
  const values = {};
  const [once, shaky] = [new Set(), new Set()];
  const open = [];
  const calls = /\(\s*\)\s*\{|\bfunction\b/.test(line); // what stands in a function runs where and when it is called
  const turns = calls || others >= 0 || /(?:^|[\s;&|(])(?:if|for|while|until|select|case|read|mapfile)\s/.test(line) || /\b(?:bash|sh|zsh|dash|pwsh|powershell|cmd)(?:\.exe)?['"]?\s[^\n]*?[-/]\w*c/i.test(line); // a shell inside has a place and names of its own
  const maybe = all.map((its, i) => {
    const plain = its.find((one) => !BEFORE.has(one));
    for (const one of its.slice(0, its.indexOf(plain) + 1)) if (one === '(' || (OPENS.test(one) && (one === '{' || !powershell))) open.push(one);
    const sure = !open.length && !calls && !its.and && !its.other && !its.apart && !its.piped && !all[i + 1]?.piped;
    for (const [name] of sets(its)) { if (once.has(name) ? !sure || shaky.has(`${name}?`) : !sure && name in process.env) shaky.add(name); if (!sure) shaky.add(`${name}?`); once.add(name); }
    if (plain === ')' ? open.at(-1) === '(' : CLOSES.test(plain) && (plain === '}' || !powershell)) open.pop();
    return !sure;
  });
  const here = (name) => { if (powershell || astray || turns || or.length) return undefined; const its = name === 'PWD' ? at : name === TOP && project(at)?.root; return its ? [slashes(its)] : undefined; };
  const names = (name) => (shaky.has(name) ? undefined : values[name] ?? here(name));
  const give = (words) => { for (const [name, value] of sets(words)) if (value === undefined) delete values[name]; else values[name] = known(value); };
  const hazy = new Set();
  const isHazy = (words) => words.some((word) => [...word.matchAll(/\$\{?(\w+)/g)].some(([, name]) => hazy.has(name.toLowerCase())));
  const known = (word) => { const name = /^\$(?:\{(\w+)\}|(\w+))$/.exec(word); return names(name?.[1] ?? name?.[2]) ?? [word.replace(/\$(?:\{(\w+)\}|(\w+))/g, (all, a, b) => { const its = names(a ?? b); return its?.length === 1 ? its[0] : all; })]; };
  for (const [i, each] of all.entries()) {
    let its = each;
    if (!each.and && !/^[)}]$/.test(its[0])) { or = join(or, then).filter((one) => one !== at); then = []; }
    // A loop or an `if` may not run, and a loop may come round again from where it ended.
    for (let k = 0; k < its.length && (k === 0 || BEFORE.has(its[k - 1])); k += 1) {
      if (OPENS.test(its[k]) && (its[k] === '{' || !powershell)) blocks.push({ word: its[k], places: stands(), from: found.length, again: AGAIN.test(its[k]) || (its[k] === '{' && (powershell ? /\b(?:foreach|while|for|do|function|filter)\b|%/i.test(line) : all[i - 1]?.[0] === ')' || all[i - 1]?.[0] === 'function')), called: calls && its[k] === '{' });
      const open = blocks.at(-1);
      if (open && CLOSES.test(its[k]) && (its[k] === '}' || !powershell)) {
        blocks.pop();
        if (open.called && /(?:^|[\s;&|(])(?:cd|pushd)\s/.test(line)) for (const one of found.slice(open.from)) one.astray = true;
        if (stands().some((one) => !open.places.includes(one))) { if (open.again) { for (const one of found.slice(open.from)) one.astray = true; astray = true; } or = join(or, open.places).filter((one) => one !== at); }
      } else if (open && (/^(?:else|elif)$/.test(its[k]) || (its[k] === ')' && branch()))) or = join(or, open.places).filter((one) => one !== at);
    }
    if (/^[{}]$/.test(its[0])) continue;
    while (/^(?:do|then|else)$/.test(its[0]) && its[1] === 'for') its = Object.assign(its.slice(1), { piped: its.piped });
    if (/^\$\w+$/.test(its[0]) && its[1] === '=') {
      values[its[0].slice(1)] = its.slice(2).flatMap(known);
      // `$d = (…)` and `$d = Join-Path (…) x`: what stands in it is known only when it runs.
      if (powershell && (its.length === 2 || all[i + 1]?.[0] === '(' || /^join-path$/i.test(its[2]) || isHazy(its.slice(2)))) hazy.add(its[0].slice(1).toLowerCase()); else hazy.delete(its[0].slice(1).toLowerCase());
      continue;
    }
    const set = powershell && its.length === 1 && /^\$(\w+)=(.+)$/s.exec(its[0]); // the same without spaces
    if (set) { values[set[1]] = known(set[2]); continue; }
    if (its[0] === 'for' && its[2] === 'in') { values[its[1]] = its.slice(3).flatMap(known).flatMap((one) => (/\s/.test(one) ? [one, ...one.trim().split(/\s+/)] : [one])); continue; }
    const unsure = isHazy(its);
    const removes = its.some((one) => /^(?:rm|unlink)$/.test(one)); // `F="a b"; rm $F` takes both
    its = Object.assign(its.flatMap((word) => known(word).flatMap((one) => (removes && /^\$/.test(word) && /\s/.test(one) ? [one, ...one.trim().split(/\s+/)] : [one]))), { piped: its.piped });
    if (its[0] === '(') { inner.push([at, or, then, astray, [...blocks], strict]); continue; }
    if (its[0] === ')') { if (!branch()) [at, or, then, astray, blocks, strict] = inner.pop() ?? [at, or, then, astray, blocks, strict]; continue; }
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
    give(its);
    if (!rest.length) { if (env.length) found.push({ words: ['export', ...env], env: [], cwd: at }); continue; }
    if (/^(cd|pushd|push-location|set-location|sl|chdir)$/i.test(rest[0])) {
      const named = bare(rest).slice(1).filter((one) => one === '-' || !/^-/.test(one));
      const [now, before] = [at, join(at, or)];
      if (/^push/i.test(rest[0])) pushed.push(at);
      let sure = true;
      let alone = false; // `mkdir x && cd x`: nothing else stands before it that could keep it from running
      if (named[0] === '-') { at = last; if (been.size > 2 || or.length || then.length) or = [...been]; } else {
        const to = (named.length ? named : ['~']).map(posix);
        const places = to.flatMap((one) => (/[*?[]/.test(one) && !/[$%]/.test(one) ? expand(now, one).filter(isFolder) : [path.resolve(now, one)]));
        if (!places.length || to.some((one) => /[$%`]/.test(one))) astray = true;
        else {
          // One that `mkdir` just made is there, and after `|| exit` or `set -e` nothing goes on where it failed.
          const makes = (words) => /^(?:mkdir|md)$/i.test(words[0]) || (/^(?:new-item|ni)$/i.test(words[0]) && words.some((word) => /^dir/i.test(word)));
          // It fails where something is there already or the folder above isn't, unless it is told to make do.
          const able = (one, its) => (one.words.some((word) => /^-\w*p|^--parents|^-force/i.test(word)) ? !fs.existsSync(its) || isFolder(its) : !fs.existsSync(its) && isFolder(path.dirname(its)));
          const made = (file) => found.some((one) => makes(one.words) && !one.or && one.words.slice(1).map((name) => path.resolve(one.cwd, posix(name))).filter((its) => able(one, its)).some((its) => its === file || ((powershell || one.words.some((word) => /^-\w*p|^--parents/.test(word))) && its.startsWith(file + path.sep))));
          alone = made(places[0]);
          for (let k = i; alone && all[k].and; k -= 1) alone = makes(all[k - 1]);
          const next = all[i + 1];
          const stops = (next?.other && next[0] === 'exit' && next.length < 3) || (strict && !blocks.length && !each.and && !next?.and && !next?.other);
          sure = stops || (!to.some((one) => /[*?[]/.test(one)) && places.every((one) => isFolder(one) || made(one)));
          or = join(places.slice(1), or.flatMap((one) => to.map((its) => path.resolve(one, its)).flatMap((its) => (isFolder(its) ? [its] : [its, one]))));
          [at] = places;
        }
      }
      if (each.other) or = join(or, before); // where it doesn't run, what follows it does
      else if (!sure || (each.and && !alone) || each.apart || each.piped || all[i + 1]?.piped) then = join(then, before);
      or = or.filter((one) => one !== at);
      for (const one of stands()) been.add(one);
      last = now;
      continue;
    }
    if (/^(popd|pop-location)$/i.test(rest[0])) { const before = join(at, or); at = pushed.pop() ?? at; if (or.length || then.length || maybe[i]) { or = [...been].filter((one) => one !== at); then = join(then, before); } continue; }
    if (rest[0] === 'set' && /^[-+]\w*e/.test(rest[1] ?? '')) strict = rest[1][0] === '-' && !blocks.length && !maybe[i];
    found.push({ words: rest, env, cwd: at, ...(maybe[i] ? { maybe: true } : {}), ...(each.and ? { and: true } : {}), ...(astray ? { astray } : {}), ...(or.some((one) => one !== at) ? { or: or.filter((one) => one !== at) } : {}), ...(unsure ? { unsure } : {}), ...(its.piped && found.length ? { from: found.at(-1).words } : {}) });
  }
  // What was set for the whole line before a command: where its server is may stand there.
  found.forEach((one, i) => { const set = found.slice(0, i).map((its) => its.words.join(' ')).filter((text) => /^(export|source|\.|eval|set|setx|declare|\$env:|docker context) ?/i.test(text)); if (set.length) one.before = set; });
  return found;
}

const slashes = (file) => file.replaceAll('\\', '/');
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
    if (at >= 0 && depth < 3) {
      // It starts where the line stands, in each place that this may be.
      const inside = (from) => commands(shown(one.words.slice(at + 1).join(' ')).replace(name === 'cmd' ? /\\/g : /(?!)/, '/'), from, { powershell: /^(powershell|pwsh)$/.test(name), cmd: name === 'cmd' }, depth + 1);
      const other = (one.or ?? []).map(inside);
      return inside(one.cwd).map((its, k) => {
        const or = [...new Set([...(its.or ?? []), ...other.flatMap((each) => [each[k]?.cwd, ...(each[k]?.or ?? [])])])].filter((from) => from && from !== its.cwd);
        return { ...its, ...(or.length ? { or } : {}), ...(one.astray ? { astray: true } : {}), ...(/^(cmd|powershell|pwsh)$/.test(name) ? { cmd: name === 'cmd', inner: true } : {}) };
      });
    }
    // PowerShell hands names on to `Remove-Item` in the same way.
    if (name !== 'xargs') return [/^(remove-item|ri|rm|rmdir|rd|del|erase)$/.test(name) && one.from ? { ...one, fed: one.from } : one];
    const from = one.words.findIndex((word, i) => i && !/^-/.test(word) && !/^-[nPIdLs]$/.test(one.words[i - 1]));
    return from < 0 ? [] : [{ ...one, words: one.words.slice(from), fed: one.from ?? ['…'] }];
  });
}
