---
name: aep-setup
description: Install, upgrade, explain, measure. Use when installing AEP in a repository, upgrading it to the running release, asking what AEP is, cleaning stale AEP files, or measuring what AEP runs cost.
metadata:
  aep: adapter
  canonical: .aep/skills/setup.md
---

Read `.aep/skills/setup.md` and follow it exactly. That file is the skill; this one only routes to it.

If `.aep/skills/setup.md` does not exist, this repository has not installed AEP.
For `/aep-setup`, fall back to
`../../../../skills/setup.md`, resolved from this skill's own directory,
and continue.
For anything else, say AEP is not installed here and offer `/aep-setup`.
Do not improvise the skill.
