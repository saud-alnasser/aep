import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { after, test } from 'node:test';
import { HERE, toy } from './toy.mjs';

const all = [];
const make = (how) => { const its = toy(how); all.push(its); return its; };
after(() => all.forEach((one) => one.away()));
const PAGE = `# Shop: iteration 2, for two tills

- becomes: 1.1.0
- agreed: 2027-01-03, 4 lines

Two people sell at once.

## must

- [x] A guest pays at either till, and the bell rings.
  Shown: \`test/pay.mjs\`, and tried in the app on 2027-01-04
- [x] The day closes once. Shown: \`test/gone.mjs "closes"\`
- [x] A receipt prints
- [x] A till opens. Shown: \`test/pay.mjs\`. Broken: 2027-01-05, it stays blank
- [ ] A refund names who gave it. Added: the day's sum is wrong without it

## may

- [ ] A sound when it is paid

## next

- pay by card (Ana, 2027-01-04)
- <a wish for the iteration after>

## someday

- a second shop
`;
const LIST = `---
when: selling is changed
about: src/
---
# Selling

- A guest pays. i1. Shown: \`test/pay.mjs\`
- A discount by hand. Found, not agreed: 2027-01-02, src/total.mjs

## how well

- A sale takes ten seconds. Proposed
- A sale is never counted twice. i1
`;
const DONE = '# Iterations\n\n- i1, accepted 2027-01-01, out as 1.0.0: one till\n';
const far = (at, folder = at.root) => at.run('lib/finish.mjs', {}, [folder]);

test('how far an iteration is comes from its lines, and a tick without a standing proof is not known', () => {
  const at = make({ files: { '.aep/finish.md': PAGE, '.aep/features/selling.md': LIST, '.aep/iterations.md': DONE, 'test/pay.mjs': '' } });
  const said = far(at).out;
  assert.match(said, /Shop: iteration 2, for two tills\. Becomes 1\.1\.0\. Agreed 2027-01-03 with 4 lines, now 6\. Done: 2 of 5 that must, 0 of 1 that may; 2 ticked but not known; 1 in repair\. Waiting: 1 for the next iteration, 1 for someday\. Accepted before: 2 features, 2 not known\./);
  assert.match(said, /In repair:\n- A till opens\n/);
  assert.match(said, /The day closes once \(test\/gone\.mjs is gone\)\n- A receipt prints \(nothing shows it\)\n- A discount by hand \(nothing shows it\)\n- A sale is never counted twice/);
  assert.match(said, /Open:\n- A refund names who gave it\n- A sound when it is paid/);
  assert.match(at.start('rules'), /finish-line\.md/);
  assert.match(at.start('rules'), /Done: 2 of 5 that must/);
  assert.match(at.start('notes'), /by area[^\n]*\n- `\.aep\/features\/selling\.md`: selling is changed; for src\/ \(2\)/);
});

test('a draft is called one, the empty form counts nothing, and a project without a page hears nothing', () => {
  const at = make();
  assert.equal(far(at).code, 1);
  assert.doesNotMatch(at.start('rules'), /finish/);
  at.put({ '.aep/finish.md': fs.readFileSync(path.join(HERE, 'forms/finish.md'), 'utf8'), '.aep/features/selling.md': fs.readFileSync(path.join(HERE, 'forms/features.md'), 'utf8') });
  assert.match(far(at).out, /A draft: the person has not agreed to it yet\. Done: 0 of 0 that must\. Waiting: 0 for the next iteration, 0 for someday\.\n$/);
});

test('someone else\'s project: the person\'s own part stands outside, and is found', () => {
  const at = make({ address: 'ben/tool' });
  const page = path.join(at.env.AEP_HOME, 'outside/ben-tool/finish.md');
  fs.mkdirSync(path.dirname(page), { recursive: true });
  fs.writeFileSync(page, PAGE);
  assert.match(far(at).out, /outside\/ben-tool\n[\s\S]*Done: 1 of 5|outside\/ben-tool\n[\s\S]*Done: 0 of 5/);
  assert.match(at.start('rules'), /outside\/ben-tool\/ holds/);
  assert.equal(at.git('status', '--short'), '');
});

test('the two pages change no result of the check', () => {
  const at = make({ files: { '.aep/project.md': '- check: node -e 0\n' } });
  assert.equal(at.run('lib/check.mjs', {}, [at.root]).code, 0);
  at.git('switch', '-qc', 'wish');
  at.put({ '.aep/finish.md': PAGE, '.aep/features/selling.md': LIST, '.aep/iterations.md': DONE });
  at.git('add', '-A'); at.git('commit', '-qm', 'a wish'); at.git('switch', '-q', 'main');
  assert.equal(at.wall('git merge wish'), null);
  at.git('switch', '-q', 'wish');
  at.put({ 'src/total.mjs': 'export const total = 2;\n' });
  at.git('commit', '-qam', 'more'); at.git('switch', '-q', 'main');
  assert.match(at.wall('git merge wish'), /check/);
});

test('the private page shows a project\'s finish line, without what is private', () => {
  const at = make({ files: { '.aep/finish.md': `${PAGE}\n## private\n\n- the landlord\n`, '.aep/features/selling.md': LIST, '.aep/iterations.md': DONE, 'test/pay.mjs': '' } });
  fs.mkdirSync(at.env.AEP_HOME, { recursive: true });
  fs.writeFileSync(path.join(at.env.AEP_HOME, 'projects.md'), `- shop: ${at.root.replaceAll('\\', '/')}\n`);
  const its = at.run('lib/shelf.mjs', {}, ['lay']);
  assert.equal(its.code, 0, its.err);
  const page = fs.readFileSync(path.join(at.env.AEP_HOME, 'state/page/projects/shop.md'), 'utf8');
  assert.match(page, /## finish line\n\nShop: iteration 2[\s\S]*Done: 2 of 5[\s\S]*pay by card[\s\S]*## what it does[\s\S]*A guest pays/);
  assert.doesNotMatch(page, /landlord/);
  for (const one of ['finish', 'features', 'job']) assert.ok(fs.existsSync(path.join(at.env.AEP_HOME, `state/page/forms/${one}.md`)));
});

test('a line has a few words in bold and a sentence; one without bold is all title', async () => {
  const { named } = await import('../lib/finish.mjs');
  assert.deepEqual(named('[x] **A guest pays**: At either till, by card. Shown: `test/pay.mjs`'), { title: 'A guest pays', text: 'At either till, by card' });
  assert.deepEqual(named('[ ] **A guest pays:** At either till. Added: why'), { title: 'A guest pays', text: 'At either till' });
  assert.deepEqual(named('[ ] A receipt prints. Shown: `test/pay.mjs`'), { title: 'A receipt prints', text: '' });
});
