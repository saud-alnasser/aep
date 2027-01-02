// A throwaway project with a home of its own and a chat's record, all invented.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { room } from './room.mjs';

export const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

export function toy({ address = 'ana/shop', files = {} } = {}) {
  const top = room();
  const root = path.join(top, 'shop');
  const record = path.join(top, 'chat.jsonl');
  const put = (its, folder = root) => { for (const [name, text] of Object.entries(its)) { const file = path.join(folder, name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); } };
  const env = { ...process.env, AEP_TEST_ROOT: top, HOME: path.join(top, 'home'), USERPROFILE: path.join(top, 'home'), AEP_HOME: path.join(top, 'home/.aep'), CLAUDE_CONFIG_DIR: path.join(top, 'home/.claude'), AEP_GH: path.join(top, 'gh.mjs'), GH_CONFIG_DIR: path.join(top, 'gh'), GIT_CONFIG_GLOBAL: path.join(top, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1' };
  for (const name of ['NODE_TEST_CONTEXT', 'CLAUDE_CODE_ENTRYPOINT', 'CLAUDE_CODE_BRIDGE_SESSION_ID', 'NoDefaultCurrentDirectoryInExePath']) delete env[name]; // what the chat that runs the tests is
  const git = (...args) => { const run = spawnSync('git', args, { cwd: root, env, encoding: 'utf8' }); if (run.status) throw new Error(`git ${args.join(' ')}: ${run.stderr}`); return run.stdout.trim(); };
  put({ gitconfig: '[user]\n\tname = Ana\n\temail = ana@example.com\n[init]\n\tdefaultBranch = main\n[core]\n\tautocrlf = false\n', 'gh/hosts.yml': 'github.com:\n    git_protocol: https\n    users:\n        ana:\n    user: ana\n', 'gh.mjs': 'console.log("")\n' }, top);
  put({ 'package.json': '{ "name": "shop", "version": "1.2.0" }\n', 'src/total.mjs': 'export const total = 1;\n', '.gitignore': 'node_modules/\n.env\nprivate/\n', ...files });
  git('init', '-q'); git('add', '-A'); git('commit', '-qm', 'the shop');
  if (address) git('remote', 'add', 'origin', `https://github.com/${address}.git`);
  let n = 0;
  let clock = Date.now();
  const add = (one) => { n += 1; clock = Math.max(clock + 10, Date.now()); fs.appendFileSync(record, `${JSON.stringify({ uuid: `u${n}`, timestamp: new Date(clock).toISOString(), cwd: root, ...one })}\n`); };
  const use = (name, input, more = {}) => { add({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', id: `t${n}`, name, input }] } }); add({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: `t${n - 1}`, content: 'done', ...more.result }] }, toolUseResult: more.said ?? {} }); };
  const run = (script, input, args = [], at = root) => { const its = spawnSync(process.execPath, [path.join(HERE, script), ...args], { cwd: at, env, encoding: 'utf8', input: JSON.stringify(input ?? {}) }); return { out: its.stdout, err: its.stderr, code: its.status }; };
  const chat = {
    /** A message of the person, or one that only looks like it. */
    person: (text, more = {}) => add({ type: 'user', message: { role: 'user', content: text }, ...more }),
    agent: (text) => add({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text }] } }),
    use, add,
    /** Writes a file as Claude Code's own tool does, with its trace in the record. */
    write: (name, text) => { const file = path.join(root, name); const before = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null; put({ [name]: text }); use('Write', { file_path: file, content: text }, { said: { type: before === null ? 'create' : 'update', filePath: file, originalFile: before } }); },
    /** Runs a command for real, with its trace. */
    ran: (command) => {
      add({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', id: `t${n}`, name: 'Bash', input: { command } }] } });
      const id = `t${n - 1}`;
      const its = spawnSync('bash', ['-c', command], { cwd: root, env, encoding: 'utf8' });
      if (its.status) throw new Error(its.stderr);
      add({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: its.stdout }] }, toolUseResult: {} });
    },
  };
  fs.writeFileSync(record, '');
  chat.person('Please look at the shop.');
  /** What the wall says to a command: null where it passes. */
  const wall = (command, { tool = 'Bash', cwd = root, input } = {}) => {
    const its = run('claude/hooks/wall.mjs', { hook_event_name: 'PreToolUse', tool_name: tool, tool_input: input ?? { command }, tool_use_id: 'now', transcript_path: record, cwd });
    if (its.code || its.err) throw new Error(its.err);
    const said = its.out ? JSON.parse(its.out).hookSpecificOutput : null;
    wall.kept = said?.additionalContext ?? null;
    return said?.permissionDecisionReason ?? null;
  };
  /** A command that runs, for real, after the wall looked: what the agent was told of what was kept, or null. */
  const lets = (command, more = {}) => { const no = wall(command, more); if (no) throw new Error(`held: ${no}`); const kept = wall.kept; const its = more.tool === 'PowerShell' ? spawnSync('pwsh', ['-NoProfile', '-Command', command], { cwd: more.cwd ?? root, env, encoding: 'utf8' }) : spawnSync('bash', ['-c', command], { cwd: more.cwd ?? root, env, encoding: 'utf8' }); if (its.status) throw new Error(its.stderr); return kept; };
  const start = (what, more = {}) => { const its = run('claude/hooks/start.mjs', { hook_event_name: 'SessionStart', source: 'compact', transcript_path: record, cwd: root, ...more }, [what]); if (its.err || /could not/.test(its.out)) throw new Error(its.err + its.out); return its.out ? JSON.parse(its.out).hookSpecificOutput.additionalContext : ''; };
  const end = (more = {}) => { const its = run('claude/hooks/end.mjs', { hook_event_name: 'Stop', stop_hook_active: false, transcript_path: record, cwd: root, ...more }); if (its.err || its.code) throw new Error(its.err); return its.out ? JSON.parse(its.out) : null; };
  /** The chat begins in an hour, so that all that stands there now was there before it. */
  const old = () => { clock = Date.now() + 3_600_000; fs.writeFileSync(record, ''); chat.person('Please look at the shop.'); };
  return { end, old, top, root, record, env, git, put: (its) => put(its), chat, wall, lets, start, run, away: () => fs.rmSync(top, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }) };
}
