---
version: 2.55.0
source: git --help, verified 2026-12-06
use-when: "running any git operation here — reading state, branching, staging, committing, or working with worktrees"
---

# git

Corrected from the seed against this repository. Plain git; no stacking tool, no
package manager, no CI-driven release.

## Reading state

```sh
git status --porcelain=v1        # machine-readable; empty output means clean
git rev-parse HEAD
git log --oneline -30            # this repository's commit convention lives here
git branch --show-current
```

Line endings are pinned to LF by `.gitattributes`, so a CRLF warning on `git add`
is git normalising as configured — not a defect, and not something to work
around.

## The diff under review

A review's subject is the **working tree**, not only what is committed — work is
reviewed before it is committed, so a commit-range diff alone is empty on the
path that matters most.

```sh
git merge-base main HEAD
git diff $(git merge-base main HEAD)..HEAD    # committed
git diff                                       # unstaged
git diff --staged                              # staged
git ls-files --others --exclude-standard       # untracked
```

Comparing against the merge-base rather than `main` directly keeps commits that
landed on `main` since this work started from being attributed to it.

## Branching

```sh
git branch --list <name>                       # claimed here?
git remote                                     # the remotes, whatever they are called
git config branch.<branch>.remote              # the remote <branch> tracks
git ls-remote --heads <remote> <name>          # claimed elsewhere? fetch first
git switch -c <task-id>-<slug>
```

Never assume a remote's name. Read it from the repository: the only remote,
else the one the default branch tracks, else the current branch's. Here it is
`saud-alnasser`. `aep open` runs this check itself, on the remote it discovers.

**Check both sides before creating.** A claim held elsewhere is never taken.

## Staging and committing

```sh
git add -A
git commit -F <message-file>                   # a file, so the body survives quoting
git commit --amend -F <message-file>
git commit --amend --no-edit                   # keep the message, take the tree
```

Prefer `-F` over `-m` for anything multi-line: quoting rules differ between
shells and mangle the body silently.

**After any amend, check what actually landed:**

```sh
git show --stat HEAD | tail -5
```

An amend here can pick up files no command staged. Verifying costs one command;
discovering it later costs the commit.

## Worktrees

`aep open` and `aep close` create and remove an effort's worktree at
`.aep/worktrees/<effort>`; run them rather than `git worktree` by hand.

```sh
git worktree list --porcelain          # every worktree and the branch it holds
git worktree prune                     # forget worktrees whose directory is gone
```

A branch checked out in one worktree cannot be checked out in another; git
refuses, which is what keeps two sessions off one effort.

## What is never run

`git push` in any form, and anything that publishes as a side effect.
`[[rules/version-control]]` has the boundary and the reason.

## Failure handling

- **A `fatal:` you did not expect means a check was skipped** — treat it as a bug
  in the run, not as the answer to the question you were asking.
- A detached HEAD holds no claim. Do not guess the task from the diff.
- An operation no section above covers is a gap: say so rather than guessing a
  flag (`[[protocol]]`).
