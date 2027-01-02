// Every piece of work is a job, a small fix too, so that the Board counts all of it. This makes one in a single step, with no
// question: its work folder, its branch and its page, in the iteration or the repair release that is in work.
//   node job.mjs "<what was asked, in a few words>"           from anywhere in the project
//   node job.mjs "<what was asked, in a few words>" --here     this folder is its work folder already
//   node job.mjs done <its page>                               finished: the page moves to done/
// The same title again finds what it made before, and adds what is missing.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { outside, own } from './finish.mjs';
import { ask, isMain, project } from './git.mjs';
import { whose } from './pages.mjs';
import { home } from './places.mjs';
import { folders, jobs, openJobs } from './record.mjs';

const read = (file) => { try { return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'); } catch { return ''; } };
const slashes = (file) => file.replaceAll('\\', '/');
const SELF = slashes(import.meta.filename);

/** Where new work belongs: the agreed iteration, else a repair release that other jobs are at, else the next iteration; '' where there is no plan. */
export function belongs(root) {
  const finish = read(own(root, 'finish.md') ?? '');
  const n = /^# .*\biteration +(\d+)/im.exec(finish)?.[1];
  if (n && /^- *agreed: *\d{4}-/mi.test(finish)) return `i${n}`;
  const out = read(own(root, 'iterations.md') ?? '');
  const repairs = openJobs(root).map((one) => /^- *release: *`?v?(\d+(?:\.[\w-]+)+)/mi.exec(read(one.file))?.[1]).filter((one) => one && !out.includes(one));
  return repairs.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))[0] ?? (n ? `i${n}` : '');
}

/** Whether a folder's branch has a page for its work: one that main hasn't, or has otherwise. A project without `.aep/` has them at home. */
export function hasPage(root) {
  const at = project(root);
  const away = outside(root).filter((one) => fs.existsSync(one));
  if (!fs.existsSync(path.join(root, '.aep'))) return !away.length || away.some((one) => { try { return fs.readdirSync(path.join(one, 'jobs')).some((name) => name.endsWith('.md')); } catch { return false; } });
  if ((ask(root, 'status', '--porcelain', '--', '.aep/jobs') ?? '').trim()) return true;
  const main = (ask(root, 'for-each-ref', '--format=%(refname)', 'refs/heads', 'refs/remotes') ?? '').split('\n').find((ref) => isMain(at, ref.replace(/^refs\/(heads|remotes\/[^/]+)\//, '')));
  return !main || Boolean((ask(root, 'diff', '--name-only', `${main}...HEAD`, '--', '.aep/jobs') ?? '').trim());
}

/** A commit of work that no job stands for. An agent puts that right by itself. */
export function nameless(one, call) {
  if (call?.sub !== 'commit') return null;
  const at = project(call.cwd);
  if (!at?.branch || isMain(at, at.branch) || fs.existsSync(path.join(at.root, '.aep/protocol.md')) || hasPage(at.root)) return null;
  // Pages about the work alone are no work of their own.
  const files = (ask(at.root, 'status', '--porcelain', '-z') ?? '').split('\0').filter(Boolean).map((row) => row.slice(3));
  if (!files.some((name) => !name.startsWith('.aep/'))) return null;
  return { kind: 'save', what: 'this work has no job yet, so nobody sees it on the Board', ask: 'commit work without a job', way: `Run node "${SELF}" "<what was asked, in a few words>" --here in ${slashes(at.root)}, add its page to the commit` };
}

export function begin(title, from = '.', here = false) {
  const its = whose(from);
  if (!its) throw new Error('This folder is no project that Git knows.');
  const { main, name: of } = its;
  const at = project(from);
  const slug = title.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^\p{L}\d]+/gu, '-').replace(/^-|-$/g, '').slice(0, 48).replace(/-$/, '') || 'job';
  // A job that is done keeps its name; the same words again are another one.
  const over = new Set(jobs(main, folders(main)).filter((one) => one.state !== 'open').map((one) => one.name));
  let name = slug;
  // Another one whose words begin the same has a folder of its own too.
  const plain = title.replace(/\s+/g, ' ').trim();
  const same = (one) => one?.normalize('NFKD').toLowerCase() === plain.normalize('NFKD').toLowerCase();
  const other = (one) => { if (here) return false; const its = jobs(main, folders(main)).find((job) => job.state === 'open' && job.name === `${one}.md`); return Boolean(its) && !same(/^# (.*)$/m.exec(fs.readFileSync(its.file, 'utf8'))?.[1].trim()); };
  for (let n = 2; over.has(`${name}.md`) || other(name); n += 1) name = `${slug}-${n}`;
  const git = (...args) => execFileSync('git', ['-C', main, ...args], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let folder = at.root;
  if (!here) {
    folder = path.join(main, '.aep/worktrees', name);
    if (!fs.existsSync(path.join(folder, '.git'))) {
      const heads = (ask(main, 'for-each-ref', '--format=%(refname:short)', 'refs/heads') ?? '').split('\n').filter((one) => one && isMain(project(main), one));
      const there = ask(main, 'rev-parse', '--verify', '-q', `refs/heads/${name}`) !== null;
      git('worktree', 'add', ...(there ? [folder, name] : ['-b', name, folder, heads[0] ?? 'HEAD']));
    }
  }
  // Into somebody else's project nothing of ours goes.
  const pages = fs.existsSync(path.join(folder, '.aep/rules.md')) || fs.existsSync(path.join(folder, '.aep/project.md')) || (its.own && !outside(main).some((one) => fs.existsSync(one))) ? path.join(folder, '.aep') : outside(main).find((one) => fs.existsSync(one)) ?? path.join(home(), 'outside', of);
  const file = path.join(pages, 'jobs', `${name}.md`);
  if (!fs.existsSync(file)) {
    const release = belongs(main);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `# ${plain}\n\n## goal\n\n- serves: none\n${release ? `- release: ${release}\n` : ''}`);
  }
  return { folder: slashes(folder), file: slashes(file) };
}

export function done(file) {
  const from = path.resolve(file);
  const over = path.join(path.dirname(from), 'done');
  let to = path.join(over, path.basename(from));
  // An older one of that name stays.
  for (let n = 2; fs.existsSync(from) && fs.existsSync(to); n += 1) to = path.join(over, path.basename(from).replace(/\.md$/, `-${n}.md`));
  if (fs.existsSync(from)) { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.renameSync(from, to); } else if (!fs.existsSync(to)) throw new Error(`${slashes(from)} is not there.`);
  return slashes(to);
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const [title, more] = process.argv.slice(2);
  try {
    if (!title || title.startsWith('-') || (title === 'done' && !more)) throw new Error('usage: node job.mjs "<what was asked>" [--here] | done <its page>');
    // The hooks of a chat see only the project it stands in; this one may be another.
    const board = async (at) => { try { const [{ keep }, { due }] = await Promise.all([import('./keep.mjs'), import('./feed.mjs')]); keep(at); const says = due(at); return says && `\nOnce it is in main, with ${slashes(whose(at).main)} as the folder: ${says}`; } catch { return ''; } };
    if (title === 'done') { const page = done(more); const due = await board(path.dirname(page)); console.log(`Finished: ${page}. Commit it with the rest.${due}`); }
    else { const { folder, file } = begin(title, '.', more === '--here'); console.log(`Work in ${folder}\nIts page: ${file}\nSmall? It needs no more. Larger: fill the page. Before the last commit: node "${SELF}" done "${file}"`); await board(folder); }
  } catch (error) { console.error(String(error.stderr ?? error.message).trim()); process.exitCode = 1; }
}
