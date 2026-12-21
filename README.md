<div align="center">

<img src="src/assets/icon.png" alt="The AEP icon" width="112">

# AEP

### The Agentic Engineering Protocol

**Tell the agent what you want once. Get back finished, verified pull requests.**

[![Integration](https://github.com/saud-alnasser/aep/actions/workflows/integration.yml/badge.svg)](https://github.com/saud-alnasser/aep/actions/workflows/integration.yml)
[![Licence: Apache 2.0](https://img.shields.io/badge/licence-Apache%202.0-blue.svg)](LICENSE)
[![Dependencies: none](https://img.shields.io/badge/dependencies-none-brightgreen.svg)](#%EF%B8%8F-working-on-aep-itself)
[![Runtime: Node](https://img.shields.io/badge/runtime-Node-339933.svg?logo=node.js&logoColor=white)](#%EF%B8%8F-working-on-aep-itself)
[![Plugins: Claude Code, Codex, Antigravity, Grok Build](https://img.shields.io/badge/plugins-Claude%20Code%20%C2%B7%20Codex%20%C2%B7%20Antigravity%20%C2%B7%20Grok%20Build-38BDF8.svg)](INSTALL.md)

[Quick start](#-quick-start) •
[Install](INSTALL.md) •
[How it works](#-how-it-works) •
[Files](#%EF%B8%8F-where-everything-lives) •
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
| 🤖 **Any agent** | Claude Code, Codex, Antigravity and Grok Build (a plugin each), and any other that reads `AGENTS.md`. Where the runtime runs threads, each piece of work gets its own. |
| 🎯 **Vision first, then autonomy** | One interview about what you want, what done looks like, and your taste. Then the agents run. |
| 🧑‍🎨 **The agent owns the work** | One agent owns each change end to end, including its design. |
| ✅ **Done means evidence** | Every check is ticked with the command that proved it, or the screenshot, and your repository's own `gate:` command has to pass before a change closes. |
| 🧭 **Starts in the right place** | A request finds its open issue, a too-big request becomes a vision, and blocked work waits for what it builds on to merge, unless you grant `allow: [stack]`. |
| 🔀 **Lands clean** | A finished change has the latest default branch merged in, never a rebase, free of conflicts, and green before it is ready. |
| 🧠 **Learns once** | Tool knowledge is written down pinned to its version, and shared across your projects. |
| 🧑‍⚖️ **You decide** | Agents never merge, release or publish, unless you grant a merge up front for one change or one vision. |

---

## 🚀 Quick start

**1. Install the plugin for your coding agent**

| Coding agent | Run in a terminal |
| --- | --- |
| **Claude Code** | `claude plugin marketplace add saud-alnasser/aep`<br>`claude plugin install aep@aep-marketplace` |
| **Codex** | `codex plugin marketplace add saud-alnasser/aep`<br>`codex plugin add aep@aep-marketplace` |
| **Antigravity** | `git clone https://github.com/saud-alnasser/aep.git "$HOME/.aep/source"`<br>`agy plugin install "$HOME/.aep/source/src/adapters/antigravity"` |
| **Grok Build** | `grok plugin marketplace add saud-alnasser/aep`<br>`grok plugin install aep --trust`<br>`grok plugin enable aep` |

Then start a new session. [INSTALL.md](INSTALL.md) has the same from your own
checkout, and how to update.

> [!TIP]
> **Or let your agent do it.** Tell it: *"Install AEP for yourself by following
> https://github.com/saud-alnasser/aep/blob/main/INSTALL.md"*. The commands ask
> nothing, so it can run them as they are.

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
/aep:catchup
```

That is how Claude Code and Grok Build spell a command. Codex writes
`$aep:effort`, and Antigravity `/aep-effort`.

| Command | Does |
| --- | --- |
| `/aep:effort <description>` | one pull request. It first looks for an open issue that already asks for it, and offers to work that one. |
| `/aep:effort #<n>` | works one issue. A parent issue, or one too big for one pull request, is sent to `/aep:vision`. |
| `/aep:vision <description>` | anything bigger: an interview, a vision, and a map of efforts, one sub-issue each. |
| `/aep:vision #<n>` | resumes that issue's vision, adopts its sub-issues, or starts a new vision from it. |
| `/aep:catchup` | where things are: what changed, how each effort stands, what needs you. `/aep:catchup every 1h` repeats it on a timer. |

> [!IMPORTANT]
> **Already on AEP?** Run `/aep:manage` and ask it to upgrade. It replaces AEP's
> own files, then shows you one list of everything else an older release left,
> and updates what you approve. [How an upgrade goes](#upgrading)

<details>
<summary>🔧 <b>Installing without a plugin</b></summary>

<br>

Run the installer from a checkout of this repository:

```
node <checkout>/src/scripts/install.mjs --into <repository> --adapters agents
```

`agents` writes the skills to `.agents/skills/`, where many coding agents look.
`claude` writes them for Claude Code. AEP writes no `CLAUDE.md`, because Claude
Code reads `AGENTS.md` by itself. One you already have keeps all its text, and
gets the one line that loads `AGENTS.md`.

</details>

---

## 🧩 How it works

In every drawing below, yellow is a step that is yours, green is finished, and
red is where the work stops and says why. The rest is the agent's.

### Where a request starts

```mermaid
flowchart TD
  A["/aep:effort, with a description"]:::you --> B{"An open issue<br/>already asks for it?"}
  N["/aep:effort #42"]:::you --> C{"Closed, claimed<br/>or blocked?"}
  B -- "yes, and you agree" --> C
  B -- no --> D{"Fits one<br/>pull request?"}
  C -- yes --> S["Say why, and stop"]:::stop
  C -- no --> D
  D -- no --> V["/aep:vision"]
  D -- yes --> E["Claim it, and build"]:::done
  classDef you fill:#fde68a,stroke:#b45309,color:#1c1917
  classDef done fill:#bbf7d0,stroke:#15803d,color:#14532d
  classDef stop fill:#fecaca,stroke:#b91c1c,color:#450a0a
```

### A vision

```mermaid
flowchart TD
  A["/aep:vision"]:::you --> B["Interview: what it is for,<br/>what done looks like, your taste"]:::you
  B --> C["Write the vision and<br/>its map of efforts"]
  C --> D{"Launch now? May efforts<br/>merge themselves?"}:::you
  D -- later --> P["Stop. /aep:vision #40<br/>picks it up"]
  D -- yes --> E["Launch every effort that is ready,<br/>each in its own thread"]
  E --> H["Wait for reports, with a heartbeat<br/>that checks every thread"]
  H -- "a thread stopped" --> R["Tell it to carry on"] --> H
  H -- "an effort merged" --> F{"Is everything in<br/>Done when true?"}
  F -- no --> E
  F -- yes --> G["Report, and close the vision"]:::done
  classDef you fill:#fde68a,stroke:#b45309,color:#1c1917
  classDef done fill:#bbf7d0,stroke:#15803d,color:#14532d
  classDef stop fill:#fecaca,stroke:#b91c1c,color:#450a0a
```

The orchestrator launches every effort that is ready: its dependencies merged,
nothing blocking it, nobody else holding it, and no files shared with work
already running. It tells you what waits, and on what. Nothing stacks on an
unmerged branch unless the vision file or the spec says `allow: [stack]`.

### One effort

```mermaid
flowchart LR
  A["<b>Plan</b><br/>a spec with checks<br/>someone else can run"] --> B["<b>Build</b><br/>own branch<br/>and worktree"]
  B --> C["<b>Prove</b><br/>each check ticked<br/>with its evidence"]
  C --> D["<b>Review</b><br/>an agent that did<br/>not write it"]
  D -- "real findings" --> B
  D -- clean --> E["<b>Land</b><br/>gate passes, ready<br/>to merge"]
  E --> M["<b>Merge</b><br/>yours, unless you<br/>granted it"]:::you
  classDef you fill:#fde68a,stroke:#b45309,color:#1c1917
  classDef done fill:#bbf7d0,stroke:#15803d,color:#14532d
  classDef stop fill:#fecaca,stroke:#b91c1c,color:#450a0a
```

Landing is one command, and it is safe to run again:

```mermaid
flowchart TD
  A["aep land"] --> B["Merge in the latest default branch"]
  B --> C{"Conflicts?"}
  C -- yes --> X["Resolve them, and run it again"] --> A
  C -- no --> D{"Every check ticked,<br/>and the gate passes?"}
  D -- no --> Y["Refuse, and say what is open"]:::stop
  D -- yes --> E["Push, and mark the<br/>pull request ready"]
  E --> F{"Did you grant<br/>the merge?"}
  F -- no --> G["You merge"]:::you
  F -- yes --> H["Wait for required checks,<br/>then merge"]
  G --> Z["Delete the worktree<br/>and the local branch"]:::done
  H --> Z
  classDef you fill:#fde68a,stroke:#b45309,color:#1c1917
  classDef done fill:#bbf7d0,stroke:#15803d,color:#14532d
  classDef stop fill:#fecaca,stroke:#b91c1c,color:#450a0a
```

Name your check command as `gate:` in `.aep/settings.md`, and a
change cannot close or land until it passes. In Claude Code, a Stop hook also
runs it, in a session working in the change's worktree, before the agent may
call a finished change done.

Review follows risk:

```mermaid
flowchart LR
  A{"What changed?"} -- "docs a machine checked" --> N["No review"]:::done
  A -- "anything else" --> R1["<b>Round 1</b><br/>the whole branch"]
  R1 -- "nothing important,<br/>not a risky path" --> L["Land"]:::done
  R1 -- "an important finding fixed,<br/>or a risky path" --> R2["<b>Round 2</b><br/>only what changed since"]
  R2 --> L
  classDef you fill:#fde68a,stroke:#b45309,color:#1c1917
  classDef done fill:#bbf7d0,stroke:#15803d,color:#14532d
  classDef stop fill:#fecaca,stroke:#b91c1c,color:#450a0a
```

At most two rounds per build, each started with `aep review`. Only a change to
the spec itself buys a fresh pair, and rounds never stack, so at most two are
ever owed.

You are asked once whether a merge is granted: at the start of
`/aep:effort`, at a vision's launch, or at `/aep:vision #<n>`. With the grant,
the agent merges only after the repository's required checks pass, by its
normal route, never by bypassing protection. Where a review is still required,
it stops at ready and tells you. Once the change merges, whoever merged it, the
agent deletes its worktree and local branch.

### Catching up

`/aep:catchup` gives you the same short report every time: what changed since
the last one, each effort's stage, checks and measures, what needs you, and what
stopped. Asked by you, it only reads. A **heartbeat** is the same report on a
timer, which may also act:

```mermaid
flowchart TD
  A["A beat, every 30 minutes<br/>under a vision"] --> B["Read every thread"]
  B --> C{"Anything<br/>changed?"}
  C -- no --> D["One line, and back to work"]:::done
  C -- yes --> E["The report"]:::done
  B --> F{"A thread stopped?"}
  F -- "you stopped it" --> G["Leave it, and say so"]:::stop
  F -- "a limit that has reset,<br/>or it failed" --> H["Tell it to carry on"]:::done
  F -- "every thread waits<br/>on one limit" --> I["Sleep until it resets,<br/>then one beat"]
  classDef you fill:#fde68a,stroke:#b45309,color:#1c1917
  classDef done fill:#bbf7d0,stroke:#15803d,color:#14532d
  classDef stop fill:#fecaca,stroke:#b91c1c,color:#450a0a
```

Set it in a vision, a spec or your settings: `heartbeat: 1h`, or
`heartbeat: { every: 1h, wake: off, report: always }`. One effort has none
until you ask. The timer sends the same general message on every beat. What your
project wants besides (read the nightly run, say the pass rate) goes in
`.aep/references/heartbeat.md`, for one vision in a `# Heartbeat` part of its
file, and the next beat picks it up. Sessions carry on by themselves after a usage limit resets where
your tool can do that (T3 Code's "Resume after usage limits", an open Claude
Code session); the heartbeat is behind them for the rest.

Reports, the board, thread names, pull requests and issues share one style, so
you learn it once. Progress is a bar of cells you can count, and a state is a
word in its colour:

| You see | It means |
| --- | --- |
| `■■◧□□` Prove | five stages, two done, the third under way |
| `■■■□` 3 of 4 | one cell for each check, or for each effort of a vision |
| **green** | done, landed |
| **blue** | running |
| **amber** | waiting, or needs you; always first |
| **red** | stopped, with how to start it again |

A thread is named for its number and what it is about, `#42 · Invoice dates`,
and keeps that name to the end. The words come from `title:` in the spec.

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
Checks, 🧪 Evidence, ⚠️ Risks / follow-ups, 🔗 Links), and what needs you right
after the outcome. A before and after stand side by side as cards, and anything
long is folded behind a click. What agents and scripts
need goes last, in one closed fold at the bottom of a pull request or issue
body.

### Skills

| Skill | For |
| --- | --- |
| `/aep:vision` | a vision bigger than one pull request, and running its efforts |
| `/aep:effort` | one change, from request to a branch ready to merge |
| `/aep:catchup` | where things are, now or on a timer |
| `/aep:review` | one fresh reviewer over a change |
| `/aep:learn` | write down what was learned, once |
| `/aep:handoff` | carry work into a fresh session or another runtime |
| `/aep:write` | text people will read |
| `/aep:install` | start a repository on AEP, new or existing, and set it up |
| `/aep:manage` | upgrade and bring older files, pull requests and issues along; explain, audit, prune, measure |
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
Work that failed gets more the next time: a stronger model, or the same one a
level higher where nothing stronger is in your roster.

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

```mermaid
flowchart LR
  A["<b>~/.aep/settings.md</b><br/>yours, in every project"] --> B["<b>.aep/settings.md</b><br/>the team's, committed"]
  B --> C["<b>.aep/settings.local.md</b><br/>yours, in this project,<br/>never committed"]
  C --> D["What is in force"]:::done
  classDef you fill:#fde68a,stroke:#b45309,color:#1c1917
  classDef done fill:#bbf7d0,stroke:#15803d,color:#14532d
  classDef stop fill:#fecaca,stroke:#b91c1c,color:#450a0a
```

| File | For example |
| --- | --- |
| `~/.aep/settings.md` | your models, the cap, "plain words, please" |
| `.aep/settings.md` | the tracker, the gate, the base branch |
| `.aep/settings.local.md` | a lower cap, "don't touch billing this week" |

Values go on top, dated one-line preferences below:

```markdown
---
gate: npm test
base: main
---

# Settings

- 2026-12-01: Write pull requests in British English.
```

Your agent writes a preference to the file it belongs to when you state it, and
each Claude Code session shows all three. What needs a page rather than a line,
or matters only for some work, is a rule in `.aep/rules/`. A local file cannot
change what decides whether work may land.
`node .aep/scripts/aep.mjs settings` shows every value and where it came from.

### What a session knows when it starts

```mermaid
flowchart LR
  subgraph S["Loaded for the agent"]
    direction TB
    B["AGENTS.md<br/>what this project is,<br/>how to check a change"]
    H["Session hook"] --> I["open work, models,<br/>your preferences"]
  end
  subgraph R["Read when it applies"]
    direction TB
    P[".aep/protocol.md<br/>the rules and the loop"] --> X[".aep/index.md<br/>one line on when<br/>to read each page"]
    X --> Y["the rule, context, reference<br/>or skill the work needs"]
  end
  S --> R
```

Claude Code, Codex and Antigravity have the hook. Every other agent reads
`AGENTS.md`, and follows it to the same files.

### Upgrading

```mermaid
flowchart TD
  A["/aep:manage"]:::you --> B["Replace AEP's own files"]
  B --> C["aep upgrade lists what an<br/>older release left"]
  C --> R["<b>In the repository</b><br/>settings, contexts, rules,<br/>references, templates"]
  C --> F["<b>On the forge</b><br/>open pull requests, issues,<br/>labels"]
  C --> M["<b>On your machine</b><br/>your settings, models,<br/>global instructions"]
  R --> D{"Which of these?<br/>All, or by number"}:::you
  F --> D
  M --> D
  D -- approved --> E["Updated"]:::done
  D -- declined --> G["Left as it is, and offered<br/>at the next upgrade"]
  classDef you fill:#fde68a,stroke:#b45309,color:#1c1917
  classDef done fill:#bbf7d0,stroke:#15803d,color:#14532d
  classDef stop fill:#fecaca,stroke:#b91c1c,color:#450a0a
```

The list finds what earlier upgrades left too, since it looks at what is there
and not at which release you came from. `node .aep/scripts/aep.mjs upgrade`
prints it any time, and changes nothing.

Your `AGENTS.md`, `CLAUDE.md` and global instructions files hold your own words,
so a change to one is shown as a diff first, and written only if you accept it:

```diff
 # Mine
 
-Preferences go in `~/.aep/profile.md`.
+Preferences go in `~/.aep/settings.md`.
```

### Seeing progress and the real app

The board is one page: what needs you, the open efforts on their way to `main`,
what comes next, and what landed.

| Command | You get |
| --- | --- |
| `node .aep/scripts/aep.mjs board --serve` | the board live on your machine, redrawn by itself when something changes |
| `aep board --share <dir>` | the board as it is now, one file to publish or send, with no path or name of your machine in it |
| `aep board --end` | the live board stopped |

The live board reads your repository and git. **No model draws it and it costs no
tokens.** An agent may add one short line to its effort when its step changes
(`aep note`), and AEP holds it to 140 characters, one in ten minutes; a hook
refuses any other write to the board. Add your own sections with
`.aep/board.mjs`.

Efforts verify through the running app by your project's drive page,
`.aep/skills/effort/drive.md`, and a new vision proposes an early effort that
builds the tools to see a change in seconds. An optional `.aep/product.md`
is your design document minified to its stable core, about a page above the
milestone visions; agents propose changes to it, and you make them.

### Measuring

`node .aep/scripts/aep.mjs usage` reports tokens, active time and sub-agents per
session from Claude Code's transcripts, so you can see what your runs cost.

---

## 🗂️ Where everything lives

### In your project

```
your-project/
├── AGENTS.md                  what this project is, and how to check a change
└── .aep/
    ├── protocol.md         🧭 the six rules and the loop: every agent starts here
    ├── skills/             🧭 how each kind of work is done
    ├── agents/             🧭 the reviewer, the builder and the scout
    ├── templates/          🧭 what a spec, a vision and the rest start from
    ├── scripts/            🧭 the aep commands and what they use
    ├── .gitignore          🧭 keeps the local files below out of git
    │
    ├── settings.md         👥 the gate, tracker, base branch, team preferences
    ├── rules/              👥 how work is done here, with the reasons
    ├── contexts/           👥 what to know about an area of the code
    ├── references/         👥 how a tool behaves, pinned to its version
    ├── product.md          👥 the product's own vision, optional
    ├── board.mjs           👥 your sections on the board, optional
    │
    ├── visions/<slug>.md   📌 a vision and its map of efforts
    ├── efforts/
    │   └── <n>-<slug>/
    │       └── spec.md     📌 one change: outcome, checks, evidence, decisions
    ├── friction.md         📌 what got in the way, so it can be fixed
    ├── index.md            📌 generated: when to read each page
    │
    ├── settings.local.md   🔒 your own settings for this project
    ├── scratch/            🔒 drafts, logs and caches
    └── worktrees/          🔒 one checkout for each open effort
```

| | Whose | In git | On an upgrade |
| --- | --- | --- | --- |
| 🧭 | AEP's | yes | replaced |
| 👥 | your team's | yes | never touched |
| 📌 | the record of the work | yes | kept; `index.md` is built again |
| 🔒 | yours, on this machine | no | never touched |

### In your home folder

```
~/.aep/                        yours, read by every project
├── settings.md                your models, the cap and your preferences
├── references/                how this machine and its tools behave
├── words.md                   words you picked up, made when first used
├── labels.json                your own label set, optional
└── cache/                     made when first used, safe to delete
```

### This repository

This repository is both AEP's source and one of its users:

```mermaid
flowchart LR
  SP["specs.md<br/>what AEP must do"] --> SRC["<b>src/</b><br/>everything that ships"]
  SRC -- "install.mjs" --> AEP[".aep/<br/>this repository's<br/>own copy"]
  SRC -- "plugins.mjs" --> AD["src/adapters/<br/>the plugins: Claude Code, Codex,<br/>Antigravity, Grok Build"]
  AD -- "INSTALL.md" --> U["your projects"]:::done
  classDef you fill:#fde68a,stroke:#b45309,color:#1c1917
  classDef done fill:#bbf7d0,stroke:#15803d,color:#14532d
  classDef stop fill:#fecaca,stroke:#b91c1c,color:#450a0a
```

```
aep/
├── specs.md                   the specification
├── INSTALL.md                 how to install the plugin in each coding agent
├── AGENTS.md                  the entrypoint, which every agent reads
├── CONTRIBUTING.md            how to check a change and open a pull request
├── CHANGELOG.md               what each release changed
├── src/
│   ├── protocol.md            the rules and the loop
│   ├── skills/                one page each, with the pages they load
│   ├── agents/  templates/    the helpers, and what files start from
│   ├── scripts/               aep.mjs, the installer, the suite
│   ├── seed/                  a new repository's first files
│   ├── kit/                   CI, issue forms and the rest of /aep:repo
│   ├── hooks/                 what the plugins run at each step of a session
│   ├── assets/                the icon
│   └── adapters/              the plugins: Claude Code, Codex, Antigravity and Grok Build
├── .claude-plugin/            the marketplace for Claude Code
├── .agents/                   the marketplace for Codex
├── .grok-plugin/              the marketplace for Grok Build
├── .github/                   this repository's checks, templates and owners
└── .aep/                      this repository's own installation
```

> [!WARNING]
> **`src/` is the source and `.aep/` is output.** Change AEP in `src/`, then
> reinstall.

---

## 🛠️ Working on AEP itself

No package manifest and no dependencies. Every script is plain Node ESM.

```bash
node src/scripts/verify.mjs        # the suite: payload, budgets, install, open/close, guard, usage, upgrade
node src/scripts/plugins.mjs       # rebuild the plugins and INSTALL.md
node .aep/scripts/aep.mjs check    # validate an installed tree
```

Agents working here start at [`AGENTS.md`](AGENTS.md). People start at
[`CONTRIBUTING.md`](CONTRIBUTING.md).

---

## 📄 Licence

Apache 2.0. See [LICENSE](LICENSE).
