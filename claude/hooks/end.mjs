// At the end of a turn: does the private page for chats lack something of the
// files here, or the Board in Claude of what the board shows? Then the thread puts it up before it ends. A helper never does.
import fs from 'node:fs';
import path from 'node:path';
import { project } from '../../lib/git.mjs';
import { behind, heard } from '../../lib/feed.mjs';
import { due } from '../../lib/shelf.mjs';

try {
  const input = JSON.parse(fs.readFileSync(0, 'utf8'));
  // A project on version 5 has an end of its own.
  const five = fs.existsSync(path.join(project(input.cwd ?? '.')?.root ?? '.', '.aep/protocol.md'));
  const idle = input.agent_id || five;
  if (!idle) heard(input.cwd ?? '.', input.transcript_path);
  const said = idle || input.stop_hook_active ? '' : [due(), behind(input.cwd ?? '.')].filter(Boolean).join('\n\n');
  if (said) process.stdout.write(JSON.stringify({ decision: 'block', reason: said }));
} catch (error) {
  process.stdout.write(JSON.stringify({ systemMessage: `AEP could not look whether the page for chats is up to date (${String(error?.message ?? error).split('\n')[0]}).` }));
}
