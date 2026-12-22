---
status: implemented
title: Closing after a squash merge
effort: medium
review: 2 rounds; round 1 3 Important (2 fixed, 1 by removing open-time stamping), round 2 1 Important fixed and 1 pre-existing fixed; Nits fixed where cheap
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

- [x] A test squash-merges a branch whose spec says `accepted`, then runs
  `aep close`: it closes as merged, removes worktree and branch: `verify.mjs --section merged` "early" fixture passed (fails on 5.4.0's code), plus a later stamp and a late deletion.
- [x] A branch with unmerged changes still refuses, as before: the "unmerged" fixture refuses with "is behind main", and the "late" and "dropped" fixtures keep their branch and worktree.
- [x] Main's 75-effort-levels spec reads `status: implemented`: stamped in this branch (`.aep/efforts/75-effort-levels/spec.md`); true on main once #77 merges.
- [x] Version 5.4.1 with a changelog entry; verify and `aep check` pass: full `verify.mjs` 2079 passed, 0 failed; `aep check` 0 failures.

# Decisions

- Squash detection stays git only: a commit on the base, past the merge base and touching the effort's spec, that reads as the branch tip in every changed file. No forge call, so `status` in a hook stays offline.
- The carrying commit is preferred over the first stamped one, so a stamp a later change writes is not taken for the merge (review 1).
- `squashCommit` returns at once where the base lacks the spec (`cat-file -e`), so open efforts cost one git call in the status hook, as before (review 1).
- No stamp at `aep open`: built, then removed. Any pull request that changes another effort's spec carries no merge grant (`aep land` and the guard), so it would have stopped every later effort's `merge: auto` (review 1).
- Check 1 no longer says close "stamps `implemented`": close cannot write the default branch (pushing the base is the human's), and stamping from the next effort voids its grant, as above. The base's copy stays `accepted`; see # Needs you. No third review round for this rewording: it removes a clause that could not be met, and changes nothing built.
- Review 2: every file the branch's own commits touched counts, not only the net diff, so a late commit that deletes or reverts a file is not lost; and `carriedBy` keeps a branch git cannot compare with the base (pre-existing, fixed now per the profile).
- Not done: letting a stamp-only change of another spec keep the grant. It loosens the guard's merge check, and the auto-mode classifier refused it as weakening oversight; that is the human's call.

# Needs you

- Merge #77 by hand. Its stamp of 75-effort-levels (check 3) changes another effort's spec, so neither `aep land` nor the guard reads a merge grant from it, despite `merge: auto`. Or say to split the stamp into its own pull request and let the close fix merge on its own.
- A squash merge before close ran leaves that effort's spec `accepted` on the default branch, and nothing stamps it afterwards. Fixing that needs either a grant rule that allows a stamp-only change, or `implemented` read from the spec being on the default branch; a later effort, if wanted.
