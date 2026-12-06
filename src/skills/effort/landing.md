---
use-when: "an effort's checks and review are done, and its branch is to become a pull request ready to merge, or merged where the spec says merge: auto"
---

# Landing an effort

Ready for review means mergeable as it stands, against today's base. Do these
in order.

## 1. Up to date

Fetch, then merge in what the pull request merges into: the default branch's
remote copy, or the branch of the unmerged effort it stacks on. Resolve per
`[[skills/effort/conflicts]]`, run the checks again, and commit. Merge, never
rebase: a pushed branch is never rewritten, so nothing is force-pushed and
review threads keep their place. `aep close` refuses a branch that is behind.

## 2. Close and mark ready

Run `aep close <effort>`, then finish the pull request per
`[[skills/effort/tracker]]`: its body, a push, and ready for review. Confirm
GitHub agrees it can merge: `gh pr view <branch> --json mergeable,mergeStateStatus`.
`CONFLICTING` or `BEHIND` sends you back to step 1 (`aep open <effort>`
re-enters it).

## 3. Merge, only under `merge: auto`

With `merge: human`, the default, stop at ready and report. The human merges.

`merge: auto` in the spec is the human's grant, given when the effort started
or with its vision. It lets the effort merge itself once the repository's own
gate passes, never past it:

1. Wait for the required checks:
   `gh pr checks <branch> --required --watch --fail-fast`. A failure is yours:
   fix it, push, and wait again.
2. Merge with the runtime's merge tool, or
   `gh pr merge <branch> --squash --delete-branch` as a command of its own.
   Either way the guard asks the forge which commits merge and reads the grant
   there, so push and fetch first. An auto-merge, `--admin`, or a merge chained
   after other commands is asked of the human; never go around a rule.
3. If it merged, tidy (below) and report the commit. If it was refused
   because the base moved, go back to step 1. If a rule wants something only a
   person gives (an approval, a resolved thread from someone else), leave it
   ready and say so.

An effort stacked on an unmerged one merges only after that one has merged and
its own pull request targets the default branch.

## 4. Tidy once merged

Whoever merged it, as soon as you learn it merged (your own merge, a wake from
the runtime, the human saying so), run `aep close <effort>` once more, from the
main checkout. On a merged effort it removes any worktree left on its branch,
deletes the local branch, and fast-forwards the local default branch. It keeps
a worktree with uncommitted changes and says so: look before you discard
anything.

## Report

The pull request, its state (ready, or merged with its commit), and anything
the human must still do.
