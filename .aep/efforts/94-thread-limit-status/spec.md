---
status: accepted
title: AEP 5.8.5, status with a thread limit
effort: medium
merge: human
bypass: never
allow: []
time: "40m (two small fixes with tests, one review, the suite once at nine minutes)"
---

# Outcome
`aep status` works where a vision has a thread limit, and an effort closes the first
time even where its index is behind.

# Context
Found by a project's vision thread within an hour of 5.8.4. The line of `aep status` that
says a vision's limit calls a helper `aep.mjs` does not have, so the command crashed
wherever an active vision had `vision-threads:`. No test ran it there. The same thread's
first `aep land` stopped at the gate on a stale index. It blamed the ticks, but a tick is
not in the index; an effort's `vision:` line, its status and a page's line are.

# Constraints
- Nothing else changes.

# Checks
- [ ] `aep status` prints a vision's thread limit, one or several, and a test runs it there.
- [ ] No other script or hook uses a name it does not have.
- [ ] `aep close` and `aep land` write the index before they run the gate.
- [ ] The changelog says both, and the whole suite passes.

# Out of scope
Anything else in the 5.8.4 report.

# Decisions

# Needs you
