// The chat's own record, which Claude Code keeps: what the person wrote in it,
// what the agent asked, and what this chat made. Nothing is noted a second time.
import fs from 'node:fs';
import path from 'node:path';
import { posix } from './commands.mjs';
import { linked, project } from './git.mjs';
import { whoSaid } from './words.mjs';

const PART = 4 * 1024 * 1024;
const MOST = 96 * 1024 * 1024;

/** The lines of a record from the newest back to the byte `from`, where a line begins, read in parts. */
export function* newest(file, first = 0) {
  let from;
  let at;
  try { from = fs.openSync(file, 'r'); at = fs.fstatSync(from).size; } catch { return; }
  try {
    const stop = Math.max(first, at - MOST);
    let rest = Buffer.alloc(0);
    while (at > stop) {
      const size = Math.min(PART, at - stop);
      at -= size;
      const part = Buffer.alloc(size);
      fs.readSync(from, part, 0, size, at);
      const all = Buffer.concat([part, rest]);
      const cut = at > first ? all.indexOf(10) + 1 : 0;
      if (at > first && !cut) { rest = all; continue; }
      rest = all.subarray(0, cut);
      for (const line of all.toString('utf8', cut).split('\n').reverse()) if (line) yield line;
    }
  } finally { fs.closeSync(from); }
}

const parsed = (line) => { try { return JSON.parse(line); } catch { return null; } };
const parts = (one) => (Array.isArray(one.message?.content) ? one.message.content : []);
/** The tools whose text the person sees as a message. A question tool is read with its answers. */
const SEEN = /^mcp__hearthbot__(post_message|post_widget|request_decision)$/;
/** Every text in what a tool was handed. */
const texts = (value) => (typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(texts) : []);

// Claude Code says 0 where a program started the session, as `claude -p` does: an
// agent wrote what it is asked. In a test every chat runs so, with a home of its own.
const attended = () => process.env.CLAUDE_CODE_SESSION_ATTENDED !== '0' || Boolean(process.env.AEP_TEST_ROOT);

/** How a call that never started ends: a wall, a rule or the person was before it. */
const NEVER = /^\W*(?:PreToolUse|AEP held this|Permission|tool_use_error|The user doesn't want)/;
/** What tools were called for and how each ended, newest first: `{ id, name, input, never, at }`; `never` where it did not start. */
function* acts(one, ends) {
  for (const its of parts(one)) if (its.type === 'tool_result') ends.set(its.tool_use_id, { failed: its.is_error === true, never: its.is_error === true && NEVER.test(texts(its.content).join('\n')) });
  for (const its of one.type === 'assistant' ? parts(one).reverse() : []) if (its.type === 'tool_use') yield { who: 'act', id: its.id, name: its.name, input: its.input ?? {}, never: ends.get(its.id)?.never, at: one.timestamp };
}

/** What the helpers of this chat did since then: each has a record of its own beside it. */
export function* helpers(file, since) {
  const folder = path.join(file.replace(/\.jsonl$/, ''), 'subagents');
  let names = [];
  try { names = fs.readdirSync(folder).filter((name) => name.endsWith('.jsonl') && fs.statSync(path.join(folder, name)).mtimeMs >= since); } catch { return; }
  for (const name of names) {
    const ends = new Map();
    for (const line of newest(path.join(folder, name))) {
      const one = parsed(line);
      if (Date.parse(one?.timestamp) < since) break;
      if (one) yield* acts(one, ends);
    }
  }
}

/** The talk, newest first: `{ who: 'person' | 'agent', text, at }`, `{ who: 'answers', id, pairs }` for clicks, `{ who: 'relay', rows }` for what the project's chat hands on, `{ who: 'typed' }` where a message began to wait, and between it `{ who: 'act' }` for each tool called. */
export function* talk(file) {
  const ends = new Map();
  for (const line of newest(file)) {
    if (!/"type":"(user|assistant|attachment|queue-operation)"/.test(line)) continue;
    const one = parsed(line);
    if (!one || one.isSidechain || one.isCompactSummary) continue;
    const at = one.timestamp;
    if (one.type === 'queue-operation') { if (one.operation === 'enqueue') yield { who: 'typed', text: one.content, at }; continue; }
    yield* acts(one, ends);
    if (one.type === 'assistant') {
      for (const its of parts(one).reverse()) {
        const sent = its.type === 'tool_use' && SEEN.test(its.name) && ends.get(its.id)?.failed === false;
        const text = its.type === 'text' ? its.text : sent ? texts(its.input).join('\n') : '';
        if (text.trim()) yield { who: 'agent', text, sent, at };
      }
      continue;
    }
    // A click on one of the answers of a question is the person's own word.
    const { questions, answers } = one.toolUseResult ?? {};
    if (questions && answers && attended()) {
      yield { who: 'answers', id: parts(one)[0]?.tool_use_id, pairs: Object.entries(answers).map(([question, answer]) => [question, String(answer)]), at };
      continue;
    }
    // Esc, a call they turned down, a command of the app: theirs as well, and no yes.
    if (parts(one).some((its) => its.is_error && /^The user doesn't want/.test(texts(its.content)[0] ?? ''))) { yield { who: 'person', text: '', at }; continue; }
    const content = one.type === 'attachment' ? (one.attachment?.type === 'queued_command' ? one.attachment.prompt : null) : one.message?.content;
    const text = typeof content === 'string' ? content : (content ?? []).filter?.((its) => its.type === 'text').map((its) => its.text).join('\n');
    const origin = one.origin ?? one.attachment?.origin;
    // A picture or a file says something that is not read here.
    const more = Array.isArray(content) && content.some((its) => /^(image|document)$/.test(its.type));
    if ((!text && !more) || /^\s*(<local-command|\[auto-continue\])/.test(text)) continue;
    if (/^\s*(<(command-|bash-)|\[Request interrupted)/.test(text)) { if (!one.isMeta) yield { who: 'person', text: '', at }; continue; }
    // Without a mark of its own a message from a program looks typed, and a page it
    // shows may hold any mark. Only what the chat's server handed on is read further.
    if (origin ? origin.kind !== 'human' && origin.subkind !== 'projects-relay' : one.isMeta) continue;
    if (more) { yield { who: 'person', text: '', raw: text, at }; continue; }
    // What the project's chat hands on: who wrote what stands in the server's own rows
    // beside it. The text can hold anything, so it is at most a sign that they spoke.
    if (origin?.subkind === 'projects-relay') {
      const rows = one.hearthRelayRows ?? one.attachment?.hearthRelayRows ?? [];
      if (rows.length || whoSaid(text, { at }).some((its) => its.who === 'person')) yield { who: 'relay', rows: attended() ? rows : [], raw: text, at };
      continue;
    }
    for (const its of whoSaid(text, { id: one.uuid, at, attended: attended() }).reverse()) if (its.who === 'person') yield { ...its, raw: text, ...(its.cited || (its.id !== one.uuid && origin?.kind !== 'human') ? { text: '' } : {}) }; // the tags of the server without its mark: no yes
  }
}

const slashes = (file) => file.replace(/\\/g, '/');
const JOB = /[^\s"'`<>|;&()]*\.aep[\\/]+(?:outside[\\/]+[^\s"'`<>|;&()]+[\\/])?jobs[\\/]+[\w.-]+\.md/g;

/** All folders of a project, the main one first: what Git has on record, and what lies where AEP and Claude Code put theirs. */
export function folders(from) {
  const its = project(from);
  const root = its?.worktree && path.basename(its.store) === '.git' ? path.dirname(its.store) : path.resolve(from);
  const names = (folder) => { try { return fs.readdirSync(folder).map((name) => path.join(folder, name)); } catch { return []; } };
  const all = [root, ...['.aep/worktrees', '.claude/worktrees'].flatMap((one) => names(path.join(root, one))), ...(its ? linked(its.store) : []).map((one) => one.folder)];
  return [...new Map(all.reverse().map((one) => [key(one), one])).values()].reverse().filter((one) => fs.existsSync(one));
}

const compared = new Map(); // pages that were compared, by file
/** A page's text, read again only when it changed. */
function textOf(file) {
  const its = fs.statSync(file, { throwIfNoEntry: false }); const at = its && `${its.mtimeMs}/${its.size}`;
  if (compared.get(file)?.at !== at) { let text = null; try { text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'); } catch { /* it has just gone */ } compared.set(file, { at, text }); }
  return compared.get(file).text;
}

/** The jobs of a project, one for each name, with the page that counts: `state` is open, `finished` in a work folder only, or in `main`. */
export function jobs(from, all = folders(from)) {
  const names = (folder) => { try { return fs.readdirSync(folder); } catch { return []; } };
  const pages = all.flatMap((folder, at) => ['jobs', 'jobs/done'].flatMap((where) => names(path.join(folder, '.aep', where)).filter((name) => name.endsWith('.md')).map((name) => ({ name, file: path.join(folder, '.aep', where, name), done: where !== 'jobs', tree: at ? folder : null, own: at > 0 && path.basename(folder) === name.slice(0, -3) }))));
  const named = new Map();
  for (const one of pages) named.set(one.name, [...named.get(one.name) ?? [], one]);
  return [...named].flatMap(([name, its]) => {
    // A work folder also holds copies of the other jobs' pages: the one of the job's own name decides alone, else one that says more than main's.
    const main = its.filter((one) => one.done && !one.tree);
    const home = its.find((one) => !one.tree);
    const mine = its.some((one) => one.own) ? its.filter((one) => one.own) : home && !main.length && its.length > 1 ? its.filter((one) => one === home || one.done || textOf(one.file) !== textOf(home.file)) : its;
    const state = !mine.some((one) => one.done) ? 'open' : main.length ? 'main' : 'finished';
    return (state === 'main' ? main : state === 'finished' ? mine.filter((one) => one.done) : mine).flatMap((one) => { try { return [{ name, file: one.file, tree: one.tree, state, at: fs.statSync(one.file).mtimeMs }]; } catch { return []; } }).sort((a, b) => b.at - a.at).slice(0, 1);
  });
}
/** The open ones: most stand in the work folder of their job until it is in main. */
export const openJobs = (root) => jobs(root).filter((one) => one.state === 'open');

/** The pages of jobs that a line of a record wrote or named, the last one first. */
export function* pagesIn(one) {
  for (const its of parts(one ?? {}).reverse()) {
    if (its.type !== 'tool_use') continue;
    const wrote = /^(Write|Edit|MultiEdit)$/.test(its.name);
    const found = (wrote || its.name === 'Read' ? [its.input?.file_path ?? ''] : [String(its.input?.command ?? '')]).flatMap((text) => text.match(JOB) ?? []);
    // Also from where a `cd` in the command led, the last one first.
    const from = [one.cwd ?? '.'];
    for (const [, to] of String(its.input?.command ?? '').matchAll(/(?:^|[(;&|\n])\s*cd\s+["']?([^"';&|)\n]+)/g)) from.push(path.resolve(from.at(-1), posix(to.trim())));
    const page = found.flatMap((name) => from.map((at) => path.resolve(at, posix(name)))).filter((name) => fs.existsSync(name)).at(-1);
    if (page) yield { page: slashes(page), wrote: wrote || /(?<![-=\d&])>(?!&|\s*(?:\/dev\/null|\$null))|\btee\b|\bsed -i|set-content|add-content/i.test(its.input?.command ?? '') };
  }
}

/** The page of this chat's job: the last one it wrote, or else the last it named. */
export function jobPage(file) {
  let named = null;
  for (const line of newest(file)) {
    if (!line.includes('"tool_use"') || !/jobs[\\/]/.test(line)) continue;
    for (const { page, wrote } of pagesIn(parsed(line))) {
      if (wrote) return page;
      named ??= page;
    }
  }
  return named;
}

export const key = (file) => { const its = slashes(path.resolve(file)); return process.platform === 'win32' ? its.toLowerCase() : its; };

/** Words as the name of a file or a branch. */
export const nameFor = (text) => text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^\p{L}\d]+/gu, '-').replace(/^-|-$/g, '');

/** What this chat and its helpers did: files they wrote, what stood there before, and the commands they ran, each with its end. */
export function made(file) {
  const files = new Map();
  const ran = [];
  const held = new Set();
  const ends = new Map();
  let began = Date.now();
  const helpers = path.join(file.replace(/\.jsonl$/, ''), 'subagents');
  let names = [];
  try { names = fs.readdirSync(helpers).filter((one) => one.endsWith('.jsonl')).map((one) => path.join(helpers, one)); } catch { /* no helper */ }
  for (const its of [file, ...names]) {
    for (const line of newest(its)) {
      const at = Date.parse(/"timestamp":"([^"]+)"/.exec(line)?.[1] ?? '');
      if (at < began) began = at;
      if (!/"(tool_use|tool_result|filePath)"/.test(line)) continue;
      const one = parsed(line);
      if (!one) continue;
      for (const part of parts(one)) {
        if (part.type === 'tool_use' && part.input?.command) ran.push({ id: part.id, at, end: ends.get(part.id) ?? at, line: part.input.command });
        if (part.type === 'tool_result') ends.set(part.tool_use_id, at);
        if (part.type === 'tool_result' && part.is_error && JSON.stringify(part.content).includes('AEP held this')) held.add(part.tool_use_id);
      }
      const { filePath, type, originalFile } = one.toolUseResult ?? {};
      if (filePath) files.set(key(filePath), [{ at, created: type === 'create', before: originalFile }, ...files.get(key(filePath)) ?? []]);
    }
  }
  return { began, files, ran: ran.filter((one) => !held.has(one.id)) };
}
