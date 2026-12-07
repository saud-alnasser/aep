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
vision: <slug>           # when the effort comes from a vision
builds-on: [<effort>]    # efforts this needs first
merge: human             # human; auto: the human let it merge itself once its checks pass
bypass: never            # never; allowed: with merge: auto, it may merge past the repository's rules, saying why
allow: []                # acts the human granted: force-push, push-base, push-tags, publish, release, write-outside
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

# Out of scope
What this effort deliberately does not do.

# Decisions
The owner's significant choices, one line of why each. Filled while building.

# Needs you
What only the human can settle or run. Empty means nothing.
```

Write UI checks as outcomes the user sees ("the balance is readable at a glance
on a 1280x720 screen"), never as pixel sizes or layouts.
