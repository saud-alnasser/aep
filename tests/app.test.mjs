// The Board's play button starts the person's own app, and nothing else.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { browser } from './browser.mjs';
import { HERE, toy } from './toy.mjs';

const ends = [];
after(async () => { for (const end of ends.reverse()) await end(); });
const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
const until = async (what, ms = 20_000) => { for (const end = Date.now() + ms; Date.now() < end;) { const its = await what(); if (its) return its; await wait(40); } return assert.fail(`never: ${what}`); };
const free = () => new Promise((done) => { const its = net.createServer().listen(0, '127.0.0.1', () => { const { port } = its.address(); its.close(() => done(port)); }); });
const up = (port) => new Promise((done) => { const its = net.connect({ host: '127.0.0.1', port }).on('connect', () => { its.destroy(); done(true); }).on('error', () => done(false)); });
/** An app that begins another one, as `npm run` does, and that one answers. */
const APP = `const { spawn } = require('node:child_process'); const [port, child] = process.argv.slice(2);
if (child) require('node:http').createServer((_, answer) => answer.end('bread')).listen(port, '127.0.0.1'); else { console.log('\\x1b[32mbaking'); spawn(process.execPath, [__filename, port, 'child'], { stdio: 'inherit' }); setInterval(() => {}, 1000); }`;
const PAGE = '# Bakery shop: iteration 2, for the street\n\n- agreed: 2027-01-03, 2 lines\n\n## must\n\n- [x] See all breads. Shown: `app.js`\n- [ ] Pay by card\n';

async function shop(tries, { address, more = {}, files = {} } = {}) {
  const port = await free();
  const row = `- try: ${tries ?? 'http://127.0.0.1:PORT/ with `node app.js PORT`'}`.replaceAll('PORT', port);
  const at = toy({ ...(address === undefined ? {} : { address }), files: { '.aep/finish.md': PAGE, '.aep/project.md': `# Shop\n\n${row}\n`, 'app.js': APP, ...files } });
  ends.push(() => at.away());
  const opened = path.join(at.top, 'opened');
  const its = spawn(process.execPath, [path.join(HERE, 'board.mjs'), at.root, '--here'], { env: { ...at.env, AEP_OPENED: opened, ...more } });
  ends.push(async () => { if (its.exitCode === null) { await at.stop?.(); await until(async () => !await up(port)).catch(() => {}); its.kill(); await new Promise((done) => { its.on('exit', done); }); } });
  const url = await new Promise((done) => { its.stdout.on('data', (text) => { const found = /http\S+/.exec(text); if (found) done(found[0]); }); });
  const own = { host: new URL(url).host, origin: new URL(url).origin };
  const post = (name, body = '', headers = {}) => new Promise((done, fail) => { const one = http.request(new URL(name, url), { method: 'POST', headers: { ...own, ...headers } }, (answer) => { let text = ''; answer.on('data', (part) => { text += part; }).on('end', () => done({ code: answer.statusCode, its: text ? JSON.parse(text) : null })); }).on('error', fail); one.end(body); });
  // A board that is killed hard can end nothing any more.
  at.stop = () => post('/stop');
  let now = null;
  const line = http.get(new URL('/live', url), (answer) => { let text = ''; answer.on('error', () => {}).on('data', (part) => { text += part; const all = text.split('\n\n'); text = all.pop(); for (const one of all) if (one.startsWith('data: ')) now = JSON.parse(one.slice(6)); }); }).on('error', () => {});
  ends.push(() => line.destroy());
  const see = () => now?.iterations.find((one) => one.name === 'i2');
  await until(see);
  return { ...at, port, url, its, post, see, line, opened: () => { try { return fs.readFileSync(opened, 'utf8'); } catch { return ''; } } };
}

test('the app starts only after the person saw its command and its folder, and ends with all that it began', async () => {
  const at = await shop();
  await until(() => at.see().app?.at === 'off');
  assert.equal(at.see().tries, undefined);
  // Nobody else can ask for it, and nothing else can be asked for.
  assert.equal((await at.post('/start', 'iteration i2', { origin: 'https://evil.example' })).code, 403);
  assert.equal((await at.post('/start', 'iteration i2', { host: 'evil.example' })).code, 403);
  assert.equal((await at.post('/start', 'iteration i2', { 'sec-fetch-site': 'cross-site' })).code, 403);
  assert.equal((await at.post('/start', 'pay by card')).code, 404);
  const first = (await at.post('/start', 'iteration i2')).its.ask;
  assert.deepEqual([first.command, first.folder], [`node app.js ${at.port}`, at.root]);
  // A word that was never given, or one that was given for another showing, is no yes.
  assert.ok((await at.post('/start', 'iteration i2\nyes')).its.ask);
  assert.ok((await at.post('/start', `iteration i2\n${first.word}`)).its.ask);
  await wait(300);
  assert.equal(await up(at.port), false);
  const { word } = (await at.post('/start', 'iteration i2')).its.ask;
  // The command was changed between showing and yes: it is asked again.
  const page = path.join(at.root, '.aep/project.md'); const was = fs.readFileSync(page, 'utf8');
  fs.writeFileSync(page, was.replace('app.js', 'app.js --all')); at.git('commit', '-qam', 'another');
  assert.match((await at.post('/start', `iteration i2\n${word}`)).its.ask.command, /--all/);
  fs.writeFileSync(page, was); at.git('commit', '-qam', 'as before');
  const again = (await at.post('/start', 'iteration i2')).its.ask;
  assert.deepEqual((await at.post('/start', `iteration i2\n${again.word}`)).its, {});
  // Pressed twice it is one app and one window, also in the moment when it answers and nobody has seen it yet.
  await until(() => up(at.port));
  assert.deepEqual((await at.post('/start', 'iteration i2')).its, {});
  await until(() => at.see().app?.at === 'runs');
  assert.equal(await up(at.port), true);
  assert.equal(at.opened(), `http://127.0.0.1:${at.port}/\n`);
  assert.equal(at.see().tries, `http://127.0.0.1:${at.port}/`);
  assert.equal((await at.post('/stop')).code, 204);
  await until(async () => !await up(at.port));
  await until(() => at.see().app?.at === 'off');
  // Allowed once, it isn't asked again.
  assert.deepEqual((await at.post('/start', 'iteration i2')).its, {});
  await until(() => at.see().app?.at === 'runs');
  assert.doesNotMatch(fs.readFileSync(path.join(at.env.AEP_HOME, 'state/board/started.json'), 'utf8'), /app|shop/);
});

test('a press that is on its way while the app comes up opens no second window', async () => {
  const at = toy({ files: { '.aep/project.md': '# Shop\n\n- try: http://127.0.0.1:PORT/ with `node app.js PORT`\n'.replaceAll('PORT', await free()), 'app.js': APP } });
  ends.push(() => at.away());
  // The press asks the app while it starts, and hears that it answers only once it runs and was opened.
  const code = `import net from 'node:net'; import { EventEmitter } from 'node:events'; import { app } from ${JSON.stringify(new URL('../lib/app.mjs', import.meta.url).href)};
    let opened = 0; const its = app(process.argv[1], { tell() {}, open() { opened += 1; } });
    const runs = async () => { while (its.state().at === 'starts') await new Promise((done) => setTimeout(done, 20)); };
    await its.press((await its.press()).ask.word);
    const real = net.connect; net.connect = () => { const line = new EventEmitter(); line.destroy = () => {}; runs().then(() => line.emit('connect')); return line; };
    const late = its.press(); net.connect = real;
    await late; console.log(its.state().at, opened); await its.press(); console.log(opened); process.exit();`;
  const its = spawn(process.execPath, ['--input-type=module', '-e', code, at.root], { cwd: at.root, env: at.env });
  let said = ''; for (const from of [its.stdout, its.stderr]) from.on('data', (part) => { said += part; });
  await new Promise((done) => { its.on('close', done); });
  assert.equal(said, 'runs 1\n2\n', 'once it runs, a press opens it');
});

test('the app ends with the board, and one that runs already is only opened', async () => {
  const at = await shop(undefined, { more: { AEP_BOARD_IDLE: '150' } });
  const { word } = (await at.post('/start', 'iteration i2')).its.ask;
  await at.post('/start', `iteration i2\n${word}`);
  await until(() => at.see().app?.at === 'runs');
  at.line.destroy();
  await wait(600);
  assert.equal(at.its.exitCode, null, 'it stays longer while the app runs');
  await until(() => at.its.exitCode !== null);
  await until(async () => !await up(at.port));

  const two = await shop();
  const other = http.createServer((_, answer) => answer.end('mine')).listen(two.port, '127.0.0.1'); ends.push(() => { other.closeAllConnections(); other.close(); });
  await wait(100);
  assert.deepEqual((await two.post('/start', 'iteration i2')).its, {});
  assert.equal(two.opened(), `http://127.0.0.1:${two.port}/\n`);
  await two.post('/stop');
  await wait(300);
  assert.equal(await up(two.port), true, 'what it did not start it does not end');
});

test('an app that ends or never answers says why, in its own last words', async () => {
  const at = await shop('http://127.0.0.1:PORT/ with `node bad.js`', { files: { 'bad.js': 'console.error("\\x1b[31mno flour\\x1b[0m \\u202Eleft"); process.exit(3);' } });
  await at.post('/start', `iteration i2\n${(await at.post('/start', 'iteration i2')).its.ask.word}`);
  const bad = await until(() => at.see().app?.at === 'failed' && at.see().app);
  assert.deepEqual([bad.why, bad.rows], ['It ended by itself.', ['no flour left']]);
  const two = await shop('http://127.0.0.1:PORT/ with `node slow.js`', { more: { AEP_BOARD_PATIENCE: '900' }, files: { 'slow.js': 'require("node:fs").writeFileSync("pid", String(process.pid)); setInterval(() => {}, 1000);' } });
  await two.post('/start', `iteration i2\n${(await two.post('/start', 'iteration i2')).its.ask.word}`);
  const slow = await until(() => two.see().app?.at === 'failed' && two.see().app);
  assert.match(slow.why, /^Nothing answered/);
  const pid = Number(fs.readFileSync(path.join(two.root, 'pid'), 'utf8'));
  await until(() => { try { process.kill(pid, 0); return false; } catch { return true; } });
});

test('a command counts only in its exact form, out of main, in the person\'s own project', async () => {
  const at = toy({ files: { '.aep/project.md': '' } }); ends.push(() => at.away());
  Object.assign(process.env, { AEP_TEST_ROOT: at.top, AEP_HOME: at.env.AEP_HOME, GIT_CONFIG_GLOBAL: at.env.GIT_CONFIG_GLOBAL, GIT_CONFIG_NOSYSTEM: '1', GH_CONFIG_DIR: at.env.GH_CONFIG_DIR });
  const { named } = await import('../lib/app.mjs');
  const { anew } = await import('../lib/git.mjs');
  const page = path.join(at.root, '.aep/project.md');
  const says = (text, commit = true) => { fs.writeFileSync(page, text); if (commit) at.git('commit', '-qam', 'x', '--allow-empty'); anew?.(); return named(at.root); };
  const GOOD = '- try: http://localhost:5173/ with `npm run dev`\n';
  assert.deepEqual(says(GOOD), { url: 'http://localhost:5173/', command: 'npm run dev' });
  for (const bad of ['- try: http://localhost:5173/, start it with `npm run dev`\n', '- try: http://example.com/ with `npm run dev`\n', '- try: http://localhost.example.com/ with `x`\n', '- try: http://a@localhost:5173/ with `x`\n', '- try: http://localhost:5173/ with `npm run dev` and `more`\n', `${GOOD}${GOOD}`, '- try: http://localhost:5173/ with `npm run \u202Edev`\n', '- try: http://localhost:5173/ with `npm\u200B run dev`\n', '- try: http://localhost:5173/ with `npm\trun`\n', '- try: http://localhost:99999/ with `x`\n']) assert.equal(says(bad), null, JSON.stringify(bad));
  // Changed here and not committed, or on another branch: that is not main's word.
  says(GOOD); assert.equal(says(GOOD.replace('dev', 'all'), false), null);
  says(GOOD); at.git('switch', '-qc', 'try'); anew?.(); assert.equal(named(at.root), null);
  at.git('switch', '-q', 'main'); anew?.(); assert.ok(named(at.root));
  at.git('remote', 'set-url', 'origin', 'https://github.com/bo/shop.git'); anew?.(); assert.equal(named(at.root), null);
  at.git('remote', 'set-url', 'origin', 'https://git.example.com/ana/shop.git'); anew?.(); assert.equal(named(at.root), null);
  at.git('remote', 'remove', 'origin'); anew?.(); assert.ok(named(at.root));
});

test('on the page: a press shows the command, Cancel starts nothing, Start it starts it, and it can be stopped', async (t) => {
  const its = await browser();
  if (!its) { t.skip('no browser on this computer'); return; }
  ends.push(() => its.end());
  const at = await shop();
  await its.send('Page.navigate', { url: at.url });
  const see = (script) => until(() => its.run(script).catch(() => false));
  const label = (words) => see(`document.querySelector('#try')?.getAttribute('aria-label') === ${JSON.stringify(words)}`);
  await label('Start the app');
  await its.run('document.querySelector("#try").click()');
  await see('!document.querySelector("#app").hidden');
  assert.deepEqual(await its.run('[...document.querySelectorAll("#app :is(b,pre,small,button)")].map((one) => one.textContent)'), ['Start it on this computer?', `node app.js ${at.port}`, `in ${at.root}`, 'Cancel', 'Start it']);
  await its.run('[...document.querySelectorAll("#app button")][0].click()');
  await wait(400); assert.equal(await up(at.port), false);
  await its.run('document.querySelector("#try").click()'); await see('!document.querySelector("#app").hidden && !document.querySelector("#app").inert');
  await its.run('document.querySelector("#app .yes").click()');
  await see('document.querySelector("#try").href && !document.querySelector(".halt").hidden');
  assert.equal(await up(at.port), true);
  await its.run('document.querySelector(".halt").click()');
  await label('Start the app');
  assert.deepEqual(its.errors, []);
});
