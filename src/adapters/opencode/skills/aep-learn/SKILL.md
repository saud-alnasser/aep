---
name: aep-learn
description: Write it down once. Use when you had to look something up about a tool, an area of the code, or the human's preferences, and the next agent should not have to look again.
metadata:
  aep: adapter
  canonical: .aep/skills/learn.md
---

If `.aep/skills/learn.md` does not exist, or `.aep/protocol.md` declares a `version:` below 5, this repository does not run this release of AEP.
With no `.aep/` at all, offer `/aep-install`.
With an older `.aep/`, or a 1.x or 2.x layout under `.claude/`, offer `/aep-manage`.
Do not improvise the skill.

Otherwise: Read `.aep/skills/learn.md` and follow it exactly. That file is the skill; this one only routes to it.
