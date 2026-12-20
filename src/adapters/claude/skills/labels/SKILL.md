---
name: labels
description: "Give the tracker the known label set. Use when a repository's tracker should carry AEP's label set: a new repository, or one whose labels should be replaced by the set."
metadata:
  aep: adapter
  canonical: .aep/skills/labels.md
disable-model-invocation: true
---

If `.aep/skills/labels.md` does not exist, or `.aep/protocol.md` declares a `version:` below 5, this repository does not run this release of AEP.
With no `.aep/` at all, offer `/aep:install`.
With an older `.aep/`, or a 1.x or 2.x layout under `.claude/`, offer `/aep:manage`.
Do not improvise the skill.

Otherwise: Read `.aep/skills/labels.md` and follow it exactly. That file is the skill; this one only routes to it.
Where it says `<aep>`, that is `${CLAUDE_PLUGIN_ROOT}/aep`.
