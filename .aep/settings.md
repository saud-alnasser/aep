---
# none, github, or gitlab. none: no issue, pull request, label, or forge call.
tracker: github
# Run in every new worktree before work starts. Nothing to install here.
setup: ""
# What a finished change has to pass here before it closes or lands, read from
# main. The fast part of CI, in seconds; the whole suite takes about ten minutes
# on Windows, so run it yourself and let CI require it.
gate: "node src/scripts/manifest.mjs --check && node src/scripts/verify.mjs --section adapters && node .aep/scripts/aep.mjs check"
# In a worktree a runtime created: auto skips setup where the runtime declares
# its own; aep always runs it; runtime leaves it to the runtime.
runtime-setup: auto
# true where changes are stacked: a new effort branches from the current branch.
stack: false
# The branch merges land on. Empty: the remote's default branch, then main or
# master. The guard asks before any push to it.
base: ""
# Free space, in GB, on the drive holding .aep/worktrees/: below disk-floor no
# worktree is made, below disk-warn each one warns. 0 turns either off;
# AEP_DISK_FLOOR and AEP_DISK_WARN override them on one machine.
disk-floor: 50
disk-warn: 100
# Isolated builder worktrees per effort (aep builder). Builders share the
# effort's worktree by default; 0 means they always do.
builder-worktrees: 1
# On Windows: warn, or required, which refuses to make a worktree while
# Windows long paths are off. AEP never maps a drive letter instead.
long-paths: warn
---

# Settings

What the team shares: values above, and one-line preferences here, each with its
date. Longer rules go in `rules/`. Your own for this project go in
`settings.local.md`, beside this file and never committed.
