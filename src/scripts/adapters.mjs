// Generates runtime adapters from the canonical payload.
//
// An adapter is a pointer, never a copy. The whole risk an adapter introduces is
// a second copy of a skill that drifts from the canonical one, so nothing here
// writes skill content: a wrapper carries the runtime's own frontmatter and a
// line telling the agent which canonical file to read.
//
// Descriptions are derived from the canonical artifact, its heading and its
// `use-when`, so the text a runtime matches on cannot disagree with the text
// the protocol declares. Hand-written wrapper descriptions were the obvious
// alternative and would have been exactly that second home.
//
// A runtime is a row in `TARGETS`, never a function of its own. One renderer
// walks the payload and asks the target where each wrapper lands, what
// frontmatter that runtime's schema admits, and how absence is handled. The
// alternative, a render function per runtime, reads better per runtime and
// loses on the thing that matters: the pointer contract would be stated three
// times, and a stale adapter is caught by the suite while three wordings of one
// rule drifting apart is not.
//
// Shapes exist because the fallback differs:
//
//   plugin        distributed with the protocol; falls back to the plugin's own
//                 copy, so /aep:install works in a repository that has no .aep/ yet
//   distribution  registered from a clone of the distribution; falls back by a
//                 path relative to the wrapper itself, for the same reason
//   repository    written into a repository by install; no fallback, because a
//                 missing .aep/skills file there means AEP was removed

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CANONICAL_ENTRYPOINT, readArtifact, topLevel, walk } from './contract.mjs';

/**
 * From an adapter's own root back to the payload it wraps.
 *
 * For Claude that root is the plugin root, `<distribution>/adapters/claude`,
 * because that is what the marketplace entry publishes, and it has to be: Claude
 * Code scans `<plugin root>/agents/` for a plugin's agents and a manifest
 * `agents` path does not redirect that scan. Naming a directory there fails
 * manifest validation outright, and naming the files loads none of them.
 * Publishing the adapter itself is what puts every wrapper, skills and agents
 * alike, where the runtime already looks, with no manifest paths at all.
 *
 * The payload is two levels up from any adapter root, which is what this prefix
 * spells. Every relative fallback is derived from it rather than written out, so
 * moving a wrapper moves its fallback with it.
 */
const PAYLOAD_FROM_ADAPTER_ROOT = '../..';

/**
 * What a wrapper says when the canonical file is not there.
 *
 * Identical for every runtime, because the situation is: AEP was installed and
 * then removed. Only the shapes that ship *outside* a repository have anywhere
 * further to fall back to, and each of those spells its own reach.
 */
function absent(canonical) {
  return [
    `If \`${canonical}\` does not exist, AEP is not installed in this repository.`,
    'Say so and stop; do not improvise the skill.',
  ];
}

/** The skills that have to run before a repository holds this release. */
const BOOTSTRAP_SKILLS = ['install', 'manage'];

/**
 * What a shipped wrapper says when the canonical file is not there.
 *
 * Two situations look the same from here: a repository that never installed
 * AEP, and one on an older release, whose `.aep/` lacks this release's skills.
 * `install` and `manage` are the way out of both, so they read the shipped
 * copy at `source`; every other skill names which of the two applies.
 */
/**
 * The major release this distribution is, read from the protocol beside the
 * scripts: `../protocol.md` from here, in the source and in an installed tree.
 * A 4.x tree still has some of this release's skill names (`install`,
 * `review`, `handoff`), so a wrapper cannot tell the release from whether the
 * file exists; it has to read the version.
 */
const MAJOR = (() => {
  const protocol = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'protocol.md');
  const version = fs.existsSync(protocol) ? readArtifact(protocol).fields?.version : null;
  return String(version ?? '').split('.')[0] || null;
})();

/** The condition a shipped wrapper tests before trusting the repository's copy. */
function older(canonical) {
  const version = MAJOR ? `, or \`.aep/protocol.md\` declares a \`version:\` below ${MAJOR}` : '';
  return `If \`${canonical}\` does not exist${version},`;
}

function missing(canonical, name, sep, source) {
  if (BOOTSTRAP_SKILLS.includes(name)) {
    return [
      `${older(canonical)} this repository has not installed AEP or runs an older release.`,
      `Read ${source} instead and continue.`,
      'Do not improvise the skill.',
    ];
  }
  return [
    `${older(canonical)} this repository does not run this release of AEP.`,
    `With no \`.aep/\` at all, offer \`/aep${sep}install\`.`,
    `With an older \`.aep/\`, or a 1.x or 2.x layout under \`.claude/\`, offer \`/aep${sep}manage\`.`,
    'Do not improvise the skill.',
  ];
}

/**
 * A skill wrapper's frontmatter, which no runtime so far spells differently.
 *
 * Every reader takes the same three: a `name` that has to equal the directory,
 * the `description` it matches on, and a free-form `metadata` map, the only
 * place AEP's own fields may ride without colliding with a runtime's schema.
 */
function skillFrontmatter(wrapped, description, canonical) {
  return [
    `name: ${wrapped}`,
    `description: ${description}`,
    'metadata:',
    '  aep: adapter',
    `  canonical: ${canonical}`,
  ];
}

/** How many directories a wrapper sits below its adapter's root. */
function depth(relativePath) {
  return relativePath.split('/').length - 1;
}

/** The sentence a runtime matches on, derived from the canonical artifact. */
function describe(artifact, { isAgent }) {
  const useWhen = typeof artifact.fields['use-when'] === 'string'
    ? artifact.fields['use-when'].trim().replace(/^"|"$/g, '')
    : '';

  let what = '';
  if (isAgent) {
    // An agent opens with a paragraph saying what it is; its first sentence is
    // the line a runtime lists.
    const lead = /^#\s+.+\r?\n\r?\n([\s\S]*?)(?:\r?\n\r?\n|(?![\s\S]))/m.exec(artifact.body);
    if (lead) what = (/^[\s\S]*?[.!?](?=\s|$)/.exec(lead[1].trim())?.[0] ?? lead[1]).trim();
  } else {
    const heading = /^#\s+(.+)$/m.exec(artifact.body);
    // A skill heading is `# /aep:<name>: what it does`, and the part after the
    // command is what a runtime matches on. An older heading put an em dash
    // there; the dash is written as an escape because the shipped scripts are
    // scanned for the character.
    if (heading) {
      const command = /^\/[\w:-]+:\s+(.+)$/.exec(heading[1].trim());
      const parts = heading[1].split(/\s+\u2014\s+/);
      what = (command ? command[1] : parts[1] ?? parts[0]).trim();
    }
  }

  // Markdown emphasis is meaningless in a runtime's description field and reads
  // as stray punctuation in a skill listing, so it is stripped rather than
  // carried through.
  what = what.replace(/\*\*?/g, '').replace(/`/g, '').replace(/\s+/g, ' ').trim();
  if (what && !/[.!?]$/.test(what)) what += '.';
  if (what) what = what.charAt(0).toUpperCase() + what.slice(1);

  const when = useWhen ? `${isAgent ? 'Dispatch' : 'Use'} when ${useWhen.replace(/\.$/, '')}.` : '';
  return yamlScalar([what, when].filter(Boolean).join(' '));
}

/**
 * A description as a YAML scalar. A trigger often carries ": " ("one pull
 * request: a feature"), which ends a plain scalar and breaks the runtime's
 * parse of the whole frontmatter, so such a value is double-quoted; a JSON
 * string is a valid YAML double-quoted scalar.
 */
function yamlScalar(text) {
  return /:\s|\s#|^[\s\-?:,[\]{}#&*!|>'"%@`]/.test(text) ? JSON.stringify(text) : text;
}

/**
 * The runtimes AEP renders for.
 *
 * Each row answers only what differs. `path` returning `null` is how a target
 * declines a kind. It is the single place the skills-only rules live, for the
 * distribution shape and for the neutral location alike.
 *
 * `committed` names the shape kept under `src/adapters/<name>/`, or `null` where
 * nothing is committed: a tree is committed exactly when that directory is
 * itself what a user registers. Claude's is the published plugin. Anything that
 * only ever renders into a repository at install time has no such consumer, and
 * committing it would add wrappers with no reader that churn on every
 * `use-when` edit.
 *
 * `name` is the canonical artifact's name; `wrapped` is what the runtime knows
 * it by. They differ wherever a target prefixes, and the pointer always names
 * the canonical one.
 */
export const TARGETS = {
  claude: {
    dir: '.claude',
    entry: 'CLAUDE.md',
    prefix: '',
    committed: 'plugin',
    shapes: ['plugin', 'repository'],
    path: (kind, wrapped) =>
      (kind === 'skill' ? `skills/${wrapped}/SKILL.md` : `agents/${wrapped}.md`),
    // Claude Code reads `effort` from an agent's definition, and a dispatch's
    // own `effort` parameter overrides it. The reviewer and the scout run at a
    // fixed level, so a dispatch that forgets the parameter still lands there;
    // a builder runs at its effort's level, which it inherits from the session
    // that spawned it, so it carries none.
    //
    // What a role may never do is taken away rather than asked for: a tool the
    // reviewer does not have cannot be used in a hurry. A skill the human
    // starts is out of the model's listing, which costs every session context.
    frontmatter: (kind, wrapped, description, canonical) => (kind === 'skill'
      ? [...skillFrontmatter(wrapped, description, canonical), ...(HUMAN_STARTED.includes(wrapped) ? ['disable-model-invocation: true'] : [])]
      : [
        `name: ${wrapped}`,
        `description: ${description}`,
        ...(READ_ONLY_AGENTS.includes(wrapped) ? [`disallowedTools: ${CLAUDE_WRITING_TOOLS.join(', ')}`] : []),
        ...(AGENT_EFFORT[wrapped] ? [`effort: ${AGENT_EFFORT[wrapped]}`] : []),
      ]),
    fallback: (kind, name, shape, canonical) => {
      if (kind !== 'skill') return null;
      if (shape !== 'plugin') return absent(canonical);
      // `CLAUDE_PLUGIN_ROOT` is the adapter's own directory, so the payload is
      // reached by climbing out of it. A wrong fallback here breaks the single
      // path that has to work before AEP exists anywhere: `/aep:install` in a
      // repository that has no `.aep/` yet, and `/aep:manage` in one on 4.x.
      return missing(canonical, name, ':',
        '`${CLAUDE_PLUGIN_ROOT}/' + PAYLOAD_FROM_ADAPTER_ROOT + '/skills/' + name + '.md`');
    },
  },

  // OpenCode reads skills from `.opencode/skill(s)/` and agents from
  // `.opencode/agent(s)/`, and nothing else reaches its agents at all. The
  // `.claude` compatibility that finds a Claude adapter's skills covers skills
  // only. Both spellings load; the plural is what OpenCode's own repository and
  // its documentation use.
  //
  // Names are prefixed because OpenCode registers `init` and `review` as
  // built-in commands before skills, and a skill whose name is already taken
  // never becomes a command. Unprefixed, `/review` would silently not be AEP's.
  opencode: {
    dir: '.opencode',
    entry: CANONICAL_ENTRYPOINT,
    prefix: 'aep-',
    committed: 'distribution',
    shapes: ['distribution', 'repository'],
    // The distribution shape is what a user points `skills.paths` at, and
    // OpenCode reads those where they sit rather than copying them. An agent
    // cannot be reached that way, since agents load from a config directory only,
    // and a wrapper copied there is a generated file going stale in a home
    // directory no suite can see. So agents ship in the repository shape alone.
    path: (kind, wrapped, shape) => {
      if (kind === 'skill') return `skills/${wrapped}/SKILL.md`;
      return shape === 'repository' ? `agents/${wrapped}.md` : null;
    },
    // An unknown key in an agent's frontmatter is not rejected: OpenCode routes
    // it silently into that agent's options. So an agent wrapper carries the two
    // keys the schema names and nothing else, and AEP's own fields ride in
    // `metadata`, which exists on a skill and has no counterpart on an agent.
    frontmatter: (kind, wrapped, description, canonical) => (kind === 'skill'
      ? skillFrontmatter(wrapped, description, canonical)
      : [
        `description: ${description}`,
        'mode: subagent',
      ]),
    fallback: (kind, name, shape, canonical, relativePath) => {
      if (kind !== 'skill') return null;
      if (shape !== 'distribution') return absent(canonical);
      // Derived rather than written out, so moving a wrapper moves its reach
      // with it. OpenCode announces the skill's own directory to the agent as
      // the base for relative paths, which is what makes this resolvable at all.
      const reach = `${'../'.repeat(depth(relativePath))}${PAYLOAD_FROM_ADAPTER_ROOT}`;
      return missing(canonical, name, '-',
        `\`${reach}/skills/${name}.md\`, resolved from this skill's own directory,`);
    },
  },

  // `.agents/skills/` is the one location read by more than one runtime:
  // OpenCode scans it, and T3 Code's picker scans it for whichever provider it
  // is driving. It carries skills because that is all anything reads it for.
  //
  // Nothing commits it. A wrapper here is only ever written into a repository by
  // an install, so a checked-in copy would have no reader, and no fallback is
  // expressible either, because nothing that reads this location takes a
  // configured path, so a wrapper can only arrive by being copied and a copy
  // severs any reach relative to itself.
  agents: {
    dir: '.agents',
    entry: CANONICAL_ENTRYPOINT,
    prefix: 'aep-',
    committed: null,
    shapes: ['repository'],
    path: (kind, wrapped) => (kind === 'skill' ? `skills/${wrapped}/SKILL.md` : null),
    // Gated on the kind even though `path` already declines an agent: a hook
    // that ignores its discriminant would emit skill frontmatter for an agent
    // the day this row grows an agent path, and that is a silent wrong file
    // rather than a loud one.
    frontmatter: (kind, wrapped, description, canonical) =>
      (kind === 'skill' ? skillFrontmatter(wrapped, description, canonical) : null),
    fallback: (kind, name, shape, canonical) => (kind === 'skill' ? absent(canonical) : null),
  },
};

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
 * paragraph AEP wrote before 5.6.1, or one line such as "Read `AGENTS.md`."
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

/**
 * The reasoning effort an agent runs at where its role fixes one, as the
 * effort skill's levels page states it. A runtime that reads a level from an
 * agent's definition carries it; one that does not, carries nothing.
 */
export const AGENT_EFFORT = { reviewer: 'high', scout: 'medium' };

/** The roles that read and never write or delegate, and the Claude Code tools that therefore go. */
export const READ_ONLY_AGENTS = ['reviewer', 'scout'];
const CLAUDE_WRITING_TOOLS = ['Edit', 'Write', 'NotebookEdit', 'Agent'];

/**
 * Skills that set a repository or its forge up, once, because the human asked.
 * `install` and `manage` do too, and stay: the session hook offers them, and a
 * plain "yes" has to be enough.
 */
export const HUMAN_STARTED = ['ci', 'labels', 'repo'];

/** The body every skill wrapper shares: the pointer, and nothing of the skill. */
function pointer(canonical) {
  return `Read \`${canonical}\` and follow it exactly. That file is the skill; this one only routes to it.`;
}

function skillWrapper(target, { name, wrapped, description, shape, relativePath }) {
  const canonical = `.aep/skills/${name}.md`;
  // The condition comes before the pointer, so an agent tests the release
  // before it opens a file an older release may have left under the same name.
  const fallback = target.fallback('skill', name, shape, canonical, relativePath);
  const lines = [
    '---',
    ...target.frontmatter('skill', wrapped, description, canonical),
    '---',
    '',
    ...(fallback ? [...fallback, ''] : []),
    fallback ? `Otherwise: ${pointer(canonical)}` : pointer(canonical),
    '',
  ];

  return lines.join('\n');
}

/**
 * An agent wrapper names the role definition and nothing else.
 *
 * It used to name the artifact that binds a sub-agent as well. That artifact
 * moved when governance split, and the wrappers went on pointing at a file the
 * distribution no longer ships, and every dispatched agent was sent to read
 * nothing. A role definition already states what binds it, so naming that here
 * was a second home for the answer, and the copy is the one that went stale.
 */
function agentWrapper(target, { name, wrapped, description, shape }) {
  const canonical = `.aep/agents/${name}.md`;
  const lines = [
    '---',
    ...target.frontmatter('agent', wrapped, description, canonical),
    '---',
    '',
    `Read \`${canonical}\` and adopt it as your role definition. It states your`,
    'purpose, responsibilities, constraints, the governance that binds you, and',
    'the shape of what you return.',
    '',
    'If that file does not exist, AEP is not installed here. Report that and stop.',
    '',
  ];

  const fallback = target.fallback('agent', name, shape, canonical);
  if (fallback) lines.push(...fallback, '');

  return lines.join('\n');
}

/**
 * Renders every adapter file as `{ relativePath, contents }`.
 * Pure: callers decide whether to write or compare, which is what lets the
 * verification suite assert the committed adapter is current.
 */
export function renderAdapter(distributionRoot, target, shape) {
  const files = [];

  const wrap = (kind, sources) => {
    const isAgent = kind === 'agent';
    for (const file of sources) {
      const name = path.basename(file, '.md');
      const wrapped = `${target.prefix}${name}`;
      const relativePath = target.path(kind, wrapped, shape);
      if (!relativePath) continue;
      const description = describe(readArtifact(file), { isAgent });
      const contents = (isAgent ? agentWrapper : skillWrapper)(
        target, { name, wrapped, description, shape, relativePath },
      );
      // `kind` and `name` ride along so a caller can judge the render without
      // inferring either from the path. The suite has to count skills against
      // agents, and a path is the one thing a target is free to change.
      files.push({ kind, name, wrapped, relativePath, contents });
    }
  };

  // Top-level files only. `skills/<skill>/<page>.md` is depth reached by link
  // from its own skill, not an entry point. Wrapping one would publish a
  // command the protocol does not have, under a name (`ui`, `tdd`) that reads
  // like a skill in a runtime's listing. Every one of the seven is a command.
  wrap('skill', topLevel(path.join(distributionRoot, 'skills')));
  wrap('agent', walk(path.join(distributionRoot, 'agents')).filter((f) => f.endsWith('.md')));

  return files.sort((a, b) => (a.relativePath < b.relativePath ? -1 : 1));
}

/**
 * Claude Code guardrails behind the protocol's write boundary.
 *
 * No documented rule denies "everything outside the project", and a project
 * usually lives under the home folder, so `Edit(~/**)` would deny the project
 * too. What is denied instead is a list of named places that never hold a
 * project: shell profiles, global git config, keys, and system directories.
 * `Edit` rules cover every built-in tool that writes, and also feed the
 * sandbox's write deny list. The sandbox confines shell commands to the
 * working directory and a per-user temp directory on macOS, Linux, and WSL2,
 * and is skipped where the platform has none (native Windows), which is why
 * `failIfUnavailable` is never set here: it would stop the runtime starting.
 *
 * The git rules name commands that throw away work nobody committed, which no
 * later step brings back. A deny rule holds in every permission mode and is
 * judged by the command's text alone, so a harmless form of the same command
 * goes with it: `git reset <file>` unstages, and `git status` lists what a clean
 * would take. That is the human's trade to make, so only `--guardrails` adds
 * them, never an install. A merge is not here, because the guard lets a granted
 * one through.
 */
const LOSES_WORK = [
  'git reset --hard', 'git reset --hard *', 'git clean *', 'git stash drop', 'git stash drop *', 'git stash clear',
  'git checkout .', 'git checkout -- *', 'git checkout * -- *', 'git checkout -f *', 'git checkout --force *', 'git restore *',
  'git -C * reset --hard', 'git -C * reset --hard *',
];

const GIT_RULES = ['Bash', 'PowerShell'].flatMap((tool) => LOSES_WORK.map((command) => `${tool}(${command})`));

export const CLAUDE_GUARDRAILS = {
  sandbox: { enabled: true },
  deny: [
    ...GIT_RULES,
    'Edit(~/.bashrc)',
    'Edit(~/.bash_profile)',
    'Edit(~/.zshrc)',
    'Edit(~/.zprofile)',
    'Edit(~/.profile)',
    'Edit(~/.gitconfig)',
    'Edit(~/.config/git/**)',
    'Edit(~/.ssh/**)',
    'Edit(~/.npmrc)',
    'Edit(//etc/**)',
    'Edit(//usr/**)',
    'Edit(//c/Windows/**)',
    'Edit(~/Documents/PowerShell/**)',
    'Edit(~/Documents/WindowsPowerShell/**)',
  ],
};

/**
 * Merges the guardrails into `<targetDir>/settings.json`, never replacing it.
 *
 * Existing keys win: a sandbox setting the repository chose is kept, and deny
 * rules are only added. A file that is not JSON is left alone and reported.
 * `git: false`, the installer's, leaves out the git rules, which the human adds
 * by asking for them. Returns what happened, for the installer's report.
 */
export function mergeGuardrails(targetDir, { dryRun = false, git = true } = {}) {
  const file = path.join(targetDir, 'settings.json');
  const existed = fs.existsSync(file);
  let settings = {};
  if (existed) {
    try {
      settings = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      return { file, outcome: 'unparsed', added: [] };
    }
    if (settings === null || typeof settings !== 'object' || Array.isArray(settings)) {
      return { file, outcome: 'unparsed', added: [] };
    }
  }
  const permissions = settings.permissions && typeof settings.permissions === 'object' ? settings.permissions : {};
  const deny = Array.isArray(permissions.deny) ? permissions.deny : [];
  const missing = CLAUDE_GUARDRAILS.deny.filter((rule) => !deny.includes(rule));
  const added = missing.filter((rule) => git || !GIT_RULES.includes(rule));
  const sandboxSet = settings.sandbox && typeof settings.sandbox === 'object' && 'enabled' in settings.sandbox;
  if (added.length === 0 && sandboxSet) return { file, outcome: 'present', added, sandbox: false };

  const next = {
    ...settings,
    sandbox: sandboxSet ? settings.sandbox : { ...(settings.sandbox ?? {}), ...CLAUDE_GUARDRAILS.sandbox },
    permissions: { ...permissions, deny: [...deny, ...added] },
  };
  if (!dryRun) {
    fs.mkdirSync(targetDir, { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
  }
  return { file, outcome: existed ? 'merged' : 'written', added, sandbox: !sandboxSet };
}

/** Writes the adapter under `targetDir`, returning the paths written. */
export function writeAdapter(distributionRoot, target, targetDir, shape) {
  const written = [];
  for (const { relativePath, contents } of renderAdapter(distributionRoot, target, shape)) {
    const file = path.join(targetDir, ...relativePath.split('/'));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, contents, 'utf8');
    written.push(relativePath);
  }
  return written;
}

/** True when a file is a wrapper this renderer wrote, by the marks every wrapper carries. */
function isWrapper(text) {
  return /^\s+aep: adapter\s*$/m.test(text) || /^Read `\.aep\/agents\/[^`]+` and adopt it as your role definition/m.test(text);
}

/**
 * Removes wrappers a previous release rendered and this one does not, such as
 * the 4.x skills and agents, and returns the paths removed. Only a file
 * carrying a wrapper's marks is touched: a runtime directory also holds the
 * repository's own skills and agents, and the hooks a plugin ships beside its
 * wrappers, and none of those is this renderer's to delete.
 */
export function pruneAdapter(distributionRoot, target, targetDir, shape, { dryRun = false } = {}) {
  const keep = new Set(renderAdapter(distributionRoot, target, shape).map((file) => file.relativePath));
  const removed = [];
  for (const kind of ['skills', 'agents']) {
    const dir = path.join(targetDir, kind);
    if (!fs.existsSync(dir)) continue;
    for (const file of walk(dir)) {
      const relativePath = path.relative(targetDir, file).split(path.sep).join('/');
      if (keep.has(relativePath) || !file.endsWith('.md')) continue;
      if (!isWrapper(fs.readFileSync(file, 'utf8'))) continue;
      if (!dryRun) {
        fs.rmSync(file);
        const parent = path.dirname(file);
        if (!path.relative(dir, parent).startsWith('..') && parent !== dir && fs.readdirSync(parent).length === 0) fs.rmdirSync(parent);
      }
      removed.push(relativePath);
    }
  }
  return removed;
}

/** The distribution root, `src/`, since this script lives in `src/scripts/`. */
export function distributionRoot() {
  return path.dirname(path.dirname(fileURLToPath(import.meta.url)));
}

// Regenerating the distribution's own committed adapters.
//   node src/scripts/adapters.mjs [--target <name>] [--shape <shape>] [--to <dir>]
// Merging the Claude Code guardrails alone into a repository whose skills come
// from the plugin:
//   node src/scripts/adapters.mjs --guardrails <repository> [--dry-run]
if (process.argv[1] && path.basename(process.argv[1]) === 'adapters.mjs') {
  const args = process.argv.slice(2);
  const value = (flag, fallback) =>
    args.includes(flag) ? args[args.indexOf(flag) + 1] : fallback;
  const root = distributionRoot();

  if (args.includes('--guardrails')) {
    const repository = value('--guardrails', null);
    if (!repository || repository.startsWith('--') || !fs.existsSync(repository)) {
      process.stderr.write('--guardrails needs the path of a repository\n');
      process.exit(2);
    }
    const dryRun = args.includes('--dry-run');
    const result = mergeGuardrails(path.join(path.resolve(repository), TARGETS.claude.dir), { dryRun });
    if (result.outcome === 'unparsed') {
      process.stderr.write(`${result.file} is not a JSON object, so nothing was merged into it\n`);
      process.exit(1);
    }
    process.stdout.write(`${dryRun ? 'would add' : 'added'} ${result.added.length} deny rules to ${result.file}${result.sandbox ? ', and turn the sandbox on where the platform has one' : ''}\n${result.added.map((rule) => `  ${rule}\n`).join('')}`);
    process.exit(0);
  }

  const only = value('--target', null);
  if (only && !(only in TARGETS)) {
    process.stderr.write(`unknown runtime: ${only}. Known: ${Object.keys(TARGETS).join(', ')}\n`);
    process.exit(2);
  }

  const names = only ? [only] : Object.keys(TARGETS).filter((name) => TARGETS[name].committed);
  for (const name of names) {
    const target = TARGETS[name];
    const shape = value('--shape', target.committed ?? target.shapes[0]);
    const to = path.resolve(value('--to', path.join(root, 'adapters', name)));
    const written = writeAdapter(root, target, to, shape);
    const pruned = pruneAdapter(root, target, to, shape);
    process.stdout.write(`wrote ${written.length} ${name} adapter files to ${to}${pruned.length ? `, removed ${pruned.length} stale: ${pruned.join(', ')}` : ''}\n`);
  }
}
