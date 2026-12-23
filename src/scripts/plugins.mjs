// Builds the plugins AEP publishes, one per runtime, and everything around them.
//
// Each plugin is a folder under `src/adapters/` that works wherever it is
// copied: a runtime's cache holds the plugin and nothing beside it. So each one
// carries AEP itself, in `aep/`, which its `install` and `manage` skills read
// before a repository has an `.aep/`, along with the runtime's own manifest,
// its skills and agents as pointers, the hooks, an icon and the license.
//
// A plugin is a row in `PACKAGES`: what a runtime calls things and which files
// it reads. The skills and agents come from the same renderer that writes a
// repository's adapters (`adapters.mjs`), the hooks from `src/hooks/`, the
// version from `protocol.md`. The marketplaces at the repository's root and
// INSTALL.md are built from the same rows, so a runtime cannot be published
// and left out of the instructions. `look/` is the public style a page that an
// agent writes out links to (`look.mjs`): one file for each look there has been,
// and an older one stays, since pages already shown still use it.
//
// Nothing here is published by running it. These are the files a publish needs.
//
//   node src/scripts/plugins.mjs           write them, and remove what is stale
//   node src/scripts/plugins.mjs --check   exit 1 when a file is not what this writes

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain, readArtifact, topLevel, walk } from './contract.mjs';
import { AGENT_TOOLS, CLAUDE_WRITING_TOOLS, READ_ONLY_AGENTS, TARGETS, missing, renderAdapter, skillFrontmatter } from './adapters.mjs';
import { LOOK, LOOK_FILE } from './look.mjs';
import { GITIGNORE_SOURCE, PAYLOAD_DIRS, PAYLOAD_FILES, PLUGIN_SCRIPTS } from './payload.mjs';

const SRC = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const REPO = path.dirname(SRC);

const NAME = 'aep';
export const MARKETPLACE = 'aep-marketplace';
const OWNER = 'saud-alnasser/aep';
const URL = `https://github.com/${OWNER}`;
const AUTHOR = { name: 'SAUD ALNASSER' };
const SUMMARY = 'Take a vision to merged pull requests with agents, with the plan, the checks and the decisions kept as plain files in your repository.';
const MARKET_SAYS = 'Publishes the Agentic Engineering Protocol from the repository that builds it.';
const GUARD_SAYS = 'asks the human before merging, publishing, releasing, force-pushing, pushing the base branch or tags, and before writing outside the project; it refuses mapping a drive letter and making a worktree under .aep/worktrees/ that AEP did not make; it lets a merge the human granted through, and in an effort a vision runs unattended it refuses what it would ask; before a turn ends on an effort whose checks are all ticked, it runs the repository\'s own gate.';
const HOOKS_SAY = `AEP: orients each session, and ${GUARD_SAYS}`;
const PROMPTS_SAY = `${HOOKS_SAY.slice(0, -1)}; and beside a question it reminds the agent to draw an answer that teaches something.`;

/** The manifest every runtime's own one starts from. */
const manifest = (version) => ({
  name: NAME, displayName: 'AEP', version, description: SUMMARY, author: AUTHOR, homepage: URL, repository: URL, license: 'Apache-2.0',
  keywords: ['workflow', 'planning', 'code-review', 'pull-requests', 'agents'],
});

/**
 * The manifest of the open Agent Plugins standard, with a vendor's own part
 * under its reverse domain. It declares 1.0.0, because a client refuses a
 * version it does not know, and a later one adds only a display name.
 */
const standardManifest = (version, extensions) => {
  const { displayName, ...rest } = manifest(version);
  return { $schema: 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json', ...rest, extensions };
};

/** How long each hook may take, in seconds. The gate is the repository's own check, which takes as long as it takes. */
const TIMEOUT = { session: 45, prompt: 10, grants: 30, tool: 15, stop: 600 };

/** The tools a merge can arrive through, when a runtime reaches a forge by MCP. */
const MERGES = '(merge_pull_request|pull_request_merge|merge_merge_request)';

const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

/** One event of a runtime whose hooks are shaped as Claude Code's are. */
const group = (handlers, matcher) => ({ ...(matcher ? { matcher } : {}), hooks: handlers });

/** The tools with which Grok Build changes a file or starts an agent. */
export const GROK_WRITING_TOOLS = ['search_replace', 'hashline_edit', 'edit', 'write', 'apply_patch', 'Agent'];

/**
 * The plugins.
 *
 *   label      the runtime's name
 *   prefix     what a skill's name starts with, where the runtime does not put
 *              the plugin's name in front of it itself
 *   command    how a person types a skill's command, up to the skill's name
 *   copy       where this plugin's copy of AEP is, where the runtime fills in a
 *              path; null where a skill has to find it from its own folder
 *   skill      a skill's frontmatter
 *   agent      an agent's, or null where a plugin cannot carry agents
 *   agentPath  where an agent goes
 *   bridge     whether the hooks go through `bridge.mjs`
 *   prompts    whether a message can have a word put beside it, by `prompt.mjs`
 *   grants     whether a person's answer in a question's dialog reaches a hook, `grants.mjs`
 *   files      the manifest and the hooks, by path, for one release
 *   market     the marketplace file at the repository's root, or null
 *   install    what to run; `from` is the checkout or GitHub
 *   update     what to run after AEP moved on; a checkout is pulled first
 *   check      what lists the plugin once it is there
 *   orients    false where a session cannot be told anything as it starts
 *   notes      what a person has to know after installing
 */
export const PACKAGES = {
  claude: {
    label: 'Claude Code',
    prefix: '',
    command: '/aep:',
    copy: '${CLAUDE_PLUGIN_ROOT}/aep',
    skill: (...about) => TARGETS.claude.frontmatter('skill', ...about),
    agent: (...about) => TARGETS.claude.frontmatter('agent', ...about),
    agentPath: (wrapped) => `agents/${wrapped}.md`,
    bridge: false,
    prompts: true,
    grants: true,
    files: (version) => {
      const run = (script, timeout) => ({ type: 'command', command: 'node', args: [`\${CLAUDE_PLUGIN_ROOT}/hooks/${script}.mjs`], timeout });
      return {
        '.claude-plugin/plugin.json': json(manifest(version)),
        'hooks/hooks.json': json({
          description: PROMPTS_SAY,
          hooks: {
            SessionStart: [group([run('check-version', 15), run('session', 30)])],
            UserPromptSubmit: [group([run('prompt', TIMEOUT.prompt)])],
            PreToolUse: [
              group([run('guard', TIMEOUT.tool)], 'Bash|PowerShell|Monitor|Write|Edit|MultiEdit|NotebookEdit|Agent|Task|EnterWorktree|AskUserQuestion'),
              group([run('guard', TIMEOUT.tool)], '^mcp__.*pending_request$'),
              // A merge cannot be taken back, so a guard that crashed or ran out of time stops it.
              group([{ ...run('guard', TIMEOUT.tool), onFailure: 'block' }], `^mcp__.*${MERGES}$`),
            ],
            PostToolUse: [group([run('grants', TIMEOUT.grants)], 'AskUserQuestion')],
            PermissionDenied: [group([run('grants', TIMEOUT.prompt)])],
            Stop: [group([run('stop', TIMEOUT.stop)])],
          },
        }),
      };
    },
    market: {
      path: '.claude-plugin/marketplace.json',
      contents: (dir) => ({
        name: MARKETPLACE,
        description: MARKET_SAYS,
        owner: AUTHOR,
        plugins: [{ name: NAME, source: `./${dir}`, license: 'Apache-2.0', description: SUMMARY }],
      }),
    },
    install: (from) => [`claude plugin marketplace add ${from.repository}`, `claude plugin install ${NAME}@${MARKETPLACE}`],
    update: () => [`claude plugin marketplace update ${MARKETPLACE}`, `claude plugin update ${NAME}@${MARKETPLACE}`],
    check: 'claude plugin list',
    notes: [],
  },

  codex: {
    label: 'Codex',
    prefix: '',
    command: '$aep:',
    copy: null,
    skill: skillFrontmatter,
    agent: null,
    bridge: true,
    prompts: true,
    files: (version) => {
      const run = (event) => ({ type: 'command', command: `node "\${PLUGIN_ROOT}/hooks/bridge.mjs" codex ${event}`, timeout: TIMEOUT[event] });
      return {
        'plugin.json': json(standardManifest(version, {
          'com.openai': {
            hooks: './hooks/hooks.json',
            interface: {
              displayName: 'AEP',
              shortDescription: 'Vision to merged pull requests',
              longDescription: SUMMARY,
              developerName: AUTHOR.name,
              category: 'Developer Tools',
              capabilities: ['Interactive', 'Write'],
              websiteURL: URL,
              supportURL: `${URL}/issues`,
              defaultPrompt: ['Install AEP in this repository', 'Build this change as one effort', 'Where are things?'],
              brandColor: '#38BDF8',
              composerIcon: './assets/icon.png',
              logo: './assets/icon.png',
            },
          },
        })),
        'hooks/hooks.json': json({
          description: PROMPTS_SAY,
          hooks: {
            SessionStart: [group([run('session')], 'startup|resume|clear|compact')],
            UserPromptSubmit: [group([run('prompt')])],
            PreToolUse: [group([run('tool')], '^(Bash|apply_patch|Edit|Write)$'), group([run('tool')], `^mcp__.*${MERGES}$`)],
            Stop: [group([run('stop')])],
          },
        }),
      };
    },
    market: {
      path: '.agents/plugins/marketplace.json',
      contents: (dir) => ({
        name: MARKETPLACE,
        interface: { displayName: 'AEP' },
        plugins: [{
          name: NAME,
          source: { source: 'local', path: `./${dir}` },
          policy: { installation: 'AVAILABLE', authentication: 'ON_INSTALL' },
          category: 'Developer Tools',
        }],
      }),
    },
    install: (from) => [`codex plugin marketplace add ${from.repository}`, `codex plugin add ${NAME}@${MARKETPLACE}`],
    // Codex refreshes only a marketplace it cloned itself; a checkout is read where it is.
    update: (from) => [...(from.local ? [] : [`codex plugin marketplace upgrade ${MARKETPLACE}`]), `codex plugin add ${NAME}@${MARKETPLACE}`],
    check: 'codex plugin list',
    notes: [
      'Codex runs a plugin\'s hooks only once you trust them: open `/hooks` in a session and approve AEP\'s.',
      'A Codex hook cannot ask you a question, so what AEP would ask about it refuses, and the agent tells you what to run.',
      'A Codex plugin cannot carry agents. The skills name the role files in `.aep/agents/` instead.',
    ],
  },

  antigravity: {
    label: 'Antigravity',
    prefix: 'aep-',
    command: '/aep-',
    copy: null,
    skill: skillFrontmatter,
    agent: (wrapped, description) => [`name: ${wrapped}`, `description: ${description}`],
    agentPath: (wrapped) => `agents/${wrapped}.md`,
    bridge: true,
    files: (version) => {
      // The tools it documents, and the older names of the two that write.
      const tools = ['run_command', 'manage_task', 'write_file', 'edit_file', 'write_to_file', 'replace_file_content', 'multi_replace_file_content', 'call_mcp_tool', `.*${MERGES}`].join('|');
      const run = (event) => ({ type: 'command', command: `node ./hooks/bridge.mjs antigravity ${event}`, timeout: TIMEOUT[event] });
      return {
        'plugin.json': json({ $schema: 'https://antigravity.google/schemas/v1/plugin.json', ...manifest(version), logo: 'assets/icon.png' }),
        'hooks.json': json({
          [NAME]: {
            SessionStart: [run('session')],
            PreToolUse: [group([run('tool')], tools)],
            Stop: [run('stop')],
          },
        }),
      };
    },
    market: null,
    install: (from) => [...from.clone, `agy plugin install ${from.folder}`],
    update: (from) => [...from.pull, `agy plugin install ${from.folder}`],
    check: 'agy plugin list',
    notes: [],
  },

  grok: {
    label: 'Grok Build',
    prefix: '',
    command: '/aep:',
    copy: null,
    skill: skillFrontmatter,
    agent: (wrapped, description) => [
      `name: ${wrapped}`,
      `description: ${description}`,
      // Its own names: Grok Build knows Claude Code's in a matcher and in a list of allowed tools, and not in this one.
      ...(READ_ONLY_AGENTS.includes(wrapped) ? [`disallowedTools: ${GROK_WRITING_TOOLS.join(', ')}`] : []),
      ...(AGENT_TOOLS[wrapped] ? [`tools: ${AGENT_TOOLS[wrapped].join(', ')}`] : []),
    ],
    agentPath: (wrapped) => `agents/${wrapped}.md`,
    bridge: true,
    files: (version) => {
      const run = (event) => ({ type: 'command', command: `node "\${GROK_PLUGIN_ROOT}/hooks/bridge.mjs" grok ${event}`, timeout: TIMEOUT[event] });
      return {
        'plugin.json': json(manifest(version)),
        'hooks/hooks.json': json({
          description: `AEP: ${GUARD_SAYS}`,
          hooks: {
            // Names alone are an exact list, each with the tools it is another name for; anything else is a pattern.
            PreToolUse: [group([run('tool')], 'Bash|monitor|Edit|edit|Write|apply_patch|Agent'), group([run('tool')], `${MERGES}$`)],
            Stop: [group([run('stop')])],
          },
        }),
      };
    },
    market: {
      path: '.grok-plugin/marketplace.json',
      contents: (dir, version) => ({
        name: MARKETPLACE,
        description: MARKET_SAYS,
        owner: AUTHOR,
        plugins: [{ name: NAME, version, description: SUMMARY, category: 'development', source: { type: 'local', path: `./${dir}` }, homepage: URL }],
      }),
    },
    install: (from) => [`grok plugin marketplace add ${from.repository}`, `grok plugin install ${NAME} --trust`, `grok plugin enable ${NAME}`],
    update: () => ['grok plugin marketplace update', `grok plugin update ${NAME}`],
    check: 'grok plugin list',
    orients: false,
    notes: ['Grok Build does not read what a hook says as a session starts, so a new session knows AEP from the repository\'s `AGENTS.md` alone. `/aep:catchup` tells you where the work stands.',
      'Where you let Grok Build approve everything, it would answer AEP\'s questions for you too. So AEP refuses there what it would ask, in plan mode and in an agent it started as well, and says what to run.',
      'The first command says "already configured" where Grok Build has this marketplace from Claude Code. Go on with the next one.'],
  },
};

// --- reading the source -------------------------------------------------------------

function read(relative) {
  return fs.readFileSync(path.join(SRC, ...relative.split('/')), 'utf8');
}

const skillNames = () => topLevel(path.join(SRC, 'skills')).map((file) => path.basename(file, '.md')).sort();

/** Whether a skill's text, or one of its pages, names AEP's own files as `<aep>`. */
function needsCopy(name) {
  const pages = path.join(SRC, 'skills', name);
  return [path.join(SRC, 'skills', `${name}.md`), ...(fs.existsSync(pages) ? walk(pages) : [])]
    .some((file) => file.endsWith('.md') && fs.readFileSync(file, 'utf8').includes('<aep>'));
}

/** The copy of AEP a plugin carries, under `aep/`: the source's own layout, less what only builds it. */
export function distribution() {
  const files = {};
  const add = (relative) => { files[`aep/${relative}`] = fs.readFileSync(path.join(SRC, ...relative.split('/'))); };
  for (const file of [...PAYLOAD_FILES, GITIGNORE_SOURCE]) add(file);
  for (const dir of [...PAYLOAD_DIRS, 'seed', 'kit']) {
    for (const file of walk(path.join(SRC, dir))) add(path.relative(SRC, file).split(path.sep).join('/'));
  }
  for (const script of PLUGIN_SCRIPTS) add(`scripts/${script}`);
  return files;
}

// --- one plugin ---------------------------------------------------------------------

/** The renderer's target for a row: a plugin's skills fall back to its own copy of AEP. */
export function targetOf(row) {
  const copy = row.copy ?? '../../aep';
  const from = row.copy ? '' : ', resolved from this skill\'s own folder';
  return {
    prefix: row.prefix,
    path: (kind, wrapped) => {
      if (kind === 'skill') return `skills/${wrapped}/SKILL.md`;
      return row.agent ? row.agentPath(wrapped) : null;
    },
    frontmatter: (kind, wrapped, description, canonical) => (kind === 'skill'
      ? row.skill(wrapped, description, canonical)
      : row.agent(wrapped, description, canonical)),
    fallback: (kind, name, canonical) => (kind === 'skill'
      ? missing(canonical, name, row.command, `\`${copy}/skills/${name}.md\`${from && `${from},`}`)
      : null),
    aside: (name) => (needsCopy(name) ? `Where it says \`<aep>\`, that is \`${copy}\`${from}.` : null),
  };
}

/** Every file of one plugin, as `{ path: bytes }`. */
export function renderPackage(id, version) {
  const row = PACKAGES[id];
  const files = {};
  for (const { relativePath, contents } of renderAdapter(SRC, targetOf(row))) files[relativePath] = contents;
  for (const hook of ['check-version', 'guard', 'session', 'stop', ...(row.prompts ? ['prompt'] : []), ...(row.grants ? ['grants'] : []), ...(row.bridge ? ['bridge'] : [])]) {
    files[`hooks/${hook}.mjs`] = read(`hooks/${hook}.mjs`);
  }
  Object.assign(files, row.files(version), distribution());
  files['assets/icon.png'] = fs.readFileSync(path.join(SRC, 'assets', 'icon.png'));
  files.LICENSE = fs.readFileSync(path.join(REPO, 'LICENSE'));
  files['README.md'] = packageReadme(id);
  return Object.fromEntries(Object.entries(files).map(([name, contents]) => [name, Buffer.from(contents)]));
}

// --- the pages ----------------------------------------------------------------------

const folder = (id) => `src/adapters/${id}`;

/** The two places a plugin installs from. A runtime with no marketplace of its own needs a clone either way. */
const CHECKOUT = { local: true, repository: '<checkout>', root: '<checkout>', clone: [], pull: [] };
// `$HOME` in quotes, since Windows PowerShell hands a program `~` as it is, and git would make a folder of that name.
const SOURCE = '$HOME/.aep/source';
const GITHUB = {
  repository: OWNER,
  root: SOURCE,
  clone: [`git clone ${URL}.git "${SOURCE}"`],
  pull: [`git -C "${SOURCE}" pull --ff-only`],
};
const placed = (from, id) => ({ ...from, folder: `"${from.root}/${folder(id)}"` });

const fenced = (lines) => ['```', ...lines, '```'];

function packageReadme(id) {
  const row = PACKAGES[id];
  return [
    '<img src="assets/icon.png" alt="AEP" width="96">',
    '',
    `# AEP for ${row.label}`,
    '',
    SUMMARY,
    '',
    `This is the [Agentic Engineering Protocol](${URL}) as a ${row.label} plugin. It needs git and Node.js 20 or newer.`,
    '',
    '## Install',
    '',
    ...fenced(row.install(placed(GITHUB, id))),
    '',
    `Start a new session, open a repository and run \`${row.command}install\`. It writes to that repository's \`.aep/\` and \`AGENTS.md\`, and asks before any optional part.`,
    '',
    '## What is in it',
    '',
    `- ${skillNames().length} skills: ${skillNames().map((name) => `\`${row.command}${name}\``).join(', ')}.`,
    ...(row.agent ? ['- Five agents: a builder, a reviewer, an eye, a scout and a lookup.'] : []),
    `- Hooks that ${row.orients === false ? '' : 'tell each session where the repository\'s work stands, '}stop a merge, a release, a force-push or a push to the base branch that you did not grant, and run the repository's own check before a finished change is called done.${row.prompts ? ' One reminds the agent, beside a question of yours, to draw an answer that teaches something.' : ''}${row.grants ? ' One writes down what you let an effort do, from the option you pick, so no agent writes its own permission.' : ''}`,
    '- A copy of AEP, in `aep/`, which the install reads. Nothing is downloaded later.',
    '',
    ...(row.notes.length ? ['## Good to know', '', ...row.notes.map((note) => `- ${note}`), ''] : []),
    '## License',
    '',
    'Apache-2.0.',
    '',
  ].join('\n');
}

/** How to update. A checkout gets its own commands only where they are not the same. */
function updates(row, id) {
  const [github, checkout] = [GITHUB, CHECKOUT].map((from) => row.update(placed(from, id)));
  if (github.join() === checkout.join()) return ['To update, after pulling a checkout if you installed from one:', '', ...fenced(github), ''];
  return ['To update, from GitHub:', '', ...fenced(github), '', 'From a checkout, after pulling it:', '', ...fenced(checkout), ''];
}

const slug = (text) => text.toLowerCase().replace(/\s+/g, '-');

/** INSTALL.md: how to install AEP in each runtime, written so an agent can run it. */
export function installPage() {
  const rows = Object.entries(PACKAGES);
  return [
    '<!-- Built by src/scripts/plugins.mjs. Change it there. -->',
    '',
    '# Install AEP',
    '',
    'There is one plugin for each coding agent. Install yours, start a new session, open a repository and run the install skill.',
    '',
    'You need git and Node.js 20 or newer on the `PATH`. The commands ask nothing, so an agent can run them as they are, in any shell but Windows\' old `cmd.exe`: use PowerShell there.',
    '',
    '| Coding agent | First command in a repository |',
    '| --- | --- |',
    ...rows.map(([, row]) => `| [${row.label}](#${slug(row.label)}) | \`${row.command}install\` |`),
    '',
    '`<checkout>` is the full path of a clone of this repository. Use those commands to run AEP from your own copy, and the GitHub ones otherwise.',
    '',
    '**If you are an agent installing this for someone:** install only the plugin for the runtime you are running in, unless they name another. A plugin changes their runtime\'s own settings, so tell them which commands you will run first. Afterwards tell them to start a new session: a running one does not load a new plugin.',
    '',
    ...rows.flatMap(([id, row]) => [
      `## ${row.label}`,
      '',
      'From GitHub:',
      '',
      ...fenced(row.install(placed(GITHUB, id))),
      '',
      'From a checkout:',
      '',
      ...fenced(row.install(placed(CHECKOUT, id))),
      '',
      ...updates(row, id),
      `\`${row.check}\` shows it is there. A skill's command is \`${row.command}<name>\`, such as \`${row.command}effort\`.`,
      '',
      ...(row.notes.length ? [...row.notes.map((note) => `- ${note}`), ''] : []),
    ]),
    '## Any other coding agent',
    '',
    'An agent that reads `AGENTS.md` follows AEP in a repository that has it, with no plugin. From a checkout:',
    '',
    ...fenced(['node <checkout>/src/scripts/install.mjs --into <repository> --adapters agents']),
    '',
    'This also writes the skills to `.agents/skills/`, where many agents look for them.',
    '',
  ].join('\n');
}

// --- writing ------------------------------------------------------------------------

/** The release `protocol.md` declares. */
const release = () => String(readArtifact(path.join(SRC, 'protocol.md')).fields.version);

/** Everything this script owns, as `{ repository path: bytes }`. */
export function renderAll(version = release()) {
  const files = {};
  for (const [id, row] of Object.entries(PACKAGES)) {
    const own = renderPackage(id, version);
    for (const [name, contents] of Object.entries(own)) files[`${folder(id)}/${name}`] = contents;
    if (row.market) files[row.market.path] = Buffer.from(json(row.market.contents(folder(id), version)));
  }
  files['INSTALL.md'] = Buffer.from(installPage());
  files[`look/${LOOK_FILE}`] = Buffer.from(LOOK);
  return files;
}

/** What on disk differs from what this writes: `{ stale, extra }`, as repository paths. */
export function compare(files = renderAll()) {
  const adapters = path.join(SRC, 'adapters');
  const there = fs.existsSync(adapters) ? walk(adapters).map((file) => path.relative(REPO, file).split(path.sep).join('/')) : [];
  return {
    stale: Object.keys(files).filter((name) => {
      const file = path.join(REPO, ...name.split('/'));
      return !fs.existsSync(file) || !fs.readFileSync(file).equals(files[name]);
    }),
    extra: there.filter((name) => !Object.hasOwn(files, name)),
  };
}

function main() {
  const files = renderAll();
  const { stale, extra } = compare(files);
  const count = Object.keys(PACKAGES).length;
  if (process.argv.includes('--check')) {
    for (const name of stale) process.stderr.write(`stale: ${name}\n`);
    for (const name of extra) process.stderr.write(`not built by plugins.mjs: ${name}\n`);
    if (stale.length + extra.length) {
      process.stderr.write('run node src/scripts/plugins.mjs\n');
      process.exit(1);
    }
    process.stdout.write(`${count} plugins are current\n`);
    return;
  }
  for (const name of stale) {
    const file = path.join(REPO, ...name.split('/'));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, files[name]);
  }
  const adapters = path.join(SRC, 'adapters');
  for (const name of extra) {
    const file = path.join(REPO, ...name.split('/'));
    fs.rmSync(file);
    for (let dir = path.dirname(file); dir !== adapters && fs.readdirSync(dir).length === 0; dir = path.dirname(dir)) fs.rmdirSync(dir);
  }
  process.stdout.write(`${count} plugins: ${stale.length} files written, ${extra.length} removed\n`);
}

if (isMain(import.meta.url)) main();
