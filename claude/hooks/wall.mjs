// Before a command runs: would it throw something away, or do one of the few things that wait for
// the person? Most commands only read, and those are let go before anything is loaded.
// A look that gets no answer lets nothing through: it stops the command and says why. One that is
// broken leaves it to the person, since an agent can't repair a wall that holds all it does.
import fs from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const say = (permissionDecision, permissionDecisionReason) => { fs.writeSync(1, JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision, permissionDecisionReason } })); process.exit(0); };
const tell = (additionalContext) => fs.writeSync(1, JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext } }));
const short = (error) => String(error?.message ?? error).split('\n')[0];
const SLOW = 'AEP held this: it could not look at the command, because Git or the disk took too long to answer. Nobody has to say yes to that. This computer is busy: wait a moment, then run the same line again. It happens each time: name fewer files in one line, and tell the person in a sentence.';

if (!isMainThread) {
  // In a thread of its own, so that no slow answer can keep the clock from being looked at.
  try {
    const { look } = await import('../../lib/look.mjs');
    const { no, said } = look(workerData);
    // Work that goes on: the Board of the project it is about hears of it, also where the chat stands in another one.
    const command = workerData.tool_input?.command;
    if (!no && /\b(commit|merge|push)\b|\bgh\b/.test(command)) try { (await import('../../lib/keep.mjs')).keepFor({ command, cwd: workerData.cwd, powershell: workerData.tool_name === 'PowerShell' }); } catch { /* the board knows less then */ }
    parentPort.postMessage({ no, said });
  } catch (error) { parentPort.postMessage(/took too long/.test(error?.message) ? { slow: true } : { broken: short(error) }); }
} else {
  const broken = (why) => say('ask', `AEP's look at this command could not run (${why}), so nobody has checked whether it deletes, sends or pays anything.`);
  try {
    const input = JSON.parse(fs.readFileSync(0, 'utf8'));
    const line = input.tool_input?.command;
    const { MAY, onlyReads } = await import('../../lib/quick.mjs');
    if (line === undefined || (!onlyReads(line) && MAY.test(line))) {
      // Windows would start a `git.exe` that lies in the project. Only here it counts: a thread has but a copy of these.
      process.env.NoDefaultCurrentDirectoryInExePath = '1';
      const its = new Worker(new URL(import.meta.url), { workerData: input });
      // Before Claude Code gives up on this hook, and would let the command go.
      setTimeout(() => say('deny', SLOW), process.env.AEP_TEST_ROOT && Number(process.env.AEP_WALL_MS) || 25_000).unref();
      its.on('message', ({ no, said, slow, broken: why }) => { if (slow) say('deny', SLOW); if (why) broken(why); if (no) say('deny', no); if (said) tell(said); process.exit(0); });
      its.on('error', (error) => broken(short(error)));
    }
  } catch (error) { broken(short(error)); }
}
