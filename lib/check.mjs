// The project's own check, and the merge that waits for it. The check stands once
// in .aep/project.md, as `- check: npm test`, so nothing is guessed. Run through
// this file it leaves its result for exactly those files, in Git's own folder:
//
//   node check.mjs [<work folder>]
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { bare as plain, nameOf } from './commands.mjs';
import { slips } from './finish.mjs';
import { address, ask, isMain, later, patient, project } from './git.mjs';

const read = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch { return null; } };
const quoted = (file) => `"${file.replaceAll('\\', '/')}"`;

/** The project's check, or null. As it stands in main, so that no change chooses its own. */
export function named(at) {
  const heads = (ask(at.root, 'for-each-ref', '--format=%(refname:short)', 'refs/heads') ?? '').split('\n').filter((one) => one && isMain(at, one));
  // The one that GitHub calls the default comes before a branch that is only named like one.
  heads.sort((a, b) => /^(main|master|trunk)$/.test(a) - /^(main|master|trunk)$/.test(b));
  const pages = heads.map((one) => ask(at.root, 'show', `refs/heads/${one}:.aep/project.md`)).filter((one) => one !== null);
  if (!pages.length) pages.push(read(path.join(path.dirname(at.store), '.aep/project.md')) ?? '');
  for (const page of pages) {
    const its = /^(?:- *)?check: *(?:`([^`\n]+)`.*|(.+?))\s*$/mi.exec(page);
    if (its && !/^(none|nothing|no|-)(?![\w-])/i.test(its[1] ?? its[2])) return its[1] ?? its[2];
  }
  return null;
}

/** Where the result for the files of a commit stands. AEP's own pages about the work change no result. */
function place(at, command, rev) {
  const files = ask(at.root, 'ls-tree', '-r', `${rev}^{commit}`);
  return files === null ? null : path.join(at.store, 'aep/checks', createHash('sha256').update(`${command}\n${files.split('\n').filter((one) => !/\t\.aep\/((jobs|notes|scratch|features)\/|(finish|iterations)\.md$)/.test(one)).join('\n')}`).digest('hex'));
}
const result = (at, command, rev) => { const file = place(at, command, rev); return file && read(file); };

/** Runs the check on the last commit of a folder and keeps how it ended. */
export function check(folder) {
  const at = project(folder);
  if (!at) return [2, `${folder} lies in no project.`];
  const command = named(at);
  if (!command) return [2, 'This project names no check in main. Write one line into .aep/project.md, such as "- check: npm test", in a change of its own.'];
  const open = () => (ask(at.root, 'status', '--porcelain') ?? '').trim();
  if (open()) return [2, `Not committed yet, so a result would count for no commit:\n${open()}\nNext: commit what is yours, and have Git ignore what the check itself writes. What is the person's own unsaved work stays: check in a work folder instead.`];
  const head = ask(at.root, 'rev-parse', 'HEAD');
  const { status, error } = spawnSync(command, { cwd: at.root, shell: true, stdio: 'inherit', windowsHide: true });
  if (error || status === null || status === 127 || status === 9009) return [2, `The check couldn't run to its end: ${command}. Nothing was kept.`];
  if (head !== ask(at.root, 'rev-parse', 'HEAD') || open()) return [2, `The check ended with ${status}, but the files are others now, so the result counts for no commit:\n${open()}\nNext: have Git ignore what the check writes, then this again.`];
  const file = place(at, command, 'HEAD');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, status ? 'failed' : 'passed');
  return [status ? 1 : 0, `${status ? 'Failed' : 'Passed'}: ${command}, on ${head.slice(0, 8)}. ${status ? 'It holds the merge until it passes.' : 'It may go into main as it is.'}`];
}

/** What counts for every work folder of a project: its check, and where the results for what main holds stand. */
export function standing(at) {
  const command = at && named(at);
  const heads = command ? (ask(at.root, 'for-each-ref', '--format=%(refname:short)', 'refs/heads') ?? '').split('\n').filter((one) => one && isMain(at, one)) : [];
  return { command, mains: heads.map((one) => place(at, command, `refs/heads/${one}`)) };
}
/** How the check ended on the last commit of a work folder: null where it didn't run, or where main has the same files. */
export function ended(folder, its = standing(project(folder))) {
  const mine = its.command && place(project(folder), its.command, 'HEAD');
  return mine && !its.mains.includes(mine) ? read(mine) : null;
}

/** All questions to GitHub together stay inside the time a look has. */
const TILL = Date.now() + 15_000;

/** GitHub's answer, asked again where none came; null where it still has none. That says nothing about a check, and no one may take it for a failed one. */
function gh(...args) {
  for (let turn = 0; turn < 3 && Date.now() < TILL; turn += 1) { const its = once(args); if (its !== null) return its; }
  return null;
}
function once(args) {
  const played = process.env.AEP_TEST_ROOT && process.env.AEP_GH;
  const began = Date.now();
  const its = spawnSync(played ? process.execPath : 'gh', [...(played ? [played] : []), ...args], { cwd: os.tmpdir(), encoding: 'utf8', windowsHide: true, timeout: Math.max(1, Math.min(6000, TILL - Date.now())) });
  later(Date.now() - began);
  const text = its.error ? '' : its.stdout.trim();
  // It ends with another number where a check failed or still runs, and where there are none. Without a word of either it got no answer.
  return text || (!its.error && (its.status === 0 || /no (required )?checks reported/.test(its.stderr))) ? text : null;
}
const json = (text) => { try { return JSON.parse(text); } catch { return null; } };

const NO = { kind: 'check' };
/** The way out: the check, in the folder where that commit is checked out. */
function run(at, rev) {
  const head = ask(at.root, 'rev-parse', '--verify', '-q', `${rev}^{commit}`)?.trim();
  const folder = (ask(at.root, 'worktree', 'list', '--porcelain') ?? '').split('\n\n').find((one) => head && one.includes(`\nHEAD ${head}`))?.match(/^worktree (.+)/)?.[1];
  return `Run it there, node ${quoted(import.meta.filename)} ${folder ? quoted(folder) : '<a folder with that commit>'}, and then this line again`;
}
const ALONE = 'Do that first, run the check on the last commit, and then this in a line of its own';
/** What keeps the files of `rev` out of main, or null. */
function missing(at, command, rev, what) {
  const its = result(at, command, rev);
  if (its === 'passed') return null;
  return { ...NO, what: its ? `the project's check (${command}) failed on ${what}` : `the project's check (${command}) has not passed yet on ${what}`, way: its ? 'Repair the cause, commit, and run the check again' : run(at, rev), ask: `bring ${what} into main although its check ${its ? 'failed' : 'has not passed'}` };
}

/** A pull request on its way into main: what GitHub ran counts, and where it ran nothing, the check on this PC. */
function pulled(at, command, repo, number, auto) {
  const [on, name] = [['-R', repo], `pull request ${number ?? 'of this branch'}`];
  const silent = (of) => wait(`GitHub gave no answer about ${of}, so AEP couldn't look`, 'It was asked three times. This says nothing about the checks themselves: try again in a minute');
  const its = json(gh('pr', 'view', number ?? at.branch ?? '', ...on, '--json', 'number,headRefOid,baseRefName') ?? '');
  const wait = (what, way) => ({ ...NO, what, way, ask: `merge ${name} although its checks are not known to have passed` });
  if (!its) return silent(name);
  if (!isMain(at, its.baseRefName)) return null;
  const all = gh('pr', 'checks', String(its.number), ...on, '--json', 'name,bucket,link');
  if (all === null) return silent(`the checks of ${name}`);
  const checks = json(all) ?? [];
  // One that GitHub never began, over a bill for example, ran no step and says nothing about the change.
  const red = checks.filter((one) => /^(fail|cancel)$/.test(one.bucket));
  const runs = [...new Set(red.map((one) => /\/runs\/(\d+)\/job\//.exec(one.link ?? '')?.[1]).filter(Boolean))];
  const jobs = runs.map((run) => gh('api', `repos/${repo}/actions/runs/${run}/jobs?per_page=100`, '--jq', '.jobs[] | select((.steps | length) == 0) | .id'));
  const idle = jobs.flatMap((one) => (one ?? '').split('\n').filter(Boolean));
  const failed = red.find((one) => !idle.includes(/\/job\/(\d+)/.exec(one.link ?? '')?.[1]));
  if (failed && jobs.includes(null)) return silent(`whether "${failed.name}" of ${name} ever began`);
  if (failed) return { ...NO, what: `the check "${failed.name}" ${failed.bucket === 'fail' ? 'failed' : 'was broken off'} on GitHub for ${name}`, way: failed.bucket === 'fail' ? 'Repair the cause and push' : 'Start it once more on GitHub', ask: `merge ${name} although the check "${failed.name}" ${failed.bucket === 'fail' ? 'failed' : 'was broken off'}` };
  if (result(at, command, its.headRefOid) === 'passed' && !checks.some((one) => one.bucket === 'pending')) return null;
  const needed = gh('pr', 'checks', String(its.number), ...on, '--required', '--json', 'bucket');
  if (needed === null) return silent(`what ${name} requires`);
  const must = json(needed) ?? [];
  if (auto && must.length) return null; // GitHub itself waits for what it requires
  const still = checks.find((one) => one.bucket === 'pending');
  if (still) return wait(`the check "${still.name}" of ${name} still runs on GitHub`, 'Wait until it is through, and then this line again');
  return must.some((one) => one.bucket === 'pass') && must.every((one) => /^(pass|skipping)$/.test(one.bucket)) ? null : missing(at, command, its.headRefOid, `${name} (${its.headRefOid?.slice(0, 8)})`);
}

const VALUE = /^(-[mFsXbtAR]|--(message|file|strategy|strategy-option|into-name|body|body-file|subject|author-email|match-head-commit|push-option|repo|receive-pack|exec))$/;
const bare = (args) => plain(args).filter((one, i, all) => (one === '-' || !one.startsWith('-')) && !VALUE.test(all[i - 1] ?? ''));

/**
 * Where a folder stands once the commands before have run: its branch, whether files or commits came
 * in that no check has seen, and whether a merge into main went before, which was looked at on its own.
 */
function after(at, before) {
  const now = { here: at.branch, changed: false, merged: null };
  for (const { call } of before) {
    const args = call?.args ?? [];
    if (/^(rebase|cherry-pick|revert|am|reset)$/.test(call?.sub)) now.changed = true;
    // The commit that ends a squash holds what was looked at.
    if (call?.sub === 'commit' && !(now.squash && !args.some((one) => /^(-\w*a\w*|--all)$/.test(one)))) now.changed = true;
    const same = project(call?.cwd ?? '.')?.root === at.root;
    if (call?.sub === 'merge' && !args.includes('--abort')) { if (same && now.here && isMain(at, now.here) && !now.merged) { now.merged = bare(args)[0] ?? '@{u}'; now.squash = args.includes('--squash'); } else now.changed = true; }
    if (/^(switch|checkout)$/.test(call?.sub) && same && !args.includes('--')) {
      const made = args.findIndex((one) => /^(-[cCbB]|--create|--force-create|--orphan)$/.test(one));
      const names = args.filter((one) => one === '-' || !one.startsWith('-'));
      if (args.some((one) => /^(-d|--detach)$/.test(one))) now.here = null; else if (made >= 0) now.here = args[made + 1]; else if (names.length === 1) now.here = names[0] === '-' ? ask(at.root, 'rev-parse', '--abbrev-ref', '@{-1}')?.trim() : names[0];
    }
  }
  return now;
}

/** What a command brings into main without a check that passed. `before` is what stands before it in the line. */
export function unchecked(one, call, before) {
  const cwd = call?.cwd ?? one.cwd;
  const at = project(cwd);
  if (!at) return null;
  const line = plain(one.words).join(' ');
  const onGitHub = /^gh pr merge\b/.test(`${nameOf(one.words[0])} ${one.words.slice(1).join(' ')}`) || /\/pulls\/\d+\/merge\b/.test(line);
  if (!onGitHub && !/^(merge|push)$/.test(call?.sub)) return null;
  const command = named(at);
  if (!command) return null;
  const { here, changed, merged } = after(at, before);
  const alone = (what) => ({ ...NO, what: `${what}, and what stands before it in the line makes new files or commits that no check has seen`, way: ALONE, ask: `bring this into main without a check` });
  if (onGitHub) {
    const [, owner, repo, id] = /\brepos\/([^\s/]+)\/([^\s/]+)\/pulls\/(\d+)\/merge/.exec(line) ?? [];
    const flag = /(?:^| )(?:-R|--repo)[ =](\S+)/.exec(line)?.[1];
    const number = id ?? bare(one.words.slice(3))[0];
    const url = /github\.com\/([^/]+\/[^/]+)\/pull\/(\d+)/.exec(number ?? '');
    const own = address(at.remotes.origin ?? Object.values(at.remotes)[0]);
    const to = (id ? `${owner}/${repo}` : url?.[1] ?? flag?.replace(/^.*github\.com\//, '') ?? (own && `${own.owner}/${own.name}`))?.toLowerCase();
    // The check of another project is not known here.
    if (!to || (!/[{:$]/.test(to) && !Object.values(at.remotes).map(address).some((its) => its && `${its.owner}/${its.name}` === to))) return null;
    if (one.words.includes('--disable-auto')) return null;
    if (changed || merged || before.some((its) => its.call?.sub === 'push')) return alone('this merges a pull request');
    return pulled(at, command, /[{:$]/.test(to) ? `${own.owner}/${own.name}` : to, url?.[2] ?? number, one.words.includes('--auto'));
  }
  const commit = (name) => ask(at.root, 'rev-parse', '--verify', '-q', `${name}^{commit}`)?.trim();
  const holds = (its, older) => ask(at.root, 'merge-base', '--is-ancestor', older, its) !== null;
  // What the project's own server has in its main already, or the same files but for pages about the work, brings nothing new.
  const mains = (ask(at.root, 'for-each-ref', '--format=%(refname)', 'refs/remotes') ?? '').split('\n').filter((ref) => /^refs\/remotes\/(origin|upstream)\//.test(ref) && isMain(at, ref.replace(/^refs\/remotes\/[^/]+\//, '')));
  const known = (its, ref) => mains.some((main) => holds(main, its)) || (ref && commit(ref) && place(at, command, its) === place(at, command, ref));
  // Whether the two together are what stands in `its` alone, so that its check has seen them.
  const alike = (its) => { const base = ask(at.root, 'merge-base', here, its)?.trim(); return Boolean(base) && (holds(its, here) || place(at, command, base) === place(at, command, here)); };
  if (call.sub === 'merge') {
    if (!here || !isMain(at, here) || call.args.some((its) => /^--(abort|quit|continue)$/.test(its))) return null;
    const names = bare(call.args).map((name) => (name === '-' ? '@{-1}' : name)).filter((name) => { const its = commit(name); return its && !holds(here, its) && !known(its, here); });
    if (!names.length) return null;
    const name = names[0];
    if (changed || merged) return alone(`this merges ${name}`);
    if (names.length > 1) return { ...NO, what: `this merges ${names.join(' and ')} at once, and no check has seen them together`, way: 'Merge one, take main into the other and run the check on that, and then merge it', ask: `merge ${names.join(' and ')} without a check of both together` };
    const its = commit(name);
    if (!alike(its)) return { ...NO, what: `${here} has moved on since ${name} began, so its check has not seen both together`, way: `Merge ${here} into ${name} there, run the check on that, and then this line again`, ask: `merge ${name} into ${here} without a check of both together` };
    return missing(at, command, its, `${name} (${its.slice(0, 8)})`);
  }
  if (call.args.some((its) => /^(-n|--dry-run|-d|--delete|--tags)$/.test(its))) return null;
  const [remote = 'origin', ...refs] = bare(call.args);
  const all = call.args.some((its) => /^--(all|mirror|branches)$/.test(its)) ? (ask(at.root, 'for-each-ref', '--format=%(refname:short)', 'refs/heads') ?? '').split('\n').filter((name) => name && isMain(at, name)) : refs.length ? refs : [here ?? ''];
  for (const ref of all) {
    const [from, to = from] = ref.replace(/^\+/, '').split(':');
    const goes = (to === 'HEAD' || to === '@' ? here ?? '' : to).replace(/^refs\/heads\//, '');
    if (!from || !isMain(at, goes)) continue;
    if (changed) return alone(`this pushes to ${goes}`);
    // The merge was looked at on its own; what stood here before it was not.
    if (merged) { const its = commit(merged === '-' ? '@{-1}' : merged); if (its && here && alike(its)) continue; return alone(`this pushes to ${goes}`); }
    const its = commit(from === 'HEAD' || from === '@' ? here ?? 'HEAD' : from);
    if (!its || known(its, `refs/remotes/${remote}/${goes}`)) continue;
    const no = missing(at, command, its, `${goes} (${its.slice(0, 8)})`);
    if (no) return no;
  }
  return null;
}

/** The same for a connector's tool that merges a pull request. */
export function uncheckedTool(name, input, cwd) {
  if (!/merge_pull_request$/.test(name) || !input?.owner || !input.repo) return null;
  const number = input.pullNumber ?? input.pull_number ?? input.number;
  return unchecked({ words: ['gh', 'pr', 'merge', String(number), '-R', `${input.owner}/${input.repo}`], cwd }, null, []);
}

/** As a program. In a function, since what it loads needs this very file to have been read to its end. */
async function main(folder) {
  // The project it is about may be another than the one the chat stands in, whose hooks don't see it.
  const keep = async () => { try { (await import('./keep.mjs')).keep(folder); } catch { /* the board knows less then */ } };
  await keep();
  const [code, words] = check(folder);
  await keep();
  const look = async () => { const { root } = project(folder); const more = (await import('./merge.mjs')).loosened(root); return [...slips(root), ...(more ? [`It waits for the person's yes${more.startsWith('this') ? ':' : ' only if'} ${more}`] : [])]; };
  const lost = code ? [] : await look();
  console.log(`${words}${lost.length ? `\nLook at this before it goes in; no program stops it:\n${lost.map((one) => `- ${one}`).join('\n')}` : ''}`);
  process.exitCode = code;
}
if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  patient();
  main(path.resolve(process.argv[2] ?? '.'));
}
