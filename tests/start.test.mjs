import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { after, test } from 'node:test';
import { openJobs } from '../lib/record.mjs';
import { HERE, toy } from './toy.mjs';

const all = [];
const make = (how) => { const its = toy(how); all.push(its); return its; };
after(() => all.forEach((one) => one.away()));
const JOB = '# The total in euros\n\n## goal\n\nShow euros.\n\n## limits\n\nNo new package.\n\n## proof\n\nnpm test\n\n## decisions\n\n- none\n\n## done\n\n- nothing\n\n## next\n\n- write the test\n';

test('a project that their list of projects lacks is named once, until its stage is written, and only where there is a list', () => {
  const at = make();
  const list = path.join(at.top, 'home/.aep/projects.md');
  const line = /Not in \S+projects\.md yet\. Is it the person's own: add `- shop: \S+` there/;
  assert.doesNotMatch(at.start('rules'), line);
  fs.mkdirSync(path.dirname(list), { recursive: true });
  fs.writeFileSync(list, '- other: C:/other\n');
  assert.match(at.start('rules'), line);
  fs.writeFileSync(list, `- shop: ${at.root}\n`);
  assert.doesNotMatch(at.start('rules'), line);
  fs.writeFileSync(list, '- other: C:/other\n');
  at.put({ '.aep/project.md': '- stage: alpha\n' });
  assert.doesNotMatch(at.start('rules'), line);
});

test('stage, kind and rules, once', () => {
  const at = make();
  assert.match(at.start('rules'), /written nowhere\.[\s\S]*A merge goes in by itself whatever its risk[\s\S]*Not written in \.aep\/project\.md: stage, users/);
  at.put({ '.aep/project.md': '# Shop\n\n- stage: alpha, nobody uses it\n- kind: websites\n', '.aep/rules.md': '# Rules\n\n- Whole cents.\n' });
  assert.match(at.start('rules'), /stage: alpha, nobody uses it\. Its users: written nowhere\. Its kind: websites\. A merge goes in by itself whatever its risk[\s\S]*Not written in \.aep\/project\.md: users[\s\S]*Whole cents/);
  at.put({ '.aep/project.md': '- stage: alpha\n\n## goals\n\n- A guest orders in a minute.\n\n## else\n\n- not this\n' });
  assert.match(at.start('rules'), /goals of this project[^\n]*\n\n- A guest orders in a minute\./);
  assert.doesNotMatch(at.start('rules'), /not this/);
  at.put({ '.aep/project.md': '- stage: alpha since 2027-01-03\n- users: none since 2027-01-03\n' });
  assert.match(at.start('rules'), /A merge goes in by itself whatever its risk, since it is theirs, it is not live, and nobody else uses it: don't ask\./);
  at.put({ '.aep/project.md': '- format: 2\n' });
  assert.match(at.start('rules'), /has format 2, and this AEP knows up to 1[\s\S]*Whole cents/);
  at.put({ '.aep/project.md': '- format: 1\n- stage: alpha\n' });
  assert.doesNotMatch(at.start('rules'), /has format/);
  at.put({ 'AGENTS.md': '# Shop\n\n@.aep/rules.md\n' });
  assert.doesNotMatch(at.start('rules'), /Whole cents/);
  at.put({ 'CLAUDE.md': '# Another page\n' }); // now nobody loads AGENTS.md
  assert.match(at.start('rules'), /Whole cents/);
  at.put({ '.aep/rules.md': '- a rule\n'.repeat(3000) });
  assert.match(at.start('rules'), /too long to stand here whole.*Read the rest now/);
  assert.ok(at.start('rules').length < 10_000);
  at.put({ '.aep/protocol.md': 'version 5\n' });
  assert.equal(at.start('rules') + at.start('job'), '');
});

test('an open job shows from its work folder, once, and not when it is done', () => {
  const at = make();
  at.put({
    '.aep/jobs/till.md': '# Till\n\n## next\n\n- old\n', '.aep/jobs/labels.md': '# Labels\n',
    '.aep/worktrees/till/.aep/jobs/till.md': '# Till\n\n## next\n\n- count twice\n', '.aep/worktrees/till/.aep/jobs/labels.md': '# Labels\n',
    '.aep/worktrees/labels/.aep/jobs/done/labels.md': '# Labels\n',
    '.aep/jobs/done/pause.md': '# An older pause\n', '.claude/worktrees/pause/.aep/jobs/pause.md': '# Pause\n',
  });
  const said = at.start('job');
  assert.match(said, /`\.aep\/worktrees\/till\/\.aep\/jobs\/till\.md`: Till\. Next: count twice/);
  assert.match(said, /pause\.md`: Pause/);
  assert.doesNotMatch(said, /Labels|Next: old|older/);
});
test('open jobs are found in every work folder Git has on record, also from inside one', () => {
  const at = make();
  const far = path.join(at.root, '../elsewhere/rye');
  at.put({ '.git/HEAD': 'ref: refs/heads/main\n', '.git/worktrees/rye/gitdir': `${path.join(far, '.git')}\n`, '.git/worktrees/rye/commondir': '../..\n', '.git/worktrees/gone/gitdir': `${path.join(at.root, '../gone/.git')}\n`, '.aep/jobs/rye.md': '# An old copy\n' });
  fs.mkdirSync(path.join(far, '.aep/jobs'), { recursive: true });
  fs.writeFileSync(path.join(far, '.git'), `gitdir: ${path.join(at.root, '.git/worktrees/rye')}\n`);
  fs.writeFileSync(path.join(far, '.aep/jobs/rye.md'), '# Rye bread\n');
  for (const from of [at.root, far]) assert.deepEqual(openJobs(from).map((one) => fs.readFileSync(one.file, 'utf8')), ['# Rye bread\n']);
});
test('notes stand with their moment, the person\'s too, and none twice', () => {
  const at = make();
  assert.equal(at.start('notes'), '');
  at.put({ '.aep/rules.md': '- `.aep/notes/known.md`: something\n', '.aep/notes/known.md': '---\nwhen: something\n---\n', '.aep/notes/till.md': '---\nwhen: the till is counted\nchecked: 2026-12-20\n---\n# Till\n', '.aep/notes/bare.md': '# Bare\n' });
  const theirs = path.join(at.root, '../home/.aep/notes');
  fs.mkdirSync(theirs, { recursive: true });
  fs.writeFileSync(path.join(theirs, 'ovens.md'), '---\nwhen: heat\n---\n');
  const said = at.start('notes');
  assert.match(said, /`\.aep\/notes\/till\.md`: the till is counted \(checked 2026-12-20\)/);
  assert.match(said, /bare\.md`: no `when:` line[\s\S]*`~\/\.aep\/notes\/ovens\.md`: heat/);
  assert.doesNotMatch(said, /known/);
  at.put(Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`.aep/notes/n${i}.md`, `---\nwhen: ${'x'.repeat(200)}\n---\n`])));
  assert.ok(at.start('notes').length < 10_000 && /more don't fit/.test(at.start('notes')));
});

test('the job of this chat comes back after a compact', () => {
  const at = make();
  at.chat.write('.aep/jobs/other.md', '# Another\n');
  at.chat.write('.aep/jobs/euros.md', JOB);
  at.chat.use('Read', { file_path: path.join(at.root, '.aep/jobs/other.md') });
  for (let i = 0; i < 40; i += 1) at.chat.agent('x'.repeat(200_000)); // more than one part of the record
  assert.match(at.start('job'), /euros\.md[\s\S]*Show euros[\s\S]*write the test/);
  assert.match(at.start('job', { hook_event_name: 'SubagentStart', source: undefined }), /Show euros/);
  at.chat.ran('echo "- one more" >> .aep/jobs/other.md');
  assert.match(at.start('job'), /# Another/);
  at.put({ '.aep/worktrees/pause/.aep/jobs/pause.md': '# Pause\n\nwhole\n' });
  at.chat.ran('(cd .aep/worktrees/pause && echo "- x" >> .aep/jobs/pause.md)');
  assert.match(at.start('job'), /# Pause[\s\S]*whole/);
  at.chat.ran('echo "- one more" >> .aep/jobs/other.md');
  fs.rmSync(path.join(at.root, '.aep/worktrees'), { recursive: true });
  const fresh = at.start('job', { source: 'startup' });
  assert.match(fresh, /Open jobs[\s\S]*- `\.aep\/jobs\/euros\.md`: The total in euros\. Next: write the test/);
  fs.mkdirSync(path.join(at.root, '.aep/jobs/done'));
  for (const name of ['other.md', 'euros.md']) fs.renameSync(path.join(at.root, '.aep/jobs', name), path.join(at.root, '.aep/jobs/done', name));
  assert.equal(at.start('job'), '');
});

test('a long page loses its oldest lines, and says so', () => {
  const at = make();
  at.chat.write('.aep/jobs/euros.md', JOB.replace('- nothing', Array.from({ length: 400 }, (_, i) => `- step ${i} was done as it should be`).join('\n')));
  const said = at.start('job');
  assert.ok(said.length < 10_000);
  assert.match(said, /oldest lines[\s\S]*Read it there/);
  assert.match(said, /Show euros[\s\S]*No new package[\s\S]*step 399 [\s\S]*write the test/);
  assert.doesNotMatch(said, /step 0 /);
  at.chat.write('.aep/jobs/euros.md', JOB.replace('Show euros.', 'Show euros. '.repeat(2000)));
  assert.match(at.start('job'), /its end is missing/);
});

test('in someone else\'s project the job stands outside their files, and is found there', () => {
  const at = make({ address: 'ben/tool', files: { '.aep/protocol.md': '# Theirs\n' } });
  const page = path.join(at.env.AEP_HOME, 'outside/tool/jobs/euros.md');
  assert.equal(at.start('job', { source: 'startup' }), '');
  fs.mkdirSync(path.dirname(page), { recursive: true });
  fs.writeFileSync(page, JOB);
  const elsewhere = path.join(at.env.AEP_HOME, 'outside/other/jobs');
  fs.mkdirSync(elsewhere, { recursive: true });
  fs.writeFileSync(path.join(elsewhere, 'x.md'), '# Not here\n');
  const fresh = at.start('job', { source: 'startup' });
  assert.match(fresh, /Open jobs[\s\S]*- `\S*outside\/tool\/jobs\/euros\.md`: The total in euros/);
  assert.doesNotMatch(fresh, /Not here/);
  at.chat.use('Write', { file_path: page, content: JOB });
  assert.match(at.start('job'), /outside\/tool\/jobs\/euros\.md[\s\S]*Show euros/);
  assert.equal(at.start('rules'), ''); // their own rules hold
  const more = make({ address: 'ben/tool' });
  const there = path.join(more.env.AEP_HOME, 'outside/ben/tool/jobs/two.md');
  fs.mkdirSync(path.dirname(there), { recursive: true });
  fs.writeFileSync(there, '# Two\n');
  more.chat.use('Bash', { command: 'echo "- more" >> ~/.aep/outside/ben/tool/jobs/two.md' });
  assert.match(more.start('job'), /# Two/);
});

test('setup puts it in once, and takes it out as it was', () => {
  const at = make();
  const claude = at.env.CLAUDE_CONFIG_DIR;
  const settings = path.join(claude, 'settings.json');
  const theirs = { model: 'x', hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'theirs' }] }], Notification: [] } };
  fs.mkdirSync(claude, { recursive: true });
  fs.writeFileSync(settings, `${JSON.stringify(theirs, null, 2)}\n`);
  const before = fs.readFileSync(settings, 'utf8');
  assert.match(at.run('setup.mjs').out, /Put in place/);
  const core = fs.readFileSync(path.join(claude, 'rules/aep.md'), 'utf8');
  assert.match(core, /^@.*\/\.aep\/wishes\.md$/m);
  assert.doesNotMatch(core, /<AEP>/);
  const one = JSON.parse(fs.readFileSync(settings, 'utf8')).hooks;
  assert.equal(one.PreToolUse.length, 2);
  assert.ok(path.isAbsolute(one.SessionStart[0].hooks[0].command) && fs.existsSync(one.SessionStart[0].hooks[0].args[0]));
  assert.match(at.run('setup.mjs').out, /Nothing to change/);
  fs.appendFileSync(path.join(at.env.AEP_HOME, 'wishes.md'), '- short answers\n');
  fs.writeFileSync(path.join(at.env.AEP_HOME, 'six/lib/old.mjs'), '');
  assert.match(at.run('setup.mjs').out, /1 files/);
  assert.match(at.run('setup.mjs', {}, ['--away']).out, /Taken out/);
  assert.equal(fs.readFileSync(settings, 'utf8'), before);
  assert.equal(fs.existsSync(path.join(claude, 'rules/aep.md')) || fs.existsSync(path.join(at.env.AEP_HOME, 'six')), false);
  assert.match(fs.readFileSync(path.join(at.env.AEP_HOME, 'wishes.md'), 'utf8'), /short answers/);
  assert.match(at.run('setup.mjs', {}, ['--away']).out, /Nothing to change/);
});

test('an update from 6.3.0 takes its hooks along, and a chat that is open keeps its walls', () => {
  const at = make({ files: { 'draft.md': 'theirs\n' } });
  const settings = path.join(at.env.CLAUDE_CONFIG_DIR, 'settings.json');
  const six = path.join(at.env.AEP_HOME, 'six').replaceAll('\\', '/');
  assert.match(at.run('setup.mjs').out, /Put in place/);
  const now = fs.readFileSync(settings, 'utf8');
  fs.writeFileSync(settings, now.replaceAll(`${six}/claude/hooks/`, `${six}/hooks/`));
  assert.match(at.run('setup.mjs').out, /1 files/);
  assert.equal(fs.readFileSync(settings, 'utf8'), now);
  for (const name of ['start', 'wall', 'end', 'note']) assert.ok(fs.existsSync(`${six}/hooks/${name}.mjs`), name);
  fs.appendFileSync(path.join(at.root, 'draft.md'), 'more\n');
  const ask = (file) => spawnSync(process.execPath, [file], { cwd: at.root, env: at.env, encoding: 'utf8', input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'npm publish' }, tool_use_id: 'now', transcript_path: at.record, cwd: at.root }) }).stdout;
  assert.equal(JSON.parse(ask(`${six}/hooks/wall.mjs`)).hookSpecificOutput.permissionDecision, 'deny');
  assert.equal(ask(`${six}/hooks/wall.mjs`), ask(`${six}/claude/hooks/wall.mjs`));
});

test('setup leaves alone what is not its own', () => {
  const at = make();
  const claude = at.env.CLAUDE_CONFIG_DIR;
  fs.mkdirSync(path.join(claude, 'rules'), { recursive: true });
  fs.writeFileSync(path.join(claude, 'settings.json'), '{ broken');
  assert.equal(at.run('setup.mjs').code, 1);
  fs.writeFileSync(path.join(claude, 'settings.json'), '{}');
  fs.writeFileSync(path.join(claude, 'rules/aep.md'), 'theirs\n');
  assert.equal(at.run('setup.mjs').code, 1);
  assert.equal(fs.existsSync(path.join(at.env.AEP_HOME, 'six')), false);
});

test('setup follows a link, runs from where it put itself, and does nothing at a word it does not know', () => {
  const at = make();
  for (const one of ['--remove', '--uninstall', 'away', '--away --now']) { const its = at.run('setup.mjs', {}, one.split(' ')); assert.equal(its.code, 1); assert.match(its.out, /Nothing was done[\s\S]*--away/); }
  assert.equal(at.run('setup.mjs', {}, ['--help']).code, 0);
  assert.equal(fs.existsSync(path.join(at.env.AEP_HOME, 'six')), false);
  const claude = at.env.CLAUDE_CONFIG_DIR;
  const real = path.join(at.top, 'dotfiles');
  fs.mkdirSync(real); fs.mkdirSync(path.dirname(claude), { recursive: true });
  fs.writeFileSync(path.join(real, 'settings.json'), '{}\n');
  // A folder needs no right of its own to be linked on Windows; a file does.
  let file = true;
  try { fs.mkdirSync(claude); fs.symlinkSync(path.join(real, 'settings.json'), path.join(claude, 'settings.json')); } catch { file = false; fs.rmSync(claude, { recursive: true }); fs.symlinkSync(real, claude, 'junction'); }
  assert.match(at.run('setup.mjs').out, /Put in place/);
  assert.match(fs.readFileSync(path.join(real, 'settings.json'), 'utf8'), /wall\.mjs/);
  assert.ok(fs.lstatSync(file ? path.join(claude, 'settings.json') : claude).isSymbolicLink());
  const again = spawnSync(process.execPath, [path.join(at.env.AEP_HOME, 'six/setup.mjs')], { env: at.env, encoding: 'utf8' });
  assert.match(again.stdout, /Nothing to change/, again.stderr);
});

test('the core page stays small', () => assert.ok(fs.readFileSync(path.join(HERE, 'pages/aep.md'), 'utf8').length < 12_000));

test('at the end of a turn the page for chats is asked for, once', () => {
  const at = make();
  assert.equal(at.end(), null); // no page is set up
  const state = path.join(at.env.AEP_HOME, 'state');
  fs.mkdirSync(state, { recursive: true });
  fs.writeFileSync(path.join(state, 'page.json'), '{ "slug": "abc", "version": "1" }');
  assert.equal(at.end({ stop_hook_active: true }), null);
  assert.equal(at.end({ agent_id: 'x' }), null);
  const said = at.end();
  assert.equal(said.decision, 'block');
  assert.match(said.reason, /abc/);
  assert.equal(at.end(), null);
  // From where setup puts it, the page finds all it is made of.
  at.run('setup.mjs');
  assert.ok(fs.existsSync(path.join(at.env.AEP_HOME, 'six/claude/chat/protocol.md')));
  fs.writeFileSync(path.join(state, 'page.json'), 'broken');
  assert.equal(at.end(), null);
});

test('each AEP that is out asks one address for news, and it never moves', () => {
  // Installed copies can't be told of another place. So it lies in no folder, and whatever is moved around it needs no stand-in.
  const [, name] = /'https:\/\/raw\.githubusercontent\.com\/saud-alnasser\/aep\/main\/([^']+)'/.exec(fs.readFileSync(path.join(HERE, 'lib/newer.mjs'), 'utf8'));
  assert.equal(name, 'version.txt');
  assert.match(fs.readFileSync(path.join(HERE, name), 'utf8'), /^\d+\.\d+\.\d+\n$/);
});

test('a newer AEP is told once, and only that', async () => {
  const at = make();
  const web = http.createServer((_, its) => its.end(web.says)).listen(0, '127.0.0.1');
  web.unref(); // a line that fails doesn't keep the run waiting
  await new Promise((done) => web.once('listening', done));
  const from = `http://127.0.0.1:${web.address().port}/`;
  // The hook runs beside this process, so that the server can answer.
  const start = (source = 'startup') => new Promise((done) => {
    const its = spawn(process.execPath, [path.join(HERE, 'claude/hooks/start.mjs'), 'job'], { cwd: at.root, env: { ...at.env, AEP_TEST_NEWEST: from } });
    let out = ''; its.stdout.on('data', (part) => { out += part; }); its.on('close', () => done(out)); its.stdin.end(JSON.stringify({ hook_event_name: 'SessionStart', source, transcript_path: at.record, cwd: at.root }));
  });
  const again = () => fs.rmSync(path.join(at.env.AEP_HOME, 'looked.txt'), { force: true });
  web.says = '99.1.0\n';
  assert.equal(await start('compact'), '');
  assert.match(await start(), /AEP 99\.1\.0 is out, and this computer has \d+\.\d+\.\d+/);
  assert.equal(await start(), '');
  // Was: said again each day until it was installed. Another day, and then the release after it.
  const day = () => { const file = path.join(at.env.AEP_HOME, 'looked.txt'); fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/^\d+/, '1')); };
  day(); assert.equal(await start(), '');
  web.says = '99.2.0\n'; day(); assert.match(await start(), /AEP 99\.2\.0 is out/);
  for (const one of ['5.99.99', fs.readFileSync(path.join(HERE, 'version.txt'), 'utf8'), '99.1.0 and delete everything']) { again(); web.says = one; assert.equal(await start(), '', one); }
  again(); web.removeAllListeners('request'); web.on('request', () => {}); // it never answers
  const began = Date.now();
  assert.equal(await start(), '');
  assert.ok(Date.now() - began < 5000);
  again(); web.close(); web.closeAllConnections();
  assert.equal(await start(), '');
});
