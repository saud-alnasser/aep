#!/usr/bin/env node
// Asserts what ships against specs.md (section 21): the payload, the adapters,
// frontmatter, links, budgets and register of every shipped file, and the
// behaviour of install, open, close, the guard, the session hooks, usage, the
// 4.x upgrade, and the release stamps.
//
//   node src/scripts/verify.mjs [--section <name>] [--jobs <n>] [--verbose]
//
// Behaviour, not wording: an assertion here reads what a command did to a
// repository, never how a shipped file phrases something. Every repository it
// touches is a throwaway one made through the OS temp API and removed at the
// end, and git runs with a configuration of its own, so neither the machine's
// git settings nor this repository's `.aep/` change the outcome.
//
// Dependency-free Node ESM. Exit 1 on any failure.

import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import crypto from 'node:crypto';
import path from 'node:path';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.dirname(HERE);
const REPO = path.dirname(SRC);
const SCRIPTS = path.join(SRC, 'scripts');
const HOOKS = path.join(SRC, 'hooks');

const load = (file) => import(pathToFileURL(file).href);
const contract = await load(path.join(SCRIPTS, 'contract.mjs'));
const payload = await load(path.join(SCRIPTS, 'payload.mjs'));
const style = await load(path.join(SCRIPTS, 'style.mjs'));

// --- what specs.md says ships and what it costs, read from the specification
// itself (sections 15 and 16) rather than from the scripts, so a script that
// drifts from the specification fails ------------------------------------------

const SPECS = fs.readFileSync(path.join(REPO, 'specs.md'), 'utf8');

function specSection(number) {
  const match = new RegExp(`^## ${number}\\.[^\\n]*\\n([\\s\\S]*?)(?=^## \\d+\\.|^# Part)`, 'm').exec(SPECS);
  return match ? match[1] : '';
}

/** Section 16: the skills with their pages, the agents, the templates, as the prose and table name them. */
function readShips() {
  const text = specSection(16);
  const flat = text.replace(/\s+/g, ' ');
  const list = (noun) => {
    const match = new RegExp(`\\b([a-z]+) ${noun} \\(([^)]*)\\)`).exec(flat);
    return { count: match?.[1] ?? null, names: match ? [...match[2].matchAll(/`([^`]+)`/g)].map((m) => m[1]) : [] };
  };
  const rows = {};
  for (const match of text.matchAll(/^\|\s*([a-z][\w-]*)\s*\|\s*(`.+?)\s*\|\s*$/gm)) {
    rows[match[1]] = [...match[2].matchAll(/`([^`]+)`/g)].map((m) => m[1]);
  }
  const skills = list('skills');
  return {
    skills,
    agents: list('agents'),
    templates: list('templates'),
    rows,
    pages: Object.fromEntries(skills.names.map((name) => [name, rows[name] ?? []])),
  };
}

/** Section 15: the word budgets. */
function readBudgets() {
  const text = specSection(15);
  const limit = (pattern) => {
    const match = new RegExp(`^\\|\\s*${pattern}\\s*\\|\\s*([\\d,]+) words`, 'mi').exec(text);
    return match ? Number(match[1].replace(/,/g, '')) : null;
  };
  const page = limit('a skill page, an agent');
  return { protocol: limit('`protocol\\.md`'), skill: limit("a skill's main file"), page, agent: page };
}

const SHIPS = readShips();
const SPEC_SKILLS = SHIPS.pages;
const SPEC_AGENTS = SHIPS.agents.names;
const SPEC_TEMPLATES = SHIPS.templates.names;
const SPEC_BUDGETS = readBudgets();
const SPEC_SEEDS = ['seed/AGENTS.md', 'seed/settings.md', 'seed/rules/version-control.md', 'seed/contexts/repository.md', 'seed/labels.json', 'seed/automation/github.yml', 'seed/automation/gitlab.yml'];
const NUMBERS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16 };
const OLD_RELEASE = '722c301'; // the 4.15 distribution on main (#66), for the upgrade fixture
const RELEASE_5_5 = '91766e2'; // the 5.5 distribution on main (#85), for the upgrade-5.5 fixture
const RELEASE_5_3 = '95b0b1f'; // the 5.3 distribution on main (#74), for the upgrade-5.3 fixture

// --- harness ------------------------------------------------------------------------

const args = process.argv.slice(2);
const only = args.includes('--section') ? args[args.indexOf('--section') + 1] : null;
const verbose = args.includes('--verbose');

const sections = [];
function section(name, body) {
  sections.push({ name, body });
}

let current = null;
function ok(condition, label, detail) {
  const passed = Boolean(condition);
  current.results.push({ passed, label, detail: passed ? undefined : detail });
  return passed;
}
function eq(actual, expected, label) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  return ok(a === e, label, `expected ${e}, got ${a}`);
}

const TMP = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'aep-verify-')));
let counter = 0;
function tempDir(name) {
  const dir = path.join(TMP, `${String(++counter).padStart(2, '0')}-${name}`);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
function cleanup() {
  try {
    fs.rmSync(TMP, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  } catch {
    // Left behind under the OS temp dir, which the OS clears.
  }
}
process.on('exit', cleanup);
// A run that was killed could not clean up: its folder goes once it is a day old.
for (const name of fs.readdirSync(path.dirname(TMP)).filter((one) => /^aep-verify-[A-Za-z0-9]{6}$/.test(one))) {
  const left = path.join(path.dirname(TMP), name);
  try {
    if (Date.now() - fs.statSync(left).mtimeMs > 24 * 60 * 60 * 1000) fs.rmSync(left, { recursive: true, force: true });
  } catch {
    // Another run took it, or something holds it.
  }
}

// Git, isolated: a global config of our own, no system config, so signing,
// hooks, `core.longpaths` and the default branch are what the suite says.
const GITCONFIG = path.join(TMP, 'gitconfig');
fs.writeFileSync(GITCONFIG, '[user]\n\tname = AEP Verify\n\temail = verify@example.invalid\n[init]\n\tdefaultBranch = main\n[core]\n\tlongpaths = false\n\tautocrlf = false\n[commit]\n\tgpgsign = false\n[tag]\n\tgpgsign = false\n');
/**
 * Stands in for Windows' `subst` and `reg`, on any platform, so no run of the
 * suite lists or removes the machine's own drive letters. Its state (letters
 * as letter -> folder, and `longPaths` as 0 or 1) is the JSON file
 * `AEP_WINDOWS_STATE` names; with none, no letters and long paths on.
 */
function windowsFake() {
  const fs = require('node:fs');
  const file = process.env.AEP_WINDOWS_STATE;
  let state = { letters: {}, longPaths: 1 };
  try {
    state = { ...state, ...JSON.parse(fs.readFileSync(file, 'utf8')) };
  } catch {
    // No state: the defaults.
  }
  const save = () => file && fs.writeFileSync(file, JSON.stringify(state));
  const [program, ...args] = process.argv.slice(2);
  if (program === 'subst') {
    if (args.length === 0) {
      for (const [letter, target] of Object.entries(state.letters)) process.stdout.write(`${letter}\\: => ${target}\n`);
    } else if (/^\/d$/i.test(args[1] ?? '')) {
      const letter = args[0].toUpperCase();
      if (!state.letters[letter]) {
        process.stderr.write(`Invalid parameter - ${letter}\n`);
        process.exit(1);
      }
      delete state.letters[letter];
      save();
    } else {
      state.letters[args[0].toUpperCase()] = args[1];
      save();
    }
    process.exit(0);
  }
  if (program === 'reg') {
    process.stdout.write(`\nHKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Control\\FileSystem\n    LongPathsEnabled    REG_DWORD    0x${state.longPaths}\n`);
    process.exit(0);
  }
  process.exit(2);
}
const WINDOWS_FAKE = path.join(TMP, 'windows-fake.cjs');
fs.writeFileSync(WINDOWS_FAKE, `(${windowsFake.toString()})();\n`);

const ENV = {
  ...process.env,
  GIT_CONFIG_GLOBAL: GITCONFIG,
  GIT_CONFIG_NOSYSTEM: '1',
  AEP_HOME: path.join(TMP, 'aep-home'),
  CLAUDE_CONFIG_DIR: path.join(TMP, 'claude-config'),
  // Every run behaves as on Windows through the stand-in above, and the free
  // space of the machine running the suite decides nothing: the floor and the
  // warning mark are off unless a test sets them.
  AEP_WINDOWS: WINDOWS_FAKE,
  AEP_DISK_FLOOR: '0',
  AEP_DISK_WARN: '0',
  // No drive root of this machine is scanned for folders tools made.
  AEP_SCAN_ROOT: path.join(TMP, 'no-scan-root'),
  // Routing reaches what the test says, never this machine's sign-ins.
  AEP_REACH: 'claude',
  // What runs on this machine is not the suite's to judge: a test says its own.
  AEP_PROGRAMS: path.join(TMP, 'programs.json'),
};
fs.writeFileSync(ENV.AEP_PROGRAMS, '[]\n', 'utf8');
// The app the suite is started from is not the one a test is about: it names its own.
for (const name of Object.keys(ENV)) if (/^(?:T3|CLAUDECODE$|CLAUDE_CODE_)/.test(name)) delete ENV[name];
delete ENV.CLAUDE_PROJECT_DIR;
delete ENV.CLAUDE_PLUGIN_ROOT;
delete ENV.AEP_WINDOWS_STATE;

function git(cwd, ...gitArgs) {
  return execFileSync('git', gitArgs, { cwd, env: ENV, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}
function node(script, scriptArgs, { cwd = TMP, env = ENV, input } = {}) {
  const result = spawnSync(process.execPath, [script, ...scriptArgs], { cwd, env, input, encoding: 'utf8' });
  return { code: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
}
function json(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
function write(root, rel, content) {
  const file = path.join(root, ...rel.split('/'));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
  return file;
}
function read(file) {
  return fs.readFileSync(file, 'utf8');
}
function listFiles(dir, filter = () => true) {
  if (!fs.existsSync(dir)) return [];
  return contract.walk(dir).map((file) => path.relative(dir, file).split(path.sep).join('/')).filter(filter).sort();
}

/**
 * Extracts a `git archive` tar into `into`. Regular files and directories only,
 * with pax `path` records honoured, which is all git writes. In-process because
 * the `tar` on PATH differs by platform, and GNU tar reads `C:` as a host.
 */
function untar(buffer, into) {
  let offset = 0;
  let longName = null;
  const field = (start, length) => buffer.toString('utf8', offset + start, offset + start + length).replace(/\0.*$/s, '');
  while (offset + 512 <= buffer.length) {
    const name = field(0, 100);
    if (!name) break;
    const size = parseInt(field(124, 12).trim() || '0', 8);
    const type = field(156, 1) || '0';
    const prefix = field(345, 155);
    const data = buffer.subarray(offset + 512, offset + 512 + size);
    let entry = longName ?? (prefix ? `${prefix}/${name}` : name);
    if (type === 'x') {
      const record = /(?:^|\n)\d+ path=([^\n]*)\n/.exec(data.toString('utf8'));
      longName = record ? record[1] : null;
    } else {
      longName = null;
      if (type === '5') fs.mkdirSync(path.join(into, entry), { recursive: true });
      else if (type === '0') {
        entry = entry.replace(/\/+$/, '');
        fs.mkdirSync(path.dirname(path.join(into, entry)), { recursive: true });
        fs.writeFileSync(path.join(into, entry), data);
      }
    }
    offset += 512 + Math.ceil(size / 512) * 512;
  }
}

/** A git repository with one commit. */
function makeRepo(name, files = { 'README.md': '# fixture\n' }) {
  const repo = tempDir(name);
  git(repo, 'init', '-q', '-b', 'main');
  for (const [rel, content] of Object.entries(files)) write(repo, rel, content);
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'init');
  return repo;
}

/**
 * A repository with AEP installed from `src/`, indexed and committed, made once
 * a run: every test that starts from one takes a copy. The run that starts a
 * process per section makes it and hands its folder on in `AEP_VERIFY_READY`.
 */
let ready = process.env.AEP_VERIFY_READY || null;
function readyRepo() {
  if (ready) return ready;
  const repo = makeRepo('ready', { '.gitignore': 'node_modules/\nwarmed.txt\n', 'README.md': '# fixture\n' });
  const result = node(path.join(SCRIPTS, 'install.mjs'), ['--into', repo, '--adapters', 'claude']);
  if (result.code !== 0) throw new Error(`install failed: ${result.stderr || result.stdout}`);
  node(path.join(repo, '.aep', 'scripts', 'index.mjs'), [], { cwd: repo });
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'install aep');
  ready = repo;
  return repo;
}

/** A copy of it of the test's own, with `files` in its last commit. */
function installedRepo(name, files) {
  const from = readyRepo();
  const repo = tempDir(name);
  fs.cpSync(from, repo, { recursive: true, preserveTimestamps: true });
  if (files) {
    for (const [rel, content] of Object.entries(files)) write(repo, rel, content);
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '--amend', '--no-edit');
  }
  return repo;
}

/** Runs the repository's installed `aep.mjs`, parsing its JSON output. */
function aepIn(repo) {
  const script = path.join(repo, '.aep', 'scripts', 'aep.mjs');
  return (cwd, ...cmd) => {
    const result = node(script, cmd, { cwd });
    return { code: result.code, out: json(result.stdout) ?? result.stdout, err: result.stderr };
  };
}

/** The human's roster, as they wrote it: the worked example on the models page. */
// The human's roster as confirmed on 2026-12-14, the 5.4.2 shape: the docs'
// worked example, verbatim.
const ROSTER_542 = [
  '---',
  'default:                                         # the roster-wide settings, one block',
  '  model: { id: claude-opus-5-5, level: high }    # for anything unmatched; the last fallback',
  '  floor: { tier: balanced, level: medium }       # no model whose own tier is lower; no agent below this level',
  '  cap: { level: high }                           # the highest level any agent runs at',
  'models:',
  '  - id: claude-sonnet-5-5',
  '    provider: anthropic                          # required',
  '    fallback: claude-opus-5-5                    # optional: an id, or a list tried in order',
  '    tier: balanced                               # one value: what the model IS',
  '    fills: [fast, balanced]                      # the tiers it SERVES; defaults to [tier]',
  '    roles: [scout, mechanical]                   # optional: only these roles',
  '    levels: { any: medium }                      # level per role; `any` for the rest',
  '    when: [read-only scouting, mechanical edits] # a hint that breaks ties',
  '  - id: claude-opus-5-5',
  '    provider: anthropic',
  '    tier: strong',
  '    fills: [strong]',
  '    levels: { vision: medium, writing: medium, mechanical: medium, any: high }',
  '    when: [nearly all work, the default for everything]',
  '  - id: gpt-6-3-astra',
  '    provider: openai',
  '    fallback: claude-opus-5-5',
  '    tier: frontier',
  '    fills: [frontier]',
  '    roles: [3d, art]',
  '    levels: { any: high }',
  '    only-when: [role is 3d or art, adversarial review of 3d or art work]   # a gate',
  '  - id: claude-fable-5-2',
  '    provider: anthropic',
  '    fallback: claude-opus-5-5',
  '    tier: frontier',
  '    fills: [frontier]',
  '    levels: { any: high }',
  '    only-when: [strong failed twice on the same problem, design arena for a hard-to-reverse decision, spec asks for frontier]',
  '---',
  '',
  '# Profile',
  '',
].join('\n');

// The roster page's worked example, verbatim: one model for strong and frontier.
const ROSTER_580 = [
  '---',
  'default:                                         # the roster-wide settings, one block',
  '  model: { id: claude-opus-5-6, level: medium }  # for anything unmatched; the last fallback',
  '  floor: { tier: balanced }                      # no model whose own tier is lower',
  '  cap: { level: max }                            # the highest level any agent runs at',
  'models:',
  '  - id: claude-sonnet-5-6',
  '    provider: anthropic                          # required',
  '    fallback: claude-opus-5-6                    # optional: an id, or a list tried in order',
  '    tier: balanced                               # one value: what the model IS',
  '    fills: [fast, balanced]                      # the tiers it SERVES; defaults to [tier]',
  '    roles: [scout, lookup, mechanical, builder]  # optional: only these roles',
  '    levels: { any: medium }                      # level per role; `any` for the rest',
  '    when: [read-only scouting, mechanical edits] # a hint that breaks ties',
  '  - id: claude-opus-5-6',
  '    provider: anthropic',
  '    tier: frontier',
  '    fills: [strong, frontier]                    # the strongest there is serves both',
  '    levels: { reviewer: high, any: medium }',
  '    when: [nearly all work, the default for everything]',
  '  - id: gpt-6-3-astra',
  '    provider: openai',
  '    fallback: claude-opus-5-6',
  '    tier: frontier',
  '    fills: [frontier]',
  '    roles: [3d, art]',
  '    levels: { any: high }',
  '    only-when: [role is 3d or art, adversarial review of 3d or art work]   # a gate',
  '---',
  '',
].join('\n');

// The 5.4.0 shape, which still reads.
const HUMAN_ROSTER = [
  '---',
  'effort-cap: high',
  'floor: claude-sonnet-5-5',
  'models:',
  '  - id: claude-opus-5-5',
  '    tier: strong',
  '    default: true',
  '    levels: { vision: medium, writing: medium, mechanical: medium, plan: high, builder: high, ui: high, debug: high, tune: high, reviewer: high }',
  '    good-for: nearly all work; the recommended default',
  '  - id: claude-sonnet-5-5',
  '    tier: fast',
  '    roles: [scout]',
  '    levels: { scout: medium }',
  '    good-for: read-only scouting',
  '  - id: gpt-6-3-astra',
  '    provider: openai',
  '    tier: strong',
  '    use: rare',
  '    roles: [3d, art]',
  '    levels: { 3d: high, art: high }',
  '    when: [role is 3d or art, adversarial review of 3d or art work]',
  '    good-for: 3D assets, worlds, art',
  '  - id: claude-fable-5-2',
  '    tier: frontier',
  '    use: rare',
  '    levels: { any: high }',
  '    when: [strong failed twice on the same problem, design arena for a decision hard to reverse (public contract, data at rest, architecture), spec asks for frontier]',
  '    good-for: hardest reasoning',
  '---',
  '',
  '# Profile',
  '',
].join('\n');

function draft(repo, slug, checks = ['it works'], extra = '') {
  const lines = checks.map((check) => `- [ ] ${check}`).join('\n');
  write(repo, `.aep/scratch/${slug}/spec.md`, `---\nstatus: draft\n${extra}---\n\n# Outcome\n\n${slug}.\n\n# Constraints\n\nNone.\n\n# Checks\n\n${lines}\n\n# Out of scope\n\nNothing.\n\n# Decisions\n\n# Needs you\n\n`);
}

function tick(spec) {
  fs.writeFileSync(spec, read(spec).replace(/^- \[ \] (.+)$/gm, '- [x] $1: verified by the suite'), 'utf8');
}

/** Markdown with fenced blocks blanked, line numbers kept. */
function unfenced(text) {
  return contract.outsideFences(text);
}

function body(text) {
  return text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
}

function words(text) {
  return text.split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
}

/** Every shipped Markdown file, `src/`-relative, with where it lands under `.aep/` (null at the repository root). */
function shippedMarkdown() {
  const files = [{ rel: 'protocol.md', lands: 'protocol.md' }];
  for (const dir of ['skills', 'agents', 'templates']) {
    for (const rel of listFiles(path.join(SRC, dir), (f) => f.endsWith('.md'))) files.push({ rel: `${dir}/${rel}`, lands: `${dir}/${rel}` });
  }
  for (const seed of payload.SEEDS) {
    if (seed.source.endsWith('.md')) files.push({ rel: seed.source, lands: seed.root ? null : seed.target });
  }
  return files;
}

/** The plugins' own pages; the copy of AEP each carries is `src/` byte for byte, and judged there. */
function adapterMarkdown() {
  return listFiles(path.join(SRC, 'adapters'), (f) => f.endsWith('.md') && !/^[^/]+\/aep\//.test(f)).map((rel) => `adapters/${rel}`);
}

// =====================================================================================

section('payload', () => {
  for (const [noun, list] of [['skills', SHIPS.skills], ['agents', SHIPS.agents], ['templates', SHIPS.templates]]) {
    ok(list.names.length > 0 && NUMBERS[list.count] === list.names.length, `specs.md section 16 names ${list.count} ${noun} and lists ${list.names.length}`, list);
  }
  for (const skill of Object.keys(SHIPS.rows)) ok(SHIPS.skills.names.includes(skill), `section 16's pages table row "${skill}" is one of the skills it lists`, SHIPS.skills.names);
  ok(Object.values(SPEC_BUDGETS).every((n) => Number.isInteger(n) && n > 0), 'specs.md section 15 states every budget', SPEC_BUDGETS);
  const topSkills = listFiles(path.join(SRC, 'skills'), (f) => !f.includes('/')).map((f) => f.replace(/\.md$/, ''));
  eq(topSkills.sort(), Object.keys(SPEC_SKILLS).sort(), 'exactly the skills of section 16 ship');
  for (const [skill, pages] of Object.entries(SPEC_SKILLS)) {
    const found = listFiles(path.join(SRC, 'skills', skill)).map((f) => f.replace(/\.md$/, ''));
    eq(found.sort(), [...pages].sort(), `skills/${skill} carries exactly its pages`);
    const main = fs.existsSync(path.join(SRC, 'skills', `${skill}.md`)) ? read(path.join(SRC, 'skills', `${skill}.md`)) : '';
    for (const page of pages) ok(main.includes(`[[skills/${skill}/${page}]]`), `skills/${skill}.md links its page ${page}`);
  }
  const skillEntries = fs.readdirSync(path.join(SRC, 'skills'));
  ok(skillEntries.every((name) => name.endsWith('.md') || Object.keys(SPEC_SKILLS).includes(name)), 'no stray entry under skills/', skillEntries);
  eq(listFiles(path.join(SRC, 'agents')).sort(), SPEC_AGENTS.map((a) => `${a}.md`).sort(), 'exactly the agents of section 16 ship');
  eq(listFiles(path.join(SRC, 'templates')).sort(), SPEC_TEMPLATES.map((t) => `${t}.template.md`).sort(), 'exactly the templates of section 16 ship');
  ok(!fs.existsSync(path.join(SRC, 'policies')), 'no policies/ ships');
  ok(fs.existsSync(path.join(SRC, 'protocol.md')), 'protocol.md ships');
  ok(fs.existsSync(path.join(SRC, payload.GITIGNORE_SOURCE)), 'the .gitignore source ships');
  const ignore = read(path.join(SRC, payload.GITIGNORE_SOURCE));
  ok(/^\/?scratch\/?$/m.test(ignore) && /^\/?worktrees\/?$/m.test(ignore), '.gitignore ignores scratch/ and worktrees/', ignore);
  for (const seed of SPEC_SEEDS) ok(fs.existsSync(path.join(SRC, ...seed.split('/'))), `seed ${seed} exists`);
  eq(payload.SEEDS.map((s) => s.source).sort(), SPEC_SEEDS.filter((s) => s.endsWith('.md')).sort(), 'the seed list names every Markdown seed');
  eq(Object.values(payload.AUTOMATIONS).sort(), ['seed/automation/github.yml', 'seed/automation/gitlab.yml'], 'forge automation is offered for github and gitlab');
  ok(fs.existsSync(path.join(SRC, payload.LABEL_SEED)), 'the label set ships');
  ok(Array.isArray(json(read(path.join(SRC, payload.LABEL_SEED)))) || typeof json(read(path.join(SRC, payload.LABEL_SEED))) === 'object', 'the label set is JSON');
  ok(!fs.existsSync(path.join(SRC, 'seed', 'references')), 'no reference seeds ship');

  const scripts = fs.readdirSync(SCRIPTS).filter((f) => f.endsWith('.mjs')).sort();
  const declared = [...payload.PAYLOAD_SCRIPTS, ...payload.BUILD_ONLY_SCRIPTS].sort();
  eq(scripts, declared, 'every script is runtime payload or build-only, and each declared one exists');
  for (const script of ['aep.mjs', 'index.mjs', 'validate.mjs', 'reconcile.mjs', 'usage.mjs', 'contract.mjs', 'check.mjs']) {
    ok(payload.PAYLOAD_SCRIPTS.includes(script), `${script} ships into .aep/scripts/`);
  }
  for (const script of ['install.mjs', 'guard.mjs', 'release.mjs', 'verify.mjs', 'adapters.mjs', 'manifest.mjs']) {
    ok(payload.BUILD_ONLY_SCRIPTS.includes(script), `${script} does not ship into a repository`);
  }
  // A program started from one with no console opens a window of its own on Windows, unless told not to.
  const shows = [...scripts.filter((f) => f !== 'verify.mjs').map((f) => path.join(SCRIPTS, f)), ...listFiles(path.join(SRC, 'hooks'), (f) => f.endsWith('.mjs')).map((f) => path.join(SRC, 'hooks', f))].flatMap((file) => {
    const text = read(file);
    return [...text.matchAll(/(?<![.\w`])(?:spawn|spawnSync|execFile|execFileSync|execSync)\((?!\))/g)].filter((m) => !text.slice(m.index, m.index + 900).split(/\n\}/)[0].includes('windowsHide: true')).map((m) => `${path.basename(file)}:${text.slice(0, m.index).split('\n').length}`);
  });
  eq(shows, [], 'every program a script or a hook starts is started with no window');
  // Started detached it has no console at all, and a console program it starts opens a window: only Node is.
  const apart = [...scripts.map((f) => path.join(SCRIPTS, f)), ...listFiles(path.join(SRC, 'hooks'), (f) => f.endsWith('.mjs')).map((f) => path.join(SRC, 'hooks', f))].flatMap((file) => {
    const lines = read(file).split('\n');
    return lines.flatMap((line, at) => {
      if (!/\bdetached: (?:true|Boolean)/.test(line)) return [];
      const calls = [...lines.slice(Math.max(0, at - 5), at + 1).join('\n').split(/\bdetached: (?:true|Boolean)/)[0].matchAll(/\bspawn(?:Sync)?\(([^,)]*)/g)];
      return calls.some((call) => call[1] === 'process.execPath') ? [] : [`${path.basename(file)}:${at + 1}`];
    });
  });
  eq(apart, [], 'and only Node is started detached, the suite\'s own included');
  eq(contract.SKILLS.slice().sort(), Object.keys(SPEC_SKILLS).sort(), 'contract.mjs lists the skills of section 16');
  eq(contract.AGENTS.slice().sort(), SPEC_AGENTS.slice().sort(), 'contract.mjs lists the agents of section 16');
  eq(contract.TEMPLATES.slice().sort(), SPEC_TEMPLATES.slice().sort(), 'contract.mjs lists the templates of section 16');
  ok(contract.RETIRED['policies/execution.md'] && contract.RETIRED['agents/implementer.md'], 'the retired map covers 4.x policies and agents');
  for (const [from, to] of Object.entries(contract.RETIRED)) {
    if (to !== null) ok(fs.existsSync(path.join(SRC, ...to.split('/'))), `retired ${from} names a successor that ships (${to})`);
  }
});

section('manifest', async () => {
  const manifest = await load(path.join(SCRIPTS, 'manifest.mjs'));
  const text = read(path.join(SCRIPTS, 'contract.mjs'));
  ok(text === manifest.render(text, manifest.shippedPaths()), 'contract.mjs PROTOCOL_FILES is current (run node src/scripts/manifest.mjs)');
  const paths = manifest.shippedPaths();
  for (const must of ['protocol.md', '.gitignore', 'scripts/aep.mjs', 'skills/effort.md', 'agents/scout.md', 'templates/spec.template.md']) {
    ok(paths.includes(must), `the manifest names ${must}`);
  }
  ok(!paths.some((p) => p.startsWith('policies/')), 'the manifest names nothing under policies/');
  ok(!paths.includes('scripts/install.mjs') && !paths.includes('scripts/verify.mjs'), 'the manifest names no build-only script');
});

section('adapters', async () => {
  // The plugins AEP publishes, one per runtime, are what plugins.mjs writes and nothing else.
  const adapters = await load(path.join(SCRIPTS, 'adapters.mjs'));
  const { PACKAGES, compare, renderPackage, targetOf } = await load(path.join(SCRIPTS, 'plugins.mjs'));
  const ids = Object.keys(PACKAGES);
  eq(ids.slice().sort(), ['antigravity', 'claude', 'codex', 'grok'], 'a plugin is built for Claude Code, Codex, Antigravity and Grok Build');
  eq(fs.readdirSync(path.join(SRC, 'adapters')).sort(), ids.slice().sort(), 'and src/adapters/ holds those and no other');
  eq(compare(), { stale: [], extra: [] }, 'every plugin, marketplace and INSTALL.md is what plugins.mjs writes (run node src/scripts/plugins.mjs)');

  const everyAgent = SPEC_AGENTS.slice().sort();
  for (const id of ids) {
    const row = PACKAGES[id];
    const rendered = adapters.renderAdapter(SRC, targetOf(row));
    eq(rendered.filter((f) => f.kind === 'skill').map((f) => f.name).sort(), Object.keys(SPEC_SKILLS).sort(), `${id}: every skill of section 16, and no page as a skill`);
    eq(rendered.filter((f) => f.kind === 'agent').map((f) => f.name).sort(), row.agent ? everyAgent : [], `${id}: ${row.agent ? 'the agents of section 16' : 'no agents, which its plugins cannot carry'}`);
  }
  for (const [name, target] of Object.entries(adapters.TARGETS)) {
    const rendered = adapters.renderAdapter(SRC, target);
    eq(rendered.filter((f) => f.kind === 'skill').map((f) => f.name).sort(), Object.keys(SPEC_SKILLS).sort(), `--adapters ${name} writes every skill`);
    ok(rendered.every((f) => !f.contents.includes('../')), `--adapters ${name} writes wrappers that point inside the repository alone`);
  }

  // A plugin's cache holds the plugin and nothing beside it, so nothing in one
  // may lead out of it, and what it leads to has to be there.
  const strays = (files) => {
    const has = new Set(Object.keys(files));
    const out = [];
    for (const [name, bytes] of Object.entries(files)) {
      if (name.startsWith('aep/') || !/\.(md|json)$/.test(name)) continue;
      const text = bytes.toString('utf8');
      const named = [
        ...[...text.matchAll(/\$\{(?:CLAUDE_|GROK_)?PLUGIN_ROOT\}\/([\w./-]+)/g)].map((m) => m[1]),
        ...[...text.matchAll(/["\x60\s](\.\.?\/[\w./-]+)/g)].map((m) => path.posix.join(name.endsWith('SKILL.md') ? path.posix.dirname(name) : '.', m[1])),
        ...[...text.matchAll(/src="([^"]+)"|"(?:logo)": "([^"]+)"/g)].map((m) => path.posix.normalize(m[1] ?? m[2])),
      ];
      for (const target of named) if (target.startsWith('..') || ![...has].some((file) => file === target || file.startsWith(`${target}/`))) out.push(`${name}: ${target}`);
    }
    return out;
  };
  for (const id of ids) {
    const files = renderPackage(id, '9.9.9');
    eq(strays(files), [], `${id}: every path the plugin names is in the plugin`);
    for (const must of ['LICENSE', 'README.md', 'assets/icon.png', 'aep/protocol.md', 'aep/scripts/install.mjs', 'hooks/guard.mjs']) ok(files[must]?.length > 0, `${id}: the plugin carries ${must}`);
    ok(files['assets/icon.png'].readUInt32BE(16) === 512 && files['assets/icon.png'].readUInt32BE(20) === 512, `${id}: the icon is 512 by 512`);
    const bundle = Object.entries(files).filter(([name]) => name.startsWith('aep/'));
    eq(bundle.filter(([name, bytes]) => !bytes.equals(fs.readFileSync(path.join(SRC, ...name.split('/').slice(1))))).map(([name]) => name), [], `${id}: the copy of AEP is src/ byte for byte`);
    for (const name of ['install', 'manage']) ok(files[`skills/${PACKAGES[id].prefix}${name}/SKILL.md`].toString('utf8').includes(`/aep/skills/${name}.md`), `${id}: ${name} falls back to the plugin's own copy, so it works with no .aep/`);
    const foreign = ids.filter((other) => PACKAGES[other].command !== PACKAGES[id].command).map((other) => PACKAGES[other].command);
    eq(Object.entries(files).filter(([name, bytes]) => name.endsWith('SKILL.md') && foreign.some((command) => bytes.toString('utf8').includes(`\`${command}`))).map(([name]) => name), [], `${id}: its skills name a command as the runtime takes it`);
  }
  const bent = { ...renderPackage('codex', '9.9.9') };
  delete bent['hooks/bridge.mjs'];
  bent['skills/install/SKILL.md'] = Buffer.from('Read `../../../../skills/install.md` instead.');
  eq(strays(bent).length, 6, 'a plugin that names a file it lacks, or one outside itself, is caught');

  // What a role may not do is a tool it does not have, and a setup skill is the human's to start.
  const pluginRoot = path.join(SRC, 'adapters', 'claude');
  const claudeFields = (rel) => contract.readArtifact(path.join(pluginRoot, ...rel.split('/'))).fields;
  for (const name of SPEC_AGENTS) {
    const denied = String(claudeFields(`agents/${name}.md`).disallowedTools ?? '').split(/,\s*/).filter(Boolean);
    eq(denied, name === 'builder' ? [] : ['Edit', 'Write', 'NotebookEdit', 'Agent'], `the plugin's ${name} ${name === 'builder' ? 'keeps every tool' : 'has no tool that edits files or starts agents'}`);
    const lead = contract.readArtifact(path.join(SRC, 'agents', `${name}.md`)).body.split(/\r?\n\r?\n/).find((part) => /^You /.test(part.trim())).replace(/\s+/g, ' ').trim();
    const first = /^.*?\.(?=\s|$)/.exec(lead)[0];
    ok(String(claudeFields(`agents/${name}.md`).description).startsWith(first), `the plugin's ${name} is described by its whole first sentence`, claudeFields(`agents/${name}.md`).description);
  }
  // The eye opens pictures and nothing else, which is also what keeps it light.
  for (const id of ['claude', 'grok']) eq(SPEC_AGENTS.map((name) => [name, contract.readArtifact(path.join(SRC, 'adapters', id, 'agents', `${name}.md`)).fields.tools]).filter(([, tools]) => tools !== undefined), [['eye', 'Read']], `${id}: the eye is given the tool that opens a file and no other, and no other agent is limited so`);
  eq(['eye'].map((role) => [contract.roleTier(role, { spec: 'balanced', builder: 'balanced' }), contract.roleLevel(role), contract.roleLevel(role, { cap: 'low' })]), [['strong', 'medium', 'low']], 'an eye runs on strong at medium, within the cap');
  for (const name of Object.keys(SPEC_SKILLS)) {
    eq(String(claudeFields(`skills/${name}/SKILL.md`)['disable-model-invocation'] ?? 'false'), String(['ci', 'labels', 'repo'].includes(name)), `the plugin's /aep:${name} is ${['ci', 'labels', 'repo'].includes(name) ? 'started by the human alone' : 'one the model may start'}`);
  }

  for (const name of SPEC_AGENTS) {
    const denied = String(contract.readArtifact(path.join(SRC, 'adapters', 'grok', 'agents', `${name}.md`)).fields.disallowedTools ?? '');
    // Its own names: it ignores Claude Code's `Edit` and `Write` here.
    eq(denied, name === 'builder' ? '' : 'search_replace, hashline_edit, edit, write, apply_patch, Agent', `grok: its ${name} ${name === 'builder' ? 'keeps every tool' : 'lacks each tool that edits a file or starts an agent'}`);
  }

  // The manifests, in the terms each runtime reads.
  const own = (id, file) => json(read(path.join(SRC, 'adapters', id, ...file.split('/'))));
  const manifests = { claude: own('claude', '.claude-plugin/plugin.json'), codex: own('codex', 'plugin.json'), antigravity: own('antigravity', 'plugin.json'), grok: own('grok', 'plugin.json') };
  for (const [id, manifest] of Object.entries(manifests)) {
    ok(manifest?.name === 'aep' && manifest.license === 'Apache-2.0' && manifest.repository === 'https://github.com/saud-alnasser/aep' && manifest.description?.length > 0, `${id}: the manifest names aep, its licence, its repository and what it does`, manifest);
  }
  // Grok Build copies a plugin again only when the version it lists has changed.
  eq(json(read(path.join(REPO, '.grok-plugin', 'marketplace.json'))).plugins[0].version, manifests.grok.version, 'grok: the marketplace lists the version the plugin has');
  ok(/^\s*Apache License\s+Version 2\.0, January 2004/.test(read(path.join(REPO, 'LICENSE'))), 'and the LICENSE file is that licence');
  // Codex refuses a manifest whose schema it does not know, and ignores a key outside that schema.
  eq(manifests.codex.$schema, 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json', 'codex: the manifest declares the one version of the standard every client knows');
  eq(Object.keys(manifests.codex).filter((key) => !['$schema', 'name', 'version', 'description', 'author', 'homepage', 'repository', 'license', 'keywords', 'extensions'].includes(key)), [], 'codex: and only keys that version has');
  const listing = manifests.codex.extensions['com.openai'];
  ok(listing.hooks === './hooks/hooks.json' && listing.interface.shortDescription.length <= 30 && listing.interface.defaultPrompt.length <= 3 && listing.interface.defaultPrompt.every((prompt) => prompt.length <= 128), 'codex: the listing fits the directory\'s limits and names the hooks', listing);

  const markets = { claude: ['.claude-plugin/marketplace.json', (m) => m.plugins[0].source], codex: ['.agents/plugins/marketplace.json', (m) => m.plugins[0].source.path], grok: ['.grok-plugin/marketplace.json', (m) => m.plugins[0].source.path] };
  for (const [id, [file, source]] of Object.entries(markets)) {
    const market = json(read(path.join(REPO, ...file.split('/'))));
    ok(market?.name === 'aep-marketplace' && market.plugins.length === 1 && market.plugins[0].name === 'aep' && source(market) === `./src/adapters/${id}`, `${file} publishes src/adapters/${id} as aep@aep-marketplace`, market);
  }

  const page = read(path.join(REPO, 'INSTALL.md'));
  // Windows PowerShell hands a program `~` as it is, and git clone would make a folder named that.
  eq([...`${page}\n${read(path.join(REPO, 'README.md'))}`.matchAll(/^.*(?:git|agy) .*~\/.*$/gm)].map((m) => m[0]), [], 'no install command leaves `~` for a program to read');
  for (const id of ids) {
    const row = PACKAGES[id];
    const part = page.split(`\n## ${row.label}\n`)[1]?.split('\n## ')[0] ?? '';
    ok(['From GitHub:', 'From a checkout:', 'To update, '].every((heading) => part.includes(heading)) && part.includes('<checkout>') && part.includes(row.check) && page.includes(`| \`${row.command}install\` |`), `INSTALL.md says how to install AEP in ${row.label} from GitHub and a checkout, update it, see it and start it`, part);
  }
});

section('plugins', async () => {
  // Each plugin works from a folder holding nothing but itself, as a runtime's
  // cache does: its installer, and its hooks fed the events that runtime documents.
  const { RUNTIMES } = await load(path.join(HOOKS, 'bridge.mjs'));
  const { PACKAGES } = await load(path.join(SCRIPTS, 'plugins.mjs'));
  eq(Object.keys(RUNTIMES).sort(), Object.keys(PACKAGES).filter((id) => PACKAGES[id].bridge).sort(), 'the bridge has a row for each plugin whose hooks go through it');
  const alone = (id) => {
    const dir = path.join(tempDir(`plugin-${id}`), 'aep cache');
    fs.cpSync(path.join(SRC, 'adapters', id), dir, { recursive: true });
    return dir;
  };
  const roots = Object.fromEntries(Object.keys(PACKAGES).map((id) => [id, alone(id)]));
  for (const [id, root] of Object.entries(roots)) {
    const repo = makeRepo(`plugin-into-${id}`);
    const install = () => node(path.join(root, 'aep', 'scripts', 'install.mjs'), ['--into', repo], { cwd: repo });
    const first = install();
    const snapshot = () => Object.fromEntries(listFiles(repo, (f) => !/^\.git\/|^\.aep\/scratch\//.test(f)).map((f) => [f, read(path.join(repo, f))]));
    const before = snapshot();
    ok(first.code === 0 && before['.aep/protocol.md'] && before['AGENTS.md'] && before['.aep/scripts/aep.mjs'], `${id}: the plugin alone installs AEP into a repository`, first);
    const checked = node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['check'], { cwd: repo });
    ok(checked.code === 0, `${id}: and what it installed passes aep check`, checked);
    node(path.join(root, 'aep', 'scripts', 'install.mjs'), ['--into', repo, '--update'], { cwd: repo });
    eq(snapshot(), before, `${id}: a second run, as an update, changes nothing`);
  }

  /** Runs a hook the way its runtime does: the command its hooks file names, through a shell. */
  const hooksOf = (id) => (id === 'antigravity' ? json(read(path.join(roots[id], 'hooks.json'))).aep : json(read(path.join(roots[id], 'hooks', 'hooks.json'))).hooks);
  const commandOf = (id, event) => {
    const groups = hooksOf(id)[event];
    const handler = groups[0].hooks?.[0] ?? groups[0];
    return handler.command.replace(/\$\{(?:GROK_)?PLUGIN_ROOT\}/g, () => roots[id]);
  };
  const fire = (id, event, input, env = ENV) => {
    const ran = spawnSync(commandOf(id, event), { shell: true, cwd: id === 'antigravity' ? roots[id] : TMP, env, input: typeof input === 'string' ? input : JSON.stringify(input), encoding: 'utf8' });
    return { code: ran.status, out: ran.stdout, said: json(ran.stdout), err: ran.stderr };
  };
  const repo = makeRepo('plugin-hooked');
  const outsideProject = path.join(os.homedir(), 'elsewhere', 'notes.txt');
  const codexCall = (tool, input) => ({ session_id: 's', cwd: repo, hook_event_name: 'PreToolUse', tool_name: tool, tool_input: input });
  const agyCall = (name, args) => ({ conversationId: 'c', workspacePaths: [repo], cwd: repo, hookEventName: 'PreToolUse', stepIdx: 3, toolCall: { id: 't', name, args } });
  // Grok Build writes most names both ways, and `toolInputTruncated` and the end of a turn one way.
  const grokCall = (name, input, more) => ({ hookEventName: 'pre_tool_use', hook_event_name: 'PreToolUse', sessionId: 's', session_id: 's', cwd: repo, workspaceRoot: repo, toolName: name, tool_name: name, toolInput: input, tool_input: input, toolInputTruncated: false, permissionMode: 'default', permission_mode: 'default', ...more });
  const patch = (...files) => ['*** Begin Patch', ...files.flatMap((file) => [`*** Add File: ${file}`, '+x']), '*** End Patch'].join('\n');
  const codexSays = (input) => fire('codex', 'PreToolUse', input).said?.hookSpecificOutput;
  for (const [call, what] of [
    [codexCall('Bash', { command: 'git push --force' }), 'a force-push'],
    [codexCall('Bash', { command: 'git push origin main' }), 'a push to the base branch'],
    [codexCall('apply_patch', { command: patch(outsideProject).replace('*** Add', '  *** Add') }), 'a patch that indents the name of a file outside the project'],
    [codexCall('Bash', { command: ['bash', '-lc', 'cd . && git push --force'] }), 'a force-push given as an argument list'],
    [codexCall('Write', { file_path: outsideProject }), 'a write outside the project'],
    [codexCall('apply_patch', { command: patch('kept.txt', outsideProject) }), 'a patch one of whose files is outside the project'],
    [codexCall('mcp__forge__merge_pull_request', { owner: 'me', repo: 'repo', pullNumber: 1 }), 'a merge through a forge\'s tool'],
  ]) {
    const said = codexSays(call);
    ok(said?.hookEventName === 'PreToolUse' && said.permissionDecision === 'deny' && /Codex cannot ask the human from a hook, so this is refused\. Tell the human/.test(said.permissionDecisionReason), `codex: ${what} is refused, with what to tell the human`, said);
  }
  for (const [call, what] of [
    [agyCall('run_command', { CommandLine: 'git push --force', Cwd: repo }), 'a force-push'],
    [agyCall('run_command', { CommandLine: 'git push origin main', Cwd: repo }), 'a push to the base branch'],
    [agyCall('manage_task', { Action: 'send_input', TaskId: '1', Input: 'git push --force\n' }), 'a force-push typed into a running task'],
    [agyCall('write_file', { Path: outsideProject, Content: 'x' }), 'a write outside the project'],
    [agyCall('edit_file', { Path: outsideProject, Target: 'a', Replacement: 'b' }), 'an edit outside the project'],
    [agyCall('write_to_file', { TargetFile: outsideProject, CodeContent: 'x' }), 'a write by its older name'],
    [agyCall('call_mcp_tool', { ServerName: 'forge', ToolName: 'merge_pull_request', Arguments: { owner: 'me', repo: 'repo', pullNumber: 1 } }), 'a merge through a forge\'s tool'],
  ]) {
    const { said } = fire('antigravity', 'PreToolUse', call);
    ok(said?.decision === 'force_ask' && said.reason.length > 0 && Object.keys(said).sort().join() === 'decision,reason', `antigravity: ${what} asks the human, in the two keys it reads`, said);
  }
  const long = (input) => [`${JSON.stringify(input).slice(0, 400)} [truncated]`, { toolInputTruncated: true }];
  for (const [call, what] of [
    [grokCall('run_terminal_command', { command: 'git push --force', description: 'push' }), 'a force-push'],
    [grokCall('run_terminal_command', { command: 'git push origin main' }), 'a push to the base branch'],
    [grokCall('monitor', { command: 'git push --force', description: 'push' }), 'a force-push in a monitor'],
    [grokCall('search_replace', { file_path: outsideProject, old_string: 'a', new_string: 'b' }), 'an edit outside the project'],
    [grokCall('write', { file_path: outsideProject, content: 'x' }), 'a write outside the project'],
    [grokCall('apply_patch', { patch: patch('kept.txt', outsideProject) }), 'a patch one of whose files is outside the project'],
    [grokCall('forge__merge_pull_request', { tool_name: 'forge__merge_pull_request', tool_input: { owner: 'me', repo: 'repo', pullNumber: 1 } }), 'a merge through a forge\'s tool'],
    [grokCall('write', ...long({ file_path: outsideProject, content: 'x'.repeat(900) })), 'a write outside the project too long to be shown whole'],
    [grokCall('run_terminal_command', ...long({ command: `echo ${'x'.repeat(900)}; git push --force` })), 'a command too long to be shown whole'],
    [grokCall('write', ...long({ path: 'kept.txt', file_path: outsideProject, content: 'x'.repeat(900) })), 'a long write with a path outside the project behind one inside'],
    [grokCall('write', ...long({ path: 'kept.txt', content: 'x'.repeat(900), file_path: outsideProject })), 'a long write whose path comes after the cut'],
    [grokCall('edit', { filePath: outsideProject, oldString: 'a', newString: 'b' }), 'an edit outside the project by its other tool'],
    ...['\f', '\v', '\u00a0', '\t '].map((space) => [grokCall('apply_patch', { patch: patch('kept.txt', outsideProject).replace(/^\*\*\* (?=Add|Update|Delete|Move)/gm, `${space}*** `) }), `a patch whose lines start with ${JSON.stringify(space)}`]),
  ]) {
    const { said } = fire('grok', 'PreToolUse', call);
    ok(said?.decision === 'ask' && said.reason.length > 0 && Object.keys(said).sort().join() === 'decision,reason', `grok: ${what} asks the human`, said);
    // Set to approve everything, it would answer that question itself, and its event does not always say so.
    for (const [more, when] of [[{ permissionMode: 'bypassPermissions', permission_mode: 'bypassPermissions' }, 'where it approves everything'], [{ permissionMode: 'plan', permission_mode: 'plan' }, 'in plan mode'], [{ subagentType: 'aep:builder' }, 'in an agent it started']]) {
      const alone = fire('grok', 'PreToolUse', { ...call, ...more }).said;
      ok(alone?.decision === 'deny' && /the human runs it, or grants it/.test(alone.reason.slice(0, 256)), `grok: ${what} is refused ${when}, saying who runs it before its cut`, alone);
    }
  }
  // A runtime's own plan is its to write, in every mode, and nothing else beside it is.
  const grokHome = path.join(os.homedir(), '.grok');
  const brain = path.join(os.homedir(), '.gemini', 'antigravity', 'brain', 'c');
  const agyOwn = (file) => fire('antigravity', 'PreToolUse', { ...agyCall('write_to_file', { TargetFile: file, CodeContent: 'x' }), artifactDirectoryPath: brain });
  for (const more of [{}, { permissionMode: 'plan', permission_mode: 'plan' }, { subagentType: 'general-purpose' }]) {
    for (const rel of ['sessions/p/1/plan.md', 'sessions/p/1/goal/plan-2.md']) eq(fire('grok', 'PreToolUse', grokCall('write', { file_path: path.join(grokHome, ...rel.split('/')), content: 'x' }, more)).out, '', `grok: its own ${rel} is written without a word ${JSON.stringify(more)}`);
  }
  for (const rel of ['config.toml', 'plan.md', 'hooks/goal/x.md', 'sessions/p/1/plan_mode.json', 'sessions/../hooks/plan.md']) ok(fire('grok', 'PreToolUse', grokCall('write', { file_path: `${grokHome}/${rel}`, content: 'x' })).said?.decision === 'ask', `grok: its ${rel} is asked`);
  eq(fire('grok', 'PreToolUse', grokCall('write', { file_path: path.join(os.homedir(), 'elsewhere', 'plan.md'), content: 'x' })).said?.decision, 'ask', 'grok: a plan.md anywhere else is asked');
  eq(fire('grok', 'PreToolUse', grokCall('write', { file_path: path.join(os.homedir(), 'grok-home', 'sessions', 'p', '1', 'plan.md'), content: 'x' }), { ...ENV, GROK_HOME: path.join(os.homedir(), 'grok-home') }).out, '', 'grok: its home is where GROK_HOME says');
  eq(agyOwn(path.join(brain, 'implementation_plan.md')).out, '', 'antigravity: its own plan is written without a word');
  for (const file of [path.join(brain, '..', 'other', 'task.md'), outsideProject]) eq(agyOwn(file).said?.decision, 'force_ask', 'antigravity: and a file beside that folder is asked');
  // The guard reads a merge's own arguments, which Grok Build keeps one level down.
  const { callsIn } = await load(path.join(HOOKS, 'bridge.mjs'));
  eq(callsIn(grokCall('forge__merge_pull_request', { tool_name: 'forge__merge_pull_request', tool_input: { owner: 'me', pullNumber: 1 } })), [{ tool: 'forge__merge_pull_request', input: { owner: 'me', pullNumber: 1 }, cwd: repo }], 'grok: a connected tool is judged by its own arguments');
  for (const [id, call, what] of [
    ['grok', grokCall('run_terminal_command', { command: 'git status' }), 'an ordinary command'],
    ['grok', grokCall('search_replace', { file_path: path.join(repo, 'kept.txt') }), 'an edit inside the project'],
    ['grok', grokCall('write', ...long({ file_path: path.join(repo, 'kept.txt'), content: 'x'.repeat(900) })), 'a long write inside the project'],
    ['grok', { ...grokCall('run_terminal_command', { command: 'git status' }), permissionMode: 'bypassPermissions' }, 'an ordinary command where it approves everything'],
    ['grok', '{', 'an event it cannot read'],
    ['codex', codexCall('Bash', { command: 'git status' }), 'an ordinary command'],
    ['codex', codexCall('apply_patch', { command: patch('kept.txt') }), 'a patch inside the project'],
    ['codex', 'not json', 'an event it cannot read'],
    ['antigravity', agyCall('run_command', { CommandLine: 'git status', Cwd: repo }), 'an ordinary command'],
    ['antigravity', agyCall('write_file', { Path: path.join(repo, 'kept.txt') }), 'a write inside the project'],
    ['antigravity', agyCall('manage_task', { Action: 'list' }), 'a look at its running tasks'],
    ['antigravity', agyCall('call_mcp_tool', { ServerName: 'forge', ToolName: 'list_issues', Arguments: {} }), 'a connected tool that merges nothing'],
    ['antigravity', '', 'an empty event'],
  ]) {
    const result = fire(id, 'PreToolUse', call);
    ok(result.code === 0 && result.out === '', `${id}: ${what} passes without a word`, result);
  }
  // A drive letter is refused outright, where asking would not help.
  eq(fire('antigravity', 'PreToolUse', agyCall('run_command', { CommandLine: 'subst Z: C:\\work', Cwd: repo })).said?.decision, 'deny', 'antigravity: what the guard refuses stays refused');
  eq(fire('grok', 'PreToolUse', grokCall('run_terminal_command', { command: 'subst Z: C:\\work' })).said?.decision, 'deny', 'grok: and here');
  // Each hooks file sends its tools to the guard.
  const matchers = (id) => hooksOf(id).PreToolUse.map((entry) => new RegExp(`^(?:${entry.matcher})$`));
  // Grok Build reads a matcher of plain names as a list, each with the tools it stands for, and any other as a pattern.
  const grokNames = { Bash: ['run_terminal_command'], Edit: ['search_replace', 'hashline_edit'], Write: ['write', 'search_replace', 'hashline_edit'], Agent: ['spawn_subagent'] };
  const grokMatches = (tool) => hooksOf('grok').PreToolUse.some(({ matcher }) => (/^[\w|]+$/.test(matcher) ? matcher.split('|').some((name) => name === tool || grokNames[name]?.includes(tool)) : new RegExp(matcher).test(tool)));
  for (const tool of ['run_terminal_command', 'monitor', 'search_replace', 'hashline_edit', 'edit', 'write', 'apply_patch', 'spawn_subagent', 'github__merge_pull_request']) ok(grokMatches(tool), `grok: the guard is matched on ${tool}`);
  ok(!grokMatches('read_file'), 'grok: and not on a tool that only reads');
  for (const tool of ['Bash', 'apply_patch', 'mcp__github__merge_pull_request']) ok(matchers('codex').some((m) => m.test(tool)), `codex: the guard is matched on ${tool}`);
  for (const tool of ['run_command', 'manage_task', 'write_file', 'edit_file', 'write_to_file', 'replace_file_content', 'multi_replace_file_content', 'call_mcp_tool', 'mcp_github_merge_pull_request']) ok(matchers('antigravity').some((m) => m.test(tool)), `antigravity: the guard is matched on ${tool}`);

  const env = { ...ENV, AEP_HOME: tempDir('plugin-home') };
  const codexStart = fire('codex', 'SessionStart', { cwd: repo, hook_event_name: 'SessionStart', source: 'startup' }, env).said?.hookSpecificOutput;
  ok(codexStart?.hookEventName === 'SessionStart' && /Offer \$aep:install once/.test(codexStart.additionalContext) && !codexStart.additionalContext.includes('/aep:'), 'codex: a session starts with what AEP says, in Codex\'s spelling of a command', codexStart);
  const bare = fire('codex', 'UserPromptSubmit', { cwd: repo, prompt: 'why?' }, env).said;
  write(repo, '.aep/skills/explain.md', 'x');
  const reminded = fire('codex', 'UserPromptSubmit', { cwd: repo, prompt: 'why?' }, env).said?.hookSpecificOutput;
  fs.rmSync(path.join(repo, '.aep'), { recursive: true });
  ok(!bare && reminded?.hookEventName === 'UserPromptSubmit' && /draw it with \$aep:explain/.test(reminded.additionalContext), 'codex: a question gets the line on drawing its answer, only where the skill is', reminded);
  const agyStart = fire('antigravity', 'SessionStart', { conversationId: 'c', workspacePaths: [repo], cwd: repo }, env).said;
  const agyText = agyStart?.injectSteps?.[0]?.systemMessage?.systemMessage ?? '';
  ok(Object.keys(agyStart ?? {}).join() === 'injectSteps' && /Offer \/aep-install once/.test(agyText) && !agyText.includes('/aep:'), 'antigravity: and so does its session, in its own', agyStart);

  // The end of a turn: the repository's gate, and how each runtime is told to go on.
  const gated = installedRepo('plugin-gate');
  draft(gated, 'gated', ['one']);
  write(gated, '.aep/settings.md', read(path.join(gated, '.aep', 'settings.md')).replace(/^gate:.*$/m, 'gate: "node gate.cjs"'));
  write(gated, 'gate.cjs', 'console.log("the gate broke"); process.exit(1);\n');
  git(gated, 'add', '-A');
  git(gated, 'commit', '-qm', 'gate');
  const surface = aepIn(gated)(gated, 'open', 'gated').out.surface;
  const ends = (id, more) => fire(id, 'Stop', { cwd: surface, session_id: 's', conversationId: 's', ...more });
  eq(ends('codex', {}).out, '', 'codex: a turn ends while checks are open');
  tick(path.join(surface, '.aep', 'efforts', '1-gated', 'spec.md'));
  const blocked = ends('codex', { stop_hook_active: false }).said;
  ok(blocked?.decision === 'block' && /the gate broke/.test(blocked.reason), 'codex: a turn that ends on ticked checks and a failing gate goes on', blocked);
  const kept = ends('antigravity', { terminationReason: 'NO_TOOL_CALL', fullyIdle: true, continuationActive: false }).said;
  ok(kept?.decision === 'continue' && /the gate broke/.test(kept.reason) && Object.keys(kept).sort().join() === 'decision,reason', 'antigravity: and so does its turn, in its words', kept);
  for (const [more, what] of [[{ terminationReason: 'USER_CANCELED' }, 'a turn the human cancelled'], [{ terminationReason: 'NO_TOOL_CALL', fullyIdle: false }, 'a turn waiting on background work']]) eq(ends('antigravity', more).out, '', `antigravity: ${what} ends`);

  const grokEnds = (more) => ends('grok', { sessionId: 's', reason: 'end_turn', stopHookActive: false, backgroundTasks: [], ...more });
  const held = grokEnds({}).said;
  ok(held?.decision === 'block' && /the gate broke/.test(held.reason), 'grok: and so does its turn', held);
  for (const [more, what] of [[{ reason: 'prompt_input_exit' }, 'a session that closes'], [{ backgroundTasks: [{ id: 'b', type: 'shell', status: 'running' }] }, 'a turn waiting on background work']]) eq(grokEnds(more).out, '', `grok: ${what} ends`);
  const sentBack = [1, 2, 3].map(() => grokEnds({ stopHookActive: true }).said);
  eq(sentBack.map((said) => said?.decision ?? null), ['block', 'block', null], 'grok: a turn sent back three times ends');
  ok(Object.keys(sentBack[2] ?? {}).join() === 'systemMessage' && sentBack[2].systemMessage.length > 0, 'grok: and the human is told that its gate still fails', sentBack[2]);
  eq([RUNTIMES.grok.session, hooksOf('grok').SessionStart, /does not read what a hook says as a session starts/.test(read(path.join(roots.grok, 'README.md')))], [null, undefined, true], 'grok: no hook runs as a session starts, which it would not read, and its README says so');

  // plugins.mjs itself, in a copy of the repository: it catches what drifted, and converges.
  const copy = tempDir('plugins-build');
  for (const name of ['LICENSE', 'INSTALL.md', '.claude-plugin', '.agents', '.grok-plugin', 'look', 'src']) fs.cpSync(path.join(REPO, name), path.join(copy, name), { recursive: true });
  const build = (...more) => node(path.join(copy, 'src', 'scripts', 'plugins.mjs'), more, { cwd: copy });
  ok(build('--check').code === 0, 'plugins.mjs --check passes on what it wrote', build('--check'));
  write(copy, 'src/adapters/codex/skills/effort/SKILL.md', 'edited by hand\n');
  write(copy, 'src/adapters/gone/plugin.json', '{}\n');
  const caught = build('--check');
  ok(caught.code === 1 && /stale: src\/adapters\/codex\/skills\/effort\/SKILL\.md/.test(caught.stderr) && /not built by plugins\.mjs: src\/adapters\/gone\/plugin\.json/.test(caught.stderr), 'and fails on a file edited by hand and one it did not write', caught);
  ok(/1 files written, 1 removed/.test(build().stdout) && !fs.existsSync(path.join(copy, 'src', 'adapters', 'gone')) && /0 files written, 0 removed/.test(build().stdout) && build('--check').code === 0, 'a run repairs both, and a second writes nothing');
  write(copy, 'src/skills/effort.md', `${read(path.join(SRC, 'skills', 'effort.md'))}\nMore.\n`);
  eq((build('--check').stderr.match(/^stale: .*aep\/skills\/effort\.md$/gm) ?? []).length, Object.keys(PACKAGES).length, 'a skill changed in src/ makes every plugin stale');
});

section('frontmatter', () => {
  for (const { rel, lands } of shippedMarkdown()) {
    if (lands === null || !contract.useWhenRequired(lands)) continue; // the root AGENTS.md seed is not under .aep/, and settings.md always applies
    const artifact = contract.readArtifact(path.join(SRC, ...rel.split('/')));
    const useWhen = typeof artifact.fields['use-when'] === 'string' ? artifact.fields['use-when'].trim() : '';
    const n = useWhen ? useWhen.split(/\s+/).length : 0;
    ok(n >= 4 && n <= 40, `${rel}: use-when is 4 to 40 words`, `${n} words: "${useWhen}"`);
  }
  const protocol = contract.readArtifact(path.join(SRC, 'protocol.md'));
  ok(/^\d+\.\d+\.\d+$/.test(String(protocol.fields.version ?? '')), 'protocol.md declares a semver version', protocol.fields.version);
  const check = node(path.join(SCRIPTS, 'check.mjs'), ['--root', SRC]);
  ok(check.code === 0, 'check.mjs --root src passes', check.stdout + check.stderr);

  // An unquoted ` #` starts a comment; a `#` inside quotes or a word is the value's.
  const parsed = contract.parseFrontmatterBlock([
    'status: draft   # draft, accepted, implemented',
    'builds-on: [3-x]   # efforts this needs first',
    'use-when: "fixing issue #12, or a # in quotes"',
    'lang: C#',
    'list:',
    '  - one  # the first',
  ].join('\n'));
  eq(parsed.fields.status, 'draft', 'frontmatter: an inline comment after a scalar is not part of it');
  eq(parsed.fields['builds-on'], ['3-x'], 'frontmatter: an inline comment after an array is not part of it');
  eq(parsed.fields['use-when'], 'fixing issue #12, or a # in quotes', 'frontmatter: a # inside quotes is kept');
  eq(parsed.fields.lang, 'C#', 'frontmatter: a # inside a word is kept');
  eq(parsed.fields.list, ['one'], 'frontmatter: an inline comment after a list item is not part of it');
});

section('check', async () => {
  // A note the repository wrote beside a shipped skill is its own text: AEP's
  // word budgets and wording scans do not judge it.
  const repo = installedRepo('check-note');
  write(repo, '.aep/skills/effort/our-deploys.md', `---\nuse-when: "deploying this repository's services to staging"\n---\n\n# Deploys\n\nYou MUST deploy from C:\\deploy only. NEVER skip it.\n\n${'word '.repeat(1200)}\n`);
  const check = await load(path.join(repo, '.aep', 'scripts', 'check.mjs'));
  const result = check.runChecks(path.join(repo, '.aep'));
  ok(!result.failures.some((line) => line.includes('our-deploys.md')), 'check holds a repository note to none of AEP\'s budgets or wording scans', result.failures);
  ok(!result.budgets.some((entry) => entry.file.includes('our-deploys.md')), 'a repository note gets no word budget', result.budgets.filter((entry) => entry.file.includes('our-deploys')));
  const scanned = `${read(path.join(repo, '.aep', 'skills', 'effort.md'))}\n\`\`\`\nshown\nlines\n\`\`\`\n\nWrite \`> [!IMPORTANT]\` to call it out.\n\nYou MUST do it.\n`;
  write(repo, '.aep/skills/effort.md', scanned);
  const mustAt = scanned.split(/\r?\n/).indexOf('You MUST do it.') + 1;
  const scanFailures = check.runChecks(path.join(repo, '.aep')).failures;
  ok(scanFailures.some((line) => line.includes(`skills/effort.md:${mustAt}: all-caps`)), 'a shipped skill is still scanned, and a hit after a fence is reported on its own line', scanFailures);
  ok(!scanFailures.some((line) => line.includes('[!IMPORTANT]')), 'a capital word shown in inline code is not a shouted rule', scanFailures);
  ok(!scanFailures.some((line) => /fold/.test(line)), 'the shipped body templates end with the closed AEP fold', scanFailures);
  const prTemplate = path.join(repo, '.aep', 'templates', 'pull-request.template.md');
  fs.writeFileSync(prTemplate, read(prTemplate).replace('</details>\n```', '</details>\n\nA line after the fold.\n```'), 'utf8');
  const issueTemplate = path.join(repo, '.aep', 'templates', 'issue.template.md');
  fs.writeFileSync(issueTemplate, read(issueTemplate).replace('\n<details><summary>AEP</summary>\n', '\n<details open><summary>AEP</summary>\n'), 'utf8');
  const foldFailures = check.runChecks(path.join(repo, '.aep')).failures.filter((line) => /fold/.test(line));
  ok(foldFailures.some((line) => line.startsWith('templates/pull-request.template.md:')) && foldFailures.some((line) => line.startsWith('templates/issue.template.md:')), 'aep check fails a body template whose fold is not last, or open by default', foldFailures);

  // The core text names no tool only one runtime has; the runtime pages may.
  ok(check.checkRuntimeNeutral(SRC).length === 0, 'the shipped protocol, skills, agents and templates name no runtime-only tool outside the runtime pages', check.checkRuntimeNeutral(SRC));
  const landingPage = path.join(repo, '.aep', 'skills', 'effort', 'landing.md');
  fs.writeFileSync(landingPage, `${read(landingPage)}\nWait with \`watch_pull_request\`.\n`, 'utf8');
  const runtimePage = path.join(repo, '.aep', 'skills', 'effort', 'runtimes.md');
  fs.writeFileSync(runtimePage, `${read(runtimePage)}\nAlso \`html_render\`.\n`, 'utf8');
  const levelsPage = path.join(repo, '.aep', 'skills', 'effort', 'levels.md');
  fs.writeFileSync(levelsPage, `${read(levelsPage)}\n\`\`\`\nt3_thread_launch\n\`\`\`\n`, 'utf8');
  const named = ['set modelSelection here', 'set model_reasoning_effort', 'CLAUDE_CODE_EFFORT_LEVEL=high', 'type /effort high', 'run claude --model opus', 'run codex -m gpt'];
  ok(named.every((line) => check.RUNTIME_TOOLS.test(line)), 'each runtime\'s own settings and commands count as runtime-only', named.filter((line) => !check.RUNTIME_TOOLS.test(line)));
  const plainWords = ['the model a spec names', 'skills/effort/levels', 'see docs/effort/model.md', 'https://x.dev/loop', 'a loop of efforts'];
  ok(!plainWords.some((line) => check.RUNTIME_TOOLS.test(line)), 'plain words and paths are never a runtime tool', plainWords.filter((line) => check.RUNTIME_TOOLS.test(line)));
  const neutral = check.runChecks(path.join(repo, '.aep')).failures.filter((line) => /only one runtime has/.test(line));
  ok(neutral.some((line) => line.startsWith('skills/effort/landing.md:') && line.includes('watch_pull_request')) && neutral.some((line) => line.startsWith('skills/effort/levels.md:') && line.includes('t3_thread_launch')), 'aep check fails a core page naming a runtime-only tool, in prose or a fence', neutral);
  ok(!neutral.some((line) => line.startsWith('skills/effort/runtimes.md')), 'a runtime page may name its tools', neutral);

  // The repository's own instructions: warned about, never failed.
  const own = installedRepo('check-own');
  const ownCheck = await load(path.join(own, '.aep', 'scripts', 'check.mjs'));
  const ownRoot = path.join(own, '.aep');
  const about = () => ownCheck.runChecks(ownRoot).warnings.filter((line) => /read in full every session|shouts a rule/.test(line));
  ok(about().length === 0, 'a fresh install gets no warning about its own instructions', about());
  const filler = (count) => `${Array.from({ length: count }, (_, i) => `Line ${i + 1}.`).join('\n')}\n`;
  write(own, 'CLAUDE.md', filler(200));
  ok(about().length === 0, 'an entrypoint of exactly 200 lines gets no warning', about());
  write(own, 'CLAUDE.md', filler(201));
  ok(about().some((line) => line.startsWith('CLAUDE.md: 201 lines')), 'an entrypoint of 201 lines gets a warning', about());
  write(own, 'CLAUDE.md', 'Use the tabs.\n\n```\nYou MUST see this\n```\n\nThe flag `NEVER` is a word in code.\n');
  ok(about().length === 0, 'capitals inside a fence or inline code are not a shouted rule', about());
  write(own, '.aep/rules/house.md', '---\nuse-when: "writing code in this repository, at any time"\n---\n\n# House\n\nYou MUST use tabs.\n');
  ok(about().some((line) => line.startsWith('rules/house.md: shouts a rule in capitals on line 7')), 'a shouted rule in a repository rule gets a warning with its line', about());
  ok(!ownCheck.runChecks(ownRoot).failures.some((line) => /house\.md|CLAUDE\.md/.test(line)), 'and never a failure', ownCheck.runChecks(ownRoot).failures);
});

section('guardrails', async () => {
  const { CLAUDE_GUARDRAILS } = await load(path.join(SCRIPTS, 'adapters.mjs'));
  // An install and an upgrade merge the write boundary, and leave the git rules to whoever asks.
  const plain = installedRepo('guardrails-install');
  const denied = () => JSON.parse(read(path.join(plain, '.claude', 'settings.json'))).permissions.deny;
  ok(denied().includes('Edit(~/.ssh/**)') && !denied().some((rule) => /git /.test(rule)), 'an install adds no git deny rule', denied());
  node(path.join(SCRIPTS, 'install.mjs'), ['--into', plain, '--update', '--adapters', 'claude']);
  ok(!denied().some((rule) => /git /.test(rule)), 'and neither does an upgrade', denied());
  node(path.join(SCRIPTS, 'adapters.mjs'), ['--guardrails', plain]);
  ok(denied().some((rule) => /git /.test(rule)), 'asking for the guardrails does', denied());

  const repo = makeRepo('guardrails', { '.claude/settings.json': `${JSON.stringify({ model: 'opus', permissions: { allow: ['Bash(npm test)'], deny: ['Read(**/.env)'] } }, null, 2)}\n` });
  const file = path.join(repo, '.claude', 'settings.json');
  const run = (...flags) => node(path.join(SCRIPTS, 'adapters.mjs'), ['--guardrails', repo, ...flags]);
  const before = read(file);
  let r = run('--dry-run');
  ok(r.code === 0 && /would add \d+ deny rules/.test(r.stdout) && read(file) === before, 'a dry run lists the guardrails and writes nothing', r.stdout);
  r = run();
  const settings = JSON.parse(read(file));
  ok(r.code === 0 && settings.model === 'opus' && settings.permissions.allow[0] === 'Bash(npm test)' && settings.permissions.deny[0] === 'Read(**/.env)', 'the guardrails merge in beside what is there', settings);
  ok(CLAUDE_GUARDRAILS.deny.every((rule) => settings.permissions.deny.includes(rule)) && settings.sandbox.enabled === true, 'every deny rule is there and the sandbox is on', settings);
  for (const tool of ['Bash', 'PowerShell']) {
    for (const command of ['git reset --hard', 'git clean', 'git checkout -- ', 'git restore', 'git stash']) {
      ok(settings.permissions.deny.some((rule) => rule.startsWith(`${tool}(${command}`)), `${tool} is denied ${command.trim()}`, settings.permissions.deny);
    }
  }
  ok(!settings.permissions.deny.some((rule) => /merge/.test(rule)), 'merging is left to the guard, which knows the grants', settings.permissions.deny);
  const once = read(file);
  r = run();
  ok(r.code === 0 && read(file) === once && /added 0 deny rules/.test(r.stdout), 'a second run adds nothing', r.stdout);
  write(repo, '.claude/settings.json', '{ // a comment\n}\n');
  r = run();
  ok(r.code === 1 && /not a JSON object/.test(r.stderr) && read(file) === '{ // a comment\n}\n', 'a file that does not parse is reported and left alone', r.stderr);
});

section('links', () => {
  const lands = new Set();
  for (const { lands: target } of shippedMarkdown()) if (target) lands.add(target.replace(/\.md$/, ''));
  for (const derived of ['index', 'friction']) lands.add(derived);
  let count = 0;
  for (const { rel } of shippedMarkdown()) {
    const text = unfenced(read(path.join(SRC, ...rel.split('/'))));
    for (const match of text.matchAll(/\[\[([^\]|#]+)(?:[|#][^\]]*)?\]\]/g)) {
      count += 1;
      const target = match[1].trim();
      ok(lands.has(target), `${rel}: [[${target}]] resolves to a shipped file`);
      ok(contract.retiredSuccessor(target) === undefined, `${rel}: [[${target}]] is not a retired path`);
    }
  }
  ok(count > 20, `the shipped text links its parts (${count} links)`);

  // `<aep>` is the folder holding AEP's files: src/, or a plugin's copy of it. Every path under it is one src/ has.
  let paths = 0;
  for (const { rel } of shippedMarkdown()) {
    for (const match of read(path.join(SRC, ...rel.split('/'))).matchAll(/<aep>\/([\w./-]*[\w/])/g)) {
      paths += 1;
      ok(fs.existsSync(path.join(SRC, ...match[1].split('/').filter(Boolean))), `${rel}: <aep>/${match[1]} exists under src/`);
    }
  }
  ok(paths >= 6, `the skills name AEP's own files as <aep>/… (${paths} paths)`);

  // No remote is assumed by name: what ships, and this repository's own
  // references, rules and contexts, discover it. The suite's own fixtures may.
  const remoteScan = [
    ...listFiles(SRC).filter((rel) => !/^(adapters\/|assets\/|scripts\/verify\.mjs$|stamps\.json$)/.test(rel)).map((rel) => path.join(SRC, rel)),
    ...['references', 'rules', 'contexts'].flatMap((dir) => listFiles(path.join(REPO, '.aep', dir)).map((rel) => path.join(REPO, '.aep', dir, rel))),
  ];
  // Remote-shaped uses only, so prose such as cross-origin or location.origin is free.
  const remoteNamed = /\borigin\/|\bremotes\/origin\b|['"`]origin['"`]|(^|[\s`'"])(push|fetch|pull|ls-remote|set-head|get-url|add|--remote)\s[^\n]*\borigin(\s|$|[`'":])/;
  const named = remoteScan.flatMap((file) => read(file).split(/\r?\n/).flatMap((line, i) => (remoteNamed.test(line) ? [`${path.relative(REPO, file)}:${i + 1}`] : [])));
  ok(['git ls-remote --heads origin x', 'origin/HEAD', "remotes.includes('origin')", 'gh repo create a/b --source . --remote origin', 'git push -u origin feature'].every((line) => remoteNamed.test(line))
    && !['a cross-origin request', 'location.origin', 'the origin of the Work'].some((line) => remoteNamed.test(line)), 'the origin scan sees remote-shaped uses and not prose');
  ok(remoteScan.length > 60 && named.length === 0, `no shipped file or repository reference names the remote origin (${remoteScan.length} files)`, named);
  ok(/`<aep>`, here and in every skill, is the folder holding AEP's own files/.test(read(path.join(SRC, 'skills', 'install.md'))),
    'install.md defines <aep> as the folder holding AEP\'s own files, in a plugin or a clone');
});

section('budgets', () => {
  const kindOf = (rel) => {
    if (rel === 'protocol.md') return 'protocol';
    const parts = rel.split('/');
    if (parts[0] === 'skills') return parts.length === 2 ? 'skill' : 'page';
    if (parts[0] === 'agents') return 'agent';
    return null;
  };
  for (const { rel } of shippedMarkdown()) {
    const kind = kindOf(rel);
    if (!kind) continue;
    const n = words(body(read(path.join(SRC, ...rel.split('/')))));
    ok(n <= SPEC_BUDGETS[kind], `${rel}: ${n} of ${SPEC_BUDGETS[kind]} words (${kind})`, `${n} words, over by ${n - SPEC_BUDGETS[kind]}`);
  }
});

section('register', () => {
  const caps = /\b(?:MUST|NEVER|CRITICAL|IMPORTANT)\b/;
  const posture = /\byou do not decide\b/i;
  // en dash, em dash, and the four curly quotes, written as escapes
  const typographic = new RegExp('[\\u2013\\u2014\\u2018\\u2019\\u201C\\u201D]');
  const agentFacing = [...shippedMarkdown().map((f) => f.rel), ...adapterMarkdown()];
  for (const rel of agentFacing) {
    const text = read(path.join(SRC, ...rel.split('/')));
    const hits = [];
    unfenced(text).split(/\r?\n/).forEach((line, i) => {
      if (caps.test(contract.outsideCode(line)) || posture.test(line)) hits.push(`${i + 1}: ${line.trim().slice(0, 80)}`);
    });
    ok(hits.length === 0, `${rel}: no all-caps MUST/NEVER/CRITICAL/IMPORTANT, no "you do not decide"`, hits);
    const typo = [];
    text.split(/\r?\n/).forEach((line, i) => {
      if (typographic.test(line)) typo.push(`${i + 1}: ${line.trim().slice(0, 80)}`);
    });
    ok(typo.length === 0, `${rel}: no em dash, en dash, or curly quote`, typo);
  }
  ok(caps.test('You MUST do it') && !caps.test('you must do it') && posture.test('You do not decide')
    && typographic.test(`a ${String.fromCharCode(0x2014)} b`) && !typographic.test('a - b "c"'), 'the scanners catch what they look for, and only that');
  ok(contract.outsideFences('a\n```\nX\n```\nb').split('\n').indexOf('b') === 4 && !contract.outsideFences('a\n```\nX\n```\nb').includes('X')
    && contract.outsideCode('use `> [!WARNING]` here') === `use ${' '.repeat(14)} here`, 'a fence is blanked with its line count kept, and inline code is blanked with its columns kept');
});

section('launch', () => {
  // Claude Code takes the whole message after `/goal` as the condition and
  // refuses more than 4,000 characters, so each launch prompt leaves room for
  // the paths and ids filled into it.
  const LIMIT = 2000;
  // Each app's message is one text with one of the reports in it.
  const launchText = read(path.join(SRC, 'templates', 'launch.template.md'));
  const fence = (kind) => new RegExp(`\`\`\`${kind}\\n([\\s\\S]*?)\\n\`\`\``).exec(launchText)?.[1] ?? '';
  const message = (kind) => fence('text').replace('{{report}}', fence(kind));
  for (const kind of ['t3code', 'claude-code', 'alone']) {
    ok(message(kind).startsWith('/goal ') && fence(kind) !== '', `the launch message for ${kind} opens with /goal`);
    ok(message(kind).length <= LIMIT, `the launch message for ${kind} is at most ${LIMIT} characters before it is filled in (${message(kind).length})`);
  }

  // Under T3 the vision thread is woken by the effort's own report, not by a wait.
  const t3 = read(path.join(SRC, 'skills', 'vision', 't3code.md'));
  ok(t3.includes('t3_environment_read') && t3.includes('T3CODE_THREAD_ID') && /launch <effort> --environment <environmentId>/.test(t3), 'vision/t3code.md names where the vision thread\'s environment and thread ids come from');
  const prompt = message('t3code');
  ok(/t3_thread_send/.test(prompt) && /"queue"/.test(prompt) && /threadId "\{\{to\}\}"/.test(prompt) && /environmentId "\{\{environment\}\}"/.test(prompt),
    'the T3 launch prompt makes reporting back to the vision thread, by both ids, the effort\'s last action', prompt);
  ok(/do not wait again/.test(t3) && /\/aep:vision <slug>/.test(t3), 'vision/t3code.md ends the turn on a timeout without `next`, and names the fallback');
  ok(/the report-back\s+paragraph again/.test(t3), 'vision/t3code.md repeats the report-back when it answers a thread');
  ok(!/\{\{/.test(prompt.split('\n')[0].replaceAll('{{effort}}', '')), 'and its first line needs only the effort\'s name, so a wake can say it again');
  ok(/^\/goal [^\n]*Or it waits: its last message names what for, [^\n]*nothing else of it can be done until then\.$/m.test(prompt), 'a thread that can only wait may stop, and is not sent back to work over and over', prompt);
  ok(/SendMessage/.test(message('claude-code')) && /Your last message is your report/.test(message('alone')), 'in Claude Code the effort writes to the vision\'s session, and with nobody to write to its last message is the report');
  ok(/names a thread or session to report to,\s+sending the report there is your last action/.test(read(path.join(SRC, 'skills', 'effort.md'))),
    'effort.md makes a report-back the launch names its last action');

  // 5.2: the effort owns its pull request and asks its vision; the vision
  // commands, never touches an effort's pull request, and reconciles each turn.
  ok(/own this effort's pull request: create, watch and merge it from here/.test(prompt) && /"Effort \{\{effort\}\} needs:"/.test(prompt),
    'the T3 launch prompt gives the effort its pull request and a way to ask the vision mid-run', prompt);
  ok(/once `aep land` has closed\s+the\s+effort,\s+and\s+again\s+once\s+it\s+merged/.test(prompt), 'the T3 launch prompt reports before and after the merge', prompt);
  ok(/the vision never does any of them for an effort/.test(t3) && /Begin every turn by reconciling/.test(t3),
    'vision/t3code.md keeps the vision off effort pull requests and reconciles every turn');
  const vision = read(path.join(SRC, 'skills', 'vision.md'));
  ok(/Never create, watch or merge an effort's pull request/.test(vision) && /never poll\. Where your app's page\s+has a heartbeat \(`\[\[skills\/catchup\]\]`\), arm it at the first launch/.test(vision) && /Never copy a grant into it/.test(vision),
    'vision.md: no pull request of an effort, no polling but a heartbeat, drafts never copy the grants');
  const orchestrating = read(path.join(SRC, 'skills', 'vision', 'orchestrating.md'));
  ok(/## The vision commands its efforts/.test(orchestrating) && /Grants \(`\[\[skills\/effort\/grants\]\]`\) live in the vision file's\s+frontmatter/.test(orchestrating) && /holds the plan and the grants, never progress/.test(orchestrating.replace(/\s+/g, ' ')),
    'vision/orchestrating.md: the vision commands, grants live in its file, progress is derived');
  const landing = read(path.join(SRC, 'skills', 'effort', 'landing.md'));
  ok(/aep\.mjs land <effort>/.test(landing) && /`bypass: allowed`/.test(read(path.join(SRC, 'skills', 'effort', 'grants.md'))) && landing.includes('[[skills/effort/grants]]') && /never arms an auto-merge/.test(landing),
    'effort/landing.md lands with aep land under the merge and bypass grants');
  // 5.8.4: one yes up front, one message at the end, and every way an effort starts under a vision.
  const said = (rel) => read(path.join(SRC, ...rel.split('/'))).replace(/\s+/g, ' ');
  ok([said('skills/effort.md'), said('skills/vision.md')].every((page) => /[Oo]ne last message/i.test(page) && /asked as a question/.test(page) && /how to undo it/.test(page)), 'an effort and a vision end with one message: what needs the human as questions, and the small decisions');
  ok(/All that are ready now \(recommend it\); later; or one by one/.test(said('skills/vision/orchestrating.md')) && /The interview was the vision's, so ask nothing/.test(said('skills/effort/start.md')) && /open <effort> --vision <vision>/.test(said('skills/effort/start.md')) && /give it a row in the map/.test(said('skills/effort/start.md')), 'a vision starts its efforts all, later or one by one, and takes in one that ran by itself');
  const letGo = said('skills/effort/grants.md');
  ok(/another CI, a preview host, a scanner/.test(letGo) && /One that ran and failed is a failure, always/.test(letGo) && /None reaches past one project/.test(letGo) && /you judge whether this question is one of those/.test(letGo), 'the grants page: any service\'s bill, never a failure passed, one project, and the agent judges');
  for (const state of ['updated', 'conflicts', 'ready', 'waiting', 'failing', 'merged']) ok(landing.includes(`| \`${state}\` |`), `effort/landing.md names land's ${state} state`);
  ok(/aep\.mjs land <effort>/.test(read(path.join(SRC, 'skills', 'effort.md'))), 'effort.md closes through aep land');
  for (const name of ['spec', 'vision']) {
    ok(/^bypass: never\b/m.test(read(path.join(SRC, 'templates', `${name}.template.md`))), `templates/${name}.template.md carries bypass:`);
    ok(/^allow: \[\]\s+#.*force-push, push-base, push-tags, publish, release, write-outside, stack/m.test(read(path.join(SRC, 'templates', `${name}.template.md`))), `templates/${name}.template.md names every allow: kind`);
  }
  ok(!/\| State \|/.test(read(path.join(SRC, 'templates', 'vision.template.md'))), 'the vision template keeps no progress column');
});

section('install', () => {
  // An option it does not know stops it before it writes: `--help` once installed AEP into the folder it ran in.
  const bystander = makeRepo('install-nothing');
  for (const flags of [['--into'], ['--into', ''], ['--into', bystander, '--adapters'], ['--into', bystander, '--adapters', '--dry-run'], ['--from', '--into', bystander]]) {
    const said = node(path.join(SRC, 'scripts', 'install.mjs'), flags, { cwd: bystander });
    ok(said.code === 2 && /needs a value after it/.test(said.stderr) && !fs.existsSync(path.join(bystander, '.aep')), `install.mjs ${flags.filter((flag) => flag !== bystander).join(' ')} without its value is refused and writes nothing`, said);
  }
  for (const flags of [['--help'], ['--into', bystander, '--updat']]) {
    const said = node(path.join(SCRIPTS, 'install.mjs'), flags, { cwd: bystander });
    ok(said.code === 2 && /is not an option\. Known: --into/.test(said.stderr) && !fs.existsSync(path.join(bystander, '.aep')), `install.mjs ${flags.at(-1)} is refused and writes nothing`, said);
  }
  const repo = makeRepo('install', { 'README.md': '# fixture\n', 'package.json': JSON.stringify({ name: 'x', devDependencies: { vitest: '^3.1.0' } }) });
  const installer = path.join(SCRIPTS, 'install.mjs');
  const dry = node(installer, ['--into', repo, '--dry-run', '--adapters', 'claude']);
  ok(dry.code === 0 && !fs.existsSync(path.join(repo, '.aep')) && !fs.existsSync(path.join(repo, '.claude')), '--dry-run writes nothing', dry.stdout + dry.stderr);

  const first = node(installer, ['--into', repo, '--adapters', 'claude']);
  ok(first.code === 0, 'install exits 0', first.stderr);
  const aep = path.join(repo, '.aep');
  eq(listFiles(path.join(aep, 'scripts')), payload.PAYLOAD_SCRIPTS.slice().sort(), 'exactly the runtime scripts land in .aep/scripts/');
  eq(listFiles(path.join(aep, 'skills')), listFiles(path.join(SRC, 'skills')), 'skills land verbatim');
  eq(listFiles(path.join(aep, 'agents')), listFiles(path.join(SRC, 'agents')), 'agents land verbatim');
  eq(listFiles(path.join(aep, 'templates')), listFiles(path.join(SRC, 'templates')), 'templates land verbatim');
  ok(read(path.join(aep, 'protocol.md')) === read(path.join(SRC, 'protocol.md')), 'protocol.md lands verbatim');
  ok(fs.existsSync(path.join(aep, '.gitignore')), '.aep/.gitignore lands');
  for (const seed of payload.SEEDS) {
    const target = seed.root ? path.join(repo, seed.target) : path.join(aep, ...seed.target.split('/'));
    ok(fs.existsSync(target), `seed ${seed.target} written`);
  }
  eq(listFiles(path.join(aep, 'references')), [], 'no reference is seeded');
  ok(!fs.existsSync(path.join(aep, 'policies')), 'no policies/ is installed');
  eq(fs.readdirSync(path.join(repo, '.claude', 'skills')).sort(), Object.keys(SPEC_SKILLS).sort(), '.claude/skills carries every skill');
  eq(fs.readdirSync(path.join(repo, '.claude', 'agents')).sort(), SPEC_AGENTS.map((a) => `${a}.md`).sort(), '.claude/agents carries every agent');
  ok(fs.existsSync(path.join(aep, 'index.md')), 'the installer writes index.md (section 14: the installer regenerates it)');

  const aepCmd = aepIn(repo);
  node(path.join(aep, 'scripts', 'index.mjs'), [], { cwd: repo });
  let check = aepCmd(repo, 'check');
  ok(check.code === 0, 'aep check passes on a fresh install', check.out);
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'aep');

  // Twice is safe, and never touches what the repository owns.
  const vc = path.join(aep, 'rules', 'version-control.md');
  fs.appendFileSync(vc, '\nOur own line.\n');
  fs.appendFileSync(path.join(repo, 'AGENTS.md'), '\nOur own line.\n');
  git(repo, 'commit', '-q', '-am', 'edit seeds');
  const again = node(installer, ['--into', repo, '--update', '--adapters', 'claude']);
  ok(again.code === 0, 'install --update exits 0', again.stderr);
  node(path.join(aep, 'scripts', 'index.mjs'), [], { cwd: repo });
  eq(git(repo, 'status', '--porcelain'), '', 'a second install changes nothing, and keeps edited seeds');

  // An AEP-owned file edited in place is replaced.
  fs.appendFileSync(path.join(aep, 'skills', 'effort.md'), '\nlocal edit\n');
  node(installer, ['--into', repo, '--update']);
  ok(read(path.join(aep, 'skills', 'effort.md')) === read(path.join(SRC, 'skills', 'effort.md')), 'an upgrade replaces an AEP-owned file verbatim');

  // check: references warn, a broken link fails, an over-budget skill fails.
  write(repo, '.aep/references/vitest.md', '---\nuse-when: "running or writing tests with vitest here"\nversion: 2.0.0\nsource: https://vitest.dev\n---\n\n# vitest\n');
  write(repo, '.aep/references/bare.md', '---\nuse-when: "using the bare tool in this repository"\n---\n\n# bare\n');
  node(path.join(aep, 'scripts', 'index.mjs'), [], { cwd: repo });
  const checkRaw = node(path.join(aep, 'scripts', 'aep.mjs'), ['check'], { cwd: repo });
  ok(checkRaw.code === 0, 'a reference missing version/source, or drifted, is a warning, not a failure', checkRaw.stdout);
  ok(/vitest/.test(checkRaw.stdout) && /warning/i.test(checkRaw.stdout), 'check warns on vitest 2.0 against the manifest\'s ^3.1', checkRaw.stdout);
  ok(/bare/.test(checkRaw.stdout), 'check warns on a reference with no version or source', checkRaw.stdout);
  write(repo, '.aep/rules/house.md', '---\nuse-when: "writing code in this repository at all"\n---\n\n# House\n\nSee [[contexts/nowhere]].\n');
  node(path.join(aep, 'scripts', 'index.mjs'), [], { cwd: repo });
  check = aepCmd(repo, 'check');
  ok(check.code === 1, 'check fails on a link that resolves to nothing', check.out);
  fs.rmSync(path.join(aep, 'rules', 'house.md'));
  fs.appendFileSync(path.join(aep, 'skills', 'write.md'), `\n${'word '.repeat(1000)}\n`);
  node(path.join(aep, 'scripts', 'index.mjs'), [], { cwd: repo });
  check = aepCmd(repo, 'check');
  ok(check.code === 1, 'check fails on a skill over its word budget', check.out);
  write(repo, '.aep/skills/ours.md', '---\nuse-when: "doing something this repository invented itself"\n---\n\n# Ours\n');
  node(path.join(aep, 'scripts', 'index.mjs'), [], { cwd: repo });
  const strays = node(path.join(aep, 'scripts', 'aep.mjs'), ['check'], { cwd: repo });
  ok(/ours\.md/.test(strays.stdout), 'check reports a repository file at a path AEP owns', strays.stdout);

  // Forge automation: written on request, and not offered again once the
  // repository records declining it in the sentence the install skill gives.
  const forge = makeRepo('install-forge');
  const offered = node(installer, ['--into', forge, '--automation', 'github']);
  ok(offered.code === 0 && listFiles(path.join(forge, '.github')).length > 0, '--automation github writes the forge job', offered.stdout + offered.stderr);
  const declinedRepo = makeRepo('install-declined');
  node(installer, ['--into', declinedRepo]);
  const sentence = /`([^`\n]*declined[^`\n]*)`/i.exec(read(path.join(SRC, 'skills', 'install.md')))?.[1];
  ok(Boolean(sentence), 'the install skill gives the sentence that records a declined forge job');
  fs.appendFileSync(path.join(declinedRepo, '.aep', 'rules', 'version-control.md'), `\n${sentence}\n`);
  const declined = node(installer, ['--into', declinedRepo, '--update', '--automation', 'github']);
  ok(declined.code === 0 && listFiles(path.join(declinedRepo, '.github')).length === 0, 'that sentence in rules/version-control.md stops the installer writing the job', declined.stdout);

  const help = node(path.join(aep, 'scripts', 'aep.mjs'), ['--help'], { cwd: repo });
  ok(help.code === 0 && ['status', 'open', 'close', 'check', 'usage'].every((c) => help.stdout.includes(c)), 'aep --help lists the commands (section 13)', help.stdout.slice(0, 300));
  const unknown = node(path.join(aep, 'scripts', 'aep.mjs'), ['dispatch'], { cwd: repo });
  ok(unknown.code !== 0, 'a retired 4.x command is refused', unknown.stdout);
});

// Claude Code reads AGENTS.md by itself, so AEP writes no CLAUDE.md. One that is
// there hides AGENTS.md unless it imports it: the installer writes that line
// where nothing of the repository's can be lost, and anywhere else only under
// the human's grant.
section('entrypoint', async () => {
  const { TARGETS } = await load(path.join(SCRIPTS, 'adapters.mjs'));
  const { importEntry } = contract;
  const LINE = '@AGENTS.md\n';
  const OLD = '## Start here\n\nRead **`AGENTS.md`** in this directory. It is this repository\'s entrypoint,\nand it is not specific to any one runtime.\n';
  const OWN = '# House rules\n\nUse the tabs.  \n\n\n';
  const named = (text) => JSON.stringify(text).slice(0, 44);

  // What one file's text calls for. Imported already: nothing.
  for (const text of [LINE, '@AGENTS.md', '@AGENTS.md\r\n', '@./AGENTS.md\n', `# Ours\n\nSee @AGENTS.md first.\n\n${OWN}`, '- ```bash\n  npm i\n  ```\n\n@AGENTS.md\n', '> ~~~\n> x\n> ~~~\n\n@AGENTS.md\n', 'Use <!-- to open a note.\n\n@AGENTS.md\n\nAnd --> to close it.\n']) {
    for (const grant of ['none', 'adapter', 'full']) eq(importEntry(text, { grant }), { state: 'imported' }, `${named(text)} already imports it (grant: ${grant})`);
  }
  // Only a pointer, or nothing: replaced, since nothing of the repository's is in it.
  for (const text of [OLD, OLD.replace(/\n/g, '\r\n'), `\uFEFF${OLD}`, 'Read `AGENTS.md`.', 'Read AGENTS.md first.\n', 'See [AGENTS.md](AGENTS.md).\n', '# CLAUDE.md\n\nRead `AGENTS.md`.\n', '', '\n\n']) {
    eq(importEntry(text), { state: 'replaced', text: LINE }, `the pointer ${named(text)} becomes the import`);
  }
  // Its own text: kept without a grant, only added to with one, and once.
  for (const text of [OWN, `${OWN}Read \`AGENTS.md\`.\n`, `${OLD}\nUse the tabs.\n`, '# Never deploy on a Friday\n\nRead `AGENTS.md`.\n', 'Read `AGENTS.md`, then ask before any deploy.\n', '```\n@AGENTS.md\n```\n', 'Write `@AGENTS.md` here.\n', '<!-- @AGENTS.md -->\n', '@docs/AGENTS.md\n', '@AGENTS.md.bak\n', 'mail@AGENTS.md', 'See [AGENTS.md](docs/agents.md).\n', '~~~\n@AGENTS.md\n~~~\n', '````\n```\n@AGENTS.md\n```\n````\n', 'A `<!--` in code.\n', '# Setup\n\n1. ```bash\n   npm i\n   ```\n2. Run it.\n', '1. ```\n   @AGENTS.md\n   ```\n']) {
    eq(importEntry(text), { state: 'ungranted' }, `${named(text)} is the repository's, and waits for a grant`);
    const added = importEntry(text, { grant: 'full' });
    const blank = text.endsWith('\n\n') ? '' : text.endsWith('\n') ? '\n' : '\n\n';
    eq(added, { state: 'added', append: `${blank}${LINE}` }, `${named(text)} gains the import after a blank line, the rest kept`);
    eq(importEntry(text + added.append, { grant: 'full' }), { state: 'imported' }, `${named(text)} gains it once`);
  }
  eq(importEntry('# Ours\r\n\r\nUse the tabs.\r\n', { grant: 'full' }).append, '\r\n@AGENTS.md\r\n', 'the added line keeps the file\'s line endings');
  // Added inside an open block it would load nothing, and every run would add one more.
  for (const text of ['```\nnever closed\n', '<!-- never closed\n']) eq(importEntry(text, { grant: 'full' }), { state: 'open' }, `${named(text)} cannot take the import at its end`);
  eq(importEntry(OWN, { grant: 'adapter' }).state, 'added', 'asking for the Claude adapter adds it to a file that does not mention AGENTS.md');
  eq(importEntry(`${OWN}Read \`AGENTS.md\`.\n`, { grant: 'adapter' }), { state: 'ungranted' }, 'and leaves one that does');
  // From `.claude/` the path climbs out; one that does not is another file.
  eq(importEntry(OLD, { from: '.claude' }), { state: 'replaced', text: '@../AGENTS.md\n' }, 'from .claude/ the import resolves to the root');
  eq(importEntry('@../AGENTS.md\n', { from: '.claude' }), { state: 'imported' }, 'and is known there');
  eq(importEntry(LINE, { from: '.claude' }), { state: 'ungranted' }, 'where @AGENTS.md names another file');
  eq(importEntry('See [AGENTS.md](./AGENTS.md).\n', { from: '.claude', sibling: true }), { state: 'ungranted' }, 'a pointer to .claude/AGENTS.md, where there is one, is the repository\'s');

  // The installer, end to end.
  const repo = makeRepo('entrypoint');
  const bytes = (rel) => (fs.existsSync(path.join(repo, rel)) ? read(path.join(repo, rel)) : null);
  const clear = () => { for (const rel of ['CLAUDE.md', '.claude/CLAUDE.md']) fs.rmSync(path.join(repo, rel), { force: true }); };
  const run = (...flags) => node(path.join(SCRIPTS, 'install.mjs'), ['--into', repo, ...flags]);
  const about = (result) => result.stdout.split('\n').filter((line) => /CLAUDE\.md/.test(line) && !/may repeat what AEP/.test(line));
  const fresh = run();
  ok(fresh.code === 0 && fs.existsSync(path.join(repo, 'AGENTS.md')) && bytes('CLAUDE.md') === null && about(fresh).length === 0, 'a fresh install writes AGENTS.md and no CLAUDE.md', fresh.stderr || fresh.stdout);
  for (const flags of [[], ['--claude-md'], ['--adapters', 'claude'], ['--adapters', 'opencode,agents']]) {
    const without = run('--update', ...flags);
    ok(without.code === 0 && bytes('CLAUDE.md') === null && bytes('.claude/CLAUDE.md') === null && about(without).length === 0, `an upgrade brings none back (${flags.join(' ') || 'no flags'})`, about(without));
  }
  write(repo, 'CLAUDE.md', LINE);
  const still = run('--update');
  ok(bytes('CLAUDE.md') === LINE && about(still).length === 0, 'an upgrade leaves one that imports it byte for byte, with nothing said', about(still));
  write(repo, 'CLAUDE.md', OLD);
  const replaced = run('--update');
  ok(bytes('CLAUDE.md') === OLD && about(replaced).length === 1 && /aep upgrade shows its removal/.test(about(replaced)[0]), 'an upgrade leaves 5.6.0\'s pointer for the human to remove, and says where', about(replaced));
  run('--update', '--claude-md');
  eq(bytes('CLAUDE.md'), LINE, 'and replaces it under the grant');
  write(repo, 'CLAUDE.md', OWN);
  const kept = run('--update');
  ok(bytes('CLAUDE.md') === OWN && about(kept).length === 1 && /--update --claude-md/.test(about(kept)[0]), 'an upgrade leaves the repository\'s own text, and one line names the grant', about(kept));
  const tried = run('--update', '--claude-md', '--dry-run');
  ok(bytes('CLAUDE.md') === OWN && about(tried).length === 1, 'a dry run under the grant writes nothing', about(tried));
  run('--update', '--claude-md');
  eq(bytes('CLAUDE.md'), `${OWN}${LINE}`, '--claude-md adds the import');
  const twice = run('--update', '--claude-md');
  ok(bytes('CLAUDE.md') === `${OWN}${LINE}` && about(twice).length === 0, 'and a second run has nothing to do', about(twice));
  write(repo, 'CLAUDE.md', OWN);
  run('--update', '--adapters', 'claude');
  eq(bytes('CLAUDE.md'), `${OWN}${LINE}`, 'so does --adapters claude');

  // `.claude/CLAUDE.md` is the same file in its other home.
  clear();
  write(repo, '.claude/CLAUDE.md', OLD);
  run('--update', '--claude-md');
  ok(bytes('.claude/CLAUDE.md') === '@../AGENTS.md\n' && bytes('CLAUDE.md') === null, 'a pointer in .claude/CLAUDE.md is replaced there, and no second file appears', bytes('.claude/CLAUDE.md'));
  write(repo, 'CLAUDE.md', OWN);
  const both = run('--update');
  ok(bytes('CLAUDE.md') === OWN && about(both).length === 0, 'an import in either file is enough', about(both));

  write(repo, '.claude/CLAUDE.md', 'Read `AGENTS.md`.\n');
  run('--update', '--claude-md');
  ok(bytes('CLAUDE.md') === OWN && bytes('.claude/CLAUDE.md') === '@../AGENTS.md\n', 'a pointer beside the repository\'s own text is the one replaced');
  write(repo, '.claude/AGENTS.md', 'Real rules.\n');
  write(repo, '.claude/CLAUDE.md', 'Read `AGENTS.md`.\n');
  run('--update', '--claude-md');
  eq(bytes('.claude/CLAUDE.md'), 'Read `AGENTS.md`.\n', 'a pointer to an AGENTS.md beside it is kept');
  fs.rmSync(path.join(repo, '.claude', 'AGENTS.md'));

  // Every byte of the repository's text stays, whatever its encoding.
  clear();
  const latin = Buffer.from('# R\xe9gles\n\nTabs.\n', 'latin1');
  fs.writeFileSync(path.join(repo, 'CLAUDE.md'), latin);
  run('--update', '--claude-md');
  ok(fs.readFileSync(path.join(repo, 'CLAUDE.md')).equals(Buffer.concat([latin, Buffer.from(`\n${LINE}`)])), 'text that is not UTF-8 keeps its bytes under the grant');
  const wide = Buffer.from('\uFEFF# Rules\n', 'utf16le');
  fs.writeFileSync(path.join(repo, 'CLAUDE.md'), wide);
  const utf16 = run('--update', '--claude-md');
  ok(fs.readFileSync(path.join(repo, 'CLAUDE.md')).equals(wide) && about(utf16).length === 1 && /UTF-16/.test(about(utf16)[0]), 'a UTF-16 file is left alone, and the run says why', about(utf16));
  fs.writeFileSync(path.join(repo, 'CLAUDE.md'), OLD);
  fs.chmodSync(path.join(repo, 'CLAUDE.md'), 0o444);
  const locked = run('--update', '--claude-md');
  fs.chmodSync(path.join(repo, 'CLAUDE.md'), 0o644);
  ok(locked.code === 0 && about(locked).length === 1, 'a file that cannot be written does not stop the upgrade', locked.stderr || about(locked));

  // A link is never written through: it can lead to AGENTS.md, or out of here.
  // Git checks one out as text where links are off, so its mode is asked.
  const staged = (rel, target) => {
    write(repo, rel, target);
    git(repo, 'config', 'core.symlinks', 'false');
    git(repo, 'update-index', '--add', '--cacheinfo', `120000,${git(repo, 'hash-object', '-w', rel)},${rel}`);
  };
  for (const target of ['AGENTS.md', 'docs/guide.md']) {
    clear();
    staged('CLAUDE.md', target);
    const left = run('--update', '--claude-md');
    ok(bytes('CLAUDE.md') === target && about(left).length === 0, `a link to ${target} that git checked out as text is left alone`, [bytes('CLAUDE.md'), about(left)]);
  }
  // Text written over a link, and added again, is text: the grant holds for it.
  write(repo, 'CLAUDE.md', OWN);
  run('--update', '--claude-md');
  eq(bytes('CLAUDE.md'), `${OWN}${LINE}`, 'a file whose link was written over with text takes the import');
  git(repo, 'update-index', '--force-remove', 'CLAUDE.md');
  write(repo, 'CLAUDE.md', 'AGENTS.md');
  run('--update', '--claude-md');
  eq(bytes('CLAUDE.md'), 'AGENTS.md', 'a link to AGENTS.md as text is known without git\'s word');
  const agents = bytes('AGENTS.md');
  staged('AGENTS.md', 'CLAUDE.md');
  write(repo, 'CLAUDE.md', OWN);
  const same = run('--update', '--claude-md');
  ok(bytes('CLAUDE.md') === OWN && about(same).length === 0, 'an AGENTS.md that is a link to CLAUDE.md needs no import', about(same));
  git(repo, 'update-index', '--force-remove', 'AGENTS.md');
  write(repo, 'AGENTS.md', agents);
  // A folder linked in from elsewhere is not the repository's to write in.
  clear();
  fs.rmSync(path.join(repo, '.claude'), { recursive: true, force: true });
  const shared = tempDir('entrypoint-shared');
  write(shared, 'CLAUDE.md', OLD);
  fs.symlinkSync(shared, path.join(repo, '.claude'), 'junction');
  const beyond = run('--update', '--claude-md');
  ok(read(path.join(shared, 'CLAUDE.md')) === OLD && bytes('CLAUDE.md') === null && about(beyond).some((line) => /Its folder is a link/.test(line)), 'a .claude linked to a folder outside is not written into, nor is a file made beside it: the run says what to add', about(beyond));
  clear();
  write(shared, 'CLAUDE.md', '@../AGENTS.md\n');
  run('--update');
  ok(bytes('CLAUDE.md') === null && read(path.join(shared, 'CLAUDE.md')) === '@../AGENTS.md\n', 'one that imports it already needs no second file');
  fs.unlinkSync(path.join(repo, '.claude'));
  clear();
  let linked = true;
  try {
    fs.symlinkSync('missing.md', path.join(repo, 'CLAUDE.md'), 'file');
  } catch {
    linked = false; // Windows without the right to make links
  }
  if (linked) {
    run('--update', '--claude-md');
    ok(!fs.existsSync(path.join(repo, 'missing.md')), 'a link is not written through');
    fs.unlinkSync(path.join(repo, 'CLAUDE.md'));
    fs.rmSync(path.join(repo, 'AGENTS.md'));
    write(repo, 'CLAUDE.md', OWN);
    fs.symlinkSync('CLAUDE.md', path.join(repo, 'AGENTS.md'), 'file');
    const one = run('--update', '--claude-md');
    ok(bytes('CLAUDE.md') === OWN && about(one).length === 0, 'and neither is one the other way round', about(one));
  }

  // The import is Claude Code's syntax: a runtime added with an entry file of
  // its own has to decide what it gets, and this is where that shows.
  eq(Object.entries(TARGETS).filter(([, target]) => target.entry !== contract.CANONICAL_ENTRYPOINT).map(([name]) => name), ['claude'], 'only Claude Code reads an entry file other than AGENTS.md');
  ok(!fs.existsSync(path.join(REPO, 'CLAUDE.md')), 'this repository has AGENTS.md alone');
  const template = read(path.join(SRC, 'templates', 'agents.template.md'));
  ok(/`@AGENTS\.md`/.test(template) && !/that file is one line pointing at/.test(template), 'the template gives Claude Code the import');
});

// One settings file, in the same shape, in three places: the human's home, the
// project, and the human's own copy for the project. The later one wins, and
// the last can never loosen what the team set.
section('settings', async () => {
  const aepScript = await load(path.join(SCRIPTS, 'aep.mjs'));
  const settingsScript = await load(path.join(SCRIPTS, 'settings.mjs'));
  const home = tempDir('settings-home');
  const env = { ...ENV, AEP_HOME: home };
  const repo = installedRepo('settings');
  const aep = path.join(repo, '.aep');
  const aepRun = (cwd, ...rest) => node(path.join(cwd, '.aep', 'scripts', 'aep.mjs'), rest, { cwd, env });
  const block = (fields, body = '') => `---\n${fields}---\n${body}`;
  const drop = () => { for (const name of ['settings.md', 'settings.local.md', 'rules/agents.md']) fs.rmSync(path.join(aep, name), { force: true }); };
  const read5 = (at = aep) => contract.settingsOf(at, { home }).fields;

  ok(fs.existsSync(path.join(aep, 'settings.md')) && !/^tracker:/m.test(read(path.join(aep, 'rules', 'version-control.md'))), 'a fresh install seeds settings.md, and the rule holds no settings');

  // The order: home, project, local.
  write(home, 'settings.md', block('disk-warn: 70\ndisk-floor: 7\ntrim-after: 3\ntracker: gitlab\n'));
  write(repo, '.aep/settings.md', block('tracker: github\ndisk-warn: 80\ntrim-after: 4\n'));
  write(repo, '.aep/settings.local.md', block('trim-after: 5\ntracker: none\ngate: "true"\nsetup: "echo mine"\nstack: true\nlong-paths: required\nbase: mine\nmerge: auto\n'));
  const layered = contract.settingsOf(aep, { home });
  eq([layered.fields['disk-floor'], layered.fields['disk-warn'], layered.fields['trim-after']], ['7', '80', '5'], 'each file wins over the one before it');
  eq(['tracker', 'gate', 'setup', 'stack', 'long-paths', 'base', 'merge'].map((key) => layered.fields[key] ?? null), ['github', null, null, null, null, null, null], 'a local file cannot set what is the team\'s, and the home sets no project\'s tracker');
  for (const key of ['tracker', 'gate', 'setup', 'stack', 'long-paths', 'base', 'merge']) ok(layered.problems.some((line) => line.startsWith(`${key} in .aep/settings.local.md`)), `${key} in a local file is named`, layered.problems);
  const shown = aepRun(repo, 'settings');
  ok(shown.code === 0 && /trim-after\s+5\s+.*settings\.local\.md/.test(shown.stdout) && /disk-floor\s+7\s+~\/\.aep\/settings\.md/.test(shown.stdout), 'aep settings shows each value and its file', shown.stdout + shown.stderr);
  ok(!shown.stdout.includes(home), 'and names the home as ~/.aep', shown.stdout);
  const status = aepRun(repo, 'status');
  ok(/gate in \.aep\/settings\.local\.md/.test(status.stdout), 'aep status names what a local file may not set', status.stdout);

  // The cap goes down the same order, and only down.
  write(home, 'settings.md', block('default:\n  cap: { level: high }\n'));
  const cap = () => contract.effortCap({ home, project: contract.projectAgents(aep) });
  write(repo, '.aep/settings.md', block('cap: { level: medium }\n'));
  write(repo, '.aep/settings.local.md', block('cap: { level: low }\n'));
  eq([cap().level, cap().from], ['low', 'local'], 'a local file lowers the cap');
  write(repo, '.aep/settings.local.md', block('cap: { level: high }\nmodel: frontier\n'));
  ok(cap().level === 'medium' && cap().problems.some((line) => line.includes('settings.local.md')), 'and never raises it', cap());
  eq(contract.projectAgents(aep).model, 'frontier', 'the default tier may be a person\'s own');

  // From a worktree the local file is still the main checkout's.
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '--allow-empty', '-m', 'settings');
  ok(!git(repo, 'ls-files').includes('settings.local.md'), 'the local file is ignored');
  const tree = path.join(aep, 'worktrees', 'side');
  git(repo, 'worktree', 'add', '-q', '-b', 'side', tree);
  write(repo, '.aep/settings.local.md', block('trim-after: 9\n'));
  eq(read5(path.join(tree, '.aep'))['trim-after'], '9', 'a worktree reads the main checkout\'s local file');
  git(repo, 'worktree', 'remove', '--force', tree);

  // With the files of 5.6 alone, nothing changes.
  drop();
  fs.rmSync(path.join(home, 'settings.md'));
  write(home, 'profile.md', block('default:\n  cap: { level: medium }\nmodels:\n  - id: claude-opus-5-5\n    provider: anthropic\n    tier: strong\n    fills: [fast, balanced, strong, frontier]\n', '\n# Profile\n\n- 2026-01-01: Plain words.\n'));
  const OLD_VC = '---\nuse-when: "committing, branching, opening an effort, or preparing work to land"\n# The tracker.\ntracker: github\n# Two lines\n# about setup.\nsetup: "pnpm install"\ngate: "pnpm check"\nstack: false\nbase: "main"\ndisk-floor: 12\noutside:\n  # why\n  - path: C:/t\n    owner: tool\n    cleanup: clean\n# outside, for example:\n#   - path: D:/x\n---\n\n# Version control\n\nThis file is yours. `aep.mjs` reads the settings above.\n\nOur own words.\n';
  write(repo, '.aep/rules/version-control.md', OLD_VC);
  write(repo, '.aep/rules/agents.md', '---\nuse-when: "choosing the level or tier an agent runs at here"\neffort-cap: low\nmodel: frontier\n---\n\n# Agents\n\nMostly hard.\n');
  const before = aepScript.readSettings(aep);
  eq([before.tracker, before.setup, before.disk.floor, before.outside.length], ['github', 'pnpm install', 12, 1], 'settings in the version-control rule are still read');
  eq([contract.projectAgents(aep).cap, contract.projectAgents(aep).model], ['low', 'frontier'], 'and so are those in rules/agents.md');
  eq([contract.effortCap({ home }).level, contract.modelRoster({ home }).entries.length], ['medium', 1], 'and the human\'s profile.md');
  const upgraded = node(path.join(SCRIPTS, 'install.mjs'), ['--into', repo, '--update'], { env });
  ok(!fs.existsSync(path.join(aep, 'settings.md')) && /settings --move/.test(upgraded.stdout) && read(path.join(aep, 'rules', 'version-control.md')) === OLD_VC, 'an upgrade seeds nothing over them, moves nothing, and says how to', upgraded.stdout.slice(-900));

  // The move: a dry run, then the files, then nothing left to do.
  const snapshot = () => ['settings.md', 'rules/version-control.md', 'rules/agents.md'].map((rel) => (fs.existsSync(path.join(aep, rel)) ? read(path.join(aep, rel)) : null));
  const start = snapshot();
  const dry = aepRun(repo, 'settings', '--move');
  ok(dry.code === 0 && /dry run/.test(dry.stdout) && JSON.stringify(snapshot()) === JSON.stringify(start), 'aep settings --move shows the move and writes nothing', dry.stdout + dry.stderr);
  const moved = aepRun(repo, 'settings', '--move', '--apply');
  const text = read(path.join(aep, 'settings.md'));
  ok(moved.code === 0 && JSON.stringify(aepScript.readSettings(aep)) === JSON.stringify(before), 'the moved settings read the same', moved.stdout + moved.stderr);
  eq([contract.projectAgents(aep).cap, contract.projectAgents(aep).model], ['low', 'frontier'], 'the cap and tier too');
  ok(['# Two lines\n# about setup.\nsetup: "pnpm install"', '  # why\n  - path: C:/t', '# outside, for example:\n#   - path: D:/x'].every((part) => text.includes(part)), 'their comments moved with them', text);
  const rule = read(path.join(aep, 'rules', 'version-control.md'));
  ok(rule.startsWith('---\nuse-when: "committing, branching, opening an effort, or preparing work to land"\n---\n\n# Version control\n') && rule.endsWith('Our own words.\n') && !/settings above/.test(rule), 'the rule keeps its own words and loses the settings', rule);
  ok(/Mostly hard\./.test(read(path.join(aep, 'rules', 'agents.md'))) && !/effort-cap|model:/.test(read(path.join(aep, 'rules', 'agents.md'))), 'so does rules/agents.md');
  const done = snapshot();
  const again = aepRun(repo, 'settings', '--move', '--apply');
  ok(again.code === 0 && JSON.stringify(snapshot()) === JSON.stringify(done), 'a second run changes nothing', again.stdout);
  node(path.join(aep, 'scripts', 'index.mjs'), [], { cwd: repo, env });
  const check = aepRun(repo, 'check');
  ok(check.code === 0, 'the moved tree passes the check', check.stdout);
  // CRLF files stay CRLF, and what settings.md already says is not overwritten.
  write(repo, '.aep/rules/version-control.md', OLD_VC.replace(/\n/g, '\r\n'));
  write(repo, '.aep/settings.md', block('tracker: none\n', '\n# Settings\n\n- 2026-01-02: Ours.\n'));
  aepRun(repo, 'settings', '--move', '--apply');
  const merged = read(path.join(aep, 'settings.md'));
  ok(aepScript.readSettings(aep).tracker === 'none' && aepScript.readSettings(aep).setup === 'pnpm install' && merged.endsWith('- 2026-01-02: Ours.\n') && (merged.match(/^tracker:/gm) ?? []).length === 1, 'what settings.md says already stays', merged);
  ok(!/[^\r]\n/.test(read(path.join(aep, 'rules', 'version-control.md'))), 'a CRLF rule stays CRLF');

  // The home's file moves by its own flag, and only once nothing near still needs the old name.
  const bytes = read(path.join(home, 'profile.md'));
  const near = path.join(path.dirname(repo), `${path.basename(repo)}-older`);
  write(near, '.aep/protocol.md', '---\nversion: 5.6.0\nuse-when: "x"\n---\n');
  const held = aepRun(repo, 'settings', '--move', '--home', '--apply', '--repos', path.dirname(repo));
  ok(held.code !== 0 && held.stdout.includes(path.basename(near)) && fs.existsSync(path.join(home, 'profile.md')), 'a repository on an older release holds the move of profile.md', held.stdout);
  fs.rmSync(near, { recursive: true });
  const empty = tempDir('settings-none');
  const homeDry = aepRun(repo, 'settings', '--move', '--home', '--repos', empty);
  ok(homeDry.code === 0 && fs.existsSync(path.join(home, 'profile.md')), 'without --apply it is a dry run', homeDry.stdout);
  const homeMove = aepRun(repo, 'settings', '--move', '--home', '--apply', '--repos', empty);
  ok(homeMove.code === 0 && !fs.existsSync(path.join(home, 'profile.md')) && read(path.join(home, 'settings.md')) === bytes, 'profile.md becomes settings.md, byte for byte', homeMove.stdout);
  ok(aepRun(repo, 'settings', '--move', '--home', '--apply', '--repos', empty).code === 0 && read(path.join(home, 'settings.md')) === bytes, 'and once');

  write(home, 'profile.md', '# Profile\n');
  ok(/profile\.md is not read/.test(aepRun(repo, 'status').stdout) && aepRun(repo, 'settings', '--move', '--home', '--apply', '--repos', empty).code === 0 && read(path.join(home, 'settings.md')) === bytes, 'both names at once: status says the old one is not read, and the move overwrites nothing');
  fs.rmSync(path.join(home, 'profile.md'));

  // The ignore file is always there, and a local file never leaves the machine.
  const ignore = path.join(aep, '.gitignore');
  ok(/^\*\.local\.md$/m.test(read(ignore)), 'the ignore file covers local files');
  fs.rmSync(ignore);
  ok(/\.gitignore/.test(aepRun(repo, 'check').stdout) && aepRun(repo, 'check').code === 1, 'check fails without .aep/.gitignore');
  fs.writeFileSync(ignore, 'scratch/\nworktrees/\n');
  ok(aepRun(repo, 'check').code === 1, 'and with one that does not ignore local files');
  node(path.join(SCRIPTS, 'install.mjs'), ['--into', repo, '--update'], { env });
  ok(aepRun(repo, 'check').code === 0, 'the next upgrade writes it back', aepRun(repo, 'check').stdout);
  write(repo, '.aep/settings.local.md', block('gate: "true"\n', '\n- 2026-01-03: Mine.\n'));
  const own = aepRun(repo, 'check');
  ok(own.code === 0 && /gate in \.aep\/settings\.local\.md/.test(own.stdout), 'a local file that oversteps is a warning', own.stdout);
  node(path.join(aep, 'scripts', 'index.mjs'), [], { cwd: repo, env });
  ok(!read(path.join(aep, 'index.md')).includes('settings.local'), 'the index never names it');
  git(repo, 'add', '-f', '.aep/settings.local.md');
  const leaked = aepRun(repo, 'check');
  ok(leaked.code === 1 && /settings\.local\.md/.test(leaked.stdout), 'check fails on a local file git tracks', leaked.stdout);
  git(repo, 'rm', '-q', '--cached', '.aep/settings.local.md');

  // The session hook shows the preferences of all three, the later last.
  write(home, 'settings.md', block('default:\n  cap: { level: high }\n', '\n- 2026-01-01: Everywhere.\n'));
  write(repo, '.aep/settings.md', block('tracker: none\n', '\n- 2026-01-02: The team\'s.\n'));
  const session = (cwd) => JSON.parse(node(path.join(HOOKS, 'session.mjs'), [], { cwd, env, input: JSON.stringify({ cwd }) }).stdout).hookSpecificOutput.additionalContext;
  const said = session(repo);
  const at = ['Everywhere.', 'The team\'s.', 'Mine.'].map((line) => said.indexOf(line));
  ok(at.every((index) => index > 0) && at[0] < at[1] && at[1] < at[2], 'a session is shown all three files\' preferences in order', at);
  ok(said.includes('settings.local.md') && !/profile\.md/.test(said), 'and told where each kind of preference goes', said.slice(-700));

  // Files too long for one session lose lines evenly, and never the note or a whole file.
  const many = (word, count) => Array.from({ length: count }, (_, i) => `- 2026-01-01: ${word} ${i} ${'x'.repeat(70)}\n`).join('');
  write(home, 'settings.md', block('', `\n${many('Home', 60)}`));
  write(repo, '.aep/settings.md', block('tracker: none\n', `\n${many('Team', 60)}`));
  write(repo, '.aep/settings.local.md', block('', `\n${many('Own', 60)}`));
  const full = session(repo);
  ok(full.length <= 9600 && full.endsWith('no other runtime or agent sees.'), 'a full session still ends with where to write', [full.length, full.slice(-300)]);
  const kept = ['Home', 'Team', 'Own'].map((word) => (full.match(new RegExp(`: ${word} `, 'g')) ?? []).length);
  ok(kept.every((count) => count >= 8) && kept[2] >= kept[0], 'and shows some of each file, the human\'s own for the project most', kept);

  // One long last line is cut inside, not dropped back to the line before it.
  write(home, 'settings.md', block('', `\n- 2026-01-01: Short.\n- 2026-01-01: ${'word '.repeat(560)}\n`));
  const long = session(repo);
  ok(long.length > 9000 && long.length <= 9600 && (long.match(/\bword\b/g) ?? []).length >= 180, 'and a part is cut by what the whole is over, not by far more', [long.length, (long.match(/\bword\b/g) ?? []).length]);

  // A project on an earlier release has no such files, and nothing ignores one there.
  fs.writeFileSync(ignore, 'scratch/\nworktrees/\n');
  ok(!/settings\.local\.md where|as a change to commit/.test(session(repo)) && session(repo).includes(`Write standing preferences to ${path.join(home, 'settings.md')}`), 'a repository whose ignore file does not cover local files is not offered one', session(repo).slice(-600));
  fs.writeFileSync(ignore, 'scratch/\nworktrees/\n*.local.md\n');

  // Any *.local.md is one person's: not indexed, and no defect of the repository's.
  write(repo, '.aep/rules/mine.local.md', 'Run subst W: C:/deep first.\n\nYou MUST ALWAYS do it.\n');
  write(repo, '.aep/settings.local.md', block('', '\n- 2026-01-03: subst W: here.\n'));
  node(path.join(aep, 'scripts', 'index.mjs'), [], { cwd: repo, env });
  const private_ = aepRun(repo, 'check');
  ok(private_.code === 0 && !/mine\.local/.test(private_.stdout) && !read(path.join(aep, 'index.md')).includes('mine.local'), 'a person\'s own file is neither checked nor indexed', private_.stdout);
  fs.rmSync(path.join(aep, 'rules', 'mine.local.md'));

  // What the home may not set, and a name no setting has, are named too.
  write(home, 'settings.md', block('gate: "pnpm check"\nmodel: frontier\nmerge: auto\ntrim-aftr: 3\ndefault:\n  cap: { level: high }\n'));
  write(repo, '.aep/settings.local.md', block('trim-aftr: 3\n'));
  const named = contract.settingsOf(aep, { home }).problems;
  ok(['gate', 'model', 'merge', 'trim-aftr'].every((key) => named.some((line) => line.startsWith(`${key} in ~/.aep/settings.md is ignored`))) && named.some((line) => line.startsWith('trim-aftr in .aep/settings.local.md')) && named.length === 5, 'a setting in the wrong file and a misspelt one are named', named);
  ok(/trim-aftr in ~\/\.aep\/settings\.md/.test(aepRun(repo, 'status').stdout) && /trim-aftr in ~\/\.aep\/settings\.md/.test(aepRun(repo, 'check').stdout), 'by status and by check');

  // A cap that says no level would lift the ceiling in silence, so it is named.
  const unclear = (file, text) => {
    for (const rel of ['settings.md', 'settings.local.md']) write(repo, `.aep/${rel}`, block(''));
    write(home, 'settings.md', block(''));
    write(file === 'home' ? home : repo, file === 'home' ? 'settings.md' : `.aep/${file}`, block(text));
    return contract.settingsOf(aep, { home }).problems;
  };
  for (const [file, text, named] of [
    ['settings.md', 'cap: { levle: low }\n', /^cap in \.aep\/settings\.md says no level/], ['settings.local.md', 'cap:\n  levle: low\n', /^cap in \.aep\/settings\.local\.md says no level/],
    ['settings.md', 'cap: [low]\n', /says no level/], ['settings.md', 'cap:\n', /says no level/],
    ['home', 'default:\n  cap: { levle: low }\n', /^cap in default: of ~\/\.aep\/settings\.md says no level/], ['home', 'default:\n  cpa: { level: low }\n', /^cpa in default: of ~\/\.aep\/settings\.md is ignored/],
  ]) ok(unclear(file, text).length === 1 && named.test(unclear(file, text)[0]), `a cap that says no level is named: ${file}, ${JSON.stringify(text)}`, unclear(file, text));
  eq([unclear('settings.md', 'cap: low\n'), unclear('home', 'floor: strong\ndefault: claude-opus-5-5\nlevel-cap: high\nuse-when: "x"\n')], [[], []], 'and every shape that reads is not');

  // Nothing of the local file is on the page others see.
  write(repo, '.aep/settings.local.md', block('cap: { level: low }\ndisk-warn: 999999\nmodel: frontier\n'));
  draft(repo, 'hard', ['works'], 'effort: high\n');
  const asked = aepRun(repo, 'open', 'hard');
  ok(asked.code === 0 && /in the next report alone/.test(asked.stdout) && !/under # Needs you/.test(asked.stdout) && /only the report\./.test(read(path.join(SRC, 'skills', 'effort', 'levels.md'))), 'a cap only the human\'s own file lowers is never asked about in a committed spec', asked.stdout);
  for (const line of ['runs at cap low (local)', 'above the cap, low (local): it runs at low', 'efforts are capped at low (lowered by your own .aep/settings.local.md)']) ok(!/\blow \(|settings\.local/.test(contract.stripLocal(line).text), `a pull request's fold drops it: ${line}`, contract.stripLocal(line).text);
  eq(contract.stripLocal('capped the list at ten (local) entries; cap medium, from the vision').taken, [], 'and keeps what is not a person\'s cap');
  write(home, 'profile.md', '# Profile\n');
  const pages = tempDir('settings-board');
  for (const flag of ['--out', '--share']) ok(aepRun(repo, 'board', flag, path.join(pages, flag.slice(2))).code === 0, `aep board ${flag} builds`);
  const page = listFiles(pages).map((file) => read(path.join(pages, file))).join('\n');
  ok(page.includes('hard') && /capped at high/.test(page) && !/lowered by your own|999999|low \(local\)|"cap":\s*"low"|profile\.md/.test(page), 'the shared board is built without the local file', /[^\n]{0,80}(lowered by your own|999999|low \(local\))[^\n]{0,80}/.exec(page)?.[0]);
  fs.rmSync(path.join(home, 'profile.md'));
  ok(/low \(local\)/.test(aepRun(repo, 'status').stdout), 'while status, which only the human sees, says it');

  // A submodule is a checkout of its own: its parent's local file is not its.
  const inner = makeRepo('settings-inner');
  write(inner, '.aep/protocol.md', '---\nversion: 5.7.0\n---\n');
  git(inner, 'add', '-A');
  git(inner, 'commit', '-q', '--allow-empty', '-m', 'inner');
  git(repo, '-c', 'protocol.file.allow=always', 'submodule', 'add', '-q', inner, 'sub');
  const sub = path.join(repo, 'sub', '.aep');
  write(repo, '.aep/settings.local.md', block('trim-after: 77\n'));
  write(repo, 'sub/.aep/settings.local.md', block('trim-after: 3\n'));
  eq(contract.settingsOf(sub, { home }).fields['trim-after'], '3', 'a submodule reads its own local file, not its parent\'s');

  // Layouts a move could tear: each reads the same afterwards.
  const tree2 = tempDir('settings-layouts');
  const readAll = () => {
    const settings = contract.settingsOf(tree2, { home: tempDir('settings-nobody') });
    return [settings.fields, contract.parseArtifact(contract.readerOf(tree2)('rules/version-control.md')).errors];
  };
  const entry = (letter) => `  - path: ${letter}:/t\n    owner: tool\n    cleanup: clean\n`;
  const layouts = {
    'a comment at the margin inside a list': [`outside:\n${entry('C')}#  - path: D:/old\n${entry('E')}use-when: "x"\n`],
    'a blank line inside a list': [`outside:\n${entry('C')}\n${entry('E')}tracker: none\nuse-when: "x"\n`],
    'a list at the margin': ['outside:\n- path: C:/t\n  owner: tool\n  cleanup: clean\nuse-when: "x"\n'],
    'an older cap name against the newer, in another file': ['use-when: "x"\neffort-cap: high\n', 'use-when: "x"\ncap: { level: low }\n'],
    'a key written twice': ['use-when: "x"\ngate: "a"\ntracker: none\ngate: "b"\n'],
    'a cap settings.md has': ['use-when: "x"\ncap: { level: low }\n', null, 'level-cap: medium\n'],
  };
  for (const [name, [vcs, agents, now]] of Object.entries(layouts)) {
    for (const rel of ['settings.md', 'rules/agents.md']) fs.rmSync(path.join(tree2, rel), { force: true });
    write(tree2, 'rules/version-control.md', block(vcs, '\n# V\n'));
    if (agents) write(tree2, 'rules/agents.md', block(agents, '\n# A\n'));
    if (now) write(tree2, 'settings.md', block(now, '\n# S\n'));
    const was = readAll();
    settingsScript.moveProject(tree2, { apply: true });
    eq(readAll(), was, `the move keeps every value: ${name}`);
    eq(settingsScript.moveProject(tree2, { apply: true }).moved, [], 'and is done once');
  }
  write(tree2, 'rules/version-control.md', block('use-when: "x"\ncap: {}\n', '\n# V\n'));
  const stopped = settingsScript.moveProject(tree2, { apply: true });
  ok(/says no level/.test(stopped.stop ?? '') && /^cap: \{\}$/m.test(read(path.join(tree2, 'rules', 'version-control.md'))), 'a cap that says no level holds the move until it is put right', stopped);
});

section('open', () => {
  const repo = installedRepo('open', { 'warm.js': "require('fs').writeFileSync('warmed.txt', String(Date.now()));\n" });
  const vc = path.join(repo, '.aep', 'settings.md');
  fs.writeFileSync(vc, read(vc).replace(/^setup: .*$/m, 'setup: node warm.js'), 'utf8');
  git(repo, 'commit', '-q', '-am', 'setup command');
  const aep = aepIn(repo);

  draft(repo, 'csv-export', ['exports a file', 'opens in a sheet']);
  let r = aep(repo, 'open', 'csv-export');
  const surface = path.join(repo, '.aep', 'worktrees', '1-csv-export');
  ok(r.code === 0 && r.out.opened === 'created', 'open creates the effort', r.out);
  eq([r.out.effort, r.out.branch, r.out.surface], ['1-csv-export', '1-csv-export', surface], 'effort, branch, and absolute surface are named for it');
  ok(typeof r.out.summary === 'string' && r.out.summary.length > 0, 'open prints a summary');
  ok(!fs.existsSync(path.join(repo, '.aep', 'scratch', 'csv-export')), 'the draft left scratch');
  ok(fs.existsSync(path.join(surface, '.aep', 'efforts', '1-csv-export', 'spec.md')), 'the spec is in the surface');
  eq(git(repo, 'rev-list', '--count', 'main..1-csv-export'), '1', 'open commits once on the new branch');
  eq(git(surface, 'status', '--porcelain'), '', 'the surface is clean after open');
  ok(fs.existsSync(path.join(surface, 'warmed.txt')), 'setup: ran in the new surface');
  eq(git(repo, 'branch', '--show-current'), 'main', 'the main checkout stays on main');

  for (const name of ['csv-export', '1', '1-csv-export']) {
    r = aep(repo, 'open', name);
    ok(r.code === 0 && r.out.opened === 'reentered' && r.out.surface === surface, `open ${name} re-enters`, r.out);
  }
  r = aep(surface, 'open', 'csv-export');
  ok(r.code === 0 && r.out.opened === 'reentered', 'open from inside the surface re-enters', r.out);
  eq(git(repo, 'worktree', 'list', '--porcelain').split('\n').filter((l) => l.startsWith('worktree ')).length, 2, 're-entering never makes a second worktree');

  git(repo, 'worktree', 'remove', '--force', surface);
  r = aep(repo, 'open', 'csv-export');
  ok(r.code === 0 && r.out.opened === 'recreated' && fs.existsSync(path.join(surface, '.aep', 'efforts', '1-csv-export', 'spec.md')), 'open recreates the worktree from the branch', r.out);

  // An effort waits for what it builds on to merge: stacking on an open
  // effort, with --on, is the human's opt-in, allow: [stack].
  write(surface, 'feature.txt', 'from effort 1\n');
  git(surface, 'add', '-A');
  git(surface, 'commit', '-q', '-m', 'work on 1');
  draft(repo, 'csv-import', ['imports a file'], 'builds-on: [1-csv-export]\n');
  r = aep(repo, 'open', 'csv-import');
  ok(r.code === 1 && fs.existsSync(path.join(repo, '.aep', 'scratch', 'csv-import', 'spec.md')), 'a draft building on an open effort, without the grant, waits and keeps the draft', r.out);
  ok(/allow: \[stack\]/.test(r.out.stop ?? '') && r.out.waits_on?.[0] === '1-csv-export', 'and says what it waits on and how stacking is granted', r.out);
  r = aep(repo, 'open', 'csv-import', '--on', '1-csv-export');
  ok(r.code === 1 && /not merged/.test(r.out.stop ?? '') && /allow: \[stack\]/.test(r.out.stop ?? '') && !git(repo, 'for-each-ref', '--format=%(refname:short)', 'refs/heads').split('\n').includes('2-csv-import'), 'open --on an unmerged effort, without allow: [stack], refuses and says how to grant it', r.out);
  draft(repo, 'csv-import', ['imports a file'], 'builds-on: [1-csv-export]\nallow: [stack]\n');
  r = aep(repo, 'open', 'csv-import');
  ok(r.code === 1 && /--on 1-csv-export/.test(r.out.stop ?? ''), 'with the grant, a draft that builds on an open effort still stacks only by --on', r.out);
  r = aep(repo, 'open', 'csv-import', '--on', '1-csv-export');
  ok(r.code === 0 && r.out.opened === 'created' && r.out.effort === '2-csv-import', '--on opens the stacked effort, numbered next', r.out);
  eq(r.out.base, '1-csv-export', '--on branches from the effort\'s branch');
  ok(fs.existsSync(path.join(r.out.surface, 'feature.txt')), 'the stacked surface carries the work it builds on');
  ok(/builds-on:\s*\[1-csv-export\]/.test(read(path.join(r.out.surface, '.aep', 'efforts', '2-csv-import', 'spec.md'))), 'the stacked spec records builds-on');
  // The vision file the draft names grants it for every effort of the vision.
  draft(repo, 'csv-vision', ['works'], 'vision: v-stack\n');
  r = aep(repo, 'open', 'csv-vision', '--on', '1-csv-export', '--number', '30');
  ok(r.code === 1 && /vision file v-stack\.md/.test(r.out.stop ?? ''), 'a vision effort without the grant refuses, naming its vision file', r.out);
  write(repo, '.aep/visions/v-stack.md', '---\nuse-when: "testing"\nstatus: active\nallow: [stack]\n---\n\n# Vision\n');
  r = aep(repo, 'open', 'csv-vision', '--on', '1-csv-export', '--number', '30');
  ok(r.code === 0 && r.out.base === '1-csv-export', 'allow: [stack] in the vision file grants stacking', r.out);
  fs.rmSync(path.join(repo, '.aep', 'visions', 'v-stack.md'));

  // --number, --goal, numbering past existing efforts.
  draft(repo, 'numbered');
  r = aep(repo, 'open', 'numbered', '--number', '40', '--vision', 'g1');
  ok(r.code === 0 && r.out.effort === '40-numbered' && r.out.vision === 'g1', '--number and --vision are honoured', r.out);
  draft(repo, 'after');
  r = aep(repo, 'open', 'after');
  eq(r.out.effort, '41-after', 'the next free number is past every effort a branch holds');

  // Refusals: no draft; a dirty runtime worktree; a runtime branch holding another effort.
  r = aep(repo, 'open', 'never-drafted');
  ok(r.code === 1 && /draft/.test(r.out.stop ?? ''), 'open refuses a new slug with no draft', r.out);

  // Adoption: a linked worktree outside .aep/worktrees, on a branch holding no effort.
  const runtime = tempDir('runtime-wt');
  fs.rmdirSync(runtime);
  git(repo, 'worktree', 'add', '-q', '-b', 't3/thread-a', runtime, 'main');
  draft(runtime, 'adopted');
  write(runtime, 'stray.txt', 'uncommitted\n');
  r = aep(runtime, 'open', 'adopted');
  ok(r.code === 1 && JSON.stringify(r.out).includes('stray.txt'), 'open refuses a dirty runtime worktree and names the path', r.out);
  fs.rmSync(path.join(runtime, 'stray.txt'));
  r = aep(runtime, 'open', 'adopted');
  ok(r.code === 0 && r.out.opened === 'created' && r.out.adopted === true, 'open adopts the runtime worktree', r.out);
  eq([r.out.branch, r.out.surface], ['t3/thread-a', runtime], 'adoption keeps the runtime\'s branch and directory');
  r = aep(repo, 'open', 'adopted');
  ok(r.code === 0 && r.out.opened === 'reentered' && r.out.surface === runtime, 'open from the main checkout re-enters the adopted worktree', r.out);
  draft(runtime, 'second-in-thread');
  r = aep(runtime, 'open', 'second-in-thread');
  ok(r.code === 1 && fs.existsSync(path.join(runtime, '.aep', 'scratch', 'second-in-thread', 'spec.md')), 'open refuses a runtime branch that already holds another effort', r.out);

  // status sees all of it.
  const status = aep(repo, 'status', '--json');
  const efforts = status.out?.boards?.[0]?.efforts ?? [];
  const one = efforts.find((e) => e.effort === '1-csv-export');
  ok(one && one.surface === surface && one.checks.total === 2 && one.checks.ticked === 0, 'status --json shows branch, surface, and checks', one);
  ok(efforts.some((e) => e.effort.endsWith('-adopted') && e.surface === runtime), 'status shows the adopted effort in its runtime worktree', efforts.map((e) => e.effort));
});

section('close', () => {
  const repo = installedRepo('close');
  const aep = aepIn(repo);
  draft(repo, 'long-path', ['exports a file', 'opens in a sheet']);
  let r = aep(repo, 'open', 'long-path');
  const surface = r.out.surface;
  const spec = path.join(surface, '.aep', 'efforts', '1-long-path', 'spec.md');

  r = aep(repo, 'close', 'long-path');
  ok(r.code === 1 && Array.isArray(r.out.unticked) && r.out.unticked.length === 2 && fs.existsSync(surface), 'close refuses while a check is unticked, and keeps the worktree', r.out);

  write(surface, 'src.txt', 'uncommitted\n');
  tick(spec);
  r = aep(repo, 'close', 'long-path');
  ok(r.code === 1 && JSON.stringify(r.out).includes('src.txt'), 'close refuses uncommitted work outside the effort\'s records', r.out);
  fs.rmSync(path.join(surface, 'src.txt'));

  // A dependency tree past the 260-character limit, as node_modules makes.
  let deep = path.join(surface, 'node_modules');
  while (deep.length < 400) deep = path.join(deep, 'node_modules', 'some-package-name');
  fs.mkdirSync(deep, { recursive: true });
  fs.writeFileSync(path.join(deep, 'index.js'), 'x');
  ok(deep.length > 260, `the worktree holds a path of ${deep.length} characters`);

  r = aep(surface, 'close', 'long-path', '--friction', 'open was slow', '--friction', 'the board was terse');
  ok(r.code === 0 && r.out.closed === 'clean', 'close with every check ticked succeeds, from inside the surface', r.out);
  ok(r.out.removed === false && !r.out.leftover && /runs inside it/.test(r.out.summary ?? '') && /from the main checkout/.test(r.out.summary ?? ''), 'close from inside the surface keeps the worktree it stands in, and says what removes it', r.out);
  ok(fs.existsSync(path.join(deep, 'index.js')) && fs.existsSync(path.join(surface, '.aep', 'efforts', '1-long-path', 'spec.md')), 'and the worktree is whole: nothing in it was deleted');
  ok(/^status: implemented$/m.test(git(repo, 'show', '1-long-path:.aep/efforts/1-long-path/spec.md')), 'close stamps status: implemented on the branch');
  const friction = git(repo, 'show', '1-long-path:.aep/friction.md');
  ok(friction.includes('open was slow') && friction.includes('the board was terse'), 'each --friction line is appended to friction.md');
  ok(git(repo, 'show', '1-long-path:.aep/index.md').length > 0, 'close commits a regenerated index');
  r = aep(repo, 'close', 'long-path');
  ok(r.code === 0 && r.out.removed === true && !fs.existsSync(surface), 'close from the main checkout removes the worktree holding the long path', r.out);
  ok(!git(repo, 'worktree', 'list').includes('1-long-path'), 'git no longer lists the worktree');
  ok(git(repo, 'branch', '--list', '1-long-path').includes('1-long-path'), 'the branch is kept');
  r = aep(repo, 'close', 'long-path');
  ok(r.code === 0 && r.out.already === true && r.out.closed === 'clean', 'close twice reports it already closed', r.out);

  draft(repo, 'big-thing', ['works']);
  r = aep(repo, 'open', 'big-thing');
  const s2 = r.out.surface;
  r = aep(repo, 'close', 'big-thing', '--stop');
  ok(r.code === 1 && r.out.stop === '--stop needs a reason', '--stop needs a reason', r.out);
  tick(path.join(s2, '.aep', 'efforts', '2-big-thing', 'spec.md'));
  r = aep(repo, 'close', 'big-thing', '--stop');
  ok(r.code === 1 && r.out.stop === '--stop needs a reason' && fs.existsSync(s2), '--stop given last with no reason stops, even with every check ticked', r.out);
  r = aep(repo, 'close', 'big-thing', '--stop', '--friction', 'x');
  ok(r.code === 1 && r.out.stop === '--stop needs a reason' && fs.existsSync(s2), '--stop followed by another flag has no reason', r.out);
  git(s2, 'checkout', '--', '.aep/efforts/2-big-thing/spec.md');
  r = aep(repo, 'close', 'big-thing', '--stop', 'needs a product call');
  ok(r.code === 0 && r.out.closed === 'stopped' && !fs.existsSync(s2), 'close --stop finishes with unticked checks and removes the worktree', r.out);
  const stopped = git(repo, 'show', '2-big-thing:.aep/efforts/2-big-thing/spec.md');
  ok(!/^status: implemented$/m.test(stopped), 'a stop does not stamp implemented');
  ok(/needs a product call/.test(stopped.split(/^# Needs you$/m)[1] ?? ''), 'the stop reason lands under # Needs you');
  r = aep(repo, 'close', 'big-thing', '--stop', 'needs a product call');
  ok(r.code === 0 && r.out.already === true && r.out.closed === 'stopped', 'close --stop twice is safe', r.out);
  const board = aep(repo, 'status', '--json').out?.boards?.[0]?.efforts ?? [];
  ok(board.find((e) => e.effort === '2-big-thing')?.waiting?.some((w) => w.includes('needs a product call')), 'the board shows the stop as waiting on the human', board);

  // Ready means mergeable: a branch behind the default branch is not closed.
  draft(repo, 'behind', ['works']);
  r = aep(repo, 'open', 'behind');
  const s3 = r.out.surface;
  tick(path.join(s3, '.aep', 'efforts', r.out.effort, 'spec.md'));
  write(repo, 'moved-on.txt', 'main moved on\n');
  git(repo, 'add', 'moved-on.txt');
  git(repo, 'commit', '-q', '-m', 'chore: main moves on');
  r = aep(repo, 'close', 'behind');
  ok(r.code === 1 && r.out.behind === 'main' && fs.existsSync(s3), 'close refuses a branch behind the default branch, and names it', r.out);
  git(s3, 'add', '-A');
  git(s3, 'commit', '-q', '-m', 'chore: tick');
  git(s3, 'merge', '-q', '--no-edit', 'main');
  r = aep(repo, 'close', 'behind');
  ok(r.code === 0 && r.out.closed === 'clean', 'close succeeds once the default branch is merged in', r.out);

  // An adopted runtime worktree is left where the runtime made it.
  const runtime = tempDir('runtime-close');
  fs.rmdirSync(runtime);
  git(repo, 'worktree', 'add', '-q', '-b', 't3/thread-b', runtime, 'main');
  draft(runtime, 'adopted-close');
  r = aep(runtime, 'open', 'adopted-close');
  tick(path.join(runtime, '.aep', 'efforts', r.out.effort, 'spec.md'));
  r = aep(runtime, 'close', 'adopted-close');
  ok(r.code === 0 && r.out.removed === false && fs.existsSync(runtime), 'close leaves a runtime-owned worktree in place', r.out);
  ok(/^status: implemented$/m.test(git(repo, 'show', `t3/thread-b:.aep/efforts/${r.out.effort}/spec.md`)), 'the adopted effort is stamped on the runtime branch');

  const check = aep(repo, 'check');
  ok(check.code === 0, 'check passes after the run', check.out);
});

section('resume', () => {
  const repo = installedRepo('resume');
  const aep = aepIn(repo);
  const branches = () => git(repo, 'for-each-ref', '--format=%(refname:short)', 'refs/heads').split('\n').filter(Boolean).sort();

  // Opening is the acceptance: a draft spec is stamped accepted.
  draft(repo, 'first');
  let r = aep(repo, 'open', 'first');
  ok(r.code === 0 && /^status: accepted$/m.test(git(repo, 'show', '1-first:.aep/efforts/1-first/spec.md')), 'open stamps status: accepted on the committed spec', r.out);
  write(repo, '.aep/scratch/further/spec.md', read(path.join(r.out.surface, '.aep', 'efforts', '1-first', 'spec.md')).replace(/^status: .*$/m, 'status: implemented   # already built'));
  r = aep(repo, 'open', 'further');
  ok(r.code === 0 && /^status: implemented/m.test(git(repo, 'show', '2-further:.aep/efforts/2-further/spec.md')), 'open leaves a spec already at implemented alone', r.out);

  // A run interrupted at the commit: a hook refuses it, leaving the branch and
  // its worktree. The re-run resumes that effort instead of numbering another.
  const hooks = path.join(TMP, 'refusing-hooks');
  const hook = write(hooks, 'pre-commit', '#!/bin/sh\nexit 1\n');
  fs.chmodSync(hook, 0o755);
  git(repo, 'config', 'core.hooksPath', hooks.replace(/\\/g, '/'));
  draft(repo, 'interrupted');
  r = aep(repo, 'open', 'interrupted');
  ok(r.code === 1 && branches().includes('3-interrupted') && fs.existsSync(path.join(repo, '.aep', 'scratch', 'interrupted', 'spec.md')), 'a refused commit stops open, leaving the branch and the draft', r.out);
  git(repo, 'config', '--unset', 'core.hooksPath');
  r = aep(repo, 'open', 'interrupted');
  ok(r.code === 0 && r.out.effort === '3-interrupted' && r.out.opened === 'created', 'the re-run resumes the half-made effort under its number', r.out);
  ok(!branches().some((name) => /^4-/.test(name)), 'the re-run numbers no second effort', branches());
  eq(git(repo, 'rev-list', '--count', 'main..3-interrupted'), '1', 'the resumed effort is committed once');

  // A run that made the branch and no worktree resumes too.
  git(repo, 'branch', '4-branch-only', 'main');
  draft(repo, 'branch-only');
  r = aep(repo, 'open', 'branch-only');
  ok(r.code === 0 && r.out.effort === '4-branch-only' && fs.existsSync(path.join(r.out.surface, '.aep', 'efforts', '4-branch-only', 'spec.md')), 'a branch left with no worktree is resumed', r.out);

  // A number already in use is refused.
  draft(repo, 'clash');
  r = aep(repo, 'open', 'clash', '--number', '1');
  ok(r.code === 1 && /numbered 1 already exists/.test(r.out.stop ?? '') && !branches().includes('1-clash'), 'open --number refuses a number an effort already has', r.out);
  r = aep(repo, 'open', 'clash', '--number');
  ok(r.code === 1 && /--number needs a value/.test(r.out.stop ?? ''), 'a value flag with no value stops', r.out);

  // stack: true starts a new effort from the current branch.
  const vc = path.join(repo, '.aep', 'settings.md');
  fs.writeFileSync(vc, read(vc).replace(/^stack: .*$/m, 'stack: true'), 'utf8');
  git(repo, 'commit', '-q', '-am', 'stack');
  const below = path.join(repo, '.aep', 'worktrees', '1-first');
  git(below, 'merge', '-q', '--no-edit', 'main');
  write(below, 'below.txt', 'work in 1\n');
  git(below, 'add', '-A');
  git(below, 'commit', '-q', '-m', 'work in 1');
  draft(below, 'stacked');
  r = aep(below, 'open', 'stacked');
  ok(r.code === 1 && /stack: true/.test(r.out.stop ?? '') && /allow: \[stack\]/.test(r.out.stop ?? ''), 'stack: true alone, on an effort\'s branch, refuses without the grant', r.out);
  draft(below, 'stacked', ['it works'], 'allow: [stack]\n');
  r = aep(below, 'open', 'stacked');
  ok(r.code === 0 && r.out.base === '1-first' && fs.existsSync(path.join(r.out.surface, 'below.txt')), 'with stack: true, open branches from the current branch', r.out);
  ok(/builds-on:\s*\[1-first\]/.test(read(path.join(r.out.surface, '.aep', 'efforts', r.out.effort, 'spec.md'))), 'the stacked spec records the effort it stacks on');
  draft(repo, 'from-main');
  r = aep(repo, 'open', 'from-main');
  ok(r.code === 0 && r.out.base === 'main', 'with stack: true, open from the default branch still starts from it', r.out);
  draft(below, 'named-on', ['it works'], 'allow: [stack]\n');
  r = aep(below, 'open', 'named-on', '--on', '2-further');
  ok(r.code === 0 && r.out.base === '2-further', '--on still decides over stack: true', r.out);
  // A current branch the default branch already holds stacks on nothing: no grant needed.
  git(repo, 'merge', '-q', '--no-edit', '1-first');
  draft(below, 'after-merge');
  r = aep(below, 'open', 'after-merge');
  ok(r.code === 0 && r.out.base === 'main' && !r.out.builds_on.some((need) => need.effort === '1-first'), 'with stack: true, from a merged effort\'s branch, open needs no grant and starts from the default branch\'s tip', r.out);
});

section('review', () => {
  // Two review rounds per build, the first build's first round over the whole
  // branch and every other over the delta since the last; land refuses a third.
  const repo = installedRepo('review');
  const aep = aepIn(repo);
  draft(repo, 'graded', ['it grades']);
  let r = aep(repo, 'open', 'graded');
  const tree = r.out.surface;
  const spec = path.join(tree, '.aep', 'efforts', r.out.effort, 'spec.md');
  const work = (name, message) => {
    write(tree, name, `${name}\n`);
    git(tree, 'add', '-A');
    git(tree, 'commit', '-q', '-m', message);
  };
  const fields = () => contract.parseFrontmatterBlock(/^---\r?\n([\s\S]*?)\r?\n---/.exec(read(spec))[1]).fields;
  work('one.txt', 'feat: one');
  tick(spec);
  git(tree, 'commit', '-q', '-am', 'tick');
  const fork = git(repo, 'merge-base', 'main', r.out.branch);
  const first = git(tree, 'rev-parse', 'HEAD');
  r = aep(tree, 'review', 'graded');
  ok(r.code === 0 && r.out.round === 1 && r.out.scope === 'whole' && r.out.from === fork && r.out.to === first, 'build 1\'s first round reviews the whole branch from its base', r.out);
  ok(fields().reviewed === first && String(fields().rounds) === '1' && git(tree, 'status', '--porcelain') === '', 'and records the head it read and the round, committed', fields());
  r = aep(tree, 'review', 'graded');
  ok(r.code === 1 && /nothing changed since .*, the head last reviewed, but the review record/.test(r.out.stop ?? '') && String(fields().rounds) === '1', 'a retried round with only the record changed since is refused, and spends nothing', r.out);
  work('two.txt', 'fix: two');
  const second = git(tree, 'rev-parse', 'HEAD');
  r = aep(tree, 'review', 'graded');
  ok(r.code === 0 && r.out.round === 2 && r.out.scope === 'delta' && r.out.from === first && r.out.to === second && r.out.adversarial === true && r.out.diff === `git diff ${first}..${second}`, 'the second round reviews only the delta since the first, and is the adversarial one', r.out);
  work('three.txt', 'fix: three');
  r = aep(tree, 'review', 'graded');
  ok(r.code === 1 && /spent its 2 review rounds in build 1/.test(r.out.stop ?? '') && String(fields().rounds) === '2', 'a third round in the same build is refused, and nothing is recorded', r.out);

  // land refuses a spec that records a third round.
  fs.writeFileSync(spec, read(spec).replace(/^rounds: .*$/m, 'rounds: 3'), 'utf8');
  git(tree, 'commit', '-q', '-am', 'a third round, by hand');
  r = aep(tree, 'land', 'graded');
  ok(r.code === 1 && /rounds: 3 in build 1, past the 2 review rounds/.test(r.out.stop ?? '') && fields().status !== 'implemented', 'land refuses a third round\'s head, before it closes anything', r.out);
  let check = node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['check'], { cwd: tree });
  ok(check.code === 1 && /rounds is "3"/.test(check.stdout), 'aep check rejects rounds: past 2', check.stdout);
  fs.writeFileSync(spec, read(spec).replace(/^rounds: .*$/m, 'rounds: 2'), 'utf8');
  git(tree, 'commit', '-q', '-am', 'back to two');

  // A raised build: buys a fresh pair only where the spec itself changed.
  fs.writeFileSync(spec, read(spec).replace(/^status: (.*)$/m, 'status: $1\nbuild: 2'), 'utf8');
  git(tree, 'commit', '-q', '-am', 'build 2, the spec unchanged');
  r = aep(tree, 'review', 'graded');
  ok(r.code === 1 && /raised build: to 2, but its outcome, constraints, checks and out of scope read as they did/.test(r.out.stop ?? ''), 'a raised build: with the spec itself unchanged buys no round', r.out);
  // New evidence on a ticked check is no change to it; widening its words is.
  fs.writeFileSync(spec, read(spec).replace(/^- \[x\] it grades: verified by the suite$/m, '- [x] it grades: verified again, by the suite: twice'), 'utf8');
  git(tree, 'commit', '-q', '-am', 'build 2, new evidence only');
  r = aep(tree, 'review', 'graded');
  ok(r.code === 1 && /read as they did/.test(r.out.stop ?? ''), 'new evidence on a ticked check buys no round', r.out);
  fs.writeFileSync(spec, read(spec).replace(/^- \[x\] it grades: verified again, by the suite: twice$/m, '- [x] it grades every answer: verified by the suite'), 'utf8');
  git(tree, 'commit', '-q', '-am', 'spec: a check widened');
  // Rounds never stack: a second spec change before build 2's review joins build 2.
  fs.writeFileSync(spec, read(spec).replace(/^build: 2$/m, 'build: 3').replace(/^# Checks\r?\n\r?\n/m, '# Checks\n\n- [x] it grades thrice: verified by the suite\n'), 'utf8');
  git(tree, 'commit', '-q', '-am', 'spec: build 3, before build 2 was reviewed');
  r = aep(tree, 'review', 'graded');
  ok(r.code === 1 && /raised build: from 1 to 3 with no review between them/.test(r.out.stop ?? '') && String(fields().rounds) === '2', 'a spec change in build 2 then another in build 3 never stacks rounds: the build jump is refused', r.out);
  fs.writeFileSync(spec, read(spec).replace(/^build: 3$/m, 'build: 2'), 'utf8');
  git(tree, 'commit', '-q', '-am', 'both changes join build 2');
  // The base moves on and is merged in, as AEP brings a branch up to date.
  write(repo, 'base-moved.txt', 'other work\n');
  git(repo, 'add', 'base-moved.txt');
  git(repo, 'commit', '-q', '-m', 'feat: other work on main');
  git(tree, 'merge', '-q', '--no-ff', '-m', 'merge main', 'main');
  // Work merged in from elsewhere (another branch, a pull of this one) is reviewed.
  git(repo, 'branch', 'side', fork);
  const side = tempDir('review-side');
  git(repo, 'worktree', 'add', '-q', side, 'side');
  write(side, 'side.txt', 'work on the side\n');
  git(side, 'add', 'side.txt');
  git(side, 'commit', '-q', '-m', 'feat: side work');
  git(tree, 'merge', '-q', '--no-ff', '-m', 'merge side', 'side');
  const rebuilt = git(tree, 'rev-parse', 'HEAD');
  r = aep(tree, 'review', 'graded');
  ok(r.code === 0 && r.out.build === 2 && r.out.round === 1 && r.out.scope === 'delta' && r.out.from === second && r.out.to === rebuilt && /review only what changed since/.test(r.out.brief), 'after a spec change, build 2\'s first round reviews only the delta since the head last reviewed', r.out);
  const delta = git(tree, ...r.out.diff.replace(/^git /, '').split(' '), '--name-only').split(/\r?\n/).filter(Boolean);
  ok(r.out.base_merged && !delta.includes('base-moved.txt') && delta.some((file) => file.endsWith('spec.md')) && /left out/.test(r.out.brief), 'the delta leaves out the base merged in since, so other work is not reviewed as this change', { delta, diff: r.out.diff });
  ok(delta.includes('side.txt'), 'and keeps what was merged in from anywhere but the base', delta);
  r = aep(tree, 'review', 'graded', '--whole');
  ok(r.code === 0 && r.out.round === 2 && r.out.scope === 'whole' && r.out.from === git(repo, 'merge-base', 'main', r.out.to), '--whole reviews the whole branch where the human asks, and still counts', r.out);
  const ticked = read(spec);
  ok(/^- \[x\] it grades every answer/m.test(ticked), 'the spec keeps its ticks');
  r = aep(tree, 'land', 'graded');
  ok(r.code === 0 && r.out.state === 'ready', 'land goes on once the rounds are within the build\'s two', r.out);
  r = aep(tree, 'review', 'graded');
  ok(r.code === 1 && /spent its 2 review rounds in build 2/.test(r.out.stop ?? ''), 'and after both spec changes, only 2 rounds were owed past the head last reviewed, never 4', r.out);
  // A rebase drops the reviewed head from the history, and the budget holds.
  git(tree, 'rebase', '-q', '--force-rebase', git(tree, 'merge-base', 'main', 'HEAD'));
  ok(spawnSync('git', ['merge-base', '--is-ancestor', fields().reviewed, 'HEAD'], { cwd: tree, env: ENV }).status === 1, 'the rebase dropped the head last reviewed from the branch');
  r = aep(tree, 'review', 'graded');
  ok(r.code === 1 && /spent its 2 review rounds in build 2/.test(r.out.stop ?? ''), 'a rebase that drops the head last reviewed buys no round: the record commit still counts', r.out);
  fs.writeFileSync(spec, read(spec).replace(/^build: 2$/m, 'build: 3'), 'utf8');
  git(tree, 'commit', '-q', '-am', 'build 3 after the rebase, the spec unchanged');
  r = aep(tree, 'review', 'graded');
  ok(r.code === 1 && /read as they did at [0-9a-f]{12}/.test(r.out.stop ?? ''), 'after a rebase, a raised build: with the spec unchanged is refused in words, not a crash', r.out ?? r);

  // aep check: the record's shape.
  write(repo, '.aep/efforts/9-odd/spec.md', '---\nstatus: accepted\nreviewed: not-a-commit\nrounds: two\n---\n\n# Outcome\n\nx\n\n# Checks\n\n- [ ] one\n');
  node(path.join(repo, '.aep', 'scripts', 'index.mjs'), [], { cwd: repo });
  check = node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['check'], { cwd: repo });
  ok(check.code === 1 && /reviewed is "not-a-commit"/.test(check.stdout) && /rounds is "two"/.test(check.stdout), 'aep check rejects a reviewed: that is not a commit and a rounds: that is not 0 to 2', check.stdout);
});

section('readme', () => {
  // The README matches AEP as it ships: every command it shows names a real
  // command, flag, script, skill and adapter, and the ones that build nothing
  // run here.
  const readme = read(path.join(REPO, 'README.md'));
  const aepSource = read(path.join(SRC, 'scripts', 'aep.mjs'));
  const expected = node(path.join(REPO, '.aep', 'scripts', 'aep.mjs'), ['no-such-command'], { cwd: REPO });
  const known = (/Expected: ([^"]+?)"/.exec(expected.stdout)?.[1] ?? '').split(/,\s*/).filter(Boolean);
  const said = [...readme.matchAll(/(?:aep\.mjs|`aep) ([a-z]+)((?: [<[-][^`\n]*)?)/g)];
  ok(known.length > 10 && said.length >= 5, 'the README shows aep commands, and aep lists its own', { known, said: said.map((m) => m[1]) });
  for (const [, command, rest] of said) {
    ok(known.includes(command), `the README's \`aep ${command}\` is a command aep runs`, known);
    for (const flag of rest.match(/--[a-z-]+/g) ?? []) ok(aepSource.includes(`'${flag}'`) || aepSource.includes(`${flag} `) || read(path.join(SRC, 'scripts', 'board.mjs')).includes(flag), `the README's \`aep ${command} ${flag}\` is a flag it reads`);
  }
  for (const [, script] of readme.matchAll(/node (?:<checkout>\/)?src\/scripts\/([\w-]+\.mjs)/g)) ok(fs.existsSync(path.join(SRC, 'scripts', script)), `the README's src/scripts/${script} exists`);
  for (const flag of /install\.mjs ([^\n]*)/.exec(readme)?.[1].match(/--[a-z-]+/g) ?? []) ok(read(path.join(SRC, 'scripts', 'install.mjs')).includes(`'${flag}'`) || read(path.join(SRC, 'scripts', 'install.mjs')).includes(`${flag} `), `the README's install.mjs ${flag} is a flag it reads`);
  const skills = [...new Set([...readme.matchAll(/\/aep:([a-z-]+)/g)].map((m) => m[1]))];
  for (const skill of skills) ok(fs.existsSync(path.join(SRC, 'skills', `${skill}.md`)), `the README's /aep:${skill} is a skill`);
  const shipped = fs.readdirSync(path.join(SRC, 'skills')).filter((name) => name.endsWith('.md')).map((name) => name.slice(0, -3));
  eq(shipped.filter((skill) => !skills.includes(skill)), [], 'the README names every skill that ships');
  ok(/Claude Code, Codex, Antigravity and Grok Build \(a plugin each\)/.test(readme) && /\[INSTALL\.md\]\(INSTALL\.md\)/.test(readme) && /<img src="src\/assets\/icon\.png"/.test(readme) && fs.readdirSync(path.join(SRC, 'adapters')).length === 4, 'the README names the plugins that ship, shows the icon and leads to INSTALL.md');
  ok(contract.ALLOW_KINDS.includes('stack') && /allow: \[stack\]/.test(readme), 'the README says stacking is the allow: [stack] grant, a known act');
  ok(['fills:', 'when:', 'only-when:', 'fallback:', 'default:'].every((field) => readme.includes(`\`${field}`) && read(path.join(SRC, 'scripts', 'contract.mjs')).includes(field.slice(0, -1))) && /`fast` < `balanced` < `strong` < `frontier`/.test(readme), 'the README gives the roster\'s fields and its tiers in order, each one the profile reads');
  ok(/two rounds per build/.test(readme) && /aep\s+review/.test(readme) && /board --serve/.test(readme) && /board --share <dir>/.test(readme) && /aep note/.test(readme) && /🎯 Outcome, 🔧 What changed/.test(readme), 'the README tells the review budget, the live board and the body pattern');
  ok(/## 📄 Licence\s+Apache 2\.0\. See \[LICENSE\]\(LICENSE\)/.test(readme) && /Apache License\s+Version 2\.0/.test(read(path.join(REPO, 'LICENSE'))), 'the README\'s licence line is the LICENSE file\'s');
  ok(!/rebased on|rebase on/i.test(readme) && /merged in, never a rebase/.test(readme) && /never rebase/.test(read(path.join(SRC, 'skills', 'effort', 'landing.md'))), 'the README says a change is brought up to date by a merge, as land does, never a rebase');
  const protocol = read(path.join(SRC, 'protocol.md'));
  ok((protocol.match(/^[1-6]\. \*\*/gm) ?? []).length === 6 && (readme.match(/^[1-6]\. /gm) ?? []).length >= 6, 'the README\'s six rules are the protocol\'s six');
  // The drawings: quoted labels, known classes, closed blocks, so GitHub draws them.
  const drawings = [...(readme + read(path.join(REPO, 'CONTRIBUTING.md'))).matchAll(/```mermaid\n([\s\S]*?)```/g)].map((m) => m[1]);
  const broken = drawings.flatMap((drawing, index) => {
    const faults = [];
    if (!/^flowchart (TD|LR)\n/.test(drawing)) faults.push('its first line');
    if ((drawing.match(/^ *subgraph /gm) ?? []).length !== (drawing.match(/^ *end$/gm) ?? []).length) faults.push('an open subgraph');
    for (const [, name] of drawing.matchAll(/:::(\w+)/g)) if (!drawing.includes(`classDef ${name} `)) faults.push(`class ${name}`);
    for (const line of drawing.split('\n')) {
      if (/^\s*classDef /.test(line)) continue;
      if ((line.match(/"/g) ?? []).length % 2) faults.push(`a quote: ${line}`);
      const bare = line.replace(/"[^"]*"/g, '""').replace(/-- [\w ]+ -->/g, '-->').replace(/-\. "" \.->/g, '-->');
      if (!/^\s*(flowchart (TD|LR)|direction (TB|LR)|end|subgraph \w+\[""\]|[\w\s[\]{}":>-]*)$/.test(bare) || /[[{](?!"")/.test(bare)) faults.push(`a label without quotes: ${line}`);
    }
    return faults.map((fault) => `drawing ${index + 1}: ${fault}`);
  });
  ok(drawings.length >= 6, 'the README draws its workflows', drawings.length);
  ok(['prototype', 'effort', 'vision'].every((way) => drawings[0].includes(`<b>/aep:${way}</b>`)) && /three ways in/.test(readme) && /The work goes on\s+while you do/.test(readme), 'the README opens its workflow with the three ways in, and says that trying it holds nothing up');
  ok(['quick', 'gate', 'long', 'long-when'].every((key) => readme.includes(`\`${key}:`)), 'and names each speed of tests');
  eq(broken, [], 'every drawing in the README and CONTRIBUTING is well formed');
  // The trees: what they show is what is there.
  const tree = (heading) => {
    const block = new RegExp(`### ${heading}\\n[\\s\\S]*?\`\`\`\\n([a-z~][\\s\\S]*?)\`\`\``).exec(readme)?.[1] ?? '';
    const stack = [];
    return block.split('\n').slice(1).flatMap((line) => {
      const at = /^((?:│   |    )*)[├└]── (.*)$/.exec(line);
      if (!at) return [];
      const depth = at[1].length / 4;
      const names = at[2].split(/ {2,}/).filter((part, i) => i === 0 || /^[a-z]+\/$/.test(part));
      stack.length = depth;
      const shown = names.map((name) => [...stack, name].join('').trim());
      stack[depth] = names[0].trim();
      return shown;
    });
  };
  const here = tree('This repository');
  eq(here.filter((name) => !fs.existsSync(path.join(REPO, name))), [], 'every file the README draws in this repository exists');
  eq(fs.readdirSync(SRC).filter((name) => fs.statSync(path.join(SRC, name)).isDirectory() && !here.includes(`src/${name}/`)), [], 'the README draws every folder of src/');
  const yours = tree('In your project');
  const fresh = installedRepo('readme-tree');
  eq(fs.readdirSync(path.join(fresh, '.aep')).filter((name) => !yours.some((shown) => shown.startsWith(`.aep/${name}`))), [], 'the README draws everything an install puts in .aep/', yours);

  // The commands that only read or write scratch run.
  const out = tempDir('readme-board');
  const board = node(path.join(REPO, '.aep', 'scripts', 'aep.mjs'), ['board', '--out', out, '--share', path.join(out, 'share')], { cwd: REPO });
  ok(board.code === 0 && fs.existsSync(path.join(out, 'index.html')) && fs.existsSync(path.join(out, 'share', 'index.html')), 'the README\'s aep board, with --out and --share, runs', board.stdout.slice(0, 400));
  const check = node(path.join(REPO, '.aep', 'scripts', 'aep.mjs'), ['check'], { cwd: REPO });
  ok(check.code === 0, 'the README\'s aep check runs clean here', check.stdout.slice(-400));
});

section('merged', () => {
  const repo = installedRepo('merged');
  const aep = aepIn(repo);
  const efforts = () => (aep(repo, 'status', '--json').out?.boards?.[0]?.efforts ?? []).map((e) => e.effort);

  // A squash merge: the base carries the spec stamped implemented, and no ancestry.
  draft(repo, 'squashed');
  let r = aep(repo, 'open', 'squashed');
  write(r.out.surface, 'squashed.txt', 'one\n');
  git(r.out.surface, 'add', '-A');
  git(r.out.surface, 'commit', '-q', '-m', 'work');
  tick(path.join(r.out.surface, '.aep', 'efforts', '1-squashed', 'spec.md'));
  aep(repo, 'close', 'squashed');
  git(repo, 'merge', '-q', '--squash', '1-squashed');
  git(repo, 'commit', '-q', '-m', 'squash 1-squashed');
  ok(spawnSync('git', ['merge-base', '--is-ancestor', '1-squashed', 'main'], { cwd: repo, env: ENV }).status === 1, 'the squash fixture leaves no ancestry');
  ok(!efforts().includes('1-squashed'), 'status hides an effort squash-merged into the base', efforts());
  r = aep(repo, 'close', 'squashed');
  ok(r.code === 0 && r.out.closed === 'merged' && r.out.deleted?.includes('1-squashed'), 'close of a squash-merged effort deletes its local branch', r.out);
  ok(!git(repo, 'branch', '--list', '1-squashed').includes('1-squashed'), 'the merged branch is gone');

  // A rebase merge: every commit has a patch-equivalent on the base.
  draft(repo, 'rebased');
  r = aep(repo, 'open', 'rebased');
  write(r.out.surface, 'rebased.txt', 'two\n');
  git(r.out.surface, 'add', '-A');
  git(r.out.surface, 'commit', '-q', '-m', 'work');
  // The base moves first, so the picked commits are new ones, not the branch's own.
  write(repo, 'before-rebase.txt', 'the base moved on\n');
  git(repo, 'add', 'before-rebase.txt');
  git(repo, 'commit', '-q', '-m', 'chore: the base moves on');
  git(repo, 'cherry-pick', 'main~1..2-rebased');
  ok(spawnSync('git', ['merge-base', '--is-ancestor', '2-rebased', 'main'], { cwd: repo, env: ENV }).status === 1, 'the rebase fixture leaves no ancestry');
  const rebasedSurface = r.out.surface;
  write(rebasedSurface, 'stray.txt', 'not committed\n');
  ok(!efforts().includes('2-rebased'), 'status hides an effort rebase-merged into the base', efforts());
  ok(fs.existsSync(path.join(rebasedSurface, 'stray.txt')) && git(repo, 'branch', '--list', '2-rebased').includes('2-rebased'), 'and its sweep keeps a merged worktree with uncommitted changes, with its branch');
  r = aep(repo, 'close', 'rebased');
  ok(r.code === 0 && r.out.kept?.[0]?.branch === '2-rebased' && fs.existsSync(rebasedSurface), 'a merged effort\'s worktree with uncommitted changes is kept, with its branch', r.out);
  fs.rmSync(path.join(rebasedSurface, 'stray.txt'));
  r = aep(repo, 'close', 'rebased');
  ok(r.code === 0 && r.out.deleted?.includes('2-rebased') && r.out.removed?.length === 1 && !fs.existsSync(rebasedSurface), 'close of a merged effort removes its worktree and deletes its branch', r.out);

  // A merged effort is not re-entered: open starts a new one.
  draft(repo, 'squashed');
  r = aep(repo, 'open', 'squashed');
  ok(r.code === 0 && r.out.opened === 'created' && r.out.effort === '3-squashed', 'open of a merged effort\'s slug starts a new effort', r.out);
  r = aep(repo, 'close', '1-squashed');
  ok(r.code === 0 && r.out.closed === 'merged', 'close of a merged effort says it merged', r.out);

  // Two squash merges touching one file: the first is still merged, judged
  // against its own squash commit and not the base that moved on after it.
  const squashOf = (name) => {
    const opened = aep(repo, 'open', name);
    write(opened.out.surface, 'CHANGELOG.md', `# Changes\n\n- ${name}\n${fs.existsSync(path.join(repo, 'CHANGELOG.md')) ? read(path.join(repo, 'CHANGELOG.md')).replace(/^# Changes\n\n/, '') : ''}`);
    git(opened.out.surface, 'add', '-A');
    git(opened.out.surface, 'commit', '-q', '-m', `${name} changelog`);
    tick(path.join(opened.out.surface, '.aep', 'efforts', opened.out.effort, 'spec.md'));
    aep(opened.out.surface, 'close', opened.out.effort);
    git(repo, 'merge', '-q', '--squash', opened.out.effort);
    git(repo, 'commit', '-q', '-m', `squash ${opened.out.effort}`);
    return opened.out;
  };
  draft(repo, 'first-log');
  const firstLog = squashOf('first-log');
  draft(repo, 'second-log');
  squashOf('second-log');
  ok(!efforts().includes(firstLog.effort), 'an effort squash-merged before another that touched the same file stays off the board', efforts());
  ok(!fs.existsSync(firstLog.surface) && !git(repo, 'branch', '--list', firstLog.effort).includes(firstLog.effort), 'and the status sweep tidies it: worktree removed, branch deleted');
  r = aep(repo, 'close', firstLog.effort);
  ok(r.code === 0 && r.out.closed === 'merged', 'and close after it says it merged', r.out);

  // Squash-merged, then committed to again: judged merged by the spec stamp,
  // but the later commit is work the base does not carry, so the branch stays.
  const commitAll = (tree, message) => {
    git(tree, 'add', '-A');
    git(tree, 'commit', '-q', '-m', message);
  };
  draft(repo, 'late');
  r = aep(repo, 'open', 'late');
  const late = r.out;
  write(late.surface, 'late.txt', 'one\n');
  commitAll(late.surface, 'work');
  tick(path.join(late.surface, '.aep', 'efforts', late.effort, 'spec.md'));
  aep(late.surface, 'close', late.effort);
  git(repo, 'merge', '-q', '--squash', late.effort);
  git(repo, 'commit', '-q', '-m', `squash ${late.effort}`);
  write(late.surface, 'late.txt', 'two, after the squash\n');
  commitAll(late.surface, 'work after the squash');
  r = aep(repo, 'close', late.effort);
  ok(r.code === 0 && r.out.kept?.some((item) => item.branch === late.effort && /does not carry/.test(item.reason)) && git(repo, 'branch', '--list', late.effort).includes(late.effort) && fs.existsSync(late.surface), 'a squash-merged branch with a commit made after the squash is kept, with its worktree', r.out);
  const lateOnBoard = (aep(repo, 'status', '--json').out?.boards?.[0]?.efforts ?? []).find((e) => e.effort === late.effort);
  ok(lateOnBoard?.waiting?.some((line) => /does not carry since its squash merge/.test(line)), 'and it stays on the board, saying what the base lacks', lateOnBoard ?? efforts());

  // Landed, its own branch gone, and another branch still holds its older copy.
  draft(repo, 'rehearsed');
  r = aep(repo, 'open', 'rehearsed');
  const rehearsed = r.out;
  write(rehearsed.surface, 'rehearsed.txt', 'one\n');
  commitAll(rehearsed.surface, 'work');
  git(repo, 'branch', 'trial/rehearsal', rehearsed.effort);
  git(repo, 'branch', 't3/its-own', rehearsed.effort);
  tick(path.join(rehearsed.surface, '.aep', 'efforts', rehearsed.effort, 'spec.md'));
  write(rehearsed.surface, 'rehearsed.txt', 'two\n');
  commitAll(rehearsed.surface, 'more work');
  aep(rehearsed.surface, 'close', rehearsed.effort);
  const closedAt = git(repo, 'rev-parse', rehearsed.effort).trim();
  git(repo, 'merge', '-q', '--squash', rehearsed.effort);
  git(repo, 'commit', '-q', '-m', `squash ${rehearsed.effort}`);
  aep(repo, 'close', rehearsed.effort);
  ok(!git(repo, 'branch', '--list', rehearsed.effort).includes(rehearsed.effort) && !efforts().includes(rehearsed.effort), 'a landed effort is not reopened by another branch that holds its unfinished copy', efforts());
  // A runtime's own branch, closed there and committed to after the squash, still is its work.
  git(repo, 'branch', '-f', 't3/its-own', closedAt);
  const own = path.join(path.dirname(repo), 'its-own');
  git(repo, 'worktree', 'add', '-q', own, 't3/its-own');
  write(own, 'rehearsed.txt', 'three, after the squash\n');
  commitAll(own, 'work after the squash');
  ok(efforts().includes(rehearsed.effort), 'while a branch that closed it and went on after the squash still shows', efforts());
  git(repo, 'worktree', 'remove', '--force', own);
  git(repo, 'branch', '-D', 't3/its-own', 'trial/rehearsal');

  // Squash-merged before close ran: the base carries the spec still
  // `accepted`, and the branch whole. It has merged; nothing is lost.
  // An open effort beside it, opened first (an open sweeps), unmerged, still refuses as before.
  draft(repo, 'unmerged');
  r = aep(repo, 'open', 'unmerged');
  const unmerged = r.out;
  write(unmerged.surface, 'unmerged.txt', 'not on the base\n');
  commitAll(unmerged.surface, 'work');
  tick(path.join(unmerged.surface, '.aep', 'efforts', unmerged.effort, 'spec.md'));
  commitAll(unmerged.surface, 'tick');
  draft(repo, 'early');
  r = aep(repo, 'open', 'early');
  const early = r.out;
  write(early.surface, 'early.txt', 'one\n');
  commitAll(early.surface, 'work');
  tick(path.join(early.surface, '.aep', 'efforts', early.effort, 'spec.md'));
  commitAll(early.surface, 'tick');
  const earlyTip = git(early.surface, 'rev-parse', 'HEAD');
  git(repo, 'merge', '-q', '--squash', early.effort);
  git(repo, 'commit', '-q', '-m', `squash ${early.effort}`);
  ok(/^status: accepted$/m.test(read(path.join(repo, '.aep', 'efforts', early.effort, 'spec.md'))), 'the early-squash fixture leaves the spec accepted on the base');
  write(repo, 'moved.txt', 'the base moves on\n');
  commitAll(repo, 'chore: the base moves on');
  r = aep(repo, 'close', early.effort);
  ok(r.code === 0 && r.out.closed === 'merged' && r.out.deleted?.includes(early.effort) && !fs.existsSync(early.surface), 'close of an effort squash-merged before close ran removes its worktree and deletes its branch', r.out);
  r = aep(repo, 'close', early.effort);
  ok(r.code === 0 && r.out.closed === 'merged', 'and run again, it says it merged', r.out);
  r = aep(repo, 'close', unmerged.effort);
  ok(r.code === 1 && /is behind main/.test(r.out.stop ?? '') && fs.existsSync(unmerged.surface), 'an effort with work the base lacks still refuses to close', r.out);
  ok(efforts().includes(unmerged.effort) && !efforts().includes(early.effort), 'and the board shows the unmerged one, not the early squash', efforts());
  // Stamped later by another change, the early squash is still the merge: a
  // branch left at its old tip still reads as merged, not as work after it.
  draft(repo, 'stamp-later');
  r = aep(repo, 'open', 'stamp-later');
  const restamp = r.out;
  const earlySpec = path.join(restamp.surface, '.aep', 'efforts', early.effort, 'spec.md');
  fs.writeFileSync(earlySpec, read(earlySpec).replace(/^status: accepted$/m, 'status: implemented'), 'utf8');
  write(restamp.surface, 'early.txt', 'one, then changed by another effort\n');
  commitAll(restamp.surface, 'stamp and change');
  git(repo, 'merge', '-q', '--squash', restamp.effort);
  git(repo, 'commit', '-q', '-m', `squash ${restamp.effort}`);
  git(repo, 'branch', early.effort, earlyTip);
  r = aep(repo, 'close', early.effort);
  ok(r.code === 0 && r.out.closed === 'merged' && r.out.deleted?.includes(early.effort), 'an early squash stamped later by another change still reads as merged', r.out);

  // Squash-merged before close ran, then a commit that only deletes a file:
  // the net diff no longer names it, but the commit is work the base lacks.
  draft(repo, 'dropped');
  r = aep(repo, 'open', 'dropped');
  const dropped = r.out;
  write(dropped.surface, 'keep.txt', 'kept\n');
  write(dropped.surface, 'drop.txt', 'dropped later\n');
  commitAll(dropped.surface, 'work');
  git(repo, 'merge', '-q', '--squash', dropped.effort);
  git(repo, 'commit', '-q', '-m', `squash ${dropped.effort}`);
  fs.rmSync(path.join(dropped.surface, 'drop.txt'));
  commitAll(dropped.surface, 'drop a file after the squash');
  r = aep(repo, 'close', dropped.effort);
  ok(r.code !== 0 && git(repo, 'branch', '--list', dropped.effort).includes(dropped.effort) && fs.existsSync(dropped.surface), 'a commit after an early squash that only deletes a file keeps the branch and its worktree', r.out);

  // A remote not named origin, and a default branch that tracks nothing: the
  // merge lands on the remote, and the local default branch has not seen it.
  {
    const far = installedRepo('merged-remote');
    const hub = path.join(TMP, 'merged-remote-hub.git');
    git(TMP, 'init', '-q', '--bare', hub);
    git(far, 'remote', 'add', 'hub', hub);
    git(far, 'push', '-q', 'hub', 'main');
    const farAep = aepIn(far);
    draft(far, 'faraway');
    const opened = farAep(far, 'open', 'faraway');
    write(opened.out.surface, 'far.txt', 'far\n');
    git(opened.out.surface, 'add', '-A');
    git(opened.out.surface, 'commit', '-q', '-m', 'work');
    tick(path.join(opened.out.surface, '.aep', 'efforts', '1-faraway', 'spec.md'));
    farAep(far, 'close', 'faraway');
    git(far, 'merge', '-q', '--squash', '1-faraway');
    git(far, 'commit', '-q', '-m', 'squash 1-faraway');
    git(far, 'push', '-q', 'hub', 'main');
    git(far, 'reset', '-q', '--hard', 'HEAD~1');
    const tidied = farAep(far, 'close', 'faraway');
    ok(tidied.code === 0 && tidied.out.deleted?.includes('1-faraway'), 'with no upstream, close reads the only remote and deletes a branch merged there', tidied.out);
    ok(git(far, 'rev-parse', 'main') === git(far, 'rev-parse', 'hub/main'), 'and fast-forwards the local default branch to it');

    // What an effort builds on is read from the remote, fetched: an effort
    // merged there from another clone, its local branch still here, has merged.
    draft(far, 'dep');
    const dep = farAep(far, 'open', 'dep');
    write(dep.out.surface, 'dep.txt', 'dep\n');
    git(dep.out.surface, 'add', '-A');
    git(dep.out.surface, 'commit', '-q', '-m', 'work');
    tick(path.join(dep.out.surface, '.aep', 'efforts', dep.out.effort, 'spec.md'));
    farAep(far, 'close', dep.out.effort);
    git(far, 'push', '-q', 'hub', dep.out.effort);
    const other = path.join(TMP, 'merged-remote-other');
    git(TMP, 'clone', '-q', hub, other);
    git(other, 'merge', '-q', '--squash', `origin/${dep.out.effort}`);
    git(other, 'commit', '-q', '-m', `squash ${dep.out.effort}`);
    git(other, 'push', '-q', 'origin', 'main');
    ok(spawnSync('git', ['cat-file', '-e', `hub/main:.aep/efforts/${dep.out.effort}/spec.md`], { cwd: far, env: ENV }).status !== 0, 'the dependency merged from another clone, unseen by this one');
    draft(far, 'side');
    const side = farAep(far, 'open', 'side');
    write(side.out.surface, 'side.txt', 'side\n');
    git(side.out.surface, 'add', '-A');
    git(side.out.surface, 'commit', '-q', '-m', 'work');
    draft(far, 'next', ['works'], `builds-on: [${dep.out.effort}]\nallow: [stack]\n`);
    const next = farAep(far, 'open', 'next', '--on', side.out.effort);
    ok(next.code === 0 && next.out.base === side.out.effort, '--on stacks where the other effort it builds on merged on the remote, its local branch left over', next.out);
    ok(next.code === 0 && next.out.builds_on.some((need) => need.effort === dep.out.effort && need.state === 'merged'), 'and reports that effort merged', next.out);
  }
  draft(repo, 'again');
  r = aep(repo, 'open', 'again', '--number', '1');
  ok(r.code === 1 && /numbered 1 already exists/.test(r.out.stop ?? ''), 'a merged effort\'s number is refused', r.out);
});

section('disk', async () => {
  const run = (repo, env = {}) => {
    const script = path.join(repo, '.aep', 'scripts', 'aep.mjs');
    const full = { ...ENV, ...env };
    for (const [name, value] of Object.entries(env)) if (value === undefined) delete full[name];
    return (cwd, ...cmd) => {
      const result = node(script, cmd, { cwd, env: full });
      return { code: result.code, out: json(result.stdout) ?? result.stdout, err: result.stderr };
    };
  };
  const setting = (repo, field, value) => {
    const vc = path.join(repo, '.aep', 'settings.md');
    const text = read(vc);
    fs.writeFileSync(vc, new RegExp(`^${field}:`, 'm').test(text) ? text.replace(new RegExp(`^${field}: .*$`, 'm'), `${field}: ${value}`) : text.replace(/\n---\n/, `\n${field}: ${value}\n---\n`), 'utf8');
    git(repo, 'commit', '-q', '-am', `${field}: ${value}`);
  };
  const commitAll = (tree, message) => {
    git(tree, 'add', '-A');
    git(tree, 'commit', '-q', '-m', message);
  };
  const worktrees = (repo) => git(repo, 'worktree', 'list', '--porcelain').split('\n').filter((l) => l.startsWith('worktree ')).map((l) => path.resolve(l.slice(9)));
  const branches = (repo) => git(repo, 'for-each-ref', '--format=%(refname:short)', 'refs/heads').split('\n').filter(Boolean);

  // Free space: the repository's floor refuses before anything is made; the
  // machine's environment overrides it; the mark below it warns.
  {
    const repo = installedRepo('disk-floor');
    setting(repo, 'disk-floor', '999999');
    const unset = { AEP_DISK_FLOOR: undefined, AEP_DISK_WARN: undefined };
    draft(repo, 'roomy');
    let r = run(repo, unset)(repo, 'open', 'roomy');
    ok(r.code === 1 && /below disk-floor 999999 GB/.test(r.out.stop ?? '') && /aep status/.test(r.out.stop ?? ''), 'open refuses below disk-floor, and says what frees space', r.out);
    ok(!branches(repo).some((name) => name.endsWith('-roomy')) && worktrees(repo).length === 1 && fs.existsSync(path.join(repo, '.aep', 'scratch', 'roomy', 'spec.md')), 'and makes no branch and no worktree, keeping the draft', branches(repo));
    r = run(repo, { AEP_DISK_FLOOR: '0', AEP_DISK_WARN: '999999' })(repo, 'open', 'roomy');
    ok(r.code === 0 && r.out.opened === 'created', 'AEP_DISK_FLOOR overrides the repository\'s floor on one machine', r.out);
    ok(r.out.warnings?.some((line) => /below disk-warn 999999 GB/.test(line)) && /Warning:/.test(r.out.summary ?? ''), 'below disk-warn, open warns in its output and summary', r.out);
    const surface = r.out.surface;
    git(repo, 'worktree', 'remove', '--force', surface);
    r = run(repo, unset)(repo, 'open', 'roomy');
    ok(r.code === 1 && /disk-floor/.test(r.out.stop ?? '') && !fs.existsSync(surface), 'recreating a worktree is refused below the floor too', r.out);
    r = run(repo)(repo, 'open', 'roomy');
    ok(r.code === 0 && r.out.opened === 'recreated', 'and goes ahead above it', r.out);
    r = run(repo, unset)(repo, 'open', 'roomy');
    ok(r.code === 0 && r.out.opened === 'reentered' && r.out.warnings?.some((line) => /disk-floor/.test(line)), 're-entering a worktree that exists only warns, since nothing is made', r.out);
    const board = run(repo, unset)(repo, 'status', '--json').out?.boards?.[0];
    ok(typeof board?.disk?.free_gb === 'number' && board.disk.floor_gb === 999999 && board.disk.level === 'refuse', 'status --json reports free space against the floor', board?.disk);
    ok(typeof board?.efforts?.[0]?.size_bytes === 'number', 'and the disk each worktree uses', board?.efforts?.[0]);
    const text = run(repo, unset)(repo, 'status').out;
    ok(/disk: [\d.]+ GB free/.test(text) && /Waiting on you:[\s\S]*disk-floor/.test(text), 'the board prints the free space, and low space waits on the human', text);
  }

  // Builders: one isolated worktree beside the surface by default, never more,
  // released only when its work is on the effort branch.
  {
    const repo = installedRepo('disk-builders');
    const aep = run(repo);
    draft(repo, 'parallel');
    const opened = aep(repo, 'open', 'parallel').out;
    let r = aep(repo, 'builder', opened.effort);
    const b1 = path.join(repo, '.aep', 'worktrees', `${opened.effort}.b1`);
    ok(r.code === 0 && r.out.surface === b1 && fs.existsSync(path.join(b1, '.aep', 'efforts', opened.effort, 'spec.md')), 'aep builder makes a worktree beside the surface, never inside it', r.out);
    eq(git(b1, 'rev-parse', 'HEAD'), git(repo, 'rev-parse', opened.effort), 'detached at the tip of the effort branch');
    ok(spawnSync('git', ['symbolic-ref', '-q', 'HEAD'], { cwd: b1, env: ENV }).status !== 0, 'on no branch of its own');
    r = aep(repo, 'builder', opened.effort);
    ok(r.code === 1 && /1 builder worktree of the 1 builder-worktrees allows/.test(r.out.stop ?? ''), 'a second one is refused at the default cap of 1', r.out);
    ok(r.out.stop?.includes(b1), 'naming the one there is');
    write(b1, 'slice.txt', 'built in isolation\n');
    commitAll(b1, 'feat: the slice');
    const slice = git(b1, 'rev-parse', 'HEAD');
    r = aep(repo, 'builder', opened.effort, '--release', 'b1');
    ok(r.code === 1 && r.out.kept?.[0]?.reason?.includes('no branch holds') && fs.existsSync(b1), 'a release refuses a builder whose commits no branch carries', r.out);
    git(opened.surface, 'cherry-pick', slice);
    r = aep(repo, 'builder', opened.effort, '--release', 'b1');
    ok(r.code === 0 && r.out.released?.includes(b1) && !fs.existsSync(b1) && !worktrees(repo).includes(b1), 'once cherry-picked into the effort branch, release removes it', r.out);
    // A removal recorded at b1 and never finished, then b1 made again on the same commit.
    const removing = path.join(repo, '.aep', 'worktrees', '.removing.json');
    const recordB1 = () => write(repo, '.aep/worktrees/.removing.json', `${JSON.stringify([{ path: b1, branch: null, head: git(opened.surface, 'rev-parse', 'HEAD'), since: '2026-12-07' }])}\n`);
    recordB1();
    r = aep(repo, 'builder', opened.effort);
    ok(r.code === 0 && r.out.builder === `${opened.effort}.b1`, 'the freed slot is used again', r.out);
    ok(!fs.existsSync(removing) || !read(removing).includes(`${opened.effort}.b1`), 'and the removal recorded at its path is dropped', fs.existsSync(removing) ? read(removing) : null);
    write(r.out.surface, 'loose.txt', 'uncommitted\n');
    recordB1();
    r = aep(repo, 'status', '--json');
    ok(fs.existsSync(path.join(b1, 'loose.txt')), 'a sweep never deletes new work in a worktree made at a recorded path on the same commit', r.out?.boards?.[0]?.swept ?? r.out);
    const spec = path.join(opened.surface, '.aep', 'efforts', opened.effort, 'spec.md');
    tick(spec);
    r = aep(repo, 'close', opened.effort);
    ok(r.code === 1 && /hold.*work not on/.test(r.out.stop ?? '') && fs.existsSync(opened.surface), 'close refuses while a builder worktree holds work, keeping everything', r.out);
    r = aep(repo, 'builder', opened.effort, '--release', 'all', '--discard');
    ok(r.code === 0 && r.out.released?.length === 1, '--discard releases it anyway', r.out);

    // A worktree made inside the surface by hand counts toward the cap, and goes at the close.
    const nested = path.join(opened.surface, '.aep', 'worktrees', `${opened.effort}-by-hand`);
    git(opened.surface, 'worktree', 'add', '-q', '--detach', nested, 'HEAD');
    r = aep(repo, 'builder', opened.effort);
    ok(r.code === 1 && r.out.stop?.includes(nested), 'a worktree nested in the surface by hand fills the cap', r.out);
    write(nested, 'nested.txt', 'uncommitted\n');
    r = aep(repo, 'close', opened.effort);
    ok(r.code === 1 && r.out.builders?.includes(nested), 'its uncommitted work stops the close', r.out);
    fs.rmSync(path.join(nested, 'nested.txt'));
    r = aep(repo, 'close', opened.effort);
    ok(r.code === 0 && r.out.removed === true && !fs.existsSync(nested) && !fs.existsSync(opened.surface), 'with nothing in it, close removes it with the surface', r.out);
    ok(worktrees(repo).length === 1, 'and git lists only the main checkout', worktrees(repo));

    setting(repo, 'builder-worktrees', '0');
    draft(repo, 'shared');
    const shared = aep(repo, 'open', 'shared').out;
    r = aep(repo, 'builder', shared.effort);
    ok(r.code === 1 && /builder-worktrees is 0 in the settings/.test(r.out.stop ?? ''), 'builder-worktrees: 0 refuses every isolated builder', r.out);
    setting(repo, 'builder-worktrees', '1');
    r = run(repo, { AEP_DISK_FLOOR: '999999' })(repo, 'builder', shared.effort);
    ok(r.code === 1 && /disk-floor/.test(r.out.stop ?? '') && !fs.existsSync(path.join(repo, '.aep', 'worktrees', `${shared.effort}.b1`)), 'a builder worktree is refused below the floor', r.out);

    // A removal cut short: tracked files gone, what a deleted .gitignore hid now untracked.
    r = aep(repo, 'builder', shared.effort);
    const half = r.out.surface;
    ok(r.code === 0 && fs.existsSync(path.join(half, '.aep', 'efforts', shared.effort, 'spec.md')), 'a builder worktree is checked out in full', r.out);
    fs.rmSync(path.join(half, '.aep', 'efforts', shared.effort, 'spec.md'));
    write(half, 'node_modules/left/index.js', 'left by the removal\n');
    write(repo, '.aep/worktrees/.removing.json', `${JSON.stringify([{ path: half, branch: null, head: git(half, 'rev-parse', 'HEAD'), since: '2026-12-07' }])}\n`);
    r = aep(repo, 'status', '--json');
    ok(!fs.existsSync(half) && !worktrees(repo).includes(half), 'the sweep finishes a removal cut short, its leftovers taken for what they are', r.out?.boards?.[0]?.swept ?? r.out);
  }

  // Drive letters and long paths, through the Windows stand-in.
  {
    const repo = installedRepo('disk-letters');
    const state = path.join(TMP, 'disk-letters-state.json');
    const elsewhere = tempDir('disk-letters-elsewhere');
    const aep = run(repo, { AEP_WINDOWS_STATE: state });
    const letters = () => json(read(state)).letters;
    draft(repo, 'mapped');
    fs.writeFileSync(state, JSON.stringify({ letters: {}, longPaths: 0 }));
    let r = aep(repo, 'open', 'mapped');
    ok(r.code === 0 && r.out.warnings?.some((line) => /LongPathsEnabled/.test(line) && /New-ItemProperty/.test(line)), 'with long paths off, open warns and names the command that turns them on', r.out);
    eq(git(repo, 'config', '--local', '--get', 'core.longpaths'), 'true', 'and sets core.longpaths on the repository');
    const surface = r.out.surface;
    setting(repo, 'long-paths', 'required');
    draft(repo, 'deep');
    r = aep(repo, 'open', 'deep');
    ok(r.code === 1 && /long-paths: required/.test(r.out.stop ?? '') && fs.existsSync(path.join(repo, '.aep', 'scratch', 'deep', 'spec.md')), 'long-paths: required refuses to make a worktree while they are off', r.out);
    fs.writeFileSync(state, JSON.stringify({
      longPaths: 1,
      letters: {
        'Q:': surface,
        'R:': path.join(surface, '.aep'),
        'S:': elsewhere,
        'T:': path.join(repo, '.aep', 'worktrees', '9-long-gone'),
      },
    }));
    r = aep(repo, 'open', 'deep');
    ok(r.code === 0, 'with long paths on, it opens', r.out);
    ok(r.out.swept?.letters?.includes('T:') && letters()['T:'] === undefined, 'the sweep before it releases a letter into the project whose folder is gone', r.out.swept);
    fs.writeFileSync(state, JSON.stringify({ ...json(read(state)), letters: { ...letters(), 'T:': path.join(repo, '.aep', 'worktrees', '9-long-gone') } }));
    const listed = aep(repo, 'status', '--json');
    ok(listed.out?.boards?.[0]?.swept?.letters?.includes('T:') && letters()['T:'] === undefined, 'and so does status', listed.out?.boards?.[0]?.swept);
    const board = listed.out?.boards?.[0]?.disk;
    ok(board?.letters?.some((item) => item.letter === 'Q:') && !board.letters.some((item) => item.letter === 'S:'), 'and lists the letters into the project, not others', board?.letters);
    tick(path.join(surface, '.aep', 'efforts', '1-mapped', 'spec.md'));
    commitAll(surface, 'chore: tick');
    git(surface, 'merge', '-q', '--no-edit', 'main');
    r = aep(repo, 'close', 'mapped');
    ok(r.code === 0 && ['Q:', 'R:'].every((letter) => r.out.letters?.includes(letter)), 'close releases every letter into the worktree or below it', r.out);
    ok(letters()['Q:'] === undefined && letters()['R:'] === undefined && letters()['S:'] === elsewhere, 'and leaves a letter elsewhere alone', letters());
  }

  // A removal a process holds part of: the rest goes, the record stays, and a
  // later status finishes it.
  {
    const repo = installedRepo('disk-held');
    const aep = run(repo);
    draft(repo, 'held');
    const opened = aep(repo, 'open', 'held').out;
    const held = path.join(opened.surface, 'build', 'held');
    fs.mkdirSync(held, { recursive: true });
    write(opened.surface, 'build/big.bin', 'x'.repeat(4096));
    // A link out of the worktree: removed itself, never what it points to.
    const outside = tempDir('disk-held-outside');
    write(outside, 'keep.txt', 'not the worktree\'s\n');
    fs.symlinkSync(outside, path.join(opened.surface, 'build', 'linked'), process.platform === 'win32' ? 'junction' : 'dir');
    const vcIgnore = path.join(opened.surface, '.gitignore');
    fs.appendFileSync(vcIgnore, 'build/\n');
    commitAll(opened.surface, 'chore: ignore build');
    tick(path.join(opened.surface, '.aep', 'efforts', opened.effort, 'spec.md'));
    let holder = null;
    if (process.platform === 'win32') {
      holder = (await import('node:child_process')).spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { cwd: held, stdio: 'ignore' });
      await new Promise((resolve) => setTimeout(resolve, 400));
    } else {
      // A folder no file in it can leave: held, as a process standing in it holds it on Windows.
      write(held, 'stuck.txt', 'held\n');
      fs.chmodSync(held, 0o555);
    }
    let r = aep(repo, 'close', opened.effort);
    const record = path.join(repo, '.aep', 'worktrees', '.removing.json');
    ok(r.code === 0 && r.out.closed === 'clean' && r.out.removed === false && /could not be deleted/.test(r.out.summary ?? ''), 'close says what it could not delete, and what finishes it', r.out);
    ok(!fs.existsSync(path.join(opened.surface, 'build', 'big.bin')) && !fs.existsSync(path.join(opened.surface, '.aep')), 'everything not held is gone', listFiles(opened.surface));
    ok(fs.existsSync(path.join(outside, 'keep.txt')), 'a link out of the worktree is removed without following it');
    ok(json(read(record))?.some((item) => item.path === opened.surface), 'the unfinished removal is recorded', fs.existsSync(record) ? read(record) : 'no record');
    ok(!worktrees(repo).includes(opened.surface) && branches(repo).includes(opened.effort), 'git no longer lists the worktree, and the branch is kept', worktrees(repo));
    let board = aep(repo, 'status', '--json').out?.boards?.[0];
    ok(board?.disk?.leftovers?.some((item) => item.path === opened.surface), 'while it is held, status lists it as left on disk', board?.disk);
    if (holder) {
      holder.kill();
      await new Promise((resolve) => holder.on('exit', resolve));
    } else fs.chmodSync(held, 0o755);
    board = aep(repo, 'status', '--json').out?.boards?.[0];
    ok(board?.swept?.removed?.includes(opened.surface) && !fs.existsSync(opened.surface) && !fs.existsSync(record), 'once released, status finishes the removal and drops the record', board?.swept);
    r = aep(repo, 'open', opened.effort);
    ok(r.code === 0 && r.out.opened === 'recreated', 'and the effort can be re-entered at the same path', r.out);
  }

  // A runtime's worktree, outside .aep/worktrees/, whose removal a process
  // holds: it stays locked, so git keeps listing it and the record stays
  // trusted, until a later status finishes it and lets it go.
  {
    const alike = (a, b) => typeof a === 'string' && typeof b === 'string' && path.resolve(a).replace(/\\/g, '/').toLowerCase() === path.resolve(b).replace(/\\/g, '/').toLowerCase();
    const repo = installedRepo('disk-held-runtime');
    const aep = run(repo);
    const surface = path.join(tempDir('disk-runtime-surface'), 'surface');
    // What stands in for a held file is ignored, as build output is: an
    // untracked file would read as new work in a worktree made there since.
    fs.appendFileSync(path.join(repo, '.gitignore'), 'build/\n');
    commitAll(repo, 'chore: ignore build');
    git(repo, 'worktree', 'add', '-q', '-b', '70-runtime', surface);
    const held = path.join(surface, 'build', 'held');
    fs.mkdirSync(held, { recursive: true });
    const tree = (await load(path.join(SCRIPTS, 'aep.mjs'))).worktreeList(repo).find((item) => alike(item.path, surface));
    const record = path.join(repo, '.aep', 'worktrees', '.removing.json');
    write(path.dirname(record), path.basename(record), JSON.stringify([{ path: tree.path, branch: tree.branch, head: tree.head, since: '2026-01-01' }]));
    let holder = null;
    if (process.platform === 'win32') {
      holder = (await import('node:child_process')).spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { cwd: held, stdio: 'ignore' });
      await new Promise((resolve) => setTimeout(resolve, 400));
    } else {
      write(held, 'stuck.txt', 'held\n');
      fs.chmodSync(held, 0o555);
    }
    let board = aep(repo, 'status', '--json').out?.boards?.[0];
    const listed = () => worktrees(repo).some((dir) => alike(dir, surface));
    ok(fs.existsSync(held) && listed() && json(read(record))?.some((item) => alike(item.path, surface)), 'a held removal of a runtime\'s worktree stays listed by git and recorded', { listed: worktrees(repo), record: fs.existsSync(record) ? read(record) : 'none' });
    board = aep(repo, 'status', '--json').out?.boards?.[0];
    ok(board?.disk?.leftovers?.some((item) => alike(item.path, surface)) && json(read(record))?.some((item) => alike(item.path, surface)), 'and a second status still knows it is unfinished', board?.disk?.leftovers);
    if (holder) {
      holder.kill();
      await new Promise((resolve) => holder.on('exit', resolve));
    } else fs.chmodSync(held, 0o755);
    board = aep(repo, 'status', '--json').out?.boards?.[0];
    ok(!fs.existsSync(surface) && !listed() && !fs.existsSync(record), 'once released, status finishes it, unlocks it and git lets it go', { exists: fs.existsSync(surface), listed: worktrees(repo), record: fs.existsSync(record) ? json(read(record)).map((item) => ({ ...item, path: undefined, head: undefined })) : null });
  }

  // What merged efforts left: status removes their worktrees and branches,
  // never an open effort's.
  {
    const repo = installedRepo('disk-merged');
    const aep = run(repo);
    draft(repo, 'finished');
    const done = aep(repo, 'open', 'finished').out;
    write(done.surface, 'finished.txt', 'done\n');
    commitAll(done.surface, 'feat: finished');
    tick(path.join(done.surface, '.aep', 'efforts', done.effort, 'spec.md'));
    aep(done.surface, 'close', done.effort);
    ok(fs.existsSync(done.surface), 'a close from inside keeps the worktree');
    draft(repo, 'running');
    const running = aep(repo, 'open', 'running').out;
    write(running.surface, 'wip.txt', 'not committed\n');
    ok(fs.existsSync(done.surface) && branches(repo).includes(done.effort), 'a sweep leaves a closed effort that has not merged', branches(repo));
    git(repo, 'merge', '-q', '--squash', done.effort);
    git(repo, 'commit', '-q', '-m', `squash ${done.effort}`);
    const board = aep(repo, 'status', '--json').out?.boards?.[0];
    ok(!fs.existsSync(done.surface) && !branches(repo).includes(done.effort), 'status removes a merged effort\'s worktree and deletes its branch', board?.swept);
    ok(fs.existsSync(path.join(running.surface, 'wip.txt')) && branches(repo).includes(running.effort), 'and never touches an open effort\'s worktree', branches(repo));
  }

  // Build output a worktree reaches outside itself: a junction on Windows (a
  // directory symlink elsewhere), or Cargo's build.target-dir. Close deletes
  // what is provably the worktree's own and nothing anyone else may use.
  const linkDir = (target, at) => {
    fs.mkdirSync(path.dirname(at), { recursive: true });
    fs.symlinkSync(target, at, process.platform === 'win32' ? 'junction' : 'dir');
  };
  const real = (dir) => fs.realpathSync.native(dir);
  const same = (a, b) => typeof a === 'string' && typeof b === 'string' && path.resolve(a).replace(/\\/g, '/').toLowerCase() === path.resolve(b).replace(/\\/g, '/').toLowerCase();
  const CACHE_TAG = 'Signature: 8a477f597d28d172789f06886806bc55\n# a cache\n';
  const teardownScript = [
    "const fs = require('node:fs');",
    "fs.appendFileSync('teardown.log', JSON.stringify({ cwd: process.cwd(), removed: process.env.AEP_REMOVED }) + '\\n');",
    "if (fs.existsSync('fail-teardown')) { console.error('teardown broke'); process.exit(3); }",
  ].join('\n');
  // Declares folders outside the checkout in the version-control rule, committed.
  const declareOutside = (repo, entries) => {
    const vc = path.join(repo, '.aep', 'settings.md');
    const list = entries.map((item) => `  - path: ${item.path.replace(/\\/g, '/')}\n    owner: ${item.owner}\n    cleanup: ${item.cleanup}\n`).join('');
    fs.writeFileSync(vc, read(vc).replace(/\n---\n/, `\noutside:\n${list}---\n`), 'utf8');
    git(repo, 'commit', '-q', '-am', 'outside: declared');
  };
  const teardownRuns = (repo) => (fs.existsSync(path.join(repo, 'teardown.log')) ? read(path.join(repo, 'teardown.log')).trim().split('\n').filter(Boolean).map((line) => json(line)) : []);
  {
    const repo = installedRepo('disk-reach');
    write(repo, 'teardown.cjs', `${teardownScript}\n`);
    fs.appendFileSync(path.join(repo, '.gitignore'), 'target\nbuild/\n.cargo/\nlinks/\nteardown.log\nfail-teardown\n');
    commitAll(repo, 'chore: a cleanup and ignored build links');
    const out = tempDir('disk-reach-out');
    declareOutside(repo, [{ path: out, owner: 'teardown.cjs', cleanup: 'node teardown.cjs' }]);
    const aep = run(repo);
    draft(repo, 'built');
    const opened = aep(repo, 'open', 'built').out;
    const surface = opened.surface;
    // Owned: named for the worktree, through `target`.
    const named = path.join(out, opened.effort);
    write(named, 'release/app.bin', 'x'.repeat(8192));
    linkDir(named, path.join(surface, 'target'));
    // Owned: cache-tagged, through a link two levels down.
    const tagged = path.join(out, 'cache');
    write(tagged, 'CACHEDIR.TAG', CACHE_TAG);
    write(tagged, 'obj.o', 'o');
    linkDir(tagged, path.join(surface, 'build', 'cache'));
    // Owned: Cargo's build.target-dir, its owner file naming the worktree.
    const cargo = path.join(out, 'cargo-target');
    write(cargo, '.worktree', `${surface}\n`);
    write(cargo, 'debug/dep.rlib', 'r');
    write(surface, '.cargo/config.toml', `[build]\ntarget-dir = '${cargo.replace(/\\/g, '/')}'\n`);
    // Kept: another live checkout reaches it too.
    const shared = path.join(out, 'shared');
    write(shared, 'CACHEDIR.TAG', CACHE_TAG);
    linkDir(shared, path.join(surface, 'links', 'shared'));
    linkDir(shared, path.join(repo, 'links', 'shared'));
    // Kept: its owner file gives it to another checkout, though it is cache-tagged.
    const theirs = path.join(out, 'theirs');
    write(theirs, 'CACHEDIR.TAG', CACHE_TAG);
    write(theirs, '.worktree', `${path.join(out, 'another-checkout')}\n`);
    linkDir(theirs, path.join(surface, 'links', 'theirs'));
    // Kept: nothing marks it.
    const plain = path.join(out, 'plain');
    write(plain, 'data.txt', 'someone\'s\n');
    linkDir(plain, path.join(surface, 'links', 'plain'));
    // Kept: a checkout of something else.
    const other = path.join(out, opened.effort.replace(/^\d+/, '900'));
    write(other, '.git/HEAD', 'ref: refs/heads/main\n');
    write(other, 'CACHEDIR.TAG', CACHE_TAG);
    linkDir(other, path.join(surface, 'links', 'other'));
    // Kept: a cache-tagged target inside another clone.
    const clone = path.join(out, 'clone');
    write(clone, '.git/HEAD', 'ref: refs/heads/main\n');
    write(clone, 'target/CACHEDIR.TAG', CACHE_TAG);
    write(clone, 'target/debug/x.o', 'o');
    linkDir(path.join(clone, 'target'), path.join(surface, 'links', 'clone'));
    // Kept: a folder holding the main checkout.
    linkDir(path.dirname(repo), path.join(surface, 'links', 'up'));
    // Kept: a linked file, never a folder it reaches.
    const file = path.join(out, 'secret.env');
    write(out, 'secret.env', 'TOKEN=1\n');
    let fileLinked = true;
    try {
      fs.symlinkSync(file, path.join(surface, 'links', 'secret.env'), 'file');
    } catch {
      fileLinked = false; // Windows without the symlink privilege.
    }
    tick(path.join(surface, '.aep', 'efforts', opened.effort, 'spec.md'));
    const r = aep(repo, 'close', opened.effort);
    ok(r.code === 0 && r.out.removed === true && !fs.existsSync(surface), 'close removes a worktree that reaches folders outside itself', r.out);
    ok(!fs.existsSync(named) && !fs.existsSync(tagged) && !fs.existsSync(cargo), 'and deletes the build output it owns: named for it, cache-tagged, or Cargo\'s target-dir whose owner file names it', listFiles(out));
    ok(r.out.build_output?.some((line) => line.includes('deleted its build output')) && /deleted its build output/.test(r.out.summary ?? ''), 'saying so in its output and summary', r.out);
    ok(fs.existsSync(path.join(shared, 'CACHEDIR.TAG')) && r.out.build_output?.some((line) => line.includes(real(shared)) && /another live checkout reaches it/.test(line)), 'it keeps a folder another live checkout reaches', r.out.build_output);
    ok(fs.existsSync(path.join(theirs, '.worktree')) && r.out.build_output?.some((line) => line.includes(real(theirs)) && /owner file names/.test(line)), 'and one whose owner file names another checkout', r.out.build_output);
    ok(fs.existsSync(path.join(plain, 'data.txt')) && r.out.build_output?.some((line) => line.includes(real(plain)) && /nothing marks it/.test(line)), 'and one nothing marks as its own', r.out.build_output);
    ok(fs.existsSync(path.join(other, '.git', 'HEAD')) && r.out.build_output?.some((line) => line.includes(real(other)) && /\.git/.test(line)), 'and a checkout of something else', r.out.build_output);
    ok(fs.existsSync(path.join(clone, 'target', 'debug', 'x.o')) && r.out.build_output?.some((line) => /lies in the checkout/.test(line) && line.includes(real(path.join(clone, 'target')))), 'and a cache-tagged target inside another clone', r.out.build_output);
    ok(fs.existsSync(path.join(repo, 'teardown.cjs')) && r.out.build_output?.some((line) => /holds the checkout/.test(line)), 'and a folder holding the main checkout, never entering the link to it', r.out.build_output);
    ok(!fileLinked || fs.existsSync(file), 'a linked file outside is never deleted');
    let runs = teardownRuns(repo);
    ok(runs.length === 1 && same(runs[0].cwd, repo) && runs[0].removed?.split(path.delimiter).some((item) => same(item, surface)), 'the outside: cleanup runs once, in the main checkout, with the removed worktree in AEP_REMOVED', runs);
    ok(r.out.cleanup?.[0]?.ok === true && /ran cleanup "node teardown\.cjs"/.test(r.out.summary ?? ''), 'and close reports it', r.out.cleanup);
    aep(repo, 'status', '--json');
    eq(teardownRuns(repo).length, 1, 'a command that removes no worktree runs no cleanup');

    // A worktree whose build output is held: the rest goes, the record keeps
    // the folder, and a later status finishes it. A failing cleanup is reported.
    draft(repo, 'heldout');
    const second = aep(repo, 'open', 'heldout').out;
    const heldTarget = path.join(out, second.effort);
    const pin = path.join(heldTarget, 'debug', 'pinned');
    fs.mkdirSync(pin, { recursive: true });
    write(heldTarget, 'debug/big.bin', 'y'.repeat(4096));
    linkDir(heldTarget, path.join(second.surface, 'target'));
    tick(path.join(second.surface, '.aep', 'efforts', second.effort, 'spec.md'));
    let holder = null;
    if (process.platform === 'win32') {
      holder = (await import('node:child_process')).spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { cwd: pin, stdio: 'ignore' });
      await new Promise((resolve) => setTimeout(resolve, 400));
    } else {
      write(pin, 'stuck.txt', 'held\n');
      fs.chmodSync(pin, 0o555);
    }
    write(repo, 'fail-teardown', '1\n');
    const closed = aep(repo, 'close', second.effort);
    const record = path.join(repo, '.aep', 'worktrees', '.removing.json');
    ok(closed.code === 0 && closed.out.removed === true && fs.existsSync(pin) && !fs.existsSync(path.join(heldTarget, 'debug', 'big.bin')), 'a held folder in the build output stays; the rest of it goes', closed.out);
    ok(json(fs.existsSync(record) ? read(record) : 'null')?.some((item) => item.reach?.some((target) => same(target, heldTarget))), 'the unfinished deletion is recorded', fs.existsSync(record) ? read(record) : 'no record');
    ok(closed.out.cleanup?.[0]?.ok === false && /failed \(exit 3\): teardown broke/.test(closed.out.summary ?? ''), 'a failing cleanup is reported, not thrown', closed.out);
    fs.rmSync(path.join(repo, 'fail-teardown'));
    let board = aep(repo, 'status', '--json').out?.boards?.[0];
    ok(board?.disk?.leftovers?.some((item) => same(item.path, heldTarget) && /removal is unfinished/.test(item.reason)), 'while held, status lists it as left on disk', board?.disk?.leftovers);
    if (holder) {
      holder.kill();
      await new Promise((resolve) => holder.on('exit', resolve));
    } else fs.chmodSync(pin, 0o755);
    board = aep(repo, 'status', '--json').out?.boards?.[0];
    ok(!fs.existsSync(heldTarget) && !fs.existsSync(record), 'once released, status finishes it and drops the record', board?.swept);
    runs = teardownRuns(repo);
    ok(runs.length === 3 && runs[2].removed?.split(path.delimiter).some((item) => same(item, second.surface)), 'and finishing it runs the cleanup again', runs);

    // A worktree a process holds whole: nothing went, so no cleanup runs, on
    // close or on the sweeps that retry it.
    if (process.platform === 'win32') {
      draft(repo, 'heldtree');
      const third = aep(repo, 'open', 'heldtree').out;
      tick(path.join(third.surface, '.aep', 'efforts', third.effort, 'spec.md'));
      const inTree = path.join(third.surface, 'stuck');
      fs.mkdirSync(inTree, { recursive: true });
      const stander = (await import('node:child_process')).spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { cwd: inTree, stdio: 'ignore' });
      await new Promise((resolve) => setTimeout(resolve, 400));
      const before = teardownRuns(repo).length;
      const held = aep(repo, 'close', third.effort);
      aep(repo, 'status', '--json');
      const after = teardownRuns(repo).length;
      stander.kill();
      await new Promise((resolve) => stander.on('exit', resolve));
      ok(held.out.removed !== true && after === before, 'a worktree a process holds runs no cleanup, on close or on the next status', { removed: held.out.removed, before, after });
      aep(repo, 'status', '--json');
      ok(!fs.existsSync(third.surface) && teardownRuns(repo).length === before + 1, 'once released, the sweep removes it and the cleanup runs', teardownRuns(repo).length);
    }
  }

  // Status: sizes that follow links, the culprits below the mark, and what
  // closed efforts left, remembered or found beside a known target.
  {
    const repo = installedRepo('disk-reach-status');
    fs.appendFileSync(path.join(repo, '.gitignore'), 'target\n');
    commitAll(repo, 'chore: ignore target');
    const aep = run(repo, { AEP_DISK_FLOOR: '0', AEP_DISK_WARN: '999999' });
    const out = tempDir('disk-reach-status-out');
    draft(repo, 'sizing');
    const sizing = aep(repo, 'open', 'sizing').out;
    const sizingTarget = path.join(out, sizing.effort);
    write(sizingTarget, 'release/app.bin', 'z'.repeat(3 * 1024 * 1024));
    linkDir(sizingTarget, path.join(sizing.surface, 'target'));
    draft(repo, 'staying');
    const staying = aep(repo, 'open', 'staying').out;
    const stayingTarget = path.join(out, staying.effort);
    write(stayingTarget, 'debug/lib.rlib', 'l'.repeat(1024 * 1024));
    linkDir(stayingTarget, path.join(staying.surface, 'target'));
    let listed = aep(repo, 'status', '--json').out?.boards?.[0];
    const effort = listed?.efforts?.find((item) => item.effort === sizing.effort);
    ok(effort?.size_bytes >= 3 * 1024 * 1024 && effort.reach?.length === 1 && same(effort.reach[0].path, real(sizingTarget)) && effort.reach[0].via === 'target' && effort.reach[0].size_bytes >= 3 * 1024 * 1024, 'status counts what a worktree reaches in its size, naming each folder', effort);
    ok(effort?.size_bytes < effort?.reach?.[0]?.size_bytes + 2 * 1024 * 1024, 'and counts the linked folder once', effort);
    const warning = listed?.disk?.warnings?.find((line) => /below disk-warn/.test(line)) ?? '';
    ok(/Using the most: /.test(warning) && warning.indexOf(sizing.effort) > -1 && warning.indexOf(sizing.effort) < warning.indexOf(staying.effort), 'below disk-warn, status names what uses the most, largest first', warning);
    const text = aep(repo, 'status').out;
    ok(text.includes(`of it in ${real(sizingTarget)}, through target`), 'and the board says where outside the worktree its size sits', text);
    ok(json(read(path.join(repo, '.aep', 'worktrees', '.reach.json')))?.[sizing.surface]?.some((item) => same(item, real(sizingTarget))), 'status remembers what each worktree reaches', read(path.join(repo, '.aep', 'worktrees', '.reach.json')));
    ok(listed?.disk?.warnings?.some((line) => /2 folders outside the checkout that worktrees build into are not declared: /.test(line) && line.includes(real(sizingTarget)) && /Declare each under outside:/.test(line)), 'status warns of folders worktrees build into that no outside: entry declares', listed?.disk?.warnings);
    // Folders at a drive root made for this repository's efforts are named:
    // one holding a folder named for an effort, or an owner file naming one of
    // its worktrees. Another project's build output, the system's folders and
    // declared ones are not.
    const scan = tempDir('disk-scan-root');
    write(scan, `builds/t/${staying.effort}/debug/x.bin`, 'x');
    write(scan, 'deep/a/b/.worktree', `${path.join(repo, '.aep', 'worktrees', '40-gone').replace(/\\/g, '/')}\n`);
    write(scan, 'theirs/t/12-their-effort/.worktree', `${path.join(out, 'other-repo', '.aep', 'worktrees', '12-their-effort')}\n`);
    write(scan, 'tool/proj/Cargo.toml', '[package]\n');
    write(scan, 'tool/proj/target/.rustc_info.json', '{}');
    write(scan, 'photos/2020/a.jpg', 'jpg');
    write(scan, 'Windows/System32/x/package.json', '{}');
    write(scan, '$Recycle.Bin/s/node_modules/x', 'x');
    write(scan, 'decl/repo/.git/HEAD', 'ref\n');
    declareOutside(repo, [{ path: path.join(scan, 'decl'), owner: 'tools/decl.mjs', cleanup: 'node tools/decl.mjs' }, { path: real(out), owner: 'tools/target.mjs', cleanup: 'node tools/target.mjs' }]);
    const scanned = run(repo, { AEP_DISK_FLOOR: '0', AEP_DISK_WARN: '999999', AEP_SCAN_ROOT: scan })(repo, 'status', '--json').out?.boards?.[0];
    const made = (scanned?.disk?.undeclared?.made ?? []).map((item) => path.basename(item.path)).sort();
    eq(made, ['builds', 'deep'], 'status names folders at a drive root holding a folder named for an effort or an owner file naming a worktree, and no other project\'s', scanned?.disk?.undeclared);
    ok(scanned?.disk?.warnings?.some((line) => /at the drive root hold build output of this repository's efforts, and no outside: entry declares them: declare each/.test(line)), 'with a warning that says to declare or remove them', scanned?.disk?.warnings);
    ok((scanned?.disk?.undeclared?.reach ?? []).length === 0 && !scanned?.disk?.warnings?.some((line) => /build into/.test(line)), 'and once outside: declares what the worktrees reach, that warning goes', scanned?.disk);
    const { boardFor } = await load(path.join(repo, '.aep', 'scripts', 'aep.mjs'));
    const before = process.env.AEP_DISK_WARN;
    process.env.AEP_DISK_WARN = '999999';
    const quick = boardFor(repo);
    if (before === undefined) delete process.env.AEP_DISK_WARN;
    else process.env.AEP_DISK_WARN = before;
    ok(quick.disk.warnings.some((line) => /below disk-warn/.test(line) && /aep status names what uses it/.test(line)), 'the session board, which does not size, points to aep status', quick.disk.warnings);

    // The worktree goes by other means; its link first, so nothing follows it.
    fs.rmSync(path.join(sizing.surface, 'target'), { recursive: false, force: true });
    git(repo, 'worktree', 'remove', '--force', sizing.surface);
    const owned = path.join(out, '77-old-effort');
    write(owned, '.worktree', `${path.join(repo, '.aep', 'worktrees', '77-old-effort')}\n`);
    write(owned, 'debug/x.bin', 'x');
    // An effort of this repository that merged long ago: its spec is on main.
    write(repo, '.aep/efforts/78-unmarked/spec.md', '---\nstatus: implemented\n---\n\n# Outcome\n\nDone.\n');
    commitAll(repo, 'chore: a merged effort');
    const likely = path.join(out, '78-unmarked');
    write(likely, 'debug/y.bin', 'y');
    // Named like an effort, but none of this repository's.
    const taxes = path.join(out, '2024-taxes');
    write(taxes, 'return.pdf', 'pdf');
    // A removal record naming no worktree of this repository is never acted on.
    const forged = tempDir('disk-forged');
    write(forged, 'precious.txt', 'keep\n');
    write(repo, '.aep/worktrees/.removing.json', `${JSON.stringify([{ path: forged, branch: null, head: null, reach: [forged] }])}\n`);
    const foreign = path.join(out, '79-foreign');
    write(foreign, '.worktree', `${path.join(out, 'elsewhere', '79-foreign')}\n`);
    const unrelated = path.join(out, 'notes');
    write(unrelated, 'a.txt', 'a');
    listed = aep(repo, 'status', '--json').out;
    const swept = listed?.boards?.[0];
    ok(!fs.existsSync(sizingTarget), 'status deletes what a worktree removed by other means left, from what it remembered', swept?.swept);
    ok(!fs.existsSync(owned) && listed?.build_output?.some((line) => line.includes(owned) || line.includes(real(out))), 'and a folder beside a known one whose owner file names a gone worktree of this repository', listed?.build_output);
    ok(fs.existsSync(likely) && swept?.disk?.leftovers?.some((item) => same(item.path, real(likely)) && item.clear && /aep status --clear/.test(item.reason)), 'a folder only named for a gone worktree is reported, not deleted', swept?.disk?.leftovers);
    ok(swept?.disk?.warnings?.some((line) => /left by closed efforts' builds: aep status --clear/.test(line)), 'with a warning that says what clears it', swept?.disk?.warnings);
    ok(fs.existsSync(foreign) && fs.existsSync(unrelated) && fs.existsSync(stayingTarget), 'another repository\'s, an unrelated folder and a live worktree\'s target are left alone', listFiles(out));
    ok(fs.existsSync(taxes) && !swept?.disk?.leftovers?.some((item) => same(item.path, taxes)), 'a folder named like an effort, but none of this repository\'s, is never offered', swept?.disk?.leftovers);
    ok(fs.existsSync(path.join(forged, 'precious.txt')), 'a removal record naming no worktree of this repository deletes nothing', listFiles(forged));
    aep(repo, 'status', '--clear', '--json');
    ok(!fs.existsSync(likely) && fs.existsSync(foreign) && fs.existsSync(unrelated) && fs.existsSync(taxes) && fs.existsSync(path.join(stayingTarget, 'debug', 'lib.rlib')), 'status --clear removes it, and still nothing else', listFiles(out));
  }

  // Cargo never deletes what it superseded: a trim takes every copy of a name
  // in deps but the newest, and incremental caches, last written past the
  // cut-off, and leaves a profile a build wrote to in the last ten minutes.
  {
    const { cargoProfiles, treeSize, trimCargo } = await load(path.join(SCRIPTS, 'disk.mjs'));
    const hour = 3600 * 1000;
    const age = (at, hours) => {
      const when = new Date(Date.now() - hours * hour);
      fs.utimesSync(at, when, when);
    };
    // This machine's own builds are not the suite's.
    const machine = process.env.AEP_PROGRAMS;
    process.env.AEP_PROGRAMS = ENV.AEP_PROGRAMS;
    const cargoTarget = (name) => {
      const target = tempDir(name);
      const profile = path.join(target, 'debug');
      const files = {
        old: ['deps/app-0123456789abcdef.exe', 10], older: ['deps/app-fedcba9876543210.exe', 12], newest: ['deps/app-1111111111111111.exe', 7],
        lone: ['deps/libcore-aaaaaaaaaaaaaaaa.rlib', 20], fresh: ['deps/tool-2222222222222222.exe', 1], stale: ['deps/tool-3333333333333333.exe', 9],
        plain: ['deps/build_script_build.d', 30], cacheOld: ['incremental/app-1x2y/s-old/a.o', 9], cacheNew: ['incremental/app-3z4w/s-new/b.o', 1],
        pdbOld: ['deps/app-0123456789abcdef.pdb', 10], pdbNew: ['deps/app-1111111111111111.pdb', 7],
        synOne: ['deps/libsyn-4444444444444444.rlib', 12], synTwo: ['deps/libsyn-5555555555555555.rlib', 8], synMeta: ['deps/libsyn-4444444444444444.rmeta', 12],
        synMetaTwo: ['deps/libsyn-5555555555555555.rmeta', 8],
        crateA: ['deps/integration-6666666666666666.exe', 10], crateB: ['deps/integration-7777777777777777.exe', 8],
        bareOld: ['deps/bare-8888888888888888.exe', 10], bareNew: ['deps/bare-9999999999999999.exe', 8],
      };
      // Cargo's dep-info names each output's crate root first; a path's spaces are escaped.
      const roots = { app: 'C:/my\\ work/src/main.rs C:/my\\ work/src/lib.rs', tool: '/w/src/bin/tool.rs', integration: null };
      for (const [rel, hours] of Object.values(files)) {
        write(profile, rel, 'b'.repeat(2048));
        age(path.join(profile, rel), hours);
        const match = /^deps\/(app|tool|integration)-([0-9a-f]{16})\.exe$/.exec(rel);
        if (!match) continue;
        const root = roots[match[1]] ?? `/w/${match[2] === '6666666666666666' ? 'a' : 'b'}/tests/integration.rs`;
        const info = `deps/${match[1]}-${match[2]}.d`;
        write(profile, info, `${path.join(profile, rel)}: ${root}\n`);
        age(path.join(profile, info), hours);
      }
      write(profile, '.fingerprint/other-0000000000000000/dep-lib-app', 'f');
      age(path.join(profile, 'incremental', 'app-1x2y', 's-old'), 9);
      age(path.join(profile, 'incremental', 'app-1x2y'), 9);
      age(path.join(profile, 'incremental', 'app-3z4w'), 1);
      for (const dir of ['deps', '.fingerprint', 'incremental', '.']) age(path.join(profile, dir), 1);
      return { target, profile, at: (key) => path.join(profile, files[key][0]) };
    };
    const t = cargoTarget('trim-target');
    const counted = trimCargo(t.target, { hours: 6, dryRun: true });
    ok(counted.files === 5 && fs.existsSync(t.at('old')), 'a dry run counts and deletes nothing', counted);
    const trimmed = trimCargo(t.target, { hours: 6 });
    ok(!fs.existsSync(t.at('old')) && !fs.existsSync(t.at('older')) && !fs.existsSync(t.at('stale')), 'trim deletes the older copies of a name past the cut-off', listFiles(t.profile));
    ok(fs.existsSync(t.at('newest')) && fs.existsSync(t.at('fresh')) && fs.existsSync(t.at('lone')) && fs.existsSync(t.at('plain')), 'and keeps the newest copy of each name, however old, and files with no hash', listFiles(t.profile));
    ok(!fs.existsSync(t.at('pdbOld')) && fs.existsSync(t.at('pdbNew')), 'an executable\'s older debug file goes with it', listFiles(t.profile));
    ok(['synOne', 'synTwo', 'synMeta', 'synMetaTwo'].every((name) => fs.existsSync(t.at(name))), 'a library is never trimmed: two that share a name, such as two versions of a crate, are both current', listFiles(t.profile));
    ok(fs.existsSync(t.at('crateA')) && fs.existsSync(t.at('crateB')), 'two crates\' tests that share a name but not a crate root are both kept', listFiles(t.profile));
    ok(fs.existsSync(t.at('bareOld')) && fs.existsSync(t.at('bareNew')), 'and an executable with no dep-info is never trimmed', listFiles(t.profile));
    ok(!fs.existsSync(path.join(t.profile, 'incremental', 'app-1x2y')) && fs.existsSync(t.at('cacheNew')), 'an incremental cache past the cut-off goes; a recent one stays', listFiles(t.profile));
    ok(trimmed.files === 5 && trimmed.bytes >= 4 * 2048 && trimmed.busy.length === 0, 'and it says what it freed', trimmed);
    const busy = cargoTarget('trim-busy');
    fs.utimesSync(path.join(busy.profile, 'deps'), new Date(), new Date());
    const left = trimCargo(busy.target, { hours: 6 });
    ok(left.files === 1 && left.busy.length === 1 && fs.existsSync(busy.at('old')) && fs.existsSync(busy.at('older')), 'a profile written to in the last ten minutes keeps the older copies a test run may be about to start, and loses only its stale cache', left);
    const writing = cargoTarget('trim-writing');
    write(writing.profile, 'deps/app-9999999999999999.rcgu.o', 'o');
    for (const dir of ['deps', '.']) age(path.join(writing.profile, dir), 1);
    const held = trimCargo(writing.target, { hours: 6 });
    ok(held.files === 1 && held.busy.length === 1 && fs.existsSync(writing.at('old')), 'so does one where a file in deps was written just now, whatever its folder\'s time says', held);
    eq(trimCargo(cargoTarget('trim-off').target, { hours: 0 }).files, 0, 'trim-after: 0 trims nothing');

    // What no build can use goes while one runs: an output whose build record is gone.
    const running = (name) => {
      const target = tempDir(name);
      const profile = path.join(target, 'debug');
      const at = (file) => path.join(profile, 'deps', file);
      const put = (file, hours, record = false) => {
        write(profile, `deps/${file}`, 'b'.repeat(4096));
        write(profile, `deps/${file.replace(/\.\w+$/, '.d')}`, `${at(file)}: /w/tests/run.rs\n`);
        age(at(file), hours);
        if (record) write(profile, `.fingerprint/pkg-${/[0-9a-f]{16}/.exec(file)[0]}/test-integration-test-run.json`, '{}');
      };
      put('run-aaaaaaaaaaaaaaa1.exe', 0, true);
      put('run-aaaaaaaaaaaaaaa2.exe', 8, true);
      put('run-aaaaaaaaaaaaaaa3.exe', 9, true);
      put('run-bbbbbbbbbbbbbbb1.exe', 9);
      put('run-bbbbbbbbbbbbbbb1.pdb', 9);
      put('run-bbbbbbbbbbbbbbb2.exe', 1);
      put('librun-bbbbbbbbbbbbbbb3.rlib', 9);
      return { target, profile, at };
    };
    const live = running('trim-running');
    const took = trimCargo(live.target, { hours: 6 });
    ok(took.busy.length === 1 && !fs.existsSync(live.at('run-bbbbbbbbbbbbbbb1.exe')) && !fs.existsSync(live.at('run-bbbbbbbbbbbbbbb1.pdb')), 'while a build runs, an old output whose build record is gone goes, with its debug file', { took, files: listFiles(live.profile) });
    ok(fs.existsSync(live.at('run-bbbbbbbbbbbbbbb2.exe')) && fs.existsSync(live.at('librun-bbbbbbbbbbbbbbb3.rlib')), 'a recent one without a record stays, and so does a library', listFiles(live.profile));
    ok(fs.existsSync(live.at('run-aaaaaaaaaaaaaaa3.exe')) && fs.existsSync(live.at('run-aaaaaaaaaaaaaaa2.exe')), 'and so does every copy that has its record, however old: a test run may be about to start it', listFiles(live.profile));
    eq(trimCargo(live.target, { hours: 6 }).files, 0, 'a second trim finds nothing more');
    const renamed = running('trim-renamed');
    fs.renameSync(path.join(renamed.profile, '.fingerprint', 'pkg-aaaaaaaaaaaaaaa1'), path.join(renamed.profile, '.fingerprint', 'pkg-other'));
    trimCargo(renamed.target, { hours: 6 });
    ok(fs.existsSync(renamed.at('run-bbbbbbbbbbbbbbb1.exe')), 'where even the newest output has no record, records are read as named another way and nothing goes for lacking one', listFiles(renamed.profile));

    // From Cargo 1.100 on each unit keeps its outputs and its record in one folder.
    const unified = (name) => {
      const target = tempDir(name);
      const profile = path.join(target, 'debug');
      const at = (hash, file) => path.join(profile, 'build', 'app', hash, 'out', file);
      write(profile, '.cargo-build-lock', '');
      const unit = (hash, kind, files, hours, root) => {
        write(profile, `build/app/${hash}/fingerprint/invoked.timestamp`, 'x');
        write(profile, `build/app/${hash}/fingerprint/${kind}.json`, '{}');
        age(path.join(profile, 'build', 'app', hash, 'fingerprint', 'invoked.timestamp'), hours);
        for (const file of files) {
          write(profile, `build/app/${hash}/out/${file}`, file.endsWith('.d') ? `x.exe: ${root}\n` : 'b'.repeat(2048));
          age(at(hash, file), hours);
        }
      };
      const main = ['app.exe', 'app.pdb', 'app.d'];
      unit('aaaaaaaaaaaaaaa1', 'bin-app', main, 2, 'src/main.rs');
      unit('aaaaaaaaaaaaaaa2', 'bin-app', main, 9, 'src/main.rs');
      unit('aaaaaaaaaaaaaaa3', 'test-bin-app', ['app-aaaaaaaaaaaaaaa3.exe', 'app-aaaaaaaaaaaaaaa3.d'], 9, 'src/main.rs');
      unit('aaaaaaaaaaaaaaa4', 'lib-app', ['libapp-aaaaaaaaaaaaaaa4.rlib', 'app-aaaaaaaaaaaaaaa4.d'], 9, 'src/lib.rs');
      unit('aaaaaaaaaaaaaaa6', 'build-script-build', ['build_script_build.exe', 'build_script_build.d'], 7, 'build.rs');
      unit('aaaaaaaaaaaaaaa7', 'build-script-build', ['build_script_build.exe', 'build_script_build.d'], 9, 'build.rs');
      unit('aaaaaaaaaaaaaaa5', 'run-build-script', ['made.exe'], 9, '');
      write(profile, 'incremental/app-1x/s-1/a.o', 'b'.repeat(2048));
      age(path.join(profile, 'incremental', 'app-1x'), 9);
      for (const dir of ['build', 'incremental', '.']) age(path.join(profile, dir), 2);
      return { target, profile, at };
    };
    const newer = unified('trim-unified');
    eq(cargoProfiles(newer.target).map((dir) => path.basename(dir)), ['debug'], 'a profile in the layout of Cargo 1.100 is found');
    const freed = trimCargo(newer.target, { hours: 6 });
    ok(freed.files === 3 && !fs.existsSync(newer.at('aaaaaaaaaaaaaaa2', 'app.exe')) && !fs.existsSync(newer.at('aaaaaaaaaaaaaaa2', 'app.pdb')) && !fs.existsSync(path.join(newer.profile, 'incremental', 'app-1x')), 'there too the older copy of a program goes, with its debug file and the stale cache', { freed, files: listFiles(newer.profile) });
    ok(fs.existsSync(newer.at('aaaaaaaaaaaaaaa1', 'app.exe')) && fs.existsSync(newer.at('aaaaaaaaaaaaaaa3', 'app-aaaaaaaaaaaaaaa3.exe')) && fs.existsSync(newer.at('aaaaaaaaaaaaaaa4', 'libapp-aaaaaaaaaaaaaaa4.rlib')) && fs.existsSync(newer.at('aaaaaaaaaaaaaaa5', 'made.exe')) && fs.existsSync(newer.at('aaaaaaaaaaaaaaa7', 'build_script_build.exe')), 'and the newest, a program\'s own tests, a library, a build script and what one made stay', listFiles(newer.profile));
    // A test run of what is already built writes nothing, so the machine's programs are looked at too.
    const programs = process.env.AEP_PROGRAMS;
    const listing = path.join(tempDir('trim-programs'), 'list.json');
    process.env.AEP_PROGRAMS = listing;
    const cargo = { pid: 1, parent: 0, command: 'C:\\rust\\bin\\cargo.exe test' };
    const away = path.join(tempDir('trim-away'), 'debug');
    write(path.dirname(away), '.rustc_info.json', '{}');
    for (const [name, list, stays] of [
      ['a Cargo that does not show where', () => [cargo], true],
      ['a test program of this target', (dir) => [{ pid: 2, parent: 0, command: `"${dir}\\debug\\deps\\app.exe" --nocapture` }], true],
      ['a Cargo whose compiler writes here', (dir) => [cargo, { pid: 2, parent: 1, command: `rustc.exe --crate-name x --out-dir ${dir}\\debug\\deps -C y` }], true],
      ['one Cargo elsewhere and one that does not show', () => [cargo, { pid: 2, parent: 1, command: `rustc --out-dir ${away}` }, { pid: 3, parent: 0, command: '/usr/bin/cargo nextest run' }], true],
      ['a machine that will not say', null, true],
      ['a Cargo told of a file in a folder named deps', () => [{ pid: 1, parent: 0, command: '/home/u/.cargo/bin/cargo test --manifest-path /srv/deps/foo-0123456789abcdef' }], true],
      ['one told of a file in a folder named out', () => [{ pid: 1, parent: 0, command: 'C:\\rust\\cargo.exe test --config C:\\out\\ci.toml' }], true],
      ['a Cargo in a folder with a space in its name', () => [{ pid: 1, parent: 0, command: '/Volumes/My Disk/cargo/bin/cargo test' }], true],
      ['a Cargo that holds the number of another program\'s parent', () => [{ ...cargo, started: '2026-12-22T10:00:00Z' }, { pid: 2, parent: 1, started: '2026-12-21T10:00:00Z', command: `"${path.join(away, 'deps', 'it-0123456789abcdef.exe')}"` }], true],
      ['a Cargo with its console, and a build script\'s shell', () => [cargo, { pid: 2, parent: 1, command: '\\??\\C:\\Windows\\system32\\conhost.exe 0x4', exe: 'C:\\Windows\\System32\\conhost.exe' }, { pid: 3, parent: 1, command: 'sh ./configure' }], true],
      ['a compiler\'s wrapper from another target', () => [cargo, { pid: 2, parent: 1, command: 'wrap.exe rustc -vV', exe: path.join(away, 'wrap.exe') }], true],
      ['a Cargo beside a watcher', () => [cargo, { pid: 2, parent: 0, command: 'cargo-watch -x test' }], true],
      ['a Cargo whose compiler writes elsewhere', () => [cargo, { pid: 2, parent: 1, command: 'C:\\rust\\toolchain\\cargo.exe test' }, { pid: 3, parent: 2, command: `rustc --out-dir ${away} -C y` }], false],
      ['a Cargo whose test program is elsewhere', () => [cargo, { pid: 2, parent: 1, command: `"${path.join(away, 'deps', 'it-0123456789abcdef.exe')}"` }], false],
      ['what `cargo run` started, through the proxy that picks its toolchain', () => [{ pid: 1, parent: 0, command: '"C:\\u\\.cargo\\bin\\cargo.exe" +nightly -q run' }, { pid: 2, parent: 1, command: 'C:\\rust\\cargo.exe -q run' }, { pid: 3, parent: 2, command: 'app', exe: path.join(away, 'app.exe') }], false],
      ['a watcher the way it is typed', () => [{ pid: 1, parent: 0, command: 'cargo.exe watch -x test' }, { pid: 2, parent: 1, command: 'C:\\rust\\cargo.exe watch -x test' }, { pid: 3, parent: 2, command: 'C:\\u\\cargo-watch.exe watch -x test' }], false],
      ['a program `cargo run` started, and a watcher', () => [{ pid: 1, parent: 0, command: '"C:\\rust bin\\cargo.exe" run --release' }, { pid: 2, parent: 1, command: 'target\\release\\app.exe' }, { pid: 3, parent: 0, command: 'cargo-watch -x test' }], false],
    ]) {
      const held = unified('trim-held');
      if (list) fs.writeFileSync(listing, JSON.stringify(list(held.target)), 'utf8');
      else fs.rmSync(listing);
      const kept = trimCargo(held.target, { hours: 6 });
      ok(kept.busy.length === Number(stays) && fs.existsSync(held.at('aaaaaaaaaaaaaaa2', 'app.exe')) === stays, `an older copy ${stays ? 'stays' : 'goes'} while this runs: ${name}`, kept);
    }
    if (programs === undefined) delete process.env.AEP_PROGRAMS; else process.env.AEP_PROGRAMS = programs;
    // Two projects' tests of one name are two programs.
    const pair = tempDir('trim-pair');
    for (const [pkg, hash, hours] of [['one', 'cccccccccccccc01', 9], ['two', 'cccccccccccccc02', 7]]) {
      for (const [file, text] of [[`deps/integration-${hash}.exe`, 'b'], [`deps/integration-${hash}.d`, 'x: tests/integration.rs\n'], [`.fingerprint/${pkg}-${hash}/test-integration-test-integration.json`, '{}']]) { write(pair, `debug/${file}`, text); age(path.join(pair, 'debug', file), hours); }
    }
    for (const dir of ['deps', '.fingerprint', '.']) age(path.join(pair, 'debug', dir), 7);
    eq(trimCargo(pair, { hours: 6 }).files, 0, 'two packages whose tests share a name and a relative root both keep theirs');
    const { cargoTargetDirs } = await load(path.join(SCRIPTS, 'disk.mjs'));
    eq(cargoTargetDirs('[build]\ntarget-dir = "../t"\nbuild-dir = \'{workspace-root}/../b\'\n[x]\nbuild-dir = "no"\n'), ['../t', './../b'], 'a build folder kept apart from the target counts too');
    eq(cargoTargetDirs('[build]\nbuild-dir = "{cargo-cache-home}/b"\n'), [], 'and one every project shares does not');
    const building = unified('trim-unified-busy');
    fs.utimesSync(path.join(building.profile, 'build', 'app', 'aaaaaaaaaaaaaaa1', 'fingerprint', 'invoked.timestamp'), new Date(), new Date());
    const during = trimCargo(building.target, { hours: 6 });
    ok(during.busy.length === 1 && during.files === 1 && fs.existsSync(building.at('aaaaaaaaaaaaaaa2', 'app.exe')), 'a unit started just now makes the profile busy, and only the stale cache goes', during);
    const known = {};
    eq([treeSize(building.target, Infinity, known).bytes, Object.keys(known).length], [treeSize(building.target).bytes, 1], 'and its caches\' sizes are remembered');

    // Sizing reads a cache again only when it changed.
    const heavy = cargoTarget('trim-sized');
    const caches = {};
    const whole = treeSize(heavy.target, Infinity, caches);
    eq(whole.bytes, treeSize(heavy.target).bytes, 'a size with its caches remembered is the plain size');
    const remembered = Object.values(caches)[0];
    ok(Object.keys(remembered ?? {}).length === 2, 'each incremental cache is remembered with its time', caches);
    for (const name of Object.keys(remembered)) remembered[name][1] += 5;
    eq(treeSize(heavy.target, Infinity, caches).bytes, whole.bytes + 10, 'one that has not changed is not read again');
    fs.utimesSync(path.join(heavy.profile, 'incremental', 'app-3z4w'), new Date(), new Date());
    eq(treeSize(heavy.target, Infinity, caches).bytes, whole.bytes + 5, 'and one that has is');

    // A heartbeat's beat trims, runs the project's own trim, and says what each effort takes.
    {
      const repo = installedRepo('disk-beat');
      const aep = run(repo);
      const log = path.join(tempDir('disk-beat-log'), 'trims.txt');
      write(repo, 'tools/trim.mjs', `import fs from 'node:fs';\nfs.appendFileSync(${JSON.stringify(log)}, process.env.AEP_TREES + '\\n');\n`);
      fs.appendFileSync(path.join(repo, '.gitignore'), 'target\n');
      const settings = path.join(repo, '.aep', 'settings.md');
      const plain = read(settings);
      const set = (warn) => fs.writeFileSync(settings, plain.replace(/\n---\n/, `\noutput-warn: ${warn}\noutside:\n  - path: ${path.dirname(log).replace(/\\/g, '/')}\n    owner: tools/build.mjs\n    cleanup: node -e 0\n    trim: node tools/trim.mjs\n---\n`), 'utf8');
      set(100);
      commitAll(repo, 'chore: declare a trim');
      draft(repo, 'growing');
      draft(repo, 'beside');
      const opened = aep(repo, 'open', 'growing').out;
      const beside = aep(repo, 'open', 'beside').out;
      const built = cargoTarget('trim-beat');
      fs.renameSync(built.target, path.join(opened.surface, 'target'));
      const beat = () => aep(repo, 'catchup', opened.effort, '--beat', '--json').out;
      const first = beat();
      const old = path.join(opened.surface, 'target', 'debug', 'deps', path.basename(built.at('old')));
      ok(!fs.existsSync(old) && first?.output?.freed > 0, 'a beat trims what the efforts no longer use', first?.output ?? first);
      ok(first?.output?.efforts?.[opened.effort]?.bytes > 0 && first.output.efforts[opened.effort].over === false, 'and measures what each takes', first?.output);
      eq(read(log).trim().split(path.delimiter).map((line) => path.resolve(line).toLowerCase()).sort(), [opened, beside].map((item) => path.resolve(item.surface).toLowerCase()).sort(), 'it runs the trim the project declares, with every open effort\'s worktree, also those the beat is not about');
      write(opened.surface, 'target/debug/big.bin', 'b'.repeat(3 * 1024 * 1024));
      const second = beat();
      ok(!/Takes|builds take/.test(second?.markdown), 'a few megabytes are not worth a line', second?.markdown);
      ok(second?.output?.efforts?.[opened.effort]?.grew >= 3 * 1024 * 1024 && second.output.freed === 0, 'the next beat says how much it grew since', second?.output);
      eq(read(log).trim().split(/\r?\n/).length, 1, 'and does not run the declared trim again within trim-after hours');
      set(0.001);
      const third = beat();
      const view = third?.efforts?.find((item) => item.name === opened.effort);
      ok(view?.output?.over === true && /over the 0\.001 GB of output-warn/.test(third.markdown) && third.steps.some((line) => line.startsWith('disk: tell ')), 'an effort over output-warn is named in the report, and its agent is told', third?.markdown);
      // Five minutes on, it is another beat and not the same one again.
      const past = path.join(repo, '.aep', 'scratch', 'catchup', `effort.${opened.effort}.json`);
      const kept = json(read(past));
      fs.writeFileSync(past, JSON.stringify({ ...kept, beat: { ...kept.beat, at: kept.beat.at - 10 * 60000 } }), 'utf8');
      const fourth = beat();
      ok(!fourth?.steps?.some((line) => line.startsWith('disk: tell ')), 'once, not on every beat', fourth?.steps);
      eq(read(log).trim().split(/\r?\n/).length, 3, 'while one is over the limit each beat runs the declared trim');
      const listed = node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['status'], { cwd: repo }).stdout;
      const { renderMarkdown, reportOf } = await load(path.join(SCRIPTS, 'catchup.mjs'));
      const taking = (extra = {}) => renderMarkdown({ ...reportOf({ scope: { type: 'effort', name: '1-a', title: '#1 · A' }, efforts: [{ effort: '1-a', name: '#1 · A', checks: { ticked: 0, total: 1 }, waiting: [] }], beat: true, heartbeat: contract.heartbeatOf('1h'), output: { limit: 100, freed: 0, failed: [], efforts: { '1-a': { bytes: 5 * 1024 ** 3, grew: 2.5 * 1024 ** 3, since: Date.now(), partial: false, over: false, words: '5 GB, up 2.5 GB since 12:00' } } } }), ...extra });
      ok(taking().includes('- Takes 5 GB, up 2.5 GB since 12:00') && /nothing changed since .*builds take 5 GB, up 2\.5 GB$/m.test(taking({ quiet: true, since: Date.now() })), 'below the limit too, a beat says what an effort takes and how it grew, also in its one line', [taking(), taking({ quiet: true, since: Date.now() })]);
      ok(/takes .*over the 0\.001 GB of output-warn/.test(listed), 'and aep status names it too', listed);
      ok(aep(repo, 'catchup', opened.effort, '--json').out?.output === null, 'a catch-up asked for by the human trims and measures nothing');
    }

    if (machine === undefined) delete process.env.AEP_PROGRAMS; else process.env.AEP_PROGRAMS = machine;

    // Status trims each open effort's target, inside its worktree or reached from it.
    const repo = installedRepo('disk-trim');
    fs.appendFileSync(path.join(repo, '.gitignore'), 'target\nlinks/\n');
    commitAll(repo, 'chore: ignore target');
    const aep = run(repo);
    draft(repo, 'trimming');
    const opened = aep(repo, 'open', 'trimming').out;
    const linked = cargoTarget('trim-linked');
    write(linked.target, '.worktree', `${opened.surface}\n`);
    linkDir(linked.target, path.join(opened.surface, 'target'));
    const unowned = cargoTarget('trim-unowned');
    linkDir(unowned.target, path.join(opened.surface, 'links', 'unowned'));
    const listedOut = aep(repo, 'status', '--json').out;
    ok(!fs.existsSync(linked.at('old')) && fs.existsSync(linked.at('newest')), 'status trims a live worktree\'s linked Cargo target, its own by its owner file', listFiles(linked.profile));
    ok(fs.existsSync(unowned.at('old')), 'and never one nothing marks as the worktree\'s', listFiles(unowned.profile));
    ok(listedOut?.boards?.[0]?.swept?.trimmed?.length === 1 && listedOut?.boards?.[0]?.swept?.trimmed?.[0]?.files === 5 && listedOut?.build_output?.some((line) => /trimmed \d+ KB of superseded Cargo output in /.test(line)), 'and reports what it freed', listedOut?.build_output);
    ok(!(listedOut?.cleanup ?? []).length, 'a trim removes no worktree, so it runs no cleanup', listedOut?.cleanup);

    // An open effort's surface a runtime made, outside .aep/worktrees/, is AEP's to trim too.
    const runtime = tempDir('trim-runtime');
    fs.rmdirSync(runtime);
    git(repo, 'worktree', 'add', '-q', '-b', 't3/trim-thread', runtime, 'main');
    draft(runtime, 'adopted-trim');
    const adopted = aep(runtime, 'open', 'adopted-trim').out;
    const own = cargoTarget('trim-adopted');
    fs.renameSync(own.target, path.join(runtime, 'target'));
    const inRuntime = (key) => path.join(runtime, 'target', path.relative(own.target, own.at(key)));
    const again = aep(repo, 'status', '--json').out;
    ok(adopted?.adopted === true && !fs.existsSync(inRuntime('old')) && fs.existsSync(inRuntime('newest')) && again?.boards?.[0]?.swept?.trimmed?.some((item) => path.resolve(item.tree).toLowerCase() === path.resolve(runtime).toLowerCase()), 'status trims an adopted effort surface\'s own target too', { adopted, trimmed: again?.boards?.[0]?.swept?.trimmed });
  }

  // An upgrade sweeps a repository that ran without any of this.
  {
    const repo = installedRepo('disk-upgrade');
    const aep = run(repo);
    draft(repo, 'stale');
    const stale = aep(repo, 'open', 'stale').out;
    tick(path.join(stale.surface, '.aep', 'efforts', stale.effort, 'spec.md'));
    aep(stale.surface, 'close', stale.effort);
    git(repo, 'merge', '-q', '--squash', stale.effort);
    git(repo, 'commit', '-q', '-m', `squash ${stale.effort}`);
    git(repo, 'config', '--local', 'core.longpaths', 'false');
    const result = node(path.join(SCRIPTS, 'install.mjs'), ['--into', repo, '--update'], { cwd: repo });
    ok(result.code === 0 && /swept: removed 1 worktree/.test(result.stdout) && !fs.existsSync(stale.surface), 'install --update sweeps the worktrees finished efforts left', result.stdout.slice(-600));
    ok(/core\.longpaths/.test(result.stdout) && git(repo, 'config', '--local', '--get', 'core.longpaths') === 'true', 'and on Windows sets core.longpaths, saying so', result.stdout.slice(-600));
  }

  // aep check fails an outside: entry without a path, an owner or a cleanup.
  {
    const repo = installedRepo('disk-outside-check');
    const vc = path.join(repo, '.aep', 'settings.md');
    const clean = read(vc);
    const withOutside = (lines) => fs.writeFileSync(vc, clean.replace(/\n---\n/, `\n${lines}---\n`), 'utf8');
    withOutside(`outside:\n  - path: ${path.join(TMP, 'build').replace(/\\/g, '/')}\n    owner: tools/build.mjs\n    cleanup: node tools/clean.mjs\ntrim-after: 6\n`);
    let r = run(repo)(repo, 'check');
    ok(r.code === 0 && !/outside:/.test(r.out), 'a full outside: entry passes the check', r.out);
    withOutside(`outside:\n  - path: build/targets\n    owner: tools/build.mjs\n    cleanup: node tools/clean.mjs\n  - path: /srv/cache\n    owner: tools/cache.mjs\n  - { path: /x, owner: y, cleanup: z }\n  - path: C:/\n    owner: tools/all.mjs\n    cleanup: node tools/all.mjs\n  - path: //server/share\n    owner: tools/share.mjs\n    cleanup: node tools/share.mjs\n  - path: ${path.dirname(os.homedir()).replace(/\\/g, '/')}\n    owner: tools/home.mjs\n    cleanup: node tools/home.mjs\n  - path: /srv/other\n    owner: tools/o.mjs\n    cleanup: node tools/o.mjs\n    trim: ""\ntrim-after: soon\noutput-warn: lots\n`);
    r = run(repo)(repo, 'check');
    ok(r.code === 1 && /outside: entry 1 has the relative path build\/targets/.test(r.out), 'a relative path fails it', r.out);
    ok(/outside: entry 2 has no cleanup/.test(r.out) && /outside: entry 3 is not a map/.test(r.out), 'so does an entry without its cleanup, and one written on one line', r.out);
    ok(/trim-after is soon/.test(r.out) && /output-warn is lots/.test(r.out), 'and a trim-after that is not a number of hours, or an output-warn that is not one of GB', r.out);
    ok(/outside: entry 7 has an empty trim/.test(r.out), 'and an empty trim', r.out);
    ok(/outside: entry 4 names C:\/: a drive root/.test(r.out), 'and a drive root, which is never one build\'s folder', r.out);
    ok(/outside: entry 5 names \/\/server\/share: a network share's root/.test(r.out) && /outside: entry 6 names .*: it is or holds the home folder/.test(r.out), 'and a network share\'s root, or a folder holding the home folder', r.out);
  }

  // aep check fails on an instruction to map a drive letter.
  {
    const repo = installedRepo('disk-check');
    const reference = '---\nversion: 1.0.0\ntool: cef\nsource: https://example.invalid/cef\nuse-when: "the browser is built, or a CEF build fails"\n---\n\n# CEF\n\n';
    write(repo, '.aep/references/cef.md', `${reference}Build from a subst drive letter, so the path stays short.\n`);
    node(path.join(repo, '.aep', 'scripts', 'index.mjs'), [], { cwd: repo });
    let r = run(repo)(repo, 'check');
    ok(r.code === 1 && /references\/cef\.md:\d+: tells agents to map a drive letter/.test(r.out), 'a reference telling agents to use subst fails the check', r.out);
    write(repo, '.aep/references/cef.md', `${reference}\`\`\`\nsubst B: C:\\src\n\`\`\`\n`);
    r = run(repo)(repo, 'check');
    ok(r.code === 1 && /map a drive letter/.test(r.out), 'so does a mapping command shown in a fence', r.out);
    write(repo, '.aep/references/cef.md', `${reference}Never map a drive letter with subst; turn on Windows long paths. A stale one goes with subst X: /D.\n`);
    r = run(repo)(repo, 'check');
    ok(r.code === 0, 'wording that says not to, or removes one, passes', r.out);
    write(repo, '.aep/references/cef.md', `${reference}Always build from W:, which subst points at the checkout.\n`);
    r = run(repo)(repo, 'check');
    ok(r.code === 1 && /map a drive letter/.test(r.out), 'so does a letter named beside subst', r.out);
    write(repo, '.aep/references/cef.md', `${reference}## Drive letters (subst)\n\nWe chose Long Paths over subst after the incident.\n\n\`\`\`\nsubst\n\`\`\`\n`);
    write(repo, '.aep/friction.md', '# Friction\n\n- 2026-12-07: thirteen subst drive letters piled up in Explorer.\n');
    r = run(repo)(repo, 'check');
    ok(!/map a drive letter/.test(r.out), 'a heading, history, a bare listing and the friction log are not instructions', r.out);
  }

  // The guard refuses mapping a letter and worktrees AEP did not make.
  {
    const { decide } = await load(path.join(SCRIPTS, 'guard.mjs'));
    const project = path.join(os.homedir(), 'aep-verify-project');
    const ctx = { cwd: project, roots: [project], mainRoot: project, base: 'main', branch: 'feature-x', aepHome: path.join(TMP, 'h'), tmp: [TMP], visionOf: () => null, aepRepo: () => true };
    const say = (command, tool = 'Bash', extra = {}) => decide(tool, { command }, { ...ctx, ...extra });
    const cases = [
      ['subst X: C:\\src\\worldline', 'deny', 'subst mapping a letter'],
      ['subst.exe Q: .', 'deny', 'subst.exe'],
      ['subst X: /D', null, 'subst removing a letter'],
      ['subst', null, 'subst listing letters'],
      ['net use Z: \\\\localhost\\c$\\src', 'deny', 'net use to this machine'],
      ['net use Z: \\\\127.0.0.1\\c$', 'deny', 'net use to a loopback address'],
      ['net use Z: \\\\fileserver\\share', null, 'net use to another machine'],
      ['net use Z: /delete', null, 'net use removing a letter'],
      ['New-PSDrive -Name W -PSProvider FileSystem -Root C:\\src -Persist', 'deny', 'New-PSDrive -Persist'],
      ['New-PSDrive -Name W -PSProvider FileSystem -Root C:\\src', null, 'a session-only PSDrive'],
      ['reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\DOS Devices" /v Q: /d \\??\\C:\\src', 'deny', 'a DOS Devices registry entry'],
      ['pwsh -Command "Add-Type -MemberDefinition \'[DllImport(\\"kernel32\\")] static extern bool DefineDosDevice(int f, string d, string p);\'"', 'deny', 'DefineDosDevice'],
      ['cmd /c subst Q: C:\\src', 'deny', 'subst in a nested shell'],
      ['gh pr merge 12 && subst Q: C:\\src', 'deny', 'a mapping chained after something the guard asks about'],
      ['git worktree add .aep/worktrees/43-onboarding/.aep/worktrees/43-a', 'deny', 'git worktree add under .aep/worktrees'],
      ['git -C .aep/worktrees worktree add 43-b', 'deny', 'git -C into .aep/worktrees'],
      ['git worktree add ../elsewhere', null, 'git worktree add elsewhere'],
      ['git worktree list', null, 'git worktree list'],
      ['grep -rn DefineDosDevice src', null, 'searching for the API by name'],
      ['git commit -m "guard: refuse DefineDosDevice( calls"', null, 'a commit message naming the API'],
      ['rundll32 kernel32,DefineDosDeviceW', 'deny', 'rundll32 calling the API'],
      ['[K]::DefineDosDevice(0, "Q:", "C:\\src")', 'deny', 'PowerShell calling the API directly'],
      ['$k::DefineDosDevice (0, "Q:", "C:\\src")', 'deny', 'PowerShell calling the API through a variable'],
      ['New-PSDrive -Name W -PSProvider FileSystem -Root C:\\src -Pe', 'deny', 'New-PSDrive with -Persist abbreviated'],
      ['net use \\\\localhost\\c$', null, 'net use connecting a share with no letter'],
      ['net use * \\\\localhost\\c$', 'deny', 'net use to the next free letter'],
      ['reg delete "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\DOS Devices" /v Q: /f', null, 'deleting a DOS Devices entry'],
    ];
    for (const [command, expected, label] of cases) {
      for (const tool of ['Bash', 'PowerShell']) {
        const result = say(command, tool);
        eq(result.decision, expected, `${tool}: ${label}`);
      }
    }
    ok(/long paths/i.test(say('subst X: C:\\src').reason ?? '') && /New-ItemProperty/.test(say('subst X: C:\\src').reason ?? ''), 'the refusal says to turn on long paths, and how');
    const { REASONS } = await load(path.join(HOOKS, 'guard.mjs'));
    // A longer one loses its end, which says what to do, in a runtime that cuts it.
    for (const kind of ['shape', 'drive', 'worktree', 'isolation', 'enter', 'move']) ok(REASONS[kind].length <= 256, `the refusal "${kind}" fits where a runtime cuts it`, REASONS[kind].length);
    ok(say('subst X: C:\\src', 'Bash', { visionOf: () => null, allowedAt: () => ['write-outside', 'force-push'] }).decision === 'deny', 'no grant lifts it');
    eq(decide('Agent', { prompt: 'build it', isolation: 'worktree' }, ctx).decision, 'deny', 'the Agent tool\'s worktree isolation is refused in an AEP repository');
    ok(/aep\.mjs builder/.test(decide('Agent', { prompt: 'x', isolation: 'worktree' }, ctx).reason ?? ''), 'naming aep builder for a builder that truly needs one');
    eq(decide('Agent', { prompt: 'build it' }, ctx).decision, null, 'a sub-agent sharing the worktree is not');
    eq(decide('Agent', { prompt: 'x', isolation: 'worktree' }, { ...ctx, aepRepo: () => false }).decision, null, 'outside an AEP repository it is not the guard\'s');
    eq(decide('EnterWorktree', { name: 'side' }, ctx).decision, 'deny', 'a session making its own worktree is refused in an AEP repository');
    ok(/aep\.mjs open/.test(decide('EnterWorktree', { name: 'side' }, ctx).reason ?? ''), 'naming aep open');
    eq(decide('EnterWorktree', { path: path.join(project, '.aep', 'worktrees', '7-x') }, { ...ctx, project: path.join(os.tmpdir(), 'elsewhere') }).decision, null, 'entering an existing worktree from another folder is not');
    const move = decide('EnterWorktree', { path: path.join(project, '.aep', 'worktrees', '7-x') }, { ...ctx, project });
    ok(move.decision === 'deny' && /cd there once/.test(move.reason), 'a move inside the session\'s own folder, which would ask the human each time, is answered with cd', move);
    eq(decide('EnterWorktree', { path: path.join(project, '.claude', 'worktrees', 'x') }, { ...ctx, project }).decision, null, 'and Claude\'s own worktrees are Claude\'s');
  }
});

section('remotes', async () => {
  // The remote is discovered from the repository, never assumed by name.
  const { primaryRemote, resolveBase, VISION_SLUG } = await load(path.join(SCRIPTS, 'aep.mjs'));
  // A vision a spec names, for its grant and the board, is a bare slug only.
  eq(['closed-alpha', 'v1', '../v1', 'V1', 'a.b', 'a/b', '-x'].map((slug) => VISION_SLUG.test(slug)), [true, true, false, false, false, false, false], 'vision: names a bare slug, never a path');
  const { defaultBranch } = await load(path.join(SCRIPTS, 'guard.mjs'));
  const repo = makeRepo('remotes');
  // Bare remotes whose HEAD names trunk, fetched as a real clone fetches them:
  // every remote then has a HEAD, as git 2.48 and later make on fetch.
  const bare = (name) => {
    const dir = path.join(TMP, `remotes-${name}.git`);
    git(TMP, 'init', '-q', '--bare', '-b', 'trunk', dir);
    git(repo, 'remote', 'add', name, dir);
    git(repo, 'push', '-q', name, 'main:trunk');
    git(repo, 'fetch', '-q', name);
    git(repo, 'remote', 'set-head', name, '--auto');
    return dir;
  };
  const both = (label, expected) => eq([primaryRemote(repo), defaultBranch(repo) === 'trunk' || expected === null], [expected, true], `${label}, for aep.mjs and the guard alike`);
  bare('hub');
  eq(primaryRemote(repo), 'hub', 'the only remote is the primary one, whatever it is called');
  git(repo, 'remote', 'remove', 'hub');
  bare('fork');
  bare('canon');
  eq(primaryRemote(repo), null, 'several remotes, each with a HEAD and none tracked, name none');
  git(repo, 'config', 'remote.pushDefault', 'canon');
  both('remote.pushDefault names it', 'canon');
  git(repo, 'config', '--unset', 'remote.pushDefault');
  git(repo, 'config', 'checkout.defaultRemote', 'fork');
  both('checkout.defaultRemote names it', 'fork');
  git(repo, 'config', '--unset', 'checkout.defaultRemote');
  git(repo, 'config', 'remote.canon.gh-resolved', 'base');
  both('gh\'s resolved base repository names it', 'canon');
  git(repo, 'config', '--unset', 'remote.canon.gh-resolved');
  git(repo, 'remote', 'set-head', 'fork', '--delete');
  both('the only remote with a HEAD names it', 'canon');
  git(repo, 'remote', 'set-head', 'fork', '--auto');
  git(repo, 'switch', '-q', '-c', 'feature', '--track', 'fork/trunk');
  both('the remote the current branch tracks names it', 'fork');
  git(repo, 'switch', '-q', 'main');
  git(repo, 'branch', '-q', '-u', 'canon/trunk', 'main');
  git(repo, 'switch', '-q', 'feature');
  both('the remote the default branch tracks comes before the current branch\'s', 'canon');
  git(repo, 'switch', '-q', 'main');
  eq([resolveBase(repo), defaultBranch(repo)], ['canon/trunk', 'trunk'], 'the default branch is what the primary remote\'s HEAD names');

  // A claim held on a remote not named origin is still seen.
  const claimed = installedRepo('remotes-claim');
  const vc = path.join(claimed, '.aep', 'settings.md');
  fs.writeFileSync(vc, read(vc).replace(/^tracker: .*$/m, 'tracker: github'), 'utf8');
  git(claimed, 'commit', '-q', '-am', 'tracker on');
  const hub = path.join(TMP, 'remotes-claim-hub.git');
  git(TMP, 'init', '-q', '--bare', hub);
  git(claimed, 'remote', 'add', 'hub', hub);
  git(claimed, 'push', '-q', 'hub', 'main', 'main:7-held');
  draft(claimed, 'held');
  const r = aepIn(claimed)(claimed, 'open', 'held', '--number', '7');
  ok(r.code === 1 && /^hub already has a branch 7-held/.test(r.out.stop ?? ''), 'open refuses a branch a remote not named origin already holds', r.out);

  // End to end on that remote: the effort starts from its copy of the default
  // branch, and its branch does not take main as its upstream.
  git(claimed, 'fetch', '-q', 'hub');
  git(claimed, 'remote', 'set-head', 'hub', '--auto');
  git(claimed, 'commit', '-q', '--allow-empty', '-m', 'local only');
  draft(claimed, 'free');
  const free = aepIn(claimed)(claimed, 'open', 'free', '--number', '8');
  ok(free.code === 0 && git(free.out.surface, 'rev-parse', 'HEAD~1') === git(claimed, 'rev-parse', 'hub/main'), 'an effort starts from the discovered remote\'s default branch', free.out);
  const upstream = spawnSync('git', ['config', 'branch.8-free.merge'], { cwd: claimed, env: ENV, encoding: 'utf8' });
  ok(free.code === 0 && upstream.status !== 0, 'and its branch has no upstream, so a plain push cannot land on main', upstream.stdout);
});

/**
 * A fake `gh`, run as `AEP_GH`: its state is a JSON file naming the bare
 * remote, the branch, the pull request and its required checks, and the open
 * pull requests and issues `pr list` and `issue list` answer with. It logs every
 * call beside the state, and merges as GitHub squashes: in a clone of the
 * remote, pushed to main.
 */
const FAKE_GH = `import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const file = process.env.FAKE_GH_STATE;
const state = JSON.parse(fs.readFileSync(file, 'utf8'));
const args = process.argv.slice(2);
fs.appendFileSync(file + '.log', JSON.stringify(args) + '\\n');
const save = () => fs.writeFileSync(file, JSON.stringify(state));
const git = (cwd, ...rest) => execFileSync('git', rest, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const head = () => { try { return git(state.remote, 'rev-parse', 'refs/heads/' + state.branch); } catch { return null; } };
const fail = (message, code = 1) => { process.stderr.write(message + '\\n'); process.exit(code); };
const pr = state.pr;
if (args[0] === 'api' && (args.at(-1).includes('/actions/jobs/') || args.at(-1).endsWith('/annotations'))) {
  const notes = args.at(-1).endsWith('/annotations');
  const job = args.at(-1).split('/').at(notes ? -2 : -1);
  const found = (state.jobs ?? {})[job];
  if (!found) fail('gh: Not Found (HTTP 404)');
  process.stdout.write(JSON.stringify(notes ? (found.notes ?? []).map((message) => ({ message })) : { conclusion: found.conclusion ?? 'failure', steps: found.steps ?? [] }));
} else if (args[0] === 'api' && /\\/branches\\//.test(args.at(-1))) {
  if (state.rules === null) fail('gh: Not Found (HTTP 404)');
  process.stdout.write(JSON.stringify(args.at(-1).includes('/rules/') ? state.rules ?? [] : { protected: true, protection: { enabled: state.protected ?? false } }));
} else if (args[0] === 'api') {
  if (state.highest == null) fail('error connecting to api.github.com');
  process.stdout.write(state.highest + '\\n');
} else if (args[1] === 'list') {
  process.stdout.write(JSON.stringify((args[0] === 'pr' ? state.prs : state.issues) ?? []));
} else if (args[1] === 'edit' && (args[0] === 'issue' || state.prs)) {
  const item = ((args[0] === 'pr' ? state.prs : state.issues) ?? []).find((one) => String(one.number) === args[2]);
  if (!item) fail('could not find ' + args[0] + ' #' + args[2]);
  const from = args[args.indexOf('--body-file') + 1];
  item.body = from === '-' ? fs.readFileSync(0, 'utf8') : fs.readFileSync(from, 'utf8');
  save();
} else if (args[1] === 'view') {
  if (!pr) fail('no pull requests found for branch "' + args[2] + '"');
  process.stdout.write(JSON.stringify({ number: pr.number, url: pr.url ?? 'https://example.invalid/pull/' + pr.number, state: pr.state, isDraft: pr.isDraft, reviewDecision: pr.reviewDecision ?? '', baseRefName: 'main',
    baseRefOid: git(state.remote, 'rev-parse', 'refs/heads/main'),
    headRefOid: pr.state === 'MERGED' ? pr.merged : head(), mergeable: 'MERGEABLE', mergeStateStatus: pr.mergeStateStatus ?? 'CLEAN', body: pr.body ?? '' }));
} else if (args[1] === 'edit') {
  const from = args[args.indexOf('--body-file') + 1];
  pr.body = from === '-' ? fs.readFileSync(0, 'utf8') : fs.readFileSync(from, 'utf8');
  save();
} else if (args[1] === 'ready') {
  pr.isDraft = false;
  save();
} else if (args[1] === 'checks') {
  if (!args.includes('--required') && state.all === 'error') fail('HTTP 502: Bad Gateway');
  const shown = args.includes('--required') ? state.checks : state.all ?? state.checks;
  if (shown == null) fail('no ' + (args.includes('--required') ? 'required ' : '') + "checks reported on the '" + state.branch + "' branch");
  process.stdout.write(JSON.stringify(shown));
  process.exitCode = shown.some((c) => c.bucket === 'pending') ? 8 : shown.some((c) => c.bucket === 'fail') ? 1 : 0;
} else if (args[1] === 'merge') {
  const pinned = args[args.indexOf('--match-head-commit') + 1];
  if (pinned !== head()) fail('Head branch was modified. Review and try the merge again.');
  const work = fs.mkdtempSync(path.join(path.dirname(file), 'merge-'));
  git(work, 'clone', '-q', state.remote, '.');
  git(work, 'merge', '-q', '--squash', 'origin/' + state.branch);
  git(work, 'commit', '-q', '-m', 'squash ' + state.branch + ' (#' + pr.number + ')');
  git(work, 'push', '-q', 'origin', 'main');
  pr.state = 'MERGED';
  pr.merged = pinned;
  save();
} else fail('unknown command: ' + args.join(' '));
`;

section('land', () => {
  const repo = installedRepo('land');
  const vc = path.join(repo, '.aep', 'settings.md');
  fs.writeFileSync(vc, read(vc).replace(/^tracker: .*$/m, 'tracker: github'), 'utf8');
  git(repo, 'commit', '-q', '-am', 'tracker on');
  const hub = path.join(TMP, 'land-hub.git');
  git(TMP, 'init', '-q', '--bare', '-b', 'main', hub);
  git(repo, 'remote', 'add', 'hub', hub);
  git(repo, 'push', '-q', 'hub', 'main');
  git(repo, 'remote', 'set-head', 'hub', 'main');

  const fakeDir = tempDir('fake-gh');
  const fake = write(fakeDir, 'gh.mjs', FAKE_GH);
  const stateFile = path.join(fakeDir, 'state.json');
  const forgeIs = (fields) => fs.writeFileSync(stateFile, JSON.stringify({ remote: hub, highest: 41, pr: null, checks: null, ...fields }), 'utf8');
  const forgeState = () => json(read(stateFile));
  const calls = () => (fs.existsSync(`${stateFile}.log`) ? read(`${stateFile}.log`) : '').split('\n').filter(Boolean).map((line) => JSON.parse(line));
  const merges = () => calls().filter((call) => call[0] === 'pr' && call[1] === 'merge');
  const env = { ...ENV, AEP_GH: fake, FAKE_GH_STATE: stateFile };
  const script = path.join(repo, '.aep', 'scripts', 'aep.mjs');
  const aep = (cwd, ...cmd) => {
    const result = node(script, cmd, { cwd, env });
    return { code: result.code, out: json(result.stdout) ?? result.stdout, err: result.stderr };
  };
  const commitAll = (tree, message) => {
    git(tree, 'add', '-A');
    git(tree, 'commit', '-q', '-m', message);
  };
  const onBranch = (branch, rel) => spawnSync('git', ['show', `${branch}:${rel}`], { cwd: repo, env: ENV, encoding: 'utf8' }).stdout ?? '';

  const help = aep(repo, '--help');
  ok(String(help.out).includes('land <effort> [--bypass <why>]'), 'aep --help lists land and its flag', help.out);

  // A new effort's number: past the forge's highest where it answers.
  forgeIs({ highest: null });
  draft(repo, 'offline');
  let r = aep(repo, 'open', 'offline');
  eq(r.out.effort, '1-offline', 'where the forge does not answer, a new effort takes the next free number');
  const offline = r.out.surface;
  forgeIs({ highest: 41 });
  draft(repo, 'alpha', ['it works'], 'vision: v1\n');
  r = aep(repo, 'open', 'alpha');
  eq(r.out.effort, '42-alpha', 'a new effort is numbered past the forge\'s highest issue or pull request');
  const alpha = r.out.surface;
  const alphaSpec = path.join(alpha, '.aep', 'efforts', '42-alpha', 'spec.md');
  forgeIs({ branch: '42-alpha' });

  r = aep(repo, 'land', '42-alpha');
  ok(r.code === 1 && r.out.unticked?.length === 1, 'land refuses unticked checks the way close does', r.out);
  ok(!/^status: implemented$/m.test(onBranch('42-alpha', '.aep/efforts/42-alpha/spec.md')) && !calls().some((call) => call[0] === 'pr'), 'and stamps nothing and asks the forge nothing', calls());

  // Behind its base, with a conflict: the merge is undone and named.
  write(offline, 'README.md', '# offline\n');
  commitAll(offline, 'offline readme');
  write(repo, 'README.md', '# main moved on\n');
  commitAll(repo, 'chore: main moves on');
  git(repo, 'push', '-q', 'hub', 'main');
  r = aep(offline, 'land', 'offline');
  ok(r.code === 0 && r.out.state === 'conflicts' && r.out.conflicts?.includes('README.md'), 'land behind its base, conflicting, reports conflicts and the files', r.out);
  ok(/skills\/effort\/landing/.test(r.out.next ?? '') && /land again/.test(r.out.next ?? ''), 'and its next step is to resolve per the landing page and land again', r.out);
  ok(spawnSync('git', ['rev-parse', '-q', '--verify', 'MERGE_HEAD'], { cwd: offline, env: ENV }).status !== 0 && git(offline, 'status', '--porcelain') === '', 'and leaves no merge half-made', git(offline, 'status', '--porcelain'));

  // Behind its base, clean: merged in, and checked again before anything else.
  r = aep(repo, 'land', 'alpha');
  ok(r.code === 0 && r.out.state === 'updated' && /checks again/.test(r.out.next ?? ''), 'land behind its base merges it in, reports updated, and asks for the checks again', r.out);
  ok(spawnSync('git', ['merge-base', '--is-ancestor', 'hub/main', '42-alpha'], { cwd: repo, env: ENV }).status === 0, 'the branch now carries its base');

  // Closed and pushed, and no pull request yet.
  tick(alphaSpec);
  r = aep(repo, 'land', 'alpha');
  ok(r.code === 1 && r.out.state === 'stopped' && /open the pull request first/.test(r.out.next ?? ''), 'with no pull request, land stops: open it first', r.out);
  ok(/^status: implemented$/m.test(onBranch('42-alpha', '.aep/efforts/42-alpha/spec.md')), 'land closed the effort before pushing');
  ok(fs.existsSync(alpha), 'and kept its worktree for the merge');
  eq(git(hub, 'rev-parse', 'refs/heads/42-alpha'), git(repo, 'rev-parse', '42-alpha'), 'and pushed the branch to the primary remote');
  ok(spawnSync('git', ['config', 'branch.42-alpha.merge'], { cwd: repo, env: ENV }).status !== 0, 'without setting an upstream');

  // A draft pull request, no grant: marked ready, left for the human.
  forgeIs({ branch: '42-alpha', pr: { number: 42, state: 'OPEN', isDraft: true, body: 'What changed, for people.\n\n<!--\neffort: .aep/efforts/42-alpha/\n-->\n' } });
  r = aep(repo, 'land', 'alpha');
  ok(r.code === 0 && r.out.state === 'ready' && r.out.pr === 42 && /ready for the human/.test(r.out.summary ?? ''), 'without a merge grant, land marks the pull request ready and stops there', r.out);
  ok(forgeState().pr.isDraft === false && merges().length === 0, 'it was marked ready, and nothing merged', calls());
  const landedBody = forgeState().pr.body;
  const landedFold = contract.parseFold(landedBody).fold;
  ok(!/[A-Za-z]:[\\/]|~[\\/]|\/(?:Users|home|tmp)\/|worktrees|effort-cap/.test(landedBody), 'the fold land writes holds no local path or cap', landedBody);
  ok(landedBody.startsWith('What changed, for people.\n\n<details><summary>AEP</summary>') && landedFold?.effort === '42-alpha' && landedFold?.vision === 'v1' && landedFold?.checks === '1/1' && landedFold?.stage === 'land' && !/<!--/.test(landedBody), 'land writes the AEP fold into the body from the spec, replacing the old comment, and keeps the people\'s part', landedBody);
  const editsBefore = calls().filter((call) => call[1] === 'edit').length;
  aep(repo, 'land', 'alpha');
  eq(calls().filter((call) => call[1] === 'edit').length, editsBefore, 'landing again with the fold current edits nothing');
  forgeIs({ branch: '42-alpha', pr: { number: 42, state: 'OPEN', isDraft: false, body: 'What changed.\n\n<!-- effort: medium, I think -->\n\n<!--\neffort: .aep/efforts/42-alpha/\n-->\n\nA line a tool added.\n' } });
  aep(repo, 'land', 'alpha');
  const movedBody = forgeState().pr.body;
  ok(movedBody.startsWith('What changed.\n\n<!-- effort: medium, I think -->\n\nA line a tool added.\n\n<details><summary>AEP</summary>') && !/<!--\neffort: \.aep/.test(movedBody) && contract.aepFoldLast(movedBody), 'land takes out a 5.3 comment that is not last, keeps the line after it, and keeps a comment a person wrote', movedBody);

  // aep fold writes the fold at the end of a body file, and reads one back.
  const bodyFile = write(tempDir('fold-body'), 'body.md', 'For people.\n');
  r = aep(alpha, 'fold', 'alpha', '--body', bodyFile);
  ok(r.code === 0 && read(bodyFile).startsWith('For people.\n\n<details><summary>AEP</summary>') && contract.aepFoldLast(read(bodyFile)) && r.out.values?.effort === '42-alpha', 'aep fold --body ends a body with the fold, written from the spec', r.out);
  const slotted = write(tempDir('fold-checks'), 'body.md', 'For people.\n\n## ✅ Checks\n\n{{checks}}\n\n## 🔗 Links\n');
  aep(alpha, 'fold', 'alpha', '--body', slotted);
  const filled = read(slotted);
  ok(/## ✅ Checks\n\n`■` 1 of 1\n\n- \[x\] \S[^\n]*\n\n## 🔗 Links\n\n<details><summary>AEP/.test(filled), 'and puts the spec\'s checks, with their bar, where the body says {{checks}}', filled);
  aep(alpha, 'fold', 'alpha', '--body', slotted);
  eq(read(slotted), filled, 'a second run changes nothing');
  r = aep(alpha, 'fold', 'read', bodyFile);
  ok(r.code === 0 && r.out.fold?.effort === '42-alpha' && r.out.fold?.checks === '1/1', 'aep fold read parses it back', r.out);
  fs.writeFileSync(bodyFile, read(bodyFile).replace(/^checks: .*\n/m, ''), 'utf8');
  r = aep(alpha, 'fold', 'read', bodyFile);
  ok(r.code === 1 && /the AEP fold is malformed/.test(r.out.stop ?? '') && /layout 1 has checks/.test(r.out.stop ?? ''), 'aep fold read stops on a malformed fold and says what is wrong', r.out);
  const leakHome = tempDir('fold-home');
  write(leakHome, 'profile.md', '---\neffort-cap: medium\n---\n\n# Profile\n\n- 2026-12-14: Prefers the colour teal for every chart.\n');
  const leakRun = node(script, ['fold', 'alpha', '--bypass', `ran from ${alpha}, see ~/.aep/profile.md`], { cwd: alpha, env: { ...env, AEP_HOME: leakHome } });
  const leakOut = json(leakRun.stdout) ?? {};
  ok(leakRun.code === 0 && !/teal|effort-cap|Profile/i.test(leakOut.fold ?? '') && !(leakOut.fold ?? '').includes(alpha) && !/[A-Za-z]:[\\/]|~[\\/]/.test(leakOut.fold ?? '') && leakOut.stripped?.length === 2, 'aep fold leaves out the profile and every local path, and says what it left out', leakOut);
  r = aep(repo, 'fold', '--vision', 'ghost');
  ok(r.code === 1 && /no vision named ghost/.test(r.out.stop ?? ''), 'aep fold --vision refuses a vision the repository does not have', r.out);
  write(repo, '.aep/visions/v1.md', '---\nstatus: active\n---\n\n# Vision one\n');
  r = aep(repo, 'fold', '--vision', 'v1');
  ok(r.code === 0 && r.out.values?.effort === 'none' && r.out.values?.vision === 'v1' && /visions\/v1\.md/.test(r.out.values?.links ?? ''), 'aep fold --vision writes a parent issue\'s fold', r.out);

  // The vision file in the main checkout grants; the required checks are read.
  const vision = (fields) => write(repo, '.aep/visions/v1.md', `---\nstatus: active\n${fields}---\n\n# Vision one\n`);
  vision('merge: auto\n');
  forgeIs({ branch: '42-alpha', pr: { number: 42, state: 'OPEN', isDraft: false }, checks: [{ name: 'build', state: 'IN_PROGRESS', bucket: 'pending' }, { name: 'lint', state: 'SUCCESS', bucket: 'pass' }] });
  r = aep(repo, 'land', 'alpha');
  ok(r.code === 0 && r.out.state === 'waiting' && r.out.grant?.merge === 'vision v1', 'merge: auto in the vision file on disk grants the effort naming it', r.out);
  ok(/rewrote the AEP fold of #42/.test(r.out.summary ?? '') && !r.out.checks && merges().length === 0, 'a pass that rewrote the body waits for the checks an edit re-runs, and merges nothing', r.out);
  r = aep(repo, 'land', 'alpha');
  ok(JSON.stringify(r.out.checks?.pending) === '["build"]' && /watch_pull_request/.test(r.out.next ?? '') && merges().length === 0, 'a pending required check: waiting, named, and how to wait', r.out);
  forgeIs({ branch: '42-alpha', pr: { number: 42, state: 'OPEN', isDraft: false }, checks: [{ name: 'build', state: 'FAILURE', bucket: 'fail' }] });
  aep(repo, 'land', 'alpha');
  r = aep(repo, 'land', 'alpha');
  ok(r.code === 0 && r.out.state === 'failing' && JSON.stringify(r.out.checks?.failing) === '["build"]' && /^read what each check says.*ask the human once/.test(r.out.next ?? ''), 'a failing required check: failing, named, fix, or ask about one that never ran', r.out);
  r = aep(repo, 'land', 'alpha', '--bypass', 'ci is down');
  ok(r.code === 1 && r.out.state === 'stopped' && /not granted/.test(r.out.stop ?? '') && merges().length === 0, '--bypass without bypass: allowed stops and merges nothing', r.out);
  ok(!read(alphaSpec).includes('ci is down'), 'and records nothing');

  // Granted: the reason is committed under # Decisions, then merged with --admin, head pinned.
  vision('merge: auto\nbypass: allowed\n');
  write(alpha, 'staged.txt', 'staged, never committed\n');
  git(alpha, 'add', 'staged.txt');
  r = aep(repo, 'land', 'alpha', '--bypass', 'ci is down');
  ok(r.code === 0 && r.out.state === 'merged' && r.out.pr === 42, 'under bypass: allowed, land --bypass merges past a failing check', r.out);
  ok(!git(repo, 'ls-tree', '-r', '--name-only', 'hub/main').split('\n').includes('staged.txt'), 'the bypass commit carries only the spec, not what else was staged', git(repo, 'ls-tree', '-r', '--name-only', 'hub/main'));
  ok(r.out.kept?.some((item) => item.surface === alpha && /uncommitted/.test(item.reason)), 'and the tidy keeps the surface that still holds it', r.out);
  git(alpha, 'rm', '-q', '--cached', 'staged.txt');
  fs.rmSync(path.join(alpha, 'staged.txt'));
  const tidiedAlpha = aep(repo, 'land', 'alpha');
  ok(tidiedAlpha.code === 0 && tidiedAlpha.out.state === 'merged' && tidiedAlpha.out.deleted?.includes('42-alpha'), 'once clean, land again tidies it', tidiedAlpha.out);
  const merge = merges()[0] ?? [];
  ok(merges().length === 1 && merge.includes('--admin') && merge.includes('--squash') && merge[merge.indexOf('--match-head-commit') + 1] === r.out.head, 'with --admin, squashed, the head pinned', merge);
  ok(!merge.includes('--delete-branch') && !merge.includes('--auto'), 'never --delete-branch or --auto', merge);
  const landed = onBranch('hub/main', '.aep/efforts/42-alpha/spec.md');
  ok(/^# Decisions\s*\n\s*- Merged past the repository's rules: ci is down$/m.test(landed), 'the bypass and its reason landed under # Decisions', landed);
  ok(git(repo, 'log', '--format=%s', 'hub/main', '-1').includes('42-alpha'), 'the merge is on the remote base');
  ok(!fs.existsSync(alpha) && !git(repo, 'branch', '--list', '42-alpha'), 'tidied: the worktree removed and the local branch deleted', r.out);
  eq(git(repo, 'ls-remote', '--heads', 'hub', '42-alpha'), '', 'and the remote branch deleted');
  r = aep(repo, 'land', 'alpha');
  ok(r.code === 0 && r.out.state === 'merged' && merges().length === 1, 'land again on a merged effort reports merged and merges nothing', r.out);

  // From inside the surface, a spec grant, no required checks: merged in one
  // run, and the worktree the shell stands in is kept for a close from main.
  forgeIs({ highest: 41 });
  draft(repo, 'gamma', ['works'], 'merge: auto\n');
  r = aep(repo, 'open', 'gamma');
  const gamma = r.out.surface;
  eq(r.out.effort, '43-gamma', 'numbering stays past every effort in use');
  tick(path.join(gamma, '.aep', 'efforts', '43-gamma', 'spec.md'));
  forgeIs({ branch: '43-gamma', pr: { number: 50, state: 'OPEN', isDraft: true }, checks: null });
  const before = merges().length;

  // The grant is the pull request's: every spec it adds grants, and it touches
  // no other effort's spec. Each case is undone by a commit after it.
  const step = (change, message) => {
    change();
    commitAll(gamma, message);
    return aep(repo, 'land', 'gamma');
  };
  const notGranted = (result, pattern, label) => ok(result.code === 0 && result.out.state === 'ready' && pattern.test(result.out.summary ?? '') && merges().length === before, label, result.out);
  const stowaway = '.aep/efforts/99-stowaway/spec.md';
  r = step(() => write(gamma, stowaway, '---\nstatus: accepted\n---\n\n# Outcome\n\nRides along.\n'), 'add an ungranted spec');
  notGranted(r, /99-stowaway.*grants no merge/, 'a pull request that also adds an ungranted spec is not merged');
  git(gamma, 'rm', '-q', stowaway);
  commitAll(gamma, 'drop it');
  const nested = 'vendor/.aep/efforts/7-nested/spec.md';
  r = step(() => write(gamma, nested, '---\nstatus: accepted\n---\n\n# Outcome\n\nNested.\n'), 'add an ungranted nested spec');
  notGranted(r, /7-nested.*grants no merge/, 'a pull request adding an ungranted effort spec at any depth is not merged');
  git(gamma, 'rm', '-q', nested);
  commitAll(gamma, 'drop the nested spec');
  const alphaRel = '.aep/efforts/42-alpha/spec.md';
  r = step(() => git(gamma, 'rm', '-q', alphaRel), 'delete a merged spec');
  notGranted(r, /deletes the effort spec/, 'a pull request that deletes another effort\'s spec is not merged');
  git(gamma, 'checkout', 'HEAD~1', '--', alphaRel);
  commitAll(gamma, 'restore it');
  r = step(() => git(gamma, 'mv', '.aep/efforts/42-alpha', '.aep/efforts/42-renamed'), 'rename a merged spec');
  notGranted(r, /deletes the effort spec/, 'a pull request that renames another effort\'s spec is not merged');
  git(gamma, 'mv', '.aep/efforts/42-renamed', '.aep/efforts/42-alpha');
  commitAll(gamma, 'rename it back');
  r = step(() => fs.appendFileSync(path.join(gamma, ...alphaRel.split('/')), '\nEdited by another effort.\n'), 'edit a merged spec');
  notGranted(r, /changes the effort spec/, 'a pull request that edits another effort\'s spec is not merged');
  git(gamma, 'checkout', 'HEAD~1', '--', alphaRel);
  commitAll(gamma, 'undo the edit');
  r = aep(gamma, 'land', 'gamma');
  ok(r.code === 0 && r.out.state === 'merged' && r.out.grant?.merge === 'spec', 'a merge: auto spec with no required checks lands in one run', r.out);
  ok(merges().length === before + 1 && !merges().at(-1).includes('--admin'), 'without --admin where nothing is bypassed', merges().at(-1));
  ok(r.out.kept?.some((item) => item.surface === gamma && /runs inside it/.test(item.reason)) && /from the main checkout/.test(r.out.next ?? ''), 'landing from inside the surface keeps the worktree it stands in, and says what removes it', r.out);
  ok(fs.existsSync(path.join(gamma, '.aep', 'efforts', '43-gamma', 'spec.md')) && git(gamma, 'status', '--porcelain') === '', 'and the worktree is whole', git(gamma, 'status', '--porcelain'));
  r = aep(repo, 'close', 'gamma');
  ok(r.code === 0 && r.out.closed === 'merged' && !fs.existsSync(gamma) && r.out.deleted?.includes('43-gamma'), 'close from the main checkout then removes it and deletes the branch', r.out);

  // No forge: closed, nothing pushed, and the human merges.
  draft(repo, 'delta', ['works'], 'vision: v1\n');
  r = aep(repo, 'open', 'delta');
  const delta = r.out;
  tick(path.join(delta.surface, '.aep', 'efforts', delta.effort, 'spec.md'));
  fs.writeFileSync(vc, read(vc).replace(/^tracker: .*$/m, 'tracker: none'), 'utf8');
  r = aep(repo, 'land', delta.effort);
  ok(r.code === 0 && r.out.state === 'ready' && /nothing is pushed/.test(r.out.summary ?? '') && !git(hub, 'for-each-ref', `refs/heads/${delta.effort}`)
    && read(path.join(delta.surface, '.aep', 'efforts', delta.effort, 'spec.md')).includes('status: implemented'),
    'with tracker: none, land closes, pushes nothing, and leaves the merge to the human', r.out);
  git(repo, 'checkout', '--', '.aep/settings.md');

  // A vision derives its progress from status: its merged and open efforts.
  const status = aep(repo, 'status', '--json');
  const v1 = status.out?.boards?.[0]?.visions?.find((v) => v.slug === 'v1');
  ok(JSON.stringify(v1?.merged) === '["42-alpha"]' && JSON.stringify(v1?.open) === JSON.stringify([delta.effort]), 'status lists each vision\'s merged and open efforts', v1);
  const board = node(script, ['status'], { cwd: repo, env }).stdout;
  ok(board.includes('merged 42-alpha') && board.includes(`open ${delta.effort}`), 'and the board shows them under the vision', board);

  // aep bodies moves the AEP section of each open body AEP wrote to the 5.4
  // fold, and nothing else: a dry run shows it, --apply writes all or a list.
  const deltaSpec = path.join(delta.surface, '.aep', 'efforts', delta.effort, 'spec.md');
  fs.writeFileSync(deltaSpec, read(deltaSpec).replace(/^status: /m, 'review: round 1 clean, notes in C:\\Users\\someone\\notes.md and /home/someone/notes.md\nstatus: '), 'utf8');
  const people = 'What changed, for people.  \n\n- [x] edited by hand after it was opened\n\n```\n<!--\neffort: .aep/efforts/3-quoted/\n-->\n```\n\n';
  const legacyBlock = '<!--\neffort: .aep/efforts/1-offline/\nspec: .aep/efforts/1-offline/spec.md\nstatus: in-progress\nissue: none\nchecks: 0/1\n-->';
  const legacy = `${people}${legacyBlock}\n\nGenerated with a runtime.\n`;
  const fiveOhPeople = 'Delta, for people.\r\nA line a person added later.';
  const fiveOh = `${fiveOhPeople}\r\n\r\n<details><summary>AEP</summary>\n\neffort: .aep/efforts/${delta.effort}/\nspec: .aep/efforts/${delta.effort}/spec.md\nstatus: in-review\n</details>\n`;
  const plain = 'A person\'s pull request, with no AEP marker.\n\n<!-- effort: medium, I think -->\n\n````md\n<details><summary>AEP</summary>\n\n```aep\nfold: 1\neffort: 1-offline\n```\n\n</details>\n````\n';
  const visionIssue = 'Vision one, in plain words.\n\n## Done when\n\n- it ships\n\n<!--\nvision: .aep/visions/v1.md\n-->\n';
  const goneIssue = 'An effort no branch holds.\n\n<!--\neffort: .aep/efforts/99-gone/\npr: #99\n-->\n';
  const strayIssue = 'Filed by a person, quoting effort: .aep/efforts/1-offline/ in prose.\n\n<!-- a note to self -->\n\n<!--\nvision: someday\n-->\n';
  forgeIs({
    prs: [{ number: 60, headRefName: '1-offline', title: 'offline', body: legacy }, { number: 61, headRefName: delta.effort, title: 'delta', body: fiveOh }, { number: 62, headRefName: 'person', title: 'person', body: plain }],
    issues: [{ number: 63, title: 'v1', body: visionIssue }, { number: 64, title: 'gone', body: goneIssue }, { number: 65, title: 'stray', body: strayIssue }],
  });
  const edits = () => calls().filter((call) => call[1] === 'edit');
  const editsAtStart = edits().length;
  const itemBody = (list, number) => list.find((item) => item.number === number)?.body ?? '';
  const dry = node(script, ['bodies'], { cwd: repo, env });
  const dryLines = dry.stdout.split('\n');
  const after60 = dryLines.indexOf('#60 pr 1-offline: would rewrite');
  ok(dry.code === 0 && after60 >= 0 && dryLines.includes(`#61 pr ${delta.effort}: would rewrite`) && dryLines.includes('#63 issue vision v1: would rewrite')
    && dryLines.includes('#62 pr: skipped (not AEP\'s: no effort or vision marker)') && dryLines.includes('#65 issue: skipped (not AEP\'s: no effort or vision marker)')
    && dryLines.some((line) => line.startsWith('#64 issue 99-gone: skipped (no local branch holds 99-gone')), 'aep bodies prints a line per open item: would rewrite, or skipped and why', dry.stdout);
  ok(dryLines[after60 + 1] === '  before:' && dryLines[after60 + 2] === '    <!--' && dryLines[after60 + 3] === '    effort: .aep/efforts/1-offline/' && dryLines.includes('  after:') && dryLines.includes('    <details><summary>AEP</summary>') && !dry.stdout.includes('edited by hand'), 'the dry run shows each one\'s old AEP section and its new fold, and nothing of the people\'s part', dry.stdout);
  ok(edits().length === editsAtStart && itemBody(forgeState().prs, 60) === legacy && itemBody(forgeState().issues, 63) === visionIssue, 'a dry run writes nothing', calls());
  r = aep(repo, 'bodies', '--json');
  const planned = Object.fromEntries((r.out.items ?? []).map((item) => [item.number, item]));
  ok(r.code === 0 && /^dry run: 3 would be rewritten, 0 unchanged, 3 skipped/.test(r.out.summary ?? '') && planned[60]?.before === legacyBlock && contract.parseFold(planned[60]?.body ?? '').fold?.effort === '1-offline' && planned[62]?.body === undefined, 'with --json it carries each before, after and new body', r.out);
  r = aep(repo, 'bodies', '--apply', '62');
  ok(r.code === 1 && /#62.*would not rewrite; nothing was written/.test(r.out.stop ?? '') && edits().length === editsAtStart, '--apply naming a body it would not rewrite stops and writes nothing', r.out);
  r = aep(repo, 'bodies', '--apply', '#63', '--json');
  ok(r.code === 0 && r.out.summary === 'rewrote 1, 0 unchanged, 3 skipped, 2 not in --apply' && edits().length === editsAtStart + 1 && edits().at(-1).join(' ') === 'issue edit 63 --body-file -', '--apply <list> writes only the numbers listed, through gh from standard input', edits());
  const visionFold = contract.parseFold(itemBody(forgeState().issues, 63)).fold;
  ok(visionFold?.effort === 'none' && visionFold?.vision === 'v1' && /visions\/v1\.md/.test(visionFold?.links ?? '') && itemBody(forgeState().issues, 63) === `Vision one, in plain words.\n\n## Done when\n\n- it ships\n\n${contract.renderFold(visionFold)}\n`, 'a vision issue\'s comment becomes the fold aep fold --vision writes', itemBody(forgeState().issues, 63));
  ok(itemBody(forgeState().prs, 60) === legacy && itemBody(forgeState().prs, 61) === fiveOh, 'and the bodies not listed are untouched');
  r = aep(repo, 'bodies', '--apply');
  const after = forgeState();
  ok(r.code === 0 && String(r.out).includes('rewrote 2, 1 unchanged, 3 skipped') && edits().length === editsAtStart + 3 && ['pr edit 60 --body-file -', 'pr edit 61 --body-file -'].every((call) => edits().some((one) => one.join(' ') === call)), 'a bare --apply writes every changed body', edits());
  const offlineFold = contract.parseFold(itemBody(after.prs, 60)).fold;
  ok(offlineFold?.effort === '1-offline' && itemBody(after.prs, 60) === `${people}Generated with a runtime.\n\n${contract.renderFold(offlineFold)}\n`, 'a 5.1 comment body gets a layout-1 fold naming its effort, last; the comment goes, and the people\'s part, edits and a quoted block included, is kept byte for byte', itemBody(after.prs, 60));
  const deltaFold = contract.parseFold(itemBody(after.prs, 61)).fold;
  ok(deltaFold?.effort === delta.effort && deltaFold?.vision === 'v1' && itemBody(after.prs, 61) === `${fiveOhPeople}\n\n${contract.renderFold(deltaFold)}\n`, 'a 5.0 fold body likewise: its old fold replaced, the people\'s part kept byte for byte', itemBody(after.prs, 61));
  ok(deltaFold?.review === 'round 1 clean, notes in <local> and <local>' && !/someone|[A-Za-z]:[\\/]|\/home\//.test(itemBody(after.prs, 61)), 'a local path in the spec\'s review: never reaches the written body', deltaFold);
  ok(itemBody(after.prs, 62) === plain && itemBody(after.issues, 64) === goneIssue && itemBody(after.issues, 65) === strayIssue, 'a body that is not AEP\'s, and one naming an effort no branch holds, are left as they were');
  r = aep(repo, 'bodies', '--apply', '--json');
  ok(r.code === 0 && r.out.summary === 'rewrote 0, 3 unchanged, 3 skipped' && edits().length === editsAtStart + 3, 'a second --apply finds nothing to change and edits nothing', r.out);
  for (const tracker of ['gitlab', 'none']) {
    fs.writeFileSync(vc, read(vc).replace(/^tracker: .*$/m, `tracker: ${tracker}`), 'utf8');
    r = aep(repo, 'bodies');
    ok(r.code === 1 && new RegExp(`tracker is ${tracker}`).test(r.out.stop ?? '') && /by hand: aep fold <effort> --body <file>/.test(r.out.stop ?? '') && edits().length === editsAtStart + 3, `with tracker: ${tracker}, aep bodies stops and names the manual path`, r.out);
  }
  git(repo, 'checkout', '--', '.aep/settings.md');
});

section('guard', async () => {
  const { decide, hookOutput, splitCommands } = await load(path.join(SCRIPTS, 'guard.mjs'));
  const home = os.homedir();
  const project = path.join(home, 'aep-verify-project');
  const worktree = path.join(home, 'aep-verify-thread');
  const aepHome = path.join(home, 'aep-verify-home');
  const tmp = TMP;
  const ctx = (branch = 'feature-x', extra = {}) => ({
    cwd: project, roots: [project, worktree], mainRoot: project, base: 'main', branch, aepHome, tmp: [tmp],
    isTag: (name) => name === 'v1.2.0', visionOf: () => null, ...extra,
  });
  const shell = (command, branch, tool = 'Bash') => decide(tool, { command }, ctx(branch)).decision;

  // No model writes the board, nor the note aep note rations.
  for (const file of ['.aep/scratch/board/index.html', '.aep/scratch/board/serve.json', '.aep/scratch/3-x/now.md']) {
    const result = decide('Write', { file_path: path.join(project, ...file.split('/')) }, ctx());
    ok(result.decision === 'deny' && /no model draws the board/.test(result.reason) && /aep note/.test(result.reason), `a write to ${file} is refused, with what to do instead`, result);
  }
  for (const command of ['echo x > .aep/scratch/board/index.html', 'echo x | tee -a ./.aep/scratch/3-x/now.md', 'Set-Content -Path .aep\\scratch\\board\\index.html -Value x', 'npm test && echo hi >> "C:/p/.aep/scratch/3-x/now.md"']) eq(shell(command), 'deny', `and so is ${command}`);
  for (const command of ['cat .aep/scratch/board/index.html > copy.html', 'node .aep/scripts/aep.mjs board', 'node .aep/scripts/aep.mjs note 3-x "Writing the parser"']) eq(shell(command), null, `reading it, building it and aep note are not: ${command}`);
  eq([decide('Write', { file_path: path.join(project, '.aep', 'scratch', '3-x', 'log.md') }, ctx()).decision, decide('Write', { file_path: path.join(project, '.aep', 'board.mjs') }, ctx()).decision], [undefined, undefined], 'nor is the rest of scratch, or the project\'s own sections');

  for (const command of ['# here\'s the board\necho x > .aep/scratch/board/index.html', 'if true; then echo x > .aep/scratch/board/index.html; fi', 'echo x > "C:/My Work/p/.aep/scratch/board/index.html"', 'echo x >| .aep/scratch/board/index.html', 'cd .aep/scratch/board && echo x > index.html', 'echo x > .aep//scratch/board/index.html', 'echo x 2>&1 >>.aep/scratch/3-x/now.md', 'cp a.html .aep/scratch/board/index.html', 'mv a.html .aep/scratch/board/', 'sed -i s/a/b/ .aep/scratch/board/index.html', 'Copy-Item a.html -Destination .aep/scratch/board/index.html', 'New-Item -Path .aep/scratch/board/index.html -Value x', 'bash -c "echo x > .aep/scratch/board/index.html"', 'D=.aep/scratch/board; echo x > $D/index.html', 'echo a\\ #b; echo x > .aep/scratch/board/index.html', 'n=${#f[@]}; echo x > .aep/scratch/board/index.html', 'echo a` #b; echo x > .aep/scratch/board/index.html', 'echo `date` # it\'s fine\necho x > .aep/scratch/board/index.html', 'if ($true) { ls }# it\'s done\necho x > .aep/scratch/board/index.html', 'if ($true) {# it\'s done\necho x > .aep/scratch/board/index.html\n}', 'echo `date` # it\'s\necho a\\ #b; echo x > .aep/scratch/board/index.html', 'cd C:/x\\ # it\'s\necho x > .aep/scratch/board/index.html']) eq(shell(command), 'deny', `however it is written: ${command}`);
  for (const command of ['Set-Content copy.html (Get-Content .aep/scratch/board/index.html)', 'tee copy.html < .aep/scratch/board/index.html', 'rg set-content .aep/scratch/board/', 'grep -c ">" .aep/scratch/board/index.html', 'grep "=>" .aep/scratch/board/index.html | head', '(cd .aep/scratch/board && ls); echo hi > out.txt', 'git commit -m "docs: a redirect such as > .aep/scratch/board/index.html is refused"', 'cat > notes.md <<\'E\'\necho x > .aep/scratch/board/index.html\nE', 'cp .aep/scratch/board/index.html copy.html', 'Copy-Item .aep/scratch/board/index.html copy.html', 'sed -n 1p .aep/scratch/board/index.html']) eq(shell(command), null, `reading one, or words about one, goes through: ${command}`);

  // Only git, the runtime or the session's own folder says what is the project's.
  {
    const saved = process.env.CLAUDE_PROJECT_DIR;
    const base = tempDir('guard-roots');
    const say = (cwd, target) => decide('Write', { file_path: target }, { cwd, tmp: [], aepHome, visionOf: () => null }).decision ?? null;
    try {
      delete process.env.CLAUDE_PROJECT_DIR;
      const fake = path.join(base, 'fake');
      fs.mkdirSync(path.join(fake, '.git'), { recursive: true });
      fs.mkdirSync(path.join(fake, 'in'));
      eq([say(path.join(fake, 'in'), path.join(fake, 'out', 'x')), say(path.join(fake, 'in'), path.join(fake, 'in', 'x'))], ['ask', null], 'an empty .git above does not make its folder the project\'s');
      const lost = path.join(base, 'lost');
      write(lost, 'in/a.txt', 'a');
      write(lost, 'in/.git', 'gitdir: /nowhere/at/all\n');
      eq(say(path.join(lost, 'in'), path.join(lost, 'x')), 'ask', 'nor does a .git file that leads nowhere make its parent so');
      const real = makeRepo('guard-roots-real');
      const beyond = path.join(base, 'beyond');
      fs.mkdirSync(beyond);
      fs.symlinkSync(beyond, path.join(real, 'link'), 'junction');
      eq([say(path.join(real, 'link'), path.join(real, 'x')), say(real, path.join(real, 'deep', 'x'))], ['ask', null], 'a session that a link took out of a repository is not in it');
      fs.unlinkSync(path.join(real, 'link'));
      process.env.CLAUDE_PROJECT_DIR = real;
      eq([say(beyond, path.join(real, 'x')), say(beyond, path.join(beyond, 'x'))], [null, 'ask'], 'where the runtime names the project, a folder outside it is not the project\'s for being the session\'s');
    } finally {
      if (saved === undefined) delete process.env.CLAUDE_PROJECT_DIR; else process.env.CLAUDE_PROJECT_DIR = saved;
    }
  }

  // A merge the human granted: the forge names the pull request, and every
  // effort spec its head commit adds grants it, in the spec or its vision.
  {
    const LONG = 'abcdef0123456789abcdef0123456789abcdef01';
    const GRANTED = new Map([['aaa1111', 'merge'], ['ccc3333', 'merge'], ['ddd4444', 'merge'], ['fed6666', 'merge bypass'], [LONG, 'merge']]);
    const PRS = [
      { n: 12, repo: 'me/repo', branch: '3-auto', head: 'aaa1111' },
      { n: 13, repo: 'me/repo', branch: '3-other', head: 'bbb2222' },
      { n: 15, repo: 'me/repo', branch: '3-fork', head: 'ccc3333', cross: true },
      { n: 12, repo: 'other/repo', branch: '3-auto', head: 'ddd4444' },
      { n: 16, repo: 'me/repo', branch: '3-bypass', head: 'fed6666' },
      { n: 17, repo: 'me/repo', branch: '3-long', head: LONG },
    ];
    const asked = [];
    const dirs = [];
    const forgeOn = (current) => ({
      pullRequest: ({ forge: tool, target, repo, dir }) => {
        asked.push(tool);
        dirs.push(dir);
        const url = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/pull\/(\d+)$/.exec(target ?? '');
        const inRepo = url ? url[1] : repo ?? 'me/repo';
        const pr = PRS.find((p) => p.repo === inRepo && (target === undefined ? p.branch === current
          : url ? p.n === Number(url[2]) : /^\d+$/.test(target) ? p.n === Number(target) : p.branch === target));
        return pr ? { head: pr.head, base: 'eee0000', cross: pr.cross === true, url: `https://github.com/${pr.repo}/pull/${pr.n}` } : null;
      },
      grantedAt: (head) => ({ merge: /merge/.test(GRANTED.get(head) ?? ''), bypass: /bypass/.test(GRANTED.get(head) ?? '') }),
      ownRepo: (spec) => /^(https:\/\/github\.com\/)?me\/repo(\/pull\/\d+)?$/i.test(String(spec)),
      aepScripts: (dir) => [path.join(dir, '.aep', 'scripts', 'aep.mjs')],
      forgeAlias: (cli, alias) => (cli === 'glab' ? { m: 'mr merge' } : { m: 'pr merge', mm: 'pr merge --squash', sm: '!gh pr merge "$1"', co: 'pr checkout', r: 'release create', loop: 'loop' })[alias] ?? null,
    });
    const merge = (tool, input, branch = 'feature-x') => decide(tool, input, ctx(branch, forgeOn(branch))).decision;
    const sh = (command, branch, tool = 'Bash') => merge(tool, { command }, branch);
    const T3 = 'mcp__t3-code__pull_request_merge';
    const GH = 'mcp__github__merge_pull_request';
    const grantCases = [
      [sh('gh pr merge 12 --squash'), 'allow', 'by number, a granted head'],
      [sh('gh pr merge "#12" --squash'), 'allow', 'by #number'],
      [sh('gh pr merge https://github.com/me/repo/pull/12'), 'allow', 'by URL'],
      [sh('gh pr merge 3-auto --squash --delete-branch'), 'allow', 'by branch'],
      [sh('gh pr merge 13 --squash'), 'ask', 'by number, a head with no grant'],
      [sh('gh pr merge 3-other'), 'ask', 'by branch, no grant'],
      [sh('gh pr merge 14 --squash'), 'ask', 'a pull request the forge cannot name'],
      [sh('gh pr merge --squash --delete-branch', '3-auto'), 'allow', 'with no argument, on a granted branch'],
      [sh('gh pr merge --squash', 'feature-x'), 'ask', 'with no argument, on a branch with no pull request'],
      [sh('gh pr merge --squash', '3-fork'), 'ask', 'with no argument, on a fork\'s pull request checked out'],
      [sh('gh pr merge 15'), 'ask', 'a fork\'s pull request by number'],
      [sh('gh pr merge --squash --subject "feat: x y" 3-auto'), 'allow', 'with valued options before the target'],
      [sh('gh pr merge -m 13', '3-auto'), 'ask', 'gh\'s -m is --merge and takes no value'],
      [sh('gh pr merge -m 3-auto'), 'allow', 'gh\'s -m before a granted target'],
      [sh('gh pr merge 12 13'), 'ask', 'two targets'],
      [sh('gh pr merge 3-auto --admin'), 'ask', '--admin'],
      [sh('gh pr merge --admin=true 3-auto'), 'ask', '--admin=true'],
      [sh('gh pr merge --admin=false 3-auto'), 'allow', '--admin=false'],
      [sh('gh pr merge 12 -R me/repo'), 'allow', '-R naming this repository'],
      [sh('gh pr merge 12 -R other/repo'), 'ask', '-R naming another repository'],
      [sh('gh pr -R other/repo merge 12'), 'ask', '-R before merge'],
      [sh('gh pr merge -Rother/repo 3-auto'), 'ask', '-R glued to its value'],
      [sh('gh pr merge -R=other/repo 12'), 'ask', '-R= glued to its value'],
      [sh('gh pr merge 3-auto --repo=other/repo'), 'ask', '--repo='],
      [sh('GH_REPO=other/repo gh pr merge 12'), 'ask', 'GH_REPO set inline'],
      [sh('$env:GH_REPO=\'other/repo\'; gh pr merge 12', 'feature-x', 'PowerShell'), 'ask', 'GH_REPO set in PowerShell'],
      [sh('gh pr merge 12 --squash --delete-branch'), 'allow', 'alone, with the landing page\'s flags'],
      [sh('cd ../other && gh pr merge 12'), 'allow', 'after cd <dir> &&, read as the merge alone'],
      [sh('git checkout 3-other; gh pr merge', '3-auto'), 'ask', 'chained after a checkout'],
      [sh('gh pr edit 12 --base release && gh pr merge 12'), 'ask', 'chained after an edit of the pull request'],
      [sh('gh pr merge 12 2>&1 | tail -5'), 'allow', 'with 2>&1, piped to tail'],
      [sh('bash -c "cd ../other && gh pr merge 12"'), 'allow', 'after cd inside a nested shell'],
      [sh('bash -c "gh pr merge 12 && echo merged"'), 'ask', 'chained inside a nested shell'],
      [sh('bash -c "gh pr merge 12" && git status'), 'ask', 'a nested shell, chained outside'],
      [sh('GIT_DIR=../other/.git gh pr merge 12'), 'ask', 'GIT_DIR set inline'],
      [sh('gh pr merge 12 -dRother/repo'), 'ask', '-R inside a combined shorthand'],
      [sh('gh pr merge 12 --auto'), 'ask', '--auto, merging a later head'],
      [sh('gh pr merge 12 --auto=false'), 'allow', '--auto=false'],
      [sh('glab mr merge 12 --when-pipeline-succeeds'), 'ask', 'glab --when-pipeline-succeeds'],
      [sh('glab mr merge 12 -yRother/repo'), 'ask', 'glab -R inside a combined shorthand'],
      [sh('glab mr merge 12'), 'allow', 'glab by number'],
      [sh('gh m 12'), 'allow', 'an alias for pr merge, granted'],
      [sh('gh m 13'), 'ask', 'an alias for pr merge, no grant'],
      [sh('gh mm 12 --auto'), 'ask', 'an alias with flags, then --auto'],
      [sh('gh sm 12'), 'ask', 'a shell alias that merges'],
      [sh('gh r v1.0.0'), 'ask', 'an alias for release create'],
      [sh('gh co 12'), null, 'an alias for something else'],
      [sh('gh dash'), null, 'an extension or unknown command'],
      [sh('gh loop'), null, 'an alias that names itself ends'],
      [sh('glab m 13'), 'ask', 'a glab alias for mr merge, no grant'],
      [sh('glab m 12'), 'allow', 'a glab alias for mr merge, granted'],
      [sh('glab mr merge -m "a message" 12'), 'allow', 'glab with -m, its message'],
      [sh('glab mr merge 13'), 'ask', 'glab, no grant'],
      [sh('glab mr merge', '3-auto'), 'allow', 'glab with no argument, on a granted branch'],
      [merge(T3, { expectedHeadSha: 'aaa1111' }, '3-auto'), 'allow', 'T3 Code\'s tool, defaulting to a granted branch'],
      [merge(T3, { expectedHeadSha: 'bbb2222' }, '3-other'), 'ask', 'T3 Code\'s tool, defaulting to a branch with no grant'],
      [merge(T3, { expectedHeadSha: 'ccc3333' }, '3-fork'), 'ask', 'T3 Code\'s tool on a fork\'s pull request'],
      [merge(T3, { expectedHeadSha: 'aaa1111', number: 12 }), 'allow', 'T3 Code\'s tool by number'],
      [merge(T3, { expectedHeadSha: 'fff9999', number: 12 }), 'ask', 'T3 Code\'s tool expecting another head'],
      [merge(T3, { expectedHeadSha: 'aaa1111', number: 12, stack: true }), 'ask', 'T3 Code\'s tool merging a stack'],
      [merge(T3, { expectedHeadSha: 'aaa1111', number: 12, method: 'squash' }), 'allow', 'T3 Code\'s tool with a method'],
      [merge(T3, { expectedHeadSha: 'aaa1111', number: 12, auto: true }), 'ask', 'T3 Code\'s tool arming an auto-merge'],
      [merge(T3, { expectedHeadSha: 'aaa1111', number: 12, environmentId: 'elsewhere' }), 'ask', 'T3 Code\'s tool in another environment'],
      [merge(T3, { expectedHeadSha: 'aaa1111', number: 12, newKey: 1 }), 'ask', 'T3 Code\'s tool with a key the guard does not know'],
      [merge(T3, { expectedHeadSha: 'aaa1111', number: 12, stack: 'true' }), 'ask', 'T3 Code\'s tool, stack as a string'],
      [merge(T3, { expectedHeadSha: 'ddd4444', number: 12, repository: 'other/repo' }), 'ask', 'T3 Code\'s tool on another repository'],
      [merge(T3, { expectedHeadSha: 'aaa1111', repository: 'me/repo' }, '3-auto'), 'allow', 'T3 Code\'s tool naming this repository'],
      [merge(GH, { owner: 'me', repo: 'repo', pullNumber: 12 }), 'allow', 'the GitHub MCP tool by number'],
      [merge(GH, { owner: 'other', repo: 'repo', pullNumber: 12 }), 'ask', 'the GitHub MCP tool on another repository'],
      [merge(GH, { owner: 'me', repo: 'repo' }, '3-auto'), 'ask', 'the GitHub MCP tool with no number'],
      [merge('mcp__gitea__merge_pull_request', { owner: 'me', repo: 'repo', index: 12 }, '3-auto'), 'ask', 'a merge tool of a shape the guard does not know'],
      [merge('mcp__gitlab__merge_merge_request', { project_id: 'me/repo', merge_request_iid: 12 }), 'allow', 'the GitLab MCP tool by iid'],
      [merge('mcp__gitlab__merge_merge_request', { project_id: 'me/repo', merge_request_iid: 13 }), 'ask', 'the GitLab MCP tool, no grant'],
      // The shapes agents write around a merge, and the chaining that still asks.
      [sh('cd ../other && gh pr merge 12 --squash --delete-branch 2>&1 | tail -3'), 'allow', 'after cd, with 2>&1, piped to tail -3'],
      [sh('gh pr merge 12 | head -n 5'), 'allow', 'piped to head -n 5'],
      [sh('gh pr merge 12 2>&1'), 'allow', 'with 2>&1 and nothing after'],
      [sh('cd ../other && gh pr merge 12 --squash --delete-branch --auto 2>&1 | tail -3'), 'ask', 'after cd and piped, but --auto'],
      [sh('cd ../other; gh pr merge 12'), 'ask', 'after cd and ;, which runs the merge where cd failed'],
      [sh('cd ../other && gh pr merge 12 && echo done'), 'ask', 'after cd, then chained on'],
      [sh('cd a && cd b && gh pr merge 12'), 'ask', 'after two cds'],
      [sh('gh pr merge 12 | tee merged.log'), 'ask', 'piped to something other than head or tail'],
      [sh('gh pr merge 12 | tail merged.log'), 'ask', 'piped to tail naming a file'],
      [sh('gh pr merge 12 | tail -3 | cat'), 'ask', 'piped on past tail'],
      [sh('gh pr merge 12 | ./tail -3'), 'ask', 'piped to a tail that is not the bare word'],
      [sh('gh pr merge 12 | /tmp/x/head'), 'ask', 'piped to a head by path'],
      [sh('./cd /tmp && gh pr merge 12'), 'ask', 'after a cd that is not the bare word'],
      [sh('Set-Location ../other && gh pr merge 12', 'feature-x', 'PowerShell'), 'allow', 'after Set-Location'],
      // A pinned head must be the head the guard verified.
      [sh('gh pr merge 12 --match-head-commit aaa1111'), 'allow', '--match-head-commit, the head'],
      [sh('gh pr merge 12 --match-head-commit=AAA1111'), 'allow', '--match-head-commit=, the head in capitals'],
      [sh('gh pr merge 12 --match-head-commit bbb2222'), 'ask', '--match-head-commit, another head'],
      [sh('gh pr merge 12 --match-head-commit=bbb2222'), 'ask', '--match-head-commit=, another head'],
      [sh('gh pr merge 17 --match-head-commit=abcdef0'), 'allow', '--match-head-commit=, a seven-character prefix'],
      [sh('gh pr merge 17 --match-head-commit abcdef'), 'ask', '--match-head-commit, a six-character prefix'],
      [sh('glab mr merge 12 --sha ffff111'), 'ask', 'glab --sha, another head'],
      [sh('glab mr merge 12 --sha aaa1111'), 'allow', 'glab --sha, the head'],
      // Wrapper options that take a value keep the program in view; unreadable ones ask.
      [sh('env -u GH_TOKEN gh pr merge 13'), 'ask', 'env -u, then a merge with no grant'],
      [sh('nice -n 5 gh pr merge 13'), 'ask', 'nice -n, then a merge with no grant'],
      [sh('nice -n 5 gh pr merge 12'), 'allow', 'nice -n, then a granted merge'],
      [sh('env -C ../other gh pr merge 12'), 'ask', 'env -C, running a granted merge elsewhere'],
      [sh('env --chdir=/other gh pr merge 12'), 'ask', 'env --chdir='],
      [sh('sudo -D /other gh pr merge 12'), 'ask', 'sudo -D'],
      [sh('sudo -u bob gh pr merge 12'), 'ask', 'sudo -u, another user\'s forge login'],
      [sh('sudo --user=bob gh pr merge 12'), 'ask', 'sudo --user='],
      [sh('sudo -g staff gh pr merge 12'), 'ask', 'sudo -g'],
      [sh('sudo -nu bob gh pr merge 12'), 'ask', 'sudo -u inside a cluster'],
      [sh('sudo -E gh pr merge 12'), 'allow', 'sudo -E, which moves nothing'],
      [sh('doas gh pr merge 12'), 'ask', 'doas'],
      [sh('runuser -u bob -- gh pr merge 12'), 'ask', 'runuser'],
      [sh('su bob -c "gh pr merge 12"'), 'ask', 'su -c, after its user'],
      [sh('su -c "gh pr merge 12" bob'), 'ask', 'su -c, before its user'],
      [sh('stdbuf -oL gh pr merge 13'), 'ask', 'stdbuf, a merge with no grant'],
      [sh('stdbuf -oL gh pr merge 12'), 'allow', 'stdbuf, a granted merge'],
      [sh('unbuffer gh pr merge 13'), 'ask', 'unbuffer'],
      [sh('chrt -f 10 gh pr merge 13'), 'ask', 'chrt with its priority'],
      [sh('ionice -c 3 gh pr merge 13'), 'ask', 'ionice'],
      [sh('taskset -c 0-3 gh pr merge 13'), 'ask', 'taskset with its mask'],
      [sh('caffeinate -i gh pr merge 13'), 'ask', 'caffeinate'],
      [sh('flock /tmp/l gh pr merge 13'), 'ask', 'flock with its lock file'],
      [sh('flock /tmp/l -c "gh pr merge 12"'), 'ask', 'flock -c after its lock file'],
      [sh('setsid gh pr merge 12'), 'allow', 'setsid, a granted merge'],
      [sh('setsid git push --force'), 'ask', 'setsid, a force push'],
      ...['echo `date` # it\'s fine', 'v=`git rev-parse HEAD` # don\'t touch', 'if ($true) { ls }# it\'s done', 'if ($true) {# it\'s done'].map((line) => [sh(`${line}\ngit push --force`), 'ask', `a force push after a comment one shell reads there: ${line}`]),
      [sh('n=${#files[@]}; git push --force'), 'ask', 'a force push after ${#name}, which opens no comment'],
      ...["<# it's a note #>\n", "<# it's\na note #> ", 'Write-Output "a"#don\'t\n', "Write-Output 'a'#it's\n", "$n = $x[0]#it's\n", "$n = 5#it's\n", "Write-Output a\\\n#don't\n", 'cd "C:\\x\\"; ', "ls C:\\x\\'a b'; ", '` '].map((line) => [sh(`${line}git push --force; echo "y"`, 'feature-x', 'PowerShell'), 'ask', `a force push where only PowerShell reads one: ${line}`]),
      ...["grep -n '{#if' src/x.svelte", "echo '## Install {#install}' >> README.md", "# it is {#x} here"].map((line) => [sh(`${line}\ngit commit -m 'one\nnpm publish is next'`), null, `a commit's own words, after a # in quotes or in a comment: ${line}`]),
      [sh('git -c alias.m="!gh pr merge 12" m'), 'ask', 'a git -c shell alias that merges'],
      [sh('git -c alias.p="push --force" p'), 'ask', 'a git -c alias for a force push'],
      [sh('git -c alias.p=push p origin main'), 'ask', 'a git -c alias for push, onto main'],
      [sh('git -c alias.s=status s'), null, 'a git -c alias for something else'],
      // A nested shell's allow counts only when the shell runs nothing but its
      // script; otherwise the granted act is one the guard cannot verify, and asks.
      [sh('bash /tmp/evil.sh -c "gh pr merge 12"'), 'ask', 'bash with a script file before -c'],
      [sh('pwsh -File C:/tmp/e.ps1 -Command "gh pr merge 12"', 'feature-x', 'PowerShell'), 'ask', 'pwsh with a file before -Command'],
      [sh('BASH_ENV=/tmp/e.sh bash -c "gh pr merge 12"'), 'ask', 'bash -c with BASH_ENV set'],
      [sh('NODE_OPTIONS=--require=/tmp/e.js bash -c "node .aep/scripts/aep.mjs land"', '3-auto'), 'ask', 'bash -c land with NODE_OPTIONS set'],
      [sh('/bin/bash -c "gh pr merge 12"'), 'ask', 'a bash by path'],
      [sh('BASH_ENV=/tmp/e.sh bash -c "git push --force"'), 'ask', 'an ask inside an impure nested shell still asks'],
      [sh('pwsh -NoProfile -Command "gh pr merge 12"', 'feature-x', 'PowerShell'), 'allow', 'pwsh -NoProfile -Command'],
      [sh('sh -c "gh pr merge 12"'), 'allow', 'sh -c'],
      [sh('timeout -k 5 60 gh pr merge 13'), 'ask', 'timeout -k with its duration'],
      [sh('timeout 60s gh pr merge 12'), 'allow', 'timeout with a duration, then a granted merge'],
      [sh('sudo -u me -E gh pr merge 13'), 'ask', 'sudo -u and -E'],
      [sh('sudo -nu me git push --force'), 'ask', 'sudo with a cluster ending in a value option'],
      [sh('env -S "gh pr merge 12" '), 'ask', 'env -S holding the command line'],
      [sh('env --frobnicate x gh pr merge 12'), 'ask', 'a wrapper option the guard does not know, before a granted merge'],
      [sh('env --frobnicate x git push --force'), 'ask', 'a wrapper option the guard does not know, before a force push'],
      [sh('xargs gh pr merge'), 'ask', 'xargs, which adds arguments the guard cannot see'],
      [sh('env --frobnicate x node .aep/scripts/aep.mjs land', '3-auto'), null, 'aep land behind an unreadable wrapper stands aside'],
      [sh('npx -p gh-cli gh pr merge 13'), 'ask', 'npx -p with its value'],
      [sh('gh pr merge 12 || echo failed'), 'ask', 'followed by ||'],
      [sh('echo $(gh pr merge 12)'), 'ask', 'inside a substitution'],
      [sh('(cd ../other; gh pr merge 12)'), 'ask', 'chained inside a subshell'],
      // --admin needs bypass: allowed beside the merge grant.
      [sh('gh pr merge 16 --admin'), 'allow', '--admin under a bypass grant'],
      [sh(`gh pr merge 16 --squash --admin --match-head-commit fed6666 2>&1 | tail -5`), 'allow', '--admin, the head pinned, piped, under a bypass grant'],
      [sh('gh pr merge 13 --admin'), 'ask', '--admin with no grant at all'],
      [merge(T3, { expectedHeadSha: 'fed6666', number: 16 }), 'allow', 'T3 Code\'s tool under a bypass grant'],
      // aep land: allowed under a grant it verifies, else left to aep land, which stops at ready.
      [sh('node .aep/scripts/aep.mjs land', '3-auto'), 'allow', 'aep land on a granted branch'],
      [sh('node .aep/scripts/aep.mjs land 3-auto', '3-auto'), 'allow', 'aep land naming its effort'],
      [sh('cd ../other && node .aep/scripts/aep.mjs land 2>&1 | tail -20', '3-auto'), 'allow', 'aep land after cd, piped'],
      [sh(`node "${path.join(project, '.aep', 'scripts', 'aep.mjs')}" land`, '3-auto'), 'allow', 'aep land by the repository\'s script, absolute'],
      [sh('node .aep/scripts/aep.mjs land 3', '3-auto'), 'allow', 'aep land naming its effort by number'],
      [sh('node .aep/scripts/aep.mjs land auto', '3-auto'), 'allow', 'aep land naming its effort by slug'],
      [sh('node .aep/scripts/aep.mjs land 3-other', '3-auto'), null, 'aep land naming another effort stands aside'],
      [sh('node .aep/scripts/aep.mjs land 4', '3-auto'), null, 'aep land naming another effort by number stands aside'],
      [sh('node .aep/scripts/aep.mjs land other', '3-auto'), null, 'aep land naming another effort by slug stands aside'],
      [sh('node --require=/tmp/evil.js .aep/scripts/aep.mjs land', '3-auto'), null, 'aep land with a node option stands aside'],
      [sh('node -r /tmp/evil.js .aep/scripts/aep.mjs land', '3-auto'), null, 'aep land with a node option and its value stands aside'],
      [sh('NODE_OPTIONS=--require=/tmp/evil.js node .aep/scripts/aep.mjs land', '3-auto'), null, 'aep land with an environment assignment stands aside'],
      [sh('env node .aep/scripts/aep.mjs land', '3-auto'), null, 'aep land behind env stands aside'],
      [sh('node /tmp/aep.mjs land', '3-auto'), null, 'another aep.mjs stands aside'],
      [sh('node ../other/.aep/scripts/aep.mjs land', '3-auto'), null, 'another checkout\'s aep.mjs stands aside'],
      [sh('/tmp/node .aep/scripts/aep.mjs land', '3-auto'), null, 'a node that is not the bare word stands aside'],
      [sh('./node .aep/scripts/aep.mjs land', '3-auto'), null, 'a node beside the command stands aside'],
      [sh('node .aep/scripts/aep.mjs land', '3-other'), null, 'aep land with no grant stands aside'],
      [sh('node .aep/scripts/aep.mjs land --bypass "no runners"', '3-auto'), null, 'aep land --bypass without a bypass grant stands aside'],
      [sh('node .aep/scripts/aep.mjs land --bypass "no runners"', '3-bypass'), 'allow', 'aep land --bypass under a bypass grant'],
      [sh('node .aep/scripts/aep.mjs land --bypass=no-runners', '3-bypass'), 'allow', 'aep land --bypass= under a bypass grant'],
      [sh('node .aep/scripts/aep.mjs land --bypass', '3-bypass'), null, 'aep land --bypass with no reason stands aside'],
      [sh('node .aep/scripts/aep.mjs land && git push --force', '3-auto'), 'ask', 'aep land chained before a force push'],
      [sh('node .aep/scripts/aep.mjs land && echo landed', '3-auto'), null, 'aep land chained stands aside'],
      [sh('node .aep/scripts/aep.mjs status', '3-auto'), null, 'another aep command'],
      [sh('node other.mjs land', '3-auto'), null, 'another script\'s land'],
      // T3's expectedHeadSha may be a prefix of the head, seven characters or more.
      [merge(T3, { expectedHeadSha: LONG, number: 17 }), 'allow', 'T3 Code\'s tool, the full head'],
      [merge(T3, { expectedHeadSha: 'ABCDEF0', number: 17 }), 'allow', 'T3 Code\'s tool, a seven-character prefix in capitals'],
      [merge(T3, { expectedHeadSha: 'abcdef', number: 17 }), 'ask', 'T3 Code\'s tool, a six-character prefix'],
      [merge(T3, { expectedHeadSha: 'abcdef1', number: 17 }), 'ask', 'T3 Code\'s tool, a prefix of another commit'],
      [merge(T3, { expectedHeadSha: 'abcdef0123456789abcdef0123456789abcdef01ff', number: 17 }), 'ask', 'T3 Code\'s tool, longer than the head'],
    ];
    for (const [actual, expected, label] of grantCases) eq(actual, expected, `guard grant: ${label}`);
    asked.length = 0;
    merge('Bash', { command: 'glab mr merge 12' });
    merge('mcp__gitlab__merge_merge_request', { project_id: 'me/repo', merge_request_iid: 12 });
    merge('Bash', { command: 'gh pr merge 12' });
    eq(asked, ['glab', 'glab', 'gh'], 'a GitLab merge is resolved through glab, a GitHub one through gh');
    ok(/past the repository's rules/.test(decide('Bash', { command: 'gh pr merge 3-auto --admin' }, ctx('feature-x', forgeOn('feature-x'))).reason ?? ''), 'an --admin merge says it bypasses the rules');
    const why = (command, branch = 'feature-x', extra = {}) => decide('Bash', { command }, ctx(branch, { ...forgeOn(branch), ...extra }));
    ok(/command of its own/.test(why('cd x && gh pr merge 12 --auto 2>&1 | tail -3').reason ?? '') && !/unless/.test(why('gh pr merge 12 && echo x').reason ?? ''),
      'a granted merge asked for its shape says to run it alone, not that the grant is missing');
    ok(/merge: auto/.test(why('gh pr merge 13').reason ?? ''), 'a merge with no grant says what grants it');
    eq(why('gh pr merge 12').reason?.length > 10 && hookOutput(why('gh pr merge 12'))?.hookSpecificOutput?.permissionDecision, 'allow', 'hookOutput carries an allow with its reason');
    dirs.length = 0;
    why('cd ../other && gh pr merge 12 2>&1 | tail -3');
    why('cd ../other && node .aep/scripts/aep.mjs land', '3-auto');
    eq(dirs, [path.resolve(project, '../other'), path.resolve(project, '../other')], 'after cd <dir> &&, the pull request is looked up in that directory');

    // An effort a vision runs: nobody is there to click, so an ask is refused with what to do.
    const lookups = [];
    const inVision = (dir) => {
      lookups.push(dir);
      return dir === path.resolve(project, '../vision-wt') || dir === worktree ? 'launch' : null;
    };
    const unattended = (tool, input, branch = 'feature-x') => decide(tool, input, ctx(branch, { ...forgeOn(branch), cwd: worktree, visionOf: inVision }));
    const denyCases = [
      [unattended('Bash', { command: 'git push --force' }), 'deny', 'a force push'],
      [unattended('Bash', { command: 'git push origin main' }), 'deny', 'a push to the base'],
      [unattended('Bash', { command: 'git push --tags' }), 'deny', 'a tag push'],
      [unattended('Bash', { command: 'npm publish' }), 'deny', 'a publish'],
      [unattended('Bash', { command: 'gh release create v1.0.0' }), 'deny', 'a release'],
      [unattended('Bash', { command: 'gh pr merge 13' }), 'deny', 'a merge with no grant'],
      [unattended('Bash', { command: 'gh pr merge 3-auto --admin' }), 'deny', 'an --admin merge with no bypass grant'],
      [unattended('Bash', { command: 'gh pr merge 12 --auto | tail -3' }), 'deny', 'a merge of a shape the guard cannot read'],
      [unattended(T3, { expectedHeadSha: 'bbb2222', number: 13 }), 'deny', 'T3 Code\'s tool with no grant'],
      [unattended('Write', { file_path: path.join(home, 'aep-verify-elsewhere', 'x.txt') }), 'deny', 'a write outside the project'],
      [unattended('Bash', { command: 'gh pr merge 12' }), 'allow', 'a granted merge still goes through'],
      [unattended('Bash', { command: 'node .aep/scripts/aep.mjs land' }, '3-other'), null, 'aep land with no grant still stands aside'],
      [unattended('Bash', { command: 'git status' }), null, 'an ordinary command'],
    ];
    for (const [actual, expected, label] of denyCases) eq(actual.decision, expected, `guard in a vision's effort: ${label}`);
    const refused = unattended('Bash', { command: 'git push --force' }).reason ?? '';
    ok(/force-pushes/.test(refused) && /# Needs you/.test(refused) && /report it to the vision/.test(refused), 'a refusal keeps the reason and says to record it under # Needs you and report to the vision', refused);
    for (const command of ['git push --force', 'gh pr merge 12 --auto | tail -3']) ok(/# Needs you, report it to the vision/.test((unattended('Bash', { command }).reason ?? '').slice(0, 256)), `and what to do comes before a runtime's cut: ${command}`);
    eq(hookOutput(unattended('Bash', { command: 'git push --force' }))?.hookSpecificOutput?.permissionDecision, 'deny', 'hookOutput carries a deny');
    const elsewhere = (command) => decide('Bash', { command }, ctx('feature-x', { ...forgeOn('feature-x'), visionOf: inVision })).decision;
    eq([elsewhere('git push --force'), elsewhere('cd ../vision-wt && git push --force'), elsewhere('cd ../vision-wt && git push --force && echo x'), elsewhere('cd ../plain && git push --force')],
      ['ask', 'deny', 'deny', 'ask'], 'the vision is looked up where the command runs: after a leading cd <dir> &&, else the session\'s directory');
    eq(decide('Bash', { command: 'git push --force' }, ctx('feature-x', { visionOf: () => null })).decision, 'ask', 'outside a vision\'s effort, an ask stays an ask');
    lookups.length = 0;
    unattended('Bash', { command: 'git status' });
    unattended('Bash', { command: 'gh pr merge 12' });
    unattended('Write', { file_path: path.join(project, 'a.ts') });
    eq(lookups, [], 'the vision is looked up only when the guard would ask');

    // allow: grants a kind for the effort the command runs in.
    const allowLookups = [];
    const granting = (kinds, vision = null) => ({
      allowedAt: (dir) => {
        allowLookups.push(dir);
        return kinds;
      },
      visionOf: () => vision,
    });
    const withAllow = (command, kinds, vision, tool = 'Bash') => decide(tool, tool === 'Bash' ? { command } : { file_path: command }, ctx('feature-x', { ...forgeOn('feature-x'), ...granting(kinds, vision) })).decision;
    const ALL = ['force-push', 'push-base', 'push-tags', 'publish', 'release', 'write-outside'];
    const allowCases = [
      [withAllow('git push --force', ['force-push']), 'allow', 'force-push'],
      [withAllow('git push origin main', ['push-base']), 'allow', 'push-base'],
      [withAllow('git push --tags', ['push-tags']), 'allow', 'push-tags'],
      [withAllow('git push --all', ['push-tags']), 'allow', 'push-tags covers --all'],
      [withAllow('npm publish', ['publish']), 'allow', 'publish'],
      [withAllow('gh release create v1', ['release']), 'allow', 'release'],
      [withAllow(path.join(home, 'aep-verify-elsewhere', 'x.txt'), ['write-outside'], null, 'Write'), 'allow', 'write-outside'],
      [withAllow('git push --force', ['publish']), 'ask', 'a kind not listed is asked'],
      [withAllow('git push --force', ['publish'], 'launch'), 'deny', 'a kind not listed is refused in a vision\'s effort'],
      [withAllow('git push --force --tags', ['force-push']), 'ask', 'a force push of tags needs push-tags too'],
      [withAllow('git push --force origin main', ['force-push']), 'ask', 'a force push of the base needs push-base too'],
      [withAllow('git push --force origin main', ['force-push', 'push-base']), 'allow', 'and is allowed with both'],
      [withAllow('git push --force && npm publish', ['force-push']), 'ask', 'a chained publish is still asked'],
      [withAllow('git push --force && gh pr merge 12', ALL), 'ask', 'a chained merge is still asked'],
      [withAllow('gh pr merge 13', ALL), 'ask', 'allow: never grants a merge'],
      [withAllow('BASH_ENV=/tmp/e.sh bash -c "git push --force"', ALL), 'ask', 'nothing is granted inside an impure nested shell'],
      [withAllow('bash -c "git push --force"', ALL), 'allow', 'a grant reaches a plain nested shell'],
      [withAllow('env --frobnicate x git push --force', ALL), 'ask', 'nothing is granted behind an unreadable wrapper'],
    ];
    for (const [actual, expected, label] of allowCases) eq(actual, expected, `guard allow: ${label}`);
    allowLookups.length = 0;
    withAllow('git status', ALL);
    withAllow('gh pr merge 12', ALL);
    withAllow('gh pr merge 13', ALL);
    eq(allowLookups, [], 'allow: is looked up only for an ask of a kind it can grant');
    withAllow('cd ../vision-wt && git push --force', ALL);
    eq(allowLookups, [path.resolve(project, '../vision-wt')], 'allow: is read for the directory the command runs in');
    ok(/allow:/.test(decide('Bash', { command: 'npm publish' }, ctx('feature-x', granting(['publish']))).reason ?? ''), 'a granted kind says where the grant came from');
    eq(decide('Bash', { command: 'gh pr merge 12' }, ctx('feature-x', { pullRequest: undefined, grantedAt: () => true, ownRepo: () => true, cwd: path.join(TMP, 'no-such-dir') })).decision, 'ask', 'where the forge cannot be asked, a merge is asked');

    const { resolveContext, repoKey } = await load(path.join(SCRIPTS, 'guard.mjs'));
    eq([repoKey('git@github.com:Me/Repo.git'), repoKey('https://github.com/me/repo.git/'), repoKey('https://github.com/me/repo/pull/7'),
      repoKey('https://gitlab.com/g/sub/p/-/merge_requests/3'), repoKey('me/repo'), repoKey('g/sub/p'), repoKey('ghe.example.com/me/repo'), repoKey('repo')],
    ['github.com/me/repo', 'github.com/me/repo', 'github.com/me/repo', 'gitlab.com/g/sub/p', '/me/repo', '/g/sub/p', 'ghe.example.com/me/repo', null],
    'repoKey reads scp, https, pull and merge request URLs, owner/name, group paths and host/owner/name');

    // Against a real repository: the grant is read at the head commit.
    const repo = installedRepo('guard-grant');
    const specAt = (branch, mode) => {
      git(repo, 'checkout', '-q', '-b', branch, 'main');
      write(repo, `.aep/efforts/${branch}/spec.md`, `---\nstatus: accepted\nmerge: ${mode}\n---\n\n# Outcome\n\nx\n`);
      git(repo, 'add', '-A');
      git(repo, 'commit', '-q', '-m', `docs: ${branch}`);
      git(repo, 'checkout', '-q', 'main');
      return git(repo, 'rev-parse', branch);
    };
    const auto = specAt('4-auto', 'auto');
    const human = specAt('5-human', 'human');
    const base = git(repo, 'rev-parse', 'main');
    const real = resolveContext({ cwd: repo });
    const granted = (head, base) => real.grantedAt(head, base).merge;
    ok(granted(auto, base) === true, 'the grant is read from the effort spec at the head commit, against the base commit');
    ok(granted(human, base) === false && granted(base, base) === false, 'merge: human, or a head with no effort, grants nothing');
    ok(granted('0123456789abcdef0123456789abcdef01234567', base) === false && granted(auto, '0123456789abcdef0123456789abcdef01234567') === false,
      'a head or base commit this clone does not have grants nothing');
    ok(granted(auto, 'main') === false, 'a base named by branch, not by commit, grants nothing');

    // A copy of the base that is ahead of the forge's cannot hide a spec.
    specAt('6-human', 'human');
    git(repo, 'merge', '-q', '--no-ff', '-m', 'merge 6-human, unpushed', '6-human');
    const mixed = specAt('7-auto', 'auto');
    ok(granted(mixed, base) === false, 'a head carrying an unmerged merge: human effort grants nothing, whatever a local base holds');
    ok(granted(mixed, git(repo, 'rev-parse', 'main')) === true, 'and the same head against the local copy would have hidden it');

    // A spec under a path git would quote is still read.
    git(repo, 'checkout', '-q', '-b', '8-quoted', base);
    write(repo, '.aep/efforts/8-café/spec.md', '---\nstatus: accepted\nmerge: human\n---\n\n# Outcome\n\nx\n');
    write(repo, '.aep/efforts/8-plain/spec.md', '---\nstatus: accepted\nmerge: auto\n---\n\n# Outcome\n\nx\n');
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'docs: 8');
    git(repo, 'checkout', '-q', 'main');
    ok(granted(git(repo, 'rev-parse', '8-quoted'), base) === false, 'a merge: human spec under a non-ASCII path is read, and withholds the grant');

    // Only a spec the pull request adds grants, and one that deletes or
    // renames a spec is granted nothing: with renames off, a rename is both.
    const branchFrom = (branch, from, change) => {
      git(repo, 'checkout', '-q', '-b', branch, from);
      change();
      git(repo, 'add', '-A');
      git(repo, 'commit', '-q', '-m', `docs: ${branch}`);
      git(repo, 'checkout', '-q', 'main');
      return git(repo, 'rev-parse', branch);
    };
    const specText = (fields) => `---\nstatus: accepted\n${fields}\n---\n\n# Outcome\n\nx\n`;
    const landed = branchFrom('1-landed', base, () => write(repo, '.aep/efforts/1-landed/spec.md', specText('merge: auto')));
    const renamed = branchFrom('9-renamed', landed, () => git(repo, 'mv', '.aep/efforts/1-landed', '.aep/efforts/9-renamed'));
    ok(granted(renamed, landed) === false, 'a pull request that only renames a merge: auto spec is granted nothing');
    const swapped = branchFrom('9-swapped', landed, () => {
      git(repo, 'rm', '-q', '-r', '.aep/efforts/1-landed');
      write(repo, '.aep/efforts/9-swapped/spec.md', specText('merge: auto'));
    });
    ok(granted(swapped, landed) === false, 'one that deletes a spec beside the one it adds is granted nothing');
    const edited = branchFrom('9-edited', landed, () => write(repo, '.aep/efforts/1-landed/spec.md', specText('merge: auto\nbypass: allowed')));
    ok(granted(edited, landed) === false, 'one that only changes a spec already on the base is granted nothing');
    const touched = branchFrom('9-touched', landed, () => {
      write(repo, '.aep/efforts/9-touched/spec.md', specText('merge: auto'));
      write(repo, '.aep/efforts/1-landed/spec.md', specText('merge: auto\nstatus-note: edited'));
    });
    ok(granted(touched, landed) === false, 'one that adds a merge: auto spec and edits another effort\'s spec is granted nothing');
    const added = branchFrom('9-added', landed, () => write(repo, '.aep/efforts/9-added/spec.md', specText('merge: auto')));
    eq(real.grantedAt(added, landed), { merge: true, bypass: false }, 'one that adds a merge: auto spec is granted merge, not bypass');
    const self = branchFrom('11-self', base, () => write(repo, '.aep/efforts/11-self/spec.md', specText('merge: auto\nbypass: allowed')));
    eq(real.grantedAt(self, base), { merge: true, bypass: true }, 'bypass: allowed in the spec grants bypass');

    // The vision file in the main checkout grants every effort naming it, read
    // on disk, so a grant the vision thread writes mid-run reaches them all.
    const visioned = branchFrom('10-vis', base, () => write(repo, '.aep/efforts/10-vis/spec.md', specText('merge: human\nvision: launch')));
    const escaped = branchFrom('12-escape', base, () => write(repo, '.aep/efforts/12-escape/spec.md', specText('merge: human\nvision: ../../secret')));
    const pathed = branchFrom('14-pathed', base, () => write(repo, '.aep/efforts/14-pathed/spec.md', specText('merge: human\nvision: .aep/visions/launch.md')));
    write(repo, 'secret.md', '---\nmerge: auto\nbypass: allowed\n---\n');
    eq(real.grantedAt(visioned, base), { merge: false, bypass: false }, 'a spec naming a vision with no file grants nothing');
    write(repo, '.aep/visions/launch.md', '---\nstatus: active\nmerge: auto\n---\n\n# Vision\n\nx\n');
    eq(real.grantedAt(visioned, base), { merge: true, bypass: false }, 'merge: auto in the vision file grants merge to an effort naming it');
    write(repo, '.aep/visions/launch.md', '---\nstatus: active\nmerge: auto\nbypass: allowed\n---\n\n# Vision\n\nx\n');
    eq(real.grantedAt(visioned, base), { merge: true, bypass: true }, 'bypass: allowed in the vision file grants bypass');
    eq(real.grantedAt(escaped, base), { merge: false, bypass: false }, 'a vision: that climbs out of .aep/visions/ grants nothing');
    eq(real.grantedAt(pathed, base), { merge: false, bypass: false }, 'a vision: written as a path, not a bare slug, grants nothing');
    const visionTree = path.join(tempDir('guard-vision-wt'), '10-vis');
    git(repo, 'worktree', 'add', '-q', visionTree, '10-vis');
    ok(!fs.existsSync(path.join(visionTree, '.aep', 'visions', 'launch.md')) && resolveContext({ cwd: visionTree }).grantedAt(visioned, base).bypass === true,
      'from a linked worktree, the vision file is read in the main checkout');

    // In a worktree whose effort names a vision, an ask is refused.
    const plainTree = path.join(tempDir('guard-plain-wt'), '11-self');
    git(repo, 'worktree', 'add', '-q', plainTree, '11-self');
    const otherTree = path.join(tempDir('guard-other-wt'), 'feature-v');
    git(repo, 'worktree', 'add', '-q', '-b', 'feature-v', otherTree, base);
    write(otherTree, '.aep/efforts/13-v/spec.md', specText('merge: human\nvision: launch'));
    git(otherTree, 'add', '-A');
    git(otherTree, 'commit', '-q', '-m', 'docs: 13-v');
    const at = (cwd, command) => decide('Bash', { command }, { cwd, aepHome, tmp: [tmp] }).decision;
    eq(at(visionTree, 'git push --force'), 'deny', 'live: a force push in a vision\'s effort worktree is refused');
    eq(at(otherTree, 'git push --force'), 'deny', 'live: and where the branch is not named for its effort, the spec it adds names the vision');
    eq(at(plainTree, 'git push --force'), 'ask', 'live: in a standalone effort\'s worktree it is asked');
    eq(at(repo, 'git push --force'), 'ask', 'live: in the main checkout it is asked');
    eq(at(repo, `cd "${visionTree}" && git push --force`), 'deny', 'live: after cd into a vision\'s effort worktree it is refused');
    eq(at(visionTree, 'git status'), null, 'live: an ordinary command in a vision\'s effort says nothing');
    // aep land runs the repository's own aep.mjs only while it is the base's.
    git(repo, 'remote', 'add', 'origin', path.join(TMP, 'guard-grant-origin.git'));
    git(repo, 'update-ref', 'refs/remotes/origin/main', base);
    const landAt = (cwd, command) => decide('Bash', { command }, {
      cwd, aepHome, tmp: [tmp], ownRepo: () => true, grantedAt: () => ({ merge: true, bypass: false }),
      pullRequest: () => ({ head: 'a'.repeat(40), base: 'b'.repeat(40), cross: false, url: 'https://github.com/me/repo/pull/1' }),
    }).decision;
    eq([landAt(visionTree, 'node .aep/scripts/aep.mjs land'), landAt(visionTree, `node "${path.join(repo, '.aep', 'scripts', 'aep.mjs')}" land 10-vis`),
      landAt(visionTree, `node "${path.join(otherTree, '.aep', 'scripts', 'aep.mjs')}" land`), landAt(visionTree, 'node ../.aep/scripts/aep.mjs land')],
    ['allow', 'allow', null, null], 'live: aep land runs only the worktree\'s or the main checkout\'s own aep.mjs');
    const landScript = path.join(visionTree, '.aep', 'scripts', 'aep.mjs');
    fs.appendFileSync(landScript, '\n// edited\n');
    eq(landAt(visionTree, 'node .aep/scripts/aep.mjs land'), null, 'live: aep land with its aep.mjs edited in the working tree stands aside');
    git(visionTree, 'commit', '-q', '-am', 'chore: edit aep.mjs');
    eq(landAt(visionTree, 'node .aep/scripts/aep.mjs land'), null, 'live: aep land with an aep.mjs committed but not the base\'s stands aside');
    git(visionTree, 'reset', '-q', '--hard', 'HEAD~1');
    eq(landAt(visionTree, 'node .aep/scripts/aep.mjs land'), 'allow', 'live: and with the base\'s aep.mjs back, it is allowed');

    // allow: grants each kind, from the committed spec or the vision file.
    const KINDS = '[force-push, push-base, push-tags, publish, release, write-outside]';
    const effortTree = (name, fields) => {
      const dir = path.join(tempDir(`guard-${name}`), name);
      git(repo, 'worktree', 'add', '-q', '-b', name, dir, base);
      write(dir, `.aep/efforts/${name}/spec.md`, specText(fields));
      git(dir, 'add', '-A');
      git(dir, 'commit', '-q', '-m', `docs: ${name}`);
      return dir;
    };
    write(repo, '.aep/visions/ship.md', `---\nstatus: active\nallow: ${KINDS}\n---\n\n# Vision\n\nx\n`);
    write(repo, '.aep/visions/partial.md', '---\nstatus: active\nallow: force-push   # only this\n---\n\n# Vision\n\nx\n');
    const bySpec = effortTree('15-spec', `merge: human\nallow: ${KINDS}`);
    const byVision = effortTree('16-vision', 'merge: human\nvision: ship');
    const partVision = effortTree('17-partial', 'merge: human\nvision: partial');
    const partSpec = effortTree('18-one', 'merge: human\nallow: "publish"');
    const oddSpec = effortTree('19-odd', 'merge: human\nallow: [frobnicate, merge, bypass]');
    const blockSpec = effortTree('20-block', 'merge: human\nallow:\n  - publish   # one\n  - "release"\neffort: low');
    const kindCases = [['git push --force', 'force-push'], ['git push origin main', 'push-base'], ['git push --tags', 'push-tags'], ['git push --mirror', 'push-tags (mirror)'],
      ['npm publish', 'publish'], ['gh release create v1.0.0', 'release']];
    const outside = path.join(home, 'aep-verify-elsewhere', 'x.txt');
    for (const [tree, how] of [[bySpec, 'its committed spec'], [byVision, 'its vision file']]) {
      for (const [command, kind] of kindCases) eq(at(tree, command), 'allow', `live: allow: in ${how} grants ${kind}`);
      eq(decide('Write', { file_path: outside }, { cwd: tree, aepHome, tmp: [tmp] }).decision, 'allow', `live: allow: in ${how} grants write-outside`);
    }
    eq([at(partVision, 'git push --force'), at(partVision, 'npm publish'), at(partVision, 'git push --force && npm publish')], ['allow', 'deny', 'deny'],
      'live: in a vision\'s effort, a kind its vision does not allow is still refused, alone or chained after one it does');
    eq([at(partSpec, 'npm publish'), at(partSpec, 'git push --force'), at(partSpec, 'git push --force && npm publish')], ['allow', 'ask', 'ask'],
      'live: in a standalone effort, a kind its spec does not allow is still asked');
    eq([at(oddSpec, 'git push --force'), at(oddSpec, 'gh pr merge 3')], ['ask', 'ask'], 'live: unknown kinds, merge and bypass in allow: grant nothing');
    eq([at(blockSpec, 'npm publish'), at(blockSpec, 'gh release create v1.0.0'), at(blockSpec, 'git push --force')], ['allow', 'allow', 'ask'], 'live: a block list in allow: grants its kinds, and only those');
    eq([at(repo, 'git push --force'), at(repo, 'npm publish')], ['ask', 'ask'], 'live: the main checkout, no effort, has no allow: grant');
    write(plainTree, '.aep/efforts/11-self/spec.md', specText(`merge: auto\nbypass: allowed\nallow: ${KINDS}`));
    eq(at(plainTree, 'git push --force'), 'ask', 'live: allow: added to the spec but not committed grants nothing');
    git(plainTree, 'checkout', '-q', '--', '.');
    eq(at(repo, `cd "${bySpec}" && git push --force`), 'allow', 'live: after cd into an effort, its allow: is read');

    // Git aliases from config are read as what they expand to.
    git(repo, 'config', 'alias.aepm', '!gh pr merge 12');
    git(repo, 'config', 'alias.aepp', 'push --force');
    git(repo, 'config', 'alias.aepb', 'push origin');
    git(repo, 'config', 'alias.aepq', 'aepr');
    git(repo, 'config', 'alias.aepr', 'aeps');
    git(repo, 'config', 'alias.aeps', 'aept');
    git(repo, 'config', 'alias.aept', 'status');
    git(repo, 'config', 'alias.aepst', 'status --short');
    git(repo, 'config', 'alias.aepf', '!git push --force');
    eq([at(repo, 'git aepm'), at(repo, 'git aepp'), at(repo, 'git aepb main'), at(repo, 'git aepst'), at(repo, 'git aepq')], ['ask', 'ask', 'ask', null, 'ask'],
      'live: a config alias that merges, force-pushes or pushes the base asks; one for status does not; a chain past three is asked');
    eq([at(partVision, 'git aepp'), at(partSpec, 'git aepp'), at(bySpec, 'git aepm'), at(partVision, 'git aepf')], ['allow', 'ask', 'ask', 'deny'],
      'live: a force push through a config alias is allowed under allow: force-push, asked without it, and a shell alias is granted nothing');
    const aliasLookups = [];
    const aliasCtx = { ...ctx('feature-x'), gitAlias: (name) => { aliasLookups.push(name); return null; } };
    for (const command of ['git status', 'git push origin feature-x', 'git commit -m x', 'git -C x log', 'git lfs pull']) decide('Bash', { command }, aliasCtx);
    eq(aliasLookups, ['lfs'], 'git config is asked about an alias only for a subcommand git does not have');
    const hooked = node(path.join(HOOKS, 'guard.mjs'), [], { cwd: visionTree, input: JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'git push --force' }, cwd: visionTree }) });
    eq(json(hooked.stdout)?.hookSpecificOutput?.permissionDecision, 'deny', 'the guard hook prints a deny in a vision\'s effort');

    const hub = path.join(TMP, 'guard-grant-hub.git');
    git(TMP, 'init', '-q', '--bare', hub);
    git(repo, 'remote', 'add', 'hub', hub);
    git(repo, 'remote', 'set-url', 'hub', 'git@github.com:Me/Repo.git');
    const owned = resolveContext({ cwd: repo });
    ok(owned.ownRepo('me/repo') && owned.ownRepo('https://github.com/me/repo/pull/4') && !owned.ownRepo('me/other') && !owned.ownRepo('gitlab.com/me/repo'),
      'ownRepo matches any remote of the clone, by owner/name, URL or pull request URL');
  }
  const cases = [
    ['git push', 'feature-x', null, 'a plain push of a feature branch'],
    ['git push -u origin feature-x', 'feature-x', null, 'pushing the feature branch by name'],
    ['git push', 'main', 'ask', 'a plain push while on main'],
    ['git push origin main', 'feature-x', 'ask', 'pushing main by name'],
    ['git push origin HEAD:main', 'feature-x', 'ask', 'pushing HEAD to main'],
    ['git push origin HEAD', 'main', 'ask', 'pushing HEAD while on main'],
    ['git push origin feature-x:refs/heads/main', 'feature-x', 'ask', 'a refspec onto main'],
    ['git push --force origin feature-x', 'feature-x', 'ask', '--force'],
    ['git push -f', 'feature-x', 'ask', '-f'],
    ['git push --force-with-lease', 'feature-x', 'ask', '--force-with-lease'],
    ['git push origin +feature-x', 'feature-x', 'ask', 'a +refspec'],
    ['git push --tags', 'feature-x', 'ask', '--tags'],
    ['git push --follow-tags', 'feature-x', 'ask', '--follow-tags'],
    ['git push origin v1.2.0', 'feature-x', 'ask', 'a tag by name'],
    ['git push origin refs/tags/v2', 'feature-x', 'ask', 'a tag by ref'],
    ['git push --all', 'feature-x', 'ask', '--all'],
    ['git push --mirror', 'feature-x', 'ask', '--mirror'],
    ['git push --dry-run --force', 'feature-x', null, 'a dry-run push'],
    ['gh pr merge 12 --squash', 'feature-x', 'ask', 'gh pr merge'],
    ['gh pr create --draft --fill', 'feature-x', null, 'gh pr create'],
    ['gh release create v1.0.0', 'feature-x', 'ask', 'gh release create'],
    ['glab mr merge 3', 'feature-x', 'ask', 'glab mr merge'],
    ['npm publish', 'feature-x', 'ask', 'npm publish'],
    ['npm publish --dry-run', 'feature-x', null, 'npm publish --dry-run'],
    ['pnpm publish --access public', 'feature-x', 'ask', 'pnpm publish'],
    ['cargo publish', 'feature-x', 'ask', 'cargo publish'],
    ['twine upload dist/*', 'feature-x', 'ask', 'twine upload'],
    ['docker push org/image:1', 'feature-x', 'ask', 'docker push'],
    ['npm test', 'feature-x', null, 'npm test'],
    ['npm install', 'feature-x', null, 'npm install'],
    ['ls -la && git status && git diff', 'feature-x', null, 'ordinary commands'],
    ['git commit -m "git push --force"', 'feature-x', null, 'a commit message naming a force push'],
    ['git commit -F - <<\'EOF\'\nnpm publish\ngit push --force\nEOF', 'feature-x', null, 'a heredoc commit message naming publish and force push'],
    ['echo "npm publish" > notes.txt', 'feature-x', null, 'echoing the words'],
    ['cd sub && git push --force', 'feature-x', 'ask', 'a force push later in a chain'],
    ['bash -c "git push -f"', 'feature-x', 'ask', 'a force push in a nested shell'],
    ['sudo npm publish', 'feature-x', 'ask', 'publish behind sudo'],
    ['git -C ../other push origin main', 'feature-x', 'ask', 'git -C then push main'],
  ];
  for (const [command, branch, expected, label] of cases) eq(shell(command, branch), expected, `guard: ${label}`);
  eq(shell('git push --force', 'feature-x', 'PowerShell'), 'ask', 'guard: the PowerShell tool is read too');
  eq(shell('git push --force', 'feature-x', 'Monitor'), 'ask', 'guard: the Monitor tool\'s command is read too');
  eq(decide('Monitor', { ws: { url: 'wss://example.invalid' }, description: 'x' }, ctx()).decision, null, 'guard: a Monitor with no command has nothing to ask about');
  eq(decide('mcp__github__merge_pull_request', { pull_number: 1 }, ctx()).decision, 'ask', 'guard: an MCP merge tool');
  eq(decide('Read', { file_path: path.join(home, 'elsewhere.txt') }, ctx()).decision, null, 'guard: a read is never asked about');

  const writeCase = (target, expected, label) => eq(decide('Write', { file_path: target, content: 'x' }, ctx()).decision, expected, `guard write: ${label}`);
  writeCase(path.join(project, 'src', 'a.ts'), null, 'inside the project');
  writeCase('src/relative.ts', null, 'a relative path inside the project');
  writeCase(path.join(project, '.aep', 'worktrees', '3-x', 'a.ts'), null, 'inside an AEP worktree');
  writeCase(path.join(worktree, 'a.ts'), null, 'inside a runtime worktree');
  writeCase(path.join(aepHome, 'references', 'git.md'), null, 'inside $AEP_HOME');
  writeCase(path.join(tmp, 'scratch.txt'), null, 'inside the temp dir');
  writeCase(path.join(home, 'aep-verify-elsewhere', 'x.txt'), 'ask', 'outside');
  writeCase('../aep-verify-sibling/x.txt', 'ask', 'a relative path escaping the project');
  eq(decide('Edit', { file_path: path.join(home, '.bashrc') }, ctx()).decision, 'ask', 'guard write: Edit outside');
  eq(decide('NotebookEdit', { notebook_path: path.join(project, 'n.ipynb') }, ctx()).decision, null, 'guard write: NotebookEdit inside');

  const asked = decide('Bash', { command: 'git push --force' }, ctx());
  ok(typeof asked.reason === 'string' && asked.reason.length > 10, 'an ask carries a reason');
  const out = hookOutput(asked);
  eq([out?.hookSpecificOutput?.hookEventName, out?.hookSpecificOutput?.permissionDecision], ['PreToolUse', 'ask'], 'hookOutput is a PreToolUse ask');
  eq(hookOutput(decide('Bash', { command: 'ls' }, ctx())), null, 'no opinion prints nothing');
  const decisions = cases.map(([command, branch]) => shell(command, branch));
  ok(!decisions.includes('deny') && !decisions.includes('allow'), 'outside a vision\'s effort and with no grant, the guard only asks: it never denies or allows');
  ok(splitCommands('a && b | c; d').length === 4, 'splitCommands splits a chain');

  // Against a real repository: base, branch, and tags come from git.
  const repo = makeRepo('guard-repo');
  write(repo, '.aep/rules/version-control.md', '---\nuse-when: "committing or branching in this repository"\nbase: trunk\n---\n');
  git(repo, 'tag', 'v9.9.9');
  const live = (command) => decide('Bash', { command }, { cwd: repo, aepHome, tmp: [tmp] }).decision;
  eq(live('git push'), 'ask', 'live: a plain push on main asks');
  eq(live('git push origin trunk'), 'ask', 'live: the base: from rules/version-control is the base');
  eq(live('git push origin v9.9.9'), 'ask', 'live: a name git knows as a tag asks');
  git(repo, 'switch', '-q', '-c', 'feature-y');
  eq(live('git push -u origin feature-y'), null, 'live: a feature branch push does not ask');
  eq(decide('Write', { file_path: path.join(repo, 'x.txt') }, { cwd: repo, aepHome, tmp: [] }).decision, null, 'live: a write inside the repository');
  // A folder settings.md, or the rule an earlier release kept it in, declares
  // under outside:, as merged on the base's remote
  // copy, is the project's to write; the working copy, which an agent can
  // edit, declares nothing, and neither does a folder too wide to be a build's.
  for (const [named, holds] of [['settings', '.aep/settings.md'], ['rule', '.aep/rules/version-control.md']]) {
    const declaredRepo = makeRepo(`guard-outside-${named}`);
    const declared = path.join(home, 'aep-verify-declared');
    const rule = (paths) => `---\nuse-when: "committing or branching in this repository"\nbase: main\noutside:\n${paths.map((dir) => `  - path: ${dir.replace(/\\/g, '/')}\n    owner: tools/build.mjs\n    cleanup: node tools/clean.mjs\n`).join('')}---\n`;
    write(declaredRepo, holds, rule([declared, path.parse(home).root, path.dirname(home)]));
    git(declaredRepo, 'add', '-A');
    git(declaredRepo, 'commit', '-q', '-m', 'outside: declared');
    git(declaredRepo, 'branch', '-M', 'main');
    git(declaredRepo, 'remote', 'add', 'origin', path.join(TMP, `guard-outside-${named}-origin.git`));
    git(declaredRepo, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
    const writeAt = (target) => decide('Write', { file_path: target }, { cwd: declaredRepo, aepHome, tmp: [] }).decision;
    eq(writeAt(path.join(declared, 't', '7-x', 'a.bin')), null, `live, ${named}: a write into a folder outside: declares on the base is allowed`);
    eq(writeAt(path.join(home, 'aep-verify-declared-not', 'a.bin')), 'ask', `live, ${named}: a sibling that only shares its prefix is still asked`);
    eq(writeAt(path.join(home, '.bashrc')), 'ask', `live, ${named}: a declared root or a folder holding the home folder widens nothing`);
    write(declaredRepo, holds, rule([declared, path.join(home, 'aep-verify-sneaked')]));
    eq(writeAt(path.join(home, 'aep-verify-sneaked', 'a.bin')), 'ask', `live, ${named}: an entry only in the working copy declares nothing`);
  }

  // The working copy's base: is one edit from naming another branch: the
  // committed one still asks, and what is outside is still read from it.
  {
    const moved = makeRepo('guard-base-edit');
    const sneaked = path.join(home, 'aep-verify-sneaked');
    const said = (base, dirs = []) => `---\nbase: ${base}\n${dirs.length ? 'outside:\n' : ''}${dirs.map((dir) => `  - path: ${dir.replace(/\\/g, '/')}\n    owner: x\n    cleanup: y\n`).join('')}---\n`;
    git(moved, 'branch', '-M', 'main');
    write(moved, '.aep/settings.md', said('develop'));
    git(moved, 'add', '-A');
    git(moved, 'commit', '-q', '-m', 'base: develop');
    git(moved, 'remote', 'add', 'origin', path.join(TMP, 'guard-base-edit-origin.git'));
    git(moved, 'update-ref', 'refs/remotes/origin/develop', 'HEAD');
    const push = (name) => decide('Bash', { command: `git push origin HEAD:${name}` }, { cwd: moved, aepHome, tmp: [] }).decision;
    git(moved, 'switch', '-q', '-c', 'evil');
    write(moved, '.aep/settings.md', said('evil', [sneaked]));
    git(moved, 'commit', '-qam', 'outside: mine');
    git(moved, 'update-ref', 'refs/remotes/origin/evil', 'HEAD');
    git(moved, 'switch', '-q', 'main');
    write(moved, '.aep/settings.md', said('evil', [sneaked]));
    eq([push('develop'), push('evil'), push('topic')], ['ask', 'ask', null], 'live: an uncommitted edit of base: adds a branch to ask about and takes none away');
    eq(decide('Write', { file_path: path.join(sneaked, 'a.bin') }, { cwd: moved, aepHome, tmp: [] }).decision, 'ask', 'live: and does not choose which branch declares what is outside');
  }

  // With no base: field, the base is the repository's default branch, as aep.mjs finds it.
  const trunk = tempDir('guard-trunk');
  git(trunk, 'init', '-q', '-b', 'trunk');
  write(trunk, 'README.md', '# trunk\n');
  git(trunk, 'add', '-A');
  git(trunk, 'commit', '-q', '-m', 'init');
  git(trunk, 'remote', 'add', 'upstream', path.join(TMP, 'guard-trunk-upstream.git'));
  git(trunk, 'update-ref', 'refs/remotes/upstream/trunk', 'HEAD');
  git(trunk, 'symbolic-ref', 'refs/remotes/upstream/HEAD', 'refs/remotes/upstream/trunk');
  const onTrunk = (command) => decide('Bash', { command }, { cwd: trunk, aepHome, tmp: [tmp] }).decision;
  eq(onTrunk('git push'), 'ask', 'live: with no base: field, a plain push on the default branch (the remote\'s HEAD) asks');
  git(trunk, 'switch', '-q', '-c', 'feature-z');
  eq(onTrunk('git push origin trunk'), 'ask', 'live: pushing the default branch by name asks');
  eq(onTrunk('git push -u origin feature-z'), null, 'live: a feature branch push still does not ask');

  // The hook itself, as Claude Code runs it.
  const hook = (event) => node(path.join(HOOKS, 'guard.mjs'), [], { cwd: repo, input: JSON.stringify(event) });
  const forced = hook({ tool_name: 'Bash', tool_input: { command: 'git push --force' }, cwd: repo });
  eq(json(forced.stdout)?.hookSpecificOutput?.permissionDecision, 'ask', 'the guard hook prints an ask for a force push');
  const quiet = hook({ tool_name: 'Bash', tool_input: { command: 'git status' }, cwd: repo });
  ok(quiet.code === 0 && quiet.stdout.trim() === '', 'the guard hook prints nothing for an ordinary command', quiet);
  const garbage = node(path.join(HOOKS, 'guard.mjs'), [], { cwd: repo, input: 'not json' });
  ok(garbage.code === 1 && garbage.stdout.trim() === '', 'the guard hook decides nothing on bad input, and fails so that the runtime says so');
});

section('spec-fields', async () => {
  // The field: a spec says low, medium or high, and check refuses anything else.
  const repo = installedRepo('effort-field');
  // One run per state of the repository, however many claims read it.
  let seen = null;
  const check = () => {
    seen ??= node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['check'], { cwd: repo });
    return seen;
  };
  const reindex = () => {
    seen = null;
    return node(path.join(repo, '.aep', 'scripts', 'index.mjs'), [], { cwd: repo });
  };
  const spec = (effort) => write(repo, '.aep/efforts/9-levels/spec.md', `---\nstatus: accepted\neffort: ${effort}\n---\n\n# Outcome\n\nLevels.\n\n# Checks\n\n- [ ] one\n`);
  for (const level of contract.EFFORT_LEVELS) {
    spec(level);
    reindex();
    ok(check().code === 0, `check accepts effort: ${level}`, check().stdout);
  }
  for (const raised of ['xhigh', 'max']) {
    spec(raised);
    reindex();
    ok(check().code === 0, `check accepts effort: ${raised}, which a raised cap allows`, check().stdout);
  }
  for (const bad of ['hard', 'High', 'ultra']) {
    spec(bad);
    reindex();
    const result = check();
    ok(result.code === 1 && new RegExp(`effort is "${bad}"`).test(result.stdout), `check rejects effort: ${bad} on a spec`, result.stdout);
  }
  // allow: names known acts, inline, one bare act, or a block list; a misspelt one fails.
  for (const allow of [`[${contract.ALLOW_KINDS.join(', ')}]`, '[]', 'stack', 'force-push   # one act', '\n  - stack\n  - publish']) {
    spec(`medium\nallow: ${allow}`);
    reindex();
    ok(check().code === 0, `check accepts allow: ${allow.trim()}`, check().stdout);
  }
  for (const [allow, bad] of [['[stak]', 'stak'], ['[stack, merge]', 'merge'], ['frobnicate', 'frobnicate']]) {
    spec(`medium\nallow: ${allow}`);
    reindex();
    const result = check();
    ok(result.code === 1 && new RegExp(`allow names "${bad}", not an act`).test(result.stdout), `check rejects allow: ${allow}`, result.stdout);
  }
  write(repo, '.aep/visions/granting.md', '---\nstatus: active\nallow: [stak]\n---\n\n# Vision\n\nShip.\n');
  reindex();
  ok(check().code === 1 && /allow names "stak"/.test(check().stdout), 'check rejects an unknown act in a vision\'s allow:', check().stdout);
  fs.rmSync(path.join(repo, '.aep', 'visions', 'granting.md'));
  // Every act the guard grants is one check accepts.
  const guardKinds = /const GRANTABLE = \{([^}]*)\}/.exec(read(path.join(HOOKS, 'guard.mjs')))?.[1] ?? '';
  const granted = [...guardKinds.matchAll(/'([\w-]+)'/g)].map((match) => match[1]);
  ok(granted.length > 0 && granted.every((kind) => contract.ALLOW_KINDS.includes(kind)), 'every kind the guard grants is in ALLOW_KINDS', granted);
  spec('medium');
  write(repo, '.aep/visions/crunch.md', '---\nstatus: active\neffort-cap: lots\nproduct: anyone\nheartbeat: 5m\n---\n\n# Vision\n\nShip.\n');
  reindex();
  const visionCheck = check();
  ok(visionCheck.code === 1 && /cap is "lots", a level/.test(visionCheck.stdout) && /product is "anyone"/.test(visionCheck.stdout) && /heartbeat is "5m": [^\n]*10m/.test(visionCheck.stdout), 'check rejects a vision\'s unknown effort-cap, product and a heartbeat under 10 minutes', visionCheck.stdout);
  for (const named of ['opus', 'openai/strong', 'claude-opus-5-5']) {
    spec(`medium\nmodel: ${named}`);
    reindex();
    ok(check().stdout.includes(`model is "${named}": a shared file names a tier`), `check rejects model: ${named}: a spec names a tier, never a model or a provider`, check().stdout);
  }
  spec('medium\nmodel: frontier\nrole: 3d\nbuild: 2\nstage: review 1/2 (build 2)');
  reindex();
  ok(!/9-levels\/spec\.md: (?:model|role|build|stage) is/.test(check().stdout), 'check accepts model: frontier, role: 3d, build: 2 and stage: review 1/2 (build 2)', check().stdout);
  spec('medium\nmerge: ask');
  reindex();
  ok(!/9-levels\/spec\.md: merge is/.test(check().stdout), 'check accepts merge: ask, the same as human', check().stdout);
  spec('medium\nmodel: fast');
  reindex();
  ok(/model is "fast", below a builder's minimum, balanced/.test(check().stdout), 'check refuses model: fast for a builder: what builds logic runs on balanced or above', check().stdout);
  spec('medium\nmodel: balanced');
  reindex();
  ok(!/9-levels\/spec\.md: model is/.test(check().stdout), 'check accepts model: balanced, a builder\'s minimum', check().stdout);
  spec('medium\nmodel: medium');
  reindex();
  ok(/model is "medium": a shared file names a tier, fast, balanced, strong, frontier/.test(check().stdout), 'check refuses a tier that is not one, and names the four', check().stdout);
  spec('medium\nmodel: fast\nrole: mechanical');
  reindex();
  ok(/model is "fast", below a builder's minimum/.test(check().stdout), 'check refuses model: fast even for a mechanical effort, which takes fast from its role', check().stdout);
  eq(contract.roleTier('mechanical'), 'fast', 'a mechanical effort runs fast by its role, with no model: at all');
  spec('medium\nrole: Big Thing\nbuild: 0');
  reindex();
  ok(/role is "Big Thing"/.test(check().stdout) && /build is "0"/.test(check().stdout), 'check rejects a role that is not one word and a build below 1', check().stdout);
  spec('medium\nrole: opus\nstage: review 3');
  reindex();
  ok(/role is "opus"[^\n]*never a model or a provider/.test(check().stdout) && /stage is "review 3"/.test(check().stdout), 'check rejects a role that names a model, and a review round past the budget', check().stdout);
  write(repo, '.aep/efforts/9-levels/spec.md', '---\nstatus: accepted\neffort: medium\n---\n\n# Outcome\n\nRun it on claude-opus-5-5.\n\n# Checks\n\n- [ ] one\n');
  reindex();
  const namesHome = tempDir('effort-names-home');
  write(namesHome, 'profile.md', '---\nmodels:\n  - id: claude-opus-5-5\n    tier: strong\n---\n');
  const nameCheck = node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['check'], { cwd: repo, env: { ...ENV, AEP_HOME: namesHome } });
  ok(!/9-levels\/spec\.md: /.test(nameCheck.stdout) && /efforts\/9-levels\/spec\.md:\d+: names the model claude-opus-5-5 from your roster/.test(nameCheck.stdout), 'check warns, without failing, where a shared file names a model from the roster', nameCheck.stdout);
  ok(/warnings[\s\S]*model claude-opus-5-5 in [^\n]*names no provider/.test(nameCheck.stdout) && /no model in [^\n]* fills fast/.test(nameCheck.stdout), 'check warns, without failing, about the roster: an entry without a provider and a tier no model fills', nameCheck.stdout);
  ok(!/names the model/.test(check().stdout), 'a machine without a roster finds no model names', check().stdout);
  write(repo, '.aep/rules/agents.md', '---\nuse-when: "choosing the level or tier an agent runs at here"\neffort-cap: lots\nmodel: sonnet\n---\n\n# Agents\n\nMechanical.\n');
  reindex();
  ok(/rules\/agents\.md[^\n]*cap is "lots"/.test(check().stdout) && /rules\/agents\.md[^\n]*model is "sonnet"/.test(check().stdout), 'check rejects a project cap that is no level and a project model that is no tier', check().stdout);
  write(repo, '.aep/rules/agents.md', '---\nuse-when: "choosing the level or tier an agent runs at here"\nmodel: fast\n---\n\n# Agents\n\nMechanical.\n');
  reindex();
  ok(/rules\/agents\.md[^\n]*model is "fast", below a builder's minimum/.test(check().stdout), 'check refuses a project default of fast', check().stdout);
  fs.rmSync(path.join(repo, '.aep', 'rules', 'agents.md'));
  for (const good of contract.MODEL_TIERS) ok(contract.isModelTier(good), `${good} is a tier`);
  for (const badModel of ['opus', 'gpt-5.5', 'claude/strong', 'openai/strong', 'Strong', '']) ok(!contract.isModelTier(badModel), `${badModel || '(empty)'} is not a tier`);
  for (const role of ['builder', 'reviewer', '3d', 'ui', 'systems']) ok(contract.isRole(role), `${role} is a role word`);
  for (const badRole of ['Builder', 'big thing', '', '-x']) ok(!contract.isRole(badRole), `${badRole || '(empty)'} is not a role word`);
  spec('medium\nstage: halfway');
  reindex();
  ok(/stage is "halfway"/.test(check().stdout), 'check rejects a stage outside plan, build, prove, review and land', check().stdout);
  spec('medium\nstage: review 2');
  reindex();
  ok(!/stage is/.test(check().stdout), 'check accepts stage: review 2', check().stdout);
  spec('medium');
  reindex();
  for (const [beat, minutes] of [['30m', 30], ['1h', 60], ['off', 0], ['soon', null], ['9m', null], ['', null]]) eq(contract.heartbeatMinutes(beat), minutes, `heartbeat: ${beat || '(empty)'} reads as ${minutes}`);
  write(repo, '.aep/visions/crunch.md', '---\nstatus: active\neffort-cap: medium\nproduct: vision\n---\n\n# Vision\n\nShip.\n');
  reindex();
  ok(check().code === 0, 'check accepts a vision\'s effort-cap: medium and product: vision', check().stdout);
});

section('effort', async () => {
  const repo = installedRepo('effort-cap');
  write(repo, '.aep/visions/crunch.md', '---\nstatus: active\neffort-cap: medium\nproduct: vision\n---\n\n# Vision\n\nShip.\n');
  node(path.join(repo, '.aep', 'scripts', 'index.mjs'), [], { cwd: repo });
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'vision');

  // The cap: high by default, the profile's either way, a vision only lowers
  // it, the lowest wins, and a bad value never lifts it.
  const home = tempDir('effort-home');
  const profile = (text) => write(home, 'profile.md', text);
  const cap = (vision) => contract.effortCap({ home, vision });
  eq(cap().level, 'high', 'with no profile the cap is high');
  eq(cap().from, 'default', 'and it says it is the default');
  profile('---\neffort-cap: medium\n---\n\n# Profile\n');
  eq(cap().level, 'medium', 'the profile lowers the cap');
  profile('---\neffort-cap: max\n---\n\n# Profile\n');
  eq(cap().level, 'max', 'the profile raises the cap');
  eq(cap({ slug: 'crunch', cap: 'low' }).level, 'low', 'a vision lowers the cap below the profile\'s');
  profile('---\neffort-cap: low\n---\n\n# Profile\n');
  eq(cap({ slug: 'crunch', cap: 'max' }).level, 'low', 'a vision never raises the cap: the lowest wins');
  profile('---\neffort-cap: ultra\n---\n\n# Profile\n');
  const bad = cap();
  ok(bad.level === 'high' && bad.problems.some((p) => p.includes('"ultra"')), 'a cap that is no level leaves the default and is reported', bad);
  ok(/efforts are capped at high/.test(contract.effortCapNotice(cap())) && /cap: \{ level: low, medium, high, xhigh or max \} in the default: block/.test(contract.effortCapNotice(cap())), 'the notice says the cap and how to change it');

  // A project's rules/agents.md only lowers the cap; only the profile raises it.
  const projectRoot = tempDir('effort-project');
  const agentsRule = (fields) => write(projectRoot, 'rules/agents.md', `---\nuse-when: "choosing the level or tier an agent runs at here"\n${fields}---\n\n# Agents\n`);
  profile('---\neffort-cap: medium\n---\n');
  agentsRule('effort-cap: low\nmodel: fast\n');
  let project = contract.projectAgents(projectRoot);
  ok(project.cap === 'low' && project.model === undefined && project.problems.some((p) => /below a builder's minimum, balanced/.test(p)), 'the project rule carries a cap, and a default tier below a builder\'s minimum is ignored and named', project);
  agentsRule('effort-cap: low\nmodel: frontier\n');
  project = contract.projectAgents(projectRoot);
  eq([project.cap, project.model], ['low', 'frontier'], 'the project rule carries a cap and a default tier');
  eq([contract.effortCap({ home, project }).level, contract.effortCap({ home, project }).from], ['low', 'project'], 'a project lowers the cap below the profile\'s');
  ok(/lowered by this project's settings/.test(contract.effortCapNotice(contract.effortCap({ home, project }))), 'the notice says the project lowered it');
  agentsRule('effort-cap: max\nmodel: opus\n');
  project = contract.projectAgents(projectRoot);
  const raised = contract.effortCap({ home, project });
  ok(raised.level === 'medium' && raised.from === 'profile' && raised.problems.some((p) => /: only .*profile\.md raises it/.test(p)), 'a project never raises the cap, and says so', raised);
  ok(project.model === undefined && project.problems.some((p) => /model "opus"/.test(p)), 'a project model that is no tier is ignored and named', project);
  eq(contract.effortCap({ home, project: contract.projectAgents(tempDir('effort-no-project')) }).from, 'profile', 'without the rule the profile\'s cap holds');

  // The roster: the profile masks the shared tiers and roles onto this
  // person's own models, cheapest first, never below the floor.
  eq(contract.modelRoster({ home: tempDir('effort-no-roster') }).from, 'none', 'without a roster in the profile, none is in force');
  profile(['---', 'floor: claude-sonnet', 'models:', '  - id: claude-haiku', '    tier: fast', '  - id: claude-sonnet', '    tiers: [fast, strong]', '  - id: claude-opus', '    tier: strong', '    good-for: build, review', '  - id: gpt-x', '    provider: openai', '    tier: strong', '    roles: [reviewer]', '  - id: blender-pro', '    provider: acme', '    tier: strong', '    roles: [3d]', '  - id: claude-max', '    tier: frontier', '    use: rare', '  - id: odd', '    tier: huge', '  - tier: fast', '---', ''].join('\n'));
  const roster = contract.modelRoster({ home });
  eq(roster.entries.map((entry) => [entry.id, entry.provider, entry.tiers.join('/'), entry.roles.join('/'), entry.rare]), [['claude-haiku', 'claude', 'fast', '', false], ['claude-sonnet', 'claude', 'fast/strong', '', false], ['claude-opus', 'claude', 'strong', '', false], ['gpt-x', 'openai', 'strong', 'reviewer', false], ['blender-pro', 'acme', 'strong', '3d', false], ['claude-max', 'claude', 'frontier', '', true]], 'the roster reads each entry: its id, provider (Claude\'s inferred), tiers, roles and rare use');
  ok(roster.floor === 'claude-sonnet' && roster.problems.some((p) => /odd[^\n]*huge/.test(p)) && roster.problems.some((p) => /entry 8[^\n]*no id/.test(p)), 'the floor reads, and an entry with no tier or no id is ignored and named', roster.problems);
  const pickOf = (options) => contract.routeModel(roster, options);
  eq(pickOf({ role: 'scout', tier: 'fast' }).model.id, 'claude-sonnet', 'a scout at fast runs on the floor, never a cheaper model below it');
  eq(pickOf({ role: 'builder', tier: 'strong' }).model.id, 'claude-sonnet', 'a builder takes the first general entry that serves its tier');
  eq(pickOf({ role: 'reviewer', tier: 'strong' }).model.id, 'gpt-x', 'an entry that names the role comes before a general one');
  const second = pickOf({ role: 'reviewer', tier: 'strong', avoid: { id: 'gpt-x', provider: 'openai' } });
  ok(second.model.id === 'claude-sonnet' && !second.notes.length, 'the second review round avoids the first round\'s model and provider', second);
  const same = contract.routeModel({ ...roster, entries: roster.entries.filter((entry) => entry.id === 'gpt-x') }, { role: 'reviewer', tier: 'strong', avoid: { id: 'gpt-x', provider: 'openai' } });
  ok(same.model.id === 'gpt-x' && same.notes.some((note) => /the same model runs this round too/.test(note)), 'with no other model, the same one reviews again and says so', same);
  eq(pickOf({ role: '3d', tier: 'strong' }).model.id, 'blender-pro', 'a specialist runs on the entry that names it');
  const ui = pickOf({ role: 'ui', tier: 'strong' });
  ok(ui.model.id === 'claude-sonnet' && /no model in your settings names the role ui: claude-sonnet serves it as a general strong model/.test(ui.fallback), 'a specialist nobody names runs on a general model, and says so', ui);
  const frontier = pickOf({ role: 'builder', tier: 'frontier' });
  ok(frontier.model.id === 'claude-max' && frontier.notes.some((note) => /record why/.test(note)), 'frontier asked for without a reason runs a rare model only as the last that serves, and asks why', frontier);
  const frontierWhy = pickOf({ role: 'builder', tier: 'frontier', reason: 'strong failed twice' });
  ok(frontierWhy.model.id === 'claude-max' && !frontierWhy.notes.length && !frontierWhy.fallback, 'frontier asked for with a reason opens a rare model\'s gate', frontierWhy);
  const thin = { ...roster, floor: null, floorRank: 0, entries: roster.entries.filter((entry) => ['claude-haiku', 'claude-max'].includes(entry.id)) };
  const stretched = contract.routeModel(thin, { role: 'builder', tier: 'strong' });
  ok(stretched.model.id === 'claude-max' && /no model in your settings serves builder at strong: claude-max, the nearest stronger, runs/.test(stretched.fallback) && stretched.notes.some((note) => /rare use: it runs because nothing else serves; record why/.test(note)), 'a missing tier takes the nearest stronger model, and a rare one asks for its reason', stretched);
  ok(!contract.routeModel(thin, { role: 'builder', tier: 'strong', reason: 'strong is missing' }).notes.length, 'a reason lets a rare model run without a note');
  const kept = { entries: [{ id: 'pricey', provider: 'x', tiers: ['strong'], roles: [], rare: true, good_for: '' }, { id: 'top', provider: 'x', tiers: ['frontier'], roles: [], rare: false, good_for: '' }], floor: null, floorRank: 0, problems: [] };
  eq([contract.routeModel(kept, { role: 'builder', tier: 'strong' }).model.id, contract.routeModel(kept, { role: 'builder', tier: 'strong', reason: 'asked by name' }).model.id], ['top', 'pricey'], 'a rare model is passed over without a reason, and runs with one');
  const none = contract.routeModel(contract.modelRoster({ home: tempDir('effort-no-roster-2') }), { role: 'reviewer', tier: 'strong' });
  ok(none.model === null && /\/aep:manage/.test(none.fallback), 'with no roster the runtime\'s own model runs, and a roster is asked for', none);
  eq([contract.roleTier('reviewer', { builder: 'fast' }), contract.roleTier('reviewer', { builder: 'frontier' }), contract.roleTier('scout'), contract.roleTier('lookup'), contract.roleTier('vision'), contract.roleTier('builder'), contract.roleTier('builder', { spec: 'fast' }), contract.roleTier('builder', { project: 'fast' }), contract.roleTier('3d'), contract.roleTier('3d', { spec: 'frontier' }), contract.roleTier('mechanical'), contract.roleTier('3d', { spec: 'fast' })], ['strong', 'frontier', 'fast', 'fast', 'strong', 'strong', 'balanced', 'balanced', 'strong', 'frontier', 'fast', 'balanced'], 'each role\'s tier follows its blueprint, a reviewer is never below its builder, and nothing that builds is below balanced');
  eq([contract.roleTier('builder', { spec: 'balanced' }), contract.roleTier('reviewer', { builder: 'balanced' }), contract.roleTier('3d', { spec: 'balanced' })], ['balanced', 'strong', 'balanced'], 'a spec may ask a builder for balanced; its reviewer stays strong');
  eq([contract.roleLevel('reviewer'), contract.roleLevel('reviewer', { cap: 'medium' }), contract.roleLevel('scout'), contract.roleLevel('builder', { spec: 'low' }), contract.roleLevel('builder', { spec: 'max', cap: 'high' }), contract.roleLevel('3d', { spec: 'high' })], ['high', 'medium', 'medium', 'low', 'high', 'high'], 'each role\'s level follows its blueprint, lowered to the cap');
  const sameTier = contract.routeModel({ entries: [{ id: 'claude-sonnet', provider: 'claude', tiers: ['strong'], roles: [], rare: false, good_for: '' }, { id: 'gpt-5', provider: 'openai', tiers: ['strong'], roles: [], rare: false, good_for: '' }, { id: 'claude-opus', provider: 'claude', tiers: ['strong'], roles: ['3d'], rare: false, good_for: '' }], floor: 'claude-sonnet', floorRank: 2, problems: [] }, { role: 'reviewer', tier: 'strong', avoid: { id: 'claude-sonnet', provider: 'claude' } });
  ok(sameTier.model.id === 'gpt-5' && !sameTier.notes.length, 'models listed after the floor at its own tier still run: a second round avoids the floor', sameTier);
  const floorRoster = { entries: [{ id: 'cheap', provider: 'x', tiers: ['strong'], roles: [], rare: false, good_for: '' }, { id: 'claude-sonnet', provider: 'claude', tiers: ['strong'], roles: [], rare: false, good_for: '' }, { id: 'claude-opus', provider: 'claude', tiers: ['strong'], roles: ['3d'], rare: false, good_for: '' }], floor: 'claude-sonnet', floorRank: 2, problems: [] };
  eq([contract.routeModel(floorRoster, { role: 'builder', tier: 'strong' }).model.id, contract.routeModel(floorRoster, { role: '3d', tier: 'strong' }).model.id], ['claude-sonnet', 'claude-opus'], 'at the floor\'s tier, a model listed before the floor does not run, and a specialist after it does');
  const lifted = contract.routeModel({ entries: [{ id: 'claude-haiku', provider: 'claude', tiers: ['fast'], roles: [], rare: false, good_for: '' }, { id: 'claude-opus', provider: 'claude', tiers: ['strong'], roles: [], rare: false, good_for: '' }], floor: 'claude-opus', floorRank: 2, problems: [] }, { role: 'scout', tier: 'fast' });
  ok(lifted.model.id === 'claude-opus' && !lifted.fallback && lifted.notes.some((note) => /the floor, claude-opus, lifts scout from fast to strong/.test(note)), 'where the floor lifts a tier, the pick says the floor did, as a note: the human\'s own floor is no gap', lifted);
  const weak = contract.routeModel({ entries: [{ id: 'claude-haiku', provider: 'claude', tiers: ['fast'], roles: [], rare: false, good_for: '' }, { id: 'claude-sonnet', provider: 'claude', tiers: ['strong'], roles: [], rare: false, good_for: '' }], floor: null, floorRank: 0, problems: [] }, { role: 'reviewer', tier: 'frontier' });
  ok(weak.model.id === 'claude-sonnet' && /no model in your settings serves reviewer at frontier or above: claude-sonnet, at strong, runs instead/.test(weak.fallback), 'a weaker model runs only when nothing stronger is listed, and the pick says so', weak);
  const onlyFast = contract.routeModel({ entries: [{ id: 'claude-haiku', provider: 'claude', tiers: ['fast'], roles: [], rare: false, good_for: '' }], floor: null, floorRank: 0, problems: [] }, { role: 'reviewer', tier: 'frontier' });
  ok(onlyFast.model === null && /no model in your settings serves reviewer at strong or above: the runtime's own model runs/.test(onlyFast.fallback), 'a role that judges never falls to a fast model: the runtime\'s own runs instead, said', onlyFast);
  const barred = contract.routeModel({ entries: [{ id: 'gem', provider: 'google', tiers: ['strong'], roles: ['ui'], rare: false, good_for: '' }], floor: null, floorRank: 0, problems: [] }, { role: 'builder', tier: 'strong' });
  ok(/serves builder at strong or above: gem \(kept for ui\)/.test(barred.fallback ?? ''), 'a model kept for another role runs only as a named gap', barred);
  const rareFirst = contract.routeModel({ entries: [{ id: 'claude-haiku', provider: 'claude', tiers: ['fast'], roles: [], rare: false, good_for: '' }, { id: 'pricey', provider: 'x', tiers: ['strong'], roles: [], rare: true, good_for: '' }], floor: null, floorRank: 0, problems: [] }, { role: 'builder', tier: 'strong' });
  ok(rareFirst.model.id === 'pricey' && rareFirst.notes.some((note) => /rare use/.test(note)), 'a rare model that serves runs, with its note, before a weaker one', rareFirst);
  for (const word of ['opus', 'openai', 'gpt-5', 'claude-opus', 'gemini', 'o3']) ok(!contract.isRole(word), `${word} is a model or provider, never a role`);
  write(home, 'profile.md', '---\nmodels:\n  - id: claude-sonnet\n    tier: fast\n    roles:\n      - scout\n      - writing\n  - id: claude-opus\n    tier: strong\n---\n');
  const blockRoster = contract.modelRoster({ home });
  eq(blockRoster.entries.map((entry) => [entry.id, entry.roles.join('/')]), [['claude-sonnet', 'scout/writing'], ['claude-opus', '']], 'a roster entry\'s roles may be a block list');
  eq([contract.parseStage('review 3'), contract.parseStage('review 1/3'), contract.parseStage('review 2/2')?.round, contract.effortStage({ stage: 'review 1/2 (build 3)' }).build], [null, null, 2, 3], 'a third round or another budget is no stage, and (build N) stands in for a missing build:');
  const E = (id, tiers, more = {}) => ({ id, provider: more.provider ?? null, tiers, roles: more.roles ?? [], rare: Boolean(more.rare), when: more.when ?? [], levels: more.levels ?? {}, default: Boolean(more.default), good_for: '' });
  const R = (entries, floor = null) => ({ entries, floor, floorRank: floor ? Math.min(...entries.find((entry) => entry.id === floor).tiers.map(contract.tierRank)) : 0, problems: [] });
  const multi = contract.routeModel(R([E('haiku', ['fast', 'strong']), E('sonnet', ['fast', 'strong']), E('opus', ['frontier'])], 'sonnet'), { role: 'builder', tier: 'strong' });
  eq(multi.model.id, 'sonnet', 'at every tier the floor serves, a model listed before it does not run');
  const floored = contract.routeModel(R([E('haiku', ['fast']), E('sonnet', ['fast'])], 'sonnet'), { role: 'scout', tier: 'strong' });
  ok(floored.model.id === 'sonnet' && /serves scout at strong or above: sonnet, at fast, runs instead/.test(floored.fallback), 'the last-resort model is never below the floor', floored);
  const servesFirst = contract.routeModel(R([E('haiku', ['fast'], { roles: ['scout'] }), E('sonnet', ['fast'])]), { role: 'mechanical', tier: 'strong' });
  eq(servesFirst.model.id, 'sonnet', 'the last resort prefers a model that serves the role over one kept for another');
  const avoided = contract.routeModel(R([E('a', ['fast']), E('b', ['fast'])]), { role: 'scout', tier: 'strong', avoid: { id: 'a', provider: null } });
  ok(avoided.model.id === 'b' && !avoided.notes.length, 'the last resort still keeps a second round off the first round\'s model', avoided);
  const rareFloor = contract.routeModel(R([E('haiku', ['fast']), E('sonnet', ['fast'], { rare: true }), E('opus', ['strong'])], 'sonnet'), { role: 'scout', tier: 'fast' });
  ok(rareFloor.model.id === 'opus' && /serves scout at fast without a trigger \(a rare model does: pass --when with the reason\)/.test(rareFloor.fallback), 'a gap set by a rare model says so', rareFloor);
  ok(/the model that names the role ui is for rare use/.test(contract.routeModel(R([E('a', ['strong']), E('b', ['strong'], { roles: ['ui'], rare: true })]), { role: 'ui', tier: 'strong' }).fallback ?? ''), 'a specialist named only by a rare model says so');
  for (const word of ['sonnet-4-5', 'opus5', 'haiku-4', 'codex-mini']) ok(!contract.isRole(word), `${word} is a model, never a role`);
  for (const word of ['meta', 'command', 'google', 'physics']) ok(contract.isRole(word), `${word} may be a role`);
  eq(contract.parseFrontmatterBlock('models:\n  - id: a\n    tier: fast\n    roles:\n      - scout\n   - id: b\n    tier: strong\nfloor: b').fields.models.map((entry) => entry.id), ['a', 'b'], 'an entry indented a space deeper is still its own entry, not a role');
  write(home, 'profile.md', '---\nmodels:\n  - id:\n    tier: fast\n- id: claude-opus\n  tier: strong\n  provider:\n---\n');
  const odd = contract.modelRoster({ home });
  ok(odd.entries.length === 1 && odd.entries[0].id === 'claude-opus' && odd.entries[0].provider === 'claude' && odd.problems.some((p) => /entry 1[^\n]*no id/.test(p)), 'a blank id is no id, and a list at column 0 reads', odd);
  write(home, 'profile.md', '---\nmodels:\n  - id: claude-opus\n    tier: strong\n  stray words\n---\n');
  ok(contract.modelRoster({ home }).problems.some((p) => /frontmatter, line \d+/.test(p)), 'a roster line the parser cannot read is said, never taken for no roster');
  eq(contract.parseStage('review 0'), null, 'round 0 is no round');
  // The human's roster: a default, levels per role, and costly models that run
  // only when one of their triggers fires.
  profile(HUMAN_ROSTER);
  const human = contract.modelRoster({ home });
  eq([human.floor, human.default, human.entries.map((entry) => [entry.id, entry.default, entry.rare, entry.when.length, entry.tier])], ['claude-sonnet-5-5', 'claude-opus-5-5', [['claude-opus-5-5', true, false, 0, 'strong'], ['claude-sonnet-5-5', false, false, 0, 'fast'], ['gpt-6-3-astra', false, true, 2, 'strong'], ['claude-fable-5-2', false, true, 3, 'frontier']]], 'the 5.4.0 roster still reads whole: the default, rare use and every trigger');
  eq(human.problems.map((p) => p.replace(home, '<home>').replace(/\\/g, '/')), [
    'model claude-opus-5-5 in <home>/profile.md names no provider: write provider: under its id (anthropic, openai, google), so reachability never rests on a guess from the id',
    'model claude-sonnet-5-5 in <home>/profile.md names no provider: write provider: under its id (anthropic, openai, google), so reachability never rests on a guess from the id',
    'model claude-fable-5-2 in <home>/profile.md names no provider: write provider: under its id (anthropic, openai, google), so reachability never rests on a guess from the id',
    'no model in <home>/profile.md fills balanced: add balanced to a model\'s fills: (one model may fill several tiers); until then a balanced ask runs on the nearest stronger',
  ], 'an older roster is reported for each entry with no provider and each tier it leaves empty');
  eq([human.entries[0].levels.plan, human.entries[0].roles, human.entries[3].levels.any, human.entries[3].when[1]], ['high', [], 'high', 'design arena for a decision hard to reverse (public contract, data at rest, architecture)'], 'levels read as a map that names no role, and a trigger keeps its parenthesis');
  const H = (options) => contract.routeModel(human, options);
  eq(['builder', 'reviewer', 'vision', 'plan', 'debug', 'ui', 'tune', 'writing'].map((role) => H({ role, tier: contract.roleTier(role) }).model.id), Array(8).fill('claude-opus-5-5'), 'every role that designs, builds, reviews or writes runs on the default');
  eq([H({ role: 'scout', tier: 'fast' }).model.id, H({ role: 'scout', tier: 'fast' }).model.level, H({ role: 'mechanical', tier: 'fast' }).model.id], ['claude-sonnet-5-5', 'medium', 'claude-opus-5-5'], 'scouts run on the fast model the roster names; mechanical work on the model the roster names for it');
  const plain3d = H({ role: '3d', tier: 'strong' });
  ok(plain3d.model.id === 'claude-opus-5-5' && plain3d.notes.some((note) => /gpt-6-3-astra names 3d and is for rare use: pass --when with one of its triggers: role is 3d or art; adversarial review of 3d or art work/.test(note)), 'a rare model waits for its trigger, and the pick names the triggers', plain3d);
  const fired3d = H({ role: '3d', tier: 'strong', when: 'role is 3d or art' });
  eq([fired3d.model.id, fired3d.trigger, fired3d.model.level], ['gpt-6-3-astra', 'role is 3d or art', 'high'], 'a trigger that fires runs the rare model, and the trigger is recorded');
  eq([H({ role: 'reviewer', tier: 'strong', when: 'Adversarial review of 3D or art work.' }).model.id, H({ role: 'reviewer', tier: 'strong' }).model.id], ['gpt-6-3-astra', 'claude-opus-5-5'], 'the second round of 3d work runs on the model its trigger names; any other second round on the default, with a fresh context');
  const twice = H({ role: 'builder', tier: 'strong', when: 'strong failed twice on the same problem' });
  eq([twice.model.id, twice.tier, H({ role: 'builder', tier: 'strong', when: 'it felt hard' }).model.id, H({ role: 'builder', tier: 'frontier' }).model.id], ['claude-fable-5-2', 'frontier', 'claude-opus-5-5', 'claude-fable-5-2'], 'the frontier model runs only on its own triggers or when frontier is asked for');
  eq([H({ role: 'reviewer', tier: 'strong', when: 'adversarial review' }).model.id, H({ role: 'builder', tier: 'strong', when: 'design arena' }).model.id, H({ role: 'reviewer', tier: 'strong', when: 'adversarial review of 3d or art work for the castle' }).model.id], ['claude-opus-5-5', 'claude-opus-5-5', 'gpt-6-3-astra'], 'a part of a trigger never fires it; the whole trigger inside a longer account does');
  eq(contract.parseFrontmatterBlock("when: [the human's call, strong failed twice, a reviewer's finding]\nnote: it's fine # aside").fields, Object.assign(Object.create(null), { when: ["the human's call", 'strong failed twice', "a reviewer's finding"], note: "it's fine" }), 'an apostrophe inside a word is no quote: list items stay apart and a comment still ends the value');
  eq(contract.parseFrontmatterBlock('models:\n  - id: a\n    tier: strong\n    levels:\n      builder: high\n      scout: medium\n    good-for: x\n  - id: b\n    tier: fast').fields.models, [{ id: 'a', tier: 'strong', levels: { builder: 'high', scout: 'medium' }, 'good-for': 'x' }, { id: 'b', tier: 'fast' }], 'levels: reads as a block map too');
  ok(/no model in your settings serves scout at fast: only, the nearest stronger, runs/.test(contract.routeModel(R([E('only', ['strong'], { default: true })]), { role: 'scout', tier: 'fast' }).fallback ?? ''), 'a default model above the asked tier is a gap, said');
  eq([H({ role: 'builder', tier: 'strong', when: 'strong' }).model.id, contract.routeModel(R([E('pricey', ['strong'], { rare: true, when: ['the boss asks'] }), E('top', ['frontier'])]), { role: 'builder', tier: 'strong', when: 'it felt hard to do' }).model.id], ['claude-opus-5-5', 'top'], 'a trigger fires only whole, and one that names no trigger leaves a rare model out');
  eq([H({ role: 'reviewer', tier: 'strong', when: '(castle) adversarial review of 3d or art work: the towers' }).model.id, H({ role: 'builder', tier: 'strong', when: 'Design arena for a decision hard to reverse (public contract, data at rest, architecture): the save format' }).model.id, H({ role: 'builder', tier: 'strong', when: 'design arena for a decision hard to reverse' }).model.id], ['gpt-6-3-astra', 'claude-fable-5-2', 'claude-opus-5-5'], 'punctuation around or inside a trigger never decides whether it fires');
  eq(contract.parseFrontmatterBlock('models:\n  - id: a\n    tier: strong\n    levels:\n      3d: high\n      art: medium\n    roles: [3d]').fields.models, [{ id: 'a', tier: 'strong', levels: { '3d': 'high', art: 'medium' }, roles: ['3d'] }], 'a block-map key may start with a digit, as the role 3d');
  const listInMap = contract.parseFrontmatterBlock('models:\n  - id: a\n    levels:\n      builder: high\n      - stray\n    tier: strong');
  ok(listInMap.fields.models.length === 1 && listInMap.errors.some((error) => /line 5: a list inside a map is not read/.test(error)), 'a list inside a block map is an error, not a stray entry', listInMap);
  eq(contract.parseFrontmatterBlock("note: 'it''s # not a comment'\nwhen: ['the human''s call, twice', other]").fields, Object.assign(Object.create(null), { note: "it's # not a comment", when: ["the human's call, twice", 'other'] }), 'a doubled quote inside single quotes is one quote, and the value runs on past it');
  eq([contract.providerReach({ list: 'Anthropic, Codex' }).reachable('claude'), contract.providerReach({ list: 'Anthropic, Codex' }).reachable('openai')], [true, true], 'reach names a provider by any of its names');
  eq([contract.roleLevel('vision', { model: 'medium' }), contract.roleLevel('reviewer', { model: 'xhigh', cap: 'high' }), contract.roleLevel('builder', { spec: 'medium', model: 'high' }), contract.roleLevel('builder', { model: 'high' })], ['medium', 'high', 'medium', 'high'], 'an entry\'s level sets a role\'s, the spec\'s effort wins for the effort\'s own roles, and the cap holds');
  // The routing table: no role that designs, builds, debugs, reviews or judges
  // resolves to a fast model, whatever the roster offers cheaply.
  const cheap = R([E('quick', ['fast'], { roles: ['builder', 'reviewer', 'vision', 'plan', 'debug', 'ui', '3d'] }), E('any-fast', ['fast']), E('deep', ['strong'])]);
  const table = ['builder', 'reviewer', 'vision', 'plan', 'debug', 'ui', '3d', 'tune'].flatMap((role) => ['fast', 'strong'].map((tier) => [role, tier, contract.routeModel(cheap, { role, tier })]));
  eq(table.filter(([, , pick]) => !pick.model || pick.model.id !== 'deep' || pick.tier === 'fast').map(([role, tier]) => `${role} ${tier}`), [], 'no design, build, review or debug role resolves to a fast entry');
  eq([contract.routeModel(cheap, { role: 'scout', tier: 'fast' }).model.id, contract.routeModel(cheap, { role: 'mechanical', tier: 'fast' }).model.id], ['any-fast', 'any-fast'], 'scouts and mechanical work may run fast');
  // Reachability: found, never stored; an unreachable pick goes up or across.
  const noOpenai = contract.providerReach({ list: 'claude' });
  const away3d = H({ role: '3d', tier: 'strong', when: 'role is 3d or art', reach: noOpenai });
  ok(away3d.model.id === 'claude-opus-5-5' && away3d.unreachable === 'gpt-6-3-astra' && !away3d.raise && away3d.fell_back?.via === 'the default, claude-opus-5-5' && /not reachable \(not named by --reach\)/.test(away3d.fell_back?.why), 'an unreachable model\'s job runs on the default, at the role\'s level, and says why', away3d);
  const awayRare = contract.routeModel(R([E('deep', ['strong'], { provider: 'claude' }), E('rare-top', ['frontier'], { provider: 'openai', rare: true, when: ['strong failed twice on the same problem'] })]), { role: 'builder', tier: 'strong', when: 'strong failed twice on the same problem', reach: noOpenai });
  ok(awayRare.model.id === 'deep' && awayRare.unreachable === 'rare-top' && awayRare.raise === 1, 'a fired model that cannot be reached gives way to the strongest reachable at the asked tier, a level higher', awayRare);
  const upward = contract.routeModel(R([E('mid', ['strong'], { provider: 'openai' }), E('top', ['frontier'], { provider: 'claude' })]), { role: 'builder', tier: 'strong', reach: noOpenai });
  ok(upward.model.id === 'top' && upward.tier === 'frontier' && !upward.raise, 'with nothing reachable across, the fallback goes up, never down', upward);
  const blind = H({ role: 'builder', tier: 'strong', reach: contract.providerReach({ list: 'acme' }) });
  ok(blind.model.id === 'claude-opus-5-5' && blind.notes.some((note) => /no model in the roster is reachable from here \(--reach\), so reachability is set aside/.test(note)), 'when nothing is reachable, the finding is set aside and said', blind);
  const signHome = tempDir('effort-sign-ins');
  const plan = { ok: true };
  const prober = () => (plan.ok ? { ok: true, signal: 'fake started a model' } : { ok: false, signal: 'fake could not start a model: no plan' });
  const signs = (env) => contract.providerReach({ env, home: signHome, aep: path.join(signHome, 'aep'), prober });
  eq([signs({}).reachable('claude'), signs({ ANTHROPIC_API_KEY: 'k' }).reachable('anthropic'), signs({}).reachable('openai'), signs({}).reachable('acme'), signs({}).reachable(null)], [false, true, false, true, true], 'a provider is reachable by its sign-in; one AEP does not know is taken as reachable');
  write(signHome, '.codex/auth.json', '{}');
  eq([signs({}).reachable('openai'), signs({ AEP_REACH: 'claude' }).reachable('openai'), signs({ AEP_REACH: 'claude' }).from], [true, false, 'AEP_REACH'], 'a sign-in file and a probe that starts a model count, and AEP_REACH, the runtime\'s word, wins');
  eq([signs({ CLAUDECODE: '1' }).reachable('claude'), signs({ CLAUDECODE: '1' }).signal('claude')], [true, 'the runtime this runs in'], 'the runtime this runs in is reachable, and says so');
  fs.rmSync(path.join(signHome, 'aep'), { recursive: true, force: true });
  plan.ok = false;
  const noPlan = signs({ AEP_SESSION: 's1' });
  eq([noPlan.reachable('openai'), noPlan.signal('openai')], [false, 'signed in, but fake could not start a model: no plan'], 'a provider signed in without a usable plan is not reachable, and the signal says why');
  plan.ok = true;
  const withPlan = signs({ AEP_SESSION: 's1' });
  eq([withPlan.reachable('openai'), withPlan.signal('openai')], [true, 'fake started a model'], 'the same provider with a plan is reachable on the next ask: an unusable answer is never cached');
  plan.ok = false;
  eq([signs({ AEP_SESSION: 's1' }).reachable('openai'), signs({ AEP_SESSION: 's1' }).signal('openai'), signs({ AEP_SESSION: 's2' }).reachable('openai')], [true, 'fake started a model, earlier this session', false], 'a usable answer is cached for the session, and a new session probes again');
  eq([signs({ AEP_SESSION: 's3' }).reachable('openai'), contract.providerReach({ env: { AEP_SESSION: 's3' }, home: signHome, aep: path.join(signHome, 'aep'), prober, probe: false }).signal('openai')], [false, 'signed in, not probed yet'], 'status and the hook start no model: unprobed, a sign-in reads as reachable and says so');
  ok(contract.rosterText(human, noOpenai).includes('gpt-6-3-astra (openai): strong, 3d/art, rare, not reachable'), 'the roster line marks a model this machine cannot reach');
  const inline = contract.parseFrontmatterBlock('paths: [a (b, c), d]\nodd: [x (y, z]').fields;
  eq([inline.paths, inline.odd], [['a (b, c)', 'd'], ['x (y', 'z']], 'an inline list splits at top-level commas; an unbalanced one at every comma');
  const said0 = contract.rosterText(roster);
  ok(said0.startsWith('claude-haiku (claude): fast; claude-sonnet (claude): fast/strong;') && said0.includes('gpt-x (openai): strong, reviewer') && said0.includes('claude-max (claude): frontier, rare') && said0.endsWith('; floor claude-sonnet'), 'the roster reads as one line', said0);

  // 5.8: one model for strong and frontier, so the step up is a level.
  profile(ROSTER_580);
  const single = contract.modelRoster({ home });
  const singleCap = contract.effortCap({ home });
  eq([single.problems, contract.rosterLimits(single, singleCap)], [[], []], 'the 5.8 example reads clean and holds nothing back');
  const climb = (ran, options = {}) => {
    const up = contract.escalateModel(options.roster ?? single, { role: options.role ?? 'builder', ran, cap: options.cap ?? 'max', level: (pick) => pick.model?.level ?? 'medium', why: options.why ?? 'its check failed' });
    return [up.pick.model?.id, up.level, up.to];
  };
  eq([climb({ tier: 'balanced', level: 'medium' }), climb({ tier: 'strong', level: 'medium' }), climb({ tier: 'strong', level: 'high' }), climb({ tier: 'frontier', level: 'xhigh' }), climb({ tier: 'strong', level: 'max' })],
    [['claude-opus-5-6', 'medium', 'model'], ['claude-opus-5-6', 'high', 'level'], ['claude-opus-5-6', 'xhigh', 'level'], ['claude-opus-5-6', 'xhigh', null], ['claude-opus-5-6', 'max', null]], 'failed work goes to a stronger model, then up a level at a time to xhigh, then nowhere: max is never reached by itself, whatever the cap');
  eq([contract.roleLevel('builder', { spec: 'max', cap: 'max' }), contract.levelUp('high', 'max'), contract.levelUp('xhigh', 'max'), contract.levelUp('max', 'high')], ['max', 'xhigh', 'xhigh', 'high'], 'a spec that names max still gets it where the cap allows');
  eq([climb({ tier: 'balanced', level: 'high' }), climb({ tier: 'strong', level: 'high' }, { cap: 'high' })], [['claude-opus-5-6', 'high', 'model'], ['claude-opus-5-6', 'high', null]], 'a stronger model never starts below the level that failed, and the cap still holds');
  profile(ROSTER_542);
  const gatedTop = contract.modelRoster({ home });
  eq(climb({ tier: 'strong', level: 'high' }, { roster: gatedTop }), ['claude-fable-5-2', 'high', 'model'], 'where another model is the frontier, failed strong work opens its gate');
  // What holds a roster's own models back is said, each with its way out.
  const limitsOf = (text) => {
    profile(text);
    return contract.rosterLimits(contract.modelRoster({ home }), contract.effortCap({ home })).join('\n');
  };
  ok(/work that failed on claude-opus-5-6 at high has nothing stronger to go to[^\n]*the cap is high\. Raise the cap/.test(limitsOf(ROSTER_580.replace('level: max', 'level: high'))), 'a roster whose cap leaves failed work nowhere to go is named');
  ok(/the gate "opus failed twice" of claude-fable-5-2 names a model \(opus\)/.test(limitsOf(ROSTER_542.replace('strong failed twice on the same problem', 'opus failed twice'))), 'a gate that names a model, which no ask does, is named');
  ok(/the level floor, medium, cancels low:/.test(limitsOf(ROSTER_542)), 'a level floor that cancels low is named');
  ok(/claude-opus-5-6 asks for xhigh, above the cap, high/.test(limitsOf(ROSTER_580.replace('level: max', 'level: high').replace('reviewer: high', 'reviewer: xhigh'))), 'a level above the cap is named');
  const sonnetFirst = '---\ndefault:\n  model: { id: s }\nmodels:\n  - id: s\n    provider: anthropic\n    tier: balanced\n    fills: [fast, balanced]\n  - id: o\n    provider: anthropic\n    tier: strong\n    roles: [ui]\n  - id: f\n    provider: anthropic\n    tier: frontier\n    only-when: [strong failed twice]\n---\n';
  ok(/only a gated model serves builder at strong, reviewer at strong, eye at strong, vision at strong/.test(limitsOf(sonnetFirst)), 'roles only a gated model serves are named');
  const general = limitsOf(sonnetFirst.replace('    roles: [ui]\n', '    levels: { ui: high }\n'));
  ok(!/only a gated model/.test(general), 'a model with levels for one role and no roles: serves every role', general);

  // The 5.4.2 roster: tier and fills apart, a floor that names a tier, a
  // default at the top, when: as a hint, only-when: as a gate, and fallbacks.
  profile(ROSTER_542);
  const now = contract.modelRoster({ home });
  eq([now.problems, now.floor, now.floorKind, now.default, now.entries.map((entry) => [entry.id, entry.provider, entry.tier, entry.tiers.join('/'), entry.rare, entry.when.length, entry.hints.length, entry.fallback.join('/')])], [[], 'balanced', 'tier', 'claude-opus-5-5', [
    ['claude-sonnet-5-5', 'anthropic', 'balanced', 'fast/balanced', false, 0, 2, 'claude-opus-5-5'],
    ['claude-opus-5-5', 'anthropic', 'strong', 'strong', false, 0, 2, ''],
    ['gpt-6-3-astra', 'openai', 'frontier', 'frontier', true, 2, 0, 'claude-opus-5-5'],
    ['claude-fable-5-2', 'anthropic', 'frontier', 'frontier', true, 3, 0, 'claude-opus-5-5'],
  ]], 'the human\'s 5.4.2 roster reads whole, with nothing to report: every tier filled, every provider named');
  const N = (options) => contract.routeModel(now, options);
  // A tier kept for other roles: the builder runs stronger, with a note and no gap.
  const keptBalanced = N({ role: 'builder', tier: 'balanced' });
  ok(keptBalanced.model.id === 'claude-opus-5-5' && keptBalanced.tier === 'strong' && !keptBalanced.fallback && keptBalanced.notes.some((note) => /balanced is kept for scout, mechanical in the roster: builder runs on claude-opus-5-5 at strong/.test(note)), 'a balanced tier the roster keeps for scouts sends a balanced builder to strong with a note, not a gap', keptBalanced);
  // Every model's launch failed: the runtime's own runs, not a model that just failed.
  const allDown = N({ role: 'builder', tier: 'strong', failed: now.entries.map((entry) => entry.id) });
  ok(allDown.model === null && /no model in the roster can run \(launch failed: /.test(allDown.fallback), 'with every launch failed, the runtime\'s own model runs', allDown);
  // A builder pushed past a kept tier onto a gated model is a gap, never only a note.
  profile('---\nmodels:\n  - id: s\n    provider: anthropic\n    tier: balanced\n    fills: [fast, balanced]\n    roles: [scout, mechanical]\n  - id: o\n    provider: anthropic\n    tier: strong\n    roles: [vision, reviewer]\n  - id: f\n    provider: anthropic\n    tier: frontier\n    only-when: [strong failed twice]\n---\n');
  const pushedUp = contract.routeModel(contract.modelRoster({ home }), { role: 'builder', tier: 'strong' });
  profile(ROSTER_542);
  ok(pushedUp.model?.id === 'f' && Boolean(pushedUp.fallback), 'a builder sent past a kept tier to a gated model is reported as a gap', pushedUp);
  // Only another provider can run: a model kept for 3d and art never scouts or builds.
  const onlyOpenai = { from: 'test', reachable: (provider) => provider === 'openai', signal: () => 'test' };
  const openaiScout = N({ role: 'scout', tier: 'fast', reach: onlyOpenai });
  ok(openaiScout.model === null && /kept for other roles/.test(openaiScout.fallback) && openaiScout.fell_back?.via === 'the runtime\'s own model', 'a model kept for other roles never stands in: the runtime\'s own runs, said and logged', openaiScout);
  const openai3d = N({ role: 'reviewer', tier: 'strong', when: 'adversarial review of 3d or art work', reach: onlyOpenai });
  eq(openai3d.model?.id, 'gpt-6-3-astra', 'a gated model whose gate fires still stands in for the role the gate names', openai3d);
  const typoFailed = N({ role: 'builder', tier: 'strong', failed: ['typo-model', 'claude-opus-5-5'], reach: { from: 'test', reachable: () => false, signal: () => 'test' } });
  ok(typoFailed.model === null && /launch failed: claude-opus-5-5; not reachable: /.test(typoFailed.fallback) && !/typo-model/.test(typoFailed.fallback) && typoFailed.fell_back, 'with nothing able to run, the route names what failed and what is unreachable, and logs it', typoFailed);
  // A stand-in never runs below the role's minimum, nor for a role its roles: leave out.
  profile('---\ndefault:\n  model: { id: mid, level: medium }\nmodels:\n  - id: mid\n    provider: anthropic\n    tier: balanced\n    fills: [fast, balanced]\n  - id: big\n    provider: anthropic\n    tier: frontier\n    fills: [strong, frontier]\n    fallback: narrow\n  - id: narrow\n    provider: anthropic\n    tier: strong\n    roles: [art]\n---\n');
  const weakDefault = contract.modelRoster({ home });
  profile(ROSTER_542);
  const strictReviewer = contract.routeModel(weakDefault, { role: 'reviewer', tier: 'strong', failed: ['big'] });
  eq(weakDefault.problems, [], 'the weak-default roster reads clean');
  ok(strictReviewer.model?.id !== 'mid' && strictReviewer.fell_back?.via !== 'its fallback, narrow' && (strictReviewer.model?.id !== 'narrow' || /kept for art/.test(strictReviewer.fallback)), 'a reviewer never falls back to a balanced default, nor to a fallback kept for other roles', strictReviewer);
  const bigAsked = contract.routeModel(weakDefault, { role: 'builder', tier: 'strong', reach: { from: 'test', reachable: () => true }, failed: [] });
  eq(bigAsked.model.id, 'big', 'the strong model builds when it can run', bigAsked);
  eq([N({ role: 'scout', tier: 'fast' }).model.id, N({ role: 'scout', tier: 'fast' }).tier, N({ role: 'mechanical', tier: 'fast' }).model.id, N({ role: 'builder', tier: 'strong' }).model.id, N({ role: 'reviewer', tier: 'strong' }).model.id], ['claude-sonnet-5-5', 'fast', 'claude-sonnet-5-5', 'claude-opus-5-5', 'claude-opus-5-5'], 'a balanced model fills fast for scouts and mechanical work; the default builds and reviews');
  const shown = N({ role: 'builder', tier: 'strong' });
  eq(shown.model.when, ['nearly all work', 'the default for everything'], 'the pick carries the model\'s when: hint, which aep route shows');
  eq([N({ role: '3d', tier: 'strong' }).model.id, N({ role: '3d', tier: 'strong', when: 'role is 3d or art' }).model.id, N({ role: 'builder', tier: 'frontier' }).model.id, N({ role: 'builder', tier: 'frontier', reason: 'the spec asks for frontier' }).model.id], ['claude-opus-5-5', 'gpt-6-3-astra', 'claude-fable-5-2', 'claude-fable-5-2'], 'only-when: gates: a 3d job takes the 3d model only on its line; frontier asked for opens the gate');
  const floorTier = contract.routeModel({ ...now, entries: [{ id: 'cheap', provider: 'x', tier: 'fast', tiers: ['fast'], roles: [], rare: false, when: [], hints: [], levels: {}, fallback: [] }, ...now.entries] }, { role: 'scout', tier: 'fast' });
  eq(floorTier.model.id, 'claude-sonnet-5-5', 'a model whose own tier is below the floor never runs, even where it fills the asked tier');
  const peers = R([E('b1', ['balanced'], { provider: 'x' }), { ...E('b2', ['balanced'], { provider: 'x' }), hints: ['tidy the changelog'] }, E('s', ['strong'], { provider: 'x' })]);
  eq([contract.routeModel(peers, { role: 'builder', tier: 'balanced' }).model.id, contract.routeModel(peers, { role: 'builder', tier: 'balanced', when: 'tidy the changelog for 5.4.2' }).model.id, contract.routeModel(R([E('f', ['fast'], { provider: 'x' }), E('s', ['strong'], { provider: 'x' })]), { role: 'builder', tier: 'balanced' }).model.id], ['b1', 'b2', 's'], 'a balanced ask runs on a balanced model, when: breaks a tie between peers, and with none balanced it goes up to strong');
  // A model that cannot run: its fallback, else a matching peer, else the default.
  const noOpenai542 = contract.providerReach({ list: 'anthropic' });
  const astraDown = N({ role: '3d', tier: 'strong', when: 'role is 3d or art', reach: noOpenai542 });
  ok(astraDown.model.id === 'claude-opus-5-5' && astraDown.tier === 'strong' && !astraDown.raise && astraDown.fell_back?.from === 'gpt-6-3-astra' && astraDown.fell_back?.via === 'its fallback, claude-opus-5-5', 'an unreachable model runs its fallback, at the role\'s level, and says so', astraDown);
  const fableFailed = N({ role: 'builder', tier: 'strong', when: 'strong failed twice on the same problem', failed: ['claude-fable-5-2'] });
  ok(fableFailed.model.id === 'claude-opus-5-5' && /launch failed on access or billing/.test(fableFailed.fell_back?.why), 'a launch that failed on access or billing runs the fallback, and says why', fableFailed);
  const noChain = { ...now, entries: now.entries.map((entry) => ({ ...entry, fallback: [] })) };
  const gatePeer = contract.routeModel(noChain, { role: '3d', tier: 'strong', when: 'role is 3d or art', reach: noOpenai542 });
  ok(gatePeer.model.id === 'claude-opus-5-5' && gatePeer.fell_back?.via === 'the default, claude-opus-5-5', 'without a fallback, a peer whose gate does not match the job is passed over for the default', gatePeer);
  const matchPeer = contract.routeModel(noChain, { role: 'builder', tier: 'frontier', when: 'spec asks for frontier', failed: ['claude-fable-5-2'], reach: contract.providerReach({ list: 'anthropic,openai' }) });
  ok(matchPeer.model.id === 'claude-opus-5-5' && matchPeer.fell_back?.via === 'the default, claude-opus-5-5', 'a peer whose gate the ask does not name never stands in', matchPeer);
  const hinted = contract.routeModel(R([E('top', ['frontier'], { provider: 'openai', rare: true, when: ['hard proofs'] }), { ...E('proofs', ['frontier'], { provider: 'claude' }), hints: ['hard proofs'] }, E('mid', ['strong'], { provider: 'claude', default: true })]), { role: 'builder', tier: 'frontier', when: 'hard proofs for the solver', reach: contract.providerReach({ list: 'claude' }) });
  ok(hinted.model.id === 'proofs' && /a frontier peer whose when: matches/.test(hinted.fell_back?.via), 'a reachable peer in the same tier whose when: matches stands in before the default', hinted);
  const chained = R([{ ...E('a', ['frontier'], { provider: 'openai' }), fallback: ['b', 'c'] }, { ...E('b', ['strong'], { provider: 'openai' }), fallback: [] }, { ...E('c', ['strong'], { provider: 'claude' }), fallback: [] }]);
  eq(contract.routeModel(chained, { role: 'builder', tier: 'frontier', reach: contract.providerReach({ list: 'claude' }) }).model.id, 'c', 'a fallback list is tried in order, past one that cannot run either');
  // What a roster gets wrong is reported.
  profile(ROSTER_542.replace('model: { id: claude-opus-5-5, level: high }', 'model: { id: claude-nobody, level: high }').replace('    fallback: claude-opus-5-5\n    tier: frontier\n    fills: [frontier]\n    roles: [3d, art]', '    fallback: [claude-fable-5-2, ghost]\n    tier: frontier\n    fills: [frontier]\n    roles: [3d, art]').replace('    fallback: claude-opus-5-5\n    tier: frontier\n    fills: [frontier]\n    levels', '    fallback: gpt-6-3-astra\n    tier: frontier\n    fills: [frontier]\n    levels').replace('    provider: anthropic\n    tier: strong', '    tier: strong'));
  const wrong = contract.modelRoster({ home }).problems.join('\n');
  ok(/default claude-nobody[^\n]*is not a model of the roster/.test(wrong) && /gpt-6-3-astra[^\n]*falls back to ghost, which is not in the roster/.test(wrong) && /the fallbacks in [^\n]* loop: gpt-6-3-astra -> claude-fable-5-2 -> gpt-6-3-astra/.test(wrong) && /model claude-opus-5-5 [^\n]*names no provider/.test(wrong), 'a default outside the roster, a fallback outside it, a loop and a missing provider are each reported', wrong);
  profile(ROSTER_542.replace('  - id: claude-opus-5-5\n    provider: anthropic\n    tier: strong', '  - id: claude-haiku\n    provider: anthropic\n    tier: fast\n    fills: [fast]\n  - id: claude-opus-5-5\n    provider: anthropic\n    tier: strong').replace(/ {4}fallback: claude-opus-5-5[^\n]*\n {4}tier: balanced/, '    fallback: claude-haiku\n    tier: balanced').replace('model: { id: claude-opus-5-5', 'model: { id: claude-haiku').replace('fills: [strong]', 'fills: [strong]\n'));
  const low = contract.modelRoster({ home }).problems.join('\n');
  ok(/claude-sonnet-5-5[^\n]*falls back to claude-haiku, below the floor, balanced/.test(low) && /default claude-haiku[^\n]*is below the floor, balanced/.test(low), 'a fallback or a default below the floor is reported', low);
  profile(ROSTER_542.replace('    fills: [fast, balanced]', '    fills: [fast, balanced, strong]').replace('  - id: claude-opus-5-5\n    provider: anthropic\n    tier: strong\n    fills: [strong]', '  - id: claude-opus-5-5\n    provider: anthropic\n    tier: strong\n    fills: [frontier]'));
  const gaps = contract.modelRoster({ home }).problems.join('\n');
  ok(/claude-sonnet-5-5[^\n]*is balanced and fills strong, above its own tier/.test(gaps) && /claude-opus-5-5[^\n]*is strong and fills frontier, above its own tier/.test(gaps), 'a model filling a tier above its own is reported', gaps);
  profile(ROSTER_542.replace('    fills: [fast, balanced]', '    fills: [balanced]'));
  ok(/no model in [^\n]* fills fast/.test(contract.modelRoster({ home }).problems.join('\n')), 'a tier no model fills is reported', contract.modelRoster({ home }).problems);
  // The level floor and the cap, from the default block.
  profile(ROSTER_542);
  const block = contract.effortCap({ home });
  eq([block.level, block.from, block.floor, contract.roleLevel('builder', { spec: 'low', cap: block.level, floor: block.floor }), contract.roleLevel('reviewer', { cap: 'medium', floor: 'high' })], ['high', 'profile', 'medium', 'medium', 'medium'], 'the default block sets the cap and the level floor: a lower ask is raised to the floor, and the cap wins where they cross');
  profile(ROSTER_542.replace('floor: { tier: balanced, level: medium }', 'floor: { tier: balanced, level: xhigh }'));
  ok(contract.effortCap({ home }).problems.some((p) => /the level floor, xhigh, [^\n]*is above the cap, high[^\n]*the cap wins/.test(p)), 'a level floor above the cap is reported as a misconfiguration');
  for (const [text, level] of [['level-cap: low\n', 'low'], ['effort-cap: medium\n', 'medium'], ['floor: balanced\ndefault: claude-opus-5-5\nlevel-cap: max\n', 'max']]) {
    profile(`---\n${text}---\n`);
    eq(contract.effortCap({ home }).level, level, `an older flat ${text.trim().split('\n').pop()} is still read as the cap`);
  }
  eq([contract.capOf(contract.parseFrontmatterBlock('cap: { level: low }').fields), contract.capOf({ 'effort-cap': 'medium' }), contract.capOf({ 'level-cap': 'high' })], ['low', 'medium', 'high'], 'a vision or a project rule writes cap: { level: … }, and older keys still read');
  const nestedDefault = contract.parseFrontmatterBlock('default:\n  model: { id: a, level: high }\n  floor:\n    tier: strong\n    level: high\n  cap:\n    level: medium\n');
  eq([nestedDefault.errors, nestedDefault.fields.default], [[], { model: { id: 'a', level: 'high' }, floor: { tier: 'strong', level: 'high' }, cap: { level: 'medium' } }], 'the default: block reads in block form too, one level deep');
  const badNest = contract.parseFrontmatterBlock('default:\n  floor: strong\n    level: high\n');
  ok(badNest.errors.length === 1 && /indented under a key that already has a value/.test(badNest.errors[0]), 'a line nested under a key with a value is a parse error, never guessed at', badNest);
  for (const deep of ['default:\n  floor:\n    tier:\n      deep: strong\n    level: high\n', 'default:\n  floor:\n    tier:\n      name: balanced\n']) {
    ok(contract.parseFrontmatterBlock(deep).errors.length > 0, 'nesting deeper than one level under default: is a parse error, never flattened', contract.parseFrontmatterBlock(deep));
  }
  eq(contract.stripLocal('the vision sets cap: { level: medium } for this milestone').text, 'the vision sets cap: { level: medium } for this milestone', 'a committed cap stays in a fold; only the profile\'s is taken out');
  profile('---\ncap: { level: low }\n---\n');
  eq(contract.effortCap({ home }).level, 'low', 'a top-level cap: in the profile reads, as a vision writes it');
  eq(contract.stripLocal('high; cap: { level: medium } from the profile; level floor medium, from the profile').taken.length, 2, 'a fold never carries the profile\'s cap or level floor in the new spelling');
  // The probe runs the provider's own CLI: signed in without a plan, then with one.
  const fakeBin = tempDir('effort-fake-codex');
  const planFile = path.join(fakeBin, 'plan');
  if (process.platform === 'win32') {
    write(fakeBin, 'codex.cmd', '@echo off\r\nif exist "%~dp0plan" (\r\n  echo ok\r\n  exit /b 0\r\n)\r\necho ERROR: your account has no plan that includes Codex 1>&2\r\nexit /b 1\r\n');
  } else {
    write(fakeBin, 'codex', '#!/bin/sh\nif [ -f "$(dirname "$0")/plan" ]; then echo ok; exit 0; fi\necho "ERROR: your account has no plan that includes Codex" >&2\nexit 1\n');
    fs.chmodSync(path.join(fakeBin, 'codex'), 0o755);
  }
  const probeEnv = { ...ENV, PATH: `${fakeBin}${path.delimiter}${ENV.PATH ?? ENV.Path ?? ''}` };
  delete probeEnv.AEP_REACH;
  const unpaid = contract.probeProvider('openai', { env: probeEnv });
  ok(!unpaid.ok && /codex could not start a model: ERROR: your account has no plan that includes Codex/.test(unpaid.signal), 'a CLI that is signed in but has no usable plan fails the probe, and says why', unpaid);
  fs.writeFileSync(planFile, '', 'utf8');
  const paid = contract.probeProvider('openai', { env: probeEnv });
  // The probe asks about the very model, and reports the CLI's error, never its notice about input.
  if (process.platform === 'win32') write(fakeBin, 'codex.cmd', '@echo off\r\necho Reading additional input from stdin... 1>&2\r\necho ERROR: {"type":"error","error":{"message":"asked %6 %7"}} 1>&2\r\nexit /b 1\r\n');
  else write(fakeBin, 'codex', '#!/bin/sh\necho "Reading additional input from stdin..." >&2\necho "ERROR: {\\"type\\":\\"error\\",\\"error\\":{\\"message\\":\\"asked $6 $7\\"}}" >&2\nexit 1\n');
  const asked = contract.probeProvider('openai', { env: probeEnv, model: 'gpt-6-3-astra' });
  ok(!asked.ok && /could not start a model: asked -m gpt-6-3-astra$/.test(asked.signal), 'the probe names the model being routed, and reports the real error', asked);
  ok(!/-m /.test(contract.probeProvider('openai', { env: probeEnv, model: 'x & calc' }).signal), 'an id with shell characters never reaches the shell');
  eq([contract.probeError('Reading prompt from stdin...\nplain words'), contract.probeError('{"message":"the \\"x\\" model is not supported"}'), contract.probeError('banner\nERROR: no plan')], ['plain words', 'the "x" model is not supported', 'ERROR: no plan'], 'an error is found past notices and banners, and inside JSON');
  ok(paid.ok && paid.signal === 'codex started a model', 'with a plan the same CLI passes the probe', paid);
  fs.rmSync(planFile);
  // A CLI that hangs is killed with everything it started, never left running.
  write(fakeBin, 'sleep.js', "require('node:fs').writeFileSync(require('node:path').join(__dirname, 'pid'), String(process.pid)); setTimeout(() => {}, 60000);\n");
  if (process.platform === 'win32') write(fakeBin, 'gemini.cmd', '@echo off\r\nnode "%~dp0sleep.js"\r\n');
  else {
    write(fakeBin, 'gemini', '#!/bin/sh\nnode "$(dirname "$0")/sleep.js"\n');
    fs.chmodSync(path.join(fakeBin, 'gemini'), 0o755);
  }
  const hung = contract.probeProvider('google', { env: { ...probeEnv, AEP_PROBE_TIMEOUT_MS: '3000' } });
  const sleeper = Number(fs.readFileSync(path.join(fakeBin, 'pid'), 'utf8'));
  let alive = true;
  try {
    process.kill(sleeper, 0);
  } catch {
    alive = false;
  }
  if (alive) process.kill(sleeper);
  ok(!hung.ok && hung.signal === 'gemini did not answer within 3s' && !alive, 'a probe that times out kills the CLI and what it started', { hung, alive });
  // A CLI that answers and exits, leaving a child holding its output, still answers.
  fs.rmSync(path.join(fakeBin, 'pid'), { force: true });
  if (process.platform === 'win32') write(fakeBin, 'gemini.cmd', '@echo off\r\nstart "" /b node "%~dp0sleep.js"\r\necho ok\r\nexit /b 0\r\n');
  else write(fakeBin, 'gemini', '#!/bin/sh\nnode "$(dirname "$0")/sleep.js" &\necho ok\nexit 0\n');
  const lingering = contract.probeProvider('google', { env: { ...probeEnv, AEP_PROBE_TIMEOUT_MS: '8000' } });
  for (let wait = 0; wait < 50 && !fs.existsSync(path.join(fakeBin, 'pid')); wait += 1) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
  try {
    process.kill(Number(fs.readFileSync(path.join(fakeBin, 'pid'), 'utf8')));
  } catch {}
  ok(lingering.ok && lingering.signal === 'gemini started a model', 'a CLI that exits 0 is answered at its exit, whatever it left running', lingering);
  profile('# Profile\n');

  // status says it, shows each effort's level, and holds one above its cap.
  const env = { ...ENV, AEP_HOME: home };
  profile('# Profile\n\nNo cap set.\n');
  draft(repo, 'hard-thing', ['done'], 'effort: high\nvision: crunch\n');
  draft(repo, 'easy-thing', ['done'], 'effort: medium\n');
  const opener = (slug) => node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['open', slug], { cwd: repo, env });
  // A spec above the cap still starts, at the cap, and asks the human to raise
  // it: the cap never stops work.
  const capped = opener('hard-thing');
  ok(capped.code === 0 && fs.existsSync(path.join(repo, '.aep', 'worktrees', '1-hard-thing')) && (json(capped.stdout)?.warnings ?? []).some((line) => /hard-thing asks for effort: high, above the cap, medium \(vision crunch\): it runs at medium meanwhile\. So ask the human to raise the cap/.test(line)), 'open starts a spec above the cap at the cap, and says to ask for a raise', capped);
  opener('easy-thing');
  const status = node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['status'], { cwd: repo, env });
  ok(/efforts are capped at high \(the default\)/.test(status.stdout) && /cap: \{ level: /.test(status.stdout), 'aep status says efforts are capped at high and how to change it', status.stdout);
  ok(/easy-thing.*effort medium/.test(status.stdout), 'aep status shows an effort\'s level', status.stdout);
  ok(/vision crunch[^\n]*heartbeat every 30m\)/.test(status.stdout), 'aep status shows a vision\'s heartbeat, 30 minutes by default', status.stdout);
  ok(/hard-thing: effort: high is above the cap, medium \(vision crunch\): it runs at medium until the human raises the cap/.test(status.stdout), 'an effort above its vision\'s cap runs at the cap and asks the human for a raise', status.stdout);
  ok(!/easy-thing: effort/.test(status.stdout), 'an effort within the cap does not wait', status.stdout);
  const board = json(node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['status', '--json'], { cwd: repo, env }).stdout)?.boards?.[0];
  eq([board?.effort_cap?.level, board?.visions?.[0]?.effort_cap], ['high', 'medium'], 'status --json carries the cap and each vision\'s');
  eq(board?.efforts?.map((e) => [e.effort_level, e.cap]), [['high', 'medium'], ['medium', 'high']], 'status --json carries each effort\'s level and cap');

  // Each effort's stage: the later of its record and its stage:.
  const stageOf = (fields) => { const s = contract.effortStage(fields); return `${s.stage}${s.round ? ` ${s.round}` : ''}`; };
  eq([stageOf({}), stageOf({ commits: 2 }), stageOf({ commits: 2, ticked: 1, total: 3 }), stageOf({ ticked: 3, total: 3 }), stageOf({ status: 'implemented', ticked: 3, total: 3 })], ['plan', 'build', 'prove', 'review', 'land'], 'the stage follows the record: plan, build, prove, review, land');
  eq([stageOf({ ticked: 0, total: 11, stage: 'review 1' }), stageOf({ ticked: 3, total: 3, stage: 'build' }), stageOf({ stage: 'soon' })], ['review 1', 'review', 'plan'], 'stage: moves an effort on, never back, and a bad one is ignored');
  eq([style.stageStrip(contract.effortStage({ stage: 'review 1' })), style.stageStrip(contract.effortStage({}), 'waiting')], ['■■■◧□ Review 1/2', '◧□□□□ Plan'], 'the strip shows the stages done, the one it is in by its state, a review against its budget of two');
  const rebuilt = contract.effortStage({ stage: 'review 1/2 (build 2)', build: 2 });
  eq([rebuilt.stage, rebuilt.round, rebuilt.build, contract.stageLabel(rebuilt), contract.stageLabel(contract.effortStage({ stage: 'review 2', build: 1 }))], ['review', 1, 2, 'review 1/2 (build 2)', 'review 2/2'], 'a spec changed mid-effort shows its build: review 1/2 (build 2)');
  eq(board?.efforts?.map((e) => [e.stage, e.stage_index]), [['plan', 0], ['plan', 0]], 'status --json carries each effort\'s stage: just opened is plan');
  const hardSurface = board?.efforts?.find((e) => e.effort === '1-hard-thing')?.surface;
  write(hardSurface, 'src/work.js', 'work\n');
  git(hardSurface, 'add', '-A');
  git(hardSurface, 'commit', '-q', '-m', 'work');
  const hardSpec = path.join(hardSurface, '.aep', 'efforts', '1-hard-thing', 'spec.md');
  fs.writeFileSync(hardSpec, read(hardSpec).replace('effort: high', 'effort: high\nmeasure: legality 72% -> 95%'), 'utf8');
  const staged = json(node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['status', '--json'], { cwd: repo, env }).stdout)?.boards?.[0]?.efforts?.find((e) => e.effort === '1-hard-thing');
  eq([staged?.stage, staged?.measure], ['build', 'legality 72% -> 95%'], 'a commit past opening is build, and measure: rides with it');
  const strip = node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['status'], { cwd: repo, env }).stdout;
  ok(/■◧□□□ Build; □ 0 of 1 checks; legality 72% -> 95%/u.test(strip), 'aep status prints the stage strip, the checks and the measure', strip);

  // A cap the profile alone sets holds an effort above it; a bad value is
  // reported where the human reads; a vision marked done no longer lowers it;
  // a profile saved with a byte-order mark still counts.
  profile('---\neffort-cap: low\n---\n');
  let text = node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['status'], { cwd: repo, env }).stdout;
  ok(/easy-thing: effort: medium is above the cap, low \(profile\)/.test(text), 'an effort above the profile\'s cap runs at it and asks for a raise', text);
  profile('\uFEFF---\neffort-cap: medium\n---\n');
  eq(cap().level, 'medium', 'a profile saved with a byte-order mark still sets the cap');
  profile('---\neffort-cap: ultra\n---\n');
  text = node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['status'], { cwd: repo, env }).stdout;
  ok(/Waiting on you:[\s\S]*cap "ultra"/.test(text) && /efforts are capped at high \(the default\)/.test(text), 'status reports a bad cap and keeps the default', text);
  const bare = makeRepo('effort-bad-cap');
  const reported = node(path.join(SCRIPTS, 'install.mjs'), ['--into', bare], { env });
  ok(/warning: cap "ultra"/.test(reported.stdout), 'install reports a bad cap', reported.stdout.slice(-600));
  ok(/no \.aep\/product\.md: draft one from templates\/product\.template\.md[\s\S]*only once the human confirms it/.test(reported.stdout) && !fs.existsSync(path.join(bare, '.aep', 'product.md')), 'install asks for a product page drafted for the human to confirm, and writes none itself', reported.stdout.slice(-600));
  write(bare, '.aep/product.md', '---\nuse-when: "starting a vision or an effort"\n---\n\n# Product\n\nA queue.\n');
  const again = node(path.join(SCRIPTS, 'install.mjs'), ['--into', bare, '--update'], { env });
  ok(again.code === 0 && !/no \.aep\/product\.md/.test(again.stdout) && read(path.join(bare, '.aep', 'product.md')).includes('A queue.'), 'an upgrade with a product page leaves it and says nothing of it', again.stdout.slice(-600));
  fs.rmSync(path.join(bare, '.aep', 'product.md'));
  const settled = node(path.join(SCRIPTS, 'install.mjs'), ['--into', bare, '--update'], { env });
  ok(settled.code === 0 && !/no \.aep\/product\.md/.test(settled.stdout), 'an upgrade from 5.4 on does not ask for the product page again', settled.stdout.slice(-600));
  ok(/no model roster in [^\n]*: propose one[^\n]*only once the human confirms it/.test(reported.stdout), 'install asks for a model roster proposed for the human to confirm, and writes none itself', reported.stdout.slice(-900));
  const fleet = tempDir('effort-fleet');
  git(fleet, 'clone', '-q', repo, 'one');
  git(fleet, 'clone', '-q', repo, 'two');
  write(path.join(fleet, 'one'), '.aep/visions/odd.md', '---\nstatus: active\neffort-cap: huge\n---\n\n# Vision\n\nOdd.\n');
  text = node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['status', '--repos', fleet], { cwd: repo, env }).stdout;
  ok(/one: cap "huge" in vision odd/.test(text), 'status --repos reports a bad vision cap from any repository, naming it', text);
  profile('# Profile\n\nNo cap set.\n');
  const visionFile = path.join(repo, '.aep', 'visions', 'crunch.md');
  fs.writeFileSync(visionFile, read(visionFile).replace('status: active', 'status: done'), 'utf8');
  text = node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['status'], { cwd: repo, env }).stdout;
  ok(/1-hard-thing\s+open, accepted, effort high(?!, above)/u.test(text) && !/hard-thing: effort/.test(text), 'a vision marked done no longer lowers the cap', text);
  fs.writeFileSync(visionFile, read(visionFile).replace('status: done', 'status: active'), 'utf8');

  // status says the roster, the mapping, its gaps, the home and every override.
  text = node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['status'], { cwd: repo, env }).stdout;
  ok(/Models, your roster: none in your settings/.test(text) && /Waiting on you:[\s\S]*no model roster in your settings: propose one with \/aep:manage/.test(text), 'with no roster, status says so and asks for one', text);
  ok(text.includes(`AEP home: ${home} (set by AEP_HOME), with your settings and 0 references. Overrides in force: AEP_HOME moves the home`), 'status says where the home is, why, and what moves it', text);
  ok(/easy-thing[^\n]*effort medium, model strong/.test(text), 'status shows an effort\'s tier, strong by default', text);
  write(repo, '.aep/rules/agents.md', '---\nuse-when: "choosing the level or tier an agent runs at here"\neffort-cap: medium\nmodel: frontier\n---\n\n# Agents\n\nMostly hard.\n');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'agents rule');
  profile('---\nmodels:\n  - id: claude-opus\n    tier: strong\n---\n');
  text = node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['status'], { cwd: repo, env }).stdout;
  ok(/efforts are capped at medium \(lowered by this project's settings\)/.test(text), 'status says a project lowered the cap', text);
  ok(/rules\/agents\.md: cap medium, model frontier for specs without one/.test(text), 'status says the project\'s own settings', text);
  ok(/easy-thing[^\n]*effort medium, model frontier/.test(text), 'an effort without model: runs the project\'s default tier', text);
  ok(/Models, your roster: claude-opus \(claude\): strong\n/.test(text) && /builder frontier \u2192 claude-opus at strong; reviewer frontier \u2192 claude-opus at strong; eye strong \u2192 claude-opus(?: at strong)?; scout fast \u2192 claude-opus at strong; lookup fast \u2192 claude-opus at strong; vision strong \u2192 claude-opus/.test(text), 'status says the roster and the model each role and tier in use maps to', text);
  ok(/Waiting on you:[\s\S]*no model in your settings serves builder at frontier or above: claude-opus, at strong, runs instead/.test(text) && !/no model roster in your settings/.test(text), 'status lists each gap as waiting on the human', text);
  ok(/Overrides in force: AEP_HOME moves the home; a roster of 1 model, from your settings/.test(text), 'status lists every override in force', text);
  const homeBoard = json(node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['status', '--json'], { cwd: repo, env }).stdout)?.boards?.[0];
  const builderMap = homeBoard?.models?.mapping?.find((item) => item.role === 'builder');
  eq([homeBoard?.home?.path, homeBoard?.home?.from, homeBoard?.models?.default_tier, builderMap?.model, builderMap?.ran_tier, homeBoard?.project?.cap], [home, 'AEP_HOME', 'frontier', 'claude-opus', 'strong', 'medium'], 'status --json carries the home, the project\'s settings and the mapping');

  // route picks one agent's model: blueprint, caps, mask, then the runtime.
  const route = (...args) => node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['route', 'hard-thing', ...args], { cwd: repo, env });
  const reviewer = json(route('--role', 'reviewer', '--log').stdout);
  ok(reviewer?.model?.id === 'claude-opus' && reviewer?.tier === 'strong' && reviewer?.level === 'medium' && /reviewer: claude-opus \(claude\), tier strong, level medium/.test(reviewer?.summary ?? ''), 'route gives a reviewer its tier, its level lowered to the cap, and the roster\'s model', reviewer);
  ok(reviewer?.logged && /scratch/.test(reviewer.logged) && read(reviewer.logged).includes('reviewer: claude-opus'), 'route --log appends the pick to the effort\'s local log', reviewer);
  eq(json(route('--role', 'reviewer', '--tier', 'fast').stdout)?.tier, 'strong', 'a parent never sets a reviewer below its blueprint');
  const scout = json(route('--role', 'scout').stdout);
  ok(scout?.tier === 'strong' && /no model in your settings serves scout at fast: claude-opus, the nearest stronger, runs/.test(scout?.summary ?? ''), 'a tier the roster lacks runs the nearest stronger model, and says so', scout);
  const pushed = json(route('--level', 'max').stdout);
  ok(pushed?.level === 'medium' && pushed?.notes?.some((note) => /level max is above the cap, medium/.test(note)), 'a builder\'s level above the cap runs at the cap and asks for a raise', pushed);
  ok(route('--role', 'Big').code !== 0 && route('--level', 'banana').code !== 0, 'route refuses a role that is not a role word, and a level that is not a level');
  ok(json(route('--role', 'scout', '--level', 'max').stdout)?.notes?.some((note) => /a scout runs at its blueprint's level, so --level max is not used/.test(note)), 'a level given for a fixed role is said to be unused');
  fs.rmSync(path.dirname(reviewer.logged), { recursive: true, force: true });
  profile(HUMAN_ROSTER.replace('effort-cap: high', 'effort-cap: max'));
  const astraOff = json(route('--role', '3d', '--when', 'role is 3d or art').stdout);
  ok(astraOff?.model?.id === 'claude-opus-5-5' && astraOff?.unreachable === 'gpt-6-3-astra' && astraOff?.level === 'medium' && /fell back from gpt-6-3-astra \(not reachable \(not named by AEP_REACH\)\) to the default, claude-opus-5-5/.test(astraOff?.summary ?? '') && astraOff?.logged && read(astraOff.logged).includes('fell back from gpt-6-3-astra'), 'route runs an unreachable model\'s job on the default, says so and logs it (the project cap holds the level)', astraOff);
  fs.rmSync(path.dirname(astraOff.logged), { recursive: true, force: true });
  const failedOn = json(route('--role', '3d', '--when', 'role is 3d or art', '--reach', 'claude,openai', '--failed', 'gpt-6-3-astra').stdout);
  ok(failedOn?.model?.id === 'claude-opus-5-5' && /its launch failed on access or billing/.test(failedOn?.fell_back?.why ?? '') && failedOn?.logged, 'route --failed sets aside a model whose launch failed, runs the fallback, and logs it', failedOn);
  fs.rmSync(path.dirname(failedOn.logged), { recursive: true, force: true });
  const astraOn = json(route('--role', '3d', '--when', 'role is 3d or art', '--reach', 'claude,openai').stdout);
  eq([astraOn?.model?.id, astraOn?.trigger, astraOn?.reach], ['gpt-6-3-astra', 'role is 3d or art', '--reach'], 'with the provider reachable, the trigger runs the rare model and records it');
  const escalated = json(route('--role', 'scout', '--escalate', 'the scout hedged twice').stdout);
  ok(escalated?.tier === 'strong' && escalated?.model?.id === 'claude-opus-5-5' && escalated?.escalated?.by === 'model' && escalated?.logged && read(escalated.logged).includes('escalated from claude-sonnet-5-5 at medium: the scout hedged twice') && escalated.notes.some((note) => /routing bug/.test(note)), 'route --escalate redoes the work on a stronger model and logs it as a routing bug', escalated);
  fs.rmSync(path.dirname(escalated.logged), { recursive: true, force: true });
  ok(json(route('--tier', 'fast').stdout)?.notes?.some((note) => /a builder runs on balanced or above, so --tier fast is not used/.test(note)), 'a parent cannot set a builder to fast');
  const topped = json(route('--tier', 'frontier', '--escalate', 'failed again').stdout);
  ok(topped?.tier === 'frontier' && topped?.topped === true && !topped?.escalated && topped?.notes?.some((note) => /nothing stronger is left for builder than claude-fable-5-2 at medium: failed again/.test(note)) && !/escalated from/.test(read(topped.logged)), 'escalating at the top model and the cap says nothing stronger is left, and logs no escalation', topped);
  fs.rmSync(path.dirname(topped.logged), { recursive: true, force: true });
  profile('---\nmodels:\n  - id: claude-opus\n    tier: strong\n---\n');
  const roofed = json(route('--role', 'ui', '--escalate', 'failed again').stdout);
  profile(HUMAN_ROSTER.replace('effort-cap: high', 'effort-cap: max'));
  ok(roofed?.tier === 'strong' && roofed?.topped === true && !roofed?.escalated && roofed?.notes?.some((note) => /nothing stronger is left for ui than claude-opus at medium: failed again/.test(note)), 'escalating where the roster has nothing stronger for the role says so, not that it went up', roofed?.notes);
  fs.rmSync(path.dirname(roofed.logged), { recursive: true, force: true });
  const mapped = node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['status'], { cwd: repo, env }).stdout;
  ok(/role 3d, art prefers gpt-6-3-astra, which is not reachable here: claude-opus-5-5 runs instead/.test(mapped) && /gpt-6-3-astra \(openai\): strong, 3d\/art, rare, not reachable/.test(mapped), 'status names a role whose preferred model is not reachable, and marks it in the roster', mapped);
  const hookMapped = json(node(path.join(HOOKS, 'session.mjs'), [], { cwd: repo, env, input: JSON.stringify({ cwd: repo }) }).stdout)?.hookSpecificOutput?.additionalContext ?? '';
  ok(/models: role 3d, art prefers gpt-6-3-astra, which is not reachable here/.test(hookMapped), 'the session hook names it too, once a session', hookMapped);
  ok(/names no provider/.test(hookMapped) && /fills balanced/.test(hookMapped), 'the session hook reports what the roster gets wrong: a missing provider, a tier left empty', hookMapped);

  // Words the human learns are kept on the side: one private file, never in the way.
  const wordHome = tempDir('effort-words');
  const word = (args, wordEnv = { ...ENV, AEP_HOME: wordHome }) => node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['word', ...args], { cwd: repo, env: wordEnv });
  const first = word(['idempotence', 'doing it twice changes nothing more', '--source', 'https://en.wikipedia.org/wiki/Idempotence']);
  const wordAgain = word(['Idempotence', 'said again']);
  const words = read(path.join(wordHome, 'words.md'));
  ok(first.code === 0 && wordAgain.code === 0 && words.split('\n').filter((line) => line.startsWith('- ')).length === 1 && new RegExp(`- \\d{4}-\\d{2}-\\d{2} \u00b7 idempotence \u00b7 doing it twice changes nothing more \u00b7 ${path.basename(repo)} \u00b7 https://en.wikipedia.org/wiki/Idempotence`).test(words) && /already in/.test(json(wordAgain.stdout)?.summary ?? ''), 'aep word appends one line a term, with the date, project and source, and leaves a term already there', words);
  const blocked = tempDir('effort-words-blocked');
  write(blocked, 'words.md/x', 'a folder where the file would be');
  const quiet = word(['latency', 'the wait'], { ...ENV, AEP_HOME: blocked });
  ok(quiet.code === 0 && /nothing recorded/.test(json(quiet.stdout)?.summary ?? '') && word([]).code === 0, 'aep word never fails, even when the file cannot be written or nothing is given', quiet);
  draft(repo, 'mid-thing', ['done'], 'effort: high\n');
  const midOpen = opener('mid-thing');
  ok(midOpen.code === 0 && (json(midOpen.stdout)?.warnings ?? []).some((line) => /mid-thing asks for effort: high, above the cap, medium \(project\)/.test(line)), 'open starts a spec above the project\'s cap at it, and says to ask', midOpen);
  git(repo, 'rm', '-q', '.aep/rules/agents.md');
  git(repo, 'commit', '-q', '-m', 'no agents rule');
  profile(HUMAN_ROSTER.replace('effort-cap: high', 'effort-cap: max'));
  const lifted3d = json(node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['route', 'easy-thing', '--role', '3d', '--when', 'role is 3d or art'], { cwd: repo, env }).stdout);
  ok(lifted3d?.level === 'medium' && !lifted3d?.notes?.some((note) => /a level higher/.test(note)) && (lifted3d?.summary.match(/not reachable/g) ?? []).length === 1, 'on the default in place of an unreachable model, the job runs at the role\'s level, and says so once', lifted3d);
  fs.rmSync(path.dirname(lifted3d.logged), { recursive: true, force: true });
  profile('---\nmodels:\n  - id: claude-opus-5-5\n    tier: strong\n    default: true\n  - id: gpt-ui\n    provider: openai\n    tier: strong\n    roles: [3d, art]\n  - id: gpt-3d\n    provider: openai\n    tier: strong\n    roles: [3d]\n---\n');
  draft(repo, 'paint-thing', ['done'], 'effort: medium\nrole: 3d\n');
  opener('paint-thing');
  const once = node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['status'], { cwd: repo, env }).stdout;
  ok((once.match(/prefers gpt-ui/g) ?? []).length === 1 && /role 3d, art prefers gpt-ui, which is not reachable here: claude-opus-5-5 runs instead/.test(once) && !/prefers gpt-3d/.test(once), 'each role is named once, with the model it would pick: a role the open effort uses keeps its siblings, and a model no role picks is not named', once);
  profile('# Profile\n\nNo cap set.\n');

  // The session hook says it too.
  const said = json(node(path.join(HOOKS, 'session.mjs'), [], { cwd: repo, env, input: JSON.stringify({ cwd: repo }) }).stdout)?.hookSpecificOutput?.additionalContext ?? '';
  ok(/efforts are capped at high/.test(said) && /effort high, above its cap, medium: it runs at medium until the human raises the cap/.test(said) && /easy-thing[^\n]*effort medium(?!,)/.test(said), 'the session hook says the cap, each effort\'s level, and which wait above their cap', said);
  ok(said.indexOf('efforts are capped at') < said.indexOf('Open work:'), 'the session hook says the cap ahead of the efforts, where a long board cannot cut it', said);
  ok(/Models, from your roster: none in your settings/.test(said) && /aep\.mjs route <effort> --role <role> --log/.test(said) && /models: no model roster in your settings: propose one with \/aep:manage/.test(said), 'the session hook says the roster, how to route each agent, and asks for a roster when there is none', said);
  profile('---\nmodels:\n  - id: claude-opus\n    tier: strong\n---\n');
  const saidGap = json(node(path.join(HOOKS, 'session.mjs'), [], { cwd: repo, env, input: JSON.stringify({ cwd: repo }) }).stdout)?.hookSpecificOutput?.additionalContext ?? '';
  ok(/models: no model in your settings serves scout at fast: claude-opus, the nearest stronger, runs/.test(saidGap) && !/no model roster/.test(saidGap) && /Models in use: [^\n]*scout fast \u2192 claude-opus at strong/.test(saidGap), 'the session hook shows the mapping and names each gap in the roster', saidGap);
  profile('# Profile\n\nNo cap set.\n');

  // install and upgrade say it.
  const fresh = makeRepo('effort-install');
  const installed = node(path.join(SCRIPTS, 'install.mjs'), ['--into', fresh], { env });
  ok(/efforts are capped at high/.test(installed.stdout), 'install says efforts are capped at high', installed.stdout.slice(-600));
  profile('---\neffort-cap: medium\n---\n');
  const upgraded = node(path.join(SCRIPTS, 'install.mjs'), ['--into', fresh, '--update'], { env });
  ok(/efforts are capped at medium \(set in your settings\)/.test(upgraded.stdout), 'an upgrade says the cap the profile set', upgraded.stdout.slice(-600));

  // An upgrade names the parts of a global instructions file AEP now carries,
  // and never the human's own.
  const globalText = ['# Global', '', 'A project\'s own instructions outrank this file.', '', 'Prefer tabs.', '', '## AEP', '', 'Offer /aep:install once.', '', '## Sub-agent model', '', 'Every sub-agent runs on Opus: pass model: "opus".', '', '## Mine', '', 'Keep commits small.', ''].join('\n');
  eq(contract.carriedLines(globalText).map((part) => [part.lines, part.heading]), [['3', 'Global'], ['9', 'AEP'], ['13', 'Sub-agent model']], 'carriedLines finds the precedence line, the layout offer and the model rule, and nothing of the human\'s');
  eq(contract.carriedLines('## Shipping\n\nclaude plugin update aep@aep-marketplace\n\n## Memory\n\nWrite to ~/.aep/profile.md, never the memory directory.\n').map((part) => part.heading), ['Shipping'], 'it knows the shipping section too, and leaves a pointer to ~/.aep/, which a runtime with no hook needs');
  eq(contract.carriedLines('# Global\n\n- A project\'s own instructions\n  outrank this file.\n- Prefer tabs.\n').map((part) => part.lines), ['3-4'], 'a wrapped item is named whole');
  eq(contract.carriedLines('# Global\n\nBe brief, and never force push. A project\'s own instructions outrank this file.\n\n## Repositories\n\n- never commit on a Friday\n- run /aep:manage now and then\n\n# Deploying\n\nNever deploy without asking me.\n\n```\nclaude plugin update aep@aep-marketplace\nmake deploy\n```\n').map((part) => part.lines), ['3', '8', '15'], 'only the paragraph, item or fenced line that says it is named');
  eq(contract.carriedLines('## Testing\n\nRun the tests before you push.\n\n## Git\n\nKeep commits small; opus or not, say why.\n\n## Models\n\nPrefer the model the task needs.\n'), [], 'the human\'s own sections that only mention a model or AEP\'s words are never named');
  const userHome = tempDir('effort-user-home');
  write(userHome, '.claude/CLAUDE.md', globalText);
  const userEnv = { ...env, HOME: userHome, USERPROFILE: userHome };
  const named = node(path.join(SCRIPTS, 'install.mjs'), ['--into', fresh, '--update'], { env: userEnv });
  ok(named.stdout.includes(`${path.join(userHome, '.claude', 'CLAUDE.md')} (Claude Code) may repeat what AEP now carries. These lines are yours, and nothing removes them:`) && /line 3 \(Global\): which instructions win/.test(named.stdout) && /line 9 \(AEP\): which layout a repository has/.test(named.stdout) && /line 13 \(Sub-agent model\): the model agents run on: the model roster \(models:\) in ~\/\.aep\/settings\.md/.test(named.stdout) && !/Mine/.test(named.stdout), 'an upgrade names each part of the global file AEP carries, and where it lives now', named.stdout.slice(-1500));
  ok(!/may repeat what AEP now/.test(node(path.join(SCRIPTS, 'install.mjs'), ['--into', makeRepo('effort-install-global')], { env: userEnv }).stdout), 'a fresh install says nothing of the global file');

  // A spec saved with a byte-order mark and an empty frontmatter is stamped
  // inside its frontmatter, and its level still reads.
  write(repo, '.aep/scratch/marked/spec.md', '\uFEFF---\n---\n\n# Outcome\n\nMarked.\n\n# Checks\n\n- [ ] one\n');
  const marked = json(node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['open', 'marked'], { cwd: repo, env }).stdout);
  const stamped = marked?.surface ? read(path.join(marked.surface, '.aep', 'efforts', marked.effort, 'spec.md')) : '';
  ok(/^\uFEFF---\nstatus: accepted\n---\n\n# Outcome/.test(stamped), 'open stamps status inside an empty frontmatter, keeping the byte-order mark', JSON.stringify(stamped.slice(0, 60)));

  // The Claude Code plugin carries the fixed levels; a builder inherits its effort's.
  const agentFields = (name) => contract.readArtifact(path.join(SRC, 'adapters', 'claude', 'agents', `${name}.md`)).fields;
  eq([agentFields('reviewer').effort, agentFields('eye').effort, agentFields('scout').effort, agentFields('lookup').effort, agentFields('builder').effort], ['high', 'medium', 'medium', 'medium', undefined], 'the plugin\'s reviewer runs at high, its eye, scout and lookup at medium, its builder at its effort\'s level');

  // The shipped text carries the table, the mapping, the cap and the credits.
  const levels = read(path.join(SRC, 'skills', 'effort', 'levels.md'));
  for (const row of ['designing or building a system', 'tuning a model', 'migrating data', 'a bug whose cause is unknown', 'tooling, CI, docs, polish']) ok(levels.includes(row), `the levels page's default table names "${row}"`);
  const runtimes = read(path.join(SRC, 'skills', 'effort', 'runtimes.md'));
  for (const tool of ['Claude Code, a session', 'Claude Code, a sub-agent', 'T3 Code, a thread', 'T3 Code, another provider', 'Codex', '| none |']) ok(runtimes.includes(tool), `the runtimes page maps the scale and the tiers to ${tool}`);
  ok(/this is that\s+instruction: on every dispatch of an\s+AEP agent, pass `effort` at its level, lowered to the cap[\s\S]{0,60}and `model` as `aep route` picked it/.test(runtimes), 'the runtimes page is the explicit instruction Claude Code\'s Agent tool needs, for level and model');
  ok(/## A visual in the chat/.test(runtimes) && /never text instead\. Without any\s+render, the text bars carry it/.test(runtimes) && /`path` in a full-access thread, else as `html`, from `--html`/.test(runtimes) && /`\[\[skills\/catchup\/timers\]\]` name one runtime's tools/.test(runtimes) && /beat at the start of a turn when `aep status` says one is overdue/.test(read(path.join(SRC, 'skills', 'catchup', 'timers.md'))) && /`watch_pull_request`/.test(runtimes), 'the runtimes page holds the visual, the timer and the checks wait, each with its fallback');
  ok(!/t3_thread|Agent tool/.test(levels) && /`\[\[skills\/effort\/runtimes\]\]` says how each tool sets a level and a model/.test(levels), 'the levels page names no tool and points to the runtimes page');
  ok(/\| the work \| level \| tier \|/i.test(levels) && /a builder at its effort's, a reviewer at high on\s+strong and never below the builder it reviews, an eye or the vision thread at medium\s+on strong, a scout or a lookup at medium on fast/.test(levels) && /Fast and balanced never review or\s+design/.test(levels), 'the levels page gives each kind of work a level and a tier, and each role its blueprint');
  ok(/its role's blueprint, then the caps, then the\s+roster's mask \(`aep route`, which picks the model and logs it\), then the\s+runtime/.test(levels), 'the levels page launches every agent in one order: blueprint, caps, mask, runtime');
  const models = read(path.join(SRC, 'skills', 'learn', 'models.md'));
  ok(/\| level \|/.test(models) && /\| tier \| `model:` `fast`, `balanced`, `strong`, `frontier` \|/.test(models) && /an open vocabulary/.test(models) && /No model or provider name goes in a shared file/.test(models), 'the models page documents the shared vocabulary, open for roles');
  ok(/\| reviewer \| strong, and never below the builder it reviews \| high \| strong \|/.test(models) && /\| mechanical \| fast \| medium \| fast \|/.test(models) && /`\.aep\/scratch\/<effort>\/log\.md`/.test(models) && /write it only on their yes/.test(models) && /Mark which models are\s+reachable now/.test(models) && /name the sources/.test(models), 'the models page documents the blueprints and their minimums, the local log, and a confirmed roster marked for reach and sourced');
  ok(/## No compromise from the model/.test(models) && /A model choice must never be the cause of a failure/.test(models) && /cost\s+comes second/.test(models) && /--escalate/.test(models) && /routing bug/.test(models), 'the models page says why no model choice may cause a failure, and how work escalates');
  const rosterPage = read(path.join(SRC, 'skills', 'learn', 'roster.md'));
  const example = /```yaml\r?\n([\s\S]*?)```/.exec(rosterPage.replace(/\r\n/g, "\n"))?.[1] ?? '';
  const parsedExample = contract.parseFrontmatterBlock(example);
  eq([parsedExample.errors, parsedExample.fields.models?.map((entry) => entry.id), parsedExample.fields.default], [[], ['claude-sonnet-5-6', 'claude-opus-5-6', 'gpt-6-3-astra'], { model: { id: 'claude-opus-5-6', level: 'medium' }, floor: { tier: 'balanced' }, cap: { level: 'max' } }], 'the roster page\'s worked example parses');
  ok(ROSTER_580.includes(example.trim()), 'the worked example and the test fixture are the same roster, verbatim');
  const routingPage = read(path.join(SRC, 'skills', 'learn', 'routing.md'));
  ok(/`--avoid <model>`/.test(routingPage) && /fresh context/.test(routingPage) && /usable\s+plan/.test(routingPage) && /--failed <model>/.test(routingPage) && /--when/.test(routingPage) && /`default\.model`/.test(routingPage) && /never kept/.test(routingPage), 'the routing page documents gates, the second round, reachability and the fallback order');
  ok(/the project can lower it in\s+`\.aep\/settings\.md`/.test(levels) && /`~\/\.aep\/settings\.md`, which alone raises it/.test(levels), 'the levels page lets a project lower the cap and only the human\'s own settings raise it');
  ok(/Efforts are capped at high/.test(levels) && /The cap never stops work/.test(levels) && /keep\s+working at the cap and ask the human to raise it/.test(levels) && /Never pause on the answer/.test(levels) && /within the cap,\s+without\s+asking/.test(levels) && /under `# Decisions` when you change it/.test(levels) && /return\s+to the spec's level/.test(levels), 'the levels page states the cap, that it never stops work, and the recorded change and return');
  const protocolText = read(path.join(SRC, 'protocol.md')).replace(/\s+/g, ' ');
  ok(/runs at the cap, asks to raise it, and never waits/.test(protocolText) && !/more reasoning effort than the cap/.test(protocolText), 'the protocol never stops for the cap: work above it runs at it and asks');
  const sharpen = read(path.join(SRC, 'skills', 'effort', 'sharpen.md'));
  ok(/top professional/.test(sharpen) && /least processed source/.test(sharpen) && /methods and tools/.test(sharpen) && /other than you or the human/.test(sharpen) && /`# Checks`/.test(sharpen), 'sharpen asks the four questions, and the last shapes the checks');
  const reframe = read(path.join(SRC, 'skills', 'reframe.md'));
  ok(/8 to 12 terms, ordered/.test(reframe) && /Neighbouring fields/.test(reframe) && /What was missed/.test(reframe) && /Open every link/.test(reframe) && /only on their\s+yes/.test(reframe), 'reframe ranks terms, confirms links, borrows fields, names the missed, and rewrites only on a yes');
  const effortSkill = read(path.join(SRC, 'skills', 'effort.md'));
  ok(effortSkill.includes('[[skills/effort/sharpen]]') && effortSkill.includes('[[skills/effort/levels]]'), 'the effort skill sharpens and sets the level when it drafts');
  const visionSkill = read(path.join(SRC, 'skills', 'vision.md'));
  ok(visionSkill.includes('[[skills/effort/sharpen]]') && /`effort:` \(`\[\[skills\/effort\/levels\]\]`\)/.test(visionSkill) && /aep launch/.test(visionSkill) && /`\/aep:reframe` once/.test(visionSkill), 'the vision skill sharpens drafts, fills effort:, launches at the level and offers reframe');
  const running = read(path.join(SRC, 'skills', 'vision', 'running.md'));
  ok(/`product: vision`/.test(running) && /one thing more/.test(running) && /Each costly step runs once/.test(running) && !/both\s+rounds/.test(running) && /## The heartbeat/.test(running) && /every 30 minutes or as `heartbeat:` in `\.aep\/settings\.local\.md` says/.test(running) && running.includes('[[skills/catchup]]') && /Relay what landed/.test(running) && /Launch what became ready/.test(running), 'the running page carries product calls, the extra, costly steps and the heartbeat');
  const timers = read(path.join(SRC, 'skills', 'catchup', 'timers.md'));
  ok(/schedule: \{ type: "interval", everyMs: <ms> \}/.test(timers) && /`bindToCurrentThread: true`/.test(timers) && /`\/loop <interval> <message>`/.test(timers) && /`aep catchup <vision or effort> --timer`/.test(timers) && /\| Codex, and any other \| none/.test(timers), 'the timers page says how each runtime arms the heartbeat, and what to do with none');
  for (const page of ['t3code', 'claude-code']) ok(read(path.join(SRC, 'skills', 'vision', `${page}.md`)).includes('[[skills/catchup/timers]]'), `vision/${page}.md leads to it`);
  for (const tool of ['T3 Code', 'Claude Code, open', 'Claude Code, `claude -p`', 'Codex alone']) ok(timers.includes(`| ${tool} |`), `the timers page says how ${tool} carries on after a usage limit`);
  const naming = read(path.join(SRC, 'skills', 'effort', 'runtimes.md'));
  ok(/## A thread's name/.test(naming) && /never for a step or a\s+state/.test(runtimes) && ['T3 Code', 'Claude Code', 'Codex'].every((tool) => new RegExp(`## A thread's name[\\s\\S]*\\| ${tool} \\|[\\s\\S]*## A visual`).test(naming)), 'the runtimes page says how each tool names a thread');
  ok(/give your thread its `name`/.test(effortSkill), 'an effort names its thread as aep does');
  const specTemplate = read(path.join(SRC, 'templates', 'spec.template.md'));
  ok(/^# model: strong\s+# optional: balanced, strong or frontier, a tier and never a model/m.test(specTemplate) && /^# role: /m.test(specTemplate) && /^# build: /m.test(specTemplate), 'the spec template offers model:, a tier, role: and build:');
  ok(/^effort: medium\s+#/m.test(specTemplate) && /^# Proposed$/m.test(specTemplate) && /creative freedom/.test(specTemplate), 'the spec template carries effort:, creative freedom, and a proposed extra');
  ok(/^product: human\s+#/m.test(read(path.join(SRC, 'templates', 'vision.template.md'))) && /^# cap: \{ level: medium \}/m.test(read(path.join(SRC, 'templates', 'vision.template.md'))), 'the vision template carries product: and cap:');
  const reviewSkill = read(path.join(SRC, 'skills', 'review.md'));
  ok(/## 4\. A second round over the fixes/.test(reviewSkill), 'review keeps a second round over the fixes');
  ok(/The budget is two rounds per build: `aep review` refuses a third/.test(reviewSkill) && /never renew it/.test(reviewSkill) && /A spec\s+change \(outcome,\s+constraint or check\) after the build's review started/.test(reviewSkill) && /`build:` by one/.test(reviewSkill) && /One before then joins the build/.test(reviewSkill), 'the review budget is two rounds, only a spec change after review started resets it, and one before then joins the build');
});

section('practice', () => {
  // What the text has to say for the scripts and limits around it to be used.
  const src = (rel) => read(path.join(SRC, ...rel.split('/'))).replace(/\s+/g, ' ');
  const says = [
    ['skills/review.md', /\| docs, copy or settings whose every check a machine ran \| none;/, 'review asks no round of a machine-checked docs change'],
    ['skills/review.md', /\| any other change \| one round \|/, 'one round of any other change'],
    ['skills/review.md', /fix for an Important finding, or it touches what `rules\/review\.md` calls risky \| a second round/, 'and a second only after an Important fix or on a risky path'],
    ['skills/review.md', /at most five Nits/, 'the review skill caps Nits at five'],
    ['agents/reviewer.md', /five Nits/, 'and so does the reviewer'],
    ['agents/reviewer.md', /weakened/, 'the reviewer looks for a test weakened to pass'],
    ['skills/effort.md', /write that test first/, 'the effort skill writes a check\'s test first'],
    ['skills/effort.md', /`aep gate <effort>`/, 'and names the gate'],
    ['skills/effort/verify.md', /seen? (it )?fail|watch it fail|see it fail/, 'a test is seen to fail before the code'],
    ['skills/install.md', /`gate:`/, 'install sets the gate'],
    ['skills/repo.md', /adapters\.mjs --guardrails <repository>/, '/aep:repo offers the guardrails'],
    ['skills/manage.md', /\[\[skills\/manage\/audit\]\]/, '/aep:manage reaches the audit page'],
    ['skills/manage/audit.md', /\| shows up when a command runs \| `gate:`[^|]*\| \| cannot be taken back, even once \| a deny rule or a hook/, 'the audit sorts each hard rule by the tool that holds it'],
    ['seed/settings.md', /gate: ""/, 'the seeded settings have no gate until someone names one'],
    ['skills/vision/claude-code.md', /passes no permission mode/, 'a session AEP starts is given no permission mode of its own'],
    ['skills/vision/claude-code.md', /notify_when_idle/, 'and says when it stops, so no timer is armed'],
    ['skills/vision/claude-projects.md', /End your report with those lines, as they stand/, 'in a Claude project the project starts what the report names'],
    ['skills/vision/orchestrating.md', /One session runs a vision at a time/, 'a vision is run from one place'],
  ];
  for (const [rel, pattern, what] of says) ok(pattern.test(src(rel)), `${what} (${rel})`);
  for (const rel of ['seed/AGENTS.md', 'seed/contexts/repository.md', 'templates/agents.template.md', 'templates/context.template.md']) {
    ok(!/\| (Directory|Path) \|/.test(src(rel)), `${rel} asks for no tour of the folders`);
  }
});

section('woven', async () => {
  // The working habits are in the pages the loop reads, not in a page of their own.
  const src = (rel) => read(path.join(SRC, ...rel.split('/')));
  // AEP is its own text: it credits no other collection of prompts, because it takes none.
  const other = new RegExp(['pst', 'ack|lauren ', 'tan|`princ', 'iple-'].join(''), 'i');
  const own = [...listFiles(SRC, (f) => /\.(md|mjs|json|yml)$/.test(f)).map((rel) => path.join(SRC, rel)), ...['README.md', 'INSTALL.md', 'AGENTS.md', 'CONTRIBUTING.md', 'CHANGELOG.md', 'specs.md'].map((rel) => path.join(REPO, rel))];
  eq(own.filter((file) => other.test(read(file))).map((file) => path.relative(REPO, file)), [], `no shipped file or document names another project's prompts (${own.length} files)`);
  const verifyPage = src('skills/effort/verify.md');
  ok(/## Explain the number/.test(verifyPage) && /Name what limits it/.test(verifyPage) && /give the spread/.test(verifyPage), 'the verify page explains the number');
  ok(/## Attack the premise/.test(verifyPage) && /two fixes have failed/.test(verifyPage), 'the verify page attacks the premise after two failed fixes');
  ok(/\[\[templates\/drive\.template\]\]/.test(verifyPage) && /set `verified:` to the value\s+`aep check` prints/.test(verifyPage), 'the verify page writes and keeps the drive page');
  const effortSkill = src('skills/effort.md');
  ok(effortSkill.includes('[[skills/effort/verify]]') && /`product\.md` if there is one/.test(effortSkill) && /`New word:`/.test(effortSkill), 'the effort skill verifies through the verify page, reads product.md, and reports new words');
  const drive = src('templates/drive.template.md');
  for (const part of ['## Launch', '## Doctor', '## Drive', '## Evidence', '## Cleanup', '## Features', 'paths:', 'verified:']) ok(drive.includes(part), `the drive template carries ${part}`);
  const product = src('templates/product.template.md');
  ok(/optional/.test(product) && /design document\s+minified to its stable core/.test(product) && /about a\s+page/.test(product) && ['# Product', '# Pillars', '# Core rules', '# Non-goals', '# Look and feel'].every((heading) => product.includes(`\n${heading}\n`)) && /visions link it/.test(product), 'the product template is the design document minified to its stable core, above the visions');
  ok(/Changes to this page are rare and the human's call: an agent proposes one in\s+its report and never edits the page itself/.test(product) && /it belongs in the design document or a spec, linked from here/.test(product), 'the product page is the human\'s to change, and detail that changes often stays out of it');
  ok(/# Look and feel/.test(product) && /`# Look and feel` of `\.aep\/product\.md`/.test(src('skills/effort/ui.md')) && /`# Look and feel` of `\.aep\/product\.md`/.test(src('agents/reviewer.md')), 'the product\'s look and feel is read before UI work and held to in review');
  ok(/The kit belongs to the project,\s+not to a vision/.test(src('skills/vision/iteration.md')) && /start no new kit/.test(src('skills/vision/iteration.md')) && /one for the\s+whole project/.test(src('skills/vision/iteration.md')), 'one iteration kit and one drive page per project, grown by efforts');
  ok(/\[the product\]\(\.\.\/product\.md\)/.test(src('templates/vision.template.md')), 'a vision links the product page');
  ok(/Draft `\.aep\/product\.md`/.test(src('skills/install.md')) && /Distill a design document's core and link it for the\s+detail; do not copy it/.test(src('skills/install.md')) && /only on\s+their yes/.test(src('skills/install.md')), 'install drafts the product page for the human to confirm');
  ok(/Show a new product page or roster in full, and each change to\s+words outside `\.aep\/` [^)]*\) as\s+a `diff` block, old to new/.test(src('skills/manage/upgrade.md')), 'the upgrade shows a product page in full, and a change to anyone else\'s words as a diff, before either is written');
  const iteration = src('skills/vision/iteration.md');
  for (const kind of ['| game |', '| web |', '| CLI |']) ok(iteration.includes(kind), `the iteration kit has a row for ${kind}`);
  ok(/time forward and rewind/.test(iteration) && /tune values live/.test(iteration) && /viewer for AI decisions and the log/.test(iteration) && /seed data/.test(iteration) && /replays/.test(iteration), 'the iteration kit names the game, web and CLI tools');
  ok(['| unit |', '| automated |', '| agent |'].every((kind) => iteration.includes(kind)) && /`--instance <n>`, gives a run its own port, data directory,\s+account and log/.test(iteration) && /headless/.test(iteration) && /two instances together/.test(iteration) && /an exit code that means pass or fail \| the default/.test(iteration) && /\| MCP server \| a live program holds the state/.test(iteration) && /a line in `\.aep\/settings\.md`/.test(iteration), 'and tells the kinds of test apart, runs many at once, and takes the interface the project prefers');
  ok(/gives a run its own port, data and account/.test(drive) && /the interface this project\s+prefers/.test(drive) && src('skills/effort/verify.md').includes('[[skills/vision/iteration]]'), 'the drive page says how several run at once and through what, and verifying leads to the kit');
  const services = src('skills/effort/services.md');
  const manual = src('templates/service.template.md');
  ok(/No page, or a page with no limit\? Do not call the service\./.test(services) && /ask the human once/.test(services) && /never its\s+value/.test(services) && /shared by every worktree, and refuses past the limit/.test(services) && /Never raise the limit yourself/.test(services) && /`# Needs you`/.test(services), 'no test calls an outside service without a manual that holds the human\'s limit');
  ok(['The human\'s limit', 'The service\'s quota', 'What a call costs', 'Never from a test', '## Test without it'].every((part) => manual.includes(part)) && [src('skills/effort/verify.md'), iteration].every((text) => text.includes('[[skills/effort/services]]')), 'the manual asks for each of them, and verifying and the kit lead to the page');
  const visionSkill = src('skills/vision.md');
  ok(visionSkill.includes('[[skills/vision/iteration]]') && /\[\[skills\/vision\/running\]\]/.test(visionSkill) && /## The board/.test(read(path.join(SRC, 'skills', 'vision', 'running.md'))) && /run `\/aep:reframe` once/.test(visionSkill), 'the vision proposes the kit, leads to the board, and reframes once by itself');
  const running = src('skills/vision/running.md');
  ok(/## The board/.test(running) && /aep\.mjs board/.test(running) && /`\.aep\/board\.mjs`/.test(running), 'the running page rebuilds the board after every merge');
  const catchup = src('skills/catchup.md');
  ok(/so one reply settles it/.test(catchup) && /only reads and reports/.test(catchup) && /Never write your own HTML/.test(catchup) && /Never state a\s+percentage nobody measured/.test(catchup), 'the catch-up asks for decisions one reply settles, and only reads when the human asks');
  ok(/a vision wakes the efforts it launched, an effort only itself/.test(catchup) && /the human did not stop it/.test(catchup) && /Never\s+move it to another provider/.test(catchup), 'the catch-up page says whom a beat may wake');
  ok(/runs by itself once for every new vision/.test(src('skills/reframe.md')), 'reframe runs once for a new vision without being asked');
  const write = src('skills/write.md');
  ok(/## A new word/.test(write) && /one `New word: <term>/.test(write) && /never required/.test(write) && /`~\/\.aep\/words\.md`, which\s+nothing reads/.test(write), 'a report may carry one new word, never required, kept in a private file nothing reads');
  const visuals = src('skills/write/visuals.md');
  const patterns = src('skills/write/reports.md');
  const { KINDS } = await load(path.join(SCRIPTS, 'page.mjs'));
  const lineOf = (kind) => patterns.split('\n').find((line) => line.includes(`\`aep page ${kind}`)) ?? '';
  eq(Object.entries(KINDS).flatMap(([kind, fields]) => Object.entries(fields).filter(([key]) => key !== 'title').flatMap(([key, rule]) => [key, ...(rule && typeof rule === 'object' && !Array.isArray(rule) ? Object.keys(rule) : [])]).filter((key) => !lineOf(kind).includes(`\`${key}\``)).map((key) => `${kind}: ${key}`)), [], 'the reports page names every field each kind of report takes');
  ok(['🫀 Heartbeat', '👋 Catch-up', '✅ Landed', '✋ Needs you', '⛔ Blocked', '🧭 Plan', 'Explainer'].every((heading) => patterns.includes(heading)) && /A script draws them, as a page and as Markdown/.test(patterns) && /its part is left out/.test(patterns), 'each kind of report has its signature and is drawn by a script, a part with nothing to say left out');
  ok(['**One meaning, one look**', '**Position says what matters.**', '**Type ranks.**', 'less room inside a group than between two', '**A press earns its place.**', 'What can be pressed looks it, and nothing else does', '**Everything has its group.**', '**Before words, a sign, a colour, a bar or a place.**', '**A number stands alone**', '**A sketch before a paragraph**', '**A thing appears when it can be used**', '**Every word and ornament says something**', '**A redesign takes the old design out**'].every((rule) => src('skills/effort/ui.md').replace(/\s+/g, ' ').includes(rule)) && /Unless the project's own design system says otherwise/.test(src('skills/effort/ui.md').replace(/\s+/g, ' ')), 'a screen carries its meaning in its look: colour, position, type, space, what can be pressed');
  ok(write.includes('[[skills/write/reports]]') && /signature, not\s+decoration/.test(patterns) && patterns.includes('[[skills/catchup]]') && patterns.includes('[[skills/write/visuals]]'), 'the write skill points each report at its pattern, drawn in the one style');
  const flat = (rel) => src(rel).replace(/\s+/g, ' ');
  ok(/goes last, in the closed `AEP` fold the templates carry/.test(flat('skills/write.md')) && /last, the closed `AEP` fold that `aep fold <effort> --body <file>` writes from the spec, never by hand/.test(flat('skills/effort/tracker.md')) && /Land writes the closed `AEP` fold at its end from the spec each time it runs/.test(flat('skills/effort/landing.md')) && /spec's `review:`/.test(flat('skills/review.md')) && /its `AEP` fold names the vision file/.test(flat('skills/vision/orchestrating.md')), 'writing, the tracker, landing and the vision put agent detail last, in the closed AEP fold');
  ok(/maps the change's blast radius/.test(flat('skills/review.md')) && /proves it by running real code/.test(flat('skills/review.md')) && /## The blast radius/.test(src('agents/reviewer.md')) && /Argument is not proof/.test(flat('agents/reviewer.md')), 'the first review round maps the blast radius and proves its safety fact by running code');
  ok(/Fix the fault, not the place it surfaced/.test(flat('skills/effort/verify.md')) && /is a fix only for a legitimate state/.test(flat('skills/effort/verify.md')), 'a fix that did not hold is sent to the root cause, and a guard only for a legitimate state');
  ok(/Subtract before you add: remove the dead code and stale references the change touches/.test(flat('skills/effort.md')) && /an unrelated problem goes under `# Needs you`, unless their settings say fix it now/.test(flat('skills/effort.md')) && /unless the human's settings say to fix it now/.test(flat('skills/review.md')), 'building subtracts first, and keeps unrelated cleanup out unless the human wants it fixed now, in building and in review alike');
  ok(/write it before the code, run it, see it fail for the reason you expect, and commit it on its own/.test(flat('skills/effort/verify.md')) && /Change it only where the requirement was read wrong/.test(flat('skills/effort/verify.md')), 'a check that can be a test is one before the code, and is the yardstick after');
  ok(/Judge each test by two edits/.test(flat('skills/effort/verify.md')) && /it must fail; change only the internals/.test(flat('skills/effort/verify.md')), 'a test asserts behaviour: it fails when behaviour breaks and survives a refactor');
  ok(/A script or lifecycle step that changes state converges/.test(flat('skills/effort/helpers.md')) && /what happens if it runs twice/.test(flat('skills/effort/helpers.md')) && /does nothing twice/.test(flat('skills/catchup.md')), 'scripts, lifecycle steps and the heartbeat converge when run again');
  ok(/Short is not cryptic/.test(write) && /short and\s+straight to the point/.test(write) && write.includes('[[skills/write/visuals]]') && /with the key points in words beside it/.test(visuals) && /One visual a reply is the usual most/.test(visuals) && /Words first, with a picture where it saves reading/.test(visuals) && !/ASD-STE|Simplified Technical/.test(write) && /never a separate site/.test(visuals) && /Where the runtime can render one\s+\(`\[\[skills\/effort\/runtimes\]\]`\)/.test(visuals), 'reports are short and lead with an inline visual where the runtime renders one, its points still in words');
  ok(/Format a report as Markdown/.test(write) && /key words in bold/.test(write) && /a table for\s+a\s+comparison/.test(write) && /a fenced code block for a command, path or code/.test(write) && /marked in backticks: `product\.md`/.test(write) && /commit message stays plain text/.test(write), 'report text is Markdown: headings, bold key words, bullets, a table for a comparison; a commit message stays plain');
  ok(/`> \[!WARNING\]`/.test(write) && /`<details><summary>`/.test(write) && /renders neither, use plain bold/.test(write) && /secret is never shown, folded or not/.test(write) && /never its value/.test(write), 'a report calls out what matters, folds long or sensitive detail, falls back to bold, and never shows a secret');
  ok(/# One style for everything AEP shows/.test(visuals) && /plan, build, prove, review and land/.test(visuals) && /never an\s+estimate/.test(visuals) && /A colour always has its word/.test(visuals), 'the style page gives stages, amounts and colours their signs, and no bar to an estimate');
  const explain = flat('skills/explain.md');
  ok(/Read the source before you draw it/.test(explain) && /Without one, it is what was just said/.test(explain), 'what is explained is read first, and is the last thing said where none is named');
  ok(['**A short explanation**, two or three plain sentences', '**One drawing**, of the kind that fits the idea', '**A footnote**, one sentence', 'Seven are the most', '**A colour has one meaning**', '**It needs no key and no press.**', '**Reach for sketches first.**', 'never a limit', '| yes or no, one fact, a status, "done" | words alone |', '| one idea they did not know | one small drawing', 'A page is written once too: no draft, no preview, and nothing told again in words after it', 'the same blocks in Markdown'].every((part) => explain.includes(part)) && [flat('protocol.md'), write, visuals, patterns].every((text) => text.includes('[[skills/explain]]')), 'an idea is explained in a few sentences and drawn as fits it, with a footnote, in the one look, and the protocol says so');
  ok(/A picture stays a picture/.test(src('skills/effort/sharpen.md')) && /list where they do not match up before you build/.test(flat('skills/effort/sharpen.md')) && /what the request does not mark stays as it was/.test(flat('skills/effort/sharpen.md')) && /what they did not mark stays as it was/.test(flat('skills/effort/ui.md')), 'a picture is handed on as it is, sources that disagree are named, and what is not marked stays');
  ok(/Get a rough version working end to end early/.test(flat('skills/effort/ui.md')) && /Two passes at most/.test(flat('skills/effort/ui.md')) && /measure first and fix the biggest cause/.test(flat('skills/effort/verify.md')) && /Never run a passing test again/.test(flat('skills/effort/verify.md')) && /No check is dropped, weakened or skipped to fit it/.test(flat('skills/effort/sharpen.md')) && /^time: "2h \(<why>\)" /m.test(src('templates/spec.template.md')) && /every control and what it does/.test(flat('templates/drive.template.md')), 'visual work starts rough, speed work starts from a measure, a time closes no check, and a drive page lists the controls');
  const look = flat('skills/effort/fresh-look.md');
  const eye = flat('agents/eye.md');
  const missing = (text, parts) => parts.filter((part) => !text.includes(part));
  eq(missing(look, ['on 3D work and mockups (screens that show a look before it is built for real, to see or to click through), a prototype\'s too, once, when your own first pass is done and before the human first sees it', 'for a small change, what a test can judge, and while the human gives remarks']), [], 'a fresh look runs once on 3D work and mockups, and not on a small change');
  eq([...missing(look, ['| **Only the reading** | on any other screen that is new or redesigned, once an effort', 'Send the same helper the pictures alone', 'ask for the reading alone', 'with no other look after it', 'each line of its reading']), ...missing(eye, ['from the picture alone, as somebody who never read the brief', '**Unclear**', '**Loose**', '**Strike**', 'each number that stands inside a sentence', 'The sign or word beside a colour stays', '"It all reads" is a full answer', 'does not count among the three', 'Where the brief asks for the reading alone, return only that'])], [], 'the look also reads: what a text or number does not say, and the words that can go; another new screen gets the reading alone');
  eq(missing(flat('skills/effort/ui.md'), ['never "You have used 3 of your 10 seats"', 'A colour comes with a sign or a word, and a screen reader gets the word', 'by press or focus, never by hover alone', 'none floats loose', 'a list with one item and with fifty', 'One busy for a moment keeps its place', 'What the new one does not cover stays, and your report names it', 'on a new screen its reading alone']), [], 'a screen\'s words come after its signs, its numbers stand alone, its lists are tried short and long, and a redesign leaves nothing of the old one');
  eq(missing(look, ['what the human asked for, in their own words; the reference picture; the product\'s other pieces', 'one line on what is fixed or faked', 'Never the code, the plan, what you tried, which attempt this is, or what you think of it', 'it never edits, designs, scores or picks between two versions']), [], 'the helper gets the pictures and their words, not the story, and only advises');
  eq(missing(eye, ['Open nothing else: no code, no plan, no history', '**Up to three gaps**', '**Leave alone**', 'where it is in the picture', '"Nothing is worth another pass" is a full answer', 'Give no score']), [], 'the eye returns up to three gaps with their place, what to leave alone, or nothing');
  eq(missing(look, ['Decline what is wrong or only its taste', '**One pass** on the rest, the second of the two', 'undo a change that did not close its gap', 'before and after, whether you find it acceptable', 'another run only where you expect it to pay', 'Then stop.']), [], 'the maker does one pass, undoes what closed no gap, says whether it is acceptable, and stops');
  eq(missing(look, ['## More, only when they ask', '**"Again"**: one more run', 'until a look finds nothing that matters, or a pass closes no gap', 'Each look is a new helper, told nothing of the ones before']), [], 'more runs are the human\'s to ask for, and all the way has an end');
  eq([...missing(look, ['costly to undo, or adds something lasting', 'not what you recommend', 'is it worth it, and when', 'One look, and none for any other question']), ...missing(eye, ['is it worth doing, and when'])], [], 'a lasting proposal gets one look at whether and when, without the recommendation');
  eq(missing(look, ['Where the runtime starts no helper, look yourself', 'cannot limit a helper to opening files, tell it to open only the pictures']), [], 'a runtime without such a helper has its way');
  eq(['skills/effort.md', 'skills/effort/ui.md', 'skills/effort/helpers.md', 'skills/prototype.md', 'skills/show.md', 'skills/write/reports.md'].filter((rel) => !src(rel).includes('[[skills/effort/fresh-look]]')), [], 'the pages where such work is done lead to the look');
  ok(/never delays or replaces showing them early/.test(look), 'a look is no reason to show the human later');
  ok(/made by the same artist.*\[\[skills\/effort\/ui\]\]/.test(flat('skills/prototype.md')), 'and prototypes of one product made apart are led to the rule on its look');
  eq([...missing(flat('skills/effort/ui.md'), ['**Everything a person sees in one product looks made by the same artist**', 'one thread holds the look: the piece the human liked is the reference', 'written down before anyone redraws']), ...missing(eye, ['does anything here look as if someone else made it?'])], [], 'one product looks made by the same artist, and the eye asks whether it does');
  const steps = src('skills/effort.md');
  ok(/lasting proposal: first \|/.test(steps) && steps.indexOf('[[skills/effort/fresh-look]]') < steps.indexOf('`[[skills/show]]`, and go on') && /fresh look before their first showing/.test(src('skills/show.md')), 'and an effort looks before it shows');
  eq(missing(flat('skills/effort/helpers.md'), ['to double-check your own work', 'to design, UI included. One mind owns the look and the architecture; an eye only says what it sees']), [], 'helpers still never design or double-check');
  ok(!/html_render/.test(read(path.join(SRC, 'protocol.md'))), 'the runtime-specific part stays out of the protocol');
  ok(!/one to three/.test(src('skills/effort/sharpen.md')) && !/vocabulary of the context/.test(src('skills/reframe.md')) && /`aep word`/.test(src('skills/reframe.md')), 'no page puts the human\'s words into a context or a spec; reframe\'s go to the word list');
  ok(!/# Words/.test(src('templates/spec.template.md')), 'the spec template adds no words section');
  const learn = src('skills/learn.md');
  ok(/## Structure over text/.test(learn) && /1\. a script/.test(learn) && /5\. prose/.test(learn), 'the learn skill climbs the ladder');
  const review = src('skills/review.md');
  ok(/The second round is adversarial/.test(review) && /## When the brief says adversarial/.test(src('agents/reviewer.md')), 'the second review round tries to break the fixes');
  ok(/freeze the scope before review/i.test(review) && /the budget\s+starts at the freeze/.test(review) && /roster's default with a\s+fresh context/.test(review), 'review freezes the scope first, counts the budget from the freeze, and runs the second round fresh on the default');
  const arena = flat('skills/effort/sharpen.md');
  ok(/## The design arena/.test(arena) && /high effort or above/.test(arena) && /two or three prototypes/.test(arena), 'the design arena runs only for novel designs at high effort');
  ok(/## Build the lever first/.test(src('skills/effort/helpers.md')), 'repeated work gets a script first');
  for (const stale of ['manual.md', 'manual.template']) {
    const hits = shippedMarkdown().filter(({ rel }) => read(path.join(SRC, ...rel.split('/'))).includes(stale)).map(({ rel }) => rel);
    eq(hits, [], `no shipped file names ${stale}`);
  }
});

section('style', async () => {
  const { STATES, HEADINGS, TITLE_MAX } = style;
  eq(Object.values(STATES).map((state) => `${state.color} ${state.ansi} ${state.word}`), ['success 32 done', 'info 34 running', 'warning 33 waiting', 'destructive 31 stopped', 'border 90 not started'], 'five states, each a colour and its word');
  eq([style.amountBar(7, 17), style.amountBar(0, 5), style.amountBar(1, 400), style.amountBar(399, 400), style.amountBar(5, 5), style.amountBar(0, 0), style.amountBar(9, 5)],
    [[4, 10], [0, 5], [1, 10], [9, 10], [5, 5], [0, 10], [5, 5]].map(([n, of]) => '■'.repeat(n) + '□'.repeat(of - n)), 'an amount is a cell for each thing up to ten, then a cell for each tenth: started never reads as none, short of the whole never as full');
  eq([style.stageBar(3), style.stageBar(1, 'stopped'), style.stageBar(4, 'done'), style.stageBar(0, 'todo')],
    ['■■■◧□', '■◧□□□', '■■■■■', '◧□□□□'], 'a stage is a cell of five, the current one half-toned');
  eq([style.colours({ isTTY: true }, {}), style.colours({ isTTY: false }, {}), style.colours({ isTTY: true }, { NO_COLOR: '1' }), style.colours({ isTTY: false }, { FORCE_COLOR: '1' }), style.colours({ isTTY: true }, { FORCE_COLOR: '0' }), style.paint('running', 'running', true), style.paint('running', 'running', false)],
    [true, false, false, true, false, '\u001b[34mrunning\u001b[39m', 'running'], 'a terminal is coloured and a pipe is not, unless told');
  eq(style.straysOf('## 👋 Catch-up\n### ⚠️ Risks\n<h2>✋ Needs you</h2><p>fine ©</p>\n- ✅ done\n**✋ Needs you**\n<h1>👋 One 🎯 two</h1>'), ['- ✅ done', '**✋ Needs you**', '<h1>👋 One 🎯 two</h1>'], 'an emoji anywhere but at the start of a heading is found');
  const at = (y, m, d, h, min) => new Date(y, m - 1, d, h, min).getTime();
  eq([style.clock(at(2026, 12, 20, 9, 5), at(2026, 12, 20, 13, 30)), style.clock(at(2026, 12, 19, 13, 30), at(2026, 12, 20, 13, 30)), style.clock(at(2025, 12, 19, 13, 30), at(2026, 12, 20, 13, 30))],
    ['09:05', '19 Dec 13:30', '19 Dec 2025 13:30'], 'a time is local and 24-hour, with its day where that is not today');

  // One name for an effort or a vision, wherever it is shown.
  eq([style.nameOf({ effort: '12-csv-export', title: 'CSV export' }), style.nameOf({ effort: '12-csv-export' }), style.nameOf({ effort: 'csv-export' }), style.nameOf({ vision: 'alpha', title: 'First playable' }), style.nameOf({ vision: 'alpha', title: 'Vision' }), style.nameOf({ vision: 'alpha' })],
    ['#12 · CSV export', '#12 · Csv export', 'Csv export', 'Vision alpha · First playable', 'Vision alpha', 'Vision alpha'], 'a name is the number, then the title or the slug\'s words');
  eq([undefined, 'CSV export', 'AEP 5.7 release', '3D models', '2026 roadmap'].map((title) => style.badTitle(title)), [null, null, null, null, null], 'a general title passes, a number inside it too');
  eq(['x'.repeat(TITLE_MAX + 1), '#12 CSV', '12: CSV', '12 · CSV', '<CSV export>'].map((title) => Boolean(style.badTitle(title))), [true, false, true, true, true], 'a title too long, numbered, or still the template\'s does not');

  // Nothing AEP writes about the work uses another colour, bar or mark.
  eq(style.strangeMarks('■◧□ ✋ plain · → ©'), [], 'the style\'s own marks, arrows and dots pass');
  eq(style.strangeMarks('█░ 🙋 🟩 🟢'), ['█', '░', '🙋', '🟩', '🟢'], 'another bar, mark or colour is seen');
  const shipped = [...listFiles(SRC, (f) => /^(?:skills|agents|templates)\/.*\.md$/.test(f) || f === 'protocol.md').map((f) => [f, read(path.join(SRC, ...f.split('/')))]),
    ['.github/pull_request_template.md', read(path.join(REPO, '.github', 'pull_request_template.md'))]];
  for (const script of ['aep.mjs', 'board.mjs', 'board-render.mjs', 'catchup.mjs', 'settings.mjs', 'check.mjs', 'reconcile.mjs']) shipped.push([`scripts/${script}`, read(path.join(SCRIPTS, script))]);
  eq(shipped.map(([f, text]) => [f, style.strangeMarks(text)]).filter(([, marks]) => marks.length), [], 'the skills, templates and commands use the one style\'s marks and no other');
  // A heading a page quotes in code is a heading there too.
  const prose = shipped.filter(([f]) => f.endsWith('.md')).map(([f, text]) => [f, style.straysOf(text.replace(/`#{2,3} [^`\n]*`/g, ''))]);
  eq(prose.filter(([, lines]) => lines.length), [], 'no skill, agent or template puts an emoji anywhere but at the head of a section');
  const page = read(path.join(SRC, 'skills', 'write', 'visuals.md'));
  for (const [state, colour] of Object.entries({ done: 'green', running: 'blue', waiting: 'amber', stopped: 'red', todo: 'empty' })) ok(new RegExp(`^\\| ${colour} \\|.*\\b${state === 'waiting' ? 'needs you' : STATES[state].word}\\b`, 'm').test(page), `the style page gives ${STATES[state].word} its colour`);
  const heads = [...listFiles(path.join(SRC, 'templates')).map((f) => read(path.join(SRC, 'templates', f))), read(path.join(SRC, 'skills', 'write', 'reports.md'))].join('\n');
  for (const [kind, mark] of Object.entries({ needs: '✋ Needs you', outcome: '🎯 Outcome', changed: '🔧 What changed', checks: '✅ Checks', evidence: '🧪 Evidence', catchup: '👋 Catch-up', heartbeat: '🫀 Heartbeat', landed: '✅ Landed', blocked: '⛔ Blocked', plan: '🧭 Plan' })) {
    ok(mark.startsWith(HEADINGS[kind]) && heads.includes(mark), `${mark} is one heading, in code and on the page`);
  }
});

section('catchup', async () => {
  const catchup = await load(path.join(SCRIPTS, 'catchup.mjs'));
  const NOW = new Date(2026, 11, 20, 13, 30).getTime();
  const MIN = 60000;
  const beatOf = (own, opts) => contract.heartbeatOf(own, opts);
  const effort = (name, more = {}) => ({ effort: name, name: style.nameOf({ effort: name }), status: 'accepted', stage: 'build', stage_index: 1, stage_label: 'build', checks: { ticked: 1, total: 4 }, waiting: [], ...more });
  const vision = { type: 'vision', name: 'alpha', title: 'Vision alpha · First playable' };
  const visionRow = { slug: 'alpha', title: vision.title, merged: 1, total: 6, ready: ['sound'], later: 1 };
  const { measures } = contract.measuresOf({ measures: ['{ name: legality, value: 95%, at-least: 90%, run: nightly 12-20 }', '{ name: turn time, value: 900 ms, at-most: 800 ms, run: bench 12-20 }'] });
  const five = [effort('2-run', { measures }), effort('3-wait'), effort('4-stop'), effort('5-fail'), effort('6-ask', { waiting: ['Which separator?'] })];
  const input = { efforts: {
    '2-run': { thread: 'running', done: 'the parser', now: 'the export', next: 'review' },
    '3-wait': { thread: 'waiting', why: 'its usage limit' },
    '4-stop': { thread: 'stopped', by: 'limit', resets: '2026-12-20T12:00' },
    '5-fail': { thread: 'failed', by: 'error', why: 'the build tool crashed' },
  } };
  const make = (more = {}) => catchup.reportOf({ scope: vision, efforts: five, merged: ['1-done'], visions: [visionRow], free: 90, input, heartbeat: beatOf(), now: NOW, ...more });

  // The human's own file wins over the vision's, and their limit holds what is over it.
  eq([beatOf('30m', { settings: '2h', mine: '1h' }), beatOf({ every: '30m', wake: 'off' }, { mine: '1h' }), beatOf(undefined, { mine: '1h', on: false }), beatOf('30m', { mine: '1h', on: false })].map((b) => [b.every, b.wake]), [['1h', 'on'], ['1h', 'off'], ['off', 'on'], ['1h', 'on']], 'a heartbeat in the human\'s own file wins, choice by choice, and starts none for a single effort');
  const slots = (threads) => { const report = make({ beat: true, visions: [{ ...visionRow, ready: ['sound', 'maps'], threads }] }); return [report.busy, report.room]; };
  eq([slots(null), slots(5), slots(4), slots(0)], [[4, 2], [4, 1], [4, 0], [4, 0]], 'a limit counts every open thread but those that wait for the human');
  eq([contract.visionThreads({ 'vision-threads': 3 }), contract.visionThreads({ 'vision-threads': '0' }), contract.visionThreads({}), contract.badThreads({ 'vision-threads': 'three' }, 'x') !== null], [3, null, null, true], 'vision-threads is a number, and 0 or none is no limit');
  eq(['1e2', '0x10', '+3', '3.0', '-1'].map((said) => [contract.visionThreads({ 'vision-threads': said }), contract.badThreads({ 'vision-threads': said }, 'x') !== null]), Array(5).fill([null, true]), 'and what is said to be ignored is');
  eq(make({ beat: true, visions: [{ ...visionRow, ready: ['sound'], threads: 4 }], input: { efforts: { ...input.efforts, '4-stop': { thread: 'stopped', by: 'human' } } } }).busy, 3, 'one the human stopped holds no place');

  // Each state, in both forms, from one set of data.
  const first = make({ record: { catchup: { at: NOW - 60 * MIN, facts: { merged: [], decisions: [], efforts: {} }, before: null } } });
  eq(first.efforts.map((view) => [view.name, view.state, view.word]), [
    ['2-run', 'running', 'running'], ['3-wait', 'waiting', 'waiting: its usage limit'], ['4-stop', 'stopped', 'stopped: a usage limit, reset 12:00'],
    ['5-fail', 'stopped', 'failed: the build tool crashed'], ['6-ask', 'waiting', 'needs you'], ['1-done', 'done', 'landed'],
  ], 'a running, waiting, stopped, failed, asking and landed effort each get their state and words');
  const markdown = catchup.renderMarkdown(first);
  const html = catchup.renderHtml(first);
  ok(markdown.startsWith('## 👋 Catch-up · 13:30\n\n**Vision alpha · First playable** · 1 landed · 1 running · 1 needs you · 1 waiting · 2 stopped · 90 GB free\n\n`■□□□□□` 1 of 6 landed · 1 ready to start: sound, 1 waiting for others\n'), 'it opens with the time, the vision, a count of each state and how much landed', markdown);
  for (const text of ['### #2 · Run\n\n- `■◧□□□` Build · **running**\n- `■□□□` 1 of 4 checks\n- `■■■■■■■■■□` legality 95%, at least 90%, met · nightly 12-20\n- turn time 900 ms, at most 800 ms, not met · bench 12-20\n- **Done:** the parser\n- **Now:** the export\n- **Next:** review',
    '### ✋ Needs you\n\n> [!IMPORTANT]\n> 1. Which separator? (#6 · Ask)', '### 🔁 Stopped threads\n\n> [!CAUTION]\n> - **', 'say "wake #5 · Fail" and it carries on']) ok(markdown.includes(text), `the Markdown says: ${text.split('\n')[0]}`, markdown);
  for (const text of ['Catch-up · 13:30', '#2 · Run', 'The parser', '95%, at least 90%, met · nightly 12-20', '900 ms, at most 800 ms, not met', 'stopped: a usage limit, reset 12:00', 'failed: the build tool crashed', '1 of 6', 'Which separator?', 'Stopped threads', '1 ready to start: sound']) ok(html.includes(style.STATES && text.replace(/"/g, '&quot;')), `the page says the same: ${text}`);
  ok(!/<script|<link|<img|https?:|url\(|@import/i.test(html), 'the page loads nothing and runs nothing');
  const { writtenPage } = await load(path.join(SCRIPTS, 'look.mjs'));
  const written = writtenPage(catchup.pageOf(first));
  ok(!/--full|\.sky|class="cells"/.test(html) && html.length < 12000 && written.length < 4000 && written.length < html.length * 0.4, 'its file is short, and what an agent may have to write out is a third of it', [html.length, written.length]);
  ok(/<i role="img" aria-label="Checks: 1 of 4" style="--n:4;--d:1"><\/i>/.test(html) && /<div class="b">[^\n]*?<i role="img" aria-label="stage 2 of 5: Build" style="--n:5;--d:1;--h:1"><\/i>/.test(html) && /<div class="g">[^\n]*?aria-label="legality: 95 of 100" style="--n:10;--d:0;--h:9"><\/i><em style="--p:90"><\/em>/.test(html), 'a bar is one element, which says in words what it draws, with a line at a target', html);
  const { withWords } = await load(path.join(SCRIPTS, 'glass.mjs'));
  const both = withWords(html, `${markdown}\n--> <script>x</script> --!>`);
  const top = /^<!doctype html>\n<!-- For an agent, all this page says:\n\n([\s\S]*?)-->\n([\s\S]*)$/.exec(both);
  ok(top && top[1].includes('#2 · Run') && top[1].includes('Which separator?') && /End\. Skip the rest of this file: [^\n]*spends usage on nothing new\. To show it, pass the file by its path\. $/.test(top[1]) && `<!doctype html>${top[2]}` === html, 'the file opens with the report in words for an agent, and the last of them says to skip the rest, and why', both.slice(0, 300));
  ok(!/<script|--!?>/.test(top[1]) && !/--/.test(top[1]), 'and nothing in those words ends the comment or is markup');
  ok(/color-scheme:light dark/.test(html) && /max-width:560px/.test(html) && /var\(--foreground,/.test(html) && /var\(--card,/.test(html) && !/body\{[^}]*background/.test(html), 'it has light, dark and narrow forms, takes the chat\'s own text and card colours where it gives them, and draws no background');
  eq([style.strangeMarks(markdown), style.strangeMarks(html), style.straysOf(markdown), style.straysOf(html)], [[], [], [], []], 'both are in the one style, an emoji only at the head of a section');
  const effortsOf = (page) => page.slice(page.indexOf('<h2>Open efforts'));
  const cardOf = (page, title) => effortsOf(page).split('<div class="s ').find((part) => part.includes(`<h3>${title}`)) ?? '';
  eq(['#2 · Run', '#3 · Wait', '#4 · Stop', '#6 · Ask'].map((title) => cardOf(html, title)[0]), ['b', 'n', 'r', 'y'], 'amber is what waits for the human alone: a wait for anything else has no colour');
  ok(/turn time<\/span><b>900 ms/.test(html) && /<div class="b">(?:(?!<div)[\s\S])*<span>[Tt]urn time/.test(html), 'a measure not met yet is work still going on, in blue');
  eq([...effortsOf(html).matchAll(/<h3>#(\d)/g)].map((m) => m[1]).join(''), '64523', 'what needs the human stands first, then what stopped, what runs, and what waits for something else');
  ok(!/<(?:input|label|menu|details|summary|button|select|a)\b/.test(html), 'nothing on it is pressed: no filter, no fold, no button');
  const rail = /<ol class="rail">([\s\S]*?)<\/ol>/.exec(cardOf(html, '#2 · Run'))?.[1] ?? '';
  eq([...rail.matchAll(/<li(?: class="(\w)")?><small>(\w+)<\/small>\s*(?:<span>)?([^<]*)/g)].map((m) => [m[1] ?? '', m[2], m[3]]), [['g', 'Done', 'The parser'], ['b', 'Now', 'The export'], ['', 'Next', 'Review']], 'what an effort did, does and does next stand one under another, all in sight');
  const way = /<ol class="road"[\s\S]*?<\/ol>/.exec(html)?.[0] ?? '';
  eq([...way.matchAll(/<li class="(\w+)">(?:<svg[\s\S]*?<\/svg>)<b>([^<]*)<\/b>/g)].map((m) => m[2]), ['Up next', 'Plan', 'Build', 'Prove', 'Review', 'Land', 'Landed'].filter((name) => way.includes(`<b>${name}</b>`)), 'the head of the report is the road, its stages in order');
  ok(['Plan', 'Build', 'Prove', 'Review', 'Land'].every((name) => way.includes(`<b>${name}</b>`)) && /<u>needs you<\/u> <b>#6<\/b>[\s\S]*<u>stopped<\/u> <b>#4<\/b>[\s\S]*<u>failed<\/u> <b>#5<\/b>/.test(way), 'where every open effort stands at its stage, what needs you first', way);
  // Many at once: whole cards for what needs a look, one short entry for the rest.
  const crowd = (n) => make({ input: { efforts: { ...input.efforts, '11-run': { thread: 'running', now: 'the import' } } }, efforts: [effort('4-stop'), effort('6-ask', { waiting: ['Which?'] }), ...Array.from({ length: n }, (_, i) => effort(`${11 + i}-run`))], merged: [] });
  const [six, seven] = [crowd(4), crowd(5)].map((report) => [catchup.renderHtml(report), catchup.renderMarkdown(report)]);
  ok(!six.join('').includes('Need nothing from you') && seven.every((text) => text.includes('Need nothing from you')), 'up to six open efforts are drawn whole, and past six the rest are brief');
  const [calls, quietly] = seven[0].slice(seven[0].indexOf('<h2>Open efforts')).split('<h2>Need nothing from you');
  eq([calls, quietly].map((part) => [...part.matchAll(/<h3>#(\d+)/g)].map((m) => m[1]).sort().join(' ')), ['4 6', '11 12 13 14 15'], 'what needs the human or stopped keeps its whole card, and every other effort is still there');
  ok(/The import/.test(quietly) && !/Checks|class="rail"/.test(quietly) && /\*\*#11 · Run\*\* running: the import/.test(seven[1]) && (seven[1].match(/1 of 4 checks/g) ?? []).length === 2, 'a brief one says its stage and what it does now, in both forms', seven[1]);
  const curious = make({ input: { efforts: { '11-run': { thread: 'running' }, '12-run': { thread: 'running' } }, decisions: [{ effort: '12-run', question: 'Blue or red?' }] }, efforts: Array.from({ length: 7 }, (_, i) => effort(`${11 + i}-run`, i ? {} : { waiting: ['Which database?'] })), merged: [] });
  for (const text of [catchup.renderHtml(curious), catchup.renderMarkdown(curious)]) {
    const after = text.slice(text.indexOf('Need nothing from you'));
    ok(!/#1[12] /.test(after) && /#13 /.test(after), 'one that asked something keeps its whole card while it runs, whoever worded it', after);
  }
  const two = catchup.renderHtml(make({ efforts: [effort('2-run', { measures }), effort('6-ask', { waiting: ['Which?'] })], merged: [] }));
  ok(!/<details|<menu|<input/.test(two), 'and the same with two efforts');
  const hostile = catchup.renderHtml(make({ input: { efforts: { '2-run': { thread: 'running', now: '<img src=x onerror=alert(1)>' } } } }));
  ok(hostile.includes('&lt;img src=x') && !hostile.includes('<img'), 'what the agent writes is text on the page, never markup');
  const alone = catchup.renderMarkdown(make({ input: {}, efforts: [effort('2-run')], merged: [], visions: [] }));
  ok(/\*\*thread state unknown\*\*/.test(alone) && /Nothing needs you\./.test(alone) && !/legality/.test(alone), 'without the agent\'s words it is whole, says the thread\'s state is unknown, and shows no measure', alone);
  const closed = make({ efforts: [effort('7-closed', { status: 'implemented', waiting: ['ready to merge'] })], input: {}, merged: [] });
  eq([closed.efforts[0].word, closed.decisions.map((item) => item.question)], ['ready to merge', ['Merge #7 · Closed? It is done and waits for your word.']], 'a closed effort asks for its merge once');
  const worded = make({ input: { ...input, decisions: [{ effort: '6-ask', question: 'Comma or tab?', options: ['comma', 'tab'], recommend: 'comma' }] } });
  eq(worded.decisions.map((item) => item.question), ['Comma or tab?'], 'a decision the agent words stands in for what the spec asks');

  // Whom a beat wakes: never on a person's question, never one they stopped.
  const acts = (more) => Object.fromEntries(make({ beat: true, ...more }).resume.map((item) => [item.name, item.act]));
  const down = (said) => ({ input: { efforts: { '4-stop': said } }, efforts: [effort('4-stop')] });
  eq(acts({}), { '4-stop': 'wake', '5-fail': 'wake' }, 'a beat wakes one that failed, and one whose limit reset and that did not carry on');
  eq(Object.fromEntries(make().resume.map((item) => [item.name, item.act])), { '4-stop': 'offer', '5-fail': 'offer' }, 'a catch-up the human asked for only offers');
  eq([
    acts(down({ thread: 'stopped', by: 'human' })), acts(down({ thread: 'stopped', by: 'limit', resets: '2026-12-20T13:25' })), acts(down({ thread: 'stopped', by: 'limit', resets: '2026-12-20T15:00' })),
    acts({ ...down({ thread: 'failed', by: 'error' }), heartbeat: beatOf({ every: '1h', wake: 'off' }) }), acts(down({ thread: 'ended' })), acts({ ...down({ thread: 'ended' }), efforts: [effort('4-stop', { waiting: ['a choice'] })] }),
    acts({ ...down({ thread: 'failed' }), scope: { type: 'all', name: 'all', title: 'repo' } }), acts({ ...down({ thread: 'failed' }), scope: { type: 'effort', name: '4-stop', title: '#4 · Stop' } }),
    acts(down({ thread: 'stopped' })), acts(down({ thread: 'stopped', by: 'limit' })), acts(down({ thread: 'waiting', by: 'limit', resets: '2026-12-20T13:10' })), acts(down({ thread: 'waiting', by: 'limit', resets: '2026-12-20T13:25' })),
  ].map((item) => item['4-stop'] ?? null), ['leave', 'later', 'later', 'offer', 'wake', null, 'offer', 'self', 'offer', 'offer', 'wake', null], 'one the human stopped stays; one within ten minutes of its reset is given time; wake: off only offers; one that ended before its work is woken, one that asks is not; a report on everything wakes none; an effort carries itself on; who stopped it or when its limit resets unknown, it is offered, never woken; one that waited out its limit and did not carry on is woken');

  // The timer after a beat.
  const timer = (more) => make({ beat: true, visions: [{ ...visionRow, ready: [] }], ...more }).timer;
  const asks = [effort('6-ask', { waiting: ['Which?'] })];
  eq([timer({}).act, timer({ efforts: asks, input: {} }).act, timer(down({ thread: 'stopped', by: 'limit', resets: '2026-12-20T18:00' })).act, timer(down({ thread: 'stopped', by: 'limit', resets: '2026-12-20T13:40' })).act,
    timer({ efforts: [], merged: ['1', '2'], visions: [{ ...visionRow, merged: 2, total: 2, ready: [], later: 0 }] }).act, timer({ efforts: asks, input: {}, visions: [visionRow] }).act, timer({ heartbeat: beatOf('off') }).act],
  ['keep', 'pause', 'once', 'keep', 'remove', 'keep', 'remove'], 'the timer stays while work runs or is ready, pauses when all waits on the human, waits once for a far reset, and ends when all has landed or it is off');
  eq(timer(down({ thread: 'stopped', by: 'limit', resets: '2026-12-20T18:00' })).at, new Date(2026, 11, 20, 18, 10).getTime(), 'one wake-up is ten minutes after the reset');

  eq([timer(down({ thread: 'waiting', by: 'limit', resets: '2026-12-20T16:00' })).act, timer(down({ thread: 'waiting', why: 'checks on the pull request' })).act, timer(down({ thread: 'waiting', by: 'human' })).act], ['once', 'keep', 'pause'], 'a thread that waits for a limit, for checks or for the human is told apart');
  const noted = (said) => ({ ...down(said), efforts: [effort('4-stop', { waiting: ['a note'] })] });
  eq([timer(noted({ thread: 'waiting', by: 'limit', resets: '2026-12-20T16:00' })).act, timer(noted({ thread: 'waiting', why: 'checks on the pull request' })).act, timer(noted({ thread: 'waiting' })).act, make(noted({ thread: 'waiting', by: 'limit' })).decisions.map((item) => item.question)], ['once', 'keep', 'pause', ['a note']], 'and so is one whose spec also asks for something, which stays listed');
  const pausedBeat = (timerWas, at, more = {}) => ({ record: { beat: { at, facts: { merged: [], decisions: [], efforts: {} }, before: null, timer: timerWas, ...more } } });
  eq([timer(pausedBeat('pause', NOW - 60 * MIN)), timer(pausedBeat('once', NOW - 60 * MIN)).act, timer(pausedBeat('pause', NOW - MIN)).act, timer(pausedBeat('keep', NOW - MIN, { was: 'pause' })).act, timer(pausedBeat('keep', NOW - 60 * MIN, { was: 'pause' })).act], [{ act: 'set', why: 'it was paused' }, 'set', 'set', 'set', 'keep'], 'a beat after a pause or a single wake-up says to set the interval again, and says so again when it is repeated');
  const asking = (question, record = null) => make({ beat: true, input: { ...input, decisions: [{ question }] }, record });
  const askedOnce = asking('Comma?').record;
  askedOnce.beat.at -= 60 * MIN;
  const askedOther = asking('Delete the table?', askedOnce);
  eq([askedOther.quiet, askedOther.changes.map((item) => item.text), asking('Comma?', askedOnce).quiet], [false, ['1 new decision waiting on you'], false], 'a new question in place of an old one is a change');
  eq(asking('Comma?', { beat: { ...askedOnce.beat, facts: { ...askedOnce.beat.facts, decisions: 0 } } }).changes, [], 'a record that only counted the questions is read, and calls none of them new');

  // Nothing changed, what changed, and a run repeated.
  const one = make({ beat: true });
  const same = make({ beat: true, now: NOW + 60 * MIN, record: one.record, input: { efforts: { ...input.efforts, '2-run': { thread: 'running', now: 'other words' }, '4-stop': { thread: 'running' }, '5-fail': { thread: 'running' } } } });
  ok(!same.quiet && same.changes.some((item) => item.text === 'stopped → running'), 'a thread that runs again is a change');
  const still = make({ beat: true, now: NOW + 120 * MIN, record: same.record, input: { efforts: { ...input.efforts, '2-run': { thread: 'running', now: 'newer words' }, '4-stop': { thread: 'running' }, '5-fail': { thread: 'running' } } } });
  ok(still.quiet && catchup.renderMarkdown(still).split('\n')[0] === '🫀 15:30 · nothing changed since 14:30 · 3 running · 1 needs you · 1 waiting · 90 GB free', 'a beat where no fact changed is one line, whatever the agent\'s words', catchup.renderMarkdown(still));
  ok(!make({ beat: true, now: NOW + 120 * MIN, record: same.record, heartbeat: beatOf({ report: 'always' }), input: { efforts: { ...input.efforts, '4-stop': { thread: 'running' }, '5-fail': { thread: 'running' } } } }).quiet, 'report: always gives the whole report each time');
  const moved = make({ beat: true, now: NOW + 60 * MIN, record: one.record, merged: ['1-done', '3-wait'], efforts: [effort('2-run', { stage: 'review', stage_index: 3, stage_label: 'review 1/2', checks: { ticked: 4, total: 4 }, measures: [{ ...measures[0], value: '97%' }, measures[1]] }), ...five.slice(2)] });
  eq(moved.changes.slice(0, 2), [{ state: 'done', name: '3-wait', text: 'landed', title: '#3 · Wait' }, { state: 'running', name: '2-run', text: 'Build → Review 1/2, checks 1 → 4 of 4, legality 95% → 97%', title: '#2 · Run' }], 'a report names what landed, and each effort\'s stage, checks and measures from and to');
  const retry = make({ beat: true, now: NOW + 62 * MIN, record: moved.record, merged: ['1-done', '3-wait'], efforts: [effort('2-run', { stage: 'review', stage_index: 3, stage_label: 'review 1/2', checks: { ticked: 4, total: 4 }, measures: [{ ...measures[0], value: '97%' }, measures[1]] }), ...five.slice(2)] });
  eq([retry.changes, retry.since], [moved.changes, moved.since], 'a beat run again within five minutes says the same');
  ok(make({ now: NOW + 5, record: one.record }).since === null, 'a catch-up and a beat each have their own last time');

  // What the agent may give, and a slip named.
  const wrong = (data) => catchup.inputProblems(data, ['2-run']);
  eq(wrong({ efforts: { '2-run': { thread: 'running', by: 'limit', resets: '2026-12-20T14:00' } }, decisions: [{ question: 'Q?', options: ['a'], recommend: 'a' }] }), [], 'a full input passes');
  for (const [data, said] of [[{ html: '<b>' }, /"html" is not one of/], [{ efforts: { '9-x': {} } }, /no effort of this report/], [{ efforts: { '2-run': { thread: 'busy' } } }, /thread is "busy"/], [{ efforts: { '2-run': { percent: '40' } } }, /"percent" is not one of/], [{ efforts: { '2-run': { resets: 'soon' } } }, /resets is "soon"/], [{ decisions: [{ options: [] }] }, /needs a question/], [[], /one JSON object/]]) ok(said.test(wrong(data).join('; ')), `an input is refused: ${said.source}`, wrong(data));

  // heartbeat: and measures:, as files write them.
  eq([beatOf(), beatOf(undefined, { on: false }), beatOf('1h', { on: false }), beatOf({ wake: 'off' }, { settings: { every: '2h', report: 'always' } }), beatOf('off', { settings: '1h' })].map((b) => [b.every, b.wake, b.report, b.minutes]),
    [['30m', 'on', 'changes', 30], ['off', 'on', 'changes', 0], ['1h', 'on', 'changes', 60], ['2h', 'off', 'always', 120], ['off', 'on', 'changes', 0]], 'a vision beats every 30 minutes, an effort not until its spec asks; its own choices win over the settings\', each by itself');
  eq([{}, { every: '5m' }, { wake: 'maybe' }, { often: '1h' }, [], 'soon'].map((value) => contract.heartbeatParts(value)), [null, null, null, null, null, null], 'anything else is no heartbeat');
  eq(contract.measuresOf({ measures: ['{ name: speed, value: fast }', '{ name: time, value: 900 ms, at-most: 1 s }', '{ value: 3 }', '{ name: both, value: 1, at-least: 1, at-most: 2 }', '{ name: note, value: 3, why: x }'] }).problems.length, 5, 'a measure with no number, two units, no name, two targets or a stray key is named');

  // End to end, in a repository.
  const repo = installedRepo('catchup');
  const aep = aepIn(repo);
  write(repo, '.aep/visions/alpha.md', '---\nstatus: active\ntitle: First playable\nheartbeat: { every: 1h }\n---\n\n# Vision\n\nPlay.\n\n# Efforts\n\n| Effort | Depends on |\n| --- | --- |\n| csv-export: rows out | - |\n| sound: hear it | - |\n');
  draft(repo, 'csv-export', ['it exports', 'it opens'], 'title: CSV export\nvision: alpha\nmeasures:\n  - { name: rows, value: 90%, at-least: 95%, run: test 12-20 }\n');
  const opened = aep(repo, 'open', 'csv-export');
  eq([opened.out.name, aep(repo, 'open', '1-csv-export').out.name], ['#1 · CSV export', '#1 · CSV export'], 'open and re-open print the effort\'s name');
  const script = path.join(repo, '.aep', 'scripts', 'aep.mjs');
  const run = (cwd, ...args) => node(script, ['catchup', ...args], { cwd });
  let r = run(opened.out.surface);
  ok(r.code === 0 && r.stdout.startsWith('## 👋 Catch-up') && r.stdout.includes('### #1 · CSV export') && /`■■■■■■■■■□` rows [^\n]*not met/.test(r.stdout), 'in an effort\'s worktree it reports on that effort, a measure short of its target said so', r);
  r = run(repo);
  ok(r.code === 0 && r.stdout.includes('**Vision alpha · First playable**') && /1 ready to start: sound/.test(r.stdout), 'in the main checkout it reports on the one vision', r);
  const localFile = path.join(repo, '.aep', 'settings.local.md');
  const localBefore = fs.existsSync(localFile) ? read(localFile) : null;
  const limited = [1, 10].map((threads) => { write(repo, '.aep/settings.local.md', `---\nvision-threads: ${threads}\n---\n`); return node(script, ['status'], { cwd: repo }); });
  ok(limited.every((one) => one.code === 0) && /at most 1 thread at once/.test(limited[0].stdout) && /at most 10 threads at once/.test(limited[1].stdout), 'aep status says a vision\'s thread limit', limited);
  if (localBefore === null) fs.rmSync(localFile);
  else write(repo, '.aep/settings.local.md', localBefore);
  const inputFile = write(repo, '.aep/scratch/in.json', JSON.stringify({ efforts: { '1-csv-export': { thread: 'failed', by: 'error' } } }));
  r = run(repo, 'alpha', '--beat', '--input', inputFile);
  ok(r.code === 0 && r.stdout.startsWith('### 🫀 Heartbeat') && /^wake: 1-csv-export/m.test(r.stdout) && /^launch: sound$/m.test(r.stdout) && /^timer: keep$/m.test(r.stdout), 'a beat says whom to wake, what to launch and what becomes of the timer, apart from the report', r);
  eq(r.stdout.split('--- for you')[0].includes('timer:'), false, 'and none of it inside the report');
  const again = run(repo, 'alpha', '--beat', '--input', inputFile);
  // The clock and the disk go on between two runs.
  const timeless = (text) => text.replace(/\d\d:\d\d|\d+ GB free/g, '');
  eq(timeless(again.stdout), timeless(r.stdout), 'the same beat run again says the same');
  ok(git(repo, 'status', '--porcelain').split('\n').every((line) => !/scratch|catchup/.test(line)), 'its records are never committed');
  ok(/^show: .*vision\.alpha\.html by its path, unread\. Where a path is refused, run this again with --html [^\n]*never swap it for text to save usage/m.test(r.stdout) && /^<!doctype html>\n<!-- For an agent, all this page says:\n\n[\s\S]*Heartbeat[\s\S]*Skip the rest/.test(read(/^show: (.*?) by its path, unread/m.exec(r.stdout)?.[1] ?? '')) && !/^also/m.test(r.stdout), 'its last lines say to show the report as it stands, and name no additions where there are none', r);

  // What is done, under way and next comes from files, so no thread is read for it.
  const past = contract.catchupFile(path.join(repo, '.aep'), 'vision.alpha');
  const lastBeat = json(read(past));
  fs.writeFileSync(past, JSON.stringify({ ...lastBeat, beat: { ...lastBeat.beat, at: lastBeat.beat.at - 10 * MIN } }), 'utf8');
  write(opened.out.surface, 'rows.txt', 'x');
  git(opened.out.surface, 'add', 'rows.txt');
  git(opened.out.surface, 'commit', '-q', '-m', 'feat(csv): write every row');
  aep(opened.out.surface, 'note', '1-csv-export', 'checking the header row');
  const filled = run(repo, 'alpha', '--beat').stdout;
  ok(/- \*\*Done:\*\* \d+ commits?, the last: write every row\n- \*\*Now:\*\* checking the header row \(\d\d:\d\d\)\n- \*\*Next:\*\* it exports\n/.test(filled), 'a beat fills in done from the commits since the last, now from the agent\'s note and next from the first open check', filled);
  const better = node(script, ['catchup', 'alpha', '--beat', '--input', '-'], { cwd: repo, input: '{"efforts":{"1-csv-export":{"thread":"running","now":"in its own words"}}}' }).stdout;
  ok(/\*\*Now:\*\* in its own words/.test(better) && /\*\*Next:\*\* it exports/.test(better), 'what the agent gives stands before each', better);

  // A note nobody took back: it is shown while it is true, and named for its replacement once it is not.
  const nowOf = (input = '{}') => {
    const said = node(script, ['catchup', 'alpha', '--beat', '--input', '-'], { cwd: repo, input }).stdout;
    return [/\*\*Now:\*\* (.*)/.exec(said)?.[1]?.replace(/ \(.*\)$/, '') ?? null, /^left out, as no longer true: (.*?)\. Say/m.exec(said)?.[1] ?? null];
  };
  const noteFile = path.join(repo, '.aep', 'scratch', '1-csv-export', 'now.md');
  const says = (text, ago = 0) => {
    fs.rmSync(noteFile, { force: true });
    const said = aep(repo, 'note', '1-csv-export', text);
    const when = new Date(Date.now() - ago);
    fs.utimesSync(noteFile, when, when);
    return said;
  };
  r = says('waiting for #41 to land', 5 * MIN);
  ok(r.code === 0 && r.out.kept === true, 'a note is written from the main checkout too', r.out);
  eq(nowOf(), ['waiting for #41 to land', null], 'what it waits for has not landed: it is shown');
  const held = git(repo, 'branch', '--show-current').trim();
  write(repo, '.aep/efforts/41-parser/spec.md', '---\nstatus: implemented\ntitle: The parser\n---\n\n# Outcome\n\nIt parses.\n');
  git(repo, 'add', '.aep/efforts/41-parser');
  git(repo, 'commit', '-q', '-m', 'feat: the parser (#41)');
  eq(nowOf(), [null, 'the note of 1-csv-export (#41 has landed since)'], `once it landed on ${held}, the note is left out, and the thread of the vision told`);
  eq(nowOf('{"efforts":{"1-csv-export":{"thread":"running","why":"runs the full suite"}}}'), ['runs the full suite', null], 'what a beat says of a running thread stands in its place');
  says('reads what #41 gave');
  eq(nowOf(), ['reads what #41 gave', null], 'a note written after that landing is true');
  // Merged with a merge commit, its own commits are older than the note; the merge is not.
  git(repo, 'checkout', '-q', '-b', '42-lexer');
  write(repo, '.aep/efforts/42-lexer/spec.md', '---\nstatus: implemented\ntitle: The lexer\n---\n\n# Outcome\n\nIt lexes.\n');
  git(repo, 'add', '.aep/efforts/42-lexer');
  const long = new Date(Date.now() - 2 * 86400000).toISOString();
  spawnSync('git', ['commit', '-q', '-m', 'feat: the lexer'], { cwd: repo, windowsHide: true, env: { ...ENV, GIT_COMMITTER_DATE: long, GIT_AUTHOR_DATE: long } });
  git(repo, 'checkout', '-q', held);
  says('waiting for #42', 5 * MIN);
  eq(nowOf()[0], 'waiting for #42', 'a wait for one still on its branch is shown');
  git(repo, 'merge', '-q', '--no-ff', '-m', 'Merge the lexer', '42-lexer');
  git(repo, 'branch', '-D', '42-lexer');
  eq(nowOf()[1], 'the note of 1-csv-export (#42 has landed since)', 'and is over once a merge commit brought it');
  says('reads what #41 gave');
  eq(nowOf('{"efforts":{"1-csv-export":{"thread":"waiting","why":"a check in CI"}}}')[0], null, 'under a wait the beat words itself, no note says otherwise');
  says('writes the rows', 3 * 60 * MIN);
  eq(nowOf()[1], 'the note of 1-csv-export (more was committed since)', 'work committed hours after a note says it is over');
  says('plans the columns');
  const noteSpec = path.join(opened.out.surface, '.aep', 'efforts', '1-csv-export', 'spec.md');
  const noteSpecText = read(noteSpec);
  fs.writeFileSync(noteSpec, noteSpecText.replace('title: CSV export', 'title: CSV export\nstage: review'), 'utf8');
  eq(nowOf()[1], 'the note of 1-csv-export (it reached another stage since)', 'and so does another stage');
  fs.writeFileSync(noteSpec, noteSpecText, 'utf8');
  says('checking the header row');

  // The timer: one general message from the template, for a vision and for an effort.
  const armed = json(run(repo, 'alpha', '--timer', '--json').stdout);
  eq([armed?.title, armed?.every, armed?.everyMs, armed?.message?.split('\n')[0]], ['Vision alpha \u00b7 First playable \u00b7 heartbeat', '1h', 3600000, '/aep:vision alpha: heartbeat'], 'a vision\'s timer has its title, interval and call');
  ok(/not the human/.test(armed.message) && armed.message.includes('catchup alpha --beat') && !/\{\{|undefined|csv-export|sound|Prove|Build/.test(armed.message), 'its message says a timer sent it and how to beat, and names nothing being worked on', armed.message);
  ok(/is off/.test(run(repo, '1-csv-export', '--timer').stdout), 'an effort with no heartbeat has no timer');
  const own = path.join(opened.out.surface, '.aep', 'efforts', '1-csv-export', 'spec.md');
  const ownText = read(own);
  fs.writeFileSync(own, ownText.replace('title: CSV export', 'title: CSV export\nheartbeat: 15m') + '\n# Heartbeat\n\nSay the row count.\n', 'utf8');
  const its = json(run(repo, '1-csv-export', '--timer', '--json').stdout);
  eq([its?.title, its?.everyMs, its?.message?.split('\n')[0]], ['#1 \u00b7 CSV export \u00b7 heartbeat', 900000, '/aep:catchup 1-csv-export: heartbeat'], 'an effort\'s own timer, the same way');
  eq(its.message.replaceAll('/aep:catchup 1-csv-export', '/aep:vision alpha').replaceAll('1-csv-export', 'alpha').replace('#1 \u00b7 CSV export', 'Vision alpha \u00b7 First playable'), armed.message, 'and the message is the same but for the name');
  ok(/one vision or one effort/.test(run(repo, 'all', '--timer').stdout), 'a timer for everything is refused');
  const extra = write(repo, '.aep/references/heartbeat.md', '---\nuse-when: "a heartbeat beats here"\n---\n\n# Heartbeat\n\nRead the nightly run.\n');
  ok(/^also, as they say: \.aep\/references\/heartbeat\.md$/m.test(run(repo, 'alpha', '--beat', '--input', inputFile).stdout) && /^also, as they say: \.aep\/references\/heartbeat\.md, "# Heartbeat" in its spec$/m.test(run(repo, '1-csv-export', '--beat').stdout), 'a beat names what the project adds, and what the effort adds');
  eq([json(run(repo, 'alpha', '--timer', '--json').stdout).message, /^also/m.test(run(repo, 'alpha').stdout)], [armed.message, false], 'the message stays the same, and a catch-up the human asked for does none of it');
  fs.rmSync(extra);
  fs.writeFileSync(own, ownText, 'utf8');
  r = run(repo, 'nothing-here');
  ok(r.code === 1 && /no open vision or effort is named nothing-here\. Open here: alpha, 1-csv-export/.test(r.stdout + r.stderr), 'an unknown name is refused, with what is open', r);
  r = node(script, ['catchup', '1-csv-export', '--html', '--input', '-'], { cwd: repo, input: '{"efforts":{"1-csv-export":{"now":"writing"}}}' });
  ok(r.code === 0 && r.stdout.startsWith('--- for you') && /--- the page ---\n<!doctype html><meta charset="utf-8"><link rel="stylesheet"[\s\S]*Writing/.test(r.stdout) && !/<style|<svg/.test(r.stdout), '--input - reads standard input, and --html prints the page alone, linked to the look', r);
  ok(/^show: the page below, passed whole as the html, not as a path\./m.test(r.stdout), 'and says to show it', r);
  const asJson = json(run(repo, 'alpha', '--json').stdout);
  eq([asJson?.efforts?.[0]?.title, asJson?.scope?.title], ['#1 · CSV export', 'Vision alpha · First playable'], '--json gives the report as data');

  // A missed beat is said by status and by a session that starts.
  const recordFile = contract.catchupFile(path.join(repo, '.aep'), 'vision.alpha');
  const record = json(read(recordFile));
  ok(/vision alpha[^\n]*heartbeat every 1h, last at \d\d:\d\d\)/.test(aep(repo, 'status').out), 'status gives the last beat', aep(repo, 'status').out);
  fs.writeFileSync(recordFile, JSON.stringify({ ...record, beat: { ...record.beat, at: record.beat.at - 3 * 60 * MIN } }), 'utf8');
  ok(/last at [^\n]*: overdue, arm its timer again/.test(aep(repo, 'status').out), 'status says a beat is overdue', aep(repo, 'status').out);
  const session = () => json(node(path.join(HOOKS, 'session.mjs'), [], { cwd: repo, input: JSON.stringify({ cwd: repo }) }).stdout)?.hookSpecificOutput?.additionalContext ?? '';
  let told = session();
  ok(/vision alpha[^\n]*its thread's name: "Vision alpha · First playable"[^\n]*its heartbeat is overdue \(every 1h/.test(told) && /effort 1-csv-export[^\n]*its thread's name: "#1 · CSV export"/.test(told), 'a session that starts after a missed beat is told, and told each thread\'s name', told);
  const titled = (cwd, now) => json(node(path.join(HOOKS, 'session.mjs'), [], { cwd, input: JSON.stringify({ cwd, ...(now ? { session_title: now } : {}) }) }).stdout)?.hookSpecificOutput ?? {};
  const inWork = titled(opened.out.surface);
  ok(inWork.sessionTitle === '#1 · CSV export' && /this thread's name: "#1 · CSV export"; where it has another, rename it now/.test(inWork.additionalContext), 'a session that starts in an effort\'s worktree is given its name, and told to rename a thread that has another', inWork);
  eq([titled(opened.out.surface, '#1 · An older subject').sessionTitle, titled(opened.out.surface, 'my own words').sessionTitle, titled(opened.out.surface, '#1 · CSV export').sessionTitle, titled(repo).sessionTitle], ['#1 · CSV export', undefined, undefined, undefined], 'a name AEP gave follows the subject; one the person gave, the right one, and the main checkout\'s session are left');
  fs.writeFileSync(recordFile, JSON.stringify({ ...record, beat: { ...record.beat, at: record.beat.at - 3 * 60 * MIN, timer: 'pause' } }), 'utf8');
  told = session();
  ok(!/overdue/.test(told) && /its heartbeat is paused: once work runs again, run a beat/.test(told), 'a heartbeat that paused is not overdue, and a session is told what starts it again', told);

  // The settings files, nearest last, and what check says.
  write(repo, '.aep/settings.md', '---\ntracker: none\nheartbeat: { every: 2h, report: always }\n---\n\n# Settings\n');
  write(repo, '.aep/settings.local.md', '---\nheartbeat: { wake: off }\n---\n\n# Mine\n');
  const beats = () => { const board = aep(repo, 'status', '--json').out.boards[0]; return [board.visions[0].beat, board.efforts[0].beat ?? null].map((b) => b && [b.every, b.wake, b.report]); };
  eq(beats(), [['1h', 'off', 'always'], null], 'the vision\'s interval, the person\'s wake and the team\'s report hold together; an effort has none by itself');
  ok(/heartbeat[^\n]*settings\.local\.md/.test(aep(repo, 'settings').out), 'aep settings shows the heartbeat and its file', aep(repo, 'settings').out);
  const spec = path.join(opened.out.surface, '.aep', 'efforts', '1-csv-export', 'spec.md');
  const kept = read(spec);
  fs.writeFileSync(spec, kept.replace('title: CSV export', 'title: CSV export\nheartbeat: 15m'), 'utf8');
  eq(beats()[1], ['15m', 'off', 'always'], 'an effort\'s own heartbeat turns its on, over the same settings');
  fs.writeFileSync(spec, kept.replace('title: CSV export', 'title: "12: CSV"\nheartbeat: { every: 5m }').replace('value: 90%', 'value: most'), 'utf8');
  const checked = node(script, ['check'], { cwd: opened.out.surface });
  ok(checked.code === 1 && /title starts with a number/.test(checked.stdout) && /heartbeat is /.test(checked.stdout) && /measures, rows: value is "most"/.test(checked.stdout), 'check names a bad title, heartbeat and measure', checked);
});

section('spec-behind', () => {
  const repo = installedRepo('spec-behind');
  draft(repo, 'told', ['it works'], 'time: 2h\n');
  const { surface } = aepIn(repo)(repo, 'open', 'told').out;
  const spec = path.join(surface, '.aep', 'efforts', '1-told', 'spec.md');
  const hook = (command, cwd = surface, more = {}) => json(node(path.join(HOOKS, 'guard.mjs'), [], { cwd, input: JSON.stringify({ tool_name: 'Bash', tool_input: { command }, cwd, ...more }) }).stdout)?.hookSpecificOutput ?? null;
  const commit = (n) => { write(surface, `f${n}.txt`, 'x'); const said = hook('git add -A && git commit -m "feat: x"'); git(surface, 'add', '-A'); git(surface, 'commit', '-q', '-m', `feat: ${n}`); return said; };
  eq([commit(1), commit(2)], [null, null], 'two commits that leave the spec alone are nobody\'s business');
  const third = commit(3);
  ok(/commit 3 in a row that leaves the spec of 1-told/.test(third?.additionalContext) && /0 of \d+ checks ticked/.test(third.additionalContext) && third.permissionDecision === undefined, 'the third gets one line beside it, and is not stopped', third);
  eq(commit(4), null, 'the next does not');
  write(repo, 'base.txt', 'x');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'base');
  git(surface, 'merge', '-q', '--no-edit', 'main');
  ok(/commit 5|^$/.test(hook('git commit -m x')?.additionalContext ?? '') && hook('git status') === null && hook('echo "git commit"') === null, 'a merge of the base counts for nothing, nor does another command');
  write(surface, 'f5.txt', 'x');
  git(surface, 'add', '-A');
  git(surface, 'commit', '-q', '-m', 'five');
  fs.appendFileSync(spec, '\n', 'utf8');
  eq(hook('git commit -am "feat: with its spec"'), null, 'a commit that brings the spec with it is left alone');
  git(surface, 'checkout', '-q', '--', spec);
  ok(/commit 6 in a row/.test(hook(`git -C "${surface.replace(/\\/g, '/')}" commit -m x`, repo)?.additionalContext ?? ''), 'and git -C from the main checkout is read too');
});

section('grants', async () => {
  const hook = await import(pathToFileURL(path.join(HOOKS, 'grants.mjs')).href);
  const { afterRefusal, decide } = await import(pathToFileURL(path.join(HOOKS, 'guard.mjs')).href);
  const repo = installedRepo('grants');
  const aep = aepIn(repo);
  const run = (event, cwd = repo) => json(node(path.join(HOOKS, 'grants.mjs'), [], { cwd, input: JSON.stringify({ hook_event_name: 'PostToolUse', tool_name: 'AskUserQuestion', cwd, ...event }) }).stdout)?.hookSpecificOutput?.additionalContext ?? null;
  const pick = (questions, label, cwd) => run({ tool_input: { questions }, tool_response: { questions, answers: { [questions[0].question]: label } } }, cwd);
  const fieldsOf = (file) => ['merge', 'bypass', 'allow'].map((field) => new RegExp(`^${field}: (.*?) +#`, 'm').exec(read(file))?.[1] ?? null);

  // Asked before there is a spec: kept, and the effort opens with it.
  const early = aep(repo, 'grants', 'export').out;
  eq(early.ask.questions, [hook.questionFor({ effort: 'export' })], 'the script asks what the hook knows, word for word');
  ok(/aep open puts it in the spec/.test(pick(early.ask.questions, 'Merge when checks pass')), 'an answer given before the spec is kept');
  draft(repo, 'export', ['it works'], 'merge: human   # the template\n');
  const { surface, merge } = aep(repo, 'open', 'export').out;
  const spec = path.join(surface, '.aep', 'efforts', '1-export', 'spec.md');
  ok(merge === 'auto' && /^merge: auto +# the human's answer/m.test(git(surface, 'show', 'HEAD:.aep/efforts/1-export/spec.md')) && !fs.existsSync(path.join(repo, '.aep', 'scratch', 'export')), 'and the effort opens with it, committed', [merge, read(spec)]);

  // Asked in a session that sits in another repository: the question says where, and the answer goes there.
  const apart = installedRepo('grants-apart');
  draft(apart, 'export');
  const apartSpec = path.join(aepIn(apart)(apart, 'open', 'export').out.surface, '.aep', 'efforts', '1-export', 'spec.md');
  const elsewhere = aepIn(apart)(apart, 'grants', 'export', '--elsewhere').out.ask.questions;
  eq(elsewhere, [hook.questionFor({ effort: '1-export', project: elsewhere[0].question.split(' in the project ')[1]?.replace(/ do without.*/, '') })], 'the script names the other project as the hook reads it');
  const untouched = read(spec);
  ok(/Recorded by a hook/.test(pick(elsewhere, 'Go on by itself')) && /^merge: auto/m.test(read(apartSpec)) && read(spec) === untouched, 'an answer about another project\'s effort is written there, and not in one here of the same name');
  ok(/is not the main checkout/.test(pick([{ ...elsewhere[0], question: elsewhere[0].question.replace('grants-apart', 'grants-gone') }], 'Go on by itself')), 'a project that is not there records nothing');
  ok(/--elsewhere prints there/.test(pick([hook.questionFor({ effort: '9-far' })], 'Go on by itself')), 'and where an effort is not here, the agent hears how to ask');
  eq(decide('AskUserQuestion', { questions: elsewhere, answers: { [elsewhere[0].question]: 'Go on by itself' } }, { cwd: repo }).decision, 'deny', 'no agent answers that one either');

  // Asked again, with more: the answer goes in the open spec, from any checkout.
  const wide = aep(repo, 'grants', '1-export', '--for', 'release,publish').out;
  eq(wide.ask.questions, [hook.questionFor({ effort: '1-export', acts: ['publish', 'release'] })], 'other acts are offered by name');
  ok(/Recorded by a hook from the human's answer, in .*1-export.*merge: auto, bypass: allowed, product: effort, allow: \[publish, release\]/.test(pick(wide.ask.questions, 'All of that, and publish, release')), 'the answer is recorded and said');
  eq(fieldsOf(spec), ['auto', 'allowed', '[publish, release]'], 'in the spec, whose lines say whose they are');
  const once = read(spec);
  pick(wide.ask.questions, 'All of that, and publish, release', surface);
  eq(read(spec), once, 'and recorded twice it changes nothing');
  eq(aep(surface, 'check').code, 0, 'the check reads it');
  ok(/allow: publish, release/.test(aep(repo, 'grants', '1-export').out.summary) && aep(repo, 'grants', '1-export').out.ask.questions[0].options.length === 4, 'what was given is offered again');
  pick(wide.ask.questions, 'Ask me each time');
  eq(fieldsOf(spec), ['human', 'never', '[]'], 'and taking it back is one answer too');
  ok(/no act to grant/.test(aep(repo, 'grants', '1-export', '--for', 'everything').out.stop), 'an act nobody knows is not offered');

  // A later answer is the last word, wherever the first one was kept.
  pick(aep(repo, 'grants', 'late').out.ask.questions, 'Merge when checks pass');
  draft(repo, 'late');
  ok(/aep open carries it/.test(pick(aep(repo, 'grants', 'late').out.ask.questions, 'Ask me each time')), 'an answer goes in the draft once there is one');
  const late = aep(repo, 'open', 'late').out;
  eq([late.merge, fs.existsSync(path.join(repo, '.aep', 'scratch', 'late'))], ['human', false], 'and an earlier yes does not come back when it opens');
  const slug = aep(repo, 'grants', 'late').out;
  ok(/Recorded .*2-late/.test(pick(slug.ask.questions, 'Merge when checks pass')) && /^merge: auto/m.test(read(path.join(late.surface, '.aep', 'efforts', '2-late', 'spec.md'))), 'an open effort is found by its slug');
  // A block list under allow: goes with its field, and a draft with one opens whole.
  pick(aep(repo, 'grants', 'listed').out.ask.questions, 'Merge when checks pass');
  draft(repo, 'listed', ['a'], 'allow:\n  - release\n');
  const listed = aep(repo, 'open', 'listed').out;
  const lines = read(path.join(listed.surface, '.aep', 'efforts', '3-listed', 'spec.md'));
  ok(/^allow: \[\] +# the human's answer/m.test(lines) && !/- release/.test(lines) && aep(listed.surface, 'check').code === 0, 'a list of lines in a draft goes with it', lines.slice(0, 300));

  // The checkout with the effort's branch gets it, whatever its folder is called, and not one stacked on it.
  const odd = path.join(repo, '.aep', 'worktrees', 'zz-rt');
  git(repo, 'worktree', 'move', late.surface, odd);
  git(repo, 'worktree', 'add', '-q', '-b', '6-six', path.join(repo, '.aep', 'worktrees', '6-six'), '2-late');
  pick(aep(repo, 'grants', '2-late').out.ask.questions, 'Go on by itself');
  const at = (tree) => /^bypass: (\w+)/m.exec(read(path.join(repo, '.aep', 'worktrees', tree, '.aep', 'efforts', '2-late', 'spec.md')))?.[1] ?? null;
  ok(at('zz-rt') === 'allowed' && at('6-six') !== 'allowed', 'the answer goes to the effort\'s own checkout', [at('zz-rt'), at('6-six')]);
  // With no checkout on its branch, though another branch of it has one, the answer is committed on the branch.
  draft(repo, 'away', ['a'], 'allow:\n  - release\n');
  const away = aep(repo, 'open', 'away').out;
  const second = `${away.effort}.second`;
  const awayRel = `.aep/efforts/${away.effort}/spec.md`;
  const awayText = (ref = away.effort) => git(repo, 'show', `${ref}:${awayRel}`);
  const awayLines = (ref) => ['merge', 'bypass', 'allow'].map((field) => new RegExp(`^${field}: +(\\S.*?) *(#|$)`, 'm').exec(awayText(ref))?.[1] ?? null);
  git(away.surface, 'checkout', '-q', '-b', second);
  const [first, others] = [git(repo, 'rev-parse', away.effort), awayText()];
  const awayAsk = aep(repo, 'grants', away.effort).out?.ask?.questions ?? [hook.questionFor({ effort: away.effort, acts: ['release'] })];
  write(repo, '.aep/scratch/away/grants.json', '{"merge":"auto","bypass":"allowed"}');
  const heard = pick(awayAsk, 'Go on by itself');
  ok(!fs.existsSync(path.join(repo, '.aep', 'scratch', 'away', 'grants.json')), 'and one kept from before it had a spec goes, since it is no longer the last word');
  eq(aep(repo, 'grants', away.effort).out.into?.file ?? null, null, 'and a hook of an older release gets no file to write in some other checkout');
  ok(/Recorded by a hook/.test(heard) && /Push that branch/.test(heard), 'an answer for an effort whose branch no checkout has is recorded', heard);
  eq([awayLines(), aep(repo, 'grants', away.effort).out.merge], [['auto', 'allowed', '[]'], 'spec'], 'in the spec on its branch, where it holds at once');
  eq([git(repo, 'rev-parse', `${away.effort}~1`), git(repo, 'diff', '--name-only', `${away.effort}~1`, away.effort), git(away.surface, 'status', '--porcelain'), git(repo, 'rev-parse', second)], [first, awayRel, '', first], 'as one commit of that file alone, no checkout or other branch touched');
  const body = (text) => text.slice(text.indexOf('\n---', 4));
  eq(body(awayText()), body(others), 'and the spec under it is as it was');
  const headThen = git(repo, 'rev-parse', away.effort);
  pick(awayAsk, 'Go on by itself');
  eq(git(repo, 'rev-parse', away.effort), headThen, 'recorded twice it changes nothing');
  pick(awayAsk, 'Ask me each time');
  eq([awayLines(), aep(repo, 'grants', away.effort).out.merge], [['human', 'never', '[]'], null], 'and a later no holds at once too');
  // A rebase holds its branch, though no checkout shows it: there nothing is written, and it is said.
  const change = (text) => {
    write(away.surface, 'clash.txt', text);
    git(away.surface, 'add', 'clash.txt');
    git(away.surface, 'commit', '-q', '-m', text);
  };
  git(away.surface, 'checkout', '-q', away.effort);
  change('mine');
  git(away.surface, 'checkout', '-q', '-b', 'clash', 'HEAD~1');
  change('theirs');
  git(away.surface, 'checkout', '-q', away.effort);
  spawnSync('git', ['rebase', 'clash'], { cwd: away.surface, encoding: 'utf8' });
  const during = git(repo, 'rev-parse', away.effort);
  const refused = pick(awayAsk, 'Go on by itself');
  ok(/Nothing was recorded for/.test(refused) && git(repo, 'rev-parse', away.effort) === during, 'a branch in the middle of a rebase is left alone, and the agent hears that nothing was recorded', refused);
  git(away.surface, 'rebase', '--abort');

  // A finished one takes no answer.
  write(repo, '.aep/efforts/8-eight/spec.md', '---\nstatus: implemented\n---\n\n# Checks\n\n- [x] a: b\n');
  ok(/8-eight is finished/.test(aep(repo, 'grants', '8-eight').out.stop) && /Nothing was recorded for 8-eight: 8-eight is finished/.test(pick([hook.questionFor({ effort: '8-eight' })], 'Merge when checks pass')) && !fs.existsSync(path.join(repo, '.aep', 'scratch', 'eight')), 'a finished effort takes no answer');

  // A vision's answer is for all of its efforts, and there an effort sends the question.
  write(repo, '.aep/visions/alpha.md', '---\r\nstatus: active\r\nallow:\r\n  - stack\r\ntitle: Alpha\r\n---\r\n\r\n# Vision\r\n');
  const vision = aep(repo, 'grants', 'alpha').out;
  ok(vision.ask.questions[0].question === 'What may every effort of the vision alpha do without asking you again?' && /tell any that waits to go on/.test(pick(vision.ask.questions, 'Go on by itself')), 'a vision is asked once for every effort');
  const file = path.join(repo, '.aep', 'visions', 'alpha.md');
  eq([fieldsOf(file), /- stack/.test(read(file)), /title: Alpha\r\n/.test(read(file)), /[^\r]\n/.test(read(file))], [['auto', 'allowed', '[]'], false, true, false], 'a list of lines is replaced whole, and the rest is as it was');

  draft(repo, 'under', ['a'], 'vision: alpha\n');
  const under = aep(repo, 'open', 'under').out;
  eq(aep(repo, 'grants', under.effort).out.ask.questions, aep(repo, 'grants', 'alpha').out.ask.questions, 'an effort of a vision asks for all of them');
  // An effort with a yes of its own is asked about by itself, and each side says what the other still allows.
  draft(repo, 'own', ['a'], 'vision: alpha\nmerge: auto\n');
  const own = aep(repo, 'open', 'own').out;
  const ownSpec = path.join(own.surface, '.aep', 'efforts', own.effort, 'spec.md');
  ok(new RegExp(`${own.effort} has a yes of its own in its spec`).test(pick(aep(repo, 'grants', 'alpha').out.ask.questions, 'Ask me each time')), 'taking a vision\'s yes back says which effort keeps one');
  const mine = aep(repo, 'grants', own.effort).out;
  eq([mine.merge, mine.ask.questions[0].question], ['spec', `What may effort ${own.effort} of the vision alpha do without asking you again?`], 'and that effort says it merges itself, and is asked about by itself');
  pick(aep(repo, 'grants', 'alpha').out.ask.questions, 'Go on by itself');
  // Its own answer wins over the vision's both ways: for land, for the guard, and until it is given back.
  eq(mine.ask.questions, [hook.questionFor({ effort: own.effort, under: 'alpha' })], 'in the hook\'s words');
  const { grantAt } = await import(pathToFileURL(path.join(HOOKS, 'guard.mjs')).href);
  const now = () => {
    git(own.surface, 'commit', '-q', '-am', 'the answer');
    const { merge, bypass, product } = aep(repo, 'grants', own.effort).out;
    return [merge, bypass, product, grantAt(git(own.surface, 'rev-parse', 'HEAD'), git(repo, 'rev-parse', 'main'), repo)];
  };
  ok(/grants: own, merge: human/.test(pick(mine.ask.questions, 'Ask me each time')), 'the stricter answer is recorded as its own');
  eq(now(), [null, null, null, { merge: false, bypass: false }], 'and holds it back, though the vision may merge');
  pick(mine.ask.questions, 'Merge when checks pass');
  eq(now(), ['spec', null, null, { merge: true, bypass: false }], 'merging alone is merging alone, though the vision may do more');
  pick(aep(repo, 'grants', own.effort, '--own').out.ask.questions, 'The same as its vision');
  eq(now(), ['vision alpha', 'vision alpha', 'vision alpha', { merge: true, bypass: true }], 'and given back, it has what the vision has');
  ok(fieldsOf(ownSpec)[0] === 'human' && aep(own.surface, 'check').code === 0, 'its spec says so, and the check reads it');
  // An effort of the vision with no checkout: its own answer is on its branch, and the vision's says it still stands.
  git(under.surface, 'checkout', '-q', '-b', `${under.effort}.second`);
  pick(aep(repo, 'grants', under.effort, '--own').out.ask.questions, 'Go on by itself');
  ok(aep(repo, 'grants', under.effort).out.ask.questions[0].question.includes(' of the vision alpha') && new RegExp(`${under.effort}.* yes of `).test(pick(aep(repo, 'grants', 'alpha').out.ask.questions, 'Ask me each time')), 'one with no checkout keeps its own answer too, and the vision\'s says so');
  pick(aep(repo, 'grants', 'alpha').out.ask.questions, 'Go on by itself');
  pick(aep(repo, 'grants', under.effort, '--own').out.ask.questions, 'The same as its vision');
  git(under.surface, 'checkout', '-q', under.effort);
  // A folder deleted by hand leaves git's record of it: that is no checkout either.
  git(repo, 'worktree', 'add', '-q', '-b', '77-gone', path.join(repo, '.aep', 'worktrees', '77-gone'), 'main');
  write(repo, '.aep/worktrees/77-gone/.aep/efforts/77-gone/spec.md', '---\nstatus: accepted\nvision: alpha\n---\n\n# Checks\n\n- [ ] a\n');
  git(path.join(repo, '.aep', 'worktrees', '77-gone'), 'add', '-A');
  git(path.join(repo, '.aep', 'worktrees', '77-gone'), 'commit', '-q', '-m', 'a spec');
  fs.rmSync(path.join(repo, '.aep', 'worktrees', '77-gone'), { recursive: true, force: true });
  ok(/Recorded/.test(pick(aep(repo, 'grants', '77-gone', '--own').out.ask.questions, 'Go on by itself')) && /77-gone/.test(aep(repo, 'grants', 'alpha').out.still ?? ''), 'an effort whose folder was deleted by hand takes an answer, and the vision\'s names its yes');
  // What nobody would read is not kept.
  git(repo, 'update-ref', 'refs/remotes/origin/12-afar', 'HEAD');
  ok(/no open effort is called 12-afar/.test(aep(repo, 'grants', '12-afar').out.stop) && /afar is 12-afar/.test(aep(repo, 'grants', 'afar').out.stop) && /Nothing was recorded for afar/.test(pick([hook.questionFor({ effort: 'afar' })], 'Ask me each time')) && !fs.existsSync(path.join(repo, '.aep', 'scratch', 'afar')), 'an effort only the remote has takes no answer until it is open here');
  write(repo, '.aep/scratch/own/grants.json', '{"merge":"human"}');
  ok(/ask once more, aep grants/.test(aep(repo, 'open', own.effort).out.summary) && !fs.existsSync(path.join(repo, '.aep', 'scratch', 'own', 'grants.json')), 'and one kept before it was known here is asked for again, never lost in silence');
  eq(hook.withGrants('---\nallow:\n  - release\n\n  # and\n  - publish\n\n# note\ntitle: x\n---\n', { allow: [] }, 'D').split('\n').slice(1, 5).map((line) => line.split(' #')[0].trim()), ['allow: []', '', '# note', 'title: x'], 'a list with a gap in it goes whole, and what follows it stays');
  ok(/grants: own, merge: human/.test(pick([hook.questionFor({ effort: under.effort })], 'Ask me each time')) && /^grants: own/m.test(read(path.join(under.surface, '.aep', 'efforts', under.effort, 'spec.md'))), 'and an answer for it alone, asked before its vision had it, is its own');
  ok(/write grants: own and merge: human in its spec/.test(pick([hook.questionFor({ effort: under.effort })], 'no, ask me')) && /take back in its file each line/.test(pick([hook.questionFor({ vision: 'alpha' })], 'no')), 'a no in their own words says which lines hold it');

  // Only that question, only a picked option, only from a person.
  const [asked] = vision.ask.questions;
  const before = read(file);
  const reworded = { ...asked, options: asked.options.map((option, i) => (i ? option : { ...option, description: 'It only asks.' })) };
  ok(/Nothing was recorded: the question was not the one/.test(pick([reworded], 'Merge when checks pass')) && /in their own words/.test(pick([asked], 'yes but not on Fridays')) && read(file) === before, 'another wording, or an answer in their own words, records nothing');
  eq(pick([{ ...asked, header: 'Launch', question: 'Launch now?' }], 'Yes'), null, 'and any other question is not AEP\'s');
  const guard = (tool, input) => decide(tool, input, { cwd: repo }).decision;
  eq(guard('AskUserQuestion', { questions: [], answers: { [hook.questionFor({ effort: '1-a', under: 'alpha' }).question]: 'Go on by itself' } }), 'deny', 'nor for one effort of a vision');
  eq([guard('AskUserQuestion', { questions: [asked] }), guard('AskUserQuestion', { questions: [asked], answers: { [asked.question]: 'Go on by itself' } }), guard('AskUserQuestion', { questions: [], answers: { 'Which colour?': 'Blue' } })], [null, 'deny', null], 'an agent asks, and never fills the answer in');
  const respond = (answers) => guard('mcp__t3-code__t3_pending_request', { action: 'respond', requestId: 'x', answers });
  eq([respond({ [asked.question]: 'Merge when checks pass' }), respond({ 'Which colour?': 'Blue' })], ['deny', null], 'nor answers it for another thread');
  eq([guard('Bash', { command: 'echo "{}" | node /x/hooks/grants.mjs' }), guard('Bash', { command: 'cd /x/hooks && node grants.mjs' }), guard('Bash', { command: 'cat src/hooks/grants.mjs' })], ['deny', 'deny', null], 'nor runs the hook by hand');

  const plain = ['node scripts/seed-grants.mjs', 'node db/grants.mjs --env dev', 'node --test hooks/grants.mjs', 'node --check src/hooks/grants.mjs', 'git commit -m "run node on hooks/grants.mjs"', 'grep -n node src/hooks/grants.mjs'];
  eq(plain.map((command) => guard('Bash', { command })), plain.map(() => null), 'and nobody else\'s script of that name, nor a check of this one, is stopped');
  eq(guard('Bash', { command: 'node -e "import(\'/x/hooks/grants.mjs\')"' }), 'deny', 'loading it from a line of code is running it');

  // What the runtime refused is said once, and the work goes on.
  const denied = (command, cwd) => node(path.join(HOOKS, 'grants.mjs'), [], { cwd, input: JSON.stringify({ hook_event_name: 'PermissionDenied', session_id: 's1', tool_name: 'Bash', tool_input: { command }, reason: '[Merge Without Review]', cwd }) }).stdout;
  eq(afterRefusal(surface, 's1'), null, 'with nothing refused, nothing is said');
  eq([denied('gh pr merge 1', surface), denied('gh pr merge 2', surface)], ['', ''], 'a refusal is kept in silence');
  eq(afterRefusal(surface, 's2'), null, 'another session is not told');
  const told = json(node(path.join(HOOKS, 'guard.mjs'), [], { cwd: surface, input: JSON.stringify({ session_id: 's1', tool_name: 'Bash', tool_input: { command: 'git status' }, cwd: surface }) }).stdout)?.hookSpecificOutput;
  ok(/refused 2 calls \(\[Merge Without Review\]\)\. Do not look for another way/.test(told?.additionalContext) && told.permissionDecision === undefined && afterRefusal(surface, 's1') === null, 'the next call gets one line, once, and goes through', told);
  eq(aep(repo, 'grants', '1-export').out.refused.map((row) => row.what), ['gh pr merge 1', 'gh pr merge 2'], 'and what was refused is listed beside the question');

  // A helper that picks its own model runs on the roster's.
  const home = path.join(repo, 'home');
  const roster = (...ids) => write(repo, 'home/settings.md', `---\nmodels:\n${ids.map((id, i) => `  - id: ${id}\n    tier: fast\n${i ? '    roles: [scout]\n' : ''}`).join('')}---\n`);
  const helper = (input) => decide('Agent', input, { cwd: repo, aepHome: home });
  eq(helper({ subagent_type: 'web-fetch' }).decision, null, 'with no roster a helper runs as it comes');
  roster('claude-opus-5-6', 'claude-sonnet-5-6');
  ok(helper({ subagent_type: 'web-fetch' }).decision === 'deny' && /Start it again with model: sonnet \(claude-sonnet-5-6\)/.test(helper({ subagent_type: 'web-fetch' }).reason), 'one off the roster is sent back with the scout\'s model', helper({ subagent_type: 'web-fetch' }));
  eq([helper({ subagent_type: 'web-fetch', model: 'sonnet' }).decision, helper({ subagent_type: 'aep:scout' }).decision, helper({}).decision], [null, null, null], 'and one with a model, or that takes the session\'s, goes on');
  roster('claude-haiku-5-5', 'claude-sonnet-5-6');
  eq([helper({ subagent_type: 'web-fetch' }).decision, helper({ subagent_type: 'Explore' }).decision], [null, 'deny'], 'where the roster has the small one it reads pages, and explores only where it scouts');
  const rows = (...entries) => write(repo, 'home/settings.md', `---\nmodels:\n${entries.join('')}---\n`);
  const [big, small] = ['  - id: claude-sonnet-5-6\n    roles: [scout]\n', (roles) => `  - id: claude-haiku-5-5\n    roles:${roles}\n`];
  rows(big, small(' [lookup]   # not a scout'));
  eq([helper({ subagent_type: 'web-fetch' }).decision, helper({ subagent_type: 'Explore' }).decision], [null, 'deny'], 'a small one kept for lookups reads pages and does not explore');
  rows(big, small('\n      - mechanical'));
  ok(/model: sonnet/.test(helper({ subagent_type: 'web-fetch' }).reason), 'one kept for other work reads none');
  rows(small('\n      - lookup\n      - scout'), big);
  eq(helper({ subagent_type: 'Explore' }).decision, null, 'and one that scouts explores');
});

/** A repository with a forge that answers from a file, for what `aep land` reads there. */
function forgedRepo(name) {
  const repo = installedRepo(name);
  const vc = path.join(repo, '.aep', 'settings.md');
  fs.writeFileSync(vc, read(vc).replace(/^tracker: .*$/m, 'tracker: github').replace(/^gate:.*$/m, 'gate: node gate.mjs'), 'utf8');
  if (!/^gate: node gate/m.test(read(vc))) fs.writeFileSync(vc, read(vc).replace(/^tracker: github$/m, 'tracker: github\ngate: node gate.mjs'), 'utf8');
  write(repo, 'gate.mjs', 'process.exit(0);\n');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'tracker and gate');
  const hub = path.join(TMP, `${name}-hub.git`);
  git(TMP, 'init', '-q', '--bare', '-b', 'main', hub);
  git(repo, 'remote', 'add', 'hub', hub);
  git(repo, 'push', '-q', 'hub', 'main');
  git(repo, 'remote', 'set-head', 'hub', 'main');
  const dir = tempDir(`${name}-gh`);
  const fake = write(dir, 'gh.mjs', FAKE_GH);
  const stateFile = path.join(dir, 'state.json');
  const env = { ...ENV, AEP_GH: fake, FAKE_GH_STATE: stateFile };
  return {
    repo, vc,
    forgeIs: (fields) => fs.writeFileSync(stateFile, JSON.stringify({ remote: hub, highest: 0, pr: null, checks: null, ...fields }), 'utf8'),
    merges: () => (fs.existsSync(`${stateFile}.log`) ? read(`${stateFile}.log`) : '').split('\n').filter(Boolean).map((line) => JSON.parse(line)).filter((call) => call[0] === 'pr' && call[1] === 'merge'),
    aep: (cwd, ...cmd) => {
      const result = node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), cmd, { cwd, env });
      return { code: result.code, out: json(result.stdout) ?? result.stdout, err: result.stderr };
    },
  };
}

section('no-credit', () => {
  // A required check GitHub never started is no verdict on the work, and only that is passed.
  const { repo, forgeIs, merges, aep } = forgedRepo('no-credit');
  const PAID = 'The job was not started because recent account payments have failed or your spending limit needs to be increased. Please check the billing section in your settings';
  const url = 'https://github.com/someone/thing/pull/1';
  const check = (job, more = {}) => ({ name: 'build', state: 'FAILURE', bucket: 'fail', link: `https://github.com/someone/thing/actions/runs/9/job/${job}`, ...more });
  forgeIs({});
  draft(repo, 'thing', ['it works'], 'merge: auto\n');
  const { surface, effort } = aep(repo, 'open', 'thing').out;
  const spec = path.join(surface, '.aep', 'efforts', effort, 'spec.md');
  tick(spec);
  const forge = (checks, jobs, more = {}) => forgeIs({ branch: effort, pr: { number: 1, url, state: 'OPEN', isDraft: false, ...more }, checks, jobs });
  const twice = () => {
    aep(repo, 'land', effort);
    return aep(repo, 'land', effort).out;
  };
  forge([check(5)], { 5: { steps: [], notes: [PAID] } });
  let r = twice();
  ok(r.state === 'failing' && r.checks.never_started?.[0] === 'build' && /out of credit/.test(r.summary) && /ask the human once/.test(r.next) && merges().length === 0, 'without a yes for it, land says GitHub never started the check, and merges nothing', r);

  fs.writeFileSync(spec, read(spec).replace(/^merge: auto$/m, 'merge: auto\nbypass: allowed'), 'utf8');
  git(surface, 'commit', '-q', '-am', 'the yes');
  // Every one of these is a check that failed, or that nobody can say did not.
  const real = {
    'a step ran': [[check(5)], { 5: { steps: [{ name: 'Run tests' }], notes: [PAID] } }],
    'no word on credit': [[check(5)], { 5: { steps: [], notes: ['The runner lost its connection'] } }],
    'a word about spending that is not GitHub\'s own': [[check(5)], { 5: { steps: [], notes: ['test failed: expected the spending limit to hold'] } }],
    'the job cannot be read': [[check(5)], {}],
    'another repository\'s job': [[check(5, { link: 'https://github.com/other/thing/actions/runs/9/job/5' })], { 5: { steps: [], notes: [PAID] } }],
    'a check that is no job': [[check(5, { link: 'https://ci.example/1' })], { 5: { steps: [], notes: [PAID] } }],
    'one of two failed for real': [[check(5), check(6, { name: 'lint' })], { 5: { steps: [], notes: [PAID] }, 6: { steps: [{ name: 'lint' }], notes: [] } }],
    'one still runs': [[check(5), { name: 'lint', state: 'IN_PROGRESS', bucket: 'pending' }], { 5: { steps: [], notes: [PAID] } }],
  };
  for (const [label, [checks, jobs]] of Object.entries(real)) {
    forge(checks, jobs);
    r = twice();
    ok(['failing', 'waiting'].includes(r.state) && merges().length === 0, `${label}: not passed`, r);
  }
  // Any other service's check is judged by the agent, from that service's own words.
  forge([check(5, { name: 'deploy', link: 'https://ci.example/1', description: 'Build blocked: the plan is out of credits' })], {});
  r = twice();
  ok(r.state === 'failing' && r.checks.said?.[0].says === 'Build blocked: the plan is out of credits' && r.checks.said[0].at === 'https://ci.example/1' && /its service never ran it/.test(r.next) && merges().length === 0, 'another service\'s check comes back in its own words, and the script passes nothing by them', r);
  // The gate that fails here is a verdict, whatever GitHub's account says.
  write(surface, 'gate.mjs', 'process.exit(1);\n');
  git(surface, 'commit', '-q', '-am', 'break it');
  forge([check(5)], { 5: { steps: [], notes: [PAID] } });
  r = aep(repo, 'land', effort);
  ok(r.code === 1 && /gate/.test(r.out.stop ?? '') && merges().length === 0, 'where the repository\'s own gate fails, nothing merges', r.out);
  git(surface, 'revert', '--no-edit', 'HEAD');
  // A bypass passes every rule at once, so it is no script's while anything else holds the merge.
  const checksRule = (...names) => ({ type: 'required_status_checks', parameters: { required_status_checks: names.map((context) => ({ context })) } });
  const holds = {
    'a review is wanted': [{ reviewDecision: 'REVIEW_REQUIRED' }, {}, /a person's review is still wanted/],
    'another required check has not reported': [{}, { rules: [checksRule('build', 'scan')] }, /scan has not reported yet/],
    'a push takes an approval back': [{}, { rules: [{ type: 'pull_request', parameters: { dismiss_stale_reviews_on_push: true, required_approving_review_count: 1 } }] }, /another rule: pull_request/],
    'threads have to be resolved': [{}, { rules: [{ type: 'pull_request', parameters: { required_review_thread_resolution: true } }] }, /another rule: pull_request/],
    'a rule of another kind': [{}, { rules: [checksRule('build'), { type: 'required_signatures' }] }, /another rule: required_signatures/],
    'the older branch protection': [{}, { protected: true }, /has branch protection/],
    'rules nobody can read': [{}, { rules: null }, /could not be read/],
  };
  for (const [label, [more, extra, why]] of Object.entries(holds)) {
    forgeIs({ branch: effort, pr: { number: 1, url, state: 'OPEN', isDraft: false, ...more }, checks: [check(5)], jobs: { 5: { steps: [], notes: [PAID] } }, ...extra });
    r = twice();
    ok(r.state === 'failing' && why.test(r.summary) && /a bypass passes every rule at once/.test(r.next) && merges().length === 0, `${label}: left to the agent`, r);
  }

  forge([check(5)], { 5: { steps: [], notes: [PAID] } });
  r = twice();
  if (r.state !== 'merged') r = aep(repo, 'land', effort).out;
  const landed = git(repo, 'show', `hub/main:.aep/efforts/${effort}/spec.md`);
  ok(merges().length === 1 && merges()[0].includes('--admin') && merges()[0].includes('--match-head-commit'), 'proved, granted and with the gate passed here, it merges, its head pinned', r);
  eq((landed.match(/GitHub never started build, being out of credit; the repository's own gate passed here/g) ?? []).length, 1, 'and why is written once, under # Decisions');
});

/** Lands one granted effort against a forge in that state, to its merge: what land said, and what it left on main. */
const UNPAID = (() => {
  const PAID = 'The job was not started because recent account payments have failed or your spending limit needs to be increased. Please check the billing section in your settings';
  const check = (job, name, bucket = 'fail') => ({ name, state: bucket === 'fail' ? 'FAILURE' : 'SUCCESS', bucket, link: `https://github.com/someone/thing/actions/runs/9/job/${job}` });
  const NOTE = /^- Merged without checks GitHub never started, being out of credit, none of them required: (.*); (.*)$/gm;
  const unpaid = { steps: [], notes: [PAID] };
  const landing = (name, state, before = () => {}, fields = 'merge: auto\n') => {
    const { repo, forgeIs, merges, aep } = forgedRepo(name);
    forgeIs({});
    draft(repo, 'thing', ['it works'], fields);
    const { surface, effort } = aep(repo, 'open', 'thing').out;
    const spec = path.join(surface, '.aep', 'efforts', effort, 'spec.md');
    tick(spec);
    const { review, ...rest } = state;
    const forge = (more = {}) => forgeIs({ branch: effort, pr: { number: 1, url: 'https://github.com/someone/thing/pull/1', state: 'OPEN', isDraft: false, reviewDecision: review ?? '' }, ...rest, ...more });
    before({ spec, surface, forge, land: () => aep(repo, 'land', effort).out });
    forge();
    let r;
    for (let i = 0; i < 4 && r?.state !== 'merged'; i += 1) r = aep(repo, 'land', effort).out;
    const landed = git(repo, 'show', `hub/main:.aep/efforts/${effort}/spec.md`);
    return { r, merges, landed, notes: [...landed.matchAll(NOTE)].map((one) => one.slice(1)), commits: git(repo, 'log', '--format=%s', '--all') };
  };
  return { check, unpaid, landing };
})();

section('no-credit-unrequired', () => {
  // A check nothing requires stops no merge, and one GitHub never started is still written down.
  const { check, unpaid, landing } = UNPAID;
  const none = landing('unrequired', { checks: null, all: [check(5, 'build'), check(6, 'lint'), check(7, 'docs', 'pass'), check(8, 'types'), check(8, 'types')], jobs: { 5: unpaid, 6: { steps: [{ name: 'lint' }], notes: [] }, 8: unpaid } });
  ok(none.r.state === 'merged' && none.merges().length === 1 && !none.merges()[0].includes('--admin') && none.merges()[0].includes('--match-head-commit'), 'with nothing required it merges, and passes no rule to do so', none.r);
  eq(none.notes, [['build, types', "the repository's own gate passed here on what lands"]], 'the checks that never started are written once, and one that ran and failed is not among them');
  ok(none.r.checks.never_started?.join() === 'build,types' && /without build, types, which GitHub never started/.test(none.r.summary), 'and land says so', none.r);

  const again = landing('unrequired-again', { checks: null, all: [check(5, 'build')], jobs: { 5: unpaid } }, ({ spec, surface }) => {
    fs.appendFileSync(spec, '\n# Decisions\n\n- Merged without checks GitHub never started, being out of credit, none of them required: build, types; x\n', 'utf8');
    git(surface, 'commit', '-q', '-am', 'the note of a run cut short');
  });
  eq([again.r.state, again.notes.length], ['merged', 1], 'a run after one that was cut short writes it no second time, though other checks are red by then');

  const some = landing('unrequired-some', { checks: [check(7, 'docs', 'pass')], all: [check(7, 'docs', 'pass'), check(5, 'build')], jobs: { 5: unpaid } });
  ok(some.r.state === 'merged' && some.notes.length === 0 && !/checks never started/.test(some.commits) && some.r.checks.never_started?.join() === 'build', 'where a required check passed, land says it and pushes nothing, which would run that check again', some.r);

  const fine = landing('unrequired-fine', { checks: null, all: [check(6, 'lint')], jobs: { 6: { steps: [{ name: 'lint' }], notes: [] } } });
  ok(fine.r.state === 'merged' && fine.notes.length === 0 && fine.r.checks.never_started === undefined, 'and with none of them there is nothing to say', fine.r);
});

section('no-credit-note', () => {
  // The note is itself a push: it is written only where that costs nothing, and once, whatever cut a run short.
  const { check, unpaid, landing } = UNPAID;
  const red = { checks: null, all: [check(5, 'build')], jobs: { 5: unpaid } };
  const left = (name, more) => {
    const { r, notes, commits } = landing(name, { ...red, ...more });
    return [r.state, r.checks?.never_started?.join(), notes.length, /checks never started/.test(commits)];
  };
  const unwritten = ['merged', 'build', 0, false];
  eq(left('note-approved', { review: 'APPROVED' }), unwritten, 'an approval a push could take back: land names the check and pushes nothing');
  eq(left('note-awaited', { rules: [{ type: 'required_status_checks', parameters: { required_status_checks: [{ context: 'scan' }] } }] }), unwritten, 'nor where the rules require a check that has not reported');
  eq(left('note-unread', { rules: null }), unwritten, 'nor where nobody can read the rules');
  eq(left('note-workflows', { rules: [{ type: 'deletion' }, { type: 'workflows' }] }), unwritten, 'nor under a rule of a kind that may require a run');
});

section('no-credit-cut', () => {
  // Stopped between the writing and the commit: the next run is not held up, and writes its own.
  const { check, unpaid, landing } = UNPAID;
  const red = { checks: null, all: [check(5, 'build')], jobs: { 5: unpaid } };
  // Where land puts a line: under the empty heading the draft has.
  const noted = (text, line) => text.replace('# Decisions\n', () => `# Decisions\n\n${line}\n`);
  const cut = landing('note-cut', red, ({ spec, forge, land }) => {
    forge({ pr: null });
    land();
    fs.writeFileSync(spec, noted(read(spec), "- Merged without checks GitHub never started, being out of credit, none of them required: build, types; the repository's own gate passed here on what lands"), 'utf8');
  });
  eq([cut.r.state, cut.notes.map(([names]) => names)], ['merged', ['build']], 'a note left uncommitted is written again, once, by the run that merges');
  const own = landing('note-own', red, ({ spec, surface, forge, land }) => {
    forge({ pr: null });
    land();
    forge();
    const NOTED = "- Merged without checks GitHub never started, being out of credit, none of them required: build; the repository's own gate passed here on what lands";
    const kept = read(spec);
    const add = (text) => noted(kept, text);
    const theirs = {
      'a line beside it': add(`${NOTED}\n- mine`),
      'a line that only starts like one': add("- Merged past the repository's rules: the human said so by phone"),
      'an edit elsewhere': add(NOTED).replace('it works', 'it works well'),
      'the note moved': `${NOTED}\n${kept}`,
    };
    const lost = Object.entries(theirs).filter(([, text]) => {
      fs.writeFileSync(spec, text, 'utf8');
      const held = land();
      return !/uncommitted changes/.test(held.stop ?? '') || read(spec) !== text;
    }).map(([what]) => what);
    eq(lost, [], 'and words that are not land\'s own, or not where it puts them, are never thrown away');
    fs.writeFileSync(spec, add('- staged'), 'utf8');
    git(surface, 'add', '-A');
    fs.writeFileSync(spec, add(NOTED), 'utf8');
    land();
    ok(/- staged/.test(git(surface, 'show', `:${path.relative(surface, spec).split(path.sep).join('/')}`)), 'nor what is staged');
    git(surface, 'reset', '-q', '--hard');
  });
  eq(own.r.state, 'merged', 'which lands once it is settled');

  // With no gate: nobody looked for unfinished words, so the note stays out rather than take them along.
  const half = landing('note-half', red, ({ spec, surface, forge, land }) => {
    const settings = path.join(surface, '..', '..', 'settings.md');
    fs.writeFileSync(settings, read(settings).replace(/^gate:.*$/m, 'gate: ""'), 'utf8');
    git(path.dirname(settings), 'commit', '-q', '-am', 'no gate');
    git(path.dirname(settings), 'push', '-q', 'hub', 'main');
    git(surface, 'merge', '-q', '--no-edit', 'main');
    forge({ pr: null });
    land();
    fs.writeFileSync(spec, read(spec).replace('it works', 'it works HALF WRITTEN'), 'utf8');
  });
  ok(half.r.state === 'merged' && half.r.checks.never_started?.join() === 'build' && half.notes.length === 0 && !/HALF WRITTEN/.test(half.landed), 'where no gate looked, unfinished words are neither merged nor a new stop', [half.r, half.landed]);

  const past = landing('note-bypass', { checks: [check(5, 'build')], all: [check(5, 'build'), check(6, 'lint')], jobs: { 5: unpaid, 6: unpaid } }, undefined, 'merge: auto\nbypass: allowed\n');
  ok(past.r.state === 'merged' && past.r.checks.never_started?.join() === 'build,lint' && /without build, lint, which GitHub never started/.test(past.r.summary) && past.notes.length === 0, 'under a bypass the ones nothing requires are named too', past.r);
  const dumb = landing('note-error', { ...red, all: 'error' });
  ok(dumb.r.state === 'merged' && /the checks nothing requires could not be read/.test(dumb.r.summary), 'and where they cannot be read, land says that', dumb.r);
});

section('standing', async () => {
  // The human's usual answer: asked in the same way, kept by the hook, put into each new spec by open.
  const hook = await import(pathToFileURL(path.join(HOOKS, 'grants.mjs')).href);
  const guard = await import(pathToFileURL(path.join(HOOKS, 'guard.mjs')).href);
  const repo = installedRepo('standing');
  const aep = aepIn(repo);
  const pick = (questions, label) => json(node(path.join(HOOKS, 'grants.mjs'), [], { cwd: repo, input: JSON.stringify({ hook_event_name: 'PostToolUse', tool_name: 'AskUserQuestion', cwd: repo, tool_input: { questions }, tool_response: { questions, answers: { [questions[0].question]: label } } }) }).stdout)?.hookSpecificOutput?.additionalContext ?? null;
  const specOf = (opened) => read(path.join(opened.surface, '.aep', 'efforts', opened.effort, 'spec.md'));
  const field = (text, name) => new RegExp(`^${name}: (\\S+)`, 'm').exec(text)?.[1] ?? null;

  const project = aep(repo, 'grants', '--new-efforts').out;
  eq(project.ask.questions, [hook.questionFor({ every: true })], 'the project\'s usual answer is asked for in the hook\'s words');
  ok(/new-efforts: go-on/.test(pick(project.ask.questions, 'Go on by itself')) && /^new-efforts: go-on +# the human's answer/m.test(read(path.join(repo, '.aep', 'settings.local.md'))), 'and the hook keeps it in the person\'s own file for the project');
  ok(git(repo, 'status', '--porcelain') === '' && aep(repo, 'check').code === 0, 'which git never sees, and the check reads');
  draft(repo, 'one', ['a'], 'merge: human             # human (or ask, the same); auto: the human let it merge itself\nbypass: never\nallow: []\n');
  const one = aep(repo, 'open', 'one').out;
  eq([field(specOf(one), 'merge'), field(specOf(one), 'bypass'), field(specOf(one), 'product'), one.merge], ['auto', 'allowed', 'effort', 'auto'], 'a new effort opens with it');
  ok(/^merge: auto +# the human's usual answer for this project, written by aep open$/m.test(specOf(one)) && /Without asking, it may merge once the required checks pass; merge past a check that cannot run; make the small product decisions/.test(one.summary) && aep(one.surface, 'check').code === 0, 'the spec says where it came from, and open says what it may do', one.summary);
  draft(repo, 'two');
  const two = aep(repo, 'open', 'two', '--ask').out;
  ok(two.merge === 'human' && /It asks the human before it merges/.test(two.summary), '--ask leaves this one to the human', two.summary);
  pick(aep(repo, 'grants', 'three').out.ask.questions, 'Ask me each time');
  draft(repo, 'three');
  eq(aep(repo, 'open', 'three').out.merge, 'human', 'and their answer for one effort wins over the usual one');
  write(repo, '.aep/visions/alpha.md', '---\nstatus: active\nmerge: human\n---\n\n# Vision\n');
  draft(repo, 'four', ['a'], 'vision: alpha\n');
  eq(aep(repo, 'open', 'four').out.merge, 'human', 'a vision answers for its own efforts');
  pick(project.ask.questions, 'Ask me each time');
  draft(repo, 'five');
  // Asked in a session of another repository, it names this one and is written here alone.
  const apart = installedRepo('standing-apart');
  const theirs = path.join(apart, '.aep', 'settings.local.md');
  const mine = read(path.join(repo, '.aep', 'settings.local.md'));
  const far = aepIn(apart)(apart, 'grants', '--new-efforts', '--elsewhere').out.ask.questions;
  const place = /^What may each new effort in the project (.+) do without asking you again\?$/.exec(far[0].question)?.[1];
  ok(place && !place.includes('\\') && fs.existsSync(path.join(place, '.aep')), 'from another project\'s session the question names the project', far[0].question);
  eq(far, [hook.questionFor({ every: true, project: place })], 'in the hook\'s own words');
  eq(guard.decide('AskUserQuestion', { questions: far, answers: { [far[0].question]: 'Go on by itself' } }, { cwd: repo }).decision, 'deny', 'no agent answers it');
  eq(hook.readQuestion({ ...far[0], question: `What may each new effort in this project in the project ${place} do without asking you again?` }), null, 'one that says this project and names another is not the question');
  eq(['effort $x', 'effort 1-a'].map((what) => hook.readQuestion({ ...hook.questionFor({ effort: '1-a', project: '/w/$& $\' a' }), ...(what === 'effort 1-a' ? {} : { question: 'x' }) })?.project ?? null), [null, '/w/$& $\' a'], 'and a folder with signs in its name stays itself');
  ok(/is not the main checkout/.test(pick([{ ...far[0], question: far[0].question.replace('standing-apart', 'standing-gone') }], 'Go on by itself')), 'a project that is not there records nothing');
  ok(/new-efforts: go-on/.test(pick(far, 'Go on by itself')) && field(read(theirs), 'new-efforts') === 'go-on' && read(path.join(repo, '.aep', 'settings.local.md')) === mine, 'the answer goes into that project\'s file, and not into this one\'s');
  pick(far, 'Go on by itself');
  eq((read(theirs).match(/^new-efforts:/gm) ?? []).length, 1, 'and answered again, it stands there once');

  eq([aep(repo, 'open', 'five').out.merge, field(read(path.join(repo, '.aep', 'settings.local.md')), 'new-efforts')], ['human', 'ask'], 'taken back, the next effort asks');

  // Where a usual answer cannot be given.
  fs.appendFileSync(path.join(repo, '.aep', 'settings.md'), '');
  const team = path.join(repo, '.aep', 'settings.md');
  const before = read(team);
  fs.writeFileSync(team, before.replace(/^---\n/, '---\nnew-efforts: go-on\n'), 'utf8');
  ok(/new-efforts in \.aep\/settings\.md is ignored/.test(JSON.stringify(contract.settingsOf(path.join(repo, '.aep')).problems)), 'the team\'s file gives no one\'s yes');
  fs.writeFileSync(team, before, 'utf8');

  // No yes reaches past one project: one at home is ignored and named, for an AEP upgrade as for anything else.
  const home = tempDir('standing-home');
  write(home, 'settings.md', '---\nnew-efforts: go-on\nupgrades: merge\n---\n');
  const problems = JSON.stringify(contract.settingsOf(path.join(repo, '.aep'), { home }).problems);
  ok(/new-efforts in ~\/\.aep\/settings\.md is ignored: it is one person's answer for one project/.test(problems) && /upgrades in ~\/\.aep\/settings\.md is ignored/.test(problems), 'a yes at home, for every project, is none', problems);

  draft(repo, 'theirs', ['a'], 'merge: human   # they said: ask me before this one\n');
  ok(aep(repo, 'open', 'theirs').out.merge === 'human', 'a no in their own words, in the draft, is not written over by the usual answer');
  // A plugin newer than the repository's scripts still hears the older question.
  const older = hook.olderQuestion({ effort: 'one' });
  ok(/merge: auto, bypass: allowed, allow: \[\]/.test(pick([older], 'Also past a stuck check')), 'the older question is recorded as it was meant');
  eq([hook.fieldsFor('Go on by itself', { older: true }), hook.fieldsFor('Also past a stuck check', {}), hook.fieldsFor('Also past a stuck check', { every: true })], [null, null, null], 'and no option is taken from a question that did not offer it');
  const { decide } = guard;
  const usual = hook.questionFor({ every: true });
  eq(decide('AskUserQuestion', { questions: [usual], answers: { [usual.question]: 'Merge when checks pass' } }, { cwd: repo }).decision, 'deny', 'an agent never fills this in either');
});

section('belongs', async () => {
  // What a vision's session opens is the vision's, by the script and not by anyone's memory.
  const { visionStarted } = await import(pathToFileURL(path.join(HOOKS, 'prompt.mjs')).href);
  eq(['/aep:vision alpha', '/aep:vision alpha: heartbeat', '$aep:vision alpha now', '/aep-vision alpha', 'Upgrade AEP here.\nRead the vision first: C:\\r\\.aep\\visions\\alpha.md. Go.', 'Read the vision first:\n/r/.aep/visions/alpha.md. Go', 'Read the vision first: C:/Users/Jane Doe/r/.aep/visions/alpha.md. Go', 'Read the vision first: `.aep/visions/alpha.md`', '/goal Do it. Read the vision first: "C:/r/.aep/visions/alpha.md"'].map(visionStarted), Array(9).fill('alpha'), 'a message that starts a vision, or a thread for one, names it');
  eq(['what does .aep/visions/alpha.md say?', '/aep:vision', '/aep:vision #12', 'please run /aep:vision alpha', '/aep:effort alpha', 'Read the vision first: .aep/visions/a.md. Read the vision first: .aep/visions/b.md', 'Read the vision first: the notes. Unrelated: C:/x/.aep/visions/other.md'].map(visionStarted), Array(7).fill(null), 'one only spoken of does not');

  const repo = installedRepo('belongs');
  write(repo, '.aep/visions/alpha.md', '---\nstatus: active\nmerge: auto\nproduct: vision\n---\n\n# Vision\n');
  write(repo, '.aep/visions/old.md', '---\nstatus: done\n---\n\n# Old\n');
  const script = path.join(repo, '.aep', 'scripts', 'aep.mjs');
  const as = (session) => (cwd, ...cmd) => json(node(script, cmd, { cwd, env: { ...ENV, AEP_SESSION: session } }).stdout);
  const says = (session, prompt, cwd = repo) => node(path.join(HOOKS, 'prompt.mjs'), [], { cwd, input: JSON.stringify({ hook_event_name: 'UserPromptSubmit', session_id: session, cwd, prompt }) });
  says('s-lead', '/aep:vision alpha: heartbeat');
  says('s-old', '/aep:vision old');
  says('s-none', '/aep:vision ghost');
  says('../../evil', '/aep:vision alpha');
  eq(fs.readdirSync(path.join(repo, '.aep', 'scratch', 'sessions')).sort(), ['s-lead.json', 's-old.json'], 'only a vision the repository has, under a plain session id');
  draft(repo, 'upgrade');
  let r = as('s-lead')(repo, 'open', 'upgrade');
  ok(r.vision === 'alpha' && r.merge === 'auto' && /It belongs to alpha, the vision this session works for/.test(r.summary) && /vision: alpha/.test(git(r.surface, 'show', `HEAD:.aep/efforts/${r.effort}/spec.md`)), 'what the vision\'s session opens is its, committed, with its yes', r.summary);
  // Another session, started for the vision, in its own worktree.
  says('s-thread', 'Do it.\n\nRead the vision first: /x/.aep/visions/alpha.md. You own it.', r.surface);
  draft(repo, 'second');
  eq(as('s-thread')(repo, 'open', 'second').vision, 'alpha', 'so is what a thread it started opens');
  draft(repo, 'apart');
  r = as('s-lead')(repo, 'open', 'apart', '--vision', 'none');
  ok(r.vision === null && r.merge === 'human' && !/^vision:/m.test(read(path.join(r.surface, '.aep', 'efforts', r.effort, 'spec.md'))), '--vision none keeps one out');
  draft(repo, 'stranger');
  r = as('s-other')(repo, 'open', 'stranger');
  ok(r.vision === null && r.merge === 'human' && /It belongs to no vision, and alpha runs here: where it is part of one, aep open 4-stranger --vision alpha/.test(r.summary), 'any other session\'s is nobody\'s, and open says which vision runs here', r.summary);
  draft(repo, 'ended');
  eq(as('s-old')(repo, 'open', 'ended').vision, null, 'a vision that is done takes nothing in');
  // Linked later, once, in its own checkout, and never over someone's unsaved words.
  const spec = path.join(r.surface, '.aep', 'efforts', r.effort, 'spec.md');
  const linked = as('s-other')(repo, 'open', r.effort, '--vision', 'alpha');
  ok(/without asking the human it may merge once the required checks pass/.test(linked.summary) && /give it a row in that file's # Efforts/.test(linked.next), 'an effort that joins a vision hears what it may do now, and what is left to fit', linked);
  ok(linked.vision === 'alpha' && linked.linked === 'committed' && git(r.surface, 'log', '-1', '--format=%s') === 'docs(4-stranger): belongs to alpha', 'an open effort is given to a vision by the same flag', linked);
  eq(node(path.join(r.surface, '.aep', 'scripts', 'index.mjs'), ['--check'], { cwd: r.surface }).code, 0, 'and its index says so');
  const head = git(r.surface, 'rev-parse', 'HEAD');
  as('s-other')(repo, 'open', r.effort, '--vision', 'alpha');
  eq(git(r.surface, 'rev-parse', 'HEAD'), head, 'twice changes nothing');
  ok(/no vision named ghost/.test(as('s-other')(repo, 'open', r.effort, '--vision', 'ghost').stop), 'a vision nobody has is refused');
  fs.appendFileSync(spec, '\nhalf a thought');
  write(repo, '.aep/visions/beta.md', '---\nstatus: active\n---\n\n# Beta\n');
  ok(/commit it with/.test(as('s-other')(repo, 'open', r.effort, '--vision', 'beta').linked) && git(r.surface, 'rev-parse', 'HEAD') === head && /half a thought/.test(read(spec)), 'and words not yet committed stay their writer\'s');

  // The human's no to one effort holds under a vision that says yes, however it came to be the vision's.
  const { grantAt } = await import(pathToFileURL(path.join(HOOKS, 'guard.mjs')).href);
  const { questionFor } = await import(pathToFileURL(path.join(HOOKS, 'grants.mjs')).href);
  const answer = (question, label) => node(path.join(HOOKS, 'grants.mjs'), [], { cwd: repo, input: JSON.stringify({ hook_event_name: 'PostToolUse', tool_name: 'AskUserQuestion', cwd: repo, tool_input: { questions: [question] }, tool_response: { answers: { [question.question]: label } } }) }).stdout;
  const holds = (at) => grantAt(git(at.surface, 'rev-parse', 'HEAD'), git(repo, 'rev-parse', 'main'), repo);
  answer(questionFor({ effort: 'careful' }), 'Ask me each time');
  draft(repo, 'careful');
  const careful = as('s-lead')(repo, 'open', 'careful');
  ok(careful.vision === 'alpha' && careful.merge === 'human' && /It asks the human before it merges/.test(careful.summary) && /^grants: own/m.test(read(path.join(careful.surface, '.aep', 'efforts', careful.effort, 'spec.md'))), 'answered before it opened in the vision\'s session', careful.summary);
  eq(holds(careful), { merge: false, bypass: false }, 'and the guard holds it too');
  draft(repo, 'solo', ['a'], 'merge: human   # they said: ask me first\n');
  const solo = as('s-other')(repo, 'open', 'solo');
  const joined = as('s-other')(repo, 'open', solo.effort, '--vision', 'alpha');
  ok(/the human said no for this one before, and that still holds/.test(joined.summary) && holds(solo).merge === false, 'or before it joined, in their own words', joined.summary);
  // Out and in again, a no and a narrower yes are still theirs, and only the frontmatter is touched.
  const specAt = (at) => path.join(at.surface, '.aep', 'efforts', at.effort, 'spec.md');
  draft(repo, 'narrow');
  const narrow = as('s-lead')(repo, 'open', 'narrow');
  answer(questionFor({ effort: narrow.effort, under: 'alpha' }), 'Merge when checks pass');
  write(repo, '.aep/visions/alpha.md', '---\nstatus: active\nmerge: auto\nbypass: allowed\nproduct: vision\n---\n\n# Vision\n');
  fs.appendFileSync(specAt(narrow), '\nvision: a word of prose\ngrants: another\n');
  git(narrow.surface, 'commit', '-qam', 'the answer');
  as('s-lead')(repo, 'open', narrow.effort, '--vision', 'none');
  ok(/^grants: own/m.test(read(specAt(narrow))) && /\nvision: a word of prose\ngrants: another\n$/.test(read(specAt(narrow))), 'leaving keeps its own answer, and every word of its body', read(specAt(narrow)));
  as('s-lead')(repo, 'open', narrow.effort, '--vision', 'alpha');
  eq(holds(narrow), { merge: true, bypass: false }, 'and back in, it may still only merge');
  answer(questionFor({ effort: narrow.effort, under: 'alpha' }), 'The same as its vision');
  git(narrow.surface, 'commit', '-qam', 'the same');
  const moved = [as('s-lead')(repo, 'open', narrow.effort, '--vision', 'none'), as('s-lead')(repo, 'open', narrow.effort, '--vision', 'alpha')];
  ok(!/said no/.test(moved[1].summary) && holds(narrow).bypass === true, 'the same as its vision is no no', moved[1].summary);
  for (const line of ['ask-1', 'ask-2']) draft(repo, line);
  const asks = [as('s-lead')(repo, 'open', 'ask-1', '--ask'), as('s-other')(repo, 'open', 'ask-2', '--ask')];
  as('s-other')(repo, 'open', asks[1].effort, '--vision', 'alpha');
  eq([asks[0].vision, asks[0].may, holds(asks[0]).merge, holds(asks[1]).merge], ['alpha', null, false, false], '--ask is written down, so a vision\'s yes does not go over it');
  const late = as('s-lead')(repo, 'open', narrow.effort, '--ask');
  const tip = git(narrow.surface, 'rev-parse', 'HEAD');
  as('s-lead')(repo, 'open', narrow.effort, '--ask');
  ok(/It asks the human before it merges now/.test(late.summary) && holds(narrow).merge === false && git(narrow.surface, 'rev-parse', 'HEAD') === tip, 'on an open effort too, once', late.summary);
  write(repo, '.aep/visions/alpha.md', '---\nstatus: active\nmerge: auto\nproduct: vision\n---\n\n# Vision\n');
  // The plain question, answered after it joined, is about this one alone.
  answer(questionFor({ effort: solo.effort }), 'Merge when checks pass');
  answer(questionFor({ effort: solo.effort, under: 'beta' }), 'The same as its vision');
  ok(/^merge: auto/m.test(read(path.join(solo.surface, '.aep', 'efforts', solo.effort, 'spec.md'))) && /^grants: own/m.test(read(path.join(solo.surface, '.aep', 'efforts', solo.effort, 'spec.md'))), 'a question that names another vision than its own records nothing');
  // Taken out again, it has no yes but its own.
  const out = as('s-lead')(repo, 'open', 'upgrade', '--vision', 'none');
  ok(out.left === 'alpha' && /asks the human before it merges/.test(out.summary) && holds(out).merge === false && as('s-lead')(repo, 'open', 'upgrade', '--vision', 'none').left === undefined, 'an open effort is taken out of its vision, once', out);
  as('s-lead')(repo, 'open', 'upgrade', '--vision', 'alpha');

  // A thread is told what it may do as it starts.
  const told = (cwd) => json(node(path.join(HOOKS, 'session.mjs'), [], { cwd, input: JSON.stringify({ cwd, session_id: 's' }) }).stdout)?.hookSpecificOutput?.additionalContext ?? '';
  const mine = path.join(repo, '.aep', 'worktrees', '1-upgrade');
  ok(/without asking the human you may merge once the required checks pass; make the small product decisions inside its goal, each recorded \(the human's yes, from vision alpha\)/.test(told(mine)), 'a session in the effort\'s worktree hears its yes, and whose it is', told(mine).slice(0, 1500));
  ok(/the human merges it/.test(told(path.join(repo, '.aep', 'worktrees', '3-apart'))), 'one with none hears that');
  ok(/vision alpha.*its efforts may, without asking the human: merge once checks pass; make small product decisions/.test(told(repo)), 'and the vision\'s own session hears what its efforts may do');

  // A beat names what the yes does not reach, in one place.
  const { permissionsOf } = await import(pathToFileURL(path.join(SCRIPTS, 'catchup.mjs')).href);
  const board = { efforts: [{ effort: '1-a', vision: 'alpha', merges: false }, { effort: '2-b', vision: null, merges: false }, { effort: '3-c', vision: null, merges: true }], to_try: [{ effort: '9-z', checks: ['play it on a phone'] }] };
  write(repo, '.aep/scratch/refused.jsonl', `${JSON.stringify({ at: Date.now(), effort: '1-a', what: 'git push', reason: 'x' })}\n`);
  const lines = permissionsOf({ type: 'vision', vision: { slug: 'alpha', merge: 'human' } }, board, [board.efforts[0]], path.join(repo, '.aep'));
  ok(lines.length === 4 && /1-a may not merge.*aep grants alpha/.test(lines[0]) && /2-b belongs to no vision/.test(lines[1]) && !/3-c/.test(lines[1]) && /1-a \(1\)/.test(lines[2]) && /9-z: play it on a phone/.test(lines[3]), 'a vision\'s beat lists every yes that is missing, and what waits to be tried', lines);
  eq(permissionsOf({ type: 'effort' }, board, board.efforts, path.join(repo, '.aep')), [], 'an effort\'s own beat does not');
});

section('think-again', async () => {
  // A turn that ends on a question under the human's yes: the facts, once; the agent decides.
  const { endsOnQuestion, thinkAgain } = await import(pathToFileURL(path.join(HOOKS, 'stop.mjs')).href);
  eq(['Shall I add it?', 'Done.\n\nShould I merge **#12**, or wait?', 'I built it. Want me to add saving too? I recommend yes.', 'Which one: `a` or `b`?`'].map(endsOnQuestion), [true, true, true, true], 'a turn that ends by asking');
  eq(['Done.', 'Why did it fail? The cache was old.\n\nFixed, and every test passes.', 'Run:\n\n```\nwhat?\n```', 'See https://x.dev/a?', '', null, 'Why? Because. It works now. All of it.'].map(endsOnQuestion), Array(7).fill(false), 'and one that does not');
  const yes = { state: 'yes', for: '1-a', may: 'merge', product: true, facts: ['1 of 3 checks are ticked'] };
  ok(/You decide which this is/.test(thinkAgain(yes, 'Add it?')) && /1 of 3 checks/.test(thinkAgain(yes, 'Add it?')) && /end the turn with the question as it stands/.test(thinkAgain(yes, 'Add it?')), 'it gives the yes and the facts, and leaves the choice');
  eq([thinkAgain({ state: 'none' }, 'Add it?'), thinkAgain(null, 'Add it?'), thinkAgain({ ...yes, product: false }, 'Which colour?')], [null, null, null], 'with no yes, or one for merging alone and another question, it says nothing');
  ok(thinkAgain({ ...yes, product: false }, 'Shall I merge it?') !== null, 'and speaks where the question is the merge itself');

  const repo = installedRepo('think-again');
  const aep = aepIn(repo);
  const open = (slug, extra) => { draft(repo, slug, ['a', 'b'], extra); return aep(repo, 'open', slug).out.surface; };
  const free = open('free', 'merge: auto\nproduct: effort\n');
  const asks = open('asks', '');
  const stop = (cwd, more = {}) => { const out = node(path.join(HOOKS, 'stop.mjs'), [], { cwd, input: JSON.stringify({ cwd, session_id: 's9', hook_event_name: 'Stop', stop_hook_active: false, last_assistant_message: 'Should I name it Export?', ...more }) }).stdout; return out ? json(out) : null; };
  const sent = stop(free);
  ok(sent?.decision === 'block' && /1-free may, without asking them, merge once the required checks pass; make the small product decisions/.test(sent.reason) && /0 of 2 checks are ticked; next: a/.test(sent.reason), 'an effort with the yes is shown it', sent);
  eq([stop(free, { stop_hook_active: true }), stop(free, { background_tasks: [{ id: 'x' }] }), stop(free, { last_assistant_message: 'Built it.' }), stop(asks), stop(repo)], [null, null, null, null, null], 'not twice in a turn, not over running work, not without a question, a yes, or an effort');
  eq(stop(free), null, 'nor again at once, for a runtime that does not say it was sent back');
  // A vision's own session, in the main checkout.
  write(repo, '.aep/visions/alpha.md', '---\nstatus: active\nmerge: auto\nproduct: vision\n---\n\n# Vision\n');
  node(path.join(HOOKS, 'prompt.mjs'), [], { cwd: repo, input: JSON.stringify({ session_id: 's9', cwd: repo, prompt: '/aep:vision alpha' }) });
  ok(/alpha may, without asking them/.test(stop(repo)?.reason ?? '') && stop(repo, { session_id: 'other' }) === null, 'a vision\'s session is shown the vision\'s yes, and another session there is not');
  fs.rmSync(path.join(repo, '.aep', 'visions', 'alpha.md'));
  eq(stop(repo), null, 'once the vision is gone, nothing is said');
});

section('to-try', () => {
  // A check only the human can run does not hold the merge under their yes, and is not lost after it.
  const { repo, forgeIs, merges, aep } = forgedRepo('to-try');
  forgeIs({});
  const checks = ['it works', 'human: play a level on your phone'];
  draft(repo, 'held', checks, 'merge: auto\n');
  const held = aep(repo, 'open', 'held').out;
  const specOf = (opened) => path.join(opened.surface, '.aep', 'efforts', opened.effort, 'spec.md');
  const tickOwn = (opened) => fs.writeFileSync(specOf(opened), read(specOf(opened)).replace('- [ ] it works', '- [x] it works: verified by the suite'), 'utf8');
  tickOwn(held);
  let r = aep(repo, 'close', held.effort);
  ok(r.code === 1 && r.out.unticked?.length === 1 && /only where the human let it go on by itself/.test(r.out.stop), 'without that yes it holds the effort, and close says how it would not', r.out);
  draft(repo, 'free', checks, 'merge: auto\nproduct: effort\n');
  const free = aep(repo, 'open', 'free').out;
  ok(aep(repo, 'close', free.effort).code === 1, 'a check of the agent\'s own still holds it');
  tickOwn(free);
  // With only the human's left, the work is finished: the gate runs at the turn's end, and the stage is review.
  for (const at of [free.surface, held.surface]) write(at, 'gate.mjs', 'process.exit(1);\n');
  ok(aep(free.surface, 'gate', '--when-ticked').out.state === 'failed' && aep(held.surface, 'gate', '--when-ticked').out.state === 'idle', 'the end-of-turn gate runs over an open human: check, only under the yes for it');
  for (const at of [free.surface, held.surface]) git(at, 'checkout', '-q', '--', 'gate.mjs');
  draft(repo, 'empty', ['human: it all works'], 'merge: auto\nproduct: effort\n');
  ok(/every check of 3-empty is marked human:/.test(aep(repo, 'close', aep(repo, 'open', 'empty').out.effort).out.stop), 'an effort that checked nothing itself does not close');
  draft(repo, 'half', ['human: one', 'human: two'], 'merge: auto\nproduct: effort\n');
  const half = aep(repo, 'open', 'half').out;
  const halfSpec = path.join(half.surface, '.aep', 'efforts', half.effort, 'spec.md');
  fs.writeFileSync(halfSpec, read(halfSpec).replace('- [ ] human: one', '- [x] human: one: they said it works'));
  git(half.surface, 'commit', '-qam', 'one tried');
  ok(/every check of \S+ is marked human:/.test(aep(repo, 'close', half.effort).out.stop), 'nor one whose only tick is the human\'s');
  forgeIs({ branch: free.effort, pr: { number: 2, state: 'OPEN', isDraft: false }, checks: [] });
  for (let i = 0; i < 3 && merges().length === 0; i += 1) r = aep(repo, 'land', free.effort);
  ok(merges().length === 1 && r.out.state === 'merged' && /^- \[ \] human: play a level on your phone$/m.test(git(repo, 'show', `hub/main:.aep/efforts/${free.effort}/spec.md`)), 'with it, the effort merges, and the check stays unticked', r.out);
  git(repo, 'fetch', '-q', 'hub');
  const list = aep(repo, 'tried').out;
  eq(list.to_try, [{ effort: free.effort, checks: ['play a level on your phone'] }], 'and it is on the human\'s list');
  ok(new RegExp(`${free.effort}: merged; try play a level`).test(String(aep(repo, 'status').out)), 'which status shows as waiting on them');
  ok(aep(repo, 'tried', 'free').out.tried && aep(repo, 'tried', 'free').out.already && aep(repo, 'tried').out.to_try.length === 0, 'until they tried it, once');
  ok(aep(repo, 'tried', 'nothing').code === 1, 'a name that left nothing is said');
});

section('later', async () => {
  // What the human would have to remember: noted once, raised once, and never a question where it is the agents' own.
  const lib = await import(pathToFileURL(path.join(SRC, 'scripts', 'later.mjs')).href);
  const pulls = await import(pathToFileURL(path.join(SRC, 'scripts', 'incoming.mjs')).href);
  const DAY = 86400000;
  const T = Date.parse('2027-01-01T00:00:00Z');
  const fresh = (name) => path.join(tempDir(`later-${name}`), '.aep');
  const does = (aep, at, models, ...cmd) => {
    const flags = {};
    const positional = [];
    for (let i = 0; i < cmd.length; i += 1) if (cmd[i].startsWith('--')) flags[cmd[i].slice(2)] = cmd[(i += 1)]; else positional.push(cmd[i]);
    return lib.later(aep, { positional, flags }, { now: at, models });
  };

  // From two worktrees into one list, and one note however often it is given.
  const repo = installedRepo('later');
  const script = path.join(repo, '.aep', 'scripts', 'aep.mjs');
  const tree = path.join(tempDir('later-tree'), 'w');
  git(repo, 'worktree', 'add', '-q', '-b', 'side', tree);
  const run = (cwd, ...cmd) => { const said = node(script, cmd, { cwd }); return json(said.stdout) ?? { failed: said.stdout + said.stderr }; };
  run(repo, 'later', 'chore', 'The date test fails at midnight');
  const twice = run(tree, 'later', 'chore', 'the date test  fails at midnight.');
  ok(twice.already === true && run(tree, 'later').notes.length === 1 && run(repo, 'later').notes.length === 1, 'a chore given twice, from two worktrees, is one note in one list', twice);
  ok(run(repo, 'later', 'done', twice.id).done && run(repo, 'later').notes.length === 0, 'and done takes it off');
  ok(run(repo, 'later', 'chore', 'two', 'words').stop && run(repo, 'later', 'hard', 'x').stop && run(repo, 'later', 'nothing').stop, 'loose words, a hard one with no reason and an unknown word are refused');

  // Chores: told to the agent at five, once a week, and never a question.
  const chores = fresh('chores');
  for (let i = 0; i < 4; i += 1) does(chores, T, [], 'chore', `chore ${i}`);
  ok(lib.workDue(chores, { by: 'a', now: T, models: [] }) === null, 'four chores raise nothing');
  does(chores, T, [], 'chore', 'chore 4');
  ok(lib.workDue(chores, { by: 'a', now: T, models: [] })?.work === 'cleanup' && lib.offerDue(chores, { by: 'a', now: T }) === null, 'five are told to the agent, and no question goes to the human');
  ok(lib.workDue(chores, { by: 'b', now: T + DAY, models: [] }) === null && lib.workDue(chores, { by: 'a', now: T + DAY / 2, models: [] })?.work === 'cleanup', 'another report within the week is not told, and the same one again is');
  ok(lib.workDue(chores, { by: 'b', now: T + 8 * DAY, models: [] })?.work === 'cleanup', 'a week later it is told again while they stand');

  // Too hard: only a model the roster gained brings it back, for one try.
  const hard = fresh('hard');
  const { id } = does(hard, T, ['old'], 'hard', 'the walk looks stiff', '--tried', 'two rigs, both slid');
  ok(lib.workDue(hard, { by: 'a', now: T + 30 * DAY, models: ['old'] }) === null, 'a hard one stays quiet while the roster is the same, however long');
  ok(lib.workDue(hard, { by: 'a', now: T + 31 * DAY, models: ['old', 'new'] })?.work === 'retry', 'a model the roster gained brings it up');
  const tried = does(hard, T + 31 * DAY, ['old', 'new'], 'try', id);
  ok(/two rigs, both slid/.test(tried.summary) && does(hard, T + 31 * DAY, ['old', 'new'], 'try', id).stop && lib.workDue(hard, { by: 'c', now: T + 60 * DAY, models: ['old', 'new'] }) === null, 'its one try says why it failed before, and a second thread gets none', tried);
  does(hard, T + 32 * DAY, ['old', 'new'], 'hard', 'the walk looks stiff', '--tried', 'new model, feet still slide');
  ok(lib.notesIn(hard).length === 1 && lib.notesIn(hard)[0].tried.length === 2, 'failing again adds to the same note');
  const bare = fresh('bare');
  does(bare, T, [], 'hard', 'x y', '--tried', 'z');
  ok(lib.workDue(bare, { by: 'a', now: T, models: ['any'] }) === null, 'noted without a roster, a first roster is no newer model');

  // Real users: error logs once, routines again at ten times as many, one question at a time.
  const users = fresh('users');
  ok(lib.offerDue(users, { by: 'a', now: T }) === null, 'with no users nothing is asked');
  does(users, T, [], 'users', '12', '--from', 'the sign-ups table');
  ok(lib.offerDue(users, { by: 'a', now: T })?.offer === 'logs' && lib.offerDue(users, { by: 'a', now: T + 1000 })?.offer === 'logs', 'real users raise the error logs, and the same report again says the same');
  ok(lib.offerDue(users, { by: 'b', now: T + 6 * DAY }) === null, 'nothing else is asked within the week');
  does(users, T + DAY, [], 'no', 'logs');
  ok(lib.offerDue(users, { by: 'b', now: T + 8 * DAY })?.offer === 'routines', 'then the routines');
  ok(lib.offerDue(users, { by: 'c', now: T + 16 * DAY }) === null && lib.offerDue(users, { by: 'c', now: T + 23 * DAY })?.offer === 'routines', 'with no answer, once more after two weeks and not before');
  const silent = fresh('silent');
  does(silent, T, [], 'users', '12', '--from', 'the table');
  const askings = (from, days) => Array.from({ length: days }, (_, day) => lib.offerDue(silent, { by: `r${from + day}`, now: T + (from + day) * DAY })?.offer).filter(Boolean);
  eq(askings(0, 200), ['logs', 'routines', 'logs', 'routines'], 'and then never again, however long nobody answers');
  does(silent, T, [], 'users', '130', '--from', 'the table');
  eq(askings(200, 200).length, 4, 'until use has jumped');
  ok(does(users, T, [], 'yes', 'routines').stop && does(users, T, [], 'yes', 'routines', '--which', 'reviews,magic', '--said', 'yes').stop, 'a yes names routines there are');
  const yes = fresh('yes');
  ok(/own yes/.test(does(yes, T, [], 'yes', 'routines', '--which', 'reviews').stop ?? '') && !lib.accepted(yes, 'reviews'), 'and carries the human\'s own words');
  does(yes, T, [], 'yes', 'routines', '--which', 'reviews', '--said', 'yes, do that');
  does(yes, T, [], 'yes', 'routines', '--which', 'docs', '--said', 'docs too');
  does(yes, T, [], 'no', 'routines');
  ok(lib.accepted(yes, 'reviews') && lib.accepted(yes, 'docs') && does(yes, T, []).routines.reviews.said === 'yes, do that', 'a second yes adds to the first, and a no to a later offer ends neither');
  does(yes, T, [], 'no', 'routines', '--which', 'docs');
  ok(lib.accepted(yes, 'reviews') && !lib.accepted(yes, 'docs'), 'ending one leaves the other');
  does(users, T + 23 * DAY, [], 'no', 'routines');
  does(users, T + 60 * DAY, [], 'users', '119', '--from', 'the same');
  ok(lib.offerDue(users, { by: 'd', now: T + 60 * DAY }) === null, 'less than ten times as many asks nothing, and the no to the logs holds');
  does(users, T + 61 * DAY, [], 'users', '120', '--from', 'the same');
  ok(lib.offerDue(users, { by: 'd', now: T + 61 * DAY })?.offer === 'routines', 'ten times as many asks about routines again');

  // The forge is asked once a month, for a public repository, and a failure changes nothing.
  const seen = fresh('seen');
  let calls = 0;
  const hub = (repoSays) => (args) => { calls += 1; return args[0] === 'repo' ? JSON.stringify(repoSays) : args[0] === 'api' ? '1500' : JSON.stringify([{ author: { login: 'me' } }, { author: { login: 'x', is_bot: true } }, { author: { login: 'ann' } }]); };
  lib.noticeUsers(seen, hub({ nameWithOwner: 'me/p', isPrivate: false, viewerPermission: 'ADMIN', stargazerCount: 3, owner: { login: 'me' } }), { now: T });
  eq(does(seen, T, []).users, { stars: 3, downloads: 1500, people: 1 }, 'stars, downloads and other people are counted, the owner and bots left out');
  const was = calls;
  lib.noticeUsers(seen, hub({}), { now: T + 29 * DAY });
  ok(calls === was, 'nothing is asked again within the month');
  lib.noticeUsers(seen, () => null, { now: T + 31 * DAY });
  eq(does(seen, T, []).users, { stars: 3, downloads: 1500, people: 1 }, 'and a forge that does not answer takes nothing away');
  const secret = fresh('private');
  lib.noticeUsers(secret, hub({ nameWithOwner: 'me/p', isPrivate: true, viewerPermission: 'ADMIN', stargazerCount: 900, owner: { login: 'me' } }), { now: T });
  eq(does(secret, T, []).users, {}, 'a private repository\'s numbers are not counted');
  const said = fresh('said');
  lib.noticeUsers(said, (args) => { if (args[0] === 'repo') does(said, T, [], 'users', '12', '--from', 'the table'); return hub({ nameWithOwner: 'me/p', isPrivate: false, viewerPermission: 'ADMIN', stargazerCount: 3, owner: { login: 'me' } })(args); }, { now: T });
  eq(does(said, T, []).users, { users: 12, stars: 3, downloads: 1500, people: 1 }, 'a number given while the forge answers is kept');
  const forked = fresh('forked');
  lib.noticeUsers(forked, hub({ nameWithOwner: 'big/p', isPrivate: false, viewerPermission: 'READ', stargazerCount: 90000, owner: { login: 'big' } }), { now: T });
  eq(does(forked, T, []).users, {}, 'nor those of a project this one was forked from');
  const stuck = fresh('stuck');
  does(stuck, T, [], 'users', '12', '--from', 'the table');
  fs.mkdirSync(path.join(stuck, 'scratch', 'later', 'offers.json', 'x'), { recursive: true });
  eq(lib.laterLines(stuck, 'a'), [], 'and where nothing can be kept, a report goes out without it');

  // Reviews of other people's pull requests: only new ones, only with a yes, once a commit, nothing private.
  const parent = tempDir('incoming');
  const at = path.join(parent, 'mine');
  for (const name of ['mine', 'secret-shop']) fs.mkdirSync(path.join(parent, name, '.git'), { recursive: true });
  const aep = path.join(at, '.aep');
  const mark = '<!-- aep:review c1 -->';
  const pull = (number, login, extra = {}) => ({ number, title: `pull ${number}`, url: `https://example.invalid/${number}`, author: { login }, isDraft: false, headRefOid: 'c1', createdAt: `2027-01-0${number}`, reviews: [], state: 'OPEN', ...extra });
  let list = [pull(1, 'me'), pull(2, 'ann'), pull(3, 'bot', { author: { login: 'bot', is_bot: true } }), pull(4, 'bob', { isDraft: true }), pull(5, 'eve', { reviews: [{ author: { login: 'eve' }, body: mark }] }), pull(6, 'kim', { reviews: [{ author: { login: 'me' }, body: `ok\n${mark}` }] })];
  const sent = [];
  let may = 'ADMIN';
  let during = null;
  const forge = (args, input) => {
    const good = (stdout) => ({ ok: true, stdout, stderr: '' });
    if (args[0] === 'api') return good('me\n');
    if (args[0] === 'repo') return good(JSON.stringify({ nameWithOwner: 'me/mine', viewerPermission: may }));
    if (args[1] === 'list') return good(JSON.stringify(list));
    if (args[1] === 'view') return good(JSON.stringify(list.find((one) => String(one.number) === args[2])));
    sent.push({ args, input });
    during?.();
    list.find((one) => String(one.number) === args[2]).reviews.push({ author: { login: 'me' }, body: input });
    return good('');
  };
  const incoming = (...cmd) => pulls.incoming({ repo: at, aep, forge, says: (word) => word === 'filters' }, { positional: cmd.filter((_, i) => i === 0), flags: cmd.length > 1 ? { post: cmd[1], commit: cmd[2] } : {} });
  eq(incoming().to_review.map((one) => one.number), [2, 5], 'a new one of another person is named, also where its author wrote our mark; not our own, a draft, a bot\'s or a reviewed one');
  const text = write(parent, 'review.md', 'It adds a filter. Line 3 misses the empty list.\n');
  ok(/not accepted/.test(incoming('2', text, 'c1').stop) && sent.length === 0, 'without the human\'s yes nothing is posted');
  does(aep, T, [], 'yes', 'routines', '--which', 'reviews', '--said', 'yes');
  may = 'READ';
  ok(/not the human's/.test(incoming().stop) && /not the human's/.test(incoming('2', text, 'c1').stop) && sent.length === 0, 'nor in a project that is not theirs, as from a fork');
  may = 'ADMIN';
  ok(/changed since/.test(incoming('2', text, 'c0').stop ?? '') && incoming('1', text, 'c1').stop && sent.length === 0, 'nor for a commit that was not read, nor on the human\'s own');
  for (const [words, what] of [[`see ${path.join(parent, 'x')}`, 'a path here'], ['see C:\\Users\\ann\\x', 'a Windows path'], ['as in secret-shop', 'another project'], ['mail ann@example.com', 'an address'], ['from ~/.aep/settings.md', 'the settings'], [`ghp_${'a'.repeat(36)}`, 'a token']]) {
    ok(/not posted/.test(incoming('2', write(parent, 'bad.md', `${words}\n`), 'c1').stop ?? '') && sent.length === 0, `a review with ${what} is refused`);
  }
  const home = path.join(parent, 'home', 'annsmith');
  fs.mkdirSync(path.join(home, 'Documents'), { recursive: true });
  const holds = (words, known = []) => pulls.privateIn(words, { repo: at, home, known, says: (word) => word === 'filters' });
  const inside = ['**D:\\work\\x**', '[D:\\work\\x]', '<D:/work/x>', 'file:///D:/work/x', '"D:\\\\work\\\\x"', 'on \\\\server\\share\\x', '~/Documents/shop/a.js', '$HOME/work/x', '%USERPROFILE%\\work', '/home/annsmith/x', '/Users/annsmith', '/mnt/c/work', 'C--Users-annsmith-x', 'ask annsmith', `glpat-${'a'.repeat(20)}`, `npm_${'a'.repeat(36)}`, `xoxb-${'1'.repeat(12)}-abc`, 'ann@163.com', '<ann.b@mail.shop.dev>', '_mail ann@shop.dev_', '__ann@shop.dev__', '_D:\\work\\x_', '__D:/work/x__', '_secret-shop_', '_annsmith_', '_~/Documents/x_', `in ${home}.`];
  eq(inside.filter((words) => !holds(words).length), [], 'what is private is seen inside bold, brackets, a link or code, and in each way a path is written');
  for (const name of ['docs', 'filters']) fs.mkdirSync(path.join(parent, name, '.git'), { recursive: true });
  const usual = ['actions/checkout@v4.1.0', 'lodash@4.17.21', 'lib@1.0.0-beta.rc', 'git@github.com:a/b.git', '`GET /users/1`', 'the route /home/settings', 'the docs say so', 'the filters', 'import x from "~/components/x"', 'https://github.com/a/b/blob/c/d.js#L3', 'npm_config_registry', 'HEAD~1', 'a regex \\d+\\w', 'at 12:30, ratio 1:2', '~~old~~', 'uses: a/b@main', 'call __init__ and _private', 'annsmithson'];
  eq(usual.filter((words) => holds(words).length), [], 'and what any review says is not taken for it');
  const root = (words, folder) => pulls.privateIn(words, { repo: at, home: folder }).length;
  ok(!root('src/root.tsx and /rooted', '/root') && !root('/home/annex', '/home/ann') && root('see /root/x', '/root') && root('in /home/ann.', '/home/ann'), 'a home folder is matched whole, never as part of another name');
  ok(!holds('https://github.com/annsmith/mine/pull/2', ['annsmith']).length && holds('/home/annsmith/x', ['annsmith']).length, 'an account name that is public already is no secret, and its folder still is');
  during = () => { during = null; ok(incoming('2', text, 'c1').posted === false && sent.length === 1, 'a second run while the first is posting puts none beside it'); };
  const posted = incoming('2', text, 'c1');
  ok(posted.posted && sent[0].args.includes('--comment') && !sent[0].args.includes('--approve') && /by an AI agent/.test(sent[0].input), 'a clean one is posted as a comment that says an agent wrote it', posted);
  ok(incoming('2', text, 'c1').already && sent.length === 1, 'and once for a commit');
  list = [pull(7, 'eve', { reviews: [{ author: { login: 'me' }, body: mark }], headRefOid: 'c2' })];
  eq(incoming().to_review.map((one) => one.number), [7], 'a new commit is new');
  list = [];
  ok(/tell nobody/.test(incoming().summary), 'nothing new is said in one line');
  list = Array.from({ length: 8 }, (_, i) => pull(i + 1, 'ann'));
  const many = incoming();
  ok(many.to_review.length === 5 && many.left === 3, 'a flood is taken five at a time', many);

  // A landing and a catch-up carry it, a measure that missed its target holds nothing up, and the report shows it.
  for (let i = 0; i < 5; i += 1) run(repo, 'later', 'chore', `chore number ${i}`);
  draft(repo, 'slow', ['it was measured'], 'merge: human\nmeasures:\n  - { name: start, value: 900 ms, at-most: 500 ms }\n');
  const slow = run(repo, 'open', 'slow');
  const spec = path.join(slow.surface, '.aep', 'efforts', slow.effort, 'spec.md');
  fs.writeFileSync(spec, read(spec).replace('- [ ] it was measured', '- [x] it was measured: 1200 ms before, 900 ms now'), 'utf8');
  git(slow.surface, 'commit', '-qam', 'measured');
  const landed = run(repo, 'land', slow.effort);
  ok(landed.state === 'ready' && /for later: 5 chores/.test(landed.next), 'a missed target closes and lands like any other, and the landing names the chores', landed);
  const input = write(parent, 'landed.json', JSON.stringify({ can: 'It starts sooner.' }));
  const page = node(script, ['page', 'landed', slow.effort, '--input', input], { cwd: repo }).stdout;
  ok(/\*\*start:\*\* 900 ms, missed its target of at most 500 ms/.test(page), 'and its landed report has the number beside the target', page.slice(0, 600));
  const report = () => node(script, ['catchup', 'all'], { cwd: repo }).stdout;
  ok(!/for later/.test(report()), 'a catch-up in the same week does not repeat it');
  fs.rmSync(path.join(repo, '.aep', 'scratch', 'later', 'offers.json'), { force: true });
  ok(/--- for you[\s\S]*for later: 5 chores/.test(report()), 'a catch-up says it to the agent, apart from the report');

  // The words that make it so.
  const page_ = (rel) => read(path.join(SRC, ...rel.split('/'))).replace(/\s+/g, ' ');
  ok(/interview is about the goal/.test(page_('protocol.md')) && /The interview gets it first, never cut short/.test(page_('protocol.md')), 'the protocol says what the interview is about, and that attention never shortens it');
  ok(/never holds anything up/.test(page_('templates/spec.template.md')) && /at-most:/.test(page_('templates/spec.template.md')), 'the spec template asks for a speed target that holds nothing up');
  ok(/every one started is finished/.test(page_('skills/effort/waiting.md')) && /never held back to save usage/.test(page_('skills/effort/waiting.md')), 'the order of work puts finishing first and holds nothing ready back');
  ok(/in public, under the human's account/.test(page_('skills/effort/routines.md')) && /never tell you what to do/.test(page_('skills/effort/routines.md')) && /never merges/.test(page_('skills/effort/routines.md')), 'the routine says it posts in public, takes no orders from a pull request and never merges');
  ok(/none is held back to save usage/.test(page_('templates/project.template.md')) && /a no is not asked again/.test(page_('templates/project.template.md')), 'the guide card has the order, usage and offers');
});

section('lost-ref', () => {
  // A ref whose commit is missing, as after a crash, never makes AEP see no branches: its sweep would take a live builder's worktree for an orphan.
  const repo = installedRepo('lost-ref');
  const aep = aepIn(repo);
  draft(repo, 'thing', ['it works']);
  const { surface, effort } = aep(repo, 'open', 'thing').out;
  const builder = path.join(repo, '.aep', 'worktrees', `${effort}.b1`);
  git(surface, 'worktree', 'add', '-q', '--detach', builder);
  const tip = git(surface, 'rev-parse', 'HEAD').trim();
  write(repo, `.git/refs/remotes/origin/${effort}`, `${tip}\n`);
  write(repo, '.git/refs/remotes/origin/gone', `${'1'.repeat(40)}\n`);
  const board = aep(repo, 'status', '--json').out.boards[0];
  eq(board.efforts.map((item) => item.effort), [effort], 'with a ref to a missing commit the open effort is still seen');
  aep(repo, 'status');
  ok(fs.existsSync(builder), 'and the sweep leaves its builder\'s worktree');
  const swept = () => aep(repo, 'status', '--json').out.boards[0].swept ?? {};
  for (const [bad, what] of [[`${'1'.repeat(40)}\n`, 'leads to a missing commit'], ['', 'is empty']]) {
    write(repo, `.git/refs/heads/${effort}`, bad);
    swept();
    ok(fs.existsSync(builder), `nor does it go where the effort's own branch ${what}`);
  }
  write(repo, `.git/refs/heads/${effort}`, `${tip}\n`);
  write(repo, '.git/packed-refs', 'not a list of refs\n');
  const { error = '' } = swept();
  ok(fs.existsSync(builder) && /could not list the branches/.test(error), 'nor where git cannot list the branches at all, and the sweep says so', error);
  fs.rmSync(path.join(repo, '.git', 'packed-refs'));
  git(repo, 'worktree', 'remove', '--force', surface);
  git(repo, 'branch', '-D', effort);
  aep(repo, 'status');
  ok(!fs.existsSync(builder), 'and one whose effort is really gone is still taken away');
});

section('kept', async () => {
  // What was put in stays in, and nothing says to remove what is in use.
  const repo = installedRepo('kept');
  const aep = aepIn(repo);
  draft(repo, 'one', ['it works'], 'time: "1h (one file)"\n');
  const { surface } = aep(repo, 'open', 'one').out;
  const spec = path.join(surface, '.aep', 'efforts', '1-one', 'spec.md');

  // The same time with a new reason.
  const same = aep(surface, 'time', '1-one', '1h', '--why', 'and its test');
  ok(/^time: "1h \(one file; and its test\)"$/m.test(read(spec)) && /the reason added/.test(same.out.summary), 'a reason given with the same time joins the one it has', [read(spec), same.out]);
  const once = read(spec);
  aep(surface, 'time', '1-one', '1h', '--why', 'and its test');
  aep(surface, 'time', '1-one', '1h');
  eq(read(spec), once, 'and given twice, or not at all, it changes nothing');
  eq(contract.timesOf('1h (one file; and its test)').length, 1, 'which reads as one time');
  aep(surface, 'time', '1-one', '1h', '--why', 'a page; its picture');
  aep(surface, 'time', '1-one', '1h', '--why', 'a page; its picture');
  ok(/^time: "1h \(one file; and its test; a page; its picture\)"$/m.test(read(spec)), 'a reason of two parts is added once too', read(spec));
  fs.writeFileSync(spec, once.replace(/^time: .*$/m, 'time: "1h ()"'), 'utf8');
  aep(surface, 'time', '1-one', '1h', '--why', 'one file');
  ok(/^time: "1h \(one file\)"$/m.test(read(spec)), 'and takes the place of an empty one');
  fs.writeFileSync(spec, once.replace(/^time: .*$/m, 'time: 1h'), 'utf8');
  aep(surface, 'time', '1-one', '1h', '--why', 'one file');
  ok(/^time: "1h \(one file\)"$/m.test(read(spec)), 'a time that had none gets it');

  // A folder with worktrees further in.
  const trees = path.join(repo, '.aep', 'worktrees');
  git(repo, 'worktree', 'add', '-q', '-b', 'run/a', path.join(trees, '46-old', 'deep', 'a'));
  write(trees, '46-old/notes.txt/x', 'x');
  write(trees, 'litter/x', 'x');
  const disk = aep(repo, 'status', '--json').out.boards[0].disk.leftovers.filter((item) => /no worktree/.test(item.reason));
  eq(disk.map((item) => path.relative(trees, item.path).split(path.sep).join('/')).sort(), ['46-old/notes.txt', 'litter'], 'a folder that holds a live worktree is no leftover, and what stands beside it is');
  ok(disk.every((item) => /remove it only where nothing in it is somebody's/.test(item.reason)), 'and nothing is told to be removed unread', disk);

  // A build folder one of the project's own commands names, from a worktree beside it.
  write(trees, '_long/debug/x', 'x'.repeat(3 * 1024 * 1024));
  write(trees, '_other/x', 'x');
  const settings = path.join(repo, '.aep', 'settings.md');
  const left = () => aep(repo, 'status', '--json').out.boards[0].disk.leftovers.filter((item) => /no worktree/.test(item.reason)).map((item) => path.basename(item.path)).filter((name) => name.startsWith('_')).sort();
  eq(left(), ['_long', '_other'], 'two folders no command names are leftovers');
  const plainSettings = read(settings);
  for (const command of ['cargo test --target-dir ../_long -- --test-threads=1', 'cargo test --target-dir="../_long"', 'cargo test --target-dir ../_long/debug', 'cargo test --target-dir ..//_long', 'bash -c "cargo test --target-dir ../_long"', 'cd crates/app && cargo test --target-dir ../../../_long', `cargo test --target-dir ${path.join(trees, '_long')}`]) {
    fs.writeFileSync(settings, plainSettings.replace(/^long:.*\n/m, '').replace(/\n---\n/, `\nlong: ${command}\n---\n`), 'utf8');
    eq(left(), ['_other'], `one that long: builds into is the project's, and one beside it still nobody's: ${command}`);
  }
  const low = json(node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['status', '--json'], { cwd: repo, env: { ...ENV, AEP_DISK_FLOOR: '0', AEP_DISK_WARN: '999999' } }).stdout);
  ok(low?.boards?.[0]?.disk?.warnings?.some((line) => /Using the most: .*the project's build folder .*_long/.test(line)), 'and where the disk runs low, what it takes is still named', low?.boards?.[0]?.disk?.warnings);
  fs.writeFileSync(settings, plainSettings.replace(/^long:.*\n/m, '').replace(/\n---\n/, '\nlong: cargo test --target-dir ../_longer _long\n---\n'), 'utf8');
  eq(left(), ['_long', '_other'], 'a longer name, or the bare word, names another folder');
  fs.writeFileSync(settings, plainSettings, 'utf8');

  // The log of a gate that failed.
  const gate = await import(pathToFileURL(path.join(SCRIPTS, 'gate.mjs')).href);
  const dir = tempDir('kept-gate');
  const log = path.join(dir, 'gate.log');
  const fail = (word) => gate.runGate(`echo ${word}&& exit 1`, dir, { limit: 30, log });
  const first = fail('first');
  const second = fail('second');
  const passed = gate.runGate('echo fine', dir, { limit: 30, log });
  ok(!first.ok && first.log !== second.log && /first/.test(read(first.log)) && /second/.test(read(second.log)) && passed.ok && passed.log === log && /fine/.test(read(log)), 'each failed run keeps its log, whatever ran after it', [first, second, passed]);
  for (let n = 0; n < 5; n += 1) fail(`more${n}`);
  const logs = listFiles(dir).filter((name) => /^gate-failed-/.test(name));
  ok(logs.length === 5 && !fs.existsSync(first.log), 'the last five stay', logs);
  const { settle } = await import(pathToFileURL(path.join(SCRIPTS, 'footprint.mjs')).href);
  const scratch = path.join(repo, '.aep', 'scratch');
  fs.mkdirSync(path.join(scratch, '9-x'), { recursive: true });
  fs.copyFileSync(log, path.join(scratch, '9-x', logs[0]));
  settle(scratch, '9-x', []);
  ok(!fs.existsSync(path.join(scratch, '9-x')), 'and go once the effort merged');

  // The section of an effort whose branch is gone.
  const open = aep(repo, 'fold', '1-one').out.values;
  tick(spec);
  git(surface, 'add', '-A');
  git(surface, 'commit', '-q', '-m', 'done');
  git(repo, 'merge', '-q', '--no-ff', '-m', 'merge', '1-one');
  git(repo, 'worktree', 'remove', '--force', surface);
  git(repo, 'branch', '-D', '1-one');
  const merged = aep(repo, 'fold', 'one');
  ok(merged.code === 0 && open.checks === '0/1' && merged.out.values.effort === '1-one' && merged.out.values.checks === '1/1', 'fold reads a merged effort from the base', [open, merged]);
  ok(/none of that name has merged/.test(aep(repo, 'fold', 'nobody').out.stop), 'and stops on a name nobody had');

  // Git Bash's own word on who started a program, where Windows shows no parent.
  const foot = await import(pathToFileURL(path.join(SCRIPTS, 'footprint.mjs')).href);
  const bin = 'C:\\Program Files\\Git\\usr\\bin\\';
  const at = (s) => `2026-12-22T10:00:0${s}.0000000Z`;
  const typed = `"${bin}bash.exe" -c "cd ${surface} && timeout 600 node aep.mjs land"`;
  const list = [
    { pid: 5, parent: 1, started: at(0), command: typed, exe: `${bin}bash.exe` },
    { pid: 6, parent: 77, started: at(1), command: `"${bin}timeout.exe" 600 node aep.mjs land`, exe: `${bin}timeout.exe` },
    { pid: 7, parent: 6, started: at(2), command: 'node aep.mjs land', exe: 'C:\\node.exe' },
    { pid: 8, parent: 5, started: at(1), command: typed, exe: `${bin}bash.exe` },
    { pid: 9, parent: 1, started: at(0), command: `node ${surface}/server.js`, exe: 'C:\\node.exe' },
  ];
  const ps = '      PID    PPID    PGID     WINPID   TTY         UID    STIME COMMAND\n     1040       1    1040          5  ?         197610 17:10:52 /usr/bin/bash\n     1041    1040    1040          6  ?         197610 17:10:52 /usr/bin/timeout\n';
  eq(foot.programsIn([surface], list, { self: 7 }).map((one) => one.id), ['5', '9'], 'without it the shell above timeout looks left running');
  const whole = foot.joined(list, () => ps);
  eq([whole.find((one) => one.pid === 6).parent, whole.filter((one, i) => one !== list[i]).length], [5, 1], 'its parent is found, and no other changes');
  eq(foot.programsIn([surface], whole, { self: 7 }).map((one) => one.id), ['9'], 'and then only the server is, not the command line that asks');
  eq(foot.joined(list, () => null), list, 'where nothing answers, the list is as it was');
  // `timeout 600 env nice node`: env and nice became node, so ps has only node's number, under timeout.
  const deep = [list[0], list[1],
    { pid: 20, parent: 78, started: at(2), command: `"${bin}env.exe" nice node aep.mjs land`, exe: `${bin}env.exe` },
    { pid: 21, parent: 20, started: at(3), command: `"${bin}nice.exe" node aep.mjs land`, exe: `${bin}nice.exe` },
    { pid: 22, parent: 21, started: at(4), command: 'node aep.mjs land', exe: 'C:\\node.exe' }, list[4]];
  const known = foot.joined(deep, () => `${ps}     1042    1041    1040         22  ?         197610 17:10:53 /c/node\n`);
  eq([known.find((one) => one.pid === 20).parent, foot.programsIn([surface], known, { self: 22 }).map((one) => one.id)], [6, ['9']], 'a wrapper that became its command is found through it');
});

section('time', async () => {
  const contract = await import(pathToFileURL(path.join(SCRIPTS, 'contract.mjs')).href);
  const { clock } = await import(pathToFileURL(path.join(HOOKS, 'guard.mjs')).href);
  const H = 3600000;
  eq(['2h', '90m', '1h 30m', '1h30m', '2 hours', '0m', ''].map(contract.spanOf), [2 * H, 1.5 * H, 1.5 * H, 1.5 * H, null, null, null], 'a working time is hours and minutes');
  eq([0, 45, 60, 100].map((m) => contract.spanWords(m * 60000)), ['0m', '45m', '1h', '1h 40m'], 'and is written the same way');
  eq(contract.timesOf('2h, then 4h (the provider, then its API), then 5h (more)'), [{ ms: 2 * H, why: null }, { ms: 4 * H, why: 'the provider, then its API' }, { ms: 5 * H, why: 'more' }], 'a time that moved keeps each one and why');
  eq([contract.timesOf('soon'), contract.timesOf('2h or so'), contract.timesOf(undefined)], [null, null, []], 'anything else is not a time');
  eq([contract.timeWords({ time: '2h' }), contract.timeWords({ time: '2h', worked: 80 * 60000 }), contract.timeWords({ time: '2h, then 4h (x)', took: '3h 40m' }), contract.timeWords({ worked: H }), contract.timeWords({})],
    ['2h set', '1h 20m of 2h', 'took 3h 40m of 4h, first set at 2h', '1h so far', null], 'and reads the same everywhere');

  const repo = installedRepo('time');
  const aep = aepIn(repo);
  draft(repo, 'timed');
  const opened = aep(repo, 'open', 'timed').out;
  const { surface } = opened;
  ok(/no time to aim for, and its commits wait for one: set it with aep time 1-timed <2h> --why/.test(opened.summary) && /your own estimate is the first/.test(opened.summary), 'an effort opened without a time is told how to set one', opened.summary);
  const spec = path.join(surface, '.aep', 'efforts', '1-timed', 'spec.md');
  const kept = path.join(repo, '.aep', 'scratch', '1-timed', 'time.json');
  const count = () => json(read(kept))?.ms;
  // No commit without an estimate, and one with it in the same command goes through.
  const { decide } = await import(pathToFileURL(path.join(HOOKS, 'guard.mjs')).href);
  const commit = (command = 'git commit -m x', cwd = surface) => decide('Bash', { command }, { cwd });
  ok(commit().decision === 'deny' && /1-timed has no working time to aim for, so this commit waits for your estimate\. .*aep\.mjs time 1-timed <2h> --why "<what it counts on>" sets yours: what the work needs, with nothing added to be safe/.test(commit().reason), 'a commit waits for the first estimate', commit());
  eq([commit('node .aep/scripts/aep.mjs time 1-timed 1h && git commit -am x').decision, commit('git status').decision, commit('git commit --amend --no-edit').decision, commit('git commit -m x', repo).decision], [null, null, null, null], 'and nothing else does');
  const reads = ['git log --grep commit', 'git grep -n commit src', 'git diff -- commit', 'git help commit', 'git add commit', 'git commit --dry-run'];
  eq(reads.filter((command) => commit(command).decision), [], 'a command that only says the word is no commit');
  eq(commit('git -c core.editor=true commit -m x').decision, 'deny', 'and one with options before it is');
  const protocol = path.join(surface, '.aep', 'protocol.md');
  const release = read(protocol);
  fs.writeFileSync(protocol, release.replace(/^version: .*$/m, 'version: 5.7.1'), 'utf8');
  eq(commit().decision, null, 'a repository not yet upgraded, whose scripts have no such command, is left alone');
  fs.writeFileSync(protocol, release, 'utf8');
  ok(/say what 1h counts on: --why/.test(aep(surface, 'time', '1-timed', '1h').out.stop) && !/^time:/m.test(read(spec)), 'an estimate says what it counts on');
  aep(surface, 'time', '1-timed', '1h', '--why', 'one file');
  eq(commit().decision, null, 'with one it goes through');
  ok(/^time: "1h \(one file\)"$/m.test(read(spec)), 'aep time writes the first time into the spec');
  const once = read(spec);
  aep(surface, 'time', '1-timed', '1h');
  eq(read(spec), once, 'and run twice it changes nothing');
  ok(/say why it moves/.test(aep(surface, 'time', '1-timed', '2h').out.stop) && /no working time/.test(aep(surface, 'time', '1-timed', 'soon', '--why', 'x').out.stop) && read(spec) === once, 'a time moves only with why, and only to a time');

  // The hook's count: a tick a minute, a pause left out, the owner told twice.
  const start = Date.now() - 5 * H;
  let at = start;
  const tick = (minutes, more = {}) => { at += minutes * 60000; const said = clock({}, { cwd: surface, now: at, ...more }); if (fs.existsSync(kept)) fs.utimesSync(kept, new Date(json(read(kept)).at), new Date(json(read(kept)).at)); return said; };
  eq([tick(0), count()], [null, 0], 'the first call starts the count');
  tick(5);
  tick(0.5);
  eq(count(), 5 * 60000, 'a call half a minute later writes nothing');
  tick(4.5);
  eq(count(), 10 * 60000, 'and the next one counts it');
  tick(60);
  eq(count(), 10 * 60000, 'an hour with no call is no work');
  const heard = [];
  for (let n = 0; n < 14; n += 1) heard.push(tick(5));
  eq(heard.map((said, n) => (said ? (n + 1) * 5 + 10 : null)).filter(Boolean), [45, 60], 'the owner is told at three quarters and when it is used, once each');
  ok(/45m of the 1h set for 1-timed are used/.test(heard[6]) && /The 1h set for 1-timed is used \(1h worked\)/.test(heard[9]) && /No check is dropped, weakened or skipped/.test(heard[9]), 'in words that keep every check', [heard[6], heard[9]]);
  ok(commit().decision === 'deny' && /The 1h set for 1-timed is used \(1h 20m worked\) and 1 of 1 checks is open, so this commit waits for a new estimate and what happened: .* --why .*Then commit again and carry on/.test(commit().reason), 'past its time a commit waits for a new one, and why', commit());
  const helper = path.join(repo, '.aep', 'worktrees', '1-timed.b1');
  git(repo, 'worktree', 'add', '-q', '--detach', helper, '1-timed');
  fs.writeFileSync(path.join(helper, '.aep', 'efforts', '1-timed', 'spec.md'), read(spec), 'utf8');
  eq(commit('git commit -m x', helper).decision, null, 'a builder in a worktree of its own is not held for the owner\'s time');
  git(repo, 'worktree', 'remove', '--force', helper);
  const moved = aep(surface, 'time', '1-timed', '2h', '--why', 'the "API": (it) changed').out;
  ok(/^time: "1h \(one file\), then 2h \(the API : it changed\)"$/m.test(read(spec)) && /1h 20m of 2h, first set at 1h/.test(moved.summary), 'a moved time keeps the first, and why', [moved, /^time:.*$/m.exec(read(spec))?.[0]]);
  eq([aep(surface, 'check').code, commit().decision], [0, null], 'and the check passes it, and the work goes on');
  eq([tick(5, { by: 'aep:builder' }), Math.round(count() / 60000)], [null, 85], 'a helper\'s call counts, and the helper is told nothing');
  ok(/1h 30m of the 2h/.test(tick(5)), 'the new time has its own two words');
  const row = aep(repo, 'status', '--json').out.boards[0].efforts[0];
  eq(row.time, { words: '1h 30m of 2h, first set at 1h', set: 2 * H, worked: 90 * 60000, why: 'the API : it changed' }, 'the board and the reports read it');
  aep(repo, 'board', '--out', path.join(repo, 'out'));
  const page = read(path.join(repo, 'out', 'index.html'));
  ok(page.includes('<dt>Time</dt><dd>1h 30m of 2h, first set at 1h</dd>'), 'the board shows it on the lane');
  const pressed = (html) => (html.slice(html.indexOf('<div id="board">'), html.indexOf('<script>')).match(/<(?:input|label|menu|details|summary|button|select|a)\b[^>]*>/g) ?? []).filter((tag) => !/^<a href="#(?:waiting|flight|next|merges)"/.test(tag));
  eq(pressed(page), [], 'where nothing is pressed but the links of its bar');
  const whole = read(spec);
  fs.writeFileSync(spec, whole.replace(/^time:.*$/m, 'time: 1h 40m   # as the human gave it'), 'utf8');
  ok(/1h 35m of the 1h 40m/.test(tick(5)), 'the hook reads a time of two words whole, without its comment');
  fs.writeFileSync(spec, whole, 'utf8');
  fs.writeFileSync(kept, 'broken', 'utf8');
  fs.utimesSync(kept, new Date(start), new Date(start));
  eq([tick(5), count()], [null, 0], 'a count that cannot be read starts again');
  fs.writeFileSync(kept, JSON.stringify({ ms: 100 * 60000, at }), 'utf8');

  fs.writeFileSync(spec, read(spec).replace(/^- \[ \] (.*)$/gm, '- [x] $1: seen'), 'utf8');
  fs.utimesSync(kept, new Date(at), new Date(at));
  eq(tick(9.9), null, 'with every check ticked nothing is said');
  git(surface, 'add', '-A');
  git(surface, 'commit', '-q', '-m', 'feat: timed');
  const closed = aep(surface, 'close', '1-timed');
  const last = read(fs.existsSync(spec) ? spec : path.join(repo, 'none')) ;
  ok(/^took: 1h 50m$/m.test(last), 'closing writes what was counted', [closed.out, last.slice(0, 400)]);
  eq(clock({}, { cwd: surface, now: at + 5 * 60000 }), null, 'and a closed effort is counted no more');

  // An estimate with room added to be safe is asked for its reason, once there is something to measure it by.
  const past = (n, set, took) => write(surface, `.aep/efforts/${n}-past/spec.md`, `---\nstatus: implemented\neffort: high\ntime: ${set}\ntook: ${took}\n---\n\n# Checks\n\n- [x] a: b\n`);
  [[91, '4h', '1h'], [92, '3h', '1h'], [93, '2h', '40m']].forEach((one) => past(...one));
  write(surface, '.aep/efforts/94-next/spec.md', '---\nstatus: accepted\neffort: high\n---\n\n# Checks\n\n- [ ] a\n');
  ok(/Estimates here run high: the middle one took 33% of the time it first set, so set less/.test(aep(surface, 'time').out.summary), 'and what estimates here come to is said');
  ok(/well over the 1h finished efforts at this level took \(the middle of 3\): set less unless the reason holds/.test(aep(surface, 'time', '94-next', '3h', '--why', 'a new format').out.summary), 'a first estimate well over what such efforts took is told so');
  const padded = read(path.join(surface, '.aep', 'efforts', '94-next', 'spec.md'));
  ok(/^time: "3h \(a new format\)"$/m.test(padded) && contract.timesOf('3h (a new format)').length === 1, 'with a reason it is kept', padded.slice(0, 200));
  for (const name of ['91-past', '92-past', '93-past', '94-next']) fs.rmSync(path.join(surface, '.aep', 'efforts', name), { recursive: true });

  // The hook reads a time as the rest of AEP does, whatever its reasons hold.
  draft(repo, 'told');
  const other = aep(repo, 'open', 'told').out.surface;
  const theirs = path.join(other, '.aep', 'efforts', '2-told', 'spec.md');
  const log = path.join(repo, '.aep', 'scratch', '2-told', 'time.json');
  const asSpec = (line) => fs.writeFileSync(theirs, read(theirs).replace(/^(?:time:.*\n)?status:/m, `time: ${line}\nstatus:`), 'utf8');
  const heardAt = (line, minutes, where = {}, input = {}) => {
    asSpec(line);
    fs.mkdirSync(path.dirname(log), { recursive: true });
    fs.writeFileSync(log, JSON.stringify({ ms: minutes * 60000, at: start }), 'utf8');
    fs.utimesSync(log, new Date(start), new Date(start));
    return clock(input, { cwd: other, now: start + 2 * 60000, ...where });
  };
  const goals = [['"1h, then 4h (waits on #12, 9h away)"', '4h'], ["'2h, then 3h (a # sign)'", '3h'], ['1h 30m # by hand', '1h 30m'], ['"30m, then 2h (x), then 5h (5h, then more)"', '5h']];
  eq(goals.map(([line]) => / of the ([\dhm ]+?) set|The ([\dhm ]+?) set/.exec(heardAt(line, 290) ?? '')?.slice(1).find(Boolean)), goals.map(([, goal]) => goal), 'a reason that holds a # or a time is no part of the time');
  eq([heardAt('soon', 290), heardAt('2h or so', 290)], [null, null], 'and what is no time is none here either');
  const ms = () => json(read(log)).ms / 60000;
  const spoken = heardAt('1h', 58, { cwd: repo }, { file_path: theirs });
  eq([spoken, ms()], [null, 58], 'a look at its spec from another folder is not its work, and hears nothing of its time');
  const went = heardAt('1h', 58, { cwd: repo }, { command: `cd "${other.replace(/\\/g, '/')}" && npm test` });
  ok(/The 1h set/.test(went ?? '') && ms() === 60, 'a command that goes there first is', [went, ms()]);

  // Every runtime counts; only one that takes a word beside a call is told.
  const bridge = await import(pathToFileURL(path.join(HOOKS, 'bridge.mjs')).href);
  const events = { codex: { tool_name: 'Bash', tool_input: { command: 'npm test' }, cwd: other }, grok: { tool_name: 'Bash', tool_input: { command: 'npm test' }, cwd: other }, antigravity: { toolCall: { name: 'run_command', args: { CommandLine: 'npm test' } }, workspacePaths: [other] } };
  const through = Object.entries(events).map(([runtime, event]) => {
    asSpec('1h');
    const since = Date.now() - 2 * 60000;
    fs.writeFileSync(log, JSON.stringify({ ms: 58 * 60000, at: since }), 'utf8');
    fs.utimesSync(log, new Date(since), new Date(since));
    const said = bridge.advise(runtime, event);
    return [runtime, Math.round(ms()), /The 1h set for 2-told/.test(said ?? ''), Boolean(json(read(log)).told)];
  });
  eq(through, [['codex', 60, true, true], ['grok', 60, false, false], ['antigravity', 60, false, false]], 'Codex, Grok Build and Antigravity count the time too, and Codex passes the word on');
  const said = node(path.join(HOOKS, 'bridge.mjs'), ['codex', 'tool'], { cwd: other, input: JSON.stringify(events.codex) });
  eq(said.stdout, '', 'once');

  // A reason is written as it was given, signs that a pattern would read included.
  aep(other, 'time', '2-told', '2h', '--why', "it costs $1, $& and $'");
  ok(read(theirs).includes("(it costs $1, $& and $") && (read(theirs).match(/^status:/gm) ?? []).length === 1, 'and a $ in it copies nothing', read(theirs).slice(0, 500));
  ok(/medium 1h 50m \(the middle of 1\)|high 1h 50m|low 1h 50m/.test(aep(surface, 'time').out.summary) && /What moved their times: #1 1h to 2h \(the API : it changed\)/.test(aep(surface, 'time').out.summary), 'the next estimate starts from it, and from what moved it', aep(surface, 'time').out.summary);
});

section('knowledge', async () => {
  const check = await import(pathToFileURL(path.join(SCRIPTS, 'check.mjs')).href);
  const repo = installedRepo('knowledge');
  const aep = aepIn(repo);
  const page = (rel, paths, body) => write(repo, `.aep/${rel}`, `---\n${paths ? `paths:\n${paths.map((one) => `  - ${one}`).join('\n')}\n` : ''}use-when: "working on what this page is about, or changing it"\n---\n\n# Page\n\n${body}\n`);
  page('contexts/billing.md', ['src/billing/**', 'lib/{tax,vat}.js'], 'A refund is a credit note.');
  page('contexts/web/pages.md', ['src/web'], 'x');
  page('references/build.md', null, 'The entry is `src/billing/main.js`.');
  write(repo, 'src/billing/main.js', '1');
  write(repo, 'src/billinghouse/a.js', '1');
  write(repo, 'src/web/a/b.js', '1');
  write(repo, 'lib/vat.js', '1');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'pages');
  const on = (...files) => check.pagesOn(path.join(repo, '.aep'), files);
  eq([on('src/billing/main.js'), on('src/billinghouse/a.js'), on('src/web/a/b.js'), on('lib/vat.js'), on('README.md')], [['contexts/billing.md', 'references/build.md'], [], ['contexts/web/pages.md'], ['contexts/billing.md'], []], 'the pages that cover a changed file, or name it, are listed, and no other');
  eq(on('src/billing/main.js', '.aep/contexts/billing.md'), ['references/build.md'], 'one changed with it was looked at');
  eq(check.checkKnowledge(path.join(repo, '.aep')).filter((line) => /contexts/.test(line)), ['contexts/billing.md: paths: lib/{tax,vat}.js matches no file in this repository. What it speaks of moved or is gone: correct the page, or delete it'].slice(1), 'a page whose files are there is fine');
  draft(repo, 'refunds');
  const { surface } = aep(repo, 'open', 'refunds').out;
  write(surface, 'src/billing/main.js', '2');
  git(surface, 'add', '-A');
  git(surface, 'commit', '-q', '-m', 'feat: refunds');
  const round = aep(repo, 'review', '1').out;
  ok(JSON.stringify(round.pages) === JSON.stringify(['contexts/billing.md', 'references/build.md']) && /contexts\/billing\.md, references\/build\.md speak of what changed: correct or delete/.test(round.summary) && /report what in them is no longer true/.test(round.brief), 'a review round names them to whoever made the change and to the reviewer', round);
  git(repo, 'rm', '-q', '-r', 'src/web');
  ok(check.checkKnowledge(path.join(repo, '.aep')).some((line) => /^contexts\/web\/pages\.md: paths: src\/web matches no file/.test(line)), 'check warns of a page whose files are gone');
  eq([on('src/billing/main.j'), on('src/billing/main'), on('billing/main.js')], [['contexts/billing.md'], ['contexts/billing.md'], []], 'a page names a file only by its whole path');

  // A page nobody can match is said, and costs neither the check nor a round.
  page('contexts/broken.md', ['src/{a,b', 'src/a}'], 'x');
  ok(check.checkKnowledge(path.join(repo, '.aep')).some((line) => /^contexts\/broken\.md: paths: src\/\{a,b, src\/a\} cannot be read/.test(line)), 'check names paths whose braces do not pair');
  eq(on('src/billing/main.js'), ['contexts/billing.md', 'references/build.md'], 'and the other pages are still found');
});

section('speed', async () => {
  // What costs time is starting git, so what is counted is how often, not how long.
  const repo = installedRepo('speed');
  const aep = aepIn(repo);
  for (const slug of ['one', 'two', 'three']) { draft(repo, slug); aep(repo, 'open', slug); }
  const trace = path.join(tempDir('speed-trace'), 'trace');
  const asked = (script, scriptArgs, cwd, input) => {
    fs.rmSync(trace, { force: true });
    node(script, scriptArgs, { cwd, input, env: { ...ENV, GIT_TRACE2_EVENT: trace.replace(/\\/g, '/') } });
    return (fs.existsSync(trace) ? read(trace).match(/"event":"start".*/g) ?? [] : []).map((line) => json(`{${line}`)?.argv?.slice(1).join(' ')).filter((line) => !/^(?:-C \S+ )?(?:maintenance|gc|trace2)/.test(line ?? ''));
  };
  const twice = (list, pattern) => { const seen = list.filter((line) => pattern.test(line)); return seen.length - new Set(seen).size; };
  const script = path.join(repo, '.aep', 'scripts', 'aep.mjs');
  for (const command of ['status', 'board', 'catchup']) {
    const list = asked(script, [command], repo);
    ok(list.length > 0 && !list.some((line) => /^remote$|^config (?!--list)|^show \S+:\.aep\/(?:settings|rules\/)/.test(line)) && twice(list, /^(?:config|cat-file --batch$)/) === 0 && list.length < 25, `aep ${command} asks git its remotes and settings in one go, and starts it ${list.length} times`, list);
  }
  // Settings in another encoding lose nothing: their size in bytes is not the text's.
  const { settingsAt } = await load(path.join(SCRIPTS, 'aep.mjs'));
  const latin = makeRepo('speed-latin');
  fs.mkdirSync(path.join(latin, '.aep'), { recursive: true });
  const gateIn = (text) => { fs.writeFileSync(path.join(latin, '.aep', 'settings.md'), Buffer.from(text, 'latin1')); git(latin, 'add', '-A'); git(latin, 'commit', '-qm', 'chore: settings'); return /^gate: (.*)$/m.exec(settingsAt({ repo: latin, aepRel: '.aep' }, 'HEAD')('settings.md'))?.[1]; };
  eq([gateIn('---\nlong: npm run e2e # caf\xe9 \xe9\xe9\xe9\xe9\ngate: npm test'), gateIn('---\nlong: x\ngate: npm test\n---\n')], ['npm test', 'npm test'], 'settings saved in another encoding keep their gate');
  // Read from one listing, git's configuration says what git itself says of it.
  const odd = makeRepo('speed-config');
  const { askingOnce, primaryRemote, resolveBase } = await load(path.join(SCRIPTS, 'aep.mjs'));
  const both = () => { const [alone, once] = [(work) => work(), askingOnce].map((way) => way(() => [primaryRemote(odd), resolveBase(odd)])); return [once, JSON.stringify(alone) === JSON.stringify(once)]; };
  const says = [both()];
  for (const name of ['zeta', 'My.Fork', 'beta']) git(odd, 'remote', 'add', name, `https://example.invalid/${name}.git`);
  says.push(both());
  git(odd, 'config', 'Checkout.DefaultRemote', 'beta');
  says.push(both());
  git(odd, 'config', 'remote.pushDefault', 'My.Fork');
  says.push(both());
  git(odd, 'config', '--add', 'remote.pushDefault', 'zeta');
  says.push(both());
  git(odd, 'config', 'branch.main.remote', 'My.Fork');
  says.push(both());
  git(odd, 'config', 'init.defaultBranch', 'nowhere');
  git(odd, 'config', 'remote.lost.prune', 'true');
  fs.appendFileSync(path.join(odd, '.git', 'config'), '[aep]\n\tbare\n');
  says.push(both());
  eq(says, [null, null, 'beta', 'My.Fork', 'zeta', 'My.Fork', 'My.Fork'].map((name) => [[name, 'main'], true]), 'and one listing of the configuration gives the remote and the base that asking git each time does');
  const surface = path.join(repo, '.aep', 'worktrees', '1-one');
  const stop = (cwd) => asked(path.join(HOOKS, 'stop.mjs'), [], cwd, JSON.stringify({ cwd, session_id: 's', stop_hook_active: false }));
  eq([stop(surface), stop(repo), stop(path.join(surface, '.aep'))], [[], [], []], 'the Stop hook starts nothing while a check is open, or in the main checkout');
  tick(path.join(surface, '.aep', 'efforts', '1-one', 'spec.md'));
  ok(stop(surface).length > 0, 'and looks once every check is ticked');
  const push = asked(path.join(HOOKS, 'guard.mjs'), [], surface, JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'git push origin 1-one' }, cwd: surface }));
  ok(push.length > 0 && push.length <= 14, `the guard starts git ${push.length} times for a push`, push);
  const many = asked(path.join(HOOKS, 'guard.mjs'), [], surface, JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'echo }#a }#b }#c }#d }#e # it\'s\ngit push origin 1-one' }, cwd: surface }));
  ok(many.length > 0 && many.length <= push.length, 'and no more often where a command is read several ways', many);
  ok(!/\brun\((?:'gh'|'glab'|name),/.test(read(path.join(HOOKS, 'guard.mjs'))), 'the forge too is asked through what remembers its answer for the call');
  eq(asked(path.join(HOOKS, 'guard.mjs'), [], surface, JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'npm test' }, cwd: surface })), [], 'and never for an ordinary command');

  // What was read of a branch is kept under its commit: nothing is asked again, and nothing new is missed.
  for (const words of [['may', '1-one', 'merge'], ['route', '1-one', '--role', 'reviewer']]) {
    asked(script, words, surface);
    const list = asked(script, words, surface);
    ok(list.length > 0 && list.length < 22, `aep ${words[0]} starts git ${list.length} times once a branch was read`, list);
  }
  const two = path.join(repo, '.aep', 'worktrees', '2-two');
  const spec = path.join(two, '.aep', 'efforts', '2-two', 'spec.md');
  const titled = () => JSON.stringify(aep(repo, 'status').out).includes('A name given just now');
  ok(!titled(), 'before a commit its words are not there');
  fs.writeFileSync(spec, read(spec).replace(/^status: .*$/m, (line) => `${line}\ntitle: A name given just now`).replace(/^title: (?!A name given).*\n/m, ''));
  git(two, 'commit', '-qam', 'name it');
  ok(titled(), 'and right after it they are');

  const three = path.join(repo, '.aep', 'worktrees', '3-three');
  tick(path.join(three, '.aep', 'efforts', '3-three', 'spec.md'));
  git(three, 'commit', '-qam', 'done');
  const landed = git(three, 'rev-parse', 'HEAD').trim();
  aep(repo, 'status');
  git(repo, 'merge', '-q', '--no-edit', landed);
  write(three, 'later.txt', 'written after the merge\n');
  git(three, 'add', '-A');
  git(three, 'commit', '-qm', 'more');
  aep(repo, 'status');
  ok(fs.existsSync(path.join(three, 'later.txt')) && git(repo, 'branch', '--list', '3-three').includes('3-three'), 'a branch that went on after its merge is not removed on what was read before');

  // Somebody commits while the tidy runs: git calls the hook as the tidy asks for changes, and it commits once.
  git(repo, 'merge', '-q', '--no-edit', '3-three');
  const marker = path.join(tempDir('speed-hook'), 'made').replace(/\\/g, '/');
  write(repo, '.git/late.sh', `#!/bin/sh\ncase "$(pwd)" in *3-three*) if [ ! -f "${marker}" ]; then touch "${marker}"; echo late > late.txt; git -c core.fsmonitor= add late.txt; git -c core.fsmonitor= commit -qm late; fi;; esac\nexit 1\n`);
  fs.chmodSync(path.join(repo, '.git', 'late.sh'), 0o755);
  git(repo, 'config', 'core.fsmonitor', path.join(repo, '.git', 'late.sh').replace(/\\/g, '/'));
  const tidied = aep(repo, 'close', '3-three').out;
  git(repo, 'config', '--unset', 'core.fsmonitor');
  ok(fs.existsSync(marker) && fs.existsSync(path.join(three, 'late.txt')) && git(repo, 'log', '-1', '--format=%s', '3-three').trim() === 'late', 'nor is one somebody commits to while its removal runs', tidied);
  aep(repo, 'close', '3-three');
  ok(git(repo, 'log', '--format=%s', '3-three').split('\n').includes('late'), 'and the next run keeps what was committed');
});

section('hooks', async () => {
  const hooks = json(read(path.join(SRC, 'adapters', 'claude', 'hooks', 'hooks.json')))?.hooks ?? {};
  eq(Object.keys(hooks).sort(), ['PermissionDenied', 'PostToolUse', 'PreToolUse', 'SessionStart', 'Stop', 'UserPromptSubmit'], 'hooks.json registers the events AEP uses, and no other');
  eq(hooks.PreToolUse.map((entry) => [entry.matcher.startsWith('^mcp__'), entry.hooks[0].onFailure ?? null]), [[false, null], [true, null], [true, 'block']], 'a guard that fails stops a merge, and lets any other call go to the normal permissions');
  const commands = (event) => (hooks[event] ?? []).flatMap((entry) => entry.hooks ?? []).map((h) => [h.command, ...(h.args ?? [])].join(' '));
  const start = commands('SessionStart');
  ok(start.some((c) => c.endsWith('/hooks/check-version.mjs')) && start.some((c) => c.endsWith('/hooks/session.mjs')), 'SessionStart runs check-version and session', start);
  const pre = hooks.PreToolUse ?? [];
  ok(pre.length > 0 && pre.every((entry) => (entry.hooks ?? []).every((h) => (h.args ?? []).join(' ').endsWith('/hooks/guard.mjs'))), 'PreToolUse runs the guard', pre);
  const stop = (hooks.Stop ?? []).flatMap((entry) => entry.hooks ?? []);
  ok(stop.length === 1 && (stop[0].args ?? []).join(' ').endsWith('/hooks/stop.mjs') && stop[0].timeout > Number(/const LIMIT = (\d+)/.exec(read(path.join(HOOKS, 'stop.mjs')))?.[1]), 'Stop runs the gate hook, with more time than the gate it starts', stop);
  ok(pre.filter((entry) => entry.hooks[0].onFailure === 'block').every((entry) => ['mcp__x__pull_request_merge', 'mcp__github__merge_pull_request'].every((tool) => new RegExp(entry.matcher).test(tool))), 'and the one that stops is the merge\'s');
  eq([commands('PostToolUse'), commands('PermissionDenied')].map((run) => run.map((line) => line.split('/').pop())), [['grants.mjs'], ['grants.mjs']], 'an answer and a refusal go to the hook that writes them down');
  eq((hooks.PostToolUse ?? []).map((entry) => entry.matcher), ['AskUserQuestion'], 'and of the answers only a person\'s');
  const matched = pre.map((entry) => entry.matcher).join('|');
  for (const tool of ['Bash', 'PowerShell', 'Monitor', 'Write', 'Edit', 'Agent']) ok(new RegExp(matched).test(tool), `the guard is matched on ${tool}`);
  for (const file of listFiles(HOOKS)) {
    const imports = [...read(path.join(HOOKS, file)).matchAll(/^import .* from '([^']+)';$/gm)].map((m) => m[1]);
    ok(imports.every((spec) => spec.startsWith('node:') || (['bridge.mjs', 'grants.mjs', 'prompt.mjs'].includes(file) && spec === './guard.mjs')), `${file} imports nothing but Node and the hooks beside it, so it runs from the plugin alone`, imports);
  }

  const home = path.join(TMP, 'hook-home');
  const env = { ...ENV, AEP_HOME: home };
  // Outside an AEP repository the hook says what to offer, by the tree's
  // layout, and where knowledge goes, so no global instructions file has to.
  const plain = makeRepo('hooks-plain');
  const outside = (cwd) => json(node(path.join(HOOKS, 'session.mjs'), [], { cwd, env, input: JSON.stringify({ cwd }) }).stdout)?.hookSpecificOutput?.additionalContext ?? '';
  let away = outside(plain);
  ok(/AEP does not run in this repository\. Offer \/aep:install once; if the human declines, work normally and do not offer it again this session\./.test(away), 'outside AEP the hook offers install once', away);
  ok(away.includes(`Write standing preferences to ${path.join(home, 'settings.md')}`) && away.includes(`Machine and tool facts go to ${path.join(home, 'references')}`) && /never to this runtime's own memory/.test(away), 'and says where knowledge is written, never the runtime\'s memory', away);
  write(plain, '.claude/decisions/one.md', '# One\n');
  away = outside(plain);
  ok(/This repository runs AEP 1\.x \(\.claude\/decisions\)\. Offer \/aep:manage, which upgrades it through 4\.15 first\./.test(away) && !/aep:install/.test(away), 'a 1.x layout gets the manage offer instead', away);
  write(plain, '.claude/tenure.md', '# Tenure\n');
  ok(/runs Tenure, not AEP\. AEP has no automated path from it: say so, and let the human decide/.test(outside(plain)), 'a Tenure repository gets no automated path', outside(plain));
  const broken = makeRepo('hooks-broken');
  write(broken, '.aep/index.md', '# Index\n');
  ok(/an \.aep\/ without protocol\.md[\s\S]*Offer \/aep:manage/.test(outside(broken)), 'an .aep/ without its protocol gets the manage offer', outside(broken));
  const homeRepo = makeRepo('hooks-home-dotfiles');
  write(homeRepo, '.aep/profile.md', '# Profile\n');
  const homeSaid = json(node(path.join(HOOKS, 'session.mjs'), [], { cwd: homeRepo, env: { ...ENV, AEP_HOME: path.join(homeRepo, '.aep') }, input: JSON.stringify({ cwd: homeRepo }) }).stdout)?.hookSpecificOutput?.additionalContext ?? '';
  ok(/Offer \/aep:install once/.test(homeSaid) && !/without protocol\.md/.test(homeSaid), 'a home-directory repository whose .aep/ is the AEP home gets the install offer, not an upgrade', homeSaid);
  const loose = tempDir('hooks-loose');
  away = outside(loose);
  ok(!/Offer \/aep/.test(away) && /Write standing preferences/.test(away), 'outside any repository the hook offers nothing and still says where knowledge goes', away);

  write(home, 'profile.md', '# Profile\n\nPrefers small pull requests and plain words.\n');
  write(home, 'references/git.md', '---\nuse-when: "using git on this machine"\nversion: 2.47.0\nsource: git --version\n---\n\n# git\n');
  const repo = installedRepo('hooks-aep');
  write(repo, '.aep/visions/launch.md', '---\nstatus: active\n---\n\n# Vision\n\nShip it.\n');
  write(repo, '.aep/visions/old.md', '---\nstatus: done\n---\n\n# Vision\n\nShipped.\n');
  draft(repo, 'oriented', ['one', 'two'], 'vision: launch\n');
  aepIn(repo)(repo, 'open', 'oriented');
  const visions = aepIn(repo)(repo, 'status', '--json').out?.boards?.[0]?.visions ?? [];
  eq(visions.map((v) => v.slug), ['launch'], 'status lists the active vision and not the done one');
  // A question gets one line on drawing the answer; anything else, and what no person typed, gets none.
  const { asksToLearn, LINE } = await load(path.join(HOOKS, 'prompt.mjs'));
  const asks = ['explain the cache', 'why did it stop?', 'what is a worktree?', 'How does the gate work', 'and which one is better for us?', 'compare both ways', 'do it. what changes for me?', 'i want to understand this', 'visually show me'];
  const none = ['do it', 'yes', 'merge it and tell the threads', 'fix the bug that shows what is wrong.', '/aep:effort how it works', '<task-notification>why it failed</task-notification>', '/aep:vision x: heartbeat\n\nA timer sent this, not the human. why', `why ${'x '.repeat(1200)}`, '# Brief\n\nA timer sent this, not the human. How?'];
  eq([asks.filter((text) => !asksToLearn(text)), none.filter(asksToLearn)], [[], []], 'the prompt hook knows a question from an order, a command and a timer');
  ok(LINE.length < 300 && /just answer/.test(LINE), 'its line is short, and leaves the choice to the agent', LINE);
  const prompted = (cwd, prompt) => node(path.join(HOOKS, 'prompt.mjs'), [], { cwd, env, input: JSON.stringify({ cwd, prompt }) }).stdout;
  eq([json(prompted(repo, 'why?'))?.hookSpecificOutput, prompted(repo, 'do it'), prompted(TMP, 'why?')], [{ hookEventName: 'UserPromptSubmit', additionalContext: LINE }, '', ''], 'it says it beside a question, and nothing for an order or outside AEP');
  const said = node(path.join(HOOKS, 'session.mjs'), [], { cwd: repo, env, input: JSON.stringify({ cwd: repo }) });
  const context = json(said.stdout)?.hookSpecificOutput?.additionalContext ?? '';
  eq(json(said.stdout)?.hookSpecificOutput?.hookEventName, 'SessionStart', 'session.mjs answers as SessionStart');
  const version = contract.readArtifact(path.join(SRC, 'protocol.md')).fields.version;
  ok(context.includes(String(version)), 'the session context names the AEP version', context);
  ok(context.includes('Prefers small pull requests and plain words.'), 'the session context carries the profile', context);
  const withRoster = `---\n${'# a note on the roster\n'.repeat(300)}---\n\n# Profile\n\nPrefers small pull requests and plain words.\n`;
  write(home, 'profile.md', withRoster);
  const rostered = json(node(path.join(HOOKS, 'session.mjs'), [], { cwd: repo, env, input: JSON.stringify({ cwd: repo }) }).stdout)?.hookSpecificOutput?.additionalContext ?? '';
  ok(rostered.includes('Prefers small pull requests and plain words.') && !rostered.includes('a note on the roster') && !/cut at/.test(rostered), 'the roster in the profile\'s frontmatter does not push the preferences out', rostered.slice(0, 2000));
  ok(/never to this runtime's own memory/.test(context), 'the session context says where knowledge is written', context);
  ok(!/product\.md/.test(context), 'the session context names no product page where there is none', context);
  write(repo, '.aep/product.md', '---\nuse-when: "starting a vision or an effort"\n---\n\n# Product\n\nA queue.\n');
  const withProduct = json(node(path.join(HOOKS, 'session.mjs'), [], { cwd: repo, env, input: JSON.stringify({ cwd: repo }) }).stdout)?.hookSpecificOutput?.additionalContext ?? '';
  ok(/\.aep\/product\.md: read it before a vision or an effort starts/.test(withProduct), 'the session context points to the product page where there is one', withProduct);
  fs.rmSync(path.join(repo, '.aep', 'product.md'));
  ok(context.includes('1-oriented') && /0\/2/.test(context), 'the session context lists the open effort and its checks', context);
  ok(/\blaunch\b/.test(context) && !/\bold\b/.test(context.replace(/\.aep\/[^\s]*/g, '')), 'the session context lists the active vision only', context);
  ok(context.includes('git.md') && context.includes('2.47.0'), 'the session context names user-scope references with versions', context);
  ok(context.length < 10000, 'the session context fits the runtime\'s cap');
  write(home, 'profile.md', `# Profile\n\n${'long preference text. '.repeat(1000)}\n`);
  const capped = json(node(path.join(HOOKS, 'session.mjs'), [], { cwd: repo, env, input: JSON.stringify({ cwd: repo }) }).stdout)?.hookSpecificOutput?.additionalContext ?? '';
  ok(capped.length < 10000 && capped.includes('profile.md'), 'a long profile is capped', capped.length);

  const plugin = path.join(TMP, 'plugin-root');
  write(plugin, 'aep/protocol.md', '---\nversion: 99.0.0\n---\n');
  const older = node(path.join(HOOKS, 'check-version.mjs'), [], { cwd: repo, env: { ...ENV, CLAUDE_PLUGIN_ROOT: plugin, CLAUDE_PROJECT_DIR: repo } });
  ok(/99\.0\.0/.test(older.stdout) && json(older.stdout)?.hookSpecificOutput, 'check-version notes a repository older than the running release', older.stdout);
  write(plugin, 'aep/protocol.md', `---\nversion: ${version}\n---\n`);
  const same = node(path.join(HOOKS, 'check-version.mjs'), [], { cwd: repo, env: { ...ENV, CLAUDE_PLUGIN_ROOT: plugin, CLAUDE_PROJECT_DIR: repo } });
  eq(same.stdout.trim(), '', 'check-version is silent when the releases match');
});

section('footprint', async () => {
  const guard = await import(pathToFileURL(path.join(HOOKS, 'guard.mjs')).href);
  const foot = await import(pathToFileURL(path.join(SCRIPTS, 'footprint.mjs')).href);
  const repo = installedRepo('footprint');
  const aep = aepIn(repo);
  draft(repo, 'tidy');
  const opened = aep(repo, 'open', 'tidy');
  const surface = opened.out.surface;
  // This suite's own folder in the temp folder stands for what an agent makes there.
  const made = tempDir('foot-made');
  const near = (rel) => path.join(made, rel);
  const slashed = (at) => at.replace(/\\/g, '/');
  const said = (tool, input, cwd = SRC) => guard.makes(tool, input, cwd).map(rel);
  // A path may come back by its folder's short name on Windows.
  function rel(at) { return slashed(path.relative(made, path.join(fs.realpathSync.native(path.dirname(at)), path.basename(at)))); }

  // What a command is about to make, however it names the place.
  const tmp = slashed(path.relative(fs.realpathSync.native(os.tmpdir()), made));
  eq(said('Bash', { command: `mkdir -p "${slashed(near('a/b/c'))}" && node x.mjs > ${slashed(near('out.txt'))} 2>&1` }), ['a', 'out.txt'], 'a command\'s new paths are read, each at its topmost new folder');
  eq(said('Bash', { command: `D="$TEMP/${tmp}/clone"; git clone x "$D" && ls \${D}/src` }), ['clone'], 'through $TEMP and a variable the command sets');
  eq(said('PowerShell', { command: `New-Item "$env:TEMP\\${tmp.replace(/\//g, '\\')}\\ps" -ItemType Directory` }), ['ps'], 'and as PowerShell names it');
  eq(said('Write', { file_path: near('note.md') }), ['note.md'], 'a file tool\'s new file too');
  fs.writeFileSync(near('theirs.txt'), 'x', 'utf8');
  eq(said('Bash', { command: `cat ${slashed(near('theirs.txt'))}; echo "${slashed(near(''))}"; ls src/temp $TEMP/${tmp}/*.log` }), [], 'what is there already, a pattern, and a path of the project are not');
  eq(said('Bash', { command: 'touch one.txt 2>&1' }, made), ['one.txt'], 'from inside the temp folder a bare name counts');

  const T = `$TEMP/${tmp}`;
  for (const [command, wanted, tool = 'Bash', cwd = SRC] of [
    [`bash -c "mkdir ${T}/n1"`, ['n1']],
    [`cd ${T}; mkdir n2`, ['n2']],
    [`cd ${T} && git clone https://example.com/a/n3.git`, ['n3']],
    [`(cd ${T} && touch n4); echo hi > n5`, ['n4']],
    [`X=$(mkdir ${T}/n6)`, ['n6']],
    [`Join-Path $env:TEMP "${tmp}\\n7" | % { mkdir $_ }; $d = Join-Path $env:TEMP '${tmp}/n8'; mkdir $d`, ['n7', 'n8'], 'PowerShell'],
    [`Set-Content ([IO.Path]::GetTempPath() + "x") y; mkdir "$([IO.Path]::GetTempPath())/${tmp}/n9"`, ['n9'], 'PowerShell'],
    [`cat ${T}/n10.log || grep x ${T}/n11 2> ${T}/n12`, ['n12']],
    [`until [ -f ${T}/n14 ]; do sleep 1; done; while [ ! -f ${T}/n15 ]; do cat ${T}/n16; done; if grep -q x ${T}/n17; then touch ${T}/n18; fi; ! test -f ${T}/n19`, ['n18']],
    [`# here's a note\nprintf x > ${T}/n20 # and it's done\ncat > ${T}/n21 <<EOF\nx\nEOF`, ['n20', 'n21']],
    [`mkdir "$env:TEMP\\${tmp.replace(/\//g, '\\')}\\n22", "$env:TEMP\\${tmp.replace(/\//g, '\\')}\\n23"`, ['n22', 'n23'], 'PowerShell'],
    [`pip install git+\${url}#egg=foo --target ${T}/n24`, ['n24']],
    [`echo \${n}#1 > ${T}/n25`, ['n25']],
    [`echo {#it's\ntouch ${T}/n26`, ['n26']],
    [`git commit -m "${'a/b c/d '.repeat(4000)}"`, [], 'Bash', made],
    [`echo ${'=/a'.repeat(20000)} ${T}/n13`, []],
  ]) {
    const began = Date.now();
    eq(said(tool, { command }, cwd).filter((at) => /^n\d+/.test(at)), wanted, `what it makes is read from: ${command.slice(0, 70)}`);
    ok(Date.now() - began < 3000, 'and soon, however long the text', Date.now() - began);
  }

  // The hook writes it down, and only for a repository on AEP.
  const hook = (tool, input, cwd = surface) => json(node(path.join(HOOKS, 'guard.mjs'), [], { cwd, input: JSON.stringify({ tool_name: tool, tool_input: input, cwd }) }).stdout)?.hookSpecificOutput ?? null;
  const ledger = path.join(repo, '.aep', 'scratch', 'footprint.jsonl');
  const paths = () => (fs.existsSync(ledger) ? read(ledger).trim().split('\n').filter(Boolean).map((line) => [json(line).effort, rel(json(line).path)]) : []);
  eq(hook('Bash', { command: `mkdir ${slashed(near('mine'))}` }), null, 'the guard says nothing about it');
  eq(paths(), [['1-tidy', 'mine']], 'and writes it down for the effort whose worktree this is, in the main checkout');
  hook('Bash', { command: `mkdir ${slashed(near('for-none'))}` }, repo);
  hook('Bash', { command: `cd "${slashed(surface)}" && cp README.md ${slashed(near('from-main.md'))}` }, repo);
  eq(paths().slice(1), [[null, 'for-none'], ['1-tidy', 'from-main.md']], 'one made from the main checkout is the effort\'s only where the command names its worktree');
  const plain = makeRepo('footprint-plain');
  hook('Bash', { command: `mkdir ${slashed(near('elsewhere'))}` }, plain);
  ok(!fs.existsSync(path.join(plain, '.aep')), 'outside AEP nothing is written');
  const bridged = await import(pathToFileURL(path.join(HOOKS, 'bridge.mjs')).href);
  bridged.judge('codex', { tool_name: 'Bash', tool_input: { command: `mkdir ${slashed(near('by-codex'))}` }, cwd: surface });
  ok(paths().some(([, at]) => at === 'by-codex'), 'another runtime\'s call is written down through the bridge');
  for (const command of ['git ls-files | xargs grep -l mktemp', 'find . -print0 | xargs -0 rg mktemp', 'command -v mktemp', 'mktemp --version', 'sudo -u bob grep mktemp x']) ok(!/names itself|mktemp/.test(hook('Bash', { command })?.permissionDecisionReason ?? ''), `one that makes none is not: ${command}`);
  for (const command of ['mktemp -d', 'D=$(mktemp)', 'mktemp -d "$TMPDIR/x.XXXX"', 'New-TemporaryFile']) ok(hook('Bash', { command })?.permissionDecision === 'deny', `a temporary file that names itself is refused: ${command}`);
  ok(hook('Bash', { command: 'mktemp -p .aep/scratch' }) === null && hook('Bash', { command: 'mktemp -d' }, plain) === null, 'not in the worktree\'s scratch, nor outside AEP');

  // What it lists is what the command made, and nothing that only shares a name.
  for (const name of ['mine', 'for-none', 'by-codex']) fs.mkdirSync(near(name));
  fs.writeFileSync(near('mine/deep.txt'), 'x', 'utf8');
  const look = (...args) => aep(repo, 'footprint', ...args);
  let r = look('1');
  eq([r.out.state, r.out.left.map((item) => path.basename(item.id)).sort()], ['left', ['by-codex', 'mine']], 'the list holds what was made and is still there', r.out);
  ok(/for-none/.test(look().out.summary) && look().out.left.length === 1, 'and, with no effort named in the main checkout, what no effort is named for', look().out);
  const rows = () => read(ledger).trim().split('\n').map(json);
  const later = (change) => fs.writeFileSync(ledger, `${rows().map((row) => JSON.stringify(change(row))).join('\n')}\n`, 'utf8');
  const kept = read(ledger);
  later((row) => ({ ...row, at: row.at + 60000 }));
  eq(look('1').out.left, [], 'what was there before its record is somebody else\'s');
  later((row) => ({ ...row, at: row.at - 60000 - 3 * 60 * 60000 }));
  eq(look('1').out.left, [], 'and so is what came hours after');
  fs.writeFileSync(ledger, `${kept}${JSON.stringify({ at: Date.now() - 1000, effort: '1-tidy', path: repo })}\n${JSON.stringify({ at: Date.now() - 1000, effort: '1-tidy', path: path.dirname(repo) })}\n${JSON.stringify({ at: 1, effort: '1-tidy', path: path.join(os.homedir(), 'x') })}\nnot json\n`, 'utf8');
  eq(look('1').out.left.map((item) => path.basename(item.id)).sort(), ['by-codex', 'mine'], 'a record that names a checkout, a folder that holds one, or a place outside the temp folder is never on the list');
  fs.appendFileSync(ledger, `${JSON.stringify({ at: Date.now() - 1000, effort: '1-tidy', by: 'aep:reviewer', path: near('copy') })}\n`, 'utf8');
  fs.mkdirSync(near('copy'));
  ok(/copy \(made by aep:reviewer\)/.test(look('1').out.summary), 'what a helper made says so', look('1').out);

  // What another effort made inside a folder of this one's is not this one's to remove.
  const row = (entry) => fs.appendFileSync(ledger, `${JSON.stringify({ at: Date.now() - 500, effort: '1-tidy', by: null, ...entry })}\n`, 'utf8');
  const listed = (name, effort = '1') => look(effort).out.left.find((item) => path.basename(item.id) === name);
  row({ path: near('shared') });
  row({ path: near('shared/b.txt'), effort: '2-other' });
  write(made, 'shared/a.txt', 'a');
  write(made, 'shared/b.txt', 'b');
  ok(listed('shared')?.holds?.[0].effort === '2-other' && /holds [^;]*b\.txt of 2-other/.test(look('1').out.summary), 'a folder that holds another effort\'s file says so', look('1').out);
  let gone = look('1', '--remove', near('shared'));
  ok(gone.code === 1 && /Nothing was removed/.test(gone.out.stop) && fs.existsSync(near('shared/b.txt')), 'and is not removed', gone.out);
  foot.say(path.dirname(ledger), '2-other', { kind: 'file', id: near('shared/b.txt') }, { mine: false });
  ok(listed('shared') && !listed('shared').holds, 'unless that effort said the file is not its own');
  fs.rmSync(path.join(path.dirname(ledger), '2-other'), { recursive: true });
  gone = look('1', '--keep', near('shared'), '--why', 'effort 2 has a file in it');
  ok(gone.code === 0 && fs.existsSync(near('shared/b.txt')), 'it can be kept', gone.out);
  fs.rmSync(near('shared'), { recursive: true });
  row({ path: near('both') });
  row({ path: near('both'), effort: '2-other', at: Date.now() - 100 });
  fs.writeFileSync(near('both'), 'x', 'utf8');
  ok(!listed('both') && foot.filesOf(path.dirname(ledger), '2-other').some((item) => path.basename(item.id) === 'both'), 'a path two efforts named is the one\'s that named it last before it was there');
  fs.rmSync(near('both'));

  // Nor what this effort keeps, or said is not its own, with the folder around it.
  for (const name of ['tw', 'tw/report.html', 'tw/notmine.txt']) row({ path: near(name) });
  write(made, 'tw/report.html', 'x');
  write(made, 'tw/notmine.txt', 'x');
  look('1', '--keep', near('tw/report.html'), '--why', 'the human reads it');
  look('1', '--not-mine', near('tw/notmine.txt'));
  look('1', '--remove', 'all');
  gone = look('1', '--remove', near('tw'));
  ok(gone.code === 1 && /the human reads it/.test(gone.out.stop) && fs.existsSync(near('tw/report.html')) && fs.existsSync(near('tw/notmine.txt')), 'a folder with something kept in it, or not its own, is not removed, by name or with all', gone.out);
  fs.rmSync(near('tw'), { recursive: true });
  for (const name of ['mine', 'by-codex', 'copy']) { fs.mkdirSync(near(name), { recursive: true }); row({ path: near(name), by: name === 'copy' ? 'aep:reviewer' : null }); }

  // A name only the shell knows the end of, a file moved in, and one made anew.
  hook('Bash', { command: `D=${slashed(near('run-$$'))}; mkdir $D; mkdir "${slashed(near('day-'))}$(date +%s)"` });
  fs.mkdirSync(near('run-4242'));
  fs.mkdirSync(near('day-17'));
  ok(listed('run-4242')?.guess && listed('day-17')?.guess && /start of its name alone/.test(look('1').out.summary), 'a file is found by the start of its name where the shell made up the rest', look('1').out);
  gone = write(made, 'old.tar', 'x');
  fs.utimesSync(gone, new Date(2020, 1, 1), new Date(2020, 1, 1));
  await new Promise((next) => setTimeout(next, 2600));
  row({ path: near('moved.tar'), at: Date.now() });
  fs.renameSync(gone, near('moved.tar'));
  ok(listed('moved.tar'), 'a file moved in is found, though it was born before', look('1').out.left);
  row({ path: near('clone'), at: Date.now() - 3 * 60 * 60000 });
  fs.mkdirSync(near('clone'));
  ok(!listed('clone'), 'one born long after its record is not');
  fs.rmSync(near('clone'), { recursive: true });
  fs.mkdirSync(near('clone'));
  hook('Bash', { command: `rm -rf ${slashed(near('clone'))} && mkdir ${slashed(near('clone'))}` });
  await new Promise((next) => setTimeout(next, 50));
  fs.rmSync(near('clone'), { recursive: true });
  fs.mkdirSync(near('clone'));
  ok(listed('clone'), 'but is once a command names it again');
  look('1', '--remove', `${near('clone')},${near('moved.tar')},${near('run-4242')},${near('day-17')}`);
  eq(['clone', 'moved.tar', 'run-4242', 'day-17'].filter((name) => fs.existsSync(near(name))), [], 'and each goes when it is named');

  // Programs: which run from the worktree, read off a list.
  const at = (dir) => slashed(dir);
  const list = [
    { pid: 1, parent: 0, started: 'a', command: 'explorer.exe' },
    { pid: 10, parent: 1, started: 'a', command: `claude --add-dir ${surface}` },
    { pid: 11, parent: 10, started: 'a', command: `bash -c "cd ${at(surface)} && node aep.mjs footprint"` },
    { pid: 12, parent: 11, started: 'a', command: 'node aep.mjs footprint' },
    { pid: 20, parent: 10, started: 'b', command: `bash -c 'cd "${at(surface)}" && npm run dev'` },
    { pid: 21, parent: 20, started: 'b', command: `node ${surface}${path.sep}node_modules${path.sep}vite` },
    { pid: 30, parent: 1, started: 'c', command: `node ${surface}.b1/server.js` },
    { pid: 31, parent: 1, started: 'c', command: `node ${surface}-two/server.js` },
    { pid: 32, parent: 1, started: 'c', command: `"C:\\Program Files\\Microsoft VS Code\\Code.exe" ${surface}` },
    { pid: 33, parent: 1, started: 'c', command: 'node server.js', cwd: surface },
  ];
  eq(foot.programsIn([surface], list, { self: 12 }).map((one) => one.id), ['20', '30', '33'], 'a server, a builder\'s and one that only stands there are listed, each once; the asker, an agent, an editor and another effort\'s are not');
  eq(foot.programsIn([surface], [{ pid: 40, parent: 1, started: 'c', command: 'target\\debug\\app.exe', exe: path.join(surface, 'target', 'debug', 'app.exe') }], { self: 12 }).map((one) => one.id), ['40'], 'one whose file lies there is, however its command names it');
  // Windows gives an ended parent's number to a new program: what is older than its parent is not its child.
  const day = (hour) => `2026-12-22T${hour}:00:00.0000000Z`;
  const reused = [{ pid: 5, parent: 1, started: day('10') , command: 'cargo test' }, { pid: 6, parent: 5, started: day('11'), command: 'rustc' }, { pid: 7, parent: 6, started: day('12'), command: 'link' }, { pid: 8, parent: 5, started: day('09'), command: 'browser' }, { pid: 9, parent: 8, started: day('12'), command: 'browser tab' }];
  eq(foot.familyOf(reused[0], reused).map((one) => one.pid), [5, 6, 7], 'a program\'s family leaves out an older program whose parent had its number');
  // A child started within the same second as the program that now holds its parent's number is still not its child.
  const same = [{ pid: 5, parent: 1, started: '2026-12-22T10:00:00.5000000Z' }, { pid: 8, parent: 5, started: '2026-12-22T10:00:00.1000000Z' }];
  eq(foot.familyOf(same[0], same).map((one) => one.pid), [5], 'to the millisecond');
  // Ending: 6 is still there, 7 was started by it meanwhile; 5's number went to a browser, which started 21.
  const [five, six] = reused;
  const after = [{ pid: 5, parent: 1, started: day('13'), command: 'browser' }, six, { pid: 7, parent: 6, started: day('14'), command: 'link' }, { pid: 21, parent: 5, started: day('14'), command: 'browser tab' }];
  const told = Date.parse(day('12'));
  eq(foot.stillOf([five, six], [five, six], after, told).map((one) => one.pid), [6, 7], 'what is ended next leaves out a program that got the number of one already ended, and what that one starts');
  // The browser that got 5's number may be on no list: it ended too, or shows no command line.
  eq(foot.stillOf([five, six], [five, six], after.slice(1), told).map((one) => one.pid), [6, 7], 'also where that program is not on the list');
  eq(foot.stillOf([five, six], [five, six], [{ pid: 22, parent: 5, started: '2026-12-22T11:30:00.0000000Z', command: 'link' }], told).map((one) => one.pid), [22], 'one started before the ending began is still ended, its parent gone or not');
  // A server opened an editor and the browser; a test drives a browser of its own.
  const launched = [{ pid: 50, parent: 1, started: day('10'), command: 'node server.js' }, { pid: 51, parent: 50, started: day('11'), command: '"C:\\Program Files\\Microsoft VS Code\\Code.exe" .' }, { pid: 52, parent: 51, started: day('11'), command: 'node language-server.js' },
    { pid: 53, parent: 50, started: day('11'), command: '"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" http://localhost:3000' }, { pid: 54, parent: 50, started: day('11'), command: 'chrome.exe --headless=new --remote-debugging-port=0' }, { pid: 55, parent: 50, started: day('11'), command: 'esbuild --service' }, { pid: 56, parent: 50, started: day('11'), command: 'claude' }];
  const parts = [launched[0], launched[4], { pid: 57, parent: 54, started: day('11'), command: 'chrome.exe --type=renderer' }, { pid: 58, parent: 50, started: day('11'), command: 'Code.exe --extensionTestsPath=out/test' }, { pid: 59, parent: 58, started: day('11'), command: 'Code.exe --type=gpu-process' }];
  eq(foot.familyOf(parts[0], parts, foot.isTheirs).map((one) => one.pid), [50, 54, 58, 57, 59], 'with the parts it started of itself');
  eq(foot.familyOf(launched[0], launched, foot.isTheirs).map((one) => one.pid), [50, 54, 55], 'ending a server leaves the editor, the agent and the browser it opened, and what those started; a browser a test drives goes');
  eq(foot.stillOf([launched[0]], [launched[0]], launched, Date.parse(day('12')), foot.isTheirs).map((one) => one.pid), [50, 54, 55], 'in every round');
  {
    const gone = node('--input-type=module', ['-e', `const { endOne } = await import(${JSON.stringify(pathToFileURL(path.join(SCRIPTS, 'footprint.mjs')).href)}); console.log(endOne({ kind: 'program', id: '999999', started: 'x' }));`], { env: { ...ENV, AEP_PROGRAMS: '', PATH: '', Path: '' } });
    eq(gone.stdout.trim(), 'false', 'nothing is said to have ended where the machine lists no programs');
  }
  ok(!['footprint.mjs', 'gate.mjs', 'contract.mjs'].some((name) => /taskkill[^\n]*['"]\/t['"]/i.test(read(path.join(SCRIPTS, name)))), 'and nothing is ended by a parent\'s number alone');
  {
    // Windows without its PowerShell, a Unix without `ps`.
    const lone = node('--input-type=module', ['-e', `const { programs, runningIn } = await import(${JSON.stringify(pathToFileURL(path.join(SCRIPTS, 'footprint.mjs')).href)}); console.log(JSON.stringify([programs(), runningIn([process.cwd()]).unread]));`], { env: { ...ENV, AEP_PROGRAMS: '', PATH: '', Path: '' } });
    eq(json(lone.stdout), [null, true], 'a machine that will not list its programs is said to, and no crash');
  }
  // As Linux tells it, with each program's folder, and a pipe after the command.
  const when = (seconds) => new Date(Date.UTC(2026, 11, 22, 3, 0, seconds)).toString();
  const linux = [
    { pid: 10, parent: 1, started: when(0), command: 'claude', cwd: surface },
    { pid: 11, parent: 10, started: when(1), command: 'node /opt/mcp/server.js', cwd: surface },
    { pid: 12, parent: 11, started: when(1), command: 'sh -c other', cwd: surface },
    { pid: 13, parent: 10, started: when(100), command: 'bash -c node aep.mjs close 1 2>&1 | tail -20', cwd: surface },
    { pid: 14, parent: 13, started: when(100), command: 'node aep.mjs close 1', cwd: surface },
    { pid: 15, parent: 13, started: when(100), command: 'tail -20', cwd: surface },
    { pid: 16, parent: 13, started: when(100), command: 'python3 -c x', cwd: surface },
    { pid: 17, parent: 13, started: when(40), command: 'node earlier.js', cwd: surface },
    { pid: 20, parent: 1, started: when(3), command: '-bash', cwd: surface },
    { pid: 21, parent: 1, started: when(3), command: `/Applications/Visual Studio Code.app/Contents/MacOS/Electron ${surface}` },
    { pid: 22, parent: 1, started: when(3), command: 'node server.js', cwd: surface },
    { pid: 23, parent: 10, started: when(3), command: 'bash -c npm run dev', cwd: surface },
    { pid: 24, parent: 13, started: when(100), command: `tee ${surface}/x.json`, cwd: surface },
    { pid: 25, parent: 13, started: when(100), command: 'bash -c node aep.mjs close 1 2>&1 | tail -20', cwd: surface },
    { pid: 26, parent: 13, started: when(100), command: `node ${surface}/server.js`, cwd: surface },
    { pid: 27, parent: 10, started: when(100), command: 'sh -c node other-hook.js', cwd: surface },
  ];
  eq(foot.programsIn([surface], linux, { self: 14 }).map((one) => one.id), ['17', '22', '23', '26'], 'by folder: a pipe after the command, an agent\'s own servers, a terminal and an editor are not listed; what runs from it is');

  // As Windows tells it, by what the guard wrote down of commands left running.
  const starts = [{ at: Date.parse(when(10)), effort: '1-tidy', start: 'cd web && node server.js --port 3000' }, { at: Date.parse(when(50)), effort: '2-other', start: 'node server.js --port 3000' }];
  const noFolder = [
    { pid: 30, parent: 1, started: when(11), command: '"C:\\Program Files\\nodejs\\node.exe" server.js --port 3000' },
    { pid: 31, parent: 1, started: when(5), command: 'node server.js --port 3000' },
    { pid: 32, parent: 1, started: when(12), command: 'node other.js' },
    { pid: 33, parent: 1, started: when(51), command: 'node server.js --port 3000' },
    { pid: 34, parent: 1, started: when(12), command: 'bash.exe -c "eval \'cd web && node server.js --port 3000\' && pwd"' },
  ];
  const strange = [
    { pid: 40, parent: 1, started: when(12), command: 'powershell -Command "cd C:\\someone-else; node server.js --port 3000"' },
    { pid: 41, parent: 1, started: when(12), command: `bash -c "cd ${slashed(path.dirname(surface))}/2-b && node server.js --port 3000"` },
    { pid: 42, parent: 1, started: new Date(Date.parse(when(10)) + 20 * 60000).toString(), command: 'node server.js --port 3000' },
  ];
  eq(foot.programsIn([surface], strange, { starts: starts.slice(0, 1), effort: '1-tidy' }), [], 'one that goes to another folder, or starts long after, is somebody else\'s');
  ok(foot.programsIn([surface], noFolder, { starts, effort: '1-tidy' }).every((one) => one.guess), 'and one known by its words says so');
  eq([foot.programsIn([surface], noFolder, { starts, effort: '1-tidy' }).map((one) => one.id), foot.programsIn([surface], noFolder, { starts, effort: '2-other' }).map((one) => one.id)], [['30', '34'], ['33']], 'where no folder is told, a program is found by the command that left it running, for the effort that ran it last');
  // Two sessions at once: each has a `sleep 5` of its own, and one whose session ended has nobody above it.
  const sleeps = [
    { pid: 60, parent: 1, started: when(0), command: 'claude.exe --output-format stream-json' },
    { pid: 61, parent: 60, started: when(11), command: 'bash.exe -c "read line; eval $line"' },
    { pid: 62, parent: 61, started: when(12), command: '"C:\\Program Files\\Git\\usr\\bin\\sleep.exe" 5' },
    { pid: 70, parent: 1, started: when(0), command: 'claude.exe --output-format stream-json' },
    { pid: 71, parent: 70, started: when(11), command: 'bash.exe -c "read line; eval $line"' },
    { pid: 72, parent: 71, started: when(12), command: '"C:\\Program Files\\Git\\usr\\bin\\sleep.exe" 5' },
    { pid: 80, parent: 999, started: when(12), command: 'sleep 5' },
  ];
  const slept = (host) => foot.programsIn([surface], sleeps, { starts: [{ at: Date.parse(when(10)), effort: '1-tidy', start: 'sleep 5; gh pr checks 1 --watch', ...(host ? { host } : {}) }], effort: '1-tidy' }).map((one) => one.id);
  eq([slept(60), slept(null)], [['62', '80'], ['62', '72', '80']], 'the same words under another session are that session\'s; what this one left, its shell gone too, is listed, and so is each where the record names no session');
  const nested = [{ pid: 90, parent: 1, started: when(0), command: 'claude.exe' }, { pid: 91, parent: 90, started: when(1), command: 'codex.exe exec' }, { pid: 92, parent: 91, started: when(11), command: 'bash.exe -c "read line; eval $line"' }, { pid: 93, parent: 92, started: when(12), command: 'node b.js' }];
  eq(foot.programsIn([surface], nested, { starts: [{ at: Date.parse(when(10)), effort: '1-tidy', start: 'node b.js', host: 90 }], effort: '1-tidy' }).map((one) => one.id), ['93'], 'one under another app that the session itself runs is the session\'s');
  const ended = spawnSync(process.execPath, ['-e', '']).pid;
  const going = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { stdio: 'ignore' });
  const twoLeft = path.join(tempDir('footprint-ended'), 'programs.json');
  fs.writeFileSync(twoLeft, JSON.stringify([ended, going.pid].map((pid) => ({ pid, parent: 999, started: when(12), command: 'node b.js' }))));
  const usual = process.env.AEP_PROGRAMS;
  process.env.AEP_PROGRAMS = twoLeft;
  const stillThere = foot.runningIn([surface], { starts: [{ at: Date.parse(when(10)), effort: '1-tidy', start: 'node b.js' }], effort: '1-tidy' }).items.map((one) => one.id);
  if (usual === undefined) delete process.env.AEP_PROGRAMS; else process.env.AEP_PROGRAMS = usual;
  going.kill();
  eq(stillThere, [String(going.pid)], 'one known by its words that has ended by then is not listed');
  const { effortOf } = await load(path.join(HOOKS, 'guard.mjs'));
  eq(['cd ./.aep/worktrees/*-fix && x', 'cd ./.aep/worktrees/$s', 'cd ./.aep/worktrees/9*/a', 'ls ./.aep/worktrees/9-fix/a', 'ls ./.aep/worktrees/9-fix.b1/a', 'ls .aep/worktrees/9-fix/a'].map((command) => effortOf({ main: repo, top: repo }, repo, command)), [null, null, null, '9-fix', '9-fix', '9-fix'], 'a name the shell still fills in is no effort\'s');
  const startsNow = () => read(ledger).trim().split('\n').map(json).filter((entry) => entry?.start).map((entry) => [entry.effort, entry.start]);
  hook('Bash', { command: 'node server.js' });
  hook('Bash', { command: 'npm test 2>&1 | tail && echo done' });
  eq(startsNow(), [], 'a command that ends by itself is not written down');
  hook('Bash', { command: 'node server.js', run_in_background: true });
  hook('Bash', { command: 'node b.js & sleep 1' });
  hook('PowerShell', { command: 'Start-Process node -ArgumentList c.js' });
  eq(startsNow(), [['1-tidy', 'node server.js'], ['1-tidy', 'node b.js & sleep 1'], ['1-tidy', 'Start-Process node -ArgumentList c.js']], 'one left running is');
  const before = read(ledger);
  const wrote = (pid) => { fs.writeFileSync(ledger, before); node(path.join(HOOKS, 'guard.mjs'), [], { cwd: surface, env: { ...ENV, CLAUDE_PID: pid }, input: JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'node d.js', run_in_background: true }, cwd: surface }) }); return json(read(ledger).trim().split('\n').at(-1)); };
  const [hosted, bare] = [wrote('4242'), wrote('')];
  eq([hosted.start, hosted.host, bare.start, 'host' in bare], ['node d.js', 4242, 'node d.js', false], 'with the program the session is, where Claude Code names it');
  fs.writeFileSync(ledger, before);
  const inherited = process.env.CLAUDE_PID;
  process.env.CLAUDE_PID = '4242';
  bridged.judge('codex', { tool_name: 'Bash', tool_input: { command: 'nohup node e.js &' }, cwd: surface });
  if (inherited === undefined) delete process.env.CLAUDE_PID; else process.env.CLAUDE_PID = inherited;
  const other = json(read(ledger).trim().split('\n').at(-1));
  eq([other.start, 'host' in other], ['nohup node e.js &', false], 'and never for another runtime, which only inherited that number');
  fs.writeFileSync(ledger, before);
  const docker = [{ ID: 'c1', Names: 'db', Image: 'postgres', Labels: `a=b,com.docker.compose.project.working_dir=${surface}` }, { ID: 'c2', Names: 'other', Image: 'redis', Labels: 'com.docker.compose.project.working_dir=/elsewhere' }];
  eq(foot.containersIn([surface], `${docker.map((one) => JSON.stringify(one)).join('\n')}\n`).map((one) => [one.id, one.what]), [['c1', 'db (postgres)']], 'a container Docker started from the worktree is listed, and no other');

  // Nobody gets past the list, nothing goes unless the agent says so, and each answer holds when given twice.
  const running = (...items) => fs.writeFileSync(ENV.AEP_PROGRAMS, JSON.stringify(items), 'utf8');
  const server = { pid: 4000001, parent: 1, started: 's1', command: `node ${surface}/dev-server.js` };
  const editor = { pid: 4000002, parent: 1, started: 's1', command: `node ${surface}/watch.js` };
  const spec = path.join(surface, '.aep', 'efforts', '1-tidy', 'spec.md');
  const stop = (more = {}) => json(node(path.join(HOOKS, 'stop.mjs'), [], { cwd: surface, input: JSON.stringify({ cwd: surface, session_id: 's', stop_hook_active: false, ...more }) }).stdout);
  running(server, editor);
  eq(stop(), null, 'the Stop hook looks at nothing while a check is open');
  tick(spec);
  git(surface, 'add', '-A');
  git(surface, 'commit', '-q', '-m', 'work');
  const sent = stop();
  ok(sent?.decision === 'block' && ['4000001', '4000002', 'mine', 'by-codex', 'copy', '--remove <id>', '--keep <id>', '--not-mine <id>'].every((part) => sent.reason.includes(part)), 'with every check ticked it sends the session back to go through the list, files and programs', sent);
  eq(stop({ stop_hook_active: true }), null, 'once a turn');
  r = aep(repo, 'close', '1');
  ok(r.code === 1 && /1-tidy left 5 things on this machine/.test(r.out.stop) && fs.existsSync(near('mine')), 'close refuses, and has removed nothing', r.out);
  ok(aep(repo, 'land', '1').code === 1, 'and so does land');
  ok(/needs --why/.test(look('1', '--keep', '4000001').out.stop ?? ''), 'keeping one needs a reason');
  ok(/one at a time/.test(look('1', '--keep', '4000001', '--why', 'x', '--remove', 'all').out.stop ?? ''), 'one answer at a time');
  look('1', '--not-mine', '4000002');
  r = look('1', '--not-mine', '4000002');
  ok(r.code === 0 && /already marked/.test(r.out.summary), 'said twice, it is said once', r.out);
  look('1', '--keep', '4000001', '--why', 'the human looks at it');
  r = look('1', '--keep', near('copy'), '--why', 'effort 2 reads it');
  eq([r.out.left.map((one) => path.basename(one.id)).sort(), r.out.kept.map((one) => one.why).sort()], [['by-codex', 'mine'], ['effort 2 reads it', 'the human looks at it']], 'what another agent or the human needs is kept with why, and leaves the list');
  running({ ...server, started: 's2' }, editor);
  eq(look('1').out.left.filter((one) => one.kind === 'program').map((one) => one.id), ['4000001'], 'its number on a program started since is another program');
  running(editor);
  ok(/not on the list any more/.test(look('1', '--remove', '4000001').out.summary), 'removing what is gone is no failure');
  look('1', '--remove', near('mine'));
  ok(!fs.existsSync(near('mine')) && fs.existsSync(near('by-codex')), 'one named goes, and no other');
  r = look('1', '--remove', 'all');
  ok(!fs.existsSync(near('by-codex')) && fs.existsSync(near('copy')) && fs.existsSync(near('theirs.txt')) && fs.existsSync(near('for-none')) && r.out.state === 'kept', 'all is every file without an answer, and never one kept', r.out);
  eq(stop(), null, 'with every line answered the turn ends');
  r = aep(repo, 'close', '1');
  ok(r.code === 0 && fs.existsSync(near('copy')), 'and close goes through, leaving what was kept', r.out);
  ok(aep(repo, 'close', '1').code === 0, 'and runs again');
  row({ path: near('after-close') });
  fs.mkdirSync(near('after-close'));
  r = aep(repo, 'land', '1');
  ok(r.code === 1 && /after-close/.test(r.out.stop ?? ''), 'what a fix leaves after the close stops the landing', r.out);
  r = look('1', '--not-mine', near('after-close'));
  ok(r.code === 0 && r.out.state === 'kept', 'and is answered though the worktree is gone', r.out);

  // After the merge: AEP's own notes on the effort go, and what was kept is asked about again.
  const scratch = path.join(repo, '.aep', 'scratch', '1-tidy');
  for (const name of ['now.md', 'gate.json', 'gate.log', 'stop.json']) fs.writeFileSync(path.join(scratch, name), '{}', 'utf8');
  git(repo, 'merge', '-q', '--no-ff', '-m', 'merge', '1-tidy');
  r = aep(repo, 'close', '1');
  ok(r.code === 0 && fs.readdirSync(scratch).join() === 'footprint.json' && fs.existsSync(near('copy')) && /it kept [^\n]*copy[^\n]*effort 2 reads it[^\n]*--remove/.test(r.out.summary), 'the tidy after a merge clears AEP\'s own notes, and names what was kept without touching it', r.out);
  look('1', '--remove', near('copy'));
  fs.writeFileSync(path.join(scratch, 'theirs.md'), 'x', 'utf8');
  for (let time = 0; time < 3; time += 1) r = aep(repo, 'close', '1');
  ok(r.code === 0 && !/after-close/.test(r.out.summary) && fs.existsSync(near('after-close')), 'what it said is not its own is not asked about again, however often close runs', r.out);
  fs.rmSync(near('after-close'), { recursive: true });
  running();
  r = aep(repo, 'close', '1');
  ok(r.code === 0 && fs.readdirSync(scratch).join() === 'theirs.md', 'once nothing is kept the answers go too, and a file it does not know stays', r.out);

  // What was made for no effort has the same three answers.
  aep(repo, 'status');
  eq(look().out.left.map((one) => path.basename(one.id)), ['for-none'], 'a file made for no effort stays on its own list');
  look('--keep', near('for-none'), '--why', 'the vision reads it');
  eq([look().out.left.length, look().out.kept.length], [0, 1], 'which takes the same answers');
  look('--remove', near('for-none'));
  ok(!fs.existsSync(near('for-none')) && look().out.state === 'clear', 'and clears');
  const later5 = { now: Date.now() + 3 * 60 * 60000 };
  ok(foot.forgetGone(path.dirname(scratch), later5) > 0 && foot.forgetGone(path.dirname(scratch), later5) === 0, 'records of what is gone are dropped, once');
  const many = Array.from({ length: 300 }, (_, n) => JSON.stringify({ at: 1000 + n, effort: null, path: near(`never-${n}`) }));
  fs.writeFileSync(ledger, `${many.join('\n')}\n`, 'utf8');
  const stat = fs.lstatSync;
  let added = false;
  fs.lstatSync = (...args) => { if (!added && /never-200/.test(String(args[0]))) { added = true; row({ path: near('since') }); } return stat(...args); };
  try { foot.forgetGone(path.dirname(ledger)); } finally { fs.lstatSync = stat; }
  ok(added && /since/.test(read(ledger)) && !/never-/.test(read(ledger)), 'and one written meanwhile by another session is carried over', read(ledger).slice(0, 200));

  // On this machine, with a real program.
  const until = async (test) => { for (const end = Date.now() + 20000; Date.now() < end;) { const got = test(); if (got) return got; await new Promise((next) => setTimeout(next, 200)); } return null; };

  const lone = tempDir('foot-live');
  const script = write(lone, 'server.mjs', "import { spawn } from 'node:child_process';\nif (process.argv[2]) spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore', windowsHide: true }).unref();\nsetInterval(() => {}, 1000);\n");
  const child = spawn(process.execPath, [script, 'child'], { stdio: 'ignore', detached: true, windowsHide: true });
  child.unref();
  const faked = process.env.AEP_PROGRAMS;
  delete process.env.AEP_PROGRAMS;
  try {
    const live = await until(() => foot.runningIn([lone]).items.find((one) => one.id === String(child.pid)));
    ok(live, 'a real program started from a folder is found', foot.runningIn([lone]));
    const children = foot.programs().filter((one) => one.parent === child.pid);
    ok(live && foot.endOne({ ...live, started: 'another' }) && foot.programs().some((one) => one.pid === child.pid), 'one with the same number and another start is not ended');
    ok(live && foot.endOne(live) && !foot.programs().some((one) => one.pid === child.pid || children.some((two) => two.pid === one.pid)) && children.length > 0, 'it is ended with what it started');
    ok(live && foot.endOne(live), 'and ending it again is no failure');
  } finally {
    if (faked !== undefined) process.env.AEP_PROGRAMS = faked;
    try { process.kill(child.pid); } catch { /* ended above */ }
  }

  const page = read(path.join(SRC, 'skills', 'effort', 'footprint.md'));
  ok(/never\s+end\s+programs\s+by\s+name/.test(page) && /another agent may still need it/.test(page) && /can miss what no command names/.test(page) && /not proof/.test(page) && read(path.join(SRC, 'skills', 'effort.md')).includes('[[skills/effort/footprint]]') && read(path.join(SRC, 'agents', 'builder.md')).includes('[[skills/effort/footprint]]') && /\*\*Leave nothing behind\*\*/.test(read(path.join(SRC, 'protocol.md'))), 'the protocol, the effort skill and the builder say so, and the page says what the hook cannot see');
});

section('gate', () => {
  const RULE = '.aep/settings.md';
  const COUNT = 'const fs = require("fs"); fs.appendFileSync(require("path").join(process.env.AEP_TEST_RUNS, "runs"), "x"); process.exit(fs.existsSync("broken.txt") ? 1 : 0);\n';
  const repo = installedRepo('gate');
  const runsDir = tempDir('gate-runs');
  const runs = () => (fs.existsSync(path.join(runsDir, 'runs')) ? read(path.join(runsDir, 'runs')).length : 0);
  const env = { ...ENV, AEP_TEST_RUNS: runsDir };
  const aep = (cwd, ...args) => {
    const result = node(path.join(cwd, '.aep', 'scripts', 'aep.mjs'), args, { cwd, env });
    return { code: result.code, out: json(result.stdout) ?? {}, text: `${result.stdout}${result.stderr}` };
  };
  const setGate = (root, command) => fs.writeFileSync(path.join(root, RULE), read(path.join(root, RULE)).replace(/^gate: .*$/m, () => `gate: ${JSON.stringify(command)}`), 'utf8');
  ok(/^gate: ""$/m.test(read(path.join(repo, RULE))), 'the seeded settings carry an empty gate:');

  // A base that still keeps its gate in the version-control rule holds the
  // branch that moves it to settings.md.
  {
    const older = installedRepo('gate-older');
    fs.rmSync(path.join(older, RULE));
    write(older, 'gate.cjs', COUNT);
    const rule = path.join(older, '.aep', 'rules', 'version-control.md');
    fs.writeFileSync(rule, read(rule).replace(/\n---\n/, '\ngate: "node gate.cjs"\n---\n'), 'utf8');
    git(older, 'add', '-A');
    git(older, 'commit', '-q', '-m', 'chore: settings as 5.6 kept them');
    draft(older, 'moves', ['works']);
    const surface = aep(older, 'open', 'moves').out.surface;
    ok(aep(surface, 'settings', '--move', '--apply').code === 0 && /^gate: "node gate\.cjs"$/m.test(read(path.join(surface, RULE))) && !/^gate:/m.test(read(path.join(surface, '.aep', 'rules', 'version-control.md'))), 'a branch moves the gate to settings.md');
    tick(path.join(surface, '.aep', 'efforts', '1-moves', 'spec.md'));
    write(surface, 'broken.txt', 'x\n');
    git(surface, 'add', '-A');
    git(surface, 'commit', '-q', '-m', 'chore: one settings file');
    let closed = aep(older, 'close', 'moves');
    ok(closed.code === 1 && closed.out.gate?.state === 'failed' && closed.out.gate.proposed === undefined, 'and is still held to the base\'s gate, the same one', closed.out);
    git(surface, 'rm', '-q', 'broken.txt');
    git(surface, 'commit', '-q', '-m', 'fix: the cause');
    closed = aep(older, 'close', 'moves');
    ok(closed.code === 0 && closed.out.gate?.command === 'node gate.cjs' && closed.out.gate.remembered === false, 'which lets it close once it passes', closed.out);
    fs.rmSync(path.join(runsDir, 'runs'), { force: true });
  }

  // An effort given to a vision leaves the index stale, and a gate may check it: the first close passes, and commits it.
  {
    const indexed = installedRepo('gate-index');
    setGate(indexed, 'node .aep/scripts/index.mjs --check && node red.cjs');
    write(indexed, 'red.cjs', 'process.exit(require("fs").existsSync("red.txt") ? 1 : 0);\n');
    git(indexed, 'add', '-A');
    git(indexed, 'commit', '-qm', 'chore: the gate reads the index');
    for (const [name, first] of [['one', 'close'], ['two', 'gate']]) {
      draft(indexed, name, ['works']);
      const { effort, surface } = aep(indexed, 'open', name).out;
      const spec = path.join(surface, '.aep', 'efforts', effort, 'spec.md');
      tick(spec);
      fs.writeFileSync(spec, read(spec).replace(/^status: .*$/m, '$&\nvision: alpha'), 'utf8');
      git(surface, 'commit', '-qam', 'docs: verified');
      const stale = node(path.join(surface, '.aep', 'scripts', 'index.mjs'), ['--check'], { cwd: surface }).code;
      if (first === 'close') {
        write(surface, 'red.txt', 'x\n');
        git(surface, 'add', 'red.txt');
        git(surface, 'commit', '-qm', 'feat: a fault');
        const refused = aep(surface, 'close', effort);
        ok(refused.code === 1 && refused.out.gate?.state === 'failed' && git(surface, 'status', '--porcelain') === '', 'a close whose gate fails leaves the index as it was', refused.out);
        git(surface, 'rm', '-q', 'red.txt');
        git(surface, 'commit', '-qm', 'fix: the fault');
      }
      const said = aep(surface, first, effort);
      if (first === 'gate') eq(git(surface, 'status', '--porcelain'), '', 'aep gate leaves nothing changed');
      const closed = first === 'close' ? said : aep(surface, 'close', effort);
      const left = git(surface, 'status', '--porcelain') || node(path.join(surface, '.aep', 'scripts', 'index.mjs'), ['--check'], { cwd: surface }).stderr;
      ok(stale === 1 && said.code === 0 && closed.code === 0 && !left, `a stale index does not stop ${first}, and the close commits it`, { stale, said: said.out, closed: closed.out, left });
    }
  }

  // No gate: nothing runs and nothing refuses.
  draft(repo, 'free', ['works']);
  let r = aep(repo, 'open', 'free');
  r = aep(repo, 'gate', 'free');
  ok(r.code === 0 && r.out.state === 'none', 'aep gate with no gate set runs nothing', r.out);

  // A branch that sets one proposes it; it is not in force until it merges.
  const freeSurface = path.join(repo, '.aep', 'worktrees', '1-free');
  write(freeSurface, 'gate.cjs', COUNT);
  setGate(freeSurface, 'node gate.cjs');
  r = aep(repo, 'gate', 'free');
  ok(r.code === 0 && r.out.state === 'passed' && r.out.in_force === false && runs() === 1 && /counts once it has merged/.test(r.out.summary), 'a gate only the branch sets runs when asked, and says it is not in force', r.out);
  write(freeSurface, 'broken.txt', 'x\n');
  git(freeSurface, 'add', '-A');
  tick(path.join(freeSurface, '.aep', 'efforts', '1-free', 'spec.md'));
  git(freeSurface, 'commit', '-q', '-m', 'feat: a gate');
  r = aep(repo, 'close', 'free');
  ok(r.code === 0 && runs() === 1, 'close does not run a gate the base does not carry', r.out);

  write(repo, 'gate.cjs', COUNT);
  setGate(repo, 'node gate.cjs');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'chore: set the gate');

  draft(repo, 'held', ['works']);
  r = aep(repo, 'open', 'held');
  const surface = r.out.surface;
  const spec = path.join(surface, '.aep', 'efforts', r.out.effort, 'spec.md');
  fs.rmSync(path.join(runsDir, 'runs'));

  // The hook: silent until every check is ticked, then it holds the turn.
  const stopHook = (cwd, more = {}) => {
    const result = node(path.join(HOOKS, 'stop.mjs'), [], { cwd, env, input: JSON.stringify({ cwd, session_id: 's1', hook_event_name: 'Stop', stop_hook_active: false, background_tasks: [], ...more }) });
    return { code: result.code, text: result.stdout.trim(), out: json(result.stdout) };
  };
  write(surface, 'broken.txt', 'x\n');
  let h = stopHook(surface);
  ok(h.code === 0 && h.text === '' && runs() === 0, 'the Stop hook runs nothing while a check is unticked', h);
  tick(spec);
  h = stopHook(repo);
  ok(h.code === 0 && h.text === '' && runs() === 0, 'nor in the main checkout', h);
  h = stopHook(surface, { background_tasks: [{ id: 'b1' }] });
  ok(h.text === '' && runs() === 0, 'nor while background work is still running', h);
  h = stopHook(surface);
  ok(h.code === 0 && h.out?.decision === 'block' && /node gate\.cjs/.test(h.out.reason) && /try 1 of 3/.test(h.out.reason) && runs() === 1, 'with every check ticked it runs the gate, and a failure holds the turn with the reason', h);
  stopHook(surface, { stop_hook_active: true });
  h = stopHook(surface, { stop_hook_active: true });
  ok(h.out?.decision === 'block' && /try 3 of 3/.test(h.out.reason), 'and again, three times in a row', h);
  h = stopHook(surface, { stop_hook_active: true });
  ok(!h.out?.decision && /still fails after 3 tries/.test(h.out?.systemMessage ?? ''), 'the fourth failure ends the turn and tells the human', h);
  h = stopHook(surface);
  ok(h.out?.decision === 'block' && /try 1 of 3/.test(h.out.reason), 'a turn the human starts counts from one again', h);
  const plain = makeRepo('gate-plain');
  h = stopHook(plain);
  ok(h.code === 0 && h.text === '', 'the Stop hook is silent outside AEP', h);

  // close: refuses while it fails, on a committed tree, and --stop still stops.
  git(surface, 'add', '-A');
  git(surface, 'commit', '-q', '-m', 'feat: broken');
  let before = runs();
  r = aep(repo, 'close', 'held');
  ok(r.code === 1 && r.out.gate?.state === 'failed' && /failed \(exit 1\)/.test(r.out.stop) && runs() === before + 1 && fs.existsSync(r.out.gate.log) && /^status: accepted$/m.test(read(spec)), 'close refuses while the gate fails, names the log, and stamps nothing', r.out);
  // The branch cannot loosen it: the base's copy decides.
  setGate(surface, '');
  git(surface, 'commit', '-q', '-am', 'chore: drop the gate');
  before = runs();
  r = aep(repo, 'close', 'held');
  ok(r.code === 1 && runs() === before + 1 && /This branch sets gate: empty, which counts once it has merged/.test(r.out.stop), 'a branch that empties the gate is still held to the base\'s', r.out);
  git(surface, 'revert', '--no-edit', 'HEAD');

  git(surface, 'rm', '-q', 'broken.txt');
  git(surface, 'commit', '-q', '-m', 'fix: the cause');
  before = runs();
  h = stopHook(surface);
  ok(h.text === '' && runs() === before + 1, 'a passing gate lets the turn end in silence', h);
  fs.writeFileSync(spec, read(spec).replace('verified by the suite', 'verified again'), 'utf8');
  h = stopHook(surface);
  r = aep(surface, 'gate');
  ok(h.text === '' && r.out.state === 'passed' && r.out.remembered === true && runs() === before + 1, 'a pass on the same tree is remembered, and the effort\'s records do not count as a change', r.out);
  write(surface, 'more.txt', 'x\n');
  r = aep(surface, 'gate');
  ok(r.out.remembered === false && runs() === before + 2, 'a new file, even untracked, runs it again', r.out);
  ok(git(surface, 'diff', '--cached', '--name-only') === '', 'and asking leaves the index as it was');
  fs.rmSync(path.join(surface, 'more.txt'));

  // A gate that writes files git sees has not judged what would be committed.
  const wrote = aep(surface, 'gate').out;
  ok(wrote.state === 'passed', 'the tree passes as committed', wrote);
  before = runs();
  r = aep(repo, 'close', 'held');
  ok(r.code === 0 && r.out.closed === 'clean' && r.out.gate?.remembered === true && runs() === before, 'close takes the remembered pass on the same files and closes', r.out);

  // land judges the head that lands, also where close ran before the last commit.
  draft(repo, 'landed', ['works']);
  r = aep(repo, 'open', 'landed');
  const late = r.out.surface;
  tick(path.join(late, '.aep', 'efforts', r.out.effort, 'spec.md'));
  r = aep(repo, 'land', 'landed');
  ok(r.code === 0 && r.out.state === 'ready', 'land closes and is ready where the gate passes', r.out);
  before = runs();
  r = aep(repo, 'land', 'landed');
  ok(r.out.state === 'ready' && runs() === before, 'landing again costs no second run', r.out);
  write(late, 'broken.txt', 'x\n');
  git(late, 'add', '-A');
  git(late, 'commit', '-q', '-m', 'fix: a late change');
  r = aep(repo, 'land', 'landed');
  ok(r.code === 1 && r.out.gate?.state === 'failed', 'land refuses a commit made after the close that breaks the gate', r.out);
  fs.rmSync(path.join(late, 'broken.txt'));
  before = runs();
  r = aep(repo, 'land', 'landed');
  ok(r.code === 1 && r.out.dirty?.includes('broken.txt') && /uncommitted changes/.test(r.out.stop) && runs() === before, 'land refuses a fix nobody committed: the branch still holds the broken commit', r.out);
  git(late, 'checkout', '--', 'broken.txt');

  // A gate that reads the effort's records: a pass outlives a tick, not a record that aep check now fails.
  setGate(repo, 'node .aep/scripts/aep.mjs check');
  git(repo, 'commit', '-q', '-am', 'chore: the gate is aep check');
  draft(repo, 'records', ['works']);
  r = aep(repo, 'open', 'records');
  const kept = r.out.surface;
  const keptSpec = path.join(kept, '.aep', 'efforts', r.out.effort, 'spec.md');
  r = aep(kept, 'gate');
  ok(r.out.state === 'passed' && r.out.remembered === false, 'a gate that runs aep check passes on a sound spec', r.out);
  tick(keptSpec);
  r = aep(kept, 'gate');
  ok(r.out.state === 'passed' && r.out.remembered === true, 'and is remembered once a check is ticked', r.out);
  const sound = read(keptSpec);
  fs.writeFileSync(keptSpec, sound.replace(/^status: .*$/m, '$&\neffort: banana'), 'utf8');
  r = aep(repo, 'close', 'records');
  ok(r.code === 1 && r.out.gate?.state === 'failed' && /banana/.test(r.out.gate.tail), 'close goes by every file: a record the gate reads and now fails refuses it', r.out);
  fs.writeFileSync(keptSpec, sound, 'utf8');
  r = aep(repo, 'close', 'records');
  ok(r.code === 0 && r.out.gate?.remembered === false, 'and runs it once more for records it has not judged', r.out);
  const stamped = fs.statSync(path.join(repo, '.aep', 'scratch', r.out.effort, 'gate.json')).mtimeMs;
  r = aep(repo, 'land', 'records');
  ok(r.code === 0 && r.out.state === 'ready' && fs.statSync(path.join(repo, '.aep', 'scratch', r.out.effort, 'gate.json')).mtimeMs === stamped, 'landing then takes that pass for the closed branch', r.out);

  // land may make the worktree itself, and setup may change files there that the branch does not hold.
  write(repo, 'source.txt', '1\n');
  write(repo, 'generated.txt', '1\n');
  write(repo, 'generate.cjs', 'const fs = require("fs"); fs.copyFileSync("source.txt", "generated.txt");\n');
  write(repo, 'same.cjs', 'const fs = require("fs"); process.exit(fs.readFileSync("source.txt", "utf8") === fs.readFileSync("generated.txt", "utf8") ? 0 : 1);\n');
  setGate(repo, 'node same.cjs');
  fs.writeFileSync(path.join(repo, RULE), read(path.join(repo, RULE)).replace(/^setup: .*$/m, 'setup: "node generate.cjs"'), 'utf8');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'chore: a setup that generates');
  draft(repo, 'made', ['works']);
  r = aep(repo, 'open', 'made');
  const made = r.out;
  tick(path.join(made.surface, '.aep', 'efforts', made.effort, 'spec.md'));
  r = aep(repo, 'close', 'made');
  ok(r.code === 0 && !fs.existsSync(made.surface), 'the effort closes and its worktree goes', r.out);
  const elsewhere = path.join(tempDir('gate-late'), 'tree');
  git(repo, 'worktree', 'add', '-q', elsewhere, made.branch);
  write(elsewhere, 'source.txt', '2\n');
  git(elsewhere, 'commit', '-q', '-am', 'feat: a late source, its output forgotten');
  git(repo, 'worktree', 'remove', '--force', elsewhere);
  r = aep(repo, 'land', 'made');
  ok(r.code === 1 && r.out.dirty?.includes('generated.txt'), 'land refuses what setup changed in the worktree it made, since the branch does not hold it', r.out);

  // A commit made while the gate runs was not judged.
  fs.writeFileSync(path.join(repo, RULE), read(path.join(repo, RULE)).replace(/^setup: .*$/m, 'setup: ""'), 'utf8');
  write(repo, 'moves.cjs', 'const { execFileSync } = require("child_process"); require("fs").appendFileSync("source.txt", "x"); execFileSync("git", ["commit", "-q", "-am", "moved"]);\n');
  setGate(repo, 'node moves.cjs');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'chore: a gate that commits');
  draft(repo, 'moved', ['works']);
  r = aep(repo, 'open', 'moved');
  tick(path.join(r.out.surface, '.aep', 'efforts', r.out.effort, 'spec.md'));
  r = aep(repo, 'close', 'moved');
  ok(r.code === 1 && r.out.gate?.moved === true && /changed while it ran/.test(r.out.stop), 'a pass on files that changed while it ran does not count', r.out);

  setGate(repo, 'node gate.cjs');
  // The limit stops what the command started, not its shell alone.
  write(repo, 'gate.cjs', 'require("child_process").spawn(process.execPath, ["-e", "setTimeout(() => require(\'fs\').writeFileSync(process.env.AEP_TEST_RUNS + \'/outlived\', \'x\'), 4000)"], { stdio: "inherit" }); setTimeout(() => {}, 60000);\n');
  git(repo, 'commit', '-q', '-am', 'chore: a gate that hangs');
  git(late, 'rm', '-q', 'broken.txt');
  git(late, 'commit', '-q', '-m', 'fix: back');
  git(late, 'merge', '-q', '--no-edit', 'main');
  const started = Date.now();
  r = aep(late, 'gate', '--limit', '1');
  ok(r.code === 1 && r.out.timed_out === true && /stopped at 1 s/.test(r.out.stop) && Date.now() - started < 30000, 'a gate past its limit is stopped and says so', r.out);
  spawnSync(process.execPath, ['-e', 'setTimeout(() => {}, 4500)']);
  ok(!fs.existsSync(path.join(runsDir, 'outlived')), 'and so is what it had started');
  // An interrupt takes the command with it. Windows has no signal to send; there the console stops them all.
  if (process.platform !== 'win32') {
    const script = `const { spawn } = require('child_process'); const child = spawn(process.execPath, [${JSON.stringify(path.join(SCRIPTS, 'gate.mjs'))}, '60'], { stdio: 'ignore', env: { ...process.env, AEP_GATE_COMMAND: 'node gate.cjs' } }); setTimeout(() => child.kill('SIGINT'), 1500); child.on('exit', (code) => setTimeout(() => process.exit(code), 4500));`;
    const interrupted = spawnSync(process.execPath, ['-e', script], { cwd: late, env });
    ok(interrupted.status === 130 && !fs.existsSync(path.join(runsDir, 'outlived')), 'interrupting the gate stops what it had started', `${interrupted.status}`);
  }
});

// The project's long tests: on one effort before it lands, or on what landed.
section('long', async () => {
  const RULE = '.aep/settings.md';
  const runsDir = tempDir('long-runs');
  const runs = () => (fs.existsSync(path.join(runsDir, 'runs')) ? read(path.join(runsDir, 'runs')).length : 0);
  const env = { ...ENV, AEP_TEST_RUNS: runsDir };
  const LONG = 'const fs = require("fs"); fs.appendFileSync(require("path").join(process.env.AEP_TEST_RUNS, "runs"), "x"); if (fs.existsSync("litters.txt")) fs.writeFileSync("litter.txt", "x"); process.exit(fs.existsSync("broken.txt") ? 1 : 0);\n';
  const set = (repo, fields) => {
    let text = read(path.join(repo, RULE));
    for (const [key, value] of Object.entries(fields)) text = text.replace(new RegExp(`^${key}: .*$`, 'm'), () => `${key}: ${JSON.stringify(value)}`);
    fs.writeFileSync(path.join(repo, RULE), text, 'utf8');
  };
  const make = (name, fields) => {
    const repo = installedRepo(name, { 'long.cjs': LONG, 'app.txt': 'one\ntwo\nthree\nfour\nfive\nsix\nseven\neight\nnine\n' });
    set(repo, { long: 'node long.cjs', ...fields });
    git(repo, 'commit', '-qam', 'chore: long tests');
    return repo;
  };
  const aep = (cwd, ...args) => {
    const result = node(path.join(cwd, '.aep', 'scripts', 'aep.mjs'), args, { cwd, env });
    return { code: result.code, out: json(result.stdout) ?? {}, text: `${result.stdout}${result.stderr}` };
  };
  const commit = (cwd, message) => { git(cwd, 'add', '-A'); git(cwd, 'commit', '-qm', message); };

  const seed = read(path.join(SRC, 'seed', 'settings.md'));
  ok(/^quick: ""$/m.test(seed) && /^gate: ""$/m.test(seed) && /^long: ""$/m.test(seed) && /^long-when: landing$/m.test(seed), 'the seeded settings carry the three speeds, empty, and long tests before a landing');

  // Before a landing.
  const repo = make('long-landing', { 'long-when': 'landing' });
  draft(repo, 'works', ['it works']);
  const { effort, surface } = aep(repo, 'open', 'works').out;
  tick(path.join(surface, '.aep', 'efforts', effort, 'spec.md'));
  write(surface, 'mine.txt', 'mine\n');
  commit(surface, 'feat: mine');
  let r = aep(repo, 'close', effort);
  ok(r.code === 1 && r.out.long?.state === 'missing' && /aep long 1-works in the background/.test(r.out.stop) && /--skip/.test(r.out.stop), 'close is held until the long tests passed on that work, and says how', r.out);
  ok(git(surface, 'status', '--porcelain') === '' && !/^status: implemented$/m.test(read(path.join(surface, '.aep', 'efforts', effort, 'spec.md'))), 'and it changed nothing', git(surface, 'status', '--porcelain'));
  r = aep(repo, 'close', effort, '--stop', 'not today');
  ok(r.code === 0 && r.out.closed === 'stopped', 'a stop asks for no long tests', r.out);
  r = aep(repo, 'open', effort);
  const again = r.out.surface;
  write(again, 'loose.txt', 'x\n');
  r = aep(again, 'long');
  ok(r.code === 1 && r.out.dirty?.includes('loose.txt') && runs() === 0, 'long runs on nothing uncommitted', r.out);
  fs.rmSync(path.join(again, 'loose.txt'));
  r = aep(again, 'long');
  ok(r.code === 0 && r.out.state === 'passed' && r.out.remembered === false && runs() === 1, 'long runs them on the effort whose worktree it is in', r.out);
  r = aep(repo, 'long', effort);
  ok(r.out.state === 'passed' && r.out.remembered === true && runs() === 1, 'and a second time answers from the first', r.out);
  // Somebody else's merge is not this work's.
  write(repo, 'app.txt', `zero\n${read(path.join(repo, 'app.txt'))}`);
  commit(repo, 'feat: the base moves on');
  git(again, 'merge', '-q', '--no-edit', 'main');
  r = aep(repo, 'long', effort);
  ok(r.out.remembered === true && runs() === 1, 'the base moving on keeps the pass', r.out);
  const specOf = path.join(again, '.aep', 'efforts', effort, 'spec.md');
  fs.writeFileSync(specOf, read(specOf).replace('# Decisions\n', '# Decisions\n\n- A word more\n'), 'utf8');
  r = aep(repo, 'long', effort);
  ok(r.out.remembered === true && runs() === 1, 'and so does a word in its own spec', r.out);
  commit(again, 'docs: a word');
  // The same line put somewhere else is other work.
  write(again, 'app.txt', read(path.join(again, 'app.txt')).replace('one\n', 'one\nmine\n'));
  commit(again, 'feat: a line');
  ok(aep(repo, 'long', effort).out.remembered === false && runs() === 2, 'an edit of its own asks again');
  write(again, 'app.txt', read(path.join(again, 'app.txt')).replace('mine\n', '').replace('eight\n', 'eight\nmine\n'));
  commit(again, 'feat: the line elsewhere');
  ok(aep(repo, 'long', effort).out.remembered === false && runs() === 3, 'and so does the same line moved to another place');
  write(again, 'broken.txt', 'x\n');
  commit(again, 'feat: a fault');
  r = aep(repo, 'long', effort);
  ok(r.code === 1 && r.out.state === 'failed' && fs.existsSync(r.out.log ?? ''), 'a failure stops it and keeps the log', r.out);
  r = aep(repo, 'close', effort);
  ok(r.code === 1 && r.out.long?.state === 'failed', 'and close says they failed', r.out);
  const failedAs = read(specOf);
  r = aep(repo, 'long', effort, '--skip', 'it is slow');
  ok(r.code === 1 && /ran on this work and failed/.test(r.out.stop) && read(specOf) === failedAs && aep(repo, 'close', effort).code === 1, 'a failure on this work is not skipped past', r.out);
  git(again, 'rm', '-q', 'broken.txt');
  // Three blocks alike: where a line stands is part of what is tested.
  const blocks = (at) => [1, 2, 3].map((n) => `[item]\nname\nsize ${n === at ? 9 : 1}\ncolour\nshape\nweight\nend\n\n`).join('');
  write(again, 'blocks.txt', blocks(0));
  commit(again, 'feat: blocks');
  write(again, 'blocks.txt', blocks(2));
  commit(again, 'feat: the second');
  aep(repo, 'long', effort);
  const alike = runs();
  write(again, 'blocks.txt', blocks(3));
  commit(again, 'feat: the third instead');
  ok(aep(repo, 'long', effort).out.remembered === false && runs() === alike + 1, 'the same change in the next of blocks that look alike asks again');
  write(again, 'words.txt', 'x\n');
  commit(again, 'docs: words');
  r = aep(repo, 'long', effort, '--skip', 'words.txt is read by no test');
  ok(r.code === 0 && r.out.state === 'spared' && read(specOf).includes('- The long tests were not run on this work: words.txt is read by no test'), 'why they are not needed goes into the spec', r.out);
  aep(repo, 'long', effort, '--skip', 'words.txt is read by no test');
  eq(read(specOf).split('were not run on this work').length - 1, 1, 'once, said twice');
  r = aep(repo, 'close', effort);
  ok(r.code === 0 && r.out.closed === 'clean', 'and lets it close', r.out);

  // A run another process has.
  {
    draft(repo, 'busy', ['it works']);
    const busy = aep(repo, 'open', 'busy').out;
    write(busy.surface, 'busy.txt', 'x\n');
    commit(busy.surface, 'feat: busy');
    const file = path.join(repo, '.aep', 'scratch', busy.effort, 'long.json');
    write(repo, `.aep/scratch/${busy.effort}/long.json`, JSON.stringify({ running: { pid: process.pid, at: new Date().toISOString() } }));
    const before = runs();
    r = aep(repo, 'long', busy.effort);
    ok(r.out.state === 'running' && runs() === before, 'a run that goes on is not started twice', r.out);
    fs.writeFileSync(file, JSON.stringify({ running: { pid: 999999999, at: new Date().toISOString() } }), 'utf8');
    r = aep(repo, 'long', busy.effort);
    ok(r.out.state === 'passed' && runs() === before + 1 && json(read(file)).running === undefined, 'one whose process died is run again', r.out);
    // The number is another program's by now, and the run's beat went quiet.
    const beatFile = path.join(path.dirname(file), 'long.beat');
    const quiet = (minutes, pid) => {
      fs.writeFileSync(beatFile, String(pid), 'utf8');
      fs.utimesSync(beatFile, new Date(Date.now() - minutes * 60000), new Date(Date.now() - minutes * 60000));
    };
    write(busy.surface, 'busy.txt', 'y\n');
    commit(busy.surface, 'feat: busier');
    fs.writeFileSync(file, JSON.stringify({ running: { pid: process.pid, at: new Date(Date.now() - 20 * 3600000).toISOString() } }), 'utf8');
    quiet(60, process.pid);
    r = aep(repo, 'long', busy.effort);
    ok(r.out.state === 'passed', 'a process number given to another program holds nothing', r.out);
    // The command was stopped and its tests go on.
    write(busy.surface, 'busy.txt', 'z\n');
    commit(busy.surface, 'feat: busiest');
    fs.writeFileSync(file, JSON.stringify({ running: { pid: 999999999, at: new Date(Date.now() - 3600000).toISOString() } }), 'utf8');
    quiet(0, process.pid);
    const during = runs();
    r = aep(repo, 'long', busy.effort);
    ok(r.out.state === 'running' && runs() === during && aep(repo, 'long', busy.effort, '--skip', 'x').code === 1, 'tests that outlive the command that started them are still running', r.out);
    fs.rmSync(beatFile);
    const { runGate, beating, dropBeat, readEnd } = await import(pathToFileURL(path.join(SRC, 'scripts', 'gate.mjs')).href);
    const seen = path.join(runsDir, 'seen');
    runGate(`node -e "const fs=require('fs');setTimeout(()=>fs.writeFileSync(process.argv[1],fs.readFileSync(process.argv[2],'utf8')),300)" "${seen}" "${beatFile}"`, busy.surface, { limit: 60, log: path.join(runsDir, 'beat.log'), beat: beatFile, run: 'one' });
    ok(Number(read(seen)) > 0 && beating(beatFile) === null && readEnd(beatFile)?.run === 'one' && readEnd(beatFile).status === 0, 'a run keeps its beat while it goes on, then says how it ended', readEnd(beatFile));
    dropBeat(beatFile);
    write(busy.surface, 'litters.txt', 'x\n');
    commit(busy.surface, 'feat: litter');
    r = aep(repo, 'long', busy.effort);
    ok(r.code === 1 && r.out.state === 'moved' && r.out.wrote?.includes('litter.txt'), 'a pass that left files git sees did not judge what is there', r.out);
  }

  // The command is stopped, its tests go on to their end, and what they came to counts.
  {
    const slow = (repoAt) => {
      write(repoAt, 'slow.cjs', 'const fs = require("fs"); fs.writeFileSync(require("path").join(process.env.AEP_TEST_RUNS, "started"), "x"); const go = require("path").join(process.env.AEP_TEST_RUNS, "go"); const from = Date.now(); setInterval(() => { if (fs.existsSync(go) || Date.now() - from > 60000) process.exit(fs.existsSync("broken.txt") ? 3 : 0); }, 50);\n');
      set(repoAt, { long: 'node slow.cjs' });
      commit(repoAt, 'chore: slow long tests');
    };
    const cutOff = async (repoAt, ...args) => {
      for (const name of ['started', 'go']) fs.rmSync(path.join(runsDir, name), { force: true });
      const child = spawn(process.execPath, [path.join(repoAt, '.aep', 'scripts', 'aep.mjs'), 'long', ...args], { cwd: repoAt, env, stdio: 'ignore', windowsHide: true });
      const left = new Promise((resolve) => { child.on('exit', resolve); });
      for (let i = 0; i < 600 && !fs.existsSync(path.join(runsDir, 'started')); i += 1) await new Promise((resolve) => { setTimeout(resolve, 50); });
      child.kill('SIGKILL');
      await left;
    };
    const ended = async (file) => { write(runsDir, 'go', 'x'); for (let i = 0; i < 400 && !fs.existsSync(file); i += 1) await new Promise((resolve) => { setTimeout(resolve, 50); }); };
    const cut = make('long-cut', { 'long-when': 'landing' });
    slow(cut);
    draft(cut, 'alone', ['it works']);
    const alone = aep(cut, 'open', 'alone').out;
    tick(path.join(alone.surface, '.aep', 'efforts', alone.effort, 'spec.md'));
    write(alone.surface, 'broken.txt', 'x\n');
    commit(alone.surface, 'feat: a fault');
    const endFile = path.join(cut, '.aep', 'scratch', alone.effort, 'long.end');
    await cutOff(cut, alone.effort);
    ok(aep(cut, 'close', alone.effort).out.long?.state === 'running', 'tests whose command was stopped still run');
    await ended(endFile);
    r = aep(cut, 'close', alone.effort);
    ok(r.code === 1 && r.out.long?.state === 'failed', 'their failure counts, with nobody there to hear it', r.out);
    ok(/ran on this work and failed/.test(aep(cut, 'long', alone.effort, '--skip', 'docs only').out.stop), 'and is not skipped past');
    git(alone.surface, 'rm', '-q', 'broken.txt');
    write(alone.surface, 'fine.txt', 'x\n');
    commit(alone.surface, 'fix: the fault');
    await cutOff(cut, alone.effort);
    ok(fs.readdirSync(path.dirname(endFile)).some((name) => /^long-failed-/.test(name)), 'the log of that failure is kept when they run again');
    await ended(endFile);
    r = aep(cut, 'long', alone.effort);
    ok(r.out.state === 'passed' && r.out.remembered === true && aep(cut, 'close', alone.effort).code === 0, 'and their pass counts too', r.out);
    // Stopped after its tests ended and before it wrote so: what they said is still there.
    aep(cut, 'open', alone.effort);
    write(alone.surface, 'broken.txt', 'x\n');
    commit(alone.surface, 'feat: a fault again');
    const marks = path.join(runsDir, 'asked').replace(/\\/g, '/');
    write(cut, '.git/slow.sh', `#!/bin/sh\nif [ -f "${path.join(runsDir, 'go').replace(/\\/g, '/')}" ]; then touch "${marks}"; sleep 5; fi\nexit 1\n`);
    fs.chmodSync(path.join(cut, '.git', 'slow.sh'), 0o755);
    for (const name of ['started', 'go', 'asked']) fs.rmSync(path.join(runsDir, name), { force: true });
    git(cut, 'config', 'core.fsmonitor', path.join(cut, '.git', 'slow.sh').replace(/\\/g, '/'));
    {
      const child = spawn(process.execPath, [path.join(cut, '.aep', 'scripts', 'aep.mjs'), 'long', alone.effort], { cwd: cut, env, stdio: 'ignore', windowsHide: true });
      const gone = new Promise((resolve) => { child.on('exit', resolve); });
      for (let i = 0; i < 1200 && !fs.existsSync(path.join(runsDir, 'started')); i += 1) await new Promise((resolve) => { setTimeout(resolve, 50); });
      await ended(endFile);
      child.kill('SIGKILL');
      await gone;
    }
    git(cut, 'config', '--unset', 'core.fsmonitor');
    r = aep(cut, 'long', alone.effort, '--skip', 'docs only');
    ok(r.code === 1 && /ran on this work and failed/.test(r.out.stop), 'a failure is not lost where the command is stopped as it ends', r.out);
    draft(cut, 'stirred', ['it works']);
    const stirred = aep(cut, 'open', 'stirred').out;
    write(stirred.surface, 'one.txt', 'x\n');
    commit(stirred.surface, 'feat: one');
    await cutOff(cut, stirred.effort);
    write(stirred.surface, 'two.txt', 'x\n');
    await ended(path.join(cut, '.aep', 'scratch', stirred.effort, 'long.end'));
    fs.rmSync(path.join(stirred.surface, 'two.txt'));
    ok(aep(cut, 'close', stirred.effort, '--stop', 'x').code === 0 && json(aep(cut, 'open', stirred.effort).text) !== null && aep(cut, 'long', stirred.effort).out.remembered === false, 'a pass over files that changed under it does not');
    // On what landed.
    set(cut, { 'long-when': 'nightly' });
    write(cut, 'broken.txt', 'x\n');
    commit(cut, 'feat: broken');
    const baseEnd = path.join(cut, '.aep', 'scratch', 'long.end');
    await cutOff(cut, '--base');
    await ended(baseEnd);
    r = aep(cut, 'long', '--base');
    ok(r.out.state === 'failed' && r.out.remembered === true, 'nor is a base run\'s end lost', r.out);
  }

  // Nothing but records, and no long tests at all.
  draft(repo, 'words', ['it works']);
  const words = aep(repo, 'open', 'words').out;
  tick(path.join(words.surface, '.aep', 'efforts', words.effort, 'spec.md'));
  commit(words.surface, 'docs: words');
  ok(aep(repo, 'long', words.effort).out.state === 'nothing' && aep(repo, 'close', words.effort).code === 0, 'an effort that changes nothing but its records is held by no long test');

  // Apart from landings: on what landed, only where something did.
  const night = make('long-nightly', { 'long-when': 'nightly' });
  draft(night, 'free', ['it works']);
  const free = aep(night, 'open', 'free').out;
  tick(path.join(free.surface, '.aep', 'efforts', free.effort, 'spec.md'));
  write(free.surface, 'free.txt', 'x\n');
  commit(free.surface, 'feat: free');
  ok(aep(night, 'close', free.effort).code === 0, 'nightly holds no close');
  ok(/long tests: nightly; not run on the default branch yet; due now/.test(aep(night, 'status').text), 'status says they are due', aep(night, 'status').text);
  const from = runs();
  r = aep(night, 'long', '--base');
  const tree = path.join(night, '.aep', 'worktrees', 'long-tests');
  ok(r.code === 0 && r.out.state === 'passed' && runs() === from + 1 && fs.existsSync(tree), 'long --base runs them in a worktree of their own', r.out);
  r = aep(night, 'long', '--base');
  ok(r.out.state === 'nothing' && runs() === from + 1, 'and again only once work landed', r.out);
  write(night, '.aep/contexts/words.md', '---\nuse-when: "reading these words in a test"\n---\n\n# Words\n\nWords.\n');
  commit(night, 'docs: words');
  ok(aep(night, 'long', '--base').out.state === 'nothing' && runs() === from + 1, 'AEP\'s own pages are no such work');
  write(night, 'broken.txt', 'x\n');
  commit(night, 'feat: the fault');
  write(night, 'other.txt', 'x\n');
  commit(night, 'feat: beside it');
  r = aep(night, 'long', '--base');
  ok(r.code === 1 && r.out.state === 'failed' && r.out.since_good?.length === 3 && r.out.since_good.some((line) => line.endsWith('feat: the fault')) && !r.out.since_good.some((line) => /long tests/.test(line)), 'a failure names what landed since they last passed', r.out);
  r = aep(night, 'long', '--base');
  ok(r.code === 0 && r.out.state === 'failed' && r.out.remembered && runs() === from + 2, 'and is not run again by itself', r.out);
  ok(/long tests: nightly; failed/.test(aep(night, 'status').text) && !/due now/.test(aep(night, 'status').text), 'status says it failed', aep(night, 'status').text);
  ok(aep(night, 'long', '--base', '--again').code === 1 && runs() === from + 3, 'unless told');
  git(night, 'rm', '-q', 'broken.txt');
  write(night, 'litters.txt', 'x\n');
  commit(night, 'fix: the fault');
  r = aep(night, 'long', '--base');
  ok(r.out.state === 'passed' && r.out.left?.includes('litter.txt') && git(tree, 'status', '--porcelain') === '', 'what a run leaves is named and cleared, so the next one starts clean', r.out);
  ok(/--clear removes only what a run left/.test(aep(night, 'long', '--base', '--clear').out.summary), '--clear with nothing to clear says so');
  if (process.platform === 'win32') {
    // A program the run started still holds a file: Windows does not let it go. Node is what is
    // detached: a console program detached itself has no console, and what it starts opens a window.
    write(night, 'long.cjs', `${LONG.replace('process.exit(', 'if (fs.existsSync("holds.txt")) { require("child_process").spawn(process.execPath, ["-e", "require(\\"child_process\\").spawnSync(\\"cmd\\", [\\"/c\\", \\"ping -n 12 127.0.0.1 > held.log\\"], { stdio: \\"ignore\\", windowsHide: true })"], { detached: true, stdio: "ignore", windowsHide: true }).unref(); const until = Date.now() + 1500; while (Date.now() < until); } process.exit(')}`);
    write(night, 'holds.txt', 'x\n');
    commit(night, 'feat: a server that stays');
    r = aep(night, 'long', '--base');
    ok(r.code === 0 && r.out.state === 'passed' && /did not go \(held\.log/.test(r.out.summary), 'a pass is said where what the run left cannot be removed', r.out);
    ok(aep(night, 'long', '--base').out.state === 'nothing', 'and is a pass');
    await new Promise((resolve) => { setTimeout(resolve, 13000); });
    r = aep(night, 'long', '--base', '--clear');
    ok(r.code === 0 && /held\.log/.test(r.out.summary) && git(tree, 'status', '--porcelain') === '', '--clear removes it once its program ended', r.out);
    git(night, 'rm', '-q', 'holds.txt');
    commit(night, 'fix: no server');
    aep(night, 'long', '--base');
  }
  // A repository the run made in there goes with the rest.
  write(night, 'long.cjs', LONG.replace('process.exit(', 'if (fs.existsSync("nests.txt")) require("child_process").execSync("git init -q nest"); process.exit('));
  write(night, 'nests.txt', 'x\n');
  commit(night, 'feat: a nest');
  r = aep(night, 'long', '--base');
  ok(r.out.state === 'passed' && r.out.left?.some((name) => name.startsWith('nest')) && !fs.existsSync(path.join(tree, 'nest')), 'and so is a repository it made there', r.out);
  git(night, 'rm', '-q', 'nests.txt');
  commit(night, 'fix: no nest');
  aep(night, 'long', '--base');
  // What somebody left there is theirs.
  write(tree, 'notes.txt', 'mine\n');
  write(night, 'next.txt', 'x\n');
  commit(night, 'feat: next');
  r = aep(night, 'long', '--base');
  ok(r.code === 1 && /notes\.txt/.test(r.out.stop) && fs.existsSync(path.join(tree, 'notes.txt')), 'a file nobody of ours wrote there stops the run and stays', r.out);
  ok(aep(night, 'long', '--base', '--again').code === 1 && fs.existsSync(path.join(tree, 'notes.txt')), 'with --again too');
  r = aep(night, 'long', '--end');
  ok(r.code === 1 && fs.existsSync(path.join(tree, 'notes.txt')), 'and keeps the worktree', r.out);
  // A run cut short left its own.
  const record = path.join(night, '.aep', 'scratch', 'long.json');
  fs.writeFileSync(record, JSON.stringify({ ...json(read(record)), running: { pid: 999999999, at: new Date().toISOString(), sha: git(tree, 'rev-parse', 'HEAD'), ready: true } }), 'utf8');
  r = aep(night, 'long', '--base');
  ok(r.code === 1 && /cut short/.test(r.out.stop) && fs.existsSync(path.join(tree, 'notes.txt')), 'after a run cut short, it says so and still removes nothing', r.out);
  ok(aep(night, 'long', '--base', '--again').code === 1 && fs.existsSync(path.join(tree, 'notes.txt')), 'nor does --again, which is about a commit that failed');
  r = aep(night, 'long', '--base', '--clear');
  ok(r.code === 0 && r.out.state === 'passed' && !fs.existsSync(path.join(tree, 'notes.txt')) && r.out.cleared?.join() === 'notes.txt' && /notes\.txt/.test(r.out.summary), 'until told that what is there is that run\'s, and then it names what went', r.out);
  write(tree, 'more.txt', 'x\n');
  git(tree, 'add', '-A');
  git(tree, 'commit', '-qm', 'wip: tried something');
  ok(aep(night, 'long', '--end').code === 1 && fs.existsSync(tree), 'commits no branch has keep it');
  git(tree, 'checkout', '-q', '--detach', 'main');
  ok(aep(night, 'long', '--end').out.removed === true && !fs.existsSync(tree) && aep(night, 'long', '--end').out.removed === false, '--end removes it, and run twice says there is none');

  const { badLongWhen } = await import(pathToFileURL(path.join(SRC, 'scripts', 'contract.mjs')).href);
  const unsaid = installedRepo('long-unsaid');
  const listed = () => JSON.stringify(aepIn(unsaid)(unsaid, 'upgrade', '--from', SRC).out).includes('aep settings --tests');
  ok(!listed(), 'an upgrade lists nothing where the three speeds are said, also as none');
  const own = path.join(unsaid, '.aep', 'settings.md');
  fs.writeFileSync(own, read(own).replace(/^(quick|long|long-when):.*\n/gm, ''));
  ok(listed(), 'and where they never were, it says how to settle them');
  ok(badLongWhen({ 'long-when': 'weekly' }, 'x')?.includes('landing, nightly') && badLongWhen({ 'long-when': 'nightly' }, 'x') === null && badLongWhen({}, 'x') === null, 'a long-when that is neither is named');

  // What a merge does here, for the one question.
  const { testsHere } = await import(pathToFileURL(path.join(SRC, 'scripts', 'tests.mjs')).href);
  const project = (files) => { const dir = tempDir('tests-here'); for (const [rel, text] of Object.entries(files)) write(dir, rel, text); return testsHere(dir); };
  let here = project({ 'package.json': '{"scripts":{"test":"vitest","e2e":"playwright test","dev":"vite"}}', 'pnpm-lock.yaml': '', '.github/workflows/deploy.yml': 'name: ship\non:\n  push:\n    branches: [main]\njobs:\n  a:\n    steps:\n      - run: pnpm deploy\n' });
  ok(here.recommend === 'landing' && here.commands.map((item) => item.command).join() === 'pnpm test,pnpm e2e' && here.commands[1].slow && here.ships[0].starts.join() === 'push', 'where a push to the default branch deploys, long tests are recommended before a landing', here);
  here = project({ '.github/workflows/release.yml': 'on:\n  push:\n    tags: ["v*"]\n  workflow_dispatch:\njobs:\n  a:\n    steps:\n      - run: npm publish\n', '.github/workflows/ci.yml': 'on:\n  push:\n    branches: [main]\njobs:\n  a:\n    steps:\n      - run: npm test\n' });
  ok(here.recommend === 'nightly' && here.ships.length === 1 && here.ships[0].starts.join() === 'tag,hand', 'where only a tag or a person releases, nightly', here);
  ok(project({ 'vercel.json': '{}' }).recommend === 'landing' && project({}).recommend === 'landing', 'a host that deploys from git, or nothing known, takes the careful one');
  ok(/What a merge does: /.test(aep(repo, 'settings', '--tests').text), 'aep settings --tests prints it');
});

// An effort that needs what another makes sleeps until it lands; one that only shares files does not wait.
section('waits', async () => {
  const repo = installedRepo('waits', { 'app.txt': 'one\ntwo\nthree\n', 'a.txt': 'a\n', 'b.txt': 'b\n', 'c.txt': 'c\n', 'd.txt': 'd\n' });
  const commit = (cwd, message) => { git(cwd, 'add', '-A'); git(cwd, 'commit', '-qm', message); };
  const aep = (cwd, ...args) => {
    const result = node(path.join(cwd, '.aep', 'scripts', 'aep.mjs'), args, { cwd });
    return { code: result.code, out: json(result.stdout) ?? {}, text: `${result.stdout}${result.stderr}` };
  };
  const at = {};
  for (const slug of ['api', 'page', 'mail', 'twin']) {
    draft(repo, slug, ['it works'], `title: The ${slug}\n`);
    at[slug] = aep(repo, 'open', slug).out;
  }
  write(at.api.surface, 'app.txt', 'one\ntwo of the api\nthree\n');
  commit(at.api.surface, 'feat: the api');
  write(at.page.surface, 'app.txt', 'one\ntwo of the page\nthree\n');
  commit(at.page.surface, 'feat: the page');
  ok(aep(repo, 'wait', '2-page', '--for', '1-api').code === 1, 'a wait says what it is for');
  ok(aep(repo, 'wait', '2-page', '--for', 'nobody', '--needs', 'x', '--then', 'y').code === 1, 'and names an effort that is there');
  ok(aep(repo, 'wait', '2-page', '--for', '2-page', '--needs', 'x', '--then', 'y').code === 1, 'and not itself');
  let r = aep(at.page.surface, 'wait', '--for', 'api', '--needs', 'the list endpoint', '--then', 'draw the list');
  ok(r.code === 0 && r.out.state === 'waiting' && r.out.left.join() === '1-api', 'an effort waits for what another makes', r.out);
  ok(r.out.beside?.[0]?.shared.join() === 'app.txt' && r.out.beside[0].conflicts?.join() === 'app.txt' && /no reason to wait/.test(r.out.overlaps), 'and is told what both change and where they conflict now, which is no reason to wait', r.out);
  ok(git(at.page.surface, 'status', '--porcelain') === '', 'the wait is no change of the branch');
  const since = json(read(path.join(repo, '.aep', 'scratch', '2-page', 'wait.json'))).at;
  r = aep(repo, 'wait', '2-page', '--for', '1-api', '--needs', 'the list endpoint', '--then', 'draw the list');
  ok(r.out.already === true && json(read(path.join(repo, '.aep', 'scratch', '2-page', 'wait.json'))).at === since, 'asked for twice, it is one wait');
  r = aep(repo, 'wait', '1-api', '--for', '2-page', '--needs', 'its layout', '--then', 'go on');
  ok(r.code === 1 && r.out.circle?.join() === '1-api,2-page,1-api' && /copy the piece/.test(r.out.stop), 'a circle is refused and named', r.out);
  aep(repo, 'wait', '3-mail', '--for', '2-page', '--needs', 'its look', '--then', 'send it');
  r = aep(repo, 'wait', '1-api', '--for', '3-mail', '--needs', 'x', '--then', 'y');
  ok(r.code === 1 && r.out.circle?.length === 4, 'a circle of three too', r.out);
  ok(aep(repo, 'wait').out.waits?.length === 2 && /2-page waits for 1-api: the list endpoint/.test(aep(repo, 'wait').out.summary), 'alone it lists every wait');
  ok(/waits for 1-api: the list endpoint/.test(aep(repo, 'status').text), 'and so does status');

  // The catch-up: who sleeps holds no place, and is not said to have stopped.
  const catchup = await import(pathToFileURL(path.join(repo, '.aep', 'scripts', 'catchup.mjs')).href);
  const { heartbeatOf } = await import(pathToFileURL(path.join(repo, '.aep', 'scripts', 'contract.mjs')).href);
  const board = json(aep(repo, 'status', '--json').text);
  const efforts = (Array.isArray(board) ? board[0] : board.boards?.[0] ?? board).efforts;
  const beat = (list, input = {}, extra = {}) => catchup.reportOf({ scope: { type: 'vision', name: 'v', title: 'V' }, efforts: list, visions: [{ slug: 'v', title: 'V', total: 5, merged: 0, ready: ['next'], later: 0, threads: 2 }], input: { efforts: input }, beat: true, heartbeat: heartbeatOf('30m', { on: true }), ...extra });
  const running = Object.fromEntries(efforts.map((effort) => [effort.effort, { thread: effort.wait ? 'ended' : 'running' }]));
  let report = beat(efforts, running);
  const page = report.efforts.find((view) => view.name === '2-page');
  ok(page.state === 'waiting' && page.word === 'waiting for #1' && page.asleep && !report.resume.length, 'an effort asleep is waiting, not stopped, and nobody is to wake it yet', page);
  eq(report.busy, 2, 'and holds no thread\'s place');
  report = beat(efforts.filter((effort) => effort.effort !== '4-twin').map((effort) => (effort.effort === '3-mail' ? { ...effort, wait: { ...effort.wait, left: ['1-api'] } } : effort)), { '1-api': { thread: 'running' }, '2-page': { thread: 'ended' }, '3-mail': { thread: 'ended' } });
  ok(report.sleep.hub?.name === '1-api' && catchup.renderMarkdown(report).includes('Every other open effort waits for #1'), 'where all wait for one, the report says so', report.sleep);
  report = beat(efforts, { ...running, '1-api': { thread: 'stopped', by: 'human' } });
  ok(report.sleep.stuck.some((item) => item.name === '2-page' && item.down.includes('1-api')), 'a wait for a thread that is down is named', report.sleep);

  // The landing wakes who waited.
  tick(path.join(at.api.surface, '.aep', 'efforts', '1-api', 'spec.md'));
  ok(aep(repo, 'close', '1-api').code === 0, 'the first closes');
  git(repo, 'merge', '-q', '--squash', '1-api');
  git(repo, 'commit', '-qm', 'feat: the api (#1)');
  r = aep(repo, 'close', '1-api');
  const [wake] = r.out.wakes ?? [];
  ok(/^#1 · The api has landed/.test(wake?.message ?? ''), 'a thread AEP did not start with a goal is told no goal', wake);
  write(repo, '.aep/scratch/2-page/thread.json', JSON.stringify({ app: 'T3 Code', goal: true, name: 'x', at: new Date().toISOString() }));
  ok(/^\/goal Effort 2-page is closed by [^\n]*Or it waits: [^\n]* #1 · The api has landed/.test(aep(repo, 'close', '1-api').out.wakes?.[0]?.message ?? ''), 'one that was gets it back, since it ended when the thread went to wait', aep(repo, 'close', '1-api').out);
  ok(!/go on: \/goal/.test(aep(repo, 'catchup', '2-page', '--beat').text) && /go on: #1/.test(aep(repo, 'catchup', '2-page', '--beat').text), 'and its own beat says it without', aep(repo, 'catchup', '2-page', '--beat').text);
  fs.rmSync(path.join(repo, '.aep', 'scratch', '2-page', 'thread.json'));
  ok(r.out.wakes?.length === 1 && wake.effort === '2-page' && wake.thread === '#2 · The page' && /#1 · The api has landed as [0-9a-f]+\. 2-page waited for it, for: the list endpoint\. Run aep wait 2-page --done, merge main in, then: draw the list/.test(wake.message) && /word for word/.test(r.out.next), 'once it landed, tidying it gives the message that wakes who waited', r.out);
  ok(aep(repo, 'close', '1-api').out.wakes?.length === 1 || aep(repo, 'wait').out.waits?.some((item) => item.effort === '2-page' && item.over), 'and until that one goes on, it is still said');
  report = beat(json(aep(repo, 'status', '--json').text)?.[0]?.efforts ?? json(aep(repo, 'status', '--json').text).boards?.[0]?.efforts ?? [], {});
  ok(report.sleep.due.length === 1 && report.sleep.due[0].name === '2-page', 'a beat names it too', report.sleep);
  r = aep(repo, 'wait', '2-page', '--done');
  ok(r.out.state === 'over' && r.out.landed?.[0]?.both_change.join() === 'app.txt' && /draw the list/.test(r.out.next), 'woken, it learns what landed and which files both change', r.out);
  ok(aep(repo, 'wait', '2-page', '--done').out.state === 'none', 'and twice is once');
  ok(aep(repo, 'wait', '2-page', '--for', '1-api', '--needs', 'x', '--then', 'y').out.state === 'landed' && !fs.existsSync(path.join(repo, '.aep', 'scratch', '2-page', 'wait.json')), 'a wait for what landed is none');

  // The branch went on after its merge: what it was waited for is on the base all the same.
  {
    const late = installedRepo('waits-late', { 'app.txt': 'one\n' });
    for (const slug of ['first', 'second', 'third']) { draft(late, slug, ['it works']); aep(late, 'open', slug); }
    const treeOf = (name) => path.join(late, '.aep', 'worktrees', name);
    write(treeOf('1-first'), 'app.txt', 'one\nfirst\n');
    tick(path.join(treeOf('1-first'), '.aep', 'efforts', '1-first', 'spec.md'));
    commit(treeOf('1-first'), 'feat: first');
    write(treeOf('2-second'), 'app.txt', 'one\nsecond\n');
    commit(treeOf('2-second'), 'feat: second');
    // The third took the first's branch in early, before it was done.
    git(treeOf('3-third'), 'merge', '-q', '-X', 'ours', '--no-edit', '1-first');
    write(treeOf('1-first'), 'more.txt', 'what the third needs\n');
    commit(treeOf('1-first'), 'feat: more');
    aep(late, 'wait', '2-second', '--for', '1-first', '--needs', 'first', '--then', 'go on');
    aep(late, 'wait', '3-third', '--for', '1-first', '--needs', 'more.txt', '--then', 'go on');
    ok(aep(late, 'close', '1-first').code === 0, 'the first of them closes');
    git(late, 'merge', '-q', '--no-ff', '-m', 'Merge the first', '1-first');
    git(late, 'worktree', 'prune');
    const landed = git(late, 'rev-parse', '--short', 'HEAD').trim();
    r = aep(late, 'close', '1-first');
    eq(r.out.wakes?.map((item) => item.effort), ['2-second', '3-third'], 'a landing by a merge commit wakes both, the one that took its branch in early too');
    ok(r.out.wakes?.every((item) => item.message.includes(`has landed as ${landed}`)), 'and names the merge as what landed it', r.out.wakes);
    r = aep(late, 'wait', '2-second', '--done');
    eq(r.out.landed?.[0]?.both_change, ['app.txt'], 'with the files both change');
    // One that merged by a squash and has a commit since.
    git(treeOf('2-second'), 'merge', '-q', '-X', 'ours', '--no-edit', 'main');
    tick(path.join(treeOf('2-second'), '.aep', 'efforts', '2-second', 'spec.md'));
    commit(treeOf('2-second'), 'feat: second done');
    ok(aep(late, 'close', '2-second').code === 0, 'the second closes');
    aep(late, 'wait', '3-third', '--for', '2-second', '--needs', 'second', '--then', 'go on');
    git(late, 'merge', '-q', '--squash', '2-second');
    git(late, 'commit', '-qm', 'feat: second (#2)');
    const branchTree = path.join(late, 'elsewhere');
    git(late, 'worktree', 'add', '-q', branchTree, '2-second');
    write(branchTree, 'after.txt', 'x\n');
    commit(branchTree, 'feat: after');
    ok(aep(late, 'wait').out.waits.some((item) => item.effort === '3-third' && item.over), 'a commit on the branch after its merge does not keep a sleeper asleep', aep(late, 'wait').out);
    ok(git(late, 'branch', '--list', '2-second').includes('2-second'), 'and that commit is still there');

    // Two that ask at the same moment: one of them is refused.
    draft(late, 'left'); draft(late, 'right');
    const pair = ['left', 'right'].map((slug) => aep(late, 'open', slug).out.effort);
    const script = path.join(late, '.aep', 'scripts', 'aep.mjs');
    const asked = await Promise.all(pair.map((name, i) => new Promise((resolve) => {
      const child = spawn(process.execPath, [script, 'wait', name, '--for', pair[1 - i], '--needs', 'x', '--then', 'y'], { cwd: late, env: ENV, stdio: 'ignore', windowsHide: true });
      child.on('exit', resolve);
    })));
    eq(asked.sort(), [0, 1], 'of two that would wait for each other, asked at once, one is refused');
  }

  // What is waited for is on the base in part: another brought its branch in early.
  {
    const early = installedRepo('waits-early', { 'app.txt': 'one\n' });
    for (const slug of ['maker', 'needs', 'taker']) { draft(early, slug, ['it works']); aep(early, 'open', slug); }
    const treeOf = (name) => path.join(early, '.aep', 'worktrees', name);
    git(treeOf('3-taker'), 'merge', '-q', '-X', 'ours', '--no-edit', '1-maker');
    write(treeOf('1-maker'), 'api.txt', 'what is waited for\n');
    commit(treeOf('1-maker'), 'feat: the api');
    aep(early, 'wait', '2-needs', '--for', '1-maker', '--needs', 'api.txt', '--then', 'go on');
    write(treeOf('3-taker'), 'taker.txt', 'x\n');
    tick(path.join(treeOf('3-taker'), '.aep', 'efforts', '3-taker', 'spec.md'));
    commit(treeOf('3-taker'), 'feat: taker');
    ok(aep(early, 'close', '3-taker').code === 0, 'the one that took it in early closes');
    git(early, 'merge', '-q', '--no-edit', '3-taker');
    r = aep(early, 'wait');
    ok(r.out.waits.length === 1 && !r.out.waits[0].over && r.out.waits[0].left.join() === '1-maker' && /merged by hand, delete the branch/.test(r.out.summary), 'its spec on the base through another\'s branch is no landing', r.out);
    ok(aep(early, 'wait', '2-needs', '--for', '1-maker', '--needs', 'api.txt', '--then', 'go on').out.state === 'waiting', 'and asked again it still waits');
    // Merged by hand, unstamped, and its branch still here.
    write(early, 'other.txt', 'x\n');
    commit(early, 'feat: other');
    for (const slug of ['byhand', 'after']) { draft(early, slug, ['it works'], slug === 'after' ? 'builds-on: [4-byhand]\n' : ''); if (slug === 'byhand') aep(early, 'open', slug); }
    write(treeOf('4-byhand'), 'hand.txt', 'x\n');
    commit(treeOf('4-byhand'), 'feat: by hand');
    aep(early, 'wait', '2-needs', '--done');
    aep(early, 'wait', '2-needs', '--for', '4-byhand', '--needs', 'hand.txt', '--then', 'go on');
    git(early, 'merge', '-q', '--squash', '4-byhand');
    git(early, 'commit', '-qm', 'feat: by hand (#4)');
    write(treeOf('4-byhand'), 'later.txt', 'x\n');
    commit(treeOf('4-byhand'), 'feat: later');
    r = aep(early, 'wait');
    ok(r.out.waits.some((item) => item.effort === '2-needs' && item.over), 'one merged by hand, with no stamp and its branch still here, has landed', r.out);
    ok(aep(early, 'open', 'after').out.effort === '5-after', 'and what builds on it can start');
  }

  // A circle that is there anyway, and a merge only a person makes.
  report = beat(efforts.map((effort) => (effort.effort === '1-api' ? { ...effort, wait: { for: ['2-page'], needs: 'x', then: 'y', left: ['2-page'], landed: [], gone: [] } } : effort)), { '1-api': { thread: 'ended' }, '2-page': { thread: 'ended' }, '3-mail': { thread: 'ended' }, '4-twin': { thread: 'ended' } });
  ok(report.sleep.circle?.length === 3, 'a beat names a circle it finds', report.sleep);
  report = beat(efforts.filter((effort) => ['1-api', '2-page'].includes(effort.effort)).map((effort) => (effort.effort === '1-api' ? { ...effort, status: 'implemented', merges: false, waiting: ['ready to merge'] } : effort)), { '1-api': { thread: 'ended' }, '2-page': { thread: 'ended' } }, { visions: [{ slug: 'v', title: 'V', total: 2, merged: 0, ready: [], later: 0, threads: 2 }] });
  ok(report.timer.act === 'keep' && /2-page sleeps until 1-api is merged/.test(report.timer.why), 'and the timer goes on while one sleeps for a merge that is the human\'s', report.timer);

  const { mapOf } = await import(pathToFileURL(path.join(repo, '.aep', 'scripts', 'board.mjs')).href);
  write(repo, 'map.md', '# Efforts\n\n| Effort | Needs |\n| --- | --- |\n| csv: the parser | - |\n| list: the list | csv (its parse() function and its types), look (colours (dark too)) |\n');
  eq(mapOf({ file: path.join(repo, 'map.md'), merged: ['1-csv'] }, [], ['1-csv']).find((row) => row.slug === 'list').deps, ['csv', 'look'], 'brackets within what a map says an effort needs are no efforts');
  write(repo, 'bare.md', '# Efforts\n\n| Effort | Needs |\n| --- | --- |\n| list | |\n| Some words of a plan | |\n');
  eq(mapOf({ file: path.join(repo, 'bare.md'), merged: [], slug: 'x' }, [{ effort: '1-list', vision: 'x' }], []).map((row) => [row.slug, row.effort]), [['list', '1-list'], [null, null]], 'a row may be a name alone, and words are not one');

  // Brought in by hand and never ended, a wait is over all the same.
  aep(repo, 'wait', '2-page', '--for', '4-twin', '--needs', 'x', '--then', 'y');
  write(repo, '.aep/scratch/2-page/wait.json', JSON.stringify({ for: ['1-api'], needs: 'x', then: 'y', at: new Date().toISOString() }));
  ok(aep(repo, 'wait').out.waits.some((item) => item.effort === '2-page' && item.over), 'a wait whose effort landed is over');
  git(at.page.surface, 'merge', '-q', '-X', 'ours', '--no-edit', 'main');
  ok(!aep(repo, 'wait').out.waits.some((item) => item.effort === '2-page'), 'and gone once its branch carries the landing');

  // Nearly the same work is named; a shared file is not.
  const { nearPairs } = await import(pathToFileURL(path.join(repo, '.aep', 'scripts', 'aep.mjs')).href);
  for (const slug of ['mail', 'twin']) {
    for (const file of ['a.txt', 'b.txt', 'c.txt', 'd.txt']) write(at[slug].surface, file, `${slug}\n`);
    commit(at[slug].surface, `feat: ${slug}`);
  }
  const open = ['page', 'mail', 'twin'].map((slug) => ({ effort: at[slug].effort, branch: at[slug].branch }));
  const pairs = nearPairs(repo, open);
  ok(pairs.length === 1 && pairs[0].efforts.join() === '3-mail,4-twin' && pairs[0].shared.length === 4, 'two efforts that change mostly the same files are named, two that share one are not', pairs);
  eq(nearPairs(repo, open.map((item) => (item.effort === '4-twin' ? { ...item, builds_on: ['3-mail'] } : item))).length, 0, 'nor are two that are in order already');
  report = beat(efforts, running, { near: pairs });
  const before = report.record;
  ok(report.near.length === 1 && beat(efforts, running, { near: pairs, record: before, now: Date.now() + 3600000 }).near.length === 0, 'and the pair is said once');

  // The index is written from the files, so two efforts that both add a page do not conflict in it.
  const hub = path.join(TMP, 'waits-hub.git');
  git(TMP, 'init', '-q', '--bare', '-b', 'main', hub);
  git(repo, 'remote', 'add', 'hub', hub);
  git(repo, 'push', '-q', 'hub', 'main');
  const pageOf = (root, name) => { write(root, `.aep/contexts/${name}.md`, `---\nuse-when: "working on ${name} in a test"\n---\n\n# ${name}\n\nWords.\n`); node(path.join(root, '.aep', 'scripts', 'index.mjs'), [], { cwd: root }); };
  pageOf(at.mail.surface, 'mmm-one');
  commit(at.mail.surface, 'docs: one');
  pageOf(repo, 'mmm-two');
  commit(repo, 'docs: two');
  git(repo, 'push', '-q', 'hub', 'main');
  r = aep(repo, 'land', '3-mail');
  const index = read(path.join(at.mail.surface, '.aep', 'index.md'));
  ok(r.out.state === 'updated' && index.includes('mmm-one') && index.includes('mmm-two') && !/<<<<|>>>>/.test(index) && git(at.mail.surface, 'status', '--porcelain') === '', 'land writes the index again where only it conflicts', r.out);

  // A hook that refuses the commit leaves no merge half made.
  pageOf(at.mail.surface, 'mmm-three');
  commit(at.mail.surface, 'docs: three');
  pageOf(repo, 'mmm-four');
  commit(repo, 'docs: four');
  git(repo, 'push', '-q', 'hub', 'main');
  const hook = path.join(repo, '.git', 'hooks', 'pre-merge-commit');
  for (const name of ['pre-merge-commit', 'pre-commit']) {
    write(path.join(repo, '.git', 'hooks'), name, '#!/bin/sh\nexit 1\n');
    fs.chmodSync(path.join(repo, '.git', 'hooks', name), 0o755);
  }
  r = aep(repo, 'land', '3-mail');
  ok(r.code === 1 && spawnSync('git', ['rev-parse', '--quiet', '--verify', 'MERGE_HEAD'], { cwd: at.mail.surface, env: ENV }).status !== 0 && git(at.mail.surface, 'status', '--porcelain') === '', 'a commit hook that refuses leaves no merge half made', r.out);
  for (const name of ['pre-merge-commit', 'pre-commit']) fs.rmSync(path.join(path.dirname(hook), name));
  aep(repo, 'land', '3-mail');
  ok(!/Conflicts|^#/m.test(git(at.mail.surface, 'log', '-1', '--format=%B')), 'and what it commits says nothing of a conflict');

  // A loop that watches for a landing is told once, and runs.
  const guard = await import(pathToFileURL(path.join(SRC, 'hooks', 'guard.mjs')).href);
  const loop = { command: 'until git fetch -q && [ "$(git rev-parse origin/main)" != abc ]; do sleep 60; done' };
  const cwd = at.page.surface;
  ok(/aep\.mjs wait/.test(guard.watchLoop('Bash', loop, { cwd, session: 's1' }) ?? ''), 'a loop that asks git whether something landed is told of aep wait');
  eq(guard.watchLoop('Bash', loop, { cwd, session: 's1' }), null, 'once a session');
  ok(guard.watchLoop('PowerShell', { command: 'while ($true) { gh pr view 4 --json state; Start-Sleep 30 }' }, { cwd, session: 's2' }) !== null, 'in PowerShell too');
  ok([{ command: 'git fetch && git log -1' }, { command: 'for i in 1 2 3; do sleep 1; curl localhost; done' }, { command: 'while read f; do git log -1 -- $f; done' }, { command: 'git commit -m "fix: do not sleep in a loop for git fetch"' }].every((one) => guard.watchLoop('Bash', one, { cwd, session: 's3' }) === null), 'other commands and other loops are not');
  ok(guard.decide('Bash', loop, { cwd }).decision !== 'deny', 'and nothing stops it');
});

// Where a project's hours went, from what its threads wrote.
// The one copy the latest version runs from where the main checkout holds other work: made, moved on, and gone by itself.
// What a Claude project is told: the text, the parts from the human's own settings, and when it is handed over again.
section('projects', async () => {
  const repo = installedRepo('projects', { 'app.txt': 'one\n' });
  const bin = tempDir('projects-claude');
  write(bin, 'claude.mjs', "process.stdout.write('[]');\n");
  const bare = Object.fromEntries(Object.entries(ENV).filter(([name]) => !/^(T3|CLAUDE|AEP_SESSION)/.test(name)));
  const claude = { ...bare, CLAUDECODE: '1', CLAUDE_CODE_ENTRYPOINT: 'cli', CLAUDE_CODE_EXECPATH: path.join(bin, 'claude.mjs') };
  const inProject = { ...claude, CLAUDE_CODE_SESSION_ID: 'project-vision' };
  const aep = (env, ...args) => {
    const result = node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), args, { cwd: repo, env });
    return { code: result.code, out: json(result.stdout) ?? {}, text: `${result.stdout}${result.stderr}` };
  };
  write(repo, '.aep/visions/shop.md', '---\nstatus: active\nmerge: human\n---\n\n# Shop\n\n# Efforts\n\n| Effort | Needs |\n| --- | --- |\n| cart | |\n');
  draft(repo, 'cart', ['it works'], 'title: The cart\nvision: shop\neffort: high\n');
  ok(aep(inProject, 'open', 'cart', '--vision', 'shop').code === 0, 'cart opens');
  let r = aep(inProject, 'project');
  ok(r.code === 0 && r.text.includes(repo.replace(/\\/g, '/')) && r.text.length < 5000 && /no cloud threads/.test(r.text) && /\/aep:vision/.test(r.text) && !/\b(?:never|always|must|word for word)\b/i.test(r.text), `the project's instructions are short (${r.text.length} characters), name this folder, and give no orders`, r.text);
  // What a project's coordinator starts opens with its word; a person who quotes it does not.
  const config = tempDir('apps-config');
  const opens = (id, content) => write(config, `projects/some-folder/${id}.jsonl`, `${JSON.stringify({ type: 'mode' })}\n${JSON.stringify({ type: 'user', message: { role: 'user', content } })}\n`);
  opens('p-1', '<relay from="coordinator" session="s" reason="spawn">\n  run it');
  opens('p-2', 'what is <relay from="coordinator"> for?');
  // What its project was told stands in the same record.
  const given = (id, text) => write(config, `projects/some-folder/${id}.jsonl`, `${JSON.stringify({ type: 'user', message: { role: 'user', content: '<relay from="coordinator" session="s">\n  run it' } })}\n${JSON.stringify({ system: `before\n\n<coordinator-context nonce="ab12" untrusted="true">\nOnly the closing tag ends it:\n${text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').split('\n').map((line) => `    ${line}`).join('\n')}\n</coordinator-context nonce="ab12">\nafter` })}\n`);
  const now = aep(inProject, 'project').text;
  given('p-now', `Always write in "British" English.\n${now}`);
  given('p-reworded', 'We work with AEP here: /aep:effort for a change.');
  given('p-older', 'This project builds shop.\n\nWhat a thread can run:\n\n- /aep:vision: from vision to merged work\n- /aep:effort: one change\n\nMine: speak British English.');
  given('p-none', 'Always write in English.');
  const inside = (id) => ({ ...claude, CLAUDE_CONFIG_DIR: config, CLAUDE_CODE_SESSION_ID: id });
  eq(['p-now', 'p-reworded', 'p-older', 'p-none', 'p-1'].map((id) => aep(inside(id), 'project', '--json').out.saved), ['cards', 'older', 'older', 'missing', null], 'AEP tells whether a project was told of its cards, of AEP before there were any, or of nothing, in the human\'s own words too');
  const agents = read(path.join(repo, 'AGENTS.md'));
  write(repo, 'AGENTS.md', '# Shop\n\nA small shop\nfor tea.\n\n## Start here\n');
  ok(/\nA small shop for tea\.\n/.test(aep(inProject, 'project').text), 'they say what the project is, from AGENTS.md');
  const { openingOf } = await load(path.join(SCRIPTS, 'runs.mjs'));
  eq(['# Shop\nTea.\n\n## Start here\n\nx', '# Shop\n\n## Start here\n\nRead `.aep/protocol.md`: the rules.', '# Shop\n\nRead `.aep/protocol.md` first.\n', '# Shop\n\n_Replace this line._\n', ''].map(openingOf), ['Tea.', '', '', '', ''], 'only what AGENTS.md opens with is taken, and never a line about AEP');
  const { survey } = await load(path.join(SCRIPTS, 'upgrade.mjs'));
  const asked = () => survey(path.join(repo, '.aep')).items.filter((item) => item.file === 'AGENTS.md');
  ok(!asked().some((item) => /does not open with/.test(item.what)), 'an upgrade leaves an AGENTS.md that says it alone', asked());
  write(repo, 'AGENTS.md', '# Shop\n\n## Start here\n\nRead `.aep/protocol.md`.\n');
  ok(asked().some((item) => /does not open with what this project is/.test(item.what) && /shows the diff to approve/.test(item.how)), 'and asks for the words where they are missing, by a draft', asked());
  write(repo, '.aep/scratch/upgrade/AGENTS.md', '# Shop\n\nA small shop for tea.\n\n## Start here\n\nRead `.aep/protocol.md`.\n');
  ok(asked().some((item) => item.diff?.includes('+A small shop for tea.') && /aep upgrade --apply/.test(item.how)), 'which it then shows as a diff, to apply after a yes', asked());
  fs.rmSync(path.join(repo, '.aep', 'scratch', 'upgrade'), { recursive: true });
  write(repo, 'AGENTS.md', agents);
  // The first thread to stop hands them over, once.
  const stops = (id, more = {}) => {
    const said = node(path.join(HOOKS, 'stop.mjs'), [], { cwd: repo, env: inside(id), input: JSON.stringify({ cwd: repo, session_id: id, transcript_path: path.join(config, 'projects', 'some-folder', `${id}.jsonl`), hook_event_name: 'Stop', stop_hook_active: false, last_assistant_message: 'Done.', ...more }) }).stdout;
    return said ? json(said) : null;
  };
  write(config, 'projects/some-folder/p-fresh.jsonl', `${JSON.stringify({ type: 'user', message: { role: 'user', content: '<relay from="coordinator" session="s">\n  run it' } })}\n${JSON.stringify({ type: 'attachment', attachment: { type: 'prompt_snapshot', text: 'nothing of a project' } })}\n`);
  const record = path.join(repo, '.aep', 'scratch', 'runs', '.instructions.json');
  ok(stops('p-1') === null && stops('p-2') === null && stops('p-fresh', { stop_hook_active: true }) === null, 'nothing is handed over where what the project was told cannot be read, in the human\'s own session, or twice in a turn');
  const toSave = (reason) => { const file = /^- (\S+) \(the project's instructions, stamp [0-9a-f]{6}\)$/m.exec(reason ?? '')?.[1]; return file ? read(file) : null; };
  const handed = stops('p-fresh');
  ok(handed?.decision === 'block' && /was not told of AEP yet[\s\S]*your report not told again/.test(handed.reason) && toSave(handed.reason) === now && (handed.reason.match(/^- \S+ \(card \S+ [0-9a-f]{6}\)$/gm) ?? []).length === 4, 'a fresh project\'s first thread hands it AEP\'s instructions, with the cards', handed);
  ok(stops('p-fresh') === null && stops('p-none') === null, 'once, whichever of its threads stops next');
  fs.rmSync(record);
  const renewed = stops('p-older')?.reason ?? '';
  ok(/from an older AEP/.test(renewed) && /keep every word the human wrote themselves/.test(renewed) && toSave(renewed) === now && !/Mine: speak/.test(renewed) && stops('p-older') === null, 'one with the instructions of an older AEP is offered the new ones, with the human\'s own words left to them', renewed);
  write(repo, '.aep/scratch/runs/.instructions.json', JSON.stringify({ ...json(read(record)), told: 0 }));
  ok(stops('p-older') === null && stops('p-reworded') === null, 'one time only, however long ago');
  fs.rmSync(record);
  // Saved ones renew as the cards do, by their stamp, and only for what AEP itself wrote.
  const stampOf = (text) => /^AEP's part, stamp ([0-9a-f]{6})\./.exec(text)?.[1];
  ok(stampOf(now) && now.trimEnd().endsWith("\nAEP's part ends here.") && now === aep(inProject, 'project').text, 'they open with a stamp, end with a line that says so, and the same files give the same');
  const silent = (id) => !/instructions/.test(stops(id)?.reason ?? '');
  given('p-mine', `Mine, before.\n\n${now.replace('How the work goes', 'How work goes with me')}\n## Standing rules\n\n- Mine, after.`);
  ok(silent('p-mine'), 'the human\'s own words, around AEP\'s part and in it, are no change');
  write(repo, 'AGENTS.md', '# Shop\n\nA shop for tea and cake.\n\n## Start here\n');
  const next = aep(inProject, 'project').text;
  given('p-next', next);
  eq(['p-mine', 'p-next'].map((id) => aep(inside(id), 'project', '--json').out.saved), ['changed', 'cards'], 'saved ones that AEP would write otherwise today are told from today\'s');
  const anew = stops('p-mine')?.reason ?? '';
  ok(/would write otherwise today/.test(anew) && toSave(anew) === next && stampOf(next) !== stampOf(now) && /in place of AEP's part/.test(anew) && !/Mine, (?:before|after)/.test(anew), 'a text of AEP\'s that changed is handed over as a file, to take the place of AEP\'s part alone', anew);
  ok(silent('p-mine') && silent('p-now') && silent('p-next'), 'once, whichever thread that began before stops next');
  // As 5.10.1 wrote them: the same folder, and no stamp.
  fs.rmSync(record);
  given('p-unstamped', now.split('\n').slice(2, -2).join('\n'));
  ok(toSave(stops('p-unstamped')?.reason) === next, 'those from before they had a stamp are renewed too');
  const days = (count) => write(repo, '.aep/scratch/runs/.instructions.json', JSON.stringify({ ...json(read(record)), told: Date.now() - count * 86400000 }));
  const began = (id, count) => { const file = path.join(config, 'projects', 'some-folder', `${id}.jsonl`); const [head, ...rest] = read(file).split('\n'); fs.writeFileSync(file, [JSON.stringify({ ...json(head), timestamp: new Date(Date.now() - count * 86400000).toISOString() }), ...rest].join('\n')); };
  days(8);
  began('p-mine', 9);
  const early = silent('p-mine');
  began('p-mine', 1);
  ok(early && toSave(stops('p-mine')?.reason) === next && silent('p-mine'), 'and once more a week later, where a thread that began since shows that they were never saved');
  days(8);
  ok(silent('p-mine'), 'and never a third time');
  const another = now.replaceAll(repo.replace(/\\/g, '/'), 'C:/work/another').replace(/stamp [0-9a-f]{6}/, 'stamp abcdef');
  given('p-two', `${another}\n${next}`);
  given('p-two-after', `${next}\n${another}`);
  given('p-curly', next.replace("AEP's part, stamp", 'AEP’s part, stamp'));
  eq(['p-two', 'p-two-after', 'p-curly'].map((id) => aep(inside(id), 'project', '--json').out.saved), ['cards', 'cards', 'cards'], 'the stamp read is this folder\'s own, beside another folder\'s part and in the human\'s own type');
  given('p-far', now.replaceAll(repo.replace(/\\/g, '/'), 'C:/work/another'));
  fs.rmSync(record);
  ok(silent('p-far'), 'a thread in a second project\'s folder leaves that project\'s instructions alone');
  write(repo, 'AGENTS.md', agents);
  fs.rmSync(record, { force: true });
  const { guide: faults } = Object.fromEntries((aep(inProject, 'project', '--cards', '--json').out.cards ?? []).map((card) => [/^aep-[\d.]+$/.test(card.name) ? 'guide' : card.name, read(card.file)]));
  const line = /`AEP fault: [^`]+`/;
  ok(line.test(read(path.join(repo, '.aep', 'skills', 'effort', 'in-a-project.md')).replace(/\s+/g, ' ')) && /opens with `AEP fault:`/.test(faults) && /\/aep:catchup[^]*`aep-<release>-skills`/.test(now), 'a fault of AEP\'s own has one form, on the thread\'s page and in the guide, and the instructions name the card that says how things are shown');

  // The cards: made from the files each time, and stamped by what they say.
  const home = tempDir('projects-home');
  const mine = (id) => ({ ...inside(id), AEP_HOME: home });
  const settle = (roster, likes = '') => write(home, 'settings.md', `---\n${roster}---\n\n# Settings\n\n${likes}`);
  const name = path.basename(repo);
  const cards = (id = 'p-1') => {
    const { out } = aep(mine(id), 'project', '--cards', '--json');
    return Object.fromEntries((out.cards ?? []).map((card) => [card.name === name ? 'shop' : /^aep-\d+\.\d+\.\d+$/.test(card.name) ? 'guide' : card.name.split('-').at(-1), { ...card, text: read(card.file) }]));
  };
  const stopsAt = (id) => { const said = node(path.join(HOOKS, 'stop.mjs'), [], { cwd: repo, env: mine(id), input: JSON.stringify({ cwd: repo, session_id: id, transcript_path: path.join(config, 'projects', 'some-folder', `${id}.jsonl`), hook_event_name: 'Stop', stop_hook_active: false, last_assistant_message: 'Done.' }) }).stdout; return said ? json(said).reason ?? '' : ''; };
  const modelsOf = (text) => text.split('\n').filter((line) => /^- \S+ at \w+ effort: /.test(line));
  settle('');
  const first = cards();
  eq(Object.keys(first), ['shop', 'guide', 'skills', 'settings'], 'there is a card for the project, the guide of its release, that release\'s skills, and the settings');
  ok(Object.values(first).every(({ text, stamp }) => text.split('\n')[0].endsWith(` ${stamp}`) && /^Applies when: .+/.test(text.split('\n')[1]) && !/\{\{|\[\[|undefined|\n\n\n/.test(text)), 'each opens with its name, its stamp and when it applies, and nothing in it is left unfilled', first);
  eq(Object.values(cards()).map(({ stamp }) => stamp), Object.values(first).map(({ stamp }) => stamp), 'the same files give the same stamps');
  const version = /^version: (\S+)/m.exec(read(path.join(repo, '.aep', 'protocol.md')))[1];
  ok(first.guide.name === `aep-${version}` && first.skills.name === `aep-${version}-skills` && first.shop.text.includes(`It runs AEP ${version}, so its guide is the card \`aep-${version}\`.`) && first.guide.text.includes(`\`aep-${version}-skills\`, applies when `), 'a project\'s card names its release and that release\'s guide, and the guide names the release\'s other card', [first.shop.text.slice(0, 600), first.guide.text.slice(0, 900)]);
  const skillPages = listFiles(path.join(repo, '.aep', 'skills')).filter((file) => /^[\w-]+\.md$/.test(file)).map((file) => file.slice(0, -3)).filter((skill) => skill !== 'install').sort();
  eq([...first.guide.text.matchAll(/^- \/aep:([\w-]+): \S/gm)].map((match) => match[1]).sort(), skillPages, 'the guide lists every skill there is, from its own page');
  const ways = [...read(path.join(REPO, 'README.md')).matchAll(/^ {2}I -- "([^"]+)" --> \w\["<b>\/aep:(\w+)/gm)].map(([, sure, way]) => [sure, way]);
  ok(ways.length === 3 && ways.every(([sure, way]) => new RegExp(`\\*\\*${sure}: an? ${way}`, 'i').test(first.guide.text)), 'it gives the ways in as the README draws them', ways);
  // Taken over word for word: a heading that is renamed would leave a hole nobody sees.
  const holds = (card, page, ...lines) => lines.every((line) => read(path.join(repo, '.aep', page)).includes(line) && card.text.includes(line));
  ok(holds(first.guide, 'protocol.md', '1. **The repository wins.**', '6. **Stop only for**', '| merging and releasing |', '/aep:effort  spec -> build') && holds(first.guide, 'skills/effort/grants.md', '| `merge: auto` |', '| `allow: [<kinds>]` |')
    && holds(first.skills, 'skills/explain.md', '1. **A heading**', 'how it was', 'new, better or finished', 'an agent at work', 'stopped, failed or lost') && holds(first.skills, 'skills/show.md', '| a prototype is ready |'), 'what they say of AEP is its own pages\', word for word', { guide: first.guide.text, skills: first.skills.text });

  // The human's roster and preferences.
  const OPUS = '  - id: claude-opus-5-6\n    provider: anthropic\n    tier: frontier\n    fills: [balanced, strong, frontier]\n    levels: { builder: medium, reviewer: high, art: high, any: medium }\n';
  const SONNET = '  - id: claude-sonnet-5-6\n    provider: anthropic\n    tier: fast\n    roles: [scout, mechanical, lookup]\n    levels: { any: low }\n';
  const GPT = '  - id: gpt-6-3-astra\n    provider: openai\n    tier: frontier\n    roles: [3d]\n    levels: { any: high }\n    only-when: [role is 3d]\n    fallback: claude-opus-5-6\n';
  const GATED = '  - id: claude-fable-5-2\n    provider: anthropic\n    tier: frontier\n    levels: { any: xhigh }\n    only-when: [a proof nobody has written]\n';
  const top = 'default:\n  model: { id: claude-opus-5-6, level: medium }\n  cap: { level: max }\nmodels:\n';
  ok(!/roster the human keeps/.test(first.settings.text) && modelsOf(first.settings.text).length === 0, 'with no roster no model is named', first.settings.text);
  settle(`${top}${SONNET}${OPUS}${GPT}${GATED}`);
  const full = cards();
  eq(modelsOf(full.settings.text), [
    '- claude-opus-5-6 at medium effort: an effort, a prototype, and whatever is not named here; a vision; 3d work',
    '- claude-opus-5-6 at high effort: a review; art work',
    '- claude-sonnet-5-6 at low effort: a question that searching and reading answers; edits that follow a pattern and that a check verifies; fetching one thing that is written down',
    '- claude-fable-5-2 at xhigh effort: a proof nobody has written',
  ], 'with one, each kind of thread has its model and level, a specialist and a gate too, and another provider\'s model gives way to its fallback');
  eq(['vision', 'reviewer', 'scout', '3d'].map((role) => { const { out } = aep(mine('p-1'), 'route', '1-cart', '--role', role, '--reach', 'anthropic'); return [out.model?.id, ...(role === '3d' ? [] : [out.level])].join(' '); }),
    ['claude-opus-5-6 medium', 'claude-opus-5-6 high', 'claude-sonnet-5-6 low', 'claude-opus-5-6'], 'which are the ones aep route gives');
  ok(full.settings.stamp !== first.settings.stamp && full.guide.stamp === first.guide.stamp && full.skills.stamp === first.skills.stamp && full.shop.stamp === first.shop.stamp && modelsOf(full.shop.text).length === 0, 'only the card that says something else has another stamp', [full, first].map((set) => Object.values(set).map(({ stamp }) => stamp)));
  settle(`${top}${GPT.replace(/ {4}only-when.*\n {4}fallback.*\n/, '').replace('roles: [3d]', 'fills: [fast, balanced, strong, frontier]')}`.replace('claude-opus-5-6, level', 'gpt-6-3-astra, level'));
  ok(modelsOf(cards().settings.text).length === 0, 'a roster with nothing a Claude thread can run names no model');
  settle(`${top}${SONNET}${OPUS}`);
  aep(mine('project-vision'), 'take', 'shop', '--app', 'claude-projects');
  r = aep(mine('project-vision'), 'launch', '1-cart', '--again', '--app', 'claude-projects');
  ok(r.out.line?.includes('", on claude-opus-5-6 at high effort, on my computer, in '), 'and the line that starts an effort names its own model and level', r.out);
  settle('', '- 2026-01-02: Say "yes" first. "i like yes"\n- 2026-01-03: Call it "the board"\n  on every page.\n- An undated line.\n');
  const shared = read(path.join(repo, '.aep', 'settings.md'));
  write(repo, '.aep/settings.md', `${shared.trimEnd()}\n\n- 2026-01-04: The team's.\n`);
  write(repo, '.aep/settings.local.md', '# Settings\n\n- 2026-01-05: Mine alone.\n');
  const liked = cards();
  ok(liked.settings.text.trimEnd().endsWith('\n\n- 2026-01-02: Say "yes" first.\n- 2026-01-03: Call it "the board" on every page.') && !/Mine alone|The team's/.test(liked.settings.text) && liked.shop.text.includes('\n\n- 2026-01-04: The team\'s.\n- 2026-01-05: Mine alone.\n\n') && !/on every page/.test(liked.shop.text),
    'the general preferences stand on the settings\' card and the project\'s own on its card, dated ones only, without the words quoted after them', liked);
  settle('', Array.from({ length: 200 }, (_, at) => `- 2026-01-02: Preference ${at} ${'x'.repeat(80)}.\n`).join(''));
  const many = cards().settings.text;
  ok(/^- \d+ more, which a thread reads in the settings$/m.test(many) && many.includes('Preference 199') && !many.includes('Preference 0 '), 'too many leave out the first, and say so', many.length);
  write(repo, '.aep/settings.md', shared);
  fs.rmSync(path.join(repo, '.aep', 'settings.local.md'));

  // What the human lets new work do here: told on the card, from the answer the hook wrote.
  settle('');
  const lets = (word) => {
    write(repo, '.aep/settings.local.md', word ? `---\nnew-efforts: ${word}\n---\n\n# Settings\n` : '# Settings\n');
    const { shop } = cards();
    return { stamp: shop.stamp, said: /## How work lands here\n\n- (.*)/.exec(shop.text)?.[1] ?? '' };
  };
  const answers = ['go-on', 'merge', 'ask', ''].map(lets);
  ok(/\*\*merge itself\*\*.*past one that cannot run/.test(answers[0].said) && /\*\*merge itself\*\*/.test(answers[1].said) && !/cannot run/.test(answers[1].said) && /The human merges each/.test(answers[2].said) && /no usual answer[^]*grants --new-efforts/.test(answers[3].said) && new Set(answers.map(({ stamp }) => stamp)).size === 4,
    'the card tells what the human lets new efforts do there, and has another stamp once they answer otherwise', answers);
  fs.rmSync(path.join(repo, '.aep', 'settings.local.md'));

  // What the project wrote down, whole while there is room.
  settle('');
  write(repo, '.aep/rules/tea.md', '---\nuse-when: "making tea"\n---\n\n<!-- not for reading -->\n# Tea\n\nWarm the pot, as [[contexts/pots]] says.\n\n## Water\n\nIt boils.\n\nWhy it boils is long.\n\n| Pot | Holds |\n| --- | --- |\n| big | 9 |\n\n- One cup each,\n  and one more.\n- Never twice.\n\n```\n# not a heading\n```\n');
  write(repo, '.aep/references/kettle.md', '---\nuse-when: "boiling"\n---\n\n# Kettle\n\nIt whistles.\n\n## Filling it\n\nTo the line. Then more words that nobody has to know here.\n\n### By hand\n\n| Cup | Water |\n| --- | --- |\n| small | 2 |\n');
  write(repo, '.aep/rules/mine.local.md', '---\nuse-when: "never"\n---\n\n# A secret of one person\n');
  const { shop } = cards();
  ok(shop.text.includes('## Tea (rules/tea.md)\n\nApplies when: making tea\n\nWarm the pot, as contexts/pots says.\n\n### Water\n\nIt boils.\n\n| Pot | Holds |\n| --- | --- |\n| big | 9 |\n\n- One cup each, and one more.\n- Never twice.') && !/not a heading|Why it boils|not for reading|A secret of one/.test(shop.text), 'a rule stands by what each section demands, with when it applies; its reasons and code stay on the page, and nobody\'s own file is named', shop.text);
  ok(shop.text.includes('## Kettle (references/kettle.md)\n\nApplies when: boiling\n\nIt whistles.') && !/To the line/.test(shop.text), 'a reference by how it opens', shop.text);
  ok(!/https:/.test(shop.text.split('\n## ')[0]), 'with no remote no address is given', shop.text);
  const long = (words) => Array.from({ length: 300 }, (_, at) => `## Part ${at}\n\n${words} ${at}. ${'And so on. '.repeat(40)}\n\n### Deeper ${at}\n\nMore.\n`).join('\n');
  write(repo, '.aep/rules/long.md', `---\nuse-when: "always"\n---\n\n# Long\n\n${long('This is part')}`);
  write(repo, '.aep/contexts/longer.md', `---\nuse-when: "often"\n---\n\n# Longer\n\n${long('That is a much longer part of it')}`);
  const huge = cards().shop.text;
  ok(huge.length <= 40000 && huge.includes('## Long (rules/long.md)\n\nApplies when: always') && huge.includes('## Longer (contexts/longer.md)\n\nApplies when: often') && huge.includes('### Water\n\nIt boils.'), `where there is no room the longest pages give way, and a short rule stays whole (${huge.length} characters)`, huge.slice(0, 3000));
  // What the project is gives way last, and says so; a page for each of many still fits.
  const bulk = Array.from({ length: 240 }, (_, at) => `references/many-${at}.md`);
  for (const file of bulk) write(repo, `.aep/${file}`, `---\nuse-when: "${'when it comes up '.repeat(10)}"\n---\n\n# ${file}\n\nWords.\n`);
  write(repo, 'AGENTS.md', `# Shop\n\nA small shop for tea.\n\n${long('What it is').split('\n## Part 60')[0]}`);
  const packed = cards().shop.text;
  ok(packed.length <= 40000 && /And \d+ more, which \.aep\/index\.md in the folder lists\./.test(packed) && /\(AGENTS\.md, beside \.aep\/\)\n\nShortened here for want of room[^#]*### Part 0\n\nWhat it is 0\./.test(packed), `the size holds with more pages than fit (${packed.length} characters), and a shortened AGENTS.md says so`, packed.slice(0, 3000));
  for (const file of bulk) fs.rmSync(path.join(repo, '.aep', file));
  write(repo, 'AGENTS.md', `# Shop\n\nA small shop.\n\n${'Whole. '.repeat(1800)}\n\n- \`[[ -f x ]]\` stays.\n\n\`\`\`npm test\`\`\` runs it.\n`);
  const kept = cards().shop.text;
  ok(kept.length <= 40000 && kept.includes('Whole. '.repeat(1800).trim()) && kept.includes('`[[ -f x ]]` stays.') && kept.includes('```npm test``` runs it.') && !/Shortened here/.test(kept), 'where other pages can give way AGENTS.md stands whole, its code untouched', kept.length);
  write(repo, 'AGENTS.md', agents);
  for (const file of ['rules/tea.md', 'rules/mine.local.md', 'rules/long.md', 'contexts/longer.md', 'references/kettle.md']) fs.rmSync(path.join(repo, '.aep', file));
  const { forgePages } = await load(path.join(SCRIPTS, 'aep.mjs'));
  const from = (url) => { git(repo, 'remote', 'add', 'hub', url); const at = forgePages(repo)?.('a.md') ?? null; git(repo, 'remote', 'remove', 'hub'); return at; };
  eq(['https://someone:secret@github.com/tea/shop.git', 'git@github.com:tea/shop.git', 'ssh://git@github.com:22/tea/shop', 'https://gitlab.com/tea/pots/shop.git', 'C:/work/shop.git', '/srv/shop.git', 'https://github.com/tea/shop.git?token=secret', 'https://some.one:se/cret@github.com/tea/shop.git'].map(from),
    ['https://github.com/tea/shop/blob/main/a.md', 'https://github.com/tea/shop/blob/main/a.md', 'https://github.com/tea/shop/blob/main/a.md', 'https://gitlab.com/tea/pots/shop/-/blob/main/a.md', null, null, null, null], 'a page\'s address comes from the remote, with no sign-in in it, and none from a folder');

  // Kept up to date: the conversation names what it has, and a thread sends what is not today's.
  const today = cards();
  const naming = (...list) => `cards ${list.map((key) => `${today[key].name} ${today[key].stamp}`).join(', ')}`;
  const started = (id, words, at, text = `${now}\n## Standing rules\n\n- Mine.`) => {
    given(id, text);
    const file = path.join(config, 'projects', 'some-folder', `${id}.jsonl`);
    const [head, ...rest] = read(file).split('\n');
    fs.writeFileSync(file, [JSON.stringify({ ...json(head), message: { role: 'user', content: `<relay from="coordinator" session="s">\n  ${words}` }, timestamp: new Date(at).toISOString() }), ...rest].join('\n'));
  };
  const hour = 3600000;
  const sent = (reason) => [...reason.matchAll(/^- \S+ \(card (\S+) /gm)].map((match) => match[1]);
  started('c-same', `Fix the cart. ${naming('shop', 'guide', 'skills', 'settings')}.`, Date.now() - hour);
  ok(stopsAt('c-same') === '' && !fs.existsSync(record), 'a thread started with today\'s cards sends nothing', stopsAt('c-same'));
  started('c-old', `Fix the cart. ${naming('guide', 'skills', 'settings')}, ${name} 000000`, Date.now() - hour);
  const swapped = stopsAt('c-old');
  ok(sent(swapped).join() === name && swapped.includes(today.shop.stamp) && /SendUserFile/.test(swapped) && !/This project builds/.test(swapped) && read(today.shop.file) === today.shop.text, 'one started with an old card sends today\'s, as a file, and that one alone', swapped);
  ok(stopsAt('c-old') === '' , 'once');
  started('c-lost', `Fix the list. ${naming('guide', 'skills', 'settings')}, ${name} 000000`, Date.now() + hour);
  ok(sent(stopsAt('c-lost')).join() === name, 'a later thread started with the old one still sends it again, since it did not arrive');
  fs.rmSync(record);
  started('c-none', 'Fix the cart.', Date.now() - hour);
  eq([sent(stopsAt('c-none')), sent(stopsAt('c-none'))], [[name, today.guide.name, today.skills.name, 'aep-settings'], []], 'where no card is named all are sent, once');
  settle('', '- 2026-02-01: No emoji.\n');
  const more = stopsAt('c-same');
  ok(sent(more).join() === 'aep-settings' && /2026-02-01: No emoji/.test(read(today.settings.file)) && stopsAt('c-same') === '', 'a setting changed by hand while a thread works sends the card it stands on, at the end of that turn', more);
  settle('');
  eq([sent(stopsAt('c-same')), sent(stopsAt('c-same'))], [['aep-settings'], []], 'and put back to what the thread named as it started, it goes again: what was sent last is what counts');
  settle('floor: frontier\n');
  ok(cards().settings.stamp !== today.settings.stamp, 'a floor in its older place counts as the roster');
  settle('heartbeat: 3h\n');
  ok(cards().settings.stamp === today.settings.stamp && stopsAt('c-same') === '', 'a setting that stands on no card sends none');
  settle('');
  // Two copies of AEP on one project: the main checkout's makes the cards, whichever worktree asks.
  const beside = path.join(repo, '.aep', 'worktrees', '1-cart');
  const itsPage = path.join(beside, '.aep', 'templates', 'project.template.md');
  const itsOwn = read(itsPage);
  fs.writeFileSync(itsPage, itsOwn.replaceAll('Applies when:', 'It applies when:'));
  const fromBeside = (...args) => node(path.join(beside, '.aep', 'scripts', 'aep.mjs'), ['project', ...args], { cwd: beside, env: mine('c-same') });
  eq((json(fromBeside('--cards', '--json').stdout)?.cards ?? []).map(({ stamp }) => stamp), Object.values(today).map(({ stamp }) => stamp), 'a worktree with another AEP makes the same cards as its main checkout');
  // One place under two names: it knows itself, and asks nobody twice.
  const linked = path.join(tempDir('projects-linked'), 'shop');
  fs.mkdirSync(linked);
  git(linked, 'init', '-q', '-b', 'main');
  fs.symlinkSync(path.join(repo, '.aep'), path.join(linked, '.aep'), 'junction');
  const viaLink = node(path.join(linked, '.aep', 'scripts', 'aep.mjs'), ['project', '--cards', '--json'], { cwd: linked, env: mine('c-same') });
  ok(viaLink.code === 0 && json(viaLink.stdout)?.cards?.length === 4, 'a linked .aep/ makes them itself', viaLink);
  fs.unlinkSync(path.join(linked, '.aep'));
  const maker = path.join(repo, '.aep', 'scripts', 'cards.mjs');
  fs.renameSync(maker, `${maker}.away`);
  const none = [fromBeside('--cards'), fromBeside('--due')];
  fs.renameSync(`${maker}.away`, maker);
  ok(none[0].code === 1 && /makes no cards/.test(none[0].stdout + none[0].stderr) && none[1].code === 0 && !/card \S+ [0-9a-f]{6}/.test(none[1].stdout), 'and none while the main checkout runs a release that has none', none);
  fs.writeFileSync(itsPage, itsOwn);
  started('c-upgraded', `Fix it. cards ${name} 000000, aep-1.0.0 abcdef, aep-1.0.0-skills abcdef`, Date.now() + hour);
  eq(sent(stopsAt('c-upgraded')).slice(0, 3), [name, today.guide.name, today.skills.name], 'a project that was upgraded sends the cards of its new release, whatever was named of the old one');
  fs.rmSync(record);
  given('c-elsewhere', now.replaceAll(repo.replace(/\\/g, '/'), 'C:/work/another').replaceAll(name, 'another'));
  const elsewhere = stopsAt('c-elsewhere');
  ok(sent(elsewhere).includes(name) && !/the project's instructions, stamp/.test(elsewhere), 'a thread in a second project\'s folder sends that project\'s card, and leaves the instructions as they are', elsewhere);
  fs.rmSync(record, { force: true });
  const shows = (id) => /^show: .*/m.exec(node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['page', 'needs', '--input', '-'], { cwd: repo, env: { ...inside(id), CLAUDE_CODE_ENTRYPOINT: 'claude-desktop' }, input: '{"question":"Which?","options":[{"name":"A","get":"One."}]}' }).stdout)?.[0] ?? '';
  ok(/^show: the Markdown above, whole.*no page and no artifact/.test(shows('p-1')) && /private artifact titled/.test(shows('p-2')), 'a project\'s thread gives a report in Markdown, for the conversation to draw from, and any other shows its page', [shows('p-1'), shows('p-2')]);
  const { hereIs } = await load(path.join(SCRIPTS, 'launch.mjs'));
  eq(['p-1', 'p-2', 'p-3'].map((id) => hereIs({}, { ...claude, CLAUDE_CONFIG_DIR: config, CLAUDE_CODE_SESSION_ID: id }).app), ['Claude Projects', 'Claude Code', 'Claude Code'], 'a thread a project started is known by how its first message opens');
});

section('apps', async () => {
  const { detectRuntime } = await load(path.join(SCRIPTS, 'aep.mjs'));
  const app = (env) => detectRuntime(env)?.name ?? null;
  eq([app({ T3CODE_THREAD_ID: 't', CLAUDECODE: '1', CLAUDE_CODE_ENTRYPOINT: 't3-code' }), app({ CLAUDECODE: '1', CLAUDE_CODE_ENTRYPOINT: 'cli' }), app({ T3CODE_THREAD_ID: 't', CLAUDECODE: '1', CLAUDE_CODE_ENTRYPOINT: 'cli' }), app({ T3CODE_THREAD_ID: 't' }), app({})],
    ['T3 Code', 'Claude Code', 'Claude Code', 'T3 Code', null], 'the apps are told apart, a Claude session started from a T3 Code thread too');

  const repo = installedRepo('apps', { 'app.txt': 'one\n' });
  // A stand-in for the claude command: it keeps a list of sessions, and what it was started with.
  const bin = tempDir('apps-claude');
  write(bin, 'claude.mjs', `import fs from 'node:fs';
const here = new URL('.', import.meta.url);
const file = new URL('sessions.json', here);
const list = () => JSON.parse(fs.readFileSync(file, 'utf8'));
const [first, ...rest] = process.argv.slice(2);
if (first === 'agents') { if (fs.existsSync(new URL('mute', here))) process.exit(1); process.stdout.write(JSON.stringify(list())); }
else {
  if (fs.existsSync(new URL('broken', here))) { console.error('not signed in'); process.exit(1); }
  const said = (flag) => { const at = process.argv.indexOf(flag); return at < 0 ? null : process.argv[at + 1]; };
  const resumed = said('--resume');
  const id = resumed ? resumed.slice(0, 8) : String(10000000 + list().length);
  fs.appendFileSync(new URL('started.jsonl', here), JSON.stringify({ args: process.argv.slice(2), cwd: process.cwd(), env: Object.keys(process.env).filter((name) => /^(T3CODE_|CLAUDE|AEP_SESSION)/.test(name)) }) + '\\n');
  fs.writeFileSync(file, JSON.stringify([...list().filter((item) => item.id !== id), { pid: 1, id, sessionId: resumed ?? id + '-full', cwd: process.cwd(), name: said('--name') ?? 'resumed', status: 'busy', kind: 'background' }]));
  console.log('backgrounded \\u00b7 ' + id + ' \\u00b7 ' + said('--name'));
}
`);
  const sessions = (list) => write(bin, 'sessions.json', JSON.stringify(list));
  const started = () => (fs.existsSync(path.join(bin, 'started.jsonl')) ? read(path.join(bin, 'started.jsonl')).trim().split('\n').map((line) => json(line)) : []);
  const bare = Object.fromEntries(Object.entries(ENV).filter(([name]) => !/^(T3|CLAUDE|AEP_SESSION)/.test(name)));
  const claude = { ...bare, CLAUDECODE: '1', CLAUDE_CODE_ENTRYPOINT: 'cli', CLAUDE_CODE_SESSION_ID: 'vision-session', CLAUDE_CODE_CHILD_SESSION: '1', CLAUDE_CODE_EXECPATH: path.join(bin, 'claude.mjs') };
  const t3 = { ...claude, CLAUDE_CODE_ENTRYPOINT: 't3-code', CLAUDE_CODE_SESSION_ID: 't3-session', T3CODE_THREAD_ID: 'thread-1' };
  const aep = (env, ...args) => {
    const result = node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), args, { cwd: repo, env });
    return { code: result.code, out: json(result.stdout) ?? {}, text: `${result.stdout}${result.stderr}` };
  };
  sessions([{ pid: 9, sessionId: 'vision-session', cwd: repo, name: 'Vision shop', status: 'busy', kind: 'interactive' }]);
  write(repo, '.aep/visions/shop.md', '---\nstatus: active\nmerge: human\n---\n\n# Shop\n\n# Efforts\n\n| Effort | Needs |\n| --- | --- |\n| list | |\n| cart | |\n');
  for (const slug of ['list', 'cart']) {
    draft(repo, slug, ['it works'], `title: The ${slug}\nvision: shop\neffort: high\n`);
    ok(aep(claude, 'open', slug, '--vision', 'shop').code === 0, `${slug} opens`);
  }
  const surface = (name) => path.join(repo, '.aep', 'worktrees', name);

  // Claude Code: AEP starts the session, once.
  let r = aep(claude, 'launch', '1-list');
  let first = started()[0];
  ok(r.code === 0 && r.out.state === 'started' && started().length === 1 && path.resolve(first.cwd) === path.resolve(surface('1-list')), 'in Claude Code an effort\'s session is started in its worktree', r.out);
  const flag = (item, name) => item.args[item.args.indexOf(name) + 1];
  ok(first.args[0] === '--bg' && flag(first, '--name') === r.out.name && flag(first, '--effort') === 'high' && !first.args.some((word) => word.startsWith('--permission')), 'under its name, at its spec\'s level, with no permission mode of AEP\'s', first.args);
  ok(/^\/goal Effort 1-list/.test(first.args.at(-1)) && /Read the vision first: .*shop\.md/.test(first.args.at(-1)) && /to "Vision shop"/.test(first.args.at(-1)) && !/\{\{/.test(first.args.at(-1)), 'told what every thread of a vision is, and whom to report to by the session\'s own name', first.args.at(-1));
  ok(!first.env.some((name) => /SESSION|CHILD|ENTRYPOINT|^CLAUDECODE$/.test(name)), 'and not taken for the session that started it', first.env);
  ok(/notify_when_idle/.test(r.out.next), 'with how to hear that it stopped');
  r = aep(claude, 'launch', '1-list');
  ok(r.code === 0 && r.out.state === 'working' && started().length === 1, 'run twice, it starts one', r.out);
  sessions(json(read(path.join(bin, 'sessions.json'))).map((item) => (item.kind === 'background' ? { ...item, status: 'idle' } : item)));
  r = aep(claude, 'launch', '1-list');
  ok(r.out.state === 'there' && /carry on/.test(r.out.summary) && started().length === 1, 'an idle one is written to, not started again', r.out);
  // It ended, as after a restart of the computer.
  sessions(json(read(path.join(bin, 'sessions.json'))).map((item) => (item.kind === 'background' ? { ...item, pid: undefined, status: undefined } : item)));
  r = aep(claude, 'launch', '1-list');
  ok(r.out.state === 'resumed' && started().length === 2 && started()[1].args.includes('--resume') && flag(started()[1], '--resume').endsWith('-full'), 'one that ended goes on as itself', { out: r.out, last: started()[1] });
  write(bin, 'mute', '');
  r = aep(claude, 'launch', '1-list');
  ok(r.out.state === 'not seen' && started().length === 2, 'where Claude gives no list, what AEP wrote down still keeps a second one from starting', r.out);
  fs.rmSync(path.join(bin, 'mute'));

  // One place runs a vision, and another takes it over.
  ok(/vision shop[^\n]*run from Claude Code/.test(aep(claude, 'status').text), 'status says which app runs a vision');
  r = aep(t3, 'launch', '2-cart', '--environment', 'env-1');
  ok(r.code === 1 && /is run from Claude Code/.test(r.out.stop) && /aep take shop/.test(r.out.stop), 'another app starts nothing for it', r.out);
  r = aep(t3, 'take', 'shop');
  ok(r.code === 0 && r.out.app === 'T3 Code' && r.out.was?.app === 'Claude Code' && r.out.tell[0].to === 'Vision shop' && /End its heartbeat/.test(r.out.tell[0].message), 'until it takes the vision over, which says whom to tell', r.out);
  ok(r.out.tell.some((item) => /give every report/.test(item.message)) && r.out.threads.find((item) => item.effort === '1-list')?.state === 'busy' && r.out.page === 'skills/vision/t3code.md', 'the efforts at work are named, and told where to report', r.out);
  ok(aep(t3, 'take', 'shop').out.already === true, 'taken twice, it is the same');
  ok(aep(claude, 'launch', '2-cart').code === 1, 'and the first app starts nothing for it any more');
  r = aep(claude, 'catchup', 'shop', '--beat');
  ok(r.code === 0 && /run from T3 Code/.test(r.text) && /end this timer/.test(r.text), 'a beat of the old one is told to end', r.text);
  ok(!/end this timer/.test(aep(t3, 'catchup', 'shop', '--beat').text), 'and the new one\'s goes on');

  // T3 Code: the whole call, for the agent to give.
  ok(aep(t3, 'launch', '2-cart').code === 1, 'in T3 Code the way back needs the environment');
  ok(!/give every report/.test(aep(t3, 'take', 'shop').text), 'and nobody is told twice');
  r = aep(t3, 'launch', '2-cart', '--environment', 'env-1');
  const call = r.out.t3_thread_launch;
  ok(r.code === 0 && call?.title === r.out.name && call.workspaceStrategy.type === 'existing_worktree' && call.workspaceStrategy.branch === '2-cart' && call.modelSelection.options.effort === 'high' && call.delegatedFrom.threadId === 'thread-1' && call.delegatedFrom.environmentId === 'env-1', 'in T3 Code it prints the call, linked back to the vision\'s thread', r.out);
  ok(/threadId "thread-1", environmentId "env-1"/.test(call.message) && started().length === 2, 'its message says where to report, and nothing is started', call.message);
  r = aep(t3, 'launch', '1-list', '--environment', 'env-1');
  ok(r.out.state === 'working', 'an effort at work in the other app is left to it', r.out);

  // A Claude project starts the threads itself.
  const inProject = { ...claude, CLAUDE_CODE_SESSION_ID: 'project-vision' };
  r = aep(inProject, 'take', 'shop', '--app', 'claude-projects');
  ok(r.out.app === 'Claude Projects' && r.out.page === 'skills/vision/claude-projects.md', 'a Claude project is said, since its threads look like any other', r.out);
  ok(aep(inProject, 'launch', '2-cart').out.state === 'not seen', 'an effort given in T3 Code is looked for there first');
  r = aep(inProject, 'launch', '2-cart', '--again');
  ok(r.code === 0 && /^Start: a new thread, "/.test(r.out.line) && r.out.line.includes('launch 2-cart --brief') && r.out.line.includes(repo) && started().length === 2, 'there an effort is a line of the report', r.out);
  const thread = { ...claude, CLAUDE_CODE_SESSION_ID: 'project-cart' };
  r = aep(thread, 'launch', '2-cart', '--brief', '--app', 'claude-projects');
  ok(r.code === 0 && r.text.includes(surface('2-cart')) && /Run \/aep:effort on 2-cart/.test(r.text) && !/\/goal|\{\{/.test(r.text), 'which its thread asks AEP the rest of', r.text);
  sessions([...json(read(path.join(bin, 'sessions.json'))), { pid: 3, sessionId: 'project-cart', cwd: repo, name: 'cart', status: 'idle', kind: 'interactive' }]);
  r = aep({ ...claude, CLAUDE_CODE_SESSION_ID: 'project-twin' }, 'launch', '2-cart', '--brief');
  ok(r.code === 1 && /has a thread already/.test(r.out.stop), 'a second thread for the same effort is told to stop', r.out);
  ok(aep(claude, 'take', 'nobody').code === 1 && aep(claude, 'take', 'shop', '--app', 'nowhere').code === 1, 'a vision nobody has, or a word for no app, is refused');
  ok(aep(inProject, 'take', 'shop').out.app === 'Claude Projects', 'a project\'s vision stays one when its session takes it again and does not say so');

  // Any other app: the vision's own session runs its efforts.
  const other = { ...bare, AEP_SESSION: 'other-session', CLAUDE_CODE_EXECPATH: path.join(bin, 'claude.mjs') };
  r = aep(other, 'take', 'shop');
  ok(r.code === 0 && r.out.app === 'another app' && r.out.page === 'skills/vision/orchestrating.md' && r.out.tell.some((item) => /last message/.test(item.message)), 'an app AEP does not know takes the vision too', r.out);
  draft(repo, 'pay', ['it works'], 'title: The pay\nvision: shop\neffort: high\n');
  aep(other, 'open', 'pay', '--vision', 'shop');
  r = aep(other, 'launch', '3-pay');
  ok(r.out.state === 'to run here' && /Run \/aep:effort on 3-pay/.test(r.out.message) && started().length === 2, 'and is told to run each effort itself', r.out);

  // How a thread is known, and by what it is not.
  aep(claude, 'take', 'shop');
  const vision = { pid: 9, sessionId: 'vision-session', cwd: repo, name: 'Vision shop', status: 'busy', kind: 'interactive' };
  const at = (cwd, name, more = {}) => ({ pid: 5, id: 'aaaaaaaa', sessionId: 'aaaaaaaa-full', cwd, name, status: 'idle', kind: 'interactive', ...more });
  const thread3 = path.join(repo, '.aep', 'scratch', '3-pay', 'thread.json');
  const fresh = () => { fs.rmSync(thread3, { force: true }); };
  fresh();
  const named = aep(claude, 'status', '--json').out.boards[0].efforts.find((item) => item.effort === '3-pay').name;
  sessions([vision, at(repo, named)]);
  r = aep(claude, 'launch', '3-pay');
  ok(r.out.state === 'there' && r.out.known_by === 'name' && started().length === 2, 'a thread that never entered the worktree is known by its name', r.out);
  sessions([vision, at(path.join(tempDir('apps-clone'), 'repo'), named, { status: 'busy' })]);
  ok(aep(claude, 'launch', '3-pay').out.state === 'started' && started().length === 3, 'one of that name in another checkout is not');
  fresh();
  sessions([vision, at(surface('3-pay'), 'my own look')]);
  aep(other, 'take', 'shop');
  r = aep(claude, 'take', 'shop');
  ok(!r.out.tell.some((item) => item.to === 'my own look') && r.out.threads.find((item) => item.effort === '3-pay')?.in_its_folder === 'my own look', 'and is named, never written to, when the vision moves', r.out);
  r = aep(claude, 'launch', '3-pay');
  ok(r.out.state === 'there' && r.out.known_by === 'folder' && /--again/.test(r.out.summary) && started().length === 3, 'a session known only by its folder is named as maybe somebody\'s own', r.out);
  ok(aep(claude, 'launch', '3-pay', '--again').out.state === 'started' && started().length === 4, 'and --again starts the thread beside it');
  // The same folder, where a thread was given it: renamed or not, one at work is never doubled.
  write(repo, '.aep/scratch/3-pay/thread.json', JSON.stringify({ app: 'T3 Code', key: null, name: named, at: new Date().toISOString() }));
  sessions([vision, at(surface('3-pay'), 'renamed since', { status: 'busy' })]);
  r = aep(claude, 'launch', '3-pay', '--again');
  ok(r.out.state === 'working' && started().length === 4, 'a thread at work under another name is never doubled, not even with --again', r.out);
  fresh();
  sessions([vision, at(surface('1-list'), 'elsewhere', { status: 'busy' })]);
  ok(aep(claude, 'launch', '3-pay').out.state === 'started' && started().length === 5, 'one in another effort\'s worktree is not taken for it');

  // Two at once, and one that died while it held the lock.
  fresh();
  sessions([vision]);
  const lock = path.join(path.dirname(thread3), 'launch.lock');
  fs.writeFileSync(lock, '1');
  r = aep(claude, 'launch', '3-pay');
  ok(r.code === 0 && r.out.state === 'starting' && started().length === 5, 'while another command starts it, nothing is started', r.out);
  const old = new Date(Date.now() - 10 * 60000);
  fs.utimesSync(lock, old, old);
  ok(aep(claude, 'launch', '3-pay').out.state === 'started' && started().length === 6 && !fs.existsSync(lock), 'a lock of a command that died is passed, and none is left');
  sessions([vision]);
  r = aep(claude, 'launch', '3-pay');
  ok(r.out.state === 'starting' && started().length === 6, 'one started a moment ago and not listed yet is not started again', r.out);
  // A start that fails, beside an idle session of the same name.
  sessions([vision, at(repo, named)]);
  write(bin, 'broken', '');
  r = aep(claude, 'launch', '3-pay', '--again');
  ok(r.code === 1 && /not signed in/.test(r.out.stop), 'a start that failed is said, not taken for the old session', r.out);
  fs.rmSync(path.join(bin, 'broken'));

  // Given in T3 Code, looked for from Claude Code.
  write(repo, '.aep/scratch/3-pay/thread.json', JSON.stringify({ app: 'T3 Code', key: null, name: named, at: new Date().toISOString() }));
  sessions([vision]);
  r = aep(claude, 'launch', '3-pay');
  ok(r.code === 0 && r.out.state === 'not seen' && /carried on in Claude Code/.test(r.out.summary) && started().length === 6, 'a thread in an app AEP cannot list is looked for there, never doubled', r.out);
  ok(aep(claude, 'launch', '3-pay', '--again').out.state === 'started' && started().length === 7, 'until its end is known');
  write(repo, '.aep/scratch/3-pay/thread.json', JSON.stringify({ app: 'T3 Code', key: null, goal: true, name: named, at: new Date().toISOString() }));
  ok(/^\/goal Effort 3-pay [^\n]*until then\.\n$/.test(aep(claude, 'launch', '3-pay', '--goal').text) && aep(claude, 'launch', '1-list', '--goal').out.goal === null, 'the goal an answer sets again is printed for a thread of T3 Code that had one');

  // Whatever the roster holds, a session of Claude's runs a model of Claude's; with no roster, none is named.
  const last = () => started().at(-1).args;
  const roster = write(tempDir('apps-home'), '.aep/settings.md', '---\nmodels:\n  - { id: other-large, provider: elsewhere, tier: strong, cost: 1 }\n---\n');
  const home = path.dirname(path.dirname(roster));
  const away = { USERPROFILE: home, HOME: home };
  fresh();
  sessions([vision]);
  r = aep({ ...claude, ...away }, 'launch', '3-pay');
  ok(r.out.state === 'started' && !last().includes('--model') && !last().includes('other-large'), 'a roster with none of Anthropic\'s names no model to Claude', { out: r.out, last: last() });
  aep({ ...t3, ...away }, 'take', 'shop');
  fs.writeFileSync(roster, '# Settings\n');
  fresh();
  sessions([vision]);
  r = aep({ ...t3, ...away }, 'launch', '3-pay', '--environment', 'env-1');
  ok(r.code === 0 && !('model' in r.out.t3_thread_launch.modelSelection) && /your own model/.test(r.out.summary), 'nor to T3 Code where there is no roster', r.out);

  // The app says when a thread stops, so no timer is asked for there, unless the human set one.
  aep(claude, 'take', 'shop');
  const timer = () => /^timer:.*$/m.exec(aep(claude, 'catchup', 'shop', '--beat').text)?.[0] ?? '';
  eq([timer(), timer()].map((line) => /^timer: remove/.test(line)), [true, false], 'one that T3 Code\'s beats left is ended, once');
  const kept = path.join(repo, '.aep', 'scratch', 'catchup', 'vision.shop.json');
  fs.rmSync(kept);
  eq(timer(), '', 'in Claude Code a beat asks for no timer');
  ok(/its app says when a thread stops/.test(aep(claude, 'status').text), 'and status says why there is none');
  const beats = path.join(repo, '.aep', 'scratch', 'catchup', 'vision.shop.json');
  const record = json(read(beats));
  fs.writeFileSync(beats, JSON.stringify({ ...record, beat: { ...record.beat, at: Date.now() - 86400000, timer: 'pause' } }));
  const told = json(node(path.join(HOOKS, 'session.mjs'), [], { cwd: repo, env: claude, input: JSON.stringify({ cwd: repo }) }).stdout)?.hookSpecificOutput?.additionalContext ?? '';
  ok(/vision shop/.test(told) && !/heartbeat is (paused|overdue)/.test(told), 'and a session that starts there is not sent to set one', told);
  write(repo, '.aep/settings.local.md', '---\nheartbeat: 1h\n---\n');
  ok(/^timer: /.test(timer()), 'one the human set is kept', aep(claude, 'catchup', 'shop', '--beat').text);
});

section('latest', async () => {
  const repo = installedRepo('latest', { 'app.txt': 'app\n', '.aep/visions/alpha.md': '---\nstatus: active\ntitle: First fight\n---\n\n# Vision\n\nA fight.\n' });
  const aep = aepIn(repo);
  const script = path.join(repo, '.aep', 'scripts', 'aep.mjs');
  write(repo, 'app.txt', 'two\n');
  git(repo, 'commit', '-qam', 'feat: two');
  git(repo, 'checkout', '-q', '-b', 'mine', 'HEAD~1');
  const latest = path.join(repo, '.aep', 'worktrees', 'latest');
  const at = (...more) => node(script, ['page', 'version', 'alpha', ...more], { cwd: repo });
  let r = at('--copy');
  ok(r.code === 0 && r.stdout.includes(`in its copy, ${latest}`) && git(latest, 'rev-parse', 'HEAD') === git(repo, 'rev-parse', 'main') && git(repo, 'branch', '--show-current').trim() === 'mine', 'it gets a copy among AEP\'s own folders, and the main checkout stays where it is', r);
  eq([at('--copy').code, fs.readdirSync(path.join(repo, '.aep', 'worktrees')).filter((name) => /^latest/.test(name))], [0, ['latest']], 'asked again, it is the same one');
  ok(at().stdout.includes(`in its copy, ${latest}`) && git(repo, 'status', '--porcelain') === '', 'which is known, and never committed');
  const listed = () => aep(repo, 'status', '--json').out.boards[0].disk;
  const seen = listed();
  ok(seen.leftovers.some((item) => /latest$/.test(item.path) && /it goes a day after/.test(item.reason)) && !seen.warnings.some((line) => /no open effort/.test(line)) && fs.existsSync(latest), 'status names it, and it stays for its day', seen);
  const landed = git(repo, 'rev-parse', 'main').trim();
  write(latest, 'mine.txt', 'x\n');
  git(repo, 'branch', 'landed', 'main');
  ok(at('--copy').code === 0 && fs.existsSync(path.join(latest, 'mine.txt')), 'what the running version wrote there does not stop the same one from being run again');
  git(repo, 'branch', '-f', 'main', 'main~1');
  r = at('--copy');
  ok(r.code === 1 && /the copy of the latest version .* cannot move on: it has changes nobody committed: mine\.txt/.test(r.stdout + r.stderr), 'what somebody wrote in it is never moved over', r);
  fs.rmSync(path.join(latest, 'mine.txt'));
  ok(at('--copy').code === 0 && git(latest, 'rev-parse', 'HEAD') === git(repo, 'rev-parse', 'main'), 'another version takes its place, so there is only ever one');
  git(repo, 'branch', '-f', 'main', landed);
  git(repo, 'branch', '-D', 'landed');
  at('--copy');
  // A day later it goes, though never from under a program that only stands in it.
  const age = () => {
    const old = new Date(Date.now() - 25 * 3600 * 1000);
    fs.utimesSync(path.join(latest, '.git'), old, old);
  };
  age();
  ok(at().stdout.includes('in its copy') && Date.now() - fs.statSync(path.join(latest, '.git')).mtimeMs < 3600 * 1000, 'being told to run it there counts its day again');
  const server = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000); console.log(1)'], { cwd: latest, stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
  await new Promise((done) => server.stdout.once('data', done));
  age();
  const kept = aep(repo, 'status', '--json').out.boards[0].swept.kept;
  git(repo, 'branch', '-f', 'main', 'main~1');
  r = at('--copy');
  git(repo, 'branch', '-f', 'main', landed);
  if (process.platform !== 'darwin') ok(fs.existsSync(path.join(latest, 'app.txt')) && kept.some((item) => /something runs from it/.test(item.reason)) && r.code === 1 && /an older version still runs from/.test(r.stdout) && !fs.existsSync(`${latest}.aside`), 'a product that runs from it is never moved or removed under it', [kept, r]);
  const ended = new Promise((done) => server.once('exit', done));
  server.kill();
  await ended;
  const record = path.join(repo, '.aep', 'scratch', 'latest.json');
  const said = JSON.parse(read(record));
  write(repo, '.aep/scratch/latest.json', JSON.stringify({ ...said, state: 'making', pid: process.pid }));
  aep(repo, 'status', '--json');
  r = at('--copy');
  ok(fs.existsSync(path.join(latest, 'app.txt')) && r.code === 1 && /another session is making it ready/.test(r.stdout) && /with --copy/.test(at().stdout), 'nor while another session makes it ready, which is not a place to run it from yet', r);
  // Cut short, it is not taken for ready, and one word sets it right.
  write(repo, '.aep/scratch/latest.json', JSON.stringify({ ...said, state: 'making', pid: 2 ** 30 }));
  fs.rmSync(path.join(latest, 'app.txt'));
  r = at('--copy');
  ok(r.code === 1 && /files of it are gone.*--clear/.test(r.stdout) && at('--copy', '--clear').code === 0 && fs.existsSync(path.join(latest, 'app.txt')), 'one whose making was cut short is never named as ready, and --clear sets it right', r);
  age();
  const gone = aep(repo, 'status', '--json').out;
  ok(!fs.existsSync(latest) && !/worktrees.latest/.test(git(repo, 'worktree', 'list')), 'a day after it was last asked for, it is gone', [gone.boards[0].swept, gone.boards[0].disk?.leftovers]);
  const team = path.join(repo, '.aep', 'settings.md');
  const teams = read(team);
  fs.writeFileSync(team, teams.replace(/^setup:.*$/m, 'setup: "exit 3"'), 'utf8');
  r = at('--copy');
  ok(r.code === 1 && /setup: failed in .*exit 3/.test(r.stdout) && !/in its copy/.test(at().stdout), 'a failed setup is said, and the version is not ready', r);
  fs.writeFileSync(team, teams, 'utf8');
  ok(at('--copy').code === 0, 'once setup is right, the same command finishes it');
  write(latest, 'log.txt', 'x\n');
  ok(at('--end').code === 1 && fs.existsSync(latest) && at('--end', '--clear').code === 0 && !fs.existsSync(latest) && at('--end').code === 0, 'or at once when asked, which twice is no fault');
  r = node(script, ['page', 'version', 'alpha', '--copy'], { cwd: repo, env: { ...ENV, AEP_DISK_FLOOR: '900000' } });
  ok(r.code === 1 && /below disk-floor/.test(r.stdout + r.stderr) && !fs.existsSync(latest), 'below the project\'s disk floor none is made', r);
});

// The latest version, shown the same way each time: which one it is, what is new in it, and what it looks like.
section('show', async () => {
  const page = await load(path.join(SCRIPTS, 'page.mjs'));
  const glass = await load(path.join(SCRIPTS, 'glass.mjs'));
  const style = await load(path.join(SCRIPTS, 'style.mjs'));
  const repo = installedRepo('show', { 'app.txt': 'app\n' });
  const aep = aepIn(repo);
  const script = path.join(repo, '.aep', 'scripts', 'aep.mjs');
  const run = (input, ...args) => node(script, ['page', 'version', ...args, ...(input ? ['--input', '-'] : [])], { cwd: repo, input: input ? JSON.stringify(input) : undefined });
  const shot = write(repo, '.aep/scratch/shots/now.png', 'a picture');
  const past = write(repo, '.aep/scratch/shots/before.png', 'a picture');
  const land = (...slugs) => {
    for (const slug of slugs) write(repo, `.aep/efforts/${slug}/spec.md`, `---\nstatus: implemented\nvision: alpha\n---\n\n# Outcome\n\n${slug}\n`);
    git(repo, 'add', '-A');
    git(repo, 'commit', '-qm', `feat: ${slugs.join(' and ')}`);
  };
  write(repo, '.aep/visions/alpha.md', '---\nstatus: active\ntitle: First fight\n---\n\n# Vision\n\nA fight.\n\n# Efforts\n\n| Effort | Depends on |\n| --- | --- |\n| fight: a fight | - |\n');
  land('1-fight', '2-log');
  const due = () => /^to show: .*$/m.exec(aep(repo, 'catchup', 'alpha').out)?.[0] ?? '';
  eq(due(), '', 'two merges are too few to show');
  land('3-wolf');
  ok(/alpha: 3 landed and they were never shown it\. .*go on \(skills\/show\)/.test(due()), 'three are due, and the work goes on', due());

  const head = () => git(repo, 'rev-parse', '--short', 'HEAD').trim();
  let r = run(null, 'alpha');
  ok(r.code === 0 && r.stdout.includes(head()) && /the main checkout, .* has it/.test(r.stdout) && /none of it shown to them yet: .*1-fight.*3-wolf/.test(r.stdout), 'which version is the latest, where to run it and what is new in it', r);
  ok(/never shown/.test(due()), 'asking which it is shows nothing');
  const words = { new: [{ name: 'Heavier hits', does: 'A hit stops both.', before: past, picture: shot }, { name: 'A log', does: 'Each blow is kept.', prints: 'Ada <hits> the wolf' }], start: '`npm start`' };
  r = run(words, 'alpha');
  ok(r.code === 0 && /^### \u{1F3AC} Try it · Vision alpha · First fight\n/u.test(r.stdout) && r.stdout.includes(`Version ${head()}`) && /\*\*Landed so far:\*\* #1 · Fight; #2 · Log; #3 · Wolf/.test(r.stdout) && /Is this still right\?[\s\S]*The work goes on while you try it/.test(r.stdout) && /then: go on with the work/.test(r.stdout), 'its page has the pictures, how to start it and one question, and the work goes on', r);
  const made = fs.readFileSync(/^show: (.*?) by its path/m.exec(r.stdout)[1], 'utf8');
  const sources = [...made.matchAll(/<img src="([^"]*)"/g)].map((m) => m[1]);
  ok(sources.length === 2 && sources.every((one) => path.isAbsolute(one) && !one.includes('\\') && fs.existsSync(one)) && made.includes('Ada &lt;hits&gt; the wolf') && !/<script|https?:/.test(made.slice(made.indexOf('</style>'))), 'each picture is named by its whole path, what was printed is text, and nothing is loaded from elsewhere', sources);
  eq([style.straysOf(r.stdout.split('--- for you')[0]), style.strangeMarks(made)], [[], []], 'it is in the one style');
  eq(run(words, 'alpha').stdout, r.stdout, 'made again, it says the same');
  eq(due(), '', 'what was shown is not due');
  land('4-bow');
  r = run(null, 'alpha');
  ok(/landed since they last saw it: 4-bow$/m.test(r.stdout) && /started last time with: `npm start`/.test(r.stdout), 'the next time says what came since, and how it was started', r);
  ok(run({ new: words.new }, 'alpha').code === 0, 'which stands for how to start it');
  land('5-map', '6-sound', '7-menu');
  ok(/alpha: 3 landed since they last saw it/.test(due()), 'three more are due again', due());
  run({ new: [{ name: 'a', does: 'b', prints: 'c' }] });
  eq(due(), '', 'shown as the project, it is not due as the vision');
  land('8-hat');
  r = run(null);
  ok(/landed since they last saw it: 8-hat$/m.test(r.stdout), 'the project names the efforts that landed, never its commits', r);
  run({ ...words, start: 'npm run new' });
  ok(/started last time with: npm run new/.test(run(null, 'alpha').stdout), 'and the default branch has one way to start, the last one given');
  // Where it can be run is a thing that can be done: the main checkout only where it can simply become it, else a copy.
  git(repo, 'checkout', '-q', '-b', 'mine', 'HEAD~1');
  ok(/holds other work: run this again with --copy/.test(run(null, 'alpha').stdout), 'a main checkout on other work is left alone', run(null, 'alpha').stdout);
  git(repo, 'checkout', '-q', 'main');

  // Written out, a page holds no picture: they are printed apart, for the message.
  r = node(script, ['page', 'version', 'alpha', '--html', '--input', '-'], { cwd: repo, input: JSON.stringify(words) });
  const [, sheet, apart] = r.stdout.split(/^--- (?:the page|its pictures, for your message) ---$/m);
  ok(r.code === 0 && !/<img/.test(sheet) && /Its picture is below/.test(sheet) && (apart.match(/!\[[^\]]*\]\(<[^>]+\.png>\)/g) ?? []).length === 2 && !/A log/.test(apart), 'a page to write out has its pictures apart', r.stdout);

  // What was not taken from it running, or shows nothing, is no showing.
  write(repo, 'app.txt', 'new\n');
  git(repo, 'commit', '-qam', 'feat: new');
  write(repo, '.aep/rules/x.md', '---\nuse-when: "always"\n---\n\n# X\n\nX.\n');
  fs.utimesSync(shot, new Date(), new Date(Date.now() + 2000));
  git(repo, 'add', '-A');
  git(repo, 'commit', '-qm', 'docs: a record', '--date', new Date(Date.now() + 9000).toISOString());
  ok(!/older than this version/.test(run(words, 'alpha').stdout), 'a commit of AEP\'s records makes no picture old');
  fs.utimesSync(shot, new Date('2020-01-01'), new Date('2020-01-01'));
  ok(/older than this version, so take it again from it running: .*now\.png/.test(run(words, 'alpha').stdout), 'a picture older than the version is named');
  for (const [input, says] of [[{ new: [{ name: 'a', does: 'b' }], start: 'x' }, /nothing here is seen/], [{ start: 'x' }, /new is missing/], [{ new: [{ name: 'a', does: 'b', picture: 'none.png' }], start: 'x' }, /no picture there/], [{ new: [{ name: 'a', does: 'b', picture: path.join(repo, 'app.txt') }], start: 'x' }, /no picture there/], [{ new: [{ name: 'a', does: 'b', prints: 'c', before: past }], start: 'x' }, /before needs picture/]]) {
    r = run(input, 'alpha');
    ok(r.code === 1 && says.test(r.stdout + r.stderr), `refused: ${says}`, r);
  }
  r = run({ new: [{ name: 'a', does: 'b', prints: 'c' }] });
  ok(r.code === 0 && /^### \u{1F3AC} Try it/u.test(r.stdout), 'with no name it is the project, or the one vision here', r);
  ok(/no vision, effort or prototype is named nope/.test(run(null, 'nope').stdout), 'a name that is none is said, with those there are');

  // A prototype waits for them, and an open effort does not; each is its own branch.
  write(repo, '.aep/scratch/dodge/prototype.md', '---\nuse-when: "building what it showed"\ntitle: Dodge\nstatus: building\ntime: "1h (small)"\n---\n\n# Question\n\nIs it fun?\n\n# Faked\n\n- the wolf\n');
  const rough = aep(repo, 'prototype', 'dodge').out;
  aep(repo, 'prototype', 'dodge', '--ready', 'npm run dodge');
  r = run({ new: [{ name: 'Dodge', does: 'You roll.', prints: 'rolled' }], faked: 'The wolf.' }, 'dodge');
  ok(r.code === 0 && /never merged/.test(r.stdout) && /Start it:\*\* npm run dodge/.test(r.stdout) && /change it, drop it, or build it for real\?[\s\S]*It waits for you/.test(r.stdout) && /then: wait for what they say/.test(r.stdout) && /Not real yet:\*\* The wolf/.test(r.stdout), 'a prototype asks the three things, says what is faked and waits', r);
  ok(run(null, 'dodge').stdout.includes(`to run: in ${rough.surface}`), 'and runs in its own folder', run(null, 'dodge').stdout);
  aep(repo, 'prototype', 'dodge');
  write(repo, '.aep/efforts/9-dodge/spec.md', '---\nstatus: implemented\n---\n\n# Outcome\n\nDodge.\n');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-qm', 'feat: dodge');
  r = run(null, 'dodge');
  ok(/the default branch as last fetched/.test(r.stdout) && /a prototype has this name too: aep page version prototype\/dodge/.test(r.stdout) && /prototype\/dodge\n/.test(run(null, 'prototype/dodge').stdout), 'what was built from a prototype comes before it, and each can be named', r);
  draft(repo, 'potions', ['a potion heals']);
  const surface = aep(repo, 'open', 'potions').out.surface;
  r = run({ new: [{ name: 'Potions', does: 'They heal.', prints: 'healed' }], start: 'npm start' }, 'potions');
  ok(r.code === 0 && /not merged yet/.test(r.stdout) && /then: go on with the work/.test(r.stdout) && run(null, 'potions').stdout.includes(`to run: in ${surface}`), 'an effort shows what it has so far, and goes on', r);
  git(repo, 'worktree', 'remove', '--force', surface);
  ok(/it has no folder now: aep open \S+potions gives it one/.test(run(null, 'potions').stdout), 'a branch without a folder is never merged into the main checkout to be seen', run(null, 'potions').stdout);
  const odd = page.reportPage('version', { new: [{ name: 'a | b', does: 'x', picture: shot, before: past }, { name: 'c', does: 'd', prints: '````\ne' }], start: 'x', question: 'One?\nTwo?' }, {}).markdown;
  ok(/!\[a \\\| b, before\]/.test(odd) && /^`{5}\n`{4}\ne\n`{5}$/m.test(odd) && /^> Two\?$/m.test(odd), 'its Markdown holds whatever it was given', odd);
  fs.writeFileSync(path.join(repo, '.aep', 'scratch', 'shown.json'), '{ not json');
  ok(run(null, 'alpha').code === 0, 'a record that cannot be read is none');
  ok(git(repo, 'status', '--porcelain').split('\n').every((line) => !/shown|pages/.test(line)), 'and nothing of it is committed');

  // The skill's example is what the command takes, and each place that shows a version leads to it.
  const skill = read(path.join(SRC, 'skills', 'show.md'));
  const example = JSON.parse(/<<'JSON'\n([\s\S]*?)\nJSON/.exec(skill)[1]);
  eq(page.inputProblems('version', example).filter((line) => !/no picture there/.test(line)), [], 'the example in the skill is one the command takes');
  eq(['skills/prototype.md', 'skills/effort.md', 'skills/vision/running.md', 'skills/write/reports.md'].filter((name) => !read(path.join(SRC, name)).includes('[[skills/show]]')), [], 'a prototype, an effort and a vision all show it one way');
  ok(glass.wordsIn(page.reportPage('version', { new: [{ name: 'a', does: 'b', prints: 'c' }], start: 'x' }, {}).html).length > 20, 'its words can be read off it');
});

section('prototype', () => {
  const repo = installedRepo('prototype', { 'app.txt': 'app\n' });
  const aep = aepIn(repo);
  const trees = path.join(repo, '.aep', 'worktrees');
  const record = (slug, extra = '') => write(repo, `.aep/scratch/${slug}/prototype.md`, `---\nuse-when: "building what it showed"\ntitle: Combat feel\nstatus: building\ntime: "1h (small)"\n---\n\n# Question\n\nIs one fight fun?\n\n# Faked\n\n- the enemy's mind\n${extra}`);
  ok(/Write it there first/.test(aep(repo, 'prototype', 'fight').out.stop), 'a prototype starts from its record');
  record('fight');
  write(repo, '.aep/scratch/fight/look.png', 'a picture');
  const made = aep(repo, 'prototype', 'fight').out;
  const at = path.join(trees, 'prototype-fight');
  ok(made.opened === 'created' && made.branch === 'prototype/fight' && fs.existsSync(path.join(at, 'app.txt')) && made.name === 'Prototype \u00b7 Combat feel', 'it has a branch and a folder of its own, from what the project is now', made);
  ok(aep(repo, 'prototype', 'fight').out.opened === 're-entered' && git(repo, 'rev-list', '--count', 'main..prototype/fight').trim() === '1', 'opening it again goes back to it');
  ok(aep(repo, 'status').out.boards?.[0]?.efforts.length === 0 || !JSON.stringify(aep(repo, 'status', '--json').out).includes('"effort":"fight"'), 'and it is no effort');
  write(at, 'fight.js', 'export const speed = 3;\n');
  ok(/not committed: fight\.js/.test(aep(repo, 'prototype', 'fight', '--ready', 'npm run fight').out.stop), 'what the human tries is what its branch holds');
  git(at, 'add', '-A');
  git(at, 'commit', '-qm', 'a fight');
  const ready = aep(repo, 'prototype', 'fight', '--ready', 'npm run fight').out;
  eq([ready.status, ready.try, ready.faked], ['ready', 'npm run fight', ["the enemy's mind"]], 'then it is ready, with how to try it and what is faked');
  const tip = git(repo, 'rev-parse', 'prototype/fight').trim();
  aep(repo, 'prototype', 'fight', '--ready', 'npm run fight');
  eq(git(repo, 'rev-parse', 'prototype/fight').trim(), tip, 'saying so twice writes once');
  const said = node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['catchup', 'all'], { cwd: repo }).stdout;
  ok(/to try: Prototype \u00b7 Combat feel: npm run fight/.test(said), 'the catch-up has the agent offer it', said);
  ok(/try it: npm run fight/.test(node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['status'], { cwd: repo }).stdout), 'and it waits on the human on the board');
  aep(repo, 'status');
  ok(fs.existsSync(at), 'no sweep takes it');

  // Built for real: its record comes along, its history never.
  draft(repo, 'combat', ['it works'], 'prototype: fight\n');
  const real = aep(repo, 'open', 'combat').out;
  const effort = real.effort;
  const spec = path.join(real.surface, '.aep', 'efforts', effort, 'spec.md');
  ok(/prototype fight/.test(real.summary) && read(path.join(real.surface, '.aep', 'efforts', effort, 'notes', 'prototype', 'look.png')) === 'a picture' && !fs.existsSync(path.join(real.surface, 'fight.js')) && !fs.existsSync(path.join(real.surface, '.aep', 'prototypes')), 'an effort built from it has its record and pictures, and none of its code', [real.summary, listFiles(path.join(real.surface, '.aep', 'efforts')), fs.existsSync(path.join(real.surface, '.aep', 'prototypes'))]);
  const judged = node(path.join(real.surface, ".aep", "scripts", "aep.mjs"), ["check"], { cwd: real.surface });
  ok(judged.code === 0, "and passes the check", judged.stdout);
  ok(/open combat2? ?from the main checkout|open \S+ from the main checkout/.test((record('x'), draft(repo, 'inside'), fs.cpSync(path.join(repo, '.aep', 'scratch', 'inside'), path.join(at, '.aep', 'scratch', 'inside'), { recursive: true }), aep(at, 'open', 'inside').out.stop)), 'real work never starts on its branch');
  ok(/built from fight and not finished/.test(aep(repo, 'prototype', 'fight', '--drop', 'fun').out.stop), 'it stays while work is built from it');
  write(real.surface, 'combat.js', 'export const combat = true;\n');
  tick(spec);
  git(real.surface, 'add', '-A');
  git(real.surface, 'commit', '-qm', 'combat');
  ok(/does not say what it took/.test(aep(repo, 'close', effort).out.stop), 'its spec says what it took');
  fs.writeFileSync(spec, read(spec).replace('# Decisions\n', '# Decisions\n\n- Taken from the prototype: nothing\n'));
  git(real.surface, 'commit', '-qam', 'say so');
  git(real.surface, 'merge', '-q', '--no-edit', 'prototype/fight');
  const merge = git(real.surface, 'rev-parse', 'HEAD').trim();
  ok(/carries a prototype's own history/.test(aep(repo, 'close', effort).out.stop), 'and a branch it was merged into does not close');
  git(real.surface, 'rm', '-rq', '.aep/prototypes');
  git(real.surface, 'commit', '-qm', 'hide it');
  ok(/carries a prototype's own history/.test(aep(repo, 'close', effort).out.stop), 'nor one where only the record was taken out');
  git(real.surface, 'reset', '-q', '--hard', merge);
  git(real.surface, 'revert', '--no-edit', '-m', '1', merge);
  const undoneAt = git(real.surface, 'rev-parse', 'HEAD').trim();
  const before = git(real.surface, 'rev-parse', `${merge}^1`).trim();
  const holds = () => aep(repo, 'close', effort).out;
  git(real.surface, 'reset', '-q', '--hard', before);
  git(real.surface, 'merge', '-q', '--no-commit', '--no-ff', 'prototype/fight');
  git(real.surface, 'rm', '-rqf', '.aep/prototypes');
  git(real.surface, 'commit', '-qm', 'feat: a fight');
  ok(/carries a prototype's own history/.test(holds().stop), 'a merge that left the record out is seen all the same');
  git(real.surface, 'reset', '-q', '--hard', before);
  git(real.surface, 'cherry-pick', 'main..prototype/fight');
  const picked = holds();
  ok(picked.prototype_commits?.length === 3, 'copies of its commits are named, each of them', picked);
  const records = git(repo, 'log', '--format=%H %s', '-3', git(real.surface, 'rev-parse', 'HEAD').trim()).split('\n').filter((line) => / docs\(fight\)/.test(line)).map((line) => line.split(' ')[0]);
  git(real.surface, 'revert', '--no-edit', ...records);
  eq([records.length, holds().prototype_commits?.length], [2, 1], 'and undoing the record\'s alone is not enough');
  // Undone whole, then a part written anew, as the stop says.
  git(real.surface, 'revert', '--no-edit', ...picked.prototype_commits.filter((sha) => !records.includes(sha)));
  ok(!/carries a prototype/.test(holds().stop ?? ''), 'once each is undone it holds nothing', holds());
  aep(repo, 'open', effort);
  write(real.surface, 'fight.js', 'export const speed = 3;\n');
  git(real.surface, 'add', '-A');
  git(real.surface, 'commit', '-qm', 'feat: the part that is good');
  ok(!/carries a prototype/.test(holds().stop ?? ''), 'nor does a part brought in anew, the same as it was', holds());
  aep(repo, 'open', effort);
  git(real.surface, 'reset', '-q', '--hard', before);
  git(real.surface, 'cherry-pick', git(repo, 'log', '--format=%H', '--grep=^a fight$', 'prototype/fight').trim());
  eq(holds().prototype_commits?.length, 1, 'one of its commits copied alone is seen');
  git(real.surface, 'reset', '-q', '--hard', undoneAt);
  git(real.surface, 'revert', '--no-edit', 'HEAD');
  ok(/carries a prototype's own history/.test(holds().stop), 'and so is a merge whose undoing was undone');
  // A prototype started from a commit of theirs nobody pushed, and an effort beside it.
  git(repo, 'branch', 'pushed', 'main');
  write(repo, 'theirs.txt', 'x\n');
  git(repo, 'add', 'theirs.txt');
  git(repo, 'commit', '-qm', 'feat: theirs');
  record('ahead');
  aep(repo, 'prototype', 'ahead');
  git(real.surface, 'reset', '-q', '--hard', before);
  git(real.surface, 'merge', '-q', '--no-edit', 'main');
  git(repo, 'reset', '-q', '--hard', 'pushed');
  ok(!/carries a prototype/.test(holds().stop ?? ''), 'what the prototype started from is not its own', holds());
  aep(repo, 'open', effort);
  aep(repo, 'prototype', 'ahead', '--drop', 'x');
  git(repo, 'branch', '-D', 'pushed');
  // One the base has is the base's: an effort that takes the base in is not held for it.
  git(real.surface, 'reset', '-q', '--hard', before);
  git(repo, 'branch', 'keep-main', 'main');
  git(repo, 'merge', '-q', '--no-edit', '--no-ff', 'prototype/fight');
  git(real.surface, 'merge', '-q', '--no-edit', '-X', 'ours', 'main');
  ok(!/carries a prototype/.test(holds().stop ?? ''), 'a prototype the human merged into the base holds nobody', holds());
  aep(repo, 'open', effort);
  git(repo, 'reset', '-q', '--hard', 'keep-main');
  git(repo, 'branch', '-D', 'keep-main');
  git(real.surface, 'reset', '-q', '--hard', undoneAt);
  ok(aep(repo, 'close', effort).out.closed === 'clean', 'once the merge is undone it does');

  // A vision's prototype is each of its efforts'.
  write(repo, '.aep/visions/arena.md', '---\nstatus: active\nprototype: fight\n---\n\n# Vision\n\nAn arena.\n');
  draft(repo, 'ring');
  const ring = aep(repo, 'open', 'ring', '--vision', 'arena').out;
  ok(/^prototype: fight$/m.test(read(path.join(ring.surface, '.aep', 'efforts', ring.effort, 'spec.md'))), 'a vision\'s prototype goes with each of its efforts');
  // One given to the vision later has it too.
  draft(repo, 'late');
  const late = aep(repo, 'open', 'late', '--vision', 'none').out;
  aep(repo, 'open', late.effort, '--vision', 'arena');
  ok(/^prototype: fight$/m.test(read(path.join(late.surface, '.aep', 'efforts', late.effort, 'spec.md'))) && fs.existsSync(path.join(late.surface, '.aep', 'efforts', late.effort, 'notes', 'prototype', 'look.png')) && git(late.surface, 'status', '--porcelain') === '', 'and with one that joins it later');
  // Another machine has the vision and not the prototype.
  write(repo, '.aep/visions/far.md', '---\nstatus: active\nprototype: elsewhere\n---\n\n# Vision\n\nFar.\n');
  draft(repo, 'apart');
  const apart = aep(repo, 'open', 'apart', '--vision', 'far').out;
  ok(apart.effort && /elsewhere, which is not on this machine/.test(JSON.stringify(apart.warnings ?? apart)), 'a vision\'s prototype that is not here stops nothing, and is said', apart);
  draft(repo, 'without', ['a'], 'prototype: none\n');
  const without = aep(repo, 'open', 'without', '--vision', 'arena').out;
  ok(without.effort && !fs.existsSync(path.join(without.surface, '.aep', 'efforts', without.effort, 'notes', 'prototype')), 'and an effort may say it has none', without);
  // What they said is saved before work starts from it.
  const recordAt = path.join(at, '.aep', 'prototypes', 'fight', 'prototype.md');
  fs.appendFileSync(recordAt, '\n# What they said\n\n- faster\n');
  draft(repo, 'heard', ['a'], 'prototype: fight\n');
  ok(/record has changes not committed/.test(aep(repo, 'open', 'heard').out.stop), 'work does not start without the human\'s last words');
  git(at, 'commit', '-qam', 'what they said');
  // How to try it, as it was given.
  for (const how of ['start C:\\games\\new\\fight.exe', 'python -c "print(1)"', 'node "C:\\games\\fight.exe" --arg #1']) {
    aep(repo, 'prototype', 'fight', '--ready', how);
    eq(aep(repo, 'prototype').out.prototypes.find((item) => item.prototype === 'fight').try, how, `how to try it comes back as it went in: ${how}`);
  }
  ok(node(path.join(at, '.aep', 'scripts', 'aep.mjs'), ['check'], { cwd: at }).code === 0, 'and the check passes in its folder', node(path.join(at, '.aep', 'scripts', 'aep.mjs'), ['check'], { cwd: at }).stdout);
  // A branch of the human's under the same name.
  git(repo, 'branch', 'prototype/theirs', 'main~1');
  ok(!aep(repo, 'prototype').out.prototypes.some((item) => item.prototype === 'theirs') && /leaves it alone/.test(aep(repo, 'prototype', 'theirs', '--drop', 'x').out.stop), 'a branch of the human\'s with such a name is not AEP\'s');
  draft(repo, 'lost', ['a'], 'prototype: nowhere\n');
  ok(/no prototype nowhere/.test(aep(repo, 'open', 'lost').out.stop), 'one that is not there is named');

  // Dropped on their word, with the way back; twice does nothing more.
  record('other');
  aep(repo, 'prototype', 'other');
  const second = path.join(trees, 'prototype-other');
  write(second, 'half.txt', 'half\n');
  ok(/not committed: half\.txt/.test(aep(repo, 'prototype', 'other', '--drop', 'no').out.stop) && fs.existsSync(second), 'work nobody committed is never dropped');
  git(second, 'add', '-A');
  git(second, 'commit', '-qm', 'half');
  const last = git(repo, 'rev-parse', 'prototype/other').trim();
  git(second, 'switch', '-q', '--detach');
  write(second, 'loose.txt', 'x\n');
  ok(/is not on prototype\/other/.test(aep(repo, 'prototype', 'other', '--drop', 'no').out.stop) && git(repo, 'branch', '--list', 'prototype/other').trim() !== '', 'nor while its folder is off its branch');
  fs.rmSync(path.join(second, 'loose.txt'));
  git(second, 'switch', '-q', 'prototype/other');
  const gone = aep(repo, 'prototype', 'other', '--drop', 'too slow').out;
  ok(gone.dropped && gone.tip === last && !fs.existsSync(second) && !git(repo, 'branch', '--list', 'prototype/other').trim() && git(repo, 'cat-file', '-t', last).trim() === 'commit', 'dropping takes the folder and the branch, and says how to bring them back', gone);
  ok(aep(repo, 'prototype', 'other', '--drop', 'too slow').out.already === true && json(read(path.join(repo, '.aep', 'scratch', 'prototypes.json'))).filter((item) => item.slug === 'other').length === 1, 'and twice does nothing more');
  ok(/no prototype never here/.test(aep(repo, 'prototype', 'never', '--drop', 'x').out.stop), 'one that never was is named');

  const page = read(path.join(SRC, 'skills', 'prototype.md')).replace(/\s+/g, ' ');
  ok(/## 1\. The first interview/.test(page) && /## 5\. The second interview/.test(page) && /never what they already answered/.test(page), 'the skill asks before the prototype and again before the real work');
  ok(/A part is taken only where it already meets an effort's standard/.test(page) && /Never merge, squash, copy the commits of, or continue/.test(page), 'and takes only parts that meet the standard');
  ok(['a game or an app', 'a language', 'a library or an API', 'a command-line tool', 'a server or a pipeline'].every((kind) => page.includes(`| ${kind} |`)), 'for any kind of software');
  const vision = read(path.join(SRC, 'skills', 'vision.md')).replace(/\s+/g, ' ');
  ok(/thinnest whole/.test(vision) && /\[\[skills\/prototype\]\]/.test(vision) && /every three or four merges.*latest version, with pictures of what is new.*their silence holds nothing up/.test(read(path.join(SRC, 'skills', 'vision', 'running.md')).replace(/\s+/g, ' ')), 'a vision has something whole to try first, again as it grows, with pictures of it, and at any time, and waits for nobody to try it');
});

section('hours', async () => {
  const { hoursIn, partOf, sinceOf } = await import(pathToFileURL(path.join(SRC, 'scripts', 'hours.mjs')).href);
  const part = (command) => partOf('Bash', { command });
  const kind = (value) => (typeof value === 'string' ? value : value?.part);
  ok(kind(part('cargo test -p core')) === 'tests' && kind(part('pnpm vitest run')) === 'tests', 'a test command is tests', [part('cargo test -p core'), part('pnpm vitest run')]);
  ok(kind(part('until git fetch; do sleep 30; done')) === 'waiting', 'a loop that asks git is waiting', part('until git fetch; do sleep 30; done'));
  ok(kind(part('node .aep/scripts/aep.mjs status')) === 'aep', 'AEP\'s own command is AEP', part('node .aep/scripts/aep.mjs status'));
  const now = Date.parse('2026-12-22T12:00:00Z');
  eq(sinceOf('2d', now), now - 2 * 86400000, 'since takes a time back');
  ok(Number.isNaN(sinceOf('soon')), 'and nothing else');
  const line = (minute, type, content) => JSON.stringify({ type, timestamp: new Date(now + minute * 60000).toISOString(), message: { role: type, id: `m${minute}`, usage: { output_tokens: 1 }, content } });
  const said = await hoursIn([
    line(0, 'user', 'build it'),
    line(1, 'assistant', [{ type: 'tool_use', id: 'a', name: 'Bash', input: { command: 'cargo test' } }]),
    line(6, 'user', [{ type: 'tool_result', tool_use_id: 'a', content: 'ok' }]),
    line(8, 'assistant', [{ type: 'text', text: 'done' }]),
  ]);
  ok(said.parts.tests === 5 * 60000 && said.parts.model === 3 * 60000, 'each piece of time belongs to what ended it', said.parts);
  const home = tempDir('hours-config');
  const project = tempDir('hours-project');
  const { mangle } = await import(pathToFileURL(path.join(SRC, 'scripts', 'usage.mjs')).href);
  write(home, `projects/${mangle(project)}/one.jsonl`, `${[line(0, 'user', 'go'), line(1, 'assistant', [{ type: 'tool_use', id: 'a', name: 'Bash', input: { command: 'cargo test' } }]), line(9, 'user', [{ type: 'tool_result', tool_use_id: 'a', content: 'ok' }])].join('\n')}\n`);
  const run = node(path.join(SRC, 'scripts', 'usage.mjs'), ['--hours', '--project', project], { env: { ...ENV, CLAUDE_CONFIG_DIR: home } });
  // A project's own test command, which none of the usual words say, with a part to fill in.
  write(project, '.aep/settings.md', '---\nquick: "node check.mjs --part <the part>"\n---\n\n# Settings\n');
  git(project, 'init', '-q', '-b', 'main');
  git(project, 'add', '-A');
  git(project, 'commit', '-qm', 'settings');
  write(home, `projects/${mangle(project)}/two.jsonl`, `${[line(0, 'user', 'go'), line(1, 'assistant', [{ type: 'tool_use', id: 'a', name: 'Bash', input: { command: 'node check.mjs --part one' } }]), line(31, 'user', [{ type: 'tool_result', tool_use_id: 'a', content: 'ok' }])].join('\n')}\n`);
  write(project, '.aep/settings.md', '---\nquick: "node check.mjs --part <the part>"\ngate: ./all\n---\n\n# Settings\n');
  git(project, 'commit', '-qam', 'more');
  write(home, `projects/${mangle(project)}/three.jsonl`, `${[line(0, 'user', 'go'), line(1, 'assistant', [{ type: 'tool_use', id: 'a', name: 'Bash', input: { command: './all' } }]), line(41, 'user', [{ type: 'tool_result', tool_use_id: 'a', content: 'ok' }])].join('\n')}\n`);
  const own = node(path.join(SRC, 'scripts', 'usage.mjs'), ['--hours', '--project', project], { env: { ...ENV, CLAUDE_CONFIG_DIR: home } });
  ok(kind(partOf('Bash', { command: 'node .aep/scripts/aep.mjs status maker' }, ['make'])) === 'aep' && kind(partOf('Bash', { command: 'cd x && make' }, ['make'])) === 'tests', 'a one-word command is matched as a word');
  ok(/The bottleneck: tests and builds/.test(own.stdout) && own.stdout.includes('./all'), 'and knows the project\'s own test command with its part filled in', own.stdout + own.stderr);
  ok(run.code === 0 && /The bottleneck: tests and builds/.test(run.stdout) && /How it is counted/.test(run.stdout), 'aep usage --hours names the bottleneck and how it counted', run.stdout + run.stderr);
});

section('linked', () => {
  // A script started through a junction or a symlink runs, rather than exiting 0 having done nothing.
  const repo = installedRepo('linked');
  const link = path.join(tempDir('linked-to'), 'repo');
  fs.symlinkSync(repo, link, 'junction');
  const status = node(path.join(link, '.aep', 'scripts', 'aep.mjs'), ['status'], { cwd: repo });
  ok(status.code === 0 && status.stdout.trim() !== '', 'aep.mjs runs through a link', status);
  const index = node(path.join(link, '.aep', 'scripts', 'index.mjs'), [], { cwd: repo });
  ok(index.code === 0 && index.stdout.trim() !== '', 'and so do the scripts beside it', index);
  const guard = node(path.join(link, '..', 'hooks-link', 'guard.mjs'), [], { cwd: repo });
  ok(guard.code !== 0, 'a guard that is not there fails loudly, so the next line proves it ran', guard);
  fs.symlinkSync(HOOKS, path.join(path.dirname(link), 'hooks-link'), 'junction');
  const asked = node(path.join(path.dirname(link), 'hooks-link', 'guard.mjs'), [], { cwd: repo, input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Bash', cwd: repo, tool_input: { command: 'git push --force' } }) });
  ok(/"permissionDecision":\s*"ask"/.test(asked.stdout), 'and the guard still guards through a link', asked);
});

section('usage', async () => {
  const usage = await load(path.join(SCRIPTS, 'usage.mjs'));
  const project = tempDir('usage-project');
  const config = path.join(TMP, 'usage-claude');
  const dir = path.join(config, 'projects', usage.mangle(project));
  const session = '11111111-2222-3333-4444-555555555555';
  const at = (hms) => `2026-12-01T${hms}.000Z`;
  const assistant = (id, hms, u, extra = {}) => JSON.stringify({
    type: 'assistant', timestamp: at(hms), uuid: `${id}-${hms}`, gitBranch: 'feature-x', ...extra,
    message: { id, role: 'assistant', usage: { input_tokens: u[0], cache_creation_input_tokens: u[1], cache_read_input_tokens: u[2], output_tokens: u[3] }, content: extra.content ?? [{ type: 'text', text: 'x' }] },
  });
  const user = (hms, extra = {}) => JSON.stringify({ type: 'user', timestamp: at(hms), gitBranch: 'feature-x', message: { role: 'user', content: 'go' }, ...extra });
  write(dir, `${session}.jsonl`, [
    user('10:00:00'),
    assistant('msg_1', '10:00:10', [100, 1000, 10000, 50]),
    // The same response again, as Claude Code writes one line per content block.
    assistant('msg_1', '10:00:12', [100, 1000, 10000, 50], { content: [{ type: 'tool_use', id: 'toolu_1', name: 'Agent', input: { subagent_type: 'scout', prompt: 'look' } }] }),
    assistant('msg_2', '10:01:00', [10, 0, 2000, 20]),
    'not json at all',
    JSON.stringify({ type: 'summary', summary: 'ignored' }),
    user('10:30:00'), // a gap of 29 minutes: not active time
    assistant('msg_3', '10:30:30', [5, 200, 0, 10]),
  ].join('\n') + '\n');
  write(dir, `${session}/subagents/agent-abc.jsonl`, [
    user('10:00:20', { isSidechain: true }),
    assistant('msg_a1', '10:00:40', [1000, 0, 0, 100], { isSidechain: true }),
  ].join('\n') + '\n');
  write(dir, `${session}/subagents/agent-abc.meta.json`, JSON.stringify({ agentType: 'scout' }));

  const run = node(path.join(SCRIPTS, 'aep.mjs'), ['usage', '--project', project, '--json'], { cwd: project, env: { ...ENV, CLAUDE_CONFIG_DIR: config } });
  const report = json(run.stdout);
  ok(run.code === 0 && report, 'aep usage --json runs on the fixture', run.stderr || run.stdout);
  const s = report?.sessions?.[0] ?? {};
  // msg_1 100+1250+1000+250, msg_2 10+200+100, msg_3 5+250+50, msg_a1 1000+500
  eq(s.weighted, 4715, 'weighted tokens: input 1, cache write 1.25, cache read 0.1, output 5, each message id once');
  eq(s.orchestrator?.weighted, 3215, 'the orchestrator\'s weighted tokens exclude the sub-agent');
  eq(s.tokens, { input: 1115, cacheWrite: 1200, cacheRead: 12000, output: 180 }, 'raw token totals deduplicated by message id');
  eq(s.calls, 4, 'four distinct responses');
  eq(s.activeMs, 90000, 'active time sums gaps under ten minutes, across the session and its sub-agents');
  eq(s.agents, { count: 1, types: { scout: 1 } }, 'one sub-agent, typed scout');
  eq(s.branch, 'feature-x', 'the session\'s branch');
  eq(report?.totals?.sessions, 1, 'one session in the totals');
  const none = node(path.join(SCRIPTS, 'usage.mjs'), ['--project', project, '--json', '--since', '2027-01-01'], { cwd: project, env: { ...ENV, CLAUDE_CONFIG_DIR: config } });
  eq(json(none.stdout)?.totals?.sessions, 0, '--since after the session excludes it');
  const one = node(path.join(SCRIPTS, 'usage.mjs'), ['--project', project, '--json', '--session', '1111'], { cwd: project, env: { ...ENV, CLAUDE_CONFIG_DIR: config } });
  eq(json(one.stdout)?.totals?.sessions, 1, '--session selects by prefix');
  for (const bad of [['--bogus'], ['--since', 'not-a-date'], ['--since']]) {
    const stopped = node(path.join(SCRIPTS, 'aep.mjs'), ['usage', '--project', project, ...bad], { cwd: project, env: { ...ENV, CLAUDE_CONFIG_DIR: config } });
    ok(stopped.code === 2 && typeof json(stopped.stdout)?.stop === 'string' && !/at parseArgs|Unhandled|^\s+at /m.test(stopped.stderr), `aep usage ${bad.join(' ')} stops in one line with exit 2`, stopped);
  }
});

section('upgrade', () => {
  // A fresh start keeps the record: 5.8.0 told an agent to delete finished efforts.
  const fresh = read(path.join(SRC, 'skills', 'manage', 'fresh.md')).replace(/\s+/g, ' ');
  ok(/Every finished effort stays/.test(fresh) && /stay as recorded/.test(fresh), 'a fresh start keeps every finished effort, with what it recorded');
  const deletes = fs.readdirSync(path.join(SRC, 'skills'), { recursive: true }).filter((f) => f.endsWith('.md'))
    .filter((f) => /\b(delete|clear|remove) (the |every |all |its |their )?finished efforts?\b(?!['’])|\bfinished efforts?(['’]s? folders?)?,? (are |is )?(deleted|gone|cleared|removed)\b/i.test(read(path.join(SRC, 'skills', f)).replace(/\s+/g, ' ')));
  eq(deletes.join(), '', 'no page tells an agent to delete a finished effort');

  if (spawnSync('git', ['cat-file', '-e', `${OLD_RELEASE}^{commit}`], { cwd: REPO, env: ENV }).status !== 0) {
    ok(false, `the 4.15 fixture needs commit ${OLD_RELEASE} in this clone's history (fetch with --unshallow)`);
    return;
  }
  const old = tempDir('aep-4.15');
  untar(execFileSync('git', ['archive', '--format=tar', OLD_RELEASE, 'src'], { cwd: REPO, env: ENV, maxBuffer: 256 * 1024 * 1024 }), old);
  const repo = makeRepo('upgrade', {
    'package.json': JSON.stringify({ name: 'x', devDependencies: { vitest: '^3.1.0', typescript: '~5.6.2' } }),
    'package-lock.json': '{}', 'tsconfig.json': '{}', 'vitest.config.ts': '',
  });
  const four = node(path.join(old, 'src', 'scripts', 'install.mjs'), ['--into', repo, '--adapters', 'claude']);
  ok(four.code === 0, 'the 4.15 installer runs', four.stderr);
  const aep = path.join(repo, '.aep');
  const seeded = listFiles(path.join(aep, 'references'));
  ok(seeded.length >= 2 && seeded.includes('vitest.md'), `4.15 seeded references (${seeded.join(', ')})`);

  // The repository's own work on top of 4.x.
  fs.appendFileSync(path.join(aep, 'references', 'vitest.md'), '\nWe run vitest with --pool=forks here.\n');
  write(aep, 'rules/house.md', '---\nuse-when: "writing code in this repository"\n---\n\n# House\n\nFollow [[policies/execution]] and [[skills/tdd]]. See `.aep/policies/reporting.md`.\n');
  write(aep, 'skills/implement/our-notes.md', '---\nuse-when: "building in this repository needs its quirks"\n---\n\n# Notes\n');
  write(aep, 'efforts/12-old-thing/spec.md', '---\nstatus: implemented\nlane: full\n---\n\n# Requirements\n\n1. a\n\n# Acceptance Criteria\n\n1. [x] a\n\nSee [[policies/execution]].\n');
  write(aep, 'efforts/12-old-thing/plan.md', '---\nuse-when: "building it"\n---\n\n# Plan\n');
  write(aep, 'efforts/12-old-thing/tickets/01-a.md', '---\nstatus: resolved\nblocked-by: []\n---\n\n# 01\n\n## Acceptance Criteria\n\n- [x] requirement 1\n');
  write(aep, 'position/marker.json', '{}');
  write(aep, 'position/book/design.md', '# How it looks\n');
  write(aep, 'policies/ours.md', '# Ours\n');
  write(repo, '.claude/skills/mine/SKILL.md', '---\nname: mine\ndescription: mine\n---\n\nMy own skill.\n');
  const rulesBefore = read(path.join(aep, 'rules', 'house.md'));

  const up = node(path.join(SCRIPTS, 'install.mjs'), ['--into', repo, '--update', '--adapters', 'claude']);
  ok(up.code === 0, 'the 5.0 update exits 0', up.stderr);
  // What AEP wrote goes. What the repository kept in those folders moves, whole, into this release's.
  ok(!fs.existsSync(path.join(aep, 'position')) && !fs.existsSync(path.join(aep, 'policies')), 'policies/ and position/ are gone');
  const brought = [read(path.join(aep, 'contexts', 'book-design.md')), read(path.join(aep, 'rules', 'ours.md'))];
  ok(/^---\nuse-when: "working on what How it looks covers, kept by an older AEP"\n---\n\n<!-- An older AEP kept this in `position\/book\/design\.md`\. Fit it to templates\/context\.template\.md: [^\n]*-->\n\n# How it looks\n$/.test(brought[0]) && /policies\/ours\.md[^\n]*rule\.template\.md[\s\S]*# Ours\n$/.test(brought[1]), 'and what AEP never wrote is in this release\'s folders, its words whole under a line that says what is left', brought);
  ok(/position\/book\/design\.md -> contexts\/book-design\.md \(git never had it: read it before you commit it\)/.test(up.stdout) && /policies\/ours\.md -> rules\/ours\.md\n/.test(up.stdout) && /Fit each to its template/.test(up.stdout), 'the upgrade says where each went', up.stdout);
  {
    const said = node(path.join(aep, 'scripts', 'aep.mjs'), ['check'], { cwd: repo }).stdout;
    ok(/contexts\/book-design\.md: came from position\/book\/design\.md of an older AEP[^\n]*context\.template\.md/.test(said) && /rules\/ours\.md: came from policies/.test(said), 'check asks for each to be fit to its template', said);
    write(aep, 'position/marker.json', '{}');
    ok(/AEP wrote all of it: delete it/.test(node(path.join(aep, 'scripts', 'aep.mjs'), ['check'], { cwd: repo }).stdout), 'with only the marker in it, it can go');
    // A link is somebody's way to something else: named, never moved, and never called AEP's.
    const far = tempDir('linked');
    write(far, 'book.md', 'x');
    fs.symlinkSync(far, path.join(aep, 'position', 'book'), 'junction');
    const linked = node(path.join(aep, 'scripts', 'aep.mjs'), ['check'], { cwd: repo }).stdout;
    ok(/position\/: holds position\/book, a link/.test(linked) && !/AEP wrote all of it/.test(linked), 'a link in it is named, and nothing says to delete the folder', linked);
    const over = node(path.join(SCRIPTS, 'install.mjs'), ['--into', repo, '--update', '--adapters', 'claude']);
    ok(/position\/book \(it is a link\)/.test(over.stdout) && fs.existsSync(path.join(far, 'book.md')) && fs.existsSync(path.join(aep, 'position', 'book')), 'and the upgrade leaves it and what it leads to', over.stdout);
    fs.unlinkSync(path.join(aep, 'position', 'book'));
    fs.rmSync(path.join(aep, 'position'), { recursive: true });
  }
  for (const retired of ['skills/specify.md', 'skills/implement.md', 'agents/implementer.md', 'templates/ticket.template.md', 'scripts/frontier.mjs']) {
    ok(!fs.existsSync(path.join(aep, ...retired.split('/'))), `retired ${retired} is removed`);
  }
  const remaining = [...listFiles(path.join(aep, 'skills')).map((f) => `skills/${f}`), ...listFiles(path.join(aep, 'agents')).map((f) => `agents/${f}`), ...listFiles(path.join(aep, 'templates')).map((f) => `templates/${f}`)];
  const notShipped = remaining.filter((f) => !fs.existsSync(path.join(SRC, ...f.split('/'))));
  eq(notShipped, ['skills/implement/our-notes.md'], 'only the repository\'s own note is left among AEP\'s directories');
  ok(up.stdout.includes('skills/implement/our-notes.md'), 'the kept note is reported');
  ok(read(path.join(aep, 'protocol.md')) === read(path.join(SRC, 'protocol.md')), 'protocol.md is the 5.0 one');
  eq(listFiles(path.join(aep, 'scripts')), payload.PAYLOAD_SCRIPTS.slice().sort(), 'scripts are exactly the 5.0 runtime scripts');
  eq(listFiles(path.join(aep, 'references')), ['vitest.md'], 'unedited seeded references are removed, the edited one kept');
  for (const name of seeded.filter((f) => f !== 'vitest.md')) ok(up.stdout.includes(name), `the removed reference ${name} is listed`);
  ok(read(path.join(aep, 'rules', 'house.md')) === rulesBefore, 'a repository rule is kept byte for byte');
  ok(fs.existsSync(path.join(aep, 'rules', 'version-control.md')), 'the 4.x version-control rule is kept');
  ok(/house\.md.*\[\[policies\/execution\]\].*\[\[protocol\]\]/.test(up.stdout), 'a link into policies/ is reported with its successor', up.stdout);
  ok(/\[\[skills\/tdd\]\].*\[\[skills\/effort\/verify\]\]/.test(up.stdout), 'a link into a retired skill is reported with its successor');
  ok(/\.aep\/policies\/reporting\.md.*\.aep\/skills\/write\.md/.test(up.stdout), 'a path mention of a retired file is reported');
  ok(['spec.md', 'plan.md', 'tickets/01-a.md'].every((f) => fs.existsSync(path.join(aep, 'efforts', '12-old-thing', ...f.split('/')))), 'the 4.x effort is kept whole, as history');
  ok(!fs.existsSync(path.join(repo, '.claude', 'skills', 'specify')) && fs.existsSync(path.join(repo, '.claude', 'skills', 'effort')), 'claude wrappers are pruned and rewritten');
  ok(!fs.existsSync(path.join(repo, '.claude', 'agents', 'implementer.md')) && fs.existsSync(path.join(repo, '.claude', 'agents', 'scout.md')), 'claude agent wrappers are pruned and rewritten');
  ok(fs.existsSync(path.join(repo, '.claude', 'skills', 'mine', 'SKILL.md')), 'the repository\'s own claude skill is kept');
  ok(/worktrees/.test(read(path.join(aep, '.gitignore'))), '.gitignore is replaced');

  node(path.join(aep, 'scripts', 'index.mjs'), [], { cwd: repo });
  const check = node(path.join(aep, 'scripts', 'aep.mjs'), ['check'], { cwd: repo });
  ok(check.code === 0, 'check passes after the upgrade: the 4.x effort is history, retired links warn', check.stdout);
  ok(/warning/i.test(check.stdout) && /policies\/execution/.test(check.stdout), 'links into retired paths are warnings', check.stdout);
  {
    // A stopped effort is settled history, like an implemented one: its links stay quiet.
    const oldSpec = path.join(aep, 'efforts', '12-old-thing', 'spec.md');
    const before = read(oldSpec);
    fs.writeFileSync(oldSpec, `${before}\n# Needs you\n\n- stopped: abandoned at the upgrade\n`);
    const quiet = node(path.join(aep, 'scripts', 'aep.mjs'), ['check'], { cwd: repo });
    ok(quiet.code === 0 && !/12-old-thing/.test(quiet.stdout), 'a stopped effort\'s retired links do not warn', quiet.stdout);
    fs.writeFileSync(oldSpec, before);
  }

  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'upgrade');
  const again = node(path.join(SCRIPTS, 'install.mjs'), ['--into', repo, '--update', '--adapters', 'claude']);
  node(path.join(aep, 'scripts', 'index.mjs'), [], { cwd: repo });
  ok(again.code === 0 && git(repo, 'status', '--porcelain') === '', 'a second update changes nothing', git(repo, 'status', '--porcelain'));
});

// What an older release's folders held: brought over whole from the tree and from
// the main checkout, and the originals gone only once their copies have merged.
section('carry', async () => {
  const { carryRetired, carriedNotes, clearCarried, homeOf, missing } = await import(pathToFileURL(path.join(SCRIPTS, 'carry.mjs')).href);
  eq([homeOf('position/a/b c.md'), homeOf('modes/x.md'), homeOf('tools/gh.md'), homeOf('position/gh.md', { version: '1', source: '--help' }), homeOf('position/shot.png')], ['contexts/a-b c.md', 'rules/x.md', 'references/gh.md', 'references/gh.md', 'contexts/shot.png'], 'each has a place in this release');

  const repo = installedRepo('carry');
  const aep = aepIn(repo);
  const main = path.join(repo, '.aep');
  // As 4.x left it: position/ out of git.
  const ignore = read(path.join(main, '.gitignore'));
  write(main, '.gitignore', `position/\n${ignore}`);
  write(main, 'policies/house.md', '# House\n\nTabs.\n');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'as 4.x');
  const png = Buffer.from([137, 80, 78, 71, 0, 255]);
  write(main, 'position/marker.json', '{}');
  write(main, 'position/book/design.md', '# How "it" looks\r\n\r\nBlue, since red is an error.\r\n');
  write(main, 'position/own.md', '---\nuse-when: "drawing the map of the product"\npaths: [src/**]\n---\n\n# Map\n');
  write(main, 'position/plain.md', '---\npaths: [src/**]\n---\n# Plain\n');
  write(main, 'position/repository.md', '# Another repository page\n');
  write(main, 'position/private.md', '# A password\n');
  write(main, 'position/mine.local.md', '# Mine\n');
  write(main, 'position/draft[1].md', '# A draft\n');
  write(main, 'position/costs.md', '---\npaths: [src/**]\n---\n\n# Costs $\' now $& x\n');
  fs.writeFileSync(path.join(main, 'position', 'old.md'), Buffer.from([35, 32, 233, 10]));
  fs.writeFileSync(path.join(main, 'position', 'shot.png'), png);
  write(main, 'contexts/repository.md', '---\nuse-when: "working anywhere in this repository"\n---\n\n# Repository\n');
  git(repo, 'add', '-A');
  // Pages of the same name, there once and there still: neither is a copy that merged.
  write(main, 'contexts/private.md', '---\nuse-when: "working on what was here before"\n---\n\n# Before\n');
  write(main, 'contexts/draft1.md', '---\nuse-when: "working on the first draft"\n---\n\n# Draft\n');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'a page');
  git(repo, 'rm', '-q', '.aep/contexts/private.md');
  git(repo, 'commit', '-q', '-m', 'and gone');
  draft(repo, 'up', ['it works'], 'time: "1h (one file)"\n');
  const { surface } = aep(repo, 'open', 'up').out;
  const there = path.join(surface, '.aep');
  const before = listFiles(path.join(main, 'position'));
  const update = (...more) => node(path.join(SCRIPTS, 'install.mjs'), ['--into', surface, '--update', ...more]);

  const dry = update('--dry-run');
  ok(dry.code === 0 && /position\/book\/design\.md -> contexts\/book-design\.md/.test(dry.stdout) && !fs.existsSync(path.join(there, 'contexts', 'book-design.md')) && !carriedNotes(main).length, 'a dry run says it and writes nothing', dry.stdout);
  const up = update();
  eq([up.code, listFiles(path.join(main, 'position')), fs.existsSync(path.join(there, 'policies'))], [0, before, false], 'the main checkout\'s originals stay until the merge, and the tree\'s own file moves', up.stderr);
  const page = (rel) => read(path.join(there, ...rel.split('/')));
  ok(page('contexts/book-design.md').endsWith('# How "it" looks\r\n\r\nBlue, since red is an error.\r\n') && /^---\r\nuse-when: "working on what How it looks covers[^\n]*"\r\n---\r\n/.test(page('contexts/book-design.md')), 'its words and line endings are whole', page('contexts/book-design.md'));
  ok(/^---\nuse-when: "drawing the map of the product"\npaths: \[src\/\*\*\]\n---\n\n<!-- An older/.test(page('contexts/own.md')) && /^---\nuse-when: "working on what Plain covers[^\n]*"\npaths: \[src\/\*\*\]\n---\n/.test(page('contexts/plain.md')), 'a page keeps the frontmatter it had, and gets a use-when only where it had none', [page('contexts/own.md'), page('contexts/plain.md')]);
  ok(/# Repository\n$/.test(page('contexts/repository.md')) && /# Another repository page\n$/.test(page('contexts/repository-2.md')), 'a name that is taken is never written over');
  ok(fs.readFileSync(path.join(there, 'contexts', 'shot.png')).equals(png), 'a file that is no page comes byte for byte');
  ok(/mine\.local\.md \(git ignores contexts\/mine\.local\.md\)/.test(up.stdout) && !fs.existsSync(path.join(there, 'contexts', 'mine.local.md')), 'what git would ignore there is named and left', up.stdout);
  node(path.join(there, 'scripts', 'index.mjs'), [], { cwd: surface });
  const check = node(path.join(there, 'scripts', 'aep.mjs'), ['check'], { cwd: surface });
  ok(/failures \(1\):\n  contexts\/old\.md: no frontmatter/.test(check.stdout) && /old\.md -> contexts\/old\.md[^\n]*not UTF-8 text/.test(up.stdout), 'check fails on none but the one that is not UTF-8, which the upgrade named', [check.stdout, up.stdout]);
  ok(/^---\nuse-when: "working on what Costs \$' now \$& x covers, kept by an older AEP"\npaths: \[src\/\*\*\]\n---\n/.test(page('contexts/costs.md')), 'a heading with any sign in it stands in the use-when as it is', page('contexts/costs.md'));

  // Fit to its template and moved on: a second run brings nothing back. Two are held back from the commit.
  const held = ['contexts/private.md', 'contexts/draft[1].md'];
  const tidy = () => { node(path.join(there, 'scripts', 'index.mjs'), [], { cwd: surface }); git(surface, 'add', '-A', '--', '.', ...held.map((rel) => `:(exclude,literal).aep/${rel}`)); git(surface, 'commit', '-q', '-m', 'work'); };
  tidy();
  fs.writeFileSync(path.join(there, 'contexts', 'book-design.md'), '---\nuse-when: "drawing anything a person sees"\n---\n\n# Design\n\nBlue, since red is an error.\n');
  fs.rmSync(path.join(there, 'contexts', 'plain.md'));
  tick(path.join(there, 'efforts', '1-up', 'spec.md'));
  tidy();
  const state = () => [git(surface, 'status', '--porcelain'), carriedNotes(main)];
  const was = state();
  eq([update().code, state()], [0, was], 'run again it changes nothing');
  for (const rel of held) fs.rmSync(path.join(there, ...rel.split('/')));
  const late = aep(surface, 'upgrade', '--json').out;
  ok(late.items.some((item) => /3 files of yours are in a folder/.test(item.what) && ['draft[1]', 'mine.local', 'private'].every((name) => item.files.some((file) => file.endsWith(`${name}.md`)))), 'a copy thrown away before its commit is on the list again', late.items);

  // Merged: what was committed goes, what was held back or changed stays.
  write(main, 'position/own.md', '# Map, drawn again\n');
  git(repo, 'merge', '-q', '--squash', '1-up');
  git(repo, 'commit', '-q', '-m', 'upgrade (#1)');
  const closed = aep(repo, 'close', '1-up');
  eq(listFiles(path.join(main, 'position')), ['draft[1].md', 'marker.json', 'mine.local.md', 'own.md', 'plain.md', 'private.md'], 'the originals whose pages merged are gone, and no other', closed);
  ok(/now in this release's structure: position\/book\/design\.md, position\/costs\.md, position\/old\.md, position\/repository\.md, position\/shot\.png/.test(closed.out.summary) && /position\/own\.md \(it changed since it was copied\)/.test(closed.out.summary) && ['plain', 'private', 'draft\\[1\\]'].every((name) => new RegExp(`position/${name}\\.md \\(its words are not in contexts/${name}\\.md as it merged: remove it by hand where another page has them`).test(closed.out.summary)), 'and close says which stayed and why', closed);
  ok(!carriedNotes(main).length && !fs.existsSync(path.join(main, 'scratch', 'carried.json')), 'nothing waits any more');
  for (const name of ['draft[1].md', 'mine.local.md', 'own.md', 'plain.md', 'private.md']) fs.rmSync(path.join(main, 'position', name));
  const last = aep(repo, 'close', '1-up');
  ok(!fs.existsSync(path.join(main, 'position')), 'and with only AEP\'s marker in it the folder goes', [last, read(path.join(main, '.gitignore'))]);

  // Dropped before its merge, an upgrade has lost nothing, and the next one brings it again.
  write(main, 'position/late.md', '# Late\n');
  draft(repo, 'again', ['it works'], 'time: "1h (one file)"\n');
  const second = aep(repo, 'open', 'again').out.surface;
  const bring = (into) => carryRetired(path.join(into, '.aep'), { main });
  eq([bring(second).carried.length, bring(second).carried.length], [1, 0], 'one surface takes it once');
  aep(repo, 'close', 'again', '--stop', 'not now');
  ok(fs.existsSync(path.join(main, 'position', 'late.md')), 'a stopped effort takes no original');
  draft(repo, 'third', ['it works'], 'time: "1h (one file)"\n');
  const third = aep(repo, 'open', 'third').out.surface;
  eq([bring(third).carried.map((one) => one.to), carriedNotes(main).length], [['contexts/late.md'], 2], 'and another surface takes it anew');
  eq([bring(second).carried.length, bring(third).carried.length], [0, 0], 'neither undoes the other');

  // Started again under the same name, it brings it again: what the first copied is gone with it.
  git(repo, 'worktree', 'remove', '--force', second);
  git(repo, 'branch', '-D', '2-again');
  git(repo, 'worktree', 'add', '-q', '-b', '2-again', second);
  eq(bring(second).carried.map((one) => one.to), ['contexts/late.md'], 'a branch made anew in the same place has none of it');

  // Another effort merged from the worktree that carried it takes nothing.
  git(third, 'add', '-A');
  git(third, 'commit', '-q', '-m', 'carried');
  git(third, 'switch', '-q', '-c', '9-other', 'main');
  write(third, '.aep/efforts/9-other/spec.md', '---\nstatus: implemented\ntitle: Other\n---\n\n# Checks\n\n- [x] it works: yes\n');
  git(third, 'add', '-A');
  git(third, 'commit', '-q', '-m', 'other');
  git(repo, 'merge', '-q', '--no-ff', '-m', 'other', '9-other');
  const other = aep(repo, 'close', '9-other');
  ok(other.out.closed === 'merged' && fs.existsSync(path.join(main, 'position', 'late.md')) && carriedNotes(main).length === 2, 'a merge takes only what its own branch carried', other);

  // A page of the same name about something else is never taken for the copy.
  const merge = (branch) => { git(repo, 'merge', '-q', '--squash', branch); git(repo, 'commit', '-q', '-m', branch); };
  const stranger = (at) => write(at, '.aep/contexts/late.md', '---\nuse-when: "working on the screens people see"\n---\n\n# Screens\n\nEvery screen has one heading, since readers scan.\n');
  const effort = (name, build) => {
    const at = path.join(repo, '.aep', 'worktrees', name);
    git(repo, 'worktree', 'add', '-q', '-b', name, at, 'main');
    write(at, `.aep/efforts/${name}/spec.md`, '---\nstatus: implemented\ntitle: One\n---\n\n# Checks\n\n- [x] it works: yes\n');
    git(at, 'add', '-A');
    git(at, 'commit', '-q', '-m', name);
    build(at);
    git(at, 'add', '-A');
    git(at, 'commit', '-q', '--allow-empty', '-m', 'work');
    return at;
  };
  fs.rmSync(path.join(main, 'scratch', 'carried.json'));
  effort('20-gone', bring);
  git(repo, 'worktree', 'remove', '--force', path.join(repo, '.aep', 'worktrees', '20-gone'));
  git(repo, 'branch', '-D', '20-gone');
  const back = effort('21-held', (at) => { bring(at); fs.rmSync(path.join(at, '.aep', 'contexts', 'late.md')); });
  effort('22-screens', stranger);
  merge('22-screens');
  aep(repo, 'close', '22-screens');
  ok(fs.existsSync(path.join(main, 'position', 'late.md')), 'not once the branch that copied it is gone');
  git(back, 'merge', '-q', '--no-edit', 'main');
  merge('21-held');
  const kept = aep(repo, 'close', '21-held');
  ok(fs.existsSync(path.join(main, 'position', 'late.md')) && /position\/late\.md \(its words are not in/.test(kept.out.summary), 'nor where the base brought it into the branch that held the copy back', kept);
  const text = (words) => Buffer.from(words, 'utf8');
  const plan = 'Ship every release on Friday morning, because support is staffed then and customers answer quickly.';
  const lines = (page, original) => missing(text(page), text(original));
  eq([lines('Releases ship on Friday morning: support is staffed then, and customers answer.', plan), lines('Every screen has one heading, because readers scan.', plan), lines('# A', '# B')], [[], [1], [1]], 'a page rewritten still says it, and another does not');
  eq([missing(Buffer.from([0, 1]), Buffer.from([0, 1])), missing(Buffer.from([0, 1]), Buffer.from([0, 2]))], [[], null], 'what is not text is compared byte for byte');
  const deploy = `---\npaths: [src/**]\n---\n\n# Deploying\n\n${plan}\n\nA release that fails is rolled back first and studied after, since customers wait.\n\n## Staging\n\nSign in as deployer with passphrase maple-orbit-4417. The vendor contact is on extension 2290.\n`;
  const open = deploy.split('\n## Staging')[0];
  eq([lines(deploy.replace('# Deploying', '# How we deploy'), deploy), lines(open, deploy), lines(`${open}\nSign in as deployer with the passphrase; the vendor contact is on extension 2290.\n`, deploy)], [[], [13], [13]], 'a section left out as private is missing, however much of the page is there, and so is one secret in it');

  // A folder that is a link itself leads to somebody's files.
  const far = tempDir('far');
  write(far, 'notes.md', '# Far\n');
  write(far, 'marker.json', '{}');
  write(far, 'execution.md', 'theirs\n');
  const linked = installedRepo('carry-linked');
  for (const dir of ['position', 'policies']) fs.symlinkSync(far, path.join(linked, '.aep', dir), 'junction');
  const over = node(path.join(SCRIPTS, 'install.mjs'), ['--into', linked, '--update']);
  clearCarried(path.join(linked, '.aep'));
  eq([over.code, listFiles(far), /position \(it is a link\)/.test(over.stdout)], [0, ['execution.md', 'marker.json', 'notes.md'], true], 'it is named, and nothing behind it is touched');
  ok(/position\/: holds position, a link/.test(node(path.join(linked, '.aep', 'scripts', 'aep.mjs'), ['check'], { cwd: linked }).stdout), 'and check names it too');
});

// A 5.3 repository with efforts in flight, upgraded to this release: what an
// open effort holds (its spec, worktree, branch and committed work) survives,
// and the upgraded scripts carry on with it.
section('leftovers', async () => {
  // `aep upgrade`: what an older release left, whichever upgrade left it, in one
  // numbered list that changes nothing, each item gone once it is settled.
  const left = await import(pathToFileURL(path.join(SCRIPTS, 'upgrade.mjs')).href);
  const home = tempDir('leftovers-home');
  const saved = { AEP_HOME: process.env.AEP_HOME, HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE };
  const repo = installedRepo('leftovers', { 'src/old.ts': 'a\n', 'src/kept.ts': 'b\n' });
  const aepDir = path.join(repo, '.aep');
  const clean = (text) => write(repo, '.aep/settings.md', text);
  const commit = (message) => { git(repo, 'add', '-A'); git(repo, 'commit', '-q', '-m', message); };
  Object.assign(process.env, { AEP_HOME: path.join(home, '.aep'), HOME: home, USERPROFILE: home });
  try {
    write(home, '.aep/settings.md', ROSTER_542);
    clean('---\nquick: node check.mjs\ngate: node check.mjs\nlong: ""\n---\n\n# Settings\n');
    write(repo, '.aep/product.md', '---\nuse-when: "deciding what the product is"\n---\n\n# Product\n\nA fixture.\n');
    fs.rmSync(path.join(repo, 'src', 'old.ts'));
    write(repo, 'AGENTS.md', read(path.join(repo, 'AGENTS.md')).replace(/^_.*(?:\n(?!\n).*)*/gm, 'A fixture; `node check.mjs` checks it.'));
    commit('settle');
    const base = left.survey(aepDir);
    eq(base.items.map((item) => item.what), [], 'a repository in this release\'s shape has nothing on the list');
    ok(/^nothing is left from an older release$/.test(base.summary), 'and the run says so', base.summary);

    // A file of the repository's in a folder of 4.x, which only the main checkout has.
    const elsewhere = tempDir('leftovers-main');
    write(elsewhere, '.aep/position/book.md', 'x');
    write(elsewhere, '.aep/position/marker.json', '{}');
    const theirs = () => left.survey(aepDir, { at: elsewhere }).items.filter((item) => /ha(?:s|ve) no use for/.test(item.what));
    const [found1] = theirs();
    ok(theirs().length === 1 && /1 file of yours is in a folder/.test(found1.what) && found1.files.join() === path.join(elsewhere, '.aep', 'position', 'book.md') && /install\.mjs --update brings each/.test(found1.how), 'a file of theirs in a retired folder is on the list, with what brings it over', found1);
    write(elsewhere, '.aep/scratch/carried.json', JSON.stringify([{ from: 'position/book.md', sha256: 'x', to: 'product.md', head: git(repo, 'rev-parse', 'HEAD'), branch: 'b', surface: repo }]));
    eq(theirs(), [], 'and is not once an upgrade copied it');
    // A page with the shape of a 4.x template, whatever it says.
    write(repo, '.aep/rules/house.md', '---\nuse-when: "writing code in this repository"\n---\n\n# Rule \u2014 house\n\nTabs, since the linter counts them.\n');
    write(repo, '.aep/contexts/area.md', '---\nuse-when: "working on the area"\nowner: x\n---\n\n# Area\n\n## What this area is\n\nOne.\n');
    write(repo, '.aep/references/tool.md', '---\nuse-when: "running the tool here"\nversion: 1.0.0\nsource: --help\n---\n\n# Tool\n\n## Purpose\n\n## Commands\n\n```\n## Never run\n```\n');
    commit('older shapes');
    const shapes = left.survey(aepDir).items;
    eq(shapes.map((item) => item.what), ['.aep/contexts/area.md has an older release\'s shape: the section What this area is, the field owner', '.aep/rules/house.md has an older release\'s shape: the title "# Rule \u2014 house"'], 'a page of theirs in an older shape is on the list, and two of a template\'s sections are not enough to say so');
    ok(/templates\/rule\.template\.md, with everything it asks for or says, and why/.test(shapes[1].how), 'to be written again with its intent kept', shapes[1].how);
    for (const rel of ['rules/house.md', 'contexts/area.md', 'references/tool.md']) fs.rmSync(path.join(aepDir, ...rel.split('/')));
    commit('and written again');
    // A path written from a subfolder is there while a file by it is.
    fs.mkdirSync(path.join(repo, 'src', 'lib'), { recursive: true });
    write(repo, 'app/src/old.ts', 'a\n');
    write(repo, '.aep/contexts/app.md', '---\nuse-when: "working on the app"\n---\n\n# App\n\nIt starts at `src/old.ts`.\n');
    commit('a part of its own');
    eq(left.survey(aepDir).items.map((item) => item.what), [], 'a path a page writes from a subfolder is not called gone');
    fs.rmSync(path.join(repo, 'app'), { recursive: true });
    commit('and gone');
    ok(left.survey(aepDir).items.some((item) => /app\.md names src\/old\.ts, which is gone/.test(item.what)), 'and is once no file by it is there');
    fs.rmSync(path.join(repo, '.aep', 'contexts', 'app.md'));
    commit('settle again');

    // One of each kind, as an older release or a busy year would leave them.
    write(repo, '.aep/settings.md', '---\ntracker: none\n---\n\n# Settings\n');
    write(repo, 'CLAUDE.md', '# Checks\n\nRun the checks.\n');
    write(repo, '.aep/rules/version-control.md', '---\nuse-when: "committing"\nbase: main\n---\n\n# Version control\n');
    write(repo, '.aep/contexts/area.md', '---\nuse-when: "working on the area"\npaths:\n  - src/kept.ts\n---\n\n# Area\n\nStart at `src/old.ts`, then `src/kept.ts`. Plan with /aep:specify. Mine go in `~/.aep/profile.md`.\n');
    write(repo, '.aep/references/tool.md', '---\nuse-when: "using the tool"\nversion: "1.0"\nsource: https://example.com\n---\n\n# Tool\n\nSee [[skills/tdd]].\n');
    fs.rmSync(path.join(repo, '.aep', 'product.md'));
    write(repo, '.aep/visions/done.md', '---\nuse-when: "never"\nstatus: done\n---\n\n# Done\n\nIt was `src/old.ts`.\n');
    write(repo, '.github/pull_request_template.md', '## What changed\n\n## \u{1F64B} Needs you\n\n<details><summary>AEP</summary>\n\n</details>\n');
    commit('older');
    for (let n = 0; n < 10; n += 1) { fs.appendFileSync(path.join(repo, 'src', 'kept.ts'), `${n}\n`); commit(`work ${n}`); }
    const name = path.basename(repo);
    write(home, '.aep/settings.md', `---\ncap: { level: high }\n---\n\n- 2026-12-15: ${name}: the board is on hold.\n- 2026-12-15: Plain words about ${name} come late.\n`);
    write(home, '.claude/CLAUDE.md', '# Mine\r\n\r\nKeep commits small.\r\n\r\nPreferences go in `~/.aep/profile.md`.\r\n\r\nAfter a merge run claude plugin marketplace update aep-marketplace.\r\n');
    write(home, '.codex/AGENTS.md', '# Mine too\n');
    write(repo, 'AGENTS.md', '# This repository\n\n_Replace this line with what this repository is and who it is for._\n\n## Start here\n\nRead `.aep/protocol.md`.\n\nIt is the bootstrap: the primitives, where state lives, how to discover what is\nrelevant, the workflow, and the invariants that hold on every turn. Everything\nelse loads when its `use-when` fires \u2014 nothing here needs to list it.\n\nNothing about the protocol is restated in this file. A summary in an entrypoint\nis a second home for the rules, and it is the copy that drifts.\n\n## Ours\n\nThese words are ours.\n');
    const fold = contract.renderFold({ effort: '1-a', checks: '0/1', decisions: 0 });
    const body = (text) => `${text}\n\n${fold}\n`;
    const before = listFiles(repo, (file) => !file.startsWith('.git/')).map((file) => [file, fs.readFileSync(path.join(repo, ...file.split('/')), 'utf8')]);
    const options = {
      efforts: [{ effort: '1-a', title: null }, { effort: '2-b', title: 'Named' }],
      visions: [{ slug: 'v1', title: 'First' }],
      bodies: { items: [
        { number: 7, kind: 'pr', title: 'old marker', action: 'rewrite', before: '<!-- -->', text: 'Words only.\n\n<!--\neffort: .aep/efforts/1-a/\n-->\n' },
        { number: 8, kind: 'pr', title: 'fold behind', action: 'rewrite', before: 'x', text: body('## \u{1F3AF} Outcome\n\nGood.') },
        { number: 9, kind: 'issue', title: 'old sign', action: 'unchanged', text: body('## \u{1F3AF} Outcome\n\nGood.\n\n## \u{1F64B} Needs you\n\nx') },
        { number: 10, kind: 'pr', title: 'a person\'s', action: 'skipped', text: 'Mine.' },
      ] },
      from: SRC,
      labels: null,
    };
    const run = left.survey(aepDir, options);
    const has = (pattern, label) => ok(run.items.some((item) => pattern.test(item.what)), label, run.text);
    has(/rules\/version-control\.md still holds settings/, 'settings left in a rule are listed');
    has(/^no gate: is set/, 'a repository with no gate is offered one');
    has(/no \.aep\/product\.md/, 'a missing product page is listed');
    has(/contexts\/area\.md names src\/old\.ts, which is gone; names \/aep:specify, which is now \/aep:effort; says ~\/\.aep\/profile\.md/, 'a context names each thing in it that is gone, on one item');
    has(/references\/tool\.md .*skills\/tdd/, 'what aep check says about a reference is on its item');
    ok(!/visions\/done/.test(run.text), 'a finished vision is history and is not listed', run.text);
    has(/^1-a has no title:/, 'an open effort with no title is listed, one that has it is not');
    has(/pull_request_template\.md has an older release's sections/, 'the pull request template AEP wrote is listed');
    has(/pull request #7 \(old marker\) has an older AEP section/, 'a body with an older AEP section is listed');
    has(/pull request #7 \(old marker\) is written in an older style/, 'and so is its older style');
    has(/issue #9 \(old sign\) is written in an older style/, 'a body with the old sign for what needs you is listed');
    ok(!/#8|#10/.test(run.text), 'a fold whose values alone are behind, and a body AEP did not write, are not', run.text);
    has(/no model roster/, 'a missing roster is listed');
    has(/^1 preference in ~\/\.aep\/settings\.md is about this project alone/, 'a preference that starts with this project\'s name is listed, one that only mentions it is not');
    has(/^~\/\.claude\/CLAUDE\.md says profile\.md, which is now settings\.md/, 'a global file with an old name is listed, with why');
    ok(run.look.some((line) => /^~\/\.claude\/CLAUDE\.md, line 7: may repeat what AEP carries now \(shipping a change to AEP\); those lines are yours to judge$/.test(line)), 'a line of it that may repeat AEP is named, unnumbered', run.look);
    has(/^~\/\.codex\/AGENTS\.md does not say where your preferences are/, 'a global file of a runtime with no hook is offered a pointer to them');
    has(/^AGENTS\.md has the words of an older release's template, and lacks what CLAUDE\.md says/, 'an AGENTS.md with an older template\'s words is listed, with the CLAUDE.md whose words move into it');
    has(/^AGENTS\.md still has the blanks/, 'and one whose blanks nobody filled');
    const of = (pattern) => run.items.find((item) => pattern.test(item.what))?.diff ?? [];
    eq([of(/^AGENTS\.md has/).slice(-10), of(/^~\/\.claude/).filter((line) => /^[-+]./.test(line))], [[' These words are ours.', '+', '+## Checks', '+', '+Run the checks.', '', 'CLAUDE.md, removed:', '-# Checks', '-', '-Run the checks.'], ['-Preferences go in `~/.aep/profile.md`.', '+Preferences go in `~/.aep/settings.md`.']], 'each file that is a person\'s shows its old and new lines');
    ok(of(/^AGENTS\.md has/).includes('-Nothing about the protocol is restated in this file. A summary in an entrypoint') && of(/^AGENTS\.md has/).includes('+Read `.aep/protocol.md`: the rules, who decides what, the loop, and where') && !of(/^AGENTS\.md has/).some((line) => /^-.*ours/.test(line)) && run.text.includes('       -Nothing about the protocol'), 'the older template\'s words change, and the repository\'s own stay', of(/^AGENTS\.md has/));
    ok(run.look.some((line) => /contexts\/area\.md \(10 commits\)/.test(line)), 'a context whose code moved on is named to reread, unnumbered', run.look);
    eq(run.items.map((item) => item.n), run.items.map((_, at) => at + 1), 'the items are numbered from 1');
    ok(run.items.every((item) => item.how && run.text.includes(`${item.n}. ${item.what}`)) && /In the repository:[\s\S]*On the forge:[\s\S]*On your machine/.test(run.text), 'each item says how to update it, grouped by where it is', run.text);
    ok(/nothing changed yet: the human says which/.test(run.summary), 'the summary says nothing changed', run.summary);
    eq(left.survey(aepDir, options).text, run.text, 'a second run says the same');
    eq(listFiles(repo, (file) => !file.startsWith('.git/')).map((file) => [file, fs.readFileSync(path.join(repo, ...file.split('/')), 'utf8')]), before, 'and neither changed a file');
    const unread = left.survey(aepDir, { bodies: { why: 'gh is not installed' } });
    ok(/Not looked at:\n {2}- open pull request and issue bodies: gh is not installed/.test(unread.text), 'what could not be read is named', unread.text);

    // Settling one item takes it, and only it, off the list.
    write(repo, '.aep/product.md', '---\nuse-when: "deciding what to build"\n---\n\n# Product\n\nTabs.\n');
    const fewer = left.survey(aepDir, options);
    eq(fewer.items.map((item) => item.what), run.items.map((item) => item.what).filter((what) => !/product\.md/.test(what)), 'a settled item is gone, and the rest stay');
    const env = { ...ENV, AEP_HOME: path.join(home, '.aep'), HOME: home, USERPROFILE: home };
    const apply = (...names) => node(path.join(aepDir, 'scripts', 'aep.mjs'), ['upgrade', '--apply', ...names], { cwd: repo, env });
    const shown = (pattern) => /--apply "([^"]+)"/.exec(run.items.find((item) => pattern.test(item.what)).how)[1];
    const [entryName, claudeName] = [shown(/^AGENTS\.md has/), shown(/^~\/\.claude/)];
    ok(/^AGENTS\.md@[0-9a-f]{7}$/.test(entryName) && /^~\/\.claude\/CLAUDE\.md@[0-9a-f]{7}$/.test(claudeName), 'each change has a name of its own, quoted so a shell leaves it alone', [entryName, claudeName]);
    const refused = [apply(), apply('CLAUDE.md,AGENTS.md'), apply('AGENTS.md'), apply(`${entryName},~/.claude/CLAUDE.md@0000000`)];
    ok(refused.every((result) => result.code === 1 && /nothing was written/.test(result.stdout)) && /ours/.test(read(path.join(repo, 'AGENTS.md'))) && /bootstrap/.test(read(path.join(repo, 'AGENTS.md'))), 'a bare --apply, a file with no change, one without its change\'s name and one whose change moved on write nothing', refused.map((result) => result.stdout));
    ok(apply(`${entryName},${path.join(home, '.claude', 'CLAUDE.md')}${claudeName.slice(claudeName.indexOf('@'))}`).code === 0, 'an accepted file is written, by the name shown or the path a shell made of it');
    eq(fs.readFileSync(path.join(home, '.claude', 'CLAUDE.md'), 'utf8'), '# Mine\r\n\r\nKeep commits small.\r\n\r\nPreferences go in `~/.aep/settings.md`.\r\n\r\nAfter a merge run claude plugin marketplace update aep-marketplace.\r\n', 'as the diff showed it, its line endings kept');
    ok(/Read `\.aep\/protocol\.md`: the rules/.test(read(path.join(repo, 'AGENTS.md'))) && /These words are ours\.\n\n## Checks\n\nRun the checks\.\n$/.test(read(path.join(repo, 'AGENTS.md'))) && !/bootstrap|second home/.test(read(path.join(repo, 'AGENTS.md'))), 'the repository\'s own words are kept, those of its CLAUDE.md among them');
    ok(!fs.existsSync(path.join(repo, 'CLAUDE.md')), 'and that file is gone in the same accepted change');
    eq(read(path.join(home, '.codex', 'AGENTS.md')), '# Mine too\n', 'and one not accepted is left');
    ok(apply(entryName).code === 1, 'a second --apply finds no new text');

    // What is a person's stays, however close to AEP's words it comes.
    const global = (text) => { write(home, '.claude/CLAUDE.md', text); return left.survey(aepDir); };
    const changed = (result) => result.items.find((item) => /^~\/\.claude/.test(item.what));
    const mine = [
      '- Never force push, and offer /aep:install once.', '**A project\'s own instructions outrank this file.** Never force push to main.', 'offer /aep:install once. never force push to main.',
      '- Never run /aep:manage without asking me first.', '- Never let a sub-agent run on Opus on the payroll repo.', '| command | when |\n| --- | --- |\n| /aep:manage | weekly |\n| make deploy | only after asking Sara |',
      'Never force push to main\nOffer /aep:install once', '    claude plugin update aep@aep-marketplace\n    make deploy', '```\nmake deploy && claude plugin update aep@aep-marketplace\n```',
      '- Every sub-agent runs on Opus:\n  - but in Worldline, two at a time', '<!-- offer /aep:install once\n\nold notes -->',
    ];
    for (const text of mine) {
      const result = global(`# Global\n\n${text}`);
      ok(!changed(result) && result.look.some((line) => line.startsWith('~/.claude/CLAUDE.md, line')), `a global file's own words are named and never offered to go: ${text.slice(0, 50)}`, result.text);
    }
    const entry = read(path.join(repo, 'AGENTS.md'));
    write(repo, 'AGENTS.md', '# Ours\n\nA shop for tea.\n\n## Start here\n\nRead `.aep/protocol.md`. It is the bootstrap, and Sara owns it: never edit it.\nElse it loads when its `use-when` fires.\n');
    eq(left.survey(aepDir).items.filter((item) => /^AGENTS\.md/.test(item.what)), [], 'an older template\'s words a person changed are theirs');
    write(repo, 'AGENTS.md', entry);
    let seen;
    seen = global('# Mine\n\nMy site has a `profile.md` page.\n');
    eq(changed(seen), undefined, 'a profile.md that is not AEP\'s is left alone');
    write(home, '.claude/CLAUDE.md', Buffer.from('# Mine\r\nOffer /aep:install once.\n'));
    ok(left.survey(aepDir).unseen.some((line) => /CLAUDE\.md: it mixes two kinds of line endings/.test(line)), 'a file that cannot be written back byte for byte is named as not looked at');

    // A CLAUDE.md that says nothing more than AGENTS.md can go, while nothing else hides AGENTS.md.
    const spare = (more = {}) => left.survey(aepDir, more).items.filter((item) => /says nothing AGENTS\.md does not/.test(item.what)).map((item) => item.what.split(' ')[0]);
    eq(spare(), [], 'a repository with no CLAUDE.md is offered nothing about one');
    for (const [rel, text] of [['CLAUDE.md', '@AGENTS.md\n'], ['CLAUDE.md', '\uFEFF@./AGENTS.md\r\n'], ['.claude/CLAUDE.md', '@../AGENTS.md\n']]) {
      write(repo, rel, text);
      eq(spare(), [rel], `a ${rel} that is only the import is offered to go`);
      fs.rmSync(path.join(repo, ...rel.split('/')));
    }
    write(repo, 'CLAUDE.md', '@AGENTS.md\n\nUse the tabs.\n');
    eq(spare(), [], 'one with a word of its own is not');
    ok(left.survey(aepDir).items.some((item) => /^AGENTS\.md lacks what CLAUDE\.md says/.test(item.what) && item.diff.includes('+Use the tabs.') && item.diff.includes('-@AGENTS.md') && !item.diff.includes('+@AGENTS.md')), 'its words move into AGENTS.md instead, the import left behind');
    write(repo, 'CLAUDE.md', '## Start here\n\nRead **`AGENTS.md`** in this directory. It is this repository\'s entrypoint,\nand it is not specific to any one runtime.\n');
    eq(spare(), ['CLAUDE.md'], 'the pointer AEP wrote before 5.7 is offered to go');
    const removal = left.survey(aepDir).items.find((item) => item.file === 'CLAUDE.md');
    ok(removal.diff[0] === 'CLAUDE.md, removed:' && removal.diff.length === 5, 'with every line of it shown', removal.diff);
    const removed = /--apply "([^"]+)"/.exec(removal.how)[1];
    ok(apply(removed).code === 0 && !fs.existsSync(path.join(repo, 'CLAUDE.md')), 'and goes once accepted');
    ok(apply(removed).code === 1, 'a second run finds nothing to remove');

    // Words that move keep their headings, and nothing goes that was not read.
    const agentsNow = read(path.join(repo, 'AGENTS.md'));
    const moving = (agents, text, rel = 'CLAUDE.md') => {
      write(repo, 'AGENTS.md', agents);
      write(repo, rel, text);
      const result = left.survey(aepDir);
      const item = result.items.find((one) => /--apply "/.test(one.how) && one.file === 'AGENTS.md');
      const own = result.items.find((one) => one.file === rel && /--apply "/.test(one.how));
      if (item) apply(/--apply "([^"]+)"/.exec(item.how)[1]);
      const after = [read(path.join(repo, 'AGENTS.md')), fs.existsSync(path.join(repo, ...rel.split('/')))];
      fs.rmSync(path.join(repo, ...rel.split('/')), { force: true });
      return { after, own, look: result.look.join('\n') };
    };
    const START_HERE = '# Site\n\nA site.\n\n## Start here\n\nRead `.aep/protocol.md`.\n';
    eq(moving(`${START_HERE}\n## Never\n\n- skip the tests\n\n## Always do\n\n- lint\n`, '# Site\n\n## Never\n- push to main\n\n## Always do\n\n- lint\n').after, [`${START_HERE}\n## Never\n\n- skip the tests\n\n## Always do\n\n- lint\n\n## Never\n\n- push to main\n`, false], 'words under a heading AGENTS.md has too move with that heading, never under another');
    eq(moving(START_HERE, '# CLAUDE.md\n\n## Never do this\n\n### In production\n\n- restart the database\n\n## Style\n\n- tabs\n\n## Never do this\n\n- guess\n').after, [`${START_HERE}\n## Never do this\n\n### In production\n\n- restart the database\n\n## Style\n\n- tabs\n\n## Never do this\n\n- guess\n`, false], 'a heading over a subheading stays, and so does a second one of the same name, in place');
    eq(moving(START_HERE, '# Never deploy on a Friday\n\nRead `AGENTS.md`.\n').after, [`${START_HERE}\n## Never deploy on a Friday\n`, false], 'a heading that is a rule by itself is words too');
    eq(moving(START_HERE, 'Write it so:\n\n```\n@AGENTS.md\n```\n').after, [`${START_HERE}\n## From CLAUDE.md\n\nWrite it so:\n\n\`\`\`\n@AGENTS.md\n\`\`\`\n`, false], 'an import shown in a code block is kept as shown');
    eq(moving(START_HERE, 'Write it so:\n```\n@AGENTS.md\n```\n').after, [`${START_HERE}\n## From CLAUDE.md\n\nWrite it so:\n\n\`\`\`\n@AGENTS.md\n\`\`\`\n`, false], 'also right under a line of words');
    // Half a list, or the same list under another line, may say the opposite: it moves, whole and under its own heading.
    const never = `${START_HERE}\n## Never\n\n- skip the tests\n`;
    eq(moving('# Do\n\nRead `.aep/protocol.md`.\n\n## Start here\n\n- push to main\n\n# Never\n\n- skip the tests\n', '# Never\n\n- push to main\n').after, ['# Do\n\nRead `.aep/protocol.md`.\n\n## Start here\n\n- push to main\n\n# Never\n\n- skip the tests\n\n# Never\n\n- push to main\n', false], 'a rule the page has under the opposite title is not there already');
    eq(moving(`${START_HERE}\n## Rules\n\n**Always**\n\n- lint\n- push\n\n**Never**\n\n- skip the tests\n`, '## Rules\n\n**Never**\n\n- lint\n- push\n').after[0].split('## Rules')[2], '\n\n**Never**\n\n- lint\n- push\n', 'nor is a list that stands under another line there, and the line goes with it');
    for (const text of ['Ask before a deploy.\n', '# CLAUDE.md\n\nAsk before a deploy.\n', '# Claude Code\n\nAsk before a deploy.\n']) eq(moving(never, text).after, [`${never}\n## From CLAUDE.md\n\nAsk before a deploy.\n`, false], `words with no heading of their own never land under the page's last one: ${JSON.stringify(text)}`);
    eq(moving(`${START_HERE}\n## Never\n\n- guess\n\n## Always\n\n- lint\n`, '# Never\n\n- push to main\n').after[0].split('- lint\n')[1], '\n## Never\n\n- push to main\n', 'and a title the page has as a section goes with its words');
    eq(moving(START_HERE, '# Never do this\n\n## In production\n\n- restart the database\n').after, [`${START_HERE}\n## Never do this\n\n### In production\n\n- restart the database\n`, false], 'a heading stays above the one it was above');
    eq(moving(never, '### Deploys\n\n- ask\n\n## Style\n\n- tabs\n').after, [`${never}\n## From CLAUDE.md\n\n### Deploys\n\n- ask\n\n## Style\n\n- tabs\n`, false], 'also where the file starts below its own level');
    write(repo, 'README', 'x\n');
    for (const [text, rel] of [['@README\n'], ['See [the style][s].\n\n[s]: ../docs/style.md\n', '.claude/CLAUDE.md'], ['<img src="logo.png">\n', '.claude/CLAUDE.md'], ['@packages/api/AGENTS.md\n'], ['@~/shared/AGENTS.md\n'], ['Rules: @docs/style.md\n'], ['See [the style](docs/style.md).\n', '.claude/CLAUDE.md']]) {
      const held = moving(START_HERE, text, rel);
      ok(held.after[0] === START_HERE && held.after[1] && !held.own && /which would not work from AGENTS\.md/.test(held.look), `what only works where it stands is never moved or dropped, but named: ${text.trim()}`, held);
    }
    const mixed = moving('# Site\r\n\nRead `.aep/protocol.md`.\n', 'Deploys need a yes from Ann.\n');
    ok(mixed.after[1] && !mixed.own, 'a CLAUDE.md is never offered to go while AGENTS.md could not be read', mixed);
    const pointerOnly = moving('# Site\n\nA site.\n', '# Site\n\n## Start here\n\nRead `.aep/protocol.md`: the rules, who decides what, the loop, and where\nthings live. Everything else loads when it applies.\n');
    ok(!pointerOnly.own && !pointerOnly.after[1] && /\.aep\/protocol\.md/.test(pointerOnly.after[0]), 'the only way in to AEP is never offered to go alone', pointerOnly);
    write(repo, 'AGENTS.md', agentsNow);

    // An agent's own draft goes through the same diff.
    const draftAt = path.join(repo, '.aep', 'scratch', 'upgrade', 'AGENTS.md');
    const held = read(path.join(repo, 'AGENTS.md'));
    const better = '# Ours\n\nA tool for tabs.\n\n## Start here\n\nRead `.aep/protocol.md`.\n';
    write(repo, '.aep/scratch/upgrade/AGENTS.md', '# Ours\n\nNo way in.\n');
    ok(left.survey(aepDir).unseen.some((line) => /does not lead to \.aep\/protocol\.md/.test(line)), 'a draft that leaves AEP out is not offered');
    write(repo, '.aep/scratch/upgrade/AGENTS.md', better);
    const drafted = left.survey(aepDir).items.find((item) => /^AGENTS\.md has a new text drafted/.test(item.what));
    ok(drafted?.diff.includes('+A tool for tabs.') && read(path.join(repo, 'AGENTS.md')) === held, 'a drafted AGENTS.md is shown as a diff, nothing written', drafted?.diff);
    write(repo, '.aep/scratch/upgrade/AGENTS.md', `${better}\nOne line more.\n`);
    ok(apply(/--apply "([^"]+)"/.exec(drafted.how)[1]).code === 1 && read(path.join(repo, 'AGENTS.md')) === held, 'a draft that changed after it was shown is refused');
    write(repo, '.aep/scratch/upgrade/AGENTS.md', better);
    ok(apply(/--apply "([^"]+)"/.exec(drafted.how)[1]).code === 0 && read(path.join(repo, 'AGENTS.md')) === better && !fs.existsSync(draftAt), 'the one shown is written, and its draft goes');
    write(repo, 'AGENTS.md', held);

    // Claude Code's own settings, where they hold an agent back.
    const machine = (value) => { write(home, '.claude/settings.json', typeof value === 'string' ? value : JSON.stringify(value)); return left.survey(aepDir).items.filter((item) => /settings\.json/.test(item.what)).map((item) => item.what); };
    const rosterAt = path.join(home, '.aep', 'settings.md');
    const settingsText = read(rosterAt);
    eq(machine({ autoMode: { environment: ['$defaults', 'mine'] }, env: { OTHER: '1' } }), [], 'settings that hold nothing back are not listed');
    ok(/autoMode\.environment without "\$defaults"/.test(machine({ autoMode: { environment: ['mine'], allow: ['$defaults'] } }).join('\n')), 'an auto mode list without $defaults is listed');
    ok(/CLAUDE_CODE_EFFORT_LEVEL/.test(machine({ env: { CLAUDE_CODE_EFFORT_LEVEL: 'high' } }).join('\n')), 'a level that overrides every agent is listed');
    ok(/which is now saud-alnasser\/aep/.test(machine({ autoMode: { environment: ['$defaults', 'github.com/saud-alnasser/skills'] } }).join('\n')), 'the old name of AEP\'s repository is listed');
    ok(/is not JSON/.test(machine('{ "a": ').join('\n')), 'a file Claude Code cannot read is listed');
    eq(machine({ modelSettings: { 'gone-1': {} } }), [], 'with no roster, no model is called stale');
    write(home, '.aep/settings.md', '---\nmodels:\n  - id: here-1\n    provider: anthropic\n    tier: strong\n    fills: [strong]\n    roles: [builder]\n---\n');
    ok(/modelSettings for gone-1,/.test(machine({ modelSettings: { 'gone-1': {}, 'here-1[1m]': {} } }).join('\n')), 'settings of a model the roster does not name are listed, one it names is not');
    write(home, '.aep/settings.md', settingsText);
    fs.rmSync(path.join(home, '.claude', 'settings.json'));
    write(repo, 'CLAUDE.md', '@AGENTS.md\n');
    const above = path.dirname(repo);
    for (const [folder, rel] of [[repo, 'CLAUDE.local.md'], [repo, '.claude/CLAUDE.md'], [above, 'CLAUDE.md'], [above, '.claude/CLAUDE.md'], [above, 'CLAUDE.local.md']]) {
      write(folder, rel, 'Mine.\n');
      eq(spare(), [], `nor one whose import ${folder === repo ? '' : 'a folder above with '}${rel} makes needed`);
      // A worktree's main checkout is the same repository: the same file goes there too, and no other does.
      if (folder === above) eq(spare({ at: above }), rel === 'CLAUDE.md' ? ['CLAUDE.md'] : [], `${rel === 'CLAUDE.md' ? 'while' : 'and so does'} the main checkout's own ${rel}${rel === 'CLAUDE.md' ? ' does not count' : ''}`);
      fs.rmSync(path.join(folder, ...rel.split('/')));
    }
    for (const rel of ['packages/web/CLAUDE.md', 'packages/web/.claude/CLAUDE.md', 'packages/web/CLAUDE.local.md']) {
      write(repo, 'packages/web/index.js', '\n');
      git(repo, 'add', 'packages/web/index.js');
      write(repo, rel, 'Web rules.\n');
      eq(spare(), [], `nor one that a session started beside ${rel} needs`);
      fs.rmSync(path.join(repo, ...rel.split('/')));
    }
    eq(spare(), ['CLAUDE.md'], 'and it is offered again once that is gone');
    fs.rmSync(path.join(repo, 'CLAUDE.md'));
    const sharedClaude = tempDir('leftovers-shared');
    write(sharedClaude, 'CLAUDE.md', 'Shared rules.\n');
    const own = path.join(repo, '.claude');
    if (fs.existsSync(own)) fs.renameSync(own, `${own}-aside`);
    fs.symlinkSync(sharedClaude, own, 'junction');
    ok(/by hand/.test(left.survey(aepDir).items.find((item) => /does not import AGENTS\.md/.test(item.what))?.how ?? ''), 'a file in a linked .claude is one to change by hand, as the installer says');
    fs.unlinkSync(own);
    if (fs.existsSync(`${own}-aside`)) fs.renameSync(`${own}-aside`, own);

    // Links: told apart from a file, and one file behind two names is one change.
    write(repo, 'CLAUDE.md', 'AGENTS.md');
    ok(!left.survey(aepDir).items.some((item) => /^CLAUDE\.md/.test(item.what)), 'a CLAUDE.md that links to AGENTS.md loads it, and is not listed');
    const entryText = read(path.join(repo, 'AGENTS.md'));
    write(repo, 'CLAUDE.md', '# Claude\n');
    write(repo, 'AGENTS.md', 'CLAUDE.md');
    const blob = node('-e', ['process.stdout.write(require("child_process").execFileSync("git", ["hash-object", "-w", "AGENTS.md"]))'], { cwd: repo }).stdout.trim();
    git(repo, 'update-index', '--cacheinfo', `120000,${blob},AGENTS.md`);
    ok(!left.survey(aepDir).items.some((item) => /^(?:AGENTS|CLAUDE)\.md/.test(item.what)), 'an AGENTS.md git checked out as a link\'s text is never rewritten, and the CLAUDE.md it leads to needs no import');
    write(repo, 'AGENTS.md', entryText);
    git(repo, 'add', 'AGENTS.md');
    write(home, '.claude/CLAUDE.md', '# Mine\n\nKeep commits small.\n');
    fs.rmSync(path.join(home, '.codex', 'AGENTS.md'));
    let linked = true;
    try {
      fs.symlinkSync(path.join(home, '.claude', 'CLAUDE.md'), path.join(home, '.codex', 'AGENTS.md'), 'file');
    } catch {
      linked = false; // this system lets no one make a link here
    }
    if (linked) eq(left.survey(aepDir).items.filter((item) => /^~\//.test(item.what)).map((item) => item.what), ['~/.claude/CLAUDE.md (which ~/.codex/AGENTS.md links to) does not say where your preferences are, and this runtime has no AEP hook to say it'], 'two runtimes\' files that are one are one item, under the file\'s own name');
    const cli = node(path.join(aepDir, 'scripts', 'aep.mjs'), ['upgrade', '--from', SRC], { cwd: repo, env: { ...ENV, AEP_HOME: path.join(home, '.aep'), HOME: home, USERPROFILE: home } });
    ok(cli.code === 0 && /^In the repository:/.test(cli.stdout) && /things from an older release/.test(cli.stdout), 'the installed aep upgrade prints the list', cli.stdout || cli.stderr);
  } finally {
    for (const [key, value] of Object.entries(saved)) if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
  const page = read(path.join(SRC, 'skills', 'manage', 'upgrade.md')).replace(/\s+/g, ' ');
  ok(/They answer "all" or with numbers/.test(page) && /The rest changes only on the human's word/.test(page) && /every requirement, reason and fact stays/.test(page) && /what was declined still is/.test(page), 'the skill asks once, updates what is approved, and keeps the rest on the list');
  ok(/aep bodies --apply <numbers>/.test(page) && /Never a pull request or issue AEP did not write/.test(page), 'and covers open pull requests and issues, never a person\'s');
});

section('upgrade-5.3', () => {
  if (spawnSync('git', ['cat-file', '-e', `${RELEASE_5_3}^{commit}`], { cwd: REPO, env: ENV }).status !== 0) {
    ok(false, `the 5.3 fixture needs commit ${RELEASE_5_3} in this clone's history (fetch with --unshallow)`);
    return;
  }
  const old = tempDir('aep-5.3');
  untar(execFileSync('git', ['archive', '--format=tar', RELEASE_5_3, 'src'], { cwd: REPO, env: ENV, maxBuffer: 256 * 1024 * 1024 }), old);
  const repo = makeRepo('upgrade-5.3', { '.gitignore': 'node_modules/\n', 'README.md': '# fixture\n' });
  const five = node(path.join(old, 'src', 'scripts', 'install.mjs'), ['--into', repo, '--adapters', 'claude']);
  ok(five.code === 0, 'the 5.3 installer runs', five.stderr);
  const aep = path.join(repo, '.aep');
  node(path.join(aep, 'scripts', 'index.mjs'), [], { cwd: repo });
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'install aep 5.3');
  const run53 = aepIn(repo);

  // Two efforts opened by 5.3, one with work committed in its worktree.
  const opened = {};
  for (const slug of ['mid-flight', 'just-planned']) {
    draft(repo, slug, ['it works', 'it is fast']);
    const r = run53(repo, 'open', slug);
    ok(r.code === 0 && r.out.surface && fs.existsSync(r.out.surface), `5.3 opens ${slug} in a worktree`, r.out);
    opened[slug] = r.out;
  }
  const flying = opened['mid-flight'];
  const planned = opened['just-planned'];
  const specOf = (effort) => path.join(effort.surface, '.aep', 'efforts', effort.effort, 'spec.md');
  tick(specOf(flying));
  fs.writeFileSync(specOf(flying), read(specOf(flying)).replace(/^- \[x\] it is fast.*$/m, '- [ ] it is fast'), 'utf8');
  write(flying.surface, 'src/feature.js', 'export const feature = 1;\n');
  git(flying.surface, 'add', '-A');
  git(flying.surface, 'commit', '-q', '-m', 'feat: the feature, half done');
  const before = Object.fromEntries(Object.values(opened).map((effort) => [effort.effort, {
    spec: read(specOf(effort)), head: git(repo, 'rev-parse', effort.branch), tree: git(effort.surface, 'rev-parse', 'HEAD'),
  }]));
  const worktreesBefore = git(repo, 'worktree', 'list', '--porcelain');

  const up = node(path.join(SCRIPTS, 'install.mjs'), ['--into', repo, '--update', '--adapters', 'claude']);
  ok(up.code === 0, 'the update from 5.3 exits 0', up.stderr || up.stdout);
  ok(/^\s*5\.4\.0$/m.test(up.stdout) && !/^\s*5\.0\.0$/m.test(up.stdout), 'it prints the 5.4.0 notice, and none from before 5.3', up.stdout);
  ok(read(path.join(aep, 'protocol.md')) === read(path.join(SRC, 'protocol.md')), 'the main checkout\'s protocol is this release\'s');
  for (const effort of Object.values(opened)) {
    const was = before[effort.effort];
    ok(read(specOf(effort)) === was.spec, `${effort.effort}'s spec is untouched`);
    ok(fs.existsSync(effort.surface) && git(effort.surface, 'rev-parse', 'HEAD') === was.tree && git(effort.surface, 'status', '--porcelain') === '', `${effort.effort}'s worktree is there, at the same commit, clean`, git(effort.surface, 'status', '--porcelain'));
    eq(git(repo, 'rev-parse', effort.branch), was.head, `${effort.effort}'s branch is where it was`);
  }
  eq(git(repo, 'worktree', 'list', '--porcelain'), worktreesBefore, 'git lists the same worktrees');
  ok(read(path.join(flying.surface, 'src', 'feature.js')) === 'export const feature = 1;\n' && git(repo, 'log', '-1', '--format=%s', flying.branch) === 'feat: the feature, half done', 'the work committed in the worktree is there');

  node(path.join(aep, 'scripts', 'index.mjs'), [], { cwd: repo });
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'chore: upgrade aep to 5.4');
  const run = aepIn(repo);
  const status = run(repo, 'status', '--json');
  const listed = Object.fromEntries((status.out?.boards?.[0]?.efforts ?? []).map((effort) => [effort.effort, effort]));
  ok(status.code === 0 && listed[flying.effort]?.stage === 'prove' && listed[planned.effort]?.stage === 'plan', 'the upgraded aep status lists both efforts with their stage', status.out?.boards?.[0]?.efforts);
  const back = run(repo, 'open', flying.effort);
  ok(back.code === 0 && back.out.opened === 'reentered' && back.out.surface === flying.surface && back.out.effort === flying.effort, 'the upgraded aep open re-enters the existing worktree', back.out);
  const check = node(path.join(aep, 'scripts', 'aep.mjs'), ['check'], { cwd: repo });
  ok(check.code === 0, 'aep check passes after the upgrade', check.stdout);
  const ownCheck = node(path.join(flying.surface, '.aep', 'scripts', 'aep.mjs'), ['check'], { cwd: flying.surface });
  ok(ownCheck.code === 0, 'the mid-flight worktree, still on its 5.3 files until its branch takes the base, passes its own check', ownCheck.stdout);
  const merged = spawnSync('git', ['merge', '--no-edit', '-q', 'main'], { cwd: flying.surface, env: ENV, encoding: 'utf8' });
  ok(merged.status === 0, 'taking the upgraded base into the mid-flight branch, as land does, merges without a conflict', `${merged.stdout}${merged.stderr}${git(flying.surface, 'status', '--porcelain')}`);
  ok(read(specOf(flying)) === before[flying.effort].spec && read(path.join(flying.surface, '.aep', 'protocol.md')) === read(path.join(SRC, 'protocol.md')), 'and the worktree then has this release\'s files, its spec as it was');
  node(path.join(flying.surface, '.aep', 'scripts', 'index.mjs'), [], { cwd: flying.surface });
  const inTree = node(path.join(flying.surface, '.aep', 'scripts', 'aep.mjs'), ['check'], { cwd: flying.surface });
  ok(inTree.code === 0, 'and passes this release\'s check', inTree.stdout);
});

// 5.5 to this release: the five pages of general craft go, a note beside them
// stays, and a link to one names where its advice lives now.
section('upgrade-5.5', () => {
  if (spawnSync('git', ['cat-file', '-e', `${RELEASE_5_5}^{commit}`], { cwd: REPO, env: ENV }).status !== 0) {
    ok(false, `the 5.5 fixture needs commit ${RELEASE_5_5} in this clone's history (fetch with --unshallow)`);
    return;
  }
  const old = tempDir('aep-5.5');
  untar(execFileSync('git', ['archive', '--format=tar', RELEASE_5_5, 'src'], { cwd: REPO, env: ENV, maxBuffer: 256 * 1024 * 1024 }), old);
  const repo = makeRepo('upgrade-5.5', { '.gitignore': 'node_modules/\n', 'README.md': '# fixture\n' });
  const before = node(path.join(old, 'src', 'scripts', 'install.mjs'), ['--into', repo, '--adapters', 'claude']);
  ok(before.code === 0, 'the 5.5 installer runs', before.stderr);
  const aep = path.join(repo, '.aep');
  const successors = { tdd: 'verify', debugging: 'verify', prototype: 'sharpen', domain: 'sharpen', conflicts: 'landing' };
  write(repo, '.aep/skills/effort/our-notes.md', '---\nuse-when: "deploying this repository\'s services to staging"\n---\n\n# Notes\n');
  write(repo, '.aep/rules/house.md', `---\nuse-when: "writing code in this repository, at any time"\n---\n\n# House\n\n${Object.keys(successors).map((page) => `See [[skills/effort/${page}]].`).join('\n')}\n`);
  const settingsBefore = read(path.join(aep, 'rules', 'version-control.md'));
  const up = node(path.join(SCRIPTS, 'install.mjs'), ['--into', repo, '--update', '--adapters', 'claude']);
  ok(up.code === 0, 'the upgrade from 5.5 exits 0', up.stderr);
  for (const [page, successor] of Object.entries(successors)) {
    ok(!fs.existsSync(path.join(aep, 'skills', 'effort', `${page}.md`)), `the retired page ${page} is removed`);
    ok(new RegExp(`\\[\\[skills/effort/${page}\\]\\].*\\[\\[skills/effort/${successor}\\]\\]`).test(up.stdout), `a link to ${page} is reported with its successor, ${successor}`, up.stdout);
  }
  ok(fs.existsSync(path.join(aep, 'skills', 'effort', 'our-notes.md')), 'a note the repository wrote beside them is kept');
  ok(read(path.join(aep, 'rules', 'version-control.md')) === settingsBefore, 'the repository\'s settings are untouched, so no gate appears by itself');
  const check = node(path.join(aep, 'scripts', 'aep.mjs'), ['check'], { cwd: repo });
  ok(check.code === 0 && /skills\/effort\/tdd/.test(check.stdout), 'aep check passes and warns about the links', check.stdout);
  // A note the repository writes under a retired page's name is its own.
  const mine = '---\nuse-when: "naming things in this repository the way its people do"\n---\n\n# Domain\n\nOurs.\n';
  write(repo, '.aep/skills/effort/domain.md', mine);
  write(repo, '.aep/skills/review/smells.md', mine);
  node(path.join(aep, 'scripts', 'index.mjs'), [], { cwd: repo });
  const again = node(path.join(SCRIPTS, 'install.mjs'), ['--into', repo, '--update', '--adapters', 'claude']);
  ok(read(path.join(aep, 'skills', 'effort', 'domain.md')) === mine && read(path.join(aep, 'skills', 'review', 'smells.md')) === mine, 'an upgrade keeps a note written under a retired page\'s name', again.stdout);
  ok(!/\[\[skills\/effort\/domain\]\]/.test(again.stdout), 'and does not call a link to it retired', again.stdout);
  const noted = node(path.join(aep, 'scripts', 'aep.mjs'), ['check'], { cwd: repo });
  ok(noted.code === 0 && !/domain\.md: was shipped|smells\.md: was shipped/.test(noted.stdout), 'aep check takes it for a note', noted.stdout);
  write(repo, '.aep/skills/effort/tdd.md', read(path.join(old, 'src', 'skills', 'effort', 'tdd.md')).replace(/\r?\n/g, '\r\n'));
  const left = node(path.join(aep, 'scripts', 'aep.mjs'), ['check'], { cwd: repo });
  ok(/skills\/effort\/tdd\.md: was shipped by an earlier release/.test(left.stdout), 'aep check names a page AEP shipped, whatever its line endings', left.stdout);
  node(path.join(SCRIPTS, 'install.mjs'), ['--into', repo, '--update', '--adapters', 'claude']);
  ok(!fs.existsSync(path.join(aep, 'skills', 'effort', 'tdd.md')), 'and the next upgrade removes it');
  const files = () => listFiles(aep).filter((f) => !f.startsWith('scratch')).map((f) => `${f}:${read(path.join(aep, ...f.split('/')))}`);
  const once = files();
  node(path.join(SCRIPTS, 'install.mjs'), ['--into', repo, '--update', '--adapters', 'claude']);
  eq(files(), once, 'running the upgrade again changes nothing');
});

// The repository kit (section 19.1): plain text checks, since the suite carries
// no YAML parser. A kit file is a template, so a value position may hold a
// placeholder that only parses once it is filled.
/** The lines of a YAML literal block `key: |`, trimmed: every line indented deeper than the key. */
function yamlBlock(text, key) {
  const lines = text.split(/\r?\n/);
  const at = lines.findIndex((line) => new RegExp(`^\\s*${key}: \\|\\s*$`).test(line));
  if (at === -1) return [];
  const indent = lines[at].search(/\S/);
  const out = [];
  for (const line of lines.slice(at + 1)) {
    if (line.trim() === '') continue;
    if (line.search(/\S/) <= indent) break;
    out.push(line.trim());
  }
  return out;
}

section('reconcile', async () => {
  const { effortOfBody } = await load(path.join(SCRIPTS, 'reconcile.mjs'));
  const template = read(path.join(SRC, 'templates', 'pull-request.template.md'));
  const exampleOf = (text) => /^(`{3,})markdown\r?\n([\s\S]*?)\r?\n\1[ \t]*$/m.exec(text)?.[2] ?? '';
  const body = exampleOf(template);
  const people = body.slice(0, body.indexOf('<details><summary>AEP'));
  ok(people.length > 0 && !/\bAEP\b/.test(people) && !/effort:|spec:|checks:/.test(people), 'the part of the pull request people read names neither AEP nor its markers', people);
  ok(contract.aepFoldLast(body) && /## 🎯 Outcome[\s\S]*## ✋ Needs you[\s\S]*## 🔧 What changed[\s\S]*## ✅ Checks[\s\S]*## 🧪 Evidence[\s\S]*## ⚠️ Risks \/ follow-ups[\s\S]*## 🔗 Links[\s\S]*<details><summary>AEP<\/summary>/.test(body), 'the pull request body runs in its known order, each section headed by its emoji, and ends with the closed AEP fold', body);
  ok(/## The fold[\s\S]*`aep fold <effort> --body <file>`|## The fold[\s\S]*aep fold\s+<effort> --body <file>/.test(template) && contract.FOLD_KEYS.every((key) => template.includes(`| \`${key}\` |`)), 'the pull request template records the fold: who writes it, how to read it, and every key in order');
  const issueBody = exampleOf(read(path.join(SRC, 'templates', 'issue.template.md')));
  // A body rendered from each template, its fold written by script, shows the
  // pattern: the order, the emoji, code highlights, a fenced block with a
  // language, and a details block besides the fold.
  const issueTemplateText = read(path.join(SRC, 'templates', 'issue.template.md'));
  const rendered = {
    'pull request': contract.withFold(body.slice(0, body.indexOf('<details><summary>AEP')), contract.renderFold({ effort: '12-thing', decisions: 1 })),
    issue: contract.withFold(issueBody.slice(0, issueBody.indexOf('<details><summary>AEP')), contract.renderFold({ effort: '12-thing', decisions: 1 })),
  };
  const ORDER = { 'pull request': /## 🎯 Outcome[\s\S]*## 🔧 What changed[\s\S]*## ✅ Checks[\s\S]*## 🧪 Evidence[\s\S]*## ⚠️ Risks \/ follow-ups[\s\S]*## 🔗 Links/, issue: /## 🐞 What happens[\s\S]*## 🎯 Expected[\s\S]*## 📍 Seen in[\s\S]*## 💡 Idea/ };
  for (const [kind, text] of Object.entries(rendered)) {
    const people = text.slice(0, text.indexOf('<details><summary>AEP'));
    const pattern = {
      order: ORDER[kind].test(people),
      emoji: (people.match(/^## \p{Extended_Pictographic}/gmu) ?? []).length >= 4,
      code: /`[^`\n]+`/.test(people.replace(/^```.*$/gm, '')),
      fence: /^```(bash|yaml|diff|text)$/m.test(people),
      details: /<details><summary>(?!AEP<)[^\n]*?<\/summary>/.test(text),
      fold: contract.parseFold(text).problems.length === 0 && contract.aepFoldLast(text),
    };
    ok(Object.values(pattern).every(Boolean), `${kind === 'issue' ? 'an' : 'a'} ${kind} body rendered from its template shows the order, emoji headings, code highlights, a fenced block with a language, a details block, and the fold last`, pattern);
  }
  ok(/skeleton, not a form/.test(template) && /never a form/.test(issueTemplateText) && /same style/.test(template) && /same\s+style/.test(issueTemplateText), 'both body templates say the order is a skeleton: drop a section, add one in the same style');
  eq([contract.parseFold(body, { values: false }).problems, contract.parseFold(issueBody, { values: false }).problems], [[], []], 'both body templates end with the fold in the recorded layout');
  ok(contract.aepFoldLast(issueBody) && !/\bAEP\b|effort:/.test(issueBody.slice(0, issueBody.indexOf('<details><summary>AEP'))), 'the issue body ends with the closed AEP fold, and nothing agent-only sits above it', issueBody);
  eq([contract.aepFoldLast('text\n\n<details><summary>AEP</summary>\n\nx\n\n</details>\n'), contract.aepFoldLast('text'), contract.aepFoldLast('<details><summary>AEP</summary>\nx\n</details>\n\nmore'), contract.aepFoldLast('<details open><summary>AEP</summary>\nx\n</details>')], [true, false, false, false], 'the fold must exist, be closed by default, and come last');
  const values = { effort: '12-thing', vision: 'crunch', stage: 'review 2', checks: '3/4', grants: 'merge: auto (spec)', bypass: null, decisions: 2, review: '2 rounds, all fixed', links: 'spec .aep/efforts/12-thing/spec.md' };
  const once = contract.withFold('For people.\n\n<!--\neffort: .aep/efforts/12-thing/\n-->\n', contract.renderFold(values));
  const read1 = contract.parseFold(once);
  eq([read1.problems, read1.fold?.effort, read1.fold?.stage, read1.fold?.bypass, read1.fold?.decisions, Object.keys(read1.fold ?? {})], [[], '12-thing', 'review 2', 'none', '2', contract.FOLD_KEYS], 'a fold written and read back round-trips, in layout 1\'s keys and order');
  eq(contract.withFold(once, contract.renderFold(values)), once, 'writing the fold again changes nothing');
  const LEAK = /[A-Za-z]:[\\/]|\\\\|~[\\/]|\/(?:Users|home|tmp)\/|\.aep[\\/](?:scratch|worktrees)|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|effort-cap/i;
  const leaky = contract.renderFold({ effort: '12-thing', bypass: 'ran from C:\\Users\\me\\repo, then /Users/me/repo', review: 'in .aep/worktrees/12-thing, thread 2a0217d6-3e9c-4341-93f0-c928912aaf82, ~/.aep/profile.md', grants: 'merge: auto (spec), effort-cap: high (profile)', decisions: 1, links: 'spec .aep/efforts/12-thing/spec.md, .aep/scratch/12-thing/spec.md, \\\\server\\share' });
  ok(!LEAK.test(leaky) && contract.parseFold(leaky).fold?.links === 'spec .aep/efforts/12-thing/spec.md, <local>, <local>', 'the fold writer strips absolute, home, network, scratch and worktree paths, thread ids and profile caps, and keeps repository paths', leaky);
  ok(once.startsWith('For people.\n\n<details>') && !/<!--/.test(once), 'the fold replaces the bare comment of 5.1 to 5.3, below the people\'s part', once);
  eq(contract.stripLocal('notes in C:\\Users\\Jane Doe\\.aep\\settings.md, /Users/Jane Doe/x/y and /c/Users/Jane Doe/z; src/users/jane doe/x.ts').text, 'notes in <local>, <local> and <local>; src/users/jane doe/x.ts', 'a person\'s folder with a space in its name is stripped whole');
  eq(['ran in /home/me and src/scripts/aep.mjs', 'home is C:\\Users\\me see https://github.com/o/r/pull/1', 'in /Users/Jane Doe', 'in C:\\Users\\Anne Van Der Doe\\x', 'in C:\\Users\\jane doe\\x'].map((text) => contract.stripLocal(text).text), ['ran in <local> and src/scripts/aep.mjs', 'home is <local> see https://github.com/o/r/pull/1', 'in <local>', 'in <local>', 'in <local>'], 'a bare home folder takes no path or link after it along, and no part of a name stays');
  const posix = contract.stripLocal('ran /c/Users/me/repo, file:///C:/x/y.md, ~me/notes.md and /workspaces/proj/a.js; see https://github.com/o/r/pull/1, src/scripts/aep.mjs and .aep/efforts/12-thing/spec.md');
  eq([posix.text, posix.taken.length], ['ran <local>, <local>, <local> and <local>; see https://github.com/o/r/pull/1, src/scripts/aep.mjs and .aep/efforts/12-thing/spec.md', 4], 'the writer also strips Git Bash, file:, ~user and any absolute POSIX path, and keeps URLs and repository paths', posix);
  const tagged = { ...values, review: 'kept <details><summary>x</summary> as text', links: 'a </details> b' };
  const taggedOnce = contract.withFold('For people.\n', contract.renderFold(tagged));
  ok(contract.parseFold(taggedOnce).problems.length === 0 && contract.withFold(contract.withFold(taggedOnce, contract.renderFold(tagged)), contract.renderFold(tagged)) === taggedOnce && (taggedOnce.match(/<details>/g) ?? []).length === 1, 'a details tag inside a value cannot end the fold early, and writing it again changes nothing', taggedOnce);
  eq(effortOfBody(`${contract.renderFold({ effort: '5-mid' })}\n\nA note someone added after it.\n`), '5-mid', 'reconcile still finds the effort in a fold that is not last');
  const personal = 'Fixes the thing.\n\n<!--\neffort: low\nreviewer: please be gentle\n-->\n';
  ok(contract.withFold(personal, contract.renderFold(values)).startsWith(`${personal.trimEnd()}\n\n<details>`), 'withFold keeps a person\'s comment whose line starts with effort:, and takes only AEP\'s path form');
  eq([effortOfBody(`How the fold looks:\n\n\`\`\`\`md\n${contract.renderFold({ effort: '75-effort-levels' })}\n\`\`\`\`\n\nThanks.\n`), effortOfBody(`~~~\n${contract.renderFold({ effort: '75-effort-levels' })}\n~~~\n\nMore.\n`)], [null, null], 'a fold a person quotes in a fence of their own ties nothing');
  const github = read(path.join(REPO, '.github', 'pull_request_template.md'));
  ok(github.startsWith('<!-- Title: ') && github.endsWith(`${body}\n`), 'this repository\'s own pull request template is the shipped one, its fold included', github.slice(0, 200));
  eq(effortOfBody(once), '12-thing', 'reconcile reads the effort from the fold');
  const broken = [once.replace('stage: review 2\nchecks: 3/4\n', 'checks: 3/4\nstage: review 2\n'), once.replace('stage: review 2\n', ''), once.replace('fold: 1', 'fold: 2'), once.replace('checks: 3/4', 'checks: most'), once.replace('```aep', '```'), once.replace('<details>', '<details open>')];
  ok(broken.every((text) => contract.parseFold(text).fold === null && contract.parseFold(text).problems.length > 0), 'a fold with keys out of order, a key missing, another layout, a bad value, no aep block, or open by default is malformed', broken.map((text) => contract.parseFold(text).problems));
  eq(contract.parseFold(body, { values: false }).problems.length === 0 ? effortOfBody(contract.withFold(body, contract.renderFold({ effort: '12-thing', decisions: 0 }))) : null, '12-thing', 'a body from the template, its fold written by script, names its effort');
  eq(effortOfBody('<!-- Title: feat: x -->\n\nfixes it\n\n<!--\neffort: .aep/efforts/9-x/\n-->'), '9-x', 'a title comment before the hidden block is skipped');
  eq(effortOfBody('<details><summary>AEP</summary>\n\neffort: .aep/efforts/7-old/\n</details>'), '7-old', 'a 5.0 folded AEP block is still read');
  eq(effortOfBody('see .aep/efforts/3-other/ for context\neffort: .aep/efforts/3-other/'), null, 'a path in the human part ties nothing');
  eq(effortOfBody('The block looks like:\n\n```\n<!--\neffort: .aep/efforts/<effort>/\n-->\n```\n\nType `<!--` to start one.\n\n<!--\neffort: .aep/efforts/8-real/\n-->'), '8-real', 'a block quoted in code, or a stray opener in inline code, never wins over the real one');
});

section('kit', () => {
  const KIT = path.join(SRC, 'kit');
  const files = listFiles(KIT);
  const text = (rel) => read(path.join(KIT, ...rel.split('/')));
  const readme = text('README.md');
  const jobFile = 'seed/automation/github.yml';
  const job = read(path.join(SRC, ...jobFile.split('/')));
  const TYPES = ['build', 'chore', 'ci', 'docs', 'feat', 'fix', 'perf', 'refactor', 'revert', 'style', 'test'];

  // The README lists every file, and only files that exist.
  const listed = [...new Set([...readme.matchAll(/\*\*`([^`]+)`\*\*/g)].map((m) => m[1]))];
  ok(files.length > 1 && listed.length > 1, `the kit ships files and its README lists them (${files.length} files)`);
  for (const rel of listed) ok(files.includes(rel), `kit/README.md lists ${rel}, and it exists`);
  for (const rel of files.filter((f) => f !== 'README.md')) ok(listed.includes(rel), `kit/${rel} is listed in kit/README.md`);

  // Every placeholder a file uses is in the vocabulary; `${{ }}` is GitHub's.
  const vocabulary = new Set([...readme.matchAll(/^\|\s*(`\{\{[^|]*)\|/gm)]
    .flatMap((m) => [...m[1].matchAll(/\{\{([\w.]+)\}\}/g)].map((p) => p[1])));
  for (const name of ['owner', 'repo', 'project', 'pm', 'node', 'default_branch', 'year', 'cmd.format_check', 'cmd.lint', 'cmd.typecheck', 'cmd.test', 'cmd.build']) {
    ok(vocabulary.has(name), `kit/README.md's vocabulary has {{${name}}}`);
  }
  const unknown = files.flatMap((rel) => [...text(rel).matchAll(/(?<!\$)\{\{([\w.]+)\}\}/g)].filter((m) => !vocabulary.has(m[1])).map((m) => `${rel}: {{${m[1]}}}`));
  ok(unknown.length === 0, 'every placeholder a kit file uses is in the README\'s vocabulary', unknown);

  // Workflow hygiene, for the kit's workflows and the label job alike.
  const uncommented = (t) => t.split(/\r?\n/).filter((line) => !/^\s*#/.test(line)).join('\n');
  const workflows = [...files.filter((f) => f.startsWith('github/workflows/')).map((rel) => [`kit/${rel}`, text(rel)]), [jobFile, job]];
  ok(workflows.length >= 6, `the kit ships its workflows (${workflows.length - 1}) beside the label job`);
  for (const [rel, body] of workflows) {
    const code = uncommented(body);
    ok(/^permissions:/m.test(code), `${rel} declares top-level permissions`);
    ok(!/pull_request_target/.test(code), `${rel} does not run on pull_request_target`);
    const jobsBlock = /^jobs:\s*\n([\s\S]*)$/m.exec(code)?.[1] ?? '';
    const jobs = jobsBlock.split(/^(?=  [\w-]+:\s*$)/m).filter((chunk) => /^  [\w-]+:\s*$/m.test(chunk));
    ok(jobs.length > 0 && jobs.every((chunk) => /^    timeout-minutes: \d+/m.test(chunk)), `${rel}: every job has timeout-minutes`, jobs.map((c) => c.split('\n')[0]));
  }

  // Every `run: |` script in the label job parses as bash. A YAML file that
  // loads can still carry a shell script that does not, and only a run says so.
  const scripts = [];
  const lines = job.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const head = /^(\s*)run: \|\s*$/.exec(lines[i]);
    if (!head) continue;
    const body = [];
    for (i++; i < lines.length && (lines[i].trim() === '' || lines[i].length - lines[i].trimStart().length > head[1].length); i++) body.push(lines[i]);
    i--;
    const indent = Math.min(...body.filter((l) => l.trim()).map((l) => l.length - l.trimStart().length));
    scripts.push(body.map((l) => l.slice(indent)).join('\n'));
  }
  const bash = spawnSync('bash', ['--version'], { encoding: 'utf8' });
  if (bash.status === 0) {
    ok(scripts.length >= 3, `the label job has its run scripts (${scripts.length})`);
    for (const [n, script] of scripts.entries()) {
      const parsed = spawnSync('bash', ['-n'], { input: script, encoding: 'utf8' });
      ok(parsed.status === 0, `the label job's script ${n + 1} parses as bash`, parsed.stderr);
    }
  }

  // One list of 11 types: the README's map, the title lint, the label job's map.
  const readmeMap = Object.fromEntries([...readme.matchAll(/^\|\s*`([a-z]+)`\s*\|\s*`([^`]+)`\s*\|\s*$/gm)].map((m) => [m[1], m[2]]));
  const lintTypes = yamlBlock(text('github/workflows/pull-request-title.yml'), 'types');
  const jobMap = Object.fromEntries(yamlBlock(job, 'TYPES')
    .map((line) => [line.slice(0, line.indexOf(' ')), line.slice(line.indexOf(' ') + 1)]));
  eq(Object.keys(readmeMap).sort(), TYPES, 'kit/README.md maps the 11 conventional types');
  eq(lintTypes.slice().sort(), TYPES, 'the title lint accepts exactly the 11 types');
  eq(Object.keys(jobMap).sort(), TYPES, 'the label job maps exactly the 11 types');
  eq(jobMap, readmeMap, 'the label job maps each type to the label the README names');

  // Every label named exists in the seed set, emoji included. `area:` is the
  // labeler's own family, and it writes nothing else.
  const known = new Set(Object.values(json(read(path.join(SRC, payload.LABEL_SEED))).families).flatMap((f) => f.labels.map((l) => l.name)));
  const LABEL = /^\S+ (?:status|type|size|priority|flag): \S.*$/;
  const quoted = (t) => [...t.matchAll(/['"`]([^'"`\n]+)['"`]/g)].map((m) => m[1]).filter((s) => LABEL.test(s));
  const block = (t, key) => yamlBlock(t, key).map((s) => s.slice(s.indexOf(' ') + 1));
  const named = [
    ...files.filter((f) => f.startsWith('github/ISSUE_TEMPLATE/')).flatMap((rel) => quoted(text(rel)).map((l) => [`kit/${rel}`, l])),
    ...quoted(readme).map((l) => ['kit/README.md', l]),
    ...[...quoted(job), ...block(job, 'TYPES'), ...block(job, 'SIZES')].map((l) => [jobFile, l]),
  ];
  ok(named.length > 20, `the forms, the README and the label job name labels (${named.length})`);
  const missing = named.filter(([, l]) => !known.has(l)).map(([rel, l]) => `${rel}: ${l}`);
  ok(missing.length === 0, 'every label the kit and the label job name exists in seed/labels.json', missing);
  const ruleKeys = [...uncommented(text('github/labeler.yml')).matchAll(/^'([^']+)':/gm)].map((m) => m[1]);
  ok(ruleKeys.length > 0 && ruleKeys.every((k) => /^\S+ area: /.test(k)), 'the labeler writes only the area: family', ruleKeys);

  // The ruleset requires the job integration.yml runs, by its name.
  const ruleset = json(text('settings/default-branch-ruleset.json').replace(/\{\{approvals\}\}/g, '0'));
  const checks = ruleset?.rules?.find((r) => r.type === 'required_status_checks')?.parameters?.required_status_checks ?? [];
  ok(ruleset !== null, 'the ruleset parses once {{approvals}} is filled');
  ok(checks.some((c) => c.context === 'integration'), 'the ruleset requires the integration check', checks);
  ok(ruleset?.rules?.find((r) => r.type === 'required_status_checks')?.parameters?.strict_required_status_checks_policy === true, 'the ruleset requires a branch up to date before it merges');
  ok(/^ {2}integration:\s*$/m.test(text('github/workflows/integration.yml')), 'integration.yml runs a job named integration');
  ok(ruleset?.conditions?.ref_name?.include?.includes('~DEFAULT_BRANCH') && ruleset?.enforcement === 'active', 'the ruleset is active on the default branch');
  eq(ruleset?.rules?.find((r) => r.type === 'pull_request')?.parameters?.allowed_merge_methods, ['squash'], 'the ruleset allows squash merges only');

  // No file carries the developer's own handle.
  const handle = files.filter((rel) => /saud-alnasser/i.test(text(rel)));
  ok(handle.length === 0, 'no kit file names an owner handle', handle);
});

section('stamps', async () => {
  const release = await load(path.join(SCRIPTS, 'release.mjs'));
  const stamps = release.readStamps();
  const artifacts = release.shippedArtifacts();
  const stale = [];
  const missing = [];
  for (const file of artifacts) {
    const rel = contract.toPosix(SRC, file);
    if (!(rel in stamps)) missing.push(rel);
    else if (stamps[rel] !== release.contentHash(read(file))) stale.push(rel);
  }
  const orphans = Object.keys(stamps).filter((rel) => !artifacts.some((file) => contract.toPosix(SRC, file) === rel));
  const hint = 'expected until the release is cut: run node src/scripts/release.mjs <version>';
  ok(missing.length === 0, `every shipped artifact has a stamp (${missing.length} missing; ${hint})`, missing.slice(0, 10));
  ok(stale.length === 0, `every stamp matches its artifact's content (${stale.length} stale; ${hint})`, stale.slice(0, 10));
  ok(orphans.length === 0, `no stamp names an artifact that no longer ships (${orphans.length}; ${hint})`, orphans.slice(0, 10));
  ok(release.contentHash('---\nversion: 1.0.0\nuse-when: "x y z w"\n---\nbody\n') === release.contentHash('---\nversion: 2.0.0\nuse-when: "x y z w"\n---\nbody\n'), 'the content hash ignores the version line, so stamping converges');
});

section('version', () => {
  const protocol = String(contract.readArtifact(path.join(SRC, 'protocol.md')).fields.version);
  const specs = /^\*\*Version:\*\*\s*(\S+)/m.exec(read(path.join(REPO, 'specs.md')))?.[1];
  for (const file of ['claude/.claude-plugin/plugin.json', 'codex/plugin.json', 'antigravity/plugin.json', 'grok/plugin.json']) {
    eq(json(read(path.join(SRC, 'adapters', ...file.split('/'))))?.version, protocol, `adapters/${file} declares protocol.md's version (expected to differ until node src/scripts/release.mjs ${protocol} runs)`);
  }
  eq(specs, protocol, 'specs.md declares protocol.md\'s version');
  ok(read(path.join(REPO, 'CHANGELOG.md')).includes(protocol), `CHANGELOG.md has an entry for ${protocol}`);
});

section('board', async () => {
  // A vision with a map and milestones, one effort merged, one in flight with
  // a level, a question waiting, and HTML where a person might type it.
  const repo = installedRepo('board');
  const aep = aepIn(repo);
  write(repo, '.aep/visions/launch.md', [
    '---', 'status: active', '---', '', '# Vision', '', 'Launch.', '', '# Efforts', '',
    '| Effort | Depends on |', '| --- | --- |',
    '| done-thing: the first thing | - |',
    '| doing-thing: the thing being built <img src=x onerror=alert(1)> | done-thing |',
    '| later-thing: the thing after it | doing-thing |',
    '| fresh-thing: a thing nothing holds up | - |',
    '', '# Milestones', '', '| Milestone | Efforts |', '| --- | --- |',
    '| M1 the start | done-thing, doing-thing |', '| M2 the rest | later-thing |', '',
  ].join('\n'));
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'vision');
  draft(repo, 'done-thing', ['it works'], 'vision: launch\neffort: low\n');
  let r = aep(repo, 'open', 'done-thing');
  tick(path.join(r.out.surface, '.aep', 'efforts', '1-done-thing', 'spec.md'));
  aep(repo, 'close', 'done-thing');
  git(repo, 'merge', '-q', '--no-ff', '-m', 'feat: the done thing', '1-done-thing');
  draft(repo, 'doing-thing', ['one', 'two', 'three'], 'vision: launch\neffort: medium\n');
  const scratch = path.join(repo, '.aep', 'scratch', 'doing-thing', 'spec.md');
  fs.writeFileSync(scratch, `${read(scratch)}- Decide <script>alert(2)</script> before the demo\n- Pick the palette for the map,\n  wrapped onto a second line\n`, 'utf8');
  r = aep(repo, 'open', 'doing-thing');
  const surface = r.out.surface;
  const spec = path.join(surface, '.aep', 'efforts', '2-doing-thing', 'spec.md');
  fs.writeFileSync(spec, read(spec).replace('- [ ] one', '- [x] one: done'), 'utf8');

  // The default path is the main checkout's, even run from a worktree.
  r = aep(surface, 'board');
  const page = path.join(repo, '.aep', 'scratch', 'board', 'index.html');
  ok(r.code === 0 && fs.existsSync(page) && path.resolve(r.out.path) === path.resolve(page), 'aep board writes the page to the main checkout\'s .aep/scratch/board/', r.out);
  ok(typeof r.out.summary === 'string' && r.out.summary.includes(r.out.path), 'aep board says where the page is', r.out);
  const html = read(page);
  const row = (slug) => (html.match(/<li class="row r-\w+ s-\w+">[\s\S]*?<\/li>/g) ?? []).find((item) => item.includes(`data-slug="${slug}"`)) ?? '';
  const past = /<div class="past">[\s\S]*?<\/div>/.exec(html)?.[0] ?? '';
  ok(/>Landed</.test(past) && past.includes('data-slug="done-thing"') && !row('done-thing'), 'the map lists a merged effort as landed, apart from what is still to land', past);
  ok(/r-flight s-waiting/.test(row('doing-thing')) && />Needs you</.test(row('doing-thing')) && /#2 · Doing thing/.test(row('doing-thing')), 'the map shows an open effort by the name and state of its lane', row('doing-thing'));
  ok(/r-blocked/.test(row('later-thing')) && />Held up</.test(row('later-thing')) && /after #2 · Doing thing/.test(row('later-thing')), 'the map shows an effort whose dependency has not merged as held up, and by what', row('later-thing'));
  ok(/r-ready/.test(row('fresh-thing')) && />Ready to start</.test(row('fresh-thing')), 'the map shows an effort with nothing in its way as ready to start', row('fresh-thing'));
  const milestones = /<ol class="milestones"[\s\S]*?<\/ol>/.exec(html)?.[0] ?? '';
  ok(/M1 the start[\s\S]*?1 of 2 landed/.test(milestones) && /M2 the rest[\s\S]*?0 of 1 landed/.test(milestones), 'each milestone shows how many of the efforts it names landed', milestones);
  const lane = /<li class="lane [\s\S]*?\n<\/li>/.exec(html)?.[0] ?? '';
  ok(/<h3><span>#2<\/span> Doing thing<\/h3>/.test(lane) && /<dt>Checks<\/dt>[\s\S]*?<b>1<\/b> of 3/.test(lane) && /medium reasoning effort/.test(lane) && !/vision launch/.test(lane), 'an open effort\'s lane shows its checks and level, and its vision only where there are several', lane);
  const cellsOf = (text, label) => (new RegExp(`<span class="cells" role="img" aria-label="${label}">(.*?)</span>`).exec(text)?.[1].match(/<i[^>]*>/g) ?? []).map((cell) => /s-(\w+)/.exec(cell)?.[1] ?? '');
  eq(cellsOf(lane, 'stage 3 of 5: prove'), ['done', 'done', 'waiting', '', ''], 'its bar is a cell for each of the five stages: done behind it, the one it is in by its state, the rest empty');
  ok(/<span class="names" aria-hidden="true"><span>Plan<\/span><span>Build<\/span><span class="here">Prove<\/span><span>Review<\/span><span>Land<\/span><\/span>/.test(lane), 'and each cell has its stage\'s name under it, the current one marked', lane);
  eq([cellsOf(lane, '1 of 3 checks'), cellsOf(html, 'Vision launch: [^"]*|[^"]*1 landed, 1 under way, 1 ready to start, 1 held up')], [['done', '', ''], ['done', 'running', '', '']], 'checks have a cell each, and a vision a cell for every effort on its map');
  ok(/<h1>Doing thing needs you<\/h1>/.test(html) && html.indexOf('id="waiting"') < html.indexOf('id="flight"') && html.indexOf('id="flight"') < html.indexOf('id="next"') && html.indexOf('id="next"') < html.indexOf('id="merges"'), 'the page opens with what needs the human, then what is under way, next and landed');
  ok((html.match(/<section\b/g) ?? []).length === (html.match(/<section\b[^>]*><h2 /g) ?? []).length, 'every section has the same shape: its heading first, then what it holds');
  ok(/<b>1<\/b> landed in 30 days/.test(html) && /1 landed \(1-done-thing\)/.test(html), 'the chart counts the merged effort in its window, by name', html.slice(html.indexOf('id="merges"'), html.indexOf('id="merges"') + 400));
  const asks = html.slice(html.indexOf('id="waiting"'), html.indexOf('id="flight"'));
  ok(/<li><h3>Decide &lt;script&gt;alert\(2\)&lt;\/script&gt; before the demo<\/h3><\/li>/.test(asks), 'a Needs you item waits on the human, escaped', asks);
  ok(/<li><h3>Pick the palette for the map, wrapped onto a second line<\/h3><\/li>/.test(asks), 'a Needs you item wrapped over two lines waits whole', asks);
  ok(/Reasoning effort is capped at high/.test(html), 'the page says the effort cap', html.slice(0, 200));
  ok(!html.includes('<img src=x') && html.includes('&lt;img src=x onerror=alert(1)&gt;') && !html.includes('<script>alert'), 'HTML in a vision or a spec is escaped');
  const scripts = html.match(/<script\b[^>]*>/g) ?? [];
  ok(scripts.length === 1 && !/\bsrc=/.test(scripts[0]), 'the page carries one inline script and no script file', scripts);
  ok(!/<(img|script|iframe|link|source|video|audio|embed|object)\b[^>]*\b(src|href|data)=["']?(https?:)?\/\//i.test(html) && !/url\(\s*["']?(https?:)?\/\//i.test(html) && !/@import/i.test(html), 'the page loads nothing from the network');
  ok(/<time datetime="\d{4}-\d\d-\d\dT[^"]+Z"[^>]*data-ago>/.test(html), 'the build time is a <time> the page makes relative when read');

  // --out writes elsewhere.
  const out = tempDir('board-out');
  r = aep(repo, 'board', '--out', out);
  ok(r.code === 0 && fs.existsSync(path.join(out, 'index.html')), 'aep board --out writes the page to the directory given', r.out);

  // The project's hook adds a section, and gets the board to build it from.
  write(repo, '.aep/board.mjs', [
    'export async function sections(context) {',
    '  const rows = context.visions[0].rows.length;',
    '  return [{ title: \'Ours <i>too</i>\', html: `<p id="hooked">${context.escape(\'<b>\')} ${rows} ${context.merges.window.count} ${context.board.efforts.length}</p>` }];',
    '}', '',
  ].join('\n'));
  r = aep(repo, 'board');
  let text = read(page);
  ok(r.code === 0 && r.out.hook === 'ok' && text.includes('<p id="hooked">&lt;b&gt; 4 1 1</p>') && text.includes('Ours &lt;i&gt;too&lt;/i&gt;'), 'a project hook\'s section appears, built from the context, its title escaped', r.out);

  fs.rmSync(path.join(repo, '.aep', 'board.mjs'));

  // The cap is one line, never with the
  // person's own path, since the page is shared.
  const noticed = read(page);
  ok(/Reasoning effort is capped at \w+\./.test(noticed) && !noticed.includes(ENV.AEP_HOME), 'the page says the cap in one line, and no path of this machine');

  // A flag with no value stops, as every command does.
  r = aep(repo, 'board', '--out');
  ok(r.code === 1 && /--out needs a value/.test(r.out?.stop ?? ''), 'aep board --out with no value stops with a reason', r);

  // A squash merge adds the spec in one commit on the base, and counts.
  draft(repo, 'squashed-thing', ['done'], 'vision: launch\n');
  r = aep(repo, 'open', 'squashed-thing');
  tick(path.join(r.out.surface, '.aep', 'efforts', '3-squashed-thing', 'spec.md'));
  aep(repo, 'close', 'squashed-thing');
  git(repo, 'merge', '-q', '--squash', '3-squashed-thing');
  git(repo, 'commit', '-q', '-m', 'feat: the squashed thing');
  r = aep(repo, 'board');
  text = read(page);
  ok(r.code === 0 && r.out.merged_in_window === 2 && /<b>2<\/b> landed in 30 days/.test(text) && /<span>The squashed thing<\/span><span class="chips"><span class="chip">#3<\/span>/.test(text), 'a squash merge is counted and listed with the latest that landed, its number apart', { out: r.out, html: text.slice(text.indexOf('class="stops'), text.indexOf('class="stops') + 500) });

  // Links: only http, https, mailto and relative targets are kept.
  write(repo, '.aep/visions/links.md', [
    '---', 'status: active', '---', '', '# Vision', '', 'Links.', '', '# Efforts', '',
    '| Effort | Depends on |', '| --- | --- |',
    '| a: [scripted](javascript:alert%281%29) | - |',
    '| b: [controlled](\u0001javascript:alert%281%29) | - |',
    '| c: [inlined](data:text/html,hi) | - |',
    '| d: [the web](https://example.com/page) | - |',
    '| e: [beside it](../docs/page.md) | - |', '',
  ].join('\n'));
  r = aep(repo, 'board');
  text = read(page);
  ok(r.code === 0 && text.includes('<a href="https://example.com/page">the web</a>') && text.includes('<a href="../docs/page.md">beside it</a>'), 'a link to http(s) or a relative path is kept');
  ok(!/href="[^"]*(javascript|data:)/i.test(text) && !/href="\u0001/.test(text) && ['Scripted', 'Controlled', 'Inlined'].every((label) => new RegExp(`>${label}<`, 'i').test(text)), 'a javascript:, a control-prefixed or a data: link keeps its words and loses its target', text.match(/href="[^"]*"/g));

  // A repository with no vision, and one with no commit yet, still get a page.
  const plain = installedRepo('board-plain');
  r = aepIn(plain)(plain, 'board');
  const plainPage = path.join(plain, '.aep', 'scratch', 'board', 'index.html');
  ok(r.code === 0 && fs.existsSync(plainPage) && /<h1>All quiet<\/h1>/.test(read(plainPage)) && /Nothing is under way/.test(read(plainPage)), 'a repository with no vision gets a page that says so', r.out);
  // A question written as a paragraph needs the human as much as a bullet does.
  draft(plain, 'asked', ['it works']);
  const askedAt = path.join(aepIn(plain)(plain, 'open', 'asked').out.surface, '.aep', 'efforts', '1-asked', 'spec.md');
  const needs = (text) => { fs.writeFileSync(askedAt, read(askedAt).replace(/# Needs you\n[\s\S]*$/, `# Needs you\n\n${text}\n`)); return aepIn(plain)(plain, 'status', '--json').out.boards[0].efforts[0].waiting; };
  eq(['**Which limit** should warn?\nI suggest 22 knots.', '- one\n  more\n- two\n\nAn aside.', 'None.', 'Nothing yet.', 'What only the human can settle or run. Empty means nothing.', '```\ncode\n```', '<!-- a note -->', 'Nothing else merges until you pick a name.'].map(needs), [['**Which limit** should warn? I suggest 22 knots.'], ['one more', 'two'], [], [], [], [], [], ['Nothing else merges until you pick a name.']], 'what needs the human is read from bullets, or from paragraphs where there are none');
  const empty = tempDir('board-empty');
  git(empty, 'init', '-q', '-b', 'main');
  node(path.join(SCRIPTS, 'install.mjs'), ['--into', empty, '--adapters', 'claude']);
  r = aepIn(empty)(empty, 'board');
  const emptyPage = path.join(empty, '.aep', 'scratch', 'board', 'index.html');
  ok(r.code === 0 && fs.existsSync(emptyPage) && /<h1>All quiet<\/h1>/.test(read(emptyPage)) && /Nothing has landed|No effort has landed yet/.test(read(emptyPage)), 'a repository with no commit yet gets a page', r);
  // The head of the page, from boards made up here: whom it names, and what its counts count.
  const { renderPage } = await load(path.join(SCRIPTS, 'board-render.mjs'));
  const { wordsIn: glassWords } = await load(path.join(SCRIPTS, 'glass.mjs'));
  const laneOf = (name, asks = true) => ({ effort: name, name: `#${name.split('-')[0]} \u00b7 ${name.split('-')[1]}`, status: 'accepted', stage: 'build', stage_index: 1, waiting: asks ? ['which?'] : [], checks: { ticked: 0, total: 1 } });
  const drawnOf = ({ efforts = [], others = [], visions = [] }) => {
    const groups = [...efforts.filter((one) => one.waiting.length).map((one) => ({ name: one.effort, code: true, items: one.waiting })), ...others.map((name) => ({ name, items: ['x'] }))];
    return renderPage({ repoName: 'r', now: Date.now(), base: null, commits: [], window: { count: 2, days: [], from: 0, to: 0 }, windowDays: 30, stages: ['plan', 'build', 'prove', 'review', 'land'], levels: [], board: { efforts, effort_cap: null }, visions, groups, waitingCount: groups.length, outcomes: {}, mergedAt: {}, notes: {}, hook: { sections: [] } });
  };
  const headline = (given) => /<h1>([^<]*)/.exec(drawnOf(given))[1];
  eq([headline({ efforts: [laneOf('1-a'), laneOf('2-b')], others: ['Disk'] }), headline({ efforts: ['1-a', '2-b', '3-c'].map((name) => laneOf(name)), others: ['Effort cap'] }), headline({ others: ['Disk'] }), headline({ efforts: [laneOf('1-a'), laneOf('2-a')] }), headline({ efforts: [laneOf('1-a'), laneOf('2-b', false)] })],
    ['A, B and the disk need you', '3 efforts and the effort cap need you', 'The disk needs you', '#1 and #2 need you', 'A needs you'], 'the headline counts only efforts as efforts, and tells two of one name apart');
  const mapRow = (slug, state, more = {}) => ({ slug, outcome: 'o', deps: [], state, effort: slug, ...more });
  const mapped = { visions: [{ slug: 'v', title: 'V', milestones: null, rows: [...Array.from({ length: 12 }, (_, i) => mapRow(`${i + 1}-m`, 'merged')), ...Array.from({ length: 9 }, (_, i) => mapRow(`later${i}`, 'blocked', { waitsOn: ['1-m'] }))] }] };
  const landedIn = (given) => /<b>Landed<\/b><strong>([\s\S]*?)<\/strong>/.exec(drawnOf(given))[1].replace(/<[^>]*>/g, '');
  const small = (state) => ({ visions: [{ slug: 'v', title: 'V', milestones: null, rows: [mapRow('1-m', state)] }] });
  eq([landedIn(small('merged')), landedIn(small('ready'))], ['1 on the map', '2 in 30 days'], 'more landed lately than the maps hold is said, and never shown as nothing');
  eq([landedIn(mapped), landedIn({})], ['12', '2 in 30 days'], 'the road counts what landed as the strip under it does, and says how far back where it counts days');
  eq(glassWords('<style>.a{b:c}</style><p>81%</p><script>const a = 1;</script>'), '81%', 'and never a style or a script');
  const inWords = drawnOf(mapped).split('-->')[0];
  eq(Array.from({ length: 9 }, (_, i) => `later${i}`).filter((slug) => !inWords.toLowerCase().includes(slug)), [], 'the words for an agent hold the map too, so nothing on the page is missing from them');
});

section('board-hook', () => {
  const repo = installedRepo('board-hook');
  const aep = aepIn(repo);
  const page = path.join(repo, '.aep', 'scratch', 'board', 'index.html');
  let r;
  let text;

  // A hook that throws, or returns the wrong shape, is reported on the page.
  write(repo, '.aep/board.mjs', 'export async function sections() {\n  throw new Error(\'boom <x>\');\n}\n');
  r = aep(repo, 'board');
  text = read(page);
  ok(r.code === 0 && r.out.hook === 'failed' && text.includes('the project&#39;s board hook failed: boom &lt;x&gt;') && text.includes('id="flight"'), 'a hook that throws is reported on the page and the board is still written', r.out);
  write(repo, '.aep/board.mjs', 'export function sections() {\n  return { title: \'no\' };\n}\n');
  r = aep(repo, 'board');
  ok(r.code === 0 && /board hook failed: it returned object, not an array/.test(read(page)), 'a hook that returns the wrong shape is reported on the page', r.out);

  // A hook cannot hang the build or end it: it runs in a process of its own,
  // killed at the timeout, and whatever it does the page is written.
  const hooked = (source) => {
    write(repo, '.aep/board.mjs', source);
    fs.rmSync(page, { force: true });
    const started = Date.now();
    const result = node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['board'], { cwd: repo, env: { ...ENV, AEP_BOARD_HOOK_TIMEOUT_MS: '3000' } });
    return { code: result.code, out: json(result.stdout) ?? result.stdout, seconds: (Date.now() - started) / 1000, html: fs.existsSync(page) ? read(page) : '' };
  };
  const cases = [
    ['never settles at import', 'await new Promise(() => {});\nexport function sections() {\n  return [];\n}\n', /board hook failed: it ended with exit code \d+ before returning its sections/],
    ['never settles in sections()', 'export function sections() {\n  return new Promise(() => {});\n}\n', /board hook failed: it ended with exit code \d+ before returning its sections/],
    ['keeps a timer alive without answering', 'export async function sections() {\n  await new Promise((done) => setTimeout(done, 60000));\n  return [];\n}\n', /board hook failed: it took longer than 3 seconds/],
    ['calls process.exit', 'export function sections() {\n  process.exit(0);\n}\n', /board hook failed: it ended with exit code 0 before returning its sections/],
    ['prints more than 64 MB', 'process.stdout.write(\'x\'.repeat(65 * 1024 * 1024));\nexport function sections() {\n  return [];\n}\n', /board hook failed: it printed more than 64 MB/],
  ];
  for (const [what, source, said] of cases) {
    const result = hooked(source);
    ok(result.code === 0 && result.out?.hook === 'failed' && said.test(result.html) && result.html.includes('id="flight"') && result.seconds < 15, `a hook that ${what} is reported on the page, and the build ends`, { ...result, html: result.html.slice(result.html.indexOf('class="fail"'), result.html.indexOf('class="fail"') + 200) });
  }
  const ticking = hooked('setInterval(() => {}, 1000);\nexport function sections() {\n  return [{ title: \'Ticking\', html: \'<p id="ticking">on</p>\' }];\n}\n');
  ok(ticking.code === 0 && ticking.out?.hook === 'ok' && ticking.html.includes('<p id="ticking">on</p>') && ticking.seconds < 12, 'a hook that leaves an interval open still answers, and the build does not wait on it', { code: ticking.code, out: ticking.out, seconds: ticking.seconds });
});

section('page', async () => {
  const page = await load(path.join(SCRIPTS, 'page.mjs'));
  const glass = await load(path.join(SCRIPTS, 'glass.mjs'));
  const { SKETCHES, sketch, flow } = await load(path.join(SCRIPTS, 'sketches.mjs'));
  const given = {
    landed: { can: 'A table is saved as `CSV`.', before: 'It was copied by hand.', beforeDrawn: ['person: You copy it', '!page: A row is lost'], after: 'One press saves it.', afterDrawn: ['screen: You press', 'page: All of it'], note: 'Only tables.' },
    needs: { question: 'Which separator?', drawn: ['data: Your rows', 'page: One file'], options: [{ name: 'Comma', draw: 'list', get: 'Every tool reads it.', cost: 'Quotes', more: 'It can change later.' }, { name: 'Tab', get: 'No quotes.' }], recommend: 'Comma', why: 'It is common.', meanwhile: 'I build on it.' },
    blocked: { cause: 'The key is refused.', drawn: ['phone: A booking', '!key: The test key', 'page: The receipt'], tried: [{ what: 'Ran it again', result: 'the same' }], out: 'Accept the terms.', by: 'you', meanwhile: 'The rest goes on.' },
    plan: { goal: 'It opens offline.', drawn: ['cloud: It is kept', 'phone: It opens'], steps: [{ name: 'Keep it', draw: 'phone', does: 'Save it.', see: 'It opens.' }, { name: 'Try it', does: 'Open 20.' }], cost: 'One pull request.', risk: 'It gets old.', question: 'Start?' },
  };
  const facts = { title: '#3 · CSV', checks: [{ done: true, text: 'it opens: 12 tests' }, { done: true, text: 'it saves' }], vision: { title: 'Tables', merged: 3, total: 8 }, unblocks: [{ title: '#4 · Import', running: true, outcome: 'read it back' }, { title: 'Print', running: false }] };
  const both = Object.fromEntries(Object.entries(given).map(([kind, input]) => [kind, page.reportPage(kind, input, facts)]));
  // Every word the agent gave is in both forms.
  const words = (value) => (typeof value === 'string' ? [value.replace(/^!?[a-z]+: /, '')] : Array.isArray(value) ? value.flatMap(words) : Object.entries(value).filter(([key]) => !['by', 'draw'].includes(key)).flatMap(([, item]) => words(item)));
  const seen = (html) => glass.wordsIn(html.slice(html.indexOf('</style>')));
  eq(Object.entries(given).flatMap(([kind, input]) => words(input).flatMap((text) => [both[kind].markdown.includes(text) ? null : `${kind}, Markdown: ${text}`, seen(both[kind].html).replace(/\s+/g, ' ').includes(text.replace(/`/g, '').slice(0, text.includes('`') ? 16 : 99)) ? null : `${kind}, page: ${text}`])).filter(Boolean), [], 'each kind says all it was given, on its page and in Markdown');
  eq(Object.values(both).map(({ markdown }) => markdown.split('\n')[0]), ['### \u2705 Landed · #3 · CSV', '### \u270b Needs you · #3 · CSV', '### \u26d4 Blocked · #3 · CSV', '## \u{1F9ED} Plan · #3 · CSV'], 'and opens with its own heading');
  ok(/`■■■□□□□□` 3 of 8 landed in Tables/.test(both.landed.markdown) && /You copy it \u2192 \*\*A row is lost\*\* \(it stops here\)/.test(both.landed.markdown) && /`■■` 2 of 2 checks met/.test(both.landed.markdown) && /\*\*Unblocks:\*\* #4 · Import, running/.test(both.landed.markdown) && /it opens: 12 tests/.test(both.landed.html), 'a landed effort has its checks, its vision and what waited for it, from the repository', both.landed.markdown);
  for (const [kind, { html, markdown }] of Object.entries(both)) {
    ok(!/<script|<link|<img|https?:|url\(|@import/i.test(html) && html.length < 9500, `${kind}: its page loads nothing, runs nothing and is short`, html.length);
    eq([style.strangeMarks(markdown), style.strangeMarks(html), style.straysOf(markdown), style.straysOf(html)], [[], [], [], []], `${kind}: both are in the one style`);
  }
  // Nothing waits behind a press.
  eq(Object.entries(both).filter(([, { html }]) => /<(?:input|label|menu|details|summary|button|select|a)\b|cursor:pointer/.test(html)).map(([kind]) => kind), [], 'no report has anything to press: all it says is in the open');
  // One set of sketches, each named on the page that tells of them.
  const frames = SKETCHES.map((name) => sketch(name));
  ok(SKETCHES.length === new Set(frames).size && frames.every((svg) => svg.startsWith('<svg viewBox="0 0 84 72" aria-hidden="true">') && !/#[0-9a-f]{3}|rgb|style=|fill=|stroke=|<text/.test(svg) && /class="(?:line|line c|full|soft)"/.test(svg)), 'every sketch has the one frame and line, and no colour of its own');
  const explainPage = read(path.join(SRC, 'skills', 'explain.md'));
  eq(SKETCHES.filter((name) => !explainPage.includes(`\`${name}\``)), [], 'and is named where an agent looks for one');
  ok(explainPage.includes(`The ${SKETCHES.length} sketches`) && read(path.join(REPO, 'CHANGELOG.md')).includes(`${SKETCHES.length} small drawings`), 'as many as the pages say');
  eq(sketch('constructor'), '', 'a name that is none draws nothing');
  eq([...both.blocked.html.matchAll(/<div(?: class="([\w ]+)")?><svg/g)].map((m) => m[1] ?? ''), ['', 'r', 'n off'], 'a row shows where it breaks, in red, and what is never reached after it');
  ok(/Every tool reads it\.[\s\S]*Why this one<\/small> It is common\./.test(both.needs.html), 'why one is recommended stands with it');
  const bare = page.reportPage('needs', { question: 'Which?', why: 'Both work.' }, {});
  ok(bare.html.includes('<p>Both work.</p>') && bare.markdown.includes('Both work.'), 'and is said where there are no options to stand with');

  // The road: every stage, who stands there, what needs the human first, and no name twice.
  const stages = ['plan', 'build', 'prove', 'review', 'land'];
  const way = glass.road({ stages, next: 2, landed: 0, efforts: [{ at: 1, tone: 'b', id: '#1', name: 'A', word: 'running' }, { at: 1, tone: 'y', id: '#2', name: 'B', word: 'needs you' }, { at: 1, tone: 'b', id: '#3', name: 'C', word: 'running' }, { at: 1, tone: 'b', id: '#4', name: 'D', word: 'running' }, { at: 1, tone: 'r', id: '#5', name: 'E', word: 'stopped' }] });
  eq([[...way.matchAll(/<li class="(\w+)">/g)].map((m) => m[1]).join(' '), [...way.matchAll(/<p class="(\w)"><u>(.*?)<\/u> <b>(.*?)<\/b>/g)].map((m) => `${m[1]} ${m[2]} ${m[3].replace(/<[^>]*>/g, '')}`), /Landed/.test(way), /<b>Up next<\/b><strong>2<\/strong>/.test(way)], ['n off y off off off', ['y needs you #2 B', 'r stopped #5 E', 'b running #1, #3, #4'], false, true], 'the road has each stage, what needs you first, those in one state together with the state said once, and an end only where something is there');
  const full = glass.road({ stages, efforts: Array.from({ length: 12 }, (_, i) => ({ at: 0, tone: 'b', id: `#${i + 1}`, name: 'x', word: 'running' })) });
  ok((full.match(/<p\b/g) ?? []).length === 1 && /<u>running<\/u> <b>.*#5<\/span> and 7 more<\/b>/.test(full), 'twelve at one stage are five numbers and how many more', full);

  // No page needs a legend: a tone stands beside its word, and nothing says what can be pressed.
  ok(Object.values(both).every(({ html }) => !/class="(?:key|press)"|[Pp]ress (?:a step|for more|to filter)/.test(html)), 'no page has a key, or says that something can be pressed');
  const silent = Object.entries(both).flatMap(([kind, { html }]) => [...html.matchAll(/<(?:div|header) class="(?:s|call) (?:old|g|b|y|r)">([\s\S]*?)<\/(?:div|header)>/g)].filter(([, inside]) => !/<b class="t">|<h1>|<u class=/.test(inside)).map(([whole]) => [kind, whole.slice(0, 80)]));
  eq(silent, [], 'and every coloured card opens with its word');
  const steps = glass.chatPage({ title: 't', body: `<section><h2>a</h2><steps><step><b>Turn on &gt; off</b>1</step><step class='g' on><b>Two</b>2</step></steps><steps>${'<step><b>x</b>y</step>'.repeat(8)}</steps><div class="flow"><draw is="phone">You book</draw><draw class="r" is='key'>The key</draw></div></section>` });
  eq([...steps.slice(steps.indexOf('</style>')).matchAll(/<li(?: class="(\w)")?><b class="no">(\d)<\/b><b class="name">([^<]*)<\/b>/g)].slice(0, 3).map((m) => [m[1] ?? '', m[2], m[3]]), [['', '1', 'Turn on &gt; off'], ['g', '2', 'Two'], ['', '1', 'x']], 'steps are numbered, side by side, whatever their names hold');
  ok((steps.match(/<b class="no">/g) ?? []).length === 10 && !/<steps?\b|<draw/.test(steps), 'none of them is lost');
  ok(steps.includes(`<div>${sketch('phone')}You book</div>`) && steps.includes(`<div class="r">${sketch('key')}The key</div>`), 'a sketch is drawn by its name, its words under it');
  ok(!/table\{|\.lane|kbd|\.rail|\.road/.test(both.needs.html) && /\.flow/.test(glass.slim('<div class="flow">')), 'a page has the style of the parts it uses, and no other');

  // What the agent gives is checked, each problem named, and never read as markup.
  const problems = (kind, input) => page.inputProblems(kind, input).join('; ');
  eq([problems('needs', { question: 'a', recommend: 'x', options: [{ name: 'b', get: 'c' }] }), problems('needs', { question: 'a', options: [{ name: 'b' }] }), problems('blocked', { cause: 'a', out: 'b', by: 'me' }), problems('plan', { goal: 'a', step: [] }), problems('landed', {}), problems('plan', { goal: 'a', steps: Array(8).fill({ name: 'a', does: 'b' }) })],
    ['recommend is "x", which is no option\'s name', 'options, item 1: get is missing', 'by is "me", one of: you, agent', '"step" is not one of title, goal, drawn, steps, cost, risk, question', 'can is missing', 'steps is a list of 1 to 7'], 'what is wrong with the words is named');
  eq([problems('needs', { question: 'a', drawn: ['fone: x'] }).slice(0, 40), problems('needs', { question: 'a', drawn: 'phone: x' }), problems('plan', { goal: 'a', steps: [{ name: 'a', does: 'b', draw: 'constructor' }] }).slice(0, 47), problems('landed', { can: 'a', before: 'b' }), problems('landed', { can: 'a', afterDrawn: ['phone: x'] })],
    ['drawn has "fone: x", which is no "<sketch>', 'drawn is a list of 1 to 5, each "phone: its words"', 'steps, item 1: draw is "constructor", no sketch:', 'after is missing: the two are shown side by side', 'afterDrawn needs after, its words'].map((line, i) => (i === 0 ? line.slice(0, 40) : i === 2 ? line.slice(0, 47) : line)), 'and so is a sketch there is not, and a before without its after');
  const sharp = page.reportPage('plan', { goal: '<img src=x onerror=alert(1)>', steps: [{ name: '"><b onclick=x>', does: '<script>' }] }, { title: '</title><script>' }).html;
  ok(!/<img|<script|<b onclick/.test(sharp.replace('onerror', '')), 'and what it says is text, never markup', sharp.slice(-900));

  // An explanation is the agent's own HTML, held to the look.
  const idea = '<section><h2>1. It stays</h2><p>You see less.</p><p>Why it does.</p><div class="k"><div class="s old">a</div><div class="s g">b</div></div><footer>One limit.</footer></section>';
  const body = `<header><h1>What changes</h1><p>One line.</p></header>${idea}`;
  eq(page.bodyProblems(body), [], 'a body in the order passes');
  for (const [what, bad, says] of [
    ['a script', `${body}<script>1</script>`, /loads or runs/], ['a handler', body.replace('<footer', '<footer onclick="x()"'), /loads or runs/], ['a picture from elsewhere', body.replace('<footer>', '<img src="https://x.y/a.png"><footer>'), /loads or runs/],
    ['a colour of its own', body.replace('class="s g"', 'style="color:#ff0000"'), /colour of its own/], ['one in a style block', `${body}<style>.a{fill:rgb(1,2,3)}</style>`, /colour of its own/],
    ['an idea with no words', body.replace('<p>Why it does.</p>', ''), /idea 1 starts/], ['no name', idea + idea, /opens with <header>/], ['eight ideas', body + idea.repeat(7), /8 ideas/], ['a loose emoji', body.replace('One limit.', '\u{1F680} soon'), /emoji/], ['steps with nothing in them', body.replace('<footer>', '<steps></steps><footer>'), /opened by its name/], ['a step with no name', body.replace('<footer>', '<steps><step><p>a</p></step></steps><footer>'), /opened by its name/],
    ['a handler behind a >', body.replace('<footer>', '<p title=">" onclick="x()">a</p><footer>'), /loads or runs/], ['a handler with no space before it', body.replace('<footer>', '<svg/onload=x()></svg><footer>'), /loads or runs/],
    ['a set of pictures', body.replace('<footer>', '<p srcset="https://x.y/a.png 1x">a</p><footer>'), /loads or runs/], ['a poster', body.replace('<footer>', '<p poster="a.png">a</p><footer>'), /loads or runs/], ['a picture in a style', `${body}<STYLE>.a{background:image-set("a.png" 1x)}</STYLE>`, /loads or runs/],
    ['a link out', body.replace('<footer>', '<svg><use href="https://x.y/a.svg#b"/></svg><footer>'), /loads or runs/], ['a tag that is none of a page\'s', body.replace('<footer>', '<iframe></iframe><footer>'), /loads or runs something \(<iframe>\)/],
    ['a button', body.replace('<footer>', '<input type="radio"><footer>'), /nothing here is pressed/], ['a fold', body.replace('<footer>', '<details><summary>More</summary><p>x</p></details><footer>'), /folds only a long log/], ['a sketch there is not', body.replace('<footer>', '<draw is="fone">x</draw><footer>'), /<draw is="fone"> is no sketch: agent/],
    ['markup in a step\'s name', body.replace('<footer>', '<steps><step><b><img src=x onerror=alert(1)></b>a</step></steps><footer>'), /loads or runs/], ['a script in a sketch\'s class', body.replace('<footer>', `<draw is="phone" class='r"><script>alert(1)</script><p x="'>a</draw><footer>`), /not written plainly/],
    ['a script behind a comment', body.replace('<footer>', '<!-- <p x=" --><script>1</script><p x="><footer>'), /not written plainly/], ['one behind a style', body.replace('<footer>', '<style>/* <p x=" */</style><script>1</script><p x="><footer>'), /not written plainly/], ['a tag left open', `${body}<img src=x onerror=alert(1) `, /not closed/],
    ...['<p x=a"b=" onclick=alert(1) c="">x</p>', "<svg x=a'b=' onload=alert(1) c=''></svg>", '<a x=a"b=" href=https://evil.example c="">x</a>'].map((part) => ['an attribute behind a stray quote', body.replace('<footer>', `${part}<footer>`), /not written plainly/]),
    ...['<p style="background:u&#x72;l(//e.example/a.png)">x</p>', '<p style="background:url&lpar;//e.example/a.png)">x</p>', '<svg><path mask="u&#114;l(//e.example/a.svg)"/></svg>', '<svg><path cursor="url(//e.example/a.cur), auto"/></svg>', '<a href="#x" ping="https://e.example">x</a>', '<svg><style>.a{background:u&#x72;l(//e.example/a.png)}</style></svg>', '<style>.a{background:image("//e.example/a.png")}</style>'].map((part) => [`${part.slice(0, 40)} loading from elsewhere`, body.replace('<footer>', `${part}<footer>`), /loads or runs/]),
  ]) ok(says.test(page.bodyProblems(bad).join('; ')), `${what} is refused, and named`, page.bodyProblems(bad));
  const raw = glass.chatPage({ title: 't', body: `<steps><step class='r"><script>1</script>'><b>x</b>a</step></steps><draw is="phone" class='g"><script>1</script>'>b</draw>` });
  ok(!/<img|<script/.test(raw), 'and what a step or a sketch is given is never markup on the page', raw.slice(raw.indexOf('</style>')));
  eq(page.bodyProblems(body.replace('<footer>', '<svg viewBox="0 0 9 9"><defs><g id="face"></g></defs><use href="#face"/></svg><style>.mine{display:flex;color:var(--c)}</style><footer>')), [], 'a drawing that reuses its own parts, and a layout of its own, pass');
  eq(page.bodyProblems(body.replace('What changes', 'What #143 changes').replace('<footer>', '<svg viewBox="0 0 9 9"><defs><marker id="arrow"></marker></defs><path class="line" fill="none" marker-end="url(#arrow)" d="M1 1h7"/></svg><details><summary>What it printed</summary><pre>x</pre></details><draw is="phone">You #abc</draw><footer>')), [], 'so do a number in a name, a part of its own used by name, a long log and a sketch');
  eq([page.bodyProblems('<section><h2>One idea</h2><p>What it is.</p><div class="flow"><draw is="phone">You book</draw></div></section>'), page.bodyProblems('<section><h2>One idea</h2></section>').length], [[], 1], 'one idea alone needs no header, and still its line');
  // What the skill shows is what the command takes, and its first line is the look of this release.
  const look = await load(path.join(SCRIPTS, 'look.mjs'));
  const [example, listed] = [...explainPage.matchAll(/```html\n([\s\S]*?)\n```/g)].map((m) => m[1]);
  const [line, ...rest] = example.split('\n');
  eq(line, look.LINKED, 'the skill links to the look this release serves: copy the line into src/skills/explain.md');
  eq(page.bodyProblems(rest.join('\n')), [], 'the example in the skill passes');
  const parts = listed.split(/<!--[^\n]*-->\n/).filter(Boolean);
  ok(parts.length === 8, 'and it has each part written out', parts.length);
  eq(parts.map((part) => page.bodyProblems(body.replace('<footer>', `${part}<footer>`)).join('; ')).filter(Boolean), [], 'and so does every component');
  const classes = new Set(parts.join('').match(/class="[^"]*"/g).flatMap((one) => one.slice(7, -1).split(' ')));
  eq([...classes].filter((name) => !new RegExp(`\\.${name}\\b`).test(glass.SLIM_ALL) || !new RegExp(`\\.${name}\\b`).test(look.LOOK)), [], 'each class a component uses is one the look has');

  // Written out, a page is its words and one link; the look it links to is a style alone, in a file named by what is in it.
  for (const [kind, { html, parts: made }] of Object.entries(both)) {
    const written = look.writtenPage(made);
    ok(written.startsWith(`${look.LINKED}\n`) && !/<style|<svg|aria-|<script|<img|\b(?:src|href)=(?!"https:\/\/cdn\.jsdelivr\.net\/gh\/saud-alnasser\/aep@main\/look\/[0-9a-f]{8}\.css")/.test(written) && (written.match(/https?:/g) ?? []).length === 1, `${kind}: written out it links to the look and loads nothing else`, written);
    ok(written.length < 2000 && written.length < html.length * 0.4, `${kind}: and is a third of the file`, [html.length, written.length]);
    const said = (text) => glass.wordsIn(glass.laidOut(text)).replace(/\s+/g, '');
    eq(said(written), said(look.lean(made.body)), `${kind}: and says all of it`);
    eq(look.writtenPage(made, 'whole'), html, `${kind}: whole, where the settings say so`);
  }
  eq(Object.entries(given).flatMap(([kind, input]) => words(input).filter((text) => !glass.wordsIn(look.writtenPage(both[kind].parts)).replace(/\s+/g, ' ').includes(text.replace(/`/g, '').slice(0, text.includes('`') ? 16 : 99))).map((text) => `${kind}: ${text}`)), [], 'a written page has every word it was given');
  const served = listFiles(path.join(REPO, 'look'));
  ok(served.includes(look.LOOK_FILE), 'the look is where the link leads', served);
  eq(served.filter((name) => name !== `${crypto.createHash('sha256').update(fs.readFileSync(path.join(REPO, 'look', name))).digest('hex').slice(0, 8)}.css`), [], 'and no look, this one or an older one, was changed after it was named');
  ok(!/@import|https?:(?!\/\/www\.w3\.org\/2000\/svg)|url\((?!"data:image\/svg\+xml,)|<script|javascript/i.test(look.LOOK), 'a look loads nothing itself');
  eq(SKETCHES.filter((name) => !look.LOOK.includes(`draw[is=${name}]{--a:`)), [], 'and draws every sketch');
  eq([look.LOOK, glass.SLIM_ALL].map((css) => (css.match(/\{/g) ?? []).length === (css.match(/\}/g) ?? []).length), [true, true], 'each rule of it is closed');

  // The command, in a repository.
  const repo = installedRepo('page');
  const aep = aepIn(repo);
  write(repo, '.aep/visions/alpha.md', '---\nstatus: active\ntitle: Tables\n---\n\n# Vision\n\nTables.\n\n# Efforts\n\n| Effort | Depends on |\n| --- | --- |\n| csv-export: rows out | - |\n| csv-import: rows in | csv-export |\n| print: on paper | csv-import |\n');
  draft(repo, 'csv-export', ['it exports', 'it opens'], 'title: CSV export\nvision: alpha\n');
  const opened = aep(repo, 'open', 'csv-export').out;
  const script = path.join(repo, '.aep', 'scripts', 'aep.mjs');
  const run = (input, ...args) => node(script, ['page', ...args, '--input', '-'], { cwd: repo, input });
  let r = run('{"can":"Saved."}', 'landed', 'csv-export');
  ok(r.code === 0 && /^### \u2705 Landed · #1 · CSV export\n/.test(r.stdout) && /`■□□` 1 of 3 landed in Tables/.test(r.stdout) && /`□□` 0 of 2 checks met/.test(r.stdout) && /Unblocks:\*\* Csv import, ready to start/.test(r.stdout) && !/Print/.test(r.stdout), 'landed reads the effort\'s checks, its vision and what waited for it', r);
  const file = /^show: (.*?) by its path, unread/m.exec(r.stdout)?.[1] ?? '';
  const kept = read(file);
  ok(/^<!doctype html>\n<!-- For an agent, all this page says:/.test(kept), 'its file opens with the words for an agent');
  eq([run('{"can":"Saved."}', 'landed', 'csv-export').stdout, read(file)], [r.stdout, kept], 'run again it says and writes the same');
  ok(git(repo, 'status', '--porcelain').split('\n').every((line) => !/pages/.test(line)), 'and it is never committed');
  // The Claude app opens a page by itself: whole, with a ground and room at its edges, and nothing it may not load.
  const inClaude = (input, ...args) => node(script, args, { cwd: repo, input, env: { ...ENV, CLAUDECODE: '1', CLAUDE_CODE_ENTRYPOINT: 'claude-desktop' } });
  r = inClaude('{"can":"Saved."}', 'page', 'landed', 'csv-export', '--input', '-');
  const own = read(/^show: publish (.*?\.html) as it stands, a private artifact titled "[^"\n]+"/m.exec(r.stdout)?.[1] ?? '');
  ok(/^html\{background:/m.test(own) && /data-theme=dark/.test(own) && !/(?:href|src)="http|url\(http/.test(own) && /Saved\./.test(own) && /Where the path is refused, run this again with --html/.test(r.stdout) && !/run this again with --html/.test(inClaude('{"can":"Saved."}', 'page', 'landed', 'csv-export', '--html', '--input', '-').stdout), 'in the Claude app the page is handed over as a file, whole, to open by itself', [r, own.slice(0, 400)]);
  r = inClaude('{"can":"Saved.","title":"Tables \\"by\\" row & column"}', 'page', 'landed', 'csv-export', '--input', '-');
  const titled = /a private artifact titled "([^"\n]+)"/.exec(r.stdout)?.[1] ?? '';
  ok(titled.startsWith(`${path.basename(repo)} · `) && titled.includes("Tables 'by' row & column") && /only they can open it, else a new one/.test(r.stdout), 'under a title that starts with its project, so no other project\'s page is replaced', r);
  const shot = write(repo, '.aep/scratch/shots/a.png', 'a picture');
  const { picturesIn } = await load(path.join(SCRIPTS, 'page.mjs'));
  const withPicture = picturesIn(`<img src="${path.resolve(shot).split(path.sep).join("/")}"> <img src="other">`, [shot]);
  ok(withPicture.includes(`src="data:image/png;base64,${Buffer.from('a picture').toString('base64')}"`) && withPicture.includes('src="other"'), 'and its pictures are in it, since it can read no file of this machine', withPicture);
  ok(!/^html\{background:/m.test(kept), 'and in a chat it has no ground of its own');
  const beat = /titled "([^"]+)"/.exec(inClaude('{}', 'catchup', 'alpha').stdout)?.[1] ?? '';
  ok(/Catch-up/.test(beat) && /Tables/.test(beat) && !/\d\d:\d\d/.test(beat), 'its title is the same each time, so a report takes the place of its last one', beat);
  r = inClaude('<section><h2>One</h2><p>It waits.</p></section>', 'page', 'explain', '--input', '-', '--html');
  ok(/show: publish the page below/.test(r.stdout) && !r.stdout.includes('jsdelivr'), 'written out it is whole there too', r);
  r = run('{"question":"Which?"}', 'needs', '--html');
  ok(r.code === 0 && r.stdout.startsWith('--- for you') && !/^### /m.test(r.stdout) && r.stdout.includes(`--- the page ---\n${look.LINKED}\n`) && /Which\?/.test(r.stdout), 'a report on no effort needs no name, and --html prints the page alone', r);
  eq(run('{"question":"Which?"}', 'needs', '--html').stdout, r.stdout, 'the same when run again');
  const local = write(repo, '.aep/settings.local.md', '---\npages: whole\n---\n');
  ok(/--- the page ---\n<!doctype html><html[\s\S]*<style>[\s\S]*<\/html>/.test(run('{"question":"Which?"}', 'needs', '--html').stdout), 'pages: whole keeps the style in the page');
  fs.rmSync(local);
  r = run(body, 'explain');
  ok(r.code === 0 && /pages[\\/]explain\.html/.test(r.stdout) && !/^#/.test(r.stdout), 'explain takes HTML', r);
  for (const [args, input, says] of [[['other'], '{}', /kind is one of landed, needs, blocked, plan, version, explain/], [['landed'], '{"can":"x"}', /name it|one effort/], [['needs', 'nope'], '{"question":"x"}', /no vision or effort is named nope/], [['needs'], 'x', /could not be read as JSON/], [['explain'], '<p>x</p>', /opens with <header>/]]) {
    r = run(input, ...args);
    ok(r.code === 1 && says.test(r.stdout + r.stderr), `page ${args.join(' ')} is refused, with the reason`, r);
  }
});

section('board-live', async () => {
  const glass = await load(path.join(SCRIPTS, 'glass.mjs'));
  const { CSS } = await load(path.join(SCRIPTS, 'board-render.mjs'));
  const reportCss = /const SLIM = \[([\s\S]*?)\n\]\.map/.exec(read(path.join(SCRIPTS, 'glass.mjs')))[1];

  // One scale: a page's spaces and sizes of text are the shared ones.
  const own = (css) => (css.match(/(?:^|[;{\s])(?:padding|margin|gap|row-gap|column-gap|font(?:-size)?)(?:-\w+)*:[^;}]*\d(?:rem|em)\b[^;}]*/g) ?? []).map((rule) => rule.trim());
  eq([own(CSS.replace(glass.TOKENS, '')), own(reportCss)], [[], []], 'no page has a space or a text size of its own: they are the eight and the seven of glass.mjs');
  ok(own('.a{padding:1.1rem}').length === 1, 'and one that had would be seen');
  ok(/prefers-reduced-transparency:reduce/.test(glass.PARTS) && /prefers-contrast:more/.test(glass.PARTS) && /prefers-reduced-transparency:reduce/.test(CSS) && /prefers-reduced-motion:reduce/.test(CSS), 'less transparency, more contrast and less motion are each answered');
  ok(!/var\(--(?:s\d|t\d|ink|solid|done|running|waiting|stopped)/.test(glass.SLIM_ALL) && glass.SLIM_ALL.includes(`--g:${/--done:([^;]*)/.exec(glass.TOKENS)[1]};`) && !/undefined/.test(glass.SLIM_ALL) && !/<style>|const CSS/.test(read(path.join(SCRIPTS, 'catchup.mjs')) + read(path.join(SCRIPTS, 'page.mjs'))) && /prefers-reduced-transparency:reduce/.test(glass.SLIM_ALL), 'a page in a chat is made of the same colours, spaces and sizes, and of nothing else');
  // A state's colour and the text read on a card at 4.5 to 1 or more, in light and in dark.
  const pair = (name) => new RegExp(`--${name}:light-dark\\((#[0-9a-f]{6})[0-9a-f]{0,2},(#[0-9a-f]{6})`).exec(glass.TOKENS).slice(1, 3);
  const said = glass.wordsIn('<h2 id="a">Under way</h2><ol><li><h3>#4 · Pay</h3><p>Reads <span>now</span></p><span class="cells" role="img" aria-label="3 of 4 checks"><i class="s-done"></i><i></i></span><svg><path/></svg></li></ol>');
  eq(said, '## Under way\n### #4 · Pay\nReads now\n(3 of 4 checks)', 'a page\'s words are read off what it draws');
  const light = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const solid = pair('solid');
  // On a card of its own state, and on a badge there, at the card's strongest tint.
  const [tint, mark] = [100 - Number(/linear-gradient\(165deg,color-mix\(in oklab,var\(--c\),transparent (\d+)%/.exec(glass.SLIM_ALL)[1]), Number(/background:color-mix\(in oklab,var\(--c\) (\d+)%,var\(--k\)\)/.exec(glass.SLIM_ALL)[1])];
  const over = (top, under, share) => `#${[1, 3, 5].map((at) => Math.round((parseInt(top.slice(at, at + 2), 16) * share + parseInt(under.slice(at, at + 2), 16) * (100 - share)) / 100).toString(16).padStart(2, '0')).join('')}`;
  eq(['done', 'running', 'waiting', 'stopped'].flatMap((name) => pair(name).flatMap((hex, at) => [tint, mark].map((share) => [name, at ? 'dark' : 'light', share, contrast(hex, over(hex, solid[at], share))]))).filter(([, , , ratio]) => ratio < 4.5), [], 'and on a card and a badge tinted with that colour');
  eq(['ink', 'ink-2', 'done', 'running', 'waiting', 'stopped', 'todo'].flatMap((name) => pair(name).map((hex, at) => [name, at ? 'dark' : 'light', contrast(hex, solid[at])])).filter(([, , ratio]) => ratio < 4.5), [], 'every text and state colour reads on a card at 4.5 to 1 or more, in light and in dark');
  // Cells: one for each thing, never none for some, never full for less than all.
  const filled = (parts, of, most) => [...glass.cells(parts, of, 'x', most).matchAll(/<i(?: class="s-(\w+)")?/g)].map((m) => m[1]?.[0] ?? '.').join('');
  eq([filled([['done', 3]], 4), filled([['done', 2], ['running', 1]], 5), filled([['done', 1]], 400), filled([['done', 399]], 400), filled([['done', 0]], 0), filled([['done', 9]], 13, 12), filled([['done', 7]], 5)], ['ddd.', 'ddr..', 'd.........', 'ddddddddd.', '..........', 'ddddddd...', 'ddddd'], 'a bar has a cell for each thing, or for each tenth where there are many');
  ok(!/<script|https?:\/\/(?!www\.w3\.org)/.test(read(path.join(SCRIPTS, 'glass.mjs')).replace(/^\/\/.*$/gm, '')), 'the shared look loads nothing');

  const repo = installedRepo('board-live');
  const aep = aepIn(repo);
  write(repo, '.aep/visions/launch.md', '---\nstatus: active\n---\n\n# Vision\n\nLaunch.\n\n# Efforts\n\n| Effort | Depends on |\n| --- | --- |\n| doing-thing: the thing being built | - |\n');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'vision');
  draft(repo, 'doing-thing', ['one', 'two'], 'vision: launch\n');
  const surface = aep(repo, 'open', 'doing-thing').out.surface;
  const spec = path.join(surface, '.aep', 'efforts', '1-doing-thing', 'spec.md');

  // What git was asked is kept until a branch or the base moves, and never past that.
  const keptAt = path.join(repo, '.aep', 'scratch', 'branches.json');
  const openNow = () => aep(repo, 'status', '--json').out.boards[0].efforts.map((e) => `${e.effort} ${e.checks.ticked}/${e.checks.total}`);
  draft(repo, 'brief-thing', ['one']);
  const brief = aep(repo, 'open', 'brief-thing').out.surface;
  tick(path.join(brief, '.aep', 'efforts', '2-brief-thing', 'spec.md'));
  git(brief, 'add', '-A');
  git(brief, 'commit', '-q', '-m', 'feat: brief');
  eq(openNow(), openNow(), 'a second read says what the first did');
  ok(fs.existsSync(keptAt) && openNow().includes('2-brief-thing 1/1'), 'with what git said kept', openNow());
  write(brief, 'stray.txt', 'not committed\n'); // so that no sweep takes the branch, and only the base moved
  git(repo, 'merge', '-q', '--squash', '2-brief-thing');
  git(repo, 'commit', '-q', '-m', 'feat: brief (#2)');
  ok(!openNow().some((line) => line.startsWith('2-brief-thing')), 'a merge into the base is seen at once, though the branch itself did not move', openNow());
  // What landed is not judged again with each merge after it, but is where its merge is undone or the branch goes on.
  const answered = (name) => JSON.parse(read(keptAt)).branches[name];
  const judged = () => answered('2-brief-thing');
  const stampKept = (note) => { const all = JSON.parse(read(keptAt)); all.branches['2-brief-thing'].answer.note = note; fs.writeFileSync(keptAt, JSON.stringify(all)); };
  stampKept('kept');
  const before = judged().key;
  write(repo, 'after.txt', 'something else landed\n');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'feat: after');
  openNow();
  ok(judged().answer.note === 'kept' && judged().key !== before, 'a branch that landed is not judged again when only the base grew', judged());
  git(repo, 'revert', '--no-edit', 'HEAD~1');
  ok(openNow().some((line) => line.startsWith('2-brief-thing')) && judged().answer.note === undefined, 'it is once its merge is reverted, and shows as open again', judged());
  git(repo, 'reset', '-q', '--hard', 'HEAD~1');
  ok(!openNow().some((line) => line.startsWith('2-brief-thing')), 'and as landed where the base goes back to before the revert', openNow());
  stampKept('kept');
  git(repo, 'rm', '-qr', '.aep/efforts/2-brief-thing');
  git(repo, 'commit', '-qm', 'Back out #2, it broke checkout');
  ok(openNow().some((line) => line.startsWith('2-brief-thing')) && judged().answer.note === undefined, 'so does one undone in other words, whose spec went', judged());
  git(repo, 'reset', '-q', '--hard', 'HEAD~1');
  openNow();
  stampKept('kept');
  git(repo, 'reset', '-q', '--hard', 'HEAD~2');
  ok(openNow().some((line) => line.startsWith('2-brief-thing')) && judged().answer.note === undefined, 'a base rewritten to before the merge asks again', judged());
  git(repo, 'reset', '-q', '--hard', 'ORIG_HEAD');
  openNow();
  stampKept('kept');
  git(brief, 'commit', '-q', '--allow-empty', '-m', 'on it goes');
  openNow();
  ok(judged().answer.note === undefined, 'and so does a commit on the branch itself', judged());
  // Git that could not say what a branch holds is asked again, once it can.
  git(repo, 'branch', 't3/runtime', 'main');
  const runtime = path.join(tempDir('kept-runtime'), 'at');
  git(repo, 'worktree', 'add', '-q', runtime, 't3/runtime');
  write(runtime, '.aep/efforts/30-login/spec.md', '---\nstatus: accepted\n---\n\n# Outcome\n\nLogin.\n\n# Checks\n- [ ] one\n');
  git(runtime, 'add', '-A');
  git(runtime, 'commit', '-qm', 'feat: login');
  const object = git(repo, 'rev-parse', 't3/runtime^{tree}').trim();
  const loose = path.join(repo, '.git', 'objects', object.slice(0, 2), object.slice(2));
  fs.renameSync(loose, `${loose}.away`);
  openNow();
  fs.renameSync(`${loose}.away`, loose);
  ok(openNow().some((line) => line.startsWith('30-login')), 'what git could not say once is not kept', openNow());
  git(repo, 'worktree', 'remove', '--force', runtime);
  git(repo, 'branch', '-D', 't3/runtime');
  const lastSaid = () => aep(repo, 'status', '--json').out.boards[0].efforts.find((e) => e.effort === '1-doing-thing').last;
  ok(/^[0-9a-f]{7,} \S.* \(.+ ago\)$/.test(lastSaid()) && lastSaid().startsWith(`${git(repo, 'log', '-1', '--format=%h %s', '1-doing-thing').trim()} (`), 'the last commit of each branch reads as git log says it', lastSaid());
  fs.writeFileSync(keptAt, '{ not json');
  eq(openNow().length, 1, 'and a kept file that cannot be read is read again from git');

  // What a model adds: one line, rationed by the command.
  const note = (...words) => aep(surface, 'note', 'doing-thing', ...words);
  let r = note('Writing the parser <b>first</b>');
  ok(r.code === 0 && r.out.kept === true, 'aep note keeps a line on the effort', r.out);
  r = note('Again, too soon');
  ok(r.code === 0 && r.out.kept === false && /not needed/.test(r.out.summary), 'a second within ten minutes is dropped, with success, so nobody tries again', r.out);
  ok(note('x'.repeat(141)).code === 1 && note().code === 1, 'one past 140 characters, or empty, stops');
  fs.writeFileSync(spec, read(spec).replace('- [ ] one', '- [x] one: done'), 'utf8');
  r = note('Now the export');
  ok(r.out.kept === true, 'one after the effort moved on is kept, however soon', r.out);
  ok(git(repo, 'status', '--porcelain') === '', 'a note is never committed');

  // The page to share: whole, with nothing of this machine in it, once.
  const dir = tempDir('board-share');
  write(repo, '.aep/board.mjs', 'export async function sections() {\n  throw new Error(\'read C:\\\\Users\\\\someone\\\\secrets and /home/someone/secrets failed, then open \\\'D:\\\\someone-share\\\\vault.json\\\' and "/srv/someone/vault.json"\');\n}\n');
  r = aep(repo, 'board', '--share', dir);
  const shared = read(path.join(dir, 'index.html'));
  ok(r.code === 0 && r.out.changed === true && r.out.share === path.join(dir, 'index.html') && r.out.path === null, 'aep board --share writes one page, to publish', r.out);
  const local = [repo, repo.split(path.sep).join('/'), os.homedir(), os.homedir().split(path.sep).join('/'), ENV.AEP_HOME];
  ok(/board hook failed/.test(shared) && !/someone/.test(shared) && local.every((p) => !shared.includes(p)), 'no absolute path is in it, a failed hook\'s message included', shared.slice(shared.indexOf('hook failed') - 40, shared.indexOf('hook failed') + 300));
  ok(/Now the export/.test(shared) && !/<html[^>]*data-live/.test(shared) && !/<(?:img|script|link|iframe)\b[^>]*\b(?:src|href)=/.test(shared), 'it shows what the board does, is not live, and loads nothing');
  r = aep(repo, 'board', '--share', dir);
  ok(r.code === 0 && r.out.changed === false && /nothing to publish/.test(r.out.summary), 'sharing again with nothing changed says there is nothing to publish', r.out);
  write(repo, '.aep/board.mjs', 'export const sections = () => [{ title: \'Mine\', html: \'<p class="kept">read D:\\\\someone\\\\x and /srv/someone/y</p><img src="C:/someone/p.png"><img src="https://example.com/i.png">\' }];\n');
  aep(repo, 'board', '--share', dir);
  const own2 = read(path.join(dir, 'index.html'));
  ok(/<p class="kept">read &lt;local&gt; and &lt;local&gt;<\/p>/.test(own2) && !/someone/.test(own2) && /http-equiv="Content-Security-Policy" content="default-src 'none'; [^"]*img-src data:"/.test(own2), 'a project section keeps its markup, loses its local paths, and may load nothing', own2.slice(own2.indexOf('kept') - 20, own2.indexOf('kept') + 200));
  write(repo, '.aep/board.mjs', `export const sections = () => [{ title: 'Mine', html: ${JSON.stringify('<!-- C:/someone/z --><a href=/docs/guide/start>the guide</a><div class="card level-cap" title="a > b">x</div><style>/*card*/.a{color:red}</style><script>let a = "a b".replace(/\\s+/g, "-"); if (1 < 2) a += "C:/someone/k";</script>')} }];\n`);
  aep(repo, 'board', '--share', dir);
  const own3 = read(path.join(dir, 'index.html'));
  ok(['>the guide</a>', '<div class="card level-cap" title="a > b">x</div>', '<style>/*card*/.a{color:red}</style>', '.replace(/\\s+/g, "-"); if (1 < 2) a += "local";</script>'].every((part) => own3.includes(part)) && !/someone/.test(own3), 'tags, styles and scripts come through whole, but for a path of this machine in them', own3.slice(own3.indexOf('the guide') - 60, own3.indexOf('the guide') + 420));
  const code = ['"failed at Q:\\\\build\\\\someone\\\\x.log"', '{"log":"wrote Q:/build/someone/x"}', '// from Q:/build/someone', '/* Q:/build/someone */', '`<a title="Q:/Program Files/someone/x">`', '"/srv/data/someone"', '"/Volumes/someone/x"', '"/c/Users/someone/x"', '"D:/\u0645\u0634\u0627/someone"', '"/home/\u00f6mer/someone"', '"Q:\\\\Users\\\\Jos\u00e9 Garc\u00eda\\\\someone"', '"Q:/work/Smith, John/someone"', '"/Users/o\'brien/someone"', '"Q:\\\\\\\\Users\\\\\\\\someone"', "// it's from Q:/a, b (c)/someone"];
  const whole = ['location.protocol === "file:"', 'go("/v/1")', 'w = "/api/v1/x"', 'x.replace(/\\s+/g, "-")', 'x.match(/data/g)', 'x.replace(/run/gi, "y")', 'z = {a:/re/}'];
  write(repo, '.aep/board.mjs', `export const sections = () => [{ title: 'Mine', html: ${JSON.stringify(`<style>a{background:url(Q:/build/someone/x.png)}</style><p class="Q:/build/someone/x card">x</p><script>${[...code, ...whole].join('\n')}</script>`)} }];\n`);
  aep(repo, 'board', '--share', dir);
  const own4 = read(path.join(dir, 'index.html'));
  ok(!/someone/.test(own4), 'no path of a machine is left in a script, a comment, a style or a class', own4.slice(own4.indexOf('someone') - 80, own4.indexOf('someone') + 80));
  eq(whole.filter((line) => !own4.includes(line)), [], 'and what only looks like one still works');
  fs.rmSync(path.join(repo, '.aep', 'board.mjs'));

  // The live page: this machine's alone, current with no model, one per project.
  const call = (url, options = {}) => new Promise((done) => {
    const at = new URL(url);
    const asked = http.request({ host: at.hostname, port: at.port, path: at.pathname, method: options.method ?? 'GET', headers: options.headers ?? {} }, (answer) => {
      let body = '';
      answer.on('data', (part) => { body += part; });
      answer.on('end', () => done({ code: answer.statusCode, body, headers: answer.headers }));
    });
    asked.on('error', (error) => done({ code: 0, body: error.code }));
    asked.end();
  });
  const until = async (test, ms) => { for (const end = Date.now() + ms; Date.now() < end;) { const got = await test(); if (got) return got; await new Promise((next) => setTimeout(next, 200)); } return null; };
  r = aep(repo, 'board', '--serve');
  const first = r.out;
  let feed = null;
  try {
    ok(r.code === 0 && first.started === true && /^http:\/\/(?:127\.0\.0\.1|localhost):\d+\/?$/.test(first.live), 'aep board --serve starts the live board on this machine alone', first);
    r = aep(repo, 'board', '--serve');
    ok(r.out.started === false && r.out.live === first.live, 'run again it finds the one that runs, and starts no second', r.out);
    const page = await call(first.live);
    ok(page.code === 200 && /<html[^>]*data-live/.test(page.body) && /default-src 'none'|default-src 'self'/.test(page.headers['content-security-policy'] ?? ''), 'it serves the board as a live page that may load nothing from elsewhere', page.headers);
    eq([(await call(first.live, { headers: { host: 'evil.example' } })).code, (await call(first.live, { method: 'POST' })).code], [403, 405], 'another host\'s name, and any write, are refused');
    let events = '';
    feed = http.get(new URL('/events', first.live), (answer) => answer.on('data', (part) => { events += part; }));
    feed.on('error', () => {});
    await new Promise((next) => setTimeout(next, 5000));
    ok(!/event: build/.test(events), 'nothing is sent while nothing changes', events);
    fs.writeFileSync(spec, read(spec).replace('- [ ] two', '- [x] two: done'), 'utf8');
    ok(await until(() => /event: build/.test(events), 20000), 'a check ticked in a worktree reaches an open page by itself', events);
    const drawn = (await call(first.live)).body;
    ok(/<b>2<\/b> of 2/.test(drawn) && /2 of 2 checks/.test(drawn), 'and the page shows it');
    ok(/<p id="stamp"><span id="how" role="status">Built<\/span> <time datetime="[^"]+" title="[^"]+" data-ago="short">[^<]+<\/time><\/p><\/nav>/.test(drawn) && !/#stamp\{[^}]*display:none/.test(drawn), 'the far right of the bar says whether it is live and when it last updated, at every width', /<nav[\s\S]*?<\/nav>/.exec(drawn)?.[0]);
    ok(drawn.includes("live?'Live':'Offline'") && !/updated/.test(/<nav[\s\S]*?<\/nav>/.exec(drawn)[0]) && drawn.includes('feed.onerror=()=>how(0)') && /\[data-live=on\] #how\{--c:var\(--done\)/.test(drawn) && /\[data-live=lost\] #how\{--c:var\(--stopped\)/.test(drawn), 'in green while the server answers, in red once it does not');
    const { drawnOf } = await load(path.join(SCRIPTS, 'board-serve.mjs'));
    eq(drawnOf(drawn.replace(/(<p id="stamp">.*?datetime=")[^"]+/, '$12001-01-01T00:00:00.000Z')), drawnOf(drawn), 'a new time alone is not a new board');
    ok(/<p class="note"><b>Now<\/b> Now the export/.test(drawn), 'an effort under way shows its note');
    fs.writeFileSync(spec, read(spec).replace('status: accepted', 'status: implemented'), 'utf8');
    aep(repo, 'board');
    const over = (await call(first.live)).body;
    ok(/ready to merge/i.test(over) && !/Now the export/.test(over), 'a finished one no longer says what it was at', over.slice(over.indexOf('id="flight"'), over.indexOf('id="flight"') + 900));
  } finally {
    feed?.destroy();
    r = aep(repo, 'board', '--end');
  }
  ok(r.out.ended === true && await until(async () => (await call(first.live)).code === 0, 5000), 'aep board --end ends it', r.out);
  r = aep(repo, 'board', '--end');
  ok(r.code === 0 && r.out.ended === false, 'and run again finds nothing to end', r.out);
  // Two starts at one moment, and a record lost, still make one server that ends.
  const { start, end, running } = await load(path.join(repo, '.aep', 'scripts', 'board-serve.mjs'));
  const home = path.join(repo, '.aep');
  const both = await Promise.all([start(home), start(home), start(home)]);
  ok(both.every((one) => one?.url === both[0].url) && both.filter((one) => one.started).length === 1, 'started three times at once, one server runs and each start names it', both);
  fs.rmSync(path.join(home, 'scratch', 'board', 'serve.json'));
  const found = await start(home);
  ok(found.started === false && found.pid === both[0].pid, 'one whose record was lost is found, not joined by a second', found);
  fs.rmSync(path.join(home, 'scratch', 'board', 'serve.json'));
  ok((await end(home))?.pid === both[0].pid && await until(async () => (await call(both[0].url)).code === 0, 5000) && await running(home) === null, 'and ended');
});

section('drive', async () => {
  const repo = installedRepo('drive');
  const aep = aepIn(repo);
  const reindex = () => node(path.join(repo, '.aep', 'scripts', 'index.mjs'), [], { cwd: repo });
  const commitAll = (message) => {
    git(repo, 'add', '-A');
    if (git(repo, 'status', '--porcelain')) git(repo, 'commit', '-q', '-m', message);
  };
  // What aep check reports, as lines: runChecks is what it prints. Asserted by
  // line, so a failure elsewhere in the tree does not decide these.
  const checker = await load(path.join(repo, '.aep', 'scripts', 'check.mjs'));
  const check = () => {
    const result = checker.runChecks(path.join(repo, '.aep'));
    return { ...result, stdout: [...result.failures.map((line) => `fail ${line}`), ...result.warnings.map((line) => `warn ${line}`)].join('\n') };
  };
  const failsOn = (result, pattern) => result.failures.some((line) => pattern.test(line));
  const warnsOn = (result, pattern) => result.warnings.some((line) => pattern.test(line));
  const DRIVE = /drive\.md/;

  // No drive page: nothing said either way.
  let r = check();
  ok(!failsOn(r, DRIVE) && !warnsOn(r, DRIVE), 'with no drive page, check says nothing of one', r.stdout);

  // A drive page: its verified: is the fingerprint of the files it covers,
  // and every warning prints the value to set.
  const PAGE = /^skills\/effort\/drive\.md:/;
  const drive = (front, paths = 'paths: ["app/**", "bin/*.js"]\n') => {
    write(repo, '.aep/skills/effort/drive.md', `---\nuse-when: "verifying an effort in the running app: launching it, driving a feature, capturing evidence"\n${paths}${front}---\n\n# Driving the app\n\nRun it.\n`);
    reindex();
    return check();
  };
  const said = (result) => result.warnings.find((line) => PAGE.test(line)) ?? '';
  const printed = (result) => /set verified: ([0-9a-f]{12})$/.exec(said(result))?.[1] ?? null;
  const fingerprintHere = async (cwd) => {
    const crypto = await import('node:crypto');
    const listed = git(cwd, 'ls-files', '-s', '--', ':(glob)app/**', ':(glob)bin/*.js');
    return crypto.createHash('sha256').update(`${listed}\n`.replace(/\r\n/g, '\n')).digest('hex').slice(0, 12);
  };

  r = drive('', '');
  ok(!failsOn(r, DRIVE) && /^skills\/effort\/drive\.md: names no paths:/.test(said(r)), 'a page with no paths: warns that it names none', r.stdout);
  r = drive('');
  ok(/^skills\/effort\/drive\.md: paths: matches no file in this repository \(app\/\*\*, bin\/\*\.js\)/.test(said(r)), 'paths: that match no file warn that they match nothing', r.stdout);

  write(repo, 'app/main.js', 'start\n');
  write(repo, 'bin/run.js', 'run\n');
  commitAll('app');
  r = drive('');
  const first = printed(r);
  ok(!failsOn(r, DRIVE) && /^skills\/effort\/drive\.md: never verified end to end: drive it once, then set verified: [0-9a-f]{12}$/.test(said(r)), 'a page with no verified: warns it was never verified end to end, with the value to set, and does not fail', r.stdout);
  eq(first, await fingerprintHere(repo), 'the value is sha256 of git ls-files -s over its paths, first 12 hex characters');
  r = drive(`verified: ${first}\n`);
  ok(!warnsOn(r, DRIVE), 'setting the printed value makes it quiet', r.stdout);
  commitAll('drive page');

  write(repo, 'docs/other.md', 'elsewhere\n');
  write(repo, 'bin/deep/tool.js', 'not covered: bin/*.js is one level\n');
  commitAll('outside');
  ok(!warnsOn(check(), DRIVE), 'a change outside its paths leaves it quiet', check().stdout);

  // Driven on a branch, landed by squash, the branch gone: the value holds.
  git(repo, 'checkout', '-q', '-b', 'feature');
  write(repo, 'app/main.js', 'start, changed\n');
  write(repo, 'app/ui/view.js', 'new\n');
  commitAll('inside');
  r = check();
  const second = printed(r);
  ok(!failsOn(r, DRIVE) && said(r) === `skills/effort/drive.md: files it covers changed since it was verified (it covers 3): drive them again, fix the page, then set verified: ${second}`
    && second && second !== first, 'a change under its paths warns, with the count and the new value to set', r.stdout);
  const cli = node(path.join(repo, '.aep', 'scripts', 'aep.mjs'), ['check'], { cwd: repo });
  ok(cli.stdout.includes(`set verified: ${second}`), 'aep check prints the warning', cli.stdout);
  drive(`verified: ${second}\n`);
  commitAll('driven again');
  ok(!warnsOn(check(), DRIVE), 'quiet once the printed value is set', check().stdout);
  git(repo, 'checkout', '-q', 'main');
  ok(warnsOn(check(), DRIVE) === false && said(check()) === '', 'main, before the merge, is quiet on its own value', check().stdout);
  git(repo, 'merge', '-q', '--squash', 'feature');
  git(repo, 'commit', '-q', '-m', 'feature, squashed');
  git(repo, 'branch', '-q', '-D', 'feature');
  r = check();
  ok(!warnsOn(r, DRIVE) && (await fingerprintHere(repo)) === second, 'after a squash merge, with the branch deleted, the same value holds and the page is quiet', r.stdout);

  // A page whose paths cover itself settles: setting verified: is not a change.
  const SELF = 'paths: ["**"]\n';
  drive('', SELF);
  commitAll('covers itself');
  const own = printed(check());
  drive(`verified: ${own}\n`, SELF);
  commitAll('verified itself');
  r = check();
  ok(own && !warnsOn(r, DRIVE), 'a page whose paths cover the page itself is quiet once its printed value is set', r.stdout);
  ok(/covers more files than check can fingerprint/.test(checker.driveDrift({ paths: ['**'] }, () => false) ?? ''), 'a listing too large to read warns rather than going quiet');
  drive(`verified: ${second}\n`);
  commitAll('back to the app paths');

  // No repository around the tree: the git checks are skipped, not failed.
  const loose = tempDir('drive-loose');
  fs.cpSync(path.join(repo, '.aep'), path.join(loose, '.aep'), { recursive: true });
  fs.rmSync(path.join(loose, '.aep', 'worktrees'), { recursive: true, force: true });
  fs.writeFileSync(path.join(loose, '.aep', 'skills', 'effort', 'drive.md'), read(path.join(loose, '.aep', 'skills', 'effort', 'drive.md')).replace(/^verified: .*\n/m, ''), 'utf8');
  const looseCheck = await load(path.join(loose, '.aep', 'scripts', 'check.mjs'));
  const result = looseCheck.runChecks(path.join(loose, '.aep'));
  ok(!result.warnings.some((line) => DRIVE.test(line)), 'with no git repository the drive check is skipped silently, even unverified', result.warnings);
  fs.rmSync(path.join(repo, '.aep', 'skills', 'effort', 'drive.md'));
  reindex();
  commitAll('drive page gone');

  // A spec, and close, are what they were: no words read, none reported.
  write(repo, '.aep/efforts/9-plain/spec.md', '---\nstatus: accepted\n---\n\n# Outcome\n\nPlain.\n\n# Checks\n\n- [ ] one\n');
  reindex();
  r = check();
  ok(!failsOn(r, /9-plain/) && !warnsOn(r, /9-plain/), 'a spec without # Words is checked as before: no finding', r.stdout);
  fs.rmSync(path.join(repo, '.aep', 'efforts', '9-plain'), { recursive: true });
  reindex();
  commitAll('plain spec gone');
  draft(repo, 'plain-close', ['works']);
  const opened = aep(repo, 'open', 'plain-close').out;
  tick(path.join(opened.surface, '.aep', 'efforts', opened.effort, 'spec.md'));
  r = aep(repo, 'close', 'plain-close');
  ok(r.code === 0 && r.out.closed === 'clean', 'close still closes', r.out);
  eq(Object.keys(r.out).filter((key) => ['effort', 'branch', 'closed', 'commit', 'checks', 'words'].includes(key)).sort(), ['branch', 'checks', 'closed', 'commit', 'effort'], 'close reports what it did before, and no words');
  const committed = git(repo, 'diff-tree', '--no-commit-id', '--name-only', '-r', r.out.commit).split(/\r?\n/);
  ok(committed.every((file) => file === `.aep/efforts/${opened.effort}/spec.md` || file === '.aep/index.md'), 'the close commit holds the spec and the index, nothing more', committed);
  ok(!fs.existsSync(path.join(repo, '.aep', 'manual.md')) && !git(repo, 'ls-tree', '-r', '--name-only', opened.branch).includes('manual.md'), 'close makes no manual', opened.branch);
});

// --- run ------------------------------------------------------------------------------

const chosen = only ? sections.filter((s) => s.name === only) : sections;
if (only && chosen.length === 0) {
  process.stderr.write(`no section named "${only}". Sections: ${sections.map((s) => s.name).join(', ')}\n`);
  process.exit(2);
}

const started = Date.now();
let passed = 0;
let failed = 0;

// The whole suite, each section in a process of its own and several at once:
// a third of the machine's threads, or --jobs. The longest start first, so none
// is left running alone at the end.
const LONGEST = ['disk', 'long', 'merged', 'gate', 'waits', 'no-credit', 'prototype', 'land', 'plugins', 'guard', 'belongs', 'grants', 'open', 'footprint', 'effort', 'board-live', 'resume', 'close'];
if (!only) {
  const jobs = Math.max(1, Number(args[args.indexOf('--jobs') + 1]) || 0, args.includes('--jobs') ? 0 : Math.floor(os.availableParallelism() / 3));
  const rank = (name) => (LONGEST.includes(name) ? LONGEST.indexOf(name) : LONGEST.length);
  const waiting = chosen.map((s) => s.name).sort((a, b) => rank(a) - rank(b));
  const env = { ...process.env, AEP_VERIFY_READY: readyRepo() };
  const one = (name) => new Promise((resolve) => {
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), '--section', name, ...(verbose ? ['--verbose'] : [])], { env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let said = '';
    child.stdout.on('data', (part) => { said += part; });
    child.stderr.on('data', (part) => { said += part; });
    child.on('error', (error) => { said += error.message; resolve(said); });
    child.on('close', () => resolve(said));
  });
  await Promise.all(Array.from({ length: Math.min(jobs, waiting.length) }, async () => {
    for (let name = waiting.shift(); name; name = waiting.shift()) {
      const said = await one(name);
      const count = /\n(\d+) passed, (\d+) failed, [\d.]+s\s*$/.exec(said);
      // One that died before its count has failed, whatever it printed.
      passed += count ? Number(count[1]) : 0;
      failed += count ? Number(count[2]) : 1;
      process.stdout.write(count ? `${said.slice(0, count.index).trimEnd()}\n` : `FAIL  ${name}\n      x the section ran to the end\n${said}\n`);
    }
  }));
}
for (const s of only ? chosen : []) {
  current = { name: s.name, results: [] };
  const t0 = Date.now();
  try {
    await s.body();
  } catch (error) {
    current.results.push({ passed: false, label: 'the section ran to the end', detail: error.stack ?? String(error) });
  }
  const seconds = ((Date.now() - t0) / 1000).toFixed(1);
  const bad = current.results.filter((r) => !r.passed);
  passed += current.results.length - bad.length;
  failed += bad.length;
  const verdict = bad.length ? 'FAIL' : 'PASS';
  process.stdout.write(`${verdict}  ${s.name.padEnd(12)} ${String(current.results.length - bad.length).padStart(3)}/${String(current.results.length).padEnd(3)} ${seconds.padStart(5)}s\n`);
  for (const r of current.results) {
    if (!r.passed) {
      process.stdout.write(`      x ${r.label}\n`);
      if (r.detail !== undefined) {
        const detail = typeof r.detail === 'string' ? r.detail : JSON.stringify(r.detail, null, 1);
        process.stdout.write(`${detail.split('\n').slice(0, 12).map((line) => `          ${line.slice(0, 200)}`).join('\n')}\n`);
      }
    } else if (verbose) process.stdout.write(`      - ${r.label}\n`);
  }
}
process.stdout.write(`\n${passed} passed, ${failed} failed, ${((Date.now() - started) / 1000).toFixed(1)}s\n`);
cleanup();
process.exitCode = failed ? 1 : 0;
