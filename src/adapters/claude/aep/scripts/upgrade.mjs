// `aep upgrade`: everything that still has an older release's shape, in one
// list for the human to approve from.
//
// `install.mjs --update` replaces AEP's own files. What is left is never its to
// change: the repository's pages, the bodies on the forge, the person's own
// files. This reads all of them and changes none, so it says the same thing
// however often it runs, and an item is gone once it is settled. What an
// earlier upgrade left behind is found the same way, since nothing here asks
// which release the repository came from.
//
// A file that is a person's (an entrypoint, their global instructions) comes with
// the new text as a diff, so they judge it before it is written, and `--apply`
// writes exactly that, for the files they name.
//
// An item is something this release knows the new form of. What only a reader
// can judge (a page about code that moved on, a kit file edited since) is
// listed after the items, unnumbered.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  CANONICAL_ENTRYPOINT, GLOBAL_INSTRUCTIONS, OLD_HOME_SETTINGS, RETIRED, SETTINGS_FILE, SKILLS,
  aepHome, carriedLines, homeSettings, isLocalFile, modelRoster, outsideFences, parseFold, readArtifact, settingsOf, toPosix, walk,
} from './contract.mjs';
import { runChecks } from './check.mjs';
import { insideLink, linkTarget } from './disk.mjs';
import { movable, moveHome } from './settings.mjs';

/** The folders under `.aep/` whose pages are the repository's own and still in use. */
const OWN = ['contexts', 'rules', 'references', 'visions'];

/** A page is worth rereading once this many commits touched the code it covers. */
const REREAD = 10;

/** A command an agent or a person is told to run: `/aep:<skill>`. */
const COMMAND = /\/aep:([a-z][a-z-]*)/g;

/** Where a kit file lands, for the ones AEP writes nearly whole. */
const KIT = [
  ['seed/automation/github.yml', ['.github/workflows/effort-status.yml']],
  ...['integration', 'labeler', 'pull-request-title', 'release', 'claude'].map((name) => [`kit/github/workflows/${name}.yml`, [`.github/workflows/${name}.yml`]]),
  ...['bug_report', 'documentation', 'feature_request'].map((name) => [`kit/github/ISSUE_TEMPLATE/${name}.yml`, [`.github/ISSUE_TEMPLATE/${name}.yml`]]),
];

const PR_TEMPLATES = ['.github/pull_request_template.md', '.github/PULL_REQUEST_TEMPLATE.md', 'pull_request_template.md', 'PULL_REQUEST_TEMPLATE.md', 'docs/pull_request_template.md'];

function git(cwd, args) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } });
  return result.status === 0 ? result.stdout : null;
}

function read(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
}

function plural(n, one, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

/** A few names, then how many more. */
function some(list, most = 4) {
  return list.length > most ? `${list.slice(0, most).join(', ')} and ${list.length - most} more` : list.join(', ');
}

/** The repository's own pages in use, as `{ rel, file }`, a person's local files left out. */
function ownPages(root) {
  const repo = path.dirname(root);
  const pages = OWN.flatMap((dir) => (fs.existsSync(path.join(root, dir)) ? walk(path.join(root, dir)) : []))
    .filter((file) => file.endsWith('.md') && !isLocalFile(file))
    // A finished vision is history.
    .filter((file) => !(toPosix(root, file).startsWith('visions/') && readArtifact(file).fields.status === 'done'))
    .map((file) => ({ rel: toPosix(root, file), file }));
  if (fs.existsSync(path.join(root, 'product.md'))) pages.push({ rel: 'product.md', file: path.join(root, 'product.md') });
  for (const name of [CANONICAL_ENTRYPOINT, 'CLAUDE.md']) if (fs.existsSync(path.join(repo, name))) pages.push({ rel: name, file: path.join(repo, name), top: true });
  return pages;
}

/** Every path git once tracked here and no longer has, and every path it has. */
function paths(repo) {
  const have = new Set((git(repo, ['ls-files', '-z']) ?? '').split('\0').filter(Boolean));
  const gone = new Set((git(repo, ['log', '--diff-filter=D', '--name-only', '--no-renames', '--format=', '-z']) ?? '').split('\0').map((line) => line.trim()).filter((line) => line && !have.has(line)));
  return { have, gone };
}

/** The file paths a page names in backticks, written from the repository's top. */
function named(text) {
  return [...new Set([...text.matchAll(/`([^`\s]+)`/g)].map((match) => match[1].replace(/^\.\//, '').replace(/:\d+(?:-\d+)?$/, '')).filter((value) => value.includes('/')))];
}

/** What is out of date in one of the repository's pages, each as a few words. */
function pageProblems(page, text, gone, checks) {
  const prose = outsideFences(text);
  const lost = named(prose).filter((value) => gone.has(value) && !value.startsWith('.aep/'));
  const commands = [...new Set([...prose.matchAll(COMMAND)].map((match) => match[1]))].filter((name) => !SKILLS.includes(name));
  return [
    ...(lost.length ? [`names ${some(lost)}, which ${lost.length > 1 ? 'are' : 'is'} gone`] : []),
    ...commands.map((name) => {
      const next = RETIRED[`skills/${name}.md`];
      return `names /aep:${name}, which is ${next?.startsWith('skills/') ? `now /aep:${next.split('/')[1].replace(/\.md$/, '')}` : 'no longer a command'}`;
    }),
    ...(/~\/\.aep\/profile\.md/.test(prose) ? ['says ~/.aep/profile.md, which is now ~/.aep/settings.md'] : []),
    ...checks,
  ];
}

/** `aep check`'s findings about the repository's own pages, by page. */
function checksByPage(root) {
  const found = new Map();
  let result;
  try {
    result = runChecks(root);
  } catch {
    return found;
  }
  for (const line of [...result.failures, ...result.warnings]) {
    const match = /^((?:contexts|rules|references|visions)\/[^:]+\.md|product\.md|AGENTS\.md|CLAUDE\.md)(?::\d+)?: ([\s\S]*)$/.exec(line);
    if (!match) continue;
    found.set(match[1], [...(found.get(match[1]) ?? []), match[2].split('\n')[0]]);
  }
  return found;
}

/**
 * Whether Claude Code loads `AGENTS.md` here: an entry file imports it, or
 * there is none to hide it. An entry that is a link is left to whoever made it.
 */
function imports(repo) {
  if (!fs.existsSync(path.join(repo, CANONICAL_ENTRYPOINT))) return true;
  const entries = ['CLAUDE.md', '.claude/CLAUDE.md'].filter((rel) => read(path.join(repo, ...rel.split('/'))) !== null);
  // `AGENTS.md` may itself be the link, to an entry file that then holds its text.
  const target = linkTarget(repo, CANONICAL_ENTRYPOINT);
  if (target !== null && entries.some((rel) => path.relative(target, path.join(repo, ...rel.split('/'))) === '')) return true;
  return !entries.length || entries.some((rel) => linkTarget(repo, rel) !== null || /(?:^|\s)@\S*AGENTS\.md\b/m.test(outsideFences(read(path.join(repo, ...rel.split('/'))))));
}

/**
 * The entry file that does nothing but import `AGENTS.md`, or null. Claude
 * Code reads `AGENTS.md` by itself once no such file is in the folder it starts
 * in or above it, so the import is kept while anything else there would hide
 * `AGENTS.md`: the other entry file, a person's `CLAUDE.local.md`, a `CLAUDE.md`
 * above the repository, or one in a folder of it, for a session started there.
 * In a worktree's main checkout the same file goes too, and any other counts.
 * `~/.claude/CLAUDE.md` hides nothing.
 */
function needlessEntry(repo, at) {
  if (!fs.existsSync(path.join(repo, CANONICAL_ENTRYPOINT)) || linkTarget(repo, CANONICAL_ENTRYPOINT) !== null) return null;
  const names = ['CLAUDE.md', '.claude/CLAUDE.md'];
  const stands = (folder, rel) => fs.existsSync(path.join(folder, ...rel.split('/')));
  const here = names.filter((rel) => stands(repo, rel));
  if (here.length !== 1 || linkTarget(repo, here[0]) !== null) return null;
  const [entry] = here;
  const only = entry === 'CLAUDE.md' ? /^\uFEFF?\s*@(?:\.\/)?AGENTS\.md\s*$/ : /^\uFEFF?\s*@\.\.\/AGENTS\.md\s*$/;
  if (!only.test(read(path.join(repo, ...entry.split('/'))) ?? '')) return null;
  const inside = new Set();
  for (const file of (git(repo, ['ls-files', '-z']) ?? '').split('\0')) {
    for (let folder = path.posix.dirname(file); folder !== '.' && folder !== '.claude' && !inside.has(folder); folder = path.posix.dirname(folder)) inside.add(folder);
  }
  if ([...inside].some((folder) => ['CLAUDE.local.md', ...names].some((rel) => stands(path.join(repo, folder), rel)))) return null;
  const same = (a, b) => path.relative(a, b) === '';
  const homes = [os.homedir()];
  try {
    homes.push(os.userInfo().homedir); // the account's own, also where HOME names another folder
  } catch { /* an account with no entry, as in some containers */ }
  for (let folder = repo; ; folder = path.dirname(folder)) {
    if (stands(folder, 'CLAUDE.local.md')) return null;
    if (!same(folder, repo)) {
      if (names.some((rel) => stands(folder, rel) && !(same(folder, at) && rel === entry) && !(rel !== 'CLAUDE.md' && homes.some((home) => same(folder, home))))) return null;
    }
    if (path.dirname(folder) === folder) return entry;
  }
}

/** A page's own text of a file, without comments, blank lines and the values a repository fills in. */
function bones(text) {
  return text.replace(/\r\n/g, '\n').split('\n').map((line) => line.replace(/(^|\s)#.*$/, '').trimEnd()).filter(Boolean);
}

/** Whether `text` is the kit file with its placeholders filled. */
function filled(source, text) {
  const want = bones(source);
  const have = bones(text);
  if (want.length !== have.length) return false;
  return want.every((line, at) => new RegExp(`^${line.split(/\{\{[^}]*\}\}/).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`).test(have[at]));
}

/** Files taken from the kit that no longer match it, with the distribution at `from`. */
function kitDrift(repo, from) {
  const home = path.join(aepHome(), 'kit');
  const out = [];
  for (const [source, targets] of KIT) {
    const own = source.startsWith('kit/') ? read(path.join(home, ...source.split('/').slice(1))) : null;
    const text = own ?? read(path.join(from, ...source.split('/')));
    if (text === null) continue;
    for (const rel of targets) {
      const here = read(path.join(repo, ...rel.split('/')));
      if (here !== null && !filled(text, here)) out.push(rel);
    }
  }
  return out;
}

/** Pages whose code moved on since they were last edited: `{ rel, commits }`, the most first. */
function unread(repo, pages, have) {
  const out = [];
  for (const page of pages) {
    if (!/^(?:contexts|product\.md)/.test(page.rel)) continue;
    const covers = [page.fields.paths].flat().filter((glob) => typeof glob === 'string' && glob).map((glob) => `:(glob)${glob.replace(/^\.\//, '')}`);
    const about = covers.length ? covers : named(outsideFences(page.text)).filter((value) => have.has(value) && !value.startsWith('.aep/'));
    if (!about.length) continue;
    const last = (git(repo, ['log', '-1', '--format=%H', '--', path.relative(repo, page.file).split(path.sep).join('/')]) ?? '').trim();
    if (!last) continue;
    const commits = Number((git(repo, ['rev-list', '--count', `${last}..HEAD`, '--', ...about]) ?? '0').trim());
    if (commits >= REREAD) out.push({ rel: page.rel, commits });
  }
  return out.sort((a, b) => b.commits - a.commits);
}

/** A body in the order and headings of this release: its first heading carries an emoji, and none the old sign for what needs you. */
function oldStyle(body) {
  const { fold } = parseFold(body);
  const prose = outsideFences(fold ? body.slice(0, body.lastIndexOf('<details><summary>AEP</summary>')) : body);
  const headings = [...prose.matchAll(/^#{2,3} +(.+)$/gm)].map((match) => match[1]);
  return !headings.length || !headings.some((text) => /^\p{Extended_Pictographic}/u.test(text)) || headings.some((text) => text.startsWith('\u{1F64B}'));
}

/** A preference in the person's file that names this project, which its own `settings.local.md` now holds. */
function projectLines(repo) {
  const text = read(homeSettings());
  if (text === null) return [];
  const name = path.basename(repo).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const body = text.replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '');
  return body.split(/\r?\n/).filter((line) => new RegExp(`^- (?:\\d{4}-\\d{2}-\\d{2}: )?${name}:`, 'i').test(line));
}

// --- files that are a person's ------------------------------------------------------

/** The entrypoint's way in, as the template has it. */
const START = 'Read `.aep/protocol.md`: the rules, who decides what, the loop, and where\nthings live. Everything else loads when it applies.\n';

/**
 * What the entrypoints AEP wrote before 5.0 said, word for word, each with what
 * says it now. Only these words are ever replaced: a paragraph a person changed
 * by one word is theirs.
 */
const OLD_ENTRY = [
  ['Read `.aep/protocol.md`. It is the bootstrap: the primitives, where state lives, how to discover what is relevant, the workflow, and the invariants that hold on every turn. Everything else loads when its `use-when` fires \u2014 nothing here needs to list it.', START],
  ['Read `.aep/protocol.md`. It is the bootstrap \u2014 the primitives, where state lives, how to discover what is relevant, the workflow, and the invariants that hold on every turn. Everything else loads when its `use-when` fires.', START],
  ['Nothing about the protocol is restated in this file. A summary in an entrypoint is a second home for the rules, and it is the copy that drifts.', ''],
  ['## About this file AEP wrote it because the repository had no entrypoint. **It is yours now** \u2014 no upgrade will touch it. Extend it with anything that must be true on every turn and genuinely cannot wait for a rule to load. Keep that list short. Anything conditional belongs in `.aep/rules/` with a `use-when`, where it costs nothing until it applies.', ''],
].map(([words, now]) => {
  const said = words.split(' ').map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+');
  // Whole paragraphs, wrapped anywhere; one that goes takes the blank line above it.
  return [new RegExp(`(^|\\n)${now ? '' : '\\n?'}${said}[ \\t]*(?:\\n|$)(?=\\n|$)`, 'g'), (_, start) => `${start}${now}`];
});

/** What a runtime with no session hook needs in its global file to find the person's preferences. */
const pointerTo = (name) => [
  'What holds in every project lives in `~/.aep/`, which every runtime shares.', '',
  `- \`~/.aep/${name}\`: standing preferences and the model roster. Read it`,
  '  before starting work.',
  '- `~/.aep/references/`: how this machine and its tools behave. Read the file',
  '  for a tool before using it.', '',
  'In a repository with `.aep/`, start at `.aep/protocol.md`.', '',
].join('\n');

/** `text` with a block added at its end, after one blank line. */
function ended(text, block) {
  return `${text.replace(/\s*$/, '')}${text.trim() ? '\n\n' : ''}${block}`;
}

/** A text file as `{ text, eol }`, LF inside; null where there is none, and `{ skip }` where writing it back could lose a byte. */
function plain(file) {
  let bytes;
  try {
    bytes = fs.readFileSync(file);
  } catch {
    return null;
  }
  const text = bytes.toString('utf8');
  if (bytes.includes(0) || !Buffer.from(text, 'utf8').equals(bytes)) return { skip: 'it is not UTF-8 text' };
  const eol = /\r\n/.test(text) ? '\r\n' : '\n';
  // Mixed line endings would come back as one kind.
  if (eol === '\r\n' && /(?<!\r)\n/.test(text)) return { skip: 'it mixes two kinds of line endings' };
  return { text: text.replace(/\r\n/g, '\n'), eol };
}

/** The project's `AGENTS.md`: why it is out of date, and the text it would become. */
function entryPlan(text) {
  const why = [];
  let next = text;
  for (const [old, now] of OLD_ENTRY) next = next.replace(old, now);
  if (next !== text) why.push('has the words of an older release\'s template');
  if (!next.includes('.aep/protocol.md')) {
    why.push('does not lead to .aep/protocol.md, so an agent that reads it finds no AEP');
    next = ended(next, `## Start here\n\n${START}`);
  }
  return { why, next };
}

/**
 * A global instructions file: old names change, and where no hook speaks for AEP
 * a pointer is added. Nothing is ever cut: AEP gave out no wording for these
 * files, so every line in them is the person's.
 */
function globalPlan(text, { moved, home, hook }) {
  const why = [];
  let next = text;
  if (moved) {
    // The bare name is AEP's only where the line speaks of preferences.
    const named = next.replace(/~\/\.aep\/profile\.md\b/g, '~/.aep/settings.md')
      .replace(/^.*`profile\.md`.*$/gm, (line) => (/preference|~\/\.aep\//i.test(line) ? line.replace(/`profile\.md`/g, '`settings.md`') : line));
    if (named !== next) why.push('says profile.md, which is now settings.md');
    next = named;
  }
  if (home && !hook && !/~\/\.aep\//.test(next)) {
    why.push('does not say where your preferences are, and this runtime has no AEP hook to say it');
    next = ended(next, pointerTo(home));
  }
  return { why, next };
}

/** The lines that differ between two texts, as a unified diff with two lines around each change. */
export function diffOf(before, after) {
  const [a, b] = [before, after].map((text) => text.replace(/\n$/, '').split('\n'));
  const size = a.map(() => new Array(b.length + 1).fill(0));
  size.push(new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i -= 1) for (let j = b.length - 1; j >= 0; j -= 1) size[i][j] = a[i] === b[j] ? size[i + 1][j + 1] + 1 : Math.max(size[i + 1][j], size[i][j + 1]);
  const lines = [];
  for (let i = 0, j = 0; i < a.length || j < b.length;) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      lines.push(` ${a[i]}`);
      i += 1;
      j += 1;
    } else if (i < a.length && (j >= b.length || size[i + 1][j] >= size[i][j + 1])) lines.push(`-${a[i++]}`);
    else lines.push(`+${b[j++]}`);
  }
  const near = (at) => lines.slice(Math.max(0, at - 2), at + 3).some((line) => line[0] !== ' ');
  return lines.flatMap((line, at) => (near(at) ? [line] : at > 0 && near(at - 1) && lines.slice(at).some((later) => later[0] !== ' ') ? ['...'] : []));
}

/**
 * Every file of a person's this release has a new text for, `{ where, name,
 * file, why, text, next, eol, id }`, with the ones left out as `skipped` and the
 * lines only the human can judge as `yours`. `id` stands for this one
 * change, so that what is written is what was shown.
 */
function rewrites(repo) {
  const out = [];
  const skipped = [];
  const yours = [];
  const add = (where, name, file, planOf, beside = '') => {
    const found = plain(file);
    if (!found) return;
    if (found.skip) {
      skipped.push(`${name}: ${found.skip}, so it is not edited here`);
      return;
    }
    const { why, next } = planOf(found.text);
    if (why.length && next !== found.text) out.push({ where, name, beside, file, why, ...found, next, id: createHash('sha256').update(`${found.text}\0${next}`).digest('hex').slice(0, 7) });
  };
  // A link to another file is that file's, and git keeps the link's text as its target.
  if (linkTarget(repo, CANONICAL_ENTRYPOINT) === null) add('repository', CANONICAL_ENTRYPOINT, path.join(repo, CANONICAL_ENTRYPOINT), entryPlan);
  const home = [SETTINGS_FILE, OLD_HOME_SETTINGS].find((name) => fs.existsSync(path.join(aepHome(), name)));
  // Two runtimes may read one file through a link: it is one change, and it serves both.
  const files = new Map();
  for (const { runtime, file } of GLOBAL_INSTRUCTIONS) {
    const at = path.join(os.homedir(), ...file);
    let real;
    try {
      real = fs.realpathSync(at);
    } catch {
      continue;
    }
    files.set(real, [...(files.get(real) ?? []), { runtime, at, name: `~/${file.join('/')}` }]);
  }
  for (const [real, readers] of files) {
    const own = readers.find((item) => !fs.lstatSync(item.at).isSymbolicLink()) ?? readers[0];
    const others = readers.filter((item) => item !== own).map((item) => item.name);
    const beside = [...(fs.lstatSync(own.at).isSymbolicLink() ? [`a link to ${real}`] : []), ...(others.length ? [`which ${others.join(' and ')} link${others.length > 1 ? '' : 's'} to`] : [])].join(', ');
    add('machine', own.name, real, (text) => {
      const parts = carriedLines(text);
      if (parts.length) yours.push(`${own.name}, line${parts.length > 1 || parts[0].lines.includes('-') ? 's' : ''} ${parts.map((part) => part.lines).join(', ')}: may repeat what AEP carries now (${[...new Set(parts.flatMap((part) => part.now).map((now) => now.split(':')[0]))].join('; ')}); those lines are yours to judge`);
      return globalPlan(text, { moved: home === SETTINGS_FILE, home, hook: readers.every((item) => item.runtime === 'Claude Code') });
    }, beside);
  }
  return { out, skipped, yours };
}

/** `aep upgrade --apply "<file>@<id>,..."`: writes the new text of the files named, where it is still the change the list showed. */
export function rewrite(root, names) {
  const all = rewrites(path.dirname(root)).out;
  const said = (item) => `${item.name}@${item.id}`;
  const stop = (reason) => {
    const text = `nothing was written: ${reason}`;
    return { stop: text, text: `${text}\n`, summary: text };
  };
  const wanted = String(names === true ? '' : names ?? '').split(',').map((name) => name.trim()).filter(Boolean).map((name) => {
    const [, file, id] = /^(.*?)(?:@([0-9a-f]{7}))?$/.exec(name);
    // A shell may have put the home folder in place of `~`.
    const item = all.find((one) => one.name === file || (path.isAbsolute(file) && path.relative(path.resolve(file), path.join(os.homedir(), one.name.replace(/^~\//, ''))) === '' && one.name.startsWith('~/')));
    return { name, file, id, item };
  });
  const have = all.length ? `Those with a change: ${all.map((item) => `"${said(item)}"`).join(', ')}` : 'No file has one';
  if (!wanted.length) return stop(`--apply names the files the human accepted. ${have}`);
  const unknown = wanted.filter((one) => !one.item);
  if (unknown.length) return stop(`${unknown.map((one) => one.file).join(', ')} ${unknown.length > 1 ? 'have' : 'has'} no change to write. ${have}`);
  const moved = wanted.filter((one) => one.id !== one.item.id);
  if (moved.length) return stop(`the change to ${moved.map((one) => one.item.name).join(', ')} is not the one named, or no change is named. Run aep upgrade again, show the human that diff, and use the name it prints`);
  const written = [];
  const lines = [];
  for (const { item } of wanted) {
    try {
      fs.writeFileSync(item.file, item.next.replace(/\n/g, item.eol), 'utf8');
    } catch (error) {
      const text = `${item.name} could not be written (${error.code ?? error.message})${written.length ? `; written before it: ${written.join(', ')}` : ', and nothing else was'}`;
      return { stop: text, text: `${lines.join('\n')}${text}\n`, summary: text };
    }
    written.push(item.name);
    lines.push(`${item.name}:`, ...diffOf(item.text, item.next).map((line) => `  ${line}`), '');
  }
  const summary = `wrote ${written.join(', ')}`;
  return { written, text: `${lines.join('\n')}\n${summary}\n`, summary };
}

// --- the list -----------------------------------------------------------------------

/**
 * The list. `at` is the main checkout; `efforts` the open ones and `visions` the
 * unfinished, as the board has them; `bodies` the dry run's items with each
 * body's text, or `{ why }` where they could not be read; `labels` the forge's
 * label names or null; `from` AEP's `src/`, where known.
 */
export function survey(root, { at = path.dirname(root), efforts = [], visions = [], bodies = null, labels = null, from = null, repos = path.dirname(at) } = {}) {
  const repo = path.dirname(root);
  const items = [];
  const look = [];
  const unseen = [];
  const add = (where, what, how, extra = {}) => items.push({ where, what, how, ...extra });

  // The repository's files.
  if (!imports(repo)) {
    const entry = fs.existsSync(path.join(repo, 'CLAUDE.md')) ? 'CLAUDE.md' : '.claude/CLAUDE.md';
    const text = plain(path.join(repo, ...entry.split('/')))?.text ?? '';
    add('repository', `${entry} does not import AGENTS.md, so Claude Code does not load it`, insideLink(repo, entry) ? 'its folder is a link, which AEP does not write through: add the import there by hand, or a CLAUDE.md with the one line @AGENTS.md' : 'install.mjs --update --claude-md adds the one line, every other byte kept', { file: entry, diff: diffOf(text, ended(text, entry === 'CLAUDE.md' ? '@AGENTS.md\n' : '@../AGENTS.md\n')) });
  }
  const needless = needlessEntry(repo, at);
  if (needless) add('repository', `${needless} holds only the import of AGENTS.md, which Claude Code 2.1.277 and later reads by itself`, `git rm ${needless}, once everyone here runs that version or newer`);
  const { out: texts, skipped, yours } = rewrites(repo);
  unseen.push(...skipped);
  look.push(...yours);
  const offer = (item) => add(item.where, `${item.name}${item.beside ? ` (${item.beside})` : ''} ${item.why.join(', and ')}`, `aep upgrade --apply "${item.name}@${item.id}"`, { file: item.name, diff: diffOf(item.text, item.next) });
  texts.filter((item) => item.where === 'repository').forEach(offer);
  if (/^_(?:Replace this line with|Name the command that checks)/m.test(read(path.join(repo, CANONICAL_ENTRYPOINT)) ?? '')) add('repository', 'AGENTS.md still has the blanks AEP left in it', 'say what this repository is and the command that checks a change', { file: CANONICAL_ENTRYPOINT });
  const old = movable(root);
  if (old.length) add('repository', `${old.map((rel) => `.aep/${rel}`).join(' and ')} still hold${old.length > 1 ? '' : 's'} settings, read there until 6.0`, `aep settings --move --apply moves them into .aep/${SETTINGS_FILE}`);
  if (!settingsOf(root).fields.gate) add('repository', 'no gate: is set, so nothing runs the repository\'s own check before an effort closes', `set it in .aep/${SETTINGS_FILE}, the command CI runs, timed here first`);
  if (!fs.existsSync(path.join(root, 'product.md'))) add('repository', 'there is no .aep/product.md, what the product is and is for', 'draft it from templates/product.template.md for the human to confirm');
  const { have, gone } = paths(repo);
  const checks = checksByPage(root);
  const pages = ownPages(root).map((page) => {
    const text = read(page.file) ?? '';
    return { ...page, text, fields: readArtifact(page.file).fields };
  });
  for (const page of pages) {
    const why = pageProblems(page, page.text, gone, checks.get(page.rel) ?? []);
    if (why.length) add('repository', `${page.top ? '' : '.aep/'}${page.rel} ${why.join('; ')}`, 'rewrite those lines against the source', { file: page.rel });
  }
  const untitled = [...visions.filter((item) => !item.title).map((item) => `vision ${item.slug}`), ...efforts.filter((item) => !item.title).map((item) => item.effort)];
  if (untitled.length) add('repository', `${some(untitled)} ha${untitled.length > 1 ? 've' : 's'} no title:, so threads, boards and reports show the words of the directory's name`, 'add title: to each, then give each open thread the name aep status prints');
  const template = PR_TEMPLATES.find((rel) => fs.existsSync(path.join(repo, ...rel.split('/'))));
  if (template) {
    const text = read(path.join(repo, ...template.split('/')));
    // Only one AEP wrote: it ends with the fold, or has the old style's sections.
    if ((/<summary>AEP<\/summary>/.test(text) || /^## \u{1F64B}/mu.test(text)) && oldStyle(text)) add('repository', `${template} has an older release's sections`, 'write it again from templates/pull-request.template.md');
  }
  const stale = unread(repo, pages, have);
  if (stale.length) look.push(`${plural(stale.length, 'page')} about code that changed since the page did: ${some(stale.map((page) => `.aep/${page.rel} (${page.commits} commits)`), 6)}. Reread each against the source`);
  if (from) {
    const drift = kitDrift(repo, from);
    if (drift.length) look.push(`${plural(drift.length, 'file')} the kit writes differ${drift.length === 1 ? 's' : ''} from this release's, by your edits or by age: ${some(drift, 6)}. /aep:ci and /aep:repo show each difference`);
    if (labels) {
      const set = JSON.parse(read(path.join(from, 'seed', 'labels.json')) ?? '{}');
      const wanted = Object.values(set.families ?? {}).flatMap((family) => family.labels.map((label) => label.name));
      const missing = wanted.filter((name) => !labels.includes(name));
      if (missing.length && missing.length < wanted.length) add('forge', `${plural(missing.length, 'label')} of this release ${missing.length === 1 ? 'is' : 'are'} missing: ${some(missing)}`, '/aep:labels adds them');
    }
  }

  // The bodies on the forge.
  if (bodies?.why) unseen.push(`open pull request and issue bodies: ${bodies.why}`);
  for (const item of bodies?.items ?? []) {
    const name = `${item.kind === 'pr' ? 'pull request' : 'issue'} #${item.number}${item.title ? ` (${item.title})` : ''}`;
    // A fold of this layout whose values moved on is `aep land`'s to refresh.
    if (item.action === 'rewrite' && !parseFold(item.text ?? '').fold) add('forge', `${name} ${item.before ? 'has an older AEP section' : 'has no AEP section'}`, `aep bodies --apply ${item.number}`, { number: item.number });
    if (['rewrite', 'unchanged'].includes(item.action) && oldStyle(item.text ?? '')) add('forge', `${name} is written in an older style`, 'rewrite the part for people from its template, shown before and after', { number: item.number });
  }

  // The person's own files, shared by every repository on this machine.
  if (fs.existsSync(path.join(aepHome(), OLD_HOME_SETTINGS))) {
    const { held = [] } = moveHome({ repos });
    const both = fs.existsSync(path.join(aepHome(), SETTINGS_FILE));
    if (both) add('machine', `~/.aep/${OLD_HOME_SETTINGS} is there beside ~/.aep/${SETTINGS_FILE}, and nothing reads it`, 'carry over what is still wanted, then the human deletes it');
    else if (held.length) look.push(`~/.aep/${OLD_HOME_SETTINGS} becomes ~/.aep/${SETTINGS_FILE} once ${some(held)} run${held.length > 1 ? '' : 's'} 5.7`);
    else add('machine', `~/.aep/${OLD_HOME_SETTINGS} is the old name of ~/.aep/${SETTINGS_FILE}`, 'aep settings --move --home --apply');
  }
  const roster = modelRoster();
  if (!roster.entries.length) add('machine', 'there is no model roster, so every agent runs on its runtime\'s own model', 'propose one (skills/learn/models) for the human to confirm');
  else if (roster.problems.length) add('machine', `the model roster has an older shape: ${some(roster.problems, 2)}`, 'propose the same entries as skills/learn/roster shows them');
  const mine = projectLines(at);
  if (mine.length) add('machine', `${plural(mine.length, 'preference')} in ~/.aep/${path.basename(homeSettings())} ${mine.length > 1 ? 'are' : 'is'} about this project alone`, 'move each to .aep/settings.local.md here');
  texts.filter((item) => item.where === 'machine').forEach(offer);

  return report(items.map((item, at) => ({ n: at + 1, ...item })), look, unseen);
}

const PLACES = { repository: 'In the repository', forge: 'On the forge', machine: 'On your machine, shared by every project' };

function report(items, look, unseen) {
  const lines = [];
  for (const [where, heading] of Object.entries(PLACES)) {
    const group = items.filter((item) => item.where === where);
    if (!group.length) continue;
    lines.push(`${heading}:`, ...group.flatMap((item) => [`  ${item.n}. ${item.what}`, `     to update: ${item.how}`, ...(item.diff ?? []).map((line) => `       ${line}`.trimEnd())]), '');
  }
  if (look.length) lines.push('Worth a look, yours to judge:', ...look.map((line) => `  - ${line}`), '');
  if (unseen.length) lines.push('Not looked at:', ...unseen.map((line) => `  - ${line}`), '');
  const summary = items.length
    ? `${plural(items.length, 'thing')} from an older release, nothing changed yet: the human says which to update, all or by number`
    : `nothing is left from an older release${unseen.length ? ' in what could be read' : ''}`;
  return { items, look, unseen, text: `${[...lines, summary].join('\n')}\n`, summary };
}
