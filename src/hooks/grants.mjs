// Writes down what the human lets an effort or a vision do, from the option they
// pick, so that no agent writes its own permission.
//
//   node grants.mjs      PostToolUse on AskUserQuestion: where the question is the
//                        one `aep grants <effort|vision>` prints, the answer goes
//                        into the spec's or the vision file's `merge:`, `bypass:`
//                        and `allow:`, which the guard and `aep land` read.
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
const [MERGE, PAST, ASK] = ['Merge when checks pass', 'Also past a stuck check', 'Ask me each time'];
const ALSO = 'All of that, and ';

/** The question for one effort or vision, with `acts` offered beside the merge. */
export function questionFor({ effort = null, vision = null, acts = [] }) {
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

/** What a question asks for, where it is that question to the letter: `{ effort | vision, acts }`, else null. */
export function readQuestion(asked) {
  const [, vision, effort] = /^What may (?:every effort of the vision (\S+)|effort (\S+)) do without asking you again\?$/.exec(asked?.question ?? '') ?? [];
  if (!NAME.test(vision ?? effort ?? '')) return null;
  const also = (asked.options ?? []).map((option) => String(option?.label)).find((label) => label.startsWith(ALSO));
  const acts = also ? also.slice(ALSO.length).split(', ') : [];
  if (!acts.every((act) => Object.hasOwn(ACTS, act))) return null;
  const want = questionFor({ effort, vision, acts });
  const same = asked.header === want.header && !asked.multiSelect && asked.options.length === want.options.length
    && want.options.every((option, i) => asked.options[i].label === option.label && asked.options[i].description === option.description);
  return same ? { effort: effort ?? null, vision: vision ?? null, acts } : null;
}

/** The fields an answer sets, or null where they answered in their own words. */
export function fieldsFor(answer, acts) {
  if (answer === ASK) return { merge: 'human', bypass: 'never', allow: [] };
  if (answer === MERGE) return { merge: 'auto', bypass: 'never', allow: [] };
  if (answer === PAST) return { merge: 'auto', bypass: 'allowed', allow: [] };
  if (acts.length && answer === `${ALSO}${acts.join(', ')}`) return { merge: 'auto', bypass: 'allowed', allow: acts };
  return null;
}

/** `text` with the three fields set in its frontmatter, each saying whose they are; null where it has none. */
export function withGrants(text, fields, day = new Date().toISOString().slice(0, 10)) {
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
function placeOf(name, project) {
  const asked = spawnSync(process.execPath, [path.join(project.top, '.aep', 'scripts', 'aep.mjs'), 'grants', name], { cwd: project.top, encoding: 'utf8', windowsHide: true, timeout: 20000 });
  let said = null;
  try {
    said = JSON.parse(asked.stdout);
  } catch {
    // Said below.
  }
  return said?.into ? { ...said.into, for: said.for, still: said.still } : { stop: said?.stop ?? 'aep grants gave no answer' };
}

/** Records the answers of one call; returns what to tell the agent, or null where AEP asked nothing. */
export function record(event) {
  const said = [];
  for (const asked of event.tool_input?.questions ?? []) {
    if (asked?.header !== HEADER) continue;
    const wanted = readQuestion(asked);
    if (!wanted) {
      said.push('Nothing was recorded: the question was not the one node .aep/scripts/aep.mjs grants <effort|vision> prints. Ask that one as it stands.');
      continue;
    }
    const fields = fieldsFor(event.tool_response?.answers?.[asked.question], wanted.acts);
    if (!fields) {
      said.push(`They answered in their own words, so no permission was recorded for ${wanted.vision ?? wanted.effort}. Do what they said; where it is a yes, ask once more with the same question, since only a picked option is written down.`);
      continue;
    }
    const project = projectOf(event.cwd ?? process.cwd());
    const name = wanted.vision ?? wanted.effort;
    const place = project ? placeOf(name, project) : { stop: 'this is no repository on AEP' };
    const vision = place.kind === 'vision';
    if (place.stop || vision !== Boolean(wanted.vision)) {
      said.push(`Nothing was recorded for ${name}: ${place.stop ?? (vision ? `its vision, ${place.for}, decides for it, so ask for that one` : 'there is no such vision')}.`);
      continue;
    }
    if (place.kind === 'kept') {
      fs.mkdirSync(path.dirname(place.file), { recursive: true });
      fs.writeFileSync(place.file, `${JSON.stringify(fields)}\n`, 'utf8');
    } else {
      // One kept from before there was a draft is no longer their last word.
      if (wanted.effort) fs.rmSync(path.join(project.main, '.aep', 'scratch', wanted.effort.replace(/^\d+-/, ''), 'grants.json'), { force: true });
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
      draft: 'aep open carries it into the effort.',
      kept: 'aep open puts it in the spec, so leave these three fields as the template has them.',
    }[place.kind];
    said.push(`Recorded by a hook from the human's answer, in ${place.file}: merge: ${fields.merge}, bypass: ${fields.bypass}, allow: [${fields.allow.join(', ')}]. Never edit these lines yourself. ${next}${place.still && fields.merge !== 'auto' ? ` Tell them this too: ${place.still}` : ''}`);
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
