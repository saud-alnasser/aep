// Who decides about a merge: whose project it is, its stage, its users, the risk, and what brings main to people. All invented.
import assert from 'node:assert';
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
  // What they allowed covers what changes nothing there: files under .aep/ alone.
  online.git('switch', '-qc', 'note'); assert.match(online.says('low'), /^asks/, 'a branch that changes nothing yet shows nothing');
  online.put({ '.aep/notes/door.md': 'The door sticks.\n' }); assert.equal(answers(online), 'goes in, asks, asks');
  online.git('add', '-A'); online.git('commit', '-qm', 'a note'); assert.equal(answers(online), 'goes in, asks, asks');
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
  assert.match(shop('- stage: beta\n- users: none\n- release: own step: the merge that raises the version\n').says(), /whatever its risk[\s\S]*the release step \(the merge that raises the version\) is what reaches people, and that one waits/);
});

test('what nobody wrote down counts as live and used, and only an empty project is neither', () => {
  const empty = shop(null); for (const one of ['package.json', 'src/total.mjs']) empty.git('rm', '-q', one);
  empty.put({ 'README.md': '# A shop\n' }); empty.git('add', '-A'); empty.git('commit', '-qm', 'nothing yet');
  assert.equal(answers(empty), 'goes in, goes in, goes in'); assert.doesNotMatch(empty.says(), /Not written/);
  // Was: nothing showed a user, so all went in; with a version out, low and medium did.
  const unwritten = shop(null);
  assert.equal(answers(unwritten), 'asks, asks, asks');
  assert.match(unwritten.start('rules'), /nobody wrote whether it is live[\s\S]*Not written in \.aep\/project\.md: stage, users\.[\s\S]*ask once, in larger work with what else you ask, never in a small fix/);
  const TAGS = workflow('on:\n  push:\n    tags: ["v*"]', DEPLOY);
  const out = shop('- check: npm test\n', TAGS); out.git('tag', 'v0.3.0');
  assert.equal(answers(out), 'asks, asks, asks', 'people have it, and nobody wrote so');
  assert.equal(answers(shop('- auto-merge: low\n', TAGS)), 'goes in, asks, asks', 'low where they allowed it');
  assert.equal(answers(shop('- auto-merge: low\n', workflow(MAIN, DEPLOY))), 'asks, asks, asks');
  // A few things look like nothing and aren't.
  const only = (files, tag) => { const at = shop(null, files); for (const one of ['package.json', 'src/total.mjs']) at.git('rm', '-q', one); at.git('commit', '-qm', 'only'); if (tag) at.git('tag', tag); return at; };
  for (const [name, at] of [['a list that people read', only({ 'README.md': '- a shop in the old town\n'.repeat(40) })], ['a version is out', only({ 'README.md': '# A shop\n' }, 'v3.0.0')], ['it goes online', only({ 'README.md': '# A shop\n', ...workflow(MAIN, DEPLOY) })], ['settings', only({ '.config/shop.toml': 'a = 1\n' })]]) assert.equal(answers(at), 'asks, asks, asks', name);
  // Main's lines count, not what a branch says of itself.
  const sly = shop('- stage: production\n- users: two shops\n', TAGS); sly.git('switch', '-qc', 'sly'); sly.put({ '.aep/project.md': '- stage: pre-alpha\n- users: none\n' }); sly.git('commit', '-qam', 'so');
  // Was: low risk went in by main's line, and with it the new one. Now the change of that line asks.
  assert.equal(answers(sly), 'asks, asks, asks');
  const more = shop('- stage: production\n- users: two shops\n', workflow(MAIN, DEPLOY)); more.git('switch', '-qc', 'more'); more.put({ '.aep/project.md': '- stage: production\n- users: two shops\n- release: own step\n- auto-merge: high\n' });
  assert.equal(answers(more), 'asks, asks, asks'); more.git('commit', '-qam', 'so'); assert.equal(answers(more), 'asks, asks, asks');
  for (const [users, want] of [['no users yet', 'goes in, goes in, goes in'], ['just me', 'goes in, goes in, goes in'], ...['my sister', 'me and a few testers', 'only me and two shops', 'nobody but two testers'].map((one) => [one, 'goes in, goes in, asks']), ['only the person, since 2027-01-02', 'goes in, goes in, goes in']]) assert.equal(answers(shop(`- stage: beta\n- users: ${users}\n`)), want, users);
  for (const release of ['a tag', 'by hand']) assert.equal(answers(shop(`- stage: production\n- users: two shops\n- release: ${release}\n`)), 'goes in, asks, asks', release);
  // One of the two is known.
  assert.equal(answers(shop('- stage: pre-alpha\n')), 'goes in, goes in, asks');
  assert.equal(answers(shop('- users: none\n')), 'goes in, asks, asks');
  const host = shop('- stage: production\n- users: none\n', { 'vercel.json': '{}' });
  assert.match(host.says(), /Not written in \.aep\/project\.md: release/);
  assert.doesNotMatch(shop('- stage: beta\n- users: none\n').says(), /Not written/);
});

test('a change that loosens what waits for a yes asks, whatever its risk and where it stands', () => {
  const TAGS = workflow('on:\n  push:\n    tags: ["v*"]', DEPLOY);
  const turned = (was, now, files = {}) => { const at = shop(was, { '.aep/rules.md': '# Rules\n\nA release waits for their yes.\n', ...files }); at.git('switch', '-qc', 'turn'); at.put(now); at.git('add', '-A'); at.git('commit', '-qm', 'turn'); return at; };
  const page = (was, now, files) => turned(was, { '.aep/project.md': now }, files);
  const LIVE = '- stage: production\n- users: two shops\n- auto-merge: low\n';
  for (const [name, was, now, files] of [
    ['the stage', LIVE, LIVE.replace('production', 'beta'), TAGS],
    ['the users', LIVE, LIVE.replace('two shops', 'none'), TAGS],
    ['auto-merge, raised', LIVE, LIVE.replace('low', 'high'), TAGS],
    ['auto-merge, a stricter line gone', '- stage: beta\n- users: none\n- auto-merge: low\n', '- stage: beta\n- users: none\n'],
    ['the release', `${LIVE}- release: every merge\n`, `${LIVE}- release: own step\n`],
    ['each merge a package, and then not', '- stage: beta\n- users: none\n- release: every merge, a package\n', '- stage: beta\n- users: none\n- release: none\n'],
    ['a line taken out, so that the next change could write it anew', '- stage: beta\n- users: two shops\n', '- stage: beta\n'],
    ['auto-merge beside users that are written for the first time', '- stage: beta\n- auto-merge: none\n', '- stage: beta\n- users: none\n'],
  ]) { const at = page(was, now, files); assert.match(at.says('low'), /^asks, because this change loosens what waits for their yes/, name); assert.equal(answers(at), 'asks, asks, asks', name); }
  // Stricter, other lines, and the same lines in another order loosen nothing, nor does what the README says and nobody had written yet.
  for (const [name, was, now] of [
    ['stage and users for the first time', '- check: a\n', '- check: a\n- stage: beta\n- users: none\n'],
    ['stricter', '- stage: beta\n- users: none\n', '- stage: production\n- users: none\n- auto-merge: low\n'],
    ['a line taken out that said nobody', '- stage: beta\n- users: none\n', '- stage: beta\n'],
    ['another line', '- stage: beta\n- users: none\n', '- users: none\n- stage: beta since 2027-01-02\n- try: a.html\n'],
  ]) assert.match(page(was, now).says('low'), /^goes in$/, name);
  // Not committed yet, and the change of another that came into main meanwhile.
  const open = shop('- stage: beta\n- users: a few testers\n'); open.git('switch', '-qc', 'open'); open.put({ '.aep/project.md': '- stage: beta\n- users: none\n' }); assert.match(open.says('low'), /^asks, .*users/);
  const late = shop('- stage: beta\n- users: none\n'); late.git('branch', 'late'); late.put({ '.aep/project.md': '- stage: production\n- users: none\n' }); late.git('commit', '-qam', 'live'); late.git('switch', '-q', 'late'); late.put({ 'a.mjs': '1\n' }); late.git('add', '-A'); late.git('commit', '-qm', 'a'); assert.equal(late.says('low'), 'goes in');
  // What a rule in plain words means no program can tell: the agent gets the lines and one thing to decide.
  const LOW = '- stage: beta\n- users: none\n';
  const rules = turned(LOW, { '.aep/rules.md': '# Rules\n\nA release goes out by itself.\n' });
  assert.match(rules.says('low'), /^asks only if one of these changed lines[\s\S]*was A release waits for their yes\.[\s\S]*is A release goes out by itself\.[\s\S]*none does: goes in$/);
  // However it is worded, and wherever a rule stands.
  for (const files of [{ '.aep/rules/money.md': 'Mail to customers is sent at once.\n' }, { 'web/AGENTS.md': 'Payments go through.\n' }, { '.claude/rules/a.md': 'x\n' }]) assert.match(turned(LOW, files).says('low'), /^asks only if/, Object.keys(files)[0]);
  assert.equal(turned(LOW, { '.aep/rules.md': '# Rules\n\n\nA release waits for their yes.\n', '.aep/notes/a.md': 'A release takes an hour.\n' }).says('low'), 'goes in');
  // A project that begins with its first pages has nothing to loosen.
  const young = shop(null); for (const one of ['package.json', 'src/total.mjs']) young.git('rm', '-q', one); young.git('commit', '-qm', 'nothing yet'); young.git('switch', '-qc', 'first'); young.put({ '.aep/project.md': LOW, 'src/a.mjs': '1\n' }); young.git('add', '-A'); young.git('commit', '-qm', 'first'); assert.equal(young.says('low'), 'goes in');
  assert.match(shop(LOW).says(), /loosens what waits for their yes[\s\S]*whatever its risk/);
});
