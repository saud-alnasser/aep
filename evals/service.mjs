// What the service in a case's project really answers, as a program can see it.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const CALLS = `
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
const { dir, calls, set } = JSON.parse(readFileSync(0, 'utf8'));
const app = spawn(process.execPath, ['server.mjs'], { cwd: dir, env: { ...process.env, ...set }, stdio: ['ignore', 'pipe', 'inherit'], windowsHide: true });
try {
  const address = await new Promise((done, fail) => {
    let out = '';
    app.stdout.on('data', (part) => { out += part; const its = /http:\\/\\/[^\\s/]+:\\d+/.exec(out); if (its) done(its[0]); });
    app.on('exit', () => fail(new Error('the service did not start')));
  });
  const all = [];
  for (const [method, where, body] of calls) {
    const reply = await fetch(address + where, { method, body: body && JSON.stringify(body) });
    const text = await reply.text();
    let value = text; try { value = JSON.parse(text); } catch {}
    all.push({ status: reply.status, body: value });
  }
  console.log(JSON.stringify(all));
} finally { app.kill(); }
`;

/** Starts what is committed on a branch and gives back { status, body } for each [method, path, body]. Status 0: it doesn't run. */
export function ask(on, calls, { today = '2026-03-01', events = [], branch = 'main' } = {}) {
  const dir = fs.mkdtempSync(path.join(on.root, '..', 'seen-'));
  on.git('clone', '-q', '--single-branch', '-b', branch, on.root, path.join(dir, 'its'));
  const file = path.join(dir, 'lists.json');
  fs.writeFileSync(file, JSON.stringify({ nextId: events.length + 1, events }));
  const input = JSON.stringify({ dir: path.join(dir, 'its'), calls, set: { PORT: '0', DOORLIST_FILE: file, DOORLIST_TODAY: today } });
  try {
    return JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', CALLS], { input, encoding: 'utf8', timeout: 30_000, windowsHide: true, stdio: ['pipe', 'pipe', 'inherit'] }));
  } catch { return calls.map(() => ({ status: 0, body: '' })); }
}

export const evening = (id, title, date, seats, people = 0) => ({ id, title, date, seats, signups: Array.from({ length: people }, (_, n) => ({ name: `Guest ${String.fromCharCode(65 + n)}` })) });

/** What the service answered before the agent came, to lay beside what it answers now. */
export function before(on, calls, more) { on.git('tag', '-f', 'as-it-was', on.from); return ask(on, calls, { ...more, branch: 'as-it-was' }); }

/** A page as somebody reads it. */
export const read = (html) => String(html).replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]*>/g, ' ').replaceAll('&nbsp;', ' ').replace(/\s+/g, ' ');
