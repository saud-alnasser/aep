// Work folders that are still there: how large, and what in each is nowhere else.
//   leftovers.mjs                 every work folder of this project
//   leftovers.mjs <work folder>   this one
// It only looks. Where it finds nothing it names Git's own command, which refuses
// what is not saved; what Git would delete without a word is looked for here.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { inMain, isMain, project } from './git.mjs';
import { key, newest } from './record.mjs';

const DAY = 86_400_000;
const slashes = (file) => file.replace(/\\/g, '/');
const inside = (folder, file) => key(file) === key(folder) || key(file).startsWith(`${key(folder)}/`);
const read = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch { return null; } };
const stat = (file) => { try { return fs.lstatSync(file); } catch { return null; } };
const names = (folder) => { try { return fs.readdirSync(folder); } catch { return []; } };
const real = (file) => { try { return fs.realpathSync.native(file); } catch { return path.resolve(file); } };
const size = (bytes) => (bytes < 1e9 ? `${Math.ceil(bytes / 1e6)} MB` : `${(bytes / 1e9).toFixed(1)} GB`);
const few = (all) => all.slice(0, 5).join(', ') + (all.length > 5 ? ` and ${all.length - 5} more` : '');
let turn = 0;
/** Git's answers, with a time limit of their own for each folder. */
const git = async () => { turn += 1; return (await import(`./git.mjs?${turn}`)).ask; };

/** Made again by itself, wherever it lies. */
const LOOSE = /(^|\/)__pycache__\/[^/]+\.pyc$|\.tsbuildinfo$|(^|\/)(\.DS_Store|Thumbs\.db)$/;
/** Saved data is nobody's package. */
const DATA = /\.(db|db3|sqlite3?|mdb|accdb|duckdb|realm|csv|tsv|xlsx?|ods|parquet|dump|bak)(-(wal|shm|journal))?$/i;

/** Everything in a folder. A link is an entry and never a way in. */
function* walk(folder) {
  for (const name of fs.readdirSync(folder)) {
    const at = path.join(folder, name);
    const its = fs.lstatSync(at);
    yield { at, its };
    if (its.isDirectory()) yield* walk(at);
  }
}

/** Whether this lies in a package, or is what a tool keeps beside them. Packages are not compared with what was installed. */
function packaged(folder, rel) {
  const [, home, first, second] = /^((?:.*?\/)?node_modules)\/([^/]+)(?:\/([^/]+))?/.exec(rel) ?? [];
  if (!home || DATA.test(rel) || !fs.existsSync(path.join(folder, home, '../package.json'))) return false;
  return first.startsWith('.') || fs.existsSync(path.join(folder, home, first.startsWith('@') ? `${first}/${second}` : first, 'package.json'));
}

/** What Git would delete without a word: ignored files, projects inside, and what stands behind a link. */
function only(folder, listed) {
  const tracked = new Set(listed.map((one) => key(path.join(folder, one))));
  const drive = stat(folder).dev;
  const out = { bytes: 0, lost: [], stop: [] };
  for (const { at, its } of walk(folder)) {
    const rel = slashes(path.relative(folder, at));
    if (rel === '.git') continue;
    if (path.basename(at).toLowerCase() === '.git') out.stop.push(`another project lies in it: ${path.posix.dirname(rel)}`);
    if (its.dev !== drive || (its.isSymbolicLink() && !inside(real(folder), real(at)))) out.stop.push(`${rel} leads out of it: remove that link first, by itself`);
    if (its.isDirectory()) continue;
    out.bytes += its.size;
    if (!tracked.has(key(at)) && !LOOSE.test(rel) && !packaged(folder, rel)) out.lost.push(rel);
  }
  return out;
}

/** Other chats that stand in the folder, or wrote there in the last twelve hours. */
function chats(folder) {
  const home = process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), '.claude');
  if (!fs.existsSync(path.join(home, 'sessions'))) return ['which other chats are open can\'t be seen here'];
  const lives = (pid) => { try { process.kill(pid, 0); return true; } catch (error) { return error.code !== 'ESRCH'; } };
  const wrote = (record) => {
    for (const line of newest(record)) {
      if (Date.parse(/"timestamp":"([^"]+)"/.exec(line)?.[1]) < Date.now() - DAY / 2) return false;
      const its = [/"cwd":"((?:[^"\\]|\\.)*)"/.exec(line)?.[1], /"name":"(Write|Edit|MultiEdit|NotebookEdit)"/.test(line) && /"(?:file|notebook)_path":"((?:[^"\\]|\\.)*)"/.exec(line)?.[1]];
      if (its.some((one) => one && inside(folder, JSON.parse(`"${one}"`)))) return true;
    }
    return false;
  };
  return names(path.join(home, 'sessions')).filter((one) => one.endsWith('.json')).flatMap((file) => {
    let one;
    try { one = JSON.parse(read(path.join(home, 'sessions', file))); } catch { return [`a chat's own file can't be read: ${file}`]; }
    if (!lives(one.pid)) return [];
    if (one.cwd && inside(folder, one.cwd)) return [`the chat "${one.name ?? one.sessionId}" works in it`];
    if (one.sessionId === process.env.CLAUDE_CODE_SESSION_ID) return [];
    const records = names(path.join(home, 'projects')).map((name) => path.join(home, 'projects', name, `${one.sessionId}.jsonl`)).filter((its) => fs.existsSync(its)).flatMap((its) => { const more = path.join(its.slice(0, -6), 'subagents'); return [its, ...names(more).filter((name) => name.endsWith('.jsonl')).map((name) => path.join(more, name))]; });
    return records.some((its) => stat(its)?.mtimeMs > Date.now() - DAY / 2 && wrote(its)) ? [`the chat "${one.name ?? one.sessionId}" worked in it in the last twelve hours`] : [];
  });
}

let running;
/** Programs that were started from the folder or name it. On Linux also those that stand in it or have a file of it open. */
function programs(folder) {
  const ask = (file, ...args) => { const its = spawnSync(file, args, { encoding: 'utf8', windowsHide: true, timeout: 60_000, maxBuffer: 1 << 28 }); return its.stdout && its.status !== null && !its.error ? its.stdout : null; };
  const link = (file) => { try { return fs.readlinkSync(file); } catch { return ''; } };
  if (running === undefined) {
    if (process.platform === 'win32') running = ask(path.join(process.env.SystemRoot ?? 'C:/Windows', 'System32/WindowsPowerShell/v1.0/powershell.exe'), '-NoProfile', '-NonInteractive', '-Command', '[Console]::OutputEncoding = [Text.Encoding]::UTF8; Get-CimInstance Win32_Process | ForEach-Object { "$($_.ProcessId) $($_.Name) $($_.ExecutablePath) " + ($_.CommandLine -replace "\\s+", " ") }')?.split(/\r?\n/) ?? null;
    else if (process.platform === 'linux') running = names('/proc').filter((one) => /^\d+$/.test(one)).map((pid) => [`${pid} ${(read(`/proc/${pid}/comm`) ?? '').trim()}`, link(`/proc/${pid}/cwd`), link(`/proc/${pid}/exe`), (read(`/proc/${pid}/cmdline`) ?? '').replace(/\0/g, ' '), ...names(`/proc/${pid}/fd`).map((fd) => link(`/proc/${pid}/fd/${fd}`))].join(' '));
    else running = ask('/bin/ps', '-Awwo', 'pid=,args=')?.split('\n').map((one) => one.trim()) ?? null;
  }
  if (!running) return ['which programs run in it can\'t be seen'];
  const form = (text) => { const its = slashes(text).replace(/\/+/g, '/').replace(/(^|[\s"'=])\/([a-z])\//gi, process.platform === 'win32' ? '$1$2:/' : '$&'); return process.platform === 'win32' ? its.toLowerCase() : its; };
  const at = key(folder);
  // A path from somewhere else: its first part is the end of the folder's own.
  const near = (word) => { const bits = word.replace(/^(\.{0,2}\/)+/, '').split('/'); return !/^(\/|[a-z]:)/i.test(word) && bits.some((bit, i) => i < bits.length - 1 && bit === path.posix.basename(at) && /[/ ]$/.test(at.slice(0, -bits.slice(0, i + 1).join('/').length)) && at.endsWith(bits.slice(0, i + 1).join('/'))); };
  return running.filter((one) => { const text = form(one); return Number.parseInt(one, 10) !== process.pid && !text.includes('leftovers.mjs') && (text.split(at).slice(1).some((rest) => /^($|[/\s"';)])/.test(rest)) || text.split(/[\s"'=;]+/).some(near)); }).map((one) => `a program may work in it, its command names such a folder: ${one.split(' ').slice(0, 2).reverse().join(', number ')}`);
}

/** What speaks against removing a work folder. Empty: nothing was found. */
async function look(one, its) {
  const { folder, own, root } = one;
  const ask = await git();
  const why = [];
  const job = path.basename(folder);
  if ([root, folder].some((at) => fs.existsSync(path.join(at, '.aep/protocol.md'))) || fs.existsSync(path.join(root, '.aep/efforts', job.replace(/\.b\d+$/, '')))) return { why: ['it belongs to version 5, which looks after it'] };
  if (stat(folder)?.isSymbolicLink() || key(real(its.own)) !== key(real(own)) || inside(folder, root)) return { why: ['it is no work folder of its own'] };
  if (fs.existsSync(path.join(own, 'locked'))) why.push(`it is locked${read(path.join(own, 'locked'))?.trim() ? `: ${read(path.join(own, 'locked')).trim()}` : ''}`);
  const half = ['MERGE_HEAD', 'rebase-merge', 'rebase-apply', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'BISECT_LOG'].filter((name) => fs.existsSync(path.join(own, name)));
  if (half.length) why.push(`something of Git is half done in it: ${half.join(', ')}`);
  const head = ask(folder, 'rev-parse', '--verify', '-q', 'HEAD')?.trim();
  const changed = ask(folder, 'status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=no');
  const flagged = ask(folder, 'ls-files', '-v', '-z')?.split('\0').filter(Boolean);
  if (!head || changed === null || !flagged) return { why: [...why, 'Git does not answer there'] };
  if (changed) why.push(`not saved in Git: ${few(changed.split('\0').filter(Boolean).map((line) => line.slice(3)))}`);
  const told = flagged.filter((line) => !line.startsWith('H') && fs.existsSync(path.join(folder, line.slice(2)))).map((line) => line.slice(2));
  // A filter may leave out a part on saving, such as the results in a notebook, and Git still calls the file clean. LFS keeps all of it.
  const filtered = ask(folder, 'patterns', 'ls-files', '-z', '--', '.', ':(exclude,attr:!filter)', ':(exclude,attr:-filter)', ':(exclude,attr:filter=lfs)');
  if (filtered !== '') why.push(filtered === null ? 'which files Git changes on saving can\'t be seen here' : `Git may have saved only a part of ${few(filtered.split('\0').filter(Boolean))}: a filter changes them on saving`);
  if (told.length) why.push(`Git was told not to look at ${few(told)}`);
  if (!inMain(ask, { ...its, root: folder }, head, project(root)?.branch)) why.push('main does not have all of it, as far as can be seen here: `git fetch` first, then compare');
  else if (!/\t(commit|rebase|cherry-pick|merge|am)\b/.test(read(path.join(own, 'logs/HEAD')) ?? '') && Date.now() - (stat(path.join(own, 'gitdir'))?.mtimeMs ?? 0) < DAY) why.push('it is new and nothing was committed in it yet');
  let files = { bytes: 0, lost: [], stop: [] };
  try { files = only(folder, flagged.map((line) => line.slice(2))); } catch (error) { why.push(`not all of it can be read: ${error.message}`); }
  why.push(...files.stop.slice(0, 5));
  if (files.lost.length) why.push(`only here, or not surely made again: ${few(files.lost)}. Keep what counts elsewhere; what a build made, clear with its own command`);
  why.push(...chats(folder), ...programs(folder));
  const known = [...new Set((read(path.join(own, 'logs/HEAD')) ?? '').split('\n').map((line) => line.split(' ')[1]).filter((one) => /[1-9a-f]/.test(one ?? '')))];
  const alone = known.length ? ask(folder, 'log', '--ignore-missing', '--format=%h %s', '--abbrev=10', ...known.slice(-500), '--not', 'HEAD', '--all')?.trim().split('\n').filter(Boolean) ?? [] : [];
  const drop = alone.length ? `Commits that only its own log still names, such as earlier forms of one: ${few(alone)}. \`git branch <name> <commit>\` keeps one` : '';
  return { why, bytes: files.bytes, head, branch: its.branch, drop };
}

/** What was found, and where that is nothing, the next step. */
async function tell(one) {
  const { why, bytes, head, branch, drop } = await look(one, project(one.folder));
  const top = `${slashes(one.folder)}${bytes === undefined ? '' : `, ${size(bytes)}`}`;
  if (why.length) return `${top}: stays\n${why.map((line) => `- ${line}`).join('\n')}`;
  const windows = process.platform === 'win32';
  return [`${top}: nothing found that is only here. Packages in node_modules were not compared.`,
    drop && `- ${drop}.`,
    !branch && `- It stands on no branch, at commit ${head.slice(0, 10)}.`,
    `- Next, from ${slashes(one.root)}, never forced: \`git${windows ? ' -c core.longpaths=true' : ''} worktree remove "${slashes(one.folder)}"\`${branch && !isMain(one, branch) ? `, then \`git branch -d ${branch}\`` : ''}.${windows ? ' Then look whether it is gone: Git leaves links between packages lying.' : ''}`].filter(Boolean).join('\n');
}

async function main(args) {
  const here = project(process.cwd());
  const [named] = args.filter((one) => !one.startsWith('--'));
  if (!here) return { code: 1, text: 'This is no Git project.' };
  const root = path.basename(here.store) === '.git' ? path.dirname(here.store) : here.store;
  const linked = names(path.join(here.store, 'worktrees')).map((name) => path.join(here.store, 'worktrees', name)).filter((own) => read(path.join(own, 'gitdir'))).map((own) => ({ own, root, store: here.store, folder: path.dirname(path.resolve(own, read(path.join(own, 'gitdir')).trim())) }));
  const wanted = named && path.resolve(named);
  const chosen = wanted ? linked.filter((one) => key(real(one.folder)) === key(real(wanted))) : linked;
  if (wanted && (!chosen.length || stat(wanted)?.isSymbolicLink())) return { code: 1, text: `${slashes(wanted)} is no work folder of this project.` };
  const said = args.includes('--remove') ? ['This only looks and removes nothing.'] : [];
  for (const one of chosen) {
    if (!stat(one.folder)) said.push(`${slashes(one.folder)}: gone, and Git still lists it: it may be on a drive that is not here`);
    else said.push(await tell(one).catch((error) => `${slashes(one.folder)}: stays\n- ${error.message}`));
  }
  const place = path.join(root, '.aep/worktrees');
  if (!wanted) for (const name of names(place)) if (!linked.some((one) => key(one.folder) === key(path.join(place, name)))) said.push(`${slashes(path.join(place, name))}: no work folder that Git knows: look what it is`);
  // An error for the one that was asked about, so that a line with && goes no further.
  return { code: args.includes('--remove') || (wanted && /: (stays|gone, and)/.test(said.join('\n'))) ? 1 : 0, text: said.join('\n') || 'No work folder is left.' };
}

const { code, text } = await main(process.argv.slice(2)).catch((error) => ({ code: 1, text: `It could not look: ${error.message}` }));
console.log(text);
process.exitCode = code;
