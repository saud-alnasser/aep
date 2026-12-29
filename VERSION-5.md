<div align="center">

<img src="src/assets/icon.png" alt="The AEP icon" width="104">

# AEP

**Tell the agent what you want once.<br>Get back finished, verified pull requests.**

[![Integration](https://github.com/saud-alnasser/aep/actions/workflows/integration.yml/badge.svg)](https://github.com/saud-alnasser/aep/actions/workflows/integration.yml)
[![Licence: Apache 2.0](https://img.shields.io/badge/licence-Apache%202.0-blue.svg)](LICENSE)
[![Dependencies: none](https://img.shields.io/badge/dependencies-none-brightgreen.svg)](#%EF%B8%8F-working-on-aep-itself)

[Quick start](#-quick-start) •
[How it works](#-how-it-works) •
[Your app](#-in-the-app-you-like) •
[Watch it work](#-watch-it-work) •
[Make it yours](#%EF%B8%8F-make-it-yours) •
[Specification](specs.md) •
[Changelog](CHANGELOG.md)

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/board-dark.png">
  <img src=".github/assets/board-light.png" alt="The live board of an example project: how far the vision is, one question that needs the human, then the changes under way, each with its five stages and its checks" width="860">
</picture>

<sub>The live board, here with an example project. No model draws it, so watching costs nothing.</sub>

</div>

---

## 👋 What is AEP?

The Agentic Engineering Protocol is a small set of files you install into a
repository. From then on, any coding agent working there knows how to take what
you want, cut it into pull requests, build each one, prove it works, and bring
it to you ready to merge.

<table>
<tr>
<td width="33%" valign="top">

**🎯 Asked once**

One interview at the start: what it is for, what done looks like, your taste.
Then the agents run.

</td>
<td width="33%" valign="top">

**🧑‍🎨 Owned end to end**

One agent owns each change, its design included. Six rules hold; the rest is its
judgement.

</td>
<td width="33%" valign="top">

**✅ Done means evidence**

Every check carries the command that proved it, or the screenshot, and your own
`gate:` command has to pass.

</td>
</tr>
<tr>
<td valign="top">

**🧑‍⚖️ You decide**

Agents never merge, release or publish, unless you grant a merge up front.

</td>
<td valign="top">

**📄 Plain files**

Everything is Markdown in `.aep/`. No service, no database. Read it, diff it,
commit it.

</td>
<td valign="top">

**🤖 Any agent**

Claude Code, Codex, Antigravity and Grok Build (a plugin each), and any other
that reads `AGENTS.md`. Start in one app, go on in the next.

</td>
</tr>
</table>

---

## 🚀 Quick start

**1. Install the plugin**, then start a new session.

| Coding agent | Run in a terminal |
| --- | --- |
| **Claude Code** | `claude plugin marketplace add saud-alnasser/aep`<br>`claude plugin install aep@aep-marketplace` |
| **Codex** | `codex plugin marketplace add saud-alnasser/aep`<br>`codex plugin add aep@aep-marketplace` |
| **Antigravity** | `git clone https://github.com/saud-alnasser/aep.git "$HOME/.aep/source"`<br>`agy plugin install "$HOME/.aep/source/src/adapters/antigravity"` |
| **Grok Build** | `grok plugin marketplace add saud-alnasser/aep`<br>`grok plugin install aep --trust`<br>`grok plugin enable aep` |

**2. Set up a repository**, once.

```
/aep:install
```

**3. Ask for something.**

| You type | You get |
| --- | --- |
| `/aep:effort fix the date shown on invoices` | one change, as one pull request |
| `/aep:effort #42` | the same, from an open issue |
| `/aep:prototype a ring menu for the inventory` | a rough version to try first, then built properly if you like it |
| `/aep:vision a page where tenants pay their rent` | something bigger: an interview, a map of changes, then each one built |
| `/aep:show` | the latest version, in pictures, and how to start it |
| `/aep:catchup` | where everything is, and what needs you |

Codex writes these as `$aep:effort`, and Antigravity as `/aep-effort`.

> [!TIP]
> **Your agent can install it for you.** Tell it: *"Install AEP for yourself by
> following https://github.com/saud-alnasser/aep/blob/main/INSTALL.md"*.

<details>
<summary><b>Install without a plugin</b></summary>

<br>

Run the installer from a checkout of this repository:

```
node <checkout>/src/scripts/install.mjs --into <repository> --adapters agents
```

`agents` writes the skills to `.agents/skills/`, where many coding agents look.
`claude` writes them for Claude Code. [INSTALL.md](INSTALL.md) has every way to
install and update.

</details>

---

## 🧩 How it works

There are three ways in, by how sure you are of what you want. In every drawing, yellow is
yours, green is finished, red is where work stops and says why, and the rest is the agent's.

```mermaid
flowchart TD
  I["You have an idea"]:::you
  I -- "not sure yet" --> P["<b>/aep:prototype</b><br/>a rough version"]:::you
  I -- "one clear change" --> E["<b>/aep:effort</b>"]:::you
  I -- "something big" --> V["<b>/aep:vision</b>"]:::you
  P --> T["You try it, and say<br/>what to change"]:::you
  T -- "change it" --> P
  T -- "build it" --> Q
  T -- "drop it" --> X["Gone. Nothing of it<br/>ever merged"]:::done
  E --> Q["<b>You answer once</b><br/>what you want, and what<br/>it may do by itself"]:::you
  V --> Q
  Q --> B["Built, tested, reviewed"]
  B --> M["Merged"]:::done
  M -- "the next change" --> B
  M -. "the latest version,<br/>to try at any time" .-> S["You try it, and steer"]:::you
  S -. "changes what comes next" .-> B
  classDef you fill:#fde68a,stroke:#b45309,color:#1c1917
  classDef done fill:#bbf7d0,stroke:#15803d,color:#14532d
```

The dotted lines never hold the work up. A vision's first change is the smallest version that
works from start to end. After that, every three or four merges, you get pictures of what is
new, the product as it is to try, and one question: is this still right? The work goes on
while you do. A single change shows you its visible part the same way, and `/aep:show` gives you
the latest at any time.

A prototype is only for deciding. When you like it, a second interview turns it into a change
or a vision, with the prototype beside it as the reference. The real one gets a design of its
own, and AEP refuses to merge a prototype.

### One change

Every change takes the same steps.

```mermaid
flowchart LR
  A["<b>Plan</b><br/>a spec with checks<br/>someone else can run"] --> B["<b>Build</b><br/>own branch<br/>and worktree"]
  B --> C["<b>Prove</b><br/>each check ticked<br/>with its evidence"]
  C --> D["<b>Review</b><br/>an agent that did<br/>not write it"]
  D -- "real findings" --> B
  D -- clean --> E["<b>Land</b><br/>gate passes,<br/>ready to merge"]
  E --> M["<b>Merge</b><br/>yours, unless you<br/>granted it"]:::you
  classDef you fill:#fde68a,stroke:#b45309,color:#1c1917
```

A **vision** is a map of such changes. One thread launches each when what it
depends on has merged, watches them all, and comes back to you only with
questions that are yours.

| You decide | The agent decides |
| --- | --- |
| vision, users, scope, taste, what must not change | architecture, design and UI, naming, structure |
| what done means | how to build and test it |
| merging and releasing | keeping its branch up to date and mergeable |

### The six rules

1. The repository wins: read before claiming.
2. You own merge, push, publish and product scope. A merge you granted up front
   is the one exception.
3. Writes stay inside the project and `~/.aep/`.
4. One effort is one branch, one worktree, one thread, one pull request.
5. Done is evidence.
6. The agent stops only for a scope change, a public contract or stored data,
   or an irreversible act. Everything else it decides and records.

In Claude Code, a hook holds the ones that cannot be taken back: it asks you
before anything merges, publishes, releases or force-pushes, and before a write
lands outside the project.

### Step by step

<details>
<summary><b>Where a request starts</b>: an open issue, a new change, or a vision</summary>

<br>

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

</details>

<details>
<summary><b>How a vision runs</b>: launch, watch, launch what comes next</summary>

<br>

```mermaid
flowchart TD
  A["/aep:vision"]:::you --> B["Interview: what it is for,<br/>what done looks like, your taste"]:::you
  B --> C["Write the vision and<br/>its map of efforts"]
  C --> D{"Start now? What may it<br/>do by itself?"}:::you
  D -- later --> P["Stop. /aep:vision #40<br/>picks it up"]
  D -- yes --> E["Launch every effort that is ready,<br/>each in its own thread"]
  E --> H["Wait for reports, with a heartbeat<br/>that checks every thread"]
  H -- "a thread stopped" --> R["Tell it to carry on"] --> H
  H -- "an effort merged" --> F{"Is everything in<br/>Done when true?"}
  F -- no --> E
  F -. "every three or four merges" .-> T["You try the latest version.<br/>The work goes on"]:::you
  F -- yes --> G["Report, and close the vision"]:::done
  classDef you fill:#fde68a,stroke:#b45309,color:#1c1917
  classDef done fill:#bbf7d0,stroke:#15803d,color:#14532d
  classDef stop fill:#fecaca,stroke:#b91c1c,color:#450a0a
```

Work that depends on something unmerged waits for it. Nothing stacks on an
unmerged branch unless the vision or the spec says `allow: [stack]`.

</details>

<details>
<summary><b>How review follows risk</b>: none, one round or two</summary>

<br>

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
the spec itself buys a fresh pair.

</details>

<details>
<summary><b>What landing does</b>: one command, safe to run again</summary>

<br>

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

You grant it by picking an option, once, for a change or for a whole vision, whose
changes all inherit it; one change can have its own answer. *Go on by itself* covers the
merge, a check that never ran because a bill is unpaid, and small decisions you can undo.
In Claude Code a hook writes down what you picked, so no agent writes its own permission,
and no answer reaches past one project. What is left for you comes in one message at the
end: each thing asked as a question, and each small decision with how to undo it.

The latest default branch is merged in, never a rebase. With a grant, the agent
merges only once the repository's required checks pass, and never around its
protection. Name your check command as `gate:` in `.aep/settings.md`: no change
closes or lands until it passes.

Nothing is forgotten on your machine either. A hook writes down the temporary files
an agent makes, and `aep footprint` lists them with the servers and containers still
running from the change's folder. The agent removes each one or says who still needs
it, and the change cannot close until every line has an answer.

</details>

<details>
<summary><b>How it stays fast</b>: three speeds of tests, and no needless waiting</summary>

<br>

| Tests | Run | For |
| --- | --- | --- |
| `quick:` | after each fix | the part being worked on |
| `gate:` | once, on the finished change | everything that must pass before it lands |
| `long:` | when `long-when:` says | what takes an hour or more |

`long-when: landing` runs the long ones before each change lands, for a project where a merge is
production. `long-when: nightly` runs them on what landed, and holds nobody up. At install the
agent reads what a merge does in your project, and asks you once with a recommendation.

Changes run side by side, also where they share files: whoever lands second merges. One that
truly needs another sleeps, and costs nothing until the landing wakes it (`aep wait`).
`aep usage --hours` shows where the hours went, and what held things up most.

</details>

---

## 🔀 In the app you like

AEP starts and follows threads the way your app does it. The plan, what each change may do,
the checks and the merge are files in your repository, so they are the same everywhere.

| You work in | Each change runs as | You hear about it from |
| --- | --- | --- |
| **T3 Code** | a thread of its own | the vision's thread, with a heartbeat |
| **The Claude app or a terminal** | a background session of Claude's, on your computer | the vision's session, told when one stops |
| **A Claude project** | a thread the project starts, on your computer | the project's own conversation |
| **Any other** | one after another in the same session | that session |

**To move, open the vision in the other app:** `/aep:vision <name>`. It takes over there, says
what still runs in the old app and tells that one to stop starting work. A change already
under way finishes where it is, or goes on from its files where you open it next.

<details>
<summary><b>Set up a Claude project that works on your computer</b></summary>

<br>

A project's own conversation runs in Anthropic's cloud; its threads can work on your
computer, with your files, your tools and AEP's checks.

1. In the Claude app, Settings, Code: turn on remote control for new sessions, and add the
   repository's folder.
2. Make a project, and add no repository to it: that would invite threads in the cloud.
3. Paste what `node .aep/scripts/aep.mjs project` prints into its instructions. They tell the
   project how work goes here, and how to use its cards: short pages AEP writes for it from
   your real files. One is on each project, one on the release of AEP it runs, and one on your
   models and how you like to work. When any of that changes, the next thread to finish a turn
   sends the project the new card.
4. Ask the project for what you want. It starts a thread for the plan, you answer the
   interview there, and it starts one thread for each change the plan names.

Keep the computer on and the app open: the threads stop with it. A project's settings
cannot forbid a cloud thread, so the instructions ask for none; a thread on your computer
shows a laptop.

</details>

---

## 👀 Watch it work

<table>
<tr>
<td width="33%" valign="top">

**The board**

One page, live on your machine: what needs you, what is moving, what landed.

</td>
<td width="33%" valign="top">

**The catch-up**

`/aep:catchup` tells you the same in the chat: what changed, and what waits.

</td>
<td width="33%" valign="top">

**The heartbeat**

The catch-up on a timer. It also gets a stopped thread going again.

</td>
</tr>
</table>

They are drawn: in the chat where your app shows pages there, and in the Claude app as a
private page you open beside the chat or on your phone. They share one style with pull
requests and issues, so you learn it once.
Progress is a row of cells you can count, and a state is a word in its colour:

| You see | It means |
| --- | --- |
| `■■◧□□` Prove | five stages: two done, the third under way |
| `■■■□` 3 of 4 | one cell for each check, or for each change of a vision |
| **green** | done, landed |
| **blue** | running |
| **amber** | waiting, or needs you; always first |
| **red** | stopped, with how to start it again |

### The board

| Command | You get |
| --- | --- |
| `node .aep/scripts/aep.mjs board --serve` | the live board, which redraws itself when something changes |
| `aep board --share <dir>` | the board as it is now, in one file to publish or send, with no path or name of your machine in it |
| `aep board --end` | the live board stopped |

An effort's time stands beside its checks: what was worked, of what was set. `aep time`
says what finished efforts took, and moves a time with the reason.

The board reads your repository and git, so **it costs no tokens**. An agent may
add one short line when its step changes (`aep note`): 140 characters at most, once
in ten minutes. A hook refuses its other writes to the board.

### The heartbeat

Set it in a vision, a spec or your settings: `heartbeat: 1h`. What your project
wants on every beat besides, such as last night's test run, goes in
`.aep/references/heartbeat.md`.

<details>
<summary><b>What a beat does</b></summary>

<br>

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

</details>

### What people read

A pull request or an issue follows one order, each part headed by its emoji:
🎯 Outcome, 🔧 What changed, ✅ Checks, 🧪 Evidence, ⚠️ Risks / follow-ups,
🔗 Links. What needs you comes right after the outcome, a before and after stand
side by side, and anything long is folded. What only agents need is in one
closed fold at the end.

---

## ⚙️ Make it yours

One file name in three places. The later one wins.

| File | Whose | For example |
| --- | --- | --- |
| `~/.aep/settings.md` | yours, in every project | your models, the cap, "plain words, please" |
| `.aep/settings.md` | the team's, committed | the three speeds of tests, the tracker, the base branch |
| `.aep/settings.local.md` | yours, in this project, never committed | a lower cap, "don't touch billing this week" |

Values go on top, dated one-line preferences below. Say a preference in chat, and
your agent writes it where it belongs.

```markdown
---
quick: npm test -- --changed
gate: npm test
long: npm run test:e2e
long-when: nightly
base: main
---

# Settings

- 2026-12-01: Write pull requests in British English.
```

`node .aep/scripts/aep.mjs settings` shows every value and where it came from.

<details>
<summary><b>Models and reasoning effort</b>: the right model at the right level</summary>

<br>

A spec says how hard the work is, `effort: low` to `max`, and names a tier
(`fast` < `balanced` < `strong` < `frontier`) and a role, never a model. Your own
settings map those onto the models you have:

| Field | Says |
| --- | --- |
| `default:` | the model for anything unmatched, the floor nothing runs below, and the `cap:` nothing runs above |
| `fills:` | the tiers a model does the work of |
| `when:` | what it is best at |
| `only-when:` | the only work it may be used for, for a costly one |
| `fallback:` | who takes over when it cannot run |

Install and `/aep:manage` propose this for you to confirm. Work that failed gets
more the next time: a stronger model, or the same one a level higher. The cap
never stops work: an effort that needs more carries on at the cap and asks you.
`node .aep/scripts/aep.mjs route <effort> --role reviewer` shows which model an
agent would get.

</details>

<details>
<summary><b>What a session knows when it starts</b></summary>

<br>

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

</details>

---

## ⬆️ Upgrading

Run `/aep:manage` and ask it to upgrade. It replaces AEP's own files, then shows
one numbered list of what an older release left: in the repository, on the
forge, and on your machine. You answer "all" or by number, and nothing else
changes.

Your `AGENTS.md`, `CLAUDE.md` and global instructions files hold your own words,
so a change to one, or its removal, is shown as a diff and made only if you
accept it:

```diff
 # Mine
 
-Preferences go in `~/.aep/profile.md`.
+Preferences go in `~/.aep/settings.md`.
```

A project needs `AGENTS.md` alone, since every coding agent reads it.

---

## 🧰 Every command

| Command | For |
| --- | --- |
| `/aep:vision` | something bigger than one pull request, and running its efforts |
| `/aep:effort` | one change, from request to a branch ready to merge |
| `/aep:prototype` | a rough version you try before anything is built for real |
| `/aep:show` | the latest version: pictures of what is new, and how to try it |
| `/aep:catchup` | where things are, now or on a timer |
| `/aep:review` | a fresh reviewer over a change |
| `/aep:explain` | anything explained in a few words and drawn |
| `/aep:install` | start a repository on AEP, new or existing |
| `/aep:manage` | upgrade, explain, audit, prune, measure |

<details>
<summary><b>And the ones you need less often</b></summary>

<br>

| Command | For |
| --- | --- |
| `/aep:learn` | write down what was learned, once |
| `/aep:handoff` | carry work into a fresh session or another coding agent |
| `/aep:write` | text people will read |
| `/aep:reframe` | the expert words for what is being built; runs once for every new vision |
| `/aep:labels` | give the tracker the known label set |
| `/aep:ci` | the integration check, title lint, labels, releases, dependency updates |
| `/aep:repo` | the pull request template, issue forms, CODEOWNERS, licence and the rest |

`node .aep/scripts/aep.mjs usage` reports what your Claude Code sessions cost, in
tokens and time.

</details>

---

## 🗂️ Where everything lives

### In your project

```
your-project/
├── AGENTS.md                  what this project is, and how to check a change
└── .aep/
    ├── protocol.md         🧭 the six rules and the loop: every agent starts here
    ├── skills/             🧭 how each kind of work is done
    ├── agents/             🧭 the reviewer, the eye, the builder, the scout and the lookup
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
    ├── index.md            📌 generated: when to read each page
    │
    ├── settings.local.md   🔒 your own settings for this project
    ├── scratch/            🔒 drafts, logs and caches
    └── worktrees/          🔒 one checkout for each open effort
```

| | Whose | In git | On an upgrade |
| --- | --- | --- | --- |
| 🧭 | AEP's | yes | replaced |
| 👥 | your team's | yes | changed only as you approve |
| 📌 | the record of the work | yes | kept; `index.md` is built again |
| 🔒 | yours, on this machine | no | never touched |

<details>
<summary><b>In your home folder, and in this repository</b></summary>

### In your home folder

```
~/.aep/                        yours, read by every project
├── settings.md                your models, the cap and your preferences
├── references/                how this machine and its tools behave
├── words.md                   words you picked up, made when first used
├── labels.json                your own label set, optional
├── reports.json               your answer to public reports of AEP's own faults
└── cache/                     made when first used, safe to delete
```

When something in AEP itself slows an agent, AEP asks you, rarely, whether it may open an issue in its public
repository under your account. One answer holds for all your projects, nothing is posted without your yes, and a report
holds nothing of your project. A line in `settings.md` that says where an `AEP fault` goes sends them there instead.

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

</details>

---

## 🛠️ Working on AEP itself

No package manifest and no dependencies: every script is plain Node.

```bash
node src/scripts/verify.mjs        # the suite
node src/scripts/plugins.mjs       # rebuild the plugins and INSTALL.md
node .aep/scripts/aep.mjs check    # validate an installed tree
```

> [!WARNING]
> **`src/` is the source and `.aep/` is output.** Change AEP in `src/`, then
> reinstall.

People start at [`CONTRIBUTING.md`](CONTRIBUTING.md), agents at
[`AGENTS.md`](AGENTS.md).

---

## 📄 Licence

Apache 2.0. See [LICENSE](LICENSE).
