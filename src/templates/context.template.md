---
use-when: "adding orientation for an area of this repository"
---

# Template: context

Copy to `.aep/contexts/<area>.md`, or `.aep/contexts/<project>/<area>.md` in a
monorepo. A context answers what is true about an area and where to look.
Facts and pointers, never instructions; an instruction is a rule.

```markdown
---
paths:                                   # omit if the area is not path-shaped
  - src/<area>/**
use-when: "working on <area>, or changing <what depends on it>"
---

# <area>

## What it is
One paragraph.

## Vocabulary
Terms specific to this area, especially any that mean something different here.

## Where to look
| To understand | Start at |
| --- | --- |

## Depends on, and depended on by
```

A pointer says where to start reading; it never claims behaviour the source
would contradict. When the code moves, the context moves with it.
