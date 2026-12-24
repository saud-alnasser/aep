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
import os from 'node:os';
import { familyOf, programs } from './footprint.mjs';

export const GB = 1024 ** 3;

/** The defaults for the settings `settings.md` may give. */
export const DEFAULTS = { floor: 50, warn: 100, builders: 1, longPaths: 'warn', trimAfter: 6, output: 100 };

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

/** Windows and macOS compare paths without case; Linux does not. */
const CASELESS = process.platform === 'win32' || process.platform === 'darwin';

function key(value) {
  const at = path.resolve(value).replace(/\\/g, '/').replace(/\/+$/, '');
  return CASELESS ? at.toLowerCase() : at;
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
      message: `${where}, below disk-floor ${limits.floor} GB, so AEP makes no new worktree. Free space first: aep status removes what finished efforts left. Or lower disk-floor in your .aep/settings.local.md, or ~/.aep/settings.md (AEP_DISK_FLOOR for this machine)`,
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

/** A path without its extended-length prefix: `\\?\C:\x` is `C:\x`, `\\?\UNC\host\share` is `\\host\share`. */
export function shortForm(target) {
  if (target.startsWith('\\\\?\\UNC\\')) return `\\\\${target.slice(8)}`;
  return target.startsWith('\\\\?\\') ? target.slice(4) : target;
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
export function treeSize(dir, deadline = Infinity, known = null) {
  let bytes = 0;
  let partial = false;
  const stack = [longForm(dir)];
  // Most files of a Cargo target are incremental caches, and one changes only
  // with its folder's time, so one measured before is not read again.
  const cachesIn = (at) => {
    const before = known[at] ?? {};
    const now = {};
    for (const item of fs.readdirSync(at, { withFileTypes: true })) {
      if (!item.isDirectory()) continue;
      const cache = path.join(at, item.name);
      const when = Math.round(mtime(cache));
      let size = before[item.name]?.[0] === when ? before[item.name][1] : null;
      if (size === null) {
        const read = treeSize(cache, deadline);
        size = read.bytes;
        if (read.partial) partial = true;
      }
      if (!partial) now[item.name] = [when, size];
      bytes += size;
      if (partial) break;
    }
    // Cut short, what was measured before still stands for the next time.
    known[at] = partial ? { ...before, ...now } : now;
  };
  while (stack.length > 0) {
    if (Date.now() > deadline) {
      partial = true;
      break;
    }
    const entry = stack.pop();
    let names;
    try {
      if (known && path.basename(entry) === 'incremental' && isProfile(listedNames(path.dirname(entry)))) {
        cachesIn(entry);
        continue;
      }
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

// --- what a tree reaches outside itself -------------------------------------------------

/** The first line of a cache folder's `CACHEDIR.TAG`, per the Cache Directory Tagging Specification. */
export const CACHEDIR_SIGNATURE = 'Signature: 8a477f597d28d172789f06886806bc55';

/** How deep the walk for links goes, and the folders it never enters. */
const REACH_DEPTH = 6;
const REACH_SKIP = new Set(['.git', 'node_modules']);

/** The folders a Cargo config's text builds into: `build.target-dir`, and `build.build-dir`, which Cargo may keep apart from it. */
export function cargoTargetDirs(text) {
  const out = [];
  let inBuild = false;
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim();
    const table = /^\[([^\]]+)\]$/.exec(line);
    if (table) {
      inBuild = table[1].trim() === 'build';
      continue;
    }
    const set = /^(build\.)?(?:target|build)-dir\s*=\s*(?:'([^']*)'|"((?:[^"\\]|\\.)*)")/.exec(line);
    if (set && (inBuild || set[1])) {
      try {
        out.push(set[2] ?? JSON.parse(`"${set[3]}"`));
      } catch {
        // Not a path anyone can read.
      }
    }
  }
  // Only the workspace's own root can be filled in here; the cache every project shares is nobody's.
  return out.map((dir) => dir.replaceAll('{workspace-root}', '.')).filter((dir) => dir && !/[{}]/.test(dir));
}

function isDir(at) {
  try {
    return fs.statSync(longForm(at)).isDirectory();
  } catch {
    return false;
  }
}

/**
 * The folders outside `dir` that it reaches: through a link (a symlink or a
 * junction) a few levels down, and through Cargo's `build.target-dir` in its
 * own `.cargo/`. The walk enters no link, no `.git` or `node_modules`, no
 * cache-tagged folder and no nested checkout. A link to a file is not a
 * folder it reaches. Returns `{ targets: [{ path, via }], partial }`, `via`
 * being where in `dir` the reach starts.
 */
export function reachOf(dir, { deadline = Infinity } = {}) {
  const root = path.resolve(dir);
  const home = actual(root);
  const found = new Map();
  const add = (target, via) => {
    const real = actual(target);
    if (within(real, home) || !isDir(real)) return;
    if (!found.has(key(real))) found.set(key(real), { path: real, via });
  };
  let partial = false;
  const stack = [[root, 0]];
  while (stack.length > 0) {
    if (Date.now() > deadline) {
      partial = true;
      break;
    }
    const [at, depth] = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(longForm(at), { withFileTypes: true });
    } catch {
      continue;
    }
    // A nested checkout is judged as its own; a cache folder holds no link of ours.
    if (depth > 0 && entries.some((entry) => entry.name === '.git' || entry.name === 'CACHEDIR.TAG')) continue;
    for (const entry of entries) {
      const full = path.join(at, entry.name);
      if (entry.isSymbolicLink()) {
        try {
          add(shortForm(fs.realpathSync.native(longForm(full))), path.relative(root, full).split(path.sep).join('/'));
        } catch {
          // A dangling link reaches nothing.
        }
      } else if (entry.isDirectory() && !REACH_SKIP.has(entry.name) && depth + 1 < REACH_DEPTH) {
        stack.push([full, depth + 1]);
      }
    }
  }
  // Cargo reads `.cargo/config` before `.cargo/config.toml` where both are there.
  for (const name of ['config', 'config.toml']) {
    let text;
    try {
      text = fs.readFileSync(path.join(root, '.cargo', name), 'utf8');
    } catch {
      continue;
    }
    for (const set of cargoTargetDirs(text)) add(path.resolve(root, set), `.cargo/${name}`);
    break;
  }
  return { targets: [...found.values()], partial };
}

/**
 * What a folder says about whose it is: `owner`, the checkout a small dot-file
 * at its top names as one absolute path (as a build tool that redirects a
 * worktree's output may write), and `cache`, whether it carries a
 * `CACHEDIR.TAG`.
 */
export function marksOf(dir) {
  let owner = null;
  let cache = false;
  let entries = [];
  try {
    entries = fs.readdirSync(longForm(dir), { withFileTypes: true });
  } catch {
    return { owner, cache };
  }
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const file = path.join(dir, entry.name);
    if (entry.name === 'CACHEDIR.TAG') {
      try {
        cache = fs.readFileSync(longForm(file), 'utf8').startsWith(CACHEDIR_SIGNATURE);
      } catch {
        // Unreadable is untagged.
      }
      continue;
    }
    if (owner || !entry.name.startsWith('.')) continue;
    try {
      if (fs.statSync(longForm(file)).size > 1024) continue;
      const text = fs.readFileSync(longForm(file), 'utf8').trim();
      // A whole absolute path: on Windows a drive or a share, never a bare `\x`.
      const whole = process.platform === 'win32' ? /^([A-Za-z]:[\\/]|[\\/]{2}[^\\/])/.test(text) : path.isAbsolute(text);
      if (!/[\r\n]/.test(text) && whole) owner = text;
    } catch {
      // Unreadable names no owner.
    }
  }
  return { owner, cache };
}

/**
 * Whether `target`, which the worktree at `tree` reaches, may be deleted with
 * it, as `{ owned, reason }`. `checkouts` are the repository's other live
 * checkouts and `reached` what they reach; `fence` lists folders never to
 * delete in or around, `protect` folders never to delete or hold. Never a
 * root, never anything holding or inside a checkout or a fenced folder, never a
 * protected folder or anything holding one, never a folder with a `.git`, never one
 * another checkout reaches or that holds what one reaches. Then `proven`
 * (AEP judged it owned before) suffices; otherwise it must be marked as this
 * worktree's: an owner file naming it, a cache tag, or its name.
 */
export function judgeTarget(target, tree, { checkouts = [], reached = [], fence = [], protect = [], proven = false } = {}) {
  const at = actual(target);
  const no = (reason) => ({ owned: false, reason });
  if (path.parse(at).root === at || path.dirname(at) === at) return no('it is a drive root');
  for (const place of [tree, ...checkouts]) {
    if (within(at, place) || within(place, at) || within(at, actual(place)) || within(actual(place), at)) return no(`it ${within(at, actual(place)) ? 'lies in' : 'holds'} the checkout ${place}`);
  }
  for (const place of fence.filter(Boolean)) {
    if (within(at, actual(place)) || within(actual(place), at)) return no(`it ${within(at, actual(place)) ? 'lies in' : 'holds'} ${place}`);
  }
  for (const place of protect.filter(Boolean)) {
    if (within(actual(place), at)) return no(`it ${same(actual(place), at) ? 'is' : 'holds'} ${place}`);
  }
  if (fs.existsSync(path.join(at, '.git'))) return no('it holds a .git, so it is a checkout');
  const clone = checkoutAbove(at);
  if (clone) return no(`it lies in the checkout ${clone}`);
  const shared = reached.find((other) => within(actual(other), at));
  if (shared) return no(`another live checkout reaches ${same(shared, at) ? 'it' : shared}`);
  if (proven) return { owned: true, reason: 'judged this worktree\'s when its removal began' };
  const marks = marksOf(at);
  if (marks.owner && !same(marks.owner, tree)) return no(`its owner file names ${marks.owner}`);
  if (marks.owner) return { owned: true, reason: 'its owner file names this worktree' };
  if (marks.cache) return { owned: true, reason: 'it carries a CACHEDIR.TAG' };
  if (same(path.basename(at), path.basename(path.resolve(tree)))) return { owned: true, reason: 'it is named for this worktree' };
  return no('nothing marks it as this worktree\'s build output (an owner file naming the worktree, a CACHEDIR.TAG, or the worktree\'s name)');
}

function same(a, b) {
  return key(a) === key(b);
}

/**
 * The nearest folder above `at` holding a `.git`, the drive root included, or
 * null: a checkout it lies in. A home folder kept in git (its dotfiles) is not
 * a checkout a build writes into, and is passed over.
 */
function checkoutAbove(at) {
  const home = key(os.homedir());
  for (let up = path.dirname(path.resolve(at)); ; up = path.dirname(up)) {
    if (key(up) !== home && fs.existsSync(path.join(up, '.git'))) return up;
    if (path.dirname(up) === up) return null;
  }
}

// --- trimming Cargo's output ----------------------------------------------------------
//
// Cargo never deletes what it superseded: each change to a crate leaves the
// old executable, library and debug file beside the new one in `deps`, and
// each incremental cache it stops using stays. A running effort's target grows
// without bound, so AEP trims it: only executables and their debug files,
// never a library, never anything newer than the cut-off. One whose build
// record (`.fingerprint/<package>-<hash>`) is gone Cargo can never use again,
// so it goes even while a build runs, as an old cache does: the efforts that
// build all day are the ones that grow. An older copy that still has its record
// may be the one a test run is about to start, however old it is: such a run writes
// nothing first. So it goes only where no running program may work in this
// target, and the newest copy of a name never does. Copies are one
// executable's only where their dep-info (`<name>-<hash>.d`) names the same
// crate root, and their records the same package: two crates' `tests/integration.rs`
// share a name, and both stay. One without dep-info is never trimmed.

/** A profile a build wrote to within this long may have one running, so its older copies stay. */
export const TRIM_QUIET_MS = 10 * 60 * 1000;

/** A Cargo output's name with its 16-hex-digit hash taken out: its copies share it. */
const HASHED = /^(.+)-[0-9a-f]{16}((?:\.[A-Za-z0-9]+)?)$/;

/**
 * What a trim may take from `deps`: executables (test and bench binaries
 * among them) and their debug files, which nothing links against. Libraries
 * (`.rlib`, `.rmeta`, `.dll`, `.so`, `.dylib`) are never trimmed: two that
 * share a name are often both current, as two versions of one crate are.
 */
const TRIMMED = new Set(['', '.exe', '.pdb', '.dwp']);

function mtime(at) {
  try {
    return fs.statSync(longForm(at)).mtimeMs;
  } catch {
    return 0;
  }
}

/**
 * Whether a folder holding `names` is a Cargo profile: `deps` and
 * `.fingerprint` up to Cargo 1.99, and a build lock from 1.100, which keeps
 * each unit's outputs and record together in `build/<package>/<hash>/`.
 */
const isProfile = (names) => (names.includes('deps') && names.includes('.fingerprint')) || names.includes('.cargo-build-lock');

/** The profile folders of a Cargo target, at its top or under a target triple. */
export function cargoProfiles(target) {
  const out = [];
  const look = (dir, depth) => {
    let entries;
    try {
      entries = fs.readdirSync(longForm(dir), { withFileTypes: true });
    } catch {
      return;
    }
    const names = new Set(entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name));
    if (isProfile(entries.map((entry) => entry.name))) {
      out.push(dir);
      return;
    }
    if (depth >= 2) return;
    for (const name of names) if (!name.startsWith('.') && !['build', 'incremental', 'examples'].includes(name)) look(path.join(dir, name), depth + 1);
  };
  look(path.resolve(target), 0);
  return out;
}

/**
 * Trims what Cargo no longer uses in the target at `target`, where it was last
 * written before `hours` ago: in each profile's `deps`, every executable or
 * debug file whose build record is gone, and every copy but the newest of its
 * package, kind and crate root; in `incremental`, every cache. A profile written
 * to in the last ten minutes, or whose target a running program may build or
 * test in, keeps every copy that has its record. Returns `{ bytes, files, busy }`,
 * where `busy` names each such profile. `dryRun` only counts.
 */
export function trimCargo(target, { hours, now = Date.now(), dryRun = false } = {}) {
  const out = { bytes: 0, files: 0, busy: [] };
  if (!(hours > 0)) return out;
  const cutoff = now - hours * 3600 * 1000;
  for (const profile of cargoProfiles(target)) {
    // A build writes into deps and incremental as it goes: the newest of
    // them, and of the profile's folders, says whether one may be running.
    const listed = (dir) => {
      try {
        return fs.readdirSync(longForm(dir), { withFileTypes: true }).map((entry) => {
          const file = path.join(dir, entry.name);
          let stats = null;
          try {
            stats = fs.statSync(longForm(file));
          } catch {
            // Gone since it was listed.
          }
          return { entry, file, stats };
        }).filter((item) => item.stats);
      } catch {
        return [];
      }
    };
    const deps = listed(path.join(profile, 'deps'));
    // From Cargo 1.100 on: what each unit made, and when it was last started.
    const units = folders(path.join(profile, 'build')).flatMap((dir) => folders(dir)).filter((dir) => /^[0-9a-f]{16}$/.test(path.basename(dir)))
      .flatMap((dir) => {
        const started = path.join(dir, 'fingerprint', 'invoked.timestamp');
        const when = mtime(started);
        return when ? [{ file: started, stats: { mtimeMs: when } }, ...listed(path.join(dir, 'out'))] : [];
      });
    const caches = listed(path.join(profile, 'incremental')).filter((item) => item.entry.isDirectory());
    // A loop, not a spread: a large deps folder holds more entries than a call takes arguments.
    let recent = 0;
    for (const name of ['.', 'deps', '.fingerprint', 'build', 'incremental']) recent = Math.max(recent, mtime(path.join(profile, name)));
    for (const item of [...deps, ...units, ...caches]) recent = Math.max(recent, item.stats.mtimeMs);
    const busy = now - recent < TRIM_QUIET_MS;
    const take = ({ file, size }) => {
      try {
        if (!dryRun) fs.unlinkSync(longForm(file));
        out.bytes += size;
        out.files += 1;
      } catch {
        // Held by a process, or gone: the next trim takes it.
      }
    };
    const outputs = deps.flatMap(({ entry, file, stats }) => {
      const match = entry.isFile() ? HASHED.exec(entry.name) : null;
      if (!match || !TRIMMED.has(match[2].toLowerCase())) return [];
      return [{ file, size: stats.size, when: stats.mtimeMs, name: match[1], extension: match[2], hash: entry.name.slice(match[1].length + 1).slice(0, 16) }];
    });
    const together = units.flatMap(({ entry, file, stats }) => {
      const extension = path.extname(file);
      if (!entry?.isFile() || !TRIMMED.has(extension.toLowerCase())) return [];
      // Its name may carry the hash or not.
      const unit = path.resolve(path.dirname(file), '..');
      return [{ file, size: stats.size, when: stats.mtimeMs, name: path.basename(file, extension).replace(/-[0-9a-f]{16}$/, ''), extension, unit: path.join(unit, 'fingerprint'), from: path.basename(path.dirname(unit)) }];
    });
    // Read only where the newest output has its record: a Cargo that names its
    // records another way would make every file look like one without.
    const records = new Map(listedNames(path.join(profile, '.fingerprint')).map((name) => [name.slice(-16), name]));
    const newest = outputs.reduce((best, item) => (best && best.when >= item.when ? best : item), null);
    const useless = newest && records.has(newest.hash) ? outputs.filter((item) => item.when < cutoff && !records.has(item.hash)) : [];
    useless.forEach(take);
    const groups = new Map();
    for (const item of busy ? [] : [...outputs.filter((one) => !useless.includes(one)), ...together]) {
      const root = crateRoot(`${item.file.slice(0, item.file.length - item.extension.length)}.d`);
      if (!root) continue;
      // The record says whose it is and what kind: a program, or its tests. A
      // build script's program is one build's in several copies, so it stays.
      const record = records.get(item.hash);
      const kind = listedNames(item.unit ?? path.join(profile, '.fingerprint', record ?? '-')).find((one) => one.endsWith('.json')) ?? '';
      if (kind.startsWith('build-script')) continue;
      const name = [item.from ?? record?.slice(0, -17) ?? '', kind, `${item.name}${item.extension}`, root].join('\0');
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name).push(item);
    }
    const older = [...groups.values()].flatMap((copies) => copies.sort((a, b) => b.when - a.when).slice(1).filter((copy) => copy.when < cutoff));
    // Looked at last, just before they go, since a run may start at any time.
    if (busy || (older.length && buildingIn(target))) out.busy.push(profile);
    else older.forEach(take);
    for (const { file: dir, stats } of caches) {
      if (stats.mtimeMs >= cutoff) continue;
      const size = treeSize(dir).bytes;
      if (dryRun || clearCache(dir, cutoff)) {
        out.bytes += size;
        out.files += 1;
      }
    }
  }
  return out;
}

/** A command's program where it builds or tests Rust, spaces in its path or not. */
const BUILDER = /^\s*(?:"(?:[^"]*\/)?|(?:[^"\s]*\/)?|(?:[a-z]:)?\/[^"]*?\/)(cargo(?:-[\w-]+)?|rustc|rustdoc|nextest|cross|miri)(?:\.exe)?(?=["\s]|$)/;
/** Where a compiler writes to. */
const WRITES_TO = /--out-dir[ =]"?((?:[a-z]:)?\/[^"]*?)(?:"|\s|$)/i;
/** A program Cargo built to run itself: a test, or a build script. */
const BUILT_BY_CARGO = /\/deps\/[^/]+-[0-9a-f]{16}(?:\.exe)?$|\/build\/.+\/(?:out\/[^/]+|build[-_]script[^/]*)$/i;
const forward = (text) => String(text ?? '').replace(/[\\/]+/g, '/');

/**
 * Whether something may build or test in the target at `target` now, by the
 * programs running: one that names it, or a Cargo that shows no other place it
 * works in. True where the machine will not say.
 *
 * A Cargo works in one target. Which one shows in what it started: a compiler's
 * `--out-dir`, or a program that lies in a target. Its own arguments, such as a
 * manifest's path, prove nothing.
 */
function buildingIn(target) {
  let running = null;
  try {
    running = programs();
  } catch {
    // As one that will not say.
  }
  if (!Array.isArray(running)) return true;
  const plain = (text) => forward(text).toLowerCase();
  const places = [...new Set([target, actual(target)].filter(Boolean).map((dir) => `${plain(path.resolve(dir))}/`))];
  const here = (text) => places.some((place) => `${plain(text)}/`.includes(place));
  if (running.some((item) => here(item.command) || here(item.exe))) return true;
  const named = (item) => BUILDER.exec(plain(item.command))?.[1] ?? BUILDER.exec(`"${plain(item.exe)}"`)?.[1] ?? null;
  const typed = (item) => /^\s*(?:"([^"]+)"|(\S+))/.exec(forward(item.command))?.slice(1).find(Boolean) ?? '';
  const elsewhere = (item) => {
    const writes = WRITES_TO.exec(forward(item.command));
    if (writes) return !here(actual(writes[1]));
    // A compiler's wrapper may lie in a target of its own.
    if (named(item) || /[\s"/](?:rustc|rustdoc|clippy-driver)(?:\.exe)?(?:["\s]|$)/i.test(forward(item.command))) return false;
    const from = item.exe ?? (path.isAbsolute(typed(item)) ? typed(item) : item.cwd && typed(item).includes('/') ? path.resolve(item.cwd, typed(item)) : null);
    // Only what `cargo run` starts is named from the folder it was run in, and Cargo is done by then.
    if (!from) return /^(?:[^/:]+\/)+(?:debug|release)\/(?:examples\/)?[^/]+$/.test(typed(item));
    return (BUILT_BY_CARGO.test(forward(from)) || inTarget(from)) && !here(actual(from));
  };
  return running.filter(named).some((item) => {
    // A watcher only starts a Cargo, which is judged itself; so does the Cargo that started the watcher.
    if (named(item) === 'cargo-watch') return false;
    const family = familyOf(item, running);
    return !family.some(elsewhere) && !(named(item) === 'cargo' && family.some((one) => named(one) === 'cargo-watch'));
  });
}

/** Whether a program's file lies in a Cargo target, by the files Cargo keeps in one. */
function inTarget(file) {
  let dir = path.dirname(path.resolve(file));
  for (let up = 0; up < 8 && path.dirname(dir) !== dir; up += 1, dir = path.dirname(dir)) {
    if (['.rustc_info.json', '.cargo-lock', '.cargo-build-lock'].some((name) => fs.existsSync(longForm(path.join(dir, name))))) return true;
  }
  return false;
}

/** The folders in `dir`, by full path. */
function folders(dir) {
  try {
    return fs.readdirSync(longForm(dir), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => path.join(dir, entry.name));
  } catch {
    return [];
  }
}

function listedNames(dir) {
  try {
    return fs.readdirSync(longForm(dir));
  } catch {
    return [];
  }
}

/**
 * Deletes one incremental cache, taken out of the compiler's sight first and
 * whole, so a build that starts now makes a new one and never reads half of
 * this. One a build has just begun to use, or holds a file of, stays.
 */
function clearCache(dir, cutoff) {
  const aside = dir.endsWith(ASIDE) ? dir : `${dir}${ASIDE}`;
  try {
    if (mtime(dir) >= cutoff) return false;
    if (aside !== dir) fs.renameSync(longForm(dir), longForm(aside));
  } catch {
    return false;
  }
  return clearTree(aside).removed;
}

/** The end of a cache's name while it is deleted; one a crash left goes with the next trim. */
const ASIDE = '.aep-trim';

/**
 * The crate root a Cargo dep-info file names: the first dependency after its
 * output path, spaces escaped as `\ `. Null where it cannot be read.
 */
function crateRoot(file) {
  let line;
  try {
    line = fs.readFileSync(longForm(file), 'utf8').split(/\r?\n/, 1)[0];
  } catch {
    return null;
  }
  const at = line.indexOf(': ');
  const first = at < 0 ? null : /^\s*((?:\\ |[^\s])+)/.exec(line.slice(at + 2));
  return first ? key(first[1].replace(/\\ /g, ' ')) : null;
}

// --- folders made at a drive root for a repository's efforts ------------------------

/** A drive root's own folders, never a build's. */
const SYSTEM_DIRS = new Set(['windows', 'program files', 'program files (x86)', 'programdata', 'users', 'documents and settings', 'system volume information', 'recovery', 'perflogs', 'boot', 'efi', 'config.msi', 'msocache', 'onedrivetemp', 'intel', 'amd', 'nvidia', 'drivers', 'inetpub', 'xboxgames']);
const SCAN_DEPTH = 3;
const SCAN_ENTRIES = 64;

/**
 * The folders at the top of `root` made for a repository's efforts: not a
 * system folder, not one that is or holds a path in `keep`, and holding within
 * three levels a folder named in `names` (its efforts and worktrees) or an
 * owner file naming a path in `owners` (its checkouts). Another project's
 * folders, and the human's own, carry neither. Reads at most 64 entries a
 * folder, within `deadline`. Returns `{ path, mark }`, the mark being what tied it.
 */
export function madeFor(root, { keep = [], names = new Set(), owners = [], deadline = Infinity } = {}) {
  let entries = [];
  try {
    entries = fs.readdirSync(root, { withFileTypes: true });
  } catch {
    return [];
  }
  const kept = (at) => keep.some((item) => within(item, at));
  const markIn = (dir, depth) => {
    if (Date.now() > deadline) return null;
    let list = [];
    try {
      list = fs.readdirSync(dir, { withFileTypes: true }).slice(0, SCAN_ENTRIES);
    } catch {
      return null;
    }
    const named = list.find((entry) => entry.isDirectory() && names.has(entry.name.toLowerCase()));
    if (named) return path.join(dir, named.name);
    const owner = list.some((entry) => entry.isFile() && entry.name.startsWith('.')) ? marksOf(dir).owner : null;
    if (owner && owners.some((place) => within(owner, place))) return dir;
    if (depth >= SCAN_DEPTH) return null;
    for (const entry of list) {
      if (!entry.isDirectory() || entry.isSymbolicLink()) continue;
      const found = markIn(path.join(dir, entry.name), depth + 1);
      if (found) return found;
    }
    return null;
  };
  const out = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.isSymbolicLink() || entry.name.startsWith('$') || entry.name.startsWith('.') || SYSTEM_DIRS.has(entry.name.toLowerCase())) continue;
    const at = path.join(root, entry.name);
    if (kept(at)) continue;
    const mark = markIn(at, 1);
    if (mark) out.push({ path: at, mark });
  }
  return out;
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

/** Whether Windows long paths are on: true, false, or null where it cannot be read. Null off Windows. Read once a run: only a person changes it. */
export function longPathsEnabled() {
  if (!windowsLike()) return null;
  if (longPathsSaid === undefined) longPathsSaid = readLongPaths();
  return longPathsSaid;
}

let longPathsSaid;
function readLongPaths() {
  const answer = windowsTool('reg', ['query', 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\FileSystem', '/v', 'LongPathsEnabled']);
  if (!answer.ok) return /unable to find/i.test(answer.stderr + answer.stdout) ? false : null;
  const value = /LongPathsEnabled\s+REG_DWORD\s+0x([0-9a-f]+)/i.exec(answer.stdout);
  return value ? parseInt(value[1], 16) !== 0 : null;
}

/** Whether the folder holding `rel` is reached through a link. */
export function insideLink(repo, rel) {
  const folder = path.dirname(rel);
  return path.relative(fs.realpathSync(path.join(repo, folder)), path.join(fs.realpathSync(repo), folder)) !== '';
}

/** Where the link at `rel` leads, or null for anything else. Git checks a link out as its target's text where links are off. */
export function linkTarget(repo, rel) {
  const file = path.join(repo, rel);
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return null;
  if (stat.isSymbolicLink()) return path.resolve(path.dirname(file), fs.readlinkSync(file));
  if (!stat.isFile() || stat.size > 4096) return null;
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
  // One bare path, which git calls a link, or which is the one link that is
  // told without asking git: it answers nothing where it trusts no one here.
  if (!text.trim() || /\n./.test(text)) return null;
  const bare = /^(?:\.\.?\/)*AGENTS\.md$/.test(text);
  if (!bare && !String(spawnSync('git', ['ls-files', '-s', '--', rel], { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }).stdout ?? '').startsWith('120000 ')) return null;
  return path.resolve(path.dirname(file), text.trim());
}
