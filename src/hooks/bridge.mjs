// Runs AEP's hooks in a runtime that is not Claude Code.
//
//   node bridge.mjs <runtime> <event>      reads the runtime's event on stdin,
//                                          prints an answer that runtime obeys
//
// The hooks have one implementation each (`check-version.mjs`, `session.mjs`,
// `guard.mjs`, `stop.mjs`), written in Claude Code's terms. Runtimes differ in
// what they call a tool, where an event keeps its command, and how a hook says
// no, and in nothing else that matters here. So an event is put in the one
// shape the hooks read, and their answer in the one the runtime reads.
//
// The events are `session`, `tool` (a call about to run), and `stop` (a turn
// about to end).
//
// Where a runtime cannot ask the human from a hook, what the guard would ask it
// refuses, and says that the human runs it or grants it: an answer the runtime
// does not know would let the call through. The guard's `allow` is not passed
// on anywhere, because in some runtimes it would skip the human's own prompt.
//
// It imports nothing but Node and the hooks beside it, so it runs from the
// plugin alone. A hook that cannot help stays out of the way: every failure is
// silence.

import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { decide } from './guard.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

const claudeSession = (text) => ({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: text } });
const claudeRefusal = (decision, reason) => ({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: reason } });
const claudeStop = (reason) => ({ decision: 'block', reason });

/**
 * One row per runtime: how it spells a skill's command, whether a hook can ask
 * the human, and its answers. `note` is a message for the human alone, or null
 * where the runtime has none.
 */
export const RUNTIMES = {
  codex: {
    label: 'Codex',
    command: '$aep:',
    asks: false,
    session: claudeSession,
    tool: claudeRefusal,
    stop: claudeStop,
    note: (text) => ({ systemMessage: text }),
  },
  // Antigravity rejects an answer with a key it does not know.
  antigravity: {
    label: 'Antigravity',
    command: '/aep-',
    asks: true,
    session: (text) => ({ injectSteps: [{ systemMessage: { systemMessage: text } }] }),
    // `force_ask`, since a plain `ask` is skipped where the human once allowed a like command.
    tool: (decision, reason) => ({ decision: decision === 'ask' ? 'force_ask' : decision, reason }),
    stop: (reason) => ({ decision: 'continue', reason }),
    note: null,
  },
};

// --- an event, in the shape the hooks read --------------------------------------

const first = (...values) => values.find((value) => value !== undefined && value !== null && value !== '');

/** What runtimes call a shell and a tool that writes files, lower case. */
const SHELLS = new Set(['bash', 'powershell', 'shell', 'shell_command', 'local_shell', 'exec_command', 'run_command']);
const WRITERS = new Set(['apply_patch', 'edit', 'write', 'write_to_file', 'replace_file_content', 'multi_replace_file_content']);
const PATHS = ['file_path', 'path', 'TargetFile'];

/** The text a shell will read, from a string or from an argument list. */
function commandText(value) {
  if (!Array.isArray(value)) return String(value ?? '');
  const flag = value.findIndex((word) => /^-\w*c$/i.test(word) || /^-command$/i.test(word));
  return flag > 0 && value[flag + 1] !== undefined ? value.slice(flag + 1).join(' ') : value.join(' ');
}

/** The files a patch names: each one it adds, changes, deletes or moves. */
function patchPaths(text) {
  return [...String(text ?? '').matchAll(/^\*\*\* (?:(?:Add|Update|Delete) File|Move to): (.+?)[ \t]*\r?$/gm)].map((match) => match[1]);
}

const folderOf = (event) => first(event.cwd, event.workspacePaths?.[0], process.cwd());

/**
 * The calls an event holds, each as the guard reads one: `{ tool, input, cwd }`.
 * A tool that changes several files is one call per file.
 */
export function callsIn(event) {
  const folder = folderOf(event);
  const shell = (command, cwd) => [{ tool: 'Bash', input: { command: commandText(command) }, cwd: cwd ? path.resolve(folder, String(cwd)) : folder }];
  const files = (paths) => paths.filter((file) => typeof file === 'string' && file).map((file) => ({ tool: 'Write', input: { file_path: file }, cwd: folder }));

  // Codex writes `tool_name` and `tool_input`, Antigravity one `toolCall`.
  const name = String(first(event.tool_name, event.toolCall?.name) ?? '');
  const given = first(event.tool_input, event.toolCall?.args);
  const input = given && typeof given === 'object' ? given : { command: given };
  const bare = name.toLowerCase();
  if (SHELLS.has(bare)) {
    const command = first(input.command, input.CommandLine, input.cmd);
    // A patch can be sent through the shell tool too.
    return [...shell(command, first(input.Cwd, input.workdir)), ...files(patchPaths(commandText(command)))];
  }
  if (WRITERS.has(bare)) {
    return files([...PATHS.map((key) => input[key]), ...patchPaths(first(input.command, input.input))]);
  }
  return name ? [{ tool: name, input, cwd: folder }] : [];
}

// --- the hooks ------------------------------------------------------------------

/** One hook's answer: what it printed, read as JSON, or null. */
function run(script, event, cwd) {
  return new Promise((resolve) => {
    let out = '';
    const child = spawn(process.execPath, [path.join(HERE, script)], {
      cwd: fs.existsSync(cwd) ? cwd : process.cwd(),
      env: { ...process.env, CLAUDE_PLUGIN_ROOT: path.dirname(HERE), CLAUDE_PROJECT_DIR: cwd },
      stdio: ['pipe', 'pipe', 'ignore'],
      windowsHide: true,
    });
    child.stdout.on('data', (chunk) => { out += chunk; });
    child.on('error', () => resolve(null));
    child.on('close', () => {
      try {
        resolve(JSON.parse(out));
      } catch {
        resolve(null);
      }
    });
    child.stdin.on('error', () => {});
    child.stdin.end(JSON.stringify(event));
  });
}

/** A skill's command as this runtime spells it; the hooks write Claude Code's. */
const spelled = (runtime, text) => text.replace(/\/aep:(?=[a-z])/g, () => RUNTIMES[runtime].command);

/** What a session starts with, as text, or null. */
export async function orient(runtime, event) {
  const cwd = folderOf(event);
  const said = await Promise.all(['check-version.mjs', 'session.mjs'].map((script) => run(script, { cwd, hook_event_name: 'SessionStart' }, cwd)));
  const text = said.map((answer) => answer?.hookSpecificOutput?.additionalContext).filter(Boolean).join('\n\n');
  return text ? spelled(runtime, text) : null;
}

/** The guard's word on an event: `{ decision: 'ask' | 'deny', reason }`, or null where it has none. */
export function judge(runtime, event) {
  let found = null;
  for (const { tool, input, cwd } of callsIn(event)) {
    const result = decide(tool, input, { cwd });
    if (result.decision === 'deny') return { decision: 'deny', reason: spelled(runtime, result.reason) };
    if (result.decision === 'ask') found ??= result;
  }
  if (!found) return null;
  const row = RUNTIMES[runtime];
  if (row.asks) return { decision: 'ask', reason: found.reason };
  return {
    decision: 'deny',
    reason: `${found.reason} ${row.label} cannot ask the human from a hook, so this is refused. Tell the human what you were about to run and why: they run it themselves, or grant it in the effort's spec.`,
  };
}

/** What a turn that is about to end is told: `{ reason }` to carry on, `{ note }` for the human, or null. */
export async function finish(runtime, event) {
  // Antigravity says why a turn ends: one the human cancelled, or an error ended, stays ended.
  if (event.terminationReason && event.terminationReason !== 'NO_TOOL_CALL') return null;
  const cwd = folderOf(event);
  const answer = await run('stop.mjs', {
    cwd,
    session_id: first(event.session_id, event.conversationId),
    stop_hook_active: Boolean(first(event.stop_hook_active, event.continuationActive)),
    background_tasks: event.fullyIdle === false ? ['running'] : event.background_tasks,
  }, cwd);
  if (answer?.decision === 'block') return { reason: spelled(runtime, answer.reason) };
  return answer?.systemMessage ? { note: answer.systemMessage } : null;
}

// --- the command ------------------------------------------------------------------

/** Answers the event on stdin. */
async function main(runtime, kind) {
  const row = RUNTIMES[runtime];
  if (!row) return;
  // Windows shells may put a byte order mark before what they pipe.
  const event = JSON.parse(fs.readFileSync(0, 'utf8').replace(/^\uFEFF/, '') || '{}');
  let answer = null;
  if (kind === 'session') {
    const text = await orient(runtime, event);
    if (text) answer = row.session(text);
  } else if (kind === 'stop') {
    const said = await finish(runtime, event);
    if (said?.reason) answer = row.stop(said.reason);
    else if (said?.note && row.note) answer = row.note(said.note);
  } else if (kind === 'tool') {
    const said = judge(runtime, event);
    if (said) answer = row.tool(said.decision, said.reason);
  }
  if (answer) process.stdout.write(JSON.stringify(answer));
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

if (isMain()) main(...process.argv.slice(2)).catch(() => {});
