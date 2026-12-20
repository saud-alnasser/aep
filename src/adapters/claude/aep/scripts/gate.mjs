// Runs the repository's own check command, its `gate:`, for `aep gate`, `close`
// and `land`, and remembers which tree it passed on.
//
//   runGate(command, cwd, { limit, log })   -> { ok, timedOut, status, seconds, tail }
//   treeKey(tree, command, { ref, except }) -> a hash of the command and the tree it judges
//   readPass(file), writePass(file, pass)   the record of the last pass
//
// The command runs in a child of this file rather than from `spawnSync` itself:
// a timeout there stops the shell and leaves what the shell started, such as a
// test runner holding a port. The child stops the whole tree. `cwd` is the
// effort's worktree, and its output goes to `log` whole, because the tail that
// fits a message is often not the line that explains the failure.

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SELF = fileURLToPath(import.meta.url);
/** What the child exits with where it stopped the command at the limit. */
const TIMED_OUT = 124;
const TAIL_LINES = 40;
const TAIL_CHARS = 4000;

/** Runs the command through the shell in `cwd`, for at most `limit` seconds. */
export function runGate(command, cwd, { limit, log }) {
  fs.mkdirSync(path.dirname(log), { recursive: true });
  const out = fs.openSync(log, 'w');
  const started = Date.now();
  let result;
  try {
    result = spawnSync(process.execPath, [SELF, String(limit)], {
      cwd, stdio: ['ignore', out, out], windowsHide: true, env: { ...process.env, AEP_GATE_COMMAND: command },
    });
  } finally {
    fs.closeSync(out);
  }
  const text = fs.readFileSync(log, 'utf8').trim();
  return {
    ok: result.status === 0,
    timedOut: result.status === TIMED_OUT && /\(stopped at the limit of \d+ s\)$/.test(text),
    status: result.status,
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
    return crypto.createHash('sha256').update(command).update('\0').update(git(['write-tree'])).digest('hex');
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

/** The child: runs the command, and stops all it started at the limit. */
function supervise(limit) {
  const { AEP_GATE_COMMAND: command, ...env } = process.env;
  const windows = process.platform === 'win32';
  const child = spawn(command, { shell: true, stdio: 'inherit', windowsHide: true, detached: !windows, env });
  let stopped = false;
  const stopTree = () => {
    if (windows) spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore', windowsHide: true });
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
