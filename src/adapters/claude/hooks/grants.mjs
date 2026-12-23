// Writes down what the human lets an effort or a vision do, from the option they
// pick, so that no agent writes its own permission.
//
//   node grants.mjs      PostToolUse on AskUserQuestion: where the question is the
//                        one `aep grants <effort|vision>` prints, the answer goes
//                        into the spec's or the vision file's `merge:`, `bypass:`,
//                        `product:` and `allow:`, which the guard and `aep land`
//                        read; the usual answer for a project's new efforts goes into the
//                        person's own file for that project.
//                        PermissionDenied: what the runtime's own check refused is
//                        kept, and the guard tells the agent at its next call to
//                        set that step aside and go on.
//
// An agent that writes `merge: auto` itself looks, to whoever checks it, like one
// giving itself permission, and Claude Code's auto mode stops it: it cannot see
// that a person said yes in another thread. This hook runs because a person
// answered, and records only the exact question: `questionFor` is its one
// wording, `aep grants` prints it, and anything else asked under its name is
// recorded nowhere. The guard refuses an answer that comes from an agent.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { effortOf, projectOf } from './guard.mjs';

/** The acts `allow:` names, in words a person decides on. */
export const ACTS = {
  'force-push': 'replace a branch it already pushed',
  'push-base': 'push straight to the main branch',
  'push-tags': 'push version tags',
  publish: 'publish packages',
  release: 'create releases',
  'write-outside': 'write files outside the project',
  stack: 'start on top of work that has not merged',
};
const NAME = /^[a-z0-9][a-z0-9-]*$/;
export const HEADER = 'Permissions';
const [GO, MERGE, PAST, ASK] = ['Go on by itself', 'Merge when checks pass', 'Also past a stuck check', 'Ask me each time'];
const ALSO = 'All of that, and ';
const SAME = 'The same as its vision';
/** The usual answers for a project's new efforts, and the one word each is kept as in the person's file for it. No answer reaches past one project. */
export const STANDING = { [GO]: 'go-on', [MERGE]: 'merge', [ASK]: 'ask' };
/** How every question ends; another repository's stands just before it. */
const ENDS = ' do without asking you again?';
const EACH = 'What may each new effort';
const EVERY = `${EACH} in this project${ENDS}`;

/**
 * The question for one effort or vision, with `acts` offered beside the merge;
 * with `every`, the usual answer for the project's new efforts;
 * with `under`, one effort of that vision by itself, whose answer wins over the
 * vision's both ways; with `project`, the main checkout of another repository
 * than the session's, named in the question so that the human sees where.
 */
export function questionFor({ project = null, ...rest }) {
  if (project) {
    const plain = questionFor(rest);
    return { ...plain, question: rest.every ? plain.question.replace('this project', () => `the project ${project}`) : plain.question.replace(ENDS, () => ` in the project ${project}${ENDS}`) };
  }
  const { effort = null, vision = null, under = null, acts = [], every = false } = rest;
  if (under) {
    const plain = questionFor({ effort });
    return {
      ...plain,
      question: `What may effort ${effort} of the vision ${under} do without asking you again?`,
      options: [{ label: SAME, description: `It may do what ${under} lets all of its efforts do.` }, ...plain.options],
    };
  }
  return {
    question: every ? EVERY : vision ? `What may every effort of the vision ${vision} do without asking you again?` : `What may effort ${effort} do without asking you again?`,
    header: HEADER,
    multiSelect: false,
    options: [
      { label: GO, description: 'It merges once the required checks pass, also past a check that cannot run, such as one that is out of credit. It makes the small decisions you can undo, and lists each for you.' },
      { label: MERGE, description: 'It merges its own pull request once the required checks pass, and asks for anything else.' },
      ...(acts.length ? [{ label: `${ALSO}${acts.join(', ')}`, description: `It goes on by itself, and it may ${acts.map((act) => ACTS[act]).join('; ')}.` }] : []),
      { label: ASK, description: 'It stops when it is ready, and you merge.' },
    ],
  };
}

/** The question 5.8.3 and older print: a plugin newer than a repository's scripts still hears its answer. */
export function olderQuestion({ effort = null, vision = null, acts = [] }) {
  return {
    question: vision ? `What may every effort of the vision ${vision} do without asking you again?` : `What may effort ${effort} do without asking you again?`,
    header: HEADER,
    multiSelect: false,
    options: [
      { label: MERGE, description: 'It merges its own pull request once the required checks pass, and asks for anything else.' },
      { label: PAST, description: 'The same, and it may merge past a check that cannot run, such as one that is out of credit, saying why each time.' },
      ...(acts.length ? [{ label: `${ALSO}${acts.join(', ')}`, description: `Both of those, and it may ${acts.map((act) => ACTS[act]).join('; ')}.` }] : []),
      { label: ASK, description: 'It stops when it is ready, and you merge.' },
    ],
  };
}

/**
 * What a question asks for, where it is that question to the letter:
 * `{ effort | vision | every, acts }`, else null; `older` where an earlier
 * release worded it, `project` where it is about another repository.
 */
export function readQuestion(asked) {
  const [, before, project] = /^(What may .+?) in the project (.+) do without asking you again\?$/.exec(asked?.question ?? '') ?? [];
  if (project) {
    const found = readQuestion({ ...asked, question: before === EACH ? EVERY : `${before}${ENDS}` });
    return found && !found.older && found.every === (before === EACH) ? { ...found, project } : null;
  }
  const asIs = (want) => asked.header === want.header && !asked.multiSelect && asked.options?.length === want.options.length
    && want.options.every((option, i) => asked.options[i].label === option.label && asked.options[i].description === option.description);
  if (asked?.question === EVERY) return asIs(questionFor({ every: true })) ? { effort: null, vision: null, every: true, acts: [] } : null;
  const [, one, over] = /^What may effort (\S+) of the vision (\S+) do without asking you again\?$/.exec(asked?.question ?? '') ?? [];
  if (one) {
    return NAME.test(one) && NAME.test(over) && asIs(questionFor({ effort: one, under: over })) ? { effort: one, vision: null, under: over, every: false, acts: [] } : null;
  }
  const [, vision, effort] = /^What may (?:every effort of the vision (\S+)|effort (\S+)) do without asking you again\?$/.exec(asked?.question ?? '') ?? [];
  if (!NAME.test(vision ?? effort ?? '')) return null;
  const also = (asked.options ?? []).map((option) => String(option?.label)).find((label) => label.startsWith(ALSO));
  const acts = also ? also.slice(ALSO.length).split(', ') : [];
  if (!acts.every((act) => Object.hasOwn(ACTS, act))) return null;
  const found = { effort: effort ?? null, vision: vision ?? null, every: false, acts };
  if (asIs(questionFor({ effort, vision, acts }))) return found;
  return asIs(olderQuestion({ effort, vision, acts })) ? { ...found, older: true } : null;
}

/**
 * The fields an answer sets, or null where they answered in their own words.
 * `product:` names who makes the small decisions; the older question never
 * asked about them, so its answer leaves that field alone.
 */
export function fieldsFor(answer, { acts = [], vision = null, under = null, every = false, older = false } = {}) {
  if (under) {
    if (answer === SAME) return { grants: 'vision', merge: 'human', bypass: 'never', product: 'human', allow: [] };
    const own = fieldsFor(answer);
    return own && { grants: 'own', ...own };
  }
  if (every) return Object.hasOwn(STANDING, answer) ? { 'new-efforts': STANDING[answer] } : null;
  const itself = older ? {} : { product: vision ? 'vision' : 'effort' };
  const theirs = older ? {} : { product: 'human' };
  if (answer === ASK) return { merge: 'human', bypass: 'never', ...theirs, allow: [] };
  if (answer === MERGE) return { merge: 'auto', bypass: 'never', ...theirs, allow: [] };
  if (answer === (older ? PAST : GO)) return { merge: 'auto', bypass: 'allowed', ...itself, allow: [] };
  if (acts.length && answer === `${ALSO}${acts.join(', ')}`) return { merge: 'auto', bypass: 'allowed', ...itself, allow: acts };
  return null;
}

/** `text` with the fields set in its frontmatter, each saying whose they are; null where it has none, unless `make` says to add it. */
export function withGrants(text, fields, day = new Date().toISOString().slice(0, 10), { make = false } = {}) {
  if (make && !/^\uFEFF?---\r?\n/.test(text)) return withGrants(`---\n\n---\n\n${text}`, fields, day).replace(/^---\n\n/, '---\n');
  const block = /^(\uFEFF?---\r?\n)([\s\S]*?)(\r?\n---)/.exec(text);
  if (!block) return null;
  const eol = block[1].endsWith('\r\n') ? '\r\n' : '\n';
  const lines = block[2].split(/\r?\n/);
  for (const [field, value] of Object.entries(fields)) {
    const line = `${field}: ${Array.isArray(value) ? `[${value.join(', ')}]` : value}`.padEnd(24) + ` # the human's answer on ${day}, written by a hook`;
    const at = lines.findIndex((one) => new RegExp(`^${field}:`).test(one));
    if (at < 0) {
      lines.push(line);
      continue;
    }
    // A list of lines goes with its field, and what stands between its items too.
    let end = at + 1;
    for (let next = end; next < lines.length && /^\s*(?:- |#|$)/.test(lines[next]); next++) if (/^\s*- /.test(lines[next])) end = next + 1;
    lines.splice(at, end - at, line);
  }
  return `${block[1]}${lines.join(eol)}${block[3]}${text.slice(block[0].length)}`;
}

/**
 * Where an answer goes, as `aep grants` says it, which knows every checkout and
 * the branch each effort is on: `{ kind, file, for }`, or `{ stop }` with why
 * there is no such place, as for a finished effort.
 */
function placeOf(names, project) {
  const asked = spawnSync(process.execPath, [path.join(project.top, '.aep', 'scripts', 'aep.mjs'), 'grants', ...names], { cwd: project.top, encoding: 'utf8', windowsHide: true, timeout: 20000 });
  let said = null;
  try {
    said = JSON.parse(asked.stdout);
  } catch {
    // Said below.
  }
  return said?.into ? { ...said.into, for: said.for, still: said.still, under: said.under ?? null } : { stop: said?.stop ?? 'aep grants gave no answer' };
}

/** What has `branch` though no checkout shows it: a rebase or a bisect under way in some worktree, or null. */
function busyWith(common, branch) {
  const linked = path.join(common, 'worktrees');
  const dirs = [common, ...(fs.existsSync(linked) ? fs.readdirSync(linked).map((name) => path.join(linked, name)) : [])];
  const says = (dir, file) => {
    try {
      return fs.readFileSync(path.join(dir, file), 'utf8').trim().replace(/^refs\/heads\//, '') === branch;
    } catch {
      return false;
    }
  };
  if (dirs.some((dir) => says(dir, 'rebase-merge/head-name') || says(dir, 'rebase-apply/head-name'))) return 'rebase';
  return dirs.some((dir) => says(dir, 'BISECT_START')) ? 'bisect' : null;
}

/**
 * Commits an answer into the spec on a branch no checkout has, with no worktree
 * made for it. Returns why it could not, or null. The branch moves only from
 * the commit that was read, so nothing made meanwhile is lost, and not while a
 * rebase or a bisect has it, which would put it back.
 */
function commitOn({ branch, spec: file }, fields, main) {
  const index = path.join(os.tmpdir(), `aep-grants-${process.pid}-${Date.now()}`);
  const git = (args, input) => {
    const ran = spawnSync('git', args, { cwd: main, input, encoding: 'utf8', windowsHide: true, timeout: 20000, env: { ...process.env, GIT_INDEX_FILE: index } });
    if (ran.status !== 0) throw new Error((ran.stderr || ran.error?.message || `git ${args[0]} failed`).trim());
    return ran.stdout;
  };
  try {
    const ref = `refs/heads/${branch}`;
    const busy = busyWith(git(['rev-parse', '--path-format=absolute', '--git-common-dir']).trim(), branch);
    if (busy) return `${branch} is in the middle of a ${busy}`;
    const head = git(['rev-parse', '--verify', ref]).trim();
    const before = git(['cat-file', 'blob', `${head}:${file}`]);
    const text = withGrants(before, fields);
    if (text === null) return `${file} on ${branch} has no frontmatter`;
    if (text === before) return null;
    const blob = git(['hash-object', '-w', '--stdin'], text).trim();
    git(['read-tree', head]);
    git(['update-index', '--cacheinfo', `${/^\d+/.exec(git(['ls-tree', '--full-tree', head, '--', file]))?.[0] ?? '100644'},${blob},${file}`]);
    const signs = spawnSync('git', ['config', '--type=bool', 'commit.gpgsign'], { cwd: main, encoding: 'utf8', windowsHide: true }).stdout?.trim() === 'true';
    const made = git(['commit-tree', ...(signs ? ['-S'] : []), git(['write-tree']).trim(), '-p', head, '-m', `docs(${branch}): what the human lets it do`]).trim();
    git(['update-ref', '-m', 'aep: what the human lets it do', ref, made, head]);
    return null;
  } catch (error) {
    return error.message;
  } finally {
    fs.rmSync(index, { force: true });
  }
}

/** Records the answers of one call; returns what to tell the agent, or null where AEP asked nothing. */
export function record(event) {
  const said = [];
  for (const asked of event.tool_input?.questions ?? []) {
    if (asked?.header !== HEADER) continue;
    const wanted = readQuestion(asked);
    if (!wanted) {
      said.push('Nothing was recorded: the question was not the one node .aep/scripts/aep.mjs grants <effort|vision> (or --new-efforts) prints. Ask that one as it stands.');
      continue;
    }
    let fields = fieldsFor(event.tool_response?.answers?.[asked.question], wanted);
    const name = wanted.vision ?? wanted.effort ?? 'new efforts';
    if (!fields) {
      said.push(`They answered in their own words, so no permission was recorded for ${name}. Do what they said; where it is a yes, ask once more with the same question, since only a picked option is written down; where it is a no, ${wanted.vision ? 'take back in its file each line they said no to (merge: human, bypass: never, product: human, allow: []), with their words after a #' : wanted.every ? 'leave new-efforts out of their file' : 'write grants: own and merge: human in its spec, with their words after a #, so that no usual answer or vision\'s yes goes over it'}.`);
      continue;
    }
    const project = projectOf(wanted.project ?? event.cwd ?? process.cwd());
    let place = wanted.project && project?.main.replace(/\\/g, '/') !== wanted.project ? { stop: `${wanted.project} is not the main checkout of a repository on AEP` } : project ? placeOf(wanted.every ? ['--new-efforts'] : [name, ...(wanted.under ? ['--own'] : [])], project) : { stop: 'this is no repository on AEP' };
    if (wanted.every && !place.stop) {
      const before = fs.existsSync(place.file) ? fs.readFileSync(place.file, 'utf8') : '# Settings\n';
      fs.mkdirSync(path.dirname(place.file), { recursive: true });
      fs.writeFileSync(place.file, withGrants(before, fields, undefined, { make: true }), 'utf8');
      said.push(`Recorded by a hook from the human's answer, in ${place.file}: new-efforts: ${fields['new-efforts']}. Never edit that line yourself. aep open puts it into each new spec no vision answers for; what is open already keeps what it has.`);
      continue;
    }
    if (wanted.under && !place.stop && place.under !== wanted.under) {
      said.push(`Nothing was recorded for ${name}: it is ${place.under ? `${place.under}'s` : 'no vision\'s'}, and the question named ${wanted.under}. Ask again with what aep grants ${name} --own prints.`);
      continue;
    }
    // Answered about the effort alone, before it joined its vision or since: it is its own answer.
    if (wanted.effort && !wanted.under && place.kind === 'vision') place = placeOf([name, '--own'], project);
    if (wanted.effort && !wanted.under && place.under) fields = { grants: 'own', ...fields };
    const vision = place.kind === 'vision';
    if (place.stop || vision !== Boolean(wanted.vision)) {
      said.push(`Nothing was recorded for ${name}: ${place.stop ?? (vision ? `${name} is a vision, and the question was about an effort` : 'there is no such vision')}.${wanted.project ? '' : ' Where it is another repository\'s, ask with what aep grants <name> --elsewhere prints there.'}`);
      continue;
    }
    // One kept from before there was a spec is no longer their last word.
    const unkeep = () => wanted.effort && fs.rmSync(path.join(project.main, '.aep', 'scratch', wanted.effort.replace(/^\d+-/, ''), 'grants.json'), { force: true });
    if (place.kind === 'kept') {
      fs.mkdirSync(path.dirname(place.file), { recursive: true });
      fs.writeFileSync(place.file, `${JSON.stringify(fields)}\n`, 'utf8');
    } else if (place.kind === 'branch') {
      const failed = commitOn(place, fields, project.main);
      if (failed) {
        said.push(`Nothing was recorded for ${name}: ${failed}. Run aep open ${place.for}, then ask again.`);
        continue;
      }
      unkeep();
    } else {
      unkeep();
      const text = withGrants(fs.readFileSync(place.file, 'utf8'), fields);
      if (text === null) {
        said.push(`Nothing was recorded: ${place.file} has no frontmatter. Fix it, then ask again.`);
        continue;
      }
      fs.writeFileSync(place.file, text, 'utf8');
    }
    const next = {
      vision: 'It holds now for every effort of the vision: tell any that waits to go on.',
      spec: 'Commit the spec with your next commit and push it, since a merge reads it from the pushed branch.',
      branch: `No checkout has ${place.branch}, so it is committed there. Push that branch, since a merge reads it from the pushed one; where the remote's is ahead, bring that in first.`,
      draft: 'aep open carries it into the effort.',
      kept: 'aep open puts it in the spec, so leave these fields as the template has them.',
    }[place.kind];
    said.push(`Recorded by a hook from the human's answer, in ${place.file ?? `${place.spec} on ${place.branch}`}:${fields.grants ? ` grants: ${fields.grants},` : ''} merge: ${fields.merge}, bypass: ${fields.bypass},${fields.product ? ` product: ${fields.product},` : ''} allow: [${fields.allow.join(', ')}]. Never edit these lines yourself. ${next}${place.still && fields.merge !== 'auto' ? ` Tell them this too: ${place.still}` : ''}`);
  }
  return said.length ? said.join('\n') : null;
}

/** Keeps what the runtime's own check refused, for the guard to speak of at the next call. */
export function refusedOne(event) {
  const cwd = event.cwd ?? process.cwd();
  const project = projectOf(cwd);
  if (!project) return;
  const what = String(event.tool_input?.command ?? event.tool_input?.file_path ?? event.tool_name);
  const row = { at: Date.now(), session: event.session_id ?? null, effort: effortOf(project, cwd, what), tool: event.tool_name, what: what.replace(/\s+/g, ' ').slice(0, 200), reason: String(event.reason ?? '').slice(0, 200) };
  const file = path.join(project.main, '.aep', 'scratch', 'refused.jsonl');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, `${JSON.stringify(row)}\n`, 'utf8');
}

function main() {
  const event = JSON.parse(fs.readFileSync(0, 'utf8').replace(/^\uFEFF/, '') || '{}');
  if (event.hook_event_name === 'PermissionDenied') {
    try {
      refusedOne(event);
    } catch {
      // The refusal itself reached the agent.
    }
    return;
  }
  const said = event.tool_name === 'AskUserQuestion' ? record(event) : null;
  if (said) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: said } }));
}

if (path.basename(process.argv[1] ?? '') === 'grants.mjs') {
  try {
    main();
  } catch (error) {
    // The answer stands in the chat; what could not be written is said, so nobody counts on it.
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: `AEP could not record the answer (${error.message}), so no permission was written down.` } }));
  }
}
