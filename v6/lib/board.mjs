// What the board shows, worked out from the pages of a project and from what the
// hooks noted (hooks/note.mjs). No model is asked. How far a line is says lib/finish.mjs alone, and
// what is not surely known is left out.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ended } from './check.mjs';
import { counted, lacks, named, outside, parts } from './finish.mjs';
import { anew, ask, isMain, project } from './git.mjs';
import { home } from './places.mjs';
import { jobs as jobsOf, key, newest, pagesIn, talk } from './record.mjs';

const stat = (file) => fs.statSync(file, { throwIfNoEntry: false });
const mark = (file) => { const its = stat(file); return its ? `${its.mtimeMs}/${its.size}` : '-'; };
const names = (folder) => { try { return fs.readdirSync(folder); } catch { return []; } };
const parsed = (line) => { try { return JSON.parse(line); } catch { return null; } };
const plain = (text) => text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/`|\*\*/g, '').trim();
const cut = (text, most = 160) => (text.length > most ? `${text.slice(0, most - 1).trimEnd()}…` : text);

/** The project a folder belongs to, also from one of its work folders, and where its notes stand. */
export function where(from) {
  const its = project(from);
  const root = its && path.basename(its.store) === '.git' ? path.dirname(its.store) : its?.root ?? path.resolve(from);
  const id = createHash('sha256').update(key(root)).digest('hex').slice(0, 16);
  return { root, id, log: path.join(home(), 'state/board', `${id}.jsonl`) };
}
/** The folders that may hold its finish line, the person's own part first, as in `finish.mjs`. */
const homes = (root) => [...outside(root), path.join(root, '.aep')];
export const hasLine = (root) => homes(root).some((one) => fs.existsSync(path.join(one, 'finish.md')));

// What a chat and its helpers did, from Claude Code's own record of them.

const TREE = /\.(?:aep|claude)[\\/]+worktrees[\\/]+([\w-](?:[\w.-]*[\w-])?)/g;
const treesIn = (text) => [...text.matchAll(TREE)].map(([, name]) => name);
const DOES = /"name":"(?:Write|Edit|MultiEdit|NotebookEdit|WebSearch|WebFetch)"|\bgit\b[^|;&]* commit\b/;
const words = (one) => (typeof one.message?.content === 'string' ? one.message.content : (one.message?.content ?? []).map((its) => its.text ?? '').join('\n'));

/** The job that is worked on in a work folder: the one of its name, or the only page that is new there. */
function jobIn(root, tree) {
  const pages = (at) => ['jobs', 'jobs/done'].flatMap((one) => names(path.join(at, '.aep', one))).filter((one) => one.endsWith('.md'));
  const folder = ['.aep', '.claude'].map((one) => path.join(root, one, 'worktrees', tree)).find((one) => fs.existsSync(one));
  const there = folder ? pages(folder) : [];
  const old = pages(root);
  const fresh = there.filter((one) => !old.includes(one));
  return !there.includes(`${tree}.md`) && !old.includes(`${tree}.md`) && fresh.length === 1 ? fresh[0].slice(0, -3) : tree;
}

/**
 * What a record says from the byte `from` on: `jobs` it worked on, `last` of them, `named` where it only
 * read one, `made` whose work folder it set up, `prs` it opened, the `steps` of its own task list, and how its talk stands.
 */
export function follow(root, file, from = 0) {
  const its = { to: stat(file)?.size ?? from, jobs: [], last: null, named: null, made: [], prs: {}, steps: {}, todos: null, does: null, talk: null };
  const opened = {};
  const tasks = {};
  let prompt = null;
  let first = true;
  const add = (list, name) => { if (!list.includes(name)) list.push(name); };
  for (const line of its.to > from ? newest(file, from) : []) {
    const talks = /"type":"(user|assistant)"/.test(line);
    const one = (first || (talks && (!its.talk || /worktrees[\\/]|jobs[\\/]|\/pull\/\d|pull_request|TodoWrite|TaskCreate|TaskUpdate|Task #\d/.test(line) || (!its.does && DOES.test(line))))) ? parsed(line) : null;
    // The last line may be half written: it is read again when it is whole.
    if (first && !one) its.to -= Buffer.byteLength(line);
    first = false;
    if (!one || !talks || one.isMeta) continue;
    const content = Array.isArray(one.message?.content) ? one.message.content : [];
    const uses = content.filter((part) => part.type === 'tool_use');
    its.talk ??= {
      at: Date.parse(one.timestamp),
      // Stopped with Esc, or broken off by an error: nobody works on, and no hook says so.
      off: one.isApiErrorMessage === true || (one.type === 'user' && /^\[Request interrupted/.test(words(one))),
      asks: one.type === 'assistant' && uses.some((part) => part.name === 'AskUserQuestion'),
    };
    for (const part of content) {
      const url = part.type === 'tool_result' && !part.is_error && /\/pull\/(\d+)/.exec(JSON.stringify(part.content ?? ''))?.[1];
      if (url) opened[part.tool_use_id] = Number(url);
      const task = part.type === 'tool_result' && /^\W*Task #(\d+) created/.exec(words({ message: { content: [].concat(part.content ?? '').map((text) => (typeof text === 'string' ? { text } : text)) } }))?.[1];
      if (task) tasks[part.tool_use_id] = task;
    }
    for (const { page, wrote } of pagesIn(one)) {
      const job = path.basename(page, '.md');
      if (wrote) { add(its.jobs, job); its.last ??= job; } else its.named ??= job;
    }
    for (const part of uses.reverse()) {
      its.does ??= /^(Write|Edit|MultiEdit|NotebookEdit)$/.test(part.name) || /\bgit\b[^|;&]* commit\b/.test(part.input?.command ?? '') ? 'build' : /^Web(Search|Fetch)$/.test(part.name) ? 'research' : null;
      if (part.name === 'TodoWrite' && Array.isArray(part.input?.todos)) its.todos ??= [part.input.todos.filter((todo) => todo.status === 'completed').length, part.input.todos.length];
      if (part.name === 'TaskUpdate' && part.input?.status) its.steps[part.input.taskId] ??= part.input.status;
      if (tasks[part.id]) its.steps[tasks[part.id]] ??= 'pending';
      const command = String(part.input?.command ?? '');
      const trees = /^(Write|Edit|MultiEdit|NotebookEdit|Bash|PowerShell)$/.test(part.name) ? treesIn(command || String(part.input?.file_path ?? '')) : [];
      // A command in the folder where the chat stands.
      if (!trees.length && command) trees.push(...treesIn(one.cwd ?? ''));
      const jobs = [...new Set(trees)].map((tree) => jobIn(root, tree));
      jobs.forEach((job) => add(its.jobs, job));
      if (jobs.length) its.last ??= jobs.at(-1);
      if (/\bworktree +add\b/.test(command)) jobs.forEach((job) => add(its.made, job));
      const number = opened[part.id];
      if (number && jobs.length === 1 && (/\bgh +pr +(create|ready)\b/.test(command) || /create_pull_request$/.test(part.name))) its.prs[jobs[0]] ??= { number, draft: /--draft\b|\s-d\b/.test(command) };
    }
    if (one.type === 'user' && one.isSidechain && words(one)) prompt = words(one);
  }
  // A helper that has done nothing yet: the folder its task names.
  const told = [...new Set(treesIn(prompt ?? ''))].map((tree) => jobIn(root, tree));
  if (!its.jobs.length && told.length === 1) its.named ??= told[0];
  return its;
}

/** Two parts of one record, the older first. */
const join = (old, more) => ({ to: more.to, jobs: [...new Set([...old.jobs ?? [], ...more.jobs])], last: more.last ?? old.last ?? null, named: more.named ?? old.named ?? null, made: [...new Set([...old.made ?? [], ...more.made])], prs: { ...old.prs, ...more.prs }, steps: { ...old.steps, ...more.steps }, todos: more.todos ?? old.todos ?? null, does: more.does ?? old.does ?? null, talk: more.talk ?? old.talk ?? null });
const EMPTY = { jobs: [], made: [], prs: {}, to: 0 };
/** The task list of a chat as `[done, all]`; null where it has none, or worked on more than one job. */
const stepsOf = (did) => {
  const list = Object.values(did.steps ?? {}).filter((one) => one !== 'deleted');
  const its = did.todos ?? [list.filter((one) => one === 'completed').length, list.length];
  return did.jobs.length === 1 && its[1] ? its : null;
};

/** What the hooks noted, as chats with their helpers. A line that isn't whole is passed over. */
export function noted(log) {
  const chats = new Map();
  const text = [`${log}.old`, log].map((file) => { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } }).join('\n');
  for (const line of text.split('\n')) {
    const one = line && parsed(line);
    if (!one?.id || !one.file) continue;
    if (!chats.has(one.id)) chats.set(one.id, { id: one.id, file: one.file, helpers: new Map(), did: EMPTY });
    const chat = chats.get(one.id);
    Object.assign(chat, { file: one.file, pid: one.pid ?? chat.pid, page: one.page ?? chat.page, name: one.name ?? chat.name, entry: one.entry ?? chat.entry, at: one.at });
    if (one.agent) {
      const old = chat.helpers.get(one.agent) ?? { did: EMPTY };
      if (one.what === 'helper' || chat.helpers.has(one.agent)) chat.helpers.set(one.agent, { ...old, type: one.type || old.type, file: helperFile(one.file, one.agent), ...(one.what === 'helper' ? { from: one.at, over: false } : { over: true }), did: one.did ? join(old.did, one.did) : old.did });
      continue;
    }
    if (one.what === 'start') { chat.ended = false; if (one.source !== 'compact') chat.quiet = one.at; }
    if (one.what === 'stop') chat.quiet = one.at;
    if (one.what === 'end') chat.ended = true;
    if (one.did) chat.did = join(chat.did, one.did);
  }
  return chats;
}
export const helperFile = (file, id) => path.join(file.replace(/\.jsonl$/, ''), 'subagents', `${id.startsWith('agent-') ? id : `agent-${id}`}.jsonl`);

/**
 * The chats that run on this computer now, by their id, as Claude Code itself keeps them while they run. Its folder is
 * documented, what stands in the files isn't: a word that isn't known here says nothing. `status` is busy, waiting or idle.
 */
export function running() {
  const folder = path.join(process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), '.claude'), 'sessions');
  const its = new Map();
  for (const name of names(folder).filter((one) => /^\d+\.json$/.test(one))) {
    let one; try { one = parsed(fs.readFileSync(path.join(folder, name), 'utf8')); } catch { continue; /* it has just ended */ }
    if (typeof one?.sessionId !== 'string' || !Number(one.pid) || typeof one.cwd !== 'string' || !runs(one.pid)) continue;
    its.set(one.sessionId, {
      id: one.sessionId, pid: one.pid, cwd: one.cwd,
      file: path.join(folder, '../projects', one.cwd.replace(/[^a-zA-Z0-9]/g, '-'), `${one.sessionId}.jsonl`),
      ...(/^(busy|waiting|idle)$/.test(one.status) ? { status: one.status } : {}),
      ...(one.status === 'waiting' && typeof one.waitingFor === 'string' ? { for: one.waitingFor } : {}),
      ...(typeof one.name === 'string' ? { name: one.name } : {}),
      ...(typeof one.entrypoint === 'string' ? { entry: one.entrypoint } : {}),
      ...(/^session_\w+$/.test(one.bridgeSessionId ?? '') ? { page: `https://claude.ai/code/${one.bridgeSessionId}` } : {}),
    });
  }
  return its;
}

/** When the person last wrote in a chat themselves. */
function spokeIn(file) { for (const one of talk(file)) if (/^(person|answers)$/.test(one.who)) return Date.parse(one.at); return 0; }

/** Whether the program of a chat still runs. */
function runs(pid) { try { process.kill(pid, 0); return true; } catch (error) { return error.code === 'EPERM'; } }
/** After this long without a word nobody is said to be at work. A long check writes nothing either. */
const QUIET = 30 * 60_000;
/** How a thread stands, what matters most first. */
const THREAD = ['needs', 'works', 'paused', 'off', 'done'];
const READER = /reader$|review/i;
const SEEKER = /^(Explore|web-fetch|claude-code-guide)$|research|scout/i;
/** What an agent does: by its kind, else by what it last did itself, a file written or a page of the web read. Else nothing is said. */
const doing = (type, does) => (READER.test(type ?? '') ? 'check' : SEEKER.test(type ?? '') ? 'research' : does ?? 'some');

// The pages.

const letters = (text) => text.replace(/[`*"'“”‘’]/g, '').replace(/\s+/g, ' ').replace(/[\s.:]+$/, '').trim().toLowerCase();
/** What a line is known by: its few words, so that its sentence may be written anew. */
const plainly = (line) => letters(named(line).title);
/** A description as a sentence of its own; nothing where there is none. */
const sentence = (text) => { const its = cut(plain(text ?? ''), 300); return its && !its.startsWith('<') ? (/[\p{L}\p{N})]$/u.test(its) ? `${its}.` : its) : undefined; };
/** Which lines a job's `serves:` means: each that it names whole, or the only one it is the beginning of. */
function served(serves, lines) {
  let rest = ` ${letters(serves)} `;
  const its = [];
  for (const line of [...lines].sort((a, b) => b.text.length - a.text.length)) {
    const at = line.text.length > 2 ? rest.indexOf(line.text) : -1;
    if (at < 0 || /[\p{L}\p{N}]/u.test(rest[at - 1] + rest[at + line.text.length])) continue;
    its.push(line);
    rest = rest.slice(0, at) + rest.slice(at + line.text.length);
  }
  if (its.length) return its;
  const begins = rest.trim().length > 7 ? lines.filter((line) => line.text.startsWith(rest.trim())) : [];
  return begins.length === 1 ? begins : [];
}

/** Where something to try stands: an address of the web, or a page inside the project; else null. */
export function toTry(text, root, folder) {
  for (const [word] of text.matchAll(/https?:\/\/[^\s<>"'`]+|[^\s<>"'`]+\.(?:html?|pdf|png|jpe?g|svg)\b/gi)) {
    if (/^https?:/i.test(word)) {
      try { const url = new URL(word.replace(/[).,;:!?\]]+$/, '')); if (!url.username && !url.password) return { url: url.href }; } catch { /* no address */ }
      continue;
    }
    try {
      const file = fs.realpathSync(path.resolve(folder, word));
      if (key(file).startsWith(`${key(fs.realpathSync(root))}/`) && fs.statSync(file).isFile()) return { file };
    } catch { /* not there */ }
  }
  return null;
}

/** A reader of one project. `look()` gives the board, or null where nothing changed since the last time. */
export function board(from) {
  const at = where(from);
  const { root } = at;
  const kept = new Map(); // what was read, by file
  const lasting = new Map(); // since when a line is where it is, where that was seen
  let before = null;
  let pages = null; // the two pages as they were last whole
  let chats = new Map();
  let logged = null;

  /** What `make` gives, again only when the mark is another one. */
  const once = (name, its, make) => {
    const old = kept.get(name);
    if (old?.its === its) return old.value;
    const value = make(old?.value);
    kept.set(name, { its, value });
    return value;
  };
  const read = (file) => once(file, mark(file), () => { try { return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'); } catch { return null; } });

  /** The finish line as it stands in main. */
  function texts() {
    const its = project(root);
    const folder = homes(root).find((one) => fs.existsSync(path.join(one, 'finish.md'))) ?? homes(root).find((one) => fs.existsSync(path.join(one, 'features.md'))) ?? path.join(root, '.aep');
    const both = ['finish.md', 'features.md'];
    const other = its?.branch && !isMain(its, its.branch) && folder.startsWith(root);
    const moved = other ? `${mark(path.join(its.store, 'packed-refs'))} ${['main', 'master', 'trunk'].map((one) => mark(path.join(its.store, 'refs/heads', one)))}` : '';
    // The project's own folder stands on another branch: what is ticked there is not in main yet.
    const main = other && once('main', moved, () => {
      const name = (ask(root, 'for-each-ref', '--format=%(refname:short)', 'refs/heads') ?? '').split('\n').find((one) => one && isMain(its, one));
      return name ? both.map((one) => ask(root, 'show', `refs/heads/${name}:.aep/${one}`)?.replace(/\r\n/g, '\n') ?? null) : null;
    });
    const now = main && main.some((one) => one !== null) ? main : both.map((one) => read(path.join(folder, one)));
    // Empty, or in the middle of a merge: the last whole ones stand until it is whole again.
    const torn = both.find((_, i) => now[i] !== null && (!now[i].trim() || /^(<{7}|>{7}) /m.test(now[i])));
    if (!torn || !pages) pages = { texts: now.map((one) => (torn && one !== null && (!one.trim() || /^(<{7}|>{7}) /m.test(one)) ? null : one)), at: Date.now() };
    return { texts: pages.texts, torn: torn ? { file: torn, at: pages.at } : null, its };
  }

  /** The chats, each with what it does now. Only what may still go on is looked at again. */
  function talks() {
    const now = `${mark(`${at.log}.old`)} ${mark(at.log)}`;
    if (now !== logged) { chats = noted(at.log); logged = now; }
    const alive = new Map();
    const live = running();
    const list = [...chats.values()];
    // One that began before the hooks did is known from now on.
    for (const one of live.values()) if (!chats.has(one.id) && once(`root ${one.cwd}`, 1, () => key(where(one.cwd).root)) === key(root)) list.push({ id: one.id, file: one.file, at: Date.now(), helpers: new Map(), did: EMPTY });
    const catchUp = (file, did) => { const its = stat(file); return its && its.size > (did.to ?? 0) ? once(`follow ${file} ${did.to}`, its.size, (old) => join(old ?? did, follow(root, file, (old ?? did).to))) : did; };
    return list.map((chat) => {
      const its = live.get(chat.id);
      const fresh = Date.now() - chat.at < 7 * 24 * 3600_000;
      const up = Boolean(its) || (!chat.ended && fresh && (!chat.pid || (alive.has(chat.pid) ? alive.get(chat.pid) : alive.set(chat.pid, runs(chat.pid)).get(chat.pid))));
      const seen = fresh ? stat(chat.file)?.mtimeMs ?? 0 : 0;
      const did = fresh ? catchUp(chat.file, chat.did) : chat.did;
      const spoke = (its) => Date.now() - its < QUIET;
      const jobs = did.jobs;
      const on = its?.status ? its.status !== 'idle' : Boolean(up && did.talk && did.talk.at > (chat.quiet ?? 0) && !did.talk.off && (spoke(seen) || did.talk.asks));
      const helpers = [...chat.helpers.entries()].map(([id, one]) => {
        const its = fresh ? catchUp(one.file, one.did) : one.did;
        // One that has shown no folder yet belongs to the chat's job, where that has only one.
        const own = its.jobs.length ? its.jobs : its.named ? [its.named] : jobs.length === 1 ? jobs : [];
        return { id, type: one.type, kind: doing(one.type, its.does), from: one.from, jobs: own, last: its.last ?? own.at(-1), prs: its.prs, steps: stepsOf(its), on: Boolean(up && !one.over && spoke(Math.max(one.from ?? 0, fresh ? stat(one.file)?.mtimeMs ?? 0 : 0))) };
      });
      return { id: chat.id, file: chat.file, page: its?.page ?? chat.page, name: its?.name ?? chat.name, entry: its?.entry ?? chat.entry, up: Boolean(up), seen: seen || chat.at, on, asks: Boolean(on && (its?.status ? its.status === 'waiting' : did.talk.asks)), for: its?.for, jobs, last: did.last ?? did.named, made: did.made, prs: did.prs, steps: stepsOf(did), kind: doing(null, did.does), helpers };
    });
  }

  /** One job with all that is known of it. */
  function jobNow(one, all, its, lines) {
    const name = one.name.slice(0, -3);
    const text = read(one.file) ?? '';
    const at = parts(text);
    const line = (word) => Object.values(at).flat().map((entry) => new RegExp(`^${word}: *(.+)$`, 'i').exec(entry)?.[1]).find((entry) => entry && !entry.startsWith('<'));
    const mine = all.filter((chat) => chat.jobs.includes(name) || chat.last === name);
    const now = all.filter((chat) => chat.on && chat.last === name);
    const helpers = all.flatMap((chat) => chat.helpers.filter((helper) => helper.jobs.includes(name)));
    const busy = helpers.filter((helper) => helper.on && helper.last === name);
    const open = one.state !== 'main';
    const folder = one.tree ?? root;
    // The folder where its work is: of its own name, or the only one that holds its page.
    const started = one.state !== 'open' || Boolean(one.tree && (path.basename(one.tree) === name || !fs.existsSync(path.join(root, '.aep/jobs', one.name)))) || !its || !isMain(its, its.branch) || all.some((chat) => chat.made.includes(name));
    const pr = [...all.map((chat) => chat.prs[name]), ...helpers.map((helper) => helper.prs[name])].filter(Boolean).at(-1);
    const head = one.tree && fs.existsSync(path.join(one.tree, '.git')) ? project(one.tree) : null;
    const check = open && head?.worktree ? once(`check ${one.tree}`, `${mark(path.join(head.own, 'logs/HEAD'))} ${mark(path.join(head.store, 'aep/checks'))} ${mark(path.join(head.store, 'logs/HEAD'))}`, () => { try { return ended(one.tree); } catch { return null; } }) : null;
    const steps = [...mine, ...helpers].filter((who) => who.steps && who.last === name).map((who) => who.steps);
    const ticked = one.tree && open ? counted(root, read(path.join(one.tree, '.aep/finish.md')), null) : null;
    const reader = busy.find((helper) => READER.test(helper.type ?? ''));
    const needs = open ? line('needs you') : null;
    // Who works on it now comes before who worked on it once.
    const there = all.filter((chat) => (chat.last === name && !chat.ended) || chat.helpers.some((helper) => helper.on && helper.last === name));
    return {
      name, state: one.state, open, started,
      title: plain(/^# +(.+?)\s*$/m.exec(text)?.[1] ?? name),
      about: sentence(text.split(/^## +goal *$/mi)[1]?.trim().replace(/^[-*] +/, '').split(/\n\s*\n|\n(?=[-*#] *)/)[0].replace(/\s+/g, ' ').replace(/^(#|[\w ]+: ).*/, '')),
      serves: line('serves') ?? '', after: (line('waits for') ?? '').replace(/[`[\]]/g, '').replace(/\.md\b.*$/, '').trim().split('/').at(-1),
      next: plain((at.next ?? [])[0] ?? ''),
      needs: needs && !/^(none|nothing|no|-)\W*$/i.test(needs) ? plain(needs) : null,
      tries: needs ? toTry(needs, root, folder) : null,
      spoke: needs ? Math.max(0, ...mine.map((chat) => once(`spoke ${chat.file}`, stat(chat.file)?.size, () => spokeIn(chat.file)))) : 0,
      failed: check === 'failed',
      checking: reader ? { say: 'A second look', at: reader.from } : pr && !pr.draft && open ? { say: `Pull request ${pr.number} waits to go in` } : one.state === 'finished' ? { say: 'Finished, not in main yet' } : check === 'passed' ? { say: 'Its check passed' } : null,
      ticks: new Set(ticked ? [...ticked.must.all, ...ticked.may.all].filter((entry) => /^\[x\]/i.test(entry)).map(plainly) : []),
      steps: steps.length ? steps.reduce(([done, all], [more, most]) => [done + more, all + most]) : null,
      pr: pr?.number, now: now.length + busy.length, crew: [...now, ...busy].map((who) => who.kind),
      // Counted only where the chat that set its folder up was noted, so that nobody before it is missed.
      worked: mine.some((chat) => chat.made.includes(name)) ? [...mine.filter((chat) => chat.jobs.includes(name)), ...helpers].map((who) => who.id) : null,
      seen: Math.max(0, ...mine.map((chat) => chat.seen)),
      since: head?.worktree && one.state === 'open' ? stat(path.join(one.tree, '.git'))?.mtimeMs : undefined,
      threads: (there.length ? there : mine).map((chat) => chat.id),
      chats: (there.length ? there : mine).filter((chat) => chat.page).sort((a, b) => b.asks - a.asks || b.seen - a.seen).map((chat) => chat.page),
    };
  }

  /** The chats a person has in this project, by id; one without a screen (`claude -p`) is none. Only one that Claude Code itself named is listed. */
  function threadsOf(all, jobs) {
    const day = 24 * 3600_000;
    return new Map(all.filter((one) => !one.entry?.startsWith('sdk')).flatMap((one) => {
      const mine = jobs.filter((job) => one.jobs.includes(job.name));
      const over = mine.length > 0 && mine.every((job) => !job.open);
      const state = one.asks ? 'needs' : one.on || one.helpers.some((helper) => helper.on) ? 'works' : over ? 'done' : one.up ? 'paused' : 'off';
      // One that was closed without a job left open is nobody's concern after a day.
      if (Date.now() - one.seen > (state === 'off' && mine.length ? 7 : 1) * day && !one.up) return [];
      const ask = one.asks ? (/permission|sandbox/.test(one.for ?? '') ? 'Needs your permission' : 'Asks you something') : undefined;
      const waits = mine.find((job) => job.open && job.needs)?.needs;
      const title = cut(plain(one.name ?? mine.at(-1)?.title ?? ''), 90) || 'No name';
      const on = cut(mine.find((job) => job.name === one.last)?.title ?? mine.at(-1)?.title ?? '', 90);
      const who = [...(one.on ? [one] : []), ...one.helpers.filter((helper) => helper.on)];
      return [[one.id, { title, state: waits && !ask ? 'needs' : state, own: state, page: one.page, at: one.seen, ask, known: Boolean(one.entry), say: state === 'done' ? '' : ask ?? waits ?? (on === title ? '' : on), jobs: mine, who }]];
    }));
  }

  /** One card: where a line stands and the small facts about it. */
  function card(line, jobs, kind, threads) {
    const { text, entry } = line;
    const ticked = /^\[x\]/i.test(entry) || kind === 'was';
    const lack = ticked ? lacks(entry, root) : null;
    const fault = /\bBroken: *(.+?)(?=\. (?:Added|Changes|Shown):|$)/i.exec(entry)?.[1];
    const its = { id: line.id, title: line.title, about: line.about, may: kind === 'may', added: /\bAdded:/.test(entry) };
    const mine = jobs.filter((one) => one.lines.includes(text));
    const open = mine.filter((one) => one.open);
    const main = mine.length - open.length;
    const under = open.filter((one) => one.started);
    if (mine.length) Object.assign(its, { jobs: mine.length, over: main });
    // How full the ring is: jobs in main, and of each running one the part of its own task list that is done. It goes back where
    // steps are added, since that is how it stands. Nothing known, or nothing open and the line not done yet: no amount.
    const steps = under.filter((one) => one.steps);
    if (steps.length) its.steps = steps.map((one) => one.steps).reduce(([done, all], [more, most]) => [done + more, all + most]);
    if (steps.length || (main && open.length)) its.part = Math.round(100 * (main + steps.reduce((sum, one) => sum + one.steps[0] / one.steps[1], 0)) / mine.length);
    const pr = mine.filter((one) => one.pr).at(-1)?.pr;
    if (pr) its.pr = pr;
    const put = (col, state, say, more = {}) => Object.assign(its, { col, state, say: cut(say) }, more);
    if (ticked && !lack && !fault) {
      put(3, 'done', '');
      if (mine.length && mine.every((one) => one.worked)) its.worked = new Set(mine.flatMap((one) => one.worked)).size;
      return its;
    }
    const now = open.reduce((sum, one) => sum + one.now, 0);
    if (now) its.now = now;
    const crew = (fix) => { if (now) { its.crew = {}; for (const one of open.flatMap((job) => job.crew)) { const kind = fix && one === 'build' ? 'repair' : one; its.crew[kind] = (its.crew[kind] ?? 0) + 1; } } };
    const needs = open.find((one) => one.tries) ?? open.find((one) => one.needs);
    const failed = under.find((one) => one.failed);
    const check = under.filter((one) => one.checking || one.ticks.has(text));
    const work = under.filter((one) => !check.includes(one));
    // Nothing is said of who is at it where no chat of it was ever noted.
    const rest = () => { const seen = Math.max(0, ...under.map((one) => one.seen)); return !now && seen ? { rests: seen } : {}; };
    const busy = (list) => list.find((one) => one.now) ?? list[0];
    if (needs) put(2, 'need', needs.needs, needs.tries ? { tries: needs.tries, spoke: needs.spoke || undefined } : {});
    else if (fault) put(under.length ? (work.length || !check.length ? 1 : 2) : 0, 'fix', `Repair: ${plain(fault)}`, under.length ? rest() : {});
    else if (failed) put(1, 'fix', 'Its check failed', rest());
    else if (lack) put(2, 'check', `Ticked, but ${lack}`);
    else if (work.length) put(1, 'work', busy(work).next || busy(work).title, rest());
    else if (check.length) { const one = busy(check); put(2, 'check', one.checking?.say ?? 'Ticked, not in main yet', one.checking?.at ? { at: one.checking.at } : {}); }
    else if (main) put(1, 'work', `In main so far: ${mine.find((one) => !one.open).title}`);
    else {
      put(0, 'next', '');
      const after = open.map((one) => one.after).filter(Boolean).map((name) => jobs.find((one) => one.name === name)).find((one) => one?.open);
      if (after) its.after = after.title;
    }
    crew(its.state === 'fix');
    if (its.col) {
      const first = Math.min(...work.map((one) => one.since ?? Infinity));
      const old = lasting.get(line.id);
      const same = old && old.state === its.state && old.col === its.col;
      if (!same) lasting.set(line.id, { state: its.state, col: its.col, at: its.at ?? (old ? Date.now() : its.state === 'work' && Number.isFinite(first) ? first : null) });
      its.at = lasting.get(line.id).at ?? undefined;
      const links = [...new Map(open.flatMap((one) => one.chats.slice(0, 3).map((page) => [page, { page, title: cut(one.title, 90) }]))).values()];
      if (links.length) its.chats = links;
      const states = open.flatMap((one) => one.threads).map((id) => threads.get(id)?.own).filter(Boolean);
      its.thread = THREAD.find((one) => states.includes(one));
      its.ask = open.flatMap((one) => one.threads).map((id) => threads.get(id)?.ask).find(Boolean);
    } else lasting.set(line.id, { state: its.state, col: 0, at: null });
    return its;
  }

  /** How many lines of the iteration got their tick in main today; only from Git. */
  function today(its, lines) {
    if (!its?.branch || !isMain(its, its.branch)) return 0;
    const day = new Date(); day.setHours(0, 0, 0, 0);
    const then = once('today', `${day.getTime()} ${mark(path.join(its.store, 'logs/HEAD'))}`, () => {
      const asked = (...args) => ask(root, ...args)?.trim().split('\n').filter(Boolean) ?? [];
      const since = `--since=${day.toISOString()}`;
      const first = asked('log', '--first-parent', since, '--format=%H', 'HEAD', '--', '.aep/finish.md').at(-1);
      if (!first) return null;
      const had = (rev) => ask(root, 'show', `${rev}:.aep/finish.md`);
      const ticks = (text) => new Set((text ?? '').split('\n').length ? [...parts(text ?? '').must ?? [], ...parts(text ?? '').may ?? []].filter((one) => /^\[x\]/i.test(one)).map(plainly) : []);
      return { old: ticks(had(`${first}^`) ?? had(first)), now: ticks(had('HEAD')) };
    });
    return then ? lines.filter((one) => one.state === 'done' && then.now.has(one.id) && !then.old.has(one.id)).length : 0;
  }

  function build() {
    const { texts: [finish, list], torn, its } = texts();
    const far = counted(root, finish, list);
    const at = parts(finish ?? '');
    const all = talks();
    const seen = new Set();
    /** One line; `end` is what closes it, such as its iteration, and no part of what it says. */
    const line = (entry, end = null) => {
      let { title, text: about } = named(entry);
      const mark = end?.exec(about || title);
      if (mark && about) about = about.slice(0, mark.index); else if (mark) title = title.slice(0, mark.index);
      const text = letters(title);
      let id = text;
      for (let n = 2; seen.has(id); n += 1) id = `${text} ${n}`;
      seen.add(id);
      return { id, text, entry, title: plain(title).replace(/\.$/, ''), about: sentence(about), end: mark?.[1] };
    };
    const now = [...(far?.must.all ?? []).map((one) => [line(one), 'must']), ...(far?.may.all ?? []).map((one) => [line(one), 'may'])];
    // An accepted line says its iteration, or its version where it came between two: "A guest pays. i3. Shown: ...".
    const OF = /(?:^|\.? )(i\d+|v\d[\w.+-]*?)\.?$/;
    const was = Object.entries(parts(list ?? '')).filter(([name]) => !/^(|iterations)$/.test(name)).flatMap(([, entries]) => entries).filter((one) => !/\bProposed\.?$/.test(one)).map((entry) => { const one = line(entry, OF); return { ...one, n: one.end ?? null }; });
    const known = [...now.map(([one]) => one), ...was];
    const pages = [...jobsOf(root), ...outside(root).flatMap((folder) => names(path.join(folder, 'jobs')).filter((one) => one.endsWith('.md')).map((name) => ({ name, file: path.join(folder, 'jobs', name), tree: null, state: 'open' })))];
    const jobs = pages.map((one) => { const job = jobNow(one, all, its); return { ...job, lines: served(job.serves, known).map((found) => found.text) }; });
    const threads = threadsOf(all, jobs);
    const title = far?.title && !far.title.startsWith('<') ? far.title : null;
    const n = /\biteration +(\d+)/i.exec(title ?? '')?.[1] ?? null;
    const iterations = [];
    const iteration = (name, label, kind, more) => { let one = iterations.find((its) => its.name === name); if (!one) iterations.push(one = { name, label, kind, cards: [], ...more }); return one; };
    for (const one of was.filter((its) => !its.n)) iteration('before', 'Before', 'was').cards.push(card(one, jobs, 'was', threads));
    // "- i8, accepted 2027-01-04, out as 2.1.0: ..."
    const gone = new Map((parts(list ?? '').iterations ?? []).map((one) => [/^(i\d+)\b/i.exec(one)?.[1].toLowerCase(), /^[^:]*\bout as v?(\d[\w.+-]*)/i.exec(one)?.[1]]).filter(([name]) => name));
    const order = (x, y) => x.localeCompare(y, 'en', { numeric: true });
    const numbers = [...new Set([...gone.keys(), ...was.map((one) => one.n).filter((one) => one?.startsWith('i'))])].sort(order);
    const between = [...new Set(was.map((one) => one.n).filter((one) => one?.startsWith('v')))].sort(order);
    const put = (one) => iteration(one, `Version ${one.slice(1)}`, 'was', { tag: one.slice(1), out: true, between: true });
    for (const one of numbers) {
      // What came between two iterations stands where its version belongs.
      if (gone.get(one)) while (between.length && order(between[0].slice(1), gone.get(one)) < 0) put(between.shift());
      iteration(one, `Iteration ${one.slice(1)}`, 'was', gone.get(one) ? { tag: gone.get(one), out: true } : {});
    }
    between.forEach(put);
    for (const one of was.filter((its) => its.n)) iteration(one.n).cards.push(card(one, jobs, 'was', threads));
    if (now.length) { const one = iteration(n ? `i${n}` : 'now', n ? `Iteration ${n}` : 'This iteration', 'now', far.becomes ? { tag: cut(plain(far.becomes), 20) } : {}); one.kind = 'now'; one.cards.push(...now.map(([its, kind]) => card(its, jobs, kind, threads))); }
    const wish = (entry) => { const one = line(entry, /\s*\(([^()]*\b\d{4}-\d\d-\d\d[^()]*)\)$/); return { id: one.id, title: one.title, about: one.about, say: one.end ?? '', col: 0, state: 'next' }; };
    if (at.next?.length) iteration('next', n ? `Iteration ${Number(n) + 1}` : 'Next iteration', 'next').cards.push(...at.next.map(wish));
    if (at.someday?.length) iteration('later', 'Later', 'later').cards.push(...at.someday.map(wish));
    for (const one of iterations) { const must = one.cards.filter((its) => !its.may); one.all = must.length; one.done = must.filter((its) => its.state === 'done').length; }
    const shown = iterations.filter((one) => one.cards.length);
    const current = shown.find((one) => one.kind === 'now') ?? shown.filter((one) => one.kind === 'was').at(-1) ?? shown[0];
    if (current?.kind === 'now') current.today = today(its, current.cards.filter((one) => !one.may));
    // The product as it stands in main is the iteration now once something of it is done, and the one before until then. An older
    // one can't be opened any more.
    const newest = current?.kind === 'now' && !current.done ? shown.filter((one) => one.kind === 'was').at(-1) : current;
    const whole = /^(?:- *)?try: *(.+)$/mi.exec(read(path.join(root, '.aep/project.md')) ?? '')?.[1];
    const tries = newest && whole ? toTry(whole, root, root) : null;
    if (tries) newest.tries = tries;
    // What goes on beside the plan: threads that serve no line of this iteration, and jobs that do neither and have no thread here.
    const planned = new Set(now.map(([one]) => one.text));
    const beside = (job) => !job.lines.some((text) => planned.has(text));
    const extra = [...threads].filter(([, one]) => one.known && one.jobs.every(beside)).sort(([, a], [, b]) => b.at - a.at);
    const loose = extra.map(([id, one]) => {
      const crew = {};
      for (const { kind } of one.who) crew[kind] = (crew[kind] ?? 0) + 1;
      return { id: `thread ${id}`, loose: true, title: one.title, about: one.jobs.at(-1)?.about, say: one.say, ask: one.ask, thread: one.state, ...(one.state === 'done' ? { col: 3, state: 'done' } : { col: 1, state: 'work' }), ...(one.who.length ? { now: one.who.length, crew } : {}), ...(one.page ? { chats: [{ page: one.page, title: one.title }] } : {}) };
    }).concat(jobs.filter((one) => one.open && !one.lines.length && (one.started || !shown.length) && !one.threads.some((id) => extra.some(([its]) => its === id))).map((one) => ({
      id: `job ${one.name}`, loose: true, title: cut(one.title, 90), about: one.about, say: cut(one.needs ?? one.next), ...(one.needs ? { col: 2, state: 'need' } : one.started ? { col: 1, state: 'work' } : { col: 0, state: 'next' }), ...(one.now ? { now: one.now, crew: Object.fromEntries([...new Set(one.crew)].map((kind) => [kind, one.crew.filter((its) => its === kind).length])) } : {}),
    })));
    return {
      id: where(root).id,
      name: title ? plain(title.split(/:\s*iteration\b/i)[0]) : plain(/^# +What (.+?) does\s*$/m.exec(list ?? '')?.[1]?.replace(/^<.*/, '') || path.basename(root)),
      draft: Boolean(now.length && !/^\d{4}-/.test(far.agreed ?? '')),
      torn, current: current?.name ?? null, iterations: shown, loose, computer: os.hostname(),
    };
  }

  /** What a change would show in, cheaply: no file is read for it. */
  function marks() {
    const its = project(root);
    const trees = ['.aep/worktrees', '.claude/worktrees'].flatMap((one) => names(path.join(root, one)).map((name) => path.join(root, one, name)));
    const store = its?.store ?? root;
    const own = names(path.join(store, 'worktrees')).map((name) => mark(path.join(store, 'worktrees', name, 'logs/HEAD')));
    const files = [...homes(root), ...trees.map((one) => path.join(one, '.aep'))].flatMap((one) => [mark(path.join(one, 'finish.md')), mark(path.join(one, 'features.md'))]).concat(mark(path.join(root, '.aep/project.md')));
    const jobs = jobsOf(root).map((one) => `${one.file} ${one.at} ${one.state}`);
    const away = outside(root).flatMap((one) => names(path.join(one, 'jobs')).map((name) => mark(path.join(one, 'jobs', name))));
    const live = talks().map((one) => `${one.id} ${one.on} ${one.asks}${one.for} ${one.up} ${one.name} ${one.page} ${one.last} ${one.jobs} ${one.helpers.map((helper) => `${helper.on}${helper.last}`)} ${JSON.stringify([one.prs, one.steps, one.helpers.map((helper) => helper.steps), one.kind, one.helpers.map((helper) => helper.kind)])}`);
    return JSON.stringify([its?.branch, mark(path.join(store, 'logs/HEAD')), mark(path.join(store, 'packed-refs')), mark(path.join(store, 'aep/checks')), new Date().getDate(), own, files, jobs, away, live]);
  }

  let passing = null;
  let waits = 0;
  return {
    ...at,
    /** A file that is being written is read once it lies still for one look; of a place that never does, every third. */
    look(atOnce = false) {
      anew();
      const now = marks();
      if (now === before) return null;
      if (!atOnce && passing !== now && waits < 2) { passing = now; waits += 1; return null; }
      before = now;
      waits = 0;
      return build();
    },
  };
}
