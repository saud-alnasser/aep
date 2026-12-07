// What AEP's worktrees cost the machine, and how they leave it: free space
// against the repository's floor, a removal that finishes on Windows, the
// drive letters a worktree must not outlive, Windows long paths, and how much
// disk a tree uses.
//
// `aep.mjs` and `install.mjs` call it; it decides nothing about efforts. Two
// Windows programs are started here and nowhere else: `subst`, to list and
// release drive letters, and `reg`, to read whether long paths are on. Where
// `AEP_WINDOWS` names a Node script, that script stands in for both, on any
// platform, which is how the suite tests them without touching the machine.

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export const GB = 1024 ** 3;

/** The defaults for the settings `rules/version-control.md` may give. */
export const DEFAULTS = { floor: 50, warn: 100, builders: 1, longPaths: 'warn' };

/** The one command that turns Windows long paths on, run by an administrator. */
export const LONG_PATHS_COMMAND = 'New-ItemProperty -Path HKLM:\\SYSTEM\\CurrentControlSet\\Control\\FileSystem -Name LongPathsEnabled -Value 1 -PropertyType DWORD -Force';

/** True where drive letters and long paths apply: Windows, or the suite's stand-in for it. */
export function windowsLike(env = process.env) {
  return Boolean(env.AEP_WINDOWS) || process.platform === 'win32';
}

function windowsTool(program, args) {
  const fake = process.env.AEP_WINDOWS;
  const result = spawnSync(fake ? process.execPath : program, fake ? [fake, program, ...args] : args, {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, timeout: 10000,
  });
  return { ok: result.status === 0, stdout: String(result.stdout ?? ''), stderr: String(result.stderr ?? '') };
}

function key(value) {
  return path.resolve(value).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
}

/** True when `child` is `parent` or anywhere under it. */
export function within(child, parent) {
  const c = key(child);
  const p = key(parent);
  return c === p || c.startsWith(`${p}/`);
}

// --- free space ---------------------------------------------------------------------

/** Bytes free to this user on the volume holding `dir`, read at its nearest existing folder; null where it cannot be read. */
export function freeBytes(dir) {
  let at = path.resolve(dir);
  while (!fs.existsSync(at)) {
    const up = path.dirname(at);
    if (up === at) return null;
    at = up;
  }
  try {
    const stats = fs.statfsSync(at);
    return Number(stats.bavail) * Number(stats.bsize);
  } catch {
    return null;
  }
}

function amount(value, fallback) {
  if (value === undefined || value === null || String(value).trim() === '') return fallback;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : fallback;
}

/**
 * The floor and warning mark in GB: the machine's environment
 * (`AEP_DISK_FLOOR`, `AEP_DISK_WARN`) over the repository's `disk-floor:` and
 * `disk-warn:`, over the defaults. 0 turns either off.
 */
export function diskLimits(fields = {}, env = process.env) {
  return {
    floor: amount(env.AEP_DISK_FLOOR ?? fields['disk-floor'], DEFAULTS.floor),
    warn: amount(env.AEP_DISK_WARN ?? fields['disk-warn'], DEFAULTS.warn),
  };
}

export function gb(bytes) {
  return Math.round((bytes / GB) * 10) / 10;
}

/** Free space at `dir` against the limits: `level` is ok, warn or refuse, with a message for the last two. */
export function diskGate(dir, limits) {
  const free = freeBytes(dir);
  const base = { free_gb: free === null ? null : gb(free), floor_gb: limits.floor, warn_gb: limits.warn };
  if (free === null) return { ...base, level: 'ok' };
  const where = `${base.free_gb} GB free on the drive holding ${dir}`;
  if (limits.floor > 0 && free < limits.floor * GB) {
    return {
      ...base, level: 'refuse',
      message: `${where}, below disk-floor ${limits.floor} GB, so AEP makes no new worktree. Free space first: aep status removes what finished efforts left. Or lower disk-floor in rules/version-control.md (AEP_DISK_FLOOR for this machine)`,
    };
  }
  if (limits.warn > 0 && free < limits.warn * GB) {
    return { ...base, level: 'warn', message: `${where}, below disk-warn ${limits.warn} GB: every worktree's build adds to it` };
  }
  return { ...base, level: 'ok' };
}

// --- removing a tree ------------------------------------------------------------------

const sleeper = new Int32Array(new SharedArrayBuffer(4));
function pause(ms) {
  Atomics.wait(sleeper, 0, 0, ms);
}

/** The extended-length form of an absolute Windows path, which no 260-character limit applies to. */
export function longForm(target) {
  const absolute = path.resolve(target);
  if (process.platform !== 'win32' || absolute.startsWith('\\\\?\\')) return absolute;
  return absolute.startsWith('\\\\') ? `\\\\?\\UNC\\${absolute.slice(2)}` : `\\\\?\\${absolute}`;
}

const RETRY = new Set(['EBUSY', 'EPERM', 'EACCES', 'ENOTEMPTY', 'EMFILE', 'ENFILE']);

/** Runs `act`, retrying the errors a briefly held file gives. Throws the last error. */
function patiently(act, attempts = 3) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return act();
    } catch (error) {
      if (error.code === 'ENOENT') return undefined;
      if (attempt >= attempts || !RETRY.has(error.code)) throw error;
      pause(60 * attempt);
    }
  }
}

/**
 * Deletes a folder and everything in it, as far as it can.
 *
 * It goes on past whatever it cannot delete (a file a process holds, a folder
 * a shell stands in) and removes the rest, so a held file costs that file and
 * not the tree around it. It works on extended-length paths on Windows, clears
 * a read-only flag, retries a briefly held file, and removes a link or
 * junction itself, never what it points to. Returns `removed`, and where
 * something stayed, how many entries and the first of them.
 */
export function clearTree(target) {
  const left = [];
  const visit = (entry) => {
    let stats;
    try {
      stats = fs.lstatSync(entry);
    } catch (error) {
      if (error.code === 'ENOENT') return;
      left.push({ path: entry, code: error.code });
      return;
    }
    try {
      if (stats.isSymbolicLink()) {
        // A junction or a directory link is removed as a folder, never entered.
        patiently(() => {
          try {
            fs.unlinkSync(entry);
          } catch (error) {
            if (error.code === 'ENOENT') return;
            fs.rmdirSync(entry);
          }
        });
        return;
      }
      if (stats.isDirectory()) {
        let names = [];
        try {
          names = fs.readdirSync(entry);
        } catch (error) {
          if (error.code !== 'ENOENT') left.push({ path: entry, code: error.code });
        }
        const before = left.length;
        for (const name of names) visit(path.join(entry, name));
        // A child stayed, so the folder cannot go: no retrying it, level by level.
        if (left.length > before) return;
        patiently(() => fs.rmdirSync(entry));
        return;
      }
      patiently(() => {
        try {
          fs.unlinkSync(entry);
        } catch (error) {
          if (error.code !== 'EPERM' && error.code !== 'EACCES') throw error;
          fs.chmodSync(entry, 0o666);
          fs.unlinkSync(entry);
        }
      });
    } catch (error) {
      if (error.code !== 'ENOENT') left.push({ path: entry, code: error.code });
    }
  };
  const root = longForm(target);
  visit(root);
  const removed = !fs.existsSync(root);
  const shown = (entry) => entry.replace(/^\\\\\?\\(UNC\\)?/, (_, unc) => (unc ? '\\\\' : ''));
  // Children are visited before their folder, so the first entry left is the deepest.
  return removed
    ? { removed: true, left: 0 }
    : { removed: false, left: Math.max(left.length, 1), first: shown(left[0]?.path ?? root), code: left[0]?.code ?? null };
}

// --- disk use -------------------------------------------------------------------------

/**
 * The bytes a tree holds, links not followed. A walk that passes `deadline`
 * (a time in ms) stops there and says `partial`, so a status board never waits
 * long on a large build directory.
 */
export function treeSize(dir, deadline = Infinity) {
  let bytes = 0;
  let partial = false;
  const stack = [longForm(dir)];
  while (stack.length > 0) {
    if (Date.now() > deadline) {
      partial = true;
      break;
    }
    const entry = stack.pop();
    let names;
    try {
      names = fs.readdirSync(entry, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const name of names) {
      const full = path.join(entry, name.name);
      if (name.isSymbolicLink()) continue;
      if (name.isDirectory()) stack.push(full);
      else {
        try {
          bytes += fs.lstatSync(full).size;
        } catch {
          // Gone or held: not counted.
        }
      }
    }
  }
  return { bytes, gb: gb(bytes), partial };
}

// --- drive letters ----------------------------------------------------------------------

let lettersCache = null;

/** The drive letters `subst` maps, as `{ letter: 'X:', target }`; none off Windows. */
export function driveLetters({ fresh = false } = {}) {
  if (!windowsLike()) return [];
  if (lettersCache && !fresh) return lettersCache;
  const answer = windowsTool('subst', []);
  lettersCache = answer.stdout.split(/\r?\n/).map((line) => /^\s*([A-Za-z]):\\?:?\s*=>\s*(.+?)\s*$/.exec(line))
    .filter(Boolean)
    .map((match) => ({ letter: `${match[1].toUpperCase()}:`, target: match[2].replace(/^\\\?\?\\(UNC\\)?/, (_, unc) => (unc ? '\\\\' : '')) }));
  return lettersCache;
}

/**
 * A path as the file system names it, so a short 8.3 form and its long form
 * compare equal. A path that does not exist resolves through its nearest
 * existing ancestor.
 */
export function actual(value) {
  let at = path.resolve(value);
  const rest = [];
  for (;;) {
    try {
      return path.join(fs.realpathSync.native(at), ...rest);
    } catch {
      const up = path.dirname(at);
      if (up === at) return path.resolve(value);
      rest.unshift(path.basename(at));
      at = up;
    }
  }
}

/** Removes the letters that point into any of `dirs`. Returns `{ released, failed }`. */
export function releaseLettersInto(dirs) {
  const released = [];
  const failed = [];
  for (const item of driveLetters({ fresh: true })) {
    const target = actual(item.target);
    if (!dirs.some((dir) => within(item.target, dir) || within(target, actual(dir)))) continue;
    const answer = windowsTool('subst', [item.letter, '/D']);
    (answer.ok ? released : failed).push(item);
  }
  if (released.length > 0) lettersCache = null;
  return { released, failed };
}

/** A path on a mapped letter as the folder it maps; any other path as it is. */
export function unmapped(value) {
  const match = /^([A-Za-z]:)(.*)$/s.exec(String(value ?? ''));
  if (!match || !windowsLike()) return value;
  const hit = driveLetters().find((item) => item.letter === match[1].toUpperCase());
  return hit ? path.join(hit.target, match[2].replace(/^[\\/]+/, '')) : value;
}

// --- long paths ---------------------------------------------------------------------------

/** Whether Windows long paths are on: true, false, or null where it cannot be read. Null off Windows. */
export function longPathsEnabled() {
  if (!windowsLike()) return null;
  const answer = windowsTool('reg', ['query', 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\FileSystem', '/v', 'LongPathsEnabled']);
  if (!answer.ok) return /unable to find/i.test(answer.stderr + answer.stdout) ? false : null;
  const value = /LongPathsEnabled\s+REG_DWORD\s+0x([0-9a-f]+)/i.exec(answer.stdout);
  return value ? parseInt(value[1], 16) !== 0 : null;
}
