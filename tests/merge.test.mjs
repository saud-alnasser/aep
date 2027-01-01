// Who decides about a merge: whose project it is, its stage, its users, the risk, and what brings main to people. All invented.
import assert from 'node:assert';
import { after, test } from 'node:test';
import { toy } from './toy.mjs';

const all = [];
after(() => all.forEach((one) => one.away()));
const shop = (page, more = {}, options = {}) => { const at = toy({ files: { ...(page === null ? {} : { '.aep/project.md': page }), ...more }, ...options }); all.push(at); return { ...at, says: (...args) => { const its = at.run('lib/merge.mjs', {}, [at.root, ...args]); assert.equal(its.err, ''); return its.out.trim(); } }; };
const answers = (at) => ['low', 'medium', 'high'].map((risk) => at.says(risk).replace(/^asks, because .+/, 'asks')).join(', ');
const workflow = (on, step) => ({ '.github/workflows/out.yml': `name: out\n${on}\njobs:\n  out:\n    runs-on: ubuntu-latest\n    steps:\n      - ${step}\n` });
const MAIN = 'on:\n  push:\n    branches: [main]'; const DEPLOY = 'run: ./deploy.sh production';

test('their own project: the table by stage and users', () => {
  for (const [stage, users, want] of [
    ['pre-alpha', 'none since 2027-01-01', 'goes in, goes in, goes in'],
    ['beta', 'only the person', 'goes in, goes in, goes in'],
    ['beta', 'a few testers', 'goes in, goes in, asks'],
    ['production', 'none yet', 'goes in, asks, asks'],
    ['production', 'two shops', 'asks, asks, asks'],
    ['production', 'two shops\n- auto-merge: low', 'goes in, asks, asks'],
    ['production', 'two shops\n- auto-merge: medium', 'goes in, goes in, asks'],
    ['alpha', 'none\n- auto-merge: low', 'goes in, goes in, goes in'],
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
  // Live and used: where each merge goes out, all asks but for what they allowed; where main only collects, low goes in.
  assert.equal(answers(shop(silent, workflow(MAIN, DEPLOY))), 'asks, asks, asks');
  assert.equal(answers(shop(live, workflow(MAIN, DEPLOY))), 'goes in, asks, asks');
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
  for (const step of ['uses: EnricoMi/publish-unit-test-result-action@v2', 'uses: release-drafter/release-drafter@v6']) { assert.equal(answers(shop('- stage: pre-alpha\n- users: none\n', workflow(MAIN, step))), 'goes in, goes in, goes in', step); assert.match(shop(live, workflow(MAIN, step)).says('low'), /^goes in/); }
  // Only tests run there.
  assert.equal(answers(shop(live, workflow('on: [push, pull_request]', 'run: npm test'))), 'goes in, asks, asks');
  const young = '- stage: pre-alpha\n- users: none\n';
  assert.equal(answers(shop(young, workflow('on: push', DEPLOY))), 'goes in, goes in, goes in', 'it reaches nobody');
  assert.match(shop(young, workflow(MAIN, 'run: npm publish')).says('low'), /asks.*can't be taken back/, 'a version that is out stays out');
  assert.equal(answers(shop(`${silent}- release: every merge\n`)), 'asks, asks, asks');
  assert.match(shop('- stage: beta\n- users: none\n- release: own step: the merge that raises the version\n').says(), /whatever its risk[\s\S]*the release step \(the merge that raises the version\) is what reaches people, and that one waits/);
});

test('what nobody wrote down is taken from what can be seen, and asked about only where somebody may use it', () => {
  const fresh = shop(null);
  assert.equal(answers(fresh), 'goes in, goes in, goes in');
  assert.match(fresh.start('rules'), /whatever its risk[\s\S]*Not written in \.aep\/project\.md: stage, users\.[\s\S]*Ask nothing about it/, 'nothing shows a user, so nobody is asked');
  fresh.git('tag', 'v0.3.0'); assert.equal(answers(fresh), 'goes in, goes in, asks', 'a version is out, so somebody may use it');
  assert.match(fresh.says(), /ask once, in larger work with what else you ask, never in a small fix or at a merge/);
  fresh.git('tag', 'v1.0.0'); assert.equal(answers(fresh), 'asks, asks, asks');
  const host = shop('- stage: production\n- users: none\n', { 'vercel.json': '{}' });
  assert.match(host.says(), /Not written in \.aep\/project\.md: release/);
  assert.doesNotMatch(shop('- stage: beta\n- users: none\n').says(), /Not written/);
});
