---
status: accepted
title: A plugin for every provider
effort: high
merge: human
bypass: never
allow: []
---

# Outcome

AEP 5.7.1 has a finished plugin for each coding agent people use: Claude Code,
Codex, Antigravity, Grok Build, GitHub Copilot CLI, Cursor and OpenCode, and a
plain one in the open Agent Plugins format for every other client. Each installs
from this checkout today with one or two commands an agent can run, carries all
it needs, and could be published as it stands. Nothing is published.

The documentation says so, and no page credits pstack any more.

# Context

- The human asked for "premade plugins for each provider and adapters
  respectively ready to be published like how we have Claude plugin ready to be
  published but can be used locally now", "following the known standard on how
  to support multiple providers", "ready to publish but not published and easy
  to install when an agent tries to install it", docs updated after, and "remove
  mention of pstack since it was inspired not taken directly". Version 5.7.1.
- Issue #83 is the publishing itself, which stays the human's.
- The standard is Agent Plugins 1.1.0 (agent-plugins.org): a root `plugin.json`,
  `skills/`, `hooks.json`, and nothing resolved outside the plugin's own root.
- A defect this replaces: the Claude plugin installed from GitHub cannot run
  `/aep:install`, because its wrapper points two levels above the plugin, which
  the plugin cache does not hold.
- AEP's text against pstack's 643 files: no shared run of eight words or more.

# Constraints

- Nothing is published, submitted, released or merged.
- The human's own Codex, Antigravity, OpenCode, Cursor and Claude settings are
  not touched: every real install runs in a throwaway home.
- The Claude plugin keeps its names (`/aep:effort`) and its hooks' behaviour.
- Generated packages are produced from one source, and the suite proves it.

# Checks

- [ ] Every package holds its whole distribution and points at nothing outside its own folder; the suite asserts it and is shown to fail when it does not.
- [ ] From a copy of each package alone, its install script sets up a new repository, and a second run changes nothing.
- [ ] Codex, Claude Code, OpenCode, Copilot CLI and Grok Build, each in a throwaway home, install the plugin from this checkout and list its 13 skills.
- [ ] Antigravity's own validator passes its package under `--strict`, and so do Claude's and Grok's for theirs.
- [ ] The guard stops a push to the base branch in every runtime with hooks: fed each runtime's documented event, the answer is one that runtime obeys.
- [ ] Real Codex, OpenCode, Copilot and Grok sessions against a local stand-in model have that push stopped, or the report says which could not be run.
- [ ] One page gives the install commands per provider, local and from GitHub, without prompts; the suite asserts every provider has its row.
- [ ] No shipped text, page or script names pstack, past efforts' records aside; the suite asserts it.
- [ ] README, specs.md, CONTRIBUTING.md, AGENTS.md and CHANGELOG.md describe 5.7.1 as built.
- [ ] The whole suite, the manifest check and `aep check` pass.

# Out of scope

- Publishing anywhere, and any provider account or submission form.
- Gemini CLI, which Antigravity replaces.
- Whether this repository or the human's home keeps a `CLAUDE.md`.

# Decisions

- One self-contained package per provider under `src/adapters/`, generated, rather than one folder all clients share: Antigravity and the standard both claim a root `hooks.json` in different formats, agent files differ, and only some clients namespace skills.
- Each package carries the distribution in `aep/`. Copies cost little in git, which stores equal files once, and it is the only layout every client's cache keeps working.
- The hooks keep one implementation. A small bridge turns each runtime's event into the one shape they read, and their answer into one the runtime obeys.
- Where a runtime cannot ask the human from a hook, the guard refuses and says that the human runs it or grants it.

# Needs you

- Publishing each plugin, when you want it (#83).
