---
# What this project settled, read by aep.mjs. ~/.aep/settings.md comes before
# this file and .aep/settings.local.md after it, the later one winning; what
# only the team may set says so. aep settings shows what is in force.

# The team's: none, github, or gitlab. none: no issue, pull request, label, or forge call.
tracker: none
# The team's: run in every new worktree before work starts, e.g. pnpm install --frozen-lockfile.
setup: ""
# The team's: how this project is tested, at three speeds. aep settings --tests
# prints what the repository says of them, and the question that settles them.
# quick: after each fix, in seconds: the tests of what changed, e.g. pnpm test <file>.
quick: ""
# gate: what a finished change has to pass, once, on its last commit, e.g. pnpm
# check: the command CI runs, or its fast part, under nine minutes. aep close
# and land refuse until it passes, and the Stop hook runs it before a turn ends
# on a finished effort. Read from the base branch, so a change cannot choose the
# command that judges it. Empty: none.
gate: ""
# long: what takes longer than the gate may, e.g. pnpm e2e: a soak, a playthrough,
# a benchmark. aep long runs it, up to a day. Empty: none.
long: ""
# landing: it passes on a change before that lands, right where a merge ships.
# nightly: it runs on what landed, and holds nothing up. Both, like gate, are read from the base branch.
long-when: landing
# The team's: true where changes are stacked: a new effort branches from the
# current branch, where the effort's spec or vision grants allow: [stack].
stack: false
# The team's: the branch merges land on. Empty: the remote's default branch,
# then main or master. The guard asks before any push to it.
base: ""
# The team's, on Windows: warn, or required, which refuses to make a worktree
# while Windows long paths are off. AEP never maps a drive letter instead.
long-paths: warn
# The team's: every folder outside the checkout the project writes, such as a
# build's target-dir or a cache: its path, what writes it, and the command that
# frees it, run in the main checkout after AEP removes worktrees (their paths in
# AEP_REMOVED). Agents write nowhere else outside, and aep status flags folders
# no entry declares. For example:
# outside:
#   - path: D:/build
#     owner: tools/cargo/target.mjs
#     cleanup: node tools/cargo/clean-stale.mjs
# An entry may add trim: a command safe while builds run, which removes only what
# none uses any more. A heartbeat runs it with the open worktrees in AEP_TREES.
# AEP trims Cargo's output itself.

# The rest fits a machine or a person, so each has a default, and belongs in
# ~/.aep/settings.md or settings.local.md unless the project itself needs it.
#
# The cap on reasoning effort, low to max: here it only lowers the human's.
# cap: { level: medium }
# The model tier specs default to: balanced, strong or frontier.
# model: strong
# In a worktree a runtime created: auto skips setup where the runtime declares
# its own; aep always runs it; runtime leaves it to the runtime.
# runtime-setup: auto
# Free space, in GB, on the drive holding .aep/worktrees/: below disk-floor no
# worktree is made, below disk-warn each one warns. 0 turns either off.
# disk-floor: 50
# disk-warn: 100
# Isolated builder worktrees per effort (aep builder). Builders share the
# effort's worktree by default; 0 means they always do.
# builder-worktrees: 1
# Hours before a heartbeat, aep status or close trims what Cargo no longer uses
# in an open effort's target: executables and their debug files, and stale
# incremental caches, also while it builds. Never a library. 0 never.
# trim-after: 6
# GB one effort may take before the heartbeat and aep status name it. 0 never.
# output-warn: 100
# How many efforts' threads a vision runs at once; 0, or unset, for every one that is ready.
# vision-threads: 3
# How often a vision reports by itself: 30m, 1h, off. settings.local.md wins over the vision's file.
# heartbeat: 30m
# How a page is written out where a runtime takes no file: linked to AEP's public
# style on cdn.jsdelivr.net, a third of the text; or whole, which loads nothing.
# pages: linked
---

# Settings

What the team shares: values above, and one-line preferences here, each with its
date. Longer rules go in `rules/`. Your own for this project go in
`settings.local.md`, beside this file and never committed.
