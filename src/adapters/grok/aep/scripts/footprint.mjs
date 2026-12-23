// The list of what an effort left on this machine, and the agent's answer to each line.
//
//   aep footprint [<effort>]            the list: temporary files its agents made,
//                                       programs and containers still running from it
//   aep footprint <effort> --remove <id>,<id>|all
//                                       deletes those files, ends those programs;
//                                       all is every file nobody spoke for that
//                                       holds nothing of another effort's
//   aep footprint <effort> --keep <id> --why "<who still needs it>"
//   aep footprint <effort> --not-mine <id>
//
// The list is made by machine, so nothing on it is forgotten; what goes is the
// agent's to say, since another agent or the human may still need a thing. So
// nothing here deletes or ends anything on its own, and nobody gets past the
// list either: the Stop hook sends a session back to it once every check is
// ticked, and `aep close` refuses while a line has no answer.
//
// The guard hook sees each command before it runs and writes down every path in
// the OS temp folder the command names that is not there yet (`guard.mjs`,
// `track`), so a file that then appears is that command's, and one that was
// there before never is. Programs are found as they are: those whose command
// line, or folder on Linux, is in the effort's worktree. Where the machine does
// not say a program's folder, the guard's record of each command left running
// says which effort's it is.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { clearTree, windowsLike } from './disk.mjs';

/** The guard's record, one JSON line a path, in the main checkout's scratch. */
export const LEDGER = 'footprint.jsonl';
/** The longest a command may take to make what it names: a runtime's own limit on one in the background. */
const MADE_WITHIN_MS = 2 * 60 * 60 * 1000;
/** Where the answers for files made under no effort are kept. */
export const NO_EFFORT = 'no-effort';
/** A file system's clock may be this far behind the one the record was written by. */
const SLACK_MS = 2000;

const CASELESS = process.platform === 'win32' || process.platform === 'darwin';
const flat = (text) => {
  const plain = String(text).replace(/[\\/]+/g, '/');
  return CASELESS ? plain.toLowerCase() : plain;
};
const real = (target) => {
  try {
    return fs.realpathSync.native(target);
  } catch {
    return path.resolve(target);
  }
};
const within = (child, parent) => flat(child).startsWith(`${flat(parent).replace(/\/$/, '')}/`);

// --- files ------------------------------------------------------------------------

function readLedger(scratch) {
  let text;
  try {
    text = fs.readFileSync(path.join(scratch, LEDGER), 'utf8');
  } catch {
    return [];
  }
  return text.split('\n').flatMap((line) => {
    try {
      const entry = JSON.parse(line);
      const whole = typeof entry?.start === 'string' || (typeof entry?.path === 'string' && path.isAbsolute(entry.path));
      return whole && Number.isFinite(entry.at) ? [entry] : [];
    } catch {
      return [];
    }
  });
}

/**
 * Whether `at`, there now, is what the command of `entry` made: in a temp folder,
 * and born after the record, or moved in since, which keeps its old birth.
 */
function madeThen(entry, fence, at = entry.path) {
  const roots = [os.tmpdir(), ...(process.platform === 'win32' ? [] : ['/tmp'])].map(real);
  const full = path.join(real(path.dirname(at)), path.basename(at));
  if (!roots.some((root) => within(full, root))) return false;
  if (fence.some((kept) => flat(real(kept)) === flat(full) || within(real(kept), full))) return false;
  const stat = fs.lstatSync(at, { throwIfNoEntry: false });
  if (!stat) return false;
  const born = stat.birthtimeMs || stat.mtimeMs;
  const since = entry.at - SLACK_MS;
  if (born >= since) return born <= entry.at + MADE_WITHIN_MS;
  return !entry.again && !entry.begun && stat.ctimeMs >= since;
}

/** The paths a record stands for: its own, or each whose name starts as it does. */
function standsFor(entry) {
  if (!entry.path) return [];
  if (!entry.begun) return [entry.path];
  const dir = path.dirname(entry.path);
  const start = flat(path.basename(entry.path));
  try {
    return fs.readdirSync(dir).filter((name) => flat(name).startsWith(start)).map((name) => path.join(dir, name));
  } catch {
    return [];
  }
}

/** Every recorded path still there, by its flat form, with the last record written before it was made, whose it is. */
function owned(scratch, fence) {
  const found = new Map();
  const entries = readLedger(scratch);
  // A whole name says more than the start of one, whichever came last.
  for (const entry of [...entries.filter((one) => !one.begun), ...entries.filter((one) => one.begun)]) {
    for (const at of standsFor(entry)) {
      const known = found.get(flat(at));
      if (known && ((entry.begun && !known.entry.begun) || entry.at < known.entry.at)) continue;
      if (madeThen(entry, fence, at)) found.set(flat(at), { path: known?.path ?? at, entry });
    }
  }
  return [...found.values()];
}

/**
 * The temporary files and folders still there that the commands of `effort`
 * made; of no effort where it is null. `holds` names what is inside one that
 * another effort made, or that this one keeps or said is not its own, and `guess` one known by the start of its name alone.
 */
export function filesOf(scratch, effort, { fence = [] } = {}) {
  const all = owned(scratch, fence);
  const whose = (one) => one.entry.effort ?? null;
  const disowned = new Map();
  const answers = (key) => {
    if (!disowned.has(key)) disowned.set(key, new Set(saidOf(scratch, key).filter((one) => !one.mine).map((one) => flat(one.id))));
    return disowned.get(key);
  };
  return all.filter((one) => whose(one) === effort).map((one) => {
    // What it was told to keep, or that is not its own, stays with the folder around it.
    const spoken = saidOf(scratch, effort ?? NO_EFFORT).filter((other) => other.kind === 'file' && within(other.id, one.path) && fs.lstatSync(other.id, { throwIfNoEntry: false }));
    const theirs = all.filter((other) => whose(other) !== effort && within(other.path, one.path) && !answers(whose(other) ?? NO_EFFORT).has(flat(other.path)))
      .map((other) => ({ path: other.path, effort: whose(other) }));
    const holds = [...theirs, ...spoken.map((other) => ({ path: other.id, effort, why: other.mine ? other.why : 'not this effort\'s' }))];
    return { kind: 'file', id: one.path, at: one.entry.at, by: one.entry.by ?? null, ...(one.entry.begun ? { guess: true } : {}), ...(holds.length ? { holds } : {}) };
  });
}

/** How long a command left running is remembered: a server may be up for days. */
const START_KEPT_MS = 14 * 24 * 60 * 60 * 1000;

/** Drops the records of files that are gone, or never came. The files themselves are left alone. */
export function forgetGone(scratch, { fence = [], now = Date.now() } = {}) {
  const file = path.join(scratch, LEDGER);
  const size = fs.statSync(file, { throwIfNoEntry: false })?.size ?? 0;
  const entries = readLedger(scratch);
  const left = entries.filter((entry) => now - entry.at <= MADE_WITHIN_MS
    || (entry.start ? now - entry.at <= START_KEPT_MS : standsFor(entry).some((at) => madeThen(entry, fence, at))));
  if (left.length === entries.length) return 0;
  // Another session's hook may have written a line since: it is carried over.
  const known = new Set(entries.map((entry) => JSON.stringify(entry)));
  const since = fs.statSync(file).size > size ? readLedger(scratch).filter((entry) => !known.has(JSON.stringify(entry))) : [];
  writeWhole(file, [...left, ...since].map((entry) => `${JSON.stringify(entry)}\n`).join(''));
  return entries.length - left.length;
}

/** The efforts there is a record of, by their files or by what was said of their programs. */
export function namedIn(scratch) {
  const said = fs.existsSync(scratch) ? fs.readdirSync(scratch).filter((name) => fs.existsSync(saidFile(scratch, name))) : [];
  return [...new Set([...said, ...readLedger(scratch).map((entry) => entry.effort).filter(Boolean)])];
}

function writeWhole(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}`;
  fs.writeFileSync(temp, text, 'utf8');
  fs.renameSync(temp, file);
}

// --- programs -----------------------------------------------------------------------

function run(program, args, timeout = 15000) {
  const result = spawnSync(program, args, { encoding: 'utf8', windowsHide: true, timeout, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, ...SPOKEN } });
  return result.status === 0 ? result.stdout : null;
}

/** Dates as every system writes them, and letters as they are: in the plain `C` locale `ps` prints `?` for any but ASCII's. */
const SPOKEN = (({ LC_ALL, LC_CTYPE, LANG }) => ({ LC_ALL: '', LC_TIME: 'C', LC_CTYPE: [LC_ALL, LC_CTYPE, LANG].find((name) => /utf-?8/i.test(name ?? '')) ?? 'C.UTF-8' }))(process.env);

/**
 * Every program running now, `{ pid, parent, started, command, exe, cwd }`, or
 * null where the machine would not say. `exe` is the program's own file and
 * `cwd` its folder, each where the system tells. `AEP_PROGRAMS` names a file with that list
 * instead, for a test.
 */
export function programs() {
  return process.env.AEP_PROGRAMS ? JSON.parse(fs.readFileSync(process.env.AEP_PROGRAMS, 'utf8')) : onMachine();
}

/**
 * `list` with the parents Git Bash knows and Windows does not. A program its shell
 * starts through a fork, as `timeout` is, has a parent that is gone at once, so
 * the shell that waits for it looks like nobody's. `ps` in the folder of such a
 * program has who really started it. One that becomes the program it runs, as
 * `env` and `nice` do, stands in `ps` under that program's number, so its parent is
 * the one its child has there. A parent Windows still shows is left as it is.
 */
export function joined(list, tell = (file) => (fs.existsSync(file) ? run(file, []) : null)) {
  const byPid = new Map(list.map((one) => [one.pid, one]));
  const lone = list.filter((one) => one.exe && !(byPid.has(one.parent) && startedBy(one, byPid.get(one.parent))));
  const up = new Map();
  for (const file of new Set(lone.filter((one) => /[\\/]usr[\\/]bin$/i.test(path.win32.dirname(one.exe))).map((one) => path.win32.join(path.win32.dirname(one.exe), 'ps.exe')))) {
    const rows = [...String(tell(file) ?? '').matchAll(/^\s*[A-Z]?\s*(\d+)\s+(\d+)\s+\d+\s+(\d+)\s/gm)].map((row) => row.slice(1).map(Number));
    const windows = new Map(rows.map(([own, , there]) => [own, there]));
    for (const [, above, there] of rows) if (windows.has(above)) up.set(there, windows.get(above));
  }
  const above = (one, seen = new Set([one.pid])) => {
    if (up.has(one.pid)) return up.get(one.pid);
    for (const child of list) {
      if (seen.has(child.pid) || !startedBy(child, one)) continue;
      const found = above(child, seen.add(child.pid));
      if (found !== undefined && !seen.has(found)) return found;
    }
    return undefined;
  };
  return list.map((one) => {
    const parent = lone.includes(one) ? byPid.get(up.has(one.pid) || WRAPS.test(programOf(one.command)) ? above(one) : undefined) : null;
    return parent && startedBy({ ...one, parent: parent.pid }, parent) ? { ...one, parent: parent.pid } : one;
  });
}

function onMachine(patience = 15000) {
  if (windowsLike()) {
    const out = run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      '[Console]::OutputEncoding = [Text.Encoding]::UTF8; Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,CommandLine,ExecutablePath,CreationDate | Where-Object CommandLine | ForEach-Object { [pscustomobject]@{ pid = $_.ProcessId; parent = $_.ParentProcessId; started = $_.CreationDate.ToUniversalTime().ToString("o"); command = $_.CommandLine; exe = $_.ExecutablePath } } | ConvertTo-Json -Compress'], patience);
    if (!out) return null;
    try {
      return joined([JSON.parse(out)].flat());
    } catch {
      return null;
    }
  }
  const out = run('ps', ['-axww', '-o', 'pid=,ppid=,stat=,lstart=,command=']);
  if (out === null) return null;
  return out.split('\n').flatMap((line) => {
    const said = /^\s*(\d+)\s+(\d+)\s+([^Z\s]\S*)\s+(\S+\s+\S+\s+\d+\s+[\d:]+\s+\d+)\s+(.*)$/.exec(line);
    // One that ended, and only waits for its parent to take note (`Z`), runs no more.
    if (!said) return [];
    const link = (name) => {
      try {
        return fs.readlinkSync(`/proc/${said[1]}/${name}`);
      } catch {
        // Not Linux, or another person's program.
        return null;
      }
    };
    return [{ pid: Number(said[1]), parent: Number(said[2]), started: said[4], command: said[5], exe: link('exe'), cwd: link('cwd') }];
  });
}

/**
 * Whether `child` was started by `parent`, the program that holds its parent's
 * number now. Windows keeps the number of a parent that has ended and gives it
 * to another program, which is newer than the child it seems to have.
 */
const startedBy = (child, parent) => child.parent === parent.pid && child.pid !== parent.pid && !(Date.parse(child.started) < Date.parse(parent.started));

/** `one` and every program it started, and those started, in that order. One that `spare` names is left out, with what it started. */
export function familyOf(one, list, spare = () => false) {
  const under = new Map();
  for (const item of list) {
    if (!under.has(item.parent)) under.set(item.parent, []);
    under.get(item.parent).push(item);
  }
  const family = new Set([one]);
  for (const up of family) for (const item of under.get(up.pid) ?? []) if (startedBy(item, up) && !spare(item, up)) family.add(item);
  return [...family];
}

/**
 * Agent runtimes, editors and terminals. They name a worktree because a person
 * or a session works in it, and ending one ends somebody's session. So does
 * ending what one of the first kind started itself: a language server, an MCP
 * server. What an agent runs for the work goes through a shell.
 */
const HOSTS = /^(?:claude|codex|agy|antigravity|grok|t3|t3code|t3 code|code|code - insiders|cursor|windsurf|zed|devenv|idea|idea64|webstorm|webstorm64|rider|rider64|studio64|pycharm|pycharm64|goland|goland64|sublime_text|notepad|notepad\+\+|vim|nvim|emacs)$/i;
const TERMINALS = /^(?:explorer|wt|windowsterminal|openconsole|conhost|tmux|screen)$/i;
const AGENT_SCRIPT = /@anthropic-ai\/claude-code|@openai\/codex|claude-agent-sdk/i;
/** On macOS `ps` writes a program's path with its spaces, unquoted. */
const MAC_APP = /^\/[^"]*\/(?:Visual Studio Code|Code|Cursor|Windsurf|Zed|Terminal|iTerm|Warp|Ghostty|kitty|WezTerm|Alacritty|Xcode|Claude|Codex|T3 Code|IntelliJ IDEA|WebStorm|PyCharm|GoLand|Rider|Android Studio)[^/]*\.app\/Contents\//i;
const SHELL = /^-?(?:bash|sh|zsh|dash|ksh|fish|nu|pwsh|powershell|cmd)$/i;
/** What runs the command after it and nothing else, so the shell above it is the asker's. */
const WRAPS = /^(?:g?timeout|env|nice|nohup|ionice|stdbuf|setsid|sudo|time|winpty)$/i;
/** A shell with nothing to run: somebody types in it. */
const TYPED_IN = /^\s*(?:"[^"]*"|\S+)(?:\s+(?:-[il]+|--login|--interactive|-NoLogo))*\s*$/i;
/** What reads the end of a pipe, and is gone when the command asking is. */
const READERS = /^(?:tail|head|tee|cat|less|more|grep|egrep|rg|sed|awk|jq|sort|uniq|wc|cut|tr)$/i;

/** A browser a server opened is where the person reads; one a test drives says so on its command line. */
const BROWSERS = /^(?:chrome|google chrome|google-chrome|google-chrome-stable|chromium|chromium-browser|msedge|microsoft edge|microsoft-edge|firefox|firefox-esr|firefox-bin|brave|brave browser|brave-browser|opera|vivaldi|arc|safari)$/i;
const DRIVEN = /\s--?(?:headless|remote-debugging-(?:port|pipe)|enable-automation|marionette|juggler(?:-pipe)?|extensionTestsPath)\b/i;
const MAC_BROWSER = /^\/[^"]*\/(?:Google Chrome|Chromium|Microsoft Edge|Firefox|Brave Browser|Opera|Vivaldi|Arc|Safari)[^/]*\.app\/Contents\//i;
/**
 * What a person or a session works in, whoever started it: never ended along with
 * the program that opened it. One a test drives is the test's, and so are the
 * parts it starts of itself, whose command lines do not say so.
 */
export const isTheirs = ({ command }, up = null) => {
  if (!command || DRIVEN.test(command) || (up?.command && programOf(up.command) === programOf(command))) return false;
  const name = programOf(command);
  return isHost(command) || BROWSERS.test(name) || MAC_BROWSER.test(command) || (TERMINALS.test(name) && !/^(?:openconsole|conhost)$/i.test(name));
};

const isHost = (command) => HOSTS.test(programOf(command)) || AGENT_SCRIPT.test(flat(command)) || MAC_APP.test(command);

function programOf(command) {
  const first = /^\s*(?:"([^"]+)"|(\S+))/.exec(command);
  return path.posix.basename(String(first?.[1] ?? first?.[2] ?? '').replace(/\\/g, '/')).replace(/\.(?:exe|cmd)$/i, '');
}

/** Whether a command line names `root` or something in it, and not a folder whose name only starts the same. */
function names(command, root) {
  const text = flat(command);
  const wanted = flat(root).replace(/\/$/, '');
  for (let at = text.indexOf(wanted); at !== -1; at = text.indexOf(wanted, at + 1)) {
    // A builder's worktree, `<effort>.b1`, is the effort's too.
    if (/^(?:\.b\d+)?(?:$|[/\s"'`;,:)&|])/.test(text.slice(at + wanted.length))) return true;
  }
  return false;
}

/** A command line as its words alone, however its quotes and slashes are written. */
const plain = (text) => String(text).replace(/["'`\\/]+/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

/** How long after its record a command left running starts: at once, save where a person is asked first. */
const STARTED_WITHIN_MS = 10 * 60 * 1000;

/**
 * Whether a program looks like what a recorded command left running: the shell
 * that holds it, or a program with its words. One that goes to a folder the
 * command did not name, outside `roots`, is somebody else's.
 */
function leftBy(entry, command, roots) {
  const inRoots = (dir) => roots.some((root) => names(dir, root));
  const goes = [...command.matchAll(/(?:\b(?:cd|pushd|set-location)|\s(?:-C|--prefix|--cwd))[\s=]+\\?["']?((?:[A-Za-z]:|\/)[^"';&|]*)/gi)].map((one) => one[1].trim());
  if (goes.some((dir) => !inRoots(dir) && !plain(entry.start).includes(plain(dir)))) return false;
  if ([...flat(command).matchAll(/\S*\/\.aep\/worktrees\/[^\s"'\/;&|]+/g)].some((one) => !inRoots(one[0]))) return false;
  if (plain(command).includes(plain(entry.start))) return true;
  const said = new Set((entry.start.match(/"[^"]*"|'[^']*'|[^\s;&|()]+/g) ?? []).map((word) => plain(word)));
  const [, ...args] = command.match(/"[^"]*"|\S+/g) ?? [];
  return args.length > 0 && said.has(programOf(command).toLowerCase()) && args.every((word) => said.has(plain(word)));
}

/**
 * The programs that run from `roots`, the topmost of each family, without the
 * command asking and whatever started it. `list` is what `programs` gave.
 * `starts` are the guard's records of commands left running, by which `effort`'s
 * are known where the machine does not say a program's folder.
 */
export function programsIn(roots, list, { self = process.pid, starts = [], effort = null } = {}) {
  const byPid = new Map(list.map((one) => [one.pid, one]));
  const above = (pid) => {
    const chain = [];
    for (let one = byPid.get(pid); one && !chain.includes(one) && (!chain.length || startedBy(chain.at(-1), one)); one = byPid.get(one.parent)) chain.push(one);
    return chain;
  };
  const asker = above(self);
  const asking = new Set(asker.map((one) => one.pid));
  // The shells the asker was typed into: what else they started just now is the same command line.
  const line = new Set();
  const typed = new Set();
  for (const one of asker.slice(1)) {
    if (WRAPS.test(programOf(one.command))) continue;
    if (!SHELL.test(programOf(one.command))) break;
    line.add(one.pid);
    typed.add(one.command);
  }
  const host = asker.find((one) => isHost(one.command));
  const at = (one) => Date.parse(one.started);
  // A shell's own fork, as at the end of a pipe, has its command line.
  const pipe = (one, chain) => chain.some((up) => line.has(up.pid)) && (READERS.test(programOf(one.command)) || typed.has(one.command));
  // A hook that runs beside this one is as new as the asker, and gone as soon.
  const justNow = (one, chain) => (chain.some((up) => line.has(up.pid)) && !(at(one) < at(asker[0]) - SLACK_MS))
    || (chain.includes(host) && at(one) >= at(asker[0]) - SLACK_MS);
  const hostsOwn = (chain) => {
    const host = chain.findIndex((one, place) => place > 0 && isHost(one.command));
    return host > 0 && !SHELL.test(programOf(chain[host - 1].command));
  };
  const started = (one) => {
    if (one.cwd || !starts.length || !Number.isFinite(at(one))) return false;
    // Two sessions run the same words at once, such as `sleep 5`: the one it stands under tells them apart.
    const up = above(one.pid);
    const session = up.some((other) => isHost(other.command));
    const mine = starts.filter((entry) => at(one) >= entry.at - SLACK_MS && at(one) <= entry.at + STARTED_WITHIN_MS && !(session && entry.host && !up.some((other) => other.pid === entry.host)) && leftBy(entry, one.command, roots));
    return mine.length > 0 && mine.reduce((last, entry) => (entry.at >= last.at ? entry : last)).effort === effort;
  };
  const guessed = new Set();
  const found = list.filter((one) => {
    if (asking.has(one.pid) || isHost(one.command) || TERMINALS.test(programOf(one.command))) return false;
    const named = roots.some((root) => names(one.command, root) || (one.exe && names(one.exe, root)));
    if (!named && !roots.some((root) => one.cwd && names(one.cwd, root))) {
      if (!started(one)) return false;
      guessed.add(one.pid);
    }
    const chain = above(one.pid);
    if (hostsOwn(chain) || pipe(one, chain)) return false;
    return named || !(justNow(one, chain) || (SHELL.test(programOf(one.command)) && TYPED_IN.test(one.command)));
  });
  const pids = new Set(found.map((one) => one.pid));
  return found.filter((one) => !above(one.pid).slice(1).some((parent) => pids.has(parent.pid)))
    .map((one) => ({ kind: 'program', id: String(one.pid), started: one.started, what: shortened(one.command, roots), ...(guessed.has(one.pid) ? { guess: true } : {}) }));
}

/** A long command line as its program and the part that names the worktree, which is what says what it is. */
function shortened(command, roots) {
  if (command.length <= 160) return command;
  const text = flat(command);
  const at = Math.max(0, ...roots.map((root) => text.indexOf(flat(root))));
  // `flat` only shortens, so the place in the text itself is at or after this one.
  return at < 100 ? `${command.slice(0, 159)}…` : `${programOf(command)} … ${command.slice(at - 60, at + 90)}…`;
}

/** The containers Docker says were started from `roots`: `docker ps` lines as JSON. */
export function containersIn(roots, text) {
  return String(text ?? '').split('\n').flatMap((line) => {
    let one;
    try {
      one = JSON.parse(line);
    } catch {
      return [];
    }
    const from = /(?:^|,)(?:com\.docker\.compose\.project\.working_dir|devcontainer\.local_folder)=([^,]*)/.exec(one.Labels ?? '')?.[1];
    if (!from || !roots.some((root) => names(from, root))) return [];
    return [{ kind: 'container', id: String(one.ID), started: one.CreatedAt ?? null, what: `${one.Names} (${one.Image})` }];
  });
}

/** What runs from `folders` now. `unread` says so where the machine would not list its programs. */
export function runningIn(folders, { starts = [], effort = null } = {}) {
  // A command line may hold a folder's short or linked name, or its real one.
  const roots = [...new Set(folders.flatMap((dir) => [dir, real(dir)]))];
  const list = programs();
  const containers = process.env.AEP_PROGRAMS ? [] : containersIn(roots, run('docker', ['ps', '--no-trunc', '--format', '{{json .}}'], 5000));
  // One known by its words that ended while the list was made may have lost the session above it, and is gone anyway.
  const found = programsIn(roots, list ?? [], { starts, effort }).filter((one) => !one.guess || alive(Number(one.id)));
  return { items: [...found, ...containers], unread: list === null };
}

/** Ends one program with all it started but an editor, an agent or a browser it opened, or one container. True once it is gone, and false where the machine will not say. */
export function endOne(item) {
  if (item.kind === 'container') return run('docker', ['stop', item.id], 60000) !== null;
  const list = programs();
  if (!list) return false;
  const there = list.find((one) => String(one.pid) === item.id);
  // The number may be another program's by now.
  if (!there || there.started !== item.started) return true;
  if (windowsLike()) endFamily(there.pid, list, isTheirs);
  else {
    const family = familyOf(there, list, isTheirs);
    const send = (signal, whom) => [...whom].reverse().forEach((one) => { try { process.kill(one.pid, signal); } catch { /* gone */ } });
    send('SIGTERM', family);
    const until = Date.now() + 3000;
    while (Date.now() < until && family.some((one) => alive(one.pid))) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    // By its start too: a number can be another program's by now.
    if (family.some((one) => alive(one.pid))) send('SIGKILL', (programs() ?? []).filter((one) => family.some((old) => same(old, one))));
  }
  return !(programs() ?? [item]).some((one) => String(one.pid ?? one.id) === item.id && one.started === item.started);
}

const same = (one, two) => one.pid === two.pid && one.started === two.started;

/**
 * What to end next, once `family` was told to end at `told`: those of it that still
 * run, and what it started meanwhile. Another program can have a number of the
 * family's by now, and need not be on the list: it may have ended too, or show no
 * command line. So what is new is the family's only where the one that started it
 * still runs, or where it is older than `told`, the moment the ending began.
 * What neither shows is left running.
 */
export function stillOf(family, before, now, told, spare = () => false) {
  const runs = family.filter((old) => now.some((one) => same(old, one)));
  const others = now.filter((one) => family.some((old) => old.pid === one.pid && !same(old, one)));
  const from = (one) => runs.find((up) => startedBy(one, up))
    ?? (Date.parse(one.started) < told && !others.some((other) => startedBy(one, other)) ? family.find((up) => startedBy(one, up)) : undefined);
  return now.filter((one) => {
    if (runs.some((old) => same(old, one))) return true;
    const up = before.some((old) => same(old, one)) ? undefined : from(one);
    return Boolean(up) && !spare(one, up);
  });
}

/**
 * Ends the program `pid` on Windows with all it started. Not by `taskkill /T`,
 * which follows a parent's number to whatever program has it now. What the
 * family starts as it ends goes in the next round. A machine too busy to list its
 * programs is asked once more, with a minute to answer.
 */
export function endFamily(pid, list = onMachine() ?? onMachine(60000) ?? [], spare = () => false) {
  const first = list.find((one) => one.pid === pid);
  let family = first ? familyOf(first, list, spare) : [{ pid }];
  const told = Date.now();
  for (let round = 0; family.length && round < 3; round += 1) {
    run('taskkill.exe', ['/F', ...family.flatMap((one) => ['/PID', String(one.pid)])]);
    family = stillOf(family, list, first ? onMachine() ?? [] : [], told, spare);
  }
}

export function alive(pid) {
  try {
    process.kill(pid, 0);
  } catch {
    return false;
  }
  try {
    // Ended, and its parent has not taken note yet.
    return !/^ Z/.test(fs.readFileSync(`/proc/${pid}/stat`, 'utf8').split(')').pop());
  } catch {
    return true;
  }
}

// --- what was said about each -----------------------------------------------------------

const saidFile = (scratch, effort) => path.join(scratch, effort, 'footprint.json');

/** What the agent said of each thing: `{ kind, id, started, mine, why }`. */
export function saidOf(scratch, effort) {
  try {
    const list = JSON.parse(fs.readFileSync(saidFile(scratch, effort), 'utf8'));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

const matches = (one, item) => one.kind === item.kind && one.id === item.id && (one.started ?? null) === (item.started ?? null);

export function say(scratch, effort, item, { mine, why = null }) {
  const list = [...saidOf(scratch, effort).filter((one) => !matches(one, item)), { kind: item.kind, id: item.id, started: item.started ?? null, mine, why }];
  writeWhole(saidFile(scratch, effort), `${JSON.stringify(list, null, 2)}\n`);
}

/**
 * Everything an effort has on this machine, sorted by what was said of it:
 * `left` has no answer yet, `kept` is still needed, with why, and `others` it
 * said is not its own.
 */
export function footprintOf(scratch, effort, roots, { fence = [] } = {}) {
  const starts = effort === null ? [] : readLedger(scratch).filter((entry) => entry.start);
  const running = roots.length ? runningIn(roots, { starts, effort }) : { items: [], unread: false };
  const said = saidOf(scratch, effort ?? NO_EFFORT);
  const all = [...filesOf(scratch, effort, { fence }), ...running.items];
  const about = (item) => said.find((one) => matches(one, item));
  return {
    left: all.filter((item) => !about(item)),
    kept: all.filter((item) => about(item)?.mine).map((item) => ({ ...item, why: about(item).why })),
    others: all.filter((item) => about(item) && !about(item).mine),
    unread: running.unread,
  };
}

/** Deletes files: `{ deleted, stuck }`, the paths of each. */
export function deleteFiles(items) {
  const deleted = [];
  const stuck = [];
  for (const item of items.filter((one) => one.kind === 'file')) (clearTree(item.id).removed ? deleted : stuck).push(item.id);
  return { deleted, stuck };
}

/** AEP's own files on an effort, which mean nothing once it merged. By name: anything else there is somebody's. */
const OWN = ['now.md', 'time.json', 'gate.json', 'gate.log', 'long.json', 'long.log', 'long.beat', 'long.end', 'wait.json', 'stop.json', 'log.md'];
/** The logs of gates and long tests that failed, as `runGate` names them. */
const FAILED_LOG = /^(?:gate|long)-failed-[\d-]+\.log$/;

/**
 * What a merged effort still has, kept or without an answer, once AEP's own
 * records of it are gone. The answers stay as long as there is something they
 * are about. Safe to run again.
 */
export function settle(scratch, effort, roots, { fence = [] } = {}) {
  const { left, kept, others } = footprintOf(scratch, effort, roots, { fence });
  const own = path.join(scratch, effort);
  const logs = fs.existsSync(own) ? fs.readdirSync(own).filter((name) => FAILED_LOG.test(name)) : [];
  for (const name of [...OWN, ...logs, ...(left.length + kept.length + others.length ? [] : ['footprint.json'])]) fs.rmSync(path.join(own, name), { force: true });
  try {
    fs.rmdirSync(own);
  } catch {
    // Not there, or it holds something still.
  }
  return { left, kept };
}
