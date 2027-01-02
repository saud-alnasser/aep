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
  fs.mkdirSync(path.join(at.env.HOME, 'docs'), { recursive: true }); fs.writeFileSync(path.join(at.env.HOME, 'docs/thesis.md'), 'theirs');
  at.put({ '.aep/jobs/a.md': 'j', '.aep/notes/a.md': 'n', '.aep/rules.md': 'r', '.aep/scratch/a.txt': 'x', '.aep/held.md': 'x' });
  asks(at, 'rm ~/.aep/wishes.md', 'rm -rf ~/.aep/notes', 'rm -rf ~/.aep/outside', 'rm -rf ~/.aep', 'rm -rf ~/.aep/held/../notes', 'rm .aep/jobs/a.md', 'rm .aep/notes/a.md', 'rm .aep/rules.md', 'rm .aep/held.md', 'rm -rf .aep', 'rm -rf ~/.aep/held/x ~/docs', 'rm -rf ~/.aep/held/x && npm publish');
  first(at, /Write the path out in full/, 'rm -rf $NAME/.aep/held'); // nobody can say yes to a place that can't be read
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
  // Out of its folder it goes only under a name that says so to a later chat.
  first(at, /would move[\s\S]*saved nowhere else[\s\S]*held\/work-/, `mv ${job} ${at.held}/job`, `mv ${job}/new.mjs ${at.held}/`, `mv ${job}/new.mjs .aep/scratch/`);
  passes(at, `mv ${job}/new.mjs ${job}/newer.mjs`);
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

test('an original comes in as a copy, or under a name that every later chat knows', () => {
  const at = make({ files: { 'docs/a.md': 'a\n' } });
  const H = at.held;
  at.put({ 'private/thesis.pdf': 'theirs', 'private/b.pdf': 'theirs', 'dist/a.js': 'x', '.aep/scratch/a.txt': 'x', 'docs/new.md': 'theirs' });
  at.home({ 'held/x/a.txt': 'x', 'notes/a.md': 'n' });
  at.git('worktree', 'add', '-q', '-b', 'job', path.join(at.root, '.aep/worktrees/job'));
  const back = /would move [\s\S]*(thesis|private|new\.md|notes)[\s\S]*Copy it in[\s\S]*held\/theirs-/;
  first(at, back, `mv private/thesis.pdf ${H}/`, `mv private/thesis.pdf ${H}/x/other.bin`, `mv private ${H}/p`, `mv private/* ${H}`, `mv private/{thesis,b}.pdf ${H}/`, `mv -t ${H} private/thesis.pdf`, `mv -t${H} private/thesis.pdf`, `mv --target-directory=${H} private/thesis.pdf`, `d=${H}; mv private/thesis.pdf "$d"`, `for f in private/*.pdf; do mv "$f" ${H}/; done`, `cd private && mv thesis.pdf ${H}/`, `bash -c "mv private/thesis.pdf ${H}/"`, `mkdir -p ${H}/n && mv private/thesis.pdf ${H}/n && rm -rf ${H}/n`,
    `find private -name "*.pdf" -exec mv {} ${H}/ \\;`, `rsync -a --remove-source-files private/ ${H}/p/`, 'mv private/thesis.pdf .aep/scratch/', 'mv docs/new.md .aep/worktrees/job/docs/', `mv ~/.aep/notes ${H}/`,
    'mv private/thesis.pdf "$HOME/.aep/held/x/"', 'mv private/thesis.pdf ${HOME}/.aep/held/x/', 'mv private/thesis.pdf "$AEP_HOME/held/x/"', 'd=$(date +%Y%m%d)-x; mkdir -p ~/.aep/held/$d && mv private/thesis.pdf ~/.aep/held/$d/', 'mv private/thesis.pdf ~/.aep/held/$(date +%Y%m%d)-x/');
  first(at, /can't be read here[\s\S]*Write out what it moves/, `ls private/*.pdf | xargs -I{} mv {} ${H}/`, `ls private/*.pdf | xargs mv -t ${H}`, `mv "$(ls private/thesis.pdf)" ${H}/`, `cat list | while read f; do mv "$f" ${H}/; done`,
    `cd .aep/worktrees/job && ls ../../../private/*.pdf | xargs -I{} mv {} ${H}/`, `cd .aep/worktrees/job && mv "$(ls ../../../private/thesis.pdf)" ${H}/`, `cd .aep/worktrees/job && git ls-files -o | xargs -I{} mv {} ${H}/`, `ls .aep/worktrees/job/*.mjs | xargs -I{} mv {} ${H}/`);
  for (const line of [`Move-Item -LiteralPath private/thesis.pdf -Destination ${H}`, `$d="${H}"; Move-Item private/thesis.pdf $d`, `$d = "${H}"; Move-Item -Path private/thesis.pdf -Destination $d`, `Get-ChildItem private | Move-Item -Destination ${H}`, `robocopy private ${H}/p /E /MOVE`, 'Move-Item private/thesis.pdf "$env:USERPROFILE/.aep/held/$(Get-Date -Format yyyyMMdd)-x/"']) assert.match(shell(at, line) ?? `passed: ${line}`, /Ask nobody/);
  // A copy, what is an agent's own, what Git has, and what goes elsewhere.
  passes(at, `cp private/thesis.pdf ${H}/copy.pdf`, `mv dist ${H}/dist`, `mv .aep/scratch/a.txt ${H}/`, `mv .aep/worktrees/job ${H}/job`, `mv ${H}/x .aep/scratch/x`, `mv docs/a.md ${H}/`, 'mv private/thesis.pdf docs/', `find .aep/scratch -name "*.txt" -exec mv {} ${H}/ \\;`, 'mv private/thesis.pdf ~/.aep/held/theirs-$(date +%Y%m%d)/', 'mv private/thesis.pdf "$SOMEWHERE/docs/"', 'mv "$TMPDIR/p.png" .aep/scratch/', 'ls .aep/scratch/*.txt | xargs -I{} mv {} .aep/scratch/p/', 'cd .aep/worktrees/job && ls src/*.mjs | xargs -I{} mv {} lib/', 'cd .aep/worktrees/job && git ls-files src | while read f; do mv "$f" lib/; done', 'cd .aep/worktrees/job && mv src/total.mjs src/sum.mjs', 'mv private/thesis.pdf private/c.pdf');
  assert.equal(shell(at, 'Rename-Item private/thesis.pdf c.pdf'), null);
  assert.equal(shell(at, 'Get-Item private/thesis.pdf | Rename-Item -NewName c.pdf'), null);
});

test('what was set aside from elsewhere is no agent\'s to clear, in a later chat either', () => {
  const at = make();
  at.put({ 'private/thesis.pdf': 'theirs', 'private/b.pdf': 'theirs' });
  at.chat.ran(/keep it instead: (mkdir .*?)\.?$/.exec(at.wall('rm private/thesis.pdf'))[1]);
  const [name] = fs.readdirSync(at.held);
  assert.match(name, /^theirs-\d{14}$/);
  fs.writeFileSync(at.record, ''); // another chat
  at.chat.person('Clear up, please.');
  const H = at.held;
  first(at, /original from elsewhere[\s\S]*Move it back/, `rm -rf ${H}/${name}`, `rm ${H}/${name}/thesis.pdf`, `rm -rf ${H}`, `rm -rf ${H}/*`, `find ${H} -name "*.pdf" -delete`, `echo > ${H}/${name}/thesis.pdf`);
  first(at, /would move/, `mv ${H}/${name} ${H}/mine`, `mv ${H}/${name}/thesis.pdf .aep/scratch/`, `mv ${H} .aep/scratch/all`);
  for (const line of [`Rename-Item ${H}/${name} mine`, `Rename-Item -Path ${H}/${name} -NewName mine`, `Get-Item ${H}/${name} | Rename-Item -NewName mine`, `Get-ChildItem ${H} | Rename-Item -NewName mine`, `ren ${H}/${name} mine; Remove-Item -Recurse ${H}/mine`]) assert.match(shell(at, line) ?? `passed: ${line}`, /would move[\s\S]*Ask nobody/);
  at.home({ 'held/other/a.txt': 'x' });
  passes(at, `rm -rf ${H}/other`, `mv private/b.pdf ${H}/${name}/`);
  at.chat.ran(`mv ${H}/${name}/thesis.pdf private/`);
  passes(at, `rm -rf ${H}/${name}`, `rm -rf ${H}`);
  asks(at, 'rm private/thesis.pdf');
  // An older AEP wrote a bare number, whosever it was: somebody looks, and gives it a name.
  at.home({ 'held/20261231120000/a.pdf': 'x' });
  first(at, /set aside by an older AEP[\s\S]*Look inside/, `rm -rf ${H}/20261231120000`, `rm -rf ${H}`, `rm -rf ${H}/*`);
  at.chat.ran(`mv ${H}/20261231120000 ${H}/20261231-old-pictures`);
  passes(at, `rm -rf ${H}`);
});

test('what the project built has a way out of the place for originals', () => {
  const at = make({ files: { '.gitignore': 'target/\nbundle/\n' } });
  const H = at.held;
  const job = '.aep/worktrees/job';
  at.git('worktree', 'add', '-q', '-b', 'job', path.join(at.root, job));
  at.put({ 'private/thesis.pdf': 'theirs' });
  at.home({ 'held/theirs-1/target/app.bin': 'x', 'held/theirs-1/bundle/app.bin': 'x', 'held/theirs-2/thesis.pdf': 'theirs' });
  first(at, /original from elsewhere[\s\S]*Move it back to where it was/, `rm -rf ${H}/theirs-1`);
  // What a build makes again is no original, also where its work folder is gone and it can't go back.
  at.home({ 'held/theirs-3/target/debug/app.pdb': 'x', 'held/theirs-3/node_modules/a/index.js': 'x' });
  passes(at, `rm -rf ${H}/theirs-1/target`, `rm -rf ${H}/theirs-3`);
  // Back in its work folder, as that line says, it is judged as what lies there.
  const back = [`mv ${H}/theirs-1/target ${job}/`, `mv ${H}/theirs-1/bundle ${job}/bundle`];
  passes(at, ...back);
  back.forEach((one) => at.chat.ran(one));
  passes(at, `rm -rf ${job}/target`);
  fs.writeFileSync(at.record, '');
  const way = /set it aside first: (mkdir .*?)\. Ask nobody/.exec(at.wall(`rm -rf ${job}/bundle`))[1];
  at.chat.ran(way);
  passes(at, `rm -rf ${H}/work-*`);
  // No other way round for an original.
  first(at, /would move/, `mv ${H}/theirs-2/thesis.pdf .aep/scratch/`, `mv ${H}/theirs-2/thesis.pdf .aep/worktrees/gone/`, `mv ${H}/theirs-2/thesis.pdf ${job}/`, `mv ${H}/theirs-2 ${H}/mine`, `mv private/thesis.pdf ${job}/`);
});

test('a yes of somebody who was asked too often is a yes, and no more than one', () => {
  const at = make(); at.put({ 'draft.md': 'theirs\n' });
  const ask = question(at.wall('rm draft.md'));
  for (const [text, goes] of [['Yes, you may. Don\'t ask me again.', true], ['yes you may don\u2019t ask me please', true], ['Yes. No need to ask me about this!', true], ['Ok, stop asking me.', false], ['ok, why do you still ask me?', true], ['Don\'t ask me again. Yes.', true], ['نعم، لا تسألني مرة أخرى', true],
    ['Don\'t ask me again.', false], ['Why do you ask me?', false], ['Yes, don\'t ask me, ask Ben.', false], ['Yes, but don\'t ask me again.', false], ['No. Don\'t ask me again.', false], ['Yes, don\'t ask me again before Friday', false], ['Yes, don\'t', false], ['yes, don\'t ask Ben', false], ['yes you may delete anything you like', false], ['Yes, publish it, don\'t ask me again', false]]) {
    at.chat.agent(ask); at.chat.person(text);
    assert.equal(at.wall('rm draft.md') === null, goes, text);
  }
  at.chat.agent(ask); at.chat.person('Yes. Don\'t ask me again.');
  asks(at, 'rm -rf .', 'npm publish');
});

test('the project\'s own `held` is cleared without a question, and no original gets in there', () => {
  const at = make();
  at.put({ 'work-photos/a.png': 'theirs', 'held/b.png': 'theirs', 'box/held/c.png': 'theirs', '.aep/held/work-1/a.txt': 'x', '.aep/held/builds/a.bin': 'x', '.aep/held/theirs-1/a.pdf': 'theirs', '.aep/notes/a.md': 'n', '.aep/scratch/t.txt': 'x', 'src/total.mjs': 'changed and not committed' });
  passes(at, 'rm -rf .aep/held/work-1', 'rm -rf .aep/held/builds', 'rm .aep/held/builds/a.bin', 'mv .aep/scratch/t.txt .aep/held/', 'cp -r work-photos .aep/held/');
  assert.equal(shell(at, 'Remove-Item -Recurse -Force .aep/held/work-1'), null);
  const back = /would move [\s\S]*Copy it in and leave the original/;
  first(at, back, 'mv work-photos .aep/held/', 'mv work-photos .aep/held/work-1/', 'mv work-photos .aep/scratch/', 'mv work-photos .aep/worktrees/', 'mv held .aep/', 'mv box/held .aep/held/x', 'mv work-photos/a.png .aep/held/builds/a.bin', 'mv .aep/notes .aep/held/',
    'cd .aep && mv ../work-photos held/', 'git mv src .aep/held/work-1/src', 'git -C src mv total.mjs ../.aep/held/', 'tar --remove-files -cf .aep/held/p.tar work-photos', 'tar -czf .aep/held/p.tgz --remove-files work-photos');
  for (const line of ['Move-Item work-photos .aep/held', 'Rename-Item work-photos .aep/held/y; Move-Item held .aep', 'Push-Location .aep; mv ../work-photos held', 'Move-Item -Path:work-photos -Destination:.aep/held']) assert.match(shell(at, line) ?? 'passed', back, line);
  first(at, back, 'D=$(pwd)/.aep; mv work-photos $D/held/', 'robocopy work-photos .aep/held //MOVE //E');
  // What can't be read is written out first.
  const unread = /what it is can't be read here/;
  first(at, unread, 'cd .aep/held && mv $(ls ../../work-photos/*.png) .', 'cd .aep/held && ls ../../work-photos/*.png | xargs -I{} mv {} .', 'tar --remove-files -cf - work-photos > .aep/held/p.tar', 'zip -rm .aep/held/p.zip work-photos', 'find work-photos -name "*.png" -exec sh -c \'mv "$1" .aep/held/\' _ {} \\;');
  for (const line of ['Move-Item work-photos (Join-Path $PWD \'.aep/held\')', '$d = Join-Path (Get-Location) \'.aep/held\'; Move-Item work-photos $d', '$d = (Join-Path . .aep/held); mv work-photos $d', '$a = Join-Path $PWD \'.aep\'; $h = Join-Path $a \'held\'; Move-Item work-photos $h', '$a = Join-Path $PWD \'.aep\'; $h = "$a/held"; Move-Item work-photos $h', 'Move-Item work-photos (Join-Path (Join-Path $PWD \'.aep\') \'held\')', 'Move-Item -LiteralPath (Resolve-Path work-photos) -Destination .aep/held', '[IO.File]::Move(\'work-photos/a.png\', \'.aep/held/a.png\')', 'gci work-photos | % MoveTo .aep/held']) assert.match(shell(at, line) ?? 'passed', unread, line);
  first(at, unread, 'cd .aep && mv $(ls ../work-photos/*.png) held/', 'mv work-photos .aep/held2 && mv .aep/held2 .aep/held', 'mv held/b.png pics && mv pics .aep/held/', 'cd .aep/held && ls ../../work-photos/*.png | while read f; do mv "$f" .; done');
  passes(at, 'mv src/b.mjs "src/$N.mjs"; git commit --dry-run -m "the lock is held longer"', 'mv out.tmp out && mv held.json.tmp held.json', 'cd .aep/scratch && for f in *.txt; do mv "$f" "${f%.txt}.md"; done', 'cd .aep/scratch && mv $(ls -t *.txt | head -1) last.txt', 'node x.mjs > .aep/scratch/o.txt; mv "$A" "$B"', 'cd .aep/scratch && mv "$NAME" t2.txt', 'cd .aep/scratch && ls | xargs -I{} mv {} ../scratch/', 'mv $(ls *.log) docs/', 'mv "$A" "$B"', 'zip -r p.zip work-photos');
  first(at, /original from elsewhere/, 'rm -rf .aep/held/theirs-1', 'rm -rf .aep/held');
  asks(at, 'rm -rf work-photos', 'cp -r work-photos .aep/held/ && rm -rf work-photos', 'rm -rf .aep/notes');
  first(at, back, 'mv work-photos .aep/hel*/');
  for (const line of ['$n = Get-Date -Format yyyyMMdd; Move-Item .aep/scratch/t.txt ".aep/held/$n-a.txt"', '$f = Get-Item .aep/scratch/t.txt; Move-Item $f .aep/held/', 'Get-ChildItem .aep/scratch/*.txt | Move-Item -Destination .aep/held', '$d = Join-Path $env:TEMP \'x\'; Remove-Item -Recurse $d', '$s = Join-Path $PWD \'.aep/scratch\'; Move-Item "$s/a.txt" "$s/c.txt"']) assert.equal(shell(at, line), null, line);
  assert.match(shell(at, '$v = git describe --tags; git tag v1; git push origin $v') ?? 'passed', /waits for the person/);
  // Its copy is an agent's.
  at.put({ '.aep/held/work-photos/a.png': 'theirs' });
  passes(at, 'rm -rf .aep/held/work-photos');
  // A link there leads to what is somebody's.
  fs.symlinkSync(path.join(at.root, 'work-photos'), path.join(at.root, '.aep/held/link'), 'junction');
  asks(at, 'rm .aep/held/link/a.png', 'rm -rf .aep/held/link/*', 'rm -rf .aep/held/link/', 'rm -rf .aep/held/lin*/');
  assert.match(shell(at, 'Get-ChildItem .aep/held/link | Remove-Item -Recurse -Force') ?? 'passed', /waits for the person/);
  asks(at, 'cmd //c "del /q .aep\\held\\link"');
  // Without the slash only the link goes.
  assert.equal(shell(at, 'Get-Item .aep/held/link | Remove-Item'), null);
  passes(at, 'rm -rf .aep/held/link');
  fs.symlinkSync(path.join(at.root, 'work-photos'), path.join(at.root, '.aep/scratch/link'), 'junction');
  asks(at, 'rm -rf .aep/scratch/link/', 'rm -rf .aep/scratch/lin*/');
  passes(at, 'rm .aep/scratch/link');
  fs.symlinkSync(path.join(at.root, '.aep/held'), path.join(at.root, 'door'), 'junction');
  first(at, back, 'mv work-photos door/');
  const other = make();
  other.put({ 'private/t.pdf': 'theirs', '.aep/notes/a.md': 'n' });
  first(other, unread, 'mv private held && mv held .aep/', 'mv private .aep/x && mv .aep/x .aep/held');
  fs.symlinkSync(path.join(other.root, 'private'), path.join(other.root, '.aep/held'), 'junction');
  asks(other, 'rm -rf .aep/held/', 'rm -rf .aep/held/*');
});

test('rmdir of a shell takes no folder that holds something', () => {
  const at = make();
  at.put({ 'private/thesis.pdf': 'theirs' });
  passes(at, 'rmdir private', 'cd private && cd .. && rmdir private 2>/dev/null; git status -sb', 'rmdir -p private');
  asks(at, 'cmd /c rmdir /s /q private', 'cmd //c "rmdir /s/q private"', 'cmd //c rmdir /s/q private', 'cmd //c "cd . && rmdir private/s/q"', 'cmd //c "rd /s /q private"', 'rd /s/q private', 'bash -c "cmd /c rmdir /s/q private"');
  asks(at, 'powershell -NoProfile -Command "rmdir -Recurse -Force private"', 'pwsh -c "rmdir private -Recurse"', 'powershell -NoProfile -Command rmdir -r private', 'bash -c "powershell -c \'rmdir -r private\'"');
  assert.match(shell(at, 'cmd /c rmdir /s/q private') ?? 'passed', /waits for the person/);
  assert.match(shell(at, 'rmdir -Recurse private') ?? 'passed', /waits for the person/);
  assert.match(shell(at, 'rmdir private') ?? 'passed', /waits for the person/);
});

test('the way out covers all that would be lost, however much', () => {
  const at = make();
  at.put(Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`private/${i}.pdf`, 'theirs'])));
  const way = /keep it instead: (mkdir .*?)\.?$/.exec(at.wall('rm -rf private'))[1];
  at.chat.ran(way);
  const [name] = fs.readdirSync(at.held);
  assert.equal(fs.readdirSync(path.join(at.held, name, 'private')).length, 40);
  const other = make(); // a file made while a command of the chat ran would count as the chat's
  other.put(Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`b/${i}.pdf`, 'theirs'])));
  const many = other.wall('rm b/*.pdf');
  assert.match(many, /all 40/); assert.doesNotMatch(many, /mv "/);
});
