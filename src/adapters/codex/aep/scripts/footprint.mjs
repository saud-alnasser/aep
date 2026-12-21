// The list of what an effort left on this machine, and the agent's answer to each line.
//
//   aep footprint [<effort>]            the list: temporary files its agents made,
//                                       programs and containers still running from it
//   aep footprint <effort> --remove <id>,<id>|all
//                                       deletes those files, ends those programs;
//                                       all is every file nobody spoke for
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
// line, or folder on Linux, is in the effort's worktree.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { clearTree, windowsLike } from './disk.mjs';

/** The guard's record, one JSON line a path, in the main checkout's scratch. */
export const LEDGER = 'footprint.jsonl';
/** The longest a command may take to make what it names: a runtime's own limit on one in the background. */
const MADE_WITHIN_MS = 2 * 60 * 60 * 1000;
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
      return typeof entry?.path === 'string' && path.isAbsolute(entry.path) && Number.isFinite(entry.at) ? [entry] : [];
    } catch {
      return [];
    }
  });
}

/** Whether the path a record names is one the recorded command made: in a temp folder, and born after the record. */
function madeThen(entry, fence) {
  const roots = [os.tmpdir(), ...(process.platform === 'win32' ? [] : ['/tmp'])].map(real);
  const at = path.join(real(path.dirname(entry.path)), path.basename(entry.path));
  if (!roots.some((root) => within(at, root))) return false;
  if (fence.some((kept) => flat(real(kept)) === flat(at) || within(real(kept), at))) return false;
  const stat = fs.lstatSync(entry.path, { throwIfNoEntry: false });
  if (!stat) return false;
  const born = stat.birthtimeMs || stat.mtimeMs;
  return born >= entry.at - SLACK_MS && born <= entry.at + MADE_WITHIN_MS;
}

/** The temporary files and folders still there that the commands of `effort` made; of no effort where it is null. */
export function filesOf(scratch, effort, { fence = [] } = {}) {
  const seen = new Set();
  return readLedger(scratch).filter((entry) => (entry.effort ?? null) === effort && madeThen(entry, fence)).flatMap((entry) => {
    if (seen.has(flat(entry.path))) return [];
    seen.add(flat(entry.path));
    return [{ kind: 'file', id: entry.path, at: entry.at, by: entry.by ?? null }];
  });
}

/** Drops the records of files that are gone, or never came. The files themselves are left alone. */
export function forgetGone(scratch, { fence = [], now = Date.now() } = {}) {
  const entries = readLedger(scratch);
  const left = entries.filter((entry) => now - entry.at <= MADE_WITHIN_MS || madeThen(entry, fence));
  if (left.length !== entries.length) writeWhole(path.join(scratch, LEDGER), left.map((entry) => `${JSON.stringify(entry)}\n`).join(''));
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
  const result = spawnSync(program, args, { encoding: 'utf8', windowsHide: true, timeout, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, LC_ALL: 'C' } });
  return result.status === 0 ? result.stdout : null;
}

/**
 * Every program running now, `{ pid, parent, started, command, cwd }`, or null
 * where the machine would not say. `AEP_PROGRAMS` names a file with that list
 * instead, for a test.
 */
export function programs() {
  if (process.env.AEP_PROGRAMS) return JSON.parse(fs.readFileSync(process.env.AEP_PROGRAMS, 'utf8'));
  if (windowsLike()) {
    const out = run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      '[Console]::OutputEncoding = [Text.Encoding]::UTF8; Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,CommandLine,CreationDate | Where-Object CommandLine | ForEach-Object { [pscustomobject]@{ pid = $_.ProcessId; parent = $_.ParentProcessId; started = $_.CreationDate.ToUniversalTime().ToString("o"); command = $_.CommandLine } } | ConvertTo-Json -Compress']);
    try {
      return [JSON.parse(out)].flat();
    } catch {
      return null;
    }
  }
  const out = run('ps', ['-axww', '-o', 'pid=,ppid=,lstart=,command=']);
  if (out === null) return null;
  return out.split('\n').flatMap((line) => {
    const said = /^\s*(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\d+\s+[\d:]+\s+\d+)\s+(.*)$/.exec(line);
    if (!said) return [];
    let cwd = null;
    try {
      cwd = fs.readlinkSync(`/proc/${said[1]}/cwd`);
    } catch {
      // Not Linux, or another person's program.
    }
    return [{ pid: Number(said[1]), parent: Number(said[2]), started: said[3], command: said[4], cwd }];
  });
}

/**
 * Agent runtimes, editors and terminals. They name a worktree because a person
 * or a session works in it, and ending one ends somebody's session.
 */
const PEOPLES = /^(?:claude|codex|agy|antigravity|grok|t3|t3code|t3 code|code|code - insiders|cursor|windsurf|zed|devenv|idea|idea64|webstorm|webstorm64|rider|rider64|studio64|pycharm|pycharm64|goland|goland64|sublime_text|notepad|notepad\+\+|explorer|wt|windowsterminal|openconsole|conhost|tmux|screen|vim|nvim|emacs)$/i;
const AGENT_SCRIPT = /@anthropic-ai\/claude-code|@openai\/codex|claude-agent-sdk/i;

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

/**
 * The programs that run from `roots`, the topmost of each family, without the
 * command asking and whatever started it. `list` is what `programs` gave.
 */
export function programsIn(roots, list, { self = process.pid } = {}) {
  const byPid = new Map(list.map((one) => [one.pid, one]));
  const above = (pid) => {
    const chain = [];
    for (let one = byPid.get(pid); one && !chain.includes(one); one = byPid.get(one.parent)) chain.push(one);
    return chain;
  };
  const asking = new Set(above(self).map((one) => one.pid));
  const found = list.filter((one) => !asking.has(one.pid) && !PEOPLES.test(programOf(one.command)) && !AGENT_SCRIPT.test(flat(one.command))
    && roots.some((root) => names(one.command, root) || (one.cwd && names(one.cwd, root))));
  const pids = new Set(found.map((one) => one.pid));
  return found.filter((one) => !above(one.parent).some((parent) => pids.has(parent.pid)))
    .map((one) => ({ kind: 'program', id: String(one.pid), started: one.started, what: shortened(one.command, roots) }));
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
export function runningIn(folders) {
  // A command line may hold a folder's short or linked name, or its real one.
  const roots = [...new Set(folders.flatMap((dir) => [dir, real(dir)]))];
  const list = programs();
  const containers = process.env.AEP_PROGRAMS ? [] : containersIn(roots, run('docker', ['ps', '--no-trunc', '--format', '{{json .}}'], 5000));
  return { items: [...programsIn(roots, list ?? []), ...containers], unread: list === null };
}

/** Ends one program with all it started, or one container. True once it is gone. */
export function endOne(item) {
  if (item.kind === 'container') return run('docker', ['stop', item.id], 60000) !== null;
  const list = programs() ?? [];
  const there = list.find((one) => String(one.pid) === item.id);
  // The number may be another program's by now.
  if (!there || there.started !== item.started) return true;
  if (windowsLike()) run('taskkill.exe', ['/PID', item.id, '/T', '/F']);
  else {
    const family = [there.pid];
    for (const pid of family) family.push(...list.filter((one) => one.parent === pid && !family.includes(one.pid)).map((one) => one.pid));
    const send = (signal) => [...family].reverse().forEach((pid) => { try { process.kill(pid, signal); } catch { /* gone */ } });
    send('SIGTERM');
    const until = Date.now() + 3000;
    while (Date.now() < until && family.some(alive)) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    if (family.some(alive)) send('SIGKILL');
  }
  return !(programs() ?? []).some((one) => String(one.pid) === item.id && one.started === item.started);
}

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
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
 * `left` has no answer yet, `kept` is still needed, with why. What is not its
 * own is in neither.
 */
export function footprintOf(scratch, effort, roots, { fence = [] } = {}) {
  const running = runningIn(roots);
  const said = saidOf(scratch, effort);
  const all = [...filesOf(scratch, effort, { fence }), ...running.items];
  const about = (item) => said.find((one) => matches(one, item));
  return {
    left: all.filter((item) => !about(item)),
    kept: all.filter((item) => about(item)?.mine).map((item) => ({ ...item, why: about(item).why })),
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
const OWN = ['now.md', 'gate.json', 'gate.log', 'stop.json', 'log.md'];

/**
 * What a merged effort still has, kept or without an answer, once AEP's own
 * records of it are gone. The answers stay as long as there is something they
 * are about. Safe to run again.
 */
export function settle(scratch, effort, roots, { fence = [] } = {}) {
  const { left, kept } = footprintOf(scratch, effort, roots, { fence });
  const own = path.join(scratch, effort);
  for (const name of [...OWN, ...(left.length + kept.length ? [] : ['footprint.json'])]) fs.rmSync(path.join(own, name), { force: true });
  try {
    fs.rmdirSync(own);
  } catch {
    // Not there, or it holds something still.
  }
  return { left, kept };
}
