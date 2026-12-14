// Orients a session at its start: which AEP release this repository runs, the
// board of open efforts and active visions with the effort cap in force, the
// human's standing profile, and the user-scope references there are to read.
//
//   node session.mjs      SessionStart: reads the event on stdin, prints
//                         { hookSpecificOutput: { additionalContext } }
//
// The board comes from the repository's own installed `.aep/scripts/aep.mjs`
// (`boardFor`), so the board has one implementation, the one the repository
// runs. Outside an AEP repository the hook says nothing, and a repository whose
// `aep.mjs` lacks `boardFor` still gets the version, profile and references.
// A hook that cannot help stays out of the way: every failure is silence.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

// Claude Code caps a hook's additional context at 10,000 characters.
const CONTEXT_LIMIT = 9500;
const PROFILE_LIMIT = 3000;
const BOARD_LIMIT = 4000;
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
    if (effort.stage) parts.push(`stage ${effort.stage}${effort.stage_round ? ` ${effort.stage_round}` : ''}${effort.measure ? ` (${effort.measure})` : ''}`);
    if (checks && typeof checks === 'object' && checks.total) parts.push(`checks ${checks.ticked ?? checks.done ?? 0}/${checks.total} ticked`);
    if (effort.effort_level) {
      const above = effort.cap && LEVELS.indexOf(effort.effort_level) > LEVELS.indexOf(effort.cap);
      parts.push(`effort ${effort.effort_level}${above ? `, above its cap, ${effort.cap}: it runs at ${effort.cap} until the human raises the cap` : ''}`);
    }
    if (effort.vision) parts.push(`vision ${effort.vision}`);
    if (effort.next) parts.push(`next: ${effort.next}`);
    lines.push(`- ${parts.join('; ')}`);
  }
  // The disk, where it needs attention: low space, long paths off, what
  // finished efforts left, drive letters into the project.
  const warnings = Array.isArray(board?.disk?.warnings) ? board.disk.warnings : [];
  for (const warning of warnings) if (typeof warning === 'string') lines.push(`- disk: ${warning}`);
  return lines;
}

/** The effort cap, said every session so it is never a ceiling nobody saw. */
function capLines(board) {
  const cap = board?.effort_cap;
  if (typeof cap?.notice !== 'string') return [];
  const problems = Array.isArray(cap.problems) ? cap.problems.filter((item) => typeof item === 'string') : [];
  return [cap.notice, ...problems.map((problem) => `effort cap: ${problem}`)];
}

async function board(top) {
  const script = path.join(top, '.aep', 'scripts', 'aep.mjs');
  if (!fs.existsSync(script)) return { rows: [], cap: [] };
  try {
    const aep = await import(pathToFileURL(script).href);
    if (typeof aep.boardFor !== 'function') return { rows: [], cap: [] };
    const found = await aep.boardFor(top);
    return { rows: boardLines(found, top), cap: capLines(found) };
  } catch {
    return { rows: [], cap: [] };
  }
}

function aepHome() {
  return process.env.AEP_HOME || path.join(os.homedir(), '.aep');
}

function profile(home) {
  const file = path.join(home, 'profile.md');
  const text = read(file);
  if (!text?.trim()) return null;
  const body = text.trim();
  return body.length > PROFILE_LIMIT ? `${body.slice(0, PROFILE_LIMIT)}\n(cut at ${PROFILE_LIMIT} characters; the rest is in ${file})` : body;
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
  const top = topOf(cwd) ?? path.resolve(cwd);
  const protocol = read(path.join(top, '.aep', 'protocol.md'));
  if (protocol === null) return;

  const version = frontmatterField(protocol, 'version') ?? frontmatterField(protocol, 'aep');
  const sections = [`AEP${version ? ` ${version}` : ''} runs in this repository. Its rules and loop start at .aep/protocol.md.`];
  if (read(path.join(top, '.aep', 'product.md')) !== null) sections.push('The product\'s own vision is .aep/product.md: read it before a vision or an effort starts.');

  const { rows, cap } = await board(top);
  if (cap.length) sections.push(cap.join('\n'));
  if (rows.length) {
    let text = rows.join('\n');
    if (text.length > BOARD_LIMIT) text = `${text.slice(0, BOARD_LIMIT)}\n(cut; node .aep/scripts/aep.mjs status shows the rest)`;
    sections.push(`Open work:\n${text}`);
  }

  const home = aepHome();
  const standing = profile(home);
  if (standing) sections.push(`The human's standing preferences, from ${path.join(home, 'profile.md')}:\n${standing}`);
  const refs = references(home);
  if (refs.length) sections.push(`User-scope references in ${path.join(home, 'references')}, to read when the tool comes up: ${refs.join(', ')}.`);

  let context = sections.join('\n\n');
  if (context.length > CONTEXT_LIMIT) context = `${context.slice(0, CONTEXT_LIMIT)}\n(cut)`;
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: context } }));
}

main().catch(() => {});
