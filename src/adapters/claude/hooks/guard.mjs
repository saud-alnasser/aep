// Asks the human before an outward act the human owns, and before a write
// outside the places AEP writes. It never denies and never allows: it either
// asks, with one plain sentence of reason, or says nothing and lets the normal
// permission flow decide.
//
//   decide(toolName, toolInput, context)  -> { decision: 'ask' | null, reason }
//   node guard.mjs                         PreToolUse hook: reads the event on
//                                          stdin, prints the hook's answer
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

const REASONS = {
  merge: 'This merges a pull request, and merging is the human\'s call unless they granted merge: auto for its effort.',
  bypass: 'This merges past the repository\'s rules, which a merge: auto grant never covers.',
  publish: 'This publishes a package, which cannot be taken back.',
  release: 'This creates a release, which the human owns.',
  force: 'This force-pushes, which can overwrite work on the remote.',
  base: (base) => `This pushes to the base branch (${base}), which the human owns.`,
  tags: 'This pushes tags, which publish versions the human owns.',
  all: 'This pushes every branch or mirrors the repository, base branch included.',
  write: (target) => `This writes outside the project, the AEP home and the temp directory: ${target}.`,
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

function git(cwd, args) {
  return cwd ? run('git', ['-C', cwd, ...args], cwd, 5000) : null;
}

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
  let text = spec.trim().replace(/\.git$/, '').replace(/\/+$/, '');
  let host = '';
  const url = /^[a-z][\w+.-]*:\/\/(?:[^@/]+@)?([^/:]+)(?::\d+)?\/(.+)$/i.exec(text);
  const scp = /^(?:[^@/]+@)?([^/:]+):(?!\/)(.+)$/.exec(text);
  if (url) [host, text] = [url[1], url[2]];
  else if (scp) [host, text] = [scp[1], scp[2]];
  text = text.replace(/\/(-\/)?(pull|pulls|merge_requests)\/\d+.*$/, '');
  const parts = text.split('/').filter(Boolean);
  if (!url && !scp && parts.length > 2) host = parts.shift();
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

function frontmatterField(file, field) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
  return fieldIn(text, field);
}

function fieldIn(text, field) {
  if (!text) return null;
  const block = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!block) return null;
  const line = new RegExp(`^${field}:[ \\t]*["']?([^"'\\s#]+)["']?`, 'm').exec(block[1]);
  return line ? line[1] : null;
}

/**
 * The repository's default branch, found as `aep.mjs` finds the base: the
 * branch `origin/HEAD` names, then `init.defaultBranch`, `main` and `master`,
 * the first that exists. Null outside a repository.
 */
export function defaultBranch(cwd) {
  const originHead = git(cwd, ['rev-parse', '--abbrev-ref', 'origin/HEAD']);
  // Some git versions echo the symref back rather than failing when it is unset.
  if (originHead && originHead !== 'origin/HEAD') return originHead.replace(/^origin\//, '');
  const configured = git(cwd, ['config', 'init.defaultBranch']);
  for (const candidate of [configured, 'main', 'master']) {
    if (candidate && git(cwd, ['rev-parse', '--verify', '--quiet', `${candidate}^{commit}`]) !== null) return candidate;
  }
  return null;
}

/**
 * Fills in what `decide` needs from the session's working directory: the
 * project's roots (the toplevel, the main checkout, every worktree), the base
 * branch (`base:` in rules/version-control, else the default branch), the
 * current branch, and a tag lookup. Anything passed in wins, which
 * is how the suite drives `decide` without a repository.
 */
export function resolveContext(context = {}) {
  const cwd = context.cwd ?? process.cwd();
  const out = { ...context, cwd };
  if (!out.roots) {
    const roots = [];
    const top = git(cwd, ['rev-parse', '--show-toplevel']);
    if (top) roots.push(top);
    const common = git(cwd, ['rev-parse', '--path-format=absolute', '--git-common-dir']);
    if (common && path.basename(common) === '.git') roots.push(path.dirname(common));
    const list = git(cwd, ['worktree', 'list', '--porcelain']);
    for (const line of (list ?? '').split(/\r?\n/)) if (line.startsWith('worktree ')) roots.push(line.slice(9));
    if (process.env.CLAUDE_PROJECT_DIR) roots.push(process.env.CLAUDE_PROJECT_DIR);
    if (!roots.length) roots.push(cwd);
    out.roots = roots;
  }
  if (!out.mainRoot) out.mainRoot = out.roots[1] ?? out.roots[0];
  if (out.base === undefined) {
    out.base = frontmatterField(path.join(out.mainRoot, '.aep', 'rules', 'version-control.md'), 'base')
      ?? frontmatterField(path.join(out.roots[0], '.aep', 'rules', 'version-control.md'), 'base')
      ?? defaultBranch(cwd);
  }
  if (out.aepHome === undefined) out.aepHome = process.env.AEP_HOME || path.join(os.homedir(), '.aep');
  if (out.tmp === undefined) out.tmp = [os.tmpdir(), process.env.TEMP, process.env.TMP, process.env.TMPDIR].filter(Boolean);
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
  if (out.prBranch === undefined) {
    // The head branch of a pull request named by number or URL, asked of the
    // forge's own CLI. Null where it cannot say, or where the pull request comes
    // from a fork or another repository: then no grant here can cover it.
    out.prBranch = ({ forge, target, dir }) => {
      const where = dir ?? cwd;
      const urls = remotes(where).map((name) => git(where, ['remote', 'get-url', name])).join(' ');
      if (forge === 'glab' || (!forge && /gitlab/i.test(urls))) {
        const mr = json(run('glab', ['mr', 'view', String(target), '-F', 'json'], where, 8000));
        if (!mr?.source_branch || mr.source_project_id !== mr.target_project_id || !out.ownRepo(mr.web_url, where)) return null;
        return mr.source_branch;
      }
      const pr = json(run('gh', ['pr', 'view', String(target), '--json', 'headRefName,isCrossRepository,url'], where, 8000));
      if (!pr?.headRefName || pr.isCrossRepository || !out.ownRepo(pr.url, where)) return null;
      return pr.headRefName;
    };
  }
  if (out.mergeGranted === undefined) {
    // Whether the human let this branch's effort merge itself: every effort
    // spec the branch adds or changes says `merge: auto`. Read from the branch,
    // so a grant is what was committed, never what a session claims. The branch
    // is read as pushed where a remote holds it, else locally; the base as any
    // copy of it, so a stale local base cannot hide the grant.
    out.mergeGranted = (branch, dir) => {
      const where = dir ?? cwd;
      if (!branch || !/^\w[\w./-]*$/.test(branch) || !out.base) return false;
      const exists = (ref) => git(where, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]) !== null;
      const names = remotes(where);
      const head = [...names.map((name) => `refs/remotes/${name}/${branch}`), `refs/heads/${branch}`].find(exists);
      if (!head) return false;
      const bases = [...names.map((name) => `refs/remotes/${name}/${out.base}`), `refs/heads/${out.base}`].filter(exists);
      return bases.some((base) => {
        const changed = git(where, ['diff', '--name-only', `${base}...${head}`]);
        const specs = (changed ?? '').split(/\r?\n/).filter((file) => /(^|\/)\.aep\/efforts\/[^/]+\/spec\.md$/.test(file));
        return specs.length > 0 && specs.every((file) => fieldIn(git(where, ['show', `${head}:${file}`]), 'merge') === 'auto');
      });
    };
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
export function splitCommands(text) {
  return splitPlain(stripData(String(text ?? '')));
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

function splitPlain(src) {
  const commands = [];
  let words = [];
  let word = '';
  let inWord = false;
  const endWord = () => {
    if (inWord) words.push(word);
    word = '';
    inWord = false;
  };
  const endCommand = () => {
    endWord();
    if (words.length) commands.push(words);
    words = [];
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
          commands.push(...splitPlain(inner.body));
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
      commands.push(...splitPlain(inner.body));
      inWord = true;
      i = inner.end;
      continue;
    }
    if (ch === '#' && !inWord) {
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
      commands.push(...splitPlain(src.slice(i + 1, close)));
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
      // `2>&1` and `&>` are redirections, not the background operator.
      if (sep === '&' && (src[i - 1] === '>' || src[i + 1] === '>')) {
        word += ch;
        inWord = true;
        continue;
      }
      endCommand();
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

const WRAPPERS = new Set(['sudo', 'env', 'command', 'exec', 'time', 'nohup', 'nice', 'xargs', 'call']);
const RUNNERS = new Set(['npx', 'bunx', 'pnpx']);

/** Drops what precedes the real program: assignments, `sudo`, `&`, `npx` and kin. */
function unwrap(words) {
  let rest = [...words];
  for (;;) {
    if (!rest.length) return rest;
    const first = rest[0];
    if (first === '&' || first === '.' || /^[A-Za-z_][A-Za-z0-9_]*=/.test(first) || /^\$env:/i.test(first)) {
      rest = rest.slice(1);
      continue;
    }
    const name = programName(first);
    if (WRAPPERS.has(name)) {
      rest = rest.slice(1);
      while (rest.length && rest[0].startsWith('-')) rest = rest.slice(1);
      continue;
    }
    if (RUNNERS.has(name) || ((name === 'pnpm' || name === 'yarn') && rest[1] === 'dlx')) {
      rest = rest.slice(name === 'pnpm' || name === 'yarn' ? 2 : 1);
      while (rest.length && rest[0].startsWith('-')) rest = rest.slice(1);
      continue;
    }
    return rest;
  }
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
 * A merge the human already granted is theirs, so it is not asked: the pull
 * request's head branch is found (named, the current branch, or asked of the
 * forge for a number or URL) and its effort specs say `merge: auto`. A merge
 * past the repository's rules, of a whole stack, into another repository, or
 * of a branch nobody can name is always asked.
 */
function checkMerge({ forge = null, target, repo, admin = false, stack = false, dir }, context) {
  if (admin) return 'bypass';
  if (stack) return 'merge';
  if (typeof context?.mergeGranted !== 'function') return 'merge';
  const where = dir ?? context.cwd;
  if (repo !== undefined && repo !== null && repo !== '' && !context.ownRepo?.(repo, where)) return 'merge';
  const named = target === undefined || target === null || target === '' ? null : String(target);
  let branch = null;
  if (named === null) branch = typeof context.branch === 'function' ? context.branch(where) : context.branch;
  else if (!/^#?\d+$/.test(named) && !/^https?:\/\//i.test(named)) branch = named;
  else branch = context.prBranch?.({ forge, target: named.replace(/^#/, ''), dir: where }) ?? null;
  return branch && context.mergeGranted(branch, where) ? null : 'merge';
}

/** Options of `gh pr merge` and `glab mr merge` that take a value. */
const MERGE_VALUE_OPTIONS = new Set(['-R', '--repo', '-t', '--subject', '-b', '--body', '-F', '--body-file', '--match-head-commit', '-A', '--author-email', '-m', '--message', '--squash-message', '--sha']);

function mergeArgs(args) {
  const words = [];
  let repo;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    const glued = /^(--repo|--subject|--body|--body-file|--match-head-commit|--author-email|--message|--squash-message|--sha)=(.*)$/s.exec(arg);
    if (glued) {
      if (glued[1] === '--repo') repo = glued[2];
    } else if (MERGE_VALUE_OPTIONS.has(arg)) {
      if (arg === '-R' || arg === '--repo') repo = args[i + 1];
      i++;
    } else if (!arg.startsWith('-')) words.push(arg);
  }
  return { words, repo, admin: args.includes('--admin') };
}

function checkForge(name, args, context) {
  const words = positionals(args);
  if (name === 'gh') {
    if (words[0] === 'pr' && words[1] === 'merge') {
      const merge = mergeArgs(args.slice(args.indexOf('merge') + 1));
      return checkMerge({ forge: 'gh', target: merge.words[0], repo: merge.repo, admin: merge.admin }, context);
    }
    if (words[0] === 'release' && words[1] === 'create') return 'release';
    if (words[0] === 'api') return checkApi(args);
  }
  if (name === 'glab') {
    if (words[0] === 'mr' && words[1] === 'merge') {
      const merge = mergeArgs(args.slice(args.indexOf('merge') + 1));
      return checkMerge({ forge: 'glab', target: merge.words[0], repo: merge.repo }, context);
    }
    if (words[0] === 'release' && words[1] === 'create') return 'release';
    if (words[0] === 'api') return checkApi(args);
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

/** Reads `git <global options> push …` and returns the reason to ask, if any. */
function checkGit(args, context) {
  let dir = context.cwd;
  let i = 0;
  while (i < args.length && args[i].startsWith('-')) {
    if (args[i] === '-C') {
      dir = path.resolve(context.cwd, args[i + 1] ?? '.');
      i += 2;
    } else if (args[i] === '-c' || args[i] === '--git-dir' || args[i] === '--work-tree' || args[i] === '--namespace') {
      i += 2;
    } else i += 1;
  }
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
  if (force) return 'force';
  if (all) return 'all';
  if (tags) return 'tags';
  const bases = new Set(['main', 'master', ...(context.base ? [context.base] : [])]);
  const refspecs = positional.slice(1);
  const current = () => (typeof context.branch === 'function' ? context.branch(dir) : context.branch) ?? null;
  if (!refspecs.length) {
    const branch = current();
    return branch && bases.has(branch) ? { kind: 'base', base: branch } : null;
  }
  for (const spec of refspecs) {
    if (spec.startsWith('+')) return 'force';
    const [src, dst] = spec.includes(':') ? spec.split(/:(.*)/s) : [spec, undefined];
    const target = dst === undefined ? src : dst || src;
    if (/^refs\/tags\//.test(target) || /^refs\/tags\//.test(src)) return 'tags';
    let name = target.replace(/^refs\/heads\//, '');
    if (name === 'HEAD' || name === '@') name = current() ?? name;
    if (bases.has(name)) return { kind: 'base', base: name };
    if (deleting) continue;
    if (dst === undefined && !src.startsWith('refs/') && typeof context.isTag === 'function' && context.isTag(src, dir)) return 'tags';
    if (dst === undefined && Array.isArray(context.tags) && context.tags.includes(src)) return 'tags';
  }
  return null;
}

function checkWords(words, context, depth) {
  const command = unwrap(words);
  if (!command.length) return null;
  const name = programName(command[0]);
  const args = command.slice(1);
  if (depth < 3) {
    const script = nestedScript(name, args);
    if (script) {
      const found = checkShell(script, context, depth + 1);
      if (found) return found;
    }
  }
  if (name === 'git') return checkGit(args, context);
  return checkForge(name, args, context) ?? checkPublish(name, args);
}

function checkShell(text, context, depth = 0) {
  for (const words of splitCommands(text)) {
    const found = checkWords(words, context, depth);
    if (found) return found;
  }
  return null;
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

function checkWrite(target, context) {
  if (typeof target !== 'string' || !target) return null;
  const absolute = canonical(path.resolve(context.cwd, target));
  // Plan mode writes its plan under ~/.claude/plans: the runtime's own working
  // file, not a write the human needs to approve.
  const plans = path.join(os.homedir(), '.claude', 'plans');
  const allowed = [...context.roots, context.aepHome, plans, ...[context.tmp].flat()].filter(Boolean).map(canonical);
  return allowed.some((root) => inside(absolute, root)) ? null : { kind: 'write', target: path.resolve(context.cwd, target) };
}

// --- decision -------------------------------------------------------------------

/**
 * What a runtime's merge tool names: T3 Code's `pull_request_merge` (`number`,
 * defaulting to the current branch's, `repository`, `stack`), the GitHub MCP
 * server's `merge_pull_request` (`owner`, `repo`, `pullNumber`), and the GitLab
 * one's `merge_merge_request` (`project_id`, `merge_request_iid`).
 */
function mergeToolRequest(toolName, input) {
  const target = input.number ?? input.pullNumber ?? input.pull_number ?? input.merge_request_iid ?? input.iid;
  const repo = input.repository
    ?? (input.owner && input.repo ? `${input.owner}/${input.repo}` : input.repo)
    ?? input.project_id ?? input.projectId;
  return {
    forge: /merge_merge_request$/.test(toolName) ? 'glab' : null,
    target,
    repo,
    stack: input.stack === true,
  };
}

function reasonFor(found) {
  if (typeof found === 'string') return REASONS[found];
  if (found.kind === 'base') return REASONS.base(found.base);
  if (found.kind === 'write') return REASONS.write(found.target);
  return null;
}

/**
 * What the guard says about one tool call. `ask` carries a one-sentence reason
 * for the human; null means no opinion, and the normal permission flow runs.
 * The guard never denies and never allows.
 */
export function decide(toolName, toolInput = {}, context = {}) {
  const input = toolInput ?? {};
  let found = null;
  if (MERGE_TOOL.test(toolName ?? '')) found = checkMerge(mergeToolRequest(toolName, input), resolveContext(context));
  else if (SHELL_TOOLS.has(toolName)) {
    const ctx = resolveContext(context);
    found = checkShell(input.command ?? '', ctx);
  } else if (WRITE_TOOLS.has(toolName)) {
    const ctx = resolveContext(context);
    found = checkWrite(input.file_path ?? input.notebook_path ?? input.path, ctx);
  }
  return found ? { decision: 'ask', reason: reasonFor(found) } : { decision: null, reason: null };
}

/** The PreToolUse hook output for a decision, or null when there is nothing to say. */
export function hookOutput(result) {
  if (!result?.decision) return null;
  return {
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: result.decision,
      permissionDecisionReason: result.reason,
    },
  };
}

function main() {
  let event = {};
  try {
    event = JSON.parse(fs.readFileSync(0, 'utf8') || '{}');
  } catch {
    return;
  }
  const result = decide(event.tool_name, event.tool_input, { cwd: event.cwd || process.cwd() });
  const output = hookOutput(result);
  if (output) process.stdout.write(JSON.stringify(output));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  try {
    main();
  } catch {
    // A guard that fails says nothing; the normal permission flow still runs.
  }
}
