---
name: aep-learn
description: Write it down once. Use when you had to look something up about a tool, an area of the code, or the human's preferences, and the next agent should not have to look again.
metadata:
  aep: adapter
  canonical: .aep/skills/learn.md
---

Read `.aep/skills/learn.md` and follow it exactly. That file is the skill; this one only routes to it.

If `.aep/skills/learn.md` does not exist, this repository does not run this release of AEP.
With no `.aep/` at all, offer `/aep-install`.
With an older `.aep/`, or a 1.x or 2.x layout under `.claude/`, offer `/aep-manage`.
Do not improvise the skill.
