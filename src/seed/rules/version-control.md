---
use-when: "committing, branching, opening an effort, or preparing work to land"
---

# Version control

This file is yours. AEP seeded it with what it detected or assumed; correct
anything this repository does differently. Its settings, such as the gate
and the base branch, are in `settings.md`.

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
