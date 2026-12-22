// Installs the protocol-owned payload into a repository's `.aep/`, and updates
// a tree an earlier release installed.
//
// The one rule that shapes every branch here: an upgrade may replace what the
// protocol owns and never touches what the repository owns. Ownership is a fact
// about location, so a target is overwritten exactly when the manifest in
// `contract.mjs` names it and preserved otherwise. `CLAUDE.md` is the one
// exception, and `installClaudeEntry` says what bounds it.
//
// The 5.0 upgrade removes more than earlier ones did, and each removal is
// bounded by proof that the file is AEP's: a path a 4.x release shipped
// (`RETIRED`), the one file it kept in `position/`, or a reference
// byte-identical to a seed some release wrote (`SEEDED_REFERENCE_HASHES`).
// What the repository itself put in a folder that is gone moves, whole, into the
// one this release has for it (`carry.mjs`). Everything else under `.aep/` stays,
// and what looks out of date in it is reported.
//
//   node install.mjs --into <repo> [--update] [--adapters claude,opencode]
//                     [--automation github] [--claude-md] [--dry-run]

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  CANONICAL_ENTRYPOINT, RETIRED, carriedGlobals, effortCap, effortCapNotice, importEntry, modelRoster, projectAgents, isProtocolPath, isRepositoryNote, isLink, isRetiredFile, mainAep, outsideFences, readArtifact,
  SETTINGS_FILE, retiredSuccessor, toPosix, walk,
} from './contract.mjs';
import { mergeGuardrails, pruneAdapter, renderAdapter, writeAdapter, TARGETS } from './adapters.mjs';
import { writeIndex } from './index.mjs';
import { carryRetired } from './carry.mjs';
import { movable } from './settings.mjs';
import { LONG_PATHS_COMMAND, insideLink, linkTarget, longPathsEnabled, windowsLike } from './disk.mjs';
import {
  AUTOMATIONS as AUTOMATION_SOURCES,
  GITIGNORE_SOURCE,
  NOTICES,
  PAYLOAD_DIRS,
  PAYLOAD_FILES,
  PAYLOAD_SCRIPTS,
  PER_CLONE_DIRS,
  REPOSITORY_DIRS,
  RETIRED_DIRS,
  SEEDED_REFERENCE_HASHES,
  SEEDS,
  seededHashInput,
} from './payload.mjs';

const report = {
  written: [], preserved: [], seeded: [], skipped: [], created: [], edited: [], strays: [],
  removed: [], seededReferences: [], carried: [], keptInRetired: [], orphanNotes: [], retiredLinks: [],
  notices: [], warnings: [], adapters: [], pruned: [], pointed: [], automation: [],
  unimported: null, oldSettings: null,
};

/** Writes a paragraph wrapped, every line under the same indent. */
function wrapped(text, indent) {
  let line = indent;
  for (const word of text.split(/\s+/)) {
    if (line.length + word.length + 1 > 76) {
      process.stdout.write(`${line}\n`);
      line = indent;
    }
    line += ` ${word}`;
  }
  if (line.trim()) process.stdout.write(`${line}\n`);
}

/** The distribution root, `src/`, since this script lives in `src/scripts/`. */
function distributionRoot() {
  return path.dirname(path.dirname(fileURLToPath(import.meta.url)));
}

/** True when an existing target belongs to the repository and must not be overwritten. */
function repositoryOwned(aep, target) {
  return fs.existsSync(target) && !isProtocolPath(toPosix(aep, target));
}

/** Whether the tree already declares the release being installed. Set once, in main. */
let sameRelease = false;

function copyFile(source, target, aep, dryRun) {
  if (repositoryOwned(aep, target)) {
    report.preserved.push(target);
    return;
  }
  // A path the protocol ships is the protocol's whatever stands there, so the
  // write goes ahead, but never silently over somebody's edit. Only a reinstall
  // of the same release can tell an edit from the release's own change, so
  // only that reports one.
  if (sameRelease && fs.existsSync(target) && fs.readFileSync(target, 'utf8') !== fs.readFileSync(source, 'utf8')) {
    report.edited.push(target);
  }
  if (!dryRun) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(source, target);
  }
  report.written.push(target);
}

function copyDir(sourceDir, targetDir, aep, dryRun) {
  if (!fs.existsSync(sourceDir)) return;
  for (const source of walk(sourceDir)) {
    copyFile(source, path.join(targetDir, path.relative(sourceDir, source)), aep, dryRun);
  }
}

/** A release as three numbers, or null when the string is not one. */
function release(value) {
  const parsed = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(value ?? ''));
  return parsed ? parsed.slice(1, 4).map(Number) : null;
}

/** Whether `a` precedes `b`. Either being unparseable answers false. */
function precedes(a, b) {
  const left = release(a);
  const right = release(b);
  if (!left || !right) return false;
  for (let i = 0; i < 3; i += 1) if (left[i] !== right[i]) return left[i] < right[i];
  return false;
}

/** The notices for the releases this upgrade crosses. A tree declaring nothing predates everything. */
function collectNotices(declared) {
  for (const notice of NOTICES) {
    if (declared && !precedes(declared, notice.since)) continue;
    report.notices.push(notice);
  }
}

/**
 * Evidence that this repository is running AEP 1.x, which kept its state under
 * the runtime's own directory. Installing beside it would orphan that state.
 */
function legacyLayout(repo) {
  const found = [];
  for (const runtime of ['.claude', '.cursor', '.codex']) {
    const base = path.join(repo, runtime);
    if (!fs.existsSync(base)) continue;
    for (const marker of ['protocol.md', 'policies', 'decisions', 'designs']) {
      if (fs.existsSync(path.join(base, marker))) found.push(`${runtime}/${marker}`);
    }
  }
  return found;
}

/** Seeds install once. An existing target is left exactly as it is. */
function installSeeds(repo, from, aep, dryRun) {
  for (const seed of SEEDS) {
    const target = path.join(seed.root ? repo : aep, ...seed.target.split('/'));
    if (fs.existsSync(target)) {
      report.skipped.push(`${seed.target} (already present)`);
      continue;
    }
    // Settings kept in the rules are still read: a seeded file beside them would
    // answer for the same keys with its defaults.
    if (seed.target === SETTINGS_FILE && movable(aep).length) {
      report.oldSettings = movable(aep);
      continue;
    }
    if (!dryRun) {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(path.join(from, ...seed.source.split('/')), target);
    }
    report.seeded.push(seed.target);
  }
}

// --- retiring 4.x ---------------------------------------------------------------

/** Removes a directory and the empty ones above it, up to but not including `stop`. */
function removeEmptyUp(dir, stop, dryRun) {
  let current = dir;
  while (!same(current, stop) && fs.existsSync(current) && fs.readdirSync(current).length === 0) {
    if (!dryRun) fs.rmdirSync(current);
    current = path.dirname(current);
  }
}

function same(a, b) {
  return path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
}

/**
 * Removes what earlier releases shipped and AEP has retired. Every path removed is
 * one a release put there, so nothing here is anybody's work: beside a skill
 * that still ships, where a repository may keep a note under the same name, the
 * content has to be one AEP shipped (`isRetiredFile`). What a retired
 * directory holds beside that is the repository's, and moves (`carryRetired`).
 */
function retirePayload(aep, dryRun) {
  for (const rel of Object.keys(RETIRED).sort()) {
    const file = path.join(aep, ...rel.split('/'));
    if (!fs.existsSync(file) || !isRetiredFile(aep, rel) || isLink(path.join(aep, rel.split('/')[0]))) continue;
    if (!dryRun) fs.rmSync(file);
    report.removed.push(`${rel}${RETIRED[rel] ? ` (now ${RETIRED[rel]})` : ' (retired, no successor)'}`);
    removeEmptyUp(path.dirname(file), aep, dryRun);
  }
  for (const { dir, since, was, shipped } of RETIRED_DIRS) {
    const full = path.join(aep, dir);
    // What a link leads to is not this repository's to clear.
    if (!fs.existsSync(full) || isLink(full)) continue;
    for (const name of shipped ?? []) {
      const file = path.join(full, name);
      if (!fs.existsSync(file)) continue;
      if (!dryRun) fs.rmSync(file);
      report.removed.push(`${dir}/${name} (retired in ${since}: ${was})`);
    }
    if (!dryRun) removeEmptyDirs(full);
    removeEmptyUp(full, aep, dryRun);
  }
  const { carried, kept } = carryRetired(aep, { main: mainAep(aep), dryRun });
  for (const one of carried) report.carried.push(`${one.from} -> ${one.to}${one.ignored ? ' (git never had it: read it before you commit it)' : ''}${one.raw ? ' (not UTF-8 text: save it as UTF-8 and give it a use-when)' : ''}`);
  for (const one of kept) report.keptInRetired.push(`${one.rel} (${one.why})`);
  // A note the repository wrote beside a skill that is gone is reached by
  // nothing now. It is the repository's, so it moves only by a person's hand.
  const skills = path.join(aep, 'skills');
  if (fs.existsSync(skills)) {
    for (const file of walk(skills)) {
      const rel = toPosix(aep, file);
      const parts = rel.split('/');
      // A retired page is AEP's and removed above; a dry run leaves it on disk,
      // so it is skipped here rather than misreported as the repository's note.
      if (parts.length !== 3 || isProtocolPath(rel) || isRepositoryNote(rel) || Object.hasOwn(RETIRED, rel)) continue;
      const successor = RETIRED[`skills/${parts[1]}.md`];
      report.orphanNotes.push(`${rel} (beside a retired skill; move it beside ${successor ?? 'a 5.0 skill'}, or into rules/)`);
    }
  }
}

/** Removes empty directories under `dir`, deepest first. */
function removeEmptyDirs(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) removeEmptyDirs(path.join(dir, entry.name));
  }
  if (fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
}

/**
 * Removes references a release seeded and nobody edited. The content is the
 * proof: byte-identical to a seed means no human wrote in it, and anything
 * else is the repository's knowledge and stays.
 */
function retireSeededReferences(aep, dryRun) {
  const dir = path.join(aep, 'references');
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.md')) continue;
    const file = path.join(dir, entry.name);
    const hash = crypto.createHash('sha256').update(seededHashInput(fs.readFileSync(file, 'utf8'))).digest('hex');
    if (!SEEDED_REFERENCE_HASHES.has(hash)) continue;
    if (!dryRun) fs.rmSync(file);
    report.seededReferences.push(`references/${entry.name}`);
  }
}

/**
 * Links in files the repository owns that point into a retired path, with the
 * successor. Reported, never rewritten: the file is the repository's, and a
 * link's right target can depend on what the sentence around it says. Efforts
 * are history and are not read.
 */
function reportRetiredLinks(repo, aep) {
  const files = [];
  for (const dir of REPOSITORY_DIRS.filter((name) => name !== 'efforts')) {
    const full = path.join(aep, dir);
    if (fs.existsSync(full)) files.push(...walk(full).filter((file) => file.endsWith('.md')));
  }
  for (const name of [CANONICAL_ENTRYPOINT, 'CLAUDE.md']) {
    const file = path.join(repo, name);
    if (fs.existsSync(file)) files.push(file);
  }
  // A note the repository wrote under a retired page's name is there to link to.
  const kept = (rel) => fs.existsSync(path.join(aep, ...rel.split('/'))) && !isRetiredFile(aep, rel);
  const mention = /\.aep\/((?:policies|skills|agents|templates|scripts)\/[A-Za-z0-9_./-]+?\.(?:md|mjs))/g;
  for (const file of files) {
    const text = outsideFences(fs.readFileSync(file, 'utf8'));
    const found = new Map();
    for (const match of text.matchAll(/\[\[([^\]|#]+?)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g)) {
      const target = match[1].trim();
      const next = retiredSuccessor(target);
      if (next !== undefined && !kept(`${target}.md`)) found.set(`[[${target}]]`, next === null ? 'no successor; drop it' : `[[${next}]]`);
    }
    for (const match of text.matchAll(mention)) {
      if (Object.hasOwn(RETIRED, match[1]) && !kept(match[1])) {
        found.set(`.aep/${match[1]}`, RETIRED[match[1]] ? `.aep/${RETIRED[match[1]]}` : 'no successor; drop it');
      }
    }
    for (const [from, to] of found) report.retiredLinks.push(`${toPosix(repo, file)}: ${from} -> ${to}`);
  }
}

/** Files in a protocol directory that this release does not ship and nothing explains. */
function reportStrays(aep) {
  for (const dir of [...PAYLOAD_DIRS, 'scripts']) {
    const full = path.join(aep, dir);
    if (!fs.existsSync(full)) continue;
    for (const file of walk(full)) {
      const rel = toPosix(aep, file);
      if (isProtocolPath(rel) || isRepositoryNote(rel) || Object.hasOwn(RETIRED, rel)) continue;
      if (rel.split('/').length === 3 && rel.startsWith('skills/')) continue;
      report.strays.push(rel);
    }
  }
}

// --- automation and entrypoints -------------------------------------------------

/** The merge-time job each forge can carry, in the shape the offer reads. */
const AUTOMATIONS = Object.fromEntries(
  Object.entries(AUTOMATION_SOURCES).map(([forge, source]) => [forge, { automation: source }]),
);

/**
 * Workflow files a repository already has, as repository-relative paths.
 *
 * Relative to the repository rather than rebuilt from a basename: workflows sit
 * in subdirectories often enough, and a path rebuilt from the filename alone
 * names a file that does not exist. Every other traversal here uses `walk`'s
 * path against its root, and this is the same rule.
 */
function existingWorkflows(repo) {
  const dir = path.join(repo, '.github', 'workflows');
  if (!fs.existsSync(dir)) return [];
  return walk(dir)
    .filter((file) => /\.ya?ml$/.test(file))
    .map((file) => toPosix(repo, file));
}

/** A repository file, by the relative path these functions pass around. */
function readAt(repo, relative) {
  return fs.readFileSync(path.join(repo, ...relative.split('/')), 'utf8');
}

/**
 * The shapes an existing labeler is written in, matched against the file rather
 * than against its name: `labeler.yml` is a convention and not a rule, and a
 * repository that assigns labels from a differently named workflow has the same
 * file to add this job to.
 */
// `actions/labeler` is not among them: it writes only the families its own
// config names, `area:` in the kit, so the job goes beside it in its own file.
const ASSIGNS_LABELS = /assign-labels|add-labels|--add-label|add_labels|addLabels/;

/**
 * The sentence a repository writes into its own rule when it declines the job,
 * and the whole of what stops the offer being made again.
 *
 * Whoever records the decision writes this exact sentence; a recorded
 * decision nobody reads stops working the day the wording drifts.
 */
const DECLINED = 'The merge-time status job is declined';

/**
 * Where that decision lives: the repository's own version-control rule.
 *
 * A rule rather than a state file under `.aep/`, because it is a decision about
 * how this repository works and it carries a reason. It is also where the next
 * run is already reading, which is what makes it read rather than merely
 * written.
 */
const DECISION_RULE = 'rules/version-control.md';

/** Whether this repository has already recorded declining the job. */
function declinedHere(aep) {
  const rule = path.join(aep, ...DECISION_RULE.split('/'));
  if (!fs.existsSync(rule)) return false;
  return fs.readFileSync(rule, 'utf8').toLowerCase().includes(DECLINED.toLowerCase());
}

/**
 * The body of one top-level key, without the key itself.
 *
 * What goes under a map a file already has is what sits below that key, so the
 * key is dropped: pasting `on:` into a workflow that already has one is the
 * duplicate this exists to avoid.
 */
function under(text, key) {
  const lines = text.split('\n');
  const start = lines.indexOf(`${key}:`);
  if (start < 0) return '';
  let end = start + 1;
  while (end < lines.length && (lines[end] === '' || lines[end].startsWith(' '))) end += 1;
  return lines.slice(start + 1, end).join('\n').replace(/\s+$/, '');
}

/** The first mapping key in a block, with its colon and without its indentation. */
function firstKey(block) {
  const line = block
    .split('\n')
    .find((entry) => entry.trim() !== '' && !entry.trimStart().startsWith('#'));
  return line ? line.trim() : '';
}

/**
 * A workflow's top-level `on:`, as the line that declares it.
 *
 * Column zero only. An `on:` nested inside something else is not that file's
 * trigger, and reading one as though it were is how a proposal ends up
 * described against the wrong map.
 */
function triggerLine(text) {
  return text.split('\n').find((line) => /^(on|"on"|'on'):/.test(line)) ?? null;
}

/**
 * What stands in the way of pasting the addition into this file, or null where
 * nothing does.
 *
 * The addition is a block of YAML, so it goes in only where the file's own
 * shape can take it. Handing somebody a paste that does not parse breaks a
 * workflow AEP did not author, which is worse than making no offer at all, so
 * an obstacle is named and the offer stops there.
 */
function obstacleInWorkflow(text) {
  const line = triggerLine(text);
  if (line === null) return 'it declares no `on:` at the top level';
  const inline = line.slice(line.indexOf(':') + 1).trim();
  if (inline !== '' && !inline.startsWith('#')) {
    return `its trigger is written inline, as \`${line.trim()}\`, and what would go in `
      + 'is a block';
  }
  const block = under(text, line.slice(0, line.indexOf(':')));
  const indent = block.length - block.trimStart().length;
  const keys = block
    .split('\n')
    .filter((entry) => entry.trim() !== '' && (entry.length - entry.trimStart().length) === indent)
    .map((entry) => entry.trim().split(':')[0]);
  if (keys.includes('pull_request')) {
    return 'it already triggers on `pull_request`, so adding the trigger would declare '
      + 'that key twice';
  }
  return null;
}

/**
 * Where a forge's merge-time job goes, and what it joins where something is
 * already there.
 *
 * `hosts` is what keeps the offer from duplicating: a repository already
 * assigning labels gets the job added to that file rather than a second one
 * beside it, because two files racing over one label family is what a second
 * one would introduce. GitLab reaches the same answer for a different reason,
 * so the two are declared separately rather than sharing a predicate that would
 * read as one rule.
 */
const AUTOMATION_TARGETS = {
  github: {
    file: '.github/workflows/effort-status.yml',
    files: (repo) => existingWorkflows(repo),
    hosts: (repo) => existingWorkflows(repo)
      .filter((rel) => ASSIGNS_LABELS.test(readAt(repo, rel))),
    // A workflow has one `on:` map and one `jobs:` map, so a second copy of
    // either is not a file GitHub will run. The addition is therefore the
    // trigger and the job, each going into the map that is already there, and
    // both are cut from the shipped file rather than written out again: the
    // standalone copy and the addition cannot then say different things.
    addition: (text) => [
      { into: 'its `on:` map', text: under(text, 'on') },
      { into: 'its `jobs:` map', text: under(text, 'jobs') },
    ],
    job: (text) => firstKey(under(text, 'jobs')),
    obstacle: obstacleInWorkflow,
    joining: (host) => `${host} already assigns labels, so the job goes into `
      + 'that file rather than into a second one beside it.',
  },
  gitlab: {
    file: '.gitlab-ci.yml',
    files: (repo) => (fs.existsSync(path.join(repo, '.gitlab-ci.yml')) ? ['.gitlab-ci.yml'] : []),
    // GitLab has one pipeline file and this job is a top-level entry in it, so
    // an existing one is joined whatever it assigns. There is no second path to
    // write it to, which makes the addition the only shape available rather
    // than the shape a labeler earns.
    hosts: (repo) => (fs.existsSync(path.join(repo, '.gitlab-ci.yml')) ? ['.gitlab-ci.yml'] : []),
    // A GitLab job is a top-level key, so the file it joins takes it whole,
    // comments included. Nothing has to be cut apart, and the job carries its
    // own `rules:`, so it guards itself wherever it lands.
    addition: (text) => [{ into: 'it, at the top level', text: text.trimEnd() }],
    job: (text) => firstKey(text),
    // A top-level key sits beside whatever other top-level keys are there, so
    // the only collision is the job's own name, and the check for a job already
    // carried answers that one first.
    obstacle: () => null,
    // Not because it assigns labels. GitLab reads one pipeline file, so a
    // second one would not run at all, and saying otherwise would tell a
    // reader something false about their own repository.
    joining: (host) => `${host} is this project's one pipeline file, so the `
      + 'job goes into it rather than into a second file GitLab would never read.',
  },
};

/**
 * The first paragraph of the job's own leading comment, which is where each
 * forge says what it needs provisioned before it says anything else.
 *
 * Read out of the file rather than restated here, so the offer and the thing
 * offered cannot disagree about what a repository is being asked for. GitHub
 * needs nothing and GitLab needs a token a person creates, and that difference
 * is the first line a reader gets either way.
 */
function provisioning(automation) {
  const lead = [];
  for (const line of automation.split('\n')) {
    if (!line.startsWith('#')) break;
    const text = line.replace(/^#\s?/, '').trim();
    if (text === '') break;
    lead.push(text);
  }
  return lead.join(' ');
}

/**
 * Whether a file already carries this job, asked by the job's own key.
 *
 * The key rather than the job's lines, because the shipped file invites exactly
 * one edit: both automation files tell the reader to change the two label
 * values, so the job matches the vocabulary already in that tracker. A
 * line-by-line comparison calls the customised copy a different job, proposes
 * it again into the file that already has it, and hands somebody a duplicate
 * key. The key is the part that cannot be customised without renaming the job,
 * and it is read out of the shipped file rather than pinned here.
 */
function carries(text, key) {
  return key !== '' && text.split('\n').some((line) => line.trim() === key);
}

/**
 * The offer for one forge: what it needs provisioned, where the job would land,
 * and the exact text.
 *
 * Nothing here reads a tracker. The offer is text and a write, decided from the
 * distribution and from files already in the repository, so a run that reached
 * no tracker gains no call to one by making it.
 */
function offerAutomation(repo, aep, from, name, dryRun) {
  const seed = AUTOMATIONS[name];
  const spec = AUTOMATION_TARGETS[name];
  const automation = fs.readFileSync(path.join(from, ...seed.automation.split('/')), 'utf8');
  const offer = {
    name,
    provisioning: provisioning(automation),
    text: automation,
    addition: spec.addition(automation),
  };

  // A decision this repository already made, read where it recorded it. Asking
  // again is what the record exists to stop, and removing the record is how a
  // repository that changed its mind gets asked once more.
  if (declinedHere(aep)) {
    report.automation.push({ ...offer, declined: `.aep/${DECISION_RULE}` });
    return;
  }

  const already = spec.files(repo).find((rel) => carries(readAt(repo, rel), spec.job(automation)));
  if (already) {
    report.automation.push({ ...offer, standing: already });
    return;
  }

  // An existing labeler is proposed to and never written into. A workflow is
  // executable and the file is somebody else's, so the exact text goes to a
  // human and the edit is theirs to make.
  const hosts = spec.hosts(repo);
  if (hosts.length > 0) {
    const host = hosts[0];
    report.automation.push({
      ...offer,
      host,
      hosts,
      joining: spec.joining(host),
      obstacle: spec.obstacle(readAt(repo, host)),
    });
    return;
  }

  if (dryRun) {
    report.automation.push({ ...offer, would: spec.file });
    return;
  }

  const target = path.join(repo, ...spec.file.split('/'));
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, automation, 'utf8');
  report.automation.push({ ...offer, wrote: spec.file });
}

/**
 * Claude Code's entry file, where a repository has one.
 *
 * Every runtime AEP targets reads `AGENTS.md` itself, so AEP writes no
 * `CLAUDE.md`. Claude Code reads it only where there is no `CLAUDE.md`, though,
 * so one without the import hides it.
 *
 * An update touches none by itself: `aep upgrade` shows what would become of it
 * as a diff, and the human accepts that. `--claude-md`, or asking for the Claude
 * adapter, is their grant to put the import in it here, in place of a mere
 * pointer or after the repository's own words, and without one the run says what
 * is missing. `.claude/CLAUDE.md` is the same file in its
 * other home. A link is left alone, and so is a file reached through a linked
 * folder: writing through one changes a file that may be outside `repo`.
 */
function installClaudeEntry(repo, requested, granted, dryRun) {
  const entry = TARGETS.claude.entry;
  const homes = [entry, `${TARGETS.claude.dir}/${entry}`];
  const canonical = linkTarget(repo, CANONICAL_ENTRYPOINT);
  if (canonical !== null && homes.some((rel) => samePath(path.join(repo, rel), canonical))) return;
  const put = (rel, write) => {
    try {
      if (!dryRun) write(path.join(repo, rel));
      return true;
    } catch (error) {
      report.warnings.push(`${rel} could not be written (${error.code ?? error.message}), so it does not import ${CANONICAL_ENTRYPOINT} yet`);
      return false;
    }
  };

  const read = (rel) => {
    try {
      return fs.readFileSync(path.join(repo, rel));
    } catch (error) {
      report.warnings.push(`${rel} could not be read (${error.code ?? error.message}), so it was left as it is`);
      return null;
    }
  };
  const found = homes.filter((rel) => entryAt(repo, rel));
  const present = found.filter((rel) => !insideLink(repo, rel));
  // Read through a link, never written through one.
  const through = found.filter((rel) => insideLink(repo, rel));
  if (through.some((rel) => importEntry(String(read(rel) ?? ''), { from: path.posix.dirname(rel) }).state === 'imported')) return;
  if (present.length === 0) {
    if (through.length > 0) report.unimported = `${through[0]} does not import ${CANONICAL_ENTRYPOINT}, so Claude Code does not load it. Its folder is a link, which is not written through: add the import there by hand, or a ${entry} with the one line @${CANONICAL_ENTRYPOINT}`;
    return;
  }

  const grant = granted ? 'full' : requested.includes('claude') ? 'adapter' : 'none';
  const plans = [];
  for (const rel of present) {
    const file = path.join(repo, rel);
    if (linkTarget(repo, rel) !== null || !fs.lstatSync(file).isFile()) return;
    const bytes = read(rel);
    if (bytes === null) return;
    const from = path.posix.dirname(rel);
    const sibling = from !== '.' && fs.existsSync(path.join(repo, from, CANONICAL_ENTRYPOINT));
    plans.push({ rel, ...(bytes.includes(0) ? { state: 'utf16' } : importEntry(bytes.toString('utf8'), { from, grant, sibling })) });
  }
  if (plans.some((plan) => plan.state === 'imported')) return;
  const { rel, state, text, append } = plans.find((plan) => plan.state === 'replaced') ?? plans.find((plan) => plan.state === 'added') ?? plans[0];
  const missing = `${rel} does not import ${CANONICAL_ENTRYPOINT}, so Claude Code does not load it.`;
  if (state === 'ungranted') report.unimported = `${missing} With the human's yes, run this with --update --claude-md: it adds one line and keeps the rest`;
  else if (state === 'open') report.unimported = `${missing} A code fence or a comment in it is never closed, so a line added at its end would not count. Close it, or add the import by hand`;
  else if (state === 'utf16') report.unimported = `${missing} It looks like UTF-16, which is not edited here: save it as UTF-8, or add the import by hand`;
  else if (state === 'replaced' && !granted && !requested.includes('claude')) report.unimported = `${rel} only points at ${CANONICAL_ENTRYPOINT}, which Claude Code reads by itself once it is gone. aep upgrade shows its removal, for the human to accept`;
  else if (state === 'replaced') {
    if (put(rel, (file) => fs.writeFileSync(file, text))) report.pointed.push(`${rel} (was only a pointer, now imports ${CANONICAL_ENTRYPOINT})`);
  } else if (put(rel, (file) => fs.appendFileSync(file, append))) report.pointed.push(`${rel} (import added, rest untouched)`);
}

/** Whether two paths are one place, by the platform's own rules on case. */
function samePath(a, b) {
  return path.relative(a, b) === '';
}

/** Whether anything stands at `rel`, a link that leads nowhere included. */
function entryAt(repo, rel) {
  try {
    return fs.lstatSync(path.join(repo, rel), { throwIfNoEntry: false }) !== undefined;
  } catch {
    return false; // its folder is a file
  }
}

function ensureDir(target, dryRun) {
  if (fs.existsSync(target)) return;
  if (!dryRun) fs.mkdirSync(target, { recursive: true });
  report.created.push(target);
}

/** The options that take a value, and those that do not. */
const VALUES = ['--into', '--from', '--adapters', '--automation'];
const SWITCHES = ['--update', '--dry-run', '--migrate', '--claude-md'];

function main() {
  const args = process.argv.slice(2);
  const value = (flag, fallback) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : fallback);
  // An option this does not know is refused: with --into left out it would set up the folder it was run from.
  const stray = args.find((arg, at) => !SWITCHES.includes(arg) && !VALUES.includes(arg) && !VALUES.includes(args[at - 1]));
  if (stray !== undefined) {
    process.stderr.write(`${stray} is not an option. Known: ${[...VALUES, ...SWITCHES].join(', ')}\n`);
    process.exit(2);
  }

  const bare = VALUES.find((flag) => args.includes(flag) && (!value(flag) || value(flag).startsWith('--')));
  if (bare !== undefined) {
    process.stderr.write(`${bare} needs a value after it\n`);
    process.exit(2);
  }

  const repo = path.resolve(value('--into', process.cwd()));
  const from = path.resolve(value('--from', distributionRoot()));
  const dryRun = args.includes('--dry-run');
  const update = args.includes('--update');
  const adapters = value('--adapters', null);
  const requested = adapters ? adapters.split(',').map((name) => name.trim()).filter(Boolean) : [];
  const automation = value('--automation', null);
  const forges = automation ? automation.split(',').map((name) => name.trim()).filter(Boolean) : [];
  const aep = path.join(repo, '.aep');

  if (!fs.existsSync(path.join(from, 'protocol.md'))) {
    process.stderr.write(`no AEP distribution at ${from}, expected protocol.md there\n`);
    process.exit(2);
  }
  if (!fs.existsSync(repo)) {
    process.stderr.write(`no such directory: ${repo}\n`);
    process.exit(2);
  }
  const unknown = requested.filter((name) => !(name in TARGETS));
  if (unknown.length > 0) {
    process.stderr.write(`unknown runtime${unknown.length === 1 ? '' : 's'}: ${unknown.join(', ')}. Known: ${Object.keys(TARGETS).join(', ')}\n`);
    process.exit(2);
  }
  const unknownForges = forges.filter((name) => !(name in AUTOMATIONS));
  if (unknownForges.length > 0) {
    process.stderr.write(`no merge-time job ships for: ${unknownForges.join(', ')}. Known: ${Object.keys(AUTOMATIONS).join(', ')}\n`);
    process.exit(2);
  }
  if (requested.includes('opencode') && requested.includes('agents')) {
    report.warnings.push(
      'opencode and agents are alternatives inside OpenCode. It reads .opencode/skills and ' +
      '.agents/skills both, so every skill loads twice under one name. Both were written; remove one.',
    );
  }

  const existing = fs.existsSync(path.join(aep, 'protocol.md'));
  const bootstrap = existing ? readArtifact(path.join(aep, 'protocol.md')).fields : {};
  const declared = bootstrap.version ?? bootstrap.aep ?? null;
  sameRelease = declared !== null && declared === readArtifact(path.join(from, 'protocol.md')).fields.version;
  if (existing && !update) {
    process.stderr.write('this repository already has .aep/. Use --update, so repository-owned files are preserved deliberately\n');
    process.exit(2);
  }
  const legacy = legacyLayout(repo);
  if (legacy.length > 0 && !update && !args.includes('--migrate')) {
    process.stderr.write(
      `this repository is running AEP 1.x (${legacy.join(', ')}).\n` +
      'Installing over it would orphan its contexts, specs, and decisions. Run the manage skill,\n' +
      'which converts what 5.0 has a home for; or pass --migrate if you are doing that now.\n',
    );
    process.exit(2);
  }

  // Retire before installing, so a 4.x file standing where 5.0 ships a file of
  // the same name is replaced rather than reported.
  if (update) {
    retirePayload(aep, dryRun);
    retireSeededReferences(aep, dryRun);
    collectNotices(declared);
  }

  for (const file of PAYLOAD_FILES) copyFile(path.join(from, file), path.join(aep, file), aep, dryRun);
  for (const dir of PAYLOAD_DIRS) copyDir(path.join(from, dir), path.join(aep, dir), aep, dryRun);
  for (const script of PAYLOAD_SCRIPTS) {
    copyFile(path.join(from, 'scripts', script), path.join(aep, 'scripts', script), aep, dryRun);
  }
  for (const dir of [...REPOSITORY_DIRS, ...PER_CLONE_DIRS]) ensureDir(path.join(aep, dir), dryRun);

  installSeeds(repo, from, aep, dryRun);
  installClaudeEntry(repo, requested, args.includes('--claude-md'), dryRun);
  const ignoreTarget = path.join(aep, '.gitignore');
  if (!dryRun) fs.copyFileSync(path.join(from, GITIGNORE_SOURCE), ignoreTarget);
  report.written.push(ignoreTarget);

  if (update) {
    reportStrays(aep);
    reportRetiredLinks(repo, aep);
  }

  for (const name of requested) {
    const target = TARGETS[name];
    const into = path.join(repo, target.dir);
    const files = dryRun
      ? renderAdapter(from, target).map((file) => file.relativePath)
      : writeAdapter(from, target, into);
    for (const relative of files) report.written.push(path.join(into, relative));
    for (const relative of pruneAdapter(from, target, into, { dryRun })) {
      report.pruned.push(`${target.dir}/${relative}`);
    }
    report.adapters.push(`${target.dir}/, ${files.length} wrappers`);
    if (name === 'claude') {
      const guard = mergeGuardrails(into, { dryRun, git: false });
      if (guard.outcome === 'unparsed') {
        report.warnings.push(`${toPosix(repo, guard.file)} is not a JSON object, so the write guardrails were not merged into it. Add them by hand, or fix the file and install again`);
      } else if (guard.outcome !== 'present') {
        report.written.push(guard.file);
        report.adapters.push(`${target.dir}/settings.json, ${guard.outcome}: sandbox where supported, ${guard.added.length} deny rules for edits outside the project`);
      }
    }
  }

  for (const name of forges) offerAutomation(repo, aep, from, name, dryRun);

  // On Windows, git reads past 260 characters in this repository, and the
  // human learns how to lift the limit for every other tool. A drive letter is
  // never the answer: the guard refuses mapping one.
  if (!dryRun && windowsLike() && gitIn(repo, ['rev-parse', '--git-dir']) !== null) {
    if (gitIn(repo, ['config', '--type=bool', 'core.longpaths']) !== 'true' && gitIn(repo, ['config', 'core.longpaths', 'true']) !== null) {
      report.longPaths = 'set core.longpaths on this repository, so git reads paths past 260 characters';
    }
    if (longPathsEnabled() === false) {
      report.warnings.push(`Windows long paths are off, so a build deeper than 260 characters can fail. An administrator turns them on once, in PowerShell: ${LONG_PATHS_COMMAND}`);
    }
  }

  const relative = (file) => path.relative(repo, file).split(path.sep).join('/');
  const list = (label, entries, format = relative) => {
    if (entries.length === 0) return;
    process.stdout.write(`  ${entries.length} ${label}:\n`);
    for (const entry of entries) process.stdout.write(`      ${format(entry)}\n`);
  };
  const asIs = (entry) => entry;

  process.stdout.write(`${dryRun ? 'would install' : 'installed'} into ${repo}${declared ? ` (from ${declared})` : ''}\n`);
  process.stdout.write(`  ${report.written.length} protocol files written\n`);
  process.stdout.write(`  ${report.created.length} directories created\n`);
  list(`runtime adapter${report.adapters.length === 1 ? '' : 's'} installed`, report.adapters, asIs);
  list('stale AEP wrappers removed from runtime directories', report.pruned, asIs);
  list('locally edited and replaced, recover from version control if wanted', report.edited);
  list('runtime entrypoint importing the canonical one', report.pointed, asIs);
  list('repository-owned starting points seeded, review each', report.seeded, asIs);
  list('seeds skipped', report.skipped, asIs);
  list('repository-owned files preserved', report.preserved);
  list('retired protocol files removed', report.removed, asIs);
  list('seeded references removed, never edited', report.seededReferences, asIs);
  list('files of yours brought out of a retired directory, whole', report.carried, asIs);
  if (report.carried.length) wrapped('Fit each to its template: keep what it says and why, check it against the code, and delete the line on top that says so. Move it where another place suits it better. What a file says that is private stays out of the commit.', '     ');
  list('files left in a retired directory, yours to move', report.keptInRetired, asIs);
  list('notes beside a retired skill, yours to move', report.orphanNotes, asIs);
  list('links into retired paths in files you own, yours to repair', report.retiredLinks, asIs);
  list('files in a protocol directory this release does not ship', report.strays, asIs);

  if (report.automation.length > 0) {
    process.stdout.write(`\n${report.automation.length} merge-time job${report.automation.length === 1 ? '' : 's'}:\n`);
    for (const offer of report.automation) {
      process.stdout.write(`\n  ${offer.name}\n`);
      if (offer.declined) {
        wrapped(`Declined here already, and recorded in ${offer.declined}. Nothing is offered and nothing was written. Remove that record to be asked again.`, '   ');
        continue;
      }
      wrapped(offer.provisioning, '   ');
      if (offer.standing) {
        wrapped(`Already carried by ${offer.standing}. Nothing to do.`, '   ');
        continue;
      }
      if (offer.host) {
        if (offer.hosts.length > 1) {
          wrapped(`${offer.hosts.length} files here assign labels: ${offer.hosts.join(', ')}. This reads ${offer.host}, the first of them.`, '   ');
        }
        if (offer.obstacle) {
          wrapped(`${offer.host} already assigns labels, but the job cannot be added to it as it stands: ${offer.obstacle}. Nothing was written and nothing is proposed, because a paste that does not parse would break a workflow this repository owns.`, '   ');
          continue;
        }
        wrapped(`${offer.joining} Nothing was written: the file is the repository's, and the edit is a person's to make. Add each of these as it stands, and change nothing else in the file.`, '   ');
        for (const part of offer.addition) {
          wrapped(`Into ${part.into}:`, '   ');
          process.stdout.write(`\n${part.text}\n\n`);
        }
        continue;
      }
      wrapped(offer.would ? `Would be written whole to ${offer.would}:` : `Written whole to ${offer.wrote}. What it now runs:`, '   ');
      process.stdout.write(`\n${offer.text}\n`);
    }
  }

  if (report.notices.length > 0) {
    process.stdout.write(`\n${report.notices.length} thing${report.notices.length === 1 ? '' : 's'} to check, crossing these releases:\n`);
    for (const notice of report.notices) {
      process.stdout.write(`\n  ${notice.since}\n`);
      wrapped(notice.check, '   ');
    }
  }
  // A global instructions file that kept AEP's cross-project rules before 5.4
  // may now repeat what AEP carries: each paragraph or item is named, and what
  // goes is the human's to say.
  if (update) {
    for (const global of carriedGlobals()) {
      process.stdout.write(`\n${global.file} (${global.runtime}) may repeat what AEP now carries. These lines are yours, and nothing removes them:\n`);
      for (const part of global.parts) process.stdout.write(`  line${part.lines.includes('-') ? 's' : ''} ${part.lines}${part.heading ? ` (${part.heading})` : ''}: ${part.now.join('; ')}\n`);
    }
  }
  if (report.oldSettings) {
    process.stdout.write(`\n${report.oldSettings.map((rel) => `.aep/${rel}`).join(' and ')} hold${report.oldSettings.length > 1 ? '' : 's'} this project's settings, which are read there until 6.0 and now live in .aep/${SETTINGS_FILE}. See the move: node .aep/scripts/aep.mjs settings --move; --apply writes it, for a pull request\n`);
  }
  if (report.unimported) process.stdout.write(`\n${report.unimported}\n`);
  if (report.longPaths) process.stdout.write(`\n${report.longPaths}\n`);
  for (const warning of report.warnings) process.stdout.write(`\nwarning: ${warning}\n`);
  // The ceiling on reasoning effort is said at install and every upgrade, so
  // the human knows where it is and how to move it.
  const cap = effortCap({ project: projectAgents(aep) });
  process.stdout.write(`\n${effortCapNotice(cap)}\n`);
  for (const problem of cap.problems) process.stdout.write(`warning: ${problem}\n`);
  // The model roster is the person's, one per machine: until there is one, say
  // so, and the install or manage skill proposes it for the human to confirm.
  const roster = modelRoster();
  if (!roster.entries.length) {
    process.stdout.write(`\nno model roster in ${roster.profile}: propose one from the runtimes and models this person can reach (skills/learn/models), with a floor and the cap, and write it only once the human confirms it. Until then each agent runs on its runtime's own model\n`);
  }
  for (const problem of roster.problems) process.stdout.write(`warning: ${problem}\n`);
  // The product page is drafted by the agent for the human to confirm, never
  // written here: only a person can say what the product is.
  // Asked once: at a fresh install, or the upgrade that crosses into 5.4.
  const crossing = !update || !declared || precedes(declared, '5.4.0');
  if (crossing && !fs.existsSync(path.join(aep, 'product.md'))) {
    process.stdout.write('\nno .aep/product.md: draft one from templates/product.template.md, from the README, the visions and any design document (its stable core in about a page, the rest linked, never copied), and write it only once the human confirms it\n');
  }
  if (!dryRun) {
    writeIndex(aep);
    process.stdout.write('\nwrote .aep/index.md\n');
    if (update) sweepAfterUpdate(repo, aep);
    process.stdout.write('next: node .aep/scripts/aep.mjs check\n');
    if (update) process.stdout.write(`then: node .aep/scripts/aep.mjs upgrade --from "${from.split(path.sep).join('/')}", what else has an older release's shape, for the human to approve\n`);
  }
}

function gitIn(repo, args) {
  const result = spawnSync('git', args, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
  return result.status === 0 ? String(result.stdout).trim() : null;
}

/**
 * An upgrade carries the disk hygiene to a repository that ran without it: the
 * freshly installed `aep status` sweeps the worktrees finished efforts left and
 * the drive letters into the project, and this prints what it did.
 */
function sweepAfterUpdate(repo, aep) {
  const script = path.join(aep, 'scripts', 'aep.mjs');
  if (!fs.existsSync(script) || gitIn(repo, ['rev-parse', '--git-dir']) === null) return;
  const result = spawnSync(process.execPath, [script, 'status', '--json'], { cwd: repo, encoding: 'utf8', windowsHide: true, timeout: 600000 });
  let board = null;
  try {
    board = JSON.parse(result.stdout).boards?.[0] ?? null;
  } catch {
    board = null;
  }
  if (!board) {
    process.stdout.write('\nthe sweep did not run: run node .aep/scripts/aep.mjs status\n');
    return;
  }
  const swept = board.swept ?? {};
  const parts = [
    swept.removed?.length ? `removed ${swept.removed.length} worktree${swept.removed.length === 1 ? '' : 's'} finished efforts left` : null,
    swept.letters?.length ? `released drive letter${swept.letters.length === 1 ? '' : 's'} ${swept.letters.join(', ')}` : null,
    ...(swept.pending ?? []).map((item) => item.reason),
    ...(board.disk?.warnings ?? []),
  ].filter(Boolean);
  process.stdout.write(`\nswept: ${parts.length ? parts.join('; ') : 'nothing was left on disk'}\n`);
}

main();
