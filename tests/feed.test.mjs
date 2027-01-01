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
  const { text } = sent(at.root);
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
/** An invented project whose chat runs in the app, and what it hears. */
function inApp(files = FINISH('Pay by card')) {
  const at = toy({ files }); all.push(at);
  Object.assign(at.env, { CLAUDE_CODE_ENTRYPOINT: 'claude-desktop', CLAUDE_CODE_SESSION_ID: 'one' });
  const feed = (...args) => at.run('lib/feed.mjs', {}, args);
  const notes = path.join(at.env.AEP_HOME, 'state/board/pages.json');
  const list = (text) => { fs.mkdirSync(at.env.AEP_HOME, { recursive: true }); fs.writeFileSync(path.join(at.env.AEP_HOME, 'projects.md'), text); };
  return { ...at, at, feed, notes, list, hears: (more = {}) => at.start('job', { source: 'startup', ...more }), ends: (more) => at.end(more)?.reason ?? '' };
}
/** The chat does the call it was told, and Claude answers with the version. */
const sends = (its, said, version) => { const files = JSON.parse(/files (\[.*?\}\])/.exec(said)[1]); its.chat.use('mcp__claude-artifacts__db_write_files', { slug: ADDRESS, files }, { result: { content: [{ type: 'text', text: JSON.stringify({ results: [{ version }] }) }] } }); return files[0]; };

test('a chat that starts hears that the Board is missing, with all it needs to make it', () => {
  const its = inApp();
  its.env.CLAUDE_CODE_ENTRYPOINT = 'cli';
  assert.doesNotMatch(its.hears(), /Board in Claude/, 'a terminal has no Claude project');
  its.env.CLAUDE_CODE_ENTRYPOINT = 'claude-desktop';
  assert.match(its.hears(), /no Board in Claude yet[\s\S]*First ask the person once/, 'the first time it is a question');
  its.list(`- shop: ${its.root.replaceAll('\\', '/')}\n`);
  assert.match(its.hears(), /part of this job[\s\S]*don't ask[\s\S]*feed\.mjs/);
  assert.doesNotMatch(its.hears({ source: 'compact' }), /Board in Claude/);
  const steps = its.feed();
  assert.equal(steps.err, '');
  for (const one of ['title "Board"', 'declare_capabilities', 'db_write_files', 'feed.mjs" up <its address>', 'Custom view']) assert.ok(steps.out.includes(one), one);
  for (const [, file] of steps.out.matchAll(/([^\s"]+\.aep\/scratch\/board\/\w+\.(?:html|json))/g)) assert.ok(fs.existsSync(file), file);
  its.env.CLAUDE_CODE_SESSION_ID = 'two';
  assert.match(its.feed().err, /Another chat/, 'two that start together make one page');
  assert.equal(its.feed('up', 'https://example.com/x').code, 1);
  assert.equal(its.feed('up', ADDRESS).code, 0);
  its.git('worktree', 'add', '-q', '-b', 'calm', '.claude/worktrees/calm');
  assert.doesNotMatch(its.hears({ cwd: path.join(its.root, '.claude/worktrees/calm') }), /no Board/, 'in a work folder it is the same project');
  fs.writeFileSync(its.notes, fs.readFileSync(its.notes, 'utf8').replace(/"mark": "\w+"/, '"mark": "old"'));
  assert.match(its.hears(), /older than AEP/);
  const again = its.feed().out;
  assert.match(again, /artifact\/abc[\s\S]*base_version/);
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

test('the end of a turn names one call where a card moved, and nothing where none did', () => {
  const its = inApp();
  its.feed(); its.feed('up', ADDRESS);
  assert.equal(its.ends(), '', 'it has everything');
  its.put(FINISH('Pay by card', 'A receipt'));
  const said = its.ends();
  assert.match(said, /is behind[\s\S]*"ifVersion":1/);
  const { file_path: file } = sends(its, said, 2);
  const held = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.match(held.text, /A receipt/);
  assert.equal(its.ends({ stop_hook_active: true }), '');
  assert.equal(its.ends(), '', 'it was sent');
  its.put(FINISH('Pay by card', 'A receipt', 'A bell'));
  assert.equal(its.ends({ stop_hook_active: true }), '', 'never twice in one turn');
  const more = its.ends();
  assert.match(more, /"ifVersion":2/, 'the version comes from the record of the chat');
  assert.equal(its.ends(), '', 'said once for each state');
  assert.equal(its.ends({ agent_id: 'h1' }), '', 'a helper never does');
  // It was told and not done: the next change says it again, from the version that stands there.
  its.put(FINISH('Pay by card'));
  assert.match(its.ends(), /"ifVersion":2/);
});

/** away.js as the page runs it, with Claude and the clock played. */
async function away(can = 'available') {
  const sent = []; let heard; let drawn;
  const element = () => ({ setAttribute() {}, append() {}, before() {}, hidden: false, textContent: '', classList: { toggle() {}, add() {} }, firstChild: {}, lastChild: {} });
  const made = []; const named = {};
  const may = { can };
  const play = {
    make: () => { const one = element(); made.push(one); return one; }, clock: (at) => `at ${at}`, take: (state) => { drawn = state; }, setInterval() {}, setTimeout: (then, ms) => { if (ms < 1000) then(); return 1; }, clearTimeout() {},
    document: { querySelector: element, head: element(), body: element(), getElementById: (id) => (named[id] ??= element()) },
    claude: { use: async (what) => (what === 'db' ? { collection: () => ({ onSnapshot: (then) => { heard = then; } }) } : { canSendToClaude: async () => may.can, anchorFor: async () => 'a', create: async (one) => { sent.push(one); return { threadId: 't' }; }, reply: async (id, text) => sent.push({ id, text }), sendToClaude: async (one) => sent.push({ ...one, last: true }) }) },
  };
  const code = `let door = null;\n${fs.readFileSync(path.join(HERE, 'lib/board/join.js'), 'utf8')}\n${fs.readFileSync(path.join(HERE, 'lib/board/away.js'), 'utf8')}\nreturn () => door;`;
  const door = new Function(...Object.keys(play), code)(...Object.values(play));
  const settle = () => new Promise((done) => { setImmediate(done); });
  await settle();
  return { door, sent, may, settle, named, line: () => made[1].textContent, press: () => made[2], drawn: () => drawn, heard: (rows) => heard({ metadata: {}, docs: rows.map((one) => ({ data: () => one })) }) };
}

test('the page says how old it is, and what it shows before anything came', async () => {
  const its = await away();
  its.heard([]);
  assert.match(its.named.none.firstChild.textContent, /Nothing here yet/);
  const at = Date.now() - 7200_000;
  its.heard([{ place: 'tower', at, main: 1, text: JSON.stringify(row('tower', { cards: [card('mail', 'work', { now: 'Writing' })] }).state) }]);
  assert.equal(its.line(), `As of at ${at}`);
  assert.equal(its.drawn().iterations[0].cards[0].now, undefined, 'after two hours nothing looks as if it still ran');
  its.heard([{ place: 'tower', at, text: '{' }]);
  assert.match(its.line(), /could not be read/);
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

test('a project without AEP has its board too: its threads, and the pages that stand for it in ~/.aep, with nothing written into it', async () => {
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
  const look = () => JSON.parse(sent(at.root).text);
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
