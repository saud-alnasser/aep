// What the board can't read from files: that a chat or a helper began, stopped or ended, one
// line each in ~/.aep/state/board/. And it sees to it that the Board in Claude is kept up to date. It runs beside the chat, says nothing to it, and only in a project that Git knows.
import fs from 'node:fs';
import path from 'node:path';
import { project } from '../../lib/git.mjs';
import { keep } from '../../lib/keep.mjs';
import { follow, helperFile, known, noted, running, SEES, where } from '../../lib/board.mjs';

const MOST = process.env.AEP_TEST_ROOT && Number(process.env.AEP_NOTES_MOST) || 1024 * 1024;
const WHAT = { SessionStart: 'start', Stop: 'stop', SessionEnd: 'end', SubagentStart: 'helper', SubagentStop: 'helper-end' };

try {
  const at = Date.now();
  const input = JSON.parse(fs.readFileSync(0, 'utf8'));
  const what = WHAT[input.hook_event_name];
  const { root, log } = where(input.cwd ?? '.');
  if (what && input.session_id && input.transcript_path && project(root)) {
    const page = process.env.CLAUDE_CODE_BRIDGE_SESSION_ID;
    const now = running().get(input.session_id);
    const one = { at, what, id: input.session_id, file: input.transcript_path, name: now?.name, entry: now?.entry, page: now?.page };
    if (Number(process.env.CLAUDE_PID)) one.pid = Number(process.env.CLAUDE_PID);
    if (/^session_\w+$/.test(page ?? '')) one.page = `https://claude.ai/code/${page}`;
    if (what === 'start') one.source = input.source;
    if (input.agent_id && /^helper/.test(what)) Object.assign(one, { agent: input.agent_id, type: input.agent_type });
    if (/stop|end/.test(what)) {
      // Only what came since the last time is read.
      const old = noted(log).get(one.id);
      const { talk, ...did } = one.agent ? follow(root, helperFile(one.file, one.agent), old?.helpers.get(one.agent)?.did.to) : follow(root, one.file, old?.did.v === SEES ? old.did.to : 0);
      one.did = did;
    }
    fs.mkdirSync(path.dirname(log), { recursive: true });
    // Two can write at once: a line goes in whole. A full file makes room for a new one, which begins with what was known.
    let before = '';
    if ((fs.statSync(log, { throwIfNoEntry: false })?.size ?? 0) > MOST) try { const some = known(log, MOST / 2); fs.renameSync(log, `${log}.old`); before = some; } catch { /* another one just did */ }
    fs.appendFileSync(log, `${before}${JSON.stringify(one)}\n`);
  }
  if (project(root)) keep(root);
} catch { /* the board knows less then; the chat goes on */ }
