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
  at.put({ 'a.png': 'x', '.aep/jobs/1-till.md': '# The till\n\n## goal\n\n- serves: Pay by card\n- needs you: look at a.png\n' });
  next(); const asks = next().shop.state.iterations[0].cards[0];
  assert.deepEqual([asks.look, asks.asks?.[0].text, asks.files], ['ask', 'look at a.png', undefined], 'a picture on this computer can only be asked about');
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
  Object.assign(at.env, { CLAUDE_CODE_ENTRYPOINT: 'cli', CLAUDE_CODE_BRIDGE_SESSION_ID: '' });
  fs.mkdirSync(at.env.AEP_HOME, { recursive: true });
  fs.writeFileSync(path.join(at.env.AEP_HOME, 'projects.md'), `- shop: ${at.root.replaceAll('\\', '/')}\n`);
  assert.doesNotMatch(hears(), /Board/, 'a terminal has no Claude project');
  at.env.CLAUDE_CODE_ENTRYPOINT = 'claude-desktop';
  assert.match(hears(), /once and without asking, after the one for all projects/);
  assert.equal(feed('page', 'shop').code, 1);
  assert.ok(fs.existsSync(feed('page').out.trim()));
  assert.equal(feed('up', 'https://example.com/x').code, 1);
  assert.equal(feed('up', 'https://claude.ai/artifact/abc').code, 0);
  assert.match(hears(), /no page of the Board in Claude yet/);
  assert.match(fs.readFileSync(feed('page', 'shop').out.trim(), 'utf8'), /artifact\/abc#shop/);
  assert.equal(feed('page', 'other').code, 1);
  at.env.CLAUDE_CODE_SESSION_ID = 'two';
  assert.match(feed('page', 'shop').err, /Another chat/, 'two that start together make one page');
  feed('up', 'https://claude.ai/artifact/def', 'shop');
  // In a work folder it is the same project.
  at.git('worktree', 'add', '-q', '-b', 'calm', '.claude/worktrees/calm');
  assert.doesNotMatch(at.start('job', { source: 'startup', cwd: path.join(at.root, '.claude/worktrees/calm') }), /Board/);
  assert.doesNotMatch(hears(), /Board/);
  assert.match(feed('page', 'shop').out, /artifact\/def holds this already/);
  const notes = path.join(at.env.AEP_HOME, 'state/board/pages.json');
  fs.writeFileSync(notes, fs.readFileSync(notes, 'utf8').replace(/"version": "[^"]+"/g, '"version": "6.2.9"'));
  assert.match(hears(), /the one for all projects and the small one of this project up to date/);
  assert.doesNotMatch(hears('compact'), /Board/);
  feed('page'); feed('page', 'shop');
  assert.doesNotMatch(hears(), /Board/, 'a release that left the page as it was asks for nothing');
  fs.writeFileSync(path.join(at.env.AEP_HOME, 'projects.md'), ''); fs.writeFileSync(notes, '{}');
  assert.match(hears(), /no page of the Board/, 'a project that stands in no list has one too');
  at.git('remote', 'set-url', 'origin', 'https://github.com/bob/bakery.git');
  assert.match(hears(), /ask the person once/, 'of somebody else\'s it is a question');
  feed('up', 'none');
  assert.doesNotMatch(hears(), /Board/, 'they want none');
});

/** away.js as the page runs it, with Claude, the clock and the reader played. */
async function sender() {
  let clock = now;
  const beats = []; const wrote = []; const child = { stdout: {}, stderr: {} }; let heard; const told = [];
  const on = (its) => (what, then) => { its[what] = then; };
  const its = { on: on(child), stdout: { on: on(child.stdout) }, stderr: { on: on(child.stderr) } };
  const element = () => ({ setAttribute() {}, append() {}, before() {}, replaceChildren() {}, options: [], hidden: false, classList: { toggle() {}, add() {} }, firstChild: {}, lastChild: {} });
  const waits = [];
  const play = {
    make: element, clock: String, take() {}, document: { querySelector: element, head: element(), body: element(), getElementById: element }, location: { hash: '' }, localStorage: { getItem: () => null }, addEventListener() {}, Option: Object,
    setInterval: (then, every) => { if (every === 60_000) beats.push(then); }, setTimeout: (then, after) => { waits.push([then, after]); return waits.length; }, clearTimeout: (one) => { if (one) waits[one - 1] = null; },
    Date: class extends Date { static now() { return clock; } }, crypto: { randomUUID: () => 'one' },
    claude: { use: async (what) => ({ db: { collection: () => ({ onSnapshot() {} }), doc: (name) => ({ set: async (one) => { wrote.push({ name, ...one }); }, delete: async () => {} }) }, desktop: { permissions: { state: async () => 'granted' }, childProcess: { spawn: () => its } }, embed: { input: () => ({}), onInput: (then) => { heard = then; }, emit: (one) => told.push(one) } })[what] },
  };
  const code = `let door = null;\n${fs.readFileSync(path.join(HERE, 'lib/board/join.js'), 'utf8')}\n${fs.readFileSync(path.join(HERE, 'lib/board/away.js'), 'utf8')}\nreturn { door: () => door };`;
  const page = new Function(...Object.keys(play), code)(...Object.values(play));
  const settle = async () => { for (let i = 0; i < 20; i += 1) await null; await new Promise((done) => { setImmediate(done); }); };
  await settle();
  return { ...page, wrote, waits, told, heard: (one) => heard(one), says: async (one) => { child.stdout.data(`${JSON.stringify(one)}\n`); await settle(); }, stops: async () => { child.exit(); await settle(); }, later: async (ms) => { clock += ms; beats.forEach((one) => one()); await settle(); } };
}
const state = { id: 'shop', iterations: [{ name: 'i2', cards: [card('mail', 'work', { now: 1 })] }], loose: [] };

test('a board whose reader has stopped, or whose folder is gone, grows old and is not said to be fresh', async () => {
  const its = await sender();
  const last = () => its.wrote.at(-1).at - now;
  await its.says({ name: 'shop', place: 'tower', state });
  await its.later(60_000);
  assert.equal(last(), 60_000, 'it is read: it is fresh');
  await its.says({ name: 'shop', place: 'tower', trouble: 'Its folder is not there.' });
  await its.later(60_000);
  assert.equal(last(), 0, 'as old as the last look that saw it');
  await its.says({ name: 'shop', place: 'tower', state });
  await its.stops();
  const count = its.wrote.length;
  await its.later(3_600_000);
  assert.equal(its.wrote.length, count);
});

test('what the person said goes once: without a word from the small page it stays, with one it waits for the press', async () => {
  const its = await sender();
  let end;
  its.door().send('yes').then((ok) => { end = ok; });
  assert.equal(its.told[0].say, 'yes');
  its.heard({ heard: 'one' });
  assert.ok(!its.waits.some((one) => one?.[1] === 15_000), 'it is there: no more hurry');
  await null; assert.equal(end, undefined);
  its.heard({ heard: 'one', ok: true });
  await null; await null; assert.equal(end, true);
  its.door().send('no').then((ok) => { end = ok; });
  its.waits.findLast((one) => one?.[1] === 15_000)[0]();
  await null; await null; assert.equal(end, false);
});

test('before anything was sent, the page says what is missing, and for which project', () => {
  const away = fs.readFileSync(path.join(HERE, 'lib/board/away.js'), 'utf8');
  for (const one of ['Your computer has sent nothing yet', 'No board for ${name} yet', 'Last heard from']) assert.ok(away.includes(one), one);
});

test('a project without AEP has its board too: its threads, and the pages that stand for it in ~/.aep, with nothing written into it', async () => {
  const at = toy({ files: { 'README.md': '# Theirs\n' } }); all.push(at);
  Object.assign(process.env, { AEP_TEST_ROOT: at.top, AEP_HOME: at.env.AEP_HOME, CLAUDE_CONFIG_DIR: at.env.CLAUDE_CONFIG_DIR, GIT_CONFIG_GLOBAL: at.env.GIT_CONFIG_GLOBAL });
  const { feed } = await import('../lib/feed.mjs');
  Object.assign(at.env, { CLAUDE_PID: String(process.pid), CLAUDE_CODE_BRIDGE_SESSION_ID: 'session_01AbC' });
  for (const event of ['SessionStart', 'UserPromptSubmit']) assert.equal(at.run('claude/hooks/note.mjs', { hook_event_name: event, session_id: 's1', transcript_path: at.record, cwd: at.root, source: 'startup', prompt: 'hello' }).code, 0);
  const put = (file, text) => { const its = path.join(at.env.AEP_HOME, file); fs.mkdirSync(path.dirname(its), { recursive: true }); fs.writeFileSync(its, text); };
  fs.mkdirSync(path.join(at.env.CLAUDE_CONFIG_DIR, 'sessions'), { recursive: true });
  fs.writeFileSync(path.join(at.env.CLAUDE_CONFIG_DIR, 'sessions', `${process.pid}.json`), JSON.stringify({ pid: process.pid, sessionId: 's1', cwd: at.root, status: 'busy', entrypoint: 'claude-desktop', name: 'A question', bridgeSessionId: 'session_01Xy' }));
  put('projects.md', `- theirs: ${at.root.replaceAll('\\', '/')}\n`);
  put('wishes.md', '# WISH\n'); put('notes/one.md', '---\nwhen: NOTE\n---\n');
  const said = []; const look = () => { said.length = 0; feed((one) => said.push(one))(); return said[0].state; };
  const alone = look();
  assert.deepEqual([alone.iterations.length, alone.loose.length], [0, 1]);
  const name = path.basename(at.root);
  put(`outside/${name}/finish.md`, '# Theirs: iteration 1, a door\n\n- agreed: 2027-01-01, 1 line\n\n## must\n\n- [ ] A door opens\n');
  put(`outside/${name}/jobs/1-door.md`, '# The door\n\n## goal\n\n- serves: A door opens\n');
  put(`outside/${name}/features/see.md`, '---\narea: shop\niteration: i1\n---\n# See the bread\n');
  put(`outside/${name}/iterations.md`, '# Iterations\n\n- i1, accepted 2026-12-01, out as 1.0.0: bread\n');
  put(`outside/${name}/jobs/done/0-sign.md`, '# The sign\n\n## goal\n\n- serves: nothing\n');
  const first = at.git('rev-parse', 'HEAD').trim();
  put(`outside/${name}/project.md`, `- stage: beta\n- seen: ${first}\n`);
  put(`outside/${name}/notes/odd.md`, '---\nwhen: the door sticks\n---\n');
  assert.doesNotMatch(at.start('rules'), /came into its main/);
  at.put({ 'README.md': '# Theirs, more\n' }); at.git('commit', '-qam', 'more');
  assert.match(at.start('rules'), /stage: beta[\s\S]*1 change came into its main/);
  put(`outside/${name}/rules.md`, '- Branches are named help/<what>.\n');
  assert.match(at.start('rules'), /outside\/[^/]+\/rules\.md, which only the person has[\s\S]*help\/<what>/);
  assert.match(at.start('notes'), /outside\/[^/]+\/notes\/odd\.md`: the door sticks/);
  const more = look();
  assert.deepEqual(more.iterations.flatMap((one) => one.cards).map((one) => one.title).sort(), ['A door opens', 'See the bread']);
  assert.ok(!more.loose.some((one) => one.title === 'The sign' && one.state !== 'done'));
  assert.equal(more.iterations.find((one) => /i1|iteration 1/i.test(one.name))?.cards.length > 0, true);
  assert.doesNotMatch(JSON.stringify([alone, more]), /WISH|NOTE/);
  assert.ok(!fs.existsSync(path.join(at.root, '.aep')));
  assert.equal(at.git('status', '--porcelain'), '');
});
