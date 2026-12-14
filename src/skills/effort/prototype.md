---
use-when: "a technical or design question will not settle by reading or argument and needs something built to answer it, or a novel UI or architecture needs its alternatives compared"
---

# Prototype: answer it by building

A prototype buys an answer, not code. Build the smallest thing that settles the
question, then keep the answer and throw the code away.

1. **State the question** in one sentence, and what result would settle it each
   way: "Can the bridge deliver 120 events a second under 20 ms? Yes if the p99
   stays under 20 ms on the fixture."
2. **Build it outside the product's code paths**: a scratch file, a branch, or a
   route nobody ships. Hard-code everything the question does not depend on.
3. **Run it and measure.** Numbers beat impressions; screenshots beat
   descriptions.
4. **Record the answer** in the effort's `evidence/` or `# Decisions`: the
   question, what you built, what it showed, and what that decides. If the
   answer is about a tool's behaviour, it is also a reference
   (`[[skills/learn]]`).
5. **Delete the prototype**, or rebuild what it proved properly in the product.
   Prototype code is never promoted as-is.

For a visual question, a prototype is a real screen with real data, judged in
the running app (`[[skills/effort/ui]]`).

## The design arena

When the effort designs a novel UI or architecture, one the repository has no
pattern for, and it runs at high effort or above, do not settle on the first
design. Build two or three prototypes that take genuinely different directions,
not variations of one, each the least that shows its idea. Compare them side by
side in the demo, with screenshots or numbers and what each costs, pick one, and
record the pick and why under `# Decisions`. Where the pick is the human's
(taste, a non-negotiable), put the comparison under `# Needs you` instead.
Below high effort, or where the repository already has a pattern, build one.
Adapted from pstack's `exhaust-the-design-space` by Lauren Tan (MIT licence),
https://github.com/cursor/plugins/tree/main/pstack.
