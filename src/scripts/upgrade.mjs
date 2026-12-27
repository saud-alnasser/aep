// `aep upgrade`: everything that still has an older release's shape, in one
// list for the human to approve from.
//
// `install.mjs --update` replaces AEP's own files. What is left is never its to
// change by itself: the repository's pages, the bodies on the forge, the person's own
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
  CANONICAL_ENTRYPOINT, GLOBAL_INSTRUCTIONS, OLD_HOME_SETTINGS, RETIRED, RETIRED_PER_CLONE, SETTINGS_FILE, SKILLS,
  aepHome, carriedLines, homeSettings, importEntry, isLocalFile, leftInRetired, modelRoster, olderShape, outsideFences, parseFold, readArtifact, settingsOf, toPosix, walk,
} from './contract.mjs';
import { carriedNotes, stillThere } from './carry.mjs';
import { runChecks } from './check.mjs';
import { insideLink, linkTarget } from './disk.mjs';
import { openingOf } from './runs.mjs';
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
  const result = spawnSync('git', args, { cwd, encoding: 'utf8', windowsHide: true, maxBuffer: 256 * 1024 * 1024, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } });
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
function pageProblems(page, text, { have, gone }, checks) {
  const prose = outsideFences(text);
  // A page about one part of the repository may write its paths from there.
  const lost = named(prose).filter((value) => gone.has(value) && !value.startsWith('.aep/') && ![...have].some((there) => there.endsWith(`/${value}`)));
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
 * The one entry file that keeps Claude Code from reading `AGENTS.md` by
 * itself, or null. It reads `AGENTS.md` once no such file is in the folder it
 * starts in or above it, so removing this one helps only while nothing else
 * there would hide `AGENTS.md`: the other entry file, a person's
 * `CLAUDE.local.md`, a `CLAUDE.md` above the repository, or one in a folder of
 * it, for a session started there. In a worktree's main checkout the same file
 * goes too, and any other counts. `~/.claude/CLAUDE.md` hides nothing.
 */
function soleEntry(repo, at) {
  if (!fs.existsSync(path.join(repo, CANONICAL_ENTRYPOINT)) || linkTarget(repo, CANONICAL_ENTRYPOINT) !== null) return null;
  const names = ['CLAUDE.md', '.claude/CLAUDE.md'];
  const stands = (folder, rel) => fs.existsSync(path.join(folder, ...rel.split('/')));
  const here = names.filter((rel) => stands(repo, rel));
  if (here.length !== 1 || linkTarget(repo, here[0]) !== null || insideLink(repo, here[0])) return null;
  const [entry] = here;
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

/** What AEP's own repository was called before. */
const OLD_SOURCES = ['saud-alnasser/skills'];

/** What in Claude Code's own settings holds an agent back or names what is gone, each as `[what, how]`. */
function claudeSettings(roster) {
  const file = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'settings.json');
  const text = read(file);
  if (text === null) return [];
  let own;
  try {
    own = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    return [['~/.claude/settings.json is not JSON, so Claude Code ignores it', 'show the human the line at fault']];
  }
  const out = [];
  const bare = Object.entries(own?.autoMode ?? {}).filter(([, list]) => Array.isArray(list) && list.length && !list.includes('$defaults')).map(([name]) => `autoMode.${name}`);
  if (bare.length) out.push([`~/.claude/settings.json sets ${bare.join(' and ')} without "$defaults", which throws away every built-in rule there`, `add "$defaults" as the first item of ${bare.length > 1 ? 'each' : 'it'}`]);
  const known = roster.entries.map((entry) => entry.id);
  const stale = known.length ? Object.keys(own?.modelSettings ?? {}).filter((id) => !known.includes(id.replace(/\[[^\]]*\]$/, ''))) : [];
  if (stale.length) out.push([`~/.claude/settings.json has modelSettings for ${some(stale)}, which your roster does not name`, 'remove them, or give the model you use now its own, chosen again and not carried over']);
  if (own?.env?.CLAUDE_CODE_EFFORT_LEVEL) out.push(['~/.claude/settings.json sets CLAUDE_CODE_EFFORT_LEVEL, which overrides the level of every agent AEP launches', 'remove it; the roster and each spec set the level']);
  const old = OLD_SOURCES.filter((name) => text.includes(name));
  if (old.length) out.push([`~/.claude/settings.json names ${old.join(', ')}, which is now saud-alnasser/aep`, 'write the new name']);
  return out;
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
  ['Read `.aep/protocol.md`. It is the bootstrap: the primitives, where state lives, how to discover what is relevant, the workflow, and the invariants that hold on every turn. Everything else loads when its `use-when` fires, so nothing here needs to list it.', START],
  ['Read `.aep/protocol.md` before anything else. It is the bootstrap; everything else loads when its `use-when` fires.', START],
  ['Nothing about the protocol is restated in this file. A summary in an entrypoint is a second home for the rules, and it is the copy that drifts.', ''],
  ['## About this file AEP wrote it because the repository had no entrypoint. **It is yours now** \u2014 no upgrade will touch it. Extend it with anything that must be true on every turn and genuinely cannot wait for a rule to load. Keep that list short. Anything conditional belongs in `.aep/rules/` with a `use-when`, where it costs nothing until it applies.', ''],
  ['## About this file AEP wrote it because the repository had no entrypoint. **It is yours now**, and no upgrade will touch it. Extend it with anything that must be true on every turn and genuinely cannot wait for a rule to load. Keep that list short. Anything conditional belongs in `.aep/rules/` with a `use-when`, where it costs nothing until it applies.', ''],
].map(([words, now]) => {
  const said = words.split(' ').map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+');
  // Whole paragraphs, wrapped anywhere; one that goes takes the blank line above it.
  return [new RegExp(`(^|\\n)${now ? '' : '\\n?'}${said}[ \\t]*(?:\\n|$)(?=\\n|$)`, 'g'), (_, start) => `${start}${now}`];
});

/** `text` as its headings and paragraphs in order, a fenced block whole: `{ level, text }`, level 0 for a paragraph. */
function blocks(text) {
  const out = [];
  let open = null;
  let fence = null;
  for (const line of text.split('\n')) {
    const mark = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    const heading = fence === null && /^(#{1,6}) +\S/.exec(line);
    // A fence is a block of its own, also right under a line of words.
    if (mark && fence === null) open = null;
    if (mark) fence = fence === null ? mark : mark[0] === fence[0] && mark.length >= fence.length ? null : fence;
    if (heading || (fence === null && !line.trim())) open = null;
    if (heading) out.push({ level: heading[1].length, text: line.trim() });
    else if (line.trim() || fence !== null) {
      if (!open) out.push(open = { level: 0, text: line });
      else open.text += `\n${line}`;
    }
  }
  return out;
}

const said = (text) => text.replace(/\s+/g, ' ').trim();

/** Each block with the headings it stands under, the outermost first. */
function placed(text) {
  let under = [];
  return blocks(text).map((block) => {
    if (block.level) under = under.filter((one) => one.level < block.level);
    block.under = under;
    if (block.level) under = [...under, block];
    return block;
  });
}

/** The words of a heading alone. */
const title = (block) => said(block.text.replace(/^#+/, '')).toLowerCase();
/** A title that names the file, not what its words are about. */
const FILE_TITLE = /^(?:(?:claude|agents)(?:\.md)?|claude code)$/;
/** A page title that turns the words under it round, so it is always part of them. */
const TURNS = /\b(?:never|not|no|don.?t|avoid|without)\b/;

/** An entry file as its sections: `{ heads, body }`, the paragraphs right under one heading, and every heading they stand under. */
function sectionsOf(text) {
  const out = [{ heads: [], body: [] }];
  for (const block of placed(text)) {
    if (block.level) out.push({ heads: [...block.under, block], body: [] });
    else out.at(-1).body.push(block.text);
  }
  return out;
}

/**
 * What an entry file says that `agents` does not, in its own words, ready to
 * stand at the end of that page: without the import of `AGENTS.md`, a pointer to
 * it, and an older template's words.
 *
 * A section is there already only where the page has all of it, word for word,
 * under the same headings: half a list, or the same list under another line, may
 * say the opposite. What moves keeps every heading above it, one level apart as
 * before, and words with none get a heading that says where they came from, so
 * nothing ends up under a heading it was not written for.
 */
function ownWords(text, agents, from = '.') {
  const there = sectionsOf(agents);
  const tops = there.filter(({ heads }) => heads.length === 1 && heads[0].level === 1).map(({ heads }) => title(heads[0]));
  const page = tops.length === 1 ? tops[0] : null;
  const same = (body) => body.map((part) => (/^\s*(?:`{3,}|~{3,})/.test(part) ? part : said(part))).join('\n');
  const place = (heads, shared) => {
    const titles = heads.map(title).filter((one, at) => !(heads[at].level === 1 && FILE_TITLE.test(one)));
    // The page's own title says nothing of a section under it.
    return (titles.length > 1 && titles[0] === page && (shared || !TURNS.test(page)) ? titles.slice(1) : titles).join('\0');
  };
  const has = new Set(there.map(({ heads, body }) => `${place(heads, false)}\0\0${same(body)}`));
  let left = text.replace(/^\uFEFF/, '');
  for (const [old, now] of OLD_ENTRY) left = left.replace(old, now);
  const pointed = agents.includes('.aep/protocol.md');
  const own = (body) => body.map((part) => (/^\s*(?:`{3,}|~{3,})/.test(part) ? part : part.split('\n').filter((line) => {
    const target = /^[ \t]*@(\S+)[ \t]*$/.exec(line)?.[1];
    return !target || path.posix.join(from, target) !== CANONICAL_ENTRYPOINT;
  }).join('\n'))).filter((part) => part.trim() && importEntry(part, { from }).state !== 'replaced' && !(pointed && said(part) === said(START)));

  const all = sectionsOf(left);
  const out = [];
  const written = new Set();
  // A title that names the file goes, and so does the page's own, over a section of its own.
  const carried = (heads) => heads.filter((one, at) => one.level > 1 || !(FILE_TITLE.test(title(one)) || (title(one) === page && at < heads.length - 1)));
  all.forEach(({ heads, body }, at) => {
    const words = own(body);
    const last = heads.at(-1);
    const parent = all[at + 1]?.heads.includes(last);
    // A heading with nothing under it can be a rule by itself.
    const bare = last && !words.length && !parent && !FILE_TITLE.test(title(last)) && title(last) !== 'start here' && title(last) !== page;
    if ((!words.length && !bare) || has.has(`${place(heads, true)}\0\0${same(words)}`)) return;
    const above = carried(heads);
    if (!above.length) out.push({ level: 0, text: `# From ${CLAUDE_NAME}` });
    for (const one of above) {
      if (!written.has(one)) out.push({ level: one.level, text: one.text });
      written.add(one);
    }
    out.push(...words.map((part) => ({ text: part })));
  });
  // At the end of a page with one title a section is a `##`; of one with several, a `#`.
  const base = tops.length > 1 ? 1 : 2;
  const levels = out.map((one) => one.level).filter(Boolean);
  const shift = levels.length ? base - Math.min(...levels) : 0;
  const levelOf = (one) => (one.level ? Math.min(6, one.level + shift) : base);
  if (out.length && levelOf(out[0]) > base) out.unshift({ level: 0, text: `# From ${CLAUDE_NAME}` });
  return out.map((one) => (one.level === undefined ? one.text : one.text.replace(/^#+/, '#'.repeat(levelOf(one))))).join('\n\n');
}

const CLAUDE_NAME = 'CLAUDE.md';

/**
 * What only works where the entry file stands: an import of another file, which
 * only Claude Code reads, or from `.claude/` a relative link. A bare `@name` is
 * an import where `there` finds such a file, and else somebody's name.
 */
function tied(text, from, there = () => false) {
  const prose = outsideFences(text).replace(/`[^`\n]*`/g, '');
  const other = (target) => path.posix.join(from, target) !== CANONICAL_ENTRYPOINT;
  const imported = [...prose.matchAll(/(?<!\S)@((?:~|\.{1,2})?[\w./-]*[\w-]\.\w+|~\/\S+|[\w./-]*\w)/g)].map((match) => match[1]).filter((target) => other(target) && (/^~|\.\w+$/.test(target) || there(target)));
  const local = '(?![a-z][a-z\\d+.-]*:|#|/)';
  const links = from === '.' ? [] : [new RegExp(`\\]\\(${local}([^)\\s]+)`, 'gi'), new RegExp(`^ {0,3}\\[[^\\]]+\\]:\\s*${local}(\\S+)`, 'gim'), new RegExp(`\\b(?:src|href)\\s*=\\s*["']?${local}([^"'\\s>]+)`, 'gi')]
    .flatMap((shape) => [...prose.matchAll(shape)]).map((match) => match[1]).filter(other);
  return [...new Set([...imported, ...links])];
}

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

/** How words only an agent can write reach the human as a diff. */
const DRAFT = 'draft the whole file in .aep/scratch/upgrade/AGENTS.md with every line of theirs kept, and run this again: it shows the diff to approve, and how to apply it';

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
function rewrites(repo, at = repo) {
  const out = [];
  const skipped = [];
  const yours = [];
  const idOf = (...texts) => createHash('sha256').update(texts.join('\0')).digest('hex').slice(0, 7);
  const add = (where, name, file, planOf, beside = '') => {
    const found = plain(file);
    if (!found) return;
    if (found.skip) {
      skipped.push(`${name}: ${found.skip}, so it is not edited here`);
      return;
    }
    const plan = planOf(found.text);
    const { drop = null } = plan;
    let { why, next } = plan;
    // A text drafted for the human to read stands in place of the one made here.
    const draft = plain(draftOf(repo, name));
    if (draft && !draft.skip && draft.text !== found.text) {
      if (name === CANONICAL_ENTRYPOINT && !draft.text.includes('.aep/protocol.md')) skipped.push(`${toPosix(repo, draftOf(repo, name))}: it does not lead to .aep/protocol.md, so it is not offered`);
      else [why, next] = [[`has a new text drafted for it${drop ? `, and ${drop.name} goes with it` : ''}`], draft.text];
    }
    if (why.length && (next !== found.text || drop)) out.push({ where, name, beside, file, why, ...found, next, drop, id: idOf(found.text, next, ...(drop ? [drop.text] : [])) });
  };
  // A link to another file is that file's, and git keeps the link's text as its target.
  if (linkTarget(repo, CANONICAL_ENTRYPOINT) === null) {
    const name = soleEntry(repo, at);
    const file = name ? path.join(repo, ...name.split('/')) : null;
    const entry = name ? plain(file) : null;
    const from = name ? path.posix.dirname(name) : '.';
    // Judged against AGENTS.md alone where that could be read; else the entry file is left.
    let more = null;
    add('repository', CANONICAL_ENTRYPOINT, path.join(repo, CANONICAL_ENTRYPOINT), (text) => {
      const plan = entryPlan(text);
      if (!plan.next.startsWith('# ') || !/^## Start here$/m.test(plan.next)) yours.push(`${CANONICAL_ENTRYPOINT} is not laid out as this release's template: draft it from templates/agents.template.md with every fact kept, in ${toPosix(repo, draftOf(repo, CANONICAL_ENTRYPOINT))}, and run this again for the diff`);
      if (!entry || entry.skip) return plan;
      more = ownWords(entry.text, text, from);
      if (!more) return plan;
      const drop = { name, file, text: entry.text };
      const held = tied(more, from, (target) => fs.existsSync(path.join(path.dirname(file), target)));
      if (held.length) {
        yours.push(`${name} names ${some(held)}, which would not work from ${CANONICAL_ENTRYPOINT}: draft ${CANONICAL_ENTRYPOINT} with its words in ${toPosix(repo, draftOf(repo, CANONICAL_ENTRYPOINT))}, and run this again for the diff`);
        const draft = plain(draftOf(repo, CANONICAL_ENTRYPOINT))?.text;
        return { ...plan, drop: draft?.includes('.aep/protocol.md') && draft !== text ? drop : null };
      }
      const words = ownWords(entry.text, plan.next, from);
      if (!words) return { why: [...plan.why, `has all that ${name} says once it is, so that file goes with it`], next: plan.next, drop };
      return { why: [...plan.why, `lacks what ${name} says, which moves into it: ${CANONICAL_ENTRYPOINT} alone is enough, since every runtime reads it once ${name} is gone`], next: ended(plan.next, `${words}\n`), drop };
    });
    if (entry && !entry.skip && more === '') out.push({ where: 'repository', name, beside: '', file, why: [`says nothing ${CANONICAL_ENTRYPOINT} does not, and Claude Code 2.1.277 and later reads ${CANONICAL_ENTRYPOINT} by itself once it is gone`], ...entry, next: null, drop: null, id: idOf(entry.text, 'removed') });
  }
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

/** Where an agent drafts the new text of a person's file, for `aep upgrade` to show as a diff: never committed. */
const draftOf = (repo, name) => path.join(repo, '.aep', 'scratch', 'upgrade', ...name.replace(/^~\//, 'home/').split('/'));

/** The whole change of one item: its lines, then those of the file that goes with it. */
const changeOf = (item) => [
  ...(item.next === null ? [`${item.name}, removed:`, ...item.text.replace(/\n$/, '').split('\n').map((line) => `-${line}`)] : diffOf(item.text, item.next)),
  ...(item.drop ? ['', `${item.drop.name}, removed:`, ...item.drop.text.replace(/\n$/, '').split('\n').map((line) => `-${line}`)] : []),
];

/** `aep upgrade --apply "<file>@<id>,..."`: writes the new text of the files named, or removes the file, where it is still the change the list showed. */
export function rewrite(root, names, { at = path.dirname(root) } = {}) {
  const all = rewrites(path.dirname(root), at).out;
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
      if (item.next === null) fs.rmSync(item.file);
      else fs.writeFileSync(item.file, item.next.replace(/\n/g, item.eol), 'utf8');
      // Only once its words are in the file that keeps them.
      if (item.drop) fs.rmSync(item.drop.file);
      fs.rmSync(draftOf(path.dirname(root), item.name), { force: true });
    } catch (error) {
      const text = `${item.name} could not be written (${error.code ?? error.message})${written.length ? `; written before it: ${written.join(', ')}` : ', and nothing else was'}`;
      return { stop: text, text: `${lines.join('\n')}${text}\n`, summary: text };
    }
    written.push(item.name);
    lines.push(`${item.name}:`, ...changeOf(item).map((line) => `  ${line}`), '');
  }
  const gone = wanted.flatMap(({ item }) => [...(item.next === null ? [item.name] : []), ...(item.drop ? [item.drop.name] : [])]);
  const summary = [written.length > wanted.filter(({ item }) => item.next === null).length ? `wrote ${wanted.filter(({ item }) => item.next !== null).map(({ item }) => item.name).join(', ')}` : '', gone.length ? `removed ${gone.join(', ')}` : ''].filter(Boolean).join('; ');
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

  // What an older release's folders still hold that is not AEP's: git may have no copy, so the main checkout's count too.
  // One an upgrade copied from there goes by itself once that has merged.
  const main = path.join(at, path.basename(root));
  const waits = new Set(carriedNotes(main).filter((one) => (path.relative(one.surface, repo) === '' || path.relative(at, repo) === '') && stillThere(one)).map((one) => one.from));
  const kept = new Map((path.relative(main, root) === '' ? [] : leftInRetired(main, Object.keys(RETIRED_PER_CLONE)).filter((rel) => !waits.has(rel))).map((rel) => [rel, path.join(main, ...rel.split('/'))]));
  for (const rel of leftInRetired(root)) kept.set(rel, path.join(root, ...rel.split('/')));
  if (kept.size) add('repository', `${plural(kept.size, 'file')} of yours ${kept.size > 1 ? 'are' : 'is'} in a folder of .aep/ this release has no use for: ${some([...kept.values()])}`, 'install.mjs --update brings each into this release\'s structure, then fit it to its template', { files: [...kept.values()] });

  // The repository's files.
  const { out: texts, skipped, yours } = rewrites(repo, at);
  // Where something else would hide AGENTS.md still, the entry file stays, and imports it.
  if (!imports(repo) && !texts.some((item) => item.next === null || item.drop)) {
    const entry = fs.existsSync(path.join(repo, 'CLAUDE.md')) ? 'CLAUDE.md' : '.claude/CLAUDE.md';
    const text = plain(path.join(repo, ...entry.split('/')))?.text ?? '';
    add('repository', `${entry} does not import AGENTS.md, so Claude Code does not load it`, insideLink(repo, entry) ? 'its folder is a link, which AEP does not write through: add the import there by hand, or a CLAUDE.md with the one line @AGENTS.md' : 'install.mjs --update --claude-md adds the one line, every other byte kept', { file: entry, diff: diffOf(text, ended(text, entry === 'CLAUDE.md' ? '@AGENTS.md\n' : '@../AGENTS.md\n')) });
  }
  unseen.push(...skipped);
  look.push(...yours);
  const offer = (item) => add(item.where, `${item.name}${item.beside ? ` (${item.beside})` : ''} ${item.why.join(', and ')}`, `aep upgrade --apply "${item.name}@${item.id}"`, { file: item.name, diff: changeOf(item) });
  texts.filter((item) => item.where === 'repository').forEach(offer);
  if (/^_(?:Replace this line with|Name the command that checks)/m.test(read(path.join(repo, CANONICAL_ENTRYPOINT)) ?? '')) add('repository', 'AGENTS.md still has the blanks AEP left in it', `say what this project is and the command that checks a change: ${DRAFT}`, { file: CANONICAL_ENTRYPOINT });
  else if (fs.existsSync(path.join(repo, CANONICAL_ENTRYPOINT)) && !openingOf(read(path.join(repo, CANONICAL_ENTRYPOINT)) ?? '')) add('repository', 'AGENTS.md does not open with what this project is', `one or two lines on what it is and who it is for, before its first section and with nothing about AEP, since a Claude project is told of it in those words: ${DRAFT}`, { file: CANONICAL_ENTRYPOINT });
  const old = movable(root);
  if (old.length) add('repository', `${old.map((rel) => `.aep/${rel}`).join(' and ')} still hold${old.length > 1 ? '' : 's'} settings, read there until 6.0`, `aep settings --move --apply moves them into .aep/${SETTINGS_FILE}`);
  if (!settingsOf(root).fields.gate) add('repository', 'no gate: is set, so nothing runs the repository\'s own check before an effort closes', `set it in .aep/${SETTINGS_FILE}, the command CI runs, timed here first`);
  const { fields: tests } = settingsOf(root);
  const unsaid = ['quick', 'long'].filter((key) => tests[key] === undefined);
  if (unsaid.length || (tests.long && tests['long-when'] === undefined)) add('repository', `${unsaid.length ? `${unsaid.join(': and ')}: ${unsaid.length > 1 ? 'are' : 'is'} not in the settings` : 'long-when: is not in the settings'}, so nothing says which tests run after each fix, and which take long and when`, `aep settings --tests prints what this repository says of them and of what a merge does: time them, ask the one question it gives, and write the answer in .aep/${SETTINGS_FILE}, empty where there are none`);
  if (!fs.existsSync(path.join(root, 'product.md'))) add('repository', 'there is no .aep/product.md, what the product is and is for', 'draft it from templates/product.template.md for the human to confirm');
  const { have, gone } = paths(repo);
  const checks = checksByPage(root);
  const pages = ownPages(root).map((page) => {
    const text = read(page.file) ?? '';
    return { ...page, text, fields: readArtifact(page.file).fields };
  });
  for (const page of pages) {
    const why = pageProblems(page, page.text, { have, gone }, checks.get(page.rel) ?? []);
    const shape = page.top ? null : olderShape(page.rel, readArtifact(page.file));
    if (shape) why.push(`has an older release's shape: ${shape}`);
    if (why.length) add('repository', `${page.top ? '' : '.aep/'}${page.rel} ${why.join('; ')}`, shape ? `write it again from templates/${page.rel.split('/')[0].replace(/s$/, '')}.template.md, with everything it asks for or says, and why` : 'rewrite those lines against the source', { file: page.rel });
  }
  const untitled = [...visions.filter((item) => !item.title).map((item) => `vision ${item.slug}`), ...efforts.filter((item) => !item.title).map((item) => item.effort)];
  if (untitled.length) add('repository', `${some(untitled)} ha${untitled.length > 1 ? 've' : 's'} no title:, so threads, boards and reports show the words of the directory's name`, 'add title: to each, then give each open thread the name aep status prints');
  const template = PR_TEMPLATES.find((rel) => fs.existsSync(path.join(repo, ...rel.split('/'))));
  if (template) {
    const text = read(path.join(repo, ...template.split('/')));
    // Only one AEP wrote: it ends with the fold, or has the old style's sections.
    if ((/<summary>AEP<\/summary>/.test(text) || /^## \u{1F64B}/mu.test(text)) && (oldStyle(text) || !/^\*\*Merge risk:/m.test(text))) add('repository', `${template} has an older release's sections`, 'write it again from templates/pull-request.template.md');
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
  for (const [what, how] of claudeSettings(roster)) add('machine', what, how);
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
