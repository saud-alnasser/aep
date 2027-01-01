// What the board shows, worked out from the pages of a project and from what the
// hooks noted (claude/hooks/note.mjs). No model is asked. How far a line is says lib/finish.mjs alone, and
// what is not surely known is left out.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ended, standing } from './check.mjs';
import { commands, gitCall, nameOf, posix } from './commands.mjs';
import { counted, gather, lacks, named, outside, own as ownPage, pages as listed, parts } from './finish.mjs';
import { anew, ask, isMain, project } from './git.mjs';
import { home } from './places.mjs';
import { folders, jobs as jobsOf, key, newest, pagesIn, talk } from './record.mjs';

const stat = (file) => fs.statSync(file, { throwIfNoEntry: false });
const mark = (file) => { const its = stat(file); return its ? `${its.mtimeMs}/${its.size}` : '-'; };
const names = (folder) => { try { return fs.readdirSync(folder); } catch { return []; } };
const parsed = (line) => { try { return JSON.parse(line); } catch { return null; } };
const plain = (text) => text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/`|\*\*/g, '').trim();
/** The stage a version is given behind its number: "1.3.0, beta". */
const STAGED = /, *(pre-alpha|alpha|beta|production)\b.*$/i;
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

// What a chat and its helpers did, from Claude Code's own record of them.

const TREE = /\.(?:aep|claude)[\\/]+worktrees[\\/]+([\w-](?:[\w.-]*[\w-])?)/g;
/** The work folders that stand anywhere else, each with the ways in which a command may name it. */
const others = (root, all = folders(root)) => all.slice(1).filter((one) => !one.match(TREE)).map((folder) => ({ folder, name: path.basename(folder), ways: [key(folder), path.relative(root, folder).replaceAll('\\', '/')].filter((way) => way.includes('/')).map((way) => (process.platform === 'win32' ? way.toLowerCase() : way)) }));
/** The work folders that a text names, in its order: by name where AEP and Claude Code put theirs, else whole. */
function treesIn(text, rest = []) {
  const flat = text.replace(/\\+/g, '/').replace(process.platform === 'win32' ? /(^|[\s"'=(;&|])\/([a-z])\//gi : /$^/, '$1$2:/');
  const found = [...flat.matchAll(TREE)].map((one) => [one.index, one[1]]);
  const low = rest.length && process.platform === 'win32' ? flat.toLowerCase() : flat;
  for (const { folder, ways } of rest) for (const way of ways) { const at = low.lastIndexOf(way); if (at >= 0 && !/[\w.-]/.test(low[at + way.length] ?? '')) { found.push([at, folder]); break; } }
  return found.sort((a, b) => a[0] - b[0]).map(([, one]) => one);
}

/** What only looks. Whoever reads in a work folder doesn't work in it: that may be a chat of another project. */
const LOOKS = /^(cat|head|tail|less|more|grep|rg|ls|dir|find|wc|diff|fc|cmp|sort|uniq|cut|tr|jq|awk|stat|du|tree|file|test|\[|echo|printf|pwd|true|sleep|export|which|date|column|basename|dirname|realpath|readlink|:|get-\w+|select-\w+|test-path|write-output|gc|gci)$/;
const GIT_LOOKS = /^(diff|show|log|status|fetch|rev-parse|rev-list|ls-\w+|blame|grep|cat-file|for-each-ref|merge-base|describe|shortlog|reflog)?$/;
const RUNS = /^(node|python3?|bash|sh|pwsh|powershell|deno|bun)$/;
/** The work folders of this project in which a command does something: where it stands, and what it names but for the program it starts. */
function worksIn(root, text, cwd, rest, powershell) {
  const own = key(root);
  const at = (file, from) => { const its = path.resolve(from, posix(file)); return key(its).startsWith(`${own}/`) || rest.some((one) => key(its).startsWith(key(one.folder))) ? treesIn(its, rest) : []; };
  return commands(text, cwd || root, { powershell }).flatMap((one) => {
    const { words } = one; const name = nameOf(words[0]);
    const git = gitCall(one);
    // `git worktree list` and its like look too, and so does `git branch` with nothing behind it.
    const looks = git ? GIT_LOOKS.test(git.sub) || (/^(worktree|stash|remote|branch|config|tag)$/.test(git.sub) && /^(|list|show|get-url|-.*)$/.test(git.args[0] ?? '')) : LOOKS.test(name) || (name === 'sed' && !words.some((word) => /^(-\w*i|--in-place)/.test(word))) || (name === 'gh' && /^(view|list|checks|diff|status|api)$/.test(words[name && words[1] === 'api' ? 1 : 2] ?? ''));
    const to = words.flatMap((word, i) => { const its = /^\d?>>?(.*)$/.exec(word); return its && !its[1].startsWith('&') ? [its[1] || (words[i + 1] ?? '')] : []; });
    if (looks) return to.flatMap((file) => at(file, one.cwd));
    const from = git?.cwd ?? one.cwd;
    const script = RUNS.test(name) ? words.findIndex((word, i) => i && !word.startsWith('-')) : 0;
    return [...at('.', from), ...words.filter((word, i) => i > 0 && i !== script && /[\\/]/.test(word)).flatMap((word) => at(word, from))];
  });
}
const DOES = /"name":"(?:Write|Edit|MultiEdit|NotebookEdit|WebSearch|WebFetch)"|\bgit\b[^|;&]* commit\b/;
const words = (one) => (typeof one.message?.content === 'string' ? one.message.content : (one.message?.content ?? []).map((its) => its.text ?? '').join('\n'));

/** What a tool is used for, as far as its name or the first words of its command say it; 'other' for the rest. */
const ACTS = { write: /^(Write|Edit|MultiEdit|NotebookEdit)$/, read: /^(Read|Grep|Glob|LSP)$/, seek: /^Web(Search|Fetch)$/, run: /^(Bash|PowerShell)$/ };
function acting(name, command) {
  const its = Object.keys(ACTS).find((one) => ACTS[one].test(name)) ?? 'other';
  if (its !== 'run') return its;
  const word = command.replace(/^(\s*(cd|export|set|timeout) [^;&\n]*(;|&&|\n))+/, '').trim();
  return /^(git (-C \S+ )?(diff|show|log)|diff|fc)\b/.test(word) ? 'compare' : /^(cat|head|tail|less|sed -n|grep|rg|ls|find|wc|Get-Content|Get-ChildItem|Select-String)\b/.test(word) ? 'read' : 'run';
}

/** The job that is worked on in a work folder: the one of its name, or the only page that is new there or says something else than main's. */
function jobIn(root, tree) {
  const pages = (at) => ['jobs', 'jobs/done'].flatMap((one) => names(path.join(at, '.aep', one))).filter((one) => one.endsWith('.md'));
  const folder = path.isAbsolute(tree) ? tree : ['.aep', '.claude'].map((one) => path.join(root, one, 'worktrees', tree)).find((one) => fs.existsSync(one));
  const name = path.basename(tree);
  const there = folder ? pages(folder) : [];
  const old = pages(root);
  if (there.includes(`${name}.md`) || old.includes(`${name}.md`)) return name;
  const text = (at, one) => ['jobs', 'jobs/done'].map((where) => { try { return fs.readFileSync(path.join(at, '.aep', where, one), 'utf8').replace(/\r\n/g, '\n'); } catch { return null; } }).find((its) => its !== null);
  const fresh = there.filter((one) => !old.includes(one));
  const its = fresh.length ? fresh : there.filter((one) => text(folder, one) !== text(root, one));
  return its.length === 1 ? its[0].slice(0, -3) : name;
}

/** What Claude asks with its own question card: each question with its options, and the one it recommends. */
function asked(input) {
  const word = (text, most) => (typeof text === 'string' ? cut(text.replace(/\s+/g, ' ').trim(), most) : '');
  const BEST = /\s*\(recommended\)$/i;
  return (Array.isArray(input?.questions) ? input.questions : []).slice(0, 4).map((one) => ({
    text: word(one?.question, 400),
    options: (Array.isArray(one?.options) ? one.options : []).slice(0, 8).map((its) => { const label = word(its?.label, 120); return { label: label.replace(BEST, ''), about: word(its?.description, 300), ...(BEST.test(label) ? { best: true } : {}) }; }).filter((its) => its.label),
  })).filter((one) => one.text);
}

/**
 * What a record says from the byte `from` on: `jobs` it worked on, `last` of them, `named` where it only
 * read one, `made` whose work folder it set up, `prs` it opened, and how its talk stands. The board reads on while a pull request is
 * being opened: `calls` are the commands whose answer isn't there yet, `opened` the answers whose command came before `from`.
 */
/** Raised when `jobs` comes to mean something else: what an older AEP noted of a chat that still runs is then read anew. */
export const SEES = 2;
export function follow(root, file, from = 0) {
  const rest = others(root);
  const its = { v: SEES, to: stat(file)?.size ?? from, jobs: [], last: null, named: null, made: [], prs: {}, does: null, act: null, talk: null, calls: {}, opened: {} };
  const { opened } = its;
  let prompt = null;
  let first = true;
  const add = (list, name) => { if (!list.includes(name)) list.push(name); };
  for (const line of its.to > from ? newest(file, from) : []) {
    const talks = /"type":"(user|assistant)"/.test(line);
    const one = (first || (talks && (!its.talk || /worktrees[\\/]|jobs[\\/]|\/pull\/\d|pull_request/.test(line) || rest.some((one) => line.includes(one.name)) || (!its.does && DOES.test(line)) || (!its.act && line.includes('"type":"tool_use"'))))) ? parsed(line) : null;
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
      asks: one.type === 'assistant' && uses.filter((part) => part.name === 'AskUserQuestion').map((part) => asked(part.input))[0],
    };
    for (const part of content) {
      const said = part.type === 'tool_result' && !part.is_error ? JSON.stringify(part.content ?? '') : '';
      const number = /\/pull\/(\d+)/.exec(said)?.[1];
      if (number) opened[part.tool_use_id] = { number: Number(number), url: new RegExp(`https://github\\.com/[\\w.-]+/[\\w.-]+/pull/${number}\\b`).exec(said)?.[0] };
    }
    for (const { page, wrote } of pagesIn(one)) {
      const job = path.basename(page, '.md');
      if (wrote) { add(its.jobs, job); its.last ??= job; } else its.named ??= job;
    }
    for (const part of uses.reverse()) {
      its.does ??= /^(Write|Edit|MultiEdit|NotebookEdit)$/.test(part.name) || /\bgit\b[^|;&]* commit\b/.test(part.input?.command ?? '') ? 'build' : /^Web(Search|Fetch)$/.test(part.name) ? 'research' : null;
      const command = String(part.input?.command ?? '');
      its.act ??= acting(part.name, command);
      const trees = /^(Write|Edit|MultiEdit|NotebookEdit|Bash|PowerShell)$/.test(part.name) ? worksIn(root, command || `: > "${String(part.input?.file_path ?? '').replaceAll('\\', '/')}"`, one.cwd, rest, part.name === 'PowerShell') : [];
      const jobs = [...new Set(trees)].map((tree) => jobIn(root, tree));
      jobs.forEach((job) => add(its.jobs, job));
      if (jobs.length) its.last ??= jobs.at(-1);
      if (/\bworktree +add\b/.test(command)) jobs.forEach((job) => add(its.made, job));
      const pull = opened[part.id];
      if (jobs.length === 1 && (/\bgh +pr +(create|ready)\b/.test(command) || /create_pull_request$/.test(part.name))) { const draft = /--draft\b|\s-d\b/.test(command); if (pull) its.prs[jobs[0]] ??= { ...pull, draft }; else its.calls[part.id] = { job: jobs[0], draft }; }
      delete opened[part.id];
    }
    if (one.type === 'user' && one.isSidechain && words(one)) prompt = words(one);
  }
  // A helper that has done nothing yet: the folder its task names.
  const told = [...new Set(treesIn(prompt ?? '', rest))].map((tree) => jobIn(root, tree));
  if (!its.jobs.length && told.length === 1) its.named ??= told[0];
  return its;
}

/** Two parts of one record, the older first. */
function join(old, more) {
  const calls = { ...old.calls, ...more.calls }; const late = {};
  for (const [id, pull] of Object.entries(more.opened ?? {})) if (calls[id]) { late[calls[id].job] = { ...pull, draft: calls[id].draft }; delete calls[id]; }
  return { ...both(old, more), calls: Object.fromEntries(Object.entries(calls).slice(-5)), prs: { ...old.prs, ...late, ...more.prs } };
}
const both = (old, more) => ({ v: more.v ?? old.v, to: Math.max(old.to ?? 0, more.to ?? 0), jobs: [...new Set([...old.jobs ?? [], ...more.jobs])], last: more.last ?? old.last ?? null, named: more.named ?? old.named ?? null, made: [...new Set([...old.made ?? [], ...more.made])], does: more.does ?? old.does ?? null, act: more.act ?? old.act ?? null, talk: more.talk ?? old.talk ?? null });
/** The same, but what was noted in another sense of the word doesn't count beside what wasn't. */
const fits = (old, more) => (old.v === more.v || !more.v || !old.v && !old.jobs.length ? join(old, more) : more.v === SEES ? more : old);
const EMPTY = { jobs: [], made: [], prs: {}, to: 0 };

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
    // What was known when the file was begun anew.
    if (one.what === 'known') {
      chat.did = fits(one.did, chat.did); chat.quiet ??= one.quiet; chat.ended ??= one.ended;
      for (const [id, its] of one.helpers ?? []) { const old = chat.helpers.get(id); chat.helpers.set(id, old ? { ...its, ...old, did: join(its.did, old.did) } : its); }
      continue;
    }
    if (one.agent) {
      const old = chat.helpers.get(one.agent) ?? { did: EMPTY };
      if (one.what === 'helper' || chat.helpers.has(one.agent)) chat.helpers.set(one.agent, { ...old, type: one.type || old.type, file: helperFile(one.file, one.agent), ...(one.what === 'helper' ? { from: one.at, over: false } : { over: true }), did: one.did ? join(old.did, one.did) : old.did });
      continue;
    }
    if (one.what === 'start') { chat.ended = false; if (one.source !== 'compact') chat.quiet = one.at; }
    if (one.what === 'stop') chat.quiet = one.at;
    if (one.what === 'end') chat.ended = true;
    if (one.did) chat.did = fits(chat.did, one.did);
  }
  return chats;
}
/** The same in few lines, for a file that is begun anew: the newest first counted, as far as `most` bytes reach. */
export function known(log, most) {
  const rows = [];
  for (const { id, file, pid, page, name, entry, at, did, quiet, ended, helpers } of [...noted(log).values()].sort((a, b) => b.at - a.at)) {
    const { talk, ...rest } = did;
    const row = `${JSON.stringify({ at, what: 'known', id, file, pid, page, name, entry, quiet, ended, did: rest, ...(helpers.size ? { helpers: [...helpers] } : {}) })}\n`;
    if ((most -= Buffer.byteLength(row)) < 0) break;
    rows.unshift(row);
  }
  return rows.join('');
}
export const helperFile = (file, id) => path.join(file.replace(/\.jsonl$/, ''), 'subagents', `${id.startsWith('agent-') ? id : `agent-${id}`}.jsonl`);

/**
 * The chats that run on this computer now, by their id, as Claude Code itself keeps them while they run. Its folder is
 * documented, what stands in the files isn't: a word that isn't known here says nothing. `status` is busy, waiting or idle.
 */
export function running() {
  const folder = path.join(process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), '.claude'), 'sessions');
  const its = new Map();
  const began = Date.now() - os.uptime() * 1000 - 60_000;
  for (const name of names(folder).filter((one) => /^\d+\.json$/.test(one))) {
    let one; let at;
    try {
      // It is written over while the chat works, so for a moment it can be empty or half there. That is no chat that ended.
      for (let turn = 0; !one && turn < 6; turn += 1) { if (turn) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20); one = parsed(fs.readFileSync(path.join(folder, name), 'utf8')); }
      at = fs.statSync(path.join(folder, name)).mtimeMs;
    } catch { continue; /* it has just ended */ }
    // Left by a crash, its number may be another program's by now: surely where it is older than the computer's last start.
    if (at < began) continue;
    if (typeof one?.sessionId !== 'string' || !Number(one.pid) || typeof one.cwd !== 'string' || !runs(one.pid)) continue;
    its.set(one.sessionId, {
      id: one.sessionId, pid: one.pid, cwd: one.cwd, at,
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

/** Whether the program of a chat still runs. */
function runs(pid) { try { process.kill(pid, 0); return true; } catch (error) { return error.code === 'EPERM'; } }
/** After this long without a word nobody is said to be at work. A long check writes nothing either. */
const QUIET = 30 * 60_000;
/** After this long without a sign it is shown with its eyes closed. */
const STILL = 5 * 60_000;
/** One who is at work, as a card shows it: a short name of its own, its kind, and what it does now where that is known. */
const face = ({ id, kind, act, task }) => ({ id: id.replace(/^agent-/, '').slice(0, 8), kind, ...(task ? { task } : {}), ...(act && act !== 'other' ? { act } : {}) });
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

/** A file that is there and lies inside the project, whatever leads to it; else null. */
export function inside(name, root, folder = root) {
  try { const file = fs.realpathSync(path.resolve(folder, name)); return key(file).startsWith(`${key(fs.realpathSync(root))}/`) && fs.statSync(file).isFile() ? file : null; } catch { return null; }
}
const PAGE = /https?:\/\/[^\s<>"'`]+|[^\s<>"'`]+\.(?:html?|pdf|png|jpe?g|svg)\b/i;
/** Where something to try stands: an address of the web, or a page inside the project; else null. */
export function toTry(text, root, folder) {
  for (const [word] of text.matchAll(new RegExp(PAGE, 'gi'))) {
    if (/^https?:/i.test(word)) {
      try { const url = new URL(word.replace(/[).,;:!?\]]+$/, '')); if (!url.username && !url.password) return { url: url.href }; } catch { /* no address */ }
      continue;
    }
    const file = inside(word, root, folder);
    if (file) return { file };
  }
  return null;
}

const SEEN = { pic: /\.(png|jpe?g|gif|webp|svg|mp4|webm)$/i, doc: /\.(md|txt|csv|log|pdf)$/i };
/** What there is to look at in the words `needs you`: an address or a page to open, or all pictures, films or texts that are named.
 * With nothing to look at it is a question. */
export function toSee(text, root, folder) {
  const files = { pic: [], doc: [] };
  for (const [word] of text.matchAll(/https?:\/\/[^\s<>"'`]+|[^\s<>"'`]+\.[a-z][a-z\d]{1,4}\b/gi)) {
    const its = /^https?:/i.test(word) || /\.html?$/i.test(word) ? toTry(word, root, folder) : null;
    if (its) return { look: 'app', tries: its, wants: cut(text, 600) };
    const kind = Object.keys(SEEN).find((name) => SEEN[name].test(word));
    const file = kind && inside(word.replace(/^[([]+/, ''), root, folder);
    if (file && !files[kind].includes(file)) files[kind].push(file);
  }
  const look = Object.keys(files).find((kind) => files[kind].length);
  return look ? { look, files: files[look], wants: cut(text, 600) } : { look: 'ask', asks: [{ text: cut(text, 1000), options: [] }] };
}

/** The page as one file, put together from its parts in lib/board/, in the order in which they need each other. `extra` stands at its end. */
export function page(extra = '') {
  const part = (name) => fs.readFileSync(path.join(import.meta.dirname, 'board', name), 'utf8').replace(/\r\n/g, '\n');
  const script = ['parts.js', 'motion.js', 'cards.js', 'line.js', 'answers.js', 'box.js', 'pane.js', 'full.js', 'live.js'].map(part).join('\n');
  return part('page.html').replace('<style></style>', () => `<style>\n${part('look.css')}</style>`).replace('<script></script>', () => `<script>\n${script}</script>${extra}`);
}

/** A reader of one project. `look()` gives the board, or null where nothing changed since the last time. `clean` sees the
 * text of each page before anything is taken from it, for a board that others may see. */
export function board(from, clean = (text) => text) {
  const said = (file) => { const text = read(file); return text === null ? null : clean(text); };
  const at = where(from);
  const { root } = at;
  const kept = new Map(); // what was read, by file
  const lasting = new Map(); // since when a line is where it is, where that was seen
  let before = null;
  let early = false; // the finish line came from the server's main: what its lines name as proof isn't here yet
  let pages = null; // the pages as they were last whole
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

  /** The commit of a branch, from Git's own files. */
  const ref = (store, name) => (read(path.join(store, name)) ?? '').trim() || new RegExp(`^(\\w+) ${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'm').exec(read(path.join(store, 'packed-refs')) ?? '')?.[1] || null;
  /** The pages that say what it is for and what it does, by their path in `.aep`: here, or in a commit, which Git tells in one go. */
  const here = (folder) => new Map(['finish.md', 'iterations.md', ...listed(folder).map((one) => `features/${one}`)].map((one) => [one, said(path.join(folder, one))]).filter(([, text]) => text !== null));
  function pagesAt(rev) {
    const all = new Map();
    for (const row of (ask(root, 'grep', '--no-color', '--no-line-number', '--no-column', '--no-heading', '--full-name', '--text', '-z', '-F', '-e', '', rev, '--', '.aep/finish.md', '.aep/iterations.md', '.aep/features') ?? '').split('\n')) {
      const [, name, text] = /^[^\0]*?:\.aep\/(finish\.md|iterations\.md|features\/(?:[^/\0]+\/)?[^/\0]+\.md)\0(.*)$/.exec(row.replace(/\r$/, '')) ?? [];
      if (name) all.set(name, [...all.get(name) ?? [], text]);
    }
    return new Map([...all].sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, rows]) => [name, clean(`${rows.join('\n')}\n`)]));
  }
  const same = (a, b) => a.size === b.size && [...a].every(([name, text]) => b.get(name)?.trimEnd() === text.trimEnd());
  /** What main holds on the server and was fetched, but isn't brought in here yet, as those pages; null where there is no such thing.
   * Without it a card would go back once its folder is gone, and come again with the next pull. */
  function fetched(its, name, mine) {
    const [local, server] = ['heads', 'remotes/origin'].map((one) => ref(its.store, `refs/${one}/${name}`));
    if (!local || !server || local === server) return null;
    return once('fetched', `${local} ${server} ${mine && JSON.stringify([...mine])}`, () => {
      if (ask(root, 'merge-base', '--is-ancestor', local, server) === null) return null;
      // Somebody writes in them here: that counts.
      return mine && !same(pagesAt(local), mine) ? null : pagesAt(server);
    });
  }

  /** The finish line and what it does, as they stand in main. */
  function texts() {
    const its = project(root);
    const has = (...some) => homes(root).find((one) => some.some((name) => fs.existsSync(path.join(one, name))));
    const folder = has('finish.md') ?? has('features', 'iterations.md') ?? path.join(root, '.aep');
    const other = its?.branch && !isMain(its, its.branch) && folder.startsWith(root);
    const moved = other ? `${mark(path.join(its.store, 'refs/remotes/origin'))} ${['main', 'master', 'trunk'].map((one) => mark(path.join(its.store, 'refs/remotes/origin', one)))} ${mark(path.join(its.store, 'packed-refs'))} ${['main', 'master', 'trunk'].map((one) => mark(path.join(its.store, 'refs/heads', one)))}` : '';
    // The project's own folder stands on another branch: what is ticked there is not in main yet.
    const main = other && once('main', moved, () => {
      const name = (ask(root, 'for-each-ref', '--format=%(refname:short)', 'refs/heads') ?? '').split('\n').find((one) => one && isMain(its, one));
      return name ? fetched(its, name) ?? pagesAt(`refs/heads/${name}`) : null;
    });
    const mine = here(folder);
    // Empty, or in the middle of a merge: the last whole ones stand until it is whole again.
    const half = (text) => !text.trim() || /^(<{7}|>{7}) /m.test(text);
    const later = !other && its?.branch && folder.startsWith(root) && ![...mine.values()].some(half) ? fetched(its, its.branch, mine) : null;
    early = Boolean(later);
    const now = main?.size ? main : later ?? mine;
    const torn = [...now].find(([, text]) => half(text))?.[0];
    if (!torn || !pages) pages = { texts: new Map([...now].filter(([, text]) => !half(text))), at: Date.now() };
    const { texts: all } = pages;
    const features = [...all].filter(([name]) => name.startsWith('features/')).map(([name, text]) => [name.slice('features/'.length), text]);
    return { texts: [all.get('finish.md') ?? null, features.length || all.has('iterations.md') ? gather(features, all.get('iterations.md') ?? null) : null], torn: torn ? { file: torn, at: pages.at } : null, its };
  }

  /** The chat of the Claude project that a thread came from, as its record says near its beginning: in a message that starts with
   * the wake itself, never in what a tool gave or somebody quoted. */
  function chatOf(file) {
    const most = 256 * 1024;
    return once(`chat ${file}`, Math.min(stat(file)?.size ?? 0, most), (old) => old ?? (() => {
      const some = Buffer.alloc(most);
      let from; let size = 0;
      try { from = fs.openSync(file, 'r'); size = fs.readSync(from, some, 0, most, 0); } catch { return null; } finally { if (from !== undefined) fs.closeSync(from); }
      for (const line of some.toString('utf8', 0, size).split('\n')) {
        const one = line.includes('<wake ') ? parsed(line) : null;
        const said = one?.type === 'user' && !one.isSidechain ? one.message?.content : null;
        const id = /^<wake [\s\S]{0,400}?<project id="(chan_\w+)"/.exec(typeof said === 'string' ? said : said?.[0]?.type === 'text' ? said[0].text : '')?.[1];
        if (id) return `https://claude.ai/code/project/${id}`;
      }
      return null;
    })());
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
      const did = fresh ? catchUp(chat.file, up && chat.did.v !== SEES ? EMPTY : chat.did) : chat.did;
      const spoke = (its) => Date.now() - its < QUIET;
      const jobs = did.jobs;
      // A chat that waits writes nothing, for a day at most. One that is said to work, and for long wrote nothing anywhere, doesn't.
      const on = its?.status ? (its.status === 'waiting' ? Date.now() - Math.max(its.at, seen) < 24 * 3600_000 : its.status === 'busy' && (spoke(Math.max(its.at, seen)) || [...chat.helpers.values()].some((one) => !one.over && spoke(stat(one.file)?.mtimeMs ?? 0)))) : Boolean(up && did.talk && did.talk.at > (chat.quiet ?? 0) && !did.talk.off && (spoke(seen) || did.talk.asks));
      const sign = (last, act, on) => ({ on: Boolean(on && spoke(last)), act: Date.now() - last > STILL ? 'quiet' : act });
      const helpers = [...chat.helpers.entries()].map(([id, one]) => {
        const its = fresh ? catchUp(one.file, one.did) : one.did;
        // One that has shown no folder yet belongs to the chat's job, where that has only one.
        const own = its.jobs.length ? its.jobs : its.named ? [its.named] : jobs.length === 1 ? jobs : [];
        // What it was started for, in the few words of who started it: Claude Code keeps them beside its record.
        const meta = one.file.replace(/\.jsonl$/, '.meta.json');
        const task = once(`task ${id}`, mark(meta), () => { const said = parsed(read(meta) ?? '')?.description; return typeof said === 'string' ? cut(plain(clean(said)), 80) : undefined; });
        return { id, type: one.type, task, kind: doing(one.type, its.does), from: one.from, jobs: own, last: its.last ?? own.at(-1), prs: its.prs, ...sign(Math.max(one.from ?? 0, fresh ? stat(one.file)?.mtimeMs ?? 0 : 0), its.act, up && !one.over) };
      });
      return { id: chat.id, file: chat.file, page: its?.page ?? chat.page, name: its?.name ?? chat.name, entry: its?.entry ?? chat.entry, up: Boolean(up), seen: seen || chat.at, on, asks: Boolean(on && (its?.status ? its.status === 'waiting' : did.talk.asks)), for: its?.for, question: Array.isArray(did.talk?.asks) ? did.talk.asks : null, jobs, last: did.last, made: did.made, prs: did.prs, kind: doing(null, did.does), act: seen && Date.now() - seen > STILL ? 'quiet' : did.act, helpers, chat: fresh ? chatOf(chat.file) : null };
    });
  }

  /** The jobs, without one that main had and let go of: an older work folder still holds its page, and that is no job any more. */
  function jobPages(all) {
    const its = jobsOf(root, all);
    const away = (one) => one.tree && path.basename(one.tree) !== one.name.slice(0, -3) && !['jobs', 'jobs/done'].some((where) => fs.existsSync(path.join(root, '.aep', where, one.name)));
    if (!its.some(away)) return its;
    const had = once('had', mark(path.join(project(root)?.store ?? root, 'logs/HEAD')), () => new Set((ask(root, 'log', '--no-renames', '--diff-filter=A', '--name-only', '--format=', 'HEAD', '--', '.aep/jobs') ?? '').split('\n').map((name) => path.posix.basename(name))));
    return its.filter((one) => !away(one) || !had.has(one.name));
  }

  /** One job with all that is known of it. */
  function jobNow(one, all, its, lines) {
    const name = one.name.slice(0, -3);
    const text = said(one.file) ?? '';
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
    const ran = open && head?.worktree ? mark(path.join(head.store, 'aep/checks')) : '-'; // none ever ran: nothing to ask
    const heads = ran === '-' ? '' : `${ran} ${mark(path.join(head.store, 'logs/HEAD'))} ${mark(path.join(head.store, 'packed-refs'))} ${['main', 'master', 'trunk'].map((name) => mark(path.join(head.store, 'refs/heads', name)))}`;
    const check = heads && once(`check ${one.tree}`, `${mark(path.join(head.own, 'logs/HEAD'))} ${heads}`, () => { try { return ended(one.tree, once('standing', heads, () => standing(head))); } catch { return null; } });
    const ticked = one.tree && open ? counted(root, said(path.join(one.tree, '.aep/finish.md')), null) : null;
    const reader = busy.find((helper) => READER.test(helper.type ?? ''));
    const needs = open ? line('needs you') : null;
    // Who works on it now comes before who worked on it once.
    const there = all.filter((chat) => (chat.last === name && !chat.ended) || chat.helpers.some((helper) => helper.on && helper.last === name));
    return {
      name, state: one.state, open, started,
      title: plain(/^# +(.+?)\s*$/m.exec(text)?.[1] ?? name),
      about: sentence(text.split(/^## +goal *$/mi)[1]?.trim().replace(/^[-*] +/, '').split(/\n\s*\n|\n(?=[-*#] *)/)[0].replace(/\s+/g, ' ').replace(/^(#|(serves|waits for|needs you): ).*/, '')),
      release: /^`?v?(\d+(?:\.[\w-]+)+)/.exec(line('release') ?? '')?.[1],
      iteration: /^`?(i\d+)\b/i.exec(line('release') ?? '')?.[1].toLowerCase(),
      // One that a program wrote and nobody had to fill: small work.
      small: !/^## +(?!goal *$)/mi.test(text) && !needs,
      serves: line('serves') ?? '', after: (line('waits for') ?? '').replace(/[`[\]]/g, '').replace(/\.md\b.*$/, '').trim().split('/').at(-1),
      next: plain((at.next ?? [])[0] ?? ''),
      needs: needs && !/^(none|nothing|no|-)\W*$/i.test(needs) ? plain(needs) : null,
      sees: needs ? toSee(needs, root, folder) : null,
      failed: check === 'failed',
      checking: reader ? { say: 'A second look', at: reader.from } : pr && !pr.draft && open ? { say: `Pull request ${pr.number} waits to go in` } : one.state === 'finished' ? { say: 'Finished, not in main yet' } : check === 'passed' ? { say: 'Its check passed' } : null,
      ticks: new Set(ticked ? [...ticked.must.all, ...ticked.may.all].filter((entry) => /^\[x\]/i.test(entry)).map(plainly) : []),
      pr: pr?.number, pull: pr?.url, now: now.length + busy.length, crew: [...now, ...busy].map(face),
      // Counted only where the chat that set its folder up was noted, so that nobody before it is missed.
      worked: mine.some((chat) => chat.made.includes(name)) ? [...mine.filter((chat) => chat.jobs.includes(name)), ...helpers].map((who) => who.id) : null,
      helped: helpers.map((helper) => helper.id),
      seen: Math.max(0, ...mine.map((chat) => chat.seen)),
      since: head?.worktree && one.state === 'open' ? stat(path.join(one.tree, '.git'))?.mtimeMs : undefined,
      // Finished and not in main yet, it waits for nobody's program: a chat that has gone since, or went on to another job, says nothing about it.
      threads: (there.length ? there : mine).filter((chat) => one.state !== 'finished' || (chat.on && chat.last === name) || chat.helpers.some((helper) => helper.on && helper.last === name)).map((chat) => chat.id),
      chats: (there.length ? there : mine).filter((chat) => chat.page).sort((a, b) => b.asks - a.asks || b.seen - a.seen).map((chat) => chat.page),
    };
  }

  /** How each chat that works on a job stands, by id; one without a screen (`claude -p`) is none. */
  function threadsOf(all, jobs) {
    return new Map(all.filter((one) => !one.entry?.startsWith('sdk')).flatMap((one) => {
      const mine = jobs.filter((job) => one.jobs.includes(job.name));
      if (!mine.length) return [];
      const own = one.asks ? 'needs' : one.on || one.helpers.some((helper) => helper.on) ? 'works' : mine.every((job) => !job.open) ? 'done' : one.up ? 'paused' : 'off';
      const ask = one.asks ? (/permission|sandbox/.test(one.for ?? '') ? 'Needs your permission' : one.question ? 'Has a question for you' : 'Waits for you in its thread') : undefined;
      return [[one.id, { own, ask, ...(ask && one.question && !/permission/.test(ask) ? { asks: one.question.map((its) => ({ text: clean(its.text), options: its.options.map((option) => ({ ...option, label: clean(option.label), about: clean(option.about) })) })) } : {}) }]];
    }));
  }

  /** A thread that waits for the person at this moment comes before what its page wants looked at. A permission is given in the thread alone. */
  const calls = (one) => (one?.ask ? { ask: one.ask, look: one.asks?.length ? 'ask' : undefined, asks: one.asks, wants: undefined, files: undefined, tries: undefined } : {});

  /** What a card says of its jobs: how many there are and how each stands, and the last pull request. */
  function facts(its) {
    const last = its.filter((one) => one.pr).at(-1);
    return its.length ? { jobs: its.length, over: its.filter((one) => !one.open).length, tasks: its.map((one) => ({ title: cut(one.title, 90), state: !one.open ? 'done' : one.now ? 'works' : one.started ? 'begun' : 'next' })), ...(last ? { pr: last.pr, ...(last.pull ? { pull: last.pull } : {}) } : {}) } : {};
  }

  /** One card: where a line stands and the small facts about it. */
  function card(line, jobs, kind, threads) {
    const { text, entry } = line;
    const ticked = /^\[x\]/i.test(entry) || kind === 'was';
    const short = ticked ? lacks(entry, root) : null;
    const lack = early && / is gone$/.test(short) ? null : short;
    const fault = /\bBroken: *(.+?)(?=\. (?:Added|Changes|Not shown|Shown):|$)/i.exec(entry)?.[1];
    const its = { id: line.id, title: line.title, about: line.about, may: kind === 'may', added: /\bAdded:/.test(entry) };
    const mine = jobs.filter((one) => one.lines.includes(text));
    const open = mine.filter((one) => one.open);
    const main = mine.length - open.length;
    const under = open.filter((one) => one.started);
    Object.assign(its, facts(mine));
    const put = (col, state, say, more = {}) => Object.assign(its, { col, state, say: cut(say) }, more);
    if (ticked && !lack && !fault) {
      put(3, 'done', '');
      if (mine.length && mine.every((one) => one.worked)) its.worked = new Set(mine.flatMap((one) => one.worked)).size;
      return its;
    }
    const now = open.reduce((sum, one) => sum + one.now, 0);
    if (now) its.now = now;
    const helped = new Set(open.flatMap((one) => one.helped)).size;
    if (helped) its.helped = helped;
    const crew = (fix) => { if (now) its.crew = open.flatMap((job) => job.crew).map((one) => (fix && one.kind === 'build' ? { ...one, kind: 'repair' } : one)); };
    const needs = open.find((one) => one.needs && one.sees.look !== 'ask') ?? open.find((one) => one.needs);
    const failed = under.find((one) => one.failed);
    const check = under.filter((one) => one.checking || one.ticks.has(text));
    const work = under.filter((one) => !check.includes(one));
    // Nothing is said of who is at it where no chat of it was ever noted.
    const rest = () => { const seen = Math.max(0, ...under.map((one) => one.seen)); return !now && seen ? { rests: seen } : {}; };
    const busy = (list) => list.find((one) => one.now) ?? list[0];
    if (needs) put(2, 'need', needs.needs, needs.sees);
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
      Object.assign(its, calls(open.flatMap((one) => one.threads).map((id) => threads.get(id)).find((one) => one?.ask)));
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
      const had = (rev) => { const text = ask(root, 'show', `${rev}:.aep/finish.md`); return text && clean(text); };
      const ticks = (text) => new Set((text ?? '').split('\n').length ? [...parts(text ?? '').must ?? [], ...parts(text ?? '').may ?? []].filter((one) => /^\[x\]/i.test(one)).map(plainly) : []);
      return { old: ticks(had(`${first}^`) ?? had(first)), now: ticks(had('HEAD')) };
    });
    return then ? lines.filter((one) => one.state === 'done' && then.now.has(one.id) && !then.old.has(one.id)).length : 0;
  }

  /** Whether main is still what went out as `tag`: nothing but AEP's own pages changed since. */
  function unchanged(tag, its) {
    const marks = ['logs/HEAD', 'packed-refs', 'refs/tags', 'refs/heads'].map((one) => mark(path.join(its?.store ?? root, one))).join(' ');
    return once(`same ${tag}`, marks, () => {
      const tags = its ? [`v${tag}`, tag].filter((name) => ref(its.store, `refs/tags/${name}`)) : [];
      const main = tags.length && (ask(root, 'for-each-ref', '--format=%(refname:short)', 'refs/heads') ?? '').split('\n').find((name) => name && isMain(its, name));
      return Boolean(main) && tags.some((name) => ask(root, 'patterns', 'diff', '--name-only', `refs/tags/${name}`, `refs/heads/${main}`, '--', '.', ':(exclude).aep')?.trim() === '');
    });
  }

  /** The stage that project.md names, as its first word, so nothing of a part, which stands behind it; null where none is written. */
  const stage = () => { const its = /^(?:- *)?stage: *(\p{L}[\p{L}-]*)/miu.exec(said(ownPage(root, 'project.md') ?? '') ?? '')?.[1]; return its ? cut(its, 20).toLowerCase() : null; };

  /** What the play button opens for an iteration: that very state, or why it can't. Never a newer one in place of an older. */
  function opening(one, newest, opens, its) {
    if (/^(next|later)$/.test(one.kind)) return { cant: one.kind === 'later' ? 'Only an idea yet' : 'Not built yet' };
    const own = opens && toTry(opens, root, root);
    if (own) return { tries: own };
    const now = one.kind === 'now' || (newest && !one.out);
    if (!now && !(one.out && unchanged(one.tag, its))) return { cant: `${one.tag ?? one.label} can't be opened any more` };
    const whole = /^(?:- *)?try: *([^<\s].*)$/mi.exec(said(ownPage(root, 'project.md') ?? '') ?? '')?.[1].trim();
    if (!whole) return { cant: now && !one.done ? 'Not built yet' : 'Nothing to open yet' };
    const where = toTry(whole, root, root);
    if (where) return { tries: where };
    return PAGE.test(whole) ? { cant: `${cut(plain(whole))} isn't there yet` } : { how: cut(plain(whole)) };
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
    const pages = [...jobPages(), ...outside(root).flatMap((folder) => [['jobs', 'open'], ['jobs/done', 'main']].flatMap(([where, state]) => names(path.join(folder, where)).filter((one) => one.endsWith('.md')).map((name) => ({ name, file: path.join(folder, where, name), tree: null, state }))))];
    const jobs = pages.map((one) => { const job = jobNow(one, all, its); return { ...job, lines: served(job.serves, known).map((found) => found.text) }; });
    const threads = threadsOf(all, jobs);
    const title = far?.title && !far.title.startsWith('<') ? far.title : null;
    const n = /\biteration +(\d+)/i.exec(title ?? '')?.[1] ?? null;
    const iterations = [];
    const iteration = (name, label, kind, more) => { let one = iterations.find((its) => its.name === name); if (!one) iterations.push(one = { name, label, kind, cards: [], ...more }); return one; };
    for (const one of was.filter((its) => !its.n)) iteration('before', 'Before', 'was').cards.push(card(one, jobs, 'was', threads));
    // "- i8, accepted 2027-01-04, out as 2.1.0: ..."
    const gone = new Map((parts(list ?? '').iterations ?? []).map((one) => [/^(i\d+)\b/i.exec(one)?.[1].toLowerCase(), /^[^:]*\bout as v?(\d[\w.+-]*)/i.exec(one)?.[1]]).filter(([name]) => name));
    // Each keeps the stage it came out in. Where nobody wrote it, none is claimed.
    const stages = new Map((parts(list ?? '').iterations ?? []).map((one) => [/^(i\d+)\b/i.exec(one)?.[1].toLowerCase(), STAGED.exec(/^[^:]*\bout as v?\d[^:]*/i.exec(one)?.[0] ?? '')?.[1].toLowerCase()]));
    const opens = new Map((parts(list ?? '').iterations ?? []).map((one) => [/^(i\d+)\b/i.exec(one)?.[1].toLowerCase(), /\bOpens: *(.+)$/i.exec(one)?.[1]]));
    const order = (x, y) => x.localeCompare(y, 'en', { numeric: true });
    const numbers = [...new Set([...gone.keys(), ...was.map((one) => one.n).filter((one) => one?.startsWith('i'))])].sort(order);
    // A repair between two iterations has no plan of its own: the jobs say which one they go out with. It is out once `iterations.md` names it.
    const told = (parts(list ?? '').iterations ?? []).join('\n');
    const isOut = (version) => new RegExp(`(?<![\\w.])${version.replaceAll('.', '\\.')}(?![\\w-]|\\.\\w)`).test(told);
    const repairs = Map.groupBy(jobs.filter((one) => one.release), (one) => `v${one.release}`);
    const between = [...new Set([...was.map((one) => one.n).filter((one) => one?.startsWith('v')), ...[...repairs.keys()].filter((one) => isOut(one.slice(1)))])].sort(order);
    const put = (one) => iteration(one, `Version ${one.slice(1)}`, 'was', { tag: one.slice(1), out: true, between: true });
    for (const one of numbers) {
      // What came between two iterations stands where its version belongs.
      if (gone.get(one)) while (between.length && order(between[0].slice(1), gone.get(one)) < 0) put(between.shift());
      iteration(one, `Iteration ${one.slice(1)}`, 'was', gone.get(one) ? { tag: gone.get(one), out: true, stage: stages.get(one) } : {});
    }
    between.forEach(put);
    for (const one of was.filter((its) => its.n)) iteration(one.n).cards.push(card(one, jobs, 'was', threads));
    const alone = (one, more) => {
      const own = `job ${one.name}`;
      const its = card({ id: own, text: own, entry: one.open ? '' : '[x]', title: cut(one.title, 90), about: one.about }, [{ ...one, lines: [own] }], 'must', threads);
      return { ...its, ...(one.open ? {} : { col: 3, state: 'done', say: '' }), ...more };
    };
    const together = (list, name, more) => {
      const own = `small ${name}`; const open = list.filter((one) => one.open).length;
      return { ...card({ id: own, text: own, entry: open ? '' : '[x]', title: 'Small work', about: '' }, list.map((one) => ({ ...one, lines: [own] })), 'must', threads), ...(open ? {} : { col: 3, state: 'done', say: '' }), ...more };
    };
    const placed = new Set();
    const ready = [...repairs.keys()].filter((one) => !isOut(one.slice(1))).sort(order);
    for (const one of ready) iteration(one, `Version ${one.slice(1)}`, 'repair', { tag: one.slice(1), between: true, stage: stage() });
    // What a feature's own page tells needs no second card.
    for (const [name, list] of repairs) { const { cards } = iteration(name); const there = new Set(was.filter((one) => one.n === name).map((one) => one.text)); const mine = list.filter((one) => !one.lines.some((text) => there.has(text))); const small = mine.filter((one) => one.small); cards.push(...mine.filter((one) => small.length < 2 || !one.small).map((one) => alone(one)), ...(small.length > 1 ? [together(small, name)] : [])); }
    if (now.length) { const one = iteration(n ? `i${n}` : 'now', n ? `Iteration ${n}` : 'This iteration', 'now', { ...(far.becomes ? { tag: cut(plain(far.becomes.replace(STAGED, '')), 20) } : {}), stage: STAGED.exec(far.becomes ?? '')?.[1].toLowerCase() ?? stage() }); one.kind = 'now'; one.cards.push(...now.map(([its, kind]) => card(its, jobs, kind, threads))); }
    // Work that belongs to an iteration and serves no line of it. Several small ones are one card, which lists them.
    for (const [name, list] of Map.groupBy(jobs.filter((one) => one.iteration && !one.release && !one.lines.length), (one) => one.iteration)) {
      const its = iterations.find((one) => one.name === name);
      if (!its) continue;
      const small = list.filter((one) => one.small);
      const many = small.length > 1;
      for (const one of many ? list.filter((its) => !its.small) : list) its.cards.push(alone(one, { may: true }));
      if (many) its.cards.push(together(small, name, { may: true }));
      for (const one of list) placed.add(one.name);
    }
    const wish = (entry) => { const one = line(entry, /\s*\(([^()]*\b\d{4}-\d\d-\d\d[^()]*)\)$/); return { id: one.id, title: one.title, about: one.about, say: one.end ?? '', col: 0, state: 'next' }; };
    if (at.next?.length) iteration('next', n ? `Iteration ${Number(n) + 1}` : 'Next iteration', 'next').cards.push(...at.next.map(wish));
    if (at.someday?.length) iteration('later', 'Later', 'later').cards.push(...at.someday.map(wish));
    for (const one of iterations) { const must = one.cards.filter((its) => !its.may); one.all = must.length; one.done = must.filter((its) => its.state === 'done').length; }
    const shown = iterations.filter((one) => one.cards.length);
    // Nothing that the person hasn't agreed to looks like a plan.
    const draft = Boolean(now.length && !/^\d{4}-/.test(far.agreed ?? ''));
    const mending = shown.findLast((one) => one.kind === 'repair');
    const current = (draft ? mending : null) ?? shown.find((one) => one.kind === 'now') ?? mending ?? shown.filter((one) => one.kind === 'was').at(-1) ?? shown[0];
    if (current?.kind === 'now') current.today = today(its, current.cards.filter((one) => !one.may));
    if (draft) for (const one of shown.find((its) => its.kind === 'now')?.cards ?? []) if (one.state === 'next') one.draft = true;
    for (const one of shown) Object.assign(one, opening(one, one === current, opens.get(one.name), its));
    // What goes on beside the plan: jobs that serve no line of this iteration. A chat makes no card: it stands on that of its job.
    const planned = new Set(now.map(([one]) => one.text));
    const beside = (job) => !job.lines.some((text) => planned.has(text));
    const loose = jobs.filter((one) => one.open && !one.release && !placed.has(one.name) && beside(one) && (one.started || one.needs || !shown.length)).map((one) => alone(one, { loose: true }));
    // A chat can begin in the folder of one project and work in another: only one that works on a job here says whose chat this is.
    const ours = all.filter((one) => one.chat && one.jobs.some((name) => jobs.some((job) => job.name === name))).sort((a, b) => b.seen - a.seen)[0]?.chat;
    return {
      id: where(root).id,
      name: title ? plain(title.split(/:\s*iteration\b/i)[0]) : path.basename(root),
      draft,
      torn, current: current?.name ?? null, iterations: shown, loose, computer: os.hostname(), chat: ours,
    };
  }

  /** What a change would show in, cheaply: no file is read for it. */
  function marks() {
    const its = project(root);
    const all = folders(root); const trees = all.slice(1);
    const store = its?.store ?? root;
    const own = names(path.join(store, 'worktrees')).map((name) => mark(path.join(store, 'worktrees', name, 'logs/HEAD')));
    const files = [...homes(root).flatMap((one) => ['finish.md', 'iterations.md', ...listed(one).map((name) => `features/${name}`)].map((name) => `${name} ${mark(path.join(one, name))}`)), ...trees.map((one) => mark(path.join(one, '.aep/finish.md'))), mark(ownPage(root, 'project.md') ?? '')];
    const jobs = jobsOf(root, all).map((one) => `${one.file} ${one.at} ${one.state}`);
    const away = outside(root).flatMap((one) => ['jobs', 'jobs/done'].flatMap((where) => names(path.join(one, where)).map((name) => `${where} ${name} ${mark(path.join(one, where, name))}`)));
    const live = talks().map((one) => `${one.id} ${one.on} ${one.asks}${one.for} ${one.up} ${one.name} ${one.page} ${one.last} ${one.jobs} ${one.helpers.map((helper) => `${helper.on}${helper.last}`)} ${JSON.stringify([one.prs, one.kind, one.act, one.question, one.chat, one.helpers.map((helper) => [helper.kind, helper.act])])}`);
    return JSON.stringify([its?.branch, mark(path.join(store, 'logs/HEAD')), mark(path.join(store, 'packed-refs')), ['main', 'master', 'trunk'].map((one) => mark(path.join(store, 'refs/remotes/origin', one))), trees, mark(path.join(store, 'aep/checks')), new Date().getDate(), own, files, jobs, away, live]);
  }

  let passing = null;
  let waits = 0;
  return {
    ...at,
    /** Something has just changed, and the next look says whether it is whole. */
    get stirs() { return waits > 0; },
    /** A file that is being written is read once it lies still for one look; of a place that never does, every third. */
    look(atOnce = false) {
      anew();
      const now = marks();
      if (now === before) { waits = 0; return null; }
      if (!atOnce && passing !== now && waits < 2) { passing = now; waits += 1; return null; }
      before = now;
      waits = 0;
      return build();
    },
  };
}
