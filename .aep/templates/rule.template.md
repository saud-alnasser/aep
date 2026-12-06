---
use-when: "adding something that must always be done in this repository"
---

# Template: rule

Copy to `.aep/rules/<name>.md`. A rule is this repository's standard. It may
tighten the protocol, never loosen it. Keep it short and give the reason: an
agent that knows why applies a rule well at its edges.

```markdown
---
use-when: "<the moment it applies: writing migrations, touching the public API>"
paths:                                   # optional
  - src/<area>/**
---

# <name>

<The rule, plainly.> <Why it exists: what goes wrong without it.>

## How to tell it is followed
<What a reviewer checks, or the command that checks it.>
```

A rule a script or hook can enforce should be enforced there too; the text is
for the judgement the script cannot make. A one-off preference from a review is
not a rule until the human says it is a standing one.
