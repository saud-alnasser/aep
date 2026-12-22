---
name: aep-show
description: "The latest version, to see and to try. Use when a version is ready to be seen or tried: a prototype, a vision's product every three or four merges, an effort whose visible part first works; or the human asks to see or try the latest version."
metadata:
  aep: adapter
  canonical: .aep/skills/show.md
---

If `.aep/skills/show.md` does not exist, or `.aep/protocol.md` declares a `version:` below 5, this repository does not run this release of AEP.
With no `.aep/` at all, offer `/aep-install`.
With an older `.aep/`, or a 1.x or 2.x layout under `.claude/`, offer `/aep-manage`.
Do not improvise the skill.

Otherwise: Read `.aep/skills/show.md` and follow it exactly. That file is the skill; this one only routes to it.
