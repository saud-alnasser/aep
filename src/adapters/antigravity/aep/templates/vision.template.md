---
use-when: "writing a vision file for /aep:vision"
---

# Template: vision

Copy to `.aep/visions/<slug>.md`. One page. Every effort in the map reads it, so
write it to set direction and taste, not to prescribe implementation.

```markdown
---
status: active           # active, done
title: <First playable>  # the subject in a few general words: names its thread and reports
merge: human             # human (or ask, the same); auto: every effort merges itself once its checks pass
bypass: never            # never; allowed: with merge: auto, an effort may merge past the repository's rules when it judges it needed
allow: []                # acts granted to every effort: force-push, push-base, push-tags, publish, release, write-outside, stack
product: human           # human; vision: the vision and its efforts make the small product decisions inside it, recorded and easy to undo
# prototype: <slug>      # when it comes from one: every effort gets its record
# cap: { level: medium } # optional: lowers the cap on reasoning effort for this vision's efforts; it never raises it
# heartbeat: 30m         # optional: what this vision suggests; each person's own is in .aep/settings.local.md and wins. A catch-up on a timer (at least 10m, or off), 30m when unset; { every: 30m, wake: off, report: always } for each choice
---

# Vision
What this is for and who it is for, in a paragraph. The thing to judge every
effort against. Where the product has its own vision, which milestone of it
this is: [the product](../product.md).

# Done when
- Observable outcomes that mean the vision is met.

# Taste
References, products it should feel like, qualities that matter, things to avoid.

# Non-negotiables
Stack, constraints, deadlines, what must not change, what may be pushed or opened.

# Efforts
| Effort | Needs |
| --- | --- |
| <slug>: <one-line outcome> | - |
| <slug>: <one-line outcome> | <slug> (<what that one makes, which this cannot do without>) |
```

The map is the plan, not its progress: `aep status` lists which efforts merged
and which are open, so the file changes only when the plan or a grant does.
