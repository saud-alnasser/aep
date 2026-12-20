<div align="center">

# 🧭 AEP

### The Agentic Engineering Protocol

**Tell the agent what you want once. Get back finished, verified pull requests.**

[![Integration](https://github.com/saud-alnasser/aep/actions/workflows/integration.yml/badge.svg)](https://github.com/saud-alnasser/aep/actions/workflows/integration.yml)
[![Licence: Apache 2.0](https://img.shields.io/badge/licence-Apache%202.0-blue.svg)](LICENSE)
[![Dependencies: none](https://img.shields.io/badge/dependencies-none-brightgreen.svg)](#%EF%B8%8F-working-on-aep-itself)
[![Runtime: Node](https://img.shields.io/badge/runtime-Node-339933.svg?logo=node.js&logoColor=white)](#%EF%B8%8F-working-on-aep-itself)
[![Claude Code plugin](https://img.shields.io/badge/Claude%20Code-plugin-D97757.svg)](#-quick-start)

[Quick start](#-quick-start) •
[How it works](#-how-it-works) •
[Layout](#%EF%B8%8F-repository-layout) •
[Specification](specs.md) •
[Changelog](CHANGELOG.md)

</div>

---

## 👋 What is AEP?

AEP is a small protocol for building software with AI agents. You install it
into a repository. From then on, any agent working there knows how to take your
vision, cut it into pull-request-sized pieces of work, build each piece, prove
it works, and bring it up to date for you to merge.

It stays out of the agent's way. Six rules always hold. Everything else is the
agent's judgement: architecture, design, UI, tests. You answer the questions
only you can answer, once, at the start.

| | |
| --- | --- |
| 📄 **Plain files** | Everything lives in `.aep/` as Markdown. No database, no service. Read it, diff it, commit it. |
| 🤖 **Any agent** | Claude Code (a plugin), OpenCode (an adapter), Codex, T3 Code and others through `AGENTS.md`. Where the runtime runs threads, each piece of work gets its own. |
| 🎯 **Vision first, then autonomy** | One interview about what you want, what done looks like, and your taste. Then the agents run. |
| 🧑‍🎨 **The agent owns the work** | One agent owns each change end to end, including its design. |
| ✅ **Done means evidence** | Every check is ticked with the command that proved it, or the screenshot, and your repository's own `gate:` command has to pass before a change closes. |
| 🧭 **Starts in the right place** | A request finds its open issue, a too-big request becomes a vision, and blocked work waits for what it builds on to merge, unless you grant `allow: [stack]`. |
| 🔀 **Lands clean** | A finished change has the latest default branch merged in, never a rebase, free of conflicts, and green before it is ready. |
| 🧠 **Learns once** | Tool knowledge is written down pinned to its version, and shared across your projects. |
| 🧑‍⚖️ **You decide** | Agents never merge, release or publish, unless you grant a merge up front for one change or one vision. |

---

## 🚀 Quick start

AEP ships as a Claude Code plugin, published from this repository.

**1. Install the plugin**

```
/plugin marketplace add saud-alnasser/aep
/plugin install aep@aep-marketplace
/reload-plugins
```

**2. Set up a repository** (once)

```
/aep:install
```

**3. Give it something to do**

```
/aep:vision a booking page where tenants pay their rent online
/aep:effort fix the date shown on invoices
/aep:effort #42
/aep:vision #40
```

| Command | Does |
| --- | --- |
| `/aep:effort <description>` | one pull request. It first looks for an open issue that already asks for it, and offers to work that one. |
| `/aep:effort #<n>` | works one issue. A parent issue, or one too big for one pull request, is sent to `/aep:vision`. |
| `/aep:vision <description>` | anything bigger: an interview, a vision, and a map of efforts, one sub-issue each. |
| `/aep:vision #<n>` | resumes that issue's vision, adopts its sub-issues, or starts a new vision from it. |

> [!IMPORTANT]
> **Already on AEP 4 or earlier?** Run `/aep:manage` and ask it to upgrade. It
> removes the old files, keeps everything your repository owns, and tells you
> what to tidy.

<details>
<summary>🔧 <b>Installing without the plugin</b></summary>

<br>

Run the installer from a checkout of this repository:

```
node <checkout>/src/scripts/install.mjs --into <repository> --adapters claude
```

It also points `CLAUDE.md` at `AGENTS.md`, so Claude Code loads it every
session. A `CLAUDE.md` you already have keeps all its text.

</details>

---

## 🧩 How it works

### Where a request starts

```
/aep:effort <description> ──▶ open issue matches? ──yes──▶ work that issue
          │                          │no
          │                          ▼
          │                  fits one pull request? ──no──▶ /aep:vision
          │                          │yes
          ▼                          ▼
/aep:effort #<n> ──▶ closed, claimed, blocked or a parent? ──▶ say why, stop
                             │no
                             ▼
                      claim it, and build
```

### A vision

```
interview ──▶ vision ──▶ effort map ──▶ "Launch the efforts now?"
                                          │yes              │no
                                          ▼                 ▼
                          orchestrate until all merged    stop; later
                          (parallel where safe,           /aep:vision #<n>
                           blocked-by honoured)           picks it up
```

The orchestrator launches every effort that is ready: its dependencies merged,
nothing blocking it, nobody else holding it, and no files shared with work
already running. It tells you what waits, and on what. Nothing stacks on an
unmerged branch unless the vision file or the spec says `allow: [stack]`.

### One effort

```
spec ──▶ build ──▶ verify ──▶ review ──▶ land
                                          │
           merge in the latest default ◀──┘
          branch, resolve conflicts, close, mark ready
                                          │
                       merge granted? ──yes──▶ wait for checks, merge
                                          │no
                                          ▼
                                     you merge
```

Name your check command as `gate:` in `.aep/settings.md`, and a
change cannot close or land until it passes. In Claude Code, a Stop hook also
runs it, in a session working in the change's worktree, before the agent may
call a finished change done.

Review follows risk: none for docs a machine checked, one round for most
changes, and a second, adversarial one after a fix for an important finding or
on a risky path. At most two rounds per build, started with `aep review`: the
first reads the whole branch, the second only what changed since the head last
reviewed. Only a change to the spec itself buys a fresh
pair, and rounds never stack, so at most two are ever owed.

You are asked once whether a merge is granted: at the start of
`/aep:effort`, at a vision's launch, or at `/aep:vision #<n>`. With the grant,
the agent merges only after the repository's required checks pass, by its
normal route, never by bypassing protection. Where a review is still required,
it stops at ready and tells you. Once the change merges, whoever merged it, the
agent deletes its worktree and local branch.

### The six rules

1. The repository wins: read before claiming.
2. You own merge, push, publish and product scope. A merge you granted up front
   is the one exception.
3. Writes stay inside the project and `~/.aep/`.
4. One effort is one branch, one worktree, one thread, one pull request.
5. Done is evidence.
6. The agent stops only for a scope change, a public contract or stored data,
   or an irreversible act. Everything else it decides and records.

In Claude Code, a hook asks you before anything merges, publishes, releases or
force-pushes, and before a write lands outside the project. A granted merge
passes without asking.

### Who decides what

| You | The agent |
| --- | --- |
| vision, users, scope, taste, non-negotiables | architecture, design and UI, naming, structure |
| what done means | how to build and test it |
| merging and releasing, or granting a merge up front | keeping its branch up to date and mergeable |

### What people read

Pull requests, issues, commits and the changelog are written for people: plain
words, one topic per sentence, structure drawn as a sketch or a table, and every
choice explained with a recommendation. A body follows a known, open-ended
order, each section headed by its emoji (🎯 Outcome, 🔧 What changed, ✅
Checks, 🧪 Evidence, ⚠️ Risks / follow-ups, 🔗 Links), with `code`, tables,
fenced code blocks and `<details>` where they help. What agents and scripts
need goes last, in one closed fold at the bottom of a pull request or issue
body.

### Skills

| Skill | For |
| --- | --- |
| `/aep:vision` | a vision bigger than one pull request, and running its efforts |
| `/aep:effort` | one change, from request to a branch ready to merge |
| `/aep:review` | one fresh reviewer over a change |
| `/aep:learn` | write down what was learned, once |
| `/aep:handoff` | carry work into a fresh session or another runtime |
| `/aep:write` | text people will read |
| `/aep:install` | start a repository on AEP, new or existing, and set it up |
| `/aep:manage` | upgrade, explain, prune, measure |
| `/aep:labels` | give the tracker the known label set |
| `/aep:ci` | the integration check, title lint, label job, labeler, releases, dependency updates, settings |
| `/aep:repo` | the PR template, issue forms, CODEOWNERS, licence, SECURITY, CONTRIBUTING, README, starting shape |
| `/aep:reframe` | the expert words for what is being built, and a rewritten description; runs once for every new vision |

### Reasoning effort and models

Each effort's spec says how hard the work is, `effort: low` to `max`, and
every agent runs at the level its work needs: the effort and its builders at
the spec's level, reviewers at high, scouts and the vision thread at medium.
Nothing runs above a cap, high unless `cap:` in the `default:` block of
`~/.aep/settings.md` says otherwise, and nothing below its level floor. The cap
never stops work: an effort that needs more carries on at the cap and asks.

The repository names only a tier (`fast` < `balanced` < `strong` < `frontier`) and a role
(builder, reviewer, scout, or a specialist such as `ui`), never a model, so
it reads the same to everyone. Your own settings map those onto your models
with a `default:` block (the default model, the floor and the cap) and a
`models:` roster, each model with the tiers it `fills:`, its roles and levels,
a `when:` hint and an `only-when:` gate, which install and `/aep:manage`
propose for you to confirm; `node .aep/scripts/aep.mjs route <effort> --role
reviewer` picks one agent's model. No job runs on a model weaker than it
needs, a costly model runs only when its `only-when:` gate matches, and a
model that cannot run now (no usable plan, probed at each launch, or not in
`--reach`) hands its jobs to its `fallback:`, else your default. Words you pick up go to a private
`~/.aep/words.md` (`aep word`), on the side. A repository can lower the cap or set its default tier in
`.aep/settings.md`. `aep status` shows the cap, the mapping and any gap.

### Settings and preferences

One file name, one shape, three places, the later winning:

| File | Whose | For example |
| --- | --- | --- |
| `~/.aep/settings.md` | yours, in every project | your models, the cap, "plain words, please" |
| `.aep/settings.md` | the team's, committed | the tracker, the gate, the base branch |
| `.aep/settings.local.md` | yours, in this project, gitignored | a lower cap, "don't touch billing this week" |

Values go on top, dated one-line preferences below. Your agent writes a
preference to the file it belongs to when you state it, and each session shows
all three. A local file cannot change what decides whether work may land.
`node .aep/scripts/aep.mjs settings` shows every value and where it came from.

### Seeing progress and the real app

`node .aep/scripts/aep.mjs board` writes one self-contained page: each
vision's map and milestones, the efforts in flight with their checks, recent
merges, and what waits on you. Add your own sections with `.aep/board.mjs`.
For a live board, `board --live <dir>` writes a page to publish once as a
Claude artifact with a database, and `board --data <dir>` writes the
documents to send it after every merge.
Efforts verify through the running app by your project's drive page,
`.aep/skills/effort/drive.md`, and a new vision proposes an early effort that
builds the tools to see a change in seconds. An optional `.aep/product.md`
is your design document minified to its stable core, about a page above the
milestone visions; agents propose changes to it, and you make them.

### Measuring

`node .aep/scripts/aep.mjs usage` reports tokens, active time and sub-agents per
session from Claude Code's transcripts, so you can see what your runs cost.

---

## 🗂️ Repository layout

What AEP installs:

```
.aep/
  protocol.md skills/ agents/ templates/ scripts/   AEP's, replaced by upgrades
  settings.md  rules/ contexts/ references/         yours
  visions/<slug>.md                                 a vision and its effort map
  efforts/<n>-<slug>/spec.md                        one change
  friction.md  index.md
  product.md  board.mjs                             yours, optional
  settings.local.md  scratch/  worktrees/           local, gitignored
~/.aep/  settings.md  references/                   yours, shared by every project
```

This repository is both AEP's source and one of its users:

```
specs.md                  the specification
AGENTS.md                 the entrypoint, which CLAUDE.md imports for Claude Code
src/                      everything that ships: protocol, skills, agents,
                          templates, scripts, seeds, the repository kit,
                          and the runtime adapters
.claude-plugin/           the marketplace that publishes the Claude Code plugin
.github/                  this repository's checks, templates and owners
.aep/                     this repository's own installation
```

> [!WARNING]
> **`src/` is the source and `.aep/` is output.** Change AEP in `src/`, then
> reinstall.

---

## 🛠️ Working on AEP itself

No package manifest and no dependencies. Every script is plain Node ESM.

```bash
node src/scripts/verify.mjs        # the suite: payload, budgets, install, open/close, guard, usage, upgrade
node src/scripts/adapters.mjs      # regenerate the committed adapters
node .aep/scripts/aep.mjs check    # validate an installed tree
```

Agents working here start at [`AGENTS.md`](AGENTS.md). People start at
[`CONTRIBUTING.md`](CONTRIBUTING.md).

---

## 📄 Licence

Apache 2.0. See [LICENSE](LICENSE).

Several skills adapt ideas from [pstack](https://github.com/cursor/plugins/tree/main/pstack)
by Lauren Tan, under the MIT licence; each adapted page says which.
