// Once a day, when a chat starts: is a newer AEP out? It reads one public line
// and sends nothing of the person or the project. No network: silent.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const FROM = 'https://raw.githubusercontent.com/saud-alnasser/aep/main/v6/version.txt';
const DAY = 24 * 60 * 60_000;
const read = (file) => { try { return fs.readFileSync(file, 'utf8').trim(); } catch { return ''; } };
const later = (one, other) => { const [a, b] = [one, other].map((its) => its.split('.').map(Number)); const i = a.findIndex((its, n) => its !== b[n]); return i >= 0 && a[i] > b[i]; };

export async function newer(now = Date.now()) {
  const mine = read(path.join(import.meta.dirname, '../version.txt'));
  const seen = path.join(process.env.AEP_HOME ?? path.join(os.homedir(), '.aep'), 'looked.txt');
  if (process.env.AEP_TEST_ROOT && !process.env.AEP_TEST_NEWEST) return '';
  if (now - Number(read(seen)) < DAY) return '';
  fs.mkdirSync(path.dirname(seen), { recursive: true });
  fs.writeFileSync(seen, `${now}\n`); // before it asks: without a network the next chat doesn't wait again
  const from = process.env.AEP_TEST_NEWEST ?? FROM;
  const said = await fetch(from, { signal: AbortSignal.timeout(1500), redirect: 'error' }).then((its) => (its.ok ? its.text() : '')).catch(() => '');
  const its = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.exec(said.trim())?.[0]; // nothing else of what comes back is passed on
  return its && later(its, mine) ? `AEP ${its} is out, and this computer has ${mine}. Tell the person in one line at the end of your answer: in the folder AEP was put in from, \`git pull\`, then \`node v6/setup.mjs\`. Don't do it yourself unless they say so.` : '';
}
