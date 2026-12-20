---
name: ci
description: "The repository's checks, automation and settings. Use when a GitHub repository should get or update its CI/CD: the integration check, the pull request title lint, the label job and labeler, releases with changesets, dependency updates, the @claude workflow, or the repository's merge and workflow settings."
metadata:
  aep: adapter
  canonical: .aep/skills/ci.md
disable-model-invocation: true
---

If `.aep/skills/ci.md` does not exist, or `.aep/protocol.md` declares a `version:` below 5, this repository does not run this release of AEP.
With no `.aep/` at all, offer `/aep:install`.
With an older `.aep/`, or a 1.x or 2.x layout under `.claude/`, offer `/aep:manage`.
Do not improvise the skill.

Otherwise: Read `.aep/skills/ci.md` and follow it exactly. That file is the skill; this one only routes to it.
Where it says `<aep>`, that is `${CLAUDE_PLUGIN_ROOT}/aep`.
