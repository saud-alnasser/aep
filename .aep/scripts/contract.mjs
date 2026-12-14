// The AEP artifact contract: the values it allows, how an artifact is parsed,
// and how a tree of them is located and walked. Shared by every AEP script.
//
// A deliberately small YAML subset rather than a dependency: AEP artifacts use
// scalars, inline arrays, and block arrays, and nothing else. A parser that
// accepts more than the contract allows would silently pass frontmatter the
// protocol forbids, which is the opposite of what these scripts are for.
// Anything outside the subset is reported as a parse error, not guessed at.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Frontmatter AEP 3 no longer carries.
 *
 * Rejected on a path the protocol ships and tolerated elsewhere: a repository's
 * own artifacts were written under the old contract and an upgrade never edits
 * them, so failing those would fail a tree for holding what AEP gave it.
 */
export const RETIRED_FIELDS = ['aep', 'date', 'kind', 'mode', 'report', 'owner', 'part-of'];

/**
 * Ownership, as a fact about location.
 *
 * A file under `skills/` is AEP's and a file under `rules/` is the
 * repository's, and the same holds for every other row: an upgrade replaces what
 * the protocol ships and preserves everything else. `policies/` left this list
 * at 5.0.0; what it held is in the bootstrap and the skills.
 */
export const PROTOCOL_DIRS = ['skills', 'agents', 'templates', 'scripts'];

/**
 * The repository's own entrypoint, and the only file AEP writes outside `.aep/`
 * that a harness loads by name. Named here because the seed that writes it and
 * every runtime target that points at it need the same answer.
 */
export const CANONICAL_ENTRYPOINT = 'AGENTS.md';

/** What the repository owns under `.aep/`. An upgrade never edits these. */
export const REPOSITORY_DIRS = ['rules', 'contexts', 'references', 'efforts', 'visions'];

/**
 * Directories that stay local to a working tree and are gitignored. Nothing in
 * them is an artifact, so a walk of the tree skips them, and `.aep/.gitignore`
 * must exclude every one. `position/` left at 5.0.0 with the drift marker.
 */
export const PER_CLONE_DIRS = ['scratch', 'worktrees'];
export const PROTOCOL_ROOT_FILES = ['protocol.md'];
export const REPOSITORY_ROOT_FILES = ['index.md', 'friction.md', 'product.md', 'board.mjs'];

// generated:protocol-files. Run `node src/scripts/manifest.mjs`
export const PROTOCOL_FILES = [
  '.gitignore',
  'agents/builder.md',
  'agents/reviewer.md',
  'agents/scout.md',
  'protocol.md',
  'scripts/aep.mjs',
  'scripts/board.mjs',
  'scripts/check.mjs',
  'scripts/contract.mjs',
  'scripts/disk.mjs',
  'scripts/index.mjs',
  'scripts/reconcile.mjs',
  'scripts/usage.mjs',
  'scripts/validate.mjs',
  'skills/ci.md',
  'skills/effort.md',
  'skills/effort/conflicts.md',
  'skills/effort/debugging.md',
  'skills/effort/domain.md',
  'skills/effort/helpers.md',
  'skills/effort/landing.md',
  'skills/effort/levels.md',
  'skills/effort/prototype.md',
  'skills/effort/runtimes.md',
  'skills/effort/sharpen.md',
  'skills/effort/start.md',
  'skills/effort/tdd.md',
  'skills/effort/tracker.md',
  'skills/effort/ui.md',
  'skills/effort/verify.md',
  'skills/handoff.md',
  'skills/install.md',
  'skills/labels.md',
  'skills/learn.md',
  'skills/learn/home.md',
  'skills/learn/models.md',
  'skills/learn/product-docs.md',
  'skills/learn/roster.md',
  'skills/manage.md',
  'skills/manage/upgrade-4.md',
  'skills/reframe.md',
  'skills/repo.md',
  'skills/review.md',
  'skills/review/survey.md',
  'skills/vision.md',
  'skills/vision/claude-code.md',
  'skills/vision/iteration.md',
  'skills/vision/orchestrating.md',
  'skills/vision/running.md',
  'skills/vision/t3code.md',
  'skills/write.md',
  'skills/write/reports.md',
  'skills/write/visuals.md',
  'templates/agents.template.md',
  'templates/context.template.md',
  'templates/drive.template.md',
  'templates/issue.template.md',
  'templates/product.template.md',
  'templates/pull-request.template.md',
  'templates/reference.template.md',
  'templates/rule.template.md',
  'templates/spec.template.md',
  'templates/vision.template.md',
];
// end generated:protocol-files

/**
 * True when a path under `.aep/` is one the protocol ships.
 *
 * The exact list rather than the directory, because the directory answers *this
 * is a protocol area* and this answers *this is the protocol's file*. An
 * installer needs the second before it overwrites anything, and a validator
 * needs the difference between them to name a stray.
 */
export function isProtocolPath(relative) {
  return PROTOCOL_FILES.includes(relative);
}

/**
 * A note the repository wrote beside a skill the release ships.
 *
 * The one file a repository may add inside a protocol directory: knowledge that
 * applies to one branch of a skill lives beside it, reached by a link, and an
 * upgrade preserves it because the manifest does not name it. Exactly one level
 * deep, and beside a shipped skill.
 */
export function isRepositoryNote(relative) {
  const parts = relative.split('/');
  return parts.length === 3
    && parts[0] === 'skills'
    && relative.endsWith('.md')
    && !isProtocolPath(relative)
    && isProtocolPath(`skills/${parts[1]}.md`);
}

/** The top-level directory of a path under `.aep/`, or null for a root file. */
export function topDirOf(relative) {
  const parts = relative.split('/');
  return parts.length > 1 ? parts[0] : null;
}

/** The twelve skills, and the pages each loads when they apply. */
export const SKILLS = ['vision', 'effort', 'review', 'learn', 'handoff', 'write', 'install', 'manage', 'labels', 'ci', 'repo', 'reframe'];
export const SKILL_PAGES = {
  vision: ['t3code', 'claude-code', 'orchestrating', 'running', 'iteration'],
  effort: ['helpers', 'ui', 'tdd', 'debugging', 'prototype', 'domain', 'tracker', 'conflicts', 'landing', 'start', 'levels', 'runtimes', 'sharpen', 'verify'],
  review: ['survey'],
  learn: ['product-docs', 'home', 'models', 'roster'],
  handoff: [],
  write: ['visuals', 'reports'],
  install: [],
  manage: ['upgrade-4'],
  labels: [],
  ci: [],
  repo: [],
  reframe: [],
};

/** The three agents. A helper is the exception, so there are few kinds of one. */
export const AGENTS = ['reviewer', 'scout', 'builder'];

/** The ten templates, by stem; each ships as `templates/<stem>.template.md`. */
export const TEMPLATES = ['spec', 'vision', 'reference', 'context', 'rule', 'pull-request', 'issue', 'agents', 'product', 'drive'];

/**
 * 4.x protocol paths and what replaced each, as `.aep/`-relative file paths.
 *
 * Three readers: the installer removes every one of these on an upgrade, the
 * validator turns a link into one into a warning naming the successor rather
 * than an error, and the upgrade report lists such links in files the
 * repository owns. A null successor is a concept 5.0 dropped outright.
 *
 * Older retirements are here too (`policies/authority`, `skills/commit`), so a
 * tree that skipped releases still loses them.
 */
export const RETIRED = {
  'policies/artifacts.md': 'protocol.md',
  'policies/authority.md': 'protocol.md',
  'policies/engineering.md': 'protocol.md',
  'policies/execution.md': 'protocol.md',
  'policies/execution/parallel.md': 'skills/effort/helpers.md',
  'policies/reporting.md': 'skills/write.md',
  'policies/tracker.md': 'skills/effort/tracker.md',
  'skills/commit.md': 'skills/effort.md',
  'skills/commit/conflicts.md': 'skills/effort/conflicts.md',
  'skills/domain.md': 'skills/effort/domain.md',
  'skills/help.md': 'skills/manage.md',
  'skills/implement.md': 'skills/effort.md',
  'skills/implement/conflicts.md': 'skills/effort/conflicts.md',
  'skills/implement/diagnosing.md': 'skills/effort/debugging.md',
  'skills/implement/dispatch.md': 'skills/effort/helpers.md',
  'skills/plain.md': 'skills/write.md',
  'skills/plan.md': 'skills/effort.md',
  'skills/plan/depth.md': 'skills/effort.md',
  'skills/plan/design-it-twice.md': 'skills/effort.md',
  'skills/prose.md': 'skills/write.md',
  'skills/prototype.md': 'skills/effort/prototype.md',
  'skills/prototype/logic.md': 'skills/effort/prototype.md',
  'skills/prototype/ui.md': 'skills/effort/ui.md',
  'skills/prune.md': 'skills/manage.md',
  'skills/refine.md': 'skills/vision.md',
  'skills/research.md': 'skills/learn.md',
  'skills/review/findings.md': 'skills/review.md',
  'skills/review/smells.md': 'skills/review.md',
  'skills/specify.md': 'skills/effort.md',
  'skills/specify/out-of-scope.md': 'skills/effort.md',
  'skills/survey.md': 'skills/review/survey.md',
  'skills/survey/report.md': 'skills/review/survey.md',
  'skills/tasks.md': 'skills/effort.md',
  'skills/tasks/labels.md': 'skills/effort/tracker.md',
  'skills/tdd.md': 'skills/effort/tdd.md',
  'skills/tdd/mocking.md': 'skills/effort/tdd.md',
  'skills/tdd/tests.md': 'skills/effort/tdd.md',
  'skills/update.md': 'skills/manage.md',
  'skills/update/conversion.md': 'skills/manage.md',
  'skills/update/from-2.md': 'skills/manage.md',
  'skills/update/migration.md': 'skills/manage/upgrade-4.md',
  'agents/implementer.md': 'agents/builder.md',
  'agents/researcher.md': 'agents/scout.md',
  'agents/reviewer-correctness.md': 'agents/reviewer.md',
  'agents/reviewer-standards.md': 'agents/reviewer.md',
  'templates/agent.template.md': null,
  'templates/mode.template.md': null,
  'templates/plan.template.md': 'templates/spec.template.md',
  'templates/protocol.template.md': 'protocol.md',
  'templates/prototype.template.md': 'skills/effort/prototype.md',
  'templates/research.template.md': 'templates/reference.template.md',
  'templates/review.template.md': 'skills/review.md',
  'templates/skill.template.md': null,
  'templates/ticket.template.md': 'templates/spec.template.md',
  'scripts/frontier.mjs': 'scripts/aep.mjs',
  'scripts/position.mjs': 'scripts/aep.mjs',
  'scripts/scope.mjs': 'scripts/aep.mjs',
};

/**
 * What a `[[link]]` target into a retired path should point at now, as a link
 * target, or undefined where the target was never retired. Null is a retired
 * concept with no successor.
 */
export function retiredSuccessor(target) {
  const key = `${target}.md`;
  if (!Object.hasOwn(RETIRED, key)) return undefined;
  const next = RETIRED[key];
  return next === null ? null : next.replace(/\.md$/, '');
}

/**
 * The longest a `use-when` may be, in words.
 *
 * Measured rather than chosen. Across the sixty-eight triggers in the corpus the
 * longest legitimate one runs to thirty-seven words, and it earns them by listing
 * the cases it fires on. Forty is that plus headroom, so this catches a paragraph
 * and never a real trigger. A tighter bound picked from taste would have failed
 * artifacts that are correct, which is the more expensive mistake: a check that
 * rejects good work gets switched off.
 */
export const USE_WHEN_MAX_WORDS = 40;

/**
 * The shortest a `use-when` may be, in words.
 *
 * Also measured. The shortest legitimate trigger in the corpus is five words, so
 * four is the floor. It exists because the predicate test over-accepts by design:
 * "policies" ends in `es` and satisfies it, and a one-word noun is a topic no
 * matter what its last two letters are. A clause is not this short.
 */
export const USE_WHEN_MIN_WORDS = 4;

/**
 * A predicate, roughly. Copulas, auxiliaries, and the verbs this corpus uses.
 *
 * The distinction that matters is clause against noun phrase: "a task exists and
 * is ready to build" says when, and "Database documentation" says what about. A
 * clause needs a verb and a topic has none, so verb-presence is the test.
 *
 * Chosen against the corpus rather than from intuition. An earlier version of
 * this check looked for a gerund or a `when`, which is one idiom out of several,
 * and it failed thirty-five of the sixty-eight triggers here, every one of them
 * correct. This list leaves none of them failing.
 */
const PREDICATE = new RegExp(
  '\\b(is|are|was|were|be|being|been|has|have|had|does|do|did|need|needs|exist|exists|' +
  'differ|differs|carry|carries|reach|reaches|turn|turns|will|must|should|may|can|look|' +
  'looks|read|reads|find|finds|get|gets|go|goes|come|comes|stop|stops|live|lives|sit|' +
  'sits|hold|holds|say|says|want|wants|make|makes|take|takes|took|leave|leaves|stand|' +
  'stands|run|runs|ran|fail|fails|passes|become|becomes|becomes)\\b',
  'i',
);

/**
 * An inflected verb, roughly: a word ending in `-ed` or `-es`.
 *
 * The explicit list above is present-tense heavy, which a fixture caught: "a
 * trigger that predates the move" is a clause and the list did not know the
 * word. Rather than chase word forms one at a time, this accepts the two endings
 * that mark an English verb inflection, so `predates`, `vacated`, and `matches`
 * pass without being enumerated.
 *
 * It over-accepts. "advanced features" would satisfy it and is a noun phrase.
 * That direction is the right one to err in: a check that rejects correct work
 * gets switched off, and a check that misses one topic still catches the rest.
 */
const INFLECTED = /\b[a-z]{3,}(ed|es)\b/i;
const OPENS_WITH_GERUND = /^[a-z]+ing\b/i;

/** Lowercased, punctuation-stripped, single-spaced. For comparing two phrasings. */
function normalise(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/**
 * What is wrong with a `use-when`, as a list of reasons, empty when it is fine.
 *
 * `use-when` is the whole of applicability-first loading, and it is the one
 * field a machine cannot fully judge: "Database documentation" satisfies every
 * structural check and is a topic rather than a trigger, so an artifact carrying
 * it is loaded always or never. These are proxies. Each catches a real instance
 * of that failure; none of them catches a trigger that is well formed and wrong,
 * which is why the summary still says what it does not check.
 *
 * Four reasons, each firing on something the others do not:
 *
 *   clause     "Database documentation" is a subject with no predicate
 *   heading    a use-when that repeats the artifact's own title is its topic
 *   name       "policies", "engineering": the file saying its own name back
 *   length     past the bound it is a summary wearing a trigger's clothes
 *
 * "Is not a bare noun phrase" is not a fifth test. It is what the first one
 * catches, and stating it separately would report one check as two.
 */
export function useWhenProblems(value, { heading = '', name = '', directory = '' } = {}) {
  if (!isNonEmptyString(value)) return ['is missing'];

  const text = String(value).trim();
  const problems = [];
  const words = text.split(/\s+/);

  const hasPredicate = OPENS_WITH_GERUND.test(text) || PREDICATE.test(text) || INFLECTED.test(text);
  if (!hasPredicate || words.length < USE_WHEN_MIN_WORDS) {
    problems.push(
      'is a topic rather than a trigger. It names a subject and never an occasion, ' +
      'and an artifact that cannot be selected is loaded always or never',
    );
  }
  if (heading && normalise(text) === normalise(heading)) {
    problems.push('restates the artifact\'s own heading, which states its topic rather than its trigger');
  }
  for (const [label, candidate] of [['name', name], ['directory', directory]]) {
    if (candidate && normalise(text) === normalise(candidate)) {
      problems.push(`is the artifact's ${label} said back. That names it rather than saying when to load it`);
    }
  }
  if (words.length > USE_WHEN_MAX_WORDS) {
    problems.push(
      `is ${words.length} words, over ${USE_WHEN_MAX_WORDS}. Past that it summarises the artifact ` +
      'rather than saying when to reach for it',
    );
  }
  return problems;
}

/** Legal `status` values, by what declares them. */
export const SPEC_STATUSES = ['draft', 'accepted', 'implemented'];
/**
 * Who merges an effort: the human (`ask` is the same, in the human's own word:
 * the effort asks, the human merges), or the effort itself once its checks pass.
 */
export const MERGE_MODES = ['human', 'ask', 'auto'];
export const VISION_STATUSES = ['active', 'done'];
/** Who makes the product calls inside a vision's scope: the human, or the vision thread, recorded and reversible. */
export const PRODUCT_MODES = ['human', 'vision'];
/**
 * A vision's heartbeat: how often the vision thread checks every thread under
 * it, `<minutes>m` or `<hours>h`, at least 10 minutes, or `off`. 30 minutes
 * where unset.
 */
export const DEFAULT_HEARTBEAT = '30m';

/**
 * The stages an open effort moves through, in order. Progress is shown by
 * stage, not by ticks: checks often sit at 0 of N until late.
 */
export const STAGES = ['plan', 'build', 'prove', 'review', 'land'];

/** A spec's `stage:` as the effort writes it: a stage, and for review an optional round (`review 2`). Null when it is neither. */
export function parseStage(value) {
  const match = /^(plan|build|prove|review|land)(?: (\d+)(?:\/(\d+))?)?(?: \(build (\d+)\))?$/.exec(String(value ?? '').trim());
  if (!match || (match[2] && match[1] !== 'review')) return null;
  // Two rounds are the budget: a third round, or another budget, is no stage.
  if ((match[2] && (Number(match[2]) < 1 || Number(match[2]) > REVIEW_ROUNDS)) || (match[3] && Number(match[3]) !== REVIEW_ROUNDS) || (match[4] && Number(match[4]) < 1)) return null;
  return { stage: match[1], round: match[2] ? Number(match[2]) : null, build: match[4] ? Number(match[4]) : null };
}

/**
 * The stage an open effort is in: the later of what its record shows and what
 * its `stage:` says. Its record: closed (`implemented`) is land; every check
 * ticked is review; some ticked is prove; a commit past the one that opened it
 * is build; else plan. `build` is the spec's `build:`, which only a change to
 * the spec raises. Returns `{ stage, round, build, index }`.
 */
export function effortStage({ status = null, ticked = 0, total = 0, commits = 0, stage = null, build = null } = {}) {
  let derived = 'plan';
  if (commits > 0) derived = 'build';
  if (ticked > 0) derived = 'prove';
  if (total > 0 && ticked === total) derived = 'review';
  if (status === 'implemented') derived = 'land';
  const said = parseStage(stage);
  const pick = said && STAGES.indexOf(said.stage) >= STAGES.indexOf(derived) ? said : { stage: derived, round: null };
  // `build:` is the record; a stage that says `(build N)` stands in where it is missing.
  const number = Number(build ?? said?.build);
  return { stage: pick.stage, round: pick.round ?? null, build: Number.isInteger(number) && number > 1 ? number : null, index: STAGES.indexOf(pick.stage) };
}

/**
 * A stage in words: a review shows its round against the budget of two,
 * `review 1/2`, and a spec changed mid-effort shows its build, `(build 2)`.
 */
export function stageLabel({ stage, round = null, build = null }) {
  return `${stage}${round ? ` ${round}/${REVIEW_ROUNDS}` : ''}${build > 1 ? ` (build ${build})` : ''}`;
}

/** A text strip for a stage: one filled segment per stage done, as `■■■□□ review 1/2`. */
export function stageStrip({ stage, round = null, build = null, index }) {
  return `${STAGES.map((_, at) => (at < index ? '\u25a0' : '\u25a1')).join('')} ${stageLabel({ stage, round, build })}`;
}

export function heartbeatMinutes(value) {
  if (value === 'off') return 0;
  const match = /^(\d+)(m|h)$/.exec(String(value ?? ''));
  if (!match) return null;
  const minutes = Number(match[1]) * (match[2] === 'h' ? 60 : 1);
  return minutes >= 10 ? minutes : null;
}

/**
 * Reasoning effort. A spec says how hard its work is on AEP's own three-step
 * scale, and each agent maps that to its tool. A cap may sit above the scale,
 * at a tool's costlier settings, only because the human raised it.
 */
export const EFFORT_LEVELS = ['low', 'medium', 'high'];
export const EFFORT_CAPS = ['low', 'medium', 'high', 'xhigh', 'max'];
export const DEFAULT_EFFORT_CAP = 'high';

/** The human's AEP home: `$AEP_HOME`, else `~/.aep`. */
export function aepHome(env = process.env) {
  return env.AEP_HOME || path.join(os.homedir(), '.aep');
}

/** The rank of a cap or level, low first; -1 for anything else. */
export function effortRank(value) {
  return EFFORT_CAPS.indexOf(value);
}

/**
 * Model tiers and roles. The repository speaks in general terms only: a level
 * (`effort:`), a tier (`model:`, `fast`, `strong` or `frontier`, cheapest
 * first) and a role, the kind of work (`builder`, `reviewer`, `scout`, or a
 * specialist such as `3d`, `ui`, `systems`, `writing`). No model or provider
 * is named in a shared file: each person's profile masks the terms onto the
 * models they can reach, so two people on one repository run their own
 * models from the same spec.
 */
export const MODEL_TIERS = ['fast', 'strong', 'frontier'];
export const DEFAULT_MODEL_TIER = 'strong';
export const REVIEW_ROUNDS = 2;

/**
 * A role is a blueprint: its default tier and level, and its minimum tier.
 * `effort` means the effort's own; a reviewer is never weaker than the builder
 * it reviews. Only read-only scouting and mechanical edits a check verifies may
 * run on `fast`: whatever designs, builds, debugs, reviews or judges runs on
 * `strong` or above, since a model choice must never be what fails. A role not
 * listed is a specialist: strong, at the effort's level.
 */
export const ROLES = {
  builder: { tier: 'effort', level: 'effort', min: 'strong' },
  reviewer: { tier: 'strong', level: 'high', atLeast: 'builder', min: 'strong' },
  scout: { tier: 'fast', level: 'medium', min: 'fast' },
  mechanical: { tier: 'fast', level: 'medium', min: 'fast' },
  vision: { tier: 'strong', level: 'medium', min: 'strong' },
};
export const SPECIALIST = { tier: 'strong', level: 'effort', min: 'strong' };
export const SPECIALIST_EXAMPLES = ['3d', 'ui', 'systems', 'writing', 'data', 'security'];

/** True for a tier: `fast`, `strong` or `frontier`, and nothing that names a model. */
export function isModelTier(value) {
  return MODEL_TIERS.includes(value);
}

/**
 * Words that name a model family or a provider, never a role: a shared file
 * says what the job is, and the profile alone says which model does it.
 */
export const MODEL_WORDS = /^(?:claude|opus|sonnet|haiku|fable|codex|gpt|gemini|llama|mistral|mixtral|grok|deepseek|qwen|phi|o\d)(?:[-.\d]|$)|^(?:anthropic|openai|xai|cohere)$/;

/** True for a role word: lowercase, one word, an open vocabulary, and never a model's or a provider's name. */
export function isRole(value) {
  return typeof value === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(value) && !MODEL_WORDS.test(value);
}

/** The rank of a tier, cheapest first; -1 for anything else. */
export function tierRank(value) {
  return MODEL_TIERS.indexOf(value);
}

const PROJECT_RULE = '.aep/rules/agents.md';

/**
 * The project's own agent settings, from the optional `rules/agents.md` under
 * its `.aep/`: `effort-cap:`, which can only lower the cap, and `model:`, the
 * tier its specs default to. Being a rule, it tightens and never loosens.
 * Problems name the file by its repository path, never an absolute one.
 */
export function projectAgents(aepRoot) {
  const file = aepRoot ? path.join(aepRoot, 'rules', 'agents.md') : null;
  const problems = [];
  if (!file || !fs.existsSync(file)) return { file: null, cap: undefined, model: undefined, problems };
  const fields = readArtifact(file).fields;
  let model = fields.model;
  if (model !== undefined && !isModelTier(model)) {
    problems.push(`model "${model}" in ${PROJECT_RULE} is not a tier (${MODEL_TIERS.join(', ')}), so it is ignored`);
    model = undefined;
  } else if (model !== undefined && tierRank(model) < tierRank(ROLES.builder.min)) {
    problems.push(`model "${model}" in ${PROJECT_RULE} is below a builder's minimum, ${ROLES.builder.min}: a builder builds logic, so it is ignored; fast is for scouts and mechanical work`);
    model = undefined;
  }
  return { file, cap: fields['effort-cap'], model, problems };
}

/**
 * The cap in force, and where it came from. The human's profile sets it either
 * way (`effort-cap:` in `~/.aep/profile.md`), else it is the default; the
 * project's `rules/agents.md` and a vision can only lower it. The lowest that
 * applies wins. A value that is not a cap is ignored and named in `problems`,
 * so a typo never lifts the ceiling, and neither does a project.
 */
export function effortCap({ home = aepHome(), project = null, vision = null } = {}) {
  const problems = [];
  let level = DEFAULT_EFFORT_CAP;
  let from = 'default';
  const profile = path.join(home, 'profile.md');
  const set = fs.existsSync(profile) ? readArtifact(profile).fields['effort-cap'] : undefined;
  if (set !== undefined) {
    if (effortRank(set) >= 0) {
      level = set;
      from = 'profile';
    } else problems.push(`effort-cap "${set}" in ${profile} is not one of ${EFFORT_CAPS.join(', ')}, so the default holds`);
  }
  if (project && project.cap !== undefined) {
    if (effortRank(project.cap) < 0) problems.push(`effort-cap "${project.cap}" in ${PROJECT_RULE} is not one of ${EFFORT_CAPS.join(', ')}`);
    else if (effortRank(project.cap) > effortRank(level)) problems.push(`effort-cap "${project.cap}" in ${PROJECT_RULE} is above the cap, ${level}: only the profile raises it`);
    else if (effortRank(project.cap) < effortRank(level)) {
      level = project.cap;
      from = 'project';
    }
  }
  if (vision && vision.cap !== undefined) {
    if (effortRank(vision.cap) < 0) problems.push(`effort-cap "${vision.cap}" in vision ${vision.slug} is not one of ${EFFORT_CAPS.join(', ')}`);
    else if (effortRank(vision.cap) < effortRank(level)) {
      level = vision.cap;
      from = `vision ${vision.slug}`;
    }
  }
  return { level, from, profile, problems };
}

/** The one sentence install, upgrade, status and the session hook say about the cap. */
export function effortCapNotice(cap) {
  const why = cap.from === 'default' ? 'the default' : cap.from === 'profile' ? 'set in your profile'
    : cap.from === 'project' ? 'lowered by this project\'s rules/agents.md' : `lowered by ${cap.from}`;
  return `efforts are capped at ${cap.level} (${why}): no agent runs above it on its own. ` +
    `Change it with effort-cap: low, medium, high, xhigh or max in the frontmatter of ${cap.profile ?? '~/.aep/profile.md'}; a project (rules/agents.md) or a vision can lower it with effort-cap: in its file`;
}

/**
 * The human's model roster, from the profile's frontmatter: `models:`, a list
 * of entries, each a model's `id`, its `provider` (Claude's ids carry it), the
 * `tier`s and `role`s it serves (none: every base role), its `levels:` per role
 * (`any` for the rest, the keys being roles it serves too), `default: true` for
 * the model that serves any role, `use: rare` for a costly model that runs only
 * when one of its `when:` triggers fires, and `good-for`; and `floor:`, the id
 * of the cheapest model anything may run on. A bad entry is ignored and named.
 */
export function modelRoster({ home = aepHome() } = {}) {
  const profile = path.join(home, 'profile.md');
  const artifact = fs.existsSync(profile) ? readArtifact(profile) : { fields: {}, errors: [] };
  const fields = artifact.fields;
  // A roster the parser could not read is said, never taken for no roster.
  const problems = (artifact.errors ?? []).filter((error) => /^line \d+/.test(error)).map((error) => `${profile} frontmatter, ${error}`);
  const entries = [];
  const list = (value) => [].concat(value ?? []).map((item) => String(item).trim()).filter(Boolean);
  for (const [at, raw] of [].concat(fields.models ?? []).entries()) {
    if (!raw || typeof raw !== 'object' || !raw.id) {
      problems.push(`models entry ${at + 1} in ${profile} has no id, so it is ignored`);
      continue;
    }
    const id = String(raw.id).trim();
    const tiers = list(raw.tiers ?? raw.tier);
    const bad = tiers.filter((tier) => !isModelTier(tier));
    if (bad.length) problems.push(`model ${id} in ${profile} names ${bad.join(', ')}, not a tier (${MODEL_TIERS.join(', ')})`);
    const good = tiers.filter(isModelTier);
    if (!good.length) {
      problems.push(`model ${id} in ${profile} serves no tier, so it is ignored`);
      continue;
    }
    if (entries.some((entry) => entry.id === id)) {
      problems.push(`model ${id} is listed twice in ${profile}; the first holds`);
      continue;
    }
    const levels = {};
    if (raw.levels && typeof raw.levels === 'object' && !Array.isArray(raw.levels)) {
      for (const [role, level] of Object.entries(raw.levels)) {
        if (effortRank(level) >= 0) levels[role] = level;
        else problems.push(`model ${id} in ${profile} gives ${role} the level "${level}", not one of ${EFFORT_CAPS.join(', ')}, so it is ignored`);
      }
    } else if (raw.levels !== undefined) problems.push(`model ${id} in ${profile} has levels that are not a map (levels: { builder: high }), so they are ignored`);
    const roles = [...new Set([...list(raw.roles ?? raw.role), ...Object.keys(levels).filter((role) => role !== 'any')])];
    entries.push({
      id,
      provider: raw.provider ? String(raw.provider).trim() : (/^claude\b/i.test(id) ? 'claude' : null),
      tiers: good,
      roles,
      rare: raw.use === 'rare',
      when: list(raw.when),
      levels,
      default: raw.default === 'true' || raw.default === true,
      good_for: raw['good-for'] ? String(raw['good-for']).trim() : '',
    });
  }
  let floor = fields.floor ? String(fields.floor).trim() : null;
  let floorRank = 0;
  if (floor) {
    const entry = entries.find((item) => item.id === floor);
    if (!entry) {
      problems.push(`floor ${floor} in ${profile} is not a model of the roster, so no floor holds`);
      floor = null;
    } else floorRank = Math.min(...entry.tiers.map(tierRank));
  }
  return { entries, floor, floorRank, profile, problems, from: entries.length ? 'profile' : 'none' };
}

/**
 * Which providers this machine can launch, found now and never stored: the
 * runtime's own word (`--reach`, else `AEP_REACH`, a comma list), or else a
 * provider's sign-in on this machine. A provider AEP does not know is taken as
 * reachable, since its launch is the only test there is.
 */
const PROVIDER_ALIASES = { anthropic: 'claude', codex: 'openai', gpt: 'openai', gemini: 'google' };
const SIGN_INS = {
  claude: { keys: ['ANTHROPIC_API_KEY', 'CLAUDE_CODE_OAUTH_TOKEN', 'CLAUDECODE'], files: (home, env) => [env.CLAUDE_CONFIG_DIR || path.join(home, '.claude')] },
  openai: { keys: ['OPENAI_API_KEY', 'CODEX_API_KEY'], files: (home, env) => [path.join(env.CODEX_HOME || path.join(home, '.codex'), 'auth.json')] },
  google: { keys: ['GEMINI_API_KEY', 'GOOGLE_API_KEY'], files: (home) => [path.join(home, '.gemini', 'oauth_creds.json'), path.join(home, '.gemini', 'settings.json')] },
};
const providerKey = (provider) => {
  const name = String(provider ?? '').trim().toLowerCase();
  return PROVIDER_ALIASES[name] ?? name;
};
export function providerReach({ list = null, env = process.env, home = os.homedir() } = {}) {
  const said = typeof list === 'string' && list.trim() ? list : env.AEP_REACH;
  if (typeof said === 'string' && said.trim()) {
    const named = new Set(said.split(',').map(providerKey).filter(Boolean));
    return { from: list ? '--reach' : 'AEP_REACH', reachable: (provider) => !provider || named.has(providerKey(provider)) };
  }
  return {
    from: 'sign-ins',
    reachable: (provider) => {
      const known = provider ? SIGN_INS[providerKey(provider)] : null;
      if (!known) return true;
      return known.keys.some((key) => Boolean(env[key])) || known.files(home, env).some((file) => fs.existsSync(file));
    },
  };
}

/** A trigger as said, for matching: lowercase, one space, no closing stop. */
// Words only: case, spacing and punctuation never decide whether a trigger fires.
const triggerKey = (value) => String(value ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/**
 * True when `said` names one of the entry's `when:` triggers whole, alone or
 * inside a longer account (`adversarial review of 3d or art work for the
 * castle`). A part of a trigger never fires it: `adversarial review` drops
 * the qualifier that made the costly model the right one.
 */
export function triggerFires(entry, said) {
  const key = triggerKey(said);
  if (!key) return false;
  if (!entry.when?.length) return true;
  return entry.when.some((trigger) => {
    const own = triggerKey(trigger);
    return Boolean(own) && (own === key || ` ${key} `.includes(` ${own} `));
  });
}

/**
 * The model for one job, by the profile's mask. A model choice must never be
 * the cause of a failure, so cost comes second: a role never runs below its
 * minimum (`strong` for all but `scout` and `mechanical`), never below the
 * floor, and a costly `use: rare` model runs only when one of its `when:`
 * triggers fires, when frontier itself was asked for, or as the last model
 * that serves. Otherwise the cheapest entry, in tier order then roster order,
 * that serves the tier and the role: one that names the role, then the
 * `default: true` model, then a general one (no roles; every base role and,
 * said, a specialist). The floor is a model: nothing runs at a tier below its
 * own, and at a tier it serves nothing listed before it. Where none serves, the
 * nearest stronger tier runs; where nothing at or above serves, the strongest
 * model there is; `fallback` says which, and why. `reach` says which providers
 * this machine can launch: an unreachable pick falls back up or across, a level
 * higher where it goes across (`raise`), and says so; when nothing is
 * reachable the finding is set aside. `avoid` keeps a round off a model and its
 * provider where the roster has another. Never stops: with no roster, or
 * nothing at the role's minimum, `model` is null and the runtime's own runs.
 */
export function routeModel(roster, { role = 'builder', tier = DEFAULT_MODEL_TIER, when = null, reason = null, avoid = null, reach = null } = {}) {
  const trigger = when ?? reason ?? null;
  if (!roster.entries.length) {
    return { role, tier, model: null, fallback: 'no model roster in the profile: the runtime\'s own model runs; propose a roster with /aep:manage', notes: [], trigger };
  }
  const live = reach ? roster.entries.filter((entry) => reach.reachable(entry.provider)) : roster.entries;
  const preferred = routeAmong(roster, roster.entries, { role, tier, trigger, avoid, filtered: false });
  if (!reach || !preferred.entry || live.includes(preferred.entry)) return shapePick(role, preferred, trigger);
  if (!live.length) {
    const pick = shapePick(role, preferred, trigger);
    pick.notes.push(`no model in the roster is reachable from here (${reach.from}), so reachability is set aside`);
    return pick;
  }
  const fallback = routeAmong(roster, live, { role, tier, trigger, avoid, filtered: true });
  const pick = shapePick(role, fallback, trigger);
  pick.unreachable = preferred.entry.id;
  if (pick.model) {
    const across = tierRank(fallback.tier) <= tierRank(preferred.tier);
    if (across) pick.raise = 1;
    pick.notes.unshift(`${role} ran on ${pick.model.id}: ${preferred.entry.id} is not reachable`);
  } else pick.notes.unshift(`${preferred.entry.id} is not reachable, and no reachable model serves ${role} at ${preferred.tier}`);
  return pick;
}

function shapePick(role, chosen, trigger) {
  const model = chosen.entry ? {
    id: chosen.entry.id,
    provider: chosen.entry.provider,
    good_for: chosen.entry.good_for,
    level: chosen.entry.levels?.[role] ?? chosen.entry.levels?.any ?? null,
  } : null;
  const fired = chosen.entry?.rare && chosen.how === 'fired' ? trigger : null;
  return { role, tier: chosen.tier, model, fallback: chosen.gap, notes: chosen.notes, trigger: fired ?? (chosen.entry?.rare ? trigger : null) };
}

/** The role's minimum tier: what designs, builds, debugs, reviews or judges runs on strong or above. */
export function roleMinimum(role) {
  return (ROLES[role] ?? SPECIALIST).min;
}

function routeAmong(roster, entries, { role, tier, trigger, avoid, filtered }) {
  const notes = [];
  const base = Object.hasOwn(ROLES, role);
  const floorIndex = roster.floor ? roster.entries.findIndex((entry) => entry.id === roster.floor) : -1;
  const floorTiers = floorIndex >= 0 ? roster.entries[floorIndex].tiers : [];
  // At any tier the floor serves, a model listed before it is cheaper than the
  // floor the human named, so it does not run there; below the floor's lowest
  // tier nothing runs.
  const allowed = (entry, rank) => floorIndex < 0 || (rank >= roster.floorRank && (!floorTiers.includes(MODEL_TIERS[rank]) || roster.entries.indexOf(entry) >= floorIndex));
  const asked = Math.max(tierRank(tier), 0);
  const least = tierRank(roleMinimum(role));
  const start = Math.max(asked, roster.floorRank, least);
  const top = (entry) => Math.max(...entry.tiers.map(tierRank));
  const named = (entry) => entry.roles.includes(role);
  const general = (entry) => entry.roles.length === 0;
  const serves = (entry) => named(entry) || entry.default || general(entry);
  const rareOk = (entry) => !entry.rare || tier === 'frontier' || (Boolean(trigger) && triggerFires(entry, trigger));
  // A second round may ask for another model, and another provider, for other blind spots.
  const away = (entry) => (!avoid ? 0 : entry.id === avoid.id ? 2 : avoid.provider && entry.provider === avoid.provider ? 1 : 0);
  const order = (entry) => (named(entry) ? 0 : entry.default ? 1 : 2);
  const how = (entry) => ['named', 'default', 'general'][order(entry)];
  const at = (rank, ok) => {
    const pool = entries.filter((entry) => entry.tiers.includes(MODEL_TIERS[rank]) && allowed(entry, rank) && serves(entry) && ok(entry));
    pool.sort((x, y) => away(x) - away(y) || order(x) - order(y) || roster.entries.indexOf(x) - roster.entries.indexOf(y));
    return pool.length ? { entry: pool[0], tier: MODEL_TIERS[rank], how: how(pool[0]) } : null;
  };
  let pick = null;
  // A trigger the human wrote for a rare model asks for that model: it runs,
  // at its own tier, even for a role it is not listed for, as `adversarial
  // review of 3d work` brings the 3d model to the reviewer.
  if (trigger) {
    for (const entry of entries) {
      if (!entry.rare || !entry.when?.length || !triggerFires(entry, trigger)) continue;
      const rank = entry.tiers.map(tierRank).filter((r) => r >= start && allowed(entry, r)).sort((a, b) => a - b)[0];
      if (rank !== undefined) {
        pick = { entry, tier: MODEL_TIERS[rank], how: 'fired' };
        break;
      }
    }
  }
  for (let rank = start; rank < MODEL_TIERS.length && !pick; rank += 1) pick = at(rank, rareOk);
  // Then a rare model that serves, before anything weaker.
  for (let rank = start; rank < MODEL_TIERS.length && !pick; rank += 1) {
    pick = at(rank, (entry) => entry.rare);
    if (pick) pick.how = 'rare';
  }
  const where = filtered ? 'reachable from here' : 'in the profile';
  const lift = start > asked
    ? (roster.floorRank >= least && roster.floorRank > asked
      ? { said: `the floor, ${roster.floor},`, to: MODEL_TIERS[start] }
      : { said: `the ${role}'s minimum (fast is for scouts and mechanical work)`, to: MODEL_TIERS[start] })
    : null;
  // What the asked tier had that the pick passed over, so a message never says
  // nothing serves where a rare use or a second round set it aside.
  const there = entries.filter((entry) => entry.tiers.includes(MODEL_TIERS[asked]) && serves(entry) && allowed(entry, asked));
  const rareWhy = (list) => {
    const triggers = [...new Set(list.flatMap((entry) => entry.when ?? []))];
    return triggers.length ? `pass --when with one of its triggers: ${triggers.join('; ')}` : 'pass --when with the reason';
  };
  const why = there.length && !lift && there.every((entry) => entry.rare) ? ` without a trigger (a rare model does: ${rareWhy(there)})` : '';
  let gap = null;
  if (!pick) {
    // Nothing at or above the tier serves the role: the strongest model the
    // floor allows, never below the role's minimum, runs, one that serves the
    // role first; the gap names it, so it never runs unsaid.
    const candidates = entries.filter((entry) => top(entry) >= least && allowed(entry, top(entry)));
    if (!candidates.length) {
      return {
        entry: null,
        tier: MODEL_TIERS[start],
        how: 'none',
        notes,
        gap: `no model ${where} serves ${role} at ${MODEL_TIERS[Math.max(least, roster.floorRank)]} or above: the runtime's own model runs; add one to the roster`,
      };
    }
    candidates.sort((x, y) => top(y) - top(x) || (serves(x) ? 0 : 1) - (serves(y) ? 0 : 1) || away(x) - away(y));
    const strongest = candidates[0];
    const runsAt = MODEL_TIERS[top(strongest)];
    pick = { entry: strongest, tier: runsAt, how: 'any' };
    const lifted = lift ? `${lift.said} lifts ${role} to ${lift.to}, and ` : '';
    gap = `${lifted}no model ${where} serves ${role} at ${MODEL_TIERS[start]} or above: ${strongest.id}${serves(strongest) ? '' : ` (kept for ${strongest.roles.join(', ')})`}, at ${runsAt}, runs instead; add one to the roster`;
  } else if (pick.how === 'fired') {
    notes.push(`${pick.entry.id} runs: ${triggerKey(trigger)}`);
  } else if (tierRank(pick.tier) > asked) {
    if (lift) {
      gap = `${lift.said} lifts ${role} from ${MODEL_TIERS[asked]} to ${lift.to}: ${pick.entry.id}${tierRank(pick.tier) > start ? `, at ${pick.tier}, the nearest that serves,` : ''} runs`;
    } else if (pick.how === 'named') {
      notes.push(`${role} runs on ${pick.entry.id} at ${pick.tier}, as the roster names it`);
    } else {
      gap = `no model ${where} serves ${role} at ${MODEL_TIERS[asked]}${why}: ${pick.entry.id}, the nearest stronger, runs`;
    }
  } else if (!base && pick.how === 'default') {
    const rareNamed = entries.filter((entry) => entry.rare && named(entry));
    if (rareNamed.length) notes.push(`${rareNamed.map((entry) => entry.id).join(', ')} names ${role} and is for rare use: ${rareWhy(rareNamed)}`);
  } else if (!base && pick.how === 'general') {
    const rareNamed = entries.filter((entry) => entry.rare && named(entry));
    gap = rareNamed.length
      ? `the model that names the role ${role} is for rare use (${rareWhy(rareNamed)}): ${pick.entry.id} serves it as a general ${pick.tier} model`
      : `no model ${where} names the role ${role}: ${pick.entry.id} serves it as a general ${pick.tier} model`;
  }
  if (pick.entry.rare && pick.how !== 'fired' && !(trigger && triggerFires(pick.entry, trigger)) && tier !== 'frontier') notes.push(`${pick.entry.id} is for rare use: it runs because nothing else serves; record why`);
  if (avoid && pick.entry.id === avoid.id) notes.push(`no second model serves ${role} at ${pick.tier} or the fallback: the same model runs this round too`);
  return { ...pick, gap, notes };
}

/**
 * The tier a role runs at for an effort: its blueprint, the effort's own for a
 * builder (the spec's `model:`, else the project's, else strong), and for a
 * reviewer never below the builder it reviews; never below the role's minimum.
 */
export function roleTier(role, { spec = null, project = null, builder = null } = {}) {
  const effortTier = isModelTier(spec) ? spec : isModelTier(project) ? project : DEFAULT_MODEL_TIER;
  const blueprint = ROLES[role] ?? SPECIALIST;
  let tier = blueprint.tier === 'effort' ? effortTier : blueprint.tier;
  if (!ROLES[role] && isModelTier(spec)) tier = spec;
  if (blueprint.atLeast) {
    const floor = isModelTier(builder) ? builder : effortTier;
    if (tierRank(floor) > tierRank(tier)) tier = floor;
  }
  if (tierRank(blueprint.min) > tierRank(tier)) tier = blueprint.min;
  return tier;
}

/**
 * The level a role runs at for an effort, lowered to the cap: the spec's
 * `effort:` for a role that takes the effort's, else the roster entry's level
 * for the role (`model`), else the blueprint's.
 */
export function roleLevel(role, { spec = null, cap = DEFAULT_EFFORT_CAP, model = null } = {}) {
  const blueprint = ROLES[role] ?? SPECIALIST;
  const own = effortRank(model) >= 0 ? model : null;
  const wanted = blueprint.level === 'effort'
    ? (effortRank(spec) >= 0 ? spec : own ?? 'medium')
    : own ?? blueprint.level;
  return effortRank(wanted) > effortRank(cap) ? cap : wanted;
}

/** One step up the level scale, never above the cap. */
export function levelUp(level, cap = DEFAULT_EFFORT_CAP) {
  const next = EFFORT_CAPS[Math.min(effortRank(level) + 1, EFFORT_CAPS.length - 1)];
  return effortRank(next) > effortRank(cap) ? (effortRank(level) > effortRank(cap) ? cap : level) : next;
}

/** One line for the roster: each model with what it serves, whether this machine reaches it, and the floor. */
export function rosterText(roster, reach = null) {
  if (!roster.entries.length) return 'none in the profile: each agent runs on its runtime\'s own model';
  const one = (entry) => `${entry.id}${entry.provider ? ` (${entry.provider})` : ''}: ${entry.tiers.join('/')}${entry.roles.length ? `, ${entry.roles.join('/')}` : ''}${entry.default ? ', default' : ''}${entry.rare ? ', rare' : ''}${reach && !reach.reachable(entry.provider) ? ', not reachable' : ''}`;
  return `${roster.entries.map(one).join('; ')}${roster.floor ? `; floor ${roster.floor}` : ''}`;
}

/**
 * The AEP home, as `aep status` and the session hook say it: where it is and
 * why, what it holds, and every override in force, from the environment and
 * the profile; a project's own settings are the repository's and said with it.
 * Only values that change something are named, never a profile's prose.
 */
export function homeReport({ env = process.env } = {}) {
  const home = aepHome(env);
  const cap = effortCap({ home });
  const roster = modelRoster({ home });
  let references = 0;
  try {
    references = fs.readdirSync(path.join(home, 'references')).filter((name) => name.endsWith('.md')).length;
  } catch {
    references = 0;
  }
  const overrides = [];
  if (env.AEP_HOME) overrides.push('AEP_HOME moves the home');
  if (cap.from === 'profile' && cap.level !== DEFAULT_EFFORT_CAP) overrides.push(`effort-cap ${cap.level}, from the profile`);
  if (roster.entries.length) overrides.push(`a roster of ${roster.entries.length} ${roster.entries.length === 1 ? 'model' : 'models'}${roster.floor ? `, floor ${roster.floor}` : ''}, from the profile`);
  for (const name of ['AEP_DISK_FLOOR', 'AEP_DISK_WARN']) if (env[name]) overrides.push(`${name}=${env[name]}`);
  return {
    path: home,
    from: env.AEP_HOME ? 'AEP_HOME' : 'default',
    profile: fs.existsSync(path.join(home, 'profile.md')),
    references,
    overrides,
  };
}

/** The line status prints about the home. */
export function homeLine(report) {
  const why = report.from === 'AEP_HOME' ? 'set by AEP_HOME' : 'the default; AEP_HOME moves it';
  const holds = `${report.profile ? 'a profile' : 'no profile'} and ${report.references} ${report.references === 1 ? 'reference' : 'references'}`;
  return `AEP home: ${report.path} (${why}), with ${holds}. Overrides in force: ${report.overrides.length ? report.overrides.join('; ') : 'none'}`;
}

/**
 * The global instructions files runtimes read in every project, under the
 * user's home. Before 5.4 a human kept AEP's cross-project rules there; AEP
 * now carries each, and the upgrade report names the lines that can go.
 */
export const GLOBAL_INSTRUCTIONS = [
  { runtime: 'Claude Code', file: ['.claude', 'CLAUDE.md'] },
  { runtime: 'Codex', file: ['.codex', 'AGENTS.md'] },
  { runtime: 'opencode', file: ['.config', 'opencode', 'AGENTS.md'] },
];

/** What AEP now carries, by the wording that gives it away, and where it lives now. */
export const CARRIED = [
  { pattern: /\/aep:(?:install|manage)\b|\.claude\/tenure\.md/i, now: 'which layout a repository has and what to offer: the session hook, in every repository' },
  { pattern: /(?:~\/\.aep\/|AEP_HOME)\S*\s*(?:\S+\s+){0,6}?(?:profile|references)|~\/\.aep\/(?:profile|references)/i, now: 'where knowledge is written: the session hook and the learn skill (skills/learn/home)' },
  { pattern: /sub-?agents?\b[^\n]*\b(?:opus|sonnet|haiku|fable)\b|model: "?(?:opus|sonnet|haiku|fable)\b/i, now: 'the model agents run on: the model roster (models:) in ~/.aep/profile.md' },
  { pattern: /outranks? this file|own instructions outrank/i, now: 'which instructions win: the protocol\'s Memory section' },
  { pattern: /plugin marketplace update aep|plugin update aep@/i, now: 'shipping a change to AEP: AEP\'s own AGENTS.md' },
];

/**
 * The parts of a global instructions file AEP now carries: each `##` section,
 * and each line before the first, that matches a carried rule, with its line
 * range. A part matching nothing is the human's and is never named.
 */
export function carriedLines(text) {
  const lines = String(text ?? '').split(/\r?\n/);
  const parts = [];
  let start = null;
  lines.forEach((line, index) => {
    if (/^##\s/.test(line)) {
      if (start !== null) parts.push({ from: start, to: index - 1 });
      start = index;
    } else if (start === null && line.trim()) parts.push({ from: index, to: index });
  });
  if (start !== null) parts.push({ from: start, to: lines.length - 1 });
  const found = [];
  for (const part of parts) {
    let to = part.to;
    while (to > part.from && !lines[to].trim()) to -= 1;
    const body = lines.slice(part.from, to + 1).join('\n');
    const now = [...new Set(CARRIED.filter((rule) => rule.pattern.test(body)).map((rule) => rule.now))];
    if (now.length) found.push({ lines: part.from === to ? `${part.from + 1}` : `${part.from + 1}-${to + 1}`, heading: /^##\s+(.*)/.exec(lines[part.from])?.[1] ?? null, now });
  }
  return found;
}

/** Each global instructions file under `home` that holds lines AEP carries. */
export function carriedGlobals(home = os.homedir()) {
  const out = [];
  for (const entry of GLOBAL_INSTRUCTIONS) {
    const file = path.join(home, ...entry.file);
    let text;
    try {
      text = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    const parts = carriedLines(text);
    if (parts.length) out.push({ runtime: entry.runtime, file, parts });
  }
  return out;
}

/**
 * A reference's own frontmatter, beyond `use-when`.
 *
 * `version` is the tool version the reference was verified against and `source`
 * is where (a URL, a path, or `--help`); together they are what makes a
 * reference checkable when the tool moves on. `tool` names the package to look
 * for in a manifest where it differs from the file's stem.
 */
export const REFERENCE_FIELDS = { required: ['version', 'source'], optional: ['tool'] };

/**
 * The status ladder, as rows a script can compute with.
 *
 * Two inputs, and two outputs:
 *
 *   spec           the `spec.md` `status:` this row projects, and null on a row
 *                  no file reaches
 *   changeRequest  `merged` or `closed`, the observed state that selects a
 *                  terminal row, and null everywhere else
 *   issue          the label the issue carries
 *   pullRequest    the label the change request carries
 *
 * `spec.md` stops at `implemented`, so `status: done` is reachable from no file:
 * it turns on whether a human merged the change request or closed it, and a
 * consumer left to know that on its own can get it wrong.
 *
 * `accepted` reaches two rows, `ready` and `in progress`, because starting the
 * build moves the label without moving the field. So a spec status projects onto
 * the set of labels it may legitimately show.
 */
export const STATUS_LADDER = [
  {
    effort: 'the spec is being drafted',
    spec: 'draft',
    changeRequest: null,
    issue: 'status: backlog',
    pullRequest: 'status: backlog',
  },
  {
    effort: 'the spec is accepted',
    spec: 'accepted',
    changeRequest: null,
    issue: 'status: ready',
    pullRequest: 'status: ready',
  },
  {
    effort: 'the owner is building',
    spec: 'accepted',
    changeRequest: null,
    issue: 'status: in progress',
    pullRequest: 'status: in progress',
  },
  {
    effort: 'every check is ticked, and the spec is stamped `implemented`',
    spec: 'implemented',
    changeRequest: null,
    issue: 'status: in review',
    pullRequest: 'status: in review',
  },
  {
    effort: 'merged',
    spec: null,
    changeRequest: 'merged',
    issue: 'status: done',
    pullRequest: 'status: done',
  },
  {
    effort: 'closed without merging',
    spec: null,
    changeRequest: 'closed',
    issue: 'status: done',
    pullRequest: 'status: done',
  },
];

/**
 * Directories that must never exist under `.aep/`.
 *
 * A retired directory is not the same as one this release happens not to ship:
 * its whole concept is gone, so there is nothing to decide. `policies/` joins at
 * 5.0.0; the upgrade removes what 4.x shipped there.
 */
export const FORBIDDEN_DIRS = ['decisions', 'tools', 'grill', 'modes', 'policies'];

/**
 * Directories retired as per-clone state. Nothing in them is anybody's work, so
 * an upgrade deletes them whole, and a check only warns: another clone pulling a
 * 5.0 `.gitignore` keeps its old copy until it upgrades or deletes it.
 */
export const RETIRED_PER_CLONE_DIRS = ['position'];

/**
 * Where an artifact needs no `use-when`.
 *
 * Every Markdown artifact under `.aep/` carries one, because selection depends
 * on it, except the derived index and what an effort or a vision holds: those are
 * found by their directory, not by a trigger.
 */
export function useWhenRequired(relative) {
  if (relative === 'index.md') return false;
  const top = topDirOf(relative);
  return top !== 'efforts' && top !== 'visions';
}

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

/**
 * Strips one layer of YAML quoting from a scalar.
 * Unquoted values are returned trimmed, which is what every AEP scalar wants.
 */
function unquote(raw) {
  const value = raw.trim();
  if (value.length >= 2) {
    const first = value[0];
    const last = value[value.length - 1];
    if (first === '"' && last === '"') return value.slice(1, -1);
    if (first === "'" && last === "'") return value.slice(1, -1).replaceAll("''", "'");
  }
  return value;
}

/**
 * True where a quote at `i` opens a quoted scalar: at the start of a value or
 * of a list or map item, never inside a word, as in `the human's call`.
 */
function opensQuote(text, i) {
  const before = text.slice(0, i).trimEnd();
  return before === '' || /[[{,:]$/.test(before);
}

/**
 * A value with its trailing YAML comment removed: an unquoted `#` that starts
 * the value or follows whitespace. A `#` inside quotes, or inside a word as in
 * `C#`, is part of the value.
 */
export function stripComment(raw) {
  let quote = null;
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (quote) {
      // YAML writes a quote inside single quotes doubled: `'it''s'`.
      if (ch === quote && quote === "'" && raw[i + 1] === "'") i += 1;
      else if (ch === quote) quote = null;
    } else if ((ch === '"' || ch === "'") && opensQuote(raw, i)) {
      quote = ch;
    } else if (ch === '#' && (i === 0 || /\s/.test(raw[i - 1]))) {
      return raw.slice(0, i);
    }
  }
  return raw;
}

/**
 * The parts of an inline list or map body, split at commas outside quotes and
 * brackets, so `a (b, c), d` is two parts; unbalanced text splits at every comma.
 */
function splitTop(inner) {
  const parts = [];
  let depth = 0;
  let quote = null;
  let start = 0;
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (quote) {
      if (ch === quote && quote === "'" && inner[i + 1] === "'") i += 1;
      else if (ch === quote) quote = null;
    } else if ((ch === '"' || ch === "'") && opensQuote(inner, i)) quote = ch;
    else if ('([{'.includes(ch)) depth += 1;
    else if (')]}'.includes(ch)) depth -= 1;
    else if (ch === ',' && depth === 0) {
      parts.push(inner.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(inner.slice(start));
  return depth === 0 && !quote ? parts : inner.split(',');
}

/** Splits an inline `[a, b, c]` array, tolerating an empty one. */
function parseInlineArray(raw) {
  const inner = raw.slice(1, -1).trim();
  if (inner === '') return [];
  return splitTop(inner).map(unquote);
}

/** An inline `{ a: b, c: [d, e] }` map, as a roster entry's `levels:` is written. */
function parseInlineMap(raw) {
  const map = {};
  const inner = raw.slice(1, -1).trim();
  if (inner === '') return map;
  for (const part of splitTop(inner)) {
    const pair = /^\s*([^:]+?)\s*:\s*(.*?)\s*$/.exec(part);
    if (!pair) continue;
    const value = pair[2];
    map[unquote(pair[1])] = value.startsWith('[') && value.endsWith(']') ? parseInlineArray(value) : unquote(value);
  }
  return map;
}

/**
 * Parses a frontmatter block into a plain object.
 *
 * Returns `{ fields, errors }` rather than throwing: a malformed artifact is a
 * finding to report alongside the others, not a reason to abandon the sweep.
 */
export function parseFrontmatterBlock(block) {
  const fields = Object.create(null);
  const errors = [];
  const lines = block.split(/\r?\n/);

  let pendingKey = null;
  // A list item may be a map, `- id: x` with its keys indented beneath it, as
  // the profile's model roster is; the last such map takes those keys. A key of
  // that map with nothing after it opens its own list, its items indented
  // deeper than the map's dash.
  let itemIndent = -1;
  let subList = null;
  let subIndent = 0;
  let subMap = null;
  let subMapIndent = 0;
  const MAP_PAIR = /^([A-Za-z][A-Za-z0-9_-]*):(?:\s+(.*))?$/;
  // A key inside a block map may start with a digit, as a level's role `3d`.
  const SUB_PAIR = /^\s+([A-Za-z0-9][A-Za-z0-9_-]*):(?:\s+(.*))?$/;
  const scalar = (raw) => {
    const rest = stripComment(raw ?? '').trim();
    if (rest.startsWith('{') && rest.endsWith('}')) return parseInlineMap(rest);
    return rest.startsWith('[') && rest.endsWith(']') ? parseInlineArray(rest) : unquote(rest);
  };
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.trim() === '' || line.trimStart().startsWith('#')) continue;

    // A list item may sit at column 0 under its key, as YAML allows.
    const item = (pendingKey ? /^\s*-\s+(.*)$/ : /^\s+-\s+(.*)$/).exec(line);
    if (item) {
      const indent = line.length - line.trimStart().length;
      if (subMap && indent > subMapIndent) {
        errors.push(`line ${i + 1}: a list inside a map is not read`);
        continue;
      }
      if (subList && indent > itemIndent && indent >= subIndent) {
        subList.push(unquote(stripComment(item[1])));
        continue;
      }
      subList = null;
      subMap = null;
      if (!pendingKey) {
        errors.push(`line ${i + 1}: list item with no key above it`);
        continue;
      }
      const pair = /^["']/.test(item[1]) ? null : MAP_PAIR.exec(item[1]);
      fields[pendingKey].push(pair ? { [pair[1]]: scalar(pair[2]) } : unquote(stripComment(item[1])));
      if (pair) itemIndent = indent;
      continue;
    }
    const deep = subMap ? SUB_PAIR.exec(line) : null;
    if (deep && line.length - line.trimStart().length > subMapIndent) {
      subMap[deep[1]] = scalar(deep[2]);
      continue;
    }
    const nested = /^\s+([A-Za-z][A-Za-z0-9_-]*):(?:\s+(.*))?$/.exec(line);
    const last = pendingKey ? fields[pendingKey][fields[pendingKey].length - 1] : null;
    if (nested && last && typeof last === 'object') {
      // An empty value opens a list only when deeper items follow; else it is
      // empty, as before, so a blank `id:` is still no id.
      const keyIndent = line.length - line.trimStart().length;
      const next = lines.slice(i + 1).find((ahead) => ahead.trim() !== '' && !ahead.trimStart().startsWith('#')) ?? '';
      const nextIndent = next.length - next.trimStart().length;
      const empty = stripComment(nested[2] ?? '').trim() === '';
      const opens = empty && /^\s*-\s+/.test(next) && nextIndent >= keyIndent && nextIndent > itemIndent;
      // An empty value over deeper `key: value` lines opens a map, as a
      // roster entry's `levels:` may be written in block form.
      const maps = empty && !opens && nextIndent > keyIndent && SUB_PAIR.test(next);
      last[nested[1]] = opens ? [] : maps ? {} : scalar(nested[2]);
      subList = opens ? last[nested[1]] : null;
      subMap = maps ? last[nested[1]] : null;
      subMapIndent = keyIndent;
      subIndent = keyIndent;
      continue;
    }
    subList = null;
    subMap = null;

    const pair = /^([A-Za-z][A-Za-z0-9_-]*):(.*)$/.exec(line);
    if (!pair) {
      errors.push(`line ${i + 1}: not a "key: value" pair, ${JSON.stringify(line)}`);
      continue;
    }

    const key = pair[1];
    const rest = stripComment(pair[2]).trim();
    if (rest === '') {
      // A key with nothing after it opens a block array. If no items follow it
      // stays an empty array, which the contract checks reject where the field
      // is required to have content.
      pendingKey = key;
      fields[key] = [];
      continue;
    }

    pendingKey = null;
    fields[key] = rest.startsWith('[') && rest.endsWith(']')
      ? parseInlineArray(rest)
      : unquote(rest);
  }

  return { fields, errors };
}

/**
 * Reads a Markdown file and returns `{ fields, errors, body, hasFrontmatter }`.
 * A file with no leading `---` block is reported rather than treated as empty,
 * because under `.aep/` the absence is itself a contract violation.
 */
export function readArtifact(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (error) {
    return { fields: {}, errors: [`unreadable: ${error.message}`], body: '', hasFrontmatter: false };
  }

  // An editor that saves UTF-8 with a byte-order mark (PowerShell 5's
  // Set-Content, some Windows editors) must not hide the frontmatter.
  text = text.replace(/^\uFEFF/, '');
  const match = FRONTMATTER.exec(text);
  if (!match) {
    return { fields: {}, errors: [], body: text, hasFrontmatter: false };
  }

  const { fields, errors } = parseFrontmatterBlock(match[1]);
  return { fields, errors, body: text.slice(match[0].length), hasFrontmatter: true };
}

/**
 * A body with its fenced blocks removed, and nothing else touched.
 *
 * Fenced content is being *shown*, in a template or in an example, so a check
 * reading a body for claims about the tree reads it through this first.
 *
 * Inline code spans are deliberately NOT stripped, even though they also hold
 * examples occasionally. The convention throughout the payload is to wrap real
 * links in backticks so they render as monospace, so stripping inline code
 * silently excused almost every link in the corpus from being checked, a
 * checker that passes by not looking. Generic placeholders are written without
 * bracket syntax instead, which costs a word and keeps the check honest. A
 * caller wanting spans gone too is asking for that trade a second time, from a
 * call site where none of it is visible.
 *
 * The opening and closing fences may be indented, which is not decoration: this
 * corpus puts most of its examples inside numbered list items, where the fence
 * is indented to the item's content. Anchored at column zero the strip skipped
 * every one of them, so a path or a field name being *shown* was read as one
 * being written. A tilde fence and four backticks wrapping three are still read
 * as prose, and neither appears in the corpus. A fence's lines are blanked, not
 * removed, so a line number read from the result is the file's own.
 */
export function outsideFences(body) {
  return body.replace(/^[ 	]*```[\s\S]*?^[ 	]*```/gm, (fence) => fence.replace(/[^\r\n]/g, ''));
}

/**
 * The `AEP` fold that ends a pull request or issue body, layout 1: a closed
 * `<details><summary>AEP</summary>` block holding one fenced `aep` block of
 * `key: value` lines, these keys in this order, each value on one line and
 * `none` where there is nothing. Scripts write it and read it; nobody writes it
 * by hand. A change to the keys is a new layout number.
 */
export const FOLD_LAYOUT = 1;
export const FOLD_KEYS = ['fold', 'effort', 'vision', 'stage', 'checks', 'grants', 'bypass', 'decisions', 'review', 'links'];
const FOLD_TAIL = /<details>\s*<summary>AEP<\/summary>((?:(?!<details)[\s\S])*)<\/details>\s*$/;

/**
 * Whether a pull request or issue body ends with the closed `AEP` fold: one
 * `<details><summary>AEP</summary>` block, closed by default, as the last thing
 * in the body, so nothing written for agents sits above what people read.
 */
export function aepFoldLast(body) {
  return FOLD_TAIL.test(String(body ?? ''));
}

/**
 * One user's local setup, which a fold never carries, since every collaborator
 * reads it: an absolute, drive, network or home path; a scratch or worktree
 * location; a runtime thread or session id; and a cap from the profile.
 */
const LOCAL_DATA = [
  /(^|[\s(`'"=])file:\/\/[^\s`'"),;]*/gi,
  /(^|[\s(`'"=:])[A-Za-z]:[\\/][^\s`'"),;]*/g,
  /(^|[\s(`'"=:])\\\\[^\s`'"),;]+/g,
  /(^|[\s(`'"=:])~[\w.-]*[\\/][^\s`'"),;]*/g,
  // Any absolute POSIX path of two segments or more: /Users, /home, Git Bash's
  // /c/..., a container's /workspaces/... alike. Repository paths are relative.
  /(^|[\s(`'"=:])\/[^\s\/`'"),;]+\/[^\s`'"),;]*/g,
  /(^|[\s(`'"=])[^\s`'"(]*\.aep[\\/](?:scratch|worktrees)\b[^\s`'"),;]*/g,
  /(^|[^0-9a-f])[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?![0-9a-f])/gi,
  /(^|[\s(,;])effort-cap\b[^,;]*/gi,
];

/** `value` with one user's local data replaced by `<local>`, and what was taken out. */
export function stripLocal(value) {
  const taken = [];
  let text = String(value ?? '');
  for (const pattern of LOCAL_DATA) {
    text = text.replace(pattern, (match, lead) => {
      taken.push(match.slice(lead.length).trim());
      return `${lead}<local>`;
    });
  }
  return { text, taken };
}

/**
 * The fold for `values`, keyed as `FOLD_KEYS`; a missing or empty value is
 * `none`, and local data is stripped (`stripLocal`) from every value.
 */
export function renderFold(values = {}) {
  // A tag a fold reader keys on cannot sit in a value, or the fold would not
  // read back and a second write would add a fold instead of replacing it.
  const one = (value) => stripLocal(String(value ?? '').replace(/\s+/g, ' ').trim()).text
    .replace(/<(\/?)(details|summary)\b/gi, '\u2039$1$2') || 'none';
  const lines = FOLD_KEYS.map((key) => `${key}: ${key === 'fold' ? FOLD_LAYOUT : one(values[key])}`);
  return `<details><summary>AEP</summary>\n\n\`\`\`aep\n${lines.join('\n')}\n\`\`\`\n\n</details>`;
}

/**
 * Reads the fold that ends `body`: `{ fold, problems }`, where `fold` is the
 * keyed values when the layout is whole and `problems` says what is wrong
 * otherwise. `values: false` checks the layout alone, for a template whose
 * values are placeholders.
 */
export function parseFold(body, { values = true } = {}) {
  const tail = FOLD_TAIL.exec(String(body ?? ''));
  if (!tail) return { fold: null, problems: ['the body does not end with a closed <details><summary>AEP</summary> fold'] };
  const block = /^```aep[ \t]*\r?\n([\s\S]*?)^```[ \t]*$/m.exec(tail[1]);
  if (!block) return { fold: null, problems: ['the AEP fold holds no ```aep block'] };
  const lines = block[1].split(/\r?\n/).filter((line) => line.trim());
  const fold = {};
  const problems = [];
  lines.forEach((line, at) => {
    const pair = /^([a-z]+): (\S.*)$/.exec(line);
    if (!pair) return problems.push(`line ${at + 1} is not "key: value": ${line}`);
    if (pair[1] !== FOLD_KEYS[at]) problems.push(`line ${at + 1} is ${pair[1]}, where layout ${FOLD_LAYOUT} has ${FOLD_KEYS[at] ?? 'no more keys'}`);
    fold[pair[1]] = pair[2].trim();
  });
  if (lines.length !== FOLD_KEYS.length) problems.push(`it has ${lines.length} keys; layout ${FOLD_LAYOUT} has ${FOLD_KEYS.length}: ${FOLD_KEYS.join(', ')}`);
  if (fold.fold !== String(FOLD_LAYOUT)) problems.push(`fold: is ${fold.fold ?? 'missing'}; this release reads layout ${FOLD_LAYOUT}`);
  if (values) {
    if (fold.effort !== 'none' && !/^[a-z0-9][a-z0-9.-]*$/.test(fold.effort ?? '')) problems.push(`effort: is "${fold.effort}", not an effort's directory name`);
    if (fold.stage !== 'none' && !parseStage(fold.stage)) problems.push(`stage: is "${fold.stage}", not one of ${STAGES.join(', ')}`);
    if (fold.checks !== 'none' && !/^\d+\/\d+$/.test(fold.checks ?? '')) problems.push(`checks: is "${fold.checks}", not <ticked>/<total>`);
    if (!/^\d+$/.test(fold.decisions ?? '')) problems.push(`decisions: is "${fold.decisions}", not a count`);
  }
  return { fold: problems.length ? null : fold, problems };
}

/** `body` with its fold, or the bare comment of 5.1 to 5.3, replaced by `fold`, which goes last. */
export function withFold(body, fold) {
  let text = String(body ?? '').replace(/\s+$/, '');
  const tail = FOLD_TAIL.exec(text);
  if (tail) text = text.slice(0, tail.index);
  const comment = text.lastIndexOf('<!--');
  // Only the comment 5.1 to 5.3 wrote, an effort's path; a person's comment stays.
  if (!tail && comment >= 0 && text.endsWith('-->') && /^\s*effort:\s*\S*efforts\/[^/\s]+\/?\s*$/m.test(text.slice(comment))) text = text.slice(0, comment);
  text = text.replace(/\s+$/, '');
  return `${text ? `${text}\n\n` : ''}${fold}\n`;
}

/**
 * A line with its inline code spans blanked, columns kept: text in backticks is
 * shown rather than said, as a fence's is.
 */
export function outsideCode(line) {
  return line.replace(/`[^`\r\n]*`/g, (span) => ' '.repeat(span.length));
}

/**
 * Every `[[wiki-link]]` target in a body, in order of appearance.
 *
 * Read outside fences: a link inside one is the syntax being *shown* rather
 * than a reference to a file that must exist. A target is a path, so a
 * bracketed literal carrying quotes, commas, or brackets -- a nested array in a
 * criterion such as `toCsv([["a","b"]])` -- is data, not a link.
 */
export function wikiLinks(body) {
  const prose = outsideFences(body);
  const links = [];
  const pattern = /\[\[([^\]|#"',[]+?)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g;
  let match;
  while ((match = pattern.exec(prose)) !== null) {
    links.push(match[1].trim());
  }
  return links;
}

/** Recursively lists files under `dir`, as absolute paths, sorted. */
export function walk(dir, { skip = [] } = {}) {
  const found = [];
  const visit = (current) => {
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (skip.includes(entry.name)) continue;
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) visit(full);
      else if (entry.isFile()) found.push(full);
    }
  };
  visit(dir);
  return found;
}

/**
 * The `.md` files directly inside `dir`, sorted, as absolute paths.
 *
 * `skills/` is the reason this exists: a skill is a top-level file, and
 * `skills/<skill>/<note>.md` is depth reached from it. Every caller that means
 * "the skills" rather than "every file under skills/" uses this, so a note can
 * never be counted as, listed as, or wrapped as a skill.
 */
export function topLevel(dir) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => path.join(dir, entry.name))
    .sort();
}

/** A repo-relative path with forward slashes, so output is identical on every platform. */
export function toPosix(root, file) {
  return path.relative(root, file).split(path.sep).join('/');
}

/** True when `value` is a non-empty string. */
export function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim() !== '';
}

/** True when `value` is `YYYY-MM-DD`, and a real calendar date. */
export function isIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Locates the `.aep/` directory these scripts should act on.
 *
 * Resolution order, so the same script works from both places it legitimately
 * runs: an explicit argument, alone where one is given; otherwise the installed
 * position, where the script itself sits at `.aep/scripts/`, then `<cwd>/.aep`.
 * Returns null when there is none, which callers report rather than treating as
 * an empty tree, since "no AEP here" and "AEP here with nothing in it" are
 * different answers.
 */
export function resolveAepRoot(explicit, scriptUrl) {
  // An explicit root is an instruction rather than a hint, so a wrong one ends
  // here. Falling through to the other candidates meant a script pointed at a
  // directory that is not an AEP tree answered about whichever tree it happened
  // to sit in, which reads as an answer about the one that was asked for.
  if (explicit) {
    const named = path.resolve(explicit);
    return fs.existsSync(path.join(named, 'protocol.md')) ? named : null;
  }

  const candidates = [];
  if (scriptUrl) {
    const scriptDir = path.dirname(new URL(scriptUrl).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
    if (path.basename(scriptDir) === 'scripts') candidates.push(path.dirname(scriptDir));
  }
  candidates.push(path.join(process.cwd(), '.aep'));

  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, 'protocol.md'))) return candidate;
  }
  return null;
}
