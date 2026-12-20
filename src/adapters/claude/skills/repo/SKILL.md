---
name: repo
description: "The repository's own files. Use when a repository should get or update its own files: the pull request template, issue forms, CODEOWNERS, a licence, SECURITY or CONTRIBUTING, guardrails against acts nobody can undo, a README skeleton, or a starting project shape."
metadata:
  aep: adapter
  canonical: .aep/skills/repo.md
disable-model-invocation: true
---

If `.aep/skills/repo.md` does not exist, or `.aep/protocol.md` declares a `version:` below 5, this repository does not run this release of AEP.
With no `.aep/` at all, offer `/aep:install`.
With an older `.aep/`, or a 1.x or 2.x layout under `.claude/`, offer `/aep:manage`.
Do not improvise the skill.

Otherwise: Read `.aep/skills/repo.md` and follow it exactly. That file is the skill; this one only routes to it.
Where it says `<aep>`, that is `${CLAUDE_PLUGIN_ROOT}/aep`.
