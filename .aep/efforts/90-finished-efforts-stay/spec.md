---
status: implemented
title: Finished efforts stay
effort: low
time: 30m
merge: human
bypass: never
allow: []
took: 3m
---

# Outcome

A fresh start keeps every finished effort and brings its spec to this release's
format. This repository has its 13 finished efforts back, in that format.

# Context

5.8.0's fresh start told an agent to delete finished efforts, and #89 did so
here. The human, 2026-12-22: "fresh don't mean delete old finished specs just
update their format to match v5.8". The files are whole at `2710718`.

# Constraints

- What an old spec recorded stays: its outcome, decisions, checks, evidence and
  dates. Nothing is invented for a section it never had.

# Checks

- [x] No page AEP ships tells an agent to delete a finished effort, and the suite fails if one does: `fresh.md` step 3 now keeps them; the `upgrade` section has the test, and its pattern matches 5.8.0's own sentence
- [x] The 13 efforts are back with every line of their bodies as it was at `2710718`, and each has a title and only fields this release knows: a comparison of every body with `2710718` found no difference; `aep check` accepts the frontmatter
- [x] `aep check` reports no failures, and the suite passes: `aep check`: 87 artifacts, 0 failures; the 8 sections this touches: 0 failed; the whole suite runs as `integration` on the pull request

# Out of scope

- The other projects: their own upgrade threads were told the same.

# Decisions

- **Only the frontmatter of the 13 changes.** Their sections already have this release's
  names and order. `stage:` goes, since a finished effort has none, and a level or a
  review the old spec never had is left out rather than guessed.
- **`86-claude-best-practices/notes/plan.md` stays beside its spec**, as it was.
