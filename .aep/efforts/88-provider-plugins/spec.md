---
status: accepted
title: A plugin for every provider
effort: high
merge: human
bypass: never
allow: []
reviewed: de41fbf3e7323171ad1685b11b676ba4e6c8c0a6
rounds: 1
---

# Outcome

AEP 5.7.1 has a finished plugin for each of Claude Code, Codex and Antigravity.
Each installs from a checkout or from GitHub with one to three commands an agent
can run, carries all it needs, shows AEP's icon, and could be published as it
stands. Nothing is published.

The documentation says so, and no page names pstack any more.

# Context

- The human asked for "premade plugins for each provider and adapters
  respectively ready to be published like how we have Claude plugin ready to be
  published but can be used locally now", "ready to publish but not published
  and easy to install when an agent tries to install it", docs updated after,
  the icon in GitHub, the README and every plugin, and "remove mention of pstack
  since it was inspired not taken directly". Version 5.7.1.
- The list began wider and the human cut it: "for now just support antigravity,
  claude code, codex since others are just not worth it".
- Issue #83 is the publishing itself, which stays the human's.
- The open standard is Agent Plugins (agent-plugins.org). Codex reads it, and
  refuses any version but 1.0.0. Antigravity and Claude Code have their own.
- A defect this replaces: the Claude plugin installed from GitHub cannot run
  `/aep:install`, because its wrapper points two levels above the plugin, which
  the plugin cache does not hold.
- AEP's text against pstack's 643 files: no shared run of eight words or more.

# Constraints

- Nothing is published, submitted, released or merged.
- No plugin is installed in any runtime, a throwaway home included: the human
  said "don't install it". Validators, the runtime's source and the hooks' own
  commands are the evidence.
- The Claude plugin keeps its names (`/aep:effort`) and its hooks' behaviour.
- Generated packages are produced from one source, and the suite proves it.

# Checks

- [ ] Every plugin holds its whole distribution and points at nothing outside its own folder; the suite asserts it and is shown to fail when it does not.
- [ ] From a copy of each plugin alone, its install script sets up a new repository, and a second run changes nothing.
- [ ] Antigravity's own validator passes its plugin under `--strict`, and Claude's passes its plugin and marketplace.
- [ ] Codex's manifest, hooks and commands agree with Codex's source at a named release.
- [ ] The guard stops a force-push in Codex and Antigravity: run by each plugin's own command with that runtime's documented event, the answer is one the runtime obeys.
- [ ] One page gives the install commands per runtime, local and from GitHub, without prompts; the suite asserts every plugin has its part.
- [ ] The icon is in every plugin and the README, and a 1280 by 640 social preview is ready to upload.
- [ ] No shipped text, page or script names pstack, past efforts' records aside; the suite asserts it.
- [ ] README, specs.md, CONTRIBUTING.md, AGENTS.md and CHANGELOG.md describe 5.7.1 as built.
- [ ] The whole suite, the manifest check and `aep check` pass.

# Out of scope

- Publishing anywhere, and any provider account or submission form.
- Grok Build, OpenCode, GitHub Copilot CLI, Muse Code and Cursor, cut by the human.
- Whether this repository or the human's home keeps a `CLAUDE.md`.

# Decisions

- One self-contained plugin per runtime under `src/adapters/`, generated, rather than one folder all of them share: Antigravity and the standard both claim a root `hooks.json` in different formats, agent files differ, and only some namespace skills.
- Each plugin carries the distribution in `aep/`. Copies cost little in git, which stores equal files once, and it is the only layout every runtime's cache keeps working.
- The hooks keep one implementation. A small bridge turns each runtime's event into the one shape they read, and their answer into one the runtime obeys.
- Where a runtime cannot ask the human from a hook, the guard refuses and says that the human runs it or grants it.
- `--adapters opencode` and `--adapters agents` stay, since repositories use them; only the committed OpenCode folder goes.

# Needs you

- Publishing each plugin, when you want it (#83).
- Uploading `.github/social-preview.png` under the repository's Settings, Social preview: GitHub has no API for it.
