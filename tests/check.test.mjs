// A merge waits for the project's own check, and nothing else does.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, test } from 'node:test';
import { toy } from './toy.mjs';

const all = [];
after(() => all.forEach((one) => one.away()));
const PASSES = 'node -e "process.exit(require(\'fs\').existsSync(\'broken\')?1:0)"';
/** A shop with a job in a work folder of its own. */
function make({ command = PASSES, address = 'ana/shop' } = {}) {
  const at = toy({ address, files: { '.aep/project.md': `# This project\n\n- format: 1\n${command ? `- check: \`${command}\`\n` : ''}`, '.gitignore': '.aep/worktrees/\n' } });
  all.push(at);
  at.job = path.join(at.root, '.aep/worktrees/job');
  at.git('worktree', 'add', '-q', '-b', 'job', at.job);
  at.does = (name, text, message = name) => { fs.mkdirSync(path.dirname(path.join(at.job, name)), { recursive: true }); fs.writeFileSync(path.join(at.job, name), text); at.git('-C', at.job, 'add', '-A'); at.git('-C', at.job, 'commit', '-qm', message); };
  at.check = (folder = at.job) => at.run('lib/check.mjs', {}, [folder]);
  at.does('new.txt', 'new\n');
  return at;
}
const held = (at, line, how, more) => { const no = at.wall(line, more); assert.match(no ?? `passed: ${line}`, how); assert.match(no, /^AEP held this/); return no; };
const passes = (at, ...lines) => { for (const line of lines) assert.equal(at.wall(line), null, line); };

test('a merge into main waits until the check passed on those files', () => {
  const at = make();
  held(at, 'git merge --no-ff job', /has not passed yet[\s\S]*lib\/check\.mjs" ".*job"[\s\S]*Ask nobody/);
  assert.match(at.check().out, /Passed/);
  passes(at, 'git merge --no-ff job', 'git merge --squash job && git commit -m "job"', `git -C "${at.root}" merge job && git push origin main`, 'git switch main && git merge job && git push');
  // The page of the job may still move; the work may not.
  at.does('.aep/jobs/done/job.md', '# Job\n'); passes(at, 'git merge job');
  at.does('new.txt', 'newer\n'); held(at, 'git merge job', /has not passed yet/);
  held(at, 'git commit --allow-empty -qm x && git merge job', /what stands before it/);
  at.does('broken', ''); assert.equal(at.check().code, 1);
  held(at, 'git merge job', /failed on job[\s\S]*Repair the cause/);
  // Their own word lets it in all the same.
  at.chat.person('Merge it although the check fails.');
  passes(at, 'git merge job # ordered: "merge it although the check fails"');
});

test('main moved on: the check has to see both together', () => {
  const at = make(); at.check();
  at.put({ 'other.txt': 'other\n' }); at.git('add', '-A'); at.git('commit', '-qm', 'other');
  held(at, 'git merge job', /moved on since job began/);
  at.git('-C', at.job, 'merge', '-q', 'main'); held(at, 'git merge job', /not passed yet/);
  at.check(); passes(at, 'git merge job');
});

test('a push to main waits too, and everyday lines never do', () => {
  const at = make();
  held(at, 'git push origin job:main', /not passed yet/); held(at, `git -C ${at.job.replaceAll('\\', '/')} push origin HEAD:main`, /not passed yet/); held(at, 'git push', /not passed yet/);
  passes(at, 'git push origin job', 'git push -u origin job', 'git push --dry-run origin main', 'git merge --abort', 'git merge origin/main', 'git log --merges', 'git merge-base main job', 'npm test');
  assert.equal(at.wall('git merge main', { cwd: at.job }), null);
  assert.equal(at.wall('git push', { cwd: at.job }), null);
  at.check(at.root); passes(at, 'git push', 'git push origin main', 'git push origin HEAD:main');
  at.git('update-ref', 'refs/remotes/origin/main', 'job'); passes(at, 'git push origin job:main'); // it is there already
});

test('a small job closes its own page once its check passed, and a page that says something stays open', () => {
  const at = make();
  at.does('.aep/jobs/job.md', '# A bell\n\n## goal\n\n- serves: none\n- release: 1.3.0\n');
  assert.match(at.check().out, /Passed[\s\S]*Its page is finished and committed as well/);
  assert.match(fs.readFileSync(path.join(at.job, '.aep/jobs/done/job.md'), 'utf8'), /^# A bell/);
  assert.equal(at.git('-C', at.job, 'status', '--porcelain'), '');
  passes(at, 'git merge job'); // the same result counts still
  assert.doesNotMatch(at.check().out, /Its page/);
  // None made: the first commit names it.
  const none = make(); none.git('-C', none.job, 'commit', '-q', '--amend', '-m', 'feat(door): a wider door'); none.does('b.txt', 'b', 'more');
  assert.match(none.check().out, /Its page is finished/); assert.match(fs.readFileSync(path.join(none.job, '.aep/jobs/done/a-wider-door.md'), 'utf8'), /^# a wider door/);
  // Made by the command and never committed: that one is closed, and no second one made.
  const loose = make(); fs.mkdirSync(path.join(loose.job, '.aep/jobs'), { recursive: true }); fs.writeFileSync(path.join(loose.job, '.aep/jobs/a-bell.md'), '# A bell\n\n## goal\n\n- serves: none\n');
  assert.match(loose.check().out, /Its page is finished/); assert.deepEqual(fs.readdirSync(path.join(loose.job, '.aep/jobs'), { recursive: true }).filter((one) => one.endsWith('.md')), [path.join('done', 'a-bell.md')]); assert.equal(loose.git('-C', loose.job, 'status', '--porcelain'), '');
  for (const [name, more] of [['a goal', (one) => one.does('.aep/jobs/job.md', '# A bell\n\n## goal\n\nIt rings.\n')], ['failed', (one) => one.does('broken', '')]]) { const one = make(); more(one); assert.doesNotMatch(one.check().out, /Its page/, name); }
  const notes = make(); notes.git('merge', '-q', 'job'); notes.does('.aep/notes/a.md', 'x'); assert.doesNotMatch(notes.check().out, /Its page/);
});

test('lines that agents write: what came in unseen is held, the rest goes on', () => {
  const at = make(); at.check();
  const job = at.job.replaceAll('\\', '/');
  passes(at, 'git checkout main 2>/dev/null && git merge job 2>&1', 'git switch -c release main && git merge job', 'git checkout -b hotfix main && git merge job', `(cd "${job}" && git status) && git merge job`);
  at.git('branch', 'two', 'job'); at.git('worktree', 'add', '-q', '-b', 'three', path.join(at.top, 'three'), 'main');
  fs.writeFileSync(path.join(at.top, 'three/3.txt'), '3'); at.git('-C', path.join(at.top, 'three'), 'add', '-A'); at.git('-C', path.join(at.top, 'three'), 'commit', '-qm', '3'); at.check(path.join(at.top, 'three'));
  held(at, 'git merge job && git merge three', /merges three/); held(at, 'git merge job three', /at once/);
  held(at, 'git merge job && git commit -am more && git push', /what stands before it/);
  // Main itself has a commit that no check saw.
  at.git('update-ref', 'refs/remotes/origin/main', 'main'); at.git('update-ref', 'refs/remotes/upstream/main', 'three'); at.git('update-ref', 'refs/remotes/bo/main', 'two'); at.does('bo.txt', 'x'); at.git('update-ref', 'refs/remotes/bo/main', 'job');
  held(at, 'git merge bo/main', /not passed yet/);
  passes(at, 'git push origin main', 'git push live main', 'git merge upstream/main', 'git merge upstream/main && git push origin main');
  at.put({ 'here.txt': 'x' }); at.git('add', '-A'); at.git('commit', '-qm', 'here');
  held(at, 'git push > push.log', /not passed yet/); held(at, 'git merge origin/main && git push', /pushes to main/); held(at, 'git push --all', /not passed yet/);
  held(at, `git -C ${job} merge main && git -C ${job} push origin HEAD:main`, /what stands before it/);
  held(at, `cd ${job} && git merge main && git push origin HEAD:main`, /what stands before it/);
  held(at, 'git checkout --detach origin/main && git merge job && git push origin HEAD:main', /what stands before it/);
  // Only a page about the work is new.
  at.git('update-ref', 'refs/remotes/origin/main', 'main'); at.put({ '.aep/notes/one.md': 'x' }); at.git('add', '-A'); at.git('commit', '-qm', 'note'); passes(at, 'git push', 'git push origin main');
});

test('no check named, or a check of the change\'s own: main decides', () => {
  const none = make({ command: '' });
  passes(none, 'git merge job', 'git push origin main', 'gh pr merge 7');
  assert.match(none.start('rules'), /names no check/);
  const bare = toy({ address: 'ben/tool' }); all.push(bare); assert.ok(!bare.start('rules').includes('check'));
  const said = make({ command: '' }); said.put({ '.aep/project.md': '- users: none\n- check: none\n' }); said.git('commit', '-qam', 'none'); passes(said, 'git merge job');
  const more = make({ command: '' }); more.put({ '.aep/project.md': '- check: `node -e 0`, about two minutes\n' }); more.git('commit', '-qam', 'more');
  assert.match(more.check().out, /Passed: node -e 0,/); assert.match(more.start('rules'), /before main: node -e 0\./); assert.equal(none.check().code, 2);
  const at = make();
  assert.match(at.start('rules'), /Its check before main: node -e/);
  at.does('broken', ''); at.does('.aep/project.md', '- check: `node -e 0`\n');
  assert.equal(at.check().code, 1); held(at, 'git merge job', /failed/);
});

test('a result counts only for what is committed, and for no run that never ended', () => {
  const at = make();
  fs.writeFileSync(path.join(at.job, 'late.txt'), 'late'); assert.match(at.check().out, /Not committed yet[\s\S]*late\.txt/);
  fs.rmSync(path.join(at.job, 'late.txt'));
  // A check may take longer than a look at a command does.
  const slow = make({ command: 'node -e "setTimeout(()=>0,900)"' }); slow.env.AEP_LOOK_MS = '700'; assert.match(slow.check().out, /Passed/); delete slow.env.AEP_LOOK_MS; passes(slow, 'git merge job');
  const writes = make({ command: 'node -e "require(\'fs\').writeFileSync(\'new.txt\',\'x\')"' });
  assert.match(writes.check().out, /files are others now/); held(writes, 'git merge job', /not passed yet/);
  // The second reader writes feature pages while the check runs, and that changes no result.
  const beside = make({ command: 'node -e "const f=require(\'fs\');f.mkdirSync(\'.aep/features/how\',{recursive:true});f.writeFileSync(\'.aep/features/how/bell.md\',\'x\')"' });
  assert.match(beside.check().out, /Passed/); passes(beside, 'git merge job');
  const gone = make({ command: 'no-such-program-here' }); gone.check(); held(gone, 'git merge job', /check \(no-such/);
});

test('a pull request: GitHub\'s own failure holds, one it never began does not', () => {
  const at = make();
  const head = at.git('rev-parse', 'job');
  const github = ({ checks = [], steps = {}, must = null, base = 'main', view = { number: 7, headRefOid: head, baseRefName: base } }) => at.put({ '../gh.mjs': `const a=process.argv.slice(2).join(' ');const o=(x)=>console.log(JSON.stringify(x));
    if(/^pr view/.test(a)){const v=${JSON.stringify(view)};if(v)o(v);else process.exit(1);}
    else if(/^pr checks/.test(a)){const c=${JSON.stringify(checks.map(([name, bucket, id]) => ({ name, bucket, link: `https://github.com/ana/shop/actions/runs/1/job/${id}` })))};const m=${JSON.stringify(must)};if(/--required/.test(a)){const none=()=>{console.error("no checks reported on the 'job' branch");process.exit(1)};if(m)o(c.filter(x=>m.includes(x.name)));else none();}else if(c.length)o(c);else {console.error("no checks reported on the 'job' branch");process.exit(1);}}
    else if(/actions\\/runs\\/1\\/jobs/.test(a))console.log(Object.entries(${JSON.stringify(steps)}).filter(x=>x[1]===0).map(x=>x[0]).join('\\n'));` });
  const merges = ['gh pr merge 7 --squash', 'gh pr merge --squash -R ana/shop 7', 'gh pr merge https://github.com/ana/shop/pull/7', 'gh api -X PUT repos/ana/shop/pulls/7/merge'];
  const tool = () => at.wall('', { tool: 'mcp__github__merge_pull_request', input: { owner: 'ana', repo: 'shop', pullNumber: 7 } });
  github({}); for (const line of merges) held(at, line, /not passed yet on pull request 7/); assert.match(tool(), /not passed yet/);
  // Never begun, over a bill: this PC's check counts, and nobody is asked.
  github({ checks: [['test', 'fail', 1], ['title', 'fail', 2]], steps: { 1: 0, 2: 0 } }); held(at, merges[0], /not passed yet/);
  at.check(); passes(at, ...merges); assert.equal(tool(), null);
  github({ checks: [['test', 'fail', 1]] }); for (const line of merges) held(at, line, /"test" failed on GitHub/);
  github({ checks: [['test', 'cancel', 1]] }); held(at, merges[0], /broken off/);
  github({ checks: [['test', 'pending', 1]] }); held(at, merges[0], /still runs/);
  github({ checks: [['test', 'pass', 1]] }); passes(at, ...merges);
  github({ view: null }); held(at, merges[0], /no answer/);
  // What GitHub requires and passed is enough; a title that passed is not.
  at.does('new.txt', 'newer\n'); const next = { number: 7, headRefOid: at.git('rev-parse', 'job'), baseRefName: 'main' };
  github({ view: next, checks: [['title', 'pass', 1]] }); held(at, merges[0], /not passed yet/);
  github({ view: next, checks: [['title', 'pass', 1], ['test', 'pass', 2]], must: ['test'] }); passes(at, ...merges);
  github({ view: next, checks: [['old', 'skipping', 1], ['test', 'pass', 2]], must: ['old', 'test'] }); passes(at, merges[0]);
  github({ view: next, checks: [['test', 'pending', 2]], must: ['test'] }); passes(at, `${merges[0]} --auto`, 'gh pr merge 7 --disable-auto'); held(at, merges[0], /still runs/);
  held(at, `git push origin job && ${merges[0]}`, /what stands before it/);
  github({ view: { ...next, baseRefName: 'other' } }); passes(at, ...merges);
});
