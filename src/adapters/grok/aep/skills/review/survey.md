---
use-when: "the question is where the codebase's architecture is costing time or causing bugs, rather than whether one change is right"
---

# Survey: where the architecture costs you

Find the few places where structure makes change slow or bugs likely, and say
what would fix each. A survey proposes efforts; it changes no code.

## Look for the cost, not the smell

Start from evidence of pain: files that change together in most commits
(`git log --name-only`), the files most bugs touch, long review threads, slow or
flaky tests, places agents and people keep getting wrong, what `aep later` says slowed
efforts most. Then read the code there.

Common causes:

- **Shallow modules**: interfaces nearly as complex as their implementation, so
  every caller pays for the details.
- **Hidden coupling**: two places that must change together with nothing saying
  so.
- **No seam**: logic that cannot be tested without the whole system.
- **A concept with no home**: one idea spread across many files under different
  names.
- **Pass-through layers** that add a hop and no meaning.

## Report

At most five findings, ranked by cost. Each: where it is, the evidence that it
costs (commits, bugs, time), what a better shape would be, and roughly how big
the change is. Offer the top ones as efforts. Write the survey to the effort's
`evidence/` if one is open, or to `.aep/scratch/` for the human to read.
