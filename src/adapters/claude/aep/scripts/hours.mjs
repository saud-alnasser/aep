// Where a project's or an effort's hours go, read from Claude Code's own
// transcripts: the model, tests and builds, waiting, AEP itself, other work.
//
//   aep usage --hours [<effort>] [--since <date|7d>] [--project <dir>] [--json]
//
// Each thread's time is cut at every record it wrote, and each piece belongs to
// what ended it: a reply is the model's, a tool's result is that tool's, a
// background command's notice is that command's. So no minute counts twice in
// one thread, and threads that run side by side add up. Time until the human
// writes, or until a timer fires, is nobody's work, and is said apart. A pause
// of more than ten minutes before a reply is a limit or a machine asleep, and
// is left out too.

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { committedSettings, mainAep, readerOf } from './contract.mjs';
import { amountBar } from './style.mjs';
import { sessionsIn, transcriptDirs } from './usage.mjs';

/** What the hours are split into, in the order they are shown where equal, with what to do about each. */
export const PARTS = {
  tests: { name: 'tests and builds', say: 'see which runs repeat below: a faster `quick:` for between fixes, the full `gate:` once at the end, and long runs named in `long:`' },
  model: { name: 'the model', say: 'that is the work itself: smaller efforts, a lower level where the work is plain, and several calls in one message make it shorter' },
  waiting: { name: 'waiting', say: 'for another effort, checks or a loop: `aep wait` ends a wait on another effort when it lands, and an effort waits only for what it needs' },
  aep: { name: 'AEP', say: 'its own commands: `aep status` and `aep land` most of the time, so say which is slow in an issue for AEP' },
  helpers: { name: 'helpers', say: 'sub-agents the thread waited for: give each a narrow brief, and go on beside it' },
  rest: { name: 'other work', say: 'commands of the project, reading and editing: see which below; one that is a test or a long run belongs in the settings (`quick:`, `gate:`, `long:`), and is then counted as one' },
};

/** What a loop asks when it waits for something outside this thread. */
const ELSEWHERE = /\b(?:gh|glab)\s|\bgit\s+(?:-C\s+\S+\s+)?(?:fetch|ls-remote|rev-parse|log|merge-base)\b/;
/** Which of several calls made together the time is taken for: the first of these. */
const HEAVY = ['tests', 'helpers', 'waiting', 'aep', 'rest'];
const PAUSE_MS = 10 * 60 * 1000;
const TESTS = /\b(?:cargo|pnpm|npm|yarn|bun|npx|deno|go|dotnet|gradlew?|mvn|make|cmake|just|swift|xcodebuild|pytest|tox|vitest|jest|mocha|playwright|cypress|phpunit|rspec|tsc|vite|webpack|turbo|nx|ctest|nextest|verify\.mjs)\b/;
const NO_TEST = /\b(?:install|add|i|ci|update|outdated|why|view|info|metadata|tree|fmt|--version)\b/;
const LOOP = /\b(?:while|until|for)\b[\s\S]*\b(?:sleep|Start-Sleep)\b|\b(?:watch_pull|gh\s+(?:run\s+watch|pr\s+checks\b[^\n]*--watch))|^\s*(?:sleep|Start-Sleep)\s+\d+\s*$/i;

/** Whether a command runs `one`, as whole words: `make` is not in `maker`. */
function saysOwn(command, one) {
  for (let at = command.indexOf(one); at !== -1; at = command.indexOf(one, at + 1)) {
    const after = command[at + one.length] ?? '';
    if (/^$|[\s;|&('"]/.test(command[at - 1] ?? '') && /^$|[\s;|&)'"]/.test(after)) return true;
  }
  return false;
}

/** What a call is, from its tool and its words; `own` are the project's own test commands. */
export function partOf(tool, input = {}, own = []) {
  const command = String(input.command ?? '');
  if (/^(?:Agent|Task)$/.test(tool)) return 'helpers';
  if (/(?:^|_)(?:TaskOutput|BashOutput|Monitor|t3_thread_wait|t3_background_wait|task_status|ScheduleWakeup)$/.test(tool)) return 'waiting';
  if (!command) return 'rest';
  if (own.some((one) => saysOwn(command, one)) || /\baep\.mjs["']?\s+(?:gate|long)\b/.test(command)) return 'tests';
  if (LOOP.test(command)) return 'waiting';
  if (/\baep\.mjs\b|\.aep[\\/]scripts[\\/]/.test(command)) return 'aep';
  if (TESTS.test(command) && !NO_TEST.test(command.replace(/"[^"]*"|'[^']*'/g, ''))) return 'tests';
  return 'rest';
}

/** A command as its first words say it, so the same one run again is counted with itself. */
function nameOfCommand(command, part, own) {
  const mine = own.find((one) => saysOwn(command, one));
  if (mine) return mine;
  if (part === 'waiting') {
    const asked = /\b(?:git|gh|glab)\s+(?:-C\s+\S+\s+)?[\w-]+(?:\s+[\w-]+(?:\/[\w./-]+)?)?/.exec(command)?.[0];
    return asked ? `a loop asking ${asked}` : 'a loop on a file, a process or the clock';
  }
  const pieces = command.split(/\s*(?:&&|\|\||[|;\n])\s*/).map((piece) => piece.trim().replace(/^(?:(?:do|then|else|nohup|time|timeout\s+\S+|\w+=(?:"[^"]*"|'[^']*'|\S*))\s+)+/, ''))
    .filter((piece) => piece && !/^(?:cd|pushd|export|set|source|\.|mkdir|rm|echo|printf|sleep|Start-Sleep|true|fi|done|#|\$\w+\s*=|\w+=)/.test(piece));
  // The piece that made it what it is, before whatever stands first.
  const piece = (part === 'tests' && pieces.find((one) => TESTS.test(one))) || pieces[0] || command.trim();
  const script = /^(\w+)\s+(?:-\s*)?<</.exec(piece)?.[1];
  if (script) return `${script}, a script written in place`;
  return piece.split(/\s+/).filter((word) => !/^-/.test(word)).slice(0, 3).map((word) => word.replace(/^["']|["']$/g, '').split(/[\\/]/).slice(-2).join('/')).join(' ').slice(0, 60);
}

/** One thread's pieces: hours by part, and by command within it. */
export async function hoursIn(lines, { since = 0, own = [] } = {}) {
  const parts = Object.fromEntries(Object.keys(PARTS).map((key) => [key, 0]));
  const commands = new Map();
  const apart = { human: 0, timer: 0, paused: 0 };
  const uses = new Map();
  const pending = new Set();
  const tasks = new Map();
  const running = new Set();
  let last = null;
  let calls = 0;
  const seen = new Set();
  const take = (part, ms, name = null) => {
    parts[part] += ms;
    if (!name) return;
    const row = commands.get(`${part} ${name}`) ?? { part, name, ms: 0, runs: 0 };
    row.ms += ms;
    row.runs += 1;
    commands.set(`${part} ${name}`, row);
  };
  for await (const line of lines) {
    if (!/"type":"(?:user|assistant)"/.test(line)) continue;
    let record;
    try {
      record = JSON.parse(line);
    } catch {
      continue;
    }
    if (record.isSidechain || !['user', 'assistant'].includes(record.type)) continue;
    const at = Date.parse(record.timestamp ?? '');
    if (Number.isNaN(at)) continue;
    const content = record.message?.content;
    const blocks = Array.isArray(content) ? content : [];
    const gap = last === null || last < since ? 0 : Math.max(0, at - last);
    last = Math.max(last ?? 0, at);
    if (record.type === 'assistant') {
      if (record.message?.id && !seen.has(record.message.id)) {
        seen.add(record.message.id);
        if (at >= since) calls += 1;
      }
      for (const block of blocks) if (block?.type === 'tool_use') {
        pending.add(block.id);
        const part = partOf(block.name, block.input, own);
        uses.set(block.id, { part, elsewhere: ELSEWHERE.test(String(block.input?.command ?? '')), name: block.input?.command ? nameOfCommand(String(block.input.command), part, own) : null });
      }
      if (gap > PAUSE_MS) apart.paused += gap;
      else parts.model += gap;
      continue;
    }
    const results = blocks.filter((block) => block?.type === 'tool_result');
    if (results.length) {
      // Calls made together come back together, so the time is the one's that takes long, not the first one's.
      const use = [...pending].map((id) => uses.get(id)).filter(Boolean).sort((a, b) => HEAVY.indexOf(a.part) - HEAVY.indexOf(b.part))[0] ?? { part: 'rest', name: null };
      for (const block of results) pending.delete(block.tool_use_id);
      for (const block of results) {
        const id = /(?:ID: |\(ID: )([a-z0-9]{6,})/.exec(JSON.stringify(block.content ?? ''))?.[1];
        if (id && uses.has(block.tool_use_id)) {
          tasks.set(id, uses.get(block.tool_use_id));
          running.add(id);
        }
      }
      // A loop that watches its own test run is that run, not a wait for someone else.
      const run = use.part === 'waiting' && !use.elsewhere ? [...running].map((id) => tasks.get(id)).find((one) => one.part === 'tests') : null;
      take((run ?? use).part, gap, (run ?? use).name);
      continue;
    }
    pending.clear();
    const text = typeof content === 'string' ? content : blocks.map((block) => block?.text ?? '').join(' ');
    const task = /<task-id>([a-z0-9]+)<\/task-id>/.exec(text)?.[1];
    if (task || /<task-notification>/.test(text)) {
      const use = tasks.get(task) ?? { part: 'waiting', name: 'a background command' };
      running.delete(task);
      take(use.part, gap, use.name);
    } else if (/A timer sent this|scheduled task|: heartbeat\b/i.test(text)) apart.timer += gap;
    else if (/T3 Code is watching|<agent-message|\[T3 Code: the agent|Effort \S+ (?:finished|needs):/.test(text)) take('waiting', gap, 'a message from another thread, or its checks');
    else apart.human += gap;
  }
  return { parts, commands: [...commands.values()], apart, calls };
}

/** The test commands a project's settings name, up to a `<part>` to fill in, which its own regular words would not show. */
function ownCommands(project) {
  try {
    const { fields } = committedSettings(readerOf(mainAep(path.join(project, '.aep'))));
    return ['quick', 'gate', 'long'].map((key) => fields[key]).filter((said) => typeof said === 'string' && said.trim()).map((said) => {
      // What stands before a `<part>` is the command only where it is more than a program's name.
      const head = said.split(/<\w/)[0].trim();
      return head === said.trim() || /\s/.test(head) ? head : said.trim();
    });
  } catch {
    return [];
  }
}

const hours = (ms) => `${(ms / 3600000).toFixed(1)} h`;

/** `2026-12-20`, or `7d` for that many days back, as a moment; NaN where it is neither. */
export function sinceOf(said, now = Date.now()) {
  const days = /^(\d+)d$/.exec(String(said ?? ''))?.[1];
  return days ? now - Number(days) * 86400000 : Date.parse(said);
}

/** `aep usage --hours`: the figures, and `text` for a person. */
export async function whereHours({ project, effort = null, since = 0, home } = {}) {
  const own = ownCommands(project);
  // Its worktree's folder ends in its name, wherever a runtime made it; a number alone is enough.
  const said = effort?.replace(/[^A-Za-z0-9]/g, '-');
  const wanted = effort ? new RegExp(`-${said}${/^\d+$/.test(said) ? '-[a-z][a-z0-9-]*' : ''}(?:-b\\d+)?$`, 'i') : null;
  const dirs = transcriptDirs(project, home).filter((dir) => !wanted || wanted.test(path.basename(dir)));
  const totals = { parts: Object.fromEntries(Object.keys(PARTS).map((key) => [key, 0])), apart: { human: 0, timer: 0, paused: 0 }, calls: 0, threads: 0 };
  const commands = new Map();
  for (const { files: [file] } of dirs.flatMap(sessionsIn)) {
    if (since && fs.statSync(file).mtimeMs < since) continue;
    const one = await hoursIn(readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity }), { since, own });
    if (!one.calls) continue;
    totals.threads += 1;
    totals.calls += one.calls;
    for (const key of Object.keys(PARTS)) totals.parts[key] += one.parts[key];
    for (const key of Object.keys(totals.apart)) totals.apart[key] += one.apart[key];
    for (const row of one.commands) {
      const key = `${row.part} ${row.name}`;
      const sum = commands.get(key) ?? { ...row, ms: 0, runs: 0 };
      commands.set(key, { ...sum, ms: sum.ms + row.ms, runs: sum.runs + row.runs });
    }
  }
  const all = Object.values(totals.parts).reduce((sum, ms) => sum + ms, 0);
  const rows = Object.entries(totals.parts).map(([key, ms]) => ({ key, name: PARTS[key].name, ms, share: all ? ms / all : 0 })).sort((a, b) => b.ms - a.ms);
  const biggest = all ? rows[0] : null;
  const top = [...commands.values()].filter((row) => row.ms >= 60000).sort((a, b) => b.ms - a.ms).slice(0, 8).map((row) => ({ ...row, part: PARTS[row.part].name }));
  const about = effort ?? path.basename(path.dirname(mainAep(path.join(project, '.aep'))));
  const report = { about, ...(effort ? { effort } : {}), project, since: since ? new Date(since).toISOString() : null, ...totals, all, rows, biggest: biggest?.key ?? null, top, dirs };
  return { ...report, text: textOf(report) };
}

function textOf(report) {
  if (!report.all) return `no Claude Code thread started in ${report.about}${report.effort ? "'s worktree" : ''} worked${report.since ? ` since ${report.since.slice(0, 10)}` : ''}\n`;
  const wide = Math.max(...report.rows.map((row) => row.name.length));
  const line = (row) => `  ${row.name.padEnd(wide)}  ${amountBar(row.ms, report.all)}  ${hours(row.ms).padStart(8)}  ${String(Math.round(row.share * 100)).padStart(3)}%`;
  const [first] = report.rows;
  return [
    `${report.about}: ${hours(report.all)} of thread time in ${report.threads} thread${report.threads === 1 ? '' : 's'}${report.since ? `, since ${report.since.slice(0, 10)}` : ''}`,
    '',
    ...report.rows.filter((row) => row.ms >= 60000).map(line),
    '',
    `The bottleneck: ${first.name}, ${Math.round(first.share * 100)}% of it; ${PARTS[first.key].say}.`,
    ...(report.top.length ? ['', 'What took the most:', ...report.top.map((row) => `  ${hours(row.ms).padStart(8)}  ${String(row.runs).padStart(4)}×  ${row.name}  (${row.part})`)] : []),
    '',
    `How it is counted: each thread's time is cut at every record it wrote, and a piece belongs to what ended it, so threads side by side add up. Not in it: ${hours(report.apart.human)} until the human wrote, ${hours(report.apart.timer)} until a timer, ${hours(report.apart.paused)} paused for more than ten minutes. Claude Code's transcripts only; a command it does not know as a test counts as other work, unless the settings name it (quick:, gate:, long:).`,
    '',
  ].join('\n');
}
