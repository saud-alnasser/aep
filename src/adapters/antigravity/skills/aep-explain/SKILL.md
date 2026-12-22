---
name: aep-explain
description: Anything, in words and drawn. Use when the human asks what something means, how it works or what a change does, or did not follow an answer; or a plan, a change they will notice or options go to them.
metadata:
  aep: adapter
  canonical: .aep/skills/explain.md
---

If `.aep/skills/explain.md` does not exist, or `.aep/protocol.md` declares a `version:` below 5, this repository does not run this release of AEP.
With no `.aep/` at all, offer `/aep-install`.
With an older `.aep/`, or a 1.x or 2.x layout under `.claude/`, offer `/aep-manage`.
Do not improvise the skill.

Otherwise: Read `.aep/skills/explain.md` and follow it exactly. That file is the skill; this one only routes to it.
