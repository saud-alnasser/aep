---
status: accepted
title: AEP 5.9, faster tasks
effort: high
merge: human
bypass: never
allow: []
time: "3h (git reading, a time report, long tests as a project setting and tracked waits, each with tests; two review rounds since landing is touched; 5.8.4 took about 1h 15m and this is about twice it)"
---

# Outcome
AEP's own commands answer in about two seconds in a repository with many branches, a
project's tests run when they tell something, and a thread that waits for another effort
sleeps until it lands. The human can ask where a project's time goes and get an answer.

# Context
Measured over 43 hours in one project with six threads: of about 212 thread-hours, 128 went
to tests, builds and watchers, 46 to waiting for others, 20 to the model and 17 to other
commands. `aep may` and `aep route` took 26 to 28 s there, 183 to 207 git starts each, since
only the board keeps what it read of a branch. The same starts were 72 of 110 s in one
section of this repository's own suite. Six threads spent about 32 hours in loops asking
whether the base had moved.

The human, 2026-12-22: "some have is the production so it's a setting for the project and
on install the user is asked or figured out by the agent on their repo mechanisms and ways
and asked with educated question so it sets the settings"; of the waits: "needs careful
mechanical tracking that uses the power of models"; of the report: "good so the user can
know where this project bottleneck".

# Constraints
- Nothing deletes a branch or a worktree on a remembered answer.
- A project that names no long tests sees no change; one that never answered runs them before the merge.
- Scripts keep facts and say them; the agent decides what they mean.
- A check that ran and failed is never passed over.

# Checks
- [ ] `aep may`, `aep route` and `aep status` answer in about 2 s in the measured project, before and after given; a commit or a fetch is seen at once.
- [ ] Whatever deletes a branch or a worktree still reads git itself for that one.
- [ ] This repository's suite takes about half its process time, before and after given, with no assertion lost.
- [ ] `quick:`, `gate:` and `long:` are settings; the pages say when each runs, and the agent may run one earlier.
- [ ] `long-when:` is the project's: `landing` (also when unset) holds the close until the long tests passed on that work or the agent wrote why they cannot be affected; `nightly` holds nothing.
- [ ] `aep long --base` runs them on the base only when it moved since the last good run, and a failure names the commits since then.
- [ ] Install and upgrade have the agent find out what a merge does in the project and ask one question with a recommendation.
- [ ] `aep wait` records what an effort waits for and what it will do then; a landing, and each beat, name who to wake and what landed; a circle of waits, or a wait for stopped work, is named.
- [ ] A waiting effort holds no thread's place, and a loop that polls for a landing is told of `aep wait` once, never stopped.
- [ ] A report splits a project's or an effort's hours into the model, tests and builds, waiting, AEP and the rest, names the biggest, and says how it was counted.
- [ ] `specs.md`, the changelog and `verify.mjs` cover all of it, the whole suite passes, and `aep check` has no failure.

# Out of scope
Evals of AEP's rules, which come after with this report. Changing any other project.

# Decisions

# Needs you
