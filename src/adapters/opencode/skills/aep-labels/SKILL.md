---
name: aep-labels
description: "Set up the tracker's labels. Use when a repository's tracker should carry AEP's label set: setting up labels on GitHub or GitLab, or bringing existing labels in line with the set."
metadata:
  aep: adapter
  canonical: .aep/skills/labels.md
---

Read `.aep/skills/labels.md` and follow it exactly. That file is the skill; this one only routes to it.

If `.aep/skills/labels.md` does not exist, this repository does not run this release of AEP.
With no `.aep/` at all, offer `/aep-install`.
With an older `.aep/`, or a 1.x or 2.x layout under `.claude/`, offer `/aep-manage`.
Do not improvise the skill.
