---
use-when: "committing, branching, opening an effort, or preparing work to land"
# none, github, or gitlab. none: no issue, pull request, label, or forge call.
tracker: none
# Run in every new worktree before work starts, e.g. pnpm install --frozen-lockfile.
setup: ""
# The check a finished change has to pass, e.g. pnpm check: the command CI runs,
# or its fast part. aep close and land refuse until it passes, and the Stop hook
# runs it before a turn ends on a finished effort. Read from the base branch, so
# a change cannot choose the command that judges it. Empty: none. Keep it under nine minutes.
gate: ""
# In a worktree a runtime created: auto skips setup where the runtime declares
# its own; aep always runs it; runtime leaves it to the runtime.
runtime-setup: auto
# true where changes are stacked: a new effort branches from the current branch,
# where the effort's spec or vision grants allow: [stack].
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
# Hours before aep status and close trim what Cargo superseded in an open
# effort's target: older copies of executables and their debug files in deps,
# and stale incremental caches. Libraries are never trimmed. 0 never.
trim-after: 6
# Every folder outside the checkout the project writes, such as a build's
# target-dir or a cache: its path, what writes it, and the command that frees
# it, run in the main checkout after AEP removes worktrees (their paths in
# AEP_REMOVED). Agents write nowhere else outside, and aep status flags folders
# no entry declares. For example:
# outside:
#   - path: D:/build
#     owner: tools/cargo/target.mjs
#     cleanup: node tools/cargo/clean-stale.mjs
---

# Version control

This file is yours. AEP seeded it with what it detected or assumed; correct
anything this repository does differently. `aep.mjs` reads the settings above.

## What an agent may do

| Without asking | Only when the human allows it |
| --- | --- |
| commit, branch, local rebase, worktrees, local tags | push anything; open a pull request |
| read remotes: fetch, the forge's read commands | merge, release, publish, push tags, force-push |

Where the human allows pushing the effort branch and opening its draft pull
request (for a vision, or in this rule), say so here, for example: "For an effort
the human opened, the agent pushes the effort branch and opens a draft pull
request, and marks it ready at the close." Merging stays with the human.

*Why the line sits there: a commit is reversible in this clone; what leaves it
may not be.*

## Outside the checkout

Agents write inside the checkout, its worktrees, the AEP home and the OS temp
dir. A build that needs a folder elsewhere gets an `outside:` entry here first,
with an owner and a cleanup, so close can free it and no folder appears at a
drive root that nobody owns.

## Commits

Conventional Commits, `type(scope): summary`, unless the history shows
otherwise. One logical change per commit. Say what capability changed and why,
never a file-by-file account. Never `--no-verify`; a failing hook is a finding.

## Branches

An effort's branch is named for its directory, `<number>-<slug>`, and is created
by `aep open`. With `stack: false`, it starts from the default branch's tip.
With `stack: true`, it starts from the current branch. An effort that needs
another's work waits for it to merge: stacking on unmerged work, with `--on`
or `stack: true`, needs the human's `allow: [stack]` in the effort's spec or
its vision file.

## Where the closing keyword goes

| This repository | `Closes #<issue>` goes |
| --- | --- |
| merges branches through pull requests | in the pull request body, never in a commit |
| submits stacked changes | on the commit that merges last; the rest carry `Refs #<issue>` |
