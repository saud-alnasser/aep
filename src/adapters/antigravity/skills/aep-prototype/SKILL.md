---
name: aep-prototype
description: Try it before it is built. Use when the human wants to try an idea before it is built for real, to see, play, run or compare it; says prototype, mock-up or quick version; or wants one they tried built properly.
metadata:
  aep: adapter
  canonical: .aep/skills/prototype.md
---

If `.aep/skills/prototype.md` does not exist, or `.aep/protocol.md` declares a `version:` below 5, this repository does not run this release of AEP.
With no `.aep/` at all, offer `/aep-install`.
With an older `.aep/`, or a 1.x or 2.x layout under `.claude/`, offer `/aep-manage`.
Do not improvise the skill.

Otherwise: Read `.aep/skills/prototype.md` and follow it exactly. That file is the skill; this one only routes to it.
