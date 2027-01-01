import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const top = fs.mkdtempSync(path.join(os.tmpdir(), 'aep-page-'));
process.env.AEP_HOME = path.join(top, 'home');
const { due, files, isUp, lay, open } = await import('../lib/shelf.mjs');
const put = (name, text) => { const file = path.join(top, name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
test.after(() => fs.rmSync(top, { recursive: true, force: true }));

put('home/wishes.md', '# Wishes\n\n- Prices with two decimals.\n\n## private\n\n- The code of the gate.\n\n## texts\n\n- Short.\n');
put('home/notes/ovens.md', '---\nwhen: ovens\n---\n# Ovens\n');
put('bakery/.aep/rules.md', '- Flour is weighed in grams. <b>\n');
put('bakery/.aep/project.md', '- stage: alpha\n');
put('bakery/.aep/jobs/labels.md', '# Labels\n\n## next\n\n- print one\n');
put('bakery/.aep/worktrees/oven/.aep/jobs/oven.md', '# Oven, still in its work folder\n');
put('bakery/.aep/jobs/done/old.md', '# Old job\n');
put('home/projects.md', `- bakery: ${path.join(top, 'bakery')}\n- gone: ${path.join(top, 'nowhere')}\n`);

test('the page holds the protocol, the wishes and each project, and nothing private', () => {
  const { all } = files();
  assert.match(all['index.html'], /Before you answer/);
  assert.match(all['index.html'], /two decimals[\s\S]*Short\./);
  assert.match(all['projects/bakery.md'], /stage: alpha[\s\S]*in grams[\s\S]*print one/);
  assert.match(all['projects/bakery.md'], /still in its work folder/);
  assert.ok(!all['projects/bakery.md'].includes('Old job'));
  assert.match(all['projects/gone.md'], /treat it as live/);
  assert.ok(!Object.values(all).some((text) => text.includes('code of the gate')));
  assert.ok(all['pages/kinds/games.md'] && all['notes/ovens.md']);
});
test('only what changed goes up, and twice changes nothing', () => {
  assert.equal(lay().first, true);
  isUp('some-slug', 'v1');
  assert.deepEqual([lay().changed, lay().gone], [[], []]);
  const before = lay().stamp;
  put('bakery/.aep/rules.md', '- Flour is weighed in ounces.\n');
  assert.deepEqual(lay().changed.sort(), ['index.html', 'projects/bakery.md', 'protocol.md']);
  assert.notEqual(lay().stamp, before);
  put('home/projects.md', `- bakery: ${path.join(top, 'bakery')}\n`);
  assert.deepEqual(lay().gone, ['projects/gone.md']);
});
test('a chat gets what waits for a yes and the notes with their moment, a thread the whole core', () => {
  const { all } = files();
  assert.match(all['protocol.md'], /What waits for their yes[\s\S]*Finished means it is in main[\s\S]*Merge risk[\s\S]*They said not to[\s\S]*ovens\.md`: ovens/);
  assert.ok(!all['protocol.md'].includes('kinds/games.md'));
  assert.match(all['thread.md'], /kinds\/games\.md/);
});
test('the end of a turn: jobs wait a while, a wish goes up at once, nothing is said twice', () => {
  lay(); isUp('some-slug', 'v2');
  assert.equal(due(), null);
  put('bakery/.aep/jobs/labels.md', '# Labels\n\n## next\n\n- print two\n');
  assert.equal(due(), null);
  assert.match(due(Date.now() + 21 * 60_000), /some-slug/);
  assert.equal(due(Date.now() + 22 * 60_000), null);
  lay(); isUp('some-slug', 'v3');
  put('home/notes/ovens.md', '---\nwhen: ovens and heat\n---\n# Ovens\n');
  assert.match(due(), /waiting\.md/);
  lay(); isUp('some-slug', 'v4');
  put('home/wishes.md', '# Wishes\n\n- Prices with three decimals.\n');
  assert.match(due(), /waiting\.md/);
});
test('the waiting list is never part of what the PC writes', () => {
  assert.ok(!('waiting.md' in files().all));
  assert.ok(!fs.existsSync(path.join(lay().folder, 'waiting.md')));
});
test('a # in a code block, a mark before the text or a space before the heading keep a private part private', () => {
  assert.equal(open('# A\n## private\n\n```bash\n# the gate\nopen 4711\n```\n## B\nz'), '# A\n## B\nz');
  for (const one of ['\uFEFF# private\n4711', ' ## private\n4711', '##\tprivate\n4711']) assert.ok(!open(one).includes('4711'), one);
  put('home/notes/safe.md', '---\nwhen: never\nprivate: yes\n---\n4711\n');
  assert.ok(!('notes/safe.md' in files().all));
});
test('a wish that comes while another thread puts the page up is not lost', () => {
  const mine = lay();
  put('home/wishes.md', '# Wishes\n\n- Prices in whole numbers.\n');
  assert.match(due(), /waiting/);
  lay();
  isUp('some-slug', 'v5', mine.stamp);
  assert.ok(lay().changed.includes('protocol.md'));
});
test('a page that does not open is not asked for at each turn', () => {
  let at = Date.now() + 60 * 60_000;
  let asked = 0;
  for (let i = 0; i < 8; i += 1) { put('bakery/.aep/jobs/labels.md', `# Labels ${i}\n`); if (due(at)) asked += 1; at += 60_000; }
  assert.equal(asked, 1);
});
test('a private part ends at the next heading as high', () => {
  assert.equal(open('# A\n## private\nx\n### deeper\ny\n## B\nz'), '# A\n## B\nz');
});
test('a stamp of digits alone is kept like any other', () => {
  // The files change until such a stamp comes, about one in forty.
  let its = lay();
  for (let i = 0; i < 2000 && !/^[1-9]\d{7}$/.test(its.stamp); i += 1) { put('home/wishes.md', `# Wishes\n\n- Number ${i}.\n`); its = { stamp: files().stamp }; }
  assert.match(its.stamp, /^[1-9]\d{7}$/);
  assert.equal(lay().stamp, its.stamp);
  put('home/wishes.md', '# Wishes\n\n- Another.\n'); lay();
  isUp('some-slug', 'v9', its.stamp);
});
