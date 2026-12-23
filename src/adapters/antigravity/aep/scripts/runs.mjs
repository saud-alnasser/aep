// Which app runs a vision, and where each effort's thread was started. An app
// knows only its own threads, so without this two of them would run one vision
// at once, and a vision opened in another app would start everything again.
//
//   readRun(scratch, vision), writeRun(scratch, vision, run)          { app, key, name, at }
//   readThread(scratch, effort), writeThread(scratch, effort, thread)  the same, for an effort's thread
//   sameRun(run, here)                   whether this session is the one that runs it
//   sessionsIn(env)                      Claude's own list of the sessions on this machine, or null
//   sessionAt(sessions, dir, { except, key })  the live session of a thread, or null
//
// Each is one file in the main checkout's scratch, one machine's knowledge and
// never committed. `key` is what stays the same for a thread: T3 Code's thread
// id, else the session's.

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const runFile = (scratch, vision) => path.join(scratch, 'runs', `${vision}.json`);
const threadFile = (scratch, effort) => path.join(scratch, effort, 'thread.json');

function read(file) {
  try {
    const said = JSON.parse(fs.readFileSync(file, 'utf8'));
    return typeof said?.app === 'string' ? said : null;
  } catch {
    return null;
  }
}

function write(file, said) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.${process.pid}`, `${JSON.stringify(said)}\n`, 'utf8');
  fs.renameSync(`${file}.${process.pid}`, file);
}

export const readRun = (scratch, vision) => read(runFile(scratch, vision));
export const writeRun = (scratch, vision, run) => write(runFile(scratch, vision), run);
export const readThread = (scratch, effort) => read(threadFile(scratch, effort));
export const writeThread = (scratch, effort, thread) => write(threadFile(scratch, effort), thread);

/** Whether `here` runs it. A session with no id of its own is given the benefit of the doubt. */
export const sameRun = (run, here) => !run || !here?.key || !run.key || (run.key === here.key && (!here.app || run.app === here.app));

/** The `claude` this session came from, else the one on the path; one that is a script is run by Node. */
export function claudeCommand(env = process.env) {
  const at = env.CLAUDE_CODE_EXECPATH;
  if (at && fs.existsSync(at)) return /\.[cm]?js$/.test(at) ? [process.execPath, at] : [at];
  return ['claude'];
}

/** What marks one session, so that the one it starts is not taken for it, or for the app around it. */
const OWN = /^(?:T3CODE_|T3_|CLAUDECODE$|CLAUDE_PID$|CLAUDE_EFFORT$|CLAUDE_AGENT_SDK_|AEP_SESSION$|CLAUDE_CODE_(?:SESSION_|CHILD_|ENTRYPOINT|MESSAGING_|TASK_LIST_ID|STARTER_))/;

export const cleanEnv = (env = process.env) => Object.fromEntries(Object.entries(env).filter(([name]) => !OWN.test(name)));

/** Claude's own list of the sessions alive on this machine, whichever app started them, or null where it gives none. */
export function sessionsIn(env = process.env) {
  const [program, ...first] = claudeCommand(env);
  const asked = spawnSync(program, [...first, 'agents', '--json', '--all'], { encoding: 'utf8', timeout: 20000, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'], env: cleanEnv(env) });
  if (asked.status !== 0) return null;
  try {
    const list = JSON.parse(asked.stdout);
    return Array.isArray(list) ? list.filter((item) => typeof item?.cwd === 'string') : null;
  } catch {
    return null;
  }
}

const norm = (dir) => {
  const at = path.resolve(dir).replace(/\\/g, '/').replace(/\/+$/, '');
  return process.platform === 'win32' ? at.toLowerCase() : at;
};

/** The live session of a thread: the one its record names, else the one that works in `dir`, the busy one where there are several. */
export function sessionAt(sessions, dir, { except = null, key = null } = {}) {
  const alive = (sessions ?? []).filter((item) => item.pid && (!except || item.sessionId !== except));
  const here = alive.filter((item) => (key && (item.sessionId === key || item.id === key)) || (dir && (norm(item.cwd) === norm(dir) || norm(item.cwd).startsWith(`${norm(dir)}/`))));
  return here.find((item) => item.status === 'busy') ?? here[0] ?? null;
}
