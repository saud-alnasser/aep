// Which pages of the Board stand in Claude: the one for all projects, and the small one of each. Noted here, so that none is
// made twice and each follows a release. In ~/.aep/state/board/pages.json, by the project's name, '' for the one of all.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { home } from './places.mjs';
import { key } from './record.mjs';

const read = (file) => { try { return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'); } catch { return ''; } };
const file = () => path.join(home(), 'state/board/pages.json');
const version = () => read(path.join(import.meta.dirname, '../version.txt')).trim();
export const mark = (text) => createHash('sha256').update(text).digest('hex').slice(0, 16);

/** The person's projects that go out: `[name, folder]` for each `- name: folder` in ~/.aep/projects.md. */
export const projects = () => read(path.join(home(), 'projects.md')).split('\n').map((row) => /^- ([\w.-]+): (.+?)\s*$/.exec(row)).filter(Boolean).map(([, name, folder]) => [name, folder]);
export const known = () => { try { return JSON.parse(read(file())); } catch { return {}; } };
/** Notes where a page stands and what it held; `none` for a project that has no place in Claude. */
export function put(name, address, text = '') {
  const all = { ...known(), [name]: { address, mark: mark(text), version: version() } };
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  fs.writeFileSync(file(), `${JSON.stringify(all, null, 2)}\n`);
}

/** What is to be done about them, for a chat that starts in this project; '' where nothing is. A Claude project has its chats in the app alone. */
export function due(root) {
  if (!/desktop|remote|bridge/.test(process.env.CLAUDE_CODE_ENTRYPOINT ?? '') && !process.env.CLAUDE_CODE_BRIDGE_SESSION_ID) return '';
  const all = known();
  if (all['']?.address === 'none') return '';
  const name = projects().find(([, folder]) => key(path.resolve(folder)) === key(root))?.[0] ?? path.basename(root);
  const old = [['', 'the one for all projects'], [name, 'the small one of this project']].filter(([one]) => all[one] && all[one].address !== 'none' && all[one].version !== version());
  const said = [];
  if (!all[name]) said.push(`This project has no page of the Board in Claude yet. Does this chat belong to a Claude project, and can it publish artifacts? Then make it beside your work, once and without asking${all[''] ? '' : ', after the one for all projects, which is missing too'}. Otherwise leave it`);
  if (old.length) said.push(`A release came since the Board's page in Claude was put up: bring ${old.map(([, what]) => what).join(' and ')} up to date`);
  return said.length ? `${said.join('. ')}: "The Board in Claude" in work/private-page.md.` : '';
}
