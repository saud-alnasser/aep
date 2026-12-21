// The board, kept current on this machine by itself: `aep board --serve`.
//
//   node .aep/scripts/aep.mjs board --serve [--port <n>]   start it, or find it running
//   node .aep/scripts/aep.mjs board --end                  end it
//
// A small server of its own, in the background, that no model has a part in:
// it costs no tokens however long it runs. While a page is open it looks every
// two seconds at the size and time of the files the board is drawn from (the
// branches, the worktrees, each spec, vision and settings file, each effort's
// note), and where one changed it runs `aep board` once and tells the page,
// which swaps the new board in. With no page open it does nothing, and after
// eight hours of that it ends.
//
// It answers this machine alone: it listens on 127.0.0.1, takes only GET, and
// refuses a request that names another host, so no web page elsewhere can read
// the board through the browser. It writes `.aep/scratch/board/serve.json`,
// which says where it is, so a second `--serve` finds the first.

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFile, execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { aepHome, isMain } from './contract.mjs';

const LOOK_MS = 2000;
/** A project's own hook may read what the board does not know of, so it runs again this often while a page is open. */
const HOOK_MS = 10 * 60000;
const IDLE_MS = Number(process.env.AEP_BOARD_IDLE_MS) || 8 * 3600000;
const HOST = '127.0.0.1';
/** How many ports past its own a server tries, where another program holds them. */
const NEAR = 20;

const boardDir = (aep) => path.join(aep, 'scratch', 'board');
const recordOf = (aep) => path.join(boardDir(aep), 'serve.json');
/** What a server answers with to say whose board it is, without naming a path. */
const keyOf = (aep) => createHash('sha256').update(path.resolve(aep).toLowerCase()).digest('hex').slice(0, 16);

/** A project's own port, the same each time, so its address can be kept. */
export const portOf = (aep) => 4600 + (parseInt(keyOf(aep).slice(0, 6), 16) % 1000);

/** The server a port holds, where it is this project's board; else null. */
async function serverAt(aep, port) {
  try {
    const answer = await fetch(`http://${HOST}:${port}/about`, { signal: AbortSignal.timeout(1500) });
    const about = answer.ok ? await answer.json() : null;
    return about?.key === keyOf(aep) ? { ...about, port, url: `http://localhost:${port}/` } : null;
  } catch {
    return null;
  }
}

function record(aep, port, pid) {
  fs.mkdirSync(boardDir(aep), { recursive: true });
  fs.writeFileSync(recordOf(aep), `${JSON.stringify({ port, pid })}\n`, 'utf8');
}

/** The port the server wrote down, or null. */
function recorded(aep) {
  try {
    return Number(JSON.parse(fs.readFileSync(recordOf(aep), 'utf8')).port) || null;
  } catch {
    return null;
  }
}

/** The server running for this project, by its record, else null. */
export async function running(aep) {
  const port = recorded(aep);
  return port ? serverAt(aep, port) : null;
}

/** Every server of this project: the one written down, and any on the ports it would take, whose record was lost. */
async function every(aep) {
  const ports = new Set([recorded(aep), ...Array.from({ length: NEAR + 1 }, (_, at) => portOf(aep) + at)].filter(Boolean));
  return (await Promise.all([...ports].map((port) => serverAt(aep, port)))).filter(Boolean);
}

/** Starts the server in the background, or answers with the one already there. */
export async function start(aep, { port = null } = {}) {
  const [there] = await every(aep);
  if (there) {
    record(aep, there.port, there.pid);
    return { ...there, started: false };
  }
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url), aep, String(port ?? portOf(aep)), port ? 'only' : 'near'], {
    cwd: path.dirname(aep), detached: true, stdio: 'ignore', windowsHide: true,
  });
  child.unref();
  let gone = false;
  child.on('error', () => { gone = true; });
  child.on('exit', () => { gone = true; });
  // A child that finds this project's board already there, started at the same
  // moment by another, ends, and that one is the answer.
  for (let i = 0, late = 0; i < 60 && late < 10; i += 1) {
    await new Promise((done) => setTimeout(done, 100));
    const up = await running(aep);
    if (up) return { ...up, started: up.pid === child.pid };
    if (gone) late += 1;
  }
  return null;
}

/** Ends this project's server, and only that: the process that answers for it. */
export async function end(aep) {
  const there = await every(aep);
  for (const { pid } of there) {
    try {
      process.kill(pid);
    } catch { /* it ended by itself */ }
  }
  fs.rmSync(recordOf(aep), { force: true });
  return there[0] ?? null;
}

// --- what changed ---------------------------------------------------------------

/** What a page shows, as one hash, whatever time it was built: two pages with the same one are the same board. */
export const drawnOf = (html) => createHash('sha256').update(html
  .replace(/<span id="how">.*?<\/span> <time[^>]*>[^<]*<\/time>/, '')).digest('hex');

const list = (dir) => {
  try {
    return fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
};

/**
 * The size and time of every file the board is drawn from, as one string.
 * Files alone, no git: it runs every two seconds.
 */
export function fingerprint(aep, common) {
  const seen = [];
  const add = (file) => {
    const stat = fs.statSync(file, { throwIfNoEntry: false });
    if (stat) seen.push(`${file}:${stat.size}:${stat.mtimeMs}`);
  };
  const refs = (dir) => {
    for (const entry of list(dir)) {
      if (entry.isDirectory()) refs(path.join(dir, entry.name));
      else add(path.join(dir, entry.name));
    }
  };
  refs(path.join(common, 'refs'));
  for (const name of ['packed-refs', 'HEAD']) add(path.join(common, name));
  const repo = path.dirname(aep);
  const trees = [repo];
  for (const entry of list(path.join(common, 'worktrees'))) {
    const dir = path.join(common, 'worktrees', entry.name);
    add(path.join(dir, 'HEAD'));
    try {
      trees.push(path.dirname(path.resolve(dir, fs.readFileSync(path.join(dir, 'gitdir'), 'utf8').trim())));
    } catch { /* a worktree being made or removed */ }
  }
  for (const tree of trees) {
    const at = path.join(tree, path.basename(aep));
    for (const entry of list(path.join(at, 'efforts'))) add(path.join(at, 'efforts', entry.name, 'spec.md'));
  }
  for (const entry of list(path.join(aep, 'visions'))) add(path.join(aep, 'visions', entry.name));
  for (const entry of list(path.join(aep, 'scratch'))) if (entry.isDirectory()) add(path.join(aep, 'scratch', entry.name, 'now.md'));
  for (const name of ['settings.md', 'settings.local.md', 'protocol.md', 'board.mjs']) add(path.join(aep, name));
  add(path.join(aepHome(), 'settings.md'));
  return createHash('sha256').update(seen.join('\n')).digest('hex');
}

// --- the server -------------------------------------------------------------------

const HEADERS = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; img-src data: https:; base-uri 'none'; form-action 'none'; frame-ancestors 'self' http://localhost:* http://127.0.0.1:*",
};

function serve(aep, port, near) {
  const page = path.join(boardDir(aep), 'index.html');
  const common = path.resolve(path.dirname(aep), execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: path.dirname(aep), encoding: 'utf8', windowsHide: true }).trim());
  const viewers = new Set();
  let last = null;
  let sent = null;
  let building = false;
  let built = Date.now();
  let idleSince = Date.now();

  // A build that changed nothing is not sent.
  const drawn = () => {
    try {
      return drawnOf(fs.readFileSync(page, 'utf8'));
    } catch {
      return null;
    }
  };
  const tell = () => {
    const now = drawn();
    if (now === null || now === sent) return;
    sent = now;
    for (const viewer of viewers) viewer.write('event: build\ndata: 1\n\n');
  };
  const build = () => {
    building = true;
    built = Date.now();
    execFile(process.execPath, [path.join(aep, 'scripts', 'aep.mjs'), 'board'], { cwd: path.dirname(aep), windowsHide: true, maxBuffer: 16 * 1024 * 1024 }, () => {
      building = false;
      tell();
    });
  };
  const look = () => {
    if (!fs.existsSync(aep)) process.exit(0);
    if (!viewers.size) {
      if (Date.now() - idleSince > IDLE_MS) process.exit(0);
      return;
    }
    if (building) return;
    const now = fingerprint(aep, common);
    const due = fs.existsSync(path.join(aep, 'board.mjs')) && Date.now() - built > HOOK_MS;
    if (now !== last || due) {
      last = now;
      build();
    } else tell(); // `aep board`, run by anyone, wrote the page
  };

  const server = http.createServer((request, response) => {
    const { port: at } = server.address();
    if (![`localhost:${at}`, `${HOST}:${at}`].includes(request.headers.host)) return response.writeHead(403, HEADERS).end();
    if (request.method !== 'GET') return response.writeHead(405, HEADERS).end();
    if (request.url === '/about') return response.writeHead(200, { ...HEADERS, 'content-type': 'application/json' }).end(JSON.stringify({ key: keyOf(aep), pid: process.pid, viewers: viewers.size }));
    if (request.url === '/events') {
      response.writeHead(200, { ...HEADERS, 'content-type': 'text/event-stream' });
      response.write(':\n\n');
      viewers.add(response);
      request.on('close', () => {
        viewers.delete(response);
        idleSince = Date.now();
      });
      look();
      return undefined;
    }
    if (request.url.split('?')[0] !== '/') return response.writeHead(404, HEADERS).end();
    let html;
    try {
      html = fs.readFileSync(page, 'utf8').replace('<html lang="en">', '<html lang="en" data-live>');
    } catch {
      return response.writeHead(503, { ...HEADERS, 'content-type': 'text/plain; charset=utf-8', 'retry-after': '3' }).end('The board is being written. Load this again in a moment.');
    }
    idleSince = Date.now();
    return response.writeHead(200, { ...HEADERS, 'content-type': 'text/html; charset=utf-8' }).end(html);
  });
  let left = near ? NEAR : 0;
  server.on('error', async (error) => {
    if (error.code !== 'EADDRINUSE') process.exit(1);
    if (await serverAt(aep, port)) process.exit(0); // this project's own, started a moment before
    if (left === 0) process.exit(1);
    left -= 1;
    port += 1;
    server.listen(port, HOST);
  });
  server.on('listening', () => {
    record(aep, server.address().port, process.pid);
    sent = drawn();
    setInterval(look, LOOK_MS);
    setInterval(() => { for (const viewer of viewers) viewer.write(':\n\n'); }, 25000);
  });
  server.listen(port, HOST);
}

if (isMain(import.meta.url)) serve(path.resolve(process.argv[2]), Number(process.argv[3]), process.argv[4] === 'near');
