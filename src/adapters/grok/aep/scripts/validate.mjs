// Validates a `.aep/` tree against the artifact contract.
//
// Two grades. A failure is a defect in the tree a script can see: a missing
// `use-when`, a link to nothing, a stale index. A warning is something to look
// at that is not wrong on its face: a link into a path AEP retired, a reference
// with no version to check, per-clone state left by 4.x. A 4.x effort (tickets,
// a plan, a log, `lane:`, `# Acceptance Criteria`) is valid history and is not
// read for defects: it records what was reviewed, and an upgrade never edits it.
//
// One check looks outside the tree: an artifact written to the repository root
// instead of into `.aep/` is absent to a walk that starts at the root, so
// `checkStrays` reads the root's immediate children. It reports; it never moves
// anything.
//
//   node validate.mjs [--root <path-to-.aep>] [--quiet]

import fs from 'node:fs';
import path from 'node:path';
import {
  LOCAL_SUFFIX,
  isLocalFile,
  isMain,
  FORBIDDEN_DIRS,
  VISION_STATUSES,
  PER_CLONE_DIRS,
  PROTOCOL_DIRS,
  REFERENCE_FIELDS,
  REPOSITORY_DIRS,
  SETTINGS_FILE,
  RETIRED,
  RETIRED_FIELDS,
  RETIRED_PER_CLONE, carriedFrom, leftInRetired, linksInRetired,
  SPEC_STATUSES,
  MERGE_MODES,
  ALLOW_KINDS,
  EFFORT_LEVELS,
  EFFORT_CAPS,
  MODEL_TIERS,
  capOf,
  isModelTier,
  isRole,
  roleMinimum,
  tierRank,
  PRODUCT_MODES,
  badHeartbeat,
  HEARTBEAT_SAYS,
  measuresOf,
  parseStage, TIME_SAYS, timesOf,
  STAGES,
  isNonEmptyString,
  isProtocolPath,
  isRepositoryNote,
  isRetiredFile,
  readArtifact,
  resolveAepRoot,
  retiredSuccessor,
  toPosix,
  useWhenProblems,
  useWhenRequired,
  walk,
  wikiLinks,
} from './contract.mjs';
import { badTitle } from './style.mjs';
import { render as renderIndex } from './index.mjs';

/** Resolves a `[[link]]` against the tree: a `.md` file, or a directory. */
function linkResolves(root, target) {
  const base = path.join(root, ...target.split('/'));
  return fs.existsSync(`${base}.md`) || fs.statSync(base, { throwIfNoEntry: false })?.isDirectory();
}

/** `[[a]]` into a retired path, phrased with its successor. */
function retiredLink(target) {
  const next = retiredSuccessor(target);
  return next === null
    ? `[[${target}]] points into a path AEP retired with no successor. Drop the link`
    : `[[${target}]] points into a path AEP retired. Point it at [[${next}]]`;
}

/** The skill a 4.x note sat beside, where that skill is retired: `skills/implement/x.md` -> its successor. */
function noteBesideRetired(rel) {
  const parts = rel.split('/');
  if (parts.length !== 3 || parts[0] !== 'skills') return null;
  const skill = `skills/${parts[1]}.md`;
  return Object.hasOwn(RETIRED, skill) && !isProtocolPath(skill) ? (RETIRED[skill] ?? 'rules/') : null;
}

/** Whether the effort holding `rel` is closed: its spec says `implemented`. */
function closedEffort(root, rel) {
  const parts = rel.split('/');
  if (parts[0] !== 'efforts' || parts.length < 3) return false;
  const spec = path.join(root, 'efforts', parts[1], 'spec.md');
  if (!fs.existsSync(spec)) return false;
  // Implemented, or stopped: `aep close --stop` leaves `- stopped: <reason>`
  // under `# Needs you`, and a stopped effort is as settled as a finished one.
  const artifact = readArtifact(spec);
  return artifact.fields?.status === 'implemented'
    || /^# Needs you\s*$(?:(?!^# )[\s\S])*?^[-*]\s+stopped:/m.test(artifact.body);
}

function checkArtifact(root, file, out) {
  const rel = toPosix(root, file);
  const top = rel.includes('/') ? rel.split('/')[0] : '';
  const history = top === 'efforts';
  out.checked += 1;

  // A protocol directory holds what the protocol ships, a note beside a shipped
  // skill, and nothing else. An older file the upgrade has not removed yet is
  // named as that, because the remedy differs from a stray's.
  if (PROTOCOL_DIRS.includes(top) && !isProtocolPath(rel) && (!isRepositoryNote(rel) || isRetiredFile(root, rel))) {
    if (isRetiredFile(root, rel)) {
      out.warn(rel, `was shipped by an earlier release and has been retired${RETIRED[rel] ? `; ${RETIRED[rel]} replaced it` : ''}. Run the AEP update, which removes it`);
    } else if (noteBesideRetired(rel)) {
      out.warn(rel, `is a note beside a skill AEP retired, so nothing reaches it. Move it beside ${noteBesideRetired(rel)}, or into rules/`);
    } else if (rel.endsWith('.md')) {
      out.fail(rel, `${top}/ holds only what the protocol ships, and this release ships no such file. ` +
        'Repository-owned governance belongs under rules/, orientation under contexts/, and tool notes under references/');
    }
  }
  // A person's own file is never the repository's defect: check warns of what it may not set.
  if (!rel.endsWith('.md') || isLocalFile(rel)) return;

  const artifact = readArtifact(file);
  const { fields } = artifact;
  const isSpec = /^efforts\/[^/]+\/spec\.md$/.test(rel);
  const isVision = /^visions\/[^/]+\.md$/.test(rel);

  if (history && !isSpec) return;

  if (!artifact.hasFrontmatter) {
    if (useWhenRequired(rel) || isSpec || isVision) {
      out.fail(rel, isSpec || isVision ? 'no frontmatter. It declares at least status' : 'no frontmatter. Every Markdown artifact under .aep/ declares a use-when');
    }
    return;
  }
  for (const error of artifact.errors) out.fail(rel, `frontmatter ${error}`);

  const retired = RETIRED_FIELDS.filter((field) => fields[field] !== undefined);
  if (retired.length > 0 && isProtocolPath(rel)) {
    out.fail(rel, `carries retired frontmatter: ${retired.join(', ')}`);
  }

  if (useWhenRequired(rel) && !isNonEmptyString(fields['use-when'])) {
    out.fail(rel, 'requires use-when. Without it this artifact can never be selected');
  }
  // Wherever one is present it must be a trigger. Selection rests on this one
  // field, so the field is checked rather than trusted.
  if (fields['use-when'] !== undefined && !history) {
    const heading = (artifact.body.match(/^#\s+(.+)$/m) ?? [])[1] ?? '';
    for (const problem of useWhenProblems(fields['use-when'], { heading, name: path.basename(rel, '.md'), directory: top })) {
      out.fail(rel, `use-when ${problem}`);
    }
  }

  const came = ['contexts', 'rules', 'references'].includes(top) ? carriedFrom(artifact.body) : null;
  if (came) out.warn(rel, `came from ${came.from} of an older AEP and is not yet in this release's shape: fit it to ${came.template}, keep what it says and why, check it against the code, then delete the line on top`);

  if (top === 'contexts' && rel.split('/').length > 3) {
    out.fail(rel, 'a context sits at contexts/<area>.md or contexts/<project>/<area>.md, no deeper');
  }

  if (top === 'references' && !rel.slice('references/'.length).includes('/')) {
    const missing = REFERENCE_FIELDS.required.filter((field) => !isNonEmptyString(fields[field]));
    if (missing.length > 0) {
      out.warn(rel, `declares no ${missing.join(' or ')}. A reference pinned to the tool version it was verified against, and where, is one check can flag when the tool moves on`);
    }
  }

  // `status` means something on a spec and a vision, and nowhere else.
  if (isSpec) {
    if (fields.status === undefined) out.fail(rel, 'an effort spec.md declares status');
    else if (!SPEC_STATUSES.includes(fields.status)) out.fail(rel, `status is "${fields.status}", one of: ${SPEC_STATUSES.join(', ')}`);
    if (fields['builds-on'] !== undefined && !Array.isArray(fields['builds-on'])) {
      out.fail(rel, 'builds-on is a YAML array of efforts, by directory or number');
    }
  } else if (isVision) {
    if (!VISION_STATUSES.includes(fields.status)) out.fail(rel, `a vision declares status, one of: ${VISION_STATUSES.join(', ')}`);
  } else if (/^prototypes\/[^/]+\/prototype\.md$/.test(rel.replace(/^\.aep\//, ''))) {
    if (!['building', 'ready'].includes(fields.status)) out.fail(rel, 'a prototype declares status: building or ready');
  } else if (fields.status !== undefined && !history) {
    out.fail(rel, 'status is legal only on an effort spec.md, a vision or a prototype');
  }
  if ((isSpec || isVision) && fields.merge !== undefined && !MERGE_MODES.includes(fields.merge)) {
    out.fail(rel, `merge is "${fields.merge}", one of: ${MERGE_MODES.join(', ')}`);
  }
  // A grant names its act exactly: a misspelt one would grant nothing and say so nowhere.
  // One bare act (`allow: stack`) reads as a list of one, as the guard and
  // `aep open` read it.
  if ((isSpec || isVision) && fields.allow !== undefined && fields.allow !== null && fields.allow !== '') {
    for (const kind of [].concat(fields.allow).map(String).filter((name) => !ALLOW_KINDS.includes(name))) {
      out.fail(rel, `allow names "${kind}", not an act: one of ${ALLOW_KINDS.join(', ')}`);
    }
  }
  // How hard an effort is, on AEP's scale: a spec says low, medium or high, and
  // nothing else, so a typo never reads as a level a tool might take.
  if (isSpec && fields.effort !== undefined && !EFFORT_CAPS.includes(fields.effort)) {
    out.fail(rel, `effort is "${fields.effort}", one of: ${EFFORT_CAPS.join(', ')}`);
  }
  // A spec names a model tier, never a model, so a person's roster can move
  // every effort to a new model at once.
  if ((isSpec || isVision) && fields.model !== undefined && !isModelTier(fields.model)) {
    out.fail(rel, `model is "${fields.model}": a shared file names a tier, ${MODEL_TIERS.join(', ')}, never a model or a provider; each person's roster maps tiers to models`);
  } else if ((isSpec || isVision) && fields.model !== undefined && tierRank(fields.model) < tierRank(roleMinimum('builder'))) {
    // A model choice must never be what fails: whatever designs, builds,
    // debugs, reviews or judges runs on strong or above. Mechanical work takes
    // fast from its role's blueprint (role: mechanical), so no spec says it.
    out.fail(rel, `model is "${fields.model}", below a builder's minimum, ${roleMinimum('builder')}: fast is only for scouts, lookups and mechanical work a check verifies, which take it from their role (role: mechanical)`);
  }
  if (isSpec && fields.role !== undefined && !isRole(fields.role)) {
    out.fail(rel, `role is "${fields.role}": one lowercase word for the kind of work (builder, or a specialist such as 3d or ui), never a model or a provider`);
  }
  // The review record: `aep review` writes the head a round read and the
  // rounds spent in the build, two at most; `aep land` refuses past them.
  if (isSpec && fields.reviewed !== undefined && !(typeof fields.reviewed === 'string' && /^[0-9a-f]{7,40}$/i.test(fields.reviewed))) {
    out.fail(rel, `reviewed is "${fields.reviewed}": the commit the last review round read, as aep review writes it`);
  }
  if (isSpec && fields.rounds !== undefined && !(/^\d+$/.test(String(fields.rounds)) && Number(fields.rounds) <= 2)) {
    out.fail(rel, `rounds is "${fields.rounds}": the review rounds spent in this build, 0 to 2. A change to the spec itself raises build: and restarts it`);
  }
  // A spec's build: is raised only when the spec itself changes mid-effort,
  // which buys a fresh pair of review rounds.
  if (isSpec && fields.build !== undefined && !(Number.isInteger(Number(fields.build)) && Number(fields.build) >= 1)) {
    out.fail(rel, `build is "${fields.build}": a whole number from 1, raised only when the spec changes mid-effort`);
  }
  // The project's agent settings: a cap that can only lower, and a default tier.
  if (rel === SETTINGS_FILE || rel === 'rules/agents.md') {
    if (capOf(fields) !== undefined && !EFFORT_CAPS.includes(capOf(fields))) out.fail(rel, `cap is "${capOf(fields)}", a level, one of: ${EFFORT_CAPS.join(', ')} (cap: { level: high })`);
    if (fields.model !== undefined && !isModelTier(fields.model)) out.fail(rel, `model is "${fields.model}": a tier, ${MODEL_TIERS.join(', ')}, never a model or a provider`);
    else if (fields.model !== undefined && tierRank(fields.model) < tierRank(roleMinimum('builder'))) out.fail(rel, `model is "${fields.model}", below a builder's minimum, ${roleMinimum('builder')}: fast is only for scouts, lookups and mechanical work`);
  }
  if (isSpec && timesOf(fields.time) === null) out.fail(rel, `time is "${fields.time}": it takes ${TIME_SAYS}`);
  if (isSpec && fields.stage !== undefined && !parseStage(fields.stage)) {
    out.fail(rel, `stage is "${fields.stage}", one of: ${STAGES.join(', ')} (review may carry its round: review 2)`);
  }
  if (isVision && capOf(fields) !== undefined && !EFFORT_CAPS.includes(capOf(fields))) {
    out.fail(rel, `cap is "${capOf(fields)}", a level, one of: ${EFFORT_CAPS.join(', ')} (cap: { level: high })`);
  }
  if ((isVision || isSpec || rel === SETTINGS_FILE) && badHeartbeat(fields, rel)) {
    const said = typeof fields.heartbeat === 'string' ? fields.heartbeat : JSON.stringify(fields.heartbeat);
    out.fail(rel, `heartbeat is "${said}": ${HEARTBEAT_SAYS}`);
  }
  if ((isVision || isSpec) && badTitle(fields.title)) out.fail(rel, badTitle(fields.title));
  if (isSpec) for (const problem of measuresOf(fields).problems) out.fail(rel, problem);
  if (isSpec && fields.grants !== undefined && !['own', 'vision'].includes(fields.grants)) {
    out.fail(rel, `grants is "${fields.grants}", one of: vision, own`);
  }
  const deciders = isVision ? PRODUCT_MODES.vision : PRODUCT_MODES.effort;
  if ((isSpec || isVision) && fields.product !== undefined && !deciders.includes(fields.product)) {
    out.fail(rel, `product is "${fields.product}", one of: ${deciders.join(', ')}`);
  }

  // A closed effort is settled history: its links describe the release it was
  // built under, and warning about them on every check would bury real ones.
  const settled = history && closedEffort(root, rel);
  for (const target of wikiLinks(artifact.body)) {
    if (settled || linkResolves(root, target)) continue;
    if (retiredSuccessor(target) !== undefined) out.warn(rel, retiredLink(target));
    else if (history) out.warn(rel, `[[${target}]] resolves to nothing. An effort is history, so this is not a failure`);
    else out.fail(rel, `[[${target}]] resolves to nothing. Repair it or report it, never invent the target`);
  }
}

/** What a person keeps for themselves in a project, by name, as .gitignore covers it. */
const LOCAL_FILES = `*${LOCAL_SUFFIX}`;

function checkStructure(root, out) {
  for (const forbidden of FORBIDDEN_DIRS) {
    if (fs.existsSync(path.join(root, forbidden))) {
      out.fail(`${forbidden}/`, 'this directory was retired and must not exist. Run the AEP update; ' +
        'it removes what AEP shipped there and moves anything of yours into rules/, references/ or contexts/');
    }
  }
  for (const dir of Object.keys(RETIRED_PER_CLONE)) {
    if (!fs.existsSync(path.join(root, dir))) continue;
    const own = leftInRetired(root, [dir]);
    const links = linksInRetired(root, [dir]);
    if (links.length) out.warn(`${dir}/`, `holds ${links.join(', ')}, a link the update leaves alone: move what it is for, then remove the link itself`);
    if (links.length && !own.length) continue;
    out.warn(`${dir}/`, own.length ? `4.x's, and it holds ${own.length} file${own.length > 1 ? 's' : ''} AEP never wrote, which git may have no copy of: ${own.slice(0, 5).join(', ')}${own.length > 5 ? ` and ${own.length - 5} more` : ''}. Run the AEP update, which brings ${own.length > 1 ? 'them' : 'it'} into this release's structure` : '4.x per-clone state that 5.0 no longer uses, and AEP wrote all of it: delete it');
  }
  if (!fs.existsSync(path.join(root, 'protocol.md'))) {
    out.fail('protocol.md', 'missing. It is the bootstrap and everything starts there');
  }

  const ignoreFile = path.join(root, '.gitignore');
  if (!fs.existsSync(ignoreFile)) {
    out.fail('.gitignore', `missing. ${[...PER_CLONE_DIRS.map((dir) => `${dir}/`), LOCAL_FILES].join(', ')} are never committed. Run the AEP update, which writes it`);
  } else {
    const lines = fs.readFileSync(ignoreFile, 'utf8').split(/\r?\n/).map((line) => line.trim());
    for (const entry of [...PER_CLONE_DIRS.map((dir) => `${dir}/`), LOCAL_FILES]) {
      if (!lines.includes(entry)) out.fail('.gitignore', `does not exclude ${entry}. Run the AEP update, which writes it`);
    }
  }

  const effortsDir = path.join(root, 'efforts');
  if (fs.existsSync(effortsDir)) {
    for (const entry of fs.readdirSync(effortsDir, { withFileTypes: true })) {
      if (entry.isDirectory() && !fs.existsSync(path.join(effortsDir, entry.name, 'spec.md'))) {
        out.fail(`efforts/${entry.name}/`, 'an effort has a spec.md');
      }
    }
  }
}

/**
 * Paths under `dir`, relative to it, POSIX, no deeper than `maxDepth`. Capped
 * because this reads a directory belonging to somebody else, where the cap is a
 * bound on a stranger rather than a shortcut.
 */
function shallowFiles(dir, maxDepth) {
  const found = [];
  const visit = (current, prefix, depth) => {
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const rel = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
      if (entry.isFile()) found.push(rel);
      else if (entry.isDirectory() && depth < maxDepth) visit(path.join(current, entry.name), rel, depth + 1);
    }
  };
  visit(dir, '', 1);
  return found;
}

const USE_WHEN_DEPTHS = { skills: 2, agents: 1, templates: 1, rules: 1, references: 1, contexts: 2 };

/**
 * What makes a directory at the repository root AEP's, or null. Recognition is
 * by content and never by name: a repository may keep its own `templates/` or
 * `references/`, and a check firing on those would teach people to ignore it.
 */
function strayEvidence(root, name, dir) {
  if (name === 'efforts') {
    for (const entry of shallowFiles(dir, 2).filter((rel) => rel.endsWith('/spec.md'))) {
      const { fields } = readArtifact(path.join(dir, ...entry.split('/')));
      if (SPEC_STATUSES.includes(fields.status)) return `efforts/${entry} declares status: ${fields.status}`;
    }
    return null;
  }
  if (name === 'scripts') {
    for (const rel of shallowFiles(dir, 1)) {
      if (!isProtocolPath(`scripts/${rel}`)) continue;
      try {
        if (fs.readFileSync(path.join(dir, rel)).equals(fs.readFileSync(path.join(root, 'scripts', rel)))) {
          return `scripts/${rel} is byte-identical to the script this release ships`;
        }
      } catch {
        // Unreadable on either side is no evidence.
      }
    }
    return null;
  }
  if (!USE_WHEN_DEPTHS[name]) return null;
  for (const rel of shallowFiles(dir, USE_WHEN_DEPTHS[name])) {
    if (!rel.endsWith('.md')) continue;
    const artifact = readArtifact(path.join(dir, ...rel.split('/')));
    if (artifact.hasFrontmatter && isNonEmptyString(artifact.fields['use-when'])) return `${name}/${rel} carries a use-when`;
  }
  return null;
}

function checkStrays(root, out) {
  const repository = path.dirname(root);
  if (repository === root || path.basename(root) !== '.aep') return;
  let entries;
  try {
    entries = fs.readdirSync(repository, { withFileTypes: true });
  } catch {
    return;
  }
  const areas = new Set([...PROTOCOL_DIRS, ...REPOSITORY_DIRS]);
  for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (!entry.isDirectory() || !areas.has(entry.name)) continue;
    const evidence = strayEvidence(root, entry.name, path.join(repository, entry.name));
    if (evidence) {
      out.fail(`${entry.name}/`, `sits at the repository root rather than under .aep/, and ${evidence}. ` +
        `It belongs at .aep/${entry.name}/; moving it is yours`);
    }
  }
}

/**
 * Validates the tree at `root`, a `.aep/` directory or the distribution's
 * `src/`. Returns `{ failures, warnings, checked }`; safe to call repeatedly.
 */
export function validateTree(root) {
  const out = {
    failures: [],
    warnings: [],
    checked: 0,
    // A line said twice (one link written twice in a file) is reported once.
    fail(where, message) { const line = `${where}: ${message}`; if (!this.failures.includes(line)) this.failures.push(line); },
    warn(where, message) { const line = `${where}: ${message}`; if (!this.warnings.includes(line)) this.warnings.push(line); },
  };
  const distribution = !fs.existsSync(path.join(root, 'index.md')) && fs.existsSync(path.join(root, 'scripts', 'install.mjs'));

  if (!distribution) {
    checkStructure(root, out);
    checkStrays(root, out);
  }
  const skip = [...PER_CLONE_DIRS, ...Object.keys(RETIRED_PER_CLONE), ...(distribution ? ['adapters', 'seed', 'kit'] : [])];
  for (const file of walk(root, { skip })) {
    const rel = toPosix(root, file);
    // Markdown is what an artifact is; a retired 4.x script is read only to say so.
    if (rel === 'index.md' || !(rel.endsWith('.md') || Object.hasOwn(RETIRED, rel))) continue;
    checkArtifact(root, file, out);
  }

  // The index is derived, so a stale one is a defect in the tree.
  if (!distribution) {
    const indexFile = path.join(root, 'index.md');
    if (!fs.existsSync(indexFile)) out.fail('index.md', 'missing. Run: node .aep/scripts/index.mjs');
    else if (fs.readFileSync(indexFile, 'utf8').replace(/\r\n/g, '\n') !== renderIndex(root)) {
      out.fail('index.md', 'stale. Run: node .aep/scripts/index.mjs');
    }
  }
  return { failures: out.failures, warnings: out.warnings, checked: out.checked };
}

function main() {
  const args = process.argv.slice(2);
  const rootArg = args.includes('--root') ? args[args.indexOf('--root') + 1] : null;
  const quiet = args.includes('--quiet');
  const root = resolveAepRoot(rootArg, import.meta.url);
  if (!root) {
    process.stderr.write('no .aep/ found. Pass --root, or run from a repository that has one\n');
    process.exit(2);
  }
  const { failures, warnings, checked } = validateTree(root);
  if (!quiet || failures.length > 0) {
    for (const warning of warnings) process.stdout.write(`  warn  ${warning}\n`);
  }
  if (failures.length === 0) {
    if (!quiet) process.stdout.write(`${checked} artifacts checked, no failures, ${warnings.length} warning(s)\n`);
    return;
  }
  process.stderr.write(`${checked} artifacts checked, ${failures.length} failure(s):\n\n`);
  for (const failure of failures) process.stderr.write(`  ${failure}\n`);
  process.exit(1);
}

if (isMain(import.meta.url)) main();
