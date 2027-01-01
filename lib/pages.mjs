// The page of the Board that stands in Claude for a project: where it is, what it holds, and whether what it shows is behind.
// Noted in ~/.aep/state/board/pages.json by the project's name, so that no second one is made and nothing is sent that it has.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { address, project } from './git.mjs';
import { isMine } from './out.mjs';
import { home } from './places.mjs';
import { key, newest } from './record.mjs';

const read = (file) => { try { return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'); } catch { return ''; } };
const file = () => path.join(home(), 'state/board/pages.json');
export const mark = (text) => createHash('sha256').update(text).digest('hex').slice(0, 16);

const listed = () => read(path.join(home(), 'projects.md')).split('\n').map((row) => /^- ([\w.-]+): (.+?)\s*$/.exec(row)).filter(Boolean);
export const known = () => { try { return JSON.parse(read(file())); } catch { return {}; } };
/** Notes more about a project's page, or with null that it has none. */
export function put(name, more) {
  const all = known();
  if (more) all[name] = { ...all[name], ...more }; else delete all[name];
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  fs.writeFileSync(file(), `${JSON.stringify(all, null, 2)}\n`);
}
/** Whether this chat may make the page: of two that start together the second leaves it to the first, for a quarter of an hour. */
export function claim(name, chat = process.env.CLAUDE_CODE_SESSION_ID ?? 'this') {
  const one = known()[name];
  if (one?.address) return true;
  if (one?.by && one.by !== chat && Date.now() - one.at < 15 * 60_000) return false;
  put(name, { by: chat, at: Date.now() });
  return true;
}

/** The project a folder belongs to, also from one of its work folders: `{ name, main, here, own }`; `own` where it is known as the person's. */
export function whose(from) {
  const its = project(from);
  if (!its) return null;
  const main = path.basename(its.store) === '.git' ? path.dirname(its.store) : its.root;
  const row = listed().find(([, , folder]) => key(path.resolve(folder)) === key(main));
  return { name: row?.[1] ?? path.basename(main), main, here: its.root, own: Boolean(row) || Object.values(its.remotes).map(address).filter(Boolean).every(isMine) };
}

/** A Claude project has its chats in the app alone: a terminal has no such page. */
export const inApp = () => /desktop|remote|bridge/.test(process.env.CLAUDE_CODE_ENTRYPOINT ?? '') || Boolean(process.env.CLAUDE_CODE_BRIDGE_SESSION_ID);
/** They let something of theirs stand in Claude before: a board's page, or the private one. */
export const agreed = () => Object.values(known()).some((one) => one.address && one.address !== 'none') || listed().length > 0;

/** What a chat last wrote to a page, from its own record: the document's version, or null. Nobody has to report it. */
export function wrote(record, doc) {
  const ends = new Map();
  let rows = 0;
  for (const line of newest(record)) {
    if ((rows += 1) > 400) return null;
    if (!/tool_result|db_write_files/.test(line)) continue;
    let one; try { one = JSON.parse(line); } catch { continue; }
    for (const its of Array.isArray(one.message?.content) ? one.message.content : []) {
      if (its.type === 'tool_result' && !its.is_error) ends.set(its.tool_use_id, JSON.stringify(its.content ?? ''));
      if (its.type !== 'tool_use' || !/__db_write_files$/.test(its.name) || !ends.has(its.id)) continue;
      const at = (its.input?.files ?? []).findIndex((each) => each.path === doc);
      const version = at < 0 ? null : [...ends.get(its.id).matchAll(/\\*"version\\*": *(\d+)/g)][at]?.[1];
      if (version) return { id: its.id, file: String(its.input.files[at].file_path ?? ''), version: Number(version) };
    }
  }
  return null;
}
