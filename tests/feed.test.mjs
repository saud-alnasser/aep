// The board away from its computer: what is sent, how several computers become one board, and the pages that show it.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { after, test } from 'node:test';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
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
  const quiet = { at: now - 3_600_000, main: 5, cards: [card('mail', 'work', { now: 'Writing', crew: 2, thread: 'on' })] };
  const one = shown(join([row('tower', quiet)], now)).mail;
  assert.equal(one.now, undefined);
  assert.equal(one.crew, undefined);
  assert.equal(one.rests, now - 3_600_000);
  const two = shown(join([row('tower', quiet), row('laptop', { main: 1, cards: [card('mail', 'open')] })], now)).mail;
  assert.equal(two.now, undefined);
  assert.equal(join([{ place: 'tower', at: now, trouble: 'Its folder is not there.' }], now), null);
});

/** What is set while this process itself reads an invented project. */
const live = (at) => Object.assign(process.env, { AEP_TEST_ROOT: at.top, AEP_HOME: at.env.AEP_HOME, CLAUDE_CONFIG_DIR: at.env.CLAUDE_CONFIG_DIR, GIT_CONFIG_GLOBAL: at.env.GIT_CONFIG_GLOBAL, GIT_CONFIG_NOSYSTEM: '1' });

test('what goes to Claude is without what is private or opens on this computer alone', async () => {
  const at = toy({ files: { '.aep/finish.md': '# Shop: iteration 1, a till\n\n- agreed: 2027-01-03, 1 lines\n\n## must\n\n- [ ] Pay by card\n\n## private\n\n- the landlord\n', '.aep/project.md': '- try: http://localhost:3000\n', 'a.png': 'x', '.aep/jobs/1-till.md': '# The till\n\n## goal\n\n- serves: Pay by card\n- needs you: look at a.png\n' } });
  all.push(at); live(at);
  const { shown: sent } = await import('../lib/feed.mjs');
  const { text } = await sent(at.root);
  assert.match(text, /Pay by card/);
  assert.doesNotMatch(text, /landlord|localhost/);
  const asks = JSON.parse(text).iterations[0].cards[0];
  assert.deepEqual([asks.look, asks.asks?.[0].text, asks.files], ['ask', 'look at a.png', undefined], 'a picture on this computer can only be asked about');
});

test('the page for Claude holds nothing of a project, asks for no program, and its code is whole', async () => {
  const { page } = await import('../lib/feed.mjs');
  const whole = page();
  assert.match(whole, /<title>Board<\/title>/);
  assert.doesNotMatch(whole, /Pay by card|[A-Z]:[\\/]Users|use\('desktop'\)|Install on this computer/);
  for (const [, code] of whole.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(code);
});

const FINISH = (...lines) => ({ '.aep/finish.md': `# Shop: iteration 1, a till\n\n- agreed: 2027-01-03, 1 lines\n\n## must\n\n${lines.map((one) => `- [ ] ${one}\n`).join('')}` });
const ADDRESS = 'https://claude.ai/artifact/abc';
const SHEET = 'https://claude.ai/artifact/sheet';
/** An invented project whose chat runs in the app, and what it hears. */
function inApp(files = FINISH('Pay by card')) {
  const at = toy({ files }); all.push(at);
  Object.assign(at.env, { AEP_CLAUDE: path.join(HERE, 'tests/claude.mjs'), AEP_KEEP_FAST: '60', CLAUDE_CODE_ENTRYPOINT: 'claude-desktop', CLAUDE_CODE_SESSION_ID: 'one' });
  const feed = (...args) => at.run('lib/feed.mjs', {}, args);
  const notes = path.join(at.env.AEP_HOME, 'state/board/pages.json');
  const list = (text) => { fs.mkdirSync(at.env.AEP_HOME, { recursive: true }); fs.writeFileSync(path.join(at.env.AEP_HOME, 'projects.md'), text); };
  return { ...at, at, feed, notes, list, hears: (more = {}) => at.start('job', { source: 'startup', ...more }), ends: (more) => at.end(more)?.reason ?? '' };
}
/** The Sheet that the played Claude holds, and one computer's column of it as the page reads it. */
const sheet = (at) => { try { return JSON.parse(fs.readFileSync(path.join(at.top, 'sheet.json'), 'utf8')); } catch { return { sheets: {}, calls: 0 }; } };
const column = (rows, x = 0) => { const text = (i) => rows[i][x].replace(/^'/, ''); const head = JSON.parse(text(1)); return { ...head, state: JSON.parse(inflateRawSync(Buffer.from(Array.from({ length: head.parts }, (_, i) => text(i + 2)).join(''), 'base64')).toString()) }; };
const until = async (is, what, ms = 15_000) => { const end = Date.now() + ms; for (;;) { let its; try { its = is(); } catch { its = null; } if (its) return its; if (Date.now() > end) throw new Error(`never came: ${what}`); await new Promise((done) => { setTimeout(done, 50); }); } };
const titles = (its) => its.state.iterations.flatMap((one) => one.cards).map((one) => one.title);

test('a chat that starts hears that the Board is missing, with all it needs to make it', () => {
  const its = inApp();
  its.env.CLAUDE_CODE_ENTRYPOINT = 'cli';
  assert.doesNotMatch(its.hears(), /Board in Claude/, 'a terminal has no Claude project');
  its.env.CLAUDE_CODE_ENTRYPOINT = 'claude-desktop';
  assert.match(its.hears(), /no Board in Claude yet[\s\S]*First ask the person once/, 'the first time it is a question');
  its.list(`- shop: ${its.root.replaceAll('\\', '/')}\n`);
  assert.match(its.hears(), /part of this job[\s\S]*don't ask[\s\S]*feed\.mjs/);
  assert.doesNotMatch(its.hears({ source: 'compact' }), /Board in Claude/);
  const first = its.feed();
  assert.equal(first.err, '');
  assert.match(first.out, /create_from_type[\s\S]*"Board data"[\s\S]*sheet <its address>/);
  const steps = its.feed('sheet', SHEET);
  assert.equal(steps.err, '');
  for (const one of ['title "Board"', 'declare_capabilities', '"Claude Docs"', 'feed.mjs" up <its address>', 'Custom view']) assert.ok(steps.out.includes(one), one);
  const html = /([^\s"]+\.aep\/scratch\/board\/index\.html)/.exec(steps.out)[1];
  assert.match(fs.readFileSync(html, 'utf8'), /const SHEET = \{"id":"sheet-1","node":"node-1","name":"shop"\}/);
  assert.deepEqual(titles(column(sheet(its).sheets.shop)), ['Pay by card'], 'the page has something to show from the start');
  its.env.CLAUDE_CODE_SESSION_ID = 'two';
  assert.match(its.feed().err, /Another chat/, 'two that start together make one page');
  assert.equal(its.feed('up', 'https://example.com/x').code, 1);
  assert.equal(its.feed('up', ADDRESS).code, 0);
  its.git('worktree', 'add', '-q', '-b', 'calm', '.claude/worktrees/calm');
  assert.doesNotMatch(its.hears({ cwd: path.join(its.root, '.claude/worktrees/calm') }), /no Board/, 'in a work folder it is the same project');
  fs.writeFileSync(its.notes, fs.readFileSync(its.notes, 'utf8').replace(/"mark": "\w+"/, '"mark": "old"'));
  assert.match(its.hears(), /older than AEP/);
  const notes = JSON.parse(fs.readFileSync(its.notes, 'utf8'));
  fs.writeFileSync(its.notes, JSON.stringify({ ...notes, shop: { ...notes.shop, root: path.join(its.top, 'where-it-was') } }));
  assert.match(its.hears(), /put up for the folder \S+where-it-was, so nothing is saved/, 'the project was moved');
  fs.writeFileSync(its.notes, JSON.stringify(notes));
  const again = its.feed().out;
  assert.match(again, /get_artifact` of \S+artifact\/abc[\s\S]*base_version/);
  assert.doesNotMatch(again, /title "Board"/, 'never a second page');
  its.feed('up', 'gone');
  assert.match(its.hears(), /no Board in Claude yet/);
  its.feed('up', 'none');
  assert.doesNotMatch(its.hears(), /Board in Claude/, 'they want none');
});

test('of somebody else\'s project it is always a question', () => {
  const its = inApp();
  its.list('- other: C:/elsewhere\n');
  its.git('remote', 'set-url', 'origin', 'https://github.com/bob/bakery.git');
  assert.match(its.hears(), /First ask the person once/);
});

test('the Board keeps itself up to date: no chat is told anything, and what moved is saved by itself', async () => {
  const its = inApp();
  its.feed('sheet', SHEET); its.feed('up', ADDRESS);
  const hook = () => its.run('claude/hooks/note.mjs', { hook_event_name: 'UserPromptSubmit', session_id: 's1', transcript_path: its.record, cwd: its.root, prompt: 'hello' });
  assert.equal(hook().out, ''); hook(); // two at once: one of them goes on
  const state = path.join(its.env.AEP_HOME, 'state/board');
  const note = () => JSON.parse(fs.readFileSync(path.join(state, fs.readdirSync(state).find((one) => /^keep-\w+\.json$/.test(one))), 'utf8'));
  const { pid } = await until(() => note().pid && note(), 'the program');
  its.put(FINISH('Pay by card', 'A receipt'));
  assert.equal(its.ends(), '', 'the chat has nothing to do for it');
  await until(() => titles(column(sheet(its).sheets.shop)).includes('A receipt'), 'the new card');
  assert.equal(note().pid, pid, 'one program, however many hooks');
  // What can't be saved is tried again, is told to a chat that starts, and is there once it can.
  const file = path.join(its.top, 'sheet.json');
  fs.writeFileSync(file, JSON.stringify({ ...sheet(its), refuse: 'the connector is off' }));
  its.put(FINISH('Pay by card', 'A receipt', 'A bell'));
  await until(() => note().failed > 3, 'failures'); hook();
  assert.match(its.hears(), /no longer up to date: the connector is off/);
  fs.writeFileSync(file, JSON.stringify({ ...sheet(its), refuse: undefined }));
  await until(() => titles(column(sheet(its).sheets.shop)).includes('A bell'), 'the card after the failure', 40_000);
  // Nothing goes on: it ends by itself, and the next hook starts one anew.
  const { calls } = sheet(its);
  await until(() => note().pid === 0, 'its end', 60_000).catch((error) => { throw new Error(`${error.message}: ${JSON.stringify(note())}`); });
  assert.equal(sheet(its).calls, calls, 'nothing new, nothing saved');
  hook();
  const next = await until(() => note().pid && note(), 'one anew');
  assert.notEqual(next.pid, pid);
  its.feed('up', 'none');
  await until(() => note().pid === 0, 'the end where they want none');
});

test('work on a project from a chat that stands elsewhere keeps that project\'s Board going', async () => {
  const its = inApp({ ...FINISH('Pay by card'), '.aep/project.md': '- check: node --version\n' });
  its.feed('sheet', SHEET); its.feed('up', ADDRESS);
  const state = path.join(its.env.AEP_HOME, 'state/board');
  const away = path.join(its.top, 'other'); fs.mkdirSync(away); its.git('init', '-q', '-b', 'main', away);
  const stirs = () => fs.readdirSync(state).filter((one) => /^keep-\w+\.json\.stir$/.test(one)).map((one) => path.join(state, one));
  const hears = (what, act) => { stirs().forEach((one) => fs.rmSync(one)); act(); assert.equal(stirs().length, 1, what); };
  const root = its.root.replaceAll('\\', '/');
  its.run('claude/hooks/note.mjs', { hook_event_name: 'Stop', session_id: 's1', transcript_path: its.record, cwd: away }, [], away);
  assert.deepEqual(stirs(), [], 'the hooks know only where the chat stands');
  hears('a job begins', () => assert.equal(its.run('lib/job.mjs', {}, ['A bell']).err, ''));
  const work = `${root}/.aep/worktrees/a-bell`;
  hears('a commit', () => assert.equal(its.wall(`git -C ${work} commit -qm x`, { cwd: away }), null));
  hears('a check', () => { its.git('-C', work, 'add', '-A'); its.git('-C', work, 'commit', '-qm', 'page'); assert.match(its.run('lib/check.mjs', {}, [work], away).out, /Passed/); });
  hears('a merge', () => assert.equal(its.wall(`cd ${root} && git merge a-bell`, { cwd: away }), null));
  const note = () => JSON.parse(fs.readFileSync(stirs()[0].replace(/\.stir$/, ''), 'utf8'));
  await until(() => titles(column(sheet(its).sheets.shop)).includes('A bell') || note().saved, 'the program saved it');
  stirs().forEach((one) => fs.rmSync(one)); its.wall('git status', { cwd: its.root }); assert.deepEqual(stirs(), [], 'a look is no work');
  its.feed('up', 'none'); await until(() => note().pid === 0, 'its end').catch(() => {});
});

test('a job that is done says what its project\'s Board still needs, wherever the chat stands', () => {
  const its = inApp({ ...FINISH('Pay by card'), '.aep/jobs/new-aep.md': '# Newer AEP\n\n## goal\n\n- serves: none\n' });
  its.list(`- shop: ${its.root.replaceAll('\\', '/')}\n`);
  const away = path.join(its.top, 'other'); fs.mkdirSync(away); its.git('init', '-q', '-b', 'main', away);
  const done = () => { const { out, err } = its.run('lib/job.mjs', {}, ['done', path.join(its.root, '.aep/jobs/new-aep.md')], away); assert.equal(err, ''); return out; };
  assert.match(done(), /Once it is in main, with \S+shop as the folder[\s\S]*no Board in Claude yet[\s\S]*don't ask[\s\S]*feed\.mjs/);
  its.feed('sheet', SHEET); its.feed('up', ADDRESS);
  assert.doesNotMatch(done(), /Board/, 'it stands and is as new as AEP');
  fs.writeFileSync(its.notes, fs.readFileSync(its.notes, 'utf8').replace(/"mark": "\w+"/, '"mark": "old"'));
  assert.match(done(), /Once it is in main[\s\S]*older than AEP/);
  its.env.CLAUDE_CODE_ENTRYPOINT = 'cli'; assert.doesNotMatch(done(), /Board/);
});

test('another project in a folder of the same name never shows on this one\'s board', async () => {
  const its = inApp(); live(its);
  its.feed('sheet', SHEET); its.feed('up', ADDRESS);
  const { sheetOf, whose } = await import('../lib/pages.mjs');
  assert.equal(whose(its.root).name, 'shop');
  const other = path.join(its.top, 'client', path.basename(its.root)); fs.mkdirSync(other, { recursive: true });
  its.git('init', '-q', '-b', 'main', other); its.git('-C', other, 'remote', 'add', 'origin', 'https://github.com/bob/shop.git');
  assert.match(whose(other).name, /^shop-\w{6}$/);
  const { keep } = await import('../lib/keep.mjs');
  keep(other);
  assert.deepEqual(fs.readdirSync(path.join(its.env.AEP_HOME, 'state/board')).filter((one) => /^keep-/.test(one)), [], 'nobody was asked about that one, so nothing of it is saved');
  assert.notEqual(sheetOf('my app').name, sheetOf('my-app').name);
  assert.notEqual(sheetOf(`${'a'.repeat(60)}b`).name, sheetOf(`${'a'.repeat(60)}c`).name);
});

test('each project has its own sheet, each computer its own column, and one apart stands in another Sheet', async () => {
  const its = inApp(); live(its); process.env.AEP_CLAUDE = its.env.AEP_CLAUDE;
  const { cells, save } = await import('../lib/sheet.mjs');
  const to = (name) => ({ id: 'sheet-1', node: 'node-1', name });
  const what = (place, title, at = Date.now()) => ({ v: 1, place, main: 1, works: false, at, text: JSON.stringify({ iterations: [{ cards: [{ title }] }], loose: [] }) });
  await save(to('shop'), what('tower', 'bread')); await save(to('bakery'), what('tower', 'cake')); await save(to('shop'), what('laptop', 'tea'));
  await save(to('shop'), what('tower', 'rye')); // the same one again: its own column, no second
  const { sheets } = sheet(its);
  assert.deepEqual([titles(column(sheets.shop)), titles(column(sheets.shop, 1)), sheets.shop[1].length, titles(column(sheets.bakery))], [['rye'], ['tea'], 2, ['cake']]);
  assert.doesNotMatch(JSON.stringify(sheets.shop), /cake/);
  // Somebody wrote in between: it reads anew and writes then.
  fs.writeFileSync(path.join(its.top, 'sheet.json'), JSON.stringify({ ...sheet(its), between: true }));
  await save(to('shop'), what('tower', 'oat'));
  assert.deepEqual(titles(column(sheet(its).sheets.shop)), ['oat']);
  // The column of a computer that is gone for two months is free.
  await save(to('shop'), what('laptop', 'tea', Date.now() - 61 * 86_400_000)); await save(to('shop'), what('desk', 'salt'));
  assert.equal(column(sheet(its).sheets.shop, 1).place, 'desk');
  assert.throws(() => cells({ text: randomBytes(900_000).toString('base64') }), /too large/);
  its.feed('sheet', SHEET, 'alone');
  const notes = JSON.parse(fs.readFileSync(its.notes, 'utf8'));
  assert.ok(notes.shop.sheet); assert.equal(notes['*'], undefined, 'no other project goes there');
});

/** What Claude answers for the sheet of a project: a column for each computer, after a notice. */
function answer(all) {
  const rows = {};
  all.forEach(({ text, broken, ...head }, x) => { const parts = deflateRawSync(text).toString('base64').match(/.{1,40}/g); [JSON.stringify({ ...head, parts: parts.length }), ...(broken ? ['!'] : parts)].forEach((one, i) => { (rows[i + 1] ??= Array(all.length).fill(null))[x] = one; }); });
  return { content: [{ type: 'text', text: '<artifact-content-authored-by-others/>' }, { type: 'text', text: JSON.stringify({ verdict: 'allow', value: { rows } }) }] };
}

/** away.js as the page runs it, with Claude and the clock played. */
async function away(can = 'available', own = { id: 'sheet-1', node: 'node-1', name: 'shop' }) {
  const sent = []; let heard; let drawn; const asked = []; let allowed;
  const element = () => ({ setAttribute() {}, append() {}, before() {}, hidden: false, textContent: '', classList: { toggle() {}, add() {} }, children: [{}, {}], parentNode: null });
  const made = []; const named = {};
  const may = { can };
  const play = {
    make: () => { const one = element(); made.push(one); return one; }, clock: (at) => `at ${at}`, take: (state) => { drawn = state; }, setInterval() {}, setTimeout: (then, ms) => { if (ms < 1000) then(); return 1; }, clearTimeout() {},
    document: { querySelector: element, head: element(), body: element(), getElementById: (id) => (named[id] ??= element()) },
    SHEET: own, atob, Blob, Response, DecompressionStream, Uint8Array, TextEncoder,
    claude: { use: async (what) => (what === 'mcp' ? { watchTool: (...args) => { asked.push(args.slice(0, 3)); heard = args[3]; }, callTool: async () => allowed } : { canSendToClaude: async () => may.can, anchorFor: async () => 'a', create: async (one) => { sent.push(one); return { threadId: 't' }; }, reply: async (id, text) => sent.push({ id, text }), sendToClaude: async (one) => sent.push({ ...one, last: true }) }) },
  };
  const code = `let door = null;\n${fs.readFileSync(path.join(HERE, 'lib/board/join.js'), 'utf8')}\n${fs.readFileSync(path.join(HERE, 'lib/board/away.js'), 'utf8')}\nreturn () => door;`;
  const door = new Function(...Object.keys(play), code)(...Object.values(play));
  const settle = () => new Promise((done) => { setImmediate(done); });
  /** What comes packed is unpacked beside this, which takes its time on a busy computer. */
  const until = async (seen) => { for (const end = Date.now() + 5000; !seen() && Date.now() < end;) await new Promise((done) => { setTimeout(done, 5); }); await settle(); };
  await settle();
  return { door, sent, may, settle, named, line: () => made[1].textContent, press: () => made[2], drawn: () => drawn, asked, allow: (rows) => { allowed = answer(rows); },
    heard: async (rows) => { const old = { drawn, line: made[1].textContent }; heard({ type: 'data', result: answer(rows) }); await until(() => drawn !== old.drawn || made[1].textContent !== old.line || !rows.length); await settle(); }, until, fails: async (code) => { heard({ type: 'error', error: { code, message: code } }); await settle(); } };
}

test('the page says how old it is, and what it shows before anything came', async () => {
  const its = await away();
  assert.deepEqual(its.asked.map(([, , ask]) => [ask.payload.sheet, ask.container.id]), [['shop', 'sheet-1']], 'it reads its own project and no other');
  await its.heard([]);
  assert.match(its.named.none.children[0].textContent, /Nothing here yet/);
  const at = Date.now() - 7200_000;
  const text = JSON.stringify(row('tower', { cards: [card('mail', 'work', { now: 'Writing' })] }).state);
  await its.heard([{ place: 'tower', at, main: 1, works: true, text }]);
  assert.match(its.line(), new RegExp(`Nothing has come from your computer since at ${at}`));
  assert.equal(its.drawn().iterations[0].cards[0].now, undefined, 'after two hours nothing looks as if it still ran');
  const fresh = Date.now();
  await its.heard([{ place: 'tower', at: fresh, main: 1, works: true, text }]);
  assert.equal(its.line(), `From your computer, as of at ${fresh}`);
  await its.heard([{ place: 'tower', at: fresh, text, broken: true }]);
  assert.match(its.line(), /could not be read/);
});

test('where Claude does not let the page read, it says why, with the press that helps', async () => {
  const its = await away();
  await its.fails('approval_required');
  assert.match(its.named.none.children[1].textContent, /needs your OK/);
  assert.deepEqual([its.press().textContent, its.press().hidden], ['Allow', false]);
  its.allow([{ place: 'tower', at: Date.now(), main: 1, text: JSON.stringify(row('tower', { cards: [card('mail', 'open')] }).state) }]);
  its.press().onclick();
  await its.until(() => its.drawn());
  assert.equal(its.drawn().iterations[0].cards[0].id, 'mail'); assert.equal(its.press().hidden, true);
  const off = await away(); await off.fails('server_not_connected');
  assert.match(off.named.none.children[1].textContent, /switched off/); assert.equal(off.press().hidden, true);
  const bare = await away('available', null);
  assert.match(bare.named.none.children[1].textContent, /Set up the Board/);
});

test('what the person said goes to the chat once, as one prompt, and waits for a press where Claude wants one', async () => {
  const its = await away('no');
  let end;
  its.door().send('yes, '.repeat(1500)).then((ok) => { end = ok; });
  await its.settle();
  assert.deepEqual([its.sent.length, end, its.press().hidden], [0, undefined, false]);
  its.may.can = 'available';
  await its.press().onclick();
  await its.settle();
  assert.equal(end, true);
  assert.ok(its.sent.length > 1);
  assert.equal(its.sent.filter((one) => one.last).length, 1);
  assert.equal(its.sent.map((one) => one.text).join(''), 'yes, '.repeat(1500));
  assert.ok(its.sent.every((one) => one.text.length <= 3900));
});

test('a project without AEP has its board too: the pages that stand for it in ~/.aep, with nothing written into it', async () => {
  const at = toy({ files: { 'README.md': '# Theirs\n' } }); all.push(at);
  live(at);
  const { shown: sent } = await import('../lib/feed.mjs');
  Object.assign(at.env, { CLAUDE_PID: String(process.pid), CLAUDE_CODE_BRIDGE_SESSION_ID: 'session_01AbC' });
  for (const event of ['SessionStart', 'UserPromptSubmit']) assert.equal(at.run('claude/hooks/note.mjs', { hook_event_name: event, session_id: 's1', transcript_path: at.record, cwd: at.root, source: 'startup', prompt: 'hello' }).code, 0);
  const put = (file, text) => { const its = path.join(at.env.AEP_HOME, file); fs.mkdirSync(path.dirname(its), { recursive: true }); fs.writeFileSync(its, text); };
  fs.mkdirSync(path.join(at.env.CLAUDE_CONFIG_DIR, 'sessions'), { recursive: true });
  fs.writeFileSync(path.join(at.env.CLAUDE_CONFIG_DIR, 'sessions', `${process.pid}.json`), JSON.stringify({ pid: process.pid, sessionId: 's1', cwd: at.root, status: 'busy', entrypoint: 'claude-desktop', name: 'A question', bridgeSessionId: 'session_01Xy' }));
  put('projects.md', `- theirs: ${at.root.replaceAll('\\', '/')}\n`);
  put('wishes.md', '# WISH\n'); put('notes/one.md', '---\nwhen: NOTE\n---\n');
  const look = async () => JSON.parse((await sent(at.root)).text);
  const alone = await look();
  assert.deepEqual([alone.iterations.length, alone.loose.length], [0, 0]);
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
  const more = await look();
  assert.deepEqual(more.iterations.flatMap((one) => one.cards).map((one) => one.title).sort(), ['A door opens', 'See the bread']);
  assert.ok(!more.loose.some((one) => one.title === 'The sign' && one.state !== 'done'));
  assert.equal(more.iterations.find((one) => /i1|iteration 1/i.test(one.name))?.cards.length > 0, true);
  assert.doesNotMatch(JSON.stringify([alone, more]), /WISH|NOTE/);
  assert.ok(!fs.existsSync(path.join(at.root, '.aep')));
  assert.equal(at.git('status', '--porcelain'), '');
});
