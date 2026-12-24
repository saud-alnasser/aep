---
use-when: "writing an effort's spec.md"
---

# Template: effort spec

Copy to `.aep/scratch/<slug>/spec.md`; `aep open` moves it into
`.aep/efforts/<number>-<slug>/`. Size it to the change: a fix is a few lines, a
feature a page. Leave out a section with nothing to say.

```markdown
---
status: draft            # draft; aep open stamps accepted, aep close implemented
title: <CSV export>      # the subject in a few general words: names its thread and reports, after its number
vision: <slug>           # when the effort comes from a vision
builds-on: [<effort>]    # efforts this needs first
# prototype: <slug>      # when it is built from one: the reference beside the work, never its base
effort: medium           # low, medium or high (xhigh, max under a raised cap): how hard the work is, from the effort skill's levels page
time: "2h (<why>)"       # the working time to finish within and what it counts on, from aep time, which says what finished efforts took and moves it, with why
# took: 2h 20m           # written by aep close: what the hooks counted
# model: strong          # optional: balanced, strong or frontier, a tier and never a model; without it, the project's default, else strong
# role: 3d               # optional: a specialist's kind of work (3d, ui, systems, writing); without it, builder
# build: 2               # raised only when this spec changes mid-effort, which buys a fresh pair of review rounds
# reviewed: <sha>        # written by aep review: the head the last round read
# rounds: 1              # written by aep review: rounds spent in this build, 2 at most
# stage: build           # optional: plan, build, prove, review (review 2) or land, where its record cannot show it
# heartbeat: 1h          # optional: a catch-up on a timer; { every: 1h, wake: off, report: always } for each choice
# measures:              # optional: a measured effort's numbers; percentages only where something measured them
#   - { name: legality, value: 95%, at-least: 90%, run: nightly 12-20 }   # or at-most:
# review: 2 rounds, 3 Important and 7 Nit, all fixed   # once reviewed: the outcome, which the AEP fold carries
merge: human             # human (or ask, the same); auto: the human let it merge itself once its checks pass
bypass: never            # never; allowed: with merge: auto, it may merge past the repository's rules, saying why
product: human           # human; effort: the human let it make the small product decisions inside its goal, recorded and easy to undo
allow: []                # acts the human granted: force-push, push-base, push-tags, publish, release, write-outside, stack
# grants: own            # in a vision's effort with its own answer: the vision's is left out
---

# Outcome
What is true when this lands, and for whom. The result, not the method.

# Context
Why now, what exists, what the human said. Links rather than copies.

# Constraints
Hard limits only: compatibility, performance budgets, things that must not change.

# Checks
- [ ] Each one runnable or observable by someone else.
- [ ] Ticked as `- [x] <check>: <evidence>`, the evidence in one line.
- [ ] Where people wait for what this changes: how long it took before and takes now, measured the same way.
- [ ] human: one only the human can try, such as how it feels on their device.

# Out of scope
What this effort deliberately does not do.

# Proposed
The one thing more than the brief the owner chose to build, if any: what and
why, built so it can be dropped, and the demo that shows it (a screenshot, a
recording, a command to run). The human keeps or drops it.

# Decisions
The owner's significant choices, one line of why each. Filled while building.

# Needs you
What only the human can settle or run. Empty means nothing.
```

**Speed.** Where the change touches something people wait for (a page, a start, a search, a
command), set a target without being asked: measure today's, and put the target in `measures:` with
`at-most:`. The check is that it was measured, never that the target was met. Missed after one
fix of the biggest cause, it goes into the report with its numbers and the work lands: a target never
holds anything up. Slower than before is a regression, and is fixed. Where measuring would take longer
than the change, leave it out.

The design inside the outcome is the owner's: creative freedom, not a
prescription. Write UI checks as outcomes the user sees ("the balance is readable at a glance
on a 1280x720 screen"), never as pixel sizes or layouts.
