#!/usr/bin/env node
// The AEP command line. Every git and worktree step an effort takes goes
// through here, so the ordering rules live in one place: commit before remove,
// step out of a surface before removing it, every surface AEP makes under the
// main checkout's `.aep/worktrees/`.
//
//   node .aep/scripts/aep.mjs status [--json] [--repos <dir>] [--clear]
//   node .aep/scripts/aep.mjs open <slug|effort> [--number <n>] [--vision <v>|none] [--on <effort>] [--issue] [--ask]
//   node .aep/scripts/aep.mjs close <effort> [--stop <reason>] [--friction <line>]...
//   node .aep/scripts/aep.mjs land <effort> [--bypass <why>]
//   node .aep/scripts/aep.mjs gate [<effort>] [--when-ticked] [--limit <seconds>]
//   node .aep/scripts/aep.mjs footprint [<effort>] [--remove <id>,...|all | --keep <id> --why <why> | --not-mine <id>]
//   node .aep/scripts/aep.mjs review <effort> [--whole]
//   node .aep/scripts/aep.mjs builder <effort> [--release <name|all> [--discard]]
//   node .aep/scripts/aep.mjs fold <effort> [--body <file>] [--bypass <why>] | fold --vision <slug> | fold read [<file>|-]
//   node .aep/scripts/aep.mjs route <effort> [--role <role>] [--tier <tier>] [--level <level>] [--when <trigger>] [--escalate <why>] [--avoid <model>] [--failed <model>] [--reach <providers>] [--log]
//   node .aep/scripts/aep.mjs word <term> <meaning> [--source <link>] [--project <name>]
//   node .aep/scripts/aep.mjs bodies [--apply [<n>,...]] [--json]
//   node .aep/scripts/aep.mjs check [--root <tree>] [--json]
//   node .aep/scripts/aep.mjs usage [--project <dir>] [--since <date>] [--session <id>] [--json]
//
// open, close, land and gate print one JSON object carrying a `summary`; status
// prints a board and bodies a line per item, each JSON with --json; check
// prints a report; usage is `usage.mjs`'s. Every command is safe to run
// twice: a step already taken is reported, not taken again.
//
// git is the program it starts, apart from the repository's own `setup:`
// command, which it runs in a new surface because the repository asked for it,
// its `gate:` command, run through `gate.mjs` in the effort's worktree, each `cleanup` its `outside:` declares, run in the main checkout after
// worktrees go, each `trim` it declares, run there on a heartbeat's beat,
// the programs and containers an effort left running, which `footprint.mjs` lists, and ends where told to,
// `gh`, through `forge()` alone: `land` drives a GitHub pull request,
// `bodies` rewrites the open bodies, and `open` asks it for the highest issue
// number, and on Windows `subst` and `reg`, through `disk.mjs` alone.
// Elsewhere, where the tracker is on, it lists the forge steps for the run to
// take.
//
// A worktree costs disk, so AEP owns its lifetime: `open` and `builder` check
// free space before making one, `close` and `land` remove it with the drive
// letters into it and the build output it reached outside itself, and
// `status`, `open` and `close` sweep what an earlier run could not remove.
// After a command removed worktrees, the cleanups the repository declares for
// the folders it writes outside the checkout run once in the main checkout.

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { STANDING, noteStage, sessionVision, usualWord, visionThreads, EFFORT_CAPS, TIME_SAYS, spanOf, spanWords, timeWords, timesOf, workedOn, UNASKED_TOP, outsideFences, isMain, mainAep, OLD_SETTINGS, SETTINGS_FILE, aepFoldLast, escalateModel, rosterLimits, aepHome, capAskPlace, heartbeatOf, lastBeat, measuresOf, MODEL_TIERS, ROLES, effortStage, levelUp, providerReach, stageLabel, effortCap, effortCapNotice, effortRank, homeLine, homeReport, isModelTier, isRole, capOf, levelWithin, modelRoster, roleMinimum, tierRank, projectAgents, settingsOf, committedSettings, readerOf, roleLevel, roleTier, routeModel, rosterText, parseFold, parseFrontmatterBlock, readArtifact, renderFold, resolveAepRoot, stripLocal, withFold } from './contract.mjs';
import { amountBar, clock, colours, inMarkdown, nameOf, paint, stageStrip } from './style.mjs';
import { writeIndex } from './index.mjs';
import { effortOfBody } from './reconcile.mjs';
import { pagesOn, runChecks, renderReport } from './check.mjs';
import { moveHome, moveProject, showSettings } from './settings.mjs';
import { testsHere } from './tests.mjs';
import { rewrite, survey } from './upgrade.mjs';
import { carriedBy as broughtBy, clearCarried } from './carry.mjs';
import { beating, dropBeat, keepLog, readEnd, readPass, runGate, seenIn, writePass, treeKey } from './gate.mjs';
import { circleIn, endWait, nearTo, readWait, waitsOn, writeWait } from './waits.mjs';
import { incoming } from './incoming.mjs';
import { later, laterLines, noticeUsers, slowedAsk, slowedBy } from './later.mjs';
import { report } from './report.mjs';
import { goalAgain, readRun } from './runs.mjs';
import { NO_EFFORT, runningIn as programsRunningIn, alive, deleteFiles, endOne, footprintOf, forgetGone, namedIn, saidOf, say, settle } from './footprint.mjs';
import {
  DEFAULTS, LONG_PATHS_COMMAND, actual, clearTree, diskGate, diskLimits, driveLetters, judgeTarget, longPathsEnabled,
  gb as gbOf, madeFor, marksOf, reachOf, releaseLettersInto, treeSize, trimCargo, unmapped, windowsLike,
} from './disk.mjs';

// --- git ----------------------------------------------------------------------

class Stop extends Error {
  constructor(reason, extra = {}) {
    super(reason);
    this.extra = extra;
  }
}

/** What git said in this scope, by folder and words, or null outside one. */
let answers = null;
/** The checkout this command was run in, as git named it, or null. */
let topSaid = null;

/** Git's questions about refs, commits and settings: the same words give the same answer until something is written. */
function asksOnly(args) {
  const [command, ...rest] = args[0] === '-c' ? args.slice(2) : args;
  if (command === 'remote') return rest.length === 0;
  if (command === 'config') return rest.length === 1 || rest.join(' ') === '--list --null' || (rest.length === 2 && rest[0].startsWith('--type'));
  if (command === 'worktree') return rest[0] === 'list';
  // Two commits; the working tree is asked again.
  if (command === 'diff') return rest.some((word) => /^[^-].*\.\./.test(word)) || (!rest.includes('--') && rest.filter((word) => !word.startsWith('-')).length === 2 && rest.some((word) => /^[0-9a-f]{40}$/.test(word)));
  return ['grep', 'rev-parse', 'for-each-ref', 'cat-file', 'show', 'merge-base', 'rev-list', 'ls-tree', 'cherry', 'log'].includes(command) || (command === 'symbolic-ref' && rest.includes('--quiet'));
}

/**
 * Runs `work` with git asked each question once. Starting git costs more than
 * its answer, and a command asks the same few things for every effort. Any git
 * command that may write forgets what was said, and so do the end and `askAgain`.
 */
export function askingOnce(work) {
  const before = answers;
  answers = before ?? { said: new Map() };
  const end = () => { answers = before; };
  let out;
  try {
    out = work();
  } catch (error) {
    end();
    throw error;
  }
  if (typeof out?.then === 'function') return out.finally(end);
  end();
  return out;
}

/** The remotes and their settings, which only these commands change: no commit, fetch or push does. */
const SETS = new Set(['remote', 'config', 'init', 'clone']);

function git(cwd, args, options = {}) {
  if (!answers) return runGit(cwd, args, options);
  if (!asksOnly(args)) {
    try {
      return runGit(cwd, args, options);
    } finally {
      if (SETS.has(args[0])) answers.said.clear();
      else if (!['status', 'diff', 'ls-files', 'symbolic-ref', 'ls-remote', 'merge-tree'].includes(args[0])) askAgain();
    }
  }
  const key = JSON.stringify([cwd, args, options.input ?? null]);
  const known = answers.said.get(key);
  if (known && (options.allowFail || known.said !== null)) return known.said;
  const inConfig = options.allowFail ? fromConfig(cwd, args) : undefined;
  const said = inConfig === undefined ? runGit(cwd, args, options) : inConfig;
  const settled = SETS.has(args[0]) || (args[0] === 'rev-parse' && (args[1].startsWith('--show-') || (/\/HEAD$/.test(args[2] ?? '') && said && said !== args[2])));
  answers.said.set(key, { said, settled });
  return said;
}

/**
 * What `git remote` or `git config <key>` says, read from one listing of the whole
 * configuration: a command asks four or more of these, and each start of git costs more
 * than its answer. `undefined` where the listing does not settle it, so git is asked itself.
 */
function fromConfig(cwd, args) {
  const [command, ...rest] = args;
  const remotes = command === 'remote' && rest.length === 0;
  const plain = command === 'config' && rest.length === 1 && /^[\w-]+\.(?:[^=\n]*\.)?[\w-]+$/.test(rest[0]);
  const longPaths = command === 'config' && rest.join(' ') === '--type=bool core.longpaths';
  if (!remotes && !plain && !longPaths) return undefined;
  const listed = git(cwd, ['config', '--list', '--null'], { allowFail: true });
  if (listed === null) return undefined;
  const entries = listed.split('\0').filter(Boolean).map((entry) => {
    const at = entry.indexOf('\n');
    return at < 0 ? [entry, null] : [entry.slice(0, at), entry.slice(at + 1)];
  });
  if (remotes) {
    const keys = entries.flatMap(([key, value]) => { const [, name, part] = /^remote\.([^]+)\.([^.]+)$/.exec(key) ?? []; return name ? [{ name, part, value }] : []; });
    const named = new Set(keys.map(({ name }) => name));
    // One without an address, or with a name git refuses, is git's own to list.
    return [...named].every((name) => /^\w/.test(name) && keys.some((one) => one.name === name && one.part === 'url' && one.value)) ? [...named].sort((a, b) => (a < b ? -1 : 1)).join('\n') : undefined;
  }
  // A section and a name have no case, what stands between them has.
  const key = rest.at(-1).replace(/^[^.]+|[^.]+$/g, (part) => part.toLowerCase());
  const said = entries.filter(([name]) => name === key).at(-1);
  if (!said) return null;
  if (longPaths) return /^(?:true|false)$/.test(said[1] ?? '') ? said[1] : undefined;
  return said[1] === null ? undefined : said[1].replace(/\s+$/, '');
}

/** Drops what git said so far in this scope: after a wait, or a program that may have moved a ref, it is asked again. */
function askAgain() {
  if (!answers) return;
  for (const [key, { settled }] of answers.said) if (!settled) answers.said.delete(key);
}

/**
 * The git to ask. On Windows the one on the path is often a small program that
 * starts the real one, which costs a third more each time; where the real one
 * stands beside it, that is asked. Only for questions: what runs hooks, or
 * another program, wants the folders the small one adds to its path.
 */
let asked = null;
function gitToAsk() {
  if (asked) return asked;
  asked = 'git';
  if (process.platform !== 'win32') return asked;
  const first = String(process.env.PATH ?? '').split(';').map((dir) => dir.replace(/^"|"$/g, '')).find((dir) => dir && fs.existsSync(path.join(dir, 'git.exe')));
  if (first && path.basename(first).toLowerCase() === 'cmd') {
    asked = ['ucrt64', 'mingw64', 'clangarm64', 'mingw32'].map((dir) => path.join(first, '..', dir, 'bin', 'git.exe')).find((file) => fs.existsSync(file)) ?? asked;
  }
  return asked;
}

function runGit(cwd, args, { allowFail = false, quiet = false, timeout = 20000, input = null } = {}) {
  try {
    return execFileSync(asksOnly(args) ? gitToAsk() : 'git', args, {
      cwd,
      encoding: 'utf8',
      ...(input === null ? { stdio: ['ignore', 'pipe', 'pipe'] } : { input, stdio: ['pipe', 'pipe', 'pipe'] }),
      maxBuffer: 64 * 1024 * 1024,
      windowsHide: true,
      // quiet: a network call that must never stop on a credential prompt or hang.
      ...(quiet ? { timeout } : {}),
      env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', ...(quiet ? { GIT_TERMINAL_PROMPT: '0' } : {}) },
    }).replace(/\s+$/, '');
  } catch (error) {
    if (allowFail) return null;
    const detail = String(error.stderr ?? error.message).trim().split(/\r?\n/).slice(-3).join(' ');
    throw new Stop(`git ${args.join(' ')} failed: ${detail}`);
  }
}

/** Windows and macOS compare paths without case; Linux does not. */
const CASELESS = process.platform === 'win32' || process.platform === 'darwin';

function norm(value) {
  const at = path.resolve(value).replace(/\\/g, '/').replace(/\/+$/, '');
  return CASELESS ? at.toLowerCase() : at;
}

function same(a, b) {
  return norm(a) === norm(b);
}

/** True when `child` is `parent` or sits anywhere under it. */
function inside(child, parent) {
  const c = norm(child);
  const p = norm(parent);
  return c === p || c.startsWith(`${p}/`);
}

/** Every worktree of the repository, the main checkout first. */
export function worktreeList(repo) {
  const out = git(repo, ['worktree', 'list', '--porcelain'], { allowFail: true }) ?? '';
  const list = [];
  let current = null;
  for (const line of out.split(/\r?\n/)) {
    if (line.startsWith('worktree ')) {
      current = { path: path.resolve(line.slice(9).trim()), head: null, branch: null, detached: false, prunable: false };
      list.push(current);
    } else if (current && line.startsWith('HEAD ')) {
      current.head = line.slice(5).trim();
    } else if (current && line.startsWith('branch ')) {
      current.branch = line.slice(7).trim().replace(/^refs\/heads\//, '');
    } else if (current && line === 'detached') {
      current.detached = true;
    } else if (current && line.startsWith('prunable')) {
      current.prunable = true;
    }
  }
  return list;
}

function branchExists(repo, branch) {
  return git(repo, ['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`], { allowFail: true }) !== null;
}

function dirtyPaths(surface) {
  const out = git(surface, ['status', '--porcelain', '-z', '--untracked-files=all']) ?? '';
  const records = out.split('\0').filter(Boolean);
  const paths = [];
  for (let i = 0; i < records.length; i += 1) {
    const record = records[i];
    paths.push(record.slice(3));
    if (/[RC]/.test(record.slice(0, 2))) i += 1;
  }
  return paths.sort();
}

/** The clone's remotes, by name. */
function remotesOf(repo) {
  return (git(repo, ['remote'], { allowFail: true }) ?? '').split(/\r?\n/).filter(Boolean);
}

/**
 * The remote this clone shares work through, discovered and never assumed by
 * name. The first that answers: the only remote; the one the default branch's
 * likely names track, then the current branch; `remote.pushDefault`, then
 * `checkout.defaultRemote`; the one `gh repo set-default` resolved as the base
 * repository; the only remote with a `HEAD`. Null where none can be told.
 */
export function primaryRemote(repo) {
  const remotes = remotesOf(repo);
  if (remotes.length <= 1) return remotes[0] ?? null;
  const config = (key) => {
    const value = git(repo, ['config', key], { allowFail: true });
    return value && remotes.includes(value) ? value : null;
  };
  const current = git(repo, ['symbolic-ref', '--short', '-q', 'HEAD'], { allowFail: true });
  const configured = git(repo, ['config', 'init.defaultBranch'], { allowFail: true });
  for (const branch of [configured, 'main', 'master', current]) {
    const tracked = branch && config(`branch.${branch}.remote`);
    if (tracked) return tracked;
  }
  const chosen = config('remote.pushDefault') ?? config('checkout.defaultRemote');
  if (chosen) return chosen;
  const resolved = (git(repo, ['config', '--get-regexp', '^remote\\..*\\.gh-resolved$'], { allowFail: true }) ?? '')
    .split(/\r?\n/).map((line) => /^remote\.(.+)\.gh-resolved\s+base$/.exec(line)?.[1]).filter((name) => name && remotes.includes(name));
  if (resolved.length === 1) return resolved[0];
  const withHead = remotes.filter((name) => git(repo, ['rev-parse', '--verify', '--quiet', `refs/remotes/${name}/HEAD`], { allowFail: true }) !== null);
  return withHead.length === 1 ? withHead[0] : null;
}

/**
 * The default branch efforts start from, or null where none resolves: the
 * primary remote's `HEAD`, then `init.defaultBranch`, `main`, and `master`.
 */
export function resolveBase(repo) {
  const remote = primaryRemote(repo);
  // The list of branches says where a remote's HEAD points; where it does not name it, git is asked.
  const head = remote && (refsOf({ repo }).find(([whole]) => whole === `refs/remotes/${remote}/HEAD`)?.[3] || git(repo, ['rev-parse', '--abbrev-ref', `${remote}/HEAD`], { allowFail: true }));
  // Some git versions echo the symref back rather than failing when it is unset.
  if (head && head !== `${remote}/HEAD`) return head;
  const configured = git(repo, ['config', 'init.defaultBranch'], { allowFail: true });
  for (const candidate of [configured, 'main', 'master']) {
    if (candidate && git(repo, ['rev-parse', '--verify', '--quiet', `${candidate}^{commit}`], { allowFail: true }) !== null) {
      return candidate;
    }
  }
  return null;
}

/**
 * Where a page of this repository's default branch is read on its forge, for whoever has no
 * clone: a function from its path to its address, or null with no remote on a forge.
 */
export function forgePages(repo) {
  const remote = primaryRemote(repo);
  const url = remote && git(repo, ['remote', 'get-url', remote], { allowFail: true });
  // A sign-in written into the address stays here.
  const [, host, name] = /^(?:https?:\/\/(?:[^@/]*@)?|ssh:\/\/(?:[^@/]*@)?|[\w.-]+@)([\w-]+(?:\.[\w-]+)+)(?::\d+)?[:/](.+?)(?:\.git)?\/?$/.exec(url?.trim() ?? '') ?? [];
  const base = resolveBase(repo);
  // What is no plain path may hold a sign-in in a form of its own.
  if (!base || !/^[\w.~/-]+$/.test(name ?? '')) return null;
  const branch = base.startsWith(`${remote}/`) ? base.slice(remote.length + 1) : base;
  return (page) => `https://${host}/${name}${/gitlab/i.test(host) ? '/-' : ''}/blob/${branch}/${page}`;
}

/**
 * The one door to the forge: `gh`, or the Node script `AEP_GH` names, which is
 * how the suite stands a fake forge in. It never prompts, and gives up after
 * `timeout`. `missing` is true where no `gh` is installed.
 */
export function forge(cwd, args, { timeout = 60000, input = null } = {}) {
  const fake = process.env.AEP_GH;
  const result = spawnSync(fake ? process.execPath : 'gh', fake ? [fake, ...args] : args, {
    cwd,
    encoding: 'utf8',
    timeout,
    windowsHide: true,
    ...(input === null ? { stdio: ['ignore', 'pipe', 'pipe'] } : { input, stdio: ['pipe', 'pipe', 'pipe'] }),
    env: { ...process.env, GH_PROMPT_DISABLED: '1', GIT_TERMINAL_PROMPT: '0', NO_COLOR: '1' },
  });
  // Only a merge moves what git says here; the rest reads, or writes on the forge alone.
  if (args[1] === 'merge') askAgain();
  return {
    ok: result.status === 0,
    status: result.status,
    stdout: String(result.stdout ?? '').trim(),
    stderr: String(result.stderr ?? '').trim(),
    missing: result.error?.code === 'ENOENT',
    error: result.error ? (result.error.code ?? result.error.message) : null,
  };
}

/** A base without its remote's prefix: `upstream/main` is `main`. */
function baseName(base, repo) {
  if (!base) return null;
  const remote = remotesOf(repo).find((name) => base.startsWith(`${name}/`));
  return remote ? base.slice(remote.length + 1) : base;
}

// --- where things are -----------------------------------------------------------

/** The repository this run stands in, its main checkout, and where `.aep/` sits in both. */
export function locate(root) {
  // Where the command was run said it already, for the one just above `root`.
  const [repo, inner = ''] = topSaid && path.dirname(root) === path.resolve(topSaid) ? [topSaid] : git(path.dirname(root), ['rev-parse', '--show-toplevel', '--show-prefix']).split(/\r?\n/);
  const aepRel = `${inner}${path.basename(root)}`.replace(/\/+$/, '');
  // The same folder in the same words as everybody asks it by, so that it is asked once.
  const main = worktreeList(path.resolve(repo))[0]?.path ?? repo;
  return { repo: path.resolve(repo), main, aepRel, root };
}

function aepIn(tree, where) {
  return path.join(tree, ...where.aepRel.split('/'));
}

/** Where AEP makes an effort's surface: `.aep/worktrees/<effort>` in the main checkout. */
function surfaceFor(where, effort) {
  return path.join(aepIn(where.main, where), 'worktrees', effort);
}

function worktreesDir(where) {
  return path.join(aepIn(where.main, where), 'worktrees');
}

/** The effort directory a repository-relative path sits in, or null. */
export function effortOf(relative, prefix) {
  if (!relative.startsWith(prefix)) return null;
  const rest = relative.slice(prefix.length);
  const cut = rest.indexOf('/');
  return cut > 0 ? rest.slice(0, cut) : null;
}

// --- settings ---------------------------------------------------------------------

/** Who sets up a surface the runtime supplied. `auto` asks `RUNTIME_SETUP`. */
export const RUNTIME_SETUP_MODES = ['auto', 'aep', 'runtime'];

/**
 * `tracker`, `setup`, `outside` (the folders outside the checkout the
 * project writes, each `{ path, owner, cleanup, trim }`), `trimAfter` (hours before
 * superseded Cargo output is trimmed; 0 never), `outputWarn` (GB one effort may
 * use before it is named; 0 never), `stack`, `runtimeSetup`, `disk` (the floor and warning
 * mark in GB), `builders` (isolated builder worktrees per effort) and
 * `longPaths` (`warn` or `required`), from the settings files `settingsOf`
 * reads in order.
 */
export function readSettings(root, { shared = false } = {}) {
  const { fields } = settingsOf(root, { shared });
  const tracker = ['github', 'gitlab'].includes(fields.tracker) ? fields.tracker : 'none';
  const setup = typeof fields.setup === 'string' ? fields.setup.trim() : '';
  const text = (value) => (typeof value === 'string' ? value.trim() : '');
  const outside = (Array.isArray(fields.outside) ? fields.outside : []).filter((item) => item && typeof item === 'object' && !Array.isArray(item))
    .map((item) => ({ path: text(item.path), owner: text(item.owner), cleanup: text(item.cleanup), trim: text(item.trim) }));
  const output = Number(fields['output-warn']);
  const trimAfter = Number(fields['trim-after']);
  const stack = fields.stack === true || fields.stack === 'true';
  const runtimeSetup = RUNTIME_SETUP_MODES.includes(fields['runtime-setup']) ? fields['runtime-setup'] : 'auto';
  const builders = Number(fields['builder-worktrees']);
  return {
    tracker, setup, outside, stack, runtimeSetup,
    trimAfter: fields['trim-after'] !== undefined && Number.isFinite(trimAfter) && trimAfter >= 0 ? trimAfter : DEFAULTS.trimAfter,
    outputWarn: fields['output-warn'] !== undefined && Number.isFinite(output) && output >= 0 ? output : DEFAULTS.output,
    disk: diskLimits(fields),
    builders: fields['builder-worktrees'] !== undefined && Number.isInteger(builders) && builders >= 0 ? builders : DEFAULTS.builders,
    longPaths: fields['long-paths'] === 'required' ? 'required' : DEFAULTS.longPaths,
  };
}

/**
 * Runtimes that run their own setup when they create a worktree, as data: the
 * file a human writes, and the key that declares the script. The key is matched
 * at any depth. A runtime that renames it is what `runtime-setup:` is for.
 */
export const RUNTIME_SETUP = [
  { runtime: 'T3 Code', file: 't3.json', key: 'runOnWorktreeCreate' },
];

/**
 * The runtimes AEP recognises, as data: the environment that detects each, and
 * the variables that carry its session id. The first match wins, so a runtime
 * that starts another is listed before it: T3 Code starts Claude Code.
 */
export const RUNTIMES = [
  {
    // A session of Claude's own that was started from a T3 Code thread keeps its
    // variables, and is Claude Code all the same: its entry point says so.
    name: 'T3 Code',
    page: 't3code',
    unless: (env) => env.CLAUDECODE === '1' && Boolean(env.CLAUDE_CODE_ENTRYPOINT) && env.CLAUDE_CODE_ENTRYPOINT !== 't3-code',
    detect: [{ env: 'T3CODE_THREAD_ID' }, { env: 'CLAUDE_CODE_ENTRYPOINT', equals: 't3-code' }, { prefix: 'T3_ACP_MCP_' }, { prefix: 'T3_MCP_' }],
    session: ['T3CODE_THREAD_ID', 'CLAUDE_CODE_SESSION_ID'],
  },
  {
    name: 'Claude Code',
    page: 'claude-code',
    detect: [{ env: 'CLAUDECODE', equals: '1' }],
    session: ['CLAUDE_CODE_SESSION_ID'],
  },
];

/**
 * The runtime this process runs under, or null. `page` names the vision skill's
 * playbook for it, `skills/vision/<page>.md`.
 */
export function detectRuntime(env = process.env) {
  const hit = (rule) => {
    if (rule.prefix) return Object.keys(env).some((name) => name.startsWith(rule.prefix));
    const value = env[rule.env];
    return rule.equals === undefined ? Boolean(value) : value === rule.equals;
  };
  const runtime = RUNTIMES.find((entry) => entry.detect.some(hit) && !entry.unless?.(env));
  if (!runtime) return null;
  const sessionVar = runtime.session.find((name) => env[name]);
  return { name: runtime.name, page: runtime.page, session: sessionVar ? env[sessionVar] : null };
}

/** True where `key` is set truthy on any object inside `value`. */
function declares(value, key) {
  if (Array.isArray(value)) return value.some((item) => declares(item, key));
  if (!value || typeof value !== 'object') return false;
  if (Object.hasOwn(value, key) && value[key]) return true;
  return Object.values(value).some((item) => declares(item, key));
}

/**
 * Why AEP's `setup:` does not run in a surface the runtime supplied, or null
 * where it does. `aep` always runs it; `runtime` never does; `auto` defers
 * where a known runtime file in the surface declares a worktree setup.
 */
export function runtimeSetupOwner(settings, surface) {
  if (settings.runtimeSetup === 'aep') return null;
  if (settings.runtimeSetup === 'runtime') {
    return 'the project\'s settings say runtime-setup: runtime, so the runtime set this surface up';
  }
  for (const entry of RUNTIME_SETUP) {
    const file = path.join(surface, entry.file);
    if (!fs.existsSync(file)) continue;
    let data;
    try {
      data = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      continue;
    }
    if (declares(data, entry.key)) return `${entry.runtime} runs its own worktree setup: ${entry.file} declares ${entry.key}`;
  }
  return null;
}

const LOCKFILES = [
  'package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lockb', 'bun.lock', 'Cargo.lock',
  'poetry.lock', 'uv.lock', 'Pipfile.lock', 'go.sum', 'Gemfile.lock', 'composer.lock', 'deno.lock',
];

function lockfileHash(tree) {
  const hash = crypto.createHash('sha256');
  for (const name of LOCKFILES) {
    const file = path.join(tree, name);
    if (fs.existsSync(file)) hash.update(name).update('\0').update(fs.readFileSync(file));
  }
  return hash.digest('hex');
}

/**
 * Runs the repository's own `setup:` command in a surface, and records the
 * lockfiles it ran against in that surface's scratch, so a re-entry runs it
 * again only where the lockfiles moved.
 *
 * In a surface the runtime supplied and set up itself, the first warm records
 * the lockfiles and runs nothing, so setup does not run twice.
 */
function warm(where, settings, surface, { whenChanged = false, runtime = false } = {}) {
  const mode = settings.runtimeSetup;
  if (!settings.setup) return { ran: false, reason: 'no setup command' };
  const record = path.join(aepIn(surface, where), 'scratch', 'setup.json');
  const hash = lockfileHash(surface);
  let previous = null;
  try {
    previous = JSON.parse(fs.readFileSync(record, 'utf8'));
  } catch {
    // Absent or unreadable is the same as never run.
  }
  if (whenChanged && previous?.lockfiles === hash) return { ran: false, reason: 'lockfiles unchanged' };
  const write = (fields) => {
    fs.mkdirSync(path.dirname(record), { recursive: true });
    fs.writeFileSync(record, `${JSON.stringify({ lockfiles: hash, command: settings.setup, ...fields })}\n`, 'utf8');
  };
  if (runtime && !previous) {
    const owner = runtimeSetupOwner(settings, surface);
    if (owner) {
      write({ by: 'runtime' });
      return { ran: false, deferred: true, mode, reason: owner };
    }
  }
  const outcome = runSetup(settings.setup, surface);
  if (outcome.ok) write({});
  // Setup is where a build tool points the worktree outside itself.
  rememberReach(where, surface);
  return { ran: true, command: settings.setup, ...outcome };
}

/** The one process start that is not git: the command the repository wrote into `setup:`. */
function runSetup(command, cwd) {
  const result = spawnSync(command, { cwd, shell: true, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  askAgain();
  const tail = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim().split(/\r?\n/).slice(-5).join('\n');
  return { ok: result.status === 0, status: result.status, tail };
}

// --- effort files -------------------------------------------------------------------

function setField(text, field, value) {
  const bom = text.startsWith('\uFEFF') ? '\uFEFF' : '';
  const rest = text.slice(bom.length);
  const match = /^---(\r?\n)(?:([\s\S]*?)\r?\n)?---/.exec(rest);
  if (!match) return `${bom}---\n${field}: ${value}\n---\n\n${rest}`;
  // Rewritten by position, never by searching for the block's text: an empty
  // block would match at offset 0, outside the frontmatter.
  const [whole, eol, block = ''] = match;
  const line = new RegExp(`^${field}:.*$`, 'm');
  const next = line.test(block) ? block.replace(line, () => `${field}: ${value}`) : block ? `${block}${eol}${field}: ${value}` : `${field}: ${value}`;
  return `${bom}---${eol}${next}${eol}---${rest.slice(whole.length)}`;
}

/** The body of one `# <heading>` section, up to the next top-level heading. */
function section(body, heading) {
  const match = new RegExp(`^#\\s+${heading}\\s*$([\\s\\S]*?)(?=^#\\s|(?![\\s\\S]))`, 'im').exec(String(body ?? ''));
  return match ? match[1] : null;
}

/**
 * The `# Checks` boxes of a spec. `legacy` marks a 4.x spec, which has
 * `# Acceptance Criteria` and no `# Checks`: valid history, counted for the
 * board, and never closed by 5.0.
 */
const THEIRS = /^human:\s*\S/i;
export function checksOf(body) {
  const checks = section(body, 'Checks');
  const legacy = checks === null && section(body, 'Acceptance Criteria') !== null;
  const text = checks ?? section(body, 'Acceptance Criteria') ?? '';
  const open = [];
  let ticked = 0;
  let shown = 0;
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*-\s*\[[xX]\]/.test(line)) {
      ticked += 1;
      if (!THEIRS.test(line.replace(/^\s*-\s*\[[xX]\]\s*/, ''))) shown += 1;
    } else if (/^\s*-\s*\[ \]/.test(line)) open.push(line.replace(/^\s*-\s*\[ \]\s*/, '').trim());
  }
  // One that starts `human:` only a person can run: their yes lets the work land before it.
  return { ticked, shown, open, mine: open.filter((check) => !THEIRS.test(check)), theirs: open.filter((check) => THEIRS.test(check)), total: ticked + open.length, legacy, found: checks !== null };
}

/**
 * The `# Needs you` items, one per bullet, a bullet's wrapped lines joined to
 * it; in a section with no bullet, one per paragraph, so that a question
 * written as prose is never lost. Template placeholders are none.
 */
function needsYou(body) {
  const items = [];
  const text = (section(body, 'Needs you') ?? '').replace(/<!--[\s\S]*?-->/g, '');
  if (!/^\s*[-*]\s+\S/m.test(text)) {
    return outsideFences(text).split(/\r?\n\s*\r?\n/).map((block) => block.replace(/\s+/g, ' ').trim())
      .filter((block) => /^[\p{L}\p{N}*_`[\u201c"]/u.test(block) && !/^(?:none|nothing|n\/a|empty)(?: yet| for now| needed| needs you)?\.?$/i.test(block) && !block.startsWith('What only the human can settle or run.'));
  }
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (/^[-*]\s+\S/.test(line)) items.push(line.replace(/^[-*]\s+/, ''));
    else if (!line) items.push(null);
    else if (typeof items.at(-1) === 'string') items[items.length - 1] += ` ${line}`;
  }
  return items.filter((line) => line && !/^(none|nothing|n\/a)\.?$/i.test(line) && !/^<.*>$/.test(line));
}

function readSpec(effortDir) {
  const file = path.join(effortDir, 'spec.md');
  if (!fs.existsSync(file)) throw new Stop(`no spec.md in ${effortDir}`);
  const artifact = readArtifact(file);
  return { file, fields: artifact.fields, body: artifact.body, status: artifact.fields.status };
}

/** Appends a line to one `# <heading>` section of a spec, creating the section where missing. */
function appendToSection(file, heading, line) {
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const added = withLine(text, heading, line);
  if (added !== text) fs.writeFileSync(file, added, 'utf8');
}

/** `text` with a line at the end of a section, which is made where there is none; as it was where the line stands in it. */
function withLine(text, heading, line) {
  const lines = text.split('\n');
  const start = lines.findIndex((entry) => new RegExp(`^#\\s+${heading}\\s*$`, 'i').test(entry));
  if (start === -1) {
    return `${text.replace(/\n*$/, '\n')}\n# ${heading}\n\n${line}\n`;
  }
  if (lines.includes(line)) return text;
  let end = lines.findIndex((entry, index) => index > start && /^#\s/.test(entry));
  if (end === -1) end = lines.length;
  let insert = end;
  while (insert > start + 1 && lines[insert - 1].trim() === '') insert -= 1;
  lines.splice(insert, 0, ...(insert === start + 1 ? ['', line] : [line]));
  return lines.join('\n');
}

// --- finding the effort -------------------------------------------------------------

/**
 * Every effort a local branch holds, as effort -> the branches holding it.
 *
 * The effort is the directory; the branch is whatever the repository or the
 * runtime called it. A branch named for its effort is that effort's. Every
 * other branch holds the efforts whose `spec.md` its own commits add, so a
 * runtime-named branch such as `t3/x` resolves as well as `12-csv-export` does.
 * Adding is the test, not touching. The default branch holds nothing, and an
 * effort that has merged into it is no longer open, so no branch holds it.
 *
 * What was read of a branch before is used again while no commit it follows
 * from has moved. `fresh` asks git for all of it: what deletes a branch, a
 * worktree or a folder never goes by a remembered answer.
 */
function effortIndex(where, { fresh = false } = {}) {
  if (fresh) {
    askAgain();
    if (listedRefs(where) === null) throw new Stop('git could not list the branches, so nothing is judged by them');
  }
  const refs = localBranches(where);
  const base = resolveBase(where.repo);
  // What merged on the remote counts, as far as the last fetch saw: the base's
  // remote copy where git has one. No fetch here; `status` runs in a hook.
  const copy = knownBase(where);
  // Asked once for every branch: which of them holds the spec of the effort it
  // is named for, and which efforts each base ever had. An effort no commit of
  // the base touched has not merged into it in any way, so nothing more is
  // asked of its branch. Where every branch is remembered, neither is this.
  const own = specsOn(where, refs.filter((name) => !name.includes('/')));
  let had = null;
  const everOn = () => (had ??= new Map([...new Set([base, copy])].filter(Boolean).map((ref) => [ref, effortsEverOn(where, ref)])));
  // A branch judged merged by its squash stamp alone has merged only where the
  // base carries all it changed; commits made after the squash keep it open.
  const landed = (branch, effort, late) => {
    let squashed = false;
    for (const [ref, ever] of everOn()) {
      if (ever && !ever.has(effort)) continue;
      const seen = {};
      const how = mergedHow(where, ref, branch, effort, seen);
      if (how === 'squash') {
        if (carriedBy(where, ref, branch, effort, seen)) return true;
        squashed = true;
      } else if (how) return true;
    }
    if (squashed) late.push(effort);
    return false;
  };
  // What one branch holds follows from three commits: its own and the base's
  // two copies, so it is read once for them.
  const kept = fresh ? null : recalled(where, base, copy);
  const read = (name, of, settled) => (kept ? kept.once(name, of, settled) : of());
  const index = new Map();
  const named = new Set();
  const merged = new Set();
  for (const name of refs) {
    if (!own.has(name)) continue;
    const mine = read(name, () => {
      const late = [];
      return { merged: landed(name, name, late), late };
    }, (answer) => answer.merged);
    if (mine.merged) merged.add(name);
    else {
      named.add(name);
      index.set(name, [{ branch: name, claims: 1, ...(mine.late.length ? { late: true } : {}) }]);
    }
  }

  for (const name of refs) {
    if (named.has(name) || merged.has(name) || name === base || name === baseName(base, where.repo)) continue;
    const other = read(`${name} claims`, () => {
      const late = [];
      const claim = effortsAddedBy(where, base, name, null);
      const held = (claim ?? []).filter((effort) => specOn(where, name, effort));
      // A spec it adds and does not hold is git not answering: used now, and asked again.
      // Late work is an effort's own only where the branch holds it alone and closed it. A
      // branch that took an older copy in, as a rehearsed merge does, says nothing of it.
      const own = (effort) => !late.includes(effort) || (claim.length === 1 && specAt(where, effort, name).fields.status === 'implemented');
      return { claim: claim ?? [], late, open: held.filter((effort) => !landed(name, effort, late) && own(effort)), ...(claim === null || held.length < claim.length ? { unsure: true } : {}) };
    }, (answer) => answer.open.length === 0);
    for (const effort of other.open) {
      if (named.has(effort) || merged.has(effort)) continue;
      index.set(effort, [...(index.get(effort) ?? []), { branch: name, claims: other.claim.length, ...(other.late.includes(effort) ? { late: true } : {}) }]);
    }
  }
  kept?.keep();
  // The branches named for an effort that has merged, for the sweep.
  Object.defineProperty(index, 'merged', { value: [...merged] });
  return index;
}

/** Which of these branches hold the `spec.md` of the effort they are named for, asked in one go. */
function specsOn(where, branches) {
  if (branches.length === 0) return new Set();
  const said = git(where.repo, ['cat-file', '--batch-check=%(objecttype)'], {
    allowFail: true,
    input: branches.map((name) => `refs/heads/${name}:${where.aepRel}/efforts/${name}/spec.md\n`).join(''),
  });
  const lines = said === null ? [] : said.split(/\r?\n/);
  // No answer, or one cut short, says nothing of the rest, so each is asked by itself.
  if (lines.length !== branches.length) return new Set(branches.filter((name) => specOn(where, name, name)));
  // Each is asked about by itself further on, and this has answered it.
  for (const [at, name] of branches.entries()) answers?.said.set(JSON.stringify([where.repo, onRef(where, name, name), null]), { said: lines[at] === 'blob' ? '' : null, settled: false });
  return new Set(branches.filter((_, at) => lines[at] === 'blob'));
}

/** The efforts whose `spec.md` any commit of `ref`'s history touched, or null where git cannot say. */
function effortsEverOn(where, ref) {
  const said = git(where.repo, ['-c', 'log.showRoot=true', 'log', '--full-history', '-m', '--no-renames', '--format=', '--name-only', ref, '--', `:(top,glob)${where.aepRel}/efforts/*/spec.md`], { allowFail: true });
  return said === null ? null : new Set(said.split(/\r?\n/).filter(Boolean).map((file) => file.split('/').at(-2)));
}

/** Raised when how a branch is judged changes, so an older answer is not used. */
const RECALL = 4;

/**
 * What was already read of each branch, kept in the main checkout's scratch and
 * keyed by the commits it follows from, so a commit or a fetch asks again and
 * nothing else does. What has landed stays landed while the base only grows,
 * nothing on it is reverted and no spec is taken from it, so a branch left here
 * after its merge is not judged again with each merge after it. Whatever deletes a branch or a worktree reads
 * git itself.
 */
function recalled(where, base, copy) {
  const at = tipsOf(where);
  const under = [where.aepRel, at.get(base), at.get(copy)];
  const kept = keptAnswers(where, 'branches.json');
  const grew = (from, to) => from === to || (/^[0-9a-f]{40,64}$/.test(from) && Boolean(to)
    && git(where.repo, ['merge-base', '--is-ancestor', from, to], { allowFail: true }) !== null
    && git(where.repo, ['log', '-i', '--grep=revert', '--max-count=1', '--format=%h', `${from}..${to}`], { allowFail: true }) === ''
    && git(where.repo, ['log', '--diff-filter=D', '--no-renames', '--max-count=1', '--format=%h', `${from}..${to}`, '--', `:(glob)${where.aepRel}/efforts/*/spec.md`], { allowFail: true }) === '');
  return {
    once(name, of, settled) {
      const tip = at.get(name.split(' ')[0]);
      const holds = (told) => {
        const [was, rel, ...bases] = told.key.split(' ');
        return was === tip && rel === under[0] && settled(told.answer) && bases.length === 2 && bases.every((sha, i) => grew(sha, under[i + 1]));
      };
      return kept.once(name, tip ? [tip, ...under].join(' ') : null, of, holds);
    },
    keep: kept.keep,
  };
}

const REF_NAMES = '%(refname)%00%(refname:short)%00%(objectname)%00%(symref:short)';

/**
 * Every branch here and on a remote as last fetched: `[whole name, short name, commit, where a
 * remote's HEAD points, last commit in words]`. One question for all that asks about branches.
 * The words make git open each commit, and one that is missing fails the whole listing, so
 * then the names are asked for alone. Null where git cannot list them at all, which never
 * means there are none.
 */
function listedRefs({ repo }) {
  const ask = (format) => git(repo, ['for-each-ref', `--format=${format}`, 'refs/heads', 'refs/remotes'], { allowFail: true });
  const said = ask(`${REF_NAMES}%00%(objectname:short) %(contents:subject) (%(committerdate:relative))`) ?? ask(REF_NAMES);
  return said === null ? null : said.split(/\r?\n/).filter(Boolean).map((line) => line.split('\0'));
}
const refsOf = (where) => listedRefs(where) ?? [];

/** Each of them by its short name, with its commit. */
const tipsOf = (where) => new Map(refsOf(where).map(([, name, commit]) => [name, commit]));

/** Answers kept in the main checkout's scratch, each under the commits it follows from: `once(name, key, of)` asks again where the key moved, or is null. */
function keptAnswers(where, name) {
  const file = path.join(aepIn(where.main, where), 'scratch', name);
  let old = {};
  try {
    const said = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (said.version === RECALL) old = said.branches;
  } catch { /* none yet, or not whole: read again */ }
  const now = {};
  return {
    once(name, key, of, holds = () => false) {
      const told = Object.hasOwn(old, name) ? old[name] : null;
      const answer = key && told && (told.key === key || holds(told)) ? told.answer : of();
      // Git that could not answer is asked again.
      if (key && answer !== null && !answer.unsure) now[name] = { key, answer };
      return answer;
    },
    keep() {
      const text = JSON.stringify({ version: RECALL, branches: now });
      if (text === JSON.stringify({ version: RECALL, branches: old })) return;
      try {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(`${file}.${process.pid}`, text, 'utf8');
        fs.renameSync(`${file}.${process.pid}`, file);
      } catch { /* a checkout that cannot be written reads git each time */ }
    },
  };
}

/** True where there is a branch `name` that leads to no commit, as an empty or cut ref does after a crash: that says nothing of what it held. */
function damaged(where, name) {
  if (git(where.main, ['rev-parse', '--verify', '--quiet', `refs/heads/${name}^{commit}`], { allowFail: true }) !== null) return false;
  const file = git(where.main, ['rev-parse', '--git-path', `refs/heads/${name}`], { allowFail: true });
  return file === null || fs.existsSync(path.resolve(where.main, file)) || localBranches(where).includes(name);
}

function localBranches(where) {
  return refsOf(where).filter(([whole]) => whole.startsWith('refs/heads/')).map(([, name]) => name);
}

/** True where `ref` carries the effort's `spec.md`. */
function specOn(where, ref, effort) {
  return git(where.repo, onRef(where, ref, effort), { allowFail: true }) !== null;
}

/** The question whether `ref` carries that file. */
function onRef(where, ref, effort) {
  return ['cat-file', '-e', `${ref}:${where.aepRel}/efforts/${effort}/spec.md`];
}

/**
 * True where a branch's effort has merged into the base, whichever way it was
 * merged, read from git alone and never from a forge: the branch is an
 * ancestor of the base (a merge commit or a fast-forward), the base carries the
 * effort's spec and `squashCommit` finds its squash (a squash, stamped or not),
 * or every commit on the branch has a patch-equivalent commit on the base (a
 * rebase).
 */
function mergedInto(where, base, branch, effort) {
  return mergedHow(where, base, branch, effort) !== null;
}

/** How a branch's effort merged: `ancestor`, `squash`, `rebase`, or null where it has not. `seen` keeps what it read, for `carriedBy`. */
function mergedHow(where, base, branch, effort, seen = {}) {
  if (!base) return null;
  if (git(where.repo, ['merge-base', '--is-ancestor', branch, base], { allowFail: true }) !== null) return 'ancestor';
  const cherry = git(where.repo, ['cherry', base, branch], { allowFail: true });
  if (Boolean(cherry) && !/^\+/m.test(cherry)) return 'rebase';
  // Stamped, it is judged by the stamp alone; `carriedBy` is what shows nothing came after.
  seen.changed = changedOn(where, base, branch);
  seen.squash = squashCommit(where, base, effort, branch, seen.changed);
  return seen.squash ? 'squash' : null;
}

/**
 * The effort's squash merge on the base: the first commit past the merge base
 * touching its spec that carries the branch's tip whole, else the first
 * commit whose copy of the spec is stamped `implemented` (judged by the stamp;
 * `carriedBy` then shows what came after). A stamp that a later change wrote,
 * after a squash made before close ran, is not mistaken for the merge. A
 * branch that changed nothing the base lacks is carried by the spec's first
 * commit. Null where none of these is there, and at once where the base does
 * not carry the spec, as for every effort still open.
 */
function squashCommit(where, base, effort, branch, changed = changedOn(where, base, branch)) {
  const spec = `${where.aepRel}/efforts/${effort}/spec.md`;
  if (git(where.repo, ['cat-file', '-e', `${base}:${spec}`], { allowFail: true }) === null) return null;
  const commits = (git(where.repo, ['log', '--reverse', '--format=%H', base, '--', spec], { allowFail: true }) ?? '').split(/\r?\n/).filter(Boolean);
  if (commits.length === 0) return null;
  const stamped = () => commits.find((commit) => frontmatterOf(showAt(where.repo, commit, spec)).status === 'implemented') ?? null;
  if (changed === null) return stamped();
  if (changed.length === 0) return commits[0];
  const fork = git(where.repo, ['merge-base', base, branch], { allowFail: true });
  const since = fork ? new Set((git(where.repo, ['rev-list', `${fork}..${base}`, '--', spec], { allowFail: true }) ?? '').split(/\r?\n/).filter(Boolean)) : null;
  return commits.find((commit) => (!since || since.has(commit)) && carriesAt(where, commit, branch, changed)) ?? stamped();
}

/**
 * The files a branch changed since its merge base with the base: what differs
 * at its tip, and every file one of its own commits touched, so a commit that
 * deletes or reverts a file still counts. Null where git cannot say, as with
 * no merge base.
 */
function changedOn(where, base, branch) {
  const diff = git(where.repo, ['diff', '--name-only', '--no-renames', `${base}...${branch}`], { allowFail: true });
  const touched = git(where.repo, ['log', '--format=', '--name-only', '--no-renames', `${base}..${branch}`], { allowFail: true });
  if (diff === null || touched === null) return null;
  return [...new Set(`${diff}\n${touched}`.split(/\r?\n/).filter(Boolean))];
}

/**
 * True where the effort's squash merge carried everything the branch changed:
 * each file the branch changed since its merge base reads the same at its tip
 * as at the squash commit. A stamped squash merge is judged by its stamp
 * alone, so this is what shows no commit was made on the branch after it. The squash
 * commit, not the base's tip, so later merges touching the same files do not
 * make a merged branch look unmerged.
 */
function carriedBy(where, base, branch, effort, { changed = changedOn(where, base, branch), squash = squashCommit(where, base, effort, branch, changed) } = {}) {
  // Where git cannot compare them, nothing shows the base carries the branch.
  if (changed === null) return false;
  if (changed.length === 0) return true;
  return squash ? carriesAt(where, squash, branch, changed) : false;
}

/** True where `commit` reads as the branch's tip in each of `changed`, the index and friction aside. */
function carriesAt(where, squash, branch, changed) {
  const differs = git(where.repo, ['diff', '--name-only', '--no-renames', squash, branch], { allowFail: true });
  if (differs === null) return false;
  const apart = new Set(differs.split(/\r?\n/).filter(Boolean));
  // Every open and close regenerates the index, and friction only grows, so
  // the squash may hold either with more in it than this branch wrote.
  const lines = (ref, file) => (showAt(where.repo, ref, file) ?? '').split(/\r?\n/).filter(Boolean);
  return changed.every((file) => {
    if (!apart.has(file) || file === `${where.aepRel}/index.md`) return true;
    if (file !== `${where.aepRel}/friction.md`) return false;
    const onBase = new Set(lines(squash, file));
    return lines(branch, file).every((line) => onBase.has(line));
  });
}

/** The efforts whose `spec.md` a ref's own commits add, from the merge base; `failed` where git could not say. */
function effortsAddedBy(where, base, ref, failed = []) {
  if (!base) return [];
  const prefix = `${where.aepRel}/efforts/`;
  const diff = git(where.repo, ['diff', '--name-only', '--no-renames', '--diff-filter=A', `${base}...${ref}`, '--', prefix], { allowFail: true });
  if (diff === null) return failed;
  const added = new Set();
  for (const line of diff.split(/\r?\n/)) {
    const file = line.trim();
    if (!file.startsWith(prefix)) continue;
    const parts = file.slice(prefix.length).split('/');
    if (parts.length === 2 && parts[1] === 'spec.md') added.add(parts[0]);
  }
  return [...added];
}

/**
 * The one branch holding an effort. Where several do, the branch claiming the
 * fewest efforts is the effort's own: a branch stacked on it carries its
 * commits too, and claims one more. A tie stops.
 */
function branchFrom(index, effort) {
  const holders = index.get(effort) ?? [];
  if (holders.length === 0) return null;
  const fewest = Math.min(...holders.map((holder) => holder.claims));
  const own = holders.filter((holder) => holder.claims === fewest);
  if (own.length > 1) {
    throw new Stop(`${effort} is held by more than one branch: ${own.map((holder) => holder.branch).join(', ')}. A claim held twice is not taken`, {
      branches: own.map((holder) => holder.branch),
    });
  }
  return own[0].branch;
}

/** The effort a name, a slug, or a number means, among `efforts`; null where none. */
function pickEffort(efforts, wanted) {
  if (efforts.includes(wanted)) return wanted;
  const matches = /^\d+$/.test(wanted)
    ? efforts.filter((name) => name.startsWith(`${wanted}-`))
    : efforts.filter((name) => name.replace(/^\d+-/, '') === wanted);
  if (matches.length > 1) throw new Stop(`${wanted} names more than one effort: ${matches.join(', ')}`, { matches });
  return matches[0] ?? null;
}

/** Efforts merged into the base: their `spec.md` is on it. */
function mergedEfforts(where, base) {
  if (!base) return [];
  const prefix = `${where.aepRel}/efforts/`;
  return (git(where.repo, ['ls-tree', '--name-only', `${base}:${prefix}`], { allowFail: true }) ?? '')
    .split(/\r?\n/).filter(Boolean);
}

/** Whether one commit with one parent put an effort's spec on the base, and no other effort's. */
function cameAlone(where, name, base) {
  const specs = `${where.aepRel}/efforts`;
  const added = git(where.repo, ['log', '-1', '--first-parent', '-m', '--full-diff', '--no-renames', '--diff-filter=A', '--name-only', '--format=%P', base, '--', `${specs}/${name}/spec.md`], { allowFail: true }) ?? '';
  const [parents, ...files] = added.split(/\r?\n/);
  return !parents.includes(' ') && files.filter((rel) => rel.startsWith(`${specs}/`) && /^[^/]+\/spec\.md$/.test(rel.slice(specs.length + 1))).length === 1;
}

/**
 * Efforts whose work is on the base. A branch still open brings its spec there
 * through another's, one that merged it in early, so for an open one it takes
 * the word its own close stamps on it, or one plain commit that brought its
 * spec and no other's, as a squash by hand does. A merge says neither: another
 * branch that took it in early makes the same one, so `halfHere` asks.
 */
function landedEfforts(where, base, index) {
  return mergedEfforts(where, base).filter((name) => !index.has(name) || specAt(where, name, base).fields.status === 'implemented' || cameAlone(where, name, base));
}

/** What to say of open efforts whose spec is on the base while nothing shows that they landed; empty where there is none. */
function halfHere(where, base, names) {
  const there = mergedEfforts(where, base);
  const half = names.filter((name) => there.includes(name));
  return half.length ? `. ${half.join(', ')} ${half.length > 1 ? 'have their specs' : 'has its spec'} on ${base} and work on the branch that is not there: where ${half.length > 1 ? 'they were' : 'it was'} merged by hand, delete the branch and it counts as landed` : '';
}

/**
 * What each effort a spec builds on has become: `merged` where its `spec.md` is
 * on the base or on its remote copy, fetched, `open` where a branch holds it,
 * and a stop otherwise. Merged is decided first, so a merged effort whose local
 * branch is still here counts as merged. A slug naming both a merged effort and
 * a different open one means the open one.
 */
function dependencies(where, index, names) {
  const list = Array.isArray(names) ? names.map(String) : names ? [String(names)] : [];
  if (list.length === 0) return [];
  const merged = [...new Set([
    ...landedEfforts(where, fetchedBase(where), index),
    ...landedEfforts(where, resolveBase(where.repo), index),
  ])];
  return list.map((wanted) => {
    const done = pickEffort(merged, wanted);
    const open = pickEffort([...index.keys()], wanted);
    if (done && (!open || open === done)) return { effort: done, state: 'merged', branch: null };
    if (open) return { effort: open, state: 'open', branch: branchFrom(index, open) };
    throw new Stop(`${wanted} names no effort that is merged or held by a local branch. If it is open on another machine, fetch its branch first`, { unknown: wanted });
  });
}

/** The worktree holding a branch, or null. */
function holderOf(where, branch) {
  return worktreeList(where.repo).find((tree) => tree.branch === branch) ?? null;
}

/**
 * A stop for a branch the main checkout holds. The main checkout is never an
 * effort's surface, so the branch is switched back there, not worked on.
 */
function heldByMain(where, effort, branch) {
  return new Stop(`the main checkout has ${branch}, the branch of ${effort}, checked out. The main checkout is never an effort's surface: switch it back to ${baseName(resolveBase(where.repo), where.repo) ?? 'the default branch'}, then run this again`, {
    held: where.main,
  });
}

// --- removing a surface -------------------------------------------------------------

/**
 * True where this command's shell stands in `dir`, read through any drive
 * letter its directory is on. Removing a folder a shell stands in breaks the
 * shell (EPERM on Windows), so such a folder waits for a run from elsewhere.
 */
function standing(dir) {
  const cwd = process.cwd();
  return inside(cwd, dir) || inside(unmapped(cwd), dir);
}

/**
 * Removals AEP started and could not finish, kept in the main checkout's
 * `.aep/worktrees/.removing.json`. A record is written before a removal
 * starts and dropped when it ends, so a run cut short leaves one too. Each
 * names the worktree's branch and head, so a worktree made at the same path
 * since is never taken for the old one.
 */
function removingFile(where) {
  return path.join(worktreesDir(where), '.removing.json');
}

function readRemoving(where) {
  let list;
  try {
    list = JSON.parse(fs.readFileSync(removingFile(where), 'utf8'));
  } catch {
    return [];
  }
  if (!Array.isArray(list)) return [];
  // A record names a worktree: under .aep/worktrees/, or one git still lists.
  // Anything else is no removal of AEP's, and is never acted on.
  let listed = null;
  return list.filter((item) => {
    if (!item || typeof item.path !== 'string' || !path.isAbsolute(item.path)) return false;
    if (inside(item.path, worktreesDir(where)) && !same(item.path, worktreesDir(where))) return true;
    listed ??= worktreeList(where.repo).filter((tree) => !same(tree.path, where.main)).map((tree) => tree.path);
    return listed.some((dir) => same(dir, item.path));
  });
}

function writeRemoving(where, list) {
  const file = removingFile(where);
  if (list.length === 0) {
    fs.rmSync(file, { force: true });
    return;
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}`;
  fs.writeFileSync(temp, `${JSON.stringify(list, null, 2)}\n`, 'utf8');
  fs.renameSync(temp, file);
}

const lockPause = new Int32Array(new SharedArrayBuffer(4));
let lockDepth = 0;

/**
 * Runs `act` holding `.aep/worktrees/.lock`, so two AEP commands never write
 * the removal record over each other or make builders past the cap together.
 * Held for file writes and git's registration only, never a checkout or a
 * deletion, so it is held for moments: one older than a minute was left by a
 * process that died. What is only an extra waits for less `patience`. Reentrant within one process; released only by its owner.
 */
export function withLock(where, act, { patience = 15000 } = {}) {
  if (lockDepth > 0) {
    lockDepth += 1;
    try {
      return act();
    } finally {
      lockDepth -= 1;
    }
  }
  const file = path.join(worktreesDir(where), '.lock');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const token = `${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}`;
  const deadline = Date.now() + patience;
  let fd = null;
  while (fd === null) {
    try {
      fd = fs.openSync(file, 'wx');
      fs.writeSync(fd, token);
    } catch (error) {
      // Windows answers EPERM for a lock file still being deleted.
      if (error.code !== 'EEXIST' && error.code !== 'EPERM' && error.code !== 'EACCES') throw error;
      try {
        if (Date.now() - fs.statSync(file).mtimeMs > 60000) fs.rmSync(file, { force: true });
      } catch {
        // Released meanwhile.
      }
      if (Date.now() > deadline) throw new Stop(`another aep command holds ${file}. If none is running, delete it`);
      Atomics.wait(lockPause, 0, 0, 50);
    }
  }
  lockDepth = 1;
  // Whoever held it may have made or removed what was asked about.
  askAgain();
  try {
    return act();
  } finally {
    lockDepth = 0;
    fs.closeSync(fd);
    // Only our own: a lock taken over as stale is someone else's now. A
    // release that fails (a scanner holding it) leaves it to go stale.
    try {
      if (fs.readFileSync(file, 'utf8') === token) fs.rmSync(file, { force: true, maxRetries: 3 });
    } catch {
      // Gone already, or held: it goes stale in a minute.
    }
  }
}

function noteRemoving(where, record) {
  withLock(where, () => writeRemoving(where, [...readRemoving(where).filter((item) => !same(item.path, record.path)), record]));
}

function dropRemoving(where, dir) {
  withLock(where, () => {
    const list = readRemoving(where);
    const rest = list.filter((item) => !same(item.path, dir));
    if (rest.length !== list.length) writeRemoving(where, rest);
  });
}

// --- build output outside a worktree ---------------------------------------------
//
// A worktree may build outside itself: a junction or symlink to a short
// folder, or Cargo's `build.target-dir`. That output is the worktree's to
// free, so it is counted with it, deleted with it where it is provably its
// own, and remembered in `.aep/worktrees/.reach.json`, so what a worktree
// removed by other means left is still found.

function reachFile(where) {
  return path.join(worktreesDir(where), '.reach.json');
}

/** What each worktree was last seen to reach, as `{ <worktree>: [<folder>, ...] }`. */
function readReach(where) {
  try {
    const data = JSON.parse(fs.readFileSync(reachFile(where), 'utf8'));
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}

/** Rewrites the registry through `change(data)`, under the lock. */
function updateReach(where, change) {
  withLock(where, () => {
    const data = readReach(where);
    change(data);
    const file = reachFile(where);
    for (const [tree, list] of Object.entries(data)) if (!Array.isArray(list) || list.length === 0) delete data[tree];
    if (Object.keys(data).length === 0) {
      fs.rmSync(file, { force: true });
      return;
    }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const temp = `${file}.${process.pid}`;
    fs.writeFileSync(temp, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
    fs.renameSync(temp, file);
  });
}

function reachKey(data, tree) {
  return Object.keys(data).find((item) => same(item, tree)) ?? tree;
}

/**
 * Records what the worktree at `dir` reaches now; `targets` where already
 * read. Only AEP's own worktrees, under `.aep/worktrees/`: a checkout the
 * human made and removes is theirs, and so is what it reached.
 */
function rememberReach(where, dir, targets = reachOf(dir).targets.map((item) => item.path)) {
  if (same(dir, where.main) || !inside(dir, worktreesDir(where))) return;
  const before = reachedBefore(where, dir);
  if (before.length === targets.length && before.every((item) => targets.some((other) => same(other, item)))) return;
  updateReach(where, (data) => {
    const at = reachKey(data, dir);
    if (targets.length) data[at] = targets;
    else delete data[at];
  });
}

/** The registry's folders for `tree`. */
function reachedBefore(where, tree) {
  const data = readReach(where);
  return data[reachKey(data, tree)] ?? [];
}

/**
 * The repository's live checkouts other than `except`, and every folder they
 * reach. `complete` is false where a walk ran out of time: then nothing they
 * might reach is known to be free.
 */
function liveReach(where, except = [], trees = worktreeList(where.repo)) {
  const deadline = Date.now() + 15000;
  const checkouts = trees.filter((tree) => !tree.prunable && fs.existsSync(tree.path) && !except.some((dir) => same(dir, tree.path)))
    .map((tree) => tree.path);
  const byTree = [];
  let complete = true;
  for (const dir of checkouts) {
    const found = reachOf(dir, { deadline });
    byTree.push({ path: dir, targets: found.targets });
    if (found.partial) complete = false;
  }
  return { checkouts, reached: byTree.flatMap((item) => item.targets.map((one) => one.path)), byTree, complete };
}

/** `live` as seen from the checkout at `tree`: the others, and what they reach. */
function othersThan(live, tree) {
  const byTree = live.byTree.filter((item) => !same(item.path, tree));
  return {
    checkouts: live.checkouts.filter((dir) => !same(dir, tree)),
    reached: byTree.flatMap((item) => item.targets.map((one) => one.path)), byTree, complete: live.complete,
  };
}

/** What AEP never deletes: anything in or around the AEP home, the user's home or anything holding it. */
function protectedDirs() {
  return { fence: [aepHome()], protect: [os.homedir()] };
}

/**
 * Splits `targets`, which the worktree at `tree` reaches, into those to delete
 * with it and those kept, each kept one with why. `live` is `liveReach` without
 * `tree`.
 */
function judgeReach(tree, targets, live) {
  const owned = [];
  const kept = [];
  for (const target of targets) {
    if (!fs.existsSync(target)) continue;
    const verdict = live.complete
      ? judgeTarget(target, tree, { checkouts: live.checkouts, reached: live.reached, ...protectedDirs() })
      : { owned: false, retry: true, reason: 'the other checkouts could not all be read in time, so another may use it; a later aep status judges it again' };
    if (verdict.owned) owned.push(target);
    else kept.push({ path: target, reason: verdict.reason, ...(verdict.retry ? { retry: true } : {}) });
  }
  return { owned, kept };
}

/**
 * The names of this repository's efforts and worktrees, lowercase: its effort
 * folders, its local branches, and the worktrees the registry knows. A folder
 * outside named otherwise is never taken for one of its efforts'.
 */
function effortNames(where) {
  let folders = [];
  try {
    folders = fs.readdirSync(path.join(aepIn(where.main, where), 'efforts'), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  } catch {
    // No efforts yet.
  }
  // A branch counts only where it holds its effort's spec: an issue's branch
  // is named `<number>-<title>` too, and is no effort.
  const branches = localBranches(where).filter((name) => EFFORT_DIR.test(name) && specOn(where, name, name));
  const known = [...folders, ...branches, ...Object.keys(readReach(where)).map((dir) => path.basename(dir))];
  return new Set(known.filter((name) => EFFORT_DIR.test(name)).map((name) => name.toLowerCase()));
}

const EFFORT_DIR = /^\d+-[a-z0-9][a-z0-9-]*(\.b\d+)?$/i;

/**
 * Build output that worktrees now gone left outside them: what the registry
 * says a gone worktree of `.aep/worktrees/` reached, and, beside a target one
 * of them owns or in a folder `outside:` declares, a folder whose owner file
 * names such a worktree, or named for one of the repository's efforts that is
 * not open (`open`, the effort index). Each passes `judgeTarget`'s safety. `auto` is provably a gone worktree's (the registry saw it reach it
 * and its marks agree, or its owner file names it), and the sweep deletes it;
 * `offer` is only likely one's, deleted by `aep status --clear`.
 */
function leftBehind(where, trees, live, open = effortIndex(where, { fresh: true })) {
  const listed = trees.filter((tree) => !tree.prunable).map((tree) => tree.path);
  const mine = (tree) => inside(tree, worktreesDir(where)) && !same(tree, worktreesDir(where));
  const gone = (tree) => mine(tree) && !listed.some((dir) => same(dir, tree)) && !fs.existsSync(tree);
  const registry = readReach(where);
  const auto = [];
  const offer = [];
  const seen = new Set();
  const consider = (target, tree, known) => {
    if (seen.has(norm(target)) || !fs.existsSync(target)) return;
    seen.add(norm(target));
    const safe = judgeTarget(target, tree, { checkouts: live.checkouts, reached: live.reached, ...protectedDirs(), proven: true });
    if (!safe.owned) return;
    const marks = judgeTarget(target, tree, { checkouts: live.checkouts, reached: live.reached, ...protectedDirs() });
    const owner = marksOf(target).owner;
    const item = { path: target, tree };
    if ((known && marks.owned) || (owner && same(owner, tree))) auto.push({ ...item, reason: `build output of ${path.basename(tree)}, whose worktree is gone: ${marks.reason}` });
    else offer.push({ ...item, reason: `likely build output of ${path.basename(tree)}, whose worktree is gone; nothing proves it: aep status --clear removes it` });
  };
  if (!live.complete) return { auto, offer };
  for (const [tree, targets] of Object.entries(registry)) {
    if (!gone(tree)) continue;
    for (const target of [].concat(targets)) if (typeof target === 'string') consider(target, tree, true);
  }
  // Siblings are looked for only where build output provably goes: beside a
  // target a worktree of AEP's owns by its marks, and in the folders outside:
  // declares. Never at a drive root, in the home folder or above it, or in a
  // checkout; and only under this repository's own effort names.
  const efforts = effortNames(where);
  const ownedBy = [...Object.entries(registry), ...live.byTree.map((item) => [item.path, item.targets.map((one) => one.path)])]
    .filter(([tree]) => mine(tree))
    .flatMap(([tree, targets]) => [].concat(targets).filter((target) => typeof target === 'string' && fs.existsSync(target)
      && judgeTarget(target, tree, { ...othersThan(live, tree), ...protectedDirs() }).owned));
  const declared = readSettings(aepIn(where.main, where)).outside.map((item) => item.path).filter((dir) => dir && path.isAbsolute(dir) && fs.existsSync(dir));
  const parents = [...ownedBy.map((item) => path.dirname(item)), ...declared]
    .filter((item, at, list) => list.findIndex((other) => same(other, item)) === at)
    .filter((parent) => path.dirname(path.resolve(parent)) !== path.resolve(parent) && !inside(os.homedir(), parent)
      && ![where.main, ...live.checkouts].some((dir) => inside(parent, dir) || inside(dir, parent)));
  for (const parent of parents) {
    let names = [];
    try {
      names = fs.readdirSync(parent, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
    } catch {
      continue;
    }
    for (const name of names) {
      const target = path.join(parent, name);
      const owner = marksOf(target).owner;
      // An owner file decides whose it is; without one, only a name of this
      // repository's efforts makes it a candidate. One whose owner is not a
      // worktree of this repository is not ours to judge.
      const effort = name.replace(/\.b\d+$/, '');
      if (!owner && !efforts.has(effort.toLowerCase())) continue;
      // An open effort's surface may be a runtime's, anywhere: what it builds
      // into is never another's leftover by its name alone.
      if (!owner && [...open.keys()].some((item) => item.toLowerCase() === effort.toLowerCase())) continue;
      const tree = owner ?? path.join(worktreesDir(where), name);
      if (!gone(tree)) continue;
      consider(target, tree, false);
    }
  }
  return { auto, offer };
}

/**
 * Trims the Cargo output of each of AEP's worktrees, in it (a real `target/`)
 * or reached from it where provably its own, per `trim-after`. AEP's are those
 * under `.aep/worktrees/` and an open effort's surface wherever a runtime made
 * it (`open`, the effort index). Returns what each trim freed,
 * `{ tree, target, bytes, files }`, and notes it.
 */
function trimEfforts(where, trees, live, open = effortIndex(where)) {
  const hours = readSettings(aepIn(where.main, where)).trimAfter;
  const out = [];
  if (!(hours > 0) || !live.complete) return out;
  const efforts = new Set([...open.values()].flat().map((holder) => holder.branch));
  for (const tree of trees) {
    const aeps = inside(tree.path, worktreesDir(where)) || (tree.branch && efforts.has(tree.branch));
    if (tree.prunable || !aeps || same(tree.path, where.main) || !fs.existsSync(tree.path)) continue;
    const own = path.join(tree.path, 'target');
    // What it reaches is trimmed only where it is provably the worktree's own.
    const reached = live.byTree.find((item) => same(item.path, tree.path))?.targets ?? [];
    const owned = reached.map((item) => item.path)
      .filter((target) => judgeTarget(target, tree.path, { ...othersThan(live, tree.path), ...protectedDirs() }).owned);
    const targets = [...(isRealDir(own) ? [own] : []), ...owned];
    for (const target of targets) {
      const trimmed = trimCargo(target, { hours });
      if (trimmed.bytes === 0) continue;
      out.push({ tree: tree.path, target, bytes: trimmed.bytes, files: trimmed.files });
      noteRemoval(where, tree.path, [`trimmed ${sizeAmount({ size_bytes: trimmed.bytes, size_gb: gbOf(trimmed.bytes) })} of superseded Cargo output in ${target}`], { removed: false });
    }
  }
  return out;
}

// --- what each effort's build takes ------------------------------------------------

/** What each worktree was last measured to take, at the last beat too, and what each Cargo cache in it does. */
const outputFile = (where) => path.join(scratchOf(where), 'output.json');

function readOutput(where) {
  let data = null;
  try {
    data = JSON.parse(fs.readFileSync(outputFile(where), 'utf8'));
  } catch {
    // None yet, or cut short: everything is measured again.
  }
  const map = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value : {});
  return { trees: map(data?.trees), caches: map(data?.caches), trims: map(data?.trims) };
}

/** Writes it, without what is gone. A failure costs only a slower next time. */
function saveOutput(where, data) {
  for (const part of [data.trees, data.caches]) for (const at of Object.keys(part)) if (!fs.existsSync(at)) delete part[at];
  const file = outputFile(where);
  const temp = `${file}.${process.pid}`;
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(temp, JSON.stringify(data), 'utf8');
    fs.renameSync(temp, file);
  } catch {
    fs.rmSync(temp, { force: true });
  }
}

/** The disk the worktree at `dir` uses, with what it reaches outside itself, each folder named. */
function weigh(dir, size) {
  const own = size(dir);
  if (own.size_bytes === undefined) return own;
  const reach = reachOf(dir).targets.map((item) => ({ path: item.path, via: item.via, ...size(item.path) }));
  if (reach.length === 0) return own;
  const bytes = own.size_bytes + reach.reduce((sum, item) => sum + (item.size_bytes ?? 0), 0);
  const partial = own.size_partial || reach.some((item) => item.size_partial);
  return { size_bytes: bytes, size_gb: gbOf(bytes), ...(partial ? { size_partial: true } : {}), reach };
}

/** Sizes one folder within `deadline`, `each` ms at most, reading again only the caches that changed since `caches`. */
const sizer = (deadline, each, caches) => (dir) => {
  if (!fs.existsSync(dir)) return {};
  const size = treeSize(dir, Math.min(deadline, Date.now() + each), caches);
  return { size_bytes: size.bytes, size_gb: size.gb, ...(size.partial ? { size_partial: true } : {}) };
};

/**
 * What one effort takes, from its worktrees' sizes: `{ bytes, grew, since, over }`.
 * `grew` is null where either side of the comparison was cut short. A `beat`
 * makes this measure the one the next is compared with.
 */
function outputOf(trees, data, { limit, beat = false, now = Date.now() }) {
  const sized = trees.filter((item) => item.size_bytes !== undefined);
  if (!sized.length) return null;
  const out = { bytes: 0, grew: 0, since: null, partial: sized.some((item) => item.size_partial) };
  for (const item of sized) {
    const before = data.trees[item.path];
    const said = { at: now, bytes: item.size_bytes, ...(item.size_partial ? { partial: true } : {}) };
    out.bytes += item.size_bytes;
    if (before) {
      out.grew = out.grew === null || before.partial || item.size_partial ? null : out.grew + item.size_bytes - before.bytes;
      out.since = Math.min(out.since ?? Infinity, before.at);
    } else if (!item.size_partial && out.grew !== null) out.grew += item.size_bytes;
    if (beat || !before || now - before.at > 24 * 3600 * 1000) data.trees[item.path] = said;
  }
  if (out.since === null) out.grew = null;
  out.over = limit > 0 && out.bytes > limit * 1024 ** 3;
  return out;
}

/** `205 GB, up 12 GB since 13:00, over the 100 GB of output-warn`. */
export function outputWords(output, limit) {
  const amount = (bytes) => sizeAmount({ size_bytes: bytes, size_gb: gbOf(bytes) });
  const moved = output.grew !== null && Math.abs(output.grew) >= 1024 ** 3;
  return `${output.partial ? 'at least ' : ''}${amount(output.bytes)}${moved ? `, ${output.grew > 0 ? 'up' : 'down'} ${amount(Math.abs(output.grew))}${output.since ? ` since ${clock(output.since)}` : ''}` : ''}${output.over ? `, over the ${limit} GB of output-warn` : ''}`;
}

/** How long a beat spends on sizes, and how long it waits for one `trim` command. */
const BEAT_SIZE_MS = 30000;
const TRIM_MS = 2 * 60 * 1000;

/**
 * Keeps running efforts' build output bounded, on a heartbeat's beat: trims
 * Cargo's, runs each `trim` the repository's `outside:` declares, then measures
 * what each of `efforts` (`{ effort, surface, builders }`) takes. Trimming is the
 * whole repository's, so it takes every open effort's worktrees, in `all`, whatever
 * the beat is about. A `trim` runs once in `trim-after` hours, or on each beat
 * while an effort is over its limit and the last one ended.
 * Returns `{ limit, freed, efforts, failed }`, the sizes by effort.
 */
export function tendOutput(repoDir, efforts, { all = efforts, now = Date.now(), budget = BEAT_SIZE_MS } = {}) {
  const where = locate(path.join(repoDir, '.aep'));
  const settings = readSettings(aepIn(where.main, where));
  const trees = worktreeList(where.repo);
  const data = readOutput(where);
  const freed = trimEfforts(where, trees, liveReach(where, [], trees)).reduce((sum, item) => sum + item.bytes, 0);
  const paths = (effort) => [effort.surface, ...(effort.builders ?? []).map((item) => item.path)].filter((at) => at && !same(at, where.main));
  const failed = [];
  const held = all.flatMap(paths);
  const over = all.some((effort) => settings.outputWarn > 0 && paths(effort).reduce((sum, at) => sum + (data.trees[at]?.bytes ?? 0), 0) > settings.outputWarn * 1024 ** 3);
  for (const command of held.length && settings.trimAfter > 0 ? new Set(settings.outside.map((item) => item.trim).filter(Boolean)) : []) {
    // One that outlived its wait may still run, so it waits its hours out like any other.
    const last = data.trims[command] ?? {};
    if ((!over || last.slow) && now - (Number(last.at) || 0) < settings.trimAfter * 3600 * 1000) continue;
    const result = spawnSync(command, {
      cwd: where.main, shell: true, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, timeout: TRIM_MS,
      env: { ...process.env, AEP_TREES: held.join(path.delimiter), AEP_REPO: where.main },
    });
    const slow = result.error?.code === 'ETIMEDOUT';
    data.trims[command] = { at: now, ...(slow ? { slow } : {}) };
    if (result.status !== 0) failed.push(`${command}: ${slow ? `still running after ${TRIM_MS / 60000} minutes` : `${result.stderr ?? ''}`.trim().split(/\r?\n/).at(-1) || `exit ${result.status}`}`);
  }
  const deadline = Date.now() + budget;
  const out = {};
  efforts.forEach((effort, at) => {
    // Each gets its share of what is left, so one large folder never hides the rest.
    const size = sizer(deadline, Math.max(1000, (deadline - Date.now()) / (efforts.length - at)), data.caches);
    const sized = outputOf(paths(effort).map((dir) => ({ path: dir, ...weigh(dir, size) })), data, { limit: settings.outputWarn, beat: true, now });
    if (sized) out[effort.effort] = { ...sized, words: outputWords(sized, settings.outputWarn) };
  });
  saveOutput(where, data);
  return { limit: settings.outputWarn, freed, efforts: out, failed };
}

function isRealDir(at) {
  try {
    return fs.lstatSync(at).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Deletes what `leftBehind` found, and forgets the gone worktrees the
 * registry holds nothing of any more. Returns the folders deleted.
 */
function clearLeftBehind(where, items) {
  const freed = [];
  for (const item of items) {
    const left = clearOwned([item.path]);
    if (left.length === 0) freed.push(item.path);
    noteRemoval(where, item.tree, [left.length ? unfinished(item.path, left[0]) : `deleted ${item.path}, ${item.reason}`], { removed: left.length === 0 });
  }
  const listed = worktreeList(where.repo).filter((tree) => !tree.prunable).map((tree) => tree.path);
  updateReach(where, (data) => {
    for (const tree of Object.keys(data)) {
      if (listed.some((dir) => same(dir, tree)) || fs.existsSync(tree)) continue;
      data[tree] = [].concat(data[tree]).filter((target) => typeof target === 'string' && fs.existsSync(target));
    }
  });
  return freed;
}

/**
 * Deletes each folder of `owned`, its marks (`CACHEDIR.TAG` and dot-files at
 * its top) last, so a deletion cut short still shows whose it is when a later
 * run judges it again. Returns what stayed, as `{ path, left, first, code }`.
 */
function clearOwned(owned) {
  const left = [];
  for (const target of owned) {
    let entries = [];
    try {
      entries = fs.readdirSync(target, { withFileTypes: true });
    } catch {
      // Gone, or unreadable: clearTree says which.
    }
    const marks = (entry) => entry.isFile() && (entry.name === 'CACHEDIR.TAG' || entry.name.startsWith('.'));
    let first = null;
    for (const entry of entries.filter((item) => !marks(item))) {
      const result = clearTree(path.join(target, entry.name));
      if (!result.removed) first ??= result;
    }
    const result = first ? { removed: false, left: first.left, first: first.first, code: first.code } : clearTree(target);
    if (!result.removed) left.push({ path: target, left: result.left, first: result.first, code: result.code });
  }
  return left;
}

/** How long AEP waits for one cleanup before it reports it and goes on; the command itself may run on. */
const CLEANUP_MS = 10 * 60 * 1000;

/** The worktrees this run removed, per repository, for the cleanups its `outside:` declares. */
const removals = new Map();

/** Notes what a removal at `dir` did; `removed` false where it freed nothing yet, which runs no cleanup. */
function noteRemoval(where, dir, notes = [], { removed = true } = {}) {
  const list = removals.get(where.main) ?? removals.set(where.main, { where, paths: [], notes: [] }).get(where.main);
  if (removed && !list.paths.some((item) => same(item, dir))) list.paths.push(dir);
  list.notes.push(...notes.map((note) => `${path.basename(dir)}: ${note}`));
}

/**
 * Runs each `cleanup` the repository's `outside:` declares, once, in its main
 * checkout, for every repository a command removed worktrees from, with their
 * paths in `AEP_REMOVED`. A failure is reported, never thrown: the worktrees
 * are gone.
 */
function afterRemovals() {
  const cleanup = [];
  const notes = [];
  for (const { where, paths, notes: said } of removals.values()) {
    notes.push(...said);
    if (paths.length === 0) continue;
    const commands = [...new Set(readSettings(aepIn(where.main, where)).outside.map((item) => item.cleanup).filter(Boolean))];
    for (const command of commands) {
      const result = spawnSync(command, {
        cwd: where.main, shell: true, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, timeout: CLEANUP_MS,
        env: { ...process.env, AEP_REMOVED: paths.join(path.delimiter), AEP_REPO: where.main },
      });
      const tail = result.error?.code === 'ETIMEDOUT'
        ? `still running after ${CLEANUP_MS / 60000} minutes, and AEP stopped waiting for it`
        : `${result.stdout ?? ''}${result.stderr ?? ''}`.trim().split(/\r?\n/).slice(-5).join('\n');
      cleanup.push({ repo: where.main, command, ok: result.status === 0, status: result.status, removed: paths, tail });
    }
  }
  removals.clear();
  return { cleanup, notes };
}

/** One line for the cleanups a command ran. */
function cleanupLine(runs) {
  return runs.map((item) => `ran cleanup "${item.command}"${item.ok ? '' : ` and it failed (${item.status === null ? "still running" : `exit ${item.status}`}): ${item.tail.split('\n').at(-1) ?? ''}`}`).join('; ');
}

/**
 * Removes one worktree of AEP's whatever holds it: the drive letters into it
 * first, then every file it can delete (long paths, read-only files and links
 * included, a link removed and never entered), then git's record of it, then
 * the build output it reached outside itself that is provably its own. What a
 * process still holds stays recorded, and a later `status`, `open` or `close`
 * finishes it. The caller has already judged that nothing in it is lost.
 */
function retireTree(where, tree) {
  const letters = releaseLettersInto([tree.path]).released.map((item) => item.letter);
  // What it reaches is read before its links go, with what earlier runs knew.
  const seen = fs.existsSync(tree.path) ? reachOf(tree.path).targets.map((item) => item.path) : [];
  const recorded = Array.isArray(tree.reach) ? tree.reach.filter((item) => typeof item === 'string' && path.isAbsolute(item)) : [];
  const known = [...seen, ...reachedBefore(where, tree.path), ...recorded].filter((item, at, list) => list.findIndex((other) => same(other, item)) === at);
  const judged = judgeReach(tree.path, known, liveReach(where, [tree.path]));
  // A target not judged for want of time is judged again by a later sweep.
  const retry = judged.kept.filter((item) => item.retry).map((item) => item.path);
  const record = {
    path: tree.path, branch: tree.branch ?? null, head: tree.head ?? null, since: tree.since ?? new Date().toISOString().slice(0, 10),
    ...(judged.owned.length || retry.length ? { reach: [...judged.owned, ...retry] } : {}),
  };
  noteRemoving(where, record);
  git(where.main, ['worktree', 'unlock', tree.path], { allowFail: true });
  // A worktree outside AEP's folder (a runtime's) stays locked until its
  // removal finishes: git then keeps listing it, which is what lets its record
  // be trusted and the removal finished by a later sweep.
  const ours = inside(tree.path, worktreesDir(where));
  if (!ours) git(where.main, ['worktree', 'lock', '--reason', 'aep: removal unfinished', tree.path], { allowFail: true });
  const result = clearTree(tree.path);
  askAgain();
  const reachLeft = clearOwned(judged.owned);
  const pendingReach = [...reachLeft.map((item) => item.path), ...retry];
  const done = result.removed && pendingReach.length === 0;
  // The record goes first: once git lets the worktree go, it is no longer trusted.
  if (done) dropRemoving(where, tree.path);
  else {
    noteRemoving(where, {
      ...record, ...(pendingReach.length ? { reach: pendingReach } : { reach: undefined }),
      ...(result.removed ? {} : { left: result.left, first: result.first }),
    });
  }
  if (done && !ours) git(where.main, ['worktree', 'unlock', tree.path], { allowFail: true });
  git(where.main, ['worktree', 'prune'], { allowFail: true });
  if (result.removed) updateReach(where, (data) => delete data[reachKey(data, tree.path)]);
  const freed = judged.owned.filter((item) => !reachLeft.some((left) => same(left.path, item)));
  // A cleanup runs only where something went: the worktree, or its build output.
  noteRemoval(where, tree.path, [
    freed.length ? `deleted its build output at ${freed.join(', ')}` : null,
    ...reachLeft.map((item) => unfinished(item.path, item)),
    ...judged.kept.map((item) => `kept ${item.path}, which it reaches: ${item.reason}`),
  ].filter(Boolean), { removed: result.removed || freed.length > 0 });
  return { ...result, letters, freed, ...(reachLeft.length ? { reach_left: reachLeft } : {}), ...(judged.kept.length ? { reach_kept: judged.kept } : {}) };
}

/** What a removal that could not finish says, and what finishes it. */
function unfinished(dir, result) {
  return `${result.left} entr${result.left === 1 ? 'y' : 'ies'} under ${dir} could not be deleted (${result.first}${result.code ? `, ${result.code}` : ''}): a process still holds ${result.left === 1 ? 'it' : 'them'}. Close it, and the next aep status, open or close finishes the removal`;
}

const BUILDER = /^(\d+-[a-z0-9][a-z0-9-]*)\.b(\d+)$/;

/**
 * An effort's builder worktrees: AEP's own, `<effort>.b<n>` beside the
 * surface, and any worktree made inside its surface, whoever made it. Both
 * count toward `builder-worktrees` and go when the effort closes.
 */
function buildersOf(where, effort, surface, trees = worktreeList(where.repo)) {
  return trees.filter((tree) => !same(tree.path, where.main) && !(surface && same(tree.path, surface))
    && ((surface && inside(tree.path, surface))
      || (same(path.dirname(tree.path), worktreesDir(where)) && BUILDER.exec(path.basename(tree.path))?.[1] === effort)));
}

/**
 * A surface's uncommitted paths, without the builder worktrees nested in it,
 * which show there as untracked folders and are judged on their own.
 */
function surfaceDirt(where, effort, surface) {
  const nested = buildersOf(where, effort, surface).filter((tree) => inside(tree.path, surface))
    .map((tree) => `${path.relative(surface, tree.path).split(path.sep).join('/')}/`);
  return dirtyPaths(surface).filter((file) => !nested.some((dir) => file === dir || file.startsWith(dir)));
}

/**
 * Why removing a worktree would lose work, or null: uncommitted changes, or
 * commits on a detached head that no branch holds and `onto` does not carry,
 * patch for patch.
 */
function workIn(where, tree, onto) {
  if (!fs.existsSync(tree.path)) return null;
  askAgain(); // what it holds may go on this answer
  // Without its own .git, git would answer for the repository around it.
  if (!fs.existsSync(path.join(tree.path, '.git'))) return tree.prunable ? null : 'git cannot read it (no .git): inspect it';
  const dirty = git(tree.path, ['status', '--porcelain', '--untracked-files=all'], { allowFail: true });
  // Unknown is kept: a status that fails (ownership, a damaged index) proves nothing is lost.
  if (dirty === null) return 'git status fails in it: inspect it';
  if (dirty) {
    const files = dirty.split(/\r?\n/).map((line) => line.slice(3));
    return `uncommitted changes: ${files.slice(0, 5).join(', ')}${files.length > 5 ? `, and ${files.length - 5} more` : ''}`;
  }
  if (!tree.detached || !tree.head) return null;
  const head = git(tree.path, ['rev-parse', '--verify', '--quiet', 'HEAD'], { allowFail: true }) ?? tree.head;
  if (git(where.repo, ['for-each-ref', '--contains', head, '--format=%(refname)', 'refs/heads', 'refs/remotes'], { allowFail: true })) return null;
  const cherry = onto ? git(where.repo, ['cherry', onto, head], { allowFail: true }) : null;
  if (cherry !== null && !/^\+/m.test(cherry)) return null;
  return `commits at ${head.slice(0, 7)} that no branch holds: bring them into ${onto ?? 'a branch'} (git cherry-pick), or release it with --discard`;
}

/**
 * Removes an effort's builder worktrees that hold no work. Returns what went,
 * what is still being removed, and what was kept with why.
 */
function retireBuilders(where, effort, surface, onto, { discard = false, only = null } = {}) {
  const out = { removed: [], pending: [], kept: [], letters: [] };
  for (const tree of buildersOf(where, effort, surface)) {
    if (only && !only(tree)) continue;
    const work = discard ? null : workIn(where, tree, onto);
    if (work) out.kept.push({ surface: tree.path, reason: work });
    else if (standing(tree.path)) out.kept.push({ surface: tree.path, reason: 'this command runs inside it' });
    else {
      const result = retireTree(where, tree);
      out.letters.push(...result.letters);
      if (result.removed) out.removed.push(tree.path);
      else out.pending.push({ surface: tree.path, reason: unfinished(tree.path, result) });
    }
  }
  return out;
}

/**
 * Finishes what earlier runs left on disk, never an open effort's worktree
 * and never work no branch carries: the removals recorded as unfinished, the
 * worktrees of efforts that merged, builder worktrees whose effort is gone,
 * and drive letters into the project whose folder no longer exists. Read
 * against the base as last fetched; it fetches nothing. A failure here is
 * reported, never thrown: the command that swept still runs.
 */
export function sweep(where) {
  const out = { removed: [], pending: [], kept: [], letters: [], tidied: [], freed: [], trimmed: [] };
  try {
    let trees = worktreeList(where.repo);
    forgetGone(scratchOf(where), { fence: trees.map((tree) => tree.path) });
    const records = readRemoving(where);
    for (const record of records) {
      if (!fs.existsSync(record.path)) {
        // The worktree went; build output judged its own may still be there.
        const reach = Array.isArray(record.reach) ? record.reach.filter((item) => typeof item === 'string' && fs.existsSync(item)) : [];
        // Judged again by its marks, which a deletion cut short leaves last.
        const judged = judgeReach(record.path, reach, liveReach(where, [record.path], trees));
        const left = clearOwned(judged.owned);
        const retry = judged.kept.filter((item) => item.retry).map((item) => item.path);
        if (left.length === 0 && retry.length === 0) {
          dropRemoving(where, record.path);
          // A runtime's worktree, locked while its removal ran, is let go.
          if (!inside(record.path, worktreesDir(where))) {
            git(where.main, ['worktree', 'unlock', record.path], { allowFail: true });
            git(where.main, ['worktree', 'prune'], { allowFail: true });
          }
        } else noteRemoving(where, { ...record, reach: [...left.map((item) => item.path), ...retry] });
        if (judged.owned.length) {
          noteRemoval(where, record.path, [
            judged.owned.length > left.length ? `deleted the rest of its build output at ${judged.owned.filter((item) => !left.some((one) => same(one.path, item))).join(', ')}` : null,
            ...left.map((item) => unfinished(item.path, item)),
          ].filter(Boolean), { removed: left.length < judged.owned.length });
          out.freed.push(...judged.owned.filter((item) => !left.some((one) => same(one.path, item))));
        }
        continue;
      }
      const tree = trees.find((entry) => same(entry.path, record.path));
      // A worktree made at the same path since is somebody's, not the old one.
      if (tree && !tree.prunable && (tree.branch !== record.branch || tree.head !== record.head)) {
        dropRemoving(where, record.path);
        continue;
      }
      // A removal under way shows as tracked files deleted (and, once a
      // .gitignore went, what it ignored as untracked). Changes with nothing
      // deleted are new work in a worktree made at the same path, on the same
      // commit, since.
      if (tree && !tree.prunable && fs.existsSync(path.join(record.path, '.git'))) {
        const status = git(record.path, ['status', '--porcelain', '--untracked-files=all'], { allowFail: true });
        const lines = (status ?? '').split(/\r?\n/).filter(Boolean);
        const added = status === null ? ['unreadable'] : lines.some((line) => /^( D|D |DD)/.test(line)) ? [] : lines;
        if (added.length > 0) {
          dropRemoving(where, record.path);
          out.kept.push({ surface: record.path, reason: status === null ? 'git status fails in it: inspect it' : 'a worktree made here since holds uncommitted changes' });
          continue;
        }
      }
      if (standing(record.path)) {
        out.kept.push({ surface: record.path, reason: 'this command runs inside it' });
        continue;
      }
      const result = retireTree(where, tree ? { ...tree, since: record.since, reach: record.reach } : record);
      out.letters.push(...result.letters);
      if (result.removed) out.removed.push(record.path);
      else out.pending.push({ surface: record.path, reason: unfinished(record.path, result) });
    }

    // Worktrees of merged efforts, under AEP's own folder.
    const upstream = knownBase(where);
    if (records.length > 0) trees = worktreeList(where.repo);
    // `tidyMerged` asks git itself before it removes any of them.
    const { merged } = effortIndex(where);
    for (const branch of merged) {
      const holder = trees.find((tree) => tree.branch === branch);
      if (!holder || !inside(holder.path, worktreesDir(where))) continue;
      const tidied = tidyMerged(where, branch, { upstream, fastForward: false });
      if (!tidied) continue;
      out.tidied.push(tidied.effort);
      out.removed.push(...tidied.removed);
      out.pending.push(...(tidied.pending ?? []));
      out.kept.push(...tidied.kept.filter((item) => item.surface));
      out.letters.push(...(tidied.letters ?? []));
    }

    // Builder worktrees whose effort no branch holds any more.
    const open = effortIndex(where);
    let sure = null;
    const asked = () => (sure ??= effortIndex(where, { fresh: true }));
    if (merged.length > 0) trees = worktreeList(where.repo);
    for (const tree of trees) {
      const match = same(path.dirname(tree.path), worktreesDir(where)) ? BUILDER.exec(path.basename(tree.path)) : null;
      if (!match || open.has(match[1]) || asked().has(match[1])) continue;
      const work = damaged(where, match[1]) ? `git cannot read the branch ${match[1]}, so whether its effort is open is not known` : workIn(where, tree, upstream);
      if (work) out.kept.push({ surface: tree.path, reason: work });
      else if (!standing(tree.path)) {
        const result = retireTree(where, tree);
        out.letters.push(...result.letters);
        if (result.removed) out.removed.push(tree.path);
        else out.pending.push({ surface: tree.path, reason: unfinished(tree.path, result) });
      }
    }

    // The copy of the latest version, a day after it was last asked for.
    const copy = endCopy(where, { idle: true });
    if (copy?.removed) out.removed.push(copy.surface);
    else if (copy) out.kept.push({ surface: copy.surface, reason: copy.why });
    out.letters.push(...(copy?.letters ?? []));

    // Letters into the project whose folder is gone.
    const stale = driveLetters({ fresh: true }).filter((item) => (inside(item.target, where.main) || inside(actual(item.target), actual(where.main))) && !fs.existsSync(item.target));
    if (stale.length > 0) {
      const gone = new Set(stale.map((item) => item.target));
      out.letters.push(...releaseLettersInto([...gone]).released.map((item) => item.letter));
    }

    // Build output that worktrees gone by other means left, where provably theirs.
    trees = worktreeList(where.repo);
    const live = liveReach(where, [], trees);
    if (leftBehind(where, trees, live, open).auto.length) out.freed.push(...clearLeftBehind(where, leftBehind(where, trees, live, asked()).auto));

    // A running effort's Cargo output, kept bounded.
    out.trimmed = trimEfforts(where, trees, live, open);
  } catch (error) {
    out.error = error.message;
  }
  out.letters = [...new Set(out.letters)];
  return out;
}

/** One line for a sweep, or null where it did nothing. */
function sweptLine(swept) {
  if (!swept) return null;
  const parts = [
    swept.removed.length ? `removed ${swept.removed.length} worktree${swept.removed.length > 1 ? 's' : ''} left on disk` : null,
    swept.letters.length ? `released drive letter${swept.letters.length > 1 ? 's' : ''} ${swept.letters.join(', ')}` : null,
    swept.pending.length ? `${swept.pending.length} removal${swept.pending.length > 1 ? 's' : ''} still waiting on a process` : null,
    swept.error ? `the sweep stopped: ${swept.error}` : null,
  ].filter(Boolean);
  return parts.length ? `swept: ${parts.join('; ')}` : null;
}

// --- before making a worktree ----------------------------------------------------------

const longPathsSeen = new Map();

/**
 * Windows long paths for this repository: sets `core.longpaths` on it where
 * git does not already have it, and reads whether the machine has
 * `LongPathsEnabled`. Null off Windows.
 */
function longPathsFor(where) {
  if (!windowsLike()) return null;
  if (longPathsSeen.has(where.main)) return longPathsSeen.get(where.main);
  let set = false;
  if (git(where.main, ['config', '--type=bool', 'core.longpaths'], { allowFail: true }) !== 'true') {
    set = git(where.main, ['config', 'core.longpaths', 'true'], { allowFail: true }) !== null;
  }
  const answer = { registry: longPathsEnabled(), git: true, set };
  longPathsSeen.set(where.main, answer);
  return answer;
}

/** What `long-paths` and the registry say, as one sentence; null where long paths are on or this is not Windows. */
function longPathsWarning(long, settings) {
  if (!long || long.registry !== false) return null;
  return `Windows long paths are off (LongPathsEnabled is 0), so a build deeper than 260 characters under .aep/worktrees/ can fail${settings.longPaths === 'required' ? ', and the project\'s settings say long-paths: required' : ''}. An administrator turns them on once, in PowerShell: ${LONG_PATHS_COMMAND}. Never map a drive letter to shorten a path; the guard refuses it`;
}

/**
 * Checks the machine before AEP makes a worktree at `dir`: free space against
 * the floor and the mark, and long paths on Windows. `making` refuses below
 * the floor, or without long paths where the repository requires them;
 * otherwise each is a warning. Returns `{ disk, warnings }`.
 */
function preflight(where, settings, dir, { making = true } = {}) {
  const warnings = [];
  const disk = diskGate(dir, settings.disk);
  if (disk.level === 'refuse' && making) throw new Stop(disk.message, { disk });
  if (disk.level !== 'ok') warnings.push(disk.message);
  const long = longPathsFor(where);
  const warning = longPathsWarning(long, settings);
  if (warning && making && settings.longPaths === 'required') {
    throw new Stop(`no worktree is made while ${warning.replace(/^Windows long paths/, 'Windows long paths')}`, { long_paths: long });
  }
  if (warning) warnings.push(warning);
  return { disk, warnings };
}

// --- commands --------------------------------------------------------------------------

/**
 * Every effort number in use, as number -> the names using it: effort
 * directories in the main checkout and this tree, local branches, open
 * efforts, those on the base's remote copy, and AEP's surfaces.
 */
function numbersInUse(where, index) {
  const used = new Map();
  const take = (name) => {
    const match = /^(\d+)-/.exec(name);
    if (!match) return;
    const number = Number(match[1]);
    if (!used.has(number)) used.set(number, new Set());
    used.get(number).add(name);
  };
  for (const tree of [where.main, where.repo]) {
    const dir = path.join(aepIn(tree, where), 'efforts');
    if (fs.existsSync(dir)) fs.readdirSync(dir).forEach(take);
  }
  localBranches(where).forEach(take);
  [...index.keys()].forEach(take);
  // Merged where the local default branch has not caught up yet.
  mergedEfforts(where, knownBase(where)).forEach(take);
  const dir = worktreesDir(where);
  if (fs.existsSync(dir)) fs.readdirSync(dir).forEach(take);
  return used;
}

function nextNumber(used) {
  return used.size > 0 ? Math.max(...used.keys()) + 1 : 1;
}

/**
 * The highest issue or pull request number the forge has, or null where it
 * cannot be told within a few seconds: no tracker, no `gh`, offline. GitHub
 * numbers issues and pull requests from one sequence, and an effort numbered
 * inside it collides with whichever got the number first.
 */
function forgeHighest(where, settings) {
  if (settings.tracker !== 'github') return null;
  const answer = forge(where.repo, ['api', 'repos/{owner}/{repo}/issues?state=all&per_page=1&sort=created&direction=desc', '--jq', '.[0].number'], { timeout: 8000 });
  return answer.ok && /^\d+$/.test(answer.stdout) ? Number(answer.stdout) : null;
}

/**
 * What an `open` of `slug` stopped part-way left behind: a branch or an AEP
 * surface named `<number>-<slug>` whose spec was never committed, and whose
 * number nothing else uses. A re-run resumes it rather than numbering a new
 * effort beside it and orphaning it.
 */
function halfMade(where, index, used, slug) {
  const pattern = new RegExp(`^\\d+-${slug}$`);
  const names = new Set(localBranches(where).filter((name) => pattern.test(name)));
  const dir = worktreesDir(where);
  if (fs.existsSync(dir)) fs.readdirSync(dir).filter((name) => pattern.test(name)).forEach((name) => names.add(name));
  const base = resolveBase(where.repo);
  const committed = (name) => (branchExists(where.repo, name) && specOn(where, name, name))
    || (base && specOn(where, base, name))
    || fs.existsSync(path.join(aepIn(where.main, where), 'efforts', name));
  return [...names].filter((name) => !index.has(name)
    && [...used.get(Number(name.split('-')[0]))].every((user) => user === name)
    && !committed(name)).sort();
}

/**
 * The worktree this command stands in, where it is one a runtime supplied: a
 * linked worktree that is not under the main checkout's `.aep/worktrees/`, such
 * as a T3 Code thread's. Null in the main checkout and in AEP's own surfaces.
 */
function runtimeSurface(where) {
  if (same(where.repo, where.main) || inside(where.repo, worktreesDir(where))) return null;
  const tree = worktreeList(where.repo).find((entry) => same(entry.path, where.repo));
  return tree ? { path: where.repo, branch: tree.branch } : null;
}

function trackerSteps(where, settings, { effort, branch, number, issue, needs }) {
  if (settings.tracker === 'none') return [];
  const template = (name) => `${where.aepRel}/templates/${name}.template.md`;
  const steps = issue ? [
    `push ${branch} and open a draft pull request from ${template('pull-request')} that closes #${number}, its body ended by aep fold ${effort} --body <file>`,
    `end issue #${number}'s body with aep fold ${effort} --body <file>, in one edit`,
  ] : [
    `push ${branch} and open a draft pull request from ${template('pull-request')}, its body ended by aep fold ${effort} --body <file>; this effort has no issue`,
    `if the pull request's number is not ${number}, keep the effort's name; never rename it by hand`,
  ];
  if (needs.length > 0) steps.push(`name each builds-on edge in the pull request body: ${needs.map((need) => need.effort).join(', ')}`);
  steps.push(`set type: and the human's priority: on the pull request${issue ? ` and issue #${number}` : ''}, and any flag a fact establishes; status: and size: are the label job's where it runs`);
  return steps;
}

/**
 * Re-enters an open effort: the worktree holding its branch wherever that is,
 * or a new one at `.aep/worktrees/<effort>` where only the branch is left.
 * Never a second worktree for one branch.
 */
function reenter(where, settings, effort, branch) {
  const holder = holderOf(where, branch);
  const base = resolveBase(where.repo);
  const out = (surface, opened, extra = {}, warnings = []) => {
    const spec = readSpec(path.join(aepIn(surface, where), 'efforts', effort));
    return {
      effort, name: nameOf({ effort, title: spec.fields.title }), branch, base, surface, opened, status: spec.status ?? null,
      adopted: !inside(surface, worktreesDir(where)), ...extra, warnings, tracker: [],
      summary: `${effort} is open; ${opened} its surface at ${surface}${warnings.length ? `. Warning: ${warnings.join('. ')}` : ''}`,
    };
  };
  if (holder) {
    if (same(holder.path, where.main)) throw heldByMain(where, effort, branch);
    // Nothing is made: the machine's state is said, never refused.
    const { warnings } = preflight(where, settings, holder.path, { making: false });
    const adopted = !inside(holder.path, worktreesDir(where));
    const setup = dirtyPaths(holder.path).length === 0
      ? warm(where, settings, holder.path, { whenChanged: true, runtime: adopted })
      : { ran: false, reason: 'the surface has uncommitted changes' };
    return out(holder.path, 'reentered', { setup }, warnings);
  }
  const surface = surfaceFor(where, effort);
  const standing = worktreeList(where.repo).find((tree) => same(tree.path, surface));
  if (standing && !standing.prunable) {
    if (standing.detached) {
      git(surface, ['switch', '--quiet', branch]);
      return out(surface, 'reentered');
    }
    throw new Stop(`${surface} holds ${standing.branch}, not ${branch}. Inspect it, then remove it`, { surface });
  }
  git(where.main, ['worktree', 'prune'], { allowFail: true });
  if (fs.existsSync(surface)) {
    // A directory left by a removal that could not finish, such as one the
    // shell was standing in. Empty, it is litter; recorded, the sweep that ran
    // first could not finish it; with files otherwise, it is somebody's.
    if (fs.readdirSync(surface).length > 0) {
      const record = readRemoving(where).find((item) => same(item.path, surface));
      if (record) throw new Stop(`${surface} is still being removed: ${record.first ?? 'a file'} is held by a process. Close what holds it, then open again`, { surface });
      throw new Stop(`${surface} exists and is not a worktree of this repository. Look inside: move what is somebody's, and remove it only then`, { surface });
    }
    fs.rmdirSync(surface);
  }
  const { warnings } = preflight(where, settings, surface);
  fs.mkdirSync(path.dirname(surface), { recursive: true });
  dropRemoving(where, surface);
  git(where.main, ['worktree', 'add', '--quiet', surface, branch]);
  const setup = warm(where, settings, surface);
  return out(surface, 'recreated', { setup }, warnings);
}

/** The frontmatter's own lines, which are all a field is ever read from. */
const headOf = (text) => /^\uFEFF?---\r?\n(?:([\s\S]*?)\r?\n)?---/.exec(text)?.[1] ?? '';

/** `text` without that field in its frontmatter; the body is its writer's. */
function dropField(text, field) {
  const head = headOf(text);
  const at = text.indexOf('---') + 3;
  const eol = head.includes('\r\n') ? '\r\n' : '\n';
  return head ? text.slice(0, at) + text.slice(at).replace(head, () => head.split(/\r?\n/).filter((line) => !line.startsWith(`${field}:`)).join(eol)) : text;
}

/**
 * The human's own no to this effort, as a hook or an agent wrote it from their
 * words: a `merge: human` that says more than a template's. "The same as its
 * vision" is no no, though it leaves that line behind it.
 */
function saidNo(text) {
  const [, note] = /^merge:[ \t]*(?:human|ask)[ \t]+#[ \t]*(.+)$/m.exec(headOf(text)) ?? [];
  return Boolean(note) && !/^human(?: \(or ask|; auto:)/.test(note) && frontmatterOf(text).grants !== 'vision';
}

/** A spec whose human wants to be asked, whatever a vision or their usual answer says. */
const askedAbout = (text) => (saidNo(text) && frontmatterOf(text).grants === 'own' ? text
  : setField(setField(text, 'merge', saidNo(text) ? /^merge:[ \t]*(.+)$/m.exec(headOf(text))[1] : `${'human'.padEnd(16)} # the human wants to be asked about this one (aep open --ask)`), 'grants', 'own'));

/** A spec out of its vision: an answer of its own stays its own, and "the same as its vision" says nothing any more. */
function without(text) {
  const shared = frontmatterOf(text).grants === 'vision';
  const out = dropField(text, 'vision');
  return shared ? setField(dropField(out, 'grants'), 'merge', 'human') : out;
}

/** A spec given to a vision: its line, and where the human said no to this effort alone, that their no still holds under the vision's yes. */
function givenTo(text, slug) {
  const linked = setField(text, 'vision', slug);
  return saidNo(text) && frontmatterOf(text).grants === undefined ? setField(linked, 'grants', `${'own'.padEnd(16)} # the human answered for this one before it was ${slug}'s`) : linked;
}

/** Gives an open effort the vision `--vision` names, or takes it out with `none`, and with `--ask` keeps it the human's to merge, committed in its own checkout; a second run finds it done. */
function linkVision(where, settings, effort, branch, slug, ask) {
  if (!slug && !ask) return {};
  if (slug && slug !== 'none' && !fs.existsSync(path.join(aepIn(where.main, where), 'visions', `${slug}.md`))) throw new Stop(`no vision named ${slug} in ${where.aepRel}/visions/ of the main checkout`);
  const { surface } = reenter(where, settings, effort, branch);
  const rel = `${where.aepRel}/efforts/${effort}/spec.md`;
  const file = path.join(surface, ...rel.split('/'));
  const text = fs.readFileSync(file, 'utf8');
  const now = frontmatterOf(text).vision;
  const moves = Boolean(slug) && (slug === 'none' ? Boolean(now) : now !== slug);
  const kept = ask ? askedAbout(text) : text;
  if (!moves && kept === text) return {};
  const dirty = dirtyPaths(surface);
  const clean = !dirty.includes(rel);
  const index = `${where.aepRel}/index.md`;
  // The vision's prototype is its efforts' too, where this one is still open and names none of its own.
  const named = moves && slug !== 'none' && clean && frontmatterOf(kept).prototype === undefined && frontmatterOf(kept).status !== 'implemented' ? builtOn(visionsOf(aepIn(where.main, where)).find((item) => item.slug === slug) ?? {}) : null;
  const model = named && prototypesIn(where, {}).some((item) => item.prototype === named) ? named : null;
  if (model) recordSaved(where, model);
  fs.writeFileSync(file, !moves ? kept : slug === 'none' ? without(kept) : givenTo(kept, slug), 'utf8');
  // Words not yet committed are their writer's: the line waits for their commit.
  // The index says whose an open effort is, so it goes with the line.
  const both = clean && !dirty.includes(index) && fs.existsSync(path.join(surface, ...index.split('/')));
  const notes = `${where.aepRel}/efforts/${effort}/notes/prototype`;
  let took = false;
  if (model) {
    fs.writeFileSync(file, setField(fs.readFileSync(file, 'utf8'), 'prototype', model), 'utf8');
    took = takeRecord(where, surface, effort, model);
  }
  if (both) writeIndex(aepIn(surface, where));
  if (clean) git(surface, ['commit', '--quiet', '--only', '-m', `docs(${effort}): ${!moves ? 'the human wants to be asked' : slug === 'none' ? `leaves ${now}` : `belongs to ${slug}`}`, '--', rel, ...(both ? [index] : []), ...(took ? [notes] : [])]);
  return { ...(!moves ? { asks: true } : slug === 'none' ? { left: now } : { vision: slug }), linked: clean ? 'committed' : 'commit it with the spec\'s other changes' };
}

function open(root, args) {
  const where = locate(root);
  const settings = readSettings(root);
  const wanted = args.positional[0];
  if (!wanted) throw new Stop('usage: aep open <slug|effort> [--number <n>] [--vision <v>|none] [--on <effort>] [--issue] [--ask]');

  const index = effortIndex(where);
  const existing = pickEffort([...index.keys()], wanted);
  const named = args.flags.vision;
  if (named !== undefined && named !== 'none' && !VISION_SLUG.test(String(named))) throw new Stop(`${named} is not a vision's slug; --vision none keeps an effort out of any`);
  if (existing) {
    const linked = linkVision(where, settings, existing, branchFrom(index, existing), named, args.flags.ask === true);
    const out = { ...reenter(where, settings, existing, branchFrom(index, existing)), ...linked };
    if (linked.vision) {
      const may = mayWords(where, readArtifact(path.join(out.surface, where.aepRel, 'efforts', existing, 'spec.md')).fields);
      out.may = may;
      out.summary = `${out.summary}. It is ${linked.vision}'s now, and without asking the human it may ${may ?? 'do nothing more'}${saidNo(fs.readFileSync(path.join(out.surface, where.aepRel, 'efforts', existing, 'spec.md'), 'utf8')) ? `; the human said no for this one before, and that still holds: aep grants ${existing} --own asks again` : ''}`;
      out.next = `fit it to its vision: read ${path.join(aepIn(where.main, where), 'visions', `${linked.vision}.md`)}, give it a row in that file's # Efforts, bring its spec in line with the vision's taste and non-negotiables, then push its branch, since a merge reads the spec there`;
    }
    if (linked.asks) out.summary = `${out.summary}. It asks the human before it merges now; push its branch, since a merge reads the spec there`;
    if (linked.left) out.summary = `${out.summary}. It is not ${linked.left}'s any more, nor has it that vision's yes: it ${mayWords(where, readArtifact(path.join(out.surface, where.aepRel, 'efforts', existing, 'spec.md')).fields) ? 'has only its own' : 'asks the human before it merges'}; push its branch, since a merge reads the spec there`;
    // An answer kept before anyone here knew it was open may be older than its spec, so it is asked for again.
    const stray = path.join(aepIn(where.main, where), 'scratch', existing.replace(/^\d+-/, ''), 'grants.json');
    if (!fs.existsSync(stray)) return out;
    fs.rmSync(stray);
    return { ...out, summary: `${out.summary}. The human answered what it may do before it was open here, and that is not in its spec: ask once more, aep grants ${existing}` };
  }

  if (/^\d+$/.test(wanted)) throw new Stop(`no branch holds an effort numbered ${wanted}. To open a new one, name its slug`);
  const slug = wanted.replace(/^\d+-/, '');
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) throw new Stop(`${wanted} is not a slug: use lowercase letters, digits, and hyphens`);
  if (args.flags.issue && !args.flags.number) throw new Stop('--issue says --number is an issue\'s. Pass --number <issue> with it');

  // A run that stopped part-way left a branch or a surface for this slug; the
  // re-run carries it on instead of numbering a second effort beside it.
  const used = numbersInUse(where, index);
  const resume = halfMade(where, index, used, slug);
  let number;
  if (args.flags.number) number = Number(args.flags.number);
  else if (/^\d+-/.test(wanted)) number = Number(wanted.split('-')[0]);
  else if (resume.length > 1) {
    throw new Stop(`earlier runs of open left ${resume.join(' and ')}, none committed. Remove all but one, or pass --number`, { half_made: resume });
  } else if (resume.length === 1) number = Number(resume[0].split('-')[0]);
  else {
    // Past every number in use here, and past the forge's, where it answers.
    const highest = forgeHighest(where, settings);
    number = Math.max(nextNumber(used), highest === null ? 0 : highest + 1);
    while (used.has(number)) number += 1;
  }
  if (!Number.isInteger(number) || number < 1) throw new Stop('--number must be a positive integer');
  const effort = `${number}-${slug}`;
  const resuming = resume.includes(effort);
  const taken = [...(used.get(number) ?? [])].filter((name) => !(resuming && name === effort));
  if (taken.length > 0) {
    throw new Stop(`an effort numbered ${number} already exists: ${taken.join(', ')}. Pass another --number, or none for the next free one`, { taken });
  }

  // The draft is written to scratch, because nothing is written in the main
  // checkout's tracked tree before the effort has a branch.
  const candidates = [path.join(root, 'scratch', slug), path.join(aepIn(where.main, where), 'scratch', slug)];
  const draft = candidates.find((dir) => fs.existsSync(path.join(dir, 'spec.md')));
  if (!draft) {
    throw new Stop(`no draft spec at ${path.join(candidates[0], 'spec.md')}. Write it there first, from ${where.aepRel}/templates/spec.template.md`);
  }
  // What the human answered before there was a draft goes into it here.
  const kept = keptGrants(where, slug);
  if (kept) {
    const file = path.join(draft, 'spec.md');
    // A list of lines goes with the field it stood under.
    const plain = fs.readFileSync(file, 'utf8').replace(/^(allow:)[^\n]*\n(?:(?:[ \t]*(?:#[^\n]*)?\r?\n)*[ \t]*- [^\n]*\n)+/m, '$1 []\n');
    fs.writeFileSync(file, Object.entries(kept).reduce((text, [field, value]) => setField(text, field, value), plain), 'utf8');
    fs.rmSync(path.join(aepIn(where.main, where), 'scratch', slug, 'grants.json'));
  }
  const draftFields = readArtifact(path.join(draft, 'spec.md')).fields;
  const currentBranch = git(where.repo, ['symbolic-ref', '--short', '-q', 'HEAD'], { allowFail: true });
  if (currentBranch?.startsWith(PROTOTYPES) && prototypesIn(where, {}).some((item) => item.branch === currentBranch)) throw new Stop(`this is the prototype ${currentBranch.slice(PROTOTYPES.length)}'s worktree, and real work never continues its branch: open ${slug} from the main checkout, ${where.main}${same(where.repo, where.main) ? ', once that is back on the default branch' : ''}`);

  // A spec above the cap in force still starts, at the cap: raising the cap is
  // the human's, and the work never waits on it.
  const active = visionsOf(aepIn(where.main, where));
  const inDraft = typeof draftFields.vision === 'string' && VISION_SLUG.test(draftFields.vision) ? draftFields.vision : undefined;
  // Neither said: the vision this session runs, or was started for, has it.
  const session = named === undefined && !inDraft ? active.find((item) => item.slug === sessionVision(aepIn(where.main, where)))?.slug : undefined;
  const visionSlug = named === 'none' ? undefined : named ?? inDraft ?? session;
  const visionCap = active.find((item) => item.slug === visionSlug);
  const prototypeHere = (name) => prototypesIn(where, {}).some((item) => item.prototype === name);
  const ownModel = builtOn(draftFields);
  if (ownModel && !prototypeHere(ownModel)) throw new Stop(`there is no prototype ${ownModel} here, which ${slug}'s spec names: aep prototype lists them`);
  // A vision may be worked where its prototype never was: another machine, or after it was dropped.
  const visionModel = typeof draftFields.prototype === 'string' && draftFields.prototype ? null : visionCap ? builtOn(visionCap) : null;
  const model = ownModel ?? (visionModel && prototypeHere(visionModel) ? visionModel : null);
  if (model) recordSaved(where, model);
  const project = projectAgents(aepIn(where.main, where));
  const cap = effortCap({ project, ...(visionCap ? { vision: { slug: visionCap.slug, cap: visionCap.cap } } : {}) });
  const capAsk = draftFields.effort && effortRank(draftFields.effort) > effortRank(cap.level)
    ? `${slug} asks for effort: ${draftFields.effort}, above the cap, ${cap.level} (${cap.from}): it runs at ${cap.level} meanwhile. So ${capAskPlace(cap)}`
    : null;

  // What it builds on decides where it starts. An effort waits for what it
  // builds on to merge: stacking on unmerged work, by `--on`, by the draft's
  // `builds-on:`, or by `stack: true` from the current branch, is the human's
  // opt-in, `allow: [stack]` in the draft spec or in the vision file it names.
  const stacking = grantsFor(where, { ...draftFields, vision: visionSlug }).stack;
  const grantHow = `To stack on unmerged work, the human grants it with allow: [stack] in ${slug}'s spec${visionSlug ? ` or in the vision file ${visionSlug}.md` : ' or in its vision file'}`;
  const wants = [...(args.flags.on ? [args.flags.on] : []), ...[].concat(draftFields['builds-on'] ?? []).map(String)];
  const needs = dependencies(where, index, [...new Set(wants)]);
  const unmerged = needs.filter((need) => need.state === 'open');
  const contains = (outer, inner) => outer.branch !== inner.branch
    && git(where.repo, ['merge-base', '--is-ancestor', inner.branch, outer.branch], { allowFail: true }) !== null;
  const tips = unmerged.filter((need) => !unmerged.some((other) => contains(other, need)));
  if (tips.length > 0 && !stacking) {
    throw new Stop(`${slug} builds on ${tips.map((need) => need.effort).join(' and ')}, not merged. Open ${slug} once ${tips.length > 1 ? 'they merge' : 'it merges'}. ${tips.length > 1 ? `${grantHow}; a branch stacks on one effort, so even then it waits until all but one have merged` : `${grantHow}, then opens with --on ${tips[0].effort}`}${halfHere(where, knownBase(where), tips.map((need) => need.effort))}`, { waits_on: tips.map((need) => need.effort) });
  }
  if (tips.length > 1) {
    throw new Stop(`${slug} builds on ${tips.map((need) => need.effort).join(' and ')}, none merged. A branch stacks on one effort: open ${slug} once all but one have merged`, { waits_on: tips.map((need) => need.effort) });
  }
  const onto = tips[0] ?? null;
  if (onto && !args.flags.on && !settings.stack) {
    throw new Stop(`${slug} builds on ${onto.effort}, which has not merged, and the project's settings do not say stack: true. Pass --on ${onto.effort} to stack on it, or open ${slug} once it merges`, { waits_on: [onto.effort] });
  }
  // With `stack: true` a new effort starts from the current branch, where that
  // is not the default branch, and the human granted stacking. What the effort
  // builds on, named by `--on` or the draft, still decides first. An open
  // effort the current branch holds is recorded as built on, as `--on`
  // records it.
  const defaultBase = resolveBase(where.repo);
  const current = git(where.repo, ['symbolic-ref', '--short', '-q', 'HEAD'], { allowFail: true });
  const onBranch = !onto && settings.stack && current && current !== effort
    && current !== defaultBase && current !== baseName(defaultBase, where.repo) ? current : null;
  // A current branch the default branch already holds is merged work: starting
  // from it stacks on nothing, so the effort starts from the default branch's
  // tip, and needs no grant.
  const merged = onBranch && git(where.repo, ['merge-base', '--is-ancestor', onBranch, defaultBase], { allowFail: true }) !== null;
  const stackOn = merged ? null : onBranch;
  const below = stackOn ? [...index.keys()].find((name) => {
    try {
      return branchFrom(index, name) === stackOn;
    } catch {
      return false;
    }
  }) : null;
  if (stackOn && !stacking) {
    throw new Stop(`the project's settings say stack: true and the current branch, ${stackOn}, is not merged, but nothing grants ${slug} stacking. Open it from the default branch. ${grantHow}`, { waits_on: below ? [below] : [] });
  }
  if (below && !needs.some((need) => need.effort === below)) needs.push({ effort: below, state: 'open', branch: stackOn });
  const base = onto ? onto.branch : stackOn ?? defaultBase;
  if (!base) throw new Stop('no base to branch from: no default branch was found');

  if (settings.tracker !== 'none' && !branchExists(where.repo, effort)) {
    // A claim held elsewhere is a branch of that name on the shared remote,
    // whatever it is called; where none can be told, on any remote.
    const primary = primaryRemote(where.repo);
    const holder = (primary ? [primary] : remotesOf(where.repo))
      .find((name) => git(where.repo, ['ls-remote', '--heads', name, effort], { allowFail: true, quiet: true }));
    if (holder) throw new Stop(`${holder} already has a branch ${effort}. A claim held elsewhere is not taken: fetch it and run aep open ${effort}`);
  }

  // A worktree the runtime supplied is the effort's already, and so is its
  // branch: the runtime records that branch for its thread, and renaming away
  // from it leaves the runtime pointing at a branch nobody works on. Only a
  // detached one, or one standing on the base, gets a branch of AEP's.
  const runtime = runtimeSurface(where);
  // Everything else checked: the machine has room for one more worktree's
  // build, or nothing is made.
  const { warnings } = preflight(where, settings, runtime ? runtime.path : worktreesDir(where));
  if (capAsk) warnings.push(capAsk);
  if (visionModel && !model) warnings.push(`the vision ${visionSlug} is built from the prototype ${visionModel}, which is not on this machine, so the effort starts without its record: where it matters, bring the branch ${PROTOTYPES}${visionModel} here from where it was made and copy its record into notes/prototype`);
  let surface;
  let branch = effort;
  let adopted = false;
  if (runtime) {
    surface = runtime.path;
    // Resuming, the files the stopped run copied in are its own, not dirt.
    const leftovers = resuming ? [`${where.aepRel}/efforts/${effort}/`, `${where.aepRel}/index.md`] : [];
    const dirty = dirtyPaths(surface).filter((file) => !leftovers.some((own) => file === own || file.startsWith(own)));
    if (dirty.length > 0) throw new Stop(`this worktree has uncommitted changes: ${dirty.join(', ')}. Commit, move, or discard them, then open again`, { dirty });
    if (runtime.branch && runtime.branch !== baseName(resolveBase(where.repo), where.repo)) {
      const carried = onto ? [onto.effort, ...effortsAddedBy(where, resolveBase(where.repo), onto.branch)] : [];
      const foreign = effortsAddedBy(where, resolveBase(where.repo), runtime.branch).filter((name) => !carried.includes(name));
      if (foreign.length > 0) {
        throw new Stop(`this worktree's branch ${runtime.branch} already holds ${foreign.join(', ')}. One thread is one effort: open ${slug} in a new thread, or from the main checkout`, { holds: foreign });
      }
      if (onto && git(where.repo, ['merge-base', '--is-ancestor', onto.branch, runtime.branch], { allowFail: true }) === null
        && git(surface, ['merge', '--quiet', '--ff-only', onto.branch], { allowFail: true }) === null) {
        throw new Stop(`${slug} stacks on ${onto.effort}, and ${runtime.branch} cannot move forward to ${onto.branch}. Start the thread from ${onto.branch}`, { waits_on: [onto.effort] });
      }
      branch = runtime.branch;
      adopted = true;
    } else {
      if (branchExists(where.repo, effort)) throw new Stop(`a branch named ${effort} already exists and holds no effort. Inspect it, then delete it or pass another --number`);
      // --no-track: a branch started from `<remote>/main` must not take main as
      // its upstream, or a plain push could land on the base branch.
      git(surface, ['switch', '--quiet', '--no-track', '-c', effort, base]);
      adopted = true;
    }
  } else {
    surface = surfaceFor(where, effort);
    const holder = holderOf(where, effort);
    // A run stopped part-way left the branch with nothing on it past the base
    // and the draft still in scratch. In our surface, it carries on there; with
    // no worktree, it checks the branch out where the surface goes.
    const fresh = branchExists(where.repo, effort)
      && git(where.repo, ['rev-list', '--count', `${base}..${effort}`], { allowFail: true }) === '0';
    if (!(fresh && holder && same(holder.path, surface))) {
      if (branchExists(where.repo, effort) && !(fresh && !holder)) {
        throw new Stop(`a branch named ${effort} already exists and holds no effort. Inspect it, then delete it or pass another --number`);
      }
      git(where.main, ['worktree', 'prune'], { allowFail: true });
      if (fs.existsSync(surface)) {
        if (fs.readdirSync(surface).length > 0) throw new Stop(`${surface} already exists. Inspect it, then remove it`, { surface });
        fs.rmdirSync(surface);
      }
      fs.mkdirSync(path.dirname(surface), { recursive: true });
      dropRemoving(where, surface);
      if (fresh) git(where.main, ['worktree', 'add', '--quiet', surface, effort]);
      else git(where.main, ['worktree', 'add', '--quiet', '--no-track', '-b', effort, surface, base]);
    }
  }

  const into = path.join(aepIn(surface, where), 'efforts', effort);
  fs.mkdirSync(path.dirname(into), { recursive: true });
  fs.cpSync(draft, into, { recursive: true });
  const specFile = path.join(into, 'spec.md');
  let text = fs.readFileSync(specFile, 'utf8');
  // Opening is the acceptance: the spec leaves scratch and building starts. A
  // spec already further along keeps its status.
  if (typeof draftFields.status !== 'string' || ['', 'draft'].includes(draftFields.status)) text = setField(text, 'status', 'accepted');
  if (args.flags.ask === true) text = askedAbout(text);
  if (visionSlug) text = givenTo(text, visionSlug);
  else if (named === 'none') text = without(text);
  // Where nobody answered for this one, the human's usual answer is their word.
  const answered = args.flags.ask === true || Boolean(kept) || draftFields.merge === 'auto' || saidNo(text);
  const usual = answered ? null : visionSlug ? null : STANDING[usualWord(aepIn(where.main, where))];
  if (usual) text = Object.entries(usual).reduce((all, [field, value]) => setField(all, field, `${value.padEnd(16)} # the human's usual answer for this project, written by aep open`), text);
  if (needs.length > 0) text = setField(text, 'builds-on', `[${needs.map((need) => need.effort).join(', ')}]`);
  if (model) {
    text = setField(text, 'prototype', model);
    takeRecord(where, surface, effort, model);
  }
  fs.writeFileSync(specFile, text, 'utf8');
  writeIndex(aepIn(surface, where));
  git(surface, ['add', '-A', '--', where.aepRel]);
  git(surface, ['commit', '--quiet', '-m', `docs(${effort}): open the effort`]);
  fs.rmSync(draft, { recursive: true, force: true });

  const setup = warm(where, settings, surface, { runtime: adopted });
  const opened = frontmatterOf(text);
  const may = mayWords(where, opened);
  const others = named === undefined && !visionSlug ? active.map((item) => item.slug) : [];
  const about = [
    session ? `It belongs to ${session}, the vision this session works for (--vision none keeps one out)` : null,
    others.length ? `It belongs to no vision, and ${others.join(', ')} run${others.length > 1 ? '' : 's'} here: where it is part of one, aep open ${effort} --vision ${others[0]}` : null,
    model ? `It is built from the prototype ${model}: its record is in the effort's notes/prototype, and ${holderOf(where, `${PROTOTYPES}${model}`)?.path ?? `aep prototype ${model}`} has it to run beside. Take only parts that meet the standard, and say which under # Decisions` : null,
    may ? `Without asking, it may ${may}` : `It asks the human before it merges${visionSlug ? '' : `: aep grants ${effort} prints the one question`}`,
  ].filter(Boolean);
  const basis = adopted && branch !== effort
    ? `on ${branch}, the branch the runtime supplied`
    : onto ? `from ${base}, the branch of ${onto.effort}` : stackOn ? `from ${base}, the current branch (stack: true)` : `from ${base}`;
  return {
    effort, name: nameOf({ effort, title: draftFields.title }), number, branch, base: adopted && branch !== effort ? branch : base, surface, opened: 'created', adopted,
    vision: visionSlug ?? null,
    merge: grantsFor(where, opened).merge ? 'auto' : 'human',
    may,
    builds_on: needs.map(({ effort: name, state }) => ({ effort: name, state })),
    setup,
    warnings,
    tracker: trackerSteps(where, settings, { effort, branch, number, issue: Boolean(args.flags.issue), needs }),
    summary: `${adopted
      ? `opened ${effort} in the worktree the runtime supplied at ${surface}, ${basis}`
      : `opened ${effort} at ${surface} on branch ${branch}, ${basis}`}${warnings.length ? `. Warning: ${warnings.join('. ')}` : ''}${timesOf(draftFields.time)?.length ? '' : `. It has no time to aim for, and its commits wait for one: set it with aep time ${effort} <2h> --why "<what it counts on>"; ${tookWords(aepIn(surface, where), draftFields.effort ?? 'medium')}`}. ${about.join('. ')}`,
  };
}

/** Commits everything staged under the tree's `.aep/`, or nothing where nothing changed. */
function commitRecords(surface, where, message) {
  git(surface, ['add', '-A', '--', where.aepRel]);
  const staged = git(surface, ['diff', '--cached', '--name-only']);
  if (!staged) return null;
  git(surface, ['commit', '--quiet', '-m', message]);
  return git(surface, ['rev-parse', '--short', 'HEAD']);
}

/**
 * The ref an effort's branch lacks commits from, or null when it is up to date.
 *
 * The ref is what the pull request merges into: the branch of an unmerged
 * effort it builds on, else the default branch, at its remote copy where it has
 * one, fetched first. Offline, the fetch fails quietly and the last fetched
 * copy is the answer.
 */
function behindBase(where, index, fields, tip) {
  let ref = stackedOn(where, index, fields);
  if (!ref) {
    ref = fetchedBase(where);
    if (!ref) return null;
  }
  if (git(where.repo, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`], { allowFail: true }) === null) return null;
  return git(where.repo, ['merge-base', '--is-ancestor', ref, tip], { allowFail: true }) === null ? ref : null;
}

/** The branch of the open effort this one builds on, or null. */
function stackedOn(where, index, fields) {
  try {
    return dependencies(where, index, fields['builds-on'] ?? []).find((need) => need.state === 'open')?.branch ?? null;
  } catch {
    return null;
  }
}

/**
 * The default branch's remote copy, named and not fetched, or null: the
 * branch's upstream, else the same branch on the primary remote, so a clone
 * whose default branch tracks nothing, whatever its remote is called, still
 * sees what merged.
 */
function remoteCopyOf(where) {
  const base = resolveBase(where.repo);
  if (!base) return null;
  if (baseName(base, where.repo) !== base) return base;
  const upstream = git(where.repo, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', `${base}@{upstream}`], { allowFail: true });
  if (upstream) return upstream;
  const name = primaryRemote(where.repo);
  return name ? `${name}/${base}` : null;
}

function remoteRefExists(where, remote) {
  return refsOf(where).some(([whole]) => whole === `refs/remotes/${remote}`) || git(where.repo, ['rev-parse', '--verify', '--quiet', `refs/remotes/${remote}`], { allowFail: true }) !== null;
}

/** The base as the last fetch saw it: its remote copy where git has one, else the local base. Reads only `where.repo`. */
export function knownBase(where) {
  const remote = remoteCopyOf(where);
  return remote && remoteRefExists(where, remote) ? remote : resolveBase(where.repo);
}

const fetched = new Map();

/**
 * The default branch at its remote copy where it has one, fetched first, else
 * the local branch; null where no base resolves. Fetched once per run unless
 * `again`, which a step that changed the remote asks for. Offline, the fetch
 * fails quietly and the last fetched copy is the answer.
 */
function fetchedBase(where, { again = false } = {}) {
  if (!again && fetched.has(where.repo)) return fetched.get(where.repo);
  const base = resolveBase(where.repo);
  if (!base) return null;
  let remote = remoteCopyOf(where);
  if (remote) {
    const slash = remote.indexOf('/');
    git(where.repo, ['fetch', '--quiet', remote.slice(0, slash), remote.slice(slash + 1)], { allowFail: true, quiet: true, timeout: 60000 });
    if (!remoteRefExists(where, remote)) remote = null;
  }
  fetched.set(where.repo, remote || base);
  return remote || base;
}

/**
 * Tidies an effort that has merged: removes every worktree left on its local
 * branches, with its builder worktrees and the drive letters into them, and
 * deletes the branches, then fast-forwards the local default branch. A branch
 * is touched only once git shows its work on the base's remote copy, so
 * nothing unmerged is lost. Null where no local branch of the effort has
 * merged. `upstream` is the base to judge by (the sweep passes the copy last
 * fetched); `fastForward: false` leaves the default branch alone.
 */
function tidyMerged(where, wanted, { upstream = fetchedBase(where), fastForward = true } = {}) {
  if (!upstream) return null;
  // Nothing of an effort the base never had has merged, whatever its branch is called.
  const ever = effortsEverOn(where, upstream);
  if (ever && ![...ever].some((name) => name === wanted || name.startsWith(`${wanted}-`) || name.replace(/^\d+-/, '') === wanted)) return null;
  const base = resolveBase(where.repo);
  const local = baseName(base, where.repo);
  const branches = localBranches(where).filter((name) => name !== local && name !== base);
  const effortNames = [...new Set(branches.flatMap((name) => [
    ...(specOn(where, name, name) ? [name] : []),
    ...effortsAddedBy(where, upstream, name),
  ]))];
  let effort;
  try {
    effort = pickEffort(effortNames, wanted);
  } catch {
    return null;
  }
  if (!effort) return null;
  const leftovers = branches.filter((name) => (name === effort || effortsAddedBy(where, upstream, name).includes(effort))
    && mergedInto(where, upstream, name, effort));
  if (leftovers.length === 0) return null;

  const trees = worktreeList(where.repo);
  const footprint = settled(where, effort, trees.filter((tree) => leftovers.includes(tree.branch) && !same(tree.path, where.main)).map((tree) => tree.path));
  // Read while the branch is there to say what it committed.
  const brought = broughtBy(aepIn(where.main, where), { branches: leftovers, base: upstream });
  const removed = [];
  const deleted = [];
  const kept = [];
  const pending = [];
  const letters = [];
  for (const branch of leftovers) {
    // Time has passed since it was judged, and what goes here cannot be asked for again: git says it once more.
    askAgain();
    const tipNow = () => runGit(where.repo, ['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`], { allowFail: true });
    const judged = tipNow();
    const since = () => (tipNow() === judged ? false : kept.push({ branch, reason: 'somebody committed to it while this ran: run this again' }));
    if (!mergedInto(where, upstream, branch, effort)) {
      kept.push({ branch, reason: 'it has commits the base does not carry' });
      continue;
    }
    // Judged merged by its spec stamp alone, a branch with commits made after
    // the squash would lose them to the delete.
    if (mergedHow(where, upstream, branch, effort) === 'squash' && !carriedBy(where, upstream, branch, effort)) {
      kept.push({ branch, reason: `it has changes the base does not carry: merge them in another effort, or delete ${branch} by hand` });
      continue;
    }
    const holder = trees.find((tree) => tree.branch === branch);
    if (holder) {
      const dirty = fs.existsSync(holder.path) ? surfaceDirt(where, effort, holder.path) : [];
      if (dirty.length > 0) {
        kept.push({ branch, surface: holder.path, reason: `uncommitted changes: ${dirty.join(', ')}` });
        continue;
      }
      if (same(holder.path, where.main)) {
        if (!local || git(where.main, ['switch', '--quiet', local], { allowFail: true }) === null) {
          kept.push({ branch, surface: holder.path, reason: `the main checkout has it checked out and could not switch to ${local ?? 'the default branch'}` });
          continue;
        }
      } else {
        // The shell that ran this stands in that worktree. Removing it breaks the
        // shell (EPERM on Windows), so it waits for a run from elsewhere.
        if (standing(holder.path)) {
          kept.push({ branch, surface: holder.path, reason: `this command runs inside it: run aep close ${wanted} from the main checkout, or aep status anywhere else, to remove it` });
          continue;
        }
        // Builders first: one nested in the surface goes with it, so one
        // holding work keeps the surface too.
        const builders = retireBuilders(where, effort, holder.path, upstream);
        removed.push(...builders.removed);
        pending.push(...builders.pending);
        letters.push(...builders.letters);
        kept.push(...builders.kept.map((item) => ({ branch, ...item })));
        if (builders.kept.some((item) => inside(item.surface, holder.path))) continue;
        const late = fs.existsSync(holder.path) ? surfaceDirt(where, effort, holder.path) : [];
        if (late.length) {
          kept.push({ branch, surface: holder.path, reason: `uncommitted changes: ${late.join(', ')}` });
          continue;
        }
        if (since()) continue;
        const result = retireTree(where, holder);
        letters.push(...result.letters);
        if (result.removed) removed.push(holder.path);
        else pending.push({ surface: holder.path, reason: unfinished(holder.path, result) });
      }
    }
    if (since()) continue;
    if (git(where.repo, ['branch', '-D', branch], { allowFail: true }) === null) kept.push({ branch, reason: 'git refused to delete it' });
    else deleted.push(branch);
  }
  // Builder worktrees beside a surface that is already gone, and the letters into it.
  const beside = retireBuilders(where, effort, null, upstream);
  removed.push(...beside.removed);
  pending.push(...beside.pending);
  kept.push(...beside.kept);
  letters.push(...beside.letters, ...releaseLettersInto([surfaceFor(where, effort), ...beside.kept.map((item) => item.surface)]).released.map((item) => item.letter));
  git(where.repo, ['worktree', 'prune'], { allowFail: true });
  // Bring the local default branch to what merged, where that is a fast-forward.
  if (fastForward && local && upstream !== local) {
    const onBase = trees.find((tree) => tree.branch === local);
    if (onBase && dirtyPaths(onBase.path).length === 0) git(onBase.path, ['merge', '--quiet', '--ff-only', upstream], { allowFail: true });
    else if (!onBase) git(where.repo, ['fetch', '--quiet', '.', `${upstream}:${local}`], { allowFail: true });
  }
  const originals = clearCarried(aepIn(where.main, where), kept.length || pending.length ? [] : brought);
  const parts = [
    deleted.length ? `deleted ${deleted.join(', ')}` : null,
    removed.length ? `removed ${removed.length} worktree${removed.length > 1 ? 's' : ''}` : null,
    letters.length ? `released drive letter${letters.length > 1 ? 's' : ''} ${[...new Set(letters)].join(', ')}` : null,
    ...pending.map((item) => item.reason),
    ...kept.map((item) => `kept ${item.branch ?? item.surface}: ${item.reason}`),
    clearedLine(originals),
    footprint.line || null,
  ].filter(Boolean);
  return {
    effort, closed: 'merged', already: true, deleted, removed, kept, pending, footprint, letters: [...new Set(letters)], tracker: [],
    summary: `${effort} has merged into ${upstream}; ${parts.join('; ')}`,
  };
}

/**
 * `keep` leaves the worktree in place, as `land` does until the merge. A close
 * run from inside the surface keeps it too: the shell that ran it stands there.
 */
function close(root, args, { keep = false } = {}) {
  const where = locate(root);
  const settings = readSettings(root);
  const [wanted] = args.positional;
  if (!wanted) throw new Stop('usage: aep close <effort> [--stop <reason>] [--friction <line>]...');
  const stopReason = typeof args.flags.stop === 'string' ? args.flags.stop.trim() : null;
  if (args.flags.stop !== undefined && !stopReason) throw new Stop('--stop needs a reason');
  const friction = [].concat(args.flags.friction ?? []).map(String).map((line) => line.trim()).filter(Boolean);

  // A merged effort is finished: what is left of it locally goes.
  if (!stopReason) {
    const tidied = tidyMerged(where, wanted);
    if (tidied) return tidied;
  }

  const index = effortIndex(where);
  const effort = pickEffort([...index.keys()], wanted);
  if (!effort) {
    // A merged effort with nothing left locally: there is nothing to close.
    const base = resolveBase(where.repo);
    const done = pickEffort(mergedEfforts(where, base), wanted);
    if (done) {
      const { line, ...footprint } = settled(where, done);
      const main = aepIn(where.main, where);
      const originals = clearedLine(clearCarried(main, broughtBy(main, { branches: [done], base: fetchedBase(where) ?? base })));
      return { effort: done, closed: 'merged', already: true, footprint, tracker: [], summary: `${done} has merged into ${base}; ${[originals, line].filter(Boolean).join('; ') || 'there is nothing to close'}` };
    }
    throw new Stop(`no branch holds an effort named ${wanted}`);
  }
  const branch = branchFrom(index, effort);
  const holder = holderOf(where, branch);
  const ours = surfaceFor(where, effort);

  // Run twice, the second close finds no worktree: the first one removed it,
  // or left a directory it could not delete. It finishes that and stops there.
  if (!holder) {
    const text = showAt(where.repo, branch, `${where.aepRel}/efforts/${effort}/spec.md`);
    const closed = frontmatterOf(text).status === 'implemented' ? 'clean'
      : needsYou(bodyOf(text)).some((line) => line.startsWith('stopped:')) ? 'stopped' : null;
    if (!closed) throw new Stop(`no worktree holds ${branch}, the branch of ${effort}. Run aep open ${effort} first`);
    const builders = retireBuilders(where, effort, null, branch);
    let removed = { removed: true, letters: [] };
    // Still a worktree, off its branch (mid-rebase, or switched): its work is judged before it goes.
    const there = worktreeList(where.repo).find((tree) => same(tree.path, ours) && !tree.prunable);
    const work = there ? workIn(where, there, branch) : null;
    if (work) {
      const letters = releaseLettersInto([ours, ...builders.kept.map((item) => item.surface)]).released.map((item) => item.letter);
      return {
        effort, branch, closed, already: true, removed: false, kept: [{ surface: ours, reason: work }, ...builders.kept], tracker: [],
        letters: [...builders.letters, ...letters],
        ...(builders.removed.length ? { builders_removed: builders.removed } : {}),
        ...(builders.pending.length ? { pending: builders.pending } : {}),
        summary: `${effort} was already closed; its worktree ${ours} is off ${branch} and kept: ${work}`,
      };
    }
    if (fs.existsSync(ours) && !standing(ours)) removed = retireTree(where, { ...(there ?? {}), path: ours });
    else releaseLettersInto([ours]);
    return {
      effort, branch, closed, already: true, removed: removed.removed,
      ...(removed.removed ? {} : { leftover: ours }), ...(builders.kept.length ? { kept: builders.kept } : {}), tracker: [],
      summary: removed.removed ? `${effort} was already closed; its branch ${branch} is kept` : `${effort} was closed; ${unfinished(ours, removed)}`,
    };
  }
  if (same(holder.path, where.main)) throw heldByMain(where, effort, branch);
  const surface = holder.path;
  const adopted = !inside(surface, worktreesDir(where));

  const effortDir = path.join(aepIn(surface, where), 'efforts', effort);
  const spec = readSpec(effortDir);
  const checks = checksOf(spec.body);
  if (!stopReason) {
    if (checks.legacy) {
      throw new Stop(`${effort} is a 4.x effort (# Acceptance Criteria, no # Checks). 5.0 never closes one: finish it under the release it started with, rewrite its spec with # Checks, or close with --stop`, { legacy: true });
    }
    if (!checks.found || checks.total === 0) throw new Stop(`${effort}'s spec has no # Checks to verify. Add them, verify each, and tick it with its evidence`);
    const later = checks.theirs.length > 0 && Boolean(grantsFor(where, spec.fields).product);
    if (later && checks.shown === 0 && checks.mine.length === 0) throw new Stop(`every check of ${effort} is marked human:, so nothing shows that it works: add one you can run yourself, and tick it with its evidence`, { unticked: checks.open });
    if (later ? checks.mine.length > 0 : checks.open.length > 0) {
      throw new Stop(`${checks.open.length} of ${checks.total} checks are not ticked: ${checks.open.join('; ')}. Verify each and tick it as "- [x] <check>: <evidence>", or close with --stop <reason>${checks.theirs.length && !later ? '. One that starts human: may wait until after the merge only where the human let it go on by itself: aep grants asks' : ''}`, { unticked: checks.open });
    }
  }
  const records = `${where.aepRel}/efforts/${effort}/`;
  const dirty = surfaceDirt(where, effort, surface).filter((file) => !file.startsWith(records)
    && file !== `${where.aepRel}/friction.md` && file !== `${where.aepRel}/index.md`);
  if (dirty.length > 0) {
    throw new Stop(`uncommitted changes outside the effort's records: ${dirty.join(', ')}. Commit or discard them, then close again`, { dirty });
  }
  // A builder's work not yet on the branch is part of the effort, unfinished.
  const held = buildersOf(where, effort, surface).map((tree) => ({ tree, work: workIn(where, tree, branch) })).filter((item) => item.work);
  if (held.length > 0 && !stopReason) {
    throw new Stop(`builder worktree${held.length > 1 ? 's' : ''} ${held.map((item) => `${item.tree.path} (${item.work})`).join('; ')} hold${held.length > 1 ? '' : 's'} work not on ${branch}. Bring it in, or release it with aep builder ${effort} --release <name> --discard, then close`, { builders: held.map((item) => item.tree.path) });
  }
  // Done means someone went through what the work left on this machine.
  const left = stopReason ? [] : footprintOf(scratchOf(where), effort, [...new Set([surface, ours])], fenceOf(where)).left;
  if (left.length) throw new Stop(unanswered(effort, left), { left });
  // Ready for review means mergeable as it stands: the branch already carries
  // the newest commit of what its pull request merges into, and passes the
  // repository's own gate there.
  let gatePassed = null;
  if (!stopReason) {
    const behind = behindBase(where, index, spec.fields, git(surface, ['rev-parse', 'HEAD']));
    if (behind) {
      throw new Stop(`${branch} is behind ${behind}. Merge it in (git merge ${behind}), resolve any conflict per skills/effort/landing, run the checks again, commit, then close`, { behind });
    }
    prototypeHolds(where, effort, spec.fields, fs.readFileSync(spec.file, 'utf8'), git(surface, ['rev-parse', 'HEAD']), stackedOn(where, index, spec.fields) ?? knownBase(where));
    longHolds(where, effort, index);
    // This commits the index below, so the gate judges it as it will be.
    const putBack = indexForGate(where, effort, surface);
    const gated = gateRun(where, { effort, surface, exact: true });
    if (gated.state === 'failed') {
      putBack();
      throw gateStop(effort, gated);
    }
    if (gated.state === 'passed') gatePassed = gated;
  }

  if (stopReason) appendToSection(spec.file, 'Needs you', `- stopped: ${stopReason}`);
  else if (spec.status !== 'implemented') {
    const worked = workedOn(aepIn(where.main, where), effort);
    const text = setField(fs.readFileSync(spec.file, 'utf8'), 'status', 'implemented');
    fs.writeFileSync(spec.file, worked ? setField(text, 'took', spanWords(worked)) : text, 'utf8');
  }
  // The older way to say what slowed it: kept with the rest, the first two, and never a reason to refuse.
  let unkept = [];
  try {
    unkept = withLock(where, () => friction.filter((line) => slowedBy(aepIn(where.main, where), effort, { what: line.replace(/\s+/g, ' ') }).stop));
  } catch {
    unkept = friction;
  }
  writeIndex(aepIn(surface, where));
  const commit = commitRecords(surface, where, stopReason ? `docs(${effort}): stopped` : `docs(${effort}): close`);

  // What was committed since the pass is this command's own stamp and index,
  // so the pass stands for the closed branch too.
  if (gatePassed) rememberGate(where, effort, gateKeys(where, effort, gatePassed.command, { tree: where.repo, ref: branch }), gatePassed);

  const outcome = { effort, thread: nameOf({ effort, title: spec.fields.title }), branch, closed: stopReason ? 'stopped' : 'clean', commit, checks: { ticked: checks.ticked, total: checks.total }, ...(!stopReason && checks.theirs.length ? { for_human: checks.theirs } : {}) };
  if (stopReason) outcome.reason = stopReason;
  if (unkept.length) outcome.friction_left_out = unkept;
  if (gatePassed) outcome.gate = { command: gatePassed.command, remembered: gatePassed.remembered };
  // Building is done: builder worktrees holding no work go, and so do the
  // drive letters into the surface, whether or not the surface stays.
  const builders = retireBuilders(where, effort, surface, branch);
  if (builders.removed.length) outcome.builders_removed = builders.removed;
  if (builders.kept.length) outcome.builders_kept = builders.kept;
  if (builders.pending.length) outcome.pending = builders.pending;
  outcome.letters = [...builders.letters, ...releaseLettersInto([surface, ...builders.kept.map((item) => item.surface)]).released.map((item) => item.letter)];
  // A shell standing in the surface holds it open on Windows, and removing the
  // directory under it leaves that shell nowhere, so a close from inside keeps it.
  const inHere = standing(surface);
  const nestedKept = builders.kept.some((item) => inside(item.surface, surface));
  if (adopted || keep || inHere || nestedKept) {
    outcome.removed = false;
    outcome.surface = surface;
  } else {
    const result = retireTree(where, holder);
    outcome.letters.push(...result.letters);
    outcome.removed = result.removed;
    if (!result.removed) {
      outcome.leftover = surface;
      outcome.pending = [...(outcome.pending ?? []), { surface, reason: unfinished(surface, result) }];
    }
  }
  outcome.tracker = settings.tracker === 'none' ? [] : stopReason
    ? [`write the pull request's AEP fold again with aep fold ${effort} --body <file>; leave it a draft`]
    : [`rewrite the pull request body from ${where.aepRel}/templates/pull-request.template.md, ended by aep fold ${effort} --body <file>`, 'mark the pull request ready for review'];
  const verb = stopReason ? 'stopped' : 'closed';
  if (adopted) outcome.summary = `${verb} ${effort} on ${branch}; the runtime's worktree at ${surface} is left as the runtime made it`;
  else if (keep) outcome.summary = `${verb} ${effort} on ${branch}; its worktree is kept until it merges`;
  else if (inHere) outcome.summary = `${verb} ${effort} on ${branch}; the worktree at ${surface} is kept because this command runs inside it: aep close ${effort} from the main checkout removes it, now or as the tidy after the merge`;
  else if (nestedKept) outcome.summary = `${verb} ${effort} on ${branch}; the worktree at ${surface} is kept because a builder worktree inside it holds work`;
  else if (outcome.removed) outcome.summary = `${verb} ${effort}; worktree removed, branch ${branch} kept`;
  else outcome.summary = `${verb} ${effort}, branch ${branch} kept; ${outcome.pending.at(-1).reason}`;
  const extra = [
    outcome.letters.length ? `released drive letter${outcome.letters.length > 1 ? 's' : ''} ${outcome.letters.join(', ')}` : null,
    builders.removed.length ? `removed ${builders.removed.length} builder worktree${builders.removed.length > 1 ? 's' : ''}` : null,
    ...builders.kept.map((item) => `kept builder worktree ${item.surface}: ${item.reason}`),
  ].filter(Boolean);
  if (outcome.for_human) extra.push(`not checked, and left for the human to try: ${outcome.for_human.map((check) => check.replace(/^human:\s*/i, '')).join('; ')}`);
  if (extra.length) outcome.summary += `; ${extra.join('; ')}`;
  return outcome;
}

// --- gate --------------------------------------------------------------------------------

/** Seconds the gate may take. A suite that needs longer belongs in CI, with the part that catches most mistakes here. */
const GATE_LIMIT = 540;

/**
 * The repository's `gate:`, the command a finished change has to pass. Read
 * from the base, not the branch, so the change being judged cannot choose it;
 * `proposed` is the branch's own where it differs, which takes effect once merged.
 */
const gateOf = (where, surface = null) => judgeOf(where, 'gate', surface);

function judgeOf(where, key, surface) {
  const saidIn = (read) => {
    const said = committedSettings(read).fields[key];
    return typeof said === 'string' ? said.trim() : '';
  };
  const base = knownBase(where);
  const command = base ? saidIn(settingsAt(where, base)) : '';
  const own = surface ? saidIn(readerOf(aepIn(surface, where))) : command;
  return { command, base, ...(own !== command ? { proposed: own } : {}) };
}

/** Where an effort's last pass is kept: the main checkout, so it outlives the worktree. */
function gateRecord(where, effort) {
  return path.join(aepIn(where.main, where), 'scratch', effort, 'gate.json');
}

/**
 * What the gate judges, as a hash, in two forms. `whole` is every file, and is
 * what `close` and `land` go by: a gate may read anything. `work` leaves out
 * this effort's own records, so `aep gate` and the Stop hook do not run it
 * again for each check ticked and each decision written.
 */
function gateKeys(where, effort, command, at) {
  const key = (except) => treeKey(at.tree, command, { ref: at.ref, except });
  // Each is asked for only where it is read: a hash costs git several starts.
  const keys = {};
  const once = (form, except) => Object.defineProperty(keys, form, { enumerable: true, configurable: true, get() {
    const value = key(except);
    Object.defineProperty(keys, form, { enumerable: true, value });
    return value;
  } });
  once('whole', []);
  once('work', [`${where.aepRel}/efforts/${effort}`, `${where.aepRel}/index.md`, `${where.aepRel}/friction.md`]);
  return keys;
}

/** True where the gate has already passed on these files: all of them where `exact`, else all but the effort's records. */
function gateRemembered(where, effort, keys, exact) {
  const form = exact ? 'whole' : 'work';
  const pass = readPass(gateRecord(where, effort));
  return Boolean(pass?.[form]) && pass[form] === keys[form];
}

function rememberGate(where, effort, keys, about) {
  if (keys.whole && keys.work) writePass(gateRecord(where, effort), { ...keys, command: about.command, at: new Date().toISOString(), ...(about.kept > GATE_LIMIT ? { limit: about.kept } : {}) });
}

/**
 * Runs the gate in an effort's worktree, or answers from the record where it
 * has passed on the same files. A gate only the branch sets runs where the
 * caller asks for it with `proposals`; it never refuses a close.
 */
function gateRun(where, { effort, surface, limit: asked, proposals = false, exact = false }) {
  const { command, proposed } = gateOf(where, surface);
  const about = { command: command || (proposals ? proposed : '') || '', ...(proposed !== undefined ? { proposed } : {}) };
  if (!about.command) return { state: 'none', ...about };
  // A gate that passed under a longer limit keeps it: close and land may have to run it again.
  const last = readPass(gateRecord(where, effort));
  const kept = last?.command === about.command && last.limit ? last.limit : GATE_LIMIT;
  const limit = asked ?? kept;
  about.limit = limit;
  about.kept = Math.max(kept, limit);
  const inForce = Boolean(command);
  const keys = gateKeys(where, effort, about.command, { tree: surface });
  if (gateRemembered(where, effort, keys, exact)) return { state: 'passed', remembered: true, in_force: inForce, ...about };
  // Both are read now: the command may change what they are read from.
  const judged = { whole: keys.whole, work: keys.work };
  const log = path.join(aepIn(surface, where), 'scratch', effort, 'gate.log');
  const before = new Set(dirtyPaths(surface));
  const result = runGate(about.command, surface, { limit, log });
  askAgain();
  const ran = { in_force: inForce, remembered: false, seconds: result.seconds, log: result.log, ...about };
  if (!result.ok) return { state: 'failed', ...ran, timed_out: result.timedOut, limit, status: result.status, tail: result.tail };
  const wrote = dirtyPaths(surface).filter((file) => !before.has(file));
  if (wrote.length) return { state: 'failed', ...ran, wrote, tail: result.tail };
  const after = gateKeys(where, effort, about.command, { tree: surface });
  if (after[exact ? 'whole' : 'work'] !== judged[exact ? 'whole' : 'work']) return { state: 'failed', ...ran, moved: true, tail: result.tail };
  if (after.whole === judged.whole) rememberGate(where, effort, judged, about);
  return { state: 'passed', ...ran };
}

/**
 * Writes the index as the close will commit it, since a gate may check that it
 * is current, and returns what puts the old one back. An effort whose close is
 * committed is judged by what is committed, so there it does nothing.
 */
function indexForGate(where, effort, surface) {
  const file = path.join(aepIn(surface, where), 'index.md');
  const spec = git(surface, ['show', `HEAD:${where.aepRel}/efforts/${effort}/spec.md`], { allowFail: true });
  if (frontmatterOf(spec).status === 'implemented' || !fs.existsSync(file)) return () => {};
  const before = fs.readFileSync(file);
  writeIndex(aepIn(surface, where));
  return () => fs.writeFileSync(file, before);
}

/** Why a failed gate stops, in one line; the output's tail travels beside it. */
function gateReason(gated) {
  if (gated.wrote) return `the gate \`${gated.command}\` passed but left files git sees: ${gated.wrote.join(', ')}. Commit them, or have git ignore them`;
  if (gated.moved) return `the gate \`${gated.command}\` passed, but files changed while it ran, so it did not judge what is here now. Run it again`;
  if (gated.timed_out) return `the gate \`${gated.command}\` was stopped at ${gated.limit} s. Find what hangs; a suite that needs longer belongs in CI, with a faster command as the gate, or passes first under aep gate <effort> --limit <seconds>, which close and land then go by`;
  return `the gate \`${gated.command}\` failed (exit ${gated.status}). Fix what it names; the whole output is in ${gated.log}`;
}

function gateStop(effort, gated) {
  const differs = gated.proposed === undefined ? '' : `. This branch sets gate: ${gated.proposed ? `\`${gated.proposed}\`` : 'empty'}, which counts once it has merged; where the base's gate cannot pass here, that is the human's call`;
  return new Stop(`${effort}: ${gateReason(gated)}${differs}`, { gate: gated });
}

/**
 * The open effort a command is about: the one named, else the one whose
 * worktree it runs in. Where `soft`, no such effort is `{ idle }`, with why.
 */
function effortHere(where, wanted, { soft = false, usage }) {
  const index = effortIndex(where);
  let effort = null;
  if (wanted) {
    effort = pickEffort([...index.keys()], wanted);
    if (!effort) throw new Stop(`no branch holds an effort named ${wanted}`);
  } else {
    const here = git(where.repo, ['symbolic-ref', '--quiet', '--short', 'HEAD'], { allowFail: true });
    const held = here ? [...index.keys()].filter((name) => index.get(name).some((holder) => holder.branch === here) && branchFrom(index, name) === here) : [];
    if (held.length !== 1) {
      if (soft) return { idle: 'no open effort is worked on here' };
      throw new Stop(`usage: ${usage}. With no name it runs in the effort's own worktree`);
    }
    [effort] = held;
  }
  const branch = branchFrom(index, effort);
  const holder = holderOf(where, branch);
  if (!holder) throw new Stop(`no worktree holds ${branch}, the branch of ${effort}. Run aep open ${effort} first`);
  if (same(holder.path, where.main)) {
    if (soft) return { idle: 'the main checkout is never an effort\'s surface' };
    throw heldByMain(where, effort, branch);
  }
  return { effort, surface: holder.path };
}

/** Why an effort is not finished, or null: every check ticked, in one of the states given. */
function unfinishedWork(where, { effort, surface }, states) {
  const spec = readSpec(path.join(aepIn(surface, where), 'efforts', effort));
  const checks = checksOf(spec.body);
  // As close counts them: one only the human can run holds nothing up under their yes for it.
  const open = checks.shown > 0 && grantsFor(where, spec.fields).product ? checks.mine : checks.open;
  return states.includes(spec.status) && checks.found && checks.total > 0 && open.length === 0 ? null
    : `${effort} is not finished: ${checks.ticked}/${checks.total} checks ticked, ${spec.status ?? 'no status'}`;
}

/**
 * `aep gate [<effort>] [--when-ticked] [--limit <seconds>]`: the repository's
 * own check, as `close` and `land` run it. With no name, the effort whose
 * worktree this runs in. `--when-ticked` is for a hook: it runs nothing until
 * every check is ticked, nothing that is not yet in force, and answers `idle`
 * with why.
 */
function gate(root, args) {
  const where = locate(root);
  const [wanted] = args.positional;
  const limit = args.flags.limit === undefined ? undefined : Number(args.flags.limit);
  if (limit !== undefined && !(Number.isFinite(limit) && limit > 0)) throw new Stop('--limit needs a number of seconds');
  const whenTicked = Boolean(args.flags['when-ticked']);
  const idle = (reason) => ({ state: 'idle', reason, summary: `the gate did not run: ${reason}` });
  if (whenTicked && !gateOf(where).command) return idle('this repository sets no gate');
  const at = effortHere(where, wanted, { soft: whenTicked, usage: 'aep gate <effort> [--limit <seconds>]' });
  const early = whenTicked ? at.idle ?? unfinishedWork(where, at, ['accepted']) : null;
  if (early) return idle(early);
  const { effort, surface } = at;
  const putBack = indexForGate(where, effort, surface);
  let gated;
  try {
    // A longer limit is asked for so that close and land can go by this pass, and they go by every file.
    gated = gateRun(where, { effort, surface, limit, proposals: true, exact: !whenTicked && limit > GATE_LIMIT });
  } finally {
    putBack();
  }
  if (gated.state === 'none') return { effort, ...gated, summary: `${effort}: this repository sets no gate: in ${where.aepRel}/settings.md, so nothing ran` };
  const note = gated.in_force ? '' : '; the base sets none yet, so this one counts once it has merged';
  if (gated.state === 'failed') {
    const reason = `${effort}: ${gateReason(gated)}${note}`;
    return { effort, ...gated, stop: reason, summary: `stopped: ${reason}` };
  }
  return { effort, ...gated, summary: `${effort}: the gate \`${gated.command}\` ${gated.remembered ? 'already passed on this tree' : `passed in ${gated.seconds} s`}${note}` };
}

const UNPAID = 'GitHub starts no checks here: the account is out of credit';

/** A close's outcome with the question what slowed the effort. Whatever fails here, the close stands. */
function withSlowed(root, outcome) {
  try {
    const where = locate(root);
    const ask = slowedAsk(aepIn(where.main, where), outcome.effort);
    return ask ? { ...outcome, next: [outcome.next, ask].filter(Boolean).join('; ') } : outcome;
  } catch {
    return outcome;
  }
}

/**
 * A landing's outcome with what is noted for later and due now, and the one
 * question worth the human's attention, where there is one. It is an extra: whatever fails here, the landing stands.
 */
function withLater(run) {
  return (root, args) => {
    const outcome = run(root, args);
    const closed = ['clean', 'stopped'].includes(outcome?.closed) && !outcome.already;
    if (closed && !outcome.state) return withSlowed(root, outcome);
    if (!['ready', 'merged'].includes(outcome?.state)) return outcome;
    try {
      const where = locate(root);
      const aep = aepIn(where.main, where);
      const lock = (act) => withLock(where, act, { patience: 1000 });
      if (outcome.state === 'merged' && readSettings(root).tracker === 'github') noticeUsers(aep, (asked) => { const said = forge(where.main, asked, { timeout: 10000 }); return said.ok ? said.stdout : null; }, { lock });
      const unpaid = outcome.checks?.never_started?.length > 0;
      // Only the human can pay that bill, and each landing would tell them of it again.
      if (unpaid) lock(() => slowedBy(aep, outcome.effort, { what: UNPAID, cost: `without ${outcome.checks.never_started.join(', ')}`, fix: 'human', free: true }));
      const lines = [slowedAsk(aep, outcome.effort), unpaid ? 'leave the checks GitHub never started out of your report: they are noted, and raised by themselves when that is due' : null, ...laterLines(aep, outcome.effort, { lock })].filter(Boolean);
      return lines.length ? { ...outcome, next: [outcome.next, ...lines].filter(Boolean).join('; ') } : outcome;
    } catch {
      return outcome;
    }
  };
}

// --- land --------------------------------------------------------------------------------

// --- long tests --------------------------------------------------------------------------

/** Seconds the long tests may take: a run of a night, and one that hangs still ends. */
const LONG_LIMIT = 24 * 3600;
/** Apart from landings, the base's long tests are due this long after the last run, so a nightly timer never misses by minutes. */
const LONG_REST_MS = 20 * 3600000;

/** The project's `long:` and when it runs, read from the base as the gate is; `landing` where nothing says. */
function longOf(where, surface = null) {
  const asked = judgeOf(where, 'long', surface);
  const when = asked.base ? committedSettings(settingsAt(where, asked.base)).fields['long-when'] : null;
  return { ...asked, when: when === 'nightly' ? 'nightly' : 'landing' };
}

const longRecord = (where, effort = null) => path.join(aepIn(where.main, where), 'scratch', ...(effort ? [effort] : []), 'long.json');

/** The record of the long tests in `file`, with what a run said whose command was gone when it ended. */
const readLong = (file) => withEnd(file, readStored(file));

function readStored(file) {
  try {
    const record = JSON.parse(fs.readFileSync(file, 'utf8'));
    return record && typeof record === 'object' && !Array.isArray(record) ? record : {};
  } catch {
    return {};
  }
}

/** The end of the run `record` has as going on, where it ended and its own command is not there to say so; null else. */
function endedAlone(file, { running }) {
  const end = running && !running.over ? readEnd(beatOf(file)) : null;
  if (!end || end.run !== running.at) return null;
  return Number.isInteger(running.pid) && alive(running.pid) && Date.now() - Date.parse(end.at) < 60000 ? null : end;
}

/**
 * A runtime may stop the command that started the tests while they go on. What
 * they came to counts all the same: a failure is one, and a pass is one where
 * the worktree was at their end what it was at their start.
 */
function withEnd(file, record) {
  const end = endedAlone(file, record);
  if (!end) return record;
  const { running, ...known } = record;
  const log = path.join(path.dirname(file), 'long.log');
  const about = { command: running.command, at: end.at, seconds: end.seconds, log };
  if (running.sha) {
    const last = { ...about, sha: running.sha, ok: end.status === 0 };
    return { ...known, last, ...(last.ok ? { good: { sha: last.sha, at: last.at, command: last.command } } : {}), running: { ...running, pid: null, over: true } };
  }
  if (end.status !== 0) return { ...about, key: running.key, state: 'failed' };
  return end.head === running.head && !wroteSince(running.changed, end.changed, running.own).length ? { ...about, key: running.key, state: 'passed' } : { ...known, seconds: end.seconds };
}

/** The files git sees changed after a run and not before it, apart from the effort's own records. */
const wroteSince = (before = [], after = [], own = '') => after.filter((line) => !before.includes(line)).map((line) => line.replace(/^.. /, '')).filter((rel) => !own || !rel.startsWith(own));

function writeLong(file, record) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.${process.pid}`, `${JSON.stringify(record)}\n`, 'utf8');
  fs.renameSync(`${file}.${process.pid}`, file);
}

const beatOf = (file) => file.replace(/\.json$/, '.beat');
/** A run that has its tests not started yet, a build of the worktree at most, is known by its process for this long. */
const LONG_START_MS = 30 * 60000;

/**
 * The run `file` records as going on, or null. The tests outlive the command
 * that started them where a runtime stops it, and a process number is given
 * out again, so what counts is that the run still writes its beat.
 */
function runningIn(file, record = readLong(file)) {
  const { running } = record;
  if (!running || running.over) return null;
  const watcher = beating(beatOf(file));
  if ((watcher && alive(watcher)) || readEnd(beatOf(file))?.run === running.at) return running;
  return Number.isInteger(running.pid) && Date.now() - Date.parse(running.at) < LONG_START_MS && !watcher && !fs.existsSync(beatOf(file)) && alive(running.pid) ? running : null;
}

/**
 * What the long tests would judge of an effort: every file it changes, apart
 * from its records, as it is on its branch. The base moving on in other files
 * leaves it as it is, so a pass of hours is not lost to somebody else's merge;
 * an edit, or a merge that changes one of its files too, makes it new. Null
 * where it changes nothing they could read.
 */
function longKey(where, effort, command, index) {
  const branch = branchFrom(index, effort);
  const { fields } = specAt(where, effort, branch);
  const into = stackedOn(where, index, fields) ?? knownBase(where);
  const records = [`${where.aepRel}/efforts`, `${where.aepRel}/index.md`, `${where.aepRel}/friction.md`];
  const files = into && git(where.repo, ['diff', '--raw', '--no-abbrev', '--no-renames', `${into}...${branch}`, '--', '.', ...records.map((rel) => `:(exclude)${rel}`)], { allowFail: true });
  if (files === '') return null;
  // No base to compare with: the whole tree answers.
  if (files === null) return treeKey(where.repo, command, { ref: branch, except: records });
  const hash = crypto.createHash('sha256').update(command).update('\0');
  // ":<mode before> <mode> <blob before> <blob> <status>\t<path>": what is there now is what gets tested.
  for (const line of files.split(/\r?\n/)) hash.update(`${line.replace(/^:\S+ (\S+) \S+ /, '$1 ')}\n`);
  return hash.digest('hex');
}

/** Whether an effort may land as far as the long tests go: `{ state }`, one of off, passed, spared, failed, running, missing. */
function longStanding(where, effort, index = effortIndex(where)) {
  const { command, when } = longOf(where);
  if (!command || when !== 'landing') return { state: 'off' };
  const key = longKey(where, effort, command, index);
  if (!key) return { state: 'off' };
  const record = readLong(longRecord(where, effort));
  const about = { command, key, seconds: record.seconds ?? null };
  if (record.key === key && ['passed', 'spared', 'failed'].includes(record.state)) return { ...about, state: record.state, at: record.at, log: record.log ?? null };
  return { ...about, state: runningIn(longRecord(where, effort), record) ? 'running' : 'missing' };
}

/** Refuses a close or a landing the long tests have not answered for. */
function longHolds(where, effort, index) {
  const at = longStanding(where, effort, index);
  if (['off', 'passed', 'spared'].includes(at.state)) return at;
  const last = at.seconds ? `; it last took ${tookSaid(at.seconds)}` : '';
  const run = `run aep long ${effort} in the background and go on when it ends${last}`;
  const spare = `where this work cannot change what they test, aep long ${effort} --skip "<why>"`;
  throw new Stop({
    running: `the long tests \`${at.command}\` still run on ${effort}: end the turn and carry on when they are done${last}`,
    failed: `the long tests \`${at.command}\` failed on ${effort}: the output is in ${at.log}. Fix what they name, then run aep long ${effort} again`,
    missing: `this project runs its long tests before work lands, and \`${at.command}\` has not passed on what ${effort} changes now: ${run}; ${spare}`,
  }[at.state], { long: at });
}

const tookSaid = (seconds) => (seconds < 90 ? `${seconds} s` : spanWords(seconds * 1000));

/** The spec an effort has on a branch: `{ fields, title }`. */
function specAt(where, effort, ref) {
  const fields = frontmatterOf(showAt(where.repo, ref, `${where.aepRel}/efforts/${effort}/spec.md`));
  return { fields, title: nameOf({ effort, title: fields.title }) };
}

/**
 * `aep long [<effort>] [--skip <why>]`: the project's long tests on one
 * effort's work, whose pass `close` and `land` ask for where `long-when` is
 * `landing`. `--skip` records why this work cannot change what they test, in
 * the spec, where a reviewer and the human read it. `aep long --base [--again]
 * | --end`: the same on what has landed.
 */
function long(root, args) {
  const where = locate(root);
  if (args.flags.base || args.flags.end) {
    if (args.positional.length || args.flags.skip !== undefined) throw new Stop('--base is about what has landed: it takes no effort and no --skip');
    return args.flags.end ? endLongTree(where) : longOnBase(where, readSettings(root), { again: Boolean(args.flags.again), clear: Boolean(args.flags.clear) });
  }
  const at = effortHere(where, args.positional[0], { usage: 'aep long <effort> [--skip "<why>"], or aep long --base' });
  const { effort, surface } = at;
  const asked = longOf(where, surface);
  const command = asked.command || asked.proposed || '';
  if (!command) return { effort, state: 'none', summary: `${effort}: this project names no long tests: long: in ${where.aepRel}/settings.md, so nothing ran` };
  const note = asked.command ? '' : '; the base names none yet, so this one counts once it has merged';
  const index = effortIndex(where);
  const file = longRecord(where, effort);
  const key = longKey(where, effort, command, index);
  if (!key) return { effort, state: 'nothing', command, summary: `${effort} changes nothing but its own records, so the long tests have nothing to say of it` };
  if (args.flags.skip !== undefined) return spareLong(where, { effort, surface, file, key, command, why: String(args.flags.skip).trim() });
  const dirty = surfaceDirt(where, effort, surface).filter((rel) => !rel.startsWith(`${where.aepRel}/efforts/${effort}/`) && ![`${where.aepRel}/index.md`, `${where.aepRel}/friction.md`].includes(rel));
  if (dirty.length) throw new Stop(`${effort} has uncommitted changes in ${surface}: ${dirty.join(', ')}. Commit them, so what is tested is what lands`, { dirty });
  const { running: _, ...known } = readLong(file);
  if (known.key === key && known.state === 'passed') return { effort, state: 'passed', remembered: true, command, at: known.at, summary: `${effort}: the long tests already passed on this work${note}` };
  const own = `${where.aepRel}/efforts/${effort}/`;
  const { head, changed } = seenIn(surface);
  const began = new Date().toISOString();
  const claimed = claimLong(where, file, { at: began, key, command, head, changed, own });
  if (claimed) return { effort, state: 'running', command, since: claimed.at, summary: `${effort}: the long tests are running already, since ${clock(Date.parse(claimed.at))}: wait for that run` };
  // The record first and the run's own word last: stopped between them, nothing is lost.
  const settle = (said) => {
    writeLong(file, said);
    dropBeat(beatOf(file));
  };
  let result = null;
  try {
    result = runGate(command, surface, { limit: LONG_LIMIT, log: path.join(path.dirname(file), 'long.log'), beat: beatOf(file), run: began });
  } finally {
    if (!result) settle(known);
  }
  askAgain();
  const now = seenIn(surface);
  const wrote = wroteSince(changed, now.changed, own);
  const moved = now.head !== head;
  const about = { effort, command, seconds: result.seconds, log: result.log };
  const record = { key, command, at: new Date().toISOString(), seconds: result.seconds, log: result.log };
  if (!result.ok) {
    settle({ ...record, state: 'failed' });
    const why = result.timedOut ? `were stopped after ${tookSaid(LONG_LIMIT)}` : `failed after ${tookSaid(result.seconds)} (exit ${result.status})`;
    const reason = `${effort}: the long tests \`${command}\` ${why}. Fix what they name; the whole output is in ${result.log}`;
    return { ...about, state: 'failed', status: result.status, tail: result.tail, stop: reason, summary: `stopped: ${reason}${note}` };
  }
  // Files that changed under a run were not what it judged.
  if (moved || wrote.length) {
    settle({ ...known, seconds: result.seconds });
    const reason = `${effort}: the long tests passed, but ${moved ? 'the branch moved while they ran' : `git sees new changes after them: ${wrote.join(', ')}`}, so they did not judge what is here now. ${moved ? 'Run them on the final head, and leave the worktree alone until they end' : 'Commit those files or have git ignore them, then run again'}`;
    return { ...about, state: 'moved', wrote, stop: reason, summary: `stopped: ${reason}` };
  }
  settle({ ...record, state: 'passed' });
  return { ...about, state: 'passed', remembered: false, summary: `${effort}: the long tests passed in ${tookSaid(result.seconds)}${note}` };
}

/** Takes the run for this process, or returns the one that goes on. Two asked for at once cannot both start. */
function claimLong(where, file, about) {
  return withLock(where, () => {
    const record = readLong(file);
    const going = runningIn(file, record);
    if (going) return going;
    // The log is written again now: that of a failure nobody saw is kept.
    if (endedAlone(file, readStored(file))?.status) for (const one of [record, record.last]) if (one?.log) one.log = keepLog(one.log);
    dropBeat(beatOf(file));
    writeLong(file, { ...record, running: { pid: process.pid, at: new Date().toISOString(), ...about } });
    return null;
  });
}

/** Records that the long tests are not needed for this work, in its spec and for `close`; the same words twice are one record. */
function spareLong(where, { effort, surface, file, key, command, why }) {
  const record = readLong(file);
  if (runningIn(file, record)) throw new Stop(`the long tests are running on ${effort} now: wait for what they say`);
  if (record.key === key && record.state === 'failed') throw new Stop(`the long tests ran on this work and failed, so they can tell something of it: the output is in ${record.log}. Fix what they name, here or on the base, and run aep long ${effort} again`);
  if (!why) throw new Stop('--skip needs why this work cannot change what the long tests test: they read it in the spec');
  const rel = `${where.aepRel}/efforts/${effort}/spec.md`;
  const spec = path.join(aepIn(surface, where), 'efforts', effort, 'spec.md');
  appendToSection(spec, 'Decisions', `- The long tests were not run on this work: ${why.replace(/\s+/g, ' ')}`);
  // A closed effort's record goes in by itself, as a bypass's does; an open one's goes with its next commit.
  const closed = frontmatterOf(showAt(surface, 'HEAD', rel)).status === 'implemented';
  if (closed && git(surface, ['diff', '--name-only', 'HEAD', '--', rel])) git(surface, ['commit', '--quiet', '--only', '-m', `docs(${effort}): why no long tests`, '--', rel]);
  writeLong(file, { key, command, state: 'spared', why, at: new Date().toISOString() });
  return { effort, state: 'spared', command, why, summary: `${effort}: the long tests are not needed for this work, and its spec says why` };
}

// The base's own run has a worktree of its own, kept between runs, so a night's
// run builds only what changed since the last. So has the latest version, to
// try, where the main checkout holds other work: one folder, moved on each time.
const LONG_TREE = { name: 'long-tests', of: "the long tests' worktree" };
const COPY_TREE = { name: 'latest', of: 'the copy of the latest version', reuse: true };
/** How long after it was last asked for that copy stays, in ms: a day. */
const COPY_STAYS = 24 * 3600 * 1000;

/** What keeps such a worktree from being moved or removed, or null: anything in it that is not its own. */
function heldTree(where, tree) {
  askAgain();
  const dirty = dirtyPaths(tree.path);
  if (dirty.length) return `it has changes nobody committed: ${dirty.slice(0, 5).join(', ')}${dirty.length > 5 ? ` and ${dirty.length - 5} more` : ''}`;
  if (tree.branch) return `somebody switched it to ${tree.branch}`;
  return lostWith(where, tree) ? `it holds commits no branch has` : null;
}

/** Whether a detached worktree's commits are on no branch, here or on a remote. */
const lostWith = (where, tree) => !git(where.repo, ['for-each-ref', '--count=1', '--format=%(refname)', '--contains', git(tree.path, ['rev-parse', 'HEAD']), 'refs/heads', 'refs/remotes'], { allowFail: true });

const keptTree = (where, { name }) => worktreeList(where.repo).find((tree) => same(tree.path, path.join(worktreesDir(where), name)) && !tree.prunable) ?? null;
const longTree = (where) => keptTree(where, LONG_TREE);

// What is being done with that copy, or was: `{ state: making | ready | removing, sha, pid }`.
// Whoever makes, moves or removes it says so first, under the lock, so a sweep
// and a session that wants it never work on it at once; and only one that was
// finished is ever named as the place to run the version from.
const copyFile = (where) => path.join(scratchOf(where), 'latest.json');

function readCopy(where) {
  try {
    const said = JSON.parse(fs.readFileSync(copyFile(where), 'utf8'));
    return said && typeof said === 'object' ? said : {};
  } catch {
    return {};
  }
}

function writeCopy(where, said) {
  const file = copyFile(where);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.${process.pid}`, JSON.stringify(said), 'utf8');
  fs.renameSync(`${file}.${process.pid}`, file);
}

/** Another command at work on it now, in words, or null. */
function copyBusy(said) {
  if (!['making', 'removing'].includes(said.state) || said.pid === process.pid || !alive(said.pid)) return null;
  return said.state === 'making' ? 'another session is making it ready' : 'it is being removed';
}

const copyHead = (tree) => git(tree.path, ['rev-parse', 'HEAD'], { allowFail: true });

/** The copy of the latest version, or null: `{ path, sha, renew }`. `renew` counts its day from now, and is false where it is going. */
export function latestCopy(aep) {
  const where = locate(aep);
  const tree = keptTree(where, COPY_TREE);
  const ready = () => {
    const said = readCopy(where);
    return fs.existsSync(tree.path) && said.state === 'ready' && said.sha === copyHead(tree);
  };
  if (!tree || !ready()) return null;
  return { path: tree.path, sha: copyHead(tree), renew: () => withLock(where, () => ready() && touchCopy(tree.path)) };
}

/**
 * Whether a program or a container runs from a folder; null where the machine
 * will not say. A program started in it need not name it, as `npm start` does
 * not: Windows refuses to rename a folder one stands in, and Linux says where
 * each stands. Call it under the lock.
 */
function runsFrom(dir) {
  const said = programsRunningIn([dir]);
  if (said.items.length) return true;
  if (process.platform === 'win32') {
    const aside = asideOf(dir);
    // A scanner can hold it for a moment, so more than one refusal counts.
    for (let turn = 0; ; turn += 1) {
      try {
        fs.renameSync(dir, aside);
        break;
      } catch {
        if (turn === 4) return true;
        Atomics.wait(lockPause, 0, 0, 100);
      }
    }
    putBack(dir);
  } else if (process.platform === 'linux') {
    const real = actual(dir);
    for (const pid of fs.readdirSync('/proc').filter((name) => /^\d+$/.test(name))) {
      try {
        if (inside(fs.readlinkSync(`/proc/${pid}/cwd`), real)) return true;
      } catch { /* ended, or another person's */ }
    }
  }
  return said.unread ? null : false;
}

const asideOf = (dir) => `${dir}.aside`;

/** Ends the rename above, also one a crash cut short; a scanner can hold the folder for a moment. */
function putBack(dir) {
  for (let turn = 0; fs.existsSync(asideOf(dir)) && !fs.existsSync(dir); turn += 1) {
    try {
      fs.renameSync(asideOf(dir), dir);
    } catch (error) {
      if (turn > 100) throw new Stop(`${asideOf(dir)} could not be named ${path.basename(dir)} again (${error.code}): close what holds it, and run this again`);
      Atomics.wait(lockPause, 0, 0, 50);
    }
  }
}

const COPY_CLEAR = 'Look at it: where it is only what running it left, the same command with --clear removes that first';

/** `aep page version --copy`: that copy at `sha`, made or moved there, its setup run. */
export function copyLatest(aep, sha, { clear = false } = {}) {
  const where = locate(aep);
  const surface = path.join(worktreesDir(where), COPY_TREE.name);
  const claim = () => {
    putBack(surface);
    const said = readCopy(where);
    const busy = copyBusy(said);
    if (busy) throw new Stop(`${COPY_TREE.of} ${surface}: ${busy}. Run this again in a moment`, { surface });
    const tree = keptTree(where, COPY_TREE);
    const there = tree && fs.existsSync(surface);
    if (there && said.state === 'ready' && said.sha === sha && copyHead(tree) === sha && !clear) {
      // What the running product wrote there is no reason to refuse it.
      touchCopy(surface);
      return true;
    }
    if (there && said.state !== 'removing') {
      const at = copyHead(tree) === sha;
      if (!at && runsFrom(surface) !== false) throw new Stop(`an older version still runs from ${surface}, or the machine will not say: where that is yours, end it; where the human is trying it, let them finish. Then run this again`, { surface });
      if (clear) clearCopy(where, tree);
      const held = heldTree(where, tree);
      // At that commit nothing is moved, so only a checkout cut short is in the way: files that are gone.
      const short = at && !tree.branch && /^.?D/m.test(git(surface, ['status', '--porcelain'], { allowFail: true }) ?? ' D');
      if (held && (!at || short)) throw new Stop(`${COPY_TREE.of} ${surface} cannot ${at ? 'be used: files of it are gone' : `move on: ${held}`}. ${COPY_CLEAR}`, { surface });
      touchCopy(surface);
    }
    writeCopy(where, { state: 'making', sha, pid: process.pid });
    return said.state === 'removing' && there ? tree : false;
  };
  const going = withLock(where, claim);
  if (going === true) return surface;
  if (going) {
    // Its removal was cut short: that ends first.
    const result = retireTree(where, going);
    if (!result.removed) {
      writeCopy(where, { state: 'removing' });
      throw new Stop(unfinished(surface, result), { surface });
    }
  }
  const setup = {};
  try {
    keptTreeAt(where, readSettings(aepIn(where.main, where)), sha, COPY_TREE, setup);
  } catch (error) {
    // No longer at work on it; what is there is not ready.
    writeCopy(where, { state: 'unready', sha });
    throw error;
  }
  if (setup.ran && !setup.ok) {
    writeCopy(where, { state: 'unready', sha });
    throw new Stop(`setup: failed in ${surface} (exit ${setup.status}), so the version is not ready to run: ${setup.command}\n${setup.tail}`, { surface });
  }
  touchCopy(surface);
  writeCopy(where, { state: 'ready', sha });
  return surface;
}

/** Sets it back to its commit, once somebody looked and said so. Commits no branch has, and a branch, stay. */
function clearCopy(where, tree) {
  if (tree.branch || lostWith(where, tree)) return;
  const { stays } = clearedAfter(tree.path, copyHead(tree));
  if (stays) throw new Stop(`${tree.path} could not be cleared: ${stays}`, { surface: tree.path });
}

/** Counts its day from now. */
function touchCopy(surface) {
  const now = new Date();
  try {
    fs.utimesSync(path.join(surface, '.git'), now, now);
  } catch { /* its day runs from when it was made */ }
  return true;
}

/** Removes that copy with all it built, or says why it stays; `idle`: only once nobody has asked for it in a day. */
export function endCopy(where, { idle = false, clear = false } = {}) {
  const surface = path.join(worktreesDir(where), COPY_TREE.name);
  if (!fs.existsSync(surface) && !fs.existsSync(asideOf(surface))) return null;
  const stays = (why) => ({ surface, removed: false, why });
  const judged = withLock(where, () => {
    putBack(surface);
    const tree = keptTree(where, COPY_TREE);
    if (!tree || !fs.existsSync(surface)) return null;
    const said = readCopy(where);
    const busy = copyBusy(said);
    if (idle && (busy || Date.now() - fs.statSync(path.join(surface, '.git')).mtimeMs < COPY_STAYS)) return null;
    if (busy) return stays(busy);
    if (standing(surface)) return stays('this command runs inside it');
    if (runsFrom(surface) !== false) return stays('something runs from it, or the machine will not say');
    if (said.state !== 'removing') {
      if (clear) clearCopy(where, tree);
      const held = heldTree(where, tree);
      if (held) return stays(`${held}. Look at it: where it is only what running it left, aep page version --end --clear removes it too`);
    }
    writeCopy(where, { state: 'removing', pid: process.pid });
    return { tree };
  });
  if (!judged?.tree) return judged;
  const result = retireTree(where, judged.tree);
  if (result.removed) fs.rmSync(copyFile(where), { force: true });
  else writeCopy(where, { state: 'removing' });
  return { surface, removed: result.removed, letters: result.letters, ...(result.removed ? {} : { why: unfinished(surface, result) }) };
}

function endLongTree(where) {
  const going = runningIn(longRecord(where));
  if (going) throw new Stop(`the long tests are running there since ${clock(Date.parse(going.at))}: let them end first`);
  const tree = longTree(where);
  if (!tree) return { state: 'ended', removed: false, summary: 'the long tests have no worktree here' };
  const held = heldTree(where, tree);
  if (held) throw new Stop(`${tree.path} is kept: ${held}. Look at it, then run this again${readLong(longRecord(where)).running?.ready ? '; where it is only what the last run left, aep long --base --clear removes it' : ''}`, { surface: tree.path });
  const result = retireTree(where, tree);
  return { state: 'ended', removed: result.removed, summary: result.removed ? `removed the long tests' worktree ${tree.path}; the next run makes it again` : unfinished(tree.path, result) };
}

/** The commits that landed after `from`, newest first, at most `most` of them. */
const landedSince = (where, from, tip, most = 30) => (git(where.repo, ['log', '--first-parent', `--max-count=${most}`, '--format=%h %s', from ? `${from}..${tip}` : tip], { allowFail: true }) ?? '').split(/\r?\n/).filter(Boolean);

/** Whether anything but AEP's own records changed between two commits; true where git cannot say. */
function workMoved(where, from, tip) {
  return git(where.repo, ['diff', '--name-only', `${from}..${tip}`, '--', '.', `:(exclude)${where.aepRel}`], { allowFail: true }) !== '';
}

/**
 * How the base stands with the long tests, from what git and the last runs
 * left: null where the project names none. `due` is for `nightly` alone.
 */
export function longDue(where, base = knownBase(where)) {
  const { command, when } = longOf(where);
  if (!command || !base) return null;
  const record = readLong(longRecord(where));
  const tip = git(where.repo, ['rev-parse', '--verify', '--quiet', `${base}^{commit}`], { allowFail: true });
  const good = record.good?.command === command ? record.good : null;
  const last = record.last?.command === command ? record.last : null;
  const settled = good?.sha === tip || last?.sha === tip || Boolean(good && tip && !workMoved(where, good.sha, tip));
  const running = runningIn(longRecord(where), record);
  const rested = !last || Date.now() - Date.parse(last.at) >= LONG_REST_MS;
  return { command, when, good, last, running, settled, due: when === 'nightly' && !settled && rested && !running };
}

/**
 * The long tests on what has landed, in their own worktree at the base's tip.
 * They run only where work landed since they last passed, and a tip that failed
 * is not run again unless `--again`: the failure names what landed since the
 * last good run, which is where to look.
 */
function longOnBase(where, settings, { again, clear }) {
  const base = fetchedBase(where);
  if (!base) throw new Stop('no default branch was found here, so there is nothing landed to test');
  const at = longDue(where, base);
  if (!at) return { state: 'none', summary: `${base} names no long tests: long: in ${where.aepRel}/settings.md, so nothing ran` };
  const { command } = at;
  const file = longRecord(where);
  const tip = git(where.repo, ['rev-parse', `${base}^{commit}`]);
  if (at.running) return { state: 'running', command, since: at.running.at, summary: `the long tests are running already on ${base}, since ${clock(Date.parse(at.running.at))}` };
  const cut = readLong(file).running;
  // A run cut short leaves its files behind; whose they are is looked at, never guessed.
  let cleared = [];
  let noClear = '';
  if (clear) {
    const tree = longTree(where);
    if (!cut?.ready || !tree || tree.branch || git(tree.path, ['rev-parse', 'HEAD']) !== cut.sha) noClear = '--clear removes only what a run left there that did not end as it should, and there is none';
    else {
      const { left: seen, stays } = clearedAfter(tree.path, cut.sha);
      if (stays) throw new Stop(`what the run from ${clock(Date.parse(cut.at))} left in ${tree.path} did not go: ${stays}. End the program that holds it, then run this again`, { left: seen });
      cleared = seen;
      withLock(where, () => {
        const { running, ...record } = readLong(file);
        if (running?.over) writeLong(file, record);
      });
    }
  }
  const tidied = cleared.length ? `; removed first, from an earlier run: ${some(cleared)}` : noClear ? `; ${noClear}` : '';
  if (!again && (!cut?.ready || cut.over)) {
    if (at.last?.sha === tip && !at.last.ok) {
      return { state: 'failed', remembered: true, command, sha: tip, log: at.last.log, since_good: landedSince(where, at.good?.sha, tip), summary: `nothing landed since the long tests failed on ${tip.slice(0, 7)}, ${clock(Date.parse(at.last.at))}: fix that first, or run them again with --again${tidied}` };
    }
    if (at.settled) return { state: 'nothing', command, sha: tip, good: at.good, summary: `no work landed since the long tests passed, ${clock(Date.parse(at.good.at))}, so nothing ran${tidied}` };
  }
  const claimed = claimLong(where, file, { sha: tip });
  if (claimed) return { state: 'running', command, since: claimed.at, summary: `the long tests are running already on ${base}` };
  const done = (fields = {}) => {
    const { running, ...record } = readLong(file);
    writeLong(file, { ...record, ...fields });
  };
  let last = null;
  let mine = cut?.ready ? cut : null;
  let left = [];
  let stays = null;
  let moved = false;
  let result;
  let surface;
  try {
    try {
      surface = keptTreeAt(where, settings, tip, LONG_TREE);
    } catch (error) {
      if (cut?.ready && error instanceof Stop) error.message += `. A run from ${clock(Date.parse(cut.at))} was cut short there: where these are only what it wrote, --clear removes them and runs`;
      else if (noClear && error instanceof Stop) error.message += `. ${noClear}`;
      throw error;
    }
    // From here on, what git sees there is the run's own.
    mine = { pid: process.pid, at: new Date().toISOString(), sha: tip, command, ready: true };
    done({ running: mine });
    result = runGate(command, surface, { limit: LONG_LIMIT, log: path.join(path.dirname(file), 'long.log'), beat: beatOf(file), run: mine.at });
    askAgain();
    last = { sha: tip, at: new Date().toISOString(), ok: result.ok, seconds: result.seconds, log: result.log, command };
    ({ left, stays, moved = false } = clearedAfter(surface, tip));
  } finally {
    // What could not be removed stays known as the run's, for --clear.
    done({
      ...(last ? { last, ...(last.ok ? { good: { sha: tip, at: last.at, command } } : {}) } : {}),
      ...(mine && (!last || (stays && !moved)) ? { running: { ...mine, pid: null, ...(last ? { over: true } : {}) } } : {}),
    });
    dropBeat(beatOf(file));
  }
  const about = { command, base, sha: tip, seconds: result.seconds, log: result.log, surface, ...(left.length ? { left } : {}), ...(cleared.length ? { cleared } : {}) };
  const went = `${stays ? `; what the run left did not go (${some(left)}): ${stays}. ${moved ? `Look in ${surface} at what is there, and put it back on a commit of ${base} by hand` : 'A program it started may still hold it: end that, then aep long --base --clear'}` : left.length ? `; removed what git saw there after the run: ${some(left)}` : ''}${tidied}`;
  if (result.ok) return { ...about, state: 'passed', summary: `the long tests passed on ${base} at ${tip.slice(0, 7)} in ${tookSaid(result.seconds)}${went}` };
  const since = landedSince(where, at.good?.sha, tip);
  const reason = `the long tests \`${command}\` ${result.timedOut ? `were stopped after ${tookSaid(LONG_LIMIT)}` : `failed (exit ${result.status}) after ${tookSaid(result.seconds)}`} on ${base} at ${tip.slice(0, 7)}`;
  return {
    ...about, state: 'failed', status: result.status, tail: result.tail, since_good: since, good: at.good, stop: reason,
    summary: `stopped: ${reason}; ${at.good ? `${since.length} landed since they last passed` : 'they have not passed here before'}: ${since.slice(0, 5).join('; ')}${went}`,
    next: 'read the log, find which of those commits did it, then open one issue with both, or an effort that fixes it; a failure already reported needs no second one',
  };
}

/** A worktree kept for the base at `tip`, made or moved there; refused where it holds anything that is not its own. What `setup:` said goes into `setup`. */
function keptTreeAt(where, settings, tip, kept, setup = {}) {
  const surface = path.join(worktreesDir(where), kept.name);
  const tree = keptTree(where, kept);
  if (tree) {
    const held = heldTree(where, tree);
    if (held && !(kept.reuse && git(surface, ['rev-parse', 'HEAD']) === tip)) throw new Stop(`${kept.of} ${surface} cannot move on: ${held}. Look at it, then run this again`, { surface });
    if (!held) git(surface, ['checkout', '--quiet', '--detach', tip]);
    Object.assign(setup, warm(where, settings, surface, { whenChanged: true }));
    return surface;
  }
  preflight(where, settings, surface);
  git(where.main, ['worktree', 'prune'], { allowFail: true });
  if (fs.existsSync(surface)) {
    if (fs.readdirSync(surface).length) throw new Stop(`${surface} exists and is not a worktree of this repository. Look inside: move what is somebody's, and remove it only then`, { surface });
    fs.rmdirSync(surface);
  }
  fs.mkdirSync(path.dirname(surface), { recursive: true });
  dropRemoving(where, surface);
  git(where.main, ['worktree', 'add', '--quiet', '--detach', surface, tip]);
  Object.assign(setup, warm(where, settings, surface));
  return surface;
}

/** Puts the long tests' worktree back as it was before the run, and names what the run left, and why it `stays` where it does. It was clean at that commit, or the run was refused. */
function clearedAfter(surface, tip) {
  const left = dirtyPaths(surface);
  if (!left.length) return { left, stays: null };
  if (git(surface, ['rev-parse', 'HEAD']) !== tip) return { left, stays: 'the run moved the worktree to another commit', moved: true };
  try {
    git(surface, ['reset', '--quiet', '--hard', tip]);
    // Twice: a repository the run made in there goes too.
    git(surface, ['clean', '--quiet', '-ffd']);
  } catch (error) {
    return { left, stays: String(error.message).split(/\r?\n/)[0] };
  }
  askAgain();
  const still = dirtyPaths(surface);
  return { left, stays: still.length ? `git still sees ${some(still)}` : null };
}

// --- prototypes ----------------------------------------------------------------------------

/** Each prototype is one branch under this name, with one worktree and one record on it, and never merges. */
const PROTOTYPES = 'prototype/';
const PROTOTYPE_SLUG = /^[a-z0-9][a-z0-9-]*$/;
const prototypeSurface = (where, slug) => path.join(worktreesDir(where), `prototype-${slug}`);
const prototypeRel = (where, slug) => `${where.aepRel}/prototypes/${slug}`;
/** What was dropped, and the commit that brings it back while git still has it. */
const droppedFile = (where) => path.join(scratchOf(where), 'prototypes.json');

function droppedSoFar(where) {
  try {
    const list = JSON.parse(fs.readFileSync(droppedFile(where), 'utf8'));
    return Array.isArray(list) ? list.filter((item) => typeof item?.slug === 'string') : [];
  } catch {
    return [];
  }
}

/** The prototype a spec or a vision says it is built from, or null: `none` says that it is not, whatever its vision has. */
const builtOn = ({ prototype: said }) => (typeof said === 'string' && said && said !== 'none' ? said : null);

/** What stands on a prototype, by its spec or vision: `{ <slug>: [<effort or vision>, ...] }`. */
function builtFrom(where, index = effortIndex(where)) {
  const uses = {};
  const add = (slug, name) => slug && (uses[slug] = [...(uses[slug] ?? []), name]);
  for (const effort of index.keys()) {
    const branch = branchOr(index, effort);
    if (branch) add(builtOn(frontmatterOf(specText(where, effort, branch))), effort);
  }
  for (const vision of visionsOf(aepIn(where.main, where))) add(builtOn(vision), `the vision ${vision.slug}`);
  return uses;
}

/** The prototypes here, each with where it is and how the human tries it once it is ready. */
function prototypesIn(where, uses = null) {
  return prototypeBranches(where, uses).filter((item) => item.recorded);
}

/** How the human tries it, as `--ready` wrote it: quoted, since a command has quotes, backslashes and # of its own. */
function tryOf(text, fields) {
  const raw = /^try:[ \t]*(".*")[ \t]*$/m.exec(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? '')?.[1];
  try {
    if (raw) return JSON.parse(raw);
  } catch { /* written by hand, and read as any other line */ }
  return typeof fields.try === 'string' && fields.try ? fields.try : null;
}

/** Every branch under the prototypes' name. One without a record is somebody's own, or half made. */
function prototypeBranches(where, uses = null) {
  const refs = refsOf(where).filter(([whole]) => whole.startsWith(`refs/heads/${PROTOTYPES}`));
  if (!refs.length) return [];
  const from = uses ?? builtFrom(where);
  return refs.map(([, branch, tip]) => {
    const slug = branch.slice(PROTOTYPES.length);
    const tree = worktreeList(where.repo).find((item) => item.branch === branch && !item.prunable);
    const local = tree ? path.join(tree.path, ...prototypeRel(where, slug).split('/'), 'prototype.md') : null;
    const text = local && fs.existsSync(local) ? fs.readFileSync(local, 'utf8') : showAt(where.repo, branch, `${prototypeRel(where, slug)}/prototype.md`);
    const fields = frontmatterOf(text ?? '');
    const title = typeof fields.title === 'string' && fields.title.trim() ? fields.title.trim() : `${slug[0].toUpperCase()}${slug.slice(1).replace(/-/g, ' ')}`;
    const how = tryOf(text ?? '', fields);
    const ready = fields.status === 'ready' && how !== null;
    return {
      prototype: slug, name: `Prototype \u00b7 ${title}`, branch, tip, surface: tree?.path ?? null, recorded: text !== null,
      status: from[slug] ? 'built from' : ready ? 'ready' : 'building', try: ready ? how : null, used_by: from[slug] ?? [],
      question: section(bodyOf(text ?? ''), 'Question')?.trim().split(/\r?\n\s*\r?\n/)[0].replace(/\s+/g, ' ') || null,
    };
  });
}

const prototypeSays = (item) => `${item.prototype} (${item.status === 'ready' ? `ready to try: ${item.try}` : item.status === 'built from' ? `${item.used_by.join(', ')} ${item.used_by.length > 1 ? 'are' : 'is'} built from it` : 'being built'})`;

/**
 * `aep prototype [<slug>] [--ready <how to try it> | --drop <what it taught>]`:
 * a rough version the human tries before anything is built for real. It has a
 * branch and a worktree and none of an effort's rules. Opening one that exists
 * goes back to it, so a run that stopped part-way is finished by the next.
 */
function prototype(root, args) {
  const where = locate(root);
  const [slug] = args.positional;
  const all = prototypesIn(where);
  if (!slug) return { prototypes: all, summary: all.length ? all.map(prototypeSays).join('; ') : 'no prototype here' };
  if (!PROTOTYPE_SLUG.test(slug)) throw new Stop(`${slug} is not a slug: use lowercase letters, digits, and hyphens`);
  const found = prototypeBranches(where).find((item) => item.prototype === slug) ?? null;
  if (found && !found.recorded && (args.flags.drop !== undefined || args.flags.ready !== undefined)) throw new Stop(`${found.branch} holds no record of a prototype: AEP did not make it, or not to the end, and leaves it alone`);
  if (args.flags.drop !== undefined) return dropPrototype(where, slug, found, String(args.flags.drop).trim());
  if (args.flags.ready !== undefined) return readyPrototype(where, slug, found, String(args.flags.ready).trim());
  return openPrototype(where, root, slug, found);
}

function openPrototype(where, root, slug, found) {
  const settings = readSettings(root);
  const branch = `${PROTOTYPES}${slug}`;
  const surface = found?.surface ?? prototypeSurface(where, slug);
  const rel = `${prototypeRel(where, slug)}/prototype.md`;
  const recorded = found && showAt(where.repo, branch, rel) !== null;
  offBranch(where, slug, found);
  const draft = [root, aepIn(where.main, where)].map((dir) => path.join(dir, 'scratch', slug)).find((dir) => fs.existsSync(path.join(dir, 'prototype.md')));
  if (!recorded && !draft) throw new Stop(`no record at ${path.join(aepIn(where.main, where), 'scratch', slug, 'prototype.md')}. Write it there first, from ${where.aepRel}/templates/prototype.template.md`);
  const base = resolveBase(where.repo);
  if (!base) throw new Stop('no base to branch from: no default branch was found');
  // A run of this that stopped part-way leaves a branch with nothing on it.
  if (found && !recorded && git(where.repo, ['rev-list', '--count', `${base}..${branch}`]) !== '0') throw new Stop(`the branch ${branch} is there with commits and no record of a prototype, so it is somebody's own: take another slug`);
  const made = !found?.surface;
  const warnings = [];
  if (made) {
    warnings.push(...preflight(where, settings, worktreesDir(where)).warnings);
    git(where.main, ['worktree', 'prune'], { allowFail: true });
    if (fs.existsSync(surface)) {
      if (fs.readdirSync(surface).length) throw new Stop(`${surface} already exists. Inspect it, then remove it`, { surface });
      fs.rmdirSync(surface);
    }
    fs.mkdirSync(path.dirname(surface), { recursive: true });
    dropRemoving(where, surface);
    git(where.main, found ? ['worktree', 'add', '--quiet', surface, branch] : ['worktree', 'add', '--quiet', '--no-track', '-b', branch, surface, base]);
  }
  if (!recorded) {
    const into = path.join(surface, ...prototypeRel(where, slug).split('/'));
    fs.mkdirSync(into, { recursive: true });
    fs.cpSync(draft, into, { recursive: true });
    const file = path.join(into, 'prototype.md');
    fs.writeFileSync(file, setField(fs.readFileSync(file, 'utf8'), 'status', 'building'), 'utf8');
    git(surface, ['add', '-A', '--', prototypeRel(where, slug)]);
    git(surface, ['commit', '--quiet', '-m', `docs(${slug}): open the prototype`, '--', prototypeRel(where, slug)]);
    fs.rmSync(draft, { recursive: true, force: true });
  }
  const setup = warm(where, settings, surface);
  const now = prototypesIn(where).find((item) => item.prototype === slug);
  return {
    ...now, base, setup, warnings, opened: recorded ? 're-entered' : 'created',
    summary: `${recorded ? 'went back to' : 'opened'} the prototype ${slug} at ${surface} on ${branch}. No spec, gate, review or pull request applies, and it never merges${warnings.length ? `. Warning: ${warnings.join('. ')}` : ''}`,
    next: `build only what its question needs, use it once yourself, commit, then aep prototype ${slug} --ready "<how the human tries it>"`,
  };
}

function readyPrototype(where, slug, found, how) {
  if (!found?.surface) throw new Stop(`no worktree holds the prototype ${slug}: aep prototype ${slug} opens it`);
  if (!how) throw new Stop('--ready needs how the human tries it: a command to run, an address to open');
  const rel = `${prototypeRel(where, slug)}/prototype.md`;
  const dirty = dirtyPaths(found.surface).filter((file) => file !== rel);
  // What they try is what the branch holds, so what they say is about something that can be found again.
  if (dirty.length) throw new Stop(`${found.surface} has changes not committed: ${dirty.slice(0, 5).join(', ')}${dirty.length > 5 ? ` and ${dirty.length - 5} more` : ''}. Commit them, then say it is ready`, { dirty });
  const file = path.join(found.surface, ...rel.split('/'));
  if (!fs.existsSync(file)) throw new Stop(`${file} is gone: git -C "${found.surface}" checkout -- ${rel} brings it back`);
  fs.writeFileSync(file, setField(setField(fs.readFileSync(file, 'utf8'), 'status', 'ready'), 'try', JSON.stringify(how)), 'utf8');
  if (dirtyPaths(found.surface).length) {
    git(found.surface, ['add', '--', rel]);
    git(found.surface, ['commit', '--quiet', '-m', `docs(${slug}): ready to try`, '--', rel]);
  }
  const faked = (section(bodyOf(fs.readFileSync(file, 'utf8')), 'Faked') ?? '').split(/\r?\n/).filter((line) => /^\s*-\s+\S/.test(line)).map((line) => line.replace(/^\s*-\s+/, '').trim());
  return {
    ...found, status: 'ready', try: how, faked,
    summary: `${found.name} is ready to try: ${how}`,
    next: `show it, with pictures of it running and what is faked (skills/show): aep page version prototype/${slug} --input <file|->. It asks what they liked, what they did not, and whether to change it, drop it or build it, and waits`,
  };
}

function dropPrototype(where, slug, found, taught) {
  offBranch(where, slug, found);
  const before = droppedSoFar(where).filter((item) => item.slug === slug).at(-1);
  if (!found) {
    if (before) return { prototype: slug, dropped: true, already: true, summary: `${slug} was dropped already; git branch ${PROTOTYPES}${slug} ${before.tip.slice(0, 12)} brings it back while git still has it` };
    throw new Stop(`there is no prototype ${slug} here`);
  }
  if (!taught) throw new Stop('--drop needs what it taught, in a line');
  if (found.used_by.length) throw new Stop(`${found.used_by.join(' and ')} ${found.used_by.length > 1 ? 'are' : 'is'} built from ${slug} and not finished: it stays until then`, { used_by: found.used_by });
  if (found.surface) {
    if (same(found.surface, where.main)) throw new Stop(`the main checkout is on ${found.branch}: switch it to the default branch first`);
    if (standing(found.surface)) throw new Stop(`this command runs inside ${found.surface}: run it from the main checkout, ${where.main}`);
    const dirty = dirtyPaths(found.surface);
    if (dirty.length) throw new Stop(`${found.surface} has changes not committed: ${dirty.slice(0, 5).join(', ')}${dirty.length > 5 ? ` and ${dirty.length - 5} more` : ''}. Commit them, so that what goes can be brought back, or discard them`, { dirty });
  }
  // Asked of git now, and written down before anything goes: this commit is the way back.
  const tip = runGit(where.repo, ['rev-parse', `refs/heads/${found.branch}`]);
  withLock(where, () => {
    const list = droppedSoFar(where);
    if (list.filter((item) => item.slug === slug).at(-1)?.tip === tip) return;
    fs.mkdirSync(scratchOf(where), { recursive: true });
    const file = droppedFile(where);
    fs.writeFileSync(`${file}.${process.pid}`, `${JSON.stringify([...list, { slug, tip, taught, at: new Date().toISOString() }], null, 1)}\n`, 'utf8');
    fs.renameSync(`${file}.${process.pid}`, file);
  });
  if (found.surface) {
    const result = retireTree(where, holderOf(where, found.branch));
    if (!result.removed) return { prototype: slug, dropped: false, pending: found.surface, summary: `${unfinished(found.surface, result)}. Then run this again, which removes its branch` };
  }
  git(where.repo, ['update-ref', '-d', `refs/heads/${found.branch}`, tip]);
  return { prototype: slug, dropped: true, taught, tip, summary: `dropped the prototype ${slug}, its folder and its branch; git branch ${found.branch} ${tip.slice(0, 12)} brings it back while git still has it` };
}

/** Refuses where the prototype's folder is there and not on its branch: what is in it is on no branch AEP would find again. */
function offBranch(where, slug, found) {
  const at = prototypeSurface(where, slug);
  if (found?.surface && same(found.surface, at)) return;
  const tree = worktreeList(where.repo).find((item) => same(item.path, at) && !item.prunable);
  if (tree) throw new Stop(`${at} is not on ${PROTOTYPES}${slug} but ${tree.branch ? `on ${tree.branch}` : 'on no branch, or in the middle of a rebase'}: finish what goes on there, put its commits on ${PROTOTYPES}${slug}, then run this again`, { surface: at });
}

/** Puts a prototype's record and pictures under an effort's `notes/prototype/`, staged; its own path never enters the effort's history. */
function takeRecord(where, surface, effort, slug) {
  const from = prototypeRel(where, slug);
  const into = `${where.aepRel}/efforts/${effort}/notes/prototype`;
  if (fs.existsSync(path.join(surface, ...into.split('/')))) return false;
  git(surface, ['checkout', '--quiet', `${PROTOTYPES}${slug}`, '--', from]);
  fs.mkdirSync(path.join(surface, ...into.split('/').slice(0, -1)), { recursive: true });
  git(surface, ['mv', from, into]);
  for (const dir of [from, path.posix.dirname(from)]) {
    try {
      fs.rmdirSync(path.join(surface, ...dir.split('/')));
    } catch { /* gone with its files, or somebody's */ }
  }
  return true;
}

/** Refuses while the prototype's record has words nobody committed: the effort would start without them. */
function recordSaved(where, slug) {
  const surface = holderOf(where, `${PROTOTYPES}${slug}`)?.path;
  const loose = surface ? dirtyPaths(surface).filter((rel) => rel.startsWith(`${prototypeRel(where, slug)}/`)) : [];
  if (loose.length) throw new Stop(`the prototype ${slug}'s record has changes not committed in ${surface}: ${some(loose)}. Commit them there, so this starts with all the human said`, { dirty: loose });
}

/**
 * The prototype's commits that `base..tip` holds and nothing there undoes: any
 * that adds a record, and any of a prototype's own line since its record was
 * added, itself or a copy. A copy is told by who wrote it and when, which a
 * cherry-pick or a rebase keeps, and a part brought in anew has its own. What
 * the base has already is the base's. Each as what to revert: the merge that
 * brought it, where one did.
 */
function prototypeCommits(where, base, tip) {
  const lines = (...args) => (git(where.repo, args, { allowFail: true }) ?? '').split(/\r?\n/).filter(Boolean);
  const range = `${base}..${tip}`;
  const signed = (...args) => lines('log', '--no-merges', '--format=%H %at %ae %s', ...args).map((line) => [line.slice(0, line.indexOf(' ')), line.slice(line.indexOf(' ') + 1)]);
  const theirs = new Set();
  for (const { branch, prototype: slug } of prototypeBranches(where, {}).filter((item) => item.recorded)) {
    const start = lines('log', '--first-parent', '--diff-filter=A', '--format=%H', branch, '--', `${prototypeRel(where, slug)}/prototype.md`).at(-1);
    if (start) for (const [, sign] of signed('--first-parent', branch, `^${start}`, '--')) theirs.add(sign);
  }
  const brought = new Set(lines('log', '--full-history', '--diff-filter=A', '--format=%H', range, '--', `${where.aepRel}/prototypes`));
  if (theirs.size) for (const [sha, sign] of signed(range, '--')) if (theirs.has(sign)) brought.add(sha);
  if (!brought.size) return [];
  // The newest first, so that a revert somebody reverted undoes nothing.
  const here = lines('rev-list', '--topo-order', range);
  const undone = new Set();
  for (const sha of here) {
    if (undone.has(sha)) continue;
    for (const [, said] of (git(where.repo, ['log', '-1', '--format=%B', sha], { allowFail: true }) ?? '').matchAll(/This reverts commit ([0-9a-f]{7,40})/g)) {
      const full = here.find((one) => one.startsWith(said));
      if (full) undone.add(full);
    }
  }
  const merges = lines('rev-list', '--merges', range).map((sha) => ({ sha, holds: new Set(lines('rev-list', `${sha}^1..${sha}`)) }));
  const left = [...brought].filter((sha) => !undone.has(sha) && !merges.some((merge) => undone.has(merge.sha) && merge.holds.has(sha)));
  return [...new Set(left.map((sha) => merges.filter((merge) => merge.holds.has(sha)).at(-1)?.sha ?? sha))];
}

/**
 * Real work may carry a prototype's parts, never its history: a commit of the
 * branch, or a merge into it, that brings in a prototype's commits, and no later
 * one undoes. A squash leaves none to see. And work built from one says what it took.
 */
function prototypeHolds(where, effort, fields, text, tip, base) {
  if (base) {
    const left = prototypeCommits(where, base, tip);
    if (left.length) {
      throw new Stop(`${effort} carries a prototype's own history (${left.map((sha) => sha.slice(0, 9)).join(', ')}), and a prototype never merges: undo each of these, the newest first (git revert, with -m 1 for a merge), then bring in only the parts that meet an effort's standard, as files of your own commits`, { prototype_commits: left });
    }
  }
  if (builtOn(fields) && !/^\s*-\s+Taken from the prototype:\s*\S/im.test(section(bodyOf(text), 'Decisions') ?? '')) {
    throw new Stop(`${effort} is built from the prototype ${fields.prototype}, and its spec does not say what it took: under # Decisions, "- Taken from the prototype: <part>, <why it meets the standard>", a line each, or "nothing"`);
  }
}

// --- waits -------------------------------------------------------------------------------

/** The commit that brought an effort onto the base, as `{ id, subject }`, or null. */
function landingOf(where, effort, base) {
  const spec = `${where.aepRel}/efforts/${effort}/spec.md`;
  const first = (...how) => git(where.repo, ['log', '-1', '--first-parent', '-m', '--format=%h %s', ...how, base, '--', spec], { allowFail: true, quiet: true });
  // The stamp comes with the landing, however it was merged; the file alone may be from the branch's first commit.
  const said = first('--diff-filter=AM', '-Sstatus: implemented') || first('--diff-filter=A');
  const [, id, subject] = /^(\S+) (.*)$/.exec(said ?? '') ?? [];
  return id ? { id, subject } : null;
}

/**
 * Every open effort's wait, as facts. One whose thread has brought in all it
 * waited for is over and done with, whether or not anybody said so, and is not
 * listed: `taken` in the worktree's own history is the record.
 */
export function waitsIn(where, index = effortIndex(where), base = knownBase(where)) {
  const open = new Set(index.keys());
  const waits = waitsOn(scratchOf(where), { open, merged: new Set(landedEfforts(where, base, index)) });
  return waits.filter((wait) => {
    if (!wait.over) return true;
    const branch = branchOr(index, wait.effort);
    return !branch || !wait.landed.every((name) => {
      const landing = landingOf(where, name, base);
      return landing && git(where.repo, ['merge-base', '--is-ancestor', landing.id, branch], { allowFail: true }) !== null;
    });
  });
}

/** An effort's branch, or null where none or more than one holds it. */
function branchOr(index, effort) {
  try {
    return branchFrom(index, effort);
  } catch {
    return null;
  }
}

/** The files an effort changes, without what AEP writes for each effort or writes again on a merge. */
function changedBy(where, branch, base) {
  return (git(where.repo, ['diff', '--name-only', '--no-renames', `${base}...${branch}`, '--', '.', `:(exclude)${where.aepRel}/efforts`, `:(exclude)${where.aepRel}/index.md`, `:(exclude)${where.aepRel}/friction.md`], { allowFail: true }) ?? '')
    .split(/\r?\n/).filter(Boolean);
}

/** The files a merge of two commits would conflict in, as git itself merges them; null where this git cannot say. */
function conflictsOf(where, ours, theirs) {
  const run = spawnSync('git', ['merge-tree', '--write-tree', '--name-only', '--no-messages', ours, theirs], { cwd: where.repo, encoding: 'utf8', windowsHide: true });
  if (![0, 1].includes(run.status)) return null;
  return run.stdout.split(/\r?\n/).slice(1).filter((file) => file && file !== `${where.aepRel}/index.md`);
}

/** What two branches both change, and where they would conflict now. */
function overlapOf(where, a, b, base) {
  const near = nearTo(changedBy(where, a, base), changedBy(where, b, base));
  return { ...near, conflicts: near.shared.length ? conflictsOf(where, a, b) : [] };
}

/** Pairs of open efforts that are nearly the same work, which no order of landing makes cheap: `{ efforts, shared, of }`. */
export function nearPairs(repoDir, efforts) {
  return askingOnce(() => {
    const where = locate(path.join(repoDir, '.aep'));
    const base = knownBase(where);
    if (!base) return [];
    const each = efforts.filter((effort) => effort.branch).map((effort) => ({ name: effort.effort, on: effort.builds_on ?? [], waits: effort.wait?.for ?? [], files: changedBy(where, effort.branch, base) }));
    const out = [];
    for (const [at, a] of each.entries()) {
      for (const b of each.slice(at + 1)) {
        // One that builds on the other, or waits for it, is in order already.
        if ([a.on, a.waits].some((list) => list.includes(b.name)) || [b.on, b.waits].some((list) => list.includes(a.name))) continue;
        const { shared, near } = nearTo(a.files, b.files);
        if (near) out.push({ efforts: [a.name, b.name], shared, of: Math.min(a.files.length, b.files.length) });
      }
    }
    return out;
  });
}

const listOf = (value) => String(value ?? '').split(',').map((item) => item.trim()).filter(Boolean);
const some = (files, most = 6) => `${files.slice(0, most).join(', ')}${files.length > most ? ` and ${files.length - most} more` : ''}`;

/**
 * `aep wait <effort> --for <effort>[,<effort>] --needs "<what they give it>"
 * --then "<what it does once it has it>"`: the effort sleeps, and whoever lands
 * the last of them is told whom to wake and with which words. `--done` ends it
 * and says what came in; alone, it lists every wait here. A wait is for
 * something the other effort makes. That both change the same files is none:
 * whoever lands second merges.
 */
function wait(root, args) {
  const where = locate(root);
  const { flags, positional: [wanted] } = args;
  const base = fetchedBase(where);
  const index = effortIndex(where);
  const titleOf = (name) => specAt(where, name, branchOr(index, name) ?? base).title;
  if (!wanted && !flags.for && !flags.done) {
    const waits = waitsIn(where, index, base);
    return {
      waits, summary: waits.length ? waits.map((item) => `${item.effort} ${item.over ? `may go on: ${item.landed.join(', ')} landed` : `waits for ${[...item.left, ...item.gone].join(', ')}`}: ${item.needs}${halfHere(where, base, item.left)}`).join('; ') : 'no effort here waits for another',
    };
  }
  const { effort } = wanted && index.has(pickEffort([...index.keys()], wanted) ?? '') ? { effort: pickEffort([...index.keys()], wanted) } : effortHere(where, wanted, { usage: 'aep wait <effort> --for <effort> --needs "<what it gives>" --then "<what comes next>"' });
  const scratch = scratchOf(where);
  const known = readWait(scratch, effort);
  const cameIn = (names) => names.map((name) => {
    const landing = landingOf(where, name, base);
    const files = landing ? (git(where.repo, ['show', '--first-parent', '-m', '--format=', '--name-only', landing.id], { allowFail: true }) ?? '').split(/\r?\n/).filter(Boolean) : [];
    const mine = new Set(changedBy(where, branchFrom(index, effort), base));
    return { effort: name, title: titleOf(name), commit: landing?.id ?? null, subject: landing?.subject ?? null, both_change: files.filter((file) => mine.has(file)) };
  });
  if (flags.done) {
    if (!known) return { effort, state: 'none', summary: `${effort} waits for nothing` };
    const merged = landedEfforts(where, base, index);
    const landed = cameIn(known.for.filter((name) => merged.includes(name)));
    const left = known.for.filter((name) => !landed.some((item) => item.effort === name));
    endWait(scratch, effort);
    return {
      effort, state: 'over', needs: known.needs, then: known.then, landed, left,
      summary: `${effort} waits no longer${landed.length ? `: ${landed.map((item) => `${item.title} landed as ${item.commit}${item.both_change.length ? `, and both change ${some(item.both_change)}` : ''}`).join('; ')}` : ''}${left.length ? `; ${left.join(', ')} had not landed` : ''}. Next: ${known.then}`,
      next: landed.length ? `merge ${base} in, check that it gives "${known.needs}", then: ${known.then}` : known.then,
    };
  }
  const names = listOf(flags.for);
  const say = (value) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '');
  const [needs, then] = [say(flags.needs), say(flags.then)];
  if (!names.length || !needs || !then) throw new Stop('a wait says for whom, what they give it, and what comes next: aep wait <effort> --for <effort>[,<effort>] --needs "<what it gives>" --then "<what this effort does then>"');
  const merged = landedEfforts(where, base, index);
  const wantedFor = [...new Set(names.map((name) => {
    const found = pickEffort([...index.keys()], name) ?? pickEffort(merged, name);
    if (!found) throw new Stop(`no effort here is named ${name}, open or landed. A wait is for an effort that is open: aep status names them`);
    return found;
  }))];
  if (wantedFor.includes(effort)) throw new Stop(`${effort} cannot wait for itself`);
  const left = wantedFor.filter((name) => !merged.includes(name));
  const came = () => {
    endWait(scratch, effort);
    const landed = cameIn(wantedFor);
    return { effort, state: 'landed', landed, summary: `nothing to wait for: ${landed.map((item) => `${item.title} landed as ${item.commit}`).join('; ')}`, next: `merge ${base} in, then: ${then}` };
  };
  if (!left.length) return came();
  // The same wait asked for again keeps its start, so how long it has lasted stays true.
  const again = known && known.needs === needs && known.then === then && known.for.join() === wantedFor.join();
  // Two asked for at once must see each other, or both would wait for ever.
  withLock(where, () => {
    const circle = circleIn(waitsIn(where, index, base), effort, left);
    if (circle) {
      throw new Stop(`${circle.join(' waits for ')}, so none of them would ever go on. Break it: copy the piece one needs into it now, cut that part loose into an effort of its own that lands first, or do it after both as a follow-up`, { circle });
    }
    if (!again) writeWait(scratch, effort, { for: wantedFor, needs, then, at: new Date().toISOString() });
  });
  // One that landed meanwhile read the waits before this one was there, so nobody would wake it.
  askAgain();
  const since = landedEfforts(where, base, index);
  if (left.every((name) => since.includes(name))) return came();
  const branch = branchFrom(index, effort);
  const beside = left.map((name) => ({ effort: name, ...overlapOf(where, branch, branchFrom(index, name), base) })).filter((item) => item.shared.length);
  const overlaps = beside.map((item) => `${effort} and ${item.effort} both change ${some(item.shared)}; ${item.conflicts === null ? 'this git cannot say whether they conflict' : item.conflicts.length ? `as they are now they conflict in ${some(item.conflicts)}` : 'as they are now they merge cleanly'}`);
  return {
    effort, state: 'waiting', for: wantedFor, left, needs, then, already: Boolean(again), beside,
    summary: `${effort} waits for ${left.map(titleOf).join(', ')}: ${needs}${halfHere(where, base, left)}`,
    ...(overlaps.length ? { overlaps: `${overlaps.join('. ')}. That alone is no reason to wait: whoever lands second merges` } : {}),
    next: `do first whatever does not need it. Then end the turn, with no timer and no loop: landing ${left.length > 1 ? 'the last of them' : 'it'} prints the message that wakes this thread, and each heartbeat looks again`,
  };
}

/**
 * What a landing says of those who waited for it: each with the message that
 * wakes its thread, or with what it still waits for.
 */
function woken(where, effort) {
  const base = knownBase(where);
  const index = effortIndex(where);
  const wakes = waitsIn(where, index, base).filter((item) => item.landed.includes(effort)).map((item) => ({
    effort: item.effort, thread: specAt(where, item.effort, branchOr(index, item.effort) ?? base).title, landed: item.landed, left: item.left,
    ...(item.over ? { message: wakeMessage(where, item, base).message } : {}),
  }));
  return wakes.length ? wakes : null;
}

/** What wakes the thread of one whose wait is over: `plain`, and `message`, with its goal again where it had one. */
export function wakeMessage(where, item, base = knownBase(where)) {
  const landed = item.landed.map((name) => {
    const landing = landingOf(where, name, base);
    return `${specAt(where, name, base).title} has landed${landing ? ` as ${landing.id}` : ''}`;
  });
  const goal = goalAgain(path.join(aepIn(where.main, where), 'scratch'), item.effort);
  const plain = `${landed.join('; ')}. ${item.effort} waited for it, for: ${item.needs}. Run aep wait ${item.effort} --done, merge ${base} in, then: ${item.then}`;
  return { plain, message: goal ? `${goal} ${plain}` : plain };
}

/** Adds to a landing's outcome whom it wakes, and ends the landed effort's own wait. */
function withWakes(run) {
  return (root, args) => {
    const outcome = run(root, args);
    if (outcome?.state !== 'merged' && outcome?.closed !== 'merged') return outcome;
    const where = locate(root);
    endWait(scratchOf(where), outcome.effort);
    const wakes = woken(where, outcome.effort);
    if (!wakes) return outcome;
    const now = wakes.filter((item) => item.message);
    const later = wakes.filter((item) => !item.message);
    return {
      ...outcome, wakes,
      summary: [outcome.summary, now.length ? `${now.map((item) => item.thread).join(', ')} waited for this and may go on` : null, ...later.map((item) => `${item.thread} still waits for ${item.left.join(', ')}`)].filter(Boolean).join('; '),
      ...(now.length ? { next: [outcome.next, 'send each thread in wakes its message, word for word (T3: t3_thread_send); where you cannot reach one, put it in your report'].filter(Boolean).join('; ') } : {}),
    };
  };
}

// --- land --------------------------------------------------------------------------------

const PR_FIELDS = 'number,url,state,isDraft,reviewDecision,baseRefName,baseRefOid,headRefOid,mergeable,mergeStateStatus,body';
const WAIT_FOR_CHECKS = 'wait for the checks (T3: watch_pull_request and end the turn; elsewhere gh pr checks --watch), then land again';

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function lastLines(text) {
  return String(text ?? '').trim().split(/\r?\n/).slice(-3).join(' ');
}

/** A vision's name as `vision:` may give it: a bare slug, nothing that walks a path. */
export const VISION_SLUG = /^[a-z0-9][a-z0-9-]*$/;

/** An effort spec anywhere in a tree, the set the guard counts for a grant. */
const EFFORT_SPEC = /(^|\/)\.aep\/efforts\/[^/]+\/spec\.md$/;

/**
 * What one effort spec grants: `merge: auto`, `bypass: allowed` and `allow:
 * [stack]`, in the spec itself or in the vision file it names, read on disk in
 * the main checkout. Each answer names where it came from, or is null.
 */
function grantsFor(where, fields) {
  const allows = (own) => [].concat(own.allow ?? []).map(String).includes('stack');
  const grant = {
    merge: fields.merge === 'auto' ? 'spec' : null,
    bypass: fields.bypass === 'allowed' ? 'spec' : null,
    product: fields.product === 'effort' ? 'spec' : null,
    stack: allows(fields) ? 'spec' : null,
  };
  // An answer of the effort's own is the human's last word on it, the stricter one too.
  const vision = fields.grants !== 'own' && typeof fields.vision === 'string' && VISION_SLUG.test(fields.vision) ? fields.vision : null;
  const file = vision ? path.join(aepIn(where.main, where), 'visions', `${vision}.md`) : null;
  if (file && fs.existsSync(file)) {
    let own = {};
    try {
      own = readArtifact(file).fields;
    } catch {
      own = {};
    }
    if (!grant.merge && own.merge === 'auto') grant.merge = `vision ${vision}`;
    if (!grant.bypass && own.bypass === 'allowed') grant.bypass = `vision ${vision}`;
    if (!grant.product && own.product === 'vision') grant.product = `vision ${vision}`;
    if (!grant.stack && allows(own)) grant.stack = `vision ${vision}`;
  }
  return grant;
}

/**
 * What the grants let an effort do without asking, in words for its agent, or
 * null where the human said nothing. An act `allow:` names is its own.
 */
function mayWords(where, fields) {
  const grant = grantsFor(where, fields);
  const above = fields.grants !== 'own' && typeof fields.vision === 'string' && VISION_SLUG.test(fields.vision) ? path.join(aepIn(where.main, where), 'visions', `${fields.vision}.md`) : null;
  const allowed = [fields, above && fs.existsSync(above) ? readArtifact(above).fields : {}].flatMap((own) => [].concat(own.allow ?? []).map(String));
  const from = [...new Set([grant.merge, grant.bypass, grant.product].filter(Boolean))].map((one) => (one === 'spec' ? 'its spec' : one));
  const can = [
    grant.merge ? 'merge once the required checks pass' : null,
    grant.merge && grant.bypass ? 'merge past a check that cannot run' : null,
    grant.product ? 'make the small product decisions inside its goal, each recorded' : null,
    ...Object.keys(ACTS).filter((act) => allowed.includes(act)).map((act) => ACTS[act]),
  ].filter(Boolean);
  return can.length ? `${can.join('; ')} (the human's yes, from ${from.join(' and ') || 'allow:'})` : null;
}

/**
 * The grants a pull request carries, read at its own commits as the guard reads
 * them: the effort specs it changes between its base and its pinned head. A
 * spec it modifies or deletes (a rename is both) grants nothing; it must add
 * at least one; and every spec it adds must grant, each through its own fields
 * or its vision's. `{ merge, bypass, reason }`: the sources, or null with why.
 */
function pullRequestGrants(where, remote, baseOid, headOid) {
  const none = (reason) => ({ merge: null, bypass: null, reason });
  const known = (oid) => typeof oid === 'string' && /^[0-9a-f]{7,64}$/i.test(oid)
    && git(where.repo, ['cat-file', '-e', `${oid}^{commit}`], { allowFail: true }) !== null;
  for (const oid of [baseOid, headOid]) {
    if (!known(oid) && remote && typeof oid === 'string' && /^[0-9a-f]{7,64}$/i.test(oid)) {
      git(where.repo, ['fetch', '--quiet', remote, oid], { allowFail: true, quiet: true, timeout: 60000 });
    }
    if (!known(oid)) return none(`the pull request's commit ${String(oid).slice(0, 7)} is not in this clone, so its grant cannot be read`);
  }
  // Every effort spec the pull request touches, at any depth, as the guard counts them.
  const out = git(where.repo, ['diff', '--name-status', '-z', '--no-renames', `${baseOid}...${headOid}`], { allowFail: true });
  if (out === null) return none('git could not compare the base and head of the pull request');
  const parts = out.split('\0').filter(Boolean);
  const added = [];
  for (let i = 0; i + 1 < parts.length; i += 2) {
    const [status, file] = [parts[i], parts[i + 1]];
    if (!EFFORT_SPEC.test(file)) continue;
    if (status !== 'A') return none(`it ${status === 'D' ? 'deletes' : 'changes'} the effort spec ${file}, so no spec in it grants`);
    added.push(file);
  }
  if (added.length === 0) return none('it adds no effort spec, so nothing in it grants');
  const sources = { merge: new Set(), bypass: new Set() };
  const missing = { merge: [], bypass: [] };
  for (const file of added) {
    const grant = grantsFor(where, frontmatterOf(showAt(where.repo, headOid, file)));
    for (const kind of ['merge', 'bypass']) {
      if (grant[kind]) sources[kind].add(grant[kind]);
      else missing[kind].push(file);
    }
  }
  const answer = (kind) => (missing[kind].length === 0 ? [...sources[kind]].sort().join(', ') : null);
  const reason = missing.merge.length
    ? `${missing.merge.join(', ')} grants no merge: auto, nor does a vision it names`
    : missing.bypass.length ? `${missing.bypass.join(', ')} says no bypass: allowed, nor does a vision it names` : null;
  return { merge: answer('merge'), bypass: answer('bypass'), reason };
}

/** The pull request a branch or number names: `{ pr }`, `{ none }`, or `{ error }`. */
function pullRequest(where, which) {
  const answer = forge(where.repo, ['pr', 'view', String(which), '--json', PR_FIELDS]);
  const pr = answer.ok ? parseJson(answer.stdout) : null;
  if (pr && typeof pr === 'object') return { pr };
  if (answer.missing) return { error: 'gh is not installed. Install it and sign in (gh auth login), or land by hand' };
  if (/no (open )?pull requests? found/i.test(`${answer.stderr} ${answer.stdout}`)) return { none: true };
  return { error: `gh pr view ${which} failed: ${lastLines(answer.stderr || answer.stdout || answer.error)}` };
}

/** The head the forge shows of a pull request: `tip` as soon as it does, since it is a moment behind a push, else what it still shows. */
function headSeen(where, number, tip, shown = pullRequest(where, number).pr?.headRefOid) {
  let seen = shown;
  for (let tries = 0; seen !== tip && tries < 6; tries += 1) {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1500);
    askAgain();
    seen = pullRequest(where, number).pr?.headRefOid ?? seen;
  }
  return seen;
}

/** The pull request's required checks, or all of them: `{ list }` (empty where there are none), or `{ error }`. */
function checksOn(where, number, { all = false } = {}) {
  // gh exits 8 while checks are pending and 1 when one failed, printing the JSON either way.
  const answer = forge(where.repo, ['pr', 'checks', String(number), ...(all ? [] : ['--required']), '--json', 'name,state,bucket,link,description']);
  const list = parseJson(answer.stdout);
  if (Array.isArray(list)) return { list };
  if (/no (required )?checks reported/i.test(`${answer.stderr} ${answer.stdout}`)) return { list: [] };
  return { error: `gh pr checks ${number} failed: ${lastLines(answer.stderr || answer.stdout || answer.error)}` };
}

/**
 * Which of these checks failed because the forge never started them for want of
 * credit, by its own word on each: an Actions job of this repository that failed
 * with no step run, and an annotation saying payments or the spending limit
 * stopped it. Anything else, one it cannot read included, is a check that failed.
 */
function neverStarted(where, pr, list) {
  const [, host, slug] = /^https:\/\/([^/]+)\/([^/]+\/[^/]+)\/pull\//.exec(pr.url ?? '') ?? [];
  if (!slug) return [];
  return list.filter((check) => ['fail', 'cancel'].includes(check.bucket)).filter((check) => {
    const [, at, of, job] = /^https:\/\/([^/]+)\/([^/]+\/[^/]+)\/actions\/runs\/\d+\/job\/(\d+)/.exec(check.link ?? '') ?? [];
    if (!job || at !== host || of.toLowerCase() !== slug.toLowerCase()) return false;
    const ask = (what) => {
      const answer = forge(where.repo, ['api', '--hostname', host, `repos/${slug}/${what}`]);
      return answer.ok ? parseJson(answer.stdout) : null;
    };
    const ran = ask(`actions/jobs/${job}`);
    if (ran?.conclusion !== 'failure' || !Array.isArray(ran.steps) || ran.steps.length > 0) return false;
    const notes = ask(`check-runs/${job}/annotations`);
    return Array.isArray(notes) && notes.some((note) => /was not started because/i.test(note?.message ?? '') && /payments have failed|spending limit/i.test(note.message));
  });
}

/** The rules of a pull request's base branch, and the branch itself with its older protection; null for each the forge does not say. */
function rulesOf(where, pr) {
  const [, host, slug] = /^https:\/\/([^/]+)\/([^/]+\/[^/]+)\/pull\//.exec(pr.url ?? '') ?? [];
  const ask = (what) => {
    const answer = slug ? forge(where.repo, ['api', '--hostname', host, `repos/${slug}/${what}`]) : { ok: false };
    return answer.ok ? parseJson(answer.stdout) : null;
  };
  return { rules: ask(`rules/branches/${pr.baseRefName}?per_page=100`), branch: ask(`branches/${pr.baseRefName}`) };
}

/**
 * Whether one more push can cost a pull request nothing: no review counts here,
 * which a push could take back, and the base's rules can be read and are all of
 * a kind known to require no check, one that has not reported yet included.
 */
function pushIsFree(where, pr) {
  if (pr.reviewDecision) return false;
  const { rules, branch } = rulesOf(where, pr);
  return Array.isArray(rules) && Boolean(branch) && !branch.protection?.enabled && rules.every((rule) => rule?.type !== 'required_status_checks' && MET.includes(rule?.type));
}

/** What land itself writes under `# Decisions`, and how it is known again. */
const PASSED_HERE = 'the repository\'s own gate passed here on what lands';
const NO_GATE = 'this repository sets no gate:, so nothing ran in their place';
const LAND_NOTES = {
  bypass: '- Merged past the repository\'s rules: ',
  unstarted: '- Merged without checks GitHub never started, being out of credit, none of them required: ',
};

/**
 * Takes back a note that a run of land wrote and was stopped before it
 * committed, so that the next run is not held up by it and writes its own. Only
 * where the file is, to the letter, the commit with that one line put in, in
 * land's own words or the reason this run gives, and nothing is staged: anything
 * else may be somebody's.
 */
function undoCutShort(surface, specRel, why) {
  const file = path.join(surface, specRel);
  const kept = git(surface, ['show', `HEAD:${specRel}`], { allowFail: true });
  if (kept === null || !fs.existsSync(file) || git(surface, ['diff', '--cached', '--name-only', '--', specRel], { allowFail: true }) !== '') return;
  const plain = (text) => text.replace(/\r\n/g, '\n').trim();
  const now = plain(fs.readFileSync(file, 'utf8'));
  const own = now.split('\n').filter((line) => (line.startsWith(LAND_NOTES.unstarted) && [PASSED_HERE, NO_GATE].some((end) => line.endsWith(`; ${end}`)))
    || (line.startsWith(`${LAND_NOTES.bypass}GitHub never started `) && line.endsWith(`, being out of credit; ${PASSED_HERE}`))
    || (why && line === `${LAND_NOTES.bypass}${why}`));
  if (now !== plain(kept) && own.some((line) => plain(withLine(`${plain(kept)}\n`, 'Decisions', line)) === now)) git(surface, ['checkout', '--quiet', 'HEAD', '--', specRel]);
}

/** The rules a squash merge of a green pull request meets by itself. */
const MET = ['required_status_checks', 'pull_request', 'deletion', 'non_fast_forward', 'required_linear_history', 'creation'];

/**
 * What else stands between a pull request and its merge beside the checks that
 * were never started, or null. A bypass passes every rule at once, so where
 * anything else asks for a person, or cannot be read, a script does not use it.
 */
function alsoInTheWay(where, pr, list) {
  if (['REVIEW_REQUIRED', 'CHANGES_REQUESTED'].includes(pr.reviewDecision)) return 'a person\'s review is still wanted';
  const { rules, branch } = rulesOf(where, pr);
  if (!Array.isArray(rules) || !branch) return `the rules of ${pr.baseRefName} could not be read`;
  if (branch.protection?.enabled) return `${pr.baseRefName} has branch protection, which says less than a ruleset of what it wants`;
  const odd = rules.filter((rule) => !MET.includes(rule?.type) || rule.parameters?.required_review_thread_resolution
    // The note of why is itself a push, which takes such an approval back.
    || rule.parameters?.require_last_push_approval || (rule.parameters?.dismiss_stale_reviews_on_push && rule.parameters.required_approving_review_count > 0));
  if (odd.length) return `${pr.baseRefName} has another rule: ${odd.map((rule) => rule?.type).join(', ')}`;
  const silent = rules.flatMap((rule) => rule.parameters?.required_status_checks ?? []).map((check) => check.context).filter((name) => !list.some((check) => check.name === name));
  return silent.length ? `${silent.join(', ')} ${silent.length === 1 ? 'has' : 'have'} not reported yet` : null;
}

/**
 * Merges what the branch lacks into it, in its surface, where it is behind;
 * null where it is not. A conflict is undone, never left half-merged.
 */
function bringUpToDate(where, index, effort, branch, fields, surfaceOf) {
  const behind = behindBase(where, index, fields, branch);
  if (!behind) return null;
  const surface = surfaceOf();
  try {
    git(surface, ['merge', '--quiet', '--no-edit', behind]);
  } catch (error) {
    if (!(error instanceof Stop)) throw error;
    const merging = git(surface, ['rev-parse', '--quiet', '--verify', 'MERGE_HEAD'], { allowFail: true }) !== null;
    if (!merging) throw new Stop(`merging ${behind} into ${branch} failed: ${error.message}. Clear what git names, then land again`, { behind });
    const indexed = `${where.aepRel}/index.md`;
    const all = (git(surface, ['diff', '--name-only', '--diff-filter=U'], { allowFail: true }) ?? '').split(/\r?\n/).filter(Boolean);
    const conflicts = all.filter((file) => file !== indexed);
    // The index is written from the files, so where it alone conflicts it is written again, and nobody settles it by hand.
    if (all.length && !conflicts.length) {
      try {
        writeIndex(aepIn(surface, where));
        git(surface, ['add', '--', indexed]);
        git(surface, ['commit', '--quiet', '--no-edit', '--cleanup=strip']);
      } catch (failed) {
        git(surface, ['merge', '--abort'], { allowFail: true });
        throw new Stop(`merging ${behind} into ${branch} conflicted in ${indexed} alone, and committing it written again failed: ${failed.message}. The merge was undone: clear what git names, then land again`, { behind });
      }
      return updatedBy(where, { effort, branch, behind, surface });
    }
    git(surface, ['merge', '--abort'], { allowFail: true });
    return {
      effort, state: 'conflicts', branch, behind, conflicts, surface,
      summary: `${branch} is behind ${behind}, and merging it in conflicts${conflicts.length ? ` in ${conflicts.join(', ')}` : ''}; the merge was undone`,
      next: `merge ${behind} in (git merge ${behind}), resolve per ${where.aepRel}/skills/effort/landing.md, commit, land again`,
    };
  }
  return updatedBy(where, { effort, branch, behind, surface });
}

const updatedBy = (where, { effort, branch, behind, surface }) => ({
  effort, state: 'updated', branch, behind, surface, head: git(surface, ['rev-parse', 'HEAD']),
  summary: `merged ${behind} into ${branch}`,
  next: 'run the effort\'s checks again, then land again',
});

/** Pushes a branch to the primary remote: no force, no upstream change. The remote, or null where there is none. */
function pushBranch(where, branch) {
  const remote = primaryRemote(where.repo);
  if (!remote) return null;
  git(where.repo, ['push', '--quiet', remote, `refs/heads/${branch}:refs/heads/${branch}`], { quiet: true, timeout: 120000 });
  return remote;
}

/** A tidy's outcome as land reports it, saying how to finish a removal this run could not make. */
function mergedOutcome(tidied, extra = {}) {
  const here = tidied.kept.find((item) => item.surface && standing(item.surface));
  return {
    ...tidied, state: 'merged', ...extra,
    ...(here ? { next: `run aep close ${tidied.effort} from the main checkout: it removes ${here.surface}` } : {}),
  };
}

/**
 * Takes an effort from branch to merged, one step per run, stopping at the
 * first step not done: merged already (tidy), behind its base (merge it in),
 * not closed (close), push, the pull request (ready), the grant, mergeability,
 * the required checks, a bypass's record, and the merge with the head pinned.
 */
// --- review -----------------------------------------------------------------------

/** Review rounds a build allows. */
const REVIEW_ROUNDS = 2;

/**
 * What a spec asks for, without its records: the outcome, constraints, out of
 * scope and the words of each check, never a tick, its evidence, the decisions
 * or the frontmatter. A change here is a change to the spec itself.
 */
function specCore(text) {
  const body = bodyOf(text);
  const words = (heading) => (section(body, heading) ?? '').replace(/\s+/g, ' ').trim();
  const checks = (section(body, 'Checks') ?? '').split(/\r?\n/)
    .filter((line) => /^\s*-\s*\[[ xX]\]/.test(line))
    .map((line) => ({ ticked: /^\s*-\s*\[[xX]\]/.test(line), text: line.replace(/^\s*-\s*\[[ xX]\]\s*/, '').trim() }));
  return { words: [words('Outcome'), words('Constraints'), words('Out of scope')], checks };
}

/**
 * Whether two specs ask for the same thing. A tick appends `: ` and its
 * evidence to a check's words, so a ticked check that is the other's words and
 * then its evidence reads as unchanged; any other edit to its words, widening
 * or narrowing it, is a change.
 */
function sameSpec(a, b) {
  const [x, y] = [specCore(a), specCore(b)];
  return JSON.stringify(x.words) === JSON.stringify(y.words) && x.checks.length === y.checks.length
    && x.checks.every((check, i) => sameCheck(check, y.checks[i]));
}

/**
 * One check read the same: the words each could have, the whole text and, for
 * a ticked check, the text before each `: ` (where its evidence may start),
 * share one reading.
 */
function sameCheck(a, b) {
  const readings = (check) => {
    const out = new Set([check.text]);
    if (check.ticked) for (const match of check.text.matchAll(/\s*:\s/g)) out.add(check.text.slice(0, match.index));
    return out;
  };
  const theirs = readings(b);
  return [...readings(a)].some((words) => theirs.has(words));
}

/** A spec's text without the review record, to tell a record-only commit from work. */
const unrecorded = (text) => String(text ?? '').replace(/^(reviewed|rounds):.*\r?\n/gm, '');

/**
 * `aep review <effort> [--whole]`: starts one review round and records it.
 * Build 1's first round reads the whole branch; every other round reads only
 * what changed since the head the last round read (`reviewed:`), unless the
 * human asked for the whole (`--whole`). A build allows two rounds; a raised
 * `build:` restarts the count only where the spec itself changed. Records
 * `reviewed:` and `rounds:` in the spec, committed, and prints the range.
 */
function review(root, args) {
  const where = locate(root);
  const settings = readSettings(root);
  const [wanted] = args.positional;
  if (!wanted) throw new Stop('usage: aep review <effort> [--whole]');
  const index = effortIndex(where);
  const effort = pickEffort([...index.keys()], wanted);
  if (!effort) throw new Stop(`no branch holds an effort named ${wanted}`);
  const branch = branchFrom(index, effort);
  const holder = holderOf(where, branch);
  if (holder && same(holder.path, where.main)) throw heldByMain(where, effort, branch);
  const tree = holder ? holder.path : reenter(where, settings, effort, branch).surface;
  const specRel = `${where.aepRel}/efforts/${effort}/spec.md`;
  if (git(tree, ['status', '--porcelain', '--', '.'])) {
    throw new Stop(`${tree} has uncommitted changes. Commit them first: a round reviews committed work`);
  }
  const head = git(tree, ['rev-parse', 'HEAD']);
  const text = showAt(where.repo, head, specRel);
  if (text === null) throw new Stop(`${effort} has no committed spec at ${specRel}`);
  const fields = frontmatterOf(text);
  const build = Number(fields.build ?? 1);
  const recorded = typeof fields.reviewed === 'string' && /^[0-9a-f]{7,40}$/i.test(fields.reviewed) ? fields.reviewed : null;
  const last = recorded && git(where.repo, ['merge-base', '--is-ancestor', recorded, head], { allowFail: true }) !== null ? recorded : null;
  // A rebase or squash leaves the reviewed head out of the branch's history;
  // the commit that recorded it still holds the spec as it was, so the
  // budget is counted from there and never resets.
  const recordCommit = recorded && !last
    ? (git(where.repo, ['log', '-1', '--format=%H', '-S', `reviewed: ${recorded}`, head, '--', specRel], { allowFail: true }) || null) : null;
  const then = last ? showAt(where.repo, last, specRel) : recordCommit ? showAt(where.repo, recordCommit, specRel) : null;
  const thenBuild = then ? Number(frontmatterOf(then).build ?? 1) : null;
  let round;
  if (!then) round = 1;
  else if (build > thenBuild) {
    if (build > thenBuild + 1) {
      throw new Stop(`${effort} raised build: from ${thenBuild} to ${build} with no review between them. A spec change before a build's review starts joins that build, so rounds never stack: set build: ${thenBuild + 1}`, { reviewed: recorded, build, allowed: thenBuild + 1 });
    }
    if (sameSpec(then, text)) {
      throw new Stop(`${effort} raised build: to ${build}, but its outcome, constraints, checks and out of scope read as they did at ${recorded.slice(0, 12)}, the head last reviewed. Only a change to the spec itself buys a fresh pair of rounds`, { reviewed: recorded, build });
    }
    round = 1;
  } else round = Number(fields.rounds ?? 0) + 1;
  if (round > REVIEW_ROUNDS) {
    throw new Stop(`${effort} spent its ${REVIEW_ROUNDS} review rounds in build ${build}. Fix what the last round found and land; or, where the spec itself changed, raise build: and review the change`, { rounds: round - 1, build });
  }
  // The effort's base: the open branch it builds on, else the default branch.
  let base = null;
  try {
    base = dependencies(where, index, fields['builds-on'] ?? []).find((need) => need.state === 'open')?.branch ?? null;
  } catch {
    base = null;
  }
  base ??= fetchedBase(where) ?? resolveBase(where.repo);

  // The range: the whole branch from its base, or the delta since the last round.
  const whole = Boolean(args.flags.whole) || !last;
  let from;
  if (whole) {
    from = base ? git(where.repo, ['merge-base', base, head], { allowFail: true }) : null;
    if (!from) throw new Stop(`no merge base between ${effort} and its base, so the whole branch has no range`);
  } else from = last;
  // The base merged in since the last round is not this change: the delta is
  // read against the last reviewed head with the base merged into it. Only a
  // merge of two parents whose other parent the base holds counts; anything
  // else merged in (another branch, a pull of this one) stays in the delta.
  let against = from;
  let merged = null;
  if (!whole && base) {
    const merges = (git(where.repo, ['rev-list', '--first-parent', '--merges', '--parents', `${last}..${head}`], { allowFail: true }) ?? '')
      .split(/\r?\n/).filter(Boolean).map((line) => line.split(' '));
    const fromBase = merges.find((parents) => parents.length === 3
      && git(where.repo, ['merge-base', '--is-ancestor', parents[2], base], { allowFail: true }) !== null);
    if (fromBase) {
      // A conflicted merge still writes its tree, markers and all, so the
      // resolution shows in the delta.
      const run = spawnSync('git', ['merge-tree', '--write-tree', last, fromBase[2]], { cwd: where.repo, encoding: 'utf8', windowsHide: true });
      const written = String(run.stdout ?? '').split(/\r?\n/)[0];
      if ((run.status === 0 || run.status === 1) && /^[0-9a-f]{40,64}$/.test(written)) {
        against = written;
        merged = fromBase[2];
      }
    }
  }
  // A round asked for whole reads the whole branch, changed since or not;
  // otherwise a round with nothing but the record (and the base) since spends nothing.
  if (last && !args.flags.whole) {
    const touched = (git(where.repo, ['diff', '--name-only', against, head], { allowFail: true }) ?? '').split(/\r?\n/).filter(Boolean);
    if (touched.every((file) => file === specRel) && unrecorded(showAt(where.repo, last, specRel)) === unrecorded(text)) {
      throw new Stop(`nothing changed since ${last.slice(0, 12)}, the head last reviewed, but the review record${merged ? ' and the base merged in' : ''}`, { reviewed: last });
    }
  }

  // The repository's own pages on what changed: a machine lists them, and who made the change says which still hold.
  const pages = pagesOn(aepIn(tree, where), (git(where.repo, ['diff', '--name-only', against, head], { allowFail: true }) ?? '').split(/\r?\n/).filter(Boolean));
  const file = path.join(aepIn(tree, where), 'efforts', effort, 'spec.md');
  let next = setField(fs.readFileSync(file, 'utf8'), 'reviewed', head);
  next = setField(next, 'rounds', String(round));
  fs.writeFileSync(file, next, 'utf8');
  git(tree, ['commit', '--quiet', '--only', '-m', `docs(${effort}): review round ${round} of build ${build}`, '--', specRel]);
  const scope = whole ? 'whole' : 'delta';
  const spoken = pages.length ? `${pages.join(', ')} speak${pages.length > 1 ? '' : 's'} of what changed` : '';
  const diff = whole ? `git diff ${from}...${head}` : against !== from ? `git diff ${against} ${head}` : `git diff ${from}..${head}`;
  return {
    effort, thread: nameOf({ effort, title: readSpec(path.join(aepIn(tree, where), 'efforts', effort)).fields.title }), build, round, of: REVIEW_ROUNDS, scope, from, to: head, diff,
    ...(against !== from ? { base_merged: merged } : {}),
    adversarial: round === REVIEW_ROUNDS,
    ...(pages.length ? { pages } : {}),
    brief: (whole
      ? `review the whole branch against the spec: ${diff}`
      : `review only what changed since the last round read ${from.slice(0, 12)}: ${diff}${against !== from ? ` (the base merged in since, ${merged.slice(0, 12)}, is left out)` : ''}; the rest was reviewed, so judge it only where this change reaches it`) + (spoken ? `. ${spoken}: report what in them is no longer true` : ''),
    summary: `review round ${round} of ${REVIEW_ROUNDS} in build ${build}, ${scope === 'whole' ? 'the whole branch' : `the delta since ${from.slice(0, 12)}`}: ${diff}${spoken ? `. ${spoken}: correct or delete what is no longer true, and only that` : ''}`,
  };
}

function land(root, args) {
  const where = locate(root);
  const settings = readSettings(root);
  const [wanted] = args.positional;
  if (!wanted) throw new Stop('usage: aep land <effort> [--bypass <why>]');
  let why = typeof args.flags.bypass === 'string' ? args.flags.bypass.replace(/\s+/g, ' ').trim() : null;
  if (args.flags.bypass !== undefined && !why) throw new Stop('--bypass needs a reason');

  // Merged already: what is left of it locally goes.
  const upstream = fetchedBase(where);
  const tidied = tidyMerged(where, wanted);
  if (tidied) return mergedOutcome(tidied);
  const index = effortIndex(where);
  const effort = pickEffort([...index.keys()], wanted);
  if (!effort) {
    const done = pickEffort(mergedEfforts(where, upstream), wanted);
    if (done) return { effort: done, state: 'merged', branch: null, summary: `${done} has merged into ${upstream}; nothing is left to tidy` };
    throw new Stop(`no branch holds an effort named ${wanted}`);
  }
  const branch = branchFrom(index, effort);
  let holder = holderOf(where, branch);
  if (holder && same(holder.path, where.main)) throw heldByMain(where, effort, branch);
  const surfaceOf = () => {
    if (!holder) holder = { path: reenter(where, settings, effort, branch).surface };
    return holder.path;
  };
  const specRel = `${where.aepRel}/efforts/${effort}/spec.md`;
  const committed = () => frontmatterOf(showAt(where.repo, branch, specRel));
  const out = (state, fields) => ({ effort, thread: nameOf({ effort, title: committed().title }), state, branch, ...fields });
  const stopped = (reason, next, fields = {}) => out('stopped', { ...fields, stop: reason, summary: `stopped: ${reason}`, next });

  // Two review rounds per build: a third round's head never lands until the
  // spec itself changes and raises build:, which restarts the count.
  const spent = Number(committed().rounds ?? 0);
  if (spent > REVIEW_ROUNDS) {
    throw new Stop(`${effort} records rounds: ${spent} in build ${Number(committed().build ?? 1)}, past the ${REVIEW_ROUNDS} review rounds a build allows. Land the head the last allowed round reviewed, or change the spec itself, raise build:, and review the change with aep review`, { rounds: spent });
  }

  // Up to date with its base: merged in here, and checked again before landing.
  const updated = bringUpToDate(where, index, effort, branch, committed(), surfaceOf);
  if (updated) return updated;

  // Closed: close refuses unticked checks and dirt, and commits the stamp.
  let closed = null;
  if (committed().status !== 'implemented') {
    surfaceOf();
    const result = close(root, { positional: [effort], flags: {} }, { keep: true });
    closed = { commit: result.commit ?? null, checks: result.checks ?? null };
  } else {
    // A fix after the close may have left something too.
    const { left } = footprintOf(scratchOf(where), effort, [...new Set([surfaceFor(where, effort), ...(holder ? [holder.path] : [])])], fenceOf(where));
    if (left.length) throw new Stop(unanswered(effort, left), { left });
  }
  prototypeHolds(where, effort, committed(), showAt(where.repo, branch, specRel) ?? '', branch, stackedOn(where, index, committed()) ?? knownBase(where));
  // A close already done may be older than the branch: a base merged in since,
  // a review fix. The gate answers for the head that lands, and costs nothing
  // where it has passed on this tree.
  const asked = gateOf(where).command;
  if (holder) undoCutShort(holder.path, specRel, why);
  if (asked) {
    const remembered = gateRemembered(where, effort, gateKeys(where, effort, asked, { tree: where.repo, ref: branch }), true);
    // The worktree is what gets judged and the branch's tip is what lands: an
    // uncommitted change, setup's in a worktree made here included, could pass
    // and leave a broken commit to land.
    const surface = remembered ? holder?.path : surfaceOf();
    const dirty = surface ? surfaceDirt(where, effort, surface) : [];
    if (dirty.length) throw new Stop(`${effort} has uncommitted changes in ${surface}, so the gate cannot answer for what lands: ${dirty.join(', ')}. Commit or remove them, then land again`, { dirty });
    if (!remembered) {
      const gated = gateRun(where, { effort, surface, exact: true });
      if (gated.state === 'failed') throw gateStop(effort, gated);
    }
  }
  // The same for the long tests: work done after the close is work they have not seen.
  longHolds(where, effort, index);

  // With no tracker nothing leaves the clone: pushing is the human's too.
  if (settings.tracker === 'none') {
    return out('ready', { ...(closed ? { closed } : {}), summary: `${effort} is closed on ${branch}; with tracker: none nothing is pushed, and the human merges the branch`, next: `report that ${branch} is ready for the human to merge` });
  }

  let remote;
  try {
    remote = pushBranch(where, branch);
  } catch (error) {
    if (!(error instanceof Stop)) throw error;
    return stopped(`pushing ${branch} was refused: ${error.message}`, 'fetch the remote branch, merge it in, run the checks again, then land again', { closed });
  }

  if (settings.tracker !== 'github') {
    return stopped(`land drives GitHub pull requests only, and the tracker is ${settings.tracker}`, `land by hand: the steps without aep land in ${where.aepRel}/skills/effort/landing.md`, { closed, remote });
  }
  const view = pullRequest(where, branch);
  if (view.error) return stopped(view.error, 'fix what gh names, then land again', { closed });
  if (view.none) return stopped(`no pull request is open for ${branch}`, `open the pull request first, from ${where.aepRel}/templates/pull-request.template.md, then land again`, { closed });
  const pr = view.pr;
  const about = (fields = {}) => ({ pr: pr.number, url: pr.url, head: pr.headRefOid, ...(closed ? { closed } : {}), ...fields });
  if (pr.state === 'MERGED') {
    fetchedBase(where, { again: true });
    const after = tidyMerged(where, effort);
    return after ? mergedOutcome(after, about()) : out('merged', about({ summary: `pull request #${pr.number} has merged; the fetched base does not show it yet: land again to tidy` }));
  }
  if (pr.state === 'CLOSED') return stopped(`pull request #${pr.number} is closed`, 'reopen it, or open a new one, then land again', about());
  // The body ends with the fold, written here from the spec, never by hand.
  const body = String(pr.body ?? '');
  const folded = rewrittenBody(body, renderFold(foldValues(where, effort, { bypass: why, index })), visionSlugs(where));
  let rewrote = false;
  if (folded.trim() !== body.trim()) {
    rewrote = true;
    const edit = forge(where.repo, ['pr', 'edit', String(pr.number), '--body-file', '-'], { input: folded });
    if (!edit.ok) return stopped(`gh pr edit ${pr.number} failed while writing the AEP fold: ${lastLines(edit.stderr || edit.stdout || edit.error)}`, 'fix what gh names, then land again', about());
  }
  if (pr.isDraft) {
    const ready = forge(where.repo, ['pr', 'ready', String(pr.number)]);
    if (!ready.ok) return stopped(`gh pr ready ${pr.number} failed: ${lastLines(ready.stderr || ready.stdout || ready.error)}`, 'fix what gh names, then land again', about());
    pr.isDraft = false;
  }

  // What was pushed is what the forge must be judging; it takes a moment to see a push.
  let tip = git(where.repo, ['rev-parse', branch]);
  if (remote) pr.headRefOid = headSeen(where, pr.number, tip, pr.headRefOid);
  if (remote && pr.headRefOid !== tip) {
    return out('waiting', about({ summary: `the forge still shows ${String(pr.headRefOid).slice(0, 7)} as the head of #${pr.number}, not the pushed ${tip.slice(0, 7)}`, next: 'land again in a moment' }));
  }

  // The grant is read as the guard reads it: from the specs this pull request adds.
  let grant = pullRequestGrants(where, remote, pr.baseRefOid, tip);
  if (!grant.merge) {
    return out('ready', about({ grant, summary: `pull request #${pr.number} is ready for the human to merge: ${grant.reason}`, next: 'report it ready; the human merges' }));
  }
  if (why && !grant.bypass) {
    return stopped(`--bypass is not granted: ${grant.reason}`, 'land without --bypass, or record the need under # Needs you and ask the human', about({ grant }));
  }

  // Not mergeable as it stands: the base moved on, or the forge sees a conflict.
  if (['BEHIND', 'DIRTY'].includes(pr.mergeStateStatus) || pr.mergeable === 'CONFLICTING') {
    fetchedBase(where, { again: true });
    const again = bringUpToDate(where, index, effort, branch, committed(), surfaceOf);
    if (again) return { ...again, pr: pr.number, url: pr.url };
    return stopped(`the forge says #${pr.number} is ${pr.mergeStateStatus}${pr.mergeable === 'CONFLICTING' ? ' and conflicting' : ''}, and ${branch} already carries ${upstream} as git sees it`, 'check the pull request\'s base branch, then land again', about({ grant }));
  }

  // An edited body re-runs the checks that watch edits (a title lint); merging
  // in the same pass could race a fresh pending run, so this pass ends here.
  if (rewrote && !why) {
    return out('waiting', about({ grant, summary: `rewrote the AEP fold of #${pr.number}, which can re-run checks that watch an edit`, next: WAIT_FOR_CHECKS }));
  }
  const read = checksOn(where, pr.number);
  if (read.error) return stopped(read.error, 'fix what gh names, then land again', about({ grant }));
  const named = (buckets) => read.list.filter((check) => buckets.includes(check.bucket)).map((check) => check.name);
  const checks = { required: read.list.length, pending: named(['pending']), failing: named(['fail', 'cancel']) };
  // Each failing check in its own service's words, and where to read more: which service it is, and what it meant, is the agent's to judge.
  const said = read.list.filter((check) => checks.failing.includes(check.name)).map((check) => ({ name: check.name, says: String(check.description ?? '').slice(0, 200), at: check.link ?? '' }));
  if (said.length > 0) checks.said = said;
  if (!why && checks.pending.length > 0) {
    return out('waiting', about({ grant, checks, summary: `#${pr.number} waits on ${checks.pending.length} required check${checks.pending.length > 1 ? 's' : ''}: ${checks.pending.join(', ')}`, next: WAIT_FOR_CHECKS }));
  }
  // Out of credit is no verdict on the work: under the human's yes for it, the
  // repository's own gate, which passed above on this head, answers instead.
  if (!why && checks.failing.length > 0 && neverStarted(where, pr, read.list).length === checks.failing.length) {
    checks.never_started = checks.failing;
    const also = grant.bypass && asked ? alsoInTheWay(where, pr, read.list) : null;
    if (grant.bypass && asked && !also) why = `GitHub never started ${checks.failing.join(', ')}, being out of credit; ${PASSED_HERE}`;
    else {
      return out('failing', about({ grant, checks, summary: `GitHub never started ${checks.failing.join(', ')}: this account is out of credit${also ? `; beside that, ${also}` : ''}`, next: also
        ? 'a bypass passes every rule at once, so look at that one first: wait for it, or leave the pull request ready and ask where it wants a person; where nothing else holds it, land --bypass "<why>"'
        : grant.bypass
        ? 'this repository sets no gate:, so nothing shows the work passes: run its checks here, then land --bypass "<why>"'
        : `the work itself did not fail: ask the human once whether it may pass a check that cannot run, with aep grants ${effort}` }));
    }
  }
  if (!why && checks.failing.length > 0) {
    return out('failing', about({ grant, checks, summary: `#${pr.number} has failing required checks: ${checks.failing.join(', ')}`, next: grant.bypass
      ? 'read what each check says (checks.said): work that failed is fixed, pushed and landed again. Where its service never ran it (out of credit or quota, an outage) and the checks pass here, land --bypass "<the service, and its own words>"'
      : `read what each check says (checks.said): fix, push, land again. Where its service never ran it (out of credit or quota, an outage), ask the human once, with aep grants ${effort}` }));
  }

  // Nothing requires the other checks, so none of them stops the merge; one that
  // never ran is said all the same, or it would look like one that failed.
  const every = checksOn(where, pr.number, { all: true });
  const unstarted = [...new Set(neverStarted(where, pr, every.list ?? []).map((check) => check.name))];
  if (unstarted.length > 0) checks.never_started = unstarted;
  const without = every.error ? '; the checks nothing requires could not be read'
    : unstarted.length ? `, without ${unstarted.join(', ')}, which GitHub never started: this account is out of credit` : '';
  // The note is itself a push, so it is left out where that could run a check again or take an approval back.
  const silent = !why && unstarted.length > 0 && checks.required === 0 && pushIsFree(where, pr)
    && !(showAt(where.repo, branch, specRel) ?? '').includes(LAND_NOTES.unstarted);

  // Where no gate: is set nothing above looked: a commit of the note would take somebody's unfinished words with it.
  const note = why ? `${LAND_NOTES.bypass}${why}` : `${LAND_NOTES.unstarted}${unstarted.join(', ')}; ${asked ? PASSED_HERE : NO_GATE}`;
  const half = (why || silent) && holder && git(holder.path, ['diff', '--name-only', 'HEAD', '--', specRel], { allowFail: true });
  if (half && why) return stopped(`${specRel} has uncommitted changes, which the record of the bypass would take with it`, 'commit or remove them, then land again', about({ grant, checks }));

  // A bypass is recorded in the spec before it is used, and the record lands with it.
  if (why || (silent && !half)) {
    const tree = surfaceOf();
    appendToSection(path.join(aepIn(tree, where), 'efforts', effort, 'spec.md'), 'Decisions', note);
    askAgain();
    // Only the spec goes in, whatever else is staged in the surface.
    if (git(tree, ['diff', '--name-only', 'HEAD', '--', specRel])) {
      git(tree, ['commit', '--quiet', '--only', '-m', `docs(${effort}): ${why ? 'bypass' : 'checks never started'}`, '--', specRel]);
      try {
        pushBranch(where, branch);
      } catch (error) {
        if (!(error instanceof Stop)) throw error;
        return stopped(`pushing the ${why ? 'bypass record' : 'note of the checks that never started'} was refused: ${error.message}`, 'fetch the remote branch, merge it in, then land again', about({ grant }));
      }
    }
    tip = git(where.repo, ['rev-parse', branch]);
    if (why && !(showAt(where.repo, tip, specRel) ?? '').includes(note)) return stopped('the record of the bypass is not in the spec, so nothing was merged past the rules', 'see that no other land runs on this effort, then land again', about({ grant, checks }));
    const seen = remote ? headSeen(where, pr.number, tip) : tip;
    if (seen !== tip) {
      return out('waiting', about({ grant, checks, head: tip, summary: `recorded the ${why ? 'bypass' : 'checks that never started'}; the forge has not seen ${tip.slice(0, 7)} yet`, next: why ? `land again with --bypass "${why}"` : 'land again' }));
    }
    grant = pullRequestGrants(where, remote, pr.baseRefOid, tip);
    if (!grant.merge || (why && !grant.bypass)) return stopped(`after that record, the grant no longer holds: ${grant.reason}`, 'report it ready; the human merges', about({ grant, head: tip }));
  }

  const merge = forge(where.repo, ['pr', 'merge', String(pr.number), '--squash', '--match-head-commit', tip, ...(why ? ['--admin'] : [])], { timeout: 120000 });
  if (!merge.ok) {
    return stopped(`gh pr merge ${pr.number} failed: ${lastLines(merge.stderr || merge.stdout || merge.error)}`, 'if a rule wants what only a person gives, report it ready; otherwise fix what it names and land again', about({ grant, checks, head: tip }));
  }
  const after = pullRequest(where, pr.number).pr;
  if (after?.state !== 'MERGED') {
    return out('waiting', about({ grant, checks, head: tip, summary: `asked the forge to merge #${pr.number}, and it has not merged yet (a merge queue, or a rule it waits on)`, next: 'land again once it merges' }));
  }
  // The forge may already have deleted the branch; where not, it goes, best effort.
  if (remote && git(where.repo, ['ls-remote', '--heads', remote, branch], { allowFail: true, quiet: true })) {
    git(where.repo, ['push', '--quiet', remote, '--delete', branch], { allowFail: true, quiet: true });
  }
  fetchedBase(where, { again: true });
  const tidy = tidyMerged(where, effort);
  const fields = about({ grant, checks, head: tip, bypass: why ?? undefined });
  if (!tidy) return out('merged', { ...fields, summary: `merged #${pr.number}; the fetched base does not show it yet: land again to tidy` });
  return mergedOutcome(tidy, { ...fields, already: false, summary: `merged #${pr.number}${why ? ' past the repository\'s rules' : ''}${without}; ${tidy.summary}` });
}

// --- builder -----------------------------------------------------------------------------

/**
 * An isolated worktree for one builder of an open effort, where sharing the
 * surface truly will not do, and its release. It is made beside the surface,
 * never inside it, detached at the effort branch's tip, after the same checks
 * as a new surface, and refused past `builder-worktrees` (default 1). Worktrees
 * someone made inside the surface by hand count toward the cap. A release
 * refuses one holding work not on the effort branch unless `--discard`.
 */
function builder(root, args) {
  const where = locate(root);
  const settings = readSettings(root);
  const [wanted] = args.positional;
  if (!wanted) throw new Stop('usage: aep builder <effort> [--release <name|all> [--discard]]');
  const index = effortIndex(where);
  let effort = pickEffort([...index.keys()], wanted);
  const releasing = args.flags.release !== undefined;
  // A builder kept past its effort's close or merge is still released by name.
  if (!effort && releasing) {
    const owners = worktreeList(where.repo).map((tree) => (same(path.dirname(tree.path), worktreesDir(where)) ? BUILDER.exec(path.basename(tree.path))?.[1] : null)).filter(Boolean);
    effort = pickEffort([...new Set(owners)], wanted);
  }
  if (!effort) throw new Stop(`no branch holds an open effort named ${wanted}`);
  const branch = index.has(effort) ? branchFrom(index, effort) : null;
  const surface = branch ? holderOf(where, branch)?.path ?? null : null;
  const builders = buildersOf(where, effort, surface);
  const nameOf = (tree) => path.basename(tree.path);

  if (releasing) {
    const which = String(args.flags.release);
    const chosen = which === 'all' ? builders : builders.filter((tree) => [which, `${effort}.${which}`].includes(nameOf(tree)) || same(tree.path, path.resolve(which)));
    if (chosen.length === 0) {
      throw new Stop(`${effort} has no builder worktree named ${which}. It has: ${builders.map(nameOf).join(', ') || 'none'}`, { builders: builders.map((tree) => tree.path) });
    }
    const keys = new Set(chosen.map((tree) => norm(tree.path)));
    const result = retireBuilders(where, effort, surface, branch ?? knownBase(where), { discard: Boolean(args.flags.discard), only: (tree) => keys.has(norm(tree.path)) });
    const parts = [
      result.removed.length ? `removed ${result.removed.map((dir) => path.basename(dir)).join(', ')}` : null,
      ...result.pending.map((item) => item.reason),
      ...result.kept.map((item) => `kept ${path.basename(item.surface)}: ${item.reason}`),
    ].filter(Boolean);
    return {
      effort, released: result.removed, pending: result.pending, kept: result.kept, letters: result.letters,
      ...(result.kept.length ? { stop: `${result.kept.length} builder worktree${result.kept.length > 1 ? 's' : ''} kept` } : {}),
      summary: parts.join('; '),
    };
  }

  if (settings.builders < 1) {
    throw new Stop(`builder-worktrees is 0 in the settings, so builders work in the effort's surface, each on files nobody else is touching`);
  }
  // Counted and made under the lock, so two builders asked for at once cannot both pass the cap.
  const { name, target, warnings, count } = withLock(where, () => {
    const now = buildersOf(where, effort, surface);
    if (now.length >= settings.builders) {
      throw new Stop(`${effort} has ${now.length} builder worktree${now.length > 1 ? 's' : ''} of the ${settings.builders} builder-worktrees allows: ${now.map((tree) => tree.path).join(', ')}. Release one (aep builder ${effort} --release <name>), or let builders share the surface on separate files`, { builders: now.map((tree) => tree.path) });
    }
    let n = 1;
    while (fs.existsSync(path.join(worktreesDir(where), `${effort}.b${n}`)) || now.some((tree) => nameOf(tree) === `${effort}.b${n}`)) n += 1;
    const made = { name: `${effort}.b${n}`, target: path.join(worktreesDir(where), `${effort}.b${n}`) };
    made.warnings = preflight(where, settings, made.target).warnings;
    fs.mkdirSync(path.dirname(made.target), { recursive: true });
    // A removal recorded at this path is over: what is made here now is the builder's.
    dropRemoving(where, made.target);
    // Registered under the lock, which counts it; checked out after, outside it.
    git(where.main, ['worktree', 'add', '--quiet', '--no-checkout', '--detach', made.target, branch]);
    made.count = now.length + 1;
    return made;
  });
  git(target, ['reset', '--hard', '--quiet']);
  const n = name.slice(name.lastIndexOf('.b') + 2);
  const setup = warm(where, settings, target);
  return {
    effort, builder: name, surface: target, branch, head: git(target, ['rev-parse', 'HEAD']), count, cap: settings.builders, setup, warnings,
    summary: `made builder worktree ${name} at ${target}, detached at the tip of ${branch} (${count} of ${settings.builders}). The builder commits there; bring its commits into ${branch} (git cherry-pick), then aep builder ${effort} --release b${n}${warnings.length ? `. Warning: ${warnings.join('. ')}` : ''}`,
  };
}

// --- status ------------------------------------------------------------------------------

function showAt(repo, ref, file) {
  return git(repo, ['show', `${ref}:${file}`], { allowFail: true });
}

/** The text of each `<ref>:<path>`, null for one that is not there, read in one go; null where git's answer cannot be told apart. */
function blobsAt(repo, names) {
  const said = git(repo, ['cat-file', '--batch'], { allowFail: true, input: names.map((name) => `${name}\n`).join('') });
  // A size counts bytes, so where a letter was no UTF-8 the sizes no longer fit the text.
  if (said === null || said.includes('\uFFFD')) return null;
  const known = new Map();
  let left = Buffer.from(`${said}\n`, 'utf8');
  for (const name of names) {
    const end = left.indexOf(10);
    const head = left.toString('utf8', 0, Math.max(end, 0));
    left = left.subarray(end + 1);
    if (head === `${name} missing`) {
      known.set(name, null);
      continue;
    }
    const size = Number(/^[0-9a-f]+ blob (\d+)$/.exec(head)?.[1] ?? NaN);
    // The last one lost the empty lines it ended with, as every answer of git's does here.
    if (!Number.isFinite(size) || (left.length <= size && name !== names.at(-1))) return null;
    known.set(name, left.toString('utf8', 0, size).replace(/\s+$/, ''));
    left = left.subarray(size + 1);
  }
  return left.toString('utf8').trim() ? null : known;
}

/** A reader of the settings files as a commit has them, all of them asked in one go; any other file, or an answer that is not whole, is asked by itself. */
export function settingsAt(where, ref) {
  const at = (rel) => `${ref}:${where.aepRel}/${rel}`;
  const known = blobsAt(where.repo, [...OLD_SETTINGS, SETTINGS_FILE].map(at));
  return (rel) => (known?.has(at(rel)) ? known.get(at(rel)) : showAt(where.repo, ref, `${where.aepRel}/${rel}`));
}

function frontmatterOf(text) {
  const match = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/.exec(text ?? '');
  return match ? parseFrontmatterBlock(match[1]).fields : {};
}

function bodyOf(text) {
  return String(text ?? '').replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
}

/** A vision's subject: its `title:`, else its first heading. */
const visionTitle = ({ fields, body }) => (typeof fields.title === 'string' && fields.title.trim() ? fields.title.trim() : /^#\s+(.+)$/m.exec(body)?.[1]?.trim() ?? null);

/** Active visions, from the main checkout's `visions/`; `heartbeat` is what the settings files say of it, `mine` the human's own file for the project. */
function visionsOf(aepDir, { heartbeat, mine } = {}) {
  const dir = path.join(aepDir, 'visions');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((name) => name.endsWith('.md')).sort().map((name) => {
    const artifact = readArtifact(path.join(dir, name));
    const slug = name.replace(/\.md$/, '');
    const run = readRun(path.join(aepDir, 'scratch'), slug);
    // There the app says when a thread stops, so a timer is only the human's own wish.
    const told = ['Claude Code', 'Claude Projects'].includes(run?.app);
    const beat = heartbeatOf(artifact.fields.heartbeat, { settings: heartbeat, mine, on: !told || heartbeat !== undefined || mine !== undefined });
    return {
      slug,
      status: artifact.fields.status ?? null,
      title: visionTitle(artifact),
      name: nameOf({ vision: slug, title: visionTitle(artifact) }),
      file: path.join(dir, name),
      cap: capOf(artifact.fields),
      product: artifact.fields.product ?? 'human',
      prototype: typeof artifact.fields.prototype === 'string' && artifact.fields.prototype ? artifact.fields.prototype : null,
      merge: artifact.fields.merge === 'auto' ? 'auto' : 'human',
      heartbeat: beat.every,
      beat: { ...beat, ...(told && !beat.minutes ? { told: true } : {}), last: lastBeat(aepDir, `vision.${slug}`, beat) },
      run,
    };
  }).filter((vision) => vision.status !== 'done');
}

/** How long `status` spends sizing, in all and on one folder. */
const SIZE_BUDGET_MS = 90000;
const SIZE_ITEM_MS = 25000;

/**
 * The board: active visions and open efforts, with where each effort is worked
 * and how far its checks are, and the disk: free space against the floor, what
 * finished efforts left on it, and the drive letters into the project. Read by
 * `status` and by the session hook, so it changes nothing; `sizes` adds the
 * disk each worktree uses, with what it reaches outside itself, and what
 * closed efforts left there, read within a time budget.
 *
 * A spec is read from the surface where one holds the branch, so a tick not yet
 * committed still counts, and from the branch otherwise.
 * `shared` is for a page others see: the human's own file for the project
 * changes nothing in it.
 */
export function boardFor(repoDir, options = {}) {
  return askingOnce(() => readBoard(repoDir, options));
}

function readBoard(repoDir, { sizes = false, shared = false, output = null }) {
  const root = path.join(repoDir, '.aep');
  const where = locate(root);
  const settings = readSettings(root, { shared });
  const trees = worktreeList(where.repo);
  const index = effortIndex(where);
  const version = readArtifact(path.join(aepIn(where.main, where), 'protocol.md')).fields.version ?? null;
  // Sizing a large build folder takes tens of seconds: each folder gets a
  // share of the budget, and one cut short says "at least".
  const deadline = Date.now() + SIZE_BUDGET_MS;
  const sized = sizes ? sizer(deadline, SIZE_ITEM_MS, output?.caches) : () => ({});
  const footprint = (dir) => weigh(dir, sized);
  // The cap in force for each effort: the profile's, or the default, lowered
  // by the vision it names. A vision marked done no longer lowers it.
  const aepDir = aepIn(where.main, where);
  const { fields: { heartbeat, 'vision-threads': threads }, ownHeartbeat: mine } = settingsOf(aepDir, { shared });
  const visions = visionsOf(aepDir, { heartbeat, mine });
  const project = projectAgents(aepDir, { shared });
  const home = effortCap({ project });
  const capFor = (slug) => {
    const vision = visions.find((item) => item.slug === slug);
    return vision ? effortCap({ project, vision: { slug: vision.slug, cap: vision.cap } }) : home;
  };
  const efforts = [];
  const stageBase = knownBase(where);
  // What follows from commits alone is asked once for each, whichever status asks.
  const tips = tipsOf(where);
  const kept = keptAnswers(where, 'board.json');
  const onBase = (name, of) => kept.once(name, tips.get(stageBase) ? `${tips.get(stageBase)} ${where.aepRel}` : null, of);
  const lastOf = new Map(refsOf(where).filter(([whole]) => whole.startsWith('refs/heads/')).map(([, name, , , last]) => [name, last]));
  const waitOf = new Map(waitsIn(where, index, stageBase).map((item) => [item.effort, { ...item, ...(item.over ? wakeMessage(where, item, stageBase) : {}) }]));
  for (const effort of [...index.keys()].sort()) {
    let branch;
    try {
      branch = branchFrom(index, effort);
    } catch (error) {
      efforts.push({ effort, branch: null, status: 'held twice', surface: null, checks: { ticked: 0, total: 0 }, waiting: [error.message] });
      continue;
    }
    const holder = trees.find((tree) => tree.branch === branch && !tree.prunable);
    const local = holder ? path.join(aepIn(holder.path, where), 'efforts', effort, 'spec.md') : null;
    const text = local && fs.existsSync(local)
      ? fs.readFileSync(local, 'utf8')
      : showAt(where.repo, branch, `${where.aepRel}/efforts/${effort}/spec.md`);
    const fields = frontmatterOf(text);
    const checks = checksOf(bodyOf(text));
    const waiting = needsYou(bodyOf(text));
    const level = fields.effort ?? null;
    const cap = capFor(fields.vision);
    if (level && effortRank(level) > effortRank(cap.level)) {
      waiting.push(`effort: ${level} is above the cap, ${cap.level} (${cap.from}): it runs at ${cap.level} until the human raises the cap`);
    }
    if ((index.get(effort) ?? []).some((holder) => holder.branch === branch && holder.late)) {
      waiting.push('has changes the base does not carry since its squash merge');
    } else if (fields.status === 'implemented') waiting.push('ready to merge');
    // Its stage, from its record and its own stage:. Work past opening is a
    // commit that changes more than the effort's own spec and the index.
    const built = stageBase
      ? Number(kept.once(`${effort} built`, tips.get(stageBase) && tips.get(branch) ? `${tips.get(stageBase)} ${tips.get(branch)} ${where.aepRel}` : null,
        () => git(where.repo, ['rev-list', '--count', `${stageBase}..${branch}`, '--', '.', `:(exclude)${where.aepRel}/efforts/${effort}`, `:(exclude)${where.aepRel}/index.md`], { allowFail: true })) ?? 0)
      : 0;
    const stage = effortStage({ status: fields.status, ticked: checks.ticked, total: checks.total, mine: checks.mine.length, commits: built, stage: fields.stage, build: fields.build });
    const beat = heartbeatOf(fields.heartbeat, { settings: heartbeat, mine, on: false });
    const { measures } = measuresOf(fields);
    const timed = { time: fields.time, took: fields.took, worked: workedOn(aepIn(where.main, where), effort) };
    efforts.push({
      effort,
      name: nameOf({ effort, title: fields.title }),
      title: fields.title ?? null,
      branch,
      status: fields.status ?? 'unknown',
      merges: Boolean(grantsFor(where, fields).merge),
      may: mayWords(where, fields),
      vision: fields.vision ?? null,
      effort_level: level,
      cap: cap.level,
      role: isRole(fields.role) ? fields.role : 'builder',
      model: roleTier(isRole(fields.role) ? fields.role : 'builder', { spec: fields.model, project: project.model }),
      ...(fields.model ? {} : { model_from: project.model ? 'project' : 'default' }),
      surface: holder ? holder.path : null,
      adopted: holder ? !inside(holder.path, worktreesDir(where)) : false,
      ...(holder ? footprint(holder.path) : {}),
      builders: buildersOf(where, effort, holder?.path ?? null, trees).map((tree) => ({ path: tree.path, ...footprint(tree.path) })),
      checks: { ticked: checks.ticked, total: checks.total },
      next_check: checks.open[0] ?? null,
      ...(waitOf.has(effort) ? { wait: waitOf.get(effort) } : {}),
      ...(Array.isArray(fields['builds-on']) && fields['builds-on'].length ? { builds_on: fields['builds-on'] } : {}),
      stage: stage.stage,
      ...(stage.round ? { stage_round: stage.round } : {}),
      ...(stage.build ? { stage_build: stage.build } : {}),
      stage_label: stageLabel(stage),
      stage_index: stage.index,
      ...(typeof fields.measure === 'string' && fields.measure.trim() ? { measure: fields.measure.trim() } : {}),
      ...(measures.length ? { measures } : {}),
      ...(timeWords(timed) ? { time: { words: timeWords(timed), set: timesOf(timed.time)?.at(-1)?.ms ?? null, worked: timed.worked, ...(timesOf(timed.time)?.length > 1 ? { why: timesOf(timed.time).at(-1).why } : {}) } } : {}),
      ...(beat.minutes ? { beat: { ...beat, last: lastBeat(aepDir, `effort.${effort}`, beat) } } : {}),
      legacy: checks.legacy,
      last: lastOf.get(branch) ?? null,
      waiting,
    });
  }
  for (const vision of visions) {
    const cap = capFor(vision.slug);
    vision.effort_cap = cap.level;
    for (const problem of cap.problems) if (!home.problems.includes(problem)) home.problems.push(problem);
  }
  if (visions.length > 0) {
    const merged = mergedByVision(where, onBase);
    for (const vision of visions) {
      vision.merged = merged.get(vision.slug) ?? [];
      vision.open = efforts.filter((effort) => effort.vision === vision.slug).map((effort) => effort.effort);
      vision.threads = visionThreads({ 'vision-threads': threads });
    }
  }
  const effort_cap = { level: home.level, from: home.from, notice: effortCapNotice(home), problems: home.problems };
  const to_try = toTry(where, stageBase, onBase);
  kept.keep();
  return {
    repo: where.main, version, effort_cap, models: modelsFor(efforts, project), home: homeReport(),
    ...(project.file ? { project: { file: project.file, cap: lowestCap(project), model: project.model ?? null } } : {}),
    visions, efforts, prototypes: prototypesIn(where), long: longDue(where, stageBase), to_try, disk: diskOf(where, settings, trees, index, sized, { sizes, efforts }) };
}

/**
 * The model mapping in force for this repository: each role and tier its open
 * efforts use, and the fixed roles, through the human's roster. A gap, where
 * no model in the profile serves one, is named with the model that runs instead.
 */
function modelsFor(efforts, project) {
  const roster = modelRoster();
  // Status and the session hook start no model: they read the cache and the sign-ins.
  const reach = providerReach({ probe: false });
  const wanted = new Map();
  const want = (role, tier) => wanted.set(`${role} ${tier}`, { role, tier });
  for (const effort of efforts) {
    if (!effort.model) continue;
    want(effort.role ?? 'builder', effort.model);
    want('reviewer', roleTier('reviewer', { builder: effort.model }));
  }
  want('reviewer', roleTier('reviewer', { project: project.model }));
  want('eye', roleTier('eye'));
  want('scout', roleTier('scout'));
  want('lookup', roleTier('lookup'));
  want('vision', roleTier('vision'));
  const mapping = [...wanted.values()].map(({ role, tier }) => {
    const pick = routeModel(roster, { role, tier, reach });
    return {
      role, tier, model: pick.model?.id ?? null, provider: pick.model?.provider ?? null, ran_tier: pick.tier, fallback: pick.fallback,
      ...(pick.unreachable ? { unreachable: pick.unreachable } : {}),
    };
  });
  // A preferred model this machine cannot reach is said once per role, with
  // what runs instead: the open efforts' roles first, then the roles a model
  // is kept for that no open effort uses yet, each only where that role would
  // pick it.
  const misses = mapping.filter((item) => item.unreachable).map((item) => ({ role: item.role, id: item.unreachable, stand: item.model }));
  const reachable = roster.entries.filter((entry) => reach.reachable(entry.provider, entry.id));
  if (reachable.length) {
    for (const entry of roster.entries.filter((item) => !reachable.includes(item))) {
      for (const role of entry.roles.filter((name) => !misses.some((miss) => miss.role === name))) {
        const pick = routeModel(roster, { role, tier: entry.tiers[0], when: entry.when[0] ?? (entry.rare ? 'asked' : null), reach });
        if (pick.unreachable === entry.id) misses.push({ role, id: entry.id, stand: pick.model?.id ?? null });
      }
    }
  }
  const grouped = new Map();
  for (const miss of misses) {
    const key = `${miss.id}\n${miss.stand ?? ''}`;
    const group = grouped.get(key) ?? grouped.set(key, { ...miss, roles: [] }).get(key);
    if (!group.roles.includes(miss.role)) group.roles.push(miss.role);
  }
  const unreachable = [...grouped.values()]
    .map((group) => `role ${group.roles.join(', ')} prefers ${group.id}, which is not reachable here: ${group.stand ?? 'the runtime\'s own model'} runs instead`);
  const gaps = roster.entries.length ? [...new Set([...mapping.map((item) => item.fallback).filter(Boolean), ...unreachable])] : [];
  return {
    from: roster.from,
    floor: roster.floor,
    text: rosterText(roster, reach),
    mapping,
    default_tier: project.model ?? roleTier('builder'),
    gaps,
    problems: [...roster.problems, ...project.problems],
    limits: rosterLimits(roster, effortCap()),
  };
}

/** The lowest cap the project and the person's own file for it give, or null. */
function lowestCap(project) {
  return [project.cap, project.own].filter((level) => effortRank(level) >= 0).sort((a, b) => effortRank(a) - effortRank(b))[0] ?? null;
}

/** ` (12.5 GB)` for sized items, the total of their sizes; empty where none is sized. */
function amountOf(items) {
  const sizedItems = items.filter((item) => item.size_bytes !== undefined);
  if (sizedItems.length === 0) return '';
  const bytes = sizedItems.reduce((sum, item) => sum + item.size_bytes, 0);
  return sizeText({ size_bytes: bytes, size_gb: gbOf(bytes), size_partial: sizedItems.some((item) => item.size_partial) });
}

/** The worktrees, leftovers and the project's own build folders using the most disk, largest first, as the end of a warning. */
function culprits(efforts, leftovers, builds = []) {
  const users = [
    ...efforts.filter((item) => item.size_bytes !== undefined).map((item) => ({ name: item.effort, ...item })),
    ...efforts.flatMap((item) => item.builders ?? []).filter((item) => item.size_bytes !== undefined).map((item) => ({ name: path.basename(item.path), ...item })),
    ...leftovers.filter((item) => item.size_bytes !== undefined).map((item) => ({ name: `left on disk ${item.path}`, ...item })),
    ...builds.filter((item) => item.size_bytes !== undefined).map((item) => ({ name: `the project's build folder ${item.path}`, ...item })),
  ].filter((item) => item.size_bytes > 0).sort((a, b) => b.size_bytes - a.size_bytes).slice(0, 3);
  if (users.length === 0) return '';
  return `. Using the most: ${users.map((item) => `${item.name}${sizeText(item)}`).join(', ')}`;
}

/**
 * The folders under `dir` with something in them that are no worktree. One that
 * holds worktrees further in is where somebody put them, so what stands beside
 * them in it is looked at instead.
 */
function strays(dir, trees) {
  let names = [];
  try {
    names = fs.readdirSync(dir);
  } catch {
    // It cannot be read, so nothing is said of it.
  }
  return names.filter((name) => !name.startsWith('.')).flatMap((name) => {
    const at = path.join(dir, name);
    if (trees.some((tree) => same(tree.path, at))) return [];
    if (trees.some((tree) => inside(tree.path, at))) return strays(at, trees);
    try {
      return fs.readdirSync(at).length ? [at] : [];
    } catch {
      return [];
    }
  });
}

/**
 * Whether one of the project's own commands (`setup:`, `quick:`, `gate:`,
 * `long:`) names the folder `at`, or one in it, as a worktree beside it would,
 * however the command wraps it: `--target-dir ../_long` is then the project's,
 * and nobody's leftover. Any `../` before the name counts, since a command may
 * first go further in. A path a script of its own holds cannot be seen.
 */
function namedByCommands(where, at) {
  const slashed = (text) => (windowsLike() ? text.replace(/\\/g, '/').toLowerCase() : text).replace(/\/{2,}/g, '/');
  const names = [`../${path.relative(worktreesDir(where), at)}`, at].map(slashed);
  return ['setup', 'quick', 'gate', 'long'].map((key) => judgeOf(where, key, where.main))
    .flatMap((asked) => [asked.command, asked.proposed ?? '']).map(slashed)
    .some((command) => names.some((name) => command.split(name).slice(1).some((rest) => !/^[\w.-]/.test(rest))));
}

/**
 * The disk part of the board. With `sizes`, it also finds the build output
 * closed efforts left outside their worktrees, and below the warning mark
 * names what uses the most.
 */
function diskOf(where, settings, trees, index, sized, { sizes = false, efforts = [] } = {}) {
  const dir = worktreesDir(where);
  const gate = diskGate(dir, settings.disk);
  const leftovers = [];
  // What the project's own commands build into, beside the worktrees: no leftover, but it takes room.
  const builds = [];
  const seen = new Set();
  const add = (at, reason, extra = {}) => {
    if (seen.has(norm(at))) return;
    seen.add(norm(at));
    leftovers.push({ path: at, reason, ...extra, ...sized(at) });
  };
  for (const record of readRemoving(where)) {
    if (fs.existsSync(record.path)) add(record.path, `its removal is unfinished: ${record.first ?? 'a file'} is held by a process`);
    for (const target of [].concat(record.reach ?? [])) {
      if (typeof target === 'string' && fs.existsSync(target)) add(target, `build output of ${path.basename(record.path)}, whose removal is unfinished (a process holds it, or it is yet to be judged): a later aep status finishes it`);
    }
  }
  if (sizes) {
    const found = leftBehind(where, trees, liveReach(where, [], trees), index);
    for (const item of found.auto) add(item.path, `${item.reason}; aep status removes it once nothing holds it`);
    for (const item of found.offer) add(item.path, item.reason, { clear: true });
  }
  for (const tree of trees) {
    if (!inside(tree.path, dir)) continue;
    if (same(tree.path, path.join(dir, COPY_TREE.name))) add(tree.path, 'the latest version, to try: it goes a day after it was last asked for, or now with aep page version --end', { stays: true });
    if (tree.branch && index.merged.includes(tree.branch)) add(tree.path, `${tree.branch} has merged`);
    const match = same(path.dirname(tree.path), dir) ? BUILDER.exec(path.basename(tree.path)) : null;
    if (match && !index.has(match[1])) add(tree.path, `a builder worktree of ${match[1]}, which is no longer open`);
  }
  if (fs.existsSync(dir)) {
    for (const at of strays(dir, trees)) {
      if (namedByCommands(where, at)) builds.push(at);
      else add(at, 'no worktree of this repository, and nothing here says whose it is: look inside, and remove it only where nothing in it is somebody\'s');
    }
  }
  const letters = driveLetters().filter((item) => (inside(item.target, where.main) || inside(actual(item.target), actual(where.main))))
    .map((item) => ({ ...item, stale: !fs.existsSync(item.target) || leftovers.some((left) => inside(item.target, left.path)) }));
  const long = windowsLike()
    ? { registry: longPathsEnabled(), git: git(where.main, ['config', '--type=bool', 'core.longpaths'], { allowFail: true }) === 'true' }
    : null;
  const offered = leftovers.filter((item) => item.clear);
  const known = offered.length + leftovers.filter((item) => item.stays).length;
  const undeclared = sizes ? outsideUndeclared(where, settings, index, efforts) : { reach: [], made: [] };
  const warnings = [
    gate.level !== 'ok' ? `${gate.message}${sizes ? culprits(efforts, leftovers, builds.map((at) => ({ path: at, ...sized(at) }))) : '; aep status names what uses it'}` : null,
    longPathsWarning(long, settings),
    leftovers.length > known ? `${leftovers.length - known} folder${leftovers.length - known > 1 ? 's' : ''} belong${leftovers.length - known > 1 ? '' : 's'} to no open effort: aep status removes what it can` : null,
    offered.length ? `${offered.length} folder${offered.length > 1 ? 's' : ''}${amountOf(offered)} look${offered.length > 1 ? '' : 's'} left by closed efforts' builds: aep status --clear removes ${offered.length > 1 ? 'them' : 'it'}` : null,
    undeclared.reach.length ? `${undeclared.reach.length} folder${undeclared.reach.length > 1 ? 's' : ''} outside the checkout that worktrees build into ${undeclared.reach.length > 1 ? 'are' : 'is'} not declared: ${listed(undeclared.reach.map((item) => item.path))}. Declare each under outside: in .aep/settings.md, with an owner and a cleanup` : null,
    undeclared.made.length ? `${listed(undeclared.made.map((item) => item.path))} at the drive root hold${undeclared.made.length > 1 ? '' : 's'} build output of this repository's efforts, and no outside: entry declares ${undeclared.made.length > 1 ? 'them' : 'it'}: declare ${undeclared.made.length > 1 ? 'each' : 'it'} in .aep/settings.md with an owner and a cleanup, or remove ${undeclared.made.length > 1 ? 'them' : 'it'}` : null,
    letters.length ? `drive letter${letters.length > 1 ? 's' : ''} ${letters.map((item) => item.letter).join(', ')} map${letters.length > 1 ? '' : 's'} into this project: AEP maps none, and close, land and status release them` : null,
  ].filter(Boolean);
  return {
    free_gb: gate.free_gb, floor_gb: gate.floor_gb, warn_gb: gate.warn_gb, level: gate.level,
    ...(long ? { long_paths: long } : {}), leftovers, letters, warnings,
    ...(sizes ? { undeclared } : {}),
  };
}

/** Up to three paths, then how many more. */
function listed(paths) {
  return `${paths.slice(0, 3).join(', ')}${paths.length > 3 ? `, and ${paths.length - 3} more` : ''}`;
}

/** Whether `dir` lies in a folder the repository's `outside:` declares. */
function declaredOutside(settings, dir) {
  return settings.outside.some((item) => item.path && path.isAbsolute(item.path) && (inside(dir, item.path) || inside(actual(dir), actual(item.path))));
}

/** Where to look for folders tools made: `AEP_SCAN_ROOT` (a path list), or on Windows the drive roots of the checkout and of what its worktrees reach. */
function scanRoots(where, reach) {
  if (process.env.AEP_SCAN_ROOT !== undefined) return process.env.AEP_SCAN_ROOT.split(path.delimiter).filter(Boolean);
  if (process.platform !== 'win32') return [];
  return [...new Map([where.main, ...reach].map((dir) => path.parse(path.resolve(dir)).root).map((root) => [root.toLowerCase(), root])).values()];
}

/**
 * What the project writes outside its checkout without declaring it: the
 * folders its worktrees reach that no `outside:` entry covers, and the
 * folders at a drive root holding a folder named for one of its efforts or
 * worktrees, or an owner file naming one of its checkouts.
 */
function outsideUndeclared(where, settings, index, efforts) {
  const reached = new Map();
  for (const tree of efforts.flatMap((effort) => [effort, ...(effort.builders ?? [])])) {
    for (const item of tree.reach ?? []) {
      if (!declaredOutside(settings, item.path) && !reached.has(norm(item.path))) reached.set(norm(item.path), { path: item.path, via: item.via });
    }
  }
  const names = new Set([...effortNames(where), ...[...index.keys()].map((name) => name.toLowerCase())]);
  const keep = [where.main, worktreesDir(where), os.homedir(), os.tmpdir(), aepHome(), ...settings.outside.map((item) => item.path).filter((dir) => dir && path.isAbsolute(dir))];
  const reach = [...reached.values()];
  const made = scanRoots(where, efforts.flatMap((effort) => [effort, ...(effort.builders ?? [])]).flatMap((tree) => (tree.reach ?? []).map((item) => item.path)))
    .flatMap((root) => madeFor(root, { keep, names, owners: [where.main, worktreesDir(where)], deadline: Date.now() + 5000 }))
    .filter((item) => !declaredOutside(settings, item.path) && !reach.some((one) => inside(one.path, item.path)));
  return { reach, made };
}

/**
 * The merged efforts of each vision, as slug -> efforts: the specs on the base,
 * at its remote copy as last fetched, whose `vision:` names it. One `git grep`
 * over the base tree, so a vision derives its progress without a read per spec.
 */
function mergedByVision(where, once = (name, of) => of()) {
  const ref = knownBase(where);
  const byVision = new Map();
  if (!ref) return byVision;
  const out = once('visions', () => git(where.repo, ['grep', '-I', '-E', '^vision:', ref, '--', `${where.aepRel}/efforts/`], { allowFail: true })) ?? '';
  for (const line of out.split(/\r?\n/)) {
    const match = /\/efforts\/([^/:]+)\/spec\.md:vision:\s*["']?([^"'\s#]+)/.exec(line);
    if (!match || !VISION_SLUG.test(match[2])) continue;
    if (!byVision.has(match[2])) byVision.set(match[2], []);
    byVision.get(match[2]).push(match[1]);
  }
  for (const list of byVision.values()) list.sort();
  return byVision;
}

/** What the human tried after a merge, as `aep tried` keeps it. */
const triedFile = (where) => path.join(aepIn(where.main, where), 'scratch', 'tried.json');
const triedSoFar = (where) => (fs.existsSync(triedFile(where)) ? parseJson(fs.readFileSync(triedFile(where), 'utf8')) : null) ?? {};

/** The checks merged efforts left for the human to try, as `{ effort, checks }`, less those they have tried. */
function toTry(where, ref = knownBase(where), once = (name, of) => of()) {
  if (!ref) return [];
  // Each spec's status is asked for too: git says nothing found the way it says it failed, and only an answer is kept.
  const out = once('to try', () => git(where.repo, ['grep', '-I', '-i', '-E', '^status:|^[[:space:]]*- \\[ \\] human:', ref, '--', `${where.aepRel}/efforts/`], { allowFail: true })) ?? '';
  const left = new Map();
  for (const line of out.split(/\r?\n/)) {
    const [, effort, check] = /\/efforts\/([^/:]+)\/spec\.md:\s*- \[ \] human:\s*(.+)$/i.exec(line) ?? [];
    if (effort) left.set(effort, [...(left.get(effort) ?? []), check.trim()]);
  }
  const tried = triedSoFar(where);
  return [...left].filter(([effort]) => !tried[effort]).map(([effort, checks]) => ({ effort, checks }));
}

/** `aep tried <effort>`: the human tried what a merged effort left for them, so it is off their list. */
function tried(root, args) {
  const where = locate(root);
  const [wanted] = args.positional;
  const left = toTry(where);
  const says = left.map((item) => `${item.effort}: ${item.checks.join('; ')}`).join('. ') || 'nothing merged waits for them to try';
  if (!wanted) return { to_try: left, summary: says };
  const effort = pickEffort(left.map((item) => item.effort), wanted);
  if (!effort) {
    const before = pickEffort(Object.keys(triedSoFar(where)), wanted);
    if (before) return { effort: before, tried: true, already: true, summary: `${before} was tried already` };
    throw new Stop(`${wanted} left nothing for the human to try. Waiting: ${says}`);
  }
  fs.mkdirSync(path.dirname(triedFile(where)), { recursive: true });
  fs.writeFileSync(triedFile(where), `${JSON.stringify({ ...triedSoFar(where), [effort]: new Date().toISOString() }, null, 1)}\n`, 'utf8');
  return { effort, tried: true, summary: `${effort} is off the list: they tried ${left.find((item) => item.effort === effort).checks.join('; ')}` };
}

function sizeAmount(item) {
  const amount = item.size_bytes < 1024 ** 2 ? `${Math.max(1, Math.round(item.size_bytes / 1024))} KB`
    : item.size_bytes < 1024 ** 3 ? `${Math.round(item.size_bytes / 1024 ** 2)} MB` : `${item.size_gb} GB`;
  return `${item.size_partial ? 'at least ' : ''}${amount}`;
}

/** ` (146 GB, 145.4 GB of it in D:\build\x, through target)`: a size, and where outside the worktree it sits. */
function sizeText(item) {
  if (item.size_bytes === undefined) return '';
  const reach = (item.reach ?? []).filter((one) => one.size_bytes !== undefined)
    .map((one) => `${sizeAmount(one)} of it in ${one.path}, through ${one.via}`);
  return ` (${[sizeAmount(item), ...reach].join('; ')})`;
}

/** A heartbeat in words, with a missed one said: `, heartbeat every 30m, last at 13:00`. */
function beatWords(beat) {
  if (beat?.told) return ', no heartbeat: its app says when a thread stops';
  if (!beat?.minutes) return ', no heartbeat';
  const last = beat.last ? `, last at ${clock(beat.last.at)}${beat.last.overdue ? ': overdue, arm its timer again' : beat.last.timer === 'pause' ? ', paused until work runs again' : ''}` : '';
  return `, heartbeat every ${beat.every}${beat.wake === 'off' ? ', waking off' : ''}${last}`;
}

/** An open effort's state, as far as its files tell: whether it waits on the human or runs. */
const stateOf = (effort) => ((effort.waiting ?? []).length ? 'waiting' : 'running');

/** Where the base stands with the long tests, in words. */
export function longWords({ when, running, last, good, settled, due }) {
  const at = (iso) => clock(Date.parse(iso));
  const state = running ? `running since ${at(running.at)}` : last && !last.ok ? `failed ${at(last.at)}${good ? `, last passed ${at(good.at)}` : ''}` : good ? `passed ${at(good.at)}${settled ? '' : ', and work landed since'}` : 'not run on the default branch yet';
  return `${when === 'nightly' ? 'nightly' : 'before each landing'}; ${state}${due ? '; due now: aep long --base' : ''}`;
}

function renderBoard(boards, colour = colours()) {
  const out = [];
  const waiting = [];
  for (const board of boards) {
    out.push(`${board.repo}${board.version ? `  (AEP ${board.version})` : ''}`);
    if (board.error) out.push(`  could not read: ${board.error}`);
    if (board.project) out.push(`  ${board.project.file}: ${[board.project.cap ? `cap ${board.project.cap}` : null, board.project.model ? `model ${board.project.model} for specs without one` : null].filter(Boolean).join(', ') || 'no settings'}`);
    for (const gap of board.models?.gaps ?? []) waiting.push(`${path.basename(board.repo)}: ${gap}`);
    for (const vision of board.visions ?? []) {
      const lowered = board.effort_cap && vision.effort_cap && vision.effort_cap !== board.effort_cap.level ? `, efforts capped at ${vision.effort_cap}` : '';
      const calls = vision.product === 'vision' ? ', product calls are the vision\'s' : '';
      out.push(`  vision ${vision.slug}${vision.title ? `: ${vision.title}` : ''} (${vision.status ?? 'no status'}${lowered}${calls}${vision.threads ? `, at most ${vision.threads} thread${vision.threads === 1 ? '' : 's'} at once` : ''}${vision.run ? `, run from ${vision.run.app}` : ''}${beatWords(vision.beat)})`);
      const merged = vision.merged ?? [];
      const open = vision.open ?? [];
      if (merged.length || open.length) out.push(`    merged ${merged.length ? merged.join(', ') : 'none'}; open ${open.length ? open.join(', ') : 'none'}`);
    }
    if (board.efforts.length === 0) out.push('  no open efforts');
    for (const item of board.prototypes ?? []) {
      out.push(`  ${item.name.padEnd(30)} ${item.status === 'ready' ? `ready to try: ${item.try}` : item.status === 'built from' ? `${item.used_by.join(', ')} built from it` : 'being built'}${item.surface ? `; surface ${item.surface}` : ''}`);
      if (item.status === 'ready') waiting.push(`${path.basename(board.repo)}/${item.name}: try it: ${item.try}`);
    }
    for (const item of board.to_try ?? []) waiting.push(`${path.basename(board.repo)}/${item.effort}: merged; try ${item.checks.join('; ')} (then aep tried ${item.effort})`);
    for (const effort of board.efforts) {
      const checks = effort.checks.total ? `${paint(amountBar(effort.checks.ticked, effort.checks.total), 'done', colour)} ${effort.checks.ticked} of ${effort.checks.total} checks${effort.legacy ? ' (4.x)' : ''}` : 'no checks';
      const level = `${effort.effort_level ? `, effort ${effort.effort_level}` : ''}${effort.model ? `, model ${effort.model}` : ''}${effort.role && effort.role !== 'builder' ? `, role ${effort.role}` : ''}`;
      const state = stateOf(effort);
      out.push(`  ${effort.effort.padEnd(30)} ${paint(state === 'waiting' ? 'waits on you' : 'open', state, colour)}, ${effort.status}${level}${effort.vision ? `, vision ${effort.vision}` : ''}${effort.beat ? beatWords(effort.beat) : ''}`);
      if (effort.stage) out.push(`  ${''.padEnd(30)} ${paint(stageStrip({ stage: effort.stage, round: effort.stage_round ?? null, build: effort.stage_build ?? null, index: effort.stage_index }, state), state, colour)}; ${checks}${[effort.measure, ...(effort.measures ?? []).map((item) => `${item.name} ${item.value}${item.target ? ` (${item.kind} ${item.target})` : ''}`)].filter(Boolean).map((text) => `; ${text}`).join('')}`);
      if (effort.name) out.push(`  ${''.padEnd(30)} named ${effort.name}`);
      if (effort.wait) out.push(`  ${''.padEnd(30)} ${effort.wait.over ? `may go on: ${effort.wait.landed.join(', ')} landed` : `waits for ${[...effort.wait.left, ...effort.wait.gone].join(', ')}`}: ${effort.wait.needs}`);
      const on = effort.branch && effort.branch !== effort.effort ? `branch ${effort.branch}, ` : '';
      out.push(`  ${''.padEnd(30)} ${on}${effort.surface ? `surface ${effort.surface}${sizeText(effort)}` : 'no surface'}${effort.last ? `; last ${effort.last}` : ''}`);
      if (effort.output?.grew) out.push(`  ${''.padEnd(30)} takes ${effort.output.words}`);
      for (const item of effort.builders ?? []) out.push(`  ${''.padEnd(30)} builder ${item.path}${sizeText(item)}`);
      for (const item of effort.waiting ?? []) waiting.push(`${path.basename(board.repo)}/${effort.effort}: ${item}`);
    }
    if (board.long) out.push(`  long tests: ${longWords(board.long)}`);
    const disk = board.disk;
    if (disk) {
      out.push(`  disk: ${disk.free_gb === null ? 'free space unknown' : `${disk.free_gb} GB free`}; new worktrees refused below ${disk.floor_gb} GB, warned below ${disk.warn_gb} GB`);
      if (disk.long_paths) out.push(`  long paths: Windows ${disk.long_paths.registry === true ? 'on' : disk.long_paths.registry === false ? 'off' : 'unknown'}, git core.longpaths ${disk.long_paths.git ? 'on' : 'off'}`);
      for (const item of disk.leftovers ?? []) out.push(`  left on disk: ${item.path}${sizeText(item)}: ${item.reason}`);
      for (const item of disk.letters ?? []) out.push(`  drive letter ${item.letter} maps ${item.target}${item.stale ? ' (stale)' : ''}`);
      if (board.swept) {
        const line = sweptLine(board.swept);
        if (line) out.push(`  ${line}`);
      }
      for (const item of disk.warnings ?? []) waiting.push(`${path.basename(board.repo)}: ${item}`);
    }
    out.push('');
  }
  // The ceiling is said every time, so nobody runs under a cap they never saw.
  const cap = boards.find((board) => board.effort_cap)?.effort_cap;
  if (cap) {
    out.push(cap.notice);
    const problems = new Set(boards.flatMap((board) => (board.effort_cap?.problems ?? [])
      .map((problem) => (boards.length > 1 && problem.includes(' in vision ') ? `${path.basename(board.repo)}: ${problem}` : problem))));
    for (const problem of problems) waiting.push(problem);
  }
  // The roster mapping and the home, said with the cap, so every override in force
  // is in plain sight.
  const models = boards.find((board) => board.models)?.models;
  if (models) {
    out.push(`Models, your roster: ${models.text}`);
    const mapping = boards.length === 1 ? models.mapping : [];
    if (mapping.length) out.push(`  ${mapping.map((item) => `${item.role} ${item.tier} \u2192 ${item.model ?? 'the runtime\'s own'}${item.provider && item.provider !== 'claude' ? ` (${item.provider})` : ''}${item.model && item.ran_tier && item.ran_tier !== item.tier ? ` at ${item.ran_tier}` : ''}`).join('; ')}`);
    if (models.from === 'none') waiting.push('no model roster in your settings: propose one with /aep:manage, from the models you can reach, and confirm it');
    for (const problem of new Set(boards.flatMap((board) => board.models?.problems ?? []))) waiting.push(problem);
    for (const limit of models.limits ?? []) out.push(`  your settings hold a model back: ${limit}`);
  }
  const home = boards.find((board) => board.home)?.home;
  if (home) out.push(homeLine(home));
  if (cap || models || home) out.push('');
  out.push(waiting.length ? 'Waiting on you:' : 'Nothing is waiting on you.');
  for (const item of waiting) out.push(`  ${item}`);
  return `${out.join('\n')}\n`;
}

/**
 * The board, after a sweep of each repository: what earlier runs left on disk
 * goes first, then git's `core.longpaths` is set on Windows, then the board is
 * read with the disk each worktree uses.
 */
function status(root, args) {
  const boards = [];
  const one = (repo) => {
    const where = locate(path.join(repo, '.aep'));
    const swept = sweep(where);
    if (args.flags.clear) {
      const trees = worktreeList(where.repo);
      const found = leftBehind(where, trees, liveReach(where, [], trees));
      swept.freed.push(...clearLeftBehind(where, [...found.auto, ...found.offer]));
    }
    longPathsFor(where);
    // Measured against the last beat, and against the last status where no beat runs.
    const output = readOutput(where);
    const limit = readSettings(aepIn(where.main, where)).outputWarn;
    const board = boardFor(where.main, { sizes: true, output });
    for (const effort of board.efforts) {
      const { surface, size_bytes, size_partial } = effort;
      const taken = outputOf([{ path: surface, size_bytes, size_partial }, ...(effort.builders ?? [])].filter((item) => item.path && !same(item.path, where.main)), output, { limit });
      if (!taken) continue;
      effort.output = { ...taken, words: outputWords(taken, limit) };
      if (taken.over) board.disk.warnings.push(`${effort.effort} takes ${effort.output.words}: its agent removes the build output it no longer needs, or the limit goes up in settings.md`);
    }
    saveOutput(where, output);
    // What each worktree reaches is remembered, so it is found again if the worktree goes by other means.
    for (const item of board.efforts.flatMap((effort) => [{ path: effort.surface, ...effort }, ...(effort.builders ?? [])])) {
      if (item.path && item.size_bytes !== undefined) rememberReach(where, item.path, (item.reach ?? []).map((one) => one.path));
    }
    return { ...board, swept };
  };
  if (args.flags.repos) {
    const dir = path.resolve(args.flags.repos);
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const repo = path.join(dir, entry.name);
      if (!entry.isDirectory() || !fs.existsSync(path.join(repo, '.aep', 'protocol.md'))) continue;
      try {
        boards.push(one(repo));
      } catch (error) {
        boards.push({ repo, error: error.message, visions: [], efforts: [] });
      }
    }
  } else {
    boards.push(one(locate(root).main));
  }
  return { boards, text: renderBoard(boards) };
}

function check(root) {
  const result = runChecks(root);
  return { ...result, text: renderReport(result) };
}

/**
 * `usage` is `usage.mjs`'s. It is imported only when asked for, so this file
 * runs in a tree that does not have it. Its `run(argv)` prints, and returns
 * an exit code or a `{ code }`.
 */
async function usage(argv) {
  const file = path.join(path.dirname(fileURLToPath(import.meta.url)), 'usage.mjs');
  if (!fs.existsSync(file)) return { code: 2, output: { stop: 'usage.mjs is not installed beside aep.mjs. Run the AEP update', summary: 'stopped: usage.mjs is missing' } };
  const mod = await import(pathToFileURL(file).href);
  const entry = mod.run ?? mod.main;
  if (typeof entry !== 'function') return { code: 2, output: { stop: 'usage.mjs exports no main', summary: 'stopped: usage.mjs exports no main' } };
  let result;
  try {
    result = await entry(argv);
  } catch (error) {
    // A bad option or date is the caller's to fix: one line, exit 2, as for an
    // unknown command. Anything else is a fault and surfaces as one.
    if (mod.OptionError && error instanceof mod.OptionError) {
      return { code: 2, output: { stop: error.message, summary: `stopped: ${error.message}` } };
    }
    throw error;
  }
  const code = typeof result === 'number' ? result : Number(result?.code ?? 0);
  return { code, printed: true, output: typeof result === 'object' && result ? result : {} };
}

// --- entry -----------------------------------------------------------------------------

const BOOLEAN_FLAGS = ['beat', 'timer', 'html', 'log', 'json', 'issue', 'discard', 'whole', 'clear', 'when-ticked', 'move', 'home', 'serve', 'end', 'new-efforts', 'ask', 'own', 'elsewhere', 'base', 'again', 'done', 'hours', 'tests', 'copy', 'brief', 'goal', 'new', 'due', 'cards'];
/** Flags whose value is optional: given alone, or followed by another flag, they are `true`. */
const OPTIONAL_VALUE_FLAGS = ['apply'];

export function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) {
      positional.push(arg);
      continue;
    }
    const eq = arg.indexOf('=');
    const name = eq === -1 ? arg.slice(2) : arg.slice(2, eq);
    let value;
    if (eq !== -1) value = arg.slice(eq + 1);
    else if (BOOLEAN_FLAGS.includes(name)) value = true;
    else if (OPTIONAL_VALUE_FLAGS.includes(name)) {
      value = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[(i += 1)];
    }
    else {
      // A value flag given last, or followed by another flag, has no value.
      // Reading it as absent would turn `close x --stop` into a clean close.
      value = argv[i + 1];
      if (value === undefined || value.startsWith('--')) {
        throw new Stop(name === 'stop' ? '--stop needs a reason' : `--${name} needs a value`);
      }
      i += 1;
    }
    if (name === 'friction') flags.friction = [...(flags.friction ?? []), value];
    else flags[name] = value;
  }
  return { positional, flags };
}

/**
 * A command run with a sweep, before it (`open`, so the space is there) or
 * after it (`close`, so what it left is tried again). The sweep is reported
 * in `swept` and in the summary where it did anything.
 */
function swept(command, when) {
  return (root, args) => {
    const where = locate(root);
    const before = when === 'before' ? sweep(where) : null;
    const output = command(root, args);
    const done = before ?? sweep(where);
    const line = sweptLine(done);
    return line ? { ...output, swept: done, summary: `${output.summary}; ${line}` } : output;
  };
}

// --- the AEP fold -------------------------------------------------------------------

/** A spec's text, from the worktree that holds its branch, else from the branch. */
function specText(where, effort, branch) {
  const holder = holderOf(where, branch);
  const local = holder ? path.join(aepIn(holder.path, where), 'efforts', effort, 'spec.md') : null;
  return local && fs.existsSync(local) ? fs.readFileSync(local, 'utf8') : showAt(where.repo, branch, `${where.aepRel}/efforts/${effort}/spec.md`);
}

/** Where a body's checks go, filled in from the spec by `aep fold`. */
const CHECKS_SLOT = /^\{\{checks\}\}[ \t]*$/m;

/** A spec's checks for a body: their bar, then each as the spec has it, folded where they are more than a screen's few. */
function checksText(text) {
  const checks = checksOf(bodyOf(text));
  const lines = [];
  for (const line of (section(bodyOf(text), 'Checks') ?? '').split(/\r?\n/)) {
    if (/^\s*-\s*\[[ xX]\]/.test(line)) lines.push(line.trim());
    else if (lines.length && line.trim()) lines.push(`${lines.pop()} ${line.trim()}`);
  }
  const list = lines.map((line) => stripLocal(line).text).join('\n');
  const bar = `${inMarkdown(amountBar(checks.ticked, checks.total))} ${checks.ticked} of ${checks.total}`;
  return `${bar}\n\n${lines.length > 6 ? `<details><summary>All ${lines.length} checks</summary>\n\n${list}\n\n</details>` : list}`;
}

/** The bullets under a spec's `# Decisions`. */
function decisionCount(body) {
  const section = /^# Decisions[ \t]*\r?\n([\s\S]*?)(?=^# |(?![\s\S]))/m.exec(body)?.[1] ?? '';
  return (section.match(/^- /gm) ?? []).length;
}

/** The fold's values for an effort, read from its spec and branch: layout 1. */
function foldValues(where, effort, { bypass = null, index = effortIndex(where) } = {}) {
  const branch = branchFrom(index, effort) ?? knownBase(where);
  const text = specText(where, effort, branch);
  if (!text) throw new Stop(`no spec for ${effort} on ${branch}`);
  const fields = frontmatterOf(text);
  const body = bodyOf(text);
  const checks = checksOf(body);
  const base = knownBase(where);
  const built = base
    ? Number(git(where.repo, ['rev-list', '--count', `${base}..${branch}`, '--', '.', `:(exclude)${where.aepRel}/efforts/${effort}`, `:(exclude)${where.aepRel}/index.md`], { allowFail: true }) ?? 0)
    : 0;
  const stage = effortStage({ status: fields.status, ticked: checks.ticked, total: checks.total, mine: checks.mine.length, commits: built, stage: fields.stage, build: fields.build });
  const grant = grantsFor(where, fields);
  const grants = [
    grant.merge ? `merge: auto (${grant.merge})` : null,
    grant.bypass ? `bypass: allowed (${grant.bypass})` : null,
    grant.product ? `product: ${grant.product === 'spec' ? 'effort' : 'vision'} (${grant.product})` : null,
    ...[].concat(fields.allow ?? []).map((kind) => `allow: ${kind}`),
  ].filter(Boolean).join(', ');
  const links = [`spec ${where.aepRel}/efforts/${effort}/spec.md`, ...[].concat(fields['builds-on'] ?? []).map((on) => `builds on ${on}`)].join(', ');
  return {
    effort,
    vision: fields.vision,
    stage: stageLabel(stage),
    checks: `${checks.ticked}/${checks.total}`,
    grants,
    bypass,
    decisions: decisionCount(body),
    review: typeof fields.review === 'string' ? fields.review : null,
    links,
  };
}

/** The fold's values for a vision's parent issue. */
function visionFoldValues(where, vision) {
  return { vision, decisions: 0, links: `vision ${where.aepRel}/visions/${vision}.md` };
}

/**
 * `aep fold <effort> [--body <file>]` writes the fold that ends a pull request
 * or issue body, from the effort's spec; `aep fold --vision <slug>` writes a
 * vision's parent issue's. A line `{{checks}}` in the file becomes the spec's
 * checks, with their bar. `aep fold read [<file>|-]` reads the fold that ends
 * a body and stops on a malformed one.
 */
function fold(root, args) {
  const where = locate(root);
  const [first, second] = args.positional;
  if (first === 'read') {
    const source = second && second !== '-' ? fs.readFileSync(path.resolve(second), 'utf8') : fs.readFileSync(0, 'utf8');
    const { fold: values, problems } = parseFold(source);
    if (!values) throw new Stop(`the AEP fold is malformed: ${problems.join('; ')}`, { problems });
    return { fold: values, summary: `fold layout ${values.fold}: effort ${values.effort}, stage ${values.stage}, checks ${values.checks}` };
  }
  let values;
  if (first) {
    // A merged effort's branch is gone, and its spec stands on the base.
    const effort = pickEffort([...effortIndex(where).keys()], first) ?? pickEffort(mergedEfforts(where, knownBase(where)), first);
    if (!effort) throw new Stop(`no branch holds an effort named ${first}, and none of that name has merged`);
    values = foldValues(where, effort, { bypass: typeof args.flags.bypass === 'string' ? args.flags.bypass : null });
  } else if (typeof args.flags.vision === 'string' && VISION_SLUG.test(args.flags.vision)) {
    if (!visionSlugs(where).has(args.flags.vision)) throw new Stop(`no vision named ${args.flags.vision} in ${where.aepRel}/visions/ of the main checkout`);
    values = visionFoldValues(where, args.flags.vision);
  } else {
    throw new Stop('usage: aep fold <effort> [--body <file>] [--bypass <why>] | aep fold --vision <slug> [--body <file>] | aep fold read [<file>|-]');
  }
  const text = renderFold(values);
  const stripped = Object.values(values).flatMap((value) => stripLocal(String(value ?? '')).taken);
  let written = null;
  if (typeof args.flags.body === 'string') {
    written = path.resolve(args.flags.body);
    let own = fs.existsSync(written) ? fs.readFileSync(written, 'utf8') : '';
    if (values.effort && CHECKS_SLOT.test(own)) own = own.replace(CHECKS_SLOT, () => checksText(specText(where, values.effort, branchFrom(effortIndex(where), values.effort) ?? knownBase(where))));
    fs.writeFileSync(written, rewrittenBody(own, text, visionSlugs(where)), 'utf8');
  }
  return {
    effort: values.effort ?? null,
    fold: text,
    values: parseFold(text).fold,
    ...(written ? { body: written } : {}),
    ...(stripped.length ? { stripped } : {}),
    summary: `${written ? `wrote the AEP fold at the end of ${written}` : 'the AEP fold, to end the body with'}${stripped.length ? `; ${stripped.length} local value(s) left out as <local>, since every collaborator reads it` : ''}`,
  };
}

/** The model and level of one job, as every caller works them out: `{ pick, level, levelOf, alone }`. */
function jobOf(roster, options, { tier, spec = null, cap, wantedLevel = null }) {
  const { role } = options;
  const pick = routeModel(roster, { ...options, tier });
  const levelOf = (one) => roleLevel(role, { spec, cap: cap.level, model: one.model?.level, floor: cap.floor });
  let level = wantedLevel ? levelWithin(wantedLevel, { cap: cap.level, floor: cap.floor }) : levelOf(pick);
  // Frontier asked for where the model that serves strong serves it too: the
  // most that model can do is the frontier, so it runs as high as
  // no person has to ask for.
  const alone = tier === 'frontier' && !wantedLevel && pick.model && pick.model.id === routeModel(roster, { ...options, tier: 'strong' }).model?.id;
  const most = effortRank(cap.level) > effortRank(UNASKED_TOP) ? UNASKED_TOP : cap.level;
  if (alone && effortRank(level) < effortRank(most)) level = most;
  return { pick, level, levelOf, alone };
}

/** What a thread of each fixed role is for, as a person would ask for it; a specialist's is its own word. */
const THREAD_KINDS = {
  builder: 'an effort, a prototype, and whatever is not named here',
  vision: 'a vision',
  reviewer: 'a review',
  scout: 'a question that searching and reading answers',
  mechanical: 'edits that follow a pattern and that a check verifies',
  lookup: 'fetching one thing that is written down',
};

/**
 * The model and level each kind of thread runs at, for an app that picks them
 * before the thread exists: `[{ model, level, kinds }]`, by the human's roster
 * as `route` reads it, with only what `provider` serves. The fixed roles, then
 * each specialist the roster names, then what a gate opens. Empty with no roster.
 * With `where`, as that project's own cap and tier change them.
 */
export function threadModels(provider, where = null) {
  const roster = modelRoster();
  const project = where ? projectAgents(aepIn(where.main, where)) : {};
  const cap = effortCap({ project });
  const reach = providerReach({ list: provider });
  const specialists = [...new Set(roster.entries.flatMap((entry) => [...entry.roles, ...Object.keys(entry.levels ?? {})]))].filter((role) => role !== 'any' && !ROLES[role] && isRole(role));
  const wanted = [
    ...[...Object.keys(THREAD_KINDS), ...specialists].map((role) => ({ role, when: roster.entries.find((entry) => entry.rare && entry.roles.includes(role))?.when[0] ?? null, kind: THREAD_KINDS[role] ?? `${role} work` })),
    // A gate that only names a role is said by that role's own line.
    ...roster.entries.filter((entry) => entry.rare).flatMap((entry) => entry.when.filter((line) => !/^role is\b/i.test(line)).map((line) => ({ role: 'builder', when: line, only: entry.id, kind: line.replace(/\s+/g, ' ').trim() }))),
  ];
  const found = new Map();
  for (const { role, when = null, only = null, kind } of wanted) {
    const { pick, level } = jobOf(roster, { role, when, reach }, { tier: roleTier(role, { project: project.model }), cap });
    // With nothing of the provider's to run, the route names another's all the same.
    if (!pick.model || !reach.reachable(pick.model.provider) || (only && pick.model.id !== only)) continue;
    const at = pick.raise ? levelUp(level, cap.level) : level;
    const key = `${pick.model.id} ${at}`;
    if (!found.has(key)) found.set(key, { model: pick.model.id, level: at, kinds: [] });
    found.get(key).kinds.push(kind);
  }
  return [...found.values()];
}

/**
 * `aep route <effort>` picks the model for one job by the human's roster: the
 * role's blueprint (`--role`, else the spec's `role:`, else builder) sets the
 * tier and level, the spec and the parent's `--tier` and `--level` adjust a
 * builder's, the floor raises the level and the cap lowers it, and the
 * profile's mask picks the model; one that cannot run now (`--reach`, else
 * `AEP_REACH`, else a probe of a usable plan) or whose launch failed
 * (`--failed <model>`) hands the job to its fallback, which is logged.
 * `--when <line>` names a hint or opens an `only-when:` gate (`--reason` is
 * its other name); `--escalate <why>` redoes failed work on a stronger model,
 * else on the same one a level higher, with `--tier` and `--level` saying what
 * it ran at where that was not the role's own, and logs why; `--avoid <model>`
 * asks for another model; `--log` records the pick in the effort's local log,
 * never a shared file.
 */
export function route(root, args) {
  const where = locate(root);
  const [name] = args.positional;
  const effort = name ? pickEffort([...effortIndex(where).keys()], name) : null;
  if (!effort) throw new Stop('usage: aep route <effort> [--role <role>] [--tier <tier>] [--level <level>] [--when <trigger>] [--escalate <why>] [--avoid <model>] [--failed <model>] [--reach <providers>] [--log]');
  const fields = frontmatterOf(specText(where, effort, branchFrom(effortIndex(where), effort)) ?? '');
  const flag = (key) => (typeof args.flags[key] === 'string' ? args.flags[key] : null);
  const role = flag('role') ?? (isRole(fields.role) ? fields.role : 'builder');
  if (!isRole(role)) throw new Stop(`--role ${role} is not a role word: builder, reviewer, eye, scout, lookup, vision, or a specialist such as 3d or ui`);
  const project = projectAgents(aepIn(where.main, where));
  const visionCap = visionsOf(aepIn(where.main, where)).find((item) => item.slug === fields.vision);
  const cap = effortCap({ project, ...(visionCap ? { vision: { slug: visionCap.slug, cap: visionCap.cap } } : {}) });
  // The parent may set a builder's tier and level; every other role keeps its
  // blueprint, and a reviewer never drops below the builder it reviews.
  const builderTier = roleTier('builder', { spec: fields.model, project: project.model });
  const asked = flag('tier');
  if (asked && !isModelTier(asked)) throw new Stop(`--tier ${asked} is not a tier: ${MODEL_TIERS.join(', ')}`);
  const own = role === 'builder' || !ROLES[role];
  let tier = own && asked ? asked : roleTier(role, { spec: fields.model, project: project.model, builder: builderTier });
  // A parent may raise a fixed role's tier, never lower it below its blueprint;
  // nobody lowers a role below its minimum.
  if (asked && !own && tierRank(asked) > tierRank(tier)) tier = asked;
  const minimum = roleMinimum(role);
  const lowered = tierRank(tier) < tierRank(minimum) ? tier : null;
  if (lowered) tier = minimum;
  // Work that failed, hedged or traced to its model is redone by something
  // stronger, and recorded: a model-traced failure is a routing bug.
  const escalate = flag('escalate');
  if (flag('level') && effortRank(flag('level')) < 0) throw new Stop(`--level ${flag('level')} is not a level: low, medium, high, xhigh or max`);
  const wantedLevel = flag('level') && own ? flag('level') : null;
  const avoid = flag('avoid');
  const roster = modelRoster();
  const reach = providerReach({ list: flag('reach') });
  const avoidEntry = avoid ? roster.entries.find((entry) => entry.id === avoid) ?? { id: avoid, provider: null } : null;
  const trigger = flag('when') ?? flag('reason');
  // A launch that failed on access or billing: that model sits out, and its fallback runs.
  const failed = (flag('failed') ?? '').split(',').map((item) => item.trim()).filter(Boolean);
  const options = { role, when: trigger, avoid: avoidEntry, reach, failed };
  const job = jobOf(roster, options, { tier, spec: fields.effort, cap, wantedLevel });
  const { levelOf, alone } = job;
  let { pick, level } = job;
  let step = null;
  if (escalate) {
    const ran = { tier, level: flag('level') ? levelWithin(flag('level'), { cap: cap.level }) : level };
    const up = escalateModel(roster, { ...options, ran, cap: cap.level, level: levelOf, why: escalate });
    step = { ran, from: `${pick.model?.id ?? 'the runtime\'s own model'} at ${ran.level}`, to: up.to, model: up.pick.model?.id ?? pick.model?.id ?? 'the runtime\'s own model' };
    pick = up.pick;
    level = up.level;
  }
  const notes = [...pick.notes];
  if (alone && !escalate) notes.push(`${pick.model.id} serves strong and frontier, so frontier runs it at ${level}`);
  if (pick.raise && !wantedLevel && !escalate) {
    const raised = levelUp(level, cap.level);
    if (raised !== level) notes.push(`it runs a level higher, ${raised}, in place of ${pick.unreachable}`);
    level = raised;
  }
  if (lowered) notes.push(`a ${role} runs on ${tier} or above, so --tier ${lowered} is not used: fast is only for scouts, lookups and mechanical work`);
  if (escalate) {
    const next = `If this fails too, escalate with --tier ${pick.tier} --level ${level}`;
    notes.push({
      model: `escalated from ${step.from} to ${step.model} at ${level}: ${escalate}. ${next}. A failure that traces to a model is a routing bug: raise the role's tier in the roster or its blueprint`,
      level: `escalated from ${step.from} to ${level} on the same model, the strongest the roster has for ${role}: ${escalate}. ${next}`,
    }[step.to] ?? `nothing stronger is left for ${role} than ${step.from}: ${escalate}. Running it again changes nothing: change the approach, split the problem, or ask the human for a stronger model or a higher level: max only by their word, --level max`);
  }
  if (flag('level') && !own && !escalate) notes.push(`a ${role} runs at its blueprint's level, so --level ${flag('level')} is not used`);
  if (wantedLevel && level !== wantedLevel && effortRank(wantedLevel) > effortRank(cap.level)) notes.push(`level ${wantedLevel} is above the cap, ${cap.level} (${cap.from}): it runs at ${cap.level}; ${capAskPlace(cap)}`);
  const why = pick.trigger && !escalate ? `; when: ${pick.trigger}` : flag('reason') && !flag('when') ? `; why: ${flag('reason')}` : '';
  const hint = pick.model?.when?.length ? `; for: ${pick.model.when.join('; ')}` : pick.model?.good_for ? `; for: ${pick.model.good_for}` : '';
  const fell = pick.fell_back ? `; fell back from ${pick.fell_back.from} (${pick.fell_back.why}) to ${pick.fell_back.via}` : '';
  const line = `${role}: ${pick.model ? `${pick.model.id}${pick.model.provider ? ` (${pick.model.provider})` : ''}` : 'the runtime\'s own model'}, tier ${pick.tier}, level ${level}${why}${hint}${fell}${escalate ? `; ${step.to ? `escalated from ${step.from}` : 'nothing stronger is left'}: ${escalate}` : ''}${pick.fallback ? `; ${pick.fallback}` : ''}`;
  let logged = null;
  if (args.flags.log || escalate || pick.fell_back) {
    logged = path.join(root, 'scratch', effort, 'log.md');
    fs.mkdirSync(path.dirname(logged), { recursive: true });
    if (!fs.existsSync(logged)) fs.writeFileSync(logged, `# ${effort}: local log\n\nThis machine's model picks and review resets. Never committed; never in a pull request.\n\n`, 'utf8');
    fs.appendFileSync(logged, `- ${new Date().toISOString()} ${line}\n`, 'utf8');
  }
  return {
    effort,
    role,
    tier: pick.tier,
    level,
    model: pick.model,
    fallback: pick.fallback,
    ...(pick.trigger ? { trigger: pick.trigger } : {}),
    ...(pick.unreachable ? { unreachable: pick.unreachable } : {}),
    ...(pick.fell_back ? { fell_back: pick.fell_back } : {}),
    ...(step?.to ? { escalated: { from: step.ran, to: { tier: pick.tier, level }, by: step.to, why: escalate } } : {}),
    ...(step && !step.to ? { topped: true } : {}),
    reach: reach.from,
    notes,
    ...(logged ? { logged } : {}),
    summary: `${line}${notes.length ? `. ${notes.join('. ')}` : ''}${logged ? `. Logged in ${logged}` : ''}`,
  };
}

// --- bodies on the forge ----------------------------------------------------------------

/** `body` with its fenced and inline code blanked, offsets kept: a marker quoted there is shown, not written. */
function codeBlanked(body) {
  const blank = (match) => match.replace(/[^\r\n]/g, ' ');
  return body.replace(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, blank).replace(/`[^`\n]*`/g, blank);
}

/** The 5.1 to 5.3 comment's markers, as AEP wrote them: an effort's path, or a vision by slug or path. */
const EFFORT_MARK = /^\s*effort:\s*\S*efforts\/[^/\s]+\/?\s*$/m;
const VISION_MARK = /^\s*vision:\s*(?:\S*\/)?([^/\s]+?)(?:\.md)?\s*$/m;

/** The visions this repository has, by slug: a `vision:` marker counts only for one of them. */
function visionSlugs(where) {
  return new Set(visionsOf(aepIn(where.main, where)).map((vision) => vision.slug));
}

/**
 * The AEP marker blocks in a body outside code, in order, wherever they sit:
 * the bare HTML comment of 5.1 to 5.3, and the `AEP` fold of 5.0 or layout 1.
 * A comment counts only in the shape AEP wrote it, an effort's path or a vision
 * this repository has (`visions`), so a comment a person left (`effort: medium,
 * I think`) is never taken. A fold's own fence is read from the body itself.
 */
function markerBlocks(body, visions) {
  const blocks = [];
  for (const match of codeBlanked(body).matchAll(/<!--([\s\S]*?)-->|<details>\s*<summary>AEP<\/summary>[\s\S]*?<\/details>/g)) {
    const comment = match[1] !== undefined;
    const text = comment ? match[1] : body.slice(match.index, match.index + match[0].length);
    const vision = VISION_MARK.exec(text)?.[1];
    const ours = comment ? EFFORT_MARK.test(text) || Boolean(vision && visions.has(vision)) : /^\s*(?:effort|vision):/m.test(text);
    if (ours) blocks.push({ start: match.index, end: match.index + match[0].length, text });
  }
  return blocks;
}

/** The vision a body's fold names, else its last marker block, as `vision: <slug>` or `vision: .aep/visions/<slug>.md`. */
function visionOfBody(body, visions) {
  const { fold } = parseFold(body);
  if (fold) return fold.vision === 'none' ? null : fold.vision;
  for (const block of markerBlocks(body, visions).reverse()) {
    const line = VISION_MARK.exec(block.text);
    if (line) return line[1];
  }
  return null;
}

/**
 * `body` with its AEP section replaced by `fold`, which goes last: each marker
 * block is taken out with the blank lines after it, then `withFold` ends the
 * body with the fold. Every other byte is the body's own.
 */
function rewrittenBody(body, fold, visions) {
  let rest = body;
  for (const block of markerBlocks(body, visions).reverse()) rest = rest.slice(0, block.start) + rest.slice(block.end).replace(/^\s+/, '');
  return withFold(rest, fold);
}

/**
 * What `aep bodies` does with one open pull request or issue: the AEP section it
 * has (`before`), the fold it gets (`after`) and the new body, or why it is left.
 * Only a body AEP wrote is a candidate, known by its own marker: a label proves
 * nothing, since the label job labels a person's pull request too.
 */
function bodyPlan(where, index, visions, kind, item) {
  const body = String(item.body ?? '');
  const base = { number: item.number, kind, title: item.title ?? null, text: body };
  const { fold: current, problems } = parseFold(body);
  if (!current && aepFoldLast(body) && /^```aep/m.test(body)) return { ...base, action: 'skipped', reason: `its AEP fold is malformed: ${problems.join('; ')}` };
  const effort = effortOfBody(body);
  const vision = effort ? null : visionOfBody(body, visions);
  if (!effort && !vision) return { ...base, action: 'skipped', reason: 'not AEP\'s: no effort or vision marker' };
  const named = { ...base, name: effort ?? `vision ${vision}`, ...(effort ? { effort } : { vision }) };
  let values;
  if (effort) {
    if (!index.has(effort)) return { ...named, action: 'skipped', reason: `no local branch holds ${effort} open: fetch its branch, or close the ${kind === 'pr' ? 'pull request' : 'issue'}` };
    try {
      values = foldValues(where, effort, { bypass: current && current.bypass !== 'none' ? current.bypass : null, index });
    } catch (error) {
      if (error instanceof Stop) return { ...named, action: 'skipped', reason: error.message };
      throw error;
    }
  } else {
    if (!VISION_SLUG.test(vision) || !visions.has(vision)) return { ...named, action: 'skipped', reason: `vision: "${vision}" names no vision of this repository` };
    values = visionFoldValues(where, vision);
  }
  const after = renderFold(values);
  const next = rewrittenBody(body, after, visions);
  if (next.trim() === body.trim()) return { ...named, action: 'unchanged' };
  const before = markerBlocks(body, visions).map((block) => body.slice(block.start, block.end)).join('\n\n');
  return { ...named, action: 'rewrite', before, after, body: next };
}

/** The numbers `--apply` names, `12,15` or `#12,#15`: null for every changed body. */
function approved(value) {
  if (value === true || value === undefined) return null;
  const numbers = String(value).split(/[,\s]+/).filter(Boolean).map((part) => part.replace(/^#/, ''));
  if (!numbers.length || numbers.some((part) => !/^\d+$/.test(part))) throw new Stop(`--apply takes pull request and issue numbers, as 12,15; got "${value}"`);
  return new Set(numbers.map(Number));
}

/** A block of text indented under an item's line. */
function indented(label, text) {
  return [`  ${label}:`, ...String(text).split(/\r?\n/).map((line) => `    ${line}`)];
}

/** Every open pull request and issue, as `aep bodies` would treat it. Stops where the forge cannot be read. */
function bodyItems(root, where) {
  const { tracker } = readSettings(root);
  const byHand = `end each open body with the fold by hand: aep fold <effort> --body <file>, or --vision <slug> for a vision's issue`;
  if (tracker !== 'github') {
    throw new Stop(`aep bodies reads GitHub alone, and the tracker is ${tracker}. ${tracker === 'none' ? 'With tracker: none AEP wrote no bodies, so any written by hand move over by hand' : 'Move the open merge requests and issues over by hand'}: ${byHand}`);
  }
  const listed = [];
  for (const [kind, fields] of [['pr', 'number,body,headRefName,title'], ['issue', 'number,body,title']]) {
    const list = forge(where.repo, [kind, 'list', '--state', 'open', '--limit', '1000', '--json', fields]);
    if (list.missing) throw new Stop(`gh is not installed, so the open bodies cannot be read: install gh, or ${byHand}`);
    if (!list.ok) throw new Stop(`gh ${kind} list failed: ${lastLines(list.stderr || list.stdout || list.error)}`);
    const items = parseJson(list.stdout);
    if (!Array.isArray(items)) throw new Stop(`gh ${kind} list did not answer with a list: ${lastLines(list.stdout)}`);
    listed.push(...items.map((item) => [kind, item]));
  }
  const index = effortIndex(where);
  const visions = visionSlugs(where);
  return listed.map(([kind, item]) => bodyPlan(where, index, visions, kind, item));
}

/**
 * `aep bodies [--apply [<n>,...]] [--json]` moves the AEP section of each open
 * pull request's and issue's body to the 5.4 fold. Only bodies AEP wrote are
 * touched, and in them only the AEP section: the old marker goes, the fold
 * `aep fold` writes ends the body, and every other byte stays. A dry run shows
 * each one's before and after; `--apply` writes them all, or only the numbers
 * it lists. Run again, it finds nothing to change.
 */
function bodies(root, args) {
  const where = locate(root);
  const apply = args.flags.apply !== undefined;
  const only = approved(args.flags.apply);
  const items = bodyItems(root, where);
  const unknown = only ? [...only].filter((number) => !items.some((item) => item.number === number && item.action === 'rewrite')) : [];
  if (unknown.length) throw new Stop(`--apply names ${unknown.map((number) => `#${number}`).join(', ')}, which aep bodies would not rewrite; nothing was written. Run it without --apply to see the list`, { unknown });
  for (const item of items) {
    if (!apply || item.action !== 'rewrite') continue;
    if (only && !only.has(item.number)) {
      item.action = 'unlisted';
      continue;
    }
    const edit = forge(where.repo, [item.kind, 'edit', String(item.number), '--body-file', '-'], { input: item.body });
    if (edit.ok) item.action = 'rewrote';
    else Object.assign(item, { action: 'failed', reason: `gh ${item.kind} edit failed: ${lastLines(edit.stderr || edit.stdout || edit.error)}` });
  }
  const said = { rewrite: 'would rewrite', rewrote: 'rewrote', unlisted: 'would rewrite, not in --apply', unchanged: 'unchanged', skipped: 'skipped', failed: 'failed' };
  const lines = items.flatMap((item) => [
    `#${item.number} ${item.kind}${item.name ? ` ${item.name}` : ''}: ${said[item.action]}${item.reason ? ` (${item.reason})` : ''}`,
    ...(item.action === 'rewrite' ? [...indented('before', item.before), ...indented('after', item.after)] : []),
  ]);
  const count = (action) => items.filter((item) => item.action === action).length;
  const failed = count('failed');
  const summary = apply
    ? `rewrote ${count('rewrote')}, ${count('unchanged')} unchanged, ${count('skipped')} skipped${count('unlisted') ? `, ${count('unlisted')} not in --apply` : ''}${failed ? `, ${failed} failed` : ''}`
    : `dry run: ${count('rewrite')} would be rewritten, ${count('unchanged')} unchanged, ${count('skipped')} skipped${count('rewrite') ? '; aep bodies --apply writes them, --apply <n>,... only those' : ''}`;
  return {
    items: items.map(({ body, text: _text, ...rest }) => (args.flags.json === true && body !== undefined ? { ...rest, body } : rest)),
    text: `${[...lines, summary].join('\n')}\n`,
    ...(failed ? { stop: `${failed} body edit(s) failed; fix what gh names, then run aep bodies --apply again` } : {}),
    summary,
  };
}

/**
 * `aep word <term> <meaning>` appends a term the human may want to keep to
 * their private list, `~/.aep/words.md`: one line a term, with the date, the
 * project and `--source`. Learning is on the side: nothing reads the file, a
 * term already there is left, and nothing here ever fails the caller.
 */
function word(argv) {
  const done = (summary, extra = {}) => ({ code: 0, output: { ...extra, summary } });
  let args;
  try {
    args = parseArgs(argv);
  } catch (error) {
    return done(`nothing recorded: ${error.message}`);
  }
  const [term, ...rest] = args.positional;
  const meaning = rest.join(' ').trim();
  if (!term || !meaning) return done('nothing recorded: usage: aep word <term> <meaning> [--source <link>] [--project <name>]');
  const clean = (value) => String(value).replace(/\s+/g, ' ').replace(/\u00b7/g, '-').trim();
  const file = path.join(aepHome(), 'words.md');
  try {
    let project = typeof args.flags.project === 'string' ? args.flags.project : null;
    if (!project) {
      const common = git(process.cwd(), ['rev-parse', '--path-format=absolute', '--git-common-dir'], { allowFail: true });
      project = common ? path.basename(path.dirname(common)) : path.basename(process.cwd());
    }
    const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    const key = clean(term).toLowerCase();
    const known = text.split(/\r?\n/).some((line) => (/^- [^\u00b7]*\u00b7 ([^\u00b7]+?) \u00b7/.exec(line)?.[1] ?? '').toLowerCase() === key);
    if (known) return done(`${clean(term)} is already in ${file}`, { file });
    const head = text ? '' : '# Words\n\nTerms met along the way, one a line: date \u00b7 term \u00b7 meaning \u00b7 project \u00b7 source. Private to you: nothing in AEP reads this file.\n\n';
    const source = typeof args.flags.source === 'string' ? clean(args.flags.source) : 'none';
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.appendFileSync(file, `${head}${text && !text.endsWith('\n') ? '\n' : ''}- ${new Date().toISOString().slice(0, 10)} \u00b7 ${clean(term)} \u00b7 ${clean(meaning)} \u00b7 ${clean(project)} \u00b7 ${source}\n`, 'utf8');
    return done(`added ${clean(term)} to ${file}`, { file });
  } catch (error) {
    return done(`nothing recorded: ${error.message}`);
  }
}

/** `aep settings`: what is in force and from where, or with `--move` the move of what an earlier release kept elsewhere. */
function settings(root, args) {
  const where = locate(root);
  if (args.flags.tests) {
    const base = resolveBase(where.repo);
    const said = testsHere(path.dirname(root), { settings: settingsOf(root).fields, base: base ? baseName(base, where.repo) : 'main' });
    return { ...said, summary: said.why };
  }
  if (!args.flags.move) return showSettings(root);
  const apply = args.flags.apply !== undefined;
  if (args.flags.home) return moveHome({ apply, repos: path.resolve(args.flags.repos ?? path.dirname(where.main)) });
  return moveProject(root, { apply });
}

/**
 * `aep upgrade [--from <aep>] [--json]`: everything that still has an older
 * release's shape, numbered, for the human to approve from. It changes nothing.
 * `--from` is the folder holding AEP's files, whose kit and labels the
 * repository's are read against.
 * `--apply "<file>@<id>,..."` writes the new text it showed for an `AGENTS.md`
 * or a global instructions file, and removes a `CLAUDE.md` whose words
 * `AGENTS.md` holds, for the files the human accepted; the id is the change's
 * own, so a text that moved on since is refused, not written. A text drafted
 * under `.aep/scratch/upgrade/` is shown and written the same way.
 */
function upgrade(root, args) {
  const where = locate(root);
  if (args.flags.apply !== undefined) return rewrite(root, args.flags.apply, { at: where.main });
  const from = args.flags.from ? path.resolve(args.flags.from) : null;
  if (from && !fs.existsSync(path.join(from, 'protocol.md'))) throw new Stop(`--from names the folder holding AEP's files, and there is no protocol.md in ${from}`);
  const board = boardFor(where.main);
  const { tracker } = readSettings(root);
  let items = null;
  let labels = null;
  if (tracker !== 'none') {
    try {
      items = { items: bodyItems(root, where) };
      const list = forge(where.repo, ['label', 'list', '--limit', '1000', '--json', 'name']);
      const read = list.ok ? parseJson(list.stdout) : null;
      labels = Array.isArray(read) ? read.map((label) => label.name) : null;
    } catch (error) {
      if (!(error instanceof Stop)) throw error;
      items = { why: error.message };
    }
  }
  return survey(root, { at: where.main, efforts: board.efforts, visions: board.visions, bodies: items, labels, from, ...(args.flags.repos ? { repos: path.resolve(args.flags.repos) } : {}) });
}

/** The most characters a note may have: one line beside the effort's name. */
const NOTE_MAX = 140;
/** The least time between two notes on one effort, unless its stage or its ticks moved. */
const NOTE_EVERY_MS = 10 * 60000;

/**
 * `aep note <effort> <words>`: what the effort is doing now, one line that the
 * board shows on its lane until the next one. It is the only part a model has
 * in the board, so it is rationed here, not by asking: one line, and one in ten
 * minutes unless the effort moved on. One too soon is dropped with success, so
 * nobody spends another turn on it. This machine's alone, in the main
 * checkout's scratch; it runs no git.
 */
function note(root, args) {
  const [name, ...words] = args.positional;
  const text = words.join(' ').replace(/\s+/g, ' ').trim();
  if (!name || !text) throw new Stop('usage: aep note <effort> "<what it is doing now>"');
  if (text.length > NOTE_MAX) throw new Stop(`a note is one line, ${NOTE_MAX} characters at most; this is ${text.length}`);
  // From the effort's own worktree, or the main checkout, where a vision's thread works: only a surface elsewhere is asked of git.
  const main = mainAep(root);
  const listed = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir) : []);
  const [trees, aepName] = [path.join(main, 'worktrees'), path.basename(main)];
  let [effort, at] = [pickEffort(listed(path.join(root, 'efforts')), name), root];
  if (!effort && (effort = pickEffort(listed(trees), name))) at = path.join(trees, effort, aepName);
  if (!effort || !fs.existsSync(path.join(at, 'efforts', effort))) {
    const { efforts } = boardFor(path.dirname(main));
    effort = pickEffort(efforts.filter((one) => one.surface).map((one) => one.effort), name);
    if (!effort) throw new Stop(`no open effort is named ${name}`);
    at = path.join(efforts.find((one) => one.effort === effort).surface, aepName);
  }
  const { fields, body } = readSpec(path.join(at, 'efforts', effort));
  const moved = `${noteStage(fields)} ${checksOf(body).ticked}`;
  const file = path.join(main, 'scratch', effort, 'now.md');
  const stat = fs.statSync(file, { throwIfNoEntry: false });
  const [, before] = stat ? fs.readFileSync(file, 'utf8').split('\n') : [];
  const wait = stat && before === moved ? NOTE_EVERY_MS - (Date.now() - stat.mtimeMs) : 0;
  if (wait > 0) return { effort, kept: false, summary: `not needed: ${effort} has a note from the last ${NOTE_EVERY_MS / 60000} minutes and has not moved on. Carry on with the work` };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${text}\n${moved}\n`, 'utf8');
  return { effort, kept: true, note: text, summary: `noted on ${effort}'s lane of the board` };
}

/** What finished efforts took here, by level, from the `took:` that closing wrote: `{ high: [ms, …] }`. */
function tookHere(root) {
  const took = {};
  const dir = path.join(root, 'efforts');
  for (const name of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
    if (!fs.existsSync(path.join(dir, name, 'spec.md'))) continue;
    const { fields } = readSpec(path.join(dir, name));
    const ms = fields.status === 'implemented' ? spanOf(fields.took) : null;
    if (ms) (took[fields.effort ?? 'medium'] ??= []).push(ms);
  }
  return took;
}
const middle = (list) => [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) / 2)];
/** Those in words, for `level` alone or for each: what an estimate starts from. */
function tookWords(root, level = null) {
  const took = tookHere(root);
  const said = EFFORT_CAPS.filter((one) => took[one] && (!level || one === level)).map((one) => `${one} ${spanWords(middle(took[one]))} (the middle of ${took[one].length})`);
  const base = said.length ? `finished efforts took, by level: ${said.join(', ')}` : `no finished effort${level ? ` at ${level}` : ''} has a time here yet, so your own estimate is the first`;
  const moved = movedHere(root);
  return [base, aimHere(root), moved.length ? `What moved their times: ${moved.join('; ')}` : null].filter(Boolean).join('. ');
}

/** How few finished efforts say nothing yet about the next one. */
const FEW = 3;
/** How far over the middle of its level a first estimate goes before it is told so. */
const WELL_OVER = 1.5;

/** Whether estimates here run high or low, from what each finished effort first set and then took, or null where they hold. */
function aimHere(root) {
  const dir = path.join(root, 'efforts');
  const shares = (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter((name) => fs.existsSync(path.join(dir, name, 'spec.md'))).map((name) => {
    const { fields } = readSpec(path.join(dir, name));
    const [first] = timesOf(fields.time) ?? [];
    const took = fields.status === 'implemented' ? spanOf(fields.took) : null;
    return first && took ? took / first.ms : null;
  }).filter(Boolean);
  const share = shares.length >= FEW ? middle(shares) : 1;
  return share > 0.7 && share < 1.3 ? null : `Estimates here run ${share < 1 ? 'high' : 'low'}: the middle one took ${Math.round(share * 100)}% of the time it first set, so set ${share < 1 ? 'less' : 'more'}`;
}

/** What made the last few finished efforts pass their first time, so the next estimate counts on it: `#12 2h to 4h (the provider changed)`. */
function movedHere(root, most = 3) {
  const dir = path.join(root, 'efforts');
  const names = fs.existsSync(dir) ? fs.readdirSync(dir).filter((name) => fs.existsSync(path.join(dir, name, 'spec.md'))) : [];
  const number = (name) => Number(/^\d+/.exec(name)?.[0] ?? 0);
  return names.sort((a, b) => number(b) - number(a)).map((name) => {
    const { fields } = readSpec(path.join(dir, name));
    const set = fields.status === 'implemented' ? timesOf(fields.time) ?? [] : [];
    return set.length > 1 && set.at(-1).ms > set[0].ms ? `${number(name) ? `#${number(name)}` : name} ${spanWords(set[0].ms)} to ${spanWords(set.at(-1).ms)} (${set.slice(1).map((one) => one.why).join(', then ')})` : null;
  }).filter(Boolean).slice(0, most);
}

/**
 * `aep time [<effort>] [<2h>] [--why "<…>"]`: the working time an effort aims
 * for. Without an effort, what finished ones took, to estimate from. With a
 * time it is written to the spec's `time:`, after the ones before it, with what it
 * counts on or why it moved, so the spec keeps what was first set. What was worked is the
 * hooks' count, never a guess.
 */
function time(root, args) {
  const [name, ...rest] = args.positional;
  if (!name) return { took: tookHere(root), summary: tookWords(root) };
  const known = fs.existsSync(path.join(root, 'efforts')) ? fs.readdirSync(path.join(root, 'efforts')) : [];
  const effort = pickEffort(known, name);
  if (!effort) throw new Stop(`no effort named ${name} is in this checkout: run it in the effort's own worktree`);
  const file = path.join(root, 'efforts', effort, 'spec.md');
  const { fields } = readSpec(path.dirname(file));
  const typical = tookWords(root, fields.effort ?? 'medium');
  const worked = workedOn(mainAep(root), effort);
  const set = timesOf(fields.time);
  if (set === null) throw new Stop(`${effort}: time: is "${fields.time}", and takes ${TIME_SAYS}`);
  const words = (value) => timeWords({ time: value, took: fields.took, worked });
  if (!rest.length) return { effort, set: fields.time ?? null, worked, summary: `${effort}: ${words(fields.time) ?? 'no time is set'}. ${typical.charAt(0).toUpperCase()}${typical.slice(1)}` };
  const ms = spanOf(rest.join(' '));
  if (!ms) throw new Stop(`"${rest.join(' ')}" is no working time: write 2h, 90m or 1h 30m`);
  if (fields.status === 'implemented') throw new Stop(`${effort} is closed, so its time stays as it was`);
  const why = typeof args.flags.why === 'string' ? args.flags.why.replace(/[()"\\\r\n]+/g, ' ').replace(/\s+/g, ' ').trim() : '';
  if (set.at(-1)?.ms === ms) {
    // The same time with a new reason: the reason joins the one it has.
    const had = set.at(-1).why;
    if (!why || `; ${had ?? ''}; `.includes(`; ${why}; `)) return { effort, set: fields.time, worked, summary: `${effort}: ${words(fields.time)}, as it was` };
    const said = String(fields.time).trim();
    const same = had ? `${said.replace(/\)$/, '')}; ${why})` : `${said.replace(/ \(\)$/, '')} (${why})`;
    fs.writeFileSync(file, setField(fs.readFileSync(file, 'utf8'), 'time', `"${same}"`), 'utf8');
    return { effort, set: same, worked, summary: `${effort}: ${words(same)}, the time as it was and the reason added. It goes in with your next commit` };
  }
  if (set.length && !why) throw new Stop(`${effort} has a time already (${fields.time}): say why it moves, --why "<what took longer, or less>"`);
  // An estimate is what the work needs, with nothing added to be safe: it says what it counts on, and is told where such efforts took far less.
  const like = tookHere(root)[fields.effort ?? 'medium'] ?? [];
  if (!set.length && !why) throw new Stop(`say what ${spanWords(ms)} counts on: --why "<the parts of it, or that the human gave it>". ${typical.charAt(0).toUpperCase()}${typical.slice(1)}`);
  const high = !set.length && like.length >= FEW && ms > middle(like) * WELL_OVER ? `. That is well over the ${spanWords(middle(like))} finished efforts at this level took (the middle of ${like.length}): set less unless the reason holds` : '';
  const next = set.length ? `${fields.time}, then ${spanWords(ms)} (${why})` : `${spanWords(ms)} (${why})`;
  fs.writeFileSync(file, setField(fs.readFileSync(file, 'utf8'), 'time', `"${next}"`), 'utf8');
  return { effort, set: next, worked, summary: `${effort}: ${words(next)}. It goes in with your next commit${high}` };
}

// --- grants -----------------------------------------------------------------------------

/** The acts `allow:` names, in words a person decides on, as `grants.mjs`, the hook that writes the answer down, has them. */
const ACTS = {
  'force-push': 'replace a branch it already pushed',
  'push-base': 'push straight to the main branch',
  'push-tags': 'push version tags',
  publish: 'publish packages',
  release: 'create releases',
  'write-outside': 'write files outside the project',
  stack: 'start on top of work that has not merged',
};

/** What the question offers, as `grants.mjs` has it. */
const LET = (acts = []) => [
  { label: 'Go on by itself', description: 'It merges once the required checks pass, also past a check that cannot run, such as one that is out of credit. It makes the small decisions you can undo, and lists each for you.' },
  { label: 'Merge when checks pass', description: 'It merges its own pull request once the required checks pass, and asks for anything else.' },
  ...(acts.length ? [{ label: `All of that, and ${acts.join(', ')}`, description: `It goes on by itself, and it may ${acts.map((act) => ACTS[act]).join('; ')}.` }] : []),
  { label: 'Ask me each time', description: 'It stops when it is ready, and you merge.' },
];

/** The question for the human's usual answer for this project's new efforts. */
function usualQuestion(aepDir, project = null) {
  const now = usualWord(aepDir);
  const ask = { question: `What may each new effort in ${project ? `the project ${project}` : 'this project'} do without asking you again?`, header: 'Permissions', multiSelect: false, options: LET() };
  return {
    for: 'new-efforts', now, into: { kind: 'new-efforts', file: path.join(aepDir, 'settings.local.md') }, ask: { questions: [ask] },
    summary: `new efforts in ${project ? `the project ${project}` : 'this project'}: ${now ? `their usual answer is ${now}` : 'no usual answer yet'}. To ask, give \`ask\` to the question tool as it stands, no answer filled in; the hook writes the option they pick`,
  };
}

/**
 * `aep may [--session <id>]`: the human's yes that covers the work here, and
 * the facts about it, for the hook that asks an agent to think once more before
 * it hands them a question. The effort worked on here, else the vision the
 * session runs. `state` is `none` where nothing was granted.
 */
function may(root, args) {
  const where = locate(root);
  const aepDir = aepIn(where.main, where);
  const here = same(where.repo, where.main) ? null : effortHere(where, undefined, { soft: true, usage: 'aep may' });
  if (here?.effort) {
    const spec = readSpec(path.join(aepIn(here.surface, where), 'efforts', here.effort));
    const grant = grantsFor(where, spec.fields);
    const words = mayWords(where, spec.fields);
    if (!words || spec.status === 'implemented' && !grant.merge) return { state: 'none', for: here.effort, summary: `${here.effort}: nothing was granted` };
    const checks = checksOf(spec.body);
    const facts = [
      `${checks.ticked} of ${checks.total} checks are ticked${checks.mine.length ? `; next: ${checks.mine[0]}` : ''}`,
      spec.status === 'implemented' ? 'it is closed, and land merges it' : null,
    ].filter(Boolean);
    return { state: 'yes', for: here.effort, may: words, merge: Boolean(grant.merge), product: Boolean(grant.product), facts, summary: `${here.effort} may ${words}` };
  }
  const slug = sessionVision(aepDir, typeof args.flags.session === 'string' ? args.flags.session : undefined);
  const vision = slug ? visionsOf(aepDir).find((item) => item.slug === slug) : null;
  if (!vision) return { state: 'none', summary: 'no effort is worked on here, and this session runs no vision' };
  const words = mayWords(where, { vision: slug });
  if (!words) return { state: 'none', for: slug, summary: `${slug}: nothing was granted` };
  const grant = grantsFor(where, { vision: slug });
  const open = [...effortIndex(where).keys()].filter((effort) => {
    const branch = branchFrom(effortIndex(where), effort);
    return frontmatterOf(specText(where, effort, branch) ?? '').vision === slug;
  });
  return { state: 'yes', for: slug, may: words, merge: Boolean(grant.merge), product: Boolean(grant.product), facts: [open.length ? `its open efforts: ${open.join(', ')}` : 'it has no open effort'], summary: `${slug} may ${words}` };
}

/**
 * `aep grants <effort|vision> [--for <act>,<act>]`: what the human lets it do
 * without them, the question that asks, and what the runtime's own check
 * refused it. The question goes to them word for word: a hook writes the option
 * they pick into the spec or the vision file, and knows it by its words.
 */
function grants(root, args) {
  const where = locate(root);
  const [name] = args.positional;
  const aepDir = aepIn(where.main, where);
  if (args.flags['new-efforts']) return usualQuestion(aepDir, args.flags.elsewhere ? where.main.replace(/\\/g, '/') : null);
  if (!name) throw new Stop('usage: aep grants <effort|vision> [--for release,publish] [--elsewhere] | --new-efforts [--elsewhere]');
  const visionFile = path.join(aepDir, 'visions', `${name}.md`);
  const vision = VISION_SLUG.test(name) && fs.existsSync(visionFile) ? name : null;
  // A vision needs no look at how far each branch is, which is most of the time this takes.
  const index = vision ? new Map() : effortIndex(where);
  const effort = vision ? null : pickEffort([...index.keys()], name) ?? name;
  if (effort && !/^[a-z0-9][a-z0-9-]*$/.test(effort)) throw new Stop(`${name} is not an effort or a vision here`);
  const open = index.has(effort);
  if (effort && !open && /^\d+-/.test(effort) && [root, aepDir].some((dir) => fs.existsSync(path.join(dir, 'efforts', effort)))) throw new Stop(`${effort} is finished, so there is nothing left to let it do`);
  const slug = effort?.replace(/^\d+-/, '');
  const draft = effort && !open ? [root, aepDir].map((dir) => path.join(dir, 'scratch', slug, 'spec.md')).find((file) => fs.existsSync(file)) : null;
  const fields = vision ? readArtifact(visionFile).fields
    : open ? frontmatterOf(specText(where, effort, branchFrom(index, effort)) ?? '')
      : draft ? readArtifact(draft).fields : {};
  const has = grantsFor(where, fields);
  if (vision && fields.product === 'vision') has.product = 'spec';
  const allow = [].concat(fields.allow ?? []).map(String).filter((act) => Object.hasOwn(ACTS, act));
  // An effort of a vision has what the vision has, so the vision is what is asked about, unless the effort has a yes of its own to take back.
  const from = !vision && typeof fields.vision === 'string' && VISION_SLUG.test(fields.vision) && fs.existsSync(path.join(aepDir, 'visions', `${fields.vision}.md`)) ? fields.vision : null;
  if (from && !saysYes(fields) && fields.grants !== 'own' && !args.flags.own) {
    const its = grants(root, { ...args, positional: [from] });
    return { ...its, effort, merge: has.merge, bypass: has.bypass, product: has.product, refused: refusedOf(aepDir, effort), summary: `${effort} may do what its vision may, so this asks for all of the vision's efforts, in the vision's thread; --own asks about this one alone. ${its.summary}` };
  }
  // Kept is for work that has no name but its slug yet: an answer for anything else would lie where nobody reads it.
  if (effort && !open && !draft) {
    if (/^\d+-/.test(effort)) throw new Stop(`no open effort is called ${effort} in this clone: fetch its branch and open it, aep open ${effort}, then ask`);
    const taken = pickEffort([...new Set([...mergedEfforts(where, knownBase(where)), ...remoteNames(where)])], effort);
    if (taken) throw new Stop(`${effort} is ${taken}, which is finished, or open on the remote alone. Open that one first, or give new work another slug`);
  }
  // Where the hook writes the answer: the checkout that has the effort's branch, whatever its folder is called.
  // Without one, the branch itself, where the hook commits it: an answer kept beside it could come back after a newer one.
  // It names no `file`: a hook older than this would write one in whatever checkout it stands in.
  const branch = open ? branchFrom(index, effort) : null;
  const held = open ? holderOf(where, branch)?.path : null;
  const surface = held && fs.existsSync(held) ? held : null;
  const into = vision ? { kind: 'vision', file: visionFile }
    : surface ? { kind: 'spec', file: path.join(aepIn(surface, where), 'efforts', effort, 'spec.md') }
      : open ? { kind: 'branch', branch, spec: `${where.aepRel}/efforts/${effort}/spec.md` }
        : draft ? { kind: 'draft', file: draft } : { kind: 'kept', file: path.join(aepDir, 'scratch', slug, 'grants.json') };
  const asked = typeof args.flags.for === 'string' ? args.flags.for.split(',').map((act) => act.trim()).filter(Boolean) : [];
  const unknown = asked.filter((act) => !Object.hasOwn(ACTS, act));
  if (unknown.length) throw new Stop(`${unknown.join(', ')} is no act to grant: ${Object.keys(ACTS).join(', ')}`);
  // An answer sets every field, so what was given already is offered again.
  const acts = from ? [] : Object.keys(ACTS).filter((act) => asked.includes(act) || allow.includes(act));
  const ask = {
    question: vision ? `What may every effort of the vision ${vision} do without asking you again?` : from ? `What may effort ${effort} of the vision ${from} do without asking you again?` : `What may effort ${effort} do without asking you again?`,
    header: 'Permissions',
    multiSelect: false,
    options: [...(from ? [{ label: 'The same as its vision', description: `It may do what ${from} lets all of its efforts do.` }] : []), ...LET(acts)],
  };
  // Asked from a session in another repository, whose hook would look there: the question says where.
  if (args.flags.elsewhere) ask.question = ask.question.replace(' do without', () => ` in the project ${where.main.replace(/\\/g, '/')} do without`);
  const refused = effort ? refusedOf(aepDir, effort) : [];
  // What this answer does not reach, so nobody takes a yes back and believes it gone.
  const alone = vision ? ownYes(where, vision) : [];
  const still = alone.length ? `${alone.join(', ')} ${alone.length === 1 ? 'has a yes of its own in its spec' : 'have a yes of their own in their specs'}, which this answer does not change: ask for each with aep grants`
    : null;
  const words = [has.merge ? `merges itself (${has.merge})` : 'does not merge itself', has.bypass ? `past a stuck check too (${has.bypass})` : null, has.product ? `makes the small decisions (${has.product})` : null, allow.length ? `allow: ${allow.join(', ')}` : null].filter(Boolean).join(', ');
  return {
    for: vision ?? effort, merge: has.merge, bypass: has.bypass, product: has.product, allow, refused, into, still, ...(from ? { under: from } : {}), ask: { questions: [ask] },
    summary: `${vision ?? effort} ${words}${refused.length ? `; the runtime refused it ${refused.length} time${refused.length === 1 ? '' : 's'} this week` : ''}${still ? `; ${still}` : ''}. To ask, give \`ask\` to the question tool as it stands, no answer filled in, beside your other questions if there are any: a hook records the option they pick. Without such a tool or hook, ask it in words and write merge:, bypass:, product: and allow: from their answer${from ? ', with grants: own, or grants: vision where it is the same as its vision' : ''}`,
  };
}

/** Whether a spec's or a vision's own fields let it do anything without the human. */
const saysYes = (fields) => fields.merge === 'auto' || ['effort', 'vision'].includes(fields.product) || fields.bypass === 'allowed' || [].concat(fields.allow ?? []).some((act) => Object.hasOwn(ACTS, String(act)));

/** The open efforts of a vision whose own spec lets them do something, read in their checkouts, or on the branch where none has it. */
function ownYes(where, vision) {
  const found = new Set();
  // A record whose folder was deleted by hand is no checkout.
  const trees = worktreeList(where.repo).filter((tree) => fs.existsSync(tree.path));
  const own = (name, fields) => fields.vision === vision && fields.status !== 'implemented' && saysYes(fields) && found.add(name);
  const alone = localBranches(where).filter((item) => EFFORT_DIR.test(item) && !trees.some((tree) => tree.branch === item));
  const at = (name) => `refs/heads/${name}:${where.aepRel}/efforts/${name}/spec.md`;
  const texts = alone.length ? blobsAt(where.repo, alone.map(at)) : null;
  for (const name of alone) own(name, frontmatterOf((texts ? texts.get(at(name)) : showAt(where.repo, name, `${where.aepRel}/efforts/${name}/spec.md`)) ?? ''));
  for (const tree of trees) {
    const dir = path.join(aepIn(tree.path, where), 'efforts');
    for (const name of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
      if (!fs.existsSync(path.join(dir, name, 'spec.md'))) continue;
      own(name, readSpec(path.join(dir, name)).fields);
    }
  }
  return [...found].sort();
}

/** The last part of every branch the remotes have, as far as the last fetch saw. */
const remoteNames = (where) => (git(where.repo, ['for-each-ref', '--format=%(refname)', 'refs/remotes'], { allowFail: true }) ?? '')
  .split(/\r?\n/).filter(Boolean).map((ref) => ref.split('/').pop());

/** What the runtime's own check refused an effort in the last week, as the hook kept it. */
export function refusedOf(aepDir, effort) {
  const file = path.join(aepDir, 'scratch', 'refused.jsonl');
  if (!fs.existsSync(file)) return [];
  const week = Date.now() - 7 * 24 * 60 * 60 * 1000;
  return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map(parseJson)
    .filter((row) => row?.effort === effort && row.what && row.at > week).map(({ what, reason }) => ({ what, reason }));
}

/** The answer a hook kept for an effort that had no spec yet, or null. */
function keptGrants(where, slug) {
  const file = path.join(aepIn(where.main, where), 'scratch', slug, 'grants.json');
  const said = fs.existsSync(file) ? parseJson(fs.readFileSync(file, 'utf8')) : null;
  if (!said) return null;
  const theirs = (value) => `${value.padEnd(16)} # the human's answer, written by a hook`;
  const decides = ['effort', 'human'].includes(said.product) ? { product: theirs(said.product) } : {};
  return {
    ...decides,
    merge: theirs(said.merge === 'auto' ? 'auto' : 'human'),
    bypass: theirs(said.bypass === 'allowed' ? 'allowed' : 'never'),
    allow: theirs(`[${[].concat(said.allow ?? []).filter((act) => Object.hasOwn(ACTS, act)).join(', ')}]`),
  };
}

// --- footprint --------------------------------------------------------------------------

const scratchOf = (where) => path.join(aepIn(where.main, where), 'scratch');
/** What clearing a footprint never touches, whatever a record says: this repository's own checkouts. */
const fenceOf = (where) => ({ fence: worktreeList(where.repo).map((tree) => tree.path) });

/** One thing left, in words, with which agent made it where a helper did. */
const leftLine = (item) => {
  if (item.kind !== 'file') return `${item.kind} ${item.id}: ${item.what}${item.guess ? ' (known by its words alone, so see whose it is first)' : ''}`;
  const notes = [
    item.by ? `made by ${item.by}` : null,
    item.guess ? 'known by the start of its name alone' : null,
    item.holds ? `holds ${item.holds.map((one) => `${one.path}${one.why ? `, ${one.why}` : ` of ${one.effort ?? 'no effort'}`}`).join(', ')}` : null,
  ].filter(Boolean);
  return `${item.id}${notes.length ? ` (${notes.join('; ')})` : ''}`;
};

/** What `aep close` and the Stop hook say of things that have no answer yet. */
function unanswered(effort, left) {
  return `${effort} left ${left.length} thing${left.length > 1 ? 's' : ''} on this machine: ${left.map(leftLine).join('; ')}. Go through them: aep footprint ${effort} --remove <id>,<id> for what nobody needs any more (all: every file that holds nothing another effort made or you kept, and is known by its whole name); --keep <id> --why "<who still needs it>" for what another agent or the human does; --not-mine <id> for what this effort did not make or start`;
}

/**
 * `aep footprint [<effort>]`: the list of what an effort left on this machine,
 * and the agent's answers to it (`footprint.mjs`). `--when-ticked` is the Stop
 * hook's: it looks only once every check is ticked.
 */
function footprint(root, args) {
  const where = locate(root);
  const scratch = scratchOf(where);
  const [wanted] = args.positional;
  const whenTicked = Boolean(args.flags['when-ticked']);
  const acts = ['remove', 'keep', 'not-mine'].filter((name) => args.flags[name] !== undefined);
  if (acts.length > 1) throw new Stop(`one at a time: ${acts.map((name) => `--${name}`).join(' or ')}`);
  const [act] = acts;
  const why = typeof args.flags.why === 'string' ? args.flags.why.trim() : '';
  if (act === 'keep' && !why) throw new Stop('--keep needs --why "<who still needs it, and for what>"');
  let effort;
  let surface;
  // A closed effort has no worktree and a merged one no branch, and either may still have left something.
  const index = effortIndex(where);
  const open = wanted ? pickEffort([...index.keys()], wanted) : null;
  let gone = null;
  if (wanted && !open) gone = pickEffort([...new Set([...namedIn(scratch), ...mergedEfforts(where, knownBase(where))])], wanted);
  else if (open && !holderOf(where, branchFrom(index, open))) gone = open;
  if (gone) {
    effort = gone;
    surface = surfaceFor(where, gone);
  } else {
    const at = effortHere(where, wanted, { soft: !wanted, usage: 'aep footprint <effort>' });
    const early = at.idle ?? (whenTicked ? unfinishedWork(where, at, ['accepted', 'implemented']) : null);
    if (early && whenTicked) return { state: 'idle', reason: early, summary: `the footprint was not looked at: ${early}` };
    // Outside an effort: the files made here that no effort is named for.
    if (early) effort = null;
    else ({ effort, surface } = at);
  }
  const key = effort ?? NO_EFFORT;
  const roots = effort ? [...new Set([surface, surfaceFor(where, effort)])] : [];
  const look = () => {
    const { others, ...found } = footprintOf(scratch, effort, roots, fenceOf(where));
    return found;
  };
  let now = look();
  const done = [];
  if (act) {
    const asked = String(args.flags[act]).trim();
    const known = (id) => [...now.left, ...now.kept].find((one) => one.id === id || (one.kind === 'file' && same(one.id, id)));
    const ids = act === 'remove' && asked === 'all' ? now.left.filter((item) => item.kind === 'file' && !item.holds && !item.guess).map((item) => item.id)
      : known(asked) ? [asked] : asked.split(',').map((part) => part.trim()).filter(Boolean);
    const shared = act === 'remove' ? ids.map(known).filter((item) => item?.holds) : [];
    if (shared.length) throw new Stop(`${shared.map(leftLine).join('; ')}: removing it would take that with it. Nothing was removed. Keep it until nobody needs what is in it: --keep <id> --why "<what is in it>"`);
    for (const id of ids) {
      const item = known(id);
      if (!item) {
        // Run twice, the first run removed it, or answered for it.
        const answered = act === 'not-mine' && saidOf(scratch, key).some((one) => one.id === id && !one.mine);
        done.push(answered ? `${id} is already marked as not this effort's` : `${id} is not on the list any more`);
      } else if (act === 'remove') {
        const removed = item.kind === 'file' ? deleteFiles([item]).stuck.length === 0 : endOne(item);
        if (!removed) throw new Stop(`${leftLine(item)} is still there: ${item.kind === 'file' ? 'a program holds a file in it. End that program' : 'it did not stop. Stop it by hand'}, then run this again`);
        done.push(`${item.kind === 'file' ? 'deleted' : 'ended'} ${id}`);
      } else {
        say(scratch, key, item, { mine: act === 'keep', why: why || null });
        done.push(act === 'keep' ? `kept ${id}: ${why}` : `${id} is not this effort's, and is left alone`);
      }
    }
    now = look();
  }
  const name = effort ?? 'no effort in particular';
  const about = [
    ...done,
    now.left.length ? unanswered(name, now.left) : null,
    now.kept.length ? `still needed: ${now.kept.map((item) => `${leftLine(item)} (${item.why})`).join('; ')}` : null,
    now.unread ? 'this machine would not list its programs, so look for what you started yourself' : null,
  ].filter(Boolean);
  return {
    effort, state: now.left.length ? 'left' : now.kept.length ? 'kept' : 'clear', ...now,
    ...(now.left.length ? { reason: unanswered(name, now.left) } : {}),
    summary: about.join('; ') || `${name}: nothing is left on this machine`,
  };
}

/** What a merged effort still has on this machine, once AEP's own records of it are gone, and `line`, that in words. */
function settled(where, effort, surfaces = []) {
  const found = settle(scratchOf(where), effort, [...new Set([surfaceFor(where, effort), ...surfaces])], fenceOf(where));
  const line = [
    found.left.length ? unanswered(effort, found.left) : null,
    found.kept.length ? `it kept ${found.kept.map((item) => `${leftLine(item)} (${item.why})`).join('; ')}: where nobody needs that any more, aep footprint ${effort} --remove <id>` : null,
  ].filter(Boolean).join('; ');
  return { ...found, line };
}

/** What became of the originals an upgrade brought in from the main checkout, or null. */
function clearedLine({ removed, kept }) {
  return [
    removed.length ? `removed from the main checkout, now in this release's structure: ${removed.join(', ')}` : null,
    kept.length ? `left in the main checkout's .aep/: ${kept.join('; ')}` : null,
  ].filter(Boolean).join('; ') || null;
}

const COMMANDS = {
  status,
  route,
  open: swept(open, 'before'),
  close: swept(withLater(withWakes((root, args) => close(root, args))), 'after'),
  land: withLater(withWakes(land)),
  gate,
  long,
  wait,
  footprint,
  review,
  builder,
  check,
  fold,
  bodies,
  settings,
  note,
  time,
  grants,
  may,
  tried,
  later: (root, args) => {
    const where = locate(root);
    const aep = aepIn(where.main, where);
    if (args.positional[0] === 'slowed' && typeof args.flags.by === 'string') {
      // One effort counts once, however it is named.
      const effort = pickEffort([...new Set([...effortIndex(where).keys(), ...mergedEfforts(where, resolveBase(where.repo))])], args.flags.by.replace(/^#/, ''));
      if (effort) args = { ...args, flags: { ...args.flags, by: effort } };
    }
    if (args.positional[0] !== 'report') return withLock(where, () => later(aep, args));
    const remote = primaryRemote(where.main);
    const address = (remote && git(where.main, ['remote', 'get-url', remote], { allowFail: true })) || '';
    return report({
      repo: where.main, aep, version: readArtifact(path.join(root, 'protocol.md')).fields.version ?? 'unknown',
      forge: (asked, input = null) => forge(where.main, asked, { input }),
      lock: (act) => withLock(where, act),
      names: [...new Set([path.basename(where.main), ...address.replace(/\.git$/, '').split(/[/:]/).slice(-2)])].filter(Boolean),
      efforts: [...new Set([...localBranches(where), ...effortIndex(where).keys(), ...mergedEfforts(where, resolveBase(where.repo))])],
    }, args);
  },
  incoming: (root, args) => { const where = locate(root); return incoming({
    repo: where.main, aep: aepIn(where.main, where),
    forge: (asked, input = null) => forge(where.main, asked, { input }),
    lock: (act) => withLock(where, act),
    // A word this project's own files say already is no secret of another one.
    says: (word) => git(where.main, ['grep', '-qiwF', '-e', word, 'HEAD'], { allowFail: true }) !== null,
  }, args);
  },
  prototype,
  upgrade,
};

/**
 * The `.aep/` of the worktree the command runs in, from any directory inside
 * it. The worktree decides, not where the script sits: `open` run in a runtime's
 * worktree adopts that worktree even when the script is the main checkout's.
 */
function rootFromCwd() {
  const top = git(process.cwd(), ['rev-parse', '--show-toplevel'], { allowFail: true });
  topSaid = top;
  if (top && fs.existsSync(path.join(top, '.aep', 'protocol.md'))) return path.join(path.resolve(top), '.aep');
  return resolveAepRoot(null, import.meta.url);
}

/**
 * Runs one command and returns `{ code, output }`. `output.text` is what a
 * person reads for status and check; everything else prints as JSON. Async
 * because `usage` is imported on demand.
 */
export async function run(argv, { cwdRoot = null } = {}) {
  const [command, ...rest] = argv;
  if (command === undefined || HELP.includes(command) || rest.some((arg) => HELP.includes(arg))) {
    return { code: 0, output: { text: USAGE, summary: 'usage' }, help: true };
  }
  if (command === 'usage') return usage(rest);
  if (command === 'word') return word(rest);
  if (['board', 'catchup', 'page'].includes(command)) return pageCommand(`${command}.mjs`, rest, cwdRoot);
  if (['launch', 'take', 'project'].includes(command)) return pageCommand('launch.mjs', rest, cwdRoot, command);
  if (!COMMANDS[command]) {
    return { code: 2, output: { stop: `unknown command "${command ?? ''}". Expected: ${[...Object.keys(COMMANDS), 'usage', 'board', 'catchup', 'page', 'launch', 'take', 'project', 'word'].join(', ')}`, summary: 'stopped: unknown command' } };
  }
  removals.clear();
  try {
    const args = parseArgs(rest);
    const root = cwdRoot ?? (args.flags.root ? resolveAepRoot(args.flags.root, null) : rootFromCwd());
    if (!root) return { code: 2, output: { stop: 'no .aep/ found here. Run from inside a repository that has one', summary: 'stopped: no .aep/ found' } };
    const output = withRemovals(askingOnce(() => COMMANDS[command](root, args)));
    const code = output.stop ? 1 : command === 'check' && !output.ok ? 1 : 0;
    return { code, output };
  } catch (error) {
    if (error instanceof Stop) {
      return { code: 1, output: withRemovals({ stop: error.message, ...error.extra, summary: `stopped: ${error.message}` }) };
    }
    // Worktrees removed before the failure still get their cleanups, and the error says how they went.
    try {
      const { cleanup } = afterRemovals();
      if (cleanup.length) error.message = `${error.message}; ${cleanupLine(cleanup)}`;
    } catch {
      removals.clear();
    }
    throw error;
  }
}

/**
 * A command's output with what its worktree removals did outside the
 * worktrees: the build output deleted or kept, and the cleanups the
 * repository's `outside:` declares, run once now that the removals are done.
 */
function withRemovals(output) {
  const { cleanup, notes } = afterRemovals();
  if (cleanup.length === 0 && notes.length === 0) return output;
  const lines = [...notes, ...(cleanup.length ? [cleanupLine(cleanup)] : [])];
  const next = { ...output, ...(notes.length ? { build_output: notes } : {}), ...(cleanup.length ? { cleanup } : {}) };
  if (typeof next.text === 'string') next.text = `${next.text}${lines.map((line) => `${line}\n`).join('')}`;
  else next.summary = `${next.summary}; ${lines.join('; ')}`;
  return next;
}

/**
 * `board`, `catchup` and `page` are each the script of their name, imported
 * only when asked for, like `usage`. Its `run(root, args)` returns `{ code, output }`.
 */
async function pageCommand(file, argv, cwdRoot, command) {
  let args;
  try {
    args = parseArgs(argv);
  } catch (error) {
    if (error instanceof Stop) return { code: 1, output: { stop: error.message, summary: `stopped: ${error.message}` } };
    throw error;
  }
  const root = cwdRoot ?? (args.flags.root ? resolveAepRoot(args.flags.root, null) : rootFromCwd());
  if (!root) return { code: 2, output: { stop: 'no .aep/ found here. Run from inside a repository that has one', summary: 'stopped: no .aep/ found' } };
  const { run: build } = await import(pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), file)).href);
  return askingOnce(() => build(root, args, command));
}

const HELP = ['help', '--help', '-h'];

/** What `aep --help` prints: every command and its flags. */
const USAGE = [
  'usage: node .aep/scripts/aep.mjs <command> [flags]',
  '',
  '  status [--json] [--repos <dir>] [--clear]             the board: visions, open efforts and the disk;',
  '                                                        sweeps what finished efforts left first; --clear',
  '                                                        also removes build output only likely theirs',
  '  catchup [<vision|effort>|all] [--input <file|->]      where things are, as one short report: what changed',
  '        [--beat] [--html] [--json]                      since the last one, each effort, what needs you; a',
  '                                                        page and Markdown. --beat: a heartbeat\'s.',
  '                                                        --html: the page alone, short, to write out',
  '          --timer                                       a heartbeat\'s timer: title, interval, message',
  '  page <landed|needs|blocked|plan|explain> [<name>]     a page in the one look, from your words as JSON',
  '        --input <file|-> [--html] [--json]              (explain: HTML) and what the repository says',
  '  page version [<prototype|effort|vision>]              the latest version to try, with its pictures;',
  '        [--input <file|->]                              without --input, which it is and what is new in it;',
  '        --copy | --end [--clear]                        a folder to run it from | removes that folder;',
  '                                                        --clear: with what running it left there',
  '  open <slug|effort> [--number <n>] [--vision <v>]      create an effort, or re-enter it; without --vision',
  '       [--on <effort>] [--issue] [--ask]                it is the session\'s vision\'s, --vision none: nobody\'s;',
  '                                                        --ask: the human wants to be asked, whatever',
  '                                                        their usual answer',
  '  prototype [<slug>]                                    a rough version the human tries before it is built,',
  '                                                        from .aep/scratch/<slug>/prototype.md: a folder and',
  '                                                        a branch that never merge; alone: those here',
  '        --ready <how to try it> | --drop <what it taught> it can be tried | the folder and branch go',
  '  close <effort> [--stop <reason>] [--friction <line>]  stamp the spec, remove the worktree;',
  '                                                        once merged, delete its branch too',
  '  land <effort> [--bypass <why>]                        up to date, closed, pushed, ready, checks read,',
  '                                                        merged under a grant, tidied: one step per run',
  '  gate [<effort>] [--limit <seconds>]                   run the repository\'s own check, its gate:, as',
  '       [--when-ticked]                                  close and land do; a pass on the same tree is',
  '                                                        remembered; --when-ticked waits for the ticks',
  '  long [<effort>] [--skip <why>]                        the project\'s long tests on what an effort changes,',
  '                                                        run in the background; where long-when is landing,',
  '                                                        close and land ask for the pass. --skip: why this',
  '                                                        work cannot change what they test',
  '       --base [--again] [--clear] | --end               on what has landed, where anything landed since',
  '                                                        they passed; --again: also a commit that failed;',
  '                                                        --clear: what a run cut short left there goes;',
  '                                                        --end removes the worktree they use',
  '  wait <effort> --for <effort>,... --needs <what>       this effort sleeps until those land: what they give',
  '       --then <what it does next> | --done              it, and what it does then. Landing them prints whom',
  '                                                        to wake; --done ends it; alone: every wait here',
  '  footprint [<effort>]                                  the list of what an effort left on this machine:',
  '                                                        temporary files its agents made, programs and',
  '                                                        containers still running from it; close refuses',
  '                                                        until each has an answer',
  '        --remove <id>,...|all                           delete those files, end those programs; all is',
  '                                                        every file without an answer',
  '        --keep <id> --why <why> | --not-mine <id>       someone still needs it | it is not this effort\'s',
  '  review <effort> [--whole]                             start a review round and record it: the whole',
  '                                                        branch in build 1, else the delta since reviewed:;',
  '                                                        two rounds per build',
  '  builder <effort> [--release <name|all> [--discard]]  an isolated worktree for one builder, capped by',
  '                                                        builder-worktrees; --release removes it',
  '  board [--out <dir>]                                   write the progress board, a page: the map,',
  '                                                        milestones, efforts in flight, merges, what waits',
  '        --serve [--port <n>] | --end                    --serve: live on this machine, no model; --end it',
  '        --share <dir>                                   the page as it is now, to publish, nothing local',
  '  note <effort> <what it is doing now>                 one line on the effort\'s lane of the board',
  '  time [<effort>] [<2h> --why <why>]                   the working time an effort aims for and what it',
  '                                                        counts on, with what is worked of it; alone: what',
  '                                                        finished ones took',
  '  grants <effort|vision> [--for <act>,<act>] [--own]   what the human lets it do without them, and the',
  '       [--elsewhere] | --new-efforts [--elsewhere]      question that asks, which a hook records; --own: one',
  '                                                        effort of a vision, by itself; --elsewhere: asked in',
  '                                                        a session of another repository; --new-efforts:',
  '                                                        their usual answer for this project\'s new efforts',
  '  may [--session <id>]                                  what the work here may do without asking, and where',
  '                                                        it stands: what the hook at a turn\'s end shows',
  '  tried [<effort>]                                      what merged work left for the human to try; with a',
  '                                                        name, they tried it',
  '  later [chore <what>|hard <what> --tried <why>]        what is noted for later; adds a chore seen on the way,',
  '        [slowed <what> --cost <c> --fix <who> --by <e>] what slowed an effort, two at most, or none;',
  '        [report <note> --run <r> --came <c> --should <s>] tells AEP\'s own project of a fault of AEP;',
  '        [try <note>|done <note>]                        or what was too hard; one try with a newer model; off',
  '        [users <n> --from <where>]                      the list; how many use this; the human\'s answer to a',
  '        [yes|no logs|routines [--which <name>,...]]     question. A landing and a catch-up say what is due',
  '  incoming [<n> --post <file> --commit <sha>]           pull requests of others with no review yet, for the',
  '                                                        weekly routine; --post: puts yours on one, in public',
  '  fold <effort> [--body <file>] [--bypass <why>]       the AEP fold that ends a pull request or issue',
  '       | --vision <slug> | read [<file>|-]              body: write it from the spec, or read one',
  '  launch <effort> [--app <app>] [--again]               start its thread, the way this app does: in Claude',
  '         [--to <session>] [--environment <id>]          Code it starts the session, elsewhere it prints what',
  '                                                        starts one; never twice while one is there',
  '         --brief                                        what the thread itself is told',
  '         --goal                                         the line an answer to one that waited starts with',
  '  take <vision> [--app <app>] [--environment <id>]      run a vision from this session, in this app, and',
  '                                                        whom to tell; --app: t3code, claude-code,',
  '                                                        claude-projects or other, where AEP cannot see it',
  '  project [--cards]                                     the instructions a Claude project is given; --cards:',
  '                                                        writes the cards it keeps, to be sent to it',
  '  route <effort> [--role <role>] [--tier <tier>]        the model for one job, by your own roster:',
  '        [--level <level>] [--when <trigger>]            the role\'s tier and level, within the cap, on a',
  '        [--escalate <why>] [--avoid <model>]            model that can run now, else its fallback; --when',
  '        [--failed <model>] [--reach <providers>]        opens a gate, --escalate goes a tier up,',
  '        [--log]                                         --failed sets a model aside; --log keeps it',
  '  settings [--json]                                     each setting in force and the file it comes from',
  '        --tests                                         the tests here and what a merge does, by the files,',
  '                                                        and the question that settles quick:, gate:, long:',
  '        --move [--apply]                                moves what 5.6 kept in rules/ into settings.md; a',
  '                                                        dry run without --apply',
  '        --move --home [--apply] [--repos <dir>]         the same for ~/.aep/profile.md, refused while a',
  '                                                        repository beside this one runs an older release',
  '  word <term> <meaning> [--source <link>]              add a term to your private ~/.aep/words.md;',
  '       [--project <name>]                               nothing reads it, and it never fails',
  '  bodies [--apply [<n>,...]] [--json]                   move the AEP section of open pull requests\' and',
  '                                                        issues\' bodies to the 5.4 fold; a dry run unless',
  '                                                        --apply, which may list the numbers to write',
  '  upgrade [--from <aep>] [--json]                       what still has an older release\'s shape, numbered',
  '                                                        for the human to approve; it changes nothing',
  '          --apply "<file>@<id>,..."                     writes the new AGENTS.md or global instructions',
  '                                                        it showed as a diff, for the files named',
  '  check [--root <tree>] [--json]                        validate the .aep/ tree',
  '  usage [--project <dir>] [--since <date>]              weighted tokens, active time, sub-agents',
  '        [--session <id>] [--json]',
  '        --hours [<effort>] [--since <7d|date>]          where the hours of its threads went, and the',
  '                                                        bottleneck: tests, waiting, AEP, the model',
  '',
].join('\n');

async function main() {
  const argv = process.argv.slice(2);
  const result = await run(argv);
  if (!result.printed) {
    const { text, ...rest } = result.output;
    const human = result.help
      || (['status', 'catchup', 'page', 'check', 'bodies', 'settings', 'upgrade', 'launch', 'project'].includes(argv[0]) && !argv.includes('--json') && text);
    process.stdout.write(human ? text : `${JSON.stringify(text === undefined ? result.output : rest, null, 2)}\n`);
  }
  process.exitCode = result.code;
}

if (isMain(import.meta.url)) main();
