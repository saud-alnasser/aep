// Which app runs a vision, and where each effort's thread was started. An app
// knows only its own threads, so without this two of them would run one vision
// at once, and a vision opened in another app would start everything again.
//
//   readRun(scratch, vision), writeRun(scratch, vision, run)          { app, key, name, at }
//   readThread(scratch, effort), writeThread(scratch, effort, thread)  the same, for an effort's thread
//   sameRun(run, here)                   whether this session is the one that runs it
//   byProject(session, env)             whether a Claude project started this session
//   projectOf(session, env)             the id of the Claude project that started that session, or null
//   projectSaid(session, env)           the instructions saved in that project, or null
//   openingOf(text)                      what a project is, as its AGENTS.md opens
//   sessionsIn(env)                      Claude's own list of the sessions on this machine, or null
//   threadIn(sessions, thread)          the live session of an effort's thread, and what it was known by, or null
//   oneAtATime(scratch, effort, act)    `act()`, while no other command starts that effort
//   launchText(kind, values, template)  one text of the launch template, or of another, filled in
//   goalAgain(scratch, effort)          the goal, one line, that ended when the effort's thread went to wait, or ''
//
// Each is one file in the main checkout's scratch, one machine's knowledge and
// never committed. `key` is what stays the same for a thread: T3 Code's thread
// id, else the session's.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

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

/** One text of the launch template, or of another, by the word its fence carries, filled in. */
export function launchText(kind, values, template = 'launch') {
  const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'templates', `${template}.template.md`);
  const found = new RegExp(`\`\`\`${kind}\\n([\\s\\S]*?)\\n\`\`\``).exec(fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'));
  return found[1].replace(/\{\{(\w+)\}\}/g, (_, key) => values[key] ?? '');
}

/**
 * A goal ends when its thread may wait, so the message that wakes the thread sets
 * it again, where a message can: in a T3 Code thread that was started with one.
 */
export function goalAgain(scratch, effort) {
  const thread = readThread(scratch, effort);
  return thread?.app === 'T3 Code' && thread.goal ? launchText('text', { effort }).split('\n')[0] : '';
}

/** Whether `here` runs it: the same thread, by either of its ids, or where one of them has none, the same app. */
export const sameRun = (run, here) => !run || (run.key && here.key ? run.key === here.key || Boolean(run.session && run.session === here.session) : run.app === here.app);

/** The `claude` this session came from, else the one on the path; one that is a script is run by Node. */
export function claudeCommand(env = process.env) {
  const at = env.CLAUDE_CODE_EXECPATH;
  if (at && fs.existsSync(at)) return /\.[cm]?js$/.test(at) ? [process.execPath, at] : [at];
  // Installed by npm on Windows it is a .cmd, which starts only through a shell: the script behind it does without.
  if (process.platform === 'win32') {
    for (const dir of (env.Path ?? env.PATH ?? '').split(path.delimiter).filter(Boolean)) {
      if (fs.existsSync(path.join(dir, 'claude.exe'))) return [path.join(dir, 'claude.exe')];
      const script = path.join(dir, 'node_modules', '@anthropic-ai', 'claude-code', 'cli.js');
      if (fs.existsSync(path.join(dir, 'claude.cmd')) && fs.existsSync(script)) return [process.execPath, script];
    }
  }
  return ['claude'];
}

/** What marks one session, so that the one it starts is not taken for it, or for the app around it. */
const OWN = /^(?:T3CODE_|T3_|CLAUDECODE$|CLAUDE_PID$|CLAUDE_EFFORT$|CLAUDE_AGENT_SDK_|AEP_SESSION$|CLAUDE_CODE_(?:SESSION_|CHILD_|ENTRYPOINT|MESSAGING_|TASK_LIST_ID|STARTER_))/;

export const cleanEnv = (env = process.env) => Object.fromEntries(Object.entries(env).filter(([name]) => !OWN.test(name)));

/**
 * What a project is, in the words its `AGENTS.md` opens with: the first paragraph
 * before any section, in one line. '' where that is still the template's, is about AEP
 * and not the project, or is too long to be one.
 */
export function openingOf(text) {
  const top = text.replace(/\r\n/g, '\n').replace(/<!--[\s\S]*?-->/g, '').split(/^##\s/m)[0];
  const line = (top.split(/\n\s*\n/).map((part) => part.replace(/^#\s.*\n?/, '').trim()).find(Boolean) ?? '').replace(/\s+/g, ' ');
  return /^[\p{L}\p{N}*`"]/u.test(line) && line.length <= 500 && !/\.aep\/(?:protocol|index|skills)|\/aep:/.test(line) ? line : '';
}

/** How far into a session's own record its first message stands, and what its project told it. */
const OPENING = 65536;
const TOLD = 1048576;

/** The first `bytes` of a session's own record on this machine, or ''. */
function recordOf(session, bytes, env) {
  if (!/^[\w-]+$/.test(session ?? '')) return '';
  const top = path.join(env.CLAUDE_CONFIG_DIR || path.join(env.USERPROFILE || env.HOME || os.homedir(), '.claude'), 'projects');
  try {
    const file = fs.readdirSync(top).map((dir) => path.join(top, dir, `${session}.jsonl`)).find((name) => fs.existsSync(name));
    if (!file) return '';
    const open = fs.openSync(file, 'r');
    try {
      const start = Buffer.alloc(bytes);
      return start.toString('utf8', 0, fs.readSync(open, start, 0, bytes, 0));
    } finally {
      fs.closeSync(open);
    }
  } catch {
    return '';
  }
}

/**
 * Whether a Claude project's own conversation started this session. Nothing in the
 * environment says so; its first message does, which opens as one passed on by the
 * coordinator. Where Claude keeps or words that otherwise, this is false, and
 * `--app claude-projects` says it.
 */
export const byProject = (session, env = process.env) => /"content":"<relay from=\\"coordinator\\"/.test(recordOf(session, OPENING, env));

/** What a Claude project's conversation started this session with, and when, in milliseconds: `{ words, at }`, the words '' and the time NaN where that cannot be read. */
export function startOf(session, env = process.env) {
  const line = recordOf(session, TOLD, env).split('\n').find((item) => /"content":"<relay from=\\"coordinator\\"/.test(item)) ?? '';
  const text = /"content":"((?:[^"\\]|\\.)*)"/.exec(line)?.[1] ?? '';
  return { words: text.replace(/\\[nrt]/g, ' ').replace(/\\(.)/g, '$1'), at: Date.parse(/"timestamp":"([^"]+)"/.exec(line)?.[1] ?? '') };
}

/** The Claude project whose conversation started this session, by the id Claude gives it, or null where that cannot be read. */
export function projectOf(session, env = process.env) {
  const found = /<project id=\\"(chan_\w+)\\"|\(id: `(chan_\w+)`\)/.exec(recordOf(session, TOLD, env));
  return found?.[1] ?? found?.[2] ?? null;
}

/** The instructions saved in the project that started this session, as it was given them; '' where it was given none, null where that cannot be read. */
export function projectSaid(session, env = process.env) {
  const record = recordOf(session, TOLD, env);
  const block = /<coordinator-context nonce=\\"(\w+)\\"[^>]*>(.*?)<\/coordinator-context nonce=\\"\1\\"/.exec(record);
  // The line that holds what the session was told is there, and nothing of a project's in it.
  if (!block) return /"type":"prompt_snapshot"[^\n]*\n/.test(record) && !record.includes('<coordinator-context') ? '' : null;
  try {
    // Claude gives them with <, > and & written as in HTML.
    const plain = { lt: '<', gt: '>', quot: '"', amp: '&' };
    return JSON.parse(`"${block[2]}"`).replace(/&(lt|gt|quot|amp);/g, (_, name) => plain[name]).split('\n').map((line) => line.trim()).join('\n');
  } catch {
    return null;
  }
}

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

const within = (dir, top) => norm(dir) === norm(top) || norm(dir).startsWith(`${norm(top)}/`);

/**
 * The live session of an effort's thread: `{ session, by }`, or null. By its
 * `key`, else by one of the `names` it goes by, inside this checkout, `home`, since
 * another project's effort may be called the same; else by the `folder` it works in, which
 * may as well be a person's own: `by` says which. A folder that holds the other
 * efforts' worktrees, `trees`, is not where those are worked on. `except` is the session that asks.
 */
export function threadIn(sessions, { key = null, names = [], home = null, dir = null, trees = null, except = null } = {}) {
  const alive = (sessions ?? []).filter((item) => item.pid && (!except || item.sessionId !== except));
  const busiest = (list) => list.find((item) => item.status === 'busy') ?? list[0] ?? null;
  const found = {
    key: key && alive.filter((item) => item.sessionId === key || item.id === key),
    name: alive.filter((item) => names.includes(item.name) && [home, dir].some((top) => top && within(item.cwd, top))),
    folder: dir && alive.filter((item) => within(item.cwd, dir) && !(trees && within(item.cwd, trees) && !within(dir, trees))),
  };
  for (const [by, list] of Object.entries(found)) if (list && list.length) return { session: busiest(list), by };
  return null;
}

/** How long a start may take at most: past it, the lock is of a command that died. */
const START_MS = 3 * 60000;

/** Runs `act` while no other command starts the same effort, or returns null where one does. */
export function oneAtATime(scratch, effort, act) {
  const file = path.join(scratch, effort, 'launch.lock');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const held = fs.statSync(file, { throwIfNoEntry: false });
  if (held && Date.now() - held.mtimeMs > START_MS) {
    // Moved away first: of two that find it stale, only one moves it, and the other finds a new one.
    const aside = `${file}.${process.pid}`;
    try {
      fs.renameSync(file, aside);
      const moved = fs.statSync(aside);
      if (Date.now() - moved.mtimeMs <= START_MS) {
        fs.renameSync(aside, file);
        return null;
      }
    } catch {
      return null;
    } finally {
      fs.rmSync(aside, { force: true });
    }
  }
  try {
    fs.writeFileSync(file, String(process.pid), { flag: 'wx' });
  } catch (error) {
    if (['EEXIST', 'EPERM', 'EACCES'].includes(error.code)) return null;
    throw error;
  }
  try {
    return act();
  } finally {
    // Only its own: one that took too long may find another's here.
    if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === String(process.pid)) fs.rmSync(file, { force: true, maxRetries: 3 });
  }
}
