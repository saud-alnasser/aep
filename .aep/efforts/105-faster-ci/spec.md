---
status: accepted
title: Faster CI, merge risk and calmer screens
effort: medium
merge: auto             # the human's usual answer for this project, written by aep open
bypass: allowed          # the human's usual answer for this project, written by aep open
product: effort           # the human's usual answer for this project, written by aep open
allow: []
time: "2h (five text additions with their assertions, a split CI measured on real runs, two review rounds and the long suite)"
---

# Outcome
Every project that runs AEP can have its CI made at least twice as fast, aiming for four times, without paying for it.
A pull request says how risky its merge is. Agents build screens by the human's own list where it holds for everyone.
A Claude project's conversation closes the threads that are finished. A project can keep one short page of what could
attack it, which reviews read. Ships as 5.15.0.

# Context
The human, 2026-12-24: "I am tired of our CI being so slow. I know we can make it at least 2x faster. Aim for 4x. Find
places to break things up and parallelize. If we're still on stock Github Actions or something similarly slow, evaluate
faster platforms", and "add in the template risk of merging, auto merging, low, medium, high"; both for a version 5
release. Their list of UI rules is weighed against `ui.md`. "You sometimes not stop idle threads. Maybe we can make AEP
guide you towards it."

AEP's own CI is one job that runs its 74 sections one after another: 5m18s to 6m52s on 2026-12-24.

# Constraints
- Nothing here changes what may merge by itself.
- A paid runner is only ever an option the human picks; the default costs nothing more.
- No check is dropped, skipped or weakened to make CI faster, and a required check keeps its name.
- The word budgets of `specs.md` stand.
- It lands no earlier than three days after the release before it (`rules/releases.md`).

# Checks
- [ ] The CI skill leads to a page that measures first, says where the time goes, splits within one machine before adding machines, compares faster runners with their cost, and proves that the same checks still run
- [ ] AEP's own CI, made faster by that page: at least 2x, aiming for 4x, from a pull request's push to its verdict, before and after on the same kind of run, with the minutes used and the same number of assertions
- [ ] A section that fails in one part of the split run fails the required check: seen on a real run or by running the same commands
- [ ] A pull request body has its merge risk, low, medium or high with why, where it is read first; the page says how to choose it, and nothing in `aep land` or the guard reads it
- [ ] Each of the human's UI points is in `ui.md`, already there, or left out with its reason under `# Decisions`
- [ ] The guide card tells the conversation which threads are finished and can be resolved, and which only wait
- [ ] The threat page: how to write a short one, checked against the source, that never clears a finding; the reviewer reads it, and `aep review` asks whether it still holds when its files change
- [ ] Each new assertion fails with its subject broken; `specs.md`, the changelog and the generated plugins agree; the whole suite and `aep check` pass

# Out of scope
Version 6. The old project cards, which another thread handles. The permission questions, which 5.14.1 handles.

# Proposed
The threat page. The human asked which token ideas are widely accepted good practice; the project's conversation chose
to add the one that is. It is a page and two sentences, so it can be dropped before the merge.

# Decisions

# Needs you
