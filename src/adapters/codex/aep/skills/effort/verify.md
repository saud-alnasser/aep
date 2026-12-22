---
use-when: "verifying an effort's checks: writing a test, driving the real app for evidence, measuring something, or a check that keeps failing after fixes"
---

# Verifying: the real app, and numbers you can explain

A check is ticked by what the running system did, never by what the code
suggests it would do.

## The test before the code

Where a check can be a test, write it before the code, run it, see it fail for
the reason you expect, and commit it on its own: a test written afterwards
tends to agree with the code. From then on it is the yardstick. Change it only
where the requirement was read wrong, in a commit that says so. A bug starts
the same way.

Judge each test by two edits: break the behaviour, and it must fail; change
only the internals, and it must still pass.

## Through the real app

Where the project has a drive page (`skills/effort/drive.md`), verify through
it: launch the app, run its doctor check, drive the feature the way a user
would, capture the evidence, clean up. Prove the user's path, not an internal
setter or a test-only endpoint; capture the action and the state it left, and
the side effects (files, rows, messages) as well as the screen. Evidence goes
under the effort's `evidence/`. Run journeys that
share no state at the same time, each on its own instance; which kind of test
a check needs is `[[skills/vision/iteration]]`. Before one calls a service that
costs or has a quota, read `[[skills/effort/services]]`.

No drive page yet, and the work has a surface a user touches: write one from
`[[templates/drive.template]]`, grounded in what the repository shows, and run
it end to end once before trusting it.

## Keep the drive page honest

The page names the paths it covers (`paths:`, git globs from the repository
root) and a fingerprint of those files as they were when it was last driven
(`verified:`). `aep check` warns when the files changed since, and its warning
prints the value to set. When your effort changes them, drive the features
again. What the page says and the app no longer does is one of two things:
drift, so fix the page; or a regression, so fix the product or report it,
never paper over it in the page. Then commit, and set `verified:` to the value
`aep check` prints.

## Each costly step once

Run each costly step once, where it tells most: targeted tests between fixes,
the full suite once on the final head, one rebless or export just before
landing. A pass of the gate is remembered for the same files: write the spec's last
words first, and closing costs no second run. Tick from what that run showed; never paste output blocks into the
spec. A check only the human can run (a live server, a device, their taste) is
written `- [ ] human: <check>`. Under their yes for small decisions it holds nothing
up, and `aep tried <effort>` clears it once they tried it; else it goes to
`# Needs you`. Never mark one you could run.

## Explain the number

A measured check (a timing, a size, an eval score) is not done when the number
looks good. Name what limits it (CPU, I/O, network, a lock, the sample size),
and rule out that it measured something else: a warm cache, a debug build, the
setup instead of the work, one lucky run. Repeat it, and give the spread. Say
both in the check's evidence.

To make something faster, measure first and fix the biggest cause. Keep only a
change that is clearly faster, with both times.

## When a fix does not hold

Fix the fault, not the place it surfaced. Ask whether the state that set it off
is valid: a guard, retry, swallowed error or clamped value is a fix only for a
legitimate state, and elsewhere it hides what created that state. Fix every place with the same fault.

## Attack the premise

When two fixes have failed the same check, stop fixing. Write down the premise
both fixes shared ("the cache is invalidated on save"), and test that premise
directly, on its own, before a third fix. When the third fails too, a fresh helper
one tier or level up tries once (`[[skills/effort/helpers]]`). Only then is it
stuck: record it, and go on with the rest.
