---
name: aep-review
description: Fresh eyes on the whole change. Use when a finished effort, a branch, or a diff needs judging before it goes to the human, or the human asks for a review.
metadata:
  aep: adapter
  canonical: .aep/skills/review.md
---

If `.aep/skills/review.md` does not exist, or `.aep/protocol.md` declares a `version:` below 5, this repository does not run this release of AEP.
With no `.aep/` at all, offer `/aep-install`.
With an older `.aep/`, or a 1.x or 2.x layout under `.claude/`, offer `/aep-manage`.
Do not improvise the skill.

Otherwise: Read `.aep/skills/review.md` and follow it exactly. That file is the skill; this one only routes to it.
