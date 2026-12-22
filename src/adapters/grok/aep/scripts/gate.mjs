// Runs the repository's own check command, its `gate:`, for `aep gate`, `close`
// and `land`, and remembers which tree it passed on.
//
//   runGate(command, cwd, { limit, log })   -> { ok, timedOut, status, seconds, tail, log }
//   treeKey(tree, command, { ref, except }) -> a hash of the command and the tree it judges
//   readPass(file), writePass(file, pass)   the record of the last pass
//
// The command runs in a child of this file rather than from `spawnSync` itself:
// a timeout there stops the shell and leaves what the shell started, such as a
// test runner holding a port. The child stops the whole tree. `cwd` is the
// effort's worktree, and its output goes to `log` whole, because the tail that
// fits a message is often not the line that explains the failure. A failed run's
// log is kept beside it under its own name, since the next run writes `log` again.

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { endFamily } from './footprint.mjs';

const SELF = fileURLToPath(import.meta.url);
/** What the child exits with where it stopped the command at the limit. */
const TIMED_OUT = 124;
const TAIL_LINES = 40;
const TAIL_CHARS = 4000;
/** How much of a log's end is read: a run of hours can write more than fits in memory. */
const END_BYTES = 256 * 1024;
/** How many failed runs' logs stay. */
const FAILURES = 5;

/** Keeps the log of a run that failed, the newest few of them, and returns its path; the log itself where a full disk takes no copy. */
function keepLog(log) {
  const dir = path.dirname(log);
  const stem = path.basename(log, '.log');
  const at = new Date().toISOString().replace(/[-:]/g, '').replace(/T(\d+)\.(\d+)Z/, '-$1-$2');
  const kept = path.join(dir, `${stem}-failed-${at}.log`);
  try {
    fs.copyFileSync(log, kept);
  } catch {
    fs.rmSync(kept, { force: true });
    return log;
  }
  const all = fs.readdirSync(dir).filter((name) => name.startsWith(`${stem}-failed-`) && name.endsWith('.log')).sort();
  for (const name of all.slice(0, -FAILURES)) fs.rmSync(path.join(dir, name), { force: true });
  return kept;
}

function endOf(log) {
  const from = Math.max(0, fs.statSync(log).size - END_BYTES);
  const file = fs.openSync(log, 'r');
  try {
    const bytes = Buffer.alloc(END_BYTES);
    return bytes.toString('utf8', 0, fs.readSync(file, bytes, 0, END_BYTES, from)).trim();
  } finally {
    fs.closeSync(file);
  }
}

/** Runs the command through the shell in `cwd`, for at most `limit` seconds. */
export function runGate(command, cwd, { limit, log, beat = null }) {
  fs.mkdirSync(path.dirname(log), { recursive: true });
  const out = fs.openSync(log, 'w');
  const started = Date.now();
  let result;
  try {
    result = spawnSync(process.execPath, [SELF, String(limit)], {
      cwd, stdio: ['ignore', out, out], windowsHide: true, env: { ...process.env, AEP_GATE_COMMAND: command, ...(beat ? { AEP_GATE_BEAT: beat } : {}) },
    });
  } finally {
    fs.closeSync(out);
  }
  const text = endOf(log);
  return {
    ok: result.status === 0,
    timedOut: result.status === TIMED_OUT && /\(stopped at the limit of \d+ s\)$/.test(text),
    status: result.status,
    log: result.status === 0 ? log : keepLog(log),
    seconds: Math.round((Date.now() - started) / 1000),
    tail: text.split(/\r?\n/).slice(-TAIL_LINES).join('\n').slice(-TAIL_CHARS),
  };
}

/**
 * A hash of the command and everything git would commit in `tree`, untracked
 * files included, or of what `ref` holds; the paths in `except` are left out.
 * Null where git cannot say. It is written through a copy of the index, so staging is left as it was.
 */
export function treeKey(tree, command, { ref = null, except = [] } = {}) {
  const hashed = (oid) => crypto.createHash('sha256').update(command).update('\0').update(oid).digest('hex');
  if (ref && !except.length) {
    // What a commit holds whole is named by its tree, with nothing to write.
    const oid = spawnSync('git', ['rev-parse', '--verify', '--quiet', `${ref}^{tree}`], { cwd: tree, encoding: 'utf8', windowsHide: true });
    return oid.status === 0 ? hashed(oid.stdout.trim()) : null;
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aep-gate-'));
  const index = path.join(dir, 'index');
  const git = (args) => execFileSync('git', args, {
    cwd: tree, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024, windowsHide: true,
    env: { ...process.env, GIT_INDEX_FILE: index, GIT_OPTIONAL_LOCKS: '0' },
  }).trim();
  try {
    if (ref) git(['read-tree', ref]);
    else {
      // The real index carries the file times, so an unchanged file is not read again.
      const real = path.resolve(tree, execFileSync('git', ['rev-parse', '--git-path', 'index'], { cwd: tree, encoding: 'utf8', windowsHide: true }).trim());
      if (fs.existsSync(real)) fs.copyFileSync(real, index);
      git(['add', '--all', '--', '.']);
    }
    if (except.length) git(['rm', '-r', '--cached', '--quiet', '--force', '--ignore-unmatch', '--', ...except]);
    return hashed(git(['write-tree']));
  } catch {
    return null;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** The last pass recorded in `file`: `{ whole, work, command, at }`, or null. */
export function readPass(file) {
  try {
    const pass = JSON.parse(fs.readFileSync(file, 'utf8'));
    return typeof pass?.whole === 'string' ? pass : null;
  } catch {
    return null;
  }
}

export function writePass(file, pass) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(pass)}\n`, 'utf8');
}

const BEAT_MS = 15000;

/** The process whose run keeps `beat` fresh, or null: a number alone may be another program's by now. */
export function beating(beat) {
  try {
    return Date.now() - fs.statSync(beat).mtimeMs < 8 * BEAT_MS ? Number(fs.readFileSync(beat, 'utf8')) || null : null;
  } catch {
    return null;
  }
}

/** The child: runs the command, and stops all it started at the limit. */
function supervise(limit) {
  const { AEP_GATE_COMMAND: command, AEP_GATE_BEAT: beat, ...env } = process.env;
  if (beat) {
    // The one that asked may be stopped while this goes on: the file says that it does.
    const say = () => {
      try {
        fs.writeFileSync(beat, String(process.pid), 'utf8');
      } catch {
        // Its folder is gone; the tests go on.
      }
    };
    say();
    setInterval(say, BEAT_MS).unref();
  }
  const windows = process.platform === 'win32';
  const child = spawn(command, { shell: true, stdio: 'inherit', windowsHide: true, detached: !windows, env });
  let stopped = false;
  const stopTree = () => {
    if (windows) endFamily(child.pid);
    else {
      try {
        process.kill(-child.pid, 'SIGKILL');
      } catch {
        // Gone already.
      }
    }
  };
  const timer = setTimeout(() => {
    stopped = true;
    stopTree();
  }, limit * 1000);
  // Outside Windows the command leads a group of its own, so an interrupt at
  // the terminal reaches this process and not the command.
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    process.on(signal, () => {
      stopTree();
      process.exit(130);
    });
  }
  child.on('error', (error) => {
    clearTimeout(timer);
    console.error(error.message);
    process.exit(1);
  });
  child.on('exit', (code) => {
    clearTimeout(timer);
    if (stopped) console.error(`\n(stopped at the limit of ${limit} s)`);
    process.exit(stopped ? TIMED_OUT : code ?? 1);
  });
}

if (process.argv[1] && SELF === path.resolve(process.argv[1])) supervise(Number(process.argv[2]));
