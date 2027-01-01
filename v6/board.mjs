// The board of a project: a page on this computer alone, that follows the files by itself.
//   node board.mjs [<folder>] [--open]    starts it, or finds the one that runs, and says its address
// A browser is opened only for a person: from their own terminal, or with --open, which an agent adds when they asked to see it.
// Where a page of it is open already, none is opened a second time.
// From a terminal it runs there until Ctrl+C. Started by a program, such as an agent, it goes on by itself
// and gives the address back. Ten minutes after the last page closed it ends. It changes nothing in the project.
// The play button may start the person's app: lib/app.mjs says which command, and that they have to allow it once. It ends with the board.
import { execFile, spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { answers as answering, app, named } from './lib/app.mjs';
import { board, inside, where, page as whole } from './lib/board.mjs';

const test = Boolean(process.env.AEP_TEST_ROOT);
const IDLE = test && Number(process.env.AEP_BOARD_IDLE) || 10 * 60_000;
const LOOK = 400;
const CALM = 800; // and where nothing has changed for a minute
const AGAIN = 90; // after a change, until it is looked at whether the files have settled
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

const PULLS = test && Number(process.env.AEP_BOARD_PULLS) || 25_000;
/** How pull requests stand, all asked in one go of the `gh` that is signed in here; null where it can't say. Only names and numbers go out. */
const stand = (urls) => new Promise((done) => {
  const query = `{${urls.map((url, i) => { const [, owner, name, number] = /github\.com\/([\w.-]+)\/([\w.-]+)\/pull\/(\d+)$/.exec(url); return `p${i}: repository(owner: "${owner}", name: "${name}") { pullRequest(number: ${number}) { state isDraft } }`; }).join(' ')}}`;
  const played = test && process.env.AEP_GH;
  execFile(played ? process.execPath : 'gh', [...(played ? [played] : []), 'api', 'graphql', '-f', `query=${query}`], { cwd: os.tmpdir(), windowsHide: true, timeout: 10_000 }, (_, text) => {
    // One that it may not see is missing from the answer, and the others are there.
    try { const { data } = JSON.parse(text); done(new Map(urls.flatMap((url, i) => { const its = data[`p${i}`]?.pullRequest; return /^(OPEN|CLOSED|MERGED)$/.test(its?.state) ? [[url, its.state === 'OPEN' && its.isDraft ? 'draft' : its.state.toLowerCase()]] : []; }))); } catch { done(null); }
  });
});

const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', mp4: 'video/mp4', webm: 'video/webm', pdf: 'application/pdf', ...Object.fromEntries(['md', 'txt', 'csv', 'log'].map((name) => [name, 'text/plain; charset=utf-8'])) };
/** What a page of the project may bring along from its own folder. */
const PARTS = { ...TYPES, html: 'text/html; charset=utf-8', htm: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', json: 'application/json', woff2: 'font/woff2', woff: 'font/woff', ico: 'image/x-icon' };
const type = (file) => TYPES[path.extname(file).slice(1).toLowerCase()];

/** Whether an address lets itself be shown inside another page, as its own headers say; it is asked once, with nothing of anybody sent along. */
const framed = (url, left = 3) => new Promise((done) => {
  const ask = (url.startsWith('https:') ? https : http).get(url, { timeout: 5000 }, (its) => {
    its.destroy();
    const to = its.headers.location;
    if (to && left) { const next = new URL(to, url); done(next.host === new URL(url).host ? framed(next.href, left - 1) : false); return; }
    done(!its.headers['x-frame-options'] && !/frame-ancestors/i.test(its.headers['content-security-policy'] ?? ''));
  }).on('error', () => done(false)).on('timeout', () => { ask.destroy(); });
});

/** Whose board answers at a port, or null. */
let looks = 0;
const who = (port) => new Promise((done) => {
  http.get({ host: '127.0.0.1', port, path: '/who', timeout: 1500 }, (its) => { its.resume(); looks = Number(its.headers['aep-pages']) || 0; done(its.headers['aep-board'] ?? null); }).on('error', () => done(null)).on('timeout', function late() { this.destroy(); done(null); });
});
// Always the same few ports for a project, so that a page that is still open finds it again.
const ports = Array.from({ length: 10 }, (_, i) => 20000 + (parseInt(id.slice(0, 8), 16) + i * 1013) % 20000);
const address = (port) => `http://127.0.0.1:${port}/`;

const page = whole();
const sum = (tag) => `'sha256-${createHash('sha256').update(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(page)[1]).digest('base64')}'`;
// A board that an older release started isn't taken for this one.
const NAME = `${id} ${createHash('sha256').update(page).digest('hex').slice(0, 12)}`;
const HEAD = {
  'Content-Security-Policy': `default-src 'none'; script-src ${sum('script')}; style-src ${sum('style')}; connect-src 'self'; img-src 'self' data:; media-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cross-Origin-Resource-Policy': 'same-origin', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cache-Control': 'no-store', 'aep-board': NAME,
};

/** The page, what it shows, and the one thing it can ask for: to open what a card says is to be tried. */
function serve(port) {
  const its = board(root);
  const pages = new Set();
  const files = new Map(); // by card or iteration: the page to open, or the files to look at
  const views = new Map(); // by card: what its pane shows, an address or a page of the project
  const key = randomBytes(16).toString('hex'); // without it nobody else can ask for a page of the project
  const pulls = new Map(); // how each pull request stood when it was last asked
  let asked = 0;
  let wait = 0;
  let asking = false;
  let now = null;
  let timer = null;
  let end = null;
  const runs = app(root, { tell: () => { if (can) answers.set(can.url, runs.state()?.at === 'runs'); send(); }, open, patience: test && Number(process.env.AEP_BOARD_PATIENCE) || undefined });
  let can = null; // the app that main names, looked up again with each change
  const tell = (one) => one.write(`data: ${now}\n\n`);
  const answers = new Map(); // whether something runs at an address on this computer
  let state = null;
  let turn = 0;
  /** What a page is sent: where a file lies stays here, and an address on this computer where nothing runs can't be tried. */
  const send = () => {
    files.clear(); views.clear();
    const open = (name, { tries, files: list, ...one }) => {
      if (tries?.file || list) files.set(name, list ?? [tries.file]);
      if (tries) views.set(name, tries);
      if (list) one.files = list.map((file) => ({ name: path.basename(file), at: Math.round(fs.statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0) }));
      if (pulls.has(one.pull)) one.pulled = pulls.get(one.pull);
      if (name === `iteration ${state.current}` && can && tries?.url === can.url) {
        const at = runs.state() ?? { at: answers.get(tries.url) ? 'there' : 'off' };
        return { ...one, ...(answers.get(tries.url) ? { tries: tries.url } : {}), app: at };
      }
      if (tries && near(tries.url) && !answers.get(tries.url)) return { ...one, cant: `${tries.url} doesn't answer now` };
      return tries ? { ...one, tries: tries.url ?? true } : one;
    };
    const text = JSON.stringify({ ...state, iterations: state.iterations.map((one) => ({ ...open(`iteration ${one.name}`, one), cards: one.cards.map((card) => open(card.id, card)) })), loose: state.loose.map((card) => open(card.id, card)) });
    if (text !== now) { now = text; pages.forEach(tell); }
  };
  const every = () => [...(state?.iterations ?? []).flatMap((one) => [one, ...one.cards]), ...(state?.loose ?? [])];
  /** Asks GitHub: soon after a change here, else now and then, and never again about one that is merged or closed. */
  const pull = async () => {
    const urls = [...new Set(every().map((one) => one.pull))].filter((url) => url && !/^(merged|closed)$/.test(pulls.get(url))).slice(0, 50);
    asked = Date.now(); wait = PULLS;
    if (!urls.length || asking) return;
    asking = true;
    const its = await stand(urls);
    asking = false;
    // No answer: what was last known stays, and it is asked more rarely.
    if (!its) { wait = PULLS * 5; return; }
    its.forEach((how, url) => pulls.set(url, how));
    send();
  };
  const near = (url) => url && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(new URL(url).hostname);
  const knock = () => {
    for (const url of new Set(every().map((one) => one.tries?.url).filter(near))) {
      answering(url).then((yes) => { if (answers.get(url) !== yes) { answers.set(url, yes); send(); } });
    }
  };
  let soon = null;
  let stirred = Date.now();
  const look = (atOnce) => {
    try { const next = its.look(atOnce); if (next) { state = next; can = named(root); send(); } if (next || (turn += 1) % 12 === 0) knock(); if (next) wait = Math.min(wait, PULLS / 10); if (Date.now() - asked > wait) pull(); } catch (error) { console.error(`The board could not read the project just now: ${error.message}`); }
    if (its.stirs) stirred = Date.now();
    if (its.stirs && timer) { clearTimeout(soon); soon = setTimeout(look, AGAIN, false); }
  };
  /** A file as it is, or the part of it that a film player asks for. */
  const pour = (file, kind, head, ask, answer) => {
    const size = fs.statSync(file).size;
    const [, from, to] = /^bytes=(\d+)-(\d*)$/.exec(ask.headers.range ?? '') ?? [];
    const start = Number(from ?? 0); const end = Math.min(to ? Number(to) : Infinity, size - 1);
    if (from && (start > end)) { answer.writeHead(416, { ...head, 'Content-Range': `bytes */${size}` }).end(); return; }
    answer.writeHead(from ? 206 : 200, { ...head, 'Content-Type': kind, 'Accept-Ranges': 'bytes', 'Content-Length': size ? end - start + 1 : 0, ...(from ? { 'Content-Range': `bytes ${start}-${end}/${size}` } : {}) });
    if (!size) answer.end(); else fs.createReadStream(file, { start, end }).on('error', () => answer.destroy()).pipe(answer);
  };
  const part = (text) => { try { return decodeURIComponent(text); } catch { return ''; } };
  /** One of the files a card wants looked at. Only what the card names, and only from inside the project. */
  const give = (ask, answer, no) => {
    const [, id, n] = /^\/file\?([^&]+)&(\d+)(?:&\d+)?$/.exec(ask.url) ?? [];
    const file = files.get(part(id ?? ''))?.[n];
    if (!file || !type(file) || inside(file, root) !== file) return no(404);
    return pour(file, type(file), HEAD, ask, answer);
  };
  /** What a card wants tried, for the pane: a page that holds only that address, or 409 where that one doesn't let itself be shown so. */
  const view = async (ask, answer, no) => {
    const id = part(ask.url.slice('/view?'.length));
    const its = views.get(id);
    if (!its) return no(404);
    const to = its.url ? new URL(its.url) : null;
    if (to && ((near(its.url) && Number(to.port) === port) || !await framed(its.url))) return no(409);
    const at = its.url ?? `/page/${key}/${encodeURIComponent(id)}/${encodeURIComponent(path.basename(its.file))}`;
    const STYLE = 'html,body,iframe{display:block;width:100%;height:100%;margin:0;border:0;background:#fff}';
    answer.writeHead(200, { ...HEAD, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': `default-src 'none'; style-src 'sha256-${createHash('sha256').update(STYLE).digest('base64')}'; frame-src ${to ? to.origin : "'self'"}; base-uri 'none'; form-action 'none'; frame-ancestors 'self'` });
    // An address keeps its own origin, which is not this one. A page of the project has none, so it can ask nothing of the board.
    return answer.end(`<!DOCTYPE html><meta charset="utf-8"><style>${STYLE}</style><iframe title="To try" sandbox="allow-scripts allow-forms${to ? ' allow-same-origin' : ''}" src="${at.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"></iframe>`);
  };
  /** A page of the project and what lies in its folder, closed off: it reaches neither the board nor anything outside. */
  const own = (ask, answer, no) => {
    const [, , by, id, ...rest] = ask.url.split('?')[0].split('/').map(part);
    const its = views.get(id)?.file;
    if (by !== key || !its || !rest.length || rest.some((one) => !one || one.startsWith('.') || /[\\/:]/.test(one))) return no(404);
    const folder = path.dirname(its);
    const file = inside(path.join(folder, ...rest), folder);
    const kind = file && inside(file, root) && PARTS[path.extname(file).slice(1).toLowerCase()];
    if (!kind) return no(404);
    return pour(file, kind, { ...HEAD, 'Access-Control-Allow-Origin': '*', 'Cross-Origin-Resource-Policy': 'cross-origin', 'Content-Security-Policy': `sandbox allow-scripts allow-forms; default-src http://127.0.0.1:${port}/page/${key}/ http://localhost:${port}/page/${key}/ data: blob: 'unsafe-inline'; connect-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'self'` }, ask, answer);
  };
  const again = () => { timer = setTimeout(() => { look(false); if (timer) again(); }, Date.now() - stirred > 60_000 ? CALM : LOOK); };
  const rest = () => {
    clearTimeout(timer); timer = null; clearTimeout(end);
    // With the app it started it stays two hours, and they end together.
    end = setTimeout(() => { if (runs.busy) end = setTimeout(() => process.exit(0), 11 * IDLE); else process.exit(0); }, IDLE);
  };
  const server = http.createServer((ask, answer) => {
    const no = (code) => { answer.writeHead(code, HEAD).end(); };
    // Another name for this computer is how a strange page would try to read it.
    if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(ask.headers.host)) return no(403);
    if (ask.method === 'GET' && ask.url.startsWith(`/page/${key}/`)) return own(ask, answer, no);
    if (/^(cross-site|same-site)$/.test(ask.headers['sec-fetch-site'] ?? '') && ask.headers['sec-fetch-mode'] !== 'navigate') return no(403);
    if (ask.method === 'POST' && /^\/(try|start|stop)$/.test(ask.url)) {
      if (ask.headers.origin !== `http://${ask.headers.host}`) return no(403);
      let text = '';
      ask.setEncoding('utf8');
      ask.on('data', (part) => { text += part; if (text.length > 4000) ask.destroy(); });
      ask.on('end', async () => {
        if (ask.url === '/stop') { runs.stop(); return no(204); }
        if (ask.url === '/start') {
          const [name, word] = text.split('\n');
          const its = name === `iteration ${state?.current}` ? await runs.press(word).catch(() => null) : null;
          return its ? answer.writeHead(200, { ...HEAD, 'Content-Type': 'application/json' }).end(JSON.stringify(its)) : no(404);
        }
        const file = files.get(text)?.find((one) => PARTS[path.extname(one).slice(1).toLowerCase()] && !/\.m?js$/i.test(one) && inside(one, root)); if (file) open(pathToFileURL(file).href);
        return no(file ? 204 : 404);
      });
      return undefined;
    }
    if (ask.method !== 'GET') return no(405);
    if (ask.url === '/who') { answer.setHeader('aep-pages', String(pages.size)); return no(204); }
    if (ask.url === '/') return answer.writeHead(200, { ...HEAD, 'Content-Type': 'text/html; charset=utf-8' }).end(page);
    if (ask.url.startsWith('/file?')) return give(ask, answer, no);
    if (ask.url.startsWith('/view?')) return view(ask, answer, no);
    if (ask.url !== '/live') return no(404);
    answer.writeHead(200, { ...HEAD, 'Content-Type': 'text/event-stream' });
    clearTimeout(end);
    if (!timer) { look(true); stirred = Date.now(); again(); }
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
  if (!here && !looks) open(address(port));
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
  if (process.argv.includes('--open') && !looks) open(address(port));
  console.log(`${address(port)}\n${ran ? 'It ran already' : 'It runs'} and follows the project by itself. It ends ten minutes after the last page closed.`);
  process.exit(0);
}
