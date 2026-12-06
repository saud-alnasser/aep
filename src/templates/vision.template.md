---
use-when: "writing a vision file for /aep:vision"
---

# Template: vision

Copy to `.aep/visions/<slug>.md`. One page. Every effort in the map reads it, so
write it to set direction and taste, not to prescribe implementation.

```markdown
---
status: active           # active, done
merge: human             # human; auto: every effort merges itself once its checks pass
---

# Vision
What this is for and who it is for, in a paragraph. The thing to judge every
effort against.

# Done when
- Observable outcomes that mean the vision is met.

# Taste
References, products it should feel like, qualities that matter, things to avoid.

# Non-negotiables
Stack, constraints, deadlines, what must not change, what may be pushed or opened.

# Efforts
| Effort | Depends on | State |
| --- | --- | --- |
| <number>-<slug>: <one-line outcome> | - | planned, running, closed, blocked |
```
