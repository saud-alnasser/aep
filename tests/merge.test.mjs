// Who decides about a merge: whose project it is, its stage, its users, the risk, and what brings main to people. All invented.
import assert from 'node:assert/strict';
import path from 'node:path';
import { after, test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { HERE, toy } from './toy.mjs';

const all = [];
after(() => all.forEach((one) => one.away()));
const shop = (page, more = {}, options = {}) => { const at = toy({ files: { ...(page === null ? {} : { '.aep/project.md': page }), ...more }, ...options }); all.push(at); return { ...at, says: (...args) => { const its = at.run('lib/merge.mjs', {}, [at.root, ...args]); assert.equal(its.err, ''); return its.out.trim(); } }; };
/** All three risks in one go. */
const answers = (at) => {
  const its = spawnSync(process.execPath, ['--input-type=module', '-e', `import { answer, rule } from ${JSON.stringify(pathToFileURL(path.join(HERE, 'lib/merge.mjs')).href)}; const its = rule(process.argv[1]); console.log(['low', 'medium', 'high'].map((risk) => answer(its, risk, process.argv[1]).replace(/^asks, because .+/, 'asks')).join(', '));`, at.root], { cwd: at.root, env: at.env, encoding: 'utf8' });
  assert.equal(its.stderr, ''); return its.stdout.trim();
};
const workflow = (on, step) => ({ '.github/workflows/out.yml': `name: out\n${on}\njobs:\n  out:\n    runs-on: ubuntu-latest\n    steps:\n      - ${step}\n` });
const MAIN = 'on:\n  push:\n    branches: [main]'; const DEPLOY = 'run: ./deploy.sh production';

test('their own project: the table by stage and users', () => {
  for (const [stage, users, want] of [
    ['pre-alpha', 'none since 2027-01-01', 'goes in, goes in, goes in'],
    ['beta', 'only the person', 'goes in, goes in, goes in'],
    ['beta', 'a few testers', 'goes in, goes in, asks'],
    ['production', 'none yet', 'goes in, asks, asks'],
    ['production', 'two shops', 'asks, asks, asks'],
    ['production', 'two shops\n- release: none', 'goes in, asks, asks'],
    ['production', 'two shops\n- release: none\n- auto-merge: medium', 'goes in, goes in, asks'],
    ['production', 'two shops\n- auto-merge: low', 'asks, asks, asks'],
    // Was: a line counted only where it let more in. A stricter one counts too.
    ['alpha', 'none\n- auto-merge: low', 'goes in, asks, asks'],
    ['alpha', 'none\n- auto-merge: medium', 'goes in, goes in, asks'],
    ['alpha', 'none\n- auto-merge: high', 'goes in, goes in, goes in'],
    ['beta', 'a few testers\n- auto-merge: low', 'goes in, asks, asks'],
    ['beta', 'a few testers\n- auto-merge: high', 'goes in, goes in, asks'],
    ['alpha', 'none\n- auto-merge: none', 'asks, asks, asks'],
  ]) assert.equal(answers(shop(`- stage: ${stage}\n- users: ${users}\n`)), want, `${stage}, ${users}`);
});

test('whose project it is comes first: another one always asks, unless its own main allows a risk', () => {
  const theirs = shop('- stage: pre-alpha\n- users: none\n- auto-merge: low\n', {}, { address: 'bob/bakery' });
  assert.equal(answers(theirs), 'asks, asks, asks', 'a line that is not in their main counts for nothing');
  assert.match(theirs.says('low'), /not their project/);
  theirs.git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  assert.equal(answers(theirs), 'goes in, asks, asks');
  // A copy of their own says nothing for the project it came from.
  theirs.git('remote', 'add', 'upstream', 'https://github.com/carol/bakery.git');
  const bare = shop(null, {}, { address: 'carol/bakery' }); bare.git('update-ref', 'refs/remotes/upstream/main', 'HEAD');
  assert.equal(answers(bare), 'asks, asks, asks');
});

test('a merge that only collects goes in, one that is the release asks', () => {
  const live = '- stage: production\n- users: two shops\n- auto-merge: low\n';
  const silent = live.replace('- auto-merge: low\n', '');
  // Live and used: where each merge goes out it is a release, and asks. Was: an allowed low went out with it. Where main only collects, low goes in.
  assert.equal(answers(shop(silent, workflow(MAIN, DEPLOY))), 'asks, asks, asks');
  const online = shop(live, workflow(MAIN, DEPLOY));
  assert.equal(answers(online), 'asks, asks, asks');
  assert.match(online.says('low'), /goes out to people at once \(\.github\/workflows\/out\.yml\), so it is a release/);
  // Files under .aep/ alone reach nobody, and go in whatever the line says.
  online.git('switch', '-qc', 'note'); assert.match(online.says('low'), /^asks/, 'a branch that changes nothing yet shows nothing');
  online.put({ '.aep/notes/door.md': 'The door sticks.\n' }); assert.equal(answers(online), 'goes in, goes in, goes in');
  online.git('add', '-A'); online.git('commit', '-qm', 'a note'); assert.equal(answers(online), 'goes in, goes in, goes in');
  // The lines that decide here, and the rules, are no such files: an own idea to loosen one goes the way of its risk.
  for (const name of ['project.md', 'rules.md', 'rules/merging.md']) { const at = shop(live, workflow(MAIN, DEPLOY)); at.git('switch', '-qc', 'looser'); at.put({ [`.aep/${name}`]: '- stage: beta\n- users: none\n- auto-merge: high\n' }); assert.equal(answers(at), 'asks, asks, asks', name); }
  const shut = shop('- stage: production\n- users: two shops\n- auto-merge: none\n'); shut.git('switch', '-qc', 'note'); shut.put({ '.aep/notes/a.md': 'x\n' }); assert.equal(answers(shut), 'asks, asks, asks', 'they said never');
  online.put({ 'src/total.mjs': 'export const total = 2;\n' }); assert.equal(answers(online), 'asks, asks, asks', 'not committed yet, and it counts');
  online.git('commit', '-qam', 'the total'); assert.equal(answers(online), 'asks, asks, asks');
  // What others brought into main meanwhile isn't this branch's; what main has here alone would go out with it.
  const shared = shop(live, workflow(MAIN, DEPLOY)); shared.git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  shared.git('switch', '-qc', 'theirs'); shared.put({ 'src/door.mjs': '1\n' }); shared.git('add', '-A'); shared.git('commit', '-qm', 'a door'); shared.git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  shared.git('switch', '-qc', 'word', 'main'); shared.put({ '.aep/notes/a.md': 'x\n' }); shared.git('add', '-A'); shared.git('commit', '-qm', 'a note'); shared.git('merge', '-q', '--no-edit', 'theirs');
  assert.equal(shared.says('low'), 'goes in');
  shared.git('switch', '-q', 'main'); shared.put({ 'src/window.mjs': '1\n' }); shared.git('add', '-A'); shared.git('commit', '-qm', 'never pushed'); shared.git('switch', '-qc', 'after'); shared.put({ '.aep/notes/b.md': 'x\n' }); shared.git('add', '-A'); shared.git('commit', '-qm', 'a note');
  assert.match(shared.says('low'), /^asks/);
  // A package goes out whatever it changes, and both say so.
  const pack = shop(live, workflow(MAIN, 'run: npm publish')); pack.git('switch', '-qc', 'note'); pack.put({ '.aep/notes/a.md': 'x\n' }); pack.git('add', '-A'); pack.git('commit', '-qm', 'a note');
  assert.match(pack.says('low'), /^asks/); assert.doesNotMatch(pack.says(), /goes in by itself/);
  online.git('rm', '-q', 'src/total.mjs'); online.git('commit', '-qm', 'gone'); assert.equal(answers(online), 'asks, asks, asks');
  assert.equal(answers(shop(silent, workflow('on:\n  push:\n    tags: ["v*"]', DEPLOY))), 'goes in, asks, asks');
  // A deploy that follows the checks on main, and one beside a job that waits for a tag.
  assert.equal(answers(shop(silent, workflow('on:\n  workflow_run:\n    workflows: [check]\n    types: [completed]', DEPLOY))), 'asks, asks, asks');
  const two = (first, second) => ({ '.github/workflows/out.yml': `on:\n  push:\n    branches: [main]\n    tags: ["v*"]\njobs:\n  deploy:\n${first}    steps:\n      - run: ./deploy.sh production\n  npm:\n${second}    steps:\n      - run: npm publish\n` });
  const TAG = "    if: startsWith(github.ref, 'refs/tags/')\n";
  assert.equal(answers(shop(silent, two('', TAG))), 'asks, asks, asks');
  assert.equal(answers(shop(silent, two(TAG, TAG))), 'goes in, asks, asks');
  assert.equal(answers(shop(silent, two("    if: \"!startsWith(github.ref, 'refs/tags/')\"\n", TAG))), 'asks, asks, asks', 'a condition that says the opposite');
  assert.match(shop('- stage: production\n- users: none\n', workflow('on:\n  workflow_run:\n    workflows: [check]', 'run: npm publish')).says('low'), /asks.*can't be taken back/);
  for (const [name, on, step] of [['a release pull request', MAIN, 'uses: changesets/action@v1'], ['a tag', 'on:\n  push:\n    tags: ["v*"]', DEPLOY], ['a button', 'on: workflow_dispatch', DEPLOY]]) {
    const at = shop(live, workflow(on, step));
    assert.equal(answers(at), 'goes in, asks, asks', name);
    assert.match(at.says(), /main only collects: the release step \(\.github\/workflows\/out\.yml\).*waits for their yes/, name);
  }
  // What looks like a release step and isn't, or hides one that goes out at each merge.
  const PREVIEW = workflow('on: pull_request', 'run: netlify deploy --dir=dist');
  const TAGGED = workflow('on:\n  push:\n    tags: ["v*"]', 'run: npm publish');
  const put = (name, text) => ({ [`.github/workflows/${name}.yml`]: text });
  const job = (body) => `on:\n  push:\n    branches: [main]\n    tags: ["v*"]\njobs:\n  out:\n${body}`;
  for (const [name, files] of [
    ['a preview of a pull request', PREVIEW],
    ['a host that takes main, beside a tag', { ...TAGGED, 'vercel.json': '{}' }],
    ['main or a tag', put('out', job("    if: github.ref == 'refs/heads/main' || startsWith(github.ref, 'refs/tags/')\n    steps:\n      - run: ./deploy.sh production\n"))],
    ['a workflow that main calls', { ...put('ci', job('    uses: ./.github/workflows/last.yml\n')), ...put('last', 'on: workflow_call\njobs:\n  it:\n    steps:\n      - run: npm publish\n') }],
    ['an action of its own', { ...put('ci', job('    steps:\n      - uses: ./tools/last\n')), 'tools/last/action.yml': 'runs:\n  steps:\n    - run: wrangler deploy\n' }],
    ['a deploy beside the tool that collects', put('out', job('    steps:\n      - uses: changesets/action@v1\n      - run: ./deploy.sh production\n'))],
    ['all branches but one', workflow('on:\n  push:\n    branches-ignore: [docs]', DEPLOY)],
    ['a preview with a button', workflow('on:\n  pull_request:\n  workflow_dispatch:', 'run: netlify deploy --dir=dist')],
    ['each night', workflow('on:\n  schedule:\n    - cron: "0 3 * * *"', DEPLOY)],
  ]) assert.equal(answers(shop(silent, files)), 'asks, asks, asks', name);
  // The step at a tag is the host's own: nothing else takes main.
  assert.equal(answers(shop(silent, { ...workflow('on:\n  push:\n    tags: ["v*"]', 'run: npx wrangler deploy'), 'wrangler.toml': '' })), 'goes in, asks, asks');
  assert.equal(answers(shop(silent, { ...put('ci', job('    uses: ./.github/workflows/test.yml\n')), ...put('test', 'on: workflow_call\njobs:\n  it:\n    steps:\n      - run: npm test\n'), ...TAGGED })), 'goes in, asks, asks');
  // Names that only sound like a release.
  for (const step of ['uses: EnricoMi/publish-unit-test-result-action@v2', 'uses: release-drafter/release-drafter@v6']) { assert.equal(answers(shop('- stage: pre-alpha\n- users: none\n', workflow(MAIN, step))), 'goes in, goes in, goes in', step); assert.match(shop(live, workflow(MAIN, step)).says('low'), /^asks, .*nothing shows that main only collects/); }
  // Only tests run there: how it reaches people can't be seen, so it isn't taken for a main that only collects.
  const tested = shop(live, workflow('on: [push, pull_request]', 'run: npm test'));
  assert.equal(answers(tested), 'asks, asks, asks'); assert.match(tested.says(), /Not written in \.aep\/project\.md: release/);
  assert.equal(answers(shop(`${live}- release: own step: the button at the host\n`, workflow('on: push', 'run: npm test'))), 'goes in, asks, asks');
  const young = '- stage: pre-alpha\n- users: none\n';
  assert.equal(answers(shop(young, workflow('on: push', DEPLOY))), 'goes in, goes in, goes in', 'it reaches nobody');
  assert.match(shop(young, workflow(MAIN, 'run: npm publish')).says('low'), /asks.*can't be taken back/, 'a version that is out stays out');
  assert.equal(answers(shop(`${silent}- release: every merge\n`)), 'asks, asks, asks');
  assert.match(shop('- stage: beta\n- users: none\n- release: own step: the merge that raises the version\n').says(), /whatever its risk[\s\S]*the release step \(the merge that raises the version\) is what reaches people, and that one waits for their yes, unless they ordered it/);
});

test('what nobody wrote down is looked up, and a version that is out counts as people who use it', () => {
  // Was: unwritten counted as live and used, so each merge of a young project asked.
  const unwritten = shop(null);
  assert.equal(answers(unwritten), 'goes in, goes in, goes in');
  assert.match(unwritten.start('rules'), /no version is out, and nothing puts one out[\s\S]*Not written in \.aep\/project\.md: stage, users\. Look before your first merge, in its README[\s\S]*Ask nobody\.[\s\S]*Never a change for that alone\./);
  const TAGS = workflow('on:\n  push:\n    tags: ["v*"]', DEPLOY);
  const tagged = shop(null); tagged.git('tag', 'v3.0.0'); assert.equal(answers(tagged), 'goes in, asks, asks'); assert.match(tagged.says('high'), /its version tags/);
  const out = shop('- check: npm test\n', TAGS); assert.equal(answers(out), 'goes in, asks, asks', 'a way to people, by a step of its own');
  assert.equal(answers(shop('- check: npm test\n', workflow(MAIN, DEPLOY))), 'asks, asks, asks', 'each merge goes live');
  assert.equal(answers(shop(null, { 'vercel.json': '{}' })), 'asks, asks, asks');
  // Main's lines count, not what a branch says of itself.
  const sly = shop('- stage: production\n- users: two shops\n', TAGS); sly.git('switch', '-qc', 'sly'); sly.put({ '.aep/project.md': '- stage: pre-alpha\n- users: none\n' , 'a.mjs': '1\n' }); sly.git('add', '-A'); sly.git('commit', '-qm', 'so');
  assert.equal(answers(sly), 'goes in, asks, asks');
  const more = shop('- stage: production\n- users: two shops\n', workflow(MAIN, DEPLOY)); more.git('switch', '-qc', 'more'); more.put({ 'a.mjs': '1\n', '.aep/project.md': '- stage: production\n- users: two shops\n- auto-merge: high\n' });
  assert.equal(answers(more), 'asks, asks, asks'); more.git('add', '-A'); more.git('commit', '-qm', 'so'); assert.equal(answers(more), 'asks, asks, asks');
  for (const [users, want] of [['no users yet', 'goes in, goes in, goes in'], ['just me', 'goes in, goes in, goes in'], ...['my sister', 'me and a few testers', 'only me and two shops', 'nobody but two testers'].map((one) => [one, 'goes in, goes in, asks']), ['only the person, since 2027-01-02', 'goes in, goes in, goes in']]) assert.equal(answers(shop(`- stage: beta\n- users: ${users}\n`)), want, users);
  for (const release of ['a tag', 'by hand']) assert.equal(answers(shop(`- stage: production\n- users: two shops\n- release: ${release}\n`)), 'goes in, asks, asks', release);
  const host = shop('- stage: production\n- users: none\n', { 'vercel.json': '{}' });
  assert.match(host.says(), /Not written in \.aep\/project\.md: release/);
  assert.doesNotMatch(shop('- stage: beta\n- users: none\n').says(), /Not written/);
});
