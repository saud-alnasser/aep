// Runs the repository's gate before a session ends its turn on a finished
// effort, so "done" means the repository's own check passed, not that the
// agent said so.
//
//   node stop.mjs      Stop: reads the event on stdin; where the gate failed,
//                      prints { decision: 'block', reason }, and the session
//                      carries on with the failure in front of it
//
// The repository's own `.aep/scripts/aep.mjs gate --when-ticked` decides
// whether there is anything to run: an open effort worked on in this
// directory, every check ticked, and a `gate:` the base carries. A pass on the
// same tree is remembered, so a turn that changed nothing costs no second run.
// After three failures in a row it lets the turn end and tells the human
// instead: an agent that cannot fix the gate in three tries needs a person. A
// hook that cannot help stays out of the way: every failure of its own is
// silence, and `aep close` still refuses.

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const TRIES = 3;
/** Below the hook's own timeout in hooks.json, so the gate is stopped whole rather than the hook cut off. */
const LIMIT = 540;

function readJson(read) {
  try {
    return JSON.parse(read());
  } catch {
    return null;
  }
}

function main() {
  const input = readJson(() => fs.readFileSync(0, 'utf8')) ?? {};
  // Work still running in the background reports back by itself: the turn ends to wait for it.
  if (Array.isArray(input.background_tasks) && input.background_tasks.length > 0) return;
  const cwd = input.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const git = spawnSync('git', ['-C', cwd, 'rev-parse', '--show-toplevel'], { encoding: 'utf8', windowsHide: true });
  if (git.status !== 0) return;
  const top = path.resolve(git.stdout.trim());
  const script = path.join(top, '.aep', 'scripts', 'aep.mjs');
  if (!fs.existsSync(script)) return;

  const run = spawnSync(process.execPath, [script, 'gate', '--when-ticked', '--limit', String(LIMIT)], {
    cwd: top, encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024,
  });
  const gate = readJson(() => run.stdout);
  if (gate?.state !== 'failed' || typeof gate.stop !== 'string') return;
  if (gate.timed_out) {
    say({ systemMessage: `AEP: ${gate.stop}` });
    return;
  }

  // The count starts again with every turn the human starts.
  const file = path.join(path.dirname(gate.log), 'stop.json');
  const before = input.stop_hook_active ? readJson(() => fs.readFileSync(file, 'utf8')) : null;
  const tries = (before?.session === input.session_id ? before?.tries ?? 0 : 0) + 1;
  fs.writeFileSync(file, `${JSON.stringify({ session: input.session_id, tries })}\n`, 'utf8');
  if (tries > TRIES) {
    say({ systemMessage: `AEP: the gate still fails after ${TRIES} tries, so the turn ends here. ${gate.stop}` });
    return;
  }
  say({
    decision: 'block',
    reason: `${gate.stop}\n\nEvery check of this effort is ticked, so the repository's own gate ran, and the work is not finished until it passes. Fix the cause; do not loosen the gate or a test to get past it. Where the cause is outside this effort, say so under # Needs you and in your report (try ${tries} of ${TRIES}).\n\n${gate.tail ?? ''}`.trim(),
  });
}

function say(answer) {
  process.stdout.write(JSON.stringify(answer));
}

try {
  main();
} catch {
  // Silence: close and land run the gate too.
}
