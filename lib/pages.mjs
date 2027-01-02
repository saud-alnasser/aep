// The page of the Board that stands in Claude for a project: where it is. And the one Sheet that all of them read from.
// Noted in ~/.aep/state/board/pages.json by the project's name, so that no second one is made.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { address, project } from './git.mjs';
import { isMine } from './out.mjs';
import { home } from './places.mjs';
import { key } from './record.mjs';

const read = (file) => { try { return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'); } catch { return ''; } };
const file = () => path.join(home(), 'state/board/pages.json');
export const mark = (text) => createHash('sha256').update(text).digest('hex').slice(0, 16);

export const listed = () => read(path.join(home(), 'projects.md')).split('\n').map((row) => /^- ([\w.-]+): (.+?)\s*$/.exec(row)).filter(Boolean);
export const known = () => { try { return JSON.parse(read(file())); } catch { return {}; } };
/** Notes more about a project's page, or with null that it has none. */
export function put(name, more) {
  const all = known();
  if (more) all[name] = { ...all[name], ...more }; else delete all[name];
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  fs.writeFileSync(file(), `${JSON.stringify(all, null, 2)}\n`);
}
/** Where the data of a project's board is: in a Sheet of its own, else in the one for all; null where there is none yet. */
export const sheetOf = (name) => {
  const its = known()[name]?.sheet ?? known()['*']?.sheet;
  // A name that a tab can't have as it is gets a mark, so that no two are the same.
  const plain = name.replace(/[^\w.-]+/g, '-').slice(0, 50);
  return its ? { ...its, name: plain === name ? name : `${plain}-${mark(name).slice(0, 6)}` } : null;
};
/** Whether this chat may make the page: of two that start together the second leaves it to the first, for a quarter of an hour. */
export function claim(name, root, chat = process.env.CLAUDE_CODE_SESSION_ID ?? 'this') {
  const one = known()[name];
  if (one?.address) return true;
  if (one?.by && one.by !== chat && Date.now() - one.at < 15 * 60_000) return false;
  put(name, { by: chat, at: Date.now(), root });
  return true;
}

/**
 * The project a folder belongs to, also from one of its work folders: `{ name, main, here, own }`; `own` where it is known as the person's.
 * Another one in a folder of the same name has a name of its own, so that neither shows on the other's board.
 */
export function whose(from) {
  const its = project(from);
  if (!its) return null;
  const main = path.basename(its.store) === '.git' ? path.dirname(its.store) : its.root;
  const row = listed().find(([, , folder]) => key(path.resolve(folder)) === key(main));
  const name = path.basename(main);
  const root = known()[name]?.root;
  const taken = !row && (listed().some(([, one]) => one === name) || (root && key(root) !== key(main) && fs.existsSync(root)));
  return { name: row?.[1] ?? (taken ? `${name}-${mark(key(main)).slice(0, 6)}` : name), main, here: its.root, own: Boolean(row) || Object.values(its.remotes).map(address).filter(Boolean).every(isMine) };
}

/** A Claude project has its chats in the app alone: a terminal has no such page. */
export const inApp = () => /desktop|remote|bridge/.test(process.env.CLAUDE_CODE_ENTRYPOINT ?? '') || Boolean(process.env.CLAUDE_CODE_BRIDGE_SESSION_ID);
/** They let something of theirs stand in Claude before: a board's page, or the private one. */
export const agreed = () => Object.values(known()).some((one) => one.address && one.address !== 'none') || listed().length > 0;
