---
name: aep-install
description: Start a repository on AEP, new or existing. Use when a repository has no .aep/ directory and should start running AEP, or a new repository should be created and set up.
metadata:
  aep: adapter
  canonical: .aep/skills/install.md
---

If `.aep/skills/install.md` does not exist, or `.aep/protocol.md` declares a `version:` below 5, this repository has not installed AEP or runs an older release.
Read `../../aep/skills/install.md`, resolved from this skill's own folder, instead and continue.
Do not improvise the skill.

Otherwise: Read `.aep/skills/install.md` and follow it exactly. That file is the skill; this one only routes to it.
Where it says `<aep>`, that is `../../aep`, resolved from this skill's own folder.
