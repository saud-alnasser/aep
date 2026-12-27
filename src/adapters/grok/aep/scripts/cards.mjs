// What a Claude project's own conversation is given of AEP, since it cannot read
// this computer: its instructions, and its cards on each project, each release of AEP, and the settings.
//
//   instructionsFor(where)     the project's instructions, filled in, `{ stamp, text }`
//   stampIn(said, where)       the stamp of this folder's instructions as a project has them saved: '' with
//                              none, null where they are not this folder's
//   cardsOf(where)             today's cards, `[{ name, stamp, text }]`: this project's, its release's, the settings'
//   makerOf(where)             whose scripts make them, where that is another copy of AEP
//   writeCards(where, cards)   writes them to the scratch, `<name>.md` each, and says where
//   namedIn(words, card)       the stamps a text names for that card
//
// The words are `project.template`'s; what fills them is read each time from
// AEP's own pages, the project's files and the human's settings, so a card is
// never written by hand. Its stamp changes when what it says does.

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { forgePages, threadModels } from './aep.mjs';
import { LOCAL_SETTINGS_FILE, SETTINGS_FILE, SKILLS, aepHome, homeSettings, isLocalFile, readArtifact, rosterDefaults, usualWord } from './contract.mjs';
import { launchText, openingOf } from './runs.mjs';

/** The settings card's name, which is also how AEP knows instructions that speak of cards. */
export const SETTINGS_CARD = 'aep-settings';
/** What a project's card may hold, in characters: the conversation reads it whole. */
const CARD_MAX = 40000;
/** What the dated preferences of one card may hold. */
const PREFERENCES_MAX = 6000;
/** How much of a section stands for it where a page does not stand whole. */
const OPENING_MAX = 280;
/** And how much of one point in its lists. */
const POINT_MAX = 200;

const slashed = (dir) => dir.replace(/\\/g, '/');
export const aepOf = (where) => path.join(where.main, ...where.aepRel.split('/'));
const ownFolder = (where) => path.join(aepOf(where), 'scratch', 'cards');
/** Where cards are written: `AEP_CARDS_TO` where another folder asks for this one's, so that nothing is written here. */
const cardFolder = (where) => process.env.AEP_CARDS_TO || ownFolder(where);
const shipped = (...parts) => path.join(path.dirname(fileURLToPath(import.meta.url)), '..', ...parts);
const textOf = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n') : '');
const bodyOf = (file) => (fs.existsSync(file) ? readArtifact(file).body.replace(/\r\n/g, '\n') : '');

/** One text of the project template, with nothing where a value is empty. */
const filled = (fence, values) => launchText(fence, values, 'project').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
/** A part with a list in it, or '' where the list is empty. */
const listed = (fence, lines) => (lines ? filled(fence, { lines }) : '');

export function instructionsFor(where) {
  const values = { project: path.basename(where.main), main: slashed(where.main), about: openingOf(textOf(path.join(where.main, 'AGENTS.md'))) };
  const { stamp, text } = stamped('instructions', (own) => filled('instructions', { ...values, stamp: own }));
  return { stamp, text: text.trimEnd() };
}

/** Read just before the sentence that names the folder: a project may keep the parts of two, and may have set the line in its own type. */
export function stampIn(said, where) {
  const at = said.indexOf(`in ${slashed(where.main)}, and all its work`);
  return at < 0 ? null : [...said.slice(0, at).matchAll(/\bstamp ([0-9a-f]{6})\b/g)].at(-1)?.[1] ?? '';
}

const skillLines = () => SKILLS.filter((name) => name !== 'install').flatMap((name) => {
  const said = /^# (\/aep:.+)$/m.exec(textOf(shipped('skills', `${name}.md`)))?.[1].trim();
  return said ? [`- ${said}`] : [];
}).join('\n');

/** Models as lines, one for each model and level, among what a Claude thread can run; '' with no roster. `where`: as that project's own settings change them. */
const modelLines = (where = null) => threadModels('anthropic', where).map(({ model, level, kinds }) => `- ${model} at ${level} effort: ${kinds.join('; ')}`).join('\n');

/** The dated preferences of settings files, one a line, without the words quoted after them; the later file comes last, and the first give way where they are too many. */
function preferencesOf(files) {
  const lines = files.flatMap((file) => (bodyOf(file).match(/^[-*] \d{4}-\d\d-\d\d: .+(?:\n[ \t]+\S.*)*/gm) ?? [])
    .map((item) => `- ${item.slice(2).replace(/\s+/g, ' ').replace(/([.!?)]) "[^"]*"$/, '$1').trim()}`));
  let [size, from] = [0, lines.length];
  while (from > 0 && size + lines[from - 1].length < PREFERENCES_MAX) {
    from -= 1;
    size += lines[from].length + 1;
  }
  return [...(from ? [`- ${from} more, which a thread reads in the settings`] : []), ...lines.slice(from)].join('\n');
}

/** A page as text for somebody who cannot follow its links or see its comments. */
const plain = (body) => body.replace(/<!--[\s\S]*?-->/g, '').replace(/\[\[([\w.-]+\/[\w./#-]+)\]\]/g, '$1').trim();

/** A page's lines, each with whether it stands inside a code block. */
function linesOf(body) {
  let fence = '';
  return body.split('\n').map((line) => {
    const mark = /^\s*(`{3,}(?!.*`)|~{3,})/.exec(line)?.[1] ?? '';
    const inside = Boolean(fence || mark);
    if (!fence) fence = mark;
    else if (mark.startsWith(fence)) fence = '';
    return { line, inside };
  });
}

/** One section of a shipped page, without its heading. */
function sectionOf(page, heading) {
  const lines = linesOf(plain(bodyOf(shipped(...page.split('/')))));
  const from = lines.findIndex(({ line, inside }) => !inside && line === `## ${heading}`);
  const end = lines.findIndex(({ line, inside }, at) => at > from && !inside && /^## /.test(line));
  return from < 0 ? '' : lines.slice(from + 1, end < 0 ? lines.length : end).map(({ line }) => line).join('\n').trim();
}
const tableIn = (text) => (text.match(/^\|.*$/gm) ?? []).join('\n');
const fenceIn = (text) => /```\w*\n[\s\S]*?\n```/.exec(text)?.[0] ?? '';

/** The first sentences of some words, as many as fit. */
function cutTo(words, most) {
  if (words.length <= most) return words;
  const cut = words.slice(0, most);
  const sentence = Math.max(...['. ', '? ', '! ', '.* ', '.** '].map((stop) => { const at = cut.lastIndexOf(stop); return at < 0 ? 0 : at + stop.length - 1; }));
  return sentence > 60 ? cut.slice(0, sentence) : `${cut.slice(0, cut.lastIndexOf(' '))} …`;
}

/** A section as its blocks, without its code: `[{ kind: 'table' | 'list' | 'words', items }]`, a list's items and a table's lines each one item. */
function blocksOf(lines) {
  const blocks = [];
  let open = null;
  for (const { line, inside } of lines) {
    const text = line.trim();
    if (inside || !text) {
      // A list goes on after an empty line; the rest does not.
      if (inside || open?.kind !== 'list') open = null;
      continue;
    }
    const item = /^(?:[-*+]|\d+\.) /.test(text);
    const kind = text.startsWith('|') ? 'table' : item || (open?.kind === 'list' && /^\s/.test(line)) ? 'list' : 'words';
    if (open?.kind !== kind) blocks.push(open = { kind, items: [] });
    if (kind === 'table' || item || !open.items.length) open.items.push(kind === 'list' ? text.replace(/^(?:[-*+]|\d+\.) /, '') : text);
    else open.items[open.items.length - 1] += ` ${text}`;
  }
  return blocks;
}

/** How a section opens, in one line: its first sentences, its first points, or the names of a table's columns. */
function openingWords(lines) {
  const first = blocksOf(lines)[0];
  if (!first) return '';
  if (first.kind === 'table') return `(a table: ${first.items[0].split('|').map((cell) => cell.trim()).filter(Boolean).join(', ')})`;
  return cutTo(first.items.join(' '), OPENING_MAX);
}

/** What a section demands: how it opens, its tables, and how each point of its lists opens. Its reasoning and its code are left to the page. */
function digestOf(lines) {
  return blocksOf(lines).flatMap(({ kind, items }, at) => {
    if (kind === 'table') return [items.join('\n')];
    if (kind === 'list') return [items.map((item) => `- ${cutTo(item, POINT_MAX)}`).join('\n')];
    return at === 0 ? [cutTo(items.join(' '), OPENING_MAX)] : [];
  }).join('\n\n');
}

/** A page's sections as deep as `most`, each by how it opens; one with deeper sections names those. */
function openingsOf(lines, most) {
  const level = ({ line, inside }) => (inside ? 0 : /^(#{2,6}) /.exec(line)?.[1].length ?? 0);
  const heads = lines.flatMap((item, at) => (level(item) ? [at] : []));
  const name = (at) => lines[at].line.replace(/^#+ /, '').trim();
  const top = openingWords(lines.slice(0, heads[0] ?? lines.length));
  const list = heads.filter((at) => level(lines[at]) <= most).map((at) => {
    const rest = heads.filter((other) => other > at);
    const words = openingWords(lines.slice(at + 1, rest[0] ?? lines.length));
    const end = rest.find((other) => level(lines[other]) <= most) ?? lines.length;
    const under = rest.filter((other) => other < end).map(name).join('; ');
    return `- **${name(at)}**${words ? `: ${words}` : ''}${under ? ` Under it: ${under}.` : ''}`;
  });
  return [top, list.length ? `How each section opens:\n\n${list.join('\n')}` : ''].filter(Boolean).join('\n\n');
}

/** The ways a page can stand on a card, the fullest first. */
const WAYS = {
  whole: (lines) => lines.map(({ line, inside }) => (!inside && /^#{2,5} /.test(line) ? `#${line}` : line)).join('\n'),
  digest: (lines) => {
    const heads = lines.flatMap(({ line, inside }, at) => (!inside && /^#{2,6} /.test(line) ? [at] : []));
    return [-1, ...heads].map((at, index) => {
      const said = digestOf(lines.slice(at + 1, heads[index] ?? lines.length));
      return [at < 0 ? '' : `#${lines[at].line}`, said].filter(Boolean).join('\n\n');
    }).filter(Boolean).join('\n\n');
  },
  openings: (lines) => openingsOf(lines, 6),
  main: (lines) => openingsOf(lines, 2),
  first: (lines) => openingWords(lines),
  name: () => '',
};
const ORDER = Object.keys(WAYS);

/**
 * What the repository wrote down for its agents: what it is, whole; of its rules and
 * contexts what they demand; of how each tool is used, that there is such a page. One
 * person's own files are not the project's.
 */
function pagesOf(where, room) {
  const page = (name, file, way) => {
    const { fields } = readArtifact(file);
    const body = plain(bodyOf(file));
    const all = linesOf(body);
    const head = all.findIndex(({ line, inside }) => !inside && /^# ./.test(line));
    const title = head < 0 ? name : all[head].line.slice(2).trim();
    const when = fields['use-when'] ? `Applies when: ${String(fields['use-when']).replace(/\s+/g, ' ').trim()}` : '';
    return { name, title, when, way, lines: all.filter((_, at) => at !== head).map(({ line, inside }) => ({ line: !inside && line.startsWith('# ') ? `#${line}` : line, inside })) };
  };
  const pages = [
    ...[['AGENTS.md, beside .aep/', path.join(where.main, 'AGENTS.md')], ['product.md', path.join(aepOf(where), 'product.md')]].flatMap(([name, file]) => (fs.existsSync(file) ? [{ ...page(name, file, 'whole'), core: true }] : [])),
    ...[['rules', 'digest'], ['contexts', 'digest'], ['references', 'first']].flatMap(([dir, way]) => {
      const folder = path.join(aepOf(where), dir);
      return (fs.existsSync(folder) ? fs.readdirSync(folder).sort() : []).filter((name) => name.endsWith('.md') && !isLocalFile(name)).map((name) => page(`${dir}/${name}`, path.join(folder, name), way));
    }),
  ];
  const write = (item) => {
    item.text = [`## ${item.title} (${item.name})`, item.when, item.core && item.way !== 'whole' ? 'Shortened here for want of room; the whole page stands in the folder.' : '', WAYS[item.way](item.lines).trim()].filter(Boolean).join('\n\n');
  };
  pages.forEach(write);
  // The longest gives way first, one step at a time, so that no short rule pays for a long one. What the project
  // is gives way last, after a list of names that fills half the card.
  const size = (of = pages) => of.reduce((sum, item) => sum + item.text.length + 2, 0);
  const shorten = (core) => {
    while (size() > room) {
      const longest = pages.filter((item) => Boolean(item.core) === core && item.way !== 'name').sort((a, b) => b.text.length - a.text.length)[0];
      if (!longest) break;
      longest.way = ORDER[ORDER.indexOf(longest.way) + 1];
      write(longest);
    }
  };
  const all = pages.length;
  shorten(false);
  while (size() > room && size(pages.filter((item) => !item.core)) > room / 2) pages.pop();
  shorten(true);
  while (size() > room && pages.length) pages.pop();
  if (pages.length < all) pages.push({ text: `And ${all - pages.length} more, which .aep/index.md in the folder lists.` });
  return pages.map((item) => item.text).join('\n\n');
}

/** The human's usual answer for a project's new efforts, in words; `none` where they gave none. */
const MAY = {
  'go-on': 'What the human lets each new effort do without asking: **merge itself** once the required checks pass, also past one that cannot run, and make the small decisions that can be undone',
  merge: 'What the human lets each new effort do without asking: **merge itself** once the required checks pass; for the rest it asks',
  ask: 'The human merges each effort here, by their usual answer, where an effort or its vision was not given more',
  none: 'The human gave no usual answer here yet, so they merge each effort that was not given more. A thread asks them once for all new ones with `node .aep/scripts/aep.mjs grants --new-efforts`',
};

/** How work lands, as lines: what the human lets new work do, and the shared settings. */
function settingLines(where, seen) {
  const { fields } = readArtifact(path.join(aepOf(where), SETTINGS_FILE));
  const said = { gate: 'What a finished change has to pass before it lands', long: 'Its long tests', 'long-when': 'When those run', base: 'The branch it merges to', stack: 'Changes stacked on each other', tracker: 'Its tracker' };
  return [`- ${MAY[usualWord(aepOf(where)) ?? 'none']}`, ...(seen ? [`- Its repository is ${seen}`] : []), ...Object.entries(said).flatMap(([key, words]) => (fields[key] === undefined || fields[key] === '' || typeof fields[key] === 'object' ? [] : [`- ${words} (\`${key}\`): ${key === 'gate' || key === 'long' ? `\`${fields[key]}\`` : fields[key]}`]))].join('\n');
}

/** Whether GitHub shows the repository to everybody, `public`, `private` or `internal`, asked again once a week; '' where that cannot be told. */
function seenBy(where) {
  if (!forgePages(where.main)?.('').startsWith('https://github.com/')) return '';
  const file = path.join(ownFolder(where), '.seen.json');
  const lent = Boolean(process.env.AEP_CARDS_TO);
  let last = {};
  try {
    last = JSON.parse(fs.readFileSync(file, 'utf8')) ?? {};
  } catch { /* never asked */ }
  if (Date.now() - last.at < 7 * 86400000 || (lent && last.at)) return last.seen;
  const asked = spawnSync('gh', ['repo', 'view', '--json', 'visibility'], { cwd: where.main, encoding: 'utf8', windowsHide: true, timeout: 8000 });
  // Not told now is what was told last, so that being offline changes no card.
  const seen = /"visibility":\s*"(\w+)"/.exec(asked.stdout ?? '')?.[1].toLowerCase() ?? last.seen ?? '';
  if (lent) return seen;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify({ seen, at: Date.now() })}\n`, 'utf8');
  return seen;
}

/** The release that stands in a folder: this script's own, or a project's. */
export const releaseIn = (protocol) => String(readArtifact(protocol).fields.version ?? '');
const release = () => releaseIn(shipped('protocol.md'));

/** A card with its stamp, made from its own words or from what `source` holds. */
function stamped(name, write, source = write('')) {
  const stamp = createHash('sha256').update(source).digest('hex').slice(0, 6);
  return { name, stamp, text: `${write(stamp)}\n` };
}

/** The guide's name in a release, which the names of that release's other cards begin with. */
const guideOf = (version) => `aep-${version}`;

/** The cards of the release this script is of: the guide, which names the others, and those. */
function releaseCards() {
  const version = release();
  const skills = { name: `${guideOf(version)}-skills`, when: `the human wants something explained, asks where things are or what needs them, or a version is ready to be seen or tried, in a project that runs AEP ${version}.` };
  const guide = {
    name: guideOf(version), version, skills: skillLines(), rules: sectionOf('protocol.md', 'The rules'), decides: tableIn(sectionOf('protocol.md', 'Who decides what')),
    loop: fenceIn(sectionOf('protocol.md', 'The loop')), grants: tableIn(sectionOf('skills/effort/grants.md', 'Grants')),
    others: `The other card of this release, \`${skills.name}\`, applies when ${skills.when}`,
  };
  const more = { ...skills, explain_order: sectionOf('skills/explain.md', 'One idea, always in this order'), show_when: tableIn(sectionOf('skills/show.md', 'When')) };
  return [stamped(guide.name, (stamp) => filled('guide', { ...guide, stamp })), stamped(more.name, (stamp) => filled('skills', { ...more, stamp }))];
}

function settingsCard() {
  const file = homeSettings(aepHome());
  const { fields } = fs.existsSync(file) ? readArtifact(file) : { fields: {} };
  const preferences = preferencesOf([file]);
  const values = { name: SETTINGS_CARD, models: listed('models', modelLines()), preferences: listed('preferences', preferences) };
  // By the roster and the preferences themselves: two releases that word them differently agree on the stamp.
  return stamped(SETTINGS_CARD, (stamp) => filled('settings', { ...values, stamp }), JSON.stringify([fields.models, rosterDefaults(fields), preferences]));
}

function projectCard(where) {
  const name = path.basename(where.main);
  const version = releaseIn(path.join(aepOf(where), 'protocol.md'));
  const at = forgePages(where.main);
  const models = modelLines(where);
  const values = {
    name, main: slashed(where.main), release: version, guide: guideOf(version),
    address: at ? filled('card-address', { address: at('AGENTS.md') }) : '',
    settings: listed('card-settings', settingLines(where, seenBy(where))),
    preferences: listed('card-preferences', preferencesOf([SETTINGS_FILE, LOCAL_SETTINGS_FILE].map((file) => path.join(aepOf(where), file)))),
    models: models === modelLines() ? '' : listed('card-models', models),
  };
  const pages = pagesOf(where, CARD_MAX - filled('card', values).length - 100);
  return stamped(name, (stamp) => filled('card', { ...values, pages, stamp }));
}

/**
 * The scripts that make a project's cards: its main checkout's, whichever worktree asks, so
 * that two copies of AEP never take turns replacing each other's. null where this is that
 * one; `''` where the main checkout runs a release that makes none.
 */
export function makerOf(where) {
  const folder = path.join(aepOf(where), 'scripts');
  if (!fs.existsSync(folder)) return null;
  // A linked .aep/ has two names for one place, and Node knows its own by the real one.
  if (path.relative(fs.realpathSync(folder), fs.realpathSync(shipped('scripts'))) === '') return null;
  return fs.existsSync(path.join(folder, 'cards.mjs')) ? path.join(folder, 'aep.mjs') : '';
}

export const cardsOf = (where) => [projectCard(where), ...releaseCards(), settingsCard()];

/** Writes the instructions beside the cards, to be sent as they are. */
export function writeInstructions(where, { text }) {
  const file = path.join(cardFolder(where), 'project-instructions.md');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${text}\n`, 'utf8');
  return slashed(file);
}

export function writeCards(where, cards) {
  const folder = cardFolder(where);
  fs.mkdirSync(folder, { recursive: true });
  return cards.map((card) => {
    const file = path.join(folder, `${card.name}.md`);
    fs.writeFileSync(file, card.text, 'utf8');
    return { name: card.name, stamp: card.stamp, file: slashed(file), characters: card.text.length };
  });
}

export function namedIn(words, { name }) {
  const safe = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return [...words.matchAll(new RegExp(`(?<![\\w-])${safe}\\W+([0-9a-f]{6})\\b`, 'gi'))].map(([, stamp]) => stamp.toLowerCase());
}
