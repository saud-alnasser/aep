// The board: what it shows for each step of the work, and that it never says more than the files and the hooks do.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { HERE, toy } from './toy.mjs';

const all = [];
const started = [];
after(() => { started.forEach((one) => one.kill()); all.forEach((one) => one.away()); });

const PAGE = `# Bakery shop: iteration 2, for the street

- becomes: 2.1.0
- agreed: 2027-01-03, 5 lines

## must

- [x] Mail when it's ready. Shown: \`test/mail.mjs\`. Added: nobody waits in the cold
- [ ] Pay by card
- [ ] Orders by pickup hour
- [ ] Cancel an order

## may

- [ ] A note for allergies

## next

- a weekly order (Ana, 2027-01-04)

## someday

- a second branch
`;
const LIST = `## selling

- See all breads. i1. Shown: \`test/mail.mjs\`
- Order for a day. i1. Shown: \`test/gone.mjs\`

## iterations

- i1, accepted 2027-01-01, out as 2.0.0: breads and orders
`;
/** That list as the pages it stands in: one for each feature, and one for the iterations. */
function pages(list) {
  const all = {}; let area = '';
  for (const row of list.split('\n')) {
    if (row.startsWith('## ')) { area = row.slice(3); continue; }
    if (area === 'iterations' || !row.startsWith('- ')) continue;
    const [, title, said, iteration, proof] = /^- (?:\*\*(.+?)\*\*: )?(.+?)\. ([iv][\d.]+)(?:\. Shown: (.+))?$/.exec(row);
    all[`.aep/features/${area.toLowerCase().replaceAll(' ', '-')}/${(title ?? said).toLowerCase().replace(/\W+/g, '-')}.md`] = `---\niteration: ${iteration}\n${proof ? `proof: ${proof}\n` : ''}---\n# ${title ?? said}\n${title ? `\n${said}\n` : ''}`;
  }
  return { ...all, '.aep/iterations.md': `# Iterations\n\n${list.split('## iterations\n')[1].trim()}\n` };
}
const job = (title, serves, more = '', next = 'the list by hour') => `# ${title}\n\n## goal\n\n- serves: ${serves}\n${more}\n## next\n\n- ${next}\n`;
const ORDERS = 'Orders by pickup hour';
const MAIL = "Mail when it's ready";
const TREE = '.aep/worktrees/12-orders';

/** An invented bakery. `card` looks anew, as a page that has just been opened does. */
async function shop(files = {}) {
  const at = toy({ files: { '.aep/finish.md': PAGE, ...pages(LIST), 'test/mail.mjs': '', '.aep/project.md': '- check: node check.mjs\n', 'check.mjs': '', ...files } });
  all.push(at);
  Object.assign(process.env, { AEP_TEST_ROOT: at.top, AEP_HOME: at.env.AEP_HOME, CLAUDE_CONFIG_DIR: at.env.CLAUDE_CONFIG_DIR, GIT_CONFIG_GLOBAL: at.env.GIT_CONFIG_GLOBAL, GIT_CONFIG_NOSYSTEM: '1' });
  const { board } = await import('../lib/board.mjs');
  const see = () => board(at.root).look(true);
  const cards = (its = see()) => Object.fromEntries(its.iterations.flatMap((one) => one.cards).map((one) => [one.title, one]));
  const note = (event, more = {}, env = {}) => { Object.assign(at.env, { CLAUDE_PID: String(process.pid), CLAUDE_CODE_BRIDGE_SESSION_ID: 'session_01AbC' }, env); const its = at.run('claude/hooks/note.mjs', { hook_event_name: event, session_id: 's1', transcript_path: at.record, cwd: at.root, ...more }); assert.deepEqual(its, { out: '', err: '', code: 0 }); };
  const change = (name, from, to) => { const text = fs.readFileSync(path.join(at.root, name), 'utf8'); assert.ok(text.includes(from), from); fs.writeFileSync(path.join(at.root, name), text.replace(from, to)); };
  /** The job begins as AEP does it: a work folder of its own, and its page in it. */
  const begin = () => { at.chat.ran(`git worktree add -q -b 12-orders ${TREE} main`); at.chat.write(`${TREE}/.aep/jobs/12-orders.md`, job('The list for the baker', ORDERS)); };
  return Object.assign(at, { board, see, cards, card: (name) => cards()[name], note, change, begin });
}
const where = (card) => [card.col, card.state];

test('the iterations and their counts are those of the finish line', async () => {
  const at = await shop();
  const its = at.see();
  assert.equal(its.name, 'Bakery shop');
  assert.deepEqual(its.iterations.map((one) => [one.label, one.done, one.all]), [['Iteration 1', 1, 2], ['Iteration 2', 1, 4], ['Iteration 3', 0, 1], ['Later', 0, 1]]);
  assert.equal(its.current, 'i2');
  const cards = at.cards(its);
  assert.deepEqual([where(cards[MAIL]), cards[MAIL].added], [[3, 'done'], true]);
  assert.equal(cards['A note for allergies'].may, true);
  assert.deepEqual([where(cards['Order for a day']), cards['Order for a day'].say], [[2, 'check'], 'Ticked, but test/gone.mjs is gone']);
  assert.deepEqual([cards['a weekly order'].col, cards['a weekly order'].say], [0, 'Ana, 2027-01-04']);
});

test('a line goes its whole way: begun, at work, failed, repaired, checked, in main, and how many were at it', async () => {
  const at = await shop();
  at.note('SessionStart', { source: 'startup' });
  assert.deepEqual(where(at.card(ORDERS)), [0, 'next']);
  at.begin();
  let card = at.card(ORDERS);
  assert.deepEqual([where(card), card.say, card.now, card.over, card.jobs], [[1, 'work'], 'the list by hour', 1, 0, 1]);
  assert.deepEqual(card.chats, [{ page: 'https://claude.ai/code/session_01AbC', title: 'The list for the baker' }]);
  assert.ok(card.at > Date.now() - 60_000);
  // Its check runs on a commit and fails.
  at.chat.ran(`cd ${TREE} && echo 'process.exit(1)' > check.mjs && git add -A && git commit -qm wip`);
  assert.equal(at.run('lib/check.mjs', {}, [path.join(at.root, TREE)]).code, 1);
  card = at.card(ORDERS);
  assert.deepEqual([where(card), card.say], [[1, 'fix'], 'Its check failed']);
  at.chat.ran(`cd ${TREE} && echo 'let x' > check.mjs && git commit -qam repaired`);
  assert.deepEqual(where(at.card(ORDERS)), [1, 'work']);
  assert.equal(at.run('lib/check.mjs', {}, [path.join(at.root, TREE)]).code, 0);
  card = at.card(ORDERS);
  assert.deepEqual([where(card), card.say], [[2, 'check'], 'Its check passed']);
  // A tick in the work folder is not in main yet.
  at.change(`${TREE}/.aep/finish.md`, `[ ] ${ORDERS}`, `[x] ${ORDERS}. Shown: \`test/mail.mjs\``);
  at.chat.ran(`cd ${TREE} && mkdir -p .aep/jobs/done && mv .aep/jobs/12-orders.md .aep/jobs/done/ && git add -A && git commit -qm done`);
  assert.deepEqual(where(at.card(ORDERS)), [2, 'check']);
  at.chat.ran('git merge -q 12-orders');
  at.note('Stop');
  card = at.card(ORDERS);
  assert.deepEqual([where(card), card.over, card.jobs, card.worked, card.now, card.chats], [[3, 'done'], 1, 1, 1, undefined, undefined]);
  assert.equal(at.see().iterations.find((one) => one.name === 'i2').today, 1);
});

test('what is ticked while the project stands on another branch is not done', async () => {
  const at = await shop();
  at.git('switch', '-qc', '12-orders');
  at.put({ '.aep/jobs/12-orders.md': job('The list', ORDERS) });
  at.change('.aep/finish.md', `[ ] ${ORDERS}`, `[x] ${ORDERS}. Shown: \`test/mail.mjs\``);
  assert.notEqual(at.card(ORDERS).col, 3);
  at.git('add', '-A'); at.git('commit', '-qm', 'done');
  assert.notEqual(at.card(ORDERS).col, 3);
  at.git('switch', '-q', 'main'); at.git('merge', '-q', '12-orders');
  assert.deepEqual(where(at.card(ORDERS)), [3, 'done']);
});

test('a job waits for the person: their word, and what to try only where its place is known', async () => {
  const at = await shop({ 'shop.html': '<p>' });
  at.begin();
  const page = `${TREE}/.aep/jobs/12-orders.md`;
  const needs = (text) => { at.put({ [page]: job('The list', ORDERS, `- needs you: ${text}\n`) }); return at.card(ORDERS); };
  const card = needs('try it at http://localhost:5173/day.');
  assert.deepEqual([where(card), card.say, card.tries], [[2, 'need'], 'try it at http://localhost:5173/day.', { url: 'http://localhost:5173/day' }]);
  for (const no of ['which colour?', 'try javascript:alert(1)', 'try http://ana:secret@shop.example', 'see ../../../../../home.html', 'run setup.exe']) assert.equal(needs(no).tries, undefined, no);
  assert.match(needs('look at `shop.html`').tries.file, /shop\.html$/);
  fs.writeFileSync(path.join(at.top, 'outside.html'), 'x');
  assert.equal(needs(`look at ${path.join(at.top, 'outside.html')}`).tries, undefined);
  assert.equal(needs('<what>').state, 'work');
  // Whether they wrote in that chat since: only their own words count.
  // A question that Claude Code itself shows, and that has no answer yet.
  at.note('SessionStart', { source: 'startup' });
  at.chat.write(page, job('The list', ORDERS));
  at.chat.add({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', id: 'q', name: 'AskUserQuestion', input: { questions: [{ question: 'Which day\nis the shop closed?', options: [{ label: 'Monday (Recommended)', description: 'Fewest orders' }, { label: 'x'.repeat(500) }, { description: 'no name' }] }, { question: 7 }] } }] } });
  assert.deepEqual([where(at.card(ORDERS)), at.card(ORDERS).ask], [[1, 'work'], 'Has a question for you']);
  // With its options, as its card in the chat has them, and no longer than a card can show.
  const [{ text, options }, ...more] = at.card(ORDERS).asks;
  assert.deepEqual([text, options[0], options[1].label.length, options.length, more.length, at.card(ORDERS).look], ['Which day is the shop closed?', { label: 'Monday', about: 'Fewest orders', best: true }, 120, 2, 0, 'ask']);
});

test('repair, a wish, a hand\'s edit and an accepted iteration show as the files say', async () => {
  const at = await shop();
  at.change('.aep/finish.md', 'Shown: `test/mail.mjs`. Added', 'Shown: `test/mail.mjs`. Broken: 2027-01-05, no mail comes. Added');
  assert.deepEqual([where(at.card(MAIL)), at.card(MAIL).say], [[0, 'fix'], 'Repair: 2027-01-05, no mail comes']);
  at.put({ '.aep/worktrees/13-mail/.aep/jobs/13-mail.md': job('Mail again', MAIL) });
  assert.deepEqual(where(at.card(MAIL)), [1, 'fix']);
  at.change('.aep/finish.md', '## someday', '- gift cards\n\n## someday');
  assert.equal(at.card('gift cards').col, 0);
  at.change('.aep/finish.md', '- [ ] Cancel an order\n', '');
  assert.equal(at.card('Cancel an order'), undefined);
  // The iteration is accepted: its lines move over as they are.
  at.put({ '.aep/finish.md': '# Bakery shop: iteration 3, for the town\n\n## must\n\n- [ ] A weekly order\n', ...pages(`${LIST.replace('- Order for a day', '- Pay by card. i2. Shown: `test/mail.mjs`\n- Order for a day')}- i2, accepted 2027-02-01, not out yet: paying\n`) });
  const its = at.see();
  assert.deepEqual([its.current, its.draft, its.iterations.map((one) => [one.label, one.done, one.all])], ['i3', true, [['Iteration 1', 1, 2], ['Iteration 2', 1, 1], ['Iteration 3', 0, 1]]]);
});

test('a chat that was killed, stopped with Esc or has gone quiet is not at work', async () => {
  const at = await shop();
  at.note('SessionStart', { source: 'startup' });
  at.begin();
  at.note('SubagentStart', { agent_id: 'a1', agent_type: 'general-purpose' });
  assert.equal(at.card(ORDERS).now, 2);
  const gone = spawn(process.execPath, ['-e', '']);
  await new Promise((done) => { gone.on('exit', done); });
  at.note('SessionStart', { source: 'compact' }, { CLAUDE_PID: String(gone.pid) });
  let card = at.card(ORDERS);
  assert.deepEqual([where(card), card.now], [[1, 'work'], undefined]);
  assert.ok(card.rests > Date.now() - 60_000);
  at.note('SessionStart', { source: 'compact' });
  at.chat.person('[Request interrupted by user]');
  at.note('SubagentStop', { agent_id: 'a1' });
  assert.equal(at.card(ORDERS).now, undefined);
  at.chat.agent('On it again.');
  assert.equal(at.card(ORDERS).now, 1);
  const long = new Date(Date.now() - 40 * 60_000);
  fs.utimesSync(at.record, long, long);
  card = at.card(ORDERS);
  assert.deepEqual([card.now, Math.round(card.rests / 1000)], [undefined, Math.round(long / 1000)]);
  fs.utimesSync(at.record, new Date(), new Date());
  assert.equal(at.card(ORDERS).now, 1);
  at.note('Stop');
  assert.equal(at.card(ORDERS).now, undefined);
});

test('each thread stands as Claude Code says it does, one that waits for a yes first, and none is guessed', async () => {
  const at = await shop();
  const folder = path.join(at.env.CLAUDE_CONFIG_DIR, 'sessions');
  fs.mkdirSync(folder, { recursive: true });
  const other = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
  started.push(other);
  const runs = (pid, sessionId, status, more = {}) => fs.writeFileSync(path.join(folder, `${pid}.json`), JSON.stringify({ pid, sessionId, cwd: at.root, status, entrypoint: 'claude-desktop', name: 'List for the baker', bridgeSessionId: 'session_01Xy', ...more }));
  const list = () => at.see().loose.map((one) => one.title);
  runs(process.pid, 's1', 'busy');
  at.note('SessionStart', { source: 'startup' }, { CLAUDE_CODE_BRIDGE_SESSION_ID: '' });
  at.begin();
  // Its card is that of its line.
  assert.deepEqual(list(), []);
  assert.deepEqual([at.card(ORDERS).thread, at.card(ORDERS).now, at.card(ORDERS).chats[0].page], ['works', 1, 'https://claude.ai/code/session_01Xy']);
  // A permission prompt: the card stays where it is and raises a hand.
  // A permission comes before what the page wants looked at, and is given in the thread alone.
  const asked = path.join(at.root, TREE, '.aep/jobs/12-orders.md');
  const before = fs.readFileSync(asked, 'utf8');
  at.put({ 'a.png': '', [`${TREE}/.aep/jobs/12-orders.md`]: job('The list', ORDERS, '- needs you: look at ../../../a.png\n') });
  assert.equal(at.card(ORDERS).look, 'pic');
  runs(process.pid, 's1', 'waiting', { waitingFor: 'permission prompt' });
  assert.deepEqual([at.card(ORDERS).ask, at.card(ORDERS).look, at.card(ORDERS).files], ['Needs your permission', undefined, undefined]);
  fs.writeFileSync(asked, before);
  assert.deepEqual([where(at.card(ORDERS)), at.card(ORDERS).thread, at.card(ORDERS).ask], [[1, 'work'], 'needs', 'Needs your permission']);
  runs(process.pid, 's1', 'idle');
  assert.deepEqual([at.card(ORDERS).thread, at.card(ORDERS).now, at.card(ORDERS).ask], ['paused', undefined, undefined]);
  // A word that isn't known is no state of Claude Code's: what the record says counts.
  runs(process.pid, 's1', 'dreaming');
  assert.equal(at.card(ORDERS).thread, 'works');
  // One that works on no job here makes no card, whatever it is called and however it stands: it may belong to another project.
  runs(other.pid, 's2', 'busy', { name: 'Which card provider' });
  assert.deepEqual(list(), []);
  runs(other.pid, 's2', 'waiting', { name: 'Which card provider', waitingFor: 'input needed' });
  assert.deepEqual(list(), []);
  runs(other.pid, 's2', 'busy', { name: 'Elsewhere', cwd: at.top });
  assert.equal(list().length, 0);
  runs(other.pid, 's2', 'busy', { name: 'Headless', entrypoint: 'sdk-cli' });
  assert.equal(list().length, 0);
  // With a job of its own, that one is the card: its words, and how the chat stands.
  at.git('worktree', 'add', '-q', '-b', '15-oven', '.aep/worktrees/15-oven', 'main');
  at.put({ '.aep/worktrees/15-oven/.aep/jobs/15-oven.md': job('A new oven', 'none', '', 'measure the door') });
  const line = path.join(at.top, 'two.jsonl');
  fs.writeFileSync(line, `${JSON.stringify({ type: 'assistant', uuid: 'o1', timestamp: new Date().toISOString(), cwd: at.root, message: { role: 'assistant', content: [{ type: 'tool_use', id: 'o1', name: 'Write', input: { file_path: path.join(at.root, '.aep/worktrees/15-oven/a.mjs'), content: '1' } }] } })}\n`);
  at.note('SessionStart', { source: 'startup', session_id: 's2', transcript_path: line }, { CLAUDE_PID: String(other.pid) });
  runs(other.pid, 's2', 'busy', { name: 'Which card provider' });
  const oven = at.see().loose[0];
  assert.deepEqual([oven.title, oven.say, oven.thread, oven.now, oven.chats.length], ['A new oven', 'measure the door', 'works', 1, 1]);
  // Its program is gone without a word, as after a crash.
  at.note('SessionStart', { source: 'resume' }, { CLAUDE_PID: '999999' });
  fs.rmSync(path.join(folder, `${process.pid}.json`));
  assert.deepEqual([at.card(ORDERS).thread, at.card(ORDERS).now], ['off', undefined]);
  at.chat.ran(`cd ${TREE} && mkdir -p .aep/jobs/done && mv .aep/jobs/12-orders.md .aep/jobs/done/ && git add -A && git commit -qm done`);
  at.chat.ran('git merge -q 12-orders && git worktree remove --force .aep/worktrees/12-orders');
  // The line isn't ticked, and nobody is at it any more.
  assert.equal(at.card(ORDERS).thread, undefined);
});

test('an agent has the colour of what it does: by its kind, or by what it last did itself', async () => {
  const at = await shop();
  at.note('SessionStart', { source: 'startup' });
  at.chat.ran(`git worktree add -q -b 12-orders ${TREE} main`);
  at.put({ [`${TREE}/.aep/jobs/12-orders.md`]: job('The list', ORDERS) });
  const kinds = () => at.card(ORDERS).crew.map((one) => one.kind).sort();
  assert.deepEqual(kinds(), ['some']);
  at.chat.use('WebSearch', { query: 'bread' });
  assert.deepEqual(kinds(), ['research']);
  at.chat.write(`${TREE}/list.mjs`, '1');
  const folder = path.join(at.record.replace(/\.jsonl$/, ''), 'subagents');
  fs.mkdirSync(folder, { recursive: true });
  for (const [id, type] of [['a', 'Explore'], ['b', 'second-reader'], ['c', 'general-purpose']]) {
    fs.writeFileSync(path.join(folder, `agent-${id}.jsonl`), `${JSON.stringify({ type: 'user', timestamp: new Date().toISOString(), message: { role: 'user', content: `Look in ${TREE}, and search the web` } })}\n`);
    at.note('SubagentStart', { agent_id: id, agent_type: type });
  }
  assert.deepEqual(kinds(), ['build', 'check', 'research', 'some']);
  // What one is for comes from the few words it was started with, and all that were ever there are counted.
  fs.writeFileSync(path.join(folder, 'agent-b.meta.json'), JSON.stringify({ agentType: 'second-reader', description: 'Read the list once' }));
  assert.deepEqual(at.card(ORDERS).crew.flatMap((one) => one.task ?? []), ['Read the list once']);
  assert.deepEqual([at.card(ORDERS).now, at.card(ORDERS).helped], [4, 3]);
  at.note('SubagentStop', { agent_id: 'a' }); at.note('SubagentStop', { agent_id: 'b' });
  assert.deepEqual([at.card(ORDERS).now, at.card(ORDERS).helped], [2, 3]);
  // The chat is gone without a word: none of its helpers works on.
  at.note('SessionStart', { source: 'resume' }, { CLAUDE_PID: '999999' });
  assert.deepEqual([at.card(ORDERS).now, at.card(ORDERS).helped], [undefined, 3]);
});

test('what an agent does at this moment comes from the last tool it used, and one that is silent for a while is quiet', async () => {
  const at = await shop();
  at.note('SessionStart', { source: 'startup' });
  const act = () => at.card(ORDERS).crew[0].act;
  at.chat.ran(`git worktree add -q -b 12-orders ${TREE} main`);
  at.put({ [`${TREE}/.aep/jobs/12-orders.md`]: job('The list', ORDERS) });
  assert.equal(act(), 'run');
  const { id } = at.card(ORDERS).crew[0];
  for (const [name, input, now] of [['WebSearch', { query: 'bread' }, 'seek'], ['Read', { file_path: 'a.mjs' }, 'read'], ['Bash', { command: `cd ${TREE} && git diff` }, 'compare'], ['Bash', { command: 'cat a.mjs' }, 'read'], ['Edit', { file_path: `${TREE}/a.mjs` }, 'write'], ['SomethingNew', {}, undefined]]) {
    at.chat.use(name, input);
    assert.equal(act(), now, name);
  }
  assert.equal(at.card(ORDERS).crew[0].id, id, 'it is the same one all the time');
  const then = (Date.now() - 6 * 60_000) / 1000;
  fs.utimesSync(at.record, then, then);
  assert.equal(act(), 'quiet');
});

test('an iteration carries its version: what it becomes, what it went out as, and what came between two', async () => {
  const at = await shop({ ...pages(LIST.replace('- Order for a day. i1', '- Order for a day. v2.0.1').replace('## iterations\n', '- Pick a shop. i2. Shown: `test/mail.mjs`\n\n## iterations\n').replace(/$/, '- i2, accepted 2027-01-02, out as 2.0.4: shops\n')), '.aep/finish.md': PAGE.replace('iteration 2', 'iteration 3') });
  assert.deepEqual(at.see().iterations.map((one) => [one.label, one.tag, one.out]), [['Iteration 1', '2.0.0', true], ['Version 2.0.1', '2.0.1', true], ['Iteration 2', '2.0.4', true], ['Iteration 3', '2.1.0', undefined], ['Iteration 4', undefined, undefined], ['Later', undefined, undefined]]);
  at.change('.aep/finish.md', '- becomes: 2.1.0\n', '');
  assert.equal(at.see().iterations[3].tag, undefined);
});

test('two at once: each helper counts at its own job, a reader means checking, and no note gets lost', async () => {
  const at = await shop();
  at.note('SessionStart', { source: 'startup' });
  at.begin();
  at.chat.ran('git worktree add -q -b 13-pay .aep/worktrees/13-pay main');
  at.chat.write('.aep/worktrees/13-pay/.aep/jobs/13-pay.md', job('Paying', 'Pay by card', '- waits for: 12-orders\n'));
  const folder = path.join(at.record.replace(/\.jsonl$/, ''), 'subagents');
  fs.mkdirSync(folder, { recursive: true });
  const helper = (id, name) => fs.writeFileSync(path.join(folder, `agent-${id}.jsonl`), `${JSON.stringify({ type: 'user', isSidechain: true, timestamp: new Date().toISOString(), cwd: at.root, message: { role: 'user', content: `Work in .aep/worktrees/${name}.` } })}\n`);
  const ids = Array.from({ length: 6 }, (_, i) => `h${i}`);
  ids.forEach((id, i) => helper(id, i < 4 ? '12-orders' : '13-pay'));
  await Promise.all(ids.map((id) => new Promise((done) => {
    const its = spawn(process.execPath, [path.join(HERE, 'claude/hooks/note.mjs')], { env: at.env });
    its.on('exit', done);
    its.stdin.end(JSON.stringify({ hook_event_name: 'SubagentStart', session_id: 's1', transcript_path: at.record, cwd: at.root, agent_id: id, agent_type: 'general-purpose' }));
  })));
  let cards = at.cards();
  assert.deepEqual([cards[ORDERS].now, cards['Pay by card'].now], [4, 3]);
  // The same helper once more is the same one; one that ended no longer counts.
  at.note('SubagentStart', { agent_id: 'h0', agent_type: 'general-purpose' });
  at.note('SubagentStop', { agent_id: 'h1' });
  at.note('SubagentStop', { agent_id: 'nobody', agent_type: '' });
  assert.equal(at.card(ORDERS).now, 3);
  helper('r', '12-orders');
  at.note('SubagentStart', { agent_id: 'r', agent_type: 'second-reader' });
  cards = at.cards();
  assert.deepEqual([where(cards[ORDERS]), where(cards['Pay by card'])], [[2, 'check'], [1, 'work']]);
});

test('a pull request counts where its command was seen, and a draft is still work', async () => {
  const at = await shop();
  at.note('SessionStart', { source: 'startup' });
  at.begin();
  const gh = (command, number) => at.chat.use('Bash', { command: `cd ${TREE} && ${command}` }, { result: { content: `https://github.com/ana/shop/pull/${number}` } });
  gh('gh pr view', 7);
  assert.equal(at.card(ORDERS).pr, undefined);
  gh('gh pr create --draft --fill', 43);
  assert.deepEqual([at.card(ORDERS).pr, at.card(ORDERS).state], [43, 'work']);
  assert.equal(at.card(ORDERS).pull, 'https://github.com/ana/shop/pull/43');
  assert.deepEqual(at.card(ORDERS).tasks, [{ title: 'The list for the baker', state: 'works' }]);
  gh('gh pr ready', 43);
  at.note('Stop');
  assert.deepEqual([at.card(ORDERS).say, at.card(ORDERS).state], ['Pull request 43 waits to go in', 'check']);
});


test('what wants an answer names what to look at', async () => {
  const at = await shop({ 'new.html': '', 'a.png': '', 'b.png': '', 'notes.md': '', 'setup.exe': '' });
  fs.writeFileSync(path.join(at.top, 'out.png'), '');
  at.note('SessionStart', { source: 'startup' });
  at.begin();
  const page = path.join(at.root, TREE, '.aep/jobs/12-orders.md');
  const see = (needs) => { fs.writeFileSync(page, job('The list', ORDERS, `- needs you: ${needs}\n`)); const { look, tries, files } = at.card(ORDERS); return [look, tries?.url ?? (tries ? path.basename(tries.file) : files?.map((file) => path.basename(file)))]; };
  for (const name of ['new.html', 'a.png', 'b.png', 'notes.md']) fs.writeFileSync(path.join(at.root, TREE, name), '');
  assert.deepEqual(see('try it at http://localhost:5173/day'), ['app', 'http://localhost:5173/day']);
  assert.deepEqual(see('look at new.html and a.png'), ['app', 'new.html']);
  assert.deepEqual(see('a.png or b.png, or `a.png` again?'), ['pic', ['a.png', 'b.png']]);
  assert.deepEqual(see('read notes.md'), ['doc', ['notes.md']]);
  for (const none of ['which colour?', 'see gone.png', 'run setup.exe', 'see ../../../../out.png', `see ${path.join(at.top, 'out.png')}`]) assert.deepEqual(see(none), ['ask', undefined], none);
  assert.deepEqual(at.card(ORDERS).asks, [{ text: `see ${path.join(at.top, 'out.png')}`, options: [] }]);
});

test('no number where somebody may have been missed, and nothing where nothing is known', async () => {
  const at = await shop({ '.aep/jobs/done/9-mail.md': job('Mail', MAIL), '.aep/jobs/14-cancel.md': job('Cancelling', 'Cancel an order', '- waits for: 12-orders\n'), '.aep/jobs/15-odd.md': job('Something else', 'none') });
  at.begin();
  const cards = at.cards();
  assert.deepEqual([cards[MAIL].worked, cards[MAIL].over], [undefined, 1]);
  // Planned in main, and nobody has begun it.
  assert.deepEqual([where(cards['Cancel an order']), cards['Cancel an order'].after], [[0, 'next'], 'The list for the baker']);
  // No chat was noted: nothing is said of who is at it.
  assert.deepEqual([cards[ORDERS].now, cards[ORDERS].rests, cards[ORDERS].chats], [undefined, undefined, undefined]);
  at.put({ '.aep/worktrees/16-odd/.aep/jobs/16-odd.md': job('A chore', 'none') });
  assert.deepEqual(at.see().loose.map((one) => one.title), ['A chore']);
});

test('a card says what it is about in the words of its line, and nothing where there are none', async () => {
  const at = await shop({
    '.aep/finish.md': PAGE.replace(`[ ] ${ORDERS}`, '[ ] **Orders by hour**: The baker sees `today` first, and prints it').replace('- a weekly order', '- **The same again**: One press repeats it (Ana, 2027-01-04)\n- a weekly order'),
    ...pages(LIST.replace('- See all breads. i1', '- **See all breads**: Each with its price. i1')),
    [`${TREE}/.aep/jobs/12-orders.md`]: job('The list', 'Orders by hour'),
    '.aep/worktrees/16-odd/.aep/jobs/16-odd.md': '# A chore\n\n## goal\n\nThe photos are smaller,\nso the shop opens faster.\n\n- one more\n\n## next\n\n- shrink\n',
    '.aep/worktrees/17-bare/.aep/jobs/17-bare.md': '# Another\n\n## goal\n\n<what the person gets>\n\n## next\n\n- go\n',
  });
  const cards = at.cards();
  assert.deepEqual([cards['Orders by hour'].about, cards['Orders by hour'].jobs], ['The baker sees today first, and prints it.', 1]);
  assert.equal(cards['Pay by card'].about, undefined);
  assert.deepEqual([cards['The same again'].about, cards['The same again'].say], ['One press repeats it.', 'Ana, 2027-01-04']);
  assert.equal(cards['See all breads'].about, 'Each with its price.');
  assert.deepEqual(at.see().loose.map((one) => [one.title, one.about, one.jobs]).sort(), [['A chore', 'The photos are smaller, so the shop opens faster.', 1], ['Another', undefined, 1]]);
});

test('each version has its own stage, and none is guessed', async () => {
  const at = await shop({ ...pages(LIST.replace('out as 2.0.0:', 'out as 2.0.0, alpha: now in production,')), '.aep/project.md': '- stage: beta since 2027-01-03; voice: pre-alpha\n' });
  const all = () => at.see().iterations.map((one) => [one.name, one.tag, one.stage]);
  assert.deepEqual(all(), [['i1', '2.0.0', 'alpha'], ['i2', '2.1.0', 'beta'], ['next', undefined, undefined], ['later', undefined, undefined]]);
  const old = at.see().iterations[0]; assert.equal(old.out, true);
  // The next one may be meant for another stage: it says so, and its number stays a number.
  at.change('.aep/finish.md', '- becomes: 2.1.0\n', '- becomes: 2.1.0, Production\n');
  assert.deepEqual(all()[1], ['i2', '2.1.0', 'production']);
  at.change('.aep/finish.md', '- becomes: 2.1.0, Production\n', '- becomes: 2.1.0\n');
  const says = (text) => { at.put({ '.aep/project.md': text }); return all()[1][2]; };
  for (const [line, want] of [['- stage: Pre-alpha', 'pre-alpha'], ['- stage: alpha (a few friends)', 'alpha'], ['stage: production, since 2026', 'production'], ['- stage: live since 2026-01-01', 'live'], ['- stage: ; voice: alpha', null], ['- stage: <pre-alpha, alpha, beta or production>', null], ['- what: a shop on stage: beta', null], ['', null]]) assert.equal(says(`${line}\n`), want, line);
  // An old one without a word has none, whatever the project is now.
  at.put({ '.aep/project.md': '- stage: production\n', ...pages(LIST) });
  assert.deepEqual(all()[0], ['i1', '2.0.0', undefined]);
});

test('the play button opens the iteration that is looked at, that very state or nothing', async () => {
  const at = await shop({ 'shop.html': '', 'old/shop.html': '', '.aep/project.md': '- try: shop.html\n' });
  const of = (name) => { const its = at.see().iterations.find((one) => one.name === name); return its.tries ? its.tries.url ?? path.relative(at.root, its.tries.file).replace(/\\/g, '/') : its.how ? { how: its.how } : its.cant; };
  const opens = (text) => at.put({ ...pages(LIST.replace('breads and orders', `breads and orders${text}`)) });
  // The one being worked on opens its newest state in main at any time, also with nothing of it done yet, and not a line that isn't in main.
  assert.equal(of('i2'), 'shop.html');
  at.change('.aep/finish.md', '[x] Mail', '[ ] Mail');
  at.put({ 'new.html': '', [`${TREE}/.aep/jobs/12-orders.md`]: job('The list', ORDERS, '- needs you: look at new.html\n') });
  assert.equal(of('i2'), 'shop.html');
  // One to come can't be opened.
  assert.deepEqual([of('next'), of('later')], ['Not built yet', 'Only an idea yet']);
  // One that is out: where it says, and never the newer one instead.
  assert.equal(of('i1'), "2.0.0 can't be opened any more");
  opens('. Opens: https://shop.example/2.0');
  assert.equal(of('i1'), 'https://shop.example/2.0');
  opens('. Opens: `old/shop.html`');
  assert.equal(of('i1'), 'old/shop.html');
  fs.rmSync(path.join(at.root, 'old'), { recursive: true });
  assert.equal(of('i1'), "2.0.0 can't be opened any more");
  // Its tag is still what stands in main: then that is it, and no more once anything but AEP's pages changed.
  opens('');
  at.git('add', '-A'); at.git('commit', '-qm', 'out'); at.git('tag', 'v2.0.0');
  assert.equal(of('i1'), 'shop.html');
  at.put({ '.aep/rules.md': 'x' }); at.git('add', '-A'); at.git('commit', '-qm', 'a page');
  assert.equal(of('i1'), 'shop.html');
  at.put({ 'shop.html': 'new' }); at.git('add', '-A'); at.git('commit', '-qm', 'more');
  assert.equal(of('i1'), "2.0.0 can't be opened any more");
  // A command is shown and never run; a page that isn't there is said.
  at.put({ '.aep/project.md': '- try: npm start\n' });
  assert.deepEqual(of('i2'), { how: 'npm start' });
  at.put({ '.aep/project.md': '- try: dist/index.html\n' });
  assert.equal(of('i2'), "dist/index.html isn't there yet");
  at.put({ '.aep/project.md': '- try: <where>\n' });
  assert.equal(of('i2'), 'Not built yet');
  at.change('.aep/finish.md', '[ ] Mail', '[x] Mail');
  assert.equal(of('i2'), 'Nothing to open yet');
});

test('what a board for others leaves out is gone before anything is read', async () => {
  const at = await shop({ [`${TREE}/.aep/jobs/12-orders.md`]: `${job('The list', ORDERS)}\n## private\n\n- needs you: Ana's number\n` });
  const clean = (text) => text.split('\n## private')[0];
  assert.match(JSON.stringify(at.board(at.root).look(true)), /Ana's number/);
  assert.doesNotMatch(JSON.stringify(at.board(at.root, clean).look(true)), /Ana's number/);
});

test('a file in the middle of being written changes nothing', async () => {
  const at = await shop();
  const its = at.board(at.root);
  const first = its.look(true);
  assert.equal(first.torn, null);
  assert.equal(its.look(), null);
  const page = path.join(at.root, '.aep/finish.md');
  fs.writeFileSync(page, PAGE.slice(0, 120));
  assert.equal(its.look(), null);
  fs.writeFileSync(page, PAGE.replace('[ ] Pay by card', '[x] Pay by card. Shown: `test/mail.mjs`'));
  assert.equal(its.look(), null);
  assert.equal(at.cards(its.look())['Pay by card'].col, 3);
  for (const torn of ['', `<<<<<<< HEAD\n${PAGE}\n>>>>>>> x\n`]) {
    fs.writeFileSync(page, torn);
    its.look();
    const then = its.look();
    assert.equal(then.torn.file, 'finish.md');
    assert.equal(at.cards(then)['Pay by card'].col, 3);
  }
  // A place that never lies still is shown all the same.
  const seen = [1, 2, 3].map((n) => { fs.writeFileSync(page, `${PAGE}- wish ${'x'.repeat(n)}\n`); return its.look(); });
  assert.deepEqual(seen.map(Boolean), [false, false, true]);
});

test('without a finish line: the open jobs, and no card for a chat without one; outside Git no note', async () => {
  const at = await shop();
  for (const one of ['finish.md', 'iterations.md', 'features']) fs.rmSync(path.join(at.root, '.aep', one), { recursive: true });
  at.note('SessionStart', { source: 'startup', cwd: at.top });
  assert.ok(!fs.existsSync(path.join(at.env.AEP_HOME, 'state')));
  at.note('SessionStart', { source: 'startup' });
  assert.ok(fs.existsSync(path.join(at.env.AEP_HOME, 'state/board')));
  at.put({ '.aep/jobs/3-door.md': job('A new door', 'none') });
  const its = at.see();
  assert.deepEqual([its.name, its.iterations, its.loose.map((one) => one.title)], ['shop', [], ['A new door']]);
});

test('a pull request that is opened while the board looks is seen, also when its command and its answer come apart', async () => {
  const at = await shop();
  at.note('SessionStart', { source: 'startup' });
  at.begin();
  const reader = at.board(at.root); let seen = reader.look(true);
  const call = (id, command) => at.chat.add({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', id, name: 'Bash', input: { command } }] } });
  const answer = (id, content) => at.chat.add({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content }] } });
  const now = () => { seen = reader.look(true) ?? seen; return at.cards(seen)[ORDERS]; };
  call('a1', `cd ${TREE} && gh pr view`); reader.look(); answer('a1', 'https://github.com/ana/shop/pull/7');
  assert.equal(now().pr, undefined);
  call('a2', `cd ${TREE} && gh pr create --draft --fill`); reader.look(); answer('a2', 'https://github.com/ana/shop/pull/43');
  assert.deepEqual([now().pr, now().pull], [43, 'https://github.com/ana/shop/pull/43']);
  // The same where a hook noted the one and then the other.
  call('a3', `cd ${TREE} && gh pr create --fill`); at.note('Stop'); answer('a3', 'https://github.com/ana/shop/pull/44'); at.note('Stop');
  assert.equal(at.card(ORDERS).pr, 44);
});

test('the notes may turn over as often as they like: what a chat and its helpers did stays known', async () => {
  const at = await shop();
  at.note('SessionStart', { source: 'startup' });
  at.begin();
  at.chat.use('Bash', { command: `cd ${TREE} && gh pr create --fill` }, { result: { content: 'https://github.com/ana/shop/pull/43' } });
  at.note('SubagentStart', { agent_id: 'h1', agent_type: 'second-reader' }); at.note('SubagentStop', { agent_id: 'h1', agent_type: 'second-reader' });
  at.note('Stop');
  const before = at.card(ORDERS);
  assert.equal(before.pr, 43);
  at.env.AEP_NOTES_MOST = '4000';
  for (let i = 0; i < 40; i += 1) { at.note('SessionStart', { session_id: `s${i % 3 + 5}`, transcript_path: path.join(at.top, 'other.jsonl') }); if (i % 6 === 0) { at.chat.agent('Going on.'); at.note('Stop'); } }
  const after = at.card(ORDERS);
  assert.deepEqual([after.pr, after.chats, after.tasks, after.worked], [before.pr, before.chats, before.tasks, before.worked]);
});

test('a chat that says it is busy and wrote nothing for long is not at work, and a file older than the computer\'s start is none', async () => {
  const at = await shop();
  const folder = path.join(at.env.CLAUDE_CONFIG_DIR, 'sessions'); fs.mkdirSync(folder, { recursive: true });
  const file = path.join(folder, `${process.pid}.json`);
  const says = (status, ago) => { fs.writeFileSync(file, JSON.stringify({ pid: process.pid, sessionId: 's1', cwd: at.root, status, entrypoint: 'claude-desktop', waitingFor: status === 'waiting' ? 'permission prompt' : undefined })); const then = new Date(Date.now() - ago); fs.utimesSync(file, then, then); };
  at.note('SessionStart', { source: 'startup' });
  at.begin();
  const quiet = new Date(Date.now() - 3600_000);
  says('busy', 0); assert.deepEqual([at.card(ORDERS).thread, at.card(ORDERS).now], ['works', 1]);
  // The file is old, but the record isn't: a long piece of work.
  says('busy', 3600_000); assert.equal(at.card(ORDERS).thread, 'works');
  fs.utimesSync(at.record, quiet, quiet); assert.deepEqual([at.card(ORDERS).thread, at.card(ORDERS).now], ['paused', undefined]);
  // Somebody who is waited for may be away for hours, on a computer that runs that long.
  says('waiting', Math.min(3600_000, os.uptime() * 500)); assert.equal(at.card(ORDERS).ask, 'Needs your permission');
  says('waiting', (os.uptime() + 3600) * 1000); assert.notEqual(at.card(ORDERS).thread, 'needs');
});

test('a chat whose file is being written over at that moment still runs', async (t) => {
  const { running } = await import('../lib/board.mjs');
  const at = await shop();
  const before = process.env.CLAUDE_CONFIG_DIR; process.env.CLAUDE_CONFIG_DIR = at.env.CLAUDE_CONFIG_DIR;
  t.after(() => { if (before === undefined) delete process.env.CLAUDE_CONFIG_DIR; else process.env.CLAUDE_CONFIG_DIR = before; });
  const file = path.join(at.env.CLAUDE_CONFIG_DIR, 'sessions', `${process.pid}.json`); fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ pid: process.pid, sessionId: 's1', cwd: at.root, status: 'busy' }));
  const real = fs.readFileSync; let empty = 2;
  t.mock.method(fs, 'readFileSync', (one, ...rest) => (one === file && empty-- > 0 ? '' : real(one, ...rest)));
  assert.equal(running().get('s1')?.status, 'busy');
});

test('the notes stay small, and a hook that gets nonsense says nothing', async () => {
  const at = await shop();
  at.env.AEP_NOTES_MOST = '600';
  for (let i = 0; i < 12; i += 1) at.note('SessionStart', { session_id: `s${i}` });
  const folder = path.join(at.env.AEP_HOME, 'state/board');
  assert.equal(fs.readdirSync(folder).length, 2);
  for (const one of fs.readdirSync(folder)) assert.ok(fs.statSync(path.join(folder, one)).size < 1200);
  for (const what of ['', 5, { hook_event_name: 'Stop' }]) { const its = at.run('claude/hooks/note.mjs', what); assert.deepEqual([its.out, its.code], ['', 0]); }
});

// The page and who may read it.

const ask = (port, { name = '/', method = 'GET', headers = {}, body } = {}) => new Promise((done, fail) => {
  const its = http.request({ host: '127.0.0.1', port, path: name, method, headers }, (answer) => { let text = ''; answer.on('data', (part) => { text += part; }); answer.on('end', () => done({ code: answer.statusCode, text, headers: answer.headers })); });
  its.on('error', fail).end(body);
});
const open = (at, more = {}) => new Promise((done) => {
  const its = spawn(process.execPath, [path.join(HERE, 'board.mjs'), at.root, '--here'], { env: { ...at.env, AEP_OPENED: path.join(at.top, 'opened'), ...more } });
  started.push(its);
  let text = '';
  its.stdout.on('data', (part) => { text += part; const port = /:(\d+)\/\n(.*)/.exec(text); if (port) done({ its, port: Number(port[1]), said: port[2] }); });
});
/** What a page is told until `seen` is true of it. */
const live = (port, seen) => new Promise((done) => {
  const its = http.get({ host: '127.0.0.1', port, path: '/live' }, (answer) => {
    let text = '';
    answer.setEncoding('utf8').on('error', () => {}).on('data', (part) => {
      text += part;
      const told = text.split('\n\n').slice(0, -1).filter((one) => one.startsWith('data: ')).map((one) => JSON.parse(one.slice(6)));
      if (told.length && seen(told.at(-1))) { its.destroy(); done(told); }
    });
  }).on('error', () => {});
});

test('the page tells of a change by itself, to this computer and to nobody else', async () => {
  const at = await shop({ 'shop.html': '<p>' });
  at.begin();
  at.put({ [`${TREE}/.aep/jobs/12-orders.md`]: job('The list', ORDERS, '- needs you: look at shop.html\n') });
  const { port } = await open(at);
  const page = await ask(port);
  assert.equal(page.code, 200);
  assert.match(page.headers['content-security-policy'], /default-src 'none'/);
  for (const host of ['evil.example', `evil.example:${port}`, '127.0.0.1']) assert.equal((await ask(port, { headers: { host } })).code, 403, host);
  assert.equal((await ask(port, { name: '/live', headers: { 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'cors' } })).code, 403);
  assert.equal((await ask(port, { name: '/../package.json' })).code, 404);
  assert.equal((await ask(port, { method: 'PUT' })).code, 405);
  let changed;
  setTimeout(() => { changed = Date.now(); at.change('.aep/finish.md', '[ ] Pay by card', '[x] Pay by card. Shown: `test/mail.mjs`'); }, 300);
  const told = await live(port, (its) => at.cards(its)['Pay by card'].col === 3);
  assert.ok(Date.now() - changed < 5000);
  assert.equal(told.length, 2);
  assert.equal(at.cards(told[1])[ORDERS].tries, true);
  assert.doesNotMatch(JSON.stringify(told), /file:|home|shop\/shop/);
  // Only the board's own page opens what a card names, and nothing else can be named.
  const own = { origin: `http://127.0.0.1:${port}` };
  assert.equal((await ask(port, { name: '/try', method: 'POST', body: 'orders by pickup hour', headers: { origin: 'https://evil.example' } })).code, 403);
  assert.equal((await ask(port, { name: '/try', method: 'POST', body: 'C:/Windows/notepad.exe', headers: own })).code, 404);
  assert.ok(!fs.existsSync(path.join(at.top, 'opened')));
  assert.equal((await ask(port, { name: '/try', method: 'POST', body: 'orders by pickup hour', headers: own })).code, 204);
  assert.match(fs.readFileSync(path.join(at.top, 'opened'), 'utf8'), /^file:\/\/.*\/shop\.html\n$/);
});

test('started twice it is the same one, from a work folder too, and it ends by itself', async () => {
  const at = await shop();
  at.begin();
  const one = await open(at, { AEP_BOARD_IDLE: '1500' });
  const two = await open({ ...at, root: path.join(at.root, TREE) });
  assert.deepEqual([two.port, two.said], [one.port, 'It runs already.']);
  await live(one.port, () => true);
  if (one.its.exitCode === null) await new Promise((done) => { one.its.on('exit', done); });
  assert.equal(one.its.exitCode, 0);
});

test('started by an agent it goes on by itself and gives the address back', async () => {
  const at = await shop();
  Object.assign(at.env, { AEP_BOARD_IDLE: '1500', AEP_OPENED: path.join(at.top, 'opened') });
  const its = at.run('board.mjs', {}, [at.root]);
  const port = Number(/^http:\/\/127\.0\.0\.1:(\d+)\/\nIt runs/.exec(its.out)?.[1]);
  assert.equal((await ask(port)).code, 200);
  assert.match(at.run('board.mjs', {}, [at.root]).out, /It ran already/);
  // No browser opens unless the person asked, and not a second time while a page of it is open.
  const opened = () => (fs.existsSync(path.join(at.top, 'opened')) ? fs.readFileSync(path.join(at.top, 'opened'), 'utf8') : '');
  assert.equal(opened(), '');
  at.run('board.mjs', {}, [at.root, '--open']);
  assert.equal(opened(), `http://127.0.0.1:${port}/\n`);
  const page = http.get({ host: '127.0.0.1', port, path: '/live', headers: { 'sec-fetch-site': 'same-origin' } });
  await new Promise((done) => { page.on('response', done); });
  at.run('board.mjs', {}, [at.root, '--open']);
  assert.equal(opened(), `http://127.0.0.1:${port}/\n`);
  page.destroy();
  await new Promise((done) => { setTimeout(done, 2500); });
  await assert.rejects(ask(port));
});

test('a title from a file is text on the page, never markup, and nothing is loaded from elsewhere', async () => {
  const bad = 'Bread <img src=x onerror=alert(1)></script><script>alert(2)</script>';
  const at = await shop({ '.aep/finish.md': PAGE.replace('Pay by card', bad) });
  assert.equal(at.card(bad).title, bad);
  const { port } = await open(at);
  const { text, headers } = await ask(port);
  assert.ok(!text.includes('Bread'));
  // Markup is made in one place, from what the page itself holds.
  assert.equal(text.match(/innerHTML|insertAdjacentHTML|outerHTML|document\.write/g).length, 1);
  assert.match(text, /const draw = \(inner[^\n]*innerHTML = `<svg/);
  assert.doesNotMatch(text, /draw\([^)]*(?:card|one|version|S)\./);
  assert.doesNotMatch(text, /(?:src|href)="(?!data:)|url\((?!'data:)|@import| style="| on\w+="/);
  assert.match(headers['content-security-policy'], /script-src 'sha256-[^' ]+'(?:;|$)/);
});

test('the set-up brings the board and its notes in, changes nothing the second time, and takes both out', () => {
  const at = toy();
  all.push(at);
  const file = path.join(at.env.CLAUDE_CONFIG_DIR, 'settings.json');
  const set = (...more) => { const its = at.run('setup.mjs', {}, more); assert.equal(its.code, 0, its.err); return its.out; };
  const noted = () => Object.entries(JSON.parse(fs.readFileSync(file, 'utf8')).hooks ?? {}).filter(([, list]) => JSON.stringify(list).includes('note.mjs')).map(([name]) => name).sort();
  set();
  assert.deepEqual(noted(), ['SessionEnd', 'SessionStart', 'Stop', 'SubagentStart', 'SubagentStop', 'UserPromptSubmit']);
  for (const name of ['board.mjs', 'lib/board.mjs', 'lib/board/live.js', 'claude/hooks/note.mjs']) assert.ok(fs.existsSync(path.join(at.env.AEP_HOME, 'six', name)), name);
  assert.match(set(), /Nothing to change/);
  set('--away');
  assert.deepEqual(noted(), []);
  assert.ok(!fs.existsSync(path.join(at.env.AEP_HOME, 'six/board.mjs')));
});

test('a pull request shows how it stands at GitHub: asked in one go, never guessed, and no more once it is over', async () => {
  const at = await shop();
  const [answer, asked] = ['answer.json', 'asked.txt'].map((name) => path.join(at.top, name));
  // A stand-in for `gh`: what the real one prints, from a file, and each question noted.
  fs.writeFileSync(path.join(at.top, 'gh.mjs'), `import fs from 'node:fs';\nfs.appendFileSync(${JSON.stringify(asked)}, process.argv.at(-1) + '\\n');\nconst text = fs.readFileSync(${JSON.stringify(answer)}, 'utf8');\nif (!text) process.exit(1);\nconst its = JSON.parse(text);\nconst data = {};\nfor (const [, name, number] of process.argv.at(-1).matchAll(/(p\\d+): .*?number: (\\d+)/g)) data[name] = its[number] ? { pullRequest: its[number] } : null;\nconsole.log(JSON.stringify({ data }));\n`);
  const says = (its) => fs.writeFileSync(answer, JSON.stringify(its));
  const questions = () => (fs.existsSync(asked) ? fs.readFileSync(asked, 'utf8').trim().split('\n') : []);
  at.note('SessionStart', { source: 'startup' });
  at.begin();
  at.chat.use('Bash', { command: `cd ${TREE} && gh pr create --fill` }, { result: { content: 'https://github.com/ana/shop/pull/43' } });
  at.chat.ran('git worktree add -q -b 13-pay .aep/worktrees/13-pay main');
  at.chat.write('.aep/worktrees/13-pay/.aep/jobs/13-pay.md', job('Paying', 'Pay by card'));
  at.chat.use('Bash', { command: 'cd .aep/worktrees/13-pay && gh pr create --draft --fill' }, { result: { content: 'https://github.com/ana/shop/pull/44' } });
  says({ 43: { state: 'OPEN', isDraft: false }, 44: { state: 'OPEN', isDraft: true } });
  const { port } = await open(at, { AEP_BOARD_PULLS: '300' });
  const stands = (its) => [ORDERS, 'Pay by card'].map((name) => at.cards(its)[name].pulled);
  const until = async (want) => { const told = await live(port, (its) => JSON.stringify(stands(its)) === JSON.stringify(want)); return told.at(-1); };
  await until(['open', 'draft']);
  // Its checks: one of them failed, one still runs, all passed; a job without a step never began, so it isn't called failed.
  const ran = (...its) => ({ 43: { state: 'OPEN', isDraft: false, commits: { nodes: [{ commit: { statusCheckRollup: { contexts: { nodes: its.map(([status, conclusion, steps = 1]) => ({ status, conclusion, steps: { totalCount: steps } })) } } } }] } }, 44: { state: 'OPEN', isDraft: true } });
  for (const [want, ...its] of [['running', ['COMPLETED', 'SUCCESS'], ['IN_PROGRESS', null]], ['failed', ['COMPLETED', 'FAILURE'], ['IN_PROGRESS', null]], ['unstarted', ['COMPLETED', 'FAILURE', 0]], ['passed', ['COMPLETED', 'SUCCESS'], ['COMPLETED', 'SKIPPED', 0]]]) {
    says(ran(...its));
    await live(port, (board) => at.cards(board)[ORDERS].checks === want);
  }
  assert.equal([...new Set(questions())].length, 1, 'always the same question');
  assert.match(questions()[0], /number: 43\).*number: 44\)|number: 44\).*number: 43\)/);
  // One is merged, and the other can't be seen just now: its last state stays.
  says({ 43: { state: 'MERGED', isDraft: false } });
  await until(['merged', 'draft']);
  // No answer at all: nothing changes. What is merged isn't asked again.
  fs.writeFileSync(answer, '');
  fs.writeFileSync(asked, '');
  const line = http.get({ host: '127.0.0.1', port, path: '/live' }, (its) => its.resume()).on('error', () => {});
  for (const end = Date.now() + 8000; !questions().filter(Boolean).length && Date.now() < end;) await new Promise((done) => setTimeout(done, 50));
  line.destroy();
  assert.ok(questions().filter(Boolean).length > 0);
  assert.ok(questions().filter(Boolean).every((one) => one.includes('44') && !one.includes('43')), questions().join());
  assert.deepEqual(stands((await live(port, () => true)).at(-1)), ['merged', 'draft']);
});

test('pictures and texts are shown as they are, and only those a card names', async () => {
  const at = await shop();
  at.begin();
  const tree = path.join(at.root, TREE);
  fs.writeFileSync(path.join(tree, 'a.svg'), '<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>');
  fs.writeFileSync(path.join(tree, 'b.png'), 'PNG');
  fs.writeFileSync(path.join(tree, 'notes.md'), '# Hours <img src=x onerror=alert(1)> [x](javascript:1)');
  const needs = (text) => at.put({ [`${TREE}/.aep/jobs/12-orders.md`]: job('The list', ORDERS, `- needs you: ${text}\n`) });
  needs('pick one of a.svg and b.png');
  const { port } = await open(at);
  const told = await live(port, (its) => at.cards(its)[ORDERS].look === 'pic');
  assert.deepEqual(at.cards(told.at(-1))[ORDERS].files.map((file) => file.name), ['a.svg', 'b.png']);
  assert.doesNotMatch(JSON.stringify(told), /shop\/|worktrees/);
  const id = encodeURIComponent(at.cards(told.at(-1))[ORDERS].id);
  const file = await ask(port, { name: `/file?${id}&0` });
  assert.deepEqual([file.code, file.headers['content-type']], [200, 'image/svg+xml']);
  assert.match(file.headers['content-security-policy'], /default-src 'none'/);
  for (const name of [`/file?${id}&2`, '/file?x&0', '/file?shop', `/file?${encodeURIComponent('../../package.json')}&0`, '/file?%&0']) assert.equal((await ask(port, { name })).code, 404, name);
  needs('read notes.md');
  await live(port, (its) => at.cards(its)[ORDERS].look === 'doc');
  const text = await ask(port, { name: `/file?${id}&0` });
  assert.deepEqual([text.headers['content-type'], text.headers['x-content-type-options']], ['text/plain; charset=utf-8', 'nosniff']);
  assert.match(text.text, /^# Hours <img src=x/);
});

test('the chat of its project is known from its own wake, never from words that only quote one', async () => {
  const at = await shop();
  at.note('SessionStart', { source: 'startup' });
  at.begin();
  const wake = (id) => `<wake reason="new">\n<project id="${id}" name="Shop">\n</project></wake>`;
  const chat = () => at.board(at.root).look(true).chat;
  assert.equal(chat(), undefined);
  at.chat.person(`look: ${wake('chan_quoted')}`);
  at.chat.add({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'x', content: wake('chan_tool') }] } });
  at.chat.add({ type: 'attachment', message: { role: 'user', content: wake('chan_file') } });
  assert.equal(chat(), undefined);
  at.chat.person(wake('chan_01Shop'));
  assert.equal(chat(), 'https://claude.ai/code/project/chan_01Shop');
  // A chat of another Claude project that began in this folder, and did nothing here, later than the other.
  const line = path.join(at.top, 'two.jsonl');
  fs.writeFileSync(line, `${JSON.stringify({ type: 'user', uuid: 'w1', timestamp: new Date().toISOString(), cwd: at.root, message: { role: 'user', content: wake('chan_02Other') } })}\n`);
  at.note('SessionStart', { source: 'startup', session_id: 's2', transcript_path: line });
  const its = at.see();
  assert.deepEqual([its.chat, its.loose], ['https://claude.ai/code/project/chan_01Shop', []]);
});

test('the page names no movement twice, and calls nothing that is not there', async () => {
  const { page } = await import('../lib/board.mjs');
  const whole = page();
  const names = [...whole.matchAll(/@keyframes ([\w-]+)/g)].map((one) => one[1]);
  assert.ok(names.length > 5);
  assert.deepEqual(names.filter((one, i) => names.indexOf(one) !== i), []);
  const script = whole.slice(whole.indexOf('<script>')).replace(/\/\/ .*|\/\*[\s\S]*?\*\//g, '').replace(/'(?:[^'\\\n]|\\.)*'/g, "''");
  const called = new Set([...script.matchAll(/(?<![.\w$'`-])([a-z]\w*)\(/g)].map((one) => one[1]));
  const known = /^(if|for|while|switch|catch|return|typeof|await|async|function|super|calc|url|var|rgb|translate|translateX|translateY|scale|rotate|stop|go|on|is|take|get|set)$/;
  const missing = [...called].filter((name) => !known.test(name) && !(name in globalThis) && !/^(addEventListener|matchMedia|getSelection|getComputedStyle|requestAnimationFrame|cancelAnimationFrame)$/.test(name) && !new RegExp(`(?:function |const |let |[,(\\[{] *)${name}\\b(?! *\\()|function ${name}\\(|^ *${name}\\([^)]*\\) \\{`, 'm').test(script));
  assert.deepEqual(missing, []);
});

test('every movement has its own named time and curve, all in one place', async () => {
  const { page } = await import('../lib/board.mjs');
  const whole = page();
  const root = whole.slice(whole.indexOf(':root{'), whole.indexOf('*{box-sizing'));
  const named = new Map([...root.matchAll(/--(\w+):([\d.]+)s (?:ease|cubic-bezier|var\(--spring\))[^;]*;/g)].map((one) => [one[1], Number(one[2])]));
  const script = whole.slice(whole.indexOf('<script>'));
  const used = [...script.matchAll(/(?:pace\('|\}\], '|\{\}, ')(\w+)'/g)].map((one) => one[1]);
  assert.ok(used.length > 15);
  for (const name of used) assert.ok(named.has(name), name);
  // An answer to the hand is quick, and what is small leaves quicker than it came.
  assert.ok(named.get('point') <= 0.12 && named.get('go') < named.get('come') && named.get('unpane') < named.get('pane'));
  assert.match(whole, /prefers-reduced-motion:reduce\)\{\*,\*::before,\*::after\{transition:none!important/);
});

// Work folders, whoever made them and wherever they stand.

/** A work folder with a job's page in it. */
const folder = (at, name, place, page, more = {}) => {
  const where = path.resolve(at.root, place);
  at.git('worktree', 'add', '-q', '-b', name, where, 'main');
  for (const [file, text] of Object.entries({ ...page, ...more })) { fs.mkdirSync(path.dirname(path.join(where, file)), { recursive: true }); fs.writeFileSync(path.join(where, file), text); }
  return where;
};
const save = (at, where, words = 'work') => { at.git('-C', where, 'add', '-A'); at.git('-C', where, 'commit', '-qm', words); };
const PAY = 'Pay by card';
const tick = (text, line) => { assert.ok(text.includes(`- [ ] ${line}`)); return text.replace(`- [ ] ${line}`, `- [x] ${line}. Shown: \`new.mjs\``); };

test('every work folder that Git knows counts, and from inside one it is the same board', async () => {
  const at = await shop();
  const places = ['.aep/worktrees/21-a', '.claude/worktrees/brave-otter', '../shop-orders', '../elsewhere/deep'];
  const lines = [ORDERS, PAY];
  folder(at, '21-a', places[0], { '.aep/jobs/21-a.md': job('In its usual place', lines[0]) });
  folder(at, 'otter', places[1], { '.aep/jobs/22-b.md': job('Made by Claude Code', lines[1]) });
  folder(at, 'orders', places[2], { '.aep/jobs/23-c.md': job('Beside the project', lines[0]) });
  folder(at, 'deep', places[3], { '.aep/jobs/24-d.md': job('Somewhere else', '') });
  const its = at.see();
  const all = at.cards(its);
  assert.deepEqual(all[ORDERS].tasks.map((one) => one.title).sort(), ['Beside the project', 'In its usual place']);
  assert.deepEqual(all[PAY].tasks.map((one) => one.title), ['Made by Claude Code']);
  assert.deepEqual(its.loose.map((one) => one.title), ['Somewhere else']);
  for (const one of places) assert.deepEqual(at.board(path.resolve(at.root, one)).look(true), its, one);
});

test('one job is one card: a copy of its page in another folder says nothing, and a line ticked only in a folder is not done', async () => {
  const at = await shop();
  at.put({ '.aep/jobs/30-mail.md': job('The mail', PAY, '', 'the first step') });
  at.git('add', '-A'); at.git('commit', '-qm', 'a job');
  // Claude Code's folder has the page that goes on; the other two are copies, one of them checked out later.
  const own = folder(at, 'otter', '.claude/worktrees/brave-otter', { '.aep/jobs/30-mail.md': job('The mail goes on', PAY, '', 'the second step') });
  folder(at, '31-a', '.aep/worktrees/31-a', { '.aep/jobs/31-a.md': job('Another', '') });
  folder(at, 'late', '../late', {});
  assert.deepEqual(at.card(PAY).tasks.map((one) => one.title), ['The mail goes on']);
  const text = fs.readFileSync(path.join(own, '.aep/finish.md'), 'utf8');
  fs.writeFileSync(path.join(own, '.aep/finish.md'), tick(text, PAY).replace('iteration 2', 'iteration 9'));
  const its = at.see();
  assert.equal(its.current, 'i2');
  assert.notEqual(at.cards(its)[PAY].state, 'done');
});

test('a folder comes and goes while the board is open, and a job that went in lands in Done without going back', async () => {
  const at = await shop();
  const board = at.board(at.root);
  const seen = [];
  const step = () => { const its = board.look(true); if (its) { const one = at.cards(its)[ORDERS]; seen.push(one.state); return its; } return null; };
  step();
  const own = folder(at, '40-orders', '../shop-orders', { '.aep/jobs/40-orders.md': job('The list', ORDERS) });
  assert.ok(step(), 'a new folder is a change');
  fs.writeFileSync(path.join(own, 'new.mjs'), '');
  fs.writeFileSync(path.join(own, '.aep/finish.md'), tick(fs.readFileSync(path.join(own, '.aep/finish.md'), 'utf8'), ORDERS));
  fs.mkdirSync(path.join(own, '.aep/jobs/done'), { recursive: true });
  fs.renameSync(path.join(own, '.aep/jobs/40-orders.md'), path.join(own, '.aep/jobs/done/40-orders.md'));
  save(at, own); step();
  // It went in on the server: fetched, but not here yet, and its folder is gone already.
  at.git('update-ref', 'refs/remotes/origin/main', '40-orders'); step();
  at.git('worktree', 'remove', '--force', own); step();
  at.git('merge', '-q', '--ff-only', 'refs/remotes/origin/main'); step();
  const states = seen.filter((one, i) => one !== seen[i - 1]);
  assert.equal(states[0], 'next'); assert.equal(states.at(-1), 'done');
  assert.ok(!states.slice(1).includes('next'), states.join(' '));
  assert.equal(seen.indexOf('done') > 0 && seen.slice(seen.indexOf('done')).every((one) => one === 'done'), true, seen.join(' '));
});

test('a folder that goes without its work going in leaves the line waiting, and a job without a line goes', async () => {
  const at = await shop();
  const board = at.board(at.root);
  const first = folder(at, '41-orders', '.aep/worktrees/41-orders', { '.aep/jobs/41-orders.md': job('The list', ORDERS) });
  const second = folder(at, '42-tidy', '../tidy', { '.aep/jobs/42-tidy.md': job('Tidy up', '') });
  let its = board.look(true);
  assert.equal(at.cards(its)[ORDERS].state, 'work'); assert.equal(its.loose.length, 1);
  at.git('worktree', 'remove', '--force', first); at.git('worktree', 'remove', '--force', second);
  its = board.look(true);
  assert.deepEqual(where(at.cards(its)[ORDERS]), [0, 'next']); assert.equal(its.loose.length, 0);
});

test('whoever works in a folder is on its card, from wherever the chat began', async () => {
  for (const [name, place, act] of [
    ['-C from the main folder', '../shop-orders', (at, own) => at.chat.ran(`git -C "${own.replaceAll('\\', '/')}" commit -qm a --allow-empty`)],
    ['-C with a short way', '../shop-orders', (at) => at.chat.ran('git -C ../shop-orders commit -qm a --allow-empty')],
    ['cd from the main folder', '.claude/worktrees/brave-otter', (at) => at.chat.ran('cd .claude/worktrees/brave-otter && git commit -qm a --allow-empty')],
    ['a file written there', '../shop-orders', (at, own) => at.chat.use('Write', { file_path: path.join(own, 'a.mjs'), content: '1' })],
    ['begun in a folder of Claude Code', '.claude/worktrees/brave-otter', (at, own) => { const more = { cwd: own }; at.chat.add({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', id: 'x1', name: 'Bash', input: { command: 'npm test' } }] }, ...more }); }],
  ]) {
    const at = await shop();
    const own = folder(at, 'otter', place, { '.aep/jobs/50-list.md': job('The list', ORDERS) });
    at.note('SessionStart', { source: 'startup', ...(name.startsWith('begun') ? { cwd: own } : {}) });
    act(at, own);
    const its = at.see();
    assert.equal(at.cards(its)[ORDERS].thread, 'works', name);
    assert.equal(at.cards(its)[ORDERS].now, 1, name);
    assert.equal(its.loose.length, 0, name);
  }
});

test('with twenty folders and two that tick differently each card says what holds for it', async () => {
  const at = await shop();
  for (let i = 0; i < 18; i++) folder(at, `${60 + i}-x`, i % 3 ? `.aep/worktrees/${60 + i}-x` : `../x/${60 + i}-x`, { [`.aep/jobs/${60 + i}-x.md`]: job(`Small ${i}`, '') });
  const a = folder(at, '80-orders', '../orders', { '.aep/jobs/80-orders.md': job('The list', ORDERS) });
  const b = folder(at, '81-mail', '.aep/worktrees/81-mail', { '.aep/jobs/81-mail.md': job('The mail', PAY) });
  for (const [where, line] of [[a, PAY], [b, ORDERS]]) { const file = path.join(where, '.aep/finish.md'); fs.writeFileSync(file, tick(fs.readFileSync(file, 'utf8'), line)); }
  const its = at.see();
  // Each ticked the line of the other: that is no work of its own, and nothing is in main.
  assert.deepEqual([ORDERS, PAY].map((one) => at.cards(its)[one].state), ['work', 'work']);
  assert.equal(its.loose.length, 18);
  assert.equal(its.iterations.find((one) => one.name === 'i2').done, 1);
});

test('what the product does is read from its pages, also out of main while the folder stands on another branch', async () => {
  const at = await shop();
  const was = () => at.see().iterations.filter((one) => one.kind === 'was').map((one) => [one.name, one.cards.map((card) => card.title)]);
  assert.deepEqual(was(), [['i1', ['Order for a day', 'See all breads']]]);
  const PAY = '---\narea: selling\niteration: i1\nproof: `test/mail.mjs`\n---\n# Pay at the till\n\nBy card,\nor in cash.\n\nBroken: 2027-01-02, no receipt\n';
  at.git('switch', '-qc', 'wild');
  fs.rmSync(path.join(at.root, '.aep/features'), { recursive: true });
  at.put({ '.aep/features/pay.md': PAY });
  assert.deepEqual(was(), [['i1', ['Order for a day', 'See all breads']]]);
  at.git('switch', '-qC', 'main');
  assert.deepEqual(was(), [['i1', ['Pay at the till']]]);
  const card = at.card('Pay at the till');
  assert.deepEqual([card.state, card.about, card.say], ['fix', 'By card, or in cash.', 'Repair: 2027-01-02, no receipt']);
  // A page that is being written is the one it was.
  const its = at.board(at.root); its.look(true);
  at.put({ '.aep/features/pay.md': '' });
  const torn = its.look(true);
  assert.deepEqual([torn.torn.file, torn.iterations[0].cards[0].title], ['features/pay.md', 'Pay at the till']);
});

test('a finished job whose page is gone leaves its line done, and no older folder brings it back', async () => {
  const at = await shop();
  at.begin();
  at.change(`${TREE}/.aep/finish.md`, `[ ] ${ORDERS}`, `[x] ${ORDERS}. Shown: \`test/mail.mjs\``);
  at.chat.ran(`cd ${TREE} && git add -A && git commit -qm wip`);
  // One folder began from it while it was open, one when it was finished.
  at.git('worktree', 'add', '-q', '-b', '13-pay', '.aep/worktrees/13-pay', '12-orders');
  at.chat.ran(`cd ${TREE} && mkdir -p .aep/jobs/done && mv .aep/jobs/12-orders.md .aep/jobs/done/ && git add -A && git commit -qm done`);
  at.git('worktree', 'add', '-q', '-b', '14-door', '.aep/worktrees/14-door', '12-orders');
  at.git('merge', '-q', '12-orders'); at.git('worktree', 'remove', '--force', TREE);
  assert.deepEqual([where(at.card(ORDERS)), at.card(ORDERS).jobs], [[3, 'done'], 1]);
  fs.rmSync(path.join(at.root, '.aep/jobs/done/12-orders.md')); at.git('commit', '-qam', 'cleared');
  const its = at.see();
  assert.deepEqual([where(at.cards(its)[ORDERS]), at.cards(its)[ORDERS].jobs, its.loose], [[3, 'done'], undefined, []]);
  assert.deepEqual(where(at.card('Pay by card')), [0, 'next']);
});

test('a chat that only looks into a work folder is not on its card, nor one that runs its program for something else', async () => {
  for (const line of [`cat ${TREE}/.aep/jobs/12-orders.md 2>/dev/null`, `cd ${TREE}; git status --short; git log -2; cat a.mjs | head -3`, `W=${TREE}; git -C $W diff --stat main | tail -5`, `node "${TREE}/a.mjs" up`, `cat > notes.md <<'E'\nIt stands in ${TREE}\nE`]) {
    const its = await shop(); its.begin(); its.put({ [`${TREE}/a.mjs`]: '' }); fs.writeFileSync(its.record, ''); its.note('SessionStart', { source: 'startup' });
    its.chat.ran(line);
    assert.deepEqual([its.card(ORDERS).now, its.card(ORDERS).chats], [undefined, undefined], line);
    its.chat.ran(`cd ${TREE} && git commit -qm a --allow-empty`);
    assert.equal(its.card(ORDERS).now, 1, line);
  }
});

test('lines that the person has not agreed to are marked as a suggestion, and no more once they have', async () => {
  const at = await shop({ '.aep/finish.md': PAGE.replace(/- agreed: .*/, '- agreed: not yet') });
  at.begin();
  assert.deepEqual(['Pay by card', ORDERS, MAIL].map((one) => at.card(one).draft), [true, undefined, undefined]);
  at.put({ '.aep/finish.md': PAGE });
  assert.equal(at.card('Pay by card').draft, undefined);
});

test('a repair release in work has its own place in the line, with its jobs as cards, and is green once it is out', async () => {
  const mends = (title) => job(title, 'none', '- release: 2.0.1\n');
  const at = await shop({ '.aep/finish.md': PAGE.replace(/- agreed: .*/, '- agreed: not yet'), '.aep/jobs/done/20-till.md': mends('The till counts right') });
  folder(at, '21-door', '.aep/worktrees/21-door', { '.aep/jobs/21-door.md': mends('The door shuts') });
  const line = (its) => its.iterations.filter((one) => !/^(next|later)$/.test(one.name)).map((one) => [one.name, one.tag, Boolean(one.out)]);
  let its = at.see();
  assert.deepEqual(line(its), [['i1', '2.0.0', true], ['v2.0.1', '2.0.1', false], ['i2', '2.1.0', false]]);
  assert.equal(its.current, 'v2.0.1', 'what is in work is shown first, not what nobody agreed to');
  assert.deepEqual(its.iterations[1].cards.map((one) => [one.title, one.state]).sort(), [['The door shuts', 'work'], ['The till counts right', 'done']]);
  assert.equal(its.loose.length, 0);
  // The iteration is agreed: that is what is in work, and the repair stays before it.
  at.put({ '.aep/finish.md': PAGE });
  assert.equal(at.see().current, 'i2');
  at.put({ '.aep/iterations.md': '# Iterations\n\n- i1, accepted 2027-01-01, out as 2.0.0: breads and orders. After it 2.0.1: repairs.\n' });
  its = at.see();
  assert.deepEqual(line(its)[1], ['v2.0.1', '2.0.1', true]);
  assert.ok(its.iterations[1].cards.some((one) => one.title === 'The till counts right' && one.state === 'done'));
});

test('small work counts in its iteration without flooding it: one alone is a card, several are one card that lists them', async () => {
  const small = (title, of = 'i2') => `# ${title}\n\n## goal\n\n- serves: none\n- release: ${of}\n`;
  const at = await shop({ '.aep/jobs/done/a-typo.md': small('A typo on the door') });
  const now = () => at.see().iterations.find((one) => one.name === 'i2');
  const before = now();
  assert.deepEqual(before.cards.filter((one) => /typo|Small/.test(one.title)).map((one) => [one.title, one.state]), [['A typo on the door', 'done']]);
  assert.equal(before.all, 4, 'the lines that were agreed to are counted, and nothing beside them');
  folder(at, 'the-total', '.aep/worktrees/the-total', { '.aep/jobs/the-total.md': small('The total is a cent off') });
  const both = now().cards.filter((one) => /typo|Small|cent/.test(one.title));
  assert.equal(both.length, 1);
  assert.equal(both[0].title, 'Small work'); assert.equal(both[0].jobs, 2); assert.equal(both[0].over, 1); assert.notEqual(both[0].state, 'done');
  assert.deepEqual(both[0].tasks.map((one) => [one.title, one.state]).sort(), [['A typo on the door', 'done'], ['The total is a cent off', 'begun']]);
  assert.equal(at.see().loose.length, 0);
  // A page that grew is work of its own.
  folder(at, 'a-shop-sign', '.aep/worktrees/a-shop-sign', { '.aep/jobs/a-shop-sign.md': `${small('A shop sign')}\n## proof\n\n- it is lit at night\n` });
  assert.ok(now().cards.some((one) => one.title === 'A shop sign'));
  // The same in a repair release.
  at.put({ '.aep/jobs/done/x.md': small('A door handle', '2.0.1'), '.aep/jobs/done/y.md': small('A window', '2.0.1') });
  const repair = at.see().iterations.find((one) => one.name === 'v2.0.1');
  assert.deepEqual(repair.cards.map((one) => [one.title, one.state, one.jobs]), [['Small work', 'done', 2]]);
});
