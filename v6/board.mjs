// The board of a project: a page on this computer alone, that follows the files by itself.
//   node board.mjs [<folder>]    opens it. Started once more it opens the one that runs
// From a terminal it runs there until Ctrl+C. Started by a program, such as an agent, it goes on by itself
// and gives the address back. Ten minutes after the last page closed it ends. It changes nothing in the project.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { board, where } from './lib/board.mjs';

const test = Boolean(process.env.AEP_TEST_ROOT);
const IDLE = test && Number(process.env.AEP_BOARD_IDLE) || 10 * 60_000;
const LOOK = 400;
const here = process.argv.includes('--here');
const folder = path.resolve(process.argv.slice(2).find((one) => !one.startsWith('--')) ?? '.');
if (!fs.existsSync(folder)) { console.error(`${folder} is not there.`); process.exit(1); }
const { root, id } = where(folder);

/** Opens an address or a page the way a click on it would. */
function open(what) {
  if (test) { if (process.env.AEP_OPENED) fs.appendFileSync(process.env.AEP_OPENED, `${what}\n`); return; }
  const [name, ...args] = process.platform === 'win32' ? ['rundll32', 'url.dll,FileProtocolHandler', what] : process.platform === 'darwin' ? ['open', what] : ['xdg-open', what];
  spawn(name, args, { stdio: 'ignore', detached: true }).on('error', () => { /* no browser here: the address stands in the terminal */ }).unref();
}

/** Whose board answers at a port, or null. */
const who = (port) => new Promise((done) => {
  http.get({ host: '127.0.0.1', port, path: '/who', timeout: 1500 }, (its) => { its.resume(); done(its.headers['aep-board'] ?? null); }).on('error', () => done(null)).on('timeout', function late() { this.destroy(); done(null); });
});
// Always the same few ports for a project, so that a page that is still open finds it again.
const ports = Array.from({ length: 10 }, (_, i) => 20000 + (parseInt(id.slice(0, 8), 16) + i * 1013) % 20000);
const address = (port) => `http://127.0.0.1:${port}/`;

const page = fs.readFileSync(path.join(import.meta.dirname, 'lib/board.html'), 'utf8').replace(/\r\n/g, '\n');
const sum = (tag) => `'sha256-${createHash('sha256').update(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(page)[1]).digest('base64')}'`;
// A board that an older release started isn't taken for this one.
const NAME = `${id} ${createHash('sha256').update(page).digest('hex').slice(0, 12)}`;
const HEAD = {
  'Content-Security-Policy': `default-src 'none'; script-src ${sum('script')}; style-src ${sum('style')}; connect-src 'self'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cross-Origin-Resource-Policy': 'same-origin', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cache-Control': 'no-store', 'aep-board': NAME,
};

/** The page, what it shows, and the one thing it can ask for: to open what a card says is to be tried. */
function serve(port) {
  const its = board(root);
  const pages = new Set();
  const files = new Map();
  let now = null;
  let timer = null;
  let end = null;
  const tell = (one) => one.write(`data: ${now}\n\n`);
  const answers = new Map(); // whether something runs at an address on this computer
  let state = null;
  let turn = 0;
  /** What a page is sent: where a file lies stays here, and an address on this computer where nothing runs can't be tried. */
  const send = () => {
    files.clear();
    const open = (name, { tries, ...one }) => {
      if (tries?.file) files.set(name, tries.file);
      if (tries && near(tries.url) && !answers.get(tries.url)) return one.cards ? { ...one, cant: `${tries.url} doesn't answer now` } : one;
      return tries ? { ...one, tries: tries.url ?? true } : one;
    };
    const text = JSON.stringify({ ...state, iterations: state.iterations.map((one) => ({ ...open(`iteration ${one.name}`, one), cards: one.cards.map((card) => open(card.id, card)) })) });
    if (text !== now) { now = text; pages.forEach(tell); }
  };
  const near = (url) => url && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(new URL(url).hostname);
  const knock = () => {
    for (const url of new Set((state?.iterations ?? []).flatMap((one) => [one, ...one.cards]).map((one) => one.tries?.url).filter(near))) {
      const { hostname, port: at, protocol } = new URL(url);
      const end = (yes) => { line.destroy(); if (answers.get(url) !== yes) { answers.set(url, yes); send(); } };
      const line = net.connect({ host: hostname.replace(/[[\]]/g, ''), port: Number(at) || (protocol === 'https:' ? 443 : 80), timeout: 1000 }).on('connect', () => end(true)).on('error', () => end(false)).on('timeout', () => end(false));
    }
  };
  const look = (atOnce) => {
    try { const next = its.look(atOnce); if (next) { state = next; send(); } if (next || (turn += 1) % 12 === 0) knock(); } catch (error) { console.error(`The board could not read the project just now: ${error.message}`); }
  };
  const rest = () => { clearInterval(timer); timer = null; clearTimeout(end); end = setTimeout(() => process.exit(0), IDLE); };
  const server = http.createServer((ask, answer) => {
    const no = (code) => { answer.writeHead(code, HEAD).end(); };
    // Another name for this computer is how a strange page would try to read it.
    if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(ask.headers.host)) return no(403);
    if (/^(cross-site|same-site)$/.test(ask.headers['sec-fetch-site'] ?? '') && ask.headers['sec-fetch-mode'] !== 'navigate') return no(403);
    if (ask.method === 'POST' && ask.url === '/try') {
      if (ask.headers.origin !== `http://${ask.headers.host}`) return no(403);
      let text = '';
      ask.setEncoding('utf8');
      ask.on('data', (part) => { text += part; if (text.length > 4000) ask.destroy(); });
      ask.on('end', () => { const file = files.get(text); if (file) open(pathToFileURL(file).href); no(file ? 204 : 404); });
      return undefined;
    }
    if (ask.method !== 'GET') return no(405);
    if (ask.url === '/who') return no(204);
    if (ask.url === '/') return answer.writeHead(200, { ...HEAD, 'Content-Type': 'text/html; charset=utf-8' }).end(page);
    if (ask.url !== '/live') return no(404);
    answer.writeHead(200, { ...HEAD, 'Content-Type': 'text/event-stream' });
    clearTimeout(end);
    if (!timer) { look(true); timer = setInterval(look, LOOK, false); }
    pages.add(answer);
    if (now) tell(answer);
    answer.on('close', () => { pages.delete(answer); if (!pages.size) rest(); });
    return undefined;
  });
  setInterval(() => pages.forEach((one) => one.write(':\n\n')), 30_000).unref();
  return new Promise((done, fail) => { server.once('error', fail).listen({ port, host: '127.0.0.1', exclusive: true }, () => { rest(); done(); }); });
}

/** Starts it, or finds the one that runs. */
async function begin() {
  for (const port of ports) {
    try { await serve(port); return { port, mine: true }; } catch (error) { if (!/^(EADDRINUSE|EACCES)$/.test(error.code)) throw error; }
    if (await who(port) === NAME) return { port, mine: false };
  }
  throw new Error(`None of its ports is free: ${ports.join(', ')}.`);
}

if (here || process.stdout.isTTY) {
  const { port, mine } = await begin();
  if (!here) open(address(port));
  console.log(`${address(port)}\n${mine ? 'It follows the project by itself. Ctrl+C ends it.' : 'It runs already.'}`);
  if (!mine) process.exit(0);
  for (const sign of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sign, () => process.exit(0));
} else {
  const find = async () => { for (const port of ports) if (await who(port) === NAME) return port; return null; };
  let port = await find();
  const ran = Boolean(port);
  if (!port) {
    spawn(process.execPath, [import.meta.filename, root, '--here'], { stdio: 'ignore', detached: true, windowsHide: true, cwd: path.parse(root).root }).unref();
    for (const end = Date.now() + 15_000; !port && Date.now() < end;) { await new Promise((done) => { setTimeout(done, 100); }); port = await find(); }
  }
  if (!port) { console.error('The board did not start.\nNext: run this in a terminal, which shows why.'); process.exit(1); }
  open(address(port));
  console.log(`${address(port)}\n${ran ? 'It ran already' : 'It runs'} and follows the project by itself. It ends ten minutes after the last page closed.`);
  process.exit(0);
}
