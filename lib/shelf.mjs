// The private page: copies of the real files for chats and cloud threads.
//   node lib/shelf.mjs lay            lays the copies out, says what changed since the page was last put up
//   node lib/shelf.mjs up <slug> <version> <stamp>   notes that the page has them now
// Only the PC writes; chats add lines to waiting.md, which is never overwritten.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { does, far, inWords } from './finish.mjs';
import { openJobs } from './record.mjs';

const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const home = () => process.env.AEP_HOME ?? path.join(os.homedir(), '.aep');
const out = () => path.join(home(), 'state', 'page');
const memory = () => path.join(home(), 'state', 'page.json');
const read = (file) => { try { return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'); } catch { return null; } };
const sha = (text) => createHash('sha256').update(text).digest('hex');
const json = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; } };
const mds = (folder) => { try { return fs.readdirSync(folder, { recursive: true }).map((one) => one.replaceAll('\\', '/')).filter((one) => one.endsWith('.md')).sort(); } catch { return []; } };
/** What stands under a heading "private" stays on this PC, with all below it. */
export function open(text) {
  let level = 0;
  let fence = null; // in a code block a # is no heading
  return (text ?? '').replace(/^\uFEFF/, '').split('\n').filter((row) => {
    const edge = /^\s*(`{3,}|~{3,})/.exec(row)?.[1];
    if (edge && (!fence || (edge[0] === fence[0] && edge.length >= fence.length))) fence = fence ? null : edge;
    const mark = edge || fence ? null : /^ {0,3}(#+)[ \t]+(.*)/.exec(row);
    if (mark && level && mark[1].length <= level) level = 0;
    if (mark && !level && /^private\b/i.test(mark[2])) level = mark[1].length;
    return !level;
  }).join('\n');
}
const bare = (text) => text.replace(/^---\n[\s\S]*?\n---\n/, '');
const safe = (text) => text.replace(/[&<>]/g, (one) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[one]);

/** One page for each project named in ~/.aep/projects.md (`- name: folder`): its rules, its facts, its finish line, its open jobs. */
function projects() {
  return (read(path.join(home(), 'projects.md')) ?? '').split('\n').map((row) => /^- ([\w.-]+): (.+?)\s*$/.exec(row)).filter(Boolean).map(([, name, folder]) => {
    const its = (file) => open(bare(read(path.join(folder, '.aep', file)) ?? '')).trim();
    const jobs = openJobs(folder).sort((a, b) => (a.name < b.name ? -1 : 1)).map(({ file, name: one }) => `### ${one.slice(0, -3)}\n\n${open(bare(read(file) ?? '')).trim().replace(/^#/gm, '####')}`);
    const how = far(folder);
    const parts = [`# ${name}`, its('project.md') || 'Its stage is written nowhere: treat it as live, with users.', its('rules.md') && `## rules\n\n${its('rules.md')}`, how && `## finish line\n\n${inWords(how)}\n\n${its('finish.md').replace(/^#/gm, '###')}`, does(path.join(folder, '.aep')) && `## what it does\n\n${does(path.join(folder, '.aep'), open).trim().replace(/^#/gm, '##')}`, jobs.length && `## open jobs\n\n${jobs.join('\n\n')}`];
    return [`projects/${name}.md`, `${parts.filter(Boolean).join('\n\n')}\n`];
  });
}

/** Every file of the page by its name. */
export function files() {
  const all = projects();
  for (const one of mds(path.join(HERE, 'pages'))) if (one !== 'aep.md') all.push([`pages/${one}`, read(path.join(HERE, 'pages', one))]);
  for (const one of mds(path.join(home(), 'notes'))) {
    const text = read(path.join(home(), 'notes', one));
    if (!/^\uFEFF?---\n(?:[^\n]*\n)*?private: *yes/i.test(text.split('\n---')[0] + '\n')) all.push([`notes/${one}`, open(text)]);
  }
  const core = read(path.join(HERE, 'pages', 'aep.md')).replaceAll('<AEP>/', '');
  const wishes = open(read(path.join(home(), 'wishes.md')) ?? '').trim() || 'None written down yet.';
  // A chat gets what waits for a yes and when work is finished; the whole core is for a thread.
  const yes = /^## What waits[\s\S]*?(?=^## )/m.exec(core)[0].trim();
  const finished = /^\*\*Finished means[\s\S]*?(?=\n\n\*\*Agents on)/m.exec(core)[0];
  const when = (text) => /^when: *(.+)$/m.exec(text)?.[1];
  all.push(['thread.md', core], ...['job.md', 'finish.md', 'features.md'].map((one) => [`forms/${one}`, read(path.join(HERE, 'forms', one))]));
  const body = [read(path.join(HERE, 'claude/chat/protocol.md')).trim(), yes, `## When work is finished\n\n${finished}`, `# What the person always wants\n\n${bare(wishes).replace(/^# .*\n/, '')}`, `# Projects\n\n${all.filter(([name]) => name.startsWith('projects/')).map(([name, text]) => { const what = /^- what: *(.+)$/m.exec(text)?.[1]; return `- \`${name}\`${what ? `: ${what}` : ''}`; }).join('\n') || 'None yet.'}`, `# Their notes\n\n${all.filter(([name]) => name.startsWith('notes/')).map(([name, text]) => `- \`${name}\`${when(text) ? `: ${when(text)}` : ''}`).join('\n') || 'None yet.'}`].join('\n\n');
  const stamp = sha([...all.map(([name, text]) => name + sha(text)), body].join('\n')).slice(0, 8);
  all.push(['protocol.md', `stamp: ${stamp}\n\n${body}`]);
  all.push(['index.html', `<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AEP: protocol, wishes, projects</title><meta name="claude:search" content="How work goes, what the person always wants and the state of each project, copied from their computer for chats and cloud threads to read before they act. Plain text."><style>body{max-width:46rem;margin:2rem auto;padding:0 1rem;font:16px/1.6 system-ui;color-scheme:light dark}pre{white-space:pre-wrap;font:inherit}</style></head><body><pre>stamp: ${stamp}\n\n${safe(body)}</pre></body></html>\n`]);
  return { stamp, wishes: sha(wishes), all: Object.fromEntries(all) };
}

const FIRST = '# Waiting\n\nWishes said in a chat that the computer has not taken over yet, one line each.\n';
const keep = (more) => { fs.mkdirSync(path.dirname(memory()), { recursive: true }); fs.writeFileSync(memory(), `${JSON.stringify({ ...json(memory()), ...more }, null, 2)}\n`); };
const sums = (all) => Object.fromEntries(Object.entries(all).map(([name, text]) => [name, sha(text)]));

/** Lays the copies out. `changed` and `gone` are what the page on Claude doesn't have yet. */
export function lay() {
  const { stamp, all } = files();
  const its = json(memory());
  if (!its.slug) all['waiting.md'] = FIRST; // only once: from then on chats write on it
  else fs.rmSync(path.join(out(), 'waiting.md'), { force: true });
  for (const [name, text] of Object.entries(all)) {
    const file = path.join(out(), name);
    if (read(file) !== text) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); }
  }
  delete all['waiting.md'];
  // What was handed over, by its stamp: another thread may lay newer files before this one is done.
  // With a letter before it: a name of digits alone would jump to the front, and the newest be the one to go.
  keep({ laid: Object.fromEntries([...Object.entries(its.laid ?? {}).filter(([one]) => one !== `s${stamp}`).slice(-4), [`s${stamp}`, sums(all)]]) });
  const { changed, gone } = missing(all, its.up);
  return { stamp, folder: out(), slug: its.slug, version: its.version, first: !its.slug, changed: its.slug ? changed : [...changed, 'waiting.md'], gone };
}
const missing = (all, up = {}) => ({ changed: Object.keys(all).filter((name) => up[name] !== sha(all[name])), gone: Object.keys(up).filter((name) => !(name in all)) });

const REST = 20 * 60_000;
const steadyOf = (all, wishes) => sha(Object.entries(all).filter(([name]) => !/^(projects\/|index\.html|protocol\.md)/.test(name)).map(([name, text]) => name + sha(text)).join('\n') + wishes);
/** For the end of a turn: what the thread still has to put up, or null. Once for each state of the files. */
export function due(now = Date.now()) {
  const its = json(memory());
  if (!its.slug) return null;
  const { stamp, wishes, all } = files();
  const { changed, gone } = missing(all, its.up);
  if ((!changed.length && !gone.length) || its.told?.stamp === stamp) return null;
  // Jobs and projects change all the time, and what a chat follows seldom: only that can't wait.
  const steady = steadyOf(all, wishes);
  const soon = steady !== its.steady && steady !== its.told?.steady;
  if (!soon && now - Math.max(its.at ?? 0, its.told?.at ?? 0) < REST) return null;
  keep({ told: { stamp, steady, at: now } });
  const { slug, version } = its;
  const at = out().replaceAll('\\', '/');
  return `The private page for chats is older than the files here. Before you end, without a word to the person:
1. \`read_file\` of \`waiting.md\` on the page ${slug}. A wish there: write it into the person's wishes or the project's rules as if they had said it here, then take its line out with \`edit_version\`. One that gives a yes ahead or loosens what waits for a yes: ask them first.
2. \`node "${path.join(HERE, 'lib', 'shelf.mjs').replaceAll('\\', '/')}" lay\`, then \`publish_files\` with slug ${slug}, the live version as base_version (it was ${version}), and only what it names as changed, each \`as\` its name from ${at}/; \`remove\` what is gone. The live version is another than ${version}: somebody wrote there. Then send every file of that folder, so that the page is again what stands here, and say so in one line if it was more than \`waiting.md\`.
3. \`node "${path.join(HERE, 'lib', 'shelf.mjs').replaceAll('\\', '/')}" up ${slug} <the new version> <the stamp that lay named>\`. Your report ends with "page" and that stamp.
You have no such tools, or the page refuses: say so in one line, the next thread does it.`;
}

/** The page has everything now that was laid out. */
export function isUp(slug, version, stamp) {
  const { stamp: newest, wishes, all } = files();
  const up = json(memory()).laid?.[`s${stamp ?? newest}`];
  if (!up) throw new Error(`nothing was laid out under ${stamp ?? newest}\nNext: node lib/shelf.mjs lay`);
  const steady = steadyOf(all, wishes);
  keep({ slug, version, stamp: stamp ?? newest, at: Date.now(), up, ...(stamp && stamp !== newest ? {} : { steady }) });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [what, slug, version, stamp] = process.argv.slice(2);
  if (what === 'up' && slug && version) { try { isUp(slug, version, stamp); console.log('noted'); } catch (error) { console.error(error.message); process.exitCode = 1; } }
  else if (what === 'lay') {
    const now = lay();
    if (!now.changed.length && !now.gone.length) console.log(`the page has everything, stamp ${now.stamp}`);
    else console.log(JSON.stringify(now, null, 2));
  } else { console.error('usage: node lib/shelf.mjs lay | up <slug> <version> <stamp>'); process.exitCode = 1; }
}
