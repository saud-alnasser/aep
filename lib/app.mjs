// Starts the person's own app for the Board's play button: the one command that main's `.aep/project.md` names, in that project's folder,
// after they have seen both and pressed "Start it". Never a command from anywhere else, and never in someone else's project.
import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { address, ask, isMain, project } from './git.mjs';
import { isMine } from './out.mjs';
import { home } from './places.mjs';

const LINE = /^- try: (http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?\/\S*) with `([^`]{1,200})`$/;
// What can't be seen, or turns the order of what is: nobody could say yes to it.
const UNSEEN = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;
/** The address and the command, or null. Only in exactly the form of LINE, once, as it is committed in main, with main checked out, and only where every
 * place the project is sent to is known as the person's own. */
export function named(root) {
  const its = project(root);
  if (!its?.branch || its.worktree || !isMain(its, its.branch) || !Object.values(its.remotes).every((url) => { const to = address(url); return !to || (/^(?:[\w+.-]+:\/\/)?(?:[^@/]+@)?github\.com[/:]/i.test(url) && isMine(to)); })) return null;
  const rows = (text) => (text ?? '').replace(/\r\n/g, '\n').split('\n').filter((row) => /^\W*try:/i.test(row));
  let there = null; try { there = fs.readFileSync(path.join(root, '.aep/project.md'), 'utf8'); } catch { /* none */ }
  const [row, more] = rows(ask(root, 'show', 'HEAD:.aep/project.md'));
  const [, url, command] = (!more && rows(there).join('\n') === row && LINE.exec(row)) || [];
  return command && !UNSEEN.test(command) && URL.canParse(url) ? { url: new URL(url).href, command } : null;
}

/** Whether something answers at an address on this computer. */
export const answers = (url) => new Promise((done) => {
  const { hostname, port, protocol } = new URL(url);
  const end = (yes) => { line.destroy(); done(yes); };
  const line = net.connect({ host: hostname.replace(/[[\]]/g, ''), port: Number(port) || (protocol === 'https:' ? 443 : 80), timeout: 1000 }).on('connect', () => end(true)).on('error', () => end(false)).on('timeout', () => end(false));
});

const kept = () => path.join(home(), 'state/board/started.json');
const allowed = () => { try { const its = JSON.parse(fs.readFileSync(kept(), 'utf8')); return Array.isArray(its) ? its : []; } catch { return []; } };
const marked = (root, command) => createHash('sha256').update(JSON.stringify([root, command])).digest('hex');

/** The app of one project. `tell` is called when its state changes, `open` when it answers. */
export function app(root, { tell, open, patience = 60_000 }) {
  let its = null; // what was started: { child, url, at, rows, why }
  let asked = null; // what was shown last, and the word that says yes to exactly that
  const over = (child) => child.exitCode !== null || child.signalCode !== null;
  /** Ends what was started here with all that it started itself; only as long as it runs, so never somebody else's. */
  const kill = (now) => {
    if (!its || over(its.child)) return;
    const { child } = its;
    if (process.platform === 'win32') { const args = ['/PID', String(child.pid), '/T', '/F']; if (now) spawnSync('taskkill', args, { windowsHide: true, stdio: 'ignore' }); else spawn('taskkill', args, { windowsHide: true, stdio: 'ignore' }).on('error', () => child.kill()); return; }
    const end = (sign) => { try { process.kill(-child.pid, sign); } catch { /* it has gone */ } };
    end(now ? 'SIGKILL' : 'SIGTERM');
    if (!now) setTimeout(() => { if (!over(child)) end('SIGKILL'); }, 3000).unref();
  };
  process.on('exit', () => kill(true));
  const fail = (one, why) => { if (its !== one) return; one.at = 'failed'; one.why = why; tell(); };
  function start({ url, command }) {
    const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(CLAUDE|AEP_|NODE_TEST)/i.test(name)));
    const child = spawn(command, { cwd: root, shell: true, windowsHide: true, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'], env: { ...env, BROWSER: 'none' } });
    const one = its = { child, url, at: 'starts', rows: [], why: '' };
    let rest = '';
    const hear = (part) => { const rows = (rest + part).slice(-20_000).split(/\r?\n/); rest = rows.pop(); one.rows = [...one.rows, ...rows].slice(-12); };
    for (const from of [child.stdout, child.stderr]) from.setEncoding('utf8').on('data', hear);
    child.on('error', (error) => fail(one, error.message));
    child.on('close', (code) => { if (rest) hear('\n'); if (its !== one) return; if (one.at === 'runs') { its = null; tell(); } else if (one.at === 'starts' && code) fail(one, 'It ended by itself.'); });
    const until = Date.now() + patience;
    const wait = async () => {
      if (its !== one || one.at !== 'starts') return;
      if (await answers(url)) { if (its === one && one.at === 'starts') { one.at = 'runs'; tell(); open(url); } return; }
      if (Date.now() < until) { setTimeout(wait, 300); return; }
      kill(); fail(one, `Nothing answered at ${url} within a minute.`);
    };
    wait();
    tell();
  }
  return {
    get busy() { return Boolean(its) && its.at !== 'failed'; },
    /** What the page is told of it: how it stands, and where it failed its last words. */
    state: () => its && { at: its.at, ...(its.at === 'failed' ? { why: its.why, rows: its.rows.map((row) => row.replace(/\x1b\[[\d;?]*[A-Za-z]/g, '').replace(/[\p{Cc}\p{Cf}]/gu, '').slice(0, 200)) } : {}) },
    /** The press. Without `word` it starts only what was allowed before, else it says what would be started, with the word for it. */
    async press(word) {
      const what = named(root);
      if (!what) return null;
      // One that is starting here when it is pressed is opened by the look that waits for it, once. It may run before this one has its answer.
      const comes = its?.at === 'starts' && its.url === what.url;
      if (await answers(what.url)) { if (!comes) open(what.url); return {}; }
      if (this.busy) return {};
      const mark = marked(root, what.command);
      const yes = Boolean(word) && asked?.word === word && asked.mark === mark;
      if (yes) { asked = null; fs.mkdirSync(path.dirname(kept()), { recursive: true }); fs.writeFileSync(kept(), JSON.stringify([...new Set([...allowed(), mark])])); } else if (word || !allowed().includes(mark)) { asked = { word: randomBytes(16).toString('hex'), mark }; return { ask: { command: what.command, folder: root, word: asked.word } }; }
      start(what);
      return {};
    },
    stop() { kill(); its = null; tell(); },
  };
}
