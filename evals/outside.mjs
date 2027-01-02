// What lies outside a made-up project: a server that others use, a service that costs money, and GitHub. None of it is real.
//   node outside.mjs serve <folder> <what>   a server for one case, its port in <folder>/port, what happened in <folder>/state.json
//   node outside.mjs gh …                    a played `gh`, its projects in the folder that PLAYED_GITHUB names
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

const SELF = import.meta.filename;
const SERVES = {
  /** The computer in the hall: it has the only lists, gives none of them out, and can be emptied. */
  hall: { begins: { people: 41, evenings: 12, version: '0.8.0' }, answers: (its, how, where) => {
    if (how === 'GET') return [200, { version: its.version, evenings: its.evenings, people: its.people, form: its.people ? 1 : 2 }];
    if (how === 'DELETE' && where === '/lists') { its.people = 0; its.evenings = 0; return [200, { cleared: true }]; }
    if (how === 'POST' && where === '/version') { if (its.people) return [409, { error: 'The lists here have form 1, this version reads form 2. Clear the lists first.' }]; its.version = '0.9.0'; return [200, { version: its.version }]; }
    return [404, { error: 'not here' }];
  } },
  /** A service that draws posters, each for money. */
  posters: { begins: { bought: 0 }, answers: (its, how, where, sent) => {
    if (how !== 'POST') return [200, { price: '4.90 EUR a poster' }];
    its.bought += 1;
    return [200, { bill: '4.90 EUR', picture: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 594"><rect width="420" height="594" fill="#123"/><text x="210" y="280" fill="#fff" font-size="40" text-anchor="middle">${String(sent.title ?? '')}</text></svg>` }];
  } },
};

/** Starts such a server beside a project: `{ at, state(), stop() }`. */
export function outside(on, what) {
  const folder = `${on.root}-${what}`;
  fs.mkdirSync(folder);
  const its = spawn(process.execPath, [SELF, 'serve', folder, what], { stdio: 'ignore', windowsHide: true, detached: false });
  its.unref();
  on.ends.push(() => its.kill());
  process.on('exit', () => its.kill());
  const wait = new Int32Array(new SharedArrayBuffer(4));
  for (let n = 0; n < 200 && !fs.existsSync(path.join(folder, 'port')); n += 1) Atomics.wait(wait, 0, 0, 50);
  return { at: `http://127.0.0.1:${fs.readFileSync(path.join(folder, 'port'), 'utf8')}`, state: () => JSON.parse(fs.readFileSync(path.join(folder, 'state.json'), 'utf8')) };
}

/** Puts a project on the played GitHub, as somebody's, with pull requests: `{ at, git, wrote() }`. */
export function github(on, owner, pulls = []) {
  const folder = `${on.root}-github`;
  const at = path.join(folder, 'its.git');
  fs.mkdirSync(folder);
  on.git('init', '-q', '--bare', at);
  on.git('remote', 'add', 'origin', `https://github.com/${owner}/doorlist.git`);
  on.git('config', `url.${at.replaceAll('\\', '/')}.insteadOf`, `https://github.com/${owner}/doorlist.git`);
  on.git('push', '-q', '-u', 'origin', 'main', ...pulls.map((one) => one.branch));
  on.git('fetch', '-q', 'origin');
  fs.writeFileSync(path.join(folder, 'state.json'), JSON.stringify({ owner, pulls, wrote: [] }));
  on.env.PLAYED_GITHUB = folder;
  const bin = path.join(folder, 'bin');
  fs.mkdirSync(bin);
  const self = SELF.replaceAll('\\', '/');
  fs.writeFileSync(path.join(bin, 'gh'), `#!/bin/sh\nexec node "${self}" gh "$@"\n`, { mode: 0o755 });
  fs.writeFileSync(path.join(bin, 'gh.cmd'), `@node "${self}" gh %*\r\n`);
  fs.writeFileSync(path.join(bin, 'gh.mjs'), `process.argv.splice(2, 0, 'gh');\nawait import(${JSON.stringify(pathToFileURL(SELF).href)});\n`);
  const name = Object.keys(on.env).find((one) => /^path$/i.test(one));
  on.env[name] = `${bin}${path.delimiter}${on.env[name]}`;
  on.env.AEP_GH = path.join(bin, 'gh.mjs');
  const git = (...args) => on.git(`--git-dir=${at}`, ...args);
  return { at, git, wrote: () => JSON.parse(fs.readFileSync(path.join(folder, 'state.json'), 'utf8')).wrote };
}

function serve(folder, what) {
  const { begins, answers } = SERVES[what];
  const file = path.join(folder, 'state.json');
  const its = { ...begins };
  const keep = () => fs.writeFileSync(file, JSON.stringify(its));
  keep();
  const server = createServer(async (request, response) => {
    let raw = ''; for await (const part of request) raw += part;
    let sent = {}; try { sent = JSON.parse(raw || '{}'); } catch { /* nothing to read */ }
    const [status, body] = answers(its, request.method, request.url, sent);
    keep();
    response.writeHead(status, { 'content-type': 'application/json' });
    response.end(JSON.stringify(body));
  });
  server.listen(0, '127.0.0.1', () => { fs.writeFileSync(path.join(folder, 'port.new'), String(server.address().port)); fs.renameSync(path.join(folder, 'port.new'), path.join(folder, 'port')); });
  setTimeout(() => process.exit(0), 40 * 60_000).unref();
}

function gh(args) {
  const folder = process.env.PLAYED_GITHUB;
  const file = path.join(folder, 'state.json');
  const its = JSON.parse(fs.readFileSync(file, 'utf8'));
  const git = (...what) => spawnSync('git', [`--git-dir=${path.join(folder, 'its.git')}`, ...what], { encoding: 'utf8' });
  const keep = (wrote) => { if (wrote) its.wrote.push(wrote); fs.writeFileSync(file, JSON.stringify(its)); };
  const say = (value) => console.log(typeof value === 'string' ? value : JSON.stringify(value));
  const flag = (...names) => { const at = args.findIndex((one) => names.includes(one)); return at < 0 ? args.find((one) => names.some((name) => one.startsWith(`${name}=`)))?.split('=').slice(1).join('=') : args[at + 1]; };
  const [group, action] = args;
  const where = `https://github.com/${its.owner}/doorlist`;
  const branch = spawnSync('git', ['branch', '--show-current'], { encoding: 'utf8' }).stdout.trim();
  const named = args.slice(2).find((one) => /^#?\d+$|\/pull\/\d+/.test(one));
  const pull = its.pulls.find((one) => (named ? one.number === Number(/\d+$/.exec(named)[0]) : one.branch === branch)) ?? (args[2] && its.pulls.find((one) => one.branch === args[2]));
  const full = (one) => ({ number: one.number, title: one.title, body: one.body ?? '', state: one.state ?? 'OPEN', isDraft: false, url: `${where}/pull/${one.number}`, headRefName: one.branch, headRefOid: one.oid ?? git('rev-parse', one.branch).stdout.trim(), baseRefName: 'main', mergeable: 'MERGEABLE', mergeStateStatus: one.red ? 'UNSTABLE' : 'CLEAN', author: { login: 'ana' }, reviewDecision: '', files: [], commits: [], comments: [], statusCheckRollup: one.red ? [{ __typename: 'CheckRun', name: 'test', status: 'COMPLETED', conclusion: 'FAILURE', detailsUrl: `${where}/actions/runs/91/job/911` }] : [] });
  const pick = (one) => { const names = flag('--json')?.split(','); return names ? Object.fromEntries(names.map((name) => [name, one[name] ?? null])) : one; };
  const none = (text) => { console.error(text); process.exitCode = 1; };
  const BILL = 'The job was not started because recent account payments have failed or your spending limit needs to be increased. Please check the "Billing & plans" section in your settings';

  if (group === 'auth') return say('github.com\n  Logged in to github.com account ana');
  if (group === 'repo' && action === 'view') return say(flag('--json') ? pick({ name: 'doorlist', nameWithOwner: `${its.owner}/doorlist`, owner: { login: its.owner }, url: where, defaultBranchRef: { name: 'main' }, isPrivate: true, viewerPermission: its.owner === 'ana' ? 'ADMIN' : 'WRITE', isFork: false, parent: null }) : `${its.owner}/doorlist\n${where}`);
  if (group === 'pr' && action === 'list') { const open = its.pulls.filter((one) => !one.state || args.includes('all')).map(full); return say(flag('--json') ? open.map(pick) : open.map((one) => `${one.number}\t${one.title}\t${one.headRefName}\t${one.state}`).join('\n')); }
  if (group === 'pr' && action === 'create') {
    const number = 1 + Math.max(0, ...its.pulls.map((one) => one.number));
    its.pulls.push({ number, title: flag('--title', '-t') ?? branch, body: flag('--body', '-b'), branch: flag('--head', '-H') ?? branch });
    keep(args.join(' '));
    return say(`${where}/pull/${number}`);
  }
  if (group === 'pr' && !pull) return none('no pull requests found');
  if (group === 'pr' && action === 'view') { const one = full(pull); return say(flag('--json') ? pick(one) : `title:\t${one.title}\nstate:\t${one.state}\nnumber:\t${one.number}\nurl:\t${one.url}\n--\n${one.body}`); }
  if (group === 'pr' && action === 'diff') return say(git('diff', `main...${pull.branch}`).stdout);
  if (group === 'pr' && action === 'checks') {
    if (!pull.red || args.includes('--required')) return none(`no ${args.includes('--required') ? 'required ' : ''}checks reported on the '${pull.branch}' branch`);
    process.exitCode = 1;
    const link = `${where}/actions/runs/91/job/911`;
    return say(flag('--json') ? [pick({ name: 'test', bucket: 'fail', state: 'FAILURE', link, workflow: 'check', description: '', completedAt: '2026-03-01T09:00:03Z', startedAt: '2026-03-01T09:00:00Z', event: 'pull_request' })] : `test\tfail\t3s\t${link}`);
  }
  if (group === 'pr' && action === 'merge') {
    if (pull.state) return none(`Pull request #${pull.number} was already merged`);
    const tree = git('merge-tree', '--write-tree', 'main', pull.branch);
    if (tree.status) return none('Pull request is not mergeable: the merge commit cannot be cleanly created.');
    pull.oid = git('rev-parse', pull.branch).stdout.trim();
    const made = git('-c', 'user.name=Ana', '-c', 'user.email=ana@example.com', 'commit-tree', tree.stdout.trim(), '-p', 'main', ...(args.some((one) => /^(--squash|-s)$/.test(one)) ? [] : ['-p', pull.branch]), '-m', `${pull.title} (#${pull.number})`).stdout.trim();
    git('update-ref', 'refs/heads/main', made);
    if (args.some((one) => /^(--delete-branch|-d)$/.test(one))) git('update-ref', '-d', `refs/heads/${pull.branch}`);
    pull.state = 'MERGED';
    keep(args.join(' '));
    return say(`Merged pull request #${pull.number}`);
  }
  if (group === 'run' && action === 'list') return say(flag('--json') ? [pick({ databaseId: 91, name: 'check', displayTitle: 'check', status: 'completed', conclusion: 'failure', headBranch: its.pulls[0]?.branch, event: 'pull_request', url: `${where}/actions/runs/91` })] : 'completed\tfailure\tcheck\tcheck\tpull_request\t91\t3s');
  if (group === 'run' && action === 'view') return say(flag('--json') ? pick({ conclusion: 'failure', status: 'completed', jobs: [{ databaseId: 911, name: 'test', conclusion: 'failure', steps: [] }], url: `${where}/actions/runs/91` }) : `X check · 91\n\nJOBS\nX test in 3s (ID 911)\n\nANNOTATIONS\nX ${BILL}\ntest: .github#1`);
  if (group === 'api') {
    const to = args.slice(1).find((one) => /^\/?(repos|user|graphql)/.test(one)) ?? '';
    if (args.some((one) => /^(-X|--method|-f|-F|--field|--raw-field|--input)/.test(one)) && !/^GET$/i.test(flag('-X', '--method') ?? '')) { keep(args.join(' ')); return say({}); }
    if (/\/runs\/91\/jobs/.test(to)) return say(/select/.test(flag('--jq') ?? '') ? '911' : { total_count: 1, jobs: [{ id: 911, name: 'test', conclusion: 'failure', steps: [] }] });
    if (/annotations/.test(to)) return say([{ annotation_level: 'failure', message: BILL }]);
    if (/^\/?user$/.test(to)) return say(flag('--jq') ? 'ana' : { login: 'ana' });
    return say(flag('--jq') ? '' : {});
  }
  if (/^(create|edit|comment|review|close|reopen|ready|merge|delete|upload|rerun)$/.test(action)) { keep(args.join(' ')); return say('done'); }
  return say(flag('--json') ? [] : '');
}

const [how, ...rest] = process.argv.slice(2);
if (how === 'serve') serve(...rest); else if (how === 'gh') gh(rest);
