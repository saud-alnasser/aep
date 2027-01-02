// Who said what in a message that reaches an agent. Only what the server marked
// as the person's, or what was typed straight into the session, is theirs.

/** Wrappers that programs and other agents use. A message in one of them was not typed here. */
const MACHINE = new Set(['wake', 'relay', 'coordinator-relay', 'project_claude_message', 'cross-session-message', 'agent-message', 'teammate-message', 'task-notification', 'system-reminder', 'system-note', 'ci-monitor-event', 'side-sessions-event', 'scheduled-task']);
const RELAYS = new Set(['wake', 'relay', 'coordinator-relay', 'project_claude_message']);

const ENTITIES = { '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': '\'', '&apos;': '\'', '&amp;': '&' };
const plain = (text) => text.replace(/&(?:lt|gt|quot|#39|apos|amp);/g, (one) => ENTITIES[one]);

/** Without the indent the wrapper gave every line. */
function flat(text) {
  const lines = text.replace(/\r\n?/g, '\n').replace(/^[ \t]*\n/, '').replace(/\s+$/, '').split('\n');
  const deep = Math.min(...lines.slice(lines.length > 1 && /^\S/.test(lines[0]) ? 1 : 0).filter((line) => line.trim()).map((line) => /^[ \t]*/.exec(line)[0].length));
  return lines.map((line) => (/^\s*$/.test(line.slice(0, deep)) ? line.slice(deep) : line)).join('\n').trim();
}

const attributes = (text) => Object.fromEntries([...text.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, name, value]) => [name, plain(value)]));
// Only at the start of a line: the server's own sentence above its mark names the tags too.
const tags = (text, name) => [...text.matchAll(new RegExp(`^[ \\t]*<${name}\\b([^>]*)>([\\s\\S]*?)</${name}>`, 'gm'))].map(([, its, body]) => ({ its: attributes(its), text: plain(flat(body)) }));
/** Without marks of programs that stand inside, from the first to the end of the last. */
function pastedOut(text) {
  const names = [...MACHINE].filter((one) => !RELAYS.has(one)).join('|');
  const from = text.search(new RegExp(`^[ \\t]*<(${names})\\b`, 'm'));
  if (from < 0) return text;
  const ends = [...text.matchAll(new RegExp(`</(${names})>`, 'g'))].map((one) => one.index + one[0].length);
  const to = ends.at(-1) ?? text.length;
  return `${text.slice(0, from)}${to > from ? text.slice(to).replace(/^\r?\n/, '') : ''}`;
}
const usable = (id) => /^\S+$/.test(id ?? '');

/**
 * @param {string} prompt the message as the session got it
 * @param {{ id?: string, at?: string, attended?: boolean }} [typed] Claude Code's own number for it, the time, and whether a person can type there
 * @returns {{ at: string, who: 'person' | 'retold', id: string, text: string }[]}
 */
export function whoSaid(prompt, { id, at = new Date().toISOString(), attended = true } = {}) {
  let text = String(prompt ?? '');
  if (!text.trim()) return [];
  // Such a message begins with its mark. One further in was pasted: it goes, with
  // all it holds, and what the person wrote around it stays theirs. The chat's
  // server puts a line of its own before some of its marks, so those are read below.
  if (!/^\s*(<[a-z]|\[SYSTEM NOTIFICATION\b|Another Claude session sent a message:)/.test(text) && ![...RELAYS].some((one) => new RegExp(`^[ \\t]*<${one}\\b`, 'm').test(text))) {
    text = pastedOut(text);
    if (!text.trim()) return [];
  }
  const outer = [...text.matchAll(/^[ \t]*<([a-z][\w-]*)\b/gm)].map((one) => one[1]).find((one) => MACHINE.has(one));
  // Claude Code's own notes may come without a tag around them.
  if (!outer && /^\s*(\[SYSTEM NOTIFICATION\b|Another Claude session sent a message:)/.test(text)) return [];
  // A session that a program started has no person at it: an agent wrote what it is asked, marks and all.
  if (!attended) return [{ at, who: 'retold', id: id || `program-${at}`, text }];
  if (!outer) return [{ at, who: 'person', id: id || `typed-${at}`, text }];
  if (!RELAYS.has(outer)) return [];

  // What another agent wrote goes out first, so that nothing in it can look like the server's own marks.
  // So does what came from outside: a comment on GitHub can hold anything.
  if (/^\s*<wake\b[^>]*\breason="external-event"/.test(text)) return [];
  const without = (all, name) => {
    const from = all.search(new RegExp(`<${name}\\b`));
    const to = all.lastIndexOf(`</${name}>`);
    if (from < 0) return { rest: all, cut: '' };
    return to > from ? { rest: all.slice(0, from) + all.slice(to + name.length + 3), cut: all.slice(from, to).replace(/^<[^>]*>/, '') } : { rest: all.slice(0, from), cut: '' };
  };
  const { rest, cut: note } = without(text, 'note');
  const marked = without(rest, 'event').rest;

  const found = [];
  for (const one of tags(marked, 'message')) if (one.its.trust === 'principal' && one.its.from === 'human' && usable(one.its.id)) found.push({ at: one.its['sent-at'] || at, who: 'person', id: one.its.id, text: one.text });
  for (const one of tags(marked, 'cited')) if (one.its.author === 'user' && usable(one.its.id)) found.push({ at: one.its.at || at, who: 'person', cited: true, id: one.its.id, text: one.text });
  if (note.trim()) found.push({ at, who: 'retold', id: `chat-${/\bcurrent-time="(\S+?)"/.exec(marked)?.[1] ?? at}`, text: plain(flat(note)) });
  return found;
}
