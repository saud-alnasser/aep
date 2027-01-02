// Where a test keeps what it makes: one folder for all of them, `aep-tests` among the computer's temporary files. Each goes when its
// process ends, and what a process left that was ended by force goes when the next one starts, so nothing piles up.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ALL = path.join(os.tmpdir(), 'aep-tests');
const gone = (folder) => { try { fs.rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); } catch { /* something still holds it: the next start takes it */ } };
const runs = (pid) => { try { process.kill(pid, 0); return true; } catch (error) { return error.code === 'EPERM'; } };
const mine = new Set();

/** A new empty folder; the number of the process it belongs to stands in its name. */
export function room() {
  fs.mkdirSync(ALL, { recursive: true });
  if (!mine.size) {
    for (const name of fs.readdirSync(ALL)) if (/^\d+-/.test(name) && !runs(Number(name.split('-')[0]))) gone(path.join(ALL, name));
    process.on('exit', () => mine.forEach(gone));
  }
  const its = fs.realpathSync.native(fs.mkdtempSync(path.join(ALL, `${process.pid}-`)));
  mine.add(its);
  return its;
}
