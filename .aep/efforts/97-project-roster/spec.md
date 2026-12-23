---
status: accepted
title: Your models in a Claude project
effort: medium
merge: human
bypass: never
product: human
allow: []
---

# Outcome
A Claude project starts each thread on the model and level its owner's roster gives that kind of
work. The project's instructions carry the roster in words its conversation can follow, filled
in from `~/.aep/settings.md`, and are handed over again by themselves when the roster changes.
A vision's `Start:` line names the one effort's own model and level.

# Context
The human, 2026-12-23, in the Claude project: "there's a settings of aep that i have like a
roaster we need a way that in the instructions as {{}} it gives you the way and models to use
that are dynamic to my global settings". The project's conversation picks a thread's model
before the thread exists, and cannot read this computer. Read 2026-12-23,
https://code.claude.com/docs/en/claude-projects.md: instructions reach the conversation and each
new thread, up to 16,000 characters; the page names no variable, import or sync from a file. So AEP
fills the placeholder before the text is saved, and tells when it is out of date.

# Constraints
- The instructions stay an overview: how threads are run is the project's own (effort 96).
- The human's own words in the saved instructions are never replaced or repeated.
- No shared file names a model; only what is printed on this machine does.
- With no roster, the text and the line are as they were.

# Checks
- [ ] `aep project` gives each kind of thread its model and level, as `aep route` picks them from the roster, with only models a Claude thread can run; a changed roster changes the text, and no roster leaves it out.
- [ ] A thread that stops in a project whose saved list is not the roster's hands over that part alone, once; the same list, or instructions in the human's own words, hands over nothing.
- [ ] Instructions saved by 5.10, with no models in them, are given the part once, and never again where the human leaves it out.
- [ ] A `Start:` line names the model and level `aep route` picks for that effort.
- [ ] The Claude projects page, `specs.md`, the README and the changelog say it; the whole suite passes and `aep check` has no failure.

# Out of scope
Changing a thread's model once it runs. Cloud threads. Other apps, where AEP starts the thread or prints its call already.

# Decisions
