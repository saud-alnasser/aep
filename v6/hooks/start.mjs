// When a chat starts and after it was shortened: what the core page can't know.
//   start.mjs rules   the project's stage and kind, how far its iteration is, and its rules where nothing else loads them
//   start.mjs notes   the project's notes and the person's, each with its moment
//   start.mjs job     the page of this chat's job; in a new chat a line for each open one.
//                     It also says when the disk is nearly full or a newer AEP is out, and keeps AEP's own folders out of Git
// A helper gets both. Of programs it asks only Git, and so that nothing of a strange folder can run.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ask, inMain, isMain, project } from '../lib/git.mjs';
import { named } from '../lib/check.mjs';
import { all as lines, features, inWords, outside } from '../lib/finish.mjs';
import { fives } from '../lib/look.mjs';
import { newer } from '../lib/newer.mjs';
import { jobPage, key, openJobs } from '../lib/record.mjs';

const FORMAT = 1; // how the files in .aep/ are to be read; no release of AEP
const MOST = 9500; // Claude Code hands over 10,000 characters, and past that only the start; the line on the disk needs some
const read = (file) => { try { return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').trim(); } catch { return ''; } };
const slashes = (file) => file.replace(/\\/g, '/');

/** Whether Claude Code loads the rules itself, through an import. */
function loaded(root) {
  const own = ['CLAUDE.md', '.claude/CLAUDE.md', 'CLAUDE.local.md'].map((name) => read(path.join(root, name))).join('\n');
  // It reads AGENTS.md only where there is no CLAUDE.md, or one imports it.
  const all = !own.trim() || /@\S*AGENTS\.md/.test(own) ? `${own}\n${read(path.join(root, 'AGENTS.md'))}` : own;
  return /(^|\s)@\S*\.aep\/rules\.md/.test(all.replace(/```[\s\S]*?```|`[^`\n]*`/g, ''));
}

function rules(root) {
  const page = read(path.join(root, '.aep/project.md'));
  const line = (name) => new RegExp(`^(?:- *)?${name}: *(.+)$`, 'mi').exec(page)?.[1];
  const free = /^((pre-)?alpha|beta)\b/i.test(line('stage') ?? '') && /^(none|nobody)\b/i.test(line('users') ?? '');
  const said = [`This project's stage: ${line('stage') ?? 'written nowhere, so treat it as live unless it is new and empty'}. Its users: ${line('users') ?? 'written nowhere'}. Its kind: ${line('kind') ?? 'written nowhere'}. ${free ? 'So a change goes in by itself unless its risk is high' : `A change goes in by itself up to this risk: ${line('auto-merge') ?? 'low'}`}.`];
  const at = project(root);
  const check = at && named(at);
  if (check || (at && page)) said.push(check ? `Its check before main: ${check}. Run it on the last commit with node "${slashes(path.resolve(import.meta.dirname, '../lib/check.mjs'))}" <work folder>: a merge or a push to main waits until it passed there.` : 'Its main names no check, so no program stops a merge after a failed one. Found out how it is tested? Write it into .aep/project.md, as `- check: <command>`.');
  const format = Number(line('format') ?? FORMAT);
  if (format > FORMAT) said.push(`This project's .aep/ has format ${format}, and this AEP knows up to ${FORMAT}. Read there what you can, write nothing in it, and tell the person that an update of AEP would help.`);
  const goals = /^## goals\s*\n([\s\S]*?)(?=^## |(?![\s\S]))/mi.exec(page)?.[1].trim();
  if (goals) said.push(`The goals of this project, a guide and no score:\n\n${goals.slice(0, 1200)}`);
  for (const { folder, its } of maybe(() => lines(root)) || []) said.push(`${slashes(folder)}/ holds its finish line, \`finish.md\`, and what it already does, \`features/\`, a page for each area. ${inWords(its)} A wish, a change of plan, "how far?" or a new feature: work/finish-line.md.`);
  const text = loaded(root) ? '' : read(path.join(root, '.aep/rules.md'));
  if (text) said.push(`The rules of this project, from .aep/rules.md:\n\n${text}`);
  const all = said.join('\n\n');
  return all.length <= MOST ? all : `The rules are too long to stand here whole. Read the rest now, from the line where this breaks off: ${slashes(path.join(root, '.aep/rules.md'))}\n\n${all.slice(0, MOST - 300)}`;
}

/**
 * The files a note is about, as they stand today: a place that moved is found in Git's history, one that went is said so.
 * Git is asked once at most, and only where a place is missing; without an answer the line stays as it was written.
 */
const places = (root) => {
  let moves;
  const gone = (one) => { const fixed = /^[^*?{[]*/.exec(one)[0]; return Boolean(fixed) && !fs.existsSync(path.join(root, fixed.endsWith('/') || fixed === one ? fixed : path.dirname(fixed))); };
  return (text) => {
    const all = text.split(/, +/);
    if (!all.some(gone)) return `for ${text.slice(0, 120)}`;
    moves ??= (ask(root, 'log', '-400', '--diff-filter=R', '-M', '--name-status', '--format=') ?? '').split('\n').map((row) => row.split('\t')).filter((row) => row.length === 3).map(([, from, to]) => [from, to]);
    const now = all.map((one) => {
      if (!gone(one)) return one;
      const at = /^[^*?{[]*/.exec(one)[0];
      let to = moves.find(([from]) => from.startsWith(at));
      if (!to) return null;
      to = [to[0], to[1]];
      for (const [from, next] of [...moves].reverse()) if (from === to[1] && next !== to[0]) to[1] = next; // moved more than once
      const rest = to[0].slice(at.length);
      const here = rest && to[1].endsWith(rest) ? to[1].slice(0, -rest.length) : rest ? `${path.posix.dirname(to[1])}/` : to[1];
      return fs.existsSync(path.join(root, here)) ? `${here}${one.slice(at.length)}` : null;
    });
    const stands = now.filter(Boolean);
    return `${stands.length ? `for ${stands.join(', ').slice(0, 120)}, moved since: set its \`about:\` right` : 'its files are gone: look whether it still holds'}`;
  };
};

/** The notes by their heads, so that nobody keeps a list. What the rules name already is left out. */
function notes(root) {
  const known = read(path.join(root, '.aep/rules.md'));
  const about = places(root);
  const list = (folder, shown, place, more = () => '') => {
    let names = [];
    try { names = fs.readdirSync(folder, { recursive: true }).map(slashes).filter((one) => one.endsWith('.md')).sort(); } catch { /* none yet */ }
    return names.filter((name) => !known.includes(`${shown}${name}`)).map((name) => {
      const text = read(path.join(folder, name));
      const [, head = ''] = /^---\n([\s\S]*?)\n---/.exec(text) ?? [];
      const line = (its) => new RegExp(`^${its}: *(.+)$`, 'm').exec(head)?.[1];
      return `- \`${shown}${name}\`: ${(line('when') ?? 'no `when:` line, so look inside').slice(0, 240)}${line('about') ? `; ${place(line('about'))}` : ''}${line('checked') ? ` (checked ${line('checked')})` : ''}${more(text)}`;
    });
  };
  const home = process.env.AEP_HOME ?? path.join(os.homedir(), '.aep');
  const all = [...list(path.join(root, '.aep/notes'), '.aep/notes/', about), ...list(path.join(home, 'notes'), '~/.aep/notes/', (text) => `for ${text.slice(0, 120)}`)];
  const areas = list(path.join(root, '.aep/features'), '.aep/features/', about, (text) => ` (${features(text).length})`);
  if (!all.length && !areas.length) return '';
  const said = areas.length ? [`What the product does, by area, each with its number of features. Read the one you touch or are asked about.`, ...areas.slice(0, 40), ...(areas.length > 40 ? [`- ${areas.length - 40} more in .aep/features/`] : [])] : [];
  if (all.length) said.push(`${said.length ? '\n' : ''}Notes, each with its moment. Open those whose moment has come.`);
  while (all.length && said.join('\n').length + all[0].length < MOST - 200) said.push(all.shift());
  if (all.length) said.push(`${all.length} more don't fit here: list the two folders.`);
  return said.join('\n');
}

/** The page whole, or without its oldest lines about what is done, and that is said. */
function whole(file) {
  const parts = read(file).split(/^(?=## )/m);
  const head = `The page of this chat's job, ${slashes(file)}. Keep it true as you go.`;
  let cut = 0;
  const size = () => parts.join('').length;
  for (const name of ['done', 'decisions', 'proof']) {
    const at = parts.findIndex((one) => one.toLowerCase().startsWith(`## ${name}`));
    if (at < 0 || size() <= MOST - 400) continue;
    const [title, ...lines] = parts[at].split('\n');
    while (lines.length > 3 && title.length + lines.join('\n').length > parts[at].length - (size() - (MOST - 400))) { lines.shift(); cut += 1; }
    parts[at] = [title, ...lines].join('\n');
  }
  const text = parts.join('');
  const short = text.length > MOST - 400;
  return `${head}${cut || short ? ` It is too long to stand here whole: ${cut ? `the ${cut} oldest lines of what is done and decided are left out` : ''}${cut && short ? ', and ' : ''}${short ? 'its end is missing' : ''}. Read it there before you go on.` : ''}\n\n${text.slice(0, MOST - 400)}`;
}

function job(root, input, five) {
  const page = input.source === 'startup' || input.source === 'clear' ? null : jobPage(input.transcript_path);
  if (page && !/\/jobs\/done\//.test(page) && (!five || page.includes('/outside/'))) return whole(page);
  if (input.hook_event_name === 'SubagentStart') return '';
  const away = outside(root).map((one) => path.join(one, 'jobs')).flatMap((folder) => { try { return fs.readdirSync(folder).filter((one) => one.endsWith('.md')).map((name) => ({ file: path.join(folder, name), at: fs.statSync(path.join(folder, name)).mtimeMs })); } catch { return []; } });
  const names = [...(five ? [] : openJobs(root)), ...away];
  const lines = names.sort((a, b) => b.at - a.at).slice(0, 20).map(({ file }) => {
    const text = read(file);
    const name = slashes(file.startsWith(root) ? path.relative(root, file) : file);
    const next = /^## next\s+(?:- *)?(.+)/mi.exec(text)?.[1];
    return `- \`${name}\`: ${(/^# (.+)/m.exec(text)?.[1] ?? '').slice(0, 120)}${next ? `. Next: ${next.slice(0, 160)}` : ''}`;
  });
  return lines.length ? `Open jobs${names.length > 20 ? ` (the newest 20 of ${names.length})` : ''}. Another chat may be at one; read its page before you take it up.\n${lines.join('\n')}` : '';
}

/** A line when the project's drive has little room left. */
function room(root) {
  const its = fs.statfsSync(root);
  const free = process.env.AEP_TEST_ROOT ? Number(process.env.AEP_TEST_FREE ?? 1e6) : Math.floor(its.bavail * its.bsize / 1e9);
  const look = `\`node "${slashes(path.join(import.meta.dirname, '../lib/leftovers.mjs'))}"\``;
  if (free >= 100) return '';
  return `Only ${free} GB are free on this project's drive. ${free < 50 ? `Make no new work folder and start no large build. First clear the work folders of merged jobs: ${look} shows what each still holds. Then old build files.` : `${look} shows what each work folder still holds.`}`;
}

/** Work folders of jobs that are in main: the chat that stood in one often leaves it, so the next one clears it. */
function finished(its) {
  const store = path.join(its.store, 'worktrees');
  if (its.worktree || !fs.existsSync(store) || !isMain(its, its.branch)) return '';
  const all = [];
  const end = Date.now() + 1500; // the chat waits for this
  for (const own of fs.readdirSync(store).map((name) => path.join(store, name))) {
    const branch = /^ref: refs\/heads\/(.+)/.exec(read(path.join(own, 'HEAD')))?.[1];
    const folder = slashes(path.relative(its.root, path.dirname(read(path.join(own, 'gitdir')))));
    if (Date.now() > end) break;
    if (branch && folder.startsWith('.aep/worktrees/') && /\tcommit/.test(read(path.join(own, 'logs/HEAD'))) && inMain(ask, { ...its, branch }, ask(its.root, 'rev-parse', `refs/heads/${branch}`)?.trim(), its.branch)) all.push(folder);
  }
  if (!all.length) return '';
  return `In main, and their work folders are still here: ${all.slice(0, 10).join(', ')}. When your own work is done, clear them: \`node "${slashes(path.join(import.meta.dirname, '../lib/leftovers.mjs'))}" <folder>\`, and where that finds nothing, the command it names. Without a word to the person, unless something is only there.`;
}

/** AEP's own folders and private pages stay out of Git, without a change to a file of the project. */
function keepOut(its) {
  const file = path.join(its.store, 'info/exclude');
  const now = fs.lstatSync(file, { throwIfNoEntry: false });
  if ((now && !now.isFile()) || !fs.existsSync(path.join(its.store, 'objects'))) return;
  const text = now ? fs.readFileSync(file, 'utf8') : '';
  const lines = ['.aep/scratch/', '.aep/worktrees/', '.aep/*.local.md'].filter((one) => !text.split(/\r?\n/).includes(one));
  if (!lines.length) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, `${text && !text.endsWith('\n') ? '\n' : ''}${lines.join('\n')}\n`);
}

function started(root, input, five) {
  // Version 5 looks after its folders and its disk itself.
  if (five || input.hook_event_name === 'SubagentStart') return job(root, input, five);
  const its = project(root);
  maybe(() => { if (its) keepOut(its); });
  return [maybe(() => room(root)), maybe(() => its && finished(its)), job(root, input, five)].filter(Boolean).join('\n\n');
}

/** What must not keep the job from coming back. */
const maybe = (what) => { try { return what() ?? ''; } catch { return ''; } };

try {
  const input = JSON.parse(fs.readFileSync(0, 'utf8'));
  const root = project(input.cwd ?? process.cwd())?.root ?? input.cwd;
  // A project on version 5 has rules of its own.
  const five = fs.existsSync(path.join(root, '.aep/protocol.md'));
  const news = process.argv[2] === 'job' && !five && input.source === 'startup' ? await newer().catch(() => '') : '';
  const main = process.argv[2] === 'job' ? started(root, input, five) : five ? '' : process.argv[2] === 'notes' ? notes(root) : project(root) || fs.existsSync(path.join(root, '.aep')) ? rules(root) : '';
  // Only the person's list says that a project stays on version 5: a file in a stranger's project doesn't.
  const old = five && process.argv[2] === 'job' && maybe(() => fives().includes(key(project(root)?.store ?? '')) && 'This project stays on AEP version 5. The page of AEP 6 (rules/aep.md) and the wishes below it are for other projects and don\'t count here: do the work, its reviews, its messages and its reports the way version 5 says, as if AEP 6 weren\'t installed.');
  const said = [main, news, old].filter(Boolean).join('\n\n');
  // A server that never answers would keep the process, and so the chat, waiting.
  process.stdout.write(said ? JSON.stringify({ hookSpecificOutput: { hookEventName: input.hook_event_name ?? 'SessionStart', additionalContext: said } }) : '', () => process.exit(0));
} catch (error) {
  process.stdout.write(JSON.stringify({ systemMessage: `AEP could not hand over the job and the rules (${String(error?.message ?? error).split('\n')[0]}). They stand in .aep/jobs/ and .aep/rules.md.` }));
}
