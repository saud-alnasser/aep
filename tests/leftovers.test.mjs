// Work folders: what is only there is named, and nothing is ever removed. All in invented projects.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { after, test } from 'node:test';
import { toy } from './toy.mjs';

const all = [];
after(() => all.forEach((one) => one.away()));
const put = (folder, files) => { for (const [name, text] of Object.entries(files)) { const at = path.toNamespacedPath(path.join(folder, name)); fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(at, text); } };

const installed = (folder, files) => put(path.join(folder, 'node_modules'), { 'left/package.json': '{}', ...files });

// A name of its own: a program of another run of these tests, started with a relative path, would fit too.
const WORK = `euros-${process.pid}`;

/** A project with a work folder for the branch `euros`, whose change came into main as one commit. */
function shop({ files, merged = true } = {}) {
  const at = toy({ files: { 'package.json': '{}', '.gitignore': 'node_modules/\n.env\nprivate/\ndist/\nbin/\ntarget/\nvendor/\ncoverage/\n.next/\n.astro/\nout/\nbuild/\nuploads/\n__pycache__/\n*.tsbuildinfo\n.venv/\n*.log\n.aep/\n', ...files } });
  all.push(at);
  const sessions = path.join(at.env.CLAUDE_CONFIG_DIR, 'sessions');
  fs.mkdirSync(sessions, { recursive: true });
  const folder = path.join(at.root, '.aep/worktrees', WORK);
  at.git('worktree', 'add', '-q', '-b', 'euros', folder);
  const its = (...args) => at.git('-C', folder, ...args);
  put(folder, { 'src/total.mjs': 'export const total = 2;\n', 'src/euros.mjs': 'export const sign = "€";\n' });
  its('add', '-A'); its('commit', '-qm', 'euros');
  const merge = (name = 'euros') => { at.git('merge', '--squash', '-q', name); at.git('commit', '-qm', `${name} in one`); };
  if (merged) merge();
  const run = (...args) => at.run('lib/leftovers.mjs', {}, args);
  const looks = (one) => { const { out, code } = run(one); assert.ok(fs.existsSync(path.join(one, 'src/total.mjs')), out); return { out, code }; };
  const stays = (why, one = folder) => { const { out, code } = looks(one); assert.equal(code, 1); assert.match(out, why); assert.doesNotMatch(out, /nothing found/); };
  const free = (one = folder) => { const { out, code } = looks(one); assert.match(out, /nothing found that is only here/); assert.equal(code, /its own log/.test(out) ? 1 : 0); return out; };
  const session = (more) => fs.writeFileSync(path.join(sessions, 'one.json'), JSON.stringify({ pid: process.pid, sessionId: 'other', name: 'Another chat', cwd: at.root, ...more }));
  return { ...at, its, folder, merge, run, stays, free, session };
}

test('a merged one: nothing found, and Git\'s own command is the next step', () => {
  const at = shop();
  installed(at.folder, { 'left/index.js': 'x', '.bin/left': 'x', '@ana/right/package.json': '{}', '.vite/deps/a.js': 'x' });
  at.env.AEP_LOOK_MS = '1'; // somebody starts this one, so Git may take its time
  const next = path.join(at.root, '.aep/worktrees/next');
  at.git('worktree', 'add', '-q', '-b', 'next', next);
  fs.mkdirSync(path.join(at.root, '.aep/worktrees/old'));
  assert.match(at.run().out, /euros-\d+, \d+ MB: nothing found[\s\S]*next, \d+ MB: stays\n- it is new and nothing was committed[\s\S]*old: no work folder that Git knows/);
  assert.match(at.free(), /not compared[\s\S]*never forced: `git .*worktree remove "[^"]*\/euros-\d+"`, then `git branch -d euros`/);
  const asked = at.run(at.folder, '--remove');
  assert.match(asked.out, /only looks and removes nothing/); assert.equal(asked.code, 1);
  assert.ok(fs.existsSync(at.folder) && fs.existsSync(next));
  at.its('checkout', '-q', '--detach');
  const said = at.free();
  assert.match(said, new RegExp(`no branch, at commit ${at.its('rev-parse', 'HEAD').slice(0, 10)}`)); assert.doesNotMatch(said, /branch -d/);
  // The step it names does what it says.
  assert.equal(spawnSync(/`(git .*?)`/.exec(said)[1], { cwd: at.root, env: at.env, shell: true }).status, 0);
  assert.equal(fs.existsSync(at.folder), false);
});

test('commits that main does not have', () => {
  const long = (total, tax) => `export const total = ${total};\n${'// a line\n'.repeat(9)}export const tax = ${tax};\n`;
  const at = shop({ merged: false, files: { 'src/total.mjs': long(1, 0) } });
  put(at.folder, { 'src/total.mjs': long(2, 0) }); at.its('commit', '-qam', 'the same file, longer');
  at.stays(/main does not have all of it/);
  at.merge();
  at.put({ 'src/total.mjs': long(2, 1) }); // main went on in the same files
  at.put({ 'src/euros.mjs': 'export const sign = "EUR";\n' }); at.git('commit', '-qam', 'later');
  at.free();
  put(at.folder, { 'src/more.mjs': 'x\n' }); at.its('add', '-A'); at.its('commit', '-qm', 'one more');
  at.stays(/main does not have all of it/);
  at.its('rm', '-q', 'src/more.mjs'); at.its('commit', '-qm', 'without it');
  at.free();
});

test('the same lines at another place in the file are another change', () => {
  const two = (a, b) => `function a() {\n  on = ${a};\n}\n${'// a line\n'.repeat(9)}function b() {\n  on = ${b};\n}\n`;
  const at = shop({ merged: false, files: { 'src/two.mjs': two(0, 0) } });
  at.its('reset', '-q', '--hard', 'main');
  put(at.folder, { 'src/two.mjs': two(1, 0) }); at.its('commit', '-qam', 'on in a');
  at.put({ 'src/two.mjs': two(0, 1) }); at.git('commit', '-qam', 'on in b');
  at.stays(/main does not have all of it/);
});

test('main under another name, and commits that only the log of the folder knows', () => {
  const at = shop();
  at.git('branch', '-m', 'main', 'develop');
  const first = at.its('rev-parse', 'HEAD');
  at.its('commit', '-q', '--amend', '-m', 'euros, said better');
  assert.match(at.free(), new RegExp(`its own log.*${first.slice(0, 10)} euros`));
});

test('tried and taken back: the commits are nowhere else', () => {
  const at = shop({ merged: false });
  at.its('revert', '--no-edit', 'HEAD');
  at.stays(/main does not have all of it/);
});

test('a picture counts by what is in it', () => {
  const at = shop({ merged: false });
  put(at.folder, { 'a.png': Buffer.from([0, 1, 2, 0]) }); at.its('add', '-A'); at.its('commit', '-qm', 'picture');
  at.merge();
  put(at.folder, { 'a.png': Buffer.from([0, 9, 9, 0]) }); at.its('commit', '-qam', 'another picture');
  at.stays(/main does not have all of it/);
});

test('what is not saved, half done, locked or hidden from Git', () => {
  const at = shop();
  put(at.folder, { 'src/total.mjs': 'export const total = 3;\n' });
  at.stays(/not saved in Git: src\/total\.mjs/);
  at.its('update-index', '--assume-unchanged', 'src/total.mjs');
  at.stays(/told not to look at src\/total\.mjs/);
  at.its('update-index', '--no-assume-unchanged', 'src/total.mjs'); at.its('checkout', '-q', '.');
  put(at.folder, { 'plan.txt': 'a new file' });
  at.stays(/only here.*plan\.txt/);
  fs.rmSync(path.join(at.folder, 'plan.txt'));
  at.git('worktree', 'lock', '--reason', 'on a trip', at.folder);
  at.stays(/locked: on a trip/);
  at.git('worktree', 'unlock', at.folder);
  const own = path.join(at.root, `.git/worktrees/${WORK}/MERGE_HEAD`);
  fs.writeFileSync(own, `${at.git('rev-parse', 'HEAD')}\n`);
  at.stays(/half done/);
  fs.rmSync(own);
  at.free();
});

test('ignored files: all but packages is named', () => {
  const at = shop();
  const mine = ['.env', 'private/notes.md', 'dist/index.html', 'dist/euros.js', 'dist/euros-a1b2c3d4.js', 'bin/Debug/net8.0/shop.db', 'target/debug/shop.db', 'vendor/own/src.php', 'coverage/lcov.info', '.next/cache/a.bin', '.venv/lib/a.py', 'talk.log',
    'node_modules/notes.md', 'node_modules/mine/notes.md', 'node_modules/@ana/notes.md', 'node_modules/.prisma/client/dev.db', 'node_modules/.cache/orders.csv', 'src/node_modules/left/package.json'];
  const fresh = () => installed(at.folder, { 'left/index.js': 'x', '@ana/right/package.json': '{}', '@ana/right/index.js': 'x', '.prisma/client/index.js': 'x' });
  for (const name of mine) {
    fresh();
    put(at.folder, { [name]: `mine: ${name}` });
    at.stays(new RegExp(`only here.*${name.replaceAll('.', '\\.')}\\.`));
    fs.rmSync(path.join(at.folder, name));
  }
  fresh(); put(at.folder, { 'src/__pycache__/a.pyc': 'x', 'a.tsbuildinfo': '{}' });
  at.free();
});

test('a file that a filter shortens on saving is only whole here', () => {
  const at = shop({ files: { '.gitattributes': '*.ipynb filter=strip\n*.psd filter=lfs\n', 'art.psd': 'x' } });
  at.free();
  put(at.folder, { 'day.ipynb': 'cells and nine hours of results' });
  at.its('add', '-A'); at.its('commit', '-qm', 'day'); at.merge();
  at.stays(/only a part of day\.ipynb/);
});

test('links are never followed, and long paths go', () => {
  const at = shop();
  const outside = path.join(at.top, 'outside');
  put(outside, { 'keep.txt': 'keep', 'private/key.txt': 'k' });
  fs.symlinkSync(outside, path.join(at.folder, 'private'), 'junction');
  at.stays(/private leads out of it/);
  fs.unlinkSync(path.join(at.folder, 'private'));
  installed(at.folder, { [`left/${'deep-folder-name/'.repeat(20)}a.js`]: 'x' });
  const out = path.join(at.folder, 'node_modules/left/out');
  fs.symlinkSync(outside, out, 'junction');
  at.stays(/node_modules\/left\/out leads out of it/);
  fs.unlinkSync(out);
  fs.symlinkSync(path.join(at.folder, 'node_modules/left'), path.join(at.folder, 'node_modules/again'), 'junction');
  installed(at.folder, {});
  const way = path.join(at.top, 'way');
  fs.symlinkSync(at.folder, way, 'junction');
  at.stays(/no work folder of this project/, way);
  at.free();
});

test('a project inside it, the project itself, and a stranger\'s folder', () => {
  const at = shop();
  const inner = path.join(at.folder, 'node_modules/ours');
  installed(at.folder, { 'ours/package.json': '{}' });
  spawnSync('git', ['init', '-q'], { cwd: inner, env: at.env });
  at.stays(/another project lies in it: node_modules\/ours/);
  fs.rmSync(inner, { recursive: true });
  at.stays(/no work folder of this project/, at.root);
  const other = shop();
  at.stays(/no work folder of this project/, other.folder);
  // A folder whose .git file was pointed elsewhere is not the one Git means.
  fs.rmSync(path.join(at.folder, '.git')); // hidden on Windows, so not to be written over
  fs.writeFileSync(path.join(at.folder, '.git'), `gitdir: ${path.join(other.root, `.git/worktrees/${WORK}`)}\n`);
  at.stays(/no work folder of its own/);
});

test('version 5 keeps its own, until the project moved', () => {
  const at = shop();
  put(at.root, { '.aep/protocol.md': 'version 5' });
  at.stays(/version 5/);
  // The start names this folder as one to clear, so the look has to be ready for it.
  fs.renameSync(path.join(at.root, '.aep/protocol.md'), path.join(at.root, '.aep/protocol-5.md'));
  put(at.root, { [`.aep/efforts/${WORK}/spec.md`]: 'x' });
  assert.match(at.start('job'), /still here: \.aep\/worktrees\/euros-/);
  at.free();
  put(at.folder, { '.aep/protocol.md': 'version 5' });
  at.stays(/only here, or not surely made again: \.aep\/protocol\.md/);
});

test('another chat in it', () => {
  const at = shop();
  at.session({ cwd: path.join(at.folder, 'src') });
  at.stays(/"Another chat" works in it/);
  at.session();
  const record = path.join(at.env.CLAUDE_CONFIG_DIR, 'projects/shop/other.jsonl');
  const line = (more) => put(path.dirname(record), { 'other.jsonl': `${JSON.stringify({ timestamp: new Date().toISOString(), cwd: at.root, ...more })}\n` });
  line({ cwd: at.folder });
  at.stays(/worked in it in the last twelve hours/);
  line({ message: { content: [{ type: 'tool_use', name: 'Write', input: { file_path: path.join(at.folder, 'src/a.mjs') } }] } });
  at.stays(/worked in it/);
  line({ message: { content: [{ type: 'tool_use', name: 'Read', input: { file_path: path.join(at.folder, 'src/a.mjs') } }] } });
  at.free();
  line({ cwd: at.folder, timestamp: '2026-01-01T00:00:00Z' });
  at.free();
  fs.rmSync(path.join(at.env.CLAUDE_CONFIG_DIR, 'sessions'), { recursive: true });
  at.stays(/can't be seen/);
});

test('a program in it is named', async () => {
  const at = shop();
  const wait = 'setInterval(() => {}, 1000)';
  at.nextTo = path.join(at.root, '.aep/worktrees/other');
  fs.mkdirSync(at.nextTo);
  installed(at.folder, { 'left/serve.js': wait });
  for (const [args, how] of [[[path.join(at.folder, 'node_modules/left/serve.js')], { cwd: at.root }], ...(process.platform === 'linux' ? [[['-e', wait], { cwd: at.folder }]] : []), [[`.aep/worktrees/${WORK}/node_modules/left/serve.js`], { cwd: at.root }], [[path.join('..', WORK, 'node_modules/left/serve.js')], { cwd: at.nextTo }]]) {
    const one = spawn(process.execPath, args, { ...how, stdio: 'ignore' });
    await new Promise((done) => { one.once('spawn', done); });
    const gone = new Promise((done) => { one.once('exit', done); });
    try { at.stays(/a program may work in it.*: node/); assert.equal(one.exitCode, null); } finally { one.kill(); await gone; }
  }
  at.free();
});

test('nothing of the folder is run', () => {
  const at = shop();
  const mark = path.join(at.top, 'ran');
  const hook = path.join(at.root, '.git/hooks/reference-transaction');
  fs.mkdirSync(path.dirname(hook), { recursive: true });
  fs.writeFileSync(hook, `#!/bin/sh\necho x > "${mark.replaceAll('\\', '/')}"\n`, { mode: 0o755 });
  at.git('config', 'diff.external', `echo x > "${mark.replaceAll('\\', '/')}"`);
  fs.rmSync(mark, { force: true });
  at.free();
  assert.equal(fs.existsSync(mark), false);
});

test('at the start: little room is said, and enough is not', () => {
  const at = shop({ merged: false });
  assert.equal(at.start('job'), '');
  at.env.AEP_TEST_FREE = '80';
  assert.match(at.start('job'), /^Only 80 GB are free.*leftovers\.mjs.*shows what each work folder still holds/);
  assert.equal(at.start('job', { hook_event_name: 'SubagentStart' }), '');
  at.env.AEP_TEST_FREE = '30';
  put(at.root, { '.aep/jobs/euros.md': '# The total in euros\n' });
  assert.match(at.start('job', { source: 'startup' }), /Make no new work folder[\s\S]*Open jobs/);
  assert.ok(fs.statfsSync(os.tmpdir()).bsize > 0);
});

test('at the start: a work folder whose job is in main is named, a new one and an open one are not', () => {
  const at = shop({ merged: false });
  at.git('worktree', 'add', '-q', '-b', 'next', path.join(at.root, '.aep/worktrees/next'));
  assert.equal(at.start('job'), '');
  at.git('merge', '-q', '--no-ff', '-m', 'euros', 'euros');
  assert.match(at.start('job'), /still here: \.aep\/worktrees\/euros-\d+\. When your own work is done/);
  assert.match(shop().start('job'), /still here: \.aep\/worktrees\/euros-/); // squashed
});

test('at the start: AEP\'s own folders stay out of Git, once', () => {
  const at = toy(); all.push(at);
  const file = path.join(at.root, '.git/info/exclude');
  put(at.root, { '.aep/scratch/a.txt': 'x', '.aep/worktrees/b.txt': 'x', '.aep/me.local.md': 'x', '.aep/rules.md': 'x' });
  fs.writeFileSync(file, 'theirs.txt'); // no line end
  at.start('job'); at.start('job');
  assert.equal(fs.readFileSync(file, 'utf8'), 'theirs.txt\n.aep/scratch/\n.aep/worktrees/\n.aep/*.local.md\n');
  assert.equal(at.git('status', '--porcelain', '-uall'), '?? .aep/rules.md');
  // From a work folder it is the same file; where there is none, it is made.
  fs.rmSync(path.dirname(file), { recursive: true });
  const folder = path.join(at.root, '.aep/worktrees/one');
  at.git('worktree', 'add', '-q', folder);
  at.start('job', { cwd: folder });
  assert.match(fs.readFileSync(file, 'utf8'), /^\.aep\/scratch\//);
  // Something else than a plain file is left alone.
  fs.rmSync(file); fs.mkdirSync(file);
  at.start('job');
  assert.deepEqual(fs.readdirSync(file), []);
  const five = toy({ files: { '.aep/protocol.md': 'version 5' } }); all.push(five);
  five.start('job');
  assert.doesNotMatch(fs.readFileSync(path.join(five.root, '.git/info/exclude'), 'utf8'), /aep/);
});

test('the file of a chat that ends while it is looked at stops nothing', () => {
  const at = shop();
  // Its name is still listed, and nothing is behind it any more: just what a chat leaves that ends at that moment.
  const file = path.join(at.env.CLAUDE_CONFIG_DIR, 'sessions', 'gone.json');
  fs.symlinkSync(path.join(at.top, 'no-such-place'), file, 'junction');
  at.free();
  fs.rmSync(file);
  // One that is there and says nothing is no chat that is known to have ended.
  fs.writeFileSync(file, 'null'); at.stays(/a chat's own file can't be read: gone\.json/);
});
