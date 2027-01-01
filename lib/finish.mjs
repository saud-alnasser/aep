// How far a project is, worked out from the pages that say it; no count is ever written down.
//   node finish.mjs [<folder>]                      how far it is
//   node finish.mjs [<folder>] --features [<area>]  each feature with its page, a line each
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { address, ask, project } from './git.mjs';
import { home } from './places.mjs';

const read = (file) => { try { return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'); } catch { return null; } };
/** Where the person's own pages about someone else's project stand. */
export function outside(root) {
  const its = Object.values(project(root)?.remotes ?? {}).map(address).filter(Boolean);
  const names = new Set([path.basename(root), ...its.flatMap(({ owner, name }) => [name, `${owner}-${name}`, `${owner}/${name}`])].map((one) => one.toLowerCase()));
  return [...names].map((name) => path.join(home(), 'outside', name));
}

/** A page of the project in `.aep/`; where it has none, the person's own of that name in `~/.aep/outside/`. */
export const own = (root, name) => [path.join(root, '.aep'), ...fs.existsSync(path.join(root, '.aep')) ? [] : outside(root)].map((folder) => path.join(folder, name)).find((file) => fs.existsSync(file)) ?? null;

/** The entries under each heading, a broken line put together again. What is in <…> is the form's own. */
export function parts(text) {
  const all = Object.create(null);
  let its = all[''] = [];
  for (const row of text.replace(/```[\s\S]*?```|<!--[\s\S]*?-->/g, '').split('\n')) {
    const head = /^## +(.+?)\s*$/.exec(row)?.[1];
    if (head) its = all[head.toLowerCase()] ??= [];
    else if (/^[-*] +\S/.test(row)) its.push(row.replace(/^[-*] +/, ''));
    else if (/^\s+\S/.test(row) && its.length) its[its.length - 1] += ` ${row.trim()}`;
  }
  return Object.fromEntries(Object.entries(all).map(([name, list]) => [name, list.filter((one) => !/^(\[.\] *)?(\*\*)?</.test(one))]));
}

const MARK = /^(Found, not agreed|Broken|Added|Changes|Proposed|Not shown)\b/;
/** What a line says was seen, and what it says nobody has checked. */
const ENDS = '(?=\\. (?:Broken|Added|Changes|Not shown|Found, not agreed):|$)';
const seen = (line) => new RegExp(`(?<!\\bNot )\\bShown: *(.+?)${ENDS}`, 'i').exec(line)?.[1] ?? null;
const unseen = (line) => new RegExp(`\\bNot shown: *(.+?)${ENDS}`, 'i').exec(line)?.[1] ?? null;
/** The area a page lies in, `how-well/fast.md` is "How well"; null right in `features/`. */
const areaOf = (name) => { const its = /^([^/]+)\//.exec(name)?.[1].replaceAll('-', ' '); return its ? its[0].toUpperCase() + its.slice(1) : null; };
/** One feature's page as a line: `{ area, title, line }`; null where it is only the form. */
function feature(name, text) {
  const [, head = '', body = ''] = /^\uFEFF?(?:---\n([\s\S]*?)\n---\n)?([\s\S]*)$/.exec(text.replace(/\r\n/g, '\n'));
  const says = (name) => { const its = new RegExp(`^${name}: *(.+?)\\s*$`, 'mi').exec(head)?.[1]; return its && !its.startsWith('<') ? its.replace(/\.$/, '') : null; };
  const title = /^# +(.+?)\s*$/m.exec(body)?.[1];
  if (!title || title.startsWith('<')) return null;
  const rows = [];
  // What stands under a further heading is for who opens the page.
  for (const row of body.replace(/^# .*$/m, '').split(/^## /m)[0].replace(/```[\s\S]*?```|<!--[\s\S]*?-->|^<[\s\S]*?>$/gm, '').split('\n')) {
    const its = row.replace(/^[-*] +/, '').trim();
    if (!its || !rows.at(-1) || MARK.test(its)) rows.push(its);
    else rows[rows.length - 1] += ` ${its}`;
  }
  const said = rows.filter((row) => row && !MARK.test(row)).join(' ');
  const bits = [`**${title.replace(/\.$/, '')}**${said && `: ${said}`}`, says('iteration'), says('proof') && `Shown: ${says('proof')}`, ...rows.filter((row) => MARK.test(row))];
  // One without a folder may say its area in a line.
  return { area: areaOf(name) ?? says('area') ?? 'Other', title, line: bits.filter(Boolean).map((one) => one.replace(/\.$/, '')).join('. ') };
}
/** All features, `[[name, text], …]`, and iterations as one text: a heading for each area with a line for each feature, then `## iterations`. */
export function gather(pages, iterations = null) {
  const areas = new Map();
  for (const its of pages.map(([name, text]) => feature(name, text)).filter(Boolean)) areas.set(its.area, [...areas.get(its.area) ?? [], `- ${its.line}`]);
  return [...[...areas].map(([name, lines]) => `## ${name}\n${lines.join('\n')}`), ...(iterations === null ? [] : [`## iterations\n${iterations.replace(/^# .*$/m, '')}`])].join('\n\n');
}
const inside = (folder) => { try { return fs.readdirSync(folder, { withFileTypes: true }); } catch { return []; } };
/** The pages in `features/` and in its areas, one folder deep: `selling/pay.md`. */
export const pages = (folder) => inside(path.join(folder, 'features')).flatMap((one) => (one.isDirectory() ? inside(path.join(folder, 'features', one.name)).map(({ name }) => `${one.name}/${name}`) : [one.name])).filter((one) => one.endsWith('.md')).sort();
/** What the product does, from `features/` and `iterations.md` in this folder; null where there are none. */
export function does(folder, clean = (text) => text) {
  const names = pages(folder);
  const iterations = read(path.join(folder, 'iterations.md'));
  return names.length || iterations !== null ? gather(names.map((one) => [one, clean(read(path.join(folder, 'features', one)) ?? '')]), iterations === null ? null : clean(iterations)) : null;
}
/** A list of before 6.3, which nothing reads any more. */
const EARLY = 'an early list, `features.md`, is read by nothing any more: each of its lines becomes a page in `features/`, its iterations go to `iterations.md`, as work/half-built.md says';
export const early = (folder) => (fs.existsSync(path.join(folder, 'features.md')) ? EARLY : null);

/** Whether a test of this name stands in a file. Names may be written with what only a run fills in. */
function holds(file, name) {
  const plain = (text) => text.replace(/\\(['"`\\])/g, '$1').replace(/\s+/g, ' ').toLowerCase();
  const text = plain(read(file) ?? '');
  return plain(name).split(/ [>›] /).map((one) => one.trim()).every((one) => text.includes(one) || [...text.matchAll(/`([^`\n]*\$\{[^`\n]*)`/g)].some(([, its]) => {
    const fixed = its.split(/\$\{[^}]*\}/);
    let at = 0;
    return fixed.join('').trim().length > 3 && fixed.every((part) => { const to = one.indexOf(part, at); at = to + part.length; return to >= 0; });
  }));
}

/** Why a proof doesn't stand, or null. Whether its test passes only a run can say. */
export function lacks(line, root) {
  const shown = seen(line);
  if (!shown || /^[`*_]*(none|nothing|no|nobody|not (yet|shown|known|tried|tested|checked)|(could|can|was|were)(n't| not) (yet )?(be )?(tried|tested|checked|shown|run)|unknown|missing|open|todo|tbd|n\/a|[-–?.]+)[`*_]*(?=$|[.,;:(]| yet| so far| (has |have )?(tried|tested|checked|looked|saw|seen|knows)\b)/i.test(shown)) return 'nothing shows it';
  // Each name of a file in it, also inside a command. An address, a version or a tag is none.
  const words = [...shown.matchAll(/`([^`]+)`/g)].flatMap(([, one]) => one.replace(/"[^"]*"|'[^']*'/g, ' ').split(/\s+/)).map((one) => one.split(/[:#]/)[0]).filter(Boolean);
  const isFile = (one) => /^[\w@.()[\]/\\-]+\.[a-z]\w*$/i.test(one) && (/[/\\]/.test(one) ? !/^[\w-]+(\.[\w-]+)+[/\\]/.test(one) : /\.([cm]?[jt]sx?|py|rs|go|java|kts?|rb|php|cs|fs|swift|dart|lua|exs?|scala|sh|ps1|bats|sql|html?|md|ya?ml|json|toml|png|jpe?g|gif|webp|svg|mp4|pdf|txt)$/i.test(one));
  // A command can run in a folder that it names, `cd web && …`, or in one that only its tool knows, `--filter web`: that one isn't judged.
  const moved = [...shown.matchAll(/(?<![\w-])(?:cd|--prefix|--filter|-F|-C|--cwd|--dir|-w|--workspace|--project|--manifest-path|--package|-p)[\s=]+["']?([^\s"'`;&]+)/g)].map(([, one]) => one);
  const isFolder = (one) => fs.statSync(path.join(root, one), { throwIfNoEntry: false })?.isDirectory();
  const gone = words.find((one) => isFile(one) && !['', ...moved.filter(isFolder)].some((base) => fs.existsSync(path.join(root, base, one))) && moved.every(isFolder));
  if (gone) return `${gone} is gone`;
  // `test/pay.mjs "both tills"`, or `test_pay.py::test_tills`: a name that the file doesn't hold shows nothing.
  for (const [, one] of shown.matchAll(/`([^`]+)`/g)) {
    // After a command it would be one of its own words.
    const [, file, quoted, tick, word] = /^([^\s"'`:]+\.\w+)(?: +(?:"([^"]+)"|'(.+)')|::([\w:]+))$/.exec(one) ?? [];
    if (!file) continue;
    const name = quoted ?? tick ?? word;
    if (isFile(file) && fs.existsSync(path.join(root, file)) && !(word ? word.split('::') : [name]).every((its) => holds(path.join(root, file), its))) return `the test "${name}" in ${file} is gone`;
  }
  const open = unseen(line);
  return open && !/^(none|nothing)\b/i.test(open) ? `not shown: ${open}` : null;
}
/**
 * Why a proof that was written or touched just now is none yet, or null. One that only points at a test, or has no day, says nothing that
 * somebody could doubt and see again. Older ones stand as they are until their feature is worked on.
 */
export function vague(line) {
  const shown = seen(line);
  if (!shown) return null;
  if (!/\p{L}{2}/u.test(shown.replace(/`[^`]*`/g, ' ').replace(/\b(and|see|in|test|tests)\b/gi, ' '))) return 'its proof only names a file: say what was run or tried, what came out, and the day';
  if (/^[^\p{L}]*(all |the |its |\d+ )*(tests?|checks?|suite)( all)? (pass(ed|es)?|ran|are green|is green|ok)( (on|in|at|with|here|locally)\b[^,;:]*)?[^\p{L}]*$/iu.test(shown.replace(/`[^`]*`/g, ' '))) return 'that tests passed says nothing of what came out: say it for each thing the page promises';
  return /\b\d{4}-\d\d-\d\d\b/.test(shown) ? null : 'its proof has no day';
}
/** A line's few words in bold and the sentence after them; one without bold is all title. */
export function named(line) {
  const its = line.replace(/^\[.\] */, '').split(/\.? (?:Shown|Not shown|Added|Changes|Broken|Found, not agreed):/)[0];
  const [, title, text] = /^\*\*(.+?)\*\*[:.]? *(.*)$/.exec(its) ?? [null, its, ''];
  return { title: title.replace(/[:.]$/, ''), text };
}
const short = (line) => { const { title } = named(line); return title.length > 90 ? `${title.slice(0, 88)}…` : title; };

/** What the pages in `folder` say about the project in `root`; null where there are none. */
export const far = (root, folder = path.join(root, '.aep')) => counted(root, read(path.join(folder, 'finish.md')), does(folder));
/** The same from their text. */
export function counted(root, finish, list) {
  if (finish === null && list === null) return null;
  const at = parts(finish ?? '');
  const its = parts(list ?? '');
  const of = (name) => {
    const all = (at[name] ?? []).filter((one) => /^\[[ xX]\]/.test(one));
    const ticked = all.filter((one) => /^\[x\]/i.test(one));
    const unknown = ticked.filter((one) => lacks(one, root));
    return { all, unknown, done: ticked.length - unknown.length };
  };
  const areas = Object.entries(its).filter(([name]) => !/^(|iterations|how well)$/.test(name));
  const features = areas.flatMap(([, all]) => all);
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
    features, lines: [...lines, ...at.next ?? [], ...at.someday ?? []], held, areas: areas.map(([name, all]) => [name, all.length]), loose: held.filter((one) => lacks(one, root)),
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
  const areas = its.areas.length > 1 ? ` (${its.areas.slice(0, 20).map(([name, n]) => `${name} ${n}`).join(', ')}${its.areas.length > 20 ? ', …' : ''})` : '';
  if (its.features.length) said.push(`Accepted before: ${its.features.length} feature${its.features.length === 1 ? '' : 's'}${areas}${its.loose.length ? `, ${its.loose.length} not known` : ''}.`);
  return said.join(' ');
}

/**
 * What this branch would lose without a word, held against where it left main: a line that was done and has no page now, a
 * page that was deleted though no line takes its feature out, a proof whose test is gone. And what it changed and didn't prove anew. It is said and stops nothing.
 */
export function slips(root) {
  const folder = path.join(root, '.aep');
  const its = far(root);
  const main = ['refs/remotes/origin/HEAD', 'refs/heads/main', 'refs/heads/master', 'refs/heads/trunk'].find((ref) => ask(root, 'rev-parse', '--verify', '-q', ref) !== null);
  const base = main && ask(root, 'merge-base', main, 'HEAD')?.trim();
  const show = (name) => ask(root, 'show', `${base}:${name}`)?.replace(/\r\n/g, '\n') ?? '';
  const old = base ? (ask(root, '-c', 'core.quotepath=off', 'ls-tree', '-r', '--name-only', base, '.aep/features/') ?? '').split('\n').filter((one) => one.endsWith('.md')).map((one) => one.slice('.aep/features/'.length)).filter((one) => one.split('/').length < 3) : [];
  const list = base && ask(root, 'cat-file', '-e', `${base}:.aep/features.md`) !== null && !early(folder) && !pages(folder).length ? ['.aep/features.md is deleted, and no page in .aep/features/ has what it said'] : [];
  if (!its && !old.length) return list;
  const same = (text) => text.toLowerCase().replace(/[`*]/g, '').replace(/[.:]$/, '').trim();
  const gone = (its?.loose ?? []).map((one) => [one, lacks(one, root)]).filter(([, why]) => / is gone$/.test(why)).map(([one, why]) => `"${short(one)}" has lost its proof: ${why}`);
  if (!base) return gone;
  const lines = its?.lines ?? [];
  const was = new Map(old.map((one) => [one, show(`.aep/features/${one}`)]));
  const first = parts(show('.aep/finish.md'));
  const wasLine = new Set([...first.must ?? [], ...first.may ?? []]);
  const body = (text) => text.replace(/^---\n[\s\S]*?\n---\n/, '');
  const weak = [
    ...pages(folder).flatMap((name) => {
      const text = read(path.join(folder, 'features', name)) ?? ''; const one = feature(name, text); const before = was.get(name);
      // One that only moved into another area is the same page.
      if (!one || [...was.values()].includes(text)) return [];
      const stale = before && body(before) !== body(text) && seen(one.line) && seen(one.line) === seen(feature(name, before)?.line ?? '');
      const why = vague(one.line) ?? (stale ? 'it says something else now, and its proof is from before' : null);
      return why ? [`"${one.title}": ${why}`] : [];
    }),
    ...lines.filter((one) => /^\[x\]/i.test(one) && !wasLine.has(one)).flatMap((one) => { const why = vague(one); return why ? [`"${short(one)}": ${why}`] : []; }),
  ];
  const known = new Set([...lines, ...its?.held ?? []].map((one) => same(named(one).title)));
  const before = parts(show('.aep/finish.md'));
  const done = [...before.must ?? [], ...before.may ?? []].filter((one) => /^\[x\]/i.test(one) && !/\bChanges:/.test(one)).map((one) => named(one).title).filter((one) => !known.has(same(one)));
  // One that was moved into another area is known by its title.
  const there = new Set(pages(folder));
  const asked = [...lines, ...before.must ?? [], ...before.may ?? []].map(same);
  const left = old.filter((one) => !there.has(one)).map((one) => [`.aep/features/${one}`, feature(one, show(`.aep/features/${one}`))?.title]).filter(([, title]) => title && !known.has(same(title)) && !asked.some((one) => one.includes(same(title))));
  return [...list, ...done.map((one) => `"${one}" was done, and now no line and no page of a feature has it`), ...left.map(([one, title]) => `${one} is deleted, and no line of finish.md says "Changes: ${title}"`), ...gone, ...weak];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const from = path.resolve(process.argv[2]?.startsWith('--') ? '.' : process.argv[2] ?? '.');
  const wanted = process.argv.indexOf('--features');
  const root = project(from)?.root ?? from;
  const found = all(root);
  const list = (name, lines, more = () => '') => (lines.length ? `\n${name}:\n${lines.map((one) => (more ? `- ${short(one)}${more(one)}` : `- ${one}`)).join('\n')}` : '');
  if (wanted > 0) {
    // By its folder's name or in words.
    const plain = (name) => name.replaceAll('-', ' ').toLowerCase();
    const area = plain(process.argv.slice(wanted + 1).join(' '));
    let told = 0;
    for (const { folder } of found) for (const name of pages(folder)) {
      const one = feature(name, read(path.join(folder, 'features', name)) ?? '');
      const why = one && !/\bProposed$/.test(one.line) && lacks(one.line, root);
      if (one && (!area || plain(one.area) === area)) { told += 1; console.log(`- ${path.join(folder, 'features', name).replaceAll('\\', '/')}: ${one.title} (${one.area})${why ? `, not known: ${why}` : ''}`); }
    }
    if (found.length && !told) console.log(area ? `No feature stands in "${area}". Its areas: ${[...new Set(found.flatMap(({ its }) => its.areas.map(([name]) => name)))].join(', ') || 'none yet'}.` : 'No feature has a page yet.');
  } else for (const { folder, its } of found) console.log(`${folder.replaceAll('\\', '/')}\n${inWords(its)}${list('In repair', its.broken)}${list('Not known', [...its.must.unknown, ...its.may.unknown, ...its.loose], (one) => ` (${lacks(one, root)})`)}${list('Open', its.open)}${list('Before it goes in', folder === path.join(root, '.aep') ? slips(root) : [], null)}`);
  const old = early(path.join(root, '.aep'));
  if (old) console.log(`In .aep/ ${old}.`);
  if (!found.length && !old) { console.error(`${from} has no finish line yet.`); process.exitCode = 1; }
}
