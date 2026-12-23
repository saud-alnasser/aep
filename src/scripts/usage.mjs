// What a session cost, read from Claude Code's own transcripts: weighted tokens,
// active time, and the sub-agents it ran.
//
//   node .aep/scripts/usage.mjs [--project <dir>] [--since <date>] [--session <id>] [--json]
//   node .aep/scripts/usage.mjs --hours [<effort>] [--project <dir>] [--since <7d|date>] [--json]
//   (also: aep usage …)
//
// `--hours` is the other question: where the hours went, and so where the
// bottleneck is. `hours.mjs` answers it, from the same transcripts.
//
// Claude Code keeps one transcript per session at
// `~/.claude/projects/<mangled project path>/<session>.jsonl`, and each
// sub-agent's transcript under `<session>/subagents/agent-<id>.jsonl` with a
// `.meta.json` beside it. The mangled path is the absolute path with every
// character that is not a letter or digit replaced by `-`. Sessions started in a
// worktree of the repository live under that worktree's mangled path, so the
// project's worktrees are read too.
//
// Weighted tokens price each kind of token against fresh input: input 1, cache
// write 1.25, cache read 0.1, output 5. Active time is the sum of the gaps under
// ten minutes between consecutive records, across the session and its
// sub-agents together, so agents running in parallel count once.
//
// Files are streamed line by line; a transcript can run to hundreds of MB.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { spawnSync } from 'node:child_process';
import { isMain } from './contract.mjs';
import { sinceOf, whereHours } from './hours.mjs';

export const WEIGHTS = { input: 1, cacheWrite: 1.25, cacheRead: 0.1, output: 5 };
export const GAP_MS = 10 * 60 * 1000;

const caseless = process.platform === 'win32' || process.platform === 'darwin';

/** Claude Code's directory name for a project path. */
export function mangle(dir) {
  return path.resolve(dir).replace(/[^A-Za-z0-9]/g, '-');
}

function projectsHome() {
  const config = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
  return path.join(config, 'projects');
}

function git(cwd, args) {
  try {
    const result = spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', windowsHide: true });
    return result.status === 0 ? result.stdout.trim() : null;
  } catch {
    return null;
  }
}

/**
 * The repository a directory belongs to, as its main checkout and every
 * worktree. Outside a repository, the directory alone.
 */
function projectPaths(dir) {
  const paths = new Set();
  const common = git(dir, ['rev-parse', '--path-format=absolute', '--git-common-dir']);
  if (common && path.basename(common) === '.git') paths.add(path.resolve(path.dirname(common)));
  const top = git(dir, ['rev-parse', '--show-toplevel']);
  if (top) paths.add(path.resolve(top));
  for (const line of (git(dir, ['worktree', 'list', '--porcelain']) ?? '').split(/\r?\n/)) {
    if (line.startsWith('worktree ')) paths.add(path.resolve(line.slice(9)));
  }
  if (!paths.size) paths.add(path.resolve(dir));
  return [...paths];
}

/**
 * The transcript directories for a project: its own mangled path, any directory
 * whose name extends it with a dot-directory (`<repo>/.aep/worktrees/…` and
 * `<repo>/.claude/worktrees/…` mangle to `<repo>--aep-…`, `<repo>--claude-…`),
 * and each worktree git knows about, wherever it lives.
 */
export function transcriptDirs(projectDir, home = projectsHome()) {
  let names;
  try {
    names = fs.readdirSync(home, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  } catch {
    return [];
  }
  const fold = (name) => (caseless ? name.toLowerCase() : name);
  const paths = projectPaths(projectDir).map(mangle).map(fold);
  const main = paths[0];
  return names
    .filter((name) => {
      const n = fold(name);
      return paths.includes(n) || n.startsWith(`${main}--`);
    })
    .map((name) => path.join(home, name));
}

function walk(dir, out = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith('.jsonl')) out.push(full);
  }
  return out;
}

/** Each session in a transcript directory: its main file and its sub-agents' files. */
export function sessionsIn(dir) {
  let names;
  try {
    names = fs.readdirSync(dir).filter((name) => name.endsWith('.jsonl'));
  } catch {
    return [];
  }
  return names.map((name) => {
    const id = name.slice(0, -'.jsonl'.length);
    return { id, files: [path.join(dir, name), ...walk(path.join(dir, id)).sort()] };
  });
}

function readMeta(file) {
  try {
    return JSON.parse(fs.readFileSync(file.replace(/\.jsonl$/, '.meta.json'), 'utf8'));
  } catch {
    return {};
  }
}

function weigh(tokens) {
  return tokens.input * WEIGHTS.input + tokens.cacheWrite * WEIGHTS.cacheWrite
    + tokens.cacheRead * WEIGHTS.cacheRead + tokens.output * WEIGHTS.output;
}

function emptyTokens() {
  return { input: 0, cacheWrite: 0, cacheRead: 0, output: 0 };
}

/** Sum of the gaps under `GAP_MS` between consecutive timestamps. */
export function activeTime(stamps) {
  const sorted = Float64Array.from(stamps).sort();
  let total = 0;
  for (let i = 1; i < sorted.length; i++) {
    const gap = sorted[i] - sorted[i - 1];
    if (gap < GAP_MS) total += gap;
  }
  return total;
}

/**
 * Reads one session. `files` is its transcripts: the first is the session's own
 * (the orchestrator), the rest its sub-agents'; each may be a path or
 * `{ file, agent: true|false }`. Returns the session's figures.
 */
export async function summarize(files) {
  const list = files.map((entry, i) => (typeof entry === 'string' ? { file: entry, agent: i > 0 } : { agent: i > 0, ...entry }));
  const messages = new Map();
  const stamps = [];
  const branches = new Map();
  const typesById = new Map();
  const typesByToolUse = new Map();
  const agents = [];
  let first = null;
  let last = null;

  for (const { file, agent } of list) {
    if (agent) {
      const meta = readMeta(file);
      agents.push({ id: path.basename(file, '.jsonl').replace(/^agent-/, ''), type: meta.agentType ?? null, toolUse: meta.toolUseId ?? null });
    }
    const lines = readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity });
    for await (const line of lines) {
      const isAssistant = line.includes('"type":"assistant"');
      const isUser = !isAssistant && line.includes('"type":"user"');
      if (!isAssistant && !isUser) continue;
      let record;
      try {
        record = JSON.parse(line);
      } catch {
        continue;
      }
      if (record.type !== 'assistant' && record.type !== 'user') continue;
      const at = record.timestamp ? Date.parse(record.timestamp) : NaN;
      if (!Number.isNaN(at)) {
        stamps.push(at);
        if (first === null || at < first) first = at;
        if (last === null || at > last) last = at;
      }
      const byAgent = agent || record.isSidechain === true;
      if (!byAgent && record.gitBranch) branches.set(record.gitBranch, (branches.get(record.gitBranch) ?? 0) + 1);
      const message = record.message;
      if (record.type === 'assistant' && message?.usage) {
        // One API response is written once per content block, each carrying the
        // response's usage; the last copy is the final count.
        const key = message.id ?? `${file}:${record.uuid}`;
        messages.set(key, { usage: message.usage, agent: byAgent });
        if (!byAgent && Array.isArray(message.content)) {
          for (const block of message.content) {
            if (block?.type === 'tool_use' && (block.name === 'Agent' || block.name === 'Task') && block.input?.subagent_type) {
              typesByToolUse.set(block.id, block.input.subagent_type);
            }
          }
        }
      }
      const result = record.toolUseResult;
      if (!byAgent && result && typeof result === 'object' && result.agentId && result.agentType) typesById.set(result.agentId, result.agentType);
    }
  }

  const total = emptyTokens();
  const orchestrator = emptyTokens();
  for (const { usage, agent } of messages.values()) {
    const add = (into) => {
      into.input += usage.input_tokens ?? 0;
      into.cacheWrite += usage.cache_creation_input_tokens ?? 0;
      into.cacheRead += usage.cache_read_input_tokens ?? 0;
      into.output += usage.output_tokens ?? 0;
    };
    add(total);
    if (!agent) add(orchestrator);
  }
  const types = {};
  for (const one of agents) {
    const type = one.type ?? typesById.get(one.id) ?? (one.toolUse && typesByToolUse.get(one.toolUse)) ?? 'unknown';
    types[type] = (types[type] ?? 0) + 1;
  }
  const weighted = weigh(total);
  const orchestratorWeighted = weigh(orchestrator);
  const branch = [...branches.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const activeMs = activeTime(stamps);
  return {
    session: path.basename(list[0].file, '.jsonl'),
    start: first === null ? null : new Date(first).toISOString(),
    end: last === null ? null : new Date(last).toISOString(),
    branch,
    branches: [...branches.keys()],
    calls: messages.size,
    tokens: total,
    weighted: Math.round(weighted),
    orchestrator: { weighted: Math.round(orchestratorWeighted), share: weighted ? orchestratorWeighted / weighted : 0 },
    activeMs,
    activeHours: activeMs / 3600000,
    agents: { count: agents.length, types },
  };
}

/** A bad option or value: the caller's mistake, reported in one line with exit 2. */
export class OptionError extends Error {}

function parseArgs(argv) {
  const options = { project: null, since: null, session: null, json: false, hours: false, effort: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const value = () => {
      if (arg.includes('=')) return arg.slice(arg.indexOf('=') + 1);
      i += 1;
      if (argv[i] === undefined) throw new OptionError(`${arg} needs a value`);
      return argv[i];
    };
    if (arg === '--json') options.json = true;
    else if (arg === '--hours') options.hours = true;
    else if (!arg.startsWith('-') && options.effort === null) options.effort = arg;
    else if (arg.startsWith('--project')) options.project = value();
    else if (arg.startsWith('--since')) options.since = value();
    else if (arg.startsWith('--session')) options.session = value();
    else throw new OptionError(`unknown option ${arg}`);
  }
  if (options.effort !== null && !options.hours) throw new OptionError(`${options.effort} is no option: with --hours it names the effort the hours are of`);
  if (options.since !== null) {
    const at = sinceOf(options.since);
    if (Number.isNaN(at)) throw new OptionError(`--since needs a date, as in 2026-12-01, or a time back, as in 7d; got ${options.since}`);
    options.sinceMs = at;
  }
  return options;
}

function newestChange(files) {
  let newest = 0;
  for (const file of files) {
    try {
      newest = Math.max(newest, fs.statSync(file).mtimeMs);
    } catch {
      // A file gone since the listing simply adds nothing.
    }
  }
  return newest;
}

function millions(n) {
  return `${(n / 1e6).toFixed(1)}M`;
}

function table(report) {
  const rows = report.sessions.map((s) => [
    s.session.slice(0, 8),
    s.start ? s.start.slice(0, 16).replace('T', ' ') : '-',
    s.branch ?? '-',
    millions(s.weighted),
    `${Math.round(s.orchestrator.share * 100)}%`,
    `${s.activeHours.toFixed(1)}h`,
    String(s.agents.count),
    Object.entries(s.agents.types).sort((a, b) => b[1] - a[1]).map(([type, n]) => `${type}:${n}`).join(' ') || '-',
  ]);
  const head = ['session', 'start (UTC)', 'branch', 'weighted', 'orch', 'active', 'agents', 'types'];
  const widths = head.map((h, i) => Math.max(h.length, ...rows.map((row) => row[i].length)));
  const cap = (text, i) => (i === 7 ? text : text.padEnd(widths[i]));
  const lines = [head.map(cap).join('  '), ...rows.map((row) => row.map(cap).join('  '))];
  const t = report.totals;
  lines.push('');
  lines.push(`${t.sessions} sessions, ${millions(t.weighted)} weighted (orchestrators ${Math.round(t.orchestratorShare * 100)}%), ${t.activeHours.toFixed(1)}h active, ${t.agents} sub-agents`);
  lines.push('weights: input 1, cache write 1.25, cache read 0.1, output 5; active time sums gaps under 10 minutes');
  return lines.join('\n');
}

/** The command line. Prints the report and returns it. */
export async function run(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  const project = path.resolve(options.project ?? process.cwd());
  if (options.hours) {
    const { text, ...report } = await whereHours({ project, effort: options.effort, since: options.sinceMs ?? 0 });
    process.stdout.write(options.json ? `${JSON.stringify(report, null, 2)}\n` : text);
    return report;
  }
  const dirs = transcriptDirs(project);
  let sessions = dirs.flatMap(sessionsIn);
  if (options.session) sessions = sessions.filter((s) => s.id === options.session || s.id.startsWith(options.session));
  if (options.sinceMs !== undefined) sessions = sessions.filter((s) => newestChange(s.files) >= options.sinceMs);
  const results = [];
  for (const one of sessions) {
    const summary = await summarize(one.files);
    if (!summary.start) continue;
    if (options.sinceMs !== undefined && Date.parse(summary.end) < options.sinceMs) continue;
    results.push(summary);
  }
  results.sort((a, b) => a.start.localeCompare(b.start));
  const weighted = results.reduce((sum, s) => sum + s.weighted, 0);
  const orchestrator = results.reduce((sum, s) => sum + s.orchestrator.weighted, 0);
  const report = {
    project,
    dirs,
    weights: WEIGHTS,
    sessions: results,
    totals: {
      sessions: results.length,
      weighted,
      orchestratorShare: weighted ? orchestrator / weighted : 0,
      activeHours: results.reduce((sum, s) => sum + s.activeHours, 0),
      agents: results.reduce((sum, s) => sum + s.agents.count, 0),
    },
  };
  if (options.json) process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  else if (!dirs.length) process.stdout.write(`no Claude Code transcripts for ${project} under ${projectsHome()}\n`);
  else process.stdout.write(`${table(report)}\n`);
  return report;
}

if (isMain(import.meta.url)) {
  run().catch((error) => {
    process.stderr.write(`usage: ${error.message}\n`);
    process.exitCode = error instanceof OptionError ? 2 : 1;
  });
}
