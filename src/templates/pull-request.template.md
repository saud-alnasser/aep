---
use-when: "writing or finalising the body of an effort's pull request or merge request"
---

# Template: pull request body

Written for people, with the Markdown of `[[skills/write]]`: what changed and
why, how it was proven, then anything that needs a person. Everything for
agents goes last, in one fold closed by default, `<details><summary>AEP</summary>`:
nothing agent-only appears above it. The top is written at opening and
rewritten at the close; between them only the fold changes.

```markdown
<Two or three lines: what changes for the person who uses this, and why.>

Closes #<issue> · Builds on #<n>

## What changed

<The problem in plain words, then the smallest picture that explains the
change: a before-and-after table, or a sketch.>

## How it was proven

<What was run or shown, in plain words: the tests, the app, the numbers.>

## Needs you

> [!IMPORTANT]
> <What a person must decide or do, and what happens meanwhile.>

## Risk

<A one-way or two-way door, and what breaks for whom if this is wrong.>

To revert: <how to undo it, or why it cannot be undone.>

<details><summary>AEP</summary>

<!--
effort: .aep/efforts/<effort>/
spec: .aep/efforts/<effort>/spec.md
status: <the status label's value>
issue: <#n, or none>
checks: <ticked>/<total>
-->

**Checks**

- [x] <check>: <its evidence>

**Decisions**: <the significant choices and why, from the spec>

**Review**: <each round's findings by severity, and what became of them>

**Grants and bypasses**: <the grant used, and any bypass with its reason>

</details>
```

- Leave out what has nothing to say: no `Closes` without an issue, no
  `Builds on` without a `builds-on:` edge, no `Needs you` when nothing does,
  and no empty line in the fold. On GitLab a merge request is `!<n>`.
- Keep the `effort:` line exact, with the trailing slash; it ties the pull
  request to its effort. The fold is the last thing in the body, and
  `aep check` fails a template whose fold is missing or not last.
- Never a file-by-file or commit-by-commit account.
- A breaking change ends Risk with the footer line
  `BREAKING CHANGE: <what breaks>`. The label job reads it, so those words
  never start any other line.
