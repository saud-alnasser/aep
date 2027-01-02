// Keeps the Board in Claude up to date while chats work in a project, and ends by itself when nothing goes on there any more.
// The hooks start it; one for each project. It costs no usage: what it saves passes no model.
//   node lib/keep.mjs <the project's folder>
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { commands, gitCall, nameOf } from './commands.mjs';
import { gist, reader } from './feed.mjs';
import { known, mark, sheetOf, whose } from './pages.mjs';
import { key } from './record.mjs';
import { home } from './places.mjs';
import { save } from './sheet.mjs';

const fast = process.env.AEP_TEST_ROOT && Number(process.env.AEP_KEEP_FAST) || 1; // a test does not wait for minutes
const LOOK = 5000 / fast;
const SOON = 10_000 / fast; // between two saves, where a person would notice something
const CALM = 120_000 / fast; // where only what a chat does this minute changed
const ALIVE = 20 * 60_000 / fast; // work that shows nothing new is still work, and the page has to hear it
const PULLS = 60_000 / fast;
const REST = 10 * 60_000 / fast; // how long it stays after the last that went on

const file = (name) => path.join(home(), 'state/board', `keep-${mark(name)}.json`);
const read = (from) => { try { return JSON.parse(fs.readFileSync(from, 'utf8')); } catch { return null; } };
const write = (to, what) => { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(`${to}.${process.pid}`, JSON.stringify(what)); for (let turn = 0; ; turn += 1) { try { fs.renameSync(`${to}.${process.pid}`, to); return; } catch (error) { if (turn > 50) throw error; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20); } } }; // on Windows it can't take the place of a file that somebody reads at that moment
const release = () => Math.max(...fs.readdirSync(import.meta.dirname).map((one) => fs.statSync(path.join(import.meta.dirname, one), { throwIfNoEntry: false })?.mtimeMs ?? 0));
/** One that stopped telling that it runs is gone: its number may be another program's by now. */
const runs = (one) => Boolean(one?.pid) && Date.now() - one.at < Math.max(90_000 / fast, 10_000);

/** What the last save came to, for a chat that starts: `{ saved, failed, why }`. */
export const last = (name) => read(file(name)) ?? {};

/** A page in Claude of this very project that reads from the Sheet. One of an AEP before has to be put up anew first. */
const up = ({ name, main }) => { const one = known()[name]; return Boolean(one?.asks && one.address !== 'none' && one.root && key(one.root) === key(main) && sheetOf(name)); };

/** Starts it for the project of a folder, where that has a Board in Claude and none runs. Something goes on, and one that runs hears it. */
export function keep(from) {
  const its = whose(from);
  if (!its || !up(its)) return;
  const at = file(its.name);
  fs.mkdirSync(path.dirname(at), { recursive: true });
  fs.writeFileSync(`${at}.stir`, '');
  if (runs(read(at))) return;
  spawn(process.execPath, [import.meta.filename, its.main], { cwd: path.parse(its.main).root, stdio: 'ignore', detached: true, windowsHide: true }).unref();
}

/** What a command commits, merges or pushes, wherever its chat stands: the hooks of a chat know only its own folder. */
export function keepFor({ command, cwd, powershell }) {
  const at = commands(command, cwd, { powershell }).flatMap((one) => { const call = gitCall(one); return /^(commit|merge|push)$/.test(call?.sub) ? [call.cwd] : nameOf(one.words[0]) === 'gh' && one.words[1] === 'pr' ? [one.cwd] : []; });
  for (const one of new Set(at)) keep(one);
}

async function run(folder) {
  const { name, main } = whose(folder);
  const at = file(name);
  const old = read(at);
  if (runs(old)) return;
  const me = { ...old, pid: process.pid, at: Date.now() };
  write(at, me);
  const mine = () => read(at)?.pid === process.pid;
  const begun = release();
  const look = reader(main);
  let stirred = Date.now();
  let tried = 0;
  let asked = 0;
  for (;;) {
    await new Promise((done) => { setTimeout(done, LOOK); });
    // Two that started together: the one whose name stands there goes on. A newer AEP is taken up by the next hook.
    if (!mine()) return;
    if (release() !== begun) { write(at, { ...me, pid: 0 }); return; }
    if (!up({ name, main })) { write(at, { ...me, pid: 0 }); return; }
    const sheet = sheetOf(name);
    let now = null;
    const pulls = Date.now() - asked > PULLS;
    if (pulls) asked = Date.now();
    try { now = await look(pulls); } catch (error) { me.why = `the board can't be read: ${error.message}`; }
    stirred = Math.max(stirred, fs.statSync(`${at}.stir`, { throwIfNoEntry: false })?.mtimeMs ?? 0, now?.busy ? Date.now() : 0);
    if (now) {
      const seen = mark(sheet.id + gist(now));
      const all = mark(sheet.id + now.text);
      const since = Date.now() - (me.saved ?? 0);
      const due = seen !== me.seen ? since > SOON : all !== me.all ? since > CALM || !now.busy : now.works && since > ALIVE;
      // After a failure it waits longer each time, up to ten minutes.
      if (due && Date.now() - tried > (me.failed ? Math.min(SOON * 2 ** me.failed, 600_000 / fast) : 0)) {
        tried = Date.now();
        try {
          await save(sheet, { v: 1, place: now.place, main: now.main, works: now.works, at: tried, text: now.text });
          Object.assign(me, { saved: tried, seen, all, failed: 0, why: undefined });
        } catch (error) { me.failed = (me.failed ?? 0) + 1; me.why = error.message; }
      }
      // It leaves when all is quiet and saved, or can't be.
      if (Date.now() - stirred > REST && (all === me.all || me.failed > 3)) { if (mine()) write(at, { ...me, pid: 0, at: Date.now() }); return; }
    }
    if (!mine()) return;
    me.at = Date.now();
    write(at, me);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await run(process.argv[2] ?? '.');
