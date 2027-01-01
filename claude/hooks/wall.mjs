// Before a command runs: does it do one of the few things that wait for the
// person? Most commands only read, and those are let go before anything is loaded.
import fs from 'node:fs';
import { MAY, onlyReads } from '../../lib/quick.mjs';

try {
  const input = JSON.parse(fs.readFileSync(0, 'utf8'));
  const line = input.tool_input?.command;
  if (line === undefined || (!onlyReads(line) && MAY.test(line))) {
    const { look } = await import('../../lib/look.mjs');
    const no = look(input);
    if (no) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: no } }));
  }
} catch (error) {
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext: `AEP's look at this command could not run (${String(error?.message ?? error).split('\n')[0]}), so the wall was off for it.` } }));
}
