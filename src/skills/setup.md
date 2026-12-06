---
use-when: "installing AEP in a repository, upgrading it to the running release, asking what AEP is, cleaning stale AEP files, or measuring what AEP runs cost"
---

# /aep:setup: install, upgrade, explain, measure

## Finding the distribution

The installer lives in AEP's source, in `src/scripts/install.mjs`. Under Claude
Code, the source is the `src/` folder of the `aep-marketplace` entry's
`installLocation` in `~/.claude/plugins/known_marketplaces.json`. Elsewhere, it
is a clone of the AEP repository. Call that folder `<aep>` below.

## Install

For a repository with no `.aep/` (check for a 1.x or 2.x layout first; those
upgrade, never install):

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
4. Offer the runtime adapters the repository needs (`--adapters claude`,
   `opencode`, or `agents`), saying what each writes; files outside `.aep/` are
   the repository's, so ask. Offer none for a runtime whose plugin already
   carries the skills.
5. Where `tracker:` is on, offer the label set and the merge-time job
   (`--automation <forge> --dry-run` shows exactly what it writes). Create
   nothing without a yes. Record a refusal of the merge-time job in
   `rules/version-control.md`, starting with this sentence exactly, so later
   runs do not offer it again: `The merge-time status job is declined.`
6. `node .aep/scripts/aep.mjs check`, and report.

No reference files are seeded: references are written when an agent learns
something (`[[skills/learn]]`).

## Upgrade

When the plugin or a session notice says the repository declares an older
release:

```
node <aep>/scripts/install.mjs --into <repository> --update
```

It replaces AEP's files and never touches the repository's. From 4.x, follow
`[[skills/setup/upgrade-4]]`. Then read the changelog's upgrade notes for every
release in between, apply what they ask of the repository's own files, run
`aep check`, and commit the upgrade as one change.

## What AEP is (help)

Answer from `protocol.md`: the rules, who decides what, and the loop. Point the
human at `/aep:goal` for anything bigger than one pull request and
`/aep:effort` for one change. Keep it to a screen.

## Prune

When `.aep/` has drifted: run `aep check`, then fix what it reports. Look for
contexts and references the source contradicts, references whose version no
longer matches, rules nobody follows or that restate the protocol, goals marked
active with every effort closed, and effort scratch left behind. Correct or
delete each, in one commit, and list what went.

## Measure

```
node .aep/scripts/aep.mjs usage [--since <date>] [--session <id>]
```

Reports weighted tokens, active time and sub-agents per session from Claude
Code's transcripts. Use it to compare releases, to find which efforts cost the
most, and to decide what AEP should stop doing. Weights: input 1, cache write
1.25, cache read 0.1, output 5.

## Import memory

When the human asks, fold runtime memory files (for Claude Code,
`~/.claude/projects/*/memory/*.md`) into AEP's homes: standing preferences into
`~/.aep/profile.md`, tool and machine facts into `~/.aep/references/`, project
decisions into the repository's rules, contexts or goals. Show the plan first;
move nothing the human did not agree to; leave the originals for the human to
delete.
