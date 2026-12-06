---
use-when: "writing or finalising the body of an effort's pull request or merge request"
---

# Template: pull request body

Two parts: the top for a person, in plain words; one hidden block at the
bottom for agents and `reconcile.mjs`, an HTML comment a reader never sees. The
top is written at opening and rewritten at the close; between them only the
block changes.

```markdown
<Two or three lines: what changes for the person who uses this, and why.>

Closes #<issue> · Builds on #<n>

## Why

<The problem, in plain words. Link the issue when it holds the story.>

## What changed

<The smallest picture that explains it: a before-and-after table, or a sketch.>

## Decisions

<The significant choices and why, from the spec.>

## How it was verified

- [ ] <Each check, in plain words, with its evidence when ticked>

## Risk

<A one-way or two-way door, and what breaks for whom if this is wrong.>

To revert: <how to undo it, or why it cannot be undone.>

<!--
effort: .aep/efforts/<effort>/
spec: .aep/efforts/<effort>/spec.md
status: <the status label's value>
issue: <#n, or none>
checks: <ticked>/<total>
-->
```

- Leave out a line with nothing to say: no `Closes` without an issue, no
  `Builds on` without a `builds-on:` edge. On GitLab a merge request is `!<n>`.
- Keep the `effort:` line exact, with the trailing slash; it ties the pull
  request to its effort.
- Never a file-by-file or commit-by-commit account.
- A breaking change ends Risk with the footer line
  `BREAKING CHANGE: <what breaks>`. The label job reads it, so those words
  never start any other line.
