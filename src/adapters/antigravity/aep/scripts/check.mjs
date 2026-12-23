#!/usr/bin/env node
// Checks an AEP tree: the contract (validate.mjs), what keeps the agent-facing
// text cheap and calm to load, and whether each reference still matches the
// tool version the repository declares.
//
//   node .aep/scripts/check.mjs [--root <tree>] [--json]
//
// `--root` takes an installed `.aep/` or the distribution's `src/`, which share
// a layout. Exit 1 on a failure; warnings never fail.
//
// Reads files, and runs git for one thing: the fingerprint of the files the
// drive page covers, to tell whether they changed since it was verified. No
// network.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { PAGES, SETTINGS_FILE, effortCap, isLocalFile, isMain, isRepositoryNote, modelRoster, rosterLimits, parseFold, projectAgents, outsideCode, outsideFences, readArtifact, resolveAepRoot, toPosix, topLevel, walk } from './contract.mjs';
import { validateTree } from './validate.mjs';

/**
 * Word budgets, by the kind of file. A word is a token holding a letter or a
 * digit, counted in the body, so frontmatter is free.
 *
 * The bootstrap loads every session and a skill every time it runs, so these
 * are the protocol's running cost; a page or an agent loads only when it
 * applies, and is held tighter so it stays one thing.
 */
export const BUDGETS = {
  protocol: 1000,
  skill: 900,
  page: 700,
  agent: 700,
};

/** The directories whose text an agent follows. Seeds and efforts are the repository's. */
const AGENT_FACING = ['skills', 'agents', 'templates'];

/**
 * Emphatic absolutes. A current model over-applies a shouted rule, and a
 * posture of "you do not decide" is the one AEP 5 replaces, so shipped text
 * states rules plainly with a reason instead. Read outside fences and inline
 * code, where text is shown rather than said: `> [!WARNING]` is Markdown.
 */
export const EMPHATIC = [
  { name: 'all-caps absolute', pattern: /\b(?:MUST|NEVER|CRITICAL|IMPORTANT)\b/ },
  { name: '"you do not decide"', pattern: /\byou do not decide\b/i },
];

/**
 * Wording that sends a write somewhere other than the project. Home paths are
 * not matched: the user-scope home, `~/.aep/`, is inside the write zone, and
 * the skills name runtime files under the home that an agent reads.
 */
export const OUTSIDE_WRITES = [
  { name: 'outside the repository', pattern: /\boutside the (?:repository|repo)\b/i },
  { name: 'drive path', pattern: /(?:^|[\s`'"(])[A-Za-z]:[\\/]/ },
  { name: '/tmp path', pattern: /(?:^|[\s`'"(])\/tmp\b/ },
];

export function countWords(text) {
  return text.split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
}

/**
 * Every agent-facing Markdown file AEP ships in the tree, as tree-relative
 * POSIX paths. A note the repository wrote beside a skill is the repository's
 * own text, so AEP's budgets and wording scans do not judge it.
 */
export function agentFacing(root) {
  const files = [];
  if (fs.existsSync(path.join(root, 'protocol.md'))) files.push('protocol.md');
  for (const dir of AGENT_FACING) {
    const full = path.join(root, dir);
    if (!fs.existsSync(full)) continue;
    for (const file of walk(full)) {
      const rel = toPosix(root, file);
      if (rel.endsWith('.md') && !isRepositoryNote(rel)) files.push(rel);
    }
  }
  return files.sort();
}

/** The budget a file is held to, or null where none applies. */
export function budgetOf(rel) {
  if (rel === 'protocol.md') return { kind: 'protocol', limit: BUDGETS.protocol };
  const parts = rel.split('/');
  if (parts[0] === 'skills') return parts.length === 2 ? { kind: 'skill', limit: BUDGETS.skill } : { kind: 'page', limit: BUDGETS.page };
  if (parts[0] === 'agents') return { kind: 'agent', limit: BUDGETS.agent };
  return null;
}

export function checkBudgets(root) {
  const files = [];
  for (const rel of agentFacing(root)) {
    const budget = budgetOf(rel);
    if (!budget) continue;
    const words = countWords(readArtifact(path.join(root, ...rel.split('/'))).body);
    files.push({ file: rel, kind: budget.kind, words, limit: budget.limit, over: words > budget.limit });
  }
  return { files, over: files.filter((entry) => entry.over) };
}

/**
 * Lines of agent-facing text matching any of `rules`, outside fences, and with
 * `code: false` outside inline code spans too.
 */
function scan(root, rules, { code = true } = {}) {
  const hits = [];
  for (const rel of agentFacing(root)) {
    const text = outsideFences(fs.readFileSync(path.join(root, ...rel.split('/')), 'utf8'));
    text.split(/\r?\n/).forEach((content, index) => {
      const said = code ? content : outsideCode(content);
      for (const { name, pattern } of rules) if (pattern.test(said)) hits.push({ file: rel, line: content.trim().slice(0, 80), wording: name, at: index + 1 });
    });
  }
  return hits;
}

export function checkEmphatic(root) {
  return scan(root, EMPHATIC, { code: false });
}

export function checkOutsideWrites(root) {
  return scan(root, OUTSIDE_WRITES);
}

/**
 * The pages allowed to name one runtime's tools. Every other skill, agent,
 * template and the protocol says what to do in words any runtime can follow,
 * so AEP runs the same under any provider or app; a runtime's tools, and what
 * to do where one is missing, live here.
 */
export const RUNTIME_PAGES = ['skills/effort/runtimes.md', 'skills/effort/in-a-project.md', 'skills/vision/t3code.md', 'skills/vision/claude-code.md', 'skills/vision/claude-projects.md', 'skills/catchup/timers.md', 'templates/launch.template.md', 'templates/project.template.md'];

/** Tool names only one runtime has: its MCP tools, its harness's own, and their raw prefix. */
export const RUNTIME_TOOLS = /\b(?:html_render|html_preview|publish_files|list_artifacts|t3_[a-z_]+|delegate_task|orchestrator_capabilities|schedule_task|(?:list|delete)_scheduled_tasks?|watch_pull_request|link_pull_requests?|link_issue|send_to_user|request_secret|ScheduleWakeup|CronCreate|run_in_background|mcp__[\w-]+|Agent tool|modelSelection|model_reasoning_effort|CLAUDE_CODE_EFFORT_LEVEL|CLAUDE_CODE_RETRY_WATCHDOG|autoContinueAtUsageLimit)\b|(?<![\w./:-])\/(?:loop|effort|model)\b(?![\w/.-])|\b(?:claude|codex)(?: -p)? (?:--effort|--model|-c|-m)\b/;

/** Lines outside the runtime pages that name a runtime-only tool, fences and code spans included. */
export function checkRuntimeNeutral(root) {
  const hits = [];
  for (const rel of agentFacing(root)) {
    if (RUNTIME_PAGES.includes(rel)) continue;
    fs.readFileSync(path.join(root, ...rel.split('/')), 'utf8').split(/\r?\n/).forEach((content, index) => {
      const match = RUNTIME_TOOLS.exec(content);
      if (match) hits.push({ file: rel, at: index + 1, tool: match[0], line: content.trim().slice(0, 80) });
    });
  }
  return hits;
}

/**
 * Where a shared file names a model from this person's roster. The
 * repository speaks in roles, tiers and levels so that each person's roster
 * maps them to their own models; a model's id in a vision, spec, rule, context
 * or the product page pins everyone to one person's choice. Read from the
 * local roster, so a machine without one finds nothing.
 */
export function checkModelNames(root, { home } = {}) {
  const ids = modelRoster(home ? { home } : {}).entries.map((entry) => entry.id).filter((id) => id.length >= 4);
  if (!ids.length) return [];
  const escaped = ids.map((id) => id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = new RegExp(`(?<![\\w.-])(?:${escaped.join('|')})(?![\\w-])`, 'i');
  const hits = [];
  const shared = ['visions', 'efforts', 'rules', 'contexts'];
  const files = [...shared.flatMap((dir) => (fs.existsSync(path.join(root, dir)) ? walk(path.join(root, dir)) : [])), path.join(root, 'product.md'), path.join(root, SETTINGS_FILE)]
    .filter((file) => file.endsWith('.md') && !isLocalFile(file) && fs.existsSync(file));
  for (const file of files) {
    fs.readFileSync(file, 'utf8').split(/\r?\n/).forEach((line, index) => {
      const match = pattern.exec(line);
      if (match) hits.push(`${toPosix(root, file)}:${index + 1}: names the model ${match[0]} from your roster; shared files speak in roles, tiers and levels, which each person's roster maps to their own models`);
    });
  }
  return hits;
}

/**
 * What is wrong with this person's roster, read from their own settings: an
 * entry with no provider, a tier that is not one, a floor not in it, and
 * whatever in it holds its own models back. A warning,
 * never a failure: the roster is the person's, not the repository's.
 */
export function checkRoster({ home } = {}) {
  const where = home ? { home } : {};
  const roster = modelRoster(where);
  return [...roster.problems, ...rosterLimits(roster, effortCap(where))];
}

// --- reference drift -------------------------------------------------------------

/** `major.minor` of the first version number in a string, or null. */
export function majorMinor(value) {
  const match = /(\d+)(?:\.(\d+))?/.exec(String(value ?? ''));
  if (!match) return null;
  return match[2] === undefined ? match[1] : `${match[1]}.${match[2]}`;
}

function readText(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
}

/** The lines of one `[table]` of a TOML file, as text. Enough for the shapes manifests use. */
function tomlTable(text, name) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((entry) => entry.trim() === `[${name}]`);
  if (start === -1) return '';
  const end = lines.findIndex((entry, index) => index > start && /^\s*\[/.test(entry));
  return lines.slice(start + 1, end === -1 ? undefined : end).join('\n');
}

function tomlDependency(table, tool) {
  const escaped = tool.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const line = new RegExp(`^\\s*["']?${escaped}["']?\\s*=\\s*(.+)$`, 'mi').exec(table);
  if (!line) return null;
  const inline = /version\s*=\s*["']([^"']+)["']/.exec(line[1]);
  return inline ? inline[1] : /["']([^"']+)["']/.exec(line[1])?.[1] ?? null;
}

/**
 * The version of `tool` the repository at `repo` declares, and where, or null.
 * Lockfiles first, since they name what is installed; then manifests, whose
 * ranges give at least the major and minor the repository asked for.
 */
export function declaredVersion(repo, tool) {
  const lock = readText(path.join(repo, 'package-lock.json'));
  if (lock) {
    try {
      const version = JSON.parse(lock).packages?.[`node_modules/${tool}`]?.version;
      if (version) return { version, where: 'package-lock.json' };
    } catch {
      // A lockfile that is not JSON says nothing.
    }
  }
  const pkgText = readText(path.join(repo, 'package.json'));
  if (pkgText) {
    try {
      const pkg = JSON.parse(pkgText);
      for (const field of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
        if (pkg[field]?.[tool]) return { version: pkg[field][tool], where: `package.json ${field}` };
      }
      const manager = /^([^@]+)@(.+)$/.exec(pkg.packageManager ?? '');
      if (manager && manager[1] === tool) return { version: manager[2], where: 'package.json packageManager' };
      if (tool === 'node' && pkg.engines?.node) return { version: pkg.engines.node, where: 'package.json engines' };
    } catch {
      // As above.
    }
  }
  if (tool === 'node') {
    for (const name of ['.nvmrc', '.node-version']) {
      const text = readText(path.join(repo, name));
      if (text && majorMinor(text)) return { version: text.trim(), where: name };
    }
  }
  const cargoLock = readText(path.join(repo, 'Cargo.lock'));
  if (cargoLock) {
    const escaped = tool.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = new RegExp(`\\[\\[package\\]\\]\\s*\\r?\\nname\\s*=\\s*"${escaped}"\\s*\\r?\\nversion\\s*=\\s*"([^"]+)"`).exec(cargoLock);
    if (match) return { version: match[1], where: 'Cargo.lock' };
  }
  const cargo = readText(path.join(repo, 'Cargo.toml'));
  if (cargo) {
    for (const table of ['dependencies', 'dev-dependencies', 'build-dependencies', 'workspace.dependencies']) {
      const version = tomlDependency(tomlTable(cargo, table), tool);
      if (version) return { version, where: `Cargo.toml ${table}` };
    }
  }
  const pyproject = readText(path.join(repo, 'pyproject.toml'));
  if (pyproject) {
    const escaped = tool.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const listed = new RegExp(`["']${escaped}\\s*(?:\\[[^\\]]*\\])?\\s*([<>=~!^][^"';]*)`, 'i').exec(pyproject);
    if (listed && majorMinor(listed[1])) return { version: listed[1].trim(), where: 'pyproject.toml' };
    for (const table of ['tool.poetry.dependencies', 'tool.poetry.group.dev.dependencies']) {
      const version = tomlDependency(tomlTable(pyproject, table), tool);
      if (version) return { version, where: `pyproject.toml ${table}` };
    }
  }
  const gomod = readText(path.join(repo, 'go.mod'));
  if (gomod) {
    if (tool === 'go') {
      const directive = /^go\s+(\S+)/m.exec(gomod);
      if (directive) return { version: directive[1], where: 'go.mod' };
    }
    for (const match of gomod.matchAll(/^\s*(?:require\s+)?(\S+)\s+v(\d[^\s]*)/gm)) {
      if (match[1] === tool || match[1].split('/').at(-1) === tool) return { version: match[2], where: 'go.mod' };
    }
  }
  return null;
}

/**
 * References whose pinned `version:` differs, at major.minor, from what the
 * repository declares. A reference for a tool the repository declares nowhere
 * (a CLI, a service) is not compared.
 */
export function checkReferences(root) {
  const dir = path.join(root, 'references');
  const repo = path.dirname(root);
  const drift = [];
  for (const file of topLevel(dir)) {
    const { fields } = readArtifact(file);
    if (!fields.version) continue;
    const tool = String(fields.tool ?? path.basename(file, '.md'));
    const declared = declaredVersion(repo, tool);
    if (!declared) continue;
    const pinned = majorMinor(fields.version);
    const actual = majorMinor(declared.version);
    if (!pinned || !actual) continue;
    // A pin of a major alone compares at the major.
    const comparable = pinned.includes('.') ? actual : actual.split('.')[0];
    if (pinned !== comparable) {
      drift.push({ file: toPosix(root, file), tool, pinned: String(fields.version), declared: declared.version, where: declared.where });
    }
  }
  return drift;
}

// --- drive letters ------------------------------------------------------------------

/**
 * Ways to map a drive letter: the commands that map one, or prose that puts
 * `subst` beside a drive letter. `subst` named alone (history, listing the
 * letters) is not one.
 */
const DRIVE_MAPPING = /\bsubst(\.exe)?\s+[A-Za-z]:\s+(?!\/D\b)\S|\bsubst\b[^\n]{0,40}\b(drive|letter)|\bsubst\b[^\n]{0,40}\b[A-Za-z]:(?![\\/\w])|\b[A-Za-z]:(?![\\/\w])[^\n]{0,40}\bsubst\b|\b(drive|letter)s?\b[^\n]{0,40}\bsubst\b|\bNew-PSDrive\b[^\n]*-Pe|\bDefineDosDevice\w*\s*\(|\bnet\s+use\s+([A-Za-z]:|\*)\s|\bDOS\s+Devices\b/i;

/** Wording that says not to map one, or to remove one. */
const DRIVE_REFUSAL = /\b(never|not|no|don't|refuse[sd]?|instead|remove[sd]?|removing|release[sd]?|unmap(s|ped)?|forbid(s|den)?|without)\b|\/D\b/i;

/** Folders whose text is history or a run's own, not guidance an agent follows. */
const DRIVE_SKIP = new Set(['efforts', 'scratch', 'worktrees']);

/**
 * Paragraphs, in any Markdown file of the tree outside efforts, scratch and
 * worktrees, that tell an agent to map a drive letter: they mention a way to
 * map one and nothing in them says not to, or to remove it. A fenced block is
 * a paragraph of its own, so a command shown in a fence is an instruction.
 *
 * A mapped letter outlives its worktree and shows in Explorer as another copy
 * of the drive; Windows long paths are the fix for a path too long.
 */
export function checkDriveLetters(root) {
  const hits = [];
  const visit = (dir) => {
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!(dir === root && DRIVE_SKIP.has(entry.name)) && !entry.name.startsWith('.')) visit(full);
      } else if (entry.name.endsWith('.md') && entry.name !== 'friction.md' && !isLocalFile(entry.name)) {
        // The friction log records what went wrong; it tells nobody to do it.
        // A person's own file is never the repository's defect.
        const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
        let start = 0;
        let fenced = false;
        const flush = (end) => {
          // A heading names a topic; the text under it is what instructs.
          const text = lines.slice(start, end).map((line) => (fenced || !/^\s*#/.test(line) ? line : '')).join('\n');
          if (DRIVE_MAPPING.test(text) && !DRIVE_REFUSAL.test(text)) {
            const at = start + Math.max(0, lines.slice(start, end).findIndex((line) => DRIVE_MAPPING.test(line)));
            hits.push({ file: toPosix(root, full), at: at + 1, line: lines[at].trim().slice(0, 80) });
          }
        };
        lines.forEach((line, index) => {
          const fence = /^\s*(```|~~~)/.test(line);
          if (fence && !fenced) {
            flush(index);
            start = index;
            fenced = true;
          } else if (fence && fenced) {
            flush(index + 1);
            start = index + 1;
            fenced = false;
          } else if (!fenced && line.trim() === '') {
            flush(index);
            start = index + 1;
          }
        });
        flush(lines.length);
      }
    }
  };
  visit(root);
  return hits;
}

// --- the drive page ------------------------------------------------------------------

/** The page that tells agents how to drive the real app: a note beside the effort skill. */
export const DRIVE_PAGE = 'skills/effort/drive.md';

/** The globs a drive page's `paths:` names, as written, without a leading `./`. */
export function drivePaths(fields) {
  return [].concat(fields?.paths ?? []).map((entry) => String(entry).trim().replace(/^\.\//, '')).filter(Boolean);
}

/**
 * The git command whose output a fingerprint is taken over, run at the
 * repository root. The drive page itself is left out, so setting its
 * `verified:` never changes what it fingerprints.
 */
export function fingerprintCommand(paths, page = null) {
  return ['-c', 'core.quotePath=true', 'ls-files', '-s', '--', ...paths.map((glob) => `:(glob)${glob}`), ...(page ? [`:(exclude,literal)${page}`] : [])];
}

/**
 * The fingerprint of the files a drive page covers: the first 12 hex
 * characters of sha256 over `git ls-files -s` for its paths, line endings as
 * LF. That output is each file's mode, blob and path, so it changes when a
 * covered file does and survives a squash merge, which keeps the blobs: the
 * value is the same in every clone, unlike the commit the page was driven on.
 * Returns `{ fingerprint, files }`, `files` the number of files covered.
 */
export function driveFingerprint(lsFiles) {
  const text = String(lsFiles ?? '').replace(/\r\n/g, '\n');
  return {
    fingerprint: crypto.createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 12),
    files: text.split('\n').filter((line) => line.trim() !== '').length,
  };
}

/**
 * Whether the drive page has gone stale, as a warning without the file, or
 * null. `fields` is its frontmatter: `paths:`, the globs it covers relative to
 * the repository root, and `verified:`, the fingerprint of those files when
 * it was last driven end to end. `run(args)` runs git at the repository root
 * and returns its output, or null where it fails, so a root where git cannot
 * run (no git, no repository) is skipped without a word. Each warning carries
 * the value to set.
 */
export function driveDrift(fields, run, page = null) {
  const paths = drivePaths(fields);
  if (paths.length === 0) return 'names no paths:, so check cannot tell when what it drives has changed. List the globs it covers';
  const listed = run(fingerprintCommand(paths, page));
  if (listed === false) return `paths: covers more files than check can fingerprint (${paths.join(', ')}). Narrow the globs to what the page drives`;
  if (listed === null || listed === undefined) return null;
  const { fingerprint, files } = driveFingerprint(listed);
  if (files === 0) return `paths: matches no file in this repository (${paths.join(', ')}). The globs are relative to the repository root; fix them`;
  const verified = typeof fields?.verified === 'string' ? fields.verified.trim().toLowerCase() : '';
  if (!verified) return `never verified end to end: drive it once, then set verified: ${fingerprint}`;
  if (verified === fingerprint) return null;
  return `files it covers changed since it was verified (it covers ${files}): drive them again, fix the page, then set verified: ${fingerprint}`;
}

/**
 * Warnings for a drive page gone stale: never verified, the files it covers
 * changed since, or paths that cover nothing. Git runs at the repository
 * root, the parent of `.aep/`; where it cannot run there, nothing is said.
 */
export function checkDrive(root) {
  const file = path.join(root, ...DRIVE_PAGE.split('/'));
  if (!fs.existsSync(file)) return [];
  const repository = path.dirname(root);
  const run = (args) => {
    const result = spawnSync('git', args, { cwd: repository, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 10000, windowsHide: true, maxBuffer: 64 * 1024 * 1024 });
    if (result.error?.code === 'ENOBUFS') return false;
    return result.error || result.status !== 0 ? null : result.stdout;
  };
  const page = path.relative(repository, file).split(path.sep).join('/');
  const warning = driveDrift(readArtifact(file).fields, run, page);
  return warning ? [`${DRIVE_PAGE}: ${warning}`] : [];
}

// --- pages that speak of code ----------------------------------------------------

/** The folders whose pages say things of the repository's own code. */
export const KNOWLEDGE = ['contexts', 'rules', 'references'];

/** A `paths:` glob as an expression over a repository path: `**`, `*`, `?` and `{a,b}`; a bare folder is all in it. Null where its braces do not pair. */
function globOf(glob) {
  const body = glob.replace(/\/$/, '').replace(/\*\*\/|\*\*|[*?{},]|[.+^$()|[\]\\]/g, (part) => ({
    '**/': '(?:.*/)?', '**': '.*', '*': '[^/]*', '?': '[^/]', '{': '(?:', '}': ')', ',': glob.includes('{') ? '|' : ',',
  }[part] ?? `\\${part}`));
  try {
    return new RegExp(`^${body}(?:/.*)?$`);
  } catch {
    return null;
  }
}

/** The repository's own pages of `KNOWLEDGE`, each `{ rel, text, globs }`. AEP's are not the repository's to correct. */
function knowledgeOf(root) {
  return KNOWLEDGE.flatMap((dir) => {
    const base = path.join(root, dir);
    if (!fs.existsSync(base)) return [];
    return fs.readdirSync(base, { recursive: true }).map(String).filter((name) => name.endsWith('.md') && !name.endsWith('.local.md')).sort().map((name) => {
      const file = path.join(base, name);
      const text = fs.readFileSync(file, 'utf8');
      return { rel: `${dir}/${name.split(path.sep).join('/')}`, text, globs: /^paths:/m.test(text) ? drivePaths(readArtifact(file).fields) : [] };
    });
  });
}

/** Whether `text` names `file` itself, not a longer path that holds it. */
function names(text, file) {
  for (let at = text.indexOf(file); at >= 0; at = text.indexOf(file, at + 1)) {
    if (!/[\w-]$|\w\/$/.test(text.slice(Math.max(0, at - 2), at)) && !/^(?:[\w/-]|\.\w)/.test(text.slice(at + file.length, at + file.length + 2))) return true;
  }
  return false;
}

/**
 * The pages that speak of what a change touched: whose `paths:` cover a file
 * it changed, or that name one. Whoever made the change says which are still
 * true, and this only sees that none is forgotten. `changed` holds paths
 * relative to the repository root, and a page among them was looked at already.
 */
export function pagesOn(root, changed) {
  const files = changed.map((file) => file.replace(/\\/g, '/'));
  const aep = path.basename(root);
  return knowledgeOf(root).filter(({ rel, text, globs }) => {
    if (files.includes(`${aep}/${rel}`)) return false;
    const covers = globs.map(globOf).filter(Boolean);
    return files.some((file) => covers.some((glob) => glob.test(file)) || (file.includes('/') && names(text, file)));
  }).map(({ rel }) => rel);
}

/** Warnings for a context or rule whose `paths:` cover no file any more: the area it speaks of moved, or is gone. */
export function checkKnowledge(root) {
  const pages = knowledgeOf(root).filter(({ rel, globs }) => globs.length > 0 && rel !== DRIVE_PAGE);
  if (!pages.length) return [];
  const listed = spawnSync('git', ['ls-files', '-z'], { cwd: path.dirname(root), encoding: 'utf8', windowsHide: true, maxBuffer: 256 * 1024 * 1024 });
  if (listed.status !== 0) return [];
  const files = listed.stdout.split('\0');
  return pages.flatMap(({ rel, globs }) => {
    const broken = globs.filter((glob) => !globOf(glob));
    if (broken.length) return [`${rel}: paths: ${broken.join(', ')} cannot be read: close each { with a }`];
    const dead = globs.filter((glob) => {
      const covers = globOf(glob);
      return !files.some((file) => covers.test(file));
    });
    return dead.length ? [`${rel}: paths: ${dead.join(', ')} ${dead.length > 1 ? 'match' : 'matches'} no file in this repository. What it speaks of moved or is gone: correct the page, or delete it`] : [];
  });
}

/** The templates whose body ends with the closed `AEP` fold. */
export const FOLDED_TEMPLATES = ['templates/pull-request.template.md', 'templates/issue.template.md'];

/**
 * A template for a pull request or issue body whose example body, its first
 * fenced `markdown` block, does not end with the closed `AEP` fold in the
 * recorded layout. Its values are placeholders, so only the layout is read.
 */
export function checkFolds(root) {
  const hits = [];
  for (const rel of FOLDED_TEMPLATES) {
    const file = path.join(root, ...rel.split('/'));
    if (!fs.existsSync(file)) continue;
    const body = /^(`{3,})markdown\r?\n([\s\S]*?)^\1[ \t]*$/m.exec(fs.readFileSync(file, 'utf8'))?.[2];
    const { problems } = parseFold(body, { values: false });
    if (problems.length) hits.push(`${rel}: its body's AEP fold is not the recorded layout: ${problems.join('; ')}`);
  }
  return hits;
}

// --- folders written outside the checkout ------------------------------------------

/** An absolute path on Windows or elsewhere, so a check run anywhere reads the same. */
const ABSOLUTE = /^(?:[A-Za-z]:[\\/]|[\\/])/;

/** Whether `dir` is the home folder or a folder above it. */
function holdsHome(dir) {
  const fold = (at) => {
    const out = path.resolve(at).replace(/\\/g, '/').replace(/\/+$/, '');
    return process.platform === 'win32' || process.platform === 'darwin' ? out.toLowerCase() : out;
  };
  const home = fold(os.homedir());
  const at = fold(dir);
  return home === at || home.startsWith(`${at}/`);
}

/**
 * The `outside:` entries in settings.md, or in the version-control rule where
 * an earlier release kept them, each a folder outside the checkout the project
 * writes: an absolute `path`, the `owner` that writes it, and the `cleanup`
 * that frees it after worktrees go. One missing any of them fails, and so does
 * a `trim-after` that is not a number of hours, an `output-warn` that is not one of GB,
 * or a `pages` that is neither `linked` nor `whole`.
 */
export function checkOutsideDeclared(root) {
  return [SETTINGS_FILE, 'rules/version-control.md'].flatMap((rel) => outsideDeclaredIn(root, rel));
}

function outsideDeclaredIn(root, rel) {
  const file = path.join(root, ...rel.split('/'));
  if (!fs.existsSync(file)) return [];
  const fields = readArtifact(file).fields;
  const hits = [];
  if (fields.outside !== undefined) {
    if (!Array.isArray(fields.outside)) hits.push(`${rel}: outside: is a list of entries, each with path, owner and cleanup`);
    else {
      fields.outside.forEach((item, at) => {
        if (!item || typeof item !== 'object' || Array.isArray(item)) {
          hits.push(`${rel}: outside: entry ${at + 1} is not a map of path, owner and cleanup, each on its own line`);
          return;
        }
        const missing = ['path', 'owner', 'cleanup'].filter((key) => typeof item[key] !== 'string' || !item[key].trim());
        if (missing.length) hits.push(`${rel}: outside: entry ${at + 1} has no ${missing.join(', ')}: each folder written outside the checkout names its path, its owner and its cleanup`);
        else if (!ABSOLUTE.test(item.path.trim())) hits.push(`${rel}: outside: entry ${at + 1} has the relative path ${item.path.trim()}: give the absolute path`);
        else if (/^(?:[A-Za-z]:)?[\\/]*$/.test(item.path.trim()) || /(^|[\\/])\.\.([\\/]|$)/.test(item.path)) hits.push(`${rel}: outside: entry ${at + 1} names ${item.path.trim()}: a drive root, or a path through .., is never one build's folder`);
        else if (/^[\\/]{2}[^\\/]+[\\/]+[^\\/]+[\\/]*$/.test(item.path.trim())) hits.push(`${rel}: outside: entry ${at + 1} names ${item.path.trim()}: a network share's root is never one build's folder`);
        else if (item.trim !== undefined && (typeof item.trim !== 'string' || !item.trim.trim())) hits.push(`${rel}: outside: entry ${at + 1} has an empty trim: give the command that removes only what no build uses any more, or leave it out`);
        else if (holdsHome(item.path.trim())) hits.push(`${rel}: outside: entry ${at + 1} names ${item.path.trim()}: it is or holds the home folder, never one build's folder`);
      });
    }
  }
  if (fields['trim-after'] !== undefined && !(Number(fields['trim-after']) >= 0)) hits.push(`${rel}: trim-after is ${fields['trim-after']}: give the hours before superseded build output is trimmed, or 0 for never`);
  if (fields['output-warn'] !== undefined && !(Number(fields['output-warn']) >= 0)) hits.push(`${rel}: output-warn is ${fields['output-warn']}: give the GB one effort may take before it is named, or 0 for never`);
  if (fields.pages !== undefined && !PAGES.includes(fields.pages)) hits.push(`${rel}: pages is ${fields.pages}: one of ${PAGES.join(', ')}`);
  return hits;
}

// --- a person's own files ---------------------------------------------------------

/** Files named `*.local.md` that git tracks: they are one person's and never leave the machine. */
export function checkLocalFiles(root) {
  const listed = spawnSync('git', ['ls-files', '-z', '--', '*.local.md'], { cwd: root, encoding: 'utf8', windowsHide: true });
  if (listed.status !== 0) return [];
  return listed.stdout.split('\0').filter(Boolean).map((rel) => `${rel}: committed, and it is one person's own. Take it out of git and keep the file: git rm --cached .aep/${rel}`);
}

/** What the settings files here say that is not read, such as a cap a local file raises. */
export function checkSettings(root) {
  const project = projectAgents(root);
  return [...new Set([...project.problems, ...effortCap({ project }).problems])];
}

// --- the repository's own instructions ------------------------------------------------

/** Lines past which an entrypoint is worth cutting: it is read in full, every session. */
export const ENTRYPOINT_LINES = 200;
const ENTRYPOINTS = ['AGENTS.md', 'CLAUDE.md', '.claude/CLAUDE.md'];

/**
 * What in the repository's own instructions costs more than it helps: an
 * entrypoint over the limit, and rules or contexts that shout. Warnings, never
 * failures: the files are the repository's.
 */
export function checkInstructions(root) {
  const repository = path.dirname(root);
  const hits = [];
  if (path.basename(root) !== '.aep') return hits;
  const entrypoints = ENTRYPOINTS.filter((rel) => fs.existsSync(path.join(repository, ...rel.split('/'))));
  const own = ['rules', 'contexts'].flatMap((dir) => (fs.existsSync(path.join(root, dir)) ? walk(path.join(root, dir)) : []))
    .filter((file) => file.endsWith('.md') && !isLocalFile(file)).map((file) => [toPosix(root, file), file]);
  for (const rel of entrypoints) {
    const file = path.join(repository, ...rel.split('/'));
    own.push([rel, file]);
    const lines = fs.readFileSync(file, 'utf8').trimEnd().split(/\r?\n/).length;
    if (lines > ENTRYPOINT_LINES) hits.push(`${rel}: ${lines} lines, read in full every session. Past ${ENTRYPOINT_LINES}, the lines that matter get missed: cut what the code already shows, and move what applies only sometimes into .aep/rules/`);
  }
  for (const [rel, file] of own) {
    const shouted = outsideFences(fs.readFileSync(file, 'utf8')).split(/\r?\n/)
      .flatMap((line, index) => (EMPHATIC[0].pattern.test(outsideCode(line)) ? [index + 1] : []));
    if (shouted.length) hits.push(`${rel}: shouts a rule in capitals on line${shouted.length > 1 ? 's' : ''} ${shouted.join(', ')}. Say it once in plain words with why, or have the gate, a hook or a deny rule hold it`);
  }
  return hits;
}

// --- the whole check ----------------------------------------------------------------

export function runChecks(root) {
  const validation = validateTree(root);
  const budgets = checkBudgets(root);
  const emphatic = checkEmphatic(root);
  const outside = checkOutsideWrites(root);
  const drive = checkDriveLetters(root);
  const drift = checkReferences(root);
  const drivePage = checkDrive(root);
  const modelNames = checkModelNames(root);
  const roster = checkRoster();
  const folds = checkFolds(root);
  const neutral = checkRuntimeNeutral(root);
  const declared = checkOutsideDeclared(root);
  const failures = [
    ...validation.failures,
    ...budgets.over.map((entry) => `${entry.file}: ${entry.words} words, over the ${entry.kind} budget of ${entry.limit}`),
    ...emphatic.map((hit) => `${hit.file}:${hit.at}: ${hit.wording}: ${hit.line}`),
    ...outside.map((hit) => `${hit.file}:${hit.at}: wording that writes outside the project (${hit.wording}): ${hit.line}`),
    ...drive.map((hit) => `${hit.file}:${hit.at}: tells agents to map a drive letter, which the guard refuses and which outlives the worktree; turn on Windows long paths instead: ${hit.line}`),
    ...folds,
    ...declared,
    ...checkLocalFiles(root),
    ...neutral.map((hit) => `${hit.file}:${hit.at}: names ${hit.tool}, which only one runtime has; say it in words any runtime can follow, and put the tool in ${RUNTIME_PAGES[0]}: ${hit.line}`),
  ];
  const warnings = [
    ...validation.warnings,
    ...drift.map((entry) => `${entry.file}: pinned to ${entry.tool} ${entry.pinned}, and ${entry.where} declares ${entry.declared}. Re-verify it and update version:`),
    ...drivePage,
    ...checkKnowledge(root),
    ...modelNames,
    ...roster,
    ...checkSettings(root),
    ...checkInstructions(root),
  ];
  return {
    ok: failures.length === 0,
    checked: validation.checked,
    failures,
    warnings,
    budgets: budgets.files,
    drift,
    summary: `${validation.checked} artifacts checked: ${failures.length} failure(s), ${warnings.length} warning(s)`,
  };
}

export function renderReport(result) {
  const out = [];
  if (result.failures.length > 0) {
    out.push(`failures (${result.failures.length}):`);
    for (const failure of result.failures) out.push(`  ${failure}`);
  }
  if (result.warnings.length > 0) {
    out.push(`warnings (${result.warnings.length}):`);
    for (const warning of result.warnings) out.push(`  ${warning}`);
  }
  out.push(result.summary);
  return `${out.join('\n')}\n`;
}

function main() {
  const args = process.argv.slice(2);
  const rootArg = args.includes('--root') ? args[args.indexOf('--root') + 1] : null;
  const root = resolveAepRoot(rootArg, import.meta.url);
  if (!root) {
    process.stderr.write('no .aep/ found. Pass --root, or run from a repository that has one\n');
    process.exit(2);
  }
  const result = runChecks(root);
  process.stdout.write(args.includes('--json') ? `${JSON.stringify(result, null, 2)}\n` : renderReport(result));
  if (!result.ok) process.exit(1);
}

if (isMain(import.meta.url)) main();
