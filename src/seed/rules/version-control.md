---
use-when: "committing, branching, opening an effort, or preparing work to land"
# none, github, or gitlab. none: no issue, pull request, label, or forge call.
tracker: none
# Run in every new worktree before work starts, e.g. pnpm install --frozen-lockfile.
setup: ""
# In a worktree a runtime created: auto skips setup where the runtime declares
# its own; aep always runs it; runtime leaves it to the runtime.
runtime-setup: auto
# true where changes are stacked: a new effort branches from the current branch.
stack: false
# The branch merges land on. Empty: the remote's default branch, then main or
# master. The guard asks before any push to it.
base: ""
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

## Commits

Conventional Commits, `type(scope): summary`, unless the history shows
otherwise. One logical change per commit. Say what capability changed and why,
never a file-by-file account. Never `--no-verify`; a failing hook is a finding.

## Branches

An effort's branch is named for its directory, `<number>-<slug>`, and is created
by `aep open`. With `stack: false`, it starts from the default branch's tip; an
effort that needs another's unmerged work stacks on it with `--on`. With
`stack: true`, it starts from the current branch.

## Where the closing keyword goes

| This repository | `Closes #<issue>` goes |
| --- | --- |
| merges branches through pull requests | in the pull request body, never in a commit |
| submits stacked changes | on the commit that merges last; the rest carry `Refs #<issue>` |
