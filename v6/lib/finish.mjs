// How far a project is, worked out from the pages that say it; no count is ever written down.
//   node finish.mjs [<folder>]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { address, project } from './git.mjs';
import { home } from './places.mjs';

const read = (file) => { try { return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'); } catch { return null; } };
/** Where the person's own pages about someone else's project stand. */
export function outside(root) {
  const its = Object.values(project(root)?.remotes ?? {}).map(address).filter(Boolean);
  const names = new Set([path.basename(root), ...its.flatMap(({ owner, name }) => [name, `${owner}-${name}`, `${owner}/${name}`])].map((one) => one.toLowerCase()));
  return [...names].map((name) => path.join(home(), 'outside', name));
}

/** The entries under each heading, a broken line put together again. What is in <…> is the form's own. */
function parts(text) {
  const all = {};
  let its = all[''] = [];
  for (const row of text.replace(/```[\s\S]*?```|<!--[\s\S]*?-->/g, '').split('\n')) {
    const head = /^## +(.+?)\s*$/.exec(row)?.[1];
    if (head) its = all[head.toLowerCase()] ??= [];
    else if (/^[-*] +\S/.test(row)) its.push(row.replace(/^[-*] +/, ''));
    else if (/^\s+\S/.test(row) && its.length) its[its.length - 1] += ` ${row.trim()}`;
  }
  return Object.fromEntries(Object.entries(all).map(([name, list]) => [name, list.filter((one) => !/^(\[.\] *)?(\*\*)?</.test(one))]));
}

/** The pages of the areas and the one of the iterations as one text: a heading for each area, its lines, how well, and `## iterations`. */
export function gather(areas, iterations) {
  const own = (text) => text.replace(/^\uFEFF?---\n[\s\S]*?\n---\n/, '').replace(/^<[\s\S]*?>$/gm, '');
  return [...areas.map((text) => own(text).replace(/^# +/m, '## ')), ...(iterations === null ? [] : [`## iterations\n${own(iterations).replace(/^# .*$/m, '')}`])].join('\n');
}
/** What the product does, from `features/*.md` and `iterations.md` in this folder; null where there are none. */
export function does(folder) {
  let names = [];
  try { names = fs.readdirSync(path.join(folder, 'features')).filter((one) => one.endsWith('.md')).sort(); } catch { /* none yet */ }
  const iterations = read(path.join(folder, 'iterations.md'));
  return names.length || iterations !== null ? gather(names.map((one) => read(path.join(folder, 'features', one)) ?? ''), iterations) : null;
}

/** Why a proof doesn't stand, or null. Whether its test passes only a run can say. */
function lacks(line, root) {
  const shown = /\bShown: *(.+?)(?=\. (?:Broken|Added|Changes|Found, not agreed):|$)/i.exec(line)?.[1];
  if (!shown) return 'nothing shows it';
  const gone = [...shown.matchAll(/`([^`]+)`/g)].map(([, one]) => one.split(/[\s:#]/)[0]).find((one) => /^[\w@.()[\]/\\-]+\.\w+$/.test(one) && !fs.existsSync(path.join(root, one)));
  return gone ? `${gone} is gone` : null;
}
/** A line's few words in bold and the sentence after them; one without bold is all title. */
export function named(line) {
  const its = line.replace(/^\[.\] */, '').split(/\.? (?:Shown|Added|Changes|Broken|Found, not agreed):/)[0];
  const [, title, text] = /^\*\*(.+?)\*\*[:.]? *(.*)$/.exec(its) ?? [null, its, ''];
  return { title: title.replace(/[:.]$/, ''), text };
}
const short = (line) => { const { title } = named(line); return title.length > 90 ? `${title.slice(0, 88)}…` : title; };

const counted = (its) => Object.entries(its).filter(([name]) => !/^(|iterations|how well)$/.test(name)).flatMap(([, all]) => all);
/** The features on one area's page. */
export const features = (text) => counted(parts(gather([text], null)));

/** What the pages in `folder` say about the project in `root`; null where there are none. */
export function far(root, folder = path.join(root, '.aep')) {
  const [finish, list] = [read(path.join(folder, 'finish.md')), does(folder)];
  if (finish === null && list === null) return null;
  const at = parts(finish ?? '');
  const its = parts(list ?? '');
  const of = (name) => {
    const all = (at[name] ?? []).filter((one) => /^\[[ xX]\]/.test(one));
    const ticked = all.filter((one) => /^\[x\]/i.test(one));
    const unknown = ticked.filter((one) => lacks(one, root));
    return { all, unknown, done: ticked.length - unknown.length };
  };
  const features = counted(its);
  const held = [...features, ...its['how well'] ?? []].filter((one) => !/\bProposed\.?$/.test(one));
  const lines = [...at.must ?? [], ...at.may ?? []];
  return {
    title: /^# +(.+?)\s*$/m.exec(finish ?? '')?.[1],
    becomes: (at[''] ?? []).map((one) => /^becomes: *(.+)$/i.exec(one)?.[1]).find((one) => one && !one.startsWith('<')),
    agreed: (at[''] ?? []).map((one) => /^agreed: *(.+)$/i.exec(one)?.[1]).find(Boolean),
    must: of('must'), may: of('may'),
    broken: [...lines, ...held].filter((one) => /\bBroken:/.test(one)),
    open: lines.filter((one) => /^\[ \]/.test(one)),
    next: (at.next ?? []).length, someday: (at.someday ?? []).length,
    features, loose: held.filter((one) => lacks(one, root)),
  };
}

/** Each finish line that counts here: the person's own part outside the project, and the project's. */
export const all = (root) => [...outside(root), path.join(root, '.aep')].map((folder) => ({ folder, its: far(root, folder) })).filter(({ its }) => its);

/** The same in a line or two, for the start of a chat. */
export function inWords(its) {
  const { must, may } = its;
  const count = ({ all, done }) => `${done} of ${all.length}`;
  const said = [];
  if (its.title) {
    const agreed = /^\d{4}-/.test(its.agreed ?? '');
    const then = Number(/(\d+) lines?\b/.exec(its.agreed ?? '')?.[1]);
    const now = must.all.length + may.all.length;
    const unknown = must.unknown.length + may.unknown.length;
    said.push(`${its.title}. ${its.becomes ? `Becomes ${its.becomes}. ` : ''}${agreed ? `Agreed ${its.agreed.slice(0, 10)}${then && then !== now ? ` with ${then} lines, now ${now}` : ''}` : 'A draft: the person has not agreed to it yet'}. Done: ${count(must)} that must${may.all.length ? `, ${count(may)} that may` : ''}${unknown ? `; ${unknown} ticked but not known` : ''}${its.broken.length ? `; ${its.broken.length} in repair` : ''}. Waiting: ${its.next} for the next iteration, ${its.someday} for someday.`);
  }
  if (its.features.length) said.push(`Accepted before: ${its.features.length} feature${its.features.length === 1 ? '' : 's'}${its.loose.length ? `, ${its.loose.length} not known` : ''}.`);
  return said.join(' ');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const from = path.resolve(process.argv[2] ?? '.');
  const root = project(from)?.root ?? from;
  const found = all(root);
  const list = (name, lines, more = () => '') => (lines.length ? `\n${name}:\n${lines.map((one) => `- ${short(one)}${more(one)}`).join('\n')}` : '');
  for (const { folder, its } of found) console.log(`${folder.replaceAll('\\', '/')}\n${inWords(its)}${list('In repair', its.broken)}${list('Not known', [...its.must.unknown, ...its.may.unknown, ...its.loose], (one) => ` (${lacks(one, root)})`)}${list('Open', its.open)}`);
  if (!found.length) { console.error(`${from} has no finish line yet.`); process.exitCode = 1; }
}
