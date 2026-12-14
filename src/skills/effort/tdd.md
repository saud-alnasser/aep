---
use-when: "building a behaviour test-first because the rules ask for it or the logic is subtle, or pinning a bug with a failing test before fixing it"
---

# Test first

A test is a claim about behaviour, not about implementation. If renaming a
private function would break it, it is measuring the wrong thing.

## The loop

1. **Red.** Write one failing test for one behaviour. Run it and read the
   failure: it should fail for the reason you intend. A test that has never
   failed has not been shown to test anything.
2. **Green.** Write the simplest code that passes. Resist generalising yet.
3. **Refactor.** Improve code and test with the suite green.

## For a bug

Reproduce it as a failing test first. If you cannot make it fail, you have a
theory, not the bug. Fix it, watch it pass, and confirm the test would catch a
regression by undoing the fix once.

## Good tests

- Exercise the interface a caller uses, not internals.
- Judge each test by two edits. Break the behaviour (return a wrong value,
  or drop or repeat a side effect), and it must fail; change only the internals, keeping
  every observable result, and it must still pass. Keep a test that does both;
  rewrite or delete the rest. Derive the expected value from the requirement,
  never from the code under test. Adapted from pstack's
  `principle-test-behavior-not-implementation` by Lauren Tan (MIT licence),
  https://github.com/cursor/plugins/tree/main/pstack.
- One reason to fail per test; name it for the case it proves.
- Mock only what genuinely cannot run in a test: the network, the clock, paid
  services, hardware. Prefer a real database or a fake with the same contract
  over a mock that echoes your assumptions.
- Follow the repository's runner, location and naming conventions.
- If a test is wrong, fix it deliberately and say why. Never weaken a test to
  make it pass.
