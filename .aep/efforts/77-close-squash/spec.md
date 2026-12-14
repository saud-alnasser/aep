---
status: accepted
effort: medium
merge: auto
bypass: never
allow: []
---

# Outcome

AEP 5.4.1: `aep close` closes an effort whose pull request was squash-merged
before close ran, and 75-effort-levels is stamped `implemented` on main.

# Context

#75 (AEP 5.4) was squash-merged from the vision thread before `aep close` or
`aep land` stamped `status: implemented`. `aep close 75-effort-levels` then
refused: "75-effort-levels is behind saud-alnasser/main". It only counts a
squash merge when main's spec already says `implemented`, yet the landing page
says that whoever merged it should run `aep close`. Its cleanup was done by
hand; main's `.aep/efforts/75-effort-levels/spec.md` still reads
`status: accepted`.

The human, 2026-12-14, said directly in the vision thread: "make sure aep v5.4
is merged and complete" and "also fix the bug found in aep close v5.4.1". This
spec carries that as `merge: auto`.

Suggested fix (git only): count the effort merged when main's tree matches the
branch tip for every file the branch changed, or its pull request is merged on
the forge; then stamp `implemented` and clean up as usual.

# Constraints

- No change to how close treats an effort that is not merged.
- A branch gone from the remote (deleted on merge) still closes.

# Checks

- [ ] A test squash-merges a branch whose spec says `accepted`, then runs
  `aep close`: it closes, stamps `implemented`, removes worktree and branch.
- [ ] A branch with unmerged changes still refuses, as before.
- [ ] Main's 75-effort-levels spec reads `status: implemented`.
- [ ] Version 5.4.1 with a changelog entry; verify and `aep check` pass.
