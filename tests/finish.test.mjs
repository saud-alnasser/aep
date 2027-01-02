import assert from 'node:assert/strict';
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
const page = (area, title, { iteration, proof, more = '' } = {}) => `---\narea: ${area}\n${iteration ? `iteration: ${iteration}\n` : ''}${proof ? `proof: ${proof}\n` : ''}---\n# ${title}\n\n${more}\n`;
const LIST = {
  '.aep/features/guest-pays.md': page('Selling', 'A guest pays', { iteration: 'i1', proof: '`test/pay.mjs`', more: 'At the till,\nby card or in cash.' }),
  '.aep/features/discount.md': page('Selling', 'A discount by hand', { more: 'Found, not agreed: 2027-01-02' }),
  '.aep/features/ten-seconds.md': page('How well', 'A sale takes ten seconds', { more: 'Proposed' }),
  '.aep/features/once.md': page('How well', 'A sale is never counted twice', { iteration: 'i1' }),
};
const DONE = '# Iterations\n\n- i1, accepted 2027-01-01, out as 1.0.0: one till\n';
const far = (at, folder = at.root) => at.run('lib/finish.mjs', {}, [folder]);

test('how far an iteration is comes from its lines, and a tick without a standing proof is not known', () => {
  const at = make({ files: { '.aep/finish.md': PAGE, ...LIST, '.aep/iterations.md': DONE, 'test/pay.mjs': '' } });
  const said = far(at).out;
  assert.match(said, /Shop: iteration 2, for two tills\. Becomes 1\.1\.0\. Agreed 2027-01-03 with 4 lines, now 6\. Done: 2 of 5 that must, 0 of 1 that may; 2 ticked but not known; 1 in repair\. Waiting: 1 for the next iteration, 1 for someday\. Accepted before: 2 features, 2 not known\./);
  assert.match(said, /In repair:\n- A till opens\n/);
  assert.match(said, /The day closes once \(test\/gone\.mjs is gone\)\n- A receipt prints \(nothing shows it\)\n- A discount by hand \(nothing shows it\)\n- A sale is never counted twice/);
  assert.match(said, /Open:\n- A refund names who gave it\n- A sound when it is paid/);
  assert.match(at.start('rules'), /finish-line\.md/);
  assert.match(at.start('rules'), /Done: 2 of 5 that must/);
});

test('a draft is called one, the empty form counts nothing, and a project without a page hears nothing', () => {
  const at = make();
  assert.equal(far(at).code, 1);
  assert.doesNotMatch(at.start('rules'), /finish/);
  at.put({ '.aep/finish.md': fs.readFileSync(path.join(HERE, 'forms/finish.md'), 'utf8'), '.aep/features/one.md': fs.readFileSync(path.join(HERE, 'forms/features.md'), 'utf8') });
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

test('the features are listed by the program, by area, and what each page says comes along', async () => {
  const { does } = await import('../lib/finish.mjs');
  const at = make({ files: { ...LIST, '.aep/iterations.md': DONE, 'test/pay.mjs': '' } });
  at.put({ '.aep/features/wall.md': page('constructor', 'A wall is built', { proof: 'tried' }) });
  assert.match(far(at).out, /selling 2, constructor 1/, 'an area may be called anything');
  fs.rmSync(path.join(at.root, '.aep/features/wall.md'));
  assert.match(does(path.join(at.root, '.aep')), /^- \*\*A guest pays\*\*: At the till, by card or in cash\. i1\. Shown: `test\/pay\.mjs`$/m);
  const said = at.run('lib/finish.mjs', {}, [at.root, '--features', 'selling']).out.trim().split('\n');
  assert.equal(said.length, 2);
  assert.match(said[0], /features\/discount\.md: A discount by hand \(Selling\), not known: nothing shows it$/);
  assert.match(said[1], /features\/guest-pays\.md: A guest pays \(Selling\)$/);
  assert.equal(at.run('lib/finish.mjs', {}, [at.root, '--features']).out.trim().split('\n').length, 4);
});

test('a feature lies in the folder of its area, and one that moves is not lost', () => {
  const bare = (title) => page('x', title, { iteration: 'i1', proof: 'tried' }).replace(/^area: x\n/m, '');
  const at = make({ files: { '.aep/features/help.md': bare('Somebody gets help'), '.aep/features/selling/pay.md': bare('A guest pays'), '.aep/features/selling/old.md': page('Money', 'A discount', { proof: 'tried' }), '.aep/features/how-well/fast.md': bare('A sale takes ten seconds'), '.aep/features/selling/deep/no.md': bare('Too deep'), '.aep/project.md': '- check: node -e 0\n' } });
  assert.match(far(at).out, /3 features \(other 1, selling 2\)/, 'the folder counts, not a line that says otherwise');
  const list = (...area) => at.run('lib/finish.mjs', {}, [at.root, '--features', ...area]).out.trim().split('\n').map((one) => /features\/(.*)$/.exec(one)[1]);
  for (const name of [['how', 'well'], ['how-well']]) assert.deepEqual(list(...name), ['how-well/fast.md: A sale takes ten seconds (How well)']);
  assert.match(at.run('lib/finish.mjs', {}, [at.root, '--features', 'sales']).out, /No feature stands in "sales"\. Its areas: other, selling/);
  assert.equal(list().length, 4);
  at.git('switch', '-qc', 'move');
  const check = () => { at.git('add', '-A'); at.git('commit', '-qm', 'more'); return at.run('lib/check.mjs', {}, [at.root]).out; };
  fs.mkdirSync(path.join(at.root, '.aep/features/الدفع'));
  fs.renameSync(path.join(at.root, '.aep/features/selling/pay.md'), path.join(at.root, '.aep/features/الدفع/pay.md'));
  assert.doesNotMatch(check(), /before it goes in|is deleted/);
  // Another page of that name is another feature.
  at.put({ '.aep/features/الدفع/pay.md': bare('Something else') });
  assert.match(check(), /features\/selling\/pay\.md is deleted, and no line of finish\.md says "Changes: A guest pays"/);
});

test('a feature that would be lost without a word is named with the check, and stops nothing', () => {
  const at = make({ files: { '.aep/finish.md': PAGE, ...LIST, '.aep/iterations.md': DONE, 'test/pay.mjs': '', '.aep/project.md': '- check: node -e 0\n' } });
  at.git('switch', '-qc', 'close');
  const check = () => { at.git('add', '-A'); at.git('commit', '-qm', 'more', '--allow-empty'); const its = at.run('lib/check.mjs', {}, [at.root]); assert.equal(its.code, 0, its.err); return its.out; };
  assert.doesNotMatch(check(), /before it goes in|A guest pays/);
  const rest = PAGE.replace(/- \[x\] The day closes once.*\n/, '');
  at.put({ '.aep/finish.md': rest });
  fs.rmSync(path.join(at.root, '.aep/features/discount.md'));
  fs.rmSync(path.join(at.root, 'test/pay.mjs'));
  const said = check();
  assert.match(said, /"The day closes once" was done, and now no line and no page/);
  assert.match(said, /features\/discount\.md is deleted, and no line of finish\.md says "Changes: A discount by hand"/);
  assert.match(said, /"A guest pays" has lost its proof: test\/pay\.mjs is gone/);
  at.put({ '.aep/finish.md': rest.replace('## may', '- [x] The price stands. Shown: tried in the shop, 2027-01-04. Changes: A discount by hand, taken out, because it was given away\n\n## may'), '.aep/features/closes.md': page('Selling', 'The day closes once', { iteration: 'i2', proof: 'tried twice, it closed once, 2027-01-04' }), 'test/pay.mjs': '' });
  assert.doesNotMatch(check(), /before it goes in/);
  at.git('switch', '-q', 'main');
  assert.equal(at.wall('git merge close'), null);
  // Accepted: a line that changed or took out something needs no page of its own.
  at.git('merge', '-q', 'close'); at.git('switch', '-qc', 'next');
  at.put({ '.aep/finish.md': fs.readFileSync(path.join(at.root, '.aep/finish.md'), 'utf8').replace(/- \[x\] The price stands.*\n/, '') });
  assert.doesNotMatch(check(), /The price stands/);
});

test('a proof stands or falls by the files it names, also inside a command, and by nothing else', async () => {
  const { lacks } = await import('../lib/finish.mjs');
  const at = make({ files: { 'test/pay.mjs': "test('both tills', x);", 'web/src/cart.test.ts': '' } });
  const of = (proof) => lacks(`Pay. i1. Shown: ${proof}`, at.root);
  for (const one of ['`v1.2.1`', 'opened `shop.example.com`', '`shop.example.com/day.html`', '`node test/pay.mjs "a file.mjs"`', '`test/pay.mjs "both tills"`, and tried']) assert.equal(of(one), null, one);
  for (const one of ['`cd web && npx vitest src/cart.test.ts`', '`npm --prefix web test -- src/cart.test.ts`', '`pnpm --filter shop-web test src/cart.test.ts`']) assert.equal(of(one), null, one);
  assert.equal(of('`cd web && npx vitest src/gone.test.ts`'), 'src/gone.test.ts is gone');
  assert.equal(of('`node test/gone.mjs`'), 'test/gone.mjs is gone');
  assert.equal(of('`gone.test.ts`'), 'gone.test.ts is gone');
});

test('a proof that says there is none, or names a test its file doesn\'t hold, shows nothing', async () => {
  const at = make({ files: { 'test/pay.mjs': "test('both tills', x);\ntest('it\\'s paid', x);\nfor (const way of ALL) test(`paid by ${way} twice`, x);\n", 'test_pay.py': 'class TestPay:\n  def test_tills(self): pass\n' } });
  const { lacks } = await import('../lib/finish.mjs');
  const of = (shown) => lacks(`[x] A guest pays. Shown: ${shown}`, at.root);
  for (const none of ['none', 'None yet', '`none`', 'nothing, no test fits', 'not yet', 'n/a', '-', 'TBD', 'none so far, 2027-01-03', 'nobody tried it, 2027-01-03', 'could not be tried, 2027-01-03']) assert.equal(of(none), 'nothing shows it', none);
  for (const fine of ['nobody saw another\'s order when two guests tried, 2027-01-04', 'none of the tills failed, tried on 2027-01-04', 'nothing was lost in ten tries', 'no-sale drill on 2027-01-04', '`test/pay.mjs "both tills"`', '`test/pay.mjs "it\'s paid"`', '`test/pay.mjs "paid by card twice"`', '`node --test test/pay.mjs`', '`test_pay.py::TestPay::test_tills`', '`test/pay.mjs:12`']) assert.equal(of(fine), null, fine);
  assert.equal(of('`test/pay.mjs "three tills"`'), 'the test "three tills" in test/pay.mjs is gone');
  assert.match(of('`test/pay.mjs "both tills"`, `test/pay.mjs "a refund"`'), /"a refund"/);
  assert.match(of('`test_pay.py::test_card`'), /"test_card"/);
});

test('a proof that is written or touched says what came out and when; an older one that names a test stands', () => {
  const old = '---\niteration: i1\nproof: `test/pay.mjs "both tills"`\n---\n# A guest pays\n\nAt either till.\n';
  const at = make({ files: { '.aep/finish.md': PAGE, '.aep/features/pay.md': old, '.aep/features/rest.md': old.replace('A guest pays', 'A guest rests'), 'test/pay.mjs': "test('both tills', x);", '.aep/project.md': '- check: node -e 0\n' } });
  assert.match(far(at).out, /Accepted before: 2 features\./, 'pages of the old form are known as they are');
  at.git('switch', '-qc', 'job');
  const said = (page, more = {}) => { at.put({ '.aep/features/pay.md': page, ...more }); return far(at).out; };
  assert.match(said(old.replace('At either till.', 'At each of three tills.')), /Before it goes in:\n- "A guest pays": its proof only names a file/);
  const proved = old.replace('At either till.', 'At each of three tills.').replace(/proof: .*/, 'proof: two sales at once at two tills came out as 2 and 4 in the app, 2027-01-04');
  assert.doesNotMatch(said(proved), /Before it goes in|features, \d not known/);
  assert.match(said(proved.replace(', 2027-01-04', '')), /"A guest pays": its proof has no day/);
  assert.match(said(proved.replace(/proof: .*/, 'proof: all 12 tests passed on Windows, 2027-01-04')), /that tests passed says nothing/);
  assert.match(said(`${proved}\nNot shown: three tills at once\n`), /1 not known[\s\S]*A guest pays \(not shown: three tills at once\)/);
  at.put({ '.aep/features/pay.md': proved }); at.git('add', '-A'); at.git('commit', '-qm', 'pay'); at.git('switch', '-q', 'main'); at.git('merge', '-q', 'job'); at.git('switch', '-qc', 'next');
  assert.match(said(proved.replace('three tills', 'four tills')), /it says something else now, and its proof is from before/);
  assert.match(said(proved, { '.aep/finish.md': PAGE.replace('## may', '- [x] A bell rings. Shown: `test/pay.mjs`\n\n## may') }), /"A bell rings": its proof only names a file/);
});

test('a list from before is named, and doesn\'t go without a word', () => {
  const at = make({ files: { '.aep/features.md': '# What it does\n\n- A guest pays. i1\n', '.aep/project.md': '- check: node -e 0\n' } });
  assert.match(far(at).out, /early list/);
  assert.doesNotMatch(at.start('rules'), /early list/, 'a release asks no project to change'); // was: each chat was told to rewrite it
  at.git('switch', '-qc', 'move'); at.git('rm', '-q', '.aep/features.md'); at.git('commit', '-qm', 'gone');
  assert.match(at.run('lib/check.mjs', {}, [at.root]).out, /features\.md is deleted, and no page/);
});

test('the two pages change no result of the check', () => {
  const at = make({ files: { '.aep/project.md': '- check: node -e 0\n' } });
  assert.equal(at.run('lib/check.mjs', {}, [at.root]).code, 0);
  at.git('switch', '-qc', 'wish');
  at.put({ '.aep/finish.md': PAGE, ...LIST, '.aep/iterations.md': DONE });
  at.git('add', '-A'); at.git('commit', '-qm', 'a wish'); at.git('switch', '-q', 'main');
  assert.equal(at.wall('git merge wish'), null);
  at.git('switch', '-q', 'wish');
  at.put({ 'src/total.mjs': 'export const total = 2;\n' });
  at.git('commit', '-qam', 'more'); at.git('switch', '-q', 'main');
  assert.match(at.wall('git merge wish'), /check/);
});

test('the private page shows a project\'s finish line, without what is private', () => {
  const at = make({ files: { '.aep/finish.md': `${PAGE}\n## private\n\n- the landlord\n`, ...LIST, '.aep/features/rent.md': page('Selling', 'Rent a till', { more: 'By the day.\n\n## private\n\n- the landlord' }), '.aep/iterations.md': `${DONE}\n## private\n\n- the landlord\n`, 'test/pay.mjs': '' } });
  fs.mkdirSync(at.env.AEP_HOME, { recursive: true });
  fs.writeFileSync(path.join(at.env.AEP_HOME, 'projects.md'), `- shop: ${at.root.replaceAll('\\', '/')}\n`);
  const its = at.run('lib/shelf.mjs', {}, ['lay']);
  assert.equal(its.code, 0, its.err);
  const shelf = fs.readFileSync(path.join(at.env.AEP_HOME, 'state/page/projects/shop.md'), 'utf8');
  assert.match(shelf, /## finish line\n\nShop: iteration 2[\s\S]*Done: 2 of 5[\s\S]*pay by card[\s\S]*## what it does[\s\S]*A guest pays/);
  assert.doesNotMatch(shelf, /landlord/);
  for (const one of ['finish', 'features', 'job']) assert.ok(fs.existsSync(path.join(at.env.AEP_HOME, `state/page/forms/${one}.md`)));
});

test('a line has a few words in bold and a sentence; one without bold is all title', async () => {
  const { named } = await import('../lib/finish.mjs');
  assert.deepEqual(named('[x] **A guest pays**: At either till, by card. Shown: `test/pay.mjs`'), { title: 'A guest pays', text: 'At either till, by card' });
  assert.deepEqual(named('[ ] **A guest pays:** At either till. Added: why'), { title: 'A guest pays', text: 'At either till' });
  assert.deepEqual(named('[ ] A receipt prints. Shown: `test/pay.mjs`'), { title: 'A receipt prints', text: '' });
});
