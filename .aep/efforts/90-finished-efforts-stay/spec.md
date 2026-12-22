---
status: accepted
title: Finished efforts stay
effort: low
time: 30m
merge: human
bypass: never
allow: []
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

- [ ] No page AEP ships tells an agent to delete a finished effort, and the suite fails if one does
- [ ] The 13 efforts are back with every line of their bodies as it was at `2710718`, and each has a title and only fields this release knows
- [ ] `aep check` reports no failures, and the suite passes

# Out of scope

- The other projects: their own upgrade threads were told the same.
