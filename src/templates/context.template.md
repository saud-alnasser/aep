---
use-when: "adding orientation for an area of this repository"
---

# Template: context

Copy to `.aep/contexts/<area>.md`, or `.aep/contexts/<project>/<area>.md` in a
monorepo. A context holds what the code does not show: a word with a special
meaning, a trap, why something odd is right. Delete a section with nothing to
say. Facts and pointers, never instructions; an instruction is a rule.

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

## What the code does not say
Traps, history that still binds, where a surprising thing lives.

## Depends on, and depended on by
```

A pointer says where to start reading; it never claims behaviour the source
would contradict. `paths:` is how `aep review` knows to ask whether the page still
holds when that code changes, so give it wherever the area has files.
