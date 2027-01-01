// The Board in Claude: the same page as a Custom view beside a project's chat, on the phone and on every other device. Nothing is
// installed for it. A chat that works in the project puts what the board shows into the page's own database, from a file, so that
// none of it passes through the model.
//   node lib/feed.mjs                 writes the page of the project it runs in and what it shows now, and says what is to be done with them
//   node lib/feed.mjs up <address>    notes where it stands; `none` where the person wants none, `gone` where it was deleted
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { board, page as whole } from './board.mjs';
import { project } from './git.mjs';
import { agreed, claim, inApp, known, mark, put, whose, wrote } from './pages.mjs';
import { key } from './record.mjs';
import { open } from './shelf.mjs';

const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
/** What only this computer can open can't be tried elsewhere: a file, or an address that answers here alone. What it asks for stays, to be answered in words. */
const away = ({ tries, files, look, wants, ...one }) => {
  const url = /^https:\/\/(?!localhost\b|127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|\[)/i.test(tries?.url ?? '') ? { tries: tries.url } : {};
  return files || (look === 'app' && !url.tries) ? { ...one, look: 'ask', asks: [{ text: wants ?? '', options: [] }] } : { ...one, ...url, ...(look ? { look } : {}), ...(wants ? { wants } : {}) };
};

const place = os.hostname().replace(/[^\w-]+/g, '-').slice(0, 40) || 'computer';
/** The document of this computer. A name of its own says nothing in an address. */
export const DOC = `boards/${createHash('sha256').update(place).digest('hex').slice(0, 12)}`;
/** When this computer's main last moved: of several computers the one that saw it last says what is done. */
const moved = (folder) => { const store = project(folder)?.store; try { return Number(/> (\d+) [^\n]*\n?$/.exec(read(path.join(store, 'logs/HEAD')))?.[1] ?? 0) * 1000; } catch { return 0; } };

/** What the board of a project shows now, as the page in Claude takes it: without what is private or opens here alone. */
export function shown(folder) {
  const state = board(folder, open).look(true);
  const text = JSON.stringify({ ...state, id: 'board', iterations: state.iterations.map((part) => ({ ...away(part), cards: part.cards.map(away) })), loose: state.loose.map(away) });
  return { place, main: moved(folder), text };
}

/** The page of the board with the part that reads from Claude. It holds nothing of a project, so it is the same for each. */
export function page() {
  const more = `<script>\n${read(path.join(import.meta.dirname, 'board/join.js'))}\n${read(path.join(import.meta.dirname, 'board/away.js'))}</script>`;
  const head = '<meta name="claude:search" content="The board of one project: what each iteration holds, what is worked on now and what waits for the person. Filled by the chats that work in it.">';
  return whole(more).replace('</title>', () => `</title>\n${head}`);
}

const slashes = (file) => file.replaceAll('\\', '/');
const SELF = slashes(path.join(import.meta.dirname, 'feed.mjs'));
/** What a person would notice: which cards there are, where each stands and what it wants. Not what a chat does this minute. */
const gist = ({ text }) => {
  const { iterations, loose, name, stage } = JSON.parse(text);
  const card = ({ id, title, state, asks, tries, say }) => [id, title, state, asks, tries, state === 'work' ? '' : say];
  return mark(JSON.stringify([name, stage, iterations.map((one) => [one.name, one.label, one.tag, one.cards.map(card)]), loose.map(card)]));
};
/** In the folder the chat works in: it may hand over no file from elsewhere. Git never sees it. */
const lay = (here, name, text) => { const file = path.join(here, '.aep/scratch/board', name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); return slashes(file); };
const write = (here, now) => lay(here, 'board.json', JSON.stringify({ ...now, at: Date.now() }));
const call = (one, file) => `\`db_write_files\` with slug ${one.address} and files [{"op":"set","path":"${DOC}","file_path":"${file}"${one.version ? `,"ifVersion":${one.version}` : ''}}]`;
const other = 'It answers version_mismatch: `db_list` of `boards` with as_file true names the version, take that one.';

/** For a chat that starts here: a page that is missing, older than AEP or behind; '' where nothing is to be done. */
export function due(from) {
  const its = inApp() && whose(from);
  if (!its) return '';
  const one = known()[its.name];
  if (one?.address === 'none') return '';
  const what = one?.address ? (one.mark === mark(page()) ? '' : 'The page of the Board in Claude is older than AEP.') : 'This project has no Board in Claude yet.';
  if (!what) return behind(from);
  const may = its.own && agreed() ? 'The person wants it in each of their projects: don\'t ask.' : 'First ask the person once, with what else you ask, whether this project\'s board may stand on a page in Claude that only they can open.';
  return `${what} Do you work in a Claude project, and have you the tools \`publish_files\` and \`db_write_files\`? Then it is part of this job, whatever the job is: ${may} Run \`node "${SELF}"\` beside your first step and do what it prints, about four calls. Not in a Claude project, or without these tools: nothing to do.`;
}

/** Takes over from the chat's own record what it wrote to the page. Nobody has to report it. */
export function heard(from, record) {
  const its = inApp() && whose(from);
  const one = its && known()[its.name];
  const last = one?.address && wrote(record, DOC);
  if (last && last.id !== one.call && [its.main, its.here].some((folder) => key(last.file).startsWith(`${key(folder)}/`))) put(its.name, { call: last.id, version: last.version, sent: one.told });
}

/** What the page lacks of what the board shows now, as one call for the chat; '' where nothing that a person would notice. Said once for each state. */
export function behind(from) {
  const its = inApp() && whose(from);
  const one = its && known()[its.name];
  if (!one?.address || one.address === 'none') return '';
  const now = shown(its.main);
  const seen = gist(now);
  if (seen === one.sent || seen === one.told) return '';
  const file = write(its.here, now);
  put(its.name, { told: seen });
  return `The Board in Claude is behind. Without a word to the person, one call: ${call(one, file)}. ${other} You lack the tool: leave it.`;
}

function begin(from) {
  const its = whose(from);
  if (!its) throw new Error('This folder is no project that Git knows.');
  const one = known()[its.name] ?? {};
  if (one.address === 'none') throw new Error(`The person wants no Board in Claude for ${its.name}. They changed their mind: node "${SELF}" up gone`);
  if (!claim(its.name)) throw new Error(`Another chat is making the page of ${its.name} now: leave it to that one.`);
  const html = lay(its.here, 'index.html', page());
  const now = shown(its.main);
  const file = write(its.here, now);
  put(its.name, { told: gist(now) });
  const base = { address: '<its address>', ...one };
  const publish = one.address
    ? `\`get_artifact\` of ${one.address}, then \`publish_files\` with that slug, its version as base_version, and ${html} as index.html. It was deleted: \`node "${SELF}" up gone\`, then begin again.`
    : `\`list_artifacts\`: one of this project named "Board" stands there already? Use it. Else \`publish_files\`: title "Board", icon "kanban", contract "0.2.114", ${html} as index.html. Private, as it starts.`;
  return [
    `1. ${publish}`,
    '2. `declare_capabilities` on it: {"db":{"rules":[{"path":"","read":"owner","write":"owner"}]},"comments":{}}. Our own code asks for both: to read what you write, and to bring the person\'s answers to the chat.',
    `3. ${call(base, file)}. ${other}`,
    `4. \`node "${SELF}" up <its address>\``,
    ...(one.address ? [] : ['5. Give the project\'s chat the address: it pins the page and watches it, so that answers arrive there. Tell the person once: "+" beside the chat, Custom view, Board.']),
  ].join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [what, to = ''] = process.argv.slice(2);
  try {
    if (!what) console.log(begin('.'));
    else if (what === 'up' && /^(none|gone|https:\/\/claude\.ai\/(?:code\/)?artifact\/[\w-]+)$/.test(to)) {
      const { name } = whose('.'); const one = known()[name] ?? {};
      if (to === 'gone') put(name, null);
      else put(name, { address: to, mark: mark(page()), by: undefined, at: undefined, ...(to === 'none' ? {} : { sent: one.told, version: one.address === to ? one.version : 1 }) });
      console.log('noted');
    } else throw new Error('usage: node lib/feed.mjs | up <the page\'s address, none or gone>');
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
