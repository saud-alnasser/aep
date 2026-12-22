// `aep settings`: every setting in force and the file it comes from, and the
// move of what releases before 5.7 kept elsewhere.
//
// Reading is `contract.mjs`'s, which everything shares. What is here is for a
// person: the list, and two moves, each a dry run until `--apply`.
//
//   --move          the settings in `rules/version-control.md` and
//                   `rules/agents.md` go into `.aep/settings.md`, each with the
//                   comment above it. The rules keep every word of their own.
//   --move --home   `~/.aep/profile.md` becomes `~/.aep/settings.md`, byte for
//                   byte. A repository on an older release reads only the old
//                   name, so one beside this checkout holds the move.
//
// A second run finds nothing to move.

import fs from 'node:fs';
import path from 'node:path';
import {
  CAP_SETTINGS, capWithoutLevel, LOCAL_SETTINGS_FILE, OLD_HOME_SETTINGS, OLD_SETTINGS, PROJECT_SETTINGS, SETTINGS_FILE,
  aepHome, effortCap, homeSettings, parseArtifact, projectAgents, readArtifact, readerOf, settingsOf,
} from './contract.mjs';

/** The release that reads the files where they are now. */
const SINCE = [5, 7];

const FRONTMATTER = /^(\uFEFF?---\r?\n)([\s\S]*?)(\r?\n---(?:\r?\n|$))/;

/** Every spelling of a setting an old rule may hold. */
const MOVES = [...new Set([...PROJECT_SETTINGS, ...CAP_SETTINGS])];

/** Settings the gate and the guard take from what is committed on the base, never from the change they judge. */
const JUDGES = ['gate', 'long', 'long-when', 'base', 'outside'];

function oneLine(value) {
  if (value === '') return '""';
  if (Array.isArray(value)) return value.map((item) => (item && typeof item === 'object' ? item.path ?? JSON.stringify(item) : item)).join(', ') || '[]';
  return value && typeof value === 'object' ? JSON.stringify(value) : String(value);
}

/** The files as a person names them, with the home written as `~/.aep`. */
function fileName(from) {
  if (from === 'home') return `~/.aep/${path.basename(homeSettings())}`;
  return `.aep/${from}`;
}

export function showSettings(root) {
  const settings = settingsOf(root);
  const project = projectAgents(root);
  const cap = effortCap({ project });
  const capFrom = { default: 'the default', profile: fileName('home'), project: `.aep/${project.capIn}`, local: `.aep/${LOCAL_SETTINGS_FILE}` };
  const values = [
    ...PROJECT_SETTINGS.filter((key) => key !== 'cap' && settings.fields[key] !== undefined).map((key) => ({ key, value: settings.fields[key], from: fileName(settings.from[key]) })),
    { key: 'cap', value: cap.level, from: capFrom[cap.from] ?? cap.from },
  ];
  const home = path.resolve(aepHome());
  const problems = [...new Set([...project.problems, ...cap.problems])].map((line) => line.split(home).join('~/.aep').replace('~/.aep\\', '~/.aep/'));
  const pending = [
    ...(movable(root).length ? [`${movable(root).map((rel) => `.aep/${rel}`).join(' and ')} still hold${movable(root).length > 1 ? '' : 's'} settings: aep settings --move shows the move into .aep/${SETTINGS_FILE}`] : []),
    ...(fs.existsSync(path.join(home, OLD_HOME_SETTINGS)) ? [`~/.aep/${OLD_HOME_SETTINGS} is the old name of ~/.aep/${SETTINGS_FILE}: aep settings --move --home shows the move`] : []),
  ];
  const wide = Math.max(...values.map((item) => item.key.length));
  const shown = (value) => (value.length > 48 ? `${value.slice(0, 45)}...` : value);
  const far = Math.max(...values.map((item) => shown(oneLine(item.value)).length));
  const lines = [
    `Settings in force here, the later file winning: ~/.aep/${SETTINGS_FILE}, .aep/${SETTINGS_FILE}, .aep/${LOCAL_SETTINGS_FILE}`,
    ...values.map((item) => `  ${item.key.padEnd(wide)}  ${shown(oneLine(item.value)).padEnd(far)}  ${item.from}`),
    `What judges a change, its ${JUDGES.join(', ').replace(/, ([^,]+)$/, ' and $1')}, counts from the base branch's copy, once merged there`,
    ...problems.map((line) => `ignored: ${line}`),
    ...pending,
  ];
  return { values, problems, pending, text: `${lines.join('\n')}\n`, summary: `${values.length} settings in force` };
}

/** The old rules under `root` that still hold a setting. */
export function movable(root) {
  return OLD_SETTINGS.filter((rel) => {
    const file = path.join(root, ...rel.split('/'));
    return fs.existsSync(file) && MOVES.some((key) => readArtifact(file).fields[key] !== undefined);
  });
}

/**
 * A frontmatter's top-level keys, each with the comment lines above it and
 * everything nested under it, so a key moves whole: a comment or a blank line
 * inside a list belongs to the list. `key` is null for comments at the end,
 * which belong to the key before them.
 */
function blocksOf(text) {
  const blocks = [];
  let held = [];
  for (const line of text.split('\n')) {
    const key = /^([A-Za-z][\w-]*):/.exec(line)?.[1];
    if (key) {
      blocks.push({ key, lines: [...held, line] });
      held = [];
    } else if (!blocks.length || line.trim() === '' || /^#/.test(line) || (held.length && /^\s+#/.test(line))) held.push(line);
    else {
      // More of the value above, so what was held since it is inside it.
      blocks[blocks.length - 1].lines.push(...held, line);
      held = [];
    }
  }
  if (held.length) blocks.push({ key: null, lines: held });
  return blocks;
}

const NEW_FILE = [
  '---', '---', '', '# Settings', '',
  'What the team shares: values above, and one-line preferences here, each with its',
  'date. Longer rules go in `rules/`. Your own for this project go in',
  '`settings.local.md`, beside this file and never committed.', '',
].join('\n');

/** What the move writes, by path under `.aep/`, and the keys it moves. */
function plan(root) {
  const files = {};
  const moved = [];
  const dropped = [];
  const target = path.join(root, SETTINGS_FILE);
  const had = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : null;
  let into = had ?? NEW_FILE;
  if (!FRONTMATTER.test(into) && !/^\uFEFF?---\r?\n---/.test(into)) into = `---\n---\n\n${into}`;
  const known = new Set(Object.keys(parseArtifact(into).fields));
  const add = [];
  // The version-control rule first, so the agents' two keys follow it.
  for (const rel of [...OLD_SETTINGS].reverse()) {
    const file = path.join(root, ...rel.split('/'));
    if (!movable(root).includes(rel)) continue;
    const text = fs.readFileSync(file, 'utf8');
    const match = FRONTMATTER.exec(text);
    const kept = [];
    let last = null;
    // The cap has three names and one value: any of them in a file read later settles it.
    if (CAP_SETTINGS.some((key) => known.has(key))) for (const key of CAP_SETTINGS) known.add(key);
    const blocks = blocksOf(match[2].replace(/\r\n/g, '\n'));
    for (const [index, block] of blocks.entries()) {
      const goes = block.key === null ? last : MOVES.includes(block.key);
      last = goes;
      if (!goes) kept.push(...block.lines);
      // Of a key written twice in one file the last one is in force.
      else if (block.key !== null && blocks.slice(index + 1).some((later) => later.key === block.key)) dropped.push(`${block.key} in .aep/${rel}, the first of two: removed, since the last is the one in force`);
      else if (block.key !== null && known.has(block.key)) dropped.push(`${block.key} in .aep/${rel}: removed, since .aep/${SETTINGS_FILE} sets it`);
      else {
        add.push(...block.lines);
        if (block.key) {
          known.add(block.key);
          moved.push({ key: block.key, from: `.aep/${rel}` });
        }
      }
    }
    const eol = /\r\n/.test(match[2]) || /\r\n/.test(match[1]) ? '\r\n' : '\n';
    const body = text.slice(match[0].length).replace('`aep.mjs` reads the settings above.', `\`aep.mjs\` reads its settings from \`${SETTINGS_FILE}\`.`);
    files[rel] = `${match[1]}${kept.join(eol)}${match[3]}${body}`;
  }
  if (add.length) {
    const eol = /\r\n/.test(into) ? '\r\n' : '\n';
    const at = /^\uFEFF?---\r?\n(?:[\s\S]*?\r?\n)??(?=---(?:\r?\n|$))/.exec(into)[0].length;
    files[SETTINGS_FILE] = `${into.slice(0, at)}${add.join(eol)}${eol}${into.slice(at)}`;
  }
  return { files, moved, dropped };
}

/** `aep settings --move`: the project's old settings into `.aep/settings.md`. */
export function moveProject(root, { apply = false } = {}) {
  // Which cap is in force turns on one that says no level, so that is settled first.
  const unclear = movable(root).length ? [SETTINGS_FILE, ...OLD_SETTINGS].map((rel) => capWithoutLevel(parseArtifact(readerOf(root)(rel) ?? '').fields, `.aep/${rel}`)).find(Boolean) : null;
  if (unclear) return { moved: [], dropped: [], written: [], stop: `nothing moved: ${unclear}`, text: `nothing moved: ${unclear}\n`, summary: `nothing moved: ${unclear}` };
  const { files, moved, dropped } = plan(root);
  const lines = [
    ...moved.map((item) => `${item.key}: ${item.from} -> .aep/${SETTINGS_FILE}`),
    ...dropped,
  ];
  // The file that gains the settings is written first: a run that stops here
  // leaves them in both, where the new file wins, and the next run finishes.
  const order = [SETTINGS_FILE, ...OLD_SETTINGS].filter((rel) => files[rel] !== undefined);
  if (apply) for (const rel of order) fs.writeFileSync(path.join(root, ...rel.split('/')), files[rel], 'utf8');
  const summary = !order.length ? 'nothing to move: no rule holds settings'
    : apply ? `moved ${moved.length} settings into .aep/${SETTINGS_FILE}; review the diff and commit it`
      : `dry run: ${moved.length} settings would move; aep settings --move --apply writes it`;
  return { moved, dropped, written: apply ? order.map((rel) => `.aep/${rel}`) : [], text: `${[...lines, summary].join('\n')}\n`, summary };
}

/** Repositories under `dir`, and their worktrees, on a 5.x release that reads only the old name. */
function older(dir) {
  const found = [];
  const look = (repo, name) => {
    const version = String(readArtifactIf(path.join(repo, '.aep', 'protocol.md')).version ?? '');
    const [major, minor] = version.split('.').map(Number);
    if (major === SINCE[0] && minor < SINCE[1]) found.push(`${name} (${version})`);
  };
  const names = (at) => {
    try {
      return fs.readdirSync(at, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
    } catch {
      return [];
    }
  };
  for (const name of names(dir)) {
    const repo = path.join(dir, name);
    look(repo, name);
    for (const tree of names(path.join(repo, '.aep', 'worktrees'))) look(path.join(repo, '.aep', 'worktrees', tree), `${name}'s worktree ${tree}`);
  }
  return found;
}

function readArtifactIf(file) {
  return fs.existsSync(file) ? readArtifact(file).fields : {};
}

/** `aep settings --move --home`: the human's `profile.md` under its new name. */
export function moveHome({ apply = false, repos }) {
  const home = aepHome();
  const from = path.join(home, OLD_HOME_SETTINGS);
  const to = path.join(home, SETTINGS_FILE);
  const said = (summary, extra = {}) => ({ ...extra, text: `${summary}\n`, summary });
  if (!fs.existsSync(from)) return said(`nothing to move: there is no ~/.aep/${OLD_HOME_SETTINGS}`);
  if (fs.existsSync(to)) return said(`~/.aep/${SETTINGS_FILE} is read and ~/.aep/${OLD_HOME_SETTINGS} is not: carry over what you still want, then delete the old one`);
  const held = older(repos);
  const why = held.length ? `${held.join(', ')} under ${repos} read${held.length > 1 ? '' : 's'} only ~/.aep/${OLD_HOME_SETTINGS}, and would lose your cap, roster and preferences. Upgrade ${held.length > 1 ? 'them' : 'it'} first` : null;
  if (!apply) return said(`dry run: ~/.aep/${OLD_HOME_SETTINGS} would become ~/.aep/${SETTINGS_FILE}, its content unchanged${why ? `. Not yet: ${why}` : `; aep settings --move --home --apply does it`}`, { held });
  if (why) return said(`not moved: ${why}`, { held, stop: `not moved: ${why}` });
  fs.renameSync(from, to);
  return said(`~/.aep/${OLD_HOME_SETTINGS} is now ~/.aep/${SETTINGS_FILE}`, { held });
}
