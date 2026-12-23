// Orients a session at its start: which AEP release this repository runs, the
// board of open efforts and active visions with the effort cap in force, the
// standing preferences, and the user-scope references there are to read.
//
//   node session.mjs      SessionStart: reads the event on stdin, prints
//                         { hookSpecificOutput: { additionalContext, sessionTitle } }
//
// The board comes from the repository's own installed `.aep/scripts/aep.mjs`
// (`boardFor`), so the board has one implementation, the one the repository
// runs. It also names the session: one that starts in an effort's worktree gets
// the effort's name as its title, where the runtime takes one and the person
// gave it none of their own. A repository whose `aep.mjs` lacks `boardFor` still gets the version,
// preferences and references. Outside an AEP repository it says which layout the
// tree has and what to offer, with the same preferences, references and memory
// rule, so no global instructions file has to. A hook that cannot help stays
// out of the way: every failure is silence.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

// Claude Code caps a hook's additional context at 10,000 characters.
const CONTEXT_LIMIT = 9500;
const PREFERENCES_LIMIT = 3000;
const BOARD_LIMIT = 4000;
// Where a full session would pass the limit, what is cut first, and how much of
// each part always stays. The human's own words for this project go last.
const KEEP = { board: 1500, home: 1000, team: 1000, cap: 1200, references: 500, own: 1500 };
// AEP's reasoning-effort scale, lowest first, as contract.mjs has it (this hook imports nothing but Node).
const LEVELS = ['low', 'medium', 'high', 'xhigh', 'max'];

function readInput() {
  try {
    return JSON.parse(fs.readFileSync(0, 'utf8') || '{}');
  } catch {
    return {};
  }
}

function topOf(cwd) {
  try {
    const result = spawnSync('git', ['-C', cwd, 'rev-parse', '--show-toplevel'], { encoding: 'utf8', windowsHide: true });
    return result.status === 0 ? path.resolve(result.stdout.trim()) : null;
  } catch {
    return null;
  }
}

function read(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
}

function frontmatterField(text, field) {
  const block = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/.exec(text ?? '');
  if (!block) return null;
  const line = new RegExp(`^${field}:[ \\t]*["']?([^"'\\r\\n#]*?)["']?[ \\t]*(#.*)?$`, 'm').exec(block[1]);
  return line && line[1] ? line[1] : null;
}

function same(a, b) {
  const norm = (p) => path.resolve(p).replace(/\\/g, '/').toLowerCase();
  return norm(a) === norm(b);
}

/** A heartbeat that missed its time, as a part of its line: the timer may have stopped with the session that held it. */
function overdue(beat) {
  // Its app says when a thread stops, so there is no timer to miss.
  if (beat?.told) return [];
  const last = beat?.last;
  if (last?.timer === 'pause') return ['its heartbeat is paused: once work runs again, run a beat, which sets its timer'];
  if (!last?.overdue) return [];
  return [`its heartbeat is overdue (every ${beat.every}, last ${new Date(last.at).toLocaleString()}): the thread that runs it arms the timer again`];
}

/** One line per open effort and active vision, from whatever `boardFor` returns. */
function boardLines(board, top) {
  const lines = [];
  const efforts = Array.isArray(board?.efforts) ? board.efforts : [];
  const visions = Array.isArray(board?.visions) ? board.visions : [];
  for (const vision of visions) {
    if (typeof vision === 'string') {
      lines.push(`- vision ${vision}`);
      continue;
    }
    const name = vision.vision ?? vision.slug ?? vision.name;
    if (!name) continue;
    const parts = [`vision ${name}`];
    if (vision.title) parts.push(vision.title);
    if (vision.merge === 'auto' || vision.product === 'vision') parts.push(`its efforts may, without asking the human: ${[vision.merge === 'auto' ? 'merge once checks pass' : null, vision.product === 'vision' ? 'make small product decisions' : null].filter(Boolean).join('; ')}`);
    if (vision.name && vision.slug) parts.push(`its thread's name: "${vision.name}"`);
    parts.push(...overdue(vision.beat));
    if (vision.efforts !== undefined) {
      const e = vision.efforts;
      parts.push(typeof e === 'object' && e !== null && 'total' in e ? `${e.done ?? e.closed ?? 0}/${e.total} efforts done` : `efforts: ${Array.isArray(e) ? e.join(', ') : e}`);
    }
    lines.push(`- ${parts.join('; ')}`);
  }
  for (const effort of efforts) {
    const name = effort.effort ?? effort.name;
    if (!name) continue;
    const parts = [`effort ${name}${effort.status ? ` (${effort.status})` : ''}`];
    if (effort.branch && effort.branch !== name) parts.push(`branch ${effort.branch}`);
    const surface = effort.surface && !path.isAbsolute(effort.surface) && board.repo ? path.join(board.repo, effort.surface) : effort.surface;
    if (surface) parts.push(same(surface, top) ? 'surface: this session\'s directory' : `surface ${surface}`);
    const checks = effort.checks;
    if (effort.stage) parts.push(`stage ${typeof effort.stage_label === 'string' ? effort.stage_label : `${effort.stage}${effort.stage_round ? ` ${effort.stage_round}` : ''}`}${effort.measure ? ` (${effort.measure})` : ''}`);
    if (typeof effort.model === 'string') parts.push(`tier ${effort.model}${effort.role && effort.role !== 'builder' ? `, role ${effort.role}` : ''}`);
    if (checks && typeof checks === 'object' && checks.total) parts.push(`checks ${checks.ticked ?? checks.done ?? 0}/${checks.total} ticked`);
    if (effort.effort_level) {
      const above = effort.cap && LEVELS.indexOf(effort.effort_level) > LEVELS.indexOf(effort.cap);
      parts.push(`effort ${effort.effort_level}${above ? `, above its cap, ${effort.cap}: it runs at ${effort.cap} until the human raises the cap` : ''}`);
    }
    if (effort.vision) parts.push(`vision ${effort.vision}`);
    if (surface && same(surface, top)) parts.push(typeof effort.may === 'string' ? `without asking the human you may ${effort.may}` : effort.may === null ? 'the human merges it' : null);
    if (effort.name && effort.effort) parts.push(surface && same(surface, top) ? `this thread's name: "${effort.name}"; where it has another, rename it now (skills/effort/runtimes)` : `its thread's name: "${effort.name}"`);
    parts.push(...overdue(effort.beat));
    if (effort.next) parts.push(`next: ${effort.next}`);
    lines.push(`- ${parts.filter(Boolean).join('; ')}`);
  }
  for (const item of Array.isArray(board?.prototypes) ? board.prototypes : []) {
    if (typeof item?.name !== 'string') continue;
    const here = item.surface && same(item.surface, top);
    lines.push(`- ${item.name}: ${item.status === 'ready' ? `the human can try it: ${item.try}` : item.status === 'built from' ? `${item.used_by.join(', ')} built from it` : 'being built'}; ${here ? 'surface: this session\'s directory; it follows skills/prototype, not an effort\'s rules, and never merges' : `surface ${item.surface ?? 'none'}`}`);
  }
  const left = Array.isArray(board?.to_try) ? board.to_try.filter((item) => item?.effort && Array.isArray(item.checks)) : [];
  if (left.length) lines.push(`- merged, and waiting for the human to try: ${left.map((item) => `${item.effort}: ${item.checks.join('; ')}`).join('. ')} (aep tried <effort> once they have)`);
  // The disk, where it needs attention: low space, long paths off, what
  // finished efforts left, drive letters into the project.
  const warnings = Array.isArray(board?.disk?.warnings) ? board.disk.warnings : [];
  for (const warning of warnings) if (typeof warning === 'string') lines.push(`- disk: ${warning}`);
  return lines;
}

/** The effort cap and the model roster, said every session so neither is a ceiling nobody saw. */
function capLines(board) {
  const cap = board?.effort_cap;
  if (typeof cap?.notice !== 'string') return [];
  const problems = Array.isArray(cap.problems) ? cap.problems.filter((item) => typeof item === 'string') : [];
  const lines = [cap.notice, ...problems.map((problem) => `settings: ${problem}`)];
  const models = board?.models;
  if (typeof models?.text === 'string') {
    lines.push(`Models, from your roster: ${models.text}. Shared files name roles, tiers and levels, never a model: pick each agent's model with node .aep/scripts/aep.mjs route <effort> --role <role> --log, which logs it in the effort's local log.`);
    const gaps = [...(Array.isArray(models.gaps) ? models.gaps : []), ...(Array.isArray(models.problems) ? models.problems : [])];
    const mapping = Array.isArray(models.mapping) ? models.mapping.filter((item) => item && typeof item.role === 'string') : [];
    if (mapping.length) lines.push(`Models in use: ${mapping.map((item) => `${item.role} ${item.tier} \u2192 ${item.model ?? 'the runtime\'s own'}${item.model && item.ran_tier && item.ran_tier !== item.tier ? ` at ${item.ran_tier}` : ''}`).join('; ')}.`);
    if (models.from === 'none') lines.push('models: no model roster in your settings: propose one with /aep:manage from the models this person can reach, and write it only once the human confirms it');
    for (const gap of gaps) if (typeof gap === 'string') lines.push(`models: ${gap}`);
  }
  return lines;
}

/**
 * What to offer where AEP does not run: the layout a tree has decides it. The
 * markers are the ones install refuses to overwrite.
 */
function layoutNote(top) {
  // A home-directory repository holds the AEP home itself, which is no install.
  if (fs.existsSync(path.join(top, '.aep')) && !same(path.join(top, '.aep'), aepHome())) return 'This repository has an .aep/ without protocol.md: an older or broken AEP install. Offer /aep:manage, which reads it and upgrades it.';
  if (fs.existsSync(path.join(top, '.claude', 'tenure.md'))) return 'This repository runs Tenure, not AEP. AEP has no automated path from it: say so, and let the human decide what carries across.';
  const legacy = [];
  for (const runtime of ['.claude', '.cursor', '.codex']) {
    for (const marker of ['protocol.md', 'policies', 'decisions', 'designs']) {
      if (fs.existsSync(path.join(top, runtime, marker))) legacy.push(`${runtime}/${marker}`);
    }
  }
  if (legacy.length) return `This repository runs AEP 1.x (${legacy.join(', ')}). Offer /aep:manage, which upgrades it through 4.15 first.`;
  return 'AEP does not run in this repository. Offer /aep:install once; if the human declines, work normally and do not offer it again this session.';
}

/**
 * Whether this project takes settings files: its release reads them from 5.7,
 * when its `.aep/.gitignore` began to cover a person's own. Anywhere else that
 * file would be one `git add -A` away from a commit.
 */
function takesSettings(top) {
  return [top, mainCheckout(top)].every((at) => /^\*\.local\.md[ \t]*\r?$/m.test(read(path.join(at, '.aep', '.gitignore')) ?? ''));
}

/** Where knowledge goes, for every runtime: never into the runtime's own memory. */
function memoryNote(home, top) {
  const preference = top && takesSettings(top)
    ? `Write a preference of the human's as one dated line under the settings: in ${homeSettings(home)} where it holds in every project, in ${path.join(mainCheckout(top), '.aep', 'settings.local.md')} where it is theirs for this project, and in .aep/settings.md, as a change to commit, where it is the whole team's.`
    : `Write standing preferences to ${homeSettings(home)}, one dated line each.`;
  return `${preference} Machine and tool facts go to ${path.join(home, 'references')} and project knowledge to the repository's .aep/; never to this runtime's own memory, which no other runtime or agent sees.`;
}

async function board(top) {
  const script = path.join(top, '.aep', 'scripts', 'aep.mjs');
  if (!fs.existsSync(script)) return { rows: [], cap: [], name: null };
  try {
    const aep = await import(pathToFileURL(script).href);
    if (typeof aep.boardFor !== 'function') return { rows: [], cap: [], name: null };
    const found = await aep.boardFor(top);
    const here = (found?.efforts ?? []).find((effort) => effort?.effort && effort.surface && same(path.resolve(found.repo ?? top, effort.surface), top));
    return { rows: boardLines(found, top), cap: capLines(found), name: typeof here?.name === 'string' ? here.name : null };
  } catch {
    return { rows: [], cap: [], name: null };
  }
}

function aepHome() {
  return process.env.AEP_HOME || path.join(os.homedir(), '.aep');
}

/** The human's own settings file: `settings.md`, else the `profile.md` releases before 5.7 wrote. */
function homeSettings(home) {
  const now = path.join(home, 'settings.md');
  const old = path.join(home, 'profile.md');
  return !fs.existsSync(now) && fs.existsSync(old) ? old : now;
}

/** The main checkout of the one at `top`: a person's own file for the project is kept there once, not per worktree. */
function mainCheckout(top) {
  if (!mains.has(top)) mains.set(top, askedMain(top));
  return mains.get(top);
}

const mains = new Map();
function askedMain(top) {
  try {
    const result = spawnSync('git', ['-C', top, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8', windowsHide: true });
    const common = result.status === 0 ? path.resolve(result.stdout.trim()) : '';
    return path.basename(common) === '.git' ? path.dirname(common) : top;
  } catch {
    return top;
  }
}

/** The preferences a settings file holds below its values, or null. */
function preferences(file) {
  const text = read(file);
  // The values are read by the scripts and summed up above: shown here they
  // would push the preferences themselves past the limit.
  const body = (text ?? '').replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/, '').trim();
  if (!body) return null;
  return body.length > PREFERENCES_LIMIT ? `${body.slice(0, PREFERENCES_LIMIT)}\n(cut at ${PREFERENCES_LIMIT} characters; the rest is in ${file})` : body;
}

function references(home) {
  const dir = path.join(home, 'references');
  let names;
  try {
    names = fs.readdirSync(dir).filter((name) => name.endsWith('.md')).sort();
  } catch {
    return [];
  }
  return names.map((name) => {
    const version = frontmatterField(read(path.join(dir, name)), 'version');
    return version ? `${name} (version ${version})` : name;
  });
}

async function main() {
  const input = readInput();
  const cwd = input.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const git = topOf(cwd);
  const top = git ?? path.resolve(cwd);
  const protocol = read(path.join(top, '.aep', 'protocol.md'));
  const home = aepHome();
  if (protocol === null) {
    const sections = git ? [layoutNote(top)] : [];
    standing(sections, home);
    emit(sections);
    return;
  }

  const version = frontmatterField(protocol, 'version') ?? frontmatterField(protocol, 'aep');
  const sections = [`AEP${version ? ` ${version}` : ''} runs in this repository. Its rules and loop start at .aep/protocol.md.`];
  if (read(path.join(top, '.aep', 'product.md')) !== null) sections.push('The product\'s own vision is .aep/product.md: read it before a vision or an effort starts.');

  const { rows, cap, name } = await board(top);
  if (cap.length) sections.push({ keep: 'cap', text: cap.join('\n'), rest: 'node .aep/scripts/aep.mjs status shows it' });
  if (rows.length) {
    let text = rows.join('\n');
    if (text.length > BOARD_LIMIT) text = `${text.slice(0, BOARD_LIMIT)}\n(cut; node .aep/scripts/aep.mjs status shows the rest)`;
    sections.push({ keep: 'board', text: `Open work:\n${text}`, rest: 'node .aep/scripts/aep.mjs status shows it' });
  }

  standing(sections, home, top);
  emit(sections, titleFor(input, name));
}

/** The title to give this session: its effort's name, unless it has that one or one a person chose. */
function titleFor(input, name) {
  const now = typeof input.session_title === 'string' ? input.session_title.trim() : '';
  const ours = /^(?:#\d+|Vision \S+)(?: \u00b7 |$)/.test(now);
  return name && name !== now && (!now || ours) ? name : null;
}

/** The preferences, general ones first so a project's own come last and win; the references; the memory rule. */
function standing(sections, home, top = null) {
  const text = preferences(homeSettings(home));
  if (text) sections.push({ keep: 'home', text: `The human's standing preferences, from ${homeSettings(home)}:\n${text}` });
  // A project's files are shown where they hold a preference, not for a heading alone.
  for (const [file, whose, keep] of top ? [[path.join(top, '.aep', 'settings.md'), 'This project\'s preferences', 'team'], [path.join(mainCheckout(top), '.aep', 'settings.local.md'), 'The human\'s own for this project', 'own']] : []) {
    const own = preferences(file);
    if (own && /^[-*] /m.test(own)) sections.push({ keep, text: `${whose}, which win over those above, from ${file}:\n${own}` });
  }
  const refs = references(home);
  if (refs.length) sections.push({ keep: 'references', text: `User-scope references in ${path.join(home, 'references')}, to read when the tool comes up: ${refs.join(', ')}.`, rest: 'that folder has the others' });
  sections.push(memoryNote(home, top));
}

/**
 * The sections as one text within the limit. A plain section stays whole; a
 * part with `keep` is cut, in `KEEP`'s order, by about as much as the whole is
 * over and at the end of a line or a word where one is near, so the preferences that win and the note on where to write
 * the next one are never what falls off the end.
 */
function fitted(sections) {
  const parts = sections.map((item) => (typeof item === 'string' ? { text: item } : { ...item }));
  const length = () => parts.reduce((sum, part) => sum + part.text.length + 2, 0);
  for (const name of Object.keys(KEEP)) {
    const part = parts.find((item) => item.keep === name);
    const over = length() - CONTEXT_LIMIT;
    if (!part || over <= 0) continue;
    const note = `\n(cut to fit; ${part.rest ?? 'its file has the rest'})`;
    const room = Math.max(KEEP[name], part.text.length - over - note.length);
    if (room + note.length >= part.text.length) continue;
    // Never below what always stays, and never far back for a long line's start.
    const least = Math.max(KEEP[name], room - 200);
    const at = ['\n', ' '].map((mark) => part.text.lastIndexOf(mark, room)).find((index) => index >= least) ?? room;
    part.text = `${part.text.slice(0, at)}${note}`;
  }
  return parts.map((part) => part.text).join('\n\n');
}

function emit(sections, title = null) {
  let context = fitted(sections);
  if (context.length > CONTEXT_LIMIT) context = `${context.slice(0, CONTEXT_LIMIT)}\n(cut)`;
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: context, ...(title ? { sessionTitle: title } : {}) } }));
}

main().catch(() => {});
