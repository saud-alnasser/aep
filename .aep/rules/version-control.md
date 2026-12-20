---
use-when: "committing, branching, opening an effort, or preparing work to land"
# none, github, or gitlab. none: no issue, pull request, label, or forge call.
tracker: github
# Run in every new worktree before work starts. Nothing to install here.
setup: ""
# What a finished change has to pass here before it closes or lands, read from
# main. The fast part of CI, in seconds; the whole suite takes about ten minutes
# on Windows, so run it yourself and let CI require it.
gate: "node src/scripts/manifest.mjs --check && node src/scripts/verify.mjs --section adapters && node .aep/scripts/aep.mjs check"
# In a worktree a runtime created: auto skips setup where the runtime declares
# its own; aep always runs it; runtime leaves it to the runtime.
runtime-setup: auto
# true where changes are stacked: a new effort branches from the current branch.
stack: false
# The branch merges land on. Empty: the remote's default branch, then main or
# master. The guard asks before any push to it.
base: ""
# Free space, in GB, on the drive holding .aep/worktrees/: below disk-floor no
# worktree is made, below disk-warn each one warns. 0 turns either off;
# AEP_DISK_FLOOR and AEP_DISK_WARN override them on one machine.
disk-floor: 50
disk-warn: 100
# Isolated builder worktrees per effort (aep builder). Builders share the
# effort's worktree by default; 0 means they always do.
builder-worktrees: 1
# On Windows: warn, or required, which refuses to make a worktree while
# Windows long paths are off. AEP never maps a drive letter instead.
long-paths: warn
---

# Version control

This file is ours. Corrected against this repository's history and remote:
GitHub issues and pull requests, squash-merged into `main`, one effort per pull
request. `aep.mjs` reads the settings above.

## What an agent may do

| Without asking | Only when the human allows it |
| --- | --- |
| commit, branch, local rebase, worktrees, local tags | merge, release, publish, push tags, force-push |
| read remotes: fetch, `gh pr view`, `gh issue list` | push to `main` |
| **push the effort branch, open its draft pull request, mark it ready at the close** | force-pushing a branch someone else may hold |

For an effort the human opened, the agent pushes the effort branch and opens a
draft pull request without asking, and marks it ready when the effort closes
with every check ticked and the branch up to date with `main`. A draft is
reversible; a merge is not. Merging stays with the human, unless the effort's
spec or its vision says `merge: auto`: then the agent lands it with `aep land`
once the required checks pass. This repository grants no `bypass:`; `--admin`
stays the human's.

*Why the line sits there: a commit is reversible in this clone; what leaves it
may not be.*

## Commits

Conventional Commits, `type(scope): summary`, where the scope names the surface
changed (`protocol`, `effort`, `vision`, `write`, `tracker`, `spec`). Say what
capability changed and why, never a file-by-file account. One logical change
per commit. Never `--no-verify`; a failing hook is a finding.

The pull request title becomes the squash commit on `main`, so it follows the
same form, and `📝 pull request title` checks it.

## Branches

An effort's branch is named for its directory, `<number>-<slug>`, and is created
by `aep open` from `main`'s tip. An effort that needs another's work waits for
it to merge; it stacks on unmerged work with `--on` only under the human's
`allow: [stack]`, in its spec or its vision file.

## Where the closing keyword goes

`Closes #<issue>` goes in the pull request body, never in a commit: this
repository merges branches through pull requests. A part of an issue says
`Refs #<issue>`.

Check `git show --stat` after any amend; an amend can pick up files nothing
staged.

## Pull request descriptions

The shape in `[[templates/pull-request.template]]`, plus one line in the risk
section: the release the change cuts.

`[[references/git]]` has the invocations; `[[references/build]]` has the checks
that must pass before a commit.
