---
name: aep-install
description: Join a repository to AEP, once. Use when a repository has no .aep/ directory and should start running AEP.
metadata:
  aep: adapter
  canonical: .aep/skills/install.md
---

If `.aep/skills/install.md` does not exist, or `.aep/protocol.md` declares a `version:` below 5, this repository has not installed AEP or runs an older release.
Read `../../../../skills/install.md`, resolved from this skill's own directory, instead and continue.
Do not improvise the skill.

Otherwise: Read `.aep/skills/install.md` and follow it exactly. That file is the skill; this one only routes to it.
