---
use-when: "committing, branching, opening an effort, or preparing work to land"
# Read by .aep/scripts/aep.mjs. This repository uses GitHub issues and pull
# requests, and stacks with Graphite.
tracker: github
setup: ""
stack: true
---

# Version control

Corrected against this repository's history and remote.

## What an agent may do

| Without asking | Only when the human asks |
| --- | --- |
| commit, amend, branch, local rebase, worktrees, local tags | merging a pull request, draft or ready |
| fetch, `gh pr view`, `gh issue list` | publishing a release, pushing a tag |
| **push the effort branch, open its pull request as a draft, and mark it ready at the close** | force-pushing a branch someone else may hold |

For an effort the human opened, the agent pushes the effort branch and opens a
draft pull request without asking, and marks it ready when the effort closes
with every check ticked. A draft is reversible; a merge is not. Merging stays
with the human.

## Commits

Conventional Commits, `type(scope): summary`, where the scope names the surface
changed (`protocol`, `hooks`, `tracker`, `spec`). Say what capability changed
and why. Never `--no-verify`.

## How work reaches main

A stack, submitted with Graphite (`gt` 1.8.6, trunk `main`), merged bottom-first
by the human. Every effort branch is tracked with `gt track` from the moment it
exists; `gt log --stack` shows the stack. A new effort branches from the branch
you stand on, which is what `stack: true` tells `aep open`. Work that depends on
nothing unmerged starts from `main` as a new stack.

Because a stacked commit reaches `main` only through its own pull request, the
commit that completes the work carries `Closes #<n>`; earlier commits carry
`Refs #<n>`. The pull request body names the issue in prose.

Check `git show --stat` after any amend; an amend can pick up files nothing
staged.

## Pull request descriptions

The shape in `[[templates/pull-request.template]]`, plus one line in the risk
section: the release the change cuts.

`[[references/git]]` has the invocations; `[[references/build]]` has the checks
that must pass before a commit.
