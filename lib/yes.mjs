// Whether the person ordered what is held. The agent names their sentence at the end of the line, `# ordered: "…"`, and this looks
// only whether they wrote it: here, by a click, or in the project's chat that handed it on. What it covers the agent has to judge.
import { wrote } from './record.mjs';

const MARK = /(?:^|\s)#\s*ordered:\s*(.+?)\s*$/i;
const plain = (text) => text.normalize('NFKC').replace(/[\s"'`“”„«»‘’*_>]+/g, ' ').trim().toLowerCase();
/** What they pasted from elsewhere is not their word. */
const own = (text) => text.replace(/<pasted_content\b[\s\S]*?(<\/pasted_content[^>]*>|$)/g, '\n');

/** The sentence of theirs that a line names, or null. */
export const quoted = (line) => MARK.exec(String(line ?? '').trimEnd().split('\n').at(-1))?.[1].replace(/^["'“‘]+|["'”’]+$/g, '') ?? null;

/** Whether they wrote it. One or two words say nothing without the rest: then it has to be their whole message. */
export function theirs(record, quote) {
  const its = plain(quote ?? '');
  if (!/[\p{L}\d👍]/u.test(its)) return false;
  const bare = (text) => text.replace(/[.!,؟،]+$/, '');
  for (const one of wrote(record)) { const all = plain(own(one)); if (its.split(' ').length > 2 ? all.includes(its) : bare(all) === bare(its)) return true; }
  return false;
}
