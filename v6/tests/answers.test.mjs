// What the person says on the Board: none of it is ever lost, changed on the way, or taken for an answer to something else.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { browser } from './browser.mjs';

const ends = [];
after(async () => { for (const end of ends.reverse()) await end(); });
const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

/** In the page: a project whose cards the test sets, and a chat that takes what is sent when it is told to. */
function beside() {
  window.got = []; window.takes = true; window.slow = 0;
  window.cards1 = [];
  window.ASK = (text, ...labels) => ({ look: 'ask', asks: [{ text, options: labels.map((label) => ({ label })) }] });
  window.show1 = (...list) => { window.cards1 = list.map(([id, more]) => ({ id, title: `Line ${id}`, col: more ? 2 : 1, state: more ? 'need' : 'work', say: '', ...more })); take({ id: 'shop', name: 'Shop', computer: 'here', current: '2', loose: [], iterations: [{ name: '2', label: 'Iteration 2', kind: 'now', cards: window.cards1, all: list.length, done: 0 }] }); };
  window.open1 = (id) => pane(asking().find((one) => one.id === id));
  window.write = (text) => { const area = document.querySelector('#pane .say textarea'); area.focus(); area.value = text; area.setSelectionRange(text.length, text.length); area.dispatchEvent(new Event('input')); };
  window.area = () => document.querySelector('#pane .say textarea')?.value;
  window.body1 = () => document.querySelector('#pane .body:not(.ghost)')?.innerText ?? '';
  window.push = (word) => [...document.querySelectorAll('#pane .left button, #note button')].find((one) => one.textContent === word).click();
  window.leave1 = () => document.activeElement.blur();
  // Ten seconds later, without waiting for them.
  const real = Date.now.bind(Date); let on = 0; Date.now = () => real() + on; window.pass = (ms) => { on += ms; };
  door = { listen: null, send: async (text) => { await new Promise((done) => setTimeout(done, window.slow)); if (window.takes) window.got.push(text); return window.takes; } };
}
let its; let port;
test.before(async () => {
  const { page } = await import('../lib/board.mjs');
  const whole = page(`<script>(${beside})();</script>`);
  const server = http.createServer(({ url }, answer) => { if (url === '/') answer.setHeader('content-type', 'text/html').end(whole); else if (url === '/live') answer.setHeader('content-type', 'text/event-stream').write(':\n\n'); else answer.end('x'); });
  await new Promise((done) => { server.listen(0, '127.0.0.1', done); }); ({ port } = server.address());
  ends.push(() => { server.closeAllConnections(); server.close(); });
  its = await browser(); if (its) ends.push(() => its.end());
});
const on = (name, go) => test(name, async (t) => {
  if (!its) { t.skip('no browser on this computer'); return; }
  const open = async (clear) => { await its.send('Page.navigate', { url: `http://127.0.0.1:${port}/` }); await wait(350); if (clear) { await its.run('localStorage.clear(); sessionStorage.clear()'); await open(false); } };
  await open(true);
  await go(its.run, { again: () => open(false) });
  assert.deepEqual(its.errors.splice(0), []);
});

on('a draft stays when the card asks something else, is shown there, and goes only by their press', async (run, { again }) => {
  await run('show1(["a", ASK("Which day?")]); open1("a"); write("monday morning"); leave1()');
  await run('show1(["a", ASK("Which hour?")])');
  assert.equal(await run('area()'), '');
  assert.match(await run('body1()'), /You had written: “monday morning”/);
  // Reloaded it is still there.
  await again(); await run('show1(["a", ASK("Which hour?")])');
  assert.match(await run('body1()'), /monday morning/);
  await run('write("at nine"); push("Use it here")');
  assert.equal(await run('area()'), 'at nine\nmonday morning');
  assert.doesNotMatch(await run('body1()'), /You had written/);
  await run('show1(["a", ASK("Which shop?")]); leave1()'); await wait(900);
  await run('push("Drop it")');
  assert.doesNotMatch(await run('body1() + JSON.stringify(told)'), /monday/);
});

on('a question that is covered for a moment, and a card that is missing once, have their answer back', async (run) => {
  await run('show1(["a", ASK("Which day?")]); open1("a"); write("monday"); leave1()');
  await run('show1(["a", ASK("May I go on?")]); show1(["a", ASK("Which day?")])');
  assert.equal(await run('area()'), 'monday');
  await run('show1(); show1(["a", ASK("Which day?")]); open1("a")');
  assert.equal(await run('area()'), 'monday');
});

on('what was saved for an older question goes along with that question', async (run) => {
  await run('takes = false; show1(["a", ASK("Which day?")], ["b", ASK("Which shop?")]); open1("a"); write("monday"); leave1(); onward()');
  await wait(100);
  await run('show1(["a", ASK("Which hour?")], ["b", ASK("Which shop?")]); takes = true; write("the small one"); leave1(); onward()'); await wait(100);
  await run('unpane()'); await wait(200);
  const [text, ...more] = await run('got');
  assert.equal(more.length, 0);
  assert.match(text, /Line a[\s\S]*It had asked: Which day\?\n {3}monday/); assert.match(text, /Line b\n {3}the small one/);
  // Once it has arrived it isn't sent or shown again.
  await run('open1("a"); unpane()'); await wait(200);
  assert.equal(await run('got.length'), 1);
});

on('what was half written of a card that asks nothing any more is told, and nothing of it goes by itself', async (run) => {
  await run('show1(["a", ASK("Which day?")]); open1("a"); write("monday"); leave1(); show1(["a"]); pass(11000); show1(["a"])');
  await wait(100);
  assert.match(await run('document.querySelector("#note").innerText'), /You had written about “Line a”: “monday”/);
  assert.deepEqual(await run('got'), []);
  await run('push("Send it")'); await wait(200);
  assert.match((await run('got'))[0], /It had asked: Which day\?\n {3}monday/);
});

on('a box somebody writes in is never made anew, and keeps its question until they leave it', async (run) => {
  await run('show1(["a", { look: "app", wants: "Try it", tries: true }]); open1("a"); write("it is"); window.old = document.querySelector("#pane .say textarea")');
  await run('show1(["a", { look: "app", wants: "Try it", tries: true, title: "Another name" }])');
  assert.equal(await run('old.isConnected && document.activeElement === old'), true);
  await run('show1(["a", ASK("Which day?")]); write("it is slow")');
  assert.equal(await run('old.isConnected && document.activeElement === old'), true);
  assert.match(await run('body1()'), /It no longer asks this/);
  await run('show1()'); assert.equal(await run('old.isConnected && !document.querySelector("#pane").inert'), true);
  await run('show1(["a", ASK("Which day?")]); onward()'); await wait(300);
  assert.match(await run('body1()'), /Which day\?/); assert.equal(await run('area()'), '');
  await run('unpane()'); await wait(200);
  assert.match((await run('got'))[0], /It had asked: Try it\n {3}it is slow/);
});

on('what is changed while the message is under way is not taken for sent', async (run) => {
  await run('slow = 400; show1(["a", ASK("Which day?")]); open1("a"); write("monday"); leave1(); onward()'); await wait(100);
  await run('open1("a"); write("no, sunday")'); await wait(600);
  assert.equal(await run('unitsOf(cards1[0])[0].how'), '');
  await run('leave1(); onward()'); await wait(600);
  assert.deepEqual((await run('got')).map((text) => text.split('\n').at(-1).trim()), ['monday', 'no, sunday']);
  // The same where it was copied.
  await run('door = null; window.held = []; navigator.clipboard.writeText = (text) => new Promise((done) => { held.push(text); setTimeout(done, 300); }); show1(["b", ASK("Which shop?")]); open1("b"); write("small"); leave1(); onward()'); await wait(80);
  await run('open1("b"); write("large")'); await wait(500);
  assert.equal(await run('unitsOf(cards1[0])[0].how'), '');
});

on('an answer stays the one they chose, in whatever order the options come', async (run) => {
  await run('takes = false; show1(["a", ASK("Which day?", "Monday", "Sunday")], ["b", ASK("Which shop?")]); open1("a"); pick(0, 1)'); await wait(600);
  await run('show1(["a", ASK("Which day?", "Sunday", "Monday")], ["b", ASK("Which shop?")]); takes = true; unpane(); open1("a")'); await wait(200);
  assert.equal(await run('document.querySelector("#pane .opt[aria-pressed=true] b").textContent'), 'Sunday');
  assert.match((await run('got'))[0], /Which day\? Sunday/);
});
