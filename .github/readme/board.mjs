// Takes the README's picture of the board, board-dark.png and board-light.png beside this file, of an invented bakery:
//   node .github/readme/board.mjs
// It starts the board on an empty project in a place of its own, without a window, and hands the page what it shows.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { browser } from '../../tests/browser.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const its = fs.mkdtempSync(path.join(os.tmpdir(), 'aep-picture-'));
fs.mkdirSync(path.join(its, 'shop/.aep'), { recursive: true });
execFileSync('git', ['-C', path.join(its, 'shop'), 'init', '-q']);

const c = (id, title, col, state, more = {}) => ({ id, title, col, state, say: '', ...more });
const old = (n, k, tag, stage) => ({ name: `i${n}`, label: `Iteration ${n}`, kind: 'was', tag, stage, out: true, all: k, done: k, cards: Array.from({ length: k }, (_, i) => c(`o${n}${i}`, `Piece ${n}.${i + 1}`, 3, 'done')) });
const now = Date.now();
const cards = [
  c('a', 'Cancel an order', 0, 'next'), c('b', 'A note for allergies', 0, 'next', { may: true }), c('c', 'Open on holidays', 0, 'next'),
  c('d', 'Orders by pickup hour', 1, 'work', { say: 'The list by hour', thread: 'works', now: 2, crew: [{kind:'build'},{kind:'research'}], jobs: 3, over: 1, chats: [{ page: 'https://claude.ai/code/session_1', title: 'Orders' }] }),
  c('e', 'A receipt by mail', 1, 'fix', { say: 'The sum was wrong', thread: 'works', now: 1, crew: [{kind:'repair'}], jobs: 2, over: 1, pr: 41 }),
  c('f', 'Pay by card', 2, 'need', { say: 'Does paying feel right?', thread: 'paused', jobs: 2, over: 2, pr: 43, look: 'app', tries: 'https://shop.example/' }),
  c('g', "Mail when it's ready", 2, 'check', { say: 'Tests are running', thread: 'works', now: 1, crew: [{kind:'check'}], jobs: 1, over: 0, pr: 44 }),
  c('h', 'See all breads', 3, 'done', { jobs: 2, over: 2, worked: 3 }), c('i', 'Order for a day', 3, 'done', { jobs: 1, over: 1, added: true, worked: 1 }),
];
const state = { id: 'x', name: 'Bakery shop', draft: false, torn: null, current: 'i4', computer: 'PC', today: 1, loose: [c('thread z', 'Draw the new sign', 1, 'work', { loose: true, say: 'Two drafts', thread: 'works', now: 1, crew: [{kind:'build'}] })], iterations: [old(1, 4, '1.0.0', 'alpha'), old(2, 3, '1.1.0', 'alpha'), old(3, 5, '2.0.0', 'beta'), { name: 'i4', label: 'Iteration 4', kind: 'now', tag: '2.1.0', stage: 'beta', cards, all: 8, done: 2 }, { name: 'next', label: 'Iteration 5', kind: 'next', all: 2, done: 0, cards: [c('n1', 'A weekly order', 0, 'next'), c('n2', 'Bags to choose', 0, 'next')] }, { name: 'later', label: 'Later', kind: 'later', all: 3, done: 0, cards: [c('l1', 'A second branch', 0, 'next'), c('l2', 'Gift cards', 0, 'next'), c('l3', 'An app', 0, 'next')] }] };

const board = spawn(process.execPath, [path.join(here, '../../board.mjs'), path.join(its, 'shop'), '--here'], { env: { ...process.env, AEP_TEST_ROOT: its, AEP_HOME: path.join(its, 'aep') } });
const url = await new Promise((done) => board.stdout.on('data', (text) => { const at = /http:\S+/.exec(text); if (at) done(at[0]); }));
const rest = (ms) => new Promise((done) => setTimeout(done, ms));
for (const mode of ['dark', 'light']) {
  const page = await browser({ width: 1140, height: 640 });
  const shot = async (extra) => (await page.send('Page.captureScreenshot', { format: 'png', ...extra })).data;
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1140, height: 640, deviceScaleFactor: 2, mobile: false });
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: mode }] });
  await page.send('Page.navigate', { url }); await rest(2500);
  await page.run(`take(${JSON.stringify(state)})`); await rest(3500);
  const data = await shot();
  // The same corners as the other pictures have.
  await page.send('Page.navigate', { url: 'about:blank' }); await rest(300);
  await page.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  await page.run(`document.body.style.margin = 0; document.body.innerHTML = '<div style="height:606px;overflow:hidden;border-radius:27px"><img width="1140" style="display:block" src="data:image/png;base64,${data}"></div>'`); await rest(500);
  fs.writeFileSync(path.join(here, `board-${mode}.png`), Buffer.from(await shot({ clip: { x: 0, y: 0, width: 1140, height: 606, scale: 1 } }), 'base64'));
  await page.end();
}
board.kill();
