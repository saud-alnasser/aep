<div align="center">

# 🧭 AEP

### The Agentic Engineering Protocol

**Tell the agent what you want once. Get back finished, verified pull requests.**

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
into a repository; from then on, any agent working there knows how to take your
vision, turn it into pull-request-sized pieces of work, build each one, prove it
works, and hand it back for you to merge.

It stays out of the agent's way. There are six rules that always hold, and
everything else is the agent's judgement: architecture, design, UI, tests. You
answer the questions only you can answer, once, up front.

| | |
| --- | --- |
| 📄 **Plain files** | Everything lives in `.aep/` as Markdown. No database, no service. Read it, diff it, commit it. |
| 🤖 **Any agent** | Claude Code, Codex, OpenCode and others. T3 Code runs each piece of work as its own thread. |
| 🎯 **Vision first, then autonomy** | One interview about what you want, what done looks like and your taste. Then the agent runs. |
| 🧑‍🎨 **The agent owns the work** | One agent owns each change end to end, including its design. No ticket mills. |
| ✅ **Done means evidence** | Every check is ticked with the command that proved it, or the screenshot. |
| 🧠 **Learns once** | Tool knowledge is written down pinned to its version, and shared across your projects. |
| 🧑‍⚖️ **You decide** | Agents never merge, release or publish. Those calls stay with you. |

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
```

`/aep:vision` is for anything bigger than one pull request: it interviews you,
maps the work into efforts, and runs each one in its own thread. `/aep:effort`
is one pull request.

> [!IMPORTANT]
> **Already on AEP 4 or earlier?** Run `/aep:manage` and ask it to upgrade. It
> removes 4.x's files, keeps everything your repository owns, and tells you what
> to tidy.

<details>
<summary>🔧 <b>Installing without the plugin</b></summary>

<br>

Run the installer from a checkout of this repository:

```
node <checkout>/src/scripts/install.mjs --into <repository> --adapters claude
```

</details>

---

## 🧩 How it works

```
/aep:vision  interview -> vision -> effort map -> one thread per effort -> collect
/aep:effort  spec -> build -> verify -> one review -> close
```

### The six rules

1. The repository wins: read before claiming.
2. You own merge, push, publish and product scope.
3. Writes stay inside the project and `~/.aep/`.
4. One effort is one branch, one worktree, one thread, one pull request.
5. Done is evidence.
6. The agent stops only for a scope change, a public contract or stored data,
   or an irreversible act. Everything else it decides and records.

In Claude Code, a hook asks you before anything merges, publishes, releases or
force-pushes, and before a write lands outside the project.

### Who decides what

| You | The agent |
| --- | --- |
| vision, users, scope, taste, non-negotiables | architecture, design and UI, naming, structure |
| what done means | how to build and test it |
| merging and releasing | whether to use a helper agent |

### Skills

| Skill | For |
| --- | --- |
| `/aep:vision` | a vision bigger than one pull request |
| `/aep:effort` | one change, from request to finished branch |
| `/aep:review` | one fresh reviewer over a change |
| `/aep:learn` | write down what was learned, once |
| `/aep:handoff` | carry work into a fresh session |
| `/aep:write` | text people will read |
| `/aep:install` | start a repository on AEP, new or existing, and set it up |
| `/aep:manage` | upgrade, explain, prune, measure |
| `/aep:labels` | give the tracker the known label set |
| `/aep:ci` | the integration check, title lint, label job, labeler, releases, dependency updates, settings |
| `/aep:repo` | the PR template, issue forms, CODEOWNERS, licence, SECURITY, CONTRIBUTING, README, starting shape |

### Measuring

`node .aep/scripts/aep.mjs usage` reports tokens, active time and sub-agents per
session from Claude Code's transcripts, so you can see what your runs cost.

---

## 🗂️ Repository layout

What AEP installs:

```
.aep/
  protocol.md skills/ agents/ templates/ scripts/   AEP's, replaced by upgrades
  rules/ contexts/ references/                      yours
  visions/<slug>.md                                    a vision and its effort map
  efforts/<n>-<slug>/spec.md                         one change
  friction.md  index.md
  scratch/  worktrees/                               local, gitignored
~/.aep/  profile.md  references/                     yours, shared by every project
```

This repository is both AEP's source and one of its users:

```
specs.md                  the specification
AGENTS.md                 the entrypoint
src/                      everything that ships: protocol, skills, agents,
                          templates, scripts, seeds, and the runtime adapters
.claude-plugin/           the marketplace that publishes the Claude Code plugin
.aep/                     this repository's own installation
```

> [!WARNING]
> **`src/` is the source and `.aep/` is output.** Change AEP in `src/`, then
> reinstall.

---

## 🛠️ Working on AEP itself

No package manifest and no dependencies; every script is plain Node ESM.

```bash
node src/scripts/verify.mjs        # the suite: payload, budgets, install, open/close, guard, usage, upgrade
node src/scripts/adapters.mjs      # regenerate the committed adapters
node .aep/scripts/aep.mjs check    # validate an installed tree
```

Agents working here start at [`AGENTS.md`](AGENTS.md).

---

## 🙏 Prior work

AEP 1 to 4 took the specify, plan, tasks, implement spine from
[GitHub's Spec Kit](https://github.com/github/spec-kit) and the composable skill
shape from [mattpocock/skills](https://github.com/mattpocock/skills). AEP 5 keeps
the idea of a spec as the definition of done and drops the rest of the
ceremony, following Anthropic's guidance for current Claude models and what we
measured in real runs. No code or prose is vendored from either project.

---

## 📄 Licence

Apache 2.0. See [LICENSE](LICENSE).
