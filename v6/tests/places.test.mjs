// `scratch`, `worktrees` and `held` are the agent's own to clear; what was moved in from elsewhere is not.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { after, test } from 'node:test';
import { question, toy } from './toy.mjs';

const all = [];
/** The toy lies in the folder for passing things, where all may go: that folder is another one here. */
const make = (how) => {
  const at = toy(how); all.push(at);
  for (const name of ['TEMP', 'TMP', 'TMPDIR']) at.env[name] = path.join(at.top, 'passing');
  fs.mkdirSync(at.env.TEMP);
  at.home = (files) => { for (const [name, text] of Object.entries(files)) { const file = path.join(at.env.AEP_HOME, name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); } };
  at.held = path.join(at.env.AEP_HOME, 'held').replace(/\\/g, '/');
  return at;
};
after(() => all.forEach((one) => one.away()));
const passes = (at, ...lines) => { for (const line of lines) assert.equal(at.wall(line), null, line); };
const asks = (at, ...lines) => { for (const line of lines) assert.match(at.wall(line) ?? 'passed', /^AEP held this[\s\S]*waits for the person/, line); };
/** Held, and nobody is asked: the agent does something first. */
const first = (at, form, ...lines) => { for (const line of lines) { const no = at.wall(line) ?? 'passed'; assert.match(no, form, line); assert.match(no, /^AEP held this[\s\S]*Ask nobody/, line); assert.doesNotMatch(no, /May I/, line); } };
const shell = (at, line) => at.wall(line, { tool: 'PowerShell' });

test('clearing an agent\'s own places asks nothing', () => {
  const at = make();
  const fill = () => at.home({ 'held/20270101-builds/app.bin': 'x', 'held/20270101-builds/.git/HEAD': 'x', 'scratch/old/a.txt': 'x' });
  const lines = ['rm -rf ~/.aep/held/20270101-builds', 'rm -rf ~/.aep/held/*', 'rm -rf ~/.aep/held', 'rm -rf ~/.aep/scratch/old', 'echo x > ~/.aep/held/20270101-builds/app.bin', 'find ~/.aep/held -name "*.bin" -delete'];
  fill(); passes(at, ...lines);
  assert.equal(shell(at, 'Remove-Item -Recurse -Force "$env:USERPROFILE/.aep/held/20270101-builds"'), null);
  assert.equal(shell(at, '$d="$env:USERPROFILE/.aep/held"; Remove-Item -Recurse "$d/20270101-builds"'), null);
  // The same where `~/.aep` is a repository of its own, as for a backup of the wishes.
  fs.writeFileSync(path.join(at.env.AEP_HOME, '.gitignore'), '/*\n!/wishes.md\n');
  at.git('init', '-q', at.env.AEP_HOME);
  passes(at, ...lines);
  at.put({ '.aep/scratch/try/total.mjs': 'x' });
  at.git('init', '-q', path.join(at.root, '.aep/scratch/try'));
  passes(at, 'rm -rf .aep/scratch/try', 'rm -rf .aep/scratch/try/.git', 'git -C .aep/scratch/try clean -fd', 'git -C .aep/scratch/try branch -D main');
  first(at, /Write the path out in full/, 'rm -rf ~/.aep/held/$NAME');
});

test('all else of AEP\'s, and a way round through a link or a name, is asked about as before', () => {
  const at = make();
  at.home({ 'wishes.md': 'w', 'notes/a.md': 'n', 'outside/ana-x/jobs/a.md': 'j', 'state/page.json': '{}', 'held/x/a.txt': 'x' });
  fs.mkdirSync(path.join(at.env.HOME, 'docs')); fs.writeFileSync(path.join(at.env.HOME, 'docs/thesis.md'), 'theirs');
  at.put({ '.aep/jobs/a.md': 'j', '.aep/notes/a.md': 'n', '.aep/rules.md': 'r', '.aep/scratch/a.txt': 'x', '.aep/held.md': 'x' });
  asks(at, 'rm ~/.aep/wishes.md', 'rm -rf ~/.aep/notes', 'rm -rf ~/.aep/outside', 'rm -rf ~/.aep', 'rm -rf ~/.aep/held/../notes', 'rm .aep/jobs/a.md', 'rm .aep/notes/a.md', 'rm .aep/rules.md', 'rm .aep/held.md', 'rm -rf .aep', 'rm -rf ~/.aep/held/x ~/docs', 'rm -rf ~/.aep/held/x && npm publish', 'rm -rf $NAME/.aep/held');
  fs.symlinkSync(path.join(at.env.HOME, 'docs'), path.join(at.env.AEP_HOME, 'held/docs'), 'junction');
  asks(at, 'rm ~/.aep/held/docs/thesis.md', 'rm -rf ~/.aep/held/docs/*');
});

test('work in a work folder that is saved nowhere: first saved, and nobody is asked', () => {
  const at = make();
  const job = '.aep/worktrees/job';
  at.git('worktree', 'add', '-q', '-b', 'job', path.join(at.root, job));
  passes(at, `git worktree remove ${job}`);
  at.put({ [`${job}/new.mjs`]: 'x', [`${job}/src/total.mjs`]: 'x' });
  first(at, /saved nowhere else[\s\S]*commit/i, `git worktree remove ${job}`, `git worktree remove --force ${job}`, `rm -rf ${job}`, `rm ${job}/new.mjs`, `echo 1 > ${job}/new.mjs`, `git -C ${job} checkout -- .`, `git -C ${job} reset --hard`, `git -C ${job} clean -fd`);
  // The way it names is enough, and what was set aside from there may go.
  const way = /set it aside first: (mkdir .*?)\. Ask nobody/.exec(at.wall(`rm ${job}/new.mjs`))[1];
  at.chat.ran(way);
  passes(at, `rm ${job}/new.mjs`, `rm -rf ${at.held}`);
  at.git('-C', path.join(at.root, job), 'commit', '-qam', 'the job');
  passes(at, `git worktree remove ${job}`);
  // A word of theirs for the folder of the project itself is still asked for.
  at.put({ 'new.mjs': 'x' });
  asks(at, 'rm new.mjs', 'git clean -fd');
});

test('an original that was moved in can\'t be deleted there, and goes back', () => {
  const back = /moved in from elsewhere \([^)]*thesis[\s\S]*Move it back/;
  for (const [what, move, ...lines] of [
    ['by its name', 'mkdir -p H && mv private/thesis.pdf H/', 'rm H/thesis.pdf', 'rm -rf H', 'rm H/*', 'echo > H/thesis.pdf', 'find H -name "*.pdf" -delete'],
    ['under another name', 'mkdir -p H && mv private/thesis.pdf H/a.bin', 'rm H/a.bin', 'rm -rf H'],
    ['on through a second place', 'mkdir -p H .aep/scratch && mv private/thesis.pdf .aep/scratch/a.pdf && mv .aep/scratch/a.pdf H/b.pdf', 'rm H/b.pdf', 'rm -rf H'],
    ['a name for the place', 'd=H; mkdir -p "$d"; mv private/thesis.pdf "$d"', 'rm -rf H'],
    ['target first', 'mkdir -p H && mv -t H private/thesis.pdf', 'rm H/thesis.pdf'],
    ['into scratch', 'mkdir -p .aep/scratch/x && mv private/thesis.pdf .aep/scratch/x', 'rm -rf .aep/scratch/x', 'rm .aep/scratch/x/thesis.pdf', 'rm -rf .aep/scratch'],
  ]) {
    const at = make();
    const full = (line) => line.replaceAll('H', at.held);
    at.put({ 'private/thesis.pdf': 'theirs' });
    at.chat.ran(full(move));
    first(at, back, ...lines.map(full));
    assert.ok(!fs.existsSync(path.join(at.root, 'private/thesis.pdf')), what);
  }
  const at = make();
  at.put({ 'private/thesis.pdf': 'theirs', 'private/more/thesis-2.pdf': 'theirs', 'private/more/b.pdf': 'theirs' });
  // All in one line, where nothing is there yet to be seen.
  first(at, back, `mkdir -p ${at.held}/x && mv private/thesis.pdf ${at.held}/x && rm -rf ${at.held}/x`);
  first(at, /Move it back/, `mv private/more/* ${at.held}/x/ && rm -rf ${at.held}/x`);
  assert.match(shell(at, `$d="${at.held}"; Move-Item -LiteralPath private/thesis.pdf -Destination $d; Remove-Item -Recurse $d`) ?? 'passed', back);
  // A whole folder, and back again: then the place is free, and the delete at home asks.
  at.chat.ran(`mkdir -p ${at.held} && mv private/more ${at.held}/more`);
  first(at, /Move it back/, `rm -rf ${at.held}/more`, `rm ${at.held}/more/b.pdf`);
  at.home({ 'held/other/a.txt': 'x' });
  passes(at, `rm -rf ${at.held}/other`);
  at.chat.ran(`mv ${at.held}/more private/more`);
  passes(at, `rm -rf ${at.held}`);
  asks(at, 'rm -rf private/more', 'rm private/thesis.pdf');
  // A copy may go, and so may what never counted elsewhere.
  at.put({ 'dist/a.js': 'x' });
  at.chat.ran(`cp private/thesis.pdf ${at.held}/copy.pdf && mv dist ${at.held}/dist`);
  passes(at, `rm ${at.held}/copy.pdf`, `rm -rf ${at.held}`);
});

test('what the wall had set aside from elsewhere is known to a later chat too', () => {
  const at = make();
  at.put({ 'private/thesis.pdf': 'theirs' });
  at.chat.ran(/keep it instead: (mkdir .*?)\.?$/.exec(at.wall('rm private/thesis.pdf'))[1]);
  const [name] = fs.readdirSync(at.held);
  assert.match(name, /^theirs-\d{14}$/);
  fs.writeFileSync(at.record, ''); // another chat
  at.chat.person('Clear up, please.');
  first(at, /Move it back/, `rm -rf ${at.held}/${name}`, `rm ${at.held}/${name}/thesis.pdf`, `rm -rf ${at.held}`, `rm -rf ${at.held}/*`, `mv ${at.held}/${name} ${at.held}/mine && rm -rf ${at.held}/mine`);
});

test('a yes of somebody who was asked too often is a yes, and no more than one', () => {
  for (const [text, goes] of [['Yes, you may. Don\'t ask me again.', true], ['yes you may don’t ask me please', true], ['Yes. Stop asking me about this!', true], ['ok, why do you still ask me?', true], ['Don\'t ask me again. Yes.', true], ['نعم، لا تسألني مرة أخرى', true],
    ['Don\'t ask me again.', false], ['Why do you ask me?', false], ['Yes, don\'t ask me, ask Ben.', false], ['Yes, but don\'t ask me again.', false], ['No. Don\'t ask me again.', false], ['Yes, don\'t ask me again before Friday', false], ['Yes, don\'t', false], ['yes, don\'t ask Ben', false], ['yes you may delete anything you like', false], ['Yes, publish it, don\'t ask me again', false]]) {
    const at = make(); at.put({ 'draft.md': 'theirs\n' });
    at.chat.agent(question(at.wall('rm draft.md'))); at.chat.person(text);
    assert.equal(at.wall('rm draft.md') === null, goes, text);
    asks(at, 'rm -rf .', 'npm publish');
  }
});
