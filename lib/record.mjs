// The chat's own record, which Claude Code keeps: what the person wrote in it,
// what the agent asked, and which job it is at. Nothing is noted a second time.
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
// Claude Code says 0 where a program started the session, as `claude -p` does: an
// agent wrote what it is asked. In a test every chat runs so, with a home of its own.
const attended = () => process.env.CLAUDE_CODE_SESSION_ATTENDED !== '0' || Boolean(process.env.AEP_TEST_ROOT);

/** What the person wrote in a chat, newest first: here, by a click on an answer, or in the project's chat that handed it on. */
export function* wrote(file) {
  const cited = process.env.AEP_TEST_ROOT && process.env.AEP_TEST_CITED; // in a try no server is there to mark what it hands on
  for (const line of newest(file)) {
    if (!/"type":"(user|attachment)"/.test(line)) continue;
    const one = parsed(line);
    if (!one || one.isSidechain || one.isCompactSummary || !attended()) continue;
    const { questions, answers } = one.toolUseResult ?? {};
    if (questions && answers) { yield* Object.values(answers).map(String); continue; }
    const content = one.type === 'attachment' ? (one.attachment?.type === 'queued_command' ? one.attachment.prompt : null) : one.message?.content;
    const text = typeof content === 'string' ? content : (content ?? []).filter?.((its) => its.type === 'text').map((its) => its.text).join('\n');
    const origin = one.origin ?? one.attachment?.origin;
    // A command of the app and what it printed is no sentence of theirs.
    if (!text || /^\s*(<(local-command|command-|bash-)|\[(auto-continue\]|Request interrupted))/.test(text)) continue;
    // Without a mark of its own a message from a program looks typed, and a page it
    // shows may hold any mark. Only what the chat's server handed on is read further.
    if (origin ? origin.kind !== 'human' && origin.subkind !== 'projects-relay' : one.isMeta) continue;
    // Who wrote what stands in the server's own rows beside what it hands on, since the text can hold anything.
    if (origin?.subkind === 'projects-relay') { yield* (one.hearthRelayRows ?? one.attachment?.hearthRelayRows ?? []).filter((row) => row.author_kind === 'owner').map((row) => String(row.text ?? '')); continue; }
    for (const its of whoSaid(text, { id: one.uuid })) if (its.who === 'person' && (cited || (!its.cited && (its.id === one.uuid || origin?.kind === 'human')))) yield its.text;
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

/** When a chat began; of one without a record nobody knows, so nothing counts as its own. */
export function began(file) {
  try { const from = fs.openSync(file, 'r'); const part = Buffer.alloc(65536); fs.readSync(from, part, 0, part.length, 0); fs.closeSync(from); return Date.parse(/"timestamp":"([^"]+)"/.exec(part.toString('utf8'))[1]); } catch { return Infinity; }
}
