// The board away from its computer: what is sent, how several computers become one board, and the pages that show it.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { after, test } from 'node:test';
import { HERE, toy } from './toy.mjs';

const all = [];
after(() => all.forEach((one) => one.away()));
const join = new Function(`${fs.readFileSync(path.join(HERE, 'lib/board/join.js'), 'utf8')}; return join;`)();
const now = Date.UTC(2027, 0, 4, 12);
const card = (id, state, more = {}) => ({ id, state, ...more });
const row = (place, { at = now, main = 0, cards = [], loose = [] }) => ({ place, at, main, state: { id: 'shop', iterations: [{ name: 'i2', cards }], loose } });
const shown = (its) => Object.fromEntries(its.iterations[0].cards.map((one) => [one.id, one]));

test('several computers: done comes from the one that saw main last, work from where it goes on', () => {
  const its = join([
    row('laptop', { main: 5, cards: [card('pay', 'done'), card('mail', 'open'), card('print', 'open')] }),
    row('tower', { main: 1, cards: [card('pay', 'work', { now: 'Testing' }), card('mail', 'work', { now: 'Writing the letter' }), card('print', 'need')], loose: [card('fix', 'work')] }),
  ], now);
  assert.equal(shown(its).pay.state, 'done');
  assert.equal(shown(its).mail.now, 'Writing the letter');
  assert.equal(shown(its).print.state, 'need');
  assert.deepEqual(its.loose.map((one) => one.id), ['fix']);
});

test('a computer that has gone quiet never looks as if it still worked', () => {
  const quiet = { at: now - 600_000, main: 5, cards: [card('mail', 'work', { now: 'Writing', crew: 2, thread: 'on' })] };
  const one = shown(join([row('tower', quiet)], now)).mail;
  assert.equal(one.now, undefined);
  assert.equal(one.crew, undefined);
  assert.equal(one.rests, now - 600_000);
  const two = shown(join([row('tower', quiet), row('laptop', { main: 1, cards: [card('mail', 'open')] })], now)).mail;
  assert.equal(two.now, undefined);
  assert.equal(join([{ place: 'tower', at: now, trouble: 'Its folder is not there.' }], now), null);
});

test('only what changed is sent, without what is private or opens on this computer alone', async () => {
  const at = toy({ files: { '.aep/finish.md': '# Shop: iteration 1, a till\n\n- agreed: 2027-01-03, 1 lines\n\n## must\n\n- [ ] Pay by card\n\n## private\n\n- the landlord\n', '.aep/project.md': '- try: http://localhost:3000\n' } });
  all.push(at);
  Object.assign(process.env, { AEP_TEST_ROOT: at.top, AEP_HOME: at.env.AEP_HOME, CLAUDE_CONFIG_DIR: at.env.CLAUDE_CONFIG_DIR, GIT_CONFIG_GLOBAL: at.env.GIT_CONFIG_GLOBAL, GIT_CONFIG_NOSYSTEM: '1' });
  const list = path.join(at.env.AEP_HOME, 'projects.md');
  fs.mkdirSync(at.env.AEP_HOME, { recursive: true });
  fs.writeFileSync(list, `- shop: ${at.root.replaceAll('\\', '/')}\n- lost: ${at.top.replaceAll('\\', '/')}/nowhere\n`);
  const { feed } = await import('../lib/feed.mjs');
  const told = [];
  const look = feed((one) => told.push(one));
  const next = () => { told.length = 0; look(); return Object.fromEntries(told.map((one) => [one.name, one])); };
  const first = next();
  assert.match(JSON.stringify(first.shop.state), /Pay by card/);
  assert.doesNotMatch(JSON.stringify(first.shop.state), /landlord|localhost/);
  assert.match(first.lost.trouble, /not there/);
  assert.deepEqual(next(), {}, 'nothing new, nothing sent');
  at.put({ '.aep/finish.md': '# Shop: iteration 1, a till\n\n## must\n\n- [ ] Pay by card\n- [ ] A receipt\n' });
  assert.deepEqual(next(), {}, 'a file is read once it lies still');
  assert.match(JSON.stringify(next().shop?.state ?? ''), /A receipt/);
  fs.writeFileSync(list, '');
  assert.ok(next().shop.gone);
});

test('the pages for Claude hold nothing of a project, and a name can\'t bring code along', async () => {
  const { page, small } = await import('../lib/feed.mjs');
  const whole = page();
  assert.match(whole, /claude-artifacts-manifest/);
  assert.doesNotMatch(whole, /Pay by card|[A-Z]:[\\/]Users/);
  for (const [, code] of whole.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(code);
  const one = small('shop', 'https://claude.ai/artifact/abc');
  assert.match(one, /artifact\/abc#shop/);
  assert.doesNotMatch(small('</script><b>', 'https://claude.ai/artifact/abc'), /<\/script><b>/);
});

test('each page of the Board is put up once, and a chat hears when one is missing or old', () => {
  const at = toy(); all.push(at);
  const feed = (...args) => at.run('lib/feed.mjs', {}, args);
  const hears = (source = 'startup') => at.start('job', { source });
  fs.mkdirSync(at.env.AEP_HOME, { recursive: true });
  fs.writeFileSync(path.join(at.env.AEP_HOME, 'projects.md'), `- shop: ${at.root.replaceAll('\\', '/')}\n`);
  assert.doesNotMatch(hears(), /Board/, 'never put there: nothing is said');
  assert.equal(feed('page', 'shop').code, 1);
  assert.ok(fs.existsSync(feed('page').out.trim()));
  assert.equal(feed('up', 'https://example.com/x').code, 1);
  assert.equal(feed('up', 'https://claude.ai/artifact/abc').code, 0);
  assert.match(hears(), /no page of the Board in Claude yet/);
  assert.match(fs.readFileSync(feed('page', 'shop').out.trim(), 'utf8'), /artifact\/abc#shop/);
  assert.equal(feed('page', 'other').code, 1);
  feed('up', 'https://claude.ai/artifact/def', 'shop');
  assert.doesNotMatch(hears(), /Board/);
  assert.match(feed('page', 'shop').out, /artifact\/def holds this already/);
  const notes = path.join(at.env.AEP_HOME, 'state/board/pages.json');
  fs.writeFileSync(notes, fs.readFileSync(notes, 'utf8').replace(/"version": "[^"]+"/g, '"version": "6.2.9"'));
  assert.match(hears(), /the one for all projects and the small one of this project up to date/);
  assert.doesNotMatch(hears('compact'), /Board/);
  feed('page'); feed('page', 'shop');
  assert.doesNotMatch(hears(), /Board/, 'a release that left the page as it was asks for nothing');
});
