// The Board on Claude: the same page, for the phone and every other device of the person's.
//   node lib/feed.mjs page                  writes the page that is published once, for all projects, and names the file
//   node lib/feed.mjs page <name>           writes the small page of one project, which shows that one with its name fixed
//   node lib/feed.mjs up <address> [<name>]  notes where it was put up
//   node lib/feed.mjs        says each change of each project in ~/.aep/projects.md as a line of JSON
// The installed page on this computer starts the second and passes each line on. It ends with that page, and changes nothing.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { board, page as whole } from './board.mjs';
import { project } from './git.mjs';
import { claim, known, mark, projects, put } from './pages.mjs';
import { home } from './places.mjs';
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

/** Calls `tell` with what changed since the last look, a project at a time. */
export function feed(tell) {
  const its = new Map();
  const said = new Map();
  const say = (name, one) => { const text = JSON.stringify(one); if (text !== said.get(name)) { said.set(name, text); tell({ name, place, ...one }); } };
  return () => {
    const all = projects();
    for (const [name, folder] of all) {
      try {
        if (!fs.existsSync(folder)) throw new Error('Its folder is not there.');
        if (its.get(name)?.folder !== folder) its.set(name, { folder, board: board(folder, open), first: true });
        const one = its.get(name);
        const state = one.board.look(one.first);
        one.first = false;
        if (state) say(name, { main: moved(folder), state: { ...state, iterations: state.iterations.map((part) => ({ ...away(part), cards: part.cards.map(away) })), loose: state.loose.map(away) } });
      } catch (error) { its.delete(name); say(name, { trouble: error.message }); }
    }
    for (const name of [...said.keys()]) if (!all.some(([one]) => one === name)) { its.delete(name); said.delete(name); tell({ name, place, gone: true }); }
  };
}

/** The page of the board with the part that reads and sends over Claude. */
export function page() {
  const more = `<script type="application/json" id="claude-artifacts-manifest">{"permissions": ["full-access"]}</script>\n<script>\n${read(path.join(import.meta.dirname, 'board/join.js'))}\n${read(path.join(import.meta.dirname, 'board/away.js'))}</script>`;
  const head = '<meta name="claude:search" content="The board of the person\'s own projects: what each iteration holds, what is worked on now and what waits for them. Filled live from their computer.">';
  return whole(more).replace('</title>', () => `</title>\n${head}`);
}

const safe = (text) => text.replace(/[&<>"]/g, (one) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[one]);
/** A page can't tell in which project it was opened. So each project gets one that shows the board at its name. */
export function small(name, address) {
  const link = `${address}#${name}`;
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Board: ${safe(name)}</title><meta name="claude:search" content="The live board of one project: what its iterations hold, what is worked on now and what waits for the person. Filled from their computer."><meta name="viewport" content="width=device-width,initial-scale=1"><style>:root{color-scheme:light dark}html,body{height:100%;margin:0}body{display:flex;flex-direction:column;font:15px/1.5 system-ui}#board{flex:1;min-height:0}#say{margin:0;padding:10px 16px}#say button{font:inherit;min-height:40px;padding:0 14px}</style></head><body>
<div id="board" title="Board"><a href="${safe(link)}">Open the board</a></div><p id="say" hidden><span role="status"></span> <button type="button">Send to Claude</button></p>
<script type="module">
// What the person said on the board comes here as text and goes into the chat that made this page, as their own comment.
const call = { server: 'Artifacts', tool: 'render_artifact', input: { slug: ${JSON.stringify(link).replace(/</g, '\\u003c')}, input: { heard: '' } } };
const [embed, chat] = await Promise.all([claude.use('embed'), claude.use('comments')]);
const say = document.getElementById('say');
const shown = await embed?.render?.(document.getElementById('board'), call);
const heard = (id, ok) => shown.update({ ...call, input: { ...call.input, input: { heard: id, ok } } });
// A comment holds 4 KiB. A longer text becomes one thread, and only its last part goes to Claude, so that it stays one prompt.
function parts(text) {
  const all = [''];
  for (const row of text.split(/(?<=\\n)/)) for (const piece of row.match(/[^]{1,900}/gu) ?? []) {
    if (new TextEncoder().encode(all.at(-1) + piece).length > 3900) all.push('');
    all[all.length - 1] += piece;
  }
  return all.filter((one) => one.trim());
}
shown?.onMessage((its) => {
  if (typeof its?.say !== 'string' || typeof its.id !== 'string' || !its.say.trim()) return;
  const left = parts(its.say);
  let threadId;
  let busy = false;
  heard(its.id);
  const send = async () => {
    if (busy) return;
    busy = true;
    try {
      const can = await chat?.canSendToClaude();
      if (can !== 'available') throw new Error(can);
      const at = threadId ? null : await chat.anchorFor(document.getElementById('board'));
      // What arrived is not sent a second time when it is tried again.
      while (left.length) {
        const text = left[0];
        const to = threadId ? { threadId, text } : { anchor: at, text };
        if (left.length === 1) await chat.sendToClaude(to);
        else if (threadId) await chat.reply(threadId, text);
        else threadId = (await chat.create(to)).threadId;
        left.shift();
      }
      say.hidden = true; heard(its.id, true);
    } catch {
      // It may need a press on this page itself.
      say.firstChild.textContent = 'Your answers are ready. If this does not send them, this page has no chat that listens.'; say.hidden = false;
      say.querySelector('button').onclick = send;
    } finally { busy = false; }
  };
  send();
});
</script></body></html>
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , what, ...more] = process.argv;
  if (what === 'page' || what === 'up') {
    const [name = ''] = what === 'up' ? more.slice(1) : more;
    const address = what === 'up' ? more[0] : known()['']?.address;
    const wrong = name && address !== 'none' && !projects().some(([one]) => one === name) ? `${name} is no project in ~/.aep/projects.md: write its line there first.` : what === 'up' && !/^(none|https:\/\/claude\.ai\/(?:[\w-]+\/)*artifacts?\/[\w-]+)$/.test(address ?? '') ? 'Use: feed.mjs up <https://claude.ai/artifact/...> [<project>]' : name && !known()['']?.address && what === 'page' ? 'The page for all projects comes first: feed.mjs page' : '';
    if (wrong) { console.error(wrong); process.exit(1); }
    if (what === 'page' && !claim(name)) { console.error('Another chat is just making it: leave it to that one.'); process.exit(1); }
    const text = name ? small(name, known()['']?.address) : page();
    if (what === 'up') { put(name, address, text); console.log('noted'); } else {
      const old = known()[name];
      if (old?.mark === mark(text)) { put(name, old.address, text); console.log(`${old.address} holds this already: nothing to do.`); } else {
        const file = path.join(home(), 'state', 'board', name, 'index.html');
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, text);
        console.log(`${file.replaceAll('\\', '/')}${old?.address ? `\nA new version of ${old.address}` : ''}`);
      }
    }
  } else {
    process.stdout.on('error', () => process.exit(0));
    const look = feed((one) => process.stdout.write(`${JSON.stringify(one)}\n`));
    look();
    setInterval(look, 1000);
  }
}
