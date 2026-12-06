---
name: aep-learn
description: Write it down once. Use when you had to look something up about a tool, an area of the code, or the human's preferences, and the next agent should not have to look again.
metadata:
  aep: adapter
  canonical: .aep/skills/learn.md
---

Read `.aep/skills/learn.md` and follow it exactly. That file is the skill; this one only routes to it.

If `.aep/skills/learn.md` does not exist, this repository has not installed AEP.
For `/aep-setup`, fall back to
`../../../../skills/learn.md`, resolved from this skill's own directory,
and continue.
For anything else, say AEP is not installed here and offer `/aep-setup`.
Do not improvise the skill.
