---
use-when: "writing, checking or using a project's threat page, contexts/threats.md: who could attack it, through what, and what stops them; or the human asks for a security review"
---

# The threat page: where an attack would come from

One short page, `.aep/contexts/threats.md`, so that a review looks in the right places. A
project may have one where strangers can send it something, it keeps people's data or secrets, or
it acts with somebody's rights. Propose it once, in a report; elsewhere leave it out.

## Write it from the source

Under 300 words, each line from code you opened:

```markdown
---
paths: [<the files the lines below name>]
use-when: "reviewing a change for security, or changing what takes something from outside, decides who may do what, or holds a secret"
---

# What could attack <project>

| Worth protecting | Reached through | Stopped by |
| --- | --- | --- |
| <orders of other customers> | <`GET /orders/:id`, anybody signed in> | <`ownsOrder` in `src/orders/access.ts`> |

## Trusted on purpose
- <Who or what is trusted, and why.>
```

- "Stopped by" names the function or the setting, never a hope. Where you did not look, write
  "not checked".
- Found something that nothing stops? That is a hole, not a line for the page: tell the human
  in private, and in a public repository write it nowhere that others can read.

## It points, and clears nothing

A wrong or old line can hide a real hole. So:

- A finding stands whatever the page says, "trusted on purpose" included. Open the code a line
  names before you lean on it.
- What the page leaves out is unknown, not safe.
- `aep review` names the page when a change touches its `paths:`. Read those lines against the
  source again, and correct them in the same change.
