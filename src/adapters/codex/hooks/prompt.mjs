// Reminds the agent to draw an answer that teaches something, at the moment the
// human asks for one. The explain skill says when; without this, a long session
// answers in tables out of habit. It also writes down which vision a session
// runs, or was started for, so `aep open` gives what it opens to that vision
// without anyone having to remember.
//
//   node prompt.mjs      UserPromptSubmit: reads the event on stdin; where the
//                        message asks how, why, what or which, prints one line
//                        of context beside it
//
// The line leaves the choice to the agent, since only the answer shows whether
// it teaches anything: so it costs a few words and never a drawing nobody
// needed. It is silent outside a repository with AEP's explain skill, on a
// command, and on what no person typed: a timer's message, a notification, or a
// brief from another agent. A hook that cannot help stays out of the way: every
// failure is silence.

import fs from 'node:fs';
import path from 'node:path';
import { projectOf } from './guard.mjs';

/** Past this a message is a brief or a paste, whose words are not the question. */
const LONG = 2000;
/** What opens a message no person typed. */
const NOT_TYPED = /^\s*(?:[/$<]|\[)|A timer sent this, not the human/;
/** Asks to be taught, wherever it stands. */
const TEACH = /\b(?:expla\w*|explian\w*|why|understand\w*|visual\w*|compar(?:e|ed|ison)\b|differen(?:ce|ces|t from)\b|walk me through)/i;
/** Asks how, what or which: a question, or a sentence that opens with it. */
const QUESTION = /\b(?:how|what|which)\b[^.!\n]*\?|(?:^|[.!?\n]\s*)(?:how|what|which)\b/i;

export const asksToLearn = (prompt) => prompt.length <= LONG && !NOT_TYPED.test(prompt) && (TEACH.test(prompt) || QUESTION.test(prompt));

export const LINE = 'If your answer teaches them something (how, why, options, a plan, a change), draw it with /aep:explain: one idea, one small drawing; several, a page. A yes or no, a single fact, a status or an order needs no drawing: just answer.';

/**
 * The vision a message starts this session on: `/aep:vision <slug>`, however
 * the runtime spells it, at its start, or the line every thread a vision
 * launches is given, "Read the vision first: <path>". A vision only spoken of
 * is none.
 */
export function visionStarted(prompt) {
  const run = /^\s*(?:[/$]aep:|\/aep-)vision\s+([a-z0-9][a-z0-9-]*)(?=$|[\s:])/.exec(prompt)?.[1];
  if (run) return run;
  const named = [...prompt.matchAll(/\bRead the vision first:\s*(?:["'`(<]{0,3}|(?:(?![.:!?] )[^\n])*?[\\/])\.aep[\\/]visions[\\/]([a-z0-9][a-z0-9-]*)\.md/g)].map((found) => found[1]);
  return new Set(named).size === 1 ? named[0] : null;
}

/** Writes down that vision, where the repository has it. */
function remember(event) {
  const slug = visionStarted(event.prompt);
  if (!slug || !/^[\w-]+$/.test(event.session_id ?? '')) return;
  const project = projectOf(event.cwd ?? process.cwd());
  if (!project || !fs.existsSync(path.join(project.main, '.aep', 'visions', `${slug}.md`))) return;
  const file = path.join(project.main, '.aep', 'scratch', 'sessions', `${event.session_id}.json`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify({ vision: slug })}\n`, 'utf8');
}

/** Whether the repository around `cwd` has the skill. */
function hasExplain(cwd) {
  for (let dir = path.resolve(cwd); ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, '.aep', 'skills', 'explain.md'))) return true;
    if (fs.existsSync(path.join(dir, '.git')) || path.dirname(dir) === dir) return false;
  }
}

/** Answers the event on stdin. */
function main() {
  const event = JSON.parse(fs.readFileSync(0, 'utf8').replace(/^\uFEFF/, '') || '{}');
  if (typeof event.prompt === 'string') {
    try {
      remember(event);
    } catch {
      // aep open then says which visions run here, and the agent links it.
    }
  }
  if (typeof event.prompt === 'string' && asksToLearn(event.prompt) && hasExplain(event.cwd ?? process.cwd())) {
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: LINE } }));
  }
}

if (path.basename(process.argv[1] ?? '') === 'prompt.mjs') {
  try {
    main();
  } catch {
    // Said above: silence.
  }
}
