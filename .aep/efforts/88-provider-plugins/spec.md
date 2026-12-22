---
status: implemented
title: A plugin for every provider
effort: high
build: 2
reviewed: 2f8bac83ba3486ffad001b238ce23e3e9dac42f3
rounds: 2
review: 4 rounds over 2 builds, every finding fixed
merge: auto
bypass: never
allow: []
---

# Outcome

AEP 5.7.1 has a finished plugin for each of Claude Code, Codex, Antigravity and
Grok Build. Each installs from a checkout or from GitHub with one to three
commands an agent can run, carries all it needs, shows AEP's icon, and could be
published as it stands. Nothing is published.

A project needs only `AGENTS.md`: AEP writes no `CLAUDE.md`, and an upgrade
offers to delete one that holds nothing but the import.

The documentation says so, and no page names pstack any more.

# Context

- The human asked for "premade plugins for each provider and adapters
  respectively ready to be published like how we have Claude plugin ready to be
  published but can be used locally now", "ready to publish but not published
  and easy to install when an agent tries to install it", docs updated after,
  the icon in GitHub, the README and every plugin, and "remove mention of pstack
  since it was inspired not taken directly". Version 5.7.1.
- The list began wider and the human cut it: "for now just support antigravity,
  claude code, codex since others are just not worth it", then "also support
  grok build".
- Grok Build's source is public. Its own command-line tool checks a plugin folder
  without installing it.
- The human then granted this merge, and the installs after it: "after you are
  done and merge, and update my local plugins and install all plugins for each
  provider in my system".
- On `CLAUDE.md`, in the human's words: "maybe we don't need claude.md locally or
  globally", later "we have only single global agents.md not claude.md", and "is that
  in our plan to just use agents.md in a project ?", "and also globally use
  agents.md". Claude Code reads `AGENTS.md` by itself since 2.1.277, where no
  `CLAUDE.md` or `CLAUDE.local.md` is in the working directory or above it
  (https://code.claude.com/docs/en/memory); a fresh session in a repository with
  `AGENTS.md` alone was given its text.
- Issue #83 is the publishing itself, which stays the human's.
- The open standard is Agent Plugins (agent-plugins.org). Codex reads it, and
  refuses any version but 1.0.0. Antigravity and Claude Code have their own.
- A defect this replaces: the Claude plugin installed from GitHub cannot run
  `/aep:install`, because its wrapper points two levels above the plugin, which
  the plugin cache does not hold.
- AEP's text against pstack's 643 files: no shared run of eight words or more.

# Constraints

- Nothing is published, submitted or released.
- Until the merge no plugin is installed in any runtime, a throwaway home
  included: the human said "don't install it". Validators, the runtime's source and the hooks' own
  commands are the evidence.
- The Claude plugin keeps its names (`/aep:effort`) and its hooks' behaviour.
- Generated packages are produced from one source, and the suite proves it.

# Checks

- [x] Every plugin holds its whole distribution and points at nothing outside its own folder; the suite asserts it and is shown to fail when it does not. Evidence: `verify.mjs --section plugins`, which bends a plugin five ways and catches each.
- [x] From a copy of each plugin alone, its install script sets up a new repository, and a second run changes nothing. Evidence: the same section, for all four.
- [x] Antigravity's own validator passes its plugin under `--strict`, Grok Build's passes its plugin, and Claude's passes its plugin and marketplace. Evidence: run on the final code: Claude Code 2.1.353, Antigravity 1.6.1, and Grok Build's command-line tool.
- [x] The manifests, hooks and commands of Codex and Grok Build agree with each one's source at a named commit. Evidence: Codex at `aef47d8`, Grok Build at `2bdd1d6`.
- [x] The guard stops a force-push in Codex, Antigravity and Grok Build: run by each plugin's own command with that runtime's documented event, the answer is one the runtime obeys. Evidence: made-up events through each plugin's own command, in the `plugins` section.
- [x] One page gives the install commands per runtime, local and from GitHub, without prompts; the suite asserts every plugin has its part. Evidence: `INSTALL.md`, written by `plugins.mjs` and held to it by `--check`.
- [x] The icon is in every plugin and the README, and a 1280 by 640 social preview is ready to upload. Evidence: held by `plugins.mjs --check` and the suite.
- [x] No shipped text, page or script names pstack, past efforts' records aside; the suite asserts it. Evidence: the `woven` section, shown to fire on a planted mention.
- [x] An install or upgrade creates no `CLAUDE.md`, whatever its flags; `aep upgrade` offers to delete one that is only the import, and not where another file would then hide `AGENTS.md`. Evidence: the `entrypoint` and `leftovers` sections.
- [x] README, specs.md, CONTRIBUTING.md, AGENTS.md and CHANGELOG.md describe 5.7.1 as built. Evidence: read against the build; `readme` and `links` pass.
- [x] The whole suite, the manifest check and `aep check` pass. Evidence: The whole suite ran on the final code: 3204 passed, 0 failed. The manifest check and `aep check` pass.

# Out of scope

- Publishing anywhere, and any provider account or submission form.
- OpenCode, GitHub Copilot CLI, Muse Code and Cursor, cut by the human.
- The human's own global instruction files, which follow the merge.

# Decisions

- One self-contained plugin per runtime under `src/adapters/`, generated, rather than one folder all of them share: Antigravity and the standard both claim a root `hooks.json` in different formats, agent files differ, and only some namespace skills.
- Each plugin carries the distribution in `aep/`. Copies cost little in git, which stores equal files once, and it is the only layout every runtime's cache keeps working.
- The hooks keep one implementation. A small bridge turns each runtime's event into the one shape they read, and their answer into one the runtime obeys.
- Where a runtime cannot ask the human from a hook, the guard refuses and says that the human runs it or grants it.
- `--adapters opencode` and `--adapters agents` stay, since repositories use them; only the committed OpenCode folder goes.
- Build 2: the human's word on `CLAUDE.md` came after build 1's first review, and changes the outcome.
- `CLAUDE.md` is offered for deletion, never deleted by the installer: a team still on an older Claude Code needs it.

# Needs you

- Publishing each plugin, when you want it (#83).
- Uploading `.github/social-preview.png` under the repository's Settings, Social preview: GitHub has no API for it.
