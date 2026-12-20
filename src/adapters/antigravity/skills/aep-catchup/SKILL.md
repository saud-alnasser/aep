---
name: aep-catchup
description: Where things are. Use when the human asks where things are, what changed or what needs them, comes back after a while, or wants that report on a timer; also each beat of a heartbeat.
metadata:
  aep: adapter
  canonical: .aep/skills/catchup.md
---

If `.aep/skills/catchup.md` does not exist, or `.aep/protocol.md` declares a `version:` below 5, this repository does not run this release of AEP.
With no `.aep/` at all, offer `/aep-install`.
With an older `.aep/`, or a 1.x or 2.x layout under `.claude/`, offer `/aep-manage`.
Do not improvise the skill.

Otherwise: Read `.aep/skills/catchup.md` and follow it exactly. That file is the skill; this one only routes to it.
