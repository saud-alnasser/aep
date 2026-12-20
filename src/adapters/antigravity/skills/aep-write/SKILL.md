---
name: aep-write
description: "Text a person wants to read. Use when writing text people will read and keep: a README, docs, a pull request, a changelog, UI copy, a commit message, a code comment, or a report to the human."
metadata:
  aep: adapter
  canonical: .aep/skills/write.md
---

If `.aep/skills/write.md` does not exist, or `.aep/protocol.md` declares a `version:` below 5, this repository does not run this release of AEP.
With no `.aep/` at all, offer `/aep-install`.
With an older `.aep/`, or a 1.x or 2.x layout under `.claude/`, offer `/aep-manage`.
Do not improvise the skill.

Otherwise: Read `.aep/skills/write.md` and follow it exactly. That file is the skill; this one only routes to it.
