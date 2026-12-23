// Runs the repository's gate before a session ends its turn on a finished
// effort, so "done" means the repository's own check passed, not that the
// agent said so, and that somebody went through what the work left behind. And
// where a turn ends on a question the human's yes may already answer, it shows
// the agent the facts once, and the agent decides.
//
//   node stop.mjs      Stop: reads the event on stdin; where the gate failed,
//                      prints { decision: 'block', reason }, and the session
//                      carries on with the failure in front of it
//
// The repository's own `.aep/scripts/aep.mjs gate --when-ticked` decides
// whether there is anything to run: an open effort worked on in this
// directory, every check ticked, and a `gate:` the base carries. A pass on the
// same tree is remembered, so a turn that changed nothing costs no second run.
// After three failures in a row it lets the turn end and tells the human
// instead: an agent that cannot fix the gate in three tries needs a person.
// `aep footprint --when-ticked` then lists the temporary files and programs the
// effort left, and the session is sent back to remove each or say who needs it. A
// hook that cannot help stays out of the way: every failure of its own is
// silence, and `aep close` still refuses. In a Claude project's thread it first
// compares what the project was told of AEP with today's files (`aep project --due`), and has the
// thread hand over what is missing or out of date.

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const TRIES = 3;

/** Whether a message ends by asking: its last paragraph, code aside, has a question in its last two sentences. */
export function endsOnQuestion(message) {
  const text = String(message ?? '').replace(/```[\s\S]*?(?:```|$)/g, '').trim();
  const last = text.split(/\r?\n[ \t]*\r?\n/).at(-1) ?? '';
  return last.replace(/https?:\/\/\S+/g, '').replace(/[*_`)\]"'\u201d\u2019]+(?=\s|$)/g, '').split(/(?<=[.!?])\s+/).slice(-2).some((sentence) => /\?$/.test(sentence.trim()));
}

/**
 * What an agent that ends on a question is shown, once a turn, where the
 * human's yes is on file: that yes and where the work stands. It judges; the
 * hook never says what to do next. Null where nothing was granted, or where
 * the yes is for merging alone and the question is about something else.
 */
export function thinkAgain(said, message) {
  if (said?.state !== 'yes' || typeof said.may !== 'string') return null;
  const last = String(message).trim().split(/\r?\n[ \t]*\r?\n/).at(-1);
  if (!said.product && !/\b(?:merg|land)/i.test(last)) return null;
  return `This turn ends on a question. For what it is worth before it goes to the human: ${said.for} may, without asking them, ${said.may}.${said.facts?.length ? ` Now: ${said.facts.join('; ')}.` : ''}

You decide which this is. If the answer can be undone and stays inside the goal, take the one you would recommend, write it with its reason under # Decisions, and carry on. If only they can say, because it spends money, publishes, deletes or stops what you did not make, or changes the goal, or because they asked to choose or are talking it through with you, end the turn with the question as it stands. You are not asked again this turn.`;
}

/** Below the hook's own timeout in hooks.json, so the gate is stopped whole rather than the hook cut off. */
const LIMIT = 540;

function readJson(read) {
  try {
    return JSON.parse(read());
  } catch {
    return null;
  }
}

/**
 * Whether the files alone say there is nothing to do: the main checkout, which
 * is never an effort's, or an effort's worktree with a check still open. Most
 * turns end so, and starting git and aep to hear it takes seconds. Anything it
 * cannot read is left to them.
 */
function stillOpen(cwd) {
  try {
    let top = path.resolve(cwd);
    while (!fs.existsSync(path.join(top, '.git'))) {
      if (path.dirname(top) === top) return false;
      top = path.dirname(top);
    }
    if (!fs.existsSync(path.join(top, '.aep', 'scripts', 'aep.mjs'))) return true;
    if (fs.statSync(path.join(top, '.git')).isDirectory()) return true;
    const kept = path.resolve(top, /^gitdir: (.+)$/m.exec(fs.readFileSync(path.join(top, '.git'), 'utf8'))[1].trim());
    const branch = /^ref: refs\/heads\/(.+)$/m.exec(fs.readFileSync(path.join(kept, 'HEAD'), 'utf8'))?.[1].trim();
    const spec = fs.readFileSync(path.join(top, '.aep', 'efforts', branch.split('/').pop(), 'spec.md'), 'utf8');
    const checks = /^# Checks[ \t]*\r?\n([\s\S]*?)(?=^# |(?![\s\S]))/m.exec(spec)?.[1] ?? '';
    // One only the human can run may be left open: whether it is, aep says.
    return /^[-*] \[ \](?!\s*human:)/im.test(checks);
  } catch {
    return false;
  }
}

/** Whether a Claude project started this session, by how its record opens: only then is AEP asked what the project lacks. */
function projectStarted(file) {
  try {
    const open = fs.openSync(file, 'r');
    try {
      const start = Buffer.alloc(65536);
      return /"content":"<relay from=\\"coordinator\\"/.test(start.toString('utf8', 0, fs.readSync(open, start, 0, start.length, 0)));
    } finally {
      fs.closeSync(open);
    }
  } catch {
    return false;
  }
}

/** Has a thread of a Claude project hand it AEP's instructions or the cards it lacks as they are today. True where it did. */
function handOver(input, cwd) {
  if (input.stop_hook_active || typeof input.transcript_path !== 'string' || !projectStarted(input.transcript_path)) return false;
  let top = path.resolve(cwd);
  while (!fs.existsSync(path.join(top, '.aep', 'scripts', 'aep.mjs'))) {
    if (path.dirname(top) === top) return false;
    top = path.dirname(top);
  }
  const run = spawnSync(process.execPath, [path.join(top, '.aep', 'scripts', 'aep.mjs'), 'project', '--due', '--json'], { cwd: top, encoding: 'utf8', windowsHide: true, timeout: 20000, env: { ...process.env, CLAUDE_CODE_SESSION_ID: input.session_id ?? '' } });
  const reason = readJson(() => run.stdout)?.reason;
  if (typeof reason !== 'string') return false;
  say({ decision: 'block', reason });
  return true;
}

function main() {
  const input = readJson(() => fs.readFileSync(0, 'utf8')) ?? {};
  // Work still running in the background reports back by itself: the turn ends to wait for it.
  if (Array.isArray(input.background_tasks) && input.background_tasks.length > 0) return;
  const cwd = input.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd();
  if (handOver(input, cwd)) return;
  if (stillOpen(cwd)) {
    ask(input, cwd);
    return;
  }
  const git = spawnSync('git', ['-C', cwd, 'rev-parse', '--show-toplevel'], { encoding: 'utf8', windowsHide: true });
  if (git.status !== 0) return;
  const top = path.resolve(git.stdout.trim());
  const script = path.join(top, '.aep', 'scripts', 'aep.mjs');
  if (!fs.existsSync(script)) return;

  const aep = (...args) => {
    const run = spawnSync(process.execPath, [script, ...args], { cwd: top, encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024 });
    return readJson(() => run.stdout);
  };
  const gate = aep('gate', '--when-ticked', '--limit', String(LIMIT));
  if (gate?.state !== 'failed' || typeof gate.stop !== 'string') {
    // Sent back once a turn: what it leaves after that, `aep close` refuses on.
    const left = input.stop_hook_active ? null : aep('footprint', '--when-ticked');
    if (left?.state !== 'left') ask(input, cwd);
    else {
      say({ decision: 'block', reason: `Every check of this effort is ticked. ${left.reason}.\n\nNothing is removed for you, since another agent may still need it: you decide on each. aep close refuses until every one has an answer.` });
    }
    return;
  }
  if (gate.timed_out) {
    say({ systemMessage: `AEP: ${gate.stop}` });
    return;
  }

  // The count starts again with every turn the human starts.
  const file = path.join(path.dirname(gate.log), 'stop.json');
  const before = input.stop_hook_active ? readJson(() => fs.readFileSync(file, 'utf8')) : null;
  const tries = (before?.session === input.session_id ? before?.tries ?? 0 : 0) + 1;
  fs.writeFileSync(file, `${JSON.stringify({ session: input.session_id, tries })}\n`, 'utf8');
  if (tries > TRIES) {
    say({ systemMessage: `AEP: the gate still fails after ${TRIES} tries, so the turn ends here. ${gate.stop}` });
    return;
  }
  say({
    decision: 'block',
    reason: `${gate.stop}\n\nEvery check of this effort is ticked, so the repository's own gate ran, and the work is not finished until it passes. Fix the cause; do not loosen the gate or a test to get past it. Where the cause is outside this effort, say so under # Needs you and in your report (try ${tries} of ${TRIES}).\n\n${gate.tail ?? ''}`.trim(),
  });
}

/** How long after it spoke it stays silent, for a runtime that does not say it was sent back. */
const QUIET_MS = 3 * 60000;

/** Shows the facts where the turn ends on a question, and never twice in a turn. */
function ask(input, cwd) {
  if (input.stop_hook_active || !endsOnQuestion(input.last_assistant_message)) return;
  let top = path.resolve(cwd);
  while (!fs.existsSync(path.join(top, '.git'))) {
    if (path.dirname(top) === top) return;
    top = path.dirname(top);
  }
  const script = path.join(top, '.aep', 'scripts', 'aep.mjs');
  if (!fs.existsSync(script)) return;
  const session = /^[\w-]+$/.test(input.session_id ?? '') ? ['--session', input.session_id] : [];
  const run = spawnSync(process.execPath, [script, 'may', ...session], { cwd: top, encoding: 'utf8', windowsHide: true, timeout: 20000 });
  const reason = thinkAgain(readJson(() => run.stdout), input.last_assistant_message);
  if (!reason) return;
  // Not every runtime says that it was sent back already, so that is kept here too.
  const file = path.join(top, '.aep', 'scratch', 'asked.json');
  const last = readJson(() => fs.readFileSync(file, 'utf8'));
  if (last?.session === (input.session_id ?? null) && Date.now() - last.at < QUIET_MS) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify({ session: input.session_id ?? null, at: Date.now() })}\n`, 'utf8');
  say({ decision: 'block', reason });
}

function say(answer) {
  process.stdout.write(JSON.stringify(answer));
}

if (path.basename(process.argv[1] ?? '') === 'stop.mjs') {
  try {
    main();
  } catch {
    // Silence: close and land run the gate too, and close asks for the list too.
  }
}
