// Asks the human before an outward act the human owns, and before a write
// outside the places AEP writes. It allows only a merge whose grant it verified
// in files the human can see. In an effort a vision runs unattended, where
// nobody would answer, what it would ask it refuses instead, saying what to do.
// Otherwise it says nothing and lets the normal permission flow decide.
//
// Two things it refuses outright, everywhere, because what they cost the
// machine is not the human's to approve one by one: mapping a drive letter
// (each shows in Explorer as another copy of the drive, and none was ever
// unmapped), and making a worktree AEP's scripts did not make under
// `.aep/worktrees/`, or through the Agent tool's worktree isolation, in an
// AEP repository (each carries a full build, and nothing capped them).
//
//   decide(toolName, toolInput, context)  -> { decision: 'allow' | 'ask' | 'deny' | null, reason }
//   track(toolName, toolInput, { cwd, by, host }) -> writes down the temporary files a call will make
//   node guard.mjs                         PreToolUse hook: reads the event on
//                                          stdin, prints the hook's answer
//
// It is written in Claude Code's terms. `bridge.mjs` puts every other runtime's
// events in them, and its answers in that runtime's.
//
// The logic lives here, beside the hook, because the plugin is installed at user
// scope and runs in repositories that have no AEP at all. `src/scripts/guard.mjs`
// re-exports this file for the suite. The file imports nothing but Node, so it
// runs from the plugin alone.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SHELL_TOOLS = new Set(['Bash', 'PowerShell', 'Monitor']);
const WRITE_TOOLS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit']);
const MERGE_TOOL = /(^|_)(merge_pull_request|pull_request_merge|merge_merge_request)$/;
const AGENT_TOOLS = new Set(['Agent', 'Task']);

/** What the guard refuses outright, never asks: no grant and no answer makes them fine. */
const REFUSED = new Set(['drive', 'worktree', 'isolation', 'enter', 'move', 'board', 'nameless', 'answer', 'model']);

function refused(found) {
  return Boolean(found) && REFUSED.has(typeof found === 'string' ? found : found.kind);
}

// One that names another way says so in its first 256 characters, where some runtimes cut it.
export const REASONS = {
  allow: 'The human granted this merge in its effort\'s spec or vision file, and the guard verified the grant at the pull request\'s head.',
  granted: 'The human granted this in the effort\'s allow:, in its committed spec or its vision file.',
  merge: 'This merges a pull request, and merging is the human\'s call unless its effort grants merge: auto, in its spec or its vision file.',
  bypass: 'This merges past the repository\'s rules, which needs bypass: allowed beside merge: auto, in the effort\'s spec or its vision file.',
  shape: 'The guard cannot verify this merge: it is chained, armed for later, a stack, for another forge, or names its pull request unclearly. Run it as a command of its own (after a cd <dir> && and piped to head or tail is fine), or use aep land.',
  publish: 'This publishes a package, which cannot be taken back.',
  release: 'This creates a release, which the human owns.',
  force: 'This force-pushes, which can overwrite work on the remote.',
  base: (base) => `This pushes to the base branch (${base}), which the human owns.`,
  tags: 'This pushes tags, which publish versions the human owns.',
  all: 'This pushes every branch or mirrors the repository, base branch included.',
  write: (target) => `This writes outside the project, the AEP home and the temp directory: ${target}.`,
  alias: 'This runs a git alias that expands to further aliases, which the guard does not follow, so it cannot tell what it does.',
  drive: 'Refused: a mapped letter outlives its build. Turn on Windows long paths instead, once, as an administrator: New-ItemProperty -Path HKLM:\\SYSTEM\\CurrentControlSet\\Control\\FileSystem -Name LongPathsEnabled -Value 1 -PropertyType DWORD -Force',
  worktree: 'Only aep open and aep builder make worktrees under .aep/worktrees/, since they check the disk first. Work in the effort\'s own, on files nobody else touches; where a builder needs its own: node .aep/scripts/aep.mjs builder <effort>',
  isolation: 'A sub-agent here gets no worktree of its own: it would branch from the wrong place. Let it work in the effort\'s worktree, on files nobody else touches; where it needs its own, run node .aep/scripts/aep.mjs builder <effort> and brief it with that path.',
  move: 'Claude asks the human before each such move, and no permission rule stops it. You need none: this session may write in that folder already. cd there once, as a command of its own, and give every other tool full paths in it.',
  enter: 'A session here makes no worktree of its own: AEP does, checking the disk first. Work in the effort\'s, which node .aep/scripts/aep.mjs open <effort> makes or names; a builder that needs its own: node .aep/scripts/aep.mjs builder <effort>',
  board: 'Refused: no model draws the board. It is made from the repository by node .aep/scripts/aep.mjs board, and --serve keeps it live, at no cost. Say what an effort is doing in one line with aep note; what the project adds goes in .aep/board.mjs.',
  nameless: 'Name the temporary file yourself, so it is on the list of what this effort made: a path under this worktree\'s .aep/scratch/, or, where it must be in the OS temp folder, a folder you name there.',
  answer: 'Refused: only the human answers what an effort may do without them. Ask it with no answer filled in, exactly as node .aep/scripts/aep.mjs grants <effort|vision> prints it, in the thread where they are.',
  model: ({ helper, word, id }) => `${helper} picks a small model by itself, not the one the human's roster gives this job. Start it again with model: ${word} (${id}).`,
  unattended: 'This effort runs unattended, so nobody can approve this: record it under # Needs you, report it to the vision, and carry on.',
  later: 'A grant the human gives lands in this spec or the vision file, and a granted merge then goes through.',
};

// --- context ------------------------------------------------------------------

function run(program, args, cwd, timeout) {
  if (!cwd) return null;
  try {
    const result = spawnSync(program, args, { cwd, encoding: 'utf8', windowsHide: true, timeout });
    return result.status === 0 ? result.stdout.trim() : null;
  } catch {
    return null;
  }
}

/** What git and the forge said in this one call, by folder and words: the guard only reads, and asks about one folder under several spellings. */
const answers = new Map();

function git(cwd, args) {
  if (!cwd) return null;
  return once(gitToAsk(), ['-C', cwd, ...args], cwd, 5000);
}

/** The git to ask: on Windows the one on the path is often a small program that starts the real one, a third slower. The guard only asks. */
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

/** What a program that only reads says, asked once in a call. */
function once(program, args, cwd, ms) {
  if (!oneCall) return run(program, args, cwd, ms);
  const key = JSON.stringify([program, canonical(cwd), args]);
  if (!answers.has(key)) answers.set(key, run(program, args, cwd, ms));
  return answers.get(key);
}

/** Set while one call is judged. The suite and the bridge judge many, one after another. */
let oneCall = false;

function json(text) {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

/**
 * `host/owner/name` for a remote URL or an `owner/name` (host left empty), in
 * lower case, or null. Reads https, ssh and scp-style URLs, with or without
 * `.git`, and a pull request's own URL (`…/owner/name/pull/12`).
 */
export function repoKey(spec) {
  if (typeof spec !== 'string' || !spec.trim()) return null;
  let text = spec.trim().replace(/\/+$/, '').replace(/\.git$/, '');
  let host = '';
  const url = /^[a-z][\w+.-]*:\/\/(?:[^@/]+@)?([^/:]+)(?::\d+)?\/(.+)$/i.exec(text);
  const scp = /^(?:[^@/]+@)?([^/:]+):(?!\/)(.+)$/.exec(text);
  if (url) [host, text] = [url[1], url[2]];
  else if (scp) [host, text] = [scp[1], scp[2]];
  text = text.replace(/\/(-\/)?(pull|pulls|merge_requests)\/\d+.*$/, '');
  const parts = text.split('/').filter(Boolean);
  // `host/owner/name` names its host; `group/sub/project` is a path.
  if (!url && !scp && parts.length > 2 && parts[0].includes('.')) host = parts.shift();
  if (parts.length < 2) return null;
  return `${host.toLowerCase()}/${parts.join('/').toLowerCase()}`;
}

/** True where two repository keys name the same repository; an empty host matches any. */
function sameKey(a, b) {
  if (!a || !b) return false;
  const [hostA, ...pathA] = a.split('/');
  const [hostB, ...pathB] = b.split('/');
  return pathA.join('/') === pathB.join('/') && (!hostA || !hostB || hostA === hostB);
}

/** The project's settings, the one that wins first; before 5.7 the rule held them. */
const SETTINGS = ['settings.md', 'rules/version-control.md'];

function frontmatterField(file, field) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
  return fieldIn(text, field);
}

/** Whether the frontmatter of `text` has `key` at its top level. */
function fieldsHave(text, key) {
  const block = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/.exec(text ?? '');
  return Boolean(block) && new RegExp(`^${key}:`, 'm').test(block[1]);
}

function fieldIn(text, field) {
  if (!text) return null;
  const block = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!block) return null;
  const line = new RegExp(`^${field}:[ \\t]*["']?([^"'\\s#]+)["']?`, 'm').exec(block[1]);
  return line ? line[1] : null;
}

/**
 * The primary remote, discovered as `aep.mjs` discovers it and never assumed by
 * name, stopping at the first that answers: the only remote; the one the
 * default branch's likely names, then the current branch, track;
 * `remote.pushDefault`, then `checkout.defaultRemote`; the one `gh` resolved
 * as the base repository; the only remote with a `HEAD`.
 */
function primaryRemote(cwd, configured) {
  const remotes = (git(cwd, ['remote']) ?? '').split(/\r?\n/).filter(Boolean);
  if (remotes.length <= 1) return remotes[0] ?? null;
  const config = (key) => {
    const value = git(cwd, ['config', key]);
    return value && remotes.includes(value) ? value : null;
  };
  for (const branch of [configured, 'main', 'master']) {
    const tracked = branch && config(`branch.${branch}.remote`);
    if (tracked) return tracked;
  }
  const current = git(cwd, ['symbolic-ref', '--short', '-q', 'HEAD']);
  const chosen = (current && config(`branch.${current}.remote`)) ?? config('remote.pushDefault') ?? config('checkout.defaultRemote');
  if (chosen) return chosen;
  const resolved = (git(cwd, ['config', '--get-regexp', '^remote\\..*\\.gh-resolved$']) ?? '')
    .split(/\r?\n/).map((line) => /^remote\.(.+)\.gh-resolved\s+base$/.exec(line)?.[1]).filter((name) => name && remotes.includes(name));
  if (resolved.length === 1) return resolved[0];
  const withHead = remotes.filter((name) => git(cwd, ['rev-parse', '--verify', '--quiet', `refs/remotes/${name}/HEAD`]) !== null);
  return withHead.length === 1 ? withHead[0] : null;
}

/**
 * The repository's default branch, found as `aep.mjs` finds the base: the
 * branch the primary remote's `HEAD` names, then `init.defaultBranch`, `main` and `master`,
 * the first that exists. Null outside a repository.
 */
export function defaultBranch(cwd) {
  const configured = git(cwd, ['config', 'init.defaultBranch']);
  const remote = primaryRemote(cwd, configured);
  const head = remote && git(cwd, ['rev-parse', '--abbrev-ref', `${remote}/HEAD`]);
  // Some git versions echo the symref back rather than failing when it is unset.
  if (head && head !== `${remote}/HEAD`) return head.slice(remote.length + 1);
  for (const candidate of [configured, 'main', 'master']) {
    if (candidate && git(cwd, ['rev-parse', '--verify', '--quiet', `${candidate}^{commit}`]) !== null) return candidate;
  }
  return null;
}

const EFFORT_SPEC = /^((?:.*\/)?)\.aep\/efforts\/[^/]+\/spec\.md$/;

/** A `vision:` value as a file name: a bare slug, read as `aep.mjs` reads it; null for anything else. */
function visionSlug(value) {
  const slug = String(value ?? '');
  return /^[a-z0-9][a-z0-9-]*$/.test(slug) ? slug : null;
}

/** The main checkout: the first worktree git lists. */
function mainCheckout(where) {
  const first = /^worktree (.+)$/m.exec(git(where, ['worktree', 'list', '--porcelain']) ?? '');
  return first ? first[1].trim() : null;
}

/**
 * What the human granted the effort a pull request carries, read between the
 * two commits the forge names: `{ merge, bypass }`. Each effort spec the head
 * adds against the base grants merge with `merge: auto` and bypass with
 * `bypass: allowed`, or through the vision it names, whose file is read on disk
 * in the main checkout, where the human's grant to every effort of a vision is
 * written. A grant holds when every added spec gives it. Committed and pushed
 * commits, never what a session claims; nothing on another copy of the base can
 * hide a spec; a commit this clone does not have is not read (fetch first).
 * A pull request that changes, deletes or renames any other effort spec is
 * granted nothing: with renames off, a rename is a deletion. `grants: own`
 * leaves the vision's out.
 */
export function grantAt(head, base, where) {
  const none = { merge: false, bypass: false };
  const sha = /^[0-9a-f]{7,64}$/i;
  if (!sha.test(head ?? '') || !sha.test(base ?? '')) return none;
  const exists = (ref) => git(where, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]) !== null;
  if (!exists(head) || !exists(base)) return none;
  const listed = git(where, ['diff', '--name-status', '-z', '--no-renames', `${base}...${head}`]);
  if (listed === null) return none;
  const parts = listed.split('\0');
  const added = [];
  for (let i = 0; i + 1 < parts.length; i += 2) {
    if (!EFFORT_SPEC.test(parts[i + 1])) continue;
    if (parts[i] !== 'A') return none;
    added.push(parts[i + 1]);
  }
  if (!added.length) return none;
  let main;
  const visions = new Map();
  const visionFields = (prefix, value) => {
    const slug = visionSlug(value);
    if (!slug) return {};
    const file = `${prefix}.aep/visions/${slug}.md`;
    if (!visions.has(file)) {
      main ??= mainCheckout(where);
      let text = null;
      try {
        text = main ? fs.readFileSync(path.join(main, ...file.split('/')), 'utf8') : null;
      } catch {
        // No vision file: it grants nothing.
      }
      visions.set(file, { merge: fieldIn(text, 'merge'), bypass: fieldIn(text, 'bypass') });
    }
    return visions.get(file);
  };
  const grants = added.map((file) => {
    const text = git(where, ['show', `${head}:${file}`]);
    // An answer of the effort's own is the human's last word on it, the stricter one too.
    const vision = fieldIn(text, 'grants') === 'own' ? {} : visionFields(EFFORT_SPEC.exec(file)[1], fieldIn(text, 'vision'));
    return {
      merge: fieldIn(text, 'merge') === 'auto' || vision.merge === 'auto',
      bypass: fieldIn(text, 'bypass') === 'allowed' || vision.bypass === 'allowed',
    };
  });
  return { merge: grants.every((g) => g.merge), bypass: grants.every((g) => g.bypass) };
}

/** The kinds of ask an `allow:` list can grant, by the reason the guard would give. */
const GRANTABLE = { force: 'force-push', base: 'push-base', tags: 'push-tags', all: 'push-tags', publish: 'publish', release: 'release', write: 'write-outside' };

function kindOf(found) {
  return typeof found === 'string' ? found : found?.kind ?? null;
}

/** The `allow:` grant a finding needs, or null for one no `allow:` covers (merges have their own). */
function grantFor(found) {
  return Object.hasOwn(GRANTABLE, kindOf(found)) ? GRANTABLE[kindOf(found)] : null;
}

/**
 * A frontmatter list: `field: [a, b]` inline, `field: a`, one bare word, or
 * `field:` followed by `- a` lines, as YAML allows and the contract reads.
 * Quotes around an item are dropped; anything else is no list.
 */
function listIn(text, field) {
  const block = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/.exec(text ?? '');
  const line = block && new RegExp(`^${field}:[ \\t]*(.*)$`, 'm').exec(block[1]);
  if (!line) return [];
  const value = line[1].replace(/(^|\s)#.*$/, '').trim();
  const unquote = (item) => item.trim().replace(/^(["'])(.*)\1$/, '$2');
  if (value === '') {
    const items = [];
    for (const next of block[1].slice(line.index + line[0].length).split(/\r?\n/).slice(1)) {
      const item = /^[ \t]*-[ \t]+(.*)$/.exec(next);
      if (!item) {
        if (next.trim() === '' || /^[ \t]*#/.test(next)) continue;
        break;
      }
      const name = unquote(item[1].replace(/(^|\s)#.*$/, ''));
      if (/^[\w-]+$/.test(name)) items.push(name);
    }
    return items;
  }
  if (value.startsWith('[')) {
    const close = value.indexOf(']');
    return close < 0 ? [] : value.slice(1, close).split(',').map(unquote).filter(Boolean);
  }
  const single = unquote(value);
  return /^[\w-]+$/.test(single) ? [single] : [];
}

/**
 * The folders outside the checkout the project declares it writes: the
 * absolute `path:` of each entry of the `outside:` list, as the
 * project's settings write it (`- path: X` with `owner:` and `cleanup:`
 * beside it). A relative path declares nothing.
 */
function outsideIn(text) {
  const block = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/.exec(text ?? '');
  const line = block && /^outside:[ \t]*(?:#.*)?$/m.exec(block[1]);
  if (!line) return [];
  const paths = [];
  for (const next of block[1].slice(line.index + line[0].length).split(/\r?\n/).slice(1)) {
    if (next.trim() === '' || /^[ \t]*#/.test(next)) continue;
    if (!/^[ \t]/.test(next)) break;
    const item = /^[ \t]*(?:-[ \t]+)?path:[ \t]*(["']?)(.+?)\1[ \t]*(?:[ \t]#.*)?$/.exec(next);
    if (item && /^(?:[A-Za-z]:[\\/]|[\\/])/.test(item[2])) paths.push(item[2]);
  }
  return paths;
}

/**
 * The effort checked out in `where`: its spec as committed at HEAD, at
 * `.aep/efforts/<branch>/spec.md`, else the effort specs the branch adds
 * against the primary remote's copy of the base. Returns `{ vision, allow }`:
 * the vision a spec names, and the kinds every spec grants through `allow:`,
 * its own or its vision file's, read on disk in the main checkout. Null where
 * no effort is checked out.
 */
function effortAt(where, base) {
  const [top, branch] = (git(where, ['rev-parse', '--show-toplevel', '--abbrev-ref', 'HEAD']) ?? '').split(/\r?\n/);
  if (!top || !branch || branch === 'HEAD') return null;
  const committed = (rel) => git(where, ['show', `HEAD:${rel}`]);
  let specs = [];
  if (/^[\w.-]+$/.test(branch) && !branch.includes('..')) {
    const rel = `.aep/efforts/${branch}/spec.md`;
    const text = committed(rel);
    if (text !== null) specs = [{ rel, text }];
  }
  if (!specs.length && base) {
    const remote = primaryRemote(where, base);
    for (const ref of [...(remote ? [`${remote}/${base}`] : []), base]) {
      const added = git(where, ['diff', '--name-only', '-z', '--no-renames', '--diff-filter=A', `${ref}...HEAD`]);
      if (added === null) continue;
      specs = added.split('\0').filter((f) => EFFORT_SPEC.test(f)).map((rel) => ({ rel, text: committed(rel) }));
      break;
    }
  }
  if (!specs.length) return null;
  let main;
  const visionAllow = (rel, slug) => {
    if (!visionSlug(slug)) return [];
    main ??= mainCheckout(where);
    try {
      return main ? listIn(fs.readFileSync(path.join(main, ...`${EFFORT_SPEC.exec(rel)[1]}.aep/visions/${slug}.md`.split('/')), 'utf8'), 'allow') : [];
    } catch {
      return [];
    }
  };
  let vision = null;
  let allow = null;
  for (const { rel, text } of specs) {
    const named = fieldIn(text, 'vision');
    vision ??= named;
    const own = new Set([...listIn(text, 'allow'), ...(fieldIn(text, 'grants') === 'own' ? [] : visionAllow(rel, named))]);
    allow = allow ? new Set([...allow].filter((kind) => own.has(kind))) : own;
  }
  return { vision, allow: [...allow] };
}

/** `value()` as a property of `out`, asked for when it is first read, and once. */
function whenRead(out, name, value) {
  Object.defineProperty(out, name, {
    configurable: true,
    enumerable: true,
    get() {
      const found = value();
      Object.defineProperty(out, name, { value: found, writable: true, configurable: true, enumerable: true });
      return found;
    },
  });
}

/** A context with some of it changed. A copy would read what `whenRead` puts off. */
const over = (context, changed) => Object.assign(Object.create(context), changed);

/**
 * Fills in what `decide` needs from the session's working directory: the
 * project's roots (the toplevel, the main checkout, every worktree), the base
 * branch (`base:` in settings.md, else the default branch), the
 * current branch, and lookups for pull requests, grants, the vision an effort
 * runs under, and tags. Anything passed in wins, which
 * is how the suite drives `decide` without a repository.
 */
export function resolveContext(context = {}) {
  const cwd = context.cwd ?? process.cwd();
  const out = { ...context, cwd };
  // Each git call costs a process, and most commands need none of these, so
  // the checkouts and the base are looked up when a check first asks.
  if (!out.roots) whenRead(out, 'roots', () => {
    const roots = [];
    const [top, common] = (git(cwd, ['rev-parse', '--show-toplevel', '--path-format=absolute', '--git-common-dir']) ?? git(cwd, ['rev-parse', '--show-toplevel']) ?? '').split(/\r?\n/);
    if (top) roots.push(top);
    if (common && path.basename(common) === '.git') roots.push(path.dirname(common));
    const list = git(cwd, ['worktree', 'list', '--porcelain']);
    for (const line of (list ?? '').split(/\r?\n/)) if (line.startsWith('worktree ')) roots.push(line.slice(9));
    if (process.env.CLAUDE_PROJECT_DIR) roots.push(process.env.CLAUDE_PROJECT_DIR);
    if (!roots.length) roots.push(cwd);
    return roots;
  });
  if (!out.mainRoot) whenRead(out, 'mainRoot', () => out.roots[1] ?? out.roots[0]);
  if (out.base === undefined) {
    const said = (root) => SETTINGS.map((rel) => frontmatterField(path.join(root, '.aep', ...rel.split('/')), 'base')).find(Boolean);
    whenRead(out, 'base', () => said(out.mainRoot) ?? said(out.roots[0]) ?? defaultBranch(cwd));
    // The base as committed. The working copy above is one edit away from
    // naming another branch, so a push is asked about for either, and what is
    // judged by the base's copy goes by this one. Looked up once, and only when
    // something asks: it costs git calls.
    let known;
    const look = () => {
      if (known) return known;
      const usual = defaultBranch(out.mainRoot);
      const remote = usual && primaryRemote(out.mainRoot, usual);
      const at = (ref) => SETTINGS.map((rel) => git(out.mainRoot, ['show', `${ref}:.aep/${rel}`])).filter((text) => text !== null);
      const merged = remote ? at(`${remote}/${usual}`) : [];
      const named = [merged, at('HEAD')].map((texts) => texts.map((text) => fieldIn(text, 'base')).find(Boolean)).filter(Boolean);
      known = { merged: named[0] ?? (merged.length ? usual : out.base), all: [...named, out.base].filter(Boolean) };
      return known;
    };
    out.mergedBase = () => look().merged;
    out.bases = () => look().all;
  }
  if (out.mergedBase === undefined) out.mergedBase = () => out.base;
  // Whether a directory belongs to a repository running AEP.
  if (out.aepRepo === undefined) out.aepRepo = () => out.roots.some((root) => fs.existsSync(path.join(root, '.aep', 'protocol.md')));
  if (out.aepHome === undefined) out.aepHome = process.env.AEP_HOME || path.join(os.homedir(), '.aep');
  if (out.tmp === undefined) out.tmp = [os.tmpdir(), process.env.TEMP, process.env.TMP, process.env.TMPDIR].filter(Boolean);
  // The folders outside the checkout the settings declare, as merged: read from
  // the primary remote's copy of the base, never the working copy an agent can
  // edit. A folder too wide to be one build's (a root, one holding the home
  // folder, the AEP home or a checkout) declares nothing. Read only when a
  // write nothing else allows asks for it: it costs a git call.
  if (out.outside === undefined) {
    // A function, so copies of the context share one read, made at most once.
    let declared;
    out.outside = () => {
      if (declared) return declared;
      const base = out.mergedBase();
      const remote = base && primaryRemote(out.mainRoot, base);
      // The first that has the key says it, as `committedSettings` reads them.
      const text = remote ? SETTINGS.map((rel) => git(out.mainRoot, ['show', `${remote}/${base}:.aep/${rel}`])).find((said) => fieldsHave(said, 'outside')) : null;
      const wide = [os.homedir(), out.aepHome, ...out.roots].filter(Boolean).map(canonical);
      declared = outsideIn(text ?? '').map((dir) => path.resolve(dir))
        .filter((dir) => path.dirname(dir) !== dir && !wide.some((held) => inside(held, canonical(dir))));
      return declared;
    };
  }
  if (out.branch === undefined) {
    out.branch = (dir) => git(dir ?? cwd, ['symbolic-ref', '--short', '-q', 'HEAD']);
  }
  const remotes = (dir) => (git(dir ?? cwd, ['remote']) ?? '').split(/\r?\n/).filter(Boolean);
  if (out.ownRepo === undefined) {
    // Whether a repository named by a tool or a flag is this clone's: the same
    // repository as one of its remotes, whatever the remote is called.
    out.ownRepo = (spec, dir) => {
      const key = repoKey(String(spec ?? ''));
      return remotes(dir).some((name) => sameKey(key, repoKey(git(dir ?? cwd, ['remote', 'get-url', name]))));
    };
  }
  if (out.pullRequest === undefined) {
    // The pull request a merge acts on, asked of the forge's own CLI exactly as
    // the merge names it (a number, URL, branch, or none for the current
    // branch's, in the repository it names): its head commit, its base commit,
    // whether it comes from a fork, and its URL. Null where the CLI cannot say.
    out.pullRequest = ({ forge, target, repo, dir }) => {
      const where = dir ?? cwd;
      const named = [...(target ? [String(target)] : []), ...(repo ? ['-R', String(repo)] : [])];
      const urls = remotes(where).map((name) => git(where, ['remote', 'get-url', name])).join(' ');
      if (forge === 'glab' || (!forge && /gitlab/i.test(urls))) {
        const mr = json(once('glab', ['mr', 'view', ...named, '-F', 'json'], where, 6000));
        if (!mr?.sha) return null;
        return { head: mr.sha, base: mr.diff_refs?.base_sha, cross: mr.source_project_id !== mr.target_project_id, url: mr.web_url };
      }
      const pr = json(once('gh', ['pr', 'view', ...named, '--json', 'headRefOid,baseRefOid,isCrossRepository,url'], where, 6000));
      if (!pr?.headRefOid) return null;
      return { head: pr.headRefOid, base: pr.baseRefOid, cross: pr.isCrossRepository === true, url: pr.url };
    };
  }
  if (out.forgeAlias === undefined) {
    // What a `gh` or `glab` alias expands to, from the CLI's own list
    // (`name: expansion` or `name<TAB>expansion`), or null.
    out.forgeAlias = (name, alias) => {
      const list = once(name, ['alias', 'list'], cwd, 4000) ?? '';
      for (const line of list.split(/\r?\n/)) {
        const entry = /^\s*([^\s:]+):?\s+(.+?)\s*$/.exec(line);
        if (entry && entry[1] === alias) return entry[2].replace(/^(['"])(.*)\1$/, '$2');
      }
      return null;
    };
  }
  // grantedAt(head, base, dir) -> { merge, bypass }: what the human granted
  // the effort a pull request carries (`grantAt`).
  if (out.grantedAt === undefined) out.grantedAt = (head, base, dir) => grantAt(head, base, dir ?? cwd);
  // The effort checked out in a directory, looked up once and only when the
  // guard would already ask, so it costs nothing otherwise: the vision it
  // comes from (or null), and the kinds its `allow:` grants.
  const efforts = new Map();
  const effort = (dir) => {
    const where = dir ?? cwd;
    if (!efforts.has(where)) efforts.set(where, effortAt(where, out.mergedBase()));
    return efforts.get(where);
  };
  if (out.visionOf === undefined) out.visionOf = (dir) => effort(dir)?.vision ?? null;
  if (out.allowedAt === undefined) out.allowedAt = (dir) => effort(dir)?.allow ?? [];
  if (out.gitAlias === undefined) {
    // What a git alias expands to in a directory's config, or null: one git
    // call, made only for a subcommand git does not have.
    out.gitAlias = (name, dir) => (/^[\w.-]+$/.test(name) ? git(dir ?? cwd, ['config', '--get', `alias.${name}`]) : null);
  }
  if (out.isTag === undefined) {
    // A name that is a tag and not also a branch. Outside a repository, where
    // git cannot say, a version-shaped name counts as a tag.
    out.isTag = (name, dir) => {
      const where = dir ?? cwd;
      if (git(where, ['rev-parse', '--git-dir']) === null) return looksLikeVersion(name);
      if (git(where, ['show-ref', '--verify', '--quiet', `refs/tags/${name}`]) === null) return false;
      return git(where, ['show-ref', '--verify', '--quiet', `refs/heads/${name}`]) === null;
    };
  }
  return out;
}

function looksLikeVersion(name) {
  return /^v?\d+(\.\d+)+([-+].*)?$/.test(name);
}

// --- shell parsing --------------------------------------------------------------

const SEPARATORS = ['&&', '||', ';', '|', '&', '\n', '(', ')', '{', '}'];

/**
 * Splits a shell command into simple commands, each a list of words. Quotes are
 * honoured (single, double, and the PowerShell backtick escape), `$( … )` and
 * backtick substitutions are lifted out as commands of their own, and the
 * separators bash and PowerShell share end a command. Good enough to find a
 * `git push` in a chain; not a full shell grammar.
 */
export function splitCommands(text, marks) {
  return splitPlain(stripData(String(text ?? '')), marks);
}

/**
 * Removes heredoc bodies and PowerShell here-strings, which are data: a commit
 * message that says "npm publish" on a line of its own is not a command.
 */
function stripData(src) {
  return src
    .replace(/(?<!<)<<-?[ \t]*(['"]?)([A-Za-z_][\w-]*)\1([^\n]*)\n[\s\S]*?\n[ \t]*\2[ \t]*(?=\r?\n|$)/g, '<<DATA$3')
    .replace(/@(['"])\r?\n[\s\S]*?\r?\n\1@/g, "''");
}

/**
 * `marks`, when given, records how the top-level commands are joined:
 * `seps[i]` is the separator after command `i` (null after the last), `odd`
 * is set by a separator with no command before it, and `lifted` by a
 * substitution lifted out as a command of its own.
 */
function splitPlain(src, marks) {
  const commands = [];
  let words = [];
  let word = '';
  let inWord = false;
  if (marks) {
    marks.seps = [];
    marks.odd = false;
    marks.lifted = false;
  }
  const endWord = () => {
    if (inWord) words.push(word);
    word = '';
    inWord = false;
  };
  const endCommand = (sep = null) => {
    endWord();
    if (words.length) {
      commands.push(words);
      marks?.seps.push(sep);
    } else if (marks && sep && sep !== '\n') marks.odd = true;
    words = [];
  };
  const lift = (inner) => {
    if (marks) marks.lifted = true;
    commands.push(...splitPlain(inner));
  };
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (ch === "'") {
      const close = src.indexOf("'", i + 1);
      const end = close === -1 ? src.length : close;
      word += src.slice(i + 1, end);
      inWord = true;
      i = end;
      continue;
    }
    if (ch === '"') {
      let j = i + 1;
      while (j < src.length && src[j] !== '"') {
        // Inside double quotes a backslash escapes only what bash lets it, so a
        // Windows path keeps its separators; a backtick is PowerShell's escape.
        if (((src[j] === '\\' && '"\\$`'.includes(src[j + 1])) || src[j] === '`') && j + 1 < src.length) {
          word += src[j + 1];
          j += 2;
          continue;
        }
        if (src[j] === '$' && src[j + 1] === '(') {
          const inner = balanced(src, j + 1);
          lift(inner.body);
          j = inner.end + 1;
          continue;
        }
        word += src[j++];
      }
      inWord = true;
      i = j;
      continue;
    }
    if (ch === '$' && src[i + 1] === '(') {
      const inner = balanced(src, i + 1);
      lift(inner.body);
      inWord = true;
      i = inner.end;
      continue;
    }
    if (ch === '#' && !inWord && opensComment(src, i)) {
      const close = src.indexOf('\n', i);
      i = close === -1 ? src.length : close - 1;
      continue;
    }
    if (ch === '`' && (src[i + 1] === '\n' || src.startsWith('\r\n', i + 1))) {
      // A PowerShell line continuation.
      i += src[i + 1] === '\n' ? 1 : 2;
      continue;
    }
    if (ch === '`' && src.indexOf('`', i + 1) > i + 1 && !/\s/.test(src[i + 1] ?? ' ')) {
      // A bash backtick substitution. A PowerShell escape is one character
      // followed by text in the same word, and lands here only when a later
      // backtick exists; both readings keep the words that matter.
      const close = src.indexOf('`', i + 1);
      lift(src.slice(i + 1, close));
      i = close;
      continue;
    }
    if (ch === '\\' && i + 1 < src.length && /[\s"'\\$`;&|()<>{}#]/.test(src[i + 1]) && src[i + 1] !== '\n') {
      word += src[i + 1];
      inWord = true;
      i++;
      continue;
    }
    if (ch === '\\' && src[i + 1] === '\n') {
      i++;
      continue;
    }
    const sep = SEPARATORS.find((s) => src.startsWith(s, i));
    if (sep) {
      // `2>&1` and `&>` are redirections, not the background operator, and `>|` is no pipe.
      if ((sep === '&' && (src[i - 1] === '>' || src[i + 1] === '>')) || (sep === '|' && src[i - 1] === '>')) {
        word += ch;
        inWord = true;
        continue;
      }
      endCommand(sep);
      i += sep.length - 1;
      continue;
    }
    if (/\s/.test(ch)) {
      endWord();
      continue;
    }
    word += ch;
    inWord = true;
  }
  endCommand();
  return commands;
}

/** Whether a `#` at a word's start may open a comment: not in `${#name}`. */
const opensComment = (src, at) => !(src[at - 1] === '{' && src[at - 2] === '$');

/** A `#` that opens a comment in one shell and is part of a word in another: after an escaped space, a closing backtick's space, or a brace. */
const EITHER = /(?:[\\`][ \t]|(?<!\$)\{|\})#/g;
/** In PowerShell more end a word before a `#`: a quote, a bracket, a number, a variable, a `\` at a line's end. `<#` opens a comment to its `#>`. */
const EITHER_POWERSHELL = /(?<=[^\s;&|(`])#|(?<=`[ \t])#|(?<=\\\r?\n)#/g;
/** Text whose quotes this file cannot follow on its own: data, a script within a string, a substitution. */
const NESTED = /<<|@['"]|\$'|\$\(|`|\b(?:bash|sh|zsh|dash|ksh|fish|pwsh|powershell|cmd|eval|iex|invoke-expression|ssh|su|env|xargs|flock|runuser|npx|pnpx|dlx)\b/i;

/**
 * The readings of a command whose `#` may be either, as texts that are plain
 * about it: the comment cut out, or the `#` made a letter. A quote in it hides
 * what follows in one reading and not in the other, so the guard judges each.
 * The first four are taken every way, and the rest all one way or the other.
 * One that is in quotes in a reading, or in a comment, stays as it is there.
 */
function readingsOf(command, toolName) {
  if (toolName !== 'PowerShell') return ways(command, EITHER, '\\');
  // PowerShell escapes nothing with `\`, which ends many a folder's name, and
  // skips an escaped space where a word may start.
  const plain = command.replace(/\\(?=[\s"'\\$`;&|()<>{}#]|$)/g, '/').replace(/(?<=^|[\s;&|({])`(?=[ \t])/g, '');
  return [...(plain === command ? [] : [plain]), ...ways(command, EITHER_POWERSHELL, '`'), ...(plain === command ? [] : ways(plain, EITHER_POWERSHELL, '`'))];
}

function ways(command, either, escape) {
  const places = [...command.matchAll(either)].map((match) => match.index + match[0].length - 1);
  if (!places.length) return [];
  const own = Math.min(places.length, 4);
  const followed = !NESTED.test(command);
  return Array.from({ length: 2 ** (own + (places.length > own ? 1 : 0)) }, (_, way) => {
    let out = '';
    let from = 0;
    let met = 0;
    let within = null;
    for (const at of places) {
      if (at < from) continue;
      const passed = command.slice(from, at);
      out += passed;
      from = at;
      if (followed) within = quoteAfter(passed, within, escape, out.at(-passed.length - 1));
      if (within) continue;
      from = at + 1;
      const cut = !((way >> Math.min(met, own)) & 1);
      met += 1;
      if (!cut) out += '_';
      else if (command[at - 1] === '<' && escape === '`') {
        const close = command.indexOf('#>', at + 1);
        from = close < 0 ? command.length : close + 2;
        out = `${out.slice(0, -1)} `;
      } else {
        const close = command.indexOf('\n', at);
        from = close < 0 ? command.length : close;
      }
    }
    return out + command.slice(from);
  });
}

/** What a shell is in after `text`, having been in `within` before it: a quote, a comment (`#`), or null. */
function quoteAfter(text, within, escape, before = '') {
  let now = within;
  for (let at = 0; at < text.length; at += 1) {
    const ch = text[at];
    if (now === '#') {
      if (ch === '\n') now = null;
    } else if (now === "'") {
      if (ch === "'") now = null;
    } else if (ch === escape) at += 1;
    else if (now === '"') {
      if (ch === '"') now = null;
    } else if (ch === '"' || ch === "'") now = ch;
    else if (ch === '#' && /^[\s;&|()]?$/.test(text[at - 1] ?? before)) now = '#';
  }
  return now;
}

function balanced(src, open) {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === '(') depth++;
    else if (src[i] === ')') {
      depth--;
      if (depth === 0) return { body: src.slice(open + 1, i), end: i };
    }
  }
  return { body: src.slice(open + 1), end: src.length };
}

function programName(word) {
  return path.basename(word.replace(/\\/g, '/')).toLowerCase().replace(/\.(exe|cmd|bat|ps1)$/, '');
}

/**
 * The programs that run another, with their options: `values` take a value,
 * `flags` do not, `split` holds a command line of its own, `positional` is one
 * word the program needs before the command (a duration, a priority, a mask, a
 * lock file), and `unreadable` adds arguments the guard cannot see or runs the
 * command as another user. `moves` are options that run the command in
 * another directory or as another user, so the guard cannot read the pull
 * request it acts on. An option outside these makes the command unclear.
 */
const WRAPPERS = {
  sudo: {
    values: ['-u', '--user', '-g', '--group', '-C', '--close-from', '-D', '--chdir', '-h', '--host', '-p', '--prompt', '-R', '--chroot', '-T', '--command-timeout', '-U', '--other-user', '-r', '--role', '-t', '--type'],
    flags: ['-A', '--askpass', '-b', '--background', '-B', '--bell', '-E', '--preserve-env', '-H', '--set-home', '-i', '--login', '-K', '--remove-timestamp', '-k', '--reset-timestamp', '-n', '--non-interactive', '-N', '--no-update', '-P', '--preserve-groups', '-S', '--stdin', '-s', '--shell'],
    moves: ['-u', '--user', '-g', '--group', '-D', '--chdir', '-R', '--chroot'],
  },
  env: {
    values: ['-u', '--unset', '-C', '--chdir', '-P'],
    flags: ['-i', '--ignore-environment', '-0', '--null', '-v', '--debug', '--ignore-signal', '--default-signal', '--block-signal', '--list-signal-handling'],
    split: ['-S', '--split-string'],
    moves: ['-C', '--chdir'],
  },
  command: { flags: ['-p', '-v', '-V'] },
  exec: { values: ['-a'], flags: ['-c', '-l'] },
  time: { values: ['-f', '--format', '-o', '--output'], flags: ['-a', '--append', '-p', '--portability', '-q', '--quiet', '-v', '--verbose'] },
  nohup: {},
  nice: { values: ['-n', '--adjustment'] },
  timeout: { values: ['-s', '--signal', '-k', '--kill-after'], flags: ['--preserve-status', '--foreground', '-v', '--verbose'], positional: /^\d+(\.\d+)?[smhd]?$/ },
  xargs: {
    values: ['-a', '--arg-file', '-d', '--delimiter', '-E', '-I', '-L', '-n', '--max-args', '-P', '--max-procs', '-s', '--max-chars', '--process-slot-var'],
    flags: ['-0', '--null', '-r', '--no-run-if-empty', '-t', '--verbose', '-p', '--interactive', '-x', '--exit', '--open-tty', '-o'],
    unreadable: true,
  },
  call: {},
  stdbuf: { values: ['-i', '--input', '-o', '--output', '-e', '--error'] },
  unbuffer: { flags: ['-p'] },
  chrt: { flags: ['-a', '--all-tasks', '-b', '--batch', '-d', '--deadline', '-f', '--fifo', '-i', '--idle', '-o', '--other', '-r', '--rr', '-R', '--reset-on-fork', '-v', '--verbose'], values: ['-T', '--sched-runtime', '-P', '--sched-period', '-D', '--sched-deadline'], positional: /^\d+$/ },
  ionice: { values: ['-c', '--class', '-n', '--classdata'], flags: ['-t', '--ignore'] },
  taskset: { flags: ['-a', '--all-tasks', '-c', '--cpu-list'], positional: /^(0x)?[0-9a-f,-]+$/i },
  caffeinate: { values: ['-t', '-w'], flags: ['-d', '-i', '-m', '-s', '-u'] },
  flock: {
    values: ['-w', '--timeout', '-E', '--conflict-exit-code'],
    flags: ['-s', '--shared', '-x', '-e', '--exclusive', '-u', '--unlock', '-n', '--nb', '--nonblock', '-o', '--close', '-F', '--no-fork', '--verbose'],
    split: ['-c', '--command'],
    positional: /^.+$/,
    // `-c <command>` may also follow the lock file, where the options end.
    unreadable: true,
  },
  setsid: { flags: ['-c', '--ctty', '-f', '--fork', '-w', '--wait'] },
  doas: { values: ['-u', '-C'], flags: ['-n', '-s', '-L'], unreadable: true },
  runuser: { values: ['-u', '--user', '-g', '--group', '-G', '--supp-group', '-s', '--shell', '-w', '--whitelist-environment'], flags: ['-l', '--login', '-m', '-p', '--preserve-environment', '-P', '--pty'], split: ['-c', '--command'], unreadable: true },
  su: { values: ['-g', '--group', '-G', '--supp-group', '-s', '--shell', '-w', '--whitelist-environment'], flags: ['-', '-l', '--login', '-m', '-p', '--preserve-environment', '-P', '--pty', '-f', '--fast'], split: ['-c', '--command', '--session-command'], unreadable: true },
  npx: { values: ['-p', '--package'], flags: ['-y', '--yes', '--no', '--no-install', '--ignore-existing', '-q', '--quiet'], split: ['-c', '--call'] },
  pnpx: { values: ['-p', '--package'], flags: ['-y', '--yes', '--no', '-q', '--quiet'], split: ['-c', '--call'] },
  bunx: { values: ['-p', '--package'], flags: ['--bun', '--no-install', '--silent', '--verbose'] },
  dlx: { values: ['--package'], flags: ['-s', '--silent', '--quiet'], split: ['-c', '--shell-mode'] },
};

/**
 * Reads one wrapper's options off the front of `rest`: the words left, whether
 * they could all be read, and any command line an option such as `env -S`
 * holds, which is split into words in its place.
 */
function wrapperOptions(spec, rest) {
  const values = new Set(spec.values ?? []);
  const flags = new Set(spec.flags ?? []);
  const split = new Set(spec.split ?? []);
  const moves = new Set(spec.moves ?? []);
  let unclear = Boolean(spec.unreadable);
  let i = 0;
  const lineFrom = (value) => {
    // A command line held by an option is read, but how it expands is not.
    unclear = true;
    return splitCommands(value)[0] ?? [];
  };
  const seen = (option) => {
    if (moves.has(option)) unclear = true;
  };
  while (i < rest.length && rest[i].startsWith('-') && (rest[i] !== '-' || flags.has('-'))) {
    const arg = rest[i];
    if (arg === '--') {
      i++;
      break;
    }
    const long = /^(--[\w-]+)=(.*)$/s.exec(arg);
    if (long) {
      if (split.has(long[1])) return { rest: [...lineFrom(long[2]), ...rest.slice(i + 1)], unclear };
      seen(long[1]);
      if (!values.has(long[1]) && !flags.has(long[1])) unclear = true;
      i++;
      continue;
    }
    if (arg.startsWith('--') || arg.length <= 2) {
      if (split.has(arg)) return { rest: [...lineFrom(rest[i + 1] ?? ''), ...rest.slice(i + 2)], unclear };
      seen(arg);
      if (values.has(arg)) i += 2;
      else {
        if (!flags.has(arg)) unclear = true;
        i++;
      }
      continue;
    }
    // `nice -10` is an adjustment; otherwise a cluster of short options, the
    // last of which may take a value, glued or as the next word.
    if (/^-\d+$/.test(arg) && spec === WRAPPERS.nice) {
      i++;
      continue;
    }
    let consumed = 1;
    for (let k = 1; k < arg.length; k++) {
      const option = `-${arg[k]}`;
      if (split.has(option)) {
        const glued = arg.slice(k + 1);
        return { rest: [...lineFrom(glued || (rest[i + 1] ?? '')), ...rest.slice(i + (glued ? 1 : 2))], unclear };
      }
      seen(option);
      if (values.has(option)) {
        if (k === arg.length - 1) consumed = 2;
        break;
      }
      if (!flags.has(option)) {
        unclear = true;
        break;
      }
    }
    i += consumed;
  }
  if (spec.positional) {
    if (spec.positional.test(rest[i] ?? '')) i++;
    else unclear = true;
  }
  return { rest: rest.slice(i), unclear };
}

/**
 * Drops what precedes the real program: assignments, `sudo`, `&`, `npx` and
 * kin, with their options. `unclear` is set where a wrapper's arguments could
 * not all be read, so where the program starts is a guess.
 */
function unwrap(words) {
  let rest = [...words];
  let unclear = false;
  for (;;) {
    if (!rest.length) return { words: rest, unclear };
    const first = rest[0];
    if (first === '&' || first === '.' || /^[A-Za-z_][A-Za-z0-9_]*=/.test(first) || /^\$env:/i.test(first)) {
      rest = rest.slice(1);
      continue;
    }
    const name = programName(first);
    const dlx = (name === 'pnpm' || name === 'yarn') && rest[1] === 'dlx';
    const spec = dlx ? WRAPPERS.dlx : Object.hasOwn(WRAPPERS, name) ? WRAPPERS[name] : null;
    if (spec) {
      const read = wrapperOptions(spec, rest.slice(dlx ? 2 : 1));
      rest = read.rest;
      unclear ||= read.unclear;
      continue;
    }
    return { words: rest, unclear };
  }
}

/** `bash|sh|zsh -c <script>` or `pwsh|powershell [-NoProfile] -Command <script>`, exactly as typed. */
function plainShell(words) {
  if (/^(bash|sh|zsh)$/.test(words[0] ?? '')) return words.length === 3 && words[1] === '-c';
  if (!/^(pwsh|powershell)$/i.test(words[0] ?? '')) return false;
  const options = words.slice(1, -1).map((word) => word.toLowerCase());
  return words.length >= 3 && options[options.length - 1] === '-command' && (options.length === 1 || (options.length === 2 && options[0] === '-noprofile'));
}

/** The script a nested shell runs, as in `bash -c "…"` or `pwsh -Command …`. */
function nestedScript(name, args) {
  if (['bash', 'sh', 'zsh', 'dash'].includes(name)) {
    const at = args.findIndex((arg) => /^-[a-z]*c[a-z]*$/.test(arg));
    return at >= 0 ? args[at + 1] : null;
  }
  if (['pwsh', 'powershell', 'cmd'].includes(name)) {
    const at = args.findIndex((arg) => /^([-/](c|command|encodedcommand)|\/k)$/i.test(arg));
    if (at < 0) return null;
    if (/encoded/i.test(args[at])) {
      try {
        return Buffer.from(args[at + 1] ?? '', 'base64').toString('utf16le');
      } catch {
        return null;
      }
    }
    return args.slice(at + 1).join(' ');
  }
  if (name === 'invoke-expression' || name === 'iex' || name === 'eval') return args.join(' ');
  return null;
}

// --- rules ----------------------------------------------------------------------

/** Hosts that are this machine, for `net use` to a local share. */
function thisMachine(host) {
  const name = host.toLowerCase().replace(/^\[|\]$/g, '');
  return ['localhost', '::1', '.', '?', os.hostname().toLowerCase()].includes(name)
    || /^127\./.test(name) || name.endsWith('.localhost') || name.startsWith(`${os.hostname().toLowerCase()}.`);
}

/** Programs that only read or record text: an API name in their arguments calls nothing. */
const READS_TEXT = new Set(["grep", "egrep", "rg", "git", "findstr", "select-string", "sls", "cat", "type", "gc", "get-content", "less", "head", "tail", "echo", "write-output", "gh", "glab"]);

/**
 * A command that maps a drive letter: `subst X: <path>`, `net use X:` to a
 * share on this machine, `New-PSDrive -Persist`, a DOS Devices registry
 * entry, or a call to `DefineDosDevice`. Listing letters and removing one
 * (`subst X: /D`, `net use X: /delete`) are not mappings.
 */
function checkDrive(name, args) {
  // The API is refused where it is called (a script's `DefineDosDevice(`, or
  // rundll32), never where its name is only read: a search, a log, a message.
  if (!READS_TEXT.has(name)) {
    // PowerShell names the call as its program: [K]::DefineDosDevice(...).
    if (/DefineDosDevice/i.test(name) || args.some((arg) => /DefineDosDevice\w*\s*\(/i.test(arg))) return 'drive';
    if (name === 'rundll32' && args.some((arg) => /DefineDosDevice/i.test(arg))) return 'drive';
  }
  if (name === 'subst') {
    if (args.some((arg) => /^\/d$/i.test(arg))) return null;
    return args.length >= 2 && /^[A-Za-z]:$/.test(args[0]) ? 'drive' : null;
  }
  if (name === 'net' && /^use$/i.test(args[0] ?? '')) {
    if (args.some((arg) => /^\/d(elete)?$/i.test(arg))) return null;
    // Only a letter (or `*`, the next free one) is a mapping; a bare share connection is not.
    if (!args.slice(1).some((arg) => /^([A-Za-z]:|\*)$/.test(arg))) return null;
    // A shell may have eaten one of the two leading backslashes; either form names a host.
    const host = args.slice(1).map((arg) => /^[\\/]{1,2}([^\\/]+)[\\/]/.exec(arg)?.[1]).find(Boolean);
    return host && thisMachine(host) ? 'drive' : null;
  }
  if (['new-psdrive', 'ndr', 'mount'].includes(name)) {
    // PowerShell takes any unambiguous prefix of a parameter: -Pe, -Pers, -Persist.
    return args.some((arg) => /^-pe(r(s(i(s(t)?)?)?)?)?(:\$?true)?$/i.test(arg)) ? 'drive' : null;
  }
  if (['reg', 'new-itemproperty', 'set-itemproperty', 'new-item', 'set-item', 'sp', 'ni', 'si'].includes(name)) {
    // Reading or deleting a DOS Devices entry maps nothing; deleting one is the registry's `subst X: /D`.
    return /dos\s*devices/i.test(args.join(' ')) && !/^(query|export|delete)$/i.test(args[0] ?? '') ? 'drive' : null;
  }
  return null;
}

/** `git worktree add` options that take a value. */
const WORKTREE_VALUE_OPTIONS = new Set(['-b', '-B', '--reason']);

/** `git worktree add <path>` into a `.aep/worktrees/` folder, which only AEP's scripts make. */
function checkWorktreeAdd(rest, dir) {
  if (rest[0] !== 'add') return null;
  for (let k = 1; k < rest.length; k++) {
    const arg = rest[k];
    if (WORKTREE_VALUE_OPTIONS.has(arg)) {
      k++;
      continue;
    }
    if (arg === '--') {
      const target = rest[k + 1];
      return target && aepWorktreePath(path.resolve(dir, target)) ? 'worktree' : null;
    }
    if (arg.startsWith('-')) continue;
    return aepWorktreePath(path.resolve(dir, arg)) ? 'worktree' : null;
  }
  return null;
}

function aepWorktreePath(target) {
  return /(^|\/)\.aep\/worktrees(\/|$)/i.test(target.replace(/\\/g, '/'));
}

const PUBLISHERS = [
  { program: ['cargo'], sub: ['publish'] },
  { program: ['twine'], sub: ['upload'] },
  { program: ['gem'], sub: ['push'] },
  { program: ['poetry', 'flit', 'hatch', 'uv', 'pdm', 'deno', 'jsr', 'vsce', 'ovsx', 'changeset', 'lerna'], sub: ['publish'] },
  { program: ['dotnet'], sub: ['nuget'], next: 'push' },
  { program: ['nuget'], sub: ['push'] },
  { program: ['mvn', 'mvnw'], sub: ['deploy'] },
  { program: ['gradle', 'gradlew'], sub: ['publish'] },
  { program: ['docker', 'podman'], sub: ['push'] },
];

/** The words after the program, without its leading options. */
const VALUE_OPTIONS = new Set(['-R', '--repo', '--filter', '-F', '--workspace', '-w', '--cwd', '-C', '--dir', '--prefix', '--manifest-path', '-p', '--package', '--registry', '--tag', '--otp', '--access', '-H', '--hostname']);

function positionals(args) {
  const out = [];
  for (let i = 0; i < args.length; i++) {
    if (VALUE_OPTIONS.has(args[i])) i++;
    else if (!args[i].startsWith('-')) out.push(args[i]);
  }
  return out;
}

const JS_MANAGERS = new Set(['npm', 'pnpm', 'yarn', 'bun']);

function checkPublish(name, args) {
  if (args.includes('--dry-run') || (args.includes('-n') && name === 'cargo')) return null;
  const words = positionals(args);
  // `npm run publish` runs a script named publish, which is asked about too.
  if (JS_MANAGERS.has(name)) return words.includes('publish') || (words[0] === 'dist-tag' && words[1] === 'add') ? 'publish' : null;
  for (const rule of PUBLISHERS) {
    if (!rule.program.includes(name)) continue;
    if (name === 'gradle' || name === 'gradlew') {
      if (words.some((word) => /^(:.*:)?publish/.test(word))) return 'publish';
      continue;
    }
    if (name === 'mvn' || name === 'mvnw') {
      if (words.includes('deploy') || words.some((word) => /:deploy$/.test(word))) return 'publish';
      continue;
    }
    if (rule.sub.includes(words[0]) && (!rule.next || words[1] === rule.next)) return 'publish';
  }
  return null;
}

/**
 * A merge the human already granted is theirs, so it is allowed outright and
 * not left to the runtime's permission mode. The forge's CLI names the pull
 * request the merge acts on, exactly as the merge names it; it must be this
 * clone's own repository's and not from a fork, and its grant (`grantedAt`)
 * must cover merging, and bypassing the rules too for `--admin`. A merge of a
 * whole stack, set to merge later, chained after other commands, with its
 * target or repository unclear is asked as a shape the guard cannot read; one
 * the forge cannot name, or with no grant, is asked as a merge.
 */
function checkMerge({ forge = null, target, repo, admin = false, stack = false, auto = false, unclear = false, expectedHead, dir }, context) {
  // An auto-merge lands a later head nobody read; a merge chained after other
  // commands may act on a pull request they changed. Neither is read.
  if (stack || auto || unclear || context.repoOverride || context.chained || context.unclearWrap) return 'shape';
  const refused = admin ? 'bypass' : 'merge';
  if (typeof context.pullRequest !== 'function' || typeof context.grantedAt !== 'function') return refused;
  const where = dir ?? context.cwd;
  const named = target === undefined || target === null || target === '' ? undefined : String(target).replace(/^#(?=\d+$)/, '');
  const inRepo = repo === undefined || repo === null || repo === '' ? undefined : String(repo);
  if (inRepo && !context.ownRepo?.(inRepo, where)) return refused;
  // With no target, the current branch's pull request in this clone; the
  // repository named must then be the one it belongs to.
  const pr = context.pullRequest({ forge, target: named, repo: named ? inRepo : undefined, dir: where });
  if (!pr?.head || pr.cross || !context.ownRepo?.(pr.url, where)) return refused;
  if (inRepo && !sameKey(repoKey(inRepo), repoKey(pr.url))) return refused;
  // An expected head may be the full commit or a prefix of at least seven.
  if (expectedHead !== undefined && expectedHead !== null && expectedHead !== '') {
    const expected = String(expectedHead).toLowerCase();
    if (!/^[0-9a-f]{7,64}$/.test(expected) || !String(pr.head).toLowerCase().startsWith(expected)) return refused;
  }
  const granted = context.grantedAt(pr.head, pr.base, where);
  const grant = typeof granted === 'object' && granted !== null ? granted : { merge: granted === true, bypass: false };
  if (!grant.merge) return refused;
  return admin && !grant.bypass ? 'bypass' : 'allow';
}

/**
 * The `aep.mjs` scripts a directory may run as its own: the one in its
 * worktree's toplevel and the one in the main checkout, each only while it is
 * the file the base has. An agent can edit its working copy or commit a
 * change; neither matches the primary remote's copy of the base, so neither
 * runs as the repository's own.
 */
function ownAepScripts(dir, base) {
  const rel = '.aep/scripts/aep.mjs';
  const tops = [git(dir, ['rev-parse', '--show-toplevel']), mainCheckout(dir)].filter(Boolean);
  return tops.filter((top) => {
    if (git(top, ['status', '--porcelain', '--', rel]) !== '') return false;
    const remote = base && primaryRemote(top, base);
    const head = git(top, ['rev-parse', `HEAD:${rel}`]);
    return Boolean(remote && head && head === git(top, ['rev-parse', `${remote}/${base}:${rel}`]));
  }).map((top) => path.join(top, ...rel.split('/')));
}

/** Whether `wanted` names the effort a branch holds, as `aep.mjs` resolves a name: whole, by number, or by slug. */
function namesEffort(wanted, branch) {
  if (!branch) return false;
  if (wanted === branch) return true;
  return /^\d+$/.test(wanted) ? branch.startsWith(`${wanted}-`) : /^\d+-/.test(branch) && branch.replace(/^\d+-/, '') === wanted;
}

/**
 * `node <repo>/.aep/scripts/aep.mjs land [<effort>] [--bypass <why>]` merges
 * the current branch's pull request, past the rules under `--bypass`. It
 * refuses to merge without a grant itself, so the guard allows it when the
 * grant verifies and otherwise stands aside rather than raise a button for an
 * effort that stops at ready. Allowed only as typed: the bare `node`, no
 * options or environment before it, the repository's own script, and an
 * effort, if named, that the current branch holds.
 */
function checkLand(words, context) {
  if (!/^node(\.exe)?$/.test(words[0] ?? '') || words[2] !== 'land') return null;
  const script = words[1] ?? '';
  if (!/(^|[\\/])aep\.mjs$/i.test(script)) return null;
  const own = typeof context.aepScripts === 'function' ? context.aepScripts(context.cwd) : ownAepScripts(context.cwd, context.mergedBase?.() ?? context.base);
  const resolved = canonical(path.resolve(context.cwd, script));
  if (!(own ?? []).some((file) => canonical(file) === resolved)) return null;
  let admin = false;
  const efforts = [];
  for (let i = 3; i < words.length; i++) {
    if (words[i] === '--bypass') {
      if (words[i + 1] === undefined) return null;
      admin = true;
      i++;
    } else if (words[i].startsWith('--bypass=')) admin = true;
    else if (words[i].startsWith('-')) return null;
    else efforts.push(words[i]);
  }
  if (efforts.length > 1) return null;
  if (efforts.length) {
    const branch = typeof context.branch === 'function' ? context.branch(context.cwd) : context.branch;
    if (!namesEffort(efforts[0], branch)) return null;
  }
  return checkMerge({ admin, dir: context.cwd }, context) === 'allow' ? 'allow' : null;
}

/** Options that take a value, for `gh pr merge` and `glab mr merge` apart: `-m` is gh's `--merge`, glab's `--message`. */
const MERGE_VALUE_OPTIONS = {
  gh: new Set(['-R', '--repo', '-t', '--subject', '-b', '--body', '-F', '--body-file', '--match-head-commit', '-A', '--author-email']),
  glab: new Set(['-R', '--repo', '-m', '--message', '--squash-message', '--sha']),
};

/** Options that arm a merge for later: gh's `--auto`, glab's `--auto-merge` and `--when-pipeline-succeeds`. */
const AUTO_MERGE = new Set(['--auto', '--auto-merge', '--when-pipeline-succeeds']);

/**
 * Reads `gh pr merge …` or `glab mr merge …` from the words after the program:
 * the one target, the repository wherever `-R` sits and however it is written,
 * `--admin` and auto-merge in any form but `=false`. More than one target makes it
 * unclear, which is also where an unknown option's value lands.
 */
function mergeArgs(forge, args) {
  const values = MERGE_VALUE_OPTIONS[forge];
  const words = [];
  let repo;
  let admin = false;
  let auto = false;
  let unclear = false;
  let expectedHead;
  // The head a merge pins: gh's --match-head-commit, glab's --sha.
  const pins = forge === 'glab' ? ['--sha'] : ['--match-head-commit'];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--') {
      words.push(...args.slice(i + 1));
      break;
    }
    const long = /^(--[\w-]+)=(.*)$/s.exec(arg);
    if (long) {
      if (long[1] === '--repo') repo = long[2];
      else if (long[1] === '--admin') admin = !/^false$/i.test(long[2]);
      else if (AUTO_MERGE.has(long[1])) auto = !/^false$/i.test(long[2]);
      else if (pins.includes(long[1])) expectedHead = long[2];
      continue;
    }
    if (/^-R./.test(arg)) {
      repo = arg.slice(2).replace(/^=/, '');
      continue;
    }
    // A combined shorthand carrying -R (`-dRother/x`) names a repository the
    // reader would have to unpick; it is asked.
    if (/^-[A-Za-z]+R/.test(arg)) unclear = true;
    if (values.has(arg)) {
      if (arg === '-R' || arg === '--repo') repo = args[i + 1];
      else if (pins.includes(arg)) expectedHead = args[i + 1] ?? '';
      i++;
      continue;
    }
    if (arg === '--admin') admin = true;
    else if (AUTO_MERGE.has(arg)) auto = true;
    else if (!arg.startsWith('-')) words.push(arg);
  }
  // words: the subcommand pair, then at most one target.
  if (words.length > 3) unclear = true;
  return { target: words[2], repo, admin, auto, unclear, expectedHead };
}

function checkForge(name, args, context) {
  const words = positionals(args);
  if (name === 'gh') {
    if (words[0] === 'pr' && words[1] === 'merge') return checkMerge({ forge: 'gh', ...mergeArgs('gh', args) }, context);
    if (words[0] === 'release' && words[1] === 'create') return 'release';
    if (words[0] === 'api') return checkApi(args);
  }
  if (name === 'glab') {
    if (words[0] === 'mr' && words[1] === 'merge') return checkMerge({ forge: 'glab', ...mergeArgs('glab', args) }, context);
    if (words[0] === 'release' && words[1] === 'create') return 'release';
    if (words[0] === 'api') return checkApi(args);
  }
  if ((name === 'gh' || name === 'glab') && words[0] && !FORGE_COMMANDS[name].has(words[0]) && (context.aliasDepth ?? 0) < 3) {
    return checkAlias(name, words[0], args.slice(args.indexOf(words[0]) + 1), context);
  }
  if (name === 'tea' && words[0] === 'pr' && words[1] === 'merge') return 'merge';
  if (['curl', 'wget', 'http', 'https', 'invoke-restmethod', 'invoke-webrequest', 'irm', 'iwr'].includes(name)) return checkApi(args);
  if (['semantic-release', 'goreleaser', 'release-it'].includes(name)) {
    if (args.includes('--dry-run') || args.includes('--snapshot')) return null;
    if (name === 'goreleaser' && words[0] && words[0] !== 'release') return null;
    return 'release';
  }
  return null;
}

/** The forge CLIs' own top-level commands; any other first word may be an alias. */
const FORGE_COMMANDS = {
  gh: new Set(['accessibility', 'actions', 'agent-task', 'alias', 'api', 'attestation', 'auth', 'browse', 'cache', 'codespace', 'completion', 'config', 'copilot', 'discussion', 'environment', 'exit-codes', 'extension', 'formatting', 'gist', 'gpg-key', 'help', 'issue', 'label', 'licenses', 'mintty', 'org', 'pr', 'preview', 'project', 'reference', 'release', 'repo', 'ruleset', 'run', 'search', 'secret', 'skill', 'ssh-key', 'status', 'telemetry', 'variable', 'version', 'workflow']),
  glab: new Set(['alias', 'api', 'attestation', 'auth', 'changelog', 'check-update', 'ci', 'cluster', 'completion', 'config', 'deploy-key', 'duo', 'gpg-key', 'help', 'incident', 'issue', 'iteration', 'job', 'label', 'milestone', 'mr', 'opentofu', 'release', 'repo', 'runner', 'schedule', 'securefile', 'snippet', 'ssh-key', 'stack', 'token', 'user', 'variable', 'version']),
};

/**
 * A forge CLI alias, such as `gh alias set m 'pr merge'`, is read as what it
 * expands to. An alias with placeholders or one that runs a shell is asked
 * when it mentions a merge or a release, since its expansion cannot be read.
 */
function checkAlias(name, alias, rest, context) {
  const expansion = context.forgeAlias?.(name, alias);
  if (!expansion) return null;
  if (expansion.startsWith('!') || expansion.includes('$')) {
    return /\bmerge\b/i.test(expansion) ? 'merge' : /\brelease\b/i.test(expansion) ? 'release' : null;
  }
  const words = splitCommands(expansion)[0] ?? [];
  return checkForge(name, [...words, ...rest], over(context, { aliasDepth: (context.aliasDepth ?? 0) + 1 }));
}

/** A forge's REST or GraphQL call that merges a pull request or creates a release. */
function checkApi(args) {
  const joined = args.join(' ');
  if (/\/pulls\/\d+\/merge\b|\/merge_requests\/\d+\/merge\b|mergePullRequest|enablePullRequestAutoMerge|mergeBranch\b/.test(joined)) return 'merge';
  const method = (() => {
    const at = args.findIndex((arg) => /^(-X|--method|-Method)$/i.test(arg));
    if (at >= 0) return (args[at + 1] ?? '').toUpperCase();
    const glued = args.find((arg) => /^(-X|--method=)/.test(arg));
    if (glued) return glued.replace(/^(-X|--method=)/, '').toUpperCase();
    // `gh api` and curl switch to POST when given fields or a body.
    return args.some((arg) => /^(-f|-F|--field|--raw-field|--input|-d|--data.*|-Body)$/i.test(arg)) ? 'POST' : 'GET';
  })();
  if (method === 'POST' && /\/releases\/?(\s|$|\?)/.test(`${joined} `)) return 'release';
  return null;
}

const PUSH_VALUE_OPTIONS = new Set(['-o', '--push-option', '--repo', '--receive-pack', '--exec']);

/** Git's own commands, which no alias can replace; any other subcommand may be an alias. */
const GIT_COMMANDS = new Set(['add', 'am', 'annotate', 'apply', 'archive', 'backfill', 'bisect', 'blame', 'branch', 'bugreport', 'bundle', 'cat-file', 'check-attr', 'check-ignore',
  'check-mailmap', 'check-ref-format', 'checkout', 'checkout-index', 'cherry', 'cherry-pick', 'citool', 'clean', 'clone', 'column', 'commit', 'commit-graph', 'commit-tree', 'config',
  'count-objects', 'credential', 'daemon', 'describe', 'diagnose', 'diff', 'diff-files', 'diff-index', 'diff-tree', 'difftool', 'fast-export', 'fast-import', 'fetch', 'fetch-pack',
  'filter-branch', 'fmt-merge-msg', 'for-each-ref', 'for-each-repo', 'format-patch', 'fsck', 'gc', 'get-tar-commit-id', 'grep', 'gui', 'hash-object', 'help', 'hook', 'index-pack',
  'init', 'instaweb', 'interpret-trailers', 'log', 'ls-files', 'ls-remote', 'ls-tree', 'maintenance', 'merge', 'merge-base', 'merge-file', 'merge-index', 'merge-tree', 'mergetool',
  'mktag', 'mktree', 'multi-pack-index', 'mv', 'name-rev', 'notes', 'pack-objects', 'pack-redundant', 'pack-refs', 'patch-id', 'prune', 'prune-packed', 'pull', 'push', 'range-diff',
  'read-tree', 'rebase', 'reflog', 'refs', 'remote', 'repack', 'replace', 'replay', 'request-pull', 'rerere', 'reset', 'restore', 'rev-list', 'rev-parse', 'revert', 'rm',
  'send-email', 'send-pack', 'shortlog', 'show', 'show-branch', 'show-index', 'show-ref', 'sparse-checkout', 'stage', 'stash', 'status', 'stripspace', 'submodule', 'switch',
  'symbolic-ref', 'tag', 'unpack-file', 'unpack-objects', 'update-index', 'update-ref', 'update-server-info', 'var', 'verify-commit', 'verify-pack', 'verify-tag', 'version',
  'whatchanged', 'worktree', 'write-tree']);

/** Reads `git <global options> push …` and returns the reason to ask, if any. */
function checkGit(args, context) {
  let dir = context.cwd;
  let i = 0;
  const aliases = new Map();
  while (i < args.length && args[i].startsWith('-')) {
    if (args[i] === '-C') {
      dir = path.resolve(context.cwd, args[i + 1] ?? '.');
      i += 2;
    } else if (args[i] === '-c' || args[i] === '--git-dir' || args[i] === '--work-tree' || args[i] === '--namespace') {
      const alias = args[i] === '-c' && /^alias\.([^=]+)=(.*)$/is.exec(args[i + 1] ?? '');
      if (alias) aliases.set(alias[1].toLowerCase(), alias[2]);
      i += 2;
    } else i += 1;
  }
  // A subcommand git does not have is an alias, given on the command line or
  // in git's config, read as what it expands to: a shell alias as a command the
  // guard cannot fully read, a git one as git words. Git never lets an alias
  // replace a built-in, and config is asked only for a word that is not one.
  const sub = args[i];
  const aliased = sub !== undefined && !sub.startsWith('-') && !GIT_COMMANDS.has(sub);
  const alias = !aliased ? undefined
    : aliases.get(sub.toLowerCase()) ?? (typeof context.gitAlias === 'function' ? context.gitAlias(sub, dir) ?? undefined : undefined);
  if (alias !== undefined) {
    // An alias of an alias of an alias is not followed further: asked.
    if ((context.aliasDepth ?? 0) >= 3) return 'alias';
    const deeper = over(context, { aliasDepth: (context.aliasDepth ?? 0) + 1 });
    if (alias.startsWith('!')) {
      return checkShell(`${alias.slice(1)} ${args.slice(i + 1).join(' ')}`, { ...deeper, unclearWrap: true, granted: undefined });
    }
    return checkGit([...args.slice(0, i), ...(splitCommands(alias)[0] ?? []), ...args.slice(i + 1)], deeper);
  }
  if (args[i] === 'worktree') return checkWorktreeAdd(args.slice(i + 1), dir);
  if (args[i] !== 'push') return null;
  const rest = args.slice(i + 1);
  if (rest.includes('--dry-run') || rest.includes('-n')) return null;
  const positional = [];
  let force = false;
  let tags = false;
  let all = false;
  let deleting = false;
  for (let k = 0; k < rest.length; k++) {
    const arg = rest[k];
    if (PUSH_VALUE_OPTIONS.has(arg)) {
      k++;
      continue;
    }
    if (arg === '--') {
      positional.push(...rest.slice(k + 1));
      break;
    }
    if (/^--force(-with-lease|-if-includes)?(=.*)?$/.test(arg)) force = true;
    else if (arg === '--tags' || arg === '--follow-tags') tags = true;
    else if (arg === '--mirror' || arg === '--all' || arg === '--branches') all = true;
    else if (arg === '--delete') deleting = true;
    else if (/^-[A-Za-z]+$/.test(arg)) {
      if (arg.includes('f')) force = true;
      if (arg.includes('d')) deleting = true;
    } else if (!arg.startsWith('-')) positional.push(arg);
  }
  // Every reason the push gives, in the order they are asked; the first the
  // effort has not granted through `allow:` is the answer.
  const hits = [];
  if (force) hits.push('force');
  if (all) hits.push('all');
  if (tags) hits.push('tags');
  const bases = new Set(['main', 'master', ...(context.bases?.() ?? [context.base])].filter(Boolean));
  const refspecs = positional.slice(1);
  const current = () => (typeof context.branch === 'function' ? context.branch(dir) : context.branch) ?? null;
  if (!refspecs.length) {
    const branch = current();
    if (branch && bases.has(branch)) hits.push({ kind: 'base', base: branch });
  }
  for (const refspec of refspecs) {
    if (refspec.startsWith('+')) hits.push('force');
    const spec = refspec.replace(/^\+/, '');
    const [src, dst] = spec.includes(':') ? spec.split(/:(.*)/s) : [spec, undefined];
    const target = dst === undefined ? src : dst || src;
    if (/^refs\/tags\//.test(target) || /^refs\/tags\//.test(src)) {
      hits.push('tags');
      continue;
    }
    let name = target.replace(/^refs\/heads\//, '');
    if (name === 'HEAD' || name === '@') name = current() ?? name;
    if (bases.has(name)) {
      hits.push({ kind: 'base', base: name });
      continue;
    }
    if (deleting) continue;
    if (dst === undefined && !src.startsWith('refs/') && typeof context.isTag === 'function' && context.isTag(src, dir)) hits.push('tags');
    else if (dst === undefined && Array.isArray(context.tags) && context.tags.includes(src)) hits.push('tags');
  }
  return hits.find((hit) => !isGranted(hit, context)) ?? null;
}

/** Whether the effort granted this finding through `allow:`, in the pass that reads grants. */
function isGranted(found, context) {
  const kind = grantFor(found);
  return Boolean(kind && context.granted?.has(kind));
}

function checkWords(words, context, depth) {
  const { words: command, unclear } = unwrap(words);
  if (!command.length) return null;
  if (unclear && !context.unclearWrap) {
    // Where the program starts is a guess: read every place it could start,
    // and any word that is a command line of its own (`su bob -c "…"`), with
    // any merge found asked as a shape the guard cannot read and nothing granted.
    const ctx = over(context, { unclearWrap: true, granted: undefined });
    for (let at = 0; at < command.length; at++) {
      const found = (depth < 3 && /\s/.test(command[at]) ? checkShell(command[at], ctx, depth + 1) : null) ?? checkWords(command.slice(at), ctx, depth);
      if (found) return found;
    }
    return null;
  }
  const name = programName(command[0]);
  const args = command.slice(1);
  if (depth < 3) {
    const script = nestedScript(name, args);
    if (script) {
      // Only a shell run exactly as `bash -c <script>` or `pwsh [-NoProfile]
      // -Command <script>` runs nothing but the script: any other word (a
      // script file, a profile, an environment variable) may run more, so
      // nothing inside it is allowed or granted: what would have been allowed
      // is a reserved act it cannot verify, and asks.
      if (plainShell(words)) {
        const found = checkShell(script, context, depth + 1);
        if (found) return found;
      } else {
        const found = checkShell(script, over(context, { granted: undefined }), depth + 1);
        if (found) return found === 'allow' ? 'shape' : found;
      }
    }
  }
  const drive = checkDrive(name, args);
  if (drive) return drive;
  if (!context.unclearWrap && isNameless(words, name, args) && context.aepRepo?.(context.cwd)) return 'nameless';
  if (name === 'git') return checkGit(args, context);
  if (name === 'node') return checkLand(words, context);
  const found = checkForge(name, args, context) ?? checkPublish(name, args);
  return found && !isGranted(found, context) ? found : null;
}

/** `cd <dir>`, the bare builtin: the directory, or null. */
function cdTarget(words) {
  if (!words || words.length !== 2 || !/^(cd|set-location)$/i.test(words[0])) return null;
  return words[1] === '-' ? null : words[1];
}

/** `head` or `tail`, the bare words, reading the pipe with options only. */
function isPager(words) {
  return Boolean(words?.length) && /^(head|tail)$/.test(words[0])
    && words.slice(1).every((word) => /^(-[\w-]*(=\S+)?|[+-]?\d+)$/.test(word));
}

/**
 * The shapes agents write around one command, read as that command alone:
 * `cd <dir> && <command>`, `<command> | head` or `| tail` (with options), and
 * `2>&1` on the command. Returns its words and the directory it runs in, or
 * null for any other chaining.
 */
function loneCommand(text, cwd) {
  const marks = {};
  const commands = splitCommands(String(text ?? '').trim(), marks);
  if (!commands.length || marks.odd || marks.lifted) return null;
  let at = 0;
  let dir = null;
  const into = cdTarget(commands[0]);
  if (commands.length > 1 && into && marks.seps[0] === '&&') {
    dir = path.resolve(cwd, into);
    at = 1;
  }
  let end = at + 1;
  if (end < commands.length && marks.seps[at] === '|' && isPager(commands[end])) end++;
  if (end !== commands.length || ![null, '\n'].includes(marks.seps[end - 1])) return null;
  const words = [...commands[at]];
  while (words.length > 1 && words[words.length - 1] === '2>&1') words.pop();
  return { words, dir };
}

/** The directory a command runs in: after a leading `cd <dir> &&`, else `cwd`. */
function commandDir(text, cwd) {
  const marks = {};
  const commands = splitCommands(String(text ?? '').trim(), marks);
  const into = cdTarget(commands[0]);
  return into && commands.length > 1 && marks.seps[0] === '&&' && !marks.odd ? path.resolve(cwd, into) : cwd;
}

/**
 * The first thing to ask about in a shell command, or 'allow' when the only
 * thing in it is a merge whose grant verified. A merge is read only when it
 * is the whole command, give or take the shapes `loneCommand` reads, at every
 * depth.
 */
function checkShell(text, context, depth = 0) {
  const lone = loneCommand(text, context.cwd);
  if (lone) return checkWords(lone.words, lone.dir ? over(context, { cwd: lone.dir }) : context, depth);
  const commands = splitCommands(text);
  const ctx = commands.length > 1 && !context.chained ? over(context, { chained: true }) : context;
  // What is refused wins over what is asked, wherever it sits in the line.
  let allowed = null;
  let first = null;
  for (const words of commands) {
    const found = checkWords(words, ctx, depth);
    if (refused(found)) return found;
    if (found === 'allow') allowed = found;
    else if (found && !first) first = found;
  }
  return first ?? allowed;
}

// --- paths ----------------------------------------------------------------------

const caseless = process.platform === 'win32' || process.platform === 'darwin';

/** An absolute path with every existing part resolved (8.3 names, links), for comparing. */
function canonical(target) {
  let current = path.resolve(target);
  const tail = [];
  for (;;) {
    try {
      const real = fs.realpathSync.native(current);
      current = path.join(real, ...tail.reverse());
      break;
    } catch {
      const parent = path.dirname(current);
      if (parent === current) {
        current = path.join(current, ...tail.reverse());
        break;
      }
      tail.push(path.basename(current));
      current = parent;
    }
  }
  const norm = current.replace(/\\/g, '/').replace(/\/+$/, '');
  return caseless ? norm.toLowerCase() : norm;
}

function inside(target, root) {
  return target === root || target.startsWith(`${root}/`);
}

/**
 * Folders that are in the project's roots whatever git says, so that most
 * writes need no git: the project the runtime names, and the session's own
 * folder, save where it lies outside that project. Never one read off a path,
 * which git might not take for a checkout. None where the roots were passed in.
 */
function knownRoots(context) {
  if (!Object.getOwnPropertyDescriptor(context, 'roots')?.get || process.env.GIT_DIR || process.env.GIT_WORK_TREE) return [];
  const project = process.env.CLAUDE_PROJECT_DIR;
  if (!project) return [context.cwd];
  return inside(canonical(context.cwd), canonical(project)) ? [project, context.cwd] : [project];
}

/** The board's own files, and the note `aep note` keeps, as a path or as where a command writes. */
const BOARD_FILE = /[\\/]\.aep[\\/]scratch[\\/](?:board(?:[\\/]|$)|[^\\/]+[\\/]now\.md$)/i;

/** Programs that write a file they name: which of their words it is, given those that are no option. */
const WRITERS = {
  tee: (plain) => plain,
  cp: (plain) => plain.slice(1).slice(-1),
  mv: (plain) => plain.slice(1).slice(-1),
  'copy-item': (plain, named) => named.destination ?? plain.slice(1, 2),
  'move-item': (plain, named) => named.destination ?? plain.slice(1, 2),
  'set-content': (plain, named) => named.path ?? plain.slice(0, 1),
  'add-content': (plain, named) => named.path ?? plain.slice(0, 1),
  'out-file': (plain, named) => named.path ?? plain.slice(0, 1),
  'new-item': (plain, named) => named.path ?? plain.slice(0, 1),
  sed: (plain, named, args) => (args.some((arg) => /^(?:-[a-z]*i|--in-place)/.test(arg)) ? plain.slice(1) : []),
};

/** Characters no command holds, standing for what `prepared` took out: a substitution, a quoted `>` or `<`, a subshell's ends. */
const UNKNOWN = '\u0001';
const QUOTED = { '>': '\u0002', '<': '\u0003' };
const [OPENS, CLOSES] = ['\u0004', '\u0005'];
const unquoted = (word) => word.replaceAll(QUOTED['>'], '>').replaceAll(QUOTED['<'], '<');

/**
 * A command made ready for `splitCommands` where its words are read as paths:
 * a `>` in quotes is marked as text, a subshell's ends are commands of their own,
 * and each substitution leaves a mark in its place, its script in `inner`.
 */
function prepared(text) {
  const src = stripData(text);
  const inner = [];
  let out = '';
  let quote = null;
  for (let at = 0; at < src.length; at += 1) {
    const ch = src[at];
    if (quote !== "'" && ch === '$' && src[at + 1] === '(') {
      const { body, end } = balanced(src, at + 1);
      inner.push(body);
      out += UNKNOWN;
      at = end;
    } else if (quote) {
      if (ch === quote) quote = null;
      else if (quote === '"' && ch === '\\' && '"\\$`'.includes(src[at + 1])) {
        out += ch;
        at += 1;
      }
      out += QUOTED[src[at]] ?? src[at] ?? '';
    } else if (ch === '#' && /^[\s;&|(){}]?$/.test(src[at - 1] ?? '') && opensComment(src, at)) {
      // A comment, whose apostrophe opens no quote.
      const close = src.indexOf('\n', at);
      at = (close < 0 ? src.length : close) - 1;
    } else if (ch === '\\' && /[\s"'\\$`;&|()<>{}#]/.test(src[at + 1] ?? '')) {
      at += 1;
      out += QUOTED[src[at]] ?? `\\${src[at]}`;
    } else if (ch === '`' && !/\s/.test(src[at + 1] ?? ' ') && src.indexOf('`', at + 1) > at + 1) {
      const close = src.indexOf('`', at + 1);
      inner.push(src.slice(at + 1, close));
      out += UNKNOWN;
      at = close;
    } else {
      if (ch === '"' || ch === "'") quote = ch;
      out += ch === '(' ? `;${OPENS};` : ch === ')' ? `;${CLOSES};` : ch;
    }
  }
  return { text: out, inner };
}

/**
 * Every simple command in `text`, a nested shell's and a substitution's too:
 * `{ dir, words, targets, command, apart }`, the folder it runs in, its words,
 * where its redirects write, the words from its program on, and whether it is
 * left running (`&`).
 */
function commandsIn(text, cwd, depth = 0) {
  const { text: ready, inner } = prepared(spellOut(String(text)));
  const marks = {};
  const found = depth < 3 ? inner.flatMap((script) => commandsIn(script, cwd, depth + 1)) : [];
  const back = [];
  let dir = cwd;
  splitCommands(ready, marks).forEach((all, place) => {
    if (all[0] === OPENS) return back.push(dir);
    if (all[0] === CLOSES) {
      dir = back.pop() ?? dir;
      return null;
    }
    const words = [];
    const targets = [];
    for (let at = 0; at < all.length; at += 1) {
      const to = /^([^<>]*?)\d?&?>{1,2}\|?(?!&)(.*)$/s.exec(all[at]);
      if (!to) {
        if (!/^<|^\d?>&/.test(all[at])) words.push(unquoted(all[at]));
        else if (/^<+$/.test(all[at])) at += 1;
        continue;
      }
      if (to[1]) words.push(unquoted(to[1]));
      const target = to[2] || all[at += 1];
      if (target) targets.push(unquoted(target));
    }
    while (/^(?:if|then|elif|else|while|until|do|!)$/.test(words[0] ?? '')) words.shift();
    const { words: command } = unwrap(words);
    found.push({ dir, words, targets, command, apart: marks.seps[place] === '&' });
    const into = cdTarget(command);
    if (into) dir = path.resolve(dir, into);
    const script = command.length && depth < 3 ? nestedScript(programName(command[0]), command.slice(1)) : null;
    if (script) found.push(...commandsIn(script, dir, depth + 1));
    return null;
  });
  return found;
}

/** The files a shell command writes by a redirect or a program of `WRITERS`, read from its words, so a path it only quotes or reads is none. */
function writtenBy(text, cwd) {
  if (!/board|now\.md|scratch/i.test(`${text} ${cwd}`)) return [];
  return commandsIn(text, cwd).flatMap(({ dir, targets, command }) => {
    const written = [...targets];
    const name = command.length ? programName(command[0]) : '';
    if (Object.hasOwn(WRITERS, name)) {
      const args = command.slice(1);
      const plain = [];
      const named = {};
      for (let at = 0; at < args.length; at += 1) {
        const key = /-(?:item|content|file)$/.test(name) && /^-([a-z]+)$/i.exec(args[at])?.[1].toLowerCase();
        if (!key) {
          if (!args[at].startsWith('-')) plain.push(args[at]);
        } else if (!/^(?:force|recurse|nonewline|append|passthru|noclobber)$/.test(key)) {
          named[/path$/.test(key) ? (name.startsWith('copy') || name.startsWith('move') ? 'from' : 'path') : key] = [args[at += 1]];
        }
      }
      written.push(...WRITERS[name](plain, named, args));
    }
    return written.filter(Boolean).map((target) => path.resolve(dir, target));
  });
}

function checkWrite(target, context) {
  if (typeof target !== 'string' || !target) return null;
  const absolute = canonical(path.resolve(context.cwd, target));
  if (BOARD_FILE.test(absolute)) return 'board';
  // Plan mode writes its plan under ~/.claude/plans: the runtime's own working
  // file, not a write the human needs to approve.
  const plans = path.join(os.homedir(), '.claude', 'plans');
  const allows = (roots) => roots.filter(Boolean).map(canonical).some((root) => inside(absolute, root));
  if (allows([context.aepHome, plans, ...knownRoots(context), ...[context.tmp].flat()]) || allows(context.roots)) return null;
  // A folder the project's settings declare under outside: is the project's to write.
  const listed = typeof context.outside === 'function' ? context.outside() : context.outside;
  const declared = [listed ?? []].flat().filter(Boolean).map(canonical);
  return declared.some((root) => inside(absolute, root)) ? null : { kind: 'write', target: path.resolve(context.cwd, target) };
}

// --- what a call will make ------------------------------------------------------

/** True for a program that picks its temporary file's name itself, so nothing could tell later whose the file is. */
function isNameless(words, name, args) {
  if (name === 'new-temporaryfile') return true;
  if (name !== 'mktemp' || args.some((arg) => /\.aep[\\/]scratch|^--(?:help|version)$/.test(arg))) return false;
  return !(programName(words[0]) === 'command' && /^-[vV]$/.test(words[1] ?? ''));
}

/** A command with the names it has for the OS temp folder and the home folder written out as paths. */
function spellOut(text) {
  const slashed = (dir) => dir.replace(/\\/g, '/');
  const tmp = slashed(os.tmpdir());
  const start = '(^|[\\s"\'=>(])';
  let out = text
    .replace(/(?:\$?\()?\[(?:System\.)?IO\.Path\]::GetTempPath\(\)\)?/gi, () => tmp)
    .replace(/\$\{(?:env:)?(?:TEMP|TMP|TMPDIR)\}|\$(?:env:)?(?:TEMP|TMP|TMPDIR)\b|%(?:TEMP|TMP)%/gi, () => tmp)
    .replace(new RegExp(`${start}~(?=[\\\\/])`, 'g'), (_, before) => `${before}${slashed(os.homedir())}`);
  if (process.platform === 'win32') {
    // Git Bash mounts the temp folder at /tmp, and writes C:/ as /c/.
    out = out.replace(new RegExp(`${start}/tmp(?=/)`, 'g'), (_, before) => `${before}${tmp}`)
      .replace(new RegExp(`${start}/([a-z])(?=/)`, 'gi'), (_, before, letter) => `${before}${letter}:`);
  }
  out = out.replace(/\(?\bJoin-Path\s{1,20}(?:-Path\s{1,20})?(["']?)([^\s"'()]+)\1\s{1,20}(?:-ChildPath\s{1,20})?(["']?)([^"'()\n;|]+?)\3(?:\)|(?=\s*(?:$|[;|\n])))/gi, (_, _q, dir, _r, name) => `"${dir.replace(/[\\/]$/, '')}/${name.trim()}"`);
  // A variable the command gives a path, and then uses.
  for (const [, name, value] of [...out.matchAll(/(?:^|[\s;&(])\$?([A-Za-z_]\w*)\s*=\s*("[^"\n]*"|'[^'\n]*'|[^\s;&|"']+)/g)].slice(0, 20)) {
    const said = value.replace(/^["']|["']$/g, '');
    if (/[\\/]/.test(said) && !new RegExp(`\\$\\{?${name}\\b`).test(said)) out = out.replace(new RegExp(`\\$\\{${name}\\}|\\$${name}\\b`, 'g'), () => said);
  }
  return out;
}

/** The AEP project `cwd` is in, from its files alone: `{ main, top }`, its main checkout and this one, or null. */
export function projectOf(cwd) {
  for (let top = path.resolve(cwd); ; top = path.dirname(top)) {
    if (fs.existsSync(path.join(top, '.aep', 'protocol.md'))) {
      try {
        // In a worktree `.git` is a file that names the folder git keeps for it.
        const kept = /^gitdir: (.+)$/m.exec(fs.readFileSync(path.join(top, '.git'), 'utf8'))?.[1].trim();
        const main = kept && /^(.*)[\\/]\.git[\\/]worktrees[\\/][^\\/]+$/.exec(path.resolve(top, kept))?.[1];
        return { main: main || top, top, kept: main ? path.resolve(top, kept) : null };
      } catch {
        return { main: top, top };
      }
    }
    if (path.dirname(top) === top) return null;
  }
}

/** Programs that only look, or take away: a path one names is not one it makes, save where a redirect writes. */
const LOOKS = /^(?:for|case|select|cat|less|more|head|tail|ls|dir|stat|test|\[{1,2}|wc|file|du|find|grep|egrep|rg|findstr|diff|cmp|jq|which|echo|printf|cd|pushd|rm|rmdir|type|gc|gci|sls|test-path|get-content|get-childitem|get-item|select-string|write-output|write-host|set-location|remove-item)$/;

/** More paths than a person's command names, and longer or deeper than one is: past these a word is text, and costs too much to look up. */
const [MOST_PATHS, LONGEST_PATH, DEEPEST_PATH] = [60, 1000, 40];

/**
 * What a call names in the OS temp folder: `missing`, each path not there yet, at
 * its topmost new folder; `begun`, the start of a name that ends in what only the
 * shell knows (`/tmp/x-$$`); and `there`, what exists. It does not judge what the
 * program does: a file that was not there before a command that names it, and
 * is there after, is the command's.
 */
function namedBy(toolName, toolInput, cwd) {
  const out = { missing: [], begun: [], there: [] };
  const temps = [...new Set([os.tmpdir(), process.env.TEMP, process.env.TMP, process.env.TMPDIR, ...(process.platform === 'win32' ? [] : ['/tmp'])].filter(Boolean).map(canonical))];
  const known = new Map();
  const isTemp = (dir) => {
    if (!known.has(dir)) {
      const full = canonical(dir);
      known.set(dir, temps.some((root) => inside(full, root)) ? full : null);
    }
    return known.get(dir);
  };
  let targets = [];
  if (WRITE_TOOLS.has(toolName)) targets = [toolInput.file_path ?? toolInput.notebook_path ?? toolInput.path].filter((target) => typeof target === 'string' && target).map((target) => path.resolve(cwd, target));
  else if (SHELL_TOOLS.has(toolName)) {
    // PowerShell takes `\` between folders on every system, and escapes nothing with it.
    const command = toolName === 'PowerShell' && path.sep === '/' ? String(toolInput.command ?? '').replace(/\\/g, '/') : String(toolInput.command ?? '');
    const lower = spellOut(command).replace(/\\/g, '/').toLowerCase();
    if (!/te?mp/.test(lower) && !temps.some((root) => lower.includes(root.toLowerCase())) && !isTemp(cwd)) return out;
    targets = [command, ...readingsOf(command, toolName)].flatMap((one) => commandsIn(one, cwd)).flatMap(({ dir, words, targets: written, command: run }) => {
      const name = run.length ? programName(run[0]) : '';
      const said = [...written];
      if (!LOOKS.test(name)) {
        // In a folder that is itself in the temp folder any word but the program may be a path.
        const here = isTemp(dir) ? new Set(run.slice(1)) : new Set();
        for (const word of words) {
          if (word.length > LONGEST_PATH || word.includes('\n')) continue;
          const at = /(?:^|[>='"])((?:[A-Za-z]:)?[\\/][^'"<>|]*)$/.exec(word)?.[1] ?? (here.has(word) && !/^[-&]|:\/\//.test(word) ? word : '');
          if (at) said.push(at.replace(/,$/, ''));
        }
        const from = name === 'git' && run.includes('clone') ? run[run.length - 1] : '';
        if (/:\/\/|^[\w.-]+@[\w.-]+:|\.git$/.test(from)) said.push(path.posix.basename(from.replace(/[\\:]/g, '/')).replace(/\.git$/, ''));
      }
      return said.filter((target) => target && !/[*?]/.test(target)).map((target) => path.resolve(dir, target));
    });
  }
  for (const full of [...new Set(targets)].slice(0, MOST_PATHS)) {
    if (full.length > LONGEST_PATH || full.split(path.sep).length > DEEPEST_PATH) continue;
    const unknown = full.search(new RegExp(`[$${UNKNOWN}]`));
    const sure = unknown < 0 ? full : full.slice(0, unknown);
    const target = unknown < 0 || sure.endsWith(path.sep) ? sure.replace(/[\\/]$/, '') : path.dirname(sure);
    const at = isTemp(target);
    if (!at || (temps.includes(at) && unknown < 0)) continue;
    let missing = null;
    for (let part = target; !fs.lstatSync(part, { throwIfNoEntry: false }); part = path.dirname(part)) missing = part;
    if (missing) out.missing.push(missing);
    else if (unknown >= 0) {
      // Fewer letters than three would claim half the folder.
      if (!sure.endsWith(path.sep) && path.basename(sure).length > 2) out.begun.push(sure);
    } else out.there.push(target);
  }
  for (const key of Object.keys(out)) out[key] = [...new Set(out[key])];
  return out;
}

/** What a call is about to make in the OS temp folder, each path at its topmost new folder. */
export function makes(toolName, toolInput = {}, cwd = process.cwd()) {
  return namedBy(toolName, toolInput, cwd).missing;
}

/** Whether a shell call leaves a program running once it returns. */
function leavesRunning(toolName, toolInput, cwd) {
  const command = String(toolInput.command ?? '');
  if (toolInput.run_in_background === true) return true;
  if (!/&|nohup|setsid|start/i.test(command)) return false;
  return [command, ...readingsOf(command, toolName)].flatMap((one) => commandsIn(one, cwd)).some(({ words, apart }) => apart || /^(?:nohup|setsid|start|start-process|start-job|saps)$/.test(programName(words[0] ?? '')));
}

/** The effort whose work a call is: the one whose worktree it runs in or names, else the one its branch names. */
export function effortOf({ main, top, kept }, cwd, command) {
  // A name the shell fills in, as `*-fix` or `$one`, is no effort's.
  const named = /(?<![\w.-])\.aep[\\/]worktrees[\\/]([\w-]+)(?![\w*?$[{-])/.exec(`${path.resolve(cwd)} ${command}`)?.[1];
  if (named || canonical(main) === canonical(top)) return named ?? null;
  // Read from git's own file: this runs before every call, and starting git costs more than the rest of it.
  let head = null;
  try {
    head = kept && fs.readFileSync(path.join(kept, 'HEAD'), 'utf8');
  } catch {
    // Asked of git below.
  }
  const branch = (head ? /^ref: refs\/heads\/(.+)$/m.exec(head)?.[1].trim() : git(top, ['symbolic-ref', '--short', '-q', 'HEAD']))?.split('/').pop();
  return branch && fs.existsSync(path.join(top, '.aep', 'efforts', branch)) ? branch : null;
}

/** A record is good for two hours after it is written, so a path named again is written down again past one. */
const NAMED_AGAIN_MS = 60 * 60 * 1000;

/**
 * Writes down what a call is about to make, and a program it leaves running, in
 * the main checkout's `.aep/scratch/footprint.jsonl`, where `aep footprint`
 * reads it. `by` is the helper that made the call, for whoever decides on the
 * file, and `host` the program the session is, where the runtime says it: what
 * another session starts is under another. Outside an AEP repository it writes nothing, and a record that fails
 * never stops a call.
 */
export function track(toolName, toolInput, { cwd = process.cwd(), by = null, host = null } = {}) {
  try {
    const input = toolInput ?? {};
    const { missing, begun, there } = namedBy(toolName, input, cwd);
    const starts = SHELL_TOOLS.has(toolName) && leavesRunning(toolName, input, cwd);
    if (!missing.length && !begun.length && !there.length && !starts) return;
    const project = projectOf(cwd);
    if (!project) return;
    const own = [project.main, project.top].map(canonical);
    const outside = (target) => !own.some((root) => inside(canonical(target), root));
    const file = path.join(project.main, '.aep', 'scratch', 'footprint.jsonl');
    const now = Date.now();
    const rows = [...missing.filter(outside).map((target) => ({ path: target })), ...begun.filter(outside).map((target) => ({ path: target, begun: true }))];
    if (there.length && fs.existsSync(file)) {
      // One this record holds may be cleared and made anew by the same command.
      const last = new Map();
      for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
        const row = json(line);
        if (row?.path) last.set(canonical(row.path), row.at);
      }
      for (let target of there) {
        for (let at = canonical(target); path.dirname(at) !== at; at = path.dirname(at), target = path.dirname(target)) {
          if (now - (last.get(at) ?? now) > NAMED_AGAIN_MS) rows.push({ path: target, again: true });
        }
      }
    }
    const effort = rows.length || starts ? effortOf(project, cwd, String(input.command ?? '')) : null;
    if (starts && effort) rows.push({ start: String(input.command).slice(0, 2000), ...(host ? { host } : {}) });
    if (!rows.length) return;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.appendFileSync(file, rows.map((row) => `${JSON.stringify({ at: now, effort, by, ...row })}\n`).join(''), 'utf8');
  } catch {
    // The call matters more than its record.
  }
}

// --- the working time -----------------------------------------------------------------

/** The longest pause between two calls that is still work: past it, nobody was at it. As `aep usage` counts. */
const PAUSE_MS = 10 * 60 * 1000;
/** The count is written once a minute at most, so nearly every call only looks at a file's date. */
const COUNT_EVERY_MS = 60 * 1000;

const minutesOf = (span) => Number(/(\d+)h/.exec(span)?.[1] ?? 0) * 60 + Number(/(\d+)m/.exec(span)?.[1] ?? 0);
/**
 * The working time a spec's `time:` stands at, in minutes: the last one in it,
 * or 0. Read as `timesOf` in `contract.mjs` reads it, quotes and comment as in
 * YAML, so a `#` or a number in the reason of an earlier one is no part of it.
 */
function goalOf(text) {
  const said = (/^time:[ \t]*(.*)$/m.exec(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? '')?.[1] ?? '').trim();
  let rest = (/^"([^"]*)"|^'([^']*)'/.exec(said)?.slice(1).find((part) => part !== undefined) ?? said.replace(/\s#.*$/, '')).trim();
  let goal = 0;
  while (rest) {
    const one = /^(\d[\dhm ]*?)(?: \([^()]*\))?(?:, then |$)/.exec(rest);
    if (!one) return 0;
    goal = minutesOf(one[1]);
    rest = rest.slice(one[0].length);
  }
  return goal;
}
const inHours = (minutes) => [minutes >= 60 ? `${Math.floor(minutes / 60)}h` : '', minutes % 60 || minutes < 60 ? `${minutes % 60}m` : ''].filter(Boolean).join(' ');

/**
 * Counts the time an effort is worked on, in the main checkout's
 * `.aep/scratch/<effort>/time.json`: the time between one call and the next,
 * where it is under ten minutes, however many agents make them in its folder.
 * `by` is the helper that made the call, which is told nothing. Returns what to
 * tell its owner, once at three quarters of the spec's `time:` and once past
 * it (the next commit then waits for a new one, `timeDue`), or null. The model times nothing and is asked nothing until then.
 */
export function clock(toolInput, { cwd = process.cwd(), by = null, now = Date.now() } = {}) {
  const project = projectOf(cwd);
  // Work is done in the effort's own folder. A call that only names a file of it, as a vision's look at a spec does, is none.
  const goes = /^\s*(?:cd|pushd|set-location)\s+(?:"([^"]+)"|'([^']+)'|([^\s;&|]+))/i.exec(String(toolInput?.command ?? ''))?.slice(1).find(Boolean);
  const effort = project && effortOf(project, goes ? path.resolve(cwd, goes) : cwd, '');
  if (!effort) return null;
  const spec = [project.top, path.join(project.main, '.aep', 'worktrees', effort)].map((top) => path.join(top, '.aep', 'efforts', effort, 'spec.md')).find((file) => fs.existsSync(file));
  if (!spec) return null;
  const file = path.join(project.main, '.aep', 'scratch', effort, 'time.json');
  const stat = fs.statSync(file, { throwIfNoEntry: false });
  if (stat && now - stat.mtimeMs < COUNT_EVERY_MS && now >= stat.mtimeMs) return null;
  const text = fs.readFileSync(spec, 'utf8');
  if (fieldIn(text, 'status') !== 'accepted') return null;
  const before = (stat && json(fs.readFileSync(file, 'utf8'))) || { ms: 0, at: now };
  const gap = now - before.at;
  const next = { ...before, ms: before.ms + (gap > 0 && gap < PAUSE_MS ? gap : 0), at: now };
  const [goal, worked] = [goalOf(text), Math.round(next.ms / 60000)];
  const mark = !goal || by ? 0 : worked >= goal ? 100 : worked >= goal * 0.75 ? 75 : 0;
  const boxes = mark ? text.match(/^- \[[ x]\](?!\s*human:)/gim) ?? [] : [];
  const open = boxes.filter((box) => !/x/i.test(box)).length;
  const old = before.told?.of === goal ? before.told.at : 0;
  const says = open > 0 && mark > old;
  if (says) next.told = { of: goal, at: mark };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const part = `${file}.${process.pid}`;
  fs.writeFileSync(part, JSON.stringify(next), 'utf8');
  try {
    fs.renameSync(part, file);
  } catch {
    fs.rmSync(part, { force: true });
    return null;
  }
  if (!says) return null;
  const left = `${open} of ${boxes.length} checks ${open === 1 ? 'is' : 'are'} open`;
  const move = `aep time ${effort} <new time> --why "<what took longer>"`;
  return mark === 100
    ? `The ${inHours(goal)} set for ${effort} ${goal === 60 ? 'is' : 'are'} used (${inHours(worked)} worked) and ${left}. Give it a new estimate and what happened, then carry on: ${move}. Your next commit waits for it, and your next report says it passed. No check is dropped, weakened or skipped to fit a time.`
    : `${inHours(worked)} of the ${inHours(goal)} set for ${effort} ${worked === 1 ? 'is' : 'are'} used and ${left}. Aim to finish within it: do next what those checks need, and leave the rest. If you already see it needs longer, say so now: ${move}.`;
}

/** Whether the AEP a repository runs is 5.8.2 or later, which has `aep time` with its why and asks every effort for one. */
const hasTime = (project) => runsAtLeast(project, [5, 8, 2]);

function runsAtLeast(project, wanted) {
  const runs = (frontmatterField(path.join(project.top, '.aep', 'protocol.md'), 'version') ?? '').split('.').map(Number);
  const at = wanted.findIndex((part, index) => runs[index] !== part);
  return at === -1 || runs[at] > wanted[at];
}

/**
 * Why a commit to an open effort waits, or null: its spec has no estimate, or the
 * one it has is used while a check is open. Either way one command settles it, an
 * estimate and why, and the work goes on: a wrong estimate is no fault, but an
 * agent that says what happened knows it, and so does the next one. A commit
 * comes early and often, and nothing is lost while it waits.
 */
export function timeDue(toolName, toolInput, cwd = process.cwd()) {
  // One command that sets the time and then commits has done what is asked.
  if (/\baep(?:\.mjs)?["']?\s+time\s/.test(String(toolInput?.command ?? ''))) return null;
  const { project, effort, spec } = commitTo(toolName, toolInput, cwd) ?? {};
  // A builder's own worktree has the spec as it was when it started: the time is the owner's.
  if (!effort || /\.b\d+$/.test(project.top)) return null;
  // The plugin reaches a repository before its upgrade does, and there the command to run is not yet.
  if (!hasTime(project)) return null;
  const text = fs.readFileSync(spec, 'utf8');
  const set = `node .aep/scripts/aep.mjs time ${effort}`;
  if (!/^time:[ \t]*[^\s#]/m.test(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? '')) {
    return `${effort} has no working time to aim for, so this commit waits for your estimate. ${set} says what finished efforts took here; ${set} <2h> --why "<what it counts on>" sets yours: what the work needs, with nothing added to be safe. Then commit again.`;
  }
  const goal = goalOf(text);
  // One only the human can run takes no time of the agent's.
  const boxes = text.match(/^- \[[ x]\](?!\s*human:)/gim) ?? [];
  const open = boxes.filter((box) => !/x/i.test(box)).length;
  const file = path.join(project.main, '.aep', 'scratch', effort, 'time.json');
  if (!goal || !open || !fs.existsSync(file)) return null;
  const worked = Math.round((json(fs.readFileSync(file, 'utf8'))?.ms ?? 0) / 60000);
  if (worked < goal) return null;
  return `The ${inHours(goal)} set for ${effort} ${goal === 60 ? 'is' : 'are'} used (${inHours(worked)} worked) and ${open} of ${boxes.length} checks ${open === 1 ? 'is' : 'are'} open, so this commit waits for a new estimate and what happened: ${set} <new time> --why "<what took longer>". Then commit again and carry on. The first stays in the spec beside it. No check is dropped, weakened or skipped to fit a time.`;
}

// --- a spec left behind -----------------------------------------------------------

/** What a git command does: its first word that is no global option, nor the value of one. */
function gitAct(words) {
  let at = 1;
  while (words[at]?.startsWith('-')) at += /^(?:-C|-c|--git-dir|--work-tree|--namespace|--exec-path|--super-prefix|--config-env)$/.test(words[at]) ? 2 : 1;
  return words[at];
}

/** The open effort a command commits to, in its own worktree: `{ project, effort, spec }`, or null. An amended commit is none. */
function commitTo(toolName, toolInput, cwd) {
  const command = String(toolInput?.command ?? '');
  if (!SHELL_TOOLS.has(toolName) || !/\bgit\b[\s\S]*\bcommit\b/.test(command)) return null;
  const call = commandsIn(command, cwd).find(({ command: words }) => programName(words[0] ?? '') === 'git' && gitAct(words) === 'commit' && !words.includes('--amend') && !words.includes('--dry-run'));
  if (!call) return null;
  const at = call.command.indexOf('-C');
  const project = projectOf(at > 0 ? path.resolve(call.dir, call.command[at + 1] ?? '') : call.dir);
  if (!project || canonical(project.main) === canonical(project.top)) return null;
  const effort = effortOf(project, project.top, '');
  const spec = effort && path.join(project.top, '.aep', 'efforts', effort, 'spec.md');
  return spec && fs.existsSync(spec) && frontmatterField(spec, 'status') === 'accepted' ? { project, effort, spec } : null;
}

/** Every how many commits that leave the spec alone it is spoken of. */
const COMMITS_BEHIND = 3;

/**
 * What to tell an agent whose commit is the third in a row, or the sixth, to
 * leave its effort's spec as it was, or null. The spec is all the next agent, the
 * vision and the live board know of the work. It rides on a call the agent makes
 * anyway, so it costs one line and no turn.
 */
export function specBehind(toolName, toolInput, cwd = process.cwd()) {
  const { project, effort, spec } = commitTo(toolName, toolInput, cwd) ?? {};
  if (!effort) return null;
  if (git(project.top, ['status', '--porcelain', '--', spec]) !== '') return null;
  const last = git(project.top, ['log', '-1', '--format=%H', '--', spec]);
  const behind = last ? Number(git(project.top, ['rev-list', '--count', '--first-parent', '--no-merges', `${last}..HEAD`])) + 1 : 0;
  if (!behind || behind % COMMITS_BEHIND) return null;
  const boxes = fs.readFileSync(spec, 'utf8').match(/^- \[[ x]\]/gim) ?? [];
  const ticked = boxes.filter((box) => /x/i.test(box)).length;
  return `This is commit ${behind} in a row that leaves the spec of ${effort} as it was, at ${ticked} of ${boxes.length} checks ticked. If the work moved on, bring the spec up to date in your next commit: tick each check you have evidence for, write a choice you made under Decisions, what only the human can settle under Needs you, and stage: where ticks do not show it. The next agent, the vision and the live board read nothing else. If nothing in it changed, carry on.`;
}

/** A shell loop that sleeps and then asks git or the forge again. */
const WATCHES = [/\b(?:while|until|for|do)\b/i, /\b(?:sleep|start-sleep)\b/i, /\bgit\b[^\n;|&]*\b(?:fetch|log|ls-remote|ls-tree|rev-parse|merge-base|cat-file|show|branch)\b|\bgh\s+(?:pr|api|run)\b/i];
/** How long a session's word is remembered as said. */
const TOLD_MS = 7 * 24 * 3600000;

/**
 * What to tell a session, once, that watches git in a loop, or null: such a
 * loop holds its thread awake for hours to learn one fact, and nothing counts
 * it as waiting. The loop runs all the same.
 */
export function watchLoop(toolName, toolInput, { cwd = process.cwd(), session = null, now = Date.now() } = {}) {
  const command = String(toolInput?.command ?? '');
  // What stands in quotes is a message, not a loop, unless a shell is given it to run.
  const bare = /\b(?:bash|sh|zsh|pwsh|powershell)(?:\.exe)?\b[^\n]*\s-\w*c/i.test(command) ? command : command.replace(/"(?:[^"\\]|\\.)*"|'[^']*'/g, (said) => (said[0] === '"' && /\$\(|`/.test(said) ? said : '""'));
  if (!SHELL_TOOLS.has(toolName) || !session || !WATCHES.every((part) => part.test(bare))) return null;
  const project = projectOf(cwd);
  if (!project || !runsAtLeast(project, [5, 9, 0])) return null;
  const file = path.join(project.main, '.aep', 'scratch', 'told.json');
  const told = (fs.existsSync(file) && json(fs.readFileSync(file, 'utf8'))) || {};
  if (told[session]) return null;
  const kept = Object.fromEntries(Object.entries(told).filter(([, at]) => now - at < TOLD_MS));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify({ ...kept, [session]: now })}\n`, 'utf8');
  return 'This loop asks git or the forge again and again. If it waits for another effort to land, stop it and let the thread sleep: node .aep/scripts/aep.mjs wait <effort> --for <the other> --needs "<what it gives>" --then "<what comes next>", then end the turn; the landing wakes it. For a pull request\'s own checks, use the wait your runtime has (skills/effort/runtimes). Sharing files with another effort is no reason to wait: whoever lands second merges.';
}

// --- decision -------------------------------------------------------------------

/**
 * What a runtime's merge tool names. T3 Code's `pull_request_merge` takes
 * `number`, which defaults to the current branch's, `repository`, `stack`,
 * `auto`, `method` and `expectedHeadSha`. The GitHub MCP server's `merge_pull_request` takes `owner`,
 * `repo` and `pullNumber`; the GitLab one's `merge_merge_request`
 * `project_id` and `merge_request_iid`. Any other shape is unclear, and asked.
 */
function mergeToolRequest(toolName, input) {
  const truthy = (value) => value === true || /^true$/i.test(String(value ?? ''));
  if (/(^|_)pull_request_merge$/.test(toolName)) {
    // Another environment's workspace, or a key this reader does not know, is asked.
    const known = new Set(['number', 'repository', 'stack', 'expectedHeadSha', 'method', 'auto']);
    const unclear = Object.keys(input).some((key) => !known.has(key));
    return { target: input.number, repo: input.repository, stack: truthy(input.stack), auto: truthy(input.auto), expectedHead: input.expectedHeadSha, unclear };
  }
  if (/(^|_)merge_merge_request$/.test(toolName)) {
    const target = input.merge_request_iid ?? input.mergeRequestIid;
    const repo = input.project_id ?? input.projectId;
    return { forge: 'glab', target, repo, expectedHead: input.sha, unclear: target === undefined || !repo };
  }
  const target = input.pullNumber ?? input.pull_number;
  const repo = input.owner && input.repo ? `${input.owner}/${input.repo}` : undefined;
  return { forge: 'gh', target, repo, expectedHead: input.sha, unclear: target === undefined || !repo };
}

function reasonFor(found) {
  if (typeof found === 'string') return REASONS[found];
  if (found.kind === 'base') return REASONS.base(found.base);
  if (found.kind === 'write') return REASONS.write(found.target);
  if (found.kind === 'model') return REASONS.model(found);
  return null;
}

/** Claude Code's own helpers that run on a model of their own choosing where the call names none, and the roles their job is, nearest first. */
const PICKS_ITS_OWN = { 'web-fetch': ['lookup', 'scout'], Explore: ['scout'] };

/**
 * A helper about to run on a model the human's roster does not give its job: the
 * model the roster does give it, in the word the call takes, or null where there
 * is no roster, the call names a model, or the job is the small one's there too.
 */
function ownModel(input, context) {
  if (input.model || !Object.hasOwn(PICKS_ITS_OWN, input.subagent_type ?? '')) return null;
  let text;
  try {
    text = fs.readFileSync(path.join(context.aepHome, 'settings.md'), 'utf8');
  } catch {
    return null;
  }
  const block = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? '';
  const roster = block.slice(Math.max(0, block.search(/^models:/m))).split(/^[ \t]*-[ \t]+(?=id:)/m).slice(1)
    .map((entry) => ({ id: /^id:[ \t]*["']?([^\s"'#]+)/.exec(entry)?.[1] ?? '', roles: /^[ \t]*roles:([^\n]*(?:\n[ \t]*- [^\n]*)*)/m.exec(entry)?.[1].replace(/#[^\n]*/g, '').match(/[a-z0-9][a-z0-9-]*/g) ?? null }))
    .map((entry) => ({ ...entry, word: /(?:^|-)(haiku|sonnet|opus|fable)(?:-|$)/.exec(entry.id)?.[1] }))
    .filter((entry) => entry.word);
  if (!roster.length) return null;
  // Who names the job has it; then the small one, where it is kept for no other; then the nearest role; then the first.
  const [first, next] = PICKS_ITS_OWN[input.subagent_type].map((role) => roster.find((entry) => entry.roles?.includes(role)));
  const pick = first ?? roster.find((entry) => entry.word === 'haiku' && !entry.roles) ?? next ?? roster[0];
  return pick.word === 'haiku' ? null : { kind: 'model', helper: input.subagent_type, word: pick.word, id: pick.id };
}

/** The question `aep grants` prints, which only a person answers. */
const GRANTS_QUESTION = /What may (?:every effort of the vision \S+|effort \S+(?: of the vision \S+)?|each new effort in (?:this project|the project .+?))(?: in the project .+?)? do without asking you again\?/;

/** Whether a call answers that question in the human's place: with the answer filled in, through a tool that answers another thread's, or by running the hook that writes it down. */
function answersForThem(toolName, input, cwd) {
  if (toolName === 'AskUserQuestion') return GRANTS_QUESTION.test(Object.keys(input.answers ?? {}).join('\n'));
  if (/(^|_)pending_request$/.test(toolName ?? '')) return input.action === 'respond' && GRANTS_QUESTION.test(JSON.stringify(input.answers ?? {}));
  if (!SHELL_TOOLS.has(toolName) || !/\bgrants\.mjs\b/.test(String(input.command ?? ''))) return false;
  return commandsIn(String(input.command), cwd ?? process.cwd()).some(({ dir, command }) => {
    if (!/^(?:node|bun|deno)$/.test(programName(command[0] ?? '')) || command.some((word) => /^(?:-c|--check|--test)$/.test(word))) return false;
    // Named as the script, or loaded by code given on the line.
    return command.slice(1).some((word) => /[\\/]hooks[\\/]grants\.mjs$/.test(path.resolve(dir, word)) || /\bhooks[\\/]+grants\.mjs\b/.test(word));
  });
}

/**
 * One line at the first call after the runtime's own check refused some, kept by
 * `grants.mjs`: what to do with the step, so that one refusal does not stop the
 * work, or null. It is said once, to the session that met it.
 */
export function afterRefusal(cwd = process.cwd(), session = null) {
  const project = projectOf(cwd);
  const file = project && path.join(project.main, '.aep', 'scratch', 'refused.jsonl');
  if (!file || !fs.existsSync(file)) return null;
  const rows = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map(json).filter(Boolean);
  // Only ever added to: another session may be writing a refusal of its own.
  const last = rows.findLastIndex((row) => row.told && row.session === session);
  const fresh = rows.filter((row, at) => at > last && !row.told && row.session === session);
  if (!fresh.length) return null;
  fs.appendFileSync(file, `${JSON.stringify({ at: Date.now(), session, told: true })}\n`, 'utf8');
  return `The runtime's own check refused ${fresh.length === 1 ? 'a call' : `${fresh.length} calls`} (${[...new Set(fresh.map((row) => row.reason).filter(Boolean))].join(', ') || 'no reason given'}). Do not look for another way to the same act. If it was bundled with harmless steps, run those alone. Put what you still need from the human under # Needs you, and go on with every check that does not wait on it: they answer all of them at once, and node .aep/scripts/aep.mjs grants <effort> has the question where it is a permission.`;
}

/**
 * What the guard says about one tool call. `allow` is a merge whose grant the
 * guard verified; `ask` carries a one-sentence reason for the human; `deny`
 * is that ask in an effort a vision runs unattended, with what to do instead;
 * null means no opinion, and the normal permission flow runs.
 */
export function decide(toolName, toolInput = {}, context = {}) {
  // Every reading of one command asks git the same questions.
  const alone = oneCall;
  if (!alone) answers.clear();
  oneCall = true;
  try {
    let strictest = judge(toolName, toolInput, context);
    if (!SHELL_TOOLS.has(toolName)) return strictest;
    const weight = { deny: 2, ask: 1 };
    for (const command of new Set(readingsOf(String(toolInput?.command ?? ''), toolName))) {
      if (strictest.decision === 'deny') break;
      const one = judge(toolName, { ...toolInput, command }, context);
      if ((weight[one.decision] ?? 0) > (weight[strictest.decision] ?? 0)) strictest = one;
    }
    if (strictest.decision === 'deny') return strictest;
    let due = null;
    try {
      due = timeDue(toolName, toolInput, context.cwd);
    } catch {
      // What cannot be read holds no commit up.
    }
    return due ? { decision: 'deny', reason: due } : strictest;
  } finally {
    oneCall = alone;
  }
}

function judge(toolName, toolInput = {}, context = {}) {
  const input = toolInput ?? {};
  let found = null;
  let ctx = null;
  let dir = null;
  if (MERGE_TOOL.test(toolName ?? '')) {
    ctx = resolveContext(context);
    found = checkMerge(mergeToolRequest(toolName, input), ctx);
  } else if (SHELL_TOOLS.has(toolName)) {
    const command = String(input.command ?? '');
    // A forge CLI pointed elsewhere by its environment merges a pull request
    // the guard cannot see, so a merge in such a command is asked.
    ctx = resolveContext({ ...context, repoOverride: /\b(GH_REPO|GH_HOST|GITLAB_REPO|GITLAB_HOST|GL_HOST|GIT_DIR|GIT_WORK_TREE)\b/i.test(command) });
    found = checkShell(command, ctx);
    if (!refused(found) && writtenBy(command, ctx.cwd).some((target) => BOARD_FILE.test(canonical(target)))) found = 'board';
    if (found && found !== 'allow') dir = commandDir(command, ctx.cwd);
  } else if (WRITE_TOOLS.has(toolName)) {
    ctx = resolveContext(context);
    found = checkWrite(input.file_path ?? input.notebook_path ?? input.path, ctx);
  } else if (toolName === 'EnterWorktree' && !input.path) {
    // A new worktree for this session, outside what aep open and aep builder make.
    ctx = resolveContext(context);
    found = ctx.aepRepo(ctx.cwd) ? 'enter' : null;
  } else if (toolName === 'EnterWorktree') {
    // An effort's own folder, inside the one this session was opened in.
    ctx = resolveContext(context);
    const to = canonical(path.resolve(ctx.cwd, input.path));
    const home = ctx.project ?? process.env.CLAUDE_PROJECT_DIR;
    found = home && /\/\.aep\/worktrees\/[^/]+$/.test(to) && inside(to, canonical(home)) && ctx.aepRepo(ctx.cwd) ? 'move' : null;
  } else if (AGENT_TOOLS.has(toolName) && String(input.isolation ?? '').toLowerCase() === 'worktree') {
    ctx = resolveContext(context);
    found = ctx.aepRepo(ctx.cwd) ? 'isolation' : null;
  }
  if (!found && AGENT_TOOLS.has(toolName)) {
    ctx ??= resolveContext(context);
    found = ownModel(input, ctx);
  }
  if (!found && answersForThem(toolName, input, (ctx ?? context).cwd)) found = 'answer';
  if (!found) return { decision: null, reason: null };
  if (found === 'allow') return { decision: 'allow', reason: REASONS.allow };
  if (refused(found)) return { decision: 'deny', reason: reasonFor(found) };
  const where = dir ?? ctx.cwd;
  // A kind the effort's `allow:` grants goes through, read again with the
  // grants so that every other thing the command does is still asked.
  const kind = grantFor(found);
  const granted = kind && typeof ctx.allowedAt === 'function' ? new Set(ctx.allowedAt(where) ?? []) : null;
  if (granted?.has(kind)) {
    const rest = SHELL_TOOLS.has(toolName) ? checkShell(String(input.command ?? ''), over(ctx, { granted })) : null;
    if (!rest || rest === 'allow') return { decision: 'allow', reason: REASONS.granted };
    found = rest;
  }
  const reason = reasonFor(found);
  // Nobody answers a button in a vision's unattended effort: refuse, and say what to do.
  if (typeof ctx.visionOf === 'function' && ctx.visionOf(where)) return { decision: 'deny', reason: `${REASONS.unattended} ${reason} ${REASONS.later}` };
  return { decision: 'ask', reason };
}

/** The PreToolUse hook output for a decision, or null when there is nothing to say. */
export function hookOutput(result, context = null) {
  if (!result?.decision && !context) return null;
  return {
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      ...(result?.decision ? { permissionDecision: result.decision, permissionDecisionReason: result.reason } : {}),
      ...(context ? { additionalContext: context } : {}),
    },
  };
}

function main() {
  oneCall = true;
  const event = JSON.parse(fs.readFileSync(0, 'utf8') || '{}');
  const cwd = event.cwd || process.cwd();
  const result = decide(event.tool_name, event.tool_input, { cwd });
  if (result.decision !== 'deny') track(event.tool_name, event.tool_input, { cwd, by: event.agent_type ?? null, host: Number(process.env.CLAUDE_PID) || null });
  const said = [];
  for (const advice of result.decision === 'deny' ? [] : [() => afterRefusal(cwd, event.session_id ?? null), () => specBehind(event.tool_name, event.tool_input, cwd), () => clock(event.tool_input, { cwd, by: event.agent_type ?? null }), () => watchLoop(event.tool_name, event.tool_input, { cwd, session: event.session_id ?? null })]) {
    try {
      said.push(advice());
    } catch {
      // A word of advice never stops a call.
    }
  }
  const output = hookOutput(result, said.filter(Boolean).join('\n\n') || null);
  if (output) process.stdout.write(JSON.stringify(output));
}

/** True where this file is the script node was started on, through a symlink or junction too. */
function isMain() {
  if (!process.argv[1]) return false;
  const self = fileURLToPath(import.meta.url);
  try {
    return fs.realpathSync.native(process.argv[1]) === fs.realpathSync.native(self);
  } catch {
    return path.resolve(process.argv[1]) === self;
  }
}

if (isMain()) {
  try {
    main();
  } catch {
    // A guard that fails decides nothing: the normal permission flow runs, and the
    // runtime says the hook failed. Where the hook is set to block on failure, as
    // for a merge, the call stops.
    process.exitCode = 1;
  }
}
