// Which pages of the Board stand in Claude: the one for all projects, and the small one of each. Noted here, so that none is
// made twice and each follows a release. In ~/.aep/state/board/pages.json, by the project's name, '' for the one of all.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { address, project } from './git.mjs';
import { isMine } from './out.mjs';
import { home } from './places.mjs';
import { key } from './record.mjs';

const read = (file) => { try { return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'); } catch { return ''; } };
const file = () => path.join(home(), 'state/board/pages.json');
const version = () => read(path.join(import.meta.dirname, '../version.txt')).trim();
export const mark = (text) => createHash('sha256').update(text).digest('hex').slice(0, 16);

/** The person's projects that go out: `[name, folder]` for each `- name: folder` in ~/.aep/projects.md. */
export const projects = () => read(path.join(home(), 'projects.md')).split('\n').map((row) => /^- ([\w.-]+): (.+?)\s*$/.exec(row)).filter(Boolean).map(([, name, folder]) => [name, folder]);
export const known = () => { try { return JSON.parse(read(file())); } catch { return {}; } };
const save = (all) => { fs.mkdirSync(path.dirname(file()), { recursive: true }); fs.writeFileSync(file(), `${JSON.stringify(all, null, 2)}\n`); };
/** Notes where a page stands and what it held; `none` for a project that has no place in Claude. */
export const put = (name, address, text = '') => save({ ...known(), [name]: { address, mark: mark(text), version: version() } });
/** Whether this chat may make the page: of two that start together the second leaves it to the first, for a quarter of an hour. */
export function claim(name, chat = process.env.CLAUDE_CODE_SESSION_ID ?? 'this') {
  const all = known(); const one = all[name];
  if (one?.address) return true;
  if (one?.by !== chat && Date.now() - one?.at < 15 * 60_000) return false;
  save({ ...all, [name]: { by: chat, at: Date.now() } });
  return true;
}

/** What is to be done about them, for a chat that starts in this project; '' where nothing is. A Claude project has its chats in the app alone. */
export function due(root) {
  if (!/desktop|remote|bridge/.test(process.env.CLAUDE_CODE_ENTRYPOINT ?? '') && !process.env.CLAUDE_CODE_BRIDGE_SESSION_ID) return '';
  const all = known();
  if (all['']?.address === 'none') return '';
  // From a work folder it is the same project.
  const its = project(root);
  const main = its && path.basename(its.store) === '.git' ? path.dirname(its.store) : root;
  const listed = projects().find(([, folder]) => key(path.resolve(folder)) === key(main))?.[0];
  const name = listed ?? path.basename(main);
  const old = [['', 'the one for all projects'], [name, 'the small one of this project']].filter(([one]) => all[one]?.address && all[one].address !== 'none' && all[one].version !== version());
  const said = [];
  const from = Object.values(its?.remotes ?? {}).map(address).filter(Boolean);
  const own = listed || from.every(isMine);
  if (!all[name]?.address) said.push(`This project has no page of the Board in Claude yet. Does this chat belong to a Claude project, and can it publish artifacts? Then ${own ? 'make it beside your work, once and without asking' : 'ask the person once, with what else you ask, whether its board may stand on their private page too, since it is not known as theirs; yes: make it'}${all['']?.address ? '' : ', after the one for all projects, which is missing too'}. Otherwise leave it`);
  if (old.length) said.push(`A release came since the Board's page in Claude was put up: bring ${old.map(([, what]) => what).join(' and ')} up to date`);
  return said.length ? `${said.join('. ')}: "The Board in Claude" in work/private-page.md.` : '';
}
