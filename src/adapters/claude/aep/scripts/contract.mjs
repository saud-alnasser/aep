// The AEP artifact contract: the values it allows, how an artifact is parsed,
// and how a tree of them is located and walked. Shared by every AEP script.
//
// A deliberately small YAML subset rather than a dependency: AEP artifacts use
// scalars, inline arrays, and block arrays, and nothing else. A parser that
// accepts more than the contract allows would silently pass frontmatter the
// protocol forbids, which is the opposite of what these scripts are for.
// Anything outside the subset is reported as a parse error, not guessed at.

import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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
export const REPOSITORY_ROOT_FILES = ['index.md', 'friction.md', 'product.md', 'settings.md', 'settings.local.md', 'board.mjs'];

// generated:protocol-files. Run `node src/scripts/manifest.mjs`
export const PROTOCOL_FILES = [
  '.gitignore',
  'agents/builder.md',
  'agents/eye.md',
  'agents/lookup.md',
  'agents/reviewer.md',
  'agents/scout.md',
  'protocol.md',
  'scripts/aep.mjs',
  'scripts/board-render.mjs',
  'scripts/board-serve.mjs',
  'scripts/board.mjs',
  'scripts/cards.mjs',
  'scripts/carry.mjs',
  'scripts/catchup.mjs',
  'scripts/check.mjs',
  'scripts/contract.mjs',
  'scripts/disk.mjs',
  'scripts/footprint.mjs',
  'scripts/gate.mjs',
  'scripts/glass.mjs',
  'scripts/hours.mjs',
  'scripts/incoming.mjs',
  'scripts/index.mjs',
  'scripts/later.mjs',
  'scripts/launch.mjs',
  'scripts/look.mjs',
  'scripts/page.mjs',
  'scripts/reconcile.mjs',
  'scripts/report.mjs',
  'scripts/runs.mjs',
  'scripts/settings.mjs',
  'scripts/shown.mjs',
  'scripts/sketches.mjs',
  'scripts/style.mjs',
  'scripts/tests.mjs',
  'scripts/upgrade.mjs',
  'scripts/usage.mjs',
  'scripts/validate.mjs',
  'scripts/waits.mjs',
  'skills/catchup.md',
  'skills/catchup/timers.md',
  'skills/ci.md',
  'skills/ci/faster.md',
  'skills/effort.md',
  'skills/effort/footprint.md',
  'skills/effort/fresh-look.md',
  'skills/effort/grants.md',
  'skills/effort/helpers.md',
  'skills/effort/in-a-project.md',
  'skills/effort/landing.md',
  'skills/effort/later.md',
  'skills/effort/levels.md',
  'skills/effort/routines.md',
  'skills/effort/runtimes.md',
  'skills/effort/services.md',
  'skills/effort/sharpen.md',
  'skills/effort/start.md',
  'skills/effort/tests.md',
  'skills/effort/tracker.md',
  'skills/effort/ui.md',
  'skills/effort/verify.md',
  'skills/effort/waiting.md',
  'skills/explain.md',
  'skills/handoff.md',
  'skills/install.md',
  'skills/labels.md',
  'skills/learn.md',
  'skills/learn/home.md',
  'skills/learn/models.md',
  'skills/learn/product-docs.md',
  'skills/learn/roster.md',
  'skills/learn/routing.md',
  'skills/manage.md',
  'skills/manage/audit.md',
  'skills/manage/fresh.md',
  'skills/manage/upgrade-4.md',
  'skills/manage/upgrade.md',
  'skills/prototype.md',
  'skills/reframe.md',
  'skills/repo.md',
  'skills/review.md',
  'skills/review/survey.md',
  'skills/review/threats.md',
  'skills/show.md',
  'skills/vision.md',
  'skills/vision/claude-code.md',
  'skills/vision/claude-projects.md',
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
  'templates/heartbeat.template.md',
  'templates/issue.template.md',
  'templates/launch.template.md',
  'templates/product.template.md',
  'templates/project.template.md',
  'templates/prototype.template.md',
  'templates/pull-request.template.md',
  'templates/reference.template.md',
  'templates/rule.template.md',
  'templates/service.template.md',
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

/** The skills. Each is `skills/<name>.md`, and its pages are in the folder beside it. */
export const SKILLS = ['vision', 'effort', 'prototype', 'catchup', 'review', 'learn', 'handoff', 'write', 'install', 'manage', 'labels', 'ci', 'repo', 'reframe', 'explain', 'show'];

/** The five agents. A helper is the exception, so there are few kinds of one. */
export const AGENTS = ['reviewer', 'eye', 'scout', 'lookup', 'builder'];

/** The templates, by stem; each ships as `templates/<stem>.template.md`. */
export const TEMPLATES = ['spec', 'vision', 'prototype', 'reference', 'context', 'rule', 'pull-request', 'issue', 'agents', 'product', 'drive', 'heartbeat', 'launch', 'project', 'service'];

/**
 * Protocol paths earlier releases shipped and what replaced each, as `.aep/`-relative file paths.
 *
 * Three readers: the installer removes every one of these on an upgrade, the
 * validator turns a link into one into a warning naming the successor rather
 * than an error, and the upgrade report lists such links in files the
 * repository owns. A null successor is a concept AEP dropped outright.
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
  'skills/commit/conflicts.md': 'skills/effort/landing.md',
  'skills/domain.md': 'skills/effort/sharpen.md',
  'skills/effort/conflicts.md': 'skills/effort/landing.md',
  'skills/effort/debugging.md': 'skills/effort/verify.md',
  'skills/effort/domain.md': 'skills/effort/sharpen.md',
  'skills/effort/prototype.md': 'skills/effort/sharpen.md',
  'skills/effort/tdd.md': 'skills/effort/verify.md',
  'skills/explain/components.md': 'skills/explain.md',
  'skills/help.md': 'skills/manage.md',
  'skills/implement.md': 'skills/effort.md',
  'skills/implement/conflicts.md': 'skills/effort/landing.md',
  'skills/implement/diagnosing.md': 'skills/effort/verify.md',
  'skills/implement/dispatch.md': 'skills/effort/helpers.md',
  'skills/plain.md': 'skills/write.md',
  'skills/plan.md': 'skills/effort.md',
  'skills/plan/depth.md': 'skills/effort.md',
  'skills/plan/design-it-twice.md': 'skills/effort.md',
  'skills/prose.md': 'skills/write.md',
  'skills/prototype/logic.md': 'skills/effort/sharpen.md',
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
  'skills/tdd.md': 'skills/effort/verify.md',
  'skills/tdd/mocking.md': 'skills/effort/verify.md',
  'skills/tdd/tests.md': 'skills/effort/verify.md',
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
  'templates/research.template.md': 'templates/reference.template.md',
  'templates/review.template.md': 'skills/review.md',
  'templates/skill.template.md': null,
  'templates/ticket.template.md': 'templates/spec.template.md',
  'scripts/frontier.mjs': 'scripts/aep.mjs',
  'scripts/position.mjs': 'scripts/aep.mjs',
  'scripts/scope.mjs': 'scripts/aep.mjs',
};

/**
 * Every content AEP shipped at a retired page whose skill still ships, as
 * sha256 over its text with LF endings. Such a path is one a repository may
 * write its own note at, so the path alone does not say whose the file is.
 */
const RETIRED_PAGE_HASHES = new Set([
  '68b7c4f6bc0743c6d0f80b4d882210eb6b9b9fae947bf06601710bceb70fd800', // prototype/logic
  'ca79eb2356079675b4b69ae9282c3649f36bc0afd3183c15dd98f67decec8906', // prototype/logic
  'dfb91e3f0dd99ad69bf9f1474648de8657470c0040e92dca14a8c0dd1954b114', // prototype/logic
  'e5d09475bd097d9d0afa3bd5c9465382d9389f04994a6ea38ffedb50521f8d9f', // prototype/logic
  'efefcfc51db3908b0ad5641574883cc72599fce54916b8de66a797e6c31be354', // prototype/logic
  '1873d6b38edc072d0a97cdabe7c1da8cbe6efc4ba3bd57d3217ecea6c0aed608', // prototype/ui
  '27fc0f6d2a07fe640c56f19f9b67f71e61a268db5f4236f83afd07eb66719f4d', // prototype/ui
  '3d61756c237c9450360ade57be5248f6b3987f3d8eaa61d7d515ab12e6bc102d', // prototype/ui
  '467e6280bbde8998c6bb229bae68131fab2ed6073f0502853766588466c200ff', // prototype/ui
  '78b2f27236ab0c375833b32dbb3cd57fd2fd522871055f3a3176ccc6bd480618', // prototype/ui
  'a782dd506dc89fa1235708feb4c17cf0e1ab6cda28cf6c2474ad3c9a0c2d2de7', // prototype/ui
  'edd279dda2d511d6957fd37ff8d43ef18f7c5734d1251e924e9674f6f440662d', // prototype/ui
  '4923df4b21c781a01bb913e4d0b6175b2d5505e91d370a9212d78f3e8231c7d9', // effort/conflicts
  'd3580ce110eb02fe4a28843f8d27ec0ea78496356994dea73da9eaeeda0ddd60', // effort/debugging
  'e1af6f6175154653f6ffa1c8dd1eaae9e990f418373d64f880216d900e5974c1',
  'ec0589bf7621d39050d24f37b3f2ddd1fdd4857a0b723c8e78a75c04ab98faa4', // effort/domain
  '029c6ae737ede711094b4d558137834f9e2f5157a9095d8f16f5528b4334cd50', // effort/prototype
  'ef432da779fcf68a3abf2eeb1d9cc86e8a6f02ea98e8dc34623e596d917594a0',
  '125a15f0e0e71464e440e16eec58a574b159ec1890547803a87138302e0ca9ff', // effort/tdd
  'd8a4553dd2144bf4c1629f40cc8dc39bc0c9b5e7df92ff7b01a71dc151d916c6',
  'd859cba0c27cee1f4d35ae64a07991d5b4a3bf586d4a23828feb9491a6a63daa', // explain/components
  'e135092200aedef511d519391c74fedd2ead15f89f287e6a2eb10806d2ea51e9', // review/findings
  '13e1dbbbed298e47bec71bb5ee9673ffa3c77d29a76195e4687c130aa0ee6594', // review/smells
  '1f59e2f964df5254a934a85ec1e14a1c235de14fbc54122e14b27db06bff66d4',
  '65603e1619cbebc4fadee7ac0015d86c01f003c818317f050798381bb06b2364',
  'a1c3625332ec3b4f92fa4449df8be77db872351113573ceef41851aabb0c1972',
  'b9db8ba4011d2d2ed117999c355c8f98d0c9c6d652af8cb147d40b4e10893c6a',
]);

/**
 * True where the file at `relative` under `root` is one an earlier release put
 * there and AEP retired. Beside a skill that still ships, only the content
 * tells it from a note the repository wrote under the same name.
 */
export function isRetiredFile(root, relative) {
  if (!Object.hasOwn(RETIRED, relative) || isProtocolPath(relative)) return false;
  if (!isRepositoryNote(relative)) return true;
  const file = path.join(root, ...relative.split('/'));
  if (!fs.existsSync(file)) return false;
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  return RETIRED_PAGE_HASHES.has(crypto.createHash('sha256').update(text).digest('hex'));
}

/** True where the module at `url` is the script node was started on, through a symlink or junction too. */
export function isMain(url) {
  if (!process.argv[1]) return false;
  const self = fileURLToPath(url);
  try {
    return fs.realpathSync.native(process.argv[1]) === fs.realpathSync.native(self);
  } catch {
    // Some virtual drives cannot answer, and node -e has no script to find.
    return path.resolve(process.argv[1]) === self;
  }
}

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

/**
 * The acts an `allow:` list grants by name: those the guard reserves for the
 * human, and `stack`, which lets `aep open` start an effort on unmerged work.
 */
export const ALLOW_KINDS = ['force-push', 'push-base', 'push-tags', 'publish', 'release', 'write-outside', 'stack'];
export const VISION_STATUSES = ['active', 'done'];
/** Who makes the small product decisions inside the goal: the human, or the vision's or the effort's own agent, recorded and reversible. */
export const PRODUCT_MODES = { vision: ['human', 'vision'], effort: ['human', 'effort'] };
/**
 * The human's usual answer for a project's new efforts, one word, kept as
 * `new-efforts:` in their own settings.local.md for it by the hook that hears
 * it. `aep open` turns the word into a new spec's fields. No answer reaches past
 * one project: AEP runs in some that are not theirs.
 */
export const STANDING = {
  'go-on': { merge: 'auto', bypass: 'allowed', product: 'effort' },
  merge: { merge: 'auto', bypass: 'never', product: 'human' },
  ask: null,
};
/**
 * A heartbeat: how often a vision's thread, or an effort's, catches up by
 * itself, `<minutes>m` or `<hours>h`, at least 10 minutes, or `off`. A vision
 * has one unless told otherwise; an effort only where its spec asks for it.
 */
export const DEFAULT_HEARTBEAT = '30m';
/** Its choices and their defaults: how often, whether it may wake a stopped thread, and whether it reports when nothing changed. */
export const HEARTBEAT = { every: DEFAULT_HEARTBEAT, wake: 'on', report: 'changes' };
const HEARTBEAT_WORDS = { wake: ['on', 'off'], report: ['changes', 'always'] };
export const HEARTBEAT_SAYS = 'a number of minutes or hours, at least 10m (30m, 1h), or off; or { every: 1h, wake: on or off, report: changes or always }';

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
 * the spec raises. `mine` is how many open checks are the agent's own, where one
 * marked `human:` is not. Returns `{ stage, round, build, index }`.
 */
export function effortStage({ status = null, ticked = 0, total = 0, commits = 0, stage = null, build = null, mine = null } = {}) {
  let derived = 'plan';
  if (commits > 0) derived = 'build';
  if (ticked > 0) derived = 'prove';
  if (total > 0 && (mine === null ? ticked === total : ticked > 0 && mine === 0)) derived = 'review';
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

/** `2h`, `90m` or `1h 30m` in milliseconds, or null. */
export function spanOf(value) {
  const match = /^(?:(\d{1,3})h)?\s?(?:(\d{1,4})m)?$/.exec(String(value ?? '').trim());
  const ms = match ? (Number(match[1] ?? 0) * 60 + Number(match[2] ?? 0)) * 60000 : 0;
  return ms || null;
}

/** Milliseconds as `1h 20m`, to the minute. */
export function spanWords(ms) {
  const minutes = Math.round(ms / 60000);
  const [h, m] = [Math.floor(minutes / 60), minutes % 60];
  return [h ? `${h}h` : '', m || !h ? `${m}m` : ''].filter(Boolean).join(' ');
}

export const TIME_SAYS = 'a working time (2h, 90m, 1h 30m), and what aep time adds when it moves: "2h, then 4h (why)"';

/**
 * A spec's `time:`: each working time that was set, the first one first, with
 * why it moved: `[{ ms, why }]`. Null when it is anything else; empty when unset.
 */
export function timesOf(value) {
  const text = String(value ?? '').trim();
  if (!text) return [];
  const out = [];
  let rest = text;
  while (rest) {
    const match = /^(\d[\dhm ]*?)(?: \(([^()]*)\))?(?:, then |$)/.exec(rest);
    const ms = match && spanOf(match[1]);
    if (!ms) return null;
    out.push({ ms, why: match[2]?.trim() || null });
    rest = rest.slice(match[0].length);
  }
  return out;
}

/** The working time the hooks counted for an effort, from the main checkout's scratch, or null. */
export function workedOn(aepDir, effort) {
  try {
    const { ms } = JSON.parse(fs.readFileSync(path.join(aepDir, 'scratch', effort, 'time.json'), 'utf8'));
    return Number.isFinite(ms) && ms >= 60000 ? ms : null;
  } catch {
    return null;
  }
}

/** An effort's time in words, the same everywhere: what was worked against what was set, and where it first stood. */
export function timeWords({ time = null, took = null, worked = null } = {}) {
  const set = timesOf(time) ?? [];
  const done = spanOf(took);
  const [first, last] = [set[0], set.at(-1)];
  const spent = done ?? worked;
  if (!last) return done ? `took ${spanWords(done)}` : worked ? `${spanWords(worked)} so far` : null;
  const moved = first !== last ? `, first set at ${spanWords(first.ms)}` : '';
  if (!spent) return `${spanWords(last.ms)} set${moved}`;
  return `${done ? 'took ' : ''}${spanWords(spent)} of ${spanWords(last.ms)}${moved}`;
}

/** The state of its effort that `aep note` keeps beside a note: past it, the note speaks of something else. */
export const noteStage = (fields) => [fields.status, fields.stage, fields.build].join(' ');

export function heartbeatMinutes(value) {
  if (value === 'off') return 0;
  const match = /^(\d+)(m|h)$/.exec(String(value ?? ''));
  if (!match) return null;
  const minutes = Number(match[1]) * (match[2] === 'h' ? 60 : 1);
  return minutes >= 10 ? minutes : null;
}

/**
 * What a `heartbeat:` says, short (`1h`) or whole (`{ every: 1h, wake: off }`),
 * as the choices it makes: null where it says something else, so a typo never
 * reads as a choice.
 */
export function heartbeatParts(value) {
  if (value === undefined) return {};
  if (typeof value === 'string') return heartbeatMinutes(value) === null ? null : { every: value };
  if (!value || typeof value !== 'object' || Array.isArray(value) || !Object.keys(value).length) return null;
  for (const [key, said] of Object.entries(value)) {
    if (key === 'every' ? heartbeatMinutes(said) === null : !HEARTBEAT_WORDS[key]?.includes(said)) return null;
  }
  return { ...value };
}

/**
 * The heartbeat in force, key by key: the human's own file for the project
 * (`mine`), then the vision's or the spec's, then the other settings files,
 * then the defaults. How often a thread wakes is spent from one person's usage,
 * so theirs wins over a file they share. `on` is false for a single effort,
 * which has none until its own spec asks. One that does not read is left out,
 * and `aep check` names it.
 */
export function heartbeatOf(own, { settings, mine, on = true } = {}) {
  const said = heartbeatParts(own) ?? {};
  const all = { ...HEARTBEAT, ...(heartbeatParts(settings) ?? {}), ...said, ...(heartbeatParts(mine) ?? {}) };
  if (!on && !Object.keys(said).length) all.every = 'off';
  return { ...all, minutes: heartbeatMinutes(all.every) };
}

/**
 * A spec's `measures:`, each a number against its target and the run it came
 * from: `{ name: legality, value: 95%, at-least: 90%, run: nightly 12-20 }`.
 * `met` is null where the two cannot be compared; nothing here is ever guessed.
 */
export function measuresOf(fields) {
  const problems = [];
  const measures = [];
  const said = fields?.measures;
  if (said === undefined || said === '') return { measures, problems };
  for (const [at, item] of [].concat(said).entries()) {
    const entry = typeof item === 'string' && /^\{.*\}$/.test(item.trim()) ? parseInlineMap(item.trim()) : item;
    const name = entry && typeof entry === 'object' && !Array.isArray(entry) ? entry.name : null;
    if (!name || entry.value === undefined || entry.value === '') {
      problems.push(`measures, item ${at + 1}: write { name: legality, value: 95%, at-least: 90%, run: nightly 12-20 }`);
      continue;
    }
    const extra = Object.keys(entry).filter((key) => !['name', 'value', 'at-least', 'at-most', 'run'].includes(key));
    if (extra.length) problems.push(`measures, ${name}: ${extra.join(', ')} is not one of name, value, at-least, at-most, run`);
    if (entry['at-least'] !== undefined && entry['at-most'] !== undefined) problems.push(`measures, ${name}: at-least or at-most, not both`);
    const least = entry['at-least'] !== undefined;
    const target = entry['at-least'] ?? entry['at-most'] ?? null;
    const read = (value) => /^([-+]?\d+(?:\.\d+)?)\s*(.*)$/.exec(String(value ?? '').trim());
    const [value, goal] = [read(entry.value), read(target)];
    if (!value) problems.push(`measures, ${name}: value is "${entry.value}", which starts with no number`);
    if (target !== null && !goal) problems.push(`measures, ${name}: its target is "${target}", which starts with no number`);
    // Two units are not compared: 900 ms is not under 1 s by its number.
    const same = value && goal && value[2] === goal[2];
    if (value && goal && !same) problems.push(`measures, ${name}: its value is in "${value[2]}" and its target in "${goal[2]}": use one unit`);
    measures.push({
      name: String(name), value: String(entry.value), target: target === null ? null : String(target), kind: target === null ? null : least ? 'at least' : 'at most',
      run: entry.run === undefined || entry.run === '' ? null : String(entry.run),
      number: value ? Number(value[1]) : null, goal: goal ? Number(goal[1]) : null, percent: value?.[2] === '%',
      met: same ? (least ? Number(value[1]) >= Number(goal[1]) : Number(value[1]) <= Number(goal[1])) : null,
    });
  }
  return { measures, problems };
}

/** Where the last reports on `key` (a vision, an effort, or everything) are kept, in the main checkout's own `.aep/`, per clone. */
export function catchupFile(aepDir, key) {
  return path.join(aepDir, 'scratch', 'catchup', `${key}.json`);
}

/** What `aep catchup` last recorded on `key`, or null. */
export function catchupRecord(aepDir, key) {
  try {
    const record = JSON.parse(fs.readFileSync(catchupFile(aepDir, key), 'utf8'));
    return record && typeof record === 'object' ? record : null;
  } catch {
    return null;
  }
}

/**
 * When a heartbeat last beat, and whether it has missed one. A timer may run
 * late and waits for a busy turn, so it is overdue at twice its interval. One
 * never armed has no record, and one paused is not overdue.
 */
export function lastBeat(aepDir, key, { minutes }, now = Date.now()) {
  const beat = catchupRecord(aepDir, key)?.beat;
  if (!beat?.at) return null;
  const until = Date.parse(beat.until ?? '') || null;
  const due = until ?? (beat.timer === 'keep' ? beat.at + 2 * minutes * 60000 : null);
  return { at: beat.at, timer: beat.timer ?? null, overdue: minutes > 0 && due !== null && now > due };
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
 * (`effort:`), a tier (`model:`, `fast`, `balanced`, `strong` or `frontier`,
 * cheapest first) and a role, the kind of work (`builder`, `reviewer`, `eye`, `scout`, `lookup`, or a
 * specialist such as `3d`, `ui`, `systems`, `writing`). No model or provider
 * is named in a shared file: each person's profile masks the terms onto the
 * models they can reach, so two people on one repository run their own
 * models from the same spec.
 */
export const MODEL_TIERS = ['fast', 'balanced', 'strong', 'frontier'];
export const DEFAULT_MODEL_TIER = 'strong';
export const REVIEW_ROUNDS = 2;

/**
 * A role is a blueprint: its default tier and level, and its minimum tier.
 * `effort` means the effort's own; a reviewer is never weaker than the builder
 * it reviews. Only read-only scouting, looking up and mechanical edits a check verifies may
 * run on `fast`; a builder may run on `balanced` where its spec asks for it;
 * whatever designs, debugs, reviews or judges runs on `strong` or above, since
 * a model choice must never be what fails. A role not listed is a specialist:
 * strong, at the effort's level, or the spec's tier down to `balanced`.
 */
export const ROLES = {
  builder: { tier: 'effort', level: 'effort', min: 'balanced' },
  reviewer: { tier: 'strong', level: 'high', atLeast: 'builder', min: 'strong' },
  eye: { tier: 'strong', level: 'medium', min: 'strong' },
  scout: { tier: 'fast', level: 'medium', min: 'fast' },
  lookup: { tier: 'fast', level: 'medium', min: 'fast' },
  mechanical: { tier: 'fast', level: 'medium', min: 'fast' },
  vision: { tier: 'strong', level: 'medium', min: 'strong' },
};
export const SPECIALIST = { tier: 'strong', level: 'effort', min: 'balanced' };
export const SPECIALIST_EXAMPLES = ['3d', 'ui', 'systems', 'writing', 'data', 'security'];

/** True for a tier: `fast`, `balanced`, `strong` or `frontier`, and nothing that names a model. */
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

/**
 * Settings and preferences have one file name and one shape in three places:
 * values in the frontmatter, dated one-line preferences in the body. Read in
 * this order, the later winning: `~/.aep/settings.md`, the human's for every
 * project; `.aep/settings.md`, the team's, committed; and
 * `.aep/settings.local.md` in the main checkout, the human's own for this
 * project, gitignored.
 */
export const SETTINGS_FILE = 'settings.md';
export const LOCAL_SETTINGS_FILE = 'settings.local.md';
/** Any Markdown file under `.aep/` named so is one person's: ignored by git, not indexed, not checked. */
export const LOCAL_SUFFIX = '.local.md';
export function isLocalFile(name) {
  return String(name).endsWith(LOCAL_SUFFIX);
}

/** Where they were before 5.7, read until 6.0: the home's file, and a project's rules, lowest first. */
export const OLD_HOME_SETTINGS = 'profile.md';
export const OLD_SETTINGS = ['rules/agents.md', 'rules/version-control.md'];

/** What only the team sets: how work lands, what judges it, and what a build here needs. */
export const TEAM_SETTINGS = ['tracker', 'base', 'setup', 'quick', 'gate', 'long', 'long-when', 'stack', 'outside', 'long-paths'];
/** When the long tests run: before each piece of work lands, or apart from it, on what has landed. */
export const LONG_WHEN = ['landing', 'nightly'];
/** How a page that is written out has its look: linked to the public one, the default, or carried whole. */
export const PAGES = ['linked', 'whole'];
/** What fits a machine, so the home may set it for every project. */
export const MACHINE_SETTINGS = ['runtime-setup', 'disk-floor', 'disk-warn', 'builder-worktrees', 'trim-after', 'output-warn', 'heartbeat', 'vision-threads', 'pages'];
export const PROJECT_SETTINGS = [...TEAM_SETTINGS, ...MACHINE_SETTINGS, 'cap', 'model'];
/** What no settings file gives: a grant is the human's word in a spec or a vision, the roster is the home's. */
const NOT_SETTINGS = { merge: 'a grant is given in a spec or a vision', bypass: 'a grant is given in a spec or a vision', allow: 'a grant is given in a spec or a vision', models: 'the model roster is read from ~/.aep/settings.md alone', default: 'the roster-wide settings are read from ~/.aep/settings.md alone' };
/** The cap's names: the one written now, and the older two, still read. */
export const CAP_SETTINGS = ['cap', 'level-cap', 'effort-cap'];
/** What else each file's frontmatter may hold without a word about it. */
const PROJECT_KNOWN = new Set([...PROJECT_SETTINGS, ...CAP_SETTINGS, ...Object.keys(NOT_SETTINGS), 'new-efforts', 'use-when']);
const HOME_KNOWN = new Set([...MACHINE_SETTINGS, ...CAP_SETTINGS, ...TEAM_SETTINGS, ...Object.keys(NOT_SETTINGS), 'new-efforts', 'model', 'floor', 'use-when']);
/** The roster-wide settings in the home's `default:` block. */
const DEFAULT_KNOWN = new Set(['model', 'floor', 'cap']);

const THREADS = /^\d+$/;

/** `heartbeat:` is read key by key, so a file that sets one choice leaves the others to the files before it. */
function layered(key, before, said) {
  if (key === 'vision-threads') return THREADS.test(String(said)) ? said : before;
  if (key !== 'heartbeat') return said;
  const [old, now] = [heartbeatParts(before), heartbeatParts(said)];
  return now === null ? before : old && Object.keys(old).length ? { ...old, ...now } : said;
}

/** What is wrong with a `heartbeat:`, or null. */
export function badHeartbeat(fields, where) {
  return heartbeatParts(fields?.heartbeat) === null ? `heartbeat in ${where} is ignored: it takes ${HEARTBEAT_SAYS}` : null;
}

/** How many efforts' threads one vision runs at once, as `vision-threads:` says; null where nothing limits it. */
export function visionThreads(fields) {
  const said = String(fields?.['vision-threads'] ?? '');
  return THREADS.test(said) && Number(said) > 0 ? Number(said) : null;
}

/** What is wrong with a `vision-threads:`, or null. */
export function badThreads(fields, where) {
  const said = fields?.['vision-threads'];
  return said === undefined || THREADS.test(String(said)) ? null : `vision-threads in ${where} is ignored: it is how many threads a vision runs at once, 0 for no limit`;
}

/** What is wrong with a `long-when:`, or null. */
export function badLongWhen(fields, where) {
  const said = fields?.['long-when'];
  return said === undefined || said === '' || LONG_WHEN.includes(said) ? null : `long-when in ${where} is "${said}", neither of ${LONG_WHEN.join(', ')}, so the long tests hold each landing`;
}

/** A `cap:` that says no level, which would lift the ceiling in silence, or null. */
export function capWithoutLevel(fields, where) {
  const said = fields?.cap;
  if (said === undefined || capOf({ cap: said }) !== undefined) return null;
  return `cap in ${where} says no level, so it is ignored: write cap: { level: ${EFFORT_CAPS.join(', ')} }, one of them`;
}

/** A key no settings file has, a typo most often, named so nobody believes it holds. */
function unknownKeys(fields, known, where) {
  return Object.keys(fields).filter((key) => !known.has(key)).map((key) => `${key} in ${where} is ignored: no setting has that name`);
}

/** A usual answer in a file that cannot give it, or one no question offers. */
function strayAnswers(fields, where, here) {
  if (fields['new-efforts'] === undefined) return [];
  if (!here) return [`new-efforts in ${where} is ignored: it is one person's answer for one project, kept in its .aep/${LOCAL_SETTINGS_FILE}`];
  return Object.hasOwn(STANDING, fields['new-efforts']) ? [] : [`new-efforts in ${where} is ignored: it is ${Object.keys(STANDING).join(', ')}, written by the hook that hears the answer (aep grants --new-efforts)`];
}

/** The human's usual answer for new efforts in this project, a word of `STANDING`, or null. */
export function usualWord(aepRoot) {
  const said = readArtifactIf(path.join(mainAep(aepRoot), LOCAL_SETTINGS_FILE)).fields['new-efforts'];
  return typeof said === 'string' && Object.hasOwn(STANDING, said) ? said : null;
}

/**
 * The vision a session runs, or was started for: the prompt hook writes it down
 * when the message that starts one names it. Null where none is known.
 */
export function sessionVision(aepDir, session = sessionOf(process.env)) {
  if (!session || !/^[\w-]+$/.test(session)) return null;
  try {
    const { vision } = JSON.parse(fs.readFileSync(path.join(aepDir, 'scratch', 'sessions', `${session}.json`), 'utf8'));
    return /^[a-z0-9][a-z0-9-]*$/.test(vision) ? vision : null;
  } catch {
    return null;
  }
}

/** The human's settings file in `home`: `settings.md`, else the `profile.md` an earlier release wrote. */
export function homeSettings(home = aepHome()) {
  const file = path.join(home, SETTINGS_FILE);
  const old = path.join(home, OLD_HOME_SETTINGS);
  return !fs.existsSync(file) && fs.existsSync(old) ? old : file;
}

/**
 * The main checkout's `.aep/` for the one at `aepRoot`, read from the files git
 * keeps: a linked worktree's `.git` is a file naming its place in the main one.
 */
export function mainAep(aepRoot) {
  let top = path.dirname(path.resolve(aepRoot));
  while (!fs.existsSync(path.join(top, '.git')) && path.dirname(top) !== top) top = path.dirname(top);
  let common = null;
  try {
    const dir = /^gitdir:\s*(.+?)\s*$/m.exec(fs.readFileSync(path.join(top, '.git'), 'utf8'))?.[1];
    // A submodule's names a folder in its parent's git directory too, and is
    // a checkout of its own: only a worktree's sits under `worktrees/`.
    const place = dir ? path.resolve(top, dir, '..') : '';
    if (path.basename(place) === 'worktrees') common = path.dirname(place);
  } catch {
    return aepRoot; // a folder, so this is the main checkout, or there is no git here
  }
  return common && path.basename(common) === '.git' ? path.join(path.dirname(common), path.relative(top, path.resolve(aepRoot))) : aepRoot;
}

/**
 * The settings the project commits, from `read(rel)`, which gives a file's text
 * under `.aep/` or null: a working tree's, or a commit's. `from` names the file
 * each value came from.
 */
export function committedSettings(read) {
  const fields = Object.create(null);
  const from = {};
  const problems = [];
  for (const rel of [...OLD_SETTINGS, SETTINGS_FILE]) {
    const artifact = parseArtifact(read(rel) ?? '');
    const said = { ...artifact.fields, cap: capOf(artifact.fields) };
    for (const key of PROJECT_SETTINGS) {
      if (said[key] === undefined) continue;
      const value = layered(key, fields[key], said[key]);
      if (value === undefined) continue;
      fields[key] = value;
      from[key] = rel;
    }
    problems.push(capWithoutLevel(artifact.fields, `.aep/${rel}`), badHeartbeat(artifact.fields, `.aep/${rel}`), badThreads(artifact.fields, `.aep/${rel}`), badLongWhen(artifact.fields, `.aep/${rel}`));
    if (rel !== SETTINGS_FILE) continue;
    problems.push(...artifact.errors.map((error) => `.aep/${rel} frontmatter, ${error}`));
    for (const [key, why] of Object.entries(NOT_SETTINGS)) if (said[key] !== undefined) problems.push(`${key} in .aep/${rel} is ignored: ${why}`);
    problems.push(...unknownKeys(artifact.fields, PROJECT_KNOWN, `.aep/${rel}`), ...strayAnswers(artifact.fields, `.aep/${rel}`, false));
  }
  return { fields, from, problems: problems.filter(Boolean) };
}

/** A reader of the files under `root`, for `committedSettings`. */
export function readerOf(root) {
  return (rel) => {
    try {
      return fs.readFileSync(path.join(root, ...rel.split('/')), 'utf8');
    } catch {
      return null;
    }
  };
}

/**
 * Every setting in force for the project whose `.aep/` is `aepRoot`, with the
 * file it came from. The human's own file may change what is theirs and is
 * never a way around the team: what it may not set is ignored and named. Its
 * cap is apart, in `ownCap`, since `effortCap` only lets it lower. With
 * `shared`, what is read is for a page others see, so the human's file for the
 * project is not read and nothing is said of the one at home.
 */
export function settingsOf(aepRoot, { home = aepHome(), shared = false } = {}) {
  const fields = Object.create(null);
  const from = {};
  const take = (said, keys, where) => {
    for (const key of keys) {
      if (said[key] === undefined) continue;
      const value = layered(key, fields[key], said[key]);
      if (value === undefined) continue;
      fields[key] = value;
      from[key] = where;
    }
  };
  const general = readArtifactIf(homeSettings(home)).fields;
  take(general, MACHINE_SETTINGS, 'home');
  const team = committedSettings(readerOf(aepRoot));
  for (const key of Object.keys(team.fields)) {
    fields[key] = layered(key, fields[key], team.fields[key]);
    from[key] = team.from[key];
  }
  if (shared) return { fields, from, ownCap: undefined, problems: team.problems };
  const own = readArtifactIf(path.join(mainAep(aepRoot), LOCAL_SETTINGS_FILE));
  take(own.fields, [...MACHINE_SETTINGS, 'model'], LOCAL_SETTINGS_FILE);
  const problems = [...team.problems, ...own.errors.map((error) => `.aep/${LOCAL_SETTINGS_FILE} frontmatter, ${error}`)];
  for (const key of TEAM_SETTINGS) if (own.fields[key] !== undefined) problems.push(`${key} in .aep/${LOCAL_SETTINGS_FILE} is ignored: it is the team's, set in .aep/${SETTINGS_FILE}`);
  for (const [key, why] of Object.entries(NOT_SETTINGS)) if (own.fields[key] !== undefined) problems.push(`${key} in .aep/${LOCAL_SETTINGS_FILE} is ignored: ${why}`);
  problems.push(...strayAnswers(own.fields, `.aep/${LOCAL_SETTINGS_FILE}`, true));
  problems.push(...unknownKeys(own.fields, PROJECT_KNOWN, `.aep/${LOCAL_SETTINGS_FILE}`), capWithoutLevel(own.fields, `.aep/${LOCAL_SETTINGS_FILE}`), badHeartbeat(own.fields, `.aep/${LOCAL_SETTINGS_FILE}`), badThreads(own.fields, `.aep/${LOCAL_SETTINGS_FILE}`));
  const atHome = `~/.aep/${path.basename(homeSettings(home))}`;
  for (const key of [...TEAM_SETTINGS, 'model']) if (general[key] !== undefined) problems.push(`${key} in ${atHome} is ignored: it is a project's, set in its .aep/${SETTINGS_FILE}`);
  for (const key of ['merge', 'bypass', 'allow']) if (general[key] !== undefined) problems.push(`${key} in ${atHome} is ignored: ${NOT_SETTINGS[key]}`);
  const wide = general.default && typeof general.default === 'object' && !Array.isArray(general.default) ? general.default : {};
  problems.push(...strayAnswers(general, atHome, false));
  problems.push(...unknownKeys(general, HOME_KNOWN, atHome), ...unknownKeys(wide, DEFAULT_KNOWN, `default: of ${atHome}`));
  problems.push(capWithoutLevel(general, atHome), capWithoutLevel(wide, `default: of ${atHome}`), badHeartbeat(general, atHome), badThreads(general, atHome));
  // Two files under the two names would leave one unread and nobody told.
  if (atHome.endsWith(SETTINGS_FILE) && fs.existsSync(path.join(home, OLD_HOME_SETTINGS))) problems.push(`~/.aep/${OLD_HOME_SETTINGS} is not read, since ${atHome} is there: carry over what it still says, then delete it`);
  return { fields, from, ownCap: capOf(own.fields), ownHeartbeat: own.fields.heartbeat, problems: problems.filter(Boolean) };
}

function readArtifactIf(file) {
  return fs.existsSync(file) ? readArtifact(file) : { fields: {}, errors: [], body: '' };
}

/**
 * The cap a file sets: `cap: { level: high }`, as a vision, a project's settings
 * and the home's `default:` block write it; else the older `level-cap:` or
 * `effort-cap:`, still read.
 */
export function capOf(fields) {
  const said = fields?.cap;
  if (said && typeof said === 'object' && !Array.isArray(said) && said.level) return said.level;
  if (typeof said === 'string' && said) return said;
  return fields?.['level-cap'] ?? fields?.['effort-cap'];
}

/** The profile's roster-wide settings: its `default:` block, else the older flat keys. */
export function rosterDefaults(fields) {
  const block = fields?.default && typeof fields.default === 'object' && !Array.isArray(fields.default) ? fields.default : {};
  const part = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value : null);
  const model = part(block.model);
  const floor = part(block.floor);
  const flatFloor = typeof fields?.floor === 'string' ? fields.floor : undefined;
  return {
    block: Object.keys(block).length > 0,
    model: model?.id ?? (typeof block.model === 'string' ? block.model : typeof fields?.default === 'string' ? fields.default : undefined),
    modelLevel: model?.level,
    floorTier: floor?.tier ?? (typeof block.floor === 'string' ? block.floor : flatFloor),
    floorLevel: floor?.level,
    // A top-level cap:, as a vision writes it, reads too.
    cap: capOf(block) ?? capOf(fields ?? {}),
  };
}

/**
 * The project's agent settings, as its settings files give them: `cap: { level:
 * … }`, which can only lower the cap, and `model:`, the tier its specs default
 * to. The person's own file gives its cap apart, since it lowers what is left.
 */
export function projectAgents(aepRoot, { shared = false } = {}) {
  const none = { file: null, cap: undefined, own: undefined, model: undefined, problems: [] };
  if (!aepRoot) return none;
  const settings = settingsOf(aepRoot, { shared });
  const problems = [...settings.problems];
  const named = (key) => `.aep/${settings.from[key]}`;
  let model = settings.fields.model;
  if (model !== undefined && !isModelTier(model)) {
    problems.push(`model "${model}" in ${named('model')} is not a tier (${MODEL_TIERS.join(', ')}), so it is ignored`);
    model = undefined;
  } else if (model !== undefined && tierRank(model) < tierRank(ROLES.builder.min)) {
    problems.push(`model "${model}" in ${named('model')} is below a builder's minimum, ${ROLES.builder.min}: a builder builds logic, so it is ignored; fast is only for scouts, lookups and mechanical work`);
    model = undefined;
  }
  const file = [settings.from.cap, settings.ownCap === undefined ? undefined : LOCAL_SETTINGS_FILE, settings.from.model].filter(Boolean);
  return { file: file.length ? [...new Set(file)].join(' and ') : null, cap: settings.fields.cap, capIn: settings.from.cap, own: settings.ownCap, model, problems };
}

/**
 * The cap in force, and where it came from. The human's settings set it either
 * way (`default: cap: { level: … }` in `~/.aep/settings.md`), else it is the
 * default; the project's settings, the person's own for the project, and a
 * vision can only lower it. The
 * lowest that applies wins. A value that is not a cap is ignored and named in
 * `problems`, so a typo never lifts the ceiling, and neither does a project.
 * `floor` is the human's level floor (`default: floor: { level: … }`): no
 * agent runs below it, and where it is above the cap, the cap wins and the
 * misconfiguration is named.
 */
export function effortCap({ home = aepHome(), project = null, vision = null } = {}) {
  const problems = [];
  let level = DEFAULT_EFFORT_CAP;
  let from = 'default';
  const profile = homeSettings(home);
  const defaults = rosterDefaults(fs.existsSync(profile) ? readArtifact(profile).fields : {});
  const set = defaults.cap;
  if (set !== undefined) {
    if (effortRank(set) >= 0) {
      level = set;
      from = 'profile';
    } else problems.push(`cap "${set}" in ${profile} is not one of ${EFFORT_CAPS.join(', ')}, so the default holds`);
  }
  let floor = null;
  if (defaults.floorLevel !== undefined) {
    if (effortRank(defaults.floorLevel) >= 0) floor = defaults.floorLevel;
    else problems.push(`floor level "${defaults.floorLevel}" in ${profile} is not one of ${EFFORT_CAPS.join(', ')}, so no level floor holds`);
  }
  for (const [said, rel, kind] of [[project?.cap, project?.capIn, 'project'], [project?.own, LOCAL_SETTINGS_FILE, 'local']]) {
    if (said === undefined) continue;
    const where = `.aep/${rel ?? SETTINGS_FILE}`;
    if (effortRank(said) < 0) problems.push(`cap "${said}" in ${where} is not one of ${EFFORT_CAPS.join(', ')}`);
    else if (effortRank(said) > effortRank(level)) problems.push(`cap "${said}" in ${where} is above the cap, ${level}: only ${profile} raises it`);
    else if (effortRank(said) < effortRank(level)) {
      level = said;
      from = kind;
    }
  }
  if (vision && vision.cap !== undefined) {
    if (effortRank(vision.cap) < 0) problems.push(`cap "${vision.cap}" in vision ${vision.slug} is not one of ${EFFORT_CAPS.join(', ')}`);
    else if (effortRank(vision.cap) < effortRank(level)) {
      level = vision.cap;
      from = `vision ${vision.slug}`;
    }
  }
  if (floor && effortRank(floor) > effortRank(level)) problems.push(`the level floor, ${floor}, in ${profile} is above the cap, ${level} (${from === 'profile' ? 'set in the same file' : from}): the cap wins; lower the floor or raise the cap`);
  return { level, from, floor, profile, problems };
}

/**
 * Where to ask for a higher cap. One the human's own file lowers is never
 * asked about in a spec: that is committed, and the file is nobody else's.
 */
export function capAskPlace(cap) {
  return cap.from === 'local'
    ? 'ask the human in the next report alone, never in the spec, since the lower cap is in their own uncommitted file'
    : 'ask the human to raise the cap, under # Needs you and in the next report';
}

/** The one sentence install, upgrade, status and the session hook say about the cap. */
export function effortCapNotice(cap) {
  const why = cap.from === 'default' ? 'the default' : cap.from === 'profile' ? 'set in your settings'
    : cap.from === 'project' ? 'lowered by this project\'s settings' : cap.from === 'local' ? `lowered by your own .aep/${LOCAL_SETTINGS_FILE}` : `lowered by ${cap.from}`;
  return `efforts are capped at ${cap.level} (${why}): no agent runs above it on its own. ` +
    `Change it with cap: { level: low, medium, high, xhigh or max } in the default: block of ${cap.profile ?? `~/.aep/${SETTINGS_FILE}`}; a project (.aep/${SETTINGS_FILE}), your own .aep/${LOCAL_SETTINGS_FILE} or a vision can lower it with cap: { level: … } in its frontmatter`;
}

/**
 * The human's model roster, from the profile's frontmatter: `models:`, a list
 * of entries, each a model's `id`; its `provider`, which every entry names (one
 * that does not is named in `problems`, and a Claude id is still read as
 * Claude's, so an older roster routes as it did); `tier`, what the model is,
 * and `fills`, the tiers it serves here (`[tier]` when unsaid; the older
 * `tier: [fast, strong]` list fills those and is the highest of them); the
 * `role`s it serves (none: every base role); `levels:` per role (`any` for the
 * rest), which only set a level and never keep a model for a role;
 * `only-when:`, a gate: a costly
 * model runs only when one of its lines matches the ask, or frontier is asked
 * for with a reason; `when:`, a hint that breaks ties between peers in one
 * tier, which `aep route` shows (`good-for` is read too, said beside it); and
 * `fallback`, a model id or a list tried in order when it cannot run. At the
 * top, `default:` names the model for anything unmatched and the fallback of
 * last resort, and `floor:` names a tier: no model whose own tier is below it
 * runs. Older shapes still read: a model id as the floor, holding as it did;
 * `default: true` on an entry; `use: rare` with `when:` as its gate. A bad
 * entry is ignored and named; a tier no model fills, a default or a fallback
 * outside the roster or below the floor, and a fallback chain that loops are
 * named too.
 */
export function modelRoster({ home = aepHome() } = {}) {
  const profile = homeSettings(home);
  const artifact = fs.existsSync(profile) ? readArtifact(profile) : { fields: {}, errors: [] };
  const fields = artifact.fields;
  // A roster the parser could not read is said, never taken for no roster.
  const problems = (artifact.errors ?? []).filter((error) => /^line \d+/.test(error)).map((error) => `${profile} frontmatter, ${error}`);
  const entries = [];
  const list = (value) => [].concat(value ?? []).map((item) => String(item).trim()).filter(Boolean);
  const notTiers = (id, key, values) => {
    const bad = values.filter((tier) => !isModelTier(tier));
    if (bad.length) problems.push(`model ${id} in ${profile} names ${bad.join(', ')} in ${key}:, not a tier (${MODEL_TIERS.join(', ')})`);
    return values.filter(isModelTier);
  };
  for (const [at, raw] of [].concat(fields.models ?? []).entries()) {
    if (!raw || typeof raw !== 'object' || !raw.id) {
      problems.push(`models entry ${at + 1} in ${profile} has no id, so it is ignored`);
      continue;
    }
    const id = String(raw.id).trim();
    const said = notTiers(id, raw.tiers !== undefined ? 'tiers' : 'tier', list(raw.tiers ?? raw.tier));
    const filled = raw.fills !== undefined ? notTiers(id, 'fills', list(raw.fills)) : null;
    // What the model is: one tier, or the highest of an older list.
    const own = said.length ? said.reduce((top, tier) => (tierRank(tier) > tierRank(top) ? tier : top)) : null;
    const fills = filled ?? said;
    if (!own && !fills.length) {
      problems.push(`model ${id} in ${profile} serves no tier, so it is ignored`);
      continue;
    }
    if (entries.some((entry) => entry.id === id)) {
      problems.push(`model ${id} is listed twice in ${profile}; the first holds`);
      continue;
    }
    const tier = own ?? fills.reduce((top, item) => (tierRank(item) > tierRank(top) ? item : top));
    const above = fills.filter((item) => tierRank(item) > tierRank(tier));
    if (above.length) problems.push(`model ${id} in ${profile} is ${tier} and fills ${above.join(', ')}, above its own tier: a model choice must never be what fails, so give that tier a stronger model`);
    const levels = {};
    if (raw.levels && typeof raw.levels === 'object' && !Array.isArray(raw.levels)) {
      for (const [role, level] of Object.entries(raw.levels)) {
        if (effortRank(level) >= 0) levels[role] = level;
        else problems.push(`model ${id} in ${profile} gives ${role} the level "${level}", not one of ${EFFORT_CAPS.join(', ')}, so it is ignored`);
      }
    } else if (raw.levels !== undefined) problems.push(`model ${id} in ${profile} has levels that are not a map (levels: { builder: high }), so they are ignored`);
    const roles = [...new Set(list(raw.roles ?? raw.role))];
    const provider = raw.provider ? String(raw.provider).trim() : '';
    if (!provider) problems.push(`model ${id} in ${profile} names no provider: write provider: under its id (anthropic, openai, google), so reachability never rests on a guess from the id`);
    // only-when: is the gate; an older use: rare took when: as its gate.
    const gated = raw['only-when'] !== undefined;
    const rare = gated || raw.use === 'rare';
    entries.push({
      id,
      provider: provider || (/^claude\b/i.test(id) ? 'claude' : null),
      tier,
      tiers: [...new Set(fills)].sort((x, y) => tierRank(x) - tierRank(y)),
      roles,
      rare,
      when: rare ? list(gated ? raw['only-when'] : raw.when) : [],
      hints: rare && !gated ? [] : list(raw.when),
      levels,
      default: raw.default === 'true' || raw.default === true,
      good_for: raw['good-for'] ? String(raw['good-for']).trim() : '',
      fallback: list(raw.fallback),
    });
  }
  const defaults = rosterDefaults(fields);
  let floor = defaults.floorTier ? String(defaults.floorTier).trim() : null;
  let floorRank = 0;
  let floorKind = null;
  if (floor && isModelTier(floor)) {
    floorRank = tierRank(floor);
    floorKind = 'tier';
  } else if (floor) {
    const entry = entries.find((item) => item.id === floor);
    if (!entry) {
      problems.push(`floor ${floor} in ${profile} is neither a tier (${MODEL_TIERS.join(', ')}) nor a model of the roster, so no floor holds`);
      floor = null;
    } else {
      floorRank = Math.min(...entry.tiers.map(tierRank));
      floorKind = 'model';
    }
  }
  // The default: a model id at the top, else an older entry's default: true.
  let fallbackDefault = defaults.model ? String(defaults.model).trim() : null;
  if (fallbackDefault) {
    if (!entries.some((entry) => entry.id === fallbackDefault)) {
      problems.push(`default ${fallbackDefault} in ${profile} is not a model of the roster, so no default holds`);
      fallbackDefault = null;
    }
    for (const entry of entries) entry.default = entry.id === fallbackDefault;
    // The default's own level is the one it runs at for a role its levels leave out.
    const chosen = entries.find((entry) => entry.id === fallbackDefault);
    if (chosen && effortRank(defaults.modelLevel) >= 0 && !chosen.levels.any) chosen.levels.any = defaults.modelLevel;
  } else fallbackDefault = entries.find((entry) => entry.default)?.id ?? null;
  const roster = { entries, floor, floorRank, floorKind, default: fallbackDefault, profile, problems, from: entries.length ? 'profile' : 'none' };
  if (entries.length) {
    const chosen = entries.find((entry) => entry.id === fallbackDefault);
    if (chosen && !floorAllows(roster, chosen, Math.max(...chosen.tiers.map(tierRank)))) problems.push(`default ${chosen.id} in ${profile} is below the floor, ${floor}, so it never runs`);
    // Every tier is filled by a model the floor lets run.
    const empty = MODEL_TIERS.filter((tier) => !entries.some((entry) => entry.tiers.includes(tier) && floorAllows(roster, entry, tierRank(tier))));
    for (const tier of empty) problems.push(`no model in ${profile} fills ${tier}: add ${tier} to a model's fills: (one model may fill several tiers); until then a ${tier} ask runs on the nearest stronger`);
    for (const entry of entries) {
      for (const id of entry.fallback) {
        const next = entries.find((item) => item.id === id);
        if (!next) problems.push(`model ${entry.id} in ${profile} falls back to ${id}, which is not in the roster, so it is skipped`);
        else if (!floorAllows(roster, next, Math.max(...next.tiers.map(tierRank)))) problems.push(`model ${entry.id} in ${profile} falls back to ${id}, below the floor, ${floor}, so it is skipped`);
      }
    }
    // A chain that comes back to where it started never settles.
    const loops = new Set();
    const walkFrom = (id, trail) => {
      const entry = entries.find((item) => item.id === id);
      for (const next of entry?.fallback ?? []) {
        if (trail.includes(next)) loops.add([...trail.slice(trail.indexOf(next)), next].join(' -> '));
        else walkFrom(next, [...trail, next]);
      }
    };
    for (const entry of entries) walkFrom(entry.id, [entry.id]);
    const seen = new Set();
    for (const loop of loops) {
      const key = [...new Set(loop.split(' -> '))].sort().join(',');
      if (seen.has(key)) continue;
      seen.add(key);
      problems.push(`the fallbacks in ${profile} loop: ${loop}; give the chain an end`);
    }
  }
  return roster;
}

/**
 * True when the floor lets the entry run at the tier of that rank. A floor
 * that names a tier keeps out any model whose own tier is below it, whatever
 * it fills. An older floor that names a model keeps out every tier below the
 * floor model's lowest, and at a tier it fills, any model listed before it.
 */
export function floorAllows(roster, entry, rank) {
  if (!roster.floor) return true;
  if (roster.floorKind === 'tier') return tierRank(entry.tier ?? entry.tiers[entry.tiers.length - 1]) >= roster.floorRank;
  const floorIndex = roster.entries.findIndex((item) => item.id === roster.floor);
  if (floorIndex < 0) return true;
  const floorTiers = roster.entries[floorIndex].tiers;
  return rank >= roster.floorRank && (!floorTiers.includes(MODEL_TIERS[rank]) || roster.entries.indexOf(entry) >= floorIndex);
}

/**
 * Which providers this machine can launch, found at each launch with no
 * setting: the runtime's own word (`--reach`, else `AEP_REACH`, a comma list)
 * when it gives one; else the runtime this runs in; else a sign-in on this
 * machine, and then a probe that the provider's CLI can start a model, since a
 * sign-in without a usable plan launches nothing. A usable answer is cached for
 * the session (`<home>/cache/reach.json`, keyed by the runtime's session id,
 * else for an hour); an unusable one never is, so a plan bought mid-session is
 * picked on the next route. `probe: false` (status, the session hook) reads
 * the cache and the sign-ins and starts nothing. A provider AEP does not know
 * is taken as reachable, since its launch is the only test there is. Each
 * model is asked about by its own id, since a plan may reach one and not
 * another. `signal(provider, model)` says what decided it.
 */
const PROVIDER_ALIASES = { anthropic: 'claude', codex: 'openai', gpt: 'openai', gemini: 'google' };
const SIGN_INS = {
  claude: {
    keys: ['ANTHROPIC_API_KEY', 'CLAUDE_CODE_OAUTH_TOKEN'],
    files: (home, env) => [env.CLAUDE_CONFIG_DIR || path.join(home, '.claude')],
    runtime: (env) => Boolean(env.CLAUDECODE),
    probe: ['claude', ['-p', 'Reply with the single word ok.', '--max-turns', '1']],
    model: '--model',
  },
  openai: {
    keys: ['OPENAI_API_KEY', 'CODEX_API_KEY'],
    files: (home, env) => [path.join(env.CODEX_HOME || path.join(home, '.codex'), 'auth.json')],
    runtime: (env) => Boolean(env.CODEX_THREAD_ID || env.CODEX_SANDBOX),
    probe: ['codex', ['exec', '--skip-git-repo-check', '--sandbox', 'read-only', 'Reply with the single word ok.']],
    model: '-m',
  },
  google: {
    keys: ['GEMINI_API_KEY', 'GOOGLE_API_KEY'],
    files: (home) => [path.join(home, '.gemini', 'oauth_creds.json'), path.join(home, '.gemini', 'settings.json')],
    runtime: () => false,
    probe: ['gemini', ['-p', 'Reply with the single word ok.']],
    model: '-m',
  },
};
const PROBE_TIMEOUT_MS = 60_000;
const REACH_TTL_MS = 60 * 60 * 1000;
const providerKey = (provider) => {
  const name = String(provider ?? '').trim().toLowerCase();
  return PROVIDER_ALIASES[name] ?? name;
};
export const sessionOf = (env) => env.AEP_SESSION || env.CLAUDE_CODE_SESSION_ID || env.CODEX_THREAD_ID || env.T3CODE_THREAD_ID || null;

/** A model id safe to hand a shell: letters, digits and the few marks real ids use. */
const PLAIN_MODEL_ID = /^[A-Za-z0-9][\w.:/-]*$/;

/**
 * The line of a CLI's output that says what went wrong: the message inside an
 * error it printed as JSON, else a line that reads as an error, else the first
 * that is no notice about its input.
 */
export function probeError(said) {
  const message = /"message"\s*:\s*"((?:[^"\\]|\\.)+)"/.exec(said);
  if (message) return message[1].replace(/\\(["\\/])/g, '$1');
  const lines = said.split(/\r?\n/).map((item) => item.trim()).filter((item) => item && !/^(?:warning|note)\b/i.test(item) && !/^reading (?:additional input|prompt) from stdin/i.test(item));
  return lines.find((item) => /\berror\b|not supported|denied|unauthori[sz]ed|limit reached/i.test(item)) ?? lines[0] ?? null;
}

/**
 * Whether a provider's CLI starts `model` now, or its own default without one:
 * run its one-line prompt and read the exit. A shell on Windows (where the
 * CLIs are `.cmd` shims) sees constants and a model id of plain characters
 * only; an id with any other is left out.
 */
export function probeProvider(provider, { env = process.env, cwd = os.tmpdir(), model = null } = {}) {
  const known = SIGN_INS[providerKey(provider)];
  if (!known) return { ok: true, signal: `no probe for ${provider}; its launch is the test` };
  const [bin, fixed] = known.probe;
  const argv = model && PLAIN_MODEL_ID.test(model) ? [...fixed, known.model, model] : fixed;
  const windows = process.platform === 'win32';
  // AEP_PROBE_TIMEOUT_MS shortens the wait, for tests.
  const ms = Number(env.AEP_PROBE_TIMEOUT_MS) > 0 ? Number(env.AEP_PROBE_TIMEOUT_MS) : PROBE_TIMEOUT_MS;
  const quoted = (value) => (/[\s"]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
  const result = probeTree(windows ? [[bin, ...argv.map(quoted)].join(' '), [], true] : [bin, argv, false], { cwd, env, ms });
  const said = `${result.stderr ?? ''}\n${result.stdout ?? ''}`;
  // cmd.exe exits 9009 for a command it cannot find, in every locale.
  const missing = result.error?.code === 'ENOENT' || (windows && (result.status === 9009 || (result.status !== 0 && /is not recognized as an internal or external command/i.test(said))));
  if (missing) return { ok: false, signal: `${bin} is not installed` };
  if (result.error?.code === 'ETIMEDOUT' || result.signal) return { ok: false, signal: `${bin} did not answer within ${Math.round(ms / 1000)}s` };
  if (result.status === 0) return { ok: true, signal: `${bin} started a model` };
  const line = probeError(said) ?? `exit ${result.status}`;
  return { ok: false, signal: `${bin} could not start a model: ${line.slice(0, 160)}` };
}

/**
 * A CLI is often a wrapper (a `.cmd` shim a shell must start on Windows, a
 * node launcher for a native binary elsewhere), and a timeout that kills only
 * the wrapper leaves the model running against the human's plan. So a small
 * node runner starts it and, on timeout, ends all it started: `endFamily` on
 * Windows, the process group elsewhere.
 */
const PROBE_RUNNER = [
  "const { spawn } = require('node:child_process');",
  'const [file, args, shell, ms, footprint] = JSON.parse(process.argv[1]);',
  "let stdout = ''; let stderr = '';",
  "const child = spawn(file, args, { shell, detached: process.platform !== 'win32', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });",
  // Only the first lines matter, so a CLI that prints a great deal is cut short.
  "const keep = (text, d) => (text.length < 65536 ? text + d : text);",
  "child.stdout.on('data', (d) => { stdout = keep(stdout, d); }); child.stderr.on('data', (d) => { stderr = keep(stderr, d); });",
  'const done = (answer) => { process.stdout.write(JSON.stringify({ stdout, stderr, ...answer })); process.exit(0); };',
  "const kill = async () => { if (process.platform === 'win32') (await import(footprint)).endFamily(child.pid); else process.kill(-child.pid, 'SIGKILL'); };",
  "const timer = setTimeout(() => { kill().catch(() => child.kill()).finally(() => done({ timedOut: true })); }, ms);",
  "child.on('error', (error) => { clearTimeout(timer); done({ error: error.code ?? String(error) }); });",
  // The exit is the answer: a child the CLI left holding its output only gets a moment to flush.
  "child.on('exit', (status) => { clearTimeout(timer); let settled = false; const end = () => { if (!settled) { settled = true; done({ status }); } }; child.on('close', end); setTimeout(end, 1000); });",
].join('\n');

function probeTree([file, args, shell], { cwd, env, ms }) {
  const run = spawnSync(process.execPath, ['-e', PROBE_RUNNER, JSON.stringify([file, args, shell, ms, new URL('./footprint.mjs', import.meta.url).href])], { cwd, env, encoding: 'utf8', timeout: ms + 15000, maxBuffer: 4 * 1024 * 1024, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let answer = null;
  try {
    answer = JSON.parse(run.stdout);
  } catch {
    return { status: run.status, stdout: run.stdout, stderr: run.stderr, error: run.error, signal: run.signal };
  }
  return {
    status: answer.status ?? null,
    stdout: answer.stdout,
    stderr: answer.stderr,
    error: answer.timedOut ? { code: 'ETIMEDOUT' } : answer.error ? { code: answer.error } : undefined,
    signal: null,
  };
}

export function providerReach({ list = null, env = process.env, home = os.homedir(), aep = aepHome(env), probe = true, prober = probeProvider } = {}) {
  const said = typeof list === 'string' && list.trim() ? list : env.AEP_REACH;
  if (typeof said === 'string' && said.trim()) {
    const named = new Set(said.split(',').map(providerKey).filter(Boolean));
    const from = list ? '--reach' : 'AEP_REACH';
    const reachable = (provider) => !provider || named.has(providerKey(provider));
    return { from, reachable, signal: (provider) => `${reachable(provider) ? 'named' : 'not named'} by ${from}` };
  }
  const cacheFile = path.join(aep, 'cache', 'reach.json');
  const session = sessionOf(env);
  const readCache = () => {
    try {
      const cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
      return cache && typeof cache === 'object' && cache.providers ? cache : { providers: {} };
    } catch {
      return { providers: {} };
    }
  };
  const fresh = (hit) => Boolean(hit?.ok) && (session ? hit.session === session : Date.now() - Number(hit.at ?? 0) < REACH_TTL_MS);
  const remember = (key, answer) => {
    try {
      const cache = readCache();
      cache.providers[key] = { ok: true, signal: answer.signal, session, at: Date.now() };
      fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
      fs.writeFileSync(cacheFile, `${JSON.stringify(cache, null, 2)}\n`, 'utf8');
    } catch {
      // A cache that cannot be written only costs a probe next time.
    }
  };
  const seen = new Map();
  const decide = (provider, model = null) => {
    const name = providerKey(provider);
    if (!name) return { ok: true, signal: 'no provider named' };
    const key = model ? `${name} ${model}` : name;
    if (seen.has(key)) return seen.get(key);
    const known = SIGN_INS[name];
    let answer;
    if (!known) answer = { ok: true, signal: `no known sign-in for ${provider}; its launch is the test` };
    else if (known.runtime(env)) answer = { ok: true, signal: 'the runtime this runs in' };
    else if (!(known.keys.some((name) => Boolean(env[name])) || known.files(home, env).some((file) => fs.existsSync(file)))) answer = { ok: false, signal: 'not signed in on this machine' };
    else {
      const hit = readCache().providers[key];
      if (fresh(hit)) answer = { ok: true, signal: `${hit.signal}, earlier this session` };
      else if (!probe) answer = { ok: true, signal: 'signed in, not probed yet' };
      else {
        const probed = prober(name, { env, model });
        answer = probed.ok ? probed : { ok: false, signal: `signed in, but ${probed.signal}` };
        if (answer.ok) remember(key, answer);
      }
    }
    seen.set(key, answer);
    return answer;
  };
  return {
    from: probe ? 'probe' : 'sign-ins',
    reachable: (provider, model) => !provider || decide(provider, model).ok,
    signal: (provider, model) => decide(provider, model).signal,
  };
}

/** A trigger as said, for matching: lowercase, one space, no closing stop. */
// Words only: case, spacing and punctuation never decide whether a trigger fires.
const triggerKey = (value) => String(value ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** True when the ask names one of the entry's `when:` hints whole: it breaks a tie, and gates nothing. */
export function hintFires(entry, said) {
  return Boolean(entry.hints?.length) && Boolean(said) && triggerFires({ when: entry.hints }, said);
}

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
 * minimum (`strong` for most, `balanced` for a builder whose spec asks, `fast`
 * for `scout`, `lookup` and `mechanical`), never below the floor, and a gated model
 * (`only-when:`, or an older `use: rare`) runs only when one of its lines
 * matches the ask, when frontier is asked for with a reason, or as the last
 * model that serves. Otherwise the cheapest entry, in tier order then roster
 * order, that fills the tier and serves the role: one whose `when:` hint the
 * ask names, then one that names the role, then the default, then a general
 * one (no roles; every base role and, said, a specialist). Where none serves,
 * the nearest stronger tier runs; where nothing at or above serves, the
 * strongest model there is; `fallback` says which, and why. `reach` says which
 * providers this machine can launch, and `failed` names models whose launch
 * failed on access or billing: such a pick runs its own `fallback:` chain,
 * else a peer in its tier whose `when:` matches, else the default, at the
 * role's level; with none of those, the nearest that serves, up or across, a
 * level higher across (`raise`); and says so in `fell_back`. When nothing is
 * reachable the finding is set aside. `avoid` keeps a round off a model and its
 * provider where the roster has another. Never stops: with no roster, or
 * nothing at the role's minimum, `model` is null and the runtime's own runs.
 */
export function routeModel(roster, { role = 'builder', tier = DEFAULT_MODEL_TIER, when = null, reason = null, avoid = null, reach = null, failed = [] } = {}) {
  const trigger = when ?? reason ?? null;
  if (!roster.entries.length) {
    return { role, tier, model: null, fallback: 'no model roster in your settings: the runtime\'s own model runs; propose a roster with /aep:manage', notes: [], trigger };
  }
  const down = new Set([].concat(failed ?? []).filter(Boolean));
  // Asked lazily, so a probe runs only for a model routing would launch.
  const usable = (entry) => !down.has(entry.id) && (!reach || reach.reachable(entry.provider, entry.id));
  const why = (entry) => (down.has(entry.id) ? 'its launch failed on access or billing' : `not reachable (${reach.signal ? reach.signal(entry.provider, entry.id) : reach.from})`);
  const whyClause = (entry) => (down.has(entry.id) ? 'failed its launch on access or billing' : `is ${why(entry)}`);
  const preferred = routeAmong(roster, roster.entries, { role, tier, trigger, avoid, filtered: false });
  if (!preferred.entry || usable(preferred.entry)) return shapePick(role, preferred, trigger);
  const asked = Math.max(tierRank(preferred.tier), tierRank(roleMinimum(role)));
  const least = tierRank(roleMinimum(role));
  const topOf = (entry) => Math.max(...entry.tiers.map(tierRank));
  // A stand-in can run, the floor allows it, it reaches the role's minimum,
  // and its roles: (if any) take this role in: never below any of them.
  const ok = (entry) => usable(entry) && floorAllows(roster, entry, topOf(entry)) && topOf(entry) >= least
    && (!entry.roles.length || entry.roles.includes(role) || entry.default);
  // The stand-in runs at the asked tier where it fills it, else the lowest it fills above, else its highest.
  const tierFor = (entry) => entry.tiers.find((item) => tierRank(item) >= asked && floorAllows(roster, entry, tierRank(item))) ?? entry.tiers[entry.tiers.length - 1];
  let stand = null;
  let via = null;
  // The model's own fallback: in order, each one's own after it, never in a loop.
  const tried = new Set([preferred.entry.id]);
  const chain = (entry) => {
    for (const id of entry.fallback ?? []) {
      if (tried.has(id)) continue;
      tried.add(id);
      const next = roster.entries.find((item) => item.id === id);
      if (!next) continue;
      if (ok(next)) return next;
      const deeper = chain(next);
      if (deeper) return deeper;
    }
    return null;
  };
  stand = chain(preferred.entry);
  if (stand) via = `its fallback, ${stand.id}`;
  if (!stand) {
    // A peer in the same tier, only where its gate or hint matches the ask.
    stand = roster.entries.find((entry) => entry !== preferred.entry && entry.tiers.includes(preferred.tier) && ok(entry)
      && trigger && (entry.rare ? triggerFires(entry, trigger) : hintFires(entry, trigger))) ?? null;
    if (stand) via = `${stand.id}, a ${preferred.tier} peer whose when: matches`;
  }
  if (!stand) {
    const fallbackDefault = roster.entries.find((entry) => entry.id === roster.default) ?? null;
    if (fallbackDefault && fallbackDefault !== preferred.entry && ok(fallbackDefault)) {
      stand = fallbackDefault;
      via = `the default, ${stand.id}`;
    }
  }
  if (stand) {
    const pick = shapePick(role, { entry: stand, tier: tierFor(stand), how: 'fallback', gap: null, notes: [] }, trigger);
    pick.unreachable = preferred.entry.id;
    pick.fell_back = { from: preferred.entry.id, to: stand.id, why: why(preferred.entry), via };
    if (avoid && stand.id === avoid.id) pick.notes.push(`no second model can run for ${role}: the same model runs this round too`);
    return pick;
  }
  const live = roster.entries.filter(usable);
  // The runtime's own model, said and logged, where no model in the roster may stand in.
  const own = (said) => ({
    role, tier, model: null, notes: [], trigger, unreachable: preferred.entry.id,
    fallback: `${said}: the runtime's own model runs`,
    fell_back: { from: preferred.entry.id, to: null, why: why(preferred.entry), via: 'the runtime\'s own model' },
  });
  if (!live.length) {
    if (down.size) {
      // Nothing can run, and relaunching a failed model would fail the same way.
      const failedIds = roster.entries.filter((entry) => down.has(entry.id)).map((entry) => entry.id);
      const away = roster.entries.filter((entry) => !down.has(entry.id)).map((entry) => entry.id);
      return own(`no model in the roster can run (launch failed: ${failedIds.join(', ') || 'none'}${away.length ? `; not reachable: ${away.join(', ')}` : ''})`);
    }
    const pick = shapePick(role, preferred, trigger);
    pick.notes.push(`no model in the roster is reachable from here (${reach?.from ?? 'launch failures'}), so reachability is set aside`);
    return pick;
  }
  // No fallback and no default that can run: the nearest that serves, across
  // or up, never a model the roster keeps for other roles, unless its gate fires.
  const takes = (entry) => !entry.roles.length || entry.roles.includes(role) || entry.default || (entry.rare && trigger && triggerFires(entry, trigger));
  const serving = live.filter(takes);
  if (!serving.length) return own(`${preferred.entry.id} ${whyClause(preferred.entry)}, and every model that can run is kept for other roles (${live.map((entry) => entry.id).join(', ')})`);
  const nearest = routeAmong(roster, serving, { role, tier, trigger, avoid, filtered: true });
  const pick = shapePick(role, nearest, trigger);
  pick.unreachable = preferred.entry.id;
  if (pick.model) {
    if (tierRank(nearest.tier) <= asked) pick.raise = 1;
    pick.fell_back = { from: preferred.entry.id, to: pick.model.id, why: why(preferred.entry), via: 'the nearest that serves' };
    pick.notes.unshift(`${role} ran on ${pick.model.id}: ${preferred.entry.id} ${whyClause(preferred.entry)}`);
  } else pick.notes.unshift(`${preferred.entry.id} ${whyClause(preferred.entry)}, and no reachable model serves ${role} at ${preferred.tier}`);
  return pick;
}

function shapePick(role, chosen, trigger) {
  const model = chosen.entry ? {
    id: chosen.entry.id,
    provider: chosen.entry.provider,
    good_for: chosen.entry.good_for,
    when: chosen.entry.rare ? [] : (chosen.entry.hints ?? []),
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
  const allowed = (entry, rank) => floorAllows(roster, entry, rank);
  // A floor that names a model lifts every ask to that model's lowest tier; a
  // floor that names a tier keeps weaker models out and lifts no ask, since a
  // model at or above it may fill a lower tier.
  const floorLift = roster.floor && roster.floorKind !== 'tier' ? roster.floorRank : 0;
  const asked = Math.max(tierRank(tier), 0);
  const least = tierRank(roleMinimum(role));
  const start = Math.max(asked, floorLift, least);
  const top = (entry) => Math.max(...entry.tiers.map(tierRank));
  const named = (entry) => entry.roles.includes(role);
  const general = (entry) => entry.roles.length === 0;
  const serves = (entry) => named(entry) || entry.default || general(entry);
  // A gated model runs when a gate line matches, or frontier is asked for with a reason.
  const rareOk = (entry) => !entry.rare || (Boolean(trigger) && (tier === 'frontier' || triggerFires(entry, trigger)));
  // A second round may ask for another model, and another provider, for other blind spots.
  const away = (entry) => (!avoid ? 0 : entry.id === avoid.id ? 2 : avoid.provider && entry.provider === avoid.provider ? 1 : 0);
  const order = (entry) => (named(entry) ? 0 : entry.default ? 1 : 2);
  // Between peers in one tier, the one whose when: the ask names comes first.
  const fits = (entry) => (hintFires(entry, trigger) ? 0 : 1);
  const how = (entry) => ['named', 'default', 'general'][order(entry)];
  const at = (rank, ok) => {
    const pool = entries.filter((entry) => entry.tiers.includes(MODEL_TIERS[rank]) && allowed(entry, rank) && serves(entry) && ok(entry));
    pool.sort((x, y) => away(x) - away(y) || fits(x) - fits(y) || order(x) - order(y) || roster.entries.indexOf(x) - roster.entries.indexOf(y));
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
  const where = filtered ? 'reachable from here' : 'in your settings';
  const lift = start > asked
    ? (floorLift >= least && floorLift > asked
      ? { said: `the floor, ${roster.floor},`, to: MODEL_TIERS[start], floor: true }
      : { said: `the ${role}'s minimum (fast is only for scouts, lookups and mechanical work)`, to: MODEL_TIERS[start] })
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
        gap: `no model ${where} serves ${role} at ${MODEL_TIERS[Math.max(least, floorLift)]} or above: the runtime's own model runs; add one to the roster`,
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
    if (lift && lift.floor && tierRank(pick.tier) === start) {
      // The human's own floor doing its work is no gap to bring to them.
      notes.push(`${lift.said} lifts ${role} from ${MODEL_TIERS[asked]} to ${lift.to}: ${pick.entry.id} runs`);
    } else if (lift) {
      gap = `${lift.said} lifts ${role} from ${MODEL_TIERS[asked]} to ${lift.to}: ${pick.entry.id}${tierRank(pick.tier) > start ? `, at ${pick.tier}, the nearest that serves,` : ''} runs`;
    } else if (pick.how === 'named') {
      notes.push(`${role} runs on ${pick.entry.id} at ${pick.tier}, as the roster names it`);
    } else {
      const keptFor = entries.filter((entry) => entry.tiers.includes(MODEL_TIERS[asked]) && allowed(entry, asked) && entry.roles.length && !serves(entry));
      if (keptFor.length && !there.length && tierRank(pick.tier) === asked + 1 && !pick.entry.rare) {
        // The roster fills the tier but keeps it for other roles: a stronger
        // model runs by the human's own choice, which is no gap.
        notes.push(`${MODEL_TIERS[asked]} is kept for ${[...new Set(keptFor.flatMap((entry) => entry.roles))].join(', ')} in the roster: ${role} runs on ${pick.entry.id} at ${pick.tier}`);
      } else gap = `no model ${where} serves ${role} at ${MODEL_TIERS[asked]}${why}: ${pick.entry.id}, the nearest stronger, runs`;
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
  if (pick.entry.rare && pick.how !== 'fired' && !(trigger && (triggerFires(pick.entry, trigger) || tier === 'frontier'))) notes.push(`${pick.entry.id} is for rare use: it runs because nothing else serves; record why`);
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
export function roleLevel(role, { spec = null, cap = DEFAULT_EFFORT_CAP, model = null, floor = null } = {}) {
  const blueprint = ROLES[role] ?? SPECIALIST;
  const own = effortRank(model) >= 0 ? model : null;
  const wanted = blueprint.level === 'effort'
    ? (effortRank(spec) >= 0 ? spec : own ?? 'medium')
    : own ?? blueprint.level;
  return levelWithin(wanted, { cap, floor });
}

/** A level raised to the floor, then lowered to the cap: the cap wins where they cross. */
export function levelWithin(level, { cap = DEFAULT_EFFORT_CAP, floor = null } = {}) {
  const raised = effortRank(floor) > effortRank(level) ? floor : level;
  return effortRank(raised) > effortRank(cap) ? cap : raised;
}

/**
 * The highest level work goes up to by itself. `max` overthinks ordinary work,
 * and costs far more for an answer that is seldom better, so it runs only where a
 * person's spec, roster or `--level` names it, under a cap that allows it.
 */
export const UNASKED_TOP = 'xhigh';

/** One step up the level scale, never above the cap, nor to `max`. */
export function levelUp(level, cap = DEFAULT_EFFORT_CAP) {
  if (effortRank(level) >= effortRank(UNASKED_TOP) && effortRank(level) <= effortRank(cap)) return level;
  const next = EFFORT_CAPS[Math.min(effortRank(level) + 1, EFFORT_CAPS.length - 1)];
  return effortRank(next) > effortRank(cap) ? (effortRank(level) > effortRank(cap) ? cap : level) : next;
}

/**
 * The step up for work that failed: a stronger model where the roster has one,
 * else the same model a level higher, up to the cap and never to `max`. `ran` is what failed: its
 * tier and level. `level(pick)` is the level a pick would run the role at. A
 * new model never starts below the level that failed. `to` is null at the top,
 * where nothing stronger is left: rerunning the same thing is no escalation.
 */
export function escalateModel(roster, { role = 'builder', ran, cap = DEFAULT_EFFORT_CAP, level, why, ...options }) {
  const before = routeModel(roster, { ...options, role, tier: ran.tier });
  const same = (pick) => (pick.model?.id ?? null) === (before.model?.id ?? null);
  for (let rank = tierRank(ran.tier) + 1; rank < MODEL_TIERS.length; rank += 1) {
    const pick = routeModel(roster, { ...options, role, tier: MODEL_TIERS[rank], when: why });
    if (!pick.model || same(pick) || tierRank(pick.tier) <= tierRank(ran.tier)) continue;
    const own = level(pick);
    return { pick, level: levelWithin(effortRank(own) > effortRank(ran.level) ? own : ran.level, { cap }), to: 'model' };
  }
  const higher = levelUp(ran.level, cap);
  return { pick: before, level: higher, to: effortRank(higher) > effortRank(ran.level) ? 'level' : null };
}

/**
 * Where the person's own settings hold their models back, each with what to
 * change: nothing for failed work to go up to, a gate no ask can open, a level
 * floor that cancels lower levels, a level the cap cuts, and a role only a
 * gated model serves. Every one is allowed, so these are said and never enforced.
 */
export function rosterLimits(roster, cap) {
  if (!roster.entries.length) return [];
  const out = [];
  const pickOf = (role, tier, when = null) => routeModel(roster, { role, tier, when });
  const strong = pickOf('builder', 'strong').model;
  const top = escalateModel(roster, { ran: { tier: 'strong', level: 'high' }, cap: cap.level, level: () => 'high', why: 'work that failed' });
  if (strong && !top.to) out.push(`work that failed on ${strong.id} at high has nothing stronger to go to: no model is above it and the cap is ${cap.level}. Raise the cap to xhigh, or add a stronger model`);
  for (const entry of roster.entries) {
    for (const line of entry.rare ? entry.when : []) {
      const word = triggerKey(line).split(' ').find((item) => MODEL_WORDS.test(item));
      if (word) out.push(`the gate "${line}" of ${entry.id} names a model (${word}), and an agent asks by tier, so it never opens: say the tier, such as "strong failed twice on the same problem"`);
    }
    const cut = [...new Set(Object.values(entry.levels).filter((level) => effortRank(level) > effortRank(cap.level)))];
    if (cut.length) out.push(`${entry.id} asks for ${cut.join(' and ')}, above the cap, ${cap.level}, so it runs at ${cap.level}`);
  }
  if (cap.floor && effortRank(cap.floor) > 0 && effortRank(cap.floor) <= effortRank(cap.level)) {
    const below = EFFORT_CAPS.slice(0, effortRank(cap.floor)).join(' and ');
    out.push(`the level floor, ${cap.floor}, cancels ${below}: small work that asks for less runs at ${cap.floor} all the same`);
  }
  const gated = Object.keys(ROLES).map((role) => ({ role, tier: roleTier(role) }))
    .filter(({ role, tier }) => roster.entries.find((entry) => entry.id === pickOf(role, tier).model?.id)?.rare);
  if (gated.length) out.push(`only a gated model serves ${gated.map(({ role, tier }) => `${role} at ${tier}`).join(', ')}: name a model without only-when: for it`);
  return out;
}

/** One line for the roster: each model with what it serves, whether this machine reaches it, and the floor. */
export function rosterText(roster, reach = null) {
  if (!roster.entries.length) return 'none in your settings: each agent runs on its runtime\'s own model';
  const one = (entry) => `${entry.id}${entry.provider ? ` (${entry.provider})` : ''}: ${entry.tiers.join('/')}${entry.roles.length ? `, ${entry.roles.join('/')}` : ''}${entry.default ? ', default' : ''}${entry.rare ? ', rare' : ''}${reach && !reach.reachable(entry.provider, entry.id) ? ', not reachable' : ''}`;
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
  if (cap.from === 'profile' && cap.level !== DEFAULT_EFFORT_CAP) overrides.push(`cap ${cap.level}, from your settings`);
  if (cap.floor) overrides.push(`level floor ${cap.floor}, from your settings`);
  if (roster.entries.length) overrides.push(`a roster of ${roster.entries.length} ${roster.entries.length === 1 ? 'model' : 'models'}${roster.floor ? `, floor ${roster.floor}` : ''}, from your settings`);
  for (const name of ['AEP_DISK_FLOOR', 'AEP_DISK_WARN']) if (env[name]) overrides.push(`${name}=${env[name]}`);
  return {
    path: home,
    from: env.AEP_HOME ? 'AEP_HOME' : 'default',
    profile: fs.existsSync(homeSettings(home)),
    references,
    overrides,
  };
}

/** The line status prints about the home. */
export function homeLine(report) {
  const why = report.from === 'AEP_HOME' ? 'set by AEP_HOME' : 'the default; AEP_HOME moves it';
  const holds = `${report.profile ? 'your settings' : 'no settings'} and ${report.references} ${report.references === 1 ? 'reference' : 'references'}`;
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

/**
 * What AEP now carries, by the wording that gives it away, and where it lives
 * now. A pointer to `~/.aep/` is not here: in a runtime with no session hook it
 * is the one line that leads an agent to the human's preferences.
 */
export const CARRIED = [
  { pattern: /\/aep:(?:install|manage)\b|\.claude\/tenure\.md/i, now: 'which layout a repository has and what to offer: the session hook, in every repository' },
  { pattern: /sub-?agents?\b[^\n]*\b(?:opus|sonnet|haiku|fable)\b|model: "?(?:opus|sonnet|haiku|fable)\b/i, now: 'the model agents run on: the model roster (models:) in ~/.aep/settings.md' },
  { pattern: /outranks? this file|own instructions outrank/i, now: 'which instructions win: the protocol\'s Memory section' },
  { pattern: /plugin marketplace update aep|plugin update aep@/i, now: 'shipping a change to AEP: AEP\'s own AGENTS.md' },
];

/**
 * The paragraphs and list items of a global instructions file that may repeat what
 * AEP now carries, each with its line range and the heading it stands under.
 * In a code fence each line counts by itself. A match is a hint and never a
 * licence to cut: a line that names a command may be the human's own rule about
 * it, so only they say what goes.
 */
export function carriedLines(text) {
  const lines = String(text ?? '').split(/\r?\n/);
  const parts = [];
  let heading = null;
  let fence = null;
  let open = null;
  lines.forEach((line, index) => {
    const mark = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (mark && (!fence || (mark[0] === fence[0] && mark.length >= fence.length))) {
      fence = fence ? null : mark;
      open = null;
    } else if (fence) {
      if (line.trim()) parts.push({ from: index, to: index, heading });
    } else if (/^#{1,6}\s/.test(line)) {
      heading = line.replace(/^#+\s+/, '').trim();
      open = null;
    } else if (!line.trim()) {
      open = null;
    } else if (open && !/^\s*(?:[-*+]|\d+[.)])\s/.test(line)) {
      open.to = index;
    } else {
      open = { from: index, to: index, heading };
      parts.push(open);
    }
  });
  return parts.flatMap((part) => {
    const body = lines.slice(part.from, part.to + 1).join(' ').replace(/\s+/g, ' ').trim();
    const now = CARRIED.filter((rule) => rule.pattern.test(body)).map((rule) => rule.now);
    if (!now.length) return [];
    return [{ lines: part.from === part.to ? `${part.from + 1}` : `${part.from + 1}-${part.to + 1}`, heading: part.heading, now }];
  });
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
 * Directories retired as per-clone state, and what AEP itself wrote in each. An
 * upgrade deletes those files. Anything else is somebody's, and git never had it,
 * so it is brought into this release's structure whole (`carry.mjs`). A check only
 * warns: another clone pulling a 5.0 `.gitignore` keeps its old copy until it upgrades.
 */
export const RETIRED_PER_CLONE = { position: ['marker.json'] };

/**
 * What stands in a folder a release retired and is not AEP's own, as paths from
 * `root`, a `.aep/`: `position/`'s, and in the folders whose pages moved.
 */
export function leftInRetired(root, dirs = [...Object.keys(RETIRED_PER_CLONE), ...FORBIDDEN_DIRS]) {
  return dirs.filter((dir) => fs.existsSync(path.join(root, dir)) && !isLink(path.join(root, dir))).flatMap((dir) => walk(path.join(root, dir)))
    .map((file) => toPosix(root, file))
    .filter((rel) => !Object.hasOwn(RETIRED, rel) && !RETIRED_PER_CLONE[rel.split('/')[0]]?.includes(rel.split('/').slice(1).join('/'))).sort();
}

/** Whether `file` is a link or a junction itself, wherever it leads. */
export function isLink(file) {
  try {
    return fs.lstatSync(file).isSymbolicLink();
  } catch {
    return false;
  }
}

/** The links in the folders a release retired, and such a folder that is one, which `walk` passes over: what one points at is somebody's, so it is named and never moved. */
export function linksInRetired(root, dirs = [...Object.keys(RETIRED_PER_CLONE), ...FORBIDDEN_DIRS]) {
  const found = [];
  const visit = (rel) => {
    let entries;
    try {
      entries = fs.readdirSync(path.join(root, rel), { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.isDirectory()) visit(`${rel}/${entry.name}`);
      else if (!entry.isFile()) found.push(`${rel}/${entry.name}`);
    }
  };
  for (const dir of dirs) {
    if (isLink(path.join(root, dir))) found.push(dir);
    else visit(dir);
  }
  return found.sort();
}

/** The line on top of a page brought in from an older release's folder, until somebody has fit it to its template. */
export const carriedLine = (from, template) => `<!-- An older AEP kept this in \`${from}\`. Fit it to ${template}: keep what it says and why, check it against the code, then delete this line. -->`;
const CARRIED_LINE = /^<!-- An older AEP kept this in `([^`]+)`\. Fit it to (\S+):/m;

/** Where a page still waiting to be fit came from, as `{ from, template }`, or null. */
export function carriedFrom(body) {
  const found = CARRIED_LINE.exec(outsideFences(body));
  return found ? { from: found[1], template: found[2] } : null;
}

/** The sections of 4.x's templates that this release's have none of. */
const OLD_SECTIONS = {
  contexts: { few: 1, names: ['What this area is'] },
  references: { few: 3, names: ['Purpose', 'Prerequisites', 'Commands', 'Expected output', 'Verification', 'Failure handling', 'Never run'] },
};

/**
 * What of a page the repository wrote still has the shape of an older release's
 * template, as a few words, or null: its title, its sections, the frontmatter.
 * What the page asks for or says is never judged here.
 */
export function olderShape(relative, { fields = {}, body = '' }) {
  const top = topDirOf(relative);
  if (!['contexts', 'rules', 'references'].includes(top)) return null;
  const prose = outsideFences(body);
  const title = /^# (?:Rule|Context|Reference) (?:\u2014|\u2013|-) \S.*$/m.exec(prose)?.[0];
  const old = OLD_SECTIONS[top];
  const sections = (old?.names ?? []).filter((name) => new RegExp(`^## ${name}\\s*$`, 'm').test(prose));
  const retired = RETIRED_FIELDS.filter((field) => fields[field] !== undefined);
  return [
    title ? `the title "${title}"` : null,
    sections.length >= (old?.few ?? 1) ? `the section${sections.length > 1 ? 's' : ''} ${sections.join(', ')}` : null,
    retired.length ? `the field${retired.length > 1 ? 's' : ''} ${retired.join(', ')}` : null,
  ].filter(Boolean).join(', ') || null;
}

/**
 * Where an artifact needs no `use-when`.
 *
 * Every Markdown artifact under `.aep/` carries one, because selection depends
 * on it, except the derived index, the settings, which always apply, and what an effort or a vision holds: those are
 * found by their directory, not by a trigger.
 */
export function useWhenRequired(relative) {
  if (relative === 'index.md' || relative === SETTINGS_FILE) return false;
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
  // A top-level key over indented `key: value` lines is a map, as the
  // profile's `default:` block is written.
  let topMap = null;
  let topIndent = null;
  let topSub = null;
  let topSubIndent = null;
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
    const inTop = topMap ? SUB_PAIR.exec(line) : null;
    if (inTop) {
      // One level of nesting, as `floor:` over indented `tier:` and `level:`;
      // anything deeper, or under a key that has a value, is an error.
      const indent = line.length - line.trimStart().length;
      topIndent ??= indent;
      if (indent > topIndent) {
        topSubIndent ??= indent;
        if (topSub && indent === topSubIndent) {
          const blank = stripComment(inTop[2] ?? '').trim() === '';
          const next = lines.slice(i + 1).find((ahead) => ahead.trim() !== '' && !ahead.trimStart().startsWith('#')) ?? '';
          if (blank && next.length - next.trimStart().length > indent) errors.push(`line ${i + 1}: ${JSON.stringify(line.trim())} opens a map deeper than this subset reads`);
          topSub[inTop[1]] = scalar(inTop[2]);
        } else errors.push(`line ${i + 1}: ${JSON.stringify(line.trim())} is indented under a key that already has a value, or deeper than this subset reads`);
        continue;
      }
      if (indent < topIndent) {
        errors.push(`line ${i + 1}: ${JSON.stringify(line.trim())} is indented less than the map it belongs to`);
        continue;
      }
      const empty = stripComment(inTop[2] ?? '').trim() === '';
      const next = lines.slice(i + 1).find((ahead) => ahead.trim() !== '' && !ahead.trimStart().startsWith('#')) ?? '';
      const deeper = empty && SUB_PAIR.test(next) && next.length - next.trimStart().length > indent;
      topSub = deeper ? (topMap[inTop[1]] = {}) : null;
      topSubIndent = null;
      if (!deeper) topMap[inTop[1]] = scalar(inTop[2]);
      continue;
    }
    topMap = null;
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
      const next = lines.slice(i + 1).find((ahead) => ahead.trim() !== '' && !ahead.trimStart().startsWith('#')) ?? '';
      if (SUB_PAIR.test(next) && !/^\s*-\s+/.test(next)) {
        pendingKey = null;
        fields[key] = {};
        topMap = fields[key];
        topIndent = null;
        topSub = null;
        continue;
      }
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
      : rest.startsWith('{') && rest.endsWith('}') ? parseInlineMap(rest) : unquote(rest);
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
  return parseArtifact(text);
}

/** The same, from text already read. */
export function parseArtifact(source) {
  const text = source.replace(/^\uFEFF/, '');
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
 * location; a runtime thread or session id; and a cap from the human's settings.
 */
const LOCAL_DATA = [
  /(^|[\s(`'"=])file:\/\/[^\s`'"),;]*/gi,
  // A person's own folder may have spaces in its name, `Users\Jane Doe\`: the words
  // up to a backslash, or capitalised ones up to a slash or where the phrase ends.
  // Other words after a bare home folder are the sentence's.
  /(^|[\s(`'"=:])(?:[A-Za-z]:|\/[a-z](?=\/))?[\\/](?:[Uu]sers|home)[\\/][^\s\\/`'"),;]+(?:(?: [^\s\\/:`'"),;]+){1,3}(?=\\)|(?: [A-Z][^\s\\/:`'"),;]*){1,3}(?=[\\/`'"),;]|$))[^\s`'"),;]*/gm,
  /(^|[\s(`'"=:])[A-Za-z]:[\\/][^\s`'"),;]*/g,
  /(^|[\s(`'"=:])\\\\[^\s`'"),;]+/g,
  /(^|[\s(`'"=:])~[\w.-]*[\\/][^\s`'"),;]*/g,
  // Any absolute POSIX path of two segments or more: /Users, /home, Git Bash's
  // /c/..., a container's /workspaces/... alike. Repository paths are relative.
  /(^|[\s(`'"=:])\/[^\s\/`'"),;]+\/[^\s`'"),;]*/g,
  /(^|[\s(`'"=])[^\s`'"(]*\.aep[\\/](?:scratch|worktrees)\b[^\s`'"),;]*/g,
  /(^|[^0-9a-f])[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?![0-9a-f])/gi,
  /(^|[\s(,;])(?:effort|level)-cap\b[^,;]*/gi,
  /(^|[\s(,;])cap:\s*\{[^}]*\}\s*,?\s*from (?:the profile|your settings)\b/gi,
  /(^|[\s(,;])(?:level floor|cap) [a-z]+, from (?:the profile|your settings)\b/gi,
  // A cap from the human's own file for the project, as status, route and the notice say it.
  /(^|[\s(,;])(?:the )?cap,? [a-z]+,? \(local\)/gi,
  /(^|[\s(,;])(?:capped at [a-z]+ \()?lowered by your own \S*settings\.local\.md\b\)?/gi,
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

// --- what a CLAUDE.md does ----------------------------------------------------------

/**
 * What imports nothing: a fence, a comment and a code span, whichever starts
 * first, so that one shown inside another is not read as its own. A fence may
 * open on a list item's or a quote's own line. A fence left open runs to the
 * end of the file, and so does a comment that starts a line; one inside a
 * paragraph ends with it. Code by indentation is not told apart, since a list
 * indents its text the same way.
 */
const END = '$(?![\\s\\S])';
const ITEM = '^[ \\t]*(?:(?:[-*+]|\\d{1,9}[.)]|>)[ \\t]*)*';
const NOT_PROSE = new RegExp([
  `${ITEM}(\`{3,})[^\`\\n]*$[\\s\\S]*?(?:^[ \\t>]*\\1\`*[ \\t]*\\r?$|${END})`,
  `${ITEM}(~{3,})[\\s\\S]*?(?:^[ \\t>]*\\2~*[ \\t]*\\r?$|${END})`,
  `^[ \\t]*<!--[\\s\\S]*?(?:-->|${END})`,
  '<!--(?:(?!\\n[ \\t]*\\r?\\n)[\\s\\S])*?-->',
  '(?<!`)(`+)(?!`)[^\\n]*?(?<!`)\\3(?!`)',
].join('|'), 'gm');

/** Whether Claude Code would load the canonical entry from `text`, a file in `from`. */
function importsCanonical(text, from) {
  const prose = text.replace(NOT_PROSE, '`');
  return [...prose.matchAll(/(?<!\S)@(\S+)/g)].some(([, target]) => path.posix.join(from, target) === CANONICAL_ENTRYPOINT);
}

/**
 * Whether `text` does nothing but send its reader to the canonical entry: the
 * paragraph AEP wrote before 5.7, or one line such as "Read `AGENTS.md`."
 * Deliberately narrow, since what matches is replaced: any other word is the
 * repository's, a heading's included.
 */
function onlyPoints(text) {
  const words = text
    .replace(/^\uFEFF?\s*#+ (?:Start here|CLAUDE(?:\.md)?|Claude Code)[ \t]*$/im, '')
    .replace(/\[(`?)AGENTS\.md\1\]\((?:\.\/)?AGENTS\.md\)/g, 'AGENTS.md')
    .replace(/[`*\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return words === '' || /^(?:Read|See) (?:\.\/)?AGENTS\.md(?: first)?(?: in this directory)?\.?(?: It is this repository's entrypoint, and it is not specific to any one runtime\.)?$/i.test(words);
}

/**
 * What a `CLAUDE.md` calls for, so that Claude Code loads the canonical entry
 * itself: it expands an `@path` line at session start, where a sentence asking
 * the agent to read the file costs a step and can be skipped. The syntax is
 * Claude Code's alone. `from` is the file's folder, since an import resolves
 * from the file that holds it.
 *
 *   imported    nothing to do
 *   replaced    the file held only a pointer, or nothing
 *   added       the repository's own text, under `grant`: `full`, or `adapter`
 *               where the file does not mention the canonical entry. `append`
 *               is all that is written, so every byte before it stays
 *   ungranted   the repository's own text, and no grant that covers it
 *   open        a fence or a comment is never closed, so a line at the end
 *               would be part of it
 *
 * `sibling` says another `AGENTS.md` sits beside the file, so a sentence
 * naming it may mean that one.
 */
export function importEntry(text, { from = '.', grant = 'none', sibling = false } = {}) {
  if (importsCanonical(text, from)) return { state: 'imported' };
  const line = `@${path.posix.relative(from, CANONICAL_ENTRYPOINT)}`;
  if (onlyPoints(text) && !(sibling && text.trim())) return { state: 'replaced', text: `${line}\n` };
  if (grant !== 'full' && !(grant === 'adapter' && !text.includes(CANONICAL_ENTRYPOINT))) return { state: 'ungranted' };
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const blank = /\n\r?\n$/.test(text) ? '' : text.endsWith('\n') ? eol : eol + eol;
  const append = `${blank}${line}${eol}`;
  return importsCanonical(text + append, from) ? { state: 'added', append } : { state: 'open' };
}
