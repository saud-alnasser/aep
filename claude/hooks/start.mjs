// When a chat starts and after it was shortened: what the core page can't know.
//   start.mjs rules   the project's stage and kind, how far its iteration is, and its rules where nothing else loads them
//   start.mjs notes   the project's notes and the person's, each with its moment
//   start.mjs job     the page of this chat's job; in a new chat a line for each open one.
//                     It also says when the disk is nearly full or a newer AEP is out, and keeps AEP's own folders out of Git
// A helper gets both. Of programs it asks only Git, and so that nothing of a strange folder can run.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ask, inMain, isMain, project } from '../../lib/git.mjs';
import { named } from '../../lib/check.mjs';
import { all as lines, early, inWords as stands, outside, own } from '../../lib/finish.mjs';
import { fives } from '../../lib/look.mjs';
import { inWords, rule } from '../../lib/merge.mjs';
import { newer } from '../../lib/newer.mjs';
import { due } from '../../lib/feed.mjs';
import { listed, whose } from '../../lib/pages.mjs';
import { jobPage, key, openJobs } from '../../lib/record.mjs';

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
  const page = read(own(root, 'project.md') ?? '');
  const line = (name) => new RegExp(`^(?:- *)?${name}: *(.+)$`, 'mi').exec(page)?.[1];
  const said = [`This project's stage: ${line('stage') ?? 'written nowhere'}. Its users: ${line('users') ?? 'written nowhere'}. Its kind: ${line('kind') ?? 'written nowhere'}. ${inWords(rule(root))}`];
  // The chats and the private page know a project by that list, and whose it is the agent judges.
  const list = path.join(process.env.AEP_HOME ?? path.join(os.homedir(), '.aep'), 'projects.md');
  const its = whose(root);
  if (!line('stage') && read(list) && its?.own && !listed().some(([, , folder]) => key(path.resolve(folder)) === key(its.main))) said.push(`Not in ${slashes(list)} yet. Is it the person's own: add \`- ${its.name}: ${slashes(its.main)}\` there at its first job, and say so.`);
  const at = project(root);
  const check = at && named(at);
  if (check || (at && page)) said.push(check ? `Its check before main: ${check}. Run it on the last commit with node "${slashes(path.resolve(import.meta.dirname, '../../lib/check.mjs'))}" <work folder>: a merge or a push to main waits until it passed there.` : 'Its main names no check, so no program stops a merge after a failed one. Found out how it is tested? Write it into .aep/project.md, as `- check: <command>`.');
  const format = Number(line('format') ?? FORMAT);
  if (format > FORMAT) said.push(`This project's .aep/ has format ${format}, and this AEP knows up to ${FORMAT}. Read there what you can, write nothing in it, and tell the person that an update of AEP would help.`);
  const goals = /^## goals\s*\n([\s\S]*?)(?=^## |(?![\s\S]))/mi.exec(page)?.[1].trim();
  if (goals) said.push(`The goals of this project, a guide and no score:\n\n${goals.slice(0, 1200)}`);
  for (const { folder, its } of maybe(() => lines(root)) || []) said.push(`${slashes(folder)}/ holds its finish line, \`finish.md\`, and what it already does, a page for each feature in \`features/\`, a folder for each area: open only those you touch. ${stands(its)} A wish, a change of plan, "how far?" or a new feature: work/finish-line.md.`);
  // In a project without AEP others change what it does and write no page: said from where somebody last looked.
  const seen = !fs.existsSync(path.join(root, '.aep')) && /^(?:- *)?seen: *([0-9a-f]{7,40})\b/mi.exec(page)?.[1];
  const head = seen && ['refs/remotes/origin/HEAD', 'refs/remotes/origin/main', 'refs/remotes/origin/master', 'refs/heads/main', 'refs/heads/master'].find((ref) => ask(root, 'rev-parse', '--verify', '-q', ref) !== null);
  const since = head && Number(ask(root, 'rev-list', '--count', '--first-parent', `${seen}..${head}`) ?? 0);
  if (since) said.push(`${since} change${since === 1 ? '' : 's'} came into its main since its pages were last held against it, at ${seen.slice(0, 9)}: work/someone-elses-project.md says what to do.`);
  const old = early(path.join(root, '.aep'));
  if (old) said.push(`In .aep/ ${old}.`);
  const from = own(root, 'rules.md');
  const text = loaded(root) || !from ? '' : read(from);
  const shown = from?.startsWith(path.join(root, '.aep')) ? '.aep/rules.md' : `${slashes(from ?? '')}, which only the person has: the project's own win in all that others see`;
  if (text) said.push(`The rules of this project, from ${shown}:\n\n${text}`);
  const all = said.join('\n\n');
  return all.length <= MOST ? all : `The rules are too long to stand here whole. Read the rest now, from the line where this breaks off: ${slashes(from ?? path.join(root, '.aep/rules.md'))}\n\n${all.slice(0, MOST - 300)}`;
}

/** The notes by their heads, so that nobody keeps a list. What the rules name already is left out. */
function notes(root) {
  const known = read(path.join(root, '.aep/rules.md'));
  const list = (folder, shown) => {
    let names = [];
    try { names = fs.readdirSync(folder, { recursive: true }).map(slashes).filter((one) => one.endsWith('.md')).sort(); } catch { /* none yet */ }
    return names.filter((name) => !known.includes(`${shown}${name}`)).map((name) => {
      const [, head = ''] = /^---\n([\s\S]*?)\n---/.exec(read(path.join(folder, name))) ?? [];
      const line = (its) => new RegExp(`^${its}: *(.+)$`, 'm').exec(head)?.[1];
      return `- \`${shown}${name}\`: ${(line('when') ?? 'no `when:` line, so look inside').slice(0, 240)}${line('checked') ? ` (checked ${line('checked')})` : ''}`;
    });
  };
  const home = process.env.AEP_HOME ?? path.join(os.homedir(), '.aep');
  const all = [...list(path.join(root, '.aep/notes'), '.aep/notes/'), ...outside(root).flatMap((one) => list(path.join(one, 'notes'), `~/.aep/outside/${slashes(path.relative(path.join(home, 'outside'), one))}/notes/`)), ...list(path.join(home, 'notes'), '~/.aep/notes/')];
  if (!all.length) return '';
  const said = ['Notes, each with its moment. Open those whose moment has come.'];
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
  const look = `\`node "${slashes(path.join(import.meta.dirname, '../../lib/leftovers.mjs'))}"\``;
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
  return `In main, and their work folders are still here: ${all.slice(0, 10).join(', ')}. When your own work is done, clear them: \`node "${slashes(path.join(import.meta.dirname, '../../lib/leftovers.mjs'))}" <folder>\`, and where that finds nothing, the command it names. Without a word to the person, unless something is only there.`;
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
  const shows = process.argv[2] === 'job' && !five && input.source === 'startup' && input.hook_event_name !== 'SubagentStart' ? due(root) : '';
  const said = [shows, main, news, old].filter(Boolean).join('\n\n');
  // A server that never answers would keep the process, and so the chat, waiting.
  process.stdout.write(said ? JSON.stringify({ hookSpecificOutput: { hookEventName: input.hook_event_name ?? 'SessionStart', additionalContext: said } }) : '', () => process.exit(0));
} catch (error) {
  process.stdout.write(JSON.stringify({ systemMessage: `AEP could not hand over the job and the rules (${String(error?.message ?? error).split('\n')[0]}). They stand in .aep/jobs/ and .aep/rules.md.` }));
}
