---
name: aep-handoff
description: Carry the work into a fresh session. Use when the work must move to another session, another runtime or another person, or the human asks for a handoff.
metadata:
  aep: adapter
  canonical: .aep/skills/handoff.md
---

If `.aep/skills/handoff.md` does not exist, or `.aep/protocol.md` declares a `version:` below 5, this repository does not run this release of AEP.
With no `.aep/` at all, offer `/aep-install`.
With an older `.aep/`, or a 1.x or 2.x layout under `.claude/`, offer `/aep-manage`.
Do not improvise the skill.

Otherwise: Read `.aep/skills/handoff.md` and follow it exactly. That file is the skill; this one only routes to it.
