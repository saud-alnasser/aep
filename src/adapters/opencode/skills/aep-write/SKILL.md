---
name: aep-write
description: "Text a person wants to read. Use when writing text people will read and keep: a README, docs, a pull request, a changelog, UI copy, a commit message, a code comment, or a report to the human."
metadata:
  aep: adapter
  canonical: .aep/skills/write.md
---

Read `.aep/skills/write.md` and follow it exactly. That file is the skill; this one only routes to it.

If `.aep/skills/write.md` does not exist, this repository has not installed AEP.
For `/aep-setup`, fall back to
`../../../../skills/write.md`, resolved from this skill's own directory,
and continue.
For anything else, say AEP is not installed here and offer `/aep-setup`.
Do not improvise the skill.
