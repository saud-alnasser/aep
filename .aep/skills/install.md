---
use-when: "a repository has no .aep/ directory and should start running AEP"
---

# /aep:install: join a repository to AEP, once

Run once per repository. Everything after that, upgrades included, is
`[[skills/manage]]`. If the repository already has `.aep/`, or a 1.x or 2.x
layout under `.claude/`, stop and hand over to `/aep:manage`: those upgrade,
never install.

## Finding the distribution

The installer lives in AEP's source, in `src/scripts/install.mjs`. Under Claude
Code, the source is the `src/` folder of the `aep-marketplace` entry's
`installLocation` in `~/.claude/plugins/known_marketplaces.json`. Elsewhere, it
is a clone of the AEP repository. Call that folder `<aep>` below.

## Install

```
node <aep>/scripts/install.mjs --into <repository>
```

It writes AEP's files, seeds `AGENTS.md`, `rules/version-control.md` and
`contexts/repository.md` only where missing, and writes `.aep/.gitignore`. Then:

1. Correct `rules/version-control.md` against the repository's real history and
   remote: base branch, commit convention, `tracker:`, `stack:`, `setup:` (the
   command that prepares a fresh worktree, such as `pnpm install`).
2. Fill `contexts/repository.md`: what this repository is, its areas, where to
   start reading. Facts only.
3. Write `AGENTS.md`'s first line: what this repository is.
4. Offer the runtime adapters the repository needs (`--update --adapters
   claude`, `opencode`, or `agents`), saying what each writes; files outside `.aep/` are
   the repository's, so ask. Offer none for a runtime whose plugin already
   carries the skills.
5. Where `tracker:` is on, offer `/aep:labels` and the label job, which keeps
   `status:`, `size:` and the diff's flags in step with each pull request
   (`--update --automation <forge> --dry-run` shows exactly what it writes). Create
   nothing without a yes. Record a refusal of the label job in
   `rules/version-control.md`, starting with this sentence exactly, so later
   runs do not offer it again: `The merge-time status job is declined.`
6. `node .aep/scripts/aep.mjs check`, and report.

No reference files are seeded: references are written when an agent learns
something (`[[skills/learn]]`).

## Report

What was written, what the human must still decide (adapters, tracker, the
label job), and the next step: `/aep:vision` for anything bigger than one
pull request, `/aep:effort` for one change.
