// Every piece of work gets its job: made in one step, in the iteration in work, and missed by nobody. All invented.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, test } from 'node:test';
import { toy } from './toy.mjs';

const all = [];
after(() => all.forEach((one) => one.away()));
const shop = (files = {}, more = {}) => { const at = toy({ files: { '.aep/project.md': '- stage: alpha\n', ...files }, ...more }); all.push(at); return { ...at, job: (...args) => at.run('lib/job.mjs', {}, args), page: (name, tree = name) => fs.readFileSync(path.join(at.root, `.aep/worktrees/${tree}/.aep/jobs/${name}.md`), 'utf8') }; };
const FINISH = (agreed) => `# Shop: iteration 3, a till\n\n- agreed: ${agreed}\n\n## must\n\n- [ ] Pay by card\n`;

test('one step makes the folder, the branch and the page, and the same title again makes nothing twice', () => {
  const at = shop({ '.aep/finish.md': FINISH('2027-01-03, 1 line') });
  const first = at.job('The total is wrong by a cent');
  assert.equal(first.err, ''); assert.equal(first.code, 0);
  const name = 'the-total-is-wrong-by-a-cent';
  assert.equal(at.page(name), '# The total is wrong by a cent\n\n## goal\n\n- serves: none\n- release: i3\n');
  assert.match(at.git('branch', '--list', name), new RegExp(name));
  fs.appendFileSync(path.join(at.root, `.aep/worktrees/${name}/.aep/jobs/${name}.md`), '- more\n');
  const again = at.job('The total is wrong by a cent');
  assert.equal(again.out, first.out); assert.match(at.page(name), /- more/);
  // Done, its name is taken: the same words again are another job.
  const tree = path.join(at.root, '.aep/worktrees', name);
  const end = () => at.run('lib/job.mjs', {}, ['done', path.join(tree, `.aep/jobs/${name}.md`)]);
  assert.match(end().out, /jobs\/done\//); assert.equal(end().code, 0, 'twice is no harm');
  at.git('-C', tree, 'add', '-A'); at.git('-C', tree, 'commit', '-qm', 'fix'); at.git('merge', '-q', name);
  assert.equal(at.job('The total is wrong by a cent').code, 0);
  assert.match(at.page(`${name}-2`), /^# The total/);
});

test('two jobs whose words begin the same stay two, and an older finished page is never written over', async () => {
  const at = toy({ files: { '.aep/project.md': '- stage: beta\n' } }); all.push(at);
  const long = 'The list of orders says when each of them was last'; const run = (title) => at.run('lib/job.mjs', {}, [title], at.root).out;
  const where = (out) => /Work in (.+)/.exec(out)[1];
  assert.notEqual(where(run(`${long} sent`)), where(run(`${long} paid`)));
  assert.equal(where(run(`${long} paid`)), where(run(`${long} paid`)));
  const { done } = await import('../lib/job.mjs');
  at.put({ '.aep/jobs/a.md': '# New\n', '.aep/jobs/done/a.md': '# Old\n' });
  assert.match(done(path.join(at.root, '.aep/jobs/a.md')), /done\/a-2\.md$/);
  assert.equal(fs.readFileSync(path.join(at.root, '.aep/jobs/done/a.md'), 'utf8'), '# Old\n');
});

test('work goes into what is in work: the agreed iteration, a repair release, or else the next iteration', () => {
  const draft = shop({ '.aep/finish.md': FINISH('not yet') });
  draft.job('a'); assert.match(draft.page('a'), /- release: i3\n/);
  draft.put({ '.aep/jobs/mend.md': '# Mend\n\n## goal\n\n- release: 2.0.1\n' });
  draft.job('b'); assert.match(draft.page('b'), /- release: 2\.0\.1\n/);
  draft.put({ '.aep/iterations.md': '# Iterations\n\n## iterations\n\n- i2, accepted 2027-01-01, out as 2.0.0: bread. After it 2.0.1: repairs\n' });
  draft.job('c'); assert.match(draft.page('c'), /- release: i3\n/);
  const none = shop(); assert.equal(none.job('خصم جديد').err, ''); assert.doesNotMatch(none.page('خصم-جديد'), /release/);
  // A letter with a mark on it may be written in two ways: the name is one and the same.
  assert.equal(none.job('Café').out, none.job('Cafe\u0301').out);
});

test('into somebody else\'s project no page goes', () => {
  const at = shop({}, { address: 'bob/bakery' }); fs.rmSync(path.join(at.root, '.aep'), { recursive: true }); at.git('add', '-A'); at.git('commit', '-qm', 'none');
  const its = at.job('A door'); assert.equal(its.err, '');
  assert.match(its.out, /\.aep\/outside\/shop\/jobs\/a-door\.md/);
  assert.equal(at.git('-C', path.join(at.root, '.aep/worktrees/a-door'), 'status', '--porcelain'), '');
});
