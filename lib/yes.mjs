// Whether the person ordered what is held. The agent names their sentence at the end of the line, `# ordered: "…"`, and this looks
// only whether they wrote it: here, by a click, or in the project's chat that handed it on. What it covers the agent has to judge.
import { wrote } from './record.mjs';

const MARK = /(?:^|\s)#\s*ordered:\s*(.+?)\s*$/i;
const plain = (text) => text.normalize('NFKC').replace(/[\s"'`“”„«»‘’*_>]+/g, ' ').trim().toLowerCase();
/** What they pasted from elsewhere is not their word. */
const own = (text) => text.replace(/<pasted_content\b[\s\S]*?(<\/pasted_content[^>]*>|$)/g, '\n');

/** The sentence of theirs that a line names, or null. */
export const quoted = (line) => MARK.exec(String(line ?? '').trimEnd().split('\n').at(-1))?.[1].replace(/^["'“‘]+|["'”’]+$/g, '') ?? null;

/** Whether they wrote it. One or two words say nothing without the rest: then it has to be a whole message of theirs, and one of their last three, since it answers what was asked just before. */
export function theirs(record, quote) {
  const its = plain(quote ?? '');
  if (!/[\p{L}\d👍]/u.test(its)) return false;
  const bare = (text) => text.replace(/[.!,؟،]+$/, '');
  const long = its.split(' ').length > 2;
  let left = 3;
  for (const one of wrote(record)) { const all = plain(own(one)); if (long ? all.includes(its) : bare(all) === bare(its)) return true; if (!long && !(left -= 1)) return false; }
  return false;
}
