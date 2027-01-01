// The lock on GitHub for one project of the person's own: rules that GitHub
// itself keeps, with no program of ours there. Alone it only looks and explains.
// With `--put`, after the person said so for this project, it puts them on.
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { address, project } from './git.mjs';

/** GitHub Actions' own number: a check that only a workflow of the project can set. */
const ACTIONS = 15368;
/** The number of the admin role. On a personal account only its owner has it. */
const OWNER = 5;

/** @param {string[]} checks the names of the checks that have to pass; none: that rule stays out */
export const rules = (checks) => [
  {
    name: 'aep: main', target: 'branch', enforcement: 'active', bypass_actors: [],
    conditions: { ref_name: { include: ['~DEFAULT_BRANCH'], exclude: [] } },
    rules: [{ type: 'deletion' }, { type: 'non_fast_forward' }, ...(checks.length ? [{ type: 'required_status_checks', parameters: { strict_required_status_checks_policy: true, required_status_checks: checks.map((context) => ({ context, integration_id: ACTIONS })) } }] : [])],
  },
  {
    name: 'aep: tags', target: 'tag', enforcement: 'active', bypass_actors: [{ actor_id: OWNER, actor_type: 'RepositoryRole', bypass_mode: 'always' }],
    conditions: { ref_name: { include: ['~ALL'], exclude: [] } },
    rules: [{ type: 'creation' }, { type: 'update' }, { type: 'deletion' }],
  },
];

/** What of a set GitHub does not hold as written; more than ours is no matter. */
function lacks(want, have) {
  if (!have) return ['it is not there'];
  const out = [];
  if (have.enforcement !== 'active' || have.target !== want.target || JSON.stringify(have.conditions?.ref_name) !== JSON.stringify(want.conditions.ref_name)) out.push('it is off or for something else');
  const around = (set) => JSON.stringify(set.bypass_actors.map((one) => `${one.actor_type}:${one.actor_id}:${one.bypass_mode}`).sort());
  if (have.bypass_actors && around(want) !== around(have)) out.push('others may go around it');
  for (const { type, parameters } of want.rules) {
    const its = have.rules?.find((one) => one.type === type);
    const names = parameters?.required_status_checks.filter((one) => !its?.parameters?.required_status_checks?.some((other) => other.context === one.context && other.integration_id === one.integration_id)).map((one) => one.context);
    if (!its || names?.length) out.push(names?.length ? `it does not wait for ${names.join(', ')}` : `no rule "${type}"`);
  }
  return out;
}

const stop = (why) => { throw Object.assign(new Error(why), { name: 'Stop' }); };
function gh(what, { method, body, missing } = {}) {
  const played = process.env.AEP_TEST_ROOT && process.env.AEP_GH;
  const args = ['api', what, ...(method ? ['-X', method] : []), ...(body ? ['--input', '-'] : [])];
  const run = spawnSync(played ? process.execPath : 'gh', played ? [played, ...args] : args, { cwd: os.tmpdir(), input: body && JSON.stringify(body), encoding: 'utf8', windowsHide: true, timeout: 20_000, env: { ...process.env, GH_PROMPT_DISABLED: '1' } });
  if (run.status === 0) return run.stdout.trim() ? JSON.parse(run.stdout) : {};
  if (missing !== undefined && /HTTP 404/.test(run.stderr)) return missing;
  return stop(`GitHub refused ${method ?? 'to show'} ${what}: ${(run.stderr || run.error?.message || 'no answer').trim().split('\n')[0]}`);
}

/** The checks that ran to their end on each of the last changes. One that ran only now and then would hold up the rest for good. */
function checksOf(repo) {
  const each = gh(`repos/${repo}/pulls?state=all&sort=updated&direction=desc&per_page=5`).map((one) => gh(`repos/${repo}/commits/${one.head.sha}/check-runs?per_page=100`, { missing: { check_runs: [] } }).check_runs)
    .map((runs) => [...new Set(runs.filter((one) => one.app?.id === ACTIONS && ['success', 'failure'].includes(one.conclusion)).map((one) => one.name))]).filter((names) => names.length);
  return each.length ? each[0].filter((name) => each.every((names) => names.includes(name))) : [];
}

/** @returns {string} what is there, what is missing, and what each part does */
export function lock(folder, put = false) {
  const its = address(project(path.resolve(folder))?.remotes.origin) ?? stop(`${folder} has no address on GitHub, so there is nothing to lock there`);
  const about = gh(`repos/${its.owner}/${its.name}`);
  const repo = about.full_name;
  if (!about.permissions?.admin) stop(`${repo} is not the person's own: its rules are not theirs to change`);
  const have = gh(`repos/${repo}/rulesets`).map((one) => gh(`repos/${repo}/rulesets/${one.id}`));
  const checks = checksOf(repo);
  const [main, tags] = rules(checks).map((set) => ({ set, old: have.find((one) => one.name === set.name) })).map((one) => ({ ...one, lacks: lacks(one.set, one.old) }));
  const fixed = gh(`repos/${repo}/immutable-releases`, { missing: { enabled: false } }).enabled === true;
  const open = [main, tags].filter((one) => one.lacks.length);
  if (put) {
    for (const { set, old } of open) gh(old ? `repos/${repo}/rulesets/${old.id}` : `repos/${repo}/rulesets`, { method: old ? 'PUT' : 'POST', body: set });
    if (!fixed) gh(`repos/${repo}/immutable-releases`, { method: 'PUT' });
    return open.length || !fixed ? `The lock is on ${repo}. To see it or take it off: https://github.com/${repo}/settings/rules` : `${repo}: nothing to change, the lock is on.`;
  }
  const line = (ok, what) => `- ${ok ? 'on' : 'MISSING'}: ${what}`;
  const also = (one) => (one.old && one.lacks.length ? ` (${one.lacks.join('; ')})` : '');
  return [
    `The lock on GitHub for ${repo}. Nothing was changed.`,
    [line(!main.lacks.length, `${about.default_branch} can't be deleted, and its history can't be rewritten.${checks.length ? ` Nothing goes into it before these checks passed on it: ${checks.join(', ')}. A commit pushed straight into it is refused until they did.` : ' It waits for no check: none ran on each of the last changes.'}${also(main)}`),
      line(!tags.lacks.length, `only the owner makes, moves or deletes a version tag.${also(tags)}`),
      line(fixed, 'what a release holds can\'t be exchanged once it is out. A release that is deleted then can never come back under its number.')].join('\n'),
    'It does not hold an agent that is signed in as the owner: the walls on this computer stand there.',
    open.length || !fixed ? `Tell the person this in your words. After their yes for this project: the same command with --put.` : 'Nothing is missing.',
  ].join('\n\n');
}
