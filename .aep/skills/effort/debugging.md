---
use-when: "a bug's cause is not obvious, a failure is intermittent, or something got slower and nobody knows why"
---

# Debugging: build the signal first

Most debugging time is lost reading code to build a theory before there is a
way to test one. Build the loop first; everything after it is mechanical.

## 1. Build a loop

Find the fastest command that shows the user's exact symptom, unattended. In
rough order of preference: a failing test at the seam that reaches the bug; a
request against a running instance; a CLI run on a fixture diffed against
known-good output; a scripted UI drive asserting on page, console or network; a
replayed trace; a bisection script.

Tighten it: faster (skip unrelated setup), sharper (assert the symptom, not
"did not crash"), deterministic (pin the clock, seed randomness, isolate the
filesystem and network). An intermittent bug needs a higher failure rate, not a
clean repro: loop it, parallelise, add load.

If no loop can be built, say what you tried and put the one thing that would
unblock it under `# Needs you`.

## 2. Reproduce and minimise

Watch it fail, and confirm it is the reported failure. Cut inputs, config and
steps one at a time until every remaining element matters. The minimal case is
your hypothesis space and your regression test.

## 3. Hypothesise, then test

List three to five falsifiable causes ("if X, then changing Y makes it go away")
before testing any. Test the most likely first, one variable at a time. Prefer a
debugger to scattered logs; tag every temporary probe with a unique marker so
you can remove them all.

When two fixes have failed, stop and attack the premise they shared
(`[[skills/effort/verify]]`) before a third.

## 4. Fix

Fix the fault, not the place it surfaced: trace the symptom to the first place
the system did something it should not, and fix it there. Ask whether the
state that triggered it is legitimate. If it is, handle it where the code
broke; if it should never exist, a guard there hides the bug, so find what
produced it. A guard, retry, swallowed error or clamped value is a fix only
for a legitimate state. Fix every place with the same fault, and where the
cause took a deep dig, propose the cheap, always-on signal that would have
shown it. Adapted from pstack's `principle-fix-root-causes` by Lauren Tan (MIT
licence), https://github.com/cursor/plugins/tree/main/pstack.

Write the regression test first where a seam exists, then fix, then re-run the
original, unminimised scenario. Remove every probe (search the marker) and any
throwaway harness. The cause goes in the commit message. If the bug exposed a
structural problem, such as no seam to test at or hidden coupling, note it under
`# Needs you` for a later effort.
