// At the end of a turn: does the private page for chats lack something of the
// files here? Then the thread puts it up before it ends. A helper never does.
import fs from 'node:fs';
import path from 'node:path';
import { project } from '../../lib/git.mjs';
import { due } from '../../lib/shelf.mjs';

try {
  const input = JSON.parse(fs.readFileSync(0, 'utf8'));
  // A project on version 5 has an end of its own.
  const five = fs.existsSync(path.join(project(input.cwd ?? '.')?.root ?? '.', '.aep/protocol.md'));
  const idle = input.agent_id || five;
  const said = idle || input.stop_hook_active ? '' : due();
  if (said) process.stdout.write(JSON.stringify({ decision: 'block', reason: said }));
} catch (error) {
  process.stdout.write(JSON.stringify({ systemMessage: `AEP could not look whether the page for chats is up to date (${String(error?.message ?? error).split('\n')[0]}).` }));
}
