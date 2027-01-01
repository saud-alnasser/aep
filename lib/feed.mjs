// The Board in Claude: the same page as a Custom view beside a project's chat, on the phone and on every other device. Nothing is
// installed for it. A chat puts up the page once, and for all of the person's projects one private Sheet; from then on `keep.mjs` saves what the board shows
// into that Sheet, and the page reads it. No chat does anything for it.
//   node lib/feed.mjs                    what is to be done to put up the page of the project it runs in, step by step
//   node lib/feed.mjs sheet <address>    notes the Sheet for all boards, then says the next steps; with `alone` it is this project's only
//   node lib/feed.mjs up <address>       notes where the page stands; `none` where the person wants none, `gone` where it was deleted
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { board, page as whole } from './board.mjs';
import { project } from './git.mjs';
import { last } from './keep.mjs';
import { key } from './record.mjs';
import { agreed, claim, inApp, known, mark, put, sheetOf, whose } from './pages.mjs';
import { stand } from './pulls.mjs';
import { save, sheetAt } from './sheet.mjs';
import { open } from './shelf.mjs';

const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
/** What only this computer can open can't be tried elsewhere: a file, or an address that answers here alone. What it asks for stays, to be answered in words. */
const away = ({ tries, files, look, wants, ...one }) => {
  const url = /^https:\/\/(?!localhost\b|127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|\[)/i.test(tries?.url ?? '') ? { tries: tries.url } : {};
  return files || (look === 'app' && !url.tries) ? { ...one, look: 'ask', asks: [{ text: wants ?? '', options: [] }] } : { ...one, ...url, ...(look ? { look } : {}), ...(wants ? { wants } : {}) };
};

const place = os.hostname().replace(/[^\w-]+/g, '-').slice(0, 40) || 'computer';
/** When this computer's main last moved: of several computers the one that saw it last says what is done. */
const moved = (folder) => { const store = project(folder)?.store; try { return Number(/> (\d+) [^\n]*\n?$/.exec(read(path.join(store, 'logs/HEAD')))?.[1] ?? 0) * 1000; } catch { return 0; } };

/** Reads the board of a project again and again: `{ place, main, text, busy, works }`, as the page in Claude takes it, without what is
 * private or opens here alone. `busy`: a chat is at it this minute; `works`: a card says that somebody is. */
export function reader(folder) {
  const its = board(folder, open);
  let state;
  let stands = new Map();
  return async (pulls = true) => {
    state = structuredClone(its.look(true) ?? state);
    const all = [...state.iterations.flatMap((part) => part.cards), ...state.loose];
    const urls = [...new Set(all.filter((card) => card.state !== 'done').map((card) => card.pull).filter(Boolean))].slice(0, 50);
    if (pulls && urls.length) stands = await stand(urls, 5000) ?? stands;
    for (const card of all) if (stands.has(card.pull)) Object.assign(card, { pulled: stands.get(card.pull).how, checks: stands.get(card.pull).checks });
    const text = JSON.stringify({ ...state, id: 'board', iterations: state.iterations.map((part) => ({ ...away(part), cards: part.cards.map(away) })), loose: state.loose.map(away) });
    return { place, main: moved(folder), text, works: all.some((card) => card.now || card.crew), busy: all.some((card) => card.now || card.crew || card.checks === 'running') };
  };
}
export const shown = (folder) => reader(folder)();

/** The page of the board with the part that reads from Claude. Of a project it holds only which Sheet is its own. */
export function page(sheet = null) {
  const more = `<script>\nconst SHEET = ${JSON.stringify(sheet)};\n${read(path.join(import.meta.dirname, 'board/join.js'))}\n${read(path.join(import.meta.dirname, 'board/away.js'))}</script>`;
  const head = '<meta name="claude:search" content="The board of one project: what each iteration holds, what is worked on now and what waits for the person. It fills by itself.">';
  return whole(more).replace('</title>', () => `</title>\n${head}`);
}

const slashes = (file) => file.replaceAll('\\', '/');
const SELF = slashes(path.join(import.meta.dirname, 'feed.mjs'));
/** What a person would notice: which cards there are, where each stands and what it wants. Not what a chat does this minute. */
export const gist = ({ text }) => {
  const { iterations, loose, name, stage } = JSON.parse(text);
  const card = ({ id, title, state, asks, tries, say, pulled, checks, thread, crew }) => [id, title, state, asks, tries, pulled, checks, thread, crew?.map((one) => one.id), state === 'work' ? '' : say];
  return mark(JSON.stringify([name, stage, iterations.map((one) => [one.name, one.label, one.tag, one.cards.map(card)]), loose.map(card)]));
};
/** In the folder the chat works in: it may hand over no file from elsewhere. Git never sees it. */
const lay = (here, name, text) => { const file = path.join(here, '.aep/scratch/board', name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); return slashes(file); };
const ASKS = '{"mcp":{"servers":[{"server":"Claude Docs","tools":["read"]}]},"comments":{}}';

/** For a chat that starts here: a page that is missing, older than AEP, or can't be kept up to date; '' where nothing is to be done. */
export function due(from) {
  const its = inApp() && whose(from);
  if (!its) return '';
  const one = known()[its.name];
  if (one?.address === 'none') return '';
  const what = !one?.address ? 'This project has no Board in Claude yet.' : !one.root || key(one.root) !== key(its.main) ? `The Board in Claude was put up for ${one.root ? `the folder ${slashes(one.root)}` : 'this name alone'}, so nothing is saved for this one.${one.root ? ` Is this another project than that one: node "${SELF}" up gone first, so that it gets a page of its own.` : ''}` : sheetOf(its.name) && one.mark === mark(page()) ? '' : 'The page of the Board in Claude is older than AEP.';
  const { failed, why } = last(its.name);
  if (!what) return failed > 3 ? `The Board in Claude is no longer up to date: ${why}. Look at the cause, or tell the person in a line.` : '';
  const may = its.own && agreed() ? 'The person wants it in each of their projects: don\'t ask.' : 'First ask the person once, with what else you ask, whether this project\'s board may stand on a page in Claude that only they can open.';
  return `${what} Do you work in a Claude project, and have you the tools \`publish_files\` and \`create_from_type\`? Then it is part of this job, whatever the job is: ${may} Run \`node "${SELF}"\` beside your first step and do what it prints, about five calls, once. Not in a Claude project, or without these tools: nothing to do.`;
}

function its() {
  const one = whose('.');
  if (!one) throw new Error('This folder is no project that Git knows.');
  return { ...one, page: known()[one.name] ?? {} };
}

/** The steps that are left. */
async function begin() {
  const { name, main, here, page: one } = its();
  if (one.address === 'none') throw new Error(`The person wants no Board in Claude for ${name}. They changed their mind: node "${SELF}" up gone`);
  if (!claim(name, main)) throw new Error(`Another chat is making the page of ${name} now: leave it to that one.`);
  const sheet = sheetOf(name);
  if (!sheet) return [
    `1. \`list_artifacts\` with query "Board data": one stands there already? Use it. Else \`create_from_type\`: the type "Sheets" from \`list_types\`, title "Board data". It is private. What the boards of all their projects show is saved there; you never fill it.`,
    `2. \`node "${SELF}" sheet <its address>\`. It says what comes next.`,
    `This project's data must stand apart, as with work for an authority or a client: a Sheet of its own, title "Board data: ${name}", and \`alone\` after its address.`,
  ].join('\n');
  const now = await shown(main);
  await save(sheet, { place: now.place, main: now.main, works: now.works, at: Date.now(), text: now.text });
  const html = lay(here, 'index.html', page(sheet));
  const declare = `\`declare_capabilities\` on it: ${ASKS}. Our own code asks for both: to read that Sheet, and to bring the person's answers to the chat.`;
  const steps = one.address ? [
    ...(one.asks === ASKS ? [] : [declare.replace('on it', `on ${one.address}`)]),
    `\`get_artifact\` of ${one.address}, then \`publish_files\` with that slug, its version as base_version, and ${html} as index.html. It was deleted: \`node "${SELF}" up gone\`, then begin again.`,
    `\`node "${SELF}" up ${one.address}\``,
  ] : [
    `\`list_artifacts\`: one of this project named "Board" stands there already? Use it. Else \`publish_files\`: title "Board", icon "kanban", contract "0.2.114", ${html} as index.html. Private, as it starts.`,
    declare,
    `\`node "${SELF}" up <its address>\``,
    'Give the project\'s chat the address: it pins the page and watches it, so that answers arrive there. Tell the person once: "+" beside the chat, Custom view, Board. The first time it asks whether it may read from Claude Docs: Allow.',
  ];
  return steps.map((step, i) => `${i + 1}. ${step}`).join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [what, to = '', apart] = process.argv.slice(2);
  const address = /^https:\/\/claude\.ai\/(?:code\/)?artifact\/[\w-]+$/.test(to);
  try {
    if (!what) console.log(await begin());
    else if (what === 'sheet' && address) {
      put(apart === 'alone' ? its().name : '*', { sheet: await sheetAt(to), ...(apart === 'alone' ? { root: its().main } : {}) });
      console.log(await begin());
    } else if (what === 'up' && (address || /^(none|gone)$/.test(to))) {
      const { name, main } = its();
      if (to === 'gone') put(name, null);
      else put(name, { root: main, address: to, mark: mark(page()), asks: ASKS, by: undefined, at: undefined, told: undefined, sent: undefined, version: undefined, call: undefined });
      console.log('noted');
    } else throw new Error('usage: node lib/feed.mjs | sheet <the Sheet\'s address> [alone] | up <the page\'s address, none or gone>');
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
